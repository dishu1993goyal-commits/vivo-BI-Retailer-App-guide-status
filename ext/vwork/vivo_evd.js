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
  var CAP = 4500000, ROWMAX = 1e9, FULLMAX = 1e9;   // normal: ~4.5 MB. Big reads (new app / helper): up to 70 lakh rows — 50,000 in full detail, every row in the summary
  // 📦 big reads: the app pulls the rows in parts (each ~2 MB), so up to 50,000 rows come back safely
  function bigOn(job) { return !!(job && job.big); }
  var PACK = 0, SMAX = 800000; function lims(job) { CAP = bigOn(job) ? 60000000 : 4500000; PACK = bigOn(job) && job.pack ? 1 : 0; ROWMAX = bigOn(job) ? Math.min(7000000, Math.max(50000, +job.max || 1000000)) : 1e9; FULLMAX = bigOn(job) ? 50000 : 1e9; SMAX = Math.max(200000, Math.min(3000000, +(job && job.gmax) || 800000)); }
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
    if ([].some.call(t.querySelectorAll("thead th"), function (c) { return c.colSpan > 1; })) { var D2 = flatRead(t); if (D2.heads.length > heads.length && (!rows.length || !D2.rows.length || D2.heads.length === D2.rows[0].length)) return { heads: D2.heads, rows: D2.rows.length ? D2.rows : rows }; }   // titles in two lines (EMI › Finance Company, Partner … · Upgrade › …): the lower title belongs to the column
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
  /*@@SEL*/
  function flo(e) { var s; try { s = (e.ownerDocument.defaultView || W).getComputedStyle(e).position; } catch (x) { return false; } return s === "absolute" || s === "fixed"; }
  function floats() { var L = []; docs().forEach(function (d) { [].forEach.call(d.querySelectorAll("body > *,body > * > *,[class*=pop],[class*=dropdown],[class*=overlay],[class*=trigger],[class*=picker],[class*=panel],[class*=select],[class*=menu],[role=listbox],[role=tree],[role=dialog]"), function (e) { if (L.indexOf(e) < 0 && vis(e) && flo(e)) L.push(e); }); }); return L; }
  async function openBox(E, b, need) {   // presses a filter box until its list (or calendar) is open → the floating frame
    var was = floats(), B = b.getBoundingClientRect(), t = selTarget(b), S = [["mouse", t], ["touch", t], ["self", b], ["click", t]], k, see = function () {
      var N = floats().filter(function (e) { if (was.indexOf(e) >= 0 || e.contains(b)) return false; var r = e.getBoundingClientRect(); return r.width > 60 && r.height > 24 && r.left < B.right + 420 && r.right > B.left - 420 && !/toast|message|notif|tooltip/i.test(String(e.className)); }); N = N.filter(function (e) { return !N.some(function (o) { return o !== e && o.contains(e); }); }); if (need) N = N.filter(need); return N.sort(function (x, y) { var q = function (e) { var r = e.getBoundingClientRect(); return Math.abs(r.left - B.left) + Math.min(Math.abs(r.top - B.bottom), Math.abs(r.bottom - B.top)) * 2; }; return q(x) - q(y); })[0] || null;
    }, p;
    for (k = 0; k < S.length; k++) { if (S[k][0] === "click") clickEv(S[k][1]); else pressIt(S[k][1], S[k][0]); p = await until(see, k ? 500 : 750, 40); if (p) { await until(function () { return rowsOf(p).length || p.querySelector("input"); }, 900, 40); return p; } }
    for (k = 0; k < 2; k++) if (await realTap(t)) { p = await until(see, 1500, 40); if (p) return p; } return null;
  }
  async function closeBox(p, b) { if (!p || !p.isConnected || !vis(p)) return; esc0(); if (!(await until(function () { return !p.isConnected || !vis(p); }, 160, 30))) { var l = labRect(/^category$/i) || labRect(/^remarks?$/i) || labRect(/^validation\s*period$/i); pressIt(l ? l.el : D0.body); if (!(await until(function () { return !p.isConnected || !vis(p); }, 300, 30))) { pressIt(selTarget(b)); await until(function () { return !p.isConnected || !vis(p); }, 300, 30); } } }
  var NOOPT = /contains\s*subordinates|^include\s*subor|^does\s*not\s*inclu|^(confirm|cancel|ok|reset|clear|select\s*all(\s*[(（].*)?|all|no\s*data|loading.*|only\s*enabled|demo\s*phone\s*included|暂无.*|确定|取消|\d+\s*\/\s*\d+)$/i;
  function rowsOf(p) {   // the entries of an open list: [{ t, el, cb, on, dis }]
    var L = [], seen = [], tw = p.ownerDocument.createTreeWalker(p, 4, null), n;
    while ((n = tw.nextNode())) {
      var s = String(n.nodeValue || "").replace(/\s+/g, " ").trim(), e = n.parentElement; if (!s || s.length > 160 || !e || !/[0-9A-Za-z\u00c0-\u024f\u0900-\u0dff\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af]/.test(s) || /^(STYLE|SCRIPT)$/.test(e.tagName)) continue;
      var r = e.closest("li,label,[role=option],[role=treeitem],[class*=option],[class*=tree-node],[class*=treenode],[class*=node],[class*=item]"); if (!r || !p.contains(r) || r === p || r.getBoundingClientRect().height > 64) r = e.parentElement && e.parentElement !== p && e.parentElement.getBoundingClientRect().height < 48 ? e.parentElement : e; if (seen.indexOf(r) >= 0) { var o = L[seen.indexOf(r)]; if (o.t.indexOf(s) < 0) o.t += " " + s; continue; } if (!vis(r)) continue;
      seen.push(r); var ti = r.getAttribute("title") || e.getAttribute("title") || "", cb = r.querySelector("input[type=checkbox],input[type=radio]") || r.querySelector("[class*=checkbox]") || null; L.push({ t: ti.length > s.length ? ti.trim() : s, el: r, cb: cb, tx: e });
    }
    L.forEach(function (x) { var c = x.cb, k = cls(x.el) + " " + (c ? cls(c) + " " + (c.parentElement ? cls(c.parentElement) : "") : ""); x.on = !!((c && c.checked) || x.el.getAttribute("aria-selected") === "true" || x.el.getAttribute("aria-checked") === "true" || (c && c.getAttribute && c.getAttribute("aria-checked") === "true") || /(^|[\s_-])(checked|selected|is-active)([\s_-]|$)/i.test(k)); x.dis = /disabled/i.test(k) || x.el.getAttribute("aria-disabled") === "true"; });
    return L;
  }
  function rowFor(p, lab) { var L = rowsOf(p).filter(function (x) { return !x.dis; }), w = nrm(lab), k = lab.replace(/\s+/g, " ").trim().toLowerCase(); return L.filter(function (x) { return x.t.toLowerCase() === k; })[0] || L.filter(function (x) { return nrm(x.t) === w && w; })[0] || L.filter(function (x) { return /(…|\.\.\.)$/.test(x.t) && w.indexOf(nrm(x.t.replace(/(…|\.\.\.)$/, ""))) === 0; })[0] || null; }
  function seekIn(p, b) { return [].filter.call(p.querySelectorAll("input"), function (i) { return vis(i) && !i.readOnly && !i.disabled && !/^(checkbox|radio|hidden)$/.test(i.type); })[0] || [].filter.call(b.querySelectorAll("input"), function (i) { return vis(i) && !i.readOnly && !i.disabled && !/^(checkbox|radio|hidden)$/.test(i.type); })[0] || null; }
  async function readShown(p, m) {   // every entry of an open list, scrolled through (m = how many there are, when the list says so)
    var seen = {}, out = [], sb = scrollBox(p), q, add = function () { rowsOf(p).forEach(function (x) { if (!NOOPT.test(x.t) && !seen[x.t]) { seen[x.t] = 1; out.push(x.t); } }); }; if (sb && sb.scrollTop) { sb.scrollTop = 0; await sleep(120); sb = scrollBox(p); } add();
    for (q = 0; sb && q < 160 && !(m && out.length >= m); q++) { var y = sb.scrollTop; sb.scrollTop += Math.max(60, sb.clientHeight * 0.85); await sleep(q % 6 === 5 ? 240 : 80); add(); if (sb.scrollTop === y) break; } if (sb) sb.scrollTop = 0; return out.slice(0, 5000);
  }
  async function findRow(E, p, b, lab) {
    var r = rowFor(p, lab), sk, sb, q, words; if (r) return r; sk = seekIn(p, b); if (sk) { words = [lab, lab.slice(0, 24), lab.split(/[(（_]/)[0]].filter(function (x, i, a) { return x.trim().length > 1 && a.indexOf(x) === i; }); for (q = 0; q < words.length; q++) { setInput(sk, words[q]); if (q) enter(sk); r = await until(function () { return rowFor(p, lab); }, q ? 1400 : 2600, 60); if (r) return r; } setInput(sk, ""); await sleep(250); }
    sb = scrollBox(p); for (q = 0; sb && q < 60; q++) { r = rowFor(p, lab); if (r) return r; var y = sb.scrollTop; sb.scrollTop += Math.max(60, sb.clientHeight * 0.85); await sleep(q % 6 === 5 ? 260 : 70); if (sb.scrollTop === y && q > 3) break; } return rowFor(p, lab);
  }
  async function tickRow(p, b, r, want) {   // want = 1: ticked, 0: not ticked
    var lab = r.t, now = function () { if (!p.isConnected || !vis(p)) return { gone: 1 }; var x = rowFor(p, lab); return x || null; }, ok = function () { var x = now(); if (!x) return null; if (x.gone) return 1; return !!x.on === !!want ? 1 : null; }, box0 = boxText(b), S = [], k, bx = function () { return boxText(b) !== box0 && !!want && nrm(boxText(b)).indexOf(nrm(lab).slice(0, 18)) >= 0 ? 1 : null; };
    if (!!r.on === !!want) return true; if (r.cb && vis(r.cb)) S.push(["mouse", r.cb]); S.push(["mouse", r.tx || r.el], ["touch", r.cb && vis(r.cb) ? r.cb : r.el], ["self", r.el]);
    for (k = 0; k < S.length; k++) { pressIt(S[k][1].isConnected ? S[k][1] : (rowFor(p, lab) || r).el, S[k][0]); if (await until(function () { return ok() || bx(); }, k ? 420 : 520, 35)) return true; } if (await realTap(r.cb && vis(r.cb) ? r.cb : r.el)) return !!(await until(function () { return ok() || bx(); }, 900, 40)); return false;
  }
  function okBtn(p) { return [].filter.call(p.querySelectorAll("button,[role=button],a,span"), function (e) { return vis(e) && /^(confirm|ok|sure|apply|确定|确认)$/i.test(txt(e)); })[0] || null; }
  function mdT(s) { return String(s == null ? "" : s).toLowerCase().replace(/[（［]/g, "(").replace(/[）］]/g, ")").replace(/[\s\u00a0]+/g, " ").replace(/\s*([(+)_])\s*/g, "$1").trim().replace(/^vivo (?=\S)/, ""); }
  function mdSplit(v) {   // “X300 Ultra, X200 FE” (also with ; or new lines) → the single models, each once. A comma inside brackets stays
    var out = [], seen = {}; (Array.isArray(v) ? v : [v]).forEach(function (x) { var l = String(x && x.l != null ? x.l : x == null ? "" : x), cur = "", d = 0; l.split("").concat(",").forEach(function (c) { if (/[(（]/.test(c)) d++; else if (/[)）]/.test(c)) d = Math.max(0, d - 1); if (/[\n;；]/.test(c) || (/[,，、]/.test(c) && !d)) { cur = cur.replace(/\s+/g, " ").trim(); if (cur && !seen[mdT(cur)]) { seen[mdT(cur)] = 1; out.push(cur); } cur = ""; } else cur += c; }); }); return out;
  }
  function mdFit(name, want) {
    var a = mdT(name), w = mdT(want), i, c, A, B, k = 0; if (!a || !w) return 9; if (a === w) return 0; var end = function (s) { return s === "" || /^[(_\[\/]/.test(s) || /[)\]]$/.test(w) || (/_/.test(w) && /^\W/.test(s)); };
    if (a.indexOf(w) === 0) { c = a.slice(w.length); if (end(c)) return 1; if (/^ ?[45]g\b/.test(c) && end(c.replace(/^ ?[45]g/, ""))) return 2; }
    i = a.indexOf(w); if (i >= 0 && !/[a-z0-9]/.test(a.charAt(i - 1)) && !/[a-z0-9]/.test(a.charAt(i + w.length))) return 3;
    A = a.split(/[^a-z0-9+]+/).filter(Boolean); B = w.split(/[^a-z0-9+]+/).filter(Boolean); A.forEach(function (x) { if (k < B.length && (x === B[k] || (k === B.length - 1 && k > 0 && x.indexOf(B[k]) === 0))) k++; }); return k === B.length ? 4 : 9;
  }
  function mdPick(names, want) {   // → { lv, L: the entries that belong to the model }: the closest kind of fit counts, never a mix
    var best = 9, F = names.map(function (n) { var f = mdFit(n, want); if (f < best) best = f; return f; }); return { lv: best, L: best === 9 ? [] : names.filter(function (n, i) { return F[i] === best; }) };
  }
  function mdAsk(want) { var w = String(want).replace(/\s+/g, " ").trim(), v = w.replace(/^vivo\s+(?=\S)/i, ""), m = v.split(/\s*[(（_]/)[0].trim(), br = /^[^)）]*[)）]/.exec(v), L = [v, w, br ? br[0] : "", m, m.split(" ").slice(0, 2).join(" "), m.split(" ")[0]]; return L.filter(function (x, i) { return x.length > 1 && L.indexOf(x) === i; }); }   // the texts to search with, the exact one first
  function cntOf(p) { var m = /select\s*all\s*[(（]?\s*(\d+)\s*\/\s*(\d+)/i.exec(txt(p)), e; if (m) return [+m[1], +m[2]]; e = [].filter.call(p.querySelectorAll("span,div,label,em,b"), function (x) { return !x.childElementCount && /^\(?\s*\d+\s*\/\s*\d+\s*\)?$/.test(String(x.textContent || "")) && vis(x); })[0]; m = e && /(\d+)\s*\/\s*(\d+)/.exec(e.textContent); return m ? [+m[1], +m[2]] : null; }   // “Select all(3/18)” → [3, 18]
  function spinIn(p) { return [].some.call(p.querySelectorAll("[class*=spin],[class*=loading],[class*=loader]"), function (e) { return vis(e) && !/icon-hover/.test(cls(e)); }); }
  async function askList(E, p, b, text, tree) {
    var sk = seekIn(p, b), low = text.toLowerCase(), t0, sig, sig0, since = 0, R, sigOf = function () { R = rowsOf(p).filter(function (x) { return !NOOPT.test(x.t); }); return R.map(function (x) { return x.t; }).join("|") + "#" + cntOf(p); }, asked = function () { return netAll().filter(function (r) { var s = (r.b || "") + " " + r.u; return r.at >= t0 - 3 && (s + " " + dec(s)).toLowerCase().indexOf(low) >= 0; }); };
    if (!sk) return false; if (sk.value === text) { setInput(sk, ""); await sleep(60); } sig = sig0 = sigOf(); t0 = Date.now(); setInput(sk, text);
    return !!(await until(function () {
      var L = asked(), now = Date.now(), s, q = L.filter(function (r) { return r.done; }).pop(), good, chg; if (L.some(function (r) { return !r.done; })) { since = now; return null; } s = sigOf(); if (s !== sig || spinIn(p)) { sig = s; since = now; return null; } if (!since) since = now;
      chg = sig !== sig0 || !!q; good = R.length && (tree ? R.some(function (x) { return x.t.toLowerCase().indexOf(low) >= 0; }) : R.every(function (x) { return x.t.toLowerCase().indexOf(low) >= 0; }));
      return good ? now - since >= (chg ? 110 : 1100) : q ? now - q.done > 800 && now - since > 400 : now - t0 > 2000 && now - since > 900;
    }, 30000, 35));
  }
  async function tickMod(p, b, r, H) {   // ticks one entry. Whether it worked is read from vWork's own counter, else from the tick, else from the box. H.how = the way of pressing that worked before
    var n0 = (cntOf(p) || [-1])[0], b0 = boxText(b), S = [], k, i, ok = function () { if (!p.isConnected || !vis(p)) return 1; var c = cntOf(p), x; if (c && n0 >= 0) return c[0] > n0 ? 1 : null; x = rowFor(p, r.t); return (x && x.on) || boxText(b) !== b0 ? 1 : null; };
    if (r.cb && vis(r.cb)) S.push(["mouse", "cb"]); S.push(["mouse", "tx"], ["touch", "cb"], ["self", "el"], ["click", "el"]); if (H.how != null && S[H.how]) S.unshift(S.splice(H.how, 1)[0]);
    for (k = 0; k < S.length; k++) { var x = r.el.isConnected ? r : rowFor(p, r.t) || r, t = S[k][1] === "cb" && x.cb && vis(x.cb) ? x.cb : S[k][1] === "tx" ? x.tx || x.el : x.el; if (S[k][0] === "click") clickEv(t); else pressIt(t, S[k][0]); if (await until(ok, k ? 600 : 1100, 30)) { if (H.how == null) H.how = k; return true; } } return !!(await realTap(r.el)) && !!(await until(ok, 1000, 40));
  }
  async function tickEach(p, b, T, H) {   // every entry named in T, from the top of the list to its end → how many are ticked
    var sb = scrollBox(p), q, y, on = {}, i, R, r, bad = 0; if (sb && sb.scrollTop) { sb.scrollTop = 0; await sleep(120); }
    for (q = 0; q < 220 && bad < 3; q++) {
      for (i = 0; i < 60; i++) { R = rowsOf(p).filter(function (x) { return T[x.t] && !x.dis; }); R.forEach(function (x) { if (x.on) on[x.t] = 1; }); r = R.filter(function (x) { return !x.on && !on[x.t]; })[0]; if (!r) break; if (await tickMod(p, b, r, H)) { on[r.t] = 1; bad = 0; } else if (++bad > 2) break; else on[r.t] = 0; if (!p.isConnected || !vis(p)) return Object.keys(on).length; if (bad) break; }
      if (Object.keys(on).filter(function (k) { return on[k]; }).length >= Object.keys(T).length) break; sb = scrollBox(p); if (!sb) break; y = sb.scrollTop; sb.scrollTop += Math.max(40, sb.clientHeight * 0.7); await sleep(q % 6 === 5 ? 220 : 90); if (sb.scrollTop === y) break;
    } return Object.keys(on).filter(function (k) { return on[k]; }).length;
  }
  async function oneMod(E, p, b, w, H) {   // one model: searched, all its entries found, all of them ticked → { w, n: ticked, of: entries, lv, L }
    var R = { w: w, n: 0, of: 0, lv: 9, L: [] }, T = mdAsk(w), q, N = [], X = { L: [] }, c, sa, k, W1 = {}; for (q = 0; q < T.length && !X.L.length; q++) { await askList(E, p, b, T[q]); c = cntOf(p); N = await readShown(p, c ? c[1] : 0); X = mdPick(N, w); } if (!X.L.length) return R; R.lv = X.lv; R.L = X.L; R.of = X.L.length; X.L.forEach(function (x) { W1[x] = 1; });
    c = cntOf(p); sa = rowsOf(p).filter(function (x) { return /^select\s*all/i.test(x.t); })[0]; var full = X.L.length === N.length && c && c[1] === N.length;
    if (full && sa && c[0] < c[1] && N.length > 1) for (k = 0; k < 2 && c && c[0] < c[1]; k++) { pressIt(k || !sa.cb || !vis(sa.cb) ? sa.tx || sa.el : sa.cb, "mouse"); await until(function () { c = cntOf(p); return c && c[0] === c[1]; }, 900, 35); c = cntOf(p); }
    if (full && c && c[0] === c[1]) { R.n = c[1]; return R; } for (k = 0; k < 2 && R.n < R.of; k++) { q = await tickEach(p, b, W1, H); c = cntOf(p); R.n = c ? Math.min(c[0], R.of) : q; } return R;
  }
  async function pickMods(E, boxOf, W2, say) {   // → one result per model, or null when the list doesn't open
    var b = boxOf(), p = null, k, i, out = [], H = {}, ok; for (k = 0; k < 3 && !p; k++) { b = boxOf() || b; if (b) p = await openBox(E, b); if (!p) await sleep(300); } if (!p) return null; await until(function () { return seekIn(p, b) || rowsOf(p).length > 1; }, 4000, 50);
    for (i = 0; i < W2.length; i++) { if (!p.isConnected || !vis(p)) { b = boxOf() || b; p = await openBox(E, b); if (!p) break; } if (say) say(W2[i], i, out); out.push(await oneMod(E, p, b, W2[i], H)); }
    if (p && p.isConnected && vis(p)) { ok = okBtn(p); if (ok) pressIt(ok); await closeBox(p, b); } return out;
  }
  async function pickVals(E, boxOf, W2, say) {
    var b = boxOf(), p = null, k, i, r, t, miss = [], H = {}, w, find = function (x) { var R = rowsOf(p).filter(function (y) { return !y.dis && !NOOPT.test(y.t); }), l = x.toLowerCase(); return R.filter(function (y) { return y.t.toLowerCase() === l; })[0] || rowFor(p, x) || R.filter(function (y) { return y.t.toLowerCase().indexOf(l) >= 0; })[0] || null; }, open1 = async function () { for (var q = 0; q < 3; q++) { b = boxOf() || b; p = b && await openBox(E, b); if (p) { await until(function () { return rowsOf(p).filter(function (y) { return !NOOPT.test(y.t); }).length; }, 5000, 50); return p; } await sleep(300); } return null; };
    if (!(await open1())) return null; for (i = 0; i < W2.length; i++) {
      w = W2[i]; if (say) say(w); if (!p.isConnected || !vis(p)) if (!(await open1())) { miss.push(w); continue; } r = seekIn(p, b) && W2.length + rowsOf(p).length > 9 ? null : find(w); if (!r) { if (seekIn(p, b)) await askList(E, p, b, w); r = find(w); } if (!r) { var sk = seekIn(p, b); if (sk) { setInput(sk, ""); await sleep(300); } r = await findRow(E, p, b, w); }
      if (!r) { miss.push(w); continue; } t = r.on ? true : await tickMod(p, b, r, H); if (!t && !(boxText(boxOf() || b) || "").length) miss.push(w);
    }
    if (p && p.isConnected && vis(p)) { k = okBtn(p); if (k) pressIt(k); await closeBox(p, b); } return miss;
  }
  /*@@SELEND*/
  /*@@HEADS*/
  var IHEADS = [];
  var IHEAD0 = IHEADS, EHEADS = "Company=company name;state company;branch company name;agent company name;agency name=tx|IMEI=imei;imei 1;serial code;serial=im|IMEI2=imei 2=im2|Product Series=product series;product series name;series name=tx|Model=model name;model;phone model=tx|Model Series=model series;model series name;model version=tx|Product name=product name;product sku name;product full name=sku|Colors=color;colour;colors;color name=tx|Store code=store code=sc|Store name=store name=sn|Business status=business status;stock status;imei status=st|Area=area name;area;sale area name=tx|Channel type=channel type;retailer channel type=ch|Recommended Retail Price=recommended retail price;retail price;rrp;price=tx|Price Band B=price band b;price band=tx|Cellphone Type=cellphone type;phone type;mobile type=tx|RetailerName=retailer name=rn|RetailerCode=retailer code;retailer number=rc|Retailer status=retailer status=tx|Retailer address=retailer address=tx|Retailer GST=retailer gst;gst number;gstin=tx|Store address=store address=tx|EMI partner code=emi partner code=tx|EMI partner name=emi partner name=tx|Activation Date=activation date;active date=t|Upload date=upload date;sale upload date=t|Upload time=upload time;sale upload time=tx|Finance Company=finance company;finance company name;financial company=tx|Partner=partner;partner name=tx|Partner Category=partner category;partner type=tx|Scheme=scheme;scheme name;scheme code=tx|Confidential File_Scheme=confidential file scheme;confidential scheme=tx|Scheme Type=scheme type=tx|Tenure=tenure;emi tenure=tx|Invoice Amount=invoice amount;invoice value=tx|Finance amount=finance amount;loan amount=tx|MBD% (with GST)=mbd gst;mbd rate;mbd=tx|Machine Fee=machine fee=tx|Cashback Rs. (vivo)=cashback vivo;cashback amount;cashback=tx|Subvention Amount with GST=subvention amount gst;subvention amount;subvention=tx|Total Cost=total cost=tx|System verification date=system verification date;verification date;validation date;verify date=t|Validation Time=validation time;verification time;verify time=tx|Upgrade Partner Name=upgrade partner name=tx|Registration Date(Upgrade)=upgrade registration date;upgrade register date=t|Old Phone Brand=old phone brand;old brand=tx|Old Phone Model=old phone model;old model=tx|V-shield Partner Name=v shield partner name;vshield partner name=tx|Registration Date(vshield)=v shield registration date;vshield registration date=t|Plan Value=plan value=tx|Model1=model 1;bundle model 1=tx|Model2=model 2;bundle model 2=tx|Late Activation Ageing=late activation ageing;late activation aging;activation ageing=tx|Late Activation=late activation;late activation flag=yn|Pre Activation=pre activation;pre activation flag=yn|Agent code=agent code=tx".split("|").map(function (s) { s = s.split("="); return [s[0], s[1].split(";"), s[2]]; });
  function IHSET(k) { IHEADS = k === "emi" ? EHEADS : IHEAD0; }   // which report's headings are the known ones now
  var IHW = {
    st: ["In stock", "Sold", "Returned to factory", "Replaced", "Inventory loss completed", "Frozen", "In transit", "Swap out"], bg: ["Activated", "Not activated"], at: ["Market", "State", "Zone", "District", "Sub District", "Town & Village", "Area"],
    cat: ["Mobile Phone", "Self-produced goods", "Smart terminal", "Gifts"], br: ["vivo", "iQOO", "The third party"]
  };
  function likeW(s, kd) {   // a code that nearly spells one of the known words: IN_STOCK → In stock, RETURN_FACTORY → Returned to factory
    s = String(s).toLowerCase(); if (!/^[a-z]{2,}([_\- ][a-z]+)*$/.test(s) || s.length < 4) return ""; var eq = (IHW[kd] || []).filter(function (w) { return w.toLowerCase().replace(/[^a-z]/g, "") === s.replace(/[^a-z]/g, ""); })[0]; if (eq) return eq; if (kd === "st" && /^(sale|saled|sales|sold|selled|has_sold|already_sold)$/.test(s)) return "Sold"; if (kd === "bg") return /^(not|un|in|no|non)[_\- ]?activ/.test(s) ? "Not activated" : /^(has_|is_|already_)?activ/.test(s) ? "Activated" : ""; var T = s.split(/[_\- ]/), C = (IHW[kd] || []).filter(function (w) { var W = w.toLowerCase().split(/[^a-z]+/); return T.every(function (t) { return W.some(function (x) { return x === t || (t.length > 3 && x.indexOf(t.slice(0, Math.max(4, t.length - 2))) === 0); }); }); }); return C.length === 1 ? C[0] : "";
  }
  function niceF(k) { var s = String(k).replace(/b2b/ig, "B2b").replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2").replace(/[._\-]+/g, " ").toLowerCase().trim().replace(/\b(id|imei|sku|md|b2b|meid|sn)(\d?)\b/g, function (x) { return x.toUpperCase(); }); return s.charAt(0).toUpperCase() + s.slice(1); }   // salesAreaType → Sales area type
  function invHeads(K, V, o) {
    o = o || {}; var SY = {}, W1 = {}, F, out = [], used = {}, done = {}, N = (V[0] || []).length, low = function (s) { return String(s).toLowerCase().replace(/[^a-z0-9]/g, ""); };
    ("name:name nm desc description title label names cn en fullname|code:code no num number cd nos codes|id:id ids uuid pk guid|time:time date dt datetime at times ts|type:type kind attr attribute nature types property|status:status stat sts|flag:flag mark yn is whether tag has|1:1 i first one primary top fst yi|2:2 ii second two secondary snd er|user:user person people staff employee emp worker man operator usr|" +
     "category:category categories cate class classify|product:product products prod sku goods good item commodity spu|model:model models|warehouse:warehouse wh whs depot depository repository house|stock:stock inventory inv subinv|organization:organization org organisation|sale:sale sales sell sold selling|active:active activate activated activation act|background:background backend bg back|business:business biz busi|upload:upload uploader uploaded|reporter:reporter report reported promoter seller salesman saler guide vba|" +
     "area:area areas|region:region regions|agent:agent agents agency|retailer:retailer retailers dealer dealers customer customers cust client rtl|store:store stores shop shops terminal outlet|machine:machine phone mobile device handset equipment|demo:demo prototype sample|md:md mds distributor distributors|sub:sub|imei:imei imeis|serial:serial sn|meid:meid|remark:remark remarks memo note notes comment comments|material:material materiel mat|box:box carton case|ship:ship shipment shipping delivery|factory:factory|" +
     "account:account acct acc|post:post position|job:job|last:last latest recent newest|operate:operate operation oper opt update updated modify modified change changed|brand:brand brands|system:system sys os rom|version:version ver|btob:btob|refurbish:refurbish refurbished refurb renew renewed renovate renovated reconditioned|channel:channel chan channels|key account:ka|key:key|quality:quality qualified|company:company corp|registration:registration reg register registered|full:full|smd:smd").split("|").forEach(function (x) { x = x.split(":"); x[1].split(" ").forEach(function (w) { SY[w] = x[0]; }); });
    SY.smd = "sub md"; "level lv lvl lev l the corresponding current cur for of by belong belongs to from in info vo dto str txt text show real vivo my own record and".split(" ").forEach(function (w) { SY[w] = ""; }); "name code time type status flag user id job ship full version factory machine".split(" ").forEach(function (w) { W1[w] = 1; });
    function seg(w, d) { if (SY[w] !== undefined) return SY[w]; if (w.length < 4 || d > 3) return null; for (var i = w.length - 2; i > 1; i--) { var a = SY[w.slice(0, i)], b; if (a === undefined || (i < 3 && !/^(wh|md|ka)$/.test(w.slice(0, i)))) continue; b = seg(w.slice(i), d + 1); if (b !== null) return (a + " " + b).trim(); } return null; }
    function wd(s) { var T = {}; String(s).replace(/b2b/ig, " btob ").replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2").replace(/([A-Za-z])(\d)/g, "$1 $2").replace(/(\d)([A-Za-z])/g, "$1 $2").toLowerCase().split(/[^a-z0-9]+/).forEach(function (w) { if (!w) return; var c = seg(w, 0); (c === null ? w : c).split(" ").forEach(function (x) { if (x) T[x] = 1; }); }); return T; }
    function wsum(T) { return Object.keys(T).reduce(function (s, w) { return s + (W1[w] ? 1 : 2); }, 0); }
    var LS = {}, last = function (k) { return String(k).split(".").pop(); }; K.forEach(function (k) { LS[last(k)] = (LS[last(k)] || 0) + 1; });
    F = K.map(function (k, i) {   // what a field looks like. emi.partner = a field in a group: its own name counts, unless that says nothing by itself (store.name)
      var D = {}, L = [], n = 0, c, T = wd(/\./.test(k) && LS[last(k)] === 1 && !/^(name|code|id|no|num|number|type|time|date|status|value|label|desc|key|title|text|flag)$/i.test(last(k)) ? last(k) : k), p = function (re) { return L.length ? L.filter(function (s) { return re.test(s); }).length / L.length : 0; }; (V[i] || []).forEach(function (v) { v = String(v == null ? "" : v).trim(); if (v === "" || v === "-") return; n++; if (!D[v]) { D[v] = 0; L.push(v); } D[v]++; });
      c = { i: i, k: k, T: T, L: L, D: D, n: n, p: p, dt: p(/^\d{4}[-\/.]\d{1,2}[-\/.]\d{1,2}|^1[5-9]\d{8}(\d{3})?$/), dg: p(/^\d+$/), sp: p(/\s|[()（]/), co: p(/\b(pvt|private|ltd|limited|llp)\b|[(（]national[)）]/i) }; if (T.name && (T.type || T.status || T.flag || T.time || T.code)) { delete T.name; c.nm = 1; } if (!(T.name || T.code || T.id || T.time || T.type || T.status || T.flag)) c.im = 1; return c;
    });
    var few = function (f, n) { return f.L.length <= n && f.L.every(function (s) { return s.length < 26; }); }, inW = function (f, k) { return f.p(new RegExp("^(" + IHW[k].map(function (w) { return w.replace(/[&]/g, "."); }).join("|") + ")", "i")); }, cd = function (f) { return f.sp > 0.2 || f.dt > 0.5 ? -1 : 0.1; };
    var KIND = {
      im: function (f) { return f.i === o.im ? 1 : -1; }, im2: function (f) { return f.i === o.im ? -1 : f.p(/^\d{15}$/) > 0.8 ? 1 : f.n ? -1 : 0; }, t: function (f) { return !f.n ? 0 : f.dt > 0.9 ? 0.4 : -1; }, sku: function (f) { return !f.n ? 0 : f.p(/[(（]\s*\d+\s*\+\s*\d+\s*[GT]|_EX\s/i) > 0.4 ? 1 : f.dg > 0.5 || f.dt > 0.5 ? -1 : 0; },
      wh: function (f) { return !f.n ? 0 : f.p(/warehouse|inventory|location/i) > 0.4 ? 1 : f.dg > 0.5 || f.sp < 0.2 ? -1 : 0; }, rn: function (f) { return !f.n ? 0 : f.p(/\(retailer\)$/i) > 0.4 ? 1 : f.p(/\((store|account)\)$|warehouse$/i) > 0.4 || f.sp < 0.2 ? -1 : 0; }, sn: function (f) { return !f.n ? 0 : f.p(/\(store\)$/i) > 0.4 ? 1 : f.p(/\((retailer|account)\)$|warehouse$/i) > 0.4 || f.sp < 0.2 ? -1 : 0; },
      rc: function (f) { return !f.n ? 0 : f.p(/^[A-Z&]{2,5}R\d{3,}$/) > 0.6 ? 1 : cd(f); }, sc: function (f) { return !f.n ? 0 : f.p(/^[A-Z&]{2,5}D\d{3,}$/) > 0.6 ? 1 : cd(f); }, md: function (f) { return !f.n ? 0 : f.p(/^[A-Z&]{2,5}MD\d{2,}$/) > 0.6 ? 1 : cd(f); }, pc: function (f) { return !f.n ? 0 : f.p(/^\d{6,10}$/) > 0.8 ? 0.5 : cd(f); },
      cd: function (f) { return f.n ? cd(f) : 0; }, num: function (f) { return !f.n ? 0 : f.p(/^\d{5,12}$/) > 0.8 ? 0.4 : cd(f); }, box: function (f) { return !f.n ? 0 : f.i === o.im || f.p(/^\d{15}$/) > 0.8 ? -1 : f.p(/^\d{16,24}$/) > 0.8 ? 1 : cd(f); }, ac: function (f) { return !f.n ? 0 : f.p(/^ACT/i) > 0.6 ? 1 : cd(f); }, wn: function (f) { return !f.n ? 0 : f.p(/^WH/i) > 0.6 ? 1 : cd(f); },
      co: function (f) { return !f.n ? 0 : f.co > 0.6 || (o.co && f.L.some(function (s) { return low(s) === low(o.co); })) ? 1 : f.dg > 0.5 || f.dt > 0.5 ? -1 : -0.2; }, nm: function (f) { return !f.n ? 0 : f.dg > 0.6 || f.dt > 0.5 ? -1 : f.p(/^[A-Z]{1,3}$/) > 0.9 ? -0.3 : 0.1; }, tx: function (f) { return f.n && f.dt > 0.5 ? -1 : 0; },
      cat: function (f) { return !f.n ? 0 : inW(f, "cat") > 0.6 ? 1 : f.L.length > 25 ? -1 : f.dg > 0.5 || f.sp === 0 ? -0.5 : 0; }, st: function (f) { return !f.n ? 0 : inW(f, "st") > 0.7 ? 1 : few(f, 14) ? 0 : -1; }, bg: function (f) { return !f.n ? 0 : f.p(/^(not\s*|un)?activated$/i) > 0.9 ? 1 : few(f, 4) ? 0.1 : -1; }, yn: function (f) { return !f.n ? 0 : f.p(/^(0|1|true|false|y|n|yes|no|是|否)$/i) === 1 ? 0.4 : -1; },
      mt: function (f) { return !f.n ? 0 : f.p(/^\w+ (phone|device|machine)$/i) > 0.6 && f.p(/^(good|bad)/i) === 0 ? 1 : few(f, 20) ? 0 : -1; }, ps: function (f) { return !f.n ? 0 : f.p(/^(good|bad|defective|scrap)\b/i) > 0.6 ? 1 : few(f, 20) ? 0 : -1; }, br: function (f) { return !f.n ? 0 : inW(f, "br") > 0.7 && f.sp < 0.3 ? 1 : few(f, 20) && f.dg < 0.5 ? 0 : -0.8; }, os: function (f) { return !f.n ? 0 : f.p(/\bos\b|android|funtouch|origin/i) > 0.6 ? 1 : f.L.length > 40 ? -1 : 0; },
      at: function (f) { return !f.n ? 0 : inW(f, "at") === 1 ? 1 : few(f, 14) ? (f.p(/^[A-Z]{1,2}$|^\d+$/) > 0.9 ? -0.3 : 0) : -1; }, ch: function (f) { return !f.n ? 0 : f.p(/trade|\b[A-Z]?KA\b|\bEKA|online|e-?com/i) > 0.6 ? 1 : few(f, 30) ? (f.dg > 0.5 ? -0.3 : 0) : -1; }, me: function (f) { return !f.n ? 0 : f.p(/^[A-F0-9]{14}$/i) > 0.8 ? 1 : -1; }
    }, ONLY = { sku: 1, rn: 1, rc: 1, sc: 1, md: 1, box: 1, ac: 1, wn: 1, br: 1, os: 1, ch: 1, cat: 1, mt: 1, ps: 1, at: 1, st: 1, bg: 1, wh: 1, im2: 1, me: 1 };
    var HL = IHEADS.slice(), n0 = low; if (o.heads && o.heads.length) HL = o.heads.map(function (h) { return IHEADS.filter(function (x) { return n0(x[0]) === n0(h); })[0] || [h, null, "tx"]; });
    HL = HL.map(function (h, q) { return { q: q, h: h[0], k: h[2], A: h[1] ? h[1].map(function (a) { return wd(a); }) : [wd(h[0])] }; });
    function nameP(f, A, q) {   // how well the words of the name fit, 0 … 1
      var T = f.T, a = Object.keys(A), m = 0, lost = 0, s, g = function (w) { return !!T[w]; }; if (T.id) return 0; if (!!A.time !== !!T.time) return 0; if ((A.name && T.code) || (A.code && (T.name || T.type || T.status))) return 0; if ((T["1"] && A["2"]) || (T["2"] && !A["2"]) || (A["2"] && !T["2"])) return 0; if (!!A.sub !== !!T.sub) return 0;
      a.forEach(function (w) { if (g(w) || (w === "name" && f.im)) m += W1[w] ? 1 : 2; else if (!W1[w]) lost++; }); s = m / (wsum(A) + Object.keys(T).reduce(function (n, w) { return n + (A[w] ? 0 : W1[w] ? 0.6 : 1.6); }, 0)); if (lost) s *= 0.6; if (A.code && !T.code) s *= 0.85; return s - q * 0.02;
    }
    Object.keys(o.have || {}).forEach(function (i) { var h = HL.filter(function (x) { return n0(x.h) === n0(o.have[i]); })[0]; used[i] = 1; if (h) { done[h.q] = 1; out.push([+i, h.h, 1, 0, h.q, h.k]); } else out.push([+i, o.have[i], 1, 0, 900 + out.length, ""]); });
    var P = []; HL.forEach(function (h) { if (done[h.q]) return; F.forEach(function (f) { if (used[f.i]) return; var v = KIND[h.k](f), m = 0; if (v <= -0.8) return; h.A.forEach(function (A, q) { m = Math.max(m, nameP(f, A, q)); }); if (h.k === "im") m = 1; if (h.k === "st" && v < 1 && Object.keys(f.T).length < 2 && f.L.length < 2) m *= 0.6; if (m >= 0.72 || (m >= 0.5 && v >= 0.4) || (v === 1 && m >= 0.3)) P.push({ h: h, f: f, m: m, v: v, s: m + (v > 0 ? 0.35 * v : 0.8 * v) + (f.nm && v === 1 ? 0.03 : 0) + (f.n ? 0.02 : 0) }); }); });
    P.sort(function (a, b) { return b.s - a.s || a.h.q - b.h.q; }); P.forEach(function (x) { if (done[x.h.q] || used[x.f.i]) return; done[x.h.q] = used[x.f.i] = 1; out.push([x.f.i, x.h.h, Math.max(0.3, Math.min(1, x.m >= 0.9 ? 1 : x.m + (x.v === 1 ? 0.3 : 0))), 0, x.h.q, x.h.k]); });
    HL.forEach(function (h) {   // by the values alone: only where they can't be anything else, the fullest field first
      if (done[h.q] || !(ONLY[h.k] || h.h === "Store name" || h.h === "Level I agent")) return; var C = F.filter(function (f) { return !used[f.i] && !f.T.id && KIND[h.k](f) === 1; }).sort(function (a, b) { return (h.k === "sku" ? b.L.length - a.L.length : 0) || b.n - a.n; })[0]; if (C) { done[h.q] = used[C.i] = 1; out.push([C.i, h.h, 0.6, 0, h.q, h.k]); }
    });
    ["act:Background activation time", "sale:First sales time"].forEach(function (x) { var k = x.split(":")[0], h = HL.filter(function (y) { return y.h === x.split(":")[1]; })[0], r = o[k], C; if (!h || done[h.q] || !r || !r[0]) return; C = F.filter(function (f) { return !used[f.i] && f.n === N && f.dt > 0.95 && f.L.every(function (s) { var d = /^\d{13}$/.test(s) ? new Date(+s + 198e5).toISOString().slice(0, 10) : s.slice(0, 10).replace(/[\/.]/g, "-"); return d >= r[0] && d <= r[1]; }); }); if (C.length === 1) { done[h.q] = used[C[0].i] = 1; out.push([C[0].i, h.h, 0.7, 0, h.q, h.k]); } });
    var by = function (h) { var x = out.filter(function (y) { return n0(y[1]) === n0(h); })[0]; return x ? x[0] : -1; }, A1 = by("Background activation time"), S1 = by("First sales time"), full = function (i, r) { var v = V[i][r]; return v != null && v !== "" && v !== "-"; };
    out.forEach(function (c) {
      var f = F[c[0]], M = {}, n = 0; if (!f || !f.L.length) return; if (c[5] === "yn") [["0", "1"], ["false", "true"], ["N", "Y"], ["n", "y"], ["否", "是"]].forEach(function (z) { if (f.L.some(function (s) { return s === z[0] || s === z[1]; })) { M[z[0]] = "No"; M[z[1]] = "Yes"; n++; } });
      if ((c[5] === "bg" && KIND.bg(f) !== 1) || (c[5] === "st" && KIND.st(f) !== 1)) {
        var S = {}; (V[c[0]] || []).forEach(function (s, r) { s = String(s == null ? "" : s).trim(); if (!s) return; var x = S[s] = S[s] || [0, 0, 0]; x[0]++; if (A1 >= 0 && full(A1, r)) x[1]++; if (S1 >= 0 && full(S1, r)) x[2]++; });
        if (c[5] === "bg" && A1 >= 0) f.L.forEach(function (s) { var x = S[s]; if (!x) return; if (x[1] >= x[0] * 0.97) M[s] = "Activated"; else if (x[1] <= x[0] * 0.03) M[s] = "Not activated"; else return; n++; }); var w = Object.keys(M).map(function (s) { return M[s]; }); if (w.length > 1 && w[0] === w[1]) { M = {}; n = 0; }
        if (c[5] === "st") { if (o.st && o.st.length === 1 && f.L.length === 1) { M[f.L[0]] = o.st[0]; n++; } else if (S1 >= 0 && N > 20) { var so = f.L.filter(function (s) { return S[s][2] >= S[s][0] * 0.97; }); if (so.length === 1 && S[so[0]][0] > 5 && f.L.length > 1) { M[so[0]] = "Sold"; n++; } } }
      } if (IHW[c[5]] && c[5] !== "br") f.L.slice(0, 40).forEach(function (s) { if (M[s] != null || IHW[c[5]].some(function (w) { return low(w) === low(s) && /[a-z]/.test(s); })) return; var w = likeW(s, c[5]); if (w && w !== s) { M[s] = w; n++; } }); if (n) c[3] = M;
    });
    out.sort(function (a, b) { return a[4] - b[4]; });
    var hv = {}; out.forEach(function (c) { hv[low(c[1])] = 1; }); var nice = niceF, uniq = function (k) { var s = nice(k); if (hv[low(s)]) s += " (" + k + ")"; hv[low(s)] = 1; return s; };
    var rest = F.filter(function (f) { return !used[f.i]; }).map(function (f) { return [f.i, uniq(f.k), f.n > 0 && !f.T.id && !/(^|\s)(tenant|version|deleted|del|sort|seq|index|create|created|creator|operator)(\s|$)/.test(nice(f.k).toLowerCase()) ? 1 : 0]; });
    return { c: out.map(function (c) { return c.slice(0, 4); }), rest: rest, miss: HL.filter(function (h) { return !done[h.q]; }).map(function (h) { return h.h; }) };
  }
  /*@@HEADSEND*/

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
        XP.send = function (body) { var x = this; try { if (x.__bq) x.__bq.body = typeof body === "string" ? body : null; x.addEventListener("load", function () { try { if (x.__biOwn) return; if (!x.responseType || x.responseType === "text") keep(x.responseText, x.__bq); else if (x.responseType === "json") keep(JSON.stringify(x.response), x.__bq); } catch (e) { } }); } catch (e) { } return XS.apply(this, arguments); };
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
        var x = new w.XMLHttpRequest(); x.open(rq.method || "GET", r.url, true); x.withCredentials = true; try { x.__biOwn = 1; if (x.__bi) x.__bi.mine = 1; } catch (e) { }
        Object.keys(rq.headers || {}).forEach(function (k) { try { x.setRequestHeader(k, rq.headers[k]); } catch (e) { } });
        x.timeout = 90000; x.onload = function () { try { var j = JSON.parse(x.responseText); res({ arr: findArr(j) || [], total: totalIn(j) }); } catch (e) { rej("parse"); } };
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
      var hw = h.split(/[^a-z0-9]+/).filter(Boolean), same = function (k) { return String(k).replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase().split(/[^a-z0-9]+/).filter(function (x) { return x && hw.indexOf(x) >= 0; }).length; };   // two fields with the same values (activation date = verification date): the one whose name fits the title
      var best = (ak.length ? ak : vk).sort(function (a, b) { return votes[b] - votes[a] || same(b) - same(a) || pref(a) - pref(b) || a.length - b.length; })[0];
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
  function wants(f, k) { var v = f[k]; if (v == null || v === "" || v === "all") return []; if (k === "product") return mdSplit(v).slice(0, 60); return (Array.isArray(v) ? v : String(v).split(/\s*[,\n;]\s*/)).map(function (x) { return String(x).trim(); }).filter(Boolean).slice(0, 40); }
  function pkTxt(L) { return L.map(function (r) { return r.w + " → " + (r.of ? r.n + (r.n < r.of ? " of " + r.of : "") + (r.of > 1 ? " products" : " product") : "not in vWork's list"); }).join(", "); }
  // the filters of EMI validation detail, as a person sets them: what is still chosen goes away, then every list is opened, each value typed into its search box and ticked.
  // Select product: “X300 Ultra, X200 FE” → X300 Ultra typed, all its entries ticked, then X200 FE typed, all its entries ticked, then the list is closed. P.cf = what vWork didn't take (the BI app keeps the right rows itself)
  async function evdFilters(f, P) {
    var i, k, W2, box, L, re, n = 0, tot = FIELDS.filter(function (d) { return wants(f, d[0]).length; }).length, at = function (m) { P.pct = Math.min(25, 12 + Math.round(13 * n / Math.max(1, tot))); P.msg = m; }; P.ok = {};
    L = filled("v"); if (L.length) { at("Emptying the filters…"); var rb = resetBtn(null); if (rb) { pressIt(rb); await until(function () { return !filled("v").length; }, 1500, 40); await sleep(150); } L = filled("v"); for (i = 0; i < L.length; i++) await clearOne(L[i], 2); }
    for (i = 0; i < FIELDS.length; i++) {
      k = FIELDS[i][0]; re = FIELDS[i][1]; W2 = wants(f, k); if (!W2.length) continue; n++; box = function () { return frameOf(re) || boxFor(re); }; at("Setting " + LBL[k] + "…"); if (!(await until(box, 6000, 60))) { P.cf.push(k); P.dbg.push(k + ": no box"); continue; }
      if (k === "product") {
        var R = await pickMods(null, box, W2, function (w, q, O) { at("Select product: " + (O.length ? pkTxt(O) + " · " : "") + "“" + w + "” (" + (q + 1) + " of " + W2.length + ")…"); }); if (!R || !R.length) { P.cf.push(k); P.dbg.push("product: the list didn't open"); continue; }
        P.pk = R.map(function (r) { return { w: r.w, n: r.n, of: r.of, lv: r.lv, L: r.L.slice(0, 60) }; }); if (!R.some(function (r) { return r.of; })) { P.none = "vWork's product list has no “" + W2.join("”, “") + "”. Check the model name (for example X300 Ultra)"; return; }
        if (R.some(function (r) { return r.n < r.of; }) || !boxText(box())) { P.cf.push(k); P.dbg.push("product: " + pkTxt(R)); await clearOne({ lab: LBL[k], box: box(), re: re }, 2); } else P.ok[k] = 1; continue;   // not every entry could be ticked: read without this filter, the BI app keeps the wanted models
      }
      var ms = await pickVals(null, box, W2, function (w) { at(LBL[k] + ": " + w); }); if (!ms) { P.cf.push(k); P.dbg.push(k + ": the list didn't open"); } else { ms.forEach(function (x) { P.cf.push(k + ": " + x); }); if (ms.length < W2.length) P.ok[k] = 1; }
    }
  }
  var LBL = { company: "Company", ageing: "Late Activation Ageing", late: "Late Activation", pre: "Pre Activation", finance: "Finance Company", agent: "Select Agent", channel: "Retailer channel type", product: "Select product" };
  function ticked(root) {
    var a = [].map.call(root.querySelectorAll(".ant-select-selection-item,.el-select__tags-text,.el-tag,.el-select__selected-item,.ivu-tag,.arco-tag,.t-tag,[class*=tag]:not([class*=tags])"), function (e) { return nrm(e.getAttribute("title") || txt(e)); }).filter(Boolean);
    var dd = dropOpen(root); if (dd && dd.querySelectorAll) optEls(dd).forEach(function (o) { var c = o.querySelector("input[type=checkbox]"); if ((c && c.checked) || /checked|selected/.test(String(o.className)) || o.getAttribute("aria-selected") === "true" || o.querySelector("[class*=checked]")) a.push(nrm(o.getAttribute("title") || txt(o))); });
    return a;
  }
  // date on the captured request: the period the BI app asked for, whatever vWork's box shows
  function fixDates(rq, from, to, tt) {
    if (!rq || (!from && !to)) return rq;
    var F0 = from || to, T0 = to || from, s = (rq.body || "") + " " + (rq.url || ""), seen = {};
    (s.match(/\d{4}[-\/]\d{2}[-\/]\d{2}(?:[ T]\d{2}:\d{2}(?::\d{2})?)?/g) || []).forEach(function (d) { seen[d] = 1; });
    var L = Object.keys(seen).sort(); if (!L.length || L.length > 4) return rq;
    var lo = L[0], hi = L[L.length - 1], conv = function (orig, ymd, end) { var sep = orig.charAt(4), d = ymd.replace(/-/g, sep), tm = orig.length > 10 ? orig.slice(10) : ""; if (tm) tm = orig.charAt(10) + (end ? tt ? tt[1] : "23:59:59" : tt ? tt[0] : "00:00:00").slice(0, tm.length - 1); return d + tm; };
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
    ["Price Band", /price\s*band|priceband/i], ["Scheme Type", /scheme\s*type|schemetype/i], ["Area", /^(area|area\s*name|areaname)$/i], ["Validation time", /(verification|validation)\s*date|(verif|valid)\w*date|validation\s*time|validat\w*time|^create\s*time$|^createtime$/i, /(verification|validation)\s*date|(verif|valid)\w*date$/i], ["Activation Date", /^activation\s*(date|time)$|^activationdate$|^activat\w*time$/i], ["State", /^(retailer\s*(number|no|code|id)|retailernumber|retailerno|retailercode|retailerid|store\s*code|storecode|dealer\s*code|dealercode|shop\s*code|shopcode)$/i]];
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
    if (C.date < 0 || rate(C.date, isD) < 0.5) { var i1 = best(isD, function (h) { return /valid|verif|creat|submit|apply|order|request/i.test(h) && !/activ/i.test(h); }, 0.5); if (i1 < 0) i1 = best(isD, function (h) { return /time|date/i.test(h) && !/activ|update|modif/i.test(h); }, 0.5); if (i1 >= 0) C.date = i1; }
    if (C.act < 0 || rate(C.act, isD) < 0.05) { var i2 = best(isD, function (h) { return /activ/i.test(h) && !/late|pre|ageing|aging|flag/i.test(h); }, 0.05); if (i2 >= 0) C.act = i2; }
    if (C.company < 0) C.company = best(function (v) { return /^\([A-Z]{2,3}\)\s*\S/.test(v); }, function (h) { return !/finance|partner|bank/i.test(h); }, 0.5);
    if (C.company < 0) C.company = best(function () { return true; }, function (h) { return /compan|state|branch/i.test(h) && !/finance|partner|code|id$/i.test(h); }, 0.5);
    if (C.finance < 0) C.finance = best(function (v) { return FINRE.test(v); }, function (h) { return !/code|id$|imei|scheme/i.test(h); }, 0.4);
    return C;
  }
  function sumNew(H, sample) {
    var fi = function (re, not) { for (var i = 0; i < H.length; i++) { var h = String(H[i]).trim(); if (re.test(h) && !(not && not.test(h))) return i; } return -1; };
    var D = SDIM.map(function (d) { var i0 = d[2] ? fi(d[2]) : -1; return { name: d[0], i: i0 >= 0 ? i0 : fi(d[1], /code|id$/i), day: /time|date/i.test(d[0]) }; });
    if (sample && sample.length) { var K = { Company: "company", "Finance company": "finance", "Validation time": "date", "Activation Date": "act" }, C0 = {}; D.forEach(function (d) { if (K[d.name]) C0[K[d.name]] = d.i; }); sniffCols(H, sample, C0); D.forEach(function (d) { if (d.name === "Validation time" && C0.date >= 0) d.i = C0.date; if (K[d.name] && d.i < 0 && C0[K[d.name]] >= 0 && !D.some(function (e) { return e.i === C0[K[d.name]]; })) d.i = C0[K[d.name]]; }); }
    D = D.filter(function (d) { return d.i >= 0; }); D.forEach(function (d) { d.v = new Map([["", 0]]); d.l = [""]; });
    return { D: D, M: new Map(), I: new Float64Array(65536), ni: 0, IS: new Set(), drop: [], n: 0, amt: fi(/invoice\s*amount|invoiceamount|invoice\s*value/i), sub: fi(/subvention/i), st: fi(/store\s*name|retailer\s*name|storename|dealer\s*name/i), ag: fi(/agent\s*name|agentname/i), im: fi(/^imei1?$/i),
      stat: fi(/business\s*status|^status$/i), lt: fi(/^(late\s*activation|lateactivation|is\s*late|lateflag)$/i), pr: fi(/^(pre\s*activation|preactivation|is\s*pre|preflag)$/i), ag2: fi(/ageing|aging/i), S: {}, A: {} };
  }
  function sumAdd(G, rows) {   // ⚡ memo
    var NUM = /^-?\d+(\.\d+)?$/, num = function (i, r) { if (i < 0) return 0; var s = String(r[i]), v = parseFloat(NUM.test(s) ? s : s.replace(/[^\d.-]/g, "")); return isFinite(v) ? v : 0; }, MZ = G.MZ || (G.MZ = { y: new Map(), s: new Map(), a: new Map() }), memo = function (M, v, f) { var x = M.get(v); if (x === undefined) { x = f(v); if (M.size > 2e5) M.clear(); M.set(v, x); } return x; };
    var yes = function (i, r) { return i >= 0 && memo(MZ.y, String(r[i]), function (v) { return /^(yes|y|true|1)$/i.test(v.trim()); }); }, DD = G.D.map(function (d) { return d.mz || (d.mz = new Map()); }), D = G.D, nd = D.length, P = [[G.st, G.S], [G.ag, G.A]];
    for (var ri = 0; ri < rows.length; ri++) { var r = rows[ri];
      G.n++;
      var k = "", j; for (j = 0; j < nd; j++) { var d = D[j], v = String(r[d.i] == null ? "" : r[d.i]).trim(); if (d.day) v = memo(DD[j], v, ymdAny); else if (d.name === "State") v = memo(DD[j], v, retState); var x = d.v.get(v); if (x === undefined) { x = d.l.length; d.l.push(v); d.v.set(v, x); } k += x + ","; }
      var m = G.M.get(k); if (!m) G.M.set(k, m = [0, 0, 0]); var am = num(G.amt, r); m[0]++; m[1] += am; m[2] += num(G.sub, r);
      var sold = G.stat >= 0 && memo(MZ.s, String(r[G.stat]), function (v) { return /sold|sale|activated/i.test(v) && !/not|in\s*stock/i.test(v); }) ? 1 : 0, na = G.ag2 >= 0 && memo(MZ.a, String(r[G.ag2]), function (v) { return /not\s*activ|waiting/i.test(v); }) ? 1 : 0, lt = yes(G.lt, r) ? 1 : 0, pr = yes(G.pr, r) ? 1 : 0;
      for (j = 0; j < 2; j++) { var p = P[j]; if (p[0] < 0) continue; var nm = String(r[p[0]] == null ? "" : r[p[0]]).trim(); if (!nm) continue; var e = p[1][nm] || (p[1][nm] = [0, 0, 0, 0, 0, 0]); e[0]++; e[1] += sold; e[2] += lt; e[3] += pr; e[4] += na; e[5] += am; }
      if (G.im >= 0) { var iv = String(r[G.im]); if (!/^\d+$/.test(iv)) iv = iv.replace(/\D/g, ""); if (iv.length > 15) G.IS.add(iv); else if (iv) { if (G.ni >= G.I.length) { var I2 = new Float64Array(G.I.length * 2); I2.set(G.I); G.I = I2; } G.I[G.ni++] = +iv; } }
    }
    if (G.M.size > SMAX) sumCut(G);
  }

  // too many different groups for the screen (phone 8 lakh, computer 20 lakh): the finest breakdowns are folded away one by one — every total stays exact
  var SCUT = ["Area", "Channel", "Scheme Type", "Late Activation Ageing", "Business status", "Price Band", "Product series", "Retailer channel type", "Model", "Activation Date"];
  function sumCut(G) {
    for (var c = 0; c < SCUT.length && G.M.size > SMAX * 0.7; c++) {
      var j = G.D.findIndex(function (d) { return d.name === SCUT[c]; }); if (j < 0) continue; var M = new Map();
      G.M.forEach(function (m, k) { var p = k.split(","); p.splice(j, 1); var k2 = p.join(","), e = M.get(k2); if (e) { e[0] += m[0]; e[1] += m[1]; e[2] += m[2]; } else M.set(k2, m); });
      G.M = M; G.D.splice(j, 1); G.drop.push(SCUT[c]);
    }
  }
  function sumCols(G) { var J = [G.amt, G.sub, G.st, G.ag, G.im, G.stat, G.lt, G.pr, G.ag2]; G.D.forEach(function (d) { J.push(d.i); }); return J.filter(function (j, i) { return j >= 0 && J.indexOf(j) === i; }); }
  function sumOut(G) {   // compact: a value list per column + rows of numbers
    var rows = [], I = G.I.subarray(0, G.ni).sort(), u = 0, i; for (i = 0; i < I.length; i++) if (!i || I[i] !== I[i - 1]) u++;
    G.M.forEach(function (m, k) { var p = k.split(","); p.pop(); rows.push(p.map(Number).concat([m[0], Math.round(m[1]), Math.round(m[2])])); });
    var top = function (O) { return Object.keys(O).map(function (k) { return [k].concat(O[k].map(Math.round)); }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 5000); };
    return { heads: G.D.map(function (d) { return d.name; }), dict: G.D.map(function (d) { return d.l; }), rows: rows, stores: top(G.S), agents: top(G.A), imeis: u + G.IS.size, total: G.n, drop: G.drop };
  }
  // 📦 job.pack (Inventory report tool): the rows are packed into blocks of 20,000 (as vivo_inv.js packs them: every column by itself, gzip) and handed out while reading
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
  function lfRule(heads, rows, f, pk) {   // localFilter as a rule for every row: a filter whose names don't fit the first rows at all is left to vWork, as there
    var F = [], notes = [];
    Object.keys(LCOL).forEach(function (k) {
      var W2 = wants(f, k), fn, ci, wn, m = {}; if (!W2.length) return;
      if (k === "product") { fn = mdKeep(heads, W2, pk); if (!fn) return void notes.push("product: no column"); }
      else { ci = heads.findIndex(function (h) { return LCOL[k].test(String(h).trim()); }); if (ci < 0) return void notes.push(k + ": no column"); wn = W2.map(nrm); fn = function (r) { var v = String(r[ci] == null ? "" : r[ci]); if (m[v] == null) { var x = nrm(v); m[v] = wn.some(function (w) { return x === w || (w.length > 3 && x.indexOf(w) >= 0); }) ? 1 : 0; } return m[v] === 1; }; if (rows.length && !rows.some(fn)) return void notes.push(k + ": no row matched " + W2.join("/")); }
      F.push(fn);
    });
    return { fn: F.length ? function (r) { return F.every(function (x) { return x(r); }); } : null, notes: notes };
  }
  function pkNew(F, heads, f, pk) { var P = W.__biPk = { id: W.__biEvdId, heads: heads, f: f, pk: pk, q: [], buf: [], nb: 0, n: 0, rm: 0, run: Promise.resolve(), lf: null }; return P; }
  function pkAdd(P, R) {   // rows in → a block of 20,000 out
    if (!P.lf) { P.lf = lfRule(P.heads, R, P.f, P.pk); } if (P.lf.fn) { var n1 = R.length; R = R.filter(P.lf.fn); P.rm += n1 - R.length; } var room = Math.max(0, ROWMAX - P.n - P.buf.length); if (R.length > room) { P.cut = (P.cut || 0) + R.length - room; R = R.slice(0, room); }   // never more than the limit (pages still on the way when it was reached)
    for (var i = 0; i < R.length; i++) P.buf.push(R[i]); if (P.buf.length >= 20000) pkCut(P);
  }
  function pkCut(P) { if (!P.buf.length) return P.run; var B = P.buf; P.buf = []; P.n += B.length; return (P.run = P.run.then(function () { return pkBlock(B, P.heads.length); }).then(function (u) { P.q.push({ i: P.nb++, b: pkB64(u), n: B.length, z: u.length }); P.nn = (P.nn || 0) + B.length; }, function (e) { P.err = String(e && e.message || e); })); }
  function pkOut(P, pct) { var L = [], z = 0; while (P.q.length && (!L.length || z < 3000000)) { var b = P.q.shift(); L.push(b); z += b.b.length; } return out({ s: "part", id: P.id, q: L[0].i, pct: pct || 50, msg: JSON.stringify({ say: "⚡ " + (P.n + P.buf.length).toLocaleString("en-IN") + " rows packed", L: L }) }); }
  W.__biEvdPk = { block: pkBlock, rule: lfRule, lims: lims, fast: function (a, b, c, d, e, g) { return startFast(a, b, c, d, e, g); }, out: function () { var P = W.__biPk; return P && P.q.length ? JSON.parse(pkOut(P)) : null; } };   // for the tests of the Inventory report tool
  // which field of vWork's answer stands under which heading of the EMI report: by the words of the field's name first (tools/pages/inc/inv-heads.js, as in the Inventory
  // report tool), proven by the rows on the screen. A field that the screen contradicts is never taken, nothing is guessed, and vWork's 1 and 0 of the two flags become Yes and No
  function evMap(heads, screen, arr) {
    var PT = {}, keys = [], A = arr.slice(0, 500), H = heads.map(function (h) { return String(h || "").trim(); }), dg = function (v) { return String(v == null ? "" : typeof v === "object" ? JSON.stringify(v) : v).replace(/\s+/g, " ").trim(); }, blank = function (s) { return /^-{1,2}$/.test(s) ? "" : s; }, get = function (o, k) { var p = PT[k], i; if (!p) return o ? o[k] : null; for (i = 0; i < p.length && o != null; i++) o = o[p[i]]; return o; };
    arr.slice(0, 80).forEach(function (o) { (function w(x, p, d) { Object.keys(x || {}).forEach(function (k) { var v = x[k], q = p.concat(k), n = q.join("."); if (v && typeof v === "object" && !Array.isArray(v) && d < 3) return w(v, q, d + 1); if (PT[n] === undefined) { PT[n] = q.length > 1 ? q : 0; keys.push(n); } }); })(o, [], 0); }); keys = keys.filter(function (k) { return !keys.some(function (z) { return z.indexOf(k + ".") === 0; }); });
    var is15 = function (k) { var n = 0, y = 0; A.forEach(function (o) { var s = dg(get(o, k)); if (s) { n++; if (/^\d{14,16}$/.test(s)) y++; } }); return n && y / n > 0.8; }, kI = keys.filter(function (k) { return /(^|\.)imei(_?1|_?no|_?code|_?num(ber)?)?$/i.test(k) && is15(k); })[0] || keys.filter(function (k) { return /imei/i.test(k) && !/2/.test(k) && is15(k); })[0] || keys.filter(is15)[0], iI = H.findIndex(function (h) { return /^imei\s*1?$/i.test(h); }), by = {}, PR = [];
    if (kI) arr.forEach(function (o) { var s = dg(get(o, kI)); if (s) (by[s] = by[s] || []).push(o); });
    var SR = screen.slice(0, 60).filter(function (r) { return r.length === H.length; }), n15 = SR.filter(function (r) { return /^\d{14,16}$/.test(dg(r[iI]).replace(/\s/g, "")); }).length; if (iI >= 0 && n15 > SR.length * 0.8) SR.forEach(function (r) { var L = by[dg(r[iI]).replace(/\D/g, "")] || [], b = null, bs = -1, tie = 0; if (L.length > 1) L.slice(0, 12).forEach(function (o) { var S = {}, n; keys.forEach(function (k) { S[dg(get(o, k))] = 1; }); n = r.filter(function (c) { return dg(c) && S[dg(c)]; }).length; if (n === bs) tie = 1; if (n > bs) { bs = n; b = o; tie = 0; } }); else b = L[0]; if (b && !tie) PR.push([r, b]); });   // a row of the screen and its row of the answer
    var nums = function (x) { return (x.match(/\d+/g) || []).map(Number); }, same = function (s, v) { if (s === v) return true; var a = s.replace(/,/g, ""), b = v.replace(/,/g, ""); if (/^-?\d+(\.\d+)?$/.test(a) && /^-?\d+(\.\d+)?$/.test(b)) return +a === +b; if (/(…|\.\.\.)$/.test(s)) { a = s.replace(/(…|\.\.\.)$/, "").trim(); return a.length > 3 && v.indexOf(a) === 0; } if (/^\d{4}[-\/.]\d{1,2}[-\/.]\d{1,2}/.test(s)) { a = nums(s); b = nums(/^\d{12,13}$/.test(v) ? fmtT(+v) : v); return b.length >= 3 && a.slice(0, b.length).join() === b.slice(0, a.length).join(); } return false; };
    var near = function (s, v) { var a = s.replace(/[^\d.]/g, ""), b = v.replace(/[^\d.]/g, ""); return (a && b && !/[a-z]{3}/i.test(v) && +a === +b) || (Math.min(s.length, v.length) > 3 && (s.toLowerCase().indexOf(v.toLowerCase()) >= 0 || v.toLowerCase().indexOf(s.toLowerCase()) >= 0)); }, code = function (v) { return /^(\d{1,3}|true|false|[A-Z][A-Z_0-9]{0,24}|[a-z]{1,3})$/.test(v); };
    var fit = function (i, k) {   // n rows agree, c contradict, x differ in a way that no code explains
      var M = {}, F1 = { n: 0, c: 0, x: 0, u: 0 }, U = {}, dif = 0; PR.forEach(function (p) { var s = blank(dg(p[0][i])), v = blank(dg(get(p[1], k))); if (!s && (!v || /^(0(\.0+)?|false|null)$/.test(v))) return; if (!s || !v) { F1.c++; return; } if (M[v] !== undefined) { if (M[v] === s) F1.n++; else F1.c++; return; } M[v] = s; F1.n++; U[s] = 1; if (!same(s, v)) { dif++; if (!near(s, v) && !code(v)) F1.x++; } }); F1.u = Object.keys(U).length; F1.m = Object.keys(M).length; F1.M = dif && F1.m <= 40 ? M : null; return F1;
    }, seen = function (i) { return PR.some(function (p) { return blank(dg(p[0][i])); }); }, bad = function (f) { return f.c > 0.1 * (f.n + f.c) || f.x > 0.1 * Math.max(1, f.m); }, like = function (h, k) { var a = h.toLowerCase().split(/[^a-z0-9]+/), b = String(k).replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase().split(/[^a-z0-9]+/); return a.filter(function (x) { return x && b.indexOf(x) >= 0; }).length; };
    var B = {}, km = H.map(function () { return null; }), wm = {}, used = {}, no = [], N, C = [], take = function (i, k, w, f) { km[i] = k; used[k] = 1; if (f && f.M) w = Object.assign({}, w || {}, f.M); if (w && Object.keys(w).some(function (v) { return w[v] !== v; }) && Object.keys(w).every(function (v) { return code(v) || w[v] === v; })) wm[k] = w; };
    IHSET("emi"); N = invHeads(keys, keys.map(function (k) { return A.map(function (o) { return dg(get(o, k)); }); }), { im: keys.indexOf(kI), heads: H.filter(function (h) { return h && h !== "#"; }) }); N.c.forEach(function (x) { B[nc(x[1])] = [keys[x[0]], x[3]]; });
    H.forEach(function (h, i) { var b = B[nc(h)], f; if (!h || h === "#" || !b || used[b[0]]) return; f = seen(i) ? fit(i, b[0]) : null; if (f && bad(f)) { no.push(h + " ≠ " + b[0]); return; } take(i, b[0], b[1], f); });
    if (PR.length > 1) { H.forEach(function (h, i) { if (!h || h === "#" || km[i] || !seen(i)) return; keys.forEach(function (k) { if (used[k]) return; var f = fit(i, k); if (f.n && !f.c && !f.x && (!f.M || f.n > f.m)) C.push({ i: i, k: k, f: f, s: f.u * 3 + f.n + like(h, k) * 2 }); }); }); C.sort(function (a, b) { return b.s - a.s; }).forEach(function (x) { if (!km[x.i] && !used[x.k]) take(x.i, x.k, null, x.f); }); }
    var hv = {}, on = {}, more = []; H.forEach(function (h, i) { on[nc(h)] = 1; if (km[i]) hv[keys.indexOf(km[i])] = h; }); invHeads(keys, keys.map(function (k) { return A.map(function (o) { return dg(get(o, k)); }); }), { im: keys.indexOf(kI), have: hv }).c.forEach(function (x) { var k = keys[x[0]], t = nc(x[1]); if (used[k] || on[t]) return; on[t] = used[k] = 1; more.push([k, x[1]]); if (x[3]) wm[k] = x[3]; });
    var kn = {}; IHEADS.forEach(function (h, i) { kn[nc(h[0])] = i + 1; }); var left = keys.filter(function (k) { return !used[k] && !/(^|\.)(id|uuid|tenant\w*|version|deleted|sort|seq|creat\w*|updat\w*|modif\w*)$/i.test(k) && A.some(function (o) { return dg(get(o, k)); }); });
    return { km: km, wm: wm, PT: PT, keys: keys, get: get, pairs: PR.length, no: no, left: left, more: more, pos: function (h) { return kn[nc(h)] || 0; }, empty: function (i) { return !left.length && !!kn[nc(H[i])]; } };   // empty = a heading without a field, because vWork has nothing in it
  }
  function tIn(t0) { var s = Math.round((Date.now() - t0) / 1000); return " · in " + (s >= 60 ? Math.floor(s / 60) + " min " + s % 60 + " s" : s + " s"); }
  function startFast(heads, screen, f, scrTot, cf, pk) {
    var rq0 = W.__biEvdReq, rq = !f.from && !f.to && (f.imeis || []).length ? noDates(rq0) : fixDates(rq0, f.from, f.to), chg = rq !== rq0 && (rq.body !== rq0.body || rq.url !== rq0.url); if (!chg) rq = rq0; var F = W.__biEvdFast = { on: 1, done: 0, err: "", rows: [], heads: heads, total: chg ? -1 : rq0.total, got: 0, dateFix: chg, t0: Date.now() };
    var SZ = ROWMAX > FULLMAX ? 5000 : 2000, PAR = ROWMAX > FULLMAX ? 16 : 8, pages = {}, size = 0, km = null, cols = null;
    var MP = null, CF = null, toRows = function (arr, J) { if (!CF || CF.c !== cols || CF.n !== cols.length) { CF = cols.map(function (k) { return k ? [k, !!MP.PT[k], MP.wm[k], /time|date/i.test(k)] : null; }); CF.c = cols; CF.n = cols.length; }   // ⚡ per column, once
      var n = arr.length, nc = CF.length, R = new Array(n), i, j, q, o, c, v, w, x, JL = J ? J.length : nc; for (i = 0; i < n; i++) { o = arr[i]; x = new Array(nc); if (J) x.fill(""); for (q = 0; q < JL; q++) { j = J ? J[q] : q; c = CF[j]; if (!c) { x[j] = ""; continue; } v = c[1] ? MP.get(o, c[0]) : o ? o[c[0]] : ""; w = c[2]; if (w && v != null && w[v] !== undefined) { x[j] = w[v]; continue; } if (c[3] && /^\d{12,13}$/.test(String(v))) v = fmtT(+v); x[j] = typeof v === "string" ? v : primV(v); } R[i] = x; } return R; };
    callList(rq, 1, SZ).catch(function () { SZ = SZ > 2000 ? 2000 : 1000; return callList(rq, 1, SZ); }).catch(function (e) { if (SZ === 1000) throw e; SZ = 1000; return callList(rq, 1, SZ); }).then(function (a) {
      if (!a.arr.length) { F.err = "empty"; return; }
      var tot = a.total > 0 ? a.total : rq0.total > 0 ? rq0.total : -1; if (a.arr.length < SZ && (tot > a.arr.length || (tot < 0 && scrTot > a.arr.length))) SZ = a.arr.length;
      if (tot < 0 && scrTot > 0 && !chg) tot = scrTot; if (tot < 0 && !(scrTot > 0) && a.arr.length < SZ && a.arr.length >= 500 && a.arr.length % 100 === 0) SZ = a.arr.length;   // no total: a round short page is vWork's own page cap   // “In total 27809 items” on the screen
      MP = evMap(heads, screen, a.arr); km = MP.km; F.keys = MP.keys; F.map = { pairs: MP.pairs, no: MP.no, left: MP.left.slice(0, 12) };
      // the screen's columns first (with their vWork titles), then every other field vWork sent
      cols = []; var hd = [], used = {};
      heads.forEach(function (h, i) { var k = km[i]; if (!h || h === "#" || (k && used[k])) return; if (!k && !MP.empty(i)) return; if (k) used[k] = 1; cols.push(k || ""); hd.push(h); }); if (MP.more.length) { MP.more.forEach(function (x) { used[x[0]] = 1; cols.push(x[0]); hd.push(x[1]); }); if (hd.every(MP.pos)) { var OR = hd.map(function (h, i) { return [MP.pos(h), cols[i], h]; }).sort(function (x, y) { return x[0] - y[0]; }); cols = OR.map(function (x) { return x[1]; }); hd = OR.map(function (x) { return x[2]; }); } }
      F.keys.forEach(function (k) { if (!used[k] && cols.length < 90 && a.arr.slice(0, 40).some(function (o) { var v = MP.get(o, k); return v != null && v !== ""; })) { used[k] = 1; cols.push(k); hd.push(k); } });
      F.heads = hd; F.total = tot; var KP = keepOf(hd, f, cf, pk), G = ROWMAX > FULLMAX ? sumNew(hd, toRows(a.arr)) : null, kept = 0; F.kn = 0; if (KP) F.kp = KP.names; var KR = function (arr) { var R1 = toRows(arr, !KP && !PK && G && kept >= FULLMAX ? sumCols(G) : null);   /* ⚡ summary columns only */ if (KP) R1 = R1.filter(KP.fn); F.kn += R1.length; return R1; };
      var PK = PACK ? pkNew(F, hd, f, pk) : null, end = function () { if (!PK) { F.done = 1; return; } pkCut(PK).then(function () { F.got -= PK.cut || 0; F.pk = { nb: PK.nb, n: PK.n, g: F.got, rm: PK.rm, notes: PK.lf ? PK.lf.notes : [], err: PK.err || "" }; F.done = 1; }); };
      var take = function (pg, arr) { var R0 = KR(arr); if (PK) return pkAdd(PK, R0); if (G) sumAdd(G, R0); if (kept < FULLMAX) { pages[pg] = R0; kept += R0.length; size += JSON.stringify(R0).length; } };
      take(1, a.arr); F.got = a.arr.length;
      // vWork answers at most ~50,000 rows for one query: a long period is read one day at a time (then half-days are not needed — one day is far below that)
      var days = function (a1, b1) { var L = [], d = Date.parse(a1 + "T00:00:00Z"), e = Date.parse(b1 + "T00:00:00Z"); if (!(d <= e)) return L; for (; d <= e && L.length < 400; d += 864e5) L.push(new Date(d).toISOString().slice(0, 10)); return L; };
      var DL = G && f.from && f.to ? days(f.from, f.to) : [], dayRq = DL.length > 1 && (tot < 0 || tot >= 45000) ? DL.map(function (d) { var r1 = fixDates(rq0, d, d); return r1 !== rq0 && String(r1.body || "").concat(" ", r1.url).replace(/%2F/gi, "/").replace(/[\/.]/g, "-").indexOf(d) >= 0 ? r1 : null; }) : [];   // the day that vWork shows by itself (yesterday) looks unchanged: it counts too
      if (dayRq.length && dayRq.every(Boolean)) {
        F.byDay = 1; F.days = DL.length; F.dayN = 1; F.day = DL[0]; F.capDays = []; F.got = 0; F.kn = 0; pages = {}; kept = 0; size = 0; if (PK) PK = pkNew(F, hd, f, pk); G = sumNew(hd, toRows(a.arr)); F.total = tot > 0 ? tot : -1; var P0 = [];
        var take2 = function (arr) { var R0 = KR(arr); if (PK) return pkAdd(PK, R0); sumAdd(G, R0); if (kept < FULLMAX) { P0.push(R0); kept += R0.length; } };
        // ⚡ several days at once (up to 4 open, 16 calls in all); the pages of each day go in in their own order, the days in date order
        var ent = function (day, a1, b1, r1) { return { day: day, a: a1, b: b1, rq: r1, N: -1, nx: 2, got: 0, ord: {}, fl: 0, lv: 0, dt: -1, sz: SZ, f1: "" }; }, DS = DL.map(function (d, i) { return ent(d, 0, 86399, dayRq[i]); }), op = 0, em = 0, lv3 = 0, fin3 = 0, PAR3 = 16;
        var HT = /\d{4}[-\/]\d{2}[-\/]\d{2}[ T]\d{2}:\d{2}/.test(String(rq0.body || "") + " " + rq0.url), hms = function (x) { return [x / 3600 | 0, x / 60 % 60 | 0, x % 60].map(function (v) { return v < 10 ? "0" + v : "" + v; }).join(":"); };   // vWork stops at 50,000 per query: a bigger day is read in slices of hours (when its request carries times)
        var finD = function () { if (fin3) return; fin3 = 1; for (var e = em; e < op; e++) { var d = DS[e]; Object.keys(d.ord).map(Number).sort(function (x, y) { return x - y; }).forEach(function (q) { if (q > d.fl && d.ord[q]) take2(d.ord[q]); }); }
          var L = []; for (var q = 0; q < P0.length; q++) L = L.concat(P0[q]); if (L.length > FULLMAX) L = L.slice(0, FULLMAX); F.rows = L; if (!PK && F.kn > L.length) F.sum = sumOut(G); F.total = F.got; if (F.got >= ROWMAX && em < DS.length) F.trunc = 1; end(); };
        var out3 = function () { while (em < DS.length) { var d = DS[em]; while (d.ord[d.fl + 1]) { d.fl++; take2(d.ord[d.fl]); d.ord[d.fl] = null; } if (!(d.N >= 0 && d.fl >= d.N && !d.lv)) break; if (!d.cut && (d.dt > d.got || d.got >= 45000) && d.got % 1000 === 0 && d.got) F.capDays.push(d.day + (d.b - d.a < 86399 ? " " + hms(d.a) + "–" + hms(d.b) : "")); em++; var nd = DS[Math.min(DS.length - 1, em)].day; F.dayN = Math.max(F.dayN, DL.indexOf(nd) + 1); F.day = nd; } };
        var get3 = function (di, pg) { var d = DS[di], tr = 0; lv3++; d.lv++; var go = function () { callList(d.rq, pg, pg === 1 ? SZ : d.sz).then(function (b) {
            lv3--; d.lv--;
            if (pg === 1) { d.dt = b.total > 0 ? b.total : -1; d.sz = b.arr.length < SZ && d.dt > b.arr.length ? b.arr.length : SZ; d.N = !b.arr.length ? 0 : d.dt > 0 ? Math.ceil(d.dt / d.sz) : b.arr.length < d.sz ? 1 : 2000; d.f1 = JSON.stringify(b.arr[0] || {});
              if (d.dt > 48000 && HT && d.b - d.a >= 300) { var k = Math.ceil(d.dt / 40000), w = (d.b - d.a + 1) / k, add = []; for (var q = 0; q < k && add; q++) { var a2 = d.a + Math.round(q * w), b2 = q === k - 1 ? d.b : d.a + Math.round((q + 1) * w) - 1, r2 = fixDates(rq0, d.day, d.day, [hms(a2), hms(b2)]); if (r2 === rq0 || String(r2.body || "").concat(r2.url).indexOf(hms(a2).slice(0, 5)) < 0) add = null; else add.push(ent(d.day, a2, b2, r2)); } if (add) { DS.splice.apply(DS, [op, 0].concat(add)); d.N = 0; d.cut = 1; b.arr = []; } } }
            else if (pg === 2 && b.arr.length && JSON.stringify(b.arr[0]) === d.f1) { d.N = 1; b.arr = []; }   // vWork ignores the page number
            else if (d.dt <= 0 && b.arr.length < d.sz) d.N = Math.min(d.N, b.arr.length ? pg : pg - 1);   // the last page
            if (pg === 1 || pg <= d.N) { d.ord[pg] = b.arr; F.got += b.arr.length; d.got += b.arr.length; }
            out3(); pump3(); }, function () { if (++tr < 3 && !F.stop) return setTimeout(go, 800 * tr); lv3--; d.lv--; F.miss = (F.miss || 0) + 1; if (pg === 1) d.N = 0; else d.ord[pg] = []; out3(); pump3(); }); }; go(); };
        var pump3 = function () {
          while (lv3 < PAR3 && !F.stop && F.got < ROWMAX && !fin3) { var jb = null; for (var di = em; di < op && !jb; di++) { var d = DS[di]; if (d.N >= 0 && d.nx <= d.N) jb = [di, d.nx++]; } if (!jb && op < DS.length && op - em < 4) jb = [op++, 1]; if (!jb) break; get3(jb[0], jb[1]); }
          if (!lv3 && (em >= DS.length || F.stop || F.got >= ROWMAX)) finD();
        };
        return pump3();
      }
      var N = tot > 0 ? Math.ceil(Math.min(tot, ROWMAX) / SZ) : (a.arr.length < SZ ? 1 : Math.ceil(ROWMAX / SZ) + 1), next = 2, live = 0, first = JSON.stringify(a.arr[0] || {});   // unknown total: until a short page
      var finish = function () { var L = []; for (var p = 1; p <= N; p++) if (pages[p]) L = L.concat(pages[p]); if (L.length > FULLMAX) L = L.slice(0, FULLMAX); F.rows = L; if (!PK && G && F.kn > L.length) F.sum = sumOut(G); if (F.got >= ROWMAX && (tot < 0 || tot > F.got)) F.trunc = 1; end(); };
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
  var MDC = [/^product\s*name$|^sku\s*name$|^product\s*\(sku\)$/i, /^model\s*series$/i, /^model(\s*name)?$/i, /^product\s*series$/i];
  function mdKeep(heads, W2, pk) {   // → fn(row): does the row belong to one of the wanted models?
    var C = MDC.map(function (re) { return heads.findIndex(function (h) { return re.test(String(h).trim()); }); }).filter(function (i) { return i >= 0; }), memo = {}, lv = {}; if (!C.length) return null; (pk || []).forEach(function (r) { if (r.of) lv[r.w] = r.lv; });
    return function (r) { var k = "", i; for (i = 0; i < C.length; i++) k += "\u0001" + (r[C[i]] == null ? "" : r[C[i]]); if (memo[k] == null) memo[k] = W2.some(function (w) { return C.some(function (c, j) { return mdFit(r[c], w) <= Math.max(j ? 1 : 2, lv[w] || 0); }); }) ? 1 : 0; return memo[k] === 1; };
  }
  function keepOf(heads, f, cf, pk) {   // the filters that vWork's screen didn't take, as a rule for the rows → { fn, names } or null
    var miss = {}, F = [], names = []; (cf || []).forEach(function (c) { miss[String(c).split(":")[0].trim().toLowerCase()] = 1; }); Object.keys(LCOL).forEach(function (k) {
      var W2 = wants(f, k), fn, ci, wn, m1 = {}; if (!miss[k] || !W2.length) return; if (k === "product") fn = mdKeep(heads, W2, pk); else { ci = heads.findIndex(function (h) { return LCOL[k].test(String(h).trim()); }); wn = W2.map(nrm); if (ci >= 0) fn = function (r) { var v = String(r[ci] == null ? "" : r[ci]); if (m1[v] == null) m1[v] = wn.some(function (w) { var x = nrm(v); return x === w || (w.length > 3 && x.indexOf(w) >= 0); }) ? 1 : 0; return m1[v] === 1; }; } if (fn) { F.push(fn); names.push(k); } });
    return F.length ? { fn: function (r) { return F.every(function (x) { return x(r); }); }, names: names } : null;
  }
  var LCOL = { company: /^(company|company\s*name|companyname|state\s*company)$/i, finance: /^(finance\s*company|finance|financename|financecompany|finance\s*name)$/i, ageing: /late\s*activation\s*ageing|ageing/i,
    late: /^(late\s*activation|lateactivation|lateflag|late\s*flag)$/i, pre: /^(pre\s*activation|preactivation|preflag|pre\s*flag)$/i, agent: /^(agent\s*code|agent\s*name|agentcode|agentname|agent)$/i, channel: /retailer\s*channel|channel\s*type|channeltype/i, product: /^(model|product\s*name|productname|model\s*name|modelname|product)$/i };
  function localFilter(heads, rows, f, pk) {
    var notes = [];
    Object.keys(LCOL).forEach(function (k) {
      var W2 = wants(f, k); if (!W2.length) return;
      if (k === "product") { var mk = mdKeep(heads, W2, pk), k2 = mk ? rows.filter(mk) : []; if (!mk) notes.push("product: no column"); else if (k2.length < rows.length) { notes.push("product: " + (rows.length - k2.length) + " rows of other models removed"); rows = k2; } return; }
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
  // ---------- pressing like a mouse or a finger: every event a browser sends, with its place on the screen, given to what really lies there.
  // Boxes and lists of vWork that open or show their ✕ “when the mouse comes in” listen on a frame further out, and such an event doesn't travel up by itself.
  function smallFrame(e) { for (var k = 0; k < 6 && e.parentElement; k++) { var q = e.parentElement.getBoundingClientRect(); if (q.height > 100 || q.width > 520 || e.parentElement === e.ownerDocument.body) break; e = e.parentElement; } return e; }
  function midOf(e) { var r = e.getBoundingClientRect(), w = (e.ownerDocument.defaultView || W).innerWidth || 1200, a = Math.max(r.left, 0), b = Math.min(r.right, w); return b > a ? { x: (a + b) / 2, y: (r.top + r.bottom) / 2 } : { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 }; }
  function lies(e, p) { var t = null; try { t = e.ownerDocument.elementFromPoint(p.x, p.y); } catch (x) { } return t && (t === e || t.contains(e) || smallFrame(e).contains(t)) ? t : e; }
  function fire(e, t, p) {
    var w = e.ownerDocument.defaultView || W, dn = /down|start/.test(t), o = { bubbles: !/enter$/.test(t), cancelable: true, composed: true, view: w, clientX: p.x, clientY: p.y, screenX: p.x, screenY: p.y, button: 0, buttons: dn ? 1 : 0, detail: /^(click|mousedown|mouseup)$/.test(t) ? 1 : 0 }, ev;
    try {
      if (/^touch/.test(t)) { if (!w.TouchEvent || !w.Touch) return true; var th = new w.Touch({ identifier: 1, target: e, clientX: p.x, clientY: p.y, screenX: p.x, screenY: p.y, pageX: p.x + (w.scrollX || 0), pageY: p.y + (w.scrollY || 0), radiusX: 1, radiusY: 1, force: 0.5 }); ev = new w.TouchEvent(t, { bubbles: true, cancelable: true, composed: true, view: w, touches: dn ? [th] : [], targetTouches: dn ? [th] : [], changedTouches: [th] }); }
      else if (/^(pointer|click)/.test(t) && w.PointerEvent) { o.pointerId = 1; o.pointerType = p.touch ? "touch" : "mouse"; o.isPrimary = true; o.width = o.height = 1; o.pressure = dn ? 0.5 : 0; ev = new w.PointerEvent(t, o); }
      else ev = new w.MouseEvent(t, o);
      return e.dispatchEvent(ev);
    } catch (x) { return true; }
  }
  function overIt(e, p) { var P = [], x = e; p = p || midOf(e); while (x && x.nodeType === 1) { P.unshift(x); x = x.parentElement; } fire(e, "pointerover", p); P.forEach(function (y) { fire(y, "pointerenter", p); }); fire(e, "mouseover", p); P.forEach(function (y) { fire(y, "mouseenter", p); }); fire(e, "pointermove", p); fire(e, "mousemove", p); }
  function shut(e) {   // in the page, but not shown or not pressable: such a ✕ only comes up under a real mouse. It still takes a press that is given to it directly
    var r = e.getBoundingClientRect(), s = null; if (!(r.width > 0 && r.height > 0)) return true; try { s = e.ownerDocument.defaultView.getComputedStyle(e); } catch (x) { } return !!s && (s.visibility === "hidden" || +s.opacity < 0.05 || s.pointerEvents === "none");
  }
  function hidSigns(b) {   // the small hidden things of a box: one of them is the ✕
    return [].filter.call(b.querySelectorAll("*"), function (x) { return !/^(input|textarea|option|style|script|path|use|g|br)$/i.test(x.tagName) && shut(x) && x.children.length < 3 && String(x.textContent || "").trim().length < 2 && !x.querySelector("input,textarea,table,li") && (x.parentElement === b || !shut(x.parentElement)); }).slice(0, 4);
  }
  function pressIt(e, how) {   // how: "over" (mouse over it only) · "mouse" · "touch" · "self" (on this frame itself)
    var q = e, p, t, ok, f; while (q.parentElement && !(q.getBoundingClientRect().width > 0)) q = q.parentElement; p = midOf(q); t = how === "self" || shut(e) ? e : lies(e, p); p.touch = how === "touch"; if (how === "touch") { fire(t, "pointerover", p); fire(t, "pointerdown", p); fire(t, "touchstart", p); fire(t, "pointerup", p); fire(t, "touchend", p); }
    overIt(t, p); if (how === "over") return; if (how !== "touch") fire(t, "pointerdown", p); ok = fire(t, "mousedown", p); f = ok !== false && t.closest && t.closest("input,textarea,button,a[href],[tabindex],[contenteditable=true]"); if (f) try { f.focus({ preventScroll: true }); } catch (x) { }
    if (how !== "touch") fire(t, "pointerup", p); fire(t, "mouseup", p); fire(t, "click", p);
  }
  function endSign(b) { var R = b.getBoundingClientRect(), t = null; try { t = b.ownerDocument.elementFromPoint(R.right - Math.min(15, R.width * 0.12), (R.top + R.bottom) / 2); } catch (x) { } return t && t !== b && b.contains(t) && !/^(INPUT|TEXTAREA)$/.test(t.tagName) && t.getBoundingClientRect().width < 60 ? t : null; }   // the calendar or arrow at the right end of a box: it turns into the ✕ while the mouse is over the box
  function signOf(b) { for (var r = b, k = 0; r && k < 3; k++, r = r.parentElement) { if (k && ([].filter.call(r.querySelectorAll("input"), vis).length > 2 || r.getBoundingClientRect().height > 64)) break; var s = endSign(r); if (s) return s; } return null; }
  function resetBtn(near) { var L = [].filter.call(qa("button,[role=button],[class*=btn]"), function (b) { return vis(b) && /^(reset|重置)$/i.test(txt(b)); }), q = qBtn(near); L = L.filter(function (b) { return !L.some(function (o) { return o !== b && o.contains(b); }); }); if (L.length > 1 && q) { var r = q.getBoundingClientRect(), d = function (b) { var x = b.getBoundingClientRect(); return Math.abs(x.top - r.top) * 3 + Math.abs(x.left - r.left); }; L.sort(function (a, b) { return d(a) - d(b); }); } return L[0] || null; }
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
    var full = function () { var Q = periodBox(); return !!Q && Q.ins.some(function (i) { return String(i.value || "").trim(); }); };
    if (!full()) { if (n > 1) esc0(); return "ok"; }
    if (n > 9) return "fail";
    var r = P.root, N = null, c = signOf(P.root); overIt(c || P.ins[P.ins.length - 1]);
    for (var k = 0; k < 3 && r && !N; k++, r = r.parentElement) { if ([].filter.call(r.querySelectorAll("input"), vis).length > 2) break; var L = [].slice.call(r.querySelectorAll("[class*=clear]:not([class*=clearable]),[class*=close-icon],[class*=icon-close],[aria-label*=clear],[aria-label*=close]")).filter(function (x) { return !x.querySelector("input"); }); N = L.filter(vis)[0] || L[0]; }
    if (n <= 5) {   // the ✕ by its name, shown or hidden · the calendar sign, which is the ✕ while the mouse is over the box · small hidden things · like a finger
      if (n === 1 && !N) return "wait"; if (n === 3 && !N) hidSigns(P.root).some(function (x) { pressIt(x); return !full(); }); c = n === 1 || n === 4 ? N || signOf(P.root) : signOf(P.root) || N; if (c && full()) pressIt(c, n > 3 ? "touch" : "mouse");
      setTimeout(function () { if (!full() || n > 1) esc0(); }, 120); return "wait";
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
  /*@@IMS*/
  var IR = {
    f: { lab: "Factory report", app: /^factory$/i, sec: /^report$/i, menu: /^indian\s*imei/i },
    i: { lab: "Inventory management", app: /^inventory\s*management$/i, sec: /^warehouse$/i, menu: /^string\s*query$/i },
    v: { lab: "EMI validation detail", app: /^emi\s*mgmt$/i, sec: null, grp: /^affordability\s*mgmt$/i, menu: /^emi\s*validation\s*det(ail)?s?\.*…?$/i },
    l: { lab: "EMI API log", app: /^emi\s*mgmt$/i, sec: null, grp: /^emi\s*configuration$/i, menu: /^emi\s*log$/i },
    t: { lab: "Agent Level 1 transfer", app: /^agent\s*level\s*(1|i)\s*tran/i, sec: /^distribution$/i, menu: /^(generation|first|1st)\b/i, auto: 1 }   // 🚚 its first list opens by itself
  };
  var IM15 = /^\d{15}$/, IMMASK = /^\d{3,9}\*{2,9}\d{2,8}$/, COKEY = /comp|org|tenant|corp|agency|agent|branch|platf|belong|subsid|cid$/i, SECRETH = /token|auth|cookie|sign|ticket|session|passw|secret|nonce|timestamp|trace|csrf|xsrf/i;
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
  var TKW = null, WK = []; W.__biImsWake = function () { WK.splice(0).forEach(function (f) { f(); }); };
  function sleep(ms) {
    if (!D0.hidden) return new Promise(function (r) { setTimeout(r, ms); });
    if (TKW === null) { try { var wk = new Worker(URL.createObjectURL(new Blob(["onmessage=function(e){setTimeout(function(){postMessage(e.data[0])},e.data[1])}"], { type: "text/javascript" }))), wt = {}, wi = 0; wk.onmessage = function (e) { var f = wt[e.data]; delete wt[e.data]; if (f) f(); }; TKW = function (t) { return new Promise(function (r) { var i = ++wi, done = 0, f = function () { if (!done) { done = 1; delete wt[i]; r(); } }; wt[i] = f; wk.postMessage([i, t]); setTimeout(f, t + 1500); }); }; } catch (e) { TKW = false; } }
    return TKW ? TKW(ms) : new Promise(function (r) { setTimeout(r, ms); });
  }
  async function until(fn, ms, step) {   // the first true answer of fn, or null after ms
    var t0 = Date.now(), v; for (;;) { try { v = fn(); } catch (e) { v = null; } if (v) return v; if (W.__biImsE && W.__biImsE.login) t0 = Date.now(); if (Date.now() - t0 >= ms) return null; if (W.__biImsE && W.__biImsE.stop) throw "stop"; await new Promise(function (r) { var d = 0, go = function () { if (!d) { d = 1; r(); } }; WK.push(go); sleep(step || 70).then(go); }); }
  }
  function nc(s) { return String(s == null ? "" : s).toLowerCase().replace(/[^a-z0-9]/g, ""); }
  function pj(t) { try { return JSON.parse(t); } catch (e) { return null; } }
  function prim(v) { return v == null || typeof v !== "object"; }
  function at(o, p) { return (p || []).reduce(function (x, k) { return x == null ? undefined : x[k]; }, o); }
  function setAt(o, p, v) { var x = o; for (var i = 0; i < p.length - 1; i++) { if (x[p[i]] == null || typeof x[p[i]] !== "object") return false; x = x[p[i]]; } x[p[p.length - 1]] = v; return true; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  var SNX = {}, SNN = 0;
  function snAdd(L) { (L || []).forEach(function (x) { if (isSN(x) && !SNX[x]) { SNX[x] = 1; SNN++; } }); }
  function codeX(s) { return String(s == null ? "" : s).replace(/[^A-Za-z0-9]/g, "").toUpperCase(); }
  function isCode(x) { return IM15.test(x || "") || isSN(x); }
  function isNo(v) { v = String(v == null ? "" : v).trim(); if (IM15.test(v) || IMMASK.test(v)) return true; if (!SNN || v.length < 6 || v.length > 30) return false; v = v.toUpperCase(); return SNX[v] === 1 || (v.indexOf("*") > 2 && Object.keys(SNX).some(function (x) { return maskEq(v, x); })); }
  function nW(L) { var s = L.filter(isSN).length, n = L.length; return n + " " + (!s ? "IMEI" : s === n ? "serial number" : "number") + (n === 1 ? "" : "s"); }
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
  function finder(L) {
    var S = {}, by = {}; L.forEach(function (x) { S[x] = 1; });
    return function (m) { m = String(m == null ? "" : m).replace(/\s/g, "").toUpperCase(); if (S[m]) return [m]; var a = m.indexOf("*"); if (a < 3) return []; var b = m.length - 1 - m.lastIndexOf("*"), k = a + "," + b + "," + m.length; if (!by[k]) { by[k] = {}; L.forEach(function (x) { if (x.length !== m.length) return; var q = x.slice(0, a) + "|" + x.slice(x.length - b); (by[k][q] = by[k][q] || []).push(x); }); } return (by[k][m.slice(0, a) + "|" + m.slice(m.length - b)] || []).filter(function (x) { return maskEq(m, x); }); };
  }
  function whose(o, tp, FI, both) {
    var a = FI(at(o, String(tp.im).split("."))), b = tp.im2 && (both || !a.length) ? FI(at(o, String(tp.im2).split("."))) : []; if (a.length || b.length) return both ? a.concat(b) : a.length ? a : b;
    if (!SNN || !o || typeof o !== "object") return []; var r = []; Object.keys(o).some(function (k) { var v = o[k]; if (!prim(v) || v == null || String(v).length < 6) return false; r = FI(v).filter(isSN); return r.length > 0; }); return r;
  }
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
  function logCols(C, arr, D) {
    var K = {}, ks, f = function (re, no) { return ks.filter(function (k) { return re.test(k) && !(no && no.test(k)); })[0] || ""; }, kq, kr, kt, ka, off = null, si, c; arr.slice(0, 60).forEach(function (o) { Object.keys(o || {}).forEach(function (k) { K[k] = 1; }); }); ks = Object.keys(K);
    kq = f(/^req(uest)?_?(param|body|data|content|json|info|msg|message)/i) || f(/req.*param|^request$/i); kr = f(/^res(p|ponse)?_?(param|body|data|content|json|info|msg|message)/i) || f(/res.*param|^response$/i); kt = f(/^req(uest)?_?(time|date)$/i) || f(/^create[d_]*(time|date)$/i); ka = f(/^res(p|ponse)?_?(time|date)$|^rsp_?time$/i);
    C.forEach(function (x) { if (/^request\s*param/i.test(x[0])) { x[1] = kq || x[1]; x[2] = "j"; x[3] = 0; } else if (/^response\s*param/i.test(x[0])) { x[1] = kr || x[1]; x[2] = "j"; x[3] = 0; } else if (/^imei$/i.test(x[0])) { x[2] = ""; x[3] = 0; } });
    c = C.filter(function (x) { return /^request\s*time$/i.test(x[0]); })[0]; if (!c) return; if (!c[1]) c[1] = kt; if (!c[1]) return; si = D.heads.findIndex(function (h) { return /^request\s*time$/i.test(h); });
    if (si >= 0) (D.rows || []).some(function (r, i) { var a = arr[i] ? utcN(arr[i][c[1]]) : NaN, b = utcN(r[si]); if (isNaN(a) || isNaN(b)) return false; var q = Math.round((b - a) / 6e4); if (Math.abs(q) > 870 || q % 15 || Math.abs(b - a - q * 6e4) > 1500) return false; off = q; return true; });
    var s0 = String((arr[0] || {})[c[1]] || ""); if (off == null) off = /^(z-?\d+)$/.test(c[2] || "") ? +c[2].slice(1) : /^\d{10,13}$|(z|[+-]00:?00)$/i.test(s0) ? 330 : 0; c[2] = "z" + off; c[3] = 0;
    if (ka && ka !== c[1] && !C.some(function (x) { return x[1] === ka; })) C.push(["Answer after (s)", ka, "w" + c[1], 0]);
  }
  var PWX = "(?:pass_?word|passwd|pwd|str_?pwd|secret|secret_?key|client_?secret|access_?token|app_?key)", PWA = new RegExp('("' + PWX + '"\\s*:\\s*")((?:[^"\\\\]|\\\\.)*)(")', "gi"), PWB = new RegExp('(\\\\+"' + PWX + '\\\\+"\\s*:\\s*\\\\+")(.*?)(\\\\+")(?=\\s*[,}\\]])', "gi"), PWC = new RegExp("(\\b" + PWX + "=)[^&\\s\"',}]+", "gi");
  function hideP(s) { return s.length > 10 && /pass|pwd|secret|token|app_?key/i.test(s) ? s.replace(PWA, function (m, a, b, c) { return b ? a + "••••••" + c : m; }).replace(PWB, function (m, a, b, c) { return b ? a + "••••••" + c : m; }).replace(PWC, "$1••••••") : s; }
  function shown(o, c, U) { return hideP(shown0(o, c, U)); }
  var STH = /^(business|background)\s*status$/i, STC = /^(\d{1,3}|[A-Z]+(_[A-Z]+)+|[A-Z]{4,})$/;   // a status that is only a code: its word is looked up on the screen once
  function shown0(o, c, U) {   // one cell as vWork shows it
    if (!c[1]) return ""; var v = c[1] in o ? o[c[1]] : at(o, String(c[1]).split(".")); if (v == null) return ""; if (c[2] === "j") return typeof v === "object" ? JSON.stringify(v) : String(v).trim(); if (c[2] && c[2].charAt(0) === "w") { var w1 = utcN(o[c[2].slice(1)]), w2 = utcN(v); return w2 >= w1 && w2 - w1 < 36e5 ? String(+((w2 - w1) / 1000).toFixed(3)) : ""; } if (typeof v === "object") return Array.isArray(v) ? v.filter(prim).join(", ") : ""; var s = String(v).trim();
    if (c[3]) { if (c[3][s] != null) return c[3][s]; if (s && U && /^[A-Z0-9_]{1,24}$/i.test(s) && !/\s/.test(s)) { U.n++; U.k = (U.k || "") + c[0] + "=" + s + ";"; } return s; } if (U && U.st && STH.test(c[0]) && STC.test(s)) { U.n++; U.k = (U.k || "") + c[0] + "=" + s + ";"; return s; }
    if (c[2]) { var d = dshow(v, c[2]); if (d) return d; } if (/^\d{12,13}$/.test(s) && /time|date/i.test(c[0] + c[1])) return dshow(v, /time/i.test(c[0]) ? "m/" : "d/") || s; return s;
  }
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
  async function realTap(el) {
    var E = W.__biImsE, d = el && el.ownerDocument, r, v = W.visualViewport, x, y, w, n; if (!E || !E.tapOk || !d) return false; r = el.getBoundingClientRect(); var p = midOf(el), hit = d.elementFromPoint(p.x, p.y); x = p.x; y = p.y; if (!hit || !(el.contains(hit) || smallFrame(el).contains(hit))) return false;   // never anywhere else
    try { for (w = d.defaultView; w && w !== W; w = w.parent) { var f = w.frameElement.getBoundingClientRect(); x += f.left; y += f.top; } } catch (e) { return false; }
    var vw = v ? v.width : W.innerWidth, vh = v ? v.height : W.innerHeight; x = (x - (v ? v.offsetLeft : 0)) / vw; y -= v ? v.offsetTop : 0; if (!(r.width > 0 && x > 0.002 && x < 0.998 && y > 1 && y < vh - 1)) return false;
    n = E.tapN = (E.tapN || 0) + 1; E.tap = { n: n, x: +x.toFixed(5), yw: +(y / vw).toFixed(5) }; var ok = await until(function () { return (W.__biTapped || 0) >= n; }, 6000, 40); E.tap = null; return !!ok;
  }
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
  async function settle(tp, P, L, cx) {
    var miss = P.odd ? L.filter(function (x) { return !P.hit[x]; }) : [], alone = P.amb.slice(0, 400), od = {}, nOd = (P.od || []).length; if (!miss.length && !alone.length) return P;
    if (miss.length > 1) { var D8 = P.od.filter(function (x) { return IM15.test(x); }), far = function (x) { return IM15.test(x) ? D8.reduce(function (m, y) { return y.slice(0, 8) === x.slice(0, 8) ? Math.min(m, Math.abs(y.slice(8, 14) - x.slice(8, 14))) : m; }, 1e7) : 1e7; }; miss = miss.map(function (x) { return [x, far(x)]; }).sort(function (p, q) { return p[1] - q[1]; }).slice(0, 40).map(function (p) { return p[0]; }); }   // the two numbers of a phone lie side by side: the nearest are asked first, and it ends when every such row has found its number
    if (alone.length) P.rows = P.rows.filter(function (r) { return alone.indexOf(r.im) < 0; }); var im = String(tp.im).split(".");
    await pool(alone.concat(miss), 4, async function (x) { if (P.odd && alone.indexOf(x) < 0 && Object.keys(od).length >= nOd) return; var B = await askDirect(tp, [x], cx), ims = {}; B.forEach(function (o) { ims[String(at(o, im))] = 1; }); if (alone.indexOf(x) < 0) P.od.forEach(function (y) { if (ims[y]) od[y] = 1; }); var one = Object.keys(ims).length === 1, own = pack(tp, B, [x]); if (own.rows.length) { P.rows = P.rows.concat(own.rows); P.hit[x] = 1; } else if (one && B.length) { B.forEach(function (o) { var U = { n: 0 }; P.rows.push({ im: x, v: tp.cols.map(function (c) { return shown(o, c, U); }), alt: Object.keys(ims)[0] }); }); P.hit[x] = 1; } });
    P.amb = []; return P;
  }
  function vowTp(tp) { var bad = false; leafs(/^\s*[\[{]/.test(tp.b || "") ? pj(tp.b) : {}).forEach(function (x) { if (SECRETH.test(String(x[0][x[0].length - 1])) && x[1].length >= 16) bad = true; }); (tp.b + "&" + (tp.p.split("?")[1] || "")).split("&").forEach(function (p) { var i = p.indexOf("="); if (i > 0 && i < 40 && SECRETH.test(p.slice(0, i)) && p.length - i > 16) bad = true; }); return bad ? null : tp; }   // a question that carries a login token is never kept
  function isDL(l) { return /date|period|time$/i.test(l); }   // a filter that holds a date
  async function repWork(T, say) {
    imsHooks(); W.__biCut = null; snAdd(T.imeis); if (T.ctl) snAdd([T.ctl]); if (!T.direct) W.__biRep = T.rep; var rep = T.rep, L = T.imeis, tp = T.tpl && T.tpl.v === 3 && T.tpl.cols ? T.tpl : null, keep = null, left = [], lab = IR[rep].lab;
    if (tp && !T.slow && tp.o === location.origin) {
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
  function imwRun(T) {
    var S = W.__biImw; if (!S || S.id !== T.id) { W.__biImsOn = 1; imsHooks(); if (!onRep(T.rep)) return out({ s: "none" }); S = W.__biImw = { id: T.id, s: "run", msg: "Starting…" }; repWork(T, function (m) { S.msg = m; }).then(function (r) { delete r.A; S.s = "done"; S.r = r; }, function (e) { S.s = "err"; S.msg = String(e && e.message || e); }); }
    return out(S.s === "done" ? { s: "done", r: S.r } : { s: S.s, msg: S.msg });
  }
  var STL = [["MHA", "Maharashtra (Aurangabad)", /aurangabad|sambhaji/], ["MHN", "Maharashtra (Nagpur)", /nagpur/], ["MHM", "Maharashtra (Mumbai)", /mumbai/], ["MHP", "Maharashtra (Pune)", /pune/], ["RJ", "Rajasthan", /rajasthan|^rj$/], ["TS", "Telangana", /tel[ae]ngana|^t[sg]$/], ["KA", "Karnataka", /karnataka|^ka$/], ["MP", "Madhya Pradesh", /madhyapradesh|^mp$/], ["HR", "Haryana", /haryana|^hr$/], ["DL", "Delhi", /delhi|^dl$|^ncr$/], ["WB", "West Bengal", /westbengal|^wb$|kolkata/], ["GJ", "Gujarat", /guj[ae]?rat|^gj$/], ["PB", "Punjab", /punjab|^pb$/], ["OD", "Odisha", /odisha|orissa|^o[dr]$/], ["AP", "Andhra Pradesh", /andhra|^ap$/], ["TN", "Tamil Nadu", /tamilnadu|^tn$/], ["JH", "Jharkhand", /jharkhand|^jh$/], ["HP", "Himachal Pradesh", /himachal|^hp$/], ["JK", "Jammu & Kashmir", /jammu|kashmir|^jk$/], ["KL", "Kerala", /kerala|^kl$/], ["NE", "North East", /northeast|^ne$|assam|guwahati/], ["UP", "Uttar Pradesh", /uttarpradesh|^up[ew]?$/], ["CG", "Chhattisgarh", /chh?att?isgarh|^cg$/], ["BR", "Bihar", /bihar|^br$|patna/], ["UK", "Uttarakhand", /uttarakhand|uttaranchal|^uk$/], ["GA", "Goa", /^goa$/]];
  function isSN(x) { x = String(x == null ? "" : x); return x.length > 5 && x.length < 31 && /^[A-Z0-9]+$/.test(x) && /\d/.test(x) && !/^\d{15}$/.test(x); }
  function ncs(s) { return String(s == null ? "" : s).toLowerCase().replace(/[^a-z0-9]/g, ""); }
  function stKey(s) {   // "(MH)Aurangabad - Junwei Electronic" → MHA · "HR-Vigour Mobile India" → HR · "" when no state is named
    s = String(s == null ? "" : s).trim(); if (!s) return ""; var a = ncs(s.split(/\s*[-–—_/]\s*/)[0]), b = ncs(s), i;
    for (i = 0; i < STL.length; i++) if (STL[i][2].test(a)) return STL[i][0]; for (i = 0; i < STL.length; i++) if (STL[i][2].source.indexOf("^") !== 0 && new RegExp(STL[i][2].source.split("|").filter(function (x) { return x.indexOf("^") < 0; }).join("|") || "(?!)").test(b)) return STL[i][0]; return "";
  }
  function stName(k) { for (var i = 0; i < STL.length; i++) if (STL[i][0] === k) return STL[i][1]; return ""; }
  function preKey(c) { c = String(c || "").trim().toUpperCase(); if (!/^[A-Z]{3,}/.test(c)) return ""; var a = c.slice(0, 3), b = c.slice(0, 2); if (/^MH[ANMP]$/.test(a)) return a; if (b === "GA") return "GA"; return ({ BR: 1, RJ: 1, TS: 1, KA: 1, MP: 1, HR: 1, DL: 1, WB: 1, GJ: 1, PB: 1, OD: 1, AP: 1, TN: 1, JH: 1, HP: 1, JK: 1, KL: 1, NE: 1, UP: 1, CG: 1, UK: 1 })[b] ? b : ""; }
  function goneT(s, lv) { s = String(s == null ? "" : s).replace(/[_\s]+/g, " ").trim(); if (!s) return false; var n = ncs(s); if (n && (lv || []).some(function (v) { return ncs(v) === n; })) return true; return (!/\bfrom\b/i.test(s) && (/\b(return(ed|ing|s)?|sent|send|back|recall(ed)?)\b.{0,30}\b(factory|vivo|hq|head ?(office|quarters?)|manufacturer|plant)\b/i.test(s) || /\b(factory|plant) ?-? ?(return|refund)/i.test(s))) || /退\s*回?\s*(工\s*)?厂|返\s*厂/.test(s); }
  function coSame(a, b) { a = String(a || ""); b = String(b || ""); var x = ncs(a.replace(/(…|\.\.\.)$/, "")), y = ncs(b.replace(/(…|\.\.\.)$/, "")); if (!x || !y) return false; if (x === y) return true; return (Math.min(x.length, y.length) >= 8) && (x.indexOf(y) === 0 || y.indexOf(x) === 0); }
  function coFirm(c) { return ncs(String(c || "").replace(/^[^-–]{1,24}\s*[-–]\s*/, "").replace(/(…|\.\.\.)$/, "")); }
  function coOf(pf, cust, cos, al) {
    var k = ncs(pf), i, L; if (al) for (i in al) if (ncs(i) === k && k) { L = cos.filter(function (c) { return coSame(c, al[i]); })[0]; return L || al[i]; }
    var st = stKey(pf); if (st) { L = cos.filter(function (c) { return stKey(c) === st; }); if (L.length) return L[0]; }
    if (k.length > 3) { L = cos.filter(function (c) { return ncs(c).indexOf(k) === 0; }); if (L.length === 1) return L[0]; }
    var cu = ncs(cust); if (cu.length > 5) { L = cos.filter(function (c) { var f = coFirm(c), g = ncs(c); return (f.length > 5 && (cu.indexOf(f) === 0 || f.indexOf(cu) === 0)) || g.indexOf(cu) === 0 || cu.indexOf(g) === 0; }); if (L.length === 1 && (!st || !stKey(L[0]) || stKey(L[0]) === st)) return L[0]; }
    return "";
  }
  var TRST = ["Draft Doc.", "To be reviewed", "Reviewed", "Completed", "Rejected", "Recall"];
  var TRC = [["no", /^transfer\s*order\s*(number|no\.?)$/i], ["q", /^total\s*transfer+ed\s*quantity$/i], ["u", /^transfer+ed\s*from$|^transfer[\s-]*out\s*unit$/i], ["w", /^transfer[\s-]*out\s*warehouse$/i], ["ad", /^transfer[\s-]*out\s*warehouse\s*address$/i], ["to", /^transfer+ed\s*to$|^transfer[\s-]*in\s*unit$/i], ["r", /^remarks?$/i], ["t", /^application\s*(date|time)$|^create\s*time$/i], ["by", /^created\s*by$|^applicant$/i], ["k", /^product\s*\(sku\)$|^product(\s*name)?$/i], ["im", /^imei\s*1?$/i], ["s", /^application\s*status$/i]];
  var TRCT = [["GJ", /ahmedabad|surat\b|vadodara|baroda|rajkot|sanand|bavla|aslali/], ["KA", /bengaluru|bangalore|hubl?li|mysuru|mysore|mangal(uru|ore)|nelamangala|hos[ak]ote/], ["MHM", /bhiwandi|\bthane\b|panvel|kalyan|vasai|andheri/], ["MHP", /chakan|wagholi|talegaon|kolhapur|solapur/], ["DL", /okhla|alipur\b/], ["HR", /gurgaon|gurugram|faridabad|farr?uk?h\s*nagar|jhajjar|panipat|karnal|ambala|sonipat|kundli|palwal|rohtak|hisar/], ["UP", /noida|ghaziabad|lucknow|kanpur|\bagra\b|varanasi|prayagraj|allahabad|meerut|bareilly|gorakhpur/], ["RJ", /jaipur|jodhpur|udaipur|\bkota\b|bhiwadi|ajmer/], ["MP", /indore|bhopal|jabalpur|gwalior/], ["TS", /hyderabad|secunderabad|medchal|shamshabad|devara?\s*yamzal|devaryamjal|warangal/], ["AP", /vijayawada|visakhapatnam|\bvizag\b|guntur|tirupati/], ["TN", /chennai|coimbatore|madurai|tiruch|trichy|hosur|sriperumbudur|\bsalem\b/], ["KL", /\bkochi\b|cochin|ernakulam|trivandrum|thiruvananthapuram|kozhikode|calicut/], ["WB", /howrah|dankuni|siliguri|durgapur/], ["OD", /bhubanes[hw]+ar|cuttack/], ["BR", /muzaffarpur|bhagalpur/], ["JH", /ranchi|jamshedpur|dhanbad/], ["CG", /raipur|bhilai/], ["PB", /ludhiana|mohali|zirakpur|jalandhar|amritsar|rajpura|chandigarh/], ["HP", /shimla|\bbaddi\b|solan/], ["JK", /srinagar/], ["NE", /agartala|dibrugarh|shillong|imphal|dimapur/], ["UK", /dehradun|haridwar|rudrapur|haldwani/], ["GA", /panaji|\bverna\b/]];
  var TRCD = { MH: "MH", MAH: "MH", MUM: "MHM", PUN: "MHP", NAG: "MHN", NGP: "MHN", AUR: "MHA", BLR: "KA", BNG: "KA", KAR: "KA", KTK: "KA", HYD: "TS", TEL: "TS", TL: "TS", CHN: "TN", KOL: "WB", CAL: "WB", GUJ: "GJ", RAJ: "RJ", OR: "OD", ORI: "OD", ODI: "OD", JHK: "JH", CT: "CG", CH: "CG", CHG: "CG", KER: "KL", AS: "NE", ASM: "NE", UPE: "UP", UPW: "UP", DEL: "DL", NCR: "DL", HAR: "HR", MPR: "MP", BIH: "BR", PUNJ: "PB", JNK: "JK", UTK: "UK" };
  function trSt(k) { return k === "MH" ? "Maharashtra" : stName(k); }
  function trCity(s) { s = String(s || "").toLowerCase(); if (s) for (var i = 0; i < TRCT.length; i++) if (TRCT[i][1].test(s)) return TRCT[i][0]; return ""; }
  function trWord(w) { w = String(w || "").replace(/[^A-Za-z& ]/g, " ").replace(/\s+/g, " ").trim(); if (w.length < 2) return ""; if (w.length <= 5 && w.indexOf(" ") < 0) { var u = w.toUpperCase(); if (TRCD[u]) return w === u || u.length > 2 ? TRCD[u] : ""; if (u.length === 2 && w !== u) return ""; } if (/^maharashtra$/i.test(w)) return "MH"; return stKey(w) || trCity(w); }
  function trRoute(s) {   // remark → { a: from, b: to } as state keys
    s = String(s || "").replace(/\s+/g, " "); var best = { a: "", b: "" }, re = /\s+to\s+|\s*(?:-+>|→|=+>|>>)\s*/ig, m, i;
    while ((m = re.exec(s))) { var L = s.slice(0, m.index).trim().split(/[\s,;:()]+/), R = s.slice(m.index + m[0].length).trim().split(/[\s,;:()]+/), a = "", b = ""; for (i = 1; i <= 3 && !a; i++) a = trWord(L.slice(-i).join(" ")); for (i = 1; i <= 3 && !b; i++) b = trWord(R.slice(0, i).join(" ")); if ((a ? 1 : 0) + (b ? 1 : 0) > (best.a ? 1 : 0) + (best.b ? 1 : 0)) best = { a: a, b: b }; }
    return best;
  }
  function trHeadRow(cells) { var o = {}; (cells || []).forEach(function (c, i) { var t = String(c == null ? "" : c).replace(/\s+/g, " ").trim(); if (t) TRC.forEach(function (x) { if (o[x[0]] == null && x[1].test(t)) o[x[0]] = i; }); }); return o.no != null && o.im != null ? o : null; }
  function trNew() { return { O: [], by: {}, U: [], M: [], ui: {}, mi: {}, n: 0, rows: 0, seen: {} }; }
  function trAdd(B, H, c, st) {   // one line of the file
    var g = function (k) { var v = H[k] == null ? "" : c[H[k]]; return v == null ? "" : String(v).replace(/\s+/g, " ").trim(); }, no = g("no").toUpperCase(); if (!/^[A-Z]{1,4}\d{6,}/.test(no)) return false; B.rows++;
    var o = B.by[no]; if (!o) { var u = g("u"), ui = B.ui[u]; if (ui == null) { ui = B.ui[u] = B.U.length; B.U.push(u); } var rm = g("r"), rt = trRoute(rm), ad = g("ad"), wh = g("w"); o = B.by[no] = { n: no, q: +g("q") || 0, u: ui, s: g("s") || st || "", t: g("t").replace(/-/g, "/").slice(0, 16), by: g("by").slice(0, 40), w: wh.slice(0, 70), r: rm.slice(0, 160), a: stKey(u) || rt.a || stKey(wh) || trCity(wh) || stKey(ad) || trCity(ad) || trCity(rm), b: rt.b, x: [] }; if (o.a === "MH" && /^MH[A-Z]$/.test(trCity(wh) || stKey(wh))) o.a = trCity(wh) || stKey(wh); B.O.push(o); }
    var im = g("im").replace(/\.0+$/, "").replace(/[^A-Za-z0-9]/g, "").toUpperCase(); if (!/^\d{15}$/.test(im) && !(isSN(im) && /[A-Z]/.test(im) && im.replace(/\D/g, "").length > 4)) return true; if (B.seen[no + im]) return true; B.seen[no + im] = 1; var k = g("k"), mi = B.mi[k]; if (mi == null) { mi = B.mi[k] = B.M.length; B.M.push(k); } o.x.push([im, mi]); B.n++; return true;
  }
  function trRnd(n) { try { var a = new Uint32Array(1); (window.crypto || window.msCrypto).getRandomValues(a); return a[0] % n; } catch (e) { return Math.floor(Math.random() * n); } }
  function trDraw(L, n) { L = L.slice(); for (var i = 0; i < Math.min(n, L.length); i++) { var j = i + trRnd(L.length - i), t = L[i]; L[i] = L[j]; L[j] = t; } return L.slice(0, n); }   // n of them, drawn at random
  function trEnd(B, o) {   // → what is kept: every IMEI of every order, or 12 random ones per order when there are very many
    B.O.sort(function (a, b) { return a.t < b.t ? 1 : a.t > b.t ? -1 : a.n < b.n ? 1 : -1; }); var cut = B.n > 100000 ? 12 : 0; B.O.forEach(function (x) { x.c = x.x.length; if (cut && x.c > cut) x.x = trDraw(x.x, cut); });
    return { v: 1, from: o.from || "", to: o.to || "", st: o.st || [], total: o.total == null ? -1 : o.total, src: o.src || "vwork", at: Date.now(), n: B.n, cut: cut, U: B.U, M: B.M, O: B.O };
  }
  function trJoin(A, B2) {   // two parts of the same fetch (one per application status, or a long period in halves)
    if (!A) return B2; if (!B2) return A; var u = B2.U.map(function (x) { var i = A.U.indexOf(x); if (i < 0) { A.U.push(x); i = A.U.length - 1; } return i; }), m = B2.M.map(function (x) { var i = A.M.indexOf(x); if (i < 0) { A.M.push(x); i = A.M.length - 1; } return i; }), have = {}; A.O.forEach(function (o) { have[o.n] = 1; });
    B2.O.forEach(function (o) { if (have[o.n]) return; o.u = u[o.u]; o.x.forEach(function (x) { x[1] = m[x[1]]; }); A.O.push(o); A.n += o.c; }); if (A.total >= 0 && B2.total >= 0) A.total += B2.total; A.st = A.st.concat(B2.st.filter(function (s) { return A.st.indexOf(s) < 0; })); if (B2.from && (!A.from || B2.from < A.from)) A.from = B2.from; if (B2.to && B2.to > A.to) A.to = B2.to; A.cut = A.cut || B2.cut; A.O.sort(function (a, b) { return a.t < b.t ? 1 : a.t > b.t ? -1 : a.n < b.n ? 1 : -1; }); return A;
  }
  function trPick(T, per, max) {   // `per` random IMEIs of every order (0 = all of them), `max` in all: then every order keeps at least one as long as that is possible
    var seen = {}, cnt = {}, out = [], n = 0, P; T.O.forEach(function (o) { o.x.forEach(function (x) { cnt[x[0]] = (cnt[x[0]] || 0) + 1; }); }); T.dp = {};
    P = T.O.map(function (o) { var L = o.x.map(function (x) { return x[0]; }).filter(function (x) { return !seen[x]; }), D = per > 0 ? trDraw(L, per) : L; D.forEach(function (x) { seen[x] = 1; if (cnt[x] > 1) T.dp[x] = o.n; }); n += D.length; return D; });   // dp: an IMEI that stands in several orders belongs to the one it was drawn for
    if (max && n > max) { var tk = P.map(function () { return 0; }), left = max, k = 0, more = 1; while (left > 0 && more) { more = 0; for (var i = 0; i < P.length && left > 0; i++) if (P[i].length > k) { tk[i]++; left--; more = 1; } k++; } P = P.map(function (D, i) { return D.slice(0, tk[i]); }); }
    P.forEach(function (D) { D.forEach(function (x) { out.push(x); }); }); return out;
  }
  var TRH = { no: /^transfer\s*order\s*(no\.?|number)$/i, out: /^transfer[\s-]*out\s*unit$/i, date: /^application\s*(date|time)$/i, st: /^application\s*status$/i };
  var TRX = [["Transfer order No.", TRH.no], ["Transfer-out unit", TRH.out], ["Transfer-in unit", /^transfer[\s-]*in\s*unit$/i], ["Applicant", /^applicant$/i], ["Outbound status", /^outbound\s*status$/i], ["Inbound status", /^inbound\s*status$/i], ["Remark", /^remarks?$/i]];
  function bare(e) { return String(e && e.textContent || "").replace(/\s+/g, " ").replace(/\s*[▲▼↑↓⇅▾▴]+\s*$/, "").trim(); }
  function lfs(re, max, root) {   // the innermost visible things with exactly this text
    var L = root ? root.querySelectorAll("th,td,div,span,label,p,a,b,li,button,em,strong,h1,h2,h3,h4,h5") : qa("th,td,div,span,label,p,a,b,li,button,em,strong,h1,h2,h3,h4,h5"), A = [].filter.call(L, function (e) { if (e.childElementCount > 7) return false; var t = String(e.textContent || ""); if (t.length > (max || 40) + 40) return false; t = bare(e); return t.length <= (max || 40) && re.test(t) && vis(e); });
    return A.filter(function (e) { return !A.some(function (o) { return o !== e && e.contains(o); }); });
  }
  function tapE(e) { if (!e) return; hover(e); ["pointerdown", "mousedown", "pointerup", "mouseup"].forEach(function (t) { try { e.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: e.ownerDocument.defaultView })); } catch (x) { } }); try { if (typeof e.click === "function") e.click(); else e.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: e.ownerDocument.defaultView })); } catch (x) { } }   // a tap without moving the page (open lists and calendars close when it moves)
  async function trPress(e, how) { inView(e); if (how === "tap") return await realTap(e); if (how === "click") tapE(e); else pressIt(e, how || "mouse"); return true; }
  async function trDo(E, get, ok, o) {
    var w = (o.ways || ["mouse", "click", "touch", "self"]).concat(E.tapOk ? ["tap", "tap"] : []), k, e, r = ok(); if (r) return r; if (E.way && w.indexOf(E.way) > 0) w = [E.way].concat(w.filter(function (x) { return x !== E.way; }));
    if (E.hand) w = w.filter(function (x) { return x !== "click" && x !== "self"; });   // a person had to tap before: asked sooner
    for (k = 0; k < w.length; k++) { e = await until(function () { return get(k); }, k ? 260 : 1200, 40); if (!e) break; if (!(await trPress(e, w[k]))) continue; r = await until(ok, w[k] === "tap" ? 2400 : Math.min(o.ms || 850, E.hand ? 700 : 9999), 25); if (r) { if (w[k] !== (E.way || "mouse")) { if (w[k] !== "over") E.way = w[k]; E.log(o.tag + " by " + w[k]); } return r; } }
    if (o.slow && !get(0) && (r = await until(ok, o.slow, 40))) return r;   // it was taken, the page only needs longer
    return o.hand ? trHand(E, o.tag, get(0), o.hand, ok) : null;
  }
  async function trHand(E, tag, e, msg, ok) { E.log(tag + ": " + (e ? chain(e, 6) : "not there")); var was = E.last; E.last = { s: "you", pct: E.pct || 20, msg: msg + " The tool goes on by itself." }; var r = await until(ok, 5 * 60000, 110); E.last = was; if (r) E.hand = 1; return r; }
  function flBox(e, ok) { for (var p = e, k = 0; p && p.nodeType === 1 && k < 16 && p !== p.ownerDocument.body; p = p.parentElement, k++) { var s = (p.ownerDocument.defaultView || W).getComputedStyle(p).position; if ((s === "absolute" || s === "fixed") && (!ok || ok(p))) return p; } return null; }
  function trBusy() { return busy2() || lfs(/^loading\s*(\.{1,6}|…)?$/i, 12).length > 0; }
  function trTop(re) { var L = lfs(re, 40).map(function (e) { return { el: e, r: e.getBoundingClientRect() }; }).filter(function (x) { return x.r.width > 8 && !flBox(x.el, function (p) { return p.getBoundingClientRect().height < 420 && p.getBoundingClientRect().width < 620 && !p.querySelector("table"); }); }).sort(function (a, b) { return a.r.top - b.r.top; }); return L[0] || null; }
  function menuOn(e) { for (var p = e, k = 0; p && k < 4; p = p.parentElement, k++) if (/(^|[\s_-])(active|selected|current|checked|is-on)([\s_-]|$)/i.test(String(p.className && p.className.baseVal != null ? p.className.baseVal : p.className || "")) || p.getAttribute("aria-selected") === "true") return 1; var c = (/rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(getComputedStyle(e).color) || []).map(Number); return c.length && c[3] > c[1] + 60 ? 1 : 0; }   // the chosen entry on the left (by its class, else because it is blue)
  function trOn() { var g = leaf(IR.t.menu, 60)[0], k = leaf(/^ka\s*transfer/i, 60)[0]; if (g && k && menuOn(k) && !menuOn(g)) return false; return !!(trTop(TRH.no) && (trTop(TRH.out) || trTop(TRH.date)) && trExpBtn()); }
  function trExpBtn() { return lfs(/^export$/i, 14).filter(function (e) { return !flBox(e, function (p) { return /export\s*fields|will\s*be\s*downloaded|download/i.test(String(p.textContent || "").slice(0, 900)); }); }).sort(function (a, b) { return a.getBoundingClientRect().top - b.getBoundingClientRect().top; })[0] || null; }
  function lined(e) { var s = getComputedStyle(e); return (parseFloat(s.borderTopWidth) > 0 && s.borderTopStyle !== "none" && parseFloat(s.borderLeftWidth) > 0) || /\dpx/.test(s.boxShadow) ? 1 : 0; }   // has a frame around it
  function hitE(b) {   // what a finger in the middle of the box would touch
    try { b.scrollIntoView({ block: "center", inline: "center" }); } catch (e) { } var r = b.getBoundingClientRect(), e = b.ownerDocument.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (e && b.contains(e)) return e; e = b.ownerDocument.elementFromPoint(r.left + Math.min(14, r.width / 4), r.top + r.height / 2); if (e && b.contains(e)) return e; for (e = b; e.firstElementChild && e.firstElementChild.getBoundingClientRect().width > 6; ) e = e.firstElementChild; return e;
  }
  function trBox(re) {   // the filter right under a heading
    var H = trTop(re); if (!H) return null; var r = H.r, best = null, ba = 0;
    [].forEach.call(H.el.ownerDocument.querySelectorAll("div,span,input,select,button,label"), function (e) {
      var q = e.getBoundingClientRect(); if (q.width < 34 || q.width > 460 || q.height < 16 || q.height > 56 || q.top < r.bottom - 10 || q.top > r.bottom + 36 || q.left < r.left - 44 || q.left > r.left + 34) return;
      if (e === H.el || e.contains(H.el) || H.el.contains(e) || !vis(e)) return; if (!(e.matches("input,select") || e.querySelector("input,select") || e.matches(SELR) || e.querySelector(SELR) || /select|picker|input|filter/i.test(String(e.className)) || PHTXT.test(bare(e)) || lined(e))) return; var ar = q.width * q.height; if (ar > ba) { ba = ar; best = e; }
    });
    if (best && best.tagName === "INPUT") best = best.closest(".ant-picker,.arco-picker,.el-date-editor,.el-range-editor,.ant-select,.el-select,.arco-select,.vxe-select") || best; return best;
  }
  function trSide() {   // what moves the list to the side
    var h = trTop(TRH.no) || trTop(TRH.out) || trTop(TRH.date); if (!h) return null; var root = h.el, k = 0; while (root.parentElement && k++ < 14 && !(root.getBoundingClientRect().height > 220)) root = root.parentElement;
    return [root].concat([].slice.call(root.querySelectorAll("div"))).filter(function (e) { return e.scrollWidth > e.clientWidth + 24 && e.clientWidth > 200 && /auto|scroll|hidden/.test(getComputedStyle(e).overflowX); }).sort(function (a, b) { return (/auto|scroll/.test(getComputedStyle(b).overflowX) ? 1 : 0) - (/auto|scroll/.test(getComputedStyle(a).overflowX) ? 1 : 0) || b.clientHeight - a.clientHeight; })[0] || null;
  }
  async function trShow(re) {   // a wide list draws only the headings in view: it is moved to the side until the box is there
    var b = trBox(re); if (b) return b; var sc = trSide(); if (!sc) return null; for (var x = 0, n = 0; n < 24; n++) { sc.scrollLeft = x; try { sc.dispatchEvent(new Event("scroll", { bubbles: true })); } catch (e) { } await sleep(70); b = trBox(re); if (b) return b; if (x > sc.scrollWidth - sc.clientWidth) break; x += Math.max(160, sc.clientWidth * 0.6); } return null;
  }
  function trTotal() { var n = totalTxt(); return n; }
  function ymds(s) { var m, o = [], re = /(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/g; while ((m = re.exec(s))) o.push(m[1] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[3]).slice(-2)); return o; }
  function insOf(b) { return !b ? [] : b.matches("input") ? [b] : [].filter.call(b.querySelectorAll("input"), function (i) { return !/^(checkbox|radio|hidden)$/.test(i.type); }); }
  function boxDays(b) { var v = insOf(b).map(function (i) { return i.value || ""; }).join(" ~ "); return ymds(/\d{4}/.test(v) ? v : b ? bare(b) : ""); }
  function isDays(re, a, z) { var d = boxDays(trBox(re)); return d.length >= 2 && d[0] === a && d[d.length - 1] === z; }
  function trArr(j) { var best = null; (function w(o, d) { if (best || !o || typeof o !== "object" || d > 6) return; if (Array.isArray(o)) { if (o.length && o[0] && typeof o[0] === "object") { var k = Object.keys(o[0]).filter(function (x) { return /^[A-Z]{1,4}\d{10,}$/.test(String(o[0][x])); })[0]; if (k) { best = { arr: o, k: k }; return; } } o.slice(0, 3).forEach(function (x) { w(x, d + 1); }); return; } Object.keys(o).forEach(function (x) { w(o[x], d + 1); }); })(j, 0); return best; }
  function trLast(E, t0) {   // newest list answer since t0
    var L = netAll().filter(function (r) { return r.at >= t0 - 5 && r.done; }); for (var i = L.length - 1; i >= 0; i--) { var r = L[i]; if (!r.t || r.t.length > 6e6) continue; var j = r.j = r.j || pj(r.t); if (!j) continue; var x = trArr(j), p = r.u.split("?")[0]; if (x) { E.trU = p; return { r: r, arr: x.arr, total: totalIn(j) }; } if (E.trU === p && totalIn(j) === 0) return { r: r, arr: [], total: 0 }; } return null;
  }
  async function trAsk(E, t0) {   // … and when vWork didn't ask by itself after the change: Enter in the search box, then the round arrow
    var g = await trWait(E, t0); if (g || !E.trU) return g; var t1 = Date.now(), sb = phBox(TRH.no); if (sb) { enter(sb); g = await trWait(E, t1, 4000); if (g) return g; } var h = trExpBtn(), y = h ? h.getBoundingClientRect() : null, rf = y && [].filter.call(h.ownerDocument.querySelectorAll("i,svg,span,button"), function (e) { var q = e.getBoundingClientRect(); return q.width > 6 && q.width < 40 && Math.abs(q.top + q.height / 2 - y.top - y.height / 2) < 14 && q.right < y.left && /refresh|reload|sync|redo/i.test(cls(e)); })[0]; if (rf) { t1 = Date.now(); await trPress(rf.closest("button") || rf, E.way); g = await trWait(E, t1, 8000); } return g;
  }
  function istDay13(n) { return new Date(+n + 19800000).toISOString().slice(0, 10); }
  function askedDays(r) { var s = (r.b || "") + " " + r.u; if (/%/.test(s)) s += " " + dec(s); var o = ymds(s); (s.match(/\b1[6-9]\d{11}\b/g) || []).forEach(function (n) { o.push(istDay13(n)); }); (s.match(/\b1[6-9]\d{8}\b/g) || []).forEach(function (n) { o.push(istDay13(n * 1000)); }); return o; }   // every day named in a question
  async function trWait(E, t0, ms) {   // the list after a change of a filter: answered, drawn, quiet
    var got = null; await until(function () { got = trLast(E, t0); if (got && Date.now() - got.r.done > 60 && !trBusy()) return 1; return !got && Date.now() - t0 > 900 && !netAll().some(function (r) { return r.at >= t0 - 5 && !r.done; }) && !trBusy() ? 1 : null; }, ms || 45000, 40); return got;
  }
  var MON3 = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  function calMon(t) { t = String(t).toLowerCase(); var m = /^(\d{4})\s*(?:year|年|[-\/.,])?\s*(?:([a-z]{3})[a-z]*|(\d{1,2}))\s*(?:月|month)?$/.exec(t) || null, y, k; if (m) { y = +m[1]; k = m[2] ? MON3.indexOf(m[2]) : +m[3] - 1; } else { m = /^([a-z]{3})[a-z]*\.?,?\s*(\d{4})$/.exec(t) || /^(\d{1,2})\s*[-\/.]\s*(\d{4})$/.exec(t); if (!m) return -1; y = +m[2]; k = /\d/.test(m[1]) ? +m[1] - 1 : MON3.indexOf(m[1]); } return k < 0 || k > 11 || y < 2015 || y > 2045 ? -1 : y * 12 + k; }
  function calSee() {   // the open calendar: [{ el, r, k, pop }] from left to right
    var L = lfs(/^(\d{4}\s*(year|年|[-\/.,])?\s*([a-z]{3,9}|\d{1,2})\s*(月|month)?|[a-z]{3,9}\.?,?\s*\d{4}|\d{1,2}\s*[-\/.]\s*\d{4})$/i, 22).map(function (e) { return { el: e, r: e.getBoundingClientRect(), k: calMon(bare(e)) }; }).filter(function (h) { if (h.k < 0) return false; h.pop = flBox(h.el, function (p) { return [].filter.call(p.querySelectorAll("*"), function (x) { return !x.childElementCount && /^\d{1,2}$/.test(String(x.textContent).trim()); }).length >= 28; }); return !!h.pop; });
    return L.sort(function (a, b) { return a.r.left - b.r.left; });
  }
  function calDay(H, h, n) {   // the cell of day n in the month of heading h
    var r = h.r, cx = r.left + r.width / 2, C = []; [].forEach.call(h.pop.querySelectorAll("*"), function (e) { if (e.childElementCount) return; var t = String(e.textContent || "").trim(); if (!/^\d{1,2}$/.test(t)) return; var q = e.getBoundingClientRect(); if (q.width < 4 || q.top < r.bottom - 3 || q.top > r.bottom + 360) return; var x = q.left + q.width / 2; if (H.some(function (o) { return o !== h && Math.abs(x - (o.r.left + o.r.width / 2)) < Math.abs(x - cx); })) return; C.push({ el: e, n: +t, x: x, y: q.top + q.height / 2 }); });
    C.sort(function (a, b) { return Math.abs(a.y - b.y) > 7 ? a.y - b.y : a.x - b.x; }); var i = C.findIndex(function (c) { return c.n === 1; }), d = 1; if (i < 0) return null; for (; i < C.length && C[i].n === d; i++, d++) if (d === n) return C[i].el; return null;   // the month starts at its “1”; grey days of the neighbour months stand before and after it
  }
  async function calGo(H, dir, nth, how) {   // the small arrow next to the month name (not the double one for a year)
    var h = dir < 0 ? H[0] : H[H.length - 1], r = h.r, cy = r.top + r.height / 2, L = [].filter.call(h.pop.querySelectorAll("button,span,i,svg,a,div,em"), function (e) { var q = e.getBoundingClientRect(); return q.width >= 2 && q.width <= 46 && q.height >= 5 && q.height <= 46 && Math.abs(q.top + q.height / 2 - cy) < 13 && !/\d|[a-z]{2,}/i.test(bare(e)) && (dir < 0 ? q.right <= r.left + 8 && r.left - q.right < 300 : q.left >= r.right - 8 && q.left - r.right < 300); });
    L.sort(function (a, b) { var A = a.getBoundingClientRect(), B = b.getBoundingClientRect(); return dir < 0 ? B.right - A.right : A.left - B.left; }); var U = []; L.forEach(function (e) { var x = e.closest("button") || e, q = x.getBoundingClientRect(), c = q.left + q.width / 2; if (!U.some(function (u) { return Math.abs(u.c - c) < 5; })) U.push({ el: x, c: c }); }); var e = U[nth || 0]; if (!e) return false; return trPress(e.el, how);
  }
  async function calTo(E, k) {   // turns the pages of the calendar until this month is shown
    var nth = 0, how = 0; for (var g = 0; g < 60; g++) { var H = calSee(); if (!H.length) return null; if (H.some(function (h) { return h.k === k; })) return H; var a = H[0].k, z = H[H.length - 1].k, dir = k < a ? -1 : 1, far = dir < 0 ? a - k : k - z; if (!(await calGo(H, dir, nth, how ? (E.way === "touch" ? "mouse" : "touch") : E.way))) { if (!nth || how) return null; nth = 0; how = 1; continue; } if (!(await until(function () { var h = calSee(); return h.length && (h[0].k !== a || h[h.length - 1].k !== z); }, 700, 20))) { if (++nth > 2) { if (how) return null; nth = 0; how = 1; } continue; } var N = calSee(); if (N.length && Math.abs(N[0].k - a) >= 12 && far < 12) nth = nth ? 0 : 1; } return null;   // a whole year was turned: the other arrow
  }
  function mk(d) { return +d.slice(0, 4) * 12 + (+d.slice(5, 7) - 1); }
  async function trDays(E, a, z) {   // Application date: like the person on the calendar, else typed
    var re = TRH.date, b = await trShow(re), t0; if (!b) throw "The filter “Application date” was not found in vWork's transfer list"; if (isDays(re, a, z)) return Date.now() - 4000;
    var open = function () { return calSee().length; }, box = function (k) { var x = trBox(re), I = insOf(x); return !x ? null : k % 2 || !I.length ? hitE(x) : I[0]; }, cell = async function (d, n) { var H = await calTo(E, mk(d)), c = H && calDay(H, H.filter(function (h) { return h.k === mk(d); })[0], +d.slice(8)); if (!c) return false; var W4 = ["mouse", "touch", "tap", "click"]; if (E.way && E.way !== "self") W4 = [E.way].concat(W4.filter(function (x) { return x !== E.way; })); if (!(await trPress(c, W4[n > 2 ? n - 1 : n]))) tapE(c); return true; };
    for (var n = 0, seen = 0; n < 5; n++) {
      if (n > (E.hand ? 0 : 2) && !seen) break; b = await trShow(re) || b; t0 = Date.now();
      if (n !== (seen ? 2 : 1) && (open() || await trDo(E, box, open, { ms: n ? 1300 : 700, ways: ["mouse", "click", "touch"], tag: "date" }))) {   // calendar
        seen = 1;
        if (await cell(a, n)) { await sleep(90); if (await cell(z, n)) await until(function () { return !open() || isDays(re, a, z); }, 420, 25); }
        if (open()) { var ok = lfs(/^(confirm|ok|sure|确定|确认)$/i, 10).filter(function (e) { return flBox(e, function (p) { return calSee().some(function (h) { return p.contains(h.el); }); }); })[0]; if (ok) { await trPress(ok.closest("button") || ok, E.way); await until(function () { return isDays(re, a, z); }, 500, 25); } }
      } else {   // no calendar that can be read: the two dates are typed
        var I = insOf(trBox(re)), sep = ((I.map(function (i) { return i.value; }).join(" ").match(/\d{4}([\/.-])\d{1,2}/) || [])[1]) || "/", f = function (d) { return d.replace(/-/g, sep); }; if (I.length >= 2) { clickEv(I[0]); setInput(I[0], f(a)); enter(I[0]); await sleep(90); I = insOf(trBox(re)); if (I[1]) { clickEv(I[1]); setInput(I[1], f(z)); enter(I[1]); } await sleep(120); var o2 = lfs(/^(confirm|ok|确定|确认)$/i, 10)[0]; if (o2 && flBox(o2)) pressIt(o2.closest("button") || o2, "mouse"); }
      }
      if (await until(function () { return isDays(re, a, z); }, 700, 30)) { esc0(); var g = await trAsk(E, t0); if (!g || !askedDays(g.r).length || (askedDays(g.r).indexOf(a) >= 0)) return t0; }   // the dates stand in the box and in vWork's question
      esc0(); try { D0.body.click(); } catch (e) { } await sleep(160);
    }
    t0 = Date.now(); var dm = function (d) { return d.split("-").reverse().join("/"); }; if (await trHand(E, "date", trBox(re), "Set the application date in vWork's list to " + dm(a) + " – " + dm(z) + ".", function () { return isDays(re, a, z); })) { await trAsk(E, t0); return t0; }
    throw "The application date " + dm(a) + " – " + dm(z) + " couldn't be set in vWork";
  }
  function trPop(b, name) {   // the open list of a filter box: the entry with this name
    var r = b.getBoundingClientRect(); return lfs(new RegExp("^" + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$", "i"), 40).filter(function (e) { var f = flBox(e, function (p) { var t = String(p.textContent || ""); return t.length < 900 && TRST.filter(function (s) { return t.indexOf(s) >= 0; }).length >= 3; }); return !!f && f.getBoundingClientRect().left < r.right + 260 && !f.querySelector("table"); })[0] || null;
  }
  function trSeen() { var H = trTop(TRH.st); if (!H) return []; var r = H.r, o = {}; lfs(new RegExp("^(" + TRST.map(function (s) { return s.replace(/\./g, "\\.?"); }).join("|") + ")$", "i"), 20).forEach(function (e) { var q = e.getBoundingClientRect(); if (q.top > r.bottom + 34 && q.left > r.left - 60 && q.left < r.right + 60 && !flBox(e, function (p) { return !p.querySelector("table") && p.getBoundingClientRect().height < 420 && String(p.textContent || "").length < 900; })) o[bare(e)] = 1; }); return Object.keys(o); }   // the statuses that stand in the list
  async function trStat(E, name) {   // "" = every status
    var re = TRH.st, b = await trShow(re), t0 = Date.now(), cur = b ? boxText(b) : ""; if (!b) { if (!name) return t0; throw "The filter “Application status” was not found in vWork's transfer list"; } if (!name) { if (cur) await clearOne({ lab: "Application status", box: b, get: function () { return trBox(re); } }, 1); if (boxText(trBox(re))) await clearOne({ lab: "Application status", box: trBox(re), get: function () { return trBox(re); } }, 2); await trWait(E, t0); return t0; }
    var is = function () { var x = trBox(re), t = x ? boxText(x) : ""; return nc(t) === nc(name) || (nc(t).length > 3 && /(…|\.\.\.)$/.test(t) && nc(name).indexOf(nc(t)) === 0); }; if (is()) return t0 - 4000;
    var pop = function () { var x = trBox(re); return x && trPop(x, name); }, box = function (k) { var x = trBox(re), q = x && (x.matches(SELR) ? x : x.querySelector(SELR)); return !x ? null : k === 1 ? selTarget(q || x) : k === 2 ? x.querySelector("input") || x : k === 3 ? x : hitE(x); }, ent = function () { var e = pop(); return e && (e.closest("li,[role=option],[class*=option]") || e); };
    for (var n = 0, seen = 0; n < 3; n++) {
      if (n > (E.hand ? 0 : 1) && !seen) break; b = trBox(re) || await trShow(re); t0 = Date.now(); if (!b) break; var ns = b.tagName === "SELECT" ? b : b.querySelector("select"); if (ns) { b = ns; var ix = [].findIndex.call(b.options, function (o) { return nc(o.text) === nc(name); }); if (ix < 0) break; b.selectedIndex = ix; b.dispatchEvent(new Event("input", { bubbles: true })); b.dispatchEvent(new Event("change", { bubbles: true })); if (await until(is, 500, 30)) { await trAsk(E, t0); return t0; } continue; }
      if (!(await trDo(E, box, pop, { ms: n ? 1500 : 850, tag: "status list" }))) { esc0(); await sleep(140); continue; } seen = 1;
      if (await trDo(E, ent, is, { ways: ["mouse", "click", "touch"], tag: "status" })) { await trAsk(E, t0); return t0; } esc0(); await sleep(150);
    }
    t0 = Date.now(); if (await trHand(E, "status", trBox(re), "Choose “" + name + "” under Application status in vWork's list.", is)) { await trAsk(E, t0); return t0; }
    throw "The application status “" + name + "” couldn't be chosen in vWork";
  }
  async function trClear(E) {   // every other filter of the list and the big search box are emptied first
    var sb = phBox(TRH.no), t0 = Date.now(), did = 0; if (sb && String(sb.value || "").trim()) { setInput(sb, ""); enter(sb); did++; }
    for (var i = 0; i < TRX.length; i++) { var x = TRX[i], b = trBox(x[1]); if (!b || !boxText(b)) continue; (function (re) { x.get = function () { return trBox(re); }; })(x[1]); for (var n = 1; n < 4 && b && boxText(b); n++) { await clearOne({ lab: x[0], box: b, get: x.get }, n); b = trBox(x[1]); } if (b && boxText(b) && !(await trHand(E, "filter", b, "Empty the filter “" + x[0] + "” in vWork's list.", function () { var q = trBox(x[1]); return q && !boxText(q); }))) throw "The filter “" + x[0] + "” couldn't be emptied in vWork"; did++; } if (did) await trWait(E, t0);
  }
  W.__biImtGot = function (x, name) {   // only a real Excel file counts (its first bytes tell)
    try { var n = x && (x.size != null ? x.size : x.byteLength); if (!W.__biImtWant || W.__biImtFile || !(n > 300)) return; var take = function (b) { var u = new Uint8Array(b); if (W.__biImtFile || !((u[0] === 0x50 && u[1] === 0x4B) || (u[0] === 0xD0 && u[1] === 0xCF))) return; W.__biImtFile = { data: x, name: name || "" }; if (W.__biImsWake) W.__biImsWake(); }; if (x.slice && x.size != null) new Response(x.slice(0, 4)).arrayBuffer().then(take, function () { }); else take(x.slice(0, 4)); } catch (e) { }
  };
  function dlHook(w) {
    if (!w || w.__biImtH) return; w.__biImtH = 1; var blobs = {}, dc = w.document;
    var rec = function (u, n, sure) { if (!W.__biImtWant || !u) return false; u = String(u); if (blobs[u]) { W.__biImtGot(blobs[u], n); return true; } var h; try { h = new URL(u, dc.baseURI).href; } catch (e) { return false; } if (!/^https?:/i.test(h) || h.split("#")[0] === w.location.href.split("#")[0]) return false; if (!sure && !/\.(xlsx?|zip|csv)\b|download|export|attach|file|oss|s3|bucket|obs/i.test(h + " " + (n || ""))) return false; if (!W.__biImtFile) { W.__biImtFile = { url: h, name: n || "" }; if (W.__biImsWake) W.__biImsWake(); } return true; };
    try { var co = w.URL.createObjectURL; w.URL.createObjectURL = function (b) { var u = co.apply(w.URL, arguments); try { if (b && b.size > 300) blobs[u] = b; } catch (x) { } return u; }; } catch (x) { }
    try { var A = w.HTMLAnchorElement.prototype, ac = A.click, ad = A.dispatchEvent; A.click = function () { if (rec(this.href, this.download, this.hasAttribute("download"))) return; return ac.apply(this, arguments); }; A.dispatchEvent = function (ev) { if (ev && ev.type === "click" && !this.isConnected && rec(this.href, this.download, this.hasAttribute("download"))) return false; return ad.apply(this, arguments); }; } catch (x) { }
    try { dc.addEventListener("click", function (ev) { var a = ev.target && ev.target.closest && ev.target.closest("a[href]"); if (a && W.__biImtWant && rec(a.href, a.getAttribute("download"), a.hasAttribute("download"))) { ev.preventDefault(); ev.stopPropagation(); } }, true); } catch (x) { }
    try { var wo = w.open; w.open = function (u) { if (rec(u, "", 1)) return null; return wo.apply(w, arguments); }; } catch (x) { }
    try { var fs = Object.getOwnPropertyDescriptor(w.HTMLIFrameElement.prototype, "src"); Object.defineProperty(w.HTMLIFrameElement.prototype, "src", { configurable: true, enumerable: fs.enumerable, get: fs.get, set: function (v) { if (rec(v, "")) return; fs.set.call(this, v); } }); var sa = w.HTMLIFrameElement.prototype.setAttribute; w.HTMLIFrameElement.prototype.setAttribute = function (k, v) { if (String(k).toLowerCase() === "src" && rec(v, "")) return; return sa.apply(this, arguments); }; } catch (x) { }
    try { var fb = w.HTMLFormElement.prototype.submit; w.HTMLFormElement.prototype.submit = function () { if (W.__biImtWant && /download|export|file/i.test(this.action || "")) { var f = this, q = [].map.call(f.elements, function (e) { return e.name ? encodeURIComponent(e.name) + "=" + encodeURIComponent(e.value) : ""; }).filter(Boolean).join("&"); if (!W.__biImtFile) W.__biImtFile = /post/i.test(f.method) ? { url: f.action, post: q, name: "" } : { url: f.action + (f.action.indexOf("?") < 0 ? "?" : "&") + q, name: "" }; return; } return fb.apply(this, arguments); }; } catch (x) { }
    try { if (w.navigation && w.navigation.addEventListener) w.navigation.addEventListener("navigate", function (ev) { var d = ev.destination; if (W.__biImtWant && d && d.url && !d.sameDocument && !ev.hashChange && ev.cancelable && rec(d.url, ev.downloadRequest || "", ev.downloadRequest != null)) ev.preventDefault(); }); } catch (x) { }   // location.href = file
  }
  function isZip(b) { var u = new Uint8Array(b, 0, Math.min(4, b.byteLength)); return u[0] === 0x50 && u[1] === 0x4B; }
  async function dlRead(F) {   // → ArrayBuffer, or null when only the app / the helper can fetch it
    if (F.data) return F.data.arrayBuffer ? await F.data.arrayBuffer() : F.data instanceof ArrayBuffer ? F.data : await new Response(F.data).arrayBuffer(); var own = false; try { own = new URL(F.url).origin === location.origin; } catch (e) { }
    for (var n = 0; n < (own ? 2 : 3); n++) { try { var r = await (W.__biImsFetch || W.fetch).call(W, F.url, { method: F.post ? "POST" : "GET", body: F.post || undefined, headers: F.post ? { "content-type": "application/x-www-form-urlencoded" } : {}, credentials: own || n === 1 ? "include" : "omit", cache: "no-store" }); if (r.ok) { var b = await r.arrayBuffer(); if (b.byteLength > 300 && isZip(b)) return b; if (own && n) throw "The downloaded file is not an Excel file"; } } catch (e) { if (typeof e === "string") throw e; } await sleep(own ? 400 : 60); } return null;
  }
  function b64s(buf) { var u = new Uint8Array(buf), s = "", i; for (i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); }
  async function trRead(buf, B, st, say) {   // vWork's Excel → orders
    var X = W.__biXL; if (!X || !isZip(buf) || !W.DecompressionStream || !W.TextDecoderStream) throw { old: 1 }; var hit = 0; await X.streamBook(new Blob([buf]), { onSheet: function () { var H = null, k = 0; return { row: function (c) { if (!H) { if (++k > 12) return false; H = trHeadRow(c); if (H) hit++; return true; } trAdd(B, H, c, st); if (say && B.rows % 4000 === 0) say(B.n); return true; }, end: function () { } }; } }); if (!hit) throw "The exported file has no columns “Transfer Order number” and “IMEI”"; return B;
  }
  function trDlg() {
    var t = lfs(/^export\s*fields$/i, 20)[0]; for (var p = t, k = 0; p && k < 12; p = p.parentElement, k++) { var L = [].filter.call(p.querySelectorAll("button,[role=button],a,span,div"), function (e) { return e.childElementCount < 4 && /^export$/i.test(bare(e)) && vis(e); }); if (L.length) { var go = L[0].closest("button,[role=button]") || L[0], m = /selected\s*:?\s*(\d+)\s*\/\s*(\d+)/i.exec(String(p.textContent || "")); return { root: p, go: go, on: m ? +m[1] : -1, all: m ? +m[2] : -1 }; } } return null;
  }
  async function trExport(E, st, say) {   // → { buf } | { url, name }
    var J = E.job, d = null, it = null, t0; docs().forEach(function (x) { dlHook(x.defaultView); }); W.__biImtFile = null; W.__biImtWant = Date.now();
    var ent = function () { return lfs(/^export\s*all\s*details$/i, 30)[0]; }, li = function () { var e = ent(); return e && (e.closest("li,[role=menuitem],[class*=item]") || e); }, btn = function (k) { var x = trExpBtn(); return x && (k % 2 ? x.parentElement || x : x.closest("button,[role=button],[class*=btn],[class*=button]") || x); }, open = function () { return trDlg() || (W.__biImtFile ? { file: 1 } : null); };
    if (!(await until(trExpBtn, 8000, 60))) throw "The Export button was not found in vWork's transfer list"; await trDo(E, btn, ent, { ms: 900, ways: ["mouse", "over", "click", "touch", "self"], tag: "export menu", hand: "Tap Export once, above vWork's transfer list." }); it = li(); if (!it) throw "“Export all details” was not found in vWork's Export menu"; if (/disabled/i.test(cls(it) + " " + cls(ent() || it)) || it.getAttribute("aria-disabled") === "true") throw "vWork doesn't let this login export the details";
    t0 = Date.now(); var ts0 = eimToast().length; d = await trDo(E, li, open, { ms: 2600, ways: ["mouse", "click", "touch"], slow: 7000, tag: "export entry", hand: "Tap “Export all details” in vWork's Export menu." }); if (!d) throw "vWork's window “Export fields” didn't open";
    if (d.go) {
      if (d.on >= 0 && d.on < d.all) { await trDo(E, function () { var q = trDlg(); return q && lfs(/^select\s*all$/i, 14, q.root)[0]; }, function () { var q = trDlg(); return !q || q.on === q.all ? 1 : null; }, { ms: 900, ways: ["mouse", "click"], tag: "select all" }); d = trDlg() || d; }
      await sleep(60); t0 = Date.now(); if (!(await trDo(E, function () { var q = trDlg(); return q && q.go; }, function () { return !trDlg() || W.__biImtFile ? 1 : null; }, { ms: 2200, ways: ["mouse", "click", "touch"], tag: "export window", hand: "Tap the blue Export button in vWork's window “Export fields”." }))) throw "vWork's window “Export fields” didn't take the Export button";
    }
    say("vWork is preparing the Excel file…"); var seen = 0, tried = 0, note = 0, F = await until(function () {
      if (W.__biImtFile) return W.__biImtFile; var er = eimToast().slice(ts0).map(function (x) { return x.s; }).filter(function (s) { return /fail|error|exceed|cannot|can't|not\s*allowed|no\s*(data|permission)|too\s*(many|large)|limit/i.test(s) && !/success/i.test(s); })[0]; if (er) return { err: er };
      var now = Date.now(), dn = lfs(/^download$/i, 14)[0]; if (dn || (seen && lfs(/will\s*be\s*downloaded/i, 90)[0])) note = now; if (dn) { seen = seen || now; if (tried < 4 && now - seen > [450, 1600, 3600, 6000][tried]) { tried++; trPress(dn.closest("button,a") || dn, tried % 2 ? E.way || "mouse" : E.way === "touch" ? "mouse" : "touch"); } }   // “Download” stands there only when the file is finished; vWork closes the message about a second later
      if (seen && !dn && now - note > (J.app ? 45000 : 8000) || (seen && now - seen > (J.app ? 60000 : 14000))) return { lost: 1 }; if (Date.now() - t0 > 4000) say("vWork is preparing the Excel file… " + Math.round((Date.now() - t0) / 1000) + " s"); return null;
    }, 280000, 70); W.__biImtWant = 0; if (!F) throw "vWork didn't hand over the Excel file"; if (F.lost) throw "vWork finished the Excel file, but " + (J.app ? "the app couldn't fetch it" : "it went to the Downloads folder") + ". Add it here with “📄 Excel from vWork”"; if (F.err) throw "vWork says “" + F.err.slice(0, 120) + "”"; var X = lfs(/^export$/i, 14).filter(function (e) { return flBox(e, function (p) { return /will\s*be\s*downloaded/i.test(String(p.textContent || "")); }); })[0]; if (X) { var bx = flBox(X), cl = bx && clearIcon(bx, []); if (cl) tapE(cl); }   // vWork's message with the finished file is closed
    var buf = await dlRead(F); return buf ? { buf: buf } : { url: F.url, name: F.name };
  }
  async function trGrab(E, f) { E.grab = { url: f.url, name: f.name || "transfer-orders.xlsx" }; E.grabbed = 0; await until(function () { return E.grabbed; }, 12000, 60); if (E.job.app) { await sleep(15000); throw "The Excel file is ready in vWork, but the app couldn't fetch it. Download it in vWork and add it here with “📄 Excel from vWork”"; } await sleep(400); throw { file: 1 }; }   // the app fetches it and closes the window itself; the helper on a computer hands it to the page
  async function trPart(E, a, z, st, say, dep) {
    E.say("Application date " + a.slice(8) + "/" + a.slice(5, 7) + " – " + z.slice(8) + "/" + z.slice(5, 7) + "…"); await trDays(E, a, z); if (st !== null) { E.say("Application status: " + (st || "all") + "…"); await trStat(E, st); }
    var g = trLast(E, 0), tot = g && g.total >= 0 ? g.total : trTotal(), wrong = st ? trSeen().filter(function (s) { return nc(s) !== nc(st); }) : []; if (wrong.length) { await sleep(700); if (trSeen().some(function (s) { return nc(s) !== nc(st); })) throw "vWork's list still shows other statuses (" + wrong.join(", ") + ")"; }
    if (!isDays(TRH.date, a, z) && trBox(TRH.date)) throw "vWork changed the application date back"; if (g && askedDays(g.r).length && askedDays(g.r).indexOf(a) < 0) throw "vWork's list was not asked for these dates"; if (tot === 0) return trEnd(trNew(), { from: a, to: z, st: st ? [st] : [], total: 0 });
    say((tot > 0 ? tot + " transfer order" + (tot > 1 ? "s" : "") + " found" : "Transfer orders found") + " · exporting all details…"); var f = await trExport(E, st, say); if (!f.buf) await trGrab(E, f); say("Reading the Excel file…"); var B = trNew();
    try { await trRead(f.buf, B, st || "", function (n) { say("Reading the Excel file: " + n + " IMEIs…"); }); } catch (e) { if (e && e.old) { E.raw = f.buf.byteLength < 9e6 ? b64s(f.buf) : ""; if (!E.raw) throw "This phone's browser part is too old to read the Excel file. Update “Android System WebView” in the Play Store"; throw { file: 1 }; } throw e; }
    if (tot > 0 && B.O.length < tot && a < z && (dep || 0) < 7 && !E.nocap && B.rows >= 100 && (B.O.length < tot * 0.8 || (B.rows >= 1000 && B.rows % 500 === 0))) {   // was the export cut off (too many lines)? Orders without IMEIs are missing too, so one try in halves tells
      E.log("file " + B.O.length + " of " + tot + " orders: halves"); var da = Date.parse(a), dz = Date.parse(z), mid = new Date(da + Math.floor((dz - da) / 864e5 / 2) * 864e5).toISOString().slice(0, 10), nx = new Date(Date.parse(mid) + 864e5).toISOString().slice(0, 10), H2 = [[a, mid], [nx, z]], P = [], J2 = null, sum = 0;
      for (var i = 0; i < 2; i++) { P[i] = await trPart(E, H2[i][0], H2[i][1], null, say, 9); sum += P[i].O.length; } if (sum <= B.O.length) { E.nocap = 1; return trEnd(B, { from: a, to: z, st: st ? [st] : [], total: tot }); }
      for (i = 0; i < 2; i++) if (P[i].total > P[i].O.length && H2[i][0] < H2[i][1]) P[i] = await trPart(E, H2[i][0], H2[i][1], null, say, (dep || 0) + 1); J2 = trJoin(P[0], P[1]); J2.st = st ? [st] : []; J2.total = tot; J2.O.forEach(function (o) { if (!o.s && st) o.s = st; }); return J2;
    }
    return trEnd(B, { from: a, to: z, st: st ? [st] : [], total: tot });
  }
  async function trFlow(E) {
    var J = E.job, S0 = (J.st || []).filter(Boolean), t0 = Date.now(), T = null; if (S0.length >= TRST.length) S0 = []; imsHooks(); E.step(5, "Opening vWork…"); await until(function () { return atTop(E); }, 60000, 40); E.step(8, "Opening Agent Level 1 transfer…"); var wh = await openRep(E, "t"); if (wh === "frame") throw "The transfer list opened in a window this tool can't read. Export it in vWork and add the file here with “📄 Excel from vWork”";
    var t9 = Date.now(); await until(function () { return trBusy() ? null : trLast(E, 0) ? 1 : Date.now() - t9 > 2500 && trTop(TRH.no) ? 1 : null; }, 12000, 40);
    E.step(16, "Emptying the filters…"); await trClear(E); E.ms.open = Date.now() - t0;
    var L = S0.length ? S0 : [""]; for (var i = 0; i < L.length; i++) { E.pct = 20 + Math.round(24 * i / L.length); T = trJoin(T, await trPart(E, J.from, J.to, L[i], function (m) { E.say(m); }, 0)); }
    T.per = +J.per || 0; T.st = S0; T.from = J.from; T.to = J.to; E.T = T; E.imeis = trPick(T, T.per, 3000); E.ms.orders = Date.now() - t0; try { sessionStorage.setItem("__biimt", JSON.stringify({ id: E.id, T: T, p: E.imeis })); } catch (e) { }
  }
  async function imtMain(E) {
    if (!E.T) { try { var O = JSON.parse(sessionStorage.getItem("__biimt") || "null"); if (O && O.id === E.id) { E.T = O.T; E.imeis = O.p; } } catch (e) { } } if (!E.T) await trFlow(E); var w = E.job.want || {}; if (E.imeis.length && (w.f || w.i || w.v || w.l)) { E.step(46, E.T.O.length + " transfer orders · looking up " + E.imeis.length + " IMEIs…"); try { await imsMain(E); } catch (e) { if (e === "stop") throw e; E.serr = e && e.noco ? "“" + e.noco + "” is not in vWork's company list" : String(e && e.message || e || "").slice(0, 200) || "Something went wrong"; E.stop = 0; await coBack(E); } }
  }
(function () {

const te = typeof TextDecoder !== "undefined" ? new TextDecoder("utf-8") : null;
const u16 = (b, o) => b[o] | (b[o + 1] << 8), u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
function zipEntries(buf) {   // central directory → { name: { off, csize, size, method } }
  const b = new Uint8Array(buf); let e = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 70000); i--) if (u32(b, i) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error("Not an .xlsx file (zip directory not found)");
  let n = u16(b, e + 10), p = u32(b, e + 16); const out = {};
  for (let k = 0; k < n; k++) {
    if (u32(b, p) !== 0x02014b50) break;
    const method = u16(b, p + 10), csize = u32(b, p + 20), size = u32(b, p + 24), nl = u16(b, p + 28), xl = u16(b, p + 30), cl = u16(b, p + 32), lho = u32(b, p + 42);
    const name = te.decode(b.subarray(p + 46, p + 46 + nl));
    const lnl = u16(b, lho + 26), lxl = u16(b, lho + 28);
    out[name] = { off: lho + 30 + lnl + lxl, csize, size, method };
    p += 46 + nl + xl + cl;
  }
  return out;
}
function entryStream(buf, en) {
  const part = new Blob([new Uint8Array(buf, en.off, en.csize)]).stream();
  const s = en.method === 8 ? part.pipeThrough(new DecompressionStream("deflate-raw")) : part;
  return s.pipeThrough(new TextDecoderStream());
}
async function entryText(buf, en) { const r = entryStream(buf, en).getReader(); let s = ""; for (;;) { const { done, value } = await r.read(); if (done) break; s += value; } return s; }
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const unx = (s) => (s.indexOf("&") < 0 ? s : s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (m, e) => (e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e.toLowerCase()] || m)));
const colIx = (ref) => { let n = 0, i = 0; for (; i < ref.length; i++) { const c = ref.charCodeAt(i); if (c < 65 || c > 90) break; n = n * 26 + c - 64; } return n - 1; };
const tText = (x) => { let s = "", m; const re = /<t\b[^>]*>([\s\S]*?)<\/t>|<t\b[^>]*\/>/g; while ((m = re.exec(x))) s += m[1] || ""; return unx(s); };

async function sharedStrings(buf, ents) {
  const en = ents["xl/sharedStrings.xml"]; if (!en) return [];
  const r = entryStream(buf, en).getReader(), out = []; let s = "";
  for (;;) {
    const { done, value } = await r.read(); if (value) s += value;
    let k = s.lastIndexOf("</si>"); if (k < 0 && !done) continue;
    const chunk = k >= 0 ? s.slice(0, k + 5) : s; s = k >= 0 ? s.slice(k + 5) : "";
    const re = /<si>([\s\S]*?)<\/si>|<si\/>/g; let m; while ((m = re.exec(chunk))) out.push(m[1] ? tText(m[1]) : "");
    if (done) break;
  }
  return out;
}
async function sheetList(buf, ents) {
  const wb = ents["xl/workbook.xml"] ? await entryText(buf, ents["xl/workbook.xml"]) : "", rel = ents["xl/_rels/workbook.xml.rels"] ? await entryText(buf, ents["xl/_rels/workbook.xml.rels"]) : "";
  const R = {}; let m; const rr = /<Relationship\b[^>]*>/g; while ((m = rr.exec(rel))) { const id = /Id="([^"]+)"/.exec(m[0]), t = /Target="([^"]+)"/.exec(m[0]); if (id && t) R[id[1]] = t[1].replace(/^\/?(xl\/)?/, "xl/"); }
  const out = []; const sr = /<sheet\b[^>]*>/g; while ((m = sr.exec(wb))) { const nm = /name="([^"]*)"/.exec(m[0]), id = /r:id="([^"]+)"/.exec(m[0]); const path = id && R[id[1]]; if (nm && path && ents[path]) out.push({ name: unx(nm[1]), path }); }
  if (!out.length) Object.keys(ents).filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort().forEach((k, i) => out.push({ name: "Sheet" + (i + 1), path: k }));
  return out;
}
async function streamSheet(buf, en, ss, sink, prog) {
  const r = entryStream(buf, en).getReader(); let s = "", rowNo = 0, got = 0, stop = false;
  const cellRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
  const doRow = (x) => {
    const cells = []; let m, seq = 0; cellRe.lastIndex = 0;
    while ((m = cellRe.exec(x))) {
      const at = m[1], ref = /\br="([A-Z]+)\d*"/.exec(at), ix = ref ? colIx(ref[1]) : seq; seq = ix + 1;
      const t = (/\bt="([^"]+)"/.exec(at) || [])[1] || "n", inner = m[2] || ""; let v = "";
      if (t === "inlineStr") v = tText(inner);
      else { const vv = /<v>([\s\S]*?)<\/v>/.exec(inner); const raw = vv ? vv[1] : ""; v = t === "s" ? (ss[+raw] != null ? ss[+raw] : "") : t === "n" ? (raw === "" ? "" : +raw) : t === "b" ? raw === "1" : unx(raw); }
      cells[ix] = v;
    }
    for (let i = 0; i < cells.length; i++) if (cells[i] === undefined) cells[i] = "";
    return cells;
  };
  for (;;) {
    const { done, value } = await r.read();
    if (value) { s += value; got += value.length; }
    let k = s.lastIndexOf("</row>");
    if (k >= 0) {
      const chunk = s.slice(0, k + 6); s = s.slice(k + 6);
      const re = /<row\b([^>]*)>([\s\S]*?)<\/row>/g; let m;
      while ((m = re.exec(chunk))) {
        const rn = /\br="(\d+)"/.exec(m[1]), at = rn ? +rn[1] - 1 : rowNo;
        while (rowNo < at) { if (sink.row([]) === false) stop = true; rowNo++; }   // keep blank rows so row numbers stay right
        if (sink.row(doRow(m[2])) === false) stop = true; rowNo++;
        if (stop) break;
      }
      if (prog) prog(got);
    }
    if (done || stop) { if (stop) try { r.cancel(); } catch (e) { /* ignore */ } break; }
  }
  if (sink.end) sink.end();
  return rowNo;
}
async function streamCsv(file, name, opts) {
  const sink = opts.onSheet(name); if (!sink) return;
  const r = file.stream().pipeThrough(new TextDecoderStream()).getReader(); let s = "", got = 0;
  const sep = /\.tsv$/i.test(name) ? "\t" : null; let SEP = sep;
  const parse = (line) => { if (!SEP) SEP = (line.split("\t").length > line.split(",").length) ? "\t" : ","; const out = []; let cur = "", q = false;
    for (let i = 0; i < line.length; i++) { const c = line[i]; if (q) { if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; } else if (c === '"') q = true; else if (c === SEP) { out.push(cur); cur = ""; } else cur += c; }
    out.push(cur); return out.map((x) => (/^-?\d+(\.\d+)?$/.test(x) && x.length < 16 && !/^0\d/.test(x) ? +x : x)); };
  for (;;) { const { done, value } = await r.read(); if (value) { s += value; got += value.length; } const L = s.split(/\r?\n/); s = done ? "" : L.pop(); for (const l of L) if (l !== "" && sink.row(parse(l)) === false) { try { r.cancel(); } catch (e) { /* ignore */ } done || 0; break; } if (opts.onProgress) opts.onProgress(got, file.size); if (done) break; }
  if (sink.end) sink.end();
}
async function streamBook(file, opts) {
  const name = file.name || "file";
  if (/\.(csv|tsv|txt)$/i.test(name)) return streamCsv(file, name, opts);
  const buf = await file.arrayBuffer(), ents = zipEntries(buf), ss = await sharedStrings(buf, ents), sheets = await sheetList(buf, ents);
  const total = sheets.reduce((a, s) => a + (ents[s.path].size || 0), 0); let base = 0;
  for (const sh of sheets) {
    const sink = opts.onSheet(sh.name); if (!sink) { base += ents[sh.path].size || 0; continue; }
    await streamSheet(buf, ents[sh.path], ss, sink, opts.onProgress ? (g) => opts.onProgress(base + g, total) : null);
    base += ents[sh.path].size || 0;
  }
}

W.__biXL = { streamBook: streamBook };
})();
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
      if (!J.nocheck && !E.pos && E.sfc.length && open().length) for (var q = 0, SF = E.sfc.slice(); q < Math.min(3, SF.length) && open().length; q++) {
        E.step(o.base + o.span, "Checking the missing ones in " + SF[q] + "…"); var RS = await onScr(E, SF[q], open(), null); if (!RS.rows.length) continue; putI(E, realCo(E, SF[q]), RS, open()); E.log("quick way wrong"); E.swOk = 0; E.swBad = 3; if (E.half) E.hfBad = 9; E.pos = 1; E.dnc = dn = dn.filter(function (d) { return d === SF[q] || !inL(SF, d); }); return await walk(E, L, o);
      }
      if (Object.keys(bad).length && !E.badTry && open().length && !E.werr) { E.badTry = 1; Object.keys(bad).forEach(function (k) { if (!/not in|needs a tap/.test(bad[k])) delete bad[k]; }); if (names().length) return await walk(E, L, o); }   // what failed on the way gets a second try
    } finally { E.walk = 0; E.once = 0; save(1); }
    if (E.werr && !dn.length) throw E.werr;
  }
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
  /*@@IMSEND*/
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
      if (now - (E.cAt || 0) < 700) return; E.cAt = now; E.k = (E.k || 0) + 1; if (!E.rst && filled("v").length) { E.rst = 1; var rb = resetBtn(repBox("v")); if (rb) { pressIt(rb); return say("Emptying the filters of the report…"); } } var c = clearPeriod(E.k);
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
    if (job && /^im[stwp]$/.test(job.op || "")) return imsRun(job);   // 🔎 IMEI search engine (tools/robots/ims.js) + 🚚 transfer orders (imt.js)
    if (job && job.op) return eimRun(job);
    try {
      lims(job);
      var PQ = W.__biPk; if (PQ && job && PQ.id === job.id && PQ.q.length) return pkOut(PQ, 60);
      var M = W.__biEvdDone; if (M && (!job || !job.mode || job.id === M.id)) return outDone(M, job);
      var S = load();
      hookNet();
      if (job && job.mode === "evd" && (!S || S.id !== job.id)) { S = { id: job.id, f: job.f || {}, max: Math.max(1, Math.min(2000, job.max || 400)), st: "open", tick: 0, t0: 0, fi: 0, pages: 0 }; save(S); W.__biEvdData = null; W.__biEvdFast = null; W.__biEvdReq = null; }
      if (!S) return out({ s: "err", msg: "No job" });
      W.__biEvdId = S.id;
      if (S.done) return outDone(S.done, job);
      var X = W.__biEvdData || (W.__biEvdData = { heads: [], rows: [], seen: {}, size: 0, trunc: false });
      var fin = function (s, msg) { var F0 = W.__biEvdFast || {}; S.done = { s: s, mode: "evd", id: S.id, msg: msg, heads: X.heads, rows: X.rows.map(function (r) { return r.map(cut); }), total: S.total || X.rows.length, trunc: X.trunc, sum: X.sum || null, f: S.f, cf: S.cf || [], pk: S.pk || [], pkd: S.pkd || undefined, diag: { dbg: S.dbg || [], lf: S.lf || [], fast: !!(F0.done && !F0.err), err: F0.err || (F0.on ? "" : "no list request seen"), keys: (F0.keys || []).slice(0, 90), dateFix: !!F0.dateFix, rv: 1 } }; W.__biEvdDone = S.done; try { sessionStorage.setItem(KEY, JSON.stringify({ id: S.id, done: { s: s, mode: "evd", id: S.id, msg: msg + " (open the tool again to see them)", heads: [], rows: [] } })); } catch (e) { } return outDone(S.done, job); };
      if (job && job.stop) { var FS0 = W.__biEvdFast, P0 = W.__biPk; if (FS0) FS0.stop = 1; if (P0 && P0.id === S.id && X.heads.length === 0 && FS0 && FS0.heads) { X.heads = FS0.heads; S.pkd = { nb: P0.nb, n: P0.nn || 0, rm: P0.rm, notes: [] }; } return fin("stopped", "Stopped — " + X.rows.length + " rows read"); }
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
        if (sub && sub.s === "part") { if (sub.q !== W.__biEvdPq) { W.__biEvdPq = sub.q; return out(Object.assign({}, sub, { id: S.id })); } return out({ s: "run", pct: sub.pct, msg: "Taking over the rows…" }); }
        if (!sub && since() > 20) return fin("err", fr ? "The report window didn't answer — update the BI app to 11.3 (computer: BI helper 2.8.6)" : "The report window closed");
        return out(sub ? { s: "run", pct: sub.pct, msg: sub.msg } : { s: "run", pct: 10, msg: "Starting inside the report window…" });
      }
      if (S.st === "open") {   // Workbench → EMI Mgmt → Affordability Mgmt → EMI validation detail
        if (formOn()) { step("filters"); return out({ s: "run", pct: 10, msg: "EMI validation detail open" }); }
        var ff = W === W.top || true ? foreignFrame() : null;
        if (ff && (S.tapLk || /emi\s*validation\s*detail/i.test(qa("[class*=active],[class*=selected],[aria-selected=true],[aria-current]").map(txt).join(" "))) && since() > 3) {
          S.deleg = 1; S.subJob = { id: S.id + "f", mode: "evd", f: S.f, max: (job && +job.max) || 1000000, big: !!(job && job.big), pack: job && job.pack ? 1 : 0 }; S.t0 = S.tick; W.__biEvdSub = null; save(S);   // max = the full row limit (not the screen-page count) — else the report window stopped at 50,000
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
      if (S.st === "filters") {   // ☑ every list of the form: opened once, each value searched and ticked, checked, closed (evdFilters works on its own, this only tells how far it is)
        var PW = W.__biEvdPick; if (!PW || PW.id !== S.id) { PW = W.__biEvdPick = { id: S.id, pct: 12, msg: "Setting the filters…", cf: [], pk: [], dbg: [] }; evdFilters(f, PW).then(function () { PW.done = 1; }, function (e) { PW.err = String(e && e.message || e).slice(0, 120); PW.dbg.push("filters: " + PW.err); FIELDS.forEach(function (d) { if (wants(f, d[0]).length && !(PW.ok || {})[d[0]]) PW.cf.push(d[0]); }); PW.done = 1; }); }
        if (!PW.done && since() < 260) return out({ s: "run", pct: PW.pct, msg: PW.msg }); if (!PW.done) FIELDS.forEach(function (d) { if (wants(f, d[0]).length && !(PW.ok || {})[d[0]]) PW.cf.push(d[0]); });
        S.cf = PW.cf.slice(); S.pk = PW.pk; S.dbg = PW.dbg.slice(-8); if (PW.none) return fin("err", PW.none); closeDrop(); step("imei"); return out({ s: "run", pct: 26, msg: PW.pk.length ? "Select product: " + pkTxt(PW.pk) : "Filters set" });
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
        S.total = totalNum(); if (!f.from && !f.to || !S.cf || !S.cf.length) { var z0 = (W.__biEimNet || []).filter(function (q) { return q.at >= (W.__biEvdQAt || 0) && reqWith(q.rq, 1, 10) && /"(list|rows|records|data|items|result)"\s*:\s*\[\s*\]/i.test(q.t.slice(0, 4000)); }).pop(), dz = z0 && fixDates(z0.rq, f.from, f.to); if (z0 && !W.__biEvdReq && dz && String(dz.body) === String(z0.rq.body) && dz.url === z0.rq.url) try { if (totalIn(JSON.parse(z0.t)) === 0) return fin("err", "No rows for these filters" + (S.pk && S.pk.length ? " · Select product: " + pkTxt(S.pk) : "")); } catch (x) { } }
        step("read");
      }
      if (S.st === "read") {
        if (busy()) { if (since() > 90) return fin(X.rows.length ? "done" : "err", "vWork stopped loading"); return out({ s: "run", pct: 40, msg: "Loading…" }); }
        var t = tableEl();
        if (!t) { if (/set more filter criteria/i.test(qa("body").map(txt).join(" "))) return fin("err", "vWork needs a filter: give a Validation Period or IMEIs"); if (since() > 40) return fin(X.rows.length ? "done" : "err", X.rows.length ? "Read " + X.rows.length + " rows" : "No report table on the screen"); return out({ s: "run", pct: 40, msg: "Waiting for the report…" }); }
        if (S.pgWait) { if (since() < 2) return out({ s: "run", pct: 42, msg: "Opening page " + (S.pages + 1) + "…" }); S.pgWait = 0; var sc0 = scroller(t); if (sc0) { sc0.scrollTop = 0; try { sc0.dispatchEvent(new Event("scroll")); } catch (x) { } } save(S); return out({ s: "run", pct: 42, msg: "Reading page " + (S.pages + 1) + "…" }); }
        var FS = W.__biEvdFast;
        if (FS && FS.on) {
          if (FS.err) { FS.on = 0; S.slow = 1; save(S); }
          else if (!FS.done) return out({ s: "run", pct: FS.byDay ? Math.min(95, 42 + Math.round(53 * (FS.dayN - 1) / Math.max(1, FS.days))) : Math.min(95, 42 + Math.round(53 * FS.got / Math.max(1, FS.total))), msg: FS.byDay ? "⚡ Fast read day by day · day " + FS.dayN + " of " + FS.days + " (" + FS.day + ") · " + FS.got.toLocaleString("en-IN") + " rows so far" : "⚡ Fast read · " + FS.got + (FS.total > 0 ? " of " + FS.total : "") + " rows · " + (FS.heads || []).length + " columns" });
          else if (FS.pk) { X.heads = FS.heads; X.rows = []; S.lf = FS.pk.notes; S.pkd = FS.pk; S.total = FS.total > 0 ? FS.total : FS.got; save(S); if (FS.pk.err) return fin("err", "The rows couldn't be packed: " + FS.pk.err); if (!FS.pk.n && FS.got) return fin("err", "vWork has " + FS.got + " rows for this period, but none of " + (wants(f, "product").join(", ") || "your filters")); return fin("done", "⚡ Read all " + FS.got + (FS.total > 0 && FS.total !== FS.got ? " of " + FS.total : "") + " rows · " + X.heads.length + " columns" + (FS.pk.rm ? " · " + FS.pk.rm + " rows outside the filters removed" : "") + (FS.trunc ? " · stopped at " + ROWMAX + " rows" : "")); }
          else { X.heads = FS.heads; X.sum = FS.sum || null; var LF = localFilter(FS.heads, FS.rows, f, S.pk); X.rows = LF.rows; S.lf = LF.notes; X.trunc = !!FS.trunc; S.total = FS.sum ? FS.sum.total : LF.rows.length < FS.rows.length ? LF.rows.length : FS.total > 0 ? FS.total : FS.rows.length; save(S); var nAll = FS.kp ? FS.got : FS.sum ? FS.sum.total : FS.rows.length, cut0 = FS.sum ? (FS.kp ? nAll - FS.sum.total : 0) : nAll - X.rows.length, n1 = FS.sum ? FS.sum.total : X.rows.length; if (!n1 && nAll) return fin("err", "vWork has " + nAll + " rows for this period, but none of " + (wants(f, "product").join(", ") || "your filters")); return fin("done", "⚡ Read all " + nAll + (FS.total > 0 && FS.total !== nAll ? " of " + FS.total : "") + " rows" + (FS.sum ? " (first " + X.rows.length + " in full detail, all in the analysis)" : "") + " · " + X.heads.length + " columns" + (cut0 > 0 ? " · " + n1 + " match your filters" + (FS.kp ? " (vWork didn't take " + FS.kp.map(function (k) { return LBL[k]; }).join(", ") + ": the BI app kept the right rows)" : "") : "") + (S.pk && S.pk.length ? " · Select product: " + pkTxt(S.pk) : "") + (FS.miss ? " (" + FS.miss + " pages didn't answer — read again)" : "") + (FS.samePage ? " (vWork sent only one page)" : "") + (FS.byDay ? " · read day by day (" + FS.days + " days)" : "") + (FS.capDays && FS.capDays.length ? " · ⚠ vWork stopped at 50,000 on " + FS.capDays.join(", ") : "") + (FS.sum && FS.sum.drop && FS.sum.drop.length ? " · to keep all rows on the phone these breakdowns were folded away: " + FS.sum.drop.join(", ") : "") + (X.trunc ? " (limit of " + ROWMAX.toLocaleString("en-IN") + " rows — narrow the dates)" : "") + tIn(FS.t0)); }
        }
        var R = readTable(t);
        if (!S.slow && !W.__biEvdReq && since() >= 1) {   // the period on the screen had no rows: vWork's request is known all the same — the right dates are put on it
          var e0 = (W.__biEimNet || []).filter(function (q) { return q.at >= (W.__biEvdQAt || 0) && /\d{4}-\d{2}-\d{2}|\d{15}/.test(String(q.rq.body || "") + decodeURIComponent(String(q.rq.url || "").replace(/%(?![0-9a-f]{2})/gi, "%25"))) && reqWith(q.rq, 1, 10) && /"(list|rows|records|data|items|result)"\s*:/i.test(q.t.slice(0, 4000)); }).pop();
          if (e0) { try { e0.rq.total = totalIn(JSON.parse(e0.t)); } catch (x) { e0.rq.total = -1; } W.__biEvdReq = e0.rq; }
        }
        if (!S.slow && !S.fastTry && W.__biEvdReq) { S.fastTry = 1; save(S); startFast(R.heads, R.rows, f, S.total || totalNum(), S.cf, S.pk); return out({ s: "run", pct: 43, msg: "⚡ Fast read starting…" }); }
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
