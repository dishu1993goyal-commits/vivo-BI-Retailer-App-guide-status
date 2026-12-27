/* vivo BI · deep links into a tool's own tab / section: page.html#go=<label>
   (the tools search opens e.g. lateact.html#go=Heatmap). The hash is taken away before the page reads it, then — once the page
   has drawn — the tab / chip / section with that name is opened. Only tabs and section links are pressed, never action buttons. */
(function () {
  var m = /(?:^#|&)go=([^&]+)/.exec(location.hash || ""); if (!m) return;
  var want = ""; try { want = decodeURIComponent(m[1]); } catch (e) { want = m[1]; }
  try { history.replaceState(null, "", location.pathname + location.search); } catch (e) { }
  var norm = function (s) { return String(s || "").replace(/[^\p{L}\p{N}]+/gu, " ").trim().toLowerCase(); }, W0 = norm(want);
  if (!W0) return;
  var BAD = /\b(delete|remove|send|submit|save|approve|reject|pay|publish|export|download|print|share|copy|pdf|png|jpg|excel|powerpoint|logout|log out)\b/i;
  var tabLike = function (e) {
    if (e.closest("[role=tablist], .seg, .tabs, .tab, .nav, .chips, .tg2, .vtabs, .stabs, .tbar, .pills, .subnav, nav")) return true;
    if (e.matches("[role=tab], [data-t], [data-tab], [data-v], [data-go], [data-view], [data-mode], [data-k]")) return true;
    var p = e.parentElement; return !!(p && p.children.length >= 3 && [].filter.call(p.children, function (c) { return c.tagName === e.tagName; }).length >= 3);
  };
  var tries = 0;
  var go = function () {
    tries++;
    var best = null, bs = 0;
    [].forEach.call(document.querySelectorAll("button, a, [role=tab], [data-t], [data-tab], [data-v], [data-go], .chip, li, summary"), function (e) {
      var r = e.getBoundingClientRect(); if (!r.width || !r.height) return;
      var t = norm(e.innerText || e.textContent); if (!t || t.length > 60) return;
      var s = t === W0 ? 3 : t.replace(/\s*\d+$/, "") === W0 ? 2.5 : (t.indexOf(W0) === 0 ? 2 : 0); if (!s) return;
      if (BAD.test(t) || !tabLike(e)) return;
      if (s > bs) { bs = s; best = e; }
    });
    if (best) {
      try { best.click(); } catch (e) { }
      setTimeout(function () { try { (document.getElementById(best.dataset && best.dataset.go) || best).scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) { } }, 250);
      return;
    }
    if (tries < 40) setTimeout(go, 250);
  };
  if (document.readyState === "complete") setTimeout(go, 300); else window.addEventListener("load", function () { setTimeout(go, 300); });
})();
/* 📦 phones of an inventory report (vWork) for other tools: where one of these pages asks for an Excel file, a report can be taken instead (/invlink.js). HO only */
(function () {
  var f = (location.pathname.split("/").pop() || "").toLowerCase().replace(/\.html$/, ""); if (!/^(execdeck|datacreative|bistudio|deckstudio|onepagers|portalbot-ai|twin|mailer|targetsplit|sheetjoin|xlmap|portalbot|hygcheck|agilesql|emiapi|soapapi|transferready|forecast|schemeroi|pdesk|prodperm|retailer-card)$/.test(f)) return;
  var a = null; try { a = window.BIApp ? JSON.parse(window.BIApp.getAuth()) : null; } catch (e) { } try { if (!a || !a.token) a = JSON.parse(localStorage.getItem("biw-auth") || "null"); } catch (e) { } if (!a || a.app !== "admin") return;
  var go = function () { var s = document.createElement("script"); s.src = "/invlink.js?v=1"; document.head.appendChild(s); }; if (document.readyState === "complete") go(); else window.addEventListener("load", go);
})();
