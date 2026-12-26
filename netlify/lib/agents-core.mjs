// Agent Control Room — one place for every agent of the BI app: what each may do, what it did today, what waits for a person's tap, and the stop button.
// The other agents (relay-core, ready-core, reqdesk-core, rescue-core, pdev-core, interp-core) ask here before they act and write here what they did.
//
//   may(store, agent, act, n)      → { ok, how: "self" | "tap", why }     "tap" = prepare it, then ask a person with ask()
//   note(store, agent, e)          → a line in the day's log
//   ask(store, w)                  → something waits for a tap (approve / reject / open); closed by agc-decide
//   news(store, user, …)           → pop-up on the phone (the app polls "notify") and a card on the web portal
//   later(store, kind, ref, at)    → agents-tick (every 5 minutes) starts agents-background when the time has come
//   callTool(ctx, user, body)      → any action of the BI app, done with that person's own rights
//
// Storage:
//   agc:cfg                      { stop: null | { at, by, why }, a: { <agent>: { on, lim, r: { <act>: "self" | "tap" | "off" } } } }
//   agc:l:<yyyymmdd>:<ts>-<rnd>  { id, a, u, who, st, t, d, n, page, at, ms }          log (kept 45 days)
//   agc:n:<yyyymmdd>:<agent>     { <act>: n }                                          used today
//   agc:w:<id>                   { id, a, to:[user] | role, who, u, t, d, acts, note, page, ref, at, exp }   waits for a tap
//   agc:people                   { at, st: { <state>: [user] }, ho: [user] }           who gets what (rebuilt every 15 minutes)
//   agt:due:<ts>:<kind>:<ref>    1                                                     work with a time
//   agt:job:<id>                 { at, L: [{ kind, ref }] }                            one start of the background function
import { randomBytes } from "node:crypto";

export const J = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
export const s = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n || 200);
export const txt = (v, n) => String(v == null ? "" : v).replace(/\r/g, "").trim().slice(0, n || 4000);
export const nid = (p) => (p || "") + Date.now().toString(36) + randomBytes(3).toString("hex");
export const IST = 19800000;
export const istDay = (t, back) => new Date(t + IST - (back || 0) * 864e5).toISOString().slice(0, 10);
export const istTime = (t) => new Date(t + IST).toISOString().slice(0, 16).replace("T", " ");
const d8 = (t) => istDay(t).replace(/-/g, "");
export const jsonOf = (t) => { t = String(t || "").replace(/```(json)?/gi, ""); const a = t.indexOf("{"), z = t.lastIndexOf("}"); if (a < 0 || z <= a) return null; try { return JSON.parse(t.slice(a, z + 1)); } catch (e) { return null; } };
export async function pool(L, n, fn) { const out = new Array(L.length); let i = 0; await Promise.all(Array.from({ length: Math.min(n, L.length) }, async () => { while (i < L.length) { const k = i++; out[k] = await fn(L[k], k); } })); return out; }

// ------------------------------------------------------------------ who the agents are and what they may do
// act: [id, what it is, default, levels a person may choose, why it is fixed]
const S = "self", T = "tap", O = "off";
export const AGENTS = {
  relay: { n: "Relay", d: "Runs a whole process as one chain: your tools, the robot, people and reminders.", page: "relay.html", lim: 400, acts: [
    ["read", "Read files, saved vWork reports and saved logs", S, [S, O]],
    ["ai", "Ask the AI to read, write, sort or translate", S, [S, O]],
    ["make", "Make Excel, Word, PDF and CSV files", S, [S, O]],
    ["web", "Search the web or read a web page", S, [S, O]],
    ["app", "Send notifications and notices inside the BI app", T, [S, T, O]],
    ["draft", "Create drafts in other tools (lesson, requirement, to-do, minutes)", S, [S, T, O]],
    ["mail", "Send e-mails through BI", T, [T, O], "An e-mail always needs a tap."],
    ["hook", "Send data to another system (webhook)", T, [T, O], "Data leaving the BI app always needs a tap."],
    ["robot", "Start the robot in vWork or a portal", T, [T, O], "The robot starts only from your phone or computer, after your tap."]] },
  ready: { n: "Transfer Ready-Check", d: "Checks transferred phones until vivo's EMI system knows the new store.", page: "transferready.html", lim: 6000, acts: [
    ["query", "Ask vivo's query API about a phone (blocks nothing)", S, [S, O]],
    ["recheck", "Check again by itself until the phone is ready", S, [S, O]],
    ["app", "Tell the person in the BI app when phones are ready", S, [S, O]]] },
  desk: { n: "Request Desk", d: "Turns requests from chats and mails into finished work.", page: "requestdesk.html", lim: 600, acts: [
    ["read", "Read the chats and mails you chose in Auto Reply and AI Watch", S, [S, O]],
    ["plan", "Understand the request and prepare the job", S, [S, O]],
    ["look", "Run look-ups that change nothing (logs, War Room, reports)", S, [S, T, O]],
    ["act", "Run a job that changes something", T, [T, O], "A job that changes something always needs a tap."],
    ["send", "Send the reply", T, [T], "You send the reply yourself, or Auto Reply sends it at the time you set."]] },
  rescue: { n: "Counter Rescue", d: "Finds EMI requests that failed minutes ago and tells the state team what to do.", page: "portalbot-rescue.html", lim: 2000, acts: [
    ["read", "Read the EMI log while a watch station is on", S, [S, O]],
    ["app", "Alert the state team in the BI app", S, [S, O]],
    ["share", "Show the full IMEI to the state team", S, [S, O]]] },
  pdev: { n: "Partner Developer Agent", d: "Lets partner developers test, correct and finish their UAT by themselves.", page: "partnerdev.html", lim: 3000, acts: [
    ["uat", "Send UAT calls for a partner's developer", S, [S, O]],
    ["ans", "Explain errors and answer from vivo's API documents", S, [S, O]],
    ["cert", "Give the UAT certificate", T, [T, O], "The certificate always needs an HO tap."],
    ["prod", "Send production calls", O, [O], "Partner links work on UAT only."]] },
  interp: { n: "Live Interpreter", d: "Speaks Hindi, English and Chinese between two people.", page: "interpreter.html", lim: 3000, acts: [
    ["hear", "Send what was said to the AI for translation", S, [S, O]],
    ["keep", "Keep the record of a talk", T, [T, O], "A talk is kept only when you press Save."]] },
  data: { n: "Data Agent", d: "From the BI Agent chat: reads saved vWork reports again for fresh data, and prepares portal runs that you start.", page: "portalbot-ai.html#agent", lim: 500, acts: [
    ["pull", "Ask your Chrome helper or the Admin app to read saved vWork reports again (changes nothing in vWork)", S, [S, O]],
    ["answer", "Answer your question when the fresh data has arrived", S, [S, O]],
    ["push", "Prepare a run of a recorded portal task with rows, for you to check and start", T, [T, O], "The robot starts only from your phone or computer, after your tap on Run."]] },
  // the agents the app already had: the stop button and the on / off switch work for them too
  agent: { n: "BI Agent, auto jobs", d: "Jobs the BI Agent does by itself at a set time.", page: "portalbot-ai.html#agent", old: 1, acts: [["run", "Run its scheduled jobs", S, [S, O]]] },
  watch: { n: "AI Watch", d: "Reads chosen apps in your hours and keeps the action plan.", page: "portalbot-ai.html#watch", old: 1, acts: [["run", "Work out tasks from what the phone read", S, [S, O]]] },
  reply: { n: "Auto Reply", d: "Drafts replies for chosen chats and sends them at the time you set.", page: "portalbot-ai.html#reply", old: 1, acts: [["run", "Draft replies and hand them to the phone at the set time", S, [S, O]]] },
  auto: { n: "Autopilot workflows", d: "Morning brief and workflows on saved vWork reports.", page: "portalbot-ai.html#auto", old: 1, acts: [["run", "Run workflows when they are due", S, [S, O]]] },
  autom: { n: "Automation Studio", d: "When this happens in a report, do that.", page: "automation.html", old: 1, acts: [["run", "Run its rules when they are due", S, [S, O]]] },
};
export async function cfgOf(store) { const c = (await store.get("agc:cfg")) || {}; c.a = c.a || {}; return c; }
const actOf = (id, act) => ((AGENTS[id] || {}).acts || []).find((x) => x[0] === act);
export function levelOf(c, id, act) { const A = actOf(id, act); if (!A) return O; const v = ((c.a[id] || {}).r || {})[act]; return A[3].includes(v) ? v : A[2]; }
export const limOf = (c, id) => { const v = +((c.a[id] || {}).lim); return v > 0 ? v : (AGENTS[id] || {}).lim || 0; };
export const stopText = (c) => "All agents are stopped" + (c.stop && c.stop.by ? " by " + c.stop.by : "") + ". Start them again in the Agent Control Room.";
// may this agent do this now? n = how much of the daily limit it uses (0 = only ask)
export async function may(store, id, act, n) {
  const c = await cfgOf(store), A = AGENTS[id]; if (!A) return { ok: false, how: O, why: "Unknown agent" };
  if (c.stop) return { ok: false, how: O, stop: true, why: stopText(c) };
  if ((c.a[id] || {}).on === false) return { ok: false, how: O, why: A.n + " is switched off in the Agent Control Room." };
  const how = levelOf(c, id, act); if (how === O) return { ok: false, how: O, why: A.n + " may not do this: “" + ((actOf(id, act) || [])[1] || act) + "” is switched off in the Agent Control Room." };
  if (n > 0) {
    const k = "agc:n:" + d8(Date.now()) + ":" + id, u = (await store.get(k)) || {}, used = Object.values(u).reduce((x, y) => x + (+y || 0), 0), lim = limOf(c, id);
    if (lim && used + n > lim) return { ok: false, how: O, lim: true, why: A.n + " has used today's limit of " + lim.toLocaleString("en-IN") + ". HO can raise it in the Agent Control Room." };
    u[act] = (u[act] || 0) + n; await store.set(k, u);
  }
  return { ok: true, how };
}
export async function stopped(store, id) { const c = await cfgOf(store); return !!(c.stop || (id && ((c.a[id] || {}).on === false || (actOf(id, "run") && levelOf(c, id, "run") === O)))); }

// ------------------------------------------------------------------ log, approvals, pop-ups
export async function note(store, id, e) {
  const t = Date.now(), x = { id: nid("l"), a: id, u: s(e.u, 80), who: s(e.who, 60), st: ["done", "wait", "fail", "stop", "info"].includes(e.st) ? e.st : "info", t: s(e.t, 160), d: s(e.d, 400), n: +e.n || 0, page: s(e.page, 160), at: t, ms: +e.ms || 0 };
  try { await store.set("agc:l:" + d8(t) + ":" + t + "-" + x.id.slice(-4), x); } catch (err) { }
  return x;
}
export async function news(store, u, title, text, open) {
  try { const k = "vai:news:" + u, N = (await store.get(k)) || { seq: 0, items: [] }; N.seq++; N.items.push({ seq: N.seq, id: nid("n"), title: s(title, 90), text: s(text, 300), at: Date.now(), kind: "agent", open: s(open, 160) }); N.items = N.items.slice(-30); await store.set(k, N); } catch (e) { }
}
export async function ask(store, w) {   // to = users who may decide, or role "ho" = any HO admin
  const x = { id: nid("w"), a: w.a, to: (w.to || []).slice(0, 60), role: w.role === "ho" ? "ho" : "", u: s(w.u, 80), who: s(w.who, 60), t: s(w.t, 160), d: txt(w.d, 3000), rows: Array.isArray(w.rows) ? w.rows.slice(0, 40).map((r) => [s(r[0], 60), s(r[1], 300)]) : [], acts: w.acts || [["yes", "Approve"], ["no", "Reject"]], note: !!w.note, page: s(w.page, 160), ref: w.ref || {}, at: Date.now(), exp: w.exp || Date.now() + 14 * 864e5 };
  await store.set("agc:w:" + x.id, x);
  const P = x.to.length ? x.to : x.role === "ho" ? (await people(store)).ho : [];
  for (const u of P.slice(0, 40)) await news(store, u, (AGENTS[x.a] || {}).n + ": " + x.t, x.d || "Waits for your tap", "agents.html#wait=" + x.id);
  return x;
}
export async function unask(store, id) { if (id) await store.delete("agc:w:" + id); }
export async function waits(store, u, app) {
  const now = Date.now(), L = (await pool((await store.list("agc:w:")).slice(-400), 30, (k) => store.get(k))).filter(Boolean);
  return L.filter((x) => x.exp > now && (x.to.includes(u) || (x.role === "ho" && app === "admin"))).sort((a, b) => b.at - a.at);
}
export async function people(store) {
  const c = await store.get("agc:people"); if (c && Date.now() - c.at < 15 * 60e3) return c;
  const P = { at: Date.now(), st: {}, ho: [] };
  const S1 = await pool((await store.list("user:state:")).slice(0, 3000), 30, async (k) => { const r = await store.get(k); return r && !r.disabled && !r.linkOnly && r.state ? [k.slice(5), r.state] : null; });
  S1.filter(Boolean).forEach(([u, st]) => { (P.st[st] = P.st[st] || []).push(u); });
  const H = await pool((await store.list("user:admin:")).slice(0, 600), 30, async (k) => { const r = await store.get(k); return r && !r.disabled && !r.linkOnly ? k.slice(5) : null; }); P.ho = H.filter(Boolean);
  await store.set("agc:people", P); return P;
}
// the app's state name for a dealer / retailer code: BR… → Bihar, TS… → Telangana, MHP… → MHP (Pune has its own state company)
const ST2 = { BR: "Bihar", GJ: "Gujarat", AP: "Telangana", TS: "Telangana", TG: "Telangana", NE: "North East", DL: "Delhi", UP: "Uttar Pradesh", RJ: "Rajasthan", PB: "Punjab", HR: "Haryana", HP: "Himachal Pradesh", JK: "Jammu & Kashmir", UK: "Uttarakhand", UT: "Uttarakhand", MP: "Madhya Pradesh", CG: "Chhattisgarh", CT: "Chhattisgarh", OD: "Odisha", OR: "Odisha", WB: "West Bengal", JH: "Jharkhand", KA: "Karnataka", KL: "Kerala", TN: "Tamil Nadu" };
export const codeState = (v) => { const p = String(v == null ? "" : v).trim().toUpperCase().replace(/[^A-Z0-9]/g, ""); return /^MH[AMNP]/.test(p) ? p.slice(0, 3) : ST2[p.slice(0, 2)] || ""; };
export const nameOf = async (store, u) => { const r = await store.get("user:" + u); return r ? r.fullName || r.username || u : u; };

// ------------------------------------------------------------------ work with a time, and the background runner
const pad = (t) => String(Math.max(0, Math.round(t))).padStart(13, "0");
export async function later(store, kind, ref, at, old) { if (old) { try { await store.delete(old); } catch (e) { } } if (!at) return ""; const k = "agt:due:" + pad(at) + ":" + kind + ":" + ref; await store.set(k, 1); return k; }
export async function dueWork(store, now) {
  const L = (await store.list("agt:due:")).sort(), out = [], seen = new Set();
  for (const k of L) { const m = k.match(/^agt:due:(\d{13}):([a-z]+):(.+)$/); if (!m) { await store.delete(k); continue; } if (+m[1] > now) break; await store.delete(k); if (!seen.has(m[2] + m[3])) { seen.add(m[2] + m[3]); out.push({ kind: m[2], ref: m[3] }); } if (out.length >= 60) break; }
  return out;
}
export async function startWork(ctx, L) {   // runs now, in the background (no 26-second limit)
  if (!L.length) return ""; const id = randomBytes(8).toString("hex"); await ctx.store.set("agt:job:" + id, { at: Date.now(), L });
  if (ctx.siteUrl && ctx.jobFetch) { try { await ctx.jobFetch(ctx.siteUrl + "/.netlify/functions/agents-background", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ job: id }) }); } catch (e) { } }
  return id;
}
export async function runWork(ctx, id) {
  const { store } = ctx, job = await store.get("agt:job:" + id); if (!job) return; await store.delete("agt:job:" + id);
  await pool(job.L, 4, async (x) => {
    try {
      if (x.kind === "relay" || x.kind === "rlystart") { const M = await import("./relay-core.mjs"); return x.kind === "relay" ? await M.runRelay(ctx, x.ref) : await M.startByTime(ctx, x.ref); }
      if (x.kind === "ready") return await (await import("./ready-core.mjs")).recheck(ctx, x.ref);
      if (x.kind === "desk") return await (await import("./reqdesk-core.mjs")).runDesk(ctx, x.ref);
      if (x.kind === "rescue") return await (await import("./rescue-core.mjs")).closeDay(ctx, x.ref);
    } catch (e) { console.error("agent work", x.kind, x.ref, e); await note(store, x.kind === "rlystart" ? "relay" : x.kind, { st: "fail", t: "Stopped by an error", d: String((e && e.message) || e).slice(0, 300) }); }
  });
}
// any action of the BI app with the person's own rights (no token: only server code can call this)
export async function callTool(ctx, u, body) {
  const i = u.indexOf(":"), app = u.slice(0, i), key = u.slice(i + 1), { handle } = await import("./auth-core.mjs");
  const r = await handle(new Request("https://inner.local/api/auth", { method: "POST", headers: { "x-bi-app": "1", "content-type": "application/json" }, body: JSON.stringify(Object.assign({}, body, { app, username: key })) }), { store: ctx.store, env: ctx.env || {}, aiFetch: ctx.aiFetch || fetch, mailFetch: ctx.apiFetch || ctx.mailFetch || fetch, jobFetch: ctx.jobFetch || fetch, siteFetch: ctx.siteFetch || fetch, inner: { app, key } });
  try { return await r.json(); } catch (e) { return { ok: false, error: "No answer from the tool" }; }
}
export async function aiJson(ctx, q, data, system, o = {}) {   // one AI answer as JSON, asked twice if the first can't be read
  let err = ""; for (let i = 0; i < 2; i++) { const r = await ctx.askAI(ctx.env, q + (i ? "\nReturn ONLY the JSON object, nothing else." : ""), data, [], ctx.aiFetch, Object.assign({ system, label: "DATA", json: true, raw: true, maxTokens: 3000, ctxMax: 60000, task: "think", budgetMs: ctx.bg ? 90000 : 22000, callMs: ctx.bg ? 60000 : 20000 }, o)); const j = r && r.ok ? jsonOf(r.text) : null; if (j) return { ok: true, j }; err = (r && r.error) || "The AI answer couldn't be read"; if (!ctx.bg) break; }
  return { ok: false, error: err };
}

// ------------------------------------------------------------------ the page
async function dayLog(store, day, n) { const L = (await store.list("agc:l:" + day + ":")).sort().reverse().slice(0, n || 250); return (await pool(L, 30, (k) => store.get(k))).filter(Boolean); }
async function oldAgents(store, u, app) {   // the agents that existed before: how they are set for this person
  const g = async (k) => { try { return await store.get(k); } catch (e) { return null; } }, out = {};
  if (app !== "admin") return out;
  const [jobs, w, rx, fl] = await Promise.all([g("vag:job:" + u), g("vaiw:cfg:" + u), g("vrx:cfg:" + u), g("vai:flow:" + u)]);
  out.agent = { on: (jobs || []).some((x) => x.on !== false), info: (jobs || []).length + " auto job" + ((jobs || []).length === 1 ? "" : "s") };
  out.watch = { on: !!(w && (w.days || []).length), info: w && w.from != null ? "hours " + w.from + " to " + w.to : "not set up" };
  out.reply = { on: !!(rx && rx.on), info: ((rx && rx.rules) || []).length + " chats, groups or senders" };
  out.auto = { on: (fl || []).some((x) => x.on !== false), info: (fl || []).length + " workflow" + ((fl || []).length === 1 ? "" : "s") };
  return out;
}
export async function agcAction(b, ctx) {
  const { store, t, app, key, rec } = ctx, u = app + ":" + key, ho = app === "admin", who = rec.fullName || rec.username || "", a = b.action;
  if (rec.linkOnly) return J(403, { ok: false, error: "Not available on a shared link." });
  if (a === "agc-get") {
    const c = await cfgOf(store), day = /^\d{8}$/.test(b.day || "") ? b.day : d8(t), W = await waits(store, u, app), old = await oldAgents(store, u, app);
    const L = await dayLog(store, day, ho ? 400 : 250), mine = ho && b.all !== false ? L : L.filter((x) => x.u === u || (!ho && x.st0 === rec.state));
    const use = {}; if (ho) for (const id of Object.keys(AGENTS)) if (!AGENTS[id].old) { const n = (await store.get("agc:n:" + day + ":" + id)) || {}; use[id] = Object.values(n).reduce((x, y) => x + (+y || 0), 0); }
    const ag = Object.keys(AGENTS).filter((id) => ho || !["pdev"].includes(id) && !AGENTS[id].old).map((id) => { const A = AGENTS[id], R = L.filter((x) => x.a === id && (ho || x.u === u)); return { id, n: A.n, d: A.d, page: A.page, old: !!A.old, on: (c.a[id] || {}).on !== false, lim: A.old ? 0 : limOf(c, id), used: use[id] || 0, mine: old[id] || null, acts: A.acts.map((x) => ({ k: x[0], n: x[1], v: levelOf(c, id, x[0]), can: x[3], why: x[4] || "", def: x[2] })), done: R.filter((x) => x.st === "done").length, fail: R.filter((x) => x.st === "fail").length, wait: W.filter((x) => x.a === id).length, last: R[0] ? { at: R[0].at, t: R[0].t, st: R[0].st } : null }; });
    return J(200, { ok: true, ho, me: u, who, stop: c.stop || null, agents: ag, wait: W, log: mine.slice(0, 200), day, today: d8(t) });
  }
  if (a === "agc-days") {   // finished work per day and agent, the last 14 days
    if (!ho) return J(403, { ok: false, error: "HO only" });
    const out = []; for (let i = 13; i >= 0; i--) { const day = d8(t - i * 864e5), L = await dayLog(store, day, 600), n = {}; L.forEach((x) => { const z = n[x.a] = n[x.a] || [0, 0]; if (x.st === "done") z[0]++; if (x.st === "fail") z[1]++; }); out.push({ day, n }); }
    return J(200, { ok: true, days: out });
  }
  if (a === "agc-set") {
    if (!ho) return J(403, { ok: false, error: "Only HO can change what the agents may do." });
    const c = await cfgOf(store), id = s(b.id, 20), A = AGENTS[id]; if (!A) return J(400, { ok: false, error: "Unknown agent" });
    const x = c.a[id] = c.a[id] || {}; if (b.on != null) x.on = !!b.on; if (b.lim != null) x.lim = Math.max(1, Math.min(100000, Math.round(+b.lim) || A.lim || 1));
    if (b.act) { const D = actOf(id, b.act); if (!D || !D[3].includes(b.v)) return J(400, { ok: false, error: (D && D[4]) || "This can't be changed." }); x.r = x.r || {}; x.r[b.act] = b.v; }
    c.by = who; c.at = t; await store.set("agc:cfg", c);
    await note(store, id, { u, who, st: "info", t: b.on != null ? (b.on ? "Switched on" : "Switched off") : b.lim != null ? "Daily limit set to " + x.lim : "Right changed: " + (actOf(id, b.act) || [])[1] + " = " + { self: "by itself", tap: "after a tap", off: "off" }[b.v] });
    return J(200, { ok: true });
  }
  if (a === "agc-stop") {
    if (!ho) return J(403, { ok: false, error: "Only HO can stop all agents. You can switch off your own in their pages." });
    const c = await cfgOf(store); c.stop = b.on ? { at: t, by: who, why: s(b.why, 200) } : null; await store.set("agc:cfg", c);
    await note(store, "relay", { u, who, st: b.on ? "stop" : "info", t: b.on ? "All agents stopped" : "All agents started again", d: s(b.why, 200) });
    if (!b.on) { const M = await import("./relay-core.mjs"); await M.wakeAll(ctx); }
    return J(200, { ok: true, stop: c.stop });
  }
  if (a === "agc-decide") {
    const w = await store.get("agc:w:" + s(b.id, 40)); if (!w) return J(404, { ok: false, error: "This was already decided." });
    if (!(w.to.includes(u) || (w.role === "ho" && ho))) return J(403, { ok: false, error: "This waits for someone else." });
    const A = w.acts.find((x) => x[0] === b.act); if (!A) return J(400, { ok: false, error: "Choose an answer" });
    const nt = txt(b.note, 1000); let r = { ok: true };
    await store.delete("agc:w:" + w.id);   // first: two taps can't decide twice
    const D = { act: b.act, note: nt, u, who, at: t, vals: b.vals && typeof b.vals === "object" ? b.vals : null };
    try {
      if (w.a === "relay") r = await (await import("./relay-core.mjs")).decide(ctx, w, D);
      else if (w.a === "pdev") r = await (await import("./pdev-core.mjs")).decide(ctx, w, D);
      else if (w.a === "desk") r = await (await import("./reqdesk-core.mjs")).decide(ctx, w, D);
    } catch (e) { r = { ok: false, error: String((e && e.message) || e).slice(0, 200) }; }
    if (r && r.ok === false) { await store.set("agc:w:" + w.id, w); return J(400, r); }
    await note(store, w.a, { u, who, st: "done", t: A[1] + ": " + w.t, d: nt, page: w.page });
    return J(200, Object.assign({ ok: true }, r));
  }
  return J(400, { ok: false, error: "Unknown action" });
}
export const waitCount = async (store, u, app) => (await waits(store, u, app)).length;
export async function tidy(store) {   // once a day: old log lines, limits and forgotten approvals
  const cut = d8(Date.now() - 45 * 864e5); for (const p of ["agc:l:", "agc:n:"]) for (const k of (await store.list(p)).filter((x) => x.slice(6, 14) < cut).slice(0, 400)) await store.delete(k);
  for (const k of await store.list("agc:w:")) { const w = await store.get(k); if (w && w.exp < Date.now()) await store.delete(k); }
}
