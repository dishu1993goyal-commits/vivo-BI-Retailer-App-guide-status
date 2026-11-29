/* vivo BI · vWork report reader (in-vwork.vivo.xyz), runs after the person has logged in themselves.
   It opens a report, chooses the whole organisation (ALL), sets the month and presses Query, then reads the state rows
   straight from the table — nothing is changed, saved, submitted or exported. Called about once a second:
   window.__biVwRun(job), job = { id, mode: "vw", rep: "visit", from: "2026-11-01", to: "2026-11-30", preset: "This month" | "Last month" | "" }.
   Returns JSON { s: login|you|run|done|err|stopped, msg, pct, rows: [[heading…], [state row…]…], diag } */
(function () {
  var W = window, D = document, KEY = "__bivw";
  var REPS = {
    perm: { kind: "perm", title: "EMI Mgmt → First-generation permission configuration (import)" },
    app: { kind: "ana", saved: /^retailer app usability$/i, title: "Retailer App usability (Visit Details analysis)" },
    sd: { kind: "export", app: /^retailer support d/i, last: 1, file: /retailer issue feedback/i, title: "Retailer Support Desk" },
    comp: { kind: "export", app: /^competitor tracking$/i, menu: /^upload (history|records?)$/i, col: /^creation time\b/i, fields: [/^level i agent$/i, /^store code$/i, /^creation time$/i], names: "Level I agent, Store code, Creation time", file: /^upload record/i, title: "Competition upload records" },
    visit: { app: /^visit form$/i, menu: /^personnel visit( report)?$/i, dim: /^by area$/i, date: /date of visit/i, first: /^sales area$/i, firstAs: "State", title: "Staff visit report by area" }
  };
  // vWork opens apps inside frames: look in the page and in every same-site frame
  function docs() { var out = [D]; for (var i = 0; i < out.length && i < 20; i++) { [].forEach.call(out[i].querySelectorAll("iframe,frame"), function (f) { try { var d = f.contentDocument; if (d && d.body && out.indexOf(d) < 0) { var r = f.getBoundingClientRect(); if (r.width > 0 && r.height > 0) out.push(d); } } catch (x) { } }); } return out; }
  function qa(sel) { var a = []; docs().forEach(function (d) { try { a.push.apply(a, d.querySelectorAll(sel)); } catch (x) { } }); return a; }
  function allText() { return docs().map(function (d) { return d.body ? d.body.innerText : ""; }).join("\n"); }
  function vis(e) { try { var r = e.getBoundingClientRect(); if (!(r.width > 0 && r.height > 0)) return false; var s = (e.ownerDocument.defaultView || W).getComputedStyle(e); return s.visibility !== "hidden" && s.display !== "none"; } catch (x) { return false; } }
  function txt(e) { return String((e && (e.innerText || e.textContent)) || "").replace(/\s+/g, " ").trim(); }
  function tap(e) { try { e.scrollIntoView({ block: "center" }); } catch (x) { } ["pointerdown", "mousedown", "pointerup", "mouseup"].forEach(function (t) { try { e.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: e.ownerDocument.defaultView || W })); } catch (x) { } }); e.click(); }
  function findAll(re) { var a = [].filter.call(qa("a,span,div,li,button,p,td,label"), function (e) { var t = txt(e); return t.length <= 40 && re.test(t) && vis(e); }); return a.filter(function (e) { return !a.some(function (o) { return o !== e && e.contains(o); }); }); }
  function find(re, root, maxLen) { var best = null; [].forEach.call((root ? root.querySelectorAll.bind(root) : qa)("a,span,div,li,button,p,td,label,h1,h2,h3,h4"), function (e) { var t = txt(e); if (t.length <= (maxLen || 40) && re.test(t) && vis(e) && (!best || best.contains(e))) best = e; }); return best; }
  var WN = "__bivw:";
  function load() {
    var a = null, b = null; try { a = JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch (e) { }

    return a && b ? ((b.sv || 0) > (a.sv || 0) ? b : a) : a || b;
  }
  // never write window.name: vWork's report window (外嵌 = embedded report) reads its own window.name for its sign-in
  // code, and overwriting it made every data request fail with "外嵌校验码有误". Only clear what older helpers left in the top page.
  try { if (W === W.top && String(W.name).indexOf(WN) === 0) W.name = ""; } catch (e) { }
  function save(S) { if (!S) return; S.sv = Date.now(); var j = JSON.stringify(S); try { sessionStorage.setItem(KEY, j); } catch (e) { } }
  // the report itself sits in a window from another vivo site (itbi-in / vform-in…) that this page can't read: open that window on its own
  function foreignFrame() {
    var best = null, ba = 0;
    [].forEach.call(D.querySelectorAll("iframe,frame"), function (f) { var ok = false; try { ok = !!f.contentDocument; } catch (x) { } if (ok || !vis(f)) return; var src = String(f.src || ""); if (!/^https:\/\/([a-z0-9-]+\.)*vivo\.(xyz|com|in)\//i.test(src) && !/^http:\/\/(localhost|127\.0\.0\.1):\d+\//.test(src)) return; var r = f.getBoundingClientRect(), ar = r.width * r.height; if (ar > ba && ar > innerWidth * innerHeight * 0.2) { ba = ar; best = src; } });
    return best;
  }
  // pick a date range on an open calendar (any picker): month header "Nov 2026" → start day → end day → OK
  var MN3 = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  function calHeads(root) { return leaf(/^([a-z]{3,9})\s*(\d{4})$|^(\d{4})\s*([a-z]{3,9})$|^(\d{4})\s*年\s*(\d{1,2})\s*月$/i, root).map(function (e) { var t = txt(e).toLowerCase(), m = t.match(/([a-z]{3})[a-z]*\s*(\d{4})|(\d{4})\s*([a-z]{3})|(\d{4})\s*年\s*(\d{1,2})/), y, mo; if (!m) return null; if (m[1]) { y = +m[2]; mo = MN3.indexOf(m[1]); } else if (m[3]) { y = +m[3]; mo = MN3.indexOf(m[4]); } else { y = +m[5]; mo = +m[6] - 1; } return mo < 0 ? null : { e: e, k: y * 12 + mo }; }).filter(Boolean); }
  function calPick(a, b) {
    var ka = +a.slice(0, 4) * 12 + (+a.slice(5, 7) - 1), H = calHeads(); if (!H.length) return "noheader";
    var h = H.filter(function (x) { return x.k === ka; })[0];
    if (!h) { var dir = H[0].k > ka ? -1 : 1, nav = [].filter.call(qa("button,span,a,i"), function (e) { var c = String(e.className && e.className.baseVal != null ? e.className.baseVal : e.className); return vis(e) && (dir < 0 ? /prev(?!.*year)|[‹<](?!<)/.test(c + " " + txt(e)) && !/super-prev|prev-year|«/.test(c + txt(e)) : /next(?!.*year)|[›>](?!>)/.test(c + " " + txt(e)) && !/super-next|next-year|»/.test(c + txt(e))); }); if (nav[0]) tap(nav[0]); return "nav"; }
    var mine = function (hh, e) { var r = e.getBoundingClientRect(), cx = r.left + r.width / 2, d0 = Math.abs(cx - (hh.getBoundingClientRect().left + hh.getBoundingClientRect().width / 2)); return !H.some(function (o) { var ob = o.e.getBoundingClientRect(); return o.e !== hh && ob.bottom <= r.top + 2 && Math.abs(cx - (ob.left + ob.width / 2)) < d0; }); };
    var hb = h.e.getBoundingClientRect(), cells = [].filter.call(qa("td,div,span"), function (e) { var r = e.getBoundingClientRect(), cl = String(e.className || "") + " " + String((e.parentElement || {}).className || ""); return vis(e) && !e.children.length && /^\d{1,2}$/.test(txt(e)) && r.top >= hb.bottom - 2 && r.top < hb.bottom + 320 && Math.abs(r.left + r.width / 2 - (hb.left + hb.width / 2)) < 200 && mine(h.e, e) && !/disabled|other|prev-month|next-month|not-current|-out|cell-out|is-other/i.test(cl); });
    var cellOf = function (d) { var n = +d.slice(8); return cells.filter(function (e) { return +txt(e) === n; }).sort(function (p, q) { return n > 20 ? q.getBoundingClientRect().top - p.getBoundingClientRect().top : p.getBoundingClientRect().top - q.getBoundingClientRect().top; })[0]; };
    var c0 = cellOf(a); if (!c0) return "nocell";
    tap(c0);
    var kb = +b.slice(0, 4) * 12 + (+b.slice(5, 7) - 1), hb2 = H.filter(function (x) { return x.k === kb; })[0];
    if (!hb2) return "start";   // end month not shown: next tick moves the calendar
    if (hb2 !== h) { hb = hb2.e.getBoundingClientRect(); cells = [].filter.call(qa("td,div,span"), function (e) { var r = e.getBoundingClientRect(), cl = String(e.className || "") + " " + String((e.parentElement || {}).className || ""); return vis(e) && !e.children.length && /^\d{1,2}$/.test(txt(e)) && r.top >= hb.bottom - 2 && r.top < hb.bottom + 320 && Math.abs(r.left + r.width / 2 - (hb.left + hb.width / 2)) < 200 && mine(hb2.e, e) && !/disabled|other|prev-month|next-month|not-current|-out|cell-out|is-other/i.test(cl); }); }
    var c1 = cellOf(b); if (c1) tap(c1);
    var ok = [].filter.call(qa("button,a,span"), function (e) { return vis(e) && /^(ok|confirm|确定)$/i.test(txt(e)); })[0]; if (ok) setTimeout(function () { tap(ok); }, 120);
    return "picked";
  }
  // ---- report windows from other vivo sites: the helper runs inside them too (app 8.3 / browser helper 1.0.3) and this page passes the job on
  function subFrame(origin) { var best = null, ba = 0; [].forEach.call(D.querySelectorAll("iframe,frame"), function (f) { var src = String(f.src || ""); if (src.indexOf(origin) !== 0 || !vis(f)) return; var r = f.getBoundingClientRect(); if (r.width * r.height > ba) { ba = r.width * r.height; best = f; } }); return best; }
  function delegate(S, src) { var o = src.match(/^https?:\/\/[^\/]+/)[0]; S.deleg = o; S.subN = (S.subN || 0) + 1; S.subJob = Object.assign({}, S.job || {}, { id: S.id + "f" + S.subN, sub: true }); S.dt0 = S.tick; W.__biVwSub = null; save(S); }
  function hop(S, url, why) { S.hops = (S.hops || 0) + 1; save(S); if (S.hops > 6) return false; setTimeout(function () { location.href = url; }, 50); return true; }
  function out(o) { return JSON.stringify(o); }
  // vWork login page: the app may pass the login saved on this phone (job.fill) — fill user + password; the captcha (if any) is
  // always typed by the person. With no captcha on the page the app taps Log in once. Typed values go back to the app, which
  // offers to remember them (encrypted, on this phone only).
  function loginPage(job) {
    var pw = [].filter.call(qa("input[type=password]"), vis)[0]; if (!pw) return null;
    var d = pw.ownerDocument, ins = [].filter.call(d.querySelectorAll("input"), function (i) { return vis(i) && /^(text|email|tel|number|)$/i.test(i.type || "") && !i.readOnly && !i.disabled; });
    var cap = ins.filter(function (i) { return /captcha|verif|code|验证码/i.test((i.placeholder || "") + " " + (i.name || "") + " " + (i.id || "")); })[0] || null;
    var us = ins.filter(function (i) { return i !== cap && (i.compareDocumentPosition(pw) & 4); }); us = us[us.length - 1] || ins.filter(function (i) { return i !== cap; })[0] || null;
    var f = job && job.fill, done = false;
    if (f && f.p && !pw.value) { if (us && f.u && !us.value) setInput(us, f.u); setInput(pw, f.p); done = true; }
    if (f && f.p && !cap && pw.value && !W.__biAutoLogin) {   // no captcha: press Log in once for the person
      W.__biAutoLogin = 1;
      setTimeout(function () { var b = [].filter.call(d.querySelectorAll("button,input[type=submit],[role=button],a"), function (x) { return vis(x) && /^(log ?in|sign ?in|login|登录|submit)$/i.test((x.innerText || x.value || "").trim()); })[0]; if (b) tap(b); else if (pw.form) { if (pw.form.requestSubmit) pw.form.requestSubmit(); else pw.form.submit(); } }, 600);
    }
    return { s: "login", u: us ? us.value : "", p: pw.value, cap: !!cap, filled: done || !!(f && f.p) };
  }
  // a menu item that is already the open page (highlighted): tapping it again makes vWork reload the report window,
  // and the reloaded window fails with "外嵌校验码有误" (its one-time code was already used) — so never tap an open item
  function menuActive(re) {
    return leaf(re).some(function (e) { for (var k = 0, x = e; k < 4 && x && x.getAttribute; k++, x = x.parentElement) { var c = String(x.className && x.className.baseVal != null ? x.className.baseVal : x.className || ""); if (/(^|[\s_-])(active|selected|current|checked|on)(?=$|[\s_-])/i.test(c) || x.getAttribute("aria-selected") === "true" || x.getAttribute("aria-current")) return true; } return false; });
  }
  // the report window refused its embed code (外嵌校验码有误 = "embedded check code is wrong")
  function embedErr() { return /外嵌校验码|校验码有误|check\s*code\s*(is\s*)?(wrong|incorrect|invalid|error)/i.test(allText()); }
  function reloadFix(S, fin) {   // reload vWork once or twice: the menu opens the report again with a fresh code
    S.rl = (S.rl || 0) + 1;
    if (S.rl > 2) return fin("err", "vWork's report window keeps saying “外嵌校验码有误” (it refused its sign-in code). Open the report in vWork yourself once — if the table shows data, press 🤖 Get from vWork again. If vWork shows the same error to you, it is a vWork issue: tell vWork IT support.", { diag: diag(S) });
    S.deleg = null; S.ast = "find"; S.st = "open"; S.appTapped = 0; S.menuTapped = 0; S.vdT = null; S.at0 = S.tick; S.t0 = S.tick; S.rlT = S.tick; W.__biVwSub = null; save(S);
    setTimeout(function () { try { location.reload(); } catch (x) { } }, 150);
    return out({ s: "run", pct: 3, msg: "vWork's report window refused its code (外嵌校验码有误) — reloading vWork (" + S.rl + " of 2)…" });
  }
  function setInput(el, v) { el.focus(); try { el.select(); } catch (e) { } var ok = false; try { ok = el.ownerDocument.execCommand("insertText", false, v); } catch (e) { } if (!ok || el.value !== v) { Object.getOwnPropertyDescriptor((el.ownerDocument.defaultView || W).HTMLInputElement.prototype, "value").set.call(el, v); el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); } }
  function enter(el) { ["keydown", "keypress", "keyup"].forEach(function (t) { el.dispatchEvent(new KeyboardEvent(t, { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true })); }); }
  function busy() { return [].some.call(qa(".ant-spin-spinning,.ant-table-loading,.el-loading-mask,.ant-spin-dot"), vis); }
  function diag(S) {
    var heads = [].filter.call(qa("th"), vis).map(txt).filter(Boolean).slice(0, 30);
    var top = [].filter.call(qa("header *,[class*=header] *"), function (e) { return vis(e) && !e.children.length && txt(e).length > 1 && txt(e).length < 50 && e.getBoundingClientRect().top < 90; }).map(txt).slice(0, 25);
    var ins = [].filter.call(qa("input"), vis).map(function (i) { return (i.placeholder || "") + "=" + i.value; }).slice(0, 12);
    var fr = [].slice.call(D.querySelectorAll("iframe,frame")), blocked = fr.filter(function (f) { try { return !f.contentDocument; } catch (x) { return true; } }).length;
    return "step=" + S.st + "/" + (S.ast || "") + " frames=" + fr.length + (blocked ? " (" + blocked + " not readable: " + fr.map(function (f) { return String(f.src).slice(0, 60); }).join(" ; ") + ")" : "") + " url=" + location.pathname + location.hash.slice(0, 60) + " | headings=" + heads.join("/") + " | top=" + top.join("/") + " | inputs=" + ins.join(", ");
  }
  // the organisation switch at the top right ("Rajasthan - Bubugao …" → ALL)
  function orgTrigger() {
    var c = [].filter.call(qa("div,span,a"), function (e) { var r = e.getBoundingClientRect(), t = txt(e); return vis(e) && r.top < 90 && r.left > innerWidth * 0.45 && t.length > 1 && t.length < 60 && !/homepage|frequently|vwork|v·work/i.test(t) && (/ - |^all$/i.test(t)) && !e.querySelector("input"); });
    c = c.filter(function (e) { return !c.some(function (o) { return o !== e && e.contains(o); }); });
    return c[0] || null;
  }
  // the visible table: headings + level-0 (top) rows
  function table(R) {
    var t = [].filter.call(qa("table"), function (x) { return vis(x) && x.querySelector("th"); }), heads = null, rows = [];
    t.forEach(function (x) { var th = [].map.call(x.querySelectorAll("thead th"), txt); if (th.some(function (h) { return R.first.test(h); })) heads = th; });
    if (!heads) return null;
    var fi = heads.findIndex(function (h) { return R.first.test(h); }), best = {}, order = [];
    [].filter.call(qa("table"), vis).forEach(function (x) {   // header and body are often two separate tables
      [].forEach.call(x.querySelectorAll("tbody tr"), function (tr) {
        if (/ant-table-row-level-[1-9]/.test(tr.className) || /measure|placeholder|expanded-row/.test(tr.className) || tr.getAttribute("aria-hidden") === "true") return;
        var td = [].map.call(tr.children, txt); if (td.length < 3 || !td[fi] || /^\d+(\.\d+)?%?$/.test(td[fi])) return;
        var k = td[fi]; if (!best[k]) order.push(k); if (!best[k] || td.length > best[k].length) best[k] = td;   // fixed-column copies are shorter: keep the full row
      });
    });
    rows = order.map(function (k) { return best[k]; });
    return { heads: heads, fi: fi, rows: rows };
  }
  function fre(R) { return new RegExp(R.file.source.replace(/^\^/, "") + "[\\s_]*(\\d{14})", "i"); }
  function ready() { var R = REPS[(load() || {}).rep] || {}; return R.kind === "export" ? (R.col ? [].some.call(qa("th,[class*=header] *,[class*=title]"), function (e) { return vis(e) && R.col.test(txt(e)); }) : [].some.call(qa("button,a,span"), function (e) { return vis(e) && /^export\b.{0,3}$/i.test(txt(e)); })) : !!(find(R.dim) || find(R.date)); }
  function t14() { var d = new Date(Date.now() - 600000), p = function (n) { return ("0" + n).slice(-2); }; return "" + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds()); }
  function pager() { var n = [].filter.call(qa(".ant-pagination-next,.el-pagination .btn-next,.btn-next"), vis)[0]; if (!n) return null; if (/disabled/.test(n.className) || n.getAttribute("aria-disabled") === "true" || n.disabled) return null; return n; }

  // ---- Retailer App logs: IT Operations → Visit Details → the saved analysis "Retailer app usability" (rows Job No. · Menu path · Visit Date, value COUNT).
  // For each slice of the month: set the Visit Date filter, Generate, then "Copy data" (the copied rows are caught here as vWork copies them) — the result shows at most 10,000 rows, so the month is read in slices.
  function addDays(d, n) { var x = new Date(d + "T00:00:00"); x.setDate(x.getDate() + n); return x.getFullYear() + "-" + ("0" + (x.getMonth() + 1)).slice(-2) + "-" + ("0" + x.getDate()).slice(-2); }
  function slices(a, b, n) { var o = []; for (var d = a; d <= b; d = addDays(d, n)) { var e = addDays(d, n - 1); o.push([d, e > b ? b : e]); } return o; }
  function hookCopy() {
    docs().forEach(function (d) { var w = d.defaultView; if (!w || w.__biCopyHook) return; w.__biCopyHook = 1;
      var keep = function (t) { if (t && String(t).length > 20) W.__biCopied = String(t); };
      try { if (w.navigator.clipboard) { var wt = w.navigator.clipboard.writeText; w.navigator.clipboard.writeText = function (t) { keep(t); try { return wt.call(w.navigator.clipboard, t); } catch (x) { return Promise.resolve(); } }; } } catch (x) { }
      try { var sd = w.DataTransfer.prototype.setData; w.DataTransfer.prototype.setData = function (f, t) { if (/text/.test(f)) keep(t); return sd.apply(this, arguments); }; } catch (x) { }
      try { var ex = d.execCommand; d.execCommand = function (c) { if (/copy/i.test(c)) { var a = d.activeElement; keep(a && "value" in a && a.value ? a.value : String(w.getSelection())); } return ex.apply(d, arguments); }; } catch (x) { }
      try { var co = w.URL.createObjectURL; w.URL.createObjectURL = function (b) { try { if (b && b.size > 100) W.__biBlob = b; } catch (x) { } return co.apply(w.URL, arguments); }; } catch (x) { }
    });
  }
  // catch vWork's own "Download data" file (a blob made in the page, or a link) instead of saving it on the phone
  function hookDl() {
    docs().forEach(function (d) { var w = d.defaultView; if (!w || w.__biDlHook) return; w.__biDlHook = 1;
      var blobs = {}, rec = function (u, n) { if (!u || W.__biDl) return false; u = String(u); var b = blobs[u]; if (b) { W.__biDl = { blob: b, name: n || "" }; return true; } if (/^https?:/i.test(u) && /xls|download|export|file/i.test(u + " " + (n || ""))) { W.__biDl = { url: new URL(u, d.baseURI).href, name: n || "" }; return true; } return false; };
      try { var co = w.URL.createObjectURL; w.URL.createObjectURL = function (b) { var u = co.apply(w.URL, arguments); try { if (b && b.size > 50) blobs[u] = b; } catch (x) { } return u; }; } catch (x) { }
      try { var ac = w.HTMLAnchorElement.prototype.click; w.HTMLAnchorElement.prototype.click = function () { if (rec(this.href, this.download)) return; return ac.apply(this, arguments); }; } catch (x) { }
      try { var ad = w.HTMLAnchorElement.prototype.dispatchEvent; w.HTMLAnchorElement.prototype.dispatchEvent = function (ev) { if (ev && ev.type === "click" && rec(this.href, this.download)) return false; return ad.apply(this, arguments); }; } catch (x) { }
      try { d.addEventListener("click", function (ev) { var a = ev.target && ev.target.closest && ev.target.closest("a[href]"); if (a && (a.hasAttribute("download") || /^blob:/.test(a.href)) && rec(a.href, a.getAttribute("download"))) { ev.preventDefault(); ev.stopPropagation(); } }, true); } catch (x) { }
      try { var wo = w.open; w.open = function (u) { if (rec(u, "")) return null; return wo.apply(w, arguments); }; } catch (x) { }
    });
  }
  function parseCopy(t, S) {   // tab-separated: Job No. · Menu path · Visit Date · count
    var L = String(t).split(/\r?\n/).filter(function (x) { return x.trim(); }).map(function (x) { return x.split("\t"); });
    var hi = L.findIndex(function (r) { return r.some(function (c) { return /menu\s*path/i.test(c); }); }); if (hi < 0) return null;
    var H = L[hi].map(function (c) { return c.trim().toLowerCase(); }), ci = function (re) { return H.findIndex(function (h) { return re.test(h); }); };
    var cj = ci(/^job\s*no\.?$/), cm = ci(/menu\s*path/), cd = ci(/visit\s*date/), cn = H.findIndex(function (h, i) { return i !== cj && /job\s*no|count/.test(h); });
    if (cj < 0 || cm < 0 || cd < 0) return null;
    var fz = S.fz || (S.fz = []), out = [], bad = 0;
    L.slice(hi + 1).forEach(function (r) { var id = String(r[cj] || "").trim(), m = String(r[cm] || "").trim(), dd = String(r[cd] || "").trim().slice(0, 10).replace(/\//g, "-"), n = cn >= 0 ? parseFloat(r[cn]) : 1;
      if (!id || !m || !/^\d{4}-\d\d-\d\d$/.test(dd) || /^total/i.test(id)) return; if (dd < S.cur[0] || dd > S.cur[1]) { bad++; return; }
      var fi = fz.indexOf(m); if (fi < 0) { fi = fz.length; fz.push(m); } out.push(id + "|" + fi + "|" + dd + "|" + (isFinite(n) ? n : 1)); });
    return { rows: out, bad: bad };
  }
  // ---- Data exploration canvas (IT Operations → Visit Details → 🔍 Data exploration): drag fields, set filters
  function leaf(re, root) { var a = [].filter.call(root ? root.querySelectorAll("*") : qa("*"), function (e) { if (!vis(e)) return false; var t = txt(e); return t.length < 60 && re.test(t) && ![].some.call(e.children, function (c) { return re.test(txt(c)); }); }); return a; }
  function zone(name) {   // Row / Column / Value / Result Filter → { el, chips[], x, y } (where to drop)
    var lab = leaf(name === "filter" ? /^result filter$/i : new RegExp("^" + name + "$", "i"))[0]; if (!lab) return null;
    var lr = lab.getBoundingClientRect(), el = lab, r;
    for (var i = 0; i < 6 && el.parentElement; i++) { el = el.parentElement; r = el.getBoundingClientRect(); if (name === "filter" ? r.height >= 70 : r.width >= 300) break; }
    r = el.getBoundingClientRect();
    var chips = [].filter.call(el.querySelectorAll("*"), function (e) { var t = txt(e); return vis(e) && e !== lab && !e.contains(lab) && t && t.length < 600 && !/please drag|drag item|^row$|^column$|^value$|^result filter$/i.test(t) && e.children.length <= 6 && e.getBoundingClientRect().height < 400 && e.getBoundingClientRect().width > 40; });
    chips = chips.filter(function (e) { var inn = chips.filter(function (o) { return o !== e && e.contains(o); }); return !inn.length || (inn.length < 2 && !inn.some(function (o) { return txt(o).length >= txt(e).length * 0.6; })); });
    chips = chips.filter(function (e) { return !chips.some(function (o) { return o !== e && o.contains(e); }); });
    var x = name === "filter" ? r.left + r.width / 2 : Math.min(r.right - 40, Math.max(lr.right + 80, chips.length ? chips[chips.length - 1].getBoundingClientRect().right + 60 : lr.right + 80)), y = name === "filter" ? r.top + Math.min(r.height / 2, 40) : r.top + r.height / 2;
    return { el: el, chips: chips, x: x, y: y, doc: el.ownerDocument };
  }
  function hasChip(z, re) { return z && z.chips.some(function (c) { return re.test(txt(c)); }); }
  function fire(el, type, x, y, dt) {
    var w = el.ownerDocument.defaultView || W, o = { bubbles: true, cancelable: true, view: w, clientX: x, clientY: y, screenX: x, screenY: y, buttons: /up|end|drop/.test(type) ? 0 : 1, button: 0, pointerId: 1, isPrimary: true, pointerType: "mouse" };
    var ev; try { ev = /^drag|^drop/.test(type) ? new w.DragEvent(type, Object.assign(o, { dataTransfer: dt })) : /^pointer/.test(type) ? new w.PointerEvent(type, o) : new w.MouseEvent(type, o); } catch (x2) { ev = new w.MouseEvent(type, o); }
    el.dispatchEvent(ev);
  }
  function drag(src, z, mode) {   // mode 0: HTML5 drag & drop events · mode 1: mouse / pointer moves
    try { src.scrollIntoView({ block: "center" }); } catch (x) { }
    var r = src.getBoundingClientRect(), sx = r.left + Math.min(r.width / 2, 40), sy = r.top + r.height / 2, d = z.doc, tgt = d.elementFromPoint(z.x, z.y) || z.el;
    if (mode === 0) {
      var dt; try { dt = new (d.defaultView || W).DataTransfer(); } catch (x) { dt = null; }
      fire(src, "pointerdown", sx, sy); fire(src, "mousedown", sx, sy); fire(src, "dragstart", sx, sy, dt); fire(src, "drag", sx, sy, dt);
      fire(tgt, "dragenter", z.x, z.y, dt); fire(tgt, "dragover", z.x, z.y, dt); fire(tgt, "dragover", z.x + 2, z.y, dt); fire(tgt, "drop", z.x + 2, z.y, dt); fire(src, "dragend", z.x, z.y, dt);
    } else {
      fire(src, "pointerdown", sx, sy); fire(src, "mousedown", sx, sy);
      for (var i = 1; i <= 8; i++) { var x = sx + (z.x - sx) * i / 8, y = sy + (z.y - sy) * i / 8, e = d.elementFromPoint(x, y) || d.body; fire(e, "pointermove", x, y); fire(e, "mousemove", x, y); if (i === 8) { fire(e, "pointerover", x, y); fire(e, "mouseover", x, y); fire(e, "mouseenter", x, y); } }
      fire(tgt, "pointermove", z.x + 1, z.y); fire(tgt, "mousemove", z.x + 1, z.y); fire(tgt, "pointerup", z.x + 1, z.y); fire(tgt, "mouseup", z.x + 1, z.y);
    }
  }
  function dimItem(name, z) {   // the field in the Dimension list (left), exact name
    var re = new RegExp("^(t\\s+)?" + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$", "i"), zx = z ? z.el.getBoundingClientRect().left : innerWidth;
    var a = leaf(re).filter(function (e) { var r = e.getBoundingClientRect(); return r.left < zx - 20 && r.height < 40; });
    return a.sort(function (p, q) { return p.getBoundingClientRect().left - q.getBoundingClientRect().left; })[0];
  }
  function chipMenu(chip, re) {   // a chip's ▾ menu → item (Filter / Edit filter)
    var it = leaf(re).filter(function (e) { return e.getBoundingClientRect().height < 40; })[0]; if (it) { tap(it); return true; }
    for (var up = 0; up < 2 && chip.parentElement && chip.parentElement.getBoundingClientRect().height < 50 && txt(chip.parentElement).length < txt(chip).length + 6; up++) chip = chip.parentElement;
    var ic = [].filter.call(chip.querySelectorAll("i,svg,span,em,b"), function (e) { return vis(e) && (!txt(e) || /^[▾▼⌄v]$/.test(txt(e))); });
    ic.sort(function (p, q) { return q.getBoundingClientRect().right - p.getBoundingClientRect().right; });
    try { chip.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true })); chip.dispatchEvent(new MouseEvent("mouseover", { bubbles: true })); } catch (x) { }
    tap(ic[0] || chip); return false;
  }
  function hasOk(e) { return [].some.call(e.querySelectorAll("button"), function (b) { return /^(ok|confirm)$/i.test(txt(b)); }); }
  function listDlg() { var a = [].filter.call(qa("div"), function (e) { var t = txt(e); return vis(e) && /basic screening/i.test(t) && /select all/i.test(t) && hasOk(e) && e.getBoundingClientRect().width < innerWidth * 0.8; }); return a.filter(function (e) { return !a.some(function (o) { return o !== e && e.contains(o); }); })[0]; }
  function listPick(S, word) {   // search → select all → OK. Returns "done" when OK was pressed with something selected
    var dl = listDlg(); if (!dl) return "nodlg";
    var inp = [].filter.call(dl.querySelectorAll("input"), function (i) { return vis(i) && i.type !== "checkbox" && i.type !== "radio"; })[0];
    if (inp && inp.value.toLowerCase() !== word.toLowerCase()) { setInput(inp, word); try { inp.dispatchEvent(new KeyboardEvent("keyup", { key: "a", bubbles: true })); } catch (x) { } S.lp = S.tick; return "typed"; }
    if (S.tick - (S.lp || 0) < 2) return "wait";
    var sel = (txt(dl).match(/view selected\s*\[?\(?\s*(\d+)/i) || [])[1];
    if (/no data found/i.test(txt(dl)) && !(+sel)) { var sd = leaf(/search from database/i, dl)[0]; if (sd && S.tick - (S.sdb || 0) > 4) { tap(sd); S.sdb = S.tick; } return "wait"; }
    if (!(+sel)) { var sa = leaf(/^select all$/i, dl)[0]; if (sa) tap(sa); return "wait"; }
    var ok = [].filter.call(dl.querySelectorAll("button"), function (b) { return vis(b) && /^(ok|confirm)$/i.test(txt(b)); })[0]; if (ok) { tap(ok); return "done:" + sel; }
    return "wait";
  }
  function isCanvas() { return !!(leaf(/^result filter$/i)[0] && leaf(/^dimension$/i)[0] && leaf(/^row$/i)[0] && leaf(/^value$/i)[0]); }
  function exploreIcon() {   // the 🔍 "Data exploration" icon over the Visit Details result (right side)
    var t = [].filter.call(qa("[title],[aria-label],[data-title],[data-original-title],[data-tip]"), function (e) { return vis(e) && /exploration/i.test([e.getAttribute("title"), e.getAttribute("aria-label"), e.getAttribute("data-title"), e.getAttribute("data-original-title"), e.getAttribute("data-tip")].join(" ")); })[0];
    return t || null;
  }
  function toolbarIcons() {   // small icons on the right above "Copy data"
    var cp = leaf(/^copy data$/i)[0]; if (!cp) return [];
    var cr = cp.getBoundingClientRect();
    var a = [].filter.call(qa("i,svg,span,button,a,div"), function (e) { var r = e.getBoundingClientRect(); return vis(e) && r.width >= 10 && r.width <= 34 && r.height >= 10 && r.height <= 34 && r.bottom <= cr.top + 4 && r.bottom > cr.top - 70 && r.left > cr.left - 260 && !txt(e); });
    a = a.filter(function (e) { return !a.some(function (o) { return o !== e && e.contains(o); }); });
    return a.sort(function (p, q) { return p.getBoundingClientRect().left - q.getBoundingClientRect().left; });
  }
  function ana(S, R, fin, since, step) {
    if (!S.sl) { S.sl = [[S.from, S.to]]; S.si = 0; S.cz = ""; S.n = 0; S.cap = 10000; S.ast = "find"; save(S); }
    var outR = function (o) { save(S); return out(o); }, pct = function (a) { return Math.round(10 + 85 * (S.si + a) / S.sl.length); };
    var A = S.ast, sinceA = function () { return S.tick - (S.at0 || 0); }, go = function (st) { S.ast = st; S.at0 = S.tick; S.tries = 0; save(S); };
    var gen = [].filter.call(qa("button"), function (b) { return vis(b) && /generate/i.test(txt(b)); })[0];
    var chip = function () {   // the Visit Date filter: chip in Result Filter ("Visit Date : (…)") or the Visit Date field in Row
      var zf = zone("filter"), c = zf && zf.chips.filter(function (e) { return /^visit date\s*:/i.test(txt(e)); })[0]; if (c) return c;
      var zr = zone("row"); return zr && zr.chips.filter(function (e) { return /^visit date\s*\(/i.test(txt(e)) || /^visit date$/i.test(txt(e)); })[0];
    };
    // the left menu has two groups — BI and vwork; the Retailer App usability view is vwork → Visit Details
    var leftX = innerWidth * 0.45, G = (A === "find" || A === "vdate") ? leaf(/^(bi|vwork)$/i).filter(function (e) { return e.getBoundingClientRect().left < leftX && e.getBoundingClientRect().top > 60; }) : [];
    if (A === "find") {   // IT Operations → Visit Details → 🔍 Data exploration
      if (isCanvas()) { go("build"); return outR({ s: "run", pct: 6, msg: "Data exploration open" }); }
      if (sinceA() < 4 && S.rlT != null && S.tick - S.rlT < 8) return outR({ s: "run", pct: 3, msg: "vWork reloaded — waiting for it to open…" });
      var grpOf = function (e) { var t = e.getBoundingClientRect().top, best = null; G.forEach(function (g) { var gt = g.getBoundingClientRect().top; if (gt < t && (!best || gt > best.getBoundingClientRect().top)) best = g; }); return best ? txt(best).toLowerCase() : ""; };
      var vwH = G.filter(function (g) { return /^vwork$/i.test(txt(g)); })[0], vwVD = leaf(/^visit details$/i).filter(function (e) { return e.getBoundingClientRect().left < leftX && grpOf(e) === "vwork"; })[0];
      var actOn = function (e) { for (var k = 0, x = e; k < 4 && x && x.getAttribute; k++, x = x.parentElement) { var c = String(x.className && x.className.baseVal != null ? x.className.baseVal : x.className || ""); if (/(^|[\s_-])(active|selected|current|checked|on)(?=$|[\s_-])/i.test(c) || x.getAttribute("aria-selected") === "true" || x.getAttribute("aria-current")) return true; } return false; };
      if (S.wrongVD && vwVD && actOn(vwVD) && S.wrongVD > 1) S.wrongVD = 0;
      var menuOn = G.length ? !!(vwVD && actOn(vwVD) && !(S.wrongVD && S.tick - (S.wvT || 0) < 3)) : menuActive(/^visit details$/i), titleOn = leaf(/^visit details$/i).some(function (e) { return e.getBoundingClientRect().top > 150 && e.getBoundingClientRect().left > 300; });
      var inPage = !!(gen || leaf(/^copy data$/i)[0] || exploreIcon() || leaf(/^visit date\s*:?$/i)[0]) && (S.sub || !G.length || menuOn);
      var ff4 = !inPage && !isCanvas() && foreignFrame();
      if (ff4 && (menuOn || (!G.length && (titleOn || sinceA() > 2)))) { delegate(S, ff4); return outR({ s: "run", pct: 4, msg: "Working inside the Visit Details window…" }); }
      if (inPage) { go(S.useExp ? "explore" : "vdate"); return outR({ s: "run", pct: 5, msg: "Visit Details open — setting the Visit Date" }); }
      if (S.sub) { if (sinceA() > 40) return fin("err", "The Visit Details window didn't show its filters", { diag: diag(S) }); return outR({ s: "run", pct: 4, msg: "Waiting for the Visit Details window to load…" }); }
      if (menuOn || (!G.length && titleOn)) { if (sinceA() > 45) return fin("err", "Visit Details is open but its report didn't load", { diag: diag(S) }); return outR({ s: "run", pct: 4, msg: "Visit Details is open — waiting for the report to load…" }); }
      var vd = vwVD || (G.length ? null : find(/^visit details$/i));   // tap the menu ONCE (again only if it still isn't open 20 s later)
      if (!vd && vwH && (S.vwT == null || S.tick - S.vwT > 8)) { tap(vwH); S.vwT = S.tick; save(S); return outR({ s: "run", pct: 3, msg: "Opening the vwork menu…" }); }
      if (vd && (S.vdT == null || S.tick - S.vdT > 20)) { tap(vd); S.vdT = S.tick; save(S); return outR({ s: "run", pct: 3, msg: "Opening vwork → Visit Details…" }); }
      var it = find(/^it operations$/i); if (!vd && it && (S.itT == null || S.tick - S.itT > 12)) { tap(it); S.itT = S.tick; save(S); }
      if (sinceA() > 40) return outR({ s: "you", msg: "Open IT Operations → Visit Details in vWork — the helper then builds the Retailer App logs" });
      return outR({ s: "run", pct: 3, msg: vd ? "Opening Visit Details…" : "Opening IT Operations…" });
    }
    // ---- the steps of the screen recording: Visit Date (the period chosen in the BI tool) → Generate → Download data → the file goes to the tool
    var DRE = /^\d{4}[-\/]\d{1,2}[-\/]\d{1,2}/;
    var vdBox = function () {   // the Visit Date filter box (inputs or plain text) next to its label, above Generate
      var g = gen && gen.getBoundingClientRect(), labs = leaf(/^visit date\s*:?$/i).filter(function (e) { return !e.closest("th,thead,table") && (!g || e.getBoundingClientRect().top < g.top); });
      for (var li = 0; li < labs.length; li++) {
        var lr = labs[li].getBoundingClientRect(), near = function (e) { var r = e.getBoundingClientRect(); return vis(e) && r.top > lr.top - 10 && r.top < lr.bottom + 60 && r.left > lr.left - 10 && r.left - lr.left < 320 && r.width < 400; };
        var d0 = labs[li].ownerDocument, ins = [].filter.call(d0.querySelectorAll("input"), near);
        var dt = [].filter.call(d0.querySelectorAll("div,span,p"), function (e) { return near(e) && DRE.test(txt(e)) && txt(e).length < 60 && ![].some.call(e.children, function (c) { return DRE.test(txt(c)); }); });
        var pk = [].filter.call(d0.querySelectorAll("[class*=picker],[class*=date],[class*=range],[class*=calendar]"), function (e) { return near(e) && e.getBoundingClientRect().height < 60; });
        var box = ins[0] || dt[0] || pk[0] || labs[li].nextElementSibling; if (!box) continue;
        var v = ins.map(function (i) { return i.value + " " + (i.title || ""); }).concat(dt.map(txt)).join(" ");
        for (var k = 0, x = box; k < 4 && x; k++, x = x.parentElement) v += " " + (x.getAttribute && x.getAttribute("title") || "");
        return { box: box, ins: ins, v: v };
      }
      return null;
    };
    var nd = function (t) { var m = String(t).match(/(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/g) || []; return m.map(function (x) { var q = x.split(/[-\/]/); return q[0] + "-" + ("0" + q[1]).slice(-2) + "-" + ("0" + q[2]).slice(-2); }); };
    var pickerOpen = function () { return leaf(/^fixed time$/i)[0] || null; };
    var pickerBox = function () { var f = pickerOpen(); if (!f) return null; for (var x = f.parentElement; x && x.parentElement; x = x.parentElement) if (calHeads(x).length) return x; return null; };
    var readout = function () {   // the dates the open calendar shows on top ("2026-11-01 ~ 2026-11-28")
      var pb = pickerBox(); if (!pb) return [];
      var ds = [].filter.call(pb.querySelectorAll("*"), function (e) { return vis(e) && !e.children.length && DRE.test(txt(e)) && txt(e).length < 40; }).map(txt);
      [].forEach.call(pb.querySelectorAll("input"), function (i) { if (vis(i) && i.value) ds.push(i.value); });
      return nd(ds.join(" "));
    };
    var dayCell = function (d) {   // the day cell of date d on the open calendar (moves the calendar when that month isn't shown)
      var pb = pickerBox(), H = calHeads(pb || undefined); if (!H.length) return "noheader";
      var k = +d.slice(0, 4) * 12 + (+d.slice(5, 7) - 1), h = H.filter(function (x) { return x.k === k; })[0];
      if (!h) { var dir = H[0].k > k ? -1 : 1, nav = [].filter.call((pb || D).querySelectorAll("button,span,a,i,div"), function (e) { var c = String(e.className && e.className.baseVal != null ? e.className.baseVal : e.className || "") + " " + txt(e); return vis(e) && txt(e).length < 3 && (dir < 0 ? /prev|‹|^<$/.test(c) && !/super|year|«/.test(c) : /next|›|^>$/.test(c) && !/super|year|»/.test(c)); }); if (nav[0]) tap(nav[0]); return "nav"; }
      var hr = h.e.getBoundingClientRect(), hx = hr.left + hr.width / 2, n = +d.slice(8);
      var own = function (e) { var r = e.getBoundingClientRect(), cx = r.left + r.width / 2, d0 = Math.abs(cx - hx); return !H.some(function (o) { var ob = o.e.getBoundingClientRect(); return o !== h && Math.abs(cx - (ob.left + ob.width / 2)) < d0; }); };
      var cells = [].filter.call((pb || D).querySelectorAll("td,div,span"), function (e) { var r = e.getBoundingClientRect(); return vis(e) && !e.children.length && +txt(e) === n && /^\d{1,2}$/.test(txt(e)) && r.top > hr.bottom - 2 && r.top < hr.bottom + 330 && own(e) && !/disabled/i.test(String(e.className || "") + " " + String((e.parentElement || {}).className || "")); });
      cells.sort(function (a, b) { return n > 15 ? b.getBoundingClientRect().top - a.getBoundingClientRect().top : a.getBoundingClientRect().top - b.getBoundingClientRect().top; });
      return cells[0] || "nocell";
    };
    var closePicker = function () { docs().forEach(function (d) { try { d.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", keyCode: 27, bubbles: true })); } catch (x) { } }); var t = leaf(/^visit details$/i).filter(function (e) { return e.getBoundingClientRect().left > innerWidth * 0.2 || S.sub; })[0] || leaf(/^vi\.{0,3}…?$/i)[0]; if (t) { ["mousedown", "mouseup", "click"].forEach(function (ty) { try { t.dispatchEvent(new MouseEvent(ty, { bubbles: true, view: t.ownerDocument.defaultView })); } catch (x) { } }); } };
    if (A === "vdate") {
      if (!S.sub && !S.wchk && G.length && !(S.wrongVD > 2)) {   // same check when the report is in this page
        var th0 = [].filter.call(qa("th"), vis).map(txt);
        if (th0.length && th0.some(function (h) { return /^access duration$|^module$/i.test(h); }) && th0.filter(function (h) { return /^(job no\.?(-\d)?|menu path|visit date)$/i.test(h); }).length < th0.length - 2) { S.wrongVD = (S.wrongVD || 0) + 1; S.wvT = S.tick; S.vdT = null; go("find"); return outR({ s: "run", pct: 3, msg: "That was the BI Visit Details — opening vwork → Visit Details…" }); }
        S.wchk = 1; save(S);
      }
      if (S.sub && !S.wchk) {   // the Visit Details of the BI group shows every column (System, Module…): wrong report
        var th = [].filter.call(qa("th"), vis).map(txt);
        if (th.length && th.some(function (h) { return /^access duration$|^module$/i.test(h); }) && th.filter(function (h) { return /^(job no\.?(-\d)?|menu path|visit date)$/i.test(h); }).length < th.length - 2) return outR({ s: "wrongvd", msg: "This is not the vwork Visit Details" });
        S.wchk = 1; save(S);
      }
      var rd = pickerOpen() ? readout() : [];
      if (rd.indexOf(S.from) >= 0 && rd.indexOf(S.to) >= 0 && rd.length <= 3) { closePicker(); go("vgen"); return outR({ s: "run", pct: 30, msg: "Visit Date " + S.from + " → " + S.to }); }
      var B = vdBox(), bv = B ? nd(B.v) : [];
      if (!pickerOpen() && bv.indexOf(S.from) >= 0 && bv.indexOf(S.to) >= 0) { go("vgen"); return outR({ s: "run", pct: 30, msg: "Visit Date " + S.from + " → " + S.to }); }
      if (!B && !pickerOpen()) { if (sinceA() > 15) return fin("err", "Couldn't find the Visit Date filter on Visit Details", { diag: diag(S) }); return outR({ s: "run", pct: 8, msg: "Looking for the Visit Date filter…" }); }
      S.tries++; save(S);
      if (S.tries > 30 && !leaf(/^download data$/i)[0]) { S.useExp = 1; go("explore"); return outR({ s: "run", pct: 8, msg: "Using Data exploration instead" }); }
      if (!pickerOpen() && S.tries > 9 && S.tries % 3 === 0 && B && B.ins.length) { if (B.ins.length >= 2) { setInput(B.ins[0], S.from); enter(B.ins[0]); setInput(B.ins[1], S.to); enter(B.ins[1]); } else { setInput(B.ins[0], S.from + " To " + S.to); enter(B.ins[0]); } return outR({ s: "run", pct: 10, msg: "Typing the Visit Date…" }); }
      if (S.tries > 40) return fin("err", "Couldn't set the Visit Date to " + S.from + " → " + S.to + " (the calendar shows " + (rd.join(" ~ ") || bv.join(" ~ ") || "nothing") + ") — set it yourself and press 🤖 again", { diag: diag(S) + " | vdbox=" + (B ? B.box.tagName + "." + String(B.box.className).slice(0, 40) + "=" + B.v.slice(0, 60) : "-") });
      var pk = pickerOpen();
      if (!pk) { S.ph = 0; if (S.tries % 3 === 1) { tap(B.box); try { B.box.focus(); } catch (x) { } var ic = B.box.parentElement && [].filter.call(B.box.parentElement.querySelectorAll("i,svg,[class*=icon]"), vis)[0]; if (ic && S.tries > 3) tap(ic); } return outR({ s: "run", pct: 10, msg: "Opening the Visit Date calendar…" }); }
      if (!S.fxT) { tap(pk); S.fxT = 1; save(S); return outR({ s: "run", pct: 12, msg: "Fixed time…" }); }
      if (!S.ph || S.ph === 2) {   // start day, then (next second) end day, then read what the calendar shows
        if (S.ph === 2) { S.ph = 0; save(S); return outR({ s: "run", pct: 16, msg: "Calendar shows " + (rd.join(" ~ ") || "?") + " — picking again…" }); }
        var c0 = dayCell(S.from); if (typeof c0 === "string") return outR({ s: "run", pct: 13, msg: c0 === "nav" ? "Moving the calendar to " + S.from.slice(0, 7) + "…" : "Reading the calendar…" });
        tap(c0); S.ph = 1; save(S); return outR({ s: "run", pct: 14, msg: "Start " + S.from + "…" });
      }
      var c1 = dayCell(S.to); if (typeof c1 === "string") return outR({ s: "run", pct: 15, msg: c1 === "nav" ? "Moving the calendar to " + S.to.slice(0, 7) + "…" : "Reading the calendar…" });
      tap(c1); S.ph = 2; save(S);
      var okb = [].filter.call(qa("button,a,span"), function (e) { return vis(e) && /^(ok|confirm|确定)$/i.test(txt(e)); })[0]; if (okb) setTimeout(function () { tap(okb); }, 150);
      return outR({ s: "run", pct: 15, msg: "End " + S.to + "…" });
    }
    if (A === "vgen") {
      if (pickerOpen()) { closePicker(); if (sinceA() < 4) return outR({ s: "run", pct: 32, msg: "Closing the calendar…" }); }
      if (!gen) { if (sinceA() > 10) return fin("err", "No Generate button", { diag: diag(S) }); return outR({ s: "run", pct: 32, msg: "Looking for Generate…" }); }
      tap(gen); go("vwait"); return outR({ s: "run", pct: 40, msg: "Generate " + S.from + " → " + S.to + "…" });
    }
    if (A === "vwait") {
      if (sinceA() < 4 || busy() || [].some.call(qa("[class*=loading],[class*=spin]"), function (e) { return vis(e) && /spin|loading/.test(e.className) && !/spin-container|nested/.test(e.className) && e.getBoundingClientRect().width < 200; })) { if (sinceA() > 180) return fin("err", "vWork didn't finish generating", { diag: diag(S) }); return outR({ s: "run", pct: 50, msg: "vWork is generating " + S.from + " → " + S.to + "…" }); }
      hookDl(); go("vdl"); return outR({ s: "run", pct: 60, msg: "Download data…" });
    }
    if (A === "vdl") {
      hookDl();
      var got = W.__biDl;
      if (got && got.b64) return fin("done", "Downloaded " + (got.name || "the Retailer App logs") + " (" + Math.round(got.size / 1024) + " KB) from Visit Details", { b64: got.b64, fname: got.name || ("Visit_Details_" + S.from + "_" + S.to + ".xlsx"), size: got.size });
      if (got && got.blob && !got.reading) { got.reading = 1; var fr2 = new FileReader(); fr2.onload = function () { got.b64 = String(fr2.result).split(",")[1] || ""; got.size = got.blob.size; }; fr2.onerror = function () { got.err = 1; }; fr2.readAsDataURL(got.blob); return outR({ s: "run", pct: 85, msg: "Reading the downloaded file…" }); }
      if (got && got.err) return fin("err", "Couldn't read the downloaded file", { diag: diag(S) });
      if (got && got.url && /^https:/i.test(got.url)) { if (!S.app) return fin("done", "Downloaded " + (got.name || "the file") + " — drop it into the vivo BI tool", { file: "browser", fname: got.name }); return out({ s: "grab", url: got.url, fname: got.name || "" }); }
      if (got) return outR({ s: "run", pct: 85, msg: "Reading the downloaded file…" });
      var dlb = [].filter.call(qa("span,button,a,div"), function (e) { return vis(e) && /^download data$/i.test(txt(e)); }); dlb = dlb.filter(function (e) { return !dlb.some(function (o) { return o !== e && e.contains(o); }); })[0];
      if (!dlb) { if (sinceA() > 15) { S.useExp = 1; go("explore"); return outR({ s: "run", pct: 60, msg: "No Download data button — using Data exploration instead" }); } return outR({ s: "run", pct: 62, msg: "Looking for Download data…" }); }
      if (S.dlT == null || (S.tick - S.dlT > 25 && S.dlN < 2)) { tap(dlb); S.dlT = S.tick; S.dlN = (S.dlN || 0) + 1; save(S); return outR({ s: "run", pct: 70, msg: "Download data…" }); }
      if (S.tick - S.dlT > 60) { if (isCanvas() || exploreIcon() || toolbarIcons().length) { S.useExp = 1; go("explore"); return outR({ s: "run", pct: 60, msg: "Download data gave no file — reading the rows through Data exploration instead" }); } return fin("err", "“Download data” didn't give a file — tap it yourself in vWork and drop the file into the tool", { diag: diag(S) }); }
      return outR({ s: "run", pct: 75, msg: "vWork is preparing the file…" });
    }
    if (A === "explore") {
      if (isCanvas()) { go("build"); return outR({ s: "run", pct: 6, msg: "Data exploration open" }); }
      var ex = exploreIcon();
      if (!ex) {   // no title on the icons: hover them one by one until the tooltip says "Data exploration"
        var tip = leaf(/^data exploration$/i)[0], icons = toolbarIcons();
        if (tip && S.hov != null && icons[S.hov]) ex = icons[S.hov];
        else if (icons.length) { S.hov = ((S.hov == null ? -1 : S.hov) + 1) % icons.length; var h = icons[S.hov]; ["pointerover", "pointerenter", "mouseover", "mouseenter", "mousemove"].forEach(function (t) { try { h.dispatchEvent(new MouseEvent(t, { bubbles: t.indexOf("enter") < 0, clientX: h.getBoundingClientRect().left + 5, clientY: h.getBoundingClientRect().top + 5 })); } catch (x) { } }); save(S); }
      }
      if (ex && sinceA() - (S.exT || -9) > 4) { tap(ex); S.exT = sinceA(); save(S); }
      if (sinceA() > 40) return fin("err", "Couldn't open Data exploration on Visit Details", { diag: diag(S) });
      return outR({ s: "run", pct: 5, msg: ex ? "Opening Data exploration…" : "Looking for the Data exploration icon…" });
    }
    if (A === "build") {   // Row: Job No. · Menu path · Visit Date — Value: Job No. (COUNT) — Result Filter: Sub-post
      var NEED = [["Job No.", "row", /^job no\.?(\s|$)/i], ["Menu path", "row", /^menu path/i], ["Visit Date", "row", /^visit date/i], ["Job No.", "value", /^job no/i], ["Sub-post", "filter", /^sub-?post/i]];
      for (var ni = 0; ni < NEED.length; ni++) {
        var nd = NEED[ni], z = zone(nd[1]); if (!z) return outR({ s: "run", pct: 7, msg: "Reading the exploration screen…" });
        if (hasChip(z, nd[2])) continue;
        if (S.ni !== ni) { S.ni = ni; S.dt = 0; S.dlast = -9; save(S); }
        if (S.tick - S.dlast < 3) return outR({ s: "run", pct: 7 + ni, msg: "Adding " + nd[0] + " to " + (nd[1] === "filter" ? "Result Filter" : nd[1][0].toUpperCase() + nd[1].slice(1)) + "…" });
        if (S.dt >= 8) return fin("err", "Couldn't drag " + nd[0] + " to " + nd[1] + " — drag it yourself and press 🤖 again", { diag: diag(S) });
        var src = dimItem(nd[0], zone("filter")); if (!src) { var sb = [].filter.call(qa("input"), function (i) { return vis(i) && /keyword|search/i.test(i.placeholder || ""); })[0]; if (sb && !S.typedF) { setInput(sb, ""); S.typedF = 1; } return outR({ s: "run", pct: 7, msg: "Looking for " + nd[0] + " in the field list…" }); }
        drag(src, z, S.dt % 2); S.dt++; S.dlast = S.tick; save(S);
        return outR({ s: "run", pct: 7 + ni, msg: "Dragging " + nd[0] + " → " + (nd[1] === "filter" ? "Result Filter" : nd[1]) + "…" });
      }
      go("fsub"); return outR({ s: "run", pct: 8, msg: "Fields in place" });
    }
    if (A === "fsub" || A === "fmenu") {   // Sub-post = every "Retailer" post · Menu path = every "vMessage" page
      var isSub = A === "fsub", zf2 = zone("filter"), fc = zf2 && zf2.chips.filter(function (e) { return (isSub ? /^sub-?post\s*=/i : /^menu path\s*=/i).test(txt(e)); })[0];
      if (fc && !/unlimited/i.test(txt(fc)) && !listDlg()) { go(isSub ? "fmenu" : "lim"); return outR({ s: "run", pct: 9, msg: (isSub ? "Sub-post" : "Menu path") + " filter set" }); }
      var lpr = listPick(S, isSub ? "Retailer" : "vmessage");
      if (/^done/.test(lpr)) return outR({ s: "run", pct: 9, msg: (isSub ? "Sub-post: " : "Menu path: ") + lpr.slice(5) + " selected" });
      if (lpr !== "nodlg") return outR({ s: "run", pct: 9, msg: isSub ? "Choosing every Retailer post…" : "Choosing every vMessage page…" });
      if (sinceA() > 45) return fin("err", "Couldn't set the " + (isSub ? "Sub-post" : "Menu path") + " filter", { diag: diag(S) });
      if (sinceA() % 4 === 1) { var host = isSub ? fc : (zone("row") || { chips: [] }).chips.filter(function (e) { return /^menu path/i.test(txt(e)); })[0]; if (host) chipMenu(host, isSub ? /^edit filter$/i : /^filter$/i); }
      else if (sinceA() % 4 === 2) { var mi = leaf(isSub ? /^edit filter$/i : /^filter$/i).filter(function (e) { return e.getBoundingClientRect().height < 40; })[0]; if (mi) tap(mi); }
      return outR({ s: "run", pct: 9, msg: "Opening the " + (isSub ? "Sub-post" : "Menu path") + " filter…" });
    }
    if (A === "lim") {   // "Result display" (rows shown, 10000 by default): raise it as far as vWork allows, so the month comes in one go
      var lab = [].filter.call(qa("div,span,label"), function (e) { return vis(e) && !e.children.length && /^result$|^result\s*display$/i.test(txt(e)); })[0], li = null;
      if (lab) { var lr = lab.getBoundingClientRect(); li = [].filter.call(qa("input"), function (i) { var r = i.getBoundingClientRect(); return vis(i) && Math.abs(r.top + r.height / 2 - (lr.top + lr.height / 2)) < 30 && r.left > lr.left && r.left - lr.right < 160; })[0]; }
      if (!li) li = [].filter.call(qa("input"), function (i) { return vis(i) && /^\d{4,}$/.test(i.value) && +i.value >= 1000; })[0];
      if (!li) { S.cap = 10000; S.sl = slices(S.from, S.to, 4); go("date"); return outR({ s: "run", pct: 9, msg: "Result display not found — reading the month 4 days at a time" }); }
      var cv = parseInt(String(li.value).replace(/\D/g, "")) || 0;
      if (S.tries === 0) { S.tries = 1; save(S); setInput(li, "1000000"); enter(li); try { li.blur(); li.dispatchEvent(new Event("blur", { bubbles: true })); } catch (x) { } return outR({ s: "run", pct: 9, msg: "Raising Result display…" }); }
      if (sinceA() < 3) return outR({ s: "run", pct: 9, msg: "Raising Result display…" });
      S.cap = cv >= 10000 ? cv : 10000;
      if (S.cap < 60000) S.sl = slices(S.from, S.to, S.cap >= 30000 ? 10 : 4);
      go("date"); return outR({ s: "run", pct: 10, msg: "Result display: " + S.cap.toLocaleString() + " rows" + (S.sl.length > 1 ? " — reading the month in " + S.sl.length + " parts" : " — reading the whole month at once") });
    }
    var cur = S.sl[S.si]; S.cur = cur;
    var dlg = [].filter.call(qa("div"), function (e) { return vis(e) && /fixed time/i.test(txt(e)) && /dynamic time/i.test(txt(e)) && hasOk(e) && e.getBoundingClientRect().width < innerWidth * 0.95; });
    dlg = dlg.filter(function (e) { return !dlg.some(function (o) { return o !== e && e.contains(o); }); })[0];
    if (A === "date") {
      if (dlg) { go("set"); return outR({ s: "run", pct: pct(0.1), msg: "Dates " + cur[0] + " → " + cur[1] + "…" }); }
      var c = chip(); if (!c) { if (sinceA() > 15) return fin("err", "Couldn't find the Visit Date filter of the analysis", { diag: diag(S) }); return outR({ s: "run", pct: pct(0), msg: "Looking for the Visit Date filter…" }); }
      if (sinceA() % 4 === 0) { if (/^visit date\s*:/i.test(txt(c))) { tap(c); if (sinceA() >= 8) chipMenu(c, /^edit filter$/i); } else chipMenu(c, /^filter$/i); }
      if (sinceA() % 4 === 2) { var fm = leaf(/^(edit )?filter$/i).filter(function (e) { return e.getBoundingClientRect().height < 40; })[0]; if (fm) tap(fm); }
      if (sinceA() > 24) return fin("err", "The Visit Date filter didn't open", { diag: diag(S) });
      return outR({ s: "run", pct: pct(0), msg: "Opening the Visit Date filter…" });
    }
    if (A === "set") {
      if (!dlg) { go("date"); return outR({ s: "run", pct: pct(0), msg: "Reopening the filter…" }); }
      var st = (txt(dlg).match(/select time\s*:?\s*(\d{4}-\d\d-\d\d)\s*(?:to|~|-)\s*(\d{4}-\d\d-\d\d)/i) || []);
      if (!st[1]) { var iv = [].filter.call(dlg.querySelectorAll("input"), vis).map(function (i) { return i.value; }); if (/^\d{4}-\d\d-\d\d$/.test(iv[0] || "") && /^\d{4}-\d\d-\d\d$/.test(iv[1] || "")) st = [0, iv[0], iv[1]]; }
      if (st[1] === cur[0] && st[2] === cur[1]) { var okb = [].filter.call(dlg.querySelectorAll("button"), function (b) { return vis(b) && /^(ok|confirm)$/i.test(txt(b)); })[0]; if (okb) { tap(okb); go("dchk"); return outR({ s: "run", pct: pct(0.3), msg: "Dates set " + cur[0] + " → " + cur[1] }); } }
      S.tries++; save(S); if (S.tries > 20) return fin("err", "Couldn't set the dates " + cur[0] + " → " + cur[1] + " (shows " + (st[1] || "?") + " → " + (st[2] || "?") + ")", { diag: diag(S) });
      if (/dynamic/i.test(txt(dlg)) && S.tries === 1) { var fx = [].filter.call(dlg.querySelectorAll("div,span"), function (e) { return vis(e) && /^fixed time$/i.test(txt(e)); })[0]; if (fx) tap(fx); }
      var di = [].filter.call(dlg.querySelectorAll("input"), vis);
      if (di.length >= 2 && S.tries <= 2 && !S.noType) { setInput(di[0], cur[0]); enter(di[0]); setInput(di[1], cur[1]); enter(di[1]); return outR({ s: "run", pct: pct(0.2), msg: "Typing the dates…" }); }
      // pick on the calendar: month panel "Nov 2026", start day then end day
      var MN = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"], want = MN[+cur[0].slice(5, 7) - 1] + " " + cur[0].slice(0, 4);
      var heads = [].filter.call(dlg.querySelectorAll("div,span,button"), function (e) { return vis(e) && !e.children.length && txt(e).toLowerCase() === want; });
      if (!heads.length) { var pv = [].filter.call(dlg.querySelectorAll("button,span,a,i"), function (e) { return vis(e) && (/prev/i.test(e.className) || /^[‹<]$/.test(txt(e))); })[0]; if (pv) tap(pv); return outR({ s: "run", pct: pct(0.2), msg: "Finding " + want + " on the calendar…" }); }
      var hb = heads[0].getBoundingClientRect(), panelCells = [].filter.call(dlg.querySelectorAll("td,div,span"), function (e) { var r = e.getBoundingClientRect(); return vis(e) && !e.children.length && /^\d{1,2}$/.test(txt(e)) && r.top >= hb.bottom - 2 && Math.abs(r.left + r.width / 2 - (hb.left + hb.width / 2)) < 260 && !/disabled|other|prev-month|next-month|not-current|out/i.test((e.className || "") + " " + ((e.parentElement || {}).className || "")); });
      var cellOf = function (d) { var n = +d.slice(8); return panelCells.filter(function (e) { return +txt(e) === n; }).sort(function (a, b) { return n > 20 ? b.getBoundingClientRect().top - a.getBoundingClientRect().top : a.getBoundingClientRect().top - b.getBoundingClientRect().top; })[0]; };
      var c0 = cellOf(cur[0]), c1 = cellOf(cur[1]); if (!c0 || !c1) return outR({ s: "run", pct: pct(0.2), msg: "Reading the calendar…" });
      tap(c0); tap(c1); return outR({ s: "run", pct: pct(0.25), msg: "Picking " + cur[0] + " → " + cur[1] + " on the calendar…" });
    }
    if (A === "dchk") {   // the filter chip must now show the dates; typed dates that vWork ignored → pick them on the calendar
      if (dlg) { if (sinceA() > 4) go("set"); return outR({ s: "run", pct: pct(0.3), msg: "Closing the filter…" }); }
      var zc = zone("filter"), dc = zc && zc.chips.filter(function (e) { return /^visit date\s*:/i.test(txt(e)); })[0];
      if (dc && txt(dc).indexOf(cur[0]) >= 0 && txt(dc).indexOf(cur[1]) >= 0) { go("gen"); return outR({ s: "run", pct: pct(0.32), msg: "Visit Date " + cur[0] + " → " + cur[1] }); }
      if (sinceA() < 3) return outR({ s: "run", pct: pct(0.3), msg: "Checking the dates…" });
      if (dc && !S.noType) { S.noType = 1; go("date"); return outR({ s: "run", pct: pct(0.3), msg: "Dates didn't take — picking them on the calendar" }); }
      go("gen"); return outR({ s: "run", pct: pct(0.32), msg: "Generate…" });
    }
    if (A === "gen") {
      if (dlg) { if (sinceA() > 6) go("set"); return outR({ s: "run", pct: pct(0.3), msg: "Closing the filter…" }); }
      if (!gen) return fin("err", "No Generate button", { diag: diag(S) });
      tap(gen); W.__biCopied = null; go("wait"); return outR({ s: "run", pct: pct(0.4), msg: "Generate " + cur[0] + " → " + cur[1] + "…" });
    }
    if (A === "wait") {
      if (sinceA() < 3 || busy() || [].some.call(qa("[class*=loading],[class*=spin]"), function (e) { return vis(e) && /spin|loading/.test(e.className) && !/spin-container|nested/.test(e.className) && e.getBoundingClientRect().width < 200; })) { if (sinceA() > 120) return fin("err", "vWork didn't finish generating", { diag: diag(S) }); return outR({ s: "run", pct: pct(0.5), msg: "vWork is generating " + cur[0] + " → " + cur[1] + "…" }); }
      hookCopy(); go("copy");
    }
    if (A === "copy") {
      if (W.__biCopied) {
        var P = parseCopy(W.__biCopied, S); W.__biCopied = null;
        if (!P) return fin("err", "Copy data gave an unexpected format", { diag: diag(S) });
        if (P.bad > P.rows.length && S.tries < 2) { S.tries++; go("gen"); return outR({ s: "run", pct: pct(0.6), msg: "Old result still showing — generating again…" }); }
        if (P.rows.length >= S.cap - 10 && cur[0] < cur[1]) {   // hit the Result display limit: read this slice in two halves
          var half = Math.floor((new Date(cur[1]) - new Date(cur[0])) / 864e5 / 2); S.sl.splice(S.si, 1, [cur[0], addDays(cur[0], half)], [addDays(cur[0], half + 1), cur[1]]); go("date");
          return outR({ s: "run", pct: pct(0.6), msg: "Over " + S.cap.toLocaleString() + " rows — reading " + cur[0] + " → " + cur[1] + " in two parts" });
        }
        if (P.rows.length >= S.cap - 10) return fin("err", "A single day has over " + S.cap.toLocaleString() + " rows — download it from vWork yourself", { diag: diag(S) });
        S.cz += (S.cz && P.rows.length ? ";" : "") + P.rows.join(";"); S.n += P.rows.length; S.got = (S.got || []).concat([[cur[0], cur[1], P.rows.length]]); S.si++;
        if (S.si >= S.sl.length) return fin("done", "Read " + S.n.toLocaleString() + " rows of Retailer App logs (" + S.sl.length + " parts)", { fz: S.fz, cz: S.cz, n: S.n, parts: S.got });
        go("date"); return outR({ s: "run", pct: pct(0), msg: "Part " + S.si + " of " + S.sl.length + " read (" + P.rows.length + " rows)" });
      }
      var cp = [].filter.call(qa("span,button,a,div"), function (e) { return vis(e) && /^copy data$/i.test(txt(e)); }); cp = cp.filter(function (e) { return !cp.some(function (o) { return o !== e && e.contains(o); }); })[0];
      if (!cp) { if (sinceA() > 15) return fin("err", "No “Copy data” button on the result", { diag: diag(S) }); return outR({ s: "run", pct: pct(0.7), msg: "Looking for Copy data…" }); }
      if (sinceA() % 5 === 0) { hookCopy(); tap(cp); }
      if (sinceA() > 22) return fin("err", "“Copy data” didn't give the rows — use Download data in vWork and drop the file into the tool", { diag: diag(S) });
      return outR({ s: "run", pct: pct(0.8), msg: "Copying the rows…" });
    }
    return outR({ s: "run", pct: 50, msg: "Working…" });
  }


  // ---- EMI product permissions through vWork's own Import (screen recording): Workbench → EMI Mgmt → EMI configuration →
  // First-generation permission configuration → Import → the filled template (State Agent · EMI · Category · Brand · Model Version/SPU)
  // → Start import. The file is made by the BI tool from the person's choices; nothing else in vWork is touched.
  function perm(S, fin, since, step) {
    var run = function (pct, msg) { return out({ s: "run", pct: pct, msg: msg }); };
    // the Import window: find its own words (Download template / Drag the file / Start import…) and climb to the window around them
    var dialog = function () {
      var k = leaf(/^(download template|drag the file.{0,30}|start import|upload again|importing.{0,8}|import)$/i).filter(function (e) { return /download template|drag the file|start import|upload again|importing/i.test(txt(e)); })[0]
        || leaf(/download template|drag the file/i)[0];
      if (!k) return null;
      for (var x = k, n = 0; x && n < 10; x = x.parentElement, n++) { var r = x.getBoundingClientRect(); if (r.width > 260 && r.height > 140 && /start import|importing/i.test(x.innerText || "")) return x; }
      return k.parentElement;
    };
    var impBtn = function () {   // the toolbar's "Import" (an icon + the word), not the Import window's title
      var L = [].filter.call(qa("button,a,span,div,li,label,[role=button]"), function (e) { if (!vis(e)) return false; var t = txt(e); return /^[^A-Za-z0-9]{0,4}import$/i.test(t) && !e.closest(".ant-modal,.el-dialog,[role=dialog],[class*=modal],[class*=dialog]"); });
      L = L.filter(function (e) { return !L.some(function (o) { return o !== e && e.contains(o); }); });
      L.sort(function (a, b) { return a.getBoundingClientRect().top - b.getBoundingClientRect().top; });
      var e = L[0]; if (!e) return null;
      return e.closest("button,a,[role=button],[class*=btn],[class*=button]") || e;
    };
    var onPage = function () { return menuActive(/^first-generation permis/i) || (!!impBtn() && !!leaf(/^state agent\s*\*?$/i)[0]); };
    var toasts = function () { return [].filter.call(qa(".ant-message-notice,.ant-notification-notice,.el-message,.el-notification,[class*=message-notice],[class*=toast],[class*=Message]"), vis).map(function (e) { return txt(e); }).filter(Boolean).join(" · "); };
    if (S.st === "open") {
      if (onPage()) { step(S.manual ? "new" : "imp"); return run(20, "First-generation permission configuration is open"); }
      var fg = find(/^first-generation permis/i, null, 90);
      if (fg) { if (S.fgT == null || S.tick - S.fgT > 15) { tap(fg); S.fgT = S.tick; save(S); } return run(16, "Opening First-generation permission configuration…"); }
      var ec = find(/^emi configuration$/i);
      if (ec) { if (S.ecT == null || S.tick - S.ecT > 8) { tap(ec); S.ecT = S.tick; save(S); } return run(12, "Opening EMI configuration…"); }
      var em = findAll(/^emi mgmt$/i).filter(function (e) { return !leaf(/^scheme mapping$/i)[0]; })[0];
      if (em) { if (S.emT == null || S.tick - S.emT > 15) { tap(em); S.emT = S.tick; save(S); } return run(8, "Opening EMI Mgmt…"); }
      var ff = !S.sub && since() > 4 && foreignFrame(); if (ff) { delegate(S, ff); return run(10, "Working inside the EMI Mgmt window…"); }
      var cu = find(/^customer$/i); if (cu && !S.cuT) { tap(cu); S.cuT = S.tick; save(S); }
      var srch = [].filter.call(qa("input"), function (i) { return vis(i) && /search for an app/i.test(i.placeholder || ""); })[0];
      if (srch && since() > 3 && !S.typed) { setInput(srch, "EMI Mgmt"); S.typed = 1; save(S); }
      if (since() > 45) return fin("err", "Couldn't reach EMI Mgmt → EMI configuration → First-generation permission configuration", { diag: diag(S) });
      return run(5, "Looking for EMI Mgmt in vWork…");
    }
    if (S.manual) return permManual(S, fin, since, step, run);
    if (S.st === "imp") {
      hookDl();
      if (dialog()) { step("file"); return run(30, "Import window open"); }
      var ib = impBtn();
      if ((S.impN || 0) >= 4 && since() <= 150) { if (S.tick - S.impT > 6) { S.impT = S.tick; save(S); } return out({ s: "you", msg: "vWork's Import window didn't open for the app — tap “Import” (top of the list) yourself once; the app adds the file and continues from there." }); }
      if (ib && (S.impT == null || S.tick - S.impT > 6)) {
        S.impN = (S.impN || 0) + 1; S.impT = S.tick; save(S);
        var inner = [].filter.call(ib.querySelectorAll("span,i,svg"), vis);   // alternate: the button, then the word / icon inside it
        tap(S.impN % 2 === 0 && inner.length ? inner[inner.length - 1] : ib);
        return run(25, "Import… (" + S.impN + ")");
      }
      if (since() > 150) return fin("err", "The Import window didn't open", { diag: diag(S) + " | import=" + (ib ? ib.tagName + "." + String(ib.className).slice(0, 40) + "=" + txt(ib) : "not found") + " taps=" + (S.impN || 0) + " modal=" + [].filter.call(qa("[class*=modal],[class*=dialog],[role=dialog]"), vis).map(function (e) { return String(e.className).slice(0, 30) + ":" + txt(e).slice(0, 40); }).slice(0, 3).join(" ; ") });
      return run(25, "Opening Import…");
    }
    var dl = dialog();
    if (S.st === "file") {
      if (!dl) { if (since() > 6) step("imp"); return run(30, "Waiting for the Import window…"); }
      var dt = dl.innerText || "", stem = String(S.fname || "").replace(/\.xlsx$/i, "").slice(0, 18);
      if ((stem && dt.indexOf(stem) >= 0) || /upload again/i.test(dt)) {
        if (S.confirm) { step("run"); S.mine = 1; save(S); return out({ s: "you", msg: "File added: " + S.fname + " (" + S.n + " rows). Check it, then tap Start import yourself — the app watches for the result." }); }
        var sb = find(/^start import$/i, dl) || find(/^start\s*import$/i) || leaf(/^start\s*import$/i)[0] || [].filter.call(qa("button,[role=button],a"), function (e) { return vis(e) && /^\W{0,3}start\s*import$/i.test(txt(e)); })[0];
        if (sb) sb = sb.closest("button,[role=button],a,[class*=btn],[class*=button]") || sb;
        if (!sb && since() > 10) { S.mine = 1; S.noSb = (diag(S) + " | window=" + txt(dl).slice(0, 120) + " | buttons=" + [].filter.call(qa("button"), vis).map(txt).filter(Boolean).slice(-12).join("/")); step("run"); return out({ s: "you", msg: "File added: " + S.fname + " (" + S.n + " rows). Tap “Start import” yourself — the app watches for the result and checks the list." }); }
        if (!sb) { if (since() > 999) return fin("err", "No “Start import” button", { diag: diag(S) + " | window=" + txt(dl).slice(0, 120) + " | buttons=" + [].filter.call(qa("button"), vis).map(txt).filter(Boolean).slice(-12).join("/") }); return run(45, "Looking for Start import…"); }
        tap(sb); step("run"); return run(55, "Start import · " + S.n + " rows…");
      }
      if (!S.fileSet || (S.tick - S.fileSet > 8 && (S.tries || 0) < 2)) {
        if (S.fileSet) S.tries = (S.tries || 0) + 1;
        var inp = dl.querySelector("input[type=file]") || [].filter.call(qa("input[type=file]"), function () { return true; })[0], w = (inp || dl).ownerDocument.defaultView;
        try {
          var bin = atob(S.b64 || ""), u8 = new Uint8Array(bin.length); for (var q = 0; q < bin.length; q++) u8[q] = bin.charCodeAt(q);
          var file = new w.File([u8], S.fname || "EMI_AGENCY_PERMISSION_IMPORT.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), tr = new w.DataTransfer(); tr.items.add(file);
          if (inp && !(S.tries > 0)) { inp.files = tr.files; inp.dispatchEvent(new w.Event("change", { bubbles: true })); inp.dispatchEvent(new w.Event("input", { bubbles: true })); }
          else { var zone = [].filter.call(dl.querySelectorAll("[class*=drag],[class*=upload],[class*=dragger]"), vis)[0] || dl; ["dragenter", "dragover", "drop"].forEach(function (t) { var ev = new w.DragEvent(t, { bubbles: true, cancelable: true, dataTransfer: tr }); zone.dispatchEvent(ev); }); }
        } catch (x) { return fin("err", "Couldn't hand the file to vWork (" + (x && x.message || x) + ")", { diag: diag(S) }); }
        S.fileSet = S.tick; save(S); return run(40, "Adding " + S.fname + "…");
      }
      if (S.tick - S.fileSet > 25) return fin("err", "vWork didn't take the file — use ⬇ Download the import file and drop it in Import yourself", { diag: diag(S) });
      return run(42, "vWork is reading the file…");
    }
    if (S.st === "run") {
      var tt = toasts(), dtx = dl ? (dl.innerText || "") : "";
      if (/importing/i.test(dtx)) { S.sawImp = 1; save(S); }
      var got = W.__biDl, extra = {};
      if (got && got.blob && !got.reading) { got.reading = 1; var fr = new FileReader(); fr.onload = function () { got.b64 = String(fr.result).split(",")[1] || ""; }; fr.readAsDataURL(got.blob); }
      if (got && got.b64) { extra.rb64 = got.b64; extra.rfname = got.name || "vWork_import_result.xlsx"; }
      var bad = /fail|error|invalid|not exist|does not|incorrect|失败|错误|不存在/i.test(tt) || /fail(ed)?\s*[:：]?\s*[1-9]|error|失败/i.test(dtx);
      var good = /success|succeeded|completed|成功/i.test(tt + " " + dtx) || (!dl && (S.sawImp || since() > 6));
      if (bad && since() > 2) return fin("err", "vWork reported a problem with the import: " + (tt || dtx).replace(/\s+/g, " ").slice(0, 300), Object.assign({ diag: diag(S) }, extra));
      if (good && (!got || got.b64 || since() > 12)) {
        S.said = tt.replace(/\s+/g, " ").slice(0, 200); S.extra = extra; save(S);
        if (S.check && S.check.model) { step("verify"); return run(85, "Import finished — checking the list for " + S.check.model + "…"); }
        return fin("done", "Imported " + S.n + " row(s) into vWork → EMI Mgmt → First-generation permission configuration" + (S.said ? " — vWork says: " + S.said : ""), Object.assign({ n: S.n }, extra));
      }
      if (since() > (S.mine ? 600 : 150)) return fin("err", "No result from vWork after the import — check the list in First-generation permission configuration", { diag: diag(S) });
      return run(S.sawImp ? 75 : 60, S.mine ? "Waiting for you to tap Start import…" : "vWork is importing " + S.n + " rows…");
    }
    if (S.st === "verify") {   // filter the list by the first model (and EMI) and count the rows: the import is only "done" when vWork shows them
      var ck = S.check, hd = function (re) { return [].filter.call(qa("th,[class*=header-cell],[class*=cell]"), function (e) { return vis(e) && re.test(txt(e)); })[0]; };
      var inputUnder = function (re) { var h = hd(re); if (!h) return null; var hr = h.getBoundingClientRect(); return [].filter.call(qa("input"), function (i) { var r = i.getBoundingClientRect(); return vis(i) && r.top >= hr.top - 4 && r.top < hr.bottom + 70 && r.left > hr.left - 30 && r.left < hr.right - 10; })[0] || null; };
      if (!S.vT) {
        var mi = inputUnder(/^model versi/i), ei = inputUnder(/^emi$/i);
        if (!mi) { if (since() > 12) return fin("done", "Import sent to vWork (" + S.n + " rows) — the helper couldn't find the Model filter to check it; look in the list yourself." + (S.said ? " vWork says: " + S.said : ""), Object.assign({ n: S.n, unchecked: true }, S.extra || {})); return run(86, "Looking for the Model Version filter…"); }
        setInput(mi, ck.model); if (ei && ck.emi && ei.tagName === "INPUT" && !ei.readOnly) setInput(ei, ck.emi);
        [mi].concat(ei ? [ei] : []).forEach(function (el) { ["keydown", "keypress", "keyup"].forEach(function (t) { el.dispatchEvent(new KeyboardEvent(t, { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true })); }); });
        var sbtn = [].filter.call(qa("button,span,i"), function (e) { return vis(e) && /^(search|query|查询|搜索)$/i.test(txt(e)); })[0]; if (sbtn) tap(sbtn);
        S.vT = S.tick; save(S); return run(88, "Filtering the list by " + ck.model + "…");
      }
      if (S.tick - S.vT < 4 || busy()) return run(90, "Reading the list…");
      var rows = [].filter.call(qa("tbody tr,[class*=table-row]"), function (r) { return vis(r) && txt(r).indexOf(ck.model) >= 0; }), withEmi = ck.emi ? rows.filter(function (r) { return txt(r).indexOf(ck.emi) >= 0; }) : rows;
      if (withEmi.length) return fin("done", "Imported " + S.n + " row(s). Checked in vWork: " + ck.model + (ck.emi ? " · " + ck.emi : "") + " now shows " + withEmi.length + " row(s) in First-generation permission configuration." + (S.said ? " vWork says: " + S.said : ""), Object.assign({ n: S.n, seen: withEmi.length }, S.extra || {}));
      if (S.tick - S.vT < 12) return run(92, "Reading the list…");
      return fin("err", "vWork accepted the file but the list shows no row for " + ck.model + (ck.emi ? " · " + ck.emi : "") + ". vWork may have skipped the rows (wrong name of a State Agent, EMI or model)." + (S.said ? " vWork said: " + S.said : "") + " Open vWork's result file if one was downloaded, or try one row with “Let me tap Start import myself”.", Object.assign({ diag: diag(S) }, S.extra || {}));
    }
    return run(50, "Working…");
  }

  // ---- the same permissions through vWork's own form (screen recording 2): + New → State Agent → EMI (several) → Select product →
  // Choose Phones/Accessories (search, open the series, tick each model) → Confirm → Confirm (top) → "Saved successfully".
  // One form per State Agent; every EMI and model of the job goes into each form.
  function permManual(S, fin, since, step, run) {
    var A = S.agents, E = S.emis, M = S.models, a = A[S.ai], nA = A.length;
    var pc = function (f) { return Math.min(98, Math.round(20 + 75 * (S.ai + f) / Math.max(1, nA))); };
    var norm = function (t) { return String(t || "").toLowerCase().replace(/\s+/g, ""); };
    var panel = function () { var t = leaf(/^added permission configuration$/i)[0]; if (!t) return null; for (var x = t, n = 0; x && n < 12; x = x.parentElement, n++) { if (/state agent/i.test(x.innerText || "") && /select product/i.test(x.innerText || "")) return x; } return t.parentElement; };
    var chooser = function () { var t = leaf(/^choose phones\/accessories$/i)[0]; if (!t) return null; for (var x = t, n = 0; x && n < 12; x = x.parentElement, n++) { var r = x.getBoundingClientRect(); if (r.height > 250 && x.querySelector("input")) return x; } return t.parentElement; };
    var rowBox = function (P, re) {   // the select box in the form row of label re (State Agent / EMI)
      var lab = leaf(re, P)[0]; if (!lab) return null; var lr = lab.getBoundingClientRect(), my = lr.top + lr.height / 2;
      var c = [].filter.call(P.querySelectorAll("div,span,input"), function (e) { var r = e.getBoundingClientRect(); return vis(e) && r.left > lr.right - 2 && r.top <= my && r.bottom >= my && r.width > 80 && r.height < 70; });
      c.sort(function (x, y) { return x.getBoundingClientRect().width * x.getBoundingClientRect().height - y.getBoundingClientRect().width * y.getBoundingClientRect().height; });
      return c.filter(function (e) { return e.getBoundingClientRect().width > 120; })[0] || c[0] || null;
    };
    var fieldVal = function (box) {   // what a select shows: its text, input values and titles (vWork may keep the chosen value in an input)
      if (!box) return ""; var v = txt(box) + " " + (box.value || ""); [].forEach.call(box.querySelectorAll("input,[title]"), function (e) { v += " " + (e.value || "") + " " + (e.getAttribute("title") || ""); }); v += " " + (box.getAttribute && box.getAttribute("title") || "");
      return norm(v);
    };
    var option = function (text, box) {   // a visible list entry with exactly this text, outside the field box itself
      var want = norm(text), y = box ? box.getBoundingClientRect().top - 2 : 0;
      var L = [].filter.call(qa("li,div,span,label,p,a"), function (e) { if (!vis(e) || norm(txt(e)) !== want) return false; if (box && box.contains(e)) return false; if (e.closest("thead,th,tbody")) return false; return ![].some.call(e.children, function (c) { return norm(txt(c)) === want; }); });
      L.sort(function (a, b) { return Math.abs(a.getBoundingClientRect().top - y) - Math.abs(b.getBoundingClientRect().top - y); });
      return L[0] || null;
    };
    var listOpen = function (names, box) { var n = 0; names.slice(0, 40).forEach(function (t) { if (option(t, box)) n++; }); return n >= 2; };
    var popSearch = function (box) {   // the search box of the open list: an input that is not one of the form's own fields
      var P0 = panel(), L = [].filter.call(qa("input"), function (i) { if (!vis(i) || /checkbox|radio|hidden/i.test(i.type || "")) return false; if (box && box.contains(i)) return /please enter|search/i.test(i.placeholder || ""); return !(P0 && P0.contains(i) && !i.closest("[class*=dropdown],[class*=popper],[class*=popover],[class*=select]")) || /please enter/i.test(i.placeholder || ""); });
      return L.filter(function (i) { return /please enter|search/i.test(i.placeholder || ""); }).pop() || null;
    };
    var checked = function (e) { for (var x = e, n = 0; x && n < 4; x = x.parentElement, n++) { var cb = x.querySelector && x.querySelector("input[type=checkbox]"); if (cb) return cb.checked; if (/checked|selected|active/i.test(String(x.className || ""))) return true; } return false; };
    var closePop = function () { docs().forEach(function (d) { try { d.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", keyCode: 27, bubbles: true })); } catch (x) { } }); var t = leaf(/^added permission configuration$/i)[0]; if (t) tap(t); };
    var P = panel();
    if (S.st === "new") {
      if (P) { step("agent"); S.pick = 0; save(S); return run(pc(0.05), "Form open for " + a); }
      var nb = [].filter.call(qa("button,a,span,div,[role=button]"), function (e) { return vis(e) && /^[^A-Za-z0-9]{0,4}new$/i.test(txt(e)) && !e.closest("[class*=modal],[class*=dialog]"); });
      nb = nb.filter(function (e) { return !nb.some(function (o) { return o !== e && e.contains(o); }); })[0];
      if (nb && (S.nT == null || S.tick - S.nT > 6)) { tap(nb.closest("button,a,[role=button],[class*=btn]") || nb); S.nT = S.tick; save(S); }
      if (since() > 40) return fin("err", "The “+ New” form didn't open", { diag: diag(S), res: S.res });
      return run(pc(0.02), "+ New (" + (S.ai + 1) + " of " + nA + ": " + a + ")…");
    }
    if (!P && !/^(save|waitme|end)$/.test(S.st)) { if (since() > 20) return fin("err", "The form closed unexpectedly", { diag: diag(S), res: S.res }); return run(pc(0.05), "Waiting for the form…"); }
    if (S.st === "agent") {
      var box = rowBox(P, /^state agent\s*\*?$/i);
      if (box && fieldVal(box).indexOf(norm(a)) >= 0 && !(S.aPick && S.tick - S.aPick < 1)) { closePop(); step("emi"); S.ei = 0; save(S); return run(pc(0.15), "State Agent: " + a); }
      var op = option(a, box);
      if (op && listOpen(A.concat(["Infinity Retail Limited (Croma)", "Xaple Technology Private limited"]), box)) { if (S.aT == null || S.tick - S.aT > 3) { tap(op); S.aT = S.tick; S.aPick = S.tick; save(S); } return run(pc(0.12), "Picking " + a + "…"); }
      var sIn = popSearch(box);
      if (sIn && norm(sIn.value) !== norm(a)) { setInput(sIn, a); return run(pc(0.1), "Searching " + a + "…"); }
      if (op) { if (S.aT == null || S.tick - S.aT > 3) { tap(op); S.aT = S.tick; S.aPick = S.tick; save(S); } return run(pc(0.12), "Picking " + a + "…"); }
      if (box && (S.bT == null || S.tick - S.bT > 5)) { tap(box); S.bT = S.tick; save(S); return run(pc(0.08), "Opening State Agent…"); }
      if (since() > 30) return fin("err", "Couldn't pick “" + a + "” in State Agent — check the name in ⚙ Edit lists", { diag: diag(S) + " | box=" + (box ? fieldVal(box).slice(0, 60) : "none"), res: S.res });
      return run(pc(0.1), "Looking for " + a + "…");
    }
    if (S.st === "emi") {
      var eb = rowBox(P, /^emi\s*\*?$/i), et = fieldVal(eb), todo = E.filter(function (e) { return et.indexOf(norm(e)) < 0; });
      if (!todo.length) { closePop(); step("prod"); S.mi = 0; S.nf = []; save(S); return run(pc(0.3), "EMI: " + E.join(", ")); }
      var e1 = todo[0], eo = option(e1, eb), open = listOpen(["RocketId", "Pinelabsonline", "Yaantra", "PFL", "Piramal", "CIFCL"].concat(E), eb);
      if (S.e1 !== e1) { S.e1 = e1; S.eT = S.tick; save(S); }
      if (eo && open) { if (!checked(eo) && (S.eoT == null || S.tick - S.eoT > 3)) { tap(eo); S.eoT = S.tick; save(S); } return run(pc(0.25), "Ticking " + e1 + "…"); }
      var si = popSearch(eb);
      if (si && open && norm(si.value) !== norm(e1)) { setInput(si, e1); return run(pc(0.22), "Searching EMI " + e1 + "…"); }
      if (si && !open && norm(si.value) !== norm(e1)) { setInput(si, e1); return run(pc(0.22), "Searching EMI " + e1 + "…"); }
      if (!open && eb && (S.bT == null || S.tick - S.bT > 5)) { tap(eb); S.bT = S.tick; save(S); return run(pc(0.2), "Opening EMI…"); }
      if (S.tick - S.eT > 20) return fin("err", "Couldn't tick EMI “" + e1 + "” — check the name in ⚙ Edit lists", { diag: diag(S) + " | emi box=" + et.slice(0, 80), res: S.res });
      return run(pc(0.24), "Ticking " + e1 + "…");
    }
    if (S.st === "prod") {
      var C = chooser();
      if (!C) { var sp = leaf(/^select product$/i, P)[0] || find(/^select product$/i); if (sp && (S.pT == null || S.tick - S.pT > 5)) { tap(sp); S.pT = S.tick; save(S); } if (since() > 25) return fin("err", "“Select product” didn't open the model chooser", { diag: diag(S), res: S.res }); return run(pc(0.32), "Select product…"); }
      var selTxt = norm(C.innerText || "");
      while (S.mi < M.length && (S.nf.indexOf(M[S.mi]) >= 0)) S.mi++;
      if (S.mi >= M.length) { step("pconf"); return run(pc(0.7), "Models ticked"); }
      var m = M[S.mi], fam = m.replace(/\s*[\(（].*$/, "").trim(), sIn2 = [].filter.call(C.querySelectorAll("input"), function (i) { return vis(i) && i.type !== "checkbox"; })[0];
      var leafItem = [].filter.call(C.querySelectorAll("li,div,span,label"), function (e) { return vis(e) && norm(txt(e)) === norm(m) && ![].some.call(e.children, function (c) { return norm(txt(c)) === norm(m); }); });
      var inList = leafItem.filter(function (e) { return !/selected|×|close/i.test(String((e.parentElement || {}).className || "")) && (e.querySelector("input[type=checkbox]") || (e.parentElement && e.parentElement.querySelector("input[type=checkbox]")) || /checkbox/i.test(e.parentElement && e.parentElement.innerHTML || "")); })[0] || leafItem[0];
      if (leafItem.length && inList && checked(inList)) { S.mi++; S.fT = null; save(S); return run(pc(0.35 + 0.35 * S.mi / M.length), "Ticked " + m); }
      if (inList) { if (S.lT == null || S.tick - S.lT > 3) { var cb = (inList.closest("li,label,div") || inList).querySelector("input[type=checkbox]"); tap(cb || inList); S.lT = S.tick; save(S); } return run(pc(0.35 + 0.35 * S.mi / M.length), "Ticking " + m + "…"); }
      if (sIn2 && sIn2.value !== fam) { setInput(sIn2, fam); S.fT = S.tick; S.opened = []; save(S); return run(pc(0.35), "Searching " + fam + "…"); }
      // open the deepest series / model group whose name the model starts with (X Series → X500 Series → X500 Pro …)
      var key = norm(m).replace(/series/g, ""), cands = [].filter.call(C.querySelectorAll("li,div,span"), function (e) { if (!vis(e) || e.querySelector("input[type=checkbox]")) return false; var t = norm(txt(e)).replace(/[>›]/g, "").replace(/series/g, ""); return t.length > 0 && t.length < 30 && key.indexOf(t) === 0 && ![].some.call(e.children, function (c) { return norm(txt(c)) === norm(txt(e)); }); });
      cands = cands.filter(function (e) { return (S.opened || []).indexOf(norm(txt(e))) < 0; });
      cands.sort(function (x, y) { return norm(txt(y)).length - norm(txt(x)).length; });
      if (cands[0] && S.tick - (S.cT || 0) > 2) { S.opened = (S.opened || []).concat([norm(txt(cands[0]))]); S.cT = S.tick; save(S); tap(cands[0]); return run(pc(0.35 + 0.35 * S.mi / M.length), "Opening " + txt(cands[0]) + "…"); }
      if (S.tick - (S.fT || S.tick) > 18) { S.nf.push(m); S.opened = []; S.fT = null; save(S); return run(pc(0.4), "“" + m + "” not found in vWork's model list — skipped"); }
      return run(pc(0.36), "Looking for " + m + "…");
    }
    if (S.st === "pconf") {
      var C2 = chooser();
      if (C2) { var cf = [].filter.call(C2.querySelectorAll("button,[role=button],span"), function (e) { return vis(e) && /^confirm$/i.test(txt(e)); }); cf = cf[cf.length - 1]; if (cf && (S.cfT == null || S.tick - S.cfT > 4)) { tap(cf.closest("button") || cf); S.cfT = S.tick; save(S); } if (since() > 20) return fin("err", "The model chooser's Confirm didn't close it", { diag: diag(S), res: S.res }); return run(pc(0.75), "Confirm models…"); }
      var pt = norm(P.innerText || ""), okM = M.filter(function (m) { return S.nf.indexOf(m) < 0 && pt.indexOf(norm(m)) >= 0; });
      if (!okM.length) { S.res.push({ agent: a, ok: false, msg: "no model could be added", nf: S.nf }); save(S); closePop(); var cx = [].filter.call(P.querySelectorAll("button,span"), function (e) { return vis(e) && /^\W?cancel$/i.test(txt(e)); })[0]; if (cx) tap(cx); S.ai++; step(S.ai < nA ? "new" : "end"); return run(pc(1), "No model found for " + a + " — skipped"); }
      if (S.confirm) { step("waitme"); return out({ s: "you", msg: a + ": " + E.length + " EMI × " + okM.length + " model(s) filled in. Check the form, then tap Confirm (top) yourself." }); }
      step("save"); return run(pc(0.85), okM.length + " model(s) in the form");
    }
    if (S.st === "save" || S.st === "waitme") {
      var toast = /saved successfully|success/i.test([].filter.call(qa("[class*=message],[class*=notice],[class*=toast]"), vis).map(txt).join(" "));
      if (toast || (!P && since() > 1)) { S.res.push({ agent: a, ok: true, nf: S.nf }); S.ai++; save(S); step(S.ai < nA ? "new" : "end"); return run(pc(1), "Saved for " + a); }
      if (S.st === "save") { var top = [].filter.call(P.querySelectorAll("button,[role=button],span"), function (e) { return vis(e) && /^\W{0,2}confirm$/i.test(txt(e)); }); top.sort(function (x, y) { return x.getBoundingClientRect().top - y.getBoundingClientRect().top; }); top = top[0] || [].filter.call(qa("button"), function (e) { return vis(e) && /^\W{0,2}confirm$/i.test(txt(e)); })[0]; if (top && (S.sT == null || S.tick - S.sT > 5)) { tap(top.closest("button") || top); S.sT = S.tick; save(S); } }
      var err = [].filter.call(qa("[class*=message],[class*=notice],[class*=error],[class*=explain]"), vis).map(txt).filter(function (t) { return /fail|error|exist|already|required|重复|失败/i.test(t); })[0];
      if (err && since() > 2) { S.res.push({ agent: a, ok: false, msg: err.slice(0, 160), nf: S.nf }); save(S); return fin("err", a + ": vWork says “" + err.slice(0, 160) + "”", { diag: diag(S), res: S.res }); }
      if (since() > (S.st === "waitme" ? 600 : 30)) return fin("err", a + ": no “Saved successfully” from vWork", { diag: diag(S), res: S.res });
      return run(pc(0.9), S.st === "waitme" ? "Waiting for you to tap Confirm…" : "Saving " + a + "…");
    }
    if (S.st === "end") {
      var ok = S.res.filter(function (r) { return r.ok; }), nf = {}; S.res.forEach(function (r) { (r.nf || []).forEach(function (m) { nf[m] = 1; }); });
      return fin(ok.length ? "done" : "err", "Saved in vWork for " + ok.length + " of " + nA + " state agent(s) · " + E.length + " EMI · " + (M.length - Object.keys(nf).length) + " model(s)" + (Object.keys(nf).length ? ". Not found in vWork's model list: " + Object.keys(nf).join(", ") : ""), { res: S.res, n: S.n });
    }
    return run(50, "Working…");
  }
  if (!W.__biVwL) { W.__biVwL = 1; W.addEventListener("message", function (e) {
    var d = e.data; if (!d || typeof d !== "object") return;
    if (d.biVwCmd === "tick" && W !== W.top && e.source === W.parent) { var r; try { r = JSON.parse(W.__biVwRun(d.job)); } catch (x) { r = { s: "run", msg: String(x && x.message || x) }; } try { e.source.postMessage({ biVwRes: 1, r: r }, "*"); } catch (x) { } }
    if (d.biVwRes && W === W.top) W.__biVwSub = d.r;
  }); }
  W.__biVwRun = function (job) {
    try {
      var S = load();
      if (job && job.mode === "vw" && (!S || S.id !== job.id)) { S = { id: job.id, rep: job.rep, from: job.from, to: job.to, preset: job.preset || "", st: "open", app: !!job.app, parts: job.parts || null, tick: 0, t0: 0, rows: [], seen: {}, heads: null, pages: 0, tries: 0 }; if (S.parts && S.parts.length) { S.from = S.parts[0][0]; S.to = S.parts[0][1]; } S.job = { mode: "vw", rep: job.rep, from: job.from, to: job.to, parts: job.parts || null, app: !!job.app, b64: job.b64 || null, fname: job.fname || null, n: job.n || 0, confirm: !!job.confirm, check: job.check || null, manual: !!job.manual, agents: job.agents || null, emis: job.emis || null, models: job.models || null }; S.check = job.check || null; S.manual = !!job.manual; S.agents = job.agents || []; S.emis = job.emis || []; S.models = job.models || []; S.ai = 0; S.res = []; S.sub = !!job.sub; S.b64 = job.b64 || null; S.fname = job.fname || ""; S.n = job.n || 0; S.confirm = !!job.confirm; save(S); try { sessionStorage.removeItem(KEY + "u"); } catch (x) { } }
      if (!S) return out({ s: "err", msg: "No job" });
      if (S.done) return out(S.done);
      var R = REPS[S.rep]; if (!R) return out({ s: "err", msg: "Unknown report" });
      var fin = function (s, msg, extra) { S.done = Object.assign({ s: s, mode: "vw", id: S.id, rep: S.rep, msg: msg, from: S.from, to: S.to, rows: S.heads ? [S.heads].concat(S.rows) : [] }, extra || {}); save(S); return out(S.done); };
      if (job && job.stop) return fin("stopped", "Stopped");
      var lg = loginPage(job); if (lg) return out(lg);
      S.tick++; save(S);
      if (embedErr()) { if (S.sub) return out({ s: "embederr", msg: "The report window refused its code" }); return reloadFix(S, fin); }
      var since = function () { return S.tick - S.t0; }, step = function (st) { S.st = st; S.t0 = S.tick; save(S); };
      if (S.tick > (R.kind === "ana" ? 1500 : 400)) return fin("err", "vWork took too long", { diag: diag(S) });
      if (S.deleg) {   // the report runs inside the other vivo window: pass the job on, relay its answer
        var fr = subFrame(S.deleg), sub = W.__biVwSub;
        if (fr) try { fr.contentWindow.postMessage({ biVwCmd: "tick", job: job && job.stop ? Object.assign({}, S.subJob, { stop: true }) : S.subJob }, "*"); } catch (x) { }
        if (sub && sub.s === "embederr") return reloadFix(S, fin);
        if (sub && sub.s === "wrongvd") { S.deleg = null; S.wrongVD = (S.wrongVD || 0) + 1; S.wvT = S.tick; S.vdT = null; S.ast = "find"; S.at0 = S.tick; W.__biVwSub = null; if (S.wrongVD > 3) return fin("err", "vWork keeps opening a Visit Details without the Retailer App usability columns (Job No. · Menu path · Visit Date). Open vwork → Visit Details yourself once, then press 🤖 again.", { diag: diag(S) }); save(S); var vw2 = leaf(/^visit details$/i).filter(function (e) { return e.getBoundingClientRect().left < innerWidth * 0.45; }); return out({ s: "run", pct: 3, msg: "That was the BI Visit Details — opening vwork → Visit Details…" }); }
        if (sub && sub.s === "handback") { S.deleg = null; S.st = sub.st; S.t14 = sub.t14; S.t0 = S.tick; W.__biVwSub = null; save(S); return out({ s: "run", pct: 60, msg: "Back in vWork…" }); }
        if (sub && /^(done|err|stopped)$/.test(sub.s)) { S.done = Object.assign({}, sub, { id: S.id, mode: "vw", rep: S.rep }); if (sub.s !== "done" && sub.diag) S.done.diag = "[report window] " + sub.diag; save(S); return out(S.done); }
        if (sub && (sub.s === "login" || sub.s === "you" || sub.s === "grab")) return out(sub);
        if (!sub && S.tick - S.dt0 > 25) return fin("err", fr ? "The report window didn't answer — update the app to 8.3 (computer: vWork helper 1.0.3)" : "The report window closed", { diag: diag(S) });
        return out(sub ? { s: "run", pct: sub.pct, msg: sub.msg } : { s: "run", pct: 20, msg: "Starting inside the report window…" });
      }
      if (R.kind === "ana") return ana(S, R, fin, since, step);
      if (R.kind === "perm") return perm(S, fin, since, step);

      if (S.st === "open") {   // Workbench → the report's app
        var ff0 = !ready() && foreignFrame();
        if (ff0 && (R.kind === "export" || R.kind === "ana")) { delegate(S, ff0); return out({ s: "run", pct: 10, msg: "Working inside the report window…" }); }
        if (ff0 && R.menu) { step("org"); return out({ s: "run", pct: 12, msg: "Report open" }); }
        if (R.menu ? (find(R.menu) || ready()) : ready()) { step("menu"); return out({ s: "run", pct: 12, msg: "Report open" }); }
        if (S.appTapped && since() < 15) return out({ s: "run", pct: 8, msg: "Opening…" });
        var aa = findAll(R.app), a = R.last ? aa[aa.length - 1] : aa[0];
        if (a) { tap(a); S.appTapped = 1; if (R.menu) { step("menu"); } else { S.t0 = S.tick; save(S); }  return out({ s: "run", pct: 8, msg: "Opening " + txt(a) + "…" }); }
        var srch = [].filter.call(qa("input"), function (i) { return vis(i) && /search for an app/i.test(i.placeholder || ""); })[0];
        if (srch && since() > 2 && !S.typed) { setInput(srch, R.app.source.replace(/[\^$\\/i]/g, "").replace(/\(\?:?|\)/g, "")); S.typed = 1; save(S); }
        if (since() > 25) return fin("err", "Couldn't find the report app in vWork", { diag: diag(S) });
        return out({ s: "run", pct: 4, msg: "Looking for the report in vWork…" });
      }
      if (S.st === "menu") {
        var m = R.menu ? find(R.menu) : null; if (!R.menu) S.menuTapped = 1; if (m && (!S.menuTapped || (since() % 15 === 14 && !menuActive(R.menu)))) { tap(m); S.menuTapped = 1; save(S); }
        var ff1 = !ready() && since() > 3 && foreignFrame();
        if (ff1 && R.kind === "export") { delegate(S, ff1); return out({ s: "run", pct: 14, msg: "Working inside the report window…" }); }
        if (ff1) { step("org"); return out({ s: "run", pct: 15, msg: "Report open — choosing ALL first" }); }
        if ((S.menuTapped && since() > 1 && ready()) || (since() > 3 && ready())) { step("org"); return out({ s: "run", pct: 15, msg: "Report open" }); }
        if (since() > 20) { S.mloops = (S.mloops || 0) + 1; if (S.mloops > 2) return fin("err", "The report page didn't show what the helper expects", { diag: diag(S) }); step("open"); }
        return out({ s: "run", pct: 12, msg: "Opening the report…" });
      }
      if (R.kind === "export" && S.st === "org") step(R.col ? "xdate" : "xwait");
      if (S.st === "xdate") {   // the date filter under the column heading (e.g. Creation time): Start time ~ End time
        var th = [].filter.call(qa("th,[class*=header-cell],[class*=cell]"), function (e) { return vis(e) && R.col.test(txt(e)); })[0];
        var rgs = [].filter.call(qa(".ant-picker-range,.el-date-editor--datetimerange,.el-date-editor--daterange,[class*=range-picker],[class*=picker-range]"), vis);
        var ff3 = !th && foreignFrame(); if (ff3) { delegate(S, ff3); return out({ s: "run", pct: 20, msg: "Working inside the report window…" }); }
        var xi = [];
        if (th) {
          var cx = th.getBoundingClientRect(), mid = cx.left + cx.width / 2, dist = function (e) { var r = e.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - mid); };
          if (rgs.length) { rgs.sort(function (a, b) { return dist(a) - dist(b); }); if (dist(rgs[0]) < 260) xi = [].filter.call(rgs[0].querySelectorAll("input"), vis); }
          if (xi.length < 2) {   // Start time ~ End time boxes under the column (any date-picker kind)
            var st0 = [].filter.call(qa("input"), function (i) { return vis(i) && /start/i.test(i.placeholder || ""); }).sort(function (a, b) { return dist(a) - dist(b); })[0];
            if (st0) { var sr = st0.getBoundingClientRect(), en0 = [].filter.call(qa("input"), function (i) { var r = i.getBoundingClientRect(); return vis(i) && i !== st0 && /end/i.test(i.placeholder || "") && Math.abs(r.top - sr.top) < 12 && r.left > sr.left && r.left - sr.right < 160; })[0]; if (en0 && dist(st0) < 300) xi = [st0, en0]; }
          }
        }
        if (!th || xi.length < 2) { if (since() > 20) return fin("err", "Couldn't find the date filter", { diag: diag(S) }); return out({ s: "run", pct: 22, msg: "Looking for the date filter…" }); }
        var tm = /\d:\d\d/.test(xi[0].value + xi[1].value + (xi[0].placeholder || "")) || S.tries % 2 === 1, f0 = S.from.replace(/-/g, "/") + (tm ? " 00:00:00" : ""), f1 = S.to.replace(/-/g, "/") + (tm ? " 23:59:59" : "");
        var dOk = function (v, d) { var q = v.replace(/[-.]/g, "/").match(/(\d{4})\/(\d{1,2})\/(\d{1,2})/); return q && q[1] + "-" + ("0" + q[2]).slice(-2) + "-" + ("0" + q[3]).slice(-2) === d; };
        if (dOk(xi[0].value, S.from) && dOk(xi[1].value, S.to)) {
          var okb = [].filter.call(qa(".ant-picker-ok button,.el-picker-panel__footer button,button"), function (b) { return vis(b) && /^(confirm|ok)$/i.test(txt(b)); })[0]; if (okb) { tap(okb); return out({ s: "run", pct: 28, msg: "Confirming the dates…" }); }
          D.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", keyCode: 27, bubbles: true }));
          S.n0 = S.tick; step("xwait"); return out({ s: "run", pct: 30, msg: "Dates set: " + S.from + " → " + S.to });
        }
        S.tries++; save(S);
        if (S.tries > 12) return fin("err", "Couldn't set the dates (" + xi[0].value + " – " + xi[1].value + ")", { diag: diag(S) });
        tap(xi[0]); setInput(xi[0], f0); enter(xi[0]); setInput(xi[1], f1); enter(xi[1]);
        return out({ s: "run", pct: 26, msg: "Typing the dates…" });
      }
      if (S.st === "xwait") {   // the list reloads for the dates; note the total
        if (since() < 3 || busy()) { if (since() > 90) return fin("err", "vWork didn't load the list", { diag: diag(S) }); return out({ s: "run", pct: 34, msg: "Loading the list…" }); }
        var tot = (allText().match(/total\s*:?\s*([\d,]+)\s*(items|records|條|条)?/i) || [])[1]; S.total = tot ? +tot.replace(/,/g, "") : null;
        step("xmenu"); return out({ s: "run", pct: 40, msg: (S.total != null ? S.total.toLocaleString() + " rows" : "List loaded") + " — exporting…" });
      }
      if (S.st === "xmenu") {   // Export ▾ → Export all
        var all = [].filter.call(qa("li,[role=menuitem],span,div,a"), function (e) { return vis(e) && /^export all$/i.test(txt(e)) && !e.querySelector("li"); })[0];
        if (all) { tap(all.closest("li,[role=menuitem]") || all); if (!R.fields) { S.t14 = t14(); S.tries = 0; step("xpc"); return out({ s: "run", pct: 55, msg: "Export started — vWork is preparing the file…" }); } step("xfields"); return out({ s: "run", pct: 45, msg: "Export all…" }); }
        var xb = [].filter.call(qa("button,a,span,div"), function (e) { return vis(e) && /^export\b.{0,3}$/i.test(txt(e)) && e.getBoundingClientRect().top < innerHeight * 0.5; });
        xb = xb.filter(function (e) { return !xb.some(function (o) { return o !== e && e.contains(o); }); })[0];
        if (xb && since() % 3 === 0) { tap(xb); try { xb.dispatchEvent(new MouseEvent("mouseover", { bubbles: true })); xb.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true })); } catch (x) { } }
        if (since() > 20) return fin("err", "Couldn't open Export ▸ Export all", { diag: diag(S) });
        return out({ s: "run", pct: 42, msg: "Opening Export…" });
      }
      if (S.st === "xfields") {   // Export fields: tick only the needed columns, then Export
        var dlg = [].filter.call(qa(".ant-modal,.el-dialog,[role=dialog]"), function (e) { return vis(e) && /export fields/i.test(txt(e)); })[0];
        if (!dlg) { if (since() > 15) return fin("err", "The Export fields window didn't open", { diag: diag(S) }); return out({ s: "run", pct: 46, msg: "Waiting for Export fields…" }); }
        var cbs = [].filter.call(dlg.querySelectorAll("label,.ant-checkbox-wrapper,.el-checkbox"), function (e) { return vis(e) && e.querySelector("input[type=checkbox],.ant-checkbox,.el-checkbox__input"); });
        cbs = cbs.filter(function (e) { return !cbs.some(function (o) { return o !== e && o.contains(e); }); });
        var isOn = function (e) { var i = e.querySelector("input[type=checkbox]"); return /checked/.test(e.className + " " + ((e.querySelector(".ant-checkbox,.el-checkbox__input") || {}).className || "")) || !!(i && i.checked); };
        var want = function (e) { var t = txt(e); return R.fields.some(function (re) { return re.test(t); }); }, wrong = cbs.filter(function (e) { return isOn(e) !== want(e); });
        if (wrong.length) { if (S.tries++ > 6) return fin("err", "Couldn't tick the export fields", { diag: diag(S) }); save(S); wrong.forEach(function (e) { tap(e.querySelector(".ant-checkbox-input,input[type=checkbox]") || e); }); return out({ s: "run", pct: 48, msg: "Choosing the columns: " + R.names }); }
        if (cbs.filter(want).length < R.fields.length) return fin("err", "Some columns are missing in Export fields", { diag: diag(S) });
        var go = [].filter.call(dlg.querySelectorAll("button"), function (b) { return vis(b) && /^export$/i.test(txt(b)); })[0];
        if (!go) return out({ s: "run", pct: 50, msg: "Looking for the Export button…" });
        S.t14 = t14();
        tap(go); S.tries = 0; step("xpc"); return out({ s: "run", pct: 55, msg: "Export started — vWork is preparing the file…" });
      }
      if (S.st === "xpc") {   // vWork's Process center lists the export; open it
        var pcOpen = [].some.call(qa("div,span,h1,h2,h3,h4"), function (e) { return vis(e) && /^process cent(er|re)$/i.test(txt(e)) && e.getBoundingClientRect().top < 140; });
        if (pcOpen) { step("xdl"); return out({ s: "run", pct: 62, msg: "Process center open" }); }
        if (since() < 2) return out({ s: "run", pct: 58, msg: "Export started…" });
        if (S.sub) return out({ s: "handback", st: "xpc", t14: S.t14, pct: 60, msg: "Export started — back to vWork for the Process center" });
        var lk = [].filter.call(qa("a,span,button,div"), function (e) { return vis(e) && /process cent(er|re)|download cent(er|re)/i.test(txt(e)) && txt(e).length < 60 && !e.querySelector("a,button"); })[0]
          || [].filter.call(qa("[title],[aria-label]"), function (e) { return vis(e) && /process|download|task|export/i.test(e.getAttribute("title") + " " + e.getAttribute("aria-label")) && e.getBoundingClientRect().top < 90; })[0]
          || [].filter.call(qa("[class*=cloud],[class*=download],[class*=process],[class*=task-center],[class*=taskCenter]"), function (e) { var r = e.getBoundingClientRect(); return vis(e) && r.top < 90 && r.left > innerWidth * 0.4; })[0];
        if (lk && since() % 4 === 2) tap(lk);
        if (since() > 12) return out({ s: "you", msg: "Tap the Process center icon (top right of vWork) — the helper then downloads the file" });
        return out({ s: "run", pct: 60, msg: "Opening the Process center…" });
      }
      if (S.st === "xdl") {   // the newest "Upload record_<time>.xlsx" made after our Export → Download
        if (!S.clicked) { docs().forEach(function (d) { try { var w = d.defaultView; if (w.__biHooked) return; w.__biHooked = 1; var o0 = w.open; w.open = function (u) { try { sessionStorage.setItem(KEY + "u", new URL(String(u), d.baseURI).href); } catch (x) { } return o0.apply(w, arguments); }; d.addEventListener("click", function (ev) { var a = ev.target && ev.target.closest && ev.target.closest("a[href]"); if (a && /^https:/.test(a.href)) try { sessionStorage.setItem(KEY + "u", a.href); } catch (x) { } }, true); } catch (x) { } }); }
        if (S.clicked) {
          var cu = null; try { cu = sessionStorage.getItem(KEY + "u"); } catch (x) { }
          if (cu && /^https:/.test(cu) && S.app) return out({ s: "grab", url: cu, fname: S.fname || "" });
          if (!(S.app) && since() > 3) return fin("done", "Downloaded " + (S.fname || "the file") + " — drop it into the vivo BI tool", { file: "browser", fname: S.fname, total: S.total });
          if (since() > 90) return fin("err", "The download didn't start — tap Download yourself and drop the file into the tool", { diag: diag(S) });
          return out({ s: "run", pct: 85, msg: "Downloading…" });
        }
        var items = [].filter.call(qa("li,div,tr"), function (e) { return vis(e) && fre(R).test(txt(e)) && txt(e).length < 300; });
        items = items.filter(function (e) { return !items.some(function (o) { return o !== e && e.contains(o); }); });
        var best = null, bt = "";
        items.forEach(function (e) { var m = txt(e).match(fre(R)); if (m && m[1] >= S.t14 && m[1] > bt) { bt = m[1]; best = e; } });
        if (!best) { if (since() > 150) return fin("err", "No new export in the Process center", { diag: diag(S) }); if (since() % 10 === 9) { var rf = [].filter.call(qa("button,span,a"), function (e) { return vis(e) && /^(refresh|search)$/i.test(txt(e)); })[0]; if (rf) tap(rf); } return out({ s: "run", pct: 70, msg: "vWork is preparing the file…" }); }
        var dl = [].filter.call(best.querySelectorAll("button,a,span"), function (e) { return vis(e) && /^download$/i.test(txt(e)); })[0];
        if (!dl) return out({ s: "run", pct: 75, msg: "Waiting for vWork to finish the file…" });
        S.fname = (txt(best).match(new RegExp(R.file.source.replace(/^\^/, "") + "[\\s_]*\\d{14}\\.\\w+", "i")) || [""])[0]; S.clicked = 1; S.t0 = S.tick; save(S); tap(dl);
        return out({ s: "run", pct: 80, msg: "Download…" });
      }
      if (S.st === "org" && S.sub) S.st = "dim";   // inside the report window: ALL was chosen in vWork already
      if (S.st === "org") {   // whole organisation, not one distributor
        var o = orgTrigger();
        if (!o || /^all$/i.test(txt(o))) { step("dim"); return out({ s: "run", pct: 22, msg: "Organisation: ALL" }); }
        var allOpt = [].filter.call(qa("li,div,span,a"), function (e) { return vis(e) && /^all$/i.test(txt(e)) && !e.children.length && e.getBoundingClientRect().top > 60; })[0];
        if (allOpt) { tap(allOpt.closest("li,[role=option],[class*=item]") || allOpt); S.orgDone = 1; step("orgwait"); return out({ s: "run", pct: 20, msg: "Choosing ALL…" }); }
        if (!S.orgOpen || since() % 5 === 4) { tap(o); S.orgOpen = 1; save(S); }
        if (since() > 20) { step("dim"); return out({ s: "run", pct: 22, msg: "Couldn't switch to ALL — continuing" }); }
        return out({ s: "run", pct: 18, msg: "Opening the organisation list…" });
      }
      if (S.st === "orgwait") { if (since() > 4 || (find(R.date) && !busy())) step("dim"); return out({ s: "run", pct: 24, msg: "Loading for ALL…" }); }
      if (S.st === "dim") { step("date"); }
      if (S.st === "date") {   // the month: a preset (This month / Last month) or typed dates
        var lab = find(R.date), box = lab ? (lab.closest(".ant-form-item,.el-form-item,[class*=item]") || lab.parentElement) : null;
        var ins = box ? [].filter.call(box.querySelectorAll("input"), vis) : []; if (ins.length < 2) ins = [].filter.call(qa(".ant-picker-range input,.el-range-input"), vis);
        var ff2 = ins.length < 2 && foreignFrame(); if (ff2) { delegate(S, ff2); return out({ s: "run", pct: 27, msg: "Working inside the report window…" }); }
        if (ins.length < 2) { if (since() > 15) return fin("err", "Couldn't find the date boxes", { diag: diag(S) }); return out({ s: "run", pct: 28, msg: "Looking for the date of visit…" }); }
        var fmt = function (d, pad) { var p = d.split("-"); return pad ? p[0] + "/" + p[1] + "/" + p[2] : p[0] + "/" + (+p[1]) + "/" + (+p[2]); }, pad = /\/0\d/.test(ins[0].value);
        var want0 = fmt(S.from, pad), want1 = fmt(S.to, pad), same = function () { return (ins[0].value === want0 || ins[0].value === fmt(S.from, !pad)) && (ins[1].value === want1 || ins[1].value === fmt(S.to, !pad)); };
        if (same()) { var esc0 = D.activeElement; if (esc0 && esc0.blur) esc0.blur(); D.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", keyCode: 27, bubbles: true })); step("query"); return out({ s: "run", pct: 35, msg: "Dates set: " + want0 + " – " + want1 }); }
        S.tries++; save(S);
        if (!S.noCal && S.tries <= 8) {   // calendar: open the picker, tap the first and last day
          if (S.tries % 4 === 1) { tap(ins[0]); try { ins[0].click(); } catch (x) { } return out({ s: "run", pct: 29, msg: "Opening the calendar…" }); }
          var cp = calPick(S.from, S.to); if (cp === "noheader" && S.tries >= 4) S.noCal = 1;
          return out({ s: "run", pct: 30, msg: cp === "picked" ? "Picking " + S.from + " → " + S.to + " on the calendar…" : "Finding the month on the calendar…" });
        }
        if (S.preset && S.tries <= 3) {   // open the picker and tap the preset
          if (S.tries === 1) tap(ins[0]);
          var pr = [].filter.call(qa("li,span,div,a"), function (e) { return vis(e) && !e.children.length && txt(e).toLowerCase() === S.preset.toLowerCase(); })[0];
          if (pr) tap(pr);
          return out({ s: "run", pct: 30, msg: "Choosing “" + S.preset + "”…" });
        }
        if (S.tries > 16) return fin("err", "Couldn't set the dates (" + ins[0].value + " – " + ins[1].value + ")", { diag: diag(S) });
        tap(ins[0]); setInput(ins[0], S.tries % 2 ? want0 : fmt(S.from, !pad)); enter(ins[0]);
        setInput(ins[1], S.tries % 2 ? want1 : fmt(S.to, !pad)); enter(ins[1]);
        return out({ s: "run", pct: 30, msg: "Typing the dates…" });
      }
      if (S.st === "query") {
        var q = [].filter.call(qa("button"), function (b) { return vis(b) && /^query$/i.test(txt(b)); })[0];
        if (!q) { if (since() > 10) return fin("err", "No Query button", { diag: diag(S) }); return out({ s: "run", pct: 38, msg: "Looking for Query…" }); }
        tap(q); step("read"); return out({ s: "run", pct: 45, msg: "Query…" });
      }
      if (S.st === "read") {
        if (since() < 3 || busy()) { if (since() > 60) return fin("err", "vWork didn't answer the query", { diag: diag(S) }); return out({ s: "run", pct: 55, msg: "Waiting for the results…" }); }
        var T = table(R); if (!T || !T.rows.length) { if (since() > 20) return fin("err", "No rows in the report for these dates", { diag: diag(S) }); return out({ s: "run", pct: 60, msg: "Reading the table…" }); }
        var H = T.heads.slice(T.fi); H[0] = R.firstAs; S.heads = H;
        T.rows.forEach(function (r) { var row = r.slice(T.fi); row[0] = row[0].replace(/^[^A-Za-z0-9(]+/, "").trim(); var k = row[0]; if (!S.seen[k]) { S.seen[k] = 1; S.rows.push(row); } });
        var nx = pager(); if (nx && S.pages < 20) { tap(nx); S.pages++; S.t0 = S.tick; save(S); return out({ s: "run", pct: 70, msg: "Page " + (S.pages + 1) + "…" }); }
        if (S.parts && S.parts.length) {   // several months: one report each, same screen, new dates
          S.res = (S.res || []).concat([{ from: S.from, to: S.to, rows: [S.heads].concat(S.rows) }]); S.pi = (S.pi || 0) + 1;
          if (S.pi < S.parts.length) { S.from = S.parts[S.pi][0]; S.to = S.parts[S.pi][1]; S.rows = []; S.seen = {}; S.heads = null; S.pages = 0; S.tries = 0; step("date"); return out({ s: "run", pct: 50, msg: "Month " + S.pi + " of " + S.parts.length + " read — next " + S.from + " → " + S.to }); }
          return fin("done", "Read " + S.res.length + " months of " + R.title, { parts: S.res, from: S.parts[0][0], to: S.parts[S.parts.length - 1][1] });
        }
        return fin("done", "Read " + S.rows.length + " rows of " + R.title);
      }
      return out({ s: "run", pct: 50, msg: "Working…" });
    } catch (e) { return out({ s: "err", msg: String(e && e.message || e) }); }
  };
})();
