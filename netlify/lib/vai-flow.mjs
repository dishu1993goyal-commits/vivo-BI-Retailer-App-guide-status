// 🌅 Morning Autopilot · ⚙️ Workflows · 💬 Ask BI   (part of ✨ vWork AI)
//
// Saved reports: the person saves vWork reports from the ✨ panel ("⭐ Save for Autopilot"). Every morning the BI Admin app
// (one tap on the reminder) or the vivo BI helper on a computer (by itself, Chrome open) opens each one, presses Query, reads
// all pages and sends the table here as that day's snapshot. Nothing in vWork is changed.
// Workflows: steps that run here on those snapshots — compare with an earlier day, formula templates, AI answers with exact
// maths, a visual dashboard, a message per state, a notification. "Morning Autopilot" is a ready workflow.
// Ask BI: one question over everything saved — report snapshots (any day), earlier AI answers, the tools list.
//
// Storage (per user = <app>:<key>):
//   vai:rep:<u>                 [{ rid, name, url, at, auto }]
//   vai:snap:<u>:<rid>:<day>    { at, head, rows, name, total, crumbs, filters }
//   vai:snapi:<u>:<rid>         [day, …] newest first (45 kept)
//   vai:flow:<u>                [{ id, name, steps:[…], when: { kind: "capture"|"time"|"manual", hour, days:[0-6] }, on, lastDay }]
//   vai:runs:<u>                [{ id, flow, name, at, st, msg, hid, msgs }] newest first (40 kept)
//   vaiflowjob:<job>            { u, flow, at, by } one-time ticket for the background function
//   vai:cap:<u>                 { day, at, n } last capture
import { randomBytes, createHash } from "node:crypto";
import { runLogic, LOGIC } from "./vai-core.mjs";
import { smartAsk, CALC_RX, cleanTables } from "./vai-calc.mjs";
import { routerChat } from "./router-core.mjs";
import { stopped, note as agNote } from "./agents-core.mjs";   // 🎛 Control Room: stop button and log

const J = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const sha = (x) => createHash("sha256").update(String(x)).digest("hex");
const s = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n || 200);
const istDay = (t, back) => new Date(t + 19800000 - (back || 0) * 864e5).toISOString().slice(0, 10);
const istHour = (t) => new Date(t + 19800000).getUTCHours();
const istDow = (t) => new Date(t + 19800000).getUTCDay();
const nid = (p) => p + Date.now().toString(36) + randomBytes(3).toString("hex");
const nv = (v) => { const t = String(v == null ? "" : v).replace(/[,₹\s]/g, "").replace(/%$/, ""); return /^-?\d+(\.\d+)?$/.test(t) && t.length < 16 ? +t : null; };
const fmt = (n) => (Math.round(n * 100) / 100).toLocaleString("en-IN");

// ---------------------------------------------------------------- saved reports + snapshots
async function reps(store, u) { const r = await store.get("vai:rep:" + u); return Array.isArray(r) ? r : []; }
export async function saveRep(store, u, b) {
  const L = await reps(store, u), url = s(b.url, 600);
  if (!/^https:\/\/[a-z0-9.-]+\.vivo\.(xyz|com|in|com\.cn)\//i.test(url)) return J(400, { ok: false, error: "Only vWork / vivo report pages can be saved." });
  let r = L.find((x) => x.url === url);
  if (!r) { if (L.length >= 80) return J(400, { ok: false, error: "80 saved reports is the limit — remove one first." }); r = { rid: nid("r"), at: Date.now(), auto: true }; L.push(r); }
  r.name = s(b.name, 80) || r.name || "Report"; r.url = url; r.crumbs = s(b.crumbs, 200);
  await store.set("vai:rep:" + u, L);
  return J(200, { ok: true, rep: r, reps: L });
}
// 🤖 Regression Robot deep read: the helper profiles every row in the browser (up to 10 lakh) and sends the profile with a 25,000-row sample
function cleanProfile(P, head) {
  if (!P || typeof P !== "object" || !Array.isArray(P.cols) || !(+P.n >= 0)) return {};
  const cols = P.cols.slice(0, 60).map((c, i) => ({ h: s(c && c.h, 80) || head[i] || "", fill: Math.max(0, Math.min(1, +c.fill || 0)), err: Math.max(0, Math.round(+c.err || 0)), sum: Number.isFinite(+c.sum) ? +c.sum : 0, num: !!c.num, pat: s(c.pat, 30), patShare: Math.max(0, Math.min(1, +c.patShare || 0)), uniq: !!c.uniq, dup: Math.max(0, Math.round(+c.dup || 0)) }));
  return { profile: { n: Math.round(+P.n), cols } };
}
export async function saveSnap(store, u, b, t, ctx) {
  const L = await reps(store, u), r = L.find((x) => x.rid === b.rid);
  if (!r) return J(404, { ok: false, error: "That report isn't saved any more." });
  const T = cleanTables([b.table])[0];
  if (!T) return J(400, { ok: false, error: "No table was read on that report." });
  const day = istDay(t), ik = `vai:snapi:${u}:${r.rid}`, idx = (await store.get(ik)) || [];
  { const prev = await store.get(`vai:snap:${u}:${r.rid}:${day}`); if (prev && prev.at && t - prev.at > 5 * 60e3) await store.set(`vai:snapprev:${u}:${r.rid}`, Object.assign(prev, { day })); }   // 🤖 a second read on the same day keeps the first one as a baseline
  await store.set(`vai:snap:${u}:${r.rid}:${day}`, Object.assign({ at: t, name: r.name, head: T.head, rows: T.rows.slice(0, 25000), total: s(b.total, 80), crumbs: s(b.crumbs, 200), filters: s(b.filters, 600) }, cleanProfile(b.profile, T.head), +b.read > 0 ? { read: Math.round(+b.read), secs: Math.max(0, Math.round(+b.secs || 0)), how: s(b.how, 160) } : {}));
  const n = [day].concat(idx.filter((d) => d !== day)), gone = n.splice(45);
  await store.set(ik, n);
  for (const d of gone) { try { await store.delete(`vai:snap:${u}:${r.rid}:${d}`); } catch (e) { } }
  r.last = t; r.lastRows = T.rows.length; await store.set("vai:rep:" + u, L);
  if (ctx) { try { const { pullSnap } = await import("./data-agent.mjs"); await pullSnap(ctx, u, r.rid, T.rows.length); } catch (e) { } }   // 🔄 a fresh read the BI Agent asked for
  return J(200, { ok: true, day, rows: T.rows.length });
}
async function snapOf(store, u, rid, day) { return store.get(`vai:snap:${u}:${rid}:${day}`); }
async function latest(store, u, rid, beforeDay) {
  const idx = (await store.get(`vai:snapi:${u}:${rid}`)) || [];
  const d = beforeDay ? idx.find((x) => x < beforeDay) : idx[0];
  return d ? Object.assign({ day: d }, await snapOf(store, u, rid, d)) : null;
}

// ---------------------------------------------------------------- comparing two days of a report
function compare(a, b, label) {
  if (!a || !b) return null;
  const H = a.head, num = H.map((h, i) => a.rows.filter((r) => nv(r[i]) != null).length > a.rows.length * 0.7 && !/(^|\s)(id|no|code|mobile|imei)/i.test(h)), grp = H.findIndex((h, i) => !num[i] && new Set(a.rows.map((r) => r[i])).size >= 2 && new Set(a.rows.map((r) => r[i])).size <= 80);
  const bi = (h) => b.head.indexOf(h), out = [], rows = [];
  H.forEach((h, i) => { if (!num[i] || bi(h) < 0) return; const x = a.rows.reduce((p, r) => p + (nv(r[i]) || 0), 0), y = b.rows.reduce((p, r) => p + (nv(r[bi(h)]) || 0), 0); out.push([h, fmt(x), fmt(y), fmt(x - y), y ? (Math.round((x - y) / Math.abs(y) * 1000) / 10) + "%" : ""]); });
  out.unshift(["Rows", a.rows.length, b.rows.length, a.rows.length - b.rows.length, b.rows.length ? (Math.round((a.rows.length - b.rows.length) / b.rows.length * 1000) / 10) + "%" : ""]);
  const tables = [{ name: a.name + " — totals: " + a.day + " vs " + b.day + " (" + label + ")", head: ["Measure", a.day, b.day, "Change", "Change %"], rows: out.map((r) => r.map(String)) }];
  const mainNum = H.findIndex((h, i) => num[i] && bi(h) >= 0);
  if (grp >= 0) {
    const g = (T, gi, ni) => { const m = {}; T.rows.forEach((r) => { const k = String(r[gi] || "(blank)"); m[k] = (m[k] || 0) + (ni >= 0 ? nv(r[ni]) || 0 : 1); }); return m; };
    const ga = g(a, grp, mainNum), gb = g(b, b.head.indexOf(H[grp]), mainNum >= 0 ? bi(H[mainNum]) : -1);
    Object.keys(ga).concat(Object.keys(gb).filter((k) => !(k in ga))).forEach((k) => { const x = ga[k] || 0, y = gb[k] || 0; rows.push([k, fmt(x), fmt(y), fmt(x - y), y ? (Math.round((x - y) / Math.abs(y) * 1000) / 10) + "%" : "new"]); });
    rows.sort((p, q) => nv(q[3]) - nv(p[3]));
    tables.push({ name: a.name + " — " + (mainNum >= 0 ? H[mainNum] : "rows") + " by " + H[grp] + ": " + a.day + " vs " + b.day, head: [H[grp], a.day, b.day, "Change", "Change %"], rows: rows.slice(0, 80) });
  }
  return tables;
}

// ---------------------------------------------------------------- workflows
export const STEP_TYPES = [
  { t: "report", n: "📥 Use a saved report", d: "Today's (or the latest) snapshot of a saved vWork report" },
  { t: "compare", n: "📈 Compare with an earlier day", d: "Totals and group-wise change vs yesterday / 7 days / 30 days ago" },
  { t: "formula", n: "🧮 Formula template", d: "Exact count / total / pivot / ageing / achievement % on the report" },
  { t: "ask", n: "✨ Ask the AI", d: "Your question or instruction, answered with exact maths" },
  { t: "dashboard", n: "📊 Visual dashboard", d: "KPI cards, charts and tables of the result" },
  { t: "messages", n: "💬 A message per state / group", d: "Short ready-to-send vChat / WhatsApp message for each state (or any column)" },
  { t: "notify", n: "🔔 Notify me", d: "Phone notification + 📬 Inbox" },
];
export function morningTemplate(L) {
  return { name: "🌅 Morning Autopilot", when: { kind: "capture", hour: 8, days: [1, 2, 3, 4, 5, 6] }, on: true,
    steps: L.filter((r) => r.auto !== false).map((r) => ({ t: "report", rid: r.rid })).concat([
      { t: "compare", vs: 1 }, { t: "ask", q: "Morning brief for HO: the headline, key numbers vs the earlier day (exact), what improved, what dropped, the top 3 risks and the actions for today." },
      { t: "dashboard" }, { t: "messages", by: "State", q: "Short morning update for this state: its numbers, rank/change, and one action." }, { t: "notify" }]) };
}
async function flows(store, u) { const f = await store.get("vai:flow:" + u); return Array.isArray(f) ? f : []; }
function cleanFlow(f) {
  const steps = (Array.isArray(f && f.steps) ? f.steps : []).slice(0, 25).map((x) => ({ t: s(x && x.t, 12), rid: s(x && x.rid, 30), vs: Math.max(1, Math.min(90, +(x && x.vs) || 1)), q: s(x && x.q, 800), by: s(x && x.by, 60), spec: x && x.spec && typeof x.spec === "object" ? { t: s(x.spec.t, 12), a: s(x.spec.a, 60), b: s(x.spec.b, 60), c: s(x.spec.c, 60), k: s(x.spec.k, 40) } : null })).filter((x) => STEP_TYPES.some((y) => y.t === x.t));
  const w = (f && f.when) || {};
  return { id: s(f && f.id, 30) || nid("f"), name: s(f && f.name, 60) || "Workflow", steps, on: f && f.on !== false, when: { kind: ["capture", "time", "manual"].includes(w.kind) ? w.kind : "manual", hour: Math.max(0, Math.min(23, +w.hour || 8)), days: (Array.isArray(w.days) ? w.days : [1, 2, 3, 4, 5, 6]).map(Number).filter((d) => d >= 0 && d <= 6) }, lastDay: s(f && f.lastDay, 12) };
}

// one run of a workflow (in the background function: no 26-second limit)
export async function runFlow(store, u, flowId, deps, by) {
  const { env, aiFetch, askAI, t = Date.now() } = deps;
  const F = (await flows(store, u)).find((x) => x.id === flowId); if (!F) return { ok: false, error: "workflow not found" };
  const runId = nid("w"), log = [], tables = [], used = [];
  let answer = "", msgs = [], dashTitle = F.name, mainRep = null;
  const say = (m) => log.push(m);
  const runsK = "vai:runs:" + u, R0 = (await store.get(runsK)) || [];
  R0.unshift({ id: runId, flow: F.id, name: F.name, at: t, st: "running", msg: "Running…", by }); await store.set(runsK, R0.slice(0, 40));
  const finish = async (st, msg, extra) => { const R = (await store.get(runsK)) || []; const i = R.findIndex((x) => x.id === runId); const row = Object.assign({ id: runId, flow: F.id, name: F.name, at: t, by }, R[i] || {}, { st, msg, log }, extra || {}); if (i >= 0) R[i] = row; else R.unshift(row); await store.set(runsK, R.slice(0, 40)); await agNote(store, "auto", { u, st: st === "done" ? "done" : "fail", t: F.name, d: msg, page: "portalbot-ai.html#inbox" }); return row; };
  try {
    for (const st of F.steps) {
      if (st.t === "report") {
        const L = await reps(store, u), r = L.find((x) => x.rid === st.rid); if (!r) { say("⚠ a saved report was removed"); continue; }
        const snap = await latest(store, u, r.rid); if (!snap) { say("⚠ " + r.name + ": not captured yet"); continue; }
        if (snap.day !== istDay(t)) say("ℹ " + r.name + ": using " + snap.day + " (today not captured)");
        const T = { name: r.name + " (" + snap.day + ")", head: snap.head, rows: snap.rows, rid: r.rid, day: snap.day, rawName: r.name };
        tables.push(T); used.push(r.name); if (!mainRep) mainRep = T; say("📥 " + r.name + ": " + snap.rows.length + " rows (" + snap.day + ")");
      } else if (st.t === "compare") {
        const add = [];
        for (const T of tables.filter((x) => x.rid)) {
          const before = st.vs === 1 ? T.day : new Date(Date.parse(T.day + "T00:00:00Z") - (st.vs - 1) * 864e5).toISOString().slice(0, 10);
          const prev = await latest(store, u, T.rid, before);
          const c = compare({ name: T.rawName, day: T.day, head: T.head, rows: T.rows }, prev && Object.assign({ name: T.rawName }, prev), st.vs === 1 ? "previous capture" : st.vs + " days earlier");
          if (c) { add.push(...c); say("📈 " + T.rawName + ": compared with " + prev.day); } else say("ℹ " + T.rawName + ": no earlier day to compare yet");
        }
        tables.push(...add);
      } else if (st.t === "formula" && st.spec && mainRep) {
        const res = runLogic(mainRep, st.spec); if (res.error) { say("⚠ formula: " + res.error); continue; }
        tables.push({ name: res.title, head: res.head, rows: res.rows.map((r) => r.map((c) => String(c && typeof c === "object" ? (typeof c.v === "number" ? Math.round(c.v * 10000) / 10000 : c.v) : c))) }); say("🧮 " + res.title);
      } else if (st.t === "ask") {
        const page = { title: F.name, tables: tables.map((x) => ({ name: x.name, head: x.head, rows: x.rows })), text: "", images: [] };
        let r = null;
        if (CALC_RX.test(st.q)) { try { const sm = await smartAsk({ store, env, aiFetch, routerChat, askAI, sha }, page, st.q, true); if (sm && sm.text) r = { ok: true, text: sm.text }; } catch (e) { } }
        if (!r) { const { pageTextFor } = await import("./vai-core.mjs"); r = await askAI(env, st.q, pageTextFor(page, 30000), [], aiFetch, { system: (await import("./vai-core.mjs")).VAI_SYSTEM, label: "VWORK REPORTS (saved by the Autopilot)", ctxMax: 32000, maxTokens: 2600, task: "think", budgetMs: 60000, callMs: 45000 }); }
        if (!r || !r.ok) { say("⚠ AI busy — answer skipped"); continue; }
        answer += (answer ? "\n\n" : "") + r.text; say("✨ answer written");
      } else if (st.t === "messages") {
        const T = mainRep; if (!T) continue;
        const gi = T.head.findIndex((h) => h.toLowerCase() === (st.by || "state").toLowerCase()) >= 0 ? T.head.findIndex((h) => h.toLowerCase() === (st.by || "state").toLowerCase()) : T.head.findIndex((h) => h.toLowerCase().includes((st.by || "state").toLowerCase()));
        if (gi < 0) { say("⚠ messages: no “" + (st.by || "State") + "” column in " + T.rawName); continue; }
        const groups = {}; T.rows.forEach((r) => { const k = String(r[gi] || "").trim(); if (k) (groups[k] = groups[k] || []).push(r); });
        const names = Object.keys(groups).slice(0, 40), ctxT = names.map((k) => "### " + k + "\n" + T.head.join("\t") + "\n" + groups[k].slice(0, 25).map((r) => r.join("\t")).join("\n")).join("\n\n").slice(0, 28000);
        const r = await askAI(env, (st.q || "Short update for this group with its key numbers and one action.") + "\nReturn ONLY JSON {\"<group name>\": \"message\"} for these groups: " + JSON.stringify(names), ctxT + (answer ? "\n\nOVERALL ANSWER:\n" + answer.slice(0, 3000) : ""), [], aiFetch, { system: "You write short vChat / WhatsApp messages for vivo India state teams: a title line, 3–5 emoji bullets with exact numbers from the data, one action. Under 500 characters each. Only numbers from the data.", label: "DATA BY GROUP", json: true, raw: true, ctxMax: 32000, maxTokens: 4000, task: "think", budgetMs: 60000, callMs: 45000 });
        let j = null; try { const x = String(r.text || ""); j = JSON.parse(x.slice(x.indexOf("{"), x.lastIndexOf("}") + 1)); } catch (e) { }
        if (j) { msgs = names.filter((k) => j[k]).map((k) => ({ to: k, text: s(j[k], 900).replace(/ ?\\n ?/g, "\n") })); say("💬 " + msgs.length + " messages"); } else say("⚠ messages: AI busy");
      }
    }
    if (!answer && tables.length) answer = "**" + F.name + "** — " + used.join(", ") + "\n\n" + tables.slice(0, 3).map((x) => "**" + x.name + "**: " + x.rows.length + " rows").join("\n");
    if (!answer) { await finish("error", log.slice(-1)[0] || "Nothing to work on — capture the saved reports first."); return { ok: false }; }
    // the result goes into 🕘 History, so 📊 dashboard / Excel / Word / PDF all work on it
    const hid = "va" + Date.now().toString(36) + randomBytes(3).toString("hex"), [app, key] = u.split(":");
    const hk = `vai:h:${app}:${key}`, H = (await store.get(hk)) || [];
    H.unshift({ id: hid, at: t, title: F.name, crumbs: F.name + " · " + used.join(", "), mode: "flow", q: F.name, a: answer.slice(0, 12000), rows: tables.reduce((p, x) => p + x.rows.length, 0), src: "flow" });
    H.splice(80); await store.set(hk, H);
    await store.set("vai:s:" + hid, { tables: tables.map((x) => ({ name: x.name, head: x.head, rows: x.rows.slice(0, 10000) })), text: msgs.map((m) => m.to + ": " + m.text).join("\n\n").slice(0, 20000), images: [] });
    if (F.steps.some((x) => x.t === "dashboard")) { try { const { vaiOwner } = await import("./vai-core.mjs"); await vaiOwner({ action: "vai-dash", id: hid, fresh: true }, { store, t, app, key, rec: {}, env, aiFetch, askAI }); say("📊 dashboard ready"); } catch (e) { say("⚠ dashboard: " + e.message); } }
    const notify = F.steps.some((x) => x.t === "notify");
    const row = await finish("done", "✅ " + F.name + " ready · " + used.length + " report" + (used.length === 1 ? "" : "s"), { hid, msgs, dash: F.steps.some((x) => x.t === "dashboard"), notify, headline: answer.replace(/[#*_|]/g, "").split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 2).join(" ").slice(0, 220) });
    if (notify) { const nk = "vai:news:" + u, N = (await store.get(nk)) || { seq: 0, items: [] }; N.seq++; N.items.push({ seq: N.seq, id: runId, title: "🌅 " + F.name + " is ready", text: row.headline || row.msg, at: t }); N.items = N.items.slice(-10); await store.set(nk, N); }
    F.lastDay = istDay(t); const FL = await flows(store, u), k = FL.findIndex((x) => x.id === F.id); if (k >= 0) { FL[k].lastDay = F.lastDay; await store.set("vai:flow:" + u, FL); }
    return { ok: true, run: row };
  } catch (e) { await finish("error", "Stopped: " + (e && e.message || e)); return { ok: false }; }
}

// which workflows are due now (hourly check; "capture" workflows also start right after a capture)
export async function dueFlows(store, t, list) {
  const out = []; if (await stopped(store, "auto")) return out;
  const users = list ? (await list("vai:flow:")).map((k) => k.slice(9)) : [];
  for (const u of users) {
    const F = await flows(store, u), cap = await store.get("vai:cap:" + u);
    F.forEach((f) => {
      if (!f.on || f.lastDay === istDay(t) || !f.when.days.includes(istDow(t))) return;
      if (f.when.kind === "time" && istHour(t) >= f.when.hour) out.push({ u, id: f.id });
      if (f.when.kind === "capture" && istHour(t) >= f.when.hour + 2 && (!cap || cap.day !== istDay(t))) out.push({ u, id: f.id });   // no capture 2 h after the time: run on the latest data
    });
  }
  return out;
}
export async function startJob(store, u, flowId, by, { jobFetch, siteUrl }) {
  const job = randomBytes(8).toString("hex");
  await store.set("vaiflowjob:" + job, { u, flow: flowId, at: Date.now(), by });
  if (jobFetch && siteUrl) { const ac = new AbortController(); setTimeout(() => ac.abort(), 6000); try { await jobFetch(siteUrl + "/.netlify/functions/vaiflow-background", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ job }), signal: ac.signal }); } catch (e) { } }
  return job;
}

// ---------------------------------------------------------------- 💬 Ask BI: one question over everything saved
const ASK_SYS = `You are "Ask BI", the vivo India Business Innovation assistant. You know the person's saved vWork reports (daily snapshots), their earlier AI answers (vWork / vChat), their workflows and the BI tools. Pick what is needed to answer the QUESTION.
Return ONLY JSON: {"reports":[{"rid":"...","day":"YYYY-MM-DD or latest"}],"answers":["history id", …],"tools":true|false,"calc":true|false}
- reports: saved reports (and which days) whose data answers the question; for "vs yesterday / last week / trend" include several days.
- answers: earlier answers that hold the facts (e.g. a vChat screen summary).
- tools: true if the question is about which BI tool to use / how to do something in the BI app.
- calc: true if it needs counting / totals / differences / %.`;
export async function askBI(ctx, u, b) {
  const { store, env, aiFetch, askAI } = ctx, q = s(b.q, 1500);
  if (!q) return J(400, { ok: false, error: "Type a question." });
  const L = await reps(store, u), [app, key] = u.split(":"), H = ((await store.get(`vai:h:${app}:${key}`)) || []).slice(0, 40);
  const cat = [];
  for (const r of L) { const idx = ((await store.get(`vai:snapi:${u}:${r.rid}`)) || []).slice(0, 10); const sn = idx[0] ? await snapOf(store, u, r.rid, idx[0]) : null; cat.push("REPORT rid=" + r.rid + " \"" + r.name + "\" days: " + (idx.join(", ") || "none yet") + (sn ? " · columns: " + sn.head.join(", ") : "")); }
  H.forEach((h) => cat.push("ANSWER id=" + h.id + " · " + new Date(h.at + 19800000).toISOString().slice(0, 16).replace("T", " ") + " · " + (h.crumbs || h.title) + " · " + s(h.q || h.mode, 80) + " · " + s(String(h.a).replace(/[#*|]/g, ""), 160)));
  const p0 = await askAI(env, "QUESTION: " + q + "\nTODAY: " + istDay(Date.now()), cat.join("\n").slice(0, 24000), (b.history || []).slice(-4).map((h) => ({ q: s(h.q, 400), a: s(h.a, 800) })), aiFetch, { system: ASK_SYS, label: "WHAT IS SAVED", json: true, raw: true, maxTokens: 600, task: "fast", budgetMs: 9000, callMs: 8000 });
  let plan = null; try { const x = String(p0.text || ""); plan = JSON.parse(x.slice(x.indexOf("{"), x.lastIndexOf("}") + 1)); } catch (e) { }
  if (plan && !(plan.reports && plan.reports.length) && !(plan.answers && plan.answers.length) && !plan.tools) plan = null;
  plan = plan || { reports: L.slice(0, 3).map((r) => ({ rid: r.rid, day: "latest" })), answers: H.slice(0, 3).map((h) => h.id), tools: false, calc: CALC_RX.test(q) };
  const tables = [], used = [];
  for (const x of (plan.reports || []).slice(0, 6)) { const r = L.find((y) => y.rid === x.rid); if (!r) continue; const sn = x.day && x.day !== "latest" ? Object.assign({ day: x.day }, (await snapOf(store, u, r.rid, x.day)) || {}) : await latest(store, u, r.rid); if (!sn || !sn.head) continue; tables.push({ name: r.name + " (" + sn.day + ")", head: sn.head, rows: sn.rows }); used.push("📥 " + r.name + " · " + sn.day); }
  let text = "";
  for (const id of (plan.answers || []).slice(0, 5)) { const h = H.find((y) => y.id === id); if (!h) continue; const d = (await store.get("vai:s:" + id)) || {}; text += "\n\n=== EARLIER ANSWER (" + (h.crumbs || h.title) + ", " + new Date(h.at + 19800000).toISOString().slice(0, 16).replace("T", " ") + ") ===\nQ: " + (h.q || h.mode) + "\nA: " + h.a + (d.text ? "\nSCREEN TEXT: " + String(d.text).slice(0, 6000) : ""); (d.tables || []).slice(0, 2).forEach((t2) => tables.push(t2)); used.push("🕘 " + s(h.q || h.title, 50)); }
  if (plan.tools) { const { LINK_CATALOG } = await import("./link-catalog.mjs"); text += "\n\n=== BI TOOLS ===\n" + Object.entries(LINK_CATALOG).map(([p, c]) => c.icon + " " + c.name + " (" + p + ")").join("\n"); used.push("🧰 BI tools list"); }
  if (app === "admin" && /stock|inventor|sold|sell|sale|activat|model|store|dealer|स्टॉक|बिक्री|maal|bik/i.test(q)) try { const { ivrFacts, ivrParts } = await import("./inv-core.mjs"); if ((await ivrParts(store, "")).length) { const f1 = await ivrFacts(store, { by: "state" }, Date.now()), f2 = await ivrFacts(store, { by: "model", limit: 25 }, Date.now()); text += "\n\n=== 📦 INVENTORY REPORTS ===\n" + f1 + "\n\n" + f2; used.push("📦 Inventory reports"); } } catch (e) { }   // counted figures, no rows
  if (app === "admin" && /staff|people|personnel|employee|vba|vbm|promoter|resign|joined|joining|attrition|headcount|on duty|activated user|user account|login|vwork user|disabled|कर्मचारी|स्टाफ/i.test(q)) try { const { ivrPeople } = await import("./inv-core.mjs"), f = await ivrPeople(store, {}); if (!/^No personnel/.test(f)) { text += "\n\n=== 👥 PERSONNEL AND USER REPORTS ===\n" + f; used.push("👥 Personnel & user reports"); } } catch (e) { }   // counted figures, no names
  const seenT = new Set(), uniq = cleanTables(tables).filter((x) => { const k = x.name + "|" + x.rows.length + "|" + x.head.join(","); if (seenT.has(k)) return false; seenT.add(k); return true; });
  const page = { title: "Ask BI", tables: uniq, text, images: [] };
  let r = null;
  if ((plan.calc || CALC_RX.test(q)) && page.tables.length) { try { const sm = await smartAsk({ store, env, aiFetch, routerChat, askAI, sha }, page, q, true); if (sm && sm.text) r = { ok: true, text: sm.text }; } catch (e) { } }
  if (!r) { const V = await import("./vai-core.mjs"); r = await askAI(env, q, V.pageTextFor(page, 26000), (b.history || []).slice(-4).map((h) => ({ q: s(h.q, 400), a: s(h.a, 1200) })), aiFetch, { system: V.VAI_SYSTEM + "\nYou are answering in Ask BI over the person's saved data (listed below). Say which source each fact comes from. If nothing saved answers it, say what to save or capture.", label: "SAVED DATA", ctxMax: 28000, maxTokens: 2000, task: "think", budgetMs: 16000, callMs: 14000 }); }
  if (!r || !r.ok) return J(502, { ok: false, error: "The AI is busy — try again in a minute." });
  // keep it in History too
  const hid = "va" + Date.now().toString(36) + randomBytes(3).toString("hex"), hk = `vai:h:${app}:${key}`, HH = (await store.get(hk)) || [];
  HH.unshift({ id: hid, at: Date.now(), title: "Ask BI", crumbs: "💬 Ask BI", mode: "ask", q, a: String(r.text).slice(0, 12000), rows: page.tables.reduce((p, x) => p + x.rows.length, 0), src: "askbi" }); HH.splice(80); await store.set(hk, HH); try { const { archiveAdd } = await import("./vai-search.mjs"); await archiveAdd(store, { app, key }, HH[0], page); } catch (e) { }
  await store.set("vai:s:" + hid, { tables: page.tables.slice(0, 6), text: text.slice(0, 30000), images: [] });
  return J(200, { ok: true, id: hid, answer: r.text, used });
}

// ---------------------------------------------------------------- actions
export async function vaiFlowOwner(b, ctx) {
  const { store, t, app, key } = ctx, u = app + ":" + key, a = b.action;
  if (a === "vai-rep-list") { const L = await reps(store, u); const cap = await store.get("vai:cap:" + u); return J(200, { ok: true, reps: L, cap, flows: await flows(store, u), steps: STEP_TYPES, logic: LOGIC }); }
  if (a === "vai-rep-save") return saveRep(store, u, b);
  if (a === "vai-rep-edit") { const L = await reps(store, u), r = L.find((x) => x.rid === b.rid); if (!r) return J(404, { ok: false, error: "Not found" }); if (b.name != null) r.name = s(b.name, 80) || r.name; if (b.auto != null) r.auto = !!b.auto; await store.set("vai:rep:" + u, L); return J(200, { ok: true, reps: L }); }
  if (a === "vai-rep-del") { const L = (await reps(store, u)).filter((x) => x.rid !== b.rid); await store.set("vai:rep:" + u, L); const idx = (await store.get(`vai:snapi:${u}:${b.rid}`)) || []; for (const d of idx) { try { await store.delete(`vai:snap:${u}:${b.rid}:${d}`); } catch (e) { } } try { await store.delete(`vai:snapi:${u}:${b.rid}`); } catch (e) { } return J(200, { ok: true, reps: L }); }
  if (a === "vai-snap-get") { const sn = b.day ? await snapOf(store, u, b.rid, b.day) : await latest(store, u, b.rid); const idx = (await store.get(`vai:snapi:${u}:${b.rid}`)) || []; return J(200, { ok: true, snap: sn ? { day: sn.day || b.day, head: sn.head, rows: sn.rows.slice(0, b.full ? 10000 : 300), n: sn.rows.length, at: sn.at } : null, days: idx }); }
  if (a === "vai-flow-save") {
    const F = await flows(store, u); let f = cleanFlow(b.flow || {});
    if (b.template === "morning") f = cleanFlow(Object.assign({ id: (F.find((x) => /Morning Autopilot/.test(x.name)) || {}).id }, morningTemplate(await reps(store, u))));
    const i = F.findIndex((x) => x.id === f.id); if (i >= 0) { f.lastDay = F[i].lastDay; F[i] = f; } else { if (F.length >= 20) return J(400, { ok: false, error: "20 workflows is the limit." }); F.push(f); }
    await store.set("vai:flow:" + u, F); return J(200, { ok: true, flow: f, flows: F });
  }
  if (a === "vai-flow-del") { const F = (await flows(store, u)).filter((x) => x.id !== b.id); await store.set("vai:flow:" + u, F); return J(200, { ok: true, flows: F }); }
  if (a === "vai-flow-run") { const F = (await flows(store, u)).find((x) => x.id === b.id); if (!F) return J(404, { ok: false, error: "Not found" }); await startJob(store, u, F.id, "manual", ctx); return J(200, { ok: true, msg: "Started — the result shows in 📬 Inbox in about a minute." }); }
  if (a === "vai-runs") { const R = (await store.get("vai:runs:" + u)) || []; return J(200, { ok: true, runs: R }); }
  if (a === "vai-run-del") { const R = ((await store.get("vai:runs:" + u)) || []).filter((x) => x.id !== b.id); await store.set("vai:runs:" + u, R); return J(200, { ok: true, runs: R }); }
  if (a === "vai-askbi") return askBI(ctx, u, b);
  return J(400, { ok: false, error: "Unknown action" });
}
// from the ✨ panel / capture runner (vai token)
export async function vaiFlowPublic(b, ctx, who) {
  const { store, t } = ctx, u = who.app + ":" + who.key;
  if (b.action === "vai-p-rep-save") return saveRep(store, u, b);
  if (b.action === "vai-p-reps") {   // reports in a 🤖 Regression Robot suite are read in full (deep), so every day's snapshot compares like with like
    const inSuite = new Set(); ((await store.get("rgx:suite:" + u)) || []).forEach((su) => (su.rids || []).forEach((r) => inSuite.add(r)));
    return J(200, { ok: true, reps: (await reps(store, u)).filter((r) => r.auto !== false).map((r) => (inSuite.has(r.rid) ? Object.assign({}, r, { deep: 1 }) : r)) });
  }
  if (b.action === "vai-p-snap") return saveSnap(store, u, b, t, ctx);
  if (b.action === "vai-p-menu") {   // 🗂 the report links of vWork's left menu (helper 2.10+), for 🤖 Regression Robot → Add reports
    const ok = (x) => /^https:\/\/([a-z0-9-]+\.)*vivo\.(xyz|com|in|com\.cn)\//i.test(x);
    const N = (Array.isArray(b.items) ? b.items : []).slice(0, 400).map((x) => ({ name: s(x && x.name, 80), url: s(x && x.url, 600), group: s(x && x.group, 60) })).filter((x) => x.name && ok(x.url));
    const M = (await store.get("vai:menu:" + u)) || { items: [] }, by = {}; M.items.concat(N).forEach((x) => { by[x.url] = Object.assign(by[x.url] || {}, x, { at: t }); });
    M.items = Object.values(by).sort((p, q) => (q.at || 0) - (p.at || 0)).slice(0, 600); M.at = t; await store.set("vai:menu:" + u, M);
    return J(200, { ok: true, n: M.items.length });
  }
  if (b.action === "vai-p-pull") { const { pullTake } = await import("./data-agent.mjs"); const inv = who.app === "admin" ? await (await import("./inv-core.mjs")).ivrWeb(store, String(who.key).toLowerCase(), t).catch(() => null) : null; return J(200, { ok: true, reps: await pullTake(store, u, t), ...(inv ? { inv } : {}) }); }   // 🔄 the helper asks every minute: anything the BI Agent wants read? ⏰ any automatic fetch of the inventory report due?
  if (b.action === "vai-p-cap-done") {
    const why = {}; (Array.isArray(b.why) ? b.why : []).slice(0, 40).forEach((x) => { if (x && x.name) why[s(x.name, 80)] = s(x.why, 200); });
    await store.set("vai:cap:" + u, { day: istDay(t), at: t, n: +b.n || 0, fail: (Array.isArray(b.fail) ? b.fail : []).slice(0, 40).map((x) => s(x, 80)), why });
    try { const { pullCapDone } = await import("./data-agent.mjs"); await pullCapDone(ctx, u, Array.isArray(b.fail) ? b.fail.slice(0, 40) : [], why); } catch (e) { }
    const F = (await flows(store, u)).filter((f) => f.on && f.when.kind === "capture" && f.lastDay !== istDay(t));
    for (const f of F) await startJob(store, u, f.id, "capture", ctx);
    return J(200, { ok: true, started: F.length });
  }
  return J(400, { ok: false, error: "Unknown action" });
}
// for the app's notification check: new Autopilot results
export async function vaiNews(store, app, key) { try { const { agentDue } = await import("./vai-agent.mjs"); await agentDue(store, app + ":" + key, Date.now()); } catch (e) { } const N = await store.get(`vai:news:${app}:${key}`); return N && N.items && N.items.length ? N : null; }
