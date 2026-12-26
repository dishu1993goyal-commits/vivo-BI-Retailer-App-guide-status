  // ================= 🔎 IMEI search engine (tools/robots/ims.js, put into vivo_evd.js by tools/pages/build.py) =================
  //   job = { id, mode: "evd", op: "ims", imeis: ["15 digits" or the serial number of an accessory, …], co: "" | company | [companies], want: { f, i, v, l }, know: { imei: company }, cos: [company, …],
  //           al: { platform text: company }, tpl: { f, i, v, sw }, all: 1 (look in every company), slow: 1 (screen only),
  //           only: 1 = 📦 inventory management only: the companies of “co”, or every state company one after the other; lv: [more statuses like “Returned to factory”],
  //           near: { imei: company of a neighbour }, fq: { company: how often it was right }, skip: [companies already looked through], hint: { imei: [state keys from its transfer order] } }
  //   f = Report → Factory → Indian IMEI…            : Platform/State of every IMEI (the state company)
  //   i = Warehouse → Inventory Management → String Query, with that state company chosen at the top right
  //   v = EMI Mgmt → Affordability Mgmt → EMI validation detail (only when asked for)
  //   l = EMI Mgmt → EMI configuration → EMI log: every call of the new APIs for these IMEIs, with all request and response parameters (only when asked for; passwords never leave this page)
  //   First time it works on the screen like a person: every filter emptied, IMEIs typed into the search box, answer read. It remembers which question
  //   the page asked vWork, and from then on asks the same question directly for all IMEIs at once. When that fails, it goes back to the screen.
  //   It only looks: nothing is changed, saved or exported; the company chosen in vWork is put back at the end.
  var IR = {
    f: { lab: "Factory report", app: /^factory$/i, sec: /^report$/i, menu: /^indian\s*imei/i },
    i: { lab: "Inventory management", app: /^inventory\s*management$/i, sec: /^warehouse$/i, menu: /^string\s*query$/i },
    v: { lab: "EMI validation detail", app: /^emi\s*mgmt$/i, sec: null, grp: /^affordability\s*mgmt$/i, menu: /^emi\s*validation\s*det(ail)?s?\.*…?$/i },
    l: { lab: "EMI API log", app: /^emi\s*mgmt$/i, sec: null, grp: /^emi\s*configuration$/i, menu: /^emi\s*log$/i },
    t: { lab: "Agent Level 1 transfer", app: /^agent\s*level\s*(1|i)\s*tran/i, sec: /^distribution$/i, menu: /^(generation|first|1st)\b/i, auto: 1 }   // 🚚 its first list opens by itself
  };
  var IM15 = /^\d{15}$/, IMMASK = /^\d{3,9}\*{2,9}\d{2,8}$/, COKEY = /comp|org|tenant|corp|agency|agent|branch|platf|belong|subsid|cid$/i, SECRETH = /token|auth|cookie|sign|ticket|session|passw|secret|nonce|timestamp|trace|csrf|xsrf/i;
  // ---------- network: every question of the page with its answer (kept in this page only)
  function imsHook(w) {
    if (!w || w.__biImsNet) return; var N; try { N = w.__biImsNet = []; } catch (e) { return; } var n = 0;
    var start = function (r) { r.at = Date.now(); r.done = 0; r.w = w; r.no = ++n; N.push(r); if (N.length > 120) N.shift(); return r; };
    var keepT = function (r, ct) { return (W.__biImsOn || r.no < 110) && !/event-stream|image|video|audio|font|zip|pdf|octet|excel|spreadsheet/i.test(ct || ""); };   // files and live streams are left alone
    var end = function (r, st, t) { r.st = st; r.done = Date.now(); if (t && (W.__biImsOn ? t.length < 4e6 : r.no < 110 && t.length < 6e5) && /^\s*[\[{]/.test(t)) r.t = t; else r.t = ""; var sz = 0; for (var i = N.length - 1; i >= 0; i--) { sz += (N[i].t || "").length; if (sz > 14e6) N[i].t = ""; } if (W.__biImsWake) try { W.__biImsWake(); } catch (e) { } };
    var abs = function (u) { try { return new w.URL(String(u), w.location.href).href; } catch (e) { return String(u || ""); } }, bodyS = function (b) { return typeof b === "string" ? b : b == null ? "" : (w.URLSearchParams && b instanceof w.URLSearchParams) ? b.toString() : (w.FormData && b instanceof w.FormData) ? fdS(b) : null; };
    var cutD = function (m, b) {   // a filter that stays in its box (a date, a chosen value): vWork's question for these IMEIs goes out without it
      var C = W.__biCut, has = function (s) { return C.im.some(function (x) { return s.indexOf(x) >= 0; }); }, nb = b, hit = {}; if (!C || typeof b !== "string" || !b || !has(b)) return b;
      if (C.date) { var o = noDates({ url: "", method: m, body: b, headers: {} }); if (o && o.body && o.body !== b) { nb = o.body; hit.date = 1; } }
      var isW = function (v) { return typeof v === "string" && Object.keys(C.words).filter(function (k) { return C.words[k] === v.trim(); })[0]; }; if (Object.keys(C.words).length) { if (/^\s*[{\[]/.test(nb)) { var j = pj(nb); (function walk(x, d) { if (!x || typeof x !== "object" || d > 7) return; if (Array.isArray(x)) return x.forEach(function (y) { walk(y, d + 1); }); Object.keys(x).forEach(function (k) { var v = x[k], w1 = Array.isArray(v) ? v.length && v.every(isW) && isW(v[0]) : isW(v); if (w1) { hit[w1] = 1; delete x[k]; } else walk(v, d + 1); }); })(j, 0); if (j) nb = JSON.stringify(j); } else nb = nb.split("&").filter(function (p) { var w1 = isW(dec(p.slice(p.indexOf("=") + 1))); if (w1) hit[w1] = 1; return !w1; }).join("&"); }
      if (!Object.keys(hit).length || !has(nb)) return b; Object.assign(C.hit, hit); C.n++; return nb;
    };
    try { var of = w.fetch; if (of) w.__biImsFetch = of; if (of) w.fetch = function (inp, init) { var r = null; try { if (W.__biCut && init && typeof init.body === "string") { var fb = cutD(init.method, init.body); if (fb !== init.body) { init = Object.assign({}, init, { body: fb }); arguments[1] = init; } } if (W.__biTok && init && init.headers) { var h0 = hdrObj(init.headers), hx = 0; Object.keys(h0).forEach(function (k) { if (W.__biTok[h0[k]]) { h0[k] = W.__biTok[h0[k]]; hx = 1; } }); if (hx) { init = Object.assign({}, init, { headers: h0 }); arguments[1] = init; } } r = start({ u: abs(typeof inp === "string" ? inp : inp && inp.url || inp), m: String((init && init.method) || (inp && inp.method) || "GET").toUpperCase(), h: Object.assign({}, hdrObj(inp && inp.headers), hdrObj(init && init.headers)), b: bodyS(init && init.body) }); } catch (e) { } return of.call(this, inp, init).then(function (x) { try { if (W.__biImtWant && x.ok && /octet|sheet|excel|zip|download/i.test(x.headers.get("content-type") + " " + x.headers.get("content-disposition"))) x.clone().arrayBuffer().then(function (b) { W.__biImtGot(b); }, function () { }); } catch (e) { } try { if (r && !keepT(r, x.headers.get("content-type"))) end(r, x.status, ""); else if (r) x.clone().text().then(function (t) { end(r, x.status, t); }, function () { end(r, x.status, ""); }); } catch (e) { } return x; }, function (e) { if (r) end(r, 0, ""); throw e; }); }; } catch (e) { }
    try {
      var XP = w.XMLHttpRequest.prototype, XO = XP.open, XH = XP.setRequestHeader, XS = XP.send;
      XP.open = function (m, u) { try { this.__biq = { u: abs(u), m: String(m || "GET").toUpperCase(), h: {} }; } catch (e) { } return XO.apply(this, arguments); };
      XP.setRequestHeader = function (k, v) { var nv = v; try { if (W.__biTok && !this.__biOwn && W.__biTok[v]) nv = W.__biTok[v]; if (this.__biq) this.__biq.h[k] = nv; } catch (e) { } return nv === v ? XH.apply(this, arguments) : XH.call(this, k, nv); };
      XP.send = function (body) { var x = this, r = null; try { if (x.__biq && !x.__biOwn) { if (W.__biCut && typeof body === "string") { var cb = cutD(x.__biq.m, body); if (cb !== body) { body = cb; arguments[0] = cb; } } x.__biq.b = bodyS(body); r = start(x.__biq); x.addEventListener("loadend", function () { try { if (W.__biImtWant && x.status === 200 && x.response && typeof x.response === "object" && /blob|arraybuffer/.test(x.responseType)) W.__biImtGot(x.response); } catch (e) { } var t = ""; if (keepT(r, "")) try { t = !x.responseType || x.responseType === "text" ? x.responseText : x.responseType === "json" ? JSON.stringify(x.response) : ""; } catch (e) { } end(r, x.status, t); }); } } catch (e) { } return XS.apply(this, arguments); };
    } catch (e) { }
  }
  function fdS(b) { var L = []; try { b.forEach(function (v, k) { if (typeof v === "string") L.push(encodeURIComponent(k) + "=" + encodeURIComponent(v)); }); } catch (e) { } return "\u0001" + L.join("&"); }   // form data, marked so that it is sent the same way again
  function imsHooks() { docs().forEach(function (d) { imsHook(d.defaultView); }); }
  function netAll() { var L = []; docs().forEach(function (d) { var w = d.defaultView; if (w && w.__biImsNet) L.push.apply(L, w.__biImsNet); }); return L.sort(function (a, b) { return a.at - b.at; }); }
  function dec(s) { s = String(s || ""); try { return decodeURIComponent(s.replace(/\+/g, " ")); } catch (e) { return s; } }
  function askedFor(r, part) { var s = (r.b || "") + " " + r.u; if (/%/.test(s)) s += " " + dec(s); return part.some(function (x) { return s.indexOf(x) >= 0; }); }
  try { if (/(^|\.)vivo\.(xyz|com|in|com\.cn)$/i.test(location.hostname) || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) imsHook(W); } catch (e) { }
  // ---------- waiting: quick on screen events and answers, not slowed down in a background tab
  var TKW = null, WK = []; W.__biImsWake = function () { WK.splice(0).forEach(function (f) { f(); }); };
  function sleep(ms) {
    if (!D0.hidden) return new Promise(function (r) { setTimeout(r, ms); });
    if (TKW === null) { try { var wk = new Worker(URL.createObjectURL(new Blob(["onmessage=function(e){setTimeout(function(){postMessage(e.data[0])},e.data[1])}"], { type: "text/javascript" }))), wt = {}, wi = 0; wk.onmessage = function (e) { var f = wt[e.data]; delete wt[e.data]; if (f) f(); }; TKW = function (t) { return new Promise(function (r) { var i = ++wi, done = 0, f = function () { if (!done) { done = 1; delete wt[i]; r(); } }; wt[i] = f; wk.postMessage([i, t]); setTimeout(f, t + 1500); }); }; } catch (e) { TKW = false; } }
    return TKW ? TKW(ms) : new Promise(function (r) { setTimeout(r, ms); });
  }
  async function until(fn, ms, step) {   // the first true answer of fn, or null after ms
    var t0 = Date.now(), v; for (;;) { try { v = fn(); } catch (e) { v = null; } if (v) return v; if (W.__biImsE && W.__biImsE.login) t0 = Date.now(); if (Date.now() - t0 >= ms) return null; if (W.__biImsE && W.__biImsE.stop) throw "stop"; await new Promise(function (r) { var d = 0, go = function () { if (!d) { d = 1; r(); } }; WK.push(go); sleep(step || 70).then(go); }); }
  }
  // ---------- small tools
  function nc(s) { return String(s == null ? "" : s).toLowerCase().replace(/[^a-z0-9]/g, ""); }
  function pj(t) { try { return JSON.parse(t); } catch (e) { return null; } }
  function prim(v) { return v == null || typeof v !== "object"; }
  function at(o, p) { return (p || []).reduce(function (x, k) { return x == null ? undefined : x[k]; }, o); }
  function setAt(o, p, v) { var x = o; for (var i = 0; i < p.length - 1; i++) { if (x[p[i]] == null || typeof x[p[i]] !== "object") return false; x = x[p[i]]; } x[p[p.length - 1]] = v; return true; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  // numbers of the list: IMEIs, and serial numbers of accessories (watch, charger, extender …). vWork keeps both in the same field
  var SNX = {}, SNN = 0;
  function snAdd(L) { (L || []).forEach(function (x) { if (isSN(x) && !SNX[x]) { SNX[x] = 1; SNN++; } }); }
  function codeX(s) { return String(s == null ? "" : s).replace(/[^A-Za-z0-9]/g, "").toUpperCase(); }
  function isCode(x) { return IM15.test(x || "") || isSN(x); }
  function isNo(v) { v = String(v == null ? "" : v).trim(); if (IM15.test(v) || IMMASK.test(v)) return true; if (!SNN || v.length < 6 || v.length > 30) return false; v = v.toUpperCase(); return SNX[v] === 1 || (v.indexOf("*") > 2 && Object.keys(SNX).some(function (x) { return maskEq(v, x); })); }
  function nW(L) { var s = L.filter(isSN).length, n = L.length; return n + " " + (!s ? "IMEI" : s === n ? "serial number" : "number") + (n === 1 ? "" : "s"); }
  // the list of rows in an answer: the longest list of objects that carries such numbers (whole or as 86746*****18595)
  function rowsIn(j) {
    var best = null; (function walk(o, p, d) {
      if (o == null || typeof o !== "object" || d > 7) return;
      if (Array.isArray(o)) { if (o.length && o[0] && typeof o[0] === "object" && !Array.isArray(o[0])) { var ki = Object.keys(o[0]).filter(function (k) { return o.slice(0, 5).some(function (r) { return isNo(r && r[k]); }); }); if (ki.length && (!best || o.length > best.arr.length)) { best = { arr: o, p: p, ki: ki }; } } for (var i = 0; i < Math.min(o.length, 3); i++) walk(o[i], p.concat(i), d + 1); return; }
      Object.keys(o).forEach(function (k) { if (typeof o[k] === "string" && /^\s*[\[{]/.test(o[k]) && o[k].length > 40) { return; } walk(o[k], p.concat(k), d + 1); });
    })(j, [], 0);
    if (best) { var im = best.ki.filter(function (k) { return /imei/i.test(k) && !/2|ii$/i.test(k); })[0] || best.ki.filter(function (k) { return !/2$/.test(k); })[0] || best.ki[0]; best.im = im; best.im2 = best.ki.filter(function (k) { return k !== im; })[0] || ""; }
    return best;
  }
  function msgOf(j) { var m = ""; (function w(o, d) { if (m || !o || typeof o !== "object" || d > 3) return; ["msg", "message", "errorMsg", "errMsg", "errorMessage", "desc"].forEach(function (k) { if (!m && typeof o[k] === "string" && o[k].length > 1 && o[k].length < 300) m = o[k]; }); Object.keys(o).forEach(function (k) { if (o[k] && typeof o[k] === "object" && !Array.isArray(o[k])) w(o[k], d + 1); }); })(j, 0); return m; }
  function codeOf(j) { if (!j || typeof j !== "object") return null; var k = ["code", "status", "retCode", "resultCode", "errno", "errorCode", "success"].filter(function (x) { return x in j && prim(j[x]); })[0]; return k ? [k, j[k]] : null; }
  function limitOf(s) { s = String(s || ""); if (!/(max|most|exceed|up\s*to|more\s*than|limit|at\s*a\s*time|最多|超过|不能超)/i.test(s)) return 0; var m = (s.match(/\d{1,5}/g) || []).map(Number).filter(function (x) { return x > 0 && x < 20000; }); return m.length ? Math.min.apply(null, m) : 0; }
  // ---------- the same question again, for other IMEIs
  var TOKX = /[A-Za-z0-9]{6,30}/g;
  function isIn(x, F) { x = String(x).trim(); return IM15.test(x) || !!F[x.toUpperCase()]; }
  function imFill(v, F, to, C) {
    if (Array.isArray(v)) {
      if (v.length && v.every(function (x) { return (typeof x === "string" || typeof x === "number") && isIn(x, F); }) && v.some(function (x) { return F[String(x).trim().toUpperCase()]; })) { C.n++; return to.map(function (x) { return typeof v[0] === "number" && IM15.test(x) ? +x : x; }); }
      if (v.length && v.every(function (x) { return x && typeof x === "object" && !Array.isArray(x) && Object.keys(x).some(function (k) { return prim(x[k]) && F[String(x[k]).trim().toUpperCase()]; }); })) { C.n++; var o0 = v[0], kk = Object.keys(o0).filter(function (k) { return prim(o0[k]) && F[String(o0[k]).trim().toUpperCase()]; })[0]; return to.map(function (x) { var c = clone(o0); c[kk] = x; return c; }); }
      return v.map(function (x) { return imFill(x, F, to, C); });
    }
    if (v && typeof v === "object") { Object.keys(v).forEach(function (k) { v[k] = imFill(v[k], F, to, C); }); return v; }
    if (typeof v === "string") {
      var m = v.match(TOKX); if (!m || !m.some(function (x) { return F[x.toUpperCase()]; })) return v;
      if (/^\s*[\[{]/.test(v)) { var j = pj(v); if (j) return JSON.stringify(imFill(j, F, to, C)); }
      if (m.every(function (x) { return isIn(x, F); }) && /^[\s,;|，；、]*$/.test(v.replace(TOKX, ""))) { var sp = (v.match(/[A-Za-z0-9]{6}([^A-Za-z0-9]+)[A-Za-z0-9]{6}/) || [])[1] || ",", tr = (v.match(/[A-Za-z0-9]([^A-Za-z0-9]+)$/) || [])[1] || ""; C.n++; return to.join(sp) + tr; }
    }
    return v;
  }
  function pairs(s, F, to, C) { return String(s).split("&").map(function (p) { var i = p.indexOf("="); if (i < 0) return p; var v = dec(p.slice(i + 1)); if (!(v.match(TOKX) || []).some(function (x) { return F[x.toUpperCase()]; })) return p; var n = imFill(v, F, to, C); return n === v ? p : p.slice(0, i + 1) + encodeURIComponent(n); }).join("&"); }
  function sepOf(tp) { return tp.from && tp.from.length > 1; }
  function askWith(tp, imeis) {   // { url, method, headers, body, kind, w } for these IMEIs, or null
    var F = {}, C = { n: 0 }; tp.from.forEach(function (x) { F[x] = 1; }); var u = tp.o + tp.p, qi = u.indexOf("?"), b = tp.b || "";
    if (/^\s*[\[{]/.test(b)) { var j = pj(b); if (j) b = JSON.stringify(imFill(j, F, imeis, C)); } else if (/=/.test(b)) b = pairs(b, F, imeis, C);
    if (qi >= 0) u = u.slice(0, qi + 1) + pairs(u.slice(qi + 1), F, imeis, C);
    return C.n ? { url: u, method: tp.m, body: b, kind: "xhr" } : null;
  }
  function seg2(u) { try { return new URL(u, location.href).pathname.split("/").slice(0, 3).join("/"); } catch (e) { return ""; } }
  function liveHdrs(tp, since) {   // header names from the learned question, values from what the page sends right now
    var near = {}, cur = {}, o = {}, miss = [], sg = seg2(tp.o + (tp.p || "")); netAll().forEach(function (r) { if (since && r.at < since) return; if (r.u.indexOf(tp.o + "/") !== 0) return; var nr = tp.p && seg2(r.u) === sg; Object.keys(r.h || {}).forEach(function (k) { cur[k.toLowerCase()] = r.h[k]; if (nr) near[k.toLowerCase()] = r.h[k]; }); });
    (tp.hn || []).forEach(function (n) { var l = n.toLowerCase(), c = (tp.hc || {})[l], v; if (l === "content-type") v = c || cur[l]; else if (COKEY.test(l)) v = near[l] != null ? near[l] : cur[l], c = null; else v = near[l] != null ? near[l] : c != null ? c : cur[l]; if (v == null) { if (c != null) o[n] = c; else miss.push(n); } else o[n] = (W.__biTok && W.__biTok[v]) || v; }); return { h: o, miss: miss };
  }
  function xhr1(method, url, headers, body) {
    return new Promise(function (res, rej) {
      try { var x = new W.XMLHttpRequest(); x.__biOwn = 1; x.open(method || "GET", url, true); x.withCredentials = true; Object.keys(headers || {}).forEach(function (k) { if (body && body.charAt(0) === "\u0001" && /^content-type$/i.test(k)) return; try { x.setRequestHeader(k, headers[k]); } catch (e) { } }); x.timeout = 60000; x.onload = function () { res({ st: x.status, j: pj(x.responseText), t: x.responseText }); }; x.onerror = x.ontimeout = function () { rej("net"); }; if (body && body.charAt(0) === "\u0001") { var fd = new W.FormData(); body.slice(1).split("&").forEach(function (p) { var i = p.indexOf("="); if (i > 0) fd.append(dec(p.slice(0, i)), dec(p.slice(i + 1))); }); body = fd; } x.send(/^(GET|HEAD)$/i.test(method || "GET") ? null : body); } catch (e) { rej("send"); }
    });
  }
  function sizeOf(rq) { var z = 0; try { var w = function (x, d) { if (!x || typeof x !== "object" || d > 3) return; Object.keys(x).forEach(function (k) { if (SZ_RX.test(k) && +x[k] > 0) z = z || +x[k]; else if (x[k] && typeof x[k] === "object") w(x[k], d + 1); }); }; if (/^\s*[{\[]/.test(rq.body || "")) w(JSON.parse(rq.body), 0); else (rq.body || "").replace(/^\u0001/, "").split("&").concat((rq.url.split("?")[1] || "").split("&")).forEach(function (p) { var i = p.indexOf("="); if (i > 0 && SZ_RX.test(dec(p.slice(0, i))) && +p.slice(i + 1) > 0) z = z || +p.slice(i + 1); }); } catch (e) { } return z || 20; }
  var GATE = { n: 0, max: 6, q: [] };   // never more than six questions on their way
  async function gate(fn) { while (GATE.n >= GATE.max) await new Promise(function (r) { GATE.q.push(r); }); GATE.n++; try { return await fn(); } finally { GATE.n--; var f = GATE.q.shift(); if (f) f(); } }
  // asks for up to 200 IMEIs at a time, four questions side by side, every page of the answer. tail = a number that is surely there, put at the end of every list (→ .tl: did it come back?) · cx.ech = numbers that go along in every list
  async function askDirect(tp, imeis, cx, tail) {
    var Q = [], out = [], tl = [], i, hk = Object.keys((cx && cx.h) || {}).map(function (k) { return k.toLowerCase(); }), LH = function () { var x = liveHdrs(tp, cx && cx.since); x.miss = x.miss.filter(function (n) { return hk.indexOf(n.toLowerCase()) < 0; }); return x; }, H = LH(); if (H.miss.length) H = await until(function () { var x = LH(); return x.miss.length ? null : x; }, 2500, 40) || LH();
    if (H.miss.length) throw "headers: " + H.miss.join(","); if (cx && cx.h) Object.keys(cx.h).forEach(function (k) { var kk = Object.keys(H.h).filter(function (x) { return x.toLowerCase() === k.toLowerCase(); })[0] || k; H.h[kk] = cx.h[k]; });
    var size = Math.max(1, Math.min(200, tp.max || 200)), X = size > 8 ? ((cx && cx.ech) || []).filter(function (x) { return imeis.indexOf(x) < 0 && x !== tail; }) : [], sz1 = (tail && size > 1 ? size - 1 : size) - X.length, FT = tail ? finder([tail]) : null; for (i = 0; i < imeis.length; i += sz1) Q.push(tail && size > 1 ? imeis.slice(i, i + sz1).concat(X, tail) : imeis.slice(i, i + sz1).concat(X)); if (tail && size === 1) Q = [[tail]].concat(Q);
    var one = async function (part, dep) {
      var rq = askWith(tp, part), fd = 0; if (!rq) throw "shape"; if (cx && cx.b && cx.b.length && /^\s*[\[{]/.test(rq.body)) { var bj = pj(rq.body); cx.b.forEach(function (z) { setAt(bj, z[0], z[1]); }); rq.body = JSON.stringify(bj); }
      if (cx && cx.q && cx.q.length) { var qx = function (t) { return t.split("&").map(function (p) { var i = p.indexOf("="), k = i > 0 ? dec(p.slice(0, i)) : "", z = cx.q.filter(function (y) { return y[0] === k; })[0]; return z ? p.slice(0, i + 1) + encodeURIComponent(z[1]) : p; }).join("&"); }, qi = rq.url.indexOf("?"); if (qi >= 0) rq.url = rq.url.slice(0, qi + 1) + qx(rq.url.slice(qi + 1)); if (rq.body && !/^\s*[\[{]/.test(rq.body)) rq.body = (rq.body.charAt(0) === "\u0001" ? "\u0001" : "") + qx(rq.body.replace(/^\u0001/, "")); }
      if (rq.body && rq.body.charAt(0) === "\u0001") { fd = 1; rq.body = rq.body.slice(1); }
      var go = async function (pg, sz) { var r = reqWith(rq, pg, sz), ask1 = function () { return gate(function () { return xhr1(rq.method, r ? r.url : rq.url, H.h, (fd ? "\u0001" : "") + (r ? r.body : rq.body || "")); }); }, a = await ask1(); if (/^(429|502|503|504)$/.test(a.st)) { GATE.max = Math.max(1, GATE.max >> 1); await sleep(800); a = await ask1(); } if (a.st === 401 || a.st === 403) throw "login"; if (a.st !== 200 || !a.j) throw "http " + a.st; var R = rowsIn(a.j), c = codeOf(a.j), ms = msgOf(a.j), lim = R ? 0 : limitOf(ms); if (lim && lim < part.length) throw { lim: lim }; if (!R && tp.sc && c && String(c[1]) !== String(tp.sc[1])) throw { bad: "answer: " + ms.slice(0, 90) }; return { arr: R ? R.arr : [], total: totalIn(a.j), paged: !!r }; };
      var own = sizeOf(rq), SZ = tp.ps ? [tp.ps, own] : [Math.max(100, Math.min(1000, part.length * (tp.pp || 5))), 100, own], a = null;
      for (var q0 = 0; q0 < SZ.length && !a; q0++) { try { a = await go(1, SZ[q0]); if (q0) tp.ps = SZ[q0]; } catch (e) { if (cx && cx.once) throw e && (e.lim || e.bad) ? "more" : e; if (e && e.lim && (dep || 0) < 6) { tp.max = e.lim; var L = []; for (var q = 0; q < part.length; q += e.lim) L = L.concat(await one(part.slice(q, q + e.lim), (dep || 0) + 1)); return L; } if (e === "login" || q0 === SZ.length - 1) throw e && e.bad || e; } }
      var all = a.arr.slice(), per = all.length, p, b2; if (cx && cx.once) { if (a.paged && per && (a.total > per || (a.total < 0 && per >= 10 && per >= (tp.ps || 100)))) throw "more"; return all; } if (a.paged && per && a.total > per) { for (p = 2; p <= Math.min(80, Math.ceil(a.total / per)); p++) { b2 = await go(p, per); if (!b2.arr.length) break; all = all.concat(b2.arr); } if (all.length < a.total && all.length < part.length) throw "pages"; }
      else if (a.paged && per >= 10 && a.total < 0) { var k1 = JSON.stringify(a.arr[0]); for (p = 2; p <= 40; p++) { b2 = await go(p, per); if (!b2.arr.length || JSON.stringify(b2.arr[0]) === k1) break; all = all.concat(b2.arr); if (b2.arr.length < per) break; } }
      return all;
    };
    var nx = 0, dn = 0, work = async function () { while (nx < Q.length) { var k = nx++; out[k] = await one(Q[k]); if (tail) tl[k] = out[k].some(function (o) { return whose(o, tp, FT, 1).length > 0; }); dn += Q[k].length; if (cx && cx.say) cx.say(dn); } }; await Promise.all((cx && cx.once ? Q : [1, 1, 1, 1]).map(work));
    var A = [].concat.apply([], out); if (tail) { A.tl = size > 1 ? tl : [tl[0]]; if (size > 1 && tl.some(Boolean) && !tl.every(Boolean)) { A = [].concat.apply([], out.filter(function (x, k) { return tl[k]; })); A.tl = tl; } } return A;   // a list without its sure number is not proven (cut off, or answered for the company before): it is asked again
  }
  // the same, and proven to be complete: a number that is surely there stands at the end of the list. When it comes back, vWork has read the list to its end (a service that quietly cuts long lists is found out this way).
  // tp.okN = so many numbers in one list were read to the end; from then on nothing is asked twice
  async function askSure(tp, imeis, cx, tail) {
    var A = await askDirect(tp, imeis, cx, tail), FI = finder(imeis), h = {}, see = function (B) { B.forEach(function (o) { whose(o, tp, FI, 1).forEach(function (x) { h[x] = 1; }); }); }, z = Math.max(1, Math.min(200, tp.max || 200)), len = Math.min(z, imeis.length + (tail ? 1 : 0)), okN = function (k) { if (k > (tp.okN || 0)) tp.okN = k; }, M, n, B, x0, cut, end, alone = 0, OL = W.__biOkL = W.__biOkL || {};
    see(A); if (A.tl && A.tl.every(Boolean)) { okN(len); OL[tp.p] = Math.max(OL[tp.p] || 0, len); return A; } cut = !!A.tl && A.tl.some(Boolean);   // in one list it came back, in another it didn't
    if (!cut && A.tl && len > 12 && len > (OL[tp.p] || 0)) { var FA = finder([tail]); B = await askDirect(tp, [tail], cx); if (B.some(function (o) { return whose(o, tp, FA, 1).length > 0; })) { cut = true; alone = 1; tp.okN = 0; A = []; A.tl = [false]; h = {}; } }   // it is there, so the long list was not read to its end, or it was answered for the company before: nothing of that answer counts
    for (n = 0; n < 6; n++) {
      M = imeis.filter(function (x) { return !h[x]; }); if (!M.length) break; if (!cut) {
        if (len <= (tp.okN || 0) || M.length === imeis.length) break; end = false; for (var i = 0; i < imeis.length; i += z) { var P = imeis.slice(i, i + z); if (P.length > 20 && P.slice(-3).every(function (x) { return !h[x]; })) end = true; } if (!end) { if (!n) okN(len); break; } }   // the end of every list was answered
      x0 = cut && tail && A.tl && (alone || A.tl.some(Boolean)) ? tail : imeis.filter(function (x) { return h[x]; })[0]; if (!x0) break; if (cut && n) tp.max = z = Math.max(20, Math.floor(Math.min(z, len) / 2));
      B = await askDirect(tp, M, cx, x0); if (B.tl.some(Boolean) || !tail) { var tl9 = A.tl; see(B); A = A.concat(B); A.tl = tl9; } if (B.tl.every(Boolean)) { okN(Math.min(z, M.length + 1)); break; } cut = true;
    }
    return A;
  }
  // IMEI or 86746*****18595 → the IMEIs of the list it can be
  function finder(L) {
    var S = {}, by = {}; L.forEach(function (x) { S[x] = 1; });
    return function (m) { m = String(m == null ? "" : m).replace(/\s/g, "").toUpperCase(); if (S[m]) return [m]; var a = m.indexOf("*"); if (a < 3) return []; var b = m.length - 1 - m.lastIndexOf("*"), k = a + "," + b + "," + m.length; if (!by[k]) { by[k] = {}; L.forEach(function (x) { if (x.length !== m.length) return; var q = x.slice(0, a) + "|" + x.slice(x.length - b); (by[k][q] = by[k][q] || []).push(x); }); } return (by[k][m.slice(0, a) + "|" + m.slice(m.length - b)] || []).filter(function (x) { return maskEq(m, x); }); };
  }
  // the numbers of the list that a row of the answer belongs to; the serial number of an accessory can stand in a field of its own
  function whose(o, tp, FI, both) {
    var a = FI(at(o, String(tp.im).split("."))), b = tp.im2 && (both || !a.length) ? FI(at(o, String(tp.im2).split("."))) : []; if (a.length || b.length) return both ? a.concat(b) : a.length ? a : b;
    if (!SNN || !o || typeof o !== "object") return []; var r = []; Object.keys(o).some(function (k) { var v = o[k]; if (!prim(v) || v == null || String(v).length < 6) return false; r = FI(v).filter(isSN); return r.length > 0; }); return r;
  }
  // ---------- columns: which field of the answer stands under which heading (asked from the table itself, else compared by the values on the screen)
  function colPairs(L) { var out = [], tx = function (t) { return typeof t === "string" ? t : typeof t === "number" ? String(t) : ""; }; (function w(A, g) { (A || []).forEach(function (c) { if (!c || typeof c !== "object") return; var gt = tx(c.title) || tx(c.label); if (Array.isArray(c.children) && c.children.length) return w(c.children, gt); var k = c.dataIndex != null ? c.dataIndex : c.field != null ? c.field : c.property != null ? c.property : c.prop != null ? c.prop : c.key != null ? c.key : c.colKey, t = tx(c.title) || tx(c.label) || tx(c.headerName) || tx(c.name) || tx(c.columnName); if (Array.isArray(k)) k = k.join("."); if (typeof k === "string" && k && t) out.push([t.trim(), k, String(g || "").trim()]); }); })(L, ""); return out; }
  function compCols(el, heads) {
    var want = {}; heads.forEach(function (h) { if (h) want[nc(h)] = 1; }); var good = function (L) { var P = colPairs(L), n = P.filter(function (p) { return want[nc(p[0])]; }).length; return n >= Math.max(3, Object.keys(want).length * 0.5) ? P : null; };
    var tryO = function (o) { if (!o || typeof o !== "object") return null; var r = null; ["columns", "tableColumns", "columnList", "tableColumn", "fullColumn", "innerColumns", "showColumns", "cols"].some(function (k) { var v; try { v = o[k]; if (v && !Array.isArray(v) && Array.isArray(v.value)) v = v.value; } catch (e) { } if (Array.isArray(v) && v.length > 2) r = good(v); return !!r; }); if (!r) { try { if (typeof o.getTableColumn === "function") { var g = o.getTableColumn(); r = good(g.fullColumn || g.collectColumn); } } catch (e) { } } if (!r) { try { if (o.store && o.store.states) { var sc = o.store.states.columns; r = good(sc && sc.value || sc || []); } } catch (e) { } } return r; };
    var e, k, r;
    for (e = el, k = 0; e && k < 10; e = e.parentElement, k++) {   // Vue 2 / React keep the component on the element
      try { var vm = e.__vue__, d = 0; while (vm && d++ < 7) { r = tryO(vm) || tryO(vm.$props) || tryO(vm._data); if (r) return r; vm = vm.$parent; } } catch (x) { }
      try { var fk = Object.keys(e).filter(function (q) { return /^__react(Fiber|InternalInstance)\$/.test(q); })[0], fb = fk && e[fk], d2 = 0; while (fb && d2++ < 45) { r = tryO(fb.memoizedProps); if (r) return r; fb = fb.return; } } catch (x) { }
      try { var ci = e.__vueParentComponent, d3 = 0; while (ci && d3++ < 9) { r = tryO(ci.props) || tryO(ci.setupState) || tryO(ci.ctx) || tryO(ci.exposed); if (r) return r; ci = ci.parent; } } catch (x) { }
    }
    try {   // Vue 3 in production: from the app's root down to the table
      var roots = []; for (e = el; e; e = e.parentElement) if (e._vnode || e.__vue_app__) roots.push(e._vnode || (e.__vue_app__._instance && e.__vue_app__._instance.subTree)); var st = roots.filter(Boolean), seen = 0;
      while (st.length && seen++ < 30000) { var vn = st.pop(); if (!vn || typeof vn !== "object") continue; var c = vn.component; if (c) { r = tryO(c.props) || tryO(c.setupState) || tryO(c.exposed) || tryO(c.ctx); if (r) return r; if (c.subTree) st.push(c.subTree); } if (Array.isArray(vn.children)) for (var i = 0; i < vn.children.length; i++) if (vn.children[i] && typeof vn.children[i] === "object") st.push(vn.children[i]); if (vn.suspense && vn.suspense.activeBranch) st.push(vn.suspense.activeBranch); }
    } catch (x) { }
    return null;
  }
  var DTF = { d: function (d, p) { return d.y + p + d.m + p + d.d; }, t: function (d) { return d.h + ":" + d.i; }, ts: function (d) { return d.h + ":" + d.i + ":" + d.s; } };
  function dparts(v) { var s = String(v == null ? "" : v).trim(), m = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?:[T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(s), z = function (x) { return ("0" + (x || 0)).slice(-2); }; if (m) return { y: m[1], m: z(m[2]), d: z(m[3]), h: z(m[4]), i: z(m[5]), s: z(m[6]) }; if (/^\d{12,13}$/.test(s) && +s > 1e12 && +s < 3e12) { var x = new Date(+s); return { y: "" + x.getFullYear(), m: z(x.getMonth() + 1), d: z(x.getDate()), h: z(x.getHours()), i: z(x.getMinutes()), s: z(x.getSeconds()) }; } return null; }
  function utcN(v) { var s = String(v == null ? "" : v).trim(), m = /^(\d{4})\D(\d{1,2})\D(\d{1,2})(?:\D+(\d{1,2}):(\d{2})(?::(\d{2})(?:[.,](\d{1,3}))?)?)?/.exec(s); return /^\d{13}$/.test(s) ? +s : /^\d{10}$/.test(s) ? +s * 1000 : m ? Date.UTC(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) + (m[7] ? +(m[7] + "00").slice(0, 3) : 0) : NaN; }
  function dshow(v, f) { if (f.charAt(0) === "z") { var n9 = utcN(v); return isNaN(n9) ? null : new Date(n9 + (+f.slice(1) || 0) * 6e4).toISOString().slice(0, 19).replace("T", " "); } var d = dparts(v); if (!d) return null; var p = f.charAt(1) || "/", b = f.charAt(0); return b === "d" ? DTF.d(d, p) : b === "t" ? DTF.t(d) : b === "s" ? DTF.ts(d) : b === "m" ? DTF.d(d, p) + " " + DTF.t(d) : DTF.d(d, p) + " " + DTF.ts(d); }
  function sameT(a, b) { a = String(a == null ? "" : a).replace(/\s+/g, ""); b = String(b == null ? "" : b).replace(/\s+/g, ""); return a === b || (/(…|\.\.\.)$/.test(b) && b.length > 6 && a.indexOf(b.replace(/(…|\.\.\.)$/, "")) === 0); }
  function learnCols(tb, D, R, old) {   // → [[heading, field, format, { raw: shown }], …]
    var P = tb ? compCols(tb, D.heads) : null, by = {}, nth = {}, arr = R.arr, prs = []; (P || []).forEach(function (p) { var t = nc(p[0]); (by[t] = by[t] || []).push(p[1]); if (p[2]) by[nc(p[2]) + "|" + t] = [p[1]]; });
    D.rows.forEach(function (r, i) { var o = arr[i], ii = D.heads.findIndex(function (h) { return /^imei\s*1?$/i.test(h); }); if (ii < 0 && !SNN) return; var sh = ii < 0 ? "" : String(r[ii] || "").trim(); if (!sh || !o || String(o[R.im]).trim() !== sh) o = (sh && arr.filter(function (x) { return String(x[R.im]).trim() === sh || (x[R.im2] && String(x[R.im2]).trim() === sh); })[0]) || (SNN ? arr.filter(function (x) { var c = String(x[R.im] == null ? "" : x[R.im]).trim(); return isNo(c) && r.some(function (z) { return String(z).trim() === c; }); })[0] : null); if (o) prs.push([r, o]); });
    var ks = {}; arr.slice(0, 30).forEach(function (o) { Object.keys(o).forEach(function (k) { if (prim(o[k])) ks[k] = 1; else if (o[k] && !Array.isArray(o[k])) Object.keys(o[k]).forEach(function (q) { if (prim(o[k][q])) ks[k + "." + q] = 1; }); }); }); ks = Object.keys(ks);
    var val = function (o, k) { return k in o ? o[k] : at(o, String(k).split(".")); }, used = {}, out = [], fits = function (raw, sh) { if (sh === "" || sh === "-" || sh === "--") return raw == null || raw === "" ? 1 : 0; if (sameT(raw, sh)) return 2; var F = ["d/", "d-", "t", "s", "m/", "m-", "f/", "f-"]; for (var i = 0; i < F.length; i++) { var x = dshow(raw, F[i]); if (x && x === sh) return F[i]; } return 0; };
    D.heads.forEach(function (h, ci) {
      if (!h || /^(#|no\.?|seq|operation|action)$/i.test(h)) return; var tk = nc(h), g = (D.groups || [])[ci] || "", n0 = nth[tk] = (nth[tk] || 0) + 1, k = (by[nc(g) + "|" + tk] || [])[0] || (by[tk] || [])[Math.min(n0, (by[tk] || []).length) - 1] || "", dup = D.heads.filter(function (x) { return nc(x) === tk; }).length > 1;
      if (k && !prs.some(function (p) { return val(p[1], k) !== undefined; }) && prs.length) { var alt = ks.filter(function (x) { return nc(x) === nc(k); })[0]; if (alt) k = alt; }
      var ok = ((old && old.cols || []).filter(function (c) { return nc(c[0]) === nc(dup && g ? g + h : h) || nc(c[0]) === tk; })[0] || [])[1] || ""; if (!k && ok && prs.length && prs.every(function (p) { var sh = String(p[0][ci] || "").trim(); return fits(val(p[1], ok), sh); })) k = ok;
      if (!k) {   // by the values on the screen, then by the name
        var sc = ks.map(function (x) { var n = 0, bad = 0; prs.forEach(function (p) { var sh = String(p[0][ci] || "").trim(), f = fits(val(p[1], x), sh); if (f && f !== 1) n++; else if (!f) bad++; }); return { k: x, n: n, bad: bad, nm: nc(x) === tk ? 4 : nc(x).indexOf(tk) >= 0 || tk.indexOf(nc(x)) >= 0 ? 2 : /(name|desc|text|label)$/i.test(x) ? 1 : 0, used: used[x] ? 1 : 0 }; }).filter(function (x) { return x.n > 0 && x.bad === 0; }).sort(function (a, b) { return b.nm - a.nm || a.used - b.used || b.n - a.n; })[0];
        if (sc) k = sc.k; else { var words = String(h).toLowerCase().match(/[a-z0-9]+/g) || [], ini = ks.filter(function (x) { return !used[x] && (nc(x) === tk || (words.length > 1 && words.every(function (w) { return w.length < 3 || nc(x).indexOf(w.slice(0, 4)) >= 0; }))); })[0]; k = ini || ""; }
      }
      var fm = "", dic = {}, nd = 0; prs.forEach(function (p) { var sh = String(p[0][ci] || "").trim(); if (!k || !sh || sh === "-" || sh === "--") return; var raw = val(p[1], k), f = fits(raw, sh); if (f === 2 && STH.test(h) && STC.test(String(raw).trim())) { dic[String(raw).trim()] = sh; nd++; return; } if (f === 2 || f === 1) return; if (f) { fm = fm || f; return; } if (prim(raw) && raw != null && String(raw).length < 60) { dic[String(raw)] = sh; nd++; } });
      if (k) used[k] = 1; out.push([dup ? (g ? g + " · " + h : n0 > 1 ? h + " " + n0 : h) : h, k, fm, nd ? dic : 0]);
    });
    return { cols: out, sure: !!P };
  }
  // 📜 the log: Request / Response Parameters always whole and as vWork has them, the time as on the screen, and the time of the answer (vWork sends it without showing it)
  function logCols(C, arr, D) {
    var K = {}, ks, f = function (re, no) { return ks.filter(function (k) { return re.test(k) && !(no && no.test(k)); })[0] || ""; }, kq, kr, kt, ka, off = null, si, c; arr.slice(0, 60).forEach(function (o) { Object.keys(o || {}).forEach(function (k) { K[k] = 1; }); }); ks = Object.keys(K);
    kq = f(/^req(uest)?_?(param|body|data|content|json|info|msg|message)/i) || f(/req.*param|^request$/i); kr = f(/^res(p|ponse)?_?(param|body|data|content|json|info|msg|message)/i) || f(/res.*param|^response$/i); kt = f(/^req(uest)?_?(time|date)$/i) || f(/^create[d_]*(time|date)$/i); ka = f(/^res(p|ponse)?_?(time|date)$|^rsp_?time$/i);
    C.forEach(function (x) { if (/^request\s*param/i.test(x[0])) { x[1] = kq || x[1]; x[2] = "j"; x[3] = 0; } else if (/^response\s*param/i.test(x[0])) { x[1] = kr || x[1]; x[2] = "j"; x[3] = 0; } else if (/^imei$/i.test(x[0])) { x[2] = ""; x[3] = 0; } });
    c = C.filter(function (x) { return /^request\s*time$/i.test(x[0]); })[0]; if (!c) return; if (!c[1]) c[1] = kt; if (!c[1]) return; si = D.heads.findIndex(function (h) { return /^request\s*time$/i.test(h); });
    if (si >= 0) (D.rows || []).some(function (r, i) { var a = arr[i] ? utcN(arr[i][c[1]]) : NaN, b = utcN(r[si]); if (isNaN(a) || isNaN(b)) return false; var q = Math.round((b - a) / 6e4); if (Math.abs(q) > 870 || q % 15 || Math.abs(b - a - q * 6e4) > 1500) return false; off = q; return true; });
    var s0 = String((arr[0] || {})[c[1]] || ""); if (off == null) off = /^(z-?\d+)$/.test(c[2] || "") ? +c[2].slice(1) : /^\d{10,13}$|(z|[+-]00:?00)$/i.test(s0) ? 330 : 0; c[2] = "z" + off; c[3] = 0;
    if (ka && ka !== c[1] && !C.some(function (x) { return x[1] === ka; })) C.push(["Answer after (s)", ka, "w" + c[1], 0]);
  }
  // passwords in a request stay in vWork: they are covered before anything is kept or handed over
  var PWX = "(?:pass_?word|passwd|pwd|str_?pwd|secret|secret_?key|client_?secret|access_?token|app_?key)", PWA = new RegExp('("' + PWX + '"\\s*:\\s*")((?:[^"\\\\]|\\\\.)*)(")', "gi"), PWB = new RegExp('(\\\\+"' + PWX + '\\\\+"\\s*:\\s*\\\\+")(.*?)(\\\\+")(?=\\s*[,}\\]])', "gi"), PWC = new RegExp("(\\b" + PWX + "=)[^&\\s\"',}]+", "gi");
  function hideP(s) { return s.length > 10 && /pass|pwd|secret|token|app_?key/i.test(s) ? s.replace(PWA, function (m, a, b, c) { return b ? a + "••••••" + c : m; }).replace(PWB, function (m, a, b, c) { return b ? a + "••••••" + c : m; }).replace(PWC, "$1••••••") : s; }
  function shown(o, c, U) { return hideP(shown0(o, c, U)); }
  var STH = /^(business|background)\s*status$/i, STC = /^(\d{1,3}|[A-Z]+(_[A-Z]+)+|[A-Z]{4,})$/;   // a status that is only a code: its word is looked up on the screen once
  function shown0(o, c, U) {   // one cell as vWork shows it
    if (!c[1]) return ""; var v = c[1] in o ? o[c[1]] : at(o, String(c[1]).split(".")); if (v == null) return ""; if (c[2] === "j") return typeof v === "object" ? JSON.stringify(v) : String(v).trim(); if (c[2] && c[2].charAt(0) === "w") { var w1 = utcN(o[c[2].slice(1)]), w2 = utcN(v); return w2 >= w1 && w2 - w1 < 36e5 ? String(+((w2 - w1) / 1000).toFixed(3)) : ""; } if (typeof v === "object") return Array.isArray(v) ? v.filter(prim).join(", ") : ""; var s = String(v).trim();
    if (c[3]) { if (c[3][s] != null) return c[3][s]; if (s && U && /^[A-Z0-9_]{1,24}$/i.test(s) && !/\s/.test(s)) { U.n++; U.k = (U.k || "") + c[0] + "=" + s + ";"; } return s; } if (U && U.st && STH.test(c[0]) && STC.test(s)) { U.n++; U.k = (U.k || "") + c[0] + "=" + s + ";"; return s; }
    if (c[2]) { var d = dshow(v, c[2]); if (d) return d; } if (/^\d{12,13}$/.test(s) && /time|date/i.test(c[0] + c[1])) return dshow(v, /time/i.test(c[0]) ? "m/" : "d/") || s; return s;
  }
  // ---------- the report on the screen
  function phBox(re, no) { return [].filter.call(qa("input,textarea"), function (i) { var p = i.placeholder || i.getAttribute("aria-label") || ""; return vis(i) && re.test(p) && !(no && no.test(p)) && !i.closest("table,.vxe-table,.ant-table,.el-table,.arco-table"); })[0] || null; }
  function repBox(rep) {
    if (rep === "v") { var b = [].filter.call(qa("input,textarea"), function (i) { return vis(i) && /imei/i.test(i.placeholder || "") && !i.closest("table"); })[0] || boxFor(/^input\s*imei$/i, "input,textarea"); if (b && !/^(INPUT|TEXTAREA)$/.test(b.tagName)) b = b.querySelector("input,textarea"); return b; }
    if (rep === "l") return phBox(/imei.*batch|batch.*imei/i) || phBox(/^(pls\.?\s*(enter|input)\s*)?imei\b/i) || under(head(/^imei$/i), "input,textarea");
    return rep === "i" ? phBox(/box\s*(code|no|number)|箱码/i) : phBox(/serial\s*(code|no|number)|串码|串号/i, /box\s*(code|no|number)/i);
  }
  function onRep(rep) {
    if (rep === "v") return formOn(); if (rep === "t") return trOn(); if (rep === "l" && !(head(/^api\s*name/i) && (head(/^request\s*time/i) || head(/^request\s*param/i)))) return false; var b = repBox(rep); if (!b) return false; if (rep === "l") return true;
    return rep === "f" ? !!(labRect(/^platform\s*\/\s*state$/i) || labRect(/^shipping\s*date$/i) || head(/^platform\s*\/\s*state$/i)) : !!(labRect(/^the\s*corresponding\s*warehouse$/i) || labRect(/^business\s*status$/i) || head(/^product\s*\(sku\)$/i));
  }
  var PHTXT = /^(select|pls\.?\s*(select|enter|choose|input)?|please\s*(select|enter)|start|end|-|–|—|~|to|all|start\s*(date|time)?|end\s*(date|time)?|请选择|请输入|开始.*|结束.*|\s)*$/i;
  function boxText(b) {   // what is chosen in a filter box ("" = empty)
    if (!b) return ""; if (b.tagName !== "SELECT" && b.querySelectorAll("select").length === 1 && !b.querySelector("input")) b = b.querySelector("select"); if (b.tagName === "SELECT") { var o1 = b.options[b.selectedIndex]; return o1 && o1.value && !PHTXT.test(o1.text) && !/^all$/i.test(o1.text.trim()) ? o1.text : ""; } var I = b.matches("input,textarea") ? [b] : [].slice.call(b.querySelectorAll("input,textarea")), v = I.map(function (i) { return /^(checkbox|radio|hidden)$/.test(i.type) ? "" : String(i.value || "").trim(); }).filter(function (x) { return x && !PHTXT.test(x); });
    if (v.length) return v.join(" "); if (b.matches(SELR) || b.querySelector(SELR)) { var s = selShown(b.matches(SELR) ? b : b.querySelector(SELR)); if (s && !PHTXT.test(s)) return s; }
    var t = txt(b).replace(/[\uE000-\uF8FF▲▼▴▾△▽⌄⌃˅˄∨✕✖×⨯⊗⇅▣]+/g, " ").replace(/\s+/g, " ").trim(); return PHTXT.test(t) ? "" : t;   // a sign of the box itself is no value
  }
  var LGF = [["Company name", /^company\s*name$/i], ["API Name", /^api\s*name$/i], ["Request time", /^request\s*time$/i], ["IMEI", /^imei$/i]];   // 📜 the log page has its filters under the headings
  function lgBox(re) { var b = trBox(re); if (b) return b; var h = head(re); if (!h) return null; b = under(h, "input," + SELR, 60); return b ? b.closest(".ant-picker,.arco-picker,.el-date-editor,.el-range-editor,.ant-select,.el-select,.arco-select,.vxe-select") || b : null; }
  function lgFilled() { var out = [], sb = repBox("l"); LGF.forEach(function (f) { var b = lgBox(f[1]); if (b && b !== sb && !b.contains(sb) && boxText(b)) out.push({ lab: f[0], box: b, get: function () { return lgBox(f[1]); } }); }); return out; }
  function filled(rep) {   // every filter that is not empty: [{ lab, box, re }]
    if (rep === "l") return lgFilled();
    var out = [], sb = repBox(rep), seen = [], T0 = "table,.vxe-table,.ant-table,.el-table,.arco-table,.el-pagination,.ant-pagination,.vxe-pager,[class*=pagination],header," + NAVX, tb = tableEl(), tt = tb ? tb.getBoundingClientRect().top : 1e9;
    var add = function (lab, box, re) { if (!box || seen.some(function (x) { return x === box || x.contains(box) || box.contains(x); }) || (sb && (box === sb || box.contains(sb)))) return; if (boxText(box)) { seen.push(box); out.push({ lab: lab, box: box, re: re }); } };
    (rep === "f" ? [["Shipping date", /^shipping\s*date$/i], ["Is this the latest shipping record?", /^is\s*this\s*the\s*latest/i], ["IMEI status", /^imei\s*status$/i], ["Platform/State", /^platform\s*\/\s*state$/i], ["Activation date", /^activation\s*date$/i], ["Return date", /^return\s*date$/i], ["Online/Offline", /^online\s*\/\s*offline$/i]] : rep === "i" ? [["Select product", /^select\s*product$/i], ["Business status", /^business\s*status$/i], ["First sales time", /^first\s*sales\s*time$/i], ["Background status", /^background\s*status$/i], ["Background activation time", /^background\s*activation\s*time$/i], ["Category", /^category$/i], ["The corresponding warehouse", /^the\s*corresponding\s*warehouse$/i]] : [["Company", /^company$/i], ["Late Activation Ageing", /^late\s*activation\s*ageing$/i], ["Finance Company", /^finance\s*company$/i], ["Late Activation", /^late\s*activation$/i], ["Pre Activation", /^pre\s*activation$/i], ["Select Agent", /^select\s*agent$/i], ["Retailer channel type", /^retailer\s*channel\s*type$/i], ["Select product", /^select\s*product$/i]]).forEach(function (f) { add(f[0], frameOf(f[1]), f[1]); });
    if (rep === "v") { var PB = periodBox(); if (PB) seen.push(PB.root); }   // the date has a way of its own (emptyDate)
    var top1 = function (r) { var q = r.getBoundingClientRect(); return q.top > tt || (q.top < 70 && q.left > W.innerWidth * 0.55); };
    [].forEach.call(qa("input,textarea"), function (i) { if (!vis(i) || i === sb || /^(checkbox|radio|hidden|password)$/.test(i.type) || i.closest(T0) || !String(i.value || "").trim() || PHTXT.test(i.value)) return; var r = i.closest(".ant-picker,.arco-picker,.el-date-editor,.el-range-editor,.ant-select,.el-select,.arco-select,.vxe-select") || i; if (!top1(r)) add("another filter", r); });
    [].forEach.call(qa(".ant-select,.el-select,.el-select-v2,.vxe-select,.ivu-select,.arco-select,.t-select"), function (r) { if (vis(r) && !r.closest(T0) && !top1(r)) add("another filter", r); });
    return out;
  }
  function frameOf(re) {   // the whole box that belongs to a label: right under it, else right beside it
    var LR = labRect(re); if (!LR) return null; var r = LR.r, POP = drops(), T0 = "table,.arco-table,.el-table,.ant-table,.vxe-table," + NAVX, U = null, ua = 0, S = null, sa = 0;
    [].forEach.call(qa("div,span,section,label,button,input,textarea,select"), function (e) {
      if (e === LR.el || e.contains(LR.el)) return; var q = e.getBoundingClientRect(); if (q.width < 50 || q.width > 760 || q.height < 14 || q.height > 64) return; var under = q.top >= r.bottom - 8 && q.top <= r.bottom + 16 && Math.abs(q.left - r.left) <= 24, side = !under && q.left >= r.right - 4 && q.left - r.right < 44 && q.top <= r.top + 6 && q.bottom >= r.bottom - 6; if (!under && !side) return;
      if (!vis(e) || LR.el.contains(e) || e.closest(T0) || POP.some(function (p) { return p.contains(e) || e.contains(p); })) return; var ar = q.width * q.height; if (under) { if (ar > ua) { ua = ar; U = e; } } else if (ar > sa) { sa = ar; S = e; }
    });
    var x = U || S; if (!x) return boxFor(re); if (x.tagName === "INPUT" || x.tagName === "TEXTAREA") x = x.closest(".ant-picker,.arco-picker,.el-date-editor,.el-range-editor,.ant-select,.el-select,.arco-select,.vxe-select") || x; var n = x.tagName === "SELECT" ? x : x.querySelectorAll("select").length === 1 ? x.querySelector("select") : null; return n || x;
  }
  function hoverAll(b) { overIt(signOf(b) || b); [].slice.call(b.querySelectorAll("*"), 0, 14).forEach(hover); }
  function cls(x) { var c = x.className; return String(c && c.baseVal != null ? c.baseVal : c || "") + " " + (x.getAttribute("aria-label") || "") + " " + (x.getAttribute("title") || "") + " " + (x.getAttribute("data-icon") || "") + " " + (x.tagName === "use" ? (x.getAttribute("href") || x.getAttribute("xlink:href") || "") : ""); }
  function clearIcon(b, had) {   // the ✕ of a filter box: by its name, else the little thing that appeared under the mouse
    var w0 = b.getBoundingClientRect().width || 1, r = b;
    for (var z = 0; r && z < 3; z++, r = r.parentElement) {
      if (z) { var q = r.getBoundingClientRect(); if (q.height > 96 || q.width > w0 * 1.6 + 40) break; }
      var L = [].filter.call(r.querySelectorAll("*"), function (x) { return x.tagName !== "INPUT" && /clear|close|remove|delete|cancel/i.test(cls(x).replace(/clearable|allow-?clear|closable|closeable|with-?clear|has-?clear/gi, "")) && !(x.querySelector("input") || (x.children.length > 3)); });
      if (L.length) return L.filter(function (x) { return !L.some(function (o) { return o !== x && o.contains(x) && /icon|btn|button/i.test(cls(o)); }); })[0] || L[0];
    }
    var R = b.getBoundingClientRect(); return [].filter.call(b.querySelectorAll("*"), function (x) { var q = x.getBoundingClientRect(); return had.indexOf(x) < 0 && x.tagName !== "INPUT" && q.width > 4 && q.width < 30 && q.left > R.left + R.width * 0.5; })[0] || null;
  }
  async function clearOne(f, n) {
    var b = f.box, own = function () { return b.matches("input,textarea") ? [b] : [].filter.call(b.querySelectorAll("input,textarea"), function (x) { return !/^(checkbox|radio|hidden)$/.test(x.type); }); }, ins = own(), empty = function () { var x = b.isConnected ? b : f.get ? f.get() : f.re ? frameOf(f.re) : null; return !x || !boxText(x); }, isD = ins.some(function (x) { return /\d{4}[-\/.]\d{1,2}/.test(x.value || ""); });
    if (b.tagName === "SELECT") { var bo = [].findIndex.call(b.options, function (o) { return !o.value || PHTXT.test(o.text) || /^all$/i.test(o.text); }); if (bo < 0) return false; b.selectedIndex = bo; b.dispatchEvent(new Event("input", { bubbles: true })); b.dispatchEvent(new Event("change", { bubbles: true })); return !!(await until(empty, 250, 25)); }
    var had = [].slice.call(b.querySelectorAll("*")); hoverAll(b); await sleep(n > 1 ? 140 : 45); var ic = clearIcon(b, had) || signOf(b); if (ic) { pressIt(ic); if (await until(empty, 380, 25)) { esc0(); return true; } if (n > 1) { pressIt(signOf(b) || ic, "touch"); if (await until(empty, 380, 25)) { esc0(); return true; } } esc0(); }
    if (n > 1) { var hs = hidSigns(b); for (var hi = 0; hi < hs.length; hi++) { pressIt(hs[hi]); if (await until(empty, 180, 25)) { esc0(); return true; } } if (ic || signOf(b)) for (hi = 0; hi < 2; hi++) { if (!(await realTap(signOf(b) || ic))) break; if (await until(empty, 600, 40)) { esc0(); return true; } esc0(); await sleep(90); } }
    ins = own(); if (isD || (ins.length && !ins[0].readOnly && !/select/i.test(cls(b)))) { ins.forEach(function (x) { setInput(x, ""); enter(x); try { x.blur(); } catch (e) { } }); await sleep(120); if (await until(empty, 220, 25)) return true; }
    if (!isD) {   // no ✕: the chosen entry is tapped once more
      clickEv(selTarget(b.matches(SELR) ? b : b.querySelector(SELR) || b)); await sleep(150); var dd = dropOpen(b) || drops()[0], cur = boxText(b); if (dd && dd.tagName !== "SELECT") { var o = optEls(dd).filter(function (x) { return /selected|checked|active/.test(cls(x)) || x.getAttribute("aria-selected") === "true" || sameT(txt(x), cur); })[0] || leaf(new RegExp("^" + cur.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$"), 60).filter(function (x) { return dd.contains(x); })[0]; if (o) clickEv(o); } if (await until(empty, 260, 25)) { esc0(); return true; } esc0();
    }
    ins.forEach(function (x) { try { x.focus(); } catch (e) { } ["Backspace", "Delete"].forEach(function (k) { try { x.dispatchEvent(new KeyboardEvent("keydown", { key: k, code: k, keyCode: k === "Delete" ? 46 : 8, bubbles: true })); } catch (e) { } }); }); return !!(await until(empty, 160, 25));
  }
  var KEPT = {};   // a filter that can't be emptied in this vWork page is not tried again and again
  async function clearAll(rep, say) {   // empties every filter, like the person does before a search
    say && say(rep === "v" ? "Emptying the date and all other filters…" : "Emptying the filters…"); var tries = {}, L, left = [], rb, n0;
    var reset = async function () { n0 = filled(rep).length; rb = n0 && resetBtn(repBox(rep)); if (!rb) return false; pressIt(rb); await until(function () { return filled(rep).length < n0; }, 900, 40); await sleep(120); return true; };
    if (rep === "v") { await until(function () { return periodBox(); }, 4000, 60); await reset(); }   // vWork's own Reset empties all of them and puts its usual date back, which goes next
    var each = async function (max) { for (var rd = 0; rd < 4; rd++) { L = filled(rep).filter(function (f) { return (tries[f.lab] || 0) < max && !KEPT[rep + f.lab]; }); if (!L.length) break; for (var i = 0; i < L.length; i++) { tries[L[i].lab] = (tries[L[i].lab] || 0) + 1; await clearOne(L[i], tries[L[i].lab]); } await sleep(60); } };
    await each(3); if (rep !== "v" && filled(rep).some(function (f) { return !KEPT[rep + f.lab]; }) && await reset()) { tries = {}; await each(2); }
    if (rep === "v" && !(await emptyDate())) left.push("Validation Period");
    esc0(); L = filled(rep).map(function (f) { return f.lab; }); L.forEach(function (l) { KEPT[rep + l] = 1; }); return left.concat(L);
  }
  // Validation Period: with the mouse over the box the ✕ takes the place of the calendar sign. A press there empties both dates
  async function emptyDate() {
    var full = function () { var P = periodBox(); return P && P.ins.some(function (i) { return String(i.value || "").trim(); }) ? P : null; }, gone = function () { return !full(); }, P = full(), n, k, ic, sg, had, T;
    for (n = 0; n < 6 && P; n++) {
      had = [].slice.call(P.root.querySelectorAll("*")); overIt(signOf(P.root) || P.ins[P.ins.length - 1]); await sleep(n ? 170 : 70); P = full(); if (!P) break;
      ic = clearIcon(P.root, had); sg = signOf(P.root); T = n === 0 || n === 4 ? [ic || sg] : n === 2 ? hidSigns(P.root) : [sg || ic];   // the ✕ by its name, shown or hidden · the sign · small hidden things · like a finger
      for (k = 0; k < T.length && P; k++) { if (!T[k]) continue; pressIt(T[k], n > 2 ? "touch" : "mouse"); if (await until(gone, n === 2 ? 200 : 420, 30)) { P = null; break; } if (n > 2 && await realTap(sg || ic || P.root) && await until(gone, 700, 40)) { P = null; break; } esc0(); }
      if (!P) break; if (n > 1 && (P = full())) { P.ins.forEach(function (i) { setInput(i, ""); enter(i); try { i.blur(); } catch (e) { } }); await sleep(260); if (gone()) break; esc0(); } await sleep(90); P = full();
    }
    esc0(); if (!n) return gone(); await sleep(120); return gone();
  }
  // the app taps a spot of the page like a finger does (app 11.8 and newer); used where vWork doesn't react to the page's own presses
  async function realTap(el) {
    var E = W.__biImsE, d = el && el.ownerDocument, r, v = W.visualViewport, x, y, w, n; if (!E || !E.tapOk || !d) return false; r = el.getBoundingClientRect(); var p = midOf(el), hit = d.elementFromPoint(p.x, p.y); x = p.x; y = p.y; if (!hit || !(el.contains(hit) || smallFrame(el).contains(hit))) return false;   // never anywhere else
    try { for (w = d.defaultView; w && w !== W; w = w.parent) { var f = w.frameElement.getBoundingClientRect(); x += f.left; y += f.top; } } catch (e) { return false; }
    var vw = v ? v.width : W.innerWidth, vh = v ? v.height : W.innerHeight; x = (x - (v ? v.offsetLeft : 0)) / vw; y -= v ? v.offsetTop : 0; if (!(r.width > 0 && x > 0.002 && x < 0.998 && y > 1 && y < vh - 1)) return false;
    n = E.tapN = (E.tapN || 0) + 1; E.tap = { n: n, x: +x.toFixed(5), yw: +(y / vw).toFixed(5) }; var ok = await until(function () { return (W.__biTapped || 0) >= n; }, 6000, 40); E.tap = null; return !!ok;
  }
  // types the IMEIs, waits for vWork's own question and its answer
  function totalTxt() { var L = [].filter.call(qa("[class*=pagination],[class*=pager],[class*=total],[class*=pgn],span,div,p"), function (e) { if (e.childElementCount > 3) return false; var t = String(e.textContent || ""); return t.length < 60 && /\d/.test(t) && /(entries|items|records|rows|total|共|条)/i.test(t) && vis(e); }), m = null; L.some(function (e) { var t = txt(e); m = /(\d[\d,]*)\s*(entries|items|records|rows|条)/i.exec(t) || /(?:total|共)\s*:?\s*(\d[\d,]*)/i.exec(t); return !!m; }); return m ? +m[1].replace(/,/g, "") : -1; }   // “12 entries in total” under the table
  async function screenAsk(rep, part, say) {
    var b = await until(function () { return repBox(rep); }, 12000); if (!b) throw "No search box in the " + IR[rep].lab; var v = part.join(","), t0 = Date.now(), Q = null, seen0 = (W.__biEimToast || []).length, all0 = netAll(), blind = all0.length > 0 && !all0.some(function (r) { return r.done && r.t; }) ? 1 : 0, sg = function () { var t = tableEl(); return t ? txt(t).slice(0, 900) : ""; }, sig0 = blind ? sg() : "", steady = 0, lookAt = 0;
    all0.forEach(function (r) { r.old = 1; }); var mine = function () { return netAll().filter(function (r) { return !r.old && askedFor(r, part); }); }, react = function () { return mine()[0] || (blind && (busy2() || sg() !== sig0) ? 1 : null); };   // only what is asked from now on
    var inB = function () { var s = String(b.value || "").toUpperCase(); return part.filter(function (x) { return s.indexOf(x) >= 0; }).length; };
    clickEv(b); setInput(b, v); if (inB() < part.length) { await sleep(120); b = repBox(rep) || b; setInput(b, v); } var got = inB(); if (got < part.length && got > 0) return { lim: got };
    if (rep !== "v") { enter(b); Q = await until(react, 700, 40); if (!Q) { var wr = b.parentElement, bt = null; for (var k = 0; k < 4 && wr && !bt; k++, wr = wr.parentElement) bt = [].filter.call(wr.querySelectorAll("button,[class*=search],[class*=enter],[class*=arrow],svg,i"), function (x) { return vis(x) && !x.contains(b) && !/clear|close|filter|funnel/i.test(String(x.className && x.className.baseVal != null ? x.className.baseVal : x.className)) && x.getBoundingClientRect().left >= b.getBoundingClientRect().left + 30 && x.getBoundingClientRect().left - b.getBoundingClientRect().right < 60; })[0]; if (bt) clickEv(bt.closest("button") || bt); Q = await until(react, 500, 40); } }
    if (!Q) { var qb = qBtn(b); if (qb) clickEv(qb); Q = await until(react, blind ? 1200 : 3500, 40); }
    say && say("vWork is searching…"); var res = await until(function () {
      eimToast(); var T = (W.__biEimToast || []).slice(seen0).map(function (x) { return limitOf(x.s); }).filter(function (x) { return x > 0 && x < part.length; })[0]; if (T) return { lim: T }; var now = Date.now();
      var L = mine(), dn = L.filter(function (r) { return r.done; }), hit = dn.filter(function (r) { r.R = r.R || (r.t ? rowsIn(r.j = r.j || pj(r.t)) : null); return r.R; }).pop(); if (hit) return { q: hit };
      if (dn.length && dn.length === L.length && now - dn[dn.length - 1].done > 420) {
        var e = dn.filter(function (r) { return r.t; }).pop(); if (!e && dn.some(function (r) { return r.st >= 200 && r.st < 300; })) { blind = 1; L = []; }   // answered, but not in a form that can be read: the table counts
        else { var lm = e ? limitOf(msgOf(e.j = e.j || pj(e.t))) : 0, c = e ? codeOf(e.j) : null, ok = c ? okCode(c[0]) : null; if (lm && lm < part.length) return { lim: lm }; if (!e || (ok && String(ok[1]) !== String(c[1]))) return { bad: e ? msgOf(e.j) || "error " + c[1] : "no answer (" + ((dn[dn.length - 1] || {}).st || 0) + ")" }; return { q: e, none: 1 }; }
      }
      if ((blind || (!L.length && now - t0 > 7000)) && !busy2()) {   // the table on the screen: all rows there, and quiet for a moment
        var D = seeTable(part); if (D) { if (!steady) steady = now; if (now - steady < 260) return null; var tt = totalTxt(); return tt > D.raw && part.length > 1 ? { lim: Math.max(1, Math.min(part.length - 1, Math.floor(part.length * D.raw / tt))) } : { D: D }; } steady = 0;
        if (now - lookAt > 400) { lookAt = now; var t1 = tableEl(), n1 = t1 ? tabRead(t1).rows.length : -1; if ((now - t0 > 2200 && n1 <= 0 && totalTxt() === 0) || (now - t0 > 4500 && n1 === 0) || now - t0 > 15000) return { none: 1, blind: 1 }; }
      } return null;
    }, 75000, 60);
    if (!res) throw IR[rep].lab + ": vWork didn't answer"; return res;
  }
  function okCode(k) { var L = netAll().filter(function (r) { return r.done && r.t && r.t.length < 1500000; }); for (var i = L.length - 1; i >= 0; i--) { var j = L[i].j = L[i].j || pj(L[i].t), c = codeOf(j); if (c && c[0] === k && rowsIn(j)) return c; } return null; }   // the code vWork sends with a good answer
  function tabRead(t) {   // 📜 in the log a row of filters (“Pls. select”) stands under the headings: the upper row counts
    var D = flatRead(t); if (W.__biRep !== "l") return D; D.heads = D.heads.map(function (h, i) { return String(D.groups[i] || h || "").replace(/\s+(pls\.?\s*(select|enter|input)|please\s*(select|enter)|start\b|\d{4}[-\/]).*$/i, "").replace(/[\s\-–—~:]+$/, "").trim(); }); D.groups = D.heads.map(function () { return ""; }); return D;
  }
  function seeTable(part) { var t = tableEl(); if (!t) return null; var D = tabRead(t), ii = D.heads.findIndex(function (h) { return /^imei\s*1?$/i.test(h); }), SP = part.filter(isSN), cs = ii < 0 ? [] : [ii]; if (SP.length) D.heads.forEach(function (h, c) { if (c !== ii && D.rows.some(function (r) { return SP.some(function (p) { return maskEq(r[c], p); }); })) cs.push(c); }); if (!cs.length) return null; D.ix = []; D.raw = D.rows.length; D.rows = D.rows.filter(function (r, i) { var ok = part.some(function (p) { return cs.some(function (c) { return maskEq(r[c], p); }); }); if (ok) D.ix.push(i); return ok; }); D.t = t; return D.rows.length ? D : null; }
  // a wide table draws only the columns in view: it is moved to the right step by step (once, when the headings are learned) until every column was seen
  async function wideRead(D) {
    var t = D && D.t; if (!t) return D; var sc = [t].concat([].slice.call(t.querySelectorAll("div"))).filter(function (e) { return e.scrollWidth > e.clientWidth + 24 && e.clientWidth > 200 && /auto|scroll|hidden/.test(getComputedStyle(e).overflowX); }).sort(function (a, b) { return (b.querySelector("tbody tr") ? 1 : 0) - (a.querySelector("tbody tr") ? 1 : 0) || b.scrollWidth - a.scrollWidth; })[0]; if (!sc) return D;
    var W0 = sc.scrollWidth, drawn = [].reduce.call(t.querySelectorAll("thead tr:first-child th"), function (n, h) { return n + h.getBoundingClientRect().width; }, 0); if (drawn >= W0 - 40) return D;
    var key = function (g, h) { return nc(g) + "|" + nc(h); }, have = {}, left0 = sc.scrollLeft; D.heads.forEach(function (h, i) { have[key((D.groups || [])[i], h)] = 1; }); D.groups = D.groups || D.heads.map(function () { return ""; });
    for (var x = 0, n = 0; n < 40; n++) {
      x += Math.max(160, sc.clientWidth * 0.7); sc.scrollLeft = x; try { sc.dispatchEvent(new Event("scroll", { bubbles: true })); } catch (e) { } await sleep(75); var E2 = tabRead(t); if (E2.rows.length === D.raw) E2.heads.forEach(function (h, i) { var g = E2.groups[i] || "", k = key(g, h); if (!h || have[k]) return; have[k] = 1; D.heads.push(h); D.groups.push(g); D.rows.forEach(function (r, ri) { while (r.length < D.heads.length - 1) r.push(""); r.push((E2.rows[D.ix[ri]] || [])[i] || ""); }); }); if (x >= W0 - sc.clientWidth + 8) break;
    }
    sc.scrollLeft = left0; try { sc.dispatchEvent(new Event("scroll", { bubbles: true })); } catch (e) { } return D;
  }
  function maskEq(m, im) { m = String(m == null ? "" : m).replace(/\s/g, "").toUpperCase(); if (m === im) return true; if (m.length !== im.length || m.indexOf("*") < 0) return false; for (var i = 0; i < m.length; i++) if (m.charAt(i) !== "*" && m.charAt(i) !== im.charAt(i)) return false; return true; }
  function mkTpl(rep, q, part, R, L) {
    var U = new URL(q.u), hn = Object.keys(q.h || {}), hc = {}; hn.forEach(function (n) { var v = String(q.h[n]); if (/^content-type$/i.test(n) || (!SECRETH.test(n) && v.length <= 40 && !/^[A-Za-z0-9+\/=_-]{28,}$/.test(v))) hc[n.toLowerCase()] = v; });
    return { v: 3, o: U.origin, p: U.pathname + U.search, m: q.m, hn: hn, hc: hc, b: q.b || "", from: part.slice(), cols: L.cols, sure: L.sure, im: R.im, im2: R.im2, lp: R.p, sc: codeOf(q.j), page: W === W.top ? location.href : "", at: Date.now() };
  }
  function pack(tp, A, L, KF) {   // the rows of vWork's answer, written like vWork shows them, for the IMEIs of the list (KF: numbers that were only asked as a proof)
    var FI = finder(L), U = { n: 0, st: tp.nr ? 0 : 1 }, rows = [], done = {}, hit = {}, amb = {}, unk = {}, kinds = {}, odd = 0, od = {};
    A.forEach(function (o) {
      if (!o || typeof o !== "object") return; var m = whose(o, tp, FI, 0); if (!m.length) { if (KF && whose(o, tp, KF, 1).length) return; odd++; od[String(at(o, String(tp.im).split(".")))] = 1; return; }
      U.n = 0; U.k = ""; var v = tp.cols.map(function (c) { return shown(o, c, U); }), k0 = v.join("|"); m.forEach(function (x) { if (done[x + "|" + k0]) return; done[x + "|" + k0] = 1; hit[x] = 1; if (m.length > 1) amb[x] = 1; if (U.n) { unk[x] = 1; kinds[U.k] = kinds[U.k] || x; } rows.push({ im: x, v: v }); });
    }); var uk = Object.keys(kinds).map(function (k) { return kinds[k]; }).filter(function (x, i, a) { return a.indexOf(x) === i; }); Object.keys(unk).forEach(function (x) { if (uk.length < 400 && uk.indexOf(x) < 0) uk.push(x); });   // one number of every unknown kind first
    return { heads: tp.cols.map(function (c) { return c[0]; }), rows: rows, hit: hit, amb: Object.keys(amb), unkIm: uk, odd: odd, od: Object.keys(od) };
  }
  function mergeTp(nw, old) {   // what an earlier run learned (codes, date forms, columns that were empty this time) stays known
    if (!nw || !old || !old.cols) return nw; nw.cols.forEach(function (c) { var o = old.cols.filter(function (x) { return nc(x[0]) === nc(c[0]); })[0]; if (!o) return; if (!c[1]) c[1] = o[1]; if (c[1] !== o[1]) return; if (!c[2] && o[2]) c[2] = o[2]; if (o[3]) c[3] = Object.assign({}, o[3], c[3] || {}); }); if (old.max && !nw.max) nw.max = old.max; if (old.ps && !nw.ps) nw.ps = old.ps; if (old.okN > (nw.okN || 0)) nw.okN = old.okN; return nw;
  }
  async function pool(L, n, fn) { var i = 0, w = async function () { while (i < L.length) { var k = i++; await fn(L[k], k); } }, P = []; for (var q = 0; q < Math.min(n, L.length); q++) P.push(w()); await Promise.all(P); }
  // rows that came back under another number (a second IMEI was typed), and 86746*****18595 that fits two IMEIs of the list: those are asked alone
  async function settle(tp, P, L, cx) {
    var miss = P.odd ? L.filter(function (x) { return !P.hit[x]; }) : [], alone = P.amb.slice(0, 400), od = {}, nOd = (P.od || []).length; if (!miss.length && !alone.length) return P;
    if (miss.length > 1) { var D8 = P.od.filter(function (x) { return IM15.test(x); }), far = function (x) { return IM15.test(x) ? D8.reduce(function (m, y) { return y.slice(0, 8) === x.slice(0, 8) ? Math.min(m, Math.abs(y.slice(8, 14) - x.slice(8, 14))) : m; }, 1e7) : 1e7; }; miss = miss.map(function (x) { return [x, far(x)]; }).sort(function (p, q) { return p[1] - q[1]; }).slice(0, 40).map(function (p) { return p[0]; }); }   // the two numbers of a phone lie side by side: the nearest are asked first, and it ends when every such row has found its number
    if (alone.length) P.rows = P.rows.filter(function (r) { return alone.indexOf(r.im) < 0; }); var im = String(tp.im).split(".");
    await pool(alone.concat(miss), 4, async function (x) { if (P.odd && alone.indexOf(x) < 0 && Object.keys(od).length >= nOd) return; var B = await askDirect(tp, [x], cx), ims = {}; B.forEach(function (o) { ims[String(at(o, im))] = 1; }); if (alone.indexOf(x) < 0) P.od.forEach(function (y) { if (ims[y]) od[y] = 1; }); var one = Object.keys(ims).length === 1, own = pack(tp, B, [x]); if (own.rows.length) { P.rows = P.rows.concat(own.rows); P.hit[x] = 1; } else if (one && B.length) { B.forEach(function (o) { var U = { n: 0 }; P.rows.push({ im: x, v: tp.cols.map(function (c) { return shown(o, c, U); }), alt: Object.keys(ims)[0] }); }); P.hit[x] = 1; } });
    P.amb = []; return P;
  }
  function vowTp(tp) { var bad = false; leafs(/^\s*[\[{]/.test(tp.b || "") ? pj(tp.b) : {}).forEach(function (x) { if (SECRETH.test(String(x[0][x[0].length - 1])) && x[1].length >= 16) bad = true; }); (tp.b + "&" + (tp.p.split("?")[1] || "")).split("&").forEach(function (p) { var i = p.indexOf("="); if (i > 0 && i < 40 && SECRETH.test(p.slice(0, i)) && p.length - i > 16) bad = true; }); return bad ? null : tp; }   // a question that carries a login token is never kept
  function isDL(l) { return /date|period|time$/i.test(l); }   // a filter that holds a date
  // one report, all IMEIs of the task → { heads, rows: [{ im, v: [...] }], tpl, left, how, proof }
  async function repWork(T, say) {
    imsHooks(); W.__biCut = null; snAdd(T.imeis); if (T.ctl) snAdd([T.ctl]); if (!T.direct) W.__biRep = T.rep; var rep = T.rep, L = T.imeis, tp = T.tpl && T.tpl.v === 3 && T.tpl.cols ? T.tpl : null, keep = null, left = [], lab = IR[rep].lab;
    if (tp && !T.slow && tp.o === location.origin) {
      // ctl = a number known from this company: it has to come back · neg = one of the company before (key = its record as vWork answered it there): when it comes back just the same, the company was not changed yet
      var hc = isCode(T.ctl), LA = hc ? L.filter(function (x) { return x !== T.ctl; }) : L, tail = hc && LA.length ? T.ctl : "", ng = T.neg && isCode(T.neg.im) && T.neg.im !== T.ctl ? T.neg : null, ngo = ng && L.indexOf(ng.im) < 0 ? [ng.im] : [], KL = ngo.concat(tail || []), A = null, P, cx9 = ngo.length ? Object.assign({}, T.cx, { ech: ngo }) : T.cx; if (ng) snAdd([ng.im]);
      if (!LA.length) LA = L; try { A = await askSure(tp, Math.min(200, tp.max || 200) > 8 ? LA : LA.concat(ngo), cx9, tail); P = pack(tp, A, L, KL.length ? finder(KL) : null); var FC = hc && finder([T.ctl]), FN = ng && finder([ng.im]), cf = hc && A.some(function (o) { return whose(o, tp, FC, 1).length > 0; }), nb = ng && A.some(function (o) { return whose(o, tp, FN, 1).length > 0 && (ng.key ? JSON.stringify(o) === ng.key : realSt(tp, o, ng.im, T.lv)); });
        if (nb && !cf) throw "same"; P.cf = cf ? 1 : 0; P.tl = A.tl && A.tl.every(Boolean) ? 1 : 0; P.one = oneRaw(tp, A, cf ? [T.ctl] : L); P.proof = cf || (ng && !hc && (P.rows.length > 0 || T.mech)) || (P.rows.length > 0 && !T.strict && (rep !== "i" || !hc)); if (T.walk && hc && !cf) { P.nocf = 1; P.proof = true; } if (P.proof) { await settle(tp, P, L, T.cx); P.A = A; P.how = "direct"; P.left = []; if (T.direct || !P.unkIm.length) return P; keep = P; } else T.why = "empty"; } catch (e) { if (e === "stop") throw e; T.why = String(e && e.message || e).slice(0, 80); }
    }
    if (T.direct) throw T.why === "empty" ? "empty" : "direct: " + (T.why || "no");   // only the direct way was wanted here
    if (!onRep(rep)) throw "notopen";
    var SL = keep ? keep.unkIm.slice(0, 20) : L, size = Math.min(T.size || 100, SL.length), i = 0, got = [], tn = null, scr = null, lastQ = null, guard = 0, oops = 0, res, D;
    left = await clearAll(rep, say); W.__biCut = null; if (left.length) { var words = {}; filled(rep).forEach(function (f) { var s = boxText(f.box); if (!/^(company|another filter)$/i.test(f.lab) && s.length > 1 && !/\d{4}[-\/.]\d{1,2}/.test(s)) words[f.lab] = s; }); W.__biCut = { im: SL, n: 0, date: left.some(isDL), words: words, hit: {} }; }
    var cutOk = function () { var C = W.__biCut; if (C && C.n) left = left.filter(function (x) { return !(isDL(x) ? C.hit.date : C.hit[x]); }); };
    while (i < SL.length) {
      if (++guard > 500) throw lab + ": vWork keeps refusing the list"; var part = SL.slice(i, i + size); say && say(lab + " · " + (part.some(isSN) ? "number " : "IMEI ") + (i + 1) + (part.length > 1 ? "–" + (i + part.length) : "") + " of " + SL.length);
      res = await screenAsk(rep, part, say); if (res.lim) { if (size <= 1) throw lab + ": vWork refuses the IMEI list"; size = Math.max(1, Math.min(res.lim, size - 1)); continue; }
      if (res.bad && W.__biCut && W.__biCut.n) { W.__biCut = null; continue; } cutOk();   // vWork doesn't take the question without the date
      if (res.bad) { if (++oops > 2) throw lab + ": vWork says “" + res.bad.slice(0, 110) + "”"; await sleep(600 * oops); continue; } oops = 0;
      if (res.D) {   // no answer could be caught: the table on the screen is read as it stands
        D = await wideRead(res.D); var ii = D.heads.findIndex(function (h) { return /^imei\s*1?$/i.test(h); }), i2 = D.heads.findIndex(function (h) { return /^imei\s*2$/i.test(h); }); scr = scr || { cols: D.heads.map(function (h, n) { return [h, String(n), "", 0]; }).filter(function (c) { return c[0]; }), im: String(ii), im2: i2 >= 0 ? String(i2) : "" };
        got = got.concat(D.rows.map(function (r) { var o = {}; r.forEach(function (x, n) { o[n] = x; }); return o; })); i += part.length; continue;
      }
      if (!res.q || !res.q.R) { if (res.q) lastQ = [res.q, part]; i += part.length; continue; }   // nothing of this part is in the report
      var q = res.q, R = q.R, tot = totalIn(q.j), szq = tot < 0 ? sizeOf({ url: q.u, body: q.b || "" }) : 0, short; if (tot < 0 && szq >= 10 && R.arr.length >= szq) tot = R.arr.length * 2; short = tot > R.arr.length;   // a full page without a total: there is more
      if (!tn) {   // the table on the screen teaches the headings once
        var NM = part.concat(R.arr.slice(0, 60).map(function (o) { return codeX(o && o[R.im]); }).filter(isCode)); T.rl = (T.rl || 0) + 1; D = await until(function () { return seeTable(NM); }, T.rl < 3 ? 1700 : 2600, 60); if (!D && T.rl < 3) { await sleep(200); continue; }   // vWork put its usual list over the answer: asked again, the headings can only be learned beside these numbers
        if (!D) { var t2 = tableEl(); D = t2 ? tabRead(t2) : { heads: [], groups: [], rows: [] }; D.t = t2; D.rows = []; } if (D.rows.length) D = await wideRead(D);
        var LC = learnCols(D.t, D, R, T.old || tp); if (LC.cols.filter(function (c) { return c[1]; }).length < 3) LC.cols = Object.keys(R.arr[0]).filter(function (k) { return prim(R.arr[0][k]); }).map(function (k) { return [k, k, "", 0]; });
        if (rep === "l") logCols(LC.cols, R.arr, D); tn = mergeTp(mkTpl(rep, q, part, R, LC), T.old || tp); if (!D.rows.length && D.heads.length) tn.nr = 1; else delete tn.nr; if (rep === "l") { tn.max = Math.min(tn.max || 60, 60); tn.pp = 12; }   // many long rows for one IMEI: shorter lists, longer pages
        var stale = left.length && (rep === "v" || /\d{4}[-\/]\d{2}[-\/]\d{2}/.test(dec(q.b || "") + dec(q.u))), cut = 0;
        if (stale) { var nd = noDates({ url: q.u, method: q.m, body: q.b, headers: q.h }); if (nd && (nd.body !== q.b || nd.url !== q.u)) { var U2 = new URL(nd.url, location.href); tn.b = nd.body || ""; tn.p = U2.pathname + U2.search; cut = 1; } }
        if (!cut && !short) got = got.concat(R.arr); var need = SL.slice(cut || short ? i : i + part.length); if (!need.length) break;
        try { if (T.slow) throw "slow"; var B = await askSure(tn, need, Object.assign({}, T.cx, { say: function (n) { say && say(lab + " · " + Math.min(SL.length, i + n) + " of " + nW(SL)); } })); got = got.concat(B); if (cut) left = left.filter(function (x) { return !/date|period/i.test(x); }); break; }
        catch (e) { if (e === "stop") throw e; tn.no = String(e && e.message || e && e.bad || e).slice(0, 60); if (cut) { tn.b = q.b || ""; tn.p = q.u.slice(tn.o.length); } if (short && size > 1) { size = Math.max(1, Math.min(size - 1, Math.floor(R.arr.length * part.length / tot))); continue; } if (cut || short) got = got.concat(R.arr); }
      } else { if (short && size > 1) { size = Math.max(1, Math.min(size - 1, Math.floor(R.arr.length * part.length / tot))); continue; } got = got.concat(R.arr); }
      i += part.length;
    }
    var use = tn || scr, F = use ? pack(use, keep ? keep.A : got, L) : { heads: [], rows: [], hit: {}, amb: [], unkIm: [], odd: 0 }; if (tn && !tn.no && !keep) try { await settle(tn, F, L, T.cx); } catch (e) { if (e === "stop") throw e; }
    W.__biCut = null; F.left = left; F.how = "screen"; F.proof = true; F.tpl = tn && !tn.no ? vowTp(tn) : null; if (tn && !keep) F.A = got; if (tn) F.one = oneRaw(tn, got, L); else if (!scr && lastQ) F.half = vowTp(mkTpl(rep, lastQ[0], lastQ[1], { im: "", im2: "", p: [] }, { cols: [], sure: 0 })); return F;
  }
  function realSt(tp, o, im, lv) { var K = pack(tp, [o], [im]), i = ixH(K.heads, /^business\s*status$/i); return K.rows.some(function (r) { return i < 0 || !goneT(r.v[i], lv); }); }   // does this record show the number with a real status (not “Returned to factory”)? That is so in one company only
  function oneRaw(tp, A, L) { var FI = finder(L), r = null; A.some(function (o) { var m = o && typeof o === "object" ? whose(o, tp, FI, 1) : []; if (m.length) r = [m[0], JSON.stringify(o)]; return !!r; }); return r; }   // one number of this answer with its record, just as vWork sent it
  // the report can sit in a window of another vivo site: this part then runs inside that window (called again and again with the same task)
  function imwRun(T) {
    var S = W.__biImw; if (!S || S.id !== T.id) { W.__biImsOn = 1; imsHooks(); if (!onRep(T.rep)) return out({ s: "none" }); S = W.__biImw = { id: T.id, s: "run", msg: "Starting…" }; repWork(T, function (m) { S.msg = m; }).then(function (r) { delete r.A; S.s = "done"; S.r = r; }, function (e) { S.s = "err"; S.msg = String(e && e.message || e); }); }
    return out(S.s === "done" ? { s: "done", r: S.r } : { s: S.s, msg: S.msg });
  }
/*@@IMSLIB@@*/
/*@@IMT@@*/
  // ---------- the state company at the top right of vWork
  var COW = /electron|\bpvt|\bltd\b|\blimited\b|\bprivate\b|communic|\btrading\b|technolog|\benterprise\s*[(（]|\(mh\)/i;
  function isCo(t) { return COW.test(t) || (!!stKey(t) && /[-–]/.test(t)); }
  function coLabel(cos) {
    var best = null, w = W.innerWidth || 1200, plain = function (t) { var n = ncs(t.replace(/(…|\.\.\.)$/, "")), k = stKey(t); return n.length > 3 && ((!!k && n === ncs(stName(k))) || (cos || []).some(function (c) { return ncs(String(c).replace(/(…|\.\.\.)$/, "")) === n; })); };   // “Bihar”, “Madhya Pradesh”: a company without a firm's name
    [].forEach.call(D0.querySelectorAll("span,div,a,p,button,em,b"), function (e) {
      if (e.childElementCount > 6) return; var r = e.getBoundingClientRect(); if (r.top > 100 || r.bottom < 6 || r.left < w * 0.4 || r.width < 36 || r.height < 9 || r.height > 76) return; var t = String(e.textContent || "").replace(/\s+/g, " ").trim(); if (t.length < 4 || t.length > 100 || (!isCo(t) && !plain(t)) || e.closest("ul,li,[role=listbox],[class*=popup],[class*=popper],[class*=popover],[class*=dropdown-menu]") || !vis(e)) return;
      var kn = (cos || []).some(function (c) { return coSame(c, t); }), sc = (kn ? 1000 : 0) - t.length - (e.children.length ? 1 : 0); if (!best || sc > best.sc) best = { el: e, name: t, sc: sc, r: r };
    });
    if (!best) [].forEach.call(D0.querySelectorAll("span,div,a,p,button,em,b"), function (e) { var r; if (best || e.childElementCount || !/^\s*all\s*$/i.test(e.textContent || "")) return; r = e.getBoundingClientRect(); if (r.top < 90 && r.bottom > 6 && r.left > w * 0.4 && r.height < 76 && vis(e)) best = { el: e, name: "ALL", sc: 0, r: r }; });   // all companies together
    if (!best) [].forEach.call(D0.querySelectorAll("input"), function (i) { var r = i.getBoundingClientRect(), t = String(i.value || "").trim(); if (r.top < 100 && r.left > w * 0.4 && t && (isCo(t) || plain(t)) && vis(i)) best = { el: i, name: t, sc: 0, r: r }; });
    return best;
  }
  function coPop(lab) {   // the open list under the company name: its search box and its entries
    if (!lab) return null; var L = lab.r, near = function (r) { return r.top >= L.bottom - 14 && r.top <= L.bottom + 70 && r.left < L.right + 60 && r.right > L.left - 60 && r.height > 24; }, flo = function (e) { var p = getComputedStyle(e).position; return p === "absolute" || p === "fixed"; }, box = null, inp = null;
    [].forEach.call(D0.querySelectorAll("input"), function (i) { if (box || !vis(i) || i === lab.el || i.type === "checkbox") return; for (var e = i, k = 0; e && k < 9 && e !== D0.body; e = e.parentElement, k++) { var r = e.getBoundingClientRect(); if (r.width > 760) break; if (flo(e) && near(r)) { box = e; inp = i; break; } } });
    if (!box) box = [].filter.call(D0.querySelectorAll("[class*=dropdown],[class*=popper],[class*=popover],[class*=popup],[class*=overlay],[role=listbox],[role=menu],ul"), function (e) { return !e.contains(lab.el) && vis(e) && near(e.getBoundingClientRect()) && (flo(e) || (e.parentElement && flo(e.parentElement))) && isCo(String(e.textContent || "").slice(0, 6000)); })[0] || null;
    if (!box) return null; var A = [].filter.call(box.querySelectorAll("li,[role=option],[role=menuitem],[class*=item],[class*=option]"), function (e) { var t = txt(e); return t.length > 2 && t.length < 110 && !e.querySelector("input"); }); if (A.length < 2) A = [].filter.call(box.querySelectorAll("*"), function (e) { var t = txt(e); return !e.children.length && t.length > 2 && t.length < 110; });
    A = A.filter(function (e) { return !A.some(function (o) { return o !== e && e.contains(o); }); }); return { box: box, inp: inp, items: A.map(function (e) { return { el: e, name: String(e.getAttribute("title") || txt(e)).trim() }; }).filter(function (x) { return x.name && !/no\s*data|暂无/i.test(x.name); }) };
  }
  function coNet(names) {   // the company list as vWork got it (names with their ids)
    var best = null; netAll().forEach(function (r) { if (!r.t || r.t.length > 1500000 || !/pvt|ltd|limited|private|electron|aurangabad|nagpur|mobile/i.test(r.t)) return; var j = r.j = r.j || pj(r.t); if (!j) return; (function walk(o, d) { if (!o || typeof o !== "object" || d > 6) return; if (Array.isArray(o)) { if (o.length >= 3 && o[0] && typeof o[0] === "object") { Object.keys(o[0]).forEach(function (k) { var seen = {}, n = 0; o.forEach(function (x) { if (x && typeof x[k] === "string" && !seen[x[k]] && names.some(function (c) { return coSame(c, x[k]); })) { seen[x[k]] = 1; n++; } }); if (n >= 3 && (!best || n > best.n)) best = { arr: o, kn: k, n: n }; }); } o.slice(0, 80).forEach(function (x) { walk(x, d + 1); }); return; } Object.keys(o).forEach(function (k) { walk(o[k], d + 1); }); })(j, 0); }); return best;
  }
  function coCL(E) { if (E.CL) return E.CL; var n = netAll().length; if (E.clN === n) return null; E.clN = n; return E.CL = coNet(E.cos) || null; }
  function coList(E) { var L = E.cos.slice(), add = function (n) { n = String(n || "").trim(); if (n.length < 3) return; var i = L.findIndex(function (x) { return coSame(x, n); }); if (i < 0) L.push(n); else if (n.length > L[i].length || /(…|\.\.\.)$/.test(L[i])) L[i] = n; }, CL = coCL(E), N = CL ? CL.arr.map(function (x) { return x && typeof x[CL.kn] === "string" ? x[CL.kn].trim() : ""; }).filter(function (x, i, a) { return x && a.indexOf(x) === i; }) : []; if (N.length >= 10) { L = N; E.full = 1; } else N.forEach(add); if (!E.full) (E.seen || []).forEach(add); E.cos = L; return L; }   // vWork's own list counts; names known from before only until it is there
  function realCo(E, name) { if ((E.ren || {})[name]) return E.ren[name]; var L = coList(E), a = L.filter(function (c) { return coSame(c, name); })[0]; if (a) return a; var k = stKey(name), S1 = k ? L.filter(function (c) { return stKey(c) === k; }) : []; return S1.length === 1 ? S1[0] : name; }
  function coObj(E, name) { var CL = coCL(E); return CL && name ? CL.arr.filter(function (x) { return x && coSame(x[CL.kn], name); })[0] || null : null; }
  var TBLS = "table,.vxe-table,.ant-table,.el-table,.arco-table";
  function coKnown(E) { if (E.knL !== E.cos.length) { E.knL = E.cos.length; E.kn = E.cos.map(function (c) { return ncs(String(c).replace(/(…|\.\.\.)$/, "")); }).filter(function (c) { return c.length > 3; }); } return E.kn; }
  function coTexts(E) {   // every company name (and ALL) that can be seen now, tables left out
    var K = coKnown(E), L = [].filter.call(D0.querySelectorAll("li,div,span,a,p,button,label"), function (e) { if (e.childElementCount > 2) return false; var s = String(e.textContent || ""); if (s.length < 3 || s.length > 160) return false; s = s.replace(/\s+/g, " ").trim(); if (s.length < 3 || s.length > 110) return false; if (!/^all$/i.test(s) && !isCo(s)) { var n = ncs(s); if (n.length < 5 || !K.some(function (k) { return k.indexOf(n) === 0 || n.indexOf(k) === 0; })) return false; } return !e.closest(TBLS) && vis(e); });
    return L.filter(function (e) { return !L.some(function (o) { return o !== e && e.contains(o); }); });
  }
  function coRows(box, L) { return { box: box, inp: [].filter.call(box.querySelectorAll("input"), function (i) { return vis(i) && !/^(checkbox|radio|hidden)$/.test(i.type); })[0] || null, items: L.map(function (e) { var r = e.closest("li,[role=option],[role=menuitem],[class*=option],[class*=item]"); r = r && box.contains(r) && r !== box && r.getBoundingClientRect().height < 70 ? r : e; return { el: r, name: String(e.getAttribute("title") || r.getAttribute("title") || txt(e)).trim() }; }) }; }
  function coNew(E, lab, old) {   // any list of companies that wasn't there before, wherever and however vWork shows it
    var L = coTexts(E).filter(function (e) { return old.indexOf(e) < 0 && !e.contains(lab.el) && !lab.el.contains(e) && e.getBoundingClientRect().top > lab.r.top + 4; }), b, need, k, r; if (L.length < 2) return null; need = Math.max(2, Math.ceil(L.length * 0.6));
    b = L[Math.floor(L.length / 2)]; while (b && b !== D0.body && L.filter(function (e) { return b.contains(e); }).length < need) b = b.parentElement; if (!b || b === D0.body) return null;
    for (var a = b, z = 0; a && a !== D0.body && z < 4 && !b.querySelector("input"); a = a.parentElement, z++) { r = a.getBoundingClientRect(); if (r.width > 760 || a.contains(lab.el)) break; k = [].some.call(a.querySelectorAll("input"), vis); if (k) { b = a; break; } }
    return coRows(b, L.filter(function (e) { return b.contains(e); }));
  }
  function coIn(E) { var b = E.box; if (!b || !b.isConnected || !vis(b)) return null; return coRows(b, coTexts(E).filter(function (e) { return b.contains(e); })); }   // the list found before, now with other entries
  function inView(e) { try { var r = e.getBoundingClientRect(), p = midOf(e), t = e.ownerDocument.elementFromPoint(p.x, p.y); if (!t || !(e.contains(t) || t.contains(e) && t.getBoundingClientRect().height < r.height * 3)) e.scrollIntoView({ block: "nearest", inline: "nearest" }); } catch (x) { } }   // an entry further down the list is scrolled to first
  function chain(e, n) {   // what an element is, for support: names of the frames around it and what they listen to
    var o = []; for (; e && e.nodeType === 1 && n-- > 0; e = e.parentElement) { var v = e._vei, h = ""; try { if (!v) Object.getOwnPropertySymbols(e).forEach(function (s) { if (/_vei/.test(String(s))) v = e[s]; }); h = v ? Object.keys(v).join("+") : ""; if (!h) Object.keys(e).forEach(function (k) { if (/^__reactProps/.test(k)) h = Object.keys(e[k]).filter(function (q) { return /^on[A-Z]/.test(q); }).join("+"); }); } catch (x) { } o.push(e.tagName.toLowerCase() + "." + String(e.className && e.className.baseVal != null ? e.className.baseVal : e.className || "").trim().split(/\s+/).slice(0, 4).join(".") + (h ? "[" + h + "]" : "")); } return o.join(" < ").slice(0, 700);
  }
  // opens the list: the mouse comes over the name, presses it, its arrow, a finger touches it, the frames around it, the keyboard; then the app's own finger
  async function coOpen(E, here) {
    var cur = coLabel(E.cos), fr = smallFrame(cur.el), S = [["over", cur.el, 420], ["mouse", cur.el, 850]], arrow = [].filter.call(fr.querySelectorAll("svg,i,img,span,b,em,div"), function (x) { var r = x.getBoundingClientRect(); return !x.contains(cur.el) && !cur.el.contains(x) && r.width > 3 && r.width < 42 && r.left >= cur.r.right - 8 && vis(x); })[0], k, e, p, h0, look = function (ms) { return until(here, ms, 45); };
    if (arrow) S.push(["mouse", arrow, 650]); S.push(["touch", cur.el, 650]); for (k = 0, e = cur.el.parentElement; e && k < 5 && e !== D0.body; k++, e = e.parentElement) { var q = e.getBoundingClientRect(); if (q.height > 110 || q.width > 520) break; S.push(["self", e, 380]); }
    for (k = 0; k < S.length; k++) {
      if (!S[k][1].isConnected) { cur = coLabel(E.cos) || cur; S[k][1] = cur.el; } h0 = fr.isConnected ? fr.outerHTML.length + fr.className : ""; pressIt(S[k][1], S[k][0]); p = await look(S[k][2]); if (p) { E.how = S[k][0] + k; return p; }
      if (fr.isConnected && h0 !== fr.outerHTML.length + fr.className) { p = await look(1900); if (p) { E.how = S[k][0] + k; return p; } }   // the name reacted (its arrow turned): the list is still being fetched
    }
    e = fr.querySelector("[tabindex],input,button") || cur.el.closest("[tabindex],button,a"); if (e) { try { e.focus({ preventScroll: true }); } catch (x) { } for (k = 0; k < 3; k++) { ["keydown", "keyup"].forEach(function (t) { try { e.dispatchEvent(new KeyboardEvent(t, { key: ["Enter", "ArrowDown", " "][k], code: ["Enter", "ArrowDown", "Space"][k], keyCode: [13, 40, 32][k], which: [13, 40, 32][k], bubbles: true, cancelable: true })); } catch (x) { } }); p = await look(330); if (p) { E.how = "key" + k; return p; } } }
    for (k = 0; k < 2; k++) { cur = coLabel(E.cos) || cur; if (await realTap(k ? arrow && arrow.isConnected ? arrow : cur.el : cur.el)) { p = await look(2200); if (p) { E.how = "tap" + k; return p; } } }
    return null;
  }
  // the page didn't react to any of that: the person taps the name once, the tool goes on from there
  async function coHand(E, name, here, from) {
    var see, tOld = Date.now(), spy = function (ev) { if (ev.isTrusted && ev.clientY < 140) { E.log("hand: " + chain(ev.target, 7)); D0.removeEventListener("click", spy, true); } }; D0.addEventListener("click", spy, true);
    E.hand = 1; E.handN = (E.handN || 0) + 1; E.last = { s: "you", pct: E.pct || 20, msg: "Tap the company name at the top right of vWork once. The tool then chooses “" + name + "” and goes on." };
    see = await until(function () { var c = coLabel(E.cos), p; if (c && coSame(c.name, name)) return { there: 1, t: tOld }; if (c && coSame(c.name, from)) tOld = Date.now(); p = here(); return p || null; }, 5 * 60000, 110); D0.removeEventListener("click", spy, true); E.say("Choosing " + name + "…");
    if (!see) throw "The company in vWork wasn't changed"; if (!see.there) { E.how = "hand"; E.log("list: " + chain(see.box, 6)); } return see;
  }
  async function coScreen(E, name, last) {   // chooses the company like a person does
    var cur = await until(function () { return coLabel(E.cos); }, 12000); if (!cur) throw "The company list at the top right of vWork was not found"; if (!E.co0) E.co0 = cur.name; if (coSame(cur.name, name)) return { since: E.swAt || 0, via: "here" };
    E.say("Choosing " + name + "…"); E.box = null; var from = cur.name, was = coTexts(E), t0 = 0, two = function (p) { var h = {}; p.items.forEach(function (x) { h[ncs(x.name)] = 1; }); return Object.keys(h).length > 1; };
    var here = function () { var c = coLabel(E.cos) || cur, p = coPop(c); if (p && !p.inp && !two(p)) p = null; p = p || coIn(E) || coNew(E, c, was); if (p) E.box = p.box; return p; }, note = function (p) { if (p && !E.full) E.seen = (E.seen || []).concat(p.items.map(function (x) { return x.name; }).filter(isCo)).slice(-400); }, known = function (p) { return !p ? 0 : p.items.filter(function (x) { return E.cos.some(function (c) { return coSame(c, x.name); }); }).length; };
    var at0 = function () { var c = coLabel(E.cos); return c && coSame(c.name, name) ? c : null; }, pop = await coOpen(E, here);
    if (!pop) { E.log("closed: " + chain(cur.el, 7)); if (last) throw "The company list of vWork didn't open"; pop = await coHand(E, name, here, from); if (pop.there) t0 = pop.t; }
    if (!t0) {
      pop = await until(function () { var p = here(); return p && p.items.length ? p : null; }, 5000, 50) || pop; note(pop);
      var short = name.replace(/(…|\.\.\.)$/, ""), pick = function (loose) { var p = here(); if (!p) return null; var a = p.items.filter(function (x) { return coSame(x.name, name); })[0]; if (a || loose !== 1) return a || null; var k = stKey(name), S1 = k ? p.items.filter(function (x) { return stKey(x.name) === k; }) : []; return S1.length === 1 ? S1[0] : null; }, it = pick();
      if (!it && pop.inp) { setInput(pop.inp, short.split(/\s*[-–]\s*/)[0].slice(0, 24)); it = await until(pick, 1600, 50); if (!it) { setInput(pop.inp, short.slice(0, 12)); it = await until(pick, 1200, 50); } if (!it) { setInput(pop.inp, ""); await sleep(200); } }
      if (!it) { var sb = scrollBox(pop.box); for (var q = 0; sb && !it && q < 40; q++) { sb.scrollTop += Math.max(60, sb.clientHeight * 0.8); await sleep(50); note(here()); it = pick(); } } coList(E); if (!it) it = pick(1);
      if (!it) { var lp = here(), sure = Math.max(known(pop), known(lp)) >= Math.min(3, E.cos.length); esc0(); E.box = null; if (!sure || (E.full && coObj(E, name))) throw "vWork's company list didn't show it"; throw { noco: name }; } if (!coSame(it.name, name)) { (E.ren = E.ren || {})[name] = it.name; name = it.name; }
      t0 = Date.now(); imsSave(E); var old = repBox("i") || repBox("f"), ok = null;
      for (var w = 0; w < 5 && !ok; w++) {   // the entry is pressed; when the list stays open, pressed in another way
        if (w) { it = pick(); if (!it) break; } inView(it.el); if (w === 3) { if (!(await realTap(it.el))) continue; } else if (w === 4) clickEv(it.el); else pressIt(it.el, ["mouse", "touch", "self"][w]);
        ok = await until(function () { return at0() || (Date.now() - t0 > 1500 * (w + 1) && here() ? 1 : null); }, w ? 2600 : 4000, 40); if (ok === 1) ok = null;
      }
      if (!ok) ok = await until(at0, 9000, 60);
      if (!ok && !last) { E.log("entry: " + chain(it && it.el || E.box, 6)); E.hand = 1; E.last = { s: "you", pct: E.pct || 20, msg: "Choose “" + name + "” in the company list at the top right of vWork. The tool goes on by itself." }; ok = await until(function () { var c = at0(); if (!c) t0 = Date.now(); return c; }, 5 * 60000, 110); E.say("Choosing " + name + "…"); }
      if (!ok) throw "vWork didn't change to " + name;
    } else old = repBox("i") || repBox("f");
    E.swAt = t0; E.apiCo = ""; E.oldBox = old; if (last) return { since: t0, via: "screen" }; await until(function () { var L = netAll().filter(function (r) { return r.at >= t0; }), f = L.filter(function (r) { return r.done; })[0]; return f && L.some(function (r) { return r.at >= f.done && Object.keys(r.h || {}).length; }); }, old ? 1800 : 600, 40);
    if (E.sw && E.sw.lag) { var rs = E.sw.lag + 350 - (Date.now() - t0); if (rs > 0) await sleep(rs); }
    try { if (!E.sw) E.sw = learnSw(E, from, name, t0); } catch (e) { E.log("sw: " + e); } return { since: t0, via: "screen" };
  }
  // what vWork does when the company changes: a call, another header, another field in the question — learned once, then done directly for every company
  function leafs(o) { var L = []; (function w(x, p) { if (x == null) return; if (typeof x !== "object") { L.push([p, String(x)]); return; } Object.keys(x).forEach(function (k) { w(x[k], p.concat(Array.isArray(x) ? +k : k)); }); })(o, []); return L; }
  function valsOf(r) { var L = []; var j = /^\s*[\[{]/.test(r.b || "") ? pj(r.b) : null; if (j) L = leafs(j).map(function (x) { return x[1]; }); else (r.b || "").split("&").forEach(function (p) { var i = p.indexOf("="); if (i > 0) L.push(dec(p.slice(i + 1))); }); var q = r.u.indexOf("?"); if (q > 0) r.u.slice(q + 1).split("&").forEach(function (p) { var i = p.indexOf("="); if (i > 0) L.push(dec(p.slice(i + 1))); }); L.push.apply(L, r.u.split("?")[0].split("/").slice(3).map(dec)); return L; }
  function hdrSpan(o, a, b) { var h = {}, vol = {}; netAll().forEach(function (r) { if (r.at < a || r.at > b || r.u.indexOf(o) !== 0) return; Object.keys(r.h || {}).forEach(function (k) { var l = k.toLowerCase(), v = String(r.h[k]); if (h[l] != null && h[l] !== v) vol[l] = 1; h[l] = v; }); }); return { h: h, vol: vol }; }
  function learnSw(E, A, B, t0) {   // → { u: "" } = no call seen: the company only travels with the questions
    var a = coObj(E, A), b = coObj(E, B); if (!a || !b) return null; var CL = E.CL, ids = Object.keys(b).filter(function (k) { return k !== CL.kn && prim(b[k]) && b[k] != null && String(b[k]).length > 1 && String(a[k]) !== String(b[k]) && CL.arr.filter(function (x) { return x && String(x[k]) === String(b[k]); }).length === 1; });
    if (!ids.length) return null; var o = location.origin, L = netAll().filter(function (r) { return r.at >= t0 - 30 && r.at < t0 + 9000 && r.u.indexOf(o) === 0; }), rq = L.filter(function (r) { var V = valsOf(r); return ids.some(function (k) { return V.indexOf(String(b[k])) >= 0; }); })[0] || null;
    if (rq && (askedRep(rq) || Object.keys(rq.h || {}).some(function (k) { return ids.some(function (i) { return String(rq.h[k]) === String(b[i]); }); }))) rq = null;   // a question of the report itself, already with the new company
    if (!rq) return { u: "", hch: [], ids: ids, at: Date.now() }; if (!rq.done || !rq.t) return null;
    var h0 = hdrSpan(o, t0 - 90000, t0 - 1), h1 = hdrSpan(o, rq.done, t0 + 60000), hch = [], odd = 0; rq.j = rq.j || pj(rq.t);
    Object.keys(h1.h).forEach(function (n) { var v = h1.h[n]; if (h0.h[n] == null || h0.h[n] === v || h0.vol[n] || h1.vol[n] || ids.some(function (x) { return String(b[x]) === v; })) return; var P = leafs(rq.j).filter(function (x) { return x[1] === v; })[0]; if (P) hch.push([n, P[0]]); else odd++; });
    if (odd) return null; return { u: rq.u, m: rq.m, b: rq.b, hn: Object.keys(rq.h || {}), hc: { "content-type": (rq.h || {})["Content-Type"] || (rq.h || {})["content-type"] || "application/json" }, ids: ids, B: ids.reduce(function (x, k) { x[k] = b[k]; return x; }, {}), hch: hch, sc: codeOf(rq.j), at: Date.now() };
  }
  function askedRep(r) { return !!reqWith({ url: r.u, body: r.b }, 1, 20); }   // a question with a page number = a list, not a change of company
  function swapV(v, M) { if (Array.isArray(v)) return v.map(function (x) { return swapV(x, M); }); if (v && typeof v === "object") { Object.keys(v).forEach(function (k) { v[k] = swapV(v[k], M); }); return v; } return v != null && M[String(v)] !== undefined ? (typeof v === "number" ? +M[String(v)] : M[String(v)]) : v; }
  // where the report's question carries the company (header, body, address) → the values for another company, taken from vWork's own company list
  function coFields(E, tp, name) {
    var same = coSame(tp.con, name), a = coObj(E, tp.con), b = coObj(E, name), F = { h: {}, b: [], q: [], n: 0, bad: 0 }, idv = function (v) { return v && v.length > 1 && !/^(true|false|null|undefined|all|web|pc|\d{15})$/i.test(v); };
    var nk = function (k) { return String(k || "").toLowerCase().replace(/[^a-z0-9]/g, ""); }, one = function (o, k) { return !!(o && E.CL && E.CL.arr) && E.CL.arr.filter(function (x) { return x && String(x[k]) === String(o[k]); }).length === 1; };   // a value only one company has
    var m = function (v, nm) { if (same) return v; if (!a || !b) return undefined; var K = Object.keys(a).filter(function (x) { return prim(a[x]) && a[x] != null && String(a[x]) === v && b[x] != null && String(b[x]) !== v; }), sc = function (k) { return (nk(k) === nk(nm) ? 4 : 0) + (one(b, k) ? 2 : 0); }; if (K.length > 1) K.sort(function (x, y) { return sc(y) - sc(x); }); return K.length ? b[K[0]] : null; };   // undefined = can't be known, null = nothing to do with the company
    var own = function (v) { return same && !!a && v.length > 1 && Object.keys(a).some(function (x) { return prim(a[x]) && a[x] != null && String(a[x]) === v && one(a, x); }); };   // the company the question was learned in: its own code already stands there
    var isId = function (v) { return !!a && !same && v.length > 3 && Object.keys(a).some(function (x) { return prim(a[x]) && String(a[x]) === v && b && String(b[x]) !== v; }); };
    (tp.hn || []).forEach(function (n) { var l = n.toLowerCase(), v = (tp.hc || {})[l]; if (l === "content-type") return; if (v == null) { if (COKEY.test(l)) F.bad = 1; return; } var ow = own(v); if (!COKEY.test(l) && !isId(v) && !ow) return; var r = m(v, l); if (r === undefined) F.bad = 1; else { F.h[n] = String(r === null ? v : r); if (r !== null && (!same || ow)) F.n++; } });
    var j = /^\s*[\[{]/.test(tp.b || "") ? pj(tp.b) : null; if (j) leafs(j).forEach(function (x) { if (!idv(x[1]) || !(x[0].some(function (k) { return COKEY.test(String(k)); }) || isId(x[1]))) return; if (same) return; var r = m(x[1], x[0].filter(function (k) { return typeof k === "string"; }).pop()); if (r === undefined) F.bad = 1; else if (r !== null) { F.b.push([x[0], r]); F.n++; } }); if (j && same) leafs(j).forEach(function (x) { if (idv(x[1]) && own(x[1])) F.n++; });
    ((j ? "" : (tp.b || "").replace(/^\u0001/, "")) + "&" + (tp.p.split("?")[1] || "")).split("&").forEach(function (p) { var i = p.indexOf("="), k = i > 0 ? dec(p.slice(0, i)) : "", v = i > 0 ? dec(p.slice(i + 1)) : ""; if (k && same && idv(v) && own(v)) F.n++; if (!k || !idv(v) || same || !(COKEY.test(k) || isId(v))) return; var r = m(v, k); if (r === undefined) F.bad = 1; else if (r !== null) { F.q.push([k, r]); F.n++; } });
    return F;
  }
  function ctlOf(E, name) { var a = (E.own || {})[name] || "", C = (E.job.ctl || {}).i || {}, k; if (a && (E.ownQ || {})[name] > 3) return a; if (E.drop[name]) return a; k = C[name] ? name : Object.keys(C).filter(function (c) { return coSame(c, name); })[0]; return k && !E.drop[k] ? C[k] : a; }   // an IMEI that was found in this company before: when it comes back, the question really went to this company
  async function coDirect(E, name, quickly) {   // the change of company without the screen
    var sw = E.sw, c = coObj(E, name), M = {}, cx = { h: {}, b: [], q: [], since: 0, via: "direct" }, rt = null, was = E.apiCo || (coLabel(E.cos) || {}).name || ""; if (!c) return null;
    if (sw && sw.u && !(sw.free === 1 && !sw.hch.length)) {
      sw.ids.forEach(function (k) { if (c[k] != null) M[String(sw.B[k])] = c[k]; }); var u = sw.u, b = sw.b || "", fd = b.charAt(0) === "\u0001", qi = u.indexOf("?"), H = liveHdrs({ o: new URL(sw.u).origin, hn: sw.hn, hc: sw.hc }); if (E.apiCo && E.apiH) Object.keys(E.apiH).forEach(function (k) { var l = k.toLowerCase(), n = (sw.hn || []).filter(function (x) { return x.toLowerCase() === l; })[0]; if (n) { H.h[n] = E.apiH[k]; H.miss = H.miss.filter(function (x) { return x !== n; }); } }); if (H.miss.length || new URL(sw.u).origin !== location.origin) return null; if (fd) b = b.slice(1);
      var qs = function (s) { return s.split("&").map(function (p) { var i = p.indexOf("="), v = dec(p.slice(i + 1)); return i > 0 && M[v] !== undefined ? p.slice(0, i + 1) + encodeURIComponent(M[v]) : p; }).join("&"); };
      u = u.split("?")[0].split("/").map(function (x, n) { return n > 2 && M[dec(x)] !== undefined ? encodeURIComponent(M[dec(x)]) : x; }).join("/") + (qi >= 0 ? "?" + qs(u.slice(qi + 1)) : ""); if (/^\s*[\[{]/.test(b)) b = JSON.stringify(swapV(pj(b), M)); else if (/=/.test(b)) b = qs(b);
      var a = await xhr1(sw.m, u, H.h, (fd ? "\u0001" : "") + b); if (a.st !== 200) throw "company change: http " + a.st; var cd = codeOf(a.j); if (sw.sc && cd && String(cd[1]) !== String(sw.sc[1])) throw "company change: " + msgOf(a.j).slice(0, 80); rt = a.j; E.apiCo = name;
      sw.hch.forEach(function (x) { var v = at(rt, x[1]); if (v != null) cx.h[x[0]] = String(v); }); if (sw.hch.length) tokMap(E, H.h, cx.h); E.apiH = clone(cx.h); if (sw.hch.length) (E.cxs = E.cxs || {})[name] = clone(cx.h); if (!quickly) { var wt = Math.max(sw.lag || 0, E.lagLo && !ctlOf(E, name) && !negOf(E, was) ? E.lagLo : 0); if (wt) await sleep(wt); }
    }
    if (E.tpl.i || E.half) { var F = coFields(E, E.tpl.i || E.half, name); if (F.bad || !(F.n || (sw && sw.u))) return null; Object.keys(F.h).forEach(function (k) { cx.h[k] = F.h[k]; }); cx.b = F.b; cx.q = F.q; } return cx;
  }
  // ---------- opening a report
  function clr(e) { return !e.closest("table,.arco-table,.el-table,.ant-table,.vxe-table"); }
  function tileOf(R) {   // the app on the workbench; of two with nearly the same name the one of the right section
    var L = leaf(R.app, 40).filter(clr).filter(function (e) { return e.getBoundingClientRect().top > 60; }); if (L.length < 2 || !R.sec) return L[0] || null;
    var hs = leaf(R.sec, 20).filter(clr).map(function (h) { return h.getBoundingClientRect(); }).sort(function (a, b) { return b.left - a.left; })[0], sc = function (e) { var r = e.getBoundingClientRect(), s = /[a-z]\s[A-Z]/.test(txt(e)) ? 0 : 40; return s + (hs && r.top > hs.top - 4 ? r.top - hs.top : 2000); }; return L.sort(function (a, b) { return sc(a) - sc(b); })[0];
  }
  async function openRep(E, rep) {
    var R = IR[rep], t0 = Date.now(), N = {}, thr = function (k, ms) { if (N[k] && Date.now() - N[k] < ms) return false; N[k] = Date.now(); return true; }, old = E.oldBox; E.oldBox = null;
    if (old) await until(function () { return !old.isConnected || Date.now() - E.swAt > 2600; }, 2700, 40);   // after a change of company vWork builds the page new
    for (;;) {
      if (E.stop) throw "stop"; if (E.login) t0 = Date.now(); if (Date.now() - t0 > 60000) throw "Couldn't open " + R.lab + " in vWork (does this login have it?)"; imsHooks();
      if (onRep(rep)) return "here"; var ff = foreignFrame();
      if (ff && N.mn && Date.now() - N.mn > 1500) { if (await framePing(ff, rep)) return "frame"; }
      var mn = leaf(R.menu, 60).filter(clr)[0]; if (mn && R.auto) { N.t1 = N.t1 || Date.now(); if (Date.now() - N.t1 < (menuOn(mn) ? 4500 : 1300)) { await sleep(50); continue; } } if (mn) { if (thr("mn", 3500)) { E.say("Opening " + R.lab + "…"); clickEv(mn.closest("a,li,[role=menuitem],[class*=menu-item],[class*=item]") || mn); } await sleep(80); continue; }
      if (R.grp) { var g = leaf(R.grp, 40).filter(clr)[0]; if (g) { N.g0 = N.g0 || Date.now(); if (rep === "l" && Date.now() - N.g0 > 11000) throw "This vWork login has no “EMI log” under EMI configuration"; if (thr("g", 3000)) clickEv(g.closest("[class*=submenu-title],[class*=sub-menu-title],[role=menuitem],li,a") || g); await sleep(80); continue; } }
      var tl = tileOf(R); if (tl) { if (!busy2() && thr("tl", 4500)) { E.say("Opening " + R.lab + "…"); clickEv(tl); } await sleep(80); continue; }
      var wb = leaf(/^workbench$/i, 20)[0], hm = leaf(/^homepage$/i, 20)[0];
      if (!wb && hm) { if (thr("hm", 3500)) clickEv(hm); await sleep(80); continue; }
      if (wb || hm) { if (Date.now() - t0 > 1500 && R.sec) { var ct = leaf(R.sec, 20).filter(clr)[0]; if (ct && thr("ct", 5000)) clickEv(ct); }
        if (Date.now() - t0 > 4000) { var sr = [].filter.call(qa("input"), function (i) { return vis(i) && /search for an app/i.test(i.placeholder || ""); })[0]; if (sr && thr("sr", 9000)) setInput(sr, rep === "f" ? "Factory" : rep === "i" ? "Inventory Management" : "EMI Mgmt"); }
        if (Date.now() - t0 > 8000 && hm && thr("hm", 9000)) clickEv(hm); }
      await sleep(100);
    }
  }
  function frameTick(fr, job) { W.__biEvdSub = null; try { fr.contentWindow.postMessage({ biEvdCmd: "tick", job: job }, "*"); } catch (x) { } return until(function () { return W.__biEvdSub; }, 1500, 40); }
  async function framePing(fr, rep) { var a = await frameTick(fr, { id: "ping", mode: "evd", op: "imp", rep: rep }); return a && a.on; }
  async function frameWork(E, T) { var fr = foreignFrame(), t0 = Date.now(), miss = 0; T = Object.assign({ mode: "evd", op: "imw" }, T); for (;;) { if (E.stop) throw "stop"; fr = foreignFrame() || fr; var a = await frameTick(fr, T); if (!a || a.s === "none") { if (++miss > 25) throw "The report window of vWork didn't answer"; await sleep(200); continue; } if (a.s === "done") return a.r; if (a.s === "err") throw a.msg; if (a.msg) E.say(a.msg); if (Date.now() - t0 > 12 * 60000) throw "The report window of vWork took too long"; await sleep(120); } }
  function can(E, k) { var t = E.tpl[k]; return !!(t && t.v === 3 && t.cols && !E.job.slow && (E.bad[k] || 0) < 2 && t.o === location.origin); }
  function atTop(E) { return coLabel(E.cos) || onRep("f") || onRep("i") || onRep("v") || onRep("l") || leaf(/^workbench$/i, 20)[0]; }
  // one report for a list of IMEIs: directly when the question is known, else on the screen.  o = { direct, screen, cx, ctl }
  async function ask(E, rep, list, o) {
    o = o || {}; var tp = E.tpl[rep], R = null, S; if (rep !== "i" && tp && !o.cx) { var F0 = coFields(E, tp, (coLabel(E.cos) || {}).name || tp.con); if (F0.bad) F0 = coFields(E, tp, tp.con); o = Object.assign({}, o, { cx: { h: F0.h, b: F0.b, q: F0.q } }); }   // these two reports show every state, whichever company is chosen
    for (var n = 0; n < 2 && !R && !o.screen && can(E, rep); n++) {
      try { R = await repWork({ rep: rep, imeis: list, tpl: tp, direct: 1, cx: o.cx, ctl: o.ctl, strict: o.strict, neg: o.neg, mech: o.mech, walk: o.walk, lv: E.job.lv }, E.say); } catch (e) { if (e === "stop") throw e; var m = String(e && e.message || e).replace(/^direct:\s*(?=(empty|same)$)/, ""); E.why = m; if (m !== "empty" || !E.walk) E.log(rep + " " + m.slice(0, 90)); if (m === "empty" || m === "same") break; if (/login|headers|http 40/.test(m) && !n) { await until(function () { return atTop(E); }, 45000, 60); continue; } E.bad[rep] = (E.bad[rep] || 0) + 1; break; }
    }
    if (R && (R.rows.length || R.cf) && E.tpl[rep]) E.tpl[rep].ok = 1; if (o.direct || (R && !R.unkIm.length)) return R;
    var wh = await openRep(E, rep), T = { id: E.id + rep + (E.n = (E.n || 0) + 1), rep: rep, imeis: R ? R.unkIm.slice(0, 20) : list, tpl: wh === "frame" ? tp || null : null, old: tp || null, slow: E.job.slow ? 1 : 0, size: E.job.size };
    var kept = function () { if (S.tpl) { S.tpl.con = (coLabel(E.cos) || {}).name || ""; E.tpl[rep] = S.tpl; E.bad[rep] = 0; } else if (S.half && !E.tpl[rep] && rep === "i") { E.half = S.half; E.half.con = (coLabel(E.cos) || {}).name || ""; } if (S.left && S.left.length) E.left[rep] = S.left; else delete E.left[rep]; }, X = null;
    S = wh === "frame" ? await frameWork(E, T) : await repWork(T, E.say); kept(); X = R ? again(E.tpl[rep], R, list) : S; if (R) X.one = R.one;
    for (var u = 0; u < 2 && wh !== "frame" && X.unkIm && X.unkIm.length && (R || X.A) && S.tpl; u++) {   // codes whose words were not on the screen yet
      var U0 = X.unkIm.length, B0 = R || X; T = Object.assign({}, T, { id: T.id + "u" + u, imeis: X.unkIm.slice(0, 20), tpl: null, old: E.tpl[rep] }); S = await repWork(T, E.say); if (!S.tpl) break; kept(); X = Object.assign(again(E.tpl[rep], B0, list), { A: B0.A, one: B0.one, left: B0.left, tpl: S.tpl }); if (X.unkIm.length >= U0) break;
    }
    return X;
  }
  function again(tp, R, list) { var P = pack(tp, R.A, list); P.proof = true; P.how = R.how; return P; }   // the same answer once more, now with the new codes known
  // ---------- the run
  function imsLoad() { try { return JSON.parse(sessionStorage.getItem("__biims") || "null"); } catch (e) { return null; } }
  function imsSave(E) { try { var o = {}; ["id", "F", "I", "V", "HF", "HI", "HV", "co", "cand", "co0", "cos", "tpl", "sw", "left", "logs", "born", "t1", "tried", "ms", "restarts", "nomap", "vdone", "alt", "own", "swOk", "swBad", "soft", "drop", "ren", "rk", "how", "dnc", "unr", "gn", "G", "raw", "half", "pos", "ord", "hx", "ownQ", "lq", "mxs", "tk1", "np", "rq", "lagOk", "lagLo", "lagFix", "lastQ"].forEach(function (k) { o[k] = E[k]; }); sessionStorage.setItem("__biims", JSON.stringify(o)); } catch (e) { try { sessionStorage.removeItem("__biims"); } catch (x) { } } }
  function ixH(H, re) { return (H || []).findIndex(function (h) { return re.test(String(h).trim()); }); }
  function ordV(E, H, heads, v0) { if (!E[H].length) E[H] = heads.slice(); var ix = heads.map(function (h) { var i = E[H].indexOf(h); if (i < 0) { E[H].push(h); i = E[H].length - 1; } return i; }), v = []; for (var i = 0; i < E[H].length; i++) v[i] = ""; v0.forEach(function (x, n) { v[ix[n]] = x; }); return v; }
  function put(E, box, H, R) {   // rows → their heading order of this run (a report read twice can come with its columns in another order)
    if (!R || !R.heads.length) return; if (!E[H].length) E[H] = R.heads.slice();
    R.rows.forEach(function (r) { var v = ordV(E, H, R.heads, r.v), L = E[box][r.im] = E[box][r.im] || [], k = v.join("|"); if (!L.some(function (y) { return y.join("|") === k; })) L.push(v); if (r.alt) E.alt[r.im] = r.alt; });
  }
  function newest(H, L) { var d = ixH(H, /^shipping\s*date/i), t = ixH(H, /^shipping\s*time/i), k = function (r) { return (String(d >= 0 ? r[d] : "").replace(/[^\d]/g, "") + "00000000").slice(0, 8) + String(t >= 0 ? r[t] : "").replace(/[^\d]/g, "").slice(-6); }; return L.slice().sort(function (a, b) { return k(b) > k(a) ? 1 : k(b) < k(a) ? -1 : 0; }); }
  async function gz64(s) { if (typeof CompressionStream !== "function") return ""; var u = new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer()), o = ""; for (var i = 0; i < u.length; i += 32768) o += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(o); }
  function other(E, x) {   // the second number of the same phone, when one of the reports shows it
    if (E.alt[x]) return E.alt[x]; var y = ""; [["I", "HI"], ["V", "HV"], ["F", "HF"]].some(function (b) { var i = ixH(E[b[1]], /^imei\s*\(?2\)?$|^second\s*imei$/i), v = i >= 0 && E[b[0]][x] ? String(E[b[0]][x][0][i] || "").trim() : ""; if (IM15.test(v) && v !== x) y = v; return !!y; }); return y;
  }
  // 📜 EMI API log: every call for these IMEIs. A phone without one is also looked up with its second IMEI (partners send the wrong one now and then)
  async function logs(E, LX, pL) {
    var ctl = (E.job.ctl || {}).l, R = pL ? await pL : null, S2 = {}, Q2 = [], n = 0; if (!R || R.unkIm.length) R = await ask(E, "l", LX, { ctl: ctl }); if (!R.rows.length && !E.HL.length && E.tpl.l) E.HL = E.tpl.l.cols.map(function (c) { return c[0]; }); put(E, "L", "HL", R);
    LX.forEach(function (x) { if ((E.L[x] || []).length) return; var y = other(E, x); if (y && E.imeis.indexOf(y) < 0 && !S2[y]) { S2[y] = x; Q2.push(y); } }); if (Q2.length && can(E, "l")) try { var R2 = await ask(E, "l", Q2, { direct: 1, ctl: ctl }); if (R2 && !R2.unkIm.length) { R2.rows.forEach(function (r) { r.im = S2[r.im]; }); put(E, "L", "HL", R2); } } catch (e) { if (e === "stop") throw e; }
    var it = ixH(E.HL, /^request\s*time$/i), t = function (v) { return String(it >= 0 ? v[it] : ""); }; Object.keys(E.L).forEach(function (x) { var A = E.L[x].sort(function (p, q) { return t(q) > t(p) ? 1 : t(q) < t(p) ? -1 : 0; }); n += A.length; if (A.length > 80) { (E.Lm = E.Lm || {})[x] = A.length; E.L[x] = A.slice(0, 80); } }); E.nL = n; E.ldone = 1;
    var js = JSON.stringify(E.L); E.Lz = ""; if (js.length > 120000) try { E.Lz = await gz64(js); } catch (e) { }
  }
  async function imsMain(E) {
    var J = E.job, L = E.imeis, w = J.want || { f: 1, i: 1 }, tk = Date.now(), lap = function (k) { E.ms[k] = (E.ms[k] || 0) + Date.now() - tk; tk = Date.now(); }, pV = null, ctl = J.ctl || {}, picks = [].concat(J.co || []).filter(Boolean), rdy = function (k) { return can(E, k) && !liveHdrs(E.tpl[k]).miss.length; }, LX = w.l ? L.filter(function (x) { return IM15.test(x); }) : [], pL = null;
    imsHooks(); E.step(6, "Opening vWork…"); await until(function () { return ((w.f || w.i) && !picks.length && rdy("f")) || (w.v && rdy("v")) || (w.l && rdy("l")) || atTop(E); }, 60000, 40); lap("open");
    if (LX.length && !E.ldone && can(E, "l")) pL = ask(E, "l", LX, { direct: 1, ctl: ctl.l }).catch(function () { return null; });
    if (w.v && !E.vdone && can(E, "v")) pV = ask(E, "v", L, { direct: 1, ctl: ctl.v }).catch(function () { return null; });   // asked at the same time as the others
    if (w.i && !w.f && (J.only || picks.length)) {   // 📦 inventory management only: the chosen state companies, or all of them one after the other
      if (w.v && pV) pV.then(function (V1) { if (!V1 || V1.unkIm.length || E.vdone) return; put(E, "V", "HV", V1); E.vdone = 1; var i = ixH(E.HV, /^company$/i), cs = coList(E); if (i >= 0) L.forEach(function (x) { var c = E.V[x] && coOf(E.V[x][0][i], "", cs, J.al); if (c) (E.hx = E.hx || {})[x] = [c].concat(E.hx[x] || []); }); }, function () { });   // the company named there is asked first
      await walk(E, L, { C: picks.length ? picks : null, base: 12, span: w.v ? 70 : 78 }); lap("inventory"); if (J.all && picks.length) { var rs1 = L.filter(function (x) { return !E.I[x] || (E.gn || {})[x]; }); if (rs1.length) await walk(E, rs1, { base: 60, span: 26, tried: 1 }); lap("all"); }
    } else if (w.f || w.i) {
      L.forEach(function (x) { if (E.co[x]) return; if (picks.length) { E.co[x] = picks[0]; E.cand[x] = picks.slice(); return; } if (J.know && J.know[x] && !E.tried["k" + x]) { E.co[x] = J.know[x]; E.tried["k" + x] = 1; } });
      var facts = async function (Q) {   // factory report → state company of every IMEI
        if (!Q.length) return; E.step(12, "Factory report: finding the state of " + nW(Q) + "…"); var R = await ask(E, "f", Q, { ctl: ctl.f }), am = R.amb || [];
        if (am.length) { R.rows = R.rows.filter(function (r) { return am.indexOf(r.im) < 0; }); for (var i = 0; i < am.length && i < 60; i++) { var R1 = await ask(E, "f", [am[i]]); put(E, "F", "HF", R1); } } put(E, "F", "HF", R); Q.forEach(function (x) { E.tried["f" + x] = 1; }); mapCo(E, Q); imsSave(E); lap("factory");
      };
      if (!picks.length) await facts(L.filter(function (x) { return !E.co[x] && !E.F[x] && !E.tried["f" + x]; }));
      else if (w.f) await facts(L.filter(function (x) { return !E.F[x] && !E.tried["f" + x]; }));
      if (w.v && pV && L.some(function (x) { return !E.co[x]; })) { var V1 = await pV; if (V1 && !V1.unkIm.length) { put(E, "V", "HV", V1); E.vdone = 1; coFromV(E); } }
      if (w.i) {
        var stock = async function (base, span) {
          var G = {}, cur = E.apiCo || (coLabel(E.cos) || {}).name || ""; L.forEach(function (x) { if (E.I[x]) return; var C = (E.cand[x] || []).length ? E.cand[x] : E.co[x] ? [E.co[x]] : []; C.forEach(function (c) { c = realCo(E, c); if (!E.tried[c + x] && (G[c] = G[c] || []).indexOf(x) < 0) G[c].push(x); }); });
          var N = Object.keys(G).sort(function (a, b) { return (coSame(b, cur) ? 1e6 : 0) - (coSame(a, cur) ? 1e6 : 0) || G[b].length - G[a].length; }), dn = 0, one = async function (nm, par) { var ls = G[nm] = G[nm].filter(function (x) { return !E.I[x] || rankOf(E, x, nm) < (E.rk[x] == null ? 0 : E.rk[x]); }); if (!ls.length) { dn++; return; } await inCo(E, nm, ls, par, N.length - dn - 1); ls.forEach(function (x) { E.tried[nm + x] = 1; }); dn++; E.step(base + Math.round(span * dn / N.length), N.length > 1 ? dn + " of " + N.length + " state companies ready" : "Inventory read"); imsSave(E); };
          if (N.length > 1 && can(E, "i") && E.swOk && E.sw && !E.sw.u) { await pool(N, 4, async function (nm) { try { await one(nm, 1); } catch (e) { if (e === "stop") throw e; } }); N = N.filter(function (nm) { return G[nm].some(function (x) { return !E.tried[nm + x]; }); }); }   // the company travels with the question: several at once
          for (var i = 0; i < N.length; i++) { E.step(base + Math.round(span * i / N.length), N[i] + (N.length > 1 ? " · " + (i + 1) + " of " + N.length + " state companies" : "") + " · " + nW(G[N[i]])); try { await one(N[i]); } catch (e) { if (e && e.noco) { G[N[i]].forEach(function (x) { E.nomap[x] = N[i]; E.tried[N[i] + x] = 1; delete E.co[x]; }); E.log(N[i] + " is not in vWork's list"); dn++; } else throw e; } }
          lap("inventory");
        };
        await stock(w.f && !picks.length ? 40 : 15, 40);
        if (!picks.length) {   // the state remembered from an earlier search is no longer right → factory report after all
          var ag = L.filter(function (x) { return !E.I[x] && !E.F[x] && !E.tried["f" + x]; }); if (ag.length) { var was = {}; ag.forEach(function (x) { was[x] = E.co[x]; delete E.co[x]; }); await facts(ag); ag.forEach(function (x) { if (!E.co[x] && was[x]) E.co[x] = was[x]; }); await stock(80, 4); } }
        var nm2 = L.filter(function (x) { return !E.I[x] && !E.co[x] && E.F[x]; }); if (nm2.length) { mapCo(E, nm2); if (nm2.some(function (x) { return E.co[x]; })) await stock(84, 2); }   // the company list of vWork is known by now: names that couldn't be placed before
        if (!J.nocheck) {   // whole companies without a single hit were only asked the quick way: the ones still missing are looked up on vWork's page itself (three companies at most, unless the quick way turns out wrong)
          var SF = {}, nS = 0; L.forEach(function (x) { if (!E.I[x] && E.soft[x]) (SF[E.soft[x]] = SF[E.soft[x]] || []).push(x); }); var SN = Object.keys(SF).sort(function (a, b) { return SF[b].length - SF[a].length; });
          for (var si = 0; si < SN.length && (nS < 3 || E.fast0); si++) { E.step(86, "Checking the missing ones in " + SN[si] + "…"); try { var RS = await onScr(E, SN[si], SF[SN[si]], null); nS++; if (RS.rows.length) { E.fast0 = 1; E.swOk = 0; E.swBad = 3; putI(E, realCo(E, SN[si]), RS, SF[SN[si]]); } SF[SN[si]].forEach(function (x) { delete E.soft[x]; }); } catch (e) { if (e === "stop") throw e; E.log("check " + SN[si] + ": " + String(e && (e.noco || e.message) || e).slice(0, 60)); } } imsSave(E); lap("check");
        }
        // the ones still missing or “Returned to factory”: every state company. Accessories whose state the factory report doesn't know: the same, without being told
        var lost = {}; if (!picks.length && !J.all) L.forEach(function (x) { if (isSN(x) && !E.I[x] && !E.co[x] && !E.F[x]) lost[x] = 1; });
        if (J.all || Object.keys(lost).length) { var rest = L.filter(function (x) { return J.all ? !E.I[x] || (E.gn || {})[x] : lost[x]; }), kp = {}; rest.forEach(function (x) { kp[x] = E.co[x]; }); if (rest.length) await walk(E, rest, { base: 60, span: 26, tried: 1, taps: J.all ? 2 : 0 }); rest.forEach(function (x) { if (!E.co[x] && kp[x]) E.co[x] = kp[x]; }); lap("all"); }
      }
    }
    if (w.v && !E.vdone) { E.step(88, "EMI validation detail of " + nW(L) + "…"); var RV = pV ? await pV : null; if (!RV || RV.unkIm.length) RV = await ask(E, "v", L, { ctl: ctl.v }); put(E, "V", "HV", RV); E.vdone = 1; coFromV(E); lap("validation"); if (w.i && !J.only && !picks.length && L.some(function (x) { return !E.I[x] && E.co[x] && !(E.cand[x] || []).length && !E.tried[realCo(E, E.co[x]) + x]; })) await stock(93, 2); }
    if (LX.length && !E.ldone) { E.step(94, "EMI API log of " + nW(LX) + "…"); try { await logs(E, LX, pL); } catch (e) { if (e === "stop" || !(w.f || w.i || w.v)) throw e; E.lerr = String(e && e.message || e).slice(0, 160); E.log("log: " + E.lerr); } lap("log"); }
    await coBack(E); lap("back");
  }
  function mapCo(E, Q) {
    var J = E.job, H = E.HF, ip = ixH(H, /^platform\s*\/?\s*(state)?$/i), ic = ixH(H, /^shipping\s*customer\s*name$/i), cs = coList(E);
    Q.forEach(function (x) { var r = E.F[x]; if (!r) return; r = E.F[x] = newest(H, r); var C = []; r.forEach(function (v) { var c = coOf(ip >= 0 ? v[ip] : "", ic >= 0 ? v[ic] : "", cs, J.al); if (c && !C.some(function (y) { return coSame(y, c); })) C.push(c); }); if (C.length) { if (!J.co || !J.co.length) { E.cand[x] = C; E.co[x] = C[0]; } delete E.nomap[x]; } else if (!J.co || !J.co.length) E.nomap[x] = (ip >= 0 ? r[0][ip] : "") || (ic >= 0 ? r[0][ic] : "") || "?"; });
  }
  function coFromV(E) { var i = ixH(E.HV, /^company$/i), cs = coList(E); if (i < 0) return; E.imeis.forEach(function (x) { if (E.co[x] || !E.V[x]) return; var c = coOf(E.V[x][0][i], "", cs, E.job.al); if (c) { E.co[x] = c; delete E.nomap[x]; } }); }
  async function inCo(E, name, list, par, more) {   // inventory of one state company
    name = realCo(E, name); var cur = E.apiCo || (coLabel(E.cos) || {}).name || "", cx = null, R = null, wk = E.walk, none = function () { return { heads: [], rows: [], unkIm: [], soft: 1 }; }, S, F; if (!E.co0) { var c0 = await until(function () { return coLabel(E.cos); }, 12000); if (c0) { E.co0 = c0.name; if (!E.apiCo) cur = c0.name; imsSave(E); } }
    if (wk && !par && !can(E, "i") && E.half && !E.job.slow && E.half.o === location.origin && (E.hfBad || 0) < 2) { if (!(await anyIn(E, name, list, cur))) { E.sfc.push(name); if (!coSame(cur, name)) late1(E, name); return; } cur = E.apiCo || (coLabel(E.cos) || {}).name || ""; }
    if (can(E, "i")) {
      var tp = E.tpl.i, ctl = ctlOf(E, name), here = !par && coSame(cur, name), ng = wk && !here ? negOf(E, cur) : null; F = coFields(E, tp, name);
      var quick = async function (c, strict, ng) {   // the question straight to vWork's service; nothing found → asked once more, then kept as “to be checked”
        var o = { direct: 1, cx: c, ctl: ctl, strict: strict, neg: ng, mech: E.swOk ? 1 : 0, walk: wk && !strict ? 1 : 0 }, r = await ask(E, "i", list, o), odd1 = function () { return !r ? E.why === "same" : r.nocf || (wk && strange(name, r, cur)); };
        var was = ""; if (odd1() && !par && !here) { was = r ? r.nocf ? "known number missing" : "other state" : "same answer"; var ws = E.sw && E.sw.u ? [420, 700] : [420], wt = 0; for (var q = 0; q < ws.length && odd1(); q++) { await sleep(ws[q]); wt += ws[q]; r = await ask(E, "i", list, o); } if (!odd1()) lagged(E, was, wt); }   // the change had not arrived everywhere yet
        if (wk && !par && !here && !was && E.sw && E.sw.u && E.sw.free !== 1 && !E.sw.hch.length) {
          if (ng ? r || E.why === "empty" : r && r.cf) onTime(E);   // the company before no longer answers: the change counts at once
          else if (r && r.rows.length && !(E.lagOk > 3) && !stateOk(name, r)) { was = imsOf(r); await sleep(420); r = await ask(E, "i", list, o); if (imsOf(r) !== was) lagged(E, "the answer changed"); }   // found, but nothing shows that it is this company: asked twice
        }
        if (r && !r.cf && strange(name, r, wk ? cur : "")) { E.log("other state: " + name.slice(0, 24)); return null; }
        if (r && r.nocf) { if (par || (!E.pos && !r.rows.length)) return null; E.drop[name] = 1; if (E.own) { delete E.own[name]; delete (E.ownQ || {})[name]; } }   // the known number is no longer there: another one takes its place
        if (r) { if (r.one) (E.raw = E.raw || {})[name] = r.one; if (c.via === "direct" && (r.cf || r.rows.length)) E.pos = 1; return r; } if (E.why !== "empty") return null;
        if (wk) { if (strict) return ng && !par && await backTo(E, ng) ? none() : null; if (c.via === "direct") E.sfc.push(name); if (!ng && !here) late1(E, name); return none(); }   // company by company it is normal that nothing is there
        if (ctl || strict || !tp.ok) return r; if (E.once) return none(); await sleep(350); r = await ask(E, "i", list, { direct: 1, cx: c }); if (r || E.why !== "empty") return r;
        list.forEach(function (x) { if (!E.soft[x] || rankOf(E, x, name) < 1) E.soft[x] = name; }); return none();
      };
      if (!here && (E.swOk || ctl || (ng && E.sw)) && (E.swBad || 0) < 3 && (F.n || (E.sw && E.sw.u))) {   // straight to the other company; trusted when the way was proven or the known IMEI of this company comes back
        try { cx = await coDirect(E, name); } catch (e) { if (e === "stop") throw e; E.log(String(e && e.message || e).slice(0, 90)); }
        if (cx) R = await quick(cx, !E.swOk, ng); if (R) E.swOk = 1; else if (par && E.why === "same") throw "same"; else if (!par && !(E.swOk && ctl)) E.swBad = (E.swBad || 0) + 1;
      }
      if (!R && par) throw "later";
      if (!R) {   // the company chosen on the screen, the question still asked directly
        var sc = { since: 0 }; if (!here) { await coSync(E); sc = await coScreen(E, name); name = realCo(E, name); } var live = function () { return !F.bad || !liveHdrs(tp, sc.since).miss.some(function (n) { return COKEY.test(n); }); };
        if (F.bad) await until(live, 1500, 40); if (live()) { cx = { h: Object.assign({}, here && E.apiCo ? E.apiH : {}, F.h), b: F.b, q: F.q, since: sc.via === "here" ? 0 : sc.since, via: "screen" }; if (cx.since && !netAll().some(function (r) { return r.at > cx.since && r.done && r.u.indexOf(tp.o + "/") === 0 && Object.keys(r.h || {}).length; }) && !(E.sw && E.sw.hch.length)) cx.since = 0; R = await quick(cx, 0, ng); }
      }
    }
    if (par && R && R.unkIm.length) throw "codes"; if (!R || R.unkIm.length) { R = await onScr(E, name, list, R, cur); name = realCo(E, name); if (E.hq === name) { if (R.rows.length) E.swOk = E.pos = 1; else { E.hq = ""; if ((E.sw || {}).lag > 1500) E.hfBad = 9; lagged(E, "answer of the company before"); } } if (R.one) (E.raw = E.raw || {})[name] = R.one; }
    if (wk) (E.lq = E.lq || {})[name] = R.tl ? 0 : Math.min(200, (E.tpl.i || {}).max || 200, list.length + 1); putI(E, name, R, list);
    if (more > 0 && !E.swOk && can(E, "i") && !((E.swTry || 0) > 2) && !(wk && negOf(E, E.apiCo || name))) await prove(E, name);
  }
  function negOf(E, co) { var r = E.raw || {}, k = co && Object.keys(r).filter(function (c) { return coSame(c, co); })[0], c1; if (k) return { im: r[k][0], key: r[k][1], co: k }; c1 = co ? ctlOf(E, co) : ""; return c1 ? { im: c1, key: "", co: co } : null; }
  function lagged(E, why, ms) { if (!E.sw || !E.sw.u || E.sw.free === 1 || E.sw.hch.length) return; if (E.lagLo) { E.sw.lag = Math.max(E.lagLo, E.sw.lag || 0); E.lagLo = 0; E.lagFix = 1; E.sw.keep = Date.now(); } else E.sw.lag = Math.min(1600, (E.sw.lag || 0) + (ms > 900 ? 800 : 400)); E.sw.pipe = -1; E.sw.slow = Date.now(); E.rq = 1; E.lagOk = 0; E.log(why + ": vWork needs a moment after a change, waiting " + E.sw.lag + " ms"); }   // the change is confirmed before it counts everywhere: from now on the tool waits that long
  function onTime(E) {   // the change counted at the first question. A few times in a row → the wait is halved; the old one stays for companies without a proof
    E.lagOk = (E.lagOk || 0) + 1; if (!(E.sw || {}).lag || E.lagFix || E.lagOk < 4 || Date.now() - (E.sw.keep || 0) < 36e5) return; if (!E.lagLo) E.lagLo = E.sw.lag; E.sw.lag = E.sw.lag > 400 ? Math.floor(E.sw.lag / 2) : 0; E.lagOk = 0; if (!E.sw.lag) { E.sw.pipe = 0; E.lagLo = 0; }
  }
  function stateOk(name, R) { var k = stKey(name), i = R.heads.findIndex(function (h) { return /^retailer\s*(code|no\.?|number)$/i.test(h); }); var S = k && i >= 0 ? R.rows.map(function (r) { return preKey(r.v[i]); }).filter(Boolean) : []; return S.length > 0 && S.every(function (x) { return x === k; }); }   // a retailer code of this very state: the answer is from here
  function late1(E, name) { if (!E.sw || !E.sw.u || E.sw.free === 1 || E.sw.hch.length) return; (E.np = E.np || {})[name] = Math.max(E.sw.lag || 0, E.lagLo || 0); }   // “nothing here” without a proof: asked again as soon as vWork turns out to be late
  function imsOf(r) { return r ? r.rows.map(function (x) { return x.im; }).sort().join() : ""; }
  function strange(name, R, prev) {   // the retailer codes of the answer name another state than this company: the answer of the company before? For a company without a state in its name, only the state of the one before counts
    var k = stKey(name), pk = prev && !coSame(prev, name) ? stKey(prev) : "", sm = 0, i = R.heads.findIndex(function (h) { return /^retailer\s*(code|no\.?|number)$/i.test(h); }), q = 0, ok = 0; if ((!k && !pk) || i < 0) return false; R.rows.forEach(function (r) { var p = preKey(r.v[i]); if (p) { q++; if (p === k) ok++; if (p === pk) sm++; } }); return q > 0 && (k ? !ok : sm === q);
  }
  async function backTo(E, ng) {   // is the way without the screen right? Back in the company before, its known number has to come back
    try { var cx = await coDirect(E, ng.co), R, k; if (!cx || !ng.key) return false; E.swTry = (E.swTry || 0) + 1; for (k = 0; k < 2; k++) { R = await ask(E, "i", [ng.im], { direct: 1, cx: cx }); if (R && R.one && R.one[1] === ng.key) { E.swOk = E.pos = 1; if (k) lagged(E, "back"); return !k; } if (!k) await sleep(420); } } catch (e) { if (e === "stop") throw e; E.log("back: " + String(e && e.message || e).slice(0, 80)); } return false;
  }
  async function anyIn(E, name, list, cur) {   // the very first search: vWork's question is known, its headings are not (nothing was found yet). Is one of the numbers in this company at all?
    var tp = E.half, F = coFields(E, tp, name), cx = null, sc, A, FI = finder(list); try {
      if (coSame(cur, name)) cx = { h: F.h, b: F.b, q: F.q }; else if (E.sw && !F.bad && (E.sw.u || F.n)) cx = await coDirect(E, name);
      if (!cx) { await coSync(E); sc = await coScreen(E, name); F = coFields(E, tp, realCo(E, name)); cx = { h: F.h, b: F.b, q: F.q, since: sc.via === "here" ? 0 : sc.since, via: "screen" }; if (cx.since && !netAll().some(function (r) { return r.at > cx.since && r.done && r.u.indexOf(tp.o + "/") === 0 && Object.keys(r.h || {}).length; })) cx.since = 0; }
      A = await askDirect(tp, list, cx); A = A.some(function (o) { return Object.keys(o || {}).some(function (k) { return prim(o[k]) && FI(o[k]).length > 0; }); }); if (A && cx.via === "direct") E.hq = name; return A;
    } catch (e) { if (e === "stop" || (e && e.noco)) throw e; E.hfBad = (E.hfBad || 0) + 1; E.log("half: " + String(e && (e.bad || e.message) || e).slice(0, 80)); return true; }
  }
  // ---------- 📦 company by company: the chosen ones, or every state company of vWork's list
  //   A number is finished when a company shows it with a real status. Only the others go on to the next company: the ones that are not there, and the ones that are “Returned to factory”.
  //   First comes the company that is open in vWork (nothing to change), then those where most of the open numbers are expected (earlier searches, target state of the transfer order, neighbours), then the rest.
  //   When the company travels with the question, six companies are asked at a time.   o = { C: [companies] or null = all, base, span, tried: 1 }
  async function walk(E, L, o) {
    var J = E.job, dn = E.dnc = E.dnc || [], bad = E.unr = E.unr || {}, sv = Date.now(), SK = {}, err = 0, rounds = 0; E.G = E.G || {}; E.gn = E.gn || {}; E.ord = E.ord || {}; E.sfc = []; E.walk = 1; E.once = 1;
    var isAll = function (c) { return /^\s*all\s*$/i.test(c); }, sk = function (c) { return SK[c] == null ? (SK[c] = stKey(c)) : SK[c]; }, open = function () { return L.filter(function (x) { return !E.I[x] || E.gn[x]; }); }, inL = function (A, c) { return A.some(function (d) { return d === c || coSame(d, c); }); };
    var names = function () { var A = o.C ? o.C.map(function (c) { return realCo(E, c); }) : coList(E).filter(function (c) { return !isAll(c); }), B = []; A.forEach(function (c) { if (!inL(B, c) && !inL(dn, c) && !bad[c] && !inL(J.skip || [], c)) B.push(c); }); return B; };
    if (!E.hx) {   // where is each number expected? → names of companies or state keys, the likeliest first
      E.hx = {}; var P = {}; L.forEach(function (x) { P[x] = 1; }); if (E.T) E.T.O.forEach(function (t) { if (t.a || t.b) t.x.forEach(function (y) { if (P[y[0]]) E.hx[y[0]] = [t.b, t.a].filter(Boolean); }); }); L.forEach(function (x) { var k = (J.know || {})[x], n = (J.near || {})[x]; var h1 = (J.hint || {})[x]; if (k || n || h1) E.hx[x] = (k ? [k] : []).concat(E.hx[x] || [], h1 || [], n ? [n] : []); });
    }
    var plan = function (C, O) {   // the order of the companies that are left
      var W1 = {}, R = {}, fq = J.fq || {}, cur = E.apiCo || (coLabel(E.cos) || {}).name || "", of = function (h) { var k = /^[A-Z]{2,3}$/.test(h) ? h : ""; return C.filter(function (c) { return k ? sk(c) === k || (k === "MH" && /^MH/.test(sk(c))) : coSame(c, h); }); }, FQ = Object.keys(fq);
      O.forEach(function (x) { (E.hx[x] || []).forEach(function (h, i) { var A = R[h] || (R[h] = of(h)); A.forEach(function (c) { W1[c] = (W1[c] || 0) + (i ? 0.4 : 1) / A.length; }); }); }); var hot = C.some(function (c) { return W1[c] > 0; });
      return C.map(function (c, i) { var f = FQ.filter(function (q) { return coSame(q, c); })[0]; return { c: c, h: W1[c] || 0, w: (W1[c] || 0) * 1000 + Math.min(900, f ? fq[f] : 0) + (ctlOf(E, c) ? 0.5 : 0) - i / 1000 + (coSame(c, cur) && (can(E, "i") || !hot) ? 1e9 : 0) }; }).sort(function (a, b) { return b.w - a.w; });
    };
    var save = function (now) { if (now || Date.now() - sv > 1500) { imsSave(E); sv = Date.now(); } }, done = function (c) { c = realCo(E, c); if (!inL(dn, c)) dn.push(c); }, ord = function (c) { if (E.ord[c] == null) E.ord[c] = Object.keys(E.ord).length; };
    var tell = function (c, all, n) { E.step(o.base + Math.round(o.span * Math.min(1, dn.length / Math.max(1, all))), (o.C && all === 1 ? c : (c ? (stName(sk(c)) || c) + " · " : "") + Math.min(dn.length + 1, all) + " of " + all + " state companies") + " · " + nW(n) + (dn.length ? " still open" : "")); };
    try {
      for (;;) {
        var mx = (E.tpl.i || {}).max || 0; if (mx && mx < (E.mxs || 999)) { E.mxs = mx; var sh = dn.filter(function (d) { return ((E.lq || {})[d] || 0) > mx; }); if (sh.length) { E.dnc = dn = dn.filter(function (d) { return sh.indexOf(d) < 0; }); sh.forEach(function (d) { L.forEach(function (x) { delete E.tried[d + x]; }); }); E.log("vWork reads only " + mx + " in one list: " + sh.length + " companies once more"); } }
        if (E.rq) { E.rq = 0; var nl = (E.sw || {}).lag || 0, bk = Object.keys(E.np || {}).filter(function (d) { return E.np[d] < nl; }); if (bk.length) { E.dnc = dn = dn.filter(function (d) { return !inL(bk, d); }); E.sfc = E.sfc.filter(function (d) { return !inL(bk, d); }); bk.forEach(function (d) { delete E.np[d]; L.forEach(function (x) { delete E.tried[d + x]; }); }); E.log("asked again with the wait: " + bk.length); } }
        if (E.stop) throw "stop"; var O = open(), C = names(), all = dn.length + C.length;
        if (O.length && !C.length && !E.lastQ && !(E.lagOk > 3) && E.apiCo && (E.np || {})[E.apiCo] != null) { E.lastQ = 1; var lc = E.apiCo; await sleep(600); await inCo(E, lc, O, null, 0); if (open().length < O.length) { lagged(E, "last company"); delete E.np[lc]; } continue; }   // the last one: had the change arrived when it was asked?
        if (!O.length || !C.length) break; var Pl = plan(C, O);
        if (Pl.length > 2 && !E.piped && can(E, "i") && E.swOk && E.sw && E.sw.u && E.sw.free !== 1 && !E.sw.hch.length && !(E.sw.pipe < 0) && (E.tpl.i.ok || E.pos) && O.length < 780) { E.piped = 1; await pipe(E, Pl, { open: open, tell: function (c, Q) { tell(c, all, Q); }, done: function (c) { done(c); save(); }, ord: ord, bad: bad }); continue; }
        if (o.tried) { Pl = Pl.filter(function (p) { if (O.some(function (x) { return !E.tried[p.c + x]; })) return true; done(p.c); return false; }); if (!Pl.length) break; }
        if (Pl.length > 1 && rounds < 4 && can(E, "i") && E.swOk && E.sw && (!E.sw.u || E.sw.free === 1) && (E.tpl.i.ok || E.pos)) {   // several at once
          rounds++; var late = 0, same = 0; Pl.forEach(function (p) { ord(p.c); }); await pool(Pl, 6, async function (p) { var Q = open(); if (!Q.length || E.stop) return; tell("", all, Q); try { await inCo(E, p.c, Q, 1, 0); done(p.c); save(); } catch (e) { if (e === "stop") throw e; if (e === "same") same++; late++; } });
          if (same > 1) { E.sw.free = -1; E.log("company needs its call"); } if (!late) continue; Pl = plan(names(), open()); if (!Pl.length || !open().length) continue; O = open(); all = dn.length + names().length;
        }
        var p = Pl[0], c = p.c, prev = E.apiCo || (coLabel(E.cos) || {}).name || "", h0 = (E.handN || 0); if (E.hand && !E.swOk && !o.C && !p.h && h0 > (o.taps == null ? 2 : o.taps)) { E.log("each company needs a tap"); names().forEach(function (n) { bad[n] = "needs a tap"; }); break; }   // nobody is asked to tap through a whole list
        ord(c); tell(c, all, O);
        try { await inCo(E, c, O, null, names().length - 1); done(c); err = 0; if (E.redo && E.redo[c] === 1 && !E.drop[c] && ctlOf(E, c) && ++E.redoN > 3 && E.sw && E.sw.u && !(E.sw.pipe < 0)) { E.sw.pipe = E.sw.pipe > 1 ? -1 : 220; E.sw.slow = Date.now(); E.redoN = -99; } if (o.tried) O.forEach(function (x) { E.tried[c + x] = 1; }); } catch (e) { if (e === "stop") throw e; bad[c] = e && e.noco ? "not in vWork's list" : String(e && e.message || e).slice(0, 90); E.log(c + ": " + bad[c]); if (++err > 3) { E.werr = bad[c]; break; } }
        save(); if (E.sw && E.sw.u && E.sw.free == null && E.swOk && names().length > 2 && !coSame(prev, E.apiCo || "")) await freeTry(E, prev);
      }
      // not one answer of this run is proven: the three likeliest companies are looked at on vWork's own page
      if (!J.nocheck && !E.pos && E.sfc.length && open().length) for (var q = 0, SF = E.sfc.slice(); q < Math.min(3, SF.length) && open().length; q++) {
        E.step(o.base + o.span, "Checking the missing ones in " + SF[q] + "…"); var RS = await onScr(E, SF[q], open(), null); if (!RS.rows.length) continue; putI(E, realCo(E, SF[q]), RS, open()); E.log("quick way wrong"); E.swOk = 0; E.swBad = 3; if (E.half) E.hfBad = 9; E.pos = 1; E.dnc = dn = dn.filter(function (d) { return d === SF[q] || !inL(SF, d); }); return await walk(E, L, o);
      }
      if (Object.keys(bad).length && !E.badTry && open().length && !E.werr) { E.badTry = 1; Object.keys(bad).forEach(function (k) { if (!/not in|needs a tap/.test(bad[k])) delete bad[k]; }); if (names().length) return await walk(E, L, o); }   // what failed on the way gets a second try
    } finally { E.walk = 0; E.once = 0; save(1); }
    if (E.werr && !dn.length) throw E.werr;
  }
  // vWork changes the company with a call of its own: while it still answers for one company, the next one is already being chosen. A question reads its company when it arrives, and every answer has to prove it:
  // the number known from this company comes back in every list, those known from the next two don't. What isn't proven is asked again afterwards, one company at a time
  async function pipe(E, Pl, H) {
    var tp = E.tpl.i, fly = [], n = 0, gap = E.sw.pipe > 1 ? E.sw.pipe : 60, i, cap = Math.max(1, Math.min(200, tp.max || 200)), redo = E.redo = E.redo || {}, hold = [];
    var one = function (c, O, cx, own, nx, pp) {   // sent at once, looked at when the answer is there. own = known here · nx = known from the companies before and after · pp = known from the ones before that
      var L = O.filter(function (x) { return x !== own; }), tail = own || nx[0], add = (own ? nx : nx.slice(1).concat(pp)).filter(function (x, i, a) { return L.indexOf(x) < 0 && a.indexOf(x) === i; }); if (!own) L = L.filter(function (x) { return x !== tail; }); snAdd([own].concat(nx, pp).filter(Boolean));
      return askDirect(tp, L, Object.assign({ once: 1, ech: add }, cx), tail).then(function (A) {
        var K = pack(tp, A, [own].concat(nx, pp).filter(Boolean)), ib = ixH(K.heads, /^business\s*status$/i), st = {}, P; K.rows.forEach(function (r) { if (st[r.im] !== 2) st[r.im] = ib >= 0 && goneT(r.v[ib], E.job.lv) ? 1 : 2; });   // 2 = with a real status: that is so in one company only · 1 = “Returned to factory”
        if (pp.some(function (x) { return st[x] === 2; })) { redo[c] = 1; return; }
        if (own ? st[own] !== 2 || !A.tl.every(Boolean) : nx.some(function (x) { return st[x] === 2; })) { var early = nx.slice(own ? 0 : 1).some(function (x) { return st[x] === 2; }); redo[c] = early ? 2 : 1; if (early) E.log("next one too early: " + c.slice(0, 24)); else if (st[own] === 1) { E.drop[c] = 1; if (E.own && E.own[c] === own) { delete E.own[c]; delete E.ownQ[c]; } } return; }
        P = pack(tp, A, O, finder([own].concat(nx, pp).filter(Boolean))); if (P.unkIm.length || P.amb.length || (P.odd && O.some(function (x) { return !P.hit[x]; }))) { redo[c] = 1; return; } if (strange(c, P)) { redo[c] = 1; return; } var keep = function () { P.one = oneRaw(tp, A, own ? [own] : O); if (P.one) (E.raw = E.raw || {})[c] = P.one; (E.lq = E.lq || {})[realCo(E, c)] = own ? 0 : Math.min(cap, L.length + add.length + 1); putI(E, c, P, O); H.done(c); };
        if (own) { E.pos = 1; tp.ok = 1; E.lagOk = (E.lagOk || 0) + 1; n++; keep(); } else hold.push([c, keep]);   // nothing known here: counts only when every other company answered in time
      }, function (e) { redo[c] = 1; if (!/^more$/.test(String(e))) E.log(c.slice(0, 20) + ": " + String(e && e.message || e).slice(0, 60)); });
    };
    for (i = 0; i < Pl.length; i++) {
      if (E.stop) throw "stop"; var c = Pl[i].c, O = H.open(), own = ctlOf(E, c), pv = i ? ctlOf(E, Pl[i - 1].c) : "", pp = own ? [] : [2, 3, 4].map(function (k) { return Pl[i - k] ? ctlOf(E, Pl[i - k].c) : ""; }).filter(function (x) { return x && x !== pv; }), nx = [1, 2].map(function (k) { return Pl[i + k] ? ctlOf(E, Pl[i + k].c) : ""; }).filter(function (x) { return x && x !== own; }), k = Math.ceil((O.length + 2) / cap), F, cx = null, cur; if (!O.length) break; H.ord(c); H.tell(c, O);
      if (Object.keys(redo).filter(function (q) { return redo[q] > 1; }).length > 1) { E.sw.pipe = gap < 200 ? 220 : -1; E.sw.slow = Date.now(); E.log("one company at a time"); break; } if (Object.keys(redo).length > 2 + n) { E.log("unproven, one company at a time"); break; }   // vWork reads the company later than thought
      if (!own) nx = pv && nx.length ? [pv].concat(nx) : [];   // nothing known here: neither the company before nor the next one may answer
      if ((!own && !nx.length) || k > 4) { await Promise.all(fly); fly = []; O = H.open(); if (!O.length) break; try { await inCo(E, c, O, null, 1); H.done(c); } catch (e) { if (e === "stop") throw e; H.bad[c] = e && e.noco ? "not in vWork's list" : String(e && e.message || e).slice(0, 90); } if (!E.swOk || !can(E, "i")) break; continue; }
      while (GATE.n + k > 5) await sleep(20); cur = E.apiCo || (coLabel(E.cos) || {}).name || "";
      if (coSame(cur, c)) { F = coFields(E, tp, c); if (!F.bad) cx = { h: Object.assign({}, E.apiCo ? E.apiH || {} : {}, F.h), b: F.b, q: F.q, since: 0 }; } else try { cx = await coDirect(E, c, 1); } catch (e) { if (e === "stop") throw e; E.log(String(e && e.message || e).slice(0, 90)); }
      if (!cx) { redo[c] = 1; continue; } O = H.open(); if (!O.length) break; fly.push(one(c, O, cx, own, nx, pp)); if (Pl[i + 1]) await sleep(gap);
    }
    await Promise.all(fly); var late = Object.keys(redo).length > 0; if (!late) hold.forEach(function (h) { h[1](); });
  }
  async function freeTry(E, was) {   // vWork makes a call when the company changes. Does the question alone decide all the same? Then six companies can be asked at a time from now on
    var r = negOf(E, was), F, A, k; if (!r) return; F = coFields(E, E.tpl.i, r.co); k = E.sw.hch.length ? (E.cxs || {})[r.co] : {}; if (F.bad || !(F.n || E.sw.hch.length)) { E.sw.free = -1; return; } if (!k) return;
    try { A = await askDirect(E.tpl.i, [r.im], { h: Object.assign({}, k, F.h), b: F.b, q: F.q, since: 0 }); E.sw.free = A.some(function (o) { return JSON.stringify(o) === r.key; }) ? 1 : -1; } catch (e) { if (e === "stop") throw e; E.sw.free = -1; } E.log("several at once: " + (E.sw.free === 1 ? "yes" : "no"));
  }
  function rankOf(E, x, name) { if (E.walk && E.ord && E.ord[name] != null) return 50 + E.ord[name]; var i = (E.cand[x] || []).findIndex(function (c) { return coSame(c, name) || coSame(realCo(E, c), name); }); return i < 0 ? 50 : i; }
  function putI(E, name, R, list) {   // found in two companies: the one it was shipped to last counts; with several companies chosen by hand, the one that has it in stock. “Returned to factory” counts only when no company has more
    if (!R || !R.rows.length) return; var by = {}, many = !E.walk && [].concat(E.job.co || []).filter(Boolean).length > 1, ib = R.heads.findIndex(function (h) { return /^business\s*status$/i.test(h); }), lv = E.job.lv, st = function (r) { return ib >= 0 ? r.v[ib] : ""; }; R.rows.forEach(function (r) { (by[r.im] = by[r.im] || []).push(r); });
    list.forEach(function (x) {
      var rs = by[x]; if (!rs) return; var g = rs.every(function (r) { return goneT(st(r), lv); }), k; if (!g && rs.length > 1) rs = rs.slice().sort(function (p, q) { return (goneT(st(p), lv) ? 1 : 0) - (goneT(st(q), lv) ? 1 : 0); });
      var ql = (g ? 0 : 4) + (isSN(x) ? 0 : 2) + (E.G[x] ? 0 : 1); if (!rs[0].alt && ql > ((E.ownQ = E.ownQ || {})[name] == null ? -1 : E.ownQ[name])) { (E.own = E.own || {})[name] = x; E.ownQ[name] = ql; }   // the number that proves this company from now on: best one with a real status that stands nowhere else
      if (g) { var GL = E.G[x] = (E.G[x] || []).filter(function (y) { return y[0] !== name; }); GL.push([name, st(rs[0]), ordV(E, "HI", R.heads, rs[0].v)]); }
      k = rankOf(E, x, name) + (many && ib >= 0 && !/in\s*stock/i.test(st(rs[0])) ? 100 : 0) + (g ? 1000 : 0); if (E.I[x] && k >= (E.rk[x] == null ? 0 : E.rk[x])) return; delete E.I[x]; delete E.alt[x]; put(E, "I", "HI", { heads: R.heads, rows: rs }); E.rk[x] = k; E.co[x] = name; if (g) E.gn[x] = 1; else delete E.gn[x]; delete E.soft[x];
    });
  }
  async function onScr(E, name, list, R, prev) {   // the inventory page itself, company chosen in the list at the top right; the known IMEI of this company goes along, and one of the company before: it must not come back
    await coSync(E); var lab0 = (coLabel(E.cos) || {}).name || ""; await coScreen(E, name); var same0 = coSame(lab0, name), c = ctlOf(E, name), ng = !R && E.walk && lab0 && !same0 ? negOf(E, lab0) : null, L2 = R ? R.unkIm.slice(0, 20) : list.slice(), S, k, why, first = "", w = 0;
    if (ng && L2.indexOf(ng.im) < 0) L2.unshift(ng.im); else ng = null; if (!R && c) L2 = [c].concat(L2.filter(function (x) { return x !== c; }));   // both in the first list: what comes after it is then proven too
    var odd = function () { if (R) return S.rows.length ? "" : "nothing"; if (ng && ng.key && (S.A || []).some(function (o) { return JSON.stringify(o) === ng.key; })) return "same answer"; if (same0 || !E.walk) return ""; if (S.rows.length && strange(name, S, prev || lab0)) return "other state"; return c && !S.rows.some(function (r) { return r.im === c; }) ? "known number missing" : ""; };
    for (k = 0; k < 4; k++) { S = await ask(E, "i", L2, { screen: 1 }); why = odd(); if (!why) break; first = first || why; if (k > 2 || (why !== "same answer" && k > 1) || (why === "known number missing" && k)) break; await sleep([700, 1200, 2000][k]); w = 1; }
    if (first && !why && w) lagged(E, "screen: " + first); else if (why) E.log("screen " + why + ": " + name.slice(0, 24)); if (why === "same answer") throw "vWork still answers for " + lab0;
    if (R) return again(E.tpl.i, R, list);
    if (c && list.indexOf(c) < 0 && !S.rows.some(function (r) { return r.im === c; })) { E.drop[name] = 1; if (E.job.ctl && E.job.ctl.i) delete E.job.ctl.i[name]; if (E.own) { delete E.own[name]; delete (E.ownQ || {})[name]; } }
    S.rows = S.rows.filter(function (r) { return list.indexOf(r.im) >= 0; }); if (E.walk && !same0 && !S.rows.length && !c && !ng) late1(E, name); return S;
  }
  async function prove(E, now) {   // can the company be changed without the screen? tried once with a company whose IMEI is known already
    var A = Object.keys(E.own || {}).filter(function (n) { return !coSame(n, now); }).sort(function (x, y) { return (coSame(x, E.tpl.i.con) ? 1 : 0) - (coSame(y, E.tpl.i.con) ? 1 : 0); })[0]; if (!A) return;
    try { var cx = await coDirect(E, A); if (!cx) return; E.swTry = (E.swTry || 0) + 1; var R = await ask(E, "i", [E.own[A]], { direct: 1, cx: cx, strict: 0 }); if (!(R && R.rows.length)) { await sleep(420); R = await ask(E, "i", [E.own[A]], { direct: 1, cx: cx, strict: 0 }); if (R && R.rows.length) lagged(E, "prove"); } if (R && R.rows.length && (!(E.raw || {})[A] || E.raw[A][0] !== E.own[A] || (R.one && R.one[1] === E.raw[A][1])) && !coSame((coLabel(E.cos) || {}).name, A)) { E.swOk = 1; } else E.swBad = (E.swBad || 0) + 1; } catch (e) { if (e === "stop") throw e; E.log("prove: " + String(e && e.message || e).slice(0, 80)); }
  }
  // vWork can give a new login token with every change of company. The page itself doesn't know the one that came with a direct change, so its own questions are sent with the newest (→ imsHook)
  function tokMap(E, old, nw) {
    var M = W.__biTok = W.__biTok || {}; E.tkN = E.tkN || {}; if (!E.apiCo0) E.tkP = {}; Object.keys(nw).forEach(function (k) { var l = k.toLowerCase(), n = Object.keys(old).filter(function (x) { return x.toLowerCase() === l; })[0], a = n ? String(old[n]) : "", b = String(nw[k]); if (b.length < 12) return; Object.keys(E.tkN).forEach(function (o) { if (E.tkN[o] === l) M[o] = b; }); if (a.length > 11 && a !== b) { M[a] = b; E.tkN[a] = l; if (!E.tkP[k]) E.tkP[k] = a; } delete M[b]; }); E.apiCo0 = 1;
  }
  async function deadTok(E) {   // did the change end the old token? Then the new one also has to be written where the page keeps its login, or the next visit asks for the password
    if (E.tk1 != null) return !!E.tk1; var tp = E.tpl.i; if (!tp || !E.tkP || !Object.keys(E.tkP).length) return false; try { await askDirect(tp, [E.imeis[0]], { h: clone(E.tkP), b: [], q: [], once: 1 }); E.tk1 = 0; } catch (e) { E.tk1 = e === "login" ? 1 : 0; } return !!E.tk1;
  }
  function putTok(E) {
    var n = 0, M = W.__biTok || {}, L = Object.keys(E.tkN || {}).filter(function (a) { return M[a] && a.length > 11; }); L.forEach(function (a) { var b = M[a];
      [W.localStorage, W.sessionStorage].forEach(function (X) { try { for (var i = X.length - 1; i >= 0; i--) { var q = X.key(i), v = X.getItem(q); if (q !== "__biims" && v && v.indexOf(a) >= 0) { X.setItem(q, v.split(a).join(b)); n++; } } } catch (e) { } });
      try { D0.cookie.split(/;\s*/).forEach(function (c) { var i = c.indexOf("="), v = dec(c.slice(i + 1)); if (i > 0 && v.indexOf(a) >= 0) { D0.cookie = c.slice(0, i) + "=" + encodeURIComponent(v.split(a).join(b)) + ";path=/"; n++; } }); } catch (e) { } }); return n;
  }
  async function coSync(E) {   // screen and server show the same company again
    if (!E.apiCo) return; var lab = (coLabel(E.cos) || {}).name; if (lab && !coSame(lab, E.apiCo)) { try { await coDirect(E, lab); } catch (e) { } } if (await deadTok(E)) putTok(E); E.apiCo = ""; E.apiCo0 = 0;
  }
  async function coBack(E) {   // the company chosen before is chosen again
    if (!E.co0) return; try {
      var lab = (coLabel(E.cos) || {}).name || "", now = E.apiCo || lab; if (coSame(now, E.co0) && (!lab || coSame(lab, E.co0))) return;
      if (E.sw && E.sw.u && E.swOk && !E.sw.hch.length && (E.job.app || coSame(lab, E.co0))) { E.step(96, "Putting " + E.co0 + " back…"); await coDirect(E, E.co0); E.apiCo = ""; return; }   // in the app this window closes right after: the quick way is enough
      await coSync(E); if (lab && !coSame(lab, E.co0)) { E.step(96, "Putting " + E.co0 + " back…"); await coScreen(E, E.co0, 1); await sleep(250); }
    } catch (e) { E.log("back: " + (e && e.message || e)); }
    var l2 = (coLabel(E.cos) || {}).name; if (l2 && !coSame(l2, E.co0)) E.stay = l2;   // said in the result
  }
  function imsRun(job) {
    try {
      if (job.op === "imp") return out({ s: "run", on: onRep(job.rep) ? 1 : 0 }); if (job.op === "imw") return imwRun(job);
      var D1 = W.__biImsDone; if (D1 && D1.id === job.id) return out(D1); W.__biImsOn = 1; imsHooks();
      var E = W.__biImsE; if (!E || E.id !== job.id) {
        var S = imsLoad(); E = { id: job.id, job: job, imeis: (job.imeis || []).map(codeX).filter(function (x, i, a) { return isCode(x) && a.indexOf(x) === i; }).slice(0, 3000), F: {}, I: {}, V: {}, L: {}, HF: [], HI: [], HV: [], HL: [], co: {}, cand: {}, alt: {}, co0: "", cos: (job.cos || []).slice(), tpl: Object.assign({}, job.tpl || {}), sw: (job.tpl || {}).sw || null, left: {}, logs: [], born: Date.now(), tried: {}, ms: {}, nomap: {}, bad: {}, soft: {}, drop: {}, rk: {}, gn: {}, G: {}, ord: {}, redoN: 0, restarts: 0 }; delete E.tpl.sw;
        if (S && S.id === job.id) { Object.keys(S).forEach(function (k) { if (S[k] != null) E[k] = S[k]; }); E.restarts++; } else if (E.sw && (E.sw.lag || E.sw.pipe) && !(Date.now() - (E.sw.slow || 0) < 432e5)) { E.sw = clone(E.sw); E.sw.lag = E.sw.pipe = 0; } if (E.sw && E.sw.proved) E.swOk = 1;
        E.log = function (m) { E.logs = E.logs.concat(String(m)).slice(-16); }; E.say = function (m) { E.last = { s: "run", pct: E.pct || 5, msg: m }; }; E.step = function (p, m) { E.pct = p; E.say(m); }; W.__biImsE = E; E.step(4, "Opening vWork…"); imsSave(E);
      }
      var tr = job.op === "imt"; if (job.tapOk) E.tapOk = 1; if (job.stop) E.stop = 1; if (!tr && !E.imeis.length) return out(imsFin(E, "err", "No IMEIs or serial numbers were given"));
      var lg = loginPage(job); if (lg) { if (E.stop) return out(imsFin(E, "stopped", "Stopped")); E.login = 1; return out(lg); } E.login = 0; if (E.grab && !E.fin && (!E.grabbed || job.app)) { E.grabbed = 1; return out({ s: "grab", url: E.grab.url, fname: E.grab.name, msg: "Downloading the Excel file…" }); }
      if (!E.on) { E.on = 1; if (!E.t1) { E.t1 = Date.now(); imsSave(E); } if (E.restarts > 25) return out(imsFin(E, "err", "vWork reloads again and again")); (tr ? imtMain(E) : imsMain(E)).then(function () { imsFin(E, "done", ""); }, function (e) { if (e === "stop") return imsFin(E, "stopped", "Stopped"); if (e && e.file) return imsFin(E, "done", "✓ The Excel file is there", 1); var m = e && e.noco ? "“" + e.noco + "” is not in vWork's company list" : String(e && e.message || e || "Something went wrong").slice(0, 200); E.stop = 0; coBack(E).then(function () { imsFin(E, "err", m); }, function () { imsFin(E, "err", m); }); }); }
      return out(W.__biImsDone && W.__biImsDone.id === E.id ? W.__biImsDone : E.tap ? Object.assign({}, E.last, { tap: E.tap }) : E.last);
    } catch (e) { return out({ s: "run", pct: 4, msg: "…" + String(e && e.message || e).slice(0, 90) }); }
  }
  function askedX(E, all) {   // the numbers whose company was really asked
    if (all) return E.imeis; var h = {}, ln = {}; E.imeis.forEach(function (x) { ln[x.length] = 1; }); ln = Object.keys(ln).map(Number); Object.keys(E.tried).forEach(function (k) { ln.forEach(function (n) { if (k.length > n + 2) h[k.slice(-n)] = 1; }); }); return E.imeis.filter(function (x) { return E.I[x] || h[x]; });
  }
  function imsFin(E, s, msg, file) {
    if (E.fin) return E.fin; var w = E.job.want || { f: 1, i: 1 }, nI = Object.keys(E.I).length, nV = Object.keys(E.V).length, nF = Object.keys(E.F).length, nG = Object.keys(E.gn || {}).length, only = w.i && !w.f && (E.job.only || [].concat(E.job.co || []).filter(Boolean).length), tp = {}, ctl = { i: {} }; ["f", "i", "v", "l"].forEach(function (k) { if (E.tpl[k] && !E.tpl[k].nr) { tp[k] = clone(E.tpl[k]); delete tp[k].no; } }); if (E.sw && (E.swBad || 0) < 3) { tp.sw = clone(E.sw); tp.sw.proved = E.swOk ? 1 : 0; }
    var good = function (B) { var L = Object.keys(B).filter(function (x) { return !E.alt[x]; }); return L.filter(function (x) { return !isSN(x); })[0] || L[0] || ""; }; ctl.f = good(E.F); ctl.v = good(E.V); if (w.l) { var il = ixH(E.HL, /^imei$/i); ctl.l = Object.keys(E.L).filter(function (x) { return IM15.test(x) && E.L[x].length < 40 && (il < 0 || E.L[x][0][il] === x); })[0] || ""; } Object.keys(E.own || {}).forEach(function (n) { if ((E.ownQ || {})[n] > 3) ctl.i[n] = E.own[n]; }); ctl.drop = Object.keys(E.drop).filter(function (n) { return !ctl.i[n]; });
    if (E.T && s === "done") { var tO = E.T.O.length; msg = !tO ? (E.T.total > 0 ? E.T.total + " transfer orders are in the list, but vWork's Excel file has no IMEIs for them" : "No transfer orders were found for these dates" + (E.T.st.length ? " with status " + E.T.st.join(", ") : "")) : "✓ " + tO + " transfer order" + (tO > 1 ? "s" : "") + " · " + E.imeis.length + " IMEI" + (E.imeis.length > 1 ? "s" : "") + " chosen" + (w.i ? " · " + nI + " found in the inventory" : w.v ? " · " + nV + " found in EMI validation detail" : "") + (w.l && !E.lerr ? " · " + (E.nL || 0) + " API calls" : "") + " · " + ((Date.now() - (E.t1 || E.born)) / 1000).toFixed(1) + " s"; }
    else if (s === "done" && !file) msg = "✓ " + (w.i ? (nI - nG) + " of " + nW(E.imeis) + " found in the inventory" + (nG ? ", " + nG + " more only as returned to factory" : "") : w.v ? nV + " of " + nW(E.imeis) + " found in EMI validation detail" : w.f ? nF + " of " + nW(E.imeis) + " found in the factory report" : "") + (w.l && !E.lerr ? (w.i || w.v || w.f ? " · " : "") + (E.nL || 0) + " API call" + (E.nL === 1 ? "" : "s") + " of " + Object.keys(E.L).length + " IMEI" + (Object.keys(E.L).length === 1 ? "" : "s") + " in the EMI log" : "") + " · " + ((Date.now() - (E.t1 || E.born)) / 1000).toFixed(1) + " s";
    E.fin = { s: s, mode: "evd", op: "ims", id: E.id, msg: msg, n: E.imeis.length, res: { HF: E.HF, HI: E.HI, HV: E.HV, HL: E.HL, F: E.F, I: E.I, V: E.V, L: E.Lz ? {} : E.L, Lz: E.Lz || "", Lm: E.Lm || {}, lerr: E.lerr || "", co: E.co, nomap: E.nomap || {}, alt: E.alt, soft: E.soft, left: E.left, cos: coList(E), asked: askedX(E, only && s === "done" && !E.werr && !Object.keys(E.unr || {}).some(function (c) { return !/not in/.test(E.unr[c]); })), G: E.G || {}, cod: E.dnc || [], unr: E.unr || {}, stay: E.stay || "", co0: E.co0 || "" }, tpl: tp, ctl: ctl, ms: Object.assign({ all: Date.now() - (E.t1 || E.born) }, E.ms), log: E.logs };
    if (E.job.op === "imt") { E.fin.op = "imt"; if (E.T) { E.fin.T = E.T; E.fin.picks = E.imeis; if (E.serr) E.fin.serr = E.serr; } if (file) { E.fin.file = true; if (E.raw) E.fin.b64 = E.raw; } }
    W.__biImsDone = E.fin; try { sessionStorage.removeItem("__biims"); sessionStorage.removeItem("__biimt"); } catch (e) { } return E.fin;
  }
