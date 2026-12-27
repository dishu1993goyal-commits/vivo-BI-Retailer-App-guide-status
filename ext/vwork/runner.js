// vivo BI helper — general runner for the web portal (same jobs the Admin app runs in its own window):
//   kind "bot"  : vivo_<mode>.js  (window.__bi<Mode>Run) — Outlook mail reader, IMEI Query check, portal recorder / player, vWork jobs
//   kind "perm" : vivo_perm.js    (window.__biPermRun)    — product permissions on the vivo portal
//   kind "ubl"  : vivo_ubl.js     (window.__biUblRun)     — IMEI batch unblock on the vivo portal (file attached for you)
//   kind "once" : pc_capture.js   — Process Center capture helper, injected once
// The person logs in to every site themselves (user ID, password, captcha); the helper never types passwords or captchas.
const X_VIVO = u => /^https:\/\/([a-z0-9-]+\.)*vivo\.(xyz|com|com\.cn|in)\//i.test(u) || /^http:\/\/localhost(:\d+)?\//.test(u);
const X_MAIL = u => /^https:\/\/(outlook\.(office|office365|live)\.com|outlook\.cloud\.microsoft)\//i.test(u);
let RX = null;   // the one run in progress
const xfn = m => "__bi" + m.charAt(0).toUpperCase() + m.slice(1) + "Run";
function xScript(kind, mode) {
  if (kind === "perm") return ["vivo_perm.js", "__biPermRun"];
  if (kind === "ubl") return ["vivo_ubl.js", "__biUblRun"];
  if (kind === "once") return ["pc_capture.js", "__biCap"];
  if (mode === "rec" || mode === "play") return ["vivo_bot.js", "__biBotRun"];
  if (/^[a-z]{2,6}$/.test(mode || "")) return ["vivo_" + mode + ".js", xfn(mode)];
  return null;
}
async function xLatest(origin, file, fn) {
  try { const r = await fetch(origin + "/" + file + "?v=" + Date.now(), { cache: "no-store" }); if (r.ok) { const t = await r.text(); if (t.includes(fn)) return t; } } catch (e) { }
  return null;
}
async function xInject(tabId, R) {
  const has = async () => { const [{ result } = {}] = await chrome.scripting.executeScript({ target: { tabId }, world: "MAIN", func: f => !!window[f], args: [R.fn] }).catch(() => [{}]); return !!result; };
  // the newest reader from the BI site replaces an older copy still loaded in an open tab (no need to refresh the tab after an update)
  const hv = R.code ? R.code.length + ":" + R.code.slice(-200).split("").reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7) : "";
  const same = async () => { const [{ result } = {}] = await chrome.scripting.executeScript({ target: { tabId }, world: "MAIN", func: (f, h) => !!window[f] && (window.__biCodeV || {})[f] === h, args: [R.fn, hv] }).catch(() => [{}]); return !!result; };
  if (R.kind === "bot" && R.code) {   // the report may sit in a window from another vivo site: the reader goes into every window of the tab
    try {
      const fr = await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, world: "MAIN", func: f => !!window[f] || window === window.top, args: [R.fn] }).catch(() => []);
      const miss = (fr || []).filter(r => !r.result).map(r => r.frameId);
      if (miss.length) await chrome.scripting.executeScript({ target: { tabId, frameIds: miss }, world: "MAIN", func: c => { try { const s = document.createElement("script"); s.textContent = c; (document.head || document.documentElement).appendChild(s); s.remove(); } catch (e) { } }, args: [R.code] }).catch(() => { });
      const fr2 = await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, world: "MAIN", func: f => !!window[f] || window === window.top, args: [R.fn] }).catch(() => []);
      const miss2 = (fr2 || []).filter(r => !r.result).map(r => r.frameId);
      if (miss2.length) await chrome.scripting.executeScript({ target: { tabId, frameIds: miss2 }, world: "MAIN", files: [R.file] }).catch(() => { });   // pages that block inline code
    } catch (e) { }
  }
  if (R.code ? await same() : await has()) return true;
  if (R.code) await chrome.scripting.executeScript({ target: { tabId }, world: "MAIN", func: (c, f, h) => { const old = window[f]; try { delete window[f]; } catch (e) { window[f] = undefined; } const s = document.createElement("script"); s.textContent = c; (document.head || document.documentElement).appendChild(s); s.remove(); if (window[f]) { window.__biCodeV = window.__biCodeV || {}; window.__biCodeV[f] = h; } else if (old) window[f] = old; }, args: [R.code, R.fn, hv] }).catch(() => { });
  if (await has()) return true;
  await chrome.scripting.executeScript({ target: { tabId }, world: "MAIN", files: [R.file] }).catch(() => { });   // pages whose rules block the newest copy (Outlook): the copy inside the helper
  return has();
}
async function xBanner(tabId, text, color, stop) {
  await chrome.scripting.executeScript({ target: { tabId }, func: (t, c, st) => {
    // Small card at the bottom-left (never over vWork's Confirm/Save buttons). It fades into a tiny chip after a few
    // seconds and lets clicks pass through; tap the chip to see the message again.
    let b = document.getElementById("__bix_bar");
    if (!t) { if (b) { clearTimeout(b.__tm); b.remove(); } return; }
    const key = t + "|" + c + "|" + st;
    if (b && b.__key === key) return;            // same message as last tick: leave it as it is (keeps it faded)
    if (!b) {
      b = document.createElement("div"); b.id = "__bix_bar"; b.setAttribute("data-bix", "2");
      document.documentElement.appendChild(b);
    }
    b.__key = key;
    const full = () => {
      b.style.cssText = "position:fixed;left:12px;bottom:12px;z-index:2147483647;max-width:min(420px,88vw);padding:9px 12px;border-radius:12px;font:600 12.5px/1.4 Arial,sans-serif;color:#12163A;box-shadow:0 6px 24px rgba(0,0,0,.25);display:flex;gap:8px;align-items:center;white-space:pre-line;opacity:1;transition:opacity .4s;cursor:default";
      b.style.background = c || "#E8F0FE";
      b.innerHTML = ""; const s = document.createElement("span"); s.textContent = "vivo BI helper · " + t; s.style.flex = "1"; b.appendChild(s);
      if (st) { const k = document.createElement("button"); k.textContent = st; k.style.cssText = "border:0;border-radius:8px;padding:6px 10px;background:#12163A;color:#fff;font:700 12px Arial;cursor:pointer"; k.onclick = e => { e.stopPropagation(); chrome.runtime.sendMessage({ t: "xstop" }); }; b.appendChild(k); }
      const h = document.createElement("button"); h.textContent = "–"; h.title = "Hide"; h.style.cssText = "border:0;border-radius:8px;padding:4px 9px;background:rgba(0,0,0,.08);font:700 13px Arial;cursor:pointer"; h.onclick = e => { e.stopPropagation(); mini(); }; b.appendChild(h);
      b.onclick = null;
      clearTimeout(b.__tm); b.__tm = setTimeout(mini, 6000);
    };
    const mini = () => {
      clearTimeout(b.__tm);
      b.style.cssText = "position:fixed;left:12px;bottom:12px;z-index:2147483647;padding:6px 10px;border-radius:999px;font:700 12px Arial,sans-serif;color:#fff;background:#4D5BF9;box-shadow:0 3px 12px rgba(0,0,0,.25);opacity:.75;cursor:pointer";
      b.innerHTML = ""; b.textContent = "🤖 BI helper";
      b.title = t; b.onclick = full;
    };
    full();
  }, args: [text, color, stop || ""] }).catch(() => { });
}
// Quiet jobs (Counter Rescue reads the EMI log every few minutes): they have a pinned vWork tab of their own, so they never change the page
// somebody works on and never take the focus. If a hidden tab turns out not to be enough on this computer, the tab is shown while it reads.
const sess = { get: async k => { try { return (await chrome.storage.session.get(k))[k]; } catch (e) { return undefined; } }, set: async (k, v) => { try { await chrome.storage.session.set({ [k]: v }); } catch (e) { } } };
async function quietTab(url, host) {
  const id = await sess.get("qtab");
  if (id) { try { const t = await chrome.tabs.get(id); let same = false; try { same = new URL(t.url || t.pendingUrl || "").origin === host; } catch (e) { } if (!same) await chrome.tabs.update(id, { url }); else if (t.discarded) await chrome.tabs.reload(id); return t; } catch (e) { } }
  const t = await chrome.tabs.create({ url, active: false, pinned: true }); await sess.set("qtab", t.id); try { await chrome.tabs.update(t.id, { autoDiscardable: false }); } catch (e) { } return t;
}
chrome.alarms.onAlarm.addListener(a => { if (a.name === "bix-awake") { try { chrome.power.releaseKeepAwake(); } catch (e) { } } });
async function showTab(id) { try { await chrome.tabs.update(id, { active: true }); const t = await chrome.tabs.get(id); await chrome.windows.update(t.windowId, { focused: true }); } catch (e) { } }
async function xSend(r, final) {
  const R = RX; if (!R) return;
  try { await chrome.tabs.sendMessage(R.biTab, { t: final ? "xresult" : "xstatus", r }); } catch (e) { }
  chrome.action.setBadgeText({ text: final ? "" : r.s === "login" || r.s === "you" ? "!" : "…" }).catch(() => { });
  if (final) {
    RX = null;
    if (R.quiet) { if (r.state === "done") sess.set("qlogin", 0); setTimeout(() => xBanner(R.tab, ""), 300); if (!R.shown) return; }
    setTimeout(async () => { try { await xBanner(R.tab, ""); } catch (e) { } try { await chrome.tabs.update(R.biTab, { active: true }); const t = await chrome.tabs.get(R.biTab); await chrome.windows.update(t.windowId, { focused: true }); } catch (e) { } }, r.state === "done" ? 1800 : 300);
  }
}
const okUrl = (R, u) => R.mail ? X_MAIL(u) : X_VIVO(u);
async function xTick() {
  const R = RX; if (!R) return;
  try {
    let tab; try { tab = await chrome.tabs.get(R.tab); } catch (e) { return xSend(R.kind === "ubl" ? { kind: "ubl", id: R.job.id, state: "closed", text: "" } : { kind: R.kind, id: R.job.id, state: "stopped", status: R.last || JSON.stringify({ s: "stopped", msg: "The portal tab was closed" }) }, true); }
    const onUrl = okUrl(R, tab.url || ""); R.onUrl = onUrl ? (R.onUrl || 0) + 1 : 0;
    if (onUrl && (tab.status === "complete" || R.onUrl > 8)) {
      if (R.kind === "once") { if (await xInject(R.tab, R)) { await xBanner(R.tab, "Capture helper is on — use its panel on this page.", "#E6F4EA"); return xSend({ kind: "once", id: R.job.id, state: "done" }, true); } }
      else if (!(await xInject(R.tab, R))) {   // the browser refuses the helper on this site (e.g. a company policy for Outlook)
        if (++R.injFail === 15) {
          const why = "The helper isn't allowed to work on " + new URL(tab.url).hostname + " in this browser" + (R.mail ? " — your company may block extensions on Outlook. Use 📋 Paste / upload mails, or the vivo BI app." : ". Check chrome://extensions → vivo BI helper → Details → Site access = On all sites.");
          xBanner(R.tab, "⚠ " + why, "#FDECEC");
          return xSend(R.kind === "ubl" ? { kind: "ubl", id: R.job.id, state: "closed", text: "", err: why } : { kind: R.kind, id: R.job.id, state: "err", status: JSON.stringify({ s: "err", mode: R.job.mode || "", msg: why }), at: Date.now() }, true);
        }
      }
      else {
        if (R.kind === "ubl") {
          const c = { st: R.st, name: R.job.name, b64: R.job.b64, nav: R.nav, seen: R.seen };
          const [{ result } = {}] = await chrome.scripting.executeScript({ target: { tabId: R.tab }, world: "MAIN", func: c2 => window.__biUblRun ? window.__biUblRun(c2) : null, args: [c] }).catch(() => [{}]);
          let r = {}; try { r = JSON.parse(result || "{}"); } catch (e) { }
          const s = r.s, msg = r.msg || "", st = typeof r.st === "number" ? r.st : R.st;
          if (s === "login") { R.onLogin = true; xBanner(R.tab, "🔑 Log in to the vivo portal yourself (user ID, password, captcha). The helper carries on after that.", "#FFF4E5", "Stop"); }
          else if (s === "nav" || s === "lost") { R.nav++; xBanner(R.tab, R.nav > 8 && s === "lost" ? "Couldn't find “Unblock Imeis” — open Imeis Query → Unblock Imeis yourself; the helper carries on from there." : "➡ Opening Imeis Query → Unblock Imeis…", "#E8F0FE", "Stop"); }
          else if (s === "file") xBanner(R.tab, "📎 IMEI file attached — pressing “Batch Unblock”…", "#E8F0FE", "Stop");
          else if (s === "chooser") xBanner(R.tab, "Couldn't attach the file by itself — choose " + R.job.name + " from Downloads, the helper carries on.", "#FFF4E5", "Stop");
          else if (s === "clicked") { try { R.seen = JSON.parse(msg || "[]"); } catch (e) { R.seen = []; } R.wait = 0; xBanner(R.tab, "⏳ Batch Unblock pressed — waiting for the portal's reply…", "#E8F0FE"); }
          else if (s === "result") { xBanner(R.tab, "✅ The portal replied: " + msg, "#E6F4EA"); return xSend({ kind: "ubl", id: R.job.id, state: "done", text: msg, at: Date.now() }, true); }
          else if (s === "err") xBanner(R.tab, "⚠ " + msg, "#FDECEC", "Stop");
          if (st === 2 && s === "wait" && ++R.wait > 60) xBanner(R.tab, "The portal hasn't replied yet. If it shows a message, it will be read.", "#FFF4E5", "Stop");
          if (s !== "login") R.st = st;
        } else {
          const job = Object.assign({}, R.job); delete job.url; if (R.stop) job.stop = true;
          const [{ result } = {}] = await chrome.scripting.executeScript({ target: { tabId: R.tab }, world: "MAIN", func: (f, j) => { try { return window[f] ? window[f](j) : null; } catch (e) { return JSON.stringify({ s: "wait", msg: String(e && e.message || e) }); } }, args: [R.fn, job] }).catch(() => [{}]);
          if (result) {
            let r = {}; try { r = JSON.parse(result); } catch (e) { }
            const s = r.s, msg = r.msg || "";
            if (s === "login") { if (R.quiet && !R.onLogin && !(await sess.get("qlogin"))) { await sess.set("qlogin", 1); showTab(R.tab); }   // the sign-in page comes to the front once, not every few minutes
              if (!R.onLogin || R.ticks % 8 === 0) xSend({ kind: R.kind, id: R.job.id, s: "login" }, false); R.onLogin = true; xBanner(R.tab, R.mail ? "🔑 Sign in to Outlook yourself. The helper carries on after that." : "🔑 Log in yourself: user ID, password and captcha. The helper carries on after that.", "#FFF4E5", "Stop"); }
            else if (s === "wait") { }
            else if (s === "grab" && r.url && !R.grabbing) {
              R.grabbing = true;
              try { const res = await fetch(r.url, { credentials: X_VIVO(r.url) ? "include" : "omit" }); if (!res.ok) throw new Error("download " + res.status); const buf = await res.arrayBuffer(); if (buf.byteLength > 60 * 1048576) throw new Error("File over 60 MB");
                xSend({ kind: R.kind, id: R.job.id, file: b64(buf), fname: r.fname || "" }, false);
              } catch (e) { xBanner(R.tab, "⚠ Download failed: " + e.message, "#FDECEC", "Stop"); }
              R.grabbing = false;
            }
            else {
              R.last = result;
              if (s === "rec") xBanner(R.tab, "● Recording · " + (r.n || 0) + " steps. Do the task once, slowly. When finished, tap Finish on the dark bar (or Stop here).", "#FDECEC", "Finish");
              else if (s === "you") { if (R.quiet && R.youMsg !== msg) { R.youMsg = msg; R.shown = true; await showTab(R.tab); } xBanner(R.tab, "👉 " + msg, "#FFF4E5", "Stop"); }   // the person has to do something there: the tab comes to the front (and the BI tool again at the end)
              else if (s === "run") xBanner(R.tab, (R.stop ? "Stopping after this step… " : "⏳ " + (r.pct || 0) + "% · ") + msg + "\nKeep this tab open; don't click on the page while it works.", "#E8F0FE", R.stop ? "" : "Stop");
              else if (s === "done") { xBanner(R.tab, "✅ " + msg, "#E6F4EA"); return xSend({ kind: R.kind, id: R.job.id, state: "done", status: result, at: Date.now() }, true); }
              else if (s === "stopped") return xSend({ kind: R.kind, id: R.job.id, state: "stopped", status: result, at: Date.now() }, true);
              else if (s === "err" || s === "busy") { xBanner(R.tab, "⚠ " + msg, "#FDECEC"); return xSend({ kind: R.kind, id: R.job.id, state: "err", status: result, at: Date.now() }, true); }
              xSend({ kind: R.kind, id: R.job.id, s, msg, pct: r.pct || 0 }, false);
            }
          }
        }
      }
    }
    if (R.job.mode === "inv") { if (R.last !== R.was) { R.was = R.last; R.still = 0; } else R.still = (R.still || 0) + 1; }   // 📦 the inventory report can take minutes in the quiet tab: it is shown only when nothing moves any more
    if (R.quiet && !R.shown && !R.onLogin && (R.job.mode === "inv" ? R.still > 90 : R.ticks > 75)) { R.shown = true; await sess.set("qshow", 1); await showTab(R.tab); }
    if (++R.ticks > (R.job.mode === "inv" ? 12000 : 4000)) return xSend(R.kind === "ubl" ? { kind: "ubl", id: R.job.id, state: "closed", text: "" } : { kind: R.kind, id: R.job.id, state: "err", status: JSON.stringify({ s: "err", msg: "Took too long" }) }, true);
  } catch (e) { }
  if (RX === R) setTimeout(xTick, R.job.mode === "inv" ? 600 : R.kind === "bot" ? 1300 : 1000);
}
async function xRun(m, sender) {
  if (RX) { try { await chrome.tabs.get(RX.tab); await chrome.tabs.get(RX.biTab); } catch (e) { RX = null; } }   // an earlier run whose tab is gone doesn't block a new one
  if (RX || (typeof RUN !== "undefined" && RUN)) return { ok: false, why: "busy" };
  const kind = m.kind, job = m.job || {}, mode = job.mode || "";
  if (!["bot", "perm", "ubl", "once"].includes(kind) || !/^[A-Za-z0-9_-]{1,30}$/.test(String(job.id || ""))) return { ok: false, why: "bad" };
  const sc = xScript(kind, mode); if (!sc) return { ok: false, why: "bad" };
  const mail = kind === "bot" && mode === "mail";
  let url = String(m.url || "") || (kind === "perm" || kind === "ubl" ? "https://in-transfer.vivo.xyz/login.htm" : "");
  if (mail ? !X_MAIL(url) : !X_VIVO(url)) return { ok: false, why: "bad" };
  const origin = new URL(sender.tab.url).origin, host = new URL(url).origin;
  const quiet = kind === "bot" && job.quiet === 1 && mode !== "play", show = quiet && !!(await sess.get("qshow"));
  let tabs = quiet ? [] : (await chrome.tabs.query({ url: host + "/*" })).filter(t => t.id !== sender.tab.id), tab = quiet ? await quietTab(url, host) : tabs[0];
  if (quiet) {
    if (show) await showTab(tab.id); try { await chrome.tabs.update(sender.tab.id, { autoDiscardable: false }); } catch (e) { }   // Chrome doesn't put the watching page to sleep
    try { chrome.power.requestKeepAwake("system"); chrome.alarms.create("bix-awake", { delayInMinutes: 25 }); } catch (e) { }   // the computer stays awake (the screen may go dark) while a station reads; 25 minutes after the last read it may sleep again
  }
  else if (tab) { await chrome.tabs.update(tab.id, { active: true }); await chrome.windows.update(tab.windowId, { focused: true }); if (kind === "bot" && mode === "play" && job.fromStart !== false && job.start) await chrome.tabs.update(tab.id, { url: job.start }).catch(() => { }); }
  else tab = await chrome.tabs.create({ url: job.start && kind === "bot" ? job.start : url, index: sender.tab.index + 1 });
  RX = { quiet, shown: show, injFail: 0, onUrl: 0, kind, job, mail, biTab: sender.tab.id, tab: tab.id, file: sc[0], fn: sc[1], code: kind === "once" ? null : await xLatest(origin, sc[0], sc[1]), ticks: 0, st: 0, nav: 0, seen: [], wait: 0, last: "" };
  if (kind === "once") RX.code = await xLatest(origin, sc[0], "__biCap");
  setTimeout(xTick, 1500);
  return { ok: true, reused: !!tabs[0] };
}
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m && m.t === "xrun" && sender.tab) { xRun(m, sender).then(reply, e => reply({ ok: false, why: String(e && e.message || e) })); return true; }
  if (m && m.t === "xstate") { reply({ ok: true, active: !!RX, kind: RX ? RX.kind : "", id: RX ? RX.job.id : "" }); return false; }
  if (m && m.t === "xstop") { if (RX) { RX.stop = true; if (RX.kind === "ubl" || (RX.kind === "bot" && RX.onLogin && !RX.last)) xSend(RX.kind === "ubl" ? { kind: "ubl", id: RX.job.id, state: "closed", text: "" } : { kind: RX.kind, id: RX.job.id, state: "stopped", status: JSON.stringify({ s: "stopped", msg: "Stopped" }) }, true); } reply({ ok: true }); return false; }
  return false;
});
// ⏰ Automatic fetches of the inventory report on a computer: at the planned time the BI page that reads it opens by itself in a quiet, pinned tab,
// asks BI what is due, reads vWork in the quiet vWork tab, keeps the report and closes again. Chrome must be open; nothing in vWork is changed.
const INVK = "biInv", INVP = "/portalbot-inventory.html", INVO = u => /^https:\/\/vivo-business-innovation-dashboard-22\.netlify\.app$/.test(u) || /^http:\/\/localhost(:\d+)?$/.test(u);
async function invArm(next, origin) {
  const v = (await chrome.storage.local.get(INVK))[INVK] || {}; if (origin && INVO(origin)) v.origin = origin; v.next = next || 0; await chrome.storage.local.set({ [INVK]: v });
  if (next) chrome.alarms.create("biInv", { when: Math.max(Date.now() + 3000, next + 2000) }); else chrome.alarms.clear("biInv");
}
async function invOpen() {
  const v = (await chrome.storage.local.get(INVK))[INVK] || {}, at = (v.origin || "https://vivo-business-innovation-dashboard-22.netlify.app") + INVP, L = await chrome.tabs.query({ url: at + "*" }).catch(() => []);
  if (L.some(t => !/#.*bg=1/.test(t.url || "") && !t.discarded) || L.some(t => /#.*bg=1/.test(t.url || ""))) { chrome.alarms.create("biInv", { delayInMinutes: 15 }); return; }   // the tool is open: it starts what is due by itself · or a fetch is running
  if (RX || (typeof RUN !== "undefined" && RUN)) { chrome.alarms.create("biInv", { delayInMinutes: 3 }); return; }
  try { chrome.power.requestKeepAwake("system"); chrome.alarms.create("bix-awake", { delayInMinutes: 60 }); } catch (e) { }
  const t = await chrome.tabs.create({ url: at + "#bg=1", active: false, pinned: true }); try { await chrome.tabs.update(t.id, { autoDiscardable: false }); } catch (e) { }
  chrome.alarms.create("biInvEnd", { delayInMinutes: 95 });
}
chrome.alarms.onAlarm.addListener(async a => {
  if (a.name === "biInv") invOpen();
  if (a.name === "biInvEnd") { const L = await chrome.tabs.query({ url: "*://*/portalbot-inventory.html*" }).catch(() => []); L.filter(t => /#.*bg=1/.test(t.url || "")).forEach(t => chrome.tabs.remove(t.id).catch(() => { })); }
});
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (!m || (m.t !== "xsched" && m.t !== "xbgend") || !sender.tab) return false;
  let o = ""; try { o = new URL(sender.tab.url).origin; } catch (e) { } if (!INVO(o)) { reply({ ok: false }); return false; }
  (async () => {
    await invArm(m.next, o); reply({ ok: true });
    if (m.t === "xbgend" && /#.*bg=1/.test(sender.tab.url || "")) {
      (m.out || []).forEach((x, i) => { if (x && x.note !== 0) chrome.notifications && chrome.notifications.create("biinv|" + o + "|" + (x.ok ? x.id || "" : "") + "|" + Date.now() + i, { type: "basic", iconUrl: "icon128.png", title: (x.ok ? "📦 " : "⚠ ") + String(x.name || "Automatic fetch").slice(0, 80), message: (String(x.head || "") + (x.sum ? "\n" + x.sum : "")).slice(0, 300) }); });
      setTimeout(() => chrome.tabs.remove(sender.tab.id).catch(() => { }), 1500); chrome.alarms.clear("biInvEnd");
    }
  })();
  return true;
});
if (chrome.notifications) chrome.notifications.onClicked.addListener(id => { const p = String(id).split("|"); if (p[0] !== "biinv" || !INVO(p[1])) return; chrome.tabs.create({ url: p[1] + INVP + (p[2] ? "#r=" + p[2] + "~tab=dash" : "#sch") }); chrome.notifications.clear(id); });
