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
    var L = findList(j); if (!L) return;
    var rows = L.path.reduce(function (o, k) { return o && o[k]; }, j) || [];
    var rec = { at: Date.now(), url: String(url), method: String(method || "GET").toUpperCase(), headers: headers || {}, body: typeof body === "string" ? body : body == null ? "" : null, path: L.path, n: L.n, total: L.total, rows: rows.slice(0, 5000), origin: location.origin, href: location.href };
    if (rec.body === null) return;   // FormData / files — not a report query
    try { window.postMessage({ biaiNetCap: rec }, "*"); } catch (e) { }
    try { if (window.top !== window) window.top.postMessage({ biaiNetCap: rec }, "*"); } catch (e) { }
  }
  var XO = XMLHttpRequest.prototype.open, XS = XMLHttpRequest.prototype.send, XH = XMLHttpRequest.prototype.setRequestHeader;
  XMLHttpRequest.prototype.open = function (m, u) { this.__bi = { m: m, u: u, h: {} }; return XO.apply(this, arguments); };
  XMLHttpRequest.prototype.setRequestHeader = function (k, v) { try { if (this.__bi) this.__bi.h[k] = v; } catch (e) { } return XH.apply(this, arguments); };
  XMLHttpRequest.prototype.send = function (b) {
    var x = this, i = x.__bi;
    if (i && !i.mine) x.addEventListener("load", function () { try { if (x.status === 200 && (!x.responseType || x.responseType === "text" || x.responseType === "json")) keep(x.responseURL || i.u, i.m, i.h, b, x.responseType === "json" ? JSON.stringify(x.response) : x.responseText); } catch (e) { } });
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
        p.then(function (r) { if (r && r.ok) r.clone().text().then(function (t) { keep(r.url || url, m, h, body, t); }).catch(function () { }); }).catch(function () { });
      } catch (e) { }
      return p;
    };
  }
})();
