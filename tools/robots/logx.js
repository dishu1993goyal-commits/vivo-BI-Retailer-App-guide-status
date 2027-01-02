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
