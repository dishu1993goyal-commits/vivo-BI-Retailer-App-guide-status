// 🔐 Device-lock consent ledger · 🤝 Partner AI Desk · 📞 BI Hotline (+ WhatsApp)
//   cl:cfg            { partners:[{ id, name, kh (sha256 of key), active, at }], n, head, count, unlockHrs, eraseDays }
//   cl:b:<n>          one block of ledger entries, chained: hash = sha256(prev | n | at | entries)
//   cl:ix:<last3>     { imei: [block numbers] }
//   pdk:cfg           { links:[{ id, name, match:[keys], token, active, at }], pub:{ at, by, src, partners:{key:n} } }
//   pdk:d:<key>:<0-9> { imei: { e:[events], v:{validation} } }      — published from Product permissions → ⚖️ Partner Court
//   pdk:q:idx         [{ at, link, name, imeis, q }]  last 200
//   hot:cfg           { verify, allow:[10-digit mobiles], on }
//   hot:pack          { at, by, text }                               — published from Product permissions
//   hot:log           [{ at, who, via, q, a }]  last 200
import { createHash, randomBytes } from "node:crypto";

const J = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const str = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n);
const sha = (s) => createHash("sha256").update(String(s)).digest("hex");
const pkey = (s) => { let a = String(s || "").toLowerCase(), b = a.replace(/\b(new|ltd|limited|pvt|private|finance|financial|services|fin|bank|pos|india|retailer|api)\b/g, "").replace(/[^a-z0-9]/g, ""); for (let i = 0; i < 3; i++) b = b.replace(/(new|finance|financial|services|ltd|limited|pvt|pos|api|retailer)$/, ""); return b || a.replace(/[^a-z0-9]/g, ""); };
export { pkey };
const ACTS = ["consent", "lock", "unlock", "revoke", "closure", "erase-request", "erase-done"];

// ======================= 🔐 consent ledger =======================
async function clCfg(store) { return Object.assign({ partners: [], n: 0, head: "GENESIS", count: 0, unlockHrs: 48, eraseDays: 30 }, (await store.get("cl:cfg")) || {}); }
function clClean(list, forced, t) {
  const out = [], bad = [];
  (Array.isArray(list) ? list : []).slice(0, 5000).forEach((x, i) => {
    const imei = String((x && x.imei) || "").replace(/\D/g, ""), act = str(x && x.act, 20).toLowerCase().replace(/\s+/g, "-");
    if (imei.length < 14 || imei.length > 16) return bad.push(i + 1 + ": IMEI");
    if (!ACTS.includes(act)) return bad.push(i + 1 + ": action “" + act + "”");
    let at = Date.parse(String(x.at || "").replace(" ", "T")); if (!(at > 0)) at = t; if (at > t + 864e5) at = t;
    out.push({ imei, act, partner: forced || str(x.partner, 60) || "—", ref: str(x.ref, 80), ch: str(x.ch, 30), purpose: str(x.purpose, 160), at, note: str(x.note, 200) });
  });
  return { out, bad };
}
async function clAppend(store, t, by, src, entries) {
  const cfg = await clCfg(store), n = cfg.n + 1, blk = { n, prev: cfg.head, at: t, by, src, entries };
  blk.hash = sha(blk.prev + "|" + n + "|" + t + "|" + JSON.stringify(entries));
  await store.set("cl:b:" + n, blk);
  const by3 = {}; entries.forEach((e) => { const k = e.imei.slice(-3); (by3[k] = by3[k] || new Set()).add(e.imei); });
  for (const k of Object.keys(by3)) { const ix = (await store.get("cl:ix:" + k)) || {}; by3[k].forEach((im) => { const L = ix[im] || (ix[im] = []); if (L[L.length - 1] !== n) L.push(n); }); await store.set("cl:ix:" + k, ix); }
  cfg.n = n; cfg.head = blk.hash; cfg.count += entries.length; await store.set("cl:cfg", cfg);
  return blk;
}
const clCheck = (b) => b && b.hash === sha(b.prev + "|" + b.n + "|" + b.at + "|" + JSON.stringify(b.entries));
async function clAction(b, ctx) {
  const { store, t, rec, pool } = ctx, by = (rec && (rec.fullName || rec.username)) || "HO";
  if (b.action === "cl-get") {
    const cfg = await clCfg(store), recent = [];
    for (let n = cfg.n; n > 0 && n > cfg.n - 4; n--) { const x = await store.get("cl:b:" + n); if (x) x.entries.slice(-40).reverse().forEach((e) => recent.length < 60 && recent.push(Object.assign({ blk: n, src: x.src }, e))); }
    return J(200, { ok: true, n: cfg.n, count: cfg.count, head: cfg.head, unlockHrs: cfg.unlockHrs, eraseDays: cfg.eraseDays, partners: cfg.partners.map((p) => ({ id: p.id, name: p.name, active: p.active !== false, at: p.at, last: p.last || 0, sent: p.sent || 0 })), recent });
  }
  if (b.action === "cl-add") { const { out, bad } = clClean(b.entries, "", t); if (!out.length) return J(400, { ok: false, error: "Nothing to add" + (bad.length ? " — check rows " + bad.slice(0, 5).join(", ") : "") }); const blk = await clAppend(store, t, by, "HO: " + by, out); return J(200, { ok: true, added: out.length, skipped: bad.length, bad: bad.slice(0, 20), block: blk.n, hash: blk.hash }); }
  if (b.action === "cl-set") { const cfg = await clCfg(store); cfg.unlockHrs = Math.max(1, Math.min(720, +b.unlockHrs || 48)); cfg.eraseDays = Math.max(1, Math.min(180, +b.eraseDays || 30)); await store.set("cl:cfg", cfg); return J(200, { ok: true }); }
  if (b.action === "cl-imei") {
    const im = String(b.imei || "").replace(/\D/g, ""); if (im.length < 14) return J(400, { ok: false, error: "Type a 15-digit IMEI" });
    const ix = (await store.get("cl:ix:" + im.slice(-3))) || {}, ns = ix[im] || [], ev = [], chk = [];
    for (const n of ns) { const x = await store.get("cl:b:" + n), p = n > 1 ? await store.get("cl:b:" + (n - 1)) : null; const ok = clCheck(x) && (n === 1 ? x.prev === "GENESIS" : p && p.hash === x.prev); chk.push({ n, ok, hash: x && x.hash }); if (x) x.entries.forEach((e) => { if (e.imei === im) ev.push(Object.assign({ blk: n, src: x.src, saved: x.at }, e)); }); }
    return J(200, { ok: true, imei: im, events: ev.sort((a, c) => a.at - c.at), blocks: chk });
  }
  if (b.action === "cl-verify") {
    const cfg = await clCfg(store), from = Math.max(1, +b.from || 1), to = Math.min(cfg.n, from + 399), nums = []; for (let n = from; n <= to; n++) nums.push(n);
    const L = await pool(nums, 25, (n) => store.get("cl:b:" + n)); let broken = 0, prev = from > 1 ? ((await store.get("cl:b:" + (from - 1))) || {}).hash : "GENESIS";
    for (let i = 0; i < L.length; i++) { const x = L[i]; if (!x || !clCheck(x) || x.prev !== prev) { broken = nums[i]; break; } prev = x.hash; }
    return J(200, { ok: true, from, to, n: cfg.n, broken, headOk: !broken && to === cfg.n ? prev === cfg.head : null });
  }
  if (b.action === "cl-export") {
    const cfg = await clCfg(store), from = Math.max(1, +b.from || 1), to = Math.min(cfg.n, from + 59), nums = []; for (let n = from; n <= to; n++) nums.push(n);
    const L = await pool(nums, 20, (n) => store.get("cl:b:" + n)), rows = [];
    L.forEach((x) => x && x.entries.forEach((e) => rows.push([e.imei, e.partner, e.act, e.at, e.ref, e.ch, e.purpose, e.note, x.n, x.src])));
    return J(200, { ok: true, rows, next: to < cfg.n ? to + 1 : 0, n: cfg.n });
  }
  if (b.action === "cl-key-new") {
    const name = str(b.name, 60); if (!name) return J(400, { ok: false, error: "Partner name?" });
    const cfg = await clCfg(store), key = "cl_" + randomBytes(20).toString("hex"), id = randomBytes(5).toString("hex");
    cfg.partners = cfg.partners.filter((p) => p.name.toLowerCase() !== name.toLowerCase()); cfg.partners.push({ id, name, kh: sha(key), active: true, at: t });
    await store.set("cl:cfg", cfg); return J(200, { ok: true, key, id });
  }
  if (b.action === "cl-key-off") { const cfg = await clCfg(store); cfg.partners.forEach((p) => { if (p.id === b.id) p.active = !!b.on; }); await store.set("cl:cfg", cfg); return J(200, { ok: true }); }
  return J(400, { ok: false, error: "Unknown action" });
}
async function clPublic(b, ctx) {   // partners (e.g. the device-lock app) post their consent / lock / unlock events with their key
  const { store, t } = ctx, cfg = await clCfg(store), kh = sha(String(b.key || "")), p = cfg.partners.find((x) => x.kh === kh && x.active !== false);
  if (!p) return J(401, { ok: false, error: "Key not valid" });
  if (b.action !== "cl-p-add") return J(400, { ok: false, error: "Unknown action" });
  const { out, bad } = clClean(b.entries, p.name, t); if (!out.length) return J(400, { ok: false, error: "No valid entries", bad: bad.slice(0, 20) });
  const blk = await clAppend(store, t, p.name, "API: " + p.name, out);
  const c2 = await clCfg(store); c2.partners.forEach((x) => { if (x.id === p.id) { x.last = t; x.sent = (x.sent || 0) + out.length; } }); await store.set("cl:cfg", c2);
  return J(200, { ok: true, added: out.length, skipped: bad.length, bad: bad.slice(0, 20), block: blk.n, hash: blk.hash });
}

// ======================= 🤝 Partner AI Desk =======================
async function pdkCfg(store) { return Object.assign({ links: [], pub: null }, (await store.get("pdk:cfg")) || {}); }
const PDK_SYS = `You are vivo India's Affordability (EMI) partner desk. A finance partner (bank / NBFC / POS company) asks about IMEIs.
Answer ONLY from the FACTS given (that partner's own API calls to vivo and vivo's EMI validation record for those IMEIs). Never mention other partners, vivo-internal people, payouts, risk scores or anything not in the facts.
For each IMEI say in plain words: what the partner's system called and when, what vivo answered (success / which error and what that error means), whether vivo has an EMI validation for it, its activation status, and the exact next step for the partner (e.g. call the right API, wait for in-stock status, raise unblock with vivo). If the facts don't have the IMEI, say vivo has no record from this partner in the published period and suggest checking the IMEI or the date.
Short, polite, professional English. Use bullets per IMEI.`;
async function pdkAction(b, ctx) {
  const { store, t, rec } = ctx, by = (rec && (rec.fullName || rec.username)) || "HO";
  if (b.action === "pdk-get") { const c = await pdkCfg(store); return J(200, { ok: true, links: c.links, pub: c.pub, qs: ((await store.get("pdk:q:idx")) || []).slice(0, 80) }); }
  if (b.action === "pdk-link-save") {
    const c = await pdkCfg(store), name = str(b.name, 60), match = (Array.isArray(b.match) ? b.match : String(b.match || "").split(/[,\n]/)).map(pkey).filter(Boolean).slice(0, 10);
    if (!name || !match.length) return J(400, { ok: false, error: "Partner name and at least one matching name are needed" });
    let L = c.links.find((x) => x.id === b.id);
    if (!L) { L = { id: randomBytes(5).toString("hex"), token: randomBytes(16).toString("hex"), at: t, active: true }; c.links.push(L); }
    L.name = name; L.match = match; if (b.newToken) L.token = randomBytes(16).toString("hex"); if (b.active !== undefined) L.active = !!b.active;
    await store.set("pdk:cfg", c); return J(200, { ok: true, link: L });
  }
  if (b.action === "pdk-link-del") { const c = await pdkCfg(store); c.links = c.links.filter((x) => x.id !== b.id); await store.set("pdk:cfg", c); return J(200, { ok: true }); }
  if (b.action === "pdk-pub") {   // one partner · one shard (IMEIs ending with that digit)
    const k = pkey(b.partner), sh = String(+b.shard % 10); if (!k) return J(400, { ok: false, error: "Partner?" });
    const d = b.data && typeof b.data === "object" ? b.data : {}; if (JSON.stringify(d).length > 4.5e6) return J(400, { ok: false, error: "Too big" });
    await store.set("pdk:d:" + k + ":" + sh, d); return J(200, { ok: true });
  }
  if (b.action === "pdk-pub-done") { const c = await pdkCfg(store); c.pub = { at: t, by, src: str(b.src, 300), from: str(b.from, 20), to: str(b.to, 20), partners: b.partners && typeof b.partners === "object" ? b.partners : {} }; await store.set("pdk:cfg", c); return J(200, { ok: true }); }
  return J(400, { ok: false, error: "Unknown action" });
}
async function pdkPublic(b, ctx) {
  const { store, t, env, askAI, aiFetch } = ctx, c = await pdkCfg(store), tok = String(b.p || "").replace(/[^a-f0-9]/g, ""), L = tok && c.links.find((x) => x.token === tok && x.active !== false);
  if (!L) return J(404, { ok: false, error: "This link isn't valid any more. Please ask your vivo contact for the latest link." });
  if (b.action === "pdk-p-info") return J(200, { ok: true, partner: L.name, data: c.pub ? { at: c.pub.at, from: c.pub.from, to: c.pub.to } : null });
  if (b.action !== "pdk-p-ask") return J(400, { ok: false, error: "Unknown action" });
  const ims = [...new Set(String(Array.isArray(b.imeis) ? b.imeis.join(" ") : b.imeis || "").split(/[\s,;]+/).map((x) => x.replace(/\D/g, "")).filter((x) => x.length >= 14 && x.length <= 16))].slice(0, 25);
  const q = str(b.q, 500); if (!ims.length) return J(400, { ok: false, error: "Type at least one 15-digit IMEI" });
  const facts = {}, cache = {};
  for (const im of ims) {
    const sh = im.slice(-1); let hit = null;
    for (const k of L.match) { const ck = k + sh; if (!(ck in cache)) cache[ck] = (await store.get("pdk:d:" + k + ":" + sh)) || {}; if (cache[ck][im]) { hit = cache[ck][im]; break; } }
    facts[im] = hit || null;
  }
  const ctxText = "PERIOD: " + (c.pub ? (c.pub.from || "") + " to " + (c.pub.to || "") + " (published " + new Date(c.pub.at + 19800000).toISOString().slice(0, 16).replace("T", " ") + ")" : "no data published") + "\nPARTNER: " + L.name + "\nFACTS (per IMEI):\n" + JSON.stringify(facts).slice(0, 26000);
  let answer = "";
  const r = await askAI(env, (q || "Explain what happened with these IMEIs and what we should do next.") + "\nIMEIs: " + ims.join(", "), ctxText, [], aiFetch, { system: PDK_SYS, label: "FACTS", maxTokens: 1500, ctxMax: 30000 });
  answer = r && r.ok ? r.text : "";
  const ql = (await store.get("pdk:q:idx")) || []; ql.unshift({ at: t, link: L.id, name: L.name, imeis: ims.length, q: q.slice(0, 200), found: ims.filter((x) => facts[x]).length }); await store.set("pdk:q:idx", ql.slice(0, 200));
  return J(200, { ok: true, partner: L.name, facts, answer, aiError: r && !r.ok ? r.error : "" });
}

// ======================= 📞 BI Hotline =======================
const HOT_SYS = `You are "BI Hotline", vivo India Business Innovation's voice assistant for state BI teams and field staff.
Answer ONLY from the DATA given (EMI validation detail, EMI API logs and dashboard numbers). Reply in the SAME language and script the user used (Hindi in Devanagari if they spoke Hindi, Hinglish if they wrote Hinglish, else English).
Keep it short enough to be spoken: 1–3 sentences, the exact number first, then one useful comparison (vs other states / partners / yesterday). No tables, no markdown, no emojis. If the data doesn't have it, say which data is missing and its date range.`;
async function hotCfg(store) { return Object.assign({ verify: "", allow: [], on: false }, (await store.get("hot:cfg")) || {}); }
export async function speech(ctx, dataUrl) {   // voice note → text (Sarvam / Groq Whisper / Gemini)
  const m = /^data:(audio\/[a-z0-9.+-]+)(?:;[^,]*)?;base64,(.+)$/i.exec(String(dataUrl || "")); if (!m) return { ok: false, error: "No recording received." };
  const mime = m[1], buf = Buffer.from(m[2], "base64"); if (buf.length < 600) return { ok: false, error: "The recording is too short." }; if (buf.length > 8e6) return { ok: false, error: "Keep it under 2 minutes." };
  const { aiKeys } = await import("./aff-core.mjs"); const store = ctx.store, kc = (await store.get("config:aikeys")) || {}, keys = await aiKeys(store, ctx.env), f = ctx.aiFetch || fetch, errs = [];
  const sarvam = (ctx.env && ctx.env.SARVAM_API_KEY) || kc.sarvam, ext = /mp4|m4a|aac/.test(mime) ? "m4a" : /ogg|opus/.test(mime) ? "ogg" : /wav/.test(mime) ? "wav" : /mpeg|mp3/.test(mime) ? "mp3" : "webm", file = () => new Blob([buf], { type: mime });
  if (sarvam) { try { const fd = new FormData(); fd.append("file", file(), "q." + ext); fd.append("model", "saarika:v2.5"); fd.append("language_code", "unknown"); const r = await f("https://api.sarvam.ai/speech-to-text", { method: "POST", headers: { "api-subscription-key": sarvam }, body: fd }); const j = await r.json().catch(() => ({})); if (r.ok && j.transcript) return { ok: true, text: String(j.transcript) }; errs.push("Sarvam " + r.status); } catch (e) { errs.push("Sarvam"); } }
  if (keys && keys.groq) { try { const fd = new FormData(); fd.append("file", file(), "q." + ext); fd.append("model", "whisper-large-v3"); fd.append("response_format", "json"); fd.append("prompt", "vivo EMI validation, activation, Aurangabad, Delhi, Bajaj, Pine Labs, Benow, HDB, कितने, कल, आज"); const r = await f("https://api.groq.com/openai/v1/audio/transcriptions", { method: "POST", headers: { authorization: "Bearer " + keys.groq }, body: fd }); const j = await r.json().catch(() => ({})); if (r.ok && j.text) return { ok: true, text: String(j.text) }; errs.push("Groq " + r.status); } catch (e) { errs.push("Groq"); } }
  if (ctx.env && ctx.env.GEMINI_API_KEY) { try { const r = await f(`https://generativelanguage.googleapis.com/v1beta/models/${ctx.env.GEMINI_MODEL || "gemini-2.5-flash"}:generateContent`, { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": ctx.env.GEMINI_API_KEY }, body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "Transcribe this voice note exactly as spoken (Hindi in Devanagari, English as English). Output only the words." }, { inline_data: { mime_type: mime.replace("opus", "ogg"), data: m[2] } }] }] }) }); const j = await r.json().catch(() => ({})); const tx = ((((j.candidates || [])[0] || {}).content || {}).parts || []).map((p) => p.text || "").join("").trim(); if (r.ok && tx) return { ok: true, text: tx }; errs.push("Gemini " + r.status); } catch (e) { errs.push("Gemini"); } }
  return { ok: false, error: errs.length ? "Couldn't understand the voice note (" + errs.join(", ") + ")." : "Voice needs an AI key (Groq / Sarvam / Gemini) — add one in AI keys." };
}
export async function hotAnswer(ctx, q, who, via) {
  const { store, t, env, askAI, aiFetch } = ctx, pack = (await store.get("hot:pack")) || null;
  if (!pack) return { ok: false, error: "No data published to the hotline yet — HO: Product permissions → ⚖️ Partner Court or EMI validation → 📞 Publish to Hotline." };
  const r = await askAI(env, q, "DATA (published " + new Date(pack.at + 19800000).toISOString().slice(0, 16).replace("T", " ") + " IST):\n" + pack.text, [], aiFetch, { system: HOT_SYS, label: "DATA", maxTokens: 500, ctxMax: 60000 });
  const a = r && r.ok ? r.text.replace(/[*#_`|]/g, "").trim() : "";
  const lg = (await store.get("hot:log")) || []; lg.unshift({ at: t, who: str(who, 60), via, q: str(q, 300), a: str(a || (r && r.error) || "", 600) }); await store.set("hot:log", lg.slice(0, 200));
  return a ? { ok: true, q, a } : { ok: false, error: (r && r.error) || "AI busy — try again" };
}
async function hotAction(b, ctx) {
  const { store, t, rec, app } = ctx, by = (rec && (rec.fullName || rec.username)) || "", ho = app === "admin";
  if (b.action === "hot-ask") {
    let q = str(b.q, 400);
    if (!q && b.audio) { const s = await speech(ctx, b.audio); if (!s.ok) return J(200, s); q = str(s.text, 400); }
    if (!q) return J(400, { ok: false, error: "Ask a question" });
    const dk = "hot:day:" + new Date(t + 19800000).toISOString().slice(0, 10) + ":" + (rec && rec.username), n = ((await store.get(dk)) || 0) + 1; if (n > (ho ? 500 : 80)) return J(200, { ok: false, error: "Daily hotline limit reached." }); await store.set(dk, n);
    return J(200, await hotAnswer(ctx, q, by, "app"));
  }
  if (b.action === "hot-info") { const p = await store.get("hot:pack"); return J(200, { ok: true, pack: p ? { at: p.at, by: p.by, size: p.text.length } : null }); }
  if (!ho) return J(403, { ok: false, error: "HO only" });
  if (b.action === "hot-get") { const c = await hotCfg(store), p = await store.get("hot:pack"), wa = (await store.get("config:wa")) || {}; return J(200, { ok: true, cfg: { verify: c.verify, allow: c.allow, on: c.on }, wa: { ready: !!(wa.token && wa.phoneId), provider: wa.provider || "meta" }, pack: p ? { at: p.at, by: p.by, size: p.text.length, head: p.text.slice(0, 1500) } : null, log: ((await store.get("hot:log")) || []).slice(0, 60) }); }
  if (b.action === "hot-save") { const c = await hotCfg(store); c.verify = str(b.verify, 60) || c.verify || randomBytes(8).toString("hex"); c.allow = [...new Set((Array.isArray(b.allow) ? b.allow : String(b.allow || "").split(/[\s,;]+/)).map((x) => String(x).replace(/\D/g, "").slice(-10)).filter((x) => x.length === 10))].slice(0, 500); c.on = !!b.on; await store.set("hot:cfg", c); return J(200, { ok: true, cfg: c }); }
  if (b.action === "hot-pack") { const text = String(b.text || "").slice(0, 120000); if (text.length < 50) return J(400, { ok: false, error: "Nothing to publish" }); await store.set("hot:pack", { at: t, by, text }); return J(200, { ok: true, size: text.length }); }
  return J(400, { ok: false, error: "Unknown action" });
}
// WhatsApp (Meta Cloud API) — called by the background function for each incoming message
export async function waIncoming(ctx, msg) {
  const { store } = ctx, c = await hotCfg(store), wa = (await store.get("config:wa")) || {}, f = ctx.aiFetch || fetch;
  if (!c.on || !wa.token || !wa.phoneId) return { ok: false, error: "off" };
  const from = String(msg.from || "").replace(/\D/g, ""); if (!c.allow.includes(from.slice(-10))) return { ok: false, error: "not allowed" };
  let q = "";
  if (msg.type === "text") q = str(msg.text && msg.text.body, 400);
  else if ((msg.type === "audio" || msg.type === "voice") && msg.audio && msg.audio.id) {
    try { const m1 = await (await f("https://graph.facebook.com/v21.0/" + msg.audio.id, { headers: { authorization: "Bearer " + wa.token } })).json(); const r2 = await f(m1.url, { headers: { authorization: "Bearer " + wa.token } }); const buf = Buffer.from(await r2.arrayBuffer()); const s = await speech(ctx, "data:" + (m1.mime_type || "audio/ogg").split(";")[0] + ";base64," + buf.toString("base64")); q = s.ok ? str(s.text, 400) : ""; if (!s.ok) q = ""; } catch (e) { q = ""; }
  }
  const a = q ? await hotAnswer(ctx, q, "+" + from, "whatsapp") : { ok: false, error: "Send a question as text or a voice note." };
  const body = a.ok ? (msg.type !== "text" ? "🎙 " + q + "\n\n" : "") + a.a : "⚠ " + a.error;
  await f("https://graph.facebook.com/v21.0/" + wa.phoneId + "/messages", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + wa.token }, body: JSON.stringify({ messaging_product: "whatsapp", to: from, type: "text", text: { body: body.slice(0, 3900) } }) }).catch(() => null);
  return { ok: true };
}
export async function waVerify(store, token) { const c = await hotCfg(store); return !!(c.verify && token === c.verify); }

export async function fxAction(b, ctx) {
  if (/^cl-/.test(b.action)) { if (ctx.app !== "admin") return J(403, { ok: false, error: "HO only" }); return clAction(b, ctx); }
  if (/^pdk-/.test(b.action)) { if (ctx.app !== "admin") return J(403, { ok: false, error: "HO only" }); return pdkAction(b, ctx); }
  if (/^hot-/.test(b.action)) return hotAction(b, ctx);
  return J(400, { ok: false, error: "Unknown action" });
}
export async function fxPublic(b, ctx) {
  if (/^cl-p-/.test(b.action)) return clPublic(b, ctx);
  if (/^pdk-p-/.test(b.action)) return pdkPublic(b, ctx);
  return J(400, { ok: false, error: "Unknown action" });
}
