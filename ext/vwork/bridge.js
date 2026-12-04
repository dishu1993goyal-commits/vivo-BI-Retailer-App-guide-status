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
