// Garantie API — the test cases (built from the guide's test lists and error tables), the comparison with the guide, sample code and the Postman files.
import { APIS, ERRS, HOSTS, PDATA, PHONES, PLANS, addD, dmy, feeOf, imeiOk, msgOf, today } from "./gar-spec.mjs";

// ------------------------------------------------------------------ test data: what HO enters once per environment
export const TD = [["model", "Phone model", "As in Garantie's list"], ["imei1", "IMEI 1 of the test", "Never had a plan"], ["imei2", "IMEI 2 of the test", "Same model, never had a plan"], ["imei3", "IMEI 3 of the test", "Same model, never had a plan"], ["imeiOther", "IMEI of another model", "For “IMEI and model don't match”"], ["imeiTaken", "IMEI with a plan from another seller", "For “already has a plan”"], ["imeiFree", "IMEI without any plan", "For “no plan found”"],
  ["name", "Customer name", ""], ["mobile", "Mobile", "10 digits"], ["email", "E-mail", ""], ["city", "City", ""], ["addr", "Address", ""], ["state", "vivo state code", "Like INGJ01"], ["amount", "Price of the phone", ""], ["pdc", "Partner dealer code", "From Garantie"], ["vdc", "vivo dealer code", ""], ["promoter", "Promoter ID", "Optional"], ["vendor", "Vendor name", "Optional"],
  ["polOld", "Policy older than 15 days", "For “too late to cancel”"], ["polClaim", "Policy with a claim", "For “claim is running”"], ["polOther", "Policy of another partner", "For “not found”"]];
export function practiceTd() { const o = Object.assign({}, PDATA); PHONES.forEach((x) => { o[x.k] = x.i; }); o.polOld = "99260000000062"; o.polClaim = "99260000000073"; o.polOther = "99260000000051"; return o; }
// everything a test case may use: test data + values of this run (dates, numbers, results of earlier cases)
export function valuesOf(td, run, t) {
  const D0 = today(t), v = Object.assign({}, td, run || {}), i = String(td.imei1 || "");
  Object.assign(v, { d0: dmy(D0), tomorrow: dmy(addD(D0, 1)), m3: dmy(addD(D0, -3)), m4: dmy(addD(D0, -4)), m270: dmy(addD(D0, -270)), m271: dmy(addD(D0, -271)), iso0: D0, imei14: i.slice(0, 14), imeiBad: i ? i.slice(0, 14) + String((+i[14] + 1) % 10) : "", mobile9: String(td.mobile || "").slice(0, 9), mobile91: td.mobile ? "+91" + td.mobile : "", modelSpace: String(td.model || "").replace("(", " ("), modelLow: String(td.model || "").toLowerCase(), modelNone: "Test Model X(1+1G)" });
  if (!v.rid) v.rid = Date.now().toString(36).toUpperCase(); if (!v.inv) v.inv = "TEST/" + v.rid; ["1", "2", "3"].forEach((n) => { if (!v["agr" + n]) v["agr" + n] = "LN-" + v.rid + "-" + n; });
  if (v.feeCDP != null) v.feeX = +v.feeCDP + 1; return v;
}
const NUM = { subscription_fee: 1, invoice_amount: 1 };
// a body from the values; ph = true → {{names}} for Postman
function bodyOf(b, v, ph) { const o = {}; Object.keys(b).forEach((k) => { const s = b[k]; if (s == null) return; const m = /^@(\w+)$/.exec(s); let x = m ? (ph ? "{{" + m[1] + "}}" : v[m[1]]) : s; if (!ph && NUM[k] && x !== "" && isFinite(+x)) x = +x; o[k] = x; }); return o; }
const full = (o) => Object.assign({ plan_type: "CDP", model_name: "@model", imei_number: "@imei1", customer_name: "@name", mobile_number: "@mobile", email: "@email", subscription_fee: "@feeCDP", state: "@state", city: "@city", address_line1: "@addr", invoice_date: "@d0", invoice_number: "@inv", invoice_amount: "@amount", disbursement_date: "@d0", partner_dealer_code: "@pdc", vivo_dealer_code: "@vdc", agreement_number: "@agr1", promoter_id: "@promoter", vendor_name: "@vendor" }, o || {});
const without = (k) => { const o = full(); delete o[k]; return o; }, small = (o) => { const b = full(o); ["email", "city", "address_line1", "disbursement_date", "promoter_id", "vendor_name"].forEach((k) => delete b[k]); return b; };

// ------------------------------------------------------------------ the cases, in the order they must run
// id · api · g group · n title · b body · raw text instead of a body · key none|bad · x { h: [HTTP codes], ok, m: expected text, has: [answer fields], same } · set: values kept for later · chg: books or cancels a plan · ask: the guide leaves this open, the answer is noted
export const GROUPS = [["access", "Access"], ["price", "Models and prices"], ["refuse", "Issue a plan: must be refused"], ["issue", "Issue a plan: must work"], ["details", "Plan details"], ["cancel", "Cancel a plan"]];
const C = (id, g, api, n, b, h, ok, m, x) => Object.assign({ id, g, api, n, b, x: { h: Array.isArray(h) ? h : [h], ok, m: m || null } }, x || {});
const T = (id) => ERRS.find((e) => e.id === id).x, PF = ["policy_number", "start_date", "end_date"];
export const CASES = [
  C("A1", "access", "models", "Right key", null, 200, true, null, { x: { h: [200], ok: true, has: ["models"] } }),
  C("A2", "access", "models", "No key", null, [401, 400], false, T("nokey"), { key: "none" }),
  C("A3", "access", "models", "Wrong key", null, 401, false, T("badkey"), { key: "bad" }),
  C("P1", "price", "price", "Prices of a model", { model_name: "@model" }, 200, true, null, { set: "fees", x: { h: [200], ok: true, has: ["product_details"] } }),
  C("P2", "price", "price", "Model missing", {}, 422, false, T("modelreq")),
  C("P3", "price", "price", "Unknown model", { model_name: "@modelNone" }, 422, false, T("noplan")),
  C("P4", "price", "price", "Space before the bracket", { model_name: "@modelSpace" }, 422, false, T("noplan")),
  C("P5", "price", "price", "Model in small letters", { model_name: "@modelLow" }, 422, false, T("noplan")),
  C("P6", "price", "price", "Body isn't JSON", null, 400, false, T("json"), { raw: "{ model_name: " }),
  C("P7", "price", "price", "No key", { model_name: "@model" }, [401, 400], false, T("nokey"), { key: "none" }),
  ...["plan_type", "model_name", "imei_number", "customer_name", "mobile_number", "subscription_fee", "state", "invoice_date", "invoice_number", "invoice_amount", "partner_dealer_code", "vivo_dealer_code", "agreement_number"].map((k, i) => C("F" + String(i + 1).padStart(2, "0"), "refuse", "issue", "Without " + k, without(k), 422, false, null, { need: k })),
  C("R1", "refuse", "issue", "Plan type in small letters", full({ plan_type: "cdp" }), 422, false, T("ptype")),
  C("R2", "refuse", "issue", "IMEI with 14 digits", full({ imei_number: "@imei14" }), 422, false, T("imei15")),
  C("R3", "refuse", "issue", "IMEI with a wrong check digit", full({ imei_number: "@imeiBad" }), 422, false, /imei/i),
  C("R4", "refuse", "issue", "IMEI of another model", full({ imei_number: "@imeiOther" }), 422, false, T("mismatch")),
  C("R5", "refuse", "issue", "Mobile with 9 digits", full({ mobile_number: "@mobile9" }), 422, false, /mobile|mandatory|validation/i),
  C("R6", "refuse", "issue", "Mobile with +91", full({ mobile_number: "@mobile91" }), 422, false, /mobile|mandatory|validation/i),
  C("R7", "refuse", "issue", "E-mail without @", full({ email: "asha.example.com" }), 422, false, /email|mandatory|validation/i),
  C("R8", "refuse", "issue", "Price isn't Garantie's price", full({ subscription_fee: "@feeX" }), 422, false, T("fee")),
  C("R9", "refuse", "issue", "Invoice date tomorrow", full({ invoice_date: "@tomorrow" }), 422, false, /date/i),
  C("R10", "refuse", "issue", "Invoice date as yyyy-mm-dd", full({ invoice_date: "@iso0" }), 422, false, /date/i),
  C("R11", "refuse", "issue", "Loan paid out tomorrow", full({ disbursement_date: "@tomorrow" }), 422, false, /date/i),
  C("R12", "refuse", "issue", "CDP on day 4", full({ invoice_date: "@m4", disbursement_date: null }), 422, false, T("win3")),
  C("R13", "refuse", "issue", "SDP on day 4", full({ plan_type: "SDP", subscription_fee: "@feeSDP", invoice_date: "@m4", disbursement_date: null }), 422, false, T("win3")),
  C("R14", "refuse", "issue", "EW on day 271", full({ plan_type: "EW", subscription_fee: "@feeEW", invoice_date: "@m271", disbursement_date: null }), 422, false, T("win270")),
  C("R15", "refuse", "issue", "Unknown partner dealer code", full({ partner_dealer_code: "UNKNOWN01" }), 422, false, T("dealer")),
  C("R16", "refuse", "issue", "Unknown vivo dealer code", full({ vivo_dealer_code: "UNKNOWN01" }), 422, false, T("dealer")),
  C("R17", "refuse", "issue", "Phone has a plan from another seller", full({ imei_number: "@imeiTaken" }), 422, false, T("already")),
  C("R18", "refuse", "issue", "Model without plans", full({ model_name: "@modelNone" }), 422, false, /no plans available|mismatch/i),
  C("R19", "refuse", "issue", "Body isn't JSON", null, 400, false, T("json"), { raw: "{ plan_type: CDP" }),
  C("R20", "refuse", "issue", "No key", full(), [401, 400], false, T("nokey"), { key: "none" }),
  C("R21", "refuse", "issue", "Wrong key", full(), 401, false, T("badkey"), { key: "bad" }),
  C("I1", "issue", "issue", "CDP, all fields filled", full(), 200, true, null, { set: "pol1", chg: 1, x: { h: [200], ok: true, has: PF } }),
  C("I2", "issue", "issue", "Same request again", full(), 200, true, /already issued/i, { chg: 1, x: { h: [200], ok: true, m: /already issued/i, has: PF, same: "pol1" } }),
  C("I3", "issue", "issue", "SDP for a phone that has CDP", full({ plan_type: "SDP", subscription_fee: "@feeSDP" }), 422, false, T("conflict"), { chg: 1, ask: "Can one phone have two plans? Which policy comes back?" }),
  C("I4", "issue", "issue", "SDP on day 3, only mandatory fields", small({ plan_type: "SDP", subscription_fee: "@feeSDP", imei_number: "@imei2", invoice_date: "@m3", agreement_number: "@agr2" }), 200, true, null, { set: "pol2", chg: 1, ask: "Does day 3 still count?", x: { h: [200], ok: true, has: PF } }),
  C("I5", "issue", "issue", "EW on day 270, promotion price", small({ plan_type: "EW", subscription_fee: "@feeEW", imei_number: "@imei3", invoice_date: "@m270", agreement_number: "@agr3" }), 200, true, null, { set: "pol3", chg: 1, ask: "Does day 270 still count? Which price is right during a promotion?", x: { h: [200], ok: true, has: PF } }),
  C("D1", "details", "details", "IMEI and mobile of the sale", { imei_number: "@imei1", mobile: "@mobile" }, 200, true, null, { x: { h: [200], ok: true, has: ["policy_number", "issuance_date", "policy_document_url", "policy_status", "coverage", "claim_status", "portal_link"], same: "pol1" } }),
  C("D2", "details", "details", "Another mobile", { imei_number: "@imei1", mobile: "9000000002" }, 404, false, T("nopol")),
  C("D3", "details", "details", "Mobile with 9 digits", { imei_number: "@imei1", mobile: "@mobile9" }, 422, false, T("mob10")),
  C("D4", "details", "details", "IMEI missing", { mobile: "@mobile" }, 422, false, /imei/i),
  C("D5", "details", "details", "Phone without a plan", { imei_number: "@imeiFree", mobile: "@mobile" }, 404, false, T("nopol")),
  C("D6", "details", "details", "Body isn't JSON", null, 400, false, T("json"), { raw: "imei=1" }),
  C("D7", "details", "details", "No key", { imei_number: "@imei1", mobile: "@mobile" }, [401, 400], false, T("nokey"), { key: "none" }),
  C("K1", "cancel", "cancel", "No number sent", {}, 422, false, T("noid")),
  C("K2", "cancel", "cancel", "Unknown policy number", { policy_number: "00000000000000" }, 404, false, T("notfound")),
  C("K3", "cancel", "cancel", "Policy of another partner", { policy_number: "@polOther" }, 404, false, T("notfound"), { chg: 1 }),
  C("K4", "cancel", "cancel", "By policy number", { policy_number: "@pol1" }, 200, true, null, { chg: 1, x: { h: [200], ok: true, has: ["policy_number", "cancelled_date"] } }),
  C("K5", "cancel", "cancel", "Same plan again", { policy_number: "@pol1" }, 422, false, T("done"), { chg: 1 }),
  C("K6", "cancel", "details", "Details of the cancelled plan", { imei_number: "@imei1", mobile: "@mobile" }, 200, true, null, { x: { h: [200], ok: true, has: ["policy_status"], val: ["policy_status", "Cancelled"] } }),
  C("K7", "cancel", "cancel", "By agreement number", { agreement_number: "@agr2" }, 200, true, null, { chg: 1, need: "pol2", x: { h: [200], ok: true, has: ["cancelled_date"] } }),
  C("K8", "cancel", "cancel", "By both numbers", { policy_number: "@pol3", agreement_number: "@agr3" }, 200, true, null, { chg: 1, x: { h: [200], ok: true, has: ["cancelled_date"] } }),
  C("K9", "cancel", "cancel", "Plan older than 15 days", { policy_number: "@polOld" }, 422, false, T("late"), { chg: 1 }),
  C("K10", "cancel", "cancel", "Plan with a claim", { policy_number: "@polClaim" }, 422, false, T("claim"), { chg: 1 }),
  C("K11", "cancel", "cancel", "No key", { policy_number: "00000000000000" }, [401, 400], false, null, { key: "none" }),
];
CASES.forEach((c) => { c.exp = c.x.ok ? "HTTP 200, success true" + (c.x.has ? ", with " + c.x.has.slice(0, 3).join(", ") + (c.x.has.length > 3 ? " and " + (c.x.has.length - 3) + " more fields" : "") : "") + (c.id === "I2" ? ", the same policy number as before" : c.x.val ? " “" + c.x.val[1] + "”" : "") : "HTTP " + c.x.h.join(" or ") + ", success false" + (c.x.m ? ": " + textFor(c) : c.need && c.g === "refuse" ? ": the text names " + c.need : ""); });
function textFor(c) { const e = ERRS.find((x) => x.x === c.x.m); return e ? "“" + e.t + "”" : ({ R3: "“Invalid IMEI number.”", R5: "mobile number not valid", R6: "mobile number not valid", R7: "e-mail not valid", R9: "date in the future", R10: "date not valid", R11: "date in the future", R18: "“No plans available for the given model”", D4: "IMEI missing" })[c.id] || "refused"; }
export const caseOf = (id) => CASES.find((c) => c.id === id);
export function needsOf(c) { const u = []; Object.keys(c.b || {}).forEach((k) => { const m = /^@(\w+)$/.exec(c.b[k] || ""); if (m) u.push(m[1]); }); if (/^pol/.test(c.need || "")) u.push(c.need); return u; }
const SRC = { imei14: "imei1", imeiBad: "imei1", mobile9: "mobile", mobile91: "mobile", modelSpace: "model", modelLow: "model", feeX: "feeCDP" }, FROM = { feeCDP: "P1", feeSDP: "P1", feeEW: "P1", pol1: "I1", pol2: "I4", pol3: "I5" };
export function build(c, td, run, t) {   // → { api, m, p, raw, key } or { lack: "…" }
  const v = valuesOf(td, run, t), lack = needsOf(c).filter((k) => !/^(promoter|vendor|email|city|addr)$/.test(k)).find((k) => v[k] == null || v[k] === "" || Number.isNaN(v[k]));
  if (lack) { const s = SRC[lack] || lack; return { lack: FROM[s] ? "Case " + FROM[s] + " must work first" : "Test data missing: " + ((TD.find((x) => x[0] === s) || [])[1] || s), v }; }
  const A = APIS[c.api]; let b = bodyOf(c.b || {}, v); Object.keys(b).forEach((k) => { if (b[k] === "" || b[k] == null) delete b[k]; }); return { api: c.api, m: A.m, p: A.p, raw: A.m === "GET" ? "" : c.raw != null ? c.raw : JSON.stringify(b, null, 2), key: c.key || "ok", v };
}
// compares an answer with the guide: pass · text (right result, other text) · diff · note (the guide leaves it open) · none (no answer)
export function judge(c, r, v) {
  if (r.err || !r.status) return { st: "none", why: r.err || "No answer" }; const j = r.json, d = (j && j.data) || {}, t = msgOf(j), x = c.x, okS = !!j && j.success === x.ok, okH = x.h.includes(r.status), lost = (x.has || []).filter((k) => d[k] == null || d[k] === ""), W = [];
  if (r.status === 403 && /ip/i.test(t)) return { st: "none", why: t, stop: "ip" }; if (r.status === 401 && c.key !== "none" && c.key !== "bad") return { st: "none", why: t, stop: "key" };
  if (!okH) W.push("HTTP " + r.status + " instead of " + x.h.join(" or ")); if (!okS) W.push(j ? "success is " + j.success : "the answer isn't JSON"); if (okS && lost.length) W.push("missing: " + lost.join(", ")); if (x.same && okS && v && v[x.same] && String(d.policy_number) !== String(v[x.same])) W.push("other policy number than before"); if (x.val && okS && String(d[x.val[0]]) !== x.val[1]) W.push(x.val[0] + " is “" + d[x.val[0]] + "”");
  if (W.length) return { st: c.ask ? "note" : okS && !lost.length && !x.same && !x.val ? "text" : "diff", why: W.join("; ") + (t && !okS ? ": “" + t + "”" : "") }; if (x.m && !x.m.test(t)) return { st: "text", why: "Other text: “" + t + "”" };
  if (!x.m && c.g === "refuse" && c.need && !t.toLowerCase().includes(c.need.toLowerCase())) return { st: "text", why: "The text doesn't name the field: “" + t + "”" }; return { st: "pass", why: t };
}
export function keep(c, r) {   // values for the next cases
  const d = (r.json && r.json.data) || {}, o = {}; if (!r.json || r.json.success !== true) return o;
  if (c.set === "fees") { const P = d.product_details || {}; Object.keys(PLANS).forEach((k) => { if (P[k]) o["fee" + k] = feeOf(P[k]); }); } else if (c.set && d.policy_number) o[c.set] = String(d.policy_number); return o;
}

// ------------------------------------------------------------------ sample code for one call (never with a key)
const sq = (s) => String(s).replace(/'/g, "'\\''"), jv = (s) => JSON.stringify(String(s)).replace(/\\n/g, "\\n");
export const LANGS = [["curl", "cURL"], ["java", "Java"], ["cs", "C#"], ["js", "Node.js"]];
export function sample(lang, q) {   // q: { m, url, raw }
  const get = q.m === "GET", one = (() => { try { return JSON.stringify(JSON.parse(q.raw)); } catch (e) { return q.raw || ""; } })();
  if (lang === "curl") return "curl -X " + q.m + " '" + q.url + "' \\\n  -H 'Content-Type: application/json' \\\n  -H 'Auth-Key: YOUR_AUTH_KEY'" + (get ? "" : " \\\n  -d '" + sq(one) + "'");
  if (lang === "java") return 'import java.net.URI;\nimport java.net.http.*;\nimport java.time.Duration;\n\npublic class GarantieCall {\n  public static void main(String[] a) throws Exception {\n    HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();\n    HttpRequest req = HttpRequest.newBuilder(URI.create(' + jv(q.url) + '))\n        .timeout(Duration.ofSeconds(10))\n        .header("Content-Type", "application/json")\n        .header("Auth-Key", System.getenv("GARANTIE_AUTH_KEY"))   // from the server\'s secret store\n        ' + (get ? ".GET()" : ".POST(HttpRequest.BodyPublishers.ofString(" + jv(one) + "))") + ".build();\n    HttpResponse<String> res = http.send(req, HttpResponse.BodyHandlers.ofString());\n    System.out.println(res.statusCode() + \" \" + res.body());\n  }\n}";
  if (lang === "cs") return 'using System;\nusing System.Net.Http;\nusing System.Text;\nusing System.Threading.Tasks;\n\nclass GarantieCall {\n  static async Task Main() {\n    using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(10) };\n    var req = new HttpRequestMessage(HttpMethod.' + (get ? "Get" : "Post") + ", " + jv(q.url) + ');\n    req.Headers.Add("Auth-Key", Environment.GetEnvironmentVariable("GARANTIE_AUTH_KEY"));\n' + (get ? "" : "    req.Content = new StringContent(" + jv(one) + ', Encoding.UTF8, "application/json");\n') + '    var res = await http.SendAsync(req);\n    Console.WriteLine((int)res.StatusCode + " " + await res.Content.ReadAsStringAsync());\n  }\n}';
  return "const res = await fetch(" + jv(q.url) + ", {\n  method: \"" + q.m + "\",\n  headers: { \"Content-Type\": \"application/json\", \"Auth-Key\": process.env.GARANTIE_AUTH_KEY },\n" + (get ? "" : "  body: JSON.stringify(" + one + "),\n") + "  signal: AbortSignal.timeout(10000)\n});\nconsole.log(res.status, await res.text());";
}

// ------------------------------------------------------------------ Postman: collection with all calls and cases, environments without a key
const pre = `// dates in India time, numbers of this run, values made from the test data
const V = pm.collectionVariables, E = (k) => pm.variables.get(k) || '', ist = new Date(Date.now() + 19800000), day = (n) => { const d = new Date(ist.getTime() + n * 86400000).toISOString().slice(0, 10); return d.slice(8) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4); };
V.set('d0', day(0)); V.set('tomorrow', day(1)); V.set('m3', day(-3)); V.set('m4', day(-4)); V.set('m270', day(-270)); V.set('m271', day(-271)); V.set('iso0', ist.toISOString().slice(0, 10));
if (!E('rid') || pm.info.requestName.startsWith('A1 ')) { const r = Date.now().toString(36).toUpperCase(); V.set('rid', r); V.set('inv', 'TEST/' + r); ['1', '2', '3'].forEach((n) => V.set('agr' + n, 'LN-' + r + '-' + n)); }
const i = E('imei1'), m = E('mobile'), md = E('model'); V.set('imei14', i.slice(0, 14)); V.set('imeiBad', i ? i.slice(0, 14) + (Number(i[14]) + 1) % 10 : ''); V.set('mobile9', m.slice(0, 9)); V.set('mobile91', '+91' + m); V.set('modelSpace', md.replace('(', ' (')); V.set('modelLow', md.toLowerCase()); V.set('modelNone', 'Test Model X(1+1G)');
if (E('feeCDP')) V.set('feeX', Number(E('feeCDP')) + 1);`;
const post = `// keeps prices and policy numbers for the next requests and, if switched on, sends the answer to the BI tool
let j = null; try { j = pm.response.json(); } catch (e) { }
const d = (j && j.data) || {}, V = pm.collectionVariables;
if (d.product_details) Object.keys(d.product_details).forEach((k) => { const p = d.product_details[k]; V.set('fee' + k, p.has_promotion && p.promotional_premium != null ? p.promotional_premium : p.premium); });
const id = (pm.info.requestName.match(/^([A-Z]\\d+) /) || [])[1] || '', slot = { I1: 'pol1', I4: 'pol2', I5: 'pol3' }[id]; if (d.policy_number && /issue-plan/.test(pm.request.url.toString())) V.set(slot || 'policy_number', d.policy_number);
const cap = pm.variables.get('captureUrl'); if (cap) pm.sendRequest({ url: cap, method: 'POST', header: { 'Content-Type': 'application/json' }, body: { mode: 'raw', raw: JSON.stringify({ c: id, n: pm.info.requestName, m: pm.request.method, u: pm.variables.replaceIn(pm.request.url.toString()), b: pm.request.body && pm.request.body.raw ? pm.variables.replaceIn(pm.request.body.raw) : '', s: pm.response.code, ms: pm.response.responseTime, r: pm.response.text().slice(0, 20000) }) } }, () => { });`;
const lines = (s) => s.split("\n"), rawOf = (b) => JSON.stringify(b, null, 2).replace(/"\{\{(fee\w+|amount)\}\}"/g, "{{$1}}");
const reqOf = (api, raw, key) => { const A = APIS[api], h = [{ key: "Content-Type", value: "application/json" }]; if (key !== "none") h.push({ key: "Auth-Key", value: key === "bad" ? "wrong-key" : "{{authKey}}" }); return Object.assign({ method: A.m, header: h, url: { raw: "{{baseUrl}}" + A.p, host: ["{{baseUrl}}"], path: A.p.slice(1).split("/") } }, A.m === "GET" ? {} : { body: { mode: "raw", raw, options: { raw: { language: "json" } } } }); };
function testOf(c) {
  const x = c.x, L = ["let j = null; try { j = pm.response.json(); } catch (e) { }", "const d = (j && j.data) || {}, text = j ? [j.error, j.message].filter(Boolean).join(' · ') : pm.response.text().slice(0, 200);", "pm.test('" + c.id + ": HTTP " + x.h.join(" or ") + "', () => pm.expect(pm.response.code, text).to.be.oneOf([" + x.h.join(", ") + "]));", "pm.test('" + c.id + ": success is " + x.ok + "', () => pm.expect(j && j.success, text).to.eql(" + x.ok + "));"];
  if (x.has) L.push("pm.test('" + c.id + ": all fields are there', () => " + JSON.stringify(x.has) + ".forEach((k) => pm.expect(d[k], k).to.not.be.oneOf([undefined, null, ''])));"); if (x.same) L.push("pm.test('" + c.id + ": same policy number', () => pm.expect(String(d.policy_number)).to.eql(pm.collectionVariables.get('" + x.same + "')));");
  if (x.m) L.push("if (!" + x.m.toString() + ".test(text)) console.log('" + c.id + ": other text than in the guide: ' + text);"); return L;
}
export function postman() {
  const vars = ["feeCDP", "feeSDP", "feeEW", "feeX", "policy_number", "pol1", "pol2", "pol3", "rid"].map((k) => ({ key: k, value: "" }));
  const ev = (l, exec) => ({ listen: l, script: { type: "text/javascript", exec } }), calls = Object.keys(APIS).map((k) => { const b = k === "price" ? { model_name: "@model" } : k === "issue" ? full() : k === "details" ? { imei_number: "@imei1", mobile: "@mobile" } : { policy_number: "@policy_number" }; return { name: APIS[k].n, request: Object.assign(reqOf(k, rawOf(bodyOf(b, {}, true)), "ok"), { description: APIS[k].say + " In VRS: " + APIS[k].when.charAt(0).toLowerCase() + APIS[k].when.slice(1) + "." }), event: [ev("test", ["pm.test('success', () => pm.expect(pm.response.json().success, pm.response.text().slice(0, 200)).to.eql(true));"])] }; });
  return { info: { name: "Garantie API for vivo VRS", schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json", description: "V-Shield plans in vWork VRS. Choose an environment (Practice, QA or Production) and enter authKey there. Folder 1 has the five calls, folder 2 all test cases in the right order: run it with Run folder. Cases without test data show as failed. The key is never stored in this file." },
    event: [ev("prerequest", lines(pre)), ev("test", lines(post))], variable: vars,
    item: [{ name: "1 Calls", item: calls }, { name: "2 Test cases (run in this order)", item: GROUPS.map(([g, n]) => ({ name: n, item: CASES.filter((c) => c.g === g).map((c) => ({ name: c.id + " " + c.n, request: Object.assign(reqOf(c.api, c.raw != null ? c.raw : rawOf(bodyOf(c.b || {}, {}, true)), c.key), { description: "Expected: " + c.exp }), event: [ev("test", testOf(c))] })) })) }] };
}
export function postEnv(env, o) {   // o: { base, key (practice only), capture, td }
  const td = o.td || {}, val = [["baseUrl", o.base || HOSTS[env] || ""], ["authKey", o.key || "", "secret"], ["captureUrl", o.capture || ""]].concat(TD.map((x) => [x[0], td[x[0]] || ""]));
  return { name: "Garantie " + (env === "practice" ? "Practice (BI tool)" : env === "qa" ? "QA" : "Production"), values: val.map((x) => ({ key: x[0], value: String(x[1]), type: x[2] || "default", enabled: true })), _postman_variable_scope: "environment" };
}
export { imeiOk };
