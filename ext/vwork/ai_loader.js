// ✨ vWork AI — loader (helper 2.6+). Puts the NEWEST AI panel from the BI site into the vWork page, so panel fixes reach this
// computer without reinstalling the helper. If the page's rules block that, the copy inside this helper runs instead.
// It also passes the panel's questions / file downloads / autopilot messages to the helper (only those kinds).
(function () {
  if (window.__biaiLdr) return; window.__biaiLdr = 1;
  var OK = { aicall: 1, aifetch: 1, autoMine: 1, autoNext: 1 };
  window.addEventListener("message", function (e) {
    var d = e.data; if (e.source !== window || !d || !d.biaiX || !d.m || !OK[d.m.t]) return;
    try { chrome.runtime.sendMessage(d.m, function (r) { void chrome.runtime.lastError; window.postMessage({ biaiXr: d.biaiX, r: r || null }, "*"); }); } catch (err) { window.postMessage({ biaiXr: d.biaiX, r: { ok: false, error: "The helper was updated — reload this page." } }, "*"); }
  });
  function cfg(cb) { chrome.storage.local.get(["biaiTok", "biaiApi", "biaiOff"], function (v) { cb({ tok: v.biaiTok || "", api: v.biaiApi || "", off: !!v.biaiOff, v: chrome.runtime.getManifest().version }); }); }
  chrome.storage.onChanged.addListener(function (c) { if (c.biaiTok || c.biaiOff) cfg(function (x) { window.postMessage({ biaiRelayCfg: x }, "*"); }); });
  cfg(function (x) { try { chrome.runtime.sendMessage({ t: "aiLive", cfg: x }, function () { void chrome.runtime.lastError; }); } catch (e) { } });
})();
