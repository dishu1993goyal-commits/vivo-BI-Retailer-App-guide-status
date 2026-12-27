/* vivo BI — on a computer, the "vivo BI helper" browser extension does what the Admin app's own windows do.
   When the helper is installed (it marks <html data-bi-helper="2.x">) and the page is not inside the app, this file provides
   window.BIBot / window.BIPerm / window.BIUnblock with the same calls the app gives (run · pending · ack), so every tool works
   the same way: the portal or Outlook opens in a new tab, you log in yourself, the helper does the rest, results come back here.
   BIHelper.card() returns the one-time install steps for pages to show when the helper is missing. */
(function () {
  "use strict";
  var V = document.documentElement.getAttribute("data-bi-helper") || "";
  var ok = /^([2-9]|\d{2,})\./.test(V);
  var app = !!(window.BIBot || window.BIPerm || window.BIUnblock || window.BIApp || /vivoBI/i.test(navigator.userAgent));
  var LSK = { bot: "bix-bot", perm: "bix-perm", ubl: "bix-ubl" };
  function load(k) { try { return JSON.parse(localStorage.getItem(LSK[k]) || "{}"); } catch (e) { return {}; } }
  function save(k, o) { try { localStorage.setItem(LSK[k], JSON.stringify(o)); } catch (e) { } }
  var MEM = { bot: {}, perm: {} };   // big answers (e.g. 50,000 log rows) stay in memory — the browser's storage holds only ~5 MB
  var FILES = {}, busy = false, bar = null, req = 0;
  function showBar(t, c) {
    if (!t) { if (bar) { bar.remove(); bar = null; } return; }
    if (!bar) { bar = document.createElement("div"); bar.style.cssText = "position:fixed;left:8px;right:8px;bottom:8px;z-index:99990;background:#12163A;color:#fff;border-radius:14px;padding:10px 14px;font:600 13px/1.45 Arial,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.3);display:flex;gap:10px;align-items:center"; document.body.appendChild(bar); }
    bar.style.background = c || "#12163A";
    bar.innerHTML = ""; var s = document.createElement("span"); s.style.flex = "1"; s.textContent = "🧩 " + t; bar.appendChild(s);
    var b = document.createElement("button"); b.textContent = "Stop"; b.style.cssText = "border:0;border-radius:9px;padding:6px 12px;font:700 12px Arial;background:#fff;color:#12163A;cursor:pointer"; b.onclick = function () { window.postMessage({ biX: "stop" }, "*"); setTimeout(function () { if (busy) { busy = false; showBar(""); } }, 4000); }; bar.appendChild(b);
  }
  function start(kind, job, url) {
    if (busy) return "busy";
    busy = true; var my = ++req; startWatch();
    window.postMessage({ biX: "run", kind: kind, job: job, url: url, req: my }, "*");
    showBar(kind === "bot" && job.mode === "mail" ? "Opening Outlook in a new tab — sign in there if asked." : "Opening the portal in a new tab — log in there (you type the captcha); the helper does the rest.");
    return "ok";
  }
  var WT = null;   // the helper (or its tab) went away without an answer: free the page again
  function startWatch() { clearInterval(WT); WT = setInterval(function () { if (!busy) { clearInterval(WT); return; } window.postMessage({ biX: "state" }, "*"); }, 15000); }
  window.addEventListener("message", function (e) {
    if (e.source !== window || !e.data || typeof e.data !== "object") return;
    var d = e.data;
    if (d.biXAck) { if (!d.biXAck.ok) { busy = false; showBar(d.biXAck.why === "busy" ? "Another helper run is still open — finish or stop it first." : "The helper couldn't start (" + (d.biXAck.why || "error") + ").", "#B42318"); setTimeout(function () { showBar(""); }, 5000); } }
    if (d.biXState && busy && d.biXState.ok && !d.biXState.active) { busy = false; clearInterval(WT); showBar("The helper's run ended without an answer — tap the button again.", "#B42318"); setTimeout(function () { showBar(""); }, 6000); }
    if (d.biXStatus) {
      var s = d.biXStatus;
      if (s.file && s.id) { FILES[s.id] = s.file; return; }
      if (s.s === "part") { var say = ""; try { window.__biBotPart && window.__biBotPart(s.id, s.msg); say = (/^\{"say":"((?:[^"\\]|\\.)*)"/.exec(s.msg) || [])[1] || ""; if (say) say = JSON.parse('"' + say + '"'); } catch (x) { } showBar((s.pct ? s.pct + "% · " : "") + (say || "Taking over the rows…")); return; }   // 📦 rows arrive while the robot is still reading
      showBar(s.s === "login" ? "Log in on the portal tab (you type the captcha)…" : s.s === "you" ? "👉 " + (s.msg || "Your turn on the portal tab") : (s.pct ? s.pct + "% · " : "") + (s.msg || "Working on the portal tab…"));
    }
    if (d.biXResult) {
      var r = d.biXResult; busy = false; showBar("");
      clearInterval(WT);
      if (r.err) { showBar("⚠ " + r.err, "#B42318"); setTimeout(function () { showBar(""); }, 12000); }
      if (r.kind === "ubl") { var U = load("ubl"); if (r.state === "done") { U[r.id] = r; save("ubl", U); } try { window.__biUnblock && window.__biUnblock(r); } catch (x) { } return; }
      if (r.kind === "once") return;
      var k = r.kind === "perm" ? "perm" : "bot", P = load(k), E = { id: r.id, state: r.state, status: r.status || "", at: r.at || Date.now() }; MEM[k][r.id] = E; P[r.id] = E.status.length > 1500000 ? { id: r.id, state: r.state, status: JSON.stringify({ s: "err", msg: "The page was reloaded before the big result was shown — fetch again" }), at: E.at } : E; save(k, P);
      setTimeout(function () { try { (k === "perm" ? window.__biPermDone : window.__biBotDone) && (k === "perm" ? window.__biPermDone() : window.__biBotDone()); } catch (x) { } }, 300);
    }
  });
  function bridge(kind) {
    return {
      version: function () { return "1"; }, helper: true,
      run: function (a, b, c, d) {
        if (kind === "ubl") return start("ubl", { id: a, b64: b, name: c || "IMEI_unblock.xlsx" }, d || "");
        var j; try { j = JSON.parse(a); } catch (e) { return "bad"; }
        return start(kind, j, b || "");
      },
      pending: function () { var o = load(kind), M = MEM[kind] || {}, L = []; for (var k in o) L.push(M[k] || o[k]); for (var k2 in M) if (!o[k2]) L.push(M[k2]); return JSON.stringify(L); },
      ack: function (id) { var o = load(kind); delete o[id]; save(kind, o); if (MEM[kind]) delete MEM[kind][id]; },
      file: function (id, part) {   // downloaded report (vWork export) as base64, 1 MB of the file per part
        var b = FILES[id]; if (!b) return ""; var n = 1398104, s = part * n; return s < b.length ? b.slice(s, s + n) : "";
      },
      fileDone: function (id) { delete FILES[id]; }
    };
  }
  if (ok && !app) { window.BIBot = bridge("bot"); window.BIPerm = bridge("perm"); window.BIUnblock = bridge("ubl"); }
  window.BIHelper = {
    on: ok && !app, version: V, ver: ok && !app ? V : "", old: !!V && !ok,
    older: function (v) { var a = V.split("."), b = String(v).split("."), i; for (i = 0; i < 3; i++) if ((+a[i] || 0) !== (+b[i] || 0)) return (+a[i] || 0) < (+b[i] || 0); return false; },
    once: function (url, id) { return ok ? start("once", { id: id || ("pc" + Date.now().toString(36)), mode: "once" }, url) : "missing"; },
    card: function (what) {
      return '<div class="help w" style="line-height:1.6"><b>🧩 On a computer: install the vivo BI helper once (Chrome or Edge)</b><br>' +
        (V && !ok ? "You have an older helper (" + V + ") — replace it with the new one below.<br>" : "") +
        "After that " + (what || "this works") + " exactly like the Admin app: the site opens in a new tab, you log in yourself (captcha), and the helper does the rest. No bookmarks, no codes.<ol style=\"margin:6px 0 0 18px;padding:0\">" +
        '<li><a class="btn pri sm" href="/vivo-bi-helper.zip" download>⬇ Download the helper</a> and unzip it (right-click → Extract all).</li>' +
        "<li>Open <b>chrome://extensions</b> (Edge: <b>edge://extensions</b>) and switch on <b>Developer mode</b>.</li>" +
        "<li>Click <b>Load unpacked</b> and choose the unzipped folder" + (V ? " (or remove the old vivo BI helper first)" : "") + ".</li><li>Come back here and reload this page.</li></ol></div>";
    }
  };
})();
