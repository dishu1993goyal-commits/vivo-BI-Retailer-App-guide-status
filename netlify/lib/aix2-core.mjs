// 🚦 Go-Live Control Tower · 🧪 UAT certifier + 🔍 API log detective · 🔀 Excel shape-shifter
//   gl:cfg                 { deadline, plan:{ stage: days before the deadline }, stuck }      (HO)
//   uat:c:<partnerId>      { items:[{ id, api, title, must, st:"pass"|"fail"|"na"|"", ev, verdict, at }], cert:{ at, by, no } }
//   xmap:t:<u>:<id>        { id, name, cols:[…], recipes:{ <source header signature>: { map, at } }, at }
import { randomBytes, createHash } from "node:crypto";
import { EAPI_ENDPOINTS, emiApiAction } from "./emiapi-core.mjs";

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

// ---------------------------------------------------------------- 📋 Migration tracker
const TRK_ST = ["Not initiated", "Under testing", "Completed", "On hold"];
function cleanTrk(b, old) {
  const d = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) ? v : ""), st = (v) => (TRK_ST.includes(v) ? v : "Not initiated");
  const rows = (Array.isArray(b.rows) ? b.rows : old.rows).slice(0, 200).map((r, i) => ({
    id: s(r.id, 20) || "p" + Date.now().toString(36) + i, name: s(r.name, 80), type: s(r.type, 30) || "EMI", spoc: s(r.spoc, 80), kick: d(r.kick), creds: !!r.creds,
    uat: st(r.uat), uatDate: d(r.uatDate), prod: st(r.prod), prodDate: d(r.prodDate), stage: Math.max(0, Math.min(8, Math.round(+r.stage || 0))), prog: r.prog === "" || r.prog == null ? null : Math.max(0, Math.min(100, Math.round(+r.prog))),
    golive: d(r.golive), prog2: s(r.prog2, 120), rag: ["", "red", "amber", "green"].includes(r.rag) ? r.rag : "", note: s(r.note, 300)
  })).filter((r) => r.name);
  const issues = (Array.isArray(b.issues) ? b.issues : old.issues || []).slice(0, 500).map((x, i) => ({ id: s(x.id, 20) || "i" + Date.now().toString(36) + i, partner: s(x.partner, 80), issue: s(x.issue, 400), sev: ["High", "Medium", "Low"].includes(x.sev) ? x.sev : "Medium", status: ["Open", "Closed"].includes(x.status) ? x.status : "Open", owner: s(x.owner, 60), date: d(x.date), fix: s(x.fix, 300) })).filter((x) => x.issue);
  return { title: s(b.title, 120) || old.title, deadline: d(b.deadline) || old.deadline, rows, issues };
}
function TRK_SEED(t) {
  const R = (name, type, kick, uat, uatDate, prod, prodDate, stage, prog, prog2) => ({ name, type, kick, creds: stage >= 4, uat, uatDate, prod, prodDate, stage, prog, golive: "", prog2: prog2 || "", rag: "", note: "", spoc: "" });
  const rows = [
    R("Benow", "EMI", "2026-09-03", "Completed", "2026-10-21", "Completed", "2026-11-23", 7, 80, "Mock Design Finalized"),
    R("PayTm (POS)", "EMI", "2026-11-23", "Completed", "2026-12-01", "Completed", "2026-12-01", 7, 80, "Under Development"),
    R("Pinelabs", "EMI", "2026-10-13", "Under testing", "", "Not initiated", "", 4, 35), R("RazorPay (Ezetap)", "EMI", "2026-11-25", "Under testing", "", "Not initiated", "", 4, 35),
    R("Innoviti", "EMI", "2026-11-25", "Under testing", "", "Not initiated", "", 4, 45), R("BFL", "EMI", "2026-11-25", "Under testing", "", "Not initiated", "", 4, 45),
    R("TVS", "EMI", "2026-11-23", "Completed", "2026-12-03", "Not initiated", "", 5, 50), R("HDB", "EMI", "", "Under testing", "", "Not initiated", "", 4, 35),
    R("IDFC", "EMI", "2026-11-26", "Completed", "2026-12-03", "Not initiated", "", 5, 60), R("DMI", "EMI", "", "Not initiated", "", "Not initiated", "", 1, 10),
    R("Chola (CIFCL)", "EMI", "2026-12-02", "Under testing", "", "Not initiated", "", 4, 35), R("HC (Home Credit)", "EMI", "", "Not initiated", "", "Not initiated", "", 1, 10),
    R("PFL (Poonawalla)", "EMI", "", "Not initiated", "", "Not initiated", "", 1, 10), R("ICICI", "EMI", "", "Not initiated", "", "Not initiated", "", 1, 10),
    R("Garantie", "ABB", "", "Not initiated", "", "Not initiated", "", 0, 0), R("OneAssist", "V-Shield", "", "Not initiated", "", "Not initiated", "", 0, 0),
    R("Yantraa", "Upgrade", "", "Not initiated", "", "Not initiated", "", 0, 0), R("Cashify", "Upgrade", "", "Not initiated", "", "Not initiated", "", 0, 0)
  ].map((r, i) => Object.assign(r, { id: "p" + (i + 1) }));
  return { v: 1, at: t, title: "New APIs (JSON Based) Migration Tracker · partner-wise status", deadline: "2026-12-31", rows, issues: [] };
}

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
const TYPE_APIS = { EMI: ["queryInstallment", "processInstallment", "releaseInstallment"], Upgrade: ["queryTradeIn", "processTradeIn"], "V-Shield": ["processServiceProtection"], ABB: ["processBuyback"], Student: ["studentAuthentication"], Corporate: ["enterpriseDiscount"] };
const BAD_IMEI = "123456789012345";
// one ordered plan; success = code 200 AND processStatus true, anything else = failure. Production skips calls that would block / change a real IMEI unless asked.
function uatPlan(apis, env, prodWrite) {
  const P = [], add = (ep, title, expect, o) => P.push(Object.assign({ id: ep + "-" + (P.length + 1), ep, title, expect, must: true, needImei: true }, o || {}));
  const write = env === "uat" || prodWrite, q0 = apis.find((x) => /^query/.test(x)) || null;
  const anyEp = q0 || apis[0];
  if (anyEp) {
    if (q0 || write) add(anyEp, "Valid signature + new JSON body accepted", "success");
    add(anyEp, "Wrong signature is rejected", "fail", { sig: "badsecret" });
    add(anyEp, "Wrong password is rejected", "fail", { pw: "wrong" });
  }
  apis.forEach((ep) => {
    const E = EAPI_ENDPOINTS[ep]; if (!E) return;
    const mand = E.fields.filter((f) => !(E.opt || []).includes(f) && !["companyName", "password", "imei"].includes(f));
    if (/^query/.test(ep)) {
      add(ep, E.name.split(" (")[0] + " · valid test IMEI", "success");
      add(ep, E.name.split(" (")[0] + " · invalid IMEI is rejected", "fail", { imei: BAD_IMEI });
      if (mand.length) add(ep, E.name.split(" (")[0] + " · missing " + mand[0] + " is rejected", "fail", { drop: mand[0] });
      return;
    }
    if (ep === "processInstallment") {
      // missing mandatory fields first (with the real test IMEI on UAT, so a gateway that wrongly accepts them shows up as ❌)
      add(ep, "Process installment · missing financeAmount is rejected", "fail", write ? { drop: "financeAmount" } : { drop: "financeAmount", imei: BAD_IMEI, must: false });
      add(ep, "Process installment · missing scheme is rejected", "fail", write ? { drop: "scheme" } : { drop: "scheme", imei: BAD_IMEI, must: false });
      if (write) add(ep, "Process installment · valid IMEI blocks (scheme + financeAmount)", "success", { block: true });
      if (write) add(ep, "Process installment · same IMEI again (duplicate) is rejected", "fail");
      add(ep, "Process installment · invalid IMEI is rejected", "fail", { imei: BAD_IMEI });
      return;
    }
    if (ep === "releaseInstallment") {
      if (write && apis.includes("processInstallment")) add(ep, "Release installment · the blocked IMEI is released", "success");
      if (write && apis.includes("processInstallment")) add(ep, "Release installment · releasing again is rejected", "fail", { must: false });
      add(ep, "Release installment · invalid IMEI is rejected", "fail", { imei: BAD_IMEI });
      return;
    }
    const nm = E.name.split(" (")[0];
    if (write) add(ep, nm + " · valid test IMEI", "success");
    add(ep, nm + " · invalid IMEI is rejected", "fail", { imei: BAD_IMEI });
    if (mand.length) add(ep, nm + " · missing " + mand[0] + " is rejected", "fail", { drop: mand[0], imei: BAD_IMEI });
    if (ep === "enterpriseDiscount" && write && apis.includes("queryTradeIn")) add("queryTradeIn", "After enterprise discount, query shows 6 in specialBusinessList", "success", { check6: true, must: false });
  });
  if (env === "prod" && !prodWrite) P.forEach((x) => { if (EAPI_ENDPOINTS[x.ep].changes && x.expect === "success") x.skip = true; });
  return P;
}
function buildBody(sc, td) {
  const E = EAPI_ENDPOINTS[sc.ep], v = { companyName: "{{companyName}}", password: sc.pw === "wrong" ? "wrong-password-0000" : "{{password}}", imei: sc.imei || td.imei, modelName: td.model, scheme: td.scheme, financeAmount: Number(td.amount) || 10000, dealerCode: td.dealer, oldPhoneBrand: td.oldBrand || "vivo", oldPhoneModel: td.oldModel || "Y20", plan: td.plan || "", isRocketIdAuthenticated: true };
  const o = {}; E.fields.forEach((f) => { if (f !== sc.drop && v[f] !== undefined && !(v[f] === "" && (E.opt || []).includes(f))) o[f] = v[f]; });
  return o;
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
  // ---- 📋 Migration tracker (editable sheet: partners × kick-off / UAT / production / stage / progress + issues log)
  if (a === "gl-trk-get") { let T = await store.get("gl:trk"); if (!T) { T = TRK_SEED(t); await store.set("gl:trk", T); } return J(200, { ok: true, trk: T }); }
  if (a === "gl-trk-save") {
    const old = (await store.get("gl:trk")) || TRK_SEED(t);
    if (b.v != null && old.v != null && +b.v !== +old.v) return J(409, { ok: false, error: "Someone else saved changes — reload to see them.", trk: old });
    const T = cleanTrk(b.trk || {}, old); T.v = (old.v || 0) + 1; T.at = t; T.by = rec.fullName || rec.username;
    await store.set("gl:trk", T); return J(200, { ok: true, trk: T });
  }
  if (a === "gl-trk-chase") {
    const T = (await store.get("gl:trk")) || TRK_SEED(t), STG = ["Not started", "API doc shared", "Kick-off held", "Credentials & test IMEIs shared", "UAT testing", "UAT completed", "Production testing", "Production completed", "Live"];
    const NX = ["share a technical SPOC and confirm the kick-off call", "hold the kick-off call", "receive the UAT credentials and test IMEIs", "start UAT testing", "finish all UAT test cases and share results", "share production readiness / server IPs for production credentials", "complete production testing", "confirm the go-live date and switch traffic to the new APIs"];
    const P = T.rows.filter((r) => (b.names || []).includes(r.name)).slice(0, 12); if (!P.length) return J(400, { ok: false, error: "Pick the partners" });
    const ctxT = P.map((r) => "id=" + r.id + " · " + r.name + " (" + r.type + ") · stage: " + STG[r.stage] + " · UAT: " + r.uat + " · production: " + r.prod + (r.golive ? " · committed go-live " + r.golive : " · no go-live date committed") + " · NEXT STEP: " + (NX[r.stage] || "go live")).join("\n");
    const r = await askAI(env, "DEADLINE: " + T.deadline + " (old APIs stop working the next day). TODAY: " + today + ". Write the follow-ups.", ctxT, [], aiFetch, { system: CHASE_SYS, label: "PARTNERS", json: true, raw: true, maxTokens: 3500, task: "think", budgetMs: 24000, callMs: 22000 });
    const j = r && r.ok ? jsonOf(r.text) : null; if (!j) return J(502, { ok: false, error: "The AI is busy — try again in a minute." });
    return J(200, { ok: true, items: (j.items || []).map((x) => { const p = P.find((y) => y.id === x.id); return p ? { name: p.name, to: /@/.test(p.spoc) ? p.spoc : "", subject: s(x.subject, 160), email: s(x.email, 3000), vchat: s(x.vchat, 1000) } : null; }).filter(Boolean) });
  }
  // ---- UAT certifier
  if (a === "uat-save") {
    const p = await store.get("ph:p:" + s(b.pid, 30)); if (!p) return J(404, { ok: false, error: "Partner not found" });
    const c = (await store.get("uat:c:" + p.id)) || { items: [] }, it = b.item || {};
    const i = c.items.findIndex((x) => x.id === it.id), row = { id: s(it.id, 20), st: ["pass", "fail", "na", ""].includes(it.st) ? it.st : "", ev: s(it.ev, 6000), verdict: s(it.verdict, 1500), at: t, by: rec.fullName || rec.username };
    if (i >= 0) c.items[i] = row; else c.items.push(row);
    await store.set("uat:c:" + p.id, c); return J(200, { ok: true });
  }
  // ---- 🧪 automatic UAT / production certification: every scenario is fired at vivo's gateway (one call per step, so no time-outs)
  if (/^uat-(get|plan|step|cert|cfg)$/.test(a)) {
    const T = (await store.get("gl:trk")) || TRK_SEED(t), P = T.rows.find((r) => r.id === s(b.pid, 30));
    if (!P) return J(404, { ok: false, error: "Partner not found in the migration tracker" });
    const env = b.env === "prod" ? "prod" : "uat", ck = "uat:c:" + P.id, C0 = (await store.get(ck)) || {};
    const apis = (Array.isArray(C0.apis) && C0.apis.length ? C0.apis : TYPE_APIS[P.type] || TYPE_APIS.EMI).filter((x) => EAPI_ENDPOINTS[x]);
    const login = C0.login || P.name;
    if (a === "uat-cfg") {
      C0.apis = (Array.isArray(b.apis) ? b.apis : []).filter((x) => EAPI_ENDPOINTS[x]); C0.login = s(b.login, 120) || P.name;
      C0.td = C0.td || {}; C0.td[env] = { imei: s(b.imei, 20).replace(/\D/g, ""), model: s(b.model, 80), dealer: s(b.dealer, 60), scheme: s(b.scheme, 80), amount: s(b.amount, 20), oldBrand: s(b.oldBrand, 60), oldModel: s(b.oldModel, 80), plan: s(b.plan, 80), wrongModel: s(b.wrongModel, 80) };
      await store.set(ck, C0); return J(200, { ok: true });
    }
    const cfg = (await store.get("eapicfg")) || { envs: {} }, E = (cfg.envs || {})[env] || {}, base = E.base || {};
    const IM = ((await store.get("eapiimei:" + env)) || { rows: [] }).rows, PW = (await store.get("eapipw:" + env)) || {};
    const pick = IM.find((x) => x.partner && x.partner.toLowerCase() === login.toLowerCase() && x.imei) || IM.find((x) => x.imei && x.model) || {};
    const td = Object.assign({ imei: pick.imei || base.imei || "", model: pick.model || base.model || "", dealer: pick.dealer || base.dealer || "", scheme: pick.scheme || base.scheme || "", amount: pick.amount || base.amount || "", oldBrand: pick.oldBrand || "", oldModel: pick.oldModel || "", plan: pick.plan || "", wrongModel: "" }, ((C0.td || {})[env]) || {});
    Object.keys(td).forEach((k) => { if (!td[k]) td[k] = pick[k] || base[k] || ""; });
    const hasLogin = Object.keys(PW).some((k) => k.toLowerCase() === login.toLowerCase());
    const plan = uatPlan(apis, env, !!b.prodWrite);
    if (a === "uat-get" || a === "uat-plan") {
      const runs = {}; for (const e2 of ["uat", "prod"]) runs[e2] = (await store.get("uat:r:" + P.id + ":" + e2)) || null;
      return J(200, { ok: true, partner: { id: P.id, name: P.name, type: P.type, stage: P.stage }, apis, login, logins: Object.keys(PW).sort(), hasLogin, td, envReady: !!(E.url && E.invoker), plan, runs, certs: C0.certs || {}, all: Object.keys(EAPI_ENDPOINTS).map((k) => ({ k, name: EAPI_ENDPOINTS[k].name, biz: EAPI_ENDPOINTS[k].biz })) });
    }
    if (a === "uat-step") {
      if (!hasLogin) return J(400, { ok: false, error: "No " + (env === "prod" ? "Production" : "UAT") + " login saved for “" + login + "”. Add it in 🧪 EMI API tester → 📱 IMEI data → Partner logins, or pick the right login name." });
      const sc = plan.find((x) => x.id === s(b.sid, 40)); if (!sc) return J(400, { ok: false, error: "Unknown step" });
      if (!td.imei && sc.needImei) return J(400, { ok: false, error: "No test IMEI — add test IMEIs in the EMI API tester (📱 IMEI data) or type one in ⚙️ Test data." });
      const body = buildBody(sc, td);
      const call = await emiApiAction({ action: "eapi-call", env, ep: sc.ep, raw: JSON.stringify(body), cred: login, sig: sc.sig || "ok", label: "Auto-UAT · " + P.name + " · " + sc.title }, { store, t: Date.now(), app: "admin", rec, apiFetch: ctx.apiFetch || fetch });
      const cj = await call.json().catch(() => ({ ok: false, error: "No answer" }));
      if (!cj.ok) return J(400, cj);
      const L = cj.call, succ = String(L.code) === "200" && L.processStatus === true, extra = sc.check6 ? /"specialBusinessList"\s*:\s*\[[^\]]*\b6\b/.test(L.resp || "") : true;
      const pass = !L.err && (sc.expect === "success" ? succ && extra : !succ);
      const row = { id: sc.id, pass, got: L.err ? "No reply: " + L.err : succ ? "Success (code 200, processStatus true)" : "Failure — code " + (L.code == null ? L.status : L.code) + (L.processStatus === false ? ", processStatus false" : "") + (L.errorMessage || L.message ? " · " + s(L.errorMessage || L.message, 160) : ""), code: L.code, ps: L.processStatus, ms: L.ms, req: s(L.req, 3000), resp: s(L.resp, 3000), at: Date.now() };
      const rk = "uat:r:" + P.id + ":" + env, R = (b.fresh ? null : await store.get(rk)) || { at: Date.now(), by: rec.fullName || rec.username, items: {} };
      R.items[sc.id] = row; R.upd = Date.now(); await store.set(rk, R);
      return J(200, { ok: true, row });
    }
    if (a === "uat-cert") {
      const R = (await store.get("uat:r:" + P.id + ":" + env)) || { items: {} }, open = plan.filter((x) => x.must && !x.skip && !(R.items[x.id] && R.items[x.id].pass));
      if (open.length) return J(400, { ok: false, error: open.length + " mandatory check(s) not passed", open: open.map((x) => x.title) });
      const cert = { at: t, by: rec.fullName || rec.username, no: (env === "prod" ? "GOLIVE-" : "UAT-") + today.replace(/-/g, "") + "-" + randomBytes(2).toString("hex").toUpperCase(), env, apis, n: plan.filter((x) => !x.skip).length, passed: plan.filter((x) => R.items[x.id] && R.items[x.id].pass).length };
      C0.certs = Object.assign({}, C0.certs, { [env]: cert }); await store.set(ck, C0);
      // keep the migration tracker in step
      if (env === "uat") { P.uat = "Completed"; P.uatDate = P.uatDate || today; P.stage = Math.max(P.stage, 5); } else { P.prod = "Completed"; P.prodDate = P.prodDate || today; P.stage = Math.max(P.stage, 7); }
      if (P.prog != null) P.prog = Math.max(P.prog, env === "uat" ? 50 : 80);
      T.v = (T.v || 0) + 1; T.at = t; T.by = "UAT certifier"; await store.set("gl:trk", T);
      return J(200, { ok: true, cert });
    }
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
// the partner developer page (pdev-core.mjs) uses the same cases, bodies and checks
export { uatPlan, buildBody, TYPE_APIS, TRK_SEED, lint, detectEp };
