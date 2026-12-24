/* vivo BI · 📋 EMI validation detail from vWork (in-vwork.vivo.xyz → EMI Mgmt → Affordability Mgmt → EMI validation detail).
   Runs inside vWork. Logs in with the saved vWork login (captcha is the person's), opens the report, sets the BI app's filters
   (Company · Validation Period · Late Activation Ageing · Late Activation · Pre Activation · Finance Company · Select Agent ·
   Retailer channel type · Select product · Input IMEI), presses Query, then reads EVERY page with ALL columns: fast read asks vWork's
   own list service for 1,000-row pages (8 at a time) — else the screen, page by page. It only reads: nothing is changed or exported.
   job.op "chk" / "unb" = the IMEI unblock tool's activation check / Unbind (see eimRun below — the only part that changes anything, and only
   for IMEIs the person confirmed in the BI app).
   window.__biEvdRun(job), job = { id, mode: "evd", f: { company:[], from:"YYYY-MM-DD", to, ageing:[], late, pre, finance:[], agent:[], channel:[], product:[], imeis:[] }, max } */
(function () {
  var W = window, D0 = document, KEY = "__bievd";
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
  var CAP = 4500000, ROWMAX = 1e9, FULLMAX = 1e9;   // normal: ~4.5 MB. Big reads (new app / helper): up to 1,000,000 rows — 50,000 in full detail, every row in the summary
  // 📦 big reads: the app pulls the rows in parts (each ~2 MB), so up to 50,000 rows come back safely
  function bigOn(job) { return !!(job && job.big); }
  function outDone(M, job) {
    if (!(job && job.parts) || !M || !M.rows || (M.rows.length < 1500 && !M.sum)) return out(M);
    var P = W.__biLogParts, cur = [], sz = 0, all = M.sum ? M.rows.concat(M.sum.rows) : M.rows;
    if (!P || P.id !== M.id) { P = W.__biLogParts = { id: M.id, L: [] }; all.forEach(function (r) { var j = JSON.stringify(r); if (sz + j.length > 2000000 && cur.length) { P.L.push(cur); cur = []; sz = 0; } cur.push(r); sz += j.length + 1; }); if (cur.length) P.L.push(cur); }
    var h = {}; for (var k in M) if (k !== "rows" && k !== "sum") h[k] = M[k]; h.rows = []; h.n = M.rows.length; h.parts = P.L.length;
    if (M.sum) { h.nSample = M.rows.length; h.sum = {}; for (var k2 in M.sum) if (k2 !== "rows") h.sum[k2] = M.sum[k2]; }
    return out(h);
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
  function headCells() { return [].filter.call(qa("th,.arco-table-th,.vxe-header--column,.el-table__header th,.ant-table-thead th"), function (e) { return vis(e) && txt(e).length < 40; }); }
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
  function selTarget(r) { return r.querySelector(".ant-select-selector,.el-select__wrapper,.el-input__wrapper,.el-select__selection,.vxe-input,.ivu-select-selection,.arco-select-view") || (r.tagName === "INPUT" ? r : null) || r; }
  function selShown(r) { if (r.tagName === "SELECT") return r.options[r.selectedIndex] ? r.options[r.selectedIndex].text : ""; var it = r.querySelector(".ant-select-selection-item,.el-select__selected-item:not(.is-transparent),.el-select__tags-text,.el-tag,.ivu-select-selected-value,.arco-select-view-value"); if (it && txt(it)) return (it.getAttribute("title") || txt(it)); var i = r.querySelector("input"); if (!i || !i.value || /^pls|please|select|请选择/i.test(i.value)) return ""; if (/search/i.test(i.className) || (!i.readOnly && dropOpen(r))) return ""; return i.value; }
  function drops() {
    var L = [].filter.call(qa(".ant-select-dropdown,.el-select-dropdown,.el-popper,.vxe-select--panel,.ivu-select-dropdown,.arco-select-popup,.arco-trigger-popup,.t-popup,.semi-portal,[role=listbox],[class*=popup],[class*=dropdown],[class*=popover],[class*=trigger-content]"), function (d) {
      if (!vis(d) || /hidden|form|toolbar|menu-|table/.test(String(d.className)) || d.closest("table,.arco-table,.el-table,.ant-table,.vxe-table")) return false;
      var fl = false; for (var e = d, k = 0; e && k < 5 && e.nodeType === 1; e = e.parentElement, k++) { var ps = (e.ownerDocument.defaultView || W).getComputedStyle(e).position; if (ps === "absolute" || ps === "fixed") { fl = true; break; } } if (!fl) return false;   // pop-ups float
      return !!d.querySelector(".ant-select-item,.el-select-dropdown__item,.vxe-select-option,[role=option],li,input[type=checkbox],[class*=checkbox],[class*=option]");
    });
    // any UI kit: a floating box that holds a “Please enter” search or tick boxes (what vWork's lists look like)
    var flo = function (e) { for (var k = 0; e && k < 8 && e.nodeType === 1 && e !== e.ownerDocument.body; e = e.parentElement, k++) { var ps = (e.ownerDocument.defaultView || W).getComputedStyle(e).position; if (ps === "absolute" || ps === "fixed") return e; } return null; };
    [].forEach.call(qa("input"), function (i) {
      if (!vis(i) || i.closest("table,.arco-table,.el-table,.ant-table,.vxe-table,aside,nav")) return;
      if (!(i.type === "checkbox" || /please\s*enter|search|请输入|搜索/i.test(i.placeholder || ""))) return;
      var f = flo(i); if (f && vis(f) && L.indexOf(f) < 0 && !L.some(function (o) { return o.contains(f) || f.contains(o); }) && (f.querySelector("input[type=checkbox],[class*=checkbox],[class*=option],li"))) L.push(f);
    });
    [].forEach.call(qa("[class*=checkbox]"), function (c) { if (!vis(c) || c.closest("table,.arco-table,.el-table,.ant-table,.vxe-table,aside,nav")) return; var f = flo(c); if (f && vis(f) && L.indexOf(f) < 0 && !L.some(function (o) { return o.contains(f) || f.contains(o); })) L.push(f); });
    return L.filter(function (d) { return !L.some(function (o) { return o !== d && d.contains(o) && optEls(o).length >= optEls(d).length; }); });   // the innermost list
  }
  function dropOpen(r) {
    if (r.tagName === "SELECT") return r;
    var ce = r.querySelector("[aria-controls],[aria-owns]"), ctl = ce ? (ce.getAttribute("aria-controls") || ce.getAttribute("aria-owns") || "") : "";
    var L = drops(); if (!L.length) return null;
    if (ctl) { var m = L.filter(function (d) { try { return d.id === ctl || d.querySelector("#" + CSS.escape(ctl)); } catch (x) { return false; } })[0]; if (m) return m.closest(".ant-select-dropdown,.el-select-dropdown,.el-popper") || m; }
    var rr = r.getBoundingClientRect(); L.sort(function (a, b) { var A = a.getBoundingClientRect(), B = b.getBoundingClientRect(); return Math.abs(A.left - rr.left) + Math.abs(A.top - rr.bottom) - (Math.abs(B.left - rr.left) + Math.abs(B.top - rr.bottom)); });
    return L[0];
  }
  function optEls(dd) {
    if (dd.tagName === "SELECT") return [].slice.call(dd.options);
    var o = [].filter.call(dd.querySelectorAll(".ant-select-item-option,.el-select-dropdown__item,.vxe-select-option,.ivu-select-item,.arco-select-option,.t-select-option,[role=option]"), vis);
    if (!o.length) o = [].filter.call(dd.querySelectorAll("li"), function (e) { return vis(e) && txt(e); });
    if (!o.length) {   // a row per option: its tick box + its name
      var bx = [].filter.call(dd.querySelectorAll("input[type=checkbox],[class*=checkbox]:not([class*=checkbox-]),[class*=checkbox-wrapper],label"), vis), rows = [];
      bx.forEach(function (b) { var r = b.closest("label,[class*=option],[class*=item],li") || b.parentElement; if (r && dd.contains(r) && txt(r) && txt(r).length < 80 && rows.indexOf(r) < 0 && !rows.some(function (x) { return x.contains(r) || r.contains(x); })) rows.push(r); });
      o = rows;
    }
    return o;
  }
  function optsText() { var dd = drops()[0]; return dd ? optEls(dd).map(txt).slice(0, 40).join(" | ") : ""; }
  function pickOpt(dd, want) {
    var O = optEls(dd).filter(function (o) { return !/disabled/.test(o.className || "") && o.getAttribute("aria-disabled") !== "true"; }), T = O.map(function (o) { return nrm(o.getAttribute && o.getAttribute("title") || txt(o) || o.text); });
    var i = T.indexOf(want); if (i < 0) i = T.findIndex(function (t) { return t && (t.indexOf(want) >= 0); }); if (i < 0) i = T.findIndex(function (t) { return t && t.length > 4 && want.indexOf(t) >= 0; });
    if (i < 0) return null;
    if (dd.tagName === "SELECT") { dd.selectedIndex = i; dd.dispatchEvent(new Event("change", { bubbles: true })); return null; }
    return O[i];
  }
  function searchIn(r, dd) {   // the “Please enter” box at the top of the pop-up first, else the select's own box
    return [].filter.call(dd.querySelectorAll ? dd.querySelectorAll("input:not([type=checkbox]):not([type=radio])") : [], function (i) { return vis(i) && !i.readOnly && !i.disabled; })[0] || null;
  }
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
  function findArr(j, d) { d = d || 0; if (!j || d > 6) return null; if (Array.isArray(j)) { if (j.length && j[0] && typeof j[0] === "object" && !Array.isArray(j[0]) && Object.keys(j[0]).some(function (k) { return /imei/i.test(k); })) return j; for (var i = 0; i < Math.min(j.length, 3); i++) { var x = findArr(j[i], d + 1); if (x) return x; } return null; } if (typeof j === "object") for (var k in j) { var r = findArr(j[k], d + 1); if (r) return r; } return null; }
  function hookNet() {
    docs().forEach(function (d) {
      var w = d.defaultView; if (!w || w.__biEvdNet) return; w.__biEvdNet = 1;
      var keep = function (t, rq) { try { if (rq && rq.url && t && /^\s*[{\[]/.test(t)) { rq.w = w; var Q = W.__biEimNet = W.__biEimNet || []; Q.push({ t: t.length > 6000000 ? "" : t, rq: rq, at: Date.now() }); if (Q.length > 30) Q.shift(); } } catch (e) { } try { if (!t || t.length < 30 || !/imei/i.test(t)) return; var j = JSON.parse(t), a = findArr(j); if (a && a.length) { var C = W.__biEvdCap = W.__biEvdCap || []; C.push(a); if (C.length > 60) C.shift(); if (rq && rq.url) { rq.total = totalIn(j); rq.n = a.length; rq.w = w; W.__biEvdReq = rq; } } } catch (e) { } };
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
  function totalIn(j, d) { d = d || 0; if (!j || typeof j !== "object" || d > 5) return -1; for (var k in j) { if (/^(total|totalCount|totalNum|totalSize|totalElements|totalRecords?|totalRows?|totalItems|totalRecordCount|count|recordsTotal|records|rowCount|recordCount|rowTotal)$/i.test(k) && isFinite(+j[k]) && +j[k] >= 0) return +j[k]; } for (var k2 in j) { if (j[k2] && typeof j[k2] === "object" && !Array.isArray(j[k2])) { var t = totalIn(j[k2], d + 1); if (t >= 0) return t; } } return -1; }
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
  function cutF(v, n) { return v.length > n ? v.slice(0, n) + "…" : v; }
  function sval(v) { return v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v); }
  // ======================= 📋 EMI validation detail (vWork → EMI Mgmt → Affordability Mgmt → EMI validation detail) =======================
  function onLog() { return !!(head(/^imei$/i) && (head(/product\s*series|^model$|business\s*status/i) || head(/^company$/i))); }
  function tableEl() {   // Arco / vxe / Element / Ant — or any table whose heading row has IMEI
    var t = [].filter.call(qa(".arco-table,.vxe-table,.el-table,.ant-table"), function (x) { return vis(x) && /imei/i.test(txt(x.querySelector("thead,.arco-table-header,.vxe-table--header-wrapper,.el-table__header-wrapper") || x).slice(0, 3000)); })[0];
    if (t) return t;
    var th = [].filter.call(qa("th,[role=columnheader],.arco-table-th"), function (e) { return vis(e) && /^imei$/i.test(txt(e)); })[0];
    return th ? (th.closest(".arco-table,.vxe-table,.el-table,.ant-table") || th.closest("table")) : null;
  }
  // a form label as vWork draws it — often a bare text next to its box, so look at the text itself, not only at elements
  function labRect(re) {
    var ds = docs();
    for (var d = 0; d < ds.length; d++) {
      try {
        var tw = ds[d].createTreeWalker(ds[d].body, 4, null), n;
        while ((n = tw.nextNode())) {
          var s = String(n.nodeValue || "").replace(/[\s*:：]+$/, "").replace(/^[\s*]+/, "").trim(); if (!s || s.length > 40 || !re.test(s)) continue;
          var pe = n.parentElement; if (!pe || pe.closest("table,thead,tbody,.vxe-table,.el-table,.ant-table,.arco-table," + NAVX)) continue;
          var rg = ds[d].createRange(); rg.selectNodeContents(n); var r = rg.getBoundingClientRect(); if (!(r.width > 1 && r.height > 1) || !vis(pe)) continue;
          return { r: r, el: pe };
        }
      } catch (x) { }
    }
    var L = leaf(re, 40).filter(function (l) { return !l.closest("table,thead,tbody,.vxe-table,.el-table,.ant-table,.arco-table," + NAVX); })[0];
    return L ? { r: L.getBoundingClientRect(), el: L } : null;
  }
  var NAVX = "nav,aside,[role=menu],[role=menubar],[role=menuitem],.ant-menu,.el-menu,.arco-menu,.t-menu,.ivu-menu,[class*=menu-item],[class*=sub-menu],[class*=submenu],[class*=sider],[class*=sidebar]";
  function onEmiLog() { return !!(head(/^api\s*name$/i) || [].some.call(qa("input"), function (i) { return vis(i) && /supports\s*batch/i.test(i.placeholder || ""); })); }
  function formOn() {   // EMI validation detail's own form: “Validation Period” + “Late Activation Ageing” / “Finance Company” labels above their boxes
    if (onEmiLog()) return false;
    var ok = !!(labRect(/^validation\s*period$/i) && (labRect(/^late\s*activation\s*ageing$/i) || labRect(/^finance\s*company$/i)));
    if (!ok) { var bt = qa("body").map(txt).join(" "); ok = /validation\s*period/i.test(bt) && /late\s*activation\s*ageing/i.test(bt) && [].some.call(qa("button"), function (b) { return vis(b) && /^query$/i.test(txt(b)); }); }
    if (ok) { try { localStorage.setItem("biEvdRoute", location.href); } catch (x) { } }
    return ok;
  }
  // the control under a form label (vWork puts the label above its box)
  function boxFor(labelRe, sel) {
    var LR = labRect(labelRe); if (!LR) return null;
    var L = LR.el, r = LR.r, best = null, bd = 1e9;
    [].forEach.call(qa(sel || (SELR + ",.arco-select-view,.arco-picker,input,textarea")), function (e) { if (!vis(e) || e.closest("table,.arco-table,.el-table,.ant-table,.vxe-table")) return; if (L.contains(e) && !/^(INPUT|TEXTAREA)$/.test(e.tagName) && !e.matches(SELR)) return; var q = e.getBoundingClientRect(); var dy = q.top - r.bottom; if (dy < -6 || dy > 70) return; var dx = Math.abs(q.left - r.left); if (dx > 60) return; var d = dy * 2 + dx; if (d < bd) { bd = d; best = e; } });
    if (best) best = best.closest(".ant-select,.el-select,.el-select-v2,.vxe-select,.ivu-select,.arco-select,.arco-picker,.ant-picker,.el-date-editor,.el-range-editor") || best;
    if (sel || (best && !/^(INPUT|TEXTAREA)$/.test(best.tagName))) return best;
    // any UI kit: the box right under the label (same left edge, “Select” / “Please select” inside) — take its outer frame
    var G = null, ga = 0, POP = drops();
    [].forEach.call(qa("div,span,section,button,input"), function (e) {
      if (!vis(e) || e === L || e.contains(L) || L.contains(e) || POP.some(function (p) { return p.contains(e) || e.contains(p); }) || e.closest("table,.arco-table,.el-table,.ant-table,.vxe-table," + NAVX)) return;
      var q = e.getBoundingClientRect(); if (q.top < r.bottom - 4 || q.top > r.bottom + 40 || q.left < r.left - 30 || q.left > r.left + 40 || q.width < 60 || q.width > 700 || q.height < 18 || q.height > 90) return;
      var a2 = q.width * q.height; if (a2 > ga) { ga = a2; G = e; }
    });
    return G || best;
  }
  // the filters the BI app can set: label in vWork → key in job.f
  var FIELDS = [["company", /^company$/i], ["ageing", /^late\s*activation\s*ageing$/i], ["late", /^late\s*activation$/i], ["pre", /^pre\s*activation$/i], ["finance", /^finance\s*company$/i], ["agent", /^select\s*agent$/i], ["channel", /^retailer\s*channel\s*type$/i], ["product", /^select\s*product$/i]];
  function wants(f, k) { var v = f[k]; if (v == null || v === "" || v === "all") return []; return (Array.isArray(v) ? v : String(v).split(/\s*[,\n;]\s*/)).map(function (x) { return String(x).trim(); }).filter(Boolean).slice(0, 40); }
  function ticked(root) {
    var a = [].map.call(root.querySelectorAll(".ant-select-selection-item,.el-select__tags-text,.el-tag,.el-select__selected-item,.ivu-tag,.arco-tag,.t-tag,[class*=tag]:not([class*=tags])"), function (e) { return nrm(e.getAttribute("title") || txt(e)); }).filter(Boolean);
    var dd = dropOpen(root); if (dd && dd.querySelectorAll) optEls(dd).forEach(function (o) { var c = o.querySelector("input[type=checkbox]"); if ((c && c.checked) || /checked|selected/.test(String(o.className)) || o.getAttribute("aria-selected") === "true" || o.querySelector("[class*=checked]")) a.push(nrm(o.getAttribute("title") || txt(o))); });
    return a;
  }
  // date on the captured request: the period the BI app asked for, whatever vWork's box shows
  function fixDates(rq, from, to) {
    if (!rq || (!from && !to)) return rq;
    var F0 = from || to, T0 = to || from, s = (rq.body || "") + " " + (rq.url || ""), seen = {};
    (s.match(/\d{4}[-\/]\d{2}[-\/]\d{2}(?:[ T]\d{2}:\d{2}(?::\d{2})?)?/g) || []).forEach(function (d) { seen[d] = 1; });
    var L = Object.keys(seen).sort(); if (!L.length || L.length > 4) return rq;
    var lo = L[0], hi = L[L.length - 1], conv = function (orig, ymd, end) { var sep = orig.charAt(4), d = ymd.replace(/-/g, sep), tm = orig.length > 10 ? orig.slice(10) : ""; if (tm) tm = orig.charAt(10) + (end ? "23:59:59" : "00:00:00").slice(0, tm.length - 1); return d + tm; };
    var rep = function (x) { if (!x) return x; return L.reduce(function (acc, d) { return acc.split(d).join(d === lo && d !== hi ? conv(d, F0, false) : d === hi && d !== lo ? conv(d, T0, true) : (lo === hi ? (acc.indexOf(d) >= 0 ? conv(d, F0, false) : d) : d)); }, x); };
    var o = { kind: rq.kind, url: rq.url, method: rq.method, headers: rq.headers, w: rq.w, total: -1 };
    if (lo === hi) {   // one date for both ends: first → from, second → to
      var k = 0, rep1 = function (x) { return x ? x.replace(new RegExp(lo.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g"), function (m) { return conv(m, k++ === 0 ? F0 : T0, k > 1); }) : x; };
      o.body = rep1(rq.body); k = 0; o.url = rq.body && rq.body.indexOf(lo) >= 0 ? rq.url : rep1(rq.url);
    } else { o.body = rep(rq.body); o.url = rep(rq.url); }
    return o;
  }
  function primV(v) { if (v == null) return ""; if (typeof v === "object") { var s = JSON.stringify(v); return s.length > 400 ? s.slice(0, 400) + "…" : s; } return String(v); }
  var SDIM = [["Company", /^(company|company\s*name|companyname|state\s*company)$/i], ["Finance company", /^(finance\s*company|financecompany|finance\s*name|financename|finance)$/i], ["Retailer channel type", /channel\s*type|channeltype/i], ["Channel", /^(channel|channel\s*name|channelname)$/i],
    ["Model", /^(model|model\s*name|modelname)$/i], ["Product series", /product\s*series|^series$/i], ["Business status", /business\s*status|^status$/i], ["Late Activation Ageing", /ageing|aging/i], ["Late Activation", /^(late\s*activation|lateactivation|is\s*late|lateflag)$/i], ["Pre Activation", /^(pre\s*activation|preactivation|is\s*pre|preflag)$/i],
    ["Price Band", /price\s*band|priceband/i], ["Scheme Type", /scheme\s*type|schemetype/i], ["Area", /^(area|area\s*name|areaname)$/i], ["Validation time", /validation\s*(time|date)|validat\w*time|^create\s*time$|^createtime$/i], ["Activation Date", /^activation\s*(date|time)$|^activationdate$|^activat\w*time$/i], ["State", /^(retailer\s*(number|no|code|id)|retailernumber|retailerno|retailercode|retailerid|store\s*code|storecode|dealer\s*code|dealercode|shop\s*code|shopcode)$/i]];
  // 🗺 state of a row from the retailer number: first 2 letters = state (Maharashtra: first 3 — MHA Aurangabad, MHN Nagpur, MHM Mumbai, MHP Pune)
  var RETST_M = { BR: "Bihar", GJ: "Gujarat", AP: "Telangana (AP & TS)", TS: "Telangana (AP & TS)", TG: "Telangana (AP & TS)", NE: "North East", DL: "Delhi", UP: "Uttar Pradesh", RJ: "Rajasthan", PB: "Punjab", HR: "Haryana", HP: "Himachal Pradesh", JK: "Jammu & Kashmir", UK: "Uttarakhand", UT: "Uttarakhand", MP: "Madhya Pradesh", CG: "Chhattisgarh", CT: "Chhattisgarh", OD: "Odisha", OR: "Odisha", WB: "West Bengal", JH: "Jharkhand", KA: "Karnataka", KL: "Kerala", TN: "Tamil Nadu", GA: "Goa", AS: "Assam", CH: "Chandigarh" };
  var RETST_MH = { MHA: "Maharashtra - Aurangabad", MHN: "Maharashtra - Nagpur", MHM: "Maharashtra - Mumbai", MHP: "Maharashtra - Pune" };
  function retState(v) { var p = String(v == null ? "" : v).trim().toUpperCase().replace(/[^A-Z0-9]/g, ""); if (!/^[A-Z]{2}/.test(p)) return ""; if (p.slice(0, 2) === "MH") return RETST_MH[p.slice(0, 3)] || "Maharashtra"; return RETST_M[p.slice(0, 2)] || p.slice(0, 2); }

  // 🔎 dates in any form (2026-12-18, 18/12/2026, 20261218, epoch ms) → YYYY-MM-DD (India time)
  function ymdAny(v) { v = String(v == null ? "" : v).trim(); if (!v) return ""; var m, p = function (x) { return ("0" + x).slice(-2); };
    if (/^\d{13}$|^\d{10}$/.test(v)) { var d = new Date(+v * (v.length === 10 ? 1000 : 1) + 19800000); return isNaN(d) ? "" : d.toISOString().slice(0, 10); }
    if ((m = v.match(/(20\d{2})[-\/.](\d{1,2})[-\/.](\d{1,2})/))) return m[1] + "-" + p(m[2]) + "-" + p(m[3]);
    if ((m = v.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](20\d{2})/))) return m[3] + "-" + p(m[2]) + "-" + p(m[1]);
    if ((m = v.match(/^(20\d{2})(\d{2})(\d{2})(?!\d)/))) return m[1] + "-" + m[2] + "-" + m[3];
    return ""; }
  // 🔎 when a column's name is unusual, find it by what is in it
  var FINRE = /bajaj|\bbfl\b|pine\s*lab|pinelab|\bpfl\b|poonawalla|benow|\bhdb|tvs\s*credit|idfc|home\s*credit|paytail|kotak|hdfc|icici|axis|\bsbi\b|zest|snapmint|cashe|\bdmi\b|chola|iifl|shriram|mswipe|innoviti|paytm|razorpay|easebuzz|bharatpe|finance|capital|fincorp|credit/i;
  function sniffCols(H, rows, C) {
    var S = rows.slice(0, 400), rate = function (i, fn) { var n = 0, k = 0; S.forEach(function (r) { var v = String(r[i] == null ? "" : r[i]).trim(); if (!v) return; n++; if (fn(v)) k++; }); return n ? k / n : 0; };
    var best = function (fn, okH, min) { var bi = -1, bs = min; H.forEach(function (h, i) { if (okH && !okH(String(h))) return; var s = rate(i, fn); if (s > bs) { bs = s; bi = i; } }); return bi; };
    var isD = function (v) { return !!ymdAny(v); };
    if (C.date < 0 || rate(C.date, isD) < 0.5) { var i1 = best(isD, function (h) { return /valid|creat|submit|apply|order|request/i.test(h) && !/activ/i.test(h); }, 0.5); if (i1 < 0) i1 = best(isD, function (h) { return /time|date/i.test(h) && !/activ|update|modif/i.test(h); }, 0.5); if (i1 >= 0) C.date = i1; }
    if (C.act < 0 || rate(C.act, isD) < 0.05) { var i2 = best(isD, function (h) { return /activ/i.test(h) && !/late|pre|ageing|aging|flag/i.test(h); }, 0.05); if (i2 >= 0) C.act = i2; }
    if (C.company < 0) C.company = best(function (v) { return /^\([A-Z]{2,3}\)\s*\S/.test(v); }, function (h) { return !/finance|partner|bank/i.test(h); }, 0.5);
    if (C.company < 0) C.company = best(function () { return true; }, function (h) { return /compan|state|branch/i.test(h) && !/finance|partner|code|id$/i.test(h); }, 0.5);
    if (C.finance < 0) C.finance = best(function (v) { return FINRE.test(v); }, function (h) { return !/code|id$|imei|scheme/i.test(h); }, 0.4);
    return C;
  }
  function sumNew(H, sample) {
    var fi = function (re, not) { for (var i = 0; i < H.length; i++) { var h = String(H[i]).trim(); if (re.test(h) && !(not && not.test(h))) return i; } return -1; };
    var D = SDIM.map(function (d) { return { name: d[0], i: fi(d[1], /code|id$/i), day: /time|date/i.test(d[0]) }; });
    if (sample && sample.length) { var K = { Company: "company", "Finance company": "finance", "Validation time": "date", "Activation Date": "act" }, C0 = {}; D.forEach(function (d) { if (K[d.name]) C0[K[d.name]] = d.i; }); sniffCols(H, sample, C0); D.forEach(function (d) { if (K[d.name] && d.i < 0 && C0[K[d.name]] >= 0 && !D.some(function (e) { return e.i === C0[K[d.name]]; })) d.i = C0[K[d.name]]; }); }
    D = D.filter(function (d) { return d.i >= 0; });
    return { D: D, M: {}, n: 0, amt: fi(/invoice\s*amount|invoiceamount|invoice\s*value/i), sub: fi(/subvention/i), st: fi(/store\s*name|retailer\s*name|storename|dealer\s*name/i), ag: fi(/agent\s*name|agentname/i), im: fi(/^imei1?$/i),
      stat: fi(/business\s*status|^status$/i), lt: fi(/^(late\s*activation|lateactivation|is\s*late|lateflag)$/i), pr: fi(/^(pre\s*activation|preactivation|is\s*pre|preflag)$/i), ag2: fi(/ageing|aging/i), S: {}, A: {}, I: new Set() };
  }
  function sumAdd(G, rows) {
    var num = function (i, r) { if (i < 0) return 0; var v = parseFloat(String(r[i]).replace(/[^\d.-]/g, "")); return isFinite(v) ? v : 0; }, yes = function (i, r) { return i >= 0 && /^(yes|y|true|1)$/i.test(String(r[i]).trim()); };
    rows.forEach(function (r) {
      G.n++;
      var k = G.D.map(function (d) { var v = String(r[d.i] == null ? "" : r[d.i]).trim(); return d.day ? ymdAny(v) : d.name === "State" ? retState(v) : v; }).join("\u0001");
      var m = G.M[k] || (G.M[k] = [0, 0, 0]); m[0]++; m[1] += num(G.amt, r); m[2] += num(G.sub, r);
      var stv = G.stat >= 0 ? String(r[G.stat]) : "", sold = /sold|sale|activated/i.test(stv) && !/not|in\s*stock/i.test(stv) ? 1 : 0, na = G.ag2 >= 0 && /not\s*activ|waiting/i.test(String(r[G.ag2])) ? 1 : 0, lt = yes(G.lt, r) ? 1 : 0, pr = yes(G.pr, r) ? 1 : 0, am = num(G.amt, r);
      [[G.st, G.S], [G.ag, G.A]].forEach(function (p) { if (p[0] < 0) return; var nm = String(r[p[0]] == null ? "" : r[p[0]]).trim(); if (!nm) return; var e = p[1][nm] || (p[1][nm] = [0, 0, 0, 0, 0, 0]); e[0]++; e[1] += sold; e[2] += lt; e[3] += pr; e[4] += na; e[5] += am; });
      if (G.im >= 0) { var iv = String(r[G.im]).replace(/\D/g, ""); if (iv) G.I.add(iv.length <= 15 ? +iv : iv); }
    });
  }
  function sumOut(G) {   // compact: a value list per column + rows of numbers
    var dict = G.D.map(function () { return []; }), ix = G.D.map(function () { return {}; }), rows = [];
    Object.keys(G.M).forEach(function (k) { var p = k.split("\u0001"), m = G.M[k]; rows.push(p.map(function (v, j) { var x = ix[j][v]; if (x == null) { x = ix[j][v] = dict[j].length; dict[j].push(v); } return x; }).concat([m[0], Math.round(m[1]), Math.round(m[2])])); });
    var top = function (O) { return Object.keys(O).map(function (k) { return [k].concat(O[k].map(Math.round)); }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 5000); };
    return { heads: G.D.map(function (d) { return d.name; }), dict: dict, rows: rows, stores: top(G.S), agents: top(G.A), imeis: G.I.size, total: G.n };
  }
  function startFast(heads, screen, f, scrTot) {
    var rq0 = W.__biEvdReq, rq = !f.from && !f.to && (f.imeis || []).length ? noDates(rq0) : fixDates(rq0, f.from, f.to), chg = rq !== rq0 && (rq.body !== rq0.body || rq.url !== rq0.url); if (!chg) rq = rq0; var F = W.__biEvdFast = { on: 1, done: 0, err: "", rows: [], heads: heads, total: chg ? -1 : rq0.total, got: 0, dateFix: chg };
    var SZ = 1000, PAR = ROWMAX > FULLMAX ? 10 : 8, pages = {}, size = 0, km = null, cols = null;
    var toRows = function (arr) { return arr.map(function (o) { return cols.map(function (k) { var v = o ? o[k] : ""; if (/time|date/i.test(k) && /^\d{12,13}$/.test(String(v))) v = fmtT(+v); return primV(v); }); }); };
    callList(rq, 1, SZ).then(function (a) {
      if (!a.arr.length) { F.err = "empty"; return; }
      var tot = a.total > 0 ? a.total : rq0.total > 0 ? rq0.total : -1; if (a.arr.length < SZ && (tot > a.arr.length || (tot < 0 && scrTot > a.arr.length))) SZ = a.arr.length;
      if (tot < 0 && scrTot > 0 && !chg) tot = scrTot;   // “In total 27809 items” on the screen
      km = keyMap(heads, screen, a.arr);
      var ks0 = Object.keys(a.arr[0] || {}), taken = {}; km.forEach(function (k) { if (k) taken[k] = 1; });
      heads.forEach(function (h, i) { if (km[i] || !h || h === "#") return; var hn = nrm(h), w1 = (String(h).toLowerCase().match(/[a-z]{4,}/) || [""])[0];   // same name (Model ↔ modelName, Agent code ↔ agentCode)
        var k = ks0.filter(function (k) { var kn = nrm(k); return !taken[k] && (kn === hn || kn.indexOf(hn) >= 0 || (hn.length > 3 && hn.indexOf(kn) >= 0 && kn.length > 3)); })[0] || (w1 ? ks0.filter(function (k) { return !taken[k] && nrm(k).indexOf(w1) >= 0; })[0] : null);
        if (k) { km[i] = k; taken[k] = 1; } });
      var allK = {}; a.arr.slice(0, 80).forEach(function (o) { Object.keys(o || {}).forEach(function (k) { allK[k] = 1; }); }); F.keys = Object.keys(allK);
      // the screen's columns first (with their vWork titles), then every other field vWork sent
      cols = []; var hd = [], used = {};
      km.forEach(function (k, i) { if (k && !used[k] && heads[i] && heads[i] !== "#") { used[k] = 1; cols.push(k); hd.push(heads[i]); } });
      F.keys.forEach(function (k) { if (!used[k] && cols.length < 90 && a.arr.slice(0, 40).some(function (o) { return o[k] != null && o[k] !== ""; })) { used[k] = 1; cols.push(k); hd.push(k); } });
      F.heads = hd; F.total = tot; var G = ROWMAX > FULLMAX ? sumNew(hd, toRows(a.arr)) : null, kept = 0;
      var take = function (pg, arr) { var R0 = toRows(arr); if (G) sumAdd(G, R0); if (kept < FULLMAX) { pages[pg] = R0; kept += R0.length; size += JSON.stringify(R0).length; } };
      take(1, a.arr); F.got = a.arr.length;
      // vWork answers at most ~50,000 rows for one query: a long period is read one day at a time (then half-days are not needed — one day is far below that)
      var days = function (a1, b1) { var L = [], d = Date.parse(a1 + "T00:00:00Z"), e = Date.parse(b1 + "T00:00:00Z"); if (!(d <= e)) return L; for (; d <= e && L.length < 400; d += 864e5) L.push(new Date(d).toISOString().slice(0, 10)); return L; };
      var DL = G && f.from && f.to ? days(f.from, f.to) : [], dayRq = DL.length > 1 && (tot < 0 || tot >= 45000) ? DL.map(function (d) { var r1 = fixDates(rq0, d, d); return r1 !== rq0 && (r1.body !== rq0.body || r1.url !== rq0.url) ? r1 : null; }) : [];
      if (dayRq.length && dayRq.every(Boolean)) {
        F.byDay = 1; F.days = DL.length; F.dayN = 0; F.capDays = []; F.got = 0; pages = {}; kept = 0; size = 0; G = sumNew(hd, toRows(a.arr)); F.total = tot > 0 ? tot : -1; var P0 = {}, seq = 0;
        var take2 = function (arr) { var R0 = toRows(arr); sumAdd(G, R0); if (kept < FULLMAX) { P0[seq++] = R0; kept += R0.length; } };
        var oneDay = function (di) {
          if (di >= DL.length || F.stop || F.got >= ROWMAX) { var L = []; for (var q = 0; q < seq; q++) L = L.concat(P0[q]); if (L.length > FULLMAX) L = L.slice(0, FULLMAX); F.rows = L; if (F.got > L.length) F.sum = sumOut(G); F.total = F.got; if (F.got >= ROWMAX) F.trunc = 1; F.done = 1; return; }
          F.dayN = di + 1; F.day = DL[di]; var rqd = dayRq[di];
          callList(rqd, 1, SZ).then(function (c) {
            var dt = c.total > 0 ? c.total : -1; if (!c.arr.length) return oneDay(di + 1);
            take2(c.arr); F.got += c.arr.length; var got1 = c.arr.length, sz1 = c.arr.length < SZ && dt > c.arr.length ? c.arr.length : SZ;
            var N1 = dt > 0 ? Math.ceil(dt / sz1) : (c.arr.length < sz1 ? 1 : 2000), nx = 2, lv = 0, f1 = JSON.stringify(c.arr[0] || {}), ord = {}, flushed = 1;
            var flush = function () { while (ord[flushed + 1]) { flushed++; take2(ord[flushed]); delete ord[flushed]; } };
            var pump2 = function () {
              while (lv < PAR && nx <= N1 && !F.stop && F.got < ROWMAX) { (function (pg) { lv++; var tryN = 0, go = function () { callList(rqd, pg, sz1).then(function (b) {
                  if (pg === 2 && b.arr.length && JSON.stringify(b.arr[0]) === f1) { N1 = 1; lv--; pump2(); return; }
                  ord[pg] = b.arr; flush(); F.got += b.arr.length; got1 += b.arr.length;
                  if (dt <= 0 && b.arr.length < sz1) N1 = Math.min(N1, b.arr.length ? pg : pg - 1);
                  lv--; pump2(); }, function () { if (++tryN < 3) return setTimeout(go, 800 * tryN); lv--; F.miss = (F.miss || 0) + 1; ord[pg] = []; flush(); pump2(); }); }; go(); })(nx++); }
              if (!lv && (nx > N1 || F.stop || F.got >= ROWMAX)) { for (var q = flushed + 1; q < nx; q++) if (ord[q]) take2(ord[q]); if (got1 >= 45000 && got1 % 1000 === 0) F.capDays.push(DL[di]); oneDay(di + 1); }
            };
            pump2();
          }, function () { F.miss = (F.miss || 0) + 1; oneDay(di + 1); });
        };
        return oneDay(0);
      }
      var N = tot > 0 ? Math.ceil(Math.min(tot, ROWMAX) / SZ) : (a.arr.length < SZ ? 1 : Math.ceil(ROWMAX / SZ) + 1), next = 2, live = 0, first = JSON.stringify(a.arr[0] || {});   // unknown total: until a short page
      var finish = function () { var L = []; for (var p = 1; p <= N; p++) if (pages[p]) L = L.concat(pages[p]); if (L.length > FULLMAX) L = L.slice(0, FULLMAX); F.rows = L; if (G && F.got > L.length) F.sum = sumOut(G); if (F.got >= ROWMAX && (tot < 0 || tot > F.got)) F.trunc = 1; F.done = 1; };
      if (N <= 1) return finish();
      var pump = function () {
        while (live < PAR && next <= N && !F.stop) {
          (function (pg) { live++; var tryN = 0, go = function () { callList(rq, pg, SZ).then(function (b) {
              if (pg === 2 && b.arr.length && JSON.stringify(b.arr[0]) === first) { F.samePage = 1; N = 1; next = 2; live--; pump(); return; }   // vWork ignores the page number: only one page
              take(pg, b.arr); F.got += b.arr.length;
              if (tot <= 0 && b.arr.length < SZ) { N = Math.min(N, b.arr.length ? pg : pg - 1); F.total = -1; }   // the last page
              if (tot > 0 && F.got > tot) F.total = F.got;
              if ((!G && size > CAP) || F.got >= ROWMAX) { F.trunc = 1; next = N + 1; } live--; pump(); }, function () { if (++tryN < 3) return setTimeout(go, 800 * tryN); live--; F.miss = (F.miss || 0) + 1; pump(); }); }; go(); })(next++);
        }
        if (!live && next > N) finish();
      };
      pump();
    }, function (e) { F.err = String(e); });
  }
  var LCOL = { company: /^(company|company\s*name|companyname|state\s*company)$/i, finance: /^(finance\s*company|finance|financename|financecompany|finance\s*name)$/i, ageing: /late\s*activation\s*ageing|ageing/i,
    late: /^(late\s*activation|lateactivation|lateflag|late\s*flag)$/i, pre: /^(pre\s*activation|preactivation|preflag|pre\s*flag)$/i, agent: /^(agent\s*code|agent\s*name|agentcode|agentname|agent)$/i, channel: /retailer\s*channel|channel\s*type|channeltype/i, product: /^(model|product\s*name|productname|model\s*name|modelname|product)$/i };
  function localFilter(heads, rows, f) {
    var notes = [];
    Object.keys(LCOL).forEach(function (k) {
      var W2 = wants(f, k); if (!W2.length) return;
      var ci = heads.findIndex(function (h) { return LCOL[k].test(String(h).trim()); }); if (ci < 0) { notes.push(k + ": no column"); return; }
      var wn = W2.map(nrm), keep = rows.filter(function (r) { var v = nrm(r[ci]); return wn.some(function (w) { return v === w || (w.length > 3 && v.indexOf(w) >= 0); }); });
      if (!keep.length && rows.length) { notes.push(k + ": no row matched " + W2.join("/")); return; }   // names differ: leave vWork's own result
      if (keep.length < rows.length) notes.push(k + ": " + (rows.length - keep.length) + " rows outside " + W2.join("/") + " removed");
      rows = keep;
    });
    return { rows: rows, notes: notes };
  }
  function cut(v) { v = String(v == null ? "" : v); return v.length > 1000 ? v.slice(0, 1000) + "…" : v; }

  // 🪟 vWork shows this report inside a window from another vivo site: the BI app / helper puts this reader in that window too,
  // the page passes the job in each tick and relays the answer (rows included) back out.
  function foreignFrame() {
    var best = null, ba = 0, vw = (W.innerWidth || 800) * (W.innerHeight || 600);
    docs().forEach(function (d) { [].forEach.call(d.querySelectorAll("iframe,frame"), function (f) {
      var ok = false; try { ok = !!f.contentDocument && !!f.contentDocument.body; } catch (x) { } if (ok || !vis(f)) return;
      var r = f.getBoundingClientRect(), a = r.width * r.height; if (r.width < 200 || r.height < 150 || a < vw * 0.15) return; if (a > ba) { ba = a; best = f; } }); });
    return best;
  }
  if (!W.__biEvdL) { W.__biEvdL = 1; W.addEventListener("message", function (e) {
    var d = e.data; if (!d || typeof d !== "object") return;
    if (d.biEvdCmd === "tick" && W !== W.top && e.source === W.parent) { var r; try { r = JSON.parse(W.__biEvdRun(d.job)); } catch (x) { r = { s: "run", msg: String(x && x.message || x) }; } try { e.source.postMessage({ biEvdRes: 1, id: d.job && d.job.id, r: r }, "*"); } catch (x) { } }
    if (d.biEvdRes) { W.__biEvdSub = d.r; W.__biEvdSubAt = Date.now(); }
  }); }
  // ================= 🔍 IMEI check + 🔓 Unbind (IMEI unblock → Mail requests) =================
  //   job = { id, mode: "evd", op: "chk" | "unb", imeis: ["15 digits", …], recheck: 1 }
  //   chk : EMI Mgmt → Affordability Mgmt → EMI validation detail → Validation Period emptied → Input IMEI "a,b,c" → Query → every row read
  //         → res[imei] = { found, act, sure, model, fin, par, vAt, upAt, stat, age, late, pre, co, store, stc, n }
  //   unb : EMI Mgmt → EMI configuration → Installment serial number… → IMEI "a,b,c" → Query → ONLY the rows asked for are ticked → Unbind → Confirm
  //         (Cancel when vWork's own count differs) → Query again → Company name + Handling business empty = unblocked
  //         → unb[imei] = { ok, from, why }.  recheck: the activation is read again first; an IMEI that is now activated is left alone.
  function clickEv(e) { try { e.scrollIntoView({ block: "center", inline: "center" }); } catch (x) { } ["pointerdown", "mousedown", "pointerup", "mouseup"].forEach(function (t) { try { e.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: e.ownerDocument.defaultView })); } catch (x) { } }); try { if (typeof e.click === "function") e.click(); else e.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: e.ownerDocument.defaultView })); } catch (x) { } }
  function hover(e) { ["pointerover", "pointerenter", "mouseover", "mouseenter", "mousemove"].forEach(function (t) { try { e.dispatchEvent(new MouseEvent(t, { bubbles: !/enter/.test(t), cancelable: true, view: e.ownerDocument.defaultView })); } catch (x) { } }); }
  function busy2() { return busy() || [].some.call(qa(".arco-spin-loading,.arco-table-loading,[class*=spin-loading],[class*=loading-mask],[class*=table-loading]"), vis); }
  function periodBox() {   // the two boxes of “Validation Period” and the frame around them
    var b = boxFor(/^validation\s*period$/i, "input"); if (!b) return null;
    var I = b.tagName === "INPUT" ? [b] : [].filter.call(b.querySelectorAll("input"), vis), root = b;
    for (var p = b, k = 0; k < 7 && p && I.length < 2; k++) { p = p.parentElement; if (!p) break; var J = [].filter.call(p.querySelectorAll("input"), vis); if (J.length > 2) break; if (J.length > I.length) { I = J; root = p; } }
    return I.length ? { ins: I, root: root } : null;
  }
  // step n of emptying Validation Period: the ✕ of the box (some boxes only show it under the mouse), else the boxes are emptied like typing
  function clearPeriod(n) {
    var P = periodBox(); if (!P) return n > 6 ? "none" : "wait";
    var full = P.ins.some(function (i) { return String(i.value || "").trim(); });
    if (!full) { if (n > 1) esc0(); return "ok"; }
    if (n > 9) return "fail";
    hover(P.root); P.ins.forEach(hover);
    if (n <= 4) {
      var r = P.root, c = null; for (var k = 0; k < 3 && r && !c; k++, r = r.parentElement) { if ([].filter.call(r.querySelectorAll("input"), vis).length > 2) break; c = r.querySelector("[class*=clear]:not([class*=clearable]),[class*=close-icon],[class*=icon-close],[aria-label*=clear],[aria-label*=close]"); }
      if (c) clickEv(c);
      return "wait";
    }
    P.ins.forEach(function (i) { setInput(i, ""); enter(i); try { i.blur(); } catch (x) { } });
    if (n > 6) esc0();
    return "wait";
  }
  function noDates(rq) {   // the captured request without its date filter (IMEIs only) — used when the box on the screen keeps its dates
    if (!rq) return rq;
    var DV = /^\s*\d{4}[-\/.]\d{1,2}[-\/.]\d{1,2}([ T]\d{1,2}:\d{2}(:\d{2})?(\.\d+)?Z?)?\s*$/, isD = function (v) { return typeof v === "string" && DV.test(v); }, hit = 0;
    var walk = function (x, d) {
      if (!x || typeof x !== "object" || d > 7) return x;
      if (Array.isArray(x)) { return x.filter(function (e) { if (e && typeof e === "object" && !Array.isArray(e)) { var vs = Object.keys(e).map(function (k) { return e[k]; }), dt = vs.some(function (v) { return isD(v) || (Array.isArray(v) && v.length && v.every(isD)); }); if (dt && !/\d{15}/.test(JSON.stringify(e))) { hit++; return false; } } return true; }).map(function (e) { return walk(e, d + 1); }); }
      Object.keys(x).forEach(function (k) { var v = x[k]; if (isD(v) || (Array.isArray(v) && v.length && v.every(isD))) { hit++; delete x[k]; } else if (v && typeof v === "object") x[k] = walk(v, d + 1); else if (typeof v === "string" && /^\s*[{\[]/.test(v)) { try { x[k] = JSON.stringify(walk(JSON.parse(v), d + 1)); } catch (e) { } } });
      return x;
    };
    var o = { kind: rq.kind, url: rq.url, method: rq.method, headers: rq.headers, w: rq.w, total: -1, body: rq.body };
    if (o.body && /^\s*[{\[]/.test(o.body)) { try { o.body = JSON.stringify(walk(JSON.parse(o.body), 0)); } catch (e) { } }
    var qs = function (s) { return s.split("&").filter(function (p) { var v = p.slice(p.indexOf("=") + 1); try { v = decodeURIComponent(v.replace(/\+/g, " ")); } catch (e) { } if (isD(v)) { hit++; return false; } return true; }).join("&"); };
    if (o.body && !/^\s*[{\[]/.test(o.body) && /=/.test(o.body)) o.body = qs(o.body);
    var i = o.url.indexOf("?"); if (i >= 0) o.url = o.url.slice(0, i + 1) + qs(o.url.slice(i + 1));
    return hit ? o : rq;
  }
  // the table with every column under its OWN title — also below grouped headings (EMI · Upgrade · V-Shield …)
  function flatRead(t) {
    var main = t.querySelector(".vxe-table--main-wrapper") || t, hr = [].slice.call(main.querySelectorAll(".arco-table-header thead tr,.vxe-table--header-wrapper thead tr,.el-table__header-wrapper thead tr,.ant-table-header thead tr"));
    if (!hr.length) hr = [].slice.call(main.querySelectorAll("thead tr"));
    var g = [], W2 = 0, clean = function (c) { return txt(c).replace(/\s*[▲▼↑↓⇅]\s*$/, "").trim(); };
    hr.forEach(function (tr, y) { g[y] = g[y] || []; var x = 0; [].forEach.call(tr.children, function (c) { if (!/^T[HD]$/.test(c.tagName)) return; while (g[y][x] !== undefined) x++; var cs = c.colSpan || 1, rs = c.rowSpan || 1, tt = clean(c); for (var a = 0; a < rs; a++) for (var b = 0; b < cs; b++) { g[y + a] = g[y + a] || []; g[y + a][x + b] = tt; } x += cs; if (x > W2) W2 = x; }); });
    var heads = [], groups = []; for (var x = 0; x < W2; x++) { var L = []; for (var y = 0; y < g.length; y++) { var v = g[y] && g[y][x]; if (v && L[L.length - 1] !== v) L.push(v); } heads.push(L[L.length - 1] || ""); groups.push(L.length > 1 ? L[0] : ""); }
    var trs = [].slice.call(main.querySelectorAll(".arco-table-body tbody > tr,.vxe-table--body-wrapper tbody > tr,.el-table__body-wrapper tbody > tr,.ant-table-tbody > tr"));
    if (!trs.length) trs = [].slice.call(main.querySelectorAll("tbody > tr"));
    trs = trs.filter(function (r) { return !/measure-row|placeholder|empty/i.test(r.className) && r.children.length > 2; });
    return { heads: heads, groups: groups, rows: trs.map(function (tr) { return [].map.call(tr.children, full); }), trs: trs };
  }
  var EW = {   // column → [title in vWork, field name in vWork's answer]
    imei: [/^imei\s*1?$/i, /^imei(1|no|num|number|code)?$|^serial(no|num|number)$/], imei2: [/^imei\s*2$/i, /^(imei2|imeitwo|secondimei|subimei)$/], model: [/^model(\s*name)?$/i, /^(model|modelname|phonemodel)$/], ser: [/^product\s*series$/i, /^(productseries|series|seriesname)$/],
    co: [/^company$/i, /^(company|companyname|statecompany|agencyname|orgname)$/], store: [/^store\s*name$/i, /^(storename|shopname)$/], stc: [/^store\s*code$/i, /^(storecode|shopcode)$/], stat: [/^business\s*status$/i, /^(businessstatus|bizstatus|businessstatusname)$/],
    act: [/^activation\s*(date|time)$/i, /^(first)?(activation|activate|activated|active)(date|time|at)$/], upd: [/^upload\s*date$/i, /^(upload|sale|sales)date$/], upt: [/^upload\s*time$/i, /^(upload|sale|sales)time$/], fin: [/^finance\s*company$/i, /^(financecompany|financecompanyname|financename|emicompany|emicompanyname)$/], par: [/^partner$/i, /^(partner|partnername|emipartner|emipartnername)$/],
    vd: [/^system\s*verif\w*\s*date$/i, /^(system)?(verification|verify|validation|validate)date$/], vt: [/^validation\s*time$/i, /^(system)?(validation|validate|verification|verify)time$/], age: [/^late\s*activation\s*age?ing$/i, /ag(e)?ing/], late: [/^late\s*activation$/i, /^(islate|lateactivation|lateflag|islateactivation)$/], pre: [/^pre\s*activation$/i, /^(ispre|preactivation|preflag|ispreactivation)$/] };
  var blankV = function (v) { v = String(v == null ? "" : v).trim(); return /^(|-+|—|null|undefined|n\/?a|none|0|0000-00-00.*|1970[-\/]0?1[-\/]0?1.*)$/i.test(v) ? "" : v; };
  var nk = function (k) { return String(k).toLowerCase().replace(/[^a-z0-9]/g, ""); }, dig = function (v) { return String(v == null ? "" : v).replace(/\D/g, ""); };
  function cellT(v) { return /^\d{12,13}$/.test(String(v)) && +v > 1.2e12 && +v < 2.2e12 ? fmtT(+v) : primV(v); }
  // rows of vWork's own answer + the rows on the screen → one record per row, by title (screen) and by field (answer)
  function eimRows(arr, D) {
    var ti = {}, out = [], seen = {}; if (D) Object.keys(EW).forEach(function (k) { ti[k] = D.heads.findIndex(function (h) { return EW[k][0].test(h); }); });
    var scr = D ? D.rows.map(function (r) { var o = { _: "s" }; Object.keys(EW).forEach(function (k) { o[k] = ti[k] >= 0 ? blankV(r[ti[k]]) : undefined; }); return o; }) : [];
    var km = {}, ks = {}; (arr || []).forEach(function (o) { Object.keys(o || {}).forEach(function (k) { ks[k] = 1; }); }); ks = Object.keys(ks);
    if (arr && arr.length) {
      var kI = ks.filter(function (k) { return EW.imei[1].test(nk(k)); })[0] || ks.filter(function (k) { return /imei/i.test(k) && !/2|list|s$/i.test(k); })[0];
      Object.keys(EW).forEach(function (k) {
        if (k === "imei") { km[k] = kI; return; }
        var votes = {}; scr.forEach(function (s) { if (!s[k] || !kI) return; arr.forEach(function (o) { if (dig(o[kI]) !== dig(s.imei)) return; ks.forEach(function (q) { var v = blankV(cellT(o[q])); if (v && (v === s[k] || (k === "act" || /^(upd|upt|vd|vt)$/.test(k)) && dig(v).length >= 6 && dig(s[k]).length >= 6 && (dig(v).indexOf(dig(s[k])) === 0 || dig(s[k]).indexOf(dig(v)) === 0))) votes[q] = (votes[q] || 0) + 1; }); }); });
        var best = Object.keys(votes).sort(function (a, b) { return votes[b] - votes[a] || (EW[k][1].test(nk(b)) - EW[k][1].test(nk(a))) || a.length - b.length; })[0];
        var byName = ks.filter(function (q) { return EW[k][1].test(nk(q)); })[0];
        km[k] = best && byName && votes[byName] === votes[best] ? byName : best || byName || null;
      });
      // same IMEI on several rows: the screen and the answer are in the same order
      arr.forEach(function (o, i) {
        var r = { _: "a" }; Object.keys(EW).forEach(function (k) { r[k] = km[k] ? blankV(cellT(o[km[k]])) : undefined; });
        var s = scr[i] && dig(scr[i].imei) === dig(r.imei) ? scr[i] : scr.filter(function (q) { return dig(q.imei) === dig(r.imei); })[0];
        if (s) Object.keys(EW).forEach(function (k) { if (s[k] !== undefined && (s[k] || !r[k])) r[k] = s[k]; });   // what the person would see wins
        seen[dig(r.imei)] = 1; out.push(r);
      });
    }
    scr.forEach(function (s) { if (!seen[dig(s.imei)]) out.push(s); });
    out.km = km; return out;
  }
  function eimTake(E, L) {   // records → the result of each IMEI asked for
    var by = {}; L.forEach(function (r) { [dig(r.imei), dig(r.imei2)].forEach(function (i, j) { if (i.length === 15 && (j === 0 || !by[i])) (by[i] = by[i] || []).push(r); }); });
    var when = function (r) { return [r.vd, r.vt].filter(Boolean).join(" "); }, sortK = function (r) { return ymdAny(r.vd || r.vt) + " " + ((String(r.vt || r.vd || "").match(/\d{1,2}:\d{2}(:\d{2})?/) || [""])[0]); };
    E.chunkNow.forEach(function (im) {
      var R = by[im]; if (!R) { E.res[im] = { found: false }; return; }
      R = R.slice().sort(function (a, b) { return sortK(b) < sortK(a) ? -1 : 1; }); var r = R[0], a = R.filter(function (x) { return x.act; })[0], sure = "", act = a ? a.act : "", ages = R.map(function (x) { return x.age || ""; }).join(" ");
      if (act) sure = "date";
      else if (R.some(function (x) { return /\d\s*days?|day\(/i.test(x.age || "") || (/activated/i.test(x.stat || "") && !/not|in-?\s*activ/i.test(x.stat || "")); })) { act = "Activated (date not shown in vWork)"; sure = "status"; }
      else if (R.every(function (x) { return x.act === ""; })) sure = /not\s*activ|waiting/i.test(ages) ? "blank + " + (r.age || "Not activated") : "blank date";
      else if (/not\s*activ|waiting/i.test(ages)) sure = r.age;
      else { E.res[im] = { found: true, unclear: true, model: r.model || "" }; return; }   // no Activation Date column in the answer: never call that "not activated"
      var dt = function (d, t) { d = d || ""; t = t || ""; return !t ? d : !d ? t : /\d{4}/.test(t) ? t : d + " " + t; };
      E.res[im] = { found: true, act: act, sure: sure, n: R.length, model: r.model || "", ser: r.ser || "", fin: r.fin || "", par: r.par || "", vAt: dt(r.vd, r.vt) || when(r), upAt: dt(r.upd, r.upt), stat: r.stat || "", age: r.age || "", late: r.late || "", pre: r.pre || "", co: r.co || "", store: r.store || "", stc: r.stc || "" };
    });
  }
  function eimToast() {   // vWork's short messages (Unbind successfully · No data selected! …) — kept, they vanish after 3 seconds
    var T = W.__biEimToast = W.__biEimToast || [];
    [].filter.call(qa(".ant-message-notice,.ant-message-custom-content,.ant-notification-notice,.el-message,.el-notification,.vxe-message--wrapper .vxe-modal--box,.arco-message,.arco-notification,[class*=message-notice],[class*=toast]"), vis).forEach(function (e) { var s = txt(e).slice(0, 200); if (s && !T.some(function (x) { return x.s === s && Date.now() - x.at < 6000; })) T.push({ s: s, at: Date.now() }); });
    return T;
  }
  function serHeads() { return !!(head(/^handling\s*business$/i) && head(/^company\s*name$/i)); }
  function unbindBtn() { return leaf(/^unbind$/i, 20).filter(function (e) { return !e.closest("table,.vxe-table,.ant-table,.ant-modal,.el-dialog,[role=dialog]"); })[0] || null; }
  function serTable() { return [].filter.call(qa(".vxe-table,.ant-table,.el-table,.arco-table"), function (x) { return vis(x) && /handling\s*business/i.test(txt(x.querySelector("thead,.vxe-table--header-wrapper") || x).slice(0, 3000)); })[0] || null; }
  function serBox() {
    var L = [].filter.call(qa("input,textarea"), function (i) { return vis(i) && !i.readOnly && !i.disabled && !i.closest("table,.vxe-table,.ant-table,thead"); });
    return L.filter(function (i) { return /batch/i.test(i.placeholder || ""); })[0] || L.filter(function (i) { return /imei/i.test(i.placeholder || ""); })[0] || null;
  }
  function qBtn(near) { var L = [].filter.call(qa("button"), function (b) { return vis(b) && /^(query|search|查询)$/i.test(txt(b)); }); if (near && L.length > 1) { var r = near.getBoundingClientRect(); L.sort(function (a, b) { var A = a.getBoundingClientRect(), B = b.getBoundingClientRect(); return Math.abs(A.top - r.top) + Math.abs(A.left - r.left) - Math.abs(B.top - r.top) - Math.abs(B.left - r.left); }); } return L[0] || null; }
  function cbOf(tr) {   // the tick box of a row (or of the heading row), also when it sits in a fixed column drawn separately
    var c = [].filter.call(tr.querySelectorAll(".vxe-cell--checkbox,.ant-checkbox-input,.ant-checkbox,.el-checkbox,.arco-checkbox,input[type=checkbox]"), vis)[0]; if (c) return c;
    var id = tr.getAttribute && tr.getAttribute("rowid"), t = tr.closest(".vxe-table,.ant-table,.el-table,.arco-table"); if (!t) return tr.querySelector("input[type=checkbox]");
    if (id) { var o = [].filter.call(t.querySelectorAll('tr[rowid="' + id + '"]'), function (x) { return x !== tr; }); for (var i = 0; i < o.length; i++) { c = [].filter.call(o[i].querySelectorAll(".vxe-cell--checkbox,input[type=checkbox],.ant-checkbox"), vis)[0]; if (c) return c; } }
    return tr.querySelector(".vxe-cell--checkbox,input[type=checkbox]");
  }
  function ticked1(tr) { var c = cbOf(tr), i = c && (c.tagName === "INPUT" ? c : c.querySelector("input[type=checkbox]")); if (i && i.checked) return true; var h = String(tr.className) + " " + (c ? c.className + " " + ((c.closest("td,th") || {}).className || "") : ""); return /is--checked|checkbox-checked|row--checked|row-selected|is-checked/.test(h) || !!(c && c.querySelector(".is--checked,[class*=checkbox-checked]")); }
  function serRead() {
    var t = serTable(); if (!t) return null; var D = flatRead(t), ix = function (re) { return D.heads.findIndex(function (h) { return re.test(h); }); };
    var iI = ix(/^imei$/i), iH = ix(/^handling\s*business$/i), iC = ix(/^company\s*name$/i), iO = ix(/^operation\s*time$/i), iA = ix(/^state\s*agent$/i); if (iI < 0 || iH < 0 || iC < 0) return null;
    return { t: t, rows: D.rows.map(function (r, n) { return { im: dig(r[iI]), hb: blankV(r[iH]), co: blankV(r[iC]), op: iO >= 0 ? blankV(r[iO]) : "", ag: iA >= 0 ? blankV(r[iA]) : "", tr: D.trs[n] }; }).filter(function (r) { return r.im.length === 15; }) };
  }
  function dlg() { return [].filter.call(qa(".ant-modal-confirm,.ant-modal,.ant-popover,.ant-popconfirm,.el-message-box,.el-dialog,.vxe-modal--box,.arco-modal,[role=dialog],[class*=confirm]"), function (e) { return vis(e) && /unbind/i.test(txt(e)) && [].some.call(e.querySelectorAll("button"), vis); }).sort(function (a, b) { return txt(a).length - txt(b).length; })[0] || null; }
  function netOf(E) {   // vWork's answer to the last Query (its request carries one of the IMEIs typed)
    var Q = (W.__biEimNet || []).filter(function (q) { return q.at >= E.qAt; });
    var has = function (q) { var s = String(q.rq.body || "") + " " + String(q.rq.url || ""); try { s += " " + decodeURIComponent(String(q.rq.url || "")); } catch (e) { } return E.chunkNow.some(function (i) { return s.indexOf(i) >= 0; }); };
    Q = Q.filter(has); return Q[Q.length - 1] || null;
  }
  function eimLoad() { try { return JSON.parse(sessionStorage.getItem("__bieim") || "null"); } catch (e) { return null; } }
  function eimSave(E) { try { sessionStorage.setItem("__bieim", JSON.stringify(E)); } catch (e) { } }
  if (W.__biEimTm) { clearInterval(W.__biEimTm); W.__biEimTm = 0; }
  function eimRun(job) {
    try {
      hookNet();
      var D0 = W.__biEimDone; if (D0 && D0.id === job.id) return out(D0);
      var E = W.__biEimE; if (!E || E.id !== job.id) { E = eimLoad(); if (!E || E.id !== job.id) E = { id: job.id, op: job.op, imeis: (job.imeis || []).map(dig).filter(function (x, i, a) { return x.length === 15 && a.indexOf(x) === i; }).slice(0, 3000), size: Math.max(5, Math.min(200, +job.chunk || 50)), rec: job.op === "unb" && job.recheck ? 1 : 0, ph: job.op === "unb" && !job.recheck ? "unb" : "chk", st: "open", i: 0, res: {}, unb: {}, nav: {}, t0: Date.now(), born: Date.now() }; W.__biEimE = E; W.__biEimToast = []; W.__biEvdSub = null; eimSave(E); }
      if (E.fin) { W.__biEimDone = E.fin; return out(E.fin); }
      if (job.stop) E.stop = 1;
      if (!E.imeis.length) return out(eimFin(E, "err", "No 15-digit IMEIs were given"));
      var lg = loginPage(job); if (lg) { E.t0 = Date.now(); E.login = 1; return out(lg); }
      E.login = 0; E.job = { fill: undefined };
      eimStep(); if (!W.__biEimTm) W.__biEimTm = setInterval(eimStep, 400);
      return out(W.__biEimDone && W.__biEimDone.id === E.id ? W.__biEimDone : E.last || { s: "run", pct: 3, msg: "Opening vWork…" });
    } catch (e) { return out({ s: "run", msg: "…" + String(e && e.message || e).slice(0, 90) }); }
  }
  function eimFin(E, s, msg) { if (W.__biEimTm) { clearInterval(W.__biEimTm); W.__biEimTm = 0; } E.fin = { s: s, mode: "evd", op: E.op, id: E.id, msg: msg, res: E.res, unb: E.unb, n: E.imeis.length, dbg: E.dbg || [] }; W.__biEimDone = E.fin; eimSave(E); return E.fin; }
  function eimStep() {
    var E = W.__biEimE; if (!E || E.fin || E.login || W.__biEimIn) return; W.__biEimIn = 1;
    try { eimToast(); eimDo(E); } catch (e) { E.dbg = (E.dbg || []).concat(E.ph + "/" + E.st + ": " + String(e && e.message || e).slice(0, 120)).slice(-8); E.last = { s: "run", pct: E.pct || 5, msg: "Working…" }; if (Date.now() - E.t0 > 90000) eimFin(E, "err", "vWork didn't react (" + E.ph + " · " + E.st + ")"); }
    W.__biEimIn = 0;
  }
  function eimDo(E) {
    var now = Date.now(), el = now - E.t0, tot = E.imeis.length, chk = E.ph === "chk";
    var go = function (st) { E.st = st; E.t0 = Date.now(); E.k = 0; eimSave(E); }, say = function (m, part) { var base = E.rec ? (chk ? 5 : 45) : 5, span = E.rec ? (chk ? 40 : 50) : 90; E.pct = Math.min(97, Math.round(base + span * Math.min(1, (E.i + (part || 0)) / Math.max(1, (E.list || E.imeis).length)))); E.last = { s: "run", pct: E.pct, msg: m }; };
    if (now - E.born > 25 * 60000) return eimFin(E, "err", "vWork took too long");
    if (E.stop && !/^(confirm|after|again|wait2|verify)$/.test(E.st)) return eimFin(E, "stopped", "Stopped");
    if (E.deleg) {   // the report sits in a window from another vivo site: the same reader works inside that window
      var fr = foreignFrame(), sub = W.__biEvdSub;
      if (fr) { try { fr.contentWindow.postMessage({ biEvdCmd: "tick", job: { id: E.id + (chk ? "f" : "g"), mode: "evd", op: E.ph, imeis: E.list || E.imeis, chunk: E.size, stop: E.stop ? true : undefined } }, "*"); } catch (x) { } }
      if (sub && sub.s === "login") { E.last = sub; E.t0 = now; return; }
      if (sub && /^(done|err|stopped)$/.test(sub.s)) { E.deleg = 0; W.__biEvdSub = null; if (sub.s !== "done") return eimFin(E, sub.s, sub.msg); if (chk) Object.keys(sub.res || {}).forEach(function (k) { E.res[k] = sub.res[k]; }); else E.unb = sub.unb || {}; return eimNext(E, go); }
      if (!sub && el > 30000) return eimFin(E, "err", fr ? "The report window didn't answer — close vWork and try again" : "The report window closed");
      E.last = sub ? { s: "run", pct: sub.pct, msg: sub.msg } : { s: "run", pct: 8, msg: "Starting inside the report window…" }; return;
    }
    if (E.st === "open") {
      if (chk ? formOn() : serHeads() && unbindBtn() && serBox()) { E.list = E.list || E.imeis; E.i = 0; go(chk ? "clear" : "imei"); return say(chk ? "EMI validation detail open" : "Installment serial number list open"); }
      var N = E.nav, item = chk ? /^emi\s*validation\s*det(ail)?s?\.*…?$/i : /^installment\s*serial\s*num/i, grp = chk ? /^affordability\s*mgmt$/i : /^emi\s*configuration$/i, lab = chk ? "EMI validation detail" : "Installment serial number";
      var ff = foreignFrame(), act = new RegExp(chk ? "emi\\s*validation\\s*detail" : "installment\\s*serial", "i").test(qa("[class*=active],[class*=selected],[aria-selected=true],[aria-current]").map(txt).join(" "));
      if (ff && el > (chk ? 3000 : 9000) && N.lk && (act || el > 9000)) { E.deleg = 1; W.__biEvdSub = null; E.t0 = now; eimSave(E); return say("Working inside the report window…"); }
      var clr = function (e) { return !e.closest("table,.arco-table,.el-table,.ant-table,.vxe-table"); }, lk = leaf(item, 60).filter(clr)[0];
      if (lk) { if (!N.lk || now - N.lk > 9000) { clickEv(lk.closest("a,li,[role=menuitem],[class*=menu-item],[class*=item]") || lk); N.lk = now; } return say("Opening " + lab + "…"); }
      var am = leaf(grp, 40).filter(clr)[0];
      if (am) { if (!N.am || now - N.am > 5000) { clickEv(am.closest("[class*=submenu-title],[class*=sub-menu-title],[role=menuitem],li,a") || am); N.am = now; } return say("Opening " + txt(am) + "…"); }
      var app = leaf(/^emi\s*mgmt$/i)[0]; if (app && (!N.app || now - N.app > 8000)) { clickEv(app); N.app = now; return say("Opening EMI Mgmt…"); }
      var sr = [].filter.call(qa("input"), function (i) { return vis(i) && /search for an app/i.test(i.placeholder || ""); })[0]; if (sr && !app && el > 5000 && !N.sr) { setInput(sr, "EMI Mgmt"); N.sr = 1; }
      if (el > 100000) return eimFin(E, "err", "Couldn't open EMI Mgmt → " + (chk ? "Affordability Mgmt → EMI validation detail" : "EMI configuration → Installment serial number") + " (does this vWork login have it?)");
      return say("Looking for EMI Mgmt in vWork…");
    }
    var L = E.list, part = L.slice(E.i, E.i + E.size), lab2 = "IMEI " + (E.i + 1) + "–" + Math.min(L.length, E.i + E.size) + " of " + L.length;
    if (!part.length) return eimNext(E, go);
    E.chunkNow = part;
    if (E.st === "clear") {   // Validation Period must be empty, else vWork only searches the date it filled in by itself
      if (now - (E.cAt || 0) < 700) return; E.cAt = now; E.k = (E.k || 0) + 1; var c = clearPeriod(E.k);
      if (c === "wait") return say("Emptying Validation Period (all dates)…");
      E.dates = c === "ok" ? 0 : 1; go("imei"); return say(c === "ok" ? "Validation Period is empty — all dates" : "Validation Period will be taken out of the request");
    }
    if (E.st === "imei") {
      var bx = chk ? [].filter.call(qa("input,textarea"), function (i) { return vis(i) && /imei/i.test(i.placeholder || "") && !i.closest("table"); })[0] || boxFor(/^input\s*imei$/i, "input,textarea") : serBox();
      if (bx && !/^(INPUT|TEXTAREA)$/.test(bx.tagName)) bx = bx.querySelector("input,textarea");
      if (!bx) { if (el > 15000) return eimFin(E, "err", "No IMEI box on vWork's " + (chk ? "EMI validation detail" : "Installment serial number") + " page"); return say("Looking for the IMEI box…"); }
      var v = part.join(","); if (dig(bx.value) !== dig(v)) { clickEv(bx); setInput(bx, v); if (E.k++ < 6) return say("Pasting " + part.length + " IMEIs…"); }
      if (dig(bx.value) !== dig(v)) { if (E.size > 5) { E.size = Math.max(5, Math.floor(dig(bx.value).length / 15) || Math.floor(E.size / 2)); E.k = 0; return say("vWork's box takes fewer IMEIs — " + E.size + " at a time"); } return eimFin(E, "err", "vWork's IMEI box didn't take the IMEIs"); }
      if (chk && !E.dates) { var P2 = periodBox(); if (P2 && P2.ins.some(function (i) { return String(i.value || "").trim(); }) && (E.reclr = (E.reclr || 0) + 1) < 4) { go("clear"); return say("Emptying Validation Period again…"); } }
      go("query"); return say(lab2 + " · pasted");
    }
    if (E.st === "query" || E.st === "again") {
      var qb = qBtn(chk ? null : serBox()); if (!qb) { if (el > 12000) return eimFin(E, "err", "No Query button on the vWork page"); return say("Looking for Query…"); }
      E.qAt = Date.now(); W.__biEimToast = (W.__biEimToast || []).filter(function (x) { return now - x.at < 8000; }); clickEv(qb); go(E.st === "again" ? "wait2" : "wait"); return say(lab2 + " · Query…");
    }
    if (E.st === "wait" || E.st === "wait2") {
      var ans = netOf(E), lim = (W.__biEimToast || []).filter(function (x) { return x.at >= E.qAt - 500 && /(max|most|exceed|up\s*to|more\s*than|limit)/i.test(x.s) && /\d/.test(x.s); })[0];
      if (lim) { var mx = +(lim.s.match(/\d+/) || [0])[0]; if (mx > 0 && mx < E.size) { E.size = mx; go("imei"); return say("vWork takes " + mx + " IMEIs at a time"); } }
      if (ans ? now - ans.at < 700 || busy2() : el < 3500 || busy2()) { if (el > 60000) return eimFin(E, "err", "vWork didn't answer the Query"); return say(lab2 + " · vWork is searching…", 0.3 * part.length); }
      go(E.st === "wait2" ? "verify" : "read"); return;
    }
    if (chk) {
      if (E.st === "read") {
        var A = W.__biEimA; if (!A || A.id !== E.id + "|" + E.i + "|" + E.qAt) {
          var a0 = netOf(E), j = null; try { j = a0 && a0.t ? JSON.parse(a0.t) : null; } catch (x) { }
          A = W.__biEimA = { id: E.id + "|" + E.i + "|" + E.qAt, arr: j ? findArr(j) || [] : null, ok: !E.dates }; var tn = j ? totalIn(j) : -1, D1 = null; try { var t1 = tableEl(); D1 = t1 ? flatRead(t1) : null; } catch (x) { } A.D = D1;
          var rqN = a0 && E.dates ? noDates(a0.rq) : null;
          if (a0 && (E.dates || tn > A.arr.length)) {   // more rows than one page (or the date box kept its dates): the same request, whole and without dates
            A.wait = 1; var use = rqN || a0.rq, wide = E.dates && rqN === a0.rq ? fixDates(a0.rq, "2020-01-01", new Date(now + 19800000).toISOString().slice(0, 10)) : null;
            callList(wide || use, 1, 2000).then(function (r) { if (r.arr.length || E.dates) A.arr = r.arr; A.ok = 1; A.wait = 0; }, function (e) { A.wait = 0; A.err = String(e); });
          }
        }
        if (A.wait) { if (el > 45000) A.wait = 0; else return say(lab2 + " · reading every row…", 0.6 * part.length); }
        if (!A.ok) return eimFin(E, "err", "vWork's Validation Period couldn't be emptied, so older validations would be missed — nothing was marked. Empty it once by hand in vWork and try again.");
        if (!A.arr && !A.D) { if (el > 20000) return eimFin(E, "err", "No result table on EMI validation detail"); return say("Waiting for the result…"); }
        eimTake(E, eimRows(A.arr || [], A.D)); var got = part.filter(function (i) { return E.res[i] && E.res[i].found; }).length;
        E.i += part.length; go("imei"); return say(got + " of " + part.length + " found · " + E.i + " of " + L.length + " checked");
      }
      return go("imei");
    }
    // ---------- unbind ----------
    var S = serRead();
    if (E.st === "read") {
      if (!S) { if (el > 15000) return eimFin(E, "err", "No list on the Installment serial number page"); return say("Waiting for the list…"); }
      if (!S.rows.length && el < 4000) return say("Waiting for the list…");
      if (S.rows.length >= 5 && part.length > S.rows.length) {   // vWork shows fewer rows than asked (its page size): take that many IMEIs at a time
        var an = netOf(E), tt = -1; try { tt = an ? totalIn(JSON.parse(an.t)) : totalNum(); } catch (x) { } if (tt > S.rows.length) { E.size = S.rows.length; go("imei"); return say("vWork shows " + S.rows.length + " rows a page — " + S.rows.length + " IMEIs at a time"); }
      }
      E.want = []; E.tries = E.tries || {}; var byI = {}; S.rows.forEach(function (r) { byI[r.im] = r; });
      part.forEach(function (im) { var r = byI[im]; if (!r) { if (!E.unb[im]) E.unb[im] = { ok: false, why: "Not in vWork's installment serial number list" }; return; } if (!r.hb && !r.co) { if (!E.unb[im] || !E.unb[im].from) E.unb[im] = { ok: true, was: 1, why: "Already free in vWork (no company, no handling business)" }; return; } if ((E.tries[im] || 0) >= 2) return; E.want.push(im); E.unb[im] = { ok: false, from: [r.hb, r.co].filter(Boolean).join(" · "), why: "" }; });
      if (!E.want.length) { E.i += part.length; go("imei"); return say(E.i + " of " + L.length + " done"); }
      go("tick"); return say(E.want.length + " IMEIs to unblock found");
    }
    if (E.st === "tick") {
      if (!S) return say("Waiting for the list…"); var W3 = {}; E.want.forEach(function (i) { W3[i] = 1; });
      var bad = S.rows.filter(function (r) { return ticked1(r.tr) !== !!W3[r.im]; });
      if (!bad.length) { go("unbind"); return say(E.want.length + " rows ticked"); }
      if (now - (E.cAt || 0) < 500) return; E.cAt = now; E.k = (E.k || 0) + 1;
      if (E.k > 8) { E.want.forEach(function (i) { E.unb[i].why = "Couldn't tick the row in vWork"; }); E.i += part.length; go("imei"); return say("Couldn't tick the rows — skipped"); }
      if (E.k === 1 && S.rows.every(function (r) { return W3[r.im]; }) && !S.rows.some(function (r) { return ticked1(r.tr); })) {   // every row on the screen is asked for: the box in the heading, like a person does
        var hc = [].filter.call(S.t.querySelectorAll("thead .vxe-cell--checkbox,thead .ant-checkbox-input,thead .ant-checkbox,thead .el-checkbox,thead input[type=checkbox],.vxe-table--header-wrapper .vxe-cell--checkbox"), vis)[0]; if (hc) { clickEv(hc); return say("Ticking " + E.want.length + " rows…"); }
      }
      bad.forEach(function (r) { var c = cbOf(r.tr); if (c) clickEv(c); }); return say("Ticking " + E.want.length + " rows…");
    }
    if (E.st === "unbind") { var ub = unbindBtn(); if (!ub) { if (el > 8000) return eimFin(E, "err", "No Unbind button (does this vWork login have the right to unbind?)"); return say("Looking for Unbind…"); } E.uAt = now; clickEv(ub.closest("button,a,[role=button],li") || ub); go("confirm"); return say("Unbind pressed…", 0.6 * part.length); }
    if (E.st === "confirm") {
      var d = dlg();
      if (!d) { var ns = (W.__biEimToast || []).filter(function (x) { return x.at >= E.uAt - 200 && /no\s*data\s*selected|select/i.test(x.s); })[0]; if (ns || el > 6000) { if ((E.re = (E.re || 0) + 1) > 3) { E.want.forEach(function (i) { E.unb[i].why = ns ? ns.s : "vWork didn't ask for the confirmation"; }); E.re = 0; E.i += part.length; go("imei"); return; } go("tick"); } return say("Waiting for vWork's question…", 0.6 * part.length); }
      var dt = txt(d), cn = (dt.match(/(\d[\d,]*)\s*(?:data|item|record|row|piece|条)/i) || dt.match(/selected\D{0,12}(\d[\d,]*)/i) || [])[1], bt = [].filter.call(d.querySelectorAll("button"), vis), yes = bt.filter(function (b) { return /^(confirm|ok|yes|sure|确定|确认)$/i.test(txt(b)); })[0], no = bt.filter(function (b) { return /^(cancel|no|取消)$/i.test(txt(b)); })[0];
      if (cn != null && +cn.replace(/,/g, "") !== E.want.length) { if (no) clickEv(no); return eimFin(E, "err", "Stopped before unblocking: vWork wanted to unbind " + cn + " rows but " + E.want.length + " were asked for. Nothing was changed for these IMEIs."); }
      if (!yes) { if (el > 6000) return eimFin(E, "err", "No Confirm button in vWork's question"); return; }
      E.want.forEach(function (i) { E.tries[i] = (E.tries[i] || 0) + 1; }); E.uAt = now; clickEv(yes); go("after"); return say("Confirmed — vWork is unbinding " + E.want.length + "…", 0.7 * part.length);
    }
    if (E.st === "after") {
      var tn2 = (W.__biEimToast || []).filter(function (x) { return x.at >= E.uAt - 200; }), good = tn2.filter(function (x) { return /success|成功/i.test(x.s) && !/fail|unsuccess/i.test(x.s); })[0], badT = tn2.filter(function (x) { return /fail|error|cannot|can't|unable|not\s*allow|denied|permission|失败/i.test(x.s); })[0];
      if (good || badT || (el > 9000 && !busy2() && !dlg())) { E.toast = badT && !good ? badT.s : good ? good.s : ""; go("again"); return say((good ? good.s : badT ? badT.s : "Checking the result") + "…", 0.8 * part.length); }
      if (el > 45000) { E.toast = "vWork gave no answer to Unbind"; go("again"); } return say("vWork is unbinding…", 0.75 * part.length);
    }
    if (E.st === "verify") {   // the proof: Company name and Handling business are empty now
      if (!S || !S.rows.length) { if (el < 5000) return say("Checking the list…", 0.9 * part.length); }
      var by2 = {}; ((S && S.rows) || []).forEach(function (r) { by2[r.im] = r; });
      var still = E.want.filter(function (im) { var r = by2[im]; return r && (r.hb || r.co); });
      if (still.length && el < 4000) return say("Checking that company and business are empty…", 0.9 * part.length);
      E.want.forEach(function (im) { var r = by2[im], u = E.unb[im]; u.ok = r ? !r.hb && !r.co : /success/i.test(E.toast || ""); u.why = u.ok ? (E.toast || "Unbound") + " · company & handling business are empty now" : (E.toast && !/success/i.test(E.toast) ? E.toast + " · " : "") + "still " + [r && r.hb, r && r.co].filter(Boolean).join(" · "); });
      E.toast = ""; E.re = 0; go("read"); return say(E.want.length - still.length + " unblocked" + (still.length ? " · " + still.length + " still blocked" : ""), 0.95 * part.length);
    }
    go("imei");
  }
  function eimNext(E, go) {   // a phase is finished: the unblock after its re-check, else the answer
    if (E.ph === "chk" && E.op === "unb") {
      E.list = E.imeis.filter(function (i) { var r = E.res[i]; if (r && r.found && !r.act && !r.unclear) return true; E.unb[i] = { ok: false, skip: 1, why: !r || !r.found ? "Not found in EMI validation detail on the re-check — left as it is" : r.unclear ? "Activation could not be read on the re-check — left as it is" : "Activated on " + r.act + " — left blocked" }; return false; });
      if (!E.list.length) return eimFin(E, "done", "None of the IMEIs is still not activated — nothing was unblocked");
      E.ph = "unb"; E.nav = {}; E.i = 0; E.dates = 0; return go("open");
    }
    var v = Object.keys(E.res).map(function (k) { return E.res[k]; }), u = Object.keys(E.unb).map(function (k) { return E.unb[k]; });
    if (E.op === "chk") return eimFin(E, "done", v.length + " checked · " + v.filter(function (x) { return x.found && !x.act && !x.unclear; }).length + " not activated · " + v.filter(function (x) { return x.act; }).length + " activated · " + v.filter(function (x) { return !x.found; }).length + " not found");
    return eimFin(E, "done", u.filter(function (x) { return x.ok; }).length + " unblocked · " + u.filter(function (x) { return !x.ok && !x.skip; }).length + " failed" + (u.some(function (x) { return x.skip; }) ? " · " + u.filter(function (x) { return x.skip; }).length + " left (activated / not found)" : ""));
  }
  W.__biEvdRun = function (job) {
    if (job && job.op) return eimRun(job);
    try {
      CAP = bigOn(job) ? 60000000 : 4500000; ROWMAX = bigOn(job) ? Math.min(1000000, Math.max(50000, +job.max || 1000000)) : 1e9; FULLMAX = bigOn(job) ? 50000 : 1e9;
      var M = W.__biEvdDone; if (M && (!job || !job.mode || job.id === M.id)) return outDone(M, job);
      var S = load();
      hookNet();
      if (job && job.mode === "evd" && (!S || S.id !== job.id)) { S = { id: job.id, f: job.f || {}, max: Math.max(1, Math.min(2000, job.max || 400)), st: "open", tick: 0, t0: 0, fi: 0, pages: 0 }; save(S); W.__biEvdData = null; W.__biEvdFast = null; W.__biEvdReq = null; }
      if (!S) return out({ s: "err", msg: "No job" });
      if (S.done) return outDone(S.done, job);
      var X = W.__biEvdData || (W.__biEvdData = { heads: [], rows: [], seen: {}, size: 0, trunc: false });
      var fin = function (s, msg) { var F0 = W.__biEvdFast || {}; S.done = { s: s, mode: "evd", id: S.id, msg: msg, heads: X.heads, rows: X.rows.map(function (r) { return r.map(cut); }), total: S.total || X.rows.length, trunc: X.trunc, sum: X.sum || null, f: S.f, cf: S.cf || [], diag: { dbg: S.dbg || [], lf: S.lf || [], fast: !!(F0.done && !F0.err), err: F0.err || (F0.on ? "" : "no list request seen"), keys: (F0.keys || []).slice(0, 90), dateFix: !!F0.dateFix, rv: 1 } }; W.__biEvdDone = S.done; try { sessionStorage.setItem(KEY, JSON.stringify({ id: S.id, done: { s: s, mode: "evd", id: S.id, msg: msg + " (open the tool again to see them)", heads: [], rows: [] } })); } catch (e) { } return outDone(S.done, job); };
      if (job && job.stop) { var FS0 = W.__biEvdFast; if (FS0) FS0.stop = 1; return fin("stopped", "Stopped — " + X.rows.length + " rows read"); }
      var lg = loginPage(job); if (lg) return out(lg);
      S.tick++; save(S);
      var since = function () { return S.tick - S.t0; }, step = function (st) { S.st = st; S.t0 = S.tick; S.tries = 0; delete S.vi; delete S.typed; delete S.ow; save(S); };
      if (S.tick > 1200) return fin(X.rows.length ? "done" : "err", X.rows.length ? "Read " + X.rows.length + " rows (time limit)" : "vWork took too long");
      var f = S.f;
      if (S.deleg) {   // the report runs inside the other vivo window: pass the job on, relay its answer
        var fr = foreignFrame(), sub = W.__biEvdSub;
        if (fr) try { fr.contentWindow.postMessage({ biEvdCmd: "tick", job: job && job.stop ? Object.assign({}, S.subJob, { stop: true }) : S.subJob }, "*"); } catch (x) { }
        if (sub && /^(done|err|stopped)$/.test(sub.s)) { var M2 = Object.assign({}, sub, { id: S.id, mode: "evd" }); W.__biEvdDone = M2; S.done = { s: sub.s, mode: "evd", id: S.id, msg: sub.msg, rows: [], heads: [] }; save(S); return outDone(M2, job); }
        if (sub && sub.s === "login") return out(sub);
        if (!sub && since() > 20) return fin("err", fr ? "The report window didn't answer — update the BI app to 11.3 (computer: BI helper 2.8.6)" : "The report window closed");
        return out(sub ? { s: "run", pct: sub.pct, msg: sub.msg } : { s: "run", pct: 10, msg: "Starting inside the report window…" });
      }
      if (S.st === "open") {   // Workbench → EMI Mgmt → Affordability Mgmt → EMI validation detail
        if (formOn()) { step("filters"); return out({ s: "run", pct: 10, msg: "EMI validation detail open" }); }
        var ff = W === W.top || true ? foreignFrame() : null;
        if (ff && (S.tapLk || /emi\s*validation\s*detail/i.test(qa("[class*=active],[class*=selected],[aria-selected=true],[aria-current]").map(txt).join(" "))) && since() > 3) {
          S.deleg = 1; S.subJob = { id: S.id + "f", mode: "evd", f: S.f, max: (job && +job.max) || 1000000, big: !!(job && job.big) }; S.t0 = S.tick; W.__biEvdSub = null; save(S);   // max = the full row limit (not the screen-page count) — else the report window stopped at 50,000
          return out({ s: "run", pct: 10, msg: "Working inside the report window…" });
        }
        var lk = leaf(/^emi\s*validation\s*det(ail)?s?\.*…?$/i).filter(function (e) { return !e.closest("table,.arco-table,.el-table,.ant-table,.vxe-table"); })[0];
        if (lk) { if (!S.tapLk || since() - S.tapLk > 10) { tap(lk.closest("a,li,[role=menuitem],[class*=menu-item],[class*=item]") || lk); S.tapLk = since() || 1; save(S); } return out({ s: "run", pct: 8, msg: "Opening EMI validation detail… (waiting for its filters)" }); }
        var am = leaf(/^affordability\s*mgmt$/i)[0];
        if (am) { if (!S.tapAm || since() - S.tapAm > 6) { tap(am.closest("[class*=submenu-title],[class*=sub-menu-title],[role=menuitem],li,a") || am); S.tapAm = since() || 1; save(S); } return out({ s: "run", pct: 6, msg: "Opening Affordability Mgmt…" }); }
        var rt = ""; try { rt = localStorage.getItem("biEvdRoute") || ""; } catch (x) { }
        if (rt && !S.routed && since() > 2 && rt.split("#")[0].split("?")[0].indexOf(location.host) >= 0 && rt !== location.href) { S.routed = 1; save(S); location.href = rt; return out({ s: "run", pct: 6, msg: "Opening EMI validation detail…" }); }
        var app = leaf(/^emi\s*mgmt$/i)[0]; if (app && (!S.tapApp || since() - S.tapApp > 8)) { tap(app); S.tapApp = since() || 1; save(S); return out({ s: "run", pct: 5, msg: "Opening EMI Mgmt…" }); }
        var srch = [].filter.call(qa("input"), function (i) { return vis(i) && /search for an app/i.test(i.placeholder || ""); })[0];
        if (srch && !app && !am && !lk && since() > 4 && !S.typedApp) { setInput(srch, "EMI Mgmt"); S.typedApp = 1; save(S); }
        if (since() > 70) return fin("err", "Couldn't open EMI Mgmt → Affordability Mgmt → EMI validation detail (does this vWork login have it?)");
        return out({ s: "run", pct: 4, msg: "Looking for EMI Mgmt in vWork…" });
      }
      if (!formOn() && S.st !== "read") { if (since() > 40) return fin("err", "The EMI validation detail page closed"); return out({ s: "run", pct: 10, msg: "Waiting for EMI validation detail…" }); }
      if (S.st === "filters") {   // each drop-down: open once → type the value in “Please enter” → tick it → next value → close
        if (S.fi >= FIELDS.length) { closeDrop(); step("imei"); return out({ s: "run", pct: 26, msg: "Filters set" }); }
        var FD = FIELDS[S.fi], W2 = wants(f, FD[0]);
        var nextF = function (miss) { closeDrop(); if (miss) { S.cf = (S.cf || []).concat(miss); try { var rr = boxFor(FIELDS[S.fi][1]), dd0 = rr && dropOpen(rr); S.dbg = (S.dbg || []).concat(FIELDS[S.fi][0] + ": box " + (rr ? rr.tagName + "." + String(rr.className).slice(0, 60) : "none") + " · list " + (dd0 ? String(dd0.className).slice(0, 60) + " (" + optEls(dd0).length + " options: " + optEls(dd0).slice(0, 4).map(txt).join(" | ").slice(0, 80) + ")" : "none")).slice(-8); } catch (x) { } } S.fi++; S.t0 = S.tick; delete S.vi; delete S.typed; delete S.ow; save(S); };
        if (!W2.length) { nextF(); return out({ s: "run", pct: 12 + S.fi * 2, msg: "…" }); }
        var root = boxFor(FD[1]);
        if (!root) { if (since() > 8) nextF(FD[0]); return out({ s: "run", pct: 12 + S.fi * 2, msg: "Looking for " + FD[0] + "…" }); }
        if (since() > 60) { nextF(FD[0]); return out({ s: "run", pct: 12 + S.fi * 2, msg: "Skipping " + FD[0] }); }
        S.vi = S.vi || 0;
        if (S.vi >= W2.length) { nextF(); return out({ s: "run", pct: 12 + S.fi * 2, msg: FD[0] + " set" }); }
        var want = W2[S.vi], wn = nrm(want);
        if (ticked(root).some(function (t) { return t === wn || t.indexOf(wn) >= 0; })) { S.vi++; delete S.typed; save(S); return out({ s: "run", pct: 12 + S.fi * 2, msg: FD[0] + ": " + want + " ✓" }); }
        var dd = dropOpen(root);
        if (!dd) { if (!S.ow || since() - S.ow > 3) { tap(selTarget(root)); S.ow = since() || 1; save(S); } return out({ s: "run", pct: 12 + S.fi * 2, msg: "Opening " + FD[0] + "…" }); }
        var si = searchIn(root, dd);
        if (si && S.typed !== want) { setInput(si, want); S.typed = want; S.tw = since(); save(S); return out({ s: "run", pct: 12 + S.fi * 2, msg: "Typing " + want + "…" }); }
        var hit = pickOpt(dd, wn);
        if (hit) { tap(hit.querySelector("input[type=checkbox],.ant-checkbox,.el-checkbox") || hit); S.vi++; delete S.typed; save(S); if (si) setTimeout(function () { try { setInput(si, ""); } catch (e) { } }, 300); return out({ s: "run", pct: 12 + S.fi * 2, msg: FD[0] + ": " + want }); }
        var sc = scrollBox(dd);
        if (sc && sc.scrollTop + sc.clientHeight < sc.scrollHeight - 2 && since() - (S.tw || 0) > 1) { sc.scrollTop += Math.max(120, sc.clientHeight * 0.8); sc.dispatchEvent(new Event("scroll", { bubbles: true })); return out({ s: "run", pct: 12 + S.fi * 2, msg: "Looking for " + want + "…" }); }
        if (since() - (S.tw || 0) > 4) { S.cf = (S.cf || []).concat(FD[0] + ": " + want); S.vi++; delete S.typed; save(S); }
        return out({ s: "run", pct: 12 + S.fi * 2, msg: "Looking for " + want + "…" });
      }
      if (S.st === "imei") {
        var ims = (f.imeis || []).filter(Boolean);
        if (!ims.length) { step("date"); return out({ s: "run", pct: 27, msg: "No IMEI filter" }); }
        var bx = [].filter.call(qa("input,textarea"), function (i) { return vis(i) && /imei/i.test(i.placeholder || ""); })[0] || boxFor(/^input\s*imei$/i, "input,textarea");
        if (bx && !/^(INPUT|TEXTAREA)$/.test(bx.tagName)) bx = bx.querySelector("input,textarea");
        if (!bx) { if (since() > 8) { S.cf = (S.cf || []).concat("IMEI"); step("date"); } return out({ s: "run", pct: 27, msg: "Looking for the IMEI box…" }); }
        tap(bx); setInput(bx, ims.join(",")); step("date"); return out({ s: "run", pct: 28, msg: "IMEI typed (" + ims.length + ")" });
      }
      if (S.st === "date") {   // Validation Period: type start ↵ end ↵ (the fast read also puts the dates on vWork's own request)
        if (!f.from && !f.to) {
          if (!(f.imeis || []).length) { step("query"); return out({ s: "run", pct: 30, msg: "Validation Period as vWork shows it" }); }
          var cp = clearPeriod(S.dt = (S.dt || 0) + 1); save(S);
          if (cp === "wait") return out({ s: "run", pct: 29, msg: "Emptying Validation Period (all dates)…" });
          S.nodate = cp !== "ok"; step("query"); return out({ s: "run", pct: 30, msg: cp === "ok" ? "Validation Period emptied — all dates" : "Validation Period couldn't be emptied on the screen — taken out of the request instead" });
        }
        var pk = boxFor(/^validation\s*period$/i, "input"), ins = pk ? [].filter.call((pk.closest(".ant-picker,.el-date-editor,.el-range-editor,[class*=picker],[class*=range]") || pk.parentNode || pk).querySelectorAll("input"), vis) : [];
        if (!ins.length && pk && pk.tagName === "INPUT") ins = [pk];
        var sep = ((ins[0] && ins[0].value || "").match(/\d{4}([\/.-])\d{1,2}/) || [0, "/"])[1], fm = function (d) { return String(d).slice(0, 10).replace(/-/g, sep); };
        if (!ins.length) { if (since() > 6) { S.cf = (S.cf || []).concat("Validation Period (set on vWork's request instead)"); step("query"); } return out({ s: "run", pct: 29, msg: "Looking for Validation Period…" }); }
        if (!S.dt) { tap(ins[0]); S.dt = 1; save(S); return out({ s: "run", pct: 29, msg: "Opening Validation Period…" }); }
        if (S.dt === 1) { setInput(ins[0], fm(f.from || f.to)); enter(ins[0]); S.dt = 2; save(S); return out({ s: "run", pct: 29, msg: "Start " + fm(f.from || f.to) }); }
        if (S.dt === 2) { var e2 = ins[1] || ins[0]; if (ins[1]) { tap(e2); setInput(e2, fm(f.to || f.from)); enter(e2); } S.dt = 3; save(S); return out({ s: "run", pct: 30, msg: "End " + fm(f.to || f.from) }); }
        if (S.dt === 3) { var okb = [].filter.call(qa("button,a,span"), function (b) { return vis(b) && /^(confirm|ok|确定)$/i.test(txt(b)); })[0]; if (okb) tap(okb.closest("button") || okb); esc0(); S.dt = 4; save(S); return out({ s: "run", pct: 30, msg: "Validation Period: " + ins.map(function (i) { return i.value; }).join(" – ") }); }
        step("query"); return out({ s: "run", pct: 31, msg: "Validation Period: " + ins.map(function (i) { return i.value; }).join(" – ") });
      }
      if (S.st === "query") {
        W.__biEvdReq = null; W.__biEvdCap = []; W.__biEvdQAt = Date.now();
        var qb = [].filter.call(qa("button"), function (b) { return vis(b) && /^(query|search|查询)$/i.test(txt(b)); })[0];
        if (!qb) { if (since() > 8) return fin("err", "No Query button on EMI validation detail"); return out({ s: "run", pct: 32, msg: "Looking for Query…" }); }
        tap(qb); step("size"); return out({ s: "run", pct: 34, msg: "Query…" });
      }
      if (S.st === "size") {
        if (since() < 3 || busy()) return out({ s: "run", pct: 36, msg: "vWork is loading the report…" });
        if (!S.sized && !W.__biEvdReq) { S.sized = biggestPageSize() ? 1 : 2; save(S); return out({ s: "run", pct: 37, msg: "Loading…" }); }
        S.total = totalNum(); step("read");
      }
      if (S.st === "read") {
        if (busy()) { if (since() > 90) return fin(X.rows.length ? "done" : "err", "vWork stopped loading"); return out({ s: "run", pct: 40, msg: "Loading…" }); }
        var t = tableEl();
        if (!t) { if (/set more filter criteria/i.test(qa("body").map(txt).join(" "))) return fin("err", "vWork needs a filter: give a Validation Period or IMEIs"); if (since() > 40) return fin(X.rows.length ? "done" : "err", X.rows.length ? "Read " + X.rows.length + " rows" : "No report table on the screen"); return out({ s: "run", pct: 40, msg: "Waiting for the report…" }); }
        if (S.pgWait) { if (since() < 2) return out({ s: "run", pct: 42, msg: "Opening page " + (S.pages + 1) + "…" }); S.pgWait = 0; var sc0 = scroller(t); if (sc0) { sc0.scrollTop = 0; try { sc0.dispatchEvent(new Event("scroll")); } catch (x) { } } save(S); return out({ s: "run", pct: 42, msg: "Reading page " + (S.pages + 1) + "…" }); }
        var R = readTable(t);
        var FS = W.__biEvdFast;
        if (FS && FS.on) {
          if (FS.err) { FS.on = 0; S.slow = 1; save(S); }
          else if (!FS.done) return out({ s: "run", pct: FS.byDay ? Math.min(95, 42 + Math.round(53 * (FS.dayN - 1) / Math.max(1, FS.days))) : Math.min(95, 42 + Math.round(53 * FS.got / Math.max(1, FS.total))), msg: FS.byDay ? "⚡ Fast read day by day · day " + FS.dayN + " of " + FS.days + " (" + FS.day + ") · " + FS.got.toLocaleString("en-IN") + " rows so far" : "⚡ Fast read · " + FS.got + (FS.total > 0 ? " of " + FS.total : "") + " rows · " + (FS.heads || []).length + " columns" });
          else { X.heads = FS.heads; X.sum = FS.sum || null; var LF = localFilter(FS.heads, FS.rows, f); X.rows = LF.rows; S.lf = LF.notes; X.trunc = !!FS.trunc; S.total = FS.sum ? FS.sum.total : LF.rows.length < FS.rows.length ? LF.rows.length : FS.total > 0 ? FS.total : FS.rows.length; save(S); var cut0 = FS.sum ? 0 : FS.rows.length - X.rows.length, nAll = FS.sum ? FS.sum.total : FS.rows.length; return fin("done", "⚡ Read all " + nAll + (FS.total > 0 && FS.total !== nAll ? " of " + FS.total : "") + " rows" + (FS.sum ? " (first " + X.rows.length + " in full detail, all in the analysis)" : "") + " · " + X.heads.length + " columns" + (cut0 > 0 ? " · " + X.rows.length + " match your filters" : "") + (FS.miss ? " (" + FS.miss + " pages didn't answer — read again)" : "") + (FS.samePage ? " (vWork sent only one page)" : "") + (FS.byDay ? " · read day by day (" + FS.days + " days)" : "") + (FS.capDays && FS.capDays.length ? " · ⚠ vWork stopped at 50,000 on " + FS.capDays.join(", ") : "") + (X.trunc ? " (limit of 1,000,000 rows — narrow the dates)" : "")); }
        }
        if (!S.slow && !W.__biEvdReq && since() >= 1) {   // the period on the screen had no rows: vWork's request is known all the same — the right dates are put on it
          var e0 = (W.__biEimNet || []).filter(function (q) { return q.at >= (W.__biEvdQAt || 0) && /\d{4}-\d{2}-\d{2}|\d{15}/.test(String(q.rq.body || "") + decodeURIComponent(String(q.rq.url || "").replace(/%(?![0-9a-f]{2})/gi, "%25"))) && reqWith(q.rq, 1, 10) && /"(list|rows|records|data|items|result)"\s*:/i.test(q.t.slice(0, 4000)); }).pop();
          if (e0) { try { e0.rq.total = totalIn(JSON.parse(e0.t)); } catch (x) { e0.rq.total = -1; } W.__biEvdReq = e0.rq; }
        }
        if (!S.slow && !S.fastTry && W.__biEvdReq) { S.fastTry = 1; save(S); startFast(R.heads, R.rows, f, S.total || totalNum()); return out({ s: "run", pct: 43, msg: "⚡ Fast read starting…" }); }
        if (!S.slow && !W.__biEvdReq && since() < 6) return out({ s: "run", pct: 42, msg: "Waiting for vWork's list…" });
        if (!R.rows.length) { if (since() > 20) return fin(X.rows.length ? "done" : "err", X.rows.length ? "Read " + X.rows.length + " rows" : "No rows for these filters"); return out({ s: "run", pct: 42, msg: "Waiting for rows…" }); }
        if (!X.heads.length) X.heads = R.heads;
        var added = 0; R.rows.forEach(function (r) { var k = JSON.stringify(r); if (X.seen[k]) return; X.size += k.length; if (X.size > CAP || X.rows.length >= ROWMAX) { X.trunc = true; return; } X.rows.push(r); X.seen[k] = 1; added++; });
        var msg0 = function (m) { return out({ s: "run", pct: Math.min(95, 42 + Math.round(50 * (S.total > 0 ? X.rows.length / S.total : S.pages / 40))), msg: m + " · " + X.rows.length + (S.total > 0 ? " of " + S.total : "") + " rows read (screen)" }); };
        var sc = scroller(t);
        if (!X.trunc && sc && sc.scrollTop + sc.clientHeight < sc.scrollHeight - 4) { sc.scrollTop = Math.min(sc.scrollHeight, sc.scrollTop + Math.max(160, Math.round(sc.clientHeight * 0.8))); try { sc.dispatchEvent(new Event("scroll")); } catch (x) { } S.idle = 0; save(S); return msg0("Scrolling the list"); }
        if (!X.trunc && (added || ((S.idle = (S.idle || 0) + 1) < 3 && S.total > 0 && X.rows.length < S.total))) { if (added) S.idle = 0; save(S); return msg0("Loading more rows"); }
        S.idle = 0; S.pages++; save(S);
        var nb = nextBtn();
        if (!nb || S.pages >= S.max || X.trunc || (S.total > 0 && X.rows.length >= S.total)) return fin("done", "Read " + X.rows.length + (S.total > 0 ? " of " + S.total : "") + " rows from " + S.pages + " page" + (S.pages > 1 ? "s" : "") + " (screen — only the columns vWork shows)" + (S.cf && S.cf.length ? " · not set in vWork: " + S.cf.join(", ") : ""));
        tap(nb); S.t0 = S.tick; S.pgWait = 1; save(S);
        return msg0("Reading page " + (S.pages + 1));
      }
      return out({ s: "run", pct: 50, msg: "Working…" });
    } catch (e) { return out({ s: "run", msg: "…" + String(e && e.message || e).slice(0, 80) }); }
  };
})();
