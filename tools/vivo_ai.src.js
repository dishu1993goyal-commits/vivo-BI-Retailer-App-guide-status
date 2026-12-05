/* ✨ vWork AI — the floating AI panel on vWork pages (vivo BI).
   It only READS what the person can already see on the page (tables, filters, totals, page title) and sends that with
   their question to the BI server's AI. It never types passwords, never clicks vWork buttons, never saves or changes vWork.
   Runs in two places:
   • BI Admin app: evaluated about every 1.5 s as window.__biAiRun(job), job = { id, mode: "ai", tok, api, fill? } — returns JSON status.
   • Chrome / Edge with the vivo BI helper: a content script; the panel token comes from chrome.storage (set in BI → ✨ vWork AI → Connect).
   In report windows from other vivo sites (iframes) it only answers the top page's "send me your tables" message. */
(function () {
  var W = window, D = document;
  if (W.__biAiLoaded) return; W.__biAiLoaded = 1;
  var TOP = W.top === W, EXT = typeof chrome !== "undefined" && chrome.storage && chrome.storage.local && !W.__biAiApp;
  var DEF_API = "https://vivo-business-innovation-dashboard-22.netlify.app/api/auth";

  // ---------------------------------------------------------------- reading the page
  function vis(e) { if (!e || !e.getBoundingClientRect) return false; var r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false; var cs = (e.ownerDocument.defaultView || W).getComputedStyle(e); return cs.visibility !== "hidden" && cs.display !== "none" && +cs.opacity !== 0; }
  function tx(e) { return String(e ? (e.innerText != null ? e.innerText : e.textContent) : "").replace(/\s+/g, " ").trim(); }
  function cells(tr, sel) { return [].map.call(tr.querySelectorAll(sel || "th,td"), function (c) { var x = c.querySelector(".cell,.vxe-cell,.ant-table-cell-content"); return tx(x || c).slice(0, 120); }); }
  function useful(rows) { return rows.filter(function (r) { return r.some(function (c) { return c !== ""; }); }); }
  function readTables(doc) {
    var out = [], seen = [];
    function mark(e) { seen.push(e); }
    function inSeen(e) { for (var i = 0; i < seen.length; i++) if (seen[i] === e || seen[i].contains(e)) return true; return false; }
    function nameOf(box) { var p = box, n = ""; for (var i = 0; i < 6 && p && !n; i++) { p = p.parentElement; if (!p) break; var h = p.querySelector(".el-card__header,.ant-card-head-title,.title,h1,h2,h3,h4,[class*=title]"); if (h && !box.contains(h) && tx(h).length < 80) n = tx(h); } return n; }
    // Element UI: header and body are separate tables; fixed columns are copies
    [].forEach.call(doc.querySelectorAll(".el-table"), function (t) {
      if (!vis(t) || inSeen(t)) return; mark(t);
      var hd = t.querySelector(".el-table__header-wrapper tr:last-child") || t.querySelector(".el-table__header tr"), head = hd ? cells(hd, "th") : [];
      var rows = [].map.call(t.querySelectorAll(".el-table__body-wrapper tbody > tr"), function (tr) { return cells(tr, "td"); });
      var ft = t.querySelector(".el-table__footer-wrapper tr"); if (ft) rows.push(cells(ft, "td"));
      var hid = head.map(function (h, i) { return h === "" && rows.every(function (r) { return !r[i]; }); });
      head = head.filter(function (x, i) { return !hid[i]; }); rows = rows.map(function (r) { return r.filter(function (x, i) { return !hid[i]; }); });
      if (useful(rows).length || head.length) out.push({ name: nameOf(t), head: head, rows: useful(rows) });
    });
    // vxe-table
    [].forEach.call(doc.querySelectorAll(".vxe-table"), function (t) {
      if (!vis(t) || inSeen(t)) return; mark(t);
      var hd = t.querySelector(".vxe-table--header-wrapper tr:last-child, .vxe-table--header tr:last-child"), head = hd ? cells(hd, "th") : [];
      var rows = [].map.call(t.querySelectorAll(".vxe-table--body-wrapper tbody > tr, .vxe-table--body tbody > tr"), function (tr) { return cells(tr, "td"); });
      if (useful(rows).length) out.push({ name: nameOf(t), head: head, rows: useful(rows) });
    });
    // Ant Design
    [].forEach.call(doc.querySelectorAll(".ant-table"), function (t) {
      if (!vis(t) || inSeen(t)) return; mark(t);
      var hd = t.querySelector("thead tr:last-child"), head = hd ? cells(hd, "th") : [];
      var rows = [].map.call(t.querySelectorAll("tbody > tr:not(.ant-table-measure-row):not(.ant-table-placeholder)"), function (tr) { return cells(tr, "td"); });
      if (useful(rows).length) out.push({ name: nameOf(t), head: head, rows: useful(rows) });
    });
    // any other plain table
    [].forEach.call(doc.querySelectorAll("table"), function (t) {
      if (!vis(t) || inSeen(t) || t.closest("#__biai_host")) return; mark(t);
      var trs = [].slice.call(t.rows || []); if (trs.length < 2) return;
      var th = t.tHead && t.tHead.rows.length ? t.tHead.rows[t.tHead.rows.length - 1] : (trs[0].querySelector("th") ? trs[0] : null);
      var head = th ? cells(th) : [], body = trs.filter(function (r) { return r !== th && !(t.tHead && t.tHead.contains(r)); }).map(function (r) { return cells(r); });
      if (useful(body).length) out.push({ name: nameOf(t), head: head, rows: useful(body) });
    });
    return out.slice(0, 10).map(function (t) { t.rows = t.rows.slice(0, 500).map(function (r) { return r.slice(0, 50); }); t.head = t.head.slice(0, 50); return t; });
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
  function readPager(doc) { var p = [].filter.call(doc.querySelectorAll(".el-pagination, .ant-pagination, .vxe-pager"), vis)[0]; if (!p) return ""; var tt = p.querySelector(".el-pagination__total, .ant-pagination-total-text, .vxe-pager--total"); var cur = p.querySelector(".is-active, .number.active, .ant-pagination-item-active, .vxe-pager--num-btn.is--active"); return (tt ? tx(tt) : "") + (cur ? " · page " + tx(cur) : "") + (p.querySelector(".el-pagination__sizes input") ? " · " + p.querySelector(".el-pagination__sizes input").value : ""); }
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
  function snapDoc(doc, depth) {
    var m = readMeta(doc), r = { title: doc.title || "", url: String(doc.location && doc.location.href || "").slice(0, 400), crumbs: m.crumbs, tab: m.tab, filters: readFilters(doc), total: readPager(doc), text: bodyText(doc), tables: readTables(doc) };
    if (depth < 3) [].forEach.call(doc.querySelectorAll("iframe,frame"), function (f) {   // same-site report windows: read straight away
      try { var d2 = f.contentDocument; if (d2 && d2.body && vis(f)) { var s2 = snapDoc(d2, depth + 1); merge(r, s2); } } catch (e) { }
    });
    return r;
  }
  function merge(r, s2) {
    r.tables = r.tables.concat(s2.tables.map(function (t) { t.name = t.name || s2.title; return t; })).slice(0, 10);
    if (s2.filters) r.filters = (r.filters ? r.filters + " · " : "") + s2.filters;
    if (s2.total) r.total = (r.total ? r.total + " · " : "") + s2.total;
    if (s2.crumbs && !r.crumbs) r.crumbs = s2.crumbs;
    if (s2.text) r.text = (r.text + "\n" + s2.text).slice(0, 8000);
  }
  // report windows from other vivo sites: ask them (the helper runs there too) and wait a moment for the answers
  function snapAll() {
    return new Promise(function (res) {
      var r = snapDoc(D, 0), rid = "s" + Date.now(), want = 0, got = 0;
      var frames = [].filter.call(D.querySelectorAll("iframe,frame"), function (f) { try { return !f.contentDocument && vis(f); } catch (e) { return vis(f); } });
      function done() { W.removeEventListener("message", on); var tt = r.title; r.title = (r.crumbs ? r.crumbs.split(/\s*[›>\/]\s*/).pop() : "") || tt; r.pageTitle = tt; res(r); }
      function on(e) { var d = e.data; if (!d || d.biaiSnapR !== rid || !d.snap) return; got++; merge(r, d.snap); if (got >= want) done(); }
      W.addEventListener("message", on);
      frames.forEach(function (f) { try { f.contentWindow.postMessage({ biaiSnap: rid }, "*"); want++; } catch (e) { } });
      if (!want) return done();
      setTimeout(done, 1500);
    });
  }
  if (!TOP) {   // inside a report window: hand over what is visible here, nothing else
    W.addEventListener("message", function (e) {
      var d = e.data; if (!d || !d.biaiSnap) return;
      try { var s2 = snapDoc(D, 1); e.source.postMessage({ biaiSnapR: d.biaiSnap, snap: s2 }, "*"); } catch (x) { }
    });
    W.__biAiRun = function () { return JSON.stringify({ s: "wait" }); };
    return;
  }

  // ---------------------------------------------------------------- talking to the BI server
  var CFG = { tok: "", api: DEF_API, name: "", prompts: [] }, HIST = [], BUSY = false, LAST = null;
  function call(body) {
    body = Object.assign({ app: "admin", tok: CFG.tok }, body);
    if (EXT) return new Promise(function (res) { try { chrome.runtime.sendMessage({ t: "aicall", api: CFG.api, body: body }, function (r) { res(r || { ok: false, error: (chrome.runtime.lastError && chrome.runtime.lastError.message) || "The helper didn't answer — reload this page." }); }); } catch (e) { res({ ok: false, error: "The helper was updated — reload this page." }); } });
    return fetch(CFG.api, { method: "POST", headers: { "content-type": "application/json", "x-bi-app": "1" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return { ok: false, error: "Server error " + r.status }; }); })
      .catch(function () { return { ok: false, error: "No connection to the BI server." }; });
  }
  function ping() { if (!CFG.tok) return; call({ action: "vai-p-ping" }).then(function (r) { if (r.ok) { CFG.name = r.name || ""; CFG.prompts = r.prompts || []; chips(); hello(); } else if (r.needTok) { CFG.tok = ""; hello(r.error); } }); }

  // ---------------------------------------------------------------- the panel (shadow DOM, so vWork's styles don't touch it)
  var host, R, open = false;
  var CSS = ":host{all:initial}*{box-sizing:border-box;font-family:Inter,Segoe UI,Roboto,Arial,sans-serif}" +
    ".fab{position:fixed;right:18px;bottom:22px;width:54px;height:54px;border-radius:50%;border:0;cursor:pointer;z-index:2147483646;color:#fff;font-size:24px;background:linear-gradient(135deg,#5B5BF7,#A84BF5);box-shadow:0 6px 22px rgba(80,60,200,.45);display:flex;align-items:center;justify-content:center}" +
    ".fab:active{transform:scale(.94)}.fab small{position:absolute;bottom:-16px;font-size:10px;font-weight:800;color:#4b3fd1;background:#fff;border-radius:99px;padding:1px 6px;box-shadow:0 1px 4px rgba(0,0,0,.15)}" +
    ".pan{position:fixed;right:14px;bottom:86px;width:min(430px,calc(100vw - 20px));height:min(640px,calc(100vh - 110px));background:#fff;border-radius:18px;box-shadow:0 12px 48px rgba(20,24,60,.28);z-index:2147483647;display:none;flex-direction:column;overflow:hidden;color:#151833;font-size:14px}" +
    ".pan.on{display:flex}.hd{background:linear-gradient(135deg,#3C3CD6,#8E3BE8);color:#fff;padding:12px 14px;display:flex;gap:10px;align-items:center}.hd b{font-size:15.5px}.hd .pg{font-size:11.5px;opacity:.85;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.hd .tt{flex:1;min-width:0}" +
    ".x{border:0;background:rgba(255,255,255,.18);color:#fff;border-radius:10px;width:30px;height:30px;cursor:pointer;font-size:15px}" +
    ".ch{display:flex;gap:6px;flex-wrap:wrap;padding:10px 12px 4px}.ch button{border:1px solid #E2E4F2;background:#F6F6FE;color:#2b2f6a;border-radius:99px;padding:6px 11px;font-size:12.5px;font-weight:700;cursor:pointer}.ch button.my{background:#FFF7E6;border-color:#F4DDAA;color:#7a5200}" +
    ".ms{flex:1;overflow:auto;padding:8px 12px 12px;display:flex;flex-direction:column;gap:10px;background:#FAFAFE}" +
    ".m{border-radius:14px;padding:10px 12px;line-height:1.45;font-size:13.5px;max-width:100%;word-wrap:break-word}.m.u{background:#EDEBFF;align-self:flex-end;max-width:85%}.m.a{background:#fff;border:1px solid #ECEDF5}.m.n{background:#FFF8E6;font-size:12.5px;color:#6b5200}.m.e{background:#FDECEC;color:#8c1d18;font-size:12.5px}" +
    ".m ul{margin:4px 0 4px 18px;padding:0}.m p{margin:4px 0}.m .ac{display:flex;gap:6px;margin-top:8px;flex-wrap:wrap}.m .ac button{border:0;background:#F1F2F9;border-radius:8px;padding:5px 9px;font-size:12px;cursor:pointer;font-weight:700;color:#333}" +
    ".rd{font-size:11.5px;color:#6a6f8f;padding:0 12px 6px}.in{display:flex;gap:8px;padding:10px 12px;border-top:1px solid #EEF0F6;background:#fff}" +
    ".in textarea{flex:1;resize:none;border:1px solid #DADCEB;border-radius:12px;padding:9px 11px;font-size:13.5px;height:44px;max-height:120px;outline:none}.in textarea:focus{border-color:#7a6cf5}" +
    ".in button{border:0;border-radius:12px;background:#4B3FD1;color:#fff;font-weight:800;padding:0 14px;cursor:pointer;font-size:14px}.in button:disabled{opacity:.5}" +
    ".dots{display:inline-block;width:40px}.dots i{display:inline-block;width:6px;height:6px;border-radius:50%;background:#8a80f0;margin-right:4px;animation:b 1s infinite}.dots i:nth-child(2){animation-delay:.15s}.dots i:nth-child(3){animation-delay:.3s}@keyframes b{0%,100%{opacity:.25}50%{opacity:1}}";
  function esc(x) { return String(x == null ? "" : x).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function md(t) {
    var L = esc(t).split("\n"), h = "", inL = false;
    L.forEach(function (l) {
      var b = l.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/^#{1,4}\s*(.+)$/, "<b>$1</b>");
      var m = b.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)$/);
      if (m) { if (!inL) { h += "<ul>"; inL = true; } h += "<li>" + m[1] + "</li>"; return; }
      if (inL) { h += "</ul>"; inL = false; }
      h += b.trim() ? "<p>" + b + "</p>" : "";
    });
    return h + (inL ? "</ul>" : "");
  }
  function q(s) { return R.querySelector(s); }
  var BASE = [["sum", "📝 Summarise"], ["ins", "💡 Insights & actions"], ["top", "🏆 Top / bottom"], ["wa", "💬 WhatsApp / vChat message"], ["exp", "❓ Explain this screen"], ["mail", "✉️ Email draft"]];
  function build() {
    if (host && D.body && D.body.contains(host)) return;
    host = D.createElement("div"); host.id = "__biai_host";
    (D.body || D.documentElement).appendChild(host);
    R = host.attachShadow ? host.attachShadow({ mode: "open" }) : host;
    R.innerHTML = "<style>" + CSS + "</style>" +
      '<button class="fab" title="vWork AI">✨<small>AI</small></button>' +
      '<div class="pan"><div class="hd"><div class="tt"><b>✨ vWork AI</b><div class="pg"></div></div><button class="x" data-k="new" title="New chat">↺</button><button class="x" data-k="close" title="Close">✕</button></div>' +
      '<div class="ch"></div><div class="rd"></div><div class="ms"></div>' +
      '<div class="in"><textarea placeholder="Ask about this page… e.g. Which state is lowest?"></textarea><button>Ask</button></div></div>';
    q(".fab").onclick = function () { toggle(); };
    q('[data-k="close"]').onclick = function () { toggle(false); };
    q('[data-k="new"]').onclick = function () { HIST = []; q(".ms").innerHTML = ""; hello(); };
    q(".in button").onclick = function () { var v = q("textarea").value.trim(); if (v) { q("textarea").value = ""; go("ask", v); } };
    q("textarea").onkeydown = function (e) { e.stopPropagation(); if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); q(".in button").click(); } };
    q("textarea").onkeyup = q("textarea").onkeypress = function (e) { e.stopPropagation(); };
    chips(); hello();
  }
  function chips() {
    if (!R) return;
    var c = q(".ch"); c.innerHTML = "";
    BASE.forEach(function (b) { var x = D.createElement("button"); x.textContent = b[1]; x.onclick = function () { go(b[0], "", b[1]); }; c.appendChild(x); });
    (CFG.prompts || []).forEach(function (p) { var x = D.createElement("button"); x.className = "my"; x.textContent = "⭐ " + p.n; x.onclick = function () { go("ask", p.q, "⭐ " + p.n); }; c.appendChild(x); });
  }
  function hello(err) {
    if (!R) return;
    var ms = q(".ms"); if (ms.children.length && !err) return;
    if (err || !CFG.tok) msg("n", err || "To start, connect this panel to your BI login: open the BI app (or the BI website) → ✨ vWork AI → <b>Connect</b>. On the BI app this happens by itself.", true);
    else msg("n", "Hi" + (CFG.name ? " " + esc(CFG.name.split(" ")[0]) : "") + " 👋 Open any vWork report, press <b>Query</b>, then tap a button above or ask a question. I read only what is on this screen — nothing in vWork is changed.", true);
  }
  function msg(k, html, raw) { var d = D.createElement("div"); d.className = "m " + k; d.innerHTML = raw ? html : esc(html); q(".ms").appendChild(d); q(".ms").scrollTop = 1e9; return d; }
  function toggle(v) { build(); open = v == null ? !open : v; q(".pan").classList.toggle("on", open); if (open) { readInfo(); setTimeout(function () { try { q("textarea").focus(); } catch (e) { } }, 50); } }
  function readInfo() {
    snapAll().then(function (p) {
      LAST = p;
      var n = p.tables.reduce(function (a, t) { return a + t.rows.length; }, 0);
      q(".pg").textContent = (p.crumbs || p.title || "vWork").slice(0, 90);
      q(".rd").textContent = n ? "📊 Reading " + p.tables.length + " table" + (p.tables.length > 1 ? "s" : "") + " · " + n + " rows" + (p.total ? " · " + p.total : "") + (/page \d/.test(p.total || "") ? " — only this page; set a bigger page size for all rows" : "") : "📄 No table on screen — I'll read the page text.";
    });
  }
  function go(mode, text, label) {
    if (BUSY) return;
    build(); if (!open) toggle(true);
    if (!CFG.tok) { hello(); return; }
    BUSY = true; q(".in button").disabled = true;
    msg("u", label || text);
    var wait = msg("a", '<span class="dots"><i></i><i></i><i></i></span> Reading the page…', true);
    snapAll().then(function (p) {
      LAST = p; readInfo();
      return call({ action: "vai-p-ask", mode: mode, q: text, page: p, history: HIST.slice(-6) });
    }).then(function (r) {
      BUSY = false; q(".in button").disabled = false; wait.remove();
      if (!r.ok) { msg("e", r.error || "Something went wrong."); if (r.needTok) CFG.tok = ""; return; }
      HIST.push({ q: label || text, a: r.answer });
      var d = msg("a", md(r.answer) + '<div class="ac"><button data-c>📋 Copy</button>' + (EXT ? '<button data-w>💬 WhatsApp</button>' : "") + "</div>", true);
      d.querySelector("[data-c]").onclick = function () { copy(r.answer, this); };
      if (d.querySelector("[data-w]")) d.querySelector("[data-w]").onclick = function () { W.open("https://wa.me/?text=" + encodeURIComponent(plain(r.answer)), "_blank"); };
    });
  }
  function plain(t) { return String(t).replace(/\*\*(.+?)\*\*/g, "*$1*").replace(/^#{1,4}\s*/gm, ""); }
  function copy(t, b) {
    var v = plain(t), ok = function () { b.textContent = "✅ Copied — paste in vChat / WhatsApp"; };
    try { if (navigator.clipboard && W.isSecureContext) return navigator.clipboard.writeText(v).then(ok, fb); } catch (e) { }
    fb();
    function fb() { var a = D.createElement("textarea"); a.value = v; a.style.position = "fixed"; a.style.opacity = "0"; (D.body || D.documentElement).appendChild(a); a.select(); try { D.execCommand("copy"); ok(); } catch (e) { } a.remove(); }
  }
  // the vWork app keeps the same page and swaps its content; put the button back if the page drops it
  setInterval(function () { if (host && D.body && !D.body.contains(host)) { host = null; build(); if (open) q(".pan").classList.add("on"); } }, 2000);

  // ---------------------------------------------------------------- start
  function shell() { return !!D.querySelector(".el-menu, .ant-menu, .el-table, .vxe-table, .ant-table, table, [class*=sidebar], [class*=navbar]"); }   // inside vWork (not its login page)
  function onLogin() { return !shell() && [].some.call(D.querySelectorAll("input[type=password]"), vis); }
  if (EXT) {
    if (!/(^|\.)vivo\.(xyz|com|in|com\.cn)$/i.test(location.hostname)) return;
    var startExt = function () { chrome.storage.local.get(["biaiTok", "biaiApi", "biaiOff"], function (v) { if (v.biaiOff) return; CFG.tok = v.biaiTok || ""; CFG.api = v.biaiApi || DEF_API; if (!onLogin()) build(); ping(); }); };
    if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", startExt); else startExt();
    setInterval(function () { if (!host && !onLogin() && D.body) build(); }, 3000);
    try { chrome.storage.onChanged.addListener(function (c) { if (c.biaiTok) { CFG.tok = c.biaiTok.newValue || ""; HIST = []; if (R) { q(".ms").innerHTML = ""; } ping(); } }); } catch (e) { }
    return;
  }
  // BI Admin app: called every 1.5 s with the job; fills the saved vWork login (if the person asked the app to remember it)
  var started = false;
  W.__biAiRun = function (job) {
    try {
      if (job && job.tok && job.tok !== CFG.tok) { CFG.tok = job.tok; CFG.api = job.api || DEF_API; ping(); }
      var pw = shell() ? null : [].filter.call(D.querySelectorAll("input[type=password]"), vis)[0];
      if (pw) {
        var ins = [].filter.call(D.querySelectorAll("input"), function (i) { return vis(i) && /^(text|email|tel|number|)$/i.test(i.type || "") && !i.readOnly; });
        var cap = ins.filter(function (i) { return /captcha|verif|code|验证码/i.test((i.placeholder || "") + (i.name || "") + (i.id || "")); })[0] || null;
        var us = ins.filter(function (i) { return i !== cap; })[0] || null, f = job && job.fill;
        var set = function (el, v) { var p = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value"); p.set.call(el, v); el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); };
        if (f && f.p && !pw.value) { if (us && f.u && !us.value) set(us, f.u); set(pw, f.p); }
        return JSON.stringify({ s: "login", u: us ? us.value : "", p: pw.value, cap: !!cap });
      }
      if (!started) { started = true; build(); }
      else build();
      return JSON.stringify({ s: "you", msg: "✨ vWork AI is on. Open any report, press Query, then tap the ✨ AI button (bottom right). It only reads the screen." });
    } catch (e) { return JSON.stringify({ s: "wait" }); }
  };
})();
