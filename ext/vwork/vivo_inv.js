/* vivo BI · 📦 Inventory report from vWork (in-vwork.vivo.xyz → Warehouse → Inventory Management → String Query).
Runs inside vWork with the person's own login (user ID, password and captcha are typed by the person or filled in from the login remembered on the phone).
It chooses the state company at the top right, empties all filters, sets the ones chosen in the BI app and reads every row with every column: many big pages at the
same time, packed while reading, checked against vWork's own total. It only reads: nothing is changed, saved or exported in vWork.
Made from tools/robots/inv.js + inv-engine.js and the helpers of vivo_evd.js by tools/robots/mk-inv.sh
window.__biInvRun(job), job = { id, mode: "inv", op: "run" | "opts" | "cos" | "keep", cos, f, learn, … } */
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
function headCells() { return [].filter.call(qa("th,.arco-table-th,.vxe-header--column,.el-table__header th,.ant-table-thead th"), function (e) { return vis(e) && txt(e).length < 40; }); }
function head(re) { return headCells().filter(function (e) { return re.test(txt(e).replace(/\s*[▲▼↑↓⇅]\s*$/, "")); })[0] || null; }
function under(th, sel, maxD) {
if (!th) return null; var r = th.getBoundingClientRect(), mid = r.left + r.width / 2, best = null, bd = 1e9;
[].forEach.call(qa(sel), function (e) { if (!vis(e)) return; var q = e.getBoundingClientRect(); if (q.top < r.top - 4 || q.top - r.bottom > (maxD || 90)) return; var d = Math.abs(q.left + q.width / 2 - mid); if (d < bd && d < Math.max(160, r.width)) { bd = d; best = e; } });
return best;
}
function full(c) { var x = c.querySelector(".vxe-cell,.cell,.ant-table-cell-content,.ant-typography") || c, t = x.getAttribute && (x.getAttribute("title") || c.getAttribute("title")) || ""; var a = String(x.textContent || "").replace(/\s+/g, " ").trim(); return t.length > a.length ? t : a; }
function nrm(v) { return String(v || "").toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/g, ""); }
var SELR = ".ant-select,.el-select,.el-select-v2,.vxe-select,.ivu-select,.arco-select,[class*=-select]:not([class*=-select-]),select";
function selTarget(r) { return r.querySelector(".ant-select-selector,.el-select__wrapper,.el-input__wrapper,.el-select__selection,.vxe-input,.ivu-select-selection,.arco-select-view") || (r.tagName === "INPUT" ? r : null) || r; }
function selShown(r) { if (r.tagName === "SELECT") return r.options[r.selectedIndex] ? r.options[r.selectedIndex].text : ""; var it = r.querySelector(".ant-select-selection-item,.el-select__selected-item:not(.is-transparent),.el-select__tags-text,.el-tag,.ivu-select-selected-value,.arco-select-view-value"); if (it && txt(it)) return (it.getAttribute("title") || txt(it)); var i = r.querySelector("input"); if (!i || !i.value || /^pls|please|select|请选择/i.test(i.value)) return ""; if (/search/i.test(i.className) || (!i.readOnly && dropOpen(r))) return ""; return i.value; }
function drops() {
var L = [].filter.call(qa(".ant-select-dropdown,.el-select-dropdown,.el-popper,.vxe-select--panel,.ivu-select-dropdown,.arco-select-popup,.arco-trigger-popup,.t-popup,.semi-portal,[role=listbox],[class*=popup],[class*=dropdown],[class*=popover],[class*=trigger-content]"), function (d) {
if (!vis(d) || /hidden|form|toolbar|menu-|table/.test(String(d.className)) || d.closest("table,.arco-table,.el-table,.ant-table,.vxe-table")) return false;
var fl = false; for (var e = d, k = 0; e && k < 5 && e.nodeType === 1; e = e.parentElement, k++) { var ps = (e.ownerDocument.defaultView || W).getComputedStyle(e).position; if (ps === "absolute" || ps === "fixed") { fl = true; break; } } if (!fl) return false;
return !!d.querySelector(".ant-select-item,.el-select-dropdown__item,.vxe-select-option,[role=option],li,input[type=checkbox],[class*=checkbox],[class*=option]");
});
var flo = function (e) { for (var k = 0; e && k < 8 && e.nodeType === 1 && e !== e.ownerDocument.body; e = e.parentElement, k++) { var ps = (e.ownerDocument.defaultView || W).getComputedStyle(e).position; if (ps === "absolute" || ps === "fixed") return e; } return null; };
[].forEach.call(qa("input"), function (i) {
if (!vis(i) || i.closest("table,.arco-table,.el-table,.ant-table,.vxe-table,aside,nav")) return;
if (!(i.type === "checkbox" || /please\s*enter|search|请输入|搜索/i.test(i.placeholder || ""))) return;
var f = flo(i); if (f && vis(f) && L.indexOf(f) < 0 && !L.some(function (o) { return o.contains(f) || f.contains(o); }) && (f.querySelector("input[type=checkbox],[class*=checkbox],[class*=option],li"))) L.push(f);
});
[].forEach.call(qa("[class*=checkbox]"), function (c) { if (!vis(c) || c.closest("table,.arco-table,.el-table,.ant-table,.vxe-table,aside,nav")) return; var f = flo(c); if (f && vis(f) && L.indexOf(f) < 0 && !L.some(function (o) { return o.contains(f) || f.contains(o); })) L.push(f); });
return L.filter(function (d) { return !L.some(function (o) { return o !== d && d.contains(o) && optEls(o).length >= optEls(d).length; }); });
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
if (!o.length) {
var bx = [].filter.call(dd.querySelectorAll("input[type=checkbox],[class*=checkbox]:not([class*=checkbox-]),[class*=checkbox-wrapper],label"), vis), rows = [];
bx.forEach(function (b) { var r = b.closest("label,[class*=option],[class*=item],li") || b.parentElement; if (r && dd.contains(r) && txt(r) && txt(r).length < 80 && rows.indexOf(r) < 0 && !rows.some(function (x) { return x.contains(r) || r.contains(x); })) rows.push(r); });
o = rows;
}
return o;
}
function scrollBox(dd) { if (!dd.querySelectorAll) return null; var c = [dd].concat([].slice.call(dd.querySelectorAll(".rc-virtual-list-holder,.el-scrollbar__wrap,.el-select-dropdown__wrap,.vxe-select-option--wrapper,ul,div"))); return c.filter(function (e) { return e.scrollHeight > e.clientHeight + 8; })[0] || null; }
var MONS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function shift(P, dir) {
var hr = P.h.getBoundingClientRect(), cy = hr.top + hr.height / 2, row = P.root;
var cand = [].filter.call(row.querySelectorAll("button,i,a,span,svg,div"), function (e) { var r = e.getBoundingClientRect(); return vis(e) && e !== P.h && !e.contains(P.h) && !P.h.contains(e) && Math.abs(r.top + r.height / 2 - cy) < 14 && r.width < 44 && r.height < 44; });
cand = cand.filter(function (e) { return !cand.some(function (o) { return o !== e && e.contains(o); }); });
var L = cand.filter(function (e) { return e.getBoundingClientRect().right <= hr.left + 2; }).sort(function (a, b) { return b.getBoundingClientRect().left - a.getBoundingClientRect().left; });
var R = cand.filter(function (e) { return e.getBoundingClientRect().left >= hr.right - 2; }).sort(function (a, b) { return a.getBoundingClientRect().left - b.getBoundingClientRect().left; });
var b = dir < 0 ? L[0] : R[0]; if (b) { tap(b.closest("button,a") || b); return true; } return false;
}
function esc0() { docs().forEach(function (d) { try { d.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", keyCode: 27, bubbles: true })); } catch (x) { } }); }
function hdrObj(h) { var o = {}; try { if (!h) return o; if (typeof h.forEach === "function" && !Array.isArray(h)) h.forEach(function (v, k) { o[k] = v; }); else if (Array.isArray(h)) h.forEach(function (p) { o[p[0]] = p[1]; }); else Object.keys(h).forEach(function (k) { o[k] = h[k]; }); } catch (e) { } return o; }
function totalIn(j, d) { d = d || 0; if (!j || typeof j !== "object" || d > 5) return -1; for (var k in j) { if (/^(total|totalCount|totalNum|totalSize|totalElements|totalRecords?|totalRows?|totalItems|totalRecordCount|count|recordsTotal|records|rowCount|recordCount|rowTotal)$/i.test(k) && isFinite(+j[k]) && +j[k] >= 0) return +j[k]; } for (var k2 in j) { if (j[k2] && typeof j[k2] === "object" && !Array.isArray(j[k2])) { var t = totalIn(j[k2], d + 1); if (t >= 0) return t; } } return -1; }
var PG_RX = /^(pageNum|pageNo|page|current|pageIndex|currentPage|pageNumber)$/i, SZ_RX = /^(pageSize|size|limit|rows|pageCount|perPage)$/i;
function reqWith(rq, pg, sz) {
var url = rq.url, body = rq.body, done = false;
if (body && /^\s*[{[]/.test(body)) { try { var o = JSON.parse(body), set = function (x, dd) { if (!x || typeof x !== "object" || dd > 3) return; Object.keys(x).forEach(function (k) { if (PG_RX.test(k)) { x[k] = pg; done = true; } else if (SZ_RX.test(k)) x[k] = sz; else if (x[k] && typeof x[k] === "object") set(x[k], dd + 1); }); }; set(o, 0); body = JSON.stringify(o); } catch (e) { } }
else if (body && /=/.test(body)) { body = body.split("&").map(function (p) { var kv = p.split("="), k = decodeURIComponent(kv[0]); if (PG_RX.test(k)) { done = true; return kv[0] + "=" + pg; } if (SZ_RX.test(k)) return kv[0] + "=" + sz; return p; }).join("&"); }
var qi = url.indexOf("?");
if (qi >= 0) { url = url.slice(0, qi + 1) + url.slice(qi + 1).split("&").map(function (p) { var kv = p.split("="), k = decodeURIComponent(kv[0]); if (PG_RX.test(k)) { done = true; return kv[0] + "=" + pg; } if (SZ_RX.test(k)) return kv[0] + "=" + sz; return p; }).join("&"); }
return done ? { url: url, body: body } : null;
}
function tableEl() {
var t = [].filter.call(qa(".arco-table,.vxe-table,.el-table,.ant-table"), function (x) { return vis(x) && /imei/i.test(txt(x.querySelector("thead,.arco-table-header,.vxe-table--header-wrapper,.el-table__header-wrapper") || x).slice(0, 3000)); })[0];
if (t) return t;
var th = [].filter.call(qa("th,[role=columnheader],.arco-table-th"), function (e) { return vis(e) && /^imei$/i.test(txt(e)); })[0];
return th ? (th.closest(".arco-table,.vxe-table,.el-table,.ant-table") || th.closest("table")) : null;
}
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
function formOn() {
if (onEmiLog()) return false;
var ok = !!(labRect(/^validation\s*period$/i) && (labRect(/^late\s*activation\s*ageing$/i) || labRect(/^finance\s*company$/i)));
if (!ok) { var bt = qa("body").map(txt).join(" "); ok = /validation\s*period/i.test(bt) && /late\s*activation\s*ageing/i.test(bt) && [].some.call(qa("button"), function (b) { return vis(b) && /^query$/i.test(txt(b)); }); }
if (ok) { try { localStorage.setItem("biEvdRoute", location.href); } catch (x) { } }
return ok;
}
function boxFor(labelRe, sel) {
var LR = labRect(labelRe); if (!LR) return null;
var L = LR.el, r = LR.r, best = null, bd = 1e9;
[].forEach.call(qa(sel || (SELR + ",.arco-select-view,.arco-picker,input,textarea")), function (e) { if (!vis(e) || e.closest("table,.arco-table,.el-table,.ant-table,.vxe-table")) return; if (L.contains(e) && !/^(INPUT|TEXTAREA)$/.test(e.tagName) && !e.matches(SELR)) return; var q = e.getBoundingClientRect(); var dy = q.top - r.bottom; if (dy < -6 || dy > 70) return; var dx = Math.abs(q.left - r.left); if (dx > 60) return; var d = dy * 2 + dx; if (d < bd) { bd = d; best = e; } });
if (best) best = best.closest(".ant-select,.el-select,.el-select-v2,.vxe-select,.ivu-select,.arco-select,.arco-picker,.ant-picker,.el-date-editor,.el-range-editor") || best;
if (sel || (best && !/^(INPUT|TEXTAREA)$/.test(best.tagName))) return best;
var G = null, ga = 0, POP = drops();
[].forEach.call(qa("div,span,section,button,input"), function (e) {
if (!vis(e) || e === L || e.contains(L) || L.contains(e) || POP.some(function (p) { return p.contains(e) || e.contains(p); }) || e.closest("table,.arco-table,.el-table,.ant-table,.vxe-table," + NAVX)) return;
var q = e.getBoundingClientRect(); if (q.top < r.bottom - 4 || q.top > r.bottom + 40 || q.left < r.left - 30 || q.left > r.left + 40 || q.width < 60 || q.width > 700 || q.height < 18 || q.height > 90) return;
var a2 = q.width * q.height; if (a2 > ga) { ga = a2; G = e; }
});
return G || best;
}
function cut(v) { v = String(v == null ? "" : v); return v.length > 1000 ? v.slice(0, 1000) + "…" : v; }
function foreignFrame() {
var best = null, ba = 0, vw = (W.innerWidth || 800) * (W.innerHeight || 600);
docs().forEach(function (d) { [].forEach.call(d.querySelectorAll("iframe,frame"), function (f) {
var ok = false; try { ok = !!f.contentDocument && !!f.contentDocument.body; } catch (x) { } if (ok || !vis(f)) return;
var r = f.getBoundingClientRect(), a = r.width * r.height; if (r.width < 200 || r.height < 150 || a < vw * 0.15) return; if (a > ba) { ba = a; best = f; } }); });
return best;
}
function clickEv(e) { try { e.scrollIntoView({ block: "center", inline: "center" }); } catch (x) { } ["pointerdown", "mousedown", "pointerup", "mouseup"].forEach(function (t) { try { e.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: e.ownerDocument.defaultView })); } catch (x) { } }); try { if (typeof e.click === "function") e.click(); else e.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: e.ownerDocument.defaultView })); } catch (x) { } }
function hover(e) { ["pointerover", "pointerenter", "mouseover", "mouseenter", "mousemove"].forEach(function (t) { try { e.dispatchEvent(new MouseEvent(t, { bubbles: !/enter/.test(t), cancelable: true, view: e.ownerDocument.defaultView })); } catch (x) { } }); }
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
function shut(e) {
var r = e.getBoundingClientRect(), s = null; if (!(r.width > 0 && r.height > 0)) return true; try { s = e.ownerDocument.defaultView.getComputedStyle(e); } catch (x) { } return !!s && (s.visibility === "hidden" || +s.opacity < 0.05 || s.pointerEvents === "none");
}
function hidSigns(b) {
return [].filter.call(b.querySelectorAll("*"), function (x) { return !/^(input|textarea|option|style|script|path|use|g|br)$/i.test(x.tagName) && shut(x) && x.children.length < 3 && String(x.textContent || "").trim().length < 2 && !x.querySelector("input,textarea,table,li") && (x.parentElement === b || !shut(x.parentElement)); }).slice(0, 4);
}
function pressIt(e, how) {
var q = e, p, t, ok, f; while (q.parentElement && !(q.getBoundingClientRect().width > 0)) q = q.parentElement; p = midOf(q); t = how === "self" || shut(e) ? e : lies(e, p); p.touch = how === "touch"; if (how === "touch") { fire(t, "pointerover", p); fire(t, "pointerdown", p); fire(t, "touchstart", p); fire(t, "pointerup", p); fire(t, "touchend", p); }
overIt(t, p); if (how === "over") return; if (how !== "touch") fire(t, "pointerdown", p); ok = fire(t, "mousedown", p); f = ok !== false && t.closest && t.closest("input,textarea,button,a[href],[tabindex],[contenteditable=true]"); if (f) try { f.focus({ preventScroll: true }); } catch (x) { }
if (how !== "touch") fire(t, "pointerup", p); fire(t, "mouseup", p); fire(t, "click", p);
}
function endSign(b) { var R = b.getBoundingClientRect(), t = null; try { t = b.ownerDocument.elementFromPoint(R.right - Math.min(15, R.width * 0.12), (R.top + R.bottom) / 2); } catch (x) { } return t && t !== b && b.contains(t) && !/^(INPUT|TEXTAREA)$/.test(t.tagName) && t.getBoundingClientRect().width < 60 ? t : null; }
function signOf(b) { for (var r = b, k = 0; r && k < 3; k++, r = r.parentElement) { if (k && ([].filter.call(r.querySelectorAll("input"), vis).length > 2 || r.getBoundingClientRect().height > 64)) break; var s = endSign(r); if (s) return s; } return null; }
function resetBtn(near) { var L = [].filter.call(qa("button,[role=button],[class*=btn]"), function (b) { return vis(b) && /^(reset|重置)$/i.test(txt(b)); }), q = qBtn(near); L = L.filter(function (b) { return !L.some(function (o) { return o !== b && o.contains(b); }); }); if (L.length > 1 && q) { var r = q.getBoundingClientRect(), d = function (b) { var x = b.getBoundingClientRect(); return Math.abs(x.top - r.top) * 3 + Math.abs(x.left - r.left); }; L.sort(function (a, b) { return d(a) - d(b); }); } return L[0] || null; }
function busy2() { return busy() || [].some.call(qa(".arco-spin-loading,.arco-table-loading,[class*=spin-loading],[class*=loading-mask],[class*=table-loading]"), vis); }
function periodBox() {
var b = boxFor(/^validation\s*period$/i, "input"); if (!b) return null;
var I = b.tagName === "INPUT" ? [b] : [].filter.call(b.querySelectorAll("input"), vis), root = b;
for (var p = b, k = 0; k < 7 && p && I.length < 2; k++) { p = p.parentElement; if (!p) break; var J = [].filter.call(p.querySelectorAll("input"), vis); if (J.length > 2) break; if (J.length > I.length) { I = J; root = p; } }
return I.length ? { ins: I, root: root } : null;
}
function noDates(rq) {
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
var EW = {
imei: [/^imei\s*1?$/i, /^imei(1|no|num|number|code)?$|^serial(no|num|number)$/], imei2: [/^imei\s*2$/i, /^(imei2|imeitwo|secondimei|subimei)$/], model: [/^model(\s*name)?$/i, /^(model|modelname|phonemodel)$/], ser: [/^product\s*series$/i, /^(productseries|series|seriesname)$/],
co: [/^company$/i, /^(company|companyname|statecompany|agencyname|orgname)$/], store: [/^store\s*name$/i, /^(storename|shopname)$/], stc: [/^store\s*code$/i, /^(storecode|shopcode)$/], stat: [/^business\s*status$/i, /^(businessstatus|bizstatus|businessstatusname)$/],
act: [/^activation\s*(date|time)$/i, /^(first)?(activation|activate|activated|active)(date|time|at)$/], upd: [/^upload\s*date$/i, /^(upload|sale|sales)date$/], upt: [/^upload\s*time$/i, /^(upload|sale|sales)time$/], fin: [/^finance\s*company$/i, /^(financecompany|financecompanyname|financename|emicompany|emicompanyname)$/], par: [/^partner$/i, /^(partner|partnername|emipartner|emipartnername)$/],
vd: [/^system\s*verif\w*\s*date$/i, /^(system)?(verification|verify|validation|validate)date$/], vt: [/^validation\s*time$/i, /^(system)?(validation|validate|verification|verify)time$/], age: [/^late\s*activation\s*age?ing$/i, /ag(e)?ing/], late: [/^late\s*activation$/i, /^(islate|lateactivation|lateflag|islateactivation)$/], pre: [/^pre\s*activation$/i, /^(ispre|preactivation|preflag|ispreactivation)$/] };
var nk = function (k) { return String(k).toLowerCase().replace(/[^a-z0-9]/g, ""); }, dig = function (v) { return String(v == null ? "" : v).replace(/\D/g, ""); };
function eimToast() {
var T = W.__biEimToast = W.__biEimToast || [];
[].filter.call(qa(".ant-message-notice,.ant-message-custom-content,.ant-notification-notice,.el-message,.el-notification,.vxe-message--wrapper .vxe-modal--box,.arco-message,.arco-notification,[class*=message-notice],[class*=toast]"), vis).forEach(function (e) { var s = txt(e).slice(0, 200); if (s && !T.some(function (x) { return x.s === s && Date.now() - x.at < 6000; })) T.push({ s: s, at: Date.now() }); });
return T;
}
function qBtn(near) { var L = [].filter.call(qa("button"), function (b) { return vis(b) && /^(query|search|查询)$/i.test(txt(b)); }); if (near && L.length > 1) { var r = near.getBoundingClientRect(); L.sort(function (a, b) { var A = a.getBoundingClientRect(), B = b.getBoundingClientRect(); return Math.abs(A.top - r.top) + Math.abs(A.left - r.left) - Math.abs(B.top - r.top) - Math.abs(B.left - r.left); }); } return L[0] || null; }
var IR = {
f: { lab: "Factory report", app: /^factory$/i, sec: /^report$/i, menu: /^indian\s*imei/i },
i: { lab: "Inventory management", app: /^inventory\s*management$/i, sec: /^warehouse$/i, menu: /^string\s*query$/i },
v: { lab: "EMI validation detail", app: /^emi\s*mgmt$/i, sec: null, grp: /^affordability\s*mgmt$/i, menu: /^emi\s*validation\s*det(ail)?s?\.*…?$/i },
l: { lab: "EMI API log", app: /^emi\s*mgmt$/i, sec: null, grp: /^emi\s*configuration$/i, menu: /^emi\s*log$/i },
t: { lab: "Agent Level 1 transfer", app: /^agent\s*level\s*(1|i)\s*tran/i, sec: /^distribution$/i, menu: /^(generation|first|1st)\b/i, auto: 1 }
};
var IM15 = /^\d{15}$/, IMMASK = /^\d{3,9}\*{2,9}\d{2,8}$/, COKEY = /comp|org|tenant|corp|agency|agent|branch|platf|belong|subsid|cid$/i, SECRETH = /token|auth|cookie|sign|ticket|session|passw|secret|nonce|timestamp|trace|csrf|xsrf/i;
function imsHook(w) {
if (!w || w.__biImsNet) return; var N; try { N = w.__biImsNet = []; } catch (e) { return; } var n = 0;
var start = function (r) { r.at = Date.now(); r.done = 0; r.w = w; r.no = ++n; N.push(r); if (N.length > 120) N.shift(); return r; };
var keepT = function (r, ct) { return (W.__biImsOn || r.no < 110) && !/event-stream|image|video|audio|font|zip|pdf|octet|excel|spreadsheet/i.test(ct || ""); };
var end = function (r, st, t) { r.st = st; r.done = Date.now(); if (t && (W.__biImsOn ? t.length < 4e6 : r.no < 110 && t.length < 6e5) && /^\s*[\[{]/.test(t)) r.t = t; else r.t = ""; var sz = 0; for (var i = N.length - 1; i >= 0; i--) { sz += (N[i].t || "").length; if (sz > 14e6) N[i].t = ""; } if (W.__biImsWake) try { W.__biImsWake(); } catch (e) { } };
var abs = function (u) { try { return new w.URL(String(u), w.location.href).href; } catch (e) { return String(u || ""); } }, bodyS = function (b) { return typeof b === "string" ? b : b == null ? "" : (w.URLSearchParams && b instanceof w.URLSearchParams) ? b.toString() : (w.FormData && b instanceof w.FormData) ? fdS(b) : null; };
var cutD = function (m, b) {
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
function fdS(b) { var L = []; try { b.forEach(function (v, k) { if (typeof v === "string") L.push(encodeURIComponent(k) + "=" + encodeURIComponent(v)); }); } catch (e) { } return "\u0001" + L.join("&"); }
function imsHooks() { docs().forEach(function (d) { imsHook(d.defaultView); }); }
function netAll() { var L = []; docs().forEach(function (d) { var w = d.defaultView; if (w && w.__biImsNet) L.push.apply(L, w.__biImsNet); }); return L.sort(function (a, b) { return a.at - b.at; }); }
function dec(s) { s = String(s || ""); try { return decodeURIComponent(s.replace(/\+/g, " ")); } catch (e) { return s; } }
function askedFor(r, part) { var s = (r.b || "") + " " + r.u; if (/%/.test(s)) s += " " + dec(s); return part.some(function (x) { return s.indexOf(x) >= 0; }); }
try { if (/(^|\.)vivo\.(xyz|com|in|com\.cn)$/i.test(location.hostname) || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) imsHook(W); } catch (e) { }
var TKW = null, WK = [];
async function until(fn, ms, step) {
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
function askWith(tp, imeis) {
var F = {}, C = { n: 0 }; tp.from.forEach(function (x) { F[x] = 1; }); var u = tp.o + tp.p, qi = u.indexOf("?"), b = tp.b || "";
if (/^\s*[\[{]/.test(b)) { var j = pj(b); if (j) b = JSON.stringify(imFill(j, F, imeis, C)); } else if (/=/.test(b)) b = pairs(b, F, imeis, C);
if (qi >= 0) u = u.slice(0, qi + 1) + pairs(u.slice(qi + 1), F, imeis, C);
return C.n ? { url: u, method: tp.m, body: b, kind: "xhr" } : null;
}
function seg2(u) { try { return new URL(u, location.href).pathname.split("/").slice(0, 3).join("/"); } catch (e) { return ""; } }
function liveHdrs(tp, since) {
var near = {}, cur = {}, o = {}, miss = [], sg = seg2(tp.o + (tp.p || "")); netAll().forEach(function (r) { if (since && r.at < since) return; if (r.u.indexOf(tp.o + "/") !== 0) return; var nr = tp.p && seg2(r.u) === sg; Object.keys(r.h || {}).forEach(function (k) { cur[k.toLowerCase()] = r.h[k]; if (nr) near[k.toLowerCase()] = r.h[k]; }); });
(tp.hn || []).forEach(function (n) { var l = n.toLowerCase(), c = (tp.hc || {})[l], v; if (l === "content-type") v = c || cur[l]; else if (COKEY.test(l)) v = near[l] != null ? near[l] : cur[l], c = null; else v = near[l] != null ? near[l] : c != null ? c : cur[l]; if (v == null) { if (c != null) o[n] = c; else miss.push(n); } else o[n] = (W.__biTok && W.__biTok[v]) || v; }); return { h: o, miss: miss };
}
function xhr1(method, url, headers, body) {
return new Promise(function (res, rej) {
try { var x = new W.XMLHttpRequest(); x.__biOwn = 1; x.open(method || "GET", url, true); x.withCredentials = true; Object.keys(headers || {}).forEach(function (k) { if (body && body.charAt(0) === "\u0001" && /^content-type$/i.test(k)) return; try { x.setRequestHeader(k, headers[k]); } catch (e) { } }); x.timeout = 60000; x.onload = function () { res({ st: x.status, j: pj(x.responseText), t: x.responseText }); }; x.onerror = x.ontimeout = function () { rej("net"); }; if (body && body.charAt(0) === "\u0001") { var fd = new W.FormData(); body.slice(1).split("&").forEach(function (p) { var i = p.indexOf("="); if (i > 0) fd.append(dec(p.slice(0, i)), dec(p.slice(i + 1))); }); body = fd; } x.send(/^(GET|HEAD)$/i.test(method || "GET") ? null : body); } catch (e) { rej("send"); }
});
}
function sizeOf(rq) { var z = 0; try { var w = function (x, d) { if (!x || typeof x !== "object" || d > 3) return; Object.keys(x).forEach(function (k) { if (SZ_RX.test(k) && +x[k] > 0) z = z || +x[k]; else if (x[k] && typeof x[k] === "object") w(x[k], d + 1); }); }; if (/^\s*[{\[]/.test(rq.body || "")) w(JSON.parse(rq.body), 0); else (rq.body || "").replace(/^\u0001/, "").split("&").concat((rq.url.split("?")[1] || "").split("&")).forEach(function (p) { var i = p.indexOf("="); if (i > 0 && SZ_RX.test(dec(p.slice(0, i))) && +p.slice(i + 1) > 0) z = z || +p.slice(i + 1); }); } catch (e) { } return z || 20; }
var GATE = { n: 0, max: 6, q: [] };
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
var A = [].concat.apply([], out); if (tail) { A.tl = size > 1 ? tl : [tl[0]]; if (size > 1 && tl.some(Boolean) && !tl.every(Boolean)) { A = [].concat.apply([], out.filter(function (x, k) { return tl[k]; })); A.tl = tl; } } return A;
}
async function askSure(tp, imeis, cx, tail) {
var A = await askDirect(tp, imeis, cx, tail), FI = finder(imeis), h = {}, see = function (B) { B.forEach(function (o) { whose(o, tp, FI, 1).forEach(function (x) { h[x] = 1; }); }); }, z = Math.max(1, Math.min(200, tp.max || 200)), len = Math.min(z, imeis.length + (tail ? 1 : 0)), okN = function (k) { if (k > (tp.okN || 0)) tp.okN = k; }, M, n, B, x0, cut, end, alone = 0, OL = W.__biOkL = W.__biOkL || {};
see(A); if (A.tl && A.tl.every(Boolean)) { okN(len); OL[tp.p] = Math.max(OL[tp.p] || 0, len); return A; } cut = !!A.tl && A.tl.some(Boolean);
if (!cut && A.tl && len > 12 && len > (OL[tp.p] || 0)) { var FA = finder([tail]); B = await askDirect(tp, [tail], cx); if (B.some(function (o) { return whose(o, tp, FA, 1).length > 0; })) { cut = true; alone = 1; tp.okN = 0; A = []; A.tl = [false]; h = {}; } }
for (n = 0; n < 6; n++) {
M = imeis.filter(function (x) { return !h[x]; }); if (!M.length) break; if (!cut) {
if (len <= (tp.okN || 0) || M.length === imeis.length) break; end = false; for (var i = 0; i < imeis.length; i += z) { var P = imeis.slice(i, i + z); if (P.length > 20 && P.slice(-3).every(function (x) { return !h[x]; })) end = true; } if (!end) { if (!n) okN(len); break; } }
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
var DTF = { d: function (d, p) { return d.y + p + d.m + p + d.d; }, t: function (d) { return d.h + ":" + d.i; }, ts: function (d) { return d.h + ":" + d.i + ":" + d.s; } };
function dparts(v) { var s = String(v == null ? "" : v).trim(), m = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?:[T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(s), z = function (x) { return ("0" + (x || 0)).slice(-2); }; if (m) return { y: m[1], m: z(m[2]), d: z(m[3]), h: z(m[4]), i: z(m[5]), s: z(m[6]) }; if (/^\d{12,13}$/.test(s) && +s > 1e12 && +s < 3e12) { var x = new Date(+s); return { y: "" + x.getFullYear(), m: z(x.getMonth() + 1), d: z(x.getDate()), h: z(x.getHours()), i: z(x.getMinutes()), s: z(x.getSeconds()) }; } return null; }
function utcN(v) { var s = String(v == null ? "" : v).trim(), m = /^(\d{4})\D(\d{1,2})\D(\d{1,2})(?:\D+(\d{1,2}):(\d{2})(?::(\d{2})(?:[.,](\d{1,3}))?)?)?/.exec(s); return /^\d{13}$/.test(s) ? +s : /^\d{10}$/.test(s) ? +s * 1000 : m ? Date.UTC(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) + (m[7] ? +(m[7] + "00").slice(0, 3) : 0) : NaN; }
function dshow(v, f) { if (f.charAt(0) === "z") { var n9 = utcN(v); return isNaN(n9) ? null : new Date(n9 + (+f.slice(1) || 0) * 6e4).toISOString().slice(0, 19).replace("T", " "); } var d = dparts(v); if (!d) return null; var p = f.charAt(1) || "/", b = f.charAt(0); return b === "d" ? DTF.d(d, p) : b === "t" ? DTF.t(d) : b === "s" ? DTF.ts(d) : b === "m" ? DTF.d(d, p) + " " + DTF.t(d) : DTF.d(d, p) + " " + DTF.ts(d); }
function sameT(a, b) { a = String(a == null ? "" : a).replace(/\s+/g, ""); b = String(b == null ? "" : b).replace(/\s+/g, ""); return a === b || (/(…|\.\.\.)$/.test(b) && b.length > 6 && a.indexOf(b.replace(/(…|\.\.\.)$/, "")) === 0); }
function learnCols(tb, D, R, old) {
var P = tb ? compCols(tb, D.heads) : null, by = {}, nth = {}, arr = R.arr, prs = []; (P || []).forEach(function (p) { var t = nc(p[0]); (by[t] = by[t] || []).push(p[1]); if (p[2]) by[nc(p[2]) + "|" + t] = [p[1]]; });
D.rows.forEach(function (r, i) { var o = arr[i], ii = D.heads.findIndex(function (h) { return /^imei\s*1?$/i.test(h); }); if (ii < 0 && !SNN) return; var sh = ii < 0 ? "" : String(r[ii] || "").trim(); if (!sh || !o || String(o[R.im]).trim() !== sh) o = (sh && arr.filter(function (x) { return String(x[R.im]).trim() === sh || (x[R.im2] && String(x[R.im2]).trim() === sh); })[0]) || (SNN ? arr.filter(function (x) { var c = String(x[R.im] == null ? "" : x[R.im]).trim(); return isNo(c) && r.some(function (z) { return String(z).trim() === c; }); })[0] : null); if (o) prs.push([r, o]); });
var ks = {}; arr.slice(0, 30).forEach(function (o) { Object.keys(o).forEach(function (k) { if (prim(o[k])) ks[k] = 1; else if (o[k] && !Array.isArray(o[k])) Object.keys(o[k]).forEach(function (q) { if (prim(o[k][q])) ks[k + "." + q] = 1; }); }); }); ks = Object.keys(ks);
var val = function (o, k) { return k in o ? o[k] : at(o, String(k).split(".")); }, used = {}, out = [], fits = function (raw, sh) { if (sh === "" || sh === "-" || sh === "--") return raw == null || raw === "" ? 1 : 0; if (sameT(raw, sh)) return 2; var F = ["d/", "d-", "t", "s", "m/", "m-", "f/", "f-"]; for (var i = 0; i < F.length; i++) { var x = dshow(raw, F[i]); if (x && x === sh) return F[i]; } return 0; };
D.heads.forEach(function (h, ci) {
if (!h || /^(#|no\.?|seq|operation|action)$/i.test(h)) return; var tk = nc(h), g = (D.groups || [])[ci] || "", n0 = nth[tk] = (nth[tk] || 0) + 1, k = (by[nc(g) + "|" + tk] || [])[0] || (by[tk] || [])[Math.min(n0, (by[tk] || []).length) - 1] || "", dup = D.heads.filter(function (x) { return nc(x) === tk; }).length > 1;
if (k && !prs.some(function (p) { return val(p[1], k) !== undefined; }) && prs.length) { var alt = ks.filter(function (x) { return nc(x) === nc(k); })[0]; if (alt) k = alt; }
var ok = ((old && old.cols || []).filter(function (c) { return nc(c[0]) === nc(dup && g ? g + h : h) || nc(c[0]) === tk; })[0] || [])[1] || ""; if (!k && ok && prs.length && prs.every(function (p) { var sh = String(p[0][ci] || "").trim(); return fits(val(p[1], ok), sh); })) k = ok;
if (!k) {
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
var STH = /^(business|background)\s*status$/i, STC = /^(\d{1,3}|[A-Z]+(_[A-Z]+)+|[A-Z]{4,})$/;
function shown0(o, c, U) {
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
function boxText(b) {
if (!b) return ""; if (b.tagName !== "SELECT" && b.querySelectorAll("select").length === 1 && !b.querySelector("input")) b = b.querySelector("select"); if (b.tagName === "SELECT") { var o1 = b.options[b.selectedIndex]; return o1 && o1.value && !PHTXT.test(o1.text) && !/^all$/i.test(o1.text.trim()) ? o1.text : ""; } var I = b.matches("input,textarea") ? [b] : [].slice.call(b.querySelectorAll("input,textarea")), v = I.map(function (i) { return /^(checkbox|radio|hidden)$/.test(i.type) ? "" : String(i.value || "").trim(); }).filter(function (x) { return x && !PHTXT.test(x); });
if (v.length) return v.join(" "); if (b.matches(SELR) || b.querySelector(SELR)) { var s = selShown(b.matches(SELR) ? b : b.querySelector(SELR)); if (s && !PHTXT.test(s)) return s; }
var t = txt(b).replace(/[\uE000-\uF8FF▲▼▴▾△▽⌄⌃˅˄∨✕✖×⨯⊗⇅▣]+/g, " ").replace(/\s+/g, " ").trim(); return PHTXT.test(t) ? "" : t;
}
var LGF = [["Company name", /^company\s*name$/i], ["API Name", /^api\s*name$/i], ["Request time", /^request\s*time$/i], ["IMEI", /^imei$/i]];
function lgBox(re) { var b = trBox(re); if (b) return b; var h = head(re); if (!h) return null; b = under(h, "input," + SELR, 60); return b ? b.closest(".ant-picker,.arco-picker,.el-date-editor,.el-range-editor,.ant-select,.el-select,.arco-select,.vxe-select") || b : null; }
function lgFilled() { var out = [], sb = repBox("l"); LGF.forEach(function (f) { var b = lgBox(f[1]); if (b && b !== sb && !b.contains(sb) && boxText(b)) out.push({ lab: f[0], box: b, get: function () { return lgBox(f[1]); } }); }); return out; }
function filled(rep) {
if (rep === "l") return lgFilled();
var out = [], sb = repBox(rep), seen = [], T0 = "table,.vxe-table,.ant-table,.el-table,.arco-table,.el-pagination,.ant-pagination,.vxe-pager,[class*=pagination],header," + NAVX, tb = tableEl(), tt = tb ? tb.getBoundingClientRect().top : 1e9;
var add = function (lab, box, re) { if (!box || seen.some(function (x) { return x === box || x.contains(box) || box.contains(x); }) || (sb && (box === sb || box.contains(sb)))) return; if (boxText(box)) { seen.push(box); out.push({ lab: lab, box: box, re: re }); } };
(rep === "f" ? [["Shipping date", /^shipping\s*date$/i], ["Is this the latest shipping record?", /^is\s*this\s*the\s*latest/i], ["IMEI status", /^imei\s*status$/i], ["Platform/State", /^platform\s*\/\s*state$/i], ["Activation date", /^activation\s*date$/i], ["Return date", /^return\s*date$/i], ["Online/Offline", /^online\s*\/\s*offline$/i]] : rep === "i" ? [["Select product", /^select\s*product$/i], ["Business status", /^business\s*status$/i], ["First sales time", /^first\s*sales\s*time$/i], ["Background status", /^background\s*status$/i], ["Background activation time", /^background\s*activation\s*time$/i], ["Category", /^category$/i], ["The corresponding warehouse", /^the\s*corresponding\s*warehouse$/i]] : [["Company", /^company$/i], ["Late Activation Ageing", /^late\s*activation\s*ageing$/i], ["Finance Company", /^finance\s*company$/i], ["Late Activation", /^late\s*activation$/i], ["Pre Activation", /^pre\s*activation$/i], ["Select Agent", /^select\s*agent$/i], ["Retailer channel type", /^retailer\s*channel\s*type$/i], ["Select product", /^select\s*product$/i]]).forEach(function (f) { add(f[0], frameOf(f[1]), f[1]); });
if (rep === "v") { var PB = periodBox(); if (PB) seen.push(PB.root); }
var top1 = function (r) { var q = r.getBoundingClientRect(); return q.top > tt || (q.top < 70 && q.left > W.innerWidth * 0.55); };
[].forEach.call(qa("input,textarea"), function (i) { if (!vis(i) || i === sb || /^(checkbox|radio|hidden|password)$/.test(i.type) || i.closest(T0) || !String(i.value || "").trim() || PHTXT.test(i.value)) return; var r = i.closest(".ant-picker,.arco-picker,.el-date-editor,.el-range-editor,.ant-select,.el-select,.arco-select,.vxe-select") || i; if (!top1(r)) add("another filter", r); });
[].forEach.call(qa(".ant-select,.el-select,.el-select-v2,.vxe-select,.ivu-select,.arco-select,.t-select"), function (r) { if (vis(r) && !r.closest(T0) && !top1(r)) add("another filter", r); });
return out;
}
function frameOf(re) {
var LR = labRect(re); if (!LR) return null; var r = LR.r, POP = drops(), T0 = "table,.arco-table,.el-table,.ant-table,.vxe-table," + NAVX, U = null, ua = 0, S = null, sa = 0;
[].forEach.call(qa("div,span,section,label,button,input,textarea,select"), function (e) {
if (e === LR.el || e.contains(LR.el)) return; var q = e.getBoundingClientRect(); if (q.width < 50 || q.width > 760 || q.height < 14 || q.height > 64) return; var under = q.top >= r.bottom - 8 && q.top <= r.bottom + 16 && Math.abs(q.left - r.left) <= 24, side = !under && q.left >= r.right - 4 && q.left - r.right < 44 && q.top <= r.top + 6 && q.bottom >= r.bottom - 6; if (!under && !side) return;
if (!vis(e) || LR.el.contains(e) || e.closest(T0) || POP.some(function (p) { return p.contains(e) || e.contains(p); })) return; var ar = q.width * q.height; if (under) { if (ar > ua) { ua = ar; U = e; } } else if (ar > sa) { sa = ar; S = e; }
});
var x = U || S; if (!x) return boxFor(re); if (x.tagName === "INPUT" || x.tagName === "TEXTAREA") x = x.closest(".ant-picker,.arco-picker,.el-date-editor,.el-range-editor,.ant-select,.el-select,.arco-select,.vxe-select") || x; var n = x.tagName === "SELECT" ? x : x.querySelectorAll("select").length === 1 ? x.querySelector("select") : null; return n || x;
}
function hoverAll(b) { overIt(signOf(b) || b); [].slice.call(b.querySelectorAll("*"), 0, 14).forEach(hover); }
function cls(x) { var c = x.className; return String(c && c.baseVal != null ? c.baseVal : c || "") + " " + (x.getAttribute("aria-label") || "") + " " + (x.getAttribute("title") || "") + " " + (x.getAttribute("data-icon") || "") + " " + (x.tagName === "use" ? (x.getAttribute("href") || x.getAttribute("xlink:href") || "") : ""); }
function clearIcon(b, had) {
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
if (!isD) {
clickEv(selTarget(b.matches(SELR) ? b : b.querySelector(SELR) || b)); await sleep(150); var dd = dropOpen(b) || drops()[0], cur = boxText(b); if (dd && dd.tagName !== "SELECT") { var o = optEls(dd).filter(function (x) { return /selected|checked|active/.test(cls(x)) || x.getAttribute("aria-selected") === "true" || sameT(txt(x), cur); })[0] || leaf(new RegExp("^" + cur.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$"), 60).filter(function (x) { return dd.contains(x); })[0]; if (o) clickEv(o); } if (await until(empty, 260, 25)) { esc0(); return true; } esc0();
}
ins.forEach(function (x) { try { x.focus(); } catch (e) { } ["Backspace", "Delete"].forEach(function (k) { try { x.dispatchEvent(new KeyboardEvent("keydown", { key: k, code: k, keyCode: k === "Delete" ? 46 : 8, bubbles: true })); } catch (e) { } }); }); return !!(await until(empty, 160, 25));
}
var KEPT = {};
async function clearAll(rep, say) {
say && say(rep === "v" ? "Emptying the date and all other filters…" : "Emptying the filters…"); var tries = {}, L, left = [], rb, n0;
var reset = async function () { n0 = filled(rep).length; rb = n0 && resetBtn(repBox(rep)); if (!rb) return false; pressIt(rb); await until(function () { return filled(rep).length < n0; }, 900, 40); await sleep(120); return true; };
if (rep === "v") { await until(function () { return periodBox(); }, 4000, 60); await reset(); }
var each = async function (max) { for (var rd = 0; rd < 4; rd++) { L = filled(rep).filter(function (f) { return (tries[f.lab] || 0) < max && !KEPT[rep + f.lab]; }); if (!L.length) break; for (var i = 0; i < L.length; i++) { tries[L[i].lab] = (tries[L[i].lab] || 0) + 1; await clearOne(L[i], tries[L[i].lab]); } await sleep(60); } };
await each(3); if (rep !== "v" && filled(rep).some(function (f) { return !KEPT[rep + f.lab]; }) && await reset()) { tries = {}; await each(2); }
if (rep === "v" && !(await emptyDate())) left.push("Validation Period");
esc0(); L = filled(rep).map(function (f) { return f.lab; }); L.forEach(function (l) { KEPT[rep + l] = 1; }); return left.concat(L);
}
async function emptyDate() {
var full = function () { var P = periodBox(); return P && P.ins.some(function (i) { return String(i.value || "").trim(); }) ? P : null; }, gone = function () { return !full(); }, P = full(), n, k, ic, sg, had, T;
for (n = 0; n < 6 && P; n++) {
had = [].slice.call(P.root.querySelectorAll("*")); overIt(signOf(P.root) || P.ins[P.ins.length - 1]); await sleep(n ? 170 : 70); P = full(); if (!P) break;
ic = clearIcon(P.root, had); sg = signOf(P.root); T = n === 0 || n === 4 ? [ic || sg] : n === 2 ? hidSigns(P.root) : [sg || ic];
for (k = 0; k < T.length && P; k++) { if (!T[k]) continue; pressIt(T[k], n > 2 ? "touch" : "mouse"); if (await until(gone, n === 2 ? 200 : 420, 30)) { P = null; break; } if (n > 2 && await realTap(sg || ic || P.root) && await until(gone, 700, 40)) { P = null; break; } esc0(); }
if (!P) break; if (n > 1 && (P = full())) { P.ins.forEach(function (i) { setInput(i, ""); enter(i); try { i.blur(); } catch (e) { } }); await sleep(260); if (gone()) break; esc0(); } await sleep(90); P = full();
}
esc0(); if (!n) return gone(); await sleep(120); return gone();
}
async function realTap(el) {
var E = W.__biImsE, d = el && el.ownerDocument, r, v = W.visualViewport, x, y, w, n; if (!E || !E.tapOk || !d) return false; r = el.getBoundingClientRect(); var p = midOf(el), hit = d.elementFromPoint(p.x, p.y); x = p.x; y = p.y; if (!hit || !(el.contains(hit) || smallFrame(el).contains(hit))) return false;
try { for (w = d.defaultView; w && w !== W; w = w.parent) { var f = w.frameElement.getBoundingClientRect(); x += f.left; y += f.top; } } catch (e) { return false; }
var vw = v ? v.width : W.innerWidth, vh = v ? v.height : W.innerHeight; x = (x - (v ? v.offsetLeft : 0)) / vw; y -= v ? v.offsetTop : 0; if (!(r.width > 0 && x > 0.002 && x < 0.998 && y > 1 && y < vh - 1)) return false;
n = E.tapN = (E.tapN || 0) + 1; E.tap = { n: n, x: +x.toFixed(5), yw: +(y / vw).toFixed(5) }; var ok = await until(function () { return (W.__biTapped || 0) >= n; }, 6000, 40); E.tap = null; return !!ok;
}
function totalTxt() { var L = [].filter.call(qa("[class*=pagination],[class*=pager],[class*=total],[class*=pgn],span,div,p"), function (e) { if (e.childElementCount > 3) return false; var t = String(e.textContent || ""); return t.length < 60 && /\d/.test(t) && /(entries|items|records|rows|total|共|条)/i.test(t) && vis(e); }), m = null; L.some(function (e) { var t = txt(e); m = /(\d[\d,]*)\s*(entries|items|records|rows|条)/i.exec(t) || /(?:total|共)\s*:?\s*(\d[\d,]*)/i.exec(t); return !!m; }); return m ? +m[1].replace(/,/g, "") : -1; }
async function screenAsk(rep, part, say) {
var b = await until(function () { return repBox(rep); }, 12000); if (!b) throw "No search box in the " + IR[rep].lab; var v = part.join(","), t0 = Date.now(), Q = null, seen0 = (W.__biEimToast || []).length, all0 = netAll(), blind = all0.length > 0 && !all0.some(function (r) { return r.done && r.t; }) ? 1 : 0, sg = function () { var t = tableEl(); return t ? txt(t).slice(0, 900) : ""; }, sig0 = blind ? sg() : "", steady = 0, lookAt = 0;
all0.forEach(function (r) { r.old = 1; }); var mine = function () { return netAll().filter(function (r) { return !r.old && askedFor(r, part); }); }, react = function () { return mine()[0] || (blind && (busy2() || sg() !== sig0) ? 1 : null); };
var inB = function () { var s = String(b.value || "").toUpperCase(); return part.filter(function (x) { return s.indexOf(x) >= 0; }).length; };
clickEv(b); setInput(b, v); if (inB() < part.length) { await sleep(120); b = repBox(rep) || b; setInput(b, v); } var got = inB(); if (got < part.length && got > 0) return { lim: got };
if (rep !== "v") { enter(b); Q = await until(react, 700, 40); if (!Q) { var wr = b.parentElement, bt = null; for (var k = 0; k < 4 && wr && !bt; k++, wr = wr.parentElement) bt = [].filter.call(wr.querySelectorAll("button,[class*=search],[class*=enter],[class*=arrow],svg,i"), function (x) { return vis(x) && !x.contains(b) && !/clear|close|filter|funnel/i.test(String(x.className && x.className.baseVal != null ? x.className.baseVal : x.className)) && x.getBoundingClientRect().left >= b.getBoundingClientRect().left + 30 && x.getBoundingClientRect().left - b.getBoundingClientRect().right < 60; })[0]; if (bt) clickEv(bt.closest("button") || bt); Q = await until(react, 500, 40); } }
if (!Q) { var qb = qBtn(b); if (qb) clickEv(qb); Q = await until(react, blind ? 1200 : 3500, 40); }
say && say("vWork is searching…"); var res = await until(function () {
eimToast(); var T = (W.__biEimToast || []).slice(seen0).map(function (x) { return limitOf(x.s); }).filter(function (x) { return x > 0 && x < part.length; })[0]; if (T) return { lim: T }; var now = Date.now();
var L = mine(), dn = L.filter(function (r) { return r.done; }), hit = dn.filter(function (r) { r.R = r.R || (r.t ? rowsIn(r.j = r.j || pj(r.t)) : null); return r.R; }).pop(); if (hit) return { q: hit };
if (dn.length && dn.length === L.length && now - dn[dn.length - 1].done > 420) {
var e = dn.filter(function (r) { return r.t; }).pop(); if (!e && dn.some(function (r) { return r.st >= 200 && r.st < 300; })) { blind = 1; L = []; }
else { var lm = e ? limitOf(msgOf(e.j = e.j || pj(e.t))) : 0, c = e ? codeOf(e.j) : null, ok = c ? okCode(c[0]) : null; if (lm && lm < part.length) return { lim: lm }; if (!e || (ok && String(ok[1]) !== String(c[1]))) return { bad: e ? msgOf(e.j) || "error " + c[1] : "no answer (" + ((dn[dn.length - 1] || {}).st || 0) + ")" }; return { q: e, none: 1 }; }
}
if ((blind || (!L.length && now - t0 > 7000)) && !busy2()) {
var D = seeTable(part); if (D) { if (!steady) steady = now; if (now - steady < 260) return null; var tt = totalTxt(); return tt > D.raw && part.length > 1 ? { lim: Math.max(1, Math.min(part.length - 1, Math.floor(part.length * D.raw / tt))) } : { D: D }; } steady = 0;
if (now - lookAt > 400) { lookAt = now; var t1 = tableEl(), n1 = t1 ? tabRead(t1).rows.length : -1; if ((now - t0 > 2200 && n1 <= 0 && totalTxt() === 0) || (now - t0 > 4500 && n1 === 0) || now - t0 > 15000) return { none: 1, blind: 1 }; }
} return null;
}, 75000, 60);
if (!res) throw IR[rep].lab + ": vWork didn't answer"; return res;
}
function okCode(k) { var L = netAll().filter(function (r) { return r.done && r.t && r.t.length < 1500000; }); for (var i = L.length - 1; i >= 0; i--) { var j = L[i].j = L[i].j || pj(L[i].t), c = codeOf(j); if (c && c[0] === k && rowsIn(j)) return c; } return null; }
function tabRead(t) {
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
function pack(tp, A, L, KF) {
var FI = finder(L), U = { n: 0, st: tp.nr ? 0 : 1 }, rows = [], done = {}, hit = {}, amb = {}, unk = {}, kinds = {}, odd = 0, od = {};
A.forEach(function (o) {
if (!o || typeof o !== "object") return; var m = whose(o, tp, FI, 0); if (!m.length) { if (KF && whose(o, tp, KF, 1).length) return; odd++; od[String(at(o, String(tp.im).split(".")))] = 1; return; }
U.n = 0; U.k = ""; var v = tp.cols.map(function (c) { return shown(o, c, U); }), k0 = v.join("|"); m.forEach(function (x) { if (done[x + "|" + k0]) return; done[x + "|" + k0] = 1; hit[x] = 1; if (m.length > 1) amb[x] = 1; if (U.n) { unk[x] = 1; kinds[U.k] = kinds[U.k] || x; } rows.push({ im: x, v: v }); });
}); var uk = Object.keys(kinds).map(function (k) { return kinds[k]; }).filter(function (x, i, a) { return a.indexOf(x) === i; }); Object.keys(unk).forEach(function (x) { if (uk.length < 400 && uk.indexOf(x) < 0) uk.push(x); });
return { heads: tp.cols.map(function (c) { return c[0]; }), rows: rows, hit: hit, amb: Object.keys(amb), unkIm: uk, odd: odd, od: Object.keys(od) };
}
function mergeTp(nw, old) {
if (!nw || !old || !old.cols) return nw; nw.cols.forEach(function (c) { var o = old.cols.filter(function (x) { return nc(x[0]) === nc(c[0]); })[0]; if (!o) return; if (!c[1]) c[1] = o[1]; if (c[1] !== o[1]) return; if (!c[2] && o[2]) c[2] = o[2]; if (o[3]) c[3] = Object.assign({}, o[3], c[3] || {}); }); if (old.max && !nw.max) nw.max = old.max; if (old.ps && !nw.ps) nw.ps = old.ps; if (old.okN > (nw.okN || 0)) nw.okN = old.okN; return nw;
}
async function pool(L, n, fn) { var i = 0, w = async function () { while (i < L.length) { var k = i++; await fn(L[k], k); } }, P = []; for (var q = 0; q < Math.min(n, L.length); q++) P.push(w()); await Promise.all(P); }
async function settle(tp, P, L, cx) {
var miss = P.odd ? L.filter(function (x) { return !P.hit[x]; }) : [], alone = P.amb.slice(0, 400), od = {}, nOd = (P.od || []).length; if (!miss.length && !alone.length) return P;
if (miss.length > 1) { var D8 = P.od.filter(function (x) { return IM15.test(x); }), far = function (x) { return IM15.test(x) ? D8.reduce(function (m, y) { return y.slice(0, 8) === x.slice(0, 8) ? Math.min(m, Math.abs(y.slice(8, 14) - x.slice(8, 14))) : m; }, 1e7) : 1e7; }; miss = miss.map(function (x) { return [x, far(x)]; }).sort(function (p, q) { return p[1] - q[1]; }).slice(0, 40).map(function (p) { return p[0]; }); }
if (alone.length) P.rows = P.rows.filter(function (r) { return alone.indexOf(r.im) < 0; }); var im = String(tp.im).split(".");
await pool(alone.concat(miss), 4, async function (x) { if (P.odd && alone.indexOf(x) < 0 && Object.keys(od).length >= nOd) return; var B = await askDirect(tp, [x], cx), ims = {}; B.forEach(function (o) { ims[String(at(o, im))] = 1; }); if (alone.indexOf(x) < 0) P.od.forEach(function (y) { if (ims[y]) od[y] = 1; }); var one = Object.keys(ims).length === 1, own = pack(tp, B, [x]); if (own.rows.length) { P.rows = P.rows.concat(own.rows); P.hit[x] = 1; } else if (one && B.length) { B.forEach(function (o) { var U = { n: 0 }; P.rows.push({ im: x, v: tp.cols.map(function (c) { return shown(o, c, U); }), alt: Object.keys(ims)[0] }); }); P.hit[x] = 1; } });
P.amb = []; return P;
}
function vowTp(tp) { var bad = false; leafs(/^\s*[\[{]/.test(tp.b || "") ? pj(tp.b) : {}).forEach(function (x) { if (SECRETH.test(String(x[0][x[0].length - 1])) && x[1].length >= 16) bad = true; }); (tp.b + "&" + (tp.p.split("?")[1] || "")).split("&").forEach(function (p) { var i = p.indexOf("="); if (i > 0 && i < 40 && SECRETH.test(p.slice(0, i)) && p.length - i > 16) bad = true; }); return bad ? null : tp; }
function isDL(l) { return /date|period|time$/i.test(l); }
async function repWork(T, say) {
imsHooks(); W.__biCut = null; snAdd(T.imeis); if (T.ctl) snAdd([T.ctl]); if (!T.direct) W.__biRep = T.rep; var rep = T.rep, L = T.imeis, tp = T.tpl && T.tpl.v === 3 && T.tpl.cols ? T.tpl : null, keep = null, left = [], lab = IR[rep].lab;
if (tp && !T.slow && tp.o === location.origin) {
var hc = isCode(T.ctl), LA = hc ? L.filter(function (x) { return x !== T.ctl; }) : L, tail = hc && LA.length ? T.ctl : "", ng = T.neg && isCode(T.neg.im) && T.neg.im !== T.ctl ? T.neg : null, ngo = ng && L.indexOf(ng.im) < 0 ? [ng.im] : [], KL = ngo.concat(tail || []), A = null, P, cx9 = ngo.length ? Object.assign({}, T.cx, { ech: ngo }) : T.cx; if (ng) snAdd([ng.im]);
if (!LA.length) LA = L; try { A = await askSure(tp, Math.min(200, tp.max || 200) > 8 ? LA : LA.concat(ngo), cx9, tail); P = pack(tp, A, L, KL.length ? finder(KL) : null); var FC = hc && finder([T.ctl]), FN = ng && finder([ng.im]), cf = hc && A.some(function (o) { return whose(o, tp, FC, 1).length > 0; }), nb = ng && A.some(function (o) { return whose(o, tp, FN, 1).length > 0 && (ng.key ? JSON.stringify(o) === ng.key : realSt(tp, o, ng.im, T.lv)); });
if (nb && !cf) throw "same"; P.cf = cf ? 1 : 0; P.tl = A.tl && A.tl.every(Boolean) ? 1 : 0; P.one = oneRaw(tp, A, cf ? [T.ctl] : L); P.proof = cf || (ng && !hc && (P.rows.length > 0 || T.mech)) || (P.rows.length > 0 && !T.strict && (rep !== "i" || !hc)); if (T.walk && hc && !cf) { P.nocf = 1; P.proof = true; } if (P.proof) { await settle(tp, P, L, T.cx); P.A = A; P.how = "direct"; P.left = []; if (T.direct || !P.unkIm.length) return P; keep = P; } else T.why = "empty"; } catch (e) { if (e === "stop") throw e; T.why = String(e && e.message || e).slice(0, 80); }
}
if (T.direct) throw T.why === "empty" ? "empty" : "direct: " + (T.why || "no");
if (!onRep(rep)) throw "notopen";
var SL = keep ? keep.unkIm.slice(0, 20) : L, size = Math.min(T.size || 100, SL.length), i = 0, got = [], tn = null, scr = null, lastQ = null, guard = 0, oops = 0, res, D;
left = await clearAll(rep, say); W.__biCut = null; if (left.length) { var words = {}; filled(rep).forEach(function (f) { var s = boxText(f.box); if (!/^(company|another filter)$/i.test(f.lab) && s.length > 1 && !/\d{4}[-\/.]\d{1,2}/.test(s)) words[f.lab] = s; }); W.__biCut = { im: SL, n: 0, date: left.some(isDL), words: words, hit: {} }; }
var cutOk = function () { var C = W.__biCut; if (C && C.n) left = left.filter(function (x) { return !(isDL(x) ? C.hit.date : C.hit[x]); }); };
while (i < SL.length) {
if (++guard > 500) throw lab + ": vWork keeps refusing the list"; var part = SL.slice(i, i + size); say && say(lab + " · " + (part.some(isSN) ? "number " : "IMEI ") + (i + 1) + (part.length > 1 ? "–" + (i + part.length) : "") + " of " + SL.length);
res = await screenAsk(rep, part, say); if (res.lim) { if (size <= 1) throw lab + ": vWork refuses the IMEI list"; size = Math.max(1, Math.min(res.lim, size - 1)); continue; }
if (res.bad && W.__biCut && W.__biCut.n) { W.__biCut = null; continue; } cutOk();
if (res.bad) { if (++oops > 2) throw lab + ": vWork says “" + res.bad.slice(0, 110) + "”"; await sleep(600 * oops); continue; } oops = 0;
if (res.D) {
D = await wideRead(res.D); var ii = D.heads.findIndex(function (h) { return /^imei\s*1?$/i.test(h); }), i2 = D.heads.findIndex(function (h) { return /^imei\s*2$/i.test(h); }); scr = scr || { cols: D.heads.map(function (h, n) { return [h, String(n), "", 0]; }).filter(function (c) { return c[0]; }), im: String(ii), im2: i2 >= 0 ? String(i2) : "" };
got = got.concat(D.rows.map(function (r) { var o = {}; r.forEach(function (x, n) { o[n] = x; }); return o; })); i += part.length; continue;
}
if (!res.q || !res.q.R) { if (res.q) lastQ = [res.q, part]; i += part.length; continue; }
var q = res.q, R = q.R, tot = totalIn(q.j), szq = tot < 0 ? sizeOf({ url: q.u, body: q.b || "" }) : 0, short; if (tot < 0 && szq >= 10 && R.arr.length >= szq) tot = R.arr.length * 2; short = tot > R.arr.length;
if (!tn) {
var NM = part.concat(R.arr.slice(0, 60).map(function (o) { return codeX(o && o[R.im]); }).filter(isCode)); T.rl = (T.rl || 0) + 1; D = await until(function () { return seeTable(NM); }, T.rl < 3 ? 1700 : 2600, 60); if (!D && T.rl < 3) { await sleep(200); continue; }
if (!D) { var t2 = tableEl(); D = t2 ? tabRead(t2) : { heads: [], groups: [], rows: [] }; D.t = t2; D.rows = []; } if (D.rows.length) D = await wideRead(D);
var LC = learnCols(D.t, D, R, T.old || tp); if (LC.cols.filter(function (c) { return c[1]; }).length < 3) LC.cols = Object.keys(R.arr[0]).filter(function (k) { return prim(R.arr[0][k]); }).map(function (k) { return [k, k, "", 0]; });
if (rep === "l") logCols(LC.cols, R.arr, D); tn = mergeTp(mkTpl(rep, q, part, R, LC), T.old || tp); if (!D.rows.length && D.heads.length) tn.nr = 1; else delete tn.nr; if (rep === "l") { tn.max = Math.min(tn.max || 60, 60); tn.pp = 12; }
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
function realSt(tp, o, im, lv) { var K = pack(tp, [o], [im]), i = ixH(K.heads, /^business\s*status$/i); return K.rows.some(function (r) { return i < 0 || !goneT(r.v[i], lv); }); }
function oneRaw(tp, A, L) { var FI = finder(L), r = null; A.some(function (o) { var m = o && typeof o === "object" ? whose(o, tp, FI, 1) : []; if (m.length) r = [m[0], JSON.stringify(o)]; return !!r; }); return r; }
var STL = [["MHA", "Maharashtra (Aurangabad)", /aurangabad|sambhaji/], ["MHN", "Maharashtra (Nagpur)", /nagpur/], ["MHM", "Maharashtra (Mumbai)", /mumbai/], ["MHP", "Maharashtra (Pune)", /pune/], ["RJ", "Rajasthan", /rajasthan|^rj$/], ["TS", "Telangana", /tel[ae]ngana|^t[sg]$/], ["KA", "Karnataka", /karnataka|^ka$/], ["MP", "Madhya Pradesh", /madhyapradesh|^mp$/], ["HR", "Haryana", /haryana|^hr$/], ["DL", "Delhi", /delhi|^dl$|^ncr$/], ["WB", "West Bengal", /westbengal|^wb$|kolkata/], ["GJ", "Gujarat", /guj[ae]?rat|^gj$/], ["PB", "Punjab", /punjab|^pb$/], ["OD", "Odisha", /odisha|orissa|^o[dr]$/], ["AP", "Andhra Pradesh", /andhra|^ap$/], ["TN", "Tamil Nadu", /tamilnadu|^tn$/], ["JH", "Jharkhand", /jharkhand|^jh$/], ["HP", "Himachal Pradesh", /himachal|^hp$/], ["JK", "Jammu & Kashmir", /jammu|kashmir|^jk$/], ["KL", "Kerala", /kerala|^kl$/], ["NE", "North East", /northeast|^ne$|assam|guwahati/], ["UP", "Uttar Pradesh", /uttarpradesh|^up[ew]?$/], ["CG", "Chhattisgarh", /chh?att?isgarh|^cg$/], ["BR", "Bihar", /bihar|^br$|patna/], ["UK", "Uttarakhand", /uttarakhand|uttaranchal|^uk$/], ["GA", "Goa", /^goa$/]];
function isSN(x) { x = String(x == null ? "" : x); return x.length > 5 && x.length < 31 && /^[A-Z0-9]+$/.test(x) && /\d/.test(x) && !/^\d{15}$/.test(x); }
function ncs(s) { return String(s == null ? "" : s).toLowerCase().replace(/[^a-z0-9]/g, ""); }
function stKey(s) {
s = String(s == null ? "" : s).trim(); if (!s) return ""; var a = ncs(s.split(/\s*[-–—_/]\s*/)[0]), b = ncs(s), i;
for (i = 0; i < STL.length; i++) if (STL[i][2].test(a)) return STL[i][0]; for (i = 0; i < STL.length; i++) if (STL[i][2].source.indexOf("^") !== 0 && new RegExp(STL[i][2].source.split("|").filter(function (x) { return x.indexOf("^") < 0; }).join("|") || "(?!)").test(b)) return STL[i][0]; return "";
}
function stName(k) { for (var i = 0; i < STL.length; i++) if (STL[i][0] === k) return STL[i][1]; return ""; }
function preKey(c) { c = String(c || "").trim().toUpperCase(); if (!/^[A-Z]{3,}/.test(c)) return ""; var a = c.slice(0, 3), b = c.slice(0, 2); if (/^MH[ANMP]$/.test(a)) return a; if (b === "GA") return "GA"; return ({ BR: 1, RJ: 1, TS: 1, KA: 1, MP: 1, HR: 1, DL: 1, WB: 1, GJ: 1, PB: 1, OD: 1, AP: 1, TN: 1, JH: 1, HP: 1, JK: 1, KL: 1, NE: 1, UP: 1, CG: 1, UK: 1 })[b] ? b : ""; }
function goneT(s, lv) { s = String(s == null ? "" : s).replace(/[_\s]+/g, " ").trim(); if (!s) return false; var n = ncs(s); if (n && (lv || []).some(function (v) { return ncs(v) === n; })) return true; return (!/\bfrom\b/i.test(s) && (/\b(return(ed|ing|s)?|sent|send|back|recall(ed)?)\b.{0,30}\b(factory|vivo|hq|head ?(office|quarters?)|manufacturer|plant)\b/i.test(s) || /\b(factory|plant) ?-? ?(return|refund)/i.test(s))) || /退\s*回?\s*(工\s*)?厂|返\s*厂/.test(s); }
function coSame(a, b) { a = String(a || ""); b = String(b || ""); var x = ncs(a.replace(/(…|\.\.\.)$/, "")), y = ncs(b.replace(/(…|\.\.\.)$/, "")); if (!x || !y) return false; if (x === y) return true; return (Math.min(x.length, y.length) >= 8) && (x.indexOf(y) === 0 || y.indexOf(x) === 0); }
var TRH = { no: /^transfer\s*order\s*(no\.?|number)$/i, out: /^transfer[\s-]*out\s*unit$/i, date: /^application\s*(date|time)$/i, st: /^application\s*status$/i };
function bare(e) { return String(e && e.textContent || "").replace(/\s+/g, " ").replace(/\s*[▲▼↑↓⇅▾▴]+\s*$/, "").trim(); }
function lfs(re, max, root) {
var L = root ? root.querySelectorAll("th,td,div,span,label,p,a,b,li,button,em,strong,h1,h2,h3,h4,h5") : qa("th,td,div,span,label,p,a,b,li,button,em,strong,h1,h2,h3,h4,h5"), A = [].filter.call(L, function (e) { if (e.childElementCount > 7) return false; var t = String(e.textContent || ""); if (t.length > (max || 40) + 40) return false; t = bare(e); return t.length <= (max || 40) && re.test(t) && vis(e); });
return A.filter(function (e) { return !A.some(function (o) { return o !== e && e.contains(o); }); });
}
function flBox(e, ok) { for (var p = e, k = 0; p && p.nodeType === 1 && k < 16 && p !== p.ownerDocument.body; p = p.parentElement, k++) { var s = (p.ownerDocument.defaultView || W).getComputedStyle(p).position; if ((s === "absolute" || s === "fixed") && (!ok || ok(p))) return p; } return null; }
function trTop(re) { var L = lfs(re, 40).map(function (e) { return { el: e, r: e.getBoundingClientRect() }; }).filter(function (x) { return x.r.width > 8 && !flBox(x.el, function (p) { return p.getBoundingClientRect().height < 420 && p.getBoundingClientRect().width < 620 && !p.querySelector("table"); }); }).sort(function (a, b) { return a.r.top - b.r.top; }); return L[0] || null; }
function menuOn(e) { for (var p = e, k = 0; p && k < 4; p = p.parentElement, k++) if (/(^|[\s_-])(active|selected|current|checked|is-on)([\s_-]|$)/i.test(String(p.className && p.className.baseVal != null ? p.className.baseVal : p.className || "")) || p.getAttribute("aria-selected") === "true") return 1; var c = (/rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(getComputedStyle(e).color) || []).map(Number); return c.length && c[3] > c[1] + 60 ? 1 : 0; }
function trOn() { var g = leaf(IR.t.menu, 60)[0], k = leaf(/^ka\s*transfer/i, 60)[0]; if (g && k && menuOn(k) && !menuOn(g)) return false; return !!(trTop(TRH.no) && (trTop(TRH.out) || trTop(TRH.date)) && trExpBtn()); }
function trExpBtn() { return lfs(/^export$/i, 14).filter(function (e) { return !flBox(e, function (p) { return /export\s*fields|will\s*be\s*downloaded|download/i.test(String(p.textContent || "").slice(0, 900)); }); }).sort(function (a, b) { return a.getBoundingClientRect().top - b.getBoundingClientRect().top; })[0] || null; }
function lined(e) { var s = getComputedStyle(e); return (parseFloat(s.borderTopWidth) > 0 && s.borderTopStyle !== "none" && parseFloat(s.borderLeftWidth) > 0) || /\dpx/.test(s.boxShadow) ? 1 : 0; }
function trBox(re) {
var H = trTop(re); if (!H) return null; var r = H.r, best = null, ba = 0;
[].forEach.call(H.el.ownerDocument.querySelectorAll("div,span,input,select,button,label"), function (e) {
var q = e.getBoundingClientRect(); if (q.width < 34 || q.width > 460 || q.height < 16 || q.height > 56 || q.top < r.bottom - 10 || q.top > r.bottom + 36 || q.left < r.left - 44 || q.left > r.left + 34) return;
if (e === H.el || e.contains(H.el) || H.el.contains(e) || !vis(e)) return; if (!(e.matches("input,select") || e.querySelector("input,select") || e.matches(SELR) || e.querySelector(SELR) || /select|picker|input|filter/i.test(String(e.className)) || PHTXT.test(bare(e)) || lined(e))) return; var ar = q.width * q.height; if (ar > ba) { ba = ar; best = e; }
});
if (best && best.tagName === "INPUT") best = best.closest(".ant-picker,.arco-picker,.el-date-editor,.el-range-editor,.ant-select,.el-select,.arco-select,.vxe-select") || best; return best;
}
var COW = /electron|\bpvt|\bltd\b|\blimited\b|\bprivate\b|communic|\btrading\b|technolog|\benterprise\s*[(（]|\(mh\)/i;
function isCo(t) { return COW.test(t) || (!!stKey(t) && /[-–]/.test(t)); }
function coPop(lab) {
if (!lab) return null; var L = lab.r, near = function (r) { return r.top >= L.bottom - 14 && r.top <= L.bottom + 70 && r.left < L.right + 60 && r.right > L.left - 60 && r.height > 24; }, flo = function (e) { var p = getComputedStyle(e).position; return p === "absolute" || p === "fixed"; }, box = null, inp = null;
[].forEach.call(D0.querySelectorAll("input"), function (i) { if (box || !vis(i) || i === lab.el || i.type === "checkbox") return; for (var e = i, k = 0; e && k < 9 && e !== D0.body; e = e.parentElement, k++) { var r = e.getBoundingClientRect(); if (r.width > 760) break; if (flo(e) && near(r)) { box = e; inp = i; break; } } });
if (!box) box = [].filter.call(D0.querySelectorAll("[class*=dropdown],[class*=popper],[class*=popover],[class*=popup],[class*=overlay],[role=listbox],[role=menu],ul"), function (e) { return !e.contains(lab.el) && vis(e) && near(e.getBoundingClientRect()) && (flo(e) || (e.parentElement && flo(e.parentElement))) && isCo(String(e.textContent || "").slice(0, 6000)); })[0] || null;
if (!box) return null; var A = [].filter.call(box.querySelectorAll("li,[role=option],[role=menuitem],[class*=item],[class*=option]"), function (e) { var t = txt(e); return t.length > 2 && t.length < 110 && !e.querySelector("input"); }); if (A.length < 2) A = [].filter.call(box.querySelectorAll("*"), function (e) { var t = txt(e); return !e.children.length && t.length > 2 && t.length < 110; });
A = A.filter(function (e) { return !A.some(function (o) { return o !== e && e.contains(o); }); }); return { box: box, inp: inp, items: A.map(function (e) { return { el: e, name: String(e.getAttribute("title") || txt(e)).trim() }; }).filter(function (x) { return x.name && !/no\s*data|暂无/i.test(x.name); }) };
}
function coNet(names) {
var best = null; netAll().forEach(function (r) { if (!r.t || r.t.length > 1500000 || !/pvt|ltd|limited|private|electron|aurangabad|nagpur|mobile/i.test(r.t)) return; var j = r.j = r.j || pj(r.t); if (!j) return; (function walk(o, d) { if (!o || typeof o !== "object" || d > 6) return; if (Array.isArray(o)) { if (o.length >= 3 && o[0] && typeof o[0] === "object") { Object.keys(o[0]).forEach(function (k) { var seen = {}, n = 0; o.forEach(function (x) { if (x && typeof x[k] === "string" && !seen[x[k]] && names.some(function (c) { return coSame(c, x[k]); })) { seen[x[k]] = 1; n++; } }); if (n >= 3 && (!best || n > best.n)) best = { arr: o, kn: k, n: n }; }); } o.slice(0, 80).forEach(function (x) { walk(x, d + 1); }); return; } Object.keys(o).forEach(function (k) { walk(o[k], d + 1); }); })(j, 0); }); return best;
}
function coCL(E) { if (E.CL) return E.CL; var n = netAll().length; if (E.clN === n) return null; E.clN = n; return E.CL = coNet(E.cos) || null; }
function coList(E) { var L = E.cos.slice(), add = function (n) { n = String(n || "").trim(); if (n.length < 3) return; var i = L.findIndex(function (x) { return coSame(x, n); }); if (i < 0) L.push(n); else if (n.length > L[i].length || /(…|\.\.\.)$/.test(L[i])) L[i] = n; }, CL = coCL(E), N = CL ? CL.arr.map(function (x) { return x && typeof x[CL.kn] === "string" ? x[CL.kn].trim() : ""; }).filter(function (x, i, a) { return x && a.indexOf(x) === i; }) : []; if (N.length >= 10) { L = N; E.full = 1; } else N.forEach(add); if (!E.full) (E.seen || []).forEach(add); E.cos = L; return L; }
function realCo(E, name) { if ((E.ren || {})[name]) return E.ren[name]; var L = coList(E), a = L.filter(function (c) { return coSame(c, name); })[0]; if (a) return a; var k = stKey(name), S1 = k ? L.filter(function (c) { return stKey(c) === k; }) : []; return S1.length === 1 ? S1[0] : name; }
function coObj(E, name) { var CL = coCL(E); return CL && name ? CL.arr.filter(function (x) { return x && coSame(x[CL.kn], name); })[0] || null : null; }
var TBLS = "table,.vxe-table,.ant-table,.el-table,.arco-table";
function coKnown(E) { if (E.knL !== E.cos.length) { E.knL = E.cos.length; E.kn = E.cos.map(function (c) { return ncs(String(c).replace(/(…|\.\.\.)$/, "")); }).filter(function (c) { return c.length > 3; }); } return E.kn; }
function coTexts(E) {
var K = coKnown(E), L = [].filter.call(D0.querySelectorAll("li,div,span,a,p,button,label"), function (e) { if (e.childElementCount > 2) return false; var s = String(e.textContent || ""); if (s.length < 3 || s.length > 160) return false; s = s.replace(/\s+/g, " ").trim(); if (s.length < 3 || s.length > 110) return false; if (!/^all$/i.test(s) && !isCo(s)) { var n = ncs(s); if (n.length < 5 || !K.some(function (k) { return k.indexOf(n) === 0 || n.indexOf(k) === 0; })) return false; } return !e.closest(TBLS) && vis(e); });
return L.filter(function (e) { return !L.some(function (o) { return o !== e && e.contains(o); }); });
}
function coRows(box, L) { return { box: box, inp: [].filter.call(box.querySelectorAll("input"), function (i) { return vis(i) && !/^(checkbox|radio|hidden)$/.test(i.type); })[0] || null, items: L.map(function (e) { var r = e.closest("li,[role=option],[role=menuitem],[class*=option],[class*=item]"); r = r && box.contains(r) && r !== box && r.getBoundingClientRect().height < 70 ? r : e; return { el: r, name: String(e.getAttribute("title") || r.getAttribute("title") || txt(e)).trim() }; }) }; }
function coNew(E, lab, old) {
var L = coTexts(E).filter(function (e) { return old.indexOf(e) < 0 && !e.contains(lab.el) && !lab.el.contains(e) && e.getBoundingClientRect().top > lab.r.top + 4; }), b, need, k, r; if (L.length < 2) return null; need = Math.max(2, Math.ceil(L.length * 0.6));
b = L[Math.floor(L.length / 2)]; while (b && b !== D0.body && L.filter(function (e) { return b.contains(e); }).length < need) b = b.parentElement; if (!b || b === D0.body) return null;
for (var a = b, z = 0; a && a !== D0.body && z < 4 && !b.querySelector("input"); a = a.parentElement, z++) { r = a.getBoundingClientRect(); if (r.width > 760 || a.contains(lab.el)) break; k = [].some.call(a.querySelectorAll("input"), vis); if (k) { b = a; break; } }
return coRows(b, L.filter(function (e) { return b.contains(e); }));
}
function coIn(E) { var b = E.box; if (!b || !b.isConnected || !vis(b)) return null; return coRows(b, coTexts(E).filter(function (e) { return b.contains(e); })); }
function inView(e) { try { var r = e.getBoundingClientRect(), p = midOf(e), t = e.ownerDocument.elementFromPoint(p.x, p.y); if (!t || !(e.contains(t) || t.contains(e) && t.getBoundingClientRect().height < r.height * 3)) e.scrollIntoView({ block: "nearest", inline: "nearest" }); } catch (x) { } }
function chain(e, n) {
var o = []; for (; e && e.nodeType === 1 && n-- > 0; e = e.parentElement) { var v = e._vei, h = ""; try { if (!v) Object.getOwnPropertySymbols(e).forEach(function (s) { if (/_vei/.test(String(s))) v = e[s]; }); h = v ? Object.keys(v).join("+") : ""; if (!h) Object.keys(e).forEach(function (k) { if (/^__reactProps/.test(k)) h = Object.keys(e[k]).filter(function (q) { return /^on[A-Z]/.test(q); }).join("+"); }); } catch (x) { } o.push(e.tagName.toLowerCase() + "." + String(e.className && e.className.baseVal != null ? e.className.baseVal : e.className || "").trim().split(/\s+/).slice(0, 4).join(".") + (h ? "[" + h + "]" : "")); } return o.join(" < ").slice(0, 700);
}
async function coOpen(E, here) {
var cur = coLabel(E.cos), fr = smallFrame(cur.el), S = [["over", cur.el, 420], ["mouse", cur.el, 850]], arrow = [].filter.call(fr.querySelectorAll("svg,i,img,span,b,em,div"), function (x) { var r = x.getBoundingClientRect(); return !x.contains(cur.el) && !cur.el.contains(x) && r.width > 3 && r.width < 42 && r.left >= cur.r.right - 8 && vis(x); })[0], k, e, p, h0, look = function (ms) { return until(here, ms, 45); };
if (arrow) S.push(["mouse", arrow, 650]); S.push(["touch", cur.el, 650]); for (k = 0, e = cur.el.parentElement; e && k < 5 && e !== D0.body; k++, e = e.parentElement) { var q = e.getBoundingClientRect(); if (q.height > 110 || q.width > 520) break; S.push(["self", e, 380]); }
for (k = 0; k < S.length; k++) {
if (!S[k][1].isConnected) { cur = coLabel(E.cos) || cur; S[k][1] = cur.el; } h0 = fr.isConnected ? fr.outerHTML.length + fr.className : ""; pressIt(S[k][1], S[k][0]); p = await look(S[k][2]); if (p) { E.how = S[k][0] + k; return p; }
if (fr.isConnected && h0 !== fr.outerHTML.length + fr.className) { p = await look(1900); if (p) { E.how = S[k][0] + k; return p; } }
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
async function coScreen(E, name, last) {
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
for (var w = 0; w < 5 && !ok; w++) {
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
function learnSw(E, A, B, t0) {
var a = coObj(E, A), b = coObj(E, B); if (!a || !b) return null; var CL = E.CL, ids = Object.keys(b).filter(function (k) { return k !== CL.kn && prim(b[k]) && b[k] != null && String(b[k]).length > 1 && String(a[k]) !== String(b[k]) && CL.arr.filter(function (x) { return x && String(x[k]) === String(b[k]); }).length === 1; });
if (!ids.length) return null; var o = location.origin, L = netAll().filter(function (r) { return r.at >= t0 - 30 && r.at < t0 + 9000 && r.u.indexOf(o) === 0; }), rq = L.filter(function (r) { var V = valsOf(r); return ids.some(function (k) { return V.indexOf(String(b[k])) >= 0; }); })[0] || null;
if (rq && (askedRep(rq) || Object.keys(rq.h || {}).some(function (k) { return ids.some(function (i) { return String(rq.h[k]) === String(b[i]); }); }))) rq = null;
if (!rq) return { u: "", hch: [], ids: ids, at: Date.now() }; if (!rq.done || !rq.t) return null;
var h0 = hdrSpan(o, t0 - 90000, t0 - 1), h1 = hdrSpan(o, rq.done, t0 + 60000), hch = [], odd = 0; rq.j = rq.j || pj(rq.t);
Object.keys(h1.h).forEach(function (n) { var v = h1.h[n]; if (h0.h[n] == null || h0.h[n] === v || h0.vol[n] || h1.vol[n] || ids.some(function (x) { return String(b[x]) === v; })) return; var P = leafs(rq.j).filter(function (x) { return x[1] === v; })[0]; if (P) hch.push([n, P[0]]); else odd++; });
if (odd) return null; return { u: rq.u, m: rq.m, b: rq.b, hn: Object.keys(rq.h || {}), hc: { "content-type": (rq.h || {})["Content-Type"] || (rq.h || {})["content-type"] || "application/json" }, ids: ids, B: ids.reduce(function (x, k) { x[k] = b[k]; return x; }, {}), hch: hch, sc: codeOf(rq.j), at: Date.now() };
}
function askedRep(r) { return !!reqWith({ url: r.u, body: r.b }, 1, 20); }
function swapV(v, M) { if (Array.isArray(v)) return v.map(function (x) { return swapV(x, M); }); if (v && typeof v === "object") { Object.keys(v).forEach(function (k) { v[k] = swapV(v[k], M); }); return v; } return v != null && M[String(v)] !== undefined ? (typeof v === "number" ? +M[String(v)] : M[String(v)]) : v; }
function coFields(E, tp, name) {
var same = coSame(tp.con, name), a = coObj(E, tp.con), b = coObj(E, name), F = { h: {}, b: [], q: [], n: 0, bad: 0 }, idv = function (v) { return v && v.length > 1 && !/^(true|false|null|undefined|all|web|pc|\d{15})$/i.test(v); };
var nk = function (k) { return String(k || "").toLowerCase().replace(/[^a-z0-9]/g, ""); }, one = function (o, k) { return !!(o && E.CL && E.CL.arr) && E.CL.arr.filter(function (x) { return x && String(x[k]) === String(o[k]); }).length === 1; };
var m = function (v, nm) { if (same) return v; if (!a || !b) return undefined; var K = Object.keys(a).filter(function (x) { return prim(a[x]) && a[x] != null && String(a[x]) === v && b[x] != null && String(b[x]) !== v; }), sc = function (k) { return (nk(k) === nk(nm) ? 4 : 0) + (one(b, k) ? 2 : 0); }; if (K.length > 1) K.sort(function (x, y) { return sc(y) - sc(x); }); return K.length ? b[K[0]] : null; };
var own = function (v) { return same && !!a && v.length > 1 && Object.keys(a).some(function (x) { return prim(a[x]) && a[x] != null && String(a[x]) === v && one(a, x); }); };
var isId = function (v) { return !!a && !same && v.length > 3 && Object.keys(a).some(function (x) { return prim(a[x]) && String(a[x]) === v && b && String(b[x]) !== v; }); };
(tp.hn || []).forEach(function (n) { var l = n.toLowerCase(), v = (tp.hc || {})[l]; if (l === "content-type") return; if (v == null) { if (COKEY.test(l)) F.bad = 1; return; } var ow = own(v); if (!COKEY.test(l) && !isId(v) && !ow) return; var r = m(v, l); if (r === undefined) F.bad = 1; else { F.h[n] = String(r === null ? v : r); if (r !== null && (!same || ow)) F.n++; } });
var j = /^\s*[\[{]/.test(tp.b || "") ? pj(tp.b) : null; if (j) leafs(j).forEach(function (x) { if (!idv(x[1]) || !(x[0].some(function (k) { return COKEY.test(String(k)); }) || isId(x[1]))) return; if (same) return; var r = m(x[1], x[0].filter(function (k) { return typeof k === "string"; }).pop()); if (r === undefined) F.bad = 1; else if (r !== null) { F.b.push([x[0], r]); F.n++; } }); if (j && same) leafs(j).forEach(function (x) { if (idv(x[1]) && own(x[1])) F.n++; });
((j ? "" : (tp.b || "").replace(/^\u0001/, "")) + "&" + (tp.p.split("?")[1] || "")).split("&").forEach(function (p) { var i = p.indexOf("="), k = i > 0 ? dec(p.slice(0, i)) : "", v = i > 0 ? dec(p.slice(i + 1)) : ""; if (k && same && idv(v) && own(v)) F.n++; if (!k || !idv(v) || same || !(COKEY.test(k) || isId(v))) return; var r = m(v, k); if (r === undefined) F.bad = 1; else if (r !== null) { F.q.push([k, r]); F.n++; } });
return F;
}
function ctlOf(E, name) { var a = (E.own || {})[name] || "", C = (E.job.ctl || {}).i || {}, k; if (a && (E.ownQ || {})[name] > 3) return a; if (E.drop[name]) return a; k = C[name] ? name : Object.keys(C).filter(function (c) { return coSame(c, name); })[0]; return k && !E.drop[k] ? C[k] : a; }
async function coDirect(E, name, quickly) {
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
function tileOf(R) {
var L = leaf(R.app, 40).filter(clr).filter(function (e) { return e.getBoundingClientRect().top > 60; }); if (L.length < 2 || !R.sec) return L[0] || null;
var hs = leaf(R.sec, 20).filter(clr).map(function (h) { return h.getBoundingClientRect(); }).sort(function (a, b) { return b.left - a.left; })[0], sc = function (e) { var r = e.getBoundingClientRect(), s = /[a-z]\s[A-Z]/.test(txt(e)) ? 0 : 40; return s + (hs && r.top > hs.top - 4 ? r.top - hs.top : 2000); }; return L.sort(function (a, b) { return sc(a) - sc(b); })[0];
}
async function openRep(E, rep) {
var R = IR[rep], t0 = Date.now(), N = {}, thr = function (k, ms) { if (N[k] && Date.now() - N[k] < ms) return false; N[k] = Date.now(); return true; }, old = E.oldBox; E.oldBox = null;
if (old) await until(function () { return !old.isConnected || Date.now() - E.swAt > 2600; }, 2700, 40);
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
o = o || {}; var tp = E.tpl[rep], R = null, S; if (rep !== "i" && tp && !o.cx) { var F0 = coFields(E, tp, (coLabel(E.cos) || {}).name || tp.con); if (F0.bad) F0 = coFields(E, tp, tp.con); o = Object.assign({}, o, { cx: { h: F0.h, b: F0.b, q: F0.q } }); }
for (var n = 0; n < 2 && !R && !o.screen && can(E, rep); n++) {
try { R = await repWork({ rep: rep, imeis: list, tpl: tp, direct: 1, cx: o.cx, ctl: o.ctl, strict: o.strict, neg: o.neg, mech: o.mech, walk: o.walk, lv: E.job.lv }, E.say); } catch (e) { if (e === "stop") throw e; var m = String(e && e.message || e).replace(/^direct:\s*(?=(empty|same)$)/, ""); E.why = m; if (m !== "empty" || !E.walk) E.log(rep + " " + m.slice(0, 90)); if (m === "empty" || m === "same") break; if (/login|headers|http 40/.test(m) && !n) { await until(function () { return atTop(E); }, 45000, 60); continue; } E.bad[rep] = (E.bad[rep] || 0) + 1; break; }
}
if (R && (R.rows.length || R.cf) && E.tpl[rep]) E.tpl[rep].ok = 1; if (o.direct || (R && !R.unkIm.length)) return R;
var wh = await openRep(E, rep), T = { id: E.id + rep + (E.n = (E.n || 0) + 1), rep: rep, imeis: R ? R.unkIm.slice(0, 20) : list, tpl: wh === "frame" ? tp || null : null, old: tp || null, slow: E.job.slow ? 1 : 0, size: E.job.size };
var kept = function () { if (S.tpl) { S.tpl.con = (coLabel(E.cos) || {}).name || ""; E.tpl[rep] = S.tpl; E.bad[rep] = 0; } else if (S.half && !E.tpl[rep] && rep === "i") { E.half = S.half; E.half.con = (coLabel(E.cos) || {}).name || ""; } if (S.left && S.left.length) E.left[rep] = S.left; else delete E.left[rep]; }, X = null;
S = wh === "frame" ? await frameWork(E, T) : await repWork(T, E.say); kept(); X = R ? again(E.tpl[rep], R, list) : S; if (R) X.one = R.one;
for (var u = 0; u < 2 && wh !== "frame" && X.unkIm && X.unkIm.length && (R || X.A) && S.tpl; u++) {
var U0 = X.unkIm.length, B0 = R || X; T = Object.assign({}, T, { id: T.id + "u" + u, imeis: X.unkIm.slice(0, 20), tpl: null, old: E.tpl[rep] }); S = await repWork(T, E.say); if (!S.tpl) break; kept(); X = Object.assign(again(E.tpl[rep], B0, list), { A: B0.A, one: B0.one, left: B0.left, tpl: S.tpl }); if (X.unkIm.length >= U0) break;
}
return X;
}
function again(tp, R, list) { var P = pack(tp, R.A, list); P.proof = true; P.how = R.how; return P; }
function imsSave(E) { try { var o = {}; ["id", "F", "I", "V", "HF", "HI", "HV", "co", "cand", "co0", "cos", "tpl", "sw", "left", "logs", "born", "t1", "tried", "ms", "restarts", "nomap", "vdone", "alt", "own", "swOk", "swBad", "soft", "drop", "ren", "rk", "how", "dnc", "unr", "gn", "G", "raw", "half", "pos", "ord", "hx", "ownQ", "lq", "mxs", "tk1", "np", "rq", "lagOk", "lagLo", "lagFix", "lastQ"].forEach(function (k) { o[k] = E[k]; }); sessionStorage.setItem("__biims", JSON.stringify(o)); } catch (e) { try { sessionStorage.removeItem("__biims"); } catch (x) { } } }
function ixH(H, re) { return (H || []).findIndex(function (h) { return re.test(String(h).trim()); }); }
function ordV(E, H, heads, v0) { if (!E[H].length) E[H] = heads.slice(); var ix = heads.map(function (h) { var i = E[H].indexOf(h); if (i < 0) { E[H].push(h); i = E[H].length - 1; } return i; }), v = []; for (var i = 0; i < E[H].length; i++) v[i] = ""; v0.forEach(function (x, n) { v[ix[n]] = x; }); return v; }
function put(E, box, H, R) {
if (!R || !R.heads.length) return; if (!E[H].length) E[H] = R.heads.slice();
R.rows.forEach(function (r) { var v = ordV(E, H, R.heads, r.v), L = E[box][r.im] = E[box][r.im] || [], k = v.join("|"); if (!L.some(function (y) { return y.join("|") === k; })) L.push(v); if (r.alt) E.alt[r.im] = r.alt; });
}
async function gz64(s) { if (typeof CompressionStream !== "function") return ""; var u = new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer()), o = ""; for (var i = 0; i < u.length; i += 32768) o += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(o); }
function other(E, x) {
if (E.alt[x]) return E.alt[x]; var y = ""; [["I", "HI"], ["V", "HV"], ["F", "HF"]].some(function (b) { var i = ixH(E[b[1]], /^imei\s*\(?2\)?$|^second\s*imei$/i), v = i >= 0 && E[b[0]][x] ? String(E[b[0]][x][0][i] || "").trim() : ""; if (IM15.test(v) && v !== x) y = v; return !!y; }); return y;
}
async function logs(E, LX, pL) {
var ctl = (E.job.ctl || {}).l, R = pL ? await pL : null, S2 = {}, Q2 = [], n = 0; if (!R || R.unkIm.length) R = await ask(E, "l", LX, { ctl: ctl }); if (!R.rows.length && !E.HL.length && E.tpl.l) E.HL = E.tpl.l.cols.map(function (c) { return c[0]; }); put(E, "L", "HL", R);
LX.forEach(function (x) { if ((E.L[x] || []).length) return; var y = other(E, x); if (y && E.imeis.indexOf(y) < 0 && !S2[y]) { S2[y] = x; Q2.push(y); } }); if (Q2.length && can(E, "l")) try { var R2 = await ask(E, "l", Q2, { direct: 1, ctl: ctl }); if (R2 && !R2.unkIm.length) { R2.rows.forEach(function (r) { r.im = S2[r.im]; }); put(E, "L", "HL", R2); } } catch (e) { if (e === "stop") throw e; }
var it = ixH(E.HL, /^request\s*time$/i), t = function (v) { return String(it >= 0 ? v[it] : ""); }; Object.keys(E.L).forEach(function (x) { var A = E.L[x].sort(function (p, q) { return t(q) > t(p) ? 1 : t(q) < t(p) ? -1 : 0; }); n += A.length; if (A.length > 80) { (E.Lm = E.Lm || {})[x] = A.length; E.L[x] = A.slice(0, 80); } }); E.nL = n; E.ldone = 1;
var js = JSON.stringify(E.L); E.Lz = ""; if (js.length > 120000) try { E.Lz = await gz64(js); } catch (e) { }
}
async function inCo(E, name, list, par, more) {
name = realCo(E, name); var cur = E.apiCo || (coLabel(E.cos) || {}).name || "", cx = null, R = null, wk = E.walk, none = function () { return { heads: [], rows: [], unkIm: [], soft: 1 }; }, S, F; if (!E.co0) { var c0 = await until(function () { return coLabel(E.cos); }, 12000); if (c0) { E.co0 = c0.name; if (!E.apiCo) cur = c0.name; imsSave(E); } }
if (wk && !par && !can(E, "i") && E.half && !E.job.slow && E.half.o === location.origin && (E.hfBad || 0) < 2) { if (!(await anyIn(E, name, list, cur))) { E.sfc.push(name); if (!coSame(cur, name)) late1(E, name); return; } cur = E.apiCo || (coLabel(E.cos) || {}).name || ""; }
if (can(E, "i")) {
var tp = E.tpl.i, ctl = ctlOf(E, name), here = !par && coSame(cur, name), ng = wk && !here ? negOf(E, cur) : null; F = coFields(E, tp, name);
var quick = async function (c, strict, ng) {
var o = { direct: 1, cx: c, ctl: ctl, strict: strict, neg: ng, mech: E.swOk ? 1 : 0, walk: wk && !strict ? 1 : 0 }, r = await ask(E, "i", list, o), odd1 = function () { return !r ? E.why === "same" : r.nocf || (wk && strange(name, r, cur)); };
var was = ""; if (odd1() && !par && !here) { was = r ? r.nocf ? "known number missing" : "other state" : "same answer"; var ws = E.sw && E.sw.u ? [420, 700] : [420], wt = 0; for (var q = 0; q < ws.length && odd1(); q++) { await sleep(ws[q]); wt += ws[q]; r = await ask(E, "i", list, o); } if (!odd1()) lagged(E, was, wt); }
if (wk && !par && !here && !was && E.sw && E.sw.u && E.sw.free !== 1 && !E.sw.hch.length) {
if (ng ? r || E.why === "empty" : r && r.cf) onTime(E);
else if (r && r.rows.length && !(E.lagOk > 3) && !stateOk(name, r)) { was = imsOf(r); await sleep(420); r = await ask(E, "i", list, o); if (imsOf(r) !== was) lagged(E, "the answer changed"); }
}
if (r && !r.cf && strange(name, r, wk ? cur : "")) { E.log("other state: " + name.slice(0, 24)); return null; }
if (r && r.nocf) { if (par || (!E.pos && !r.rows.length)) return null; E.drop[name] = 1; if (E.own) { delete E.own[name]; delete (E.ownQ || {})[name]; } }
if (r) { if (r.one) (E.raw = E.raw || {})[name] = r.one; if (c.via === "direct" && (r.cf || r.rows.length)) E.pos = 1; return r; } if (E.why !== "empty") return null;
if (wk) { if (strict) return ng && !par && await backTo(E, ng) ? none() : null; if (c.via === "direct") E.sfc.push(name); if (!ng && !here) late1(E, name); return none(); }
if (ctl || strict || !tp.ok) return r; if (E.once) return none(); await sleep(350); r = await ask(E, "i", list, { direct: 1, cx: c }); if (r || E.why !== "empty") return r;
list.forEach(function (x) { if (!E.soft[x] || rankOf(E, x, name) < 1) E.soft[x] = name; }); return none();
};
if (!here && (E.swOk || ctl || (ng && E.sw)) && (E.swBad || 0) < 3 && (F.n || (E.sw && E.sw.u))) {
try { cx = await coDirect(E, name); } catch (e) { if (e === "stop") throw e; E.log(String(e && e.message || e).slice(0, 90)); }
if (cx) R = await quick(cx, !E.swOk, ng); if (R) E.swOk = 1; else if (par && E.why === "same") throw "same"; else if (!par && !(E.swOk && ctl)) E.swBad = (E.swBad || 0) + 1;
}
if (!R && par) throw "later";
if (!R) {
var sc = { since: 0 }; if (!here) { await coSync(E); sc = await coScreen(E, name); name = realCo(E, name); } var live = function () { return !F.bad || !liveHdrs(tp, sc.since).miss.some(function (n) { return COKEY.test(n); }); };
if (F.bad) await until(live, 1500, 40); if (live()) { cx = { h: Object.assign({}, here && E.apiCo ? E.apiH : {}, F.h), b: F.b, q: F.q, since: sc.via === "here" ? 0 : sc.since, via: "screen" }; if (cx.since && !netAll().some(function (r) { return r.at > cx.since && r.done && r.u.indexOf(tp.o + "/") === 0 && Object.keys(r.h || {}).length; }) && !(E.sw && E.sw.hch.length)) cx.since = 0; R = await quick(cx, 0, ng); }
}
}
if (par && R && R.unkIm.length) throw "codes"; if (!R || R.unkIm.length) { R = await onScr(E, name, list, R, cur); name = realCo(E, name); if (E.hq === name) { if (R.rows.length) E.swOk = E.pos = 1; else { E.hq = ""; if ((E.sw || {}).lag > 1500) E.hfBad = 9; lagged(E, "answer of the company before"); } } if (R.one) (E.raw = E.raw || {})[name] = R.one; }
if (wk) (E.lq = E.lq || {})[name] = R.tl ? 0 : Math.min(200, (E.tpl.i || {}).max || 200, list.length + 1); putI(E, name, R, list);
if (more > 0 && !E.swOk && can(E, "i") && !((E.swTry || 0) > 2) && !(wk && negOf(E, E.apiCo || name))) await prove(E, name);
}
function negOf(E, co) { var r = E.raw || {}, k = co && Object.keys(r).filter(function (c) { return coSame(c, co); })[0], c1; if (k) return { im: r[k][0], key: r[k][1], co: k }; c1 = co ? ctlOf(E, co) : ""; return c1 ? { im: c1, key: "", co: co } : null; }
function lagged(E, why, ms) { if (!E.sw || !E.sw.u || E.sw.free === 1 || E.sw.hch.length) return; if (E.lagLo) { E.sw.lag = Math.max(E.lagLo, E.sw.lag || 0); E.lagLo = 0; E.lagFix = 1; E.sw.keep = Date.now(); } else E.sw.lag = Math.min(1600, (E.sw.lag || 0) + (ms > 900 ? 800 : 400)); E.sw.pipe = -1; E.sw.slow = Date.now(); E.rq = 1; E.lagOk = 0; E.log(why + ": vWork needs a moment after a change, waiting " + E.sw.lag + " ms"); }
function onTime(E) {
E.lagOk = (E.lagOk || 0) + 1; if (!(E.sw || {}).lag || E.lagFix || E.lagOk < 4 || Date.now() - (E.sw.keep || 0) < 36e5) return; if (!E.lagLo) E.lagLo = E.sw.lag; E.sw.lag = E.sw.lag > 400 ? Math.floor(E.sw.lag / 2) : 0; E.lagOk = 0; if (!E.sw.lag) { E.sw.pipe = 0; E.lagLo = 0; }
}
function stateOk(name, R) { var k = stKey(name), i = R.heads.findIndex(function (h) { return /^retailer\s*(code|no\.?|number)$/i.test(h); }); var S = k && i >= 0 ? R.rows.map(function (r) { return preKey(r.v[i]); }).filter(Boolean) : []; return S.length > 0 && S.every(function (x) { return x === k; }); }
function late1(E, name) { if (!E.sw || !E.sw.u || E.sw.free === 1 || E.sw.hch.length) return; (E.np = E.np || {})[name] = Math.max(E.sw.lag || 0, E.lagLo || 0); }
function imsOf(r) { return r ? r.rows.map(function (x) { return x.im; }).sort().join() : ""; }
function strange(name, R, prev) {
var k = stKey(name), pk = prev && !coSame(prev, name) ? stKey(prev) : "", sm = 0, i = R.heads.findIndex(function (h) { return /^retailer\s*(code|no\.?|number)$/i.test(h); }), q = 0, ok = 0; if ((!k && !pk) || i < 0) return false; R.rows.forEach(function (r) { var p = preKey(r.v[i]); if (p) { q++; if (p === k) ok++; if (p === pk) sm++; } }); return q > 0 && (k ? !ok : sm === q);
}
async function backTo(E, ng) {
try { var cx = await coDirect(E, ng.co), R, k; if (!cx || !ng.key) return false; E.swTry = (E.swTry || 0) + 1; for (k = 0; k < 2; k++) { R = await ask(E, "i", [ng.im], { direct: 1, cx: cx }); if (R && R.one && R.one[1] === ng.key) { E.swOk = E.pos = 1; if (k) lagged(E, "back"); return !k; } if (!k) await sleep(420); } } catch (e) { if (e === "stop") throw e; E.log("back: " + String(e && e.message || e).slice(0, 80)); } return false;
}
async function anyIn(E, name, list, cur) {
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
if (!E.hx) {
E.hx = {}; var P = {}; L.forEach(function (x) { P[x] = 1; }); if (E.T) E.T.O.forEach(function (t) { if (t.a || t.b) t.x.forEach(function (y) { if (P[y[0]]) E.hx[y[0]] = [t.b, t.a].filter(Boolean); }); }); L.forEach(function (x) { var k = (J.know || {})[x], n = (J.near || {})[x]; var h1 = (J.hint || {})[x]; if (k || n || h1) E.hx[x] = (k ? [k] : []).concat(E.hx[x] || [], h1 || [], n ? [n] : []); });
}
var plan = function (C, O) {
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
if (O.length && !C.length && !E.lastQ && !(E.lagOk > 3) && E.apiCo && (E.np || {})[E.apiCo] != null) { E.lastQ = 1; var lc = E.apiCo; await sleep(600); await inCo(E, lc, O, null, 0); if (open().length < O.length) { lagged(E, "last company"); delete E.np[lc]; } continue; }
if (!O.length || !C.length) break; var Pl = plan(C, O);
if (Pl.length > 2 && !E.piped && can(E, "i") && E.swOk && E.sw && E.sw.u && E.sw.free !== 1 && !E.sw.hch.length && !(E.sw.pipe < 0) && (E.tpl.i.ok || E.pos) && O.length < 780) { E.piped = 1; await pipe(E, Pl, { open: open, tell: function (c, Q) { tell(c, all, Q); }, done: function (c) { done(c); save(); }, ord: ord, bad: bad }); continue; }
if (o.tried) { Pl = Pl.filter(function (p) { if (O.some(function (x) { return !E.tried[p.c + x]; })) return true; done(p.c); return false; }); if (!Pl.length) break; }
if (Pl.length > 1 && rounds < 4 && can(E, "i") && E.swOk && E.sw && (!E.sw.u || E.sw.free === 1) && (E.tpl.i.ok || E.pos)) {
rounds++; var late = 0, same = 0; Pl.forEach(function (p) { ord(p.c); }); await pool(Pl, 6, async function (p) { var Q = open(); if (!Q.length || E.stop) return; tell("", all, Q); try { await inCo(E, p.c, Q, 1, 0); done(p.c); save(); } catch (e) { if (e === "stop") throw e; if (e === "same") same++; late++; } });
if (same > 1) { E.sw.free = -1; E.log("company needs its call"); } if (!late) continue; Pl = plan(names(), open()); if (!Pl.length || !open().length) continue; O = open(); all = dn.length + names().length;
}
var p = Pl[0], c = p.c, prev = E.apiCo || (coLabel(E.cos) || {}).name || "", h0 = (E.handN || 0); if (E.hand && !E.swOk && !o.C && !p.h && h0 > (o.taps == null ? 2 : o.taps)) { E.log("each company needs a tap"); names().forEach(function (n) { bad[n] = "needs a tap"; }); break; }
ord(c); tell(c, all, O);
try { await inCo(E, c, O, null, names().length - 1); done(c); err = 0; if (E.redo && E.redo[c] === 1 && !E.drop[c] && ctlOf(E, c) && ++E.redoN > 3 && E.sw && E.sw.u && !(E.sw.pipe < 0)) { E.sw.pipe = E.sw.pipe > 1 ? -1 : 220; E.sw.slow = Date.now(); E.redoN = -99; } if (o.tried) O.forEach(function (x) { E.tried[c + x] = 1; }); } catch (e) { if (e === "stop") throw e; bad[c] = e && e.noco ? "not in vWork's list" : String(e && e.message || e).slice(0, 90); E.log(c + ": " + bad[c]); if (++err > 3) { E.werr = bad[c]; break; } }
save(); if (E.sw && E.sw.u && E.sw.free == null && E.swOk && names().length > 2 && !coSame(prev, E.apiCo || "")) await freeTry(E, prev);
}
if (!J.nocheck && !E.pos && E.sfc.length && open().length) for (var q = 0, SF = E.sfc.slice(); q < Math.min(3, SF.length) && open().length; q++) {
E.step(o.base + o.span, "Checking the missing ones in " + SF[q] + "…"); var RS = await onScr(E, SF[q], open(), null); if (!RS.rows.length) continue; putI(E, realCo(E, SF[q]), RS, open()); E.log("quick way wrong"); E.swOk = 0; E.swBad = 3; if (E.half) E.hfBad = 9; E.pos = 1; E.dnc = dn = dn.filter(function (d) { return d === SF[q] || !inL(SF, d); }); return await walk(E, L, o);
}
if (Object.keys(bad).length && !E.badTry && open().length && !E.werr) { E.badTry = 1; Object.keys(bad).forEach(function (k) { if (!/not in|needs a tap/.test(bad[k])) delete bad[k]; }); if (names().length) return await walk(E, L, o); }
} finally { E.walk = 0; E.once = 0; save(1); }
if (E.werr && !dn.length) throw E.werr;
}
async function pipe(E, Pl, H) {
var tp = E.tpl.i, fly = [], n = 0, gap = E.sw.pipe > 1 ? E.sw.pipe : 60, i, cap = Math.max(1, Math.min(200, tp.max || 200)), redo = E.redo = E.redo || {}, hold = [];
var one = function (c, O, cx, own, nx, pp) {
var L = O.filter(function (x) { return x !== own; }), tail = own || nx[0], add = (own ? nx : nx.slice(1).concat(pp)).filter(function (x, i, a) { return L.indexOf(x) < 0 && a.indexOf(x) === i; }); if (!own) L = L.filter(function (x) { return x !== tail; }); snAdd([own].concat(nx, pp).filter(Boolean));
return askDirect(tp, L, Object.assign({ once: 1, ech: add }, cx), tail).then(function (A) {
var K = pack(tp, A, [own].concat(nx, pp).filter(Boolean)), ib = ixH(K.heads, /^business\s*status$/i), st = {}, P; K.rows.forEach(function (r) { if (st[r.im] !== 2) st[r.im] = ib >= 0 && goneT(r.v[ib], E.job.lv) ? 1 : 2; });
if (pp.some(function (x) { return st[x] === 2; })) { redo[c] = 1; return; }
if (own ? st[own] !== 2 || !A.tl.every(Boolean) : nx.some(function (x) { return st[x] === 2; })) { var early = nx.slice(own ? 0 : 1).some(function (x) { return st[x] === 2; }); redo[c] = early ? 2 : 1; if (early) E.log("next one too early: " + c.slice(0, 24)); else if (st[own] === 1) { E.drop[c] = 1; if (E.own && E.own[c] === own) { delete E.own[c]; delete E.ownQ[c]; } } return; }
P = pack(tp, A, O, finder([own].concat(nx, pp).filter(Boolean))); if (P.unkIm.length || P.amb.length || (P.odd && O.some(function (x) { return !P.hit[x]; }))) { redo[c] = 1; return; } if (strange(c, P)) { redo[c] = 1; return; } var keep = function () { P.one = oneRaw(tp, A, own ? [own] : O); if (P.one) (E.raw = E.raw || {})[c] = P.one; (E.lq = E.lq || {})[realCo(E, c)] = own ? 0 : Math.min(cap, L.length + add.length + 1); putI(E, c, P, O); H.done(c); };
if (own) { E.pos = 1; tp.ok = 1; E.lagOk = (E.lagOk || 0) + 1; n++; keep(); } else hold.push([c, keep]);
}, function (e) { redo[c] = 1; if (!/^more$/.test(String(e))) E.log(c.slice(0, 20) + ": " + String(e && e.message || e).slice(0, 60)); });
};
for (i = 0; i < Pl.length; i++) {
if (E.stop) throw "stop"; var c = Pl[i].c, O = H.open(), own = ctlOf(E, c), pv = i ? ctlOf(E, Pl[i - 1].c) : "", pp = own ? [] : [2, 3, 4].map(function (k) { return Pl[i - k] ? ctlOf(E, Pl[i - k].c) : ""; }).filter(function (x) { return x && x !== pv; }), nx = [1, 2].map(function (k) { return Pl[i + k] ? ctlOf(E, Pl[i + k].c) : ""; }).filter(function (x) { return x && x !== own; }), k = Math.ceil((O.length + 2) / cap), F, cx = null, cur; if (!O.length) break; H.ord(c); H.tell(c, O);
if (Object.keys(redo).filter(function (q) { return redo[q] > 1; }).length > 1) { E.sw.pipe = gap < 200 ? 220 : -1; E.sw.slow = Date.now(); E.log("one company at a time"); break; } if (Object.keys(redo).length > 2 + n) { E.log("unproven, one company at a time"); break; }
if (!own) nx = pv && nx.length ? [pv].concat(nx) : [];
if ((!own && !nx.length) || k > 4) { await Promise.all(fly); fly = []; O = H.open(); if (!O.length) break; try { await inCo(E, c, O, null, 1); H.done(c); } catch (e) { if (e === "stop") throw e; H.bad[c] = e && e.noco ? "not in vWork's list" : String(e && e.message || e).slice(0, 90); } if (!E.swOk || !can(E, "i")) break; continue; }
while (GATE.n + k > 5) await sleep(20); cur = E.apiCo || (coLabel(E.cos) || {}).name || "";
if (coSame(cur, c)) { F = coFields(E, tp, c); if (!F.bad) cx = { h: Object.assign({}, E.apiCo ? E.apiH || {} : {}, F.h), b: F.b, q: F.q, since: 0 }; } else try { cx = await coDirect(E, c, 1); } catch (e) { if (e === "stop") throw e; E.log(String(e && e.message || e).slice(0, 90)); }
if (!cx) { redo[c] = 1; continue; } O = H.open(); if (!O.length) break; fly.push(one(c, O, cx, own, nx, pp)); if (Pl[i + 1]) await sleep(gap);
}
await Promise.all(fly); var late = Object.keys(redo).length > 0; if (!late) hold.forEach(function (h) { h[1](); });
}
async function freeTry(E, was) {
var r = negOf(E, was), F, A, k; if (!r) return; F = coFields(E, E.tpl.i, r.co); k = E.sw.hch.length ? (E.cxs || {})[r.co] : {}; if (F.bad || !(F.n || E.sw.hch.length)) { E.sw.free = -1; return; } if (!k) return;
try { A = await askDirect(E.tpl.i, [r.im], { h: Object.assign({}, k, F.h), b: F.b, q: F.q, since: 0 }); E.sw.free = A.some(function (o) { return JSON.stringify(o) === r.key; }) ? 1 : -1; } catch (e) { if (e === "stop") throw e; E.sw.free = -1; } E.log("several at once: " + (E.sw.free === 1 ? "yes" : "no"));
}
function rankOf(E, x, name) { if (E.walk && E.ord && E.ord[name] != null) return 50 + E.ord[name]; var i = (E.cand[x] || []).findIndex(function (c) { return coSame(c, name) || coSame(realCo(E, c), name); }); return i < 0 ? 50 : i; }
function putI(E, name, R, list) {
if (!R || !R.rows.length) return; var by = {}, many = !E.walk && [].concat(E.job.co || []).filter(Boolean).length > 1, ib = R.heads.findIndex(function (h) { return /^business\s*status$/i.test(h); }), lv = E.job.lv, st = function (r) { return ib >= 0 ? r.v[ib] : ""; }; R.rows.forEach(function (r) { (by[r.im] = by[r.im] || []).push(r); });
list.forEach(function (x) {
var rs = by[x]; if (!rs) return; var g = rs.every(function (r) { return goneT(st(r), lv); }), k; if (!g && rs.length > 1) rs = rs.slice().sort(function (p, q) { return (goneT(st(p), lv) ? 1 : 0) - (goneT(st(q), lv) ? 1 : 0); });
var ql = (g ? 0 : 4) + (isSN(x) ? 0 : 2) + (E.G[x] ? 0 : 1); if (!rs[0].alt && ql > ((E.ownQ = E.ownQ || {})[name] == null ? -1 : E.ownQ[name])) { (E.own = E.own || {})[name] = x; E.ownQ[name] = ql; }
if (g) { var GL = E.G[x] = (E.G[x] || []).filter(function (y) { return y[0] !== name; }); GL.push([name, st(rs[0]), ordV(E, "HI", R.heads, rs[0].v)]); }
k = rankOf(E, x, name) + (many && ib >= 0 && !/in\s*stock/i.test(st(rs[0])) ? 100 : 0) + (g ? 1000 : 0); if (E.I[x] && k >= (E.rk[x] == null ? 0 : E.rk[x])) return; delete E.I[x]; delete E.alt[x]; put(E, "I", "HI", { heads: R.heads, rows: rs }); E.rk[x] = k; E.co[x] = name; if (g) E.gn[x] = 1; else delete E.gn[x]; delete E.soft[x];
});
}
async function onScr(E, name, list, R, prev) {
await coSync(E); var lab0 = (coLabel(E.cos) || {}).name || ""; await coScreen(E, name); var same0 = coSame(lab0, name), c = ctlOf(E, name), ng = !R && E.walk && lab0 && !same0 ? negOf(E, lab0) : null, L2 = R ? R.unkIm.slice(0, 20) : list.slice(), S, k, why, first = "", w = 0;
if (ng && L2.indexOf(ng.im) < 0) L2.unshift(ng.im); else ng = null; if (!R && c) L2 = [c].concat(L2.filter(function (x) { return x !== c; }));
var odd = function () { if (R) return S.rows.length ? "" : "nothing"; if (ng && ng.key && (S.A || []).some(function (o) { return JSON.stringify(o) === ng.key; })) return "same answer"; if (same0 || !E.walk) return ""; if (S.rows.length && strange(name, S, prev || lab0)) return "other state"; return c && !S.rows.some(function (r) { return r.im === c; }) ? "known number missing" : ""; };
for (k = 0; k < 4; k++) { S = await ask(E, "i", L2, { screen: 1 }); why = odd(); if (!why) break; first = first || why; if (k > 2 || (why !== "same answer" && k > 1) || (why === "known number missing" && k)) break; await sleep([700, 1200, 2000][k]); w = 1; }
if (first && !why && w) lagged(E, "screen: " + first); else if (why) E.log("screen " + why + ": " + name.slice(0, 24)); if (why === "same answer") throw "vWork still answers for " + lab0;
if (R) return again(E.tpl.i, R, list);
if (c && list.indexOf(c) < 0 && !S.rows.some(function (r) { return r.im === c; })) { E.drop[name] = 1; if (E.job.ctl && E.job.ctl.i) delete E.job.ctl.i[name]; if (E.own) { delete E.own[name]; delete (E.ownQ || {})[name]; } }
S.rows = S.rows.filter(function (r) { return list.indexOf(r.im) >= 0; }); if (E.walk && !same0 && !S.rows.length && !c && !ng) late1(E, name); return S;
}
async function prove(E, now) {
var A = Object.keys(E.own || {}).filter(function (n) { return !coSame(n, now); }).sort(function (x, y) { return (coSame(x, E.tpl.i.con) ? 1 : 0) - (coSame(y, E.tpl.i.con) ? 1 : 0); })[0]; if (!A) return;
try { var cx = await coDirect(E, A); if (!cx) return; E.swTry = (E.swTry || 0) + 1; var R = await ask(E, "i", [E.own[A]], { direct: 1, cx: cx, strict: 0 }); if (!(R && R.rows.length)) { await sleep(420); R = await ask(E, "i", [E.own[A]], { direct: 1, cx: cx, strict: 0 }); if (R && R.rows.length) lagged(E, "prove"); } if (R && R.rows.length && (!(E.raw || {})[A] || E.raw[A][0] !== E.own[A] || (R.one && R.one[1] === E.raw[A][1])) && !coSame((coLabel(E.cos) || {}).name, A)) { E.swOk = 1; } else E.swBad = (E.swBad || 0) + 1; } catch (e) { if (e === "stop") throw e; E.log("prove: " + String(e && e.message || e).slice(0, 80)); }
}
function tokMap(E, old, nw) {
var M = W.__biTok = W.__biTok || {}; E.tkN = E.tkN || {}; if (!E.apiCo0) E.tkP = {}; Object.keys(nw).forEach(function (k) { var l = k.toLowerCase(), n = Object.keys(old).filter(function (x) { return x.toLowerCase() === l; })[0], a = n ? String(old[n]) : "", b = String(nw[k]); if (b.length < 12) return; Object.keys(E.tkN).forEach(function (o) { if (E.tkN[o] === l) M[o] = b; }); if (a.length > 11 && a !== b) { M[a] = b; E.tkN[a] = l; if (!E.tkP[k]) E.tkP[k] = a; } delete M[b]; }); E.apiCo0 = 1;
}
async function deadTok(E) {
if (E.tk1 != null) return !!E.tk1; var tp = E.tpl.i; if (!tp || !E.tkP || !Object.keys(E.tkP).length) return false; try { await askDirect(tp, [E.imeis[0]], { h: clone(E.tkP), b: [], q: [], once: 1 }); E.tk1 = 0; } catch (e) { E.tk1 = e === "login" ? 1 : 0; } return !!E.tk1;
}
function putTok(E) {
var n = 0, M = W.__biTok || {}, L = Object.keys(E.tkN || {}).filter(function (a) { return M[a] && a.length > 11; }); L.forEach(function (a) { var b = M[a];
[W.localStorage, W.sessionStorage].forEach(function (X) { try { for (var i = X.length - 1; i >= 0; i--) { var q = X.key(i), v = X.getItem(q); if (q !== "__biims" && v && v.indexOf(a) >= 0) { X.setItem(q, v.split(a).join(b)); n++; } } } catch (e) { } });
try { D0.cookie.split(/;\s*/).forEach(function (c) { var i = c.indexOf("="), v = dec(c.slice(i + 1)); if (i > 0 && v.indexOf(a) >= 0) { D0.cookie = c.slice(0, i) + "=" + encodeURIComponent(v.split(a).join(b)) + ";path=/"; n++; } }); } catch (e) { } }); return n;
}
async function coSync(E) {
if (!E.apiCo) return; var lab = (coLabel(E.cos) || {}).name; if (lab && !coSame(lab, E.apiCo)) { try { await coDirect(E, lab); } catch (e) { } } if (await deadTok(E)) putTok(E); E.apiCo = ""; E.apiCo0 = 0;
}
async function coBack(E) {
if (!E.co0) return; try {
var lab = (coLabel(E.cos) || {}).name || "", now = E.apiCo || lab; if (coSame(now, E.co0) && (!lab || coSame(lab, E.co0))) return;
if (E.sw && E.sw.u && E.swOk && !E.sw.hch.length && (E.job.app || coSame(lab, E.co0))) { E.step(96, "Putting " + E.co0 + " back…"); await coDirect(E, E.co0); E.apiCo = ""; return; }
await coSync(E); if (lab && !coSame(lab, E.co0)) { E.step(96, "Putting " + E.co0 + " back…"); await coScreen(E, E.co0, 1); await sleep(250); }
} catch (e) { E.log("back: " + (e && e.message || e)); }
var l2 = (coLabel(E.cos) || {}).name; if (l2 && !coSame(l2, E.co0)) E.stay = l2;
}
function compColsL(el, heads) {
var want = {}; heads.forEach(function (h) { if (h) want[nc(h)] = 1; }); var good = function (L) { var P = colPairs(L), n = P.filter(function (p) { return want[nc(p[0])]; }).length; return n >= Math.max(3, Object.keys(want).length * 0.5) ? P : null; };
var tryO = function (o) { if (!o || typeof o !== "object") return null; var r = null; ["columns", "tableColumns", "columnList", "tableColumn", "fullColumn", "innerColumns", "showColumns", "cols"].some(function (k) { var v; try { v = o[k]; if (v && !Array.isArray(v) && Array.isArray(v.value)) v = v.value; } catch (e) { } if (Array.isArray(v) && v.length > 2) r = good(v); return !!r; }); if (!r) { try { if (typeof o.getTableColumn === "function") { var g = o.getTableColumn(); r = good(g.fullColumn || g.collectColumn); } } catch (e) { } } if (!r) { try { if (o.store && o.store.states) { var sc = o.store.states.columns; r = good(sc && sc.value || sc || []); } } catch (e) { } } return r; };
var e, k, r;
for (e = el, k = 0; e && k < 10; e = e.parentElement, k++) {
try { var vm = e.__vue__, d = 0; while (vm && d++ < 7) { r = tryO(vm) || tryO(vm.$props) || tryO(vm._data); if (r) return r; vm = vm.$parent; } } catch (x) { }
try { var fk = Object.keys(e).filter(function (q) { return /^__react(Fiber|InternalInstance)\$/.test(q); })[0], fb = fk && e[fk], d2 = 0; while (fb && d2++ < 45) { r = tryO(fb.memoizedProps); if (r) return r; fb = fb.return; } } catch (x) { }
try { var ci = e.__vueParentComponent, d3 = 0; while (ci && d3++ < 9) { r = tryO(ci.props) || tryO(ci.setupState) || tryO(ci.ctx) || tryO(ci.exposed); if (r) return r; ci = ci.parent; } } catch (x) { }
}
try {
var roots = []; for (e = el; e; e = e.parentElement) if (e._vnode || e.__vue_app__) roots.push(e._vnode || (e.__vue_app__._instance && e.__vue_app__._instance.subTree)); var st = roots.filter(Boolean), seen = 0;
while (st.length && seen++ < 30000) { var vn = st.pop(); if (!vn || typeof vn !== "object") continue; var c = vn.component; if (c) { r = tryO(c.props) || tryO(c.setupState) || tryO(c.exposed) || tryO(c.ctx); if (r) return r; if (c.subTree) st.push(c.subTree); } if (Array.isArray(vn.children)) for (var i = 0; i < vn.children.length; i++) if (vn.children[i] && typeof vn.children[i] === "object") st.push(vn.children[i]); if (vn.suspense && vn.suspense.activeBranch) st.push(vn.suspense.activeBranch); }
} catch (x) { }
return null;
}
var FD = [
{ k: "category", lab: "Category", re: /^category$/i, t: "list", one: 1, w: "category type class" },
{ k: "remark", lab: "Remark", re: /^remarks?$/i, t: "text", w: "remark memo note" },
{ k: "material", lab: "Material code", re: /^material\s*code$/i, t: "text", w: "material mat code" },
{ k: "status", lab: "Business status", re: /^business\s*status$/i, t: "list", w: "business status biz state" },
{ k: "product", lab: "Select product", re: /^select\s*product$/i, t: "tree", w: "product sku goods model" },
{ k: "warehouse", lab: "The corresponding warehouse", re: /^the\s*corresponding\s*warehouse$/i, t: "far", co: 1, w: "warehouse wh house stock store" },
{ k: "sale", lab: "First sales time", re: /^first\s*sales?\s*time$/i, t: "date", w: "first sale sales sell sold" },
{ k: "bg", lab: "Background status", re: /^background\s*status$/i, t: "list", w: "background status activate activation active back" },
{ k: "act", lab: "Background activation time", re: /^background\s*activation\s*time$/i, t: "date", w: "background activation activate active" },
{ k: "brand", lab: "Brand", re: /^brand$/i, t: "list", w: "brand" },
{ k: "area", lab: "Sales area", re: /^sales\s*area$/i, t: "tree", co: 1, w: "sales sale area region org" },
{ k: "atype", lab: "Sales area type", re: /^sales\s*area\s*type$/i, t: "list", w: "area type level" },
{ k: "area2", lab: "Level II area", re: /^level\s*(ii|2)\s*area$/i, t: "far", co: 1, w: "level2 second two ii area dealer" },
{ k: "agent", lab: "Agent", re: /^agent$/i, t: "tree", co: 1, w: "agent dealer level1" },
{ k: "retailer", lab: "retailer name", re: /^retailer\s*name$/i, t: "far", co: 1, w: "retailer customer dealer client" },
{ k: "store", lab: "Store name", re: /^store\s*name$/i, t: "far", co: 1, w: "store shop" }
], FK = {}; FD.forEach(function (f) { FK[f.k] = f; });
var FD_INV = FD, IR_I0 = IR.i, RPX = null, RPN = "";
var RPS = {
per: { lab: "Personnel information", ir: { lab: "Personnel information", app: /^personnel\s*manag(e|ement)?\.*…?$/i, sec: /^personnel$/i, menu: /^personnel\s*info(rmation)?\.*…?$/i }, find: "Personnel management",
key: /^employee\s*id$/i, also: /^(name|first[\s-]*level\s*organi[sz]ation|department|working\s*status)$/i, kf: /^(emp(loyee)?_?(id|no|code|num(ber)?)|staff_?(id|no|code)|job_?(no|num(ber)?)|person(nel)?_?(no|code)|code)$/i,
FD: [
{ k: "emp", lab: "Employee ID", re: /^employee\s*id$/i, t: "text", many: 1, w: "employee emp id code staff job no number" },
{ k: "name", lab: "Name", re: /^name$/i, t: "text", many: 1, w: "name employee staff person" },
{ k: "org1", lab: "First-level organisation", re: /^first[\s-]*level\s*organi[sz]ation$/i, t: "tree", w: "first level organization organisation company org top" },
{ k: "org", lab: "Organization", re: /^organi[sz]ation$/i, t: "tree", w: "organization organisation org dept unit" },
{ k: "dept", lab: "Department", re: /^department$/i, t: "tree", w: "department dept division unit" },
{ k: "subpost", lab: "Sub-post", re: /^sub[\s-]*post$/i, t: "text", many: 1, w: "sub post position job" },
{ k: "store", lab: "Store", re: /^store$/i, t: "text", w: "store shop" },
{ k: "work", lab: "Working status", re: /^working\s*status$/i, t: "list", w: "working work status state duty job" },
{ k: "mobile", lab: "Mobile phone number", re: /^mobile\s*phone\s*number$/i, t: "text", w: "mobile phone tel number" },
{ k: "act", lab: "Activation status", re: /^activation\s*status$/i, t: "list", w: "activation activate active status" },
{ k: "mark", lab: "System function marker", re: /^system\s*function\s*marker$/i, t: "list", w: "system function marker role flag type" },
{ k: "resign", lab: "Resignation date", re: /^resignation\s*date$/i, t: "date", w: "resignation resign leave quit date" },
{ k: "post", lab: "Standard post title", re: /^standard\s*post\s*title$/i, t: "list", w: "standard post title position job" },
{ k: "agentno", lab: "Agent job No.", re: /^agent\s*job\s*no\.?$/i, t: "text", w: "agent job no number code" },
{ k: "svc", lab: "Service agent", re: /^service\s*agent$/i, t: "tree", w: "service agent dealer" },
{ k: "hier", lab: "Post hierarchy", re: /^post\s*hierarchy$/i, t: "list", w: "post hierarchy level grade" },
{ k: "region", lab: "Region", re: /^region$/i, t: "list", w: "region zone area" },
{ k: "type", lab: "Type", re: /^type$/i, t: "list", w: "type channel kind" },
{ k: "edu", lab: "Highest education", re: /^highest\s*education$/i, t: "list", w: "highest education degree qualification" },
{ k: "board", lab: "First date on board", re: /^(first\s*)?date\s*on\s*board$/i, t: "date", w: "date on board join entry hire onboard" },
{ k: "board2", lab: "Latest date on board", re: /^latest\s*date\s*on\s*board$/i, t: "date", w: "latest date on board join entry rejoin" },
{ k: "gender", lab: "Gender", re: /^gender$/i, t: "list", w: "gender sex" },
{ k: "marital", lab: "Marital status", re: /^marital\s*status$/i, t: "list", w: "marital married status" },
{ k: "etype", lab: "Employee type", re: /^employee\s*type$/i, t: "list", w: "employee type kind category" },
{ k: "star", lab: "Star level", re: /^star\s*level$/i, t: "list", w: "star level grade rank" },
{ k: "ext", lab: "External personnel or not?", re: /^external\s*personnel/i, t: "list", w: "external personnel outsource outside" },
{ k: "conf", lab: "Confirmation date", re: /^confirmation\s*date$/i, t: "date", w: "confirmation confirm regular date" },
{ k: "salary", lab: "Salary type", re: /^salary\s*type$/i, t: "list", w: "salary type pay wage" },
{ k: "rank", lab: "Rank", re: /^rank$/i, t: "list", w: "rank grade level" },
{ k: "rtype", lab: "Resignation type", re: /^resignation\s*type$/i, t: "list", w: "resignation type reason leave quit" },
{ k: "emptype", lab: "Employment type", re: /^employment\s*type$/i, t: "list", w: "employment type permanent contract" },
{ k: "jobq", lab: "Job qualification", re: /^job\s*qualification$/i, t: "list", w: "job qualification qualified" },
{ k: "wstart", lab: "Work start date", re: /^work\s*start\s*date$/i, t: "date", w: "work start date begin" },
{ k: "gdate", lab: "Graduation date", re: /^graduation\s*date$/i, t: "date", w: "graduation date degree" },
{ k: "cert", lab: "Certificate number", re: /^certificate\s*n(umber|o\.?)$/i, t: "text", w: "certificate number id card" },
{ k: "school", lab: "Graduated from", re: /^graduated\s*from$/i, t: "text", w: "graduated from school college university" },
{ k: "major", lab: "Major", re: /^major$/i, t: "text", w: "major subject" },
{ k: "boss", lab: "Report superior", re: /^report\s*superior$/i, t: "text", w: "report superior manager boss" },
{ k: "mentor", lab: "Mentor name", re: /^mentor\s*name$/i, t: "text", w: "mentor name" },
{ k: "rarea", lab: "Responsible for sales area", re: /^responsible\s*for\s*sales\s*area$/i, t: "text", w: "responsible sales area region" },
{ k: "retailer", lab: "Retailer", re: /^retailer$/i, t: "text", w: "retailer dealer" },
{ k: "wloc", lab: "Work Location", re: /^work\s*location$/i, t: "list", w: "work location place city" },
{ k: "conc", lab: "Concurrent post name", re: /^concurrent\s*post\s*name$/i, t: "text", w: "concurrent post name" }
], kd: ["work", "act", "org1", "mark", "board"], dims: ["work", "act", "org1", "mark", "post", "board", "resign", "region", "type", "gender", "etype", "hier", "org", "dept"] },
usr: { lab: "User (System settings)", ir: { lab: "User list in System settings", menu: /^users?$/i, grp: /^system\s*per(mission)?s?\.*…?$/i, gear: 1 }, find: "",
key: /^employee\s*job\s*no\.?$/i, also: /^(employee|agent|first[\s-]*level\s*organi[sz]ation|user\s*type|status)$/i, kf: /^(user_?id|uid|account(_?id)?|login(_?name)?|user_?name|user_?code|job_?(no|num(ber)?)|emp(loyee)?_?(no|code|id))$/i,
FD: [
{ k: "jobno", lab: "Employee job No.", re: /^employee\s*job\s*no\.?$/i, t: "text", many: 1, w: "employee job no number code id" },
{ k: "emp", lab: "Employee", re: /^employee$/i, t: "text", w: "employee name user person" },
{ k: "agent", lab: "Agent", re: /^agent$/i, t: "tree", w: "agent dealer level1" },
{ k: "org1", lab: "First-level organisation", re: /^first[\s-]*level\s*organi[sz]ation$/i, t: "tree", w: "first level organization organisation company org" },
{ k: "dept", lab: "Department", re: /^department$/i, t: "tree", w: "department dept division" },
{ k: "utype", lab: "User type", re: /^user\s*type$/i, t: "list", w: "user type kind category level" },
{ k: "role", lab: "Role", re: /^roles?$/i, t: "text", w: "role roles permission" },
{ k: "area", lab: "Sales area", re: /^sales\s*area$/i, t: "text", w: "sales area region" },
{ k: "retailer", lab: "Retailer", re: /^retailer$/i, t: "text", w: "retailer dealer customer" },
{ k: "store", lab: "Store", re: /^store$/i, t: "text", w: "store shop" },
{ k: "phone", lab: "Phone number", re: /^phone\s*number$/i, t: "text", w: "phone mobile tel number" },
{ k: "status", lab: "Status", re: /^status$/i, t: "list", w: "status state enable disable enabled" },
{ k: "remark", lab: "Remark", re: /^remarks?$/i, t: "text", w: "remark note memo" },
{ k: "upby", lab: "Updated by", re: /^updated\s*by$/i, t: "text", w: "updated by modifier operator update" },
{ k: "upon", lab: "Updated on", re: /^updated\s*on$/i, t: "date", w: "updated on update modify time date" },
{ k: "spost", lab: "Standard post", re: /^standard\s*post$/i, t: "list", w: "standard post title position job" }
], kd: ["status", "utype", "org1", "upon"], dims: ["status", "utype", "org1", "upon", "spost", "agent", "dept"] }
};
function wideView() { if (!RPX) return; try { var d = document, m = d.querySelector('meta[name="viewport"]'), want = "width=1440"; if (!d.head) return; if (!m) { m = d.createElement("meta"); m.setAttribute("name", "viewport"); d.head.appendChild(m); } if (m.getAttribute("content") !== want) m.setAttribute("content", want); } catch (e) { } }
function dsc(e) { try { var r = e.getBoundingClientRect(); return e.tagName.toLowerCase() + "." + String(e.className && e.className.baseVal != null ? e.className.baseVal : e.className || "").replace(/\s+/g, ".").slice(0, 70) + " @" + Math.round(r.left) + "," + Math.round(r.top) + " " + Math.round(r.width) + "x" + Math.round(r.height) + " “" + txt(e).slice(0, 30) + "”"; } catch (x) { return "?"; } }
function urlKey() { return "__biurl:" + RPN; }
async function gearHunt(E) {
var g = gearBtn(); if (g) return g; var C = [].filter.call(qa("svg,i,img,span,button,a,div,li"), function (e) { if (!vis(e) || txt(e).length) return false; var r = e.getBoundingClientRect(); return r.top >= 0 && r.top < 110 && r.width >= 10 && r.width <= 56 && r.height >= 10 && r.height <= 56 && r.left > innerWidth * 0.3; });
C = C.filter(function (e) { return !C.some(function (o) { return o !== e && o.contains(e); }); }).slice(0, 20); E.log("top icons: " + C.length);
var B0 = leaf(/^system\s*settings?$/i, 30); for (var i = 0; i < C.length; i++) { var c = C[i]; pressIt(c, "over"); try { c.dispatchEvent(new MouseEvent("mouseenter", { bubbles: false })); } catch (e) { } var hit = await until(function () { return leaf(/^system\s*settings?$/i, 30).filter(function (x) { return !c.contains(x) && B0.indexOf(x) < 0; })[0]; }, 450, 40); try { c.dispatchEvent(new MouseEvent("mouseleave", { bubbles: false })); c.dispatchEvent(new MouseEvent("mouseout", { bubbles: true })); } catch (e) { } if (hit) { E.log("gear: " + dsc(c)); return c; } }
return null;
}
function useRep(rep) { if (RPN === (rep || "") && (rep || RPX === null)) return; RPN = rep || ""; RPX = RPS[rep] || null; FD = RPX ? RPX.FD : FD_INV; FK = {}; FD.forEach(function (f) { FK[f.k] = f; }); IR.i = RPX ? RPX.ir : IR_I0; if (RPX) W.__biRep = "l"; else if (W.__biRep === "l") W.__biRep = ""; }
function hd(re) { var c = re.test.bind(re), H = headCells(); return H.filter(function (e) { return c(txt(e).replace(/\s*[▲▼↑↓⇅]\s*$/, "")); })[0] || H.filter(function (e) { return [].some.call(e.querySelectorAll("span,div,label,p,b"), function (x) { return !x.children.length && c(txt(x)); }); })[0] || null; }
function tabEl() { if (!RPX) return tableEl(); var t = [].filter.call(qa(".arco-table,.vxe-table,.el-table,.ant-table"), function (x) { return vis(x) && hd(RPX.key) && x.contains(hd(RPX.key)); })[0]; if (t) return t; var th = hd(RPX.key); return th ? (th.closest(".arco-table,.vxe-table,.el-table,.ant-table") || th.closest("table")) : null; }
function onR() { if (!RPX) return onRep("i"); var k = hd(RPX.key), o = hd(RPX.also); return !!(k && o && o !== k); }
function repB() { if (!RPX) return repBox("i"); return [].filter.call(qa("input"), function (i) { var p = i.placeholder || i.getAttribute("aria-label") || ""; return vis(i) && /employee|job\s*number|phone\s*numb|name\s*\//i.test(p) && !i.closest("table,.vxe-table,.ant-table,.el-table,.arco-table"); })[0] || null; }
function gearBtn() { var c = [].filter.call(qa("[title],[aria-label],[class*=setting],i,svg,span,button"), function (e) { if (!vis(e)) return false; var r = e.getBoundingClientRect(); if (r.top > 90 || r.width > 60 || r.height > 60) return false; var s = (e.getAttribute("title") || "") + " " + (e.getAttribute("aria-label") || "") + " " + String(e.className && e.className.baseVal != null ? e.className.baseVal : e.className || ""); return /system\s*settings?|setting|gear|cog|shezhi|xitong|config/i.test(s); }); return c.length ? c[0].closest("button,a,[role=button],li,span,div") || c[0] : null; }
async function openR(E) {
if (!RPX) return openRep(E, "i"); var R = RPX.ir, t0 = Date.now(), N = {}, thr = function (k, ms) { if (N[k] && Date.now() - N[k] < ms) return false; N[k] = Date.now(); return true; }, inMenu = function (e) { return e.closest(NAVX) || e.getBoundingClientRect().left < 260; };
for (;;) {
if (E.stop) throw "stop"; if (E.login) t0 = Date.now(); wideView(); if (Date.now() - t0 > 60000) { E.log("not found: " + R.lab + " · top: " + leaf(/./, 30).filter(function (e) { return e.getBoundingClientRect().top < 110; }).slice(0, 14).map(function (e) { return txt(e); }).join(" | ")); throw "Couldn't open " + R.lab + " in vWork (does this login have it?)"; } imsHooks(); if (onR()) { try { localStorage.setItem(urlKey(), location.href); } catch (e) { } return "here"; }
var mn = leaf(R.menu, 40).filter(clr).filter(inMenu)[0]; if (mn) { if (thr("mn", 3500)) { E.say("Opening " + R.lab + "…"); clickEv(mn.closest("a,li,[role=menuitem],[class*=menu-item],[class*=item]") || mn); } await sleep(80); continue; }
if (R.grp) { var g = leaf(R.grp, 40).filter(clr).filter(inMenu)[0]; if (g) { if (thr("g", 3000)) clickEv(g.closest("[class*=submenu-title],[class*=sub-menu-title],[role=menuitem],li,a") || g); await sleep(80); continue; } }
if (R.gear) { var gb = gearBtn() || (Date.now() - t0 > 2500 && thr("hunt", 9000) ? await gearHunt(E) : null); if (gb && thr("gear", 4500)) { E.say("Opening System settings…"); clickEv(gb.closest("button,a,[role=button],li,span,div") || gb); await sleep(150); continue; } }
var U0 = null; try { U0 = localStorage.getItem(urlKey()); } catch (e) { }
if (U0 && Date.now() - t0 > 12000 && location.href !== U0 && thr("url", 20000)) { E.say("Opening " + R.lab + " by its address…"); E.log("by address"); try { history.pushState(null, "", U0); W.dispatchEvent(new PopStateEvent("popstate", { state: null })); } catch (e) { } if (!(await until(function () { return onR(); }, 4000, 60))) { invSave(E); location.assign(U0); } continue; }
if (R.app) { var tl = tileOf(R); if (tl) { if (!busy2() && thr("tl", 4500)) { E.say("Opening " + R.lab + "…"); clickEv(tl); } await sleep(80); continue; } }
var wb = leaf(/^workbench$/i, 20)[0], hm = leaf(/^homepage$/i, 20)[0];
if (!wb && hm) { if (thr("hm", 3500)) clickEv(hm); await sleep(80); continue; }
if ((wb || hm) && R.app) { if (Date.now() - t0 > 1500 && R.sec) { var ct = leaf(R.sec, 20).filter(clr)[0]; if (ct && thr("ct", 5000)) clickEv(ct); } if (Date.now() - t0 > 4000 && RPX.find) { var sr = [].filter.call(qa("input"), function (i) { return vis(i) && /search for an app/i.test(i.placeholder || ""); })[0]; if (sr && thr("sr", 9000)) setInput(sr, RPX.find); } }
await sleep(100);
}
}
async function seekCol(re) {
if (!RPX || hd(re)) return !!hd(re); var t = tabEl(); if (!t) return false; var B = [].filter.call([t].concat([].slice.call(t.querySelectorAll("*"))), function (x) { return x.scrollWidth > x.clientWidth + 30 && x.clientWidth > 120; }), b, k, x0;
for (k = 0; k < B.length && k < 4; k++) { b = B[k]; x0 = b.scrollLeft; b.scrollLeft = 0; try { b.dispatchEvent(new Event("scroll", { bubbles: true })); } catch (e) { } await sleep(60); for (var s = 0; s < 80; s++) { if (hd(re)) return true; var y = b.scrollLeft; b.scrollLeft += Math.max(160, b.clientWidth * 0.7); try { b.dispatchEvent(new Event("scroll", { bubbles: true })); } catch (e) { } await sleep(90); if (b.scrollLeft === y) break; } b.scrollLeft = x0; } return !!hd(re);
}
function trigQ(again) { var sb = repB(), r; if (sb && !again) { try { sb.focus(); } catch (e) { } enter(sb); return true; } r = [].filter.call(qa("[class*=refresh],[class*=reload],[title*=efresh],[aria-label*=efresh]"), function (e) { return vis(e) && !e.closest("table"); })[0]; if (r) { clickEv(r.closest("button,[role=button],span,i") || r); return true; } if (sb) { try { sb.focus(); } catch (e) { } enter(sb); return true; } return false; }
function learnColsX(tb, D, R, old) {
var P = tb ? compCols(tb, D.heads) : null, by = {}, nth = {}, arr = R.arr, prs = []; (P || []).forEach(function (p) { var t = nc(p[0]); (by[t] = by[t] || []).push(p[1]); if (p[2]) by[nc(p[2]) + "|" + t] = [p[1]]; });
D.rows.forEach(function (r, i) { var o = arr[i], ii = D.heads.findIndex(function (h) { return RPX.key.test(h); }); if (ii < 0 && !SNN) return; var sh = ii < 0 ? "" : String(r[ii] || "").trim(); if (!sh || !o || String(o[R.im]).trim() !== sh) o = (sh && arr.filter(function (x) { return String(x[R.im]).trim() === sh || (x[R.im2] && String(x[R.im2]).trim() === sh); })[0]) || (SNN ? arr.filter(function (x) { var c = String(x[R.im] == null ? "" : x[R.im]).trim(); return isNo(c) && r.some(function (z) { return String(z).trim() === c; }); })[0] : null); if (o) prs.push([r, o]); });
var ks = {}; arr.slice(0, 30).forEach(function (o) { Object.keys(o).forEach(function (k) { if (prim(o[k])) ks[k] = 1; else if (o[k] && !Array.isArray(o[k])) Object.keys(o[k]).forEach(function (q) { if (prim(o[k][q])) ks[k + "." + q] = 1; }); }); }); ks = Object.keys(ks);
var val = function (o, k) { return k in o ? o[k] : at(o, String(k).split(".")); }, used = {}, out = [], fits = function (raw, sh) { if (sh === "" || sh === "-" || sh === "--") return raw == null || raw === "" ? 1 : 0; if (sameT(raw, sh)) return 2; var F = ["d/", "d-", "t", "s", "m/", "m-", "f/", "f-"]; for (var i = 0; i < F.length; i++) { var x = dshow(raw, F[i]); if (x && x === sh) return F[i]; } return 0; };
D.heads.forEach(function (h, ci) {
if (!h || /^(#|no\.?|seq|operation|action)$/i.test(h)) return; var tk = nc(h), g = (D.groups || [])[ci] || "", n0 = nth[tk] = (nth[tk] || 0) + 1, k = (by[nc(g) + "|" + tk] || [])[0] || (by[tk] || [])[Math.min(n0, (by[tk] || []).length) - 1] || "", dup = D.heads.filter(function (x) { return nc(x) === tk; }).length > 1;
if (k && !prs.some(function (p) { return val(p[1], k) !== undefined; }) && prs.length) { var alt = ks.filter(function (x) { return nc(x) === nc(k); })[0]; if (alt) k = alt; }
var ok = ((old && old.cols || []).filter(function (c) { return nc(c[0]) === nc(dup && g ? g + h : h) || nc(c[0]) === tk; })[0] || [])[1] || ""; if (!k && ok && prs.length && prs.every(function (p) { var sh = String(p[0][ci] || "").trim(); return fits(val(p[1], ok), sh); })) k = ok;
if (!k) {
var sc = ks.map(function (x) { var n = 0, bad = 0; prs.forEach(function (p) { var sh = String(p[0][ci] || "").trim(), f = fits(val(p[1], x), sh); if (f && f !== 1) n++; else if (!f) bad++; }); return { k: x, n: n, bad: bad, nm: nc(x) === tk ? 4 : nc(x).indexOf(tk) >= 0 || tk.indexOf(nc(x)) >= 0 ? 2 : /(name|desc|text|label)$/i.test(x) ? 1 : 0, used: used[x] ? 1 : 0 }; }).filter(function (x) { return x.n > 0 && x.bad === 0; }).sort(function (a, b) { return b.nm - a.nm || a.used - b.used || b.n - a.n; })[0];
if (sc) k = sc.k; else { var words = String(h).toLowerCase().match(/[a-z0-9]+/g) || [], ini = ks.filter(function (x) { return !used[x] && (nc(x) === tk || (words.length > 1 && words.every(function (w) { return w.length < 3 || nc(x).indexOf(w.slice(0, 4)) >= 0; }))); })[0]; k = ini || ""; }
}
var fm = "", dic = {}, nd = 0; prs.forEach(function (p) { var sh = String(p[0][ci] || "").trim(); if (!k || !sh || sh === "-" || sh === "--") return; var raw = val(p[1], k), f = fits(raw, sh); if (f === 2 && STH.test(h) && STC.test(String(raw).trim())) { dic[String(raw).trim()] = sh; nd++; return; } if (f === 2 || f === 1) return; if (f) { fm = fm || f; return; } if (prim(raw) && raw != null && String(raw).length < 60) { dic[String(raw)] = sh; nd++; } });
if (k) used[k] = 1; out.push([dup ? (g ? g + " · " + h : n0 > 1 ? h + " " + n0 : h) : h, k, fm, nd ? dic : 0]);
});
return { cols: out, sure: !!P };
}
function listX(j) {
var best = null; (function w(o, p, d) { if (!o || typeof o !== "object" || d > 6) return; if (Array.isArray(o)) { if (o.length && o[0] && typeof o[0] === "object" && !Array.isArray(o[0]) && Object.keys(o[0]).length > 4 && (!best || o.length > best.arr.length)) best = { arr: o, p: p, im: "", im2: "" }; return; } Object.keys(o).forEach(function (k) { w(o[k], p.concat(k), d + 1); }); })(j, [], 0); if (!best) return null;
var A = best.arr, ks = Object.keys(A[0]).filter(function (k) { return prim(A[0][k]); }), uniq = function (k) { var S = {}, n = 0; for (var i = 0; i < A.length; i++) { var v = A[i][k]; if (v == null || v === "") return false; v = String(v); if (S[v]) return false; S[v] = 1; n++; } return n > 0; };
best.im = ks.filter(function (k) { return RPX.kf.test(k) && uniq(k); })[0] || ks.filter(function (k) { return /(^|_)id$|Id$/.test(k) && uniq(k); })[0] || (A.length > 1 ? ks.filter(uniq)[0] : "") || "\u0000"; return best;
}
function wrongX(E, f, get) {
var bad = []; FD.forEach(function (d) { var w = f[d.k], re = new RegExp("^" + d.lab.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s*") + "(\\s\\d)?$", "i"), ok = 0, seen = 0; if (!has(w) || (d.t !== "list" && d.t !== "date")) return;
for (var j = 0; j < 3 && !ok; j++) { var X = get(re, j), n = 0; if (!X) break; if (!X.n) { ok = 1; break; } seen = 1;
if (d.t === "list") { var L = w.map(function (x) { return nrm(typeof x === "string" ? x : x.l); }); Object.keys(X.T).forEach(function (t) { if (L.indexOf(nrm(t)) < 0) n += X.T[t]; }); }
else { var sp = spanOf(w); Object.keys(X.T).forEach(function (t) { var q = E.EN.dp(t), y = q && q.y + "-" + q.m + "-" + q.d; if (!y || y < sp[0] || y > sp[1]) n += X.T[t]; }); }
if (n <= X.n * 0.01) ok = 1; } if (seen && !ok) bad.push(d.k); }); return bad;
}
function manyT(w, all) { var L = (w || []).map(function (x) { return String(x && x.l != null ? x.l : x).trim(); }).filter(Boolean); if (!all) { L = L.slice(0, 2); if (L.length < 2) L.push(L[0] === "0" ? "1" : "0"); } return L.join(",") || "0"; }
var TKW = null, SLQ = [];
function sleep(ms) {
return new Promise(function (r) {
var q = { at: Date.now() + ms, go: function () { if (!q.ok) { q.ok = 1; r(); } } }, i; SLQ.push(q); if (SLQ.length > 300) SLQ = SLQ.filter(function (x) { return !x.ok; }); if (!D0.hidden) return void setTimeout(q.go, ms);
if (TKW === null) try { TKW = { w: new Worker(URL.createObjectURL(new Blob(["onmessage=function(e){setTimeout(function(){postMessage(e.data[0])},e.data[1])}"], { type: "text/javascript" }))), m: {}, i: 0 }; TKW.w.onmessage = function (e) { var f = TKW.m[e.data]; delete TKW.m[e.data]; if (f) f(); }; } catch (e) { TKW = false; }
if (TKW) { i = ++TKW.i; TKW.m[i] = q.go; TKW.w.postMessage([i, ms]); } setTimeout(q.go, ms + (TKW ? 1500 : 0));
});
}
function slWake() { var n = Date.now(); SLQ = SLQ.filter(function (q) { if (!q.ok && q.at <= n) q.go(); return !q.ok; }); }
function invEngine() {
var TE = new TextEncoder(), NUL = -2147483648, CS = typeof CompressionStream === "function", P = {}, SP = null;
function at(o, p) { for (var i = 0; i < p.length && o != null; i++) o = o[p[i]]; return o; }
function prim(v) { return v == null || typeof v !== "object"; }
function z2(x) { return ("0" + (x || 0)).slice(-2); }
var DX = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?:[T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/;
function dp(v) { var s = String(v == null ? "" : v).trim(), m, x; if (/^\d{4}-\d\d-\d\dT.*(Z|[+-]\d\d:?\d\d)$/.test(s)) { x = new Date(s); if (!isNaN(x)) return { y: "" + x.getFullYear(), m: z2(x.getMonth() + 1), d: z2(x.getDate()), h: z2(x.getHours()), i: z2(x.getMinutes()), s: z2(x.getSeconds()) }; } m = DX.exec(s); if (m) return { y: m[1], m: z2(m[2]), d: z2(m[3]), h: z2(m[4]), i: z2(m[5]), s: z2(m[6]) }; if (/^\d{10}$/.test(s) && +s > 1e9 && +s < 3e9) s = s + "000"; if (/^\d{12,13}$/.test(s) && +s > 1e11 && +s < 3e12) { x = new Date(+s); return { y: "" + x.getFullYear(), m: z2(x.getMonth() + 1), d: z2(x.getDate()), h: z2(x.getHours()), i: z2(x.getMinutes()), s: z2(x.getSeconds()) }; } return null; }
function dshow(v, f) { var d = dp(v), p, b, D; if (!d) return null; p = f.charAt(1) || "/"; b = f.charAt(0); D = d.y + p + d.m + p + d.d; return b === "d" ? D : b === "t" ? d.h + ":" + d.i : b === "s" ? d.h + ":" + d.i + ":" + d.s : b === "m" ? D + " " + d.h + ":" + d.i : D + " " + d.h + ":" + d.i + ":" + d.s; }
function show(v, c) {
if (v == null) return ""; if (typeof v === "object") v = Array.isArray(v) ? v.filter(prim).join(", ") : JSON.stringify(v); var s = String(v).replace(/\s+/g, " ").trim(), d; if (c[3] && c[3][s] != null) return c[3][s]; if (s === "") return "";
if (c[2] && /^[dtsmf]/.test(c[2])) { d = dshow(v, c[2]); if (d) return d; } if (c[4] === "t" && (d = dshow(v, /^\d{4}[-\/.]\d{1,2}[-\/.]\d{1,2}$/.test(s) ? "d/" : "m/"))) return d; if (/^\d{12,13}$/.test(s) && /time|date/i.test(c[0] + c[1])) return dshow(v, "m/") || s; return s;
}
function page(j, sp) {
var a = at(j, sp.lp), n, C = sp.paths, out = [], k, i, p, f, v, q, d, M, ix, lv, lq, one; if (!Array.isArray(a)) a = []; n = a.length;
for (k = 0; k < C.length; k++) {
p = C[k]; f = p[0]; one = p.length === 1; d = []; M = new Map(); ix = n > 65535 ? new Uint32Array(n) : new Uint16Array(n); lq = -1; lv = undefined;
if (p.length) for (i = 0; i < n; i++) { v = one ? a[i][f] : at(a[i], p); if (v === undefined) v = null; else if (v !== null && typeof v === "object") v = Array.isArray(v) ? v.filter(prim).join(", ") : JSON.stringify(v); if (v !== lv || lq < 0) { q = M.get(v); if (q === undefined) { q = d.length; d.push(v); M.set(v, q); } lv = v; lq = q; } ix[i] = lq; } else d.push(null);
out.push({ d: d, ix: ix });
}
return { n: n, cols: out };
}
function shuf(u, w) { var n = u.length / w | 0, o = new Uint8Array(n * w), b, i, x = 0; for (b = 0; b < w; b++) for (i = b; i < n * w; i += w) o[x++] = u[i]; return o; }
async function gz(u) { return CS ? new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer()) : u; }
function dict(L, ix, w) { var j = TE.encode(JSON.stringify(L)), pad = (4 - (4 + j.length) % 4) % 4, u = new Uint8Array(4 + j.length + pad + (ix ? ix.byteLength : 0)); new DataView(u.buffer).setUint32(0, j.length, true); u.set(j, 4); if (ix) u.set(w > 1 ? shuf(new Uint8Array(ix.buffer, ix.byteOffset, ix.byteLength), w) : new Uint8Array(ix.buffer, ix.byteOffset, ix.byteLength), 4 + j.length + pad); return u; }
function hash(s) { var a = 2166136261, b = 5381, i, c; for (i = 0; i < s.length; i++) { c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b, 33) ^ c; } return 1e15 + (a >>> 0) * 2097152 % 4e15 + (b >>> 11); }
function tnum(s) { var m = DX.exec(s); if (!m) return NUL; return Math.round(Date.UTC(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) / 1000) - 946684800; }
async function pack(L, sp, meta) {
var n = L.reduce(function (s, p) { return s + p.n; }, 0), C = sp.cols, H = { v: 1, n: n, c: [], f: {} }, cols = [], B = [], unk = {}, rng = {}, keys = new Float64Array(n), k, i;
for (k = 0; k < C.length; k++) (function (k) {
var raw = [], M = new Map(), ix = new Uint32Array(n), off = 0, tx = [], T = new Map(), to, m, c = C[k], s, q, num = true, tim = true, sec = false, r, o; L.forEach(function (pg) { var x = pg.cols[k], mp = new Uint32Array(x.d.length), a = x.ix, i, v; for (i = 0; i < x.d.length; i++) { v = x.d[i]; q = M.get(v); if (q === undefined) { q = raw.length; raw.push(v); M.set(v, q); } mp[i] = q; } for (i = 0; i < pg.n; i++) ix[off + i] = mp[a[i]]; off += pg.n; });
to = new Uint32Array(raw.length); for (r = 0; r < raw.length; r++) { s = show(raw[r], c); if (c[3] && raw[r] != null) { var rs = String(raw[r]).trim(); if (rs && c[3][rs] == null && /^[A-Z0-9_]{1,24}$/i.test(rs)) (unk[k] = unk[k] || {})[rs] = r; } q = T.get(s); if (q === undefined) { q = tx.length; tx.push(s); T.set(s, q); if (s !== "") { if (num && !/^([1-9]\d{0,14}|0)$/.test(s)) num = false; if (tim && !DX.test(s)) tim = false; if (tim && !sec && /:\d\d:\d\d/.test(s)) sec = true; } } to[r] = q; }
if (unk[k]) Object.keys(unk[k]).forEach(function (rs) { var r = unk[k][rs], i = ix.indexOf(r); unk[k][rs] = i; }); if (raw.length !== tx.length || r) for (i = 0; i < n; i++) ix[i] = to[ix[i]]; m = tx.length; o = { ix: ix, tx: tx, m: m };
if (k === sp.key) { var kv = tx.map(function (s) { return s === "" ? 0 : /^[1-9]\d{0,14}$/.test(s) ? +s : hash(s); }); for (i = 0; i < n; i++) keys[i] = kv[ix[i]]; }
o.t = m <= 1 ? "C" : tim && m > 64 ? "T" : num && m > 255 ? "N" : m > 3000 && m > n * 0.5 ? "S" : "D"; o.sec = sec; if (tim && m > 1) { var lo = 9e9, hi = -9e9; tx.forEach(function (s) { if (!s) return; var x = tnum(s); if (x < lo) lo = x; if (x > hi) hi = x; }); rng[k] = [lo, hi]; } cols[k] = o;
})(k);
var ord = cols.map(function (c, i) { return i; }).filter(function (i) { return cols[i].t === "D"; }).sort(function (a, b) { return cols[b].m - cols[a].m || a - b; }), PA = [];
ord.forEach(function (i) { var c = cols[i], w; for (w = 0; w < PA.length && w < 9; w++) { var p = cols[PA[w]], mp = new Int32Array(p.m).fill(-1), a = p.ix, b = c.ix, x, ok = 1, r; for (r = 0; r < n; r++) { x = mp[a[r]]; if (x === -1) mp[a[r]] = b[r]; else if (x !== b[r]) { ok = 0; break; } } if (ok) { c.t = "R"; c.p = PA[w]; c.mp = mp; break; } } if (c.t === "D" && c.m > 7) PA.push(i); });
var J = cols.map(function (c, k) {
var h = { t: c.t }, i, a; if (c.t === "C") { h.v = c.tx[0] || ""; H.c.push(h); return null; }
if (c.m <= 400) { var cnt = new Array(c.m).fill(0); for (i = 0; i < n; i++) cnt[c.ix[i]]++; H.f[k] = c.tx.map(function (s, q) { return [s, cnt[q]]; }); }
if (c.t === "D") { h.m = c.m; h.b = c.m <= 256 ? 1 : c.m <= 65536 ? 2 : 4; a = h.b === 1 ? new Uint8Array(n) : h.b === 2 ? new Uint16Array(n) : new Uint32Array(n); a.set(c.ix); H.c.push(h); return dict(c.tx, a, h.b); }
if (c.t === "R") { h.p = c.p; h.m = c.m; H.c.push(h); var U = []; for (i = 0; i < c.mp.length; i++) U.push(c.mp[i]); a = c.m <= 256 ? new Uint8Array(U) : c.m <= 65536 ? new Uint16Array(U) : new Uint32Array(U); h.b = a.BYTES_PER_ELEMENT; return dict(c.tx, a, h.b); }
if (c.t === "N") { var nv = c.tx.map(function (s) { return s === "" ? NaN : +s; }); a = new Float64Array(n); for (i = 0; i < n; i++) a[i] = nv[c.ix[i]]; c.a = a; for (var q = 0; q < k; q++) if (cols[q].t === "N" && !cols[q].e) { var pa = cols[q].a, ok = 1, d = new Int32Array(n); for (i = 0; i < n; i++) { var z = a[i] !== a[i] ? NUL : a[i] - pa[i]; if (!(z >= NUL && z < 1e5 && (z > -1e5 || z === NUL))) { ok = 0; break; } d[i] = z; } if (ok) { h.t = "E"; h.p = q; c.e = 1; H.c.push(h); return shuf(new Uint8Array(d.buffer), 4); } } H.c.push(h); return shuf(new Uint8Array(a.buffer), 8); }
if (c.t === "T") { var tv = c.tx.map(tnum); h.f = c.sec ? 1 : /\d:\d/.test(c.tx.filter(Boolean)[0] || "") ? 0 : 2; a = new Int32Array(n); for (i = 0; i < n; i++) a[i] = tv[c.ix[i]]; H.c.push(h); return shuf(new Uint8Array(a.buffer), 4); }
H.c.push(h); a = new Array(n); for (i = 0; i < n; i++) a[i] = c.tx[c.ix[i]]; return TE.encode(a.join("\n"));
});
var Z = await Promise.all(J.map(function (u) { return u ? gz(u) : null; })), sum = 0; Z.forEach(function (u, k) { H.c[k].z = u ? u.length : 0; if (u) sum += u.length; }); H.g = CS ? 1 : 0; for (k in meta) H[k] = meta[k]; H.rng = rng; var hj = await gz(TE.encode(JSON.stringify(H))), out = new Uint8Array(8 + hj.length + sum), x = 8 + hj.length; out[0] = 73; out[1] = 78; out[2] = 86; out[3] = CS ? 49 : 48; new DataView(out.buffer).setUint32(4, hj.length, true); out.set(hj, 8); Z.forEach(function (u) { if (u) { out.set(u, x); x += u.length; } });
return { buf: out, n: n, keys: keys, f: H.f, rng: rng, unk: unk };
}
var CK = {};
function ask(rq) {
var o = ""; try { o = new URL(rq.u).origin; } catch (e) { } if (!o || o === String(self.location && self.location.origin)) return ask0(rq, true); var c = CK[o] = CK[o] || { on: true, ok: 0, n: 0 };
return ask0(rq, c.on).then(function (a) { if (a.st > 0) c.ok = 1; if (a.st !== 0 || c.ok || c.n > 5) return a; c.n++; var w = !c.on; return ask0(rq, w).then(function (b) { if (b.st === 200 && !c.ok) { c.ok = 1; c.on = w; } return b.st > 0 ? b : a; }); });
}
function ask0(rq, cred) {
return new Promise(function (ok) {
try {
var x = new XMLHttpRequest(), b = rq.b, t0 = Date.now(); x.__biOwn = 1; x.open(rq.m || "GET", rq.u, true); x.withCredentials = cred; Object.keys(rq.h || {}).forEach(function (k) { if (rq.fd && /^content-type$/i.test(k)) return; try { x.setRequestHeader(k, rq.h[k]); } catch (e) { } });
x.timeout = rq.to || 90000; x.onload = function () { ok({ st: x.status, t: x.responseText, ms: Date.now() - t0 }); }; x.onerror = function () { ok({ st: 0, t: "", ms: Date.now() - t0 }); }; x.ontimeout = function () { ok({ st: -1, t: "", ms: Date.now() - t0 }); };
if (rq.fd) { var fd = new FormData(); rq.fd.forEach(function (p) { fd.append(p[0], p[1]); }); b = fd; } x.send(/^(GET|HEAD)$/i.test(rq.m || "GET") ? null : b);
} catch (e) { ok({ st: -2, t: "", ms: 0 }); }
});
}
async function take(id, rq, want) {
var a = await ask(rq), r = { id: id, st: a.st, ms: a.ms, by: a.t.length, n: -1, t: -1 }, j; if (a.st !== 200) { r.msg = a.t.slice(0, 300); return r; } try { j = JSON.parse(a.t); } catch (e) { r.st = -3; return r; } a.t = "";
r.code = SP.sc ? at(j, SP.sc[0]) : null; var arr = at(j, SP.lp); if (SP.tp) { r.t = +at(j, SP.tp); if (!(r.t >= 0)) r.t = -1; } if (SP.cu) r.cu = at(j, SP.cu); if (!Array.isArray(arr)) { r.msg = JSON.stringify(j).slice(0, 400); return r; } r.n = arr.length; if (SP.cl && arr.length) r.cu = at(arr[arr.length - 1], SP.cl);
if (SP.im && arr.length) { r.k0 = String(at(arr[0], SP.im)); r.k1 = String(at(arr[arr.length - 1], SP.im)); } if (want === "raw") r.raw = arr; if (want !== "count") P[id] = page(j, SP); return r;
}
var api = {
at: at, show: show, gz: gz, hash: hash, dp: dp, ask: ask, spec: function (s) { SP = s; }, keep: function (id, j) { P[id] = page(j, SP); return P[id].n; }, take: take, drop: function (L) { (L || Object.keys(P)).forEach(function (x) { delete P[x]; }); },
pack: async function (L, meta) { var A = L.map(function (x) { return P[x]; }).filter(Boolean), r = await pack(A, SP, meta); L.forEach(function (x) { delete P[x]; }); return r; }, live: function () { return Object.keys(P).length; }
};
api.serve = function (S) {
S.onmessage = function (e) {
var m = e.data, back = function (r, tr) { S.postMessage({ no: m.no, r: r }, tr || []); }, bad = function (x) { S.postMessage({ no: m.no, e: String(x && x.message || x) }); };
if (m.op === "spec") { SP = m.sp; return back(1); } if (m.op === "take") return void take(m.id, m.rq, m.want).then(back, bad); if (m.op === "drop") { api.drop(m.L); return back(1); }
if (m.op === "pack") return void api.pack(m.L, m.meta).then(function (r) { back(r, [r.buf.buffer, r.keys.buffer]); }, bad);
};
};
return api;
}
var IHEADS = "Category=category name;product category name;goods type name;product type name=cat|Business status=business status;stock status;imei status;goods status;status=st|IMEI=imei;imei 1;serial code;serial=im|Product (SKU)=product name;product full name;product model name;model name=sku|The corresponding warehouse=warehouse name;stock name;stock organization name=wh|First sales time=1 sale time;sale time=t|Background status=background status;background active status;active status;active flag=bg|Uploader=upload name;upload user name;sale upload name;reporter name=nm|Sales area=sale area name;sale region name;area name;region name=nm|Level II agent=2 agent name;sub agent name=nm|retailer name=retailer name=rn|Store name=store name=sn|retailer code=retailer code=rc|Store code=store code=sc|Background activation time=background active time;active time=t|Product (SKU) code=product code=pc|Machine type=machine type;imei type=mt|Demo phone record=demo flag;demo;demo machine flag=yn|MD=md name=nm|MD No.=md code=md|SubMD=sub md name=nm|SubMD No.=sub md code=cd|IMEI2=imei 2;serial code 2;serial 2=im2|MEID=meid=me|Remark=remark=tx|Comments for Level I agent=1 agent remark;1 remark;agent remark=tx|Material code=material code=num|Factory shipment box No.=box code;ship box code;factory box code=box|Account name=account name;retailer account name=nm|Account code=account code;retailer account code=ac|The corresponding warehouse number=warehouse code;stock code;stock organization code=wn|Upload time=upload time;sale upload time;report time=t|First sales store=1 sale store name;1 store name;sale store name=sn|Activate level I agent=active 1 agent name;active agent name=co|Reporter job No.=reporter code;reporter job code;upload user code;upload code;upload job code;job code=cd|Reporter post=reporter post;upload user post;upload post;post name=tx|Product status=product status;machine status;quality status;quality name=ps|Latest operation time=last operate time;last time;operate time=t|Brand=brand name=br|System=system name;system version=os|B2B=btob flag;btob=yn|Refurbished device=refurbish flag;refurbish;refurbish machine=yn|Sales area type=sale area type;area type;sale region type=at|Level I area=1 area name=nm|Level I region=1 region name=nm|Level II area=2 area name=nm|Level II region=2 region name=nm|Level I agent=1 agent name;agent name;company name=co|Key Account Name=key account name;key account;key retailer name;group name=nm|Channel type=channel type;channel name;sale channel type=ch".split("|").map(function (s) { s = s.split("="); return [s[0], s[1].split(";"), s[2]]; });
var IHW = {
st: ["In stock", "Sold", "Returned to factory", "Replaced", "Inventory loss completed", "Frozen", "In transit", "Swap out"], bg: ["Activated", "Not activated"], at: ["Market", "State", "Zone", "District", "Sub District", "Town & Village", "Area"],
cat: ["Mobile Phone", "Self-produced goods", "Smart terminal", "Gifts"], br: ["vivo", "iQOO", "The third party"]
};
function likeW(s, kd) {
s = String(s).toLowerCase(); if (!/^[a-z]{2,}([_\- ][a-z]+)*$/.test(s) || s.length < 4) return ""; var eq = (IHW[kd] || []).filter(function (w) { return w.toLowerCase().replace(/[^a-z]/g, "") === s.replace(/[^a-z]/g, ""); })[0]; if (eq) return eq; if (kd === "st" && /^(sale|saled|sales|sold|selled|has_sold|already_sold)$/.test(s)) return "Sold"; if (kd === "bg") return /^(not|un|in|no|non)[_\- ]?activ/.test(s) ? "Not activated" : /^(has_|is_|already_)?activ/.test(s) ? "Activated" : ""; var T = s.split(/[_\- ]/), C = (IHW[kd] || []).filter(function (w) { var W = w.toLowerCase().split(/[^a-z]+/); return T.every(function (t) { return W.some(function (x) { return x === t || (t.length > 3 && x.indexOf(t.slice(0, Math.max(4, t.length - 2))) === 0); }); }); }); return C.length === 1 ? C[0] : "";
}
function niceF(k) { var s = String(k).replace(/b2b/ig, "B2b").replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2").replace(/[._\-]+/g, " ").toLowerCase().trim().replace(/\b(id|imei|sku|md|b2b|meid|sn)(\d?)\b/g, function (x) { return x.toUpperCase(); }); return s.charAt(0).toUpperCase() + s.slice(1); }
function invHeads(K, V, o) {
o = o || {}; var SY = {}, W1 = {}, F, out = [], used = {}, done = {}, N = (V[0] || []).length, low = function (s) { return String(s).toLowerCase().replace(/[^a-z0-9]/g, ""); };
("name:name nm desc description title label names cn en fullname|code:code no num number cd nos codes|id:id ids uuid pk guid|time:time date dt datetime at times ts|type:type kind attr attribute nature types property|status:status stat sts|flag:flag mark yn is whether tag has|1:1 i first one primary top fst yi|2:2 ii second two secondary snd er|user:user person people staff employee emp worker man operator usr|" +
"category:category categories cate class classify|product:product products prod sku goods good item commodity spu|model:model models|warehouse:warehouse wh whs depot depository repository house|stock:stock inventory inv subinv|organization:organization org organisation|sale:sale sales sell sold selling|active:active activate activated activation act|background:background backend bg back|business:business biz busi|upload:upload uploader uploaded|reporter:reporter report reported promoter seller salesman saler guide vba|" +
"area:area areas|region:region regions|agent:agent agents agency|retailer:retailer retailers dealer dealers customer customers cust client rtl|store:store stores shop shops terminal outlet|machine:machine phone mobile device handset equipment|demo:demo prototype sample|md:md mds distributor distributors|sub:sub|imei:imei imeis|serial:serial sn|meid:meid|remark:remark remarks memo note notes comment comments|material:material materiel mat|box:box carton case|ship:ship shipment shipping delivery|factory:factory|" +
"account:account acct acc|post:post position|job:job|last:last latest recent newest|operate:operate operation oper opt update updated modify modified change changed|brand:brand brands|system:system sys os rom|version:version ver|btob:btob|refurbish:refurbish refurbished refurb renew renewed renovate renovated reconditioned|channel:channel chan channels|key account:ka|key:key|quality:quality qualified|company:company corp|full:full|smd:smd").split("|").forEach(function (x) { x = x.split(":"); x[1].split(" ").forEach(function (w) { SY[w] = x[0]; }); });
SY.smd = "sub md"; "level lv lvl lev l the corresponding current cur for of by belong belongs to from in info vo dto str txt text show real vivo my own record and".split(" ").forEach(function (w) { SY[w] = ""; }); "name code time type status flag user id job ship full version factory machine".split(" ").forEach(function (w) { W1[w] = 1; });
function seg(w, d) { if (SY[w] !== undefined) return SY[w]; if (w.length < 4 || d > 3) return null; for (var i = w.length - 2; i > 1; i--) { var a = SY[w.slice(0, i)], b; if (a === undefined || (i < 3 && !/^(wh|md|ka)$/.test(w.slice(0, i)))) continue; b = seg(w.slice(i), d + 1); if (b !== null) return (a + " " + b).trim(); } return null; }
function wd(s) { var T = {}; String(s).replace(/b2b/ig, " btob ").replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2").replace(/([A-Za-z])(\d)/g, "$1 $2").replace(/(\d)([A-Za-z])/g, "$1 $2").toLowerCase().split(/[^a-z0-9]+/).forEach(function (w) { if (!w) return; var c = seg(w, 0); (c === null ? w : c).split(" ").forEach(function (x) { if (x) T[x] = 1; }); }); return T; }
function wsum(T) { return Object.keys(T).reduce(function (s, w) { return s + (W1[w] ? 1 : 2); }, 0); }
F = K.map(function (k, i) {
var D = {}, L = [], n = 0, c, T = wd(k), p = function (re) { return L.length ? L.filter(function (s) { return re.test(s); }).length / L.length : 0; }; (V[i] || []).forEach(function (v) { v = String(v == null ? "" : v).trim(); if (v === "" || v === "-") return; n++; if (!D[v]) { D[v] = 0; L.push(v); } D[v]++; });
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
function nameP(f, A, q) {
var T = f.T, a = Object.keys(A), m = 0, lost = 0, s, g = function (w) { return !!T[w]; }; if (T.id) return 0; if (!!A.time !== !!T.time) return 0; if ((A.name && T.code) || (A.code && (T.name || T.type || T.status))) return 0; if ((T["1"] && A["2"]) || (T["2"] && !A["2"]) || (A["2"] && !T["2"])) return 0; if (!!A.sub !== !!T.sub) return 0;
a.forEach(function (w) { if (g(w) || (w === "name" && f.im)) m += W1[w] ? 1 : 2; else if (!W1[w]) lost++; }); s = m / (wsum(A) + Object.keys(T).reduce(function (n, w) { return n + (A[w] ? 0 : W1[w] ? 0.6 : 1.6); }, 0)); if (lost) s *= 0.6; if (A.code && !T.code) s *= 0.85; return s - q * 0.02;
}
Object.keys(o.have || {}).forEach(function (i) { var h = HL.filter(function (x) { return n0(x.h) === n0(o.have[i]); })[0]; used[i] = 1; if (h) { done[h.q] = 1; out.push([+i, h.h, 1, 0, h.q, h.k]); } else out.push([+i, o.have[i], 1, 0, 900 + out.length, ""]); });
var P = []; HL.forEach(function (h) { if (done[h.q]) return; F.forEach(function (f) { if (used[f.i]) return; var v = KIND[h.k](f), m = 0; if (v <= -0.8) return; h.A.forEach(function (A, q) { m = Math.max(m, nameP(f, A, q)); }); if (h.k === "im") m = 1; if (h.k === "st" && v < 1 && Object.keys(f.T).length < 2 && f.L.length < 2) m *= 0.6; if (m >= 0.72 || (m >= 0.5 && v >= 0.4) || (v === 1 && m >= 0.3)) P.push({ h: h, f: f, m: m, v: v, s: m + (v > 0 ? 0.35 * v : 0.8 * v) + (f.nm && v === 1 ? 0.03 : 0) + (f.n ? 0.02 : 0) }); }); });
P.sort(function (a, b) { return b.s - a.s || a.h.q - b.h.q; }); P.forEach(function (x) { if (done[x.h.q] || used[x.f.i]) return; done[x.h.q] = used[x.f.i] = 1; out.push([x.f.i, x.h.h, Math.max(0.3, Math.min(1, x.m >= 0.9 ? 1 : x.m + (x.v === 1 ? 0.3 : 0))), 0, x.h.q, x.h.k]); });
HL.forEach(function (h) {
if (done[h.q] || !(ONLY[h.k] || h.h === "Store name" || h.h === "Level I agent")) return; var C = F.filter(function (f) { return !used[f.i] && !f.T.id && KIND[h.k](f) === 1; }).sort(function (a, b) { return b.n - a.n; })[0]; if (C) { done[h.q] = used[C.i] = 1; out.push([C.i, h.h, 0.6, 0, h.q, h.k]); }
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
function headsBy(K, V, o, IC) {
var H = invHeads(K, V, o), low = function (s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]/g, ""); }, h1 = {}, used = {}, have = Object.assign({}, (o || {}).have || {}), W = {}, n = 0; if (!IC || !IC.length) return H; H.c.forEach(function (x) { if (x[2] >= 0.9) { h1[low(x[1])] = 1; used[x[0]] = 1; } });
IC.forEach(function (c) { var i = K.findIndex(function (k) { return low(k) === low(c[1]); }); if (i < 0) return; if (c[3]) W[i] = [low(c[0]), c[3]]; if (used[i] || h1[low(c[0])] || (i === (o || {}).im) !== /^imei\s*1?$/i.test(c[0])) return; have[i] = c[0]; used[i] = 1; h1[low(c[0])] = 1; n++; }); if (n) H = invHeads(K, V, Object.assign({}, o, { have: have }));
H.c.forEach(function (x) { var w = W[x[0]]; if (w && w[0] === low(x[1])) x[3] = Object.assign({}, x[3] || {}, w[1]); }); H.ic = n; return H;
}
function qObj(tp) {
var b = tp.b || "", o = {}, par = function (s) { s.split("&").forEach(function (p) { var i = p.indexOf("="); if (i > 0) { var k = dec(p.slice(0, i)), v = dec(p.slice(i + 1)); if (o[k] === undefined) o[k] = v; else o[k] = [].concat(o[k], v); } }); return o; };
if (/^\s*[\[{]/.test(b)) return { w: "j", o: pj(b) || {} }; if (b.charAt(0) === "\u0001") return { w: "d", o: par(b.slice(1)) }; if (/=/.test(b)) return { w: "f", o: par(b) }; return { w: "q", o: par(tp.p.split("?")[1] || "") };
}
function enc1(o) { var L = []; Object.keys(o).forEach(function (k) { [].concat(o[k]).forEach(function (v) { L.push(encodeURIComponent(k) + "=" + encodeURIComponent(v == null ? "" : v)); }); }); return L.join("&"); }
function mkRq(tp, w, o, h) { var u = tp.o + tp.p, r = { m: tp.m, u: u, h: h, b: "" }; if (w === "j") r.b = JSON.stringify(o); else if (w === "f") r.b = enc1(o); else if (w === "d") { r.fd = []; Object.keys(o).forEach(function (k) { [].concat(o[k]).forEach(function (v) { r.fd.push([k, v == null ? "" : String(v)]); }); }); } else r.u = tp.o + tp.p.split("?")[0] + "?" + enc1(o); return r; }
function arrP(v) { return Array.isArray(v) && v.every(prim); }
function nodes(o) { var L = []; (function w(x, p) { if (prim(x) || arrP(x)) { if (p.length) L.push({ p: p, v: x }); return; } Object.keys(x).forEach(function (k) { w(x[k], p.concat(Array.isArray(x) ? +k : k)); }); })(o, []); return L; }
function eqv(a, b) { return JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b); }
function blank(v) { return v == null || v === "" || (Array.isArray(v) && !v.length); }
function setP(o, p, v) { var x = o, i; for (i = 0; i < p.length - 1; i++) { if (x[p[i]] == null || typeof x[p[i]] !== "object") x[p[i]] = typeof p[i + 1] === "number" ? [] : {}; x = x[p[i]]; } if (v === undefined) delete x[p[p.length - 1]]; else x[p[p.length - 1]] = v; }
var PNX = /^(page(_?(num|no|index|number))?|current(_?page)?|cur(rent)?_?page(_?(num|no|index))?|pn|page_?now)$/i, PSX = /^(page_?(size|limit|rows|count)|size|limit|rows|per_?page|ps|page_?len(gth)?)$/i, POX = /^(offset|start(_?(row|index|no|num))?|skip|first(_?result)?|begin(_?(index|row|no))?|row_?(start|from))$/i;
function pgSpec(o) {
var N = nodes(o).filter(function (n) { return prim(n.v) && /^\d{1,7}$/.test(String(n.v)); }), last = function (n) { var p = n.p.filter(function (x) { return typeof x === "string"; }); return p[p.length - 1] || ""; }, dir = function (n) { return n.p.slice(0, -1).join("."); }, S = N.filter(function (n) { return PSX.test(last(n)) && +n.v > 1; }), A = N.filter(function (n) { return PNX.test(last(n)) && +n.v < 3; }), O = N.filter(function (n) { return POX.test(last(n)) && +n.v === 0; });
var s = S.filter(function (x) { return A.concat(O).some(function (a) { return dir(a) === dir(x); }); })[0] || S[0], a = s && (A.filter(function (x) { return dir(x) === dir(s); })[0] || A[0]), f = s && !a && (O.filter(function (x) { return dir(x) === dir(s); })[0] || O[0]); if (!s) return null;
return a ? { k: "p", p: a.p, z: s.p, b: +a.v, own: +s.v, t: typeof a.v } : f ? { k: "o", p: f.p, z: s.p, b: 0, own: +s.v, t: typeof f.v } : null;
}
function setPg(o, g, n, z) { var v = g.k === "o" ? n * z : g.b + n; setP(o, g.p, g.t === "string" ? String(v) : v); setP(o, g.z, g.t === "string" ? String(z) : z); }
function firstIm(arr, im) {
var X2 = function (k) { return /(^|\s)(2|ii|two|second|secondary|sub)(\s|$)|2$/.test(words(k).join(" ")); }, A, K = {}; if (!im || !X2(im)) return ""; A = arr.slice(0, 40); A.forEach(function (o) { Object.keys(o).forEach(function (k) { if (k !== im && prim(o[k]) && isNo(o[k]) && !X2(k)) K[k] = (K[k] || 0) + 1; }); }); return Object.keys(K).filter(function (k) { return K[k] >= A.length * 0.6; }).sort(function (a, b) { return K[b] - K[a]; })[0] || "";
}
function listIn(j) {
if (RPX) return listX(j);
var R = rowsIn(j), best = null; if (R && R.arr.length) { var q1 = firstIm(R.arr, R.im); return { arr: R.arr, p: R.p, im: q1 || R.im, im2: q1 ? R.im : R.im2 }; } (function w(o, p, d) { if (!o || typeof o !== "object" || d > 6) return; if (Array.isArray(o)) { if (o.length && o[0] && typeof o[0] === "object" && Object.keys(o[0]).length > 7 && (!best || o.length > best.arr.length)) best = { arr: o, p: p, im: "", im2: "" }; return; } Object.keys(o).forEach(function (k) { w(o[k], p.concat(k), d + 1); }); })(j, [], 0);
if (best) { var ks = Object.keys(best.arr[0]); best.im = ks.filter(function (k) { return /^imei(_?1|no|code)?$/i.test(k); })[0] || ks.filter(function (k) { return /imei|serial/i.test(k) && !/2/.test(k); })[0] || ks[0]; best.im2 = ks.filter(function (k) { return /imei_?2/i.test(k); })[0] || ""; } return best;
}
function totPath(j) { var best = null; (function w(o, p, d) { if (best || !o || typeof o !== "object" || d > 5 || Array.isArray(o)) return; Object.keys(o).forEach(function (k) { if (!best && /^(total|totalCount|totalNum|totalSize|totalElements|totalRecords?|totalRows?|totalItems|totalRecordCount|count|recordsTotal|rowCount|recordCount|rowTotal|total_?count)$/i.test(k) && prim(o[k]) && isFinite(+o[k]) && +o[k] >= 0 && o[k] !== "" && o[k] != null) best = p.concat(k); }); Object.keys(o).forEach(function (k) { w(o[k], p.concat(k), d + 1); }); })(j, [], 0); return best; }
function emptyList(j) { var f = null; (function w(o, p, d) { if (f || !o || typeof o !== "object" || d > 5) return; if (Array.isArray(o)) { if (!o.length) f = p; return; } Object.keys(o).forEach(function (k) { w(o[k], p.concat(k), d + 1); }); })(j, [], 0); return f; }
function flo(e) { var s; try { s = (e.ownerDocument.defaultView || W).getComputedStyle(e).position; } catch (x) { return false; } return s === "absolute" || s === "fixed"; }
function floats() { var L = []; docs().forEach(function (d) { [].forEach.call(d.querySelectorAll("body > *,body > * > *,[class*=pop],[class*=dropdown],[class*=overlay],[class*=trigger],[class*=picker],[class*=panel],[class*=select],[class*=menu],[role=listbox],[role=tree],[role=dialog]"), function (e) { if (L.indexOf(e) < 0 && vis(e) && flo(e)) L.push(e); }); }); return L; }
async function openBox(E, b, need) {
var was = floats(), B = b.getBoundingClientRect(), t = selTarget(b), S = [["mouse", t], ["touch", t], ["self", b], ["click", t]], k, see = function () {
var N = floats().filter(function (e) { if (was.indexOf(e) >= 0 || e.contains(b)) return false; var r = e.getBoundingClientRect(); return r.width > 60 && r.height > 24 && r.left < B.right + 420 && r.right > B.left - 420 && !/toast|message|notif|tooltip/i.test(String(e.className)); }); N = N.filter(function (e) { return !N.some(function (o) { return o !== e && o.contains(e); }); }); if (need) N = N.filter(need); return N.sort(function (x, y) { var q = function (e) { var r = e.getBoundingClientRect(); return Math.abs(r.left - B.left) + Math.min(Math.abs(r.top - B.bottom), Math.abs(r.bottom - B.top)) * 2; }; return q(x) - q(y); })[0] || null;
}, p;
for (k = 0; k < S.length; k++) { if (S[k][0] === "click") clickEv(S[k][1]); else pressIt(S[k][1], S[k][0]); p = await until(see, k ? 500 : 750, 40); if (p) { await until(function () { return rowsOf(p).length || p.querySelector("input"); }, 900, 40); return p; } }
for (k = 0; k < 2; k++) if (await realTap(t)) { p = await until(see, 1500, 40); if (p) return p; } return null;
}
async function closeBox(p, b) { if (!p || !p.isConnected || !vis(p)) return; esc0(); if (!(await until(function () { return !p.isConnected || !vis(p); }, 160, 30))) { var l = labRect(/^category$/i) || labRect(/^remarks?$/i); pressIt(l ? l.el : D0.body); if (!(await until(function () { return !p.isConnected || !vis(p); }, 300, 30))) { pressIt(selTarget(b)); await until(function () { return !p.isConnected || !vis(p); }, 300, 30); } } }
var NOOPT = /contains\s*subordinates|^include\s*subor|^does\s*not\s*inclu|^(confirm|cancel|ok|reset|clear|select\s*all|all|no\s*data|loading.*|only\s*enabled|demo\s*phone\s*included|暂无.*|确定|取消|\d+\s*\/\s*\d+)$/i;
function rowsOf(p) {
var L = [], seen = [], tw = p.ownerDocument.createTreeWalker(p, 4, null), n;
while ((n = tw.nextNode())) {
var s = String(n.nodeValue || "").replace(/\s+/g, " ").trim(), e = n.parentElement; if (!s || s.length > 160 || !e || /^[▸▾▶▼►⊕⊖+\-✕×✓☑☐]+$/.test(s) || /^(STYLE|SCRIPT)$/.test(e.tagName)) continue;
var r = e.closest("li,label,[role=option],[role=treeitem],[class*=option],[class*=tree-node],[class*=treenode],[class*=node],[class*=item]"); if (!r || !p.contains(r) || r === p || r.getBoundingClientRect().height > 64) r = e.parentElement && e.parentElement !== p && e.parentElement.getBoundingClientRect().height < 48 ? e.parentElement : e; if (seen.indexOf(r) >= 0) { var o = L[seen.indexOf(r)]; if (o.t.indexOf(s) < 0) o.t += " " + s; continue; } if (!vis(r)) continue;
seen.push(r); var ti = r.getAttribute("title") || e.getAttribute("title") || "", cb = r.querySelector("input[type=checkbox],input[type=radio]") || r.querySelector("[class*=checkbox]") || null; L.push({ t: ti.length > s.length ? ti.trim() : s, el: r, cb: cb, tx: e });
}
L.forEach(function (x) { var c = x.cb, k = cls(x.el) + " " + (c ? cls(c) + " " + (c.parentElement ? cls(c.parentElement) : "") : ""); x.on = !!((c && c.checked) || x.el.getAttribute("aria-selected") === "true" || x.el.getAttribute("aria-checked") === "true" || (c && c.getAttribute && c.getAttribute("aria-checked") === "true") || /(^|[\s_-])(checked|selected|is-active)([\s_-]|$)/i.test(k)); x.dis = /disabled/i.test(k) || x.el.getAttribute("aria-disabled") === "true"; });
return L;
}
function rowFor(p, lab) { var L = rowsOf(p).filter(function (x) { return !x.dis; }), w = nrm(lab), k = lab.replace(/\s+/g, " ").trim().toLowerCase(); return L.filter(function (x) { return x.t.toLowerCase() === k; })[0] || L.filter(function (x) { return nrm(x.t) === w && w; })[0] || L.filter(function (x) { return /(…|\.\.\.)$/.test(x.t) && w.indexOf(nrm(x.t.replace(/(…|\.\.\.)$/, ""))) === 0; })[0] || null; }
function seekIn(p, b) { return [].filter.call(p.querySelectorAll("input"), function (i) { return vis(i) && !i.readOnly && !i.disabled && !/^(checkbox|radio|hidden)$/.test(i.type); })[0] || [].filter.call(b.querySelectorAll("input"), function (i) { return vis(i) && !i.readOnly && !i.disabled && !/^(checkbox|radio|hidden)$/.test(i.type); })[0] || null; }
async function readShown(p) {
var seen = {}, out = [], sb = scrollBox(p), q, add = function () { rowsOf(p).forEach(function (x) { if (!NOOPT.test(x.t) && !seen[x.t]) { seen[x.t] = 1; out.push(x.t); } }); }; add();
for (q = 0; sb && q < 80; q++) { var y = sb.scrollTop; sb.scrollTop += Math.max(60, sb.clientHeight * 0.85); await sleep(q % 6 === 5 ? 240 : 80); add(); if (sb.scrollTop === y) break; } if (sb) sb.scrollTop = 0; return out.slice(0, 5000);
}
async function findRow(E, p, b, lab) {
var r = rowFor(p, lab), sk, sb, q, words; if (r) return r; sk = seekIn(p, b); if (sk) { words = [lab, lab.slice(0, 24), lab.split(/[(（_]/)[0]].filter(function (x, i, a) { return x.trim().length > 1 && a.indexOf(x) === i; }); for (q = 0; q < words.length; q++) { setInput(sk, words[q]); if (q) enter(sk); r = await until(function () { return rowFor(p, lab); }, q ? 1400 : 2600, 60); if (r) return r; } setInput(sk, ""); await sleep(250); }
sb = scrollBox(p); for (q = 0; sb && q < 60; q++) { r = rowFor(p, lab); if (r) return r; var y = sb.scrollTop; sb.scrollTop += Math.max(60, sb.clientHeight * 0.85); await sleep(q % 6 === 5 ? 260 : 70); if (sb.scrollTop === y && q > 3) break; } return rowFor(p, lab);
}
async function tickRow(p, b, r, want) {
var lab = r.t, now = function () { if (!p.isConnected || !vis(p)) return { gone: 1 }; var x = rowFor(p, lab); return x || null; }, ok = function () { var x = now(); if (!x) return null; if (x.gone) return 1; return !!x.on === !!want ? 1 : null; }, box0 = boxText(b), S = [], k, bx = function () { return boxText(b) !== box0 && !!want && nrm(boxText(b)).indexOf(nrm(lab).slice(0, 18)) >= 0 ? 1 : null; };
if (!!r.on === !!want) return true; if (r.cb && vis(r.cb)) S.push(["mouse", r.cb]); S.push(["mouse", r.tx || r.el], ["touch", r.cb && vis(r.cb) ? r.cb : r.el], ["self", r.el]);
for (k = 0; k < S.length; k++) { pressIt(S[k][1].isConnected ? S[k][1] : (rowFor(p, lab) || r).el, S[k][0]); if (await until(function () { return ok() || bx(); }, k ? 420 : 520, 35)) return true; } if (await realTap(r.cb && vis(r.cb) ? r.cb : r.el)) return !!(await until(function () { return ok() || bx(); }, 900, 40)); return false;
}
function okBtn(p) { return [].filter.call(p.querySelectorAll("button,[role=button],a,span"), function (e) { return vis(e) && /^(confirm|ok|sure|apply|确定|确认)$/i.test(txt(e)); })[0] || null; }
function fBox(f) { var re = typeof f === "string" ? FK[f].re : f.re; return RPX ? lgBox(re) : frameOf(re); }
function calOf(p) {
var C = [].filter.call(p.querySelectorAll("td,div,span,li,button,a"), function (e) { return /^\d{1,2}$/.test(String(e.textContent || "").trim()) && vis(e) && ![].some.call(e.children, function (c) { return /^\d{1,2}$/.test(String(c.textContent || "").trim()); }); }).map(function (e) { var r = e.getBoundingClientRect(); return { e: e, d: +e.textContent, x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; }), G = [], cur;
C.sort(function (a, b) { return Math.abs(a.y - b.y) < 6 ? a.x - b.x : a.y - b.y; }); var rows = []; C.forEach(function (c) { var r = rows[rows.length - 1]; if (r && Math.abs(r[0].y - c.y) < 6) r.push(c); else rows.push([c]); }); rows = rows.filter(function (r) { return r.length >= 7; }); if (rows.length < 4) return [];
var nG = Math.round(rows[0].length / 7), i, k; for (k = 0; k < nG; k++) { cur = []; rows.forEach(function (r) { cur.push.apply(cur, r.slice(k * 7, k * 7 + 7)); }); if (cur.length >= 28) G.push(cur); }
var T = []; [].forEach.call(p.querySelectorAll("input"), function (n) { if (vis(n) && n.value) { var r = n.getBoundingClientRect(); T.push({ t: n.value.trim(), x: r.left + r.width / 2, y: r.top + r.height / 2 }); } }); var tw = p.ownerDocument.createTreeWalker(p, 4, null), n; while ((n = tw.nextNode())) { var s = String(n.nodeValue || "").trim(); if (!s || s.length > 30 || !n.parentElement || !vis(n.parentElement)) continue; var rr = n.parentElement.getBoundingClientRect(); T.push({ t: s, x: rr.left + rr.width / 2, y: rr.top + rr.height / 2 }); }
return G.map(function (g) {
var x0 = Math.min.apply(null, g.map(function (c) { return c.x; })) - 16, x1 = Math.max.apply(null, g.map(function (c) { return c.x; })) + 16, y0 = g[0].y - 6, H = T.filter(function (t) { return t.y < y0 && t.y > y0 - 130 && t.x > x0 && t.x < x1; }), y = 0, m = -1, hy = 0; H.forEach(function (t) { var a = /(19|20)\d{2}/.exec(t.t); if (a && !y) { y = +a[0]; hy = t.y; } var b = MONS.findIndex(function (z) { return new RegExp("(^|[^a-z])" + z + "[a-z]*", "i").test(t.t); }); if (b >= 0 && m < 0) m = b; else if (m < 0 && (a = /(^|\D)(\d{1,2})\s*月/.exec(t.t))) m = +a[2] - 1; }); if (m < 0) H.forEach(function (t) { if (m < 0 && /^(0?[1-9]|1[0-2])$/.test(t.t) && Math.abs(t.y - hy) < 8) m = +t.t - 1; });
var i1 = g.findIndex(function (c) { return c.d === 1; }), days = {}; for (i = i1; i >= 0 && i < g.length; i++) { if (i > i1 && g[i].d === 1) break; days[g[i].d] = g[i].e; }
var sm = [].filter.call(p.querySelectorAll("button,i,a,span,svg,div"), function (e) { var r = e.getBoundingClientRect(); return hy && r.width > 3 && r.width < 40 && r.height < 40 && r.height > 3 && Math.abs(r.top + r.height / 2 - hy) < 15 && r.left + r.width / 2 > x0 - 14 && r.left + r.width / 2 < x1 + 14 && vis(e) && !/^\d+$/.test(txt(e)) && !/[a-z]{3}/i.test(txt(e)) && !e.querySelector("input"); }); sm = sm.filter(function (e) { return !sm.some(function (o) { return o !== e && o.contains(e); }); }).map(function (e) { var r = e.getBoundingClientRect(); return { e: e, x: r.left + r.width / 2 }; }).sort(function (a, b) { return a.x - b.x; });
var hx = H.filter(function (t) { return Math.abs(t.y - hy) < 10 && /[a-z]{3}|\d{4}|月/i.test(t.t); }).map(function (t) { return t.x; }), a0 = Math.min.apply(null, hx), a1 = Math.max.apply(null, hx), LA = sm.filter(function (s) { return s.x < a0 - 12; }), RA = sm.filter(function (s) { return s.x > a1 + 12; });
return { y: y, m: m, days: days, back: LA.length ? LA[LA.length - 1].e : null, fwd: RA.length ? RA[0].e : null, back2: LA.length > 1 ? LA[0].e : null, fwd2: RA.length > 1 ? RA[RA.length - 1].e : null };
}).filter(function (g) { return g.y && g.m >= 0; });
}
async function hitIt(el, n) { if (n && (await realTap(el))) return; pressIt(el); }
async function pickDay(p, ymd, n) {
var a = ymd.split("-").map(Number), want = a[0] * 12 + a[1] - 1, G, g, q, was; for (q = 0; q < 90; q++) { G = calOf(p); if (!G.length) return false; g = G.filter(function (x) { return x.y * 12 + x.m === want && x.days[a[2]]; })[0]; if (g) { await hitIt(g.days[a[2]], n); return true; } var lo = G[0], hi = G[G.length - 1], back = lo.y * 12 + lo.m > want, far = back ? lo.y * 12 + lo.m - want >= 12 : want - (hi.y * 12 + hi.m) >= 12, bt = far && (back ? lo.back2 : hi.fwd2 || lo.fwd2) || (back ? lo.back : hi.fwd || lo.fwd); if (!bt) return false;  was = lo.y * 12 + lo.m + "|" + (hi.y * 12 + hi.m); await hitIt(bt, n); await until(function () { var X = calOf(p); return X.length && X[0].y * 12 + X[0].m + "|" + (X[X.length - 1].y * 12 + X[X.length - 1].m) !== was; }, 700, 30); } return false;
}
function boxDates(b) { var L = []; [].forEach.call(b.querySelectorAll("input"), function (i) { var m = /(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/.exec(i.value || ""); if (m) L.push(m[1] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[3]).slice(-2)); }); if (!L.length) (txt(b).match(/\d{4}[-\/.]\d{1,2}[-\/.]\d{1,2}/g) || []).forEach(function (s) { var m = s.split(/[-\/.]/); L.push(m[0] + "-" + ("0" + m[1]).slice(-2) + "-" + ("0" + m[2]).slice(-2)); }); return L; }
async function setDate(E, f, a, z) {
var b = fBox(f), p, d, n, L; for (n = 0; n < 3; n++) { b = fBox(f); if (!b) throw "“" + f.lab + "” was not found in vWork"; p = await openBox(E, b, function (e) { return calOf(e).length > 0; }); if (!p) continue; if (!a) { d = leaf(/^(last|nearly)\s*30\s*days$|^this\s*month$|^last\s*month$|^today$/i, 20).filter(function (e) { return p.contains(e); })[0]; if (d) await hitIt(d, n); else { var G = calOf(p)[0]; if (G && G.days[3]) { await hitIt(G.days[3], n); await sleep(120); G = calOf(p)[0]; if (G && G.days[5]) await hitIt(G.days[5], n); } } } else { if (!(await pickDay(p, a, n))) { await closeBox(p, b); continue; } await sleep(90); if (!p.isConnected || !vis(p)) { p = await openBox(E, b); if (!p) continue; } if (!(await pickDay(p, z, n))) { await closeBox(p, b); continue; } }
await sleep(80); var ok = p.isConnected && vis(p) && okBtn(p); if (ok) await hitIt(ok, n); L = await until(function () { b = fBox(f) || b; var x = boxDates(b); return x.length > 1 && (!a || (x[0] === a && x[1] === z)) ? x : null; }, 900, 40); await closeBox(p, b); if (L) return L; if (n < 2) await clearOne({ lab: f.lab, box: b, re: f.re }, 1); }
if (RPX) { L = await typeDates(f, a, z); if (L) return L; }
throw RPX ? { after: f.k } : "vWork didn't take the dates of “" + f.lab + "”";
}
function keyE(el, k) { var w = el.ownerDocument.defaultView || W; ["keydown", "keypress", "keyup"].forEach(function (t) { try { el.dispatchEvent(new w.KeyboardEvent(t, { key: k || "Enter", code: k || "Enter", keyCode: 13, which: 13, bubbles: true })); } catch (e) { } }); }
async function typeDates(f, a, z) {
var A = a || ymdOf(dayAdd(-29)), Z = z || ymdOf(dayAdd(0)), FM = [function (d) { return d; }, function (d) { return d.replace(/-/g, "/"); }], q, j, b, I, L;
for (q = 0; q < FM.length; q++) { b = fBox(f); if (!b) return null; I = [].filter.call(b.querySelectorAll("input"), function (i) { return !/^(checkbox|radio|hidden)$/.test(i.type) && vis(i); }); if (I.length < 2) return null;
for (j = 0; j < 2; j++) { pressIt(I[j]); await sleep(120); setInput(I[j], FM[q](j ? Z : A)); keyE(I[j]); await sleep(160); } esc0(); try { I[1].blur(); } catch (e) { }
L = await until(function () { var x = boxDates(fBox(f) || b); return x.length > 1 && x[0] === A && x[1] === Z ? x : null; }, 1200, 40); if (L) return L; await clearOne({ lab: f.lab, box: fBox(f) || b, re: f.re }, 1); }
return null;
}
function valT(f) { var b = fBox(f); if (!b) return ""; if (f.t === "date") { var I = [].filter.call(b.querySelectorAll("input"), function (i) { return !/^(checkbox|radio|hidden)$/.test(i.type); }); return I.length ? I.map(function (i) { return String(i.value || "").trim(); }).filter(function (x) { return x && !PHTXT.test(x); }).join(" ") : boxDates(b).join(" "); } return boxText(b).replace(/^demo\s*phone\s*included$/i, ""); }
function invFilled() { var out1 = []; FD.forEach(function (f) { if (valT(f)) out1.push({ lab: f.lab, box: fBox(f), re: f.re, get: function () { return valT(f) ? fBox(f) : null; } }); }); return out1; }
async function resetAll(E) {
E.say("Emptying all filters in vWork…"); var sb = repB(), rb = resetBtn(sb), n, L; esc0(); if (sb && sb.value) setInput(sb, ""); if (rb) { pressIt(rb); await until(function () { return !invFilled().length; }, 900, 40); await sleep(140); } for (n = 1; n < 4; n++) { L = invFilled(); if (!L.length) break; for (var i = 0; i < L.length; i++) await clearOne(L[i], n); } sb = repB(); if (sb && sb.value) setInput(sb, ""); L = invFilled(); if (L.length) E.log("not empty: " + L.map(function (x) { return x.lab; }).join(", ")); return L.map(function (x) { return x.lab; });
}
async function pressQuery(E, what) {
var sb = repB(), qb = RPX ? null : qBtn(sb), t0, seen0 = (eimToast(), (W.__biEimToast || []).length), lp = E.L.tp ? E.L.tp.p.split("?")[0] : "", tb0; if (!qb && !RPX) throw "The Query button of vWork was not found"; netAll().forEach(function (r) { r.old = 1; }); tb0 = tabEl(); tb0 = tb0 ? txt(tb0).slice(0, 700) : ""; E.say(what || "vWork is searching…"); esc0(); t0 = Date.now(); if (qb) pressIt(qb); else trigQ();
var got = await until(function () {
var N = netAll().filter(function (r) { return !r.old; }), dn = N.filter(function (r) { return r.done; }), i, r, R; if (!N.length && Date.now() - t0 > 900 && !E.qp) { E.qp = 1; if (qb) clickEv(qb); else trigQ(1); } eimToast();
for (i = 0; i < dn.length; i++) { r = dn[i]; if (!r.t) continue; r.j = r.j || pj(r.t); if (r.R === undefined) r.R = listIn(r.j) || null; if (r.R && r.R.arr.length && (r.R.im || (lp && r.u.indexOf(lp) > 0))) return { q: r, R: r.R }; }
if (dn.length && dn.length === N.length && Date.now() - dn[dn.length - 1].done > 350) { var e = dn.filter(function (r) { return r.t && (lp ? r.u.indexOf(lp) > 0 : totalIn(r.j) >= 0 || emptyList(r.j)); }).pop(); if (e) { var c = codeOf(e.j), ok = E.L.sc || okCode(c ? c[0] : ""); if (totalIn(e.j) === 0 || (ok && c && String(ok[1]) === String(c[1])) || (emptyList(e.j) && !msgOf(e.j))) return { q: e, R: null }; return { bad: msgOf(e.j) || "error " + (c ? c[1] : "") }; } }
var T = (W.__biEimToast || []).slice(seen0); if (T.length && !N.length && Date.now() - t0 > 1200) return { bad: T[0].s }; if (Date.now() - t0 > 3500 && !busy2()) { var t = tabEl(), D = t ? tabRead(t) : null; if (D && D.rows.length && (txt(t).slice(0, 700) !== tb0 || Date.now() - t0 > 9000) && !N.some(function (r) { return !r.done; })) return { D: D, t: t }; if (Date.now() - t0 > 6000 && totalTxt() === 0) return { zero: 1 }; } return null;
}, 90000, 50); E.qp = 0; if (!got) { E.noA = (E.noA || 0) + 1; var na = new Error("vWork didn't answer the query" + (E.noA > 1 ? ", twice for 90 seconds. Please try again later" : "")); if (E.noA > 1) na.open = 1; throw na; } E.noA = 0; return got;
}
function listsWith(texts, since) {
var out1 = [], w0 = texts.map(function (t) { return t.replace(/\s+/g, " ").trim(); }).filter(function (t) { return t && !NOOPT.test(t); }), W1 = {}; w0.forEach(function (t) { W1[t.toLowerCase()] = 1; }); if (!w0.length) return out1;
netAll().forEach(function (r) {
if (!r.t || !r.done || r.t.length > 6e6 || (since && r.done < since)) return; if (!w0.slice(0, 6).some(function (t) { return r.t.indexOf(JSON.stringify(t).slice(1, -1)) >= 0 || r.t.indexOf(t) >= 0; })) return; var j = r.j = r.j || pj(r.t), best = null; if (!j) return;
(function w(o, p, d) { if (!o || typeof o !== "object" || d > 7) return; if (Array.isArray(o)) { if (o.length && o[0] && typeof o[0] === "object" && !Array.isArray(o[0])) { Object.keys(o[0]).forEach(function (k) { if (typeof o[0][k] !== "string") return; var hit = {}, n = 0, ck = "", go = function (A, dd) { A.forEach(function (x) { if (!x) return; var s = typeof x[k] === "string" ? x[k].replace(/\s+/g, " ").trim().toLowerCase() : ""; if (s && W1[s] && !hit[s]) { hit[s] = 1; n++; } if (dd < 7) { var c = ck || Object.keys(x).filter(function (q) { return Array.isArray(x[q]) && x[q].length && x[q][0] && typeof x[q][0] === "object" && typeof x[q][0][k] === "string"; })[0]; if (c && Array.isArray(x[c])) { ck = c; go(x[c], dd + 1); } } }); }; go(o, 0); if (n && (!best || n > best.n)) best = { r: r, p: p, lk: k, ck: ck, arr: o, n: n }; }); } o.slice(0, 40).forEach(function (x, i) { w(x, p.concat(i), d + 1); }); return; } Object.keys(o).forEach(function (k) { w(o[k], p.concat(k), d + 1); }); })(j, [], 0); if (best) out1.push(best);
});
if (RPX) out1 = out1.filter(notRows);
return out1.sort(function (a, b) { return b.n - a.n || b.r.at - a.r.at; });
}
function notRows(x) { var A = x.arr, o = A[0] || {}, K = Object.keys(o), u = {}, m = Math.min(A.length, 2000), i; if (RPX.kf && K.some(function (k) { return RPX.kf.test(k); }) && K.length > 8) return false; if (x.ck) return true; for (i = 0; i < m; i++) u[String(A[i] && A[i][x.lk])] = 1; return Object.keys(u).length >= m * 0.9; }
function entOf(S, lab) { var w = lab.replace(/\s+/g, " ").trim().toLowerCase(), f = null; (function go(A, d) { A.some(function (x) { if (!x) return false; if (typeof x[S.lk] === "string" && x[S.lk].replace(/\s+/g, " ").trim().toLowerCase() === w) { f = x; return true; } if (S.ck && Array.isArray(x[S.ck]) && d < 8) go(x[S.ck], d + 1); return !!f; }); })(S.arr, 0); return f; }
function twin(f, b) { var H = lfs(f.re, 40).filter(function (h) { return clr(h) === false || h.closest("th,thead,[class*=header]"); }); for (var i = 0; i < H.length; i++) { var x = under(H[i], "input," + SELR, 60); x = x && (x.closest(".ant-select,.el-select,.arco-select,.vxe-select") || x); if (x && x !== b && !x.contains(b) && !b.contains(x)) return x; } return null; }
async function setOne(E, k, w, all) {
if (RPX) await seekCol(FK[k].re); var f = FK[k], b = fBox(f), P1 = { k: k, labs: [], ents: [] }, L, p, r, i, t0 = Date.now(), dm; if (!b) { b = await until(function () { return fBox(f); }, 2500, 60); if (!b) throw "“" + f.lab + "” was not found in vWork"; } E.say("vWork: " + f.lab + "…");
if (RPX) { try { b.scrollIntoView({ block: "center", inline: "center" }); } catch (e) { } await sleep(140); b = fBox(f) || b; }
if (f.t === "text") { var ip = b.matches("input,textarea") ? b : b.querySelector("input,textarea"); P1.text = RPX && f.many ? manyT(w, all) : String((w || [])[0] && ((w[0].l != null ? w[0].l : w[0])) || "1"); setInput(ip, P1.text); try { ip.blur(); } catch (e) { } await sleep(60); return P1; }
if (f.t === "date") { var R = w && w.a ? [w.a, w.b] : ["", ""]; L = await setDate(E, f, all ? R[0] : "", all ? R[1] : ""); P1.a = L[0]; P1.b = L[1]; return P1; }
p = await openBox(E, b); if (!p && RPX) { E.log(k + ": list didn't open · " + dsc(b)); var ip2 = b.matches("input,textarea") ? b : b.querySelector("input:not([readonly]),textarea"); if (ip2 && (w || []).length <= 1) { P1.text = String((w || [])[0] && ((w[0].l != null ? w[0].l : w[0])) || "1"); setInput(ip2, P1.text); try { ip2.blur(); } catch (e) { } await sleep(60); return P1; } throw { after: k }; }
if (!p) throw "The list “" + f.lab + "” of vWork didn't open"; await until(function () { return rowsOf(p).filter(function (x) { return !NOOPT.test(x.t); }).length; }, 5000, 60); var shown0 = rowsOf(p).map(function (x) { return x.t; });
P1.src = listsWith(shown0)[0] || null; if (RPX && E.job.op === "opts" && !P1.src) { var C2 = E.lists[E.now || "*"] = E.lists[E.now || "*"] || {}; if (!C2[k]) C2[k] = (await readShown(p)).map(function (t) { return { l: t }; }); }
L = (w || []).map(function (x) { return typeof x === "string" ? x : x.l; }).filter(Boolean); if (!L.length) L = [""]; if (!all && P1.src) L = L.slice(0, 1);
for (i = 0; i < L.length; i++) {
r = L[i] ? await findRow(E, p, b, L[i]) : rowsOf(p).filter(function (x) { return !x.dis && !NOOPT.test(x.t); })[0]; if (!r && RPX && L[i] && !i && !P1.two) { var b2 = twin(f, b); if (b2) { E.log(k + ": trying the other “" + f.lab + "”"); await closeBox(p, b); var p2 = await openBox(E, b2); if (p2) { P1.two = 1; b = b2; p = p2; await until(function () { return rowsOf(p).filter(function (x) { return !NOOPT.test(x.t); }).length; }, 5000, 60); P1.src = listsWith(rowsOf(p).map(function (x) { return x.t; }))[0] || null; r = await findRow(E, p, b, L[i]); } else p = await openBox(E, b); } }
if (!r) { if (RPX) E.log(k + ": “" + L[i] + "” not in the list · list " + dsc(p) + " · saw " + rowsOf(p).slice(0, 8).map(function (x) { return x.t.slice(0, 30); }).join("; ")); if (all || !P1.src) { await closeBox(p, b); throw RPX ? { after: k } : { nolab: [f.lab, L[i]] }; } var sk = seekIn(p, b); if (sk) { setInput(sk, ""); await sleep(300); } r = rowsOf(p).filter(function (x) { return !x.dis && !NOOPT.test(x.t); })[0]; if (!r) { await closeBox(p, b); throw RPX ? { after: k } : { nolab: [f.lab, L[i]] }; } }
if (!P1.src) P1.src = listsWith([r.t])[0] || null; P1.labs.push(r.t); if (!(await tickRow(p, b, r, 1))) E.log(k + ": tick of “" + r.t.slice(0, 30) + "” not seen"); var S1 = listsWith([r.t], t0)[0] || P1.src, en = S1 && entOf(S1, r.t); if (!en && P1.src) en = entOf(P1.src, r.t); if (en) { P1.ents.push(en); if (!entOf(P1.src || S1, r.t)) P1.src = S1; } if (!p.isConnected || !vis(p)) { if (i < L.length - 1) { p = await openBox(E, b = (P1.two ? b : fBox(f)) || b); if (!p) break; } }
}
if (p && p.isConnected && vis(p)) { var ok = okBtn(p); if (ok) pressIt(ok); } await closeBox(p, b); return P1;
}
async function setDemo(E, on) {
var f = FK.product, b = fBox(f), p, r, c, now = function () { return /demo\s*phone\s*included/i.test(boxText(fBox(f) || b)); }; if (!b) return null; if (now() === !!on) return !!on; p = await openBox(E, b); if (!p) return null; r = await until(function () { return leaf(/^demo\s*phone\s*included$/i, 40).filter(function (e) { return p.contains(e); })[0]; }, 2500, 60); if (!r) { await closeBox(p, b); return null; }
c = r.parentElement.querySelector("input[type=checkbox],[class*=checkbox]"); var S = [c && vis(c) ? c : r, r, r.closest("label") || r.parentElement]; for (var i = 0; i < S.length; i++) { pressIt(S[i], i === 2 ? "touch" : "mouse"); if (await until(function () { return now() === !!on; }, 450, 40)) break; } if (now() !== !!on && (await realTap(S[0]))) await until(function () { return now() === !!on; }, 700, 40); await closeBox(p, b); return now();
}
function words(s) { return String(s).replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean); }
function nameFit(k, p) { var A = (k === "demo" ? "demo prototype sample display" : k === "codes" ? "serial code imei string sn codes" : FK[k].w).split(" "), P = words(p.filter(function (x) { return typeof x === "string"; }).slice(-3).join(" ")), n = 0; P.forEach(function (x) { if (A.some(function (w) { return x === w || x === w + "s" || (w.length > 3 && x.indexOf(w) === 0) || (x.length > 3 && w.indexOf(x) === 0); })) n++; }); return n - P.length * 0.05; }
function ymdOf(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
function mid0(ymd) { var a = ymd.split("-").map(Number); return new Date(a[0], a[1] - 1, a[2]).getTime(); }
function dForm(v, ymd) {
var s = String(v), m, d; if (/^\d{13}$|^\d{10}$/.test(s)) { d = +s * (s.length === 10 ? 1000 : 1); return ymdOf(new Date(d)) === ymd ? { u: s.length === 10 ? "s" : "ms", n: typeof v === "number" ? 1 : 0, o: d - mid0(ymd) } : null; }
if (/^\d{4}-\d\d-\d\dT.*(Z|[+-]\d\d:?\d\d)$/.test(s)) { d = new Date(s); return ymdOf(d) === ymd ? { u: "iso", o: d.getTime() - mid0(ymd) } : null; } if (/^\d{8}$/.test(s)) return s === ymd.replace(/-/g, "") ? { u: "c" } : null;
m = /(\d{4})([-\/.])(\d{1,2})[-\/.](\d{1,2})/.exec(s); return m && m[1] + "-" + ("0" + m[3]).slice(-2) + "-" + ("0" + m[4]).slice(-2) === ymd ? { u: "t", a: s.slice(0, m.index), s: m[2], z: s.slice(m.index + m[0].length) } : null;
}
function dMake(f, ymd, end) { if (f.u === "c") return ymd.replace(/-/g, ""); if (f.u === "t") return f.a + ymd.split("-").join(f.s) + f.z; var x = mid0(ymd) + f.o; return f.u === "iso" ? new Date(x).toISOString() : f.u === "s" ? (f.n ? Math.round(x / 1000) : String(Math.round(x / 1000))) : f.n ? x : String(x); }
function kidsOf(S, x, how) { var L = []; (function go(y, top) { var c = S.ck && Array.isArray(y[S.ck]) ? y[S.ck].filter(Boolean) : []; if (how === "all" || !c.length || (how === "self" && top)) L.push(y); if (how !== "self") c.forEach(function (z) { go(z, 0); }); })(x, 1); return L; }
function condOf(o0, o1, p) { for (var i = 0; i < p.length; i++) if (typeof p[i] === "number") { var A = at(o1, p.slice(0, i)), B = o0 && at(o0, p.slice(0, i)); if (Array.isArray(A) && A[p[i]] && typeof A[p[i]] === "object" && (!o0 || !Array.isArray(B) || !B.some(function (x) { return eqv(x, A[p[i]]); }))) return { ap: p.slice(0, i), i: p[i], el: clone(A[p[i]]), vp: p.slice(i + 1) }; } return null; }
function learnF(E, q, PK) {
var L = E.L, o1 = qObj({ b: q.b, p: q.u.replace(/^https?:\/\/[^\/]+/, "") }).o, o0 = L.o0, g = pgSpec(o1), N1 = nodes(o1).filter(function (n) { return !g || (n.p.join() !== g.p.join() && n.p.join() !== g.z.join()); }), ch = N1.filter(function (n) { return !blank(n.v) && (!o0 || !eqv(at(o0, n.p), n.v)); }), used = {}, T = [], got = [];
PK.forEach(function (x) {
var C = [], f = FK[x.k]; if (x.k === "demo" || !x) return;
if (x.a) { ch.forEach(function (n) { var v = n.v; if (Array.isArray(v) && v.length === 2) { var a = dForm(v[0], x.a), b = dForm(v[1], x.b); if (a && b) C.push({ n: n, F: { t: "darr", p: n.p, f1: a, f2: b } }); } else if (typeof v === "string" && v.length > 18 && /[,~]| - | to /.test(v)) { var sp = /\s*(,|~| - | to )\s*/.exec(v)[0], w = v.split(sp); if (w.length === 2 && dForm(w[0], x.a) && dForm(w[1], x.b)) C.push({ n: n, F: { t: "dstr", p: n.p, sp: sp, f1: dForm(w[0], x.a), f2: dForm(w[1], x.b) } }); } });
var A = ch.filter(function (n) { return !Array.isArray(n.v) && dForm(n.v, x.a); }), B = ch.filter(function (n) { return !Array.isArray(n.v) && dForm(n.v, x.b); }); A.forEach(function (a) { B.forEach(function (b) { if (a === b) return; var s1 = a.p.slice(0, -1).join() === b.p.slice(0, -1).join() ? 0.5 : 0, w = words(a.p[a.p.length - 1] + "").join(" "), z = words(b.p[b.p.length - 1] + "").join(" "), sw = /\b(start|begin|from|min|left|s|bgn)\b/.test(w) || /\b(end|to|max|right|e|stop)\b/.test(z) ? 0.6 : 0, no = /\b(end|to|max|right|stop)\b/.test(w) ? -2 : 0, near = words(a.p.join(" ")).filter(function (y) { return words(b.p.join(" ")).indexOf(y) >= 0; }).length * 0.1; if (/^\d+$/.test(String(a.p[a.p.length - 1])) && a.p[a.p.length - 1] > b.p[b.p.length - 1]) no -= 1; C.push({ n: a, n2: b, ex: s1 + sw + no + near, F: { t: "d2", p: a.p, p2: b.p, f1: dForm(a.v, x.a), f2: dForm(b.v, x.b) } }); }); });
} else if (x.text != null) { var tw = String(x.text).split(/[\s,;]+/).filter(Boolean); ch.forEach(function (n) { if (Array.isArray(n.v)) { if (n.v.length === tw.length && n.v.every(function (y, i) { return String(y) === tw[i]; })) C.push({ n: n, F: { t: "arr", p: n.p } }); } else if (String(n.v) === x.text) C.push({ n: n, F: { t: "val", p: n.p } }); else if (tw.length > 1 && String(n.v).split(/[^A-Za-z0-9]+/).filter(Boolean).join() === tw.join()) C.push({ n: n, F: { t: "csv", p: n.p, sp: (/[A-Za-z0-9]([^A-Za-z0-9]+)[A-Za-z0-9]/.exec(String(n.v)) || [])[1] || "," } }); });
} else ch.forEach(function (n) {
var isA = Array.isArray(n.v), s = String(n.v), V = isA ? n.v.map(String) : x.labs.length > 1 && s.split(",").length >= x.labs.length ? s.split(",") : [s], ty = isA ? "arr" : V.length > 1 ? "csv" : "val", F = { t: ty, p: n.p, n: typeof (isA ? n.v[0] : n.v) === "number" ? 1 : 0, b: typeof (isA ? n.v[0] : n.v) === "boolean" ? 1 : 0, one: ty === "val" && f.one ? 1 : 0 };
if (x.ents.length && x.ents.length === x.labs.length) {
var K = Object.keys(x.ents[0]).filter(function (y) { return prim(x.ents[0][y]) && x.ents[0][y] != null && typeof x.ents[0][y] !== "boolean"; }), how = "", ks = []; ["self", "leaf", "all"].some(function (h) { var X = [].concat.apply([], x.ents.map(function (e) { return kidsOf(x.src, e, h); })); ks = K.filter(function (y) { var S1 = {}; X.forEach(function (e) { S1[String(e[y])] = 1; }); return Object.keys(S1).length === V.length && V.every(function (v) { return S1[v]; }); }); if (ks.length) how = X.length === x.ents.length && x.ents.every(function (e) { return !(x.src.ck && (e[x.src.ck] || []).length); }) ? "?" : h; return ks.length > 0; }); if (!ks.length) return;
var pn = words(n.p.filter(function (y) { return typeof y === "string"; }).pop() || ""); ks.sort(function (a, b) { var s2 = function (y) { return (pn.indexOf(nc(y)) >= 0 || pn.indexOf(nc(y) + "s") >= 0 ? 4 : 0) + (/id$/i.test(y) && pn.some(function (z) { return /^ids?$/.test(z); }) ? 3 : 0) + (/(value|code|id|key)$/i.test(y) ? 1 : 0) - (y === x.src.lk ? 2 : 0); }; return s2(b) - s2(a); }); F.vk = ks[0]; F.md = how; C.push({ n: n, ex: 1, F: F });
} else if (V.length === x.labs.length || !isA) { F.map = {}; if (V.length === x.labs.length) x.labs.forEach(function (l, i) { F.map[nrm(l)] = isA ? n.v[i] : ty === "csv" ? V[i] : n.v; }); C.push({ n: n, ex: -0.5, F: F }); }
});
C.forEach(function (c) { c.k = x.k; c.x = x; c.sc = nameFit(x.k, c.n.p) + (c.ex || 0); T.push(c); });
});
T.sort(function (a, b) { return b.sc - a.sc; }); T.forEach(function (c) { var id = c.n.p.join(), i2 = c.n2 ? c.n2.p.join() : ""; if (used["k" + c.k] || used[id] || (i2 && used[i2])) return; if (c.sc < 0 && T.some(function (d) { return d !== c && d.k === c.k; })) {  } used["k" + c.k] = used[id] = 1; if (i2) used[i2] = 1; var F = c.F; F.c = condOf(o0, o1, F.p); if (F.p2) F.c2 = condOf(o0, o1, F.p2); F.at = Date.now(); F.sc = +c.sc.toFixed(2); L.F[c.k] = F; got.push(c.k); if (c.x.src) keepSrc(E, c.k, c.x.src, F); });
PK.forEach(function (x) { if (x.k !== "demo" || !o0) return; var A = nodes(o1).concat(nodes(o0).filter(function (n) { return at(o1, n.p) === undefined; }).map(function (n) { return { p: n.p, v: undefined }; })).filter(function (n) { return !eqv(at(o0, n.p), n.v) && !used[n.p.join()] && (!g || (n.p.join() !== g.p.join() && n.p.join() !== g.z.join())); }).map(function (n) { return { n: n, s: nameFit("demo", n.p) + (/^(true|false|0|1|y|n|yes|no|null|undefined)$/i.test(String(n.v)) ? 0.5 : 0) }; }).sort(function (a, b) { return b.s - a.s; }); if (A[0] && A[0].s > 0) { var a = at(o0, A[0].n.p), b = A[0].n.v; L.F.demo = { p: A[0].n.p, on: x.to ? b : a, off: x.to ? a : b, at: Date.now() }; got.push("demo"); } });
return got;
}
function lite(tp) { return { o: tp.o, p: tp.p, m: tp.m, hn: tp.hn, hc: tp.hc, b: tp.b }; }
function keepSrc(E, k, S, F) {
var L = E.L, q = S.r, tp = vowTp(mkTpl("i", q, [], { im: "", im2: "", p: [] }, { cols: [], sure: 0 })), f = FK[k]; if (!tp) return; L.src[k] = { tp: lite(tp), lp: S.p, lk: S.lk, ck: S.ck, vk: F.vk || "" }; var A = conv(S.arr, L.src[k]), n = 0; (function c(X) { X.forEach(function (x) { n++; if (x.c) c(x.c); }); })(A); if (!f.co && n <= 60 && f.t === "list") L.opt[k] = A; else if (!pgSpec(qObj(tp).o)) { var nm = E.now || "*"; (E.lists[nm] = E.lists[nm] || {})[k] = A; }
}
function conv(A, S) { return A.filter(function (x) { return x && typeof x === "object"; }).map(function (x) { var o = { l: String(x[S.lk] == null ? "" : x[S.lk]).replace(/\s+/g, " ").trim(), v: S.vk ? x[S.vk] : null }, c = S.ck && Array.isArray(x[S.ck]) ? x[S.ck] : []; if (c.length) o.c = conv(c, S); if (x.disabled === true || x.isDisabled === true) o.d = 1; return o; }); }
function inList(A, w) { var k = String(w).replace(/\s+/g, " ").trim().toLowerCase(), n = nrm(w), f = null; [function (x) { return x.l.toLowerCase() === k; }, function (x) { return nrm(x.l) === n; }].some(function (t) { (function go(L) { L.some(function (x) { if (t(x)) { f = x; return true; } if (x.c) go(x.c); return !!f; }); })(A); return !!f; }); return f; }
function codes(E, k, w, F) {
var L = E.L, out1 = [], bad = null, A = L.opt[k] || (E.lists[E.now] || {})[k] || (E.lists["*"] || {})[k] || null, f = FK[k], S = { ck: "c" };
w.some(function (x) { var l = typeof x === "string" ? x : x.l, y = A && inList(A, l), v; if (y && F.md && F.md !== "self" && y.c && F.md !== "?") { kidsOf(S, y, F.md).forEach(function (z) { out1.push(z.v); }); return false; } if (y && y.c && F.md === "?") { bad = l; return true; } v = y ? y.v : F.map && F.map[nrm(l)] !== undefined ? F.map[nrm(l)] : x && x.v != null && (!f.co || (x.co && coSame(x.co, E.now))) ? x.v : null; if (v == null) { bad = l; return true; } out1.push(v); return false; });
if (bad != null) { E.lack = [k, bad]; return null; } return out1.filter(function (x, i, a) { return a.indexOf(x) === i; }).map(function (v) { return F.n ? (isFinite(+v) ? +v : v) : F.b ? v : String(v); });
}
function putAt(o, F, v, second) { var c = second ? F.c2 : F.c, p = second ? F.p2 : F.p; if (!c) return setP(o, p, v); var key = c.ap.join() + "|" + c.i, X = o.__c = o.__c || {}, A = at(o, c.ap), el; if (!Array.isArray(A)) { setP(o, c.ap, []); A = at(o, c.ap); } el = X[key + JSON.stringify(F.p.slice(0, c.ap.length + 1)) + F.k]; if (!el) { el = clone(c.el); A.push(el); X[key + JSON.stringify(F.p.slice(0, c.ap.length + 1)) + F.k] = el; } setP(el, c.vp, v); }
function putF(o, F, v) {
if (F.t === "d2") { putAt(o, F, dMake(F.f1, v[0])); putAt(o, F, dMake(F.f2, v[1]), 1); } else if (F.t === "darr") putAt(o, F, [dMake(F.f1, v[0]), dMake(F.f2, v[1])]); else if (F.t === "dstr") putAt(o, F, dMake(F.f1, v[0]) + F.sp + dMake(F.f2, v[1]));
else if (F.t === "arr") putAt(o, F, [].concat(v)); else if (F.t === "csv") putAt(o, F, [].concat(v).join(F.sp || ",")); else putAt(o, F, Array.isArray(v) ? (v.length > 1 ? v.join(",") : v[0]) : v);
}
function has(w) { return !!w && (Array.isArray(w) ? w.length > 0 : typeof w === "object" ? !!(w.a || w.p) : w !== ""); }
function dayAdd(n) { var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; }
function spanOf(w) {
if (!w) return null; if (w.a && !w.p) return [w.a, w.b || w.a]; var t = new Date(), wd = t.getDay() || 7, f = function (x, y) { return [ymdOf(x), ymdOf(y)]; }, m = /^last(\d+)$/.exec(w.p || ""); if (m) return f(dayAdd(1 - +m[1]), t); switch (w.p) { case "today": return f(t, t); case "yesterday": return f(dayAdd(-1), dayAdd(-1)); case "thisweek": return f(dayAdd(1 - wd), t); case "lastweek": return f(dayAdd(-6 - wd), dayAdd(-wd)); case "thismonth": return f(new Date(t.getFullYear(), t.getMonth(), 1), t); case "lastmonth": return f(new Date(t.getFullYear(), t.getMonth() - 1, 1), new Date(t.getFullYear(), t.getMonth(), 0)); case "thisyear": return f(new Date(t.getFullYear(), 0, 1), t); } return w.a ? [w.a, w.b || w.a] : null;
}
function cleanO(E) { var L = E.L, o = clone(L.o0 || L.o1); if (!L.o0 && L.o1) Object.keys(L.F).forEach(function (k) { var F = L.F[k]; if (k === "demo" || F.c) return; var v = at(o, F.p); setP(o, F.p, Array.isArray(v) ? [] : undefined); if (F.p2) setP(o, F.p2, undefined); }); return o; }
function compose(E, f, cx) {
var L = E.L, o = cleanO(E), miss = [], Q = qObj(L.tp); FD.forEach(function (d) { var w = f[d.k], F = L.F[d.k], v; if (!has(w)) return; if (!F) return void miss.push(d.k); F.k = d.k; if (d.t === "date") v = spanOf(w); else if (d.t === "text") { v = w.map(function (x) { return typeof x === "string" ? x : x.l; }); if (F.t === "val" && !(RPX && d.many)) v = v[0]; } else v = codes(E, d.k, w, F); if (v == null) return void miss.push(d.k); putF(o, F, v); });
if (f.demo != null) { if (L.F.demo) setP(o, L.F.demo.p, f.demo ? L.F.demo.on : L.F.demo.off); else if (L.demo0 != null && !!L.demo0 !== !!f.demo) miss.push("demo"); } if (f.codes && f.codes.length && !L.F.codes) miss.push("codes"); delete o.__c; cxPut(o, Q.w, cx); return { o: o, w: Q.w, miss: miss };
}
function cxPut(o, w, cx) { if (!cx) return; (cx.b || []).forEach(function (z) { setAt(o, z[0], z[1]); }); (cx.q || []).forEach(function (z) { if (o[z[0]] !== undefined) o[z[0]] = z[1]; }); }
async function hdrsFor(E, tp, cx) {
var hk = Object.keys((cx && cx.h) || {}).map(function (k) { return k.toLowerCase(); }), LH = function () { var x = liveHdrs(tp, cx && cx.since); x.miss = x.miss.filter(function (n) { return hk.indexOf(n.toLowerCase()) < 0; }); return x; }, H = LH(); if (H.miss.length) H = await until(function () { var x = LH(); return x.miss.length ? null : x; }, 2500, 50) || LH(); if (H.miss.length) throw "headers: " + H.miss.join(",");
if (cx && cx.h) Object.keys(cx.h).forEach(function (k) { var kk = Object.keys(H.h).filter(function (x) { return x.toLowerCase() === k.toLowerCase(); })[0] || k; H.h[kk] = cx.h[k]; }); return H.h;
}
async function ask1(E, cx, o, n, z, to) {
var L = E.L, q = clone(o), w = qObj(L.tp).w, a, r = {}; if (L.g && z) setPg(q, L.g, n, z); a = await E.EN.ask(Object.assign(mkRq(L.tp, w, q, await hdrsFor(E, L.tp, cx)), { to: to || 90000 })); E.nq = (E.nq || 0) + 1; r.st = a.st; r.ms = a.ms; if (a.st === 401 || a.st === 403) throw "login"; r.j = a.st === 200 ? pj(a.t) : null; r.by = a.t.length; E.by = (E.by || 0) + r.by; if (!r.j) { r.msg = a.t.slice(0, 200) || "http " + a.st; return r; }
r.arr = at(r.j, L.lp); r.t = L.tt ? +at(r.j, L.tt) : -1; if (!(r.t >= 0)) r.t = -1; var c = codeOf(r.j); if (!Array.isArray(r.arr)) { if (r.t === 0 || (L.sc && c && String(c[1]) === String(L.sc[1]) && r.arr == null)) r.arr = []; else { r.msg = msgOf(r.j) || "no list"; return r; } } if (L.sc && c && String(c[1]) !== String(L.sc[1])) { r.msg = msgOf(r.j); return r; } r.ok = 1; return r;
}
async function totalQ(E, cx, o) {
var L = E.L, a, i; if (L.ct && !L.tt) { var Q = qObj(L.ct.tp), q = clone(o); if (L.g) { if (at(Q.o, L.g.p) === undefined) setP(q, L.g.p, undefined); if (at(Q.o, L.g.z) === undefined) setP(q, L.g.z, undefined); } a = await E.EN.ask(mkRq(L.ct.tp, Q.w, q, await hdrsFor(E, L.ct.tp, cx))); return +at(pj(a.t), L.ct.p); } for (i = 0; i < 4; i++) { a = await ask1(E, cx, o, 0, Math.min(20, (L.g || {}).own || 20)); if (a.ok) return a.t; await sleep(300 * (i + 1)); } throw "total: " + (a.msg || a.st);
}
function colIx(L, re, nth) { var m = -1; return L.cols.findIndex(function (c) { return re.test(c[0]) && ++m === (nth || 0); }); }
function cellsOf(E, arr, re, max, nth) { var L = E.L, i = colIx(L, re, nth), c = L.cols[i], T = {}, n = 0, p, k; if (i < 0 || !c[1] || c[4] != null) return null; p = pathOf(c[1], arr[0]); for (k = 0; k < Math.min(arr.length, max || 1200); k++) { var s = E.EN.show(at(arr[k], p), c); if (s !== "") { T[s] = (T[s] || 0) + 1; n++; } } return { T: T, n: n }; }
function pathOf(f, o) { return o && f in o ? [f] : String(f).split("."); }
function topOf(T) { return Object.keys(T).sort(function (a, b) { return T[b] - T[a]; })[0] || ""; }
function proofCo(E, arr, name) {
if (RPX) return 1;
if (!arr || !arr.length) return 0; var X = cellsOf(E, arr, /^level\s*(i|1)\s*agent$/i), cs = coList(E), t, k = stKey(name), Y, S; if (X && X.n > arr.length * 0.2) { t = topOf(X.T); if (coSame(t, name)) return 1; if (cs.some(function (c) { return coSame(c, t); })) return -1; if (stKey(t) && k) return stKey(t) === k ? 1 : -1; }
Y = cellsOf(E, arr, /^(retailer|store)\s*(code|no\.?|number)$/i); if (Y && k) { S = {}; Object.keys(Y.T).forEach(function (c) { var q = preKey(c); if (q) S[q] = (S[q] || 0) + Y.T[c]; }); t = topOf(S); if (t) return t === k ? 1 : S[k] ? 0 : -1; } return 0;
}
function wrongF(E, f, get, all) {
if (RPX) return wrongX(E, f, get);
var bad = [], rng = {}, low = function (s) { return nrm(s); }, one = function (k, re, ok, tol) { var X = get(re), n = 0; if (!X || !X.n) return; Object.keys(X.T).forEach(function (t) { if (!ok(t) && !(/^(status|bg|atype|category)$/.test(k) && STC.test(t))) n += X.T[t]; }); if (n > X.n * (tol == null ? 0.02 : tol)) bad.push(k); }, L = function (k) { return (f[k] || []).map(function (x) { return typeof x === "string" ? x : x.l; }); }, isOne = function (W1) { var S = {}; W1.forEach(function (x) { S[low(x)] = 1; }); return function (t) { return !!S[low(t)]; }; };
if (has(f.category)) one("category", /^category$/i, isOne(L("category"))); if (has(f.status)) one("status", /^business\s*status$/i, isOne(L("status"))); if (has(f.bg)) one("bg", /^background\s*status$/i, isOne(L("bg"))); if (has(f.atype)) one("atype", /^sales\s*area\s*type$/i, isOne(L("atype")));
if (has(f.material)) one("material", /^material\s*code$/i, isOne(L("material").join(",").split(/[\s,;]+/))); if (has(f.remark)) one("remark", /^remarks?$/i, function (t) { return L("remark").some(function (w) { return t.toLowerCase().indexOf(String(w).toLowerCase()) >= 0; }); }); if (has(f.warehouse)) one("warehouse", /^the\s*corresponding\s*warehouse$/i, isOne(L("warehouse"))); if (has(f.retailer)) one("retailer", /^retailer\s*name$/i, isOne(L("retailer"))); if (has(f.store)) one("store", /^store\s*name$/i, isOne(L("store")));
if (has(f.brand)) one("brand", /^brand$/i, isOne(L("brand").map(function (b) { return b.replace(/\s*[(（].*$/, ""); }))); if (f.demo === 0) one("demo", /^demo\s*phone\s*record$/i, function (t) { return /^(no|0|false|否)$/i.test(t); }, 0.001);
["sale", "act"].forEach(function (k) { if (!has(f[k])) return; var sp = spanOf(f[k]); one(k, k === "sale" ? /^first\s*sales?\s*time$/i : /^background\s*activation\s*time$/i, function (t) { var d = E.EN.dp(t); return !!d && d.y + "-" + d.m + "-" + d.d >= sp[0] && d.y + "-" + d.m + "-" + d.d <= sp[1]; }); });
return bad;
}
function chkArr(E, arr) { var bad = wrongF(E, E.f, function (re, nth) { return cellsOf(E, arr, re, 0, nth); }); return RPX && bad.length ? bad.filter(function (k) { return !evident(E, k, arr); }) : bad; }
function evident(E, k, arr) {
var w = E.f[k], F = E.L.F[k] || {}, S = {}, f = FK[k], m = Math.min(arr.length, 1200), K = {}, best = "", i; if (!f || f.t !== "list" || !has(w) || !m) return false;
w.forEach(function (x) { var l = typeof x === "string" ? x : x.l; S[nrm(l)] = 1; if (F.map && F.map[nrm(l)] != null) S[nrm(String(F.map[nrm(l)]))] = 1; if (x && x.v != null) S[nrm(String(x.v))] = 1; });
arr.slice(0, 30).forEach(function (o) { Object.keys(o || {}).forEach(function (a) { if (prim(o[a])) K[a] = [a]; else if (o[a] && typeof o[a] === "object" && !Array.isArray(o[a])) Object.keys(o[a]).forEach(function (b) { if (prim(o[a][b])) K[a + "." + b] = [a, b]; }); }); });
var fit = function (v) { if (v == null || v === "") return 0; var t = nrm(String(v)); return S[t] ? 1 : String(v).split(/\s*[,;，、]\s*/).some(function (p) { return S[nrm(p)]; }) ? 1 : -1; };
Object.keys(K).some(function (a) { var y = 0, n = 0; for (i = 0; i < m; i++) { var r = fit(at(arr[i], K[a])); if (r > 0) y++; else if (r < 0) n++; } if (y >= m * 0.5 && n <= y * 0.01) { best = a; return true; } return false; });
if (best) { E.log("◆ " + k + " kept: every row's “" + best + "” fits"); return true; }
var X = cellsOf(E, arr, f.re, 400), c = E.L.cols[colIx(E.L, f.re)] || []; E.log("◆ " + k + " not kept · wanted " + Object.keys(S).join(",") + " · column → field “" + (c[1] || "none") + "” holds " + (X ? Object.keys(X.T).sort(function (a, b) { return X.T[b] - X.T[a]; }).slice(0, 6).map(function (t) { return t + "×" + X.T[t]; }).join(", ") : "nothing") + " · learned " + JSON.stringify(F).slice(0, 220)); return false;
}
async function goCo(E, name, again) {
if (RPX) { E.now = name; E.cxNow = null; return {}; }
if (E.ch) return chGo(E, name, again); var lab = (coLabel(E.cos) || {}).name || "", now = E.apiCo || lab; if (!E.co0 && lab) E.co0 = lab; if (!again && now && coSame(now, name) && (!E.apiCo || E.cxNow)) { E.now = name; if (!E.cxNow && E.L.tp && E.L.tp.con) { E.tpl.i = E.L.tp; var F = coFields(E, E.L.tp, name); if (!F.bad) return { h: F.h, b: F.b, q: F.q }; if (!coSame(E.L.tp.con, name)) { await until(function () { return coCL(E); }, 1500, 50); F = coFields(E, E.L.tp, name); if (!F.bad) return { h: F.h, b: F.b, q: F.q }; } } return E.cxNow || {}; } if (!E.CL) await until(function () { return coCL(E); }, 1500, 50); if (!coObj(E, name)) return null; if (!E.sw) return null;
E.say("Changing to " + name + "…"); E.tpl.i = E.L.tp; var cx = await coDirect(E, name); if (!cx) return null; E.cxNow = cx; E.now = name; E.swT = Date.now(); return cx;
}
async function scrCo(E, name) {
if (RPX) { E.now = name; E.cxNow = null; E.apiCo = ""; return; }
if (E.ch) return void await chCo(E, name); if (E.apiCo) await coSync(E); var c = coLabel(E.cos); if (!E.co0 && c) E.co0 = c.name; if (!c || !coSame(c.name, name)) { await coScreen(E, name); E.swT = Date.now(); } E.now = name; E.cxNow = null; E.apiCo = "";
}
function topUp() {
var n = 0, L = [D0.scrollingElement, D0.documentElement, D0.body], e = W.__biInvE, p = e && e.fw && e.fw.el || repBox("i"); for (; p; p = p.parentElement) L.push(p); L.forEach(function (x) { if (x && (x.scrollTop > 0 || x.scrollLeft > 0)) { x.scrollTop = 0; x.scrollLeft = 0; n++; } }); return n;
}
function coLabel(cos) { var b = coLab1(cos); if (!b && !(W.__biInvE || {}).ch && topUp()) b = coLab1(cos); return b; }
function coLab1(cos) {
var best = null, w = Math.min(W.innerWidth || 1200, (D0.documentElement || {}).clientWidth || 1e5), plain = function (t) { var n = ncs(t.replace(/(…|\.\.\.)$/, "")), k = stKey(t); return n.length > 3 && ((!!k && n === ncs(stName(k))) || (cos || []).some(function (c) { return ncs(String(c).replace(/(…|\.\.\.)$/, "")) === n; })); };
[].forEach.call(D0.querySelectorAll("span,div,a,p,button,em,b"), function (e) {
if (e.childElementCount > 6) return; var r = e.getBoundingClientRect(); if (r.top > 100 || r.bottom < 6 || r.left < w * 0.4 || r.width < 36 || r.height < 9 || r.height > 76) return; var t = String(e.textContent || "").replace(/\s+/g, " ").trim(); if (t.length < 4 || t.length > 100 || (!isCo(t) && !plain(t)) || e.closest("ul,li,[role=listbox],[class*=popup],[class*=popper],[class*=popover],[class*=dropdown-menu]") || !vis(e)) return;
var kn = (cos || []).some(function (c) { return coSame(c, t); }), sc = (kn ? 1000 : 0) - t.length - (e.children.length ? 1 : 0); if (!best || sc > best.sc) best = { el: e, name: t, sc: sc, r: r };
});
if (!best) [].forEach.call(D0.querySelectorAll("span,div,a,p,button,em,b"), function (e) { var r; if (best || e.childElementCount || !/^\s*all\s*$/i.test(e.textContent || "")) return; r = e.getBoundingClientRect(); if (r.top < 90 && r.bottom > 6 && r.left > w * 0.4 && r.height < 76 && vis(e)) best = { el: e, name: "ALL", sc: 0, r: r }; });
if (!best) [].forEach.call(D0.querySelectorAll("input"), function (i) { var r = i.getBoundingClientRect(), t = String(i.value || "").trim(); if (r.top < 100 && r.left > w * 0.4 && t && (isCo(t) || plain(t)) && vis(i)) best = { el: i, name: t, sc: 0, r: r }; });
return best;
}
var CID = Math.random().toString(36).slice(2, 10), FNO = 0, FQ = null;
function vHost(o) { return /^https:\/\/([a-z0-9-]+\.)*vivo\.(xyz|com|com\.cn|in)(:\d+)?$/i.test(o) || (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o) && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)); }
function pong() {
var on = onRep("i") ? 1 : 0, r = { s: "ping", on: on }; if (on) return r; r.box = repBox("i") ? 1 : 0; if (loginPage({})) r.lg = 1; r.up = D0.readyState; r.at = location.pathname.slice(0, 60); r.ph = [].filter.call(qa("input,textarea"), vis).map(function (i) { return i.placeholder || ""; }).filter(Boolean).slice(0, 6).join(" / ").slice(0, 150); return r;
}
W.__biInvMsg = function (e) {
var d = e.data, r; if (!d || typeof d !== "object" || !vHost(e.origin)) return;
if (d.biInvCmd && W !== W.top && (e.source === W.parent || e.source === W.top)) {
try { if (W.__biTick) W.__biTick(); slWake(); r = d.biInvCmd === "ping" ? JSON.stringify(pong()) : W.__biInvRun(d.job || {}); } catch (x) { r = JSON.stringify({ s: "run", msg: "", bug: String(x && x.message || x).slice(0, 120) }); }
try { e.source.postMessage({ biInvRes: 1, no: d.no, cid: CID, r: r }, e.origin); } catch (x) { } return;
}
if (d.biInvRes && FQ && FQ.no === d.no && e.source === FQ.win) { FQ.got = { r: pj(d.r) || {}, cid: d.cid, o: e.origin }; try { W.__biImsWake && W.__biImsWake(); } catch (x) { } }
};
if (!W.__biInvL) { W.__biInvL = 1; W.addEventListener("message", function (e) { if (W.__biInvMsg) W.__biInvMsg(e); }); }
function frAsk(fr, cmd, job, ms, to) { var q; try { q = FQ = { no: CID + (++FNO), win: fr.contentWindow, got: null }; q.win.postMessage({ biInvCmd: cmd, no: q.no, job: job || null }, to || "*"); } catch (x) { return Promise.resolve(null); } return until(function () { return q.got; }, ms || 1200, 25); }
function forFrames() {
var L = []; docs().forEach(function (d) { [].forEach.call(d.querySelectorAll("iframe,frame"), function (f) { var own = false, r; try { own = !!(f.contentDocument && f.contentDocument.body); } catch (x) { } if (own || !vis(f)) return; r = f.getBoundingClientRect(); if (r.width > 90 && r.height > 90) L.push({ f: f, a: r.width * r.height }); }); }); return L.sort(function (a, b) { return b.a - a.a; }).slice(0, 4).map(function (x) { return x.f; });
}
function frHost(f) { try { return new URL(f.src, location.href).host; } catch (x) { return "?"; } }
function whyNot(E, N) {
var F = forFrames(), mn = leaf(IR.i.menu, 60).filter(clr)[0], h = F.length ? frHost(F[0]) : ""; E.log("open: menu " + (mn ? menuOn(mn) ? "chosen" : "there" : "not seen") + ", windows " + (F.map(function (f) { var r = f.getBoundingClientRect(); return frHost(f) + " " + Math.round(r.width) + "x" + Math.round(r.height); }).join(" + ") || "none") + ", answered " + (N.ans || 0) + ", box here " + (repBox("i") ? 1 : 0)); if (N.last) E.log("inside: " + JSON.stringify(N.last).slice(0, 260));
if (mn && F.length && !N.ans) return "vWork opened String Query, but the reader couldn't get into its window (" + h + "). Close vWork's window and start again; if it stays like this, send this text to support"; if (mn) return "vWork opened Inventory Management, but the filters of String Query didn't appear"; return "Couldn't open Inventory Management in vWork (does this login have it?)";
}
async function openI(E, was) {
var R = IR.i, t0 = Date.now(), N = {}, thr = function (k, ms) { if (N[k] && Date.now() - N[k] < ms) return false; N[k] = Date.now(); return true; }, old = E.oldBox, F, i, a, mn, on, tl, wb, hm, ct, sr, el; E.oldBox = null; E.fw = null;
if (old) await until(function () { return !old.isConnected || Date.now() - E.swAt > 2600; }, 2700, 40);
for (;;) {
if (E.stop) throw "stop"; if (E.login) t0 = Date.now(); imsHooks(); el = Date.now() - t0; if (el > 90000) { var no0 = new Error(whyNot(E, N)); no0.open = 1; throw no0; } if (onRep("i")) return "here";
F = forFrames(); for (i = 0; i < F.length; i++) { a = await frAsk(F[i], "ping", null, F.length > 1 ? 350 : 600); if (!a) continue; N.ans = (N.ans || 0) + 1; N.last = a.r; if (a.r.lg) { N.lg = N.lg || Date.now(); if (Date.now() - N.lg > 6000 && !E.lgR) { E.lgR = 1; await reLogin(E); } } else N.lg = 0; if (a.r.on && !(was && a.cid === was && Date.now() - (E.swAt || 0) < (E.frStay ? 900 : 2800))) { if (was) E.frStay = a.cid === was ? 1 : 0; E.fw = { el: F[i], o: a.o, cid: a.cid }; return "frame"; } }
mn = leaf(R.menu, 60).filter(clr)[0];
if (mn) {
N.m1 = N.m1 || Date.now(); on = menuOn(mn); if (on ? Date.now() - N.m1 > (N.mn ? 26000 : 14000) && thr("mn", 26000) : Date.now() - N.m1 > 250 && thr("mn", 6000)) { N.m1 = Date.now(); E.say("Opening String Query…"); clickEv(mn.closest("a,li,[role=menuitem],[class*=menu-item],[class*=item]") || mn); } else if (el > 5000) E.say("Waiting for String Query in vWork… " + Math.round(el / 1000) + " s"); await sleep(F.length ? 110 : 80); continue;
}
tl = tileOf(R); if (tl) { if (!busy2() && thr("tl", 5000)) { E.say("Opening Inventory management…"); clickEv(tl); } await sleep(80); continue; }
wb = leaf(/^workbench$/i, 20)[0]; hm = leaf(/^homepage$/i, 20)[0]; if (!wb && hm) { if (thr("hm", el > 4000 ? 6000 : 3500)) clickEv(hm); await sleep(80); continue; }
if (wb || hm) { if (el > 1500 && R.sec) { ct = leaf(R.sec, 20).filter(clr)[0]; if (ct && thr("ct", 5000)) clickEv(ct); } if (el > 4000) { sr = [].filter.call(qa("input"), function (x) { return vis(x) && /search for an app/i.test(x.placeholder || ""); })[0]; if (sr && thr("sr", 9000)) setInput(sr, "Inventory Management"); } if (el > 8000 && hm && thr("hm", 9000)) clickEv(hm); } await sleep(100);
}
}
async function toRep(E) {
if (RPX) return openR(E);
if (E.ch) { if (await until(function () { return onRep("i"); }, 30000, 60)) return "here"; throw "The filters of String Query didn't appear"; } if ((await openI(E)) === "frame") throw { frame: 1 }; return "here";
}
function coNm(E) { return E.ch ? (E.par || {}).co || "" : (coLabel(E.cos) || {}).name || ""; }
function back1(E) { return E.ch ? Promise.resolve() : coBack(E); }
async function chCo(E, name, quick) {
var P = E.par || {}, w; if (coSame(P.co, name) && !E.apiCo && !quick) { E.now = name; E.cxNow = null; await until(function () { return onRep("i"); }, 20000, 60); return null; }
await until(function () { return !E.out.length && !E.sv; }, 60000, 40); invSave(E); w = E.want = { co: name, n: Date.now() + Math.random(), q: quick ? 1 : 0 }; E.say("Changing to " + name + "…"); await until(function () { return E.par.seq === w.n && !E.sv; }, 6 * 60000, 25); E.want = null; P = E.par; if (P.seq !== w.n) throw "The company in vWork wasn't changed"; if (P.err) throw P.err;
E.swT = P.at || Date.now(); E.now = name; if (quick) { E.apiCo = name; return P.cx || {}; } E.apiCo = ""; E.cxNow = null; await until(function () { return onRep("i"); }, 20000, 60); return null;
}
async function chGo(E, name, again) {
var L = E.L, here = coSame(coNm(E), name) && !E.apiCo, F, cx; E.tpl.i = L.tp; F = L.tp && L.tp.con ? coFields(E, L.tp, name) : { bad: 0, n: 0, h: {}, b: [], q: [] }; E.via = ""; if (again) { if (E.viaWas === "f") E.noF = 1; if (E.viaWas === "q") E.noQ = 1; }
var c1 = function () { return { h: F.h, b: F.b, q: F.q }; }; if (here && !F.bad) { E.now = name; E.viaWas = ""; return c1(); }
if (!here && !F.bad && F.n && !E.noF) { E.now = name; E.via = E.viaWas = "f"; return c1(); }
if (!here && !E.noQ && E.par.sw && !F.bad) { E.via = E.viaWas = "q"; cx = await chCo(E, name, 1); if (!(E.par.er2)) { cx = { h: Object.assign({}, F.h, cx.h || {}), b: F.b, q: F.q }; return cx; } E.noQ = 1; }
E.via = E.viaWas = ""; if (!here || E.apiCo) await chCo(E, name); E.now = name; if (!L.tp) return {}; F = L.tp.con ? coFields(E, L.tp, name) : F; if (F.bad && !coSame(L.tp.con, name)) { var ms = Object.keys(F.h).length || F.b.length || F.q.length; await until(function () { return !liveHdrs(L.tp).miss.length; }, 1500, 50); F = coFields(E, L.tp, name); if (F.bad && (ms || liveHdrs(L.tp).miss.length)) throw { learn: ["base"] }; } return F.bad ? {} : c1();
}
async function frameRun(E, list) {
var J = E.job, P = E.par = { co: coNm(E), seq: 0, at: 0, tapped: 0 }, full = 1, cid = "", a, r, miss = 0, lg = 0, tn = 0, w, t0, k; E.fr = 1; E.pq = E.pq || []; E.LN = E.LN || {}; E.lnZ = E.lnZ || 0; invSave(E); E.log("window: " + (E.fw ? E.fw.o.replace(/^https?:\/\//, "") : "?"));
for (;;) {
if (E.stop) { E.stop = 0; E.frStop = 1; }
if (!E.fw || !E.fw.el.isConnected || miss > 14) { miss = 0; if (E.frStop) { E.fin = null; throw "stop"; } if ((await openI(E)) !== "frame") throw "The window of String Query is gone"; full = 1; }
P.co = E.apiCo || coNm(E) || P.co; P.sw = E.sw && E.sw.u && !(E.sw.free === 1 && !E.sw.hch.length) && !E.swBad ? 1 : 0; var jb = { id: E.id, mode: "inv", child: 1, par: P, tapOk: E.tapOk || J.tapOk || 0 }; if (E.frStop) jb.stop = true;
if (full) Object.assign(jb, { op: J.op || "run", stream: 1, cos: list, f: J.f || {}, learn: J.learn || null, icols: J.icols || null, known: coList(E), CL: E.CL ? { arr: E.CL.arr, kn: E.CL.kn, n: E.CL.n } : null, keys: J.keys, max: J.max, slow: J.slow, noworker: J.noworker, S: E.chS || null, t1: E.t1 });
try { a = await frAsk(E.fw.el, "tick", jb, full ? 6000 : 3000, E.fw.o); } catch (e) { if (e !== "stop") throw e; continue; } if (!a) { miss++; if (miss > 3) await sleep(300); continue; } miss = 0; r = a.r; if (a.cid !== cid) { P.pn = P.sv = P.tapped = tn = 0; cid = a.cid; if (E.fw) E.fw.cid = cid; } if (r.s === "need") { full = 1; continue; } if (r.s !== "login") full = 0; if (r.mv != null) E.frMv = r.mv;
if (r.sv) { E.chS = r.sv; P.sv = r.svn; invSave(E); } if (r.big && !P.big) P.big = frBig(E); else if (P.big === 1 && E.fw && (!E.fbS || E.fbS.f !== E.fw.el)) { E.fbS = null; frBig(E); }
if (r.s === "part") { if (!(r.pn > (P.pn || 0))) continue; P.pn = r.pn; E.pct = r.pct; E.pq.push(r.msg); if (J.op !== "opts") try { pj(r.msg).L.forEach(function (x) { E.LN[x.i] = x; E.lnZ += (x.b || "").length; }); if (E.lnZ > 2.2e8) { E.LN = {}; E.lnZ = 0; } } catch (x) { } continue; }
if (r.s === "login") { lg = lg || Date.now(); if (Date.now() - lg < 5000) { await sleep(300); continue; } if (!E.lgR) { E.lgR = 1; await reLogin(E); } E.last = r; await sleep(500); continue; } lg = 0; if (r.s === "relog") { await reLogin(E); continue; }
if (r.s === "done" || r.s === "err" || r.s === "stopped") { r.log = E.logs.concat(r.log || []).slice(RPX ? -160 : -40); if (r.learn && E.sw && !E.swBad) r.learn.sw = E.sw; if (r.res) { r.res.cos = coList(E); r.res.co0 = E.co0 || ""; } E.pct = Math.max(E.pct || 0, 95); E.say(r.s === "done" ? "All rows are here. Finishing…" : r.msg || "…"); try { await coBack(E); } catch (e) { } if (r.res) r.res.stay = E.stay || ""; r.mode = "inv"; r.op = J.op || "run"; r.id = E.id; return frEnd(E, r); }
if (r.msg) { E.pct = r.pct; E.last = { s: "run", pct: r.pct, msg: r.msg }; } if (r.bug && !E.bugN) { E.bugN = 1; E.log("inside: " + r.bug); }
if (r.tap && r.tap.n > tn) { tn = r.tap.n; var fb = E.fw.el.getBoundingClientRect(), vv = W.visualViewport, vw = vv ? vv.width : W.innerWidth, px = fb.left + E.fw.el.clientLeft + r.tap.x * E.fw.el.clientWidth, py = fb.top + E.fw.el.clientTop + r.tap.yw * E.fw.el.clientWidth, HD = [], z; for (z = 0; z < 7 && E.tapOk; z++) { var ht = D0.elementFromPoint(px, py); if (!ht || ht === E.fw.el || ht.contains(E.fw.el)) break; HD.push([ht, ht.style.getPropertyValue("visibility"), ht.style.getPropertyPriority("visibility")]); ht.style.setProperty("visibility", "hidden", "important"); }
if (ht === E.fw.el && E.tapOk) { k = E.tapN = (E.tapN || 0) + 1; E.tap = { n: k, x: +((px - (vv ? vv.offsetLeft : 0)) / vw).toFixed(5), yw: +((py - (vv ? vv.offsetTop : 0)) / vw).toFixed(5) }; await until(function () { return (W.__biTapped || 0) >= k; }, 5000, 40); E.tap = null; await sleep(60); } HD.forEach(function (x) { if (x[1]) x[0].style.setProperty("visibility", x[1], x[2]); else x[0].style.removeProperty("visibility"); }); P.tapped = tn; }
w = r.want; if (w && w.n !== P.seq) {
P.err = null; P.er2 = 0; P.cx = null; var was = cid; t0 = Date.now(); try {
if (w.q) { try { var cx = await coDirect(E, w.co); if (cx) P.cx = { h: cx.h }; else P.er2 = 1; } catch (e) { if (e === "stop") throw e; E.log("company: " + String(e && e.message || e).slice(0, 80)); P.er2 = 1; } if (P.er2) E.swBad = (E.swBad || 0) + 1; P.at = t0; P.co = P.er2 ? coNm(E) : w.co; P.seq = w.n; }
else { if (E.apiCo) await coSync(E); var c = coLabel(E.cos); if (!E.co0 && c) E.co0 = c.name; if (!c || !coSame(c.name, w.co)) { if (J.stream) await until(function () { return !E.pq.length; }, 30000, 40); await coScreen(E, w.co); if ((await openI(E, was)) !== "frame") throw "The window of String Query is gone"; if (E.fw.cid !== was) full = 1; } P.at = E.swAt || t0; P.co = coNm(E) || w.co; P.seq = w.n; }
} catch (e) { if (e === "stop" || E.stop) { E.stop = 0; E.frStop = 1; P.err = "stop"; } else P.err = e && e.noco ? { noco: e.noco } : String(e && e.message || e || "?").slice(0, 160); P.co = coNm(E); P.seq = w.n; if (!E.fw) { try { await openI(E); } catch (x) { } full = 1; } } continue;
}
await sleep(r.s === "run" ? 70 : 150);
}
}
function frBig(E) { var f = E.fw && E.fw.el, r; if (!f) return 2; if (E.fbS && E.fbS.f === f) return 1; r = f.getBoundingClientRect(); if (r.width > 1300 && r.height > 1300) return 2; var pa = f.parentElement; E.fbS = { f: f, c: f.getAttribute("style"), p: pa, q: pa && pa.getAttribute("style") }; if (pa) pa.style.setProperty("overflow", "hidden", "important"); [["width", "1440px"], ["height", "1800px"], ["min-width", "1440px"], ["min-height", "1800px"], ["max-width", "none"], ["max-height", "none"]].forEach(function (x) { f.style.setProperty(x[0], x[1], "important"); }); return 1; }
function frSmall(E) { var S = E.fbS; E.fbS = null; if (S && S.f) try { if (S.c == null) S.f.removeAttribute("style"); else S.f.setAttribute("style", S.c); if (S.p) { if (S.q == null) S.p.removeAttribute("style"); else S.p.setAttribute("style", S.q); } } catch (e) { } }
async function bigger(E) {
var w0 = W.innerWidth, h0 = W.innerHeight, m, ok; if (E.bigN || (E.par || {}).big) return false; E.bigN = 1; if (E.ch) { E.big = 1; await until(function () { return (E.par || {}).big; }, 6000, 40); } else { if (w0 >= 1000) return false; m = D0.querySelector("meta[name=viewport]"); if (!m) { m = D0.createElement("meta"); m.name = "viewport"; (D0.head || D0.documentElement).appendChild(m); } E.vpS = { m: m, c: m.getAttribute("content") }; m.setAttribute("content", "width=1440"); }
ok = await until(function () { return W.innerWidth > w0 + 150 || W.innerHeight > h0 + 150; }, 2500, 40); E.log("wide layout: " + (ok ? w0 + "x" + h0 + " → " + W.innerWidth + "x" + W.innerHeight : "not possible")); if (ok) await sleep(600); return !!ok;
}
function smaller(E) { if (E.vpS) { try { E.vpS.m.setAttribute("content", E.vpS.c || "width=device-width"); } catch (e) { } E.vpS = null; } }
function useQ(E, ans, name) {
var L = E.L, q = ans.q, R = ans.R || listIn(q.j), T; L.tp = mkTpl("i", q, [], { im: "", im2: "", p: [] }, { cols: [], sure: 0 }); L.tp.con = name; L.tp.cols = 0; if (!vowTp(L.tp)) throw "vWork's question holds a login key, so it is only used on the screen"; var Q = qObj(L.tp); L.g = pgSpec(Q.o); L.sc = codeOf(q.j); if (R) { L.lp = R.p; if (R.im) { L.im = R.im; L.im2 = R.im2 || L.im2 || ""; } } else if (!L.lp) L.lp = emptyList(q.j) || ["data"]; T = totPath(q.j); L.tt = T; L.ct = null;
if (!T) { var n = totalTxt(); if (n >= 0) netAll().some(function (r) { if (r.old || !r.done || !r.t || r === q || r.t.length > 5000) return false; var p = null; (r.j = r.j || pj(r.t)) && (function w(o, pp, d) { if (p || o == null || d > 4) return; if (prim(o)) { if (String(o) === String(n)) p = pp; return; } Object.keys(o).forEach(function (k) { w(o[k], pp.concat(k), d + 1); }); })(r.j, [], 0); if (!p) return false; L.ct = { tp: lite(mkTpl("i", r, [], { im: "", im2: "", p: [] }, { cols: [], sure: 0 })), p: p }; return true; }); }
return Q;
}
function compCols(el, heads) { var P = compColsL(el, heads), E = W.__biInvE, w = {}, n; if (P || !E || !E.dc || !E.dc.P) return P; heads.forEach(function (h) { if (h) w[nc(h)] = 1; }); n = E.dc.P.filter(function (p) { return w[nc(p[0])]; }).length; return n >= Math.max(3, Object.keys(w).length * 0.5) ? E.dc.P : null; }
function fkeys(arr) { var M = {}, P = [], add = function (f) { if (!M[nc(f)]) { M[nc(f)] = f; P.push(f); } }; arr.slice(0, 60).forEach(function (o) { (function w(x, p, d) { Object.keys(x).forEach(function (k) { var v = x[k]; if (prim(v) || arrP(v)) add(p + k); else if (v && !Array.isArray(v) && d < 3) w(v, p + k + ".", d + 1); }); })(o, "", 0); }); return { m: M, p: P }; }
var KH = null; function knownH(t) { if (!KH) { KH = {}; IHEADS.forEach(function (h) { KH[nc(h[0])] = h[0]; }); } return KH[nc(t)] || ""; }
function txOf(v, c) {
var n = 0, go = function (x, d) { if (x == null || typeof x === "boolean" || n++ > 60 || d > 7) return ""; if (typeof x === "string" || typeof x === "number") return String(x); if (typeof x === "function") { try { return go(x.call(c, { column: c, columnIndex: 0, rowIndex: 0 }, 0), d + 1); } catch (e) { return ""; } } if (Array.isArray(x)) return x.map(function (y) { return go(y, d + 1); }).join(""); var y = ["en_US", "en", "en-US", "defaultMessage", "children", "default", "value", "text", "title", "label"].filter(function (k) { try { return x[k] != null && x[k] !== ""; } catch (e) { return false; } })[0]; return go(y ? x[y] : x.props && (x.props.children || x.props.title || x.props.label || x.props.content), d + 1); };
return go(v, 0).replace(/\s+/g, " ").replace(/\s*[▲▼↑↓⇅]\s*$/, "").trim().slice(0, 80);
}
function colsLike(A, KS) {
var L = [], cnt = {}, p, T = {}, q, out = [], kn = 0, tn = 0, um = {}; if (!Array.isArray(A) || A.length < 3 || A.length > 600 || !A[0] || typeof A[0] !== "object") return null;
(function f(X, g, d) { X.slice(0, 600).forEach(function (x) { if (!x || typeof x !== "object" || Array.isArray(x)) return; var c = null; try { c = x.children; } catch (e) { } if (Array.isArray(c) && c.length && d < 4 && c[0] && typeof c[0] === "object" && !c[0].__v_isVNode && !c[0].$$typeof) f(c, txOf(x.title != null ? x.title : x.label, x), d + 1); else L.push([x, g]); }); })(A, "", 0); if (L.length < 6) return null;
var str = function (v) { return typeof v === "string" ? v : Array.isArray(v) && v.length && v.length < 4 && v.every(function (y) { return typeof y === "string"; }) ? v.join(".") : ""; }, ks = function (o) { try { return Object.keys(o).slice(0, 90); } catch (e) { return []; } }, get = function (o, k) { try { return o[k]; } catch (e) { return null; } };
L.slice(0, 200).forEach(function (x) { ks(x[0]).forEach(function (k) { var v = str(get(x[0], k)), f = v && v.length < 80 && KS.m[nc(v)]; if (f) { cnt[k] = cnt[k] || {}; cnt[k][f] = 1; } }); }); p = Object.keys(cnt).sort(function (a, b) { return Object.keys(cnt[b]).length - Object.keys(cnt[a]).length; })[0]; if (!p || Object.keys(cnt[p]).length < 8) return null;
L.slice(0, 200).forEach(function (x) { ks(x[0]).forEach(function (k) { if (k === p || /^(width|align|fixed|id|type|class|style|slot|field|prop|key|dataindex|colkey|sort|index)$/i.test(k)) return; var v = get(x[0], k), t = typeof v === "string" ? v.trim() : ""; if (!t || t.length > 80 || !/[A-Za-z]{2}|[\u4e00-\u9fff]/.test(t) || KS.m[nc(t)] === t) return; T[k] = T[k] || { n: 0, k: 0, d: {} }; T[k].n++; if (!T[k].d[t]) { T[k].d[t] = 1; if (knownH(t)) T[k].k++; } }); });
q = Object.keys(T).filter(function (k) { return Object.keys(T[k].d).length >= Math.min(6, L.length * 0.5); }).sort(function (a, b) { var v = function (k) { return T[k].k * 5 + Object.keys(T[k].d).length + (/title|label|name|header|text|desc|caption/i.test(k) ? 6 : 0); }; return v(b) - v(a); })[0];
L.forEach(function (x) { var o = x[0], f = KS.m[nc(str(get(o, p)))] || "", t = q ? txOf(get(o, q), o) : ""; if (!t) ["title", "label", "header", "headerName", "renderHeader", "customTitle", "titleRender", "name", "slots"].some(function (k) { var v = get(o, k); if (v == null || k === p) return false; t = txOf(k === "slots" ? v.header || v.title : v, o); return !!t; }); if (f && um[f]) return; if (f) um[f] = 1; if (!f && !t) return; if (t) { tn++; if (knownH(t)) kn++; } out.push([t, f, x[1] || ""]); }); var n = Object.keys(um).length;
return { P: out, n: n, tn: tn, kn: kn, s: kn * 5 + Math.min(tn, n) + n * 0.2 };
}
function eachList(fn, ms) {
var seen = new Set(), n = 0, t0 = Date.now(), ok = false, end = function () { return ok || n > 220000 || (n % 64 === 0 && Date.now() - t0 > ms); }, V3 = [], V2 = [], RF = [], rk = "";
var look = function (o, d) {
if (!o || typeof o !== "object" || d < 0 || end()) return; try { if (o.nodeType || o.window === o || o.__v_isVNode || o.$$typeof) return; } catch (e) { return; } if (seen.has(o)) return; seen.add(o); n++; var K;
if (Array.isArray(o)) { if (o.length > 1 && o[0] && typeof o[0] === "object") { if (fn(o)) { ok = true; return; } } if (o.length < 60) o.forEach(function (x) { if (x && typeof x === "object") look(x, d - 1); }); return; }
try { if (o.__v_isRef) return look(o.value, d); K = Object.keys(o); } catch (e) { return; } if (K.length > 500) return; K.forEach(function (k) { var v; if (/^[_$]/.test(k) && k !== "_data" && k !== "_props") return; try { v = o[k]; } catch (e) { return; } if (v && typeof v === "object") look(v, d - 1); });
}, tbl = function (x) { if (x) ["getTableColumn", "getColumns", "getTableColumns"].forEach(function (m) { try { if (typeof x[m] === "function") look(x[m](), 2); } catch (e) { } }); };
docs().forEach(function (d) { var A = d.querySelectorAll("*"), i, e, k; for (i = 0; i < A.length; i++) { e = A[i]; if (e._vnode) V3.push(e._vnode); if (e.__vue_app__ && e.__vue_app__._instance) V3.push(e.__vue_app__._instance.subTree); if (e.__vue__) V2.push(e.__vue__.$root || e.__vue__); if (rk ? e[rk] : i < 4000) { if (!rk) { k = Object.keys(e).filter(function (q) { return /^__react(Fiber|InternalInstance|Container)\$/.test(q); })[0]; if (k) rk = k; } if (rk && e[rk]) RF.push(e[rk]); } } });
var st = V3.slice().reverse(), v, c, m, q; while (st.length && !end()) { v = st.pop(); if (!v || typeof v !== "object") continue; if (Array.isArray(v)) { for (q = v.length - 1; q >= 0; q--) if (v[q] && typeof v[q] === "object") st.push(v[q]); continue; } if (seen.has(v)) continue; seen.add(v); n++; c = v.component; if (Array.isArray(v.children)) st.push(v.children); if (v.suspense) st.push(v.suspense.activeBranch); if (c && !seen.has(c)) { seen.add(c); if (c.subTree) st.push(c.subTree); [c.props, c.setupState, c.data, c.exposed, c.attrs].forEach(function (x) { look(x, 4); }); look(c.ctx, 2); tbl(c.exposed || c.proxy); } }
st = V2; while (st.length && !end()) { v = st.pop(); if (!v || seen.has(v)) continue; seen.add(v); n++; (v.$children || []).forEach(function (x) { st.push(x); }); [v._data, v._props, v.$attrs].forEach(function (x) { look(x, 4); }); try { Object.keys(v._computedWatchers || {}).forEach(function (k) { look(v._computedWatchers[k].value, 3); }); Object.keys(v).forEach(function (k) { if (!/^[_$]/.test(k)) look(v[k], 4); }); } catch (e) { } tbl(v); }
st = RF; while (st.length && !end()) { v = st.pop(); if (!v || typeof v !== "object" || seen.has(v)) continue; seen.add(v); n++; [v.sibling, v.child, v.return, v.current].forEach(function (x) { if (x) st.push(x); }); look(v.memoizedProps, 3); m = v.memoizedState; for (q = 0; m && typeof m === "object" && q < 80; q++) { look(m.memoizedState, 3); if (!("next" in m)) { look(m, 3); break; } m = m.next; } try { if (v.stateNode && !v.stateNode.nodeType && v.stateNode.state) look(v.stateNode.state, 3); } catch (e) { } }
var js = function (r) { if (r.done && r.t && r.t.length < 3e6) { r.j = r.j || pj(r.t); look(r.j, 7); } }; netAll().forEach(function (r) { if (!end()) js(r); });
[W.localStorage, W.sessionStorage].forEach(function (S) { try { for (var i = 0; i < S.length && !end(); i++) { var x = S.getItem(S.key(i)); if (x && x.length > 200 && x.length < 2e6 && /^\s*[\[{]/.test(x) && S.key(i) !== "__biinv") look(pj(x), 7); } } catch (e) { } });
return n;
}
function wordList(A) {
if (A.length < 2 || A.length > 80 || !A[0] || typeof A[0] !== "object") return null; var out1 = null, K; try { K = Object.keys(A[0]).slice(0, 40); } catch (e) { return null; }
K.forEach(function (lk) { if (typeof A[0][lk] !== "string") return; ["st", "bg", "at", "cat"].forEach(function (kd) { var w = {}, n = 0; IHW[kd].forEach(function (x) { w[nc(x)] = 1; }); A.forEach(function (x) { if (x && typeof x[lk] === "string" && w[nc(x[lk])]) n++; }); if (n < (kd === "bg" || kd === "cat" ? 2 : 3) || n < A.length * 0.4) return; K.forEach(function (vk) { var M = {}, bad = 0; if (vk === lk || /sort|order|index|seq|parent|level/i.test(vk)) return; A.forEach(function (x) { var v = x && x[vk]; if (v == null || typeof v === "object" || v === "" || typeof x[lk] !== "string" || (M[v] != null && M[v] !== x[lk])) { bad = 1; return; } M[String(v)] = x[lk].trim(); }); if (!bad && Object.keys(M).length === A.length) { out1 = out1 || {}; (out1[kd] = out1[kd] || []).push(M); } }); }); }); return out1;
}
function deepCols(E, arr, ms) {
var KS = fkeys(arr), best = null, ord = null, DL = E.dl = E.dl || {}, t0 = Date.now(), skip = arr[0], n = 0; try { n = eachList(function (A) { if (A[0] === skip) return false; var w = wordList(A), c; if (w) Object.keys(w).forEach(function (k) { DL[k] = (DL[k] || []).concat(w[k]).slice(-12); }); c = colsLike(A, KS); if (!c) return false; if (c.tn < c.n * 0.6) { if (!ord || c.n > ord.length) ord = c.P.map(function (p) { return p[1]; }).filter(Boolean); return false; } if (!best || c.s > best.s) best = c; return c.kn >= 40 && c.n >= 40 && Object.keys(DL).length > 1; }, ms || 2500); } catch (e) { E.log("lists of the page: " + String(e && e.message || e).slice(0, 80)); }
E.log("columns in the page: " + (best ? best.n + " fields, " + best.kn + " known headings" : "none") + (ord ? " · order of " + ord.length : "") + " · " + n + " parts, " + (Date.now() - t0) + " ms"); return { P: best && best.n >= 8 && best.kn >= 8 ? best.P : null, ord: ord, kn: best ? best.kn : 0 };
}
function gridAt(arr, ims) {
var res = null, S = {}, ck = function (e, d) { var n = []; (function w(b) { [].forEach.call(b.children, function (c) { var k = d.filter(function (h) { return c.contains(h.e); }).length; if (k > 1) return w(c); var t = txt(c).replace(/\s*[▲▼↑↓⇅]\s*$/, "").trim(), r = c.getBoundingClientRect(); if (t && t.length < 60 && r.width > 8) n.push({ t: t, l: r.left, r: r.right, b: r.bottom }); }); })(e); return n; }; (arr || []).slice(0, 300).forEach(function (o) { ims.forEach(function (k) { if (o[k] != null) S[String(o[k]).trim()] = 1; }); });
docs().some(function (d) {
var H = [], tw = d.createTreeWalker(d.body, 4, null), x, N = 0, G = [], best; while ((x = tw.nextNode()) && N++ < 90000) { var s = x.nodeValue, e; if (!s || s.length > 60 || !knownH(s.replace(/\s*[▲▼↑↓⇅]\s*$/, "").trim())) continue; e = x.parentElement; if (!e || !vis(e)) continue; var r = e.getBoundingClientRect(); H.push({ e: e, h: knownH(s.trim()), y: r.top + r.height / 2 }); }
H.sort(function (a, b) { return a.y - b.y; }); H.forEach(function (h) { var g = G[G.length - 1]; if (g && h.y - g[g.length - 1].y < 9) g.push(h); else G.push([h]); }); G = G.filter(function (g) { var u = {}; g.forEach(function (h) { u[h.h] = 1; }); g.u = Object.keys(u).length; return g.u >= 5 && u.IMEI; }).sort(function (a, b) { return b.u - a.u; }); best = G[0]; if (!best) return false;
var hc = best[0].e; while (hc && !best.every(function (h) { return hc.contains(h.e); })) hc = hc.parentElement; if (!hc) return false; var C = ck(hc, best).sort(function (a, b) { return a.l - b.l; }); if (C.length < 5) return false; var hb = Math.max.apply(null, C.map(function (c) { return c.b; })), A = [], t = hc, ic = C.findIndex(function (c) { return /^imei\s*1?$/i.test(c.t); }), D = { heads: C.map(function (c) { return c.t; }), groups: C.map(function () { return ""; }), rows: [], t: hc, trs: [], grid: 1 };
tw = d.createTreeWalker(d.body, 4, null); N = 0; while ((x = tw.nextNode()) && N++ < 140000) { s = String(x.nodeValue || "").replace(/\s/g, ""); if (s.length < 6 || s.length > 20 || !(S[s] || (!arr && isNo(s)) || (s.indexOf("*") > 2 && Object.keys(S).slice(0, 120).some(function (y) { return maskEq(s, y); })))) continue; e = x.parentElement; r = e.getBoundingClientRect(); if (r.width < 2 || r.top + r.height / 2 < hb - 2 || r.left + r.width / 2 < C[ic].l - 2 || r.left + r.width / 2 > C[ic].r + 2) continue; A.push({ e: e, y: r.top + r.height / 2 }); } res = D; if (!A.length || ic < 0) return true;
A.sort(function (a, b) { return a.y - b.y; }); A = A.filter(function (a, i) { return !i || a.y - A[i - 1].y > 6; }); while (t && !A.every(function (a) { return t.contains(a.e); })) t = t.parentElement; D.t = t || hc; var hh = A.length > 1 ? A.reduce(function (m, a, i) { return i ? Math.min(m, a.y - A[i - 1].y) : m; }, 1e4) : 60; hh = Math.max(12, Math.min(hh, 200)) / 2; D.rows = A.map(function () { return C.map(function () { return ""; }); });
tw = d.createTreeWalker(D.t, 4, null); N = 0; while ((x = tw.nextNode()) && N++ < 60000) { s = String(x.nodeValue || "").replace(/\s+/g, " ").trim(); if (!s) continue; e = x.parentElement; if (hc.contains(e)) continue; r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue; var y = r.top + r.height / 2, xx = r.left + Math.min(r.width, 40) / 2, ri = -1, lo = 0, hi = A.length - 1; while (lo <= hi) { var md = (lo + hi) >> 1; if (Math.abs(A[md].y - y) < hh) { ri = md; break; } if (A[md].y < y) lo = md + 1; else hi = md - 1; } if (ri < 0) continue; var ci = C.findIndex(function (c) { return xx >= c.l - 1 && xx < c.r + 1; }); if (ci >= 0) D.rows[ri][ci] += (D.rows[ri][ci] ? " " : "") + s; } return true;
}); return res;
}
async function gridWide(arr, ims) {
var D = gridAt(arr, ims), sc, W0, x, n, l0; if (!D || !D.rows.length) return D; sc = [].concat([].slice.call(D.t.querySelectorAll("div")), D.t).filter(function (e) { return e.scrollWidth > e.clientWidth + 40 && e.clientWidth > 120 && /auto|scroll|hidden/.test(getComputedStyle(e).overflowX); }).sort(function (a, b) { return b.scrollWidth - a.scrollWidth; })[0]; if (!sc) return D; W0 = sc.scrollWidth; l0 = sc.scrollLeft;
var ii = D.heads.findIndex(function (h) { return /^imei\s*1?$/i.test(h); }), have = {}, by = {}; if (D.heads.length >= IHEADS.length || W0 / Math.max(1, D.heads.length) < 190) return D; D.heads.forEach(function (h) { have[nc(h)] = 1; }); D.rows.forEach(function (r) { by[r[ii]] = r; });
for (x = 0, n = 0; n < 40 && x < W0; n++) { x += Math.max(160, sc.clientWidth * 0.7); sc.scrollLeft = x; try { sc.dispatchEvent(new Event("scroll", { bubbles: true })); } catch (e) { } await sleep(90); var G = gridAt(arr, ims); if (!G || !G.rows.length) continue; var gi = G.heads.findIndex(function (h) { return /^imei\s*1?$/i.test(h); }); G.heads.forEach(function (h, c) { if (have[nc(h)]) return; have[nc(h)] = 1; D.heads.push(h); D.groups.push(""); D.rows.forEach(function (r) { r.push(""); }); G.rows.forEach(function (g) { var r = by[g[gi]]; if (r) r[D.heads.length - 1] = g[c]; }); }); } sc.scrollLeft = l0; return D;
}
function seenT(D) { var t = tabEl(), F = t ? flatRead(t) : null; return "table: " + (t ? (cls(t).split(/\s+/).slice(0, 3).join(".") || t.tagName) + ", " + F.heads.filter(Boolean).length + " headings, " + F.rows.length + " rows" : "none") + (D ? " · by places: " + D.heads.length + " headings, " + D.rows.length + " rows" : "") + " · th " + qa("th").length + " · canvas " + qa("canvas").filter(vis).length + " · window " + W.innerWidth + "x" + W.innerHeight + " · " + D0.getElementsByTagName("*").length + " elements"; }
function imFix(E, D, R) {
var ii = D.heads.findIndex(function (h) { return (RPX ? RPX.key : /^imei\s*1?$/i).test(h); }), C = [], A = R.arr.slice(0, 200), c = {}, b; if (ii < 0) return true; D.rows.slice(0, 40).forEach(function (r) { var s = String(r[ii] || "").replace(/\s/g, "").toUpperCase(); if (s) C.push(s); }); if (!C.length) return false; A.slice(0, 20).concat([{}]).forEach(function (o) { Object.keys(o).forEach(function (k) { if (prim(o[k]) && String(o[k]).length > 3) c[k] = 0; }); }); c[R.im] = 0; Object.keys(c).forEach(function (k) { c[k] = A.filter(function (o) { var v = String(o[k] == null ? "" : o[k]).trim().toUpperCase(); return v && C.some(function (s) { return s === v || (s.indexOf("*") > 2 && maskEq(s, v)); }); }).length; });
if (c[R.im]) return true; if (RPX) return false; b = Object.keys(c).filter(function (k) { return c[k] && A.some(function (o) { return isNo(o[k]); }); }).sort(function (x, y) { return c[y] - c[x]; })[0]; if (!b) return false; E.log("IMEI field: " + b + " (not " + R.im + ")"); R.im2 = R.im; R.im = b; E.L.im = b; E.L.im2 = R.im2; return true;
}
async function colsFrom(E, R, ms) {
var L = E.L, D = null, t, n = 0; if (!R || !R.arr.length) return false; if (!E.dc || (!E.dc.P && Date.now() - E.dc.at > 1500 && (E.dcMs || 0) < 7000)) { n = Date.now(); E.dc = RPX ? { P: null } : deepCols(E, R.arr); E.dc.at = Date.now(); E.dcMs = (E.dcMs || 0) + E.dc.at - n; n = 0; }
var ims = [R.im, R.im2].concat(Object.keys(R.arr[0]).filter(function (k) { return isNo(R.arr[0][k]); })).filter(function (k, i, a) { return k && a.indexOf(k) === i; });
await until(function () { t = tabEl(); D = t ? tabRead(t) : null; if (D && D.rows.length && imFix(E, D, R)) { D.t = t; return D; } D = null; if (!RPX && n++ % 10 === 9) { D = gridAt(R.arr, ims); if (D && D.rows.length && imFix(E, D, R)) return D; D = null; } return null; }, ms || 2600, 60); if (!D && !RPX) { D = gridAt(R.arr, ims); if (D && !(D.rows.length && imFix(E, D, R))) { E.gh = D.heads; D = null; } } if (!D || !D.rows.length) return false;
if (D.grid) { D = await gridWide(R.arr, ims); if (!D || !D.rows.length) return false; } D.raw = D.rows.length; D.ix = D.rows.map(function (r, i) { return i; }); D.groups = D.groups || D.heads.map(function () { return ""; }); if (!D.grid) D = await wideRead(D); var LC = (RPX ? learnColsX : learnCols)(D.t, D, { arr: R.arr, im: R.im, im2: R.im2 }, { cols: L.cb && L.cb.w ? [] : L.cols || [] }); if (LC.cols.filter(function (c) { return c[1]; }).length < 4) return false;
if (!RPX) sureCols(E, LC, D, R); mergeCols(E, LC.cols, "table"); extraCols(E, D, R.arr, R.im); if (!RPX) { if (L.cols.length < 40) moreCols(E, R); codeWords(E, R.arr); } if (!E.tabN) E.log("headings from the table on the screen" + (D.grid ? " (by places)" : "") + ": " + L.cols.length); E.tabN = 1; return true;
}
function sureCols(E, LC, D, R) {
if (LC.sure) return; var KS = fkeys(R.arr), ok = {}, weak = [], hv = {}, hn = {}, by = {}, ii = D.heads.findIndex(function (h) { return /^imei\s*1?$/i.test(h); }), cx = function (c) { return D.heads.findIndex(function (h) { return nc(h) === nc(c[0]); }); }, seen = function (ci) { return ci >= 0 && D.rows.some(function (r) { var s = String(r[ci] || "").trim(); return s && s !== "-" && s !== "--"; }); };
LC.cols.forEach(function (c, i) { if (c[1] && seen(cx(c))) { ok[c[1]] = 1; hv[KS.p.indexOf(c[1])] = c[0]; } else weak.push(i); }); if (!weak.length) return; delete hv[-1]; R.arr.forEach(function (o) { by[String(o[R.im]).trim()] = o; });
var fit = function (f, ci) {
var M = {}, bad = 0, n = 0, dt = 0; D.rows.forEach(function (r) { var o = by[String(r[ii] || "").replace(/\s/g, "")], sh = String(r[ci] || "").trim(), v; if (!o) return; v = at(o, pathOf(f, o)); v = v == null ? "" : String(v).trim(); if (sh === "-" || sh === "--") sh = ""; if (!v !== !sh || (M[v] != null && M[v] !== sh)) { bad++; return; } if (v) { M[v] = sh; n++; if (/^\d{4}[-\/]\d|^1[5-9]\d{11}$/.test(v)) dt++; } }); return bad ? null : dt || Object.keys(M).length > 60 || Object.keys(M).every(function (v) { return M[v] === v; }) ? 0 : n ? M : 0; };
var H = byNames(E, R, KS, weak.map(function (i) { return LC.cols[i][0]; }), hv); H.c.forEach(function (x) { hn[nc(x[1])] = x; });
weak.forEach(function (i) { var c = LC.cols[i], x = hn[nc(c[0])], ci = cx(c), M; if (x && !hv[x[0]] && (M = seen(ci) && ii >= 0 ? fit(KS.p[x[0]], ci) : 0) !== null) { c[1] = KS.p[x[0]]; c[2] = ""; c[3] = M || x[3] || 0; } else if (c[1] && (ok[c[1]] || (x && !hv[x[0]]))) c[1] = ""; });
}
function moreCols(E, R) {
var L = E.L, KS = fkeys(R.arr), hv = {}, hd = {}, n = 0, P, od = {}; if (E.SP && (E.B.length || E.b0)) return; L.cols.forEach(function (c) { hd[nc(c[0])] = 1; if (c[1]) hv[KS.p.indexOf(c[1])] = c[0]; }); delete hv[-1]; P = E.dc && E.dc.P ? E.dc.P.map(function (p) { return [p[0], p[1], "", 0]; }) : byNames(E, R, KS, null, hv).c.map(function (x) { return [x[1], KS.p[x[0]], "", x[3] || 0, x[2]]; });
P.forEach(function (c) { var i = KS.p.indexOf(c[1]); if (!c[0] || i < 0 || hv[i] || hd[nc(c[0])]) return; hv[i] = c[0]; hd[nc(c[0])] = 1; if (c[4] != null && c[4] >= 0.8) c.length = 4; L.cols.push(c); n++; }); if (!n) return; E.log(n + " more headings than vWork's table shows"); IHEADS.forEach(function (h, i) { od[nc(h[0])] = i + 1; }); if (L.cols.every(function (c) { return od[nc(c[0])]; })) L.cols.sort(function (a, b) { return od[nc(a[0])] - od[nc(b[0])]; });
}
function byNames(E, R, KS, heads, have) { var A = R.arr.slice(0, 400), f = R.flt ? E.f || {} : {}, one = function (k) { return has(f[k]) ? spanOf(f[k]) : null; }; return headsBy(KS.p, KS.p.map(function (k) { var p = pathOf(k, A[0]); return A.map(function (o) { var v = at(o, p); return v == null ? "" : Array.isArray(v) ? v.join(", ") : String(v); }); }), { im: KS.p.indexOf(E.L.im), co: E.now || "", heads: heads, have: have, st: (f.status || []).map(function (x) { return typeof x === "string" ? x : x.l; }), act: one("act"), sale: one("sale") }, (E.job.icols || {}).c); }
function codeWords(E, arr) {
var L = E.L; L.cols.forEach(function (c) { var kd = { businessstatus: "st", backgroundstatus: "bg", salesareatype: "at", category: "cat" }[nc(c[0])], D = {}, p; if (!kd || !c[1] || !arr.length) return; p = pathOf(c[1], arr[0]); arr.slice(0, 3000).forEach(function (o) { var v = at(o, p); if (v != null && v !== "" && prim(v)) D[String(v).trim()] = 1; }); D = Object.keys(D); if (!D.length || D.length > 40 || D.every(function (v) { return IHW[kd].some(function (w) { return nc(w) === nc(v); }); })) return; if (D.every(function (v) { return c[3] && c[3][v] != null; })) return;
var O = { st: "status", bg: "bg", at: "atype", cat: "category" }[kd], M = {}, C = ((E.dl || {})[kd] || []).slice(), q, cov = function (m) { return D.filter(function (v) { return m[v] != null; }).length; }; (function w(A) { (A || []).forEach(function (x) { if (x.v != null && prim(x.v)) M[String(x.v)] = x.l; if (x.c) w(x.c); }); })(L.opt[O]); var LL = (E.lists[E.now] || {})[O]; if (LL && !L.opt[O]) LL.forEach(function (x) { if (x.v != null && prim(x.v)) M[String(x.v)] = x.l; }); var Fm = (L.F[O] || {}).map; if (Fm) Object.keys(Fm).forEach(function (l) { var w = IHW[kd].filter(function (y) { return nrm(y) === l; })[0]; if (w && Fm[l] != null && prim(Fm[l])) M[String(Fm[l])] = w; }); if (Object.keys(M).length) C.push(M);
q = C.filter(function (m) { return cov(m) && !(c[3] && Object.keys(c[3]).some(function (v) { return m[v] != null && nc(m[v]) !== nc(c[3][v]); })); }).sort(function (x, y) { return cov(y) - cov(x); })[0]; if (q && (cov(q) === D.length || Object.keys(q).length > 3)) c[3] = Object.assign({}, q, c[3] || {});
});
}
function headsOf(E, R) {
var L = E.L, arr = R.arr, KS = fkeys(arr), C = [], by = "", hv = {}, S = E.job.icols || {}, H, dc = E.dc && E.dc.P;
if (!RPX && S.im && KS.m[nc(S.im)] && S.im !== L.im && arr.some(function (o) { return isNo(o[S.im]); })) { L.im2 = L.im; L.im = R.im = S.im; } if (dc) { C = dc.map(function (p) { return [p[0], p[1] || "", "", 0]; }).filter(function (c) { return c[0] && !/^(#|no\.?|seq|operation|action|select(ion)?)$/i.test(c[0]); }); by = "the page's list of columns"; } if (RPX && !C.length) return false;
C = C.filter(function (c, i) { return C.findIndex(function (x) { return nc(x[0]) === nc(c[0]); }) === i; }); C.forEach(function (c) { if (c[1]) hv[KS.p.indexOf(c[1])] = c[0]; }); delete hv[-1]; H = byNames(E, R, KS, C.length > 30 ? C.map(function (c) { return c[0]; }) : E.gh && E.gh.length > 30 ? E.gh : null, hv);
var hn = {}; H.c.forEach(function (x) { hn[nc(x[1])] = x; }); if (C.length > 30) C.forEach(function (c) { var x = hn[nc(c[0])]; if (x && !c[1]) { c[1] = KS.p[x[0]]; c[4] = x[2]; } if (x && x[3] && !c[3]) c[3] = x[3]; });
else { var C0 = {}; C.forEach(function (c) { C0[nc(c[0])] = c; }); C = H.c.map(function (x) { var c = C0[nc(x[1])]; return c ? [c[0], c[1], c[2], c[3] || x[3]] : [x[1], KS.p[x[0]], "", x[3] || 0, x[2]]; }).concat(H.rest.filter(function (x) { return x[2]; }).map(function (x) { return [x[1], KS.p[x[0]], "", 0, 1]; })); by = (by ? by + ", the rest by names" : "the names and values of the fields") + (H.ic ? " and the IMEI search engine" : ""); if (H.miss.length) E.log("no field for: " + H.miss.join(", ")); }
if (!C.length) return false; mergeCols(E, C, by, dc ? 0 : 1); codeWords(E, arr); E.log("headings from " + by + ": " + C.length + " · fields: " + KS.p.join(",").slice(0, 1500)); return true;
}
async function colsBig(E, R) {
if (!R || !R.arr.length) return false; if (RPX) { if (await colsFrom(E, R)) return true; if (!(await bigger(E))) return false; return colsFrom(E, R); }
var t0 = Date.now(), L = E.L, cnt = function () { return D0.getElementsByTagName("*").length; }, n0, n1; if (await colsFrom(E, R)) return true; E.log(seenT(gridAt(R.arr, [R.im])));
if (E.dc && E.dc.P) return headsOf(E, R);
for (n0 = -1, n1 = cnt(); (n1 !== n0 || busy2()) && Date.now() - t0 < 15000;) { E.say("Waiting until vWork has drawn its table…"); if (await colsFrom(E, R, 1200)) return true; if (E.dc && E.dc.P) return headsOf(E, R); n0 = n1; n1 = cnt(); }
if (await bigger(E)) { E.dc = null; if (await colsFrom(E, R, 4000)) return true; E.log(seenT(null)); } E.noTab = 1; return (L.cols || []).length ? true : headsOf(E, R);
}
function extraCols(E, D, arr, im) {
var L = E.L, ii = D.heads.findIndex(function (h) { return (RPX ? RPX.key : /^imei\s*1?$/i).test(h); }), by = {}, prs = [], ks = {}, used = {}; if (!arr.length || !L.cols) return; var ip = pathOf(im, arr[0]); arr.forEach(function (o) { by[String(at(o, ip))] = o; }); D.rows.forEach(function (r, i) { var o = ii >= 0 ? by[String(r[ii]).trim()] : arr[i]; if (o) prs.push([r, o]); }); if (!prs.length) return;
arr.slice(0, 40).forEach(function (o) { Object.keys(o).forEach(function (k) { if (prim(o[k])) ks[k] = [k]; else if (o[k] && !Array.isArray(o[k])) Object.keys(o[k]).forEach(function (q) { if (prim(o[k][q])) ks[k + "." + q] = [k, q]; }); }); }); L.cols.forEach(function (c) { if (c[1]) used[c[1]] = 1; });
L.cols.forEach(function (c) {
if (c[1]) return; var ci = D.heads.findIndex(function (h) { return nc(h) === nc(c[0]); }), hw = words(c[0]).filter(function (w) { return w.length > 1; }), C = []; if (ci < 0) return;
Object.keys(ks).forEach(function (k) { if (used[k]) return; var M = {}, B = {}, ok = 1, n = 0, d = 0, kw = words(k), nm = hw.filter(function (w) { return kw.some(function (x) { return x === w || (w.length > 3 && x.indexOf(w.slice(0, 5)) === 0); }); }).length; prs.some(function (p) { var sh = String(p[0][ci] || "").trim(), raw = at(p[1], ks[k]), r = raw == null ? "" : String(raw).trim(); if (sh === "-" || sh === "--") sh = ""; if (r === "" && sh === "") return false; if (r === "" || (M[r] !== undefined && M[r] !== sh)) { ok = 0; return true; } if (M[r] === undefined) { M[r] = sh; if (!B[sh]) { B[sh] = 1; d++; } } n++; return false; }); if (ok && n && Object.keys(M).length <= 60 && (nm || d > 2)) C.push({ k: k, M: M, s: nm * 2 + Math.min(d, 4) * 1.5 }); });
C.sort(function (a, b) { return b.s - a.s; }); if (!C[0] || (C[1] && C[1].s === C[0].s && !C[0].s)) return; c[1] = C[0].k; used[c[1]] = 1; var same = Object.keys(C[0].M).every(function (r) { return r === C[0].M[r]; }); if (!same) c[3] = C[0].M;
});
}
function mergeCols(E, C, by, weak) {
var L = E.L, old = L.cols || [], on = E.SP && (E.B.length || E.b0) && !RPX; C = C.filter(function (c) { return c[0] && !/^(#|no\.?|operation|action)$/i.test(c[0]); }).map(function (c) { var x = [c[0], c[1] || "", c[2] || "", c[3] || 0]; if (c[4] != null && c[4] < 0.8) x[4] = c[4]; return x; }); if (!old.length || (!weak && L.cb && L.cb.w && !on)) { L.cols = C; L.cb = { by: by || "table", w: weak ? 1 : 0 }; return; }
if (!weak && L.cb && L.cb.w) { E.nx = { c: C, by: by || "table" }; return; }
C.forEach(function (c) { var o = old.filter(function (x) { return nc(x[0]) === nc(c[0]); })[0]; if (!o) { if (!on) old.push(c); return; } if (!o[1]) { o[1] = c[1]; o[2] = o[2] || c[2]; o[3] = o[3] || c[3]; } else if (o[1] === c[1]) { if (!o[2]) o[2] = c[2]; if (c[3]) o[3] = Object.assign({}, o[3] || {}, c[3]); } }); L.cols = old;
}
function aftr(E, k) {
E.aft = E.aft || {}; if (!E.aft[k]) { E.aft[k] = E.f[k]; E.log("after reading: " + k); probe(E, "after " + k); E.say("vWork didn't take “" + FK[k].lab + "”, so the rows are read without it and the BI app keeps only the wanted ones…"); } E.f = Object.assign({}, E.f); delete E.f[k];
}
async function train(E, name, keys, all) {
var L = E.L, ans, PK = [], i, k, f = E.f, W0 = keys.slice(), miss; E.scr = 1; await scrCo(E, name); await toRep(E); await resetAll(E);
if (!L.o0) { L.demo0 = RPX ? 0 : /demo\s*phone\s*included/i.test(boxText(fBox("product")) || "") ? 1 : 0; for (i = 0; i < 3; i++) { ans = await pressQuery(E, "First look at the report of " + name + "…"); if (!ans.bad) break; await sleep(500 + 700 * i); } if (ans.D) throw "blind"; if (ans.q) { L.o0 = clone(useQ(E, ans, name).o); if (ans.R) await colsBig(E, ans.R); E.base = { co: name, t: L.tt ? +at(ans.q.j, L.tt) : totalTxt() }; } else E.log("no query without filters: " + String(ans.bad || "").slice(0, 80)); }
keys = keys.filter(function (x) { return x !== "demo" && x !== "codes"; }); for (i = 0; i < keys.length; i++) { k = keys[i]; try { PK.push(await setOne(E, k, FK[k].t === "date" ? (all && has(f[k]) ? { a: spanOf(f[k])[0], b: spanOf(f[k])[1] } : null) : f[k], all)); } catch (e) { if (!(e && e.after)) throw e; aftr(E, e.after); } } if (RPX) probe(E, "set");
if (W0.indexOf("demo") >= 0) { var s0 = /demo\s*phone\s*included/i.test(boxText(fBox("product")) || ""), s1 = await setDemo(E, !s0); if (s1 === !s0) PK.push({ k: "demo", from: s0, to: s1 }); else E.log("demo tick not found"); }
if (W0.indexOf("codes") >= 0) { var sb = repB(), cs = (f.codes || []).slice(0, 2); if (cs.length < 2) cs = cs.concat(["860000000000001", "860000000000019"]).slice(0, 2); PK.push({ k: "codes", text: cs.join(",") }); setInput(sb, cs.join(",")); }
if (!PK.length) return; ans = await pressQuery(E, "Checking how vWork takes " + (PK.length > 1 ? "these filters" : "this filter") + "…"); if (!ans.q) throw ans.bad ? "vWork says “" + String(ans.bad).slice(0, 110) + "”" : "vWork's answer couldn't be read"; if (!L.tp || !L.o0) { L.o1 = clone(useQ(E, ans, name).o); PK.forEach(function (x) { if (x.k === "demo" && !L.o0) L.demo0 = x.to ? 1 : 0; }); } if (ans.R && !(L.cols && L.cols.length)) await colsBig(E, ans.R); else if (ans.R && !RPX && L.cb && L.cb.w) await colsFrom(E, ans.R);
var got = learnF(E, ans.q, PK); miss = PK.map(function (x) { return x.k; }).filter(function (x) { return got.indexOf(x) < 0; }); if (miss.length) E.log("not learned: " + miss.join(",")); E.lastAns = ans; E.dirty = 1; return got;
}
async function fetchList(E, k, cx) {
var L = E.L, S = L.src[k], nm = E.now || "*", C = E.lists[nm] = E.lists[nm] || {}; if (C[k]) return C[k]; if (!S || (!S.vk && !RPX)) return null; var Q = qObj(S.tp), g = pgSpec(Q.o), z = 1000, A = [], H = await hdrsFor(E, S.tp, cx), ask = async function (n) { var o = clone(Q.o), r, j, i; cxPut(o, Q.w, cx); if (g) setPg(o, g, n, z); for (i = 0; i < 3; i++) { r = await E.EN.ask(mkRq(S.tp, Q.w, o, H)); j = r.st === 200 ? pj(r.t) : null; if (j && Array.isArray(at(j, S.lp))) return { a: at(j, S.lp), t: totalIn(j) }; if (n === 0 && z > g.own && g) { z = z > 200 ? 200 : z > 100 ? 100 : g.own; setPg(o, g, n, z); } await sleep(250); } throw "list " + k; };
var a = await ask(0), T = a.t, P1 = []; A[0] = a.a; if (g && T > a.a.length && a.a.length) { z = Math.min(z, a.a.length); var nP = Math.min(400, Math.ceil(T / z)), ns = []; for (var i = 1; i < nP; i++) ns.push(i); await pool(ns, 6, async function (n) { A[n] = (await ask(n)).a; }); } else if (g && T < 0) for (i = 1; i < 200 && A[i - 1].length >= z; i++) A[i] = (await ask(i)).a; C[k] = conv([].concat.apply([], A), S); return C[k];
}
async function firstPage(E, cx, o) {
var L = E.L, g = L.g, Z = E.z ? [E.z] : L.z ? [L.z, 1000] : [5000, 2000, 1000, 500, 200, 100], i, a, er = "", lim, n; if (!g) { a = await ask1(E, cx, o, 0, 0); if (a.ok && a.t >= 0 && a.t <= a.arr.length) { E.z = a.arr.length || 1; return a; } throw "nopage"; } if (Z.indexOf(g.own) < 0) Z.push(g.own);
for (i = 0; i < Z.length && i < 9; i++) {
a = await ask1(E, cx, o, 0, Z[i]); if (/^(429|50[0234])$/.test(a.st)) { await sleep(700); a = await ask1(E, cx, o, 0, Z[i]); }
if (a.ok) { n = a.arr.length; if (n < Z[i] && a.t > n) { if (!n) { er = "empty page"; continue; } E.z = n; } else if (n > Z[i]) { E.z = n; } else E.z = Z[i]; if (a.ms > 9000 && E.z > 1000 && !L.z) E.z = 1000; if (n >= Math.min(E.z, 100) || E.z <= g.own) L.z = E.z; if (E.z < n) { a.arr = a.arr.slice(0, E.z); a.cut = 1; } return a; }
er = a.msg || "http " + a.st; lim = limitOf(er); if (lim >= g.own && lim < Z[i] && Z.indexOf(lim) < 0) Z.splice(i + 1, 0, lim);
} throw "page: " + String(er).slice(0, 90);
}
async function hdrsOn(E) {
var L = E.L, sb, q, ok = function () { return !liveHdrs(L.tp).miss.length; }; if (RPX || !L.tp || ok() || (await until(ok, 700, 35)) || !onRep("i")) return; sb = repBox("i"); q = sb && qBtn(sb); if (!q) return; clickEv(q); await until(ok, 4000, 30);
}
async function directQ(E, name) {
var L = E.L, cx = await goCo(E, name), c, t, a, pr = 0, bad, k, same = 0; if (!cx) throw "company"; await hdrsOn(E); if (!L.tp || !L.lp || !(L.o0 || L.o1)) throw { learn: ["base"] }; c = compose(E, E.f, cx);
for (t = 0; t < 4 && c.miss.length; t++) { k = c.miss.filter(function (x) { return L.F[x] && L.src[x] && L.src[x].vk && !((E.lists[E.now] || {})[x]); })[0]; if (!k) break; E.say("Reading vWork's list “" + FK[k].lab + "”…"); await fetchList(E, k, cx); c = compose(E, E.f, cx); } if (c.miss.length && RPX && E.lack && (E.lists[E.now] || {})[E.lack[0]] && c.miss.indexOf(E.lack[0]) >= 0) { aftr(E, E.lack[0]); E.lack = null; c = compose(E, E.f, cx); }
if (c.miss.length) { if (E.lack && (E.lists[E.now] || {})[E.lack[0]] && c.miss.indexOf(E.lack[0]) >= 0 && L.F[E.lack[0]] && L.F[E.lack[0]].md !== "?") throw { nolab: [FK[E.lack[0]].lab, E.lack[1]] }; throw { learn: c.miss }; }
if (E.f.codes && E.f.codes.length) { E.now = name; return { cx: cx, o: c.o, w: c.w, codes: 1, T: -1 }; }
for (t = 0; t < 7; t++) { a = await firstPage(E, cx, c.o); if (L.ct && !L.tt) a.t = await totalQ(E, cx, c.o); if (a.arr.length) { needCols(E, a.arr); if (!RPX) headsNow(E, a.arr); } pr = L.cols && L.cols.length ? proofCo(E, a.arr, name) : 0; if (E.ch && E.viaWas) { var vw = E.viaWas, vk = E.vOk = E.vOk || {}; if (pr > 0) { vk[vw] = (vk[vw] || 0) + 1; break; } if (pr < 0 ? vw === "f" || t > 2 : !vk[vw]) { E.log("company by " + (vw === "f" ? "question" : "quick change") + ": " + (pr < 0 ? "rows of another one" : "not proven")); cx = await goCo(E, name, 1); c = compose(E, E.f, cx); continue; } } if (pr > 0) break; if (pr === 0 && !E.swT) break; if (pr === 0) { var nw = JSON.stringify(a.arr[0] || a.t); if (a.arr.length && E.prev0 !== nw && Date.now() - E.swT > 900) break; if (same === nw && Date.now() - E.swT > 1500) break; same = nw; } if (t === 3) { cx = await goCo(E, name, 1) || cx; c = compose(E, E.f, cx); } await sleep(250 + 350 * t); } if (pr < 0) throw "company";
E.prev0 = JSON.stringify(a.arr[0] || a.t); if (L.cols && L.cols.length) { bad = chkArr(E, a.arr); if (bad.length) { bad.forEach(function (x) { E.log("filter not kept: " + x); delete L.F[x]; delete L.opt[x]; }); throw { learn: bad }; } } else if (a.arr.length || a.t > 0 || RPX) throw { learn: ["base"] };
return { cx: cx, o: c.o, w: c.w, a: a, T: a.t };
}
function headsNow(E, arr) {
var L = E.L, R = { arr: arr, im: L.im, im2: L.im2, flt: 1 }, n = (L.cols || []).length, on = E.SP && (E.B.length || E.b0); if (n && !(L.cb && L.cb.w && !E.dcT && !on)) { codeWords(E, arr); return; } E.dcT = 1; var d = E.dc && E.dc.P ? E.dc : deepCols(E, arr); if (n && !d.P) { codeWords(E, arr); return; } E.dc = d; if (n) L.cols = []; headsOf(E, R);
}
function needCols(E, arr) { var L = E.L, o = arr[0]; if (!L.im || at(o, pathOf(L.im, o)) == null) { var R = listIn({ x: arr }); if (R && R.im) { L.im = R.im; L.im2 = R.im2; } } }
async function screenQ(E, name) {
var L = E.L, n, need, e1, ans, k, PK; for (n = 0; n < 3; n++) {
need = FD.map(function (d) { return d.k; }).filter(function (x) { return has(E.f[x]) && (!L.F[x] || (E.redo || []).indexOf(x) >= 0); }); if (E.f.demo != null && !L.F.demo) need.push("demo"); if (E.f.codes && E.f.codes.length && !L.F.codes) need.push("codes"); E.redo = []; try { await train(E, name, need, n > 0); } catch (e) { if (e === "stop" || (e && (e.nolab || e.noco || e.frame || e.open))) throw e; E.log("learn: " + String(e && e.message || e).slice(0, 90)); if (n < 2 && e !== "blind" && (await bigger(E))) { L.o0 = null; continue; } if (n || e === "blind" || !L.tp) break; L.o0 = null; continue; }
try { return await directQ(E, name); } catch (e) { if (e === "stop" || (e && (e.nolab || e.open || e.frame))) throw e; e1 = e; E.log("direct: " + (e && e.learn ? "learn " + e.learn.join(",") : String(e && e.message || e).slice(0, 90))); if (!(e && e.learn)) break; E.redo = e.learn; if (e.learn.indexOf("base") >= 0) { L.o0 = null; } }
}
if (RPX) { var nl = FD.filter(function (d) { return has(E.f[d.k]) && !L.F[d.k]; }); if (nl.length) { nl.forEach(function (d) { aftr(E, d.k); }); try { return await directQ(E, name); } catch (e) { if (e === "stop" || (e && e.nolab)) throw e; E.log("direct after: " + String(e && e.learn ? "learn " + e.learn.join(",") : e && e.message || e).slice(0, 90)); } } }
E.say("Setting all filters in vWork…"); await scrCo(E, name); await toRep(E); await resetAll(E); PK = []; for (k = 0; k < FD.length; k++) if (has(E.f[FD[k].k])) { var sp = FD[k].t === "date" ? spanOf(E.f[FD[k].k]) : 0; try { PK.push(await setOne(E, FD[k].k, sp ? { a: sp[0], b: sp[1] } : E.f[FD[k].k], 1)); } catch (e) { if (!(e && e.after)) throw e; aftr(E, e.after); } } if (E.f.demo != null) await setDemo(E, !!E.f.demo); if (E.f.codes && E.f.codes.length) setInput(repB(), E.f.codes.join(","));
ans = await pressQuery(E); E.dirty = 1; if (ans.bad) throw "vWork says “" + String(ans.bad).slice(0, 110) + "”"; if (ans.zero) return { T: 0, a: { arr: [], t: 0 }, cx: {}, o: null };
if (ans.q) { var keep = { tp: L.tp, o0: L.o0, o1: L.o1, g: L.g, tt: L.tt, lp: L.lp }; useQ(E, ans, name); if (ans.R) { ans.R.flt = 1; await colsBig(E, ans.R); } if (!ans.R) return { T: 0, a: { arr: [], t: 0 }, cx: {}, o: null }; try { var o = qObj(L.tp).o, a = await firstPage(E, {}, o), pr = proofCo(E, a.arr, name); if (pr >= 0) { E.once = keep; return { cx: {}, o: o, w: qObj(L.tp).w, a: a, T: a.t >= 0 ? a.t : totalTxt(), scr: 1 }; } } catch (e) { E.log("replay: " + String(e && e.message || e).slice(0, 80)); } Object.assign(L, keep); }
return { scroll: ans, T: totalTxt() };
}
function mkEng(E) {
var self1 = invEngine(), N = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1)), WL = [], no = 0, wait = {}; E.EN = self1; E.EW = null;
var inPage = { n: 0, call: function (m) { if (m.op === "spec") { self1.spec(m.sp); return Promise.resolve(1); } if (m.op === "take") return self1.take(m.id, m.rq, m.want); if (m.op === "pack") return self1.pack(m.L, m.meta); if (m.op === "drop") { self1.drop(m.L); return Promise.resolve(1); } } }; E.inPage = inPage;
E.workers = async function () {
if (E.EW) return E.EW; if (E.job.noworker) return (E.EW = [inPage]); try {
var url = URL.createObjectURL(new Blob(["(" + invEngine.toString() + ")().serve(self)"], { type: "text/javascript" })); for (var i = 0; i < N; i++) (function () { var w = new Worker(url), o = { n: 0, w: w, call: function (m, tr) { return new Promise(function (ok, no1) { var k = ++no; wait[k] = [ok, no1]; m.no = k; w.postMessage(m, tr || []); }); } }; w.onmessage = function (e) { var q = wait[e.data.no]; delete wait[e.data.no]; if (q) e.data.e != null ? q[1](e.data.e) : q[0](e.data.r); }; w.onerror = function () { o.dead = 1; Object.keys(wait).forEach(function (k) { var q = wait[k]; delete wait[k]; q[1]("worker"); }); }; WL.push(o);
try { if (vHost(location.origin)) imsHook(W); } catch (x) { }
})();
var ok = await Promise.race([Promise.all(WL.map(function (o) { return o.call({ op: "spec", sp: E.SP }); })).then(function () { return 1; }, function () { return 0; }), sleep(2500).then(function () { return 0; })]); E.EW = ok ? WL : [inPage]; if (!ok) { E.log("no workers"); WL.forEach(function (o) { try { o.w.terminate(); } catch (x) { } }); }
} catch (e) { E.EW = [inPage]; E.log("no workers: " + String(e).slice(0, 60)); } return E.EW;
};
E.setSpec = async function () { inPage.call({ op: "spec", sp: E.SP }); if (E.EW && E.EW[0] !== inPage) await Promise.all(E.EW.map(function (o) { return o.call({ op: "spec", sp: E.SP }); })); };
E.endEng = function () { WL.forEach(function (o) { try { o.w.terminate(); } catch (x) { } }); };
}
function mkSpec(E, arr) {
var L = E.L, S = arr[0] || {}, C = L.cols.map(function (c) { return [c[0], c[1], c[2] || "", c[3] || 0, /time|date/i.test(c[0]) && !c[2] && !/^(uploader)$/i.test(c[0]) ? "t" : ""]; }), have = {}, H = [], n = Math.min(arr.length, 400), add = function (f, p) { if (have[f] || !p.length) return; have[f] = 1; var D = {}, m = 0, i, v; for (i = 0; i < n; i++) { v = at(arr[i], p); if (v != null && v !== "") { if (typeof v === "object" && !arrP(v)) return; D[String(v)] = 1; m++; } } if (/(^|_|[a-z])id$/i.test(f) && n > 60 && Object.keys(D).length > m * 0.95) return; H.push([f, f, "", 0, "", 1]); };
C.forEach(function (c) { if (c[1]) have[c[1]] = 1; }); arr.slice(0, 60).forEach(function (o) { (function w(x, p) { Object.keys(x).forEach(function (k) { var v = x[k], q = p.concat(k); if (prim(v) || arrP(v)) add(q.join("."), q); else if (v && !Array.isArray(v) && q.length < 4) w(v, q); }); })(o, []); });
if (E.SP) { E.SP.cols.slice(L.cols.length).forEach(function (c) { if (!H.some(function (h) { return h[1] === c[1]; })) H.push(c); }); var od = {}; E.SP.cols.forEach(function (c, i) { od[c[1]] = i; }); H.sort(function (a, b) { return (od[a[1]] == null ? 1e6 : od[a[1]]) - (od[b[1]] == null ? 1e6 : od[b[1]]); }); } C = C.concat(H); var key = C.findIndex(function (c) { return c[1] === L.im && !c[5]; }); if (key < 0) key = C.findIndex(function (c) { return /^imei\s*1?$/i.test(c[0]); }); if (key < 0) key = C.findIndex(function (c) { return c[1] === L.im; });
E.SP = { lp: L.lp, tp: L.tt || null, sc: L.sc, cu: L.cu || null, cl: L.cl || null, im: L.im ? pathOf(L.im, S) : null, cols: C, paths: C.map(function (c) { return c[1] ? pathOf(c[1], S) : []; }), key: key, nv: L.cols.length }; return E.SP;
}
var SEM = function (n) { var S = { max: n, n: 0, q: [], take: function () { return S.n < S.max ? (S.n++, Promise.resolve()) : new Promise(function (r) { S.q.push(r); }); }, free: function () { S.n--; S.wake(); }, wake: function () { while (S.q.length && S.n < S.max) { S.n++; S.q.shift()(); } } }; return S; };
var LIMX = /window|too\s*(large|many\s*(rows|records|data|pages)|deep|big)|exceed|maxim|max[_ ]?(result|page|size|limit)|limit(ed)?\s*(to|of|is)|over\s*limit|10[,.]?000|offset|narrow|超过|最大|过大|过多/i;
async function depth(E, q) {
var L = E.L, z = E.z, T = q.T, last = Math.ceil(T / z) - 1, a, exp = T - last * z, k0 = q.a && q.a.arr[0] ? JSON.stringify(q.a.arr[0]) : "", good = function (a, n) { return a.ok && a.arr.length > 0 && (n < last ? a.arr.length >= z * 0.9 : true) && JSON.stringify(a.arr[0]) !== k0; }, lo = 0, hi = last, m, r, no3 = async function (p) {
var x, i; for (i = 0; i < 5; i++) { if (E.stop) throw "stop"; x = await ask1(E, q.cx, q.o, p, z); if (good(x, p)) return null; if (i && (x.ok || LIMX.test(x.msg || ""))) break; await sleep(250 + 450 * i); } return x; }; if (last < 1) return 0; if (L.win > 0) { if (L.win >= T) return 0; return L.win; } if (L.win === 0 && L.winT >= T * 0.98) return 0;
if (last > 1) { a = await ask1(E, q.cx, q.o, 1, z); if (a.ok && a.arr.length && JSON.stringify(a.arr[0]) === k0) throw "samepage"; } a = await no3(last); if (!a) { L.win = 0; L.winT = T; return 0; } if (last === 1 && a.ok && a.arr.length && JSON.stringify(a.arr[0]) === k0) throw "samepage"; E.log("limit? page " + last + " of " + z + ": " + (a.ok ? a.arr.length + " rows" : a.msg || a.st));
E.say("Finding out how far vWork's list can be read…"); while (hi - lo > 1) { var M = [], s = Math.max(1, Math.floor((hi - lo) / 4)); for (m = lo + s; m < hi && M.length < 3; m += s) M.push(m); r = await Promise.all(M.map(function (p) { return no3(p).then(function (x) { return !x; }, function (e) { if (e === "stop") throw e; return false; }); })); var nl = lo, nh = hi; M.forEach(function (p, i) { if (r[i]) nl = Math.max(nl, p); else nh = Math.min(nh, p); }); if (nh < nl) nh = nl + 1; lo = nl; hi = nh; } L.win = (lo + 1) * z; L.winT = T; E.log("vWork's list ends at row " + L.win); return L.win;
}
async function knowDims(E, q) {
var L = E.L, f = E.f, sold = (f.status || []).some(function (x) { return /sold/i.test(x.l || x); }) || !has(f.status), A = (RPX ? RPX.kd.slice() : ["status", "bg", "product", "area", "warehouse"].concat(sold ? ["sale", "act"] : [])).filter(function (k) { return !L.F[k]; }); if (!A.length || E.job.slow || E.kd) return q; E.kd = 1; E.say("Learning how vWork's list can be divided…"); var F1 = E.f, keep = JSON.stringify(L.F); try { E.f = Object.assign({}, F1); A.forEach(function (k) { delete E.f[k]; }); await train(E, E.now, A, 0); } catch (e) { if (e === "stop") throw e; E.log("dims: " + String(e && e.nolab || e && e.message || e).slice(0, 80)); if (!L.tp) L.F = JSON.parse(keep); } E.f = F1; return await directQ(E, E.now);
}
async function split(E, q, W0, whole) {
var L = E.L, f = E.f, cx = q.cx, S = SEM(8), out1 = [], done = 0, D = RPX ? RPX.dims : ["status", "bg", "sale", "act", "product", "area", "warehouse", "brand", "store", "retailer", "category", "atype"], vals = {}, rest = 0, tq = async function (o) { await S.take(); try { if (E.stop) throw "stop"; return await totalQ(E, cx, o); } finally { S.free(); } }, say = function () { E.say(E.now + " · " + nf(q.T) + " rows: dividing them into parts vWork can hand out · " + nf(done) + " placed"); };
var valsOf1 = async function (k) { if (vals[k]) return vals[k]; var F = L.F[k], A, X = []; if (!F) return null; if (FK[k].t === "date") return (vals[k] = has(f[k]) ? { d: spanOf(f[k]) } : { d: ["2015-01-01", ymdOf(dayAdd(1))] }); if (has(f[k])) { A = codes(E, k, f[k], F); return A && (vals[k] = { v: A, one: F.one }); } if (!L.opt[k] && L.src[k] && !(E.lists[E.now] || {})[k]) await fetchList(E, k, cx); A = L.opt[k] || (E.lists[E.now] || {})[k]; if (!A) return null; (function go(B) { B.forEach(function (x) { if (x.c) go(x.c); else if (x.v != null) X.push(x.v); }); })(A); X = X.filter(function (x, i) { return X.indexOf(x) === i; }).map(function (v) { return F.n && isFinite(+v) ? +v : F.b ? v : String(v); }); return (vals[k] = { v: X, one: F.one }); };
var put = function (o, k, v) { var x = clone(o), F = L.F[k]; F.k = k; putF(x, F, v); delete x.__c; return x; }, strip = function (o, k) { if (!has(f[k])) return o; var x = clone(o), F = L.F[k]; if (F.c) { var A = at(x, F.c.ap); if (Array.isArray(A)) setP(x, F.c.ap, A.filter(function (y) { var a = clone(y), b = clone(F.c.el); setP(a, F.c.vp, 0); setP(b, F.c.vp, 0); return !eqv(a, b); })); } return x; };
var leaf1 = function (o, T) { if (T > 0) { out1.push({ o: o, T: T }); done += T; say(); } };
var rec = async function (o, T, used) {
if (T <= W0) return leaf1(o, T); if (E.stop) throw "stop"; var i, k, V, base; for (i = 0; i < D.length; i++) {
k = D[i]; if (used.indexOf(k) >= 0) continue; V = await valsOf1(k); if (!V || (V.v && V.v.length < 2)) continue; base = strip(o, k);
if (V.v && !V.one && V.v.length <= 4000) { var Ta = await tq(put(base, k, V.v)); if (Ta < T) { E.log(k + ": " + Ta + " of " + T); if (Ta < T * 0.999 || T > W0) continue; } } else if (V.d) { var Td = await tq(put(base, k, V.d)); if (Td < T) continue; }
await (V.d ? cutD(base, k, V.d, T, used.concat(k)) : cutV(base, k, V.v, T, used.concat(k), V.one)); return;
} if (whole) return leaf1(o, T); leaf1(o, Math.min(T, W0)); rest += T - W0; E.log("part of " + T + " rows can't be divided further");
};
var cutV = async function (o, k, v, T, used, one) {
if (v.length === 1) return rec(put(o, k, one ? v[0] : v), T, used); var n = one ? v.length : Math.min(v.length, Math.max(2, Math.ceil(T / W0 * 1.6))), G = [], i, s = v.length / n; for (i = 0; i < n; i++) G.push(v.slice(Math.round(i * s), Math.round((i + 1) * s))); G = G.filter(function (g) { return g.length; }); var t = await Promise.all(G.map(function (g) { return tq(put(o, k, one ? g[0] : g)); })), J = []; if (one) return void await Promise.all(G.map(function (g, i) { return t[i] ? rec(put(o, k, g[0]), t[i], used) : 0; }));
G.forEach(function (g, i) { var l = J[J.length - 1]; if (!t[i]) return; if (l && l.t + t[i] <= W0) { l.g = l.g.concat(g); l.t += t[i]; } else J.push({ g: g.slice(), t: t[i] }); }); await Promise.all(J.map(function (x) { return x.t <= W0 ? leaf1(put(o, k, x.g), x.t) : cutV(o, k, x.g, x.t, used); }));
};
var cutD = async function (o, k, d, T, used) {
var a = mid0(d[0]), z = mid0(d[1]), days = Math.round((z - a) / 864e5) + 1, n = Math.min(days, Math.max(2, Math.min(24, Math.ceil(T / W0 * 1.6)))), G = [], i, dy = function (x) { var y = new Date(a + 432e5); y.setDate(y.getDate() + x); return ymdOf(y); }; if (days === 1) return rec(put(o, k, d), T, used); for (i = 0; i < n; i++) { var x0 = Math.round(i * days / n), x1 = Math.round((i + 1) * days / n) - 1; if (x1 >= x0) G.push([dy(x0), dy(x1)]); }
var t = await Promise.all(G.map(function (g) { return tq(put(o, k, g)); })), J = []; G.forEach(function (g, i) { var l = J[J.length - 1]; if (l && t[i] === 0) { l.d[1] = g[1]; return; } if (!t[i]) return; if (l && l.t + t[i] <= W0) { l.d[1] = g[1]; l.t += t[i]; } else J.push({ d: g.slice(), t: t[i] }); }); await Promise.all(J.map(function (x) { return x.t <= W0 ? leaf1(put(o, k, x.d), x.t) : cutD(o, k, x.d, x.t, used); }));
};
say(); await rec(q.o, q.T, []); E.rest = rest; return out1;
}
function nf(n) { n = Math.round(+n || 0); var s = String(n); if (n < 1000) return s; var a = s.slice(-3), b = s.slice(0, -3); return b.replace(/\B(?=(\d\d)+$)/g, ",") + "," + a; }
async function readLeaves(E, q, LV, R, z, tag) {
var WK1 = await E.workers(), T = LV.reduce(function (s, l) { return s + l.T; }, 0), per = Math.max(z, Math.min(50000, Math.ceil(T / (WK1.length * (T > 2e5 ? 6 : 2.2))))), BL = [], cur = null, p, G = E.prog, big = T > 60000;
if (G && G.co === E.now && G.z === z && G.per) { per = G.per; if (G.LV) LV = G.LV; else if (LV.length === 1) LV = [{ o: q.o, T: G.T }]; } LV.forEach(function (l) { for (p = 0; p < Math.ceil(l.T / z); p++) { var n = Math.min(z, l.T - p * z); if (!cur || cur.n + n > per * 1.05) { cur = { n: 0, P: [], k: BL.length }; BL.push(cur); } cur.P.push({ l: l, p: p, n: n, z: z }); cur.n += n; } });
if (G && G.co === E.now && G.z === z && G.nb === BL.length) { BL = BL.filter(function (b) { if (G.done.indexOf(b.k) < 0) return true; R.n0 += b.n; return false; }); R.b0 = G.b.slice(); R.re = 1; E.log("goes on: " + G.done.length + " of " + G.nb + " blocks were there"); } else if (big) E.prog = G = { co: E.now, z: z, per: per, T: T, nb: BL.length, done: [], b: [], LV: LV.length > 1 && JSON.stringify(LV).length < 1.5e6 ? LV : null }; else G = null; if (G && LV.length > 1 && !G.LV) G = E.prog = null;
return runBlocks(E, q, BL, R, tag, 0, G);
}
async function reLogin(E) { E.log("login ended"); await until(function () { return E.ch ? !E.out.length && !E.hold : !E.job.stream || !(E.pq || E.out).length; }, 20000, 50); invSave(E); if (E.ch) { await until(function () { return !E.sv; }, 8000, 50); E.last = { s: "relog" }; await new Promise(function () { }); } E.say("vWork ended the login. Opening it again…"); if (!E.rl) { E.rl = 1; setTimeout(function () { try { location.reload(); } catch (e) { } }, 300); } await new Promise(function () { }); }
async function runBlocks(E, q, BL, R, tag, small, G) {
var L = E.L, WK1 = await E.workers(), T = BL.reduce(function (s, b) { return s + b.n; }, 0), t0 = Date.now(), rows = 0, fail = null, w = q.w || qObj(L.tp).w, S = E.sem = E.sem || SEM(T > 40000 ? 5 : 4), win = E.win = E.win || { t: Date.now(), r: 0, best: 0, up: 1 }, pid = 0, H = null, hT = 0; win.t = t0; win.r = 0;
var say = function () { if (small) return; var dt = (Date.now() - t0) / 1000, sp = rows / Math.max(0.5, dt), left = (T - rows) / Math.max(1, sp); E.pct = Math.min(94, E.p0 + E.p1 * (R.n0 + rows) / Math.max(1, R.T)); E.rate = sp; E.say(E.now + " · " + nf(R.n0 + rows) + " of " + nf(R.T) + " rows" + (rows > 5000 && dt > 1 ? " · " + nf(sp) + " rows/s" + (left > 4 ? " · about " + (left > 90 ? Math.round(left / 60) + " min" : Math.ceil(left / 5) * 5 + " s") + " left" : "") : "")); };
var tune = function (n, bad) { var now = Date.now(); win.r += n; if (bad) { S.max = Math.max(1, Math.floor(S.max * 0.6)); win.t = now; win.r = 0; win.hold = now + 8000; win.up = 0; return; } if (now - win.t < 1800) return; var v = win.r / (now - win.t); if (now > (win.hold || 0)) { if (win.up && v < win.best * 1.04) { win.up = 0; S.max = Math.max(3, S.max - 2); win.hold = now + 9000; } else { win.up = 1; if (S.max < 12) { S.max += 2; S.wake(); } } } win.best = Math.max(win.best * 0.97, v); win.t = now; win.r = 0; };
var one = async function (eng, t) {
var tr, r, id = tag + "-" + (++pid), o = clone(t.l.o); if (L.g) setPg(o, L.g, t.p, t.z); for (tr = 0; tr < 9; tr++) {
if (E.stop) throw "stop"; if (fail) throw fail; await S.take(); try { if (E.login) await until(function () { return !E.login; }, 600000, 300); if (!H || Date.now() - hT > 4000) { H = await hdrsFor(E, L.tp, q.cx); hT = Date.now(); } r = await eng.call({ op: "take", id: id, rq: Object.assign(mkRq(L.tp, w, o, H), { to: 60000 + tr * 30000 }) }); } catch (e) { r = { st: -9, msg: String(e) }; if (e === "stop" || /headers/.test(e)) { S.free(); throw e; } } S.free(); E.nq = (E.nq || 0) + 1; E.by = (E.by || 0) + (r.by || 0);
if (r.st === 200 && (r.n >= 0 || (t.any && r.t === 0)) && (t.any || r.n >= t.n || (tr > 1 && r.n >= t.n * 0.9) || tr > 4)) { rows += t.any ? 0 : Math.min(r.n, t.n); tune(Math.max(0, r.n)); say(); t.got = r.n; if (r.t >= 0) t.t = r.t; return id; }
if (r.st === 401 || r.st === 403) { H = null; E.n401 = (E.n401 || 0) + 1; await sleep(700 + 500 * tr); if (tr < 3 && E.n401 < 40) continue; await reLogin(E); }
E.retry = (E.retry || 0) + 1; if (E.retry < 6) E.log("again: " + tag + " page " + t.p + " · " + r.st + " · " + r.n + " of " + t.n + " (total " + r.t + ") " + String(r.msg || "").slice(0, 60)); E.why = r.st + " " + (r.msg || (r.n + " of " + t.n + " rows")); tune(0, r.st !== 200 || r.n < t.n * 0.5); if (r.st === 200 && r.n >= 0) eng.call({ op: "drop", L: [id] }); await sleep(Math.min(9000, 350 * Math.pow(1.8, tr)) * (0.7 + Math.random() * 0.6));
} throw "vWork didn't hand out page " + (t.p + 1) + " (" + E.why + ")";
};
var nb = 0, work = async function (eng) { while (nb < BL.length && !fail) { var b = BL[nb++], ids = await Promise.all(b.P.map(function (t) { return one(eng, t); })).catch(function (e) { fail = fail || e; throw e; }), r = await eng.call({ op: "pack", L: ids, meta: { co: E.ci } }); if (r.n) addBlk(E, r, R); if (G) { G.done.push(b.k); G.b.push(E.B.length - 1 + (E.b0 || 0)); invSave(E); } } };
var par = []; WK1.forEach(function (e) { par.push(work(e)); if (WK1.length === 1 && BL.length > 1) par.push(work(e)); if (WK1.length > 1 && T > 1e5) par.push(work(e)); }); try { await Promise.all(par); } catch (e) { await Promise.all(par.map(function (x) { return x.catch(function () { }); })); throw e; }
R.n0 += rows; var ts = [].concat.apply([], BL.map(function (b) { return b.P; })).filter(function (t) { return t.t >= 0; }); return ts.length ? ts[ts.length - 1].t : -1;
}
function addBlk(E, r, R) { var i = E.B.length, b = { i: i, co: E.ci, n: r.n, u: r.buf instanceof Uint8Array ? r.buf : new Uint8Array(r.buf), z: 0 }; b.z = b.u.length; E.B.push(b); E.KY.push(r.keys); E.FC.push(r.f); E.RG.push(r.rng); E.out.push(i); R.b.push(i); Object.keys(r.unk || {}).forEach(function (k) { var U = E.unk[k] = E.unk[k] || {}; Object.keys(r.unk[k]).forEach(function (s) { if (!U[s]) U[s] = [i, r.unk[k][s]]; }); }); }
function countIt(E, L) {
var n = L.reduce(function (s, i) { return s + E.KY[i].length; }, 0), A = new Float64Array(n), x = 0, zero = 0, u = 0, dup = {}, nd = 0, tw = []; L.forEach(function (i) { A.set(E.KY[i], x); x += E.KY[i].length; }); A.sort(); for (x = 0; x < n; x++) { if (!A[x]) { zero++; continue; } if (x && A[x] === A[x - 1]) { if (!dup[A[x]]) { dup[A[x]] = 1; nd++; } } else u++; } if (nd) { var seen = {}; L.slice().reverse().forEach(function (i) { var K = E.KY[i], q; for (q = 0; q < K.length; q++) if (K[q] && dup[K[q]]) { if (seen[K[q]]) tw.push([i, q]); else seen[K[q]] = 1; } }); } return { n: u + zero, twice: tw };
}
function blkT(E, L) {
return function (re) { var i = E.SP.cols.findIndex(function (c) { return !c[5] && re.test(c[0]); }), T = {}, n = 0, ok = i >= 0 && (E.L.cols[i] || [])[4] == null; if (ok) L.forEach(function (b) { var F = E.FC[b][i], r = E.RG[b][i]; if (F) F.forEach(function (x) { if (x[0] !== "") { T[x[0]] = (T[x[0]] || 0) + x[1]; n += x[1]; } }); else if (r) { [r[0], r[1]].forEach(function (s) { var d = new Date((s + 946684800) * 1000).toISOString().slice(0, 16).replace("T", " "); T[d] = (T[d] || 0) + 1; n++; }); } else ok = ok && E.B[b].n === 0; }); return ok && n ? { T: T, n: n } : null; };
}
async function bigRead(E, q, R) {
var L = E.L, T = q.T, z = E.z, J = E.job, LV, W0, t2 = -1, C, n, max = J.max || 25e5; if (q.a.arr.length) needCols(E, q.a.arr); if (T < 0) { T = q.a.arr.length < z ? q.a.arr.length : -1; if (T < 0) { var lo = 0, hi = 8, a9; for (;;) { a9 = await ask1(E, q.cx, q.o, hi, z); if (a9.ok && a9.arr.length === z && hi < 4000) { lo = hi; hi *= 4; } else break; } while (hi - lo > 1) { var md = (lo + hi) >> 1; a9 = await ask1(E, q.cx, q.o, md, z); if (a9.ok && a9.arr.length === z) lo = md; else hi = md; } a9 = await ask1(E, q.cx, q.o, hi, z); T = hi * z + (a9.ok ? a9.arr.length : 0); } q.T = T; }
R.T = T; if (T > max) { R.cut = T; T = q.T = R.T = max; } if (!T) return; mkSpec(E, q.a.arr); await E.setSpec(); R.n0 = 0;
if (q.a.arr.length >= T && q.a.j) { E.EN.keep("p1", q.a.j); addBlk(E, await E.EN.pack(["p1"], { co: E.ci }), R); R.n0 = T; }
else {
if (L.cp) { mkSpec(E, q.a.arr); await E.setSpec(); return curRead(E, q, R); }
try { W0 = await depth(E, q); } catch (e) { if (e !== "samepage") throw e; if (!(await learnCur(E, q))) throw "vWork gives the same page again and again"; return curRead(E, q, R); }
if (W0 && T > W0) { q = await knowDims(E, q); LV = await split(E, q, W0); } else LV = [{ o: q.o, T: T }]; R.parts = LV.length; t2 = await readLeaves(E, q, LV, R, z, "a" + E.ci);
}
if (R.re) { R.n = R.n0; R.goal = t2 >= 0 && !(LV && LV.length > 1) ? t2 : T; R.short = 0; return; } C = countIt(E, R.b); var goal = LV && LV.length > 1 ? T : t2 >= 0 && !R.cut ? t2 : T; if (LV && LV.length > 1) { try { goal = Math.min(max, await totalQ(E, q.cx, q.o)); } catch (e) { } }
for (n = 0; n < 3 && LV && goal - C.n > 0 && !E.stop; n++) { E.say(E.now + " · " + nf(C.n) + " of " + nf(goal) + ": looking for the last " + nf(goal - C.n) + "…"); if (!(await repair(E, q, LV, R, goal, n))) break; var c1 = countIt(E, R.b), g1 = goal; try { goal = Math.min(max, await totalQ(E, q.cx, q.o)); } catch (e) { } if (c1.n === C.n && g1 === goal && n) { C = c1; break; } C = c1; }
R.n = C.n; R.goal = goal; R.short = Math.max(0, goal - C.n); E.twice = E.twice.concat(C.twice); if (E.rest) { R.rest = E.rest; E.rest = 0; }
}
async function repair(E, q, LV, R, goal, n) {
var z = E.z, z2 = z >= 200 && z % 100 === 0 ? 100 * Math.pow(2, n) : 0, BL = [], P = [], p, k, L = E.L; if (!L.g) return 0; if (z2 && z % z2) z2 = 100; LV.forEach(function (l) { var Tn = LV.length > 1 ? l.T : goal, np = Math.ceil(Tn / z); if (LV.length === 1) for (p = 0; p < Math.min(np, 1 + n); p++) P.push({ l: l, p: p, n: 1, any: 1, z: z }); if (!z2 || np < 2 || (np > 600 && n < 1)) return; for (k = 1; k < np; k++) { P.push({ l: l, p: k * z / z2 - 1, n: 1, any: 1, z: z2 }); if (k * z < Tn) P.push({ l: l, p: k * z / z2, n: 1, any: 1, z: z2 }); } }); if (LV.length > 1 && !(L.win > 0 && L.win < z)) P.push({ l: { o: q.o, T: goal }, p: 0, n: 1, any: 1, z: z });
for (k = 0; k < P.length; k += 120) BL.push({ n: 0, P: P.slice(k, k + 120) }); if (!BL.length) return 0; await runBlocks(E, q, BL, R, "r" + E.ci + n, 1); return 1;
}
async function learnCur(E, q) {
var L = E.L, j = q.a.j, g = L.g, o1 = qObj(L.tp).o, R0, t, sc, r2, t0; if (L.cp) return 1; E.say("Learning how vWork hands out the next rows…"); if (!onR() || E.apiCo) { await scrCo(E, E.now); await toRep(E); } var ans = await pressQuery(E); if (!ans.q || !ans.R) return 0; o1 = qObj({ b: ans.q.b, p: ans.q.u.replace(/^https?:\/\/[^\/]+/, "") }).o; j = ans.q.j; t = tabEl(); netAll().forEach(function (r) { r.old = 1; });
var B = scBoxes(t); for (var i = 0; i < B.length && !r2; i++) { for (var k = 0; k < 3 && !r2; k++) { B[i].scrollTop = B[i].scrollHeight; try { B[i].dispatchEvent(new Event("scroll", { bubbles: true })); } catch (e) { } r2 = await until(function () { return netAll().filter(function (r) { return !r.old && r.done && r.t && r.u.split("?")[0] === ans.q.u.split("?")[0]; })[0]; }, 1500, 60); } } if (!r2) return 0;
var o2 = qObj({ b: r2.b, p: r2.u.replace(/^https?:\/\/[^\/]+/, "") }).o, ch = nodes(o2).filter(function (n) { return !blank(n.v) && !eqv(at(o1, n.p), n.v) && !(g && n.p.join() === g.p.join()); }), rw = at(j, L.lp), last = rw[rw.length - 1], C = []; ch.forEach(function (n) { var s = JSON.stringify(n.v), hit = null; (function w(o, p, d) { if (hit || o == null || d > 5) return; if (JSON.stringify(o) === s || (prim(o) && String(o) === String(n.v))) { hit = p; return; } if (typeof o === "object" && !Array.isArray(o)) Object.keys(o).forEach(function (k) { if (o[k] !== rw) w(o[k], p.concat(k), d + 1); }); })(j, [], 0); if (hit && !eqv(hit, L.lp)) C.push({ to: n.p, cu: hit }); else { hit = null; Object.keys(last).forEach(function (k) { if (!hit && prim(last[k]) && last[k] != null && String(last[k]) === String(n.v)) hit = [k]; }); if (hit) C.push({ to: n.p, cl: hit }); } });
if (!C.length) return 0; L.cp = C[0]; L.cu = C[0].cu || null; L.cl = C[0].cl || null; mkSpec(E, q.a.arr); await E.setSpec(); return 1;
}
async function curRead(E, q, R) {
var L = E.L, T = q.T, z = E.z, LV = T > 4 * z && T > 8000 ? await split(E, q = await knowDims(E, q), Math.max(z, Math.ceil(T / 14)), 1) : [{ o: q.o, T: T }], WK1 = await E.workers(), w = q.w || qObj(L.tp).w, k = 0, rows = 0, t0 = Date.now(); R.parts = LV.length;
await pool(LV, 7, async function (l) {
var eng = WK1[k++ % WK1.length], cur = null, got = 0, ids = [], nn = 0, r, tr; for (;;) { if (E.stop) throw "stop"; var o = clone(l.o); if (L.g) setPg(o, L.g, L.cp.pg ? ids.length : 0, z); if (cur != null) setP(o, L.cp.to, cur); for (tr = 0; tr < 7; tr++) { r = await eng.call({ op: "take", id: "c" + E.ci + "-" + LV.indexOf(l) + "-" + nn, rq: Object.assign(mkRq(L.tp, w, o, await hdrsFor(E, L.tp, q.cx)), { to: 90000 }) }); if (r.st === 200 && r.n >= 0) break; await sleep(400 * Math.pow(1.8, tr)); } if (!(r.st === 200 && r.n >= 0)) throw "vWork didn't hand out the next rows (" + (r.msg || r.st) + ")"; if (r.n) ids.push("c" + E.ci + "-" + LV.indexOf(l) + "-" + nn); nn++; got += r.n; rows += r.n; E.pct = Math.min(94, E.p0 + E.p1 * rows / T); E.say(E.now + " · " + nf(rows) + " of " + nf(T) + " rows · " + nf(rows / Math.max(0.5, (Date.now() - t0) / 1000)) + " rows/s"); if (ids.length * z >= 50000) { addBlk(E, await eng.call({ op: "pack", L: ids, meta: { co: E.ci } }), R); ids = []; } if (!r.n || got >= l.T || r.cu == null || r.cu === cur) break; cur = r.cu; } if (ids.length) addBlk(E, await eng.call({ op: "pack", L: ids, meta: { co: E.ci } }), R);
}); var C = countIt(E, R.b); R.n = C.n; R.goal = T; R.short = Math.max(0, T - C.n); R.n0 = rows; E.twice = E.twice.concat(C.twice);
}
function scBoxes(t) { var L = [], e = t, k; if (!t) return L; [].forEach.call(t.querySelectorAll("*"), function (x) { if (x.scrollHeight > x.clientHeight + 24 && x.clientHeight > 80 && /auto|scroll|overlay/.test(getComputedStyle(x).overflowY)) L.push(x); }); for (k = 0; e && k < 7; k++, e = e.parentElement) if (e.scrollHeight > e.clientHeight + 24 && e.clientHeight > 80 && /auto|scroll|overlay/.test(getComputedStyle(e).overflowY)) L.push(e); return L.sort(function (a, b) { return (b.querySelector("tbody") ? 1 : 0) - (a.querySelector("tbody") ? 1 : 0) || b.scrollHeight - a.scrollHeight; }); }
async function scrollRead(E, q, R) {
var ans = q.scroll, t = tabEl(), T = q.T, A = [], seen = {}, heads = null, L = E.L, quiet = Date.now(), raw = ans.q && ans.R, B, x, im, t0 = Date.now(), max = E.job.max || 25e5; if (raw) { needCols(E, ans.R.arr); if (!(L.cols || []).length) await colsBig(E, ans.R); A = ans.R.arr.slice(); netAll().forEach(function (r) { r.old = 1; }); } R.T = T >= 0 ? T : 0; R.slow = 1;
var dom = async function () { var D = tabRead(t); D.raw = D.rows.length; D.ix = D.rows.map(function (r, i) { return i; }); D.t = t; if (!heads) { D = await wideRead(D); heads = D.heads; im = heads.findIndex(function (h) { return (RPX ? RPX.key : /^imei\s*1?$/i).test(h); }); L.cols = heads.map(function (h, i) { return h ? [h, "c" + i, "", 0] : null; }).filter(Boolean); L.im = "c" + im; } D.rows.forEach(function (r) { var k = String(r[im] || r.join("|")); if (seen[k]) return; seen[k] = 1; var o = {}; r.forEach(function (v, i) { o["c" + i] = v === "-" ? "" : v; }); A.push(o); }); }; if (!raw) await dom();
B = scBoxes(t); for (;;) { if (E.stop) throw "stop"; if (A.length >= max || (T >= 0 && A.length >= T) || Date.now() - quiet > 15000) break; var n0 = A.length; B.slice(0, 2).forEach(function (b) { b.scrollTop = Math.min(b.scrollHeight, b.scrollTop + Math.max(200, b.clientHeight * (raw ? 40 : 0.8))); try { b.dispatchEvent(new Event("scroll", { bubbles: true })); } catch (e) { } }); if (raw) { await until(function () { return netAll().some(function (r) { return !r.old && r.done; }); }, 1500, 30); netAll().forEach(function (r) { if (r.old || !r.done) return; r.old = 1; var Y = r.t && listIn(pj(r.t)); if (Y && Y.arr.length && at(Y.arr[0], pathOf(L.im, Y.arr[0])) != null) A = A.concat(Y.arr); }); } else { await sleep(120); await until(function () { return !busy2(); }, 4000, 60); await dom(); } if (A.length > n0) quiet = Date.now(); E.pct = Math.min(94, E.p0 + E.p1 * A.length / Math.max(1, T)); E.say(E.now + " · " + nf(A.length) + " of " + nf(T) + " rows, read from the screen · " + nf(A.length / ((Date.now() - t0) / 1000)) + " rows/s"); }
if (!A.length) return; E.L.lp = ["x"]; mkSpec(E, A); await E.setSpec(); for (x = 0; x < A.length; x += 20000) { E.EN.keep("s" + x, { x: A.slice(x, x + 20000) }); addBlk(E, await E.EN.pack(["s" + x], { co: E.ci }), R); } var C = countIt(E, R.b); R.n = C.n; R.goal = T; R.short = Math.max(0, T - C.n); E.twice = E.twice.concat(C.twice);
}
async function codesRead(E, q, R) {
var L = E.L, F = L.F.codes, all = E.f.codes, z = E.z || L.z || 1000, sz = Math.min(L.cmax || 100, 100), BL = [], a, i, P, o, LV = []; F.k = "codes"; for (i = 0; i < 4; i++) { o = clone(q.o); putF(o, F, all.slice(0, sz)); delete o.__c; a = await firstPage(E, q.cx, o).catch(function (e) { return { msg: String(e) }; }); if (a.arr) break; var lm = limitOf(a.msg) || Math.floor(sz / 3); sz = L.cmax = Math.max(1, Math.min(lm, sz - 1)); } if (!a.arr) throw a.msg; z = E.z; if (a.arr.length && proofCo(E, a.arr, E.now) < 0) throw "company"; if (a.arr.length) mkSpec(E, a.arr); else if (!E.SP) mkSpec(E, [{}]); await E.setSpec();
for (i = 0; i < all.length; i += sz) { o = clone(q.o); putF(o, F, all.slice(i, i + sz)); delete o.__c; LV.push({ o: o, T: sz }); } P = LV.map(function (l) { return { l: l, p: 0, n: 1, any: 1, z: z }; }); for (i = 0; i < P.length; i += 60) BL.push({ n: 0, P: P.slice(i, i + 60) }); R.T = R.T || 0; R.n0 = 0; await runBlocks(E, q, BL, R, "k" + E.ci, 1); var more = []; P.forEach(function (t) { if (t.t > z) for (var p = 1; p < Math.ceil(t.t / z); p++) more.push({ l: t.l, p: p, n: 1, any: 1, z: z }); }); if (more.length) await runBlocks(E, q, [{ n: 0, P: more }], R, "m" + E.ci, 1); var C = countIt(E, R.b); R.n = R.T = R.goal = C.n; R.short = 0; R.asked = all.length; E.twice = E.twice.concat(C.twice);
}
async function fetchAll(E, ks) { for (var i = 0; i < ks.length; i++) if (!E.L.opt[ks[i]] && E.L.src[ks[i]]) try { await fetchList(E, ks[i], {}); } catch (e) { if (e === "stop") throw e; } }
async function wordsRun(E, name, R, arr) {
if (RPX || (!E.tabN && E.wr)) return;
if (!E.tabN && arr && arr.length && !E.wt) {
var nk = []; E.L.cols.forEach(function (c, i) { var O = { businessstatus: "status", backgroundstatus: "bg", salesareatype: "atype", category: "category" }[nc(c[0])], p; if (!O || !c[1]) return; p = pathOf(c[1], arr[0]); if (Object.keys(E.unk[i] || {}).some(function (r) { return !(c[3] && c[3][r] != null); }) || arr.some(function (o) { var v = at(o, p), s = String(v == null ? "" : v).trim(); return s && STC.test(s) && !(c[3] && c[3][s] != null); })) nk.push(O); });
if (nk.length) { E.wt = 1; E.say("Learning vWork's words…"); try { await train(E, name, nk); await fetchAll(E, nk); } catch (e) { if (e === "stop" || (e && e.frame)) throw e; E.log("words: " + String(e && e.message || e).slice(0, 80)); } deepCols(E, arr); E.L.cols.forEach(function (c) { if (c[3] === 0) c[3] = {}; }); codeWords(E, arr); E.dirty = 1; }
}
var L = E.L, want = {}, k, s, n = 0, hid, noF, unkN = 0; Object.keys(E.unk).forEach(function (c) { Object.keys(E.unk[c]).forEach(function (s) { if ((L.cols[c] || [])[3] && L.cols[c][3][s] != null) return; var u = E.unk[c][s], im = E.KY[u[0]] && E.KY[u[0]][u[1]]; if (im && R.b.indexOf(u[0]) >= 0 && n < 40) { want[im] = 1; n++; unkN++; } }); });
if (arr && arr.length) { var st = L.cols.map(function (c, i) { return i; }).filter(function (i) { return STH.test(L.cols[i][0]) && !L.cols[i][3] && L.cols[i][1]; }); st.forEach(function (i) { var D = {}, p = pathOf(L.cols[i][1], arr[0]); arr.forEach(function (o) { var v = at(o, p), im = at(o, pathOf(L.im, o)); s = String(v == null ? "" : v).trim(); if (s && STC.test(s) && !D[s] && n < 40) { D[s] = 1; want[im] = 1; n++; } }); }); noF = L.cols.filter(function (c) { return !c[1]; }); if (noF.length && !L.seekF && !E.noTab && !(L.cb && L.cb.w)) { hid = E.SP.cols.filter(function (c) { return c[5]; }); hid.forEach(function (h) { var hw = words(h[1]), p = pathOf(h[1], arr[0]), o; if (n > 45 || !noF.some(function (c) { return words(c[0]).some(function (w) { return w.length > 1 && hw.some(function (x) { return x === w || (w.length > 3 && x.indexOf(w.slice(0, 4)) === 0); }); }); })) return; o = arr.filter(function (r) { var v = at(r, p); return v != null && v !== "" && v !== 0 && v !== false; })[0]; if (o) { want[at(o, pathOf(L.im, o))] = 1; n++; } }); L.seekF = 1; } }
var ims = Object.keys(want).filter(function (x) { return IM15.test(x); }).slice(0, 60); if (!ims.length || (E.wr || 0) > 2) return; E.wr = (E.wr || 0) + 1; E.say("Looking up " + ims.length + " phones on vWork's page to learn its words…"); try { await scrCo(E, name); await toRep(E); E.dirty = 1; await resetAll(E); await setDemo(E, true); setInput(repB(), ims.join(",")); var S = await pressQuery(E, "Learning vWork's words…"); if (S.R) await colsFrom(E, S.R); else E.log("words: no rows"); } catch (e) { if (e === "stop") throw e; E.log("words: " + String(e && e.message || e).slice(0, 80)); }
}
function probe(E, tag) {
if (!RPX) return; try { var m = document.querySelector('meta[name="viewport"]'), t = tabEl(), H = headCells().filter(function (e) { return txt(e); }); E.log("◆ " + tag + " · page " + innerWidth + "x" + innerHeight + " dpr " + (W.devicePixelRatio || 1) + " · viewport “" + (m ? m.getAttribute("content") : "none") + "” · " + location.pathname.slice(0, 60) + " · table " + (t ? dsc(t) : "none"));
E.log("◆ headings (" + H.length + "): " + H.slice(0, 60).map(function (e) { var r = e.getBoundingClientRect(); return txt(e).slice(0, 22) + "@" + Math.round(r.left); }).join(" | "));
E.log("◆ columns: " + (E.L.cols || []).slice(0, 70).map(function (c) { return String(c[0]).slice(0, 18) + "=" + (c[1] || "?"); }).join(" | "));
Object.keys(E.f || {}).concat(Object.keys(E.aft || {})).forEach(function (k) { if (!FK[k]) return; var h = hd(FK[k].re), b = fBox(FK[k]); E.log("◆ " + k + ": heading " + (h ? dsc(h) : "none") + " · box " + (b ? dsc(b) + " · inside " + String(b.innerHTML || "").replace(/\s+/g, " ").slice(0, 160) : "none")); });
} catch (e) { E.log("◆ probe: " + (e && e.message || e)); }
}
async function readCo(E, name, R) {
probe(E, "start"); var L = E.L, J = E.job, q = null, t0 = Date.now(), arr, n; R.how = "direct"; if (!J.slow && L.tp && L.cols && L.cols.length) { try { q = await directQ(E, name); } catch (e) { if (e === "stop" || (e && e.nolab)) throw e; if (e && e.noco) throw e; E.log("direct: " + (e && e.learn ? "learn " + e.learn.join(",") : String(e && e.message || e).slice(0, 90))); E.redo = e && e.learn && e.learn[0] !== "base" ? e.learn : []; if (e && e.learn && e.learn.indexOf("base") >= 0) L.o0 = null; } } if (!q) { R.how = "screen"; q = await screenQ(E, name); }
arr = q.a && q.a.arr ? q.a.arr.slice(0, 5000) : null; if (q.scroll) await scrollRead(E, q, R); else if (q.codes) await codesRead(E, q, R); else await bigRead(E, q, R); if (E.once) { Object.assign(L, E.once); E.once = null; E.noKeep = 1; } R.ms = Date.now() - t0; R.z = E.z || 0; if (R.b.length) { var bad = wrongF(E, E.f, blkT(E, R.b)); if (bad.length) { R.odd = bad.map(function (k) { return FK[k] ? FK[k].lab : k === "demo" ? "Demo phone included" : k; }); E.log("not kept: " + bad.join(",")); } if (!q.scroll) await wordsRun(E, name, R, arr); }
}
async function companies(E, cos) {
if (RPX) return ["All India"];
cos = (cos || []).filter(Boolean); if (!E.CL) await until(function () { return coCL(E); }, cos.indexOf("*") >= 0 ? 5000 : 900, 50); var lab = (coLabel(E.cos) || {}).name; if (!E.co0 && lab) E.co0 = lab; if (!cos.length) { if (!lab) throw "No state company is chosen"; return [lab]; }
if (cos.indexOf("*") >= 0) { if (!E.full) { try { var cur = coLabel(E.cos), was = coTexts(E), p = cur && await coOpen(E, function () { var c = coLabel(E.cos) || cur, x = coPop(c) || coNew(E, c, was); return x && x.items.length > 2 ? x : null; }); if (p) { var sb = scrollBox(p.box), y = -1; E.seen = (E.seen || []).concat(p.items.map(function (x) { return x.name; }).filter(isCo)); while (sb && sb.scrollTop !== y) { y = sb.scrollTop; sb.scrollTop += Math.max(60, sb.clientHeight * 0.8); await sleep(60); var q = coPop(coLabel(E.cos) || cur); if (q) E.seen = E.seen.concat(q.items.map(function (x) { return x.name; }).filter(isCo)); } esc0(); if (cur) pressIt(cur.el); await sleep(150); esc0(); } } catch (e) { E.log("companies: " + e); } } cos = coList(E).filter(function (c) { return !/^all$/i.test(c); }); if (!cos.length) throw "vWork's list of state companies couldn't be read"; var kn = lab; cos.sort(function (a, b) { return (coSame(b, kn) ? 1 : 0) - (coSame(a, kn) ? 1 : 0); }); return cos; }
return cos.map(function (c) { return realCo(E, c); }).filter(function (c, i, a) { return a.indexOf(c) === i; });
}
async function invMain(E) { try { await invMain1(E); } catch (e) { if (!(e && e.frame) || E.ch) throw e; await frameRun(E, E.list); } }
async function invMain1(E) {
var J = E.job, list, i, R, m; imsHooks(); if (E.ch) { if (!(await until(function () { return onRep("i"); }, 60000, 50))) throw "The filters of String Query didn't appear"; mkEng(E); list = E.list; invSave(E); if (J.op === "opts") return optsMain(E, list); }
else {
E.step(3, "Opening vWork…"); if (!(await until(function () { return atTop(E) || (RPX && onR()); }, 60000, 40))) throw "vWork didn't open. Please check the login"; mkEng(E); list = E.list || await companies(E, J.cos); E.list = list; invSave(E); if (J.op === "cos") { E.CO = coList(E); return; }
if (!RPX && (E.fr || E.frT)) {
var LT = (J.learn || {}).tp, F0 = !E.fr && LT && LT.con ? coFields(E, LT, list[0]) : null; E.step(5, "Opening String Query…"); if (!E.fr && !(F0 && !F0.bad && F0.n) && !(E.sw && E.sw.u && F0 && !F0.bad)) await scrCo(E, list[0]); if ((await openI(E)) === "frame") throw { frame: 1 };
}
if (J.op === "opts") return optsMain(E, list);
}
for (i = E.RR.length; i < list.length; i++) {
E.ci = i; E.p0 = 6 + 88 * i / list.length; E.p1 = 88 / list.length; E.pct = Math.round(E.p0); R = { co: list[i], T: -1, n: 0, n0: 0, b: [], ms: 0 }; E.R = R; E.say(list[i] + (list.length > 1 ? " · " + (i + 1) + " of " + list.length + " state companies" : "") + "…");
try { await readCo(E, list[i], R); } catch (e) { if (e && e.frame) throw e; if (e === "stop") { E.RR.push(R); throw e; } m = e && e.noco ? "not in vWork's company list" : e && e.nolab ? "“" + e.nolab[1] + "” is not in vWork's list “" + e.nolab[0] + "”" : String(e && e.message || e || "?").slice(0, 200); R.err = m; if (list.length === 1 || (e && e.open) || /login/.test(m)) { E.RR.push(R); throw m; } E.log(list[i] + ": " + m); } R.co = E.now || R.co; E.prog = null; E.RR.push(R); invSave(E);
}
harvest(E); if (E.dirty && onR() && !J.app) try { await resetAll(E); } catch (e) { } await back1(E);
}
function harvest(E) {
var H = E.job.hint, L = E.L; if (!RPX || !H) return; var nm = E.now || (E.list || [])[0] || "*", C = E.lists[nm] = E.lists[nm] || {};
Object.keys(H).forEach(function (k) { if (C[k] || !FK[k] || !(H[k] || []).length) return; if (L.opt[k]) { C[k] = L.opt[k]; return; } try { var S = listsWith(H[k].slice(0, 80)).filter(function (x) { var A = x.arr, u = {}; if (!A || A.length > 4000 || x.n < 2 || x.n < Math.min(H[k].length, A.length) * 0.5) return false; A.forEach(function (o) { u[String(o && o[x.lk])] = 1; }); return Object.keys(u).length >= A.length * 0.9; }).sort(function (a, b) { return b.n - a.n; })[0]; if (S) C[k] = conv(S.arr, { lk: S.lk, ck: S.ck }); } catch (e) { } });
E.log("lists from the page: " + Object.keys(C).join(","));
}
async function optsMain(E, list) {
var J = E.job, L = E.L, K = (J.keys || FD.filter(function (f) { return f.t !== "text" && f.t !== "date"; }).map(function (f) { return f.k; })), nm = list[0], cx = null, need, i, k; E.ci = 0; E.step(10, "Lists of " + nm + "…"); need = K.filter(function (x) { return !L.opt[x] && !(L.src[x] && L.src[x].vk); });
if (!need.length && L.tp) { cx = await goCo(E, nm); if (cx) { E.now = nm; } } if (need.length || !cx) { E.f = {}; if (need.length) { for (i = 0; i < need.length; i += 6) { E.step(12 + 40 * i / need.length, "Learning vWork's lists…"); try { await train(E, nm, need.slice(i, i + 6)); } catch (e) { if (e === "stop" || (e && (e.frame || e.open))) throw e; E.log("lists: " + (e && e.nolab || e)); } } } else await scrCo(E, nm); cx = {}; E.now = nm; } await hdrsOn(E);
for (i = 0; i < K.length; i++) { k = K[i]; if (L.opt[k]) continue; E.step(55 + 40 * i / K.length, "Reading vWork's list “" + FK[k].lab + "”…"); try { await fetchList(E, k, cx); } catch (e) { if (e === "stop") throw e; E.log(k + ": " + String(e && e.message || e).slice(0, 60)); } } if (RPX) { var C1 = E.lists[nm] = E.lists[nm] || {}; K.forEach(function (x) { if (L.opt[x] && !C1[x]) C1[x] = L.opt[x]; }); harvest(E); }
if (E.dirty && onR()) try { await resetAll(E); } catch (e) { } await back1(E);
}
function invSave(E) {
try { var o = JSON.stringify({ id: E.id, list: E.list, RR: E.RR, co0: E.co0, born: E.born, nB: E.B.length + (E.b0 || 0), SP: E.SP || null, twice: E.twice, L: E.fr ? { F: {}, opt: {}, src: {}, cols: [] } : E.L, t1: E.t1, fix: E.fix, unk: E.unk, nq: E.nq || 0, by: E.by || 0, retry: E.retry || 0, prog: E.prog || null, restarts: E.restarts, rs0: E.rs0 || 0, fr: E.fr ? 1 : 0, chS: E.chS || "", vOk: E.vOk || null, noF: E.noF || 0, noQ: E.noQ || 0, aft: E.aft || null }); if (E.ch) { E.sv = o; E.svn = (E.svn || 0) + 1; } else sessionStorage.setItem("__biinv", o); } catch (e) { }
}
function b64(u) { var s = "", i; for (i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); }
function line1(E, i) { var b = E.B[i]; return JSON.stringify({ i: b.i + (E.b0 || 0), co: b.co, n: b.n, z: b.z, b: b.u ? b64(b.u) : "" }); }
function partOut(E, job) {
if (E.fr) return job.stream && E.pq.length ? { s: "part", id: E.id, pct: Math.round(E.pct || 5), msg: E.pq.shift() } : null;
if (!job.stream || !E.out.length) return null; var L = [], sz = 0; while (E.out.length && (!L.length || sz + E.B[E.out[0]].z < 9e6)) { var i = E.out.shift(); L.push(line1(E, i)); (E.oix = E.oix || []).push(i); sz += E.B[i].z; E.kept = (E.kept || 0) + E.B[i].z; if (E.kept > 16e7) E.B[i].u = null; } return { s: "part", id: E.id, pct: Math.round(E.pct || 5), msg: "{\"say\":" + JSON.stringify((E.last || {}).msg || "") + ",\"L\":[" + L.join(",") + "]}" };
}
function chPart(E) {
if (E.hold) return E.hold; E.oix = []; var S = partOut(E, { stream: 1 }); if (S) { S.pn = E.pn = (E.pn || 0) + 1; E.hold = S; E.hix = E.oix; } return S;
}
function frEnd(E, r) {
frSmall(E);
if (!E.job.stream && E.pq.length) { var PQ = E.pq; E.pq = []; r.parts = PQ.length; W.__biLogPart = function (k) { return PQ[k] || ""; }; } r.ms = Date.now() - (E.t1 || E.born); E.fin = W.__biInvDone = r; try { sessionStorage.removeItem("__biinv"); } catch (e) { } return r;
}
function stopT(E) { var n = E.B.reduce(function (s, b) { return s + b.n; }, 0); return "Stopped" + (n ? ". " + nf(n) + " rows were read until then" : ""); }
function invFin(E, s, msg) {
if (E.fin) return E.fin; try { E.endEng && E.endEng(); } catch (e) { } smaller(E); frSmall(E); var L = E.L, SP = E.SP, n = 0, T = 0, sh = 0, per, cols = (SP ? SP.cols : L.cols || []).map(function (c) { return { h: c[0], f: c[1], x: c[5] ? 1 : 0 }; }), ln, nCo = 0;
(L.cols || []).forEach(function (c, i) { var kd = { businessstatus: "st", backgroundstatus: "bg", salesareatype: "at", category: "cat" }[nc(c[0])]; if (!kd || !c[3] || !E.unk[i]) return; Object.keys(E.unk[i]).forEach(function (r) { var w = c[3][r] == null && likeW(r, kd); if (w) c[3][r] = w; }); if (kd !== "bg") return; var kn = Object.keys(c[3]), un = Object.keys(E.unk[i]).filter(function (r) { return c[3][r] == null; }); if (kn.length === 1 && un.length === 1) c[3][un[0]] = /^act/i.test(c[3][kn[0]]) ? "Not activated" : "Activated"; });
if (SP) (L.cols || []).forEach(function (c, i) { if (!cols[i] || cols[i].x) return; if (c[1] && !SP.cols[i][1]) { var h = SP.cols.findIndex(function (x) { return x[5] && x[1] === c[1]; }); if (h >= 0) { cols[i].al = h; cols[i].f = c[1]; if (c[3]) E.fix[h] = Object.assign(E.fix[h] || {}, c[3]); } } if (c[3] && E.unk[i]) Object.keys(E.unk[i]).forEach(function (r) { if (c[3][r] != null) (E.fix[i] = E.fix[i] || {})[r] = c[3][r]; }); });
per = E.RR.map(function (R) { if (!R.n && R.b.length && !R.rs) { var C0 = countIt(E, R.b); R.n = C0.n; if (!R.err && s !== "done") R.short = Math.max(0, R.T - C0.n); E.twice = E.twice.concat(C0.twice); } n += R.n || 0; T += Math.max(0, R.goal != null ? R.goal : R.T); sh += R.short || 0; if (!R.err) nCo++; return { co: R.co, T: R.goal != null ? R.goal : R.T, n: R.n || 0, short: R.short || 0, rest: R.rest || 0, cut: R.cut || 0, err: R.err || "", how: R.how || "", ms: R.ms, z: R.z || 0, parts: R.parts || 1, odd: R.odd || null, slow: R.slow || 0, asked: R.asked || 0, re: R.re || 0, b: (R.b0 || []).concat(R.b.map(function (i) { return i + (R.rs ? 0 : E.b0 || 0); })) }; });
ln = E.noKeep ? null : { v: 1, w2: RPX ? 1 : undefined, tp: L.tp, o0: L.o0, o1: L.o1 || null, g: L.g, sc: L.sc, lp: L.lp, tt: L.tt, ct: L.ct || null, im: L.im, im2: L.im2, z: L.z || 0, win: L.win, winT: L.winT || 0, cp: L.cp || null, cu: L.cu || null, cl: L.cl || null, cmax: L.cmax || 0, cols: E.nx ? E.nx.c : L.cols || [], cb: E.nx ? { by: E.nx.by, w: 0 } : L.cb || null, F: L.F, opt: L.opt, src: L.src, demo0: L.demo0, seekF: L.seekF || 0, sw: E.sw && !E.swBad ? E.sw : null, pg: location.origin, at: Date.now() }; if (ln && L.cp && ln.lp && ln.lp[0] === "x") ln = null; if (ln && (!ln.tp || (ln.cols[0] && /^c\d+$/.test(ln.cols[0][1])))) ln = null;
var secs = (Date.now() - (E.t1 || E.born)) / 1000; if (s === "done" && !msg) msg = E.job.op === "opts" ? "✓ vWork's lists are here" : E.job.op === "cos" ? "✓ " + (E.CO || []).length + " state companies" : "✓ " + nf(n) + " rows" + (E.RR.length > 1 ? " of " + nCo + " state companies" : E.RR[0] ? " of " + E.RR[0].co : "") + (sh ? " (" + nf(sh) + " less than vWork's total)" : "") + " · " + cols.filter(function (c) { return !c.x; }).length + " columns · " + (secs < 90 ? secs.toFixed(1) + " s" : Math.floor(secs / 60) + " min " + Math.round(secs % 60) + " s");
E.fin = { s: s, mode: "inv", op: E.job.op || "run", id: E.id, msg: msg, rv: "28.12b", hb: (L.cb || {}).by || "", n: n, res: { cols: cols, nv: SP ? SP.nv : cols.length, key: SP ? SP.key : -1, per: per, twice: E.twice.map(function (x) { return [x[0] + (E.b0 || 0), x[1]]; }).slice(0, 200000), fix: E.fix, al: 0, cos: coList(E), stay: E.stay || "", co0: E.co0 || "", lists: E.lists, base: E.base || null, nB: E.B.length + (E.b0 || 0), by: E.by || 0, nq: E.nq || 0, retry: E.retry || 0, f: E.job.f || {}, aft: E.aft || null }, learn: ln, ms: Math.round(secs * 1000), log: E.logs };
if (!E.job.stream && E.B.length) { var M = Math.ceil(E.B.length / 190), PL = []; for (var i = 0; i < E.B.length; i += M) PL.push([i, Math.min(E.B.length, i + M)]); E.fin.parts = PL.length; W.__biLogPart = function (k) { var r = PL[k], A = [], q; if (!r) return ""; for (q = r[0]; q < r[1]; q++) A.push(line1(E, q)); return "{\"L\":[" + A.join(",") + "]}"; }; } W.__biInvDone = E.fin; try { sessionStorage.removeItem("__biinv"); } catch (e) { } return E.fin;
}
function moves(E) {
var L = E.last || {}, s = [Math.round(E.pct || 0), L.msg, E.nq, E.by, E.out.length, (E.pq || []).length, E.ci, (E.par || {}).seq, E.svn, E.frMv, E.tapN].join("|"), t = Date.now(), dt = Math.min(2500, t - (E.wdL || t)); E.wdL = t;
if (s !== E.wdS || E.login || L.s === "you" || E.want) { if (s !== E.wdS) E.mv = (E.mv || 0) + 1; E.wdS = s; E.wdA = 0; return true; } E.wdA = (E.wdA || 0) + dt; return E.wdA < (E.ch ? 200000 : 240000);
}
W.__biInvRun = function (job) {
try {
useRep(job.rep); wideView(); slWake(); var E = W.__biInvE, D1 = W.__biInvDone, S, ok1, lp; if (job.op === "keep") {
if (E && E.id === job.of && E.fr) { if (E.kp !== job.id) { E.kp = job.id; E.kpL = (job.L || []).filter(function (i) { return E.LN && E.LN[i]; }); E.kpN = E.kpL.length; } var kl = [], kz = 0; while (E.kpL.length && (!kl.length || kz < 9e6)) { var kx = E.LN[E.kpL.shift()]; kl.push(JSON.stringify(kx)); kz += (kx.b || "").length; } return out(kl.length ? { s: "part", id: E.id, pct: 95, msg: "{\"say\":\"\",\"L\":[" + kl.join(",") + "]}" } : { s: "done", mode: "inv", op: "keep", id: job.id, n: E.kpN, msg: "✓" }); }
if (!E || !E.B || E.id !== job.of) return out({ s: "err", msg: "The rows are no longer kept in vWork's window" }); if (!E.kp || E.kp !== job.id) { E.kp = job.id; E.out = (job.L || []).map(function (i) { return i - (E.b0 || 0); }).filter(function (i) { return E.B[i] && E.B[i].u; }); E.kpN = E.out.length; } S = partOut(E, { stream: 1 }); return out(S || { s: "done", mode: "inv", op: "keep", id: job.id, n: E.kpN, msg: "✓" }); }
if (job.child && E && E.id === job.id && job.par) {
lp = E.par = job.par; if (E.hold && lp.pn >= E.hold.pn) { (E.hix || []).forEach(function (i) { E.B[i].u = null; }); E.hold = null; } if (E.sv && lp.sv >= E.svn) E.sv = ""; if (lp.tapped > (W.__biTapped || 0)) W.__biTapped = lp.tapped;
}
if (D1 && D1.id === job.id) return out((E && E.id === job.id && (E.ch ? chPart(E) : partOut(E, job))) || D1); W.__biImsOn = 1; imsHooks();
if (!E || E.id !== job.id) {
if (job.child && !job.cos) return out({ s: "need" }); ok1 = job.learn && job.learn.v === 1 && job.learn.tp && (job.learn.pg || job.learn.tp.o) === location.origin;
var ln = ok1 ? clone(job.learn) : {}; if (RPX && ln.tp && !ln.w2) ln = {}; if (RPX) ln.w2 = 1;
ln.F = ln.F || {}; ln.opt = ln.opt || {}; ln.src = ln.src || {}; ln.cols = ln.cols || []; if (!ln.cols.length && job.cols0) ln.cols = [];
E = { id: job.id, job: job, f: job.f || {}, L: ln, cos: (job.known || []).slice(), tpl: {}, sw: (ok1 || !job.child ? (job.learn || {}).sw : null) || job.sw || null, logs: [], born: Date.now(), lists: {}, B: [], KY: [], FC: [], RG: [], out: [], RR: [], unk: {}, fix: {}, twice: [], drop: {}, own: {}, raw: {}, bad: {}, ren: null, restarts: 0, co0: "", pq: [] };
if (job.child) { E.ch = 1; E.par = job.par || {}; E.list = job.cos; E.t1 = job.t1; if (job.CL) E.CL = job.CL; E.full = 1; if (Date.now() - (E.par.at || 0) < 8000) E.swT = E.par.at; S = job.S ? pj(job.S) : null; } else { if (!ok1 && !job.rep && job.learn && job.learn.tp) E.frT = 1; try { S = JSON.parse(sessionStorage.getItem("__biinv") || "null"); } catch (e) { S = null; } }
if (S && S.id === job.id) { ["list", "RR", "co0", "born", "SP", "twice", "L", "t1", "fix", "unk", "nq", "by", "retry", "prog", "chS", "vOk", "noF", "noQ"].forEach(function (k) { if (S[k] != null) E[k] = S[k]; }); if (S.fr) E.fr = 1; if (S.aft) { E.aft = S.aft; E.f = Object.assign({}, E.f); Object.keys(S.aft).forEach(function (k) { delete E.f[k]; }); } E.b0 = S.nB || 0; E.RR.forEach(function (R) { R.rs = 1; }); E.restarts = E.RR.length > (S.rs0 || 0) ? 1 : (S.restarts || 0) + 1; if (E.twice.length) E.twice = E.twice.map(function (x) { return [x[0] - E.b0, x[1]]; }); }
E.log = function (m) { E.logs = E.logs.concat(String(m)).slice(RPX ? -150 : -30); }; E.say = function (m) { E.last = { s: "run", pct: Math.round(E.pct || 5), msg: m }; }; E.step = function (p, m) { E.pct = p; E.say(m); }; W.__biInvE = W.__biImsE = E; E.rs0 = E.RR.length; E.step(E.ch ? 6 : 2, E.ch ? "String Query is open…" : "Opening vWork…");
}
W.__biImsE = E; if (job.tapOk) E.tapOk = 1; if (job.stop && !E.stp) E.stop = E.stp = 1; var lg = loginPage(job); if (lg) { if (E.stop) return out(invFin(E, "stopped", "Stopped")); E.login = 1; return out(E.ch ? { s: "login", cap: lg.cap } : lg); } E.login = 0;
if (!E.on) { E.on = 1; if (!E.t1) E.t1 = Date.now(); invSave(E); if (E.restarts > 25) return out(invFin(E, "err", "vWork reloads again and again")); invMain(E).then(function () { invFin(E, "done", ""); }, function (e) { if (e === "stop") { E.stop = 0; back1(E).then(function () { invFin(E, "stopped", stopT(E)); }, function () { invFin(E, "stopped", stopT(E)); }); return; } var m = String(e && e.message || e || "Something went wrong").slice(0, 260); E.stop = 0; back1(E).then(function () { invFin(E, "err", m); }, function () { invFin(E, "err", m); }); }); }
if (!E.fin && !moves(E)) { var hm = String((E.last || {}).msg || ""); E.log("stood still at: " + hm.slice(0, 90)); E.stop = 1; invFin(E, "err", "vWork didn't go on for some minutes at “" + hm.replace(/…$/, "") + "”. Please start again"); }
if (E.ch) { S = chPart(E); if (S) return out(S); S = Object.assign({}, W.__biInvDone && W.__biInvDone.id === E.id ? W.__biInvDone : E.last); if (E.sv && !E.out.length) { S.sv = E.sv; S.svn = E.svn; } if (E.want && lp && E.want.n !== lp.seq) S.want = E.want; if (E.tap) S.tap = E.tap; if (E.big) S.big = 1; S.mv = E.mv || 0; return out(S); }
S = partOut(E, job); return out(S || (W.__biInvDone && W.__biInvDone.id === E.id ? W.__biInvDone : E.tap ? Object.assign({}, E.last, { tap: E.tap }) : E.last));
} catch (e) { return out({ s: "run", pct: 4, msg: "…" + String(e && e.message || e).slice(0, 90) }); }
};
})();
