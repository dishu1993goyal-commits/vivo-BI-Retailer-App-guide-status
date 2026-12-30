/* 📜 API log rows — one shared piece of code for the readers inside vWork / the IMEI Query System and for the BI tool (tools/pages/build.py puts it
   into vivo_elog.js, vivo_ilog.js and prodperm.html). one(): status + the error text EXACTLY as the portal's Response shows it. enc / dec: up to
   70 lakh rows packed small (columns + dictionaries, gzip), with the whole Request / Response kept for the failed rows first. */
var LOGX = (function () {
  "use strict";
  var MK = ["errorMessage", "errorMsg", "errMsg", "errormessage", "ErrorMessage", "message", "Message", "msg", "Msg", "localizedMessage", "exceptionMessage", "detailMessage", "error_description", "faultstring", "reason", "Reason", "remark", "description", "error"], CK = ["errorCode", "errCode", "error_code", "ErrorCode", "subCode", "bizCode"];
  function clean(v) { return String(v == null ? "" : v).replace(/\s+/g, " ").trim(); }
  function junk(v) { return !v || /^(null|undefined|nil|none|true|false|\{\}|\[\]|-|0|200|ok|success(ful(ly)?)?|request success|operation success(ful)?|成功|操作成功|请求成功)[.!]?$/i.test(v); }
  function pj(v) { if (v == null) return null; if (typeof v === "object") return v; var t = String(v).trim(); if (!/^[\[{"]/.test(t)) return null; try { var o = JSON.parse(t); if (typeof o === "string" && /^\s*[\[{]/.test(o)) { try { o = JSON.parse(o); } catch (e) { } } return o && typeof o === "object" ? o : null; } catch (e) { return null; } }
  function deep(o, k, d) { if (!o || typeof o !== "object" || (d || 0) > 5) return undefined; if (k in o && o[k] != null && o[k] !== "") return o[k]; for (var x in o) { if (/stack|trace/i.test(x)) continue; var v = deep(o[x], k, (d || 0) + 1); if (v !== undefined) return v; } return undefined; }
  function un(s) { return String(s).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, "&"); }
  function unj(s) { try { return JSON.parse('"' + s.replace(/\\$/, "") + '"'); } catch (e) { return s; } }
  // every message the response carries, word for word (top level first, repeated ones once)
  function msgs(t, o) {
    var out = [], add = function (v) { if (v && typeof v === "object") return; v = clean(v); if (!junk(v) && out.indexOf(v) < 0) out.push(v); };
    if (o) (function walk(x, d) {
      if (!x || typeof x !== "object" || d > 6) return; if (Array.isArray(x)) { x.slice(0, 5).forEach(function (y) { walk(y, d + 1); }); return; }
      MK.forEach(function (k) { if (k in x) { var v = x[k]; if (typeof v === "string" && /^\s*[\[{]/.test(v)) { var j = pj(v); if (j) return walk(j, d + 1); } add(v); } });
      Object.keys(x).forEach(function (k) { if (/stack|^trace/i.test(k)) return; var v = x[k]; if (v && typeof v === "object") walk(v, d + 1); else if (typeof v === "string" && v.length > 20 && /^\s*[\[{]/.test(v) && MK.indexOf(k) < 0) { var j = pj(v); if (j) walk(j, d + 1); } });
    })(o, 0);
    else {
      var s = String(t || ""), m, rx = /["']?(errorMessage|errorMsg|errMsg|message|msg|localizedMessage|exceptionMessage|detailMessage|reason|remark|description)["']?\s*[:=]\s*"((?:[^"\\]|\\.)*)/gi;
      while ((m = rx.exec(s))) add(unj(m[2]));
      rx = /<(?:\w+:)?(ErrorMessage|ErrMsg|Message|Msg|faultstring|Description|Reason|Remark)\b[^>]*>([^<]*)</gi; while ((m = rx.exec(s))) add(un(m[2]));
      if (!out.length) { m = s.match(/\b(ErrorMessage|ErrMsg|Message|Msg|Remark|Description|Reason)\s*[:=]\s*([^,;}\]\n]{2,400})/i); if (m) add(m[2]); }
    }
    return out;
  }
  function soapNum(t, keys) { var m = String(t || "").match(new RegExp('["\']?\\b(' + keys + ')\\b["\']?\\s*[:=>]\\s*["\']?(-?\\d+)', "i")); return m ? m[2] : null; }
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
      if (!x.imei || !x.partner) { var gx = function (k) { var m = req.match(new RegExp("<" + k + "\\b[^>]*>([^<]*)<", "i")) || req.match(new RegExp("\\b" + k + "\\s*[:=]\\s*\"?([^\",;&}]+)", "i")); return m ? clean(un(m[1])) : ""; }; x.imei = x.imei || gx("strIMEINo") || gx("strIMEI") || gx("IMEINo") || gx("imei"); x.partner = x.partner || gx("strUID") || gx("userID"); }
      var unb = UNB.test(api), sn = soapNum(res, "Status|ResponseCode|ReturnCode|ResultCode|Result|Flag|State"), cn = soapNum(res, "code"); x.code = sn != null ? "Status " + sn : cn != null ? "code " + cn : "";
      if (!res) x.st = "nores"; else if (sn === "-1") x.st = "fail"; else if (sn != null) x.st = sn === (unb ? "0" : "1") ? "ok" : "fail";
      else if (cn != null) x.st = cn === "200" || (cn === "0" && (/success|成功/i.test(res) || !M.length)) ? "ok" : "fail"; else x.st = /success|成功/i.test(res) ? "ok" : /fail|error|exception|失败|invalid|already/i.test(res) ? "fail" : "nores";
      x.model = clean(q.model || q.strModel || q.ModelName || q.modelName || "").slice(0, 60); x.dealer = clean(q.dealerCode || q.dealercode || q.strDealerCode || q.RetailerCode || "").slice(0, 40);
    } else {
      if (!x.imei) x.imei = clean(q.imei || q.IMEI || q.imei1 || (a && (deep(a, "imei") || deep(a, "IMEI"))) || "").replace(/\D/g, "") || x.imei;
      var code = a ? deep(a, "code") : undefined, ps = a ? deep(a, "processStatus") : undefined, typ = a ? clean(deep(a, "@type")) : "", bad = /exception|error|throwable/i.test(typ), ec = ""; if (a) CK.some(function (k) { var v = deep(a, k); if (v != null && typeof v !== "object" && !junk(clean(v))) { ec = clean(v); return true; } return false; });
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
      x.model = clean(q.model || q.modelName || q.productName || q.productModel || (a && (deep(a, "model") || deep(a, "modelName") || deep(a, "productName"))) || "").slice(0, 60); x.dealer = clean(q.dealerCode || q.retailerCode || q.storeCode || (a && (deep(a, "dealerCode") || deep(a, "retailerCode"))) || "").slice(0, 40);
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
    S.add = function (r) {   // r = { imei, partner, api, time, req, res, dur }
      var i = S.n % B0; if (!i) { cur = {}; COL.forEach(function (c) { cur[c[0]] = new c[1](B0); }); CH.push(cur); }
      var x = one(src, r), n = S.n++, im = /^\d{1,15}$/.test(x.imei) ? +x.imei : 0; if (!im || String(im) !== x.imei) xi[n] = x.imei;
      cur.im[i] = im; cur.t[i] = secs(r.time); cur.st[i] = x.st === "ok" ? 0 : x.st === "fail" ? 1 : 2; cur.du[i] = r.dur == null || isNaN(r.dur) ? 65535 : Math.min(65534, Math.round(r.dur * 100)); if (x.st === "ok") S.ok++; else if (x.st === "fail") S.fail++;
      cur.p[i] = dx("p", x.partner); cur.a[i] = dx("a", clean(r.api)); cur.e[i] = dx("e", x.st === "fail" ? x.err : x.msg || ""); cur.c[i] = dx("c", x.code); cur.k[i] = dx("k", x.ec); cur.m[i] = dx("m", x.model); cur.d[i] = dx("d", x.dealer); cur.nt[i] = dx("nt", x.nt);
      if (sz < MB && (x.st === "ok" ? dO < MO : dF < MF)) { var a = String(r.req || "").slice(0, 12000), b = String(r.res || "").slice(0, 20000); sz += a.length + b.length; if (x.st === "ok") dO++; else dF++; buf.push([n, a, b]); if (buf.length >= 1000) flush(); }
    };
    S.done = function () {   // the columns go into gzip piece by piece (no second copy of 70 lakh rows), each piece freed once it is in
      flush();
      return q.then(function () {
        var n = S.n, L = []; COL.forEach(function (c) { var left = n; CH.forEach(function (h) { var k = Math.min(B0, left); if (k > 0) { L.push([h, c[0], k * c[1].BYTES_PER_ELEMENT]); left -= k; } }); }); CH = [];
        var j = 0, rs = new ReadableStream({ pull: function (ct) { if (j >= L.length) return ct.close(); var x = L[j]; L[j++] = null; var a = x[0][x[1]]; x[0][x[1]] = null; ct.enqueue(new Uint8Array(a.buffer, 0, x[2])); } });
        return new Response(rs.pipeThrough(new CompressionStream("gzip"))).arrayBuffer().then(function (b) { return new Uint8Array(b); });
      }).then(function (u) { var s1 = b64p(u); u = null; return gz(JSON.stringify({ N: N, xi: xi })).then(function (v) { return [s1, b64p(v)]; }); }).then(function (L) {
        var blk = [], part = function (P) { return P.map(function (s) { blk.push(s); return blk.length - 1; }); };
        var h = { v: 1, src: src, n: S.n, ok: S.ok, fail: S.fail, cols: part(L[0]), dict: part(L[1]), det: det.map(function (d) { return { b: part(d.s), lo: d.ix[0], hi: d.ix[d.ix.length - 1], n: d.ix.length }; }), nf: dF, no: dO }; h.blk = blk; return h;
      });
    };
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
  return { one: one, msgs: msgs, Enc: Enc, dec: dec, can: can, secs: secs, tstr: tstr, pj: pj, REQ: REQ, luhn: luhn };
})();
