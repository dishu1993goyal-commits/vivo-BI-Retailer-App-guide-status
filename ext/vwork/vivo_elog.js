/* vivo BI · 📜 API logs from vWork (in-vwork.vivo.xyz → EMI Mgmt → EMI configuration → EMI log) — the new EMI Business APIs.
   Runs inside vWork. On the login page it fills the vWork login saved on this phone (if any); a captcha is always the person's.
   Then: EMI Mgmt → EMI configuration → EMI log → types the filters exactly like the person would (IMEI · Company name · API Name ·
   Request Time start–end) → reads EVERY page of the list (IMEI · Company name · API Name · Request Time · Request Parameters ·
   Response Parameters). It only reads: nothing is changed, saved or exported.
   window.__biElogRun(job), job = { id, mode: "elog", f: { imeis: [], company, api, from: "YYYY-MM-DD HH:mm:ss", to }, max }
   Returns JSON { s: login|run|you|done|err|stopped, msg, pct, heads, rows, total, trunc } */
(function () {
  /*@@LOGX*/
/* 📜 API log rows — one shared piece of code for the readers inside vWork / the IMEI Query System and for the BI tool (tools/pages/build.py puts it
   into vivo_elog.js, vivo_ilog.js and prodperm.html). one(): status + the error text EXACTLY as the portal's Response shows it. enc / dec: up to
   70 lakh rows packed small (columns + dictionaries, gzip), with the whole Request / Response kept for the failed rows first. */
var LOGX = (function LXF() {
  "use strict";
  var MK = ["errorMessage", "errorMsg", "errMsg", "errormessage", "ErrorMessage", "message", "Message", "msg", "Msg", "localizedMessage", "exceptionMessage", "detailMessage", "error_description", "faultstring", "reason", "Reason", "remark", "description", "error"], CK = ["errorCode", "errCode", "error_code", "ErrorCode", "subCode", "bizCode"];
  var WS = /\s/, WSG = /\s+/g; function clean(v) { var s = v == null ? "" : typeof v === "string" ? v : String(v); return WS.test(s) ? s.replace(WSG, " ").trim() : s; }   // ⚡ no space in it: nothing to change
  function junk(v) { return !v || /^(null|undefined|nil|none|true|false|\{\}|\[\]|-|0|200|ok|success(ful(ly)?)?|request success|operation success(ful)?|成功|操作成功|请求成功)[.!]?$/i.test(v); }
  function pj(v) { if (v == null) return null; if (typeof v === "object") return v; var t = String(v).trim(); if (!/^[\[{"]/.test(t)) return null; try { var o = JSON.parse(t); if (typeof o === "string" && /^\s*[\[{]/.test(o)) { try { o = JSON.parse(o); } catch (e) { } } return o && typeof o === "object" ? o : null; } catch (e) { return null; } }
  function deep(o, k, d) { if (!o || typeof o !== "object" || (d || 0) > 5) return undefined; if (k in o && o[k] != null && o[k] !== "") return o[k]; for (var x in o) { if (/stack|trace/i.test(x)) continue; var v = deep(o[x], k, (d || 0) + 1); if (v !== undefined) return v; } return undefined; }
  // ⚡ the same as deep(o, k) for every key of K, in ONE walk (the same order: a node's own key first, then its children; "stack"/"trace" skipped; 6 levels)
  var STK = /stack|trace/i, SKC = new Map(); function skip(x) { var v = SKC.get(x); if (v === undefined) { v = STK.test(x); if (SKC.size < 5000) SKC.set(x, v); } return v; }
  function deepAll(o, K, KS) { var F = Object.create(null), left = K.length; (function rec(o, d) { if (!o || typeof o !== "object" || d > 5) return; var x, v; for (x in o) if (KS.has(x) && !(x in F)) { v = o[x]; if (v != null && v !== "") { F[x] = v; left--; } } if (!left) return; for (x in o) { if (skip(x)) continue; rec(o[x], d + 1); if (!left) return; } })(o, 0); return F; }
  function un(s) { return String(s).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, "&"); }
  function unj(s) { try { return JSON.parse('"' + s.replace(/\\$/, "") + '"'); } catch (e) { return s; } }
  var JS0 = /^\s*[\[{]/, MKS = new Set(MK), ST2 = /stack|^trace/i, SK2 = new Map(); function skip2(x) { var v = SK2.get(x); if (v === undefined) { v = ST2.test(x); if (SK2.size < 5000) SK2.set(x, v); } return v; }
  // every message the response carries, word for word (top level first, repeated ones once)
  function msgs(t, o) {
    var out = [], add = function (v) { if (v && typeof v === "object") return; v = clean(v); if (!junk(v) && out.indexOf(v) < 0) out.push(v); };
    if (o) (function walk(x, d) {   // ⚡ plain loops, the same order as before
      if (!x || typeof x !== "object" || d > 6) return; var i, k, v, j; if (Array.isArray(x)) { for (i = 0; i < x.length && i < 5; i++) walk(x[i], d + 1); return; }
      var ks = Object.keys(x), hit = false; for (i = 0; i < ks.length && !hit; i++) hit = MKS.has(ks[i]); for (i = 0; hit && i < MK.length; i++) { k = MK[i]; if (k in x) { v = x[k]; if (typeof v === "string" && JS0.test(v)) { j = pj(v); if (j) { walk(j, d + 1); continue; } } add(v); } }
      for (i = 0; i < ks.length; i++) { k = ks[i]; if (skip2(k)) continue; v = x[k]; if (v && typeof v === "object") walk(v, d + 1); else if (typeof v === "string" && v.length > 20 && JS0.test(v) && !MKS.has(k)) { j = pj(v); if (j) walk(j, d + 1); } }
    })(o, 0);
    else {
      var s = String(t || ""), m, rx = /["']?(errorMessage|errorMsg|errMsg|message|msg|localizedMessage|exceptionMessage|detailMessage|reason|remark|description)["']?\s*[:=]\s*"((?:[^"\\]|\\.)*)/gi;
      while ((m = rx.exec(s))) add(unj(m[2]));
      rx = /<(?:\w+:)?(ErrorMessage|ErrMsg|Message|Msg|faultstring|Description|Reason|Remark)\b[^>]*>([^<]*)</gi; while ((m = rx.exec(s))) add(un(m[2]));
      if (!out.length) { m = s.match(/\b(ErrorMessage|ErrMsg|Message|Msg|Remark|Description|Reason)\s*[:=]\s*([^,;}\]\n]{2,400})/i); if (m) add(m[2]); }
    }
    return out;
  }
  var RXC = new Map(); function rx(src, fl) { var k = fl + src, r = RXC.get(k); if (!r) { r = new RegExp(src, fl); RXC.set(k, r); } return r; }   // ⚡ the same pattern is made once
  function soapNum(t, keys) { var m = String(t || "").match(rx('["\']?\\b(' + keys + ')\\b["\']?\\s*[:=>]\\s*["\']?(-?\\d+)', "i")); return m ? m[2] : null; }
  var DKS = ["code", "processStatus", "@type"].concat(CK, ["imei", "IMEI", "model", "modelName", "productName", "dealerCode", "retailerCode"]), DKSS = new Set(DKS);
  var UNB = /^(updateimeiinfo|unblockimei|unflag\w*|updateimeiflag\d*|releaseinstallment)$/i;
  // 🔒 vivo's rule for the old Flag API (it blocks an IMEI for an EMI partner): ResponseCode 0 = blocked, every other code = not blocked. Its answer, like the
  // release APIs' answers, holds SerialNo, DateandTime and ResponseCode but no message: then the code itself is the error text (one line per code, not one per IMEI)
  var FLG = /^flag$/i, NOMSG = /^(flag|flag0?[23]|updateimeiinfo|unblockimei|unflag\w*|updateimeiflag\d*)$/i;
  var REQ = { queryInstallment: ["companyName", "imei", "modelName", "dealerCode"], processInstallment: ["companyName", "imei", "modelName", "scheme", "financeAmount", "dealerCode"], releaseInstallment: ["companyName", "imei"], queryTradeIn: ["companyName", "imei"], processTradeIn: ["companyName", "imei", "oldPhoneBrand", "oldPhoneModel", "modelName", "dealerCode"], processTradeInRetail: ["companyName", "imei", "oldPhoneBrand", "oldPhoneModel", "modelName", "dealerCode"], processServiceProtection: ["companyName", "imei", "dealerCode"], processBuyback: ["companyName", "imei", "modelName"], studentAuthentication: ["imei", "isRocketIdAuthenticated", "companyName"], enterpriseDiscount: ["imei"] };
  function luhn(s) { var t = 0; for (var i = 0; i < s.length; i++) { var n = +s[s.length - 1 - i]; if (i % 2) { n *= 2; if (n > 9) n -= 9; } t += n; } return t % 10 === 0; }
  // one log row → { imei, partner, st: ok|fail|nores, code, ec, err (exact text), model, dealer, nt (request checks: "why¦fix"), q, a }
  function one(src, r) {
    var req = String(r.req == null ? "" : r.req), res = String(r.res == null ? "" : r.res).trim(), q0 = pj(req), q = (Array.isArray(q0) ? q0[0] : q0) || {}, a0 = pj(res), a = Array.isArray(a0) ? a0[0] : a0, api = String(r.api || "").trim();
    if (typeof q !== "object") q = {}; if (a && typeof a !== "object") a = null;
    var x = { imei: clean(r.imei), partner: clean(r.partner), st: "nores", code: "", ec: "", err: "", model: "", dealer: "", nt: "", q: q, a: a }, why = [], fix = [], side = "";
    var M = res ? msgs(res, a) : [];
    if (src === "old") {
      if (!x.imei) x.imei = clean(q.strIMEI || q.strIMEINo || q.imei || q.IMEI || q.strImei || ""); if (!x.partner || x.partner === "服务商") x.partner = clean(q.strUID || q.userID || q.companyName || x.partner);
      if (!x.imei || !x.partner) { var gx = function (k) { var m = req.match(rx("<" + k + "\\b[^>]*>([^<]*)<", "i")) || req.match(rx("\\b" + k + "\\s*[:=]\\s*\"?([^\",;&}]+)", "i")); return m ? clean(un(m[1])) : ""; }; x.imei = x.imei || gx("strIMEINo") || gx("strIMEI") || gx("IMEINo") || gx("imei"); x.partner = x.partner || gx("strUID") || gx("userID"); }
      var unb = UNB.test(api), flg = FLG.test(api), sn = soapNum(res, "Status|ResponseCode|ReturnCode|ResultCode|Result|Flag|State"), cn = soapNum(res, "code"); x.code = sn != null ? "Status " + sn : cn != null ? "code " + cn : "";
      if (!res) x.st = "nores"; else if (sn === "-1") x.st = "fail"; else if (sn != null) x.st = sn === (unb || flg ? "0" : "1") ? "ok" : "fail"; else if (flg && /ResponseCode/i.test(res)) x.st = "fail";
      else if (cn != null) x.st = cn === "200" || (cn === "0" && (/success|成功/i.test(res) || !M.length)) ? "ok" : "fail"; else x.st = /success|成功/i.test(res) ? "ok" : /fail|error|exception|失败|invalid|already/i.test(res) ? "fail" : "nores";
      x.model = clean(q.model || q.strModel || q.ModelName || q.modelName || "").slice(0, 60); x.dealer = clean(q.dealerCode || q.dealercode || q.strDealerCode || q.RetailerCode || "").slice(0, 40);
    } else {
      var DA = a ? deepAll(a, DKS, DKSS) : Object.create(null);   // ⚡ one walk of the response for every field below (was one walk per field)
      if (!x.imei) x.imei = clean(q.imei || q.IMEI || q.imei1 || (a && (DA.imei || DA.IMEI)) || "").replace(/\D/g, "") || x.imei;
      var code = a ? DA.code : undefined, ps = a ? DA.processStatus : undefined, typ = a ? clean(DA["@type"]) : "", bad = /exception|error|throwable/i.test(typ), ec = ""; if (a) CK.some(function (k) { var v = DA[k]; if (v != null && typeof v !== "object" && !junk(clean(v))) { ec = clean(v); return true; } return false; });
      if (!a && res) { var mc = res.match(/"(?:errorCode|errCode)"\s*:\s*"?([\w.-]+)/i); if (mc && !junk(mc[1])) ec = mc[1]; var m2 = res.match(/"code"\s*:\s*"?(-?\w+)/i); if (m2) code = m2[1]; var m3 = res.match(/"processStatus"\s*:\s*"?(true|false)/i); if (m3) ps = m3[1] === "true"; }
      if (ps === "true") ps = true; if (ps === "false") ps = false; x.ec = ec; x.code = code == null ? "" : clean(code);
      if (!res) x.st = "nores";
      else if (a || code != null || ps != null || ec) { var okC = code == null || /^(200|0|success|ok)$/i.test(String(code)); x.st = okC && ps !== false && !ec && !bad && (ps === true || !M.some(function (s) { return /error|fail|not\b|invalid|exception|unavailable|timed?\s*out|denied|mismatch|already|does not|cannot/i.test(s); })) ? "ok" : "fail"; }
      else x.st = /error|fail|exception|invalid|not\s|denied|false|unavailable|timeout|timed out/i.test(res) ? "fail" : /success|true|"?200"?/i.test(res) ? "ok" : "nores";
      if (x.st === "fail" && !M.length) { if (bad) M.push(typ.split(".").pop()); }
      if (REQ[api] && q0) {
        REQ[api].forEach(function (k) { if (!(k in q) || q[k] === "" || q[k] == null) { why.push(k + " missing / empty in the request"); fix.push("Add " + k); side = "partner"; } });
        if ("stateCode" in q) { why.push("stateCode is still sent (removed in the new APIs)"); fix.push("Remove stateCode"); }
        if ("financeAmount" in q && !(+String(q.financeAmount).replace(/,/g, "") > 0)) { why.push("financeAmount is not a positive number"); fix.push("financeAmount as a number, e.g. 15999"); side = "partner"; }
        if ("dealerCode" in q && /\s/.test(String(q.dealerCode))) { why.push("dealerCode has spaces"); fix.push("Trim dealerCode"); side = "partner"; }
        if ("erpCode" in q && api === "processServiceProtection") { why.push("erpCode is no longer accepted"); fix.push("Remove erpCode, send dealerCode"); }
      }
      x.model = clean(q.model || q.modelName || q.productName || q.productModel || (a && (DA.model || DA.modelName || DA.productName)) || "").slice(0, 60); x.dealer = clean(q.dealerCode || q.retailerCode || q.storeCode || (a && (DA.dealerCode || DA.retailerCode)) || "").slice(0, 40);
    }
    if (x.imei && !/^\d{15}$/.test(x.imei)) { why.push("IMEI is not 15 digits"); fix.push("Send the 15-digit IMEI 1"); side = "partner"; } else if (/^\d{15}$/.test(x.imei) && !luhn(x.imei)) { why.push("IMEI fails the check digit (typing mistake?)"); fix.push("Correct the IMEI"); side = "partner"; }
    x.nt = why.length ? why.join(" · ") + "¦" + fix.join(" · ") + "¦" + side : "";
    if (x.st === "fail") x.err = M.length ? M.join(" · ") : src === "old" && sn != null && NOMSG.test(api) ? "ResponseCode " + sn : x.ec || (res ? clean(res).slice(0, 600) : "") || x.code; else x.msg = M.join(" · ");
    return x;
  }
  // ---------- packed form ----------
  var B0 = 65536, T0 = 946684800;   // times as seconds since 2000-01-01, exactly as the portal shows them
  function secs(v) { var m = String(v == null ? "" : v).match(/(\d{4})\D(\d{1,2})\D(\d{1,2})(?:\D+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/); return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) / 1000 - T0 : 0; }
  function tstr(s) { if (!s) return ""; var d = new Date((s + T0) * 1000), p = function (n) { return n < 10 ? "0" + n : n; }; return d.getUTCFullYear() + "-" + p(d.getUTCMonth() + 1) + "-" + p(d.getUTCDate()) + " " + p(d.getUTCHours()) + ":" + p(d.getUTCMinutes()) + ":" + p(d.getUTCSeconds()); }
  // 🕒 every log time shown in India time (IST, UTC+5:30). An epoch number (13 digits ms / 10 digits s) or a time written with its zone (…Z, +00:00,
  // +0000, UTC, GMT) is a real moment → turned into IST. A plain date-time ("2026-12-30 17:22:38") has no zone: kept as written, moved by off minutes
  // when the read found (against the portal's own screen) that the service writes another zone. ist(v) gives "YYYY-MM-DD HH:MM:SS" (".mmm" kept), or v.
  var IST = 19800000, TZR = /^(\d{4})\D(\d{1,2})\D(\d{1,2})(?:[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:[.,](\d{1,9}))?)?\s*(Z|UTC|GMT)?\s*(?:([+-])(\d{1,2})(?::?(\d{2}))?)?(?:\s*\([^)]*\))?$/i;
  function tparts(v) {   // → { ms: wall clock as if UTC, z: zone offset in minutes or null (plain), f: had a time of day, frac: ".mmm" or "" } | null
    if (v == null || v === "") return null;
    if (typeof v === "number") return v > 1e11 && v < 1e14 ? { ms: v, z: 0, f: 1, frac: v % 1000 ? "." + ("00" + Math.floor(v % 1000)).slice(-3) : "" } : v > 1e9 && v < 1e11 ? { ms: Math.round(v * 1000), z: 0, f: 1, frac: "" } : null;
    var s = String(v).trim(), m;
    if (/^\d{12,13}$/.test(s)) return tparts(+s); if (/^1\d{9}(\.\d+)?$/.test(s)) return tparts(+s); if ((m = s.match(/^\/Date\((\d{12,13})/))) return tparts(+m[1]);
    m = s.match(TZR); if (!m) { if (/[a-z]{3}\w*\s+\d{1,2},?\s+\d{4}\s+\d{1,2}:\d{2}/i.test(s) && /GMT|UTC|[+-]\d{4}/i.test(s)) { var q = Date.parse(s.replace(/\s*\([^)]*\)\s*$/, "")); if (!isNaN(q)) return { ms: q, z: 0, f: 1, frac: "" }; } return null; }
    var fr = m[7] ? (m[7] + "00").slice(0, 3) : "", w = Date.UTC(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0), +(fr || 0));
    if (isNaN(w) || +m[2] < 1 || +m[2] > 12 || +m[3] < 1 || +m[3] > 31) return null;
    var z = m[9] ? (m[9] === "-" ? -1 : 1) * (+m[10] * 60 + +(m[11] || 0)) : m[8] ? 0 : null; if (z != null && Math.abs(z) > 14 * 60) return null;
    return { ms: z == null ? w : w - z * 60000, z: z, f: m[4] != null, frac: fr && +fr ? "." + fr : "" };
  }
  function fmtI(ms, frac, f) { var d = new Date(ms), p = function (n) { return n < 10 ? "0" + n : n; }, o = d.getUTCFullYear() + "-" + p(d.getUTCMonth() + 1) + "-" + p(d.getUTCDate()); return f ? o + " " + p(d.getUTCHours()) + ":" + p(d.getUTCMinutes()) + ":" + p(d.getUTCSeconds()) + (frac || "") : o; }
  function ist(v, off) { var P = tparts(v); if (!P) return v == null ? "" : typeof v === "string" ? v : String(v); return P.z == null ? fmtI(P.ms + (P.f ? (off || 0) * 60000 : 0), P.frac, P.f) : fmtI(P.ms + IST, P.frac, 1); }
  function plain(v) { var P = tparts(v); return !!P && P.z == null; }   // a date-time with no zone (the only kind a read's own offset applies to)
  // how many minutes plain times must move to match what the portal's screen shows: pairs = [[screen text, value from the service], …]; 0 when unsure
  function zoff(pairs) {
    var cnt = {}, n = 0; (pairs || []).forEach(function (p) { if (!plain(p[1])) return; var a = tparts(p[0]), b = tparts(p[1]); if (!a || !b || !a.f || !b.f || a.z != null) return; var o = Math.round((a.ms - b.ms) / 60000); if (Math.abs(o) > 14 * 60 || o % 15) return; cnt[o] = (cnt[o] || 0) + 1; n++; });
    var k = Object.keys(cnt).sort(function (x, y) { return cnt[y] - cnt[x] || Math.abs(x) - Math.abs(y); })[0]; return k != null && cnt[k] >= 2 && cnt[k] >= n * 0.6 ? +k : 0;
  }
  function can() { return typeof CompressionStream === "function" && typeof DecompressionStream === "function"; }
  function gz(d) { return new Response(new Blob([d]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer().then(function (b) { return new Uint8Array(b); }); }
  function gun(u) { return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(); }
  function b64(u) { var o = []; for (var i = 0; i < u.length; i += 49152) o.push(btoa(String.fromCharCode.apply(null, u.subarray(i, i + 49152)))); return o.join(""); }
  function b64p(u) { var o = []; for (var i = 0; i < u.length; i += 1050000) o.push(b64(u.subarray(i, i + 1050000))); return o.length ? o : [""]; }
  function ub64(s) { var n = s.length, pad = s[n - 1] === "=" ? (s[n - 2] === "=" ? 2 : 1) : 0, u = new Uint8Array(n / 4 * 3 - pad), k = 0; for (var i = 0; i < n; i += 65536) { var b = atob(s.slice(i, i + 65536)); for (var j = 0; j < b.length; j++) u[k++] = b.charCodeAt(j); } return u; }
  var COL = [["im", Float64Array], ["t", Uint32Array], ["st", Uint8Array], ["du", Uint16Array], ["p", Uint16Array], ["a", Uint8Array], ["e", Uint32Array], ["c", Uint16Array], ["k", Uint16Array], ["m", Uint16Array], ["d", Uint32Array], ["nt", Uint16Array]], DIC = ["p", "a", "e", "c", "k", "m", "d", "nt"], CAPD = { p: 65000, a: 250, e: 400000, c: 65000, k: 65000, m: 65000, d: 900000, nt: 65000 };
  function Enc(src, opt) {
    opt = opt || {}; var S = this, D = {}, N = {}, CH = [], cur = null, xi = {}, dF = 0, dO = 0, sz = 0, buf = [], det = [], q = Promise.resolve(), MF = opt.fail || 60000, MO = opt.ok || 10000, MB = opt.max || 160000000;
    DIC.forEach(function (k) { D[k] = new Map([["", 0]]); N[k] = [""]; }); S.n = 0; S.ok = 0; S.fail = 0;
    var dx = function (k, v) { v = v || ""; var i = D[k].get(v); if (i != null) return i; if (N[k].length >= CAPD[k]) { v = "(other)"; i = D[k].get(v); if (i != null) return i; } i = N[k].length; N[k].push(v); D[k].set(v, i); return i; };
    var flush = function () { if (!buf.length) return; var b = buf; buf = []; q = q.then(function () { return gz(JSON.stringify(b)); }).then(function (u) { det.push({ ix: b.map(function (z) { return z[0]; }), s: b64p(u) }); }); };
    S.q = 0; var wait = new Set();   // q = rows taken in (some may still be in a worker); wait = batches still in the workers
    S.feed = function (L) {   // ⚡ many rows at once: one() runs in the background workers (several processor cores), the columns are filled here
      if (!L.length) return; S.q += L.length; var P = L.length >= 200 ? pool() : null; if (!P || P.load() > 150000) { for (var i = 0; i < L.length; i++) S.add(L[i]); return; }   // the workers are busy enough: this batch is worked out here (keeps the memory small)
      var A = new Array(L.length); for (var j = 0; j < L.length; j++) { var r = L[j]; A[j] = [r.imei, r.partner, r.api, r.req, r.res, r.time]; }
      var w = P.run(src, A, L.length).then(function (X) { for (var i = 0; i < L.length; i++) addY(L[i], X[i]); }, function () { for (var i = 0; i < L.length; i++) S.add(L[i]); });   // no worker: the same work here
      wait.add(w); w.then(function () { wait.delete(w); });
    };
    var addY = function (r, y) {   // y = [imei, st, partner, error/message, code, errorCode, model, dealer, notes, time (s), API, IMEI number, IMEI kept as text]
      var i = S.n % B0; if (!i) { cur = {}; COL.forEach(function (c) { cur[c[0]] = new c[1](B0); }); CH.push(cur); }
      var n = S.n++, st = y[1], f = st === "fail"; if (y[12]) xi[n] = y[0];
      cur.im[i] = y[11]; cur.t[i] = y[9]; cur.st[i] = st === "ok" ? 0 : f ? 1 : 2; cur.du[i] = r.dur == null || isNaN(r.dur) ? 65535 : Math.min(65534, Math.round(r.dur * 100)); if (st === "ok") S.ok++; else if (f) S.fail++;
      cur.p[i] = dx("p", y[2]); cur.a[i] = dx("a", y[10]); cur.e[i] = dx("e", y[3]); cur.c[i] = dx("c", y[4]); cur.k[i] = dx("k", y[5]); cur.m[i] = dx("m", y[6]); cur.d[i] = dx("d", y[7]); cur.nt[i] = dx("nt", y[8]);
      if (sz < MB && (st === "ok" ? dO < MO : dF < MF)) { var a = String(r.req || "").slice(0, 12000), b = String(r.res || "").slice(0, 20000); sz += a.length + b.length; if (st === "ok") dO++; else dF++; buf.push([n, a, b]); if (buf.length >= 1000) flush(); }
    };
    S.add = function (r, x0) {   // r = { imei, partner, api, time, req, res, dur }; x0 = one()'s answer already worked out (by a worker)
      if (S.q < S.n + 1) S.q = S.n + 1;
      var i = S.n % B0; if (!i) { cur = {}; COL.forEach(function (c) { cur[c[0]] = new c[1](B0); }); CH.push(cur); }
      var x = x0 || one(src, r), n = S.n++, im = /^\d{1,15}$/.test(x.imei) ? +x.imei : 0; if (!im || String(im) !== x.imei) xi[n] = x.imei;
      cur.im[i] = im; cur.t[i] = secs(r.time); cur.st[i] = x.st === "ok" ? 0 : x.st === "fail" ? 1 : 2; cur.du[i] = r.dur == null || isNaN(r.dur) ? 65535 : Math.min(65534, Math.round(r.dur * 100)); if (x.st === "ok") S.ok++; else if (x.st === "fail") S.fail++;
      cur.p[i] = dx("p", x.partner); cur.a[i] = dx("a", clean(r.api)); cur.e[i] = dx("e", x.st === "fail" ? x.err : x.msg || ""); cur.c[i] = dx("c", x.code); cur.k[i] = dx("k", x.ec); cur.m[i] = dx("m", x.model); cur.d[i] = dx("d", x.dealer); cur.nt[i] = dx("nt", x.nt);
      if (sz < MB && (x.st === "ok" ? dO < MO : dF < MF)) { var a = String(r.req || "").slice(0, 12000), b = String(r.res || "").slice(0, 20000); sz += a.length + b.length; if (x.st === "ok") dO++; else dF++; buf.push([n, a, b]); if (buf.length >= 1000) flush(); }
    };
    S.done = function () {   // the columns go into gzip piece by piece (no second copy of 70 lakh rows), each piece freed once it is in
      var all = function () { return wait.size ? Promise.all(Array.from(wait)).then(all) : Promise.resolve(); };   // every batch still in a worker first
      return all().then(function () { flush(); return q; }).then(function () {
        var n = S.n, L = []; COL.forEach(function (c) { var left = n; CH.forEach(function (h) { var k = Math.min(B0, left); if (k > 0) { L.push([h, c[0], k * c[1].BYTES_PER_ELEMENT]); left -= k; } }); }); CH = [];
        var j = 0, rs = new ReadableStream({ pull: function (ct) { if (j >= L.length) return ct.close(); var x = L[j]; L[j++] = null; var a = x[0][x[1]]; x[0][x[1]] = null; ct.enqueue(new Uint8Array(a.buffer, 0, x[2])); } });
        return new Response(rs.pipeThrough(new CompressionStream("gzip"))).arrayBuffer().then(function (b) { return new Uint8Array(b); });
      }).then(function (u) { var s1 = b64p(u); u = null; return gz(JSON.stringify({ N: N, xi: xi })).then(function (v) { return [s1, b64p(v)]; }); }).then(function (L) {
        var blk = [], part = function (P) { return P.map(function (s) { blk.push(s); return blk.length - 1; }); };
        var h = { v: 1, src: src, n: S.n, ok: S.ok, fail: S.fail, cols: part(L[0]), dict: part(L[1]), det: det.map(function (d) { return { b: part(d.s), lo: d.ix[0], hi: d.ix[d.ix.length - 1], n: d.ix.length }; }), nf: dF, no: dO }; h.blk = blk; return h;
      });
    };
  }
  // ⚡ worker pool: one() for big batches on the other processor cores (this same code inside each worker). Where the page doesn't allow workers
  // (its security rules, an old phone) or one stops answering, the rows are worked out here as before — never lost, never counted twice.
  var PL = null;
  function pool() {
    if (PL !== null) return PL || null; PL = false;
    try {
      if (typeof Worker !== "function" || typeof Blob !== "function" || typeof URL === "undefined" || !URL.createObjectURL || typeof navigator === "undefined") return null;
      var nc = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)), code = "var LOGX=(" + LXF.toString() + ")();onmessage=function(e){var d=e.data,L=d.L,o=new Array(L.length);for(var i=0;i<L.length;i++){var r=L[i],x=LOGX.one(d.s,{imei:r[0],partner:r[1],api:r[2],req:r[3],res:r[4]}),im=/^\\d{1,15}$/.test(x.imei)?+x.imei:0;o[i]=[x.imei,x.st,x.partner,x.st==='fail'?x.err:x.msg||'',x.code,x.ec,x.model,x.dealer,x.nt,LOGX.secs(r[5]),LOGX.clean(r[2]),im,!im||String(im)!==x.imei?1:0];}postMessage({id:d.id,o:o});};";
      var u = URL.createObjectURL(new Blob([code], { type: "text/javascript" })), WK = [], wt = new Map(), id = 0, rr = 0, dead = false, rows = 0, last = 0, dog = 0, quiet = 0, ans = false;
      var kill = function () { if (dead) return; dead = true; clearInterval(dog); WK.forEach(function (w) { try { w.terminate(); } catch (e) { } }); try { URL.revokeObjectURL(u); } catch (e) { } var C = Array.from(wt.values()); wt.clear(); rows = 0; C.forEach(function (c) { c[1]("pool"); }); };
      dog = setInterval(function () {   // a worker that stops answering for 30 s: the rest is worked out here · 30 s with nothing to do: the workers are closed (made again when needed)
        if (wt.size && Date.now() - last > (ans ? 30000 : 8000)) { kill(); PL = false; } else if (!wt.size && ++quiet >= 6) { kill(); PL = null; } else if (wt.size) quiet = 0;
      }, 5000);
      for (var i = 0; i < nc; i++) { var w = new Worker(u); w.onmessage = function (e) { last = Date.now(); ans = true; var c = wt.get(e.data.id); if (!c) return; wt.delete(e.data.id); rows -= c[2]; c[0](e.data.o); }; w.onerror = function (e) { try { e.preventDefault(); } catch (x) { } kill(); PL = false; }; WK.push(w); }
      PL = { load: function () { return rows; }, run: function (s, L, n) { if (dead) return Promise.reject("pool"); return new Promise(function (res, rej) { var k = ++id; if (!wt.size) last = Date.now(); wt.set(k, [res, rej, n]); rows += n; try { WK[rr++ % WK.length].postMessage({ id: k, s: s, L: L }); } catch (e) { kill(); PL = false; } }); } };
      return PL;
    } catch (e) { PL = false; return null; }
  }
  // packed → fast access: X.n, X.t[i] …, X.str(k, i), X.imei(i), X.time(i), X.det(i) → Promise([request, response]) (null when it wasn't kept)
  function unz(L, put) {   // blocks (each 1,400,000 characters = whole bytes) → gunzip, handed out piece by piece
    var ds = new DecompressionStream("gzip"), w = ds.writable.getWriter(), rd = ds.readable.getReader(), k = 0;
    var feed = function () { if (k >= L.length) return w.close(); var s = L[k++]; return (s ? w.write(ub64(s)) : Promise.resolve()).then(feed); };
    var take = function () { return rd.read().then(function (x) { if (x.done) return; put(x.value); return take(); }); };
    return Promise.all([feed(), take()]);
  }
  // a read that was packed with the earlier reading of the Flag API (1 = success): its result is taken from the kept code again. Newer reads stay as they are
  function flagFix(X, cx) {
    var N = X.N, n = X.n, fl = N.a.map(function (a) { return FLG.test(a) ? 1 : NOMSG.test(a) ? 2 : 0; }), i, k, e, c, ch = 0, E = {}, ok = 0, fail = 0; if (!fl.some(Boolean)) return;
    var K = N.c.map(function (s) { var m = /^Status (-?\d+)$/.exec(s); return m ? m[1] : null; }), at = function (v) { if (E[v] == null) { var t = "ResponseCode " + v, j = N.e.indexOf(t); if (j < 0) { j = N.e.length; N.e.push(t); } E[v] = j; } return E[v]; };
    for (i = 0; i < n; i++) {
      if (fl[X.a[i]] && (k = K[X.c[i]]) != null) { c = fl[X.a[i]] > 1 ? X.st[i] : k === "0" ? 0 : 1; e = X.e[i]; if (c !== X.st[i] || (c === 1 ? /^\s*[\[{<]/.test(N.e[e]) && /ResponseCode/i.test(N.e[e]) : e && /SerialNo|ResponseCode/i.test(N.e[e]))) { X.st[i] = c; X.e[i] = c === 1 ? at(k) : 0; ch++; } }
      if (X.st[i] === 0) ok++; else if (X.st[i] === 1) fail++;
    }
    if (ch) { if (N.e.length > 3000) { var U = new Uint8Array(N.e.length); for (i = 0; i < n; i++) U[X.e[i]] = 1; for (i = 1; i < U.length; i++) if (!U[i]) N.e[i] = ""; } cx.ok = ok; cx.fail = fail; cx.fixed = ch; }   // the answers that stood there as error texts are let go
  }
  function dec(cx) {
    var pick = function (ix) { return ix.map(function (i) { return cx.blk[i]; }); }, n = cx.n, X = { n: n, cx: cx, DC: {} }, col = 0, off = 0, V = COL.map(function (c) { var a = new c[1](n); X[c[0]] = a; return new Uint8Array(a.buffer); });
    return unz(pick(cx.cols), function (u) { var p = 0; while (p < u.length && col < V.length) { var d = V[col], m = Math.min(u.length - p, d.length - off); d.set(u.subarray(p, p + m), off); p += m; off += m; if (off >= d.length) { col++; off = 0; } } }).then(function () {
      var D2 = []; return unz(pick(cx.dict), function (u) { D2.push(u); }).then(function () { return new Blob(D2).text(); });
    }).then(function (t2) {
      var J = JSON.parse(t2); X.N = J.N; X.xi = J.xi || {}; if (cx.src === "old") flagFix(X, cx);
      X.str = function (k, i) { return J.N[k][X[k][i]] || ""; }; X.imei = function (i) { return X.im[i] && !(i in X.xi) ? String(X.im[i]) : X.xi[i] || ""; }; X.time = function (i) { return tstr(X.t[i]); };
      var T = X.t, tm = 0, i; for (i = 0; i < n; i++) if (T[i] > tm) tm = T[i];
      var KY = new Float64Array(n); for (i = 0; i < n; i++) KY[i] = (tm - T[i]) * 8388608 + i; KY.sort(); X.ord = new Uint32Array(n); for (i = 0; i < n; i++) X.ord[i] = KY[i] % 8388608; KY = null;   // newest first (up to 83 lakh rows)
      X.D = new Map();
      X.block = function (d) { if (d.p) return d.p; var P = []; return d.p = unz(pick(d.b), function (u) { P.push(u); }).then(function () { return new Blob(P).text(); }).then(function (t) { JSON.parse(t).forEach(function (z) { X.D.set(z[0], [z[1], z[2]]); }); return true; }); };
      X.det = function (i) { if (X.D.has(i)) return Promise.resolve(X.D.get(i)); var L = cx.det.filter(function (d) { return i >= d.lo && i <= d.hi; }), k = 0, next = function () { if (X.D.has(i)) return X.D.get(i); if (k >= L.length) return null; return X.block(L[k++]).then(next); }; return Promise.resolve(next()); };
      X.dets = function (n) { return (cx.det || []).slice(0, n).reduce(function (p, d) { return p.then(function () { return X.block(d); }); }, Promise.resolve()); };
      return X;
    });
  }
  return { src: function () { return "(" + LXF.toString() + ")()"; }, pool: function () { return !!pool(); }, clean: clean, one: one, msgs: msgs, Enc: Enc, dec: dec, can: can, secs: secs, tstr: tstr, ist: ist, plain: plain, zoff: zoff, tparts: tparts, pj: pj, REQ: REQ, luhn: luhn };
})();
  /*@@LOGXEND*/
  var W = window, D0 = document, KEY = "__bielog";
  function docs() { var out = [D0]; for (var i = 0; i < out.length && i < 20; i++) { [].forEach.call(out[i].querySelectorAll("iframe,frame"), function (f) { try { var d = f.contentDocument; if (d && d.body && out.indexOf(d) < 0) out.push(d); } catch (x) { } }); } return out; }
  function qa(sel) { var a = []; docs().forEach(function (d) { try { a.push.apply(a, d.querySelectorAll(sel)); } catch (x) { } }); return a; }
  function vis(e) { try { var r = e.getBoundingClientRect(); if (!(r.width > 1 && r.height > 1)) return false; var s = (e.ownerDocument.defaultView || W).getComputedStyle(e); return s.visibility !== "hidden" && s.display !== "none" && +s.opacity !== 0; } catch (x) { return false; } }
  function txt(e) { return String((e && (e.innerText != null ? e.innerText : e.textContent)) || "").replace(/\s+/g, " ").trim(); }
  function tap(e) { try { e.scrollIntoView({ block: "center" }); } catch (x) { } ["pointerdown", "mousedown", "pointerup", "mouseup"].forEach(function (t) { try { e.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: e.ownerDocument.defaultView })); } catch (x) { } }); try { e.click(); } catch (x) { } }
  function setInput(el, v) { var w = el.ownerDocument.defaultView || W, P = el.tagName === "TEXTAREA" ? w.HTMLTextAreaElement.prototype : w.HTMLInputElement.prototype; try { el.focus(); } catch (x) { } try { Object.getOwnPropertyDescriptor(P, "value").set.call(el, v); } catch (x) { el.value = v; } el.dispatchEvent(new w.Event("input", { bubbles: true })); el.dispatchEvent(new w.Event("change", { bubbles: true })); }
  function enter(el) { var w = el.ownerDocument.defaultView || W; ["keydown", "keypress", "keyup"].forEach(function (t) { try { el.dispatchEvent(new w.KeyboardEvent(t, { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true })); } catch (x) { } }); }
  function leaf(re, max) { var a = [].filter.call(qa("a,span,div,li,button,p,label"), function (e) { var t = txt(e); return t.length <= (max || 40) && re.test(t) && vis(e); }); return a.filter(function (e) { return !a.some(function (o) { return o !== e && e.contains(o); }); }); }
  function load() { try { return JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch (e) { return null; } }
  function save(S) { try { sessionStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }
  function out(o) { return JSON.stringify(o); }
  function busy() { return [].some.call(qa(".el-loading-mask,.ant-spin-spinning,.vxe-loading.is--visible,.ant-spin-container.ant-spin-blur"), vis); }
  var CAP = 4500000, ROWMAX = 1e9, FULLMAX = 50000, BIGOK = false, EO = {};   // normal: ~4.5 MB. Big reads (new app / helper): up to 70 lakh rows — over 50,000 they come back packed (LOGX)
  // 📦 big reads: the app pulls the rows in parts (each ~2 MB), so any number of rows comes back safely
  function bigOn(job) { return !!(job && job.big); }
  function outDone(M, job) {
    if (job && job.parts && M && M.cx) {   // packed rows: one block per part
      var Q0 = W.__biLogParts; if (!Q0 || Q0.id !== M.id) W.__biLogParts = { id: M.id, L: M.cx.blk.map(function (b) { return [b]; }) };
      var h0 = {}; for (var k0 in M) if (k0 !== "cx") h0[k0] = M[k0]; h0.cx = {}; for (var k1 in M.cx) if (k1 !== "blk") h0.cx[k1] = M.cx[k1]; h0.parts = M.cx.blk.length; return out(h0);
    }
    if (!(job && job.parts) || !M || !M.rows || M.rows.length < 1500) return out(M);
    var P = W.__biLogParts, cur = [], sz = 0;
    if (!P || P.id !== M.id) { P = W.__biLogParts = { id: M.id, L: [] }; M.rows.forEach(function (r) { var j = JSON.stringify(r); if (sz + j.length > 2000000 && cur.length) { P.L.push(cur); cur = []; sz = 0; } cur.push(r); sz += j.length + 1; }); if (cur.length) P.L.push(cur); }
    var h = {}; for (var k in M) if (k !== "rows") h[k] = M[k]; h.rows = []; h.n = M.rows.length; h.parts = P.L.length; return out(h);
  }
  W.__biLogPart = function (i) { var P = W.__biLogParts; return P && P.L[i] ? JSON.stringify(P.L[i]) : ""; };


  function loginPage(job) {
    var pw = [].filter.call(qa("input[type=password]"), vis)[0]; if (!pw) return null;
    var d = pw.ownerDocument, ins = [].filter.call(d.querySelectorAll("input"), function (i) { return vis(i) && /^(text|email|tel|number|)$/i.test(i.type || "") && !i.readOnly && !i.disabled; });
    var cap = ins.filter(function (i) { return /captcha|verif|code|验证码/i.test((i.placeholder || "") + " " + (i.name || "") + " " + (i.id || "")); })[0] || null;
    var us = ins.filter(function (i) { return i !== cap && (i.compareDocumentPosition(pw) & 4); }); us = us[us.length - 1] || ins.filter(function (i) { return i !== cap; })[0] || null;
    var f = job && job.fill;
    if (f && f.p && !pw.value) { if (us && f.u && !us.value) setInput(us, f.u); setInput(pw, f.p); }
    if (f && f.p && !cap && pw.value && !W.__biAutoLogin) { W.__biAutoLogin = 1; setTimeout(function () { var b = [].filter.call(d.querySelectorAll("button,input[type=submit],[role=button],a"), function (x) { return vis(x) && /^(log ?in|sign ?in|login|登录|submit)$/i.test((x.innerText || x.value || "").trim()); })[0]; if (b) tap(b); }, 600); }
    return { s: "login", u: us ? us.value : "", p: pw.value, cap: !!cap };
  }
  // ---------- the EMI log list ----------
  function headCells() { return [].filter.call(qa("th,.vxe-header--column,.el-table__header th,.ant-table-thead th"), function (e) { return vis(e) && txt(e).length < 40; }); }
  function head(re) { return headCells().filter(function (e) { return re.test(txt(e).replace(/\s*[▲▼↑↓⇅]\s*$/, "")); })[0] || null; }
  function onLog() { return !!(head(/^api\s*name/i) && (head(/^request\s*time/i) || head(/^request\s*param/i))); }
  function under(th, sel, maxD) {   // the filter box under a column heading (vWork puts a filter row below the headings)
    if (!th) return null; var r = th.getBoundingClientRect(), mid = r.left + r.width / 2, best = null, bd = 1e9;
    [].forEach.call(qa(sel), function (e) { if (!vis(e)) return; var q = e.getBoundingClientRect(); if (q.top < r.top - 4 || q.top - r.bottom > (maxD || 90)) return; var d = Math.abs(q.left + q.width / 2 - mid); if (d < bd && d < Math.max(160, r.width)) { bd = d; best = e; } });
    return best;
  }
  function tableEl() { var t = [].filter.call(qa(".vxe-table,.el-table,.ant-table"), function (x) { return vis(x) && /api\s*name/i.test(txt(x.querySelector("thead,.vxe-table--header-wrapper,.el-table__header-wrapper") || x).slice(0, 2000)); })[0]; return t || null; }
  function full(c) { var x = c.querySelector(".vxe-cell,.cell,.ant-table-cell-content,.ant-typography") || c, t = x.getAttribute && (x.getAttribute("title") || c.getAttribute("title")) || ""; var a = String(x.textContent || "").replace(/\s+/g, " ").trim(); return t.length > a.length ? t : a; }
  function readTable(t) {
    // header row = the one whose cells read like column titles (vWork puts a filter row inside the header too)
    var hrs = [].slice.call(t.querySelectorAll(".vxe-table--header-wrapper tr, .el-table__header-wrapper tr, thead tr")), hd = null, best = -1;
    hrs.forEach(function (tr) { var n = [].filter.call(tr.querySelectorAll("th"), function (c) { return /imei|company|api\s*name|request|response|time|param/i.test(txt(c)); }).length; if (n > best) { best = n; hd = tr; } });
    var heads = hd ? [].map.call(hd.querySelectorAll("th"), function (c) { var x = (c.querySelector(".vxe-cell--title, .cell, .ant-table-column-title, .vxe-cell--label") || c); return txt(x).split(/\n/)[0].replace(/\s*[▲▼↑↓⇅]\s*$/, "").trim(); }) : [];
    var trs = [].slice.call(t.querySelectorAll(".vxe-table--main-wrapper .vxe-table--body-wrapper tbody > tr, .el-table__body-wrapper tbody > tr, .ant-table-tbody > tr"));
    if (!trs.length) trs = [].slice.call(t.querySelectorAll(".vxe-table--body-wrapper tbody > tr, tbody > tr"));
    trs = trs.filter(function (r) { return !/measure-row|placeholder/.test(r.className); });
    var rows = trs.map(function (tr) { return [].map.call(tr.querySelectorAll("td"), full); }).filter(function (r) { return r.some(function (c) { return c; }); });
    return { heads: heads, rows: rows };
  }
  function scroller(t) {   // the table's own scrolling body (vxe / Element / Ant), else none
    var c = [].filter.call(t.querySelectorAll(".vxe-table--main-wrapper .vxe-table--body-wrapper, .vxe-table--body-wrapper, .vxe-table--body-inner-wrapper, .el-table__body-wrapper .el-scrollbar__wrap, .el-table__body-wrapper, .ant-table-body, .el-scrollbar__wrap, [class*=body-wrapper]"), function (e) { return e.scrollHeight > e.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(e).overflowY); });
    return c[0] || null;
  }
  function pager() { return [].filter.call(qa(".el-pagination,.ant-pagination,.vxe-pager,[class*=pagination]"), vis)[0] || null; }
  function nextBtn() { var p = pager(); if (!p) return null; var b = p.querySelector(".btn-next,.ant-pagination-next,.vxe-pager--next-btn"); if (!b) b = [].filter.call(p.querySelectorAll("button,li,a"), function (x) { return /next/i.test((x.getAttribute("aria-label") || x.title || "") + " " + x.className); })[0]; if (!b || b.disabled || b.getAttribute("aria-disabled") === "true" || /disabled/.test(b.className) || !vis(b)) return null; return b; }
  function totalNum() { var m = qa("body").map(txt).join(" ").match(/total\s*:?\s*([\d,]+)\s*(items|records|条)?/i) || qa("body").map(txt).join(" ").match(/共\s*([\d,]+)\s*条/); return m ? +m[1].replace(/,/g, "") : -1; }
  function biggestPageSize() {   // the page-size drop-down: pick the largest (e.g. 100 / page)
    var p = pager(); if (!p) return false;
    var sel = p.querySelector(".ant-pagination-options .ant-select,.el-pagination__sizes .el-select,.vxe-pager--sizes,.el-select,.ant-select"); if (!sel) return false;
    tap(sel.querySelector(".ant-select-selector,input,.vxe-select") || sel);
    setTimeout(function () { var opts = [].filter.call(qa(".ant-select-item-option,.el-select-dropdown__item,.vxe-select-option,[role=option]"), function (o) { return vis(o) && /\d+\s*(\/|条|items|per)/i.test(txt(o)); }); opts.sort(function (a, b) { return parseInt(txt(b)) - parseInt(txt(a)); }); if (opts[0]) tap(opts[0]); }, 500);
    return true;
  }

  // ---------- drop-down lists (Ant Design / Element / vxe): open once, search, pick, verify ----------
  function nrm(v) { return String(v || "").toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/g, ""); }
  var SELR = ".ant-select,.el-select,.el-select-v2,.vxe-select,.ivu-select,.arco-select,[class*=-select]:not([class*=-select-]),select";
  function selRoot(th) { var e = under(th, SELR + ",input", 110); if (!e) return null; return e.closest(".ant-select,.el-select,.el-select-v2,.vxe-select,.ivu-select,.arco-select") || (e.tagName === "SELECT" ? e : e.closest("[class*=select]")) || e; }
  function selTarget(r) { return r.querySelector(".ant-select-selector,.el-select__wrapper,.el-input__wrapper,.el-select__selection,.vxe-input,.ivu-select-selection,.arco-select-view") || r.querySelector("input") || r; }
  function selShown(r) { if (r.tagName === "SELECT") return r.options[r.selectedIndex] ? r.options[r.selectedIndex].text : ""; var it = r.querySelector(".ant-select-selection-item,.el-select__selected-item:not(.is-transparent),.el-select__tags-text,.el-tag,.ivu-select-selected-value,.arco-select-view-value"); if (it && txt(it)) return (it.getAttribute("title") || txt(it)); var i = r.querySelector("input"); if (!i || !i.value || /^pls|please|select|请选择/i.test(i.value)) return ""; if (/search/i.test(i.className) || (!i.readOnly && dropOpen(r))) return ""; return i.value; }
  function drops() { return [].filter.call(qa(".ant-select-dropdown,.el-select-dropdown,.el-popper,.vxe-select--panel,.ivu-select-dropdown,.arco-select-popup,[role=listbox]"), function (d) { return vis(d) && !/hidden/.test(d.className) && d.querySelector(".ant-select-item,.el-select-dropdown__item,.vxe-select-option,[role=option],li"); }); }
  function dropOpen(r) {
    if (r.tagName === "SELECT") return r;
    var ce = r.querySelector("[aria-controls],[aria-owns]"), ctl = ce ? (ce.getAttribute("aria-controls") || ce.getAttribute("aria-owns") || "") : "";
    var L = drops(); if (!L.length) return null;
    if (ctl) { var m = L.filter(function (d) { try { return d.id === ctl || d.querySelector("#" + CSS.escape(ctl)); } catch (x) { return false; } })[0]; if (m) return m.closest(".ant-select-dropdown,.el-select-dropdown,.el-popper") || m; }
    var rr = r.getBoundingClientRect(); L.sort(function (a, b) { var A = a.getBoundingClientRect(), B = b.getBoundingClientRect(); return Math.abs(A.left - rr.left) + Math.abs(A.top - rr.bottom) - (Math.abs(B.left - rr.left) + Math.abs(B.top - rr.bottom)); });
    return L[0];
  }
  function optEls(dd) { if (dd.tagName === "SELECT") return [].slice.call(dd.options); var o = [].filter.call(dd.querySelectorAll(".ant-select-item-option,.el-select-dropdown__item,.vxe-select-option,.ivu-select-item,.arco-select-option,[role=option]"), vis); if (!o.length) o = [].filter.call(dd.querySelectorAll("li"), vis); return o; }
  function optsText() { var dd = drops()[0]; return dd ? optEls(dd).map(txt).slice(0, 40).join(" | ") : ""; }
  function pickOpt(dd, want) {
    var O = optEls(dd).filter(function (o) { return !/disabled/.test(o.className || "") && o.getAttribute("aria-disabled") !== "true"; }), T = O.map(function (o) { return nrm(o.getAttribute && o.getAttribute("title") || txt(o) || o.text); });
    var i = T.indexOf(want); if (i < 0) i = T.findIndex(function (t) { return t && (t.indexOf(want) >= 0); }); if (i < 0) i = T.findIndex(function (t) { return t && t.length > 4 && want.indexOf(t) >= 0; });
    if (i < 0) return null;
    if (dd.tagName === "SELECT") { dd.selectedIndex = i; dd.dispatchEvent(new Event("change", { bubbles: true })); return null; }
    return O[i];
  }
  function searchIn(r, dd) { var a = [].filter.call(r.querySelectorAll("input"), function (i) { return vis(i) && !i.readOnly && !i.disabled; })[0]; if (a) return a; return [].filter.call(dd.querySelectorAll ? dd.querySelectorAll("input") : [], function (i) { return vis(i) && !i.readOnly; })[0] || null; }
  function scrollBox(dd) { if (!dd.querySelectorAll) return null; var c = [dd].concat([].slice.call(dd.querySelectorAll(".rc-virtual-list-holder,.el-scrollbar__wrap,.el-select-dropdown__wrap,.vxe-select-option--wrapper,ul,div"))); return c.filter(function (e) { return e.scrollHeight > e.clientHeight + 8; })[0] || null; }
  function closeDrop() { esc0(); }

  // ---------- vWork's date-range calendar: “2026 Year Dec” · “2027 Year Jan” panels, day cells, ‹ › arrows, Start time / End time, Confirm ----------
  var MONS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function parseDT(v) { var m = String(v || "").match(/(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/); if (!m) return { y: 0, m: 0, d: 1, t: "" }; return { y: +m[1], m: +m[2] - 1, d: +m[3], t: m[4] != null ? ("0" + m[4]).slice(-2) + ":" + m[5] + ":" + (m[6] || "00") : "" }; }
  function dayCells(root) { return [].filter.call(root.querySelectorAll("td,div,span,li,button,a"), function (e) { return /^\d{1,2}$/.test(txt(e)) && vis(e) && ![].some.call(e.children, function (c) { return /^\d{1,2}$/.test(txt(c)); }); }); }
  function panels() {
    return leaf(/^\d{4}\s*(year|年)?\s*([A-Za-z]{3,9}|\d{1,2}\s*月)$/i, 24).map(function (h) {
      var t = txt(h), y = +t.match(/\d{4}/)[0], mm = t.replace(/^\d{4}\s*(year|年)?\s*/i, "").trim(), m = /^\d/.test(mm) ? parseInt(mm, 10) - 1 : MONS.map(function (x) { return x.toLowerCase(); }).indexOf(mm.slice(0, 3).toLowerCase());
      var p = h; for (var k = 0; k < 8 && p; k++) { p = p.parentElement; if (p && dayCells(p).length >= 28) break; }
      return { h: h, y: y, m: m, root: p };
    }).filter(function (x) { return x.root && x.m >= 0 && dayCells(x.root).length >= 28; }).filter(function (x, i, a) { return a.findIndex(function (o) { return o.root === x.root; }) === i; }).sort(function (a, b) { return a.y * 12 + a.m - (b.y * 12 + b.m); });
  }
  function clickDay(P, d) {   // only this month's days: from the first “1” to the next “1”
    var c = dayCells(P.root), i0 = -1; for (var i = 0; i < c.length; i++) if (txt(c[i]) === "1") { i0 = i; break; } if (i0 < 0) return false;
    for (var j = i0; j < c.length; j++) { if (j > i0 && txt(c[j]) === "1") break; if (+txt(c[j]) === d) { var cell = c[j].closest("td,[class*=cell],[class*=day]") || c[j]; tap(cell); if (cell !== c[j]) tap(c[j]); return true; } }
    return false;
  }
  function shift(P, dir) {   // the single ‹ / › next to the month title
    var hr = P.h.getBoundingClientRect(), cy = hr.top + hr.height / 2, row = P.root;
    var cand = [].filter.call(row.querySelectorAll("button,i,a,span,svg,div"), function (e) { var r = e.getBoundingClientRect(); return vis(e) && e !== P.h && !e.contains(P.h) && !P.h.contains(e) && Math.abs(r.top + r.height / 2 - cy) < 14 && r.width < 44 && r.height < 44; });
    cand = cand.filter(function (e) { return !cand.some(function (o) { return o !== e && e.contains(o); }); });
    var L = cand.filter(function (e) { return e.getBoundingClientRect().right <= hr.left + 2; }).sort(function (a, b) { return b.getBoundingClientRect().left - a.getBoundingClientRect().left; });
    var R = cand.filter(function (e) { return e.getBoundingClientRect().left >= hr.right - 2; }).sort(function (a, b) { return a.getBoundingClientRect().left - b.getBoundingClientRect().left; });
    var b = dir < 0 ? L[0] : R[0]; if (b) { tap(b.closest("button,a") || b); return true; } return false;
  }
  function timeBoxes() { var I = [].filter.call(qa("input"), vis); return { s: I.filter(function (i) { return /start\s*time/i.test(i.placeholder || ""); })[0] || null, e: I.filter(function (i) { return /end\s*time/i.test(i.placeholder || ""); })[0] || null }; }
  function esc0() { docs().forEach(function (d) { try { d.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", keyCode: 27, bubbles: true })); } catch (x) { } }); }
  // the list service's own answer has the whole Request / Response Parameters (the screen cuts long text with “…”)
  function findArr(j, d) { d = d || 0; if (!j || d > 6) return null; if (Array.isArray(j)) { if (j.length && j[0] && typeof j[0] === "object" && Object.keys(j[0]).some(function (k) { return /req/i.test(k); }) && Object.keys(j[0]).some(function (k) { return /res/i.test(k); })) return j; for (var i = 0; i < Math.min(j.length, 3); i++) { var x = findArr(j[i], d + 1); if (x) return x; } return null; } if (typeof j === "object") for (var k in j) { var r = findArr(j[k], d + 1); if (r) return r; } return null; }
  function hookNet() {
    docs().forEach(function (d) {
      var w = d.defaultView; if (!w || w.__biElogNet) return; w.__biElogNet = 1;
      var keep = function (t, rq) { try { if (!t || t.length < 30 || !/req/i.test(t) || !/res/i.test(t)) return; var j = JSON.parse(t), a = findArr(j); if (a && a.length) { var C = W.__biElogCap = W.__biElogCap || []; C.push(a); if (C.length > 60) C.shift(); if (rq && rq.url) { rq.total = totalIn(j); rq.n = a.length; rq.w = w; W.__biElogReq = rq; } } } catch (e) { } };
      try { var of = w.fetch; if (of) w.fetch = function (inp, init) { var rq = null; try { rq = { kind: "fetch", url: typeof inp === "string" ? inp : inp && inp.url, method: (init && init.method) || (inp && inp.method) || "GET", headers: hdrObj(init && init.headers), body: init && typeof init.body === "string" ? init.body : null }; } catch (e) { } return of.apply(this, arguments).then(function (r) { try { r.clone().text().then(function (t) { keep(t, rq); }, function () { }); } catch (e) { } return r; }); }; } catch (e) { }
      try {
        var XP = w.XMLHttpRequest.prototype, XO = XP.open, XH = XP.setRequestHeader, XS = XP.send;
        XP.open = function (m, u) { try { this.__bq = { kind: "xhr", method: m, url: u, headers: {} }; } catch (e) { } return XO.apply(this, arguments); };
        XP.setRequestHeader = function (k, v) { try { if (this.__bq) this.__bq.headers[k] = v; } catch (e) { } return XH.apply(this, arguments); };
        XP.send = function (body) { var x = this; try { if (x.__bq) x.__bq.body = typeof body === "string" ? body : null; x.addEventListener("load", function () { try { if (x.__biOwn) return; if (!x.responseType || x.responseType === "text") keep(x.responseText, x.__bq); else if (x.responseType === "json") keep(JSON.stringify(x.response), x.__bq); } catch (e) { } }); } catch (e) { } return XS.apply(this, arguments); };
      } catch (e) { }
    });
  }
  function hdrObj(h) { var o = {}; try { if (!h) return o; if (typeof h.forEach === "function" && !Array.isArray(h)) h.forEach(function (v, k) { o[k] = v; }); else if (Array.isArray(h)) h.forEach(function (p) { o[p[0]] = p[1]; }); else Object.keys(h).forEach(function (k) { o[k] = h[k]; }); } catch (e) { } return o; }
  function totalIn(j, d) { d = d || 0; if (!j || typeof j !== "object" || d > 5) return -1; for (var k in j) { if (/^(total|totalCount|totalNum|totalSize|totalElements|count|recordsTotal)$/i.test(k) && isFinite(+j[k]) && +j[k] >= 0) return +j[k]; } for (var k2 in j) { if (j[k2] && typeof j[k2] === "object" && !Array.isArray(j[k2])) { var t = totalIn(j[k2], d + 1); if (t >= 0) return t; } } return -1; }
  // ===== fast read: ask vWork's own list service (same filters, same login) for big pages, several at a time =====
  var PG_RX = /^(pageNum|pageNo|page|current|pageIndex|currentPage|pageNumber)$/i, SZ_RX = /^(pageSize|size|limit|rows|pageCount|perPage)$/i;
  function reqWith(rq, pg, sz) {   // the captured request with page / size changed (JSON body, form body or query string)
    var url = rq.url, body = rq.body, done = false;
    if (body && /^\s*[{[]/.test(body)) { try { var o = JSON.parse(body), set = function (x, dd) { if (!x || typeof x !== "object" || dd > 3) return; Object.keys(x).forEach(function (k) { if (PG_RX.test(k)) { x[k] = pg; done = true; } else if (SZ_RX.test(k)) x[k] = sz; else if (x[k] && typeof x[k] === "object") set(x[k], dd + 1); }); }; set(o, 0); body = JSON.stringify(o); } catch (e) { } }
    else if (body && /=/.test(body)) { body = body.split("&").map(function (p) { var kv = p.split("="), k = decodeURIComponent(kv[0]); if (PG_RX.test(k)) { done = true; return kv[0] + "=" + pg; } if (SZ_RX.test(k)) return kv[0] + "=" + sz; return p; }).join("&"); }
    var qi = url.indexOf("?");
    if (qi >= 0) { url = url.slice(0, qi + 1) + url.slice(qi + 1).split("&").map(function (p) { var kv = p.split("="), k = decodeURIComponent(kv[0]); if (PG_RX.test(k)) { done = true; return kv[0] + "=" + pg; } if (SZ_RX.test(k)) return kv[0] + "=" + sz; return p; }).join("&"); }
    return done ? { url: url, body: body } : null;
  }
  function callList(rq, pg, sz, tmo) {   // 🛡 every call ends: answer, error, refusal, cancel or a hard stop — a call that never answers can't hold the read
    var r = reqWith(rq, pg, sz); if (!r) return Promise.reject("nopage");
    var w = rq.w || W, T = tmo || 120000;
    return new Promise(function (res, rej) {
      var ok = 0, x = null, dog = 0, end = function (f, v) { if (ok) return; ok = 1; clearTimeout(dog); try { if (x) x.onload = x.onerror = x.ontimeout = x.onabort = null; } catch (e) { } f(v); };
      try {
        x = new w.XMLHttpRequest(); x.open(rq.method || "GET", r.url, true); x.withCredentials = true; try { x.__biOwn = 1; if (x.__bi) x.__bi.mine = 1; } catch (e) { }   // 🚫 the reader's own pages are not copied again by the page's watchers (they kept up to 60 pages of rows and re-read them every second)
        Object.keys(rq.headers || {}).forEach(function (k) { try { x.setRequestHeader(k, rq.headers[k]); } catch (e) { } });
        x.timeout = T; x.onload = function () {
          var st = x.status, tx = x.responseText || ""; x.onload = null;
          if (st && (st < 200 || st >= 300)) return end(rej, st === 401 || st === 403 ? "login" : "http " + st);
          var j; try { j = JSON.parse(tx); } catch (e) { return end(rej, /<form|<html|login|sign\s*in/i.test(tx.slice(0, 3000)) ? "login" : "parse"); }
          var arr = findArr(j), tt = totalIn(j);
          if (!arr) { if (tt > 0) return end(rej, "no rows in vWork's answer"); if (tt < 0) { var hd = tx.slice(0, 4000); if (/token|login|log in|sign in|expire|unauthori|session|登录|未登录|过期/i.test(hd) && !/\[\s*\]/.test(hd)) return end(rej, "login"); if (!/\[\s*\]/.test(tx)) return end(rej, "vWork: " + (pickMsg(j) || "no list in the answer")); } arr = []; }   // an empty piece says total 0 or has an empty list; anything else is a failed call
          end(res, { arr: arr, total: tt, len: tx.length });
        };
        x.onerror = function () { end(rej, "net"); }; x.ontimeout = function () { end(rej, "timeout"); }; x.onabort = function () { end(rej, "cancelled"); };
        dog = setTimeout(function () { end(rej, "timeout"); try { x.abort(); } catch (e) { } }, T + 15000);
        x.send(r.body);
      } catch (e) { end(rej, "send"); }
    });
  }
  function pickMsg(j) { var m = ""; (function f(o, d) { if (m || !o || typeof o !== "object" || d > 3) return; for (var k in o) { if (/^(msg|message|errmsg|errormsg|error|desc)$/i.test(k) && typeof o[k] === "string" && o[k].trim()) { m = o[k].trim().slice(0, 80); return; } } for (var k2 in o) f(o[k2], d + 1); })(j, 0); return m; }
  // ⏱ which field a time column wants by its name — Request Time and Response Time often show the same second, so values alone can't tell them apart
  function timeAff(h) {
    h = String(h).toLowerCase(); if (!/time|date/.test(h)) return null;
    if (/resp|return|end|finish|reply/.test(h)) return /res(p|ponse)?[\w]*?(time|date|at$)|return\w*(time|date)|end\w*(time|date)|finish|reply\w*time|rsp\w*time/i;
    if (/req|creat|start|call|send/.test(h)) return /req\w*(time|date)|creat\w*(time|date)|start\w*time|call\w*time|send\w*time/i;
    return null;
  }
  function keyMap(heads, screen, arr) {   // which object field fills which column — matched on the rows already on screen (prefix match, so cut "…" cells count too)
    var H = heads.map(function (h) { return String(h).toLowerCase(); }), ks = {}, dg = function (v) { return String(v == null ? "" : v).replace(/\s+/g, ""); };
    arr.slice(0, 50).forEach(function (o) { Object.keys(o || {}).forEach(function (k) { ks[k] = 1; }); }); ks = Object.keys(ks);
    var iI = H.findIndex(function (h) { return /^imei/.test(h); }), kI = ks.filter(function (k) { return /imei/i.test(k) && !/list|s$/i.test(k); })[0] || ks.filter(function (k) { return /imei/i.test(k); })[0];
    var byIm = {}; if (kI) arr.forEach(function (o) { var k = dg(o[kI]); (byIm[k] = byIm[k] || []).push(o); });
    var used = {};
    var km = H.map(function (h, i) {
      var votes = {};
      screen.forEach(function (r) {
        var L = iI >= 0 && kI ? byIm[dg(r[iI])] || [] : arr.slice(0, 50), v = dg(String(r[i] || "").replace(/(…|\.\.\.)$/, "")); if (v.length < 2) return;
        L.forEach(function (o) { ks.forEach(function (k) { var ov = dg(sval(o[k])); if (!ov) return; if (ov === v || (v.length >= 6 && ov.indexOf(v) === 0) || (/time|date/.test(h) && String(o[k]).replace(/\D/g, "").slice(0, 12) === v.replace(/\D/g, "").slice(0, 12) && v.replace(/\D/g, "").length >= 12) || (/time|date/.test(h) && /^\d{12,13}$/.test(String(o[k])) && dg(fmtT(o[k])) === v)) votes[k] = (votes[k] || 0) + 1; }); });
      });
      var aff = timeAff(h), vk = Object.keys(votes), ak = aff ? vk.filter(function (k) { return aff.test(k); }) : [];
      if (aff && !ak.length && vk.length) { var other = vk.filter(function (k) { return !/req|creat|start/i.test(k) || /res(p|ponse)|end|return|finish/i.test(k); }); if (/resp|return|end|finish|reply/.test(h) && other.length) ak = other; }
      var w3 = (h.match(/[a-z]{3}/) || [""])[0], pref = function (k) { return w3 && k.toLowerCase().indexOf(w3) >= 0 ? 0 : 1; };   // "Request Time" → requestTime before createTime
      var best = (ak.length ? ak : vk).sort(function (a, b) { return votes[b] - votes[a] || pref(a) - pref(b) || a.length - b.length; })[0];
      if (best) return best;
      if (i === iI) return kI || null;
      var pick = function (re) { return ks.filter(function (k) { return re.test(k); })[0] || null; };
      if (aff && pick(aff)) return pick(aff);
      if (/time|date/.test(h)) return /resp|return|end|finish/.test(h) ? null : pick(/req.*time|createtime|create_time|reqtime|time/i);
      if (/request\s*param|^request/.test(h)) return pick(/req.*(param|body|data|content|msg|json)|^request|reqparam|inparam|input/i);
      if (/response\s*param|^response/.test(h)) return pick(/res.*(param|body|data|content|msg|json)|^response|resparam|outparam|output|result/i);
      if (/time/.test(h)) return pick(/req.*time|createtime|create_time|reqtime|time/i);
      if (/company/.test(h)) return pick(/company|partner/i);
      if (/api/.test(h)) return pick(/api|method|interface/i);
      return null;
    });
    km.ok = function (idxRe) { var i = H.findIndex(function (h) { return idxRe.test(h) && !/time|date/.test(h); }); return i < 0 || !!km[i]; };
    return km;
  }
  function fmtT(v) { return typeof v === "number" || /^\d{12,13}$/.test(String(v)) ? LOGX.ist(v) : v; }   // 🕒 India time, whatever zone the computer is set to
  // time columns: find the field + the clock offset that reproduce what the portal shows (vWork may send epoch / another time zone)
  function naive(v) {
    if (v == null || v === "") return NaN;
    if (typeof v === "number" || /^\d{12,13}$/.test(String(v))) return +v;
    var m = String(v).match(/(\d{4})\D(\d{1,2})\D(\d{1,2})\D+(\d{1,2}):(\d{2})(?::(\d{2}))?/); return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)) : NaN;
  }
  function fmtN(ms) { var d = new Date(ms), p = function (n) { return ("0" + n).slice(-2); }; return d.getUTCFullYear() + "/" + p(d.getUTCMonth() + 1) + "/" + p(d.getUTCDate()) + " " + p(d.getUTCHours()) + ":" + p(d.getUTCMinutes()) + ":" + p(d.getUTCSeconds()); }
  function timeFix(heads, screen, arr) {
    var H = heads.map(function (h) { return String(h).toLowerCase(); }), iI = H.findIndex(function (h) { return /^imei/.test(h); }), out = {};
    var ks = {}; arr.slice(0, 50).forEach(function (o) { Object.keys(o || {}).forEach(function (k) { if (!isNaN(naive(o[k])) && /time|date|at$/i.test(k)) ks[k] = 1; }); }); ks = Object.keys(ks);
    var kI = Object.keys(arr[0] || {}).filter(function (k) { return /imei/i.test(k) && !/list|s$/i.test(k); })[0];
    H.forEach(function (h, i) {
      if (!/time|date/.test(h)) return;
      var best = null, aff = timeAff(h), ka = aff ? ks.filter(function (k) { return aff.test(k); }) : [];
      var w3 = (h.match(/[a-z]{3}/) || [""])[0]; if (ka.length > 1 && w3) ka.sort(function (x, y) { return (x.toLowerCase().indexOf(w3) >= 0 ? 0 : 1) - (y.toLowerCase().indexOf(w3) >= 0 ? 0 : 1); });
      (ka.length ? ka : ks).forEach(function (k) {
        var cnt = {}, n = 0;
        screen.forEach(function (r) {
          var sv = naive(r[i]); if (isNaN(sv)) return;
          var L = iI >= 0 && kI ? arr.filter(function (o) { return String(o[kI]).replace(/\s/g, "") === String(r[iI]).replace(/\s/g, ""); }) : arr.slice(0, 50);
          L.forEach(function (o) { if (isNaN(naive(o[k]))) return; var av = naive(LOGX.ist(o[k])); if (isNaN(av)) return;   // 🕒 against the India time this reader writes (epoch / zoned times are IST already: only plain ones can be off)
          var off = Math.round((sv - av) / 60000); if (Math.abs(off) > 24 * 60) return; cnt[off] = (cnt[off] || 0) + 1; n++; });
        });
        var o = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a] || Math.abs(a) - Math.abs(b); })[0];
        if (o != null && cnt[o] >= 2 && (!best || cnt[o] > best.n || (cnt[o] === best.n && Math.abs(o) < Math.abs(best.off)))) best = { k: k, off: +o, n: cnt[o] };
      });
      if (best) out[i] = best;
    });
    return out;
  }
  function tIn(t0) { var s = Math.round((Date.now() - (t0 || Date.now())) / 1000); return " · in " + (s >= 60 ? Math.floor(s / 60) + " min " + (s % 60) + " s" : s + " s"); }   // ⏱ how long the read took
  function startFast(heads, screen) {
    var rq = W.__biElogReq, F = W.__biElogFast = { on: 1, done: 0, err: "", rows: [], heads: heads, total: rq.total, got: 0, t0: Date.now() };
    var SZ = BIGOK ? 5000 : 1000, PAR = 6, pages = {}, size = 0, km = null;   // ⚡ big reads ask vWork for 5,000 rows a page (vWork may answer fewer: then its own page size is used)
    var TF = {}, DK = null;   // ⏱ response time = vWork's responseTime − requestTime, worked out on every row
    var CC = null, toRows = function (arr) {   // ⚡ what each column needs is worked out once (not on every row); a time equal to the row before is not worked out again
      if (!CC || CC.n !== km.length || CC.tf !== TF) { var t0 = Object.keys(TF)[0], o0 = t0 != null ? TF[t0].off : 0; CC = km.map(function (k, i) { return { k: k, d: k === "__dur", f: TF[i] || null, tm: /time/i.test(heads[i]), o0: o0, cut: /request\s*param|^request/i.test(heads[i]) ? 6000 : /response\s*param|^response\b(?!\s*time)/i.test(heads[i]) ? 12000 : 300, lv: undefined, lo: "" }; }); CC.n = km.length; CC.tf = TF; }
      var n = arr.length, nc = CC.length, R = new Array(n), i, j, o, c, v, x; for (i = 0; i < n; i++) { o = arr[i]; x = new Array(nc); for (j = 0; j < nc; j++) { c = CC[j];
        if (c.d) { var q1 = naive(o[DK.q]), q2 = naive(o[DK.r]); x[j] = isNaN(q1) || isNaN(q2) ? "" : String(+((q2 - q1) / 1000).toFixed(3)); continue; }
        v = c.k ? o[c.k] : ""; if (c.f) { var tv = o[c.f.k]; if (tv === c.lv && tv !== undefined) { x[j] = c.lo; continue; } var nv = naive(tv); v = isNaN(nv) ? v : LOGX.ist(tv, c.f.off); v = cutF(sval(v), c.cut); if (isNaN(nv)) c.lv = undefined; else { c.lv = tv; c.lo = v; } x[j] = v; continue; }
        else if (c.tm && v != null && typeof v !== "object") { v = /^-?\d+(\.\d+)?$/.test(String(v).trim()) && +v < 1e11 ? v : LOGX.ist(v, c.o0); }   // 🕒 epoch / UTC → India time (a small number is a duration: kept)
        x[j] = cutF(sval(v), c.cut); } R[i] = x; } return R; };
    var first = function (n) { return callList(rq, 1, SZ).catch(function (e) { if (e === "login" || n >= 3) throw e; if (SZ > 1000 && n >= 1) SZ = 1000; return new Promise(function (ok) { setTimeout(ok, 1500 * (n + 1)); }).then(function () { return first(n + 1); }); }); };   // 🔁 the first page is asked up to 4 times (a smaller page after a failure)
    first(0).then(function (a) {
      if (!a.arr.length) { F.err = "empty"; return; }
      F.bpr = a.len / Math.max(1, a.arr.length);   // 📏 bytes per row in vWork's answer: sets how many rows a call asks for and how many calls run at once (a phone has little memory)
      var tot = a.total >= 0 ? a.total : rq.total; if (a.arr.length < SZ && tot > a.arr.length) SZ = a.arr.length;   // the service caps the page size
      km = keyMap(heads, screen, a.arr); try { TF = timeFix(heads, screen, a.arr); F.timeFix = TF; } catch (e) { TF = {}; }
      try { var tk0 = Object.keys(TF)[0], kT = tk0 != null ? TF[tk0].k : Object.keys(a.arr[0] || {}).filter(function (k) { return /^req\w*time$|requesttime|^createtime$|^createdtime$/i.test(k); })[0]; F.tz = { ts: kT ? sval(a.arr[0][kT]).slice(0, 40) : "", zo: tk0 != null ? TF[tk0].off : 0 }; } catch (e) { F.tz = { ts: "", zo: 0 }; }   // 🕒 how vWork writes the times (kept with the read, to check)
      if (km.filter(Boolean).length < 3 || !km.ok(/request\s*param|^request/) || !km.ok(/response\s*param|^response/)) { F.err = "map"; return; }
      // extra fields vWork sends but doesn't show (response time, cost, status…) — kept as extra columns for the analysis
      var used = {}; km.forEach(function (k) { if (k) used[k] = 1; });
      var allK = {}; a.arr.slice(0, 50).forEach(function (o) { Object.keys(o || {}).forEach(function (k) { allK[k] = 1; }); }); F.keys = Object.keys(allK);
      var prim = function (k) { return a.arr.slice(0, 30).every(function (o) { return o[k] == null || typeof o[k] !== "object"; }); };
      var rank = function (k) { return /cost|elapsed|duration|consum|latency|spend|took|interval|^rt$|ms$/i.test(k) ? 0 : /resp\w*time|end\w*time|finish|return\w*time|update\w*time|modif\w*time/i.test(k) ? 1 : /time|date/i.test(k) ? 2 : 3; };
      Object.keys(allK).filter(function (k) { return !used[k] && prim(k) && /time|date|cost|elapsed|duration|consum|latency|spend|took|interval|^rt$|ms$|status|code|result|msg|message|ip/i.test(k); }).sort(function (x, y) { return rank(x) - rank(y); }).slice(0, 14).forEach(function (k) { km.push(k); heads.push(k); });
      var kQ = F.keys.filter(function (k) { return /^req\w*time$|requesttime|^createtime$/i.test(k); }).sort(function (x, y) { return /req/i.test(y) - /req/i.test(x); })[0], kR = F.keys.filter(function (k) { return /^res(p|ponse)?\w*time$|responsetime|^rsp\w*time$/i.test(k); })[0];
      if (kQ && kR && a.arr.slice(0, 50).some(function (o) { return !isNaN(naive(o[kQ])) && !isNaN(naive(o[kR])); })) { DK = { q: kQ, r: kR }; km.push("__dur"); heads.push("Response time (s)"); F.dur = kQ + "→" + kR; }
      F.heads = heads;
      var p1 = toRows(a.arr), avg = JSON.stringify(p1).length / Math.max(1, p1.length);
      if (BIGOK && LOGX.can() && tot > 0 && (tot > FULLMAX || tot * avg > CAP * 0.85 || (tot >= 10000 && tot % 10000 === 0 && rangeOf(rq)))) return bigRead(F, rq, toRows, SZ, tot, p1);   // 10,000 / 50,000 exactly = vWork stopped counting there
      F.total = tot; pages[1] = p1; F.got = a.arr.length; size += JSON.stringify(pages[1]).length;
      var N = tot > 0 ? Math.ceil(tot / SZ) : 1, next = 2, live = 0;
      var finish = function () { var L = []; for (var p = 1; p <= N; p++) if (pages[p]) L = L.concat(pages[p]); if (L.length > ROWMAX) { L = L.slice(0, ROWMAX); F.trunc = 1; } F.rows = L; F.done = 1; };
      if (N <= 1) return finish();
      var pump = function () {
        while (live < PAR && next <= N && !F.stop) {
          (function (pg) { live++; var tryN = 0, go = function () { callList(rq, pg, SZ).then(function (b) { try { pages[pg] = toRows(b.arr); } catch (e) { pages[pg] = []; F.miss = (F.miss || 0) + 1; } F.got += b.arr.length; size += JSON.stringify(pages[pg]).length; if (size > CAP || F.got >= ROWMAX) { F.trunc = 1; next = N + 1; } live--; pump(); }, function () { if (++tryN < 3) return setTimeout(go, 800 * tryN); live--; F.miss = (F.miss || 0) + 1; pump(); }); }; go(); })(next++);
        }
        if (!live && next > N) finish();
      };
      pump();
    }, function (e) { F.err = String(e); }).catch(function (e) { if (!F.done) F.err = "code: " + String(e && e.message || e).slice(0, 80); });   // 🛡 a slip in this code can't leave the read waiting for ever
  }
  function cutF(v, n) { return v.length > n ? v.slice(0, n) + "…" : v; }
  function sval(v) { return v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v); }
  function fillFull(R) {   // screen rows → the same rows from the list service: whole Request / Response Parameters
    var C = W.__biElogCap || [], H = R.heads.map(function (h) { return h.toLowerCase(); }), iI = H.findIndex(function (h) { return /^imei$/.test(h); }), iQ = H.findIndex(function (h) { return /request\s*param/.test(h); }), iS = H.findIndex(function (h) { return /response\s*param/.test(h); });
    if (iQ < 0 && iS < 0) return 0;
    var n = 0, iT = H.findIndex(function (h) { return /request\s*time/.test(h); }), dg = function (v) { return String(v || "").replace(/\D/g, ""); };
    if (iI >= 0 && iT >= 0 && C.length) {   // match each screen row by IMEI + request time (works with any page size / scrolling)
      var M = {};
      C.forEach(function (A) { if (!A.length) return; var ks0 = Object.keys(A[0]), ki = ks0.filter(function (k) { return /imei/i.test(k); })[0], kt = ks0.filter(function (k) { return /req.*time|request.*date|createtime|create_time|reqtime/i.test(k); })[0];
        var kq0 = ks0.filter(function (k) { return /req.*param|^request$|reqparam|requestbody|reqbody/i.test(k); })[0], kr0 = ks0.filter(function (k) { return /res.*param|^response$|resparam|responsebody|resbody/i.test(k); })[0];
        if (!ki || !kt) return; A.forEach(function (o) { M[dg(o[ki]) + "|" + dg(o[kt]).slice(0, 14)] = { q: kq0 ? o[kq0] : null, r: kr0 ? o[kr0] : null }; }); });
      R.rows.forEach(function (r) { var o = M[dg(r[iI]) + "|" + dg(r[iT]).slice(0, 14)]; if (!o) return; if (iQ >= 0 && o.q != null) { r[iQ] = sval(o.q); n++; } if (iS >= 0 && o.r != null) { r[iS] = sval(o.r); n++; } });
      if (n) return n;
    }
    for (var c = C.length - 1; c >= 0; c--) {
      var A = C[c]; if (A.length !== R.rows.length) continue;
      var im0 = iI >= 0 ? String(R.rows[0][iI] || "").replace(/\D/g, "") : "";
      if (im0 && JSON.stringify(A[0]).indexOf(im0.slice(0, 12)) < 0) continue;
      var kq = Object.keys(A[0]).filter(function (k) { return /req.*param|^request$|reqparam|requestbody|reqbody/i.test(k); })[0], ks = Object.keys(A[0]).filter(function (k) { return /res.*param|^response$|resparam|responsebody|resbody/i.test(k); })[0];
      R.rows.forEach(function (r, i) { if (kq && iQ >= 0 && A[i][kq] != null) { r[iQ] = sval(A[i][kq]); n++; } if (ks && iS >= 0 && A[i][ks] != null) { r[iS] = sval(A[i][ks]); n++; } });
      return n;
    }
    return 0;
  }
  function widen() {   // like dragging the column edge in Excel: make Request / Response Parameters very wide, and stop the “…” cut
    headCells().filter(function (th) { return /request\s*param|response\s*param/i.test(txt(th)); }).forEach(function (th) {
      var hd = th.querySelector(".vxe-resizable,.ant-table-resize-handle,.react-resizable-handle,[class*=resiz]") || th, r = hd.getBoundingClientRect(), x = r.right - 2, y = r.top + r.height / 2, w = th.ownerDocument.defaultView;
      try { hd.dispatchEvent(new w.MouseEvent("mousedown", { bubbles: true, clientX: x, clientY: y, button: 0 })); th.ownerDocument.dispatchEvent(new w.MouseEvent("mousemove", { bubbles: true, clientX: x + 2500, clientY: y })); th.ownerDocument.dispatchEvent(new w.MouseEvent("mouseup", { bubbles: true, clientX: x + 2500, clientY: y })); } catch (e) { }
    });
    docs().forEach(function (d) { if (d.getElementById("__bielog_css")) return; var st = d.createElement("style"); st.id = "__bielog_css"; st.textContent = ".vxe-cell,.vxe-cell--label,.ant-table-cell,.ant-table-cell-ellipsis,.cell,.el-tooltip,.ant-typography{white-space:normal!important;overflow:visible!important;text-overflow:clip!important;-webkit-line-clamp:unset!important;display:block!important;max-height:none!important}"; (d.head || d.documentElement).appendChild(st); });
  }
  function cut(v) { v = String(v == null ? "" : v); return v.length > 12000 ? v.slice(0, 12000) + "…" : v; }
  // ===== 📦 up to 70 lakh rows: the Request Time range is cut into pieces small enough for vWork's list service, newest first =====
  function rangeOf(rq) {   // the two ends of Request Time inside vWork's own request, and how they are written there
    var s = String(rq.body || "") + " " + String(rq.url || ""), d = s; try { d += " " + decodeURIComponent(String(rq.url || "").replace(/\+/g, " ")); } catch (e) { } if (rq.body && !/^\s*[{\[]/.test(rq.body)) { try { d += " " + decodeURIComponent(rq.body.replace(/\+/g, " ")); } catch (e) { } }
    var uq = function (rx) { var o = {}; (d.match(rx) || []).forEach(function (x) { o[x] = 1; }); return Object.keys(o).sort(); };
    var L = uq(/\d{4}[-\/]\d{2}[-\/]\d{2}[ T]\d{2}:\d{2}(?::\d{2})?/g), k = "dt"; if (L.length !== 2) { var E1 = uq(/(?:^|\D)1[6-9]\d{11}(?=\D|$)/g).map(function (x) { return x.replace(/\D/g, ""); }); if (E1.length === 2) { L = E1; k = "ms"; } else return null; }
    var a = k === "ms" ? Math.floor(+L[0] / 1000) : LOGX.secs(L[0]), b = k === "ms" ? Math.floor(+L[1] / 1000) : LOGX.secs(L[1]); if (!(b > a)) return null; if (k === "dt" && L[1].length === 16) b += 59;
    return { k: k, lo: L[0], hi: L[1], a: a, b: b, off: k === "ms" ? 946684800 - 19800 : 0 };   // times on the screen are India time
  }
  function setRange(rq, R, a, b) {
    var f = function (v, like) { if (R.k === "ms") return String(v * 1000 + (like === R.hi ? +R.hi % 1000 : 0)); var t = LOGX.tstr(v); t = t.slice(0, like.length); return t.slice(0, 4) + like.charAt(4) + t.slice(5, 7) + like.charAt(4) + t.slice(8, 10) + like.charAt(10) + t.slice(11); };
    var enc = [function (x) { return x; }, encodeURIComponent, function (x) { return encodeURIComponent(x).replace(/%20/g, "+"); }, function (x) { return x.replace(" ", "%20"); }, function (x) { return x.replace(" ", "+"); }];
    var rep = function (x) { if (!x) return x; enc.forEach(function (e) { x = x.split(e(R.lo)).join("\u0001A").split(e(R.hi)).join("\u0001B"); }); var plain = /^\s*[{\[]/.test(x); return x.split("\u0001A").join(plain ? f(a, R.lo) : encodeURIComponent(f(a, R.lo))).split("\u0001B").join(plain ? f(b, R.hi) : encodeURIComponent(f(b, R.hi))); };
    return { kind: rq.kind, method: rq.method, headers: rq.headers, w: rq.w, url: rep(rq.url), body: rep(rq.body), total: -1 };
  }
  function bigRead(F, rq, toRows, SZ0, tot, first, noDates) {
    var H = F.heads.map(function (h) { return String(h).toLowerCase(); }), ix = function (re) { return H.findIndex(function (h) { return re.test(h); }); }, I = { im: ix(/^imei/), co: ix(/company|partner/), api: ix(/^api/), t: ix(/request\s*time/), rq: ix(/request\s*param|^request$/), rs: ix(/response\s*param|^response$/), du: ix(/^response time \(s\)$/) };
    // 📱 a phone has little memory and a shared connection: a page is kept to ~4 MB of vWork's answer and the calls in flight to ~24 MB (a computer: 16 MB / 160 MB)
    var PH = /Android|iPhone|iPad|Mobile/i.test((W.navigator || {}).userAgent || ""), BPR = Math.max(200, F.bpr || 2000), PGB = PH ? 4e6 : 16e6, FLB = PH ? 24e6 : 160e6;
    var SZ = SZ0, s1 = Math.floor(PGB / BPR / 500) * 500; if (s1 < SZ) SZ = Math.max(500, s1);   // vWork answers any page size up to the one it gave first
    var PMAX = Math.max(2, Math.min(PH ? 8 : 16, Math.floor(FLB / (SZ * BPR)))), PAR = Math.min(PMAX, PH ? 4 : 8), okRun = 0;   // ⚡ starts at 4 (phone) / 8 calls at a time, grows while vWork answers well, halves when it is slow or refuses
    var E = new LOGX.Enc("new", EO), RG = noDates ? null : rangeOf(rq), Q = [], gen = 0, live = 0, LIM = 9000, TG = Math.floor(SZ * 0.8), ended = 0, last = Date.now(), FAIL = [], round = 1, why = {}, pid = 0, PC = {}, hb = 0;
    F.big = 1; F.total = tot; F.got = 0; F.miss = 0; F.cuts = 0; F.retry = 0; F.par = PAR; F.sz = SZ; F.note = "";
    var cutN = function (tt, R, a, b) { var ex = tt > 0 && tt % 10000 !== 0, est = tt > 0 ? tt : 0; if (!ex && R && R.length >= Math.min(SZ, 500) && I.t >= 0) { var t1 = LOGX.secs(R[0][I.t]), t2 = LOGX.secs(R[R.length - 1][I.t]); if (t1 && t2) est = Math.max(est, R.length * (b - a + 1) / (Math.abs(t1 - t2) + 1)); } return Math.max(2, Math.min(ex ? 600 : 64, Math.ceil(est / TG))); };
    var add = function (R) { var L = [], m = Math.min(R.length, Math.max(0, ROWMAX - E.q)); if (m < R.length) F.trunc = 1; for (var i = 0; i < m; i++) { var r = R[i]; L.push({ imei: r[I.im], partner: r[I.co], api: r[I.api], time: r[I.t], req: r[I.rq], res: r[I.rs], dur: I.du >= 0 && r[I.du] !== "" ? +r[I.du] : null }); } E.feed(L); F.got = E.q; if (F.got > F.total) F.total = F.got; };   // ⚡ the whole page at once (worked out on the other processor cores when the page allows it)
    // 🧩 every time piece is followed until all its pages are in, so a stop can say exactly which Request Time span is complete
    var piece = function (a, b, par) { var k = ++pid; PC[k] = { a: a, b: b, left: 1, par: par || 0, ok: 0 }; if (par && PC[par]) PC[par].left++; return k; };
    var pdone = function (k) { var c = PC[k]; if (!c) return; if (--c.left > 0) return; c.ok = 1; if (c.par) pdone(c.par); };
    var pushP = function (a, b, par) { Q.push({ a: a, b: b, g: gen, pc: piece(a, b, par) }); };
    var pages = function (r1, n, from, pc) { for (var p = Math.ceil(Math.min(n, ROWMAX) / SZ); p >= (from || 2); p--) { if (pc && PC[pc]) PC[pc].left++; Q.push({ rq: r1, pg: p, g: gen, pc: pc }); } };
    var span = function () {   // the newest Request Time span read completely, and the first second still missing before it
      if (!RG) return null; var L = []; for (var k in PC) { var c = PC[k]; if (c.ok) L.push([c.a, c.b]); }
      L.sort(function (x, y) { return y[1] - x[1]; }); var hi = RG.b, lo = RG.b + 1; for (var i = 0; i < L.length; i++) { if (L[i][1] >= lo - 1 && L[i][0] < lo) lo = L[i][0]; } if (lo > RG.b) return { none: 1 }; return { lo: lo, hi: hi, all: lo <= RG.a };
    };
    var ts = function (v) { return RG ? LOGX.tstr(v - RG.off) : ""; };
    var finish = function () { if (ended) return; ended = 1; clearInterval(hb); var sp = span(); F.span = sp ? { lo: sp.none ? "" : ts(sp.lo), hi: sp.none ? "" : ts(sp.hi), from: ts(RG.a), to: ts(RG.b), all: !!sp.all, none: !!sp.none } : null; F.why = Object.keys(why).map(function (k) { return k + " ×" + why[k]; }).join(", ");
      if (RG && FAIL.length) { var G = FAIL.map(function (j) { var c = j.b ? j : PC[j.pc] || {}; return [c.a, c.b]; }).filter(function (g) { return g[0] != null; }).sort(function (x, y) { return y[0] - x[0]; }), M = []; G.forEach(function (g) { var m = M[M.length - 1]; if (m && g[1] >= m[0] - 1) m[0] = Math.min(m[0], g[0]); else M.push([g[0], g[1]]); }); F.gaps = M.map(function (g) { return ts(g[0]) + " to " + ts(g[1]); }); }   // 🕳 the exact Request Time spans that are still missing
      E.done().then(function (h) { F.cx = h; F.total = Math.max(F.total, E.n); F.nOk = E.ok; F.nFail = E.fail; F.done = 1; }, function (e) { F.err = "pack: " + String(e && e.message || e); F.done = 1; }); };
    var stopAll = function (r) { if (F.fatal) return; F.fatal = r; Q = []; FAIL = []; };   // vWork logged out: nothing more can be read — the rows so far are kept
    var work = function () {
      if (ended) return;
      while (live < PAR && Q.length && !F.stop && !F.fatal && E.q < ROWMAX) { live++; run(Q.pop()); }
      if (!live && !Q.length && FAIL.length && round < 3 && !F.stop && !F.fatal) { round++; Q = FAIL.reverse(); FAIL = []; PAR = Math.max(1, Math.min(PAR, 2)); F.note = "trying " + Q.length + " pieces again, slowly"; return setTimeout(work, 4000); }   // 🔁 what failed is asked again at the end, 2 at a time
      if (!live && (!Q.length || F.stop || F.fatal || E.q >= ROWMAX)) { if (Q.length && !F.stop && !F.fatal) F.trunc = 1; F.miss = FAIL.length; finish(); }
    };
    var plain = function () { gen++; RG = null; Q = []; FAIL = []; PC = {}; F.got = 0; E = new LOGX.Enc("new", EO); pages(rq, tot, 1); };   // no usable dates in the request: page after page (page 1 again too: the page size may have changed)
    var fail = function (j, e) { why[e] = (why[e] || 0) + 1; F.note = "vWork " + (e === "timeout" ? "slow to answer" : e === "net" ? "connection dropped" : e) + " — retrying"; if (PAR > 1) PAR = Math.max(1, Math.floor(PAR / 2)); okRun = 0; F.par = PAR; };
    var run = function (j) { var n0 = 0, t0 = 0, go = function () {
      var r1 = j.b ? setRange(rq, RG, j.a, j.b) : j.rq; t0 = Date.now();
      callList(r1, j.pg || 1, SZ, PH ? 90000 : 120000).then(function (c) {
        live--; last = Date.now(); if (j.g !== gen) return work();   // asked before the read changed to page after page: not used
        try {
          var R = toRows(c.arr);
          if (j.b) {
            if (!RG) return work();
            var bad = R.length && I.t >= 0 && [R[0], R[R.length - 1]].some(function (r) { var t = LOGX.secs(r[I.t]) + RG.off; return t && (t < j.a - 61 || t > j.b + 61); });
            if (bad) { plain(); return work(); }   // vWork didn't take the new times
            var t = c.total >= 0 ? c.total : c.arr.length < SZ ? c.arr.length : LIM;
            if (t >= LIM && j.b - j.a > 5) { var k = cutN(c.total, R, j.a, j.b), w = (j.b - j.a + 1) / k; F.cuts++; for (var q = 0; q < k; q++) { var a2 = j.a + Math.round(q * w), b2 = q === k - 1 ? j.b : j.a + Math.round((q + 1) * w) - 1; if (b2 >= a2) pushP(a2, b2, j.pc); } pdone(j.pc); return work(); }
            add(R); pages(r1, t, 2, j.pc); pdone(j.pc);
          } else { add(R); pdone(j.pc); }
          if (Date.now() - t0 < (PH ? 25000 : 40000) && ++okRun >= PAR && PAR < PMAX) { PAR++; okRun = 0; F.par = PAR; }   // vWork answers well: one more call at a time
          if (F.note && !FAIL.length && round === 1) F.note = "";
        } catch (e) { live++; return er("code: " + String(e && e.message || e).slice(0, 60)); }
        work();
      }, er);
      function er(e) {
        e = String(e || "error"); if (j.g !== gen) { live--; return work(); } if (e === "login") { live--; why.login = 1; stopAll("vWork logged out"); return work(); }
        fail(j, e); F.retry++;
        if (j.b && j.b - j.a > 5 && (e === "timeout" || /http 5/.test(e)) && n0 >= 1) { live--; var m = Math.floor((j.a + j.b) / 2); F.cuts++; pushP(j.a, m, j.pc); pushP(m + 1, j.b, j.pc); pdone(j.pc); return work(); }   // ✂ a slow piece is cut in two: smaller answers come back faster
        if (++n0 < 5 && !F.stop && !F.fatal) return setTimeout(go, Math.min(20000, 1500 * n0 * n0));
        live--; FAIL.push(j); work();
      }
    }; go(); };
    hb = setInterval(function () {   // 💓 nothing can hang quietly: with no call running the read moves on, and calls that never end are given up after a while
      if (ended) return clearInterval(hb);
      if (!live) return work();
      if (Date.now() - last > (PH ? 240000 : 300000)) { F.note = "vWork isn't answering — still trying"; last = Date.now(); }
    }, 5000);
    if (RG) { var k0 = cutN(tot, first, RG.a, RG.b), w0 = (RG.b - RG.a + 1) / k0; for (var q0 = 0; q0 < k0; q0++) { var a0 = RG.a + Math.round(q0 * w0), b0 = q0 === k0 - 1 ? RG.b : RG.a + Math.round((q0 + 1) * w0) - 1; if (b0 >= a0) pushP(a0, b0, 0); } } else if (SZ === SZ0) { add(first); pages(rq, tot, 2); } else pages(rq, tot, 1);
    work();
  }

  W.__biElogRun = function (job) {
    try {
      BIGOK = bigOn(job) && !!job.pk; EO = job && job.parts ? {} : { max: 8e7 }; CAP = bigOn(job) ? 45000000 : 4500000; ROWMAX = BIGOK ? Math.min(7000000, Math.max(1000, +job.rows || 7000000)) : bigOn(job) ? 50000 : 1e9;
      var M = W.__biElogDone; if (M && (!job || !job.mode || job.id === M.id)) return outDone(M, job);
      var S = load();
      hookNet();
      if (job && job.mode === "elog" && (!S || S.id !== job.id)) { S = { id: job.id, f: job.f || {}, max: Math.max(1, Math.min(400, job.max || 200)), st: "open", tick: 0, t0: 0, tries: 0, pages: 0 }; save(S); W.__biElogData = null; W.__biElogFast = null; W.__biElogReq = null; }
      if (!S) return out({ s: "err", msg: "No job" });
      if (S.done) return outDone(S.done, job);
      var X = W.__biElogData || (W.__biElogData = { heads: [], rows: [], seen: {}, size: 0, trunc: false });
      var fin = function (s, msg) { S.done = { s: s, mode: "elog", id: S.id, msg: msg, heads: X.heads, rows: X.rows.map(function (r) { return r.map(cut); }), cx: X.cx || undefined, total: S.total || X.rows.length, trunc: X.trunc, f: S.f, cf: S.cf || [], apiSeen: S.apiSeen || "", diag: (function () { var F0 = W.__biElogFast || {}; return { fast: !!(F0.done && !F0.err), err: F0.err || (F0.on ? "" : "no list request seen"), keys: (F0.keys || []).slice(0, 60), rv: 3, dur: F0.dur || "", tz: "ist", ts: F0.tz ? F0.tz.ts : "", zo: F0.tz ? F0.tz.zo : 0 }; })() }; W.__biElogDone = S.done; try { sessionStorage.setItem(KEY, JSON.stringify({ id: S.id, done: { s: s, mode: "elog", id: S.id, msg: msg, heads: [], rows: [] } })); } catch (e) { } return outDone(S.done, job); };
      if (job && job.stop) {
        var FS1 = W.__biElogFast; if (FS1 && FS1.big && !FS1.err) { FS1.stop = 1; if (!FS1.done) return out({ s: "run", pct: 97, msg: "Stopping — packing the " + FS1.got.toLocaleString("en-IN") + " rows read so far…" }); X.heads = FS1.heads; X.cx = FS1.cx; S.total = FS1.total; return fin("stopped", "Stopped — " + FS1.got.toLocaleString("en-IN") + " log rows read"); }
        return fin("stopped", "Stopped — " + X.rows.length + " log rows read");
      }
      var lg = loginPage(job); if (lg) return out(lg);
      S.tick++; save(S);
      var since = function () { return S.tick - S.t0; }, step = function (st) { S.st = st; S.t0 = S.tick; S.tries = 0; save(S); };
      var FB0 = W.__biElogFast || {}; if (!(FB0.big && !FB0.done && !FB0.err) && S.tick > (FB0.big ? 3600 : 900)) return fin(X.rows.length ? "done" : "err", X.rows.length ? "Read " + X.rows.length + " rows (time limit)" : "vWork took too long");
      if (S.st === "open") {   // Workbench → EMI Mgmt → EMI configuration → EMI log
        if (onLog()) { step("imei"); return out({ s: "run", pct: 12, msg: "EMI log open" }); }
        var lk = leaf(/^emi\s*log$/i)[0];
        if (lk && since() % 4 === 0) { tap(lk); return out({ s: "run", pct: 9, msg: "Opening EMI log…" }); }
        var cf = leaf(/^emi\s*configuration$/i)[0]; if (cf && !lk && since() % 5 === 1) { tap(cf); return out({ s: "run", pct: 7, msg: "Opening EMI configuration…" }); }
        var app = leaf(/^emi\s*mgmt$/i)[0]; if (app && !cf && !lk && since() % 6 === 2) { tap(app); return out({ s: "run", pct: 5, msg: "Opening EMI Mgmt…" }); }
        var srch = [].filter.call(qa("input"), function (i) { return vis(i) && /search for an app/i.test(i.placeholder || ""); })[0];
        if (srch && !app && !cf && since() > 4 && !S.typed) { setInput(srch, "EMI Mgmt"); S.typed = 1; save(S); }
        if (since() > 60) return fin("err", "Couldn't open EMI Mgmt → EMI configuration → EMI log (does this vWork login have it?)");
        return out({ s: "run", pct: 4, msg: "Looking for EMI Mgmt in vWork…" });
      }
      if (!onLog() && S.st !== "read") { if (since() > 40) return fin("err", "The EMI log page closed"); return out({ s: "run", pct: 12, msg: "Waiting for EMI log…" }); }
      var f = S.f;
      if (S.st === "imei") {   // IMEIs: the "IMEI, supports batch processing" box at the top (several), else the box under IMEI
        var ims = (f.imeis || []).filter(Boolean);
        if (!ims.length) { step("company"); return out({ s: "run", pct: 14, msg: "No IMEI filter" }); }
        var bx = [].filter.call(qa("input,textarea"), function (i) { return vis(i) && /imei.*batch|batch.*imei/i.test(i.placeholder || ""); })[0] || under(head(/^imei$/i), "input");
        if (!bx) { if (since() > 8) { S.cf = (S.cf || []).concat("IMEI"); step("company"); } return out({ s: "run", pct: 14, msg: "Looking for the IMEI box…" }); }
        tap(bx); setInput(bx, ims.join(ims.length > 1 ? "," : "")); enter(bx); step("company"); return out({ s: "run", pct: 16, msg: "IMEI typed (" + ims.length + ")" });
      }
      if (S.st === "company") {
        if (!f.company) { step("api"); } else {
          var ci = under(head(/^company\s*name/i), "input"); if (!ci) { if (since() > 8) { S.cf = (S.cf || []).concat("Company name"); step("api"); } return out({ s: "run", pct: 18, msg: "Looking for Company name…" }); }
          tap(ci); setInput(ci, f.company); enter(ci); step("api"); return out({ s: "run", pct: 20, msg: "Company name typed" });
        }
      }
      if (S.st === "api") {   // API Name: open its “Pls. select” list once → type the name in its search → tap the matching option (scrolls long lists) → check it shows
        if (!f.api) { step("time"); } else {
          var tha = head(/^api\s*name/i), want = nrm(f.api);
          var root = selRoot(tha);
          if (!root) { if (since() > 12) { S.cf = (S.cf || []).concat("API Name"); step("time"); } return out({ s: "run", pct: 22, msg: "Looking for API Name…" }); }
          if (want && nrm(selShown(root)) === want || selShown(root) && nrm(selShown(root)).indexOf(want) >= 0) { closeDrop(); step("time"); return out({ s: "run", pct: 26, msg: "API Name: " + f.api }); }
          if (S.at > 14 || since() > 45) { closeDrop(); S.cf = (S.cf || []).concat("API Name"); S.apiSeen = optsText(); step("time"); return out({ s: "run", pct: 26, msg: "API Name not found in vWork's list — the app will filter it instead" }); }
          if (root.tagName === "SELECT") { pickOpt(root, want); S.at = (S.at || 0) + 3; save(S); return out({ s: "run", pct: 25, msg: "Choosing " + f.api + "…" }); }
          var dd = dropOpen(root);
          if (!dd && S.aw != null && since() - S.aw >= 1) {   // an unusual list: look for the name anywhere below the heading (not in the table)
            var hb = tha ? tha.getBoundingClientRect().bottom : 0, lo = leaf(new RegExp("^\\s*" + f.api.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*$", "i"), 80).filter(function (o) { return !o.closest("tbody,.vxe-table--body,.ant-table-tbody,.el-table__body,th,thead") && o.getBoundingClientRect().top > hb - 4 && !root.contains(o); })[0];
            if (lo) { tap(lo.closest("li,[role=option],[class*=option],[class*=item]") || lo); S.at = (S.at || 0) + 1; save(S); return out({ s: "run", pct: 25, msg: "Choosing " + f.api + "…" }); }
          }
          if (!dd) {   // open it — ONE tap, then wait (a second tap closes it again)
            if (!S.aw || since() - S.aw > 3) { tap(selTarget(root)); S.aw = since(); S.at = (S.at || 0) + 1; save(S); }
            return out({ s: "run", pct: 23, msg: "Opening API Name…" });
          }
          var si = searchIn(root, dd);
          if (si && si.value !== f.api && !S.typedApi) { setInput(si, f.api); S.typedApi = 1; save(S); return out({ s: "run", pct: 24, msg: "Typing " + f.api + "…" }); }
          var hit = pickOpt(dd, want);
          if (hit) { tap(hit); S.at = (S.at || 0) + 1; save(S); return out({ s: "run", pct: 25, msg: "Choosing " + f.api + "…" }); }
          var sc = scrollBox(dd);   // long lists only draw what's visible: scroll down and look again
          if (sc && sc.scrollTop + sc.clientHeight < sc.scrollHeight - 2) { sc.scrollTop += Math.max(120, sc.clientHeight * 0.8); sc.dispatchEvent(new Event("scroll", { bubbles: true })); return out({ s: "run", pct: 24, msg: "Looking for " + f.api + " in the list…" }); }
          if (si && S.typedApi === 1) { setInput(si, ""); S.typedApi = 2; save(S); return out({ s: "run", pct: 24, msg: "Searching the whole list…" }); }
          if (sc && !S.scTop) { sc.scrollTop = 0; S.scTop = 1; save(S); }
          S.at = (S.at || 0) + 1; save(S);
          return out({ s: "run", pct: 24, msg: "Looking for " + f.api + "…" });
        }
      }
      if (S.st === "time") {   // Request Time: open the calendar → tap the start day → tap the end day (two-month panel) → times → Confirm
        if (!f.from && !f.to) { step("size"); } else {
          var th2 = head(/^request\s*time/i), r2 = th2 && th2.getBoundingClientRect(), mid2 = r2 ? r2.left + r2.width / 2 : 0;
          var stI = [].filter.call(qa("input"), function (i) { return vis(i) && /^start/i.test(i.placeholder || "") && !/time$/i.test(i.placeholder || ""); }).sort(function (a, b) { return Math.abs(a.getBoundingClientRect().left - mid2) - Math.abs(b.getBoundingClientRect().left - mid2); })[0];
          var F0 = parseDT(f.from || f.to), F1 = parseDT(f.to || f.from), P = panels();
          S.tt = (S.tt || 0) + 1; save(S);
          if (S.tt > 80) { esc0(); return fin("err", "Couldn't set Request Time in vWork (" + (stI ? stI.value : "") + ") — try again, or give IMEIs"); }
          if (!S.tp) S.tp = "type";
          var pk = stI && stI.closest(".ant-picker,.el-range-editor,.el-date-editor,.vxe-date-range-picker,.ivu-date-picker,.arco-picker,[class*=picker],[class*=range]"), enI = null;
          if (pk) enI = [].filter.call(pk.querySelectorAll("input"), function (i) { return i !== stI && vis(i); })[0] || null;
          if (!enI && stI) enI = [].filter.call(qa("input"), function (i) { return vis(i) && /^end/i.test(i.placeholder || "") && !/time$/i.test(i.placeholder || ""); }).sort(function (a, b) { return Math.abs(a.getBoundingClientRect().left - stI.getBoundingClientRect().left) - Math.abs(b.getBoundingClientRect().left - stI.getBoundingClientRect().left); })[0] || null;
          var fmt = function (T) { return T.y + "-" + ("0" + (T.m + 1)).slice(-2) + "-" + ("0" + T.d).slice(-2) + " " + (T.t || "00:00:00"); };
          var okd = function (i, T) { return i && String(i.value).replace(/\//g, "-").slice(0, 10) === fmt(T).slice(0, 10); };
          if (S.tp === "type") {   // 1) type the dates like a person can: start ↵ end ↵ OK
            if (!stI) { if (since() > 10) return fin("err", "No Request Time box in EMI log"); return out({ s: "run", pct: 27, msg: "Looking for Request Time…" }); }
            if (!S.ty) { tap(stI); S.ty = 1; save(S); return out({ s: "run", pct: 27, msg: "Opening Request Time…" }); }
            if (S.ty === 1) { setInput(stI, fmt(F0)); enter(stI); S.ty = 2; save(S); return out({ s: "run", pct: 28, msg: "Start " + fmt(F0) }); }
            if (S.ty === 2) { if (enI) { tap(enI); setInput(enI, fmt(F1)); enter(enI); } S.ty = 3; save(S); return out({ s: "run", pct: 29, msg: "End " + fmt(F1) }); }
            if (S.ty === 3) { var ok2 = [].filter.call(qa("button,a,span"), function (b) { return vis(b) && /^(confirm|ok|确定)$/i.test(txt(b)) && !(b.closest("button") || b).disabled; })[0]; if (ok2) tap(ok2.closest("button") || ok2); S.ty = 4; save(S); return out({ s: "run", pct: 30, msg: "Confirming the time…" }); }
            if (S.ty < 7) { S.ty++; save(S); if (okd(stI, F0) && (!enI || okd(enI, F1)) && !panels().length) { S.tp = ""; step("size"); return out({ s: "run", pct: 32, msg: "Request Time set: " + stI.value + (enI ? " → " + enI.value : "") }); } return out({ s: "run", pct: 30, msg: "Checking the time…" }); }
            esc0(); S.tp = "open"; save(S); return out({ s: "run", pct: 27, msg: "Using the calendar instead…" });   // 2) typing didn't hold: tap the days in the calendar
          }
          if (S.tp === "open") {
            if (P.length) { S.tp = "start"; save(S); }
            else { if (!stI) { if (since() > 10) return fin("err", "No Request Time box in EMI log"); return out({ s: "run", pct: 27, msg: "Looking for Request Time…" }); } tap(stI); try { stI.focus(); } catch (x) { } return out({ s: "run", pct: 27, msg: "Opening the calendar…" }); }
          }
          if (S.tp === "check") {
            var vv = stI ? String(stI.value).replace(/\//g, "-") : "";
            if (!panels().length && (!stI || okd(stI, F0) || vv)) { S.tp = ""; step("size"); return out({ s: "run", pct: 32, msg: "Request Time set: " + (stI ? stI.value : f.from) }); }
            if (since() > 6) { S.tp = "times"; save(S); }
            return out({ s: "run", pct: 31, msg: "Waiting for vWork…" });
          }
          if (!P.length) { S.tp = "open"; save(S); return out({ s: "run", pct: 27, msg: "Opening the calendar…" }); }
          if (S.tp === "start" || S.tp === "end") {
            var T = S.tp === "start" ? F0 : F1, key = T.y * 12 + T.m, hit = P.filter(function (p) { return p.y * 12 + p.m === key; })[0];
            if (hit) { if (clickDay(hit, T.d)) { S.tp = S.tp === "start" ? "end" : "times"; save(S); return out({ s: "run", pct: S.tp === "end" ? 28 : 29, msg: (S.tp === "end" ? "Start " : "End ") + "day " + T.d + " " + MONS[T.m] + " " + T.y }); } return out({ s: "run", pct: 28, msg: "Looking for day " + T.d + "…" }); }
            var first = P[0], last = P[P.length - 1];
            shift(key < first.y * 12 + first.m ? first : last, key < first.y * 12 + first.m ? -1 : 1);
            return out({ s: "run", pct: 28, msg: "Calendar → " + MONS[T.m] + " " + T.y + "…" });
          }
          if (S.tp === "times") {
            var ts = timeBoxes();
            if (ts.s && F0.t && ts.s.value !== F0.t) { setInput(ts.s, F0.t); enter(ts.s); }
            if (ts.e && F1.t && ts.e.value !== F1.t) { setInput(ts.e, F1.t); enter(ts.e); }
            var cb = [].filter.call(qa("button,a,span"), function (b) { return vis(b) && /^(confirm|ok|确定)$/i.test(txt(b)); })[0], dis = cb && (cb.disabled || /disabled/i.test(cb.className + " " + ((cb.closest("button") || {}).className || "")) || (cb.closest("button") || {}).disabled);
            if (cb && !dis) { tap(cb.closest("button") || cb); S.tp = "check"; save(S); return out({ s: "run", pct: 30, msg: "Confirming the time…" }); }
            if (!cb) { S.tp = "check"; save(S); }
            if ((S.cw = (S.cw || 0) + 1) > 8) { S.tp = "start"; S.cw = 0; save(S); return out({ s: "run", pct: 28, msg: "Picking the days again…" }); }
            save(S); return out({ s: "run", pct: 29, msg: "Setting the times…" });
          }

        }
      }
      if (S.st === "size") {
        if (!S.refreshed) {   // ↻ once, so vWork asks its list service again (that answer carries the whole Request / Response text)
          S.refreshed = 1; save(S);
          var rf = [].filter.call(qa("[class*=reload],[class*=refresh],[aria-label*=reload],[aria-label*=refresh],[title*=efresh]"), function (e) { var r = e.getBoundingClientRect(); return vis(e) && r.width < 60 && r.top < innerHeight * 0.4; })[0];
          if (rf) { tap(rf.closest("button,span,i,a") || rf); return out({ s: "run", pct: 33, msg: "Refreshing the list…" }); }
        }
        if (!S.sized) { S.sized = biggestPageSize() ? 1 : 2; save(S); } if (since() < 3 || busy()) return out({ s: "run", pct: 34, msg: "Loading the list…" }); S.total = totalNum(); step("read"); }
      if (S.st === "read") {
        var FS = W.__biElogFast;   // ⚡ while the fast read runs, the screen is not read or checked (a spinner or a redrawn list on vWork's page can't end the read)
        if (FS && FS.on && !FS.err) {
          var nf = function (n) { return (+n || 0).toLocaleString("en-IN"); };
          if (!FS.done) return out({ s: "run", pct: Math.min(95, 42 + Math.round(53 * FS.got / Math.max(1, FS.total))), msg: "⚡ Fast read · " + nf(FS.got) + (FS.total > 0 ? " of " + nf(FS.total) : "") + " rows" + (FS.big ? " · keep this open" : "") + (FS.note ? " · " + FS.note : "") });
          if (FS.big) {
            var sp = FS.span, part = FS.fatal || FS.miss, rest = sp && !sp.all && !sp.none ? " Rows from " + sp.lo + " to " + sp.hi + " are complete — read " + sp.from + " to " + sp.lo + " again for the rest." : sp && sp.none && part ? " Read the same dates again." : "";
            X.heads = FS.heads; X.cx = FS.cx; X.rows = []; X.trunc = !!FS.trunc; S.total = FS.total; S.full = 1; save(S);
            if (FS.fatal) return fin("done", "⚠ Stopped at " + nf(FS.got) + " of " + nf(FS.total) + " EMI log rows: " + FS.fatal + "." + rest + " The rows read so far are kept." + tIn(FS.t0));
            return fin("done", "⚡ Read " + nf(FS.got) + (FS.total > FS.got ? " of " + nf(FS.total) : "") + " EMI log rows" + (FS.miss ? " · ⚠ vWork didn't answer for " + (FS.gaps && FS.gaps.length ? "Request Time " + FS.gaps.slice(0, 3).join(", ") + (FS.gaps.length > 3 ? " and " + (FS.gaps.length - 3) + " more spans" : "") + " — read those times again" : FS.miss + " pages — read the same dates again") + " (" + (FS.why || "no answer") + ")." : "") + (X.trunc ? " (limit of " + ROWMAX.toLocaleString("en-IN") + " rows — narrow the dates)" : "") + (S.cf && S.cf.length ? " · filtered in the BI app: " + S.cf.join(", ") : "") + tIn(FS.t0));
          }
          X.heads = FS.heads; X.rows = FS.rows; X.trunc = !!FS.trunc; S.total = FS.total; S.full = 1; save(S); return fin("done", "⚡ Read " + X.rows.length + (FS.total > 0 ? " of " + FS.total : "") + " EMI log rows" + (FS.miss ? " (" + FS.miss + " pages didn't answer)" : "") + (X.trunc ? " (limit of " + (ROWMAX < 1e9 ? ROWMAX.toLocaleString("en-IN") + " rows" : "the size") + " — narrow the dates)" : "") + (S.cf && S.cf.length ? " · filtered in the BI app: " + S.cf.join(", ") : ""));
        }
        if (FS && FS.on && FS.err) { FS.on = 0; S.slow = 1; save(S); }
        if (busy()) { if (since() > 60) return fin(X.rows.length ? "done" : "err", "vWork stopped loading"); return out({ s: "run", pct: 40, msg: "Loading…" }); }
        var t = tableEl();
        if (!t) { if (/set more filter criteria/i.test(qa("body").map(txt).join(" "))) return fin("err", "vWork needs a filter: give a Request Time range or IMEIs"); if (since() > 30) return fin(X.rows.length ? "done" : "err", X.rows.length ? "Read " + X.rows.length + " rows" : "No EMI log list on the screen"); return out({ s: "run", pct: 40, msg: "Waiting for the list…" }); }
        if (!S.wide) { widen(); S.wide = 1; save(S); return out({ s: "run", pct: 41, msg: "Widening Request / Response Parameters…" }); }
        if (S.pgWait) { if (since() < 2) return out({ s: "run", pct: 42, msg: "Opening page " + (S.pages + 1) + "…" }); S.pgWait = 0; var sc0 = scroller(t); if (sc0) { sc0.scrollTop = 0; try { sc0.dispatchEvent(new Event("scroll")); } catch (x) { } } save(S); return out({ s: "run", pct: 42, msg: "Reading page " + (S.pages + 1) + "…" }); }
        var R = readTable(t), full = fillFull(R); if (full) S.full = (S.full || 0) + 1;
        if (!S.slow && !S.fastTry && W.__biElogReq && R.rows.length && R.heads.length) { S.fastTry = 1; save(S); startFast(R.heads, R.rows); return out({ s: "run", pct: 43, msg: "⚡ Fast read starting…" }); }
        var cutN = R.rows.filter(function (r) { return r.some(function (c) { return /(…|\.\.\.)$/.test(c); }); }).length; S.cutN = (S.cutN || 0) + (full ? 0 : cutN);
        if (!X.heads.length) X.heads = R.heads;
        var HL = R.heads.map(function (h) { return String(h).toLowerCase(); }), skip = HL.map(function (h) { return /request\s*param|response\s*param/.test(h); });
        var added = 0; R.rows.forEach(function (r) {   // same log row seen again while scrolling: keep one (the fuller text)
          var k = JSON.stringify(r.filter(function (_, i) { return !skip[i]; })), j = X.seen[k];
          if (j != null) { if (JSON.stringify(r).length > JSON.stringify(X.rows[j - 1]).length) X.rows[j - 1] = r; return; }
          X.size += JSON.stringify(r).length; if (X.size > CAP || X.rows.length >= ROWMAX) { X.trunc = true; return; } X.rows.push(r); X.seen[k] = X.rows.length; added++;
        });
        var msg0 = function (m) { return out({ s: "run", pct: Math.min(95, 42 + Math.round(50 * (S.total > 0 ? X.rows.length / S.total : S.pages / 20))), msg: m + " · " + X.rows.length + (S.total > 0 ? " of " + S.total : "") + " rows read" }); };
        // vWork shows the rows in a scrolling box (only the visible ones are on the page): scroll it down and keep reading
        var sc = scroller(t);
        if (!X.trunc && sc && sc.scrollTop + sc.clientHeight < sc.scrollHeight - 4) { sc.scrollTop = Math.min(sc.scrollHeight, sc.scrollTop + Math.max(160, Math.round(sc.clientHeight * 0.8))); try { sc.dispatchEvent(new Event("scroll")); } catch (x) { } S.idle = 0; save(S); return msg0("Scrolling the list"); }
        if (!X.trunc && (added || ((S.idle = (S.idle || 0) + 1) < 3 && S.total > 0 && X.rows.length < S.total))) { if (added) S.idle = 0; save(S); return msg0("Loading more rows"); }   // more rows may load at the end of the list
        S.idle = 0; S.pages++; save(S);
        var nb = nextBtn();
        if (!nb || S.pages >= S.max || X.trunc || (S.total > 0 && X.rows.length >= S.total)) return fin("done", "Read " + X.rows.length + (S.total > 0 ? " of " + S.total : "") + " EMI log rows" + (S.pages > 1 ? " from " + S.pages + " pages" : "") + (S.cutN ? " · ⚠ " + S.cutN + " rows still cut (…) on screen" : " · full Request / Response text") + (S.cf && S.cf.length ? " · filtered in the BI app: " + S.cf.join(", ") : "") + (X.trunc ? " (limit of " + (ROWMAX < 1e9 ? ROWMAX.toLocaleString("en-IN") + " rows" : "the size") + " — narrow the time range)" : ""));
        tap(nb); S.t0 = S.tick; S.pgWait = 1; save(S);
        return out({ s: "run", pct: Math.min(95, 42 + S.pages * 2), msg: "Reading page " + (S.pages + 1) + (S.total > 0 ? " · " + S.total + " rows in vWork" : "") + " · " + X.rows.length + " read" });
      }
      return out({ s: "run", pct: 50, msg: "Working…" });
    } catch (e) { return out({ s: "run", msg: "…" + String(e && e.message || e).slice(0, 80) }); }
  };
})();
