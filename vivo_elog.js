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
  var CAP = 1700000;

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
    var hd = t.querySelector(".vxe-table--header-wrapper tr:last-child, .el-table__header-wrapper tr:last-child, thead tr:last-child");
    var heads = hd ? [].map.call(hd.querySelectorAll("th"), function (c) { return txt(c).replace(/\s*[▲▼↑↓⇅]\s*$/, ""); }) : [];
    var trs = [].slice.call(t.querySelectorAll(".vxe-table--main-wrapper .vxe-table--body-wrapper tbody > tr, .el-table__body-wrapper tbody > tr, .ant-table-tbody > tr"));
    if (!trs.length) trs = [].slice.call(t.querySelectorAll(".vxe-table--body-wrapper tbody > tr, tbody > tr"));
    trs = trs.filter(function (r) { return !/measure-row|placeholder/.test(r.className); });
    var rows = trs.map(function (tr) { return [].map.call(tr.querySelectorAll("td"), full); }).filter(function (r) { return r.some(function (c) { return c; }); });
    return { heads: heads, rows: rows };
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
  // the list service's own answer has the whole Request / Response Parameters (the screen cuts long text with “…”)
  function findArr(j, d) { d = d || 0; if (!j || d > 6) return null; if (Array.isArray(j)) { if (j.length && j[0] && typeof j[0] === "object" && Object.keys(j[0]).some(function (k) { return /req/i.test(k); }) && Object.keys(j[0]).some(function (k) { return /res/i.test(k); })) return j; for (var i = 0; i < Math.min(j.length, 3); i++) { var x = findArr(j[i], d + 1); if (x) return x; } return null; } if (typeof j === "object") for (var k in j) { var r = findArr(j[k], d + 1); if (r) return r; } return null; }
  function hookNet() {
    docs().forEach(function (d) {
      var w = d.defaultView; if (!w || w.__biElogNet) return; w.__biElogNet = 1;
      var keep = function (t) { try { if (!t || t.length < 30 || !/req/i.test(t) || !/res/i.test(t)) return; var a = findArr(JSON.parse(t)); if (a && a.length) { var C = W.__biElogCap = W.__biElogCap || []; C.push(a); if (C.length > 60) C.shift(); } } catch (e) { } };
      try { var of = w.fetch; if (of) w.fetch = function () { return of.apply(this, arguments).then(function (r) { try { r.clone().text().then(keep, function () { }); } catch (e) { } return r; }); }; } catch (e) { }
      try { var XS = w.XMLHttpRequest.prototype.send; w.XMLHttpRequest.prototype.send = function () { var x = this; try { x.addEventListener("load", function () { try { if (!x.responseType || x.responseType === "text") keep(x.responseText); else if (x.responseType === "json") keep(JSON.stringify(x.response)); } catch (e) { } }); } catch (e) { } return XS.apply(this, arguments); }; } catch (e) { }
    });
  }
  function sval(v) { return v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v); }
  function fillFull(R) {   // screen rows → the same rows from the list service: whole Request / Response Parameters
    var C = W.__biElogCap || [], H = R.heads.map(function (h) { return h.toLowerCase(); }), iI = H.findIndex(function (h) { return /^imei$/.test(h); }), iQ = H.findIndex(function (h) { return /request\s*param/.test(h); }), iS = H.findIndex(function (h) { return /response\s*param/.test(h); });
    if (iQ < 0 && iS < 0) return 0;
    var n = 0;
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
      var M = W.__biElogDone; if (M && (!job || !job.mode || job.id === M.id)) return out(M);
      var S = load();
      hookNet();
      if (job && job.mode === "elog" && (!S || S.id !== job.id)) { S = { id: job.id, f: job.f || {}, max: Math.max(1, Math.min(400, job.max || 200)), st: "open", tick: 0, t0: 0, tries: 0, pages: 0 }; save(S); W.__biElogData = null; }
      if (!S) return out({ s: "err", msg: "No job" });
      if (S.done) return out(S.done);
      var X = W.__biElogData || (W.__biElogData = { heads: [], rows: [], seen: {}, size: 0, trunc: false });
      var fin = function (s, msg) { S.done = { s: s, mode: "elog", id: S.id, msg: msg, heads: X.heads, rows: X.rows.map(function (r) { return r.map(cut); }), total: S.total || X.rows.length, trunc: X.trunc, f: S.f }; W.__biElogDone = S.done; try { sessionStorage.setItem(KEY, JSON.stringify({ id: S.id, done: { s: s, mode: "elog", id: S.id, msg: msg, heads: [], rows: [] } })); } catch (e) { } return out(S.done); };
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
      if (S.st === "api") {
        if (!f.api) { step("time"); } else {
          var sel = under(head(/^api\s*name/i), ".ant-select,.el-select,.vxe-select,select");
          if (!sel) { if (since() > 8) { S.cf = (S.cf || []).concat("API Name"); step("time"); } return out({ s: "run", pct: 22, msg: "Looking for API Name…" }); }
          var opt = [].filter.call(qa(".ant-select-item-option,.el-select-dropdown__item,.vxe-select-option,[role=option],li"), function (o) { return vis(o) && txt(o).toLowerCase() === String(f.api).toLowerCase(); })[0];
          if (opt) { tap(opt); step("time"); return out({ s: "run", pct: 26, msg: "API Name: " + f.api }); }
          if (since() % 3 === 0) { var inp = sel.querySelector("input"); tap(sel.querySelector(".ant-select-selector") || inp || sel); if (inp && !inp.readOnly) setInput(inp, f.api); }
          if (since() > 15) { S.cf = (S.cf || []).concat("API Name"); step("time"); }
          return out({ s: "run", pct: 24, msg: "Choosing API Name…" });
        }
      }
      if (S.st === "time") {   // Request Time: Start – End under the heading (date + time), then Confirm / OK
        if (!f.from && !f.to) { step("size"); } else {
          var th = head(/^request\s*time/i), r0 = th && th.getBoundingClientRect(), mid = r0 ? r0.left + r0.width / 2 : 0;
          var st = [].filter.call(qa("input"), function (i) { return vis(i) && /start/i.test(i.placeholder || ""); }).sort(function (a, b) { return Math.abs(a.getBoundingClientRect().left - mid) - Math.abs(b.getBoundingClientRect().left - mid); })[0];
          var en = st && [].filter.call(st.ownerDocument.querySelectorAll("input"), function (i) { var a = i.getBoundingClientRect(), b = st.getBoundingClientRect(); return vis(i) && i !== st && /end/i.test(i.placeholder || "") && Math.abs(a.top - b.top) < 14 && a.left > b.left; })[0];
          if (!st || !en) { if (since() > 10) { S.cf = (S.cf || []).concat("Request Time"); step("size"); } return out({ s: "run", pct: 28, msg: "Looking for Request Time…" }); }
          var norm = function (v) { return String(v || "").replace(/\//g, "-").slice(0, 16); };
          if (norm(st.value) === norm(f.from) && norm(en.value) === norm(f.to)) {
            var okb = [].filter.call(qa(".ant-picker-ok button,.el-picker-panel__footer button,button"), function (b) { return vis(b) && /^(confirm|ok|确定)$/i.test(txt(b)); })[0];
            if (okb) { tap(okb); return out({ s: "run", pct: 30, msg: "Confirming the time…" }); }
            step("size"); return out({ s: "run", pct: 32, msg: "Request Time set" });
          }
          if (++S.tries > 10) { S.cf = (S.cf || []).concat("Request Time"); step("size"); return out({ s: "run", pct: 32, msg: "Couldn't type the time — filtering it in the BI app" }); }
          save(S); tap(st); setInput(st, f.from || f.to); enter(st); setInput(en, f.to || f.from); enter(en);
          return out({ s: "run", pct: 29, msg: "Typing Request Time…" });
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
        var R = readTable(t), full = fillFull(R); if (full) S.full = (S.full || 0) + 1;
        var cutN = R.rows.filter(function (r) { return r.some(function (c) { return /(…|\.\.\.)$/.test(c); }); }).length; S.cutN = (S.cutN || 0) + (full ? 0 : cutN);
        var sg = R.rows.length + "|" + JSON.stringify(R.rows[0] || "") + JSON.stringify(R.rows[R.rows.length - 1] || "");
        if (sg !== S.sig) {
          if (!X.heads.length) X.heads = R.heads;
          R.rows.forEach(function (r) { var k = JSON.stringify(r); if (X.seen[k]) return; X.seen[k] = 1; X.size += k.length; if (X.size > CAP) { X.trunc = true; return; } X.rows.push(r); });
          S.sig = sg; S.pages++; save(S);
          var nb = nextBtn();
          if (!nb || S.pages >= S.max || X.trunc || !R.rows.length) return fin("done", "Read " + X.rows.length + " EMI log rows from " + S.pages + " page(s)" + (S.cutN ? " · ⚠ " + S.cutN + " rows still cut (…) on screen" : " · full Request / Response text") + (S.cf && S.cf.length ? " · filtered in the BI app: " + S.cf.join(", ") : "") + (X.trunc ? " (size limit — narrow the time range)" : ""));
          tap(nb); S.t0 = S.tick; save(S);
        }
        if (since() > 40) return fin("done", "Read " + X.rows.length + " rows (the next page didn't open)");
        return out({ s: "run", pct: Math.min(95, 42 + S.pages * 2), msg: "Reading page " + (S.pages + 1) + (S.total > 0 ? " · " + S.total + " rows in vWork" : "") + " · " + X.rows.length + " read" });
      }
      return out({ s: "run", pct: 50, msg: "Working…" });
    } catch (e) { return out({ s: "run", msg: "…" + String(e && e.message || e).slice(0, 80) }); }
  };
})();
