/* ✨ vWork AI · data capture (runs in the vWork page itself).
   When vWork loads report data after Query, this keeps a copy of that answer (the list of rows and the request that asked for it),
   so the AI panel can read the exact numbers — and ask the same query again page by page to read every row.
   It only watches answers vWork already receives; it never changes, sends or saves anything. */
(function () {
  if (window.__biaiNet) return;
  var N = window.__biaiNet = { v: 1 };
  function plain(o) { return o && typeof o === "object" && !Array.isArray(o); }
  function findList(j) {   // the biggest array of row objects, with its path and the total count near it
    var best = null;
    (function walk(o, path, depth, parent) {
      if (depth > 5 || o == null) return;
      if (Array.isArray(o)) {
        if (o.length && plain(o[0])) { var ks = Object.keys(o[0]).filter(function (k) { var v = o[0][k]; return v == null || typeof v !== "object"; }); if (ks.length >= 2 && (!best || o.length > best.n)) best = { n: o.length, path: path.slice(), parent: parent }; }
        return;
      }
      if (typeof o !== "object") return;
      Object.keys(o).slice(0, 60).forEach(function (k) { walk(o[k], path.concat(k), depth + 1, o); });
    })(j, [], 0, null);
    if (!best) return null;
    var total = null, P = best.parent || {};
    ["total", "totalCount", "totalNum", "totalSize", "totalElements", "totalRecord", "totalRecords", "records", "count", "recordsTotal"].some(function (k) { if (typeof P[k] === "number" || /^\d+$/.test(String(P[k] || ""))) { total = +P[k]; return true; } return false; });
    if (total == null) (function walk2(o, d) { if (total != null || d > 3 || !o || typeof o !== "object") return; Object.keys(o).forEach(function (k) { if (total == null && /^total(count|num|size|elements|record)?s?$/i.test(k) && /^\d+$/.test(String(o[k]))) total = +o[k]; else if (typeof o[k] === "object") walk2(o[k], d + 1); }); })(j, 0);
    return { path: best.path, n: best.n, total: total };
  }
  function keep(url, method, headers, body, text) {
    if (!text || text.length < 20 || text.length > 30e6 || !/^[\s\[{]/.test(text)) return;
    var j; try { j = JSON.parse(text); } catch (e) { return; }
    try { var fu = text.match(/"(https?:[^"]+?\.(?:xlsx|xls|csv)(?:\?[^"]*)?)"/i); if (fu) { log("export link in answer: " + fu[1].slice(0, 80)); post({ biaiNetFileUrl: fu[1].replace(/\\\//g, "/"), name: nameOf("", fu[1]) }); } } catch (e) { }
    var L = findList(j); if (!L) return;
    var rows = L.path.reduce(function (o, k) { return o && o[k]; }, j) || [];
    var nums = []; (function wn(o, d) { if (!o || typeof o !== "object" || d > 4 || nums.length > 60) return; if (Array.isArray(o)) return; Object.keys(o).forEach(function (k) { var v = o[k]; if (typeof v === "number" || /^\d{1,9}$/.test(String(v))) nums.push(+v); else if (v && typeof v === "object") wn(v, d + 1); }); })(j, 0);
    var rec = { at: Date.now(), url: String(url), method: String(method || "GET").toUpperCase(), headers: headers || {}, body: typeof body === "string" ? body : body == null ? "" : null, path: L.path, n: L.n, total: L.total, nums: nums, keys: Object.keys(rows[0] || {}).slice(0, 12), rows: rows.slice(0, 5000), origin: location.origin, href: location.href };
    if (rec.body === null) return;   // FormData / files — not a report query
    log("data " + rec.method + " " + String(url).split("?")[0].split("/").slice(-2).join("/") + " · " + rec.n + " rows" + (rec.total != null ? " · total " + rec.total : ""));
    try { window.postMessage({ biaiNetCap: rec }, "*"); } catch (e) { }
    try { if (window.top !== window) window.top.postMessage({ biaiNetCap: rec }, "*"); } catch (e) { }
  }
  function log(m) { try { var x = { biaiNetLog: new Date().toTimeString().slice(0, 8) + " " + m }; window.postMessage(x, "*"); if (window.top !== window) window.top.postMessage(x, "*"); } catch (e) { } }
  // 📥 vWork's Export: keep a copy of the downloaded Excel / CSV so the AI can read it without opening it
  var FILE_RX = /\.(xlsx|xlsm|xls|csv)(\?|$)/i, MIME_RX = /spreadsheetml|ms-excel|text\/csv|octet-stream|application\/zip/i;
  function b64(buf) { var u8 = new Uint8Array(buf), s2 = "", CH = 0x8000; for (var i = 0; i < u8.length; i += CH) s2 += String.fromCharCode.apply(null, u8.subarray(i, i + CH)); return btoa(s2); }
  function sendFile(name, mime, buf) {
    log("file " + name + " · " + (buf ? buf.byteLength : 0) + " bytes · " + mime);
    if (!buf || buf.byteLength < 100 || buf.byteLength > 12e6) return;
    var u8 = new Uint8Array(buf, 0, 4), zip = u8[0] === 0x50 && u8[1] === 0x4b, ole = u8[0] === 0xd0 && u8[1] === 0xcf;
    if (!zip && !ole && !/csv/i.test(mime + name)) return;
    if (!/\.(xlsx|xls|csv)$/i.test(name)) name = (name || "vWork_export").replace(/\.[a-z0-9]+$/i, "") + (zip ? ".xlsx" : ole ? ".xls" : ".csv");
    var f = { name: name, mime: mime || "", b64: b64(buf), at: Date.now() };
    try { window.postMessage({ biaiNetFile: f }, "*"); } catch (e) { } try { if (window.top !== window) window.top.postMessage({ biaiNetFile: f }, "*"); } catch (e) { }
  }
  function nameOf(cd, url) { var m = String(cd || "").match(/filename\*?=(?:UTF-8'')?"?([^";]+)/i); if (m) { try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; } } var u = String(url || "").split("?")[0].split("/").pop(); return u || "vWork_export"; }
  var BLOBS = {};
  try { var CO = URL.createObjectURL; URL.createObjectURL = function (o) { var u = CO.apply(this, arguments); try { if (o && o.size && o.size < 12e6 && (MIME_RX.test(o.type || "") || !o.type)) BLOBS[u] = o; } catch (e) { } return u; }; } catch (e) { }
  // with the ✨ panel open the export stays here (the AI reads it and offers "⬇ Save to phone") instead of leaving vWork
  function panelOn() { try { if (document.documentElement.getAttribute("data-biai-panel")) return true; } catch (e) { } try { return !!window.top.document.documentElement.getAttribute("data-biai-panel"); } catch (e) { return false; } }
  function post(m) { try { window.postMessage(m, "*"); } catch (e) { } try { if (window.top !== window) window.top.postMessage(m, "*"); } catch (e) { } }
  function fromAnchor(a) {   // → true when the download was kept here
    if (a && a.hasAttribute && a.hasAttribute("data-biai-own")) return false;   // the AI panel's own Excel / Word / PDF
    try {
      var href = a.href || "", dl = a.getAttribute("download"), hold = panelOn(); if (dl != null || /^blob:/.test(href)) log("download link " + href.slice(0, 60) + (BLOBS[href] ? " (file kept)" : ""));
      if (BLOBS[href]) { var bl = BLOBS[href]; bl.arrayBuffer().then(function (buf) { sendFile(dl || "vWork_export", bl.type, buf); }); return hold; }
      if (/^https?:/.test(href) && (dl != null || FILE_RX.test(href) || /export|download/i.test(href))) { post({ biaiNetFileUrl: href, name: dl || nameOf("", href), held: hold }); return hold; }
    } catch (e) { }
    return false;
  }
  try { var AC = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (fromAnchor(this)) return; return AC.apply(this, arguments); }; } catch (e) { }
  document.addEventListener("click", function (e) { var a = e.target && e.target.closest && e.target.closest("a[href]"); if (a && fromAnchor(a)) { e.preventDefault(); e.stopPropagation(); } }, true);
  try { var WO = window.open; window.open = function (u) { try { log("window.open " + String(u).slice(0, 80)); if (u && (FILE_RX.test(u) || /export|download/i.test(u))) { var hold = panelOn(); post({ biaiNetFileUrl: new URL(u, location.href).href, name: nameOf("", u), held: hold }); if (hold) return null; } } catch (e) { } return WO.apply(this, arguments); }; } catch (e) { }
  var XO = XMLHttpRequest.prototype.open, XS = XMLHttpRequest.prototype.send, XH = XMLHttpRequest.prototype.setRequestHeader;
  XMLHttpRequest.prototype.open = function (m, u) { this.__bi = { m: m, u: u, h: {} }; return XO.apply(this, arguments); };
  XMLHttpRequest.prototype.setRequestHeader = function (k, v) { try { if (this.__bi) this.__bi.h[k] = v; } catch (e) { } return XH.apply(this, arguments); };
  XMLHttpRequest.prototype.send = function (b) {
    var x = this, i = x.__bi;
    if (i && !i.mine) x.addEventListener("load", function () { try {
      if (x.status !== 200) return;
      var ct = x.getResponseHeader("content-type") || "", cd = x.getResponseHeader("content-disposition") || "";
      if (x.responseType === "blob" || x.responseType === "arraybuffer") { if (MIME_RX.test(ct) || /attachment|\.xls|\.csv/i.test(cd)) { var nm = nameOf(cd, x.responseURL || i.u); if (x.responseType === "blob") x.response.arrayBuffer().then(function (buf) { sendFile(nm, ct, buf); }); else sendFile(nm, ct, x.response); } return; }
      if (!x.responseType || x.responseType === "text" || x.responseType === "json") keep(x.responseURL || i.u, i.m, i.h, b, x.responseType === "json" ? JSON.stringify(x.response) : x.responseText);
    } catch (e) { } });
    return XS.apply(this, arguments);
  };
  if (window.fetch) {
    var F = window.fetch;
    window.fetch = function (input, init) {
      var p = F.apply(this, arguments);
      try {
        if (init && init.__biai) return p;
        var url = typeof input === "string" ? input : input && input.url, m = (init && init.method) || (input && input.method) || "GET", h = {};
        var hh = init && init.headers; if (hh) { if (hh.forEach) hh.forEach(function (v, k) { h[k] = v; }); else Object.keys(hh).forEach(function (k) { h[k] = hh[k]; }); }
        var body = init && init.body;
        p.then(function (r) { if (!r || !r.ok) return; var ct = r.headers.get("content-type") || "", cd = r.headers.get("content-disposition") || "";
          if (/spreadsheetml|ms-excel|octet-stream|application\/zip/i.test(ct) || /attachment/i.test(cd)) return r.clone().arrayBuffer().then(function (buf) { sendFile(nameOf(cd, r.url || url), ct, buf); }).catch(function () { });
          r.clone().text().then(function (t) { keep(r.url || url, m, h, body, t); }).catch(function () { }); }).catch(function () { });
      } catch (e) { }
      return p;
    };
  }
})();
