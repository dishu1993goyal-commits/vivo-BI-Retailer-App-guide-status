/* vivo BI · 🧩 vWork model configuration — EMI Mgmt → EMI configuration → Installment product configuration → + New.
   For every row of the person's Excel: Category (drop-down) · Model Version/SPU (searchable list) · Installment products are
   referred to as 1 · abbreviation 2 · referred to as 3 → Confirm. Several rows go in one form (the “+” row button); if vWork
   refuses a form, its rows are tried again one by one so the bad row is found. A row whose model is not in vWork's list is
   reported, never guessed. On the login page it only fills the vWork login saved on this device; a captcha is the person's.
   With job.check the first form waits for the person to press Confirm themselves.
   window.__biMcfgRun(job), job = { id, mode: "mcfg", rows: [{ n, c, m, r1, r2, r3 }], batch: 10, check: true }
   Returns JSON { s: login|run|you|done|err|stopped, msg, pct, res: [{ n, ok, msg }], ok, fail } */
(function () {
  var W = window, D0 = document, KEY = "__bimcfg";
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
  function esc0() { docs().forEach(function (d) { try { d.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", keyCode: 27, bubbles: true })); } catch (x) { } }); }
  // ---------- drop-downs (Element / Ant / vxe): the list that opened, its options, its search box ----------
  function nrm(v) { return String(v || "").toLowerCase().replace(/[✓✔]/g, "").replace(/[^a-z0-9一-鿿]+/g, ""); }
  function esc0() { docs().forEach(function (d) { try { d.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", keyCode: 27, bubbles: true })); } catch (x) { } }); }
  function pops() { return [].filter.call(qa(".el-select-dropdown,.el-cascader__dropdown,.el-popper,.ant-select-dropdown,.ant-cascader-dropdown,.ant-cascader-menus,.vxe-select--panel,.ivu-select-dropdown,.arco-trigger-popup,[role=listbox],[class*=dropdown],[class*=popper],[class*=popover]"), function (d) { return vis(d) && !/hidden/.test(typeof d.className === "string" ? d.className : "") && d.getBoundingClientRect().height > 20; }); }
  function popNear(el) {   // the open list closest under the box that was tapped
    var L = pops(); if (!L.length) return null; var r = el.getBoundingClientRect();
    L = L.filter(function (d) { return !L.some(function (o) { return o !== d && d.contains(o) && vis(o); }) || d.querySelector("input,li,[role=option]"); });
    L.sort(function (a, b) { var A = a.getBoundingClientRect(), B = b.getBoundingClientRect(); return Math.abs(A.left - r.left) + Math.abs(A.top - r.bottom) - (Math.abs(B.left - r.left) + Math.abs(B.top - r.bottom)); });
    return L[0];
  }
  function optionsIn(p) { var o = [].filter.call(p.querySelectorAll(".el-select-dropdown__item,.el-cascader-node,.el-cascader__suggestion-item,.ant-select-item-option,.ant-cascader-menu-item,.vxe-select-option,[role=option],[role=menuitem],li"), vis); if (!o.length) o = [].filter.call(p.querySelectorAll("div,span"), function (e) { return vis(e) && !e.children.length && txt(e); }); return o.filter(function (e) { return !o.some(function (x) { return x !== e && e.contains(x); }); }); }
  function pick(p, want, loose) {
    var O = optionsIn(p), w = nrm(want), T = O.map(function (o) { return nrm(o.getAttribute("title") || txt(o)); });
    var i = T.indexOf(w); if (i < 0 && loose) i = T.findIndex(function (t) { return t && t.length >= w.length && t.slice(-w.length) === w; });   // "Smart terminal / vivo …" in a search result
    return i < 0 ? null : (O[i].closest("li,[role=option],.el-cascader-node,.ant-cascader-menu-item,.el-select-dropdown__item,.ant-select-item-option") || O[i]);
  }
  function shown(c) { if (!c) return ""; var t = c.querySelector(".el-select__selected-item:not(.is-transparent),.el-cascader__tags,.ant-select-selection-item,.ant-cascader-picker-label,.vxe-select-label,[class*=selected-item],[class*=label]"); if (t && txt(t)) return t.getAttribute("title") || txt(t); var i = c.tagName === "INPUT" ? c : c.querySelector("input"); if (i && i.value) return i.value; var x = txt(c); return /^pls\.?\s*(select|enter)$|^please/i.test(x) ? "" : x; }
  function same(a, b) { var A = nrm(String(a).replace(/(\.\.\.|…)\s*$/, "")), B = nrm(b); return !!A && (A === B || (A.length >= 6 && B.indexOf(A) === 0)); }
  // ---------- the "New installment products" form ----------
  function title() { var a = [].filter.call(qa("h1,h2,h3,h4,h5,header,div,span,p,label"), function (e) { var t = txt(e); return t.length <= 40 && /^(new|add|edit)\s+installment products?$/i.test(t) && vis(e); }); return a.filter(function (e) { return !a.some(function (o) { return o !== e && e.contains(o); }); })[0] || null; }
  function dlg() {   // the drawer / pop-up that holds the form
    var t = title(); if (!t) return null; var e = t;
    while (e && e.parentElement) { e = e.parentElement; if (e.querySelector && /category/i.test(txt(e).slice(0, 3000)) && /model\s*version/i.test(txt(e).slice(0, 3000)) && e.querySelector("input")) return e; }
    return null;
  }
  var HEADS = { c: /^category\s*\*?$/i, m: /^model\s*version\s*\/?\s*spu\s*\*?$/i, r1: /referred\s*to\s*as\s*1\s*\*?$/i, r2: /abbreviation\s*2\s*\*?$/i, r3: /referred\s*to\s*as\s*3\s*\*?$/i };
  function heads(D) {
    var H = {}; Object.keys(HEADS).forEach(function (k) {
      var c = [].filter.call(D.querySelectorAll("th,[class*=header] div,[class*=header] span,div,span,label"), function (e) { var x = txt(e); return vis(e) && x.length < 70 && HEADS[k].test(x); });
      c = c.filter(function (e) { return !c.some(function (o) { return o !== e && e.contains(o); }); }); var e = c[0]; if (e) H[k] = (e.closest("th,[class*=header-cell],[class*=column]") || e).getBoundingClientRect();
    }); return H;
  }
  function rowsOf(D, H) {   // the numbered rows (1, 2, 3 …) of the form, top to bottom
    if (!H.c) return []; var hb = H.c.bottom;
    var N = [].filter.call(D.querySelectorAll("td,div,span"), function (e) { var r = e.getBoundingClientRect(); return vis(e) && /^\d{1,3}$/.test(txt(e)) && !e.querySelector("input") && r.top >= hb - 2 && r.right <= H.c.left + 6 && r.width < 90; });
    N = N.filter(function (e) { return !N.some(function (o) { return o !== e && e.contains(o); }); });
    var seen = {}; return N.map(function (e) { var tr = e.closest("tr,[class*=row]"), r = (tr && tr.getBoundingClientRect().height < 140 ? tr : e).getBoundingClientRect(); return { n: +txt(e), top: r.top, bottom: Math.max(r.bottom, e.getBoundingClientRect().bottom), cy: (r.top + r.bottom) / 2 }; })
      .filter(function (r) { if (seen[r.n]) return false; seen[r.n] = 1; return true; }).sort(function (a, b) { return a.top - b.top; });
  }
  function ctrl(D, h, row, kind) {   // the box in this row under this heading
    if (!h || !row) return null;
    var sel = kind === "text" ? "input:not([type=hidden]):not([type=checkbox]),textarea" : ".el-select,.el-cascader,.el-select-v2,.ant-select,.ant-cascader-picker,.vxe-select,.ivu-select,.ivu-cascader,[class*=cascader],[class*=select]:not([class*=select-]):not([class*=selection]),input";
    var best = null, bd = 1e9;
    [].forEach.call(D.querySelectorAll(sel), function (e) { if (!vis(e)) return; var r = e.getBoundingClientRect(), cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
      if (cx < h.left - 4 || cx > h.right + 4 || cy < row.top - 6 || cy > row.bottom + 6) return; var d = Math.abs(cy - row.cy) + (e.tagName === "INPUT" && kind !== "text" ? 3 : 0); if (d < bd) { bd = d; best = e; } });
    if (best && kind !== "text") best = best.closest(".el-select,.el-cascader,.el-select-v2,.ant-select,.ant-cascader-picker,.vxe-select,.ivu-select,.ivu-cascader") || best;
    return best;
  }
  function cellText(D, h, row) {   // everything shown in this row's cell (labels, chosen values, input values)
    if (!h || !row) return ""; var out = [], c0 = ctrl(D, h, row, "sel"), cell = c0 && c0.closest("td,[class*=table-cell],[class*=cell]");
    if (cell && !(cell.getBoundingClientRect().height < 200)) cell = null;
    [].forEach.call((cell || D).querySelectorAll("*"), function (e) { if (!vis(e)) return; var r = e.getBoundingClientRect(), cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2; if (!cell && (cx < h.left - 2 || cx > h.right + 2 || cy < row.top + 1 || cy > row.bottom - 1)) return;
      if (e.tagName === "INPUT" || e.tagName === "TEXTAREA") { if (e.value) out.push(e.value); return; } if (e.tagName === "SELECT") { if (e.selectedIndex >= 0 && e.value) out.push(e.options[e.selectedIndex].text); return; }
      var own = ""; [].forEach.call(e.childNodes, function (c) { if (c.nodeType === 3) own += c.nodeValue; }); own = own.replace(/\s+/g, " ").trim(); if (own && !/^pls\.?\s*(select|enter)$|^please\s/i.test(own)) out.push(own); if (e.getAttribute("title")) out.push(e.getAttribute("title")); });
    return out.join(" | ");
  }
  function hasIn(text, want) { var w = nrm(want); return !!w && text.split(" | ").some(function (t) { var a = nrm(String(t).replace(/(\.\.\.|…)\s*$/, "")); return a && (a === w || (a.length >= 8 && w.indexOf(a) === 0) || (w.length >= 8 && a.indexOf(w) >= 0)); }); }
  function anyOption(want, near, D, loose) {   // the option with this text in any open list (vWork may draw lists anywhere on the page)
    var w = nrm(want), r0 = near ? near.getBoundingClientRect() : null, best = null, bd = 1e9, M = [];
    qa(".el-select-dropdown__item,.el-option,.el-cascader-node,.el-cascader__suggestion-item,.ant-select-item-option,.ant-cascader-menu-item,.vxe-select-option,.ivu-select-item,.arco-select-option,[role=option],[role=menuitem],li,.el-select-dropdown li span,div,span").forEach(function (e) {
      if (!vis(e) || (near && (near.contains(e) || e.contains(near)))) return; var t = nrm(e.getAttribute("title") || txt(e)); if (!t || t.length > w.length + 40) return;
      if (!(t === w || (loose && t.length > w.length && t.slice(-w.length) === w))) return;
      var inPop = e.closest("[class*=popper],[class*=dropdown],[class*=popup],[class*=cascader],[class*=panel],[class*=option],[role=listbox],[role=menu],ul");
      if (!inPop && (e.closest("td,th,tbody,thead,.el-table,.vxe-table,.ant-table,table,aside,nav,[class*=menu],[class*=sidebar],header") || (D && D.contains(e)))) return;   // never the form's cells, the list behind it or the menus
      M.push(e); });
    M = M.filter(function (e) { return !M.some(function (o) { return o !== e && e.contains(o); }); });   // the item itself, not the list around it
    M.forEach(function (e) { var r = e.getBoundingClientRect(), d = r0 ? Math.abs(r.left - r0.left) + Math.abs(r.top - r0.bottom) : 0; if (d < bd) { bd = d; best = e; } });
    return best ? (best.closest("li,[role=option],.el-select-dropdown__item,.ant-select-item-option,.el-cascader-node,.el-cascader__suggestion-item,.vxe-select-option") || best) : null;
  }
  function nativeSel(c) { return c ? (c.tagName === "SELECT" ? c : c.querySelector("select")) : null; }
  function setNative(sel, want) { var w = nrm(want); for (var i = 0; i < sel.options.length; i++) if (nrm(sel.options[i].text) === w) { sel.selectedIndex = i; sel.dispatchEvent(new Event("input", { bubbles: true })); sel.dispatchEvent(new Event("change", { bubbles: true })); return true; } return false; }
  function key(el, k, code) { var w = el.ownerDocument.defaultView || W; ["keydown", "keyup"].forEach(function (t) { try { el.dispatchEvent(new w.KeyboardEvent(t, { key: k, code: k, keyCode: code, which: code, bubbles: true })); } catch (x) { } }); }
  function diag(D, h, row, what) {   // a short picture of the cell and the open lists, for support when a step fails
    try { var c = []; if (D && h && row) [].forEach.call(D.querySelectorAll("*"), function (e) { var r = e.getBoundingClientRect(), cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2; if (vis(e) && cx >= h.left && cx <= h.right && cy >= row.top && cy <= row.bottom && c.length < 25) c.push(e.tagName.toLowerCase() + "." + String(typeof e.className === "string" ? e.className : "").trim().split(/\s+/).slice(0, 3).join(".") + (e.children.length ? "" : "=" + txt(e).slice(0, 30))); });
      var P = pops().slice(0, 4).map(function (p) { return String(typeof p.className === "string" ? p.className : p.tagName).split(/\s+/).slice(0, 3).join(".") + " [" + optionsIn(p).slice(0, 6).map(function (o) { return txt(o).slice(0, 30); }).join(" / ") + "]"; });
      return what + " · cell: " + c.join(" ; ") + " · lists: " + (P.join(" ; ") || "none open"); } catch (e) { return what + " · " + e.message; }
  }
  function newBox(mc) {   // the search box of the list that opened under the Model box (vWork may keep it on the page while hidden)
    var r0 = mc ? mc.getBoundingClientRect() : null, best = null, bd = 1e9, D = dlg(), cells = D ? [].slice.call(D.querySelectorAll("td input, [class*=cell] input")) : [];
    qa("input").forEach(function (q) { if (!vis(q) || q.readOnly || q.disabled || /hidden|checkbox|radio|file/.test(q.type)) return; var own = mc && mc.contains(q);
      var inPop = !!q.closest("[class*=popper],[class*=dropdown],[class*=popup],[class*=popover],[class*=cascader],[class*=panel],[class*=picker],[role=listbox],[role=dialog] [class*=select]");
      if (!own && cells.indexOf(q) >= 0) return;
      if (!own && !inPop && q.__bimcOld) return;
      var r = q.getBoundingClientRect(); if (r0 && !own && (r.top < r0.top - 10 || r.top - r0.bottom > 420 || Math.abs(r.left - r0.left) > 500)) return;   // just under the Model box
      var d = r0 ? Math.abs(r.left - r0.left) + Math.abs(r.top - r0.bottom) : 0; if (own) d += 300; if (!inPop && !own) d += 150; if (d < bd) { bd = d; best = q; } });
    return best;
  }
  function typeIn(el, v) { setInput(el, v); var w = el.ownerDocument.defaultView || W; try { el.dispatchEvent(new w.CompositionEvent("compositionend", { bubbles: true, data: v })); } catch (x) { } ["keydown", "keyup"].forEach(function (t) { try { el.dispatchEvent(new w.KeyboardEvent(t, { key: "a", bubbles: true })); } catch (x) { } }); try { el.dispatchEvent(new w.Event("change", { bubbles: true })); } catch (x) { } }
  function minusBtn(D, row) {   // the small “–” beside a form row
    var c = [].filter.call(D.querySelectorAll("button,span,i,div,a,svg"), function (e) { if (!vis(e)) return false; var r = e.getBoundingClientRect(), cy = (r.top + r.bottom) / 2, t = txt(e), k = (typeof e.className === "string" ? e.className : "") + " " + (e.getAttribute("aria-label") || "");
      return cy >= row.top - 2 && cy <= row.bottom + 2 && r.width < 40 && (/^[−\-–—]$/.test(t) || /minus|remove|delete/i.test(k)); });
    c = c.filter(function (e) { return !c.some(function (o) { return o !== e && e.contains(o); }); }); return c[0] || null;
  }
  function addBtn(D, rows) {   // the wide "+" under the rows (else the small "+" beside the last row)
    var last = rows[rows.length - 1]; var c = [].filter.call(D.querySelectorAll("button,div,span,a,i,svg"), function (e) { var r = e.getBoundingClientRect(); return vis(e) && (txt(e) === "+" || /plus|add/i.test((typeof e.className === "string" ? e.className : "") + " " + (e.getAttribute("aria-label") || ""))) && (!last || r.top >= last.top - 4); });
    c = c.filter(function (e) { return !c.some(function (o) { return o !== e && e.contains(o); }); });
    c.sort(function (a, b) { return b.getBoundingClientRect().width - a.getBoundingClientRect().width; }); return c[0] || null;
  }
  function confirmBtn() { var D = dlg(), wrap = D; for (var i = 0; i < 4 && wrap && wrap.parentElement; i++) wrap = wrap.parentElement; var L = [].filter.call(qa("button,[role=button],a"), function (b) { return vis(b) && /^(confirm|ok|submit|save|确定|确认|提交|保存)$/i.test(txt(b)) && !b.disabled; }); var inW = L.filter(function (b) { return wrap && wrap.contains(b); }); return inW[0] || L[0] || null; }
  function closeBtn() { var D = dlg(), wrap = D; for (var i = 0; i < 4 && wrap && wrap.parentElement; i++) wrap = wrap.parentElement; var L = [].filter.call(qa(".el-drawer__close-btn,.ant-drawer-close,.el-dialog__headerbtn,.ant-modal-close,[aria-label=Close],[aria-label=close],button,span,i"), function (b) { return vis(b) && (/close/i.test((typeof b.className === "string" ? b.className : "") + " " + (b.getAttribute("aria-label") || "")) || /^(×|✕|cancel|取消)$/i.test(txt(b))); }); var inW = L.filter(function (b) { return wrap && wrap.contains(b); }); return inW[0] || null; }
  function msgs() {   // vWork's pop-up messages after Confirm
    return [].filter.call(qa(".el-message,.ant-message-notice,.ant-message-custom-content,.el-notification,.ant-notification-notice,.el-message-box,.ant-modal-confirm,[class*=message][class*=error],[class*=message][class*=success],[role=alert]"), vis).map(function (e) {
      var c = (typeof e.className === "string" ? e.className : "") + " " + [].map.call(e.querySelectorAll("*"), function (x) { return typeof x.className === "string" ? x.className : ""; }).join(" "), t = txt(e);
      return { t: t.slice(0, 300), ok: /success/.test(c) || /success|成功|created|saved/i.test(t), bad: /error|warning|danger/.test(c) || /fail|error|exist|duplicate|repeat|already|invalid|not\s*allowed|失败|重复|已存在/i.test(t) };
    }).filter(function (m) { return m.t; });
  }
  function formErrs(D) { return D ? [].filter.call(D.querySelectorAll(".el-form-item__error,.ant-form-item-explain-error,[class*=error-msg],[class*=error-tip],.is-error"), vis).map(txt).filter(Boolean) : []; }
  function newBtn() { return leaf(/^\+?\s*new$/i, 12).filter(function (e) { return !dlg(); })[0] || null; }
  function onList() {   // + New on the Installment product configuration page (its menu item is the active one)
    if (!newBtn()) return false;
    var a = leaf(/^installment product c/i, 60).filter(function (e) { return !/serial/i.test(txt(e)); }).some(function (e) { var p = e.closest("li,a,[class*=menu-item],[class*=item]") || e; return /active|selected|current/i.test((typeof p.className === "string" ? p.className : "") + " " + (typeof e.className === "string" ? e.className : "")) || p.getAttribute("aria-current") === "page"; });
    return a || /model\s*version/i.test(qa("th,[class*=header]").map(txt).join(" "));
  }

  // Keeps the helper's message card out of the way (bottom-left, fades to a small chip) — works with older helpers too.
  function barFix() {
    try {
      var b = document.getElementById("__bix_bar"); if (!b || b.getAttribute("data-bix")) return;   // newer helper handles this itself
      var t = b.textContent || "";
      if (!b.__bimc) {
        b.__bimc = 1;
        b.addEventListener("mouseenter", function () { b.__hov = 1; show(); });
        b.addEventListener("mouseleave", function () { b.__hov = 0; b.__same = 0; });
      }
      function show() { var st = b.style; st.left = "12px"; st.top = "auto"; st.bottom = "12px"; st.transform = "none"; st.maxWidth = "min(420px,88vw)"; st.fontSize = "12.5px"; st.padding = "9px 12px"; st.opacity = "1"; st.whiteSpace = "pre-line"; st.overflow = ""; st.transition = "opacity .4s"; }
      if (t !== b.__last) { b.__last = t; b.__same = 0; show(); return; }
      if (b.__hov) return;
      if (++b.__same >= 5) { var st = b.style; st.maxWidth = "150px"; st.whiteSpace = "nowrap"; st.overflow = "hidden"; st.opacity = ".45"; st.padding = "5px 9px"; }
    } catch (e) { }
  }
  // Speed: the helper only calls in every ~1.3 s, so while the form is being filled the robot drives itself every 150 ms
  // (timeouts stay the same in real time: each fast step counts as a fraction of a tick).
  var FAST = { new: 1, fill: 1, confirm: 1, wait: 1, close: 1 }, PUMP_MS = 150;
  function pumpOn(job) {
    W.__bimcJob = job;
    if (W.__bimcPump && Date.now() - (W.__bimcBeat || 0) < 3000) return;
    clearInterval(W.__bimcPump);
    W.__bimcPump = setInterval(function () {
      W.__bimcBeat = Date.now();
      var S = load(); if (!S || S.done || W.__biMcfgDone || !FAST[S.st]) { if (!S || S.done || W.__biMcfgDone) { clearInterval(W.__bimcPump); W.__bimcPump = 0; } return; }
      if (W.__bimcIn) return; W.__bimcIn = 1;
      try { W.__bimcLast = core(W.__bimcJob, PUMP_MS / 1300); } catch (e) { } W.__bimcIn = 0;
    }, PUMP_MS);
    W.__bimcBeat = Date.now();
  }
  W.__biMcfgRun = function (job) {
    barFix();
    if (job && job.stop) { clearInterval(W.__bimcPump); W.__bimcPump = 0; return core(job, 1); }
    var S0 = load();
    if (S0 && !S0.done && FAST[S0.st] && W.__bimcPump && Date.now() - (W.__bimcBeat || 0) < 3000 && W.__bimcLast && (!job || S0.id === job.id)) return W.__bimcLast;
    var r = core(job, 1); W.__bimcLast = r; pumpOn(job); return r;
  };
  function core(job, inc) {
    try {
      var M = W.__biMcfgDone; if (M && (!job || !job.mode || job.id === M.id)) return out(M);
      var S = load();
      if (job && job.mode === "mcfg" && (!S || S.id !== job.id)) { S = { id: job.id, rows: (job.rows || []).slice(0, 400), bs: Math.max(1, Math.min(20, job.batch || 10)), check: !!job.check, res: {}, st: "open", tick: 0, t0: 0, batch: [], k: 0, sub: "", one: 0 }; save(S); }
      if (!S) return out({ s: "err", msg: "No job" });
      if (S.done) return out(S.done);
      var R = S.rows, n = R.length, okN = function () { return Object.keys(S.res).filter(function (k) { return S.res[k].ok; }).length; }, badN = function () { return Object.keys(S.res).filter(function (k) { return !S.res[k].ok; }).length; };
      var fin = function (s, msg) { S.done = { s: s, mode: "mcfg", id: S.id, msg: msg, res: R.map(function (r, i) { var x = S.res[i]; return { n: r.n, ok: x ? !!x.ok : null, msg: x ? x.msg : "Not done" }; }), ok: okN(), fail: badN(), diag: S.diag || "" }; W.__biMcfgDone = S.done; save(S); return out(S.done); };
      if (job && job.stop) return fin("stopped", "Stopped — " + okN() + " created, " + badN() + " failed");
      var lg = loginPage(job); if (lg) return out(lg);
      S.tick = Math.round((S.tick + inc) * 1000) / 1000; save(S);
      var since = function () { return Math.floor(S.tick - S.t0); }, step = function (st) { S.st = st; S.t0 = S.tick; save(S); };
      var pct = function () { return Math.round(5 + 93 * Object.keys(S.res).length / Math.max(1, n)); };
      var pend = function () { var L = []; for (var i = 0; i < n && L.length < (S.one > 0 ? 1 : S.bs); i++) if (!S.res[i]) L.push(i); return L; };
      var mark = function (L, ok, msg) { L.forEach(function (i) { S.res[i] = { ok: ok, msg: msg }; }); save(S); };
      if (S.tick > 3800) return fin(okN() ? "done" : "err", "Time limit — " + okN() + " created, " + badN() + " failed. Run again for the rest.");
      if (busy()) return out({ s: "run", pct: pct(), msg: "vWork is loading…" });

      if (S.st === "open") {   // EMI Mgmt → EMI configuration → Installment product configuration
        if (dlg()) { step("fill"); S.batch = pend(); S.k = 0; S.sub = ""; save(S); return out({ s: "run", pct: 4, msg: "The form is open" }); }
        if (onList()) { step("new"); return out({ s: "run", pct: 4, msg: "Installment product configuration open" }); }
        var lk = leaf(/^installment product c(onf|…|\.\.\.)?/i, 60).filter(function (e) { return !/serial/i.test(txt(e)); })[0];
        if (lk && since() % 4 === 0) { tap(lk); return out({ s: "run", pct: 3, msg: "Opening Installment product configuration…" }); }
        var cf = leaf(/^emi\s*configuration$/i)[0]; if (cf && !lk && since() % 5 === 1) { tap(cf); return out({ s: "run", pct: 2, msg: "Opening EMI configuration…" }); }
        var app = leaf(/^emi\s*mgmt$/i)[0]; if (app && !cf && !lk && since() % 6 === 2) { tap(app); return out({ s: "run", pct: 2, msg: "Opening EMI Mgmt…" }); }
        var srch = [].filter.call(qa("input"), function (i) { return vis(i) && /search for an app|search/i.test(i.placeholder || ""); })[0];
        if (srch && !app && !cf && !lk && since() > 4 && !S.typed) { setInput(srch, "EMI Mgmt"); S.typed = 1; save(S); }
        if (since() > 70) return fin("err", "Couldn't open EMI Mgmt → EMI configuration → Installment product configuration (does this vWork login have it?)");
        return out({ s: "run", pct: 1, msg: "Looking for EMI Mgmt in vWork…" });
      }
      if (S.st === "new") {   // + New → the form
        var L0 = pend(); if (!L0.length) return fin(badN() ? "done" : "done", okN() + " created" + (badN() ? ", " + badN() + " failed — see the list" : " — all rows done ✅"));
        if (dlg()) { step("fill"); S.batch = L0; S.k = 0; S.sub = ""; S.nbT = 0; save(S); return out({ s: "run", pct: pct(), msg: "Form open · rows " + (L0[0] + 1) + "–" + (L0[L0.length - 1] + 1) + " of " + n }); }
        var nb = newBtn(); if (nb && !busy() && (!S.nbT || S.tick - S.nbT > 1.2 || S.tick < S.nbT)) { S.nbT = S.tick; save(S); tap(nb); return out({ s: "run", pct: pct(), msg: "Pressing + New…" }); }
        if (since() > 30) return fin(okN() ? "done" : "err", "The “+ New” button didn't open the form" + (okN() ? " — " + okN() + " created" : ""));
        return out({ s: "run", pct: pct(), msg: "Waiting for the form…" });
      }
      var D = dlg();
      if (S.st === "fill") {
        if (!D) { if (since() > 12) { step("new"); } return out({ s: "run", pct: pct(), msg: "Waiting for the form…" }); }
        var H = heads(D); if (!H.c || !H.m || !H.r1) { if (since() > 15) return fin("err", "The form's columns weren't found (Category / Model Version/SPU / referred to as 1)"); return out({ s: "run", pct: pct(), msg: "Reading the form…" }); }
        var B = S.batch; if (S.k >= B.length) { step("confirm"); return out({ s: "run", pct: pct(), msg: "All " + B.length + " row(s) filled" }); }
        var i = B[S.k], x = R[i], rows = rowsOf(D, H), row = rows[S.k], lab = "Row " + (i + 1) + "/" + n + " · ";
        if (!row) {   // add a row with “+”
          if (S.addFor !== S.k) { S.addFor = S.k; S.add0 = S.tick; S.addT = 0; save(S); }
          if (!S.addT || S.tick - S.addT > 1.5) { var ab = addBtn(D, rows); if (!ab) return fin("err", "The “+” (add a row) button wasn't found"); tap(ab); S.addT = S.tick; save(S); }
          if (S.tick - S.add0 > 14) { if (S.k > 0) { S.batch = S.batch.slice(0, S.k); save(S); step("confirm"); return out({ s: "run", pct: pct(), msg: "Couldn't add more rows — saving the " + S.k + " filled" }); } return fin("err", "Couldn't add a row to the form"); } return out({ s: "run", pct: pct(), msg: lab + "adding a row…" });
        }
        var cc = ctrl(D, H.c, row, "sel"), mc = ctrl(D, H.m, row, "sel");
        if (!S.sub) { S.sub = "cat"; S.t1 = S.tick; S.tap = 0; S.mo = 0; S.mtry = 0; S.cnode = 0; S.typed = 0; save(S); }
        if (S.sub === "cat") {   // Category: open the drop-down → tap Mobile Phone / Smart terminal → the cell shows it
          var ct = cellText(D, H.c, row);
          if (hasIn(ct, x.c) || (cc && same(shown(cc), x.c))) { S.sub = "mdl"; S.t1 = S.tick; S.tap = 0; S.typed = 0; S.ktry = 0; S.mo = 0; S.mtry = 0; S.cnode = 0; save(S); return out({ s: "run", pct: pct(), msg: lab + "Category: " + x.c }); }
          var ns = nativeSel(cc); if (ns && setNative(ns, x.c)) return out({ s: "run", pct: pct(), msg: lab + "choosing " + x.c + "…" });
          var o = anyOption(x.c, cc, D); if (o) { tap(o); S.picked = (S.picked || 0) + 1; save(S); return out({ s: "run", pct: pct(), msg: lab + "choosing " + x.c + "…" }); }
          var age = S.tick - S.tap;
          if (cc && (!S.tap || age > 1.5)) {   // open it: the box, then its input, then the keyboard, then typing (searchable lists)
            var tr = S.ktry || 0, inp = cc.querySelector("input");
            if (tr % 4 === 0) tap(cc.querySelector(".el-select__wrapper,.el-input__wrapper,.el-input__inner,.ant-select-selector,.vxe-input,.vxe-select") || cc);
            else if (tr % 4 === 1) tap(inp || cc);
            else if (tr % 4 === 2 && inp) { try { inp.focus(); } catch (e2) { } key(inp, "ArrowDown", 40); }
            else if (inp && !inp.readOnly) { setInput(inp, x.c); }
            S.ktry = tr + 1; S.tap = S.tick; save(S);
          }
          if (S.tick - S.t1 > 24 && okN() === 0 && badN() >= 1) { S.diag = S.diag || diag(D, H.c, row, "Category"); mark([i], false, "Category “" + x.c + "” couldn't be chosen in vWork"); return fin("err", "The Category drop-down didn't take “" + x.c + "” — stopped so the other rows aren't marked failed. Send the details from the tool to support."); }
          if (S.tick - S.t1 > 24) { var dg = diag(D, H.c, row, "Category"); mark([i], false, "Category “" + x.c + "” couldn't be chosen in vWork"); S.diag = S.diag || dg; S.batch.splice(S.k, 1); S.sub = ""; save(S); esc0(); if (!S.batch.length) { step("close"); } return out({ s: "run", pct: pct(), msg: lab + "category not chosen" }); }
          return out({ s: "run", pct: pct(), msg: lab + "Category…" });
        }
        if (S.sub === "mdl") {   // Model Version/SPU: click the box → type the model into the search box that opens → click the match below it
          if ((mc && same(shown(mc), x.m)) || hasIn(cellText(D, H.m, row), x.m)) { S.sub = "txt"; S.mo = 0; save(S); return out({ s: "run", pct: pct(), msg: lab + "Model chosen" }); }
          var skipRow = function (why) {   // leave this Excel row, carry on with the next one in the same form row
            S.diag = S.diag || diag(D, H.m, row, "Model"); mark([i], false, why); S.batch.splice(S.k, 1); S.sub = ""; S.mo = 0; S.cnode = 0; S.typed = 0;
            var tt = title(); if (tt) tap(tt);   // closes the open list (not Escape — that can close vWork's form)
            if (S.k >= S.batch.length) { var mb = S.k > 0 ? minusBtn(D, row) : null; if (mb) tap(mb); if (S.k > 0) step("confirm"); else step("close"); }
            save(S); return out({ s: "run", pct: pct(), msg: lab + "model not found — row skipped, carrying on" });
          };
          var sb = newBox(mc);
          if (!S.mo || (!sb && S.tick - S.mo > 1.5 && S.typed !== 1)) {   // open it (box, then its input, then the arrow)
            qa("input").forEach(function (q) { q.__bimcOld = 1; }); var mt = S.mtry || 0;
            var tgt = mt % 3 === 0 ? (mc && (mc.querySelector(".el-select__wrapper,.el-input__wrapper,.ant-select-selector,.el-cascader,.vxe-input") || mc)) : mt % 3 === 1 ? (mc && mc.querySelector("input")) || mc : (mc && mc.querySelector("i,svg,[class*=arrow],[class*=caret],[class*=suffix]")) || mc;
            if (tgt) tap(tgt); S.mtry = mt + 1; S.mo = S.tick; S.typed = 0; save(S);
            return out({ s: "run", pct: pct(), msg: lab + "opening Model Version/SPU…" });
          }
          if (sb && S.typed !== 1 && S.typed !== 2) { tap(sb); typeIn(sb, x.m); S.typed = 1; S.t2 = S.tick; save(S); return out({ s: "run", pct: pct(), msg: lab + "searching “" + x.m.slice(0, 40) + "”…" }); }
          var o2 = anyOption(x.m, mc, D, true);
          if (o2) { tap(o2); S.pk = (S.pk || 0) + 1; save(S); return out({ s: "run", pct: pct(), msg: lab + "choosing the model…" }); }
          if (S.typed === 1 && S.tick - S.t2 > 2.5 && sb) {   // nothing listed: open the category level first (Smart terminal ›), then search again
            var cn = anyOption(x.c, mc, D); if (cn && !S.cnode) { tap(cn); S.cnode = 1; save(S); return out({ s: "run", pct: pct(), msg: lab + "opening " + x.c + " ›…" }); }
            typeIn(sb, x.m.slice(0, 30)); S.typed = 2; S.t2 = S.tick; save(S); return out({ s: "run", pct: pct(), msg: lab + "searching again…" });
          }
          if (S.typed === 2 && S.tick - S.t2 > 3.5) return skipRow("Model “" + x.m + "” is not in vWork's Model Version/SPU list for " + x.c + " — skipped");
          if (S.tick - S.t1 > 34) { S.diag = S.diag || diag(D, H.m, row, "Model"); mark([i], false, "Couldn't choose the model “" + x.m + "”"); S.mo = 0; S.cnode = 0; save(S);
            if (okN() === 0 && badN() <= 1) return fin("err", "The Model Version/SPU list didn't open or take the model — stopped so the other rows aren't marked failed. Tap “📋 Copy details for support” in the tool and paste it in the chat.");
            return skipRow("Couldn't choose the model “" + x.m + "” — skipped"); }
          return out({ s: "run", pct: pct(), msg: lab + "Model Version/SPU…" });
        }
        if (S.sub === "txt") {   // the three “referred to as” boxes
          [["r1", x.r1], ["r2", x.r2], ["r3", x.r3]].forEach(function (p) { if (!p[1]) return; var e = ctrl(D, H[p[0]], row, "text"); if (e && e.value !== p[1]) setInput(e, p[1]); });
          var e1 = ctrl(D, H.r1, row, "text"); if (e1 && x.r1 && e1.value !== x.r1) return out({ s: "run", pct: pct(), msg: lab + "typing…" });
          S.k++; S.sub = ""; save(S); return out({ s: "run", pct: pct(), msg: lab + "done" });
        }
      }
      if (S.st === "close") {   // leave the form without saving (a row couldn't be filled) → start the batch again without it
        if (!D) { step("new"); S.redo = 0; save(S); return out({ s: "run", pct: pct(), msg: "Form closed — carrying on" }); }
        var box = [].filter.call(qa(".el-message-box,.ant-modal-confirm,[class*=message-box]"), vis)[0];
        if (box) { var yb = [].filter.call(box.querySelectorAll("button"), function (b) { return vis(b) && /^(ok|confirm|yes|确定|确认)$/i.test(txt(b)); })[0]; if (yb) { tap(yb); return out({ s: "run", pct: pct(), msg: "Closing the form…" }); } }
        if (!S.clT || S.tick - S.clT > 2 || S.tick < S.clT) { S.clT = S.tick; save(S); var cb = closeBtn(); if (cb) tap(cb); else esc0(); }
        if (since() > 25) return fin("err", "Couldn't close the form — close it yourself and run again (finished rows are kept)");
        return out({ s: "run", pct: pct(), msg: "Closing the form without saving…" });
      }
      if (S.st === "confirm") {
        if (S.check && !S.checked) {   // first time: the person checks the rows and presses Confirm in vWork
          if (!D) { S.checked = 1; step("wait"); S.gone = S.tick; save(S); return out({ s: "run", pct: pct(), msg: "Saved by you — checking…" }); }
          return out({ s: "you", msg: "Check the " + S.batch.length + " filled row(s), then press Confirm in vWork yourself — the helper carries on with the rest" });
        }
        var cb2 = confirmBtn(); if (!cb2) { if (since() > 10) return fin("err", "The Confirm button wasn't found"); return out({ s: "run", pct: pct(), msg: "Looking for Confirm…" }); }
        tap(cb2); step("wait"); S.gone = 0; save(S); return out({ s: "run", pct: pct(), msg: "Confirm pressed — waiting for vWork…" });
      }
      if (S.st === "wait") {
        var Mg = msgs(), bad = Mg.filter(function (m) { return m.bad && !m.ok; })[0], good = Mg.filter(function (m) { return m.ok; })[0], fe = formErrs(D);
        if (bad || (D && fe.length && since() > 2)) {
          var why = bad ? bad.t : fe.join(" · ");
          if (S.batch.length > 1) { S.one = S.batch.length; save(S); step("close"); return out({ s: "run", pct: pct(), msg: "vWork refused the batch (" + why.slice(0, 80) + ") — retrying these rows one by one" }); }
          mark(S.batch, false, why); step(D ? "close" : "new"); if (S.one > 0) { S.one--; save(S); } return out({ s: "run", pct: pct(), msg: "Row failed: " + why.slice(0, 100) });
        }
        if (good || (!D && S.gone && S.tick - S.gone > 1) || (!D && !S.gone && (S.gone = S.tick) && false)) {
          mark(S.batch, true, good ? good.t : "Created"); if (S.one > 0) { S.one--; } S.batch = []; save(S); step("new"); return out({ s: "run", pct: pct(), msg: okN() + " created so far" });
        }
        if (!D && !S.gone) { S.gone = S.tick; save(S); }
        if (since() > 30) { if (D) { if (S.batch.length > 1) { S.one = S.batch.length; save(S); } else mark(S.batch, false, "No reply from vWork after Confirm"); step("close"); } else { mark(S.batch, true, "Created (no message shown)"); step("new"); } return out({ s: "run", pct: pct(), msg: "Carrying on…" }); }
        return out({ s: "run", pct: pct(), msg: "Waiting for vWork to save…" });
      }
      return out({ s: "run", pct: pct(), msg: "…" });
    } catch (e) { return out({ s: "wait", msg: String(e && e.message || e) }); }
  }
})();
