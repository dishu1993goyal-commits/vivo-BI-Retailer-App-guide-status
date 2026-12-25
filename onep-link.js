// 📄 One-pagers of the projects: a section on the dashboard and a button in the tools that belong to a project; loaded by cust.js, which runs on the web portal and in both apps.
// The studio itself is onepagers.html. The pictures in /op are small previews of the standard designs: <project>-<number>.webp, in the order of the list below.
(function () {
  "use strict";
  if (window.ONEPL) return;
  // id: [name, icon, number of designs, [[design, name, width : height], …]]
  var C = {
    sd: ["Student offer", "🎓", 49, [["sd-card", "Student ID card", 0.707], ["sd-board", "Campus notice board", 0.707], ["sd-way", "Check at the counter", 1.415], ["cust", "Poster for the store", 0.707], ["flow", "Process on one slide", 1.778], ["laun", "Launch poster", 0.707]]],
    cd: ["Corporate offer", "💼", 49, [["cd-letr", "Letter to a company", 0.707], ["cd-mail", "Work email and code", 0.8], ["cd-note", "For the company notice board", 0.707], ["cust", "Poster for the store", 0.707], ["flow", "Process on one slide", 1.778], ["laun", "Launch poster", 0.707]]],
    app: ["Retailer App 3.0", "📱", 48, [["ap-phas", "Modules by phase", 1.415], ["ap-home", "Home screen", 0.707], ["ap-rout", "A day with the app", 0.707], ["cust", "Poster for the store", 0.707], ["flow", "Process on one slide", 1.778], ["laun", "Launch poster", 0.707]]],
    hub: ["Affordability Hub", "💳", 47, [["hb-find", "Search and offers", 0.8], ["cust", "Poster for the store", 0.707], ["flow", "Process on one slide", 1.778], ["laun", "Launch poster", 0.707], ["exec", "Executive summary", 0.707], ["squa", "Square post", 1.0]]],
    calc: ["Schemes calculator", "🧮", 45, [["cl-slip", "Calculation sheet", 0.8], ["cust", "Poster for the store", 0.707], ["flow", "Process on one slide", 1.778], ["laun", "Launch poster", 0.707], ["exec", "Executive summary", 0.707], ["squa", "Square post", 1.0]]],
    rtp: ["Retailer portal", "🏬", 47, [["rt-view", "Three views", 1.415], ["cust", "Poster for the store", 0.707], ["flow", "Process on one slide", 1.778], ["laun", "Launch poster", 0.707], ["exec", "Executive summary", 0.707], ["squa", "Square post", 1.0]]],
    rwd: ["Rewards Hub", "🏆", 41, [["rw-path", "Way to the voucher", 0.707], ["cust", "Poster for the store", 0.707], ["flow", "Process on one slide", 1.778], ["laun", "Launch poster", 0.707], ["exec", "Executive summary", 0.707], ["squa", "Square post", 1.0]]],
    mat: ["Material management", "📦", 46, [["mt-way", "Way of the material", 1.778], ["cust", "Poster for the store", 0.707], ["flow", "Process on one slide", 1.778], ["laun", "Launch poster", 0.707], ["exec", "Executive summary", 0.707], ["squa", "Square post", 1.0]]],
    srv: ["Survey tools", "📝", 46, [["sv-card", "Survey card", 1.0], ["cust", "Poster for the store", 0.707], ["flow", "Process on one slide", 1.778], ["laun", "Launch poster", 0.707], ["exec", "Executive summary", 0.707], ["squa", "Square post", 1.0]]],
    vbm: ["VBM Support Desk", "🎧", 45, [["vb-desk", "Support desk in figures", 1.778], ["cust", "Poster for the store", 0.707], ["flow", "Process on one slide", 1.778], ["laun", "Launch poster", 0.707], ["exec", "Executive summary", 0.707], ["squa", "Square post", 1.0]]],
    api: ["Partner API migration", "🔌", 44, [["ai-ramp", "Partners month by month", 1.778], ["flow", "Process on one slide", 1.778], ["laun", "Launch poster", 0.707], ["exec", "Executive summary", 0.707], ["squa", "Square post", 1.0], ["ring", "Circle of steps", 1.0]]],
    vrs: ["VRS billing in vWork", "🧾", 39, [["cust", "Poster for the store", 0.707], ["flow", "Process on one slide", 1.778], ["laun", "Launch poster", 0.707], ["exec", "Executive summary", 0.707], ["squa", "Square post", 1.0], ["ring", "Circle of steps", 1.0]]],
    vw: ["vWork upgrades", "🖥️", 41, [["cust", "Poster for the store", 0.707], ["flow", "Process on one slide", 1.778], ["laun", "Launch poster", 0.707], ["exec", "Executive summary", 0.707], ["squa", "Square post", 1.0], ["ring", "Circle of steps", 1.0]]],
    cro: ["Croma national account", "🏢", 31, [["flow", "Process on one slide", 1.778], ["laun", "Launch poster", 0.707], ["exec", "Executive summary", 0.707], ["squa", "Square post", 1.0], ["ring", "Circle of steps", 1.0], ["wide", "Screen or TV", 1.778]]],
    dpdp: ["Data protection (DPDP Act)", "🛡️", 49, [["dp-desk", "Seven rules at the desk", 0.707], ["dp-date", "Countdown to 13 May 2027", 0.707], ["dp-shop", "For the store counter", 1.415], ["cust", "Poster for the store", 0.707], ["flow", "Process on one slide", 1.778], ["laun", "Launch poster", 0.707]]],
    kpi: ["KPI focus 2027", "🎯", 35, [["cust", "Poster for the store", 0.707], ["flow", "Process on one slide", 1.778], ["laun", "Launch poster", 0.707], ["exec", "Executive summary", 0.707], ["squa", "Square post", 1.0], ["ring", "Circle of steps", 1.0]]],
    bi: ["BI web portal and app", "📊", 36, [["cust", "Poster for the store", 0.707], ["flow", "Process on one slide", 1.778], ["laun", "Launch poster", 0.707], ["exec", "Executive summary", 0.707], ["squa", "Square post", 1.0], ["ring", "Circle of steps", 1.0]]]
  };
  var HO = { api: 1, cro: 1 };   // projects that only HO sees
  // project pages and tabs of the dashboard → projects; tools → projects
  var DASH = { "rm-retailer-app": ["app"], "rm-schemes-calculator": ["calc"], "rm-sd-cd-discount": ["sd", "cd"], "rm-affordability-hub": ["hub"], "rm-material-management": ["mat"], "rm-survey-tools": ["srv"], "rm-retailer-portal": ["rtp"], "kpi-framework": ["kpi"] };
  var FIT = { rhub: ["rwd"], affordability: ["hub", "sd", "cd"], offersim: ["hub", "sd", "cd"], promostudio: ["sd", "cd", "hub", "app"], schemecalc: ["calc"], schemes: ["calc"], material: ["mat"], brandmat: ["mat"], survey: ["srv"], surveymaker: ["srv"], msurvey: ["srv"], retailerportal: ["rtp"], "vrs-invoice": ["vrs"], vbmdash: ["vbm"], vbmmis: ["vbm"], matrix: ["app"], applab: ["app"], producthub: ["app"], apilab: ["api"], apiplatform: ["api"], partnerhub: ["api"], consent: ["dpdp"], dashupdate: ["kpi", "bi"], execdeck: ["*"], bistudio: ["*"] };
  var D = document, W = window, PAGE = W.CUST_PAGE || (location.pathname.split("/").pop() || "index.html").replace(/\.html$/, "") || "index", ISD = PAGE === "index" || PAGE === "dashboard" || !!D.getElementById("dash-root");
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function role() { var a = null; try { a = W.BIApp && W.BIApp.getAuth ? JSON.parse(W.BIApp.getAuth()) : null; } catch (e) { a = null; } if (!a || !a.app) a = W.__BI_AUTH; if (!a || !a.app) { try { a = JSON.parse(localStorage.getItem("biw-auth") || "null"); } catch (e) { } } return a && a.app || ""; }
  function allowed() { return !!role() && !(W.BIACCESS && !W.BIACCESS.ok("tool:onepagers")); }
  function ids(L) { var ho = role() === "admin"; return (L[0] === "*" ? Object.keys(C) : L).filter(function (k) { return C[k] && (ho || !HO[k]); }); }
  // the dashboard inside the Android apps has no opener for tools; the Admin app takes one through its assistant bridge, the State app has none
  var INAPP = ISD && !!W.AndroidDL && !(W.BIApp && W.BIApp.openTool), BRIDGE = INAPP && W.BI_APP !== "state" && role() !== "state" && !!(W.BIAgent && W.BIAgent.run);
  function go(hash) {
    var f = "onepagers.html", t = "Project one-pagers"; hash = "#" + (hash || "list");
    try { if (W.BIApp && W.BIApp.openTool) return W.BIApp.openTool(f, t, hash); } catch (e) { }
    if (INAPP) { try { if (role() !== "state" && W.BIAgent && W.BIAgent.run) return W.BIAgent.run(JSON.stringify({ do: "open_tool", page: f + hash })); } catch (e) { } return hint(); }
    var m = { biOpen: { file: f, title: t, hash: hash } };
    if (W.parent !== W) return W.parent.postMessage(m, location.origin);
    if (ISD) return W.postMessage(m, location.origin);
    location.href = "/" + f + "?v=" + Date.now() + hash;
  }
  function hint() { var n = D.createElement("div"); n.className = "opl-n"; n.textContent = "Open ⊞ All tools, then 📄 Project one-pagers"; D.body.appendChild(n); setTimeout(function () { n.remove(); }, 4200); }
  var CSS = ".opl-r{display:flex;gap:10px;overflow-x:auto;padding:2px 2px 10px;scrollbar-width:thin;-webkit-overflow-scrolling:touch}.opl-r button{flex:0 0 auto;border:1px solid rgba(20,24,51,.14);background:#fff;padding:0;border-radius:10px;overflow:hidden;cursor:pointer;height:150px;box-shadow:0 1px 3px rgba(20,24,51,.10);transition:transform .15s,box-shadow .15s}.opl-r button:hover,.opl-r button:focus-visible{transform:translateY(-2px);box-shadow:0 6px 16px rgba(20,24,51,.18)}.opl-r img{display:block;height:100%;width:100%;object-fit:cover}" +
    ".opl-r.pj button{display:flex;flex-direction:column;justify-content:flex-start;height:auto;width:148px;text-align:left;color:#141833;font:600 13px/1.3 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}.opl-r.pj button>i{display:block;width:100%;flex:0 0 112px;height:112px;background:#EEF0F6;overflow:hidden}.opl-r.pj button>i img{object-fit:cover;object-position:50% 0}.opl-r.pj button>span{display:block;padding:8px 10px 10px}.opl-r.pj button small{display:block;font-weight:400;font-size:12px;color:#5B6078;margin-top:2px}" +
    ".opl-a{display:flex;gap:8px;flex-wrap:wrap;margin-top:4px}.opl-b{border:1px solid #111;background:#111;color:#fff;border-radius:99px;padding:9px 16px;font:600 14px/1.2 inherit;font-family:inherit;cursor:pointer;min-height:40px}.opl-b.g{background:transparent;color:inherit;border-color:rgba(20,24,51,.28)}.opl-g+.opl-g{margin-top:16px}.opl-g>b{display:block;margin:0 0 8px;font-size:15px}" +
    ".opl-n{position:fixed;left:50%;bottom:86px;transform:translateX(-50%);background:#141833;color:#fff;border-radius:12px;padding:11px 16px;font:500 14px/1.35 system-ui,sans-serif;z-index:100000;max-width:86vw;text-align:center}" +
    ".opl-h{display:inline-flex;align-items:center;gap:7px;margin-top:10px;border:1px solid rgba(255,255,255,.42);background:rgba(255,255,255,.16);color:#fff;border-radius:99px;padding:7px 14px;font:600 13.5px/1.2 inherit;font-family:inherit;cursor:pointer;min-height:36px}.opl-h:hover{background:rgba(255,255,255,.26)}" +
    ".opl-o{position:fixed;inset:0;background:rgba(10,12,24,.55);z-index:2147483600;display:flex;align-items:flex-end;justify-content:center;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}.opl-p{background:var(--card,#fff);color:var(--ink,#141833);width:100%;max-width:760px;max-height:88vh;overflow:auto;border-radius:20px 20px 0 0;padding:16px 16px 22px;box-sizing:border-box}.opl-p h3{margin:0 0 2px;font-size:18px}.opl-p .m{color:var(--ink2,#5B6078);font-size:13.5px;margin:0 0 12px}.opl-p .opl-b{background:#415FFF;border-color:#415FFF}.opl-p .opl-b.g{background:transparent;border-color:var(--line,#D5D8E6);color:inherit}.opl-hd{display:flex;gap:10px;align-items:flex-start}.opl-hd>div{flex:1}.opl-x{border:0;background:transparent;color:inherit;font-size:24px;line-height:1;width:40px;height:40px;cursor:pointer;border-radius:50%}" +
    "@media(min-width:900px){.opl-s .opl-r.pj{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));overflow:visible}.opl-s .opl-r.pj button{width:auto}}@media(min-width:760px){.opl-o{align-items:center}.opl-p{border-radius:20px;padding:20px 22px 24px}}@media(max-width:560px){.opl-r button{height:132px}}@media print{.opl-s,.opl-h,.opl-o{display:none!important}}";
  function css() { if (D.getElementById("opl-css")) return; var s = D.createElement("style"); s.id = "opl-css"; s.textContent = CSS; D.head.appendChild(s); }
  function img(k, i, n) { return '<img src="/op/' + k + "-" + (i + 1) + '.webp" alt="' + esc(n) + '" loading="lazy">'; }
  function row(k, h) { return '<div class="opl-r">' + C[k][3].map(function (d, i) { return '<button type="button" data-op="p=' + k + "&k=n:" + d[0] + '" title="' + esc(d[1]) + '" style="aspect-ratio:' + d[2] + '">' + img(k, i, d[1]) + "</button>"; }).join("") + "</div>"; }
  function acts(k) { return '<div class="opl-a"><button type="button" class="opl-b" data-op="p=' + k + '">All ' + C[k][2] + ' designs</button><button type="button" class="opl-b g" data-op="e=' + k + '">📝 Change the facts</button></div>'; }
  function tiles(L) { return '<div class="opl-r pj">' + L.map(function (k) { return '<button type="button" data-op="p=' + k + '"><i>' + img(k, 0, C[k][0]) + "</i><span>" + C[k][1] + " " + esc(C[k][0]) + "<small>" + C[k][2] + " designs</small></span></button>"; }).join("") + "</div>"; }
  function groups(L) { return L.length > 4 ? tiles(L) + '<div class="opl-a"><button type="button" class="opl-b" data-op="list">Open the one-pager studio</button></div>' : L.map(function (k) { return '<div class="opl-g">' + (L.length > 1 ? "<b>" + C[k][1] + " " + esc(C[k][0]) + "</b>" : "") + row(k) + acts(k) + "</div>"; }).join(""); }
  function wire(el, before) { el.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("[data-op]"); if (!b) return; e.preventDefault(); if (before) before(); go(b.getAttribute("data-op")); }); }

  // ---------- section on the dashboard
  function section(L, all) {
    css(); var s = D.createElement("section"); s.className = "opl-s"; s.setAttribute("data-l", L.join()); s.innerHTML = '<div class="kick">One-pagers</div><h2>' + (all ? "A one-pager for every project" : L.length > 1 ? "Posters and one-pagers for both offers" : "Posters and one-pagers") + '</h2><p class="lead">' + (all ? "Posters, guides, slides and posts. Texts, pictures, colours and layout can be changed." : INAPP && !BRIDGE ? "Texts, pictures, colours and layout can be changed. Every design can be saved as PDF, PowerPoint or picture." : "Tap a design to open it. Texts, pictures, colours and layout can be changed, then save it as PDF, PowerPoint or picture.") + '</p><div class="card">' + (INAPP && !BRIDGE ? groups(L).replace(/<div class="opl-a">[\s\S]*?<\/div>/g, "") + '<div style="font-size:14px;margin-top:6px">To open them: ⊞ All tools → 📄 Project one-pagers</div>' : groups(L)) + "</div>"; wire(s); return s;
  }
  function put(box, L, where, all) { L = ids(L); var o = box.querySelector(":scope > .opl-s"); if (!L.length) { if (o) o.remove(); return; } if (o && o.getAttribute("data-l") === L.join()) return; if (o) o.remove(); var s = section(L, all), r = where(box); if (r) r.parentNode === box ? box.insertBefore(s, r.nextSibling) : box.appendChild(s); else box.insertBefore(s, box.firstChild); }
  function place() {
    if (!allowed()) return; var h = location.hash.replace(/^#/, "").split(/[=?&]/)[0];
    [].forEach.call(D.querySelectorAll('[id="d-body"]'), function (b) {
      var o = b.querySelector(":scope > .opl-s");
      if (!b.children.length || !b.offsetParent) return;
      if (h === "roadmap-2027") put(b, ["*"], function (x) { return x.querySelector(":scope > section:not(.opl-s)"); }, 1);
      else if (h === "kpi-framework") put(b, DASH[h], function (x) { return x.lastElementChild; });
      else if (DASH[h]) put(b, DASH[h], function (x) { return x.querySelector(":scope > .rm-back"); });
      else if (o) o.remove();
    });
    var a = D.querySelector("#pane-app > .wrap"), c = D.querySelector("#pane-creative > .wrap"), v = D.getElementById("vb-root");
    if (a && a.offsetParent) put(a, ["app"], function (x) { return x.lastElementChild; });
    if (c && c.offsetParent) put(c, ["*"], function (x) { return x.querySelector(":scope > .pro-clink"); }, 1);
    if (v && v.parentNode && v.parentNode.offsetParent) { var vis = v.offsetHeight > 40, o2 = v.parentNode.querySelector(":scope > .opl-s"); if (vis && !o2) put(v.parentNode, ["vbm"], function () { return v; }); else if (o2) o2.hidden = !vis; }
  }

  // ---------- button in the head of a tool, with a sheet of its designs
  function opener() {
    var L = ids(FIT[PAGE] || []); if (!L.length || !allowed() || D.querySelector(".opl-h")) return; var hero = D.querySelector(".hero"); if (!hero) return;
    css(); var b = D.createElement("button"); b.type = "button"; b.className = "opl-h"; b.innerHTML = "📄 One-pagers"; b.onclick = function () { sheetOf(L); }; var p = hero.querySelector(":scope > p") || hero.lastElementChild; hero.insertBefore(b, p ? p.nextSibling : null);
  }
  function sheetOf(L) {
    css(); var o = D.createElement("div"); o.className = "opl-o"; o.setAttribute("role", "dialog"); o.setAttribute("aria-label", "One-pagers"); o.innerHTML = '<div class="opl-p"><div class="opl-hd"><div><h3>' + (L.length === 1 ? C[L[0]][1] + " " + esc(C[L[0]][0]) : "📄 One-pagers") + '</h3><p class="m">Tap a design to change it, then save it as PDF, PowerPoint or picture. The studio opens and this tool closes, so save your work here first.</p></div><button type="button" class="opl-x" aria-label="Close">×</button></div>' + groups(L) + "</div>";
    var shut = function () { o.remove(); D.removeEventListener("keydown", k); }, k = function (e) { if (e.key === "Escape") shut(); }; D.addEventListener("keydown", k); o.addEventListener("click", function (e) { if (e.target === o || e.target.classList.contains("opl-x")) shut(); }); wire(o, shut); D.body.appendChild(o); o.querySelector(".opl-x").focus();
  }
  W.ONEPL = { go: go, projects: C, section: section, sheet: sheetOf, place: place, fits: function (p) { return !!FIT[p]; } };

  var tm; function soon() { clearTimeout(tm); tm = setTimeout(function () { try { place(); } catch (e) { if (W.console) console.error("one-pagers", e); } }, 120); }
  function start() {
    if (!ISD) return opener();
    soon(); [900, 2500, 6000].forEach(function (ms) { setTimeout(soon, ms); }); W.addEventListener("hashchange", soon); D.addEventListener("click", function () { setTimeout(soon, 60); }, true);
    [].forEach.call(D.querySelectorAll('[id="d-body"]'), function (b) { new MutationObserver(soon).observe(b, { childList: true }); });
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", start); else start();
})();
