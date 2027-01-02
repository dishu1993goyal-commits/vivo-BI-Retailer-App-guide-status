// 🧼 Old IMEI APIs (SOAP) tester — vivo's ImeiService.asmx on in-transfer.vivo.xyz (SOAP 1.1, namespace http://tempuri.org/).
// HO admins pick an operation, a test IMEI and a partner login; the server fills the partner's saved password (never shown on a
// screen), posts the SOAP envelope and reads the answer with the OLD rules (not JSON):
//   validate / block APIs:  1 = success, 0 = failed (Message says why), -1 = wrong user ID / password
//   Flag (block):           0 = success, every other code = failed (-1 = wrong user ID / password) — vivo, 2 Jan 2027
//   unblock APIs:           0 = success, 1 or 2 = failed, -1 = wrong user ID / password
// Store: sapicfg {url}, sapipw {company: password} (write-only), sapiimei {rows, upd, by}, sapilog [last 300 calls]
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const str = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, n);
export const SAPI_URL = "https://in-transfer.vivo.xyz/Services/ImeiService.asmx";
const U = ["strUID", "strPwd"], NS = "http://tempuri.org/";
// res kinds: item = Status + Item{Input, Message, ModelName, SerialNumber1, SerialNumber2, DealerName}
//            flag = SerialNo, DateandTime, ResponseCode, Scheme, FinanceAmount (block: 1 = ok; with ok0: 0 = ok) · unflag = same (0 = ok)
//            flag2 = SerialNo, DateandTime, ResponseCode · smd = Status, Message, Data · act = Status, Message, ModelName, Imei1, Imei2, ActivationDate · text
export const SAPI_OPS = {
  GetIMEIInfo_NEW: { grp: "block", t: "Validate & block — EMI (new, with dealer, scheme, amount)", f: U.concat(["strIMEINo", "modelName", "stateCode", "dealercode", "scheme", "financeAmount"]), res: "item", doc: "GetImeiInfo_New API Document V4.0" },
  GetIMEIInfo: { grp: "block", t: "Validate & block — EMI (IMEI, model, state)", f: U.concat(["strIMEINo", "modelName", "stateCode"]), res: "item" },
  Flag: { grp: "block", t: "Flag (block) with scheme & finance amount", f: U.concat(["strIMEINo", "stateCode", "scheme", "financeAmount"]), res: "flag", ok0: 1 },
  Flag02: { grp: "block", t: "Flag02 (block) — exchange / upgrade with old phone", f: U.concat(["strIMEINo", "modelName", "oldPhoneBrand", "oldPhoneModel"]), res: "flag2" },
  Flag03: { grp: "block", t: "Flag03 (block) — IMEI only", f: U.concat(["strIMEINo"]), res: "flag" },
  Flag04: { grp: "block", t: "Flag04 (block) — IMEI, model, state, dealer", f: U.concat(["strIMEINo", "modelName", "stateCode", "dealerCode"]), res: "item" },
  GetIMEIInfo_Retailer: { grp: "block", t: "Validate — retailer upgrade (old phone brand / model)", f: ["userID", "password", "IMEINo", "modelName", "stateCode", "dealercode", "oldPhoneBrand", "oldPhoneModel"], res: "item" },
  GetIMEIActivation: { grp: "block", t: "Activation / plan (plan, plan value)", f: U.concat(["imei", "statecode", "dealercode", "plan", "planValue"]), res: "act" },
  GetIMEIInfoWithNoBlock: { grp: "check", t: "Check IMEI — no block", f: U.concat(["strIMEINo", "modelName", "stateCode"]), res: "item" },
  GetIMEIInfoWithNoBlock_NEW: { grp: "check", t: "Check IMEI — no block (with dealer)", f: U.concat(["strIMEINo", "modelName", "stateCode", "dealercode"]), res: "item" },
  GetIMEISoldStatus: { grp: "check", t: "Sold status", f: U.concat(["modelName", "strIMEINo"]), res: "smd" },
  GetIMEISoldDuration: { grp: "check", t: "Sold duration", f: U.concat(["modelName", "strIMEINo"]), res: "smd" },
  GetImeiInformation: { grp: "check", t: "IMEI information", f: U.concat(["stateCode", "dealerCode", "modelName", "imeiNO"]), res: "smd" },
  UpdateImeiInfo: { grp: "unblock", t: "Unblock (UpdateImeiInfo) — Status 2", f: U.concat(["strIMEINo", "transDateTime", "Status"]), res: "unflag", doc: "Unblocking API Document V1.0" },
  UnFlag04: { grp: "unblock", t: "UnFlag04 (unblock) — Status 2", f: U.concat(["strIMEINo", "transDateTime", "Status"]), res: "unflag" },
  UpdateImeiflag02: { grp: "unblock", t: "Unblock flag02 — Status 2", f: U.concat(["strIMEINo", "transDateTime", "Status"]), res: "unflag" },
  UpdateImeiflag03: { grp: "unblock", t: "Unblock flag03 — Status 2", f: U.concat(["strIMEINo", "transDateTime", "Status"]), res: "unflag" },
  Test: { grp: "other", t: "Test (echo, no password)", f: ["strUID", "stateCode", "strIMEINo", "modelName", "productid", "dealercode", "scheme", "financeAmount", "oldPhoneBrand", "oldPhoneModel", "plan", "planValue"], res: "text" }
};
export const SAPI_RES = { item: ["Status", "Input", "Message", "ModelName", "SerialNumber1", "SerialNumber2", "DealerName"], flag: ["SerialNo", "DateandTime", "ResponseCode", "Scheme", "FinanceAmount"], unflag: ["SerialNo", "DateandTime", "ResponseCode", "Scheme", "FinanceAmount"], flag2: ["SerialNo", "DateandTime", "ResponseCode"], smd: ["Status", "Message", "Data"], act: ["Status", "Message", "ModelName", "Imei1", "Imei2", "ActivationDate"], text: [] };
// from the GetImeiInfo_New API document V4.0 (error table)
export const SAPI_ERR = [
  ["1", "Success", "Success"], ["-1", "Invalid username or password", "Invalid username or password"],
  ["0", "Handset already sold or EMI done", "IMEI is already sold, activated, or consumed by other users / partners."],
  ["0", "Invalid Channel", "IMEI belongs to a different STATE as per the STATE CODE mapping."],
  ["0", "Model name & IMEI mismatch", "Model name and IMEI do not match."], ["0", "Model name is mandatory", "The MODEL NAME field is blank."],
  ["0", "State code is mandatory", "The STATE CODE field is blank."], ["0", "Dealer code is mandatory", "The DEALER CODE field is blank."],
  ["0", "IMEI number is incorrect", "Input IMEI is IMEI2 / incorrect / sample phone / product not activated for the affordability partner."],
  ["0", "Invalid Model Name", "The input MODEL NAME is incorrect."], ["0", "Invalid dealer code", "Dealer name mismatch / invalid dealer code."],
  ["0", "Offer Not Applicable", "Depends on the business condition, e.g. IMEI already used for an upgrade offer."], ["0", "Get Data Error", "Get Data Error"]
];
const xesc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const xun = (s) => String(s).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
export function envelope(op, vals) {
  return '<?xml version="1.0" encoding="utf-8"?>\n<soap:Envelope xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">\n  <soap:Body>\n    <' + op + ' xmlns="' + NS + '">\n' +
    SAPI_OPS[op].f.map((k) => "      <" + k + ">" + xesc(vals[k] == null ? "" : vals[k]) + "</" + k + ">").join("\n") + "\n    </" + op + ">\n  </soap:Body>\n</soap:Envelope>";
}
// leaf elements inside <OpResult> → { name: value }
export function readSoap(op, xml) {
  const x = String(xml || ""), out = {};
  const fault = /<(?:\w+:)?Fault\b[\s\S]*?<faultstring[^>]*>([\s\S]*?)<\/faultstring>/i.exec(x); if (fault) return { fault: xun(fault[1]).trim(), fields: out };
  const m = new RegExp("<" + op + "Result\\b[^>]*>([\\s\\S]*?)</" + op + "Result>", "i").exec(x) || new RegExp("<" + op + "Result\\b[^>]*/>", "i").exec(x);
  if (!m) return { fields: out, none: true };
  const inner = m[1] || "";
  if (!/<\w/.test(inner)) { out.Result = xun(inner).trim(); return { fields: out }; }
  const re = /<(\w+)(?:\s[^>]*)?>([^<]*)<\/\1>|<(\w+)(?:\s[^>]*)?\/>/g; let r;
  while ((r = re.exec(inner))) { if (r[1]) out[r[1]] = xun(r[2]).trim(); else if (r[3] && !(r[3] in out)) out[r[3]] = ""; }
  return { fields: out };
}
// the verdict with the OLD (SOAP) rules
export function verdict(op, R) {
  const o = SAPI_OPS[op], F = R.fields || {}, msg = F.Message || F.Result || "";
  if (R.fault) return { ok: false, kind: "fault", code: "fault", t: "SOAP fault", why: R.fault };
  if (R.none) return { ok: false, kind: "none", code: "", t: "No result in the answer", why: "The answer has no <" + op + "Result>." };
  const code = o.res === "flag" || o.res === "unflag" || o.res === "flag2" ? F.ResponseCode : F.Status;
  if (o.res === "text") return { ok: true, kind: "text", code: "", t: "Answered", why: msg };
  if (o.ok0) {   // the Flag API: ResponseCode 0 = the IMEI is blocked, any other code = it isn't
    const c = code == null ? "" : String(code).trim(); if (c === "0") return { ok: true, kind: "ok", code: "0", t: "Success — IMEI blocked", why: msg };
    return c === "-1" ? { ok: false, kind: "cred", code: c, t: "Wrong user ID or password", why: msg || "ResponseCode -1: the user ID or password is incorrect." } : { ok: false, kind: "fail", code: c, t: "Failed — IMEI not blocked", why: msg || (c ? "ResponseCode " + c : "No ResponseCode") + " (" + op + ": only 0 = success)", fix: "Flag sends no reason. Run GetIMEIInfoWithNoBlock_NEW for this IMEI: its message says why, for example that it is blocked already." };
  }
  if (String(code) === "-1") return { ok: false, kind: "cred", code: "-1", t: "Wrong user ID or password", why: msg || "Status -1: the user ID or password is incorrect." };
  if (o.res === "unflag") return String(code) === "0" ? { ok: true, kind: "ok", code: "0", t: "Unblocked", why: msg } : { ok: false, kind: "fail", code: String(code), t: "Unblock failed", why: msg || "ResponseCode " + code + " (unblock APIs: 0 = success, 1 / 2 = failed)" };
  if (String(code) === "1") return { ok: true, kind: "ok", code: "1", t: o.grp === "check" ? "OK" : "Success" + (o.grp === "block" ? " — IMEI blocked" : ""), why: msg };
  if (String(code) === "0") { const e = SAPI_ERR.find((x) => x[0] === "0" && msg && msg.toLowerCase().indexOf(x[1].toLowerCase()) >= 0); return { ok: false, kind: "fail", code: "0", t: "Failed", why: msg || "Status 0", fix: e ? e[2] : "" }; }
  return { ok: false, kind: "other", code: String(code == null ? "" : code), t: "Status " + (code == null ? "missing" : code), why: msg };
}
// calls that were kept with the earlier reading of Flag (1 = success) get the right result when they are shown
export const flagNow = (x) => { const o = x && SAPI_OPS[x.ep]; if (!o || !o.ok0 || x.sys === "new" || !/^-?\d+$/.test(String(x.code))) return x; const V = verdict(x.ep, { fields: { ResponseCode: String(x.code) } }); return V.ok === !!x.ok ? x : Object.assign({}, x, { ok: V.ok, st: V.t, msg: V.why }); };
const relast = (x) => { const l = x && x.last; if (!l || l.op !== "Flag" || l.rv >= 2 || !(l.ok || /^Failed — Status 0$/.test(l.msg || ""))) return x; return Object.assign({}, x, { last: Object.assign({}, l, l.ok ? { ok: false, msg: "Failed — IMEI not blocked — ResponseCode 1 (Flag: only 0 = success)" } : { ok: true, msg: "Success — IMEI blocked" }) }); };
const reread = (x) => { const o = x && SAPI_OPS[x.op]; if (!o || !o.ok0 || !/^-?\d+$/.test(String(x.code)) || !(x.status === 200 || x.status == null)) return x; const V = verdict(x.op, { fields: { ResponseCode: String(x.code) } }); return V.ok === !!x.ok ? x : Object.assign({}, x, { ok: V.ok, t: V.t, why: V.why }); };
const ICOL = { imei: 30, imei2: 30, model: 80, state: 20, dealer: 60, partner: 80, note: 200 };
const cleanRow = (x) => { const o = {}; Object.keys(ICOL).forEach((k) => { o[k] = str(x && x[k], ICOL[k]); }); o.imei = o.imei.replace(/[\s'"]/g, ""); o.imei2 = o.imei2.replace(/[\s'"]/g, ""); return o; };
const ckey = (s) => String(s == null ? "" : s).replace(/[\u0000-\u001f]/g, "").trim();

export async function soapApiAction(b, ctx) {
  const { store, t, app, rec, apiFetch = fetch } = ctx;
  if (app !== "admin") return json(403, { ok: false, error: "The old API tester is for HO admins only." });
  const by = rec.fullName || rec.username || "", a = b.action;
  const cfg = (await store.get("sapicfg")) || {}, url = cfg.url || SAPI_URL;
  const PW = (await store.get("sapipw")) || {}, logins = () => Object.keys(PW).sort((x, y) => x.toLowerCase().localeCompare(y.toLowerCase())).map((c) => ({ company: c, len: [...PW[c]].length }));
  if (a === "sapi-cfg") {
    if (b.url != null) { const u = str(b.url, 300); if (u && !/^https:\/\/[\w.-]+\/[\w./-]*\.asmx$/i.test(u)) return json(400, { ok: false, error: "The address must look like https://…/ImeiService.asmx" }); cfg.url = u; await store.set("sapicfg", cfg); }
    return json(200, { ok: true, url: cfg.url || SAPI_URL, def: SAPI_URL, ops: SAPI_OPS, res: SAPI_RES, errs: SAPI_ERR, logins: logins() });
  }
  if (a === "sapi-pw") {   // { creds: [{company, password}] } add / change (write-only), { del: company }
    if (b.del) delete PW[ckey(b.del)];
    let n = 0; for (const x of (Array.isArray(b.creds) ? b.creds : []).slice(0, 500)) { const c = ckey(x && x.company).slice(0, 120), p = ckey(x && x.password).slice(0, 200); if (c && p) { PW[c] = p; n++; } }
    await store.set("sapipw", PW); return json(200, { ok: true, saved: n, logins: logins() });
  }
  if (/^sapi-imei-/.test(a)) {
    const D = (await store.get("sapiimei")) || { rows: [] };
    if (a === "sapi-imei-list") return json(200, { ok: true, rows: D.rows.map(relast), upd: D.upd || 0, by: D.by || "" });
    if (a === "sapi-imei-save") {
      const inRows = (Array.isArray(b.rows) ? b.rows : []).slice(0, 20000).map(cleanRow).filter((x) => /^[A-Za-z0-9]{8,25}$/.test(x.imei));
      if (!inRows.length) return json(400, { ok: false, error: "No IMEIs / serial numbers found in the file." });
      const byI = new Map((b.replace ? [] : D.rows).map((x) => [x.imei, x])); let added = 0, updated = 0;
      for (const x of inRows) { const o = byI.get(x.imei); if (o) { Object.keys(x).forEach((k) => { if (x[k]) o[k] = x[k]; }); updated++; } else { byI.set(x.imei, Object.assign({ id: t.toString(36) + Math.random().toString(36).slice(2, 7) }, x)); added++; } }
      D.rows = [...byI.values()].slice(0, 20000); D.upd = t; D.by = by; await store.set("sapiimei", D);
      return json(200, { ok: true, n: D.rows.length, added, updated });
    }
    if (a === "sapi-imei-del") { const ids = new Set((b.ids || []).map(String)); D.rows = b.all ? [] : D.rows.filter((x) => !ids.has(x.id)); D.upd = t; await store.set("sapiimei", D); return json(200, { ok: true, n: D.rows.length }); }
    if (a === "sapi-imei-mark") { const r = D.rows.find((x) => x.imei === str(b.imei, 30)); if (r) { r.last = { op: str(b.op, 40), ok: !!b.ok, msg: str(b.msg, 160), at: t, rv: 2 }; await store.set("sapiimei", D); } return json(200, { ok: true }); }
    return json(400, { ok: false, error: "Unknown action" });
  }
  if (/^sapi-win/.test(a)) { const W = await import("./ubwin-core.mjs"); return W.winAction(b, store, "old", t, by); }
  if (a === "sapi-log") return json(200, { ok: true, rows: ((await store.get("sapilog")) || []).map(reread) });
  if (a === "sapi-log-clear") { await store.set("sapilog", []); return json(200, { ok: true }); }
  if (a === "sapi-call") {
    const op = SAPI_OPS[b.op] ? b.op : null; if (!op) return json(400, { ok: false, error: "Choose an API" });
    const o = SAPI_OPS[op], v = {}, inV = b.vals && typeof b.vals === "object" ? b.vals : {};
    o.f.forEach((k) => { v[k] = str(inV[k], 200); });
    const uidK = o.f.includes("userID") ? "userID" : "strUID", pwK = o.f.includes("password") ? "password" : o.f.includes("strPwd") ? "strPwd" : "";
    const company = str(b.company || v[uidK], 120); v[uidK] = company;
    if (pwK) {   // the partner's saved password is filled here, never typed on or sent to the screen
      if (b.pw === "typed") v[pwK] = str(inV[pwK], 200);
      else { const k = Object.keys(PW).find((c) => c.toLowerCase() === company.toLowerCase()); if (!k) return json(400, { ok: false, error: "No password saved for “" + company + "”. Add it in ⚙️ Logins (or import the company / password file)." }); v[pwK] = PW[k]; }
    }
    const imeiV = str(v.strIMEINo || v.IMEINo || v.imei || v.imeiNO, 30), UW = await import("./ubwin-core.mjs");
    if (o.grp === "unblock") {   // ⏳ unblock window: refused here, vivo is not called
      const no = await UW.winCheck(store, "old", "prod", imeiV, t);
      if (no) {
        const L0 = (await store.get("sapilog")) || []; L0.unshift({ at: t, by, op, imei: imeiV, company, ok: false, code: "window", t: no.t, why: str(no.why, 300), ms: 0, req: "(not sent — unblock window)", res: "", status: 0 }); await store.set("sapilog", L0.slice(0, 300));
        return json(200, { ok: true, verdict: { ok: false, kind: "window", code: "window", t: no.t, why: no.why }, fields: {}, status: 0, ms: 0, request: "(not sent to vivo — the unblock window has closed)", response: "", url });
      }
    }
    const body = envelope(op, v), masked = envelope(op, Object.assign({}, v, pwK ? { [pwK]: "••••••" } : {}));
    const t0 = Date.now(); let status = 0, text = "", err = "";
    try {
      const ac = new AbortController(), tm = setTimeout(() => ac.abort(), Math.min(20000, ctx.tmo || 20000));
      const r = await apiFetch(url, { method: "POST", headers: { "Content-Type": "text/xml; charset=utf-8", SOAPAction: '"' + NS + op + '"' }, body, signal: ac.signal });
      clearTimeout(tm); status = r.status; text = (await r.text()).slice(0, 200000);
    } catch (e) { err = e && e.name === "AbortError" ? "No answer from the API in " + Math.round(Math.min(20000, ctx.tmo || 20000) / 1000) + " seconds" : "Couldn't reach the API: " + (e && e.message || e); }
    const ms = Date.now() - t0, R = err ? { fields: {} } : readSoap(op, text), V = err ? { ok: false, kind: "net", code: "", t: "Not reached", why: err } : status >= 500 && !R.fault ? { ok: false, kind: "http", code: String(status), t: "HTTP " + status, why: text.slice(0, 300) } : verdict(op, R);
    if (V.ok && o.grp === "block" && o.res !== "act") await UW.winBlocked(store, "old", "prod", imeiV, company, op, t);
    if (V.ok && o.grp === "unblock") await UW.winReleased(store, "old", "prod", imeiV);
    if (!ctx.noims && imeiV) try { const I = await import("./ims-core.mjs"), R0 = I.oldRes(V); if (I.numOk(imeiV)) await I.noteTest(store, imeiV, { sys: "old", env: "prod", ep: op, ok: R0.ok, st: R0.st, code: R0.code, msg: R0.msg, co: company, by, at: t, ms, q: { m: v.modelName, d: v.dealercode || v.dealerCode, s: v.stateCode || v.statecode } }); if (I.numOk(imeiV)) await I.noteLast(store, [[imeiV, t]]); } catch (x) { }   // 🔎 the same result stands in the IMEI search engine
    const L = (await store.get("sapilog")) || [];
    L.unshift({ at: t, by, op, imei: str(v.strIMEINo || v.IMEINo || v.imei || v.imeiNO, 30), company, ok: V.ok, code: V.code, t: V.t, why: str(V.why, 300), ms, req: masked.slice(0, 6000), res: text.slice(0, 12000), status });
    await store.set("sapilog", L.slice(0, 300));
    return json(200, { ok: true, verdict: V, fields: R.fields, status, ms, request: masked, response: text, url });
  }
  return json(400, { ok: false, error: "Unknown action" });
}
