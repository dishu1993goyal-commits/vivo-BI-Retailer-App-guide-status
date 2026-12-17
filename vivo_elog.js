/* vivo BI · 📜 API logs from vWork (in-vwork.vivo.xyz → EMI Mgmt → EMI configuration → EMI log) — the new EMI Business APIs.
   Runs inside vWork. On the login page it fills the vWork login saved on this phone (if any); a captcha is always the person's.
   Then: EMI Mgmt → EMI configuration → EMI log → types the filters exactly like the person would (IMEI · Company name · API Name ·
   Request Time start–end) → reads EVERY page of the list (IMEI · Company name · API Name · Request Time · Request Parameters ·
   Response Parameters). It only reads: nothing is changed, saved or exported.
   window.__biElogRun(job), job = { id, mode: "elog", f: { imeis: [], company, api, from: "YYYY-MM-DD HH:mm:ss", to }, max }
   Returns JSON { s: login|run|you|done|err|stopped, msg, pct, heads, rows, total, trunc } */
(function () {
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
  var CAP = 4500000, ROWMAX = 1e9;   // normal: ~4.5 MB. Big reads (new app / helper): up to 50,000 rows
  // 📦 big reads: the app pulls the rows in parts (each ~2 MB), so up to 50,000 rows come back safely
  function bigOn(job) { return !!(job && job.big); }
  function outDone(M, job) {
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
        XP.send = function (body) { var x = this; try { if (x.__bq) x.__bq.body = typeof body === "string" ? body : null; x.addEventListener("load", function () { try { if (!x.responseType || x.responseType === "text") keep(x.responseText, x.__bq); else if (x.responseType === "json") keep(JSON.stringify(x.response), x.__bq); } catch (e) { } }); } catch (e) { } return XS.apply(this, arguments); };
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
  function callList(rq, pg, sz) {
    var r = reqWith(rq, pg, sz); if (!r) return Promise.reject("nopage");
    var w = rq.w || W;
    return new Promise(function (res, rej) {
      try {
        var x = new w.XMLHttpRequest(); x.open(rq.method || "GET", r.url, true); x.withCredentials = true;
        Object.keys(rq.headers || {}).forEach(function (k) { try { x.setRequestHeader(k, rq.headers[k]); } catch (e) { } });
        x.timeout = 60000; x.onload = function () { try { var j = JSON.parse(x.responseText); res({ arr: findArr(j) || [], total: totalIn(j) }); } catch (e) { rej("parse"); } };
        x.onerror = x.ontimeout = function () { rej("net"); }; x.send(r.body);
      } catch (e) { rej("send"); }
    });
  }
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
  function fmtT(v) { if (typeof v === "number" || /^\d{12,13}$/.test(String(v))) { var d = new Date(+v), p = function (n) { return ("0" + n).slice(-2); }; return d.getFullYear() + "/" + p(d.getMonth() + 1) + "/" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds()); } return v; }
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
          L.forEach(function (o) { var av = naive(o[k]); if (isNaN(av)) return; var off = Math.round((sv - av) / 60000); if (Math.abs(off) > 24 * 60) return; cnt[off] = (cnt[off] || 0) + 1; n++; });
        });
        var o = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a] || Math.abs(a) - Math.abs(b); })[0];
        if (o != null && cnt[o] >= 2 && (!best || cnt[o] > best.n || (cnt[o] === best.n && Math.abs(o) < Math.abs(best.off)))) best = { k: k, off: +o, n: cnt[o] };
      });
      if (best) out[i] = best;
    });
    return out;
  }
  function startFast(heads, screen) {
    var rq = W.__biElogReq, F = W.__biElogFast = { on: 1, done: 0, err: "", rows: [], heads: heads, total: rq.total, got: 0 };
    var SZ = 1000, PAR = 6, pages = {}, size = 0, km = null;
    var TF = {}, DK = null;   // ⏱ response time = vWork's responseTime − requestTime, worked out on every row
    var toRows = function (arr) { return arr.map(function (o) { return km.map(function (k, i) { if (k === "__dur") { var q1 = naive(o[DK.q]), q2 = naive(o[DK.r]); return isNaN(q1) || isNaN(q2) ? "" : String(+((q2 - q1) / 1000).toFixed(3)); } var v = k ? o[k] : ""; if (TF[i]) { var nv = naive(o[TF[i].k]); v = isNaN(nv) ? v : fmtN(nv + TF[i].off * 60000); } else if (/time/i.test(heads[i]) && v != null) { var t0 = Object.keys(TF)[0], nv2 = naive(v); v = !isNaN(nv2) && /^\d{12,13}$/.test(String(v)) ? (function (ms) { return fmtN(ms) + "." + ("00" + (ms % 1000)).slice(-3); })(nv2 + (t0 != null ? TF[t0].off * 60000 : 0)) : /^-?\d+(\.\d+)?$/.test(String(v).trim()) && +v < 1e11 ? v : fmtT(v); } return cutF(sval(v), /request\s*param|^request/i.test(heads[i]) ? 3000 : /response\s*param|^response/i.test(heads[i]) ? 3000 : 300); }); }); };
    callList(rq, 1, SZ).then(function (a) {
      if (!a.arr.length) { F.err = "empty"; return; }
      var tot = a.total >= 0 ? a.total : rq.total; if (a.arr.length < SZ && tot > a.arr.length) SZ = a.arr.length;   // the service caps the page size
      km = keyMap(heads, screen, a.arr); try { TF = timeFix(heads, screen, a.arr); F.timeFix = TF; } catch (e) { TF = {}; }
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
      F.total = tot; pages[1] = toRows(a.arr); F.got = a.arr.length; size += JSON.stringify(pages[1]).length;
      var N = tot > 0 ? Math.ceil(tot / SZ) : 1, next = 2, live = 0;
      var finish = function () { var L = []; for (var p = 1; p <= N; p++) if (pages[p]) L = L.concat(pages[p]); if (L.length > ROWMAX) { L = L.slice(0, ROWMAX); F.trunc = 1; } F.rows = L; F.done = 1; };
      if (N <= 1) return finish();
      var pump = function () {
        while (live < PAR && next <= N && !F.stop) {
          (function (pg) { live++; var tryN = 0, go = function () { callList(rq, pg, SZ).then(function (b) { pages[pg] = toRows(b.arr); F.got += b.arr.length; size += JSON.stringify(pages[pg]).length; if (size > CAP || F.got >= ROWMAX) { F.trunc = 1; next = N + 1; } live--; pump(); }, function () { if (++tryN < 3) return setTimeout(go, 800 * tryN); live--; F.miss = (F.miss || 0) + 1; pump(); }); }; go(); })(next++);
        }
        if (!live && next > N) finish();
      };
      pump();
    }, function (e) { F.err = String(e); });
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
  function cut(v) { v = String(v == null ? "" : v); return v.length > 4000 ? v.slice(0, 4000) + "…" : v; }

  W.__biElogRun = function (job) {
    try {
      CAP = bigOn(job) ? 45000000 : 4500000; ROWMAX = bigOn(job) ? 50000 : 1e9;
      var M = W.__biElogDone; if (M && (!job || !job.mode || job.id === M.id)) return outDone(M, job);
      var S = load();
      hookNet();
      if (job && job.mode === "elog" && (!S || S.id !== job.id)) { S = { id: job.id, f: job.f || {}, max: Math.max(1, Math.min(400, job.max || 200)), st: "open", tick: 0, t0: 0, tries: 0, pages: 0 }; save(S); W.__biElogData = null; W.__biElogFast = null; W.__biElogReq = null; }
      if (!S) return out({ s: "err", msg: "No job" });
      if (S.done) return outDone(S.done, job);
      var X = W.__biElogData || (W.__biElogData = { heads: [], rows: [], seen: {}, size: 0, trunc: false });
      var fin = function (s, msg) { S.done = { s: s, mode: "elog", id: S.id, msg: msg, heads: X.heads, rows: X.rows.map(function (r) { return r.map(cut); }), total: S.total || X.rows.length, trunc: X.trunc, f: S.f, cf: S.cf || [], apiSeen: S.apiSeen || "", diag: (function () { var F0 = W.__biElogFast || {}; return { fast: !!(F0.done && !F0.err), err: F0.err || (F0.on ? "" : "no list request seen"), keys: (F0.keys || []).slice(0, 60), rv: 3, dur: F0.dur || "" }; })() }; W.__biElogDone = S.done; try { sessionStorage.setItem(KEY, JSON.stringify({ id: S.id, done: { s: s, mode: "elog", id: S.id, msg: msg, heads: [], rows: [] } })); } catch (e) { } return outDone(S.done, job); };
      if (job && job.stop) return fin("stopped", "Stopped — " + X.rows.length + " log rows read");
      var lg = loginPage(job); if (lg) return out(lg);
      S.tick++; save(S);
      var since = function () { return S.tick - S.t0; }, step = function (st) { S.st = st; S.t0 = S.tick; S.tries = 0; save(S); };
      if (S.tick > 900) return fin(X.rows.length ? "done" : "err", X.rows.length ? "Read " + X.rows.length + " rows (time limit)" : "vWork took too long");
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
        if (busy()) { if (since() > 60) return fin(X.rows.length ? "done" : "err", "vWork stopped loading"); return out({ s: "run", pct: 40, msg: "Loading…" }); }
        var t = tableEl();
        if (!t) { if (/set more filter criteria/i.test(qa("body").map(txt).join(" "))) return fin("err", "vWork needs a filter: give a Request Time range or IMEIs"); if (since() > 30) return fin(X.rows.length ? "done" : "err", X.rows.length ? "Read " + X.rows.length + " rows" : "No EMI log list on the screen"); return out({ s: "run", pct: 40, msg: "Waiting for the list…" }); }
        if (!S.wide) { widen(); S.wide = 1; save(S); return out({ s: "run", pct: 41, msg: "Widening Request / Response Parameters…" }); }
        if (S.pgWait) { if (since() < 2) return out({ s: "run", pct: 42, msg: "Opening page " + (S.pages + 1) + "…" }); S.pgWait = 0; var sc0 = scroller(t); if (sc0) { sc0.scrollTop = 0; try { sc0.dispatchEvent(new Event("scroll")); } catch (x) { } } save(S); return out({ s: "run", pct: 42, msg: "Reading page " + (S.pages + 1) + "…" }); }
        var R = readTable(t), full = fillFull(R); if (full) S.full = (S.full || 0) + 1;
        var FS = W.__biElogFast;
        if (FS && FS.on) {   // fast read running
          if (FS.err) { FS.on = 0; S.slow = 1; save(S); }
          else if (!FS.done) return out({ s: "run", pct: Math.min(95, 42 + Math.round(53 * FS.got / Math.max(1, FS.total))), msg: "⚡ Fast read · " + FS.got + (FS.total > 0 ? " of " + FS.total : "") + " rows" });
          else { X.heads = FS.heads; X.rows = FS.rows; X.trunc = !!FS.trunc; S.total = FS.total; S.full = 1; save(S); return fin("done", "⚡ Read " + X.rows.length + (FS.total > 0 ? " of " + FS.total : "") + " EMI log rows" + (FS.miss ? " (" + FS.miss + " pages didn't answer)" : "") + (X.trunc ? " (limit of " + (ROWMAX < 1e9 ? "50,000 rows" : "the size") + " — narrow the dates)" : "") + (S.cf && S.cf.length ? " · filtered in the BI app: " + S.cf.join(", ") : "")); }
        }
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
        if (!nb || S.pages >= S.max || X.trunc || (S.total > 0 && X.rows.length >= S.total)) return fin("done", "Read " + X.rows.length + (S.total > 0 ? " of " + S.total : "") + " EMI log rows" + (S.pages > 1 ? " from " + S.pages + " pages" : "") + (S.cutN ? " · ⚠ " + S.cutN + " rows still cut (…) on screen" : " · full Request / Response text") + (S.cf && S.cf.length ? " · filtered in the BI app: " + S.cf.join(", ") : "") + (X.trunc ? " (limit of " + (ROWMAX < 1e9 ? "50,000 rows" : "the size") + " — narrow the time range)" : ""));
        tap(nb); S.t0 = S.tick; S.pgWait = 1; save(S);
        return out({ s: "run", pct: Math.min(95, 42 + S.pages * 2), msg: "Reading page " + (S.pages + 1) + (S.total > 0 ? " · " + S.total + " rows in vWork" : "") + " · " + X.rows.length + " read" });
      }
      return out({ s: "run", pct: 50, msg: "Working…" });
    } catch (e) { return out({ s: "run", msg: "…" + String(e && e.message || e).slice(0, 80) }); }
  };
})();
