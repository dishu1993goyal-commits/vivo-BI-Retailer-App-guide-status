/* ✨ vWork AI — the floating AI panel on vWork pages (vivo BI).
   It READS what the person can see (tables, filters, totals, page title) and can turn the report's pages (the ‹ › page buttons,
   or scrolling a long list) to read every row. It never types passwords and never presses buttons that save, submit, approve or
   change anything in vWork. Questions go to the BI server's AI; formula templates are worked out exactly on the server.
   Runs in two places:
   • BI Admin app: evaluated about every 1.5 s as window.__biAiRun(job), job = { id, mode: "ai", tok, api, fill? } — returns JSON status.
   • Chrome / Edge with the vivo BI helper: a content script; the panel token comes from chrome.storage (BI → ✨ vWork AI → Connect).
   In report windows from other vivo sites (iframes) it answers the top page's "send me your tables / read all pages" messages. */
(function () {
  var W = window, D = document;
  if (W.__biAiLoaded) return; W.__biAiLoaded = 1;
  var TOP = W.top === W, EXT = typeof chrome !== "undefined" && !!(chrome.storage && chrome.storage.local);
  var RELAY = !EXT && W.__biaiRelay && typeof W.__biaiRelay === "object" ? W.__biaiRelay : null;   // helper 2.6+: this is the newest panel, loaded live from the BI site into the page
  var PV = "2026.12.24", XS = EXT || !!RELAY;
  var XN = 0, XCB = {};
  function xmsg(m, cb) {   // a message to the helper (download a file, autopilot): straight in the extension, via the helper's page bridge when live
    if (EXT) { try { chrome.runtime.sendMessage(m, function (r) { cb && cb(r); }); } catch (e) { cb && cb(null); } return; }
    if (!RELAY) return cb && cb(null);
    var id = "x" + (++XN) + Date.now(); XCB[id] = cb || function () { }; W.postMessage({ biaiX: id, m: m }, "*");
    setTimeout(function () { if (XCB[id]) { var f = XCB[id]; delete XCB[id]; f(null); } }, 90000);
  }
  if (RELAY) W.addEventListener("message", function (e) { var d = e.data; if (e.source !== W || !d) return; if (d.biaiXr && XCB[d.biaiXr]) { var f = XCB[d.biaiXr]; delete XCB[d.biaiXr]; f(d.r); } if (d.biaiRelayCfg) { var c = d.biaiRelayCfg; RELAY.off = !!c.off; if (c.tok !== RELAY.tok) { RELAY.tok = c.tok || ""; CFG.tok = RELAY.tok; HIST = []; if (R) q(".ms").innerHTML = ""; ping(); } } });
  var DEF_API = "https://vivo-business-innovation-dashboard-22.netlify.app/api/auth";
  var MAXPAGES = 300, MAXROWS = 100000;
  var DEEPMAX = 1000000, KEEP = 25000;   // 🤖 deep reads (Regression Robot): up to 10 lakh rows are checked in the browser, 25,000 are kept as the sample
  function h32(s) { var h = 0x811c9dc5; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0; } return h; }
  function h52(s) { var a = 0x811c9dc5, b = 0x9747b28c; for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619) >>> 0; b = Math.imul(b ^ c, 2246822519) >>> 0; b = (b << 13 | b >>> 19) >>> 0; } return a * 1048576 + (b & 1048575); }   // 52-bit: no false matches in 10 lakh values
  var ERRV = /^(#n\/a|#value!?|#ref!?|#div\/0!?|#name\?|null|undefined|nan|infinity|-infinity|error|exception|\[object object\]|n\/a error)$/i;
  function patOf(x) {
    if (!x) return "";
    if (/^\d{4}-\d{2}-\d{2}([ t]\d{2}:\d{2}(:\d{2})?)?$/i.test(x)) return x.length > 10 ? "yyyy-mm-dd hh:mm" : "yyyy-mm-dd";
    if (/^\d{1,2}[-/.]\d{1,2}[-/.]\d{4}( \d{1,2}:\d{2}(:\d{2})?)?$/.test(x)) return x.length > 10 ? "dd-mm-yyyy hh:mm" : "dd-mm-yyyy";
    if (/^\d{1,2}[- ][a-z]{3}[- ]\d{2,4}/i.test(x)) return "dd-Mon-yy";
    if (/^\d{15}$/.test(x)) return "15 digits"; if (/^\d{10}$/.test(x)) return "10 digits";
    if (/^-?\d+$/.test(x)) return "whole number"; if (/^-?\d+\.\d+$/.test(x)) return "decimal (" + x.split(".")[1].length + ")";
    if (/^-?[\d,]+(\.\d+)?$/.test(x)) return "number with commas"; if (/^-?\d+(\.\d+)?%$/.test(x)) return "percent";
    return "text";
  }
  // the same column profile the server's Regression Robot makes (rgx-core.mjs), built row by row so 10 lakh rows never sit in memory
  function profiler(head) {
    var n = 0, C = head.map(function (h) { return { h: h, fill: 0, err: 0, sum: 0, nums: 0, pat: {}, key: /(^|\s|_)(imei|serial|sn|order|no|id|code|number|invoice|txn|transaction)(\s|$|_|\.)/i.test(h), set: null, dup: 0 }; });
    var nk = 0; C.forEach(function (c) { if (c.key && ++nk > 4) c.key = false; });   // memory: at most 4 key columns are checked for repeats
    return {
      add: function (r) {
        n++;
        for (var i = 0; i < C.length; i++) {
          var c = C[i], x = r[i] == null ? "" : String(r[i]).trim(); if (!x) continue;
          c.fill++; var x0 = x.charCodeAt(0); if ((x0 > 64 || x0 === 35 || x0 === 45) && ERRV.test(x)) c.err++;
          var k = +x; if (k !== k) k = Number(x.replace(/[,₹\s%]/g, "")); if (isFinite(k)) { c.sum += k; c.nums++; }
          if (n <= 20000 || n % 8 === 0) { var p = patOf(x); c.pat[p] = (c.pat[p] || 0) + 1; c.pn = (c.pn || 0) + 1; }
          if (c.key) { if (!c.set) c.set = new Set(); if (c.set.size < 1200000) { var hh = h52(x); if (c.set.has(hh)) c.dup++; else c.set.add(hh); } }
        }
      },
      out: function () {
        return { n: n, cols: C.map(function (c) { var top = Object.keys(c.pat).map(function (k) { return [k, c.pat[k]]; }).sort(function (a, b) { return b[1] - a[1]; })[0];
          return { h: c.h, fill: n ? c.fill / n : 0, err: c.err, sum: Math.round(c.sum * 100) / 100, num: !!(n && c.nums > c.fill * 0.8 && c.fill > n * 0.5 && !/(^|\s|_)(id|no|code|mobile|imei|phone|pin|year|month)(\s|$|_)/i.test(c.h)), pat: top && c.fill ? top[0] : "", patShare: top && c.pn ? Math.round(top[1] / c.pn * 1000) / 1000 : 0, uniq: !!(c.key && c.fill > 20 && c.dup === 0), dup: c.dup }; }) };
      }
    };
  }

  // ================================================================ 📡 exact data: copies of the report data vWork itself loads (see net_hook.src.js)
  var NETHOOK = "/* \u2728 vWork AI \u00b7 data capture (runs in the vWork page itself).\n   When vWork loads report data after Query, this keeps a copy of that answer (the list of rows and the request that asked for it),\n   so the AI panel can read the exact numbers \u2014 and ask the same query again page by page to read every row.\n   It only watches answers vWork already receives; it never changes, sends or saves anything. */\n(function () {\n  if (window.__biaiNet) return;\n  var N = window.__biaiNet = { v: 1 };\n  function plain(o) { return o && typeof o === \"object\" && !Array.isArray(o); }\n  function findList(j) {   // the biggest array of row objects, with its path and the total count near it\n    var best = null;\n    (function walk(o, path, depth, parent) {\n      if (depth > 5 || o == null) return;\n      if (Array.isArray(o)) {\n        if (o.length && plain(o[0])) { var ks = Object.keys(o[0]).filter(function (k) { var v = o[0][k]; return v == null || typeof v !== \"object\"; }); if (ks.length >= 2 && (!best || o.length > best.n)) best = { n: o.length, path: path.slice(), parent: parent }; }\n        return;\n      }\n      if (typeof o !== \"object\") return;\n      Object.keys(o).slice(0, 60).forEach(function (k) { walk(o[k], path.concat(k), depth + 1, o); });\n    })(j, [], 0, null);\n    if (!best) return null;\n    var total = null, P = best.parent || {};\n    [\"total\", \"totalCount\", \"totalNum\", \"totalSize\", \"totalElements\", \"totalRecord\", \"totalRecords\", \"records\", \"count\", \"recordsTotal\"].some(function (k) { if (typeof P[k] === \"number\" || /^\\d+$/.test(String(P[k] || \"\"))) { total = +P[k]; return true; } return false; });\n    if (total == null) (function walk2(o, d) { if (total != null || d > 3 || !o || typeof o !== \"object\") return; Object.keys(o).forEach(function (k) { if (total == null && /^total(count|num|size|elements|record)?s?$/i.test(k) && /^\\d+$/.test(String(o[k]))) total = +o[k]; else if (typeof o[k] === \"object\") walk2(o[k], d + 1); }); })(j, 0);\n    return { path: best.path, n: best.n, total: total };\n  }\n  function keep(url, method, headers, body, text) {\n    if (!text || text.length < 20 || text.length > 30e6 || !/^[\\s\\[{]/.test(text)) return;\n    var j; try { j = JSON.parse(text); } catch (e) { return; }\n    try { var fu = text.match(/\"(https?:[^\"]+?\\.(?:xlsx|xls|csv)(?:\\?[^\"]*)?)\"/i); if (fu) { log(\"export link in answer: \" + fu[1].slice(0, 80)); post({ biaiNetFileUrl: fu[1].replace(/\\\\\\//g, \"/\"), name: nameOf(\"\", fu[1]) }); } } catch (e) { }\n    var L = findList(j); if (!L) return;\n    var rows = L.path.reduce(function (o, k) { return o && o[k]; }, j) || [];\n    var nums = []; (function wn(o, d) { if (!o || typeof o !== \"object\" || d > 4 || nums.length > 60) return; if (Array.isArray(o)) return; Object.keys(o).forEach(function (k) { var v = o[k]; if (typeof v === \"number\" || /^\\d{1,9}$/.test(String(v))) nums.push(+v); else if (v && typeof v === \"object\") wn(v, d + 1); }); })(j, 0);\n    var rec = { at: Date.now(), url: String(url), method: String(method || \"GET\").toUpperCase(), headers: headers || {}, body: typeof body === \"string\" ? body : body == null ? \"\" : null, path: L.path, n: L.n, total: L.total, nums: nums, keys: Object.keys(rows[0] || {}).slice(0, 12), rows: rows.slice(0, 5000), origin: location.origin, href: location.href };\n    if (rec.body === null) return;   // FormData / files \u2014 not a report query\n    log(\"data \" + rec.method + \" \" + String(url).split(\"?\")[0].split(\"/\").slice(-2).join(\"/\") + \" \u00b7 \" + rec.n + \" rows\" + (rec.total != null ? \" \u00b7 total \" + rec.total : \"\"));\n    try { window.postMessage({ biaiNetCap: rec }, \"*\"); } catch (e) { }\n    try { if (window.top !== window) window.top.postMessage({ biaiNetCap: rec }, \"*\"); } catch (e) { }\n  }\n  function log(m) { try { var x = { biaiNetLog: new Date().toTimeString().slice(0, 8) + \" \" + m }; window.postMessage(x, \"*\"); if (window.top !== window) window.top.postMessage(x, \"*\"); } catch (e) { } }\n  // \ud83d\udce5 vWork's Export: keep a copy of the downloaded Excel / CSV so the AI can read it without opening it\n  var FILE_RX = /\\.(xlsx|xlsm|xls|csv)(\\?|$)/i, MIME_RX = /spreadsheetml|ms-excel|text\\/csv|octet-stream|application\\/zip/i;\n  function b64(buf) { var u8 = new Uint8Array(buf), s2 = \"\", CH = 0x8000; for (var i = 0; i < u8.length; i += CH) s2 += String.fromCharCode.apply(null, u8.subarray(i, i + CH)); return btoa(s2); }\n  function sendFile(name, mime, buf) {\n    log(\"file \" + name + \" \u00b7 \" + (buf ? buf.byteLength : 0) + \" bytes \u00b7 \" + mime);\n    if (!buf || buf.byteLength < 100 || buf.byteLength > 12e6) return;\n    var u8 = new Uint8Array(buf, 0, 4), zip = u8[0] === 0x50 && u8[1] === 0x4b, ole = u8[0] === 0xd0 && u8[1] === 0xcf;\n    if (!zip && !ole && !/csv/i.test(mime + name)) return;\n    if (!/\\.(xlsx|xls|csv)$/i.test(name)) name = (name || \"vWork_export\").replace(/\\.[a-z0-9]+$/i, \"\") + (zip ? \".xlsx\" : ole ? \".xls\" : \".csv\");\n    var f = { name: name, mime: mime || \"\", b64: b64(buf), at: Date.now() };\n    try { window.postMessage({ biaiNetFile: f }, \"*\"); } catch (e) { } try { if (window.top !== window) window.top.postMessage({ biaiNetFile: f }, \"*\"); } catch (e) { }\n  }\n  function nameOf(cd, url) { var m = String(cd || \"\").match(/filename\\*?=(?:UTF-8'')?\"?([^\";]+)/i); if (m) { try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; } } var u = String(url || \"\").split(\"?\")[0].split(\"/\").pop(); return u || \"vWork_export\"; }\n  var BLOBS = {};\n  try { var CO = URL.createObjectURL; URL.createObjectURL = function (o) { var u = CO.apply(this, arguments); try { if (o && o.size && o.size < 12e6 && (MIME_RX.test(o.type || \"\") || !o.type)) BLOBS[u] = o; } catch (e) { } return u; }; } catch (e) { }\n  // with the \u2728 panel open the export stays here (the AI reads it and offers \"\u2b07 Save to phone\") instead of leaving vWork\n  function panelOn() { try { if (document.documentElement.getAttribute(\"data-biai-panel\")) return true; } catch (e) { } try { return !!window.top.document.documentElement.getAttribute(\"data-biai-panel\"); } catch (e) { return false; } }\n  function post(m) { try { window.postMessage(m, \"*\"); } catch (e) { } try { if (window.top !== window) window.top.postMessage(m, \"*\"); } catch (e) { } }\n  function fromAnchor(a) {   // \u2192 true when the download was kept here\n    if (a && a.hasAttribute && a.hasAttribute(\"data-biai-own\")) return false;   // the AI panel's own Excel / Word / PDF\n    try {\n      var href = a.href || \"\", dl = a.getAttribute(\"download\"), hold = panelOn(); if (dl != null || /^blob:/.test(href)) log(\"download link \" + href.slice(0, 60) + (BLOBS[href] ? \" (file kept)\" : \"\"));\n      if (BLOBS[href]) { var bl = BLOBS[href]; bl.arrayBuffer().then(function (buf) { sendFile(dl || \"vWork_export\", bl.type, buf); }); return hold; }\n      if (/^https?:/.test(href) && (dl != null || FILE_RX.test(href) || /export|download/i.test(href))) { post({ biaiNetFileUrl: href, name: dl || nameOf(\"\", href), held: hold }); return hold; }\n    } catch (e) { }\n    return false;\n  }\n  try { var AC = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (fromAnchor(this)) return; return AC.apply(this, arguments); }; } catch (e) { }\n  document.addEventListener(\"click\", function (e) { var a = e.target && e.target.closest && e.target.closest(\"a[href]\"); if (a && fromAnchor(a)) { e.preventDefault(); e.stopPropagation(); } }, true);\n  try { var WO = window.open; window.open = function (u) { try { log(\"window.open \" + String(u).slice(0, 80)); if (u && (FILE_RX.test(u) || /export|download/i.test(u))) { var hold = panelOn(); post({ biaiNetFileUrl: new URL(u, location.href).href, name: nameOf(\"\", u), held: hold }); if (hold) return null; } } catch (e) { } return WO.apply(this, arguments); }; } catch (e) { }\n  var XO = XMLHttpRequest.prototype.open, XS = XMLHttpRequest.prototype.send, XH = XMLHttpRequest.prototype.setRequestHeader;\n  XMLHttpRequest.prototype.open = function (m, u) { this.__bi = { m: m, u: u, h: {} }; return XO.apply(this, arguments); };\n  XMLHttpRequest.prototype.setRequestHeader = function (k, v) { try { if (this.__bi) this.__bi.h[k] = v; } catch (e) { } return XH.apply(this, arguments); };\n  XMLHttpRequest.prototype.send = function (b) {\n    var x = this, i = x.__bi;\n    if (i && !i.mine) x.addEventListener(\"load\", function () { try {\n      if (x.status !== 200) return;\n      var ct = x.getResponseHeader(\"content-type\") || \"\", cd = x.getResponseHeader(\"content-disposition\") || \"\";\n      if (x.responseType === \"blob\" || x.responseType === \"arraybuffer\") { if (MIME_RX.test(ct) || /attachment|\\.xls|\\.csv/i.test(cd)) { var nm = nameOf(cd, x.responseURL || i.u); if (x.responseType === \"blob\") x.response.arrayBuffer().then(function (buf) { sendFile(nm, ct, buf); }); else sendFile(nm, ct, x.response); } return; }\n      if (!x.responseType || x.responseType === \"text\" || x.responseType === \"json\") keep(x.responseURL || i.u, i.m, i.h, b, x.responseType === \"json\" ? JSON.stringify(x.response) : x.responseText);\n    } catch (e) { } });\n    return XS.apply(this, arguments);\n  };\n  if (window.fetch) {\n    var F = window.fetch;\n    window.fetch = function (input, init) {\n      var p = F.apply(this, arguments);\n      try {\n        if (init && init.__biai) return p;\n        var url = typeof input === \"string\" ? input : input && input.url, m = (init && init.method) || (input && input.method) || \"GET\", h = {};\n        var hh = init && init.headers; if (hh) { if (hh.forEach) hh.forEach(function (v, k) { h[k] = v; }); else Object.keys(hh).forEach(function (k) { h[k] = hh[k]; }); }\n        var body = init && init.body;\n        p.then(function (r) { if (!r || !r.ok) return; var ct = r.headers.get(\"content-type\") || \"\", cd = r.headers.get(\"content-disposition\") || \"\";\n          if (/spreadsheetml|ms-excel|octet-stream|application\\/zip/i.test(ct) || /attachment/i.test(cd)) return r.clone().arrayBuffer().then(function (buf) { sendFile(nameOf(cd, r.url || url), ct, buf); }).catch(function () { });\n          r.clone().text().then(function (t) { keep(r.url || url, m, h, body, t); }).catch(function () { }); }).catch(function () { });\n      } catch (e) { }\n      return p;\n    };\n  }\n})();\n";
  function hookWin(w) { try { if (!w || w.__biaiNet) return; var d = w.document, sc = d.createElement("script"); sc.textContent = NETHOOK; (d.head || d.documentElement).appendChild(sc); sc.remove(); if (!w.__biaiNet) w.eval(NETHOOK); } catch (e) { } }
  if (!EXT && NETHOOK) hookWin(W);   // BI app: this script already runs inside the vWork page
  var CAPS = [];
  W.addEventListener("message", function (e) { var d = e.data; if (!d || !d.biaiNetCap) return; var r = d.biaiNetCap; if (!r || r.origin !== location.origin || !r.rows || /\/api\/(auth|mcp)|netlify\.app/.test(r.url)) return; if (CAPS.some(function (x) { return x.at === r.at && x.url === r.url; })) return; CAPS.unshift(r); CAPS.length = Math.min(CAPS.length, 25); FULL = null; });
  function domTotal() { var t = 0; try { sameDocs(D, 0).forEach(function (d) { t = t || totalNum(d); }); } catch (e) { } return t; }
  var NETLOG = [];
  W.addEventListener("message", function (e) { var d = e.data; if (d && d.biaiNetLog) { NETLOG.push(String(d.biaiNetLog).slice(0, 160)); if (NETLOG.length > 25) NETLOG.shift(); } });
  function bestCap() {
    var L = CAPS.filter(function (r) { return Date.now() - r.at < 20 * 60e3 && r.n; }); if (!L.length) return null;
    var tot = domTotal(), m = tot && L.filter(function (r) { return r.total === tot || (r.nums || []).indexOf(tot) >= 0; }).sort(function (a, b) { return b.at - a.at; })[0];
    if (m) { m.total = tot; return m; }
    if (tot && L.every(function (r) { return r.n < tot && (r.total || 0) < tot; })) return null;   // vWork says N items but no copy of that report yet
    return L.filter(function (r) { return r.total && r.total >= r.n; }).sort(function (a, b) { return b.at - a.at; })[0] || L.sort(function (a, b) { return b.n - a.n || b.at - a.at; })[0];
  }
  function nv(v) { var x = String(v == null ? "" : v).replace(/\s+/g, " ").trim(), n = x.replace(/[,₹%\s]/g, ""); return /^-?\d+(\.\d+)?$/.test(n) ? String(+n) : x.toLowerCase(); }
  function prim(r0) { return Object.keys(r0 || {}).filter(function (k) { var v = r0[k]; return v == null || typeof v !== "object"; }).slice(0, 80); }
  function labelsFor(rec) {   // match JSON fields to the column titles on screen, using the first rows
    var R = rec.rows.slice(0, 8), keys = prim(R[0]), map = {}, order = [];
    var T = []; try { sameDocs(D, 0).forEach(function (d) { tableEls(d).forEach(function (t) { var o = readOne(t); if (o.rows.length) T.push(o); }); }); } catch (e) { }
    T.sort(function (a, b) { return b.rows.length - a.rows.length; });
    var t = T[0];
    if (t) t.head.forEach(function (h, i) {
      var best = null, bs = 0;
      keys.forEach(function (k) { if (map[k]) return; var sc = 0; for (var j = 0; j < Math.min(R.length, t.rows.length); j++) { var a = nv(R[j][k]), b = nv(t.rows[j][i]); if (a !== "" && (a === b || (ZH.on && a === nv(zhOrig(t.rows[j][i]))))) sc++; } if (sc > bs) { bs = sc; best = k; } });
      if (best && h) { map[best] = h; order.push(best); }
    });
    keys.forEach(function (k) { if (!map[k]) { map[k] = k; order.push(k); } });
    return { keys: order, head: order.map(function (k) { return map[k]; }) };
  }
  var NETWHY = "";   // how the last "read all" went — shown in the panel so problems can be reported
  var PG = /^(pageNum|pageNo|page|current|currentPage|pageIndex|pageNumber|curPage|pageCurrent|startPage|p)$/i, SZ = /^(pageSize|size|limit|rows|pageRows|perPage|page_size|length|pageCount|showCount|num)$/i, OFF = /^(offset|start|skip|from|startRow|begin)$/i;
  function numish(v) { return typeof v === "number" || /^\d+$/.test(String(v)); }
  function keysDeep(o) { var out = []; (function walk(x, path, d) { if (!x || typeof x !== "object" || d > 4) return; Object.keys(x).forEach(function (k) { var v = x[k]; if (numish(v)) out.push({ p: path.concat(k), k: k, v: +v }); else if (v && typeof v === "object" && !Array.isArray(v)) walk(v, path.concat(k), d + 1); }); })(o, [], 0); return out; }
  function pick(list, n) {   // page / size / offset fields: by name first, then by value (size = rows per page, page = 0 or 1)
    var pg = list.filter(function (x) { return PG.test(x.k); })[0] || list.filter(function (x) { return /page|current|num|no|index/i.test(x.k) && !/size|total|count/i.test(x.k) && (x.v === 1 || x.v === 0); })[0] || null;
    var sz = list.filter(function (x) { return SZ.test(x.k); })[0] || list.filter(function (x) { return /size|limit|rows|count|per/i.test(x.k) && x.v === n; })[0] || list.filter(function (x) { return x !== pg && x.v === n && [10, 15, 20, 30, 50, 100].indexOf(n) >= 0; })[0] || null;
    var of = !pg && list.filter(function (x) { return OFF.test(x.k); })[0] || null;
    return { pg: pg, sz: sz, of: of };
  }
  function setP(o, p, v) { var x = o; for (var i = 0; i < p.length - 1; i++) x = x[p[i]]; x[p[p.length - 1]] = typeof x[p[p.length - 1]] === "string" ? String(v) : v; }
  function getP(o, p) { return p.reduce(function (x, k) { return x == null ? x : x[k]; }, o); }
  function planOf(rec) {
    var n = rec.n, body = null; try { body = rec.body && /^\s*\{/.test(rec.body) ? JSON.parse(rec.body) : null; } catch (e) { }
    if (body) { var k = pick(keysDeep(body), n); if (k.pg || k.sz || k.of) return { kind: "json", body: body, k: k }; }
    if (rec.body && /=/.test(rec.body) && !/^\s*[\[{]/.test(rec.body)) { var f = new URLSearchParams(rec.body), L = []; f.forEach(function (v, kk) { if (numish(v)) L.push({ p: [kk], k: kk, v: +v }); }); var k2 = pick(L, n); if (k2.pg || k2.sz || k2.of) return { kind: "form", f: f, k: k2 }; }
    var u = new URL(rec.url, location.href), Lq = []; u.searchParams.forEach(function (v, kk) { if (numish(v)) Lq.push({ p: [kk], k: kk, v: +v }); }); var k3 = pick(Lq, n);
    if (k3.pg || k3.sz || k3.of) return { kind: "url", u: u, k: k3 };
    var seg = u.pathname.split("/"), si = -1; for (var i = seg.length - 2; i >= 0; i--) if (/^[01]$/.test(seg[i]) && +seg[i + 1] === n) { si = i; break; }   // …/list/1/10
    if (si >= 0) return { kind: "path", u: u, si: si, k: { pg: { v: +seg[si] }, sz: { v: n } } };
    return null;
  }
  function reqFor(rec, P, page, size) {
    var url = rec.url, body = rec.body, K = P.k, off = (page - (K.pg ? (K.pg.v === 0 ? 0 : 1) : 1)) * size;
    if (P.kind === "json") { var b = JSON.parse(JSON.stringify(P.body)); if (K.pg) setP(b, K.pg.p, page); if (K.sz) setP(b, K.sz.p, size); if (K.of) setP(b, K.of.p, off); body = JSON.stringify(b); }
    else if (P.kind === "form") { var f = new URLSearchParams(P.f.toString()); if (K.pg) f.set(K.pg.k, page); if (K.sz) f.set(K.sz.k, size); if (K.of) f.set(K.of.k, off); body = f.toString(); }
    else if (P.kind === "url") { var u = new URL(P.u.toString()); if (K.pg) u.searchParams.set(K.pg.k, page); if (K.sz) u.searchParams.set(K.sz.k, size); if (K.of) u.searchParams.set(K.of.k, off); url = u.toString(); }
    else { var u2 = new URL(P.u.toString()), sg = u2.pathname.split("/"); sg[P.si] = String(page); sg[P.si + 1] = String(size); u2.pathname = sg.join("/"); url = u2.toString(); }
    return { url: url, body: body };
  }
  function ask1(rec, q) {
    var h = {}, now = Date.now();
    Object.keys(rec.headers || {}).forEach(function (k) { if (/^(content-length|host|cookie)$/i.test(k)) return; var v = String(rec.headers[k]); if (/^\d{13}$/.test(v) && Math.abs(+v - now) < 864e5) v = String(now); else if (/^\d{10}$/.test(v) && Math.abs(+v * 1000 - now) < 864e5) v = String(Math.floor(now / 1000)); h[k] = v; });
    if (q.body && /^\s*\{/.test(q.body) && !Object.keys(h).some(function (k) { return /^content-type$/i.test(k); })) h["Content-Type"] = "application/json;charset=UTF-8";
    return new Promise(function (res, rej) {   // XMLHttpRequest, like vWork itself
      var x = new XMLHttpRequest(); x.open(rec.method, q.url, true); x.withCredentials = true; x.__bi = { mine: 1 };
      Object.keys(h).forEach(function (k) { try { x.setRequestHeader(k, h[k]); } catch (e) { } });
      x.timeout = q.huge ? 60000 : q.big ? 120000 : 45000; x.onerror = function () { rej(new Error("network")); }; x.ontimeout = function () { rej(new Error("timeout")); };
      x.onload = function () { if (x.status !== 200) return rej(new Error("HTTP " + x.status)); var j; try { j = JSON.parse(x.responseText); } catch (e) { return rej(new Error("not JSON")); } var L = getP(j, rec.path); if (!Array.isArray(L)) return rej(new Error("no rows in answer" + (j && (j.msg || j.message) ? ": " + String(j.msg || j.message).slice(0, 80) : ""))); res(L); };
      x.send(rec.method === "GET" || rec.method === "HEAD" ? null : (q.body || ""));
    });
  }
  // 📡 every row, straight from vWork's own data: the same query, page by page (what the › button does).
  // Fast: asks for the biggest pages vWork accepts (5,000 → 2,000 → 1,000), 6 at a time (fewer when vWork struggles), and asks again for
  // any page that failed (twice), so no rows go missing. deep = 🤖 Regression Robot: up to 10 lakh rows, checked as they arrive.
  function netAll(say, wantAll, deep) {
    var rec = bestCap(); if (!rec) { NETWHY = "no vWork data seen yet"; return Promise.resolve(null); }
    var lab = labelsFor(rec), total = Math.max(rec.total || 0, domTotal() || 0), rows = [], seen = new Set(), name = "", LIM = deep ? DEEPMAX : MAXROWS, keep = deep ? KEEP : MAXROWS, got = 0, prof = deep ? profiler(lab.head) : null, t0 = Date.now();
    try { var m = readMeta(D); name = (m.crumbs || "").split(/\s*[›>\/]\s*/).pop() || D.title; } catch (e) { name = D.title; }
    // a page vWork sends twice (it ignored the page number) is counted once; rows inside a page are all kept
    var KS = lab.keys, NK = KS.length;
    var add = function (L) { if (!L || !L.length) return 0; var fp = h52(JSON.stringify(L[0]) + "\u0001" + JSON.stringify(L[L.length - 1]) + "\u0001" + L.length); if (seen.has(fp)) return 0; seen.add(fp);
      for (var q = 0; q < L.length; q++) { var o = L[q], row = new Array(NK); for (var c = 0; c < NK; c++) { var v = o[KS[c]]; row[c] = v == null ? "" : String(v); } got++; if (prof) prof.add(row); if (rows.length < keep) rows.push(row); } return L.length; };
    var out = function (how, cut) { return { name: name, head: lab.head, rows: rows.slice(0, keep), all: true, how: how, total: total, cut: !!cut || got > keep, exact: 1, read: got, profile: prof ? prof.out() : null, secs: Math.round((Date.now() - t0) / 1000) }; };
    add(rec.rows);
    if (!wantAll || (total && got >= total)) { NETWHY = "📡 vWork data"; return Promise.resolve(out("api")); }
    var P = planOf(rec); if (!P) { NETWHY = "page field not found in vWork's request"; return Promise.resolve(out("api-page1")); }
    var first = { rows: rows.slice(), got: got }, want = Math.min(total || LIM, LIM), base = P.k.pg ? (P.k.pg.v === 0 ? 0 : 1) : 1;
    // 1) the biggest page vWork accepts
    // the biggest page vWork accepts: 20,000 / 10,000 are tried once (fast fail), 5,000 / 2,000 / 1,000 twice
    var SIZES = [20000, 10000, 5000, 2000, 1000].filter(function (z, i) { return z <= Math.max(1000, want) || (i < 4 && SIZES0(want) === z); });
    function SIZES0(w) { return w > 10000 ? 20000 : w > 5000 ? 10000 : w > 2000 ? 5000 : w > 1000 ? 2000 : 1000; }
    if (!SIZES.length) SIZES = [1000];
    var probe = function (si, again) {
      if (si >= SIZES.length) return Promise.reject(new Error("no page size accepted"));
      var z = SIZES[si], q = reqFor(rec, P, base, z); q.big = z > 1000; q.huge = z >= 10000;
      return ask1(rec, q).then(function (L0) { return { L0: L0, asked: z }; }, function (e) { return !again && z <= 5000 ? probe(si, true) : si + 1 < SIZES.length ? probe(si + 1) : Promise.reject(e); });
    };
    return probe(0).then(function (pr) {
      var L0 = pr.L0; rows = []; seen = new Set(); got = 0; prof = deep ? profiler(lab.head) : null; add(L0);
      var size = Math.max(1, L0.length);
      if (!P.k.pg && !P.k.of) { NETWHY = "📡 vWork data (one request)"; return out("api"); }
      var pages = Math.ceil(want / size), next = base + 1, lastPage = base + pages - 1, inFlight = 0, done = false, fails = 0, PMAX = size >= 10000 ? 6 : 10, par = PMAX, retry = [], tries = {}, endAt = Infinity, zeros = 0;
      if (got >= want || L0.length === 0) { NETWHY = "📡 vWork data"; return out("api"); }
      return new Promise(function (res) {
        var fin = function (cut) { if (done) return; done = true; NETWHY = "📡 vWork data · " + got.toLocaleString("en-IN") + (total ? " of " + total.toLocaleString("en-IN") : "") + " rows in " + Math.round((Date.now() - t0) / 1000) + " s · " + size + " a page" + (fails ? " · " + fails + " pages failed" : ""); res(out("api", cut)); };
        var pump = function () {
          if (done) return;
          if (got >= want || (next > Math.min(lastPage, endAt) && !retry.length && !inFlight)) return fin(got >= LIM);
          while (inFlight < par && (retry.length || next <= Math.min(lastPage, endAt))) (function (pgn) {
            inFlight++;
            var q = reqFor(rec, P, pgn, size); q.big = size > 1000;
            ask1(rec, q).then(function (L) {
              inFlight--; var nw = add(L); if (par < PMAX) par++; if (L.length < size) endAt = Math.min(endAt, pgn); if (L.length && !nw) { if (++zeros >= 3) { NETWHY = "vWork sent the same page again (it ignores the page number)"; return fin(false); } } else zeros = 0;   // a short page is the last one
              var el = (Date.now() - t0) / 1000, rate = got / Math.max(1, el), left = Math.max(0, want - got);
              if (Date.now() - (W.__biSayAt || 0) > 400) { W.__biSayAt = Date.now(); say("📡 Reading vWork data… " + got.toLocaleString("en-IN") + (total ? " of " + Math.min(total, LIM).toLocaleString("en-IN") : "") + " rows" + (left && rate > 0 ? " · about " + Math.max(1, Math.round(left / rate / 60)) + " min left" : "")); }
              pump();
            }, function () {
              inFlight--; par = Math.max(2, par - 2); tries[pgn] = (tries[pgn] || 0) + 1;
              if (tries[pgn] <= 2) retry.push(pgn); else { fails++; if (fails > 8) return fin(true); }
              setTimeout(pump, 800 * tries[pgn]);
            });
          })(retry.length ? retry.shift() : next++);
        };
        pump();
      });
    }, function (e) { NETWHY = "vWork didn't accept the repeat request (" + (e && e.message || e) + ")"; rows = first.rows; got = first.got; return null; });
  }
  // when vWork won't answer a repeated request (signed requests): turn the pages with its own › button and keep each page's data
  function netByPager(say) {
    var rec = bestCap(); if (!rec) return Promise.resolve(null);
    var doc = sameDocs(D, 0).filter(function (d) { return nextBtn(d); })[0]; if (!doc) return Promise.resolve(null);
    var lab = labelsFor(rec), total = rec.total || domTotal() || 0, rows = [], seen = {}, pages = 0, t0 = Date.now();
    var add = function (L) { L.forEach(function (o) { var k = JSON.stringify(o); if (seen[k]) return; seen[k] = 1; rows.push(lab.keys.map(function (c) { var v = o[c]; return v == null ? "" : String(v); })); }); };
    add(rec.rows);
    return new Promise(function (res) {
      (function step() {
        var nb = nextBtn(doc);
        if (!nb || disabled(nb) || pages >= 1500 || rows.length >= MAXROWS || (total && rows.length >= total)) { NETWHY = "📡 vWork data by turning pages · " + rows.length + " rows"; return res({ name: D.title, head: lab.head, rows: rows.slice(0, MAXROWS), all: true, how: "api-pages", total: total, exact: 1 }); }
        var before = CAPS[0] && CAPS[0].at; tap(nb); pages++;
        var w0 = Date.now();
        (function wait() { if (CAPS[0] && CAPS[0].at !== before) { add(CAPS[0].rows); say("📡 Reading vWork data… " + rows.length + (total ? " of " + total : "") + " rows"); return setTimeout(step, 150); } if (Date.now() - w0 > 12000) { NETWHY = "page turn timed out"; return res(rows.length > rec.rows.length ? { name: D.title, head: lab.head, rows: rows, all: true, how: "api-pages", total: total, exact: 1, cut: true } : null); } setTimeout(wait, 150); })();
      })();
    });
  }
  // no copy yet (Query was pressed before the AI loaded): press Query once and wait for vWork's answer
  function ensureCap(say) {
    if (bestCap()) return Promise.resolve(true);
    if (!EXT) try { sameDocs(D, 0).forEach(function (d) { hookWin(d.defaultView); }); } catch (e) { }
    var how = pressQuery() ? "Query" : "";
    if (!how) sameDocs(D, 0).some(function (d) { var r = [].filter.call(d.querySelectorAll("button, i, span, svg, [role=button], .el-icon-refresh, [class*=refresh]"), function (b) { return vis(b) && !b.closest("#__biai_host") && /refresh|reload|刷新/i.test((b.getAttribute("class") || "") + " " + (b.getAttribute("title") || "") + " " + (b.getAttribute("aria-label") || "")); })[0]; if (r) { tap(r.closest("button,[role=button]") || r); how = "refresh"; return true; } return false; });
    if (!how) sameDocs(D, 0).some(function (d) { var nb = nextBtn(d); if (nb && !disabled(nb)) { tap(nb); how = "next page"; return true; } return false; });
    if (!how) sameDocs(D, 0).some(function (d) { var inp = [].filter.call(d.querySelectorAll("input[type=text], input:not([type]), input[type=search]"), function (x) { return vis(x) && !x.closest("#__biai_host") && /search|name|id|搜索|查询|keyword|visitor|employee/i.test((x.placeholder || "") + " " + (x.getAttribute("aria-label") || "")); })[0];
      if (inp) { ["keydown", "keypress", "keyup"].forEach(function (t) { inp.dispatchEvent(new KeyboardEvent(t, { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true })); }); var sb = inp.parentElement && inp.parentElement.parentElement && inp.parentElement.parentElement.querySelector(".el-input__suffix, .el-icon-search, [class*=search]"); if (sb) tap(sb); how = "search"; return true; } return false; });
    if (!how) return Promise.resolve(false);
    say("Pressing " + how + " to load the data…");
    return new Promise(function (res) { var t0 = Date.now(); (function w() { if (bestCap()) return res(true); if (Date.now() - t0 > 9000) return res(false); setTimeout(w, 300); })(); });
  }

  // ================================================================ reading the page
  function vis(e) { if (!e || !e.getBoundingClientRect) return false; var r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false; var cs = (e.ownerDocument.defaultView || W).getComputedStyle(e); return cs.visibility !== "hidden" && cs.display !== "none" && +cs.opacity !== 0; }
  function tx(e) { return String(e ? (e.innerText != null ? e.innerText : e.textContent) : "").replace(/\s+/g, " ").trim(); }
  function cells(tr, sel) { return [].map.call(tr.querySelectorAll(sel || "th,td"), function (c) { var x = c.querySelector(".cell,.vxe-cell,.ant-table-cell-content"); return tx(x || c).slice(0, 120); }); }
  function useful(rows) { return rows.filter(function (r) { return r.some(function (c) { return c !== ""; }); }); }
  function kindOf(t) { var c = " " + (t.className && t.className.baseVal == null ? t.className : "") + " "; return /\sel-table\s/.test(c) ? "el" : /\svxe-table\s/.test(c) ? "vxe" : /\sant-table\s/.test(c) ? "ant" : "plain"; }
  function nameOf(box) { var p = box, n = ""; for (var i = 0; i < 6 && p && !n; i++) { p = p.parentElement; if (!p) break; var h = p.querySelector(".el-card__header,.ant-card-head-title,.title,h1,h2,h3,h4,[class*=title]"); if (h && !box.contains(h) && tx(h).length < 80) n = tx(h); } return n; }
  // one table → { head, rows, keys } (keys: the row ids the table gives, for de-duplicating while scrolling)
  function readOne(t) {
    var k = kindOf(t), head = [], trs = [];
    if (k === "el") { var hd = t.querySelector(".el-table__header-wrapper tr:last-child") || t.querySelector(".el-table__header tr"); head = hd ? cells(hd, "th") : []; trs = [].slice.call(t.querySelectorAll(".el-table__body-wrapper tbody > tr")); }
    else if (k === "vxe") { var hv = t.querySelector(".vxe-table--header-wrapper tr:last-child, .vxe-table--header tr:last-child"); head = hv ? cells(hv, "th") : []; trs = [].slice.call(t.querySelectorAll(".vxe-table--main-wrapper .vxe-table--body-wrapper tbody > tr, .vxe-table--body-wrapper.body--wrapper tbody > tr")); if (!trs.length) trs = [].slice.call(t.querySelectorAll(".vxe-table--body-wrapper tbody > tr")); }
    else if (k === "ant") { var ha = t.querySelector("thead tr:last-child"); head = ha ? cells(ha, "th") : []; trs = [].slice.call(t.querySelectorAll(".ant-table-body tbody > tr, .ant-table-content tbody > tr, tbody.ant-table-tbody > tr")).filter(function (r) { return !/ant-table-measure-row|ant-table-placeholder/.test(r.className); }); var seenR = []; trs = trs.filter(function (r) { if (seenR.indexOf(r) >= 0) return false; seenR.push(r); return true; }); }
    else { var all = [].slice.call(t.rows || []); var th = t.tHead && t.tHead.rows.length ? t.tHead.rows[t.tHead.rows.length - 1] : (all[0] && all[0].querySelector("th") ? all[0] : null); head = th ? cells(th) : []; trs = all.filter(function (r) { return r !== th && !(t.tHead && t.tHead.contains(r)); }); }
    var rows = [], keys = [];
    trs.forEach(function (tr) { var c = cells(tr, k === "plain" ? "th,td" : "td"); if (!c.some(function (x) { return x !== ""; })) return; rows.push(c); keys.push(tr.getAttribute("data-row-key") || tr.getAttribute("rowid") || ""); });
    if (k === "el") { var ft = t.querySelector(".el-table__footer-wrapper tr"); if (ft) { rows.push(cells(ft, "td")); keys.push("__foot"); } }
    var hid = head.map(function (h, i) { return h === "" && rows.every(function (r) { return !r[i]; }); });
    if (hid.some(Boolean)) { head = head.filter(function (x, i) { return !hid[i]; }); rows = rows.map(function (r) { return r.filter(function (x, i) { return !hid[i]; }); }); }
    return { name: nameOf(t), head: head.slice(0, 50), rows: rows.map(function (r) { return r.slice(0, 50); }), keys: keys };
  }
  function tableEls(doc) {
    var out = [];
    [].forEach.call(doc.querySelectorAll(".el-table, .vxe-table, .ant-table, table"), function (t) {
      if (!vis(t) || t.closest("#__biai_host")) return;
      for (var i = 0; i < out.length; i++) if (out[i].contains(t)) return;
      if (t.tagName === "TABLE" && t.closest(".el-table, .vxe-table, .ant-table")) return;
      out.push(t);
    });
    return out;
  }
  function readTables(doc) {
    return tableEls(doc).map(function (t) { var r = readOne(t); delete r.keys; return r; }).filter(function (r) { return r.rows.length || r.head.length; }).slice(0, 10)
      .map(function (r) { r.rows = r.rows.slice(0, 500); return r; });
  }
  function readFilters(doc) {
    var f = [];
    [].forEach.call(doc.querySelectorAll(".el-form-item, .ant-form-item, .vxe-form--item"), function (it) {
      if (!vis(it) || f.length > 30) return;
      var l = tx(it.querySelector("label, .el-form-item__label, .ant-form-item-label")).replace(/[:：]\s*$/, "");
      var vals = [].map.call(it.querySelectorAll("input:not([type=password]):not([type=hidden]), textarea, .el-select__tags-text, .el-tag, .ant-select-selection-item"), function (i) { return i.value != null && i.tagName !== "SPAN" ? i.value : tx(i); }).filter(function (v) { return v; });
      if (l && vals.length) f.push(l + " = " + vals.join(", ").slice(0, 120));
    });
    return f.join(" · ");
  }
  function pagerOf(doc) { return [].filter.call(doc.querySelectorAll(".el-pagination, .ant-pagination, .vxe-pager, [class*=pagination], [class*=pager]"), vis)[0] || null; }
  function readPager(doc) { var p = pagerOf(doc); var tot = totalText(doc); if (!p) return tot; var cur = p.querySelector(".is-active, .number.active, .ant-pagination-item-active, .vxe-pager--num-btn.is--active, [aria-current]"); return (tot || "") + (cur ? " · page " + tx(cur) : ""); }
  function totalText(doc) { var m = String((doc.body && doc.body.innerText) || "").match(/(?:total|共)\s*[:：]?\s*(\d[\d,]*)|(\d[\d,]*)\s*(?:entries|records|items|rows|条)(?:\s+in total)?/i); return m ? m[0] : ""; }
  function totalNum(doc) { var t = totalText(doc).match(/\d[\d,]*/); return t ? +t[0].replace(/,/g, "") : 0; }
  function readMeta(doc) {
    var bc = [].filter.call(doc.querySelectorAll(".el-breadcrumb, .ant-breadcrumb, [class*=breadcrumb]"), vis)[0];
    var tab = [].filter.call(doc.querySelectorAll(".el-tabs__item.is-active, .ant-tabs-tab-active, .tags-view-item.active, [class*=tab][class*=active]"), vis).map(tx).filter(function (x) { return x && x.length < 60; });
    var menu = [].filter.call(doc.querySelectorAll(".el-menu-item.is-active, .ant-menu-item-selected, .is-active[class*=menu]"), vis).map(tx).filter(function (x) { return x && x.length < 60; });
    return { crumbs: tx(bc) || menu.slice(0, 3).join(" › "), tab: tab.slice(0, 3).join(" | ") };
  }
  function bodyText(doc) {
    var b = doc.body; if (!b) return "";
    var c = b.cloneNode(true); [].forEach.call(c.querySelectorAll("script,style,noscript,#__biai_host,table,.el-table,.vxe-table,.ant-table,input[type=password]"), function (x) { x.remove(); });
    return String(c.innerText || c.textContent || "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, 6000);
  }
  function sameDocs(doc, depth, out) { out = out || [doc]; if (depth < 3) [].forEach.call(doc.querySelectorAll("iframe,frame"), function (f) { try { var d2 = f.contentDocument; if (d2 && d2.body && vis(f)) { out.push(d2); sameDocs(d2, depth + 1, out); } } catch (e) { } }); return out; }
  // 📎 attachments on the page: file links, upload lists, download buttons with a file name
  var FILE_RX = /\.(xlsx|xlsm|xls|csv|docx|pptx|pdf|png|jpe?g|webp|txt)(\?|#|$)/i;
  function readAtts(doc) {
    var out = [], seen = {};
    [].forEach.call(doc.querySelectorAll("a[href], [data-url], [data-href]"), function (a) {
      if (a.closest && a.closest("#__biai_host")) return;
      var href = a.getAttribute("href") || a.getAttribute("data-url") || a.getAttribute("data-href") || "", label = (a.getAttribute("download") || tx(a) || a.title || "").slice(0, 120);
      if (!href || /^(javascript:|#|mailto:)/i.test(href)) return;
      var abs; try { abs = new URL(href, doc.baseURI).href; } catch (e) { return; }
      if (!(FILE_RX.test(abs) || FILE_RX.test(label) || a.hasAttribute("download") || /download|attach|file/i.test(abs) && FILE_RX.test(label))) return;
      if (seen[abs]) return; seen[abs] = 1;
      var name = FILE_RX.test(label) ? label : (decodeURIComponent(abs.split("?")[0].split("/").pop() || "file") || label);
      out.push({ name: name.slice(0, 120), url: abs, origin: doc.location ? doc.location.origin : "" });
    });
    return out.slice(0, 20);
  }
  function snapDoc(doc) {
    var m = readMeta(doc), r = { title: doc.title || "", url: String(doc.location && doc.location.href || "").slice(0, 400), crumbs: m.crumbs, tab: m.tab, filters: readFilters(doc), total: readPager(doc), text: bodyText(doc), tables: readTables(doc), atts: readAtts(doc) };
    sameDocs(doc, 0).slice(1).forEach(function (d2) { var m2 = readMeta(d2); merge(r, { title: d2.title, crumbs: m2.crumbs, filters: readFilters(d2), total: readPager(d2), text: bodyText(d2), tables: readTables(d2), atts: readAtts(d2) }); });
    return r;
  }
  function merge(r, s2) {
    r.tables = r.tables.concat(s2.tables.map(function (t) { t.name = t.name || s2.title; return t; })).slice(0, 10);
    if (s2.filters) r.filters = (r.filters ? r.filters + " · " : "") + s2.filters;
    if (s2.total) r.total = (r.total ? r.total + " · " : "") + s2.total;
    if (s2.crumbs && !r.crumbs) r.crumbs = s2.crumbs;
    if (s2.text) r.text = (r.text + "\n" + s2.text).slice(0, 8000);
    if (s2.atts) r.atts = (r.atts || []).concat(s2.atts).slice(0, 20);
  }
  function crossFrames() { return [].filter.call(D.querySelectorAll("iframe,frame"), function (f) { try { return !f.contentDocument && vis(f); } catch (e) { return vis(f); } }); }
  function snapAll() {
    return new Promise(function (res) {
      var r = snapDoc(D), rid = "s" + Date.now(), want = 0, got = 0;
      function done() { W.removeEventListener("message", on); var tt = r.title; r.title = (r.crumbs ? r.crumbs.split(/\s*[›>\/]\s*/).pop() : "") || tt; r.pageTitle = tt; res(r); }
      function on(e) { var d = e.data; if (!d || d.biaiSnapR !== rid || !d.snap) return; got++; merge(r, d.snap); if (got >= want) done(); }
      W.addEventListener("message", on);
      crossFrames().forEach(function (f) { try { f.contentWindow.postMessage({ biaiSnap: rid }, "*"); want++; } catch (e) { } });
      if (!want) return done();
      setTimeout(done, 1500);
    });
  }

  // ---------------------------------------------------------------- 📚 reading every page of the biggest table
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function mainEl(doc) { var best = null, bn = -1; tableEls(doc).forEach(function (t) { var n = readOne(t).rows.length; if (n > bn) { bn = n; best = t; } }); return bn > 0 ? best : null; }
  function disabled(b) { return !b || b.disabled || b.getAttribute("aria-disabled") === "true" || /(^|\s)(is-disabled|disabled|ant-pagination-disabled|is--disabled)(\s|$)/.test(b.className || "") || !vis(b); }
  function nextBtn(doc) {
    var p = pagerOf(doc); if (!p) return null;
    var b = p.querySelector(".btn-next, .ant-pagination-next, .vxe-pager--next-btn, [class*=next]");
    if (!b) b = [].filter.call(p.querySelectorAll("button, li, a"), function (x) { return /^(>|›|»|next|下一页)$/i.test(tx(x)) || /next/i.test(x.getAttribute("aria-label") || x.title || ""); })[0];
    return b;
  }
  function tap(b) { ["mousedown", "mouseup", "click"].forEach(function (t) { b.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: b.ownerDocument.defaultView })); }); }
  function busy(doc) { return [].some.call(doc.querySelectorAll(".el-loading-mask, .ant-spin-spinning, .vxe-loading.is--visible, [class*=loading]"), vis); }
  function sig(t) { var r = readOne(t); return r.rows.length + "|" + JSON.stringify(r.rows[0] || "") + "|" + JSON.stringify(r.rows[r.rows.length - 1] || ""); }
  function scroller(t) {
    var cs0 = [].filter.call(t.querySelectorAll(".el-table__body-wrapper, .vxe-table--body-wrapper, .ant-table-body, .ant-table-content, [class*=body-wrapper], [class*=scroll]"), function (x) { return x.scrollHeight > x.clientHeight + 20; });
    if (cs0.length) return cs0[0];
    var e = t; while (e && e !== t.ownerDocument.body) { var cs = getComputedStyle(e); if (e.scrollHeight > e.clientHeight + 20 && /(auto|scroll)/.test(cs.overflowY)) return e; e = e.parentElement; }
    return t.ownerDocument.scrollingElement || t.ownerDocument.documentElement;
  }
  function readAllDoc(doc, say) {
    var t = mainEl(doc); if (!t) return Promise.resolve(null);
    var first = readOne(t), head = first.head, name = first.name || doc.title, rows = [], seen = {}, total = totalNum(doc);
    function add(r) { var n = 0; r.rows.forEach(function (row, i) { var k = r.keys[i] ? "k:" + r.keys[i] : "t:" + row.join("\u0001"); if (seen[k]) return; seen[k] = 1; rows.push(row); n++; }); return n; }
    var nb = nextBtn(doc);
    if (nb && !disabled(nb)) {   // ‹ 1 2 3 › pages: press › until the last page, then go back to page 1
      var page = 1;
      add(first);
      return (function loop() {
        if (page >= MAXPAGES || rows.length >= MAXROWS) return finish("pages", true);
        var b = nextBtn(doc); if (disabled(b)) return finish("pages");
        var before = sig(mainEl(doc) || t); tap(b); page++;
        say("📚 Reading page " + page + (total ? " · " + rows.length + " of ~" + total + " rows" : " · " + rows.length + " rows") + "…");
        var waited = 0;
        return (function wait() {
          return sleep(350).then(function () {
            waited += 350; var t2 = mainEl(doc);
            if (t2 && !busy(doc) && sig(t2) !== before) { t = t2; add(readOne(t2)); return loop(); }
            if (waited > 12000) return finish("pages", true);
            return wait();
          });
        })();
      })();
    }
    // no page buttons: scroll the list (lazy loading / long lists) and collect rows as they appear
    var sc = scroller(t), still = 0;
    add(first);
    if (sc.scrollHeight <= sc.clientHeight + 20) return Promise.resolve(done0("screen"));
    var top0 = sc.scrollTop;
    return (function loop() {
      if (rows.length >= MAXROWS) return finish("scroll", true);
      var y = sc.scrollTop; sc.scrollTop = y + Math.max(200, sc.clientHeight * 0.8); sc.dispatchEvent(new Event("scroll", { bubbles: true }));
      return sleep(450).then(function () {
        var w = 0; return (function idle() { return busy(doc) && w < 8000 ? sleep(300).then(function () { w += 300; return idle(); }) : null; })();
      }).then(function () {
        var t2 = mainEl(doc) || t, got = add(readOne(t2));
        say("📚 Scrolling the list · " + rows.length + (total ? " of ~" + total : "") + " rows…");
        still = got || sc.scrollTop !== y ? 0 : still + 1;
        if ((total && rows.length >= total) || still >= 4) { sc.scrollTop = top0; return finish("scroll"); }
        return loop();
      });
    })();
    function done0(how) { return { name: name, head: head, rows: rows, all: true, how: how, total: total }; }
    function finish(how, cut) {
      if (how === "pages") { var p = pagerOf(doc), one = p && [].filter.call(p.querySelectorAll(".el-pager li, .ant-pagination-item, .vxe-pager--num-btn, li, button"), function (x) { return tx(x) === "1"; })[0]; if (one) setTimeout(function () { tap(one); }, 200); }
      var r = done0(how); r.cut = !!cut; return r;
    }
  }
  // the biggest table may be in this page, a same-site window or a window from another vivo site: try them all, keep the biggest
  function readAll(say, deep) {
    var good = function (t) { var n = t ? (t.read || t.rows.length) : 0; return t && t.rows.length && (!t.total || n >= Math.min(t.total, deep ? DEEPMAX : MAXROWS)); };
    return ensureCap(say).then(function () { return netAll(say, true, deep); }).then(function (t) {
      if (good(t)) return t;
      return netByPager(say).then(function (t2) { if (good(t2) || t2 && (!t || t2.rows.length > t.rows.length)) t = t2; if (good(t)) return t;
        return readAllDom(say).then(function (d2) { if (d2 && (!t || d2.rows.length > t.rows.length)) { NETWHY = (NETWHY ? NETWHY + " → " : "") + "read from the screen"; return d2; } return t; }); });
    });
  }
  function readAllDom(say) {
    var jobs = sameDocs(D, 0).map(function (d) { return readAllDoc(d, say); }), rid = "a" + Date.now();
    var fr = crossFrames();
    if (fr.length) jobs.push(new Promise(function (res) {
      var want = fr.length, got = [], timer;
      function on(e) { var d = e.data; if (!d || (d.biaiAllR !== rid && d.biaiAllP !== rid)) return; if (d.biaiAllP === rid) { say(d.msg); clearTimeout(timer); timer = setTimeout(end, 30000); return; } got.push(d.table); if (got.length >= want) end(); }
      function end() { W.removeEventListener("message", on); res(got.filter(Boolean).sort(function (a, b) { return b.rows.length - a.rows.length; })[0] || null); }
      W.addEventListener("message", on); timer = setTimeout(end, 30000);
      fr.forEach(function (f) { try { f.contentWindow.postMessage({ biaiAll: rid }, "*"); } catch (e) { want--; } });
      if (want <= 0) end();
    }));
    return Promise.all(jobs).then(function (list) { return list.filter(Boolean).sort(function (a, b) { return b.rows.length - a.rows.length; })[0] || null; });
  }

  function b64OfBuf(buf) { var u8 = new Uint8Array(buf), s2 = "", CH = 0x8000; for (var i = 0; i < u8.length; i += CH) s2 += String.fromCharCode.apply(null, u8.subarray(i, i + CH)); return btoa(s2); }
  function fetchHere(url) {
    return fetch(url, { credentials: "include" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); var cd = r.headers.get("content-disposition") || "", m = cd.match(/filename\*?=(?:UTF-8'')?"?([^";]+)/i); return r.arrayBuffer().then(function (b) { if (b.byteLength > 4.5e6) throw new Error("bigger than 4.5 MB"); return { b64: b64OfBuf(b), mime: r.headers.get("content-type") || "", name: m ? decodeURIComponent(m[1]) : "" }; }); });
  }
  // the report's Query / Search button (only that: it reads data, it doesn't change anything)
  function queryBtn(doc) { return [].filter.call(doc.querySelectorAll("button, .el-button, .ant-btn, .vxe-button, [role=button]"), function (b) { return vis(b) && !b.disabled && /^(query|search|查询|搜索|查 询|搜 索|inquire|inquiry|filter|find|apply|show|getdata|showdata|viewreport|查找|检索|筛选)$/i.test(tx(b).replace(/\s+/g, "")); })[0] || null; }
  function pressQuery() { var n = 0; sameDocs(D, 0).forEach(function (d) { var b = queryBtn(d); if (b) { tap(b); n++; } }); crossFrames().forEach(function (f) { try { f.contentWindow.postMessage({ biaiQuery: 1 }, "*"); } catch (e) { } }); return n; }
  // ================================================================ 🀄 English on this page (Mandarin Bridge)
  // Swaps the Chinese on the page for English where it stands, keeps doing it while the page changes, and puts everything back in one tap.
  // Only what is SHOWN changes: typed text, option values and everything the site sends or saves stay exactly as they are.
  var ZR = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/, ZNUM = /\d[\d,.:\/\-]*\d|\d/g;
  var ZNO = "script,style,noscript,title,textarea,code,[contenteditable]:not([contenteditable=false]),.CodeMirror,.cm-editor,.monaco-editor,.ace_editor,.notranslate,[translate=no],#__biai_host,[data-biai-own]";
  var ZSEL = ".el-select,.el-cascader,.ant-select,.ant-cascader-picker,.vxe-select,.vxe-pager,.el-pagination,.ivu-select";   // drop-downs that show the chosen text in a read-only box
  var ZH = { on: false, raw: false, ex: false, mem: {}, shp: {}, rev: {}, T: [], A: [], F: [], wait: {}, fly: {}, bad: {}, tries: {}, fitq: [], aiq: [], aiN: 0, ask: null, note: "", at: 0, cb: {}, fr: {} };
  function zhKey(s) { return String(s == null ? "" : s).replace(/[\u200b-\u200d\ufeff\u00a0]/g, " ").replace(/\s+/g, " ").trim().replace(/([\u3400-\u9fff，。！？；：、（）])\s+(?=[\u3400-\u9fff，。！？；：、（）])/g, "$1"); }
  function zhCut(s) { var L = []; return { k: s.replace(ZNUM, function (m) { L.push(m); return "\u0001"; }), L: L }; }
  // the same sentence with other numbers (共 1284 条 → 共 97 条) needs no new translation
  function zhLearn(k, v) {
    if (!/\d/.test(k)) return; var a = zhCut(k), b = zhCut(v[0]), used = {}, map = []; if (a.L.length !== b.L.length || a.L.length > 8) return;
    for (var x = 0; x < a.L.length; x++) if (a.L.indexOf(a.L[x]) !== x) return;
    for (var j = 0; j < b.L.length; j++) { var ix = a.L.indexOf(b.L[j]); if (ix < 0 || used[ix]) return; used[ix] = 1; map.push(ix); }
    ZH.shp[a.k] = [b.k, map, v[1], v[2], v[3], v[4]];
  }
  function zhGet(k) {   // [english, kind, what it does, risk 0–2, source] or null
    var v = ZH.mem[k]; if (v) return v; if (!/\d/.test(k)) return null;
    var a = zhCut(k), t = ZH.shp[a.k], n = 0; if (t && t[1].length === a.L.length) return [t[0].replace(/\u0001/g, function () { return a.L[t[1][n++]]; }), t[2], t[3], t[4], t[5]];
    var m = k.match(/^共\s*([\d,]+)\s*[条项个](记录|数据)?$/); if (m) return [m[1] + " records in total", "unit", "How many rows match the filters", 0, "rule"];
    m = k.match(/^([\d,]+)\s*[条项]\s*\/\s*页$/); return m ? [m[1] + " / page", "field", "How many rows are shown on one page", 0, "rule"] : null;
  }
  function zhLoad() {   // words this site already used on this device: shown at once
    if (ZH.at) return; ZH.at = Date.now();
    try { var x = JSON.parse(localStorage.getItem("__bi_zh1") || "null"); if (x && x.m && Date.now() - x.at < 3 * 864e5) { ZH.mem = x.m; ZH.at = x.at; } } catch (e) { }
    Object.keys(ZH.mem).forEach(function (k) { zhLearn(k, ZH.mem[k]); });
  }
  function zhSave() { clearTimeout(ZH.ts); ZH.ts = setTimeout(function () { var m = {}; Object.keys(ZH.mem).filter(function (k) { return k.length <= 40 && !/\d{8}/.test(k) && ZH.mem[k][4] !== "draft"; }).slice(-2500).forEach(function (k) { m[k] = ZH.mem[k]; }); try { localStorage.setItem("__bi_zh1", JSON.stringify({ at: ZH.at, m: m })); } catch (e) { } }, 1500); }
  function zhSkip(el) { try { return !el || !!(el.closest && el.closest(ZNO)); } catch (e) { return false; } }
  function zhShape(s, k, e) {   // keep what the label had around it: spaces, "*" and ":"
    var h = s.match(/^\s*/)[0], t = s.match(/\s*$/)[0]; if (k.length <= 14 && !/[（(]/.test(k)) e = e.replace(/^(\S.{1,40}?)\s*\([^()]*\)$/, "$1");   // short on the page; the note in brackets is in the ❓ card
    if (/^\s*[*＊]/.test(s) && !/^\*/.test(e)) e = "* " + e; if (/[：:]\s*$/.test(s) && !/[:：.]$/.test(e)) e += ":"; return h + e + t;
  }
  function zhPut(n, s, k, v) { var r = n.__bizh; if (!r) { r = { n: n }; ZH.T.push(r); } r.z = s; r.k = k; r.e = zhShape(s, k, v[0]); n.__bizh = r; ZH.rev[zhKey(r.e)] = k; ZH.rev[zhKey(v[0])] = k; n.data = r.e; ZH.fitq.push(r); }
  function zhPutA(el, a, s, k, v) {
    var M = el.__bizha || (el.__bizha = {}), r = M[a]; if (!r) { r = M[a] = { el: el, a: a }; ZH.A.push(r); } r.z = s; r.k = k; r.e = zhShape(s, k, v[0]); ZH.rev[zhKey(r.e)] = k;
    if (a === "value") el.value = r.e; else el.setAttribute(a, r.e);
  }
  function zhWait(k, s, ref) { var w = ZH.wait[k] || (ZH.wait[k] = { z: s.trim(), L: [] }); if (w.L.length < 500) w.L.push(ref); if (!w.q && !ZH.fly[k] && !(ZH.bad[k] > Date.now())) zhSoon(); }
  function zhText(n) {
    var s = n.data; if (!s || !ZR.test(s) || (n.__bizh && s === n.__bizh.e)) return; var p = n.parentNode; if (!p || p.nodeType !== 1 || zhSkip(p)) return;
    var k = zhKey(s); if (!k || k.length > 1800) return;
    if (p.tagName === "OPTION") { zhAttr(p, "label", s); return; }   // the option keeps its own text and value; only its label is English
    var v = zhGet(k); if (v) zhPut(n, s, k, v); else zhWait(k, s, { n: n });
  }
  function zhAttr(el, a, s) { if (!s || !ZR.test(s) || (el.__bizha && el.__bizha[a] && el.__bizha[a].e === s)) return; var k = zhKey(s); if (!k || k.length > 400) return; var v = zhGet(k); if (v) zhPutA(el, a, s, k, v); else zhWait(k, s, { el: el, a: a }); }
  function zhEl(el) {   // hints in boxes, tooltips, old-style buttons
    if (!el.getAttribute || zhSkip(el) && el.tagName !== "TEXTAREA") return; var t = el.tagName;
    zhAttr(el, "placeholder", el.getAttribute("placeholder")); zhAttr(el, "title", el.getAttribute("title")); if (t === "OPTGROUP") zhAttr(el, "label", el.getAttribute("label"));
    if (t === "INPUT" && (/^(button|reset)$/i.test(el.type) || (/^submit$/i.test(el.type) && !el.name))) zhAttr(el, "value", el.value);
  }
  function zhWalk(root) {
    if (!root) return; if (root.nodeType === 3) return zhText(root); if (root.nodeType !== 1 && root.nodeType !== 9) return;
    var d = root.ownerDocument || root, w, n, L = []; try { w = d.createTreeWalker(root, 4, null, false); } catch (e) { return; }
    while ((n = w.nextNode())) if (n.data && ZR.test(n.data)) L.push(n); L.forEach(zhText);
    if (root.nodeType === 1) zhEl(root); if (root.querySelectorAll) [].forEach.call(root.querySelectorAll("[placeholder],[title],optgroup,input[type=button],input[type=reset],input[type=submit]"), zhEl);
  }
  function zhSel(d) { [].forEach.call(d.querySelectorAll("input[readonly]"), function (el) { if (el.value && ZR.test(el.value) && el.closest && el.closest(ZSEL)) zhAttr(el, "value", el.value); }); }
  function zhMut(L) {
    if (!ZH.on || ZH.raw) return;
    L.forEach(function (m) {
      if (m.type === "characterData") zhText(m.target);
      else if (m.type === "attributes") zhEl(m.target);
      else [].forEach.call(m.addedNodes, function (n) { if (n.id !== "__biai_host") zhWalk(n); });
    });
    if (ZH.fitq.length) zhFitSoon();
  }
  var ZCSS = "html[data-biai-en] .el-table th .cell,html[data-biai-en] .el-table th>.cell,html[data-biai-en] .ant-table-thead>tr>th,html[data-biai-en] .vxe-header--column .vxe-cell,html[data-biai-en] .vxe-header--column .vxe-cell--title{word-break:normal!important;overflow-wrap:break-word!important;line-height:1.3!important}html[data-biai-en] .el-table .cell,html[data-biai-en] .vxe-body--column .vxe-cell{word-break:normal!important;overflow-wrap:break-word!important}html[data-biai-ex] *{cursor:help!important}";
  function zhDoc(d) {
    var de = d.documentElement; if (!de) return; de.setAttribute("data-biai-en", "1");
    if (!d.getElementById("__biai_zcss")) { var st = d.createElement("style"); st.id = "__biai_zcss"; st.setAttribute("data-biai-own", "1"); st.textContent = ZCSS; (d.head || de).appendChild(st); }
    if (!d.__bizho) { d.__bizho = 1; try { var MO = (d.defaultView || W).MutationObserver || MutationObserver; new MO(zhMut).observe(de, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["placeholder", "title"] }); } catch (e) { } zhExHook(d); }
    zhWalk(d.body || de); zhSel(d); if (ZH.fitq.length) zhFitSoon();
  }
  // ---- longer English words must still fit: 2 tight lines or slightly smaller letters where the Chinese had one line
  function zhStyle(el, p, v) { var o = { el: el, p: p, v: el.style.getPropertyValue(p), i: el.style.getPropertyPriority(p) }; el.style.setProperty(p, v, "important"); o.n = el.style.getPropertyValue(p); ZH.F.push(o); }
  function zhFitSoon() { if (!ZH.tf) ZH.tf = setTimeout(zhFit, 30); }
  function zhFit() {
    ZH.tf = 0; var Q = ZH.fitq.splice(0, 500), H = [], tabs = []; if (ZH.fitq.length) zhFitSoon(); if (!ZH.on || ZH.raw) return;
    Q.forEach(function (r) {
      var el = r.n.parentElement; if (!el || !el.isConnected || el.__bizf === r.e) return; el.__bizf = r.e; var td = el.closest("td"), th = !td && el.closest("th"), win = el.ownerDocument.defaultView || W;
      if (th) { var tb = th.closest(".el-table,.vxe-table,.ant-table-wrapper"); if (tb && tabs.indexOf(tb) < 0) tabs.push(tb); }
      if (td) {   // a status tag or button that no longer fits its column
        var cell = el.closest(".cell,.vxe-cell") || td; if (cell === el || el === td || (cell.textContent || "").trim().length > r.e.trim().length + 14) return; var a = el.getBoundingClientRect(), b = cell.getBoundingClientRect(), pr = parseFloat(win.getComputedStyle(cell).paddingRight) || 0; if (a.width && a.right > b.right - pr + 1) H.push({ box: el, cell: cell, pr: pr, r: r, fs: parseFloat(win.getComputedStyle(el).fontSize) || 12 }); return;
      }
      var box = el, k = 0; while (box && !box.clientWidth && k++ < 4) box = box.parentElement; if (!box || !box.clientWidth || (box.textContent || "").trim().length > r.e.trim().length + 14) return;   // only boxes that hold just this text
      var cs = win.getComputedStyle(box), fs = parseFloat(cs.fontSize) || 14, lh = parseFloat(cs.lineHeight) || fs * 1.5, inner = box.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
      var cut = box.scrollWidth > box.clientWidth + 1, rg = el.ownerDocument.createRange(), tops = {}; try { rg.selectNodeContents(r.n); [].forEach.call(rg.getClientRects(), function (q2) { tops[Math.round(q2.top / 4)] = 1; }); } catch (e) { }
      var lines = Object.keys(tops).length || 1, was = Math.max(1, Math.ceil(zhKey(r.z).length * fs / Math.max(fs, inner + 4))); if (!cut && (lines <= was || th)) return; H.push({ box: box, fs: fs, lh: lh, cut: cut, lines: lines, was: was, r: r });
    });
    H.forEach(function (h) {
      var B = h.box, tip = function () { if (!B.getAttribute("title")) { B.setAttribute("title", h.r.e.trim()); ZH.A.push({ el: B, a: "title", z: null, e: h.r.e.trim() }); } }, f;
      if (h.cell) { var over = function () { return B.getBoundingClientRect().right > h.cell.getBoundingClientRect().right - h.pr + 1; }; tip(); for (f = 0.92; f >= 0.8 && over(); f -= 0.06) zhStyle(B, "font-size", Math.max(9.5, h.fs * f).toFixed(1) + "px"); if (over()) { zhStyle(B, "white-space", "normal"); zhStyle(B, "height", "auto"); zhStyle(B, "line-height", "1.25"); } return; }
      if (h.cut) { tip(); for (f = 0.92; f >= 0.74 && B.scrollWidth > B.clientWidth + 1; f -= 0.06) zhStyle(B, "font-size", Math.max(10, h.fs * f).toFixed(1) + "px"); if (B.scrollWidth > B.clientWidth + 1) { zhStyle(B, "overflow", "hidden"); zhStyle(B, "text-overflow", "ellipsis"); } return; }
      if (h.lh < h.fs * 1.45) return; var H0 = h.was * h.lh, fs = h.lines * h.fs * 1.15 <= H0 + 2 ? h.fs : Math.max(10.5, Math.min(h.fs * 0.88, H0 / h.lines / 1.12)); if (fs !== h.fs) zhStyle(B, "font-size", fs.toFixed(1) + "px");
      zhStyle(B, "line-height", "1.15"); var room = H0 - h.lines * fs * 1.15; if (room > 2) zhStyle(B, "padding-top", (room / 2).toFixed(1) + "px");
    });
    tabs.forEach(zhTable);
  }
  function zhTable(t) {   // a taller header must not push fixed columns out of line: ask the table itself to lay out again, else line them up by hand
    try { var v = t.__vue__; if (v && typeof v.doLayout === "function") { v.doLayout(); return; } if (v && typeof v.recalculate === "function") { v.recalculate(true); return; } } catch (e) { }
    try { var hw = t.querySelector(".el-table__header-wrapper"), h = hw && hw.offsetHeight; if (h) [].forEach.call(t.querySelectorAll(".el-table__fixed-body-wrapper"), function (b) { if (Math.abs((parseFloat(b.style.top) || 0) - h) > 1) zhStyle(b, "top", h + "px"); }); else if (/ant-table/.test(t.className) && t.querySelector(".ant-table-fixed-left,.ant-table-fixed-right")) (t.ownerDocument.defaultView || W).dispatchEvent(new Event("resize")); } catch (e) { }
  }
  // ---- asking: dictionary + known words first (instant), the AI only for new ones, what is on screen first
  function zhSoon() { if (!ZH.t1) ZH.t1 = setTimeout(zhFlush, 90); }
  function zhNear(w) { var r = w.L[w.L.length - 1], el = r && (r.n ? r.n.parentElement : r.el); if (!el || !el.isConnected) return 1e8; var b = el.getBoundingClientRect(), h = (el.ownerDocument.defaultView || W).innerHeight || 800; if (!b.width && !b.height) return 1e7; return b.bottom < 0 ? -b.bottom : b.top > h ? b.top - h : 0; }
  function zhFlush() {
    ZH.t1 = 0; if (!ZH.on || !ZH.ask) return; var now = Date.now(), near = {}, L = [], len = 0;
    var ks = Object.keys(ZH.wait).filter(function (k) { if (ZH.fly[k] || ZH.wait[k].q || ZH.bad[k] > now) return false; near[k] = zhNear(ZH.wait[k]); if (near[k] >= 1e8) { delete ZH.wait[k]; return false; } return true; });
    ks.sort(function (a, b) { return near[a] - near[b]; }).some(function (k) { var z = ZH.wait[k].z; if (L.length >= 150 || len + z.length > 12000) return true; L.push(k); len += z.length; return false; });
    if (!L.length) return zhState(); L.forEach(function (k) { ZH.fly[k] = 1; }); zhState();
    ZH.ask(L.map(function (k, i) { return { i: i, z: ZH.wait[k].z }; }), { quick: 1 }, function (r) {
      if (r && r.needTok) { ZH.note = "tok"; } var miss = [];
      L.forEach(function (k, i) { var o = r && r.out && r.out[i]; delete ZH.fly[k]; if (o && o.e) zhGot(k, o); else if (ZH.wait[k]) { ZH.wait[k].q = 1; miss.push(k); } });
      miss.forEach(function (k) { if (near[k] >= 1e7) ZH.wait[k].hid = 1; else ZH.aiq.push(k); }); zhAi(); if (ks.length > L.length) zhSoon(); zhState();
    });
  }
  function zhAi() {
    if (!ZH.on || ZH.note === "tok") return;
    while (ZH.aiN < 2 && ZH.aiq.length) (function () {
      var lab = zhKey(ZH.aiq[0]).length <= 18, L = [], len = 0, keep = []; ZH.aiq.forEach(function (k) { if (!ZH.wait[k] || ZH.fly[k]) return; var z = ZH.wait[k].z; if (L.length < (lab ? 34 : 40) && len + z.length <= (lab ? 700 : 2600) && (k.length <= 18) === lab) { L.push(k); len += z.length; } else keep.push(k); });
      ZH.aiq = keep; if (!L.length) return; L.forEach(function (k) { ZH.fly[k] = 1; }); ZH.aiN++; zhState();
      ZH.ask(L.map(function (k, i) { return { i: i, z: ZH.wait[k].z }; }), { explain: lab }, function (r) {
        ZH.aiN--; var bad = {}; ((r && r.miss) || []).forEach(function (i) { bad[i] = 1; });
        L.forEach(function (k, i) { var o = r && r.out && r.out[i]; delete ZH.fly[k]; if (o && o.e) zhGot(k, bad[i] ? Object.assign({}, o, { src: "draft" }) : o); else { ZH.tries[k] = (ZH.tries[k] || 0) + 1; ZH.bad[k] = Date.now() + 45000 * ZH.tries[k]; } });
        ZH.note = !r || !r.ok ? (r && r.needTok ? "tok" : (r && r.error) || "No connection to the BI server.") : r.note || ""; zhAi(); zhState();
      });
    })();
  }
  function zhGot(k, o) {
    var v = ZH.mem[k] = [String(o.e), o.k || "text", o.d || "", +o.r || 0, o.src || "ai"]; zhLearn(k, v); zhSave(); delete ZH.bad[k]; var w = ZH.wait[k]; delete ZH.wait[k]; if (!w || !ZH.on || ZH.raw) return;
    w.L.forEach(function (r) { if (r.n) { if (r.n.isConnected && zhKey(r.n.data) === k) zhPut(r.n, r.n.data, k, v); } else if (r.el.isConnected) { var s = r.a === "value" ? r.el.value : r.a === "label" && r.el.tagName === "OPTION" ? r.el.text : r.el.getAttribute(r.a); if (zhKey(s) === k) zhPutA(r.el, r.a, s, k, v); } });
    if (ZH.fitq.length) zhFitSoon();
  }
  function zhBack() {   // every original word back in its place
    ZH.T.forEach(function (r) { if (r.n.isConnected && r.n.data === r.e) r.n.data = r.z; delete r.n.__bizh; }); ZH.T = [];
    ZH.A.forEach(function (r) { var c = r.a === "value" ? r.el.value : r.el.getAttribute(r.a); if (c === r.e) { if (r.a === "value") r.el.value = r.z; else if (r.z == null || r.a === "label" && r.el.tagName === "OPTION") r.el.removeAttribute(r.a); else r.el.setAttribute(r.a, r.z); } delete r.el.__bizha; }); ZH.A = [];
    ZH.F.reverse().forEach(function (o) { if (o.el.style.getPropertyValue(o.p) === o.n) { if (o.v) o.el.style.setProperty(o.p, o.v, o.i); else o.el.style.removeProperty(o.p); } delete o.el.__bizf; }); ZH.F = []; ZH.fitq = [];
  }
  function zhDocs(f) { sameDocs(D, 0).forEach(function (d) { try { f(d); } catch (e) { } }); }
  function zhMark(on) { zhDocs(function (d) { if (on) d.documentElement.setAttribute("data-biai-en", "1"); else d.documentElement.removeAttribute("data-biai-en"); }); }
  function zhStart() { if (ZH.on) return; ZH.on = true; ZH.raw = false; zhLoad(); zhDocs(zhDoc); if (!ZH.tm) ZH.tm = setInterval(zhTick, 1200); zhSoon(); zhState(); }
  function zhStop() { if (!ZH.on) return; ZH.on = false; ZH.raw = false; zhBack(); zhMark(false); zhExplain(false); clearInterval(ZH.tm); ZH.tm = 0; ZH.wait = {}; ZH.fly = {}; ZH.aiq = []; ZH.note = ""; zhState(); }
  function zhRaw(v) { if (!ZH.on || ZH.raw === v) return; ZH.raw = v; if (v) { zhBack(); zhMark(false); } else { ZH.wait = {}; zhDocs(zhDoc); } zhState(); }
  function zhTick() {
    if (!ZH.on || ZH.raw) return; ZH.k = (ZH.k || 0) + 1;
    zhDocs(function (d) { if (!d.__bizho) zhDoc(d); else zhSel(d); });
    if (ZH.k % 25 === 0) { ZH.T = ZH.T.filter(function (r) { return r.n.isConnected; }); ZH.A = ZH.A.filter(function (r) { return r.el.isConnected; }); ZH.F = ZH.F.filter(function (r) { return r.el.isConnected; }); }
    var now = Date.now(), n = 0; Object.keys(ZH.wait).slice(0, 600).forEach(function (k) { var w = ZH.wait[k]; if (ZH.fly[k]) return; if (w.hid) { if (n++ < 300) { var q = zhNear(w); if (q >= 1e8) delete ZH.wait[k]; else if (q < 1e7) { w.hid = 0; ZH.aiq.push(k); } } } else if (ZH.bad[k] && ZH.bad[k] <= now && ZH.tries[k] < 4) { delete ZH.bad[k]; ZH.aiq.push(k); } });
    if (ZH.aiq.length) zhAi(); if (ZH.wait && !ZH.t1 && Object.keys(ZH.wait).some(function (k) { return !ZH.wait[k].q && !ZH.fly[k]; })) zhSoon();
  }
  // the original (Chinese) words — for form memory and for matching the screen with vWork's own data
  function zhTC(el) { if (!el) return ""; if (!ZH.on || ZH.raw) return el.textContent || ""; var t = "", w = el.ownerDocument.createTreeWalker(el, 4, null, false), n; while ((n = w.nextNode())) t += n.__bizh && n.data === n.__bizh.e ? n.__bizh.z : n.data; return t; }
  function zhVal(el, a) { var r = el.__bizha && el.__bizha[a || "value"], c = a ? el.getAttribute(a) : el.value; return r && c === r.e && r.z != null ? r.z : c; }
  function zhOrig(s) { return (ZH.on && ZH.rev[zhKey(s)]) || s; }
  // ---- ❓ tap anything: what is it, what does it do?
  function zhExHook(d) { ["click", "mousedown", "mouseup", "pointerdown", "pointerup", "dblclick"].forEach(function (t) { d.addEventListener(t, function (e) { if (!ZH.ex) return; var hs = e.target && e.target.id === "__biai_host"; if (hs) return; e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); if (t === "click") zhPicked(zhPick(e.target)); }, true); }); }
  function zhExplain(v) { ZH.ex = !!v; zhDocs(function (d) { if (v) { if (!d.__bizho) { d.__bizho2 = d.__bizho2 || (zhExHook(d), 1); } d.documentElement.setAttribute("data-biai-ex", "1"); } else d.documentElement.removeAttribute("data-biai-ex"); }); }
  function zhIn(el) {   // the words inside one element, original and shown
    var w = el.ownerDocument.createTreeWalker(el, 4, null, false), n, c = 0, one = null, z = "", e = ""; while ((n = w.nextNode()) && c < 14) { if (!n.data.trim() || zhSkip(n.parentNode)) continue; c++; var r = n.__bizh && n.data === n.__bizh.e ? n.__bizh : null; if (r && !one) one = r; z += (r ? r.z : n.data).trim() + " "; e += n.data.trim() + " "; }
    z = z.trim(); e = e.trim(); if (!z) { var a = ["title", "placeholder", "aria-label", "value"].filter(function (x) { return x === "value" ? el.tagName === "INPUT" && /button|submit|reset/i.test(el.type) && el.value : el.getAttribute(x); })[0]; if (!a) return null; z = zhVal(el, a === "value" ? "" : a); e = a === "value" ? el.value : el.getAttribute(a); }
    if (one && c > 3) { z = one.z.trim(); e = one.e.trim(); } return z.length <= 400 ? { z: z, e: e } : null;
  }
  function zhHead(td) {   // the title of the column a cell is in
    var d = td.ownerDocument, m = String(td.className).match(/el-table_\d+_column_\d+/), th = m ? d.querySelector("th." + m[0]) : null; if (!th && td.getAttribute("colid")) th = d.querySelector('th[colid="' + td.getAttribute("colid") + '"]');
    if (!th) { var tb = td.closest("table"), i = [].indexOf.call(td.parentElement.children, td), hr = tb && tb.querySelector("thead tr:last-child"); if (!hr) { var bx = td.closest(".ant-table-wrapper,.ant-table,[class*=table]"); hr = bx && bx.querySelector("thead tr:last-child"); } th = hr && hr.children[i]; } return th ? zhIn(th) : null;
  }
  var ZICON = [[/btn-prev|page-prev|prev-page|pagination-prev/, "Previous page", "Shows the page before"], [/btn-next|page-next|next-page|pagination-next/, "Next page", "Shows the page after"], [/delete|remove|trash/, "Delete", "Removes this item", 2], [/edit|pen(cil)?\b/, "Edit", "Opens it so you can change it", 0], [/search|zoom-in/, "Search", "Finds what you typed"], [/refresh|reload|sync/, "Refresh", "Loads the page or list again"], [/download|export/, "Download", "Saves a file"], [/upload|import/, "Upload", "Sends a file", 1], [/setting|gear|\btool|config/, "Settings", "Changes how this page or list works"], [/full-?screen|expand/, "Full screen", "Makes it as large as the screen"], [/bell|notification/, "Notifications", "Messages for you"], [/user|avatar/, "Your account", "Profile, password, log out"], [/print/, "Print", "Opens the print window"], [/copy/, "Copy", "Copies the text"], [/calendar|date/, "Calendar", "Pick a date"], [/question|help|info/, "Help", "Shows an explanation"], [/more|ellipsis/, "More", "Shows the other actions"], [/close|circle-close/, "Close / clear", "Closes this, or empties the box"], [/plus|add/, "Add", "Adds a new one"], [/arrow-left|back/, "Back", "Goes back, or to the left"], [/arrow-right/, "Forward", "Opens it, or goes to the right"], [/arrow-(down|up)|caret|sort/, "Open / sort", "Opens the list, or sorts the column"], [/filter|funnel/, "Filter", "Shows only some of the rows"], [/view|eye/, "Look at it", "Shows the details"]];
  function zhIcon(el) {   // a button with only a picture on it
    var b = el.closest("button,.el-button,.ant-btn,[role=button],a,li") || el.closest(".el-input__icon,.el-icon,[class*=icon]"); if (!b || (b.textContent || "").trim().length > 1) return null; var c = b.className && b.className.baseVal == null ? b.className : ""; [].forEach.call(b.querySelectorAll("i,svg,span,use"), function (x) { c += " " + (x.getAttribute("class") || "") + " " + (x.getAttribute("href") || x.getAttribute("xlink:href") || x.getAttribute("data-icon") || ""); });
    var tt = b.getAttribute("title") || b.getAttribute("aria-label"); if (tt) return { z: zhVal(b, b.getAttribute("title") ? "title" : "aria-label"), e: tt, btn: true }; c = c.toLowerCase(); for (var i = 0; i < ZICON.length; i++) if (ZICON[i][0].test(c)) return { z: ZICON[i][1] + " (icon)", e: ZICON[i][1], btn: true, v: [ZICON[i][1], "btn", ZICON[i][2], ZICON[i][3] || 0, "rule"] }; return null;
  }
  function zhPick(t) {
    var el = t && t.nodeType === 1 ? t : t && t.parentElement, k = 0, r = null; if (!el) return null;
    r = /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) ? null : zhIcon(el);
    if (!r && /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && !/^(button|submit|reset)$/i.test(el.type)) { var fl = fmLabel(el) || zhVal(el, "placeholder") || ""; if (fl) { var fv = zhGet(zhKey(fl)); r = { z: fl, e: fv ? fv[0] : fl, box: 1 }; } }
    while (el && k++ < 5 && !r && (el.textContent || "").trim().length <= 400) { r = zhIn(el); if (!r) el = el.parentElement; } if (!r) return null;
    var td = t.closest && t.closest("td"), h = td ? zhHead(td) : null, v = zhGet(zhKey(r.z)), near = []; ZH.T.slice(0, 400).some(function (x) { var y = x.e.trim(); if (y.length < 30 && near.indexOf(y) < 0) near.push(y); return near.length >= 30; });
    r.v = r.v || v; r.near = near; r.btn = !!r.btn || !!(el && el.closest && el.closest("button,.el-button,.ant-btn,[role=button],a,input[type=button],input[type=submit]")); if (h && h.z !== r.z && !r.btn) { r.h = h; r.hv = zhGet(zhKey(h.z)); } r.title = readMeta(D).crumbs || D.title; return r;
  }
  function zhState() { if (!TOP) { try { W.top.postMessage({ biaiZhS: { n: ZH.T.length, w: Object.keys(ZH.wait).filter(function (k) { return !ZH.wait[k].hid; }).length, note: ZH.note } }, "*"); } catch (e) { } return; } clearTimeout(ZH.tp); ZH.tp = setTimeout(zhPill, 60); }
  function zhPicked(r) { if (!TOP) { if (r) try { W.top.postMessage({ biaiZhP: r }, "*"); } catch (e) { } return; } zhCard(r); }
  // ================================================================ 🛟 War Room — catches the message that just flashed by and works out the fix
  // Kept in this tab only (the last few minutes) and sent to BI only when the person taps "Find the fix". What a call sent is never kept.
  var WRB = ".el-message,.el-notification,.el-message-box,.ant-message-notice,.ant-notification-notice,.ant-modal-confirm,.vxe-modal--wrapper.type--alert,.vxe-modal--wrapper.type--message,.vxe-modal--wrapper.type--notification,.ivu-message-notice,.ivu-notice-notice,.ivu-modal-confirm,.layui-layer,.toast,.van-toast,.van-dialog,.n-message,.n-notification,.arco-message,.arco-notification,.swal2-popup,.weui-toast,.weui-dialog,[role=alertdialog]", WRF = ".el-form-item__error,.ant-form-item-explain-error,.has-error .ant-form-explain,.ivu-form-item-error-tip,.vxe-form--item-valid,.el-alert--error,.ant-alert-error,[role=alert]";
  var WR = { msgs: [], net: [], last: "", job: null };
  function wrKind(el, t) { var c = " " + (el.className && el.className.baseVal == null ? el.className : "") + " " + (el.innerHTML || "").slice(0, 600); return /error|danger|fail|close-circle|exception/i.test(c) ? "err" : /warn|exclamation/i.test(c) ? "warn" : /success|check-circle/i.test(c) ? "ok" : /失败|错误|异常|不能|无法|不存在|无权|超时|请先|重复|failed|error|invalid|not |denied|expired|exceed|timeout|unable|cannot|can't|already/i.test(t) ? "err" : "info"; }
  function wrAdd(t, k) {
    t = String(t || "").replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim().slice(0, 900); if (t.length < 2) return; var now = Date.now(); if (WR.msgs.some(function (m) { return m.t === t && now - m.at < 6000; })) return;
    if (!TOP) { try { W.top.postMessage({ biaiWrM: { t: t, k: k } }, "*"); } catch (e) { } return; }
    WR.msgs.unshift({ t: t, k: k, at: now }); WR.msgs.length = Math.min(WR.msgs.length, 12); wrTip(WR.msgs[0]);
  }
  function wrText(el) {   // the words of a message, line by line, without its buttons
    var L = [], w = el.ownerDocument.createTreeWalker(el, 4, null, false), n, last = null; while ((n = w.nextNode())) { var s = (n.__bizh && n.data === n.__bizh.e ? n.__bizh.z : n.data).replace(/\s+/g, " ").trim(), p = n.parentElement; if (!s || !p || p.closest("button,.el-button,.ant-btn,[class*=btns],.layui-layer-btn,.layui-layer-setwin,style,script")) continue; if (last === p) L[L.length - 1] += " " + s; else L.push(s); last = p; }
    if (L.length > 1 && /^(提示|温馨提示|消息|通知|警告|错误|信息|tips?|notice|message|warning|error|info)$/i.test(L[0])) L.shift(); return L.join("\n");
  }
  function wrSeen(el) {
    if (!el || !el.isConnected) return; if (!vis(el)) { el.__biwt = ""; return; } var t = wrText(el); if (!t || el.__biwt === t) return; el.__biwt = t;
    var ask = el.matches(".el-message-box,.ant-modal-confirm,.vxe-modal--wrapper,.layui-layer,.van-dialog,.swal2-popup,.weui-dialog,.ivu-modal-confirm,[role=alertdialog]") && [].filter.call(el.querySelectorAll("button,.layui-layer-btn a,.weui-dialog__btn"), function (b) { return tx(b) && vis(b); }).length > 1; wrAdd(t, ask ? "ask" : wrKind(el, t));
  }
  function wrScan() { sameDocs(D, 0).forEach(function (d) { wrDoc(d); [].slice.call(d.querySelectorAll(WRB), 0, 12).forEach(wrSeen); }); }   // message boxes that are only shown again, not added
  function wrDoc(d) {
    if (d.__biwro) return; d.__biwro = 1; var de = d.documentElement; if (!de) return;
    try { new ((d.defaultView || W).MutationObserver || MutationObserver)(function (L) { L.forEach(function (m) { [].forEach.call(m.addedNodes, function (n) { if (n.nodeType !== 1 || n.id === "__biai_host") return; var hit = n.matches && n.matches(WRB) ? [n] : n.querySelectorAll && n.children.length ? [].slice.call(n.querySelectorAll(WRB), 0, 4) : []; hit.forEach(function (x) { setTimeout(function () { wrSeen(x); }, 160); setTimeout(function () { wrSeen(x); }, 900); }); }); }); }).observe(de, { childList: true, subtree: true }); } catch (e) { }
    // the browser's own alert box and the calls the page makes
    var w = d.defaultView; if (w && !EXT) { try { if (!w.__biAl) { w.__biAl = w.alert; w.alert = function (m) { try { wrAdd(String(m), "err"); } catch (e) { } return w.__biAl.apply(w, arguments); }; } } catch (e) { } wrNet(w); }
  }
  // a call that failed: address, code, message and trace number — what the China team asks for first. Nothing that was sent is kept.
  function wrFail(url, how, http, text, hd) {
    var u = String(url || ""); if (/\/api\/(auth|mcp)|netlify\.app|\.(js|css|png|jpe?g|gif|svg|woff2?|map)(\?|$)/i.test(u)) return; var j = null; try { if (text && text.length < 300000 && /^\s*\{/.test(text)) j = JSON.parse(text); } catch (e) { }
    var pick = function (o, ks) { for (var i = 0; i < ks.length; i++) if (o && o[ks[i]] != null && typeof o[ks[i]] !== "object" && String(o[ks[i]]) !== "") return String(o[ks[i]]); return ""; }, H = j && j.head && typeof j.head === "object" ? j.head : j && j.result && typeof j.result === "object" && !Array.isArray(j.result) && (j.result.code != null || j.result.msg) ? j.result : null;
    var code = pick(j, ["code", "errCode", "errorCode", "retCode", "resultCode", "status", "stat"]) || pick(H, ["code", "errorCode"]), ms = pick(j, ["msg", "message", "errMsg", "errorMsg", "errorMessage", "retMsg", "resultMsg", "desc", "error"]) || pick(H, ["msg", "message", "errorDescription"]), okc = /^(0+|1|200|20000|success|ok|true|s)$/i.test(code) || !code;
    var bad = http >= 400 || http === 0 || (j && (j.success === false || j.ok === false || (!okc && ms))); if (!bad) return;
    var tr = pick(j, ["traceId", "trace_id", "requestId", "request_id", "tid"]) || ((String(hd || "").match(/^(?:x-)?(?:b3-)?(?:trace-?id|request-?id|eagleeye-traceid)\s*:\s*(\S+)/im) || [])[1] || ""), p = u; try { var a = new URL(u, location.href); p = a.host + a.pathname; } catch (e) { p = u.split("?")[0]; }
    var x = { u: p.slice(0, 200), how: String(how || "GET").toUpperCase(), http: http, code: code.slice(0, 40), m: ms.slice(0, 500), tr: tr.slice(0, 80), at: Date.now() }; if (WR.net.some(function (y) { return y.u === x.u && y.code === x.code && y.m === x.m && x.at - y.at < 5000; })) return; if (!TOP) { try { W.top.postMessage({ biaiWrN: x }, "*"); } catch (e) { } return; } WR.net.unshift(x); WR.net.length = Math.min(WR.net.length, 10);
  }
  function wrNet(w) {
    if (w.__biErrHook) return; w.__biErrHook = 1;
    try { var P = w.XMLHttpRequest.prototype, o0 = P.open, s0 = P.send; P.open = function (m, u) { try { this.__biE = { m: m, u: u }; } catch (e) { } return o0.apply(this, arguments); }; P.send = function () { var x = this; try { x.addEventListener("loadend", function () { try { var i = x.__biE || {}, t = ""; if (!x.responseType || x.responseType === "text") t = x.responseText; else if (x.responseType === "json") t = JSON.stringify(x.response || ""); if (x.status === 0 && x.__biAb) return; wrFail(x.responseURL || i.u, i.m, x.status, t, x.getAllResponseHeaders()); } catch (e) { } }); x.addEventListener("abort", function () { x.__biAb = 1; }); } catch (e) { } return s0.apply(this, arguments); }; } catch (e) { }
    try { if (w.fetch) { var f0 = w.fetch; w.fetch = function (a, b) { var u = typeof a === "string" ? a : a && a.url || String(a), m = (b && b.method) || (a && a.method) || "GET"; return f0.apply(this, arguments).then(function (r) { try { var ct = r.headers.get("content-type") || ""; if (r.status >= 400 || /json/i.test(ct)) { var hs = ""; r.headers.forEach(function (v, k) { hs += k + ": " + v + "\n"; }); r.clone().text().then(function (t) { wrFail(r.url || u, m, r.status, t, hs); }).catch(function () { }); } } catch (e) { } return r; }, function (e) { if (!(e && e.name === "AbortError")) try { wrFail(u, m, 0, "", ""); } catch (x) { } throw e; }); }; } } catch (e) { }
  }
  if (!TOP) {   // inside a report window: hand over what is here, nothing else
    W.addEventListener("message", function (e) {
      var d = e.data; if (!d) return;
      if (d.biaiSnap) { try { var s2 = snapDoc(D); e.source.postMessage({ biaiSnapR: d.biaiSnap, snap: s2 }, "*"); } catch (x) { } }
      if (d.biaiQuery) { var qb = queryBtn(D); if (qb) tap(qb); }
      // 🀄 English on this page: the main page switches it on here and does the asking (this window never holds the BI login)
      if (d.biaiZh && e.source === W.top) { var zs = d.biaiZh; ZH.par = e.source; ZH.po = e.origin && e.origin !== "null" ? e.origin : "*"; if (!ZH.ask) ZH.ask = function (items, o, cb) { var id = "z" + Date.now() + Math.random(); ZH.cb[id] = cb; ZH.par.postMessage({ biaiZhT: id, items: items, o: o, title: D.title }, ZH.po || "*"); setTimeout(function () { if (ZH.cb[id]) { delete ZH.cb[id]; cb(null); } }, 60000); }; if (zs.on && !ZH.on) zhStart(); else if (!zs.on && ZH.on) zhStop(); if (ZH.on && ZH.raw !== !!zs.raw) zhRaw(!!zs.raw); if (ZH.ex !== !!zs.ex) zhExplain(!!zs.ex); }
      if (d.biaiZhR && e.source === W.top && ZH.cb[d.biaiZhR]) { var zc = ZH.cb[d.biaiZhR]; delete ZH.cb[d.biaiZhR]; zc(d.r); }
      if (d.biaiZhFix && e.source === W.top) { ZH.mem[d.biaiZhFix.k] = d.biaiZhFix.v; if (ZH.on && !ZH.raw) { zhRaw(true); zhRaw(false); } }
      if (d.biaiWrOn && e.source === W.top && !WR.on) { WR.on = 1; wrScan(); setInterval(wrScan, 1500); }
      if (d.biaiFetch) { var sr = e.source; fetchHere(d.biaiFetch).then(function (f) { sr.postMessage({ biaiFetchR: d.rid, file: f }, "*"); }, function (x) { sr.postMessage({ biaiFetchR: d.rid, err: String(x && x.message || x) }, "*"); }); }
      if (d.biaiAll) { var src = e.source; (function (say) { return netAll(say, true).then(function (t) { return t && t.rows.length ? t : readAllDoc(D, say); }); })(function (m) { try { src.postMessage({ biaiAllP: d.biaiAll, msg: m }, "*"); } catch (x) { } }).then(function (t) { src.postMessage({ biaiAllR: d.biaiAll, table: t }, "*"); }, function () { src.postMessage({ biaiAllR: d.biaiAll, table: null }, "*"); }); }
    });
    W.__biAiRun = function () { return JSON.stringify({ s: "wait" }); };
    return;
  }

  // 📎 get an attachment's bytes: helper (computer) → background; app → this page, else the report window it came from
  function fetchFile(a) {
    if (XS) return new Promise(function (res, rej) { xmsg({ t: "aifetch", url: a.url }, function (r) { if (r && r.ok) res(r); else rej(new Error(r && r.error || "couldn't download")); }); });
    return fetchHere(a.url).catch(function (err) {
      var fr = crossFrames().filter(function (f) { try { return new URL(f.src).origin === a.origin; } catch (x) { return false; } })[0];
      if (!fr) throw err;
      return new Promise(function (res, rej) { var rid = "f" + Date.now() + Math.random(); function on(e) { var d = e.data; if (!d || d.biaiFetchR !== rid) return; W.removeEventListener("message", on); if (d.file) res(d.file); else rej(new Error(d.err)); } W.addEventListener("message", on); fr.contentWindow.postMessage({ biaiFetch: a.url, rid: rid }, "*"); setTimeout(function () { W.removeEventListener("message", on); rej(new Error("timed out")); }, 20000); });
    });
  }
  function readFiles(atts, say) {
    var list = atts.slice(0, 5), out = [], i = 0;
    return (function next() {
      if (i >= list.length) return Promise.resolve(out);
      var a = list[i++]; say("📎 Reading attachment " + i + " of " + list.length + ": " + a.name + "…");
      return fetchFile(a).then(function (f) { out.push({ name: f.name || a.name, mime: f.mime, b64: f.b64 }); }, function (e) { out.push({ name: a.name, mime: "", b64: "", err: e.message }); }).then(next);
    })();
  }
  var ATT = true;
  // ================================================================ talking to the BI server
  var LASTP = null, CFG = { tok: "", api: DEF_API, name: "", prompts: [], modes: null, logic: [] }, HIST = [], BUSY = false, FULL = null, ALL = true;
  try { ALL = localStorage.getItem("__biai_all") !== "0"; } catch (e) { }
  function call(body) {
    body = Object.assign({ app: "admin", tok: CFG.tok, pv: PV + (EXT ? "-ext" : RELAY ? "-live" : "-app") }, body);
    if (RELAY) return new Promise(function (res) { xmsg({ t: "aicall", api: CFG.api, body: body }, function (r) { res(r || { ok: false, error: "The helper didn't answer — reload this page." }); }); });
    if (EXT) return new Promise(function (res) { try { chrome.runtime.sendMessage({ t: "aicall", api: CFG.api, body: body }, function (r) { res(r || { ok: false, error: (chrome.runtime.lastError && chrome.runtime.lastError.message) || "The helper didn't answer — reload this page." }); }); } catch (e) { res({ ok: false, error: "The helper was updated — reload this page." }); } });
    return fetch(CFG.api, { method: "POST", headers: { "content-type": "application/json", "x-bi-app": "1" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return { ok: false, error: "Server error " + r.status }; }); })
      .catch(function () { return { ok: false, error: "No connection to the BI server." }; });
  }
  function ping() { if (!CFG.tok) return; call({ action: "vai-p-ping" }).then(function (r) { if (r.ok) { CFG.name = r.name || ""; CFG.prompts = r.prompts || []; CFG.modes = r.modes || null; CFG.logic = r.logic || []; CFG.sites = r.sites || []; if (R && mySite()) { var ms0 = q(".ms"); if (ms0 && ms0.children.length <= 1) ms0.innerHTML = ""; } chips(); hello(); } else if (r.needTok) { CFG.tok = ""; hello(r.error); } }); }

  // ================================================================ the panel (shadow DOM, so vWork's styles don't touch it)
  var host, R, open = false, VIEWK = "chat", MORE = false;
  var CSS = ":host{all:initial}*{box-sizing:border-box;font-family:Inter,Segoe UI,Roboto,Arial,sans-serif}" +
    ".fab{position:fixed;right:18px;bottom:22px;width:54px;height:54px;border-radius:50%;border:0;cursor:pointer;z-index:2147483646;color:#fff;font-size:24px;background:linear-gradient(135deg,#5B5BF7,#A84BF5);box-shadow:0 6px 22px rgba(80,60,200,.45);display:flex;align-items:center;justify-content:center}" +
    ".fab:active{transform:scale(.94)}.fab small{position:absolute;bottom:-16px;font-size:10px;font-weight:800;color:#4b3fd1;background:#fff;border-radius:99px;padding:1px 6px;box-shadow:0 1px 4px rgba(0,0,0,.15)}" +
    ".pan{position:fixed;right:14px;bottom:86px;width:min(460px,calc(100vw - 20px));height:min(700px,calc(100vh - 100px));background:#fff;border-radius:18px;box-shadow:0 12px 48px rgba(20,24,60,.28);z-index:2147483647;display:none;flex-direction:column;overflow:hidden;color:#151833;font-size:14px}" +
    ".pan.on{display:flex}.hd{background:linear-gradient(135deg,#3C3CD6,#8E3BE8);color:#fff;padding:11px 12px;display:flex;gap:8px;align-items:center}.hd b{font-size:15px}.hd .pg{font-size:11.5px;opacity:.85;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.hd .tt{flex:1;min-width:0}" +
    ".x{border:0;background:rgba(255,255,255,.18);color:#fff;border-radius:10px;min-width:30px;height:30px;cursor:pointer;font-size:14px;padding:0 6px}" +
    ".tb{display:flex;gap:4px;padding:8px 10px 0;align-items:center}.tb button{border:0;background:#F1F1FA;border-radius:99px;padding:6px 12px;font-size:12.5px;font-weight:800;cursor:pointer;color:#3a3e6e}.tb button.on{background:#3C3CD6;color:#fff}.tb label{margin-left:auto;font-size:12px;font-weight:700;color:#3a3e6e;display:flex;gap:5px;align-items:center;cursor:pointer}" +
    ".ch{display:flex;gap:6px;flex-wrap:wrap;padding:8px 10px 2px;max-height:190px;overflow:auto}.ch button{border:1px solid #E2E4F2;background:#F6F6FE;color:#2b2f6a;border-radius:99px;padding:6px 10px;font-size:12px;font-weight:700;cursor:pointer}.ch button.my{background:#FFF7E6;border-color:#F4DDAA;color:#7a5200}.ch button.mo{background:#fff;border-style:dashed}" +
    ".lg{padding:8px 10px;overflow:auto;flex:1;background:#FAFAFE}.lg .it{background:#fff;border:1px solid #ECEDF5;border-radius:12px;padding:9px 11px;margin-bottom:7px;cursor:pointer}.lg .it b{font-size:13px}.lg .it div{font-size:11.5px;color:#6a6f8f;margin-top:2px}.lg .it code{font-size:11px;background:#F1F1FA;border-radius:6px;padding:1px 5px;color:#3C3CD6}" +
    ".lg .fm{background:#fff;border:1px solid #DAD7FF;border-radius:12px;padding:10px}.lg select,.lg input{width:100%;border:1px solid #DADCEB;border-radius:9px;padding:7px 9px;font-size:13px;margin-top:4px;background:#fff}.lg .lb{font-size:11.5px;font-weight:700;color:#3a3e6e;margin-top:8px}.lg .go{margin-top:10px;width:100%;border:0;border-radius:10px;background:#4B3FD1;color:#fff;font-weight:800;padding:10px;cursor:pointer;font-size:14px}.lg .bk{border:0;background:none;color:#4B3FD1;font-weight:800;cursor:pointer;padding:0 0 6px;font-size:12.5px}" +
    ".ms{flex:1;overflow:auto;padding:8px 12px 12px;display:flex;flex-direction:column;gap:10px;background:#FAFAFE}" +
    ".m{border-radius:14px;padding:10px 12px;line-height:1.45;font-size:13.5px;max-width:100%;word-wrap:break-word}.m.u{background:#EDEBFF;align-self:flex-end;max-width:85%}.m.a{background:#fff;border:1px solid #ECEDF5}.m.n{background:#FFF8E6;font-size:12.5px;color:#6b5200}.m.e{background:#FDECEC;color:#8c1d18;font-size:12.5px}" +
    ".m ul{margin:4px 0 4px 18px;padding:0}.m p{margin:4px 0}.m h4{margin:4px 0;font-size:13.5px}.m .ac{display:flex;gap:6px;margin-top:8px;flex-wrap:wrap}.m .ac button{border:0;background:#F1F2F9;border-radius:8px;padding:5px 9px;font-size:12px;cursor:pointer;font-weight:700;color:#333}" +
    ".m table{border-collapse:collapse;font-size:11.5px;margin-top:6px;width:100%}.m td,.m th{border:1px solid #E6E7F2;padding:3px 5px;text-align:left}.m th{background:#F1F0FF}.m .tw{overflow:auto;max-height:260px}" +
    ".m pre.sq{background:#0F172A;color:#E2E8F0;border-radius:10px;padding:10px;font:12px/1.45 Consolas,Menlo,monospace;white-space:pre-wrap;overflow:auto;max-height:340px;margin:6px 0}.m .cps{border:0;background:#EEF2FF;color:#3730A3;border-radius:8px;padding:4px 9px;font-size:12px;font-weight:800;cursor:pointer;margin-bottom:6px}" +
    ".rd{font-size:11.5px;color:#6a6f8f;padding:2px 12px 6px}.in{display:flex;gap:8px;padding:10px 12px;border-top:1px solid #EEF0F6;background:#fff}" +
    ".in textarea{flex:1;resize:none;border:1px solid #DADCEB;border-radius:12px;padding:9px 11px;font-size:13.5px;height:44px;max-height:120px;outline:none}.in textarea:focus{border-color:#7a6cf5}" +
    ".in button{border:0;border-radius:12px;background:#4B3FD1;color:#fff;font-weight:800;padding:0 14px;cursor:pointer;font-size:14px}.in button:disabled{opacity:.5}" +
    ".in .dob{background:#EEF0FF;color:#3C3CD6;padding:0 10px;font-size:13px}.in .dob.on{background:#16A34A;color:#fff}.cf{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}.cf button{border:0;border-radius:99px;padding:6px 11px;font-weight:800;font-size:12.5px;cursor:pointer;background:#EEF0FF;color:#3C3CD6}.cf .y{background:#16A34A;color:#fff}.cf .s{background:#FDECEC;color:#B42318}" +
    ".dots{display:inline-block;width:40px}.dots i{display:inline-block;width:6px;height:6px;border-radius:50%;background:#8a80f0;margin-right:4px;animation:b 1s infinite}.dots i:nth-child(2){animation-delay:.15s}.dots i:nth-child(3){animation-delay:.3s}@keyframes b{0%,100%{opacity:.25}50%{opacity:1}}";
  var CSS2 = ".zhp{position:fixed;left:12px;bottom:22px;z-index:2147483645;background:#1F2347;color:#fff;border-radius:99px;padding:6px 8px 6px 13px;font-size:12.5px;font-weight:700;display:flex;gap:6px;align-items:center;box-shadow:0 6px 18px rgba(0,0,0,.28);max-width:calc(100vw - 24px)}.zhp span{white-space:nowrap}.zhp button{border:0;border-radius:99px;min-width:30px;height:28px;padding:0 9px;background:rgba(255,255,255,.17);color:#fff;font-weight:800;font-size:12.5px;cursor:pointer}.zhp button.on,.zhp button[data-z=on]{background:#FFB74D;color:#1B1F3B}.zhp em{font-style:normal;font-size:11px;opacity:.85;white-space:nowrap}.zhp .sp{display:inline-block;width:10px;height:10px;border-radius:50%;border:2px solid rgba(255,255,255,.35);border-top-color:#fff;animation:zs .8s linear infinite;vertical-align:-1px}@keyframes zs{to{transform:rotate(360deg)}}" +
    ".zhc,.wrt{position:fixed;z-index:2147483647;background:#fff;color:#151833;border-radius:16px;box-shadow:0 12px 40px rgba(20,24,60,.3);padding:12px 14px;font-size:13.5px;line-height:1.45;max-height:62vh;overflow:auto}.zhc{left:12px;bottom:66px;width:min(370px,calc(100vw - 24px))}.wrt{right:14px;bottom:92px;width:min(350px,calc(100vw - 28px));border-left:5px solid #8b90b5}.wrt.up{bottom:auto;top:14px}.wrt.err{border-left-color:#D92D20}.wrt.warn{border-left-color:#F79009}.wrt.ok{border-left-color:#16A34A}.wt{font-weight:700;padding-right:26px;word-break:break-word}" +
    ".cx{float:right;border:0;background:#F1F2F9;border-radius:9px;width:28px;height:28px;cursor:pointer;font-size:12px;color:#3a3e6e}.zt{font-size:16px;font-weight:800}.zo{font-size:13px;color:#6a6f8f;margin-top:1px;word-break:break-word}.zk{display:flex;gap:6px;flex-wrap:wrap;margin:7px 0 2px}.zk:empty{display:none}.zk span{background:#F1F1FA;border-radius:99px;padding:3px 9px;font-size:11.5px;font-weight:700;color:#3a3e6e}.zk .r0{background:#E7F6EC;color:#12703A}.zk .r1{background:#FFF3DC;color:#7a5200}.zk .r2{background:#FDECEC;color:#8c1d18}.zd{margin-top:6px}.zd p{margin:4px 0}.zx{color:#8c1d18;font-size:12.5px}.zg{color:#12703A;font-weight:700}" +
    ".zhc .ac,.wrt .ac{display:flex;gap:6px;margin-top:9px;flex-wrap:wrap}.zhc .ac button,.wrt .ac button{border:0;background:#F1F2F9;border-radius:9px;padding:7px 11px;font-size:12.5px;cursor:pointer;font-weight:700;color:#2b2f6a}.zhc .ac .sv,.wrt .ac .gx,.wrb .ac .gx{background:#4B3FD1!important;color:#fff!important}.zi{flex:1;min-width:140px;border:1px solid #DADCEB;border-radius:9px;padding:7px 9px;font-size:13.5px}" +
    ".wl{margin:7px 0}.wi{display:flex;gap:8px;align-items:flex-start;border:1px solid #F3D3D0;background:#FFF7F6;border-radius:10px;padding:7px 9px;margin-bottom:6px;font-size:12.5px;word-break:break-word}.wi>div{flex:1;min-width:0}.wi button{border:0;background:none;cursor:pointer;color:#8b90b5;font-size:13px;padding:2px 4px}.we{color:#12703A;font-weight:700}.wq{width:100%;border:1px solid #DADCEB;border-radius:10px;padding:8px 10px;font-size:13.5px;resize:vertical}.wsc{display:flex;gap:6px;align-items:center;font-size:12px;color:#3a3e6e;margin-top:6px}.wbar{height:5px;border-radius:9px;background:#ECEDF5;margin-top:8px;overflow:hidden}.wbar i{display:block;height:100%;background:#6C5CE7;transition:width .5s}" +
    ".ws{border-radius:99px;padding:2px 8px;font-size:11px;font-weight:800;white-space:nowrap}.ws.g{background:#E7F6EC;color:#12703A}.ws.y{background:#FFF3DC;color:#7a5200}.ws.o{background:#F1F1FA;color:#3a3e6e}.wh{color:#6a6f8f;font-size:12px}.wn{font-size:12px;color:#6b5200}.m ol{margin:4px 0 4px 20px;padding:0}.m ol li{margin:3px 0}.ch button.zon{background:#1F2347;border-color:#1F2347;color:#fff}@media(max-width:700px){.zhp{bottom:72px}.zhc{bottom:116px}.wrt{bottom:116px}.wrt.up{bottom:auto}}";
  function esc(x) { return String(x == null ? "" : x).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function md(t) {
    var L = esc(t).split("\n"), h = "", inL = false, tb = null, code = null;
    function flushT() { if (!tb) return; h += '<div class="tw"><table>' + tb.map(function (r, i) { return "<tr>" + r.map(function (c) { return (i ? "<td>" : "<th>") + c + (i ? "</td>" : "</th>"); }).join("") + "</tr>"; }).join("") + "</table></div>"; tb = null; }
    L.forEach(function (l) {
      if (/^\s*```/.test(l)) { if (code) { h += '<pre class="sq">' + code.join("\n") + '</pre><button class="cps">📋 Copy SQL</button>'; code = null; } else { flushT(); if (inL) { h += "</ul>"; inL = false; } code = []; } return; }
      if (code) { code.push(l); return; }
      if (/^\s*\|.*\|\s*$/.test(l)) { if (/^\s*\|[\s:|-]+\|\s*$/.test(l)) return; if (inL) { h += "</ul>"; inL = false; } (tb = tb || []).push(l.trim().replace(/^\||\|$/g, "").split("|").map(function (c) { return c.trim().replace(/\*\*(.+?)\*\*/g, "<b>$1</b>"); })); return; }
      flushT();
      var b = l.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>"), hh = b.match(/^#{1,4}\s*(.+)$/);
      if (hh) { if (inL) { h += "</ul>"; inL = false; } h += "<h4>" + hh[1] + "</h4>"; return; }
      var m = b.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)$/);
      if (m) { if (!inL) { h += "<ul>"; inL = true; } h += "<li>" + m[1] + "</li>"; return; }
      if (inL) { h += "</ul>"; inL = false; }
      h += b.trim() ? "<p>" + b + "</p>" : "";
    });
    flushT();
    return h + (inL ? "</ul>" : "");
  }
  function q(s) { return R.querySelector(s); }
  var BASE = [["sum", "📝 Summarise"], ["ins", "💡 Insights & actions"], ["top", "🏆 Top / bottom"], ["wa", "💬 vChat / WhatsApp message"], ["exp", "❓ Explain this screen"], ["mail", "✉️ Email draft"]];
  function build() {
    if (host && D.body && D.body.contains(host)) return;
    host = D.createElement("div"); host.id = "__biai_host";
    (D.body || D.documentElement).appendChild(host);
    R = host.attachShadow ? host.attachShadow({ mode: "open" }) : host;
    R.innerHTML = "<style>" + CSS + CSS2 + "</style>" +
      '<button class="fab" title="vWork AI">✨<small>AI</small></button>' +
      '<div class="pan"><div class="hd"><div class="tt"><b>✨ vWork AI</b><div class="pg"></div></div><button class="x" data-k="new" title="New chat">↺</button><button class="x" data-k="close" title="Close">✕</button></div>' +
      '<div class="tb"><button data-v="chat" class="on">💬 Ask</button><button data-v="fx">🧮 Formulas</button><label title="Turn the report\'s pages (or scroll the list) and read every row before answering"><input type="checkbox" class="all"> 📚 All pages</label><button data-v="save" title="Save this report for the 🌅 Morning Autopilot">⭐</button><button data-v="keep" title="Read the table → BI app: this page, all pages or pages from–to (view, Excel, analysis, dashboard in BI)">📥</button><button data-v="file" title="Add an Excel / CSV / PDF file to read (e.g. the file you exported from vWork)">📂</button><input type="file" class="pickf" accept=".xlsx,.xls,.csv,.pdf,.docx,.txt,image/*" multiple style="display:none"><label class="atl" style="margin-left:6px;display:none" title="Download and read the files attached on this page (Excel, Word, PDF, pictures) — up to 5"><input type="checkbox" class="att" checked> <span>📎</span></label></div>' +
      '<div class="ch"></div><div class="rd"></div><div class="ms"></div><div class="lg" style="display:none"></div>' +
      '<div class="in"><button class="ffb" title="📝 Fill this form with my info (BI → ✨ vWork AI → 📝 Form filler → 🪪 My info) — never submits" style="border:0;background:#FFF2D9;border-radius:10px;cursor:pointer;font-size:16px;padding:0 8px;margin-right:4px">📝</button><button class="dob" title="🤖 Do it: the AI works this screen for you — click, type, choose, next page, export">🤖</button><textarea placeholder="Ask about this report… e.g. Which state is lowest?"></textarea><button class="snd">Ask</button></div></div>';
    q(".fab").onclick = function () { toggle(); };
    q('[data-k="close"]').onclick = function () { toggle(false); };
    q('[data-k="new"]').onclick = function () { HIST = []; FULL = null; q(".ms").innerHTML = ""; hello(); readInfo(); };
    q(".att").onchange = function () { ATT = this.checked; };
    q(".rd").style.cursor = "pointer"; q(".rd").title = "Tap for a data check"; q(".rd").onclick = function () {   // 🔎 what the AI sees of vWork's data — send a screenshot of this if reading goes wrong
      var fr = 0, hooked = 0; try { sameDocs(D, 0).forEach(function (d) { fr++; if (d.defaultView && d.defaultView.__biaiNet) hooked++; }); } catch (e) { }
      var L = ["🔎 Data check", "vWork total on screen: " + (domTotal() || "—") + " · windows " + fr + " (watched " + (EXT ? "by helper" : RELAY ? "live panel " + PV + " · helper " + (RELAY.v || "?") : hooked) + ") · other-site windows " + crossFrames().length, "Last reading: " + (NETWHY || "—") + (FULL ? " · " + FULL.rows.length + " rows (" + FULL.how + ")" : "")];
      CAPS.slice(0, 6).forEach(function (r, i) { L.push((i + 1) + ". " + r.method + " …" + String(r.url).split("?")[0].slice(-45) + " · " + r.n + " rows · total " + (r.total == null ? "?" : r.total) + " · fields " + (r.keys || []).slice(0, 5).join(",") + " · page fields " + (function () { try { var P = planOf(r); return P ? P.kind + ":" + ["pg", "sz", "of"].map(function (k) { return P.k[k] ? (P.k[k].k || k) + "=" + P.k[k].v : ""; }).filter(Boolean).join(",") : "none"; } catch (e) { return "?"; } })()); });
      if (!CAPS.length) L.push("No vWork data copy yet — press Query / refresh, then tap here again.");
      L.push("Exports: " + (EXPORTS.length ? EXPORTS.map(function (f) { return f.name; }).join(", ") : "none caught")); NETLOG.slice(-8).forEach(function (x) { L.push("· " + x); });
      msg("n", L.map(esc).join("<br>"), true);
    };
    q(".all").checked = ALL; q(".all").onchange = function () { ALL = this.checked; FULL = null; try { localStorage.setItem("__biai_all", ALL ? "1" : "0"); } catch (e) { } readInfo(); };
    [].forEach.call(R.querySelectorAll(".tb button"), function (b) { b.onclick = function () { if (b.dataset.v === "save") return saveRep(); if (b.dataset.v === "keep") return tableMenu(); if (b.dataset.v === "file") return q(".pickf").click(); view(b.dataset.v); }; });
    q(".pickf").onchange = function () { var fs = [].slice.call(this.files, 0, 4); this.value = ""; fs.forEach(function (f) { if (f.size > 8e6) return msg("e", f.name + " is too big (max 8 MB)"); var r = new FileReader(); r.onload = function () { addExport({ name: f.name, mime: f.type, b64: String(r.result).split(",")[1], at: Date.now(), how: "picked" }); }; r.readAsDataURL(f); }); };
    q(".in .snd").onclick = function () { var v = q("textarea").value.trim(); if (!v) return; q("textarea").value = ""; if (DOMODE || ACT_RX.test(v)) act(v); else go("ask", v); };
    q(".in .ffb").onclick = function () { act("📝 Fill this form with my info — don't submit"); };
    q(".in .dob").onclick = function () { DOMODE = !DOMODE; this.classList.toggle("on", DOMODE); q(".in .snd").textContent = DOMODE ? "Do it" : "Ask"; q("textarea").placeholder = DOMODE ? "Tell me what to do… e.g. Export 5 pages to Excel · Open Sales report and filter Bihar" : "Ask about this report… e.g. Which state is lowest?"; q("textarea").focus(); };
    q("textarea").onkeydown = function (e) { e.stopPropagation(); if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); q(".in .snd").click(); } };
    q("textarea").onkeyup = q("textarea").onkeypress = function (e) { e.stopPropagation(); };
    chips(); hello();
    try { fmStart(); } catch (e) { try { console.warn("biai fm", e); } catch (e2) { } }   // 💾 form memory
    if (!WR.on) { WR.on = 1; try { zhAuto(); wrScan(); } catch (e) { } setInterval(function () { try { wrScan(); crossFrames().forEach(function (f) { f.contentWindow.postMessage({ biaiWrOn: 1 }, "*"); }); } catch (e) { } }, 1500); } else if (ZH.on || ZH.offer) zhPill();
  }
  // ================================================================ 💾 Form memory — remembers what you type in any form (every field, every page)
  // and fills it all back in one tap when the site freezes / errors / logs you out. Never submits. Passwords, OTP, captcha and files are never kept;
  // Aadhaar / PAN / bank / card numbers stay only on this device (not sent to BI).
  var FMX = /pass(word)?|otp|captcha|verif\w*\s*code|cvv|\bpin\b|验证码/i, FML = /aadha?ar|\buid\b|\bpan\b|pan\s*(no|number|card)|account\s*(no|number)|a\/c|ifsc|card\s*(no|number)|upi/i;
  var FM = { host: location.hostname, f: null, rec: false, t: 0, up: 0, n: 0 };
  function fmLabel(el) {
    var d = el.ownerDocument, t = "";
    try { if (el.id) { var l = d.querySelector('label[for="' + (W.CSS && CSS.escape ? CSS.escape(el.id) : el.id) + '"]'); if (l) t = zhTC(l); } } catch (e) { }
    if (!t && el.getAttribute("aria-label")) t = el.getAttribute("aria-label");
    if (!t && el.getAttribute("aria-labelledby")) { var lb = d.getElementById(el.getAttribute("aria-labelledby").split(" ")[0]); if (lb) t = zhTC(lb); }
    if (!t) { var pl = el.closest("label"); if (pl) t = zhTC(pl); }
    if (!t) { var p = el, k = 0; while (p && k++ < 4 && !t) { var pr = p.previousElementSibling; while (pr && !t) { var tx = zhTC(pr).trim(); if (tx && tx.length < 80 && !pr.querySelector("input,select,textarea")) t = tx; pr = pr.previousElementSibling; } p = p.parentElement; } }
    return String(t || zhVal(el, "placeholder") || zhVal(el, "title") || "").replace(/\s+/g, " ").replace(/[*:：]+\s*$/, "").trim().slice(0, 120);
  }
  function fmTyp(el) { var tg = el.tagName.toLowerCase(); return tg === "input" ? String(el.type || "text").toLowerCase() : tg; }
  function fmFields() {   // every fillable field on the page (all same-site frames)
    var out = [];
    sameDocs(D, 0).forEach(function (d) { [].forEach.call(d.querySelectorAll("input,select,textarea,[contenteditable=true]"), function (el) {
      if (host && (el === host || (host.contains && host.contains(el)))) return;
      var ty = el.isContentEditable && !/input|select|textarea/i.test(el.tagName) ? "rich" : fmTyp(el); if (/^(hidden|submit|button|reset|image|file|password)$/.test(ty)) return;
      if (!vis(el) && !/radio|checkbox/.test(ty)) return;
      var lab = fmLabel(el), nm = el.getAttribute("name") || "", id = /\d{5,}|^:r|mui-|react-select/i.test(el.id || "") ? "" : (el.id || "");
      if (FMX.test(lab + " " + nm + " " + id + " " + (el.autocomplete || ""))) return;
      out.push({ el: el, ty: ty, lab: lab, nm: nm, id: id, ph: zhVal(el, "placeholder") || "" });
    }); });
    var seen = {}; out.forEach(function (f) { var b = [f.ty === "radio" ? "radio" : f.ty, f.nm, f.id, f.lab || f.ph].join("|"); seen[b] = (seen[b] || 0) + 1; f.k = b + (f.ty === "radio" || f.ty === "checkbox" && f.nm ? "" : "#" + seen[b]); if (f.ty === "checkbox") f.k = b + "|" + (f.el.value || "") + "#" + seen[b]; });
    return out;
  }
  function fmVal(f) {
    var el = f.el;
    if (f.ty === "select") { var o = el.options[el.selectedIndex]; return o && el.selectedIndex > 0 || (o && o.value) ? { v: el.value, vt: o ? o.text.trim() : "" } : null; }
    if (f.ty === "checkbox") return { v: !!el.checked };
    if (f.ty === "radio") return el.checked ? { v: el.value, vt: f.lab } : null;
    if (f.ty === "rich") return el.textContent.trim() ? { v: el.textContent.trim() } : null;
    return String(el.value || "").trim() ? { v: zhVal(el) } : null;
  }
  function fmLoad() { if (FM.f) return FM.f; try { FM.f = JSON.parse(localStorage.getItem("__bi_fm") || "null"); } catch (e) { } if (!FM.f || FM.f.host !== FM.host) FM.f = { host: FM.host, fields: {} }; return FM.f; }
  function fmSnap() {   // keep every field that has something in it
    var M = fmLoad(), n = 0, now = Date.now(), page = location.pathname.slice(0, 120);
    fmFields().forEach(function (f) { var x = fmVal(f); if (f.ty === "radio") { if (!x) return; f.k = "radio|" + f.nm + "|" + (f.nm ? "" : f.lab); } if (!x) return; var o = M.fields[f.k], sens = FML.test(f.lab + " " + f.nm + " " + f.id);
      if (!o || o.v !== x.v) { M.fields[f.k] = { k: f.k, lab: f.lab || f.ph || f.nm || f.id, v: x.v, vt: x.vt || "", typ: f.ty, page: page, at: now, loc: sens ? 1 : 0 }; M.dirty = 1; } n++; });
    M.title = D.title; M.url = location.href;
    try { localStorage.setItem("__bi_fm", JSON.stringify(M)); } catch (e) { }
    FM.n = Object.keys(M.fields).length; fmPill();
    if (M.dirty && now - FM.up > 4000 && CFG.tok) { FM.up = now; M.dirty = 0; var L = Object.keys(M.fields).map(function (k) { return M.fields[k]; }).filter(function (x) { return !x.loc; });
      call({ action: "vai-p-fm-save", host: FM.host, title: D.title, url: location.href, fields: L }).then(function (r) { if (!r || !r.ok) M.dirty = 1; }); }
  }
  function fmStart() {
    if (FM.rec) return; FM.rec = true; fmLoad(); FM.n = Object.keys(FM.f.fields).length;
    var on = function () { clearTimeout(FM.t); FM.t = setTimeout(fmSnap, 700); };
    var hook = function () { sameDocs(D, 0).forEach(function (d) { if (d.__biFmH) return; d.__biFmH = 1; ["input", "change", "blur"].forEach(function (ev) { d.addEventListener(ev, on, true); }); }); };
    hook(); setInterval(function () { hook(); if (FM.f && FM.f.dirty) fmSnap(); }, 5000);
    W.addEventListener("pagehide", fmSnap); W.addEventListener("beforeunload", fmSnap);
    fmPill();
  }
  function fmPill() {
    if (!R || !R.querySelector) return; var p = R.querySelector(".fmp");
    var hasForm = fmFields().length >= 2; if (!p && !(FM.n || hasForm)) return;
    if (!p) { p = D.createElement("div"); p.className = "fmp"; p.style.cssText = "position:fixed;right:84px;bottom:22px;z-index:2147483646;background:#1F2347;color:#fff;border-radius:99px;padding:7px 12px;font:700 12px system-ui,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.25);cursor:pointer;display:flex;gap:8px;align-items:center"; R.appendChild(p); p.onclick = fmMenu; }
    p.innerHTML = "💾 " + FM.n + " field" + (FM.n === 1 ? "" : "s") + ' saved <span style="background:#FFB74D;color:#1B1F3B;border-radius:99px;padding:2px 8px">♻️ Refill</span>';
  }
  function fmMenu() {
    if (!open) toggle(true);
    var M = fmLoad(), L = Object.keys(M.fields).map(function (k) { return M.fields[k]; }).sort(function (a, b) { return (a.page + a.k).localeCompare(b.page + b.k); });
    var box = msg("a", "<b>💾 Form memory — " + esc(FM.host) + "</b><br>" + (L.length ? L.length + " field(s) remembered as you typed. <b>♻️ Refill</b> puts them all back (also on the next pages of the form). Nothing is submitted." : "Nothing typed yet — fill the form once; every field is kept as you type.") +
      '<div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap"><button class="fmgo" style="border:0;background:#3C3CD6;color:#fff;border-radius:10px;padding:6px 10px;cursor:pointer">♻️ Refill this page</button><button class="fmsee" style="border:0;background:#EEF0FF;border-radius:10px;padding:6px 10px;cursor:pointer">👁 See what is saved</button><button class="fmsrv" style="border:0;background:#EEF0FF;border-radius:10px;padding:6px 10px;cursor:pointer">☁️ Use the copy saved in BI</button><button class="fmclr" style="border:0;background:#FDECEC;border-radius:10px;padding:6px 10px;cursor:pointer">🗑 Forget</button></div>', true);
    box.querySelector(".fmgo").onclick = function () { fmFill(M); };
    box.querySelector(".fmsee").onclick = function () { msg("n", L.length ? L.map(function (x) { return "• <b>" + esc(x.lab || x.k.split("|")[1] || "field") + "</b>: " + esc(x.typ === "checkbox" ? (x.v ? "☑ ticked" : "☐ not ticked") : x.vt || String(x.v)).slice(0, 120) + (x.loc ? " 🔒" : ""); }).join("<br>") + "<br><i>🔒 = kept only on this device</i>" : "Nothing saved yet.", true); };
    box.querySelector(".fmsrv").onclick = function () { call({ action: "vai-p-fm-get", host: FM.host }).then(function (r) { if (!r.ok || !r.form) return msg("e", r.error || "Nothing saved in BI for this site yet."); var M2 = { host: FM.host, fields: {} }; r.form.fields.forEach(function (x) { M2.fields[x.k] = x; }); Object.keys(M.fields).forEach(function (k) { if (M.fields[k].loc || !M2.fields[k] || (M.fields[k].at || 0) > (M2.fields[k].at || 0)) M2.fields[k] = M.fields[k]; }); FM.f = M2; M2.dirty = 0; try { localStorage.setItem("__bi_fm", JSON.stringify(M2)); } catch (e) { } FM.n = Object.keys(M2.fields).length; fmPill(); fmFill(M2); }); };
    box.querySelector(".fmclr").onclick = function () { FM.f = { host: FM.host, fields: {} }; try { localStorage.removeItem("__bi_fm"); } catch (e) { } FM.n = 0; fmPill(); call({ action: "vai-p-fm-save", host: FM.host, fields: [], replace: true }); msg("n", "🗑 Forgotten for " + esc(FM.host) + "."); };
  }
  function fmSet(el, v) {
    var pr = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : el.tagName === "SELECT" ? HTMLSelectElement.prototype : HTMLInputElement.prototype, ds = Object.getOwnPropertyDescriptor(pr, "value");
    try { el.focus(); } catch (e) { } if (ds && ds.set) ds.set.call(el, v); else el.value = v;
    ["input", "change"].forEach(function (t) { el.dispatchEvent(new Event(t, { bubbles: true })); }); try { el.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true })); el.blur(); } catch (e) { }
  }
  function fmFill(M) {
    var mem = Object.keys(M.fields).map(function (k) { return M.fields[k]; }), done = {}, pass = 0, filled = 0, skipped = [];
    var norm = function (s0) { return String(s0 || "").toLowerCase().replace(/[^a-z0-9\u0900-\u097f]/g, ""); };
    var match = function (f) {   // exact key, else same name / id / label
      var k = f.ty === "radio" ? "radio|" + f.nm + "|" + (f.nm ? "" : f.lab) : f.k; if (M.fields[k]) return M.fields[k];
      var best = null, bs = 0; mem.forEach(function (m) { if (done[m.k]) return; var p = m.k.split("|"), sc = 0; if ((m.typ === "radio") !== (f.ty === "radio")) return; if (f.nm && p[1] === f.nm) sc += 3; if (f.id && p[2] === f.id) sc += 3; if (f.lab && norm(m.lab) === norm(f.lab)) sc += 3; if (f.ph && norm(m.lab) === norm(f.ph)) sc += 2; if (p[0] === f.ty) sc += 1; if (sc > bs) { bs = sc; best = m; } }); return bs >= 3 ? best : null; };
    var step = function () {
      pass++; var left = 0;
      fmFields().forEach(function (f) {
        var m = match(f); if (!m) return; var el = f.el, key = m.k + "@" + (f.ty === "radio" ? el.value : "");
        if (done[key]) return;
        if (f.ty === "radio") { if (String(el.value) === String(m.v) || (!el.value && norm(f.lab) === norm(m.vt))) { if (!el.checked) el.click(); done[key] = 1; filled++; } return; }
        if (f.ty === "checkbox") { if (!!el.checked !== !!m.v) el.click(); done[key] = 1; filled++; return; }
        if (f.ty === "select") { var o = [].filter.call(el.options, function (o0) { return o0.value === m.v; })[0] || [].filter.call(el.options, function (o0) { return norm(o0.text) === norm(m.vt); })[0]; if (!o) { left++; return; } if (el.value !== o.value) fmSet(el, o.value); done[key] = 1; filled++; return; }   // options may load after the field above is filled → next pass
        if (f.ty === "rich") { el.focus(); el.textContent = m.v; el.dispatchEvent(new Event("input", { bubbles: true })); done[key] = 1; filled++; return; }
        if (String(el.value) !== String(m.v)) { if (el.readOnly || el.disabled) { left++; return; } fmSet(el, m.v); } done[key] = 1; filled++;
      });
      if (left && pass < 10) return setTimeout(step, 700);
      var all = fmFields().filter(function (f) { return !fmVal(f) && f.ty !== "checkbox" && f.ty !== "radio"; }).map(function (f) { return f.lab || f.ph || f.nm; }).filter(Boolean);
      msg("a", "♻️ <b>Refilled " + filled + " field(s).</b>" + (all.length ? "<br>Still empty here: " + esc(all.slice(0, 12).join(", ")) + (all.length > 12 ? "…" : "") + " (captcha / OTP / password / photo uploads are never filled — type those yourself)." : "") + "<br>Check everything, then submit yourself.", true);
    };
    step();
  }
  function saveRep() {
    if (!CFG.tok) return hello();
    var m = readMeta(D), name = (m.crumbs ? m.crumbs.split(/\s*[›>\/]\s*/).slice(-2).join(" › ") : "") || D.title || "vWork report";
    call({ action: "vai-p-rep-save", name: name, url: location.href, crumbs: m.crumbs }).then(function (r) {
      if (!r.ok) return msg("e", r.error || "Couldn't save");
      msg("n", "⭐ Saved “" + esc(r.rep.name) + "” for the 🌅 Morning Autopilot (" + r.reps.length + " saved). Every morning it is opened, Query is pressed and all pages are read. Rename or remove it in BI app → ✨ vWork AI → 🌅 Autopilot.", true);
    });
  }
  function view(v) {
    VIEWK = v;
    [].forEach.call(R.querySelectorAll(".tb button"), function (b) { b.classList.toggle("on", b.dataset.v === v); });
    q(".ch").style.display = q(".ms").style.display = q(".in").style.display = v === "chat" ? "" : "none";
    q(".lg").style.display = v === "fx" ? "block" : "none";
    if (v === "fx") fxList();
  }
  // ================================================================ 🎨 Screen design → BI app (UI/UX studio · BRD / FRD studio)
  // Reads everything on the screen with its place: header, menus (and sub-menus), breadcrumbs, tabs, filters (inputs, drop-downs with
  // their options, dates, search boxes, check boxes, switches), buttons, links, tables (all column names, row count, 3 sample rows),
  // lists, key-number cards, headings, texts, images, banners, charts, pagination and pop-ups.
  function uiScan() {
    var docs = sameDocs(D, 0), els = [], seen = typeof WeakSet !== "undefined" ? new WeakSet() : { has: function () { return false; }, add: function () { } };
    var VW = Math.max(D.documentElement.clientWidth, W.innerWidth || 0), VH = Math.max(D.documentElement.clientHeight, W.innerHeight || 0), maxY = VH;
    var T = function (e) { return String(e.innerText || e.textContent || "").replace(/\s+/g, " ").trim(); };
    var own = function (e) { var s = ""; [].forEach.call(e.childNodes, function (n) { if (n.nodeType === 3) s += n.nodeValue; }); return s.replace(/\s+/g, " ").trim(); };
    docs.forEach(function (doc) {
      var off = { x: 0, y: 0 }; try { var fe = doc.defaultView.frameElement; if (fe) { var fr = fe.getBoundingClientRect(); off = { x: fr.left, y: fr.top }; } } catch (e) { }
      var sy = (doc === D ? W.scrollY || 0 : 0), sx = (doc === D ? W.scrollX || 0 : 0);
      var put = function (k, e, o) { if (seen.has(e)) return; seen.add(e); var r = e.getBoundingClientRect(); o = o || {}; o.k = k; o.x = Math.round(r.left + off.x + sx); o.y = Math.round(r.top + off.y + sy); o.w = Math.round(r.width); o.h = Math.round(r.height); if (o.y + o.h > maxY) maxY = o.y + o.h; els.push(o); };
      var label = function (e) {
        var id = e.id && doc.querySelector('label[for="' + (W.CSS && CSS.escape ? CSS.escape(e.id) : e.id) + '"]'); if (id && T(id)) return T(id);
        if (e.getAttribute("aria-label")) return e.getAttribute("aria-label");
        var fi = e.closest(".el-form-item,.ant-form-item,.ivu-form-item,.vxe-form--item,.form-group,.arco-form-item,[class*=form-item],[class*=formItem]");
        if (fi) { var lb = fi.querySelector("label,[class*=label]"); if (lb && T(lb) && !lb.contains(e)) return T(lb).replace(/[:：*]+\s*$/, ""); }
        var th = e.closest("th"); if (th) { var hx = th.querySelector(".cell,.vxe-cell--title,.ant-table-column-title") || th; var tt = own(hx) || T(hx).split(/\s{2,}/)[0]; if (tt) return tt; }
        var p = e.parentElement, k = 0; while (p && k++ < 3) { var prev = p.previousElementSibling; if (prev && T(prev) && T(prev).length < 40) return T(prev).replace(/[:：*]+\s*$/, ""); p = p.parentElement; }
        return "";
      };
      var all = doc.body ? doc.body.querySelectorAll("*") : [], n = 0;
      [].forEach.call(all, function (e) {
        if (n++ > 9000 || seen.has(e) || e.closest("#__biai_host,script,style,noscript,template,svg defs")) return;
        var tg = e.tagName, cls = typeof e.className === "string" ? e.className : (e.getAttribute("class") || ""), role = e.getAttribute("role") || "";
        if (!vis(e)) return;
        // tables: whole table at once
        if (tg === "TABLE" && !e.closest("[class*=el-table],[class*=vxe-table],[class*=ant-table],[role=grid]") || /(^|\s)(el-table|vxe-table|ant-table-wrapper|ag-root)(\s|$)/.test(cls) || role === "grid") {
          var tb = { t: "" }, rd = {}; try { rd = readOne(e) || {}; } catch (x) { }
          if (!rd.head || !rd.head.length) {   // plain markup: column names from the header cells, 3 sample rows from the body
            var ths = [].filter.call(e.querySelectorAll("thead th, th, [role=columnheader]"), function (h) { return vis(h); }), hs = []; ths.forEach(function (h) { var x = T(h); if (x && hs.indexOf(x) < 0) hs.push(x); });
            var trs = [].filter.call(e.querySelectorAll("tbody tr, [role=row]"), function (tr) { return vis(tr) && tr.querySelector("td,[role=gridcell],[role=cell]"); });
            rd = { head: hs, rows: trs.slice(0, 3).map(function (tr) { return [].map.call(tr.querySelectorAll("td,[role=gridcell],[role=cell]"), function (c) { return T(c).slice(0, 60); }); }) }; rd.cnt = trs.length;
          }
          tb.cols = (rd.head || []).slice(0, 60); tb.rows = (rd.rows || []).slice(0, 3); tb.n = rd.cnt || (rd.rows || []).length;
          var tot = domTotal && domTotal(); if (tot) tb.n = tot;
          put("table", e, tb); [].forEach.call(e.querySelectorAll("*"), function (x) { seen.add(x); }); return;
        }
        if (/(^|\s)(el-pagination|ant-pagination|vxe-pager|ivu-page)(\s|$)/.test(cls)) { put("pager", e, { t: T(e).slice(0, 120) }); [].forEach.call(e.querySelectorAll("*"), function (x) { seen.add(x); }); return; }
        if (/(^|\s)(el-breadcrumb|ant-breadcrumb)(\s|$)/.test(cls) || e.getAttribute("aria-label") === "breadcrumb") { put("crumb", e, { t: T(e).replace(/\s*\/\s*/g, " › ") }); [].forEach.call(e.querySelectorAll("*"), function (x) { seen.add(x); }); return; }
        if (role === "dialog" || /(^|\s)(el-dialog|ant-modal-content|el-drawer|ant-drawer-content)(\s|$)/.test(cls)) { var dh = e.querySelector("[class*=title],h1,h2,h3,header"); put("dialog", e, { t: dh ? T(dh) : "" }); return; }
        // drop-downs (Element / Ant / vxe / native), dates, search, inputs
        if ((tg === "LABEL" || /(^|\s)(el-checkbox|el-radio|ant-checkbox-wrapper|ant-radio-wrapper|ivu-checkbox-wrapper)(\s|$)/.test(cls)) && e.querySelector("input[type=checkbox],input[type=radio]")) {
          var ci = e.querySelector("input[type=checkbox],input[type=radio]"); put(ci.type === "radio" ? "radio" : "check", e, { t: T(e), on: ci.checked || /is-checked|checked/.test(cls) }); [].forEach.call(e.querySelectorAll("*"), function (x) { seen.add(x); }); return;
        }
        if (tg === "SELECT") { put("select", e, { l: label(e), t: e.options[e.selectedIndex] ? e.options[e.selectedIndex].text : "", o: [].map.call(e.options, function (o) { return o.text; }).slice(0, 60) }); return; }
        if (/(^|\s)(el-select|ant-select|vxe-select|ivu-select|arco-select|el-cascader|ant-cascader)(\s|$)/.test(cls)) {
          var si = e.querySelector("input"), shown = e.querySelector(".ant-select-selection-item,.el-select__selected-item:not(.is-transparent),.el-tag,.ivu-select-selected-value"), ph = e.querySelector(".ant-select-selection-placeholder,.el-select__placeholder");
          put("select", e, { l: label(si || e), p: (si && si.placeholder) || (ph ? T(ph) : ""), t: shown ? T(shown) : (si && si.readOnly ? si.value : "") });
          [].forEach.call(e.querySelectorAll("*"), function (x) { seen.add(x); }); return;
        }
        if (/(^|\s)(el-date-editor|ant-picker|vxe-date-picker|ivu-date-picker|arco-picker)(\s|$)/.test(cls)) { var di = [].slice.call(e.querySelectorAll("input")); put("date", e, { l: label(di[0] || e), p: di.map(function (i) { return i.placeholder; }).filter(Boolean).join(" → "), t: di.map(function (i) { return i.value; }).filter(Boolean).join(" → ") }); [].forEach.call(e.querySelectorAll("*"), function (x) { seen.add(x); }); return; }
        if (/(^|\s)(el-switch|ant-switch)(\s|$)/.test(cls) || role === "switch") { put("toggle", e, { t: label(e) || T(e), on: /is-checked|ant-switch-checked/.test(cls) || e.getAttribute("aria-checked") === "true" }); [].forEach.call(e.querySelectorAll("*"), function (x) { seen.add(x); }); return; }
        if (/(^|\s)(el-upload|ant-upload)(\s|$)/.test(cls)) { put("upload", e, { t: T(e).slice(0, 60) || "Upload" }); [].forEach.call(e.querySelectorAll("*"), function (x) { seen.add(x); }); return; }
        if (tg === "INPUT" || tg === "TEXTAREA") {
          var ty = (e.type || "text").toLowerCase(); if (ty === "hidden") return;
          if (ty === "checkbox" || ty === "radio") { var lw = e.closest("label,.el-checkbox,.el-radio,.ant-checkbox-wrapper,.ant-radio-wrapper"); put(ty === "radio" ? "radio" : "check", lw || e, { t: lw ? T(lw) : label(e), on: e.checked }); return; }
          if (/date|time|month|week/.test(ty)) { put("date", e, { l: label(e), p: e.placeholder, t: e.value }); return; }
          if (ty === "file") { put("upload", e, { t: label(e) || "Upload" }); return; }
          if (/button|submit|reset/.test(ty)) { put("button", e, { t: e.value }); return; }
          var isS = ty === "search" || /search|搜索|keyword|查询|find/i.test(e.placeholder + " " + (e.name || "") + " " + cls);
          put(isS ? "search" : "input", e.closest(".el-input,.ant-input-affix-wrapper,.ant-input-search,.ivu-input-wrapper") || e, { l: label(e), p: e.placeholder || "", t: ty === "password" ? "" : String(e.value || "").slice(0, 80) }); return;
        }
        // navigation
        if (role === "tab" || /(^|\s)(el-tabs__item|ant-tabs-tab|ivu-tabs-tab|vxe-tabs-header--item|arco-tabs-tab)(\s|$)/.test(cls)) { put("tab", e, { t: T(e), on: /is-active|ant-tabs-tab-active|active/.test(cls) || e.getAttribute("aria-selected") === "true" }); [].forEach.call(e.querySelectorAll("*"), function (x) { seen.add(x); }); return; }
        if (role === "menuitem" || /(^|\s)(el-menu-item|el-sub-menu__title|el-submenu__title|ant-menu-item|ant-menu-submenu-title|ivu-menu-item|arco-menu-item)(\s|$)/.test(cls) || (tg === "A" || tg === "LI") && e.closest("nav,aside,[class*=sidebar],[class*=side-menu],[class*=menu]") && T(e).length < 40 && !e.querySelector("li")) {
          var lv = 0, p = e.parentElement; while (p) { if (/(^|\s)(el-menu|ant-menu|ivu-menu|sub-menu|submenu)/.test(typeof p.className === "string" ? p.className : "") || p.tagName === "UL") lv++; p = p.parentElement; }
          var tt = T(e); if (!tt) return;
          put(/sub-?menu__title|submenu-title/.test(cls) ? "menu" : "nav", e, { t: tt.slice(0, 60), lv: Math.max(1, Math.min(6, lv)), on: /is-active|selected|active/.test(cls) || e.getAttribute("aria-current") === "page" }); [].forEach.call(e.querySelectorAll("*"), function (x) { seen.add(x); }); return;
        }
        if (tg === "BUTTON" || role === "button" || /(^|\s)(el-button|ant-btn|ivu-btn|vxe-button|btn)(\s|$)/.test(cls)) {
          var bt = T(e) || e.getAttribute("title") || e.getAttribute("aria-label") || ""; var ic = !bt && e.querySelector("i,svg") ? (e.querySelector("i") && (e.querySelector("i").className || "").replace(/.*(el-icon-|anticon-|icon-)/, "").split(" ")[0]) || "icon" : "";
          put("button", e, { t: bt.slice(0, 60), ic: ic, on: /primary/.test(cls) }); [].forEach.call(e.querySelectorAll("*"), function (x) { seen.add(x); }); return;
        }
        if (tg === "A" && T(e)) { put("link", e, { t: T(e).slice(0, 80), l: (e.getAttribute("href") || "").slice(0, 120) }); [].forEach.call(e.querySelectorAll("*"), function (x) { seen.add(x); }); return; }
        // pictures, banners, charts
        if (tg === "CANVAS" || /(^|\s)(echarts|chart|highcharts|apexcharts|recharts)/.test(cls) && e.getBoundingClientRect().height > 60) { var cht = e.closest("[class*=card],[class*=panel],section"); var ttl = cht && cht.querySelector("[class*=title],h3,h4"); put("chart", e, { t: ttl ? T(ttl) : "" }); [].forEach.call(e.querySelectorAll("*"), function (x) { seen.add(x); }); return; }
        if (tg === "IMG" || tg === "svg" && e.getBoundingClientRect().width > 40 || (W.getComputedStyle(e).backgroundImage || "").indexOf("url(") === 0 && e.getBoundingClientRect().height > 40) {
          var r = e.getBoundingClientRect(); if (r.width < 14 || r.height < 14) return;
          var big = r.width > VW * 0.55 && r.height > 70; put(big ? "banner" : r.width < 40 && r.height < 40 ? "icon" : "image", e, { t: (e.getAttribute("alt") || e.getAttribute("title") || e.getAttribute("aria-label") || "").slice(0, 100) }); if (tg === "svg") [].forEach.call(e.querySelectorAll("*"), function (x) { seen.add(x); }); return;
        }
        if (/^H[1-6]$/.test(tg) || role === "heading") { var ht = T(e); if (ht) { put("heading", e, { t: ht.slice(0, 160) }); [].forEach.call(e.querySelectorAll("*"), function (x) { seen.add(x); }); } return; }
        if (/(^|\s)(el-tag|ant-tag|badge|el-badge__content)(\s|$)/.test(cls) && T(e).length < 24) { put("badge", e, { t: T(e) }); return; }
        // text leaves (labels, numbers, titles): own text only
        var ot = own(e); if (!ot || ot.length < 1) return;
        var cs = W.getComputedStyle(e), fs = parseFloat(cs.fontSize) || 13, fw = parseInt(cs.fontWeight, 10) || 400;
        var stat = /^[₹$€]?\s?[-+]?[\d,.]+\s?(%|cr|l|k|lakh|crore|mn|bn)?$/i.test(ot) && fs >= 18;
        if (stat) { var cd = e.parentElement, lb2 = ""; for (var i = 0; i < 3 && cd && !lb2; i++, cd = cd.parentElement) { var o2 = T(cd).replace(ot, "").trim(); if (o2 && o2.length < 40) lb2 = o2; } put("stat", e, { t: ot, l: lb2 }); return; }
        put(fs >= 17 && fw >= 600 || fs >= 20 ? "heading" : "text", e, { t: ot.slice(0, 300) });
      });
    });
    // header bar and sections (big boxes) for the layout
    var crumbs = (readMeta(docs.filter(function (d2) { return mainEl(d2); })[0] || D) || {}).crumbs || "";
    els.forEach(function (e) { if (e.y < 0) e.y = 0; if (e.x < 0) e.x = 0; });
    return { src: "web", app: (mySite() || {}).name || (/vwork|vivo/i.test(location.host) ? "vWork" : location.host), url: location.href.split("#")[0].slice(0, 300) + (location.hash ? location.hash.slice(0, 120) : ""), title: D.title, crumbs: crumbs,
      name: crumbs || D.title || location.pathname, w: VW, h: Math.max(VH, maxY), dpr: W.devicePixelRatio || 1, els: els.slice(0, 1200) };
  }
  function designMenu() {
    var w = msg("n", '<b>🎨 Screen design → BI app</b><br>Reads this screen exactly — menus, tabs, filters, drop-downs (with their options), search, buttons, tables, images, banners, charts and sections — and keeps it in the BI app for <b>🎛️ UI/UX studio</b> (editable wireframe / design → Figma) and <b>📑 BRD / FRD studio</b> (detailed and summary BRD/FRD with use cases, user stories, acceptance criteria, flow charts → Word / PDF).<div style="margin-top:8px;display:flex;flex-wrap:wrap;gap:6px"><button data-dz="add">🎨 Read this screen</button><button data-dz="new">➕ Start a new journey with this screen</button></div><div class="muted" style="margin-top:6px;font-size:11.5px">Tip: open each screen of the journey (open a drop-down first to read its options) and press 🎨 on each — they are kept together in order.</div>', true);
    [].forEach.call(w.querySelectorAll("button[data-dz]"), function (b) { b.onclick = function () { sendDesign(b.dataset.dz === "new" ? "new" : ""); }; });
  }
  function sendDesign(set) {
    var sc; try { sc = uiScan(); } catch (e) { return msg("e", "Couldn't read this screen: " + e.message); }
    // open drop-down lists: read their options into the drop-down they belong to
    try { [].forEach.call(D.querySelectorAll(".el-select-dropdown,.ant-select-dropdown:not(.ant-select-dropdown-hidden),.el-popper[role=tooltip],[role=listbox]"), function (dd) { if (!vis(dd)) return; var O = [].map.call(dd.querySelectorAll(".el-select-dropdown__item,.ant-select-item-option,[role=option],li"), function (o) { return String(o.innerText || "").trim(); }).filter(Boolean); if (!O.length) return; var r = dd.getBoundingClientRect(), best = null, bd = 1e9; sc.els.forEach(function (e) { if (e.k !== "select") return; var d = Math.abs(e.x - r.left) + Math.abs(e.y + e.h - r.top - (W.scrollY || 0)); if (d < bd) { bd = d; best = e; } }); if (best) best.o = O.slice(0, 60); }); } catch (e) { }
    var w = msg("n", '<span class="dots"><i></i><i></i><i></i></span> Reading the screen design… ' + sc.els.length + " items", true);
    call({ action: "vai-p-uic", screen: sc, set: set }).then(function (r) {
      w.remove(); if (!r.ok) return msg("e", r.error || "Couldn't send");
      var c = r.counts || {}, part = function (k, n) { return c[k] ? c[k] + " " + n : ""; };
      var base = String(CFG.api || DEF_API).replace(/\/api\/auth.*$/, "");
      var m = msg("n", "🎨 Read <b>" + r.els + "</b> items — " + [part("menu", "menus"), part("nav", "menu items"), part("tab", "tabs"), part("select", "drop-downs"), part("input", "inputs"), part("search", "search boxes"), part("date", "date pickers"), part("button", "buttons"), part("table", "tables"), part("image", "images"), part("banner", "banners"), part("chart", "charts"), part("heading", "headings")].filter(Boolean).join(", ") +
        ".<br>Saved as screen <b>" + r.n + "</b> of <b>" + esc(r.setName) + '</b>.<div style="margin-top:8px;display:flex;flex-wrap:wrap;gap:6px"><button data-dz="ux">🎛️ Open in UI/UX studio</button><button data-dz="brd">📑 Make BRD / FRD</button><button data-dz="more">🎨 Read the next screen</button></div>', true);
      m.querySelector('[data-dz="ux"]').onclick = function () { W.open(base + "/uxstudio.html#cap=" + r.set, "_blank"); };
      m.querySelector('[data-dz="brd"]').onclick = function () { W.open(base + "/brdstudio.html#cap=" + r.set, "_blank"); };
      m.querySelector('[data-dz="more"]').onclick = function () { sendDesign(""); };
    });
  }
  function chips() {
    if (!R) return;
    var c = q(".ch"), all = CFG.modes || BASE; c.innerHTML = "";
    var A = isAbi(), ST = mySite(); q(".hd b").textContent = A ? "🧠 Agile BI AI" : ST ? "✨ " + ST.name + " AI" : "✨ vWork AI"; q("textarea").placeholder = A ? "Ask anything about Agile BI… e.g. Write SQL for state-wise MTD sales" : "Ask about this report… e.g. Which state is lowest?";
    if (A) {
      zwChips(c); (MORE ? ABIQ : ABIQ.slice(0, 8)).forEach(function (b) { var x = D.createElement("button"); x.textContent = b[0]; x.onclick = function () { if (!b[1]) { var ta = q("textarea"); ta.value = "Write SQL to "; ta.focus(); return; } go("ask", b[1], b[0]); }; c.appendChild(x); });
      (CFG.prompts || []).forEach(function (p) { var x = D.createElement("button"); x.className = "my"; x.textContent = "⭐ " + p.n; x.onclick = function () { go("ask", p.q, "⭐ " + p.n); }; c.appendChild(x); });
      var mo = D.createElement("button"); mo.className = "mo"; mo.textContent = MORE ? "▲ Fewer" : "➕ " + (ABIQ.length - 8) + " more questions"; mo.onclick = function () { MORE = !MORE; chips(); }; c.appendChild(mo);
      var sw = D.createElement("button"); sw.className = "mo"; sw.textContent = "↩ vWork mode"; sw.onclick = function () { ABIF = "0"; try { localStorage.setItem("__biai_abi", "0"); } catch (e) { } chips(); }; c.appendChild(sw);
      return;
    }
    zwChips(c);
    var tb0 = D.createElement("button"); tb0.className = "my"; tb0.textContent = "📥 Table → BI app / Excel (pages)"; tb0.onclick = tableMenu; c.appendChild(tb0);   // same as 📥 at the top
    var dz = D.createElement("button"); dz.className = "my"; dz.textContent = "🎨 Screen design → UI/UX · BRD / FRD"; dz.onclick = designMenu; c.appendChild(dz);
    (MORE ? all : all.slice(0, 6)).forEach(function (b) { var x = D.createElement("button"); x.textContent = b[1]; x.onclick = function () { go(b[0], "", b[1]); }; c.appendChild(x); });
    (CFG.prompts || []).forEach(function (p) { var x = D.createElement("button"); x.className = "my"; x.textContent = "⭐ " + p.n; x.onclick = function () { go("ask", p.q, "⭐ " + p.n); }; c.appendChild(x); });
    if (all.length > 6) { var m = D.createElement("button"); m.className = "mo"; m.textContent = MORE ? "▲ Fewer" : "➕ " + (all.length - 6) + " more questions"; m.onclick = function () { MORE = !MORE; chips(); }; c.appendChild(m); }
    var ab = D.createElement("button"); ab.className = "mo"; ab.textContent = "🧠 Agile BI mode"; ab.onclick = function () { ABIF = "1"; try { localStorage.setItem("__biai_abi", "1"); } catch (e) { } chips(); }; c.appendChild(ab);
  }
  function zwChips(c) {   // 🀄 Mandarin Bridge · 🛟 War Room
    [[ZH.on ? "🀄 English is on — switch off" : "🀄 English on this page", function () { zhToggle(); if (ZH.on && innerWidth < 700) toggle(false); }, ZH.on], ["❓ What does this button do?", function () { zhExSet(true); }], ["🛟 War Room — something is wrong", wrOpen]].forEach(function (b) { var x = D.createElement("button"); x.className = b[2] ? "zon" : "my"; x.textContent = b[0]; x.onclick = b[1]; c.appendChild(x); });
  }
  function mySite() {   // 🌐 an app / website the user added in BI → ✨ vWork AI → Apps & websites
    var h = String(location.hostname || "").toLowerCase(), L = CFG.sites || [];
    for (var i = 0; i < L.length; i++) { var p = String(L[i].host || ""); if (p.indexOf("*.") === 0 ? (h === p.slice(2) || h.slice(-p.length + 1) === p.slice(1)) : h === p) return L[i]; }
    return null;
  }
  function hello(err) {
    if (!R) return;
    var ms = q(".ms"); if (ms.children.length && !err) return;
    if (err || !CFG.tok) msg("n", err || "To start, connect this panel to your BI login: open the BI app (or the BI website) → ✨ vWork AI → <b>Connect</b>. On the BI app this happens by itself.", true);
    else if (isAbi()) msg("n", "Hi" + (CFG.name ? " " + esc(CFG.name.split(" ")[0]) : "") + " 👋 I read this Agile BI screen — the SQL editor, error messages, fields and charts — plus the tables & columns you loaded in 🗄 Agile BI SQL helper. Tap a question or type yours (e.g. <i>Write SQL for state-wise MTD vs LMTD activations</i>). I only read; nothing is run or saved.", true);
    else if (mySite()) msg("n", "Hi" + (CFG.name ? " " + esc(CFG.name.split(" ")[0]) : "") + " 👋 I read this <b>" + esc(mySite().name) + "</b> screen — its tables, lists and text — and answer from it. Tap a question or type yours. Tap 🤖 to let me do things here (click, type, filter, export) — I ask before anything like save / send / pay. 💡 <i>Improve this app</i> reviews its UI, labels, navigation and features.", true);
    else msg("n", "Hi" + (CFG.name ? " " + esc(CFG.name.split(" ")[0]) : "") + " 👋 Open any vWork report and press <b>Query</b>. With <b>📚 All pages</b> on I turn every page (or scroll the list) and read all rows first. Tap a question, ask your own, or use <b>🧮 Formulas</b> for exact counts, totals, ageing and %. Nothing in vWork is saved or changed. New: <b>🀄 English on this page</b> puts a Chinese page into English right here (❓ then tells you what any button does), and <b>🛟 War Room</b> finds the cause and the fix when something goes wrong. <b>🤖 Do it</b> (button left of the box) — tell me what to do, e.g. <i>Export 5 pages to Excel</i>, and I work the screen for you; <b>💡 Improve this app</b> gives label, navigation, KPI, UX and feature ideas.", true);
  }
  function msg(k, html, raw) { var d = D.createElement("div"); d.className = "m " + k; d.innerHTML = raw ? html : esc(html); q(".ms").appendChild(d); q(".ms").scrollTop = 1e9; return d; }
  function toggle(v) { build(); open = v == null ? !open : v; W.__biaiPanelOn = open; try { if (open) D.documentElement.setAttribute("data-biai-panel", "1"); else D.documentElement.removeAttribute("data-biai-panel"); } catch (e) { } q(".pan").classList.toggle("on", open); if (open) { readInfo(); setTimeout(function () { try { q("textarea").focus(); } catch (e) { } }, 50); if (ALL && !isAbi()) setTimeout(function () { if (!(FULL && FULL.url === location.href)) readAllCached(null); }, 400); } }
  function readInfo() {
    snapAll().then(function (p) {
      var n = p.tables.reduce(function (a, t) { return a + t.rows.length; }, 0);
      q(".pg").textContent = (p.crumbs || p.title || "vWork").slice(0, 90);
      var full = FULL && FULL.rows.length ? " · 📚 " + FULL.rows.length + (FULL.total ? " of " + FULL.total : "") + " rows read" + (NETWHY ? " (" + NETWHY + ")" : "") : "";
      var at = (p.atts || []).length;
      q(".atl").style.display = at ? "" : "none"; q(".atl span").textContent = "📎 " + at + " attachment" + (at > 1 ? "s" : "");
      if (!READING) q(".rd").textContent = (n ? "📊 On screen: " + p.tables.length + " table" + (p.tables.length > 1 ? "s" : "") + " · " + n + " rows" + (p.total ? " · " + p.total : "") : "📄 No table on screen — I'll read the page text.") + (full || (ALL && n ? " · 📚 all pages are read when you ask" : ""));
    });
  }
  // the page as the AI gets it: screen + (all pages of the biggest table)
  function getPage(waitEl) {
    var say = function (m) { if (waitEl) waitEl.innerHTML = '<span class="dots"><i></i><i></i><i></i></span> ' + esc(m); };
    return snapAll().then(function (p) {
      if (EXPORTS.length) { var tot = 0; p.files = EXPORTS.filter(function (f) { tot += f.b64.length; return tot < 4.2e6; }).map(function (f) { return { name: f.name, mime: f.mime, b64: f.b64 }; }); }
      if (!ATT || !p.atts || !p.atts.length) return p;
      return readFiles(p.atts, say).then(function (fs) { p.files = (p.files || []).concat(fs.filter(function (f) { return f.b64; })); p.attErr = fs.filter(function (f) { return !f.b64; }).map(function (f) { return f.name + " (" + f.err + ")"; }); return p; });
    }).then(function (p) {
      if (!ALL) return netAll(say, false).then(function (t) { if (!t || !t.rows.length) return p; p.tables = [{ name: (t.name || "Report") + " — " + t.rows.length + " rows on this page (exact data from vWork" + (t.total ? "; " + t.total + " in total — switch on 📚 All pages to read all" : "") + ")", head: t.head, rows: t.rows }].concat(p.tables.slice(0, 4)); return p; });
      return readAllCached(say).then(function () { return FULL && FULL.rows.length ? withFull(p, FULL) : p; });
    });
  }
  // 📚 read every row once (starts by itself when the panel opens) — questions asked meanwhile wait for the same reading
  var READING = null, RSAY = null;
  function readAllCached(say) {
    if (FULL && FULL.at > Date.now() - 600000 && FULL.url === location.href) return Promise.resolve(FULL);
    RSAY = say || RSAY;
    if (READING) return READING;
    var tell = function (m) { try { if (R) q(".rd").textContent = m; } catch (e) { } if (RSAY) RSAY(m); };
    tell("📚 Reading all pages…");
    READING = readAll(tell).then(function (t) {
      READING = null; RSAY = null;
      if (t && t.rows.length) FULL = { name: t.name, head: t.head, rows: t.rows, all: true, total: t.total, cut: t.cut, at: Date.now(), url: location.href, how: t.how };
      readInfo(); return FULL;
    }, function () { READING = null; RSAY = null; readInfo(); return null; });
    return READING;
  }
  function withFull(p, F) {
    var same = function (t) { return t.head.join("|") === F.head.join("|"); };
    p.tables = [{ name: (F.name || "Report") + " — all " + F.rows.length + " rows" + (F.cut ? " (stopped at the limit)" : ""), head: F.head, rows: F.rows, all: true, total: F.total ? "total shown by vWork: " + F.total : "" }].concat(p.tables.filter(function (t) { return !same(t); }).slice(0, 4));
    return p;
  }
  // very big reads (e.g. 60,000 rows): send the rows in parts of ~3 MB first, the question then names them
  function upBig(p, waitEl) {
    var T = p.tables && p.tables[0]; if (!T || T.rows.length < 3000 || T.dataId) return Promise.resolve(p);
    var js = JSON.stringify(T.rows).length; if (js < 3.5e6) return Promise.resolve(p);
    var did = "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), per = Math.max(500, Math.floor(T.rows.length * 3e6 / js)), parts = [];
    for (var i = 0; i < T.rows.length; i += per) parts.push(T.rows.slice(i, i + per));
    var k = 0; T.n0 = T.rows.length;
    return new Promise(function (res, rej) {
      (function next() {
        if (k >= parts.length) { T.dataId = did; T.n = T.rows.length; T.rows = T.rows.slice(0, 300); return res(p); }
        if (waitEl) waitEl.innerHTML = '<span class="dots"><i></i><i></i><i></i></span> Sending ' + T.n0 + ' rows… ' + Math.round(k / parts.length * 100) + "%";
        call({ action: "vai-p-dput", did: did, i: k, n: parts.length, head: T.head, rows: parts[k] }).then(function (r) { if (!r.ok) return rej(new Error(r.error || "upload failed")); k++; next(); }, rej);
      })();
    });
  }
  // keep what goes to the server under ~4.5 MB: drop empty / constant columns, then the least useful (unmatched) columns, then rows
  function fitPage(p) {
    var big = p.tables && p.tables[0]; if (!big || big.rows.length < 2000 || JSON.stringify(big.rows).length < 4.5e6) return;
    var keep = big.head.map(function (h, i) { var v0 = null, diff = false, any = false; for (var r = 0; r < big.rows.length; r += Math.max(1, Math.floor(big.rows.length / 300))) { var v = big.rows[r][i]; if (v !== "" && v != null) any = true; if (v0 === null) v0 = v; else if (v !== v0) diff = true; } return any && (diff || big.rows.length < 3); });
    var idx = big.head.map(function (h, i) { return i; }).filter(function (i) { return keep[i]; });
    var size = function () { return JSON.stringify(big.rows).length; };
    var cut = function () { big.head = idx.map(function (i) { return big.head0[i]; }); big.rows = big.rows0.map(function (r) { return idx.map(function (i) { return String(r[i] == null ? "" : r[i]).slice(0, 60); }); }); };
    big.head0 = big.head; big.rows0 = big.rows; cut();
    while (size() > 4.5e6 && idx.length > 6) { idx.pop(); cut(); }
    if (size() > 4.5e6) big.rows = big.rows.slice(0, Math.floor(big.rows.length * 4.5e6 / size()));
    delete big.head0; delete big.rows0;
  }
  // 📥 files: vWork's Export (caught as it downloads) or a file picked with 📂 — read with the next questions, no need to open them
  var EXPORTS = [];
  W.addEventListener("message", function (e) { var d = e.data; if (!d) return;
    if (d.biaiNetFile && d.biaiNetFile.b64) addExport(Object.assign({ how: "export" }, d.biaiNetFile));
    if (d.biaiNetFileUrl && TOP) fetchHere(d.biaiNetFileUrl).then(function (f) { if (f && f.b64) addExport({ name: d.name || f.name || "export.xlsx", mime: f.mime, b64: f.b64, at: Date.now(), how: "export" }); else if (d.held) location.href = d.biaiNetFileUrl; }, function () { if (d.held) location.href = d.biaiNetFileUrl; });
  });
  function addExport(f) {
    if (!TOP) { try { W.top.postMessage({ biaiNetFile: f }, "*"); } catch (e) { } return; }
    if (EXPORTS.some(function (x) { return x.name === f.name && x.b64.length === f.b64.length; })) return;
    EXPORTS.unshift(f); EXPORTS.length = Math.min(EXPORTS.length, 3);
    try { build(); if (!open) toggle(true);
      var d2 = msg("n", (f.how === "picked" ? "📂 Added " : "📥 vWork's export is here: ") + "<b>" + esc(f.name) + "</b> (" + Math.round(f.b64.length * 0.75 / 1024) + " KB). Ask your question — I read every row of it, no need to open the file. ", true);
      var sb = D.createElement("button"); sb.className = "fx"; sb.textContent = "⬇ Save to phone"; sb.onclick = function () { save(f.b64, f.name, f.mime || "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", sb); }; d2.appendChild(sb);
      FULL = null; } catch (e) { }
  }
  // ---------------- 📥 Table → BI app: this page · all pages · pages from–to (e.g. 1 to 5 of 20). Every heading and row is read,
  // kept in BI (✨ vWork AI → History: view, Excel, detailed analysis, dashboard — same on the web and the app) and offered as Excel here.
  function tableMenu() {
    build(); if (!open) toggle(true); if (VIEWK !== "chat") view("chat");
    var doc = sameDocs(D, 0).filter(function (d2) { return mainEl(d2); })[0], pgT = doc ? readPager(doc) : "";
    var d = msg("n", "📥 <b>Read the table → BI app</b>" + (pgT ? ' <span style="color:#6a6f8f;font-size:12px">· ' + esc(pgT) + "</span>" : "") +
      '<div class="cf" style="flex-direction:column;align-items:flex-start;gap:6px;margin-top:8px">' +
      '<label><input type="radio" name="__rr" value="one" checked> This page only</label>' +
      '<label><input type="radio" name="__rr" value="all"> All pages</label>' +
      '<label><input type="radio" name="__rr" value="rng"> Pages from <input class="rf" type="number" min="1" value="1" style="width:52px"> to <input class="rt" type="number" min="1" value="5" style="width:52px"></label></div>' +
      '<div class="cf"><button class="y">📥 Send to BI app</button><button class="xo">⬇ Excel only</button></div>', true);
    var pick = function () { var r = d.querySelector('input[name="__rr"]:checked').value; return { mode: r, from: Math.max(1, +d.querySelector(".rf").value || 1), to: Math.max(1, +d.querySelector(".rt").value || 1) }; };
    [].forEach.call(d.querySelectorAll(".rf,.rt"), function (i) { i.onfocus = function () { d.querySelector('input[value="rng"]').checked = true; }; });
    d.querySelector(".y").onclick = function () { var o = pick(); d.remove(); if (o.mode === "all") return keepData(D.createElement("button")); readRange(o, true); };
    d.querySelector(".xo").onclick = function () { var o = pick(); d.remove(); readRange(o, false); };
  }
  function gotoPage(doc, n, say) {   // the pager's “go to” box, else its page number, else first page + Next
    var p = pagerOf(doc); if (!p) return Promise.resolve(n === 1);
    var cur = function () { var c = p.querySelector(".is-active, .number.active, .ant-pagination-item-active, .vxe-pager--num-btn.is--active, [aria-current]"); return c ? +tx(c) : 1; };
    if (cur() === n) return Promise.resolve(true);
    var t = mainEl(doc), s0 = t ? sig(t) : "";
    var waitNew = function () { var w = 0; return (function wt() { return sleep(400).then(function () { w += 400; var t2 = mainEl(doc); if (t2 && sig(t2) !== s0 && !busy(doc)) return true; if (w > 12000) return false; return wt(); }); })(); };
    var jump = p.querySelector(".el-pagination__jump input, .ant-pagination-options-quick-jumper input, .vxe-pager--goto, input[type=number]");
    if (jump) { say("Going to page " + n + "…"); setVal(jump, String(n)); key(jump, "Enter"); try { jump.blur(); } catch (e) { } return waitNew().then(function () { return cur() === n; }); }
    var num = [].filter.call(p.querySelectorAll("li, button, a"), function (x) { return vis(x) && tx(x) === String(n); })[0];
    if (num) { say("Going to page " + n + "…"); tap(num); return waitNew().then(function () { return true; }); }
    var one = [].filter.call(p.querySelectorAll("li, button, a"), function (x) { return vis(x) && tx(x) === "1"; })[0], k = 1;
    var startP = cur() === 1 || !one ? Promise.resolve() : (tap(one), waitNew());
    return startP.then(function step() { if (k >= n) return true; var b = nextBtn(doc); if (disabled(b)) return false; s0 = sig(mainEl(doc)); tap(b); k++; say("Going to page " + n + " (" + k + ")…"); return waitNew().then(step); });
  }
  // 📡 pages from–to straight from vWork's own data: the same request with page = from…to (every row, full text — nothing cut)
  function netRange(from, to, say) {
    var rec = bestCap(); if (!rec) return Promise.resolve(null);
    var P = planOf(rec); if (!P || (!P.k.pg && !P.k.of)) return Promise.resolve(null);
    var size = (P.k.sz && P.k.sz.v) || rec.n || rec.rows.length, base = P.k.pg ? (P.k.pg.v === 0 ? 0 : 1) : 1, lab = labelsFor(rec);
    var n = to - from + 1, got = new Array(n), left = n, fails = 0, next = 0;
    return new Promise(function (res) {
      var fin = function () {
        var rows = [], seen = {}, pages = 0;
        got.forEach(function (L) { if (!L) return; pages++; L.forEach(function (o) { var k = JSON.stringify(o); if (seen[k]) return; seen[k] = 1; rows.push(lab.keys.map(function (c) { var v = o[c]; return v == null ? "" : String(v); })); }); });
        if (fails) { NETWHY = "vWork refused " + fails + " repeat requests — turning the pages instead"; return res(null); }
        res(pages ? { head: lab.head, rows: rows, pages: pages, fails: fails, last: got.reduce(function (m, L, i) { return L ? i : m; }, -1) + from, total: rec.total || domTotal() || 0 } : null);
      };
      var pump = function () {
        while (next < n && (n - left) + 4 > next) (function (i) {
          ask1(rec, reqFor(rec, P, base + from - 1 + i, size)).then(function (L) { got[i] = L; }, function () { fails++; }).then(function () {
            left--; say("📡 Reading pages " + from + "–" + to + " from vWork… " + (n - left) + " of " + n + " pages"); if (!left) return fin(); pump(); });
        })(next++);
      };
      pump();
    });
  }
  function readRange(o, toBI) {
    if (BUSY) return; busyOn(true);
    var w = msg("n", "", true), say = function (m) { w.innerHTML = '<span class="dots"><i></i><i></i><i></i></span> ' + esc(m); };
    var from = o.mode === "rng" ? Math.min(o.from, o.to) : 0, to = o.mode === "rng" ? Math.max(o.from, o.to) : 0;
    if (o.mode === "rng" && to - from > 499) { to = from + 499; }
    var doc = sameDocs(D, 0).filter(function (d2) { return mainEl(d2); })[0], title = ((doc ? readMeta(doc).crumbs : "") || D.title || "vWork").slice(0, 80);
    var head = null, rows = [], seen = {}, pg = 0, how = "screen", note = "", capLab, capAt;
    // 1) vWork's own data (all rows of every page asked, full text). 2) else turn the pages on screen.
    var first = (o.mode === "rng" || o.mode === "one") ? (o.mode === "rng" ? ensureCap(say) : Promise.resolve()).then(function () {
      if (o.mode === "one") { var rc = bestCap(), dn = doc ? readOne(mainEl(doc)).rows.length : 0; if (rc && rc.rows.length >= dn) { var lb = labelsFor(rc); return { head: lb.head, rows: rc.rows.map(function (x) { return lb.keys.map(function (c) { var v = x[c]; return v == null ? "" : String(v); }); }), pages: 1, last: 1 }; } return null; }
      return netRange(from, to, say);
    }) : Promise.resolve(null);
    first.then(function (nr) {
      if (nr && nr.rows.length) { head = nr.head; rows = nr.rows; pg = nr.pages; how = "api"; if (o.mode === "rng" && nr.last < to) note = " · vWork has only " + nr.last + " pages"; if (nr.fails) note += " · " + nr.fails + " pages didn't load"; return "net"; }
      if (!doc) return "none";
      return (o.mode === "rng" ? gotoPage(doc, from, say) : Promise.resolve(true));
    }).then(function (ok) {
      if (ok === "net" || ok === "none") return;
      if (!ok) say("Couldn't jump to page " + from + " — reading from the current page");
      if (!ok) say("Couldn't jump to page " + from + " — reading from the current page");
      return (function one() {
        var t = mainEl(doc); if (!t) return null; var r = readOne(t), cp = CAPS[0];
        if (capLab === undefined) capLab = cp && cp.rows && cp.rows.length >= r.rows.length ? labelsFor(cp) : null;   // vWork's own data for this page (full text), else the screen
        if (capLab && cp && cp.rows && cp.at !== capAt) { capAt = cp.at; head = head || capLab.head; cp.rows.forEach(function (o) { var x = capLab.keys.map(function (c) { var v = o[c]; return v == null ? "" : String(v); }), k = JSON.stringify(x); if (!seen[k]) { seen[k] = 1; rows.push(x); } }); }
        else { head = head || r.head; r.rows.forEach(function (x) { var k = JSON.stringify(x); if (!seen[k]) { seen[k] = 1; rows.push(x); } }); }
        pg++;
        say("Read page " + (o.mode === "rng" ? from + pg - 1 : pg) + (o.mode === "rng" ? " (" + pg + " of " + (to - from + 1) + ")" : "") + " · " + rows.length + " rows");
        if (o.mode !== "rng" || from + pg - 1 >= to) return null;
        var b = nextBtn(doc); if (disabled(b)) { note = " · no more pages after page " + (from + pg - 1); return null; }
        try { b.scrollIntoView({ block: "center" }); } catch (e) { }
        var s0 = sig(t), c0 = CAPS[0] && CAPS[0].at; tap(b);
        var wt = 0, tries = 0; return (function wait() { return sleep(400).then(function () { wt += 400; var t2 = mainEl(doc); if ((t2 && sig(t2) !== s0 || CAPS[0] && CAPS[0].at !== c0) && !busy(doc)) return sleep(300).then(one); if (wt > 6000 && !tries) { tries = 1; tap(nextBtn(doc) || b); } if (wt > 15000) { note = " · stopped at page " + (from + pg - 1) + " — vWork's › button didn't respond"; return null; } return wait(); }); })();
      })();
    }).then(function () { return rows.length ? zhTableEn(head || [], rows, say).then(function (x) { head = x.head; rows = x.rows; }) : null; }).then(function () {
      if (!rows.length) { busyOn(false); w.remove(); return msg("e", doc || bestCap() ? "Nothing to read." : "No table on this screen yet — press Query first."); }
      var lab = o.mode === "rng" ? "pages " + from + "–" + (from + pg - 1) : "this page", name = title + " · " + lab;
      if (how === "api") NETWHY = "📡 vWork data · " + rows.length + " rows · " + lab;
      var xl = function () { var bl = xlsxLocal([{ name: "Data", rows: [head || []].concat(rows) }]), url = URL.createObjectURL(bl), a = D.createElement("a"); a.href = url; a.download = title.replace(/[^A-Za-z0-9]+/g, "_").slice(0, 50) + "_" + lab.replace(/[^0-9a-z]+/gi, "_") + ".xlsx"; a.setAttribute("data-biai-own", "1"); a.dispatchEvent(new MouseEvent("click", { bubbles: false, cancelable: true, view: W })); setTimeout(function () { URL.revokeObjectURL(url); }, 60000); };
      if (!toBI) { busyOn(false); w.remove(); xl(); return msg("n", "⬇ Excel downloaded — " + rows.length + " rows, " + lab + esc(note) + ".", true); }
      say("Sending " + rows.length + " rows to the BI app…");
      var p = { title: D.title, url: location.href, crumbs: name, total: rows.length, tables: [{ name: name, head: head || [], rows: rows }], text: "" };
      return upBig(p, w).then(function () { return call({ action: "vai-p-keep", page: { title: p.title, url: p.url, crumbs: name, total: rows.length, tables: [p.tables[0]], text: "" }, name: name }); }).then(function (r) {
        busyOn(false); w.remove();
        if (!r.ok) return msg("e", r.error || "Couldn't send");
        var d = msg("n", "📥 Sent <b>" + r.rows + " rows</b> (" + esc(lab + note) + ") to the BI app → ✨ vWork AI → History: view the table, ⬇ Excel, 🔬 detailed analysis and 📊 dashboard — on the web and the app. ", true);
        var bt = D.createElement("button"); bt.className = "fx"; bt.textContent = "⬇ Excel"; bt.onclick = function () { xl(); }; d.appendChild(bt);
      });
    }, function (e) { busyOn(false); w.remove(); msg("e", "Couldn't read: " + (e && e.message || e)); });
  }
  function keepData(b) {
    if (BUSY) return; busyOn(true); var w = msg("n", "", true); w.innerHTML = '<span class="dots"><i></i><i></i><i></i></span> Reading all rows…';
    var prev = ALL; ALL = true;
    getPage(w).then(function (p) {
      ALL = prev; var T = p.tables && p.tables[0];
      if (!T || !T.rows.length) { busyOn(false); w.remove(); return msg("e", "Nothing to save yet — press Query first."); }
      var T0 = p.tables[0]; p.tables = [T0];
      return zhTableEn(T0.head, T0.rows, function (m) { w.innerHTML = '<span class="dots"><i></i><i></i><i></i></span> ' + esc(m); }).then(function (x) { T0.head = x.head; T0.rows = x.rows; return upBig(p, w); }).then(function () { return call({ action: "vai-p-keep", page: { title: p.title, url: p.url, crumbs: p.crumbs, total: p.total, tables: [p.tables[0]], text: "" }, name: p.crumbs || p.title }); }).then(function (r) {
        busyOn(false); w.remove();
        if (!r.ok) return msg("e", r.error || "Couldn't save");
        var d = msg("n", "💾 Saved <b>" + r.rows + " rows</b> — in BI app → ✨ vWork AI → History (ask anything about it later). ", true);
        var bt = D.createElement("button"); bt.className = "fx"; bt.textContent = "⬇ Excel"; bt.onclick = function () { getFile(r.id, "xlsx", bt); }; d.appendChild(bt); bt.click();
      });
    }, function (e) { ALL = prev; busyOn(false); w.remove(); msg("e", "Couldn't read: " + (e && e.message || e)); });
  }
  function busyOn(on) { BUSY = on; if (R) q(".in .snd").disabled = on; }

  // ================================================================ 🧠 Agile BI mode (vivo IT's BI tool): SQL editor + errors + fields → SQL / fixes / dashboards
  var ABIF = null; try { ABIF = localStorage.getItem("__biai_abi"); } catch (e) { }
  function isAbi() { if (ABIF === "1") return true; if (ABIF === "0") return false; return /agile|敏捷|agilebi/i.test(location.href + " " + D.title) || /敏捷BI|Agile ?BI/i.test(String(D.body && D.body.innerText || "").slice(0, 4000)); }
  var ABIQ = [
    ["🧾 Write SQL for…", ""],
    ["💡 Improve Agile BI", "UX & product review of this Agile BI screen itself (not the data): what it is for; labels & wording to change (now → better); navigation, menus & tabs; key indicators, insights & summary that should be on top; UI & UX design fixes; features & functionality to add; 3-5 better alternative tools (Power BI, Tableau, Looker, Metabase, Superset…) and exactly what to copy from each; top 5 quick wins with effort and impact."],
    ["🔧 Fix the error on screen", "Read the error / message on the screen and the SQL in the editor. Explain the cause in one line and give the corrected SQL."],
    ["📖 Explain this SQL", "Explain the SQL in the editor line by line in simple words: what each table, join, filter and calculation does, and what the result will look like."],
    ["✅ Check tables & columns", "Check every table and column in the SQL in the editor against my loaded tables & columns. List any that don't exist, with the right name."],
    ["⚡ Make it faster", "The SQL in the editor is slow / times out. Rewrite it to run faster on StarRocks (filter dates early, avoid SELECT *, pre-aggregate, correct joins) and explain each change."],
    ["🧹 Format & comment", "Format the SQL in the editor neatly with comments on each block. Do not change the logic."],
    ["📅 Date filters (MTD, LMTD, last 7 days)", "Add proper date filters to the SQL in the editor: this month till date (MTD), same period last month (LMTD) and last 7 days — and show MTD vs LMTD growth %."],
    ["🏆 Top / bottom 10", "Write SQL for the top 10 and bottom 10 by sales — by state, by model and by dealer — using my tables."],
    ["📈 Month-on-month growth", "Write SQL for month-wise totals for the last 6 months with month-on-month growth % (window function LAG)."],
    ["🔗 Join tables correctly", "Which tables on this screen / in my list should be joined for this, on which keys, and with which join type? Give the SQL."],
    ["🧮 Rank · running total · % share", "Show how to add RANK, running total and % share of total (window functions) to the SQL in the editor."],
    ["🔄 Months as columns (pivot)", "Rewrite the SQL in the editor so months become columns (pivot with SUM(CASE WHEN …))."],
    ["🧪 Data quality check", "Write SQL to find duplicates, NULLs / blanks and odd values in the main table of this dataset."],
    ["📊 Best charts for this data", "Looking at this dataset's fields, suggest the best Agile BI charts (type, dimension, measure, sort, filters) for a management dashboard."],
    ["🧭 Build the dashboard step by step", "Give me click-by-click steps in Agile BI to build a dashboard from this dataset: layout, KPI cards, charts, filters, linkage and publishing."],
    ["🎯 KPI cards / indicators", "Which KPI cards / indicators should this dashboard have, with the exact measure formula (calculated field) for each?"],
    ["🗂 Dimensions vs measures", "List the fields on this screen and say which are dimensions and which are measures, and the right aggregation for each measure."],
    ["🛠 Why is my chart blank / wrong?", "My chart on this screen is blank or shows wrong numbers. List the likely reasons (filters, aggregation, data type, date field, dataset refresh) and how to check each."],
    ["🧷 Filters · drill-down · linkage", "How do I add global filters, drill-down (state → city → dealer) and chart linkage in Agile BI for this dashboard?"],
    ["🆕 New custom SQL dataset", "Steps to create a new custom SQL dataset in Agile BI on Starrocks_pro / app_vwork_indwarehouse, including field types and refresh."],
    ["🔁 Refresh / extract schedule", "How do I set the dataset refresh / extract schedule in Agile BI, and what to check if data is not updating?"],
    ["🔐 Share & permissions", "How do I publish and share this dashboard and control row-level permissions (e.g. each state sees only its own data)?"],
    ["❓ Explain this screen", "Explain this Agile BI screen: what it shows, what each part / button is for, and what I should do next."],
    ["🀄 Translate the screen", "Translate all Chinese text on this screen into English, as a short list: Chinese → English → what it does."],
    ["📝 Summary for management", "Summarise this dashboard / data for management in 5 crisp bullets with the key numbers and one action."]
  ];
  function readSql(doc) {
    var out = [];
    [].forEach.call(doc.querySelectorAll(".cm-content"), function (e) { if (vis(e)) out.push(e.innerText); });
    [].forEach.call(doc.querySelectorAll(".CodeMirror"), function (e) { if (!vis(e)) return; try { if (e.CodeMirror) return out.push(e.CodeMirror.getValue()); } catch (x) { } out.push([].map.call(e.querySelectorAll(".CodeMirror-line"), function (l) { return l.textContent; }).join("\n")); });
    [].forEach.call(doc.querySelectorAll(".monaco-editor .view-lines"), function (e) { if (!vis(e)) return; out.push([].slice.call(e.querySelectorAll(".view-line")).sort(function (a, b) { return parseFloat(a.style.top) - parseFloat(b.style.top); }).map(function (l) { return l.textContent.replace(/\u00a0/g, " "); }).join("\n")); });
    [].forEach.call(doc.querySelectorAll(".ace_editor"), function (e) { if (vis(e)) out.push([].map.call(e.querySelectorAll(".ace_line"), function (l) { return l.textContent; }).join("\n")); });
    [].forEach.call(doc.querySelectorAll("textarea"), function (e) { if (vis(e) && !e.closest("#__biai_host") && /\b(select|from|where)\b/i.test(e.value)) out.push(e.value); });
    return out.filter(function (x) { return x && x.trim(); }).join("\n\n-- next editor --\n").slice(0, 12000);
  }
  function readErrs(doc) {
    var out = [];
    [].forEach.call(doc.querySelectorAll(".el-message, .el-notification, .el-alert, .ant-message-notice, .ant-notification-notice, .ant-alert, .ant-form-item-explain-error, .el-form-item__error, [class*=error-msg], [class*=errorMsg], [class*=err-info], .el-dialog__body, .ant-modal-body"), function (e) {
      if (!vis(e) || e.closest("#__biai_host")) return; var t = tx(e); if (t && (/error|exception|fail|invalid|unknown|denied|timeout|错误|异常|失败|不存在|超时|无效/i.test(t) || /message|notification|alert|error/.test(e.className))) out.push(t.slice(0, 800));
    });
    return out.slice(0, 8).join("\n");
  }
  function abiExtra(p) { var sql = [], err = []; [D].concat(sameDocs(D, 0).slice(1)).forEach(function (d2) { var a = readSql(d2), b = readErrs(d2); if (a) sql.push(a); if (b) err.push(b); }); p.sql = sql.join("\n\n").slice(0, 12000); p.errs = err.join("\n").slice(0, 3000); p.abi = 1; return p; }

  // ---------------- 🤖 Do it: the AI works this screen for you. It sees the buttons, fields, menus and tabs, plans the next steps, does them,
  // looks again and goes on until the job is done (max 15 rounds). Save / submit / delete / pay / send / approve … are asked first; passwords never typed.
  var DOMODE = false, STOPACT = false, ELS = [];
  var ACT_RX = /^\s*(please\s+|pls\s+|kindly\s+)?(export|download|click|press|tap on|go to|goto|navigate to|filter by|type|scroll|read \d+ pages|fill in|next page|switch to|open the \S+ (menu|tab|report|page))\b/i;
  var RISKY = /save|submit|release|publish|delete|remove|approve|reject|confirm|pay\b|payment|buy|order|checkout|send|transfer|cancel|log ?out|sign ?out|unblock|upload|提交|保存|删除|发布|确认|审批|驳回|取消|付款/i;
  function labelOf(e) {
    var t = (e.getAttribute("aria-label") || "") || tx(e) || e.getAttribute("placeholder") || e.getAttribute("title") || (e.tagName === "INPUT" && /button|submit/.test(e.type) ? e.value : "") || e.getAttribute("name") || "";
    if (!t && e.id) { try { var lb = e.ownerDocument.querySelector('label[for="' + e.id + '"]'); if (lb) t = tx(lb); } catch (x) { } }
    if (!t) { var p = e.closest && e.closest(".el-form-item, .ant-form-item, label"); if (p) t = tx(p.querySelector("label, .el-form-item__label, .ant-form-item-label") || p); }
    return String(t || "").replace(/\s+/g, " ").trim().slice(0, 70);
  }
  function elMap() {
    var SEL = "a[href], button, input, select, textarea, [role=button], [role=tab], [role=menuitem], [role=option], [role=link], [role=checkbox], [role=combobox], .el-menu-item, .el-submenu__title, .el-tabs__item, .el-pager li, .btn-next, .btn-prev, .el-dropdown-menu__item, .el-select-dropdown__item, .el-checkbox, .el-radio, .ant-menu-item, .ant-menu-submenu-title, .ant-tabs-tab, .ant-select-item, .ant-pagination-item, .vxe-pager--num-btn, [onclick]";
    var out = [], seen = []; ELS = [];
    sameDocs(D, 0).forEach(function (doc) {
      [].forEach.call(doc.querySelectorAll(SEL), function (e) {
        if (out.length >= 240 || !vis(e) || (host && host.contains(e)) || seen.indexOf(e) >= 0) return;
        if (e.closest && e.closest("#__biai_host")) return;
        var tag = e.tagName.toLowerCase(), ty = (e.getAttribute("type") || "").toLowerCase(), k = tag === "a" ? "link" : tag === "select" ? "dropdown" : tag === "textarea" ? "textbox" : tag === "input" ? (/checkbox|radio/.test(ty) ? ty : /button|submit/.test(ty) ? "button" : ty === "password" ? "password" : "textbox") : (e.getAttribute("role") || (/tab/.test(e.className) ? "tab" : /menu/.test(e.className) ? "menu" : /pager|pagination|btn-next|btn-prev/.test(e.className) ? "pager" : "button"));
        var l = labelOf(e); if (!l && k !== "textbox" && k !== "dropdown") return;
        var v = k === "password" ? "" : (e.value != null && tag !== "button" && tag !== "a" ? String(e.value).slice(0, 40) : "");
        if (tag === "select") v = (e.options[e.selectedIndex] || {}).text || "";
        seen.push(e); ELS.push(e); out.push({ i: ELS.length - 1, k: k, l: l, v: v, x: e.disabled ? "disabled" : (e.getAttribute("aria-selected") === "true" || /is-active|ant-tabs-tab-active|active/.test(e.className || "")) ? "selected" : "" });
      });
    });
    return out;
  }
  function setVal(e, v) {
    var W2 = e.ownerDocument.defaultView, pr = e.tagName === "TEXTAREA" ? W2.HTMLTextAreaElement.prototype : W2.HTMLInputElement.prototype, d = Object.getOwnPropertyDescriptor(pr, "value");
    e.focus(); if (d && d.set) d.set.call(e, v); else e.value = v;
    e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true }));
  }
  function key(e, k) { ["keydown", "keypress", "keyup"].forEach(function (t) { e.dispatchEvent(new KeyboardEvent(t, { key: k, code: k, keyCode: k === "Enter" ? 13 : 0, which: k === "Enter" ? 13 : 0, bubbles: true })); }); }
  function settled() { var w = 0; return sleep(500).then(function idle() { var b = sameDocs(D, 0).some(busy); return b && w < 9000 ? sleep(300).then(function () { w += 300; return idle(); }) : null; }); }
  function askYes(text) {
    return new Promise(function (res) {
      var d = msg("n", "⚠️ " + esc(text) + '<div class="cf"><button class="y">✅ Yes, do it</button><button>⏭ Skip</button><button class="s">⏹ Stop</button></div>', true);
      var bs = d.querySelectorAll(".cf button"); bs[0].onclick = function () { d.querySelector(".cf").remove(); res("yes"); }; bs[1].onclick = function () { d.querySelector(".cf").remove(); res("skip"); }; bs[2].onclick = function () { d.querySelector(".cf").remove(); res("stop"); };
    });
  }
  function exportPages(n, say, andAsk) {   // 📚 n pages of the main table → one Excel (or kept for the next answer)
    var doc = sameDocs(D, 0).filter(function (d2) { return mainEl(d2); })[0]; if (!doc) return Promise.resolve("No table on this screen.");
    var head = null, rows = [], pg = 0, title = (readMeta(doc).crumbs || doc.title || "vWork").slice(0, 60);
    return (function one() {
      var t = mainEl(doc); if (!t) return null; var r = readOne(t); head = head || r.head; rows = rows.concat(r.rows); pg++;
      say("Read page " + pg + " of " + n + " · " + rows.length + " rows");
      if (pg >= n || STOPACT) return null;
      var b = nextBtn(doc); if (disabled(b)) return null;
      var s0 = sig(t); tap(b);
      var w = 0; return (function wait() { return sleep(400).then(function () { w += 400; var t2 = mainEl(doc); if (t2 && sig(t2) !== s0 && !busy(doc)) return one(); if (w > 12000) return null; return wait(); }); })();
    })().then(function () {
      if (!rows.length) return "Nothing to export.";
      if (andAsk) { FULL = { name: title, head: head || [], rows: rows, how: pg + " pages" }; return "Read " + pg + " page" + (pg > 1 ? "s" : "") + " (" + rows.length + " rows) — ask your question now."; }
      var bl = xlsxLocal([{ name: "Data", rows: [head || []].concat(rows) }]), url = URL.createObjectURL(bl), a = D.createElement("a");
      a.href = url; a.download = title.replace(/[^A-Za-z0-9]+/g, "_") + "_" + pg + "_pages.xlsx"; a.setAttribute("data-biai-own", "1");
      a.dispatchEvent(new MouseEvent("click", { bubbles: false, cancelable: true, view: W })); setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
      return "⬇ Excel downloaded: " + pg + " page" + (pg > 1 ? "s" : "") + ", " + rows.length + " rows.";
    });
  }
  function doStep(st, say) {
    if (st.do === "wait") return sleep(Math.min(4000, st.n || 1000)).then(function () { return "waited"; });
    if (st.do === "exportPages") return exportPages(Math.max(1, st.n || 1), say, false);
    if (st.do === "readPages") return exportPages(Math.max(1, st.n || 1), say, true);
    if (st.do === "excel") { var bt = D.createElement("button"); BUSY = false; keepData(bt); return Promise.resolve("reading every page for Excel (it downloads when done)"); }
    if (st.do === "back") { try { W.history.back(); } catch (e) { } return Promise.resolve("went back"); }
    var e = ELS[st.i];
    if (st.do === "scroll") { if (e) e.scrollIntoView({ block: st.dir === "up" ? "start" : "end" }); else { var sc = D.scrollingElement || D.documentElement; sc.scrollBy(0, (st.dir === "up" ? -1 : 1) * innerHeight * 0.8); } return Promise.resolve("scrolled " + st.dir); }
    if (!e || !e.isConnected) return Promise.resolve("element " + st.i + " not found");
    var lb = labelOf(e);
    if ((st.do === "type" || st.do === "select") && (e.type === "password" || /otp|pin|password|cvv|card|aadhaar|pan\b/i.test(lb + " " + (e.name || "")))) return Promise.resolve("skipped — you type passwords / OTP / card numbers yourself");
    var gate = st.do === "click" && RISKY.test(lb) ? askYes("Press “" + lb + "”? " + (st.why || "")) : Promise.resolve("yes");
    return gate.then(function (ok) {
      if (ok === "stop") { STOPACT = true; return "stopped by you"; }
      if (ok === "skip") return "skipped “" + lb + "” (you said no)";
      e.scrollIntoView({ block: "center" });
      if (st.do === "click") { tap(e); return "clicked “" + lb + "”"; }
      if (st.do === "type") { setVal(e, st.text); if (st.enter) key(e, "Enter"); return "typed “" + st.text + "” in “" + lb + "”"; }
      if (st.do === "key") { key(e, st.text || "Enter"); return "pressed " + (st.text || "Enter"); }
      if (st.do === "select") {
        if (e.tagName === "SELECT") { var o = [].filter.call(e.options, function (x) { return x.text.toLowerCase().indexOf(String(st.text).toLowerCase()) >= 0; })[0]; if (o) { e.value = o.value; e.dispatchEvent(new Event("change", { bubbles: true })); return "chose “" + o.text + "”"; } return "no option “" + st.text + "”"; }
        tap(e); return sleep(500).then(function () { var opt = null; sameDocs(D, 0).forEach(function (d2) { [].forEach.call(d2.querySelectorAll(".el-select-dropdown__item, .ant-select-item, [role=option], li"), function (x) { if (!opt && vis(x) && tx(x).toLowerCase() === String(st.text).toLowerCase()) opt = x; }); }); if (!opt) sameDocs(D, 0).forEach(function (d2) { [].forEach.call(d2.querySelectorAll(".el-select-dropdown__item, .ant-select-item, [role=option]"), function (x) { if (!opt && vis(x) && tx(x).toLowerCase().indexOf(String(st.text).toLowerCase()) >= 0) opt = x; }); }); if (opt) { tap(opt); return "chose “" + tx(opt) + "”"; } return "opened “" + lb + "”, no option “" + st.text + "”"; });
      }
      return "?";
    });
  }
  function act(cmd) {
    if (BUSY) return;
    build(); if (!open) toggle(true); if (VIEWK !== "chat") view("chat");
    if (!CFG.tok) { hello(); return; }
    busyOn(true); STOPACT = false; msg("u", "🤖 " + cmd);
    var w = msg("a", "", true), log = [], round = 0, GUIDE = "";
    var say = function (m) { w.innerHTML = '<span class="dots"><i></i><i></i><i></i></span> ' + esc(m) + ' <button class="fx" style="margin-left:6px">⏹ Stop</button>'; var b = w.querySelector("button"); if (b) b.onclick = function () { STOPACT = true; b.textContent = "Stopping…"; }; };
    var finish = function (t) { busyOn(false); w.innerHTML = "🤖 " + esc(t) + (GUIDE ? '<div style="margin-top:8px;padding:8px 10px;background:#FFF7E6;border-radius:10px;font-size:12.5px;white-space:pre-wrap"><b>📝 Fill these yourself:</b>\n' + esc(GUIDE) + "</div>" : "") + (log.length ? '<details style="margin-top:6px"><summary style="cursor:pointer;font-size:12px;color:#6a6f8f">' + log.length + " steps</summary>" + log.map(function (x) { return "<div style=\"font-size:12px\">• " + esc(x) + "</div>"; }).join("") + "</details>" : ""); HIST.push({ q: "🤖 " + cmd, a: t }); };
    (function next() {
      if (STOPACT) return finish("Stopped.");
      if (++round > 15) return finish("Stopped after 15 rounds — tell me the next part.");
      say(round === 1 ? "Looking at the screen…" : "Checking the screen again…");
      var E = elMap(), m = readMeta(D);
      call({ action: "vai-p-act", cmd: cmd, round: round, els: E, done: log, page: { title: D.title, url: location.href, crumbs: m.crumbs, pager: readPager(D), text: bodyText(D).slice(0, 4000) } }).then(function (r) {
        if (!r.ok) { busyOn(false); w.remove(); return msg("e", r.error || "Couldn't plan that."); }
        if (r.say) say(r.say);
        if (r.guide) GUIDE = r.guide;
        var steps = r.steps || [];
        if (!steps.length) return finish(r.say || "Done.");
        var k = 0;
        (function stepN() {
          if (STOPACT) return finish("Stopped.");
          if (k >= steps.length) return settled().then(function () { r.done ? finish((r.say || "Done") + (log.length ? " ✅" : "")) : next(); });
          var st = steps[k++]; if (st.why) say(st.why);
          doStep(st, say).then(function (res) { log.push(st.do + (st.i >= 0 ? " [" + st.i + "]" : "") + ": " + res); return /^stopped/.test(res) ? null : settled(); }).then(stepN, function (e) { log.push(st.do + ": failed " + (e && e.message || e)); stepN(); });
        })();
      }, function () { busyOn(false); w.remove(); msg("e", "No connection to the AI."); });
    })();
  }
  function go(mode, text, label) {
    if (BUSY) return;
    build(); if (!open) toggle(true); if (VIEWK !== "chat") view("chat");
    if (!CFG.tok) { hello(); return; }
    busyOn(true);
    msg("u", label || text);
    var wait = msg("a", '<span class="dots"><i></i><i></i><i></i></span> Reading the page…', true);
    getPage(wait).then(function (p) {
      LASTP = p;
      wait.innerHTML = '<span class="dots"><i></i><i></i><i></i></span> Thinking' + (p.tables[0] && p.tables[0].all ? " over " + p.tables[0].rows.length + " rows" : "") + "…";
      var A = isAbi(); if (A) abiExtra(p);
      return upBig(p, wait).then(function () { return call({ action: "vai-p-ask", mode: A ? "ask" : mode, q: text, page: p, history: HIST.slice(-6), abi: A ? 1 : 0 }); });
    }).then(function (r) {
      busyOn(false); wait.remove();
      if (!r.ok) { msg("e", r.error || "Something went wrong."); if (r.needTok) CFG.tok = ""; return; }
      HIST.push({ q: label || text, a: r.answer }); ADATA[r.id] = { p: LASTP, a: r.answer, q: label || text };
      answer(r.answer, r.id, (r.att && r.att.length) || (LASTP && LASTP.attErr && LASTP.attErr.length) ? "<p style=\"font-size:11.5px;color:#6a6f8f\">📎 " + esc((r.att || []).concat((LASTP.attErr || []).map(function (x) { return x + " — couldn't download"; })).join(" · ")) + "</p>" : "");
    }, function (e) { busyOn(false); wait.remove(); msg("e", "Couldn't read the page: " + (e && e.message || e)); });
  }
  function answer(text, id, extraHtml) {
    var d = msg("a", md(text) + (extraHtml || "") + '<div class="ac"><button data-c>📋 Copy</button><button data-f="xlsx">📊 Excel</button><button data-f="docx">📝 Word</button><button data-f="pdf">📄 PDF</button>' + (XS ? '<button data-w>💬 WhatsApp</button><button data-dash style="background:linear-gradient(135deg,#4f46e5,#9333ea);color:#fff;border:0">📈 Dashboard</button>' : "") + "</div>", true);
    if (d.querySelector("[data-dash]")) d.querySelector("[data-dash]").onclick = function () { var site = String(CFG.api || DEF_API).replace(/\/api\/auth.*$/, ""); W.open(site + "/portalbot-ai.html#dash=" + encodeURIComponent(id), "_blank"); this.textContent = "📈 Opened in a new tab"; };
    d.querySelector("[data-c]").onclick = function () { copy(text, this); };
    [].forEach.call(d.querySelectorAll(".cps"), function (b) { b.onclick = function () { var pre = b.previousElementSibling; copy(pre ? pre.textContent : "", b); }; });
    [].forEach.call(d.querySelectorAll("[data-f]"), function (b) { b.onclick = function () { getFile(id, b.dataset.f, b); }; });
    if (d.querySelector("[data-w]")) d.querySelector("[data-w]").onclick = function () { W.open("https://wa.me/?text=" + encodeURIComponent(plain(text)), "_blank"); };
    return d;
  }
  var ADATA = {};
  // 📊 Excel made right here from what the panel read — when the server file is too big or the server is busy
  function xlsxLocal(sheets) {
    var CT = [], crc = function (u) { var c, t = crc.t || (crc.t = (function () { var a = []; for (var n = 0; n < 256; n++) { c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; a[n] = c >>> 0; } return a; })()), x = 0xFFFFFFFF; for (var i = 0; i < u.length; i++) x = t[(x ^ u[i]) & 255] ^ (x >>> 8); return (x ^ 0xFFFFFFFF) >>> 0; };
    var enc = new TextEncoder(), xe = function (v) { return String(v == null ? "" : v).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ""); };
    var colN = function (i) { var s2 = ""; i++; while (i) { var m = (i - 1) % 26; s2 = String.fromCharCode(65 + m) + s2; i = Math.floor((i - 1) / 26); } return s2; };
    var files = [["[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' + sheets.map(function (_, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join("") + "</Types>"],
      ["_rels/.rels", '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ["xl/workbook.xml", '<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + sheets.map(function (sh, i) { return '<sheet name="' + xe(String(sh.name).replace(/[\\\/?*\[\]:]/g, " ").slice(0, 31)) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join("") + "</sheets></workbook>"],
      ["xl/_rels/workbook.xml.rels", '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map(function (_, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join("") + "</Relationships>"]];
    sheets.forEach(function (sh, i) { var x = ['<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'];
      sh.rows.forEach(function (r, ri) { x.push('<row r="' + (ri + 1) + '">' + r.map(function (v, ci) { var ref = colN(ci) + (ri + 1), t = String(v == null ? "" : v).trim(), n = t.replace(/,/g, ""); return ri > 0 && /^-?\d+(\.\d+)?$/.test(n) && n.length < 15 && !/^0\d/.test(n) ? '<c r="' + ref + '"><v>' + n + "</v></c>" : '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + xe(t) + "</t></is></c>"; }).join("") + "</row>"); });
      x.push("</sheetData></worksheet>"); files.push(["xl/worksheets/sheet" + (i + 1) + ".xml", x.join("")]); });
    var parts = [], cd = [], off = 0;
    files.forEach(function (f) { var nm = enc.encode(f[0]), dt = enc.encode(f[1]), c = crc(dt), h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint32(14, c, true); h.setUint32(18, dt.length, true); h.setUint32(22, dt.length, true); h.setUint16(26, nm.length, true);
      var e = new DataView(new ArrayBuffer(46)); e.setUint32(0, 0x02014b50, true); e.setUint16(4, 20, true); e.setUint16(6, 20, true); e.setUint16(8, 0x0800, true); e.setUint32(16, c, true); e.setUint32(20, dt.length, true); e.setUint32(24, dt.length, true); e.setUint16(28, nm.length, true); e.setUint32(42, off, true);
      parts.push(new Uint8Array(h.buffer), nm, dt); cd.push(new Uint8Array(e.buffer), nm); off += 30 + nm.length + dt.length; });
    var cdl = cd.reduce(function (a, b) { return a + b.length; }, 0), z = new DataView(new ArrayBuffer(22)); z.setUint32(0, 0x06054b50, true); z.setUint16(8, files.length, true); z.setUint16(10, files.length, true); z.setUint32(12, cdl, true); z.setUint32(16, off, true);
    return new Blob(parts.concat(cd).concat([new Uint8Array(z.buffer)]), { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  }
  function excelLocal(id, b) {
    var A = ADATA[id]; if (!A || !A.p) return false;
    var sh = [{ name: "AI answer", rows: [["vWork AI"], [A.q || ""], [""]].concat(String(A.a).replace(/\*\*/g, "").split("\n").map(function (l) { return [l]; })) }];
    (A.p.tables || []).slice(0, 5).forEach(function (t, i) { if (t.rows && t.rows.length) sh.push({ name: (i ? "Data " + (i + 1) : "Data"), rows: [t.head || []].concat(t.rows) }); });
    var bl = xlsxLocal(sh), url = URL.createObjectURL(bl), a = D.createElement("a"); a.href = url; a.download = ("vWork_AI_" + String(A.p.title || "answer").replace(/[^A-Za-z0-9]+/g, "_").slice(0, 50)) + ".xlsx"; a.setAttribute("data-biai-own", "1");
    a.dispatchEvent(new MouseEvent("click", { bubbles: false, cancelable: true, view: W })); setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
    b.textContent = "✅ Downloaded"; return true;
  }
  function getFile(id, fmt, b) {
    if (fmt === "xlsx" && !W.__biAiAppMode && ADATA[id] && ADATA[id].p && (ADATA[id].p.tables || []).reduce(function (n, t) { return n + (t.rows ? t.rows.length : 0); }, 0) > 15000 && excelLocal(id, b)) return;   // very big: made here, no server size limit
    var t0 = b.textContent; b.textContent = "⏳ " + t0.replace(/^\S+\s/, ""); b.disabled = true;
    call({ action: "vai-p-file", id: id, fmt: fmt }).then(function (r) {
      b.disabled = false; b.textContent = t0;
      if (!r.ok) { if (fmt === "xlsx" && !W.__biAiAppMode && excelLocal(id, b)) return; return msg("e", r.error || "Couldn't make the file"); }
      if (r.hindi) msg("n", "The PDF can't show Hindi letters — use 📝 Word for Hindi text.");
      save(r.b64, r.name, r.mime, b);
    });
  }
  function save(b64, name, mime, b) {
    try { if (W.AndroidDL && W.AndroidDL.save) { W.AndroidDL.save(b64, name, mime); b.textContent = "✅ Saved in Downloads"; return; } } catch (e) { }
    if (!EXT && W.__biAiAppMode) { msg("n", "Update the vivo BI Admin app to 9.6 to save files from here — or open BI app → ✨ vWork AI → 🕘 History → ⬇."); return; }
    try {
      var bin = atob(b64), u8 = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      var url = URL.createObjectURL(new Blob([u8], { type: mime })), a = D.createElement("a"); a.href = url; a.download = name; a.setAttribute("data-biai-own", "1");
      // not added to the page and not a.click(): the export catcher (keeps vWork's own exports for the AI) must not hold the panel's own file
      a.dispatchEvent(new MouseEvent("click", { bubbles: false, cancelable: true, view: W })); setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
      b.textContent = "✅ Downloaded";
    } catch (e) { msg("e", "Couldn't save the file: " + e.message); }
  }
  function plain(t) { return String(t).replace(/\*\*(.+?)\*\*/g, "*$1*").replace(/^#{1,4}\s*/gm, ""); }
  function copy(t, b) {
    var v = plain(t), ok = function () { b.textContent = "✅ Copied — paste in vChat / WhatsApp"; };
    try { if (navigator.clipboard && W.isSecureContext) return navigator.clipboard.writeText(v).then(ok, fb); } catch (e) { }
    fb();
    function fb() { var a = D.createElement("textarea"); a.value = v; a.style.position = "fixed"; a.style.opacity = "0"; (D.body || D.documentElement).appendChild(a); a.select(); try { D.execCommand("copy"); ok(); } catch (e) { } a.remove(); }
  }

  // ---------------------------------------------------------------- 🧮 formula templates
  function fxList() {
    var lg = q(".lg");
    if (!CFG.logic.length) { lg.innerHTML = '<div class="m n">' + (CFG.tok ? "Loading the formulas…" : "Connect the panel first (BI → ✨ vWork AI).") + "</div>"; if (CFG.tok) ping(); return; }
    lg.innerHTML = '<div class="rd" style="padding:0 0 8px">Exact results worked out over ' + (ALL ? "<b>all pages</b>" : "the rows on screen") + ' of the biggest table. The Excel keeps the real formulas.</div>' +
      CFG.logic.map(function (L, i) { return '<div class="it" data-i="' + i + '"><b>' + esc(L.n) + "</b><div>" + esc(L.d) + '</div><div><code>' + esc(L.f) + "</code></div></div>"; }).join("");
    [].forEach.call(lg.querySelectorAll(".it"), function (it) { it.onclick = function () { fxForm(CFG.logic[+it.dataset.i]); }; });
  }
  function fxForm(L) {
    var lg = q(".lg"); lg.innerHTML = '<div class="m a"><span class="dots"><i></i><i></i><i></i></span> Reading the columns…</div>';
    getPage(lg.firstChild).then(function (p) {
      var T = p.tables.slice().sort(function (a, b) { return b.rows.length - a.rows.length; })[0];
      if (!T || !T.head.length) { lg.innerHTML = '<button class="bk">‹ Formulas</button><div class="m e">No table with column names on this screen. Open a report and press Query.</div>'; lg.querySelector(".bk").onclick = fxList; return; }
      var opts = function (opt) { return (opt ? '<option value="">(none)</option>' : '<option value="">— choose —</option>') + T.head.map(function (h, i) { return '<option value="' + esc(h || String(i)) + '">' + esc(h || "Column " + (i + 1)) + "</option>"; }).join(""); };
      var guess = function (rx) { for (var i = 0; i < T.head.length; i++) if (rx.test(T.head[i])) return T.head[i]; return ""; };
      lg.innerHTML = '<button class="bk">‹ Formulas</button><div class="fm"><b>' + esc(L.n) + '</b><div class="rd" style="padding:2px 0 0">' + esc(L.d) + " · " + T.rows.length + " rows" + (T.all ? " (all pages)" : " (this page)") + "</div>" +
        (L.a ? '<div class="lb">' + esc(L.a) + '</div><select data-p="a">' + opts(/optional/.test(L.a)) + "</select>" : "") +
        (L.b ? '<div class="lb">' + esc(L.b) + '</div><select data-p="b">' + opts(/optional/.test(L.b)) + "</select>" : "") +
        (L.c ? '<div class="lb">' + esc(L.c) + '</div><select data-p="c">' + opts(false) + "</select>" : "") +
        (L.k ? '<div class="lb">' + esc(L.k) + '</div><input data-p="k" value="' + (/N /.test(L.k) ? "10" : "") + '">' : "") +
        '<button class="go">▶ Work it out</button></div>';
      var sel = function (k) { return lg.querySelector('[data-p="' + k + '"]'); };
      if (sel("a") && /date/i.test(L.a)) sel("a").value = guess(/date|time|日期/i); else if (sel("a") && /owner|creator/i.test(L.a)) sel("a").value = guess(/creat|owner|handler|assign|staff|name/i); else if (sel("a")) sel("a").value = guess(/state|area|region|status|type/i);
      if (sel("b") && /status/i.test(L.b)) sel("b").value = guess(/status|stage|state$/i);
      lg.querySelector(".bk").onclick = fxList;
      lg.querySelector(".go").onclick = function () {
        var spec = { t: L.id }; ["a", "b", "c", "k"].forEach(function (k) { if (sel(k)) spec[k] = sel(k).value; });
        var go2 = this; go2.disabled = true; go2.textContent = "⏳ Working it out…";
        call({ action: "vai-p-logic", spec: spec, page: { title: p.title, url: p.url, crumbs: p.crumbs, tables: [T] } }).then(function (r) {
          go2.disabled = false; go2.textContent = "▶ Work it out";
          if (!r.ok) { lg.insertAdjacentHTML("beforeend", '<div class="m e" style="margin-top:8px">' + esc(r.error) + "</div>"); return; }
          view("chat"); msg("u", "🧮 " + r.result.title);
          var res = r.result, isP = res.head.map(function (h) { return /%|share|achiev|growth|change/i.test(h); });
          var tbl = '<div class="tw"><table><tr>' + res.head.map(function (h) { return "<th>" + esc(h) + "</th>"; }).join("") + "</tr>" + res.rows.slice(0, 60).map(function (row) { return "<tr>" + row.map(function (c, i) { return "<td>" + esc(typeof c === "number" ? (isP[i] && Math.abs(c) <= 50 ? (Math.round(c * 1000) / 10) + "%" : Math.round(c * 100) / 100) : c) + "</td>"; }).join("") + "</tr>"; }).join("") + "</table></div>" + (res.rows.length > 60 ? "<p>… " + (res.rows.length - 60) + " more rows in the Excel</p>" : "");
          var d = answer("**" + res.title + "**\n" + (res.note ? res.note + "\n" : "") + "Formula: `" + res.formula + "`", r.id, tbl);
          var ex = D.createElement("button"); ex.textContent = "✨ Explain with AI"; d.querySelector(".ac").insertBefore(ex, d.querySelector(".ac").firstChild);
          ex.onclick = function () { explain(res); };
        });
      };
    });
  }
  function explain(res) {
    if (BUSY) return; busyOn(true);
    msg("u", "✨ Explain: " + res.title);
    var wait = msg("a", '<span class="dots"><i></i><i></i><i></i></span> Thinking…', true);
    call({ action: "vai-p-ask", mode: "ins", q: "Explain this formula result for my team: what it shows, what stands out, and what to do.", page: { title: res.title, tables: [{ name: res.title, head: res.head, rows: res.rows.map(function (r) { return r.map(String); }) }] }, history: [] }).then(function (r) {
      busyOn(false); wait.remove();
      if (!r.ok) return msg("e", r.error);
      answer(r.answer, r.id);
    });
  }
  // the vWork app keeps the same page and swaps its content; put the button back if the page drops it
  setInterval(function () { if (host && D.body && !D.body.contains(host)) { host = null; build(); if (open) q(".pan").classList.add("on"); } }, 2000);

  // ================================================================ 🀄 English on this page — button, pill and "what does this do?" card
  var ZKIND = { btn: "🔘 Button", menu: "📂 Menu", tab: "🗂 Tab", field: "✏️ Field", col: "📊 Column", status: "🏷 Status", msg: "💬 Message", title: "🔤 Title", unit: "🔢 Counter", dept: "🏢 Team", term: "📘 Word", text: "📝 Text", name: "👤 Name", chat: "💬 Chat" };
  var ZRISK = ["", "⚠️ Changes or sends data", "⛔ Deletes, or can't be undone"];
  function siteUrl(p) { return String(CFG.api || DEF_API).replace(/\/api\/.*$/, "") + p; }
  function zhAsk0(items, o, cb, title) { call({ action: "vai-p-mb-t", items: items, quick: o && o.quick ? 1 : 0, explain: !(o && o.explain === false), title: String(title || readMeta(D).crumbs || D.title || "").slice(0, 160), src: location.hostname }).then(cb, function () { cb(null); }); }
  function zhJob() { return Object.keys(W).some(function (k) { return /^__bi(Perm|Ubl|Bot|Imq|Ilog|Elog|Evd|Mcfg|Mail|Vw)Run$/.test(k); }); }   // a BI job works this tab by its labels: leave the words alone
  function zhTell() { var m = { biaiZh: { on: ZH.on, raw: ZH.raw, ex: ZH.ex } }; crossFrames().forEach(function (f) { try { f.contentWindow.postMessage(m, "*"); } catch (e) { } }); }
  function zhToggle(v, quiet) {
    v = v == null ? !ZH.on : v; if (v && !CFG.tok) { toggle(true); return hello("To see this page in English, connect the panel to your BI login first: BI app (or website) → ✨ vWork AI → Connect."); }
    if (v && zhJob()) { if (!quiet) { toggle(true); msg("n", "⏸ A BI job is working in this tab and finds its buttons by their words, so the page stays as it is. Open the page in another tab to see it in English."); } return; }
    if (v) { ZH.ask = zhAsk0; ZH.note = ""; zhStart(); } else zhStop();
    try { localStorage.setItem("__bi_zh_on", v ? "1" : "0"); } catch (e) { } zhTell(); chips(); zhPill();
  }
  function zhCount() { var n = 0, w = 0, note = ZH.note; Object.keys(ZH.fr).forEach(function (k) { n += ZH.fr[k].n; w += ZH.fr[k].w; note = note || ZH.fr[k].note; }); return { n: ZH.T.length + n, w: Object.keys(ZH.wait).filter(function (k) { return !ZH.wait[k].hid; }).length + w, note: note }; }
  function zhPill() {
    if (!R || !R.querySelector) return; var p = R.querySelector(".zhp"), off = !ZH.on, offer = off && !ZH.ex && ZH.offer; if (off && !offer && !ZH.ex) { if (p) p.remove(); return; }
    if (!p) { p = D.createElement("div"); p.className = "zhp"; R.appendChild(p); }
    if (offer) { p.innerHTML = '<span>🀄 Chinese page</span><button data-z="on">Show in English</button><button data-z="no" title="Not now">✕</button>'; }
    else if (off) p.innerHTML = '<span>❓ Tap anything to see what it does</span><button data-z="ex">Done</button>';
    else { var c = zhCount(), bad = c.note && c.note !== "tok"; p.innerHTML = "<span>" + (ZH.raw ? "🀄 Original" : c.w && !bad ? '<i class="sp"></i> ' + c.w + " to go" : "🀄 English") + '</span><button data-z="raw" title="' + (ZH.raw ? "Back to English" : "Show the original words") + '">' + (ZH.raw ? "EN" : "中") + '</button><button data-z="ex" class="' + (ZH.ex ? "on" : "") + '" title="Tap anything on the page to see what it does">' + (ZH.ex ? "Done" : "❓") + '</button><button data-z="off" title="Switch off">✕</button>' + (bad ? '<em title="' + esc(c.note) + '">⏳ ' + c.w + " waiting</em>" : ""); }
    [].forEach.call(p.querySelectorAll("button"), function (b) { b.onclick = function () { var k = b.dataset.z; if (k === "on") { ZH.offer = 0; zhToggle(true); } else if (k === "no") { ZH.offer = 0; try { sessionStorage.setItem("__bi_zh_no", "1"); } catch (e) { } zhPill(); } else if (k === "raw") { zhRaw(!ZH.raw); zhTell(); zhPill(); } else if (k === "ex") zhExSet(!ZH.ex); else zhToggle(false); }; });
  }
  function zhExSet(v) { zhExplain(v); if (!v) { var c = R.querySelector(".zhc"); if (c) c.remove(); } zhTell(); zhPill(); if (v && open && innerWidth < 700) toggle(false); }
  function zhCard(r) {
    if (!R) return; var c = R.querySelector(".zhc"); if (!c) { c = D.createElement("div"); c.className = "zhc"; R.appendChild(c); }
    if (!r) { c.innerHTML = '<div class="zx">There is no text here to explain. Tap a button, a column title or a word.</div>'; clearTimeout(ZH.tc); ZH.tc = setTimeout(function () { c.remove(); }, 2500); return; } clearTimeout(ZH.tc);
    var v = r.v, zh = ZR.test(r.z), en = v ? v[0] : r.e, kind = r.h ? "" : r.box ? ZKIND.field : v && v[1] && v[1] !== "text" ? ZKIND[v[1]] || "" : r.btn ? ZKIND.btn : "", risk = v ? Math.max(0, Math.min(2, Math.round(+v[3] || 0))) : 0;
    c.innerHTML = '<button class="cx" title="Close">✕</button><div class="zt">' + esc(en) + "</div>" + (zh ? '<div class="zo">' + esc(r.z) + "</div>" : "") + '<div class="zk">' + (kind ? "<span>" + kind + "</span>" : "") + (risk ? '<span class="r' + risk + '">' + ZRISK[risk] + "</span>" : r.btn && v && !r.h && !/^(unit|status|name)$/.test(v[1]) ? '<span class="r0">✅ Safe to press</span>' : "") + "</div>" +
      (r.h ? '<div class="zd">📊 Column <b>' + esc(r.hv ? r.hv[0] : r.h.e) + "</b>" + (r.hv && r.hv[2] ? " — " + esc(r.hv[2]) : "") + "</div>" : "") + '<div class="zd zw">' + (v && v[2] ? esc(v[2]) : "") + '</div><div class="ac"><button class="mr">✨ Tell me more</button>' + (zh ? '<button class="fxw">✏️ Correct the word</button>' : "") + "</div>";
    c.querySelector(".cx").onclick = function () { c.remove(); };
    var more = function (b) {
      if (b) b.disabled = true; var w = c.querySelector(".zw"), was = w.innerHTML; w.innerHTML = was + ' <span class="dots"><i></i><i></i><i></i></span>';
      call({ action: "vai-p-mb-x", z: r.z, e: en, title: r.title + (r.h ? " · column " + (r.hv ? r.hv[0] : r.h.e) : ""), near: r.near }).then(function (x) { if (!w.isConnected) return; if (!x || !x.ok) { w.innerHTML = was + '<div class="zx">' + esc((x && x.error) || "No answer — try again.") + "</div>"; if (b) b.disabled = false; return; } if (b) b.remove(); w.innerHTML = [["", x.does], ["When: ", x.when], ["Example: ", x.example], ["⚠️ ", x.careful]].filter(function (q2) { return q2[1]; }).map(function (q2) { return "<p>" + (q2[0] ? "<b>" + q2[0] + "</b>" : "") + esc(q2[1]) + "</p>"; }).join(""); });
    };
    var mb = c.querySelector(".mr"); mb.onclick = function () { more(mb); }; if (!(v && v[2]) && !(r.hv && r.hv[2]) && kind !== ZKIND.name && kind !== ZKIND.unit) more(mb);
    var fw = c.querySelector(".fxw"); if (fw) fw.onclick = function () {
      var a = c.querySelector(".ac"); a.innerHTML = '<input class="zi" maxlength="160"><button class="sv">Save</button>'; var i = a.querySelector("input"); i.value = en; i.focus(); i.onkeydown = i.onkeyup = i.onkeypress = function (e) { e.stopPropagation(); if (e.type === "keydown" && e.key === "Enter") a.querySelector(".sv").click(); };
      a.querySelector(".sv").onclick = function () { var e2 = i.value.trim(); if (!e2 || ZR.test(e2)) return i.focus(); var sb = this; sb.disabled = true; call({ action: "vai-p-mb-gl-save", z: r.z, e: e2, k: v ? v[1] : "term", d: v ? v[2] : "", r: v ? v[3] : 0 }).then(function (x) { sb.disabled = false; if (!x || !x.ok) { a.insertAdjacentHTML("beforeend", '<div class="zx">' + esc((x && x.error) || "Couldn't save — try again.") + "</div>"); return; }
        var k = zhKey(r.z), nv2 = [e2, v ? v[1] : "term", v ? v[2] : "", v ? v[3] : 0, "team"]; ZH.mem[k] = nv2; zhSave(); if (ZH.on && !ZH.raw) { zhRaw(true); zhRaw(false); } crossFrames().forEach(function (f) { try { f.contentWindow.postMessage({ biaiZhFix: { k: k, v: nv2 } }, "*"); } catch (e) { } }); c.querySelector(".zt").textContent = e2; a.innerHTML = '<div class="zg">✅ Saved ' + (x.scope === "team" ? "for everyone in BI" : "for you") + ".</div>"; }); };
    };
  }
  W.addEventListener("message", function (e) {   // report windows from another vivo site
    var d = e.data; if (!d || !(d.biaiZhT || d.biaiZhS || d.biaiZhP || d.biaiWrM || d.biaiWrN)) return; var L = crossFrames(), i = -1; L.some(function (f, k) { if (f.contentWindow === e.source) { i = k; return true; } return false; }); if (i < 0) return;
    if (d.biaiZhT && ZH.on && Array.isArray(d.items)) { var src = e.source, o = d.o || {}, or = e.origin && e.origin !== "null" ? e.origin : "*"; zhAsk0(d.items.slice(0, 160), { quick: o.quick, explain: o.explain }, function (r) { try { src.postMessage({ biaiZhR: d.biaiZhT, r: r }, or); } catch (x) { } }, d.title); }
    if (d.biaiZhS) { ZH.fr[i] = { n: +d.biaiZhS.n || 0, w: +d.biaiZhS.w || 0, note: d.biaiZhS.note ? String(d.biaiZhS.note).slice(0, 200) : "" }; zhState(); }
    if (d.biaiWrM && d.biaiWrM.t) wrAdd(String(d.biaiWrM.t), /^(err|warn|ok|info|ask)$/.test(d.biaiWrM.k) ? d.biaiWrM.k : "info");
    if (d.biaiWrN && d.biaiWrN.u) { var y = d.biaiWrN; WR.net.unshift({ u: String(y.u).slice(0, 200), how: String(y.how).slice(0, 8), http: +y.http || 0, code: String(y.code || "").slice(0, 40), m: String(y.m || "").slice(0, 500), tr: String(y.tr || "").slice(0, 80), at: Date.now() }); WR.net.length = Math.min(WR.net.length, 10); }
    if (d.biaiZhP && ZH.ex) { var p = d.biaiZhP; zhCard({ z: String(p.z || "").slice(0, 400), e: String(p.e || "").slice(0, 400), v: Array.isArray(p.v) ? p.v : null, h: p.h && p.h.z ? p.h : null, hv: Array.isArray(p.hv) ? p.hv : null, near: Array.isArray(p.near) ? p.near : [], btn: !!p.btn, box: !!p.box, title: String(p.title || "") }); }
  });
  function zhAuto() {   // remembered from last time, or offered when a page is mostly Chinese
    var last = ""; try { last = localStorage.getItem("__bi_zh_on") || ""; } catch (e) { }
    setInterval(function () { if (ZH.on || ZH.ex) { zhTell(); if (ZH.on && zhJob()) { zhStop(); zhTell(); chips(); zhPill(); } } }, 3000);
    var look = function () {
      if (ZH.on || !R || !CFG.tok || zhJob()) return; if (last === "1") { last = ""; return zhToggle(true, true); }
      var no = ""; try { no = sessionStorage.getItem("__bi_zh_no") || localStorage.getItem("__bi_zh_on") || ""; } catch (e) { } if (no) return;
      var n = 0; sameDocs(D, 0).forEach(function (d) { var w = d.createTreeWalker(d.body || d, 4, null, false), t; while (n < 13 && (t = w.nextNode())) if (ZR.test(t.data) && !zhSkip(t.parentNode) && vis(t.parentNode)) n++; }); if (n > 12) { ZH.offer = 1; zhPill(); }
    };
    [2500, 7000, 15000].forEach(function (ms) { setTimeout(look, ms); });
  }
  // the table that goes to Excel / BI: Chinese titles and values in English too, when the page is shown in English
  function zhTableEn(head, rows, say) {
    if (!ZH.on || ZH.raw) return Promise.resolve({ head: head, rows: rows, n: 0 }); var U = {}, un = 0, add = function (v) { if (typeof v !== "string" || !ZR.test(v) || v.length > 300) return; var k = zhKey(v); if (!zhGet(k) && !U[k] && un < 1500) { U[k] = v.trim(); un++; } }; head.forEach(add); rows.forEach(function (r) { r.forEach(add); });
    var ks = Object.keys(U), parts = [], put = function (L, r) { L.forEach(function (k, i) { var o = r && r.out && r.out[i]; if (o && o.e) { ZH.mem[k] = [String(o.e), o.k || "text", o.d || "", +o.r || 0, o.src || "ai"]; delete U[k]; } }); };
    var run = function (keys, size, o) { parts = []; for (var i = 0; i < keys.length; i += size) parts.push(keys.slice(i, i + size)); var j = 0; return (function next() { if (j >= parts.length) return Promise.resolve(); var L = parts[j++]; if (say) say("Putting the table into English… " + Math.round(100 * (j - 1) / parts.length) + "%"); return new Promise(function (res) { zhAsk0(L.map(function (k, i) { return { i: i, z: U[k] }; }), o, function (r) { put(L, r); res(); }); }).then(next); })(); };
    return run(ks, 150, { quick: 1 }).then(function () { return run(Object.keys(U).slice(0, 480), 40, { explain: false }); }).then(function () { zhSave(); var n = 0, f = function (v) { if (typeof v !== "string" || !ZR.test(v)) return v; var g = zhGet(zhKey(v)); if (g) { n++; return zhShape(v, zhKey(v), g[0]).trim(); } return v; }; return { head: head.map(f), rows: rows.map(function (r) { return r.map(f); }), n: n }; });
  }
  // the message that just appeared: its English at once (when it is Chinese) and one tap to the fix
  function wrTipOff() { try { return localStorage.getItem("__bi_wr_off") === "1"; } catch (e) { return false; } }
  function wrTip(m) {
    if (!R || !CFG.tok || wrTipOff() || AREAD || BUSY || zhJob()) return; var zh = ZR.test(m.t); var soft = m.k !== "err" && m.k !== "warn"; if (!zh && soft || m.t.length > 700) return;
    var show = function (e) {
      if (WR.msgs[0] !== m) return; var p = R.querySelector(".wrt"); if (!p) { p = D.createElement("div"); p.className = "wrt"; R.appendChild(p); } p.className = "wrt " + m.k + (open ? " up" : "");
      p.innerHTML = '<button class="cx" title="Close">✕</button><div class="wt">' + ({ err: "⛔", warn: "⚠️", ok: "✅", ask: "❓" }[m.k] || "💬") + " " + esc(String(e || m.t).slice(0, 260)) + "</div>" + (zh ? '<div class="zo">' + esc(m.t.slice(0, 120)) + "</div>" : "") + (m.d ? '<div class="zd">' + esc(m.d) + "</div>" : "") + '<div class="ac">' + (soft ? "" : '<button class="gx">🛟 Find the fix</button>') + '<button class="nx">Don\'t show these</button></div>';
      p.querySelector(".cx").onclick = function () { p.remove(); }; p.querySelector(".nx").onclick = function () { try { localStorage.setItem("__bi_wr_off", "1"); } catch (x) { } p.innerHTML = '<div class="wt">OK — messages are no longer shown here. 🛟 War Room in the ✨ panel still remembers the last ones.</div>'; setTimeout(function () { p.remove(); }, 3500); };
      var g = p.querySelector(".gx"); if (g) g.onclick = function () { p.remove(); wrOpen(); wrGo(""); }; clearTimeout(WR.tt); WR.tt = setTimeout(function () { p.remove(); }, m.k === "ask" ? 30000 : soft ? 6000 : 20000);
    };
    if (!zh) return show(""); wrEn(m.t, function (e) { m.e = e; var g = zhGet(zhKey(m.t)); m.d = m.k === "ask" && g ? g[2] : ""; show(e); });
  }
  function wrEn(t, cb) {   // a pop-up line by line: dictionary first, then the AI
    var L = t.split("\n").slice(0, 12), out = L.slice(), need = []; L.forEach(function (x, i) { if (!ZR.test(x)) return; var g = zhGet(zhKey(x)); if (g) out[i] = g[0]; else need.push(i); }); if (!need.length) return cb(out.join(" · "));
    var ask = function (o, next) { zhAsk0(need.map(function (i) { return { i: i, z: L[i] }; }), o, function (r) { need = need.filter(function (i) { var g = r && r.out && r.out[i]; if (!g || !g.e) return true; out[i] = g.e; if (g.src !== "draft") { ZH.mem[zhKey(L[i])] = [String(g.e), g.k || "msg", g.d || "", +g.r || 0, g.src || "ai"]; } return false; }); next(); }); };
    ask({ quick: 1 }, function () { if (!need.length) return cb(out.join(" · ")); ask({ explain: false }, function () { cb(out.join(" · ")); }); });
  }
  function wrAgo(t) { var s = Math.round((Date.now() - t) / 1000); return s < 5 ? "now" : s < 60 ? s + " s ago" : Math.round(s / 60) + " min ago"; }
  function wrFound() {   // what looks wrong right now, newest first
    var now = Date.now(), on = [], out = [], seen = {}, one = function (t) { return zhKey(t).replace(/\s+/g, ""); };
    sameDocs(D, 0).forEach(function (d) { [].forEach.call(d.querySelectorAll(WRB + "," + WRF), function (el) { if (!vis(el) || on.length > 7) return; var t = wrText(el).slice(0, 700); if (t.length > 1 && on.indexOf(t) < 0) on.push(t); }); });
    WR.msgs.filter(function (m) { return now - m.at < 6 * 60e3 && m.k !== "ok" && (m.k !== "ask" || on.some(function (t) { return one(t).indexOf(one(m.t)) >= 0; })); }).slice(0, 5).forEach(function (m) { seen[one(m.t)] = 1; out.push({ s: m.k === "ask" ? "Question" : "Message", t: m.t, e: m.e || "", at: m.at }); });
    on.forEach(function (t) { var k = one(t); if (!Object.keys(seen).some(function (y) { return k === y || k.indexOf(y) >= 0; })) { seen[k] = 1; out.push({ s: "On screen", t: t, e: "", at: now }); } });
    WR.net.filter(function (n) { return now - n.at < 6 * 60e3; }).slice(0, 4).forEach(function (n) {   // the call behind a message belongs to that message
      var c = n.how + " " + n.u + (n.http === 200 && n.code ? "" : n.http ? " → HTTP " + n.http : " → no answer") + (n.code && n.code !== String(n.http) ? " → code " + n.code : "") + (n.tr ? " (trace " + n.tr + ")" : ""), m = n.m && out.filter(function (x) { return !x.c && one(x.t).indexOf(one(n.m)) >= 0; })[0];
      if (m) m.c = c; else out.push({ s: "Failed call", t: c + (n.m ? ": " + n.m : ""), e: "", at: n.at });
    });
    return out;
  }
  function wrOpen() {
    if (!open) toggle(true); if (!CFG.tok) return hello(); view("chat"); var tp = R.querySelector(".wrt"); if (tp) tp.remove(); var L = (WR.found = wrFound()), old = R.querySelector(".wrb"); if (old) old.parentNode.remove();
    var d = msg("a", '<div class="wrb"><b>🛟 War Room</b> — ' + (L.length ? "this is what I caught on the page:" : "I don't see an error on this page. Say what is wrong, or paste the message.") + '<div class="wl">' + L.map(function (x, i) { return '<div class="wi"><div><b>' + esc(x.s) + "</b> · " + wrAgo(x.at) + "<br>" + esc(x.t.slice(0, 260)) + (x.e && x.e !== x.t ? '<div class="we">' + esc(x.e.slice(0, 260)) + "</div>" : "") + (x.c ? '<div class="wh">' + esc(x.c.slice(0, 220)) + "</div>" : "") + '</div><button data-i="' + i + '" title="Leave this out">✕</button></div>'; }).join("") + '</div><textarea class="wq" rows="2" placeholder="' + (L.length ? "Anything to add? (optional) — what were you doing?" : "e.g. Submit does nothing · this total looks wrong · what does this error mean?") + '"></textarea><label class="wsc"><input type="checkbox" checked> Add what this page shows (title, filters, first rows)</label><div class="ac"><button class="gx">▶ Find the cause and the fix</button></div></div>', true);
    var ta = d.querySelector(".wq"); ta.onkeydown = ta.onkeyup = ta.onkeypress = function (e) { e.stopPropagation(); }; [].forEach.call(d.querySelectorAll(".wi button"), function (b) { b.onclick = function () { WR.found[+b.dataset.i] = null; b.parentNode.remove(); }; });
    d.querySelector(".gx").onclick = function () { var v = ta.value.trim(); if (!v && !WR.found.some(Boolean)) { ta.focus(); return; } wrGo(v, d.querySelector(".wsc input").checked); };
  }
  function wrGo(txt, scr) {
    var L = (WR.found || wrFound()).filter(Boolean), old = R.querySelector(".wrb"); if (old) old.parentNode.remove(); if (BUSY) return; busyOn(true); if (scr == null) scr = true;
    msg("u", "🛟 " + (txt || (L[0] ? L[0].t.slice(0, 160) : "Check this page"))); var w = msg("a", '<span class="dots"><i></i><i></i><i></i></span> Opening the case…', true);
    (scr ? snapAll() : Promise.resolve(null)).then(function (p) {
      var o = []; if (txt) o.push(txt); L.forEach(function (x) { o.push(x.s.toUpperCase() + " (" + wrAgo(x.at) + "): " + x.t + (x.c ? "\nCALL BEHIND IT: " + x.c : "")); });
      if (p) { o.push("PAGE: " + (p.crumbs || p.title || "") + " · " + location.host + location.pathname + (location.hash ? location.hash.split("?")[0] : "")); if (p.filters) o.push("FILTERS: " + String(p.filters).slice(0, 700)); var T = p.tables && p.tables[0]; if (T && T.head) o.push("TABLE ON SCREEN (" + T.rows.length + " rows" + (p.total ? ", " + p.total : "") + "):\n" + [T.head].concat(T.rows.slice(0, L.length ? 6 : 14)).map(function (r) { return r.map(function (c) { return String(c).slice(0, 40); }).join(" | "); }).join("\n").slice(0, 3500)); else if (p.text) o.push("PAGE TEXT:\n" + String(p.text).slice(0, 1800)); }
      return call({ action: "vai-p-wr-new", text: o.join("\n\n").slice(0, 19000), page: (p && (p.crumbs || p.title)) || D.title, url: location.origin + location.pathname });
    }).then(function (r) {
      if (!r || !r.ok) { busyOn(false); w.remove(); return msg("e", (r && r.error) || "Couldn't open the case — try again."); }
      var id = r.id, t0 = Date.now(), miss = 0; WR.job = id; (function poll() {
        call({ action: "vai-p-wr-get", id: id, lite: 1 }).then(function (x) {
          if (!w.isConnected) { busyOn(false); return; } var C = x && x.c; if (!C) { if (++miss > 5) { busyOn(false); w.innerHTML = "The case is saved — open 🛟 War Room in BI to see the answer."; return; } return setTimeout(poll, 4000); } miss = 0;
          if (C.st === "run") { w.innerHTML = '<span class="dots"><i></i><i></i><i></i></span> ' + esc(C.now || "Working…") + '<div class="wbar"><i style="width:' + Math.min(96, 8 + (C.stage || 0) * 15) + '%"></i></div>'; if (C.stuck || Date.now() - t0 > 6 * 60e3) { busyOn(false); w.innerHTML = "This one takes longer — the answer will be in BI → 🛟 War Room."; return; } return setTimeout(poll, 2200); }
          busyOn(false); if (C.st === "err") { w.remove(); return msg("e", C.err || "Something went wrong"); } wrShow(w, C);
        });
      })();
    }).catch(function (e) { busyOn(false); w.remove(); msg("e", "Couldn't read this page: " + (e && e.message || e)); });
  }
  function wrShow(w, C) {
    var V = C.res || {}, S0 = { proven: ["Proven from records", "g"], likely: ["Most likely", "y"], unsure: ["Not sure yet", "o"] }[V.sure] || ["Most likely", "y"], rep = C.rep || {}, N = { retailer: "🏪 Retailer", partner: "🤝 Partner", china: "🇨🇳 China IT (中文)", manager: "👔 Manager" };
    w.innerHTML = "<b>🛟 " + esc(C.title || "War Room") + '</b> <span class="ws ' + S0[1] + '">' + S0[0] + "</span>" + (V.what ? "<p>" + esc(V.what) + "</p>" : "") + (V.cause ? "<p><b>Why:</b> " + esc(V.cause) + "</p>" : "") + (V.also || []).map(function (x) { return "<p>⚖️ <b>Our own check also proved:</b> " + esc(x.t) + "</p>"; }).join("") + ((V.steps || []).length ? "<b>Do this</b><ol>" + V.steps.map(function (s) { return "<li>" + (s.who && s.who !== "You" ? "<b>" + esc(s.who) + ":</b> " : "") + esc(s.do) + (s.where ? ' <span class="wh">' + esc(s.where) + "</span>" : "") + "</li>"; }).join("") + "</ol>" : "") + (V.check ? "<p>✔ " + esc(V.check) + "</p>" : "") + ((V.need || []).length ? "<p>❓ To be sure: " + V.need.map(function (n) { return esc(n.q); }).join(" · ") + "</p>" : "") + (C.noai ? '<p class="wn">Answered from vivo\'s error list and rules' + (C.noai === "none" ? " — AI is not set up yet (🔀 AI Router)." : " — the AI was busy.") + "</p>" : "") + '<div class="ac"></div>';
    var ac = w.querySelector(".ac"), add = function (t, f) { var b = D.createElement("button"); b.textContent = t; b.onclick = function () { f(b); }; ac.appendChild(b); };
    Object.keys(N).forEach(function (k) { var x = rep[k]; if (!x) return; add("📋 " + N[k], function (b) { copyT(k === "china" && x.zh ? x.zh : x.en || x.zh, b); }); });
    if (XS) add("🛟 Open the case in BI", function () { W.open(siteUrl("/warroom.html#case=" + C.id), "_blank"); }); else w.insertAdjacentHTML("beforeend", '<p class="wn">Saved in BI app → 🛟 War Room (proof, chat and all replies).</p>'); q(".ms").scrollTop = Math.max(0, w.offsetTop - 10);
  }
  function copyT(t, b) { var was = b.textContent, ok = function () { b.textContent = "✅ Copied"; setTimeout(function () { b.textContent = was; }, 1600); }, old = function () { var a = D.createElement("textarea"); a.value = t; a.style.cssText = "position:fixed;opacity:0"; D.body.appendChild(a); a.select(); try { D.execCommand("copy"); ok(); } catch (e) { } a.remove(); }; try { navigator.clipboard.writeText(t).then(ok, old); } catch (e) { old(); } }

  // 🗂 vWork menu → BI (for 🤖 Regression Robot "Add reports"): the report links of vWork's left menu, sent once when they change
  function scanMenu() {
    try {
      if (!CFG.tok || !shell()) return;
      var out = [], seen = {};
      sameDocs(D, 0).forEach(function (d) {
        [].forEach.call(d.querySelectorAll(".el-menu a[href], .ant-menu a[href], nav a[href], aside a[href], [class*=menu] a[href], [class*=sidebar] a[href]"), function (a) {
          if (a.closest("#__biai_host")) return;
          var href = a.getAttribute("href") || ""; if (!href || href === "#" || /^(javascript:|mailto:|tel:)/i.test(href)) return;
          var url; try { url = new URL(href, d.location.href).href; } catch (e) { return; }
          if (!/^https:\/\/([a-z0-9-]+\.)*vivo\.(xyz|com|in|com\.cn)\//i.test(url) || seen[url]) return;
          var name = tx(a).slice(0, 80); if (name.length < 2) return; seen[url] = 1;
          var g = "", p = a.parentElement; for (var i = 0; i < 8 && p && !g; i++) { var tt = [].filter.call(p.children, function (c) { return /submenu__title|submenu-title|menu-title|group-title/.test(String(c.className)); })[0]; if (tt && !tt.contains(a)) g = tx(tt).slice(0, 60); p = p.parentElement; }
          out.push({ name: name, url: url, group: g });
        });
        // Element UI menus often have no links: the page path sits on the item (index="/retailer/list")
        var hashNav = /^#\//.test(d.location.hash || "");
        [].forEach.call(d.querySelectorAll(".el-menu-item[index], li[role=menuitem][index]"), function (li) {
          if (li.closest("#__biai_host")) return;
          var ix = li.getAttribute("index") || ""; if (!/^\/[\w\-\/]+/.test(ix)) return;
          var url = d.location.origin + (hashNav ? d.location.pathname + "#" : "") + ix; if (seen[url]) return;
          var name = tx(li).slice(0, 80); if (name.length < 2) return; seen[url] = 1;
          var g = "", sm = li.parentElement && li.parentElement.closest(".el-submenu"), tt = sm && sm.querySelector(".el-submenu__title"); if (tt) g = tx(tt).slice(0, 60);
          out.push({ name: name, url: url, group: g });
        });
      });
      if (out.length < 2) return;
      var sig = String(h32(JSON.stringify(out))), k = "__biai_menu_sig";
      try { if (localStorage.getItem(k) === sig) return; } catch (e) { }
      call({ action: "vai-p-menu", items: out.slice(0, 400), site: location.hostname }).then(function (r) { if (r && r.ok) try { localStorage.setItem(k, sig); } catch (e) { } });
    } catch (e) { }
  }
  // ================================================================ start
  function shell() { return !!D.querySelector(".el-menu, .ant-menu, .el-table, .vxe-table, .ant-table, table, [class*=sidebar], [class*=navbar]"); }   // inside vWork (not its login page)
  function onLogin() { return !shell() && [].some.call(D.querySelectorAll("input[type=password]"), vis); }
  if (XS) {
    if (EXT && !/(^|\.)vivo\.(xyz|com|in|com\.cn)$/i.test(location.hostname) && !W.__biaiAbiSite) return;   // other sites only after "Add AI panel to this site" (helper icon)
    var getCfg = function (cb) { if (EXT) chrome.storage.local.get(["biaiTok", "biaiApi", "biaiOff"], cb); else cb({ biaiTok: RELAY.tok, biaiApi: RELAY.api, biaiOff: RELAY.off }); };
    var startExt = function () { getCfg(function (v) { if (v.biaiOff) return; CFG.tok = v.biaiTok || ""; CFG.api = v.biaiApi || DEF_API; if (!onLogin()) build(); ping(); setTimeout(scanMenu, 9000); }); };
    if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", startExt); else startExt();
    // 📥 Autopilot capture on a computer: the helper opened this tab for a saved report
    try { xmsg({ t: "autoMine" }, function (r) {
      if (!r || !r.item) return;
      var it = r.item; getCfg(function (v) { CFG.tok = v.biaiTok || ""; CFG.api = v.biaiApi || DEF_API;
        setTimeout(function () { pressQuery(); var t0 = Date.now(), again = 0; (function wait() { var has = sameDocs(D, 0).some(function (d) { return mainEl(d) && !busy(d); }) || crossFrames().length > 0 && Date.now() - t0 > 6000; if (!has && !again && !bestCap() && Date.now() - t0 > 15000) { again = 1; pressQuery(); } if (!has && Date.now() - t0 < (r.retry ? 45000 : 30000)) return setTimeout(wait, 800);
          capOne(it, function (ok, n, why) { xmsg({ t: "autoNext", ok: ok, name: it.name, why: why, rid: it.rid }); }); })(); }, r.retry ? 7000 : 4500);
      });
    }); } catch (e) { }
    setInterval(function () { if (!host && !onLogin() && D.body) build(); }, 3000);
    if (EXT) try { chrome.storage.onChanged.addListener(function (c) { if (c.biaiTok) { CFG.tok = c.biaiTok.newValue || ""; HIST = []; if (R) { q(".ms").innerHTML = ""; } ping(); } }); } catch (e) { }
    return;
  }
  // ---------------- 📥 Autopilot capture: open each saved report, press Query, read all pages, send the table (app runner)
  var AK = "__biai_auto", AREAD = false;
  function aget(id) { try { var x = JSON.parse(sessionStorage.getItem(AK) || "null"); return x && x.id === id ? x : null; } catch (e) { return null; } }
  function aset(x) { try { sessionStorage.setItem(AK, JSON.stringify(x)); } catch (e) { } }
  function sameUrl(a, b) { return String(a).replace(/[?&](t|_t|timestamp)=\d+/g, "").replace(/\/$/, "") === String(b).replace(/[?&](t|_t|timestamp)=\d+/g, "").replace(/\/$/, ""); }
  // 📥 one saved report → BI. A request may carry about 6 MB, so the rows sent are cut to ~4 MB (the deep read's profile still covers every row).
  // done(ok, rows, why): why says in plain words what went wrong, so 🤖 Regression Robot / Autopilot can show it.
  function capOne(item, done) {
    AREAD = true;
    var fin = function (ok, n, why) { AREAD = false; done(ok, n, why || ""); };
    readAll(function () { }, !!item.deep).then(function (t) {
      if (!t || !t.rows.length) {
        var lg = onLogin() ? "vWork asked to log in — log in once in this browser" : !bestCap() && !sameDocs(D, 0).some(function (d) { return queryBtn(d); }) ? "no Query button and no table on the page — the page may have moved or needs a filter picked first" : !bestCap() ? "the table stayed empty after Query — this report may need a date or state filter before it shows rows" : "no rows came back" + (NETWHY ? " (" + NETWHY + ")" : "");
        return fin(false, 0, lg);
      }
      var m = readMeta(D), keep = item.deep ? KEEP : MAXROWS, rows = [], sz = 0, L = t.rows.slice(0, keep);
      for (var q = 0; q < L.length; q++) { var s1 = JSON.stringify(L[q]).length + 1; if (sz + s1 > 4e6) break; sz += s1; rows.push(L[q]); }
      call({ action: "vai-p-snap", rid: item.rid, table: { name: item.name, head: t.head, rows: rows }, total: t.total, read: t.read || t.rows.length, secs: t.secs || 0, profile: t.profile || null, crumbs: m.crumbs, filters: readFilters(D), how: NETWHY.slice(0, 160) }).then(function (r) {
        if (r && r.ok) return fin(true, t.read || t.rows.length);
        fin(false, 0, "read " + (t.read || t.rows.length) + " rows but BI didn't save them: " + String((r && r.error) || "no answer").slice(0, 120));
      });
    }, function (e) { fin(false, 0, "reading stopped: " + String(e && e.message || e).slice(0, 120)); });
  }
  function autoTick(job) {
    var L = job.auto, st = aget(job.id) || { id: job.id, i: 0, ph: "nav", at: Date.now(), ok: 0, fail: [], q: 0 };
    if (st.i >= L.length) {
      if (!st.sent) { st.sent = 1; aset(st); call({ action: "vai-p-cap-done", n: st.ok, fail: st.fail, why: Object.keys(st.why || {}).map(function (k) { return { name: k, why: st.why[k] }; }) }); }
      return JSON.stringify({ s: "done", msg: "✅ Read " + st.ok + " of " + L.length + " reports" + (st.fail.length ? " (couldn't read: " + st.fail.map(function (n) { return n + ((st.why || {})[n] ? " — " + st.why[n] : ""); }).join("; ") + ")" : "") + ". 🌅 The Autopilot is working on them — the result comes as a notification." });
    }
    var it = L[st.i], tag = "📥 " + (st.i + 1) + " of " + L.length + ": " + it.name;
    if (AREAD) return JSON.stringify({ s: "wait" });
    if (st.ph === "nav") { st.ph = "load"; st.at = Date.now(); aset(st); if (!sameUrl(location.href, it.url)) { location.href = it.url; } return JSON.stringify({ s: "you", msg: tag + " — opening…" }); }
    var age = Date.now() - st.at; st.why = st.why || {}; st.re = st.re || {};
    if (st.ph === "load") { if (age < 4000) return JSON.stringify({ s: "you", msg: tag + " — opening…" }); if (!st.q) { st.q = 1; pressQuery(); } st.ph = "wait"; st.at = Date.now(); aset(st); return JSON.stringify({ s: "you", msg: tag + " — pressing Query…" }); }
    if (st.ph === "wait") {
      var has = sameDocs(D, 0).some(function (d) { return mainEl(d) && !busy(d); }) || crossFrames().length > 0 && age > 6000;
      if (!has && !bestCap() && age > 15000 && st.q === 1) { st.q = 2; pressQuery(); aset(st); }
      if (!has && age < (st.re[it.rid] ? 45000 : 30000)) return JSON.stringify({ s: "you", msg: tag + " — waiting for the table…" });
      st.ph = "read"; aset(st);
      capOne(it, function (ok, n, why) { var x = aget(job.id) || st; x.why = x.why || {}; x.re = x.re || {};
        if (!ok && !x.re[it.rid]) { x.re[it.rid] = 1; x.ph = "nav"; x.q = 0; x.at = Date.now(); aset(x); try { location.reload(); } catch (e) { } return; }   // one more try: open it again, wait longer
        if (ok) { x.ok++; delete x.why[it.name]; } else { x.fail.push(it.name); x.why[it.name] = why; } x.i++; x.ph = "nav"; x.q = 0; aset(x); });
      return JSON.stringify({ s: "you", msg: tag + " — reading all pages…" });
    }
    if (st.ph === "read" && !AREAD) { st.ph = "nav"; st.i++; aset(st); }
    return JSON.stringify({ s: "wait" });
  }
  // BI Admin app: called every 1.5 s with the job; fills the saved vWork login (if the person asked the app to remember it)
  W.__biAiAppMode = 1;
  W.__biAiRun = function (job) {
    try {
      if (NETHOOK) try { sameDocs(D, 0).forEach(function (d) { hookWin(d.defaultView); }); } catch (e) { }
      if (job && job.tok && job.tok !== CFG.tok) { CFG.tok = job.tok; CFG.api = job.api || DEF_API; ping(); }
      var pw = shell() || (job && job.ff) ? null : [].filter.call(D.querySelectorAll("input[type=password]"), vis)[0];   // 📝 other websites: never touch their logins
      if (pw) {
        var ins = [].filter.call(D.querySelectorAll("input"), function (i) { return vis(i) && /^(text|email|tel|number|)$/i.test(i.type || "") && !i.readOnly; });
        var cap = ins.filter(function (i) { return /captcha|verif|code|验证码/i.test((i.placeholder || "") + (i.name || "") + (i.id || "")); })[0] || null;
        var us = ins.filter(function (i) { return i !== cap; })[0] || null, f = job && job.fill;
        var set = function (el, v) { var p = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value"); p.set.call(el, v); el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); };
        if (f && f.p && !pw.value) { if (us && f.u && !us.value) set(us, f.u); set(pw, f.p); }
        return JSON.stringify({ s: "login", u: us ? us.value : "", p: pw.value, cap: !!cap });
      }
      if (job && job.auto && job.auto.length) return autoTick(job);
      build();
      if (!W.__biMenuScan && shell()) { W.__biMenuScan = 1; setTimeout(scanMenu, 9000); }
      if (job && job.ff) {   // 📝 AI Form Filler in the BI browser
        if (!W.__biFfHi && D.querySelector("input,select,textarea")) { W.__biFfHi = 1; try { if (!open) toggle(true); msg("a", "📝 <b>AI Form Filler</b> — tap <b>📝</b> (next to 🤖) and I'll fill every field I know from your 🪪 My info, then tell you what to put in the rest and where to find it. I never submit — you check and submit.", true); } catch (e) { } }
        return JSON.stringify({ s: BUSY ? "wait" : "you", msg: "📝 AI Form Filler is on — tap ✨ → 📝 to fill this form. Nothing is submitted for you." });
      }
      return JSON.stringify({ s: BUSY ? "wait" : "you", msg: "✨ vWork AI is on. Open a report, press Query, tap ✨ (bottom right). 📚 All pages reads every page; 🧮 Formulas gives exact numbers." });
    } catch (e) { return JSON.stringify({ s: "wait" }); }
  };
})();
