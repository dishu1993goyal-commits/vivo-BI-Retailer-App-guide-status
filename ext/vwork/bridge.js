// vivo BI site ⇄ helper. The page sees data-bi-helper on <html> straight away, so the web tools can run the same jobs as the
// Admin app (Outlook mails, IMEI check / unblock, permissions, portal recorder) through this helper instead of bookmarks.
(function () {
  try { document.documentElement.setAttribute("data-bi-helper", chrome.runtime.getManifest().version); } catch (e) { }
  window.addEventListener("message", function (e) {
    if (e.source !== window || !e.data || typeof e.data !== "object") return;
    var d = e.data;
    if (d.biVw === "ping") window.postMessage({ biVwExt: chrome.runtime.getManifest().version }, "*");
    if (d.biVw === "run" && d.job) chrome.runtime.sendMessage({ t: "run", job: d.job, url: d.url }, function (r) { window.postMessage({ biVwAck: r || { ok: false } }, "*"); });
    if (d.biVw === "stop") chrome.runtime.sendMessage({ t: "stop" });
    if (d.biX === "run" && d.job) chrome.runtime.sendMessage({ t: "xrun", kind: d.kind, job: d.job, url: d.url }, function (r) { window.postMessage({ biXAck: Object.assign({ req: d.req }, r || { ok: false }) }, "*"); });
    if (d.biX === "stop") chrome.runtime.sendMessage({ t: "xstop" });
    if (d.biX === "sched" || d.biX === "bgend") chrome.runtime.sendMessage({ t: d.biX === "sched" ? "xsched" : "xbgend", next: +d.next || 0, out: Array.isArray(d.out) ? d.out.slice(0, 8) : [] }, function () { void chrome.runtime.lastError; });   // ⏰ automatic fetches of the inventory report
    if (d.biAi === "tok" && typeof d.tok === "string") chrome.storage.local.set({ biaiTok: d.tok, biaiApi: location.origin + "/api/auth", biaiOff: false }, function () { window.postMessage({ biAiAck: { ok: true } }, "*"); });   // ✨ vWork AI: connect the panel to this BI login
    if (d.biAi === "off") chrome.storage.local.set({ biaiTok: "", biaiOff: true }, function () { window.postMessage({ biAiAck: { ok: true, off: true } }, "*"); });
    if (d.biAi === "run" && Array.isArray(d.list)) chrome.runtime.sendMessage({ t: "autoRun", list: d.list }, function () { window.postMessage({ biAiAck: { ok: true, run: true } }, "*"); });   // 🌅 Capture now
    if (d.biAi === "sched") chrome.runtime.sendMessage({ t: "autoSched", sched: d.sched || null }, function () { window.postMessage({ biAiAck: { ok: true, sched: true } }, "*"); });
    if (d.biAi === "watch") chrome.runtime.sendMessage({ t: "autoWatch", watch: d.watch || null }, function () { void chrome.runtime.lastError; window.postMessage({ biAiAck: { ok: true, watch: true } }, "*"); });   // ⏱ AI Watch: re-read the saved vWork pages every N minutes in the hours
    if (d.biAi === "state") chrome.storage.local.get(["biaiTok", "biaiOff"], function (v) { window.postMessage({ biAiState: { on: !!v.biaiTok && !v.biaiOff } }, "*"); });
    if (d.biAi === "sites" || d.biAi === "sitesSync") chrome.runtime.sendMessage({ t: d.biAi === "sites" ? "sitesOpen" : "sitesSync" }, function (r) { void chrome.runtime.lastError; window.postMessage({ biAiSites: r || { ok: false } }, "*"); });   // 🌐 apps & websites: open the helper's settings / pick up changes made in BI
    if (d.biGar === "call") chrome.runtime.sendMessage({ t: "garcall", url: d.url, m: d.m, raw: d.raw, key: d.key }, function (r) { void chrome.runtime.lastError; window.postMessage({ biGarRes: Object.assign({ req: d.req }, r || { ok: false, err: "The helper didn't answer. Reload this page." }) }, "*"); });   // Garantie API tester
    if (d.biX === "state") chrome.runtime.sendMessage({ t: "xstate" }, function (r) { window.postMessage({ biXState: r || { ok: false } }, "*"); });
  });
  chrome.runtime.onMessage.addListener(function (m) {
    if (m && m.t === "result") window.postMessage({ biVwResult: m.r }, "*");
    if (m && m.t === "status") window.postMessage({ biVwStatus: m.r }, "*");
    if (m && m.t === "xresult") window.postMessage({ biXResult: m.r }, "*");
    if (m && m.t === "xstatus") window.postMessage({ biXStatus: m.r }, "*");
  });
  window.postMessage({ biVwExt: chrome.runtime.getManifest().version }, "*");
})();
