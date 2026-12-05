// 🚦 Go-Live Control Tower · 🧪 UAT certifier + 🔍 API log detective · 🔀 Excel shape-shifter
//   gl:cfg                 { deadline, plan:{ stage: days before the deadline }, stuck }      (HO)
//   uat:c:<partnerId>      { items:[{ id, api, title, must, st:"pass"|"fail"|"na"|"", ev, verdict, at }], cert:{ at, by, no } }
//   xmap:t:<u>:<id>        { id, name, cols:[…], recipes:{ <source header signature>: { map, at } }, at }
import { randomBytes, createHash } from "node:crypto";
import { EAPI_ENDPOINTS } from "./emiapi-core.mjs";

const J = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const s = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, " ").trim().slice(0, n || 200);
const istDay = (t) => new Date(t + 19800000).toISOString().slice(0, 10);
const days = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5);
const sha = (x) => createHash("sha256").update(String(x)).digest("hex");
function jsonOf(t) { t = String(t || "").replace(/```(json)?/gi, ""); const a = t.indexOf("{"), z = t.lastIndexOf("}"); if (a < 0 || z <= a) return null; try { return JSON.parse(t.slice(a, z + 1)); } catch (e) { return null; } }
const STAGES = ["lead", "docs", "uat_creds", "uat_test", "uat_signoff", "prod_creds", "prod_live", "paused"];
const SN = { lead: "Lead", docs: "Docs & agreement", uat_creds: "UAT logins shared", uat_test: "UAT testing", uat_signoff: "UAT signed off", prod_creds: "Production logins", prod_live: "Live", paused: "Paused" };
const DEF_CFG = { deadline: "2026-12-31", plan: { uat_creds: 40, uat_test: 30, uat_signoff: 15, prod_creds: 8, prod_live: 0 }, stuck: 4 };

// ---------------------------------------------------------------- 🚦 Go-Live Control Tower
async function partners(store, pool) { return (await pool(await store.list("ph:p:"), 20, (k) => store.get(k))).filter(Boolean); }
function rag(p, cfg, today) {
  const left = days(today, cfg.deadline), idx = STAGES.indexOf(p.stage);
  if (p.stage === "prod_live") return { r: "green", why: "Live", left, need: "" };
  if (p.stage === "paused") return { r: "grey", why: "Paused", left, need: "" };
  let need = "lead";
  ["uat_creds", "uat_test", "uat_signoff", "prod_creds", "prod_live"].forEach((st) => { if (left <= (cfg.plan[st] != null ? cfg.plan[st] : DEF_CFG.plan[st])) need = st; });
  const since = p.dates && p.dates[p.stage] ? Math.floor((Date.now() - p.dates[p.stage]) / 864e5) : null;
  if (idx < STAGES.indexOf(need)) return { r: "red", why: "Should be at “" + SN[need] + "” by now", left, need, since };
  if (since != null && since >= cfg.stuck) return { r: "amber", why: since + " days in “" + SN[p.stage] + "”", left, need, since };
  return { r: "green", why: "On track", left, need, since };
}
const CHASE_SYS = `You write short, polite but firm follow-up messages from Dishant Goyal (vivo India Business Innovation, single point of contact for all EMI / affordability API partners) to a partner whose integration with vivo's new JSON IMEI Business APIs is behind. Old APIs stop working on the deadline. Mention the partner's current stage, what exactly is needed next (from NEXT STEP), and a specific date. Offer a quick call. Return ONLY JSON {"items":[{"id":"…","subject":"email subject","email":"email body (plain text, 6–10 lines)","vchat":"short vChat / WhatsApp version, 3–4 lines"}]}`;
const NEXT = { lead: "share the signed documents and a technical SPOC", docs: "complete the agreement so UAT logins can be shared", uat_creds: "start UAT testing with the shared logins and test IMEIs", uat_test: "finish all UAT test cases and send the results for sign-off", uat_signoff: "share production server IPs / readiness so production logins can be issued", prod_creds: "complete production testing and confirm the go-live date" };

// ---------------------------------------------------------------- 🧪 UAT scenarios + 🔍 log detective
function scenarios(apis) {
  const out = [], add = (api, title, must) => out.push({ id: "s" + sha(api + "|" + title).slice(0, 10), api, title, must });
  add("all", "Signature (gwSignature) and headers accepted — no 401 / signature error", true);
  add("all", "New JSON body: no stateCode / erpCode, fields as in the new document", true);
  add("all", "Wrong companyName / password → the error is shown to the user, nothing breaks", true);
  add("all", "Timeout / no answer → safe retry, no double blocking", false);
  (apis || []).forEach((api) => {
    const E = EAPI_ENDPOINTS[api]; if (!E) return;
    const mand = E.fields.filter((f) => !(E.opt || []).includes(f) && !["companyName", "password"].includes(f));
    add(api, "Success with a valid UAT test IMEI", true);
    add(api, "Invalid / unknown IMEI → clear error to the user", true);
    if (mand.length) add(api, "Missing mandatory field (" + mand.join(", ") + ") → handled", true);
    if (api === "processInstallment") { add(api, "scheme and financeAmount sent (mandatory) with correct values", true); add(api, "Model mismatch (IMEI of another model) → rejected and shown", true); add(api, "Already-blocked IMEI (duplicate process) → rejected, no second block", true); }
    if (api === "releaseInstallment") add(api, "Release after cancellation / closure works; release of a not-blocked IMEI → handled", true);
    if (/^query/.test(api)) add(api, "specialBusinessList read correctly (5 = student, 6 = corporate)", api === "queryTradeIn");
    if (api === "studentAuthentication") add(api, "isRocketIdAuthenticated sent as true / false", true);
  });
  return out;
}
function detectEp(req) {
  const keys = Object.keys(req || {}); let best = null, bs = -1;
  Object.entries(EAPI_ENDPOINTS).forEach(([k, E]) => { const hit = E.fields.filter((f) => keys.includes(f)).length - (keys.filter((x) => !E.fields.includes(x)).length * 0.5); if (hit > bs) { bs = hit; best = k; } });
  return best;
}
function lint(req, ep) {
  const E = EAPI_ENDPOINTS[ep], f = [];
  if (!E) return f;
  E.fields.filter((k) => !(E.opt || []).includes(k)).forEach((k) => { if (!(k in req) || req[k] === "" || req[k] == null) f.push({ lvl: "bad", msg: "Mandatory field “" + k + "” is missing or empty" }); });
  ["stateCode", "state", "erpCode"].forEach((k) => { if (k in req) f.push({ lvl: "bad", msg: "“" + k + "” is from the old API — remove it (the new JSON API doesn't take it)" }); });
  if ("imei" in req && !/^\d{15}$/.test(String(req.imei).trim())) f.push({ lvl: "warn", msg: "imei should be 15 digits (got “" + s(req.imei, 30) + "”)" });
  if ("financeAmount" in req && !(Number(req.financeAmount) > 0)) f.push({ lvl: "bad", msg: "financeAmount must be a number above 0" });
  if ("financeAmount" in req && typeof req.financeAmount === "string") f.push({ lvl: "warn", msg: "financeAmount is sent as text — send it as a number if the document says so" });
  if ("isRocketIdAuthenticated" in req && typeof req.isRocketIdAuthenticated !== "boolean" && !/^(true|false)$/.test(String(req.isRocketIdAuthenticated))) f.push({ lvl: "bad", msg: "isRocketIdAuthenticated must be true or false" });
  Object.keys(req).forEach((k) => { if (!E.fields.includes(k) && !["stateCode", "state", "erpCode"].includes(k)) f.push({ lvl: "warn", msg: "“" + k + "” is not a field of " + ep + " — check the spelling (fields are case-sensitive)" }); });
  if (typeof req.password === "string" && req.password) f.push({ lvl: "info", msg: "A password is in the pasted request — don't forward this log as is" });
  return f;
}
const LOG_SYS = `You are an API integration expert for vivo India's IMEI Business (EMI / affordability) APIs. Given a partner's request, vivo's response / error and the automatic findings, explain in plain words what went wrong (or that it worked), the exact fix for the partner's developer (with a corrected JSON body if useful — mask passwords as "***"), and a short reply Dishant can send to the partner. Return ONLY JSON {"verdict":"pass|fail|unclear","explain":"…","fix":"…","reply":"…"}`;

// ---------------------------------------------------------------- 🔀 Excel shape-shifter
const MAP_SYS = `You map columns from a SOURCE spreadsheet (any state's own format) to a TARGET template (vivo India BI). For every TARGET column choose how to fill it.
Return ONLY JSON {"map":[{"to":"target column","from":["source column", …] or [],"how":"copy|date|number|upper|lower|title|trim|mobile|state|concat|const|first_word|last_word|blank","value":"constant (for const)","note":"short reason / doubt"}],"skip_rows":"words that mark total / blank rows to drop, e.g. Total, Grand Total"}
- Match by meaning (Hindi / short forms / spelling), not just exact names; use the sample values.
- date = convert to YYYY-MM-DD; number = strip ₹ , % and text; state = full Indian state name; mobile = last 10 digits; concat = join several source columns with a space.
- If nothing fits, use "blank" and explain in note. Never invent data.`;

export async function aix2Action(b, ctx) {
  const { store, app, key, rec, env, aiFetch, askAI, pool } = ctx, a = b.action, u = app + ":" + key, t = Date.now(), today = istDay(t);
  const HO = app === "admin";
  // ---- Go-Live Control Tower
  if (/^gl-/.test(a) && !HO) return J(403, { ok: false, error: "For HO only" });
  if (a === "gl-get") {
    const cfg = Object.assign({}, DEF_CFG, (await store.get("gl:cfg")) || {}), P = await partners(store, pool);
    const rows = P.map((p) => Object.assign({ id: p.id, name: p.name, company: p.company, type: p.type, spoc: p.spoc, email: p.email, phone: p.phone, stage: p.stage, stageName: SN[p.stage] || p.stage, apis: p.apis || [], dates: p.dates || {} }, rag(p, cfg, today)));
    return J(200, { ok: true, cfg, rows, stages: STAGES, names: SN, today });
  }
  if (a === "gl-cfg") {
    const c = { deadline: /^\d{4}-\d{2}-\d{2}$/.test(b.deadline || "") ? b.deadline : DEF_CFG.deadline, plan: {}, stuck: Math.max(1, Math.min(30, +b.stuck || 4)) };
    Object.keys(DEF_CFG.plan).forEach((k) => { c.plan[k] = Math.max(0, Math.min(120, b.plan && b.plan[k] != null ? +b.plan[k] : DEF_CFG.plan[k])); });
    await store.set("gl:cfg", c); return J(200, { ok: true, cfg: c });
  }
  if (a === "gl-chase") {
    const cfg = Object.assign({}, DEF_CFG, (await store.get("gl:cfg")) || {}), P = (await partners(store, pool)).filter((p) => (b.ids || []).includes(p.id)).slice(0, 12);
    if (!P.length) return J(400, { ok: false, error: "Pick the partners to chase" });
    const ctxT = P.map((p) => { const r = rag(p, cfg, today); return "id=" + p.id + " · " + p.name + " · SPOC " + (p.spoc || "—") + " · stage: " + (SN[p.stage] || p.stage) + (r.since != null ? " for " + r.since + " days" : "") + " · NEXT STEP: " + (NEXT[p.stage] || "go live") + " · days to deadline: " + r.left + " · APIs: " + (p.apis || []).join(", "); }).join("\n");
    const r = await askAI(env, "DEADLINE: " + cfg.deadline + " (old APIs stop working the next day). TODAY: " + today + ". Write the follow-ups.", ctxT, [], aiFetch, { system: CHASE_SYS, label: "PARTNERS", json: true, raw: true, maxTokens: 3500, task: "think", budgetMs: 24000, callMs: 22000 });
    const j = r && r.ok ? jsonOf(r.text) : null; if (!j) return J(502, { ok: false, error: "The AI is busy — try again in a minute." });
    return J(200, { ok: true, items: (j.items || []).map((x) => { const p = P.find((y) => y.id === x.id); return p ? { id: p.id, name: p.name, to: p.email || "", subject: s(x.subject, 160), email: s(x.email, 3000), vchat: s(x.vchat, 1000) } : null; }).filter(Boolean) });
  }
  if (a === "gl-brief") {
    const cfg = Object.assign({}, DEF_CFG, (await store.get("gl:cfg")) || {}), P = await partners(store, pool), R = P.map((p) => Object.assign({ p }, rag(p, cfg, today)));
    const cnt = (k) => R.filter((x) => x.r === k).length, byStage = STAGES.map((st) => SN[st] + ": " + P.filter((p) => p.stage === st).length).join(" · ");
    const facts = "TODAY " + today + " · DEADLINE " + cfg.deadline + " (" + days(today, cfg.deadline) + " days left)\nPARTNERS " + P.length + " · live " + P.filter((p) => p.stage === "prod_live").length + " · red " + cnt("red") + " · amber " + cnt("amber") + " · green " + cnt("green") + "\nBY STAGE: " + byStage + "\nRED: " + R.filter((x) => x.r === "red").map((x) => x.p.name + " (" + (SN[x.p.stage] || x.p.stage) + ")").join(", ") + "\nAMBER: " + R.filter((x) => x.r === "amber").map((x) => x.p.name + " (" + x.why + ")").join(", ");
    const r = await askAI(env, "Write today's 6–8 line management update on the partner migration to the new IMEI Business APIs: headline with numbers, risk partners, what is being done, the ask from management if any. Use only these facts.", facts, [], aiFetch, { system: "You write crisp management updates for vivo India leadership. Plain text with short bullet lines, exact numbers only from the facts.", label: "FACTS", maxTokens: 900, task: "fast", budgetMs: 15000, callMs: 12000 });
    return J(200, { ok: true, facts, brief: r && r.ok ? r.text : facts });
  }
  // ---- UAT certifier
  if (a === "uat-get") {
    const p = await store.get("ph:p:" + s(b.pid, 30)); if (!p) return J(404, { ok: false, error: "Partner not found" });
    const c = (await store.get("uat:c:" + p.id)) || { items: [] }, base = scenarios(p.apis && p.apis.length ? p.apis : ["queryInstallment", "processInstallment", "releaseInstallment"]);
    const items = base.map((x) => Object.assign({}, x, c.items.find((y) => y.id === x.id) || {}, { title: x.title, must: x.must, api: x.api }));
    return J(200, { ok: true, partner: { id: p.id, name: p.name, company: p.company, apis: p.apis || [], stage: p.stage, spoc: p.spoc }, items, cert: c.cert || null });
  }
  if (a === "uat-save") {
    const p = await store.get("ph:p:" + s(b.pid, 30)); if (!p) return J(404, { ok: false, error: "Partner not found" });
    const c = (await store.get("uat:c:" + p.id)) || { items: [] }, it = b.item || {};
    const i = c.items.findIndex((x) => x.id === it.id), row = { id: s(it.id, 20), st: ["pass", "fail", "na", ""].includes(it.st) ? it.st : "", ev: s(it.ev, 6000), verdict: s(it.verdict, 1500), at: t, by: rec.fullName || rec.username };
    if (i >= 0) c.items[i] = row; else c.items.push(row);
    await store.set("uat:c:" + p.id, c); return J(200, { ok: true });
  }
  if (a === "uat-cert") {
    const p = await store.get("ph:p:" + s(b.pid, 30)); if (!p) return J(404, { ok: false, error: "Partner not found" });
    const c = (await store.get("uat:c:" + p.id)) || { items: [] }, base = scenarios(p.apis && p.apis.length ? p.apis : ["queryInstallment", "processInstallment", "releaseInstallment"]);
    const open = base.filter((x) => x.must && !(c.items.find((y) => y.id === x.id) || {}).st || x.must && ((c.items.find((y) => y.id === x.id) || {}).st === "fail"));
    if (open.length) return J(400, { ok: false, error: open.length + " mandatory test(s) not passed yet", open: open.map((x) => x.title) });
    c.cert = { at: t, by: rec.fullName || rec.username, no: "UAT-" + today.replace(/-/g, "") + "-" + randomBytes(2).toString("hex").toUpperCase() };
    await store.set("uat:c:" + p.id, c);
    if (STAGES.indexOf(p.stage) < STAGES.indexOf("uat_signoff")) { p.stage = "uat_signoff"; p.dates = p.dates || {}; p.dates.uat_signoff = t; }
    p.checks = Object.assign({}, p.checks, { uat_cert: t }); await store.set("ph:p:" + p.id, p);
    return J(200, { ok: true, cert: c.cert });
  }
  if (a === "uat-check") {
    let req = null, res = null; try { req = typeof b.req === "object" ? b.req : JSON.parse(String(b.req || "").trim().replace(/^[^{]*/, "").replace(/[^}]*$/, "")); } catch (e) { }
    try { res = typeof b.res === "object" ? b.res : JSON.parse(String(b.res || "").trim().replace(/^[^{]*/, "").replace(/[^}]*$/, "")); } catch (e) { }
    if (!req && !b.res && !b.err) return J(400, { ok: false, error: "Paste the partner's request JSON (and vivo's response or the error)." });
    const ep = EAPI_ENDPOINTS[b.ep] ? b.ep : req ? detectEp(req) : "", findings = req ? lint(req, ep) : [{ lvl: "warn", msg: "The request isn't valid JSON — check commas, quotes and brackets (or it is form-data instead of JSON)" }];
    if (res) { const ok = res.success === true || res.code === 200 && res.success !== false; findings.push({ lvl: ok ? "good" : "bad", msg: "vivo answered: " + (ok ? "success" : "error") + (res.errorCode ? " · errorCode " + res.errorCode : "") + (res.message ? " · “" + s(res.message, 200) + "”" : "") }); }
    const masked = req ? JSON.stringify(Object.assign({}, req, req.password ? { password: "***" } : {})) : s(b.req, 3000);
    const r = await askAI(env, "Explain this call.", "ENDPOINT (detected): " + ep + (EAPI_ENDPOINTS[ep] ? " — " + EAPI_ENDPOINTS[ep].name + ": " + EAPI_ENDPOINTS[ep].desc + " · fields: " + EAPI_ENDPOINTS[ep].fields.join(", ") + " · optional: " + (EAPI_ENDPOINTS[ep].opt || []).join(", ") : "") + "\nREQUEST: " + masked + "\nRESPONSE: " + (res ? JSON.stringify(res) : s(b.res, 3000)) + "\nERROR TEXT: " + s(b.err, 1500) + "\nAUTOMATIC FINDINGS:\n" + findings.map((x) => x.lvl + ": " + x.msg).join("\n"), [], aiFetch, { system: LOG_SYS, label: "CALL", json: true, raw: true, maxTokens: 1800, task: "think", budgetMs: 20000, callMs: 18000 });
    const j = r && r.ok ? jsonOf(r.text) : null;
    return J(200, { ok: true, ep, epName: EAPI_ENDPOINTS[ep] ? EAPI_ENDPOINTS[ep].name : "", findings, ai: j ? { verdict: ["pass", "fail", "unclear"].includes(j.verdict) ? j.verdict : "unclear", explain: s(j.explain, 3000), fix: s(j.fix, 4000), reply: s(j.reply, 2000) } : null });
  }
  // ---- Excel shape-shifter
  if (a === "xmap-ai") {
    const to = (Array.isArray(b.to) ? b.to : []).map((x) => s(x, 80)).filter(Boolean).slice(0, 80), head = (Array.isArray(b.head) ? b.head : []).map((x) => s(x, 80)).slice(0, 120), rows = (Array.isArray(b.rows) ? b.rows : []).slice(0, 8).map((r) => (Array.isArray(r) ? r : []).slice(0, 120).map((c) => s(c, 60)));
    if (!to.length || !head.length) return J(400, { ok: false, error: "Need the template columns and the file's columns." });
    const r = await askAI(env, "Map the SOURCE to the TARGET." + (b.hint ? "\nHINT: " + s(b.hint, 400) : ""), "TARGET COLUMNS: " + JSON.stringify(to) + "\nSOURCE COLUMNS: " + JSON.stringify(head) + "\nSOURCE SAMPLE ROWS:\n" + rows.map((r2) => JSON.stringify(r2)).join("\n"), [], aiFetch, { system: MAP_SYS, label: "COLUMNS", json: true, raw: true, maxTokens: 3500, task: "think", budgetMs: 22000, callMs: 20000 });
    const j = r && r.ok ? jsonOf(r.text) : null; if (!j || !Array.isArray(j.map)) return J(502, { ok: false, error: "The AI is busy — try again in a minute." });
    const HOWS = ["copy", "date", "number", "upper", "lower", "title", "trim", "mobile", "state", "concat", "const", "first_word", "last_word", "blank"];
    const map = to.map((c) => { const m = j.map.find((x) => x && s(x.to, 80).toLowerCase() === c.toLowerCase()) || {}; return { to: c, from: (Array.isArray(m.from) ? m.from : m.from ? [m.from] : []).map((x) => s(x, 80)).filter((x) => head.includes(x)), how: HOWS.includes(m.how) ? m.how : "blank", value: s(m.value, 120), note: s(m.note, 160) }; });
    return J(200, { ok: true, map, skip: s(j.skip_rows, 200) });
  }
  if (a === "xmap-tpls") { const L = (await pool(await store.list("xmap:t:" + u + ":"), 20, (k) => store.get(k))).filter(Boolean).sort((x, y) => y.at - x.at); return J(200, { ok: true, tpls: L }); }
  if (a === "xmap-tpl-save") {
    const id = s(b.id, 20) || t.toString(36) + randomBytes(2).toString("hex"), k = "xmap:t:" + u + ":" + id, old = (await store.get(k)) || { recipes: {} };
    const tp = { id, name: s(b.name, 80) || old.name || "Template", cols: (Array.isArray(b.cols) ? b.cols : old.cols || []).map((x) => s(x, 80)).filter(Boolean).slice(0, 80), recipes: old.recipes || {}, at: t };
    if (b.sig && Array.isArray(b.map)) { tp.recipes[s(b.sig, 80)] = { map: b.map.slice(0, 80), skip: s(b.skip, 200), src: s(b.src, 80), at: t }; const ks = Object.keys(tp.recipes); if (ks.length > 40) delete tp.recipes[ks.sort((x, y) => tp.recipes[x].at - tp.recipes[y].at)[0]]; }
    await store.set(k, tp); return J(200, { ok: true, tpl: tp });
  }
  if (a === "xmap-tpl-del") { await store.delete("xmap:t:" + u + ":" + s(b.id, 20)); return J(200, { ok: true }); }
  return J(400, { ok: false, error: "Unknown action" });
}
