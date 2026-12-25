// Four HO tools built on what the BI app already holds:
//   🗺 KPI Lineage Map (lin-)          KPIs → Agile BI SQL datasets → tables / columns, + vWork reports; "what breaks if X changes"
//   ⏳ Approval Bottleneck Analyzer (apb-)  vWork Process Center approval trails → slow steps / approvers, SLA, stuck now, chase notes
//   📡 vWork Release Radar (rad-)     column / menu / filter changes on vWork pages (from ✨ vWork AI reads + daily snapshots) + impact
//   ⚙️ BI Automation Studio (au-)     when THIS happens in a saved vWork report → do THAT (AI summary, notify, e-mail, vChat text, webhook, re-check)
// Storage
//   lin:data   { ds:[{id,name,sql,tables,outs,refs,filters,dash,owner,upd}], kpi:[{id,name,ds,out,formula,dash,owner,note}] }
//   apb:idx [ {id,name,at,n} ]   apb:set:<id> { name, at, map, rows:[[doc,proc,state,node,approver,recv,act,status]], sla }   apb:ai:<id> {…}
//   rad:cat { pages: { <key>: { title, crumbs, url, vers:[{at,day,head,filters,src}] } }, at }   rad:ign [keys]
//   au:list [ recipe ]   au:runs [ run ]   au:pend [ {rid, due, recipe, hits} ]   aujob:<id>
import { randomBytes } from "node:crypto";
import { SQ_TABLES } from "./sq-core.mjs";
import { stopped, note as agNote } from "./agents-core.mjs";   // 🎛 Control Room: stop button and log

const J = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const s = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n || 200);
const nid = (p) => p + Date.now().toString(36) + randomBytes(3).toString("hex");
const istDay = (t, back) => new Date(t + 19800000 - (back || 0) * 864e5).toISOString().slice(0, 10);
const istHour = (t) => new Date(t + 19800000).getUTCHours();
const istDow = (t) => new Date(t + 19800000).getUTCDay();
const nv = (v) => { const t = String(v == null ? "" : v).replace(/[,₹\s]/g, "").replace(/%$/, ""); return /^-?\d+(\.\d+)?$/.test(t) && t.length < 16 ? +t : null; };
function jsonOf(t) { t = String(t || "").replace(/```(json)?/gi, ""); const a = t.indexOf("{"), z = t.lastIndexOf("}"); if (a < 0 || z <= a) return null; try { return JSON.parse(t.slice(a, z + 1)); } catch (e) { return null; } }
const lev = (a, b) => { a = String(a).toLowerCase(); b = String(b).toLowerCase(); if (a === b) return 0; const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
const sim = (a, b) => { const m = Math.max(String(a).length, String(b).length) || 1; return 1 - lev(a, b) / m; };

// ================================================================ 🗺 SQL parsing (deterministic)
const KW = new Set("select from where join left right inner outer full cross on and or group by order having limit union all as with case when then else end distinct not in is null like between exists over partition rows range interval lateral using natural offset fetch top values set into".split(" "));
export function parseSql(sql) {
  let q = String(sql || "").replace(/--[^\n]*/g, " ").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\s+/g, " ").trim();
  const ctes = []; q.replace(/(?:\bwith\b|,)\s*([`"\w]+)\s+as\s*\(/gi, (m, n) => { ctes.push(n.replace(/[`"]/g, "").toLowerCase()); return m; });
  const tables = {}, alias = {};
  const tr = /\b(from|join)\s+((?:[`"\[]?[\w$]+[`"\]]?\.){0,2}[`"\[]?[\w$]+[`"\]]?)(?:\s+(?:as\s+)?([`"]?\w+[`"]?))?/gi; let m;
  while ((m = tr.exec(q))) { const t = m[2].replace(/[`"\[\]]/g, ""), al = (m[3] || "").replace(/[`"]/g, ""); if (/^\(/.test(m[2]) || KW.has(t.toLowerCase())) continue; if (ctes.includes(t.toLowerCase())) { if (al && !KW.has(al.toLowerCase())) alias[al.toLowerCase()] = "(" + t + ")"; continue; } tables[t] = tables[t] || { name: t, cols: {} }; alias[t.toLowerCase()] = t; alias[t.split(".").pop().toLowerCase()] = t; if (al && !KW.has(al.toLowerCase())) alias[al.toLowerCase()] = t; }
  const refs = {}; q.replace(/\b([A-Za-z_]\w*)\.([A-Za-z_]\w*|`[^`]+`|"[^"]+")/g, (mm, a, c) => { const t = alias[a.toLowerCase()]; if (t && tables[t]) { const cc = c.replace(/[`"]/g, ""); tables[t].cols[cc] = 1; refs[t + "." + cc] = 1; } return mm; });
  // outputs: top-level SELECT list of the LAST select (the one that shapes the result)
  const outs = []; const low = q.toLowerCase(); let sel = -1, d = 0;
  for (let i = 0; i < q.length; i++) { const c = q[i]; if (c === "(") d++; else if (c === ")") d--; else if (d === 0 && low.startsWith("select", i) && /\W/.test(q[i - 1] || " ")) sel = i; }
  if (sel >= 0) { let i = sel + 6, dd = 0, cur = "", list = [];
    for (; i < q.length; i++) { const c = q[i]; if (c === "(") dd++; if (c === ")") dd--; if (dd === 0 && low.startsWith(" from ", i)) break; if (dd === 0 && c === ",") { list.push(cur); cur = ""; } else cur += c; }
    list.push(cur);
    list.map((x) => x.trim().replace(/^distinct\s+/i, "")).filter(Boolean).forEach((x) => { const am = x.match(/\s+(?:as\s+)?([`"]?[\w\u0080-￿ ]+[`"]?|'[^']+')$/i); let name = "", expr = x; if (am && !/^[\w.]+$/.test(x)) { name = am[1].replace(/[`"']/g, "").trim(); expr = x.slice(0, am.index).trim(); } else name = x.split(".").pop().replace(/[`"]/g, ""); const agg = (expr.match(/\b(sum|count|avg|min|max|count_distinct|approx_count_distinct)\s*\(/i) || [])[1] || ""; outs.push({ name: s(name, 80), expr: s(expr, 300), agg: agg.toLowerCase(), kpi: !!agg || /\/|\*|-/.test(expr) && /\(/.test(expr) }); });
  }
  const wm = q.match(/\bwhere\b([\s\S]*?)(\bgroup\s+by\b|\border\s+by\b|\blimit\b|\bunion\b|$)/i);
  const gm = q.match(/\bgroup\s+by\b([\s\S]*?)(\border\s+by\b|\bhaving\b|\blimit\b|$)/i);
  return { tables: Object.values(tables).map((t) => ({ name: t.name, cols: Object.keys(t.cols) })), outs, refs: Object.keys(refs), filters: wm ? s(wm[1], 400) : "", group: gm ? s(gm[1], 200) : "", ctes };
}

// ================================================================ ⚙️ automation engine (also used by the hourly schedule)
const AGG = { sum: (a) => a.reduce((x, y) => x + y, 0), avg: (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0, count: (a) => a.length, min: (a) => a.length ? Math.min(...a) : 0, max: (a) => a.length ? Math.max(...a) : 0 };
async function snapOf(store, u, rid, back) { const days = (await store.get(`vai:snapi:${u}:${rid}`)) || []; const day = days[back || 0]; return day ? Object.assign({ day }, (await store.get(`vai:snap:${u}:${rid}:${day}`)) || {}) : null; }
function measure(snap, c) {   // → [{ g, v }] for the condition (overall or per group)
  if (!snap || !snap.head) return [];
  const H = snap.head.map((h) => String(h).toLowerCase()), ix = (n) => H.indexOf(String(n || "").toLowerCase()), ci = ix(c.col), bi = c.by ? ix(c.by) : -1, fi = c.fcol ? ix(c.fcol) : -1;
  if (ci < 0 && c.agg !== "count") return [];
  const G = {}; (snap.rows || []).forEach((r) => { if (fi >= 0 && String(r[fi]).toLowerCase() !== String(c.fval || "").toLowerCase()) return; if (/^(grand\s*)?total$/i.test(String(r[0] || "").trim())) return; const g = bi >= 0 ? String(r[bi] || "—") : "All"; const v = ci >= 0 ? nv(r[ci]) : 1; if (v == null && c.agg !== "count") return; (G[g] = G[g] || []).push(v == null ? 1 : v); });
  return Object.keys(G).map((g) => ({ g, v: Math.round((AGG[c.agg] || AGG.sum)(G[g]) * 100) / 100 }));
}
const OPS = { lt: (v, x) => v < x, gt: (v, x) => v > x, le: (v, x) => v <= x, ge: (v, x) => v >= x, eq: (v, x) => v === x };
export async function evalRecipe(store, R, t) {
  const src = R.src || {}, now = await snapOf(store, src.u, src.rid, 0);
  if (!now) return { ok: false, msg: "No snapshot of “" + (src.name || "the report") + "” yet — save it for Autopilot in the ✨ vWork AI panel." };
  if (!R.cond || !R.cond.on) return { ok: true, snap: now, hits: [{ g: "All", v: null, why: "every run" }], all: [] };
  const c = R.cond, cur = measure(now, c);
  let prevM = null; if (c.mode === "change") { const p = await snapOf(store, src.u, src.rid, 1); prevM = p ? measure(p, c) : []; }
  const hits = [];
  cur.forEach((x) => { if (c.mode === "change") { const p = (prevM || []).find((y) => y.g === x.g); if (!p || !p.v) return; const ch = Math.round((x.v - p.v) / Math.abs(p.v) * 1000) / 10; if (OPS[c.op](ch, +c.val)) hits.push({ g: x.g, v: x.v, prev: p.v, ch, why: x.g + ": " + x.v + " vs " + p.v + " (" + (ch > 0 ? "+" : "") + ch + "%)" }); }
    else if (OPS[c.op](x.v, +c.val)) hits.push({ g: x.g, v: x.v, why: x.g + ": " + x.v }); });
  return { ok: true, snap: now, hits, all: cur };
}
async function brevo(env, to, subject, html, mailFetch) {
  if (!env || !env.BREVO_API_KEY || !env.OTP_FROM_EMAIL || !to.length) return { ok: false, error: "E-mail is not set up" };
  const r = await (mailFetch || fetch)("https://api.brevo.com/v3/smtp/email", { method: "POST", headers: { "content-type": "application/json", accept: "application/json", "api-key": env.BREVO_API_KEY }, body: JSON.stringify({ sender: { name: "vivo BI Automation", email: env.OTP_FROM_EMAIL }, to: to.slice(0, 30).map((e) => ({ email: e })), subject: subject.slice(0, 180), htmlContent: html }) }).catch(() => null);
  return r && r.ok ? { ok: true } : { ok: false, error: "E-mail failed" + (r ? " (" + r.status + ")" : "") };
}
const esc = (x) => String(x == null ? "" : x).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export async function runRecipe(store, R, deps, by, opt) {
  const t = Date.now(), { env, askAI, aiFetch, mailFetch } = deps || {}, run = { id: nid("r"), rid: R.id, name: R.name, at: t, by: by || "schedule", steps: [], st: "done" };
  const ev = await evalRecipe(store, R, t);
  if (!ev.ok) { run.st = "skip"; run.msg = ev.msg; }
  else if (!ev.hits.length) { run.st = "quiet"; run.msg = "Condition not met — nothing to do (" + ev.all.length + " value" + (ev.all.length === 1 ? "" : "s") + " checked)."; }
  else {
    const hitTxt = ev.hits.slice(0, 40).map((h) => "• " + h.why).join("\n"), title = (opt && opt.escalate ? "⏰ Still not fixed: " : "⚙️ ") + R.name;
    let summary = "", vchat = "";
    for (const a of R.actions || []) {
      try {
        if (a.t === "ai") {
          const tbl = [ev.snap.head.join(" | ")].concat((ev.snap.rows || []).slice(0, 120).map((r) => r.join(" | "))).join("\n");
          if (askAI) { const r = await askAI(env, s(a.q, 500) || "Summarise what matters in 6 short bullets with numbers and 2 actions.", "REPORT: " + (R.src.name || "") + " (" + ev.snap.day + ")\nCONDITION HITS:\n" + hitTxt + "\nTABLE:\n" + tbl, [], aiFetch, { label: "DATA", maxTokens: 900, budgetMs: 25000, callMs: 22000 }); summary = r && r.ok ? r.text : ""; }
          if (!summary) summary = "Hits:\n" + hitTxt;
          run.steps.push({ t: "ai", ok: true, out: summary.slice(0, 3000) });
        } else if (a.t === "vchat") {
          vchat = (s(a.text, 600) || "Update on {name}: {hits}").replace(/\{name\}/g, R.name).replace(/\{hits\}/g, "\n" + hitTxt).replace(/\{day\}/g, ev.snap.day) + (summary ? "\n\n" + summary.slice(0, 1200) : "");
          run.steps.push({ t: "vchat", ok: true, out: vchat });   // ready to paste — the BI app never sends vChat messages itself
        } else if (a.t === "notify") {
          const u = R.owner, nk = "vai:news:" + u, N = (await store.get(nk)) || { seq: 0, items: [] }; N.seq++; N.items.push({ seq: N.seq, id: run.id, title: title, text: (ev.hits.length + " hit" + (ev.hits.length === 1 ? "" : "s") + ": " + ev.hits.slice(0, 4).map((h) => h.why).join("; ")).slice(0, 300), at: t }); N.items = N.items.slice(-30); await store.set(nk, N);
          run.steps.push({ t: "notify", ok: true, out: "Phone notification + 📬 Inbox" });
        } else if (a.t === "email") {
          const to = String(a.to || "").split(/[,;\s]+/).map((x) => x.trim().toLowerCase()).filter((x) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x));
          const html = '<div style="font-family:Segoe UI,Arial,sans-serif;max-width:640px"><div style="background:#1F2347;color:#fff;padding:12px 16px;border-radius:12px 12px 0 0;font-weight:700">' + esc(title) + '</div><div style="border:1px solid #E5E7F0;border-top:0;padding:14px 16px;border-radius:0 0 12px 12px"><p style="margin:0 0 8px;color:#555">' + esc(R.src.name || "") + " · " + esc(ev.snap.day) + "</p><pre style=\"white-space:pre-wrap;font-family:inherit\">" + esc(hitTxt) + "</pre>" + (summary ? "<hr><div style=\"white-space:pre-wrap\">" + esc(summary) + "</div>" : "") + '<p style="color:#888;font-size:12px">Sent by BI Automation Studio · vivo Business Innovation</p></div></div>';
          const r = await brevo(env, to, title + " · " + ev.snap.day, html, mailFetch); run.steps.push({ t: "email", ok: r.ok, out: r.ok ? "Sent to " + to.join(", ") : r.error });
        } else if (a.t === "webhook") {
          const url = s(a.url, 400); if (!/^https:\/\/[^\s/]+\.[^\s]+$/i.test(url) || /localhost|127\.|10\.|192\.168\.|169\.254\./i.test(url)) { run.steps.push({ t: "webhook", ok: false, out: "Only public https:// addresses" }); continue; }
          const ac = new AbortController(); setTimeout(() => ac.abort(), 8000); const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ recipe: R.name, report: R.src.name, day: ev.snap.day, hits: ev.hits, summary }), signal: ac.signal }).catch(() => null);
          run.steps.push({ t: "webhook", ok: !!(r && r.ok), out: r ? "HTTP " + r.status : "No answer" });
        } else if (a.t === "recheck" && !(opt && opt.escalate)) {
          const P = (await store.get("au:pend")) || []; P.push({ id: nid("p"), rid: R.id, due: t + Math.max(1, +a.days || 2) * 864e5, hits: ev.hits.map((h) => h.g) }); await store.set("au:pend", P.slice(-200));
          run.steps.push({ t: "recheck", ok: true, out: "Will check again on " + istDay(t + Math.max(1, +a.days || 2) * 864e5) + " and escalate if still true" });
        }
      } catch (e) { run.steps.push({ t: a.t, ok: false, out: String(e.message || e).slice(0, 160) }); }
    }
    run.msg = ev.hits.length + " hit" + (ev.hits.length === 1 ? "" : "s") + " · " + ev.hits.slice(0, 3).map((h) => h.why).join("; ");
    run.hits = ev.hits.slice(0, 60); run.vchat = vchat; run.summary = summary.slice(0, 3000);
  }
  const L = (await store.get("au:list")) || [], x = L.find((r) => r.id === R.id); if (x) { x.last = { at: t, st: run.st, msg: s(run.msg, 200) }; if (by === "schedule") x.lastSlot = istDay(t) + "-" + istHour(t); await store.set("au:list", L); }
  const RUNS = (await store.get("au:runs")) || []; RUNS.unshift(run); await store.set("au:runs", RUNS.slice(0, 120));
  await agNote(store, "autom", { who: R.by || "", st: run.st === "done" || run.st === "ok" ? "done" : run.st === "error" || run.st === "fail" ? "fail" : "info", t: R.name || "Automation", d: run.msg || "", page: "automation.html" });
  return run;
}
export async function dueRecipes(store, t) {   // called every hour by the schedule
  if (await stopped(store, "autom")) return [];
  const L = (await store.get("au:list")) || [], h = istHour(t), dow = istDow(t), slot = istDay(t) + "-" + h, out = [];
  L.forEach((R) => { if (!R.on || R.lastSlot === slot) return; const w = R.when || {}; if (w.kind === "hourly" || (w.kind === "daily" && +w.hour === h) || (w.kind === "weekly" && +w.hour === h && (w.days || []).includes(dow))) out.push({ id: R.id }); });
  const P = (await store.get("au:pend")) || [], dueP = P.filter((p) => p.due <= t);
  if (dueP.length) { await store.set("au:pend", P.filter((p) => p.due > t)); dueP.forEach((p) => out.push({ id: p.rid, escalate: true, hits: p.hits })); }
  return out;
}
export async function startAuJob(store, items, { jobFetch, siteUrl }) {
  if (!items.length) return; const job = randomBytes(8).toString("hex"); await store.set("aujob:" + job, { items, at: Date.now() });
  if (jobFetch && siteUrl) { const ac = new AbortController(); setTimeout(() => ac.abort(), 6000); try { await jobFetch(siteUrl + "/.netlify/functions/aurun-background", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ job }), signal: ac.signal }); } catch (e) { } }
}
export async function runAuJob(store, job, deps) {
  const J0 = await store.get("aujob:" + job); if (!J0) return; await store.delete("aujob:" + job);
  const L = (await store.get("au:list")) || [];
  for (const it of J0.items.slice(0, 30)) { const R = L.find((r) => r.id === it.id); if (!R) continue;
    if (it.escalate) { const ev = await evalRecipe(store, R, Date.now()); const still = ev.ok ? ev.hits.filter((h) => (it.hits || []).includes(h.g)) : []; if (!still.length) continue; }
    await runRecipe(store, R, deps, "schedule", { escalate: !!it.escalate }); }
}

// ================================================================ actions
export async function nxAction(b, ctx) {
  const { store, app, key, rec, env, aiFetch, askAI } = ctx, a = b.action, t = Date.now(), u = app + ":" + key, by = rec.fullName || rec.username || "";
  if (app !== "admin") return J(403, { ok: false, error: "For HO only" });

  // ---------------------------------------------------------------- 🗺 KPI Lineage
  if (a === "lin-get") {
    const D = (await store.get("lin:data")) || { ds: [], kpi: [] }, skip = (await store.get("lin:skip")) || [];
    // 📚 the vWork warehouse tables + columns already loaded in the Agile BI SQL tool
    const EXTRA = ((await store.get("sq:tables:extra")) || []).filter((x) => x && x.name), ALLT = SQ_TABLES.map((x) => ({ name: x[0], en: x[1], zh: x[2], about: x[3] })).concat(EXTRA.filter((x) => !SQ_TABLES.some((y) => y[0] === x.name)).map((x) => ({ name: x.name, en: x.en || x.name, zh: x.zh || "", about: x.about || "", added: 1 })));
    const cat = await Promise.all(ALLT.map(async (x) => { const c = await store.get("sq:cols:" + x.name); return Object.assign(x, { cols: c && c.cols ? c.cols : [], at: c ? c.at : 0 }); }));
    // 🔄 every query saved in the Agile BI SQL tool becomes a dataset here (kept in step; edits there update it)
    let changed = 0;
    for (const k of ((await store.list("sq:q:" + u + ":")) || []).slice(0, 150)) { const q = await store.get(k); if (!q || !q.sql || skip.includes("sq:" + q.id)) continue; const id = "sq" + q.id, cur = D.ds.find((d) => d.id === id); if (cur && cur.sqlAt === q.at) continue;
      const p = parseSql(q.sql), it = Object.assign(cur || { dash: "", owner: by }, { id, name: s(q.title, 120) || "Saved query", sql: q.sql.slice(0, 30000), tables: p.tables, outs: p.outs, refs: p.refs, filters: p.filters, group: p.group, src: "Agile BI SQL tool", sqlAt: q.at, upd: t, by });
      if (!cur) { D.ds.push(it); p.outs.filter((o) => o.kpi).forEach((o) => { if (!D.kpi.some((kk) => kk.ds === id && kk.out === o.name)) D.kpi.push({ id: nid("k"), name: o.name, ds: id, out: o.name, formula: o.expr, dash: "", owner: by, note: "from the Agile BI SQL tool" }); }); }
      changed++; }
    if (changed) await store.set("lin:data", D);
 const reps = []; for (const k of ((await store.list("vai:rep:")) || []).slice(0, 60)) { const L = (await store.get(k)) || []; const uu = k.slice(8); for (const r of L.slice(0, 40)) { const sn = await snapOf(store, uu, r.rid, 0); reps.push({ id: "vw:" + r.rid, name: r.name, head: sn ? sn.head || [] : [], day: sn ? sn.day : "", u: uu }); } } return J(200, { ok: true, data: D, reps, cat, synced: changed }); }
  if (a === "lin-parse") return J(200, { ok: true, p: parseSql(b.sql) });
  if (a === "lin-save") {
    const D = (await store.get("lin:data")) || { ds: [], kpi: [] };
    if (b.ds) { const x = b.ds, p = parseSql(x.sql); const it = { id: s(x.id, 30) || nid("d"), name: s(x.name, 120) || "Dataset", sql: String(x.sql || "").slice(0, 30000), tables: p.tables, outs: p.outs, refs: p.refs, filters: p.filters, group: p.group, dash: s(x.dash, 300), owner: s(x.owner, 80), src: s(x.src, 40) || "Agile BI", upd: t, by };
      if (!x.id) { const same = D.ds.find((d) => d.name.toLowerCase() === it.name.toLowerCase()); if (same) it.id = same.id; }
      const i = D.ds.findIndex((d) => d.id === it.id); if (i >= 0) D.ds[i] = it; else D.ds.push(it);
      if (b.autoKpi) it.outs.filter((o) => o.kpi).forEach((o) => { if (!D.kpi.some((k) => k.ds === it.id && k.out === o.name)) D.kpi.push({ id: nid("k"), name: o.name, ds: it.id, out: o.name, formula: o.expr, dash: s(x.dash, 300), owner: s(x.owner, 80), note: "" }); }); }
    if (b.kpi) { const x = b.kpi, it = { id: s(x.id, 30) || nid("k"), name: s(x.name, 120), ds: s(x.ds, 40), out: s(x.out, 80), formula: s(x.formula, 400), dash: s(x.dash, 300), owner: s(x.owner, 80), note: s(x.note, 400) }; if (!it.name) return J(400, { ok: false, error: "Name the KPI" }); const i = D.kpi.findIndex((k) => k.id === it.id); if (i >= 0) D.kpi[i] = it; else D.kpi.push(it); }
    if (b.delDs && /^sq/.test(b.delDs)) { const sk = (await store.get("lin:skip")) || []; sk.push("sq:" + String(b.delDs).slice(2)); await store.set("lin:skip", sk.slice(-300)); }
    if (b.delDs) { D.ds = D.ds.filter((d) => d.id !== b.delDs); D.kpi = D.kpi.filter((k) => k.ds !== b.delDs || !/^d/.test(k.ds)); }
    if (b.delKpi) D.kpi = D.kpi.filter((k) => k.id !== b.delKpi);
    D.ds = D.ds.slice(0, 400); D.kpi = D.kpi.slice(0, 2000); await store.set("lin:data", D); return J(200, { ok: true, data: D });
  }
  if (a === "lin-ai") {   // explain a KPI / write the change notice
    const D = (await store.get("lin:data")) || { ds: [], kpi: [] };
    const ctxT = s(b.ctx, 6000) || D.kpi.slice(0, 80).map((k) => k.name + " = " + k.formula + " [" + ((D.ds.find((d) => d.id === k.ds) || {}).name || k.ds) + "] → " + k.dash).join("\n");
    const r = await askAI(env, s(b.q, 600), ctxT, [], aiFetch, { label: "LINEAGE", maxTokens: 1200, task: "think", budgetMs: 22000, callMs: 20000 });
    return r && r.ok ? J(200, { ok: true, text: r.text }) : J(502, { ok: false, error: "The AI is busy — try again in a minute." });
  }

  // ---------------------------------------------------------------- ⏳ Approval bottlenecks
  if (a === "apb-list") return J(200, { ok: true, sets: (await store.get("apb:idx")) || [] });
  if (a === "apb-save") {
    const rows = (Array.isArray(b.rows) ? b.rows : []).slice(0, 60000).map((r) => (Array.isArray(r) ? r : []).slice(0, 9).map((c, i) => i === 5 || i === 6 ? (+c || 0) : s(c, 120)));
    if (!rows.length) return J(400, { ok: false, error: "No rows" });
    const id = s(b.id, 30) || nid("a"), it = { id, name: s(b.name, 120) || "Approvals " + istDay(t), at: t, by, n: rows.length, sla: +b.sla || 24 };
    await store.set("apb:set:" + id, Object.assign({}, it, { map: b.map || {}, rows }));
    const I = ((await store.get("apb:idx")) || []).filter((x) => x.id !== id); I.unshift(it); await store.set("apb:idx", I.slice(0, 40)); return J(200, { ok: true, set: it });
  }
  if (a === "apb-get") { const S = await store.get("apb:set:" + s(b.id, 30)); return S ? J(200, { ok: true, set: S, ai: await store.get("apb:ai:" + S.id) }) : J(404, { ok: false, error: "Not found" }); }
  if (a === "apb-del") { await store.delete("apb:set:" + s(b.id, 30)); await store.set("apb:idx", ((await store.get("apb:idx")) || []).filter((x) => x.id !== b.id)); return J(200, { ok: true }); }
  if (a === "apb-ai") {
    const sum = JSON.stringify(b.summary || {}).slice(0, 14000);
    const sys = `You analyse vivo India's vWork Process Center approval data (state companies, forms, approval steps). Use ONLY the numbers given. Return ONLY JSON {"headline":"one line","insights":[{"icon":"emoji","text":"one line with numbers"}] (5-7),"actions":[{"text":"what to change","owner":"who","impact":"short","priority":"High|Medium|Low"}] (4-6),"chase":[{"approver":"name","message":"short polite vChat reminder naming the pending count / oldest days"}] (for the 3-6 slowest approvers with pending items)}`;
    const r = await askAI(env, "Find the bottlenecks and what to do.", sum, [], aiFetch, { system: sys, label: "APPROVAL SUMMARY", json: true, raw: true, maxTokens: 2500, task: "think", budgetMs: 24000, callMs: 22000 });
    const j = r && r.ok ? jsonOf(r.text) : null; if (!j) return J(502, { ok: false, error: "The AI is busy — try again in a minute." });
    const out = { headline: s(j.headline, 240), insights: (j.insights || []).slice(0, 8).map((x) => ({ icon: s(x.icon, 4) || "💡", text: s(x.text, 240) })), actions: (j.actions || []).slice(0, 8).map((x) => ({ text: s(x.text, 200), owner: s(x.owner, 60), impact: s(x.impact, 120), priority: s(x.priority, 10) })), chase: (j.chase || []).slice(0, 8).map((x) => ({ approver: s(x.approver, 80), message: s(x.message, 500) })), at: t };
    if (b.id) await store.set("apb:ai:" + s(b.id, 30), out); return J(200, { ok: true, ai: out });
  }

  // ---------------------------------------------------------------- 📡 Release radar
  if (a === "rad-scan") {
    const C = (await store.get("rad:cat")) || { pages: {} }, pages = C.pages; let added = 0;
    const put = (k, title, crumbs, url, v) => { const P = pages[k] = pages[k] || { title, crumbs, url, vers: [] }; P.title = title || P.title; P.crumbs = crumbs || P.crumbs; P.url = url || P.url; const last = P.vers[P.vers.length - 1]; const sig = JSON.stringify([v.head, v.filters || ""]); if (last && JSON.stringify([last.head, last.filters || ""]) === sig) { last.seen = Math.max(last.seen || last.at, v.at); return; } if (P.vers.some((x) => x.at === v.at)) return; P.vers.push(v); P.vers.sort((x, y) => x.at - y.at); P.vers = P.vers.slice(-25); added++; };
    const keyOf = (url, title) => { let p = ""; try { const x = new URL(url); p = x.pathname + (x.hash || "").replace(/\?.*$/, ""); } catch (e) { p = String(url || ""); } return (p.replace(/\d{5,}/g, "#") || "") + "|" + String(title || "").toLowerCase().slice(0, 60); };
    // daily snapshots of saved reports (best source: same report, day after day)
    for (const k of ((await store.list("vai:rep:")) || []).slice(0, 80)) { const uu = k.slice(8), L = (await store.get(k)) || []; for (const r of L.slice(0, 40)) { const days = ((await store.get(`vai:snapi:${uu}:${r.rid}`)) || []).slice(0, 20).reverse(); for (const d of days) { const sn = await store.get(`vai:snap:${uu}:${r.rid}:${d}`); if (sn && sn.head && sn.head.length) put(keyOf(r.url, r.name), r.name, sn.crumbs || "", r.url, { at: sn.at || Date.parse(d), day: d, head: sn.head.map((x) => s(x, 60)), filters: s(sn.filters, 300), rows: (sn.rows || []).length, src: "snapshot" }); } } }
    // pages read in the ✨ panel (answers)
    for (const k of ((await store.list("vai:h:")) || []).slice(0, 120)) { const H = (await store.get(k)) || []; for (const h of H.slice(0, 40)) { if (!h.url) continue; const S2 = await store.get("vai:s:" + h.id); const T0 = S2 && (S2.tables || [])[0]; if (!T0 || !T0.head || !T0.head.length) continue; put(keyOf(h.url, h.title), h.title, "", h.url, { at: h.at, day: istDay(h.at), head: T0.head.map((x) => s(x, 60)), filters: "", rows: (T0.rows || []).length, src: "panel" }); } }
    C.at = t; await store.set("rad:cat", C);
    return J(200, { ok: true, added, n: Object.keys(pages).length });
  }
  if (a === "rad-get") {
    const C = (await store.get("rad:cat")) || { pages: {} }, ign = (await store.get("rad:ign")) || [], changes = [];
    Object.entries(C.pages).forEach(([k, P]) => { for (let i = 1; i < P.vers.length; i++) { const A = P.vers[i - 1], B = P.vers[i]; const ha = A.head || [], hb = B.head || [], gone = ha.filter((x) => !hb.includes(x)), neu = hb.filter((x) => !ha.includes(x)), ren = [];
      const subseq = (x, y) => { x = String(x).toLowerCase().replace(/[^a-z0-9%]/g, ""); y = String(y).toLowerCase().replace(/[^a-z0-9%]/g, ""); if (x.length > y.length) [x, y] = [y, x]; if (!x || x[0] !== y[0]) return 0; let j = 0; for (const c of y) if (c === x[j]) j++; return j === x.length ? 0.7 : 0; };
      gone.slice().forEach((g) => { const best = neu.map((n) => [n, Math.max(sim(g, n), subseq(g, n))]).sort((x, y) => y[1] - x[1])[0]; if (best && best[1] >= 0.6) { ren.push([g, best[0]]); gone.splice(gone.indexOf(g), 1); neu.splice(neu.indexOf(best[0]), 1); } });
      if (gone.length === 1 && neu.length === 1 && ha.indexOf(gone[0]) === hb.indexOf(neu[0])) { ren.push([gone[0], neu[0]]); gone.length = 0; neu.length = 0; }
      const moved = !gone.length && !neu.length && !ren.length && ha.join("|") !== hb.join("|"), fch = (A.filters || "") !== (B.filters || "") && A.src === B.src, drop = A.rows > 50 && B.rows < A.rows * 0.4;
      if (gone.length || neu.length || ren.length || moved || fch || drop) { const id = k + "@" + B.at; if (ign.includes(id)) continue; changes.push({ id, page: P.title, url: P.url, crumbs: P.crumbs, from: A.day, to: B.day, at: B.at, added: neu, removed: gone, renamed: ren, moved, filters: fch ? [A.filters, B.filters] : null, rows: drop ? [A.rows, B.rows] : null, src: B.src }); } } });
    changes.sort((x, y) => y.at - x.at);
    // impact: where the changed names are used
    const D = (await store.get("lin:data")) || { ds: [], kpi: [] }, flows = [];
    for (const k of ((await store.list("vai:flow:")) || []).slice(0, 80)) { ((await store.get(k)) || []).forEach((f) => flows.push({ u: k.slice(9), name: f.name, text: JSON.stringify(f.steps || []) })); }
    const AU = (await store.get("au:list")) || [];
    changes.forEach((c) => { const names = c.removed.concat(c.renamed.map((r) => r[0])).map((x) => x.toLowerCase()); if (!names.length) { c.impact = []; return; } const hit = (txt) => names.filter((n) => n && String(txt).toLowerCase().includes(n));
      c.impact = [].concat(flows.filter((f) => hit(f.text).length).map((f) => ({ kind: "Workflow", name: f.name, via: hit(f.text).join(", ") })), AU.filter((r) => hit(JSON.stringify(r.cond || {})).length || (r.src && r.src.name === c.page)).map((r) => ({ kind: "Automation", name: r.name, via: hit(JSON.stringify(r.cond || {})).join(", ") || "same report" })), D.kpi.filter((kk) => hit(kk.formula + " " + kk.out).length).map((kk) => ({ kind: "KPI", name: kk.name, via: hit(kk.formula + " " + kk.out).join(", ") })), D.ds.filter((d) => hit(d.sql).length).map((d) => ({ kind: "Dataset", name: d.name, via: hit(d.sql).join(", ") }))).slice(0, 30); });
    return J(200, { ok: true, changes: changes.slice(0, 200), pages: Object.entries(C.pages).map(([k, P]) => ({ k, title: P.title, url: P.url, vers: P.vers.length, last: P.vers.length ? P.vers[P.vers.length - 1].day : "", cols: P.vers.length ? P.vers[P.vers.length - 1].head.length : 0 })).sort((x, y) => String(y.last).localeCompare(String(x.last))), at: C.at || 0 });
  }
  if (a === "rad-ign") { const I = (await store.get("rad:ign")) || []; if (b.id && !I.includes(b.id)) I.push(s(b.id, 300)); await store.set("rad:ign", I.slice(-500)); return J(200, { ok: true }); }
  if (a === "rad-note") {   // what-changed note for state teams (from detected changes and / or a pasted release note)
    const r = await askAI(env, "Write a short 'What changed in vWork' note for the 24 state BI teams: what changed (page → column / filter), what they must do differently, which saved reports / automations / KPIs are affected. WhatsApp / vChat friendly, emojis ok, under 180 words. Use only the facts given.", "DETECTED CHANGES:\n" + s(b.changes, 6000) + "\nRELEASE NOTE FROM IT (may be Chinese / English):\n" + s(b.release, 6000), [], aiFetch, { label: "FACTS", maxTokens: 900, budgetMs: 22000, callMs: 20000 });
    return r && r.ok ? J(200, { ok: true, text: r.text }) : J(502, { ok: false, error: "The AI is busy — try again in a minute." });
  }

  // ---------------------------------------------------------------- ⚙️ Automation Studio
  if (a === "au-get") { const reps = (await store.get("vai:rep:" + u)) || [], src = []; for (const r of reps.slice(0, 60)) { const sn = await snapOf(store, u, r.rid, 0); src.push({ rid: r.rid, name: r.name, head: sn ? sn.head || [] : [], day: sn ? sn.day : "", n: sn ? (sn.rows || []).length : 0 }); } return J(200, { ok: true, list: (await store.get("au:list")) || [], runs: ((await store.get("au:runs")) || []).slice(0, 60), src, pend: (await store.get("au:pend")) || [], mail: !!(env && env.BREVO_API_KEY) }); }
  if (a === "au-save") {
    const L = (await store.get("au:list")) || [], x = b.recipe || {};
    if (b.del) { await store.set("au:list", L.filter((r) => r.id !== b.del)); return J(200, { ok: true }); }
    const R = { id: s(x.id, 30) || nid("au"), name: s(x.name, 120) || "Automation", on: x.on !== false, owner: u, by, upd: t, when: { kind: ["hourly", "daily", "weekly", "manual"].includes(x.when && x.when.kind) ? x.when.kind : "daily", hour: Math.max(0, Math.min(23, +((x.when || {}).hour) || 9)), days: ((x.when || {}).days || [1, 2, 3, 4, 5]).map(Number).filter((d) => d >= 0 && d < 7) },
      src: { u, rid: s(x.src && x.src.rid, 60), name: s(x.src && x.src.name, 160) }, cond: x.cond && x.cond.on ? { on: true, col: s(x.cond.col, 80), agg: AGG[x.cond.agg] ? x.cond.agg : "sum", by: s(x.cond.by, 80), fcol: s(x.cond.fcol, 80), fval: s(x.cond.fval, 80), op: OPS[x.cond.op] ? x.cond.op : "lt", val: +x.cond.val || 0, mode: x.cond.mode === "change" ? "change" : "value" } : { on: false },
      actions: (Array.isArray(x.actions) ? x.actions : []).slice(0, 8).map((y) => ({ t: s(y.t, 10), q: s(y.q, 500), text: s(y.text, 600), to: s(y.to, 600), url: s(y.url, 400), days: +y.days || 2 })).filter((y) => ["ai", "notify", "email", "vchat", "webhook", "recheck"].includes(y.t)) };
    if (!R.src.rid) return J(400, { ok: false, error: "Pick the vWork report it watches" });
    if (!R.actions.length) return J(400, { ok: false, error: "Add at least one action" });
    const old = L.find((r) => r.id === R.id); if (old) { R.last = old.last; R.lastSlot = old.lastSlot; }
    const i = L.findIndex((r) => r.id === R.id); if (i >= 0) L[i] = R; else L.push(R); await store.set("au:list", L.slice(0, 100)); return J(200, { ok: true, recipe: R });
  }
  if (a === "au-test") { const L = (await store.get("au:list")) || [], R = b.recipe ? Object.assign({ owner: u, src: {} }, b.recipe, { src: Object.assign({ u }, (b.recipe || {}).src) }) : L.find((r) => r.id === b.id); if (!R) return J(404, { ok: false, error: "Not found" }); const ev = await evalRecipe(store, R, t); return J(200, { ok: true, ev: ev.ok ? { day: ev.snap.day, hits: ev.hits.slice(0, 60), all: ev.all.slice(0, 80) } : null, msg: ev.msg || "" }); }
  if (a === "au-run") { const L = (await store.get("au:list")) || [], R = L.find((r) => r.id === b.id); if (!R) return J(404, { ok: false, error: "Not found" }); const run = await runRecipe(store, R, { env, askAI, aiFetch, mailFetch: ctx.mailFetch }, by); return J(200, { ok: true, run }); }
  return J(400, { ok: false, error: "Unknown action" });
}
