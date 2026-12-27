// 🔄 Data Agent — the BI Agent's hands for vivo systems (part of 🤖 BI Agent, listed in 🎛 Agent Control Room as "data").
//
//  PULL  "EMI validation for Bihar, today" → the agent queues the person's saved vWork reports for a fresh read. The vivo BI helper
//        in Chrome (asks every minute, helper 2.9.9+) or the BI Admin app (one tap, or at once when the chat is open) opens each
//        report with the person's own vWork login, presses Query, reads all pages and sends the table here as today's snapshot.
//        When every report has arrived, a question that came with the pull is answered by the BI Agent (scheduled run, no device)
//        and lands in 📬 Inbox + a phone notification. Nothing in vWork is changed.
//  PUSH  "put these 40 IMEIs into the permission task" → the agent prepares a run of a recorded 🤖 Portal task with the rows
//        (typed in chat, or taken from a saved report snapshot with a column map). It never runs it: the person opens the
//        recorder, sees the Excel check, tests one row and presses Run on their own phone / computer.
//
// Storage (u = <app>:<key>):
//   dag:pull:<u>        [{ id, reps:[{ rid, name, url }], q, at, st:"wait"|"reading"|"done"|"part"|"fail"|"old", got:{ rid: rows }, fail:[name], taken, by }]  newest first (30)
//   bot:push:<u>:<id>   { id, rec, name, head, rows, src, at, exp }   one prepared portal run (kept 3 days)
import { randomBytes } from "node:crypto";
import { may, note as agNote } from "./agents-core.mjs";

const s = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n || 200);
const IST = 19800000;
const istDay = (t) => new Date(t + IST).toISOString().slice(0, 10);
const istTime = (t) => new Date(t + IST).toISOString().slice(0, 16).replace("T", " ");
const nid = (p) => p + Date.now().toString(36) + randomBytes(3).toString("hex");
const arr = async (store, k) => { const v = await store.get(k); return Array.isArray(v) ? v : []; };
const WAIT_MS = 3 * 3600e3;      // a pull nobody picked up in 3 hours is dropped
const RETAKE_MS = 15 * 60e3;     // a pull that was taken but never arrived is offered again after 15 minutes
const PUSH_DAYS = 3;
const MAX_PUSH_ROWS = 3000;

// ---------------------------------------------------------------- saved reports
async function savedReps(store, u) { return arr(store, "vai:rep:" + u); }
const norm = (x) => String(x || "").toLowerCase().replace(/[^a-z0-9\u0900-\u097f]+/g, " ").trim();
// best saved report for a name the person or the AI used ("emi validation", "EMI Validation Detail")
export function findRep(L, name) {
  const w = norm(name); if (!w) return null;
  const ex = L.find((r) => norm(r.name) === w); if (ex) return ex;
  const inc = L.filter((r) => norm(r.name).includes(w) || w.includes(norm(r.name))); if (inc.length === 1) return inc[0];
  const W = w.split(" ").filter((x) => x.length > 1), sc = (inc.length ? inc : L).map((r) => { const n = norm(r.name + " " + (r.crumbs || "")); return { r, k: W.filter((x) => n.includes(x)).length }; }).sort((a, b) => b.k - a.k);
  return sc[0] && sc[0].k >= Math.max(1, Math.ceil(W.length / 2)) && (!sc[1] || sc[1].k < sc[0].k) ? sc[0].r : null;
}
export async function repList(store, u) {
  const L = await savedReps(store, u);
  if (!L.length) return "No saved vWork reports yet. To add one: open the report in vWork (Chrome with the vivo BI helper, or the BI Admin app), press Query, tap ✨ → ⭐ Save for Autopilot. It needs to be done once per report.";
  return "SAVED vWORK REPORTS:\n" + L.map((r) => "- " + r.name + (r.last ? " · last read " + istTime(r.last) + " IST, " + (r.lastRows || 0) + " rows" : " · not read yet") + (r.crumbs ? " · " + s(r.crumbs, 80) : "")).join("\n");
}

// ---------------------------------------------------------------- PULL
async function pulls(store, u) { return arr(store, "dag:pull:" + u); }
async function savePulls(store, u, P) { await store.set("dag:pull:" + u, P.slice(0, 30)); }
function sweep(P, t) { let ch = false; P.forEach((p) => { if ((p.st === "wait" || p.st === "reading") && t - p.at > WAIT_MS) { p.st = "old"; ch = true; } }); return ch; }

// the agent asks for a fresh read. → { text for the AI, client open (when someone is at the device), id }
export async function pullQueue(ctx, who, u, a, headless) {
  const { store, t } = ctx;
  const L = await savedReps(store, u); if (!L.length) return { text: await repList(store, u) };
  const names = (Array.isArray(a.reports) ? a.reports : String(a.reports || a.report || "").split(/[,;\n]+/)).map((x) => s(x, 80)).filter(Boolean).slice(0, 10);
  const all = /^(all|everything|sab)$/i.test(names[0] || "");
  const R = [], miss = [];
  if (all) L.forEach((r) => R.push(r)); else names.forEach((n) => { const r = findRep(L, n); if (r && R.indexOf(r) < 0) R.push(r); else if (!r) miss.push(n); });
  if (!R.length) return { text: "None of these is a saved report: " + (miss.join(", ") || "(no name given)") + ".\n" + (await repList(store, u)) };
  const ok = await may(store, "data", "pull", R.length);
  if (!ok.ok) return { text: ok.why };
  const P = await pulls(store, u); sweep(P, t);
  const job = { id: nid("p"), reps: R.map((r) => ({ rid: r.rid, name: r.name, url: r.url })), q: String(a.q || "").slice(0, 800), at: t, st: "wait", got: {}, fail: [], taken: 0, by: headless ? "job" : "chat" };
  P.unshift(job); await savePulls(store, u, P);
  const rec = ctx.rec || {};
  await agNote(store, "data", { u, who: rec.fullName || rec.username || who.key, st: "wait", t: "Fresh read asked: " + job.reps.map((r) => r.name).join(", "), d: job.q ? "Question: " + s(job.q, 200) : "", n: R.length, page: "portalbot-ai.html#pull=" + job.id });
  const open = "portalbot-ai.html#pull=" + job.id;
  if (headless) {   // nobody at the device: the helper picks it up by itself; the phone gets a one-tap notification
    const nk = "vai:news:" + u, N = (await store.get(nk)) || { seq: 0, items: [] }; N.seq++;
    N.items.push({ seq: N.seq, id: job.id, title: "🔄 Fresh vWork data needed", text: "Tap to read " + job.reps.map((r) => r.name).join(", ") + " in vWork (Chrome with the BI helper does it by itself)", at: t, kind: "agent", open });
    N.items = N.items.slice(-10); await store.set(nk, N);
  }
  return {
    id: job.id, open: headless ? "" : open,
    text: "Fresh read queued [id " + job.id + "] for: " + job.reps.map((r) => r.name).join(", ") + (miss.length ? " · not saved, skipped: " + miss.join(", ") : "") +
      ". The BI Admin app or Chrome with the vivo BI helper reads them in vWork with the person's own login (they may need to log in to vWork). Usually a few minutes." +
      (job.q ? " When all have arrived, the answer to the question comes as a notification and in 📬 Inbox." : " Then ask_bi / vwork_data has today's numbers.")
  };
}

// the helper / app asks "anything to read?" (vai-p-pull) → saved-report items, marked as taken
export async function pullTake(store, u, t) {
  const P = await pulls(store, u); let ch = sweep(P, t); const out = [];
  for (const p of P) {
    if (p.st === "wait" || (p.st === "reading" && t - p.taken > RETAKE_MS && p.retake !== 1)) {
      if (p.st === "reading") p.retake = 1;
      p.st = "reading"; p.taken = t; ch = true;
      p.reps.filter((r) => p.got[r.rid] == null && out.every((x) => x.rid !== r.rid)).forEach((r) => out.push(r));
    }
  }
  if (ch) await savePulls(store, u, P);
  return out.slice(0, 40);
}
// the page opened with #pull=<id> → the reports of that pull (the page reads them at once)
export async function pullGet(store, u, id, t) {
  const P = await pulls(store, u), p = P.find((x) => x.id === id);
  if (!p) return null;
  if (p.st === "wait") { p.st = "reading"; p.taken = t; await savePulls(store, u, P); }
  return p;
}
export async function pullStatus(store, u, t) {
  const P = await pulls(store, u); if (sweep(P, t)) await savePulls(store, u, P);
  if (!P.length) return "No fresh reads asked yet.";
  const W = { wait: "waiting for the helper / app", reading: "being read", done: "arrived", part: "partly arrived", fail: "couldn't be read", old: "not picked up (Chrome / app was closed)" };
  return P.slice(0, 8).map((p) => "- [" + p.id + "] " + istTime(p.at) + " · " + W[p.st] + " · " + p.reps.map((r) => r.name + (p.got[r.rid] != null ? " ✓" + p.got[r.rid] + " rows" : p.fail.includes(r.name) ? " ✗" : "")).join(", ") + (p.q ? " · Q: " + s(p.q, 80) : "")).join("\n");
}

// a snapshot arrived (vai-p-snap) → tick it off; when a pull is complete, answer its question
export async function pullSnap(ctx, u, rid, rows) {
  const { store, t } = ctx; const P = await pulls(store, u); let ch = false; const ready = [];
  for (const p of P) {
    if (!(p.st === "wait" || p.st === "reading" || p.st === "part") || !p.reps.some((r) => r.rid === rid)) continue;
    p.got[rid] = rows; ch = true;
    if (p.reps.every((r) => p.got[r.rid] != null)) { p.st = "done"; p.doneAt = t; ready.push(p); }
  }
  if (!ch) return;
  await savePulls(store, u, P);
  for (const p of ready) await finish(ctx, u, p);
}
// the helper's run ended (vai-p-cap-done) with some reports that failed
export async function pullCapDone(ctx, u, failNames, why) {
  const { store, t } = ctx; const F = (failNames || []).map((x) => s(x, 80)); if (!F.length) return;
  const P = await pulls(store, u); const ready = [];
  for (const p of P) {
    if (p.st !== "reading") continue;
    const bad = p.reps.filter((r) => p.got[r.rid] == null && F.includes(r.name)); if (!bad.length) continue;
    bad.forEach((r) => { if (!p.fail.includes(r.name)) p.fail.push(r.name); if (why && why[r.name]) { p.why = p.why || {}; p.why[r.name] = s(why[r.name], 200); } });
    if (p.reps.every((r) => p.got[r.rid] != null || p.fail.includes(r.name))) { p.st = Object.keys(p.got).length ? "part" : "fail"; p.doneAt = t; ready.push(p); }
  }
  if (!ready.length) return;
  await savePulls(store, u, P);
  for (const p of ready) await finish(ctx, u, p);
}
async function finish(ctx, u, p) {
  const { store, t } = ctx, got = p.reps.filter((r) => p.got[r.rid] != null);
  await agNote(store, "data", { u, st: got.length ? "done" : "fail", t: (got.length ? "Fresh data arrived: " : "Couldn't read: ") + p.reps.map((r) => r.name).join(", "), d: got.map((r) => r.name + " " + p.got[r.rid] + " rows").join(" · ") + (p.fail.length ? " · failed: " + p.fail.join(", ") : ""), n: got.length, page: "portalbot-ai.html#inbox" });
  const nk = "vai:news:" + u, N = (await store.get(nk)) || { seq: 0, items: [] };
  if (!got.length) {
    N.seq++; N.items.push({ seq: N.seq, id: p.id, title: "🔄 vWork reports not read", text: "Couldn't read " + p.fail.join(", ") + " — log in to vWork and try again", at: t, kind: "agent", open: "portalbot-ai.html#auto" });
    N.items = N.items.slice(-10); await store.set(nk, N); return;
  }
  if (!p.q) {
    N.seq++; N.items.push({ seq: N.seq, id: p.id, title: "🔄 Fresh vWork data is in", text: got.map((r) => r.name + ": " + p.got[r.rid] + " rows").join(" · "), at: t, kind: "agent", open: "portalbot-ai.html#agent" });
    N.items = N.items.slice(-10); await store.set(nk, N); return;
  }
  const ok = await may(store, "data", "answer", 0); if (!ok.ok) return;
  // one-time BI Agent run (no device) that answers the question on today's snapshots → 📬 Inbox + notification
  const jk = "vag:job:" + u, JB = await arr(store, jk), id = "dp" + p.id.slice(1);
  const prompt = "Fresh vWork data was just read for: " + got.map((r) => "“" + r.name + "” (" + p.got[r.rid] + " rows, snapshot " + istDay(t) + ")").join(", ") + (p.fail.length ? ". These could NOT be read: " + p.fail.join(", ") + " — say so." : ".") +
    "\nDo NOT call vwork_pull again. Use ask_bi (and vwork_data / calc when needed) on today's snapshot to answer the person's question exactly, with numbers:\n" + p.q;
  JB.push({ id, name: "Fresh data: " + s(p.q, 50), prompt, hour: 0, min: 0, days: [], on: false, once: true, lastDay: "", at: t });
  await store.set(jk, JB);
  try { const { startAgentJob } = await import("./vai-agent.mjs"); await startAgentJob(store, u, id, { jobFetch: ctx.jobFetch, siteUrl: ctx.siteUrl, env: ctx.env }); } catch (e) { }
}

// ---------------------------------------------------------------- raw rows of a snapshot (to look at data, or to feed a push)
async function snapOf(store, u, rid, day) {
  const idx = (await store.get(`vai:snapi:${u}:${rid}`)) || [];
  const d = !day || day === "latest" ? idx[0] : idx.find((x) => x === day) || idx.find((x) => x <= day);
  if (!d) return null;
  const sn = await store.get(`vai:snap:${u}:${rid}:${d}`); return sn ? Object.assign({ day: d, days: idx.slice(0, 10) }, sn) : null;
}
function filterRows(head, rows, filter) {
  const F = Object.entries(filter && typeof filter === "object" ? filter : {}).slice(0, 6).map(([k, v]) => [head.findIndex((h) => norm(h) === norm(k)), norm(v)]).filter((x) => x[0] >= 0 && x[1]);
  return F.length ? rows.filter((r) => F.every(([i, v]) => norm(r[i]).includes(v))) : rows;
}
export async function reportData(store, u, a) {
  const L = await savedReps(store, u), r = findRep(L, a.report);
  if (!r) return "No saved report named “" + s(a.report, 80) + "”.\n" + (await repList(store, u));
  const sn = await snapOf(store, u, r.rid, s(a.day, 10));
  if (!sn) return "“" + r.name + "” has no snapshot yet — use vwork_pull to read it.";
  const rows = filterRows(sn.head, sn.rows, a.filter), want = (Array.isArray(a.cols) ? a.cols : []).map((c) => sn.head.findIndex((h) => norm(h) === norm(c))).filter((i) => i >= 0);
  const ix = want.length ? want : sn.head.map((_, i) => i).slice(0, 25), lim = Math.max(1, Math.min(60, +a.limit || 25));
  return "REPORT “" + r.name + "” · snapshot " + sn.day + " (read " + istTime(sn.at) + " IST) · other days: " + sn.days.join(", ") + "\nROWS: " + rows.length + (rows.length !== sn.rows.length ? " of " + sn.rows.length + " (filtered)" : "") + (sn.total ? " · vWork said: " + sn.total : "") + (sn.filters ? "\nFILTERS IN vWORK: " + s(sn.filters, 300) : "") +
    "\nCOLUMNS: " + sn.head.join(" | ") + "\n" + ix.map((i) => sn.head[i]).join(" | ") + "\n" + rows.slice(0, lim).map((x) => ix.map((i) => s(x[i], 40)).join(" | ")).join("\n") + (rows.length > lim ? "\n… " + (rows.length - lim) + " more rows (use ask_bi for totals / counts)" : "");
}

// ---------------------------------------------------------------- PUSH (prepare a portal-task run; the person starts it)
async function recordings(store, u) {
  const K = (await store.list("bot:r:" + u + ":")).slice(0, 80), R = [];
  for (const k of K) { const x = await store.get(k); if (x) R.push(x); }
  return R.sort((a, b) => (b.upd || 0) - (a.upd || 0));
}
const colsOf = (x) => [...new Set((x.steps || []).map((st) => st.col).filter(Boolean))];
export async function portalTasks(store, u, app) {
  if (app !== "admin") return "The 🤖 Portal task recorder is only in the Admin app (HO).";
  const R = await recordings(store, u);
  if (!R.length) return "No recorded portal tasks yet. Record one once in 🤖 Portal task recorder (portalbot.html): tell it the task, show it the page, and it can then repeat it for every row of an Excel.";
  return "RECORDED PORTAL TASKS:\n" + R.map((x) => "- " + x.name + " · " + (x.steps || []).length + " steps on " + s(x.url, 60) + " · Excel columns: " + (colsOf(x).join(", ") || "(none — runs once)") + (x.runs ? " · run " + x.runs + "×" : "")).join("\n");
}
export async function portalPush(ctx, who, u, a, headless) {
  const { store, t } = ctx;
  if (who.app !== "admin") return { text: "Pushing data through the portal robot is only in the Admin app (HO)." };
  const R = await recordings(store, u), w = norm(a.task);
  const rec = R.find((x) => norm(x.name) === w) || (R.filter((x) => norm(x.name).includes(w) || w.includes(norm(x.name))).length === 1 ? R.find((x) => norm(x.name).includes(w) || w.includes(norm(x.name))) : null);
  if (!rec) return { text: "No recorded task named “" + s(a.task, 80) + "”.\n" + (await portalTasks(store, u, who.app)) };
  const need = colsOf(rec);
  let head = [], rows = [], src = "";
  if (a.report) {   // rows from a saved report snapshot, with a column map  { taskColumn: "report column" }
    const L = await savedReps(store, u), r = findRep(L, a.report); if (!r) return { text: "No saved report named “" + s(a.report, 80) + "”." };
    const sn = await snapOf(store, u, r.rid, s(a.day, 10)); if (!sn) return { text: "“" + r.name + "” has no snapshot yet — use vwork_pull first." };
    const M = a.map && typeof a.map === "object" ? a.map : {}, idx = {};
    for (const c of need) { const from = M[c] != null ? M[c] : c, i = sn.head.findIndex((h) => norm(h) === norm(from)); if (i < 0) return { text: "The task needs column “" + c + "”; the report has: " + sn.head.join(", ") + ". Give map: { \"" + c + "\": \"<report column>\" }." }; idx[c] = i; }
    const fr = filterRows(sn.head, sn.rows, a.filter);
    head = need.slice(); rows = fr.map((x) => { const o = {}; need.forEach((c) => { o[c] = s(x[idx[c]], 300); }); return o; });
    src = "“" + r.name + "” snapshot " + sn.day + (a.filter && Object.keys(a.filter).length ? " · filter " + Object.entries(a.filter).map(([k, v]) => k + " = " + v).join(", ") : "");
  } else {          // rows typed in chat
    const T = Array.isArray(a.rows) ? a.rows : [];
    rows = T.filter((x) => x && typeof x === "object").map((x) => { const o = {}; Object.keys(x).slice(0, 40).forEach((k) => { o[s(k, 80)] = s(x[k], 300); }); return o; });
    head = [...new Set(need.concat(rows.flatMap((x) => Object.keys(x))))].slice(0, 40); src = "rows given in chat";
    const miss = need.filter((c) => !rows.some((x) => x[c])); if (rows.length && miss.length) return { text: "Every row needs these columns of the task: " + need.join(", ") + ". Missing: " + miss.join(", ") + "." };
  }
  if (need.length && !rows.length) return { text: "No rows to push (the task needs columns: " + need.join(", ") + ")." };
  if (rows.length > MAX_PUSH_ROWS) return { text: rows.length + " rows is more than one run takes (" + MAX_PUSH_ROWS + "). Add a filter or split it." };
  const ok = await may(store, "data", "push", 1); if (!ok.ok) return { text: ok.why };
  const id = nid("x"), page = "portalbot.html#push=" + id;
  await store.set("bot:push:" + u + ":" + id, { id, rec: rec.id, name: rec.name, head, rows, src, at: t, exp: t + PUSH_DAYS * 864e5 });
  const pr = ctx.rec || {};
  await agNote(store, "data", { u, who: pr.fullName || pr.username || who.key, st: "wait", t: "Portal run prepared: " + rec.name, d: rows.length + " rows from " + src + " — waits for the person to check and press Run", n: rows.length, page });
  if (headless) { const nk = "vai:news:" + u, N = (await store.get(nk)) || { seq: 0, items: [] }; N.seq++; N.items.push({ seq: N.seq, id, title: "🤖 Portal run ready: " + s(rec.name, 50), text: rows.length + " rows — check them and press Run", at: t, kind: "agent", open: page }); N.items = N.items.slice(-10); await store.set(nk, N); }
  return { id, open: headless ? "" : page, text: "Prepared, NOT run: “" + rec.name + "” with " + rows.length + " row" + (rows.length === 1 ? "" : "s") + " from " + src + ". It opens in the Portal task recorder: the person checks the Excel check, tests one row and presses ▶ Run all rows on their own device. Nothing was entered in the portal yet." };
}
export async function pushGet(store, u, id, t) {
  if (!/^x[a-z0-9]{6,30}$/.test(String(id || ""))) return null;
  const x = await store.get("bot:push:" + u + ":" + id); if (!x) return null;
  if (x.exp < t) { try { await store.delete("bot:push:" + u + ":" + id); } catch (e) { } return null; }
  return x;
}
