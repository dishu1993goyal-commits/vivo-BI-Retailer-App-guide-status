// ✨ AI Studio link — loaded on every BI tool page.
// After someone picks a file in any tool (photo, PDF, Word, Excel, PPT, video), or saves one, a small bar offers to make it
// smaller / better in ✨ AI Studio first. The Studio opens over the tool (nothing typed in the tool is lost); "Use in this tool"
// puts the new file back into the same file box and the tool reads it again. Files never leave the device.
// Tools can also call window.AIStudio.open(file, { onUse(file) }) themselves.
(function () {
  "use strict";
  if (window.__aisLink || /aistudio\.html$/.test(location.pathname)) return;
  // tools that already shrink photos on the phone as they are taken (field visits, branding proof, contests, faces) stay as they are
  var QUIET = /\/(visits|brandmat|material|contest|faces|faceswap|collage|geolocate)\.html$/.test(location.pathname);
  window.__aisLink = 1;
  var OFF = "ais-link-off", MIN = { image: 300 * 1024, pdf: 400 * 1024, office: 400 * 1024, video: 2 * 1048576 };
  function offHere() { try { var o = JSON.parse(localStorage.getItem(OFF) || "{}"); return !!(o.all || o[location.pathname]); } catch (e) { return false; } }
  function setOff(all) { try { var o = JSON.parse(localStorage.getItem(OFF) || "{}"); if (all) o.all = 1; else o[location.pathname] = 1; localStorage.setItem(OFF, JSON.stringify(o)); } catch (e) { } }
  function kindOf(f) {
    var n = String((f && f.name) || "").toLowerCase(), t = String((f && f.type) || "");
    if (/\.pdf$/.test(n) || t === "application/pdf") return "pdf";
    if (/\.(docx|xlsx|xlsm|pptx)$/.test(n)) return "office";
    if (/^image\/(jpeg|png|webp|bmp)/.test(t) || /\.(jpe?g|png|webp|bmp)$/.test(n)) return "image";
    if (/^video\//.test(t) || /\.(mp4|m4v|mov|webm|3gp|mkv)$/.test(n)) return "video";
    return "";
  }
  function worth(f) { var k = kindOf(f); return k && f.size >= MIN[k]; }
  function size(n) { return n < 1048576 ? Math.round(n / 1024) + " KB" : (n / 1048576).toFixed(n < 10485760 ? 1 : 0) + " MB"; }
  function toolName() { var h = document.querySelector(".hero h1, h1"); return String((h && h.textContent) || document.title || "this tool").replace(/^[^\w\u0900-\u097F(]+/, "").trim().slice(0, 50); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  var CSS = ".ais-bar{position:fixed;left:50%;bottom:calc(14px + env(safe-area-inset-bottom));transform:translateX(-50%) translateY(140%);z-index:2147483000;background:#141833;color:#fff;border-radius:16px;box-shadow:0 8px 28px rgba(0,0,0,.35);padding:10px 12px;display:flex;align-items:center;gap:10px;max-width:min(560px,calc(100vw - 20px));font:500 13.5px system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;transition:transform .3s}" +
    ".ais-bar.on{transform:translateX(-50%) translateY(0)}.ais-bar .t{flex:1;min-width:0;line-height:1.35}.ais-bar .t b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ais-bar .t small{opacity:.75;font-size:12px}" +
    ".ais-bar .go{border:0;border-radius:11px;padding:9px 12px;font:700 13px inherit;color:#fff;background:linear-gradient(135deg,#4D5BF9,#9152E0);cursor:pointer;white-space:nowrap}.ais-bar .x{border:0;background:none;color:#fff;opacity:.7;font-size:18px;cursor:pointer;padding:2px 4px}" +
    ".ais-bar .no{display:block;border:0;background:none;color:#B9BEDB;font:12px inherit;padding:2px 0 0;cursor:pointer;text-decoration:underline}" +
    ".ais-ov{position:fixed;inset:0;z-index:2147483001;background:#F3F4F9}.ais-ov iframe{width:100%;height:100%;border:0;display:block}" +
    ".ais-toast{position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:2147483002;background:#1E9E61;color:#fff;border-radius:99px;padding:9px 16px;font:600 13.5px system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.25)}";
  function css() { if (document.getElementById("ais-css")) return; var s = document.createElement("style"); s.id = "ais-css"; s.textContent = CSS; (document.head || document.documentElement).appendChild(s); }
  function toast(m) { css(); var t = document.createElement("div"); t.className = "ais-toast"; t.textContent = m; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2600); }
  // ---- hand-off store (the Studio reads the file from here) ----
  function idb() { return new Promise(function (ok, no) { var r = indexedDB.open("ai-studio", 1); r.onupgradeneeded = function () { r.result.createObjectStore("kv"); }; r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); }; }); }
  function put(k, v) { return idb().then(function (db) { return new Promise(function (ok, no) { var tx = db.transaction("kv", "readwrite"); tx.objectStore("kv").put(v, k); tx.oncomplete = function () { ok(); }; tx.onerror = function () { no(tx.error); }; }); }); }
  // ---- the overlay ----
  var OV = null, ONUSE = null;
  function open(file, opt) {
    opt = opt || {}; css();
    var id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    return put("in:" + id, { file: file, name: file.name || "file", from: toolName(), at: Date.now() }).then(function () {
      close(); ONUSE = opt.onUse || null;
      OV = document.createElement("div"); OV.className = "ais-ov";
      OV.innerHTML = '<iframe title="AI Studio" src="aistudio.html?embed=1&from=' + encodeURIComponent(toolName()) + (opt.ask ? "&ask=" + encodeURIComponent(opt.ask) : "") + "#in=" + id + '"></iframe>';
      document.body.appendChild(OV); document.documentElement.style.overflow = "hidden";
    }).catch(function () { location.href = "aistudio.html"; });
  }
  function close() { if (OV) { OV.remove(); OV = null; document.documentElement.style.overflow = ""; } }
  window.addEventListener("message", function (e) {
    if (e.origin !== location.origin || !e.data || !e.data.ais) return;
    if (e.data.ais === "close") return close();
    if (e.data.ais === "use" && e.data.file) { var f = e.data.file, cb = ONUSE; close(); if (cb) { try { cb(f); } catch (x) { } } toast("✓ Using " + (f.name || "the new file")); }
  });
  // ---- bar ----
  var BAR = null, HIDE = null;
  function bar(file, label, onGo) {
    if (offHere() || !document.body) return; css();
    if (BAR) BAR.remove(); clearTimeout(HIDE);
    BAR = document.createElement("div"); BAR.className = "ais-bar";
    BAR.innerHTML = '<div class="t"><b>' + esc(file.name || "file") + " · " + size(file.size) + "</b><small>" + esc(label) + '</small><button class="no" type="button">Don\'t show in this tool</button></div><button class="go" type="button">✨ AI Studio</button><button class="x" type="button" aria-label="Close">✕</button>';
    document.body.appendChild(BAR); var b = BAR; setTimeout(function () { b.classList.add("on"); }, 20);
    var hide = function () { b.classList.remove("on"); setTimeout(function () { b.remove(); if (BAR === b) BAR = null; }, 350); };
    b.querySelector(".go").onclick = function () { hide(); onGo(); };
    b.querySelector(".x").onclick = hide;
    b.querySelector(".no").onclick = function () { setOff(false); hide(); };
    HIDE = setTimeout(hide, 14000);
  }
  // ---- 1) a file picked in any tool → offer to compress / improve it, then put it back in the same file box ----
  function picked(inp) {
    if (inp.__aisSet) { inp.__aisSet = false; return; }
    if (QUIET || inp.getAttribute("data-ais") === "skip" || inp.hasAttribute("capture") || !inp.files || !inp.files.length) return;
    var files = [].slice.call(inp.files), i = files.findIndex(worth); if (i < 0) return;
    var f = files[i], k = kindOf(f);
    bar(f, k === "image" ? "Make it smaller or better before using it?" : k === "video" ? "Make it a smaller MP4 first?" : "Make it smaller before using it?", function () {
      open(f, { onUse: function (nf) {
        try {
          var dt = new DataTransfer(); files.forEach(function (x, j) { dt.items.add(j === i ? nf : x); });
          inp.__aisSet = true; inp.files = dt.files;
          inp.dispatchEvent(new Event("input", { bubbles: true })); inp.dispatchEvent(new Event("change", { bubbles: true }));
        } catch (e) { toast("Couldn't put it back — save it from the Studio and pick it again"); }
      } });
    });
  }
  try {
    var oc = HTMLInputElement.prototype.click;
    HTMLInputElement.prototype.click = function () { if (this.type === "file" && !this.__aisW) { var me = this; me.__aisW = true; me.addEventListener("change", function () { if (!me.isConnected) picked(me); }, true); } return oc.apply(this, arguments); };   // inputs made in code and never added to the page
  } catch (e) { }
  document.addEventListener("change", function (e) { var t = e.target; if (t && t.tagName === "INPUT" && t.type === "file") picked(t); }, true);
  // ---- 2) a file saved by a tool → offer to make it smaller / convert it ----
  function saved(blob, name) {
    if (OV || !blob || !name) return;
    var f; try { f = new File([blob], name, { type: blob.type || "" }); } catch (e) { return; }
    if (!worth(f)) return;
    bar(f, "Saved. Make it smaller or convert it?", function () { open(f, { ask: "compress" }); });
  }
  try {
    var oa = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () { try { if (this.download && /^blob:/.test(this.href)) { var n = this.download; fetch(this.href).then(function (r) { return r.blob(); }).then(function (b) { saved(b, n); }).catch(function () { }); } } catch (e) { } return oa.apply(this, arguments); };
  } catch (e) { }
  try {   // Android app: files are saved through the app's bridge
    var real = window.AndroidDL;
    if (real && real.save && !real.__ais) {
      var wrap = { __ais: 1, save: function (b64, name, type) { try { if (!OV && b64 && b64.length > 200000) { var bin = atob(b64), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); saved(new Blob([u], { type: type || "" }), name); } } catch (e) { } return real.save(b64, name, type); } };
      for (var k in real) { if (!(k in wrap)) { try { wrap[k] = typeof real[k] === "function" ? real[k].bind(real) : real[k]; } catch (e) { } } }
      window.AndroidDL = wrap; if (window.AndroidDL !== wrap) { /* the app doesn't allow it — saving still works as before */ }
    }
  } catch (e) { }
  window.AIStudio = { open: open, close: close };
})();
