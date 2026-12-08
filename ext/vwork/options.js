// 🌐 helper settings: apps & websites for the ✨ AI panel (list kept in BI, Chrome permission asked here)
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var TYPES = ["Reports / BI", "CRM / DMS", "Sales portal", "Partner / bank portal", "Email / office", "HR / admin", "E-commerce / marketplace", "Government / tax", "Other"];
  var SITES = [], CONNECTED = false;
  function msg(t) { var m = $("msg"); m.textContent = t; m.style.display = "block"; clearTimeout(msg.t); msg.t = setTimeout(function () { m.style.display = "none"; }, 2600); }
  function send(m) { return new Promise(function (res) { chrome.runtime.sendMessage(m, function (r) { void chrome.runtime.lastError; res(r || { ok: false, error: "The helper didn't answer." }); }); }); }
  function origins(x) { return [(/^http:\/\//i.test(x.url || "") ? "http" : "https") + "://" + x.host + "/*"]; }
  function has(x) { return new Promise(function (res) { chrome.permissions.contains({ origins: origins(x) }, function (ok) { res(!!ok); }); }); }
  function hostOf(u) { var x = String(u || "").trim().toLowerCase().replace(/^[a-z]+:\/\//, "").split(/[\/?#]/)[0].replace(/:\d+$/, ""); return /^(\*\.)?[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(x) || x === "localhost" ? x : ""; }
  function conn() {
    chrome.storage.local.get(["biaiTok"], function (v) {
      CONNECTED = !!v.biaiTok;
      $("conn").innerHTML = CONNECTED ? '<b>✅ Connected to your BI login</b><div class="help" style="margin-top:6px">This list is the same as in BI → ✨ vWork AI → 🌐 Apps &amp; websites (web and app).</div>' :
        '<b>🔗 Not connected yet</b><div class="help warn">Open the BI website → ✨ vWork AI → <b>Use in vWork</b> → <b>Connect</b>. Then come back here — your apps &amp; websites load by themselves.</div>';
      $("add").disabled = !CONNECTED;
    });
  }
  function draw() {
    $("cnt").textContent = SITES.length ? "(" + SITES.length + ")" : "";
    if (!SITES.length) { $("list").innerHTML = '<div class="help">None yet. Add one below — or open the site and click the helper icon in the toolbar.</div>'; $("allow").style.display = "none"; return; }
    Promise.all(SITES.map(has)).then(function (ok) {
      var need = 0;
      $("list").innerHTML = SITES.map(function (x, i) { if (x.on && !ok[i]) need++; return '<div class="st"><label class="sw" title="On / off"><input type="checkbox" data-on="' + esc(x.id) + '"' + (x.on ? " checked" : "") + '><span></span></label><div class="n"><b>' + esc(x.name) + '</b><small>' + esc(x.host) + " · " + esc(x.type) + (x.notes ? " · " + esc(x.notes) : "") + "</small></div>" + (!x.on ? '<span class="pill off">Off</span>' : ok[i] ? '<span class="pill ok">✓ Panel on</span>' : '<span class="pill need">Needs Allow</span>') + '<button data-open="' + esc(x.url) + '">↗</button><button data-del="' + esc(x.id) + '">🗑</button></div>'; }).join("");
      $("allow").style.display = need ? "block" : "none"; $("allow").textContent = "🔓 Allow " + need + " site" + (need > 1 ? "s" : "") + " in Chrome";
      [].forEach.call(document.querySelectorAll("[data-on]"), function (c) { c.onchange = function () { send({ t: "sitesOp", op: "on", id: c.dataset.on, on: c.checked }).then(done); }; });
      [].forEach.call(document.querySelectorAll("[data-del]"), function (b) { b.onclick = function () { if (!confirm("Remove this site? The ✨ panel stops appearing there.")) return; var x = SITES.filter(function (y) { return y.id === b.dataset.del; })[0]; send({ t: "sitesOp", op: "del", id: b.dataset.del }).then(function (r) { done(r); if (x) chrome.permissions.remove({ origins: origins(x) }, function () { void chrome.runtime.lastError; }); }); }; });
      [].forEach.call(document.querySelectorAll("[data-open]"), function (b) { b.onclick = function () { chrome.tabs.create({ url: b.dataset.open }); }; });
    });
  }
  function web(L) { return (L || []).filter(function (x) { return x.kind !== "app" && x.host; }); }
  function done(r) { if (!r.ok) return msg(r.error || "Couldn't save"); SITES = web(r.sites) || SITES; draw(); }
  function load() { chrome.storage.local.get(["biaiSites"], function (v) { SITES = web(v.biaiSites); draw(); }); send({ t: "sitesSync" }).then(function () { chrome.storage.local.get(["biaiSites"], function (v) { SITES = web(v.biaiSites); draw(); }); }); }
  $("allow").onclick = function () {   // one Chrome prompt for every site that still needs it (must start from this click)
    var o = []; SITES.forEach(function (x) { if (x.on) o = o.concat(origins(x)); });
    chrome.permissions.request({ origins: o }, function (ok) { void chrome.runtime.lastError; send({ t: "sitesApply" }).then(function () { msg(ok ? "✅ Allowed — reload those sites to see ✨" : "Not allowed"); draw(); }); });
  };
  $("add").onclick = function () {
    var host = hostOf($("url").value), name = $("nm").value.trim();
    if (!name) return msg("Enter a name");
    if (!host) return msg("Enter a link like https://crm.company.com");
    if (/(^|\.)vivo\.(xyz|com|in|com\.cn)$/.test(host.replace(/^\*\./, ""))) return msg("vivo sites already have the ✨ panel");
    var url = /^https?:\/\//i.test($("url").value.trim()) ? $("url").value.trim() : "https://" + host.replace(/^\*\./, "") + "/";
    var site = { name: name, url: url, host: host, type: $("ty").value, notes: $("nt").value.trim() };
    chrome.permissions.request({ origins: origins(site) }, function (ok) {   // ask first, while the click still counts
      void chrome.runtime.lastError;
      send({ t: "sitesOp", op: "save", site: site }).then(function (r) { if (!r.ok) return msg(r.error || "Couldn't save"); $("nm").value = ""; $("url").value = ""; $("nt").value = ""; done(r); msg(ok ? "✅ Added — open the site and tap ✨" : "Saved — press Allow to switch the panel on"); });
    });
  };
  $("ty").innerHTML = TYPES.map(function (t) { return "<option>" + esc(t) + "</option>"; }).join("");
  chrome.storage.onChanged.addListener(function (c) { if (c.biaiTok) { conn(); load(); } });
  conn(); load();
})();
