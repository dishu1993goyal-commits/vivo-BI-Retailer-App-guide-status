/* vivo BI · 📜 API logs from the old IMEI Query System (in-transfer.vivo.xyz → Imeis Query → Imei Opera Logs).
   Runs inside the portal page. On the login page it fills the user ID + password saved on this phone (if any) — the captcha is
   always typed by the person. Then: Imeis Query → Imei Opera Logs → fills username · operatemethod · createdtime (from–to) · imei
   exactly like the person would → Search → reads EVERY page of the result (straight from the portal's own list service when it
   can, else page by page from the screen). It only reads: nothing is changed, unblocked, uploaded or exported.
   Called about once a second: window.__biIlogRun(job), job = { id, mode: "ilog", f: { username, method, from, to, imeis: [] }, max }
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
      var unb = UNB.test(api), sn = soapNum(res, "Status|ResponseCode|ReturnCode|ResultCode|Result|Flag|State"), cn = soapNum(res, "code"); x.code = sn != null ? "Status " + sn : cn != null ? "code " + cn : "";
      if (!res) x.st = "nores"; else if (sn === "-1") x.st = "fail"; else if (sn != null) x.st = sn === (unb ? "0" : "1") ? "ok" : "fail";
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
    if (x.st === "fail") x.err = M.length ? M.join(" · ") : x.ec || (res ? clean(res).slice(0, 600) : "") || x.code; else x.msg = M.join(" · ");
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
  function dec(cx) {
    var pick = function (ix) { return ix.map(function (i) { return cx.blk[i]; }); }, n = cx.n, X = { n: n, cx: cx, DC: {} }, col = 0, off = 0, V = COL.map(function (c) { var a = new c[1](n); X[c[0]] = a; return new Uint8Array(a.buffer); });
    return unz(pick(cx.cols), function (u) { var p = 0; while (p < u.length && col < V.length) { var d = V[col], m = Math.min(u.length - p, d.length - off); d.set(u.subarray(p, p + m), off); p += m; off += m; if (off >= d.length) { col++; off = 0; } } }).then(function () {
      var D2 = []; return unz(pick(cx.dict), function (u) { D2.push(u); }).then(function () { return new Blob(D2).text(); });
    }).then(function (t2) {
      var J = JSON.parse(t2); X.N = J.N; X.xi = J.xi || {};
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
  return { pool: function () { return !!pool(); }, clean: clean, one: one, msgs: msgs, Enc: Enc, dec: dec, can: can, secs: secs, tstr: tstr, ist: ist, plain: plain, zoff: zoff, tparts: tparts, pj: pj, REQ: REQ, luhn: luhn };
})();
  /*@@LOGXEND*/
  function tIn(t0) { var s = Math.round((Date.now() - (t0 || Date.now())) / 1000); return " · in " + (s >= 60 ? Math.floor(s / 60) + " min " + (s % 60) + " s" : s + " s"); }   // ⏱ how long the read took
  var W = window, KEY = "__biilog";
  function docs() { var L = [document]; (function walk(w) { for (var i = 0; i < w.frames.length; i++) { try { var d = w.frames[i].document; if (d && d.body) { L.push(d); walk(w.frames[i]); } } catch (e) { } } })(W); return L; }
  function vis(e) { try { var r = e.getBoundingClientRect(); if (!(r.width > 0 && r.height > 0)) return false; var s = (e.ownerDocument.defaultView || W).getComputedStyle(e); return s.visibility !== "hidden" && s.display !== "none"; } catch (x) { return false; } }
  function txt(e) { return String((e && (e.innerText || e.textContent || e.value)) || "").replace(/\s+/g, " ").trim(); }
  function tap(e) { try { e.scrollIntoView({ block: "center" }); } catch (x) { } ["mousedown", "mouseup"].forEach(function (t) { try { e.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: e.ownerDocument.defaultView })); } catch (x) { } }); try { e.click(); } catch (x) { } }
  function setv(el, v) { var w = el.ownerDocument.defaultView || W, P = el.tagName === "TEXTAREA" ? w.HTMLTextAreaElement.prototype : el.tagName === "SELECT" ? w.HTMLSelectElement.prototype : w.HTMLInputElement.prototype; try { Object.getOwnPropertyDescriptor(P, "value").set.call(el, v); } catch (x) { el.value = v; } el.dispatchEvent(new w.Event("input", { bubbles: true })); el.dispatchEvent(new w.Event("change", { bubbles: true })); }
  function find(re, root) { var best = null; (root ? [root] : docs()).forEach(function (d) { [].forEach.call(d.querySelectorAll("a,span,div,li,button,td,label,b"), function (e) { var t = txt(e); if (t.length < 40 && re.test(t) && vis(e) && (!best || best.contains(e))) best = e; }); }); return best; }
  function load() { try { return JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch (e) { return null; } }
  function save(S) { try { sessionStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }
  function out(o) { return JSON.stringify(o); }
  function busy() { return docs().some(function (d) { return [].some.call(d.querySelectorAll(".datagrid-mask,.datagrid-mask-msg,.panel-loading,.loading"), vis); }); }
  var CAP = 4500000, ROWMAX = 1e9, FULLMAX = 50000, BIGOK = false;   // normal: ~4.5 MB in one piece. Big reads (new app / helper): up to 70 lakh rows — over 50,000 they come back packed (LOGX)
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


  // ---------- login: user ID + password saved on this phone are filled in; the captcha is always the person's ----------
  function loginPage(job) {
    var pw = null; docs().forEach(function (d) { if (!pw) pw = [].filter.call(d.querySelectorAll("input[type=password]"), vis)[0] || null; });
    if (!pw) return null;
    var d = pw.ownerDocument, ins = [].filter.call(d.querySelectorAll("input"), function (i) { return vis(i) && /^(text|email|tel|number|)$/i.test(i.type || "") && !i.readOnly && !i.disabled; });
    var us = ins.filter(function (i) { return i.compareDocumentPosition(pw) & 4; }); us = us[us.length - 1] || null;
    var f = job && job.fill;
    if (f && f.p && !pw.value) { if (us && f.u && !us.value) setv(us, f.u); setv(pw, f.p); }
    return { s: "login", u: us ? us.value : "", p: pw.value, cap: true };
  }
  // ---------- the search form (Imei Opera Logs tab): its label cells → the field next to them ----------
  function formDoc() { var hit = null; docs().forEach(function (d) { if (hit) return; var l = [].filter.call(d.querySelectorAll("td,th,label,span"), function (e) { return vis(e) && /^operatemethod\s*[:：]?$/i.test(txt(e)); })[0]; if (l) hit = d; }); return hit; }
  function cellOf(d, re) {   // the cell right after the label (EasyUI forms are tables: label td · field td)
    var l = [].filter.call(d.querySelectorAll("td,th,label,span"), function (e) { return vis(e) && re.test(txt(e)) && !e.querySelector("input,textarea,select"); })[0];
    if (!l) return null; var c = l.closest("td,th") || l, n = c.nextElementSibling;
    while (n && !n.querySelector("input,textarea,select")) n = n.nextElementSibling;
    return n || (c.parentElement && c.parentElement.querySelector("input,textarea,select") ? c.parentElement : null);
  }
  function setField(cell, v, kind) {   // EasyUI keeps its own copy of the value: use its own setValue when it is there
    if (!cell) return false;
    var w = cell.ownerDocument.defaultView || W, jq = w.jQuery || w.$, ok = false;
    var orig = [].filter.call(cell.querySelectorAll("input,select,textarea"), function (e) { return /(combobox|combo|datebox|datetimebox|textbox|numberbox)-f/.test(e.className); });
    orig.forEach(function (o, i) {
      var val = Array.isArray(v) ? v[i] : v; if (val == null) return;
      try {
        if (!jq) throw 0;
        if (/combobox-f/.test(o.className)) { var data = []; try { data = jq(o).combobox("getData") || []; } catch (x) { } var opt = jq(o).combobox("options") || {}, vf = opt.valueField || "value", tf = opt.textField || "text"; var m = data.filter(function (r) { return String(r[tf]).toLowerCase() === String(val).toLowerCase() || String(r[vf]).toLowerCase() === String(val).toLowerCase(); })[0]; jq(o).combobox("setValue", m ? m[vf] : val); }
        else if (/datetimebox-f/.test(o.className)) jq(o).datetimebox("setValue", val);
        else if (/datebox-f/.test(o.className)) jq(o).datebox("setValue", val);
        else if (/numberbox-f/.test(o.className)) jq(o).numberbox("setValue", val);
        else if (/combo-f/.test(o.className)) jq(o).combo("setValue", val).combo("setText", val);
        else jq(o).textbox("setValue", val);
        ok = true;
      } catch (x) { }
    });
    if (ok) return true;
    var plain = [].filter.call(cell.querySelectorAll("textarea,select,input:not([type=hidden]):not([type=file]):not([type=button])"), vis);   // ordinary fields
    plain.forEach(function (e, i) { var val = Array.isArray(v) ? v[i] : v; if (val == null) return; if (e.tagName === "SELECT") { var o = [].filter.call(e.options, function (x) { return x.text.toLowerCase() === String(val).toLowerCase() || x.value === val; })[0]; if (o) setv(e, o.value); } else setv(e, val); ok = true; });
    return ok;
  }
  // ---------- reading: the portal's own list service (all rows at once) or the screen, page by page ----------
  function gridEl(d) { var w = d.defaultView, jq = w && (w.jQuery || w.$); if (!jq) return null; var g = [].filter.call(d.querySelectorAll("table.datagrid-f"), function () { return true; })[0]; return g ? { g: g, jq: jq } : null; }
  function colsOf(G) { var heads = []; try { var o = G.jq(G.g).datagrid("options"); [].concat(o.frozenColumns || [], o.columns || []).forEach(function (row) { (row || []).forEach(function (c) { if (c && c.field && !c.checkbox && !c.hidden) heads.push({ f: c.field, t: String(c.title || c.field).replace(/<[^>]+>/g, "") }); }); }); } catch (e) { } return heads; }
  function screenRows(d) {   // the visible page: EasyUI splits columns over two views, joined by row index
    var heads = [], by = {};
    [].forEach.call(d.querySelectorAll(".datagrid-header td[field]"), function (td) { var f = td.getAttribute("field"), t = txt(td); if (f && t && !/ck|checkbox/i.test(f) && !heads.some(function (h) { return h.f === f; })) heads.push({ f: f, t: t }); });
    [].forEach.call(d.querySelectorAll(".datagrid-body td[field]"), function (td) { var tr = td.closest("tr"), i = tr && tr.getAttribute("datagrid-row-index"); if (i == null) return; var f = td.getAttribute("field"), cell = td.querySelector(".datagrid-cell") || td; (by[i] = by[i] || {})[f] = cell.getAttribute("title") || txt(cell); });
    return { heads: heads, rows: Object.keys(by).sort(function (a, b) { return a - b; }).map(function (i) { return by[i]; }) };
  }
  function tzDiag(D) { var h = (D.heads || []).filter(isTimeH)[0], r0 = h && D.ts0 != null ? D.ts0 : h && D.rows[0] ? D.rows[0][h.f] : ""; return { fast: !!D.api, err: "", keys: [], tz: "ist", ts: String(r0 == null ? "" : r0).slice(0, 40), zo: D.zo || 0 }; }   // 🕒 how the portal writes the times (kept with the read)
  function isTimeH(h) { var s = h.t + " " + h.f; return /time|date/i.test(s) && !/cost|elapsed|duration|use\s*time|usetime|took|spend/i.test(s); }
  // 🕒 how many minutes the service's plain times must move to read like the portal's own screen (0 when the screen can't tell); epoch / UTC times need none
  function zoneOf(d, H, L) {
    try {
      var R = screenRows(d).rows.slice(0, 50), tf = H.filter(isTimeH).map(function (h) { return h.f; }), im = (H.filter(function (h) { return /imei/i.test(h.t + " " + h.f); })[0] || {}).f, dg = function (v) { return String(v == null ? "" : v).replace(/\s/g, ""); }, P = [];
      var pair = function (r, o) { tf.forEach(function (f) { if (r[f] && o[f] != null && o[f] !== "") P.push([r[f], o[f]]); }); };
      R.forEach(function (r, i) { var o = L[i]; if (o && (!im || dg(r[im]) === dg(o[im]))) pair(r, o); });   // the same first rows, in the same order
      if (P.length < 2 && im) { var by = {}; L.forEach(function (o) { var k = dg(o[im]); (by[k] = by[k] || []).push(o); }); R.forEach(function (r) { var C = by[dg(r[im])]; if (C && C.length === 1) pair(r, C[0]); }); }
      return LOGX.zoff(P);
    } catch (e) { return 0; }
  }
  function nextBtn(d) { var n = null; [].forEach.call(d.querySelectorAll(".pagination-next"), function (e) { var a = e.closest("a,.l-btn") || e; if (vis(a)) n = a; }); if (!n || /disabled/.test(n.className) || n.closest(".l-btn-disabled")) return null; return n; }
  function pageSig(d) { var i = d.querySelector(".pagination-num"), x = d.querySelector(".pagination-info"); return (i ? i.value : "") + "|" + (x ? txt(x) : ""); }
  function totalOf(d) { var n = -1; [].forEach.call(d.querySelectorAll(".pagination-info"), function (x) { var m = txt(x).match(/of\s+([\d,]+)/i) || txt(x).match(/([\d,]+)\s*(items|records|条)/i); if (m) n = +m[1].replace(/,/g, ""); }); return n; }
  function tips() { var hit = null; docs().forEach(function (d) { [].forEach.call(d.querySelectorAll(".messager-window,.window"), function (w) { if (hit || !vis(w)) return; var b = w.querySelector(".messager-body"); if (!b) return; var ok = [].filter.call(w.querySelectorAll("a,button,span.l-btn-text"), function (e) { return vis(e) && /^(ok|确定)$/i.test(txt(e)); })[0]; hit = { text: txt(b), ok: ok }; }); }); if (hit && hit.ok) tap(hit.ok.closest("a,button") || hit.ok); return hit; }
  function cut(v) { v = v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v); return v.length > 12000 ? v.slice(0, 12000) + "…" : v; }

  W.__biIlogRun = function (job) {
    try {
      BIGOK = bigOn(job) && !!job.pk; CAP = bigOn(job) ? 45000000 : 4500000; ROWMAX = BIGOK ? Math.min(7000000, Math.max(1000, +job.rows || 7000000)) : bigOn(job) ? 50000 : 1e9;
      var M = W.__biIlogDone; if (M && (!job || !job.mode || job.id === M.id)) return outDone(M, job);   // finished: the full answer stays in this window
      var S = load();
      if (job && job.mode === "ilog" && (!S || S.id !== job.id)) { S = { id: job.id, f: job.f || {}, max: Math.max(1, Math.min(400, job.max || 200)), st: "nav", tick: 0, t0: 0, tries: 0 }; save(S); W.__biIlogData = null; }
      if (!S) return out({ s: "err", msg: "No job" });
      if (S.done) return outDone(S.done, job);
      var D = W.__biIlogData || (W.__biIlogData = { heads: [], rows: [], seen: {}, size: 0, trunc: false, fetching: false, err: "" });
      var fin = function (s, msg) {
        if (D.cx) {   // packed: over 50,000 rows
          S.done = { s: s, mode: "ilog", id: S.id, msg: msg, heads: D.heads.map(function (h) { return h.t; }), rows: [], cx: D.cx, total: Math.max(D.total || 0, D.cx.n), trunc: D.trunc, f: S.f, diag: tzDiag(D) }; W.__biIlogDone = S.done;
          try { sessionStorage.setItem(KEY, JSON.stringify({ id: S.id, done: { s: s, mode: "ilog", id: S.id, msg: msg + " (open the tool again to see them)", heads: [], rows: [] } })); } catch (e) { }
          return outDone(S.done, job);
        }
        var TM = D.heads.map(function (h) { return isTimeH(h); }), heads = D.heads.map(function (h) { return h.t; }), rows = D.rows.map(function (r) { return D.heads.map(function (h, j) { return cut(TM[j] ? LOGX.ist(r[h.f], D.zo || 0) : r[h.f]); }); });   // 🕒 times in India time
        S.done = { s: s, mode: "ilog", id: S.id, msg: msg, heads: heads, rows: rows, total: D.total || rows.length, trunc: D.trunc, f: S.f, diag: tzDiag(D) }; W.__biIlogDone = S.done;
        try { sessionStorage.setItem(KEY, JSON.stringify({ id: S.id, done: { s: s, mode: "ilog", id: S.id, msg: msg + " (open the tool again to see them)", heads: [], rows: [] } })); } catch (e) { }
        return outDone(S.done, job);
      };
      if (job && job.stop) { if (D.big && !D.allDone) { D.stop = 1; return out({ s: "run", pct: 97, msg: "Stopping — packing the " + (D.got || 0).toLocaleString("en-IN") + " rows read so far…" }); } return fin("stopped", "Stopped — " + (D.cx ? D.cx.n : D.rows.length).toLocaleString("en-IN") + " log rows read"); }
      var lg = loginPage(job); if (lg) return out(lg);
      S.tick++; save(S);
      var since = function () { return S.tick - S.t0; }, step = function (st) { S.st = st; S.t0 = S.tick; save(S); };
      if (S.tick > (D.big ? 3600 : 900)) return fin(D.rows.length ? "done" : "err", D.rows.length ? "Read " + D.rows.length + " rows (time limit)" : "The portal took too long");
      var fd = formDoc();
      if (S.st === "nav") {   // Imeis Query → Imei Opera Logs
        if (fd) { step("fill"); return out({ s: "run", pct: 10, msg: "Imei Opera Logs open" }); }
        var lk = find(/^imei\s*opera\s*logs?$/i);
        if (lk && since() % 4 === 0) { tap(lk.closest("a,li,div") || lk); return out({ s: "run", pct: 6, msg: "Opening Imei Opera Logs…" }); }
        var grp = find(/^imeis?\s*query$/i); if (grp && !lk && since() % 4 === 1) tap(grp);
        if (since() > 45) return fin("err", "Couldn't find Imeis Query → Imei Opera Logs on the portal (does this login have it?)");
        return out({ s: "run", pct: 4, msg: "Opening Imeis Query…" });
      }
      if (!fd) { if (since() > 30) return fin("err", "The Imei Opera Logs page closed"); return out({ s: "run", pct: 12, msg: "Waiting for Imei Opera Logs…" }); }
      if (S.st === "fill") {
        if (busy()) return out({ s: "run", pct: 12, msg: "Loading…" });
        var f = S.f, notes = [];
        if (!setField(cellOf(fd, /^user\s*name\s*[:：]?$/i), f.username || "") && f.username) notes.push("username");
        if (!setField(cellOf(fd, /^operate\s*method\s*[:：]?$/i), f.method || "") && f.method) notes.push("operatemethod");
        if ((f.from || f.to) && !setField(cellOf(fd, /^created\s*time\s*[:：]?$/i), [f.from || "", f.to || ""])) notes.push("createdtime");
        if (!setField(cellOf(fd, /^imei\s*[:：]?$/i), (f.imeis || []).join(",")) && (f.imeis || []).length) notes.push("imei");
        S.notes = notes; step("search");
        return out({ s: "run", pct: 18, msg: "Filters typed" + (notes.length ? " (couldn't type: " + notes.join(", ") + " — those are filtered in the BI app instead)" : "") });
      }
      if (S.st === "search") {
        var sb = [].filter.call(fd.querySelectorAll("a,button,span"), function (e) { return vis(e) && /^search$/i.test(txt(e)); })[0];
        if (!sb) { if (since() > 10) return fin("err", "No Search button on Imei Opera Logs"); return out({ s: "run", pct: 20, msg: "Looking for Search…" }); }
        tap(sb.closest("a,button") || sb); step("wait"); return out({ s: "run", pct: 24, msg: "Searching…" });
      }
      if (S.st === "wait") {
        var tp = tips(); if (tp && tp.text) { S.tip = tp.text; save(S); }
        if (since() < 2 || busy()) { if (since() > 90) return fin("err", "The portal didn't answer the search"); return out({ s: "run", pct: 28, msg: "Searching…" }); }
        D.total = totalOf(fd); step("fetch");
      }
      if (S.st === "fetch") {   // the list service the grid itself uses: same filters, big pages
        var G = gridEl(fd);
        if (!G || D.err === "noapi") { step("screen"); return out({ s: "run", pct: 32, msg: "Reading the screen page by page…" }); }
        if (!D.fetching && !D.api) {
          var o = {}; try { o = G.jq(G.g).datagrid("options"); } catch (e) { }
          if (!o.url) { D.err = "noapi"; return out({ s: "run", pct: 30, msg: "Reading the screen…" }); }
          D.heads = colsOf(G); D.api = { url: o.url, method: (o.method || "post").toUpperCase(), q: Object.assign({}, o.queryParams || {}), sort: o.sortName, order: o.sortOrder }; D.page = 1; D.size = 500;
        }
        if (!D.fetching && !D.fast) {   // ⚡ page 1 tells the total and the real page size, then the rest go 6 at a time
          D.fast = 1; D.fetching = true; D.t0 = Date.now();
          var X0 = G.jq.ajaxSettings && G.jq.ajaxSettings.xhr, ownX = function () { var x = X0 ? X0() : new XMLHttpRequest(), o = x.open; x.open = function () { var r = o.apply(x, arguments); try { x.__biOwn = 1; if (x.__bi) x.__bi.mine = 1; } catch (e) { } return r; }; return x; };   // 🚫 the reader's own pages are not copied again by the page's watchers
          var ask = function (pg, sz, q2) { var data = Object.assign({}, D.api.q, q2 || {}, { page: pg, rows: sz }); if (D.api.sort) { data.sort = D.api.sort; data.order = D.api.order; } return new Promise(function (res, rej) { G.jq.ajax({ url: D.api.url, type: D.api.method, data: data, dataType: "json", timeout: 90000, xhr: ownX }).done(function (r) { res(r); }).fail(function () { rej(); }); }); };
          var listOf = function (r) { return Array.isArray(r) ? r : (r && (r.rows || r.data || r.list)) || []; };
          var slim = function (L) { if (ROWMAX < 1e9) L.forEach(function (o) { if (o && typeof o === "object") for (var k in o) { var v = o[k]; if (v != null && typeof v === "object") v = JSON.stringify(v); if (typeof v === "string" && v.length > 12000) o[k] = v.slice(0, 12000) + "…"; } }); return L; };
          var addHeads = function (L) { if (!D.heads.length && L[0]) D.heads = Object.keys(L[0]).map(function (k) { return { f: k, t: k }; }); if (L[0]) Object.keys(L[0]).forEach(function (k) { if (!D.heads.some(function (h) { return h.f === k; }) && /resp|result|return|status|msg|error|code/i.test(k)) D.heads.push({ f: k, t: k }); }); };
          var SZ = BIGOK ? 5000 : 2000, pages = {};   // ⚡ big reads ask for 5,000 rows a page (the portal may answer fewer: then its own page size is used)
          // 📦 over 50,000 rows: every page is packed at once (IMEI, partner, API, time, status, exact error …), the whole request / response kept for the failed ones first
          // ⚡ a long period, one day at a time: the portal sorts and counts all the rows of the period again for EVERY page it is asked (55 lakh rows →
          // minutes a page). A day is a small query, so each page comes back at once, and many days are read side by side.
          // Exact: the days join without a gap; a row at exactly midnight that two days both give is taken once; at the end the rows read are checked
          // against the portal's own total. Days are used only when the filter has two plain dates and the times in the rows can be read.
          var DRX = /^(\d{4})-(\d{2})-(\d{2})(?:([ T])(\d{2}):(\d{2})(?::(\d{2}))?)?$/, ymd = function (t) { return new Date(t).toISOString().slice(0, 10); };
          var rk = function (v) { var m = String(v == null ? "" : v).match(/^\s*(\d{4})\D(\d{1,2})\D(\d{1,2})(?:[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:[.,](\d+))?)?/); if (!m) return null; var p = function (x) { return ("0" + (x || 0)).slice(-2); }; return { k: m[1] + p(m[2]) + p(m[3]) + p(m[4]) + p(m[5]) + p(m[6]), f: !!(m[7] && +m[7]) }; };   // a row's own time as YYYYMMDDhhmmss (+ a fraction of a second?)
          var byDay = function (first, E, add, K, plain) {   // plain() = the page-by-page read (when the days can't be used after all)
            var q = D.api.q, ks = Object.keys(q).filter(function (k) { return DRX.test(String(q[k] == null ? "" : q[k]).trim()); });
            if (ks.length !== 2 || !K.t || !first.length || !rk(first[0][K.t]) || D.total < 3 * SZ || D.total % 10000 === 0) return false;
            var a = String(q[ks[0]]).trim(), b = String(q[ks[1]]).trim(), kf = ks[0], kt = ks[1]; if (a > b) { var t = a; a = b; b = t; kf = ks[1]; kt = ks[0]; } if (a.length !== b.length || a.slice(0, 10) === b.slice(0, 10)) return false;
            var m = a.match(DRX), sep = m[4] || " ", tl = a.length - 10, mid = function (d) { return tl ? d + sep + "00:00:00".slice(0, tl - 1) : d; }, d0 = Date.parse(a.slice(0, 10) + "T00:00:00Z"), d1 = Date.parse(b.slice(0, 10) + "T00:00:00Z");
            if (!(d1 > d0) || (d1 - d0) / 864e5 > 1200) return false;
            var go = function (whole) {   // whole = the portal reads "to" as the whole day: days [d, d]; else the days join at midnight [d, d+1]
              var B = []; if (whole) { for (var d = d1; d >= d0; d -= 864e5) B.push({ f: ymd(d), t: ymd(d) }); }
              else { var L = [a]; for (var d2 = d0 + 864e5; d2 <= d1; d2 += 864e5) { var x = mid(ymd(d2)); if (x > a && x < b) L.push(x); } L.push(b); for (var i = L.length - 2; i >= 0; i--) B.push({ f: L[i], t: L[i + 1], ef: i > 0 ? rk(L[i]).k : null, et: i < L.length - 2 ? rk(L[i + 1]).k : null }); }   // newest day first
              var EDGE = {}, SEEN = {}, Q = [], lv = 0, ended = 0, PAR = 12, nd = 0, SZD = SZ >= 5000 ? 10000 : SZ;   // a day asks for 10,000 rows a page (the portal's own smaller page is kept when it answers fewer)
              D.days = B.length; D.dayN = 0; D.got = 0; D.rd = 0; D.tot0 = D.total;
              var take = function (P, L) {   // a day's page: rows at exactly the joining midnight are kept aside (the next day gives them too)
                if (P.et || P.ef) { var keep = []; L.forEach(function (o) { var r = rk(o[K.t]), j; if (r && !r.f && P.et && r.k === P.et) { (EDGE[P.et] = EDGE[P.et] || []).push(o); return; } if (r && !r.f && P.ef && r.k === P.ef) { j = JSON.stringify(o); (SEEN[P.ef] = SEEN[P.ef] || {})[j] = 1; } keep.push(o); }); L = keep; }
                add(L); D.rd += L.length;
              };
              var finish = function () {
                if (ended) return; ended = 1;
                Object.keys(EDGE).forEach(function (k) { var S0 = SEEN[k] || {}, L = EDGE[k].filter(function (o) { return !S0[JSON.stringify(o)]; }); if (L.length) add(L); });   // midnight rows the next day didn't give: taken here
                if (E.q !== D.tot0 && !D.stop && !D.trunc) D.cntWarn = E.q; if (E.q > D.total) D.total = E.q;   // ✔ the rows read against the portal's own total
                E.done().then(function (h) { D.cx = h; D.fetching = false; D.allDone = true; }, function () { D.err = "noapi"; D.fetching = false; });
              };
              var job = function (P, pg) { lv++; var tr = 0, sz = pg === 1 ? SZD : P.sz, run = function () { ask(pg, sz, (function () { var o = {}; o[kf] = P.f; o[kt] = P.t; return o; })()).then(function (r) {
                  lv--; var L = listOf(r);
                  if (pg === 1) { P.n = r && r.total != null ? +r.total : -1; nd++; D.dayN = nd; P.sz = sz; if (L.length < sz && P.n > L.length) { P.sz = L.length; SZD = Math.min(SZD, L.length); } P.open = P.n < 0 || (P.n >= 10000 && P.n % 10000 === 0); P.N = P.open ? (L.length < P.sz ? 1 : 2) : Math.ceil(P.n / P.sz); var fr = []; for (var g = P.N; g >= 2; g--) fr.push([P, g]); Q = fr.concat(Q); }
                  else if (P.open && L.length >= P.sz && pg >= P.N) { P.N = pg + 1; Q.unshift([P, pg + 1]); }   // the portal stopped counting: read on until a short page
                  take(P, L); pump();
                }, function () { if (pg === 1 && sz > SZ) { SZD = sz = SZ; return run(); } if (++tr < 4 && !D.stop) return setTimeout(run, 900 * tr); lv--; D.miss = (D.miss || 0) + 1; if (pg === 1) { nd++; D.dayN = nd; } pump(); }); }; run(); };
              var pump = function () { while (lv < PAR && Q.length && !D.stop && E.q < ROWMAX) { var j = Q.shift(); job(j[0], j[1]); } if (!lv && (!Q.length || D.stop || E.q >= ROWMAX)) { if (Q.length && !D.stop) D.trunc = true; finish(); } };
              B.forEach(function (P) { Q.push([P, 1]); }); pump(); return true;
            };
            if (tl) return go(false);   // dates with a time of day: the days join at midnight
            // dates only: does the portal read "to" as the whole day? One small ask for the newest row's own day tells
            var dn = rk(first[0][K.t]).k, dN = dn.slice(0, 4) + "-" + dn.slice(4, 6) + "-" + dn.slice(6, 8); if (dN < a || dN > b) return false;
            D.dayProbe = 1; var o2 = {}; o2[kf] = dN; o2[kt] = dN;
            var tries = 0, probe = function () { ask(1, 20, o2).then(function (r) { var L = listOf(r), whole = L.some(function (o) { var x = rk(o[K.t]); return x && x.k.slice(0, 8) === dn.slice(0, 8) && x.k.slice(8) !== "000000"; }); go(whole); }, function () { if (++tries < 3) return setTimeout(probe, 900 * tries); D.dayProbe = 0; plain(); }); }; probe();
            return true;
          };
          var packAll = function (first) {
            var ks = D.heads, fk = function (re, not) { var h = ks.filter(function (x) { return (re.test(x.t) || re.test(x.f)) && !(not && (not.test(x.t) || not.test(x.f))); })[0]; return h ? h.f : null; };
            var K = { im: fk(/^imei\s*1?$/i) || fk(/imei/i), u: fk(/^user\s*name$|^username$|^company/i), m: fk(/^operate\s*method$|^operatemethod$|^method$/i), t: fk(/^created?\s*time$|^createdtime$|^create_?time$/i) || fk(/time|date/i), q: fk(/^request|^param/i), r: fk(/^response|^result|^return/i), du: fk(/cost|elapsed|duration|use\s*time|usetime/i) };
            var E = new LOGX.Enc("old", job && job.parts ? {} : { max: 8e7 }), sv = function (v) { return v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v); };
            var add = function (L1) { var A = [], m = Math.min(L1.length, Math.max(0, ROWMAX - E.q)); if (m < L1.length) D.trunc = true; for (var i = 0; i < m; i++) { var o = L1[i], tv = sv(o[K.t]); tv = LOGX.ist(tv, D.zo || 0); var du = K.du ? parseFloat(sv(o[K.du])) : NaN; A.push({ imei: sv(o[K.im]), partner: sv(o[K.u]), api: sv(o[K.m]), time: tv, req: sv(o[K.q]), res: K.r ? sv(o[K.r]) : "", dur: isNaN(du) ? null : /ms/i.test(K.du) || du > 60 ? du / 1000 : du }); } E.feed(A); D.got = E.q; };   // ⚡ the whole page at once (worked out on the other processor cores when the page allows it)
            D.big = 1; var open = D.total % 10000 === 0, N1 = Math.ceil((open ? ROWMAX : Math.min(D.total, ROWMAX)) / SZ), nx = 2, lv = 0, ended = 0;   // exactly 10,000 / 50,000 …: the portal may have stopped counting there → read on until a page comes back short
            var OQ = {}, OF = 1, fl = function () { while (OQ[OF + 1]) { OF++; add(OQ[OF]); delete OQ[OF]; } if (E.q > D.total) D.total = E.q; };   // pages go in in the portal's own order (several at once on the way)
            var end = function () { if (ended) return; ended = 1; E.done().then(function (h) { D.cx = h; D.fetching = false; D.allDone = true; }, function () { D.err = "noapi"; D.fetching = false; }); };
            var pump1 = function () {
              while (lv < 16 && nx <= N1 && !D.stop && E.q < ROWMAX) (function (pg) { lv++; var tr = 0, go = function () { ask(pg, SZ).then(function (r2) { var L2 = listOf(r2); lv--; D.rd = (D.rd || 0) + L2.length; if (open && L2.length < SZ) N1 = Math.min(N1, pg); OQ[pg] = L2; fl(); pump1(); }, function () { if (++tr < 4 && !D.stop) return setTimeout(go, 900 * tr); D.miss = (D.miss || 0) + 1; lv--; OQ[pg] = []; fl(); pump1(); }); }; go(); })(nx++);
              if (!lv && (nx > N1 || D.stop || E.q >= ROWMAX)) { for (var q = OF + 1; q < nx; q++) if (OQ[q]) add(OQ[q]); OQ = {}; if (E.q > D.total) D.total = E.q; if (D.total > E.q && E.q >= ROWMAX) D.trunc = true; end(); }
            };
            if (byDay(first, E, add, K, function () { add(first); pump1(); })) return;   // ⚡ day by day when it can; else page by page as before
            add(first); pump1();
          };
          ask(1, SZ).catch(function (e) { if (SZ === 2000) throw e; SZ = 2000; return ask(1, SZ); }).then(function (r) {
            var L = slim(listOf(r)); if (r && r.total != null) D.total = +r.total; addHeads(L);
            if (!L.length) { D.err = "noapi"; D.fetching = false; return; }
            if (L.length < SZ && D.total > L.length) SZ = L.length;   // the portal caps the page size
            pages[1] = L; D.got = L.length; D.zo = zoneOf(fd, D.heads, L); try { var th = D.heads.filter(isTimeH)[0]; D.ts0 = th && L[0] ? L[0][th.f] : null; } catch (e) { }
            var size = JSON.stringify(L).length;
            if (BIGOK && LOGX.can() && D.total > 0 && (D.total > FULLMAX || D.total * size / L.length > CAP * 0.85 || (D.total >= 10000 && D.total % 10000 === 0))) return packAll(L);
            var N = D.total > 0 ? Math.min(Math.ceil(D.total / SZ), Math.max(S.max * 10, Math.ceil(FULLMAX / SZ))) : 1, next = 2, live = 0;
            var finish = function () { var all = []; for (var q = 1; q <= N; q++) if (pages[q]) all = all.concat(pages[q]); all.forEach(function (row) { var j = JSON.stringify(row); D.size2 = (D.size2 || 0) + j.length; if (D.size2 > CAP || D.rows.length >= ROWMAX) { D.trunc = true; return; } D.rows.push(row); }); D.fetching = false; D.allDone = true; };
            var pump = function () {
              while (live < 6 && next <= N && !D.trunc) {
                (function (pg) { live++; var tries = 0, go = function () { ask(pg, SZ).then(function (r2) { var L2 = slim(listOf(r2)); addHeads(L2); pages[pg] = L2; D.got += L2.length; size += JSON.stringify(L2).length; if (size > CAP * 1.2 || D.got >= ROWMAX) { D.trunc = true; next = N + 1; } live--; pump(); }, function () { if (++tries < 3) return setTimeout(go, 800 * tries); D.miss = (D.miss || 0) + 1; live--; pump(); }); }; go(); })(next++);
              }
              if (!live && (next > N || D.trunc)) finish();
            };
            pump();
          }, function () { D.err = "noapi"; D.fetching = false; });
        }
        if (D.allDone) return fin("done", "⚡ Read " + (D.cx ? D.cx.n : D.rows.length).toLocaleString("en-IN") + (D.total > 0 ? " of " + D.total.toLocaleString("en-IN") : "") + " log rows" + (D.miss ? " (" + D.miss + " pages didn't answer)" : "") + (D.trunc ? " (stopped at the limit of " + (ROWMAX < 1e9 ? ROWMAX.toLocaleString("en-IN") + " rows" : "the size") + " — narrow the dates)" : "") + (D.days ? " · read day by day (" + D.days + " days)" : "") + (D.cntWarn != null ? " · ⚠ the portal counted " + D.tot0.toLocaleString("en-IN") + " rows but " + D.cntWarn.toLocaleString("en-IN") + " came back — read again" : "") + (D.t0 ? tIn(D.t0) : ""));
        if (D.fast) { var gN = Math.max(D.got || 0, D.rd || 0); return out({ s: "run", pct: Math.min(95, 35 + Math.round(60 * gN / Math.max(1, D.total || 1))), msg: "⚡ Reading logs… " + gN.toLocaleString("en-IN") + (D.total > 0 ? " of " + D.total.toLocaleString("en-IN") : "") + " rows" + (D.days ? " · day by day, " + D.dayN + " of " + D.days + " days" : D.dayProbe ? " · checking how the portal reads dates" : "") + (D.t0 ? tIn(D.t0).replace(" · in ", " · ") : "") }); }
        return out({ s: "run", pct: Math.min(95, 35 + Math.round(60 * D.rows.length / Math.max(1, D.total || D.rows.length + 500))), msg: "Reading logs… " + D.rows.length + (D.total > 0 ? " of " + D.total : "") + " rows" });
      }
      if (S.st === "screen") {   // fallback: screen by screen with the pager
        if (busy()) return out({ s: "run", pct: 40, msg: "Loading the page…" });
        var sig = pageSig(fd);
        if (sig !== S.sig) {
          var R = screenRows(fd); if (!D.heads.length) D.heads = R.heads;
          R.rows.forEach(function (r) { var k = JSON.stringify(r); if (D.seen[k]) return; D.seen[k] = 1; D.size2 = (D.size2 || 0) + k.length; if (D.size2 > CAP || D.rows.length >= ROWMAX) { D.trunc = true; return; } D.rows.push(r); });
          S.sig = sig; S.pages = (S.pages || 0) + 1; save(S);
          var nb = nextBtn(fd); if (!nb || S.pages >= S.max || D.trunc) return fin("done", "Read " + D.rows.length + " log rows from " + S.pages + " page(s)");
          tap(nb); S.t0 = S.tick; save(S);
        }
        if (since() > 40) return fin("done", "Read " + D.rows.length + " log rows (the next page didn't open)");
        return out({ s: "run", pct: Math.min(95, 40 + S.pages), msg: "Reading page " + (S.pages + 1) + "… " + D.rows.length + " rows" });
      }
      return out({ s: "run", pct: 50, msg: "Working…" });
    } catch (e) { return out({ s: "run", msg: "…" + String(e && e.message || e).slice(0, 80) }); }
  };
})();
