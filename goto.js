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
/* ✨ Ask AI for the data that a tool shows (/askdata.js): askData({ name, one, many, heads, rows, qs … }) opens the chat; loaded only when it is used.
   Every tool that writes an Excel file with the shared writer gets it too: after the download a small button asks the AI about the same table. Tools with people's private data stay out. */
(function () {
  var page = (location.pathname.split("/").pop() || "").toLowerCase().replace(/\.html$/, ""), NOT = /^(salary|hire|directory|access|faces|khata|kshop|shop|lifeadmin|homecopilot|learn|roleplay|pmail|mailer|engage|rewards|admin-tools|studio|toollinks|signpdf|formfill|infolinks|dpdp|consent|portalbot-(inventory|personnel)|surveymaker|rate|qr|i|index|admin|login|privacy|terms)$/, LAST = null, ONLY = null, chip = null;
  var who = function () { var A = null; try { A = window.BIApp ? JSON.parse(window.BIApp.getAuth()) : null; } catch (e) { } try { if (!A || !A.token) A = JSON.parse(localStorage.getItem("biw-auth") || "null"); } catch (e) { } return A && A.token && /^(admin|state)$/.test(A.app) ? A : null; };
  window.askData = function (o) { var go = function () { try { window.ASKDATA.open(o); } catch (e) { alert("The chat couldn't be opened: " + (e && e.message || e)); } }; if (window.ASKDATA) return go(); var s = document.createElement("script"); s.src = "/askdata.js?v=1"; s.onload = go; s.onerror = function () { alert("No internet connection"); }; document.head.appendChild(s); };
  // the shared Excel writer calls this with its sheets. true = no file is needed, the sheets go to the chat
  window.askLater = function (sheets) { if (ONLY && Date.now() - ONLY.at < 25000) { var o = ONLY.o; ONLY = null; window.askData(Object.assign({ sheets: sheets, key: page }, o)); return true; } LAST = { s: sheets, at: Date.now() }; setTimeout(function () { if (LAST && LAST.s === sheets) LAST = null; }, 12000); return false; };
  // “✨ Ask AI” beside the Excel button of a report (data-ask="name|one row is|many"): the same table as in the Excel file goes to the chat
  var put = function () { if (!who()) return; [].forEach.call(document.querySelectorAll("[data-ask]"), function (b) { var A = b.getAttribute("data-ask").split("|"), n; b.removeAttribute("data-ask"); n = document.createElement("button"); n.type = "button"; n.className = b.className; n.style.cssText = b.style.cssText; if (/^flex:/.test(b.style.cssText) || b.style.flexGrow) n.style.flex = b.style.flex; n.textContent = "✨ Ask AI"; n.onclick = function (e) { e.preventDefault(); e.stopPropagation(); ONLY = { at: Date.now(), o: { name: A[0], one: A[1] || "", many: A[2] || "" } }; b.click(); }; b.parentNode.insertBefore(n, b.nextSibling); }); }, tm = 0;
  if (!NOT.test(page) && window.MutationObserver) { var go = function () { new MutationObserver(function () { if (!tm) tm = setTimeout(function () { tm = 0; put(); }, 60); }).observe(document.body, { childList: true, subtree: true }); put(); }; if (document.body) go(); else document.addEventListener("DOMContentLoaded", go); }
  window.askNow = function (name) {
    var L = LAST; LAST = null; if (!L || Date.now() - L.at > 9000 || NOT.test(page) || !/\.xlsx?$/i.test(name || "") || /template|sample|formulas/i.test(name) || !who()) return; var n = 0; (L.s || []).forEach(function (x) { n = Math.max(n, (x.rows || []).length); }); if (n < 6) return;
    if (chip) chip.remove(); var c = chip = document.createElement("div"), nm = String(name).replace(/\.xlsx?$/i, "").replace(/_+/g, " ").trim(); c.setAttribute("data-bt-skip", "1"); c.setAttribute("data-noi18n", "1"); c.style.cssText = "position:fixed;left:50%;bottom:calc(84px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:2147482000;display:flex;align-items:center;gap:2px;background:linear-gradient(135deg,#4D5BF9,#7A4DF0);color:#fff;border-radius:99px;box-shadow:0 8px 26px rgba(40,40,120,.35);font:700 14.5px system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;max-width:94vw;white-space:nowrap";
    c.innerHTML = '<button type="button" style="all:unset;cursor:pointer;padding:12px 6px 12px 18px">✨ Ask AI about this Excel</button><button type="button" aria-label="Close" style="all:unset;cursor:pointer;padding:12px 16px 12px 10px;opacity:.85">✕</button>'; document.body.appendChild(c); var end = function () { c.remove(); if (chip === c) chip = null; }, B = c.querySelectorAll("button"); B[0].onclick = function () { end(); window.askData({ name: nm, sheets: L.s, key: page }); }; B[1].onclick = end; setTimeout(end, 20000);
  };
})();
