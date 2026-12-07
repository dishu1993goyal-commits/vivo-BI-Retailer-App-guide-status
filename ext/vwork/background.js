importScripts("runner.js");   // general runner for the web portal (Outlook mails, IMEI check / unblock, permissions, recorder)
// Runs the vivo BI vWork helper (vivo_vw.js) inside the person's own vWork tab, about once a second, and hands the result
// back to the BI page that asked. The person logs in to vWork themselves; nothing is saved, released or changed in vWork.
const OK_VW = u => /^https:\/\/([a-z0-9-]+\.)*vivo\.xyz\//.test(u) || /^http:\/\/localhost(:\d+)?\//.test(u);
let RUN = null;   // { job, biTab, vwTab, first, code, ticks }
async function latestCode(origin) {
  try { const r = await fetch(origin + "/vivo_vw.js?v=" + Date.now(), { cache: "no-store" }); if (r.ok) { const t = await r.text(); if (t.includes("__biVwRun")) return t; } } catch (e) { }
  return null;
}
async function inject(tabId, code) {
  // every window of the tab (vWork shows some reports inside windows from other vivo sites); newest helper from the BI site,
  // and where the page's rules block that, the copy inside this extension
  const has = async () => (await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, world: "MAIN", func: () => !!window.__biVwRun }).catch(() => [])) || [];
  let res = await has(); if (res.length && res.every(r => r.result)) return;
  const miss = res.filter(r => !r.result).map(r => r.frameId);
  if (code) await chrome.scripting.executeScript({ target: { tabId, frameIds: miss }, world: "MAIN", func: c => { if (window.__biVwRun) return; const s = document.createElement("script"); s.textContent = c; (document.head || document.documentElement).appendChild(s); s.remove(); }, args: [code] }).catch(() => { });
  res = await has(); const miss2 = res.filter(r => !r.result).map(r => r.frameId);
  if (miss2.length) await chrome.scripting.executeScript({ target: { tabId, frameIds: miss2 }, world: "MAIN", files: ["vivo_vw.js"] }).catch(() => { });
}
function b64(buf) { let s = ""; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode.apply(null, a.subarray(i, i + 32768)); return btoa(s); }
async function send(r, final) {
  if (!RUN) return;
  try { await chrome.tabs.sendMessage(RUN.biTab, { t: final ? "result" : "status", r }); } catch (e) { }
  chrome.action.setBadgeText({ text: final ? "" : r.s === "login" || r.s === "you" ? "!" : "…" }).catch(() => { });
  if (final) { const bt = RUN.biTab; RUN = null; try { await chrome.tabs.update(bt, { active: true }); const t = await chrome.tabs.get(bt); await chrome.windows.update(t.windowId, { focused: true }); } catch (e) { } }
}
async function tick() {
  if (!RUN) return;
  const R0 = RUN;
  try {
    let tab; try { tab = await chrome.tabs.get(R0.vwTab); } catch (e) { return send({ s: "stopped", mode: "vw", id: R0.job.id, rep: R0.job.rep, msg: "The vWork tab was closed" }, true); }
    if (tab.status === "complete" && OK_VW(tab.url || "")) {
      await inject(R0.vwTab, R0.code);
      const [{ result } = {}] = await chrome.scripting.executeScript({ target: { tabId: R0.vwTab }, world: "MAIN", func: j => window.__biVwRun ? window.__biVwRun(j) : null, args: [R0.job] }).catch(() => [{}]);
      if (result) {
        R0.first = false; let r = {}; try { r = JSON.parse(result); } catch (e) { }
        if (r.s === "grab" && r.url && !R0.grabbing) {   // vWork's export file: download it here and hand it to the BI page
          R0.grabbing = true;
          try { const res = await fetch(r.url, { credentials: OK_VW(r.url) ? "include" : "omit" }); if (!res.ok) throw new Error("vWork answered " + res.status); const buf = await res.arrayBuffer(); if (buf.byteLength > 60 * 1048576) throw new Error("File over 60 MB");
            return send({ s: "done", mode: "vw", id: R0.job.id, rep: R0.job.rep, from: R0.job.from, to: R0.job.to, file: true, fname: r.fname || "", b64: b64(buf), msg: "Downloaded " + (r.fname || "the report") }, true);
          } catch (e) { return send({ s: "err", mode: "vw", id: R0.job.id, rep: R0.job.rep, msg: "Download failed: " + e.message }, true); }
        }
        if (r.s === "done" || r.s === "err" || r.s === "stopped") return send(r, true);
        if (r.s) send(r, false);
      }
    }
    if (++R0.ticks > 2400) return send({ s: "err", mode: "vw", id: R0.job.id, rep: R0.job.rep, msg: "vWork took too long" }, true);
  } catch (e) { }
  if (RUN === R0) setTimeout(tick, 1000);
}
// 🌅 Autopilot capture on a computer: at the time set in BI (or "Capture now"), open each saved vWork report in a background
// tab; the ✨ script there presses Query, reads all pages and sends the table; then the next one. Uses your own vWork login.
const AQ = "biaiAutoQ";
async function autoStart(list) {
  if (!Array.isArray(list) || !list.length) return;
  const w = await chrome.windows.create({ url: list[0].url, focused: false, state: "minimized" }).catch(() => null);
  const tabId = w && w.tabs && w.tabs[0] ? w.tabs[0].id : null;
  await chrome.storage.local.set({ [AQ]: { list, i: 0, tabId, winId: w ? w.id : null, ok: 0, fail: [], at: Date.now() } });
}
async function autoNext(okFlag, name) {
  const q = (await chrome.storage.local.get(AQ))[AQ]; if (!q) return;
  if (okFlag) q.ok++; else q.fail.push(name);
  q.i++;
  if (q.i >= q.list.length) {
    await chrome.storage.local.remove(AQ);
    try { if (q.winId) chrome.windows.remove(q.winId); } catch (e) { }
    const v = await chrome.storage.local.get(["biaiTok", "biaiApi"]);
    try { await fetch(v.biaiApi || "https://vivo-business-innovation-dashboard-22.netlify.app/api/auth", { method: "POST", headers: { "content-type": "application/json", "x-bi-app": "1" }, body: JSON.stringify({ app: "admin", tok: v.biaiTok, action: "vai-p-cap-done", n: q.ok, fail: q.fail }) }); } catch (e) { }
    return;
  }
  await chrome.storage.local.set({ [AQ]: q });
  try { await chrome.tabs.update(q.tabId, { url: q.list[q.i].url }); } catch (e) { await chrome.storage.local.remove(AQ); }
}
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (!m || (m.t !== "autoMine" && m.t !== "autoNext" && m.t !== "autoRun" && m.t !== "autoSched")) return false;
  (async () => {
    if (m.t === "autoMine") { const q = (await chrome.storage.local.get(AQ))[AQ]; reply(q && sender.tab && sender.tab.id === q.tabId && !sender.frameId ? { item: q.list[q.i] } : {}); return; }
    if (m.t === "autoNext") { if (sender.tab) await autoNext(m.ok, m.name); reply({ ok: true }); return; }
    if (m.t === "autoRun") { await autoStart(m.list); reply({ ok: true }); return; }
    if (m.t === "autoSched") { await chrome.storage.local.set({ biaiSched: m.sched || null }); if (m.sched && m.sched.hour != null) chrome.alarms.create("biaiAuto", { periodInMinutes: 15 }); else chrome.alarms.clear("biaiAuto"); reply({ ok: true }); return; }
  })();
  return true;
});
chrome.alarms.onAlarm.addListener(async (a) => {
  if (a.name !== "biaiAuto") return;
  const v = await chrome.storage.local.get(["biaiSched", "biaiTok", "biaiApi", "biaiLastAuto", AQ]);
  const sc = v.biaiSched; if (!sc || !v.biaiTok || v[AQ]) return;
  const ist = new Date(Date.now() + 19800000), day = ist.toISOString().slice(0, 10);
  if (v.biaiLastAuto === day || ist.getUTCHours() < sc.hour || (sc.days && sc.days.indexOf(ist.getUTCDay()) < 0)) return;
  await chrome.storage.local.set({ biaiLastAuto: day });
  try {
    const r = await (await fetch(v.biaiApi || "https://vivo-business-innovation-dashboard-22.netlify.app/api/auth", { method: "POST", headers: { "content-type": "application/json", "x-bi-app": "1" }, body: JSON.stringify({ app: "admin", tok: v.biaiTok, action: "vai-p-reps" }) })).json();
    if (r.ok && r.reps.length) autoStart(r.reps.map((x) => ({ rid: x.rid, name: x.name, url: x.url })));
  } catch (e) { }
});
// ✨ vWork AI panel: 📎 attachments on vivo pages are downloaded here (your own login cookies), only from vivo / its file stores
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (!m || m.t !== "aifetch") return false;
  let u; try { u = new URL(m.url); } catch (e) { reply({ ok: false, error: "bad link" }); return false; }
  if (u.protocol !== "https:" || !/(^|\.)(vivo\.(xyz|com|in|com\.cn)|aliyuncs\.com|amazonaws\.com)$/i.test(u.hostname)) { reply({ ok: false, error: "not a vivo file" }); return false; }
  fetch(u.href, { credentials: "include" }).then(async (r) => {
    if (!r.ok) throw new Error("HTTP " + r.status);
    const b = new Uint8Array(await r.arrayBuffer()); if (b.length > 4.5e6) throw new Error("bigger than 4.5 MB");
    let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
    const cd = r.headers.get("content-disposition") || "", mm = cd.match(/filename\*?=(?:UTF-8'')?"?([^";]+)/i);
    reply({ ok: true, b64: btoa(s), mime: r.headers.get("content-type") || "", name: mm ? decodeURIComponent(mm[1]) : "" });
  }).catch((e) => reply({ ok: false, error: String(e.message || e) }));
  return true;
});
// ✨ vWork AI panel, always the newest: fetch vivo_ai.js from the BI site (cached 10 min) and run it inside the vWork page.
// Page rules that block it → the copy inside this helper runs instead (same panel, maybe older).
const BI_SITE = "https://vivo-business-innovation-dashboard-22.netlify.app";
let AICODE = { t: 0, code: "" };
async function aiCode() {
  if (AICODE.code && Date.now() - AICODE.t < 10 * 60e3) return AICODE.code;
  try { const r = await fetch(BI_SITE + "/vivo_ai.js?v=" + Math.floor(Date.now() / 6e5), { cache: "no-store" }); if (r.ok) { const t = await r.text(); if (t.includes("__biAiLoaded") && t.includes("__biaiRelay")) AICODE = { t: Date.now(), code: t }; } } catch (e) { }
  return AICODE.code;
}
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (!m || m.t !== "aiLive" || !sender.tab) return false;
  (async () => {
    const target = { tabId: sender.tab.id, frameIds: [sender.frameId || 0] }, code = await aiCode();
    let live = false;
    if (code) {
      const r = await chrome.scripting.executeScript({ target, world: "MAIN", func: (c, cfg) => { if (window.__biAiLoaded) return !!window.__biaiRelay; window.__biaiRelay = cfg; try { const s = document.createElement("script"); s.textContent = c; (document.head || document.documentElement).appendChild(s); s.remove(); } catch (e) { } return !!window.__biAiLoaded; }, args: [code, m.cfg || {}] }).catch(() => []);
      live = !!(r[0] && r[0].result);
    }
    if (!live) await chrome.scripting.executeScript({ target, files: ["vivo_ai.js"] }).catch(() => { });
    reply({ ok: true, live });
  })();
  return true;
});
// ✨ vWork AI panel: its questions go to the BI server from here (no CORS / page rules in the way). Only the BI site's /api/auth, only vai-p-* actions.
const AI_API = /^https:\/\/vivo-business-innovation-dashboard-22\.netlify\.app\/api\/auth$/;
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (!m || m.t !== "aicall") return false;
  const api = AI_API.test(m.api || "") ? m.api : "https://vivo-business-innovation-dashboard-22.netlify.app/api/auth";
  if (!m.body || !/^vai-p-/.test(m.body.action || "")) { reply({ ok: false, error: "Not allowed" }); return false; }
  fetch(api, { method: "POST", headers: { "content-type": "application/json", "x-bi-app": "1" }, body: JSON.stringify(m.body) })
    .then(r => r.json().catch(() => ({ ok: false, error: "Server error " + r.status })))
    .then(reply, () => reply({ ok: false, error: "No connection to the BI server." }));
  return true;
});
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m && (m.t === "xrun" || m.t === "xstop" || m.t === "xstate" || m.t === "aicall" || m.t === "aiLive" || m.t === "aifetch" || m.t === "autoMine" || m.t === "autoNext" || m.t === "autoRun" || m.t === "autoSched")) return false;
  (async () => {
    if (m.t === "xrun" || m.t === "xstop" || m.t === "xstate") return;   // handled in runner.js
    if (m.t === "stop") { if (RUN) send({ s: "stopped", mode: "vw", id: RUN.job.id, rep: RUN.job.rep, msg: "Stopped" }, true); return reply({ ok: true }); }
    if (m.t !== "run" || !m.job || !sender.tab) return reply({ ok: false });
    if (typeof RX !== "undefined" && RX) return reply({ ok: false, why: "busy" });
    const url = OK_VW(m.url || "") ? m.url : "https://in-vwork.vivo.xyz/vwork/";
    const host = new URL(url).origin;
    // reuse an open vWork tab (already logged in), otherwise open one
    let tabs = (await chrome.tabs.query({ url: host + "/*" })).filter(t => t.id !== sender.tab.id), tab = tabs[0];
    if (tab) { await chrome.tabs.update(tab.id, { active: true }); await chrome.windows.update(tab.windowId, { focused: true }); }
    else tab = await chrome.tabs.create({ url, index: sender.tab.index + 1 });
    RUN = { job: m.job, biTab: sender.tab.id, vwTab: tab.id, first: true, code: await latestCode(new URL(sender.tab.url).origin), ticks: 0 };
    reply({ ok: true, reused: !!tabs[0] });
    setTimeout(tick, 1500);
  })();
  return true;
});

// 🧠 Agile BI (or any other company BI site): click the helper icon on that site → allow it → the AI panel is added there now and every time
chrome.action.onClicked.addListener(async (tab) => {
  try {
    const u = new URL(tab.url || ""); if (!/^https?:$/.test(u.protocol)) return;
    if (/(^|\.)vivo\.(xyz|com|in|com\.cn)$/i.test(u.hostname)) { await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () => { const h = document.getElementById("__biai_host"); if (h && h.shadowRoot) { const b = h.shadowRoot.querySelector(".fab"); if (b) b.click(); } } }); return; }
    const origin = u.origin + "/*", ok = await chrome.permissions.request({ origins: [origin] });
    if (!ok) return;
    const id = "abi-" + u.hostname.replace(/[^a-z0-9]/gi, "_");
    const have = await chrome.scripting.getRegisteredContentScripts({ ids: [id] }).catch(() => []);
    if (!have.length) await chrome.scripting.registerContentScripts([{ id, matches: [origin], js: ["abi_flag.js", "vivo_ai.js"], allFrames: true, runAt: "document_idle", persistAcrossSessions: true }]);
    await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, files: ["abi_flag.js", "vivo_ai.js"] });
    chrome.action.setBadgeText({ tabId: tab.id, text: "AI" }).catch(() => { });
  } catch (e) { }
});
