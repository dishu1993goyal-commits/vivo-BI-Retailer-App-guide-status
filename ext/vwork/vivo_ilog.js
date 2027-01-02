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

  /*@@REG*/
  // 📦 rows → one packet of the big-report store (/invwork.js, “INV1”): every column by itself, as a list of texts, numbers, times or plain text, gzip. The same code as in vivo_evd.js
  var PKD = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?:[T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/, PKE = null;
  function pkT(s) { var m = PKD.exec(s); return m ? Math.round(Date.UTC(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) / 1000) - 946684800 : -2147483648; }
  function pkSh(u, w) { var n = u.length / w | 0, o = new Uint8Array(n * w), b, i, x = 0; for (b = 0; b < w; b++) for (i = b; i < n * w; i += w) o[x++] = u[i]; return o; }
  async function pkGz(u) { return typeof CompressionStream === "function" ? new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer()) : u; }
  function pkB64(u) { var s = "", i; for (i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); }
  async function pkBlock(rows, nc) {
    var n = rows.length, H = { v: 1, n: n, c: [], f: {}, co: 0, rng: {} }, J = [], k, i;
    PKE = PKE || new TextEncoder();
    for (k = 0; k < nc; k++) {
      var M = new Map(), tx = [], ix = new Uint32Array(n), num = true, tim = true, sec = false, v, q, h = {}, a;
      for (i = 0; i < n; i++) { v = rows[i][k]; v = v == null ? "" : String(v).replace(/\s+/g, " ").trim(); q = M.get(v); if (q === undefined) { q = tx.length; tx.push(v); M.set(v, q); if (v !== "") { if (num && !/^([1-9]\d{0,14}|0)$/.test(v)) num = false; if (tim && !PKD.test(v)) tim = false; if (tim && /:\d\d:\d\d/.test(v)) sec = true; } } ix[i] = q; }
      var m = tx.length; h.t = m <= 1 ? "C" : tim && m > 64 ? "T" : num && m > 255 ? "N" : m > 3000 && m > n * 0.5 ? "S" : "D";
      if (h.t !== "C" && m <= 400) { var cn = new Array(m).fill(0); for (i = 0; i < n; i++) cn[ix[i]]++; H.f[k] = tx.map(function (s, j) { return [s, cn[j]]; }); }
      if (h.t === "C") { h.v = tx[0] || ""; J.push(null); }
      else if (h.t === "D") { h.m = m; h.b = m <= 256 ? 1 : m <= 65536 ? 2 : 4; a = h.b === 1 ? new Uint8Array(n) : h.b === 2 ? new Uint16Array(n) : new Uint32Array(n); a.set(ix); var j0 = PKE.encode(JSON.stringify(tx)), pd = (4 - (4 + j0.length) % 4) % 4, u = new Uint8Array(4 + j0.length + pd + a.byteLength); new DataView(u.buffer).setUint32(0, j0.length, true); u.set(j0, 4); u.set(h.b > 1 ? pkSh(new Uint8Array(a.buffer), h.b) : a, 4 + j0.length + pd); J.push(u); }
      else if (h.t === "N") { a = new Float64Array(n); for (i = 0; i < n; i++) a[i] = tx[ix[i]] === "" ? NaN : +tx[ix[i]]; J.push(pkSh(new Uint8Array(a.buffer), 8)); }
      else if (h.t === "T") { var tv = tx.map(pkT), lo = 9e9, hi = -9e9; tv.forEach(function (x, j) { if (tx[j]) { if (x < lo) lo = x; if (x > hi) hi = x; } }); H.rng[k] = [lo, hi]; h.f = sec ? 1 : /\d:\d/.test(tx.filter(Boolean)[0] || "") ? 0 : 2; a = new Int32Array(n); for (i = 0; i < n; i++) a[i] = tv[ix[i]]; J.push(pkSh(new Uint8Array(a.buffer), 4)); }
      else { a = new Array(n); for (i = 0; i < n; i++) a[i] = tx[ix[i]]; J.push(PKE.encode(a.join("\n"))); }
      H.c.push(h);
    }
    var Z = await Promise.all(J.map(function (u) { return u ? pkGz(u) : null; })), sum = 0; Z.forEach(function (u, j) { H.c[j].z = u ? u.length : 0; if (u) sum += u.length; }); H.g = typeof CompressionStream === "function" ? 1 : 0;
    var hj = await pkGz(PKE.encode(JSON.stringify(H))), out = new Uint8Array(8 + hj.length + sum), x = 8 + hj.length; out[0] = 73; out[1] = 78; out[2] = 86; out[3] = H.g ? 49 : 48; new DataView(out.buffer).setUint32(4, hj.length, true); out.set(hj, 8); Z.forEach(function (u) { if (u) { out.set(u, x); x += u.length; } });
    return out;
  }
  // ================= 🗂 Imeis Query → Registeration Imeis (job.rep = "reg"): which finance company holds an IMEI now, since when, scheme, amount, dealer, activation =================
  // The same filters as on the portal. The report's own list service is asked directly, many questions side by side. A question costs the portal about the same time whether it brings
  // 15 rows or 30,000, so every question brings as many rows as possible: a long period goes in pieces of whole days that fit into ONE answer each. So no row can slip from one page to
  // the next while the report is read. Every row with every column goes out in packets at once, so 1 crore rows never have to fit into the memory. At the end: rows = the portal's own count?
  var RKEY = "__bireg", RL = { company: /^company\s*name\s*[:：]?$/i, imei: /^imei\s*[:：]?$/i, dealer: /^dealer\s*code\s*[:：]?$/i, fin1: /^finance\s*company\s*(0?1)?\s*[:：]?$/i, model: /^model\s*name\s*[:：]?$/i, d1: /^registration\s*date\s*(0?1)?\s*[:：]?$/i, fin2: /^finance\s*company\s*0?2\s*[:：]?$/i, d2: /^registration\s*date\s*0?2\s*[:：]?$/i, fin3: /^finance\s*company\s*0?3\s*[:：]?$/i, d3: /^registration\s*date\s*0?3\s*[:：]?$/i };
  function rLoad() { try { return JSON.parse(sessionStorage.getItem(RKEY) || "null"); } catch (e) { return null; } }
  function rSave(S) { var T = (S.f && (S.f.imeis || []).length > 200) ? Object.assign({}, S, { f: Object.assign({}, S.f, { imeis: [] }) }) : S; try { sessionStorage.setItem(RKEY, JSON.stringify(T)); } catch (e) { } }   // a long IMEI list comes with every call of the app again
  function regDoc() { var hit = null; docs().forEach(function (d) { if (hit) return; var n = 0; [].forEach.call(d.querySelectorAll("td,th,label,span"), function (e) { var t = txt(e); if (t.length < 30 && (RL.d1.test(t) || RL.fin1.test(t) || RL.fin2.test(t)) && vis(e)) n++; }); if (n >= 2) hit = d; }); return hit; }
  function regSel(fd, re) { var c = cellOf(fd, re); return c ? c.querySelector("select:not(.combobox-f):not(.combo-f)") : null; }
  function regOpts(fd, re) {   // the choices of a drop-down: [[text, value]]
    var e = regSel(fd, re), c = cellOf(fd, re), w = fd.defaultView, jq = w && (w.jQuery || w.$), o = c && c.querySelector(".combobox-f"), cl = function (L) { return L.filter(function (x) { return x[0] && !/^[-—\s]*(please\s*select|select|all|请选择|全部)?[-—\s.]*$/i.test(x[0]); }); };
    if (e && e.options.length) return cl([].map.call(e.options, function (x) { return [String(x.text).replace(/\s+/g, " ").trim(), x.value]; }));
    if (o && jq) try { var op = jq(o).combobox("options"), D = jq(o).combobox("getData") || []; return cl(D.map(function (r) { return [String(r[op.textField]).trim(), String(r[op.valueField])]; })); } catch (e2) { }
    return [];
  }
  function regPut(fd, re, o) {   // o = [text, value] or null = empty
    var e = regSel(fd, re), c = cellOf(fd, re), w = fd.defaultView, jq = w && (w.jQuery || w.$), b = c && c.querySelector(".combobox-f,.combo-f");
    if (e) { var i = o ? [].findIndex.call(e.options, function (x) { return x.value === o[1] && String(x.text).replace(/\s+/g, " ").trim() === o[0]; }) : [].findIndex.call(e.options, function (x) { return !String(x.text).trim(); }); if (i < 0) i = 0; if (e.selectedIndex !== i) { e.selectedIndex = i; e.dispatchEvent(new (w.Event || Event)("change", { bubbles: true })); } return true; }
    if (b && jq) try { if (o) jq(b).combobox("setValue", o[1]); else jq(b).combobox("clear"); return true; } catch (x) { } return false;
  }
  function regBtn(fd, re, root) { return [].filter.call((root || fd).querySelectorAll("a,button,span"), function (e) { return vis(e) && re.test(txt(e)); })[0] || null; }
  function regOpt(G) { try { return G.jq(G.g).datagrid("options"); } catch (e) { return null; } }
  // What would the portal ask for now? A press on Search (or Ok) runs the page's own code, but the question is caught before it is sent: nothing waits 20 seconds for it, and the
  // names of the portal's parameters, its address and its way of writing dates come from the portal itself.
  function regGrab(fd, G, btn) {
    return new Promise(function (ok) {
      var o = regOpt(G), w = fd.defaultView, XP = w.XMLHttpRequest && w.XMLHttpRequest.prototype, o0 = XP && XP.open, s0 = XP && XP.send, old = o && o.loader, done = 0, tm, was = o ? JSON.stringify(o.queryParams || {}) : "";
      var own = function (q) { var z = Object.assign({}, q); ["page", "rows", "sort", "order"].forEach(function (k) { delete z[k]; }); return z; }, end = function (r) { if (done) return; done = 1; clearTimeout(tm); if (o && o.loader !== old) o.loader = old; if (XP) { XP.open = o0; XP.send = s0; } ok(r); };
      if (o && typeof old === "function") o.loader = function (p) { var x = regOpt(G) || o; end({ q: own(p), url: x.url, m: x.method, s: p.sort, r: p.order, how: "grid" }); return false; };
      if (XP) {
        XP.open = function (m, u) { try { this.__bg = [m, u]; } catch (e) { } return o0.apply(this, arguments); };
        XP.send = function (b) { try { var t = this.__bg, s = typeof b === "string" ? b : "", u = String(t && t[1] || ""), all = s || u.split("?")[1] || ""; if (t && /(^|&)rows=\d/.test(all) && /(^|&)page=\d/.test(all)) { var q = {}; new URLSearchParams(all).forEach(function (v, k) { q[k] = v; }); end({ q: own(q), url: s ? u : u.split("?")[0], m: t[0], s: q.sort, r: q.order, how: "net" }); return; } } catch (e) { } return s0.apply(this, arguments); };
      }
      tap(btn.closest("a,button") || btn);
      var late = function () { var x = regOpt(G) || o; end(x && x.url ? { q: own(x.queryParams || {}), url: x.url, m: x.method, s: x.sortName, r: x.sortOrder, how: "options", same: JSON.stringify(x.queryParams || {}) === was } : null); }; if (!done) tm = setTimeout(late, 3500);
    });
  }
  function regPk(id) { return W.__biRegPk = { id: id, q: [], nb: 0, n: 0, z: 0 }; }
  function regPush(P, L) { L.forEach(function (b) { P.q.push({ i: P.nb++, b: pkB64(b.u), n: b.n, z: b.u.length }); P.n += b.n; P.z += b.u.length; }); }
  function regOut(P, D) { var L = [], z = 0, mx = P.q.length > 4 ? 7200000 : 3200000; while (P.q.length && (!L.length || z + P.q[0].b.length < mx)) { var b = P.q.shift(); L.push(b); z += b.b.length; } return out({ s: "part", id: P.id, q: L[0].i, pct: regPct(D), msg: JSON.stringify({ say: "⚡ " + regSay(D), L: L }) }); }
  function regPct(D) { return D && D.T ? Math.min(96, 30 + Math.round(66 * Math.min(1, D.got / Math.max(1, D.T)))) : 30; }
  function regSay(D) {
    if (!D || !D.t0) return "Reading…"; var ms = (D.t1 || Date.now()) - D.t0, v = D.got / Math.max(1, ms / 1000), left = D.T > D.got && D.got > 20000 ? (D.T - D.got) / v : 0;
    return D.got.toLocaleString("en-IN") + (D.T > 0 ? " of " + D.T.toLocaleString("en-IN") : "") + " rows" + tIn(D.t0).replace(" · in ", " · ") + (v > 50 && ms > 3000 ? " · " + Math.round(v).toLocaleString("en-IN") + " rows a second" : "") + (left > 15 && !D.end ? " · about " + (left > 90 ? Math.round(left / 60) + " min" : Math.round(left / 10) * 10 + " s") + " left" : "");
  }
  function regRun(job) {
    var P = W.__biRegPk, D = W.__biRegD; if (job && P && P.id === job.id && P.q.length) return regOut(P, D);
    var M = W.__biRegDone; if (M && (!job || !job.mode || job.id === M.id)) return outDone(M, job);
    var S = rLoad(); if (job && job.mode === "ilog" && (!S || S.id !== job.id)) { S = { id: job.id, rep: "reg", op: job.op || "", f: job.f || {}, max: Math.min(11000000, +job.max || 10500000), pack: job.pack ? 1 : 0, st: "nav", tick: 0, t0: 0 }; rSave(S); W.__biRegD = null; W.__biRegPk = null; W.__biRegDone = null; W.__biRegGo = null; D = P = null; }
    if (!S) return out({ s: "err", msg: "No job" }); if (S.done) return out(S.done); if (job && job.f) S.f = job.f;
    var fin = function (s, msg, more) {
      var A = Object.assign({ s: s, mode: "ilog", rep: "reg", id: S.id, msg: msg, heads: D ? D.heads.map(function (h) { return h.t; }) : [], flds: D ? D.heads.map(function (h) { return h.f; }) : [], rows: [], total: D ? Math.max(D.T, D.got) : 0, trunc: !!(D && D.trunc), f: Object.assign({}, S.f, { imeis: (S.f.imeis || []).slice(0, 20) }), nim: (S.f.imeis || []).length, lists: S.lists || null, lack: D ? D.lack || [] : [], diag: D ? { rv: "reg2", how: D.api && D.api.how, par: D.C, rows: D.R, mode: D.mode || "", pcs: D.pcs || 0, ask: D.asks || 0, retry: D.retry || 0, dup: D.dup || 0, ms: (D.t1 || Date.now()) - D.t0, t0n: D.T0 || 0, zo: D.zo || 0, thr: D.thr || 0, note: D.notes, asked: D.q1 || "" } : { rv: "reg2" } }, more || {});
      W.__biRegDone = A; try { sessionStorage.setItem(RKEY, JSON.stringify({ id: S.id, done: { s: s, mode: "ilog", rep: "reg", id: S.id, msg: msg + " (open the tool again to see them)", heads: [], rows: [] } })); } catch (e) { } return outDone(A, job);
    };
    if (job && job.stop) { if (D && !D.end && D.on) { D.stop = 1; D.tick && D.tick(); return out({ s: "run", pct: 97, msg: "Stopping. The rows read so far are kept…" }); } if (!D || !D.on) return fin("stopped", "Stopped before any row was read"); }
    var lg = loginPage(job); if (lg) { if (!S.lg) { S.lg = 1; if (S.st !== "nav") { S.st = "nav"; W.__biRegD = null; W.__biRegGo = null; } rSave(S); } return out(lg); } if (S.lg) { S.lg = 0; S.t0 = S.tick; }
    S.tick++; rSave(S);
    var since = function () { return S.tick - S.t0; }, step = function (st) { S.st = st; S.t0 = S.tick; rSave(S); }, fd = regDoc(), run = function (pct, msg) { return out({ s: "run", pct: pct, msg: msg }); };
    if (S.st === "nav") {
      if (fd && gridEl(fd)) { step("fill"); return run(10, "Registeration Imeis is open"); }
      var lk = find(/^regist\w*ation\s*imeis?$/i); if (!fd && lk && since() % 5 === 0) { tap(lk.closest("a") || lk); return run(6, "Opening Registeration Imeis…"); }
      var gr = find(/^imeis?\s*query$/i); if (!fd && gr && !lk && since() % 5 === 2) tap(gr); if (since() > 60) return fin("err", "Couldn't find Imeis Query → Registeration Imeis on the portal. Does this login have it?");
      return run(5, fd ? "Waiting for the report…" : "Opening Imeis Query → Registeration Imeis…");
    }
    if (S.st === "fill") {
      if (!fd || !gridEl(fd)) { if (since() > 40) return fin("err", "The Registeration Imeis page closed"); return run(12, "Waiting for the report…"); }
      if (!S.lists) { var c0 = regOpts(fd, RL.company), f0 = regOpts(fd, RL.fin1); if ((!c0.length || !f0.length) && since() < 12) return run(13, "The portal loads its drop-down lists…"); S.lists = { company: c0.map(function (x) { return x[0]; }), finance: f0.map(function (x) { return x[0]; }) }; rSave(S); }
      if (S.op === "lists") return fin("done", S.lists.company.length + " companies and " + S.lists.finance.length + " finance companies in the portal's drop-downs");
      if (!regBtn(fd, /^search$/i)) return since() > 15 ? fin("err", "No Search button on Registeration Imeis") : run(15, "Looking for Search…");
      var go = W.__biRegGo = { id: S.id }; step("read"); regStart(fd, gridEl(fd), S, S.f || {}).then(function () { go.ok = 1; }, function (e) { go.err = String(e && e.message || e); }); return run(18, "Setting the filters…");
    }
    if (S.st === "read") {
      var g1 = W.__biRegGo; if (!g1 || g1.id !== S.id) { step(fd ? "fill" : "nav"); return run(12, "Starting again…"); } if (g1.err) return fin("err", g1.err);
      D = W.__biRegD; if (!D) { var tp = tips(); if (tp && tp.text) S.tip = tp.text; return run(20, "Filters set. Asking the portal…"); }
      if (D.err) return fin("err", D.err); if (!D.end) return out({ s: "run", pct: regPct(D), msg: (D.stop ? "Stopping · " : "⚡ ") + (D.say || regSay(D)) });
      P = W.__biRegPk; if (P && P.q.length) return regOut(P, D);
      var n = D.got, lack = D.lack || [], nl = lack.length, few = D.T0 && n < D.T0 && !D.trunc && !D.stop && !nl ? D.T0 - n : 0, msg = D.stop ? "Stopped. " + n.toLocaleString("en-IN") + " rows were read" : "Read " + (few || nl ? n.toLocaleString("en-IN") + (D.T0 > n ? " of " + D.T0.toLocaleString("en-IN") : "") : "all " + n.toLocaleString("en-IN")) + " rows · " + D.heads.length + " columns" + tIn(D.t0) + (D.trunc ? " · stopped at the limit of " + S.max.toLocaleString("en-IN") + " rows: a shorter period brings the rest" : "") + (nl ? " · ⚠ " + (D.out ? "the portal ended the login, not read: " : "the portal didn't answer for ") + lack.slice(0, 4).join(", ") + (nl > 4 ? " and " + (nl - 4) + " more" : "") + ". Please read " + (nl > 1 ? "them" : "it") + " again" : few ? " · ⚠ the portal counted " + few.toLocaleString("en-IN") + " more at the start" : "") + (D.notes.length ? " · ⚠ " + D.notes.join(". ") : "");
      if (!n && !D.stop) return nl ? fin("err", "The portal didn't answer. Please try again") : fin("done", "The portal has no rows for these filters" + (S.tip ? " (" + S.tip + ")" : "")); return fin(D.stop ? "stopped" : "done", msg, S.pack ? { pkd: { nb: P.nb, n: P.n, z: P.z } } : { rows: D.rows });
    }
    return run(50, "Working…");
  }
  // one date as the portal writes it: the sample is the portal's own text for a known day, e.g. 2024-03-04, 2024-3-4, 2024/03/04, 03/04/2024 (month first), with or without a time behind it
  function regDate(ex, t) {
    var d = new Date(t).toISOString().slice(0, 10).split("-"), m, Y = d[0], M = d[1], D = d[2], p = function (pad, x) { return pad ? x : String(+x); };
    if ((m = /(\d{4})(\D)(\d{1,2})\2(\d{1,2})/.exec(ex))) return ex.slice(0, m.index) + Y + m[2] + p(m[3].length > 1, M) + m[2] + p(m[4].length > 1, D) + ex.slice(m.index + m[0].length);
    if ((m = /(\d{1,2})(\D)(\d{1,2})\2(\d{4})/.exec(ex))) { var mf = +m[1] === 3 || +m[1] === 5; return ex.slice(0, m.index) + (mf ? p(m[1].length > 1, M) + m[2] + p(m[3].length > 1, D) : p(m[1].length > 1, D) + m[2] + p(m[3].length > 1, M)) + m[2] + Y + ex.slice(m.index + m[0].length); } return Y + "-" + M + "-" + D;
  }
  function ymd10(s) { var m = /(\d{4})\D(\d{1,2})\D(\d{1,2})/.exec(s || ""); return m ? m[1] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[3]).slice(-2) : ""; }
  // the filters go into the portal's own form; which parameter is which is learned by changing one field and catching the question again
  async function regStart(fd, G, S, f) {
    var L = function (v) { return (Array.isArray(v) ? v : v ? [v] : []).map(function (x) { return String(x).trim(); }).filter(Boolean); }, notes = [], k0 = function (s) { return String(s).toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]/g, ""); };
    var pick = function (re, want, nm) { var O = regOpts(fd, re), R = []; want.forEach(function (w) { var h = O.filter(function (o) { return o[0] === w; })[0] || O.filter(function (o) { return o[0].toLowerCase() === w.toLowerCase(); })[0] || O.filter(function (o) { return k0(o[0]) === k0(w); })[0]; if (h) { if (!R.some(function (x) { return x[0] === h[0]; })) R.push(h); } else notes.push(nm + " “" + w + "” isn't in the portal's list"); }); if (want.length && !R.length) throw new Error(notes.join(". ")); return R; };
    var co = pick(RL.company, L(f.company), "Company"), f1 = pick(RL.fin1, L(f.fin1 || f.finance), "Finance company"), f2 = pick(RL.fin2, L(f.fin2).slice(0, 1), "Finance company 02"), f3 = pick(RL.fin3, L(f.fin3).slice(0, 1), "Finance company 03"), ims = [], U = {}, per = [["d1", f.from, f.to], ["d2", f.from2, f.to2], ["d3", f.from3, f.to3]];
    L(f.imeis).forEach(function (x) { x = x.replace(/\D/g, ""); if (/^\d{14,16}$/.test(x) && !U[x]) { U[x] = 1; ims.push(x); } });
    if (!per.some(function (x) { return x[1] || x[2]; }) && !ims.length && !f2.length && !f3.length && !f.dealer && !f.model && !co.length && !f1.length) throw new Error("Please choose a Registration Date or give IMEIs");
    var put = function (re, v, nm) { if (!setField(cellOf(fd, re), v) && (Array.isArray(v) ? v.some(Boolean) : v)) throw new Error("The field “" + nm + "” wasn't found on the portal"); }, sb = function () { return regBtn(fd, /^search$/i); };
    var all = function (c, x) {   // the whole form, so that nothing of an earlier search stays in it
      regPut(fd, RL.company, c || null); regPut(fd, RL.fin1, x || null); regPut(fd, RL.fin2, f2[0] || null); regPut(fd, RL.fin3, f3[0] || null); put(RL.dealer, f.dealer || "", "Dealer Code"); put(RL.model, f.model || "", "Model Name"); put(RL.imei, "", "imei");
      per.forEach(function (p, i) { put(RL[p[0]], [p[1] || "", p[2] || ""], "Registration Date" + ["", " 02", " 03"][i]); });
    };
    all(co[0], f1[0]); var B = await regGrab(fd, G, sb()), K = {}; if (!B || !B.url) { if (!(await regScreen(fd, G, S, notes))) throw new Error("The portal's list service wasn't found. Please send a screen recording of the page"); return; }
    var sv = function (v) { return v == null ? "" : String(v); }, diff = function (A, C) { var o = {}; Object.keys(Object.assign({}, A, C)).forEach(function (k) { if (sv(A[k]) !== sv(C[k])) o[k] = [sv(A[k]), sv(C[k])]; }); return o; };
    if (B.how !== "options") {
      var two = async function (set, a, b) { set(a); var x = await regGrab(fd, G, sb()); set(b); var y = await regGrab(fd, G, sb()); return x && y ? diff(x.q, y.q) : {}; }, O1;
      if (co.length > 1) K.co = Object.keys(await two(function (o) { regPut(fd, RL.company, o); }, co[0], co[1]))[0]; if (f1.length > 1) K.fin = Object.keys(await two(function (o) { regPut(fd, RL.fin1, o); }, f1[0], f1[1]))[0];
      for (O1 = 0; O1 < 3 && !K.a; O1++) if (per[O1][1] && per[O1][2] && ymd10(per[O1][1]) < ymd10(per[O1][2])) {
        var d = await two(function (o) { put(RL[per[O1][0]], o, "Registration Date"); }, ["2024-03-04", "2024-05-06"], ["2024-03-04", "2024-09-10"]), e = await two(function (o) { put(RL[per[O1][0]], o, "Registration Date"); }, ["2024-03-04", "2024-05-06"], ["2024-02-10", "2024-05-06"]), kb = Object.keys(d)[0], ka = Object.keys(e)[0];
        if (ka && kb && ka !== kb && /2024/.test(e[ka][0]) && /2024/.test(d[kb][0])) { K.a = ka; K.b = kb; K.xa = e[ka][0]; K.xb = d[kb][0]; K.from = ymd10(per[O1][1]); K.to = ymd10(per[O1][2]); K.nm = O1; }
      }
      all(co[0], f1[0]); B = (await regGrab(fd, G, sb())) || B;
    } else if (f.from && f.to && f.from !== f.to) { var hit = function (v) { return Object.keys(B.q).filter(function (k) { return ymd10(B.q[k]) === ymd10(v); }); }, ha = hit(f.from), hb = hit(f.to); if (ha.length === 1 && hb.length === 1) { K.a = ha[0]; K.b = hb[0]; K.xa = String(B.q[ha[0]]); K.xb = String(B.q[hb[0]]); K.from = ymd10(f.from); K.to = ymd10(f.to); K.nm = 0; } }
    if (co.length > 1 && !K.co) { notes.push("only “" + co[0][0] + "” was read: the portal's parameter for the company wasn't found"); } if (f1.length > 1 && !K.fin) notes.push("only “" + f1[0][0] + "” was read: the portal's parameter for the finance company wasn't found");
    var D = { t0: Date.now(), got: 0, T: 0, T0: 0, heads: colsOf(G), notes: notes, rows: [], K: K, api: B, lack: [], S: S };
    // a list of IMEIs goes through the portal's own Batch Search window, which shows how the list is sent
    if (ims.length) {
      var W1 = [], t2 = ims.length > 1 ? ims.slice(0, 2) : [ims[0]], fk = function (Q) { return Q && Object.keys(Q.q).filter(function (k) { return sv(Q.q[k]).indexOf(t2[0]) >= 0; })[0]; }, way = function (Q, k) { if (!k) return; var v = sv(Q.q[k]), ia = v.indexOf(t2[0]), ib = t2[1] ? v.indexOf(t2[1]) : -1; W1.push({ q: Object.assign({}, Q.q), url: Q.url, m: Q.m, k: k, pre: v.slice(0, ia), sep: ib > ia ? v.slice(ia + t2[0].length, ib) : ",", post: v.slice((ib > ia ? ib + t2[1].length : ia + t2[0].length)) }); }, got;
      var bl = regBtn(fd, /^batch\s*(search|query)$/i); if (bl) try { tap(bl.closest("a,button") || bl); await new Promise(function (r) { setTimeout(r, 250); }); var ta = [].filter.call(fd.querySelectorAll("textarea"), vis)[0], wn = ta && (ta.closest(".window,.dialog,.panel") || ta.closest("div")), okb = ta && (regBtn(fd, /^(ok|确定)$/i, wn) || regBtn(fd, /^(ok|确定)$/i)); if (ta && okb) { setv(ta, t2.join(",")); got = await regGrab(fd, G, okb); way(got, fk(got)); } } catch (e) { }
      try { [].forEach.call(fd.querySelectorAll(".window-body"), function (e) { if (vis(e)) try { G.jq(e).window("close"); } catch (x) { } }); } catch (e) { }
      put(RL.imei, t2.join(","), "imei"); got = await regGrab(fd, G, sb()); way(got, fk(got)); if (!W1.length) throw new Error("The portal's IMEI field wasn't found"); K.ways = W1;
    }
    var X = []; (co.length > 1 && K.co ? co : [null]).forEach(function (c) { (f1.length > 1 && K.fin ? f1 : [null]).forEach(function (x) { var q = Object.assign({}, B.q), nm = []; if (c) { regVal(q, K.co, c, co[0]); nm.push(c[0]); } if (x) { regVal(q, K.fin, x, f1[0]); nm.push(x[0]); } X.push({ q: q, nm: nm.join(" · ") }); }); });
    regPk(S.id); W.__biRegD = D; regRead(fd, G, D, S, X, ims); D.on = 1;
  }
  function regVal(q, k, o, o1) { q[k] = String(q[k]) === o1[0] ? o[0] : o[1]; }   // the portal sends the text or the value of a drop-down: the same kind for the others
  // ---------- one answer of the list service → packed rows (in background threads; here where the page doesn't allow them)
  function regCore(LOGX) {
    var NUL = -2147483648, TE = new TextEncoder(), WS = /\s\s|[^\S ]|^ | $/, NUM = /^([1-9]\d{0,14}|0)$/, ISO = /^\d{4}-\d\d?-\d\d?T\d/;
    function sh(u, w) { var n = u.length / w | 0, o = new Uint8Array(n * w), b, i, x = 0; for (b = 0; b < w; b++) for (i = b; i < n * w; i += w) o[x++] = u[i]; return o; }
    async function gz(u) { return typeof CompressionStream === "function" ? new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer()) : u; }
    function secs(v, zo) {   // a time of the service → seconds since 2000 on India's wall clock; NUL = empty, NaN = not a time
      if (v == null || v === "") return NUL; var n; if (typeof v === "string" && v.charCodeAt(0) === 47 && v.slice(0, 6) === "/Date(") { n = parseInt(v.slice(6), 10); return n < -6e13 ? NUL : n === n ? Math.floor((n + 19800000) / 1000) - 946684800 : NaN; }
      var P = LOGX.tparts(v); if (!P) return NaN; if (P.ms < -2.1e12) return NUL; return Math.floor((P.z == null ? P.ms + (P.f ? (zo || 0) * 60000 : 0) : P.ms + 19800000) / 1000) - 946684800;
    }
    function p2(n) { return n < 10 ? "0" + n : n; }
    function ttx(a, d) { if (a === NUL) return ""; var x = new Date((a + 946684800) * 1000), s = x.getUTCFullYear() + "-" + p2(x.getUTCMonth() + 1) + "-" + p2(x.getUTCDate()); return d ? s : s + " " + p2(x.getUTCHours()) + ":" + p2(x.getUTCMinutes()) + ":" + p2(x.getUTCSeconds()); }
    function cln(s) { return WS.test(s) ? s.replace(/\s+/g, " ").trim() : s; }
    async function block(L, a, b, P, unk) {
      var n = b - a, nc = P.h.length, H = { v: 1, n: n, c: [], f: {}, co: 0, rng: {} }, J = [], k, i, v, q, h, F, f, arr, M, tx, m, u;
      for (k = 0; k < nc; k++) {
        f = P.h[k]; F = P.F[k]; h = {}; var ok = false;
        if (F && F.t) { arr = new Int32Array(n); M = new Map(); var lo = 2147483647, hi = NUL; ok = true; for (i = 0; i < n; i++) { v = secs(L[a + i][f], F.zo); if (v !== v) { ok = false; break; } arr[i] = v; if (v !== NUL) { if (v < lo) lo = v; if (v > hi) hi = v; } if (M.size < 66 && !M.has(v)) M.set(v, M.size); }
          if (ok && f === P.rt) { if (hi > P.hi) P.hi = hi; if (lo < P.lo) P.lo = lo; } if (ok) { if (M.size > 64) { h.t = "T"; h.f = F.d ? 2 : 1; H.rng[k] = [lo, hi]; J.push(sh(new Uint8Array(arr.buffer), 4)); H.c.push(h); continue; } tx = []; M.forEach(function (x, z) { tx[x] = ttx(z, F.d); }); var iy = new Uint32Array(n); for (i = 0; i < n; i++) iy[i] = M.get(arr[i]); dic(iy, tx, false); continue; } }
        var M0 = new Map(), ix = new Uint32Array(n), num = true, s; M = new Map(); tx = [];
        for (i = 0; i < n; i++) { v = L[a + i][f]; q = M0.get(v); if (q === undefined) {
            if (P.show && F && F.w) s = P.show(k, v, L[a + i]); else if (v == null) s = ""; else if (F && F.m) { s = F.m.get(String(v)); if (s === undefined) { if (unk) { (unk[k] = unk[k] || {})[String(v)] = 1; s = ""; } else s = String(v); } } else s = typeof v === "string" ? v.charCodeAt(0) === 47 && v.slice(0, 6) === "/Date(" || ISO.test(v) ? ttx(secs(v, P.zo) || NUL, 0) : v : typeof v === "object" ? JSON.stringify(v) : typeof v === "boolean" ? (v ? "true" : "false") : String(v);
            s = cln(s); q = M.get(s); if (q === undefined) { q = tx.length; tx.push(s); M.set(s, q); if (num && s !== "" && !NUM.test(s)) num = false; } if (!(P.show && F && F.w)) M0.set(v, q);
          } ix[i] = q; }
        dic(ix, tx, num);
      }
      function dic(ix, tx, num) {
        m = tx.length; h.t = m <= 1 ? "C" : num && m > 255 ? "N" : m > 3000 && m > n * 0.5 ? "S" : "D"; if (h.t !== "C" && m <= 400) { var cn = new Array(m).fill(0); for (i = 0; i < n; i++) cn[ix[i]]++; H.f[k] = tx.map(function (s, j) { return [s, cn[j]]; }); }
        if (h.t === "C") { h.v = tx[0] || ""; J.push(null); }
        else if (h.t === "D") { h.m = m; h.b = m <= 256 ? 1 : m <= 65536 ? 2 : 4; arr = h.b === 1 ? new Uint8Array(n) : h.b === 2 ? new Uint16Array(n) : new Uint32Array(n); arr.set(ix); var j0 = TE.encode(JSON.stringify(tx)), pd = (4 - (4 + j0.length) % 4) % 4; u = new Uint8Array(4 + j0.length + pd + arr.byteLength); new DataView(u.buffer).setUint32(0, j0.length, true); u.set(j0, 4); u.set(h.b > 1 ? sh(new Uint8Array(arr.buffer), h.b) : arr, 4 + j0.length + pd); J.push(u); }
        else if (h.t === "N") { var nv = tx.map(function (s) { return s === "" ? NaN : +s; }); arr = new Float64Array(n); for (i = 0; i < n; i++) arr[i] = nv[ix[i]]; J.push(sh(new Uint8Array(arr.buffer), 8)); }
        else { arr = new Array(n); for (i = 0; i < n; i++) arr[i] = tx[ix[i]]; J.push(TE.encode(arr.join("\n"))); }
        H.c.push(h);
      }
      var Z = await Promise.all(J.map(function (x) { return x ? gz(x) : null; })), sum = 0; Z.forEach(function (x, j) { H.c[j].z = x ? x.length : 0; if (x) sum += x.length; }); H.g = typeof CompressionStream === "function" ? 1 : 0;
      var hj = await gz(TE.encode(JSON.stringify(H))), o = new Uint8Array(8 + hj.length + sum), x = 8 + hj.length; o[0] = 73; o[1] = 78; o[2] = 86; o[3] = H.g ? 49 : 48; new DataView(o.buffer).setUint32(4, hj.length, true); o.set(hj, 8); Z.forEach(function (z) { if (z) { o.set(z, x); x += z.length; } }); return o;
    }
    return { secs: secs, ttx: ttx, run: async function (t, P) {
      var r; try { r = typeof t === "string" ? JSON.parse(t) : t; } catch (e) { throw new Error(/^\s*</.test(t) ? "html" : "json"); }
      if (r && typeof r === "object" && !Array.isArray(r) && !r.rows && r.data && !Array.isArray(r.data) && typeof r.data === "object") r = r.data; var L = Array.isArray(r) ? r : (r && (r.rows || r.data || r.list)) || [], tt = r && (r.total != null ? r.total : r.count != null ? r.count : r.records), n = L.length, O = { n: n, T: tt != null && !isNaN(+tt) ? +tt : n, B: [], tr: [] }, i, v; if (!Array.isArray(L)) throw new Error("json");
      if (!P || P.cnt) return O; if (P.F) P.F = P.F.map(function (F) { return F && Array.isArray(F.m) ? Object.assign({}, F, { m: new Map(F.m) }) : F; });
      if (P.im) { var I = new Float64Array(n); for (i = 0; i < n; i++) { v = +L[i][P.im]; I[i] = v === v ? v : 0; } O.ims = I; O.tr.push(I.buffer); if (P.im2) { var I2 = new Float64Array(n); for (i = 0; i < n; i++) { v = +L[i][P.im2]; I2[i] = v === v ? v : 0; } O.ims2 = I2; O.tr.push(I2.buffer); } }
      P.hi = NUL; P.lo = 2147483647; var unk = P.show ? null : {}, a, step = P.cut || 20000; for (a = 0; a < n; a += step) { var b = Math.min(n, a + step); if (n - b < step / 4) b = n; var u = await block(L, a, b, P, unk); O.B.push({ u: u, n: b - a }); O.tr.push(u.buffer); if (b === n) break; }
      if (unk && Object.keys(unk).length) { O.unk = {}; Object.keys(unk).forEach(function (k) { O.unk[k] = Object.keys(unk[k]); }); O.B = []; } O.hi = P.hi; O.lo = P.lo; return O;
    } };
  }
  function regPool() {   // the threads; { run(text, plan) → Promise } — falls back to this page when they aren't allowed or stop answering
    var C = regCore(LOGX), WK = [], wt = new Map(), id = 0, rr = 0, dead = false, url = "", last = 0, ans = false, dog = 0;
    var kill = function () { if (dead) return; dead = true; clearInterval(dog); WK.forEach(function (w) { try { w.terminate(); } catch (e) { } }); try { URL.revokeObjectURL(url); } catch (e) { } var L = Array.from(wt.values()); wt.clear(); L.forEach(function (c) { c.no("pool"); }); };
    try {
      url = URL.createObjectURL(new Blob(["var LOGX=" + LOGX.src() + ",C=(" + regCore.toString() + ")(LOGX);onmessage=function(e){var d=e.data;C.run(d.x,d.p).then(function(o){var t=o.tr;delete o.tr;postMessage({id:d.id,o:o},t);},function(x){postMessage({id:d.id,e:String(x&&x.message||x)});});};"], { type: "text/javascript" }));
      for (var i = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)); i > 0; i--) { var w = new Worker(url); w.onmessage = function (e) { last = Date.now(); ans = true; var c = wt.get(e.data.id); if (!c) return; wt.delete(e.data.id); if (e.data.e != null) c.no(new Error(e.data.e)); else c.ok(e.data.o); }; w.onerror = function (e) { try { e.preventDefault(); } catch (x) { } kill(); }; WK.push(w); }
      dog = setInterval(function () { if (wt.size && Date.now() - last > (ans ? 45000 : 12000)) kill(); }, 3000);
    } catch (e) { dead = true; }
    return { n: function () { return dead ? 0 : WK.length; }, C: C, stop: kill, run: function (t, P) { if (dead || P && P.show) return C.run(t, P); var k = ++id; return new Promise(function (ok, no) { if (!wt.size) last = Date.now(); wt.set(k, { ok: ok, no: no }); try { WK[rr++ % WK.length].postMessage({ id: k, x: t, p: P }); } catch (e) { kill(); } }).catch(function (e) { if (e === "pool") return C.run(t, P); throw e; }); } };
  }
  // ---------- reading
  function regRead(fd, G, D, S, X, ims) {
    var P = W.__biRegPk, POOL = regPool(), phone = /android|mobile/i.test(navigator.userAgent) || (navigator.deviceMemory || 8) <= 4, X0 = G.jq.ajaxSettings && G.jq.ajaxSettings.xhr, ownX = function () { var x = X0 ? X0() : new XMLHttpRequest(), o = x.open; x.open = function () { var r = o.apply(x, arguments); try { x.__biOwn = 1; if (x.__bi) x.__bi.mine = 1; } catch (e) { } return r; }; return x; };
    D.R = phone ? 25000 : 40000; D.C = 6; D.asks = 0; D.retry = 0; D.pcs = 0; D.dup = 0; var CMAX = phone ? 10 : 14, RBIG = phone ? 90000 : 250000, ended = 0, lv = 0, Q = [], OUT = [], oi = 0, SL = [], html = 0, good = 0;
    var ask = function (o, pg, sz) { var data = Object.assign({}, o.q, { page: pg, rows: sz }); if (D.api.s) { data.sort = D.api.s; data.order = D.api.r; } D.asks++; if (!D.q1) { var z = Object.assign({}, data); Object.keys(z).forEach(function (k) { if (String(z[k]).length > 60) z[k] = "…"; }); D.q1 = JSON.stringify(z).slice(0, 700); } return new Promise(function (ok, no) { G.jq.ajax({ url: o.url || D.api.url, type: (o.m || D.api.m || "post").toUpperCase(), data: data, dataType: "text", timeout: 300000, global: false, xhr: ownX }).done(function (t) { ok(t); }).fail(function (x, t) { no(new Error(t === "timeout" ? "timeout" : "http " + (x && x.status || 0))); }); }); };
    // headings and how their values are written: the portal's own formatter tells how times and codes look on its screen; text stays text
    var plan = null, FN = [], prep = function (t) {
      var r = JSON.parse(t); if (r && !r.rows && r.data && !Array.isArray(r.data)) r = r.data; var L = Array.isArray(r) ? r : (r.rows || r.data || r.list) || []; if (!L.length) return; var C = {}, o = regOpt(G), have = {}, A = L.length > 1500 ? L.filter(function (x, i) { return i % Math.ceil(L.length / 1500) === 0; }) : L; [].concat(o && o.frozenColumns || [], o && o.columns || []).forEach(function (r1) { (r1 || []).forEach(function (c) { if (c && c.field) C[c.field] = c; }); });
      D.heads = D.heads.filter(function (h) { return !/^(ck|opt|operate|action)$/i.test(h.f); }); D.heads.forEach(function (h) { have[h.f] = 1; }); Object.keys(L[0]).forEach(function (k) { if (!have[k] && !/^(rn|rownum(ber)?|row_?number|row_?id|ck)$/i.test(k) && A.some(function (x) { return x[k] != null && x[k] !== ""; })) D.heads.push({ f: k, t: k, x: 1 }); });
      var zo = 0, F = D.heads.map(function (h) {
        var c = C[h.f], fn = c && typeof c.formatter === "function" ? c.formatter : null, V = A.filter(function (x) { return x[h.f] != null && x[h.f] !== ""; }), isT = /time|date/i.test(h.t + " " + h.f), show = fn ? function (v, x, i) { try { var s = fn.call(c, v, x || {}, i || 0); return String(s == null ? "" : s).replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").trim(); } catch (e) { return String(v); } } : null; FN.push(show);
        if (!V.length) return isT ? { t: 1, zo: null, d: 0 } : fn ? { m: [] } : null;
        if (V.every(function (x) { return !!LOGX.tparts(x[h.f]); }) && (isT || V.some(function (x) { return /Date\(|T\d\d:/.test(String(x[h.f])); }))) { var z = show ? LOGX.zoff(V.slice(0, 80).map(function (x, i) { return [show(x[h.f], x, i), x[h.f]]; })) : 0; if (z) zo = z; return { t: 1, zo: null, d: V.every(function (x) { var s = POOL.C.secs(x[h.f], z); return s === -2147483648 || s % 86400 === 0; }) ? 1 : 0 }; }
        if (!show) return null; var nu = function (s) { s = String(s).replace(/,/g, "").trim(); return s === "" ? NaN : +s; }, by = new Map(), one = true; if (V.every(function (x, i) { var s = show(x[h.f], x, i); return !s || s === String(x[h.f]).trim() || nu(s) === nu(x[h.f]); })) return null;
        V.forEach(function (x, i) { var k = String(x[h.f]), s = show(x[h.f], x, i); if (by.has(k)) { if (by.get(k) !== s) one = false; } else by.set(k, s); }); return one && by.size < 400 ? { m: Array.from(by) } : { w: 1 };
      }); F.forEach(function (x) { if (x && x.t) x.zo = zo; }); D.zo = zo;
      var hx = function (re) { var h = D.heads.filter(function (x) { return re.test(x.t); })[0] || D.heads.filter(function (x) { return re.test(x.f); })[0]; return h ? h.f : ""; }; plan = { h: D.heads.map(function (h) { return h.f; }), F: F, zo: zo, im: hx(/^imei\s*(1|no)?$/i), im2: hx(/^imei\s*2$/i), rt: D.K.nm != null ? hx([/^registration\s*date\s*(0?1)?$/i, /^registration\s*date\s*0?2$/i, /^registration\s*date\s*0?3$/i][D.K.nm]) : "" }; if (F.some(function (x) { return x && x.w; })) { plan.show = function (k, v, row) { return FN[k](v, row, 0); }; }
    };
    var work = function (t, cnt) { if (cnt) return POOL.run(t, { cnt: 1 }); if (!plan) { try { prep(t); } catch (e) { return Promise.reject(new Error(/^\s*</.test(t) ? "html" : "json")); } } if (!plan) return POOL.run(t, { cnt: 1 }); var turn = function (i) { var p = Object.assign({}, plan, { F: plan.F.map(function (F) { return F && F.m ? { m: F.m } : F; }) }); return POOL.run(t, p).then(function (O) { if (!O.unk || i > 6) return O; Object.keys(O.unk).forEach(function (k) { var have = new Set(plan.F[k].m.map(function (x) { return x[0]; })); O.unk[k].forEach(function (v) { if (!have.has(v)) plan.F[k].m.push([v, FN[k] ? FN[k](v, (function () { var o = {}; o[plan.h[k]] = v; return o; })(), 0) : v]); }); }); return turn(i + 1); }); }; return turn(0); };
    // as many questions at once as really bring more rows a second, not more: the portal also works for the partners and the other users
    var w0 = { t: Date.now(), n: 0, k: 0 }, best = 0, bestC = 6, rest = 0, tune = function (n) { w0.n += n; if (++w0.k < D.C) return; var now = Date.now(), v = w0.n / Math.max(1, now - w0.t); w0 = { t: now, n: 0, k: 0 }; if (rest > 0) { rest--; return; } if (v > best * 1.12) { best = v; bestC = D.C; D.C = Math.min(CMAX, D.C + 2); } else { if (D.C !== bestC) { D.C = bestC; rest = 5; } best = Math.max(v, best * 0.9); } };
    var flush = function () { while (oi < OUT.length) { var o = OUT[oi], k; if (o.str) while (o.nx <= o.pages && o.B[o.nx]) { emit(o.B[o.nx]); o.B[o.nx] = null; o.nx++; } if (!o.ok) break; for (k = o.nx; k <= o.pages; k++) if (o.B[k]) { emit(o.B[k]); o.B[k] = null; } oi++; } };
    var emit = function (L) { if (S.pack) regPush(P, L); else L.forEach(function (b) { D.raw = (D.raw || []).concat([b]); }); };
    var piece = function (q, more) { return Object.assign({ q: q, B: {}, n: -1, n0: -1, sz: 0, pages: 0, nx: 1, tr: 0, left: 0, ok: 0, U: null, rows: 0 }, more || {}); };
    var nmOf = function (o) { return o.a ? (o.a === o.b ? o.a : o.a + " to " + o.b) + (o.nm ? " (" + o.nm + ")" : "") : o.nm || "these filters"; };
    // whole days that fit into one answer, newest first; how many days that is follows the last answers
    var Slicer = function (x, N) { var K = D.K, t0 = Date.parse(K.from + "T00:00:00Z"), cur = Date.parse(K.to + "T00:00:00Z"), days = (cur - t0) / 864e5 + 1, rec = [], dens = N > 0 ? N / days * 1.35 : 0; this.more = function () { return cur >= t0; }; this.rest = function () { return cur < t0 ? "" : day(t0) + " to " + day(cur) + (x.nm ? " (" + x.nm + ")" : ""); }; this.seen = function (o) { rec.push(o.n / o.days); if (rec.length > 6) rec.shift(); dens = Math.max.apply(null, rec) * 1.12; };
      this.next = function () { if (cur < t0) return null; var d = dens > 0 ? Math.max(1, Math.min(200, Math.floor(0.95 * D.R / dens))) : 1, a = Math.max(t0, cur - (d - 1) * 864e5); var o = part(x, a, cur, this); cur = a - 864e5; return o; }; };
    var day = function (t) { return new Date(t).toISOString().slice(0, 10); }, part = function (x, a, b, sl) { var q = Object.assign({}, x.q), K = D.K; q[K.a] = regDate(K.xa, a); q[K.b] = regDate(K.xb, D.midn ? b + 864e5 : b); return piece(q, { a: day(a), b: day(b), ta: a, tb: b, days: (b - a) / 864e5 + 1, nm: x.nm, x: x, sl: sl }); };
    var total = function () { var t = 0, known = true; X.forEach(function (x) { if (x.N >= 0) t += x.N; else known = false; }); var s = 0; OUT.forEach(function (o) { if (o.n > 0) s += o.n; }); D.T0 = known ? t : 0; D.T = known ? Math.max(t, D.got) : s > D.got ? s : 0; };
    var gen = 0, afresh = function () { gen++; P = regPk(S.id); D.got = D.pcs = D.dup = 0; OUT = []; oi = 0; Q = []; SL = []; };
    var finish = function () {
      if (ended) return; total(); if (D.mode === "days" && !D.whole && !D.midn && !D.stop && !D.trunc && !D.lack.length && D.T0 > 0 && D.got < D.T0 * 0.995) {   // the portal takes "to" as the beginning of that day: once more with the day after as the end
        D.midn = 1; afresh(); SL = X.map(function (x) { return new Slicer(x, x.N); }); return pump(); }
      ended = 1; OUT.forEach(function (o) { o.ok = 1; }); flush(); total(); D.t1 = Date.now(); D.thr = POOL.n(); POOL.stop(); if (S.pack) { D.end = 1; return; } regRows(D).then(function () { D.end = 1; }, function () { D.end = 1; }); };
    var pump = D.tick = function () {
      if (ended) return; while (lv < D.C && !D.stop && D.got < S.max) { var j = Q.shift(), o; if (!j) { o = null; while (SL.length && !(o = SL[0].next())) SL.shift(); if (!o) break; D.pcs++; OUT.push(o); j = { o: o, pg: 1 }; } go(j); }
      if (!lv && (D.stop || D.got >= S.max || (!Q.length && !SL.some(function (s) { return s.more(); })))) { if (D.got >= S.max && (Q.length || SL.some(function (s) { return s.more(); }))) D.trunc = 1; finish(); }
    };
    var closeP = function (o) {   // a piece is complete
      if (o.pages > 1 && !o.str && o.U && o.U.size < o.rows && !o.re && o.n <= RBIG && !D.stop) { o.re = 1; o.was = o.B; o.B = {}; D.got -= o.rows; o.wr = o.rows; o.rows = 0; o.U = null; o.sz = Math.ceil(o.n * 1.02) + 200; Q.unshift({ o: o, pg: 1, full: 1 }); return; }   // the pages overlapped: the whole piece once more in one answer
      if (o.U) { var dd = o.rows - o.U.size; if (dd > 0) D.dup += dd; o.U = null; } o.ok = 1; if (o.sl) o.sl.seen(o); flush();
    };
    var lost = function (o, pg) { D.lack.push(nmOf(o) + (o.pages > 1 ? " (page " + pg + " of " + o.pages + ")" : "")); };
    var got = function (o, pg, O) {
      good++; html = 0; if (o.ta != null && !D.midn && O.hi > -2147483648 && ((O.hi + 946684800) * 1000 >= o.tb + 864e5 || (O.lo + 946684800) * 1000 < o.ta)) { afresh(); D.mode = "pages"; X.forEach(function (x) { var p = piece(x.q, { whole: 1, can: false, x: x, nm: x.nm }); OUT.push(p); D.pcs++; Q.push({ o: p, pg: 1 }); }); return; } if (o.cnt) { o.x.N = O.T; total(); return; } if (o.ta != null && !D.whole && O.hi > -2147483648 && Math.floor(O.hi / 86400) * 864e5 + 9466848e5 === o.tb && O.hi % 86400) D.whole = 1; if (pg === 1) {
        o.n = Math.max(O.T, O.n); if (o.n0 < 0) o.n0 = o.n; var sz = o.sz || D.R; if (O.n < sz && o.n > O.n && O.n > 0) { sz = O.n; if (!o.re) D.R = Math.min(D.R, O.n); } o.sz = sz;
        if (o.re) { if (O.n < o.n0 * 0.98 && o.was) { o.B = o.was; o.was = null; o.rows = o.wr; D.got += o.rows; o.U = null; o.pages = Object.keys(o.B).length; D.dup += 1; o.ok = 1; return flush(); } o.was = null; o.pages = 1; }
        else { if (o.whole) { o.x.N = o.n; total(); if (o.n > O.n && o.can) { o.pages = 0; o.ok = 1; D.mode = "days"; SL.push(new Slicer(o.x, o.n)); return flush(); } if (!D.mode) D.mode = "one"; }
          var open = o.n % 10000 === 0 && O.n === sz && o.n === O.n; o.open = open; o.pages = o.n ? Math.ceil(o.n / sz) : 1; if (open) o.pages = 2; if (o.pages > 1) { if (!D.mode || D.mode === "one") D.mode = "pages"; if (o.n > 400000) o.str = 1; else o.U = new Set(); var fr = []; for (var g = 2; g <= o.pages; g++) fr.push({ o: o, pg: g }); Q = fr.concat(Q); } o.left = o.pages; }
      } else { if (o.open && O.n >= o.sz && pg >= o.pages) { o.pages++; o.left++; Q.unshift({ o: o, pg: o.pages }); } if (O.T > o.n && !o.open) { o.n = O.T; var np = Math.ceil(o.n / o.sz); if (np > o.pages) { o.left += np - o.pages; for (var z = o.pages + 1; z <= np; z++) Q.unshift({ o: o, pg: z }); o.pages = np; } } }
      if (o.chk && !o.chk(O, pg)) return; if (o.U && O.ims) for (var i = 0; i < O.ims.length; i++) if (O.ims[i]) o.U.add(O.ims[i]); else o.U.add(-(pg * 1e6 + i)); o.B[pg] = O.B; o.rows += O.n; D.got += O.n; total(); if (o.re) return closeP(o); if (--o.left <= 0) closeP(o); else flush();
    };
    var go = function (j) {
      var o = j.o, pg = j.pg, sz = o.cnt ? 1 : o.sz || D.R, g0 = gen; lv++; ask(o, pg, sz).then(function (t) { return work(t, o.cnt); }).then(function (O) { lv--; if (g0 !== gen && !o.cnt) return pump(); if (!o.cnt) tune(O.n); got(o, pg, O); pump(); }, function (e) {
        if ((g0 !== gen && !o.cnt) || D.out) { lv--; return pump(); } var m = String(e && e.message || e); D.retry++; D.last = m; if (D.stop) { lv--; return pump(); } if (o.cnt) { lv--; if (++o.tr < 2) Q.push(j); else o.x.N = -2; return pump(); }
        if (m === "html" && !D.out && ++html > 4) {   // the login is over: what was read stays, the rest is named
          if (!good) { lv--; D.err = "The portal ended the login while reading. Please start again and log in"; ended = 1; return; }
          lv--; D.out = 1; [j].concat(Q).forEach(function (q) { if (!q.o.ok) lost(q.o, q.pg); }); OUT.forEach(function (x) { if (!x.ok && !x.str) { if (D.lack.indexOf(nmOf(x)) < 0 && x.pages < 2) lost(x, 1); D.got -= x.rows; x.B = {}; x.rows = 0; } }); Q = []; SL.forEach(function (s) { var r = s.rest(); if (r) D.lack.push(r); }); SL = []; return lv ? 0 : finish();
        }
        j.tr = (j.tr || 0) + 1; if (m === "html") return setTimeout(function () { lv--; if (!ended) { Q.unshift(j); pump(); } }, 800 * j.tr);
        if (pg === 1 && !o.re && j.tr >= 2) {   // too much for one answer: fewer days, then fewer rows
          if (o.sl && o.ta < o.tb) { var mid = o.ta + Math.floor((o.tb - o.ta) / 864e5 / 2) * 864e5, A = part(o.x, mid + 864e5, o.tb, o.sl), B = part(o.x, o.ta, mid, o.sl), at = OUT.indexOf(o); OUT.splice(at, 1, A, B); D.pcs++; lv--; Q.unshift({ o: A, pg: 1 }, { o: B, pg: 1 }); return pump(); }
          if (o.whole && o.can && j.tr >= 2) { o.pages = 0; o.ok = 1; o.x.N = -1; D.mode = "days"; SL.push(new Slicer(o.x, 0)); lv--; flush(); return pump(); } var cut = [10000, 4000, 1500, 500].filter(function (x) { return x < sz; })[0]; if (cut) { o.sz = cut; D.R = Math.min(D.R, cut); } }
        if (o.re && j.tr >= 2) { o.B = o.was; o.was = null; o.rows = o.wr; D.got += o.rows; D.dup++; o.pages = Object.keys(o.B).length; o.ok = 1; lv--; flush(); return pump(); }
        if (j.tr < 7 && !D.out) { if (/http 5|timeout/.test(m) && D.C > 3) { D.C--; bestC = Math.min(bestC, D.C); rest = 5; } return setTimeout(function () { lv--; Q.unshift(j); pump(); }, 700 * j.tr); }
        lv--; if (pg === 1) { o.n = 0; o.pages = 0; lost(o, 1); o.ok = 1; if (!good && !Q.length && !SL.some(function (s) { return s.more(); }) && !lv) { D.err = "The portal didn't answer (" + m + "). Please try again in a minute"; ended = 1; return; } } else { lost(o, pg); o.B[pg] = []; if (--o.left <= 0) { o.U = null; closeP(o); } } flush(); pump();
      });
    };
    // a list of IMEIs: 2,000 at a time; the first answer shows whether the portal really searched for them
    if (ims.length) {
      D.mode = "imei"; var ways = D.K.ways, IS = new Set(ims.map(Number)), wi = 0, CH = /^get$/i.test(ways[0].m || "") ? 80 : 2000, known = null;
      var build = function (w, Lx) { var q = Object.assign({}, w.q); q[w.k] = w.pre + Lx.join(w.sep) + w.post; return q; }, start = function (w) { X.forEach(function (x) { x.N = -1; for (var i = 0; i < ims.length; i += CH) { var q = build(w, ims.slice(i, i + CH)); Object.keys(x.q).forEach(function (k) { if (k !== w.k && String(x.q[k]) !== String(D.api.q[k])) q[k] = x.q[k]; }); var o = piece(q, { url: w.url, m: w.m, nm: "IMEIs " + (i + 1) + " to " + Math.min(ims.length, i + CH), x: x }); OUT.push(o); Q.push({ o: o, pg: 1 }); } }); D.pcs = Q.length; pump(); };
      var test = async function () {   // two IMEIs that surely stand in the report: does a way bring exactly them?
        D.say = "Checking how the portal searches for IMEIs…"; var t, O, ex = [], i, r; try { t = await ask({ q: D.api.q }, 1, 15); prep(t); O = JSON.parse(t); ex = (O.rows || O.data || []).map(function (z) { return String(z[plan.im]); }).filter(function (z) { return /^\d{15}$/.test(z); }).slice(0, 3); } catch (e) { }
        for (i = 0; i < ways.length; i++) { try { t = await ask({ q: build(ways[i], ims.length > 1 ? ims.slice(0, 200) : ims), url: ways[i].url, m: ways[i].m }, 1, 1000); O = JSON.parse(t); r = O.rows || O.data || []; if (!plan && r.length) prep(t); if (r.length && r.every(function (z) { return IS.has(+z[plan.im]) || IS.has(+z[plan.im2]); })) return i; if (ex.length) { t = await ask({ q: build(ways[i], ex), url: ways[i].url, m: ways[i].m }, 1, 50); O = JSON.parse(t); r = O.rows || O.data || []; if (r.length >= ex.length && r.length <= ex.length * 2 && ex.every(function (z) { return r.some(function (y) { return String(y[plan.im]) === z || String(y[plan.im2]) === z; }); })) return i; } } catch (e) { } } return ex.length ? -1 : 0;
      };
      test().then(function (i) { D.say = ""; if (i < 0) { D.err = "The portal didn't search for a list of IMEIs. Please read the report by Registration Date instead: the BI tools then find the IMEIs in it"; ended = 1; return; } start(ways[i]); }); return;
    }
    var K = D.K, can = !!(K.a && K.b), days = can ? (Date.parse(K.to + "T00:00:00Z") - Date.parse(K.from + "T00:00:00Z")) / 864e5 + 1 : 0, wide = can && ((days >= 8 && !(S.f.fin1 || S.f.finance || []).length && !(S.f.company || []).length) || days >= 100);
    D.say = "The portal counts the rows…"; var sy = setInterval(function () { if (D.got || D.end || D.err) { D.say = ""; clearInterval(sy); } }, 300);
    X.forEach(function (x) { x.N = -1; if (wide) { D.mode = "days"; SL.push(new Slicer(x, 0)); Q.push({ o: piece(x.q, { cnt: 1, x: x }), pg: 1 }); } else { var o = piece(x.q, { whole: 1, can: can && days >= 2, x: x, nm: x.nm }); OUT.push(o); D.pcs++; Q.push({ o: o, pg: 1 }); } }); pump();
  }
  async function regRows(D) {   // without the packed way (an old app): at most 50,000 plain rows
    var L = D.raw || [], i, k, r; D.raw = null; for (i = 0; i < L.length && D.rows.length < 50000; i++) { var u = L[i].u, z = u[3] === 49, gun = async function (b) { return z ? new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()) : b; }, TD = new TextDecoder(), hl = new DataView(u.buffer, u.byteOffset).getUint32(4, true), H = JSON.parse(TD.decode(await gun(u.subarray(8, 8 + hl)))), x = 8 + hl, C = [], R = [], T = regCore(LOGX).ttx;
      var un = function (b, w) { var n = b.length / w | 0, o = new Uint8Array(n * w), a = 0, p, q; for (p = 0; p < w; p++) for (q = p; q < n * w; q += w) o[q] = b[a++]; return o; };
      for (k = 0; k < H.c.length; k++) { var c = H.c[k], b = c.z ? await gun(u.subarray(x, x + c.z)) : null, a; x += c.z || 0; if (c.t === "C") C.push((function (v) { return function () { return v; }; })(c.v || "")); else if (c.t === "D") { var l = new DataView(b.buffer, b.byteOffset).getUint32(0, true), d = JSON.parse(TD.decode(b.subarray(4, 4 + l))), pd = (4 - (4 + l) % 4) % 4, bb = b.subarray(4 + l + pd); a = c.b > 1 ? un(bb, c.b) : bb.slice(); a = c.b === 1 ? a : c.b === 2 ? new Uint16Array(a.buffer, 0, a.length / 2) : new Uint32Array(a.buffer, 0, a.length / 4); C.push((function (d, a) { return function (j) { return d[a[j]]; }; })(d, a)); } else if (c.t === "N") { a = new Float64Array(un(b, 8).buffer); C.push((function (a) { return function (j) { return a[j] === a[j] ? String(a[j]) : ""; }; })(a)); } else if (c.t === "T") { a = new Int32Array(un(b, 4).buffer); C.push((function (a, f) { return function (j) { return T(a[j], f === 2); }; })(a, c.f)); } else { a = TD.decode(b).split("\n"); C.push((function (a) { return function (j) { return a[j]; }; })(a)); } }
      for (r = 0; r < H.n && D.rows.length < 50000; r++) D.rows.push(C.map(function (g) { return g(r); })); } if (D.got > D.rows.length) D.trunc = 1;
  }
  // the service can't be found at all: the pages of the screen, one after the other (small reports)
  async function regScreen(fd, G, S, notes) {
    var D = { t0: Date.now(), got: 0, T: 0, T0: 0, heads: colsOf(G), notes: notes.concat("read from the screen, page by page"), rows: [], api: { how: "screen" }, K: {}, lack: [], on: 1, R: 0, C: 1, mode: "screen" }, wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); }, seen = {}, sig = "", i, j, R; await wait(1500); for (i = 0; i < 300 && busy(); i++) await wait(500); R = screenRows(fd); if (!R.rows.length) return false; regPk(S.id); W.__biRegD = D; if (!D.heads.length) D.heads = R.heads;
    (async function () { for (i = 0; i < 400 && !D.stop; i++) { for (j = 0; j < 240 && busy(); j++) await wait(300); D.T = D.T0 = Math.max(0, totalOf(fd)); if (pageSig(fd) === sig) { await wait(400); if (pageSig(fd) === sig) break; } sig = pageSig(fd); screenRows(fd).rows.forEach(function (r) { var k = JSON.stringify(r); if (seen[k]) return; seen[k] = 1; D.rows.push(D.heads.map(function (h) { return r[h.f] == null ? "" : r[h.f]; })); }); D.got = D.rows.length; var nb = nextBtn(fd); if (!nb) break; tap(nb); await wait(500); } if (S.pack && D.rows.length) for (i = 0; i < D.rows.length; i += 20000) { var p = D.rows.slice(i, i + 20000); regPush(W.__biRegPk, [{ u: await pkBlock(p, D.heads.length), n: p.length }]); } D.t1 = Date.now(); D.end = 1; })(); return true;
  }
  /*@@REGEND*/
  W.__biIlogRun = function (job) {
    try {
      if (job && job.rep === "reg") return regRun(job);   // 🗂 Registeration Imeis (tools/robots/reg.js)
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
          var inCut = function (o) { var y = rk(o[D.cut.f]); return !y || y.k <= D.cut.k; };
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
                if (E.q + (D.over || 0) !== D.tot0 && !D.stop && !D.trunc) D.cntWarn = E.q + (D.over || 0); if (E.q > D.total) D.total = E.q;   // ✔ the rows read against the portal's own total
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
            var add = function (L1) { if (D.cut) { var n1 = L1.length; L1 = L1.filter(inCut); D.over = (D.over || 0) + n1 - L1.length; } var A = [], m = Math.min(L1.length, Math.max(0, ROWMAX - E.q)); if (m < L1.length) D.trunc = true; for (var i = 0; i < m; i++) { var o = L1[i], tv = sv(o[K.t]); tv = LOGX.ist(tv, D.zo || 0); var du = K.du ? parseFloat(sv(o[K.du])) : NaN; A.push({ imei: sv(o[K.im]), partner: sv(o[K.u]), api: sv(o[K.m]), time: tv, req: sv(o[K.q]), res: K.r ? sv(o[K.r]) : "", dur: isNaN(du) ? null : /ms/i.test(K.du) || du > 60 ? du / 1000 : du }); } E.feed(A); D.got = E.q; };   // ⚡ the whole page at once (worked out on the other processor cores when the page allows it)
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
          // 📅 the last day: some portals read “to 31 Dec” as “to 31 Dec 00:00” and leave the whole day out. When the newest row is older than the last day, one small question for one day more tells; then the read goes one day further and only the rows up to the end of the wanted day are kept
          var lastDay = function (r) {
            var q = D.api.q, ks = Object.keys(q).filter(function (k) { return DRX.test(String(q[k] == null ? "" : q[k]).trim()); }), L = listOf(r); if (ks.length !== 2) return r;
            var a = String(q[ks[0]]).trim(), b = String(q[ks[1]]).trim(), kt = a > b ? ks[0] : ks[1]; if (a > b) { var t = a; a = b; b = t; } if (b.length > 10 && !/^00:00(:00)?$/.test(b.slice(11))) return r;
            if (!D.heads.length && L[0]) addHeads(L); var h = D.heads.filter(isTimeH)[0], x = h && L[0] ? rk(L[0][h.f]) : null, b0 = b.slice(0, 10).replace(/-/g, ""); if ((L[0] && !x) || (x && x.k > b0 + "000000")) return r;
            var nx = ymd(Date.parse(b.slice(0, 10) + "T00:00:00Z") + 864e5) + b.slice(10), o = {}; o[kt] = nx; D.ldProbe = 1;
            return ask(1, 20, o).then(function (r2) {
              var L2 = listOf(r2); if (!h && L2[0]) { addHeads(L2); h = D.heads.filter(isTimeH)[0]; } var hit = h && L2.some(function (w) { var y = rk(w[h.f]); return y && y.k.slice(0, 8) === b0 && y.k.slice(8) !== "000000"; }); D.ldProbe = 0; if (!hit) return r;
              q[kt] = nx; D.cut = { f: h.f, k: b0 + "235959" }; return ask(1, SZ);
            }, function () { D.ldProbe = 0; return r; });
          };
          ask(1, SZ).catch(function (e) { if (SZ === 2000) throw e; SZ = 2000; return ask(1, SZ); }).then(lastDay).then(function (r) {
            var L = slim(listOf(r)); if (r && r.total != null) D.total = +r.total; addHeads(L);
            if (!L.length) { D.err = "noapi"; D.fetching = false; return; }
            if (L.length < SZ && D.total > L.length) SZ = L.length;   // the portal caps the page size
            pages[1] = L; D.got = L.length; D.zo = zoneOf(fd, D.heads, L); try { var th = D.heads.filter(isTimeH)[0]; D.ts0 = th && L[0] ? L[0][th.f] : null; } catch (e) { }
            var size = JSON.stringify(L).length;
            if (BIGOK && LOGX.can() && D.total > 0 && (D.total > FULLMAX || D.total * size / L.length > CAP * 0.85 || (D.total >= 10000 && D.total % 10000 === 0))) return packAll(L);
            var N = D.total > 0 ? Math.min(Math.ceil(D.total / SZ), Math.max(S.max * 10, Math.ceil(FULLMAX / SZ))) : 1, next = 2, live = 0;
            var finish = function () { var all = []; for (var q = 1; q <= N; q++) if (pages[q]) all = all.concat(pages[q]); if (D.cut) { var n9 = all.length; all = all.filter(inCut); D.over = n9 - all.length; } all.forEach(function (row) { var j = JSON.stringify(row); D.size2 = (D.size2 || 0) + j.length; if (D.size2 > CAP || D.rows.length >= ROWMAX) { D.trunc = true; return; } D.rows.push(row); }); D.fetching = false; D.allDone = true; };
            var pump = function () {
              while (live < 6 && next <= N && !D.trunc) {
                (function (pg) { live++; var tries = 0, go = function () { ask(pg, SZ).then(function (r2) { var L2 = slim(listOf(r2)); addHeads(L2); pages[pg] = L2; D.got += L2.length; size += JSON.stringify(L2).length; if (size > CAP * 1.2 || D.got >= ROWMAX) { D.trunc = true; next = N + 1; } live--; pump(); }, function () { if (++tries < 3) return setTimeout(go, 800 * tries); D.miss = (D.miss || 0) + 1; live--; pump(); }); }; go(); })(next++);
              }
              if (!live && (next > N || D.trunc)) finish();
            };
            pump();
          }, function () { D.err = "noapi"; D.fetching = false; });
        }
        if (D.allDone) return fin("done", "⚡ Read " + (D.cx ? D.cx.n : D.rows.length).toLocaleString("en-IN") + (D.total > 0 ? " of " + (D.total - (D.over || 0)).toLocaleString("en-IN") : "") + " log rows" + (D.miss ? " (" + D.miss + " pages didn't answer)" : "") + (D.trunc ? " (stopped at the limit of " + (ROWMAX < 1e9 ? ROWMAX.toLocaleString("en-IN") + " rows" : "the size") + " — narrow the dates)" : "") + (D.days ? " · read day by day (" + D.days + " days)" : "") + (D.cntWarn != null ? " · ⚠ the portal counted " + D.tot0.toLocaleString("en-IN") + " rows but " + D.cntWarn.toLocaleString("en-IN") + " came back — read again" : "") + (D.t0 ? tIn(D.t0) : ""));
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
