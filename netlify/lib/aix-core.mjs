// 🎙 Meeting → actions · 🇨🇳 China IT bridge · 🏪 Retailer 360 · 🎤 Voice commands
//
// Meetings:  meet:<u>:<id> { id, title, date, at, text, summary, decisions, actions:[{task, owner, state, due, priority, done}], risks, followups, hid }
//            meeti:<u> [id…] newest first (60 kept)
// IT bridge: itb:<u>:<id> { id, no, at, status, history, req:{…bilingual fields…}, images:[dataURL] }   itbi:<u> [id…]   itbcfg:<u> { prefix, next }
// Retailer 360: reads payout ledgers (rpr:*), visits (visit:*), stores (store:*) and saved vWork report snapshots (vai:snap:*).
// Voice: vcmd → { intent, … } — the page carries it out (open a tool, ask BI, run a workflow…).
import { randomBytes } from "node:crypto";
import { khSTT } from "./kh-core.mjs";

const J = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const s = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, " ").trim().slice(0, n || 200);
const istDay = (t) => new Date(t + 19800000).toISOString().slice(0, 10);
const nid = (p) => p + Date.now().toString(36) + randomBytes(3).toString("hex");
function jsonOf(t) { t = String(t || "").replace(/```(json)?/gi, ""); const a = t.indexOf("{"), z = t.lastIndexOf("}"); if (a < 0 || z <= a) return null; try { return JSON.parse(t.slice(a, z + 1)); } catch (e) { return null; } }
const arr = (v, n, f) => (Array.isArray(v) ? v : []).slice(0, n).map(f).filter(Boolean);
async function useQuota(store, u, kind, max) { const k = `aix:n:${istDay(Date.now())}:${kind}:${u}`, n = ((await store.get(k)) || { n: 0 }).n; if (n >= max) return false; await store.set(k, { n: n + 1 }); return true; }
async function toHistory(store, app, key, item, data) {
  const id = "va" + Date.now().toString(36) + randomBytes(3).toString("hex"), hk = `vai:h:${app}:${key}`, H = (await store.get(hk)) || [];
  H.unshift(Object.assign({ id, at: Date.now() }, item)); H.splice(80); await store.set(hk, H);
  await store.set("vai:s:" + id, Object.assign({ tables: [], text: "", images: [] }, data || {}));
  return id;
}

// ---------------------------------------------------------------- 🎙 meetings
const MEET_SYS = `You turn a meeting transcript or rough notes (vivo India BI / sales / state teams; English, Hindi or Hinglish) into minutes and an action list.
Return ONLY JSON: {"title":"…","summary":"5–8 line summary","decisions":["…"],"actions":[{"task":"what exactly","owner":"person / team / state named in the meeting, or \\"(not named)\\"","state":"state if any","due":"YYYY-MM-DD if a date or day was said, else \\"\\"","priority":"high|medium|low"}],"risks":["…"],"followups":[{"to":"owner","message":"short polite follow-up message for vChat / WhatsApp with the task and the date"}]}
Rules: only what was said — no invented owners or dates (relative days like "by Friday" → the date, using TODAY). Keep the meeting's language for names; write in English unless the meeting was mostly Hindi (then Hinglish is fine).`;
async function meetMake(ctx, u, b) {
  const { store, env, aiFetch, askAI, app, key } = ctx, text = String(b.text || "").slice(0, 80000);
  if (text.trim().length < 40) return J(400, { ok: false, error: "Add the meeting text, notes or a recording first." });
  if (!(await useQuota(store, u, "meet", 40))) return J(429, { ok: false, error: "Today's limit of 40 meetings is used up." });
  const r = await askAI(env, "TODAY: " + istDay(Date.now()) + (b.title ? "\nMEETING: " + s(b.title, 120) : "") + "\nMake the minutes and the action list.", text, [], aiFetch, { system: MEET_SYS, label: "TRANSCRIPT / NOTES", json: true, raw: true, ctxMax: 82000, maxTokens: 4000, task: "think", budgetMs: 25000, callMs: 24000 });
  const j = r && r.ok ? jsonOf(r.text) : null;
  if (!j) return J(502, { ok: false, error: "The AI is busy — try again in a minute (your text is kept on the page)." });
  const m = { id: nid("m"), at: Date.now(), date: s(b.date, 10) || istDay(Date.now()), title: s(j.title || b.title, 120) || "Meeting", text: text.slice(0, 80000),
    summary: s(j.summary, 3000), decisions: arr(j.decisions, 20, (x) => s(x, 300)), risks: arr(j.risks, 12, (x) => s(x, 300)),
    actions: arr(j.actions, 40, (x) => x && x.task ? { task: s(x.task, 300), owner: s(x.owner, 60), state: s(x.state, 40), due: /^\d{4}-\d{2}-\d{2}$/.test(x.due || "") ? x.due : "", priority: ["high", "medium", "low"].includes(x.priority) ? x.priority : "medium", done: false } : null),
    followups: arr(j.followups, 40, (x) => x && x.message ? { to: s(x.to, 60), message: s(x.message, 800) } : null) };
  const md = "## " + m.title + " (" + m.date + ")\n" + m.summary + "\n\n**Decisions**\n" + m.decisions.map((d) => "- " + d).join("\n") + "\n\n**Actions**\n| Task | Owner | Due | Priority |\n|---|---|---|---|\n" + m.actions.map((a) => "| " + a.task + " | " + a.owner + (a.state ? " (" + a.state + ")" : "") + " | " + (a.due || "—") + " | " + a.priority + " |").join("\n") + (m.risks.length ? "\n\n**Risks**\n" + m.risks.map((d) => "- " + d).join("\n") : "");
  m.hid = await toHistory(store, app, key, { title: "🎙 " + m.title, crumbs: "🎙 Meeting · " + m.date, mode: "meet", q: m.title, a: md, rows: m.actions.length, src: "meet" }, { tables: [{ name: "Actions", head: ["Task", "Owner", "State", "Due", "Priority"], rows: m.actions.map((a) => [a.task, a.owner, a.state, a.due, a.priority]) }], text: text.slice(0, 30000) });
  await store.set(`meet:${u}:${m.id}`, m);
  const ik = "meeti:" + u, I = (await store.get(ik)) || []; I.unshift(m.id); const gone = I.splice(60); await store.set(ik, I);
  for (const g of gone) { try { await store.delete(`meet:${u}:${g}`); } catch (e) { } }
  return J(200, { ok: true, meet: m });
}

// ---------------------------------------------------------------- 🇨🇳 China IT bridge
const ITB_SYS = `You write software requirements for vivo's China IT team (they build the vivo Retailer App and vWork). Input: the Indian BI manager's description (English / Hindi / Hinglish, maybe from a voice note) and screenshots of the current screens.
Write a clear, complete requirement in BOTH English and Simplified Chinese (natural, professional Chinese — not word-by-word). Return ONLY JSON:
{"title_en":"…","title_zh":"…","module":"e.g. Retailer App › Power Insights › EMI analysis","type":"new feature|change|bug|report","priority":"P1|P2|P3",
"problem_en":"…","problem_zh":"…","current_en":"how it works today","current_zh":"…","expected_en":"what it must do","expected_zh":"…",
"story_en":"As a … I want … so that …","story_zh":"…",
"details_en":["numbered functional points"],"details_zh":["same points in Chinese"],
"fields":[{"name":"field / column","type":"text|number|date|list|image","rule":"validation / source / formula"}],
"ui":[{"img":0,"x":10,"y":20,"w":30,"h":8,"note_en":"what changes here","note_zh":"…"}],
"flow":[{"type":"start|step|decision|end","en":"…","zh":"…"}],
"acceptance_en":["testable acceptance criteria"],"acceptance_zh":["…"],
"questions_en":["open questions for IT"],"questions_zh":["…"]}
"ui": boxes on the screenshots (img = screenshot index, x/y/w/h in % of the picture) marking exactly where the change goes. 4–10 flow steps. Never invent business rules the manager didn't give — put doubts in questions.`;
async function itbMake(ctx, u, b) {
  const { store, env, aiFetch, askAI, routerChat } = ctx, text = s(b.text, 12000);
  const images = (Array.isArray(b.images) ? b.images : []).filter((x) => typeof x === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(x) && x.length < 1.5e6).slice(0, 6);
  if (text.length < 15 && !images.length) return J(400, { ok: false, error: "Describe the requirement (type or speak) and add screenshots if you can." });
  if (!(await useQuota(store, u, "itb", 40))) return J(429, { ok: false, error: "Today's limit of 40 requirements is used up." });
  const q = "MANAGER'S DESCRIPTION:\n" + text + (b.module ? "\nMODULE: " + s(b.module, 120) : "") + (b.priority ? "\nPRIORITY: " + s(b.priority, 10) : "") + "\n" + images.length + " screenshot(s) attached.";
  let r = null;
  if (images.length && env && env.__AIR) { const x = await routerChat(env.__AIR, { task: "vision", system: ITB_SYS, messages: [{ role: "user", content: q }], images, json: true, maxTokens: 6000, temperature: 0.3 }, aiFetch, { budgetMs: 25000, callMs: 24000, log: env.__AIRLOG }); if (x.ok) r = { ok: true, text: x.text }; }
  if (!r) r = await askAI(env, q, "", [], aiFetch, { system: ITB_SYS, json: true, raw: true, maxTokens: 6000, task: "think", budgetMs: 24000, callMs: 23000 });
  const j = r && r.ok ? jsonOf(r.text) : null;
  if (!j) return J(502, { ok: false, error: "The AI is busy — try again in a minute." });
  const L = (k, n) => arr(j[k], n || 20, (x) => s(x, 500));
  const req = { title_en: s(j.title_en, 160), title_zh: s(j.title_zh, 160), module: s(j.module || b.module, 160), type: s(j.type, 30), priority: /^P[123]$/.test(j.priority) ? j.priority : (s(b.priority, 3) || "P2"),
    problem_en: s(j.problem_en, 1500), problem_zh: s(j.problem_zh, 1500), current_en: s(j.current_en, 1500), current_zh: s(j.current_zh, 1500), expected_en: s(j.expected_en, 2000), expected_zh: s(j.expected_zh, 2000), story_en: s(j.story_en, 500), story_zh: s(j.story_zh, 500),
    details_en: L("details_en", 30), details_zh: L("details_zh", 30), acceptance_en: L("acceptance_en"), acceptance_zh: L("acceptance_zh"), questions_en: L("questions_en", 12), questions_zh: L("questions_zh", 12),
    fields: arr(j.fields, 30, (x) => x && x.name ? { name: s(x.name, 60), type: s(x.type, 20), rule: s(x.rule, 200) } : null),
    ui: arr(j.ui, 20, (x) => x && x.note_en ? { img: Math.max(0, Math.min(images.length - 1, +x.img || 0)), x: Math.max(0, Math.min(100, +x.x || 0)), y: Math.max(0, Math.min(100, +x.y || 0)), w: Math.max(2, Math.min(100, +x.w || 10)), h: Math.max(2, Math.min(100, +x.h || 6)), note_en: s(x.note_en, 200), note_zh: s(x.note_zh, 200) } : null),
    flow: arr(j.flow, 14, (x) => x && x.en ? { type: ["start", "step", "decision", "end"].includes(x.type) ? x.type : "step", en: s(x.en, 120), zh: s(x.zh, 120) } : null), source: text };
  const cfg = (await store.get("itbcfg:" + u)) || { prefix: "RAV3-", next: 1 };
  const it = { id: nid("q"), no: cfg.prefix + String(cfg.next).padStart(3, "0"), at: Date.now(), status: "Draft", history: [{ at: Date.now(), status: "Draft" }], req, images };
  cfg.next++; await store.set("itbcfg:" + u, cfg);
  await store.set(`itb:${u}:${it.id}`, it);
  const ik = "itbi:" + u, I = (await store.get(ik)) || []; I.unshift(it.id); I.splice(300); await store.set(ik, I);
  return J(200, { ok: true, item: it });
}
const ITB_STATUS = ["Draft", "Sent to IT", "Accepted", "In development", "Testing", "Done", "Rejected", "On hold"];

// ---------------------------------------------------------------- 🏪 Retailer 360
const R360_SYS = `You prepare a vivo India sales person / state BI manager for a visit or call to ONE retailer. From the data found (payout ledger, visits, store record, vWork report rows), return ONLY JSON:
{"name":"…","headline":"one line: how this retailer is doing","kpis":[{"label":"…","value":"…","sub":"…","status":"good|bad|warn|neutral"}],"talking_points":["…"],"upsell":["what to push and why (models / schemes / EMI) — only from the data"],"risks":["…"],"next_actions":["…"],"ask_them":["questions to ask the retailer"]}
Use only numbers in the data. If data is thin, say what to check.`;
// one cached name index of payout ledgers + stores (rebuilt every 30 min, read in parallel) — reading thousands of records one by one timed out on the live server
async function pmap(items, n, fn) { const out = new Array(items.length); let i = 0; await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; try { out[k] = await fn(items[k]); } catch (e) { out[k] = null; } } })); return out; }
async function r360Index(store, t) {
  const c = await store.get("r360:ix"); if (c && t - c.at < 30 * 60e3) return c;
  const ix = { at: t, rpr: [], st: [] };
  if (store.list) {
    const [rk, sk] = await Promise.all([store.list("rpr:"), store.list("store:")]);
    (await pmap(rk.slice(0, 6000), 48, (k) => store.get(k))).forEach((r) => { if (r && r.rid) ix.rpr.push([r.rid, String(r.name || ""), String(r.mobile || ""), r.state || "", r.city || ""]); });
    (await pmap(sk.slice(0, 6000), 48, (k) => store.get(k))).forEach((r) => { if (r && r.id) ix.st.push([r.id, String(r.name || ""), r.city || "", r.state || ""]); });
  }
  try { await store.set("r360:ix", ix); } catch (e) { }
  return ix;
}
async function r360Find(ctx, u, q) {
  const { store } = ctx, ql = q.toLowerCase(), hits = new Map(), t = ctx.t || Date.now();
  const add = (k, name, src, extra) => { const x = hits.get(k) || { key: k, name, srcs: [], extra: {} }; if (!x.srcs.includes(src)) x.srcs.push(src); Object.assign(x.extra, extra || {}); hits.set(k, x); };
  const ix = await r360Index(store, t);
  ix.rpr.forEach((r) => { if (r[1].toLowerCase().includes(ql) || r[0].toLowerCase() === ql || (q.length >= 5 && r[2].includes(q))) add("rpr:" + r[0], r[1] || r[0], "💰 payouts", { state: r[3], city: r[4] }); });
  ix.st.forEach((r) => { if (r[1].toLowerCase().includes(ql)) add("store:" + r[0], r[1], "📍 store", { city: r[2], state: r[3] }); });
  const reps = (await store.get("vai:rep:" + u)) || [];
  for (const r of reps) {
    const idx = (await store.get(`vai:snapi:${u}:${r.rid}`)) || []; if (!idx[0]) continue;
    const sn = await store.get(`vai:snap:${u}:${r.rid}:${idx[0]}`); if (!sn) continue;
    sn.rows.forEach((row) => { if (row.some((c) => String(c).toLowerCase().includes(ql))) { const nameCol = sn.head.findIndex((h) => /retailer|store|dealer|customer|shop|name/i.test(h)); const nm = nameCol >= 0 ? row[nameCol] : row.find((c) => String(c).toLowerCase().includes(ql)); add("n:" + String(nm).toLowerCase(), nm, "📥 " + r.name); } });
  }
  return [...hits.values()].slice(0, 30);
}
async function r360Card(ctx, u, b) {
  const { store, env, aiFetch, askAI } = ctx, q = s(b.q, 80), ql = q.toLowerCase();
  if (q.length < 3) return J(400, { ok: false, error: "Type at least 3 letters of the retailer's name, code or mobile." });
  const sec = [], data = [];
  // payout ledger
  if (b.key && /^rpr:/.test(b.key) || !b.key) {
    const rids = b.key && /^rpr:/.test(b.key) ? [b.key.slice(4)] : [];
    if (!rids.length) (await r360Index(store, ctx.t || Date.now())).rpr.filter((r) => r[1].toLowerCase().includes(ql)).slice(0, 2).forEach((r) => rids.push(r[0]));
    for (const rid of rids) { const r = await store.get("rpr:" + rid); if (!r) continue; const E = (r.entries || []).slice(-60), cr = E.filter((e) => e.type === "cr").reduce((a, e) => a + (+e.amount || 0), 0), dr = E.filter((e) => e.type === "dr").reduce((a, e) => a + (+e.amount || 0), 0);
      sec.push({ t: "💰 Payouts — " + (r.name || rid), head: ["Date", "Type", "Kind", "Amount", "Scheme / note"], rows: E.slice(-25).reverse().map((e) => [s(e.date || istDay(e.at || 0), 10), e.type === "cr" ? "credit" : "debit", s(e.kind, 30), String(e.amount), s(e.scheme || e.note, 60)]) });
      data.push("PAYOUT LEDGER " + (r.name || rid) + " (" + (r.state || "") + " " + (r.city || "") + "): credits " + cr + ", debits " + dr + ", balance " + (cr - dr) + "\n" + E.map((e) => [e.date, e.type, e.kind, e.amount, e.scheme || e.note].join(" | ")).join("\n")); }
  }
  // visits (last 3 months)
  if (store.list) { const now = new Date(Date.now() + 19800000), months = [0, 1, 2].map((i) => { const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1)); return d.toISOString().slice(0, 7).replace("-", ""); }), V = [];
    const vk = (await Promise.all(months.map((m) => store.list("visit:" + m + ":")))).flat().slice(0, 4000); (await pmap(vk, 48, (k) => store.get(k))).forEach((v) => { if (V.length < 30 && v && JSON.stringify([v.store, v.storeName, v.name, v.retailer]).toLowerCase().includes(ql)) V.push(v); });
    if (V.length) { sec.push({ t: "📍 Visits (last 3 months)", head: ["Date", "By", "Purpose / notes"], rows: V.slice(0, 20).map((v) => [istDay(v.at || v.startAt || 0), s(v.byName || v.by || v.user, 40), s(v.purpose || v.notes || v.note || "", 120)]) }); data.push("VISITS: " + V.map((v) => istDay(v.at || v.startAt || 0) + " " + s(v.byName || v.by, 30) + ": " + s(v.purpose || v.notes || v.note || "", 200)).join("\n")); } }
  // saved vWork reports (latest snapshot rows that mention the retailer)
  const reps = (await store.get("vai:rep:" + u)) || [];
  for (const r of reps) { const idx = (await store.get(`vai:snapi:${u}:${r.rid}`)) || []; if (!idx[0]) continue; const sn = await store.get(`vai:snap:${u}:${r.rid}:${idx[0]}`); if (!sn) continue; const rows = sn.rows.filter((row) => row.some((c) => String(c).toLowerCase().includes(ql))).slice(0, 40); if (!rows.length) continue; sec.push({ t: "📥 " + r.name + " (" + idx[0] + ")", head: sn.head, rows: rows.slice(0, 15) }); data.push("VWORK REPORT " + r.name + " " + idx[0] + ":\n" + sn.head.join(" | ") + "\n" + rows.map((x) => x.join(" | ")).join("\n")); }
  if (!data.length) return J(200, { ok: true, card: null, sec, note: "Nothing found for “" + q + "”. Save vWork reports that list retailers (🌅 Autopilot), or check the spelling." });
  const r = await askAI(env, "RETAILER: " + q + "\nPrepare the 360 card.", data.join("\n\n").slice(0, 30000), [], aiFetch, { system: R360_SYS, label: "DATA FOUND", json: true, raw: true, ctxMax: 32000, maxTokens: 2500, task: "think", budgetMs: 20000, callMs: 18000 });
  const j = r && r.ok ? jsonOf(r.text) : null;
  return J(200, { ok: true, sec, card: j ? { name: s(j.name, 100) || q, headline: s(j.headline, 300), kpis: arr(j.kpis, 8, (k) => k && k.label ? { label: s(k.label, 40), value: s(k.value, 30), sub: s(k.sub, 60), status: ["good", "bad", "warn", "neutral"].includes(k.status) ? k.status : "neutral" } : null), talking_points: arr(j.talking_points, 8, (x) => s(x, 300)), upsell: arr(j.upsell, 6, (x) => s(x, 300)), risks: arr(j.risks, 6, (x) => s(x, 300)), next_actions: arr(j.next_actions, 6, (x) => s(x, 300)), ask_them: arr(j.ask_them, 6, (x) => s(x, 300)) } : null });
}

// ---------------------------------------------------------------- 🎤 voice commands
const VCMD_SYS = `You turn a spoken command (English, Hindi or Hinglish; speech-to-text may have small errors) for the vivo BI app into ONE action. Return ONLY JSON:
{"intent":"ask|open|capture|run|meeting|requirement|retailer|imei","say":"a short spoken reply","query":"the question in clear English (ask) or the retailer name (retailer)","page":"tool page file (open)","workflow":"workflow name (run)","imeis":["15-digit IMEIs said (imei)"]}
- ask: any question about numbers, reports, states, chats (goes to Ask BI). Default when unsure.
- open: open a BI tool — choose "page" from TOOLS.
- capture: "read / pull today's reports", "morning reports padho".
- run: run a saved workflow from WORKFLOWS.
- meeting: start meeting notes / minutes. requirement: write a requirement for China IT. retailer: show a retailer's 360 card.
- imei: unblock / check IMEIs (open the IMEI tool with these numbers — it is never done without the person's tap there).`;
async function vcmd(ctx, u, b) {
  const { store, env, aiFetch, askAI } = ctx, text = s(b.text, 600);
  if (!text) return J(400, { ok: false, error: "Didn't hear anything." });
  const { LINK_CATALOG } = await import("./link-catalog.mjs");
  const tools = Object.entries(LINK_CATALOG).map(([p, c]) => p + " = " + c.name).join("\n"), F = ((await store.get("vai:flow:" + u)) || []).map((f) => f.name).join(", ");
  const r = await askAI(env, "COMMAND: " + text, "TOOLS:\n" + tools + "\nWORKFLOWS: " + (F || "none"), [], aiFetch, { system: VCMD_SYS, label: "CONTEXT", json: true, raw: true, maxTokens: 400, task: "fast", budgetMs: 8000, callMs: 7000 });
  const j = (r && r.ok ? jsonOf(r.text) : null) || { intent: "ask", query: text };
  const intent = ["ask", "open", "capture", "run", "meeting", "requirement", "retailer", "imei"].includes(j.intent) ? j.intent : "ask";
  const page = s(j.page, 60);
  return J(200, { ok: true, cmd: { intent, say: s(j.say, 200), query: s(j.query || text, 600), page: LINK_CATALOG[page] ? page : "", workflow: s(j.workflow, 80), imeis: arr(j.imeis, 50, (x) => (/^\d{15}$/.test(String(x)) ? String(x) : null)) } });
}

// ---------------------------------------------------------------- actions
export async function aixAction(b, ctx) {
  const { store, app, key } = ctx, u = app + ":" + key, a = b.action;
  // speech → text for long recordings (sent in ~30-second pieces by the page)
  if (a === "meet-stt" || a === "itb-stt") {
    if (!(await useQuota(store, u, "stt", 400))) return J(429, { ok: false, error: "Today's limit for voice pieces is used up." });
    const r = await khSTT({ env: ctx.env, aiFetch: ctx.aiFetch }, store, String(b.audio || ""));
    return J(r.ok ? 200 : 502, r);
  }
  if (a === "meet-make") return meetMake(ctx, u, b);
  if (a === "meet-list") { const I = (await store.get("meeti:" + u)) || [], out = []; for (const id of I.slice(0, 60)) { const m = await store.get(`meet:${u}:${id}`); if (m) out.push({ id: m.id, title: m.title, date: m.date, at: m.at, actions: m.actions.length, open: m.actions.filter((x) => !x.done).length, overdue: m.actions.filter((x) => !x.done && x.due && x.due < istDay(Date.now())).length }); } return J(200, { ok: true, list: out }); }
  if (a === "meet-get") { const m = await store.get(`meet:${u}:${s(b.id, 40)}`); return m ? J(200, { ok: true, meet: m }) : J(404, { ok: false, error: "Not found" }); }
  if (a === "meet-act") { const k = `meet:${u}:${s(b.id, 40)}`, m = await store.get(k); if (!m) return J(404, { ok: false, error: "Not found" }); const x = m.actions[+b.i]; if (!x) return J(400, { ok: false, error: "No such action" }); if (b.done != null) x.done = !!b.done; if (b.due != null) x.due = /^\d{4}-\d{2}-\d{2}$/.test(b.due) ? b.due : ""; if (b.owner != null) x.owner = s(b.owner, 60); await store.set(k, m); return J(200, { ok: true, meet: m }); }
  if (a === "meet-del") { await store.delete(`meet:${u}:${s(b.id, 40)}`); const I = ((await store.get("meeti:" + u)) || []).filter((x) => x !== b.id); await store.set("meeti:" + u, I); return J(200, { ok: true }); }
  if (a === "meet-open") {   // every open action across meetings (the tracker)
    const I = (await store.get("meeti:" + u)) || [], out = [];
    for (const id of I.slice(0, 60)) { const m = await store.get(`meet:${u}:${id}`); if (m) m.actions.forEach((x, i) => { if (!x.done) out.push(Object.assign({ mid: m.id, i, meeting: m.title, date: m.date }, x)); }); }
    out.sort((p, q) => (p.due || "9999") < (q.due || "9999") ? -1 : 1);
    return J(200, { ok: true, open: out, today: istDay(Date.now()) });
  }
  if (a === "itb-make") return itbMake(ctx, u, b);
  if (a === "itb-list") { const I = (await store.get("itbi:" + u)) || [], out = []; for (const id of I.slice(0, 500)) { const x = await store.get(`itb:${u}:${id}`); if (x) out.push({ id: x.id, no: x.no, at: x.at, status: x.status, title: x.req.title_en, title_zh: x.req.title_zh, module: x.req.module, priority: x.req.priority }); } return J(200, { ok: true, list: out, cfg: (await store.get("itbcfg:" + u)) || { prefix: "RAV3-", next: 1 }, statuses: ITB_STATUS }); }
  if (a === "itb-get") { const x = await store.get(`itb:${u}:${s(b.id, 40)}`); return x ? J(200, { ok: true, item: x, statuses: ITB_STATUS }) : J(404, { ok: false, error: "Not found" }); }
  if (a === "itb-save") {
    const k = `itb:${u}:${s(b.id, 40)}`, x = await store.get(k); if (!x) return J(404, { ok: false, error: "Not found" });
    if (b.status && ITB_STATUS.includes(b.status) && b.status !== x.status) { x.status = b.status; x.history.push({ at: Date.now(), status: b.status, note: s(b.note, 200) }); }
    if (b.req && typeof b.req === "object") ["title_en", "title_zh", "module", "priority", "problem_en", "problem_zh", "current_en", "current_zh", "expected_en", "expected_zh", "story_en", "story_zh"].forEach((f) => { if (b.req[f] != null) x.req[f] = s(b.req[f], 2000); });
    if (b.no) x.no = s(b.no, 30);
    await store.set(k, x); return J(200, { ok: true, item: x });
  }
  if (a === "itb-seed") {   // 📥 add the Retailer App 3.0 requirements (RAV3-001…013) and the state backlog (RA-xx) — skips numbers already there
    // re-import replaces the earlier imported copies (keeps their status); your own requirements are never touched — only skipped if the same title is already yours
    const SEED = (await import("./itb-seed-rav3.mjs")).default, ik = "itbi:" + u, I = (await store.get(ik)) || [], mine = new Set(), oldSt = {}, keep = [];
    for (const id of I) { const x = await store.get(`itb:${u}:${id}`); if (!x) continue; if (x.req && x.req.source === "RAV3 backlog") { oldSt[x.no] = x.status; await store.delete(`itb:${u}:${id}`); } else { keep.push(id); mine.add(String(x.req && x.req.title_en || "").toLowerCase().trim()); } }
    I.length = 0; keep.forEach((id) => I.push(id));
    let n = 0; const add = [];
    for (const r of SEED) { if (mine.has(String(r.title_en).toLowerCase().trim())) continue; const it = { id: nid("q"), no: r.no, at: Date.now() + n, status: oldSt[r.no] || (r.status === "Rejected" ? "Rejected" : "Draft"), history: [{ at: Date.now(), status: "Draft", note: "Imported from the Retailer App 3.0 backlog" }], images: [],
      req: { title_en: r.title_en, title_zh: r.title_zh, module: r.module, type: r.type, priority: r.priority, phase: r.phase || "", problem_en: r.problem_en || "", problem_zh: r.problem_zh || "", current_en: "", current_zh: "", expected_en: r.expected_en || "", expected_zh: r.expected_zh || "", story_en: "", story_zh: "", details_en: r.details_en || [], details_zh: r.details_zh || [], acceptance_en: r.acceptance_en || [], acceptance_zh: [], questions_en: [], questions_zh: [], fields: [], ui: [], flow: [], link: r.link || "", state: r.state || "", source: "RAV3 backlog" } };
      await store.set(`itb:${u}:${it.id}`, it); add.push(it.id); n++; }
    await store.set(ik, I.concat(add).slice(0, 500)); return J(200, { ok: true, added: n });
  }
  if (a === "itb-export") {   // everything, for the Excel backlog
    const I = (await store.get("itbi:" + u)) || [], out = [];
    for (const id of I.slice(0, 500)) { const x = await store.get(`itb:${u}:${id}`); if (x) out.push({ no: x.no, at: x.at, status: x.status, req: Object.assign({}, x.req, { source: undefined }) }); }
    return J(200, { ok: true, items: out });
  }
  if (a === "itb-del") { await store.delete(`itb:${u}:${s(b.id, 40)}`); await store.set("itbi:" + u, ((await store.get("itbi:" + u)) || []).filter((x) => x !== b.id)); return J(200, { ok: true }); }
  if (a === "itb-cfg") { const c = { prefix: s(b.prefix, 12) || "RAV3-", next: Math.max(1, Math.min(99999, +b.next || 1)) }; await store.set("itbcfg:" + u, c); return J(200, { ok: true, cfg: c }); }
  if (a === "itb-doc") {   // Word file (bilingual) of one requirement
    const x = await store.get(`itb:${u}:${s(b.id, 40)}`); if (!x) return J(404, { ok: false, error: "Not found" });
    const { docxFile } = await import("./vai-files.mjs"), R = x.req, L = (en, zh) => (en || []).map((e, i) => "- " + e + (zh && zh[i] ? "\n  " + zh[i] : "")).join("\n");
    const text = ["# " + R.title_en, R.title_zh, "**Module:** " + R.module + " · **Type:** " + R.type + " · **Priority:** " + R.priority + " · **Status:** " + x.status, "# 1. Problem / 问题", R.problem_en, R.problem_zh, "# 2. Current / 现状", R.current_en, R.current_zh, "# 3. Expected / 期望", R.expected_en, R.expected_zh, "# 4. User story / 用户故事", R.story_en, R.story_zh, "# 5. Functional details / 功能说明", L(R.details_en, R.details_zh), "# 6. Screen changes / 界面修改", (R.ui || []).map((z, i) => "- [" + (i + 1) + "] Screenshot " + (z.img + 1) + ": " + z.note_en + "\n  " + z.note_zh).join("\n"), "# 7. Flow / 流程", (R.flow || []).map((f, i) => "- " + (i + 1) + ". " + f.en + " / " + f.zh).join("\n"), "# 8. Acceptance criteria / 验收标准", L(R.acceptance_en, R.acceptance_zh), "# 9. Open questions / 待确认问题", L(R.questions_en, R.questions_zh)].join("\n");
    const buf = docxFile({ title: x.no + " — " + R.title_en, sub: R.title_zh + " · " + new Date(x.at + 19800000).toISOString().slice(0, 10), text, tables: R.fields.length ? [{ name: "Fields / 字段", head: ["Field / 字段", "Type / 类型", "Rule / 规则"], rows: R.fields.map((f) => [f.name, f.type, f.rule]) }] : [] });
    return J(200, { ok: true, name: x.no + "_" + R.title_en.replace(/[^A-Za-z0-9]+/g, "_").slice(0, 40) + ".docx", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", b64: buf.toString("base64") });
  }
  if (a === "r360-find") { const q = s(b.q, 80); if (q.length < 3) return J(400, { ok: false, error: "Type at least 3 letters." }); return J(200, { ok: true, hits: await r360Find(ctx, u, q) }); }
  if (a === "r360-card") return r360Card(ctx, u, b);
  if (a === "vcmd-go") return vcmd(ctx, u, b);
  return J(400, { ok: false, error: "Unknown action" });
}
