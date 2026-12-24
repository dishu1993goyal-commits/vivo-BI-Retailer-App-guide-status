/* Shared by 🀄 Mandarin Bridge and 🛟 War Room: pictures and files in, answers out — the same on the web portal, in the BI app and in the ✨ bubble.
   MBK.bubble      the ✨ bubble's bridge when the page was opened from it (text + screenshot of the app behind it), else null
   MBK.canvas(x)   File / Blob / data URL → canvas (right way up)      MBK.jpeg(canvas, maxSide, maxChars) → data URL small enough to send
   MBK.pdf(file, { max, side, on })  → [canvas]                        MBK.copy(text) · MBK.wa(text) · MBK.mail(subject, text)
   MBK.go(file, label, hash)  opens another BI tool from wherever this page runs      MBK.give(key, data) / MBK.take(key)  hands work over to it
   MBK.drop(el, fn) drag & drop + Ctrl+V      MBK.lib(src, test) */
(function (W) {
  "use strict";
  var K = W.MBK = {}, LB = {};
  try { K.bubble = W.BIVchat && W.BIVchat.getText ? W.BIVchat : null; } catch (e) { K.bubble = null; }
  K.sheet = /[?&]sheet=1/.test(location.search) && !!K.bubble;
  // files the person sent here from another app with the phone's own Share / "Open with" list
  K.shared = function () { try { return JSON.parse((K.bubble && K.bubble.getFiles && K.bubble.getFiles()) || "[]").filter(function (f) { return f.b64; }).map(function (f) { var b = atob(f.b64), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new File([u], f.name || "file", { type: f.mime || "" }); }); } catch (e) { return []; } };
  // 🀄 the English laid over the other app itself (BI app 11.5+, opened from the ✨ bubble)
  K.canLive = function () { try { return !!(K.bubble && K.bubble.canLive && K.bubble.canLive()); } catch (e) { return false; } };
  K.lib = function (src, test) { if (test && test()) return Promise.resolve(); return LB[src] || (LB[src] = new Promise(function (res, rej) { var s = document.createElement("script"); s.src = src; s.onload = function () { res(); }; s.onerror = function () { delete LB[src]; rej(new Error("A part of this page couldn't be loaded — check the internet connection and try again.")); }; document.head.appendChild(s); })); };
  K.canvas = function (x) {
    return new Promise(function (res, rej) {
      if (x && x.getContext) return res(x); var u = typeof x === "string" ? x : URL.createObjectURL(x), im = new Image();
      im.onload = function () { var w = im.naturalWidth, h = im.naturalHeight, k = Math.min(1, 4200 / Math.max(w, h), Math.sqrt(12e6 / (w * h))), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); var g = c.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = "high"; g.drawImage(im, 0, 0, c.width, c.height); if (typeof x !== "string") URL.revokeObjectURL(u); res(c); };
      im.onerror = function () { if (typeof x !== "string") URL.revokeObjectURL(u); rej(new Error(/hei[cf]/i.test((x && (x.name || "") + (x.type || "")) || "") ? "HEIC photos can't be opened here. Set the camera to JPG, or take a screenshot of the photo." : "This picture can't be opened.")); }; im.src = u;
    });
  };
  K.fit = function (c, max) { var k = Math.min(1, max / Math.max(c.width, c.height)); if (k >= 1) return c; var d = document.createElement("canvas"); d.width = Math.round(c.width * k); d.height = Math.round(c.height * k); var g = d.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(c, 0, 0, d.width, d.height); return d; };
  K.jpeg = function (c, max, chars) { var m = max || 2000, q = 0.86, u = ""; for (var i = 0; i < 8; i++) { u = K.fit(c, m).toDataURL("image/jpeg", q); if (u.length <= (chars || 2.4e6)) return u; if (q > 0.62) q -= 0.12; else m *= 0.8; } return u; };
  K.pdf = function (file, o) {
    o = o || {}; return K.lib("/vendor/pdf.js", function () { return W.pdfjsLib; }).then(function () { W.pdfjsLib.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.js"; return file.arrayBuffer ? file.arrayBuffer() : file; }).then(function (b) { return W.pdfjsLib.getDocument({ data: b, isEvalSupported: false }).promise; }).then(function (pdf) {
      var L = [], n = Math.min(pdf.numPages, o.max || 15), p = Promise.resolve(); L.total = pdf.numPages;
      for (var i = 1; i <= n; i++) (function (i) { p = p.then(function () { if (o.on) o.on(i, n); return pdf.getPage(i); }).then(function (pg) { var v0 = pg.getViewport({ scale: 1 }), v = pg.getViewport({ scale: Math.min(3, (o.side || 1700) / Math.max(v0.width, v0.height)) }), c = document.createElement("canvas"); c.width = Math.round(v.width); c.height = Math.round(v.height); var g = c.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); return pg.render({ canvasContext: g, viewport: v }).promise.then(function () { L.push(c); }); }); })(i);
      return p.then(function () { return L; });
    }, function (e) { throw new Error(/password/i.test((e && e.name) + (e && e.message)) ? "This PDF has a password. Open it, save a copy without the password, and add that." : "This PDF can't be opened."); });
  };
  K.copy = function (t) {
    t = String(t == null ? "" : t); try { if (K.bubble && K.bubble.copy) { K.bubble.copy(t); return Promise.resolve(true); } } catch (e) { }
    var old = function () { var a = document.createElement("textarea"); a.value = t; a.style.cssText = "position:fixed;left:-9999px;top:0"; document.body.appendChild(a); a.select(); a.setSelectionRange(0, t.length); var ok = false; try { ok = document.execCommand("copy"); } catch (e) { } a.remove(); return ok; };
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).then(function () { return true; }, old); return Promise.resolve(old());
  };
  var openUrl = function (u) { var a = document.createElement("a"); a.href = u; a.target = "_blank"; a.rel = "noopener"; document.body.appendChild(a); a.click(); a.remove(); };
  K.wa = function (t) { openUrl("https://api.whatsapp.com/send?text=" + encodeURIComponent(t)); };
  K.mail = function (s, t, to) { openUrl("mailto:" + (to || "") + "?subject=" + encodeURIComponent(s || "") + "&body=" + encodeURIComponent(String(t || "").replace(/\n/g, "\r\n"))); };
  K.go = function (file, label, hash) {
    hash = hash ? "#" + String(hash).replace(/^#/, "") : "";
    try { if (K.bubble && K.bubble.openBI) { K.bubble.openBI(file + hash); return; } } catch (e) { }
    try { if (W.BIApp && W.BIApp.openTool) { W.BIApp.openTool(file, label || "", hash || "#list"); return; } } catch (e) { }
    try { if (W.parent !== W) { W.parent.postMessage({ biOpen: { file: file, title: label || "", hash: hash || "#list" } }, location.origin); return; } } catch (e) { }
    location.href = "/" + file + "?v=" + Date.now() + hash;
  };
  K.give = function (key, data) { var d = Object.assign({ t: Date.now() }, data); try { localStorage.setItem(key, JSON.stringify(d)); return true; } catch (e) { try { d.imgs = (d.imgs || []).slice(0, 1).filter(function (u) { return u.length < 1.2e6; }); localStorage.setItem(key, JSON.stringify(d)); return true; } catch (e2) { try { d.imgs = []; localStorage.setItem(key, JSON.stringify(d)); return true; } catch (e3) { return false; } } } };
  K.take = function (key) { try { var v = JSON.parse(localStorage.getItem(key) || "null"); localStorage.removeItem(key); return v && Date.now() - v.t < 10 * 60e3 ? v : null; } catch (e) { return null; } };
  K.drop = function (el, fn) {
    var over = function (on) { el.classList.toggle("over", on); };
    el.addEventListener("dragover", function (e) { e.preventDefault(); over(true); }); el.addEventListener("dragleave", function () { over(false); }); el.addEventListener("drop", function (e) { e.preventDefault(); over(false); var f = [].slice.call((e.dataTransfer && e.dataTransfer.files) || []); if (f.length) fn(f); });
  };
  K.onPaste = function (fn) { document.addEventListener("paste", function (e) { var f = [].slice.call((e.clipboardData && e.clipboardData.items) || []).filter(function (i) { return i.kind === "file"; }).map(function (i) { return i.getAsFile(); }).filter(Boolean); if (f.length) { e.preventDefault(); fn(f); } }); };
  K.clip = function () {   // 📋 button: a picture (or text) from the clipboard, where the browser allows it
    if (!navigator.clipboard) return Promise.resolve(null);
    var txt = function () { return navigator.clipboard.readText ? navigator.clipboard.readText().then(function (t) { return t ? { text: t } : null; }, function () { return null; }) : null; };
    if (!navigator.clipboard.read) return Promise.resolve(txt());
    return navigator.clipboard.read().then(function (L) { for (var i = 0; i < L.length; i++) { var t = L[i].types.filter(function (x) { return /^image\//.test(x); })[0]; if (t) return L[i].getType(t).then(function (b) { return { files: [new File([b], "pasted." + t.split("/")[1], { type: t })] }; }); } return txt(); }, txt);
  };
  K.ago = function (t) { var s = (Date.now() - t) / 1000; if (s < 60) return "just now"; if (s < 3600) return Math.round(s / 60) + " min ago"; if (s < 86400) return Math.round(s / 3600) + " h ago"; return new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: s > 300 * 86400 ? "numeric" : undefined }); };
})(window);
