  // ===================== one file: tabs per kind =====================
  var TABS = {
    image: [["compress", "🗜️ Compress"], ["fix", "✨ Improve"], ["crop", "✂️ Crop & resize"], ["aiphoto", "🤖 AI photo"], ["convert", "🔁 Convert"]],
    heic: [["heic", "ℹ️ HEIC photo"]],
    pdf: [["compress", "🗜️ Compress"], ["pages", "📑 Pages"], ["convert", "🔁 Convert"], ["scan", "🧽 Clean scan"]],
    docx: [["compress", "🗜️ Compress"], ["aiword", "🤖 AI rewrite"], ["convert", "🔁 Convert"]],
    xlsx: [["compress", "🗜️ Compress"], ["clean", "🧹 Clean & format"], ["explain", "🤖 AI summary"], ["convert", "🔁 Convert"]],
    sheet: [["clean", "🧹 Clean & format"], ["explain", "🤖 AI summary"], ["convert", "🔁 Convert"]],
    pptx: [["compress", "🗜️ Compress"], ["aideck", "🤖 AI redesign"], ["convert", "🔁 Convert"]],
    video: [["compress", "🗜️ Compress"], ["trim", "✂️ Trim & edit"], ["frame", "🖼️ Save a frame"]],
    oldoffice: [["old", "ℹ️ Old Office file"]], audio: [["other", "ℹ️ Audio"]], other: [["other", "🗜️ Zip it"]],
  };
  var W = {};   // the open file's working state
  function openFile(f, tab) {
    CUR = f; FILES = [f]; W = { kind: AIS.kindOf(f) };
    VIEW.innerHTML = ""; VIEW.appendChild(back());
    var card = h('<div class="card"><div class="fh"><div class="ico">' + iconOf(W.kind) + '</div><div class="nm"><b>' + esc(f.name) + "</b><small>" + FS(f.size) + " · " + esc({ image: "photo", pdf: "PDF", docx: "Word", xlsx: "Excel", sheet: "sheet", pptx: "PowerPoint", video: "video", heic: "HEIC photo", oldoffice: "old Office file", audio: "audio" }[W.kind] || "file") + '</small></div><button class="btn ghost sm" id="chg">Change</button></div><div class="tabs" id="tabs"></div></div>');
    VIEW.appendChild(card);
    card.querySelector("#chg").onclick = function () { pickFile("", true).then(function (fs) { if (fs.length) addFiles(fs); }); };
    if (W.kind === "image") { var u = URL.createObjectURL(f); card.querySelector(".ico").innerHTML = '<img src="' + u + '" alt="">'; }
    var body = h('<div id="tbody"></div>'); VIEW.appendChild(body);
    var tabs = TABS[W.kind] || TABS.other, tb = card.querySelector("#tabs");
    var pick = function (id) { [].forEach.call(tb.children, function (b) { b.className = b.getAttribute("data-t") === id ? "on" : ""; }); body.innerHTML = ""; TOOL[id](body, f); tl(W.kind + ":" + id); };
    tabs.forEach(function (t) { var b = h('<button data-t="' + t[0] + '">' + t[1] + "</button>"); b.onclick = function () { pick(t[0]); }; tb.appendChild(b); });
    var first = tabs.some(function (t) { return t[0] === tab; }) ? tab : tabs[0][0];
    pick(first);
  }
  var TOOL = {};

  // ---------- 🗜️ Compress (every kind) ----------
  var TGT = {
    image: [["good", "Best look, smaller"], [300 * 1024, "≈ 300 KB (WhatsApp)"], [1048576, "≤ 1 MB"], [500 * 1024, "≤ 500 KB"], [200 * 1024, "≤ 200 KB"], [100 * 1024, "≤ 100 KB"], ["custom", "Custom size"]],
    doc: [["good", "Recommended"], [10485760, "≤ 10 MB (email)"], [5242880, "≤ 5 MB"], [2097152, "≤ 2 MB (portals / vWork)"], [1048576, "≤ 1 MB"], [512000, "≤ 500 KB"], ["custom", "Custom size"], ["lossless", "No quality change"]],
    video: [["good", "Good quality, smaller"], [16 * 1048576, "≤ 16 MB (WhatsApp)"], [10485760, "≤ 10 MB (email)"], [5242880, "≤ 5 MB"], [2097152, "≤ 2 MB"], ["custom", "Custom size"]],
  };
  function targetPicker(box, kind, size, onChange) {
    var list = TGT[kind], val = "good";
    box.appendChild(h('<label class="lb">Size you need</label>'));
    var cust = h('<div class="row" style="margin-top:6px;display:none"><input class="in" id="tv" type="number" min="1" step="any" style="width:120px" placeholder="e.g. 800"><select class="in" id="tu" style="width:auto"><option value="1024">KB</option><option value="1048576">MB</option></select></div>');
    chips(box, list.filter(function (x) { return typeof x[0] !== "number" || x[0] < size; }), val, function (v) { val = v; cust.style.display = v === "custom" ? "flex" : "none"; onChange(); });
    box.appendChild(cust);
    cust.querySelector("#tv").oninput = onChange; cust.querySelector("#tu").onchange = onChange;
    return function () { if (val === "custom") { var n = parseFloat(cust.querySelector("#tv").value); return n > 0 ? { target: Math.round(n * +cust.querySelector("#tu").value) } : { bad: true }; } return typeof val === "number" ? { target: val } : { mode: val }; };
  }
  TOOL.compress = function (box, f) {
    var kind = W.kind === "image" ? "image" : W.kind === "video" ? "video" : "doc";
    if (kind === "video") return videoCompress(box, f);
    var c = h('<div class="card"><h3>🗜️ Make it smaller</h3><div class="sub">' + (kind === "image" ? "Pick a size — I find the best quality that fits and show how alike it looks." : W.kind === "pdf" ? "Photos inside the PDF are made smaller; text, tables and drawings stay sharp and selectable." : "Photos inside the file are made smaller; text, tables and charts are not touched.") + "</div></div>");
    box.appendChild(c);
    var get = targetPicker(c, kind, f.size, function () { });
    var opt = h('<div></div>'); c.appendChild(opt);
    if (kind === "image") opt.innerHTML = '<div class="g2"><div><label class="lb">Format</label><select class="in" id="fmt"><option value="auto">Auto (JPG for photos, PNG if see-through)</option><option value="image/jpeg">JPG — works everywhere</option><option value="image/webp">WebP — smallest (newer apps)</option><option value="image/png">PNG — no quality loss</option></select></div><div><label class="lb">Largest side</label><select class="in" id="mx"><option value="0">Keep pixels if possible</option><option value="2560">2560 px</option><option value="1920">1920 px (Full HD)</option><option value="1280">1280 px</option><option value="1080">1080 px (social)</option><option value="800">800 px</option></select></div></div>';
    var go1 = h('<button class="btn pri block" style="margin-top:12px">🗜️ Compress</button>'); c.appendChild(go1);
    var out = h("<div></div>"); c.appendChild(out);
    c.appendChild(h('<div class="hint">“No quality loss at any size” isn\'t possible for any file — below a certain size pictures get softer. I always pick the highest quality that fits the size you choose, and tell you if a size can\'t be reached.</div>'));
    go1.onclick = function () {
      var t = get(); if (t.bad) return toast("Type the size you need");
      out.innerHTML = ""; go1.disabled = true; var pb = pbar(out, "Starting…");
      var run = kind === "image" ? compressImage(f, t, pb, opt) : compressDoc(f, t, pb);
      run.then(function (R) { pb.done(); if (R) showResult(out, R); }).catch(function (e) { pb.done(); errBox(out, e); }).then(function () { go1.disabled = false; });
    };
  };
  function compressImage(f, t, pb, opt) {
    return AIS.image.load(f).then(function (hd) {
      var fmt = opt.querySelector("#fmt").value, mx = +opt.querySelector("#mx").value || 0;
      if (fmt === "auto") fmt = hd.alpha ? "image/png" : "image/jpeg";
      var o = { mime: fmt, target: t.target || 0, maxSide: mx || (t.mode === "good" ? 2560 : 0) || undefined, q: t.mode === "good" ? 0.8 : undefined };
      if (fmt === "image/png" && t.target && hd.alpha) o.mime = "image/png";
      pb.set(0.2, "Finding the best quality for this size…");
      return AIS.image.fit(hd, o, function (n) { pb.set(Math.min(0.9, 0.2 + n * 0.06)); }).then(function (r) {
        pb.set(0.95, "Checking how alike it looks…");
        return AIS.similarity(hd.src, hd.w, hd.h, r.blob).catch(function () { return null; }).then(function (qs) {
          var ext = r.blob.type === "image/png" ? "png" : r.blob.type === "image/webp" ? "webp" : "jpg";
          var R = { blob: r.blob, name: AIS.baseName(f.name) + "_" + (r.w + "x" + r.h) + "." + ext, before: f.size, quality: qs, warn: !r.fits, note: (!r.fits ? "This is the smallest I could make at acceptable quality — " + FS(r.blob.size) + ". " : "") + r.w + " × " + r.h + " px" + (r.q ? ", quality " + Math.round(r.q * 100) + "%" : "") + (r.w < hd.w ? " (was " + hd.w + " × " + hd.h + ")" : "") + (fmt === "image/png" && t.target && !r.fits ? ". PNG keeps every pixel — choose JPG or WebP for a much smaller file." : "") };
          R.extra = function (row) { var b = h('<button class="btn ghost sm">👁 Compare</button>'); b.onclick = function () { b.remove(); compare(row.parentNode, f, r.blob); }; row.appendChild(b); };
          return R;
        });
      });
    });
  }
  function compare(box, a, b) {
    var ua = URL.createObjectURL(a), ub = URL.createObjectURL(b);
    var el = h('<div class="cmp"><img src="' + ua + '" alt=""><div class="top" style="width:50%"><img src="' + ub + '" alt=""></div><div class="ln" style="left:50%"></div><span class="lab" style="left:8px">New</span><span class="lab" style="right:8px">Original</span></div>');
    box.appendChild(el);
    var top = el.querySelector(".top"), ln = el.querySelector(".ln"), img2 = top.querySelector("img");
    var fit = function () { img2.style.width = el.clientWidth + "px"; img2.style.height = "auto"; }; setTimeout(fit, 50); window.addEventListener("resize", fit);
    var mv = function (x) { var r = el.getBoundingClientRect(), p = Math.max(0, Math.min(1, (x - r.left) / r.width)); top.style.width = p * 100 + "%"; ln.style.left = p * 100 + "%"; };
    el.addEventListener("pointerdown", function (e) { mv(e.clientX); el.setPointerCapture(e.pointerId); el.onpointermove = function (ev) { mv(ev.clientX); }; });
    el.addEventListener("pointerup", function () { el.onpointermove = null; });
    box.appendChild(h('<div class="hint">Drag the line. Pinch / zoom the screen to look at small details.</div>'));
  }
  function compressDoc(f, t, pb) {
    var isPdf = W.kind === "pdf";
    return need(isPdf ? "pdflib" : "zip").then(function () { return readBytes(f); }).then(function (bytes) {
      var o = { target: t.target || 0, lossless: t.mode === "lossless", onProgress: function (p, m) { pb.set(p, m); } };
      return (isPdf ? AIS.pdf.shrink(bytes, o) : AIS.office.shrink(bytes, o)).then(function (r) {
        var ext = f.name.split(".").pop().toLowerCase(), blob = new Blob([r.bytes], { type: mimeOf(f.name) });
        var note = r.level >= 0 ? (r.imgs + " picture" + (r.imgs === 1 ? "" : "s") + " made smaller (" + AIS.levelName(r.level) + ")") : (t.mode === "lossless" ? "Repacked without changing any picture or text" : "Only lossless repacking was needed");
        if (r.skipped) note += " · " + r.skipped + " picture" + (r.skipped === 1 ? "" : "s") + " left as they were";
        if (r.note) note += ". " + r.note;
        if (blob.size >= f.size && !t.target) note = "This file is already as small as it gets without losing quality. " + note;
        var R = { blob: blob.size < f.size ? blob : f, name: AIS.baseName(f.name) + "_small." + ext, before: f.size, note: note, warn: !r.fits || blob.size >= f.size };
        if (isPdf && !r.fits) R.extra = function (row) { var b = h('<button class="btn sec sm">🧱 Flatten pages to pictures</button>'); b.onclick = function () { b.disabled = true; var pb2 = pbar(row.parentNode, "Turning pages into pictures…"); flattenPdf(bytes, t.target, pb2).then(function (R2) { pb2.done(); showResult(row.parentNode.parentNode, R2); }).catch(function (e) { pb2.done(); errBox(row.parentNode, e); }); }; row.appendChild(b); };
        return R;
      });
    });
  }
  // a PDF whose size is mostly text / vectors: draw every page as a picture (text is no longer selectable)
  function pdfDoc(bytes) { return need("pdfjs").then(function () { return pdfjsLib.getDocument({ data: bytes.slice() }).promise; }); }
  function renderPage(doc, n, scale) { return doc.getPage(n).then(function (pg) { var vp = pg.getViewport({ scale: scale }), c = document.createElement("canvas"); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height); var g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); return pg.render({ canvasContext: g, viewport: vp }).promise.then(function () { var base = pg.getViewport({ scale: 1 }); return { c: c, w: base.width, h: base.height }; }); }); }
  function flattenPdf(bytes, target, pb, levels, mapCanvas) {
    var L = levels || [[150, 0.8], [130, 0.72], [110, 0.66], [96, 0.6], [84, 0.55], [72, 0.5], [60, 0.45]];
    return Promise.all([pdfDoc(bytes), need("pdflib")]).then(function (x) {
      var doc = x[0], n = doc.numPages; if (n > 200) throw new Error("This PDF has " + n + " pages — split it first (PDF tools), then flatten each part.");
      var make = function (li) {
        var out, k = 0, lv = L[li];
        return PDFLib.PDFDocument.create().then(function (d) { out = d; var step = function () {
          if (k >= n) return out.save().then(function (b) { return { bytes: b, size: b.length }; });
          k++; pb.set(Math.min(0.97, (k / n)), "Page " + k + " of " + n + " at " + lv[0] + " dpi…");
          return renderPage(doc, k, lv[0] / 72).then(function (r) { var c = mapCanvas ? mapCanvas(r.c) : r.c; return AIS.toBlob(c, "image/jpeg", lv[1]).then(function (b) { return b.arrayBuffer(); }).then(function (ab) { return out.embedJpg(ab); }).then(function (img) { out.addPage([r.w, r.h]).drawImage(img, { x: 0, y: 0, width: r.w, height: r.h }); return step(); }); });
        }; return step(); });
      };
      return AIS.searchLevels(L.length, make, target || 0).then(function (r) {
        return { blob: new Blob([r.bytes], { type: "application/pdf" }), name: "flattened.pdf", before: bytes.length, warn: !r.fits, note: "Pages are now pictures at " + L[r.level][0] + " dpi — text can't be selected or searched any more." + (r.fits ? "" : " Even at the lowest setting it is " + FS(r.size) + "; split the PDF into parts.") };
      });
    });
  }

  // ---------- 🖼️ photos: improve, crop, AI, convert ----------
  function photoState(f) { if (W.ph) return Promise.resolve(W.ph); return AIS.image.load(f).then(function (hd) { var c = AIS.drawScaled(hd.src, hd.w, hd.h, hd.w, hd.h); W.ph = { c: c, w: hd.w, h: hd.h, alpha: hd.alpha, hist: [] }; return W.ph; }); }
  function canvasOf(c) { if (c instanceof HTMLCanvasElement) return c; var x = document.createElement("canvas"); x.width = c.width; x.height = c.height; x.getContext("2d").drawImage(c, 0, 0); return x; }
  function setPhoto(nc) { W.ph.hist.push(W.ph.c); if (W.ph.hist.length > 8) W.ph.hist.shift(); W.ph.c = nc; W.ph.w = nc.width; W.ph.h = nc.height; }
  function photoSave(box, label) {   // after a change: save as a new photo
    var row = h('<div class="row" style="margin-top:10px"></div>');
    var b = h('<button class="btn pri sm">💾 ' + esc(label || "Save this photo") + "</button>"); b.onclick = function () {
      var fmt = W.ph.alpha ? "image/png" : "image/jpeg"; AIS.toBlob(W.ph.c, fmt, 0.9).then(function (bl) { var o = box.querySelector(".resbox") || box.appendChild(h('<div class="resbox"></div>')); o.innerHTML = ""; showResult(o, { blob: bl, name: AIS.baseName(CUR.name) + "_edited." + (fmt === "image/png" ? "png" : "jpg"), before: CUR.size, note: W.ph.w + " × " + W.ph.h + " px" }); });
    };
    var u = h('<button class="btn ghost sm">↶ Undo</button>'); u.onclick = function () { if (!W.ph.hist.length) return toast("Nothing to undo"); W.ph.c = W.ph.hist.pop(); W.ph.w = W.ph.c.width; W.ph.h = W.ph.c.height; box.dispatchEvent(new Event("redraw")); };
    row.appendChild(b); row.appendChild(u); box.appendChild(row);
  }
  function preview(c, maxW) { var k = Math.min(1, (maxW || 1100) / Math.max(c.width, c.height)), p = AIS.drawScaled(c, c.width, c.height, Math.max(1, Math.round(c.width * k)), Math.max(1, Math.round(c.height * k))); return canvasOf(p); }
  TOOL.fix = function (box, f) {
    var c = h('<div class="card"><h3>✨ Improve the photo</h3><div class="sub">One tap fixes, or fine-tune with the sliders. Tap and hold the photo to see the original.</div><div class="chips" id="pre"></div><div id="sls"></div><div id="pv"></div></div>');
    box.appendChild(c);
    photoState(f).then(function (P) {
      var o = { auto: false, bright: 0, contrast: 0, sat: 0, warm: 0, sharp: 0, denoise: 0, preset: "" }, small = preview(P.c, 900), shown = null;
      var PRE = [["auto", "🪄 Auto fix", { auto: true, sat: 8, sharp: 20 }], ["vivid", "🌈 Vivid", { auto: true, contrast: 10, sat: 30, sharp: 25 }], ["bright", "☀️ Brighter", { bright: 14, contrast: 6 }], ["soft", "🙂 Portrait soft", { auto: true, denoise: 60, warm: 6, sat: 6 }], ["sharp", "🔍 Sharper", { sharp: 55 }], ["scan", "📄 Document scan (B/W)", { preset: "scan" }], ["scanc", "🧾 Document scan (colour)", { preset: "scan", color: true }], ["none", "↺ Reset", {}]];
      var pv = c.querySelector("#pv"), cv = document.createElement("canvas"); cv.className = "pv"; pv.appendChild(cv);
      var draw = function () { shown = AIS.image.enhance(small, small.width, small.height, o); cv.width = shown.width; cv.height = shown.height; cv.getContext("2d").drawImage(shown, 0, 0); };
      var SL = [["bright", "Brightness", -50, 50], ["contrast", "Contrast", -50, 60], ["sat", "Colour", -60, 80], ["warm", "Warmth", -40, 40], ["sharp", "Sharpness", 0, 100], ["denoise", "Smooth noise", 0, 100]], inputs = {};
      var sls = c.querySelector("#sls");
      SL.forEach(function (s) { var r = h('<div class="sl"><label>' + s[1] + '</label><input type="range" min="' + s[2] + '" max="' + s[3] + '" value="0"><span>0</span></div>'); var i = r.querySelector("input"); i.oninput = function () { o[s[0]] = +i.value; r.querySelector("span").textContent = i.value; o.preset = ""; draw(); }; inputs[s[0]] = r; sls.appendChild(r); });
      PRE.forEach(function (p) { var b = h('<button type="button">' + p[1] + "</button>"); b.onclick = function () { o = Object.assign({ auto: false, bright: 0, contrast: 0, sat: 0, warm: 0, sharp: 0, denoise: 0, preset: "", color: false }, p[2]); SL.forEach(function (s) { inputs[s[0]].querySelector("input").value = o[s[0]] || 0; inputs[s[0]].querySelector("span").textContent = o[s[0]] || 0; }); draw(); }; c.querySelector("#pre").appendChild(b); });
      cv.addEventListener("pointerdown", function () { cv.getContext("2d").drawImage(small, 0, 0, cv.width, cv.height); });
      ["pointerup", "pointerleave", "pointercancel"].forEach(function (e) { cv.addEventListener(e, function () { if (shown) cv.getContext("2d").drawImage(shown, 0, 0); }); });
      draw();
      var ap = h('<button class="btn pri block" style="margin-top:10px">✅ Apply to the full photo</button>'); c.appendChild(ap);
      ap.onclick = function () { ap.disabled = true; ap.textContent = "Working on the full photo…"; setTimeout(function () { setPhoto(canvasOf(AIS.image.enhance(P.c, P.w, P.h, o))); small = preview(P.c, 900); o = { auto: false, bright: 0, contrast: 0, sat: 0, warm: 0, sharp: 0, denoise: 0, preset: "" }; draw(); ap.disabled = false; ap.textContent = "✅ Apply to the full photo"; toast("Applied — save it, or go to Compress"); }, 30); };
      photoSave(c, "Save improved photo");
      c.addEventListener("redraw", function () { small = preview(P.c, 900); draw(); });
    }).catch(function (e) { errBox(c, e); });
  };
  TOOL.crop = function (box, f) {
    var c = h('<div class="card"><h3>✂️ Crop, rotate & resize</h3><div class="sub">Drag the box to move it, drag its corner to change the size.</div><div class="chips" id="asp"></div><div class="row" style="margin-top:4px"><button class="btn ghost sm" id="rl">⟲ Rotate left</button><button class="btn ghost sm" id="rr">⟳ Rotate right</button><button class="btn ghost sm" id="fl">⇋ Flip</button></div><div id="st" style="position:relative;margin-top:10px;touch-action:none"></div><div class="g2"><div><label class="lb">Width (px)</label><input class="in" id="w" type="number"></div><div><label class="lb">Height (px)</label><input class="in" id="h" type="number" disabled></div></div></div>');
    box.appendChild(c);
    photoState(f).then(function (P) {
      var st = c.querySelector("#st"), cv = document.createElement("canvas"), sel = { x: 0, y: 0, w: 1, h: 1 }, asp = 0, small;
      cv.style.cssText = "max-width:100%;display:block;margin:0 auto;border-radius:8px;touch-action:none"; st.appendChild(cv);
      var redraw = function () {
        small = preview(P.c, 1000); cv.width = small.width; cv.height = small.height; var g = cv.getContext("2d"); g.drawImage(small, 0, 0);
        var x = sel.x * cv.width, y = sel.y * cv.height, w = sel.w * cv.width, hh = sel.h * cv.height;
        g.fillStyle = "rgba(10,12,30,.55)"; g.fillRect(0, 0, cv.width, y); g.fillRect(0, y + hh, cv.width, cv.height - y - hh); g.fillRect(0, y, x, hh); g.fillRect(x + w, y, cv.width - x - w, hh);
        g.strokeStyle = "#fff"; g.lineWidth = Math.max(2, cv.width / 400); g.strokeRect(x, y, w, hh); g.setLineDash([6, 6]); g.beginPath(); for (var i = 1; i < 3; i++) { g.moveTo(x + w * i / 3, y); g.lineTo(x + w * i / 3, y + hh); g.moveTo(x, y + hh * i / 3); g.lineTo(x + w, y + hh * i / 3); } g.stroke(); g.setLineDash([]);
        var r = Math.max(10, cv.width / 45); g.fillStyle = "#4D5BF9"; g.beginPath(); g.arc(x + w, y + hh, r, 0, 7); g.fill(); g.strokeStyle = "#fff"; g.stroke();
        var cw = Math.round(sel.w * P.w), ch = Math.round(sel.h * P.h); c.querySelector("#w").value = cw; c.querySelector("#h").value = ch;
      };
      var setAsp = function (a) { asp = a; if (!a) { redraw(); return; } var ar = a * P.h / P.w; var w = 0.9, hh = w / ar; if (hh > 0.9) { hh = 0.9; w = hh * ar; } sel = { x: (1 - w) / 2, y: (1 - hh) / 2, w: w, h: hh }; redraw(); };
      chips(c.querySelector("#asp"), [[0, "Free"], [1, "1:1"], [4 / 5, "4:5 post"], [9 / 16, "9:16 status"], [16 / 9, "16:9 slide"], [210 / 297, "A4"], [3 / 2, "3:2"]], 0, setAsp);
      var mode = null, start = null;
      var pos = function (e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; };
      cv.addEventListener("pointerdown", function (e) { var p = pos(e); start = { p: p, s: Object.assign({}, sel) }; var rr = 0.06; mode = Math.abs(p.x - sel.x - sel.w) < rr && Math.abs(p.y - sel.y - sel.h) < rr ? "rs" : p.x > sel.x && p.x < sel.x + sel.w && p.y > sel.y && p.y < sel.y + sel.h ? "mv" : null; if (mode) cv.setPointerCapture(e.pointerId); });
      cv.addEventListener("pointermove", function (e) { if (!mode) return; var p = pos(e), dx = p.x - start.p.x, dy = p.y - start.p.y, s = start.s;
        if (mode === "mv") { sel.x = Math.max(0, Math.min(1 - s.w, s.x + dx)); sel.y = Math.max(0, Math.min(1 - s.h, s.y + dy)); }
        else { var w = Math.max(0.05, Math.min(1 - s.x, s.w + dx)), hh = Math.max(0.05, Math.min(1 - s.y, s.h + dy)); if (asp) { var ar = asp * P.h / P.w; hh = w / ar; if (s.y + hh > 1) { hh = 1 - s.y; w = hh * ar; } } sel.w = w; sel.h = hh; }
        redraw(); });
      cv.addEventListener("pointerup", function () { mode = null; });
      var rot = function (dir) { var n = document.createElement("canvas"); n.width = P.h; n.height = P.w; var g = n.getContext("2d"); g.translate(n.width / 2, n.height / 2); g.rotate(dir * Math.PI / 2); g.drawImage(P.c, -P.w / 2, -P.h / 2); setPhoto(n); sel = { x: 0, y: 0, w: 1, h: 1 }; redraw(); };
      c.querySelector("#rl").onclick = function () { rot(-1); }; c.querySelector("#rr").onclick = function () { rot(1); };
      c.querySelector("#fl").onclick = function () { var n = document.createElement("canvas"); n.width = P.w; n.height = P.h; var g = n.getContext("2d"); g.translate(P.w, 0); g.scale(-1, 1); g.drawImage(P.c, 0, 0); setPhoto(n); redraw(); };
      c.querySelector("#w").oninput = function () { var v = +this.value; c.querySelector("#h").value = v ? Math.round(v * sel.h * P.h / (sel.w * P.w)) : ""; };
      var ap = h('<button class="btn pri block" style="margin-top:10px">✅ Crop & resize</button>'); c.appendChild(ap);
      ap.onclick = function () { var sx = Math.round(sel.x * P.w), sy = Math.round(sel.y * P.h), sw = Math.max(1, Math.round(sel.w * P.w)), sh = Math.max(1, Math.round(sel.h * P.h)), tw = Math.max(1, Math.min(12000, +c.querySelector("#w").value || sw)), th = Math.max(1, Math.round(tw * sh / sw)); var tmp = document.createElement("canvas"); tmp.width = sw; tmp.height = sh; tmp.getContext("2d").drawImage(P.c, sx, sy, sw, sh, 0, 0, sw, sh); setPhoto(canvasOf(AIS.drawScaled(tmp, sw, sh, tw, th))); sel = { x: 0, y: 0, w: 1, h: 1 }; redraw(); toast("Done — " + tw + " × " + th + " px"); };
      photoSave(c, "Save this photo");
      c.addEventListener("redraw", function () { sel = { x: 0, y: 0, w: 1, h: 1 }; redraw(); });
      redraw();
    }).catch(function (e) { errBox(c, e); });
  };
  var AIPH = [["enhance", "🪄 Enhance"], ["product", "📱 Product on white studio"], ["white", "⬜ Plain white background"], ["restore", "🧼 Restore old / blurred"], ["studio", "💼 Professional look"], ["poster", "📣 Poster base (space for text)"], ["custom", "✍️ My instruction"]];
  TOOL.aiphoto = function (box, f) {
    var c = h('<div class="card"><h3>🤖 AI photo edit</h3><div class="sub">The AI re-draws the photo. Check faces, logos and text in the result before you use it.</div><div id="m"></div><textarea class="in" id="note" placeholder="Optional: what to change, e.g. “make the shop board brighter, keep the people as they are”" style="min-height:60px"></textarea><label class="cbx"><input type="checkbox" id="ok"> Everyone shown in this photo is OK with it being edited, and it isn\'t used to mislead anyone</label><button class="btn pri block" id="go" style="margin-top:10px">🤖 Edit with AI</button><div id="out"></div></div>');
    box.appendChild(c);
    var mode = "enhance"; chips(c.querySelector("#m"), AIPH, mode, function (v) { mode = v; });
    aiStatus().then(function (s) { if (!s.img) c.querySelector("#out").appendChild(h('<div class="hint" style="color:#9A5B00">⚠️ AI photo editing needs a Google Gemini key with picture access. An admin can add it in 🔀 AI Router. The other tabs (Improve, Crop, Compress) work without AI.</div>')); });
    c.querySelector("#go").onclick = function () {
      if (!c.querySelector("#ok").checked) return toast("Tick the box first");
      var note = c.querySelector("#note").value.trim(); if (mode === "custom" && !note) return toast("Write what to change");
      var out = c.querySelector("#out"), btn = c.querySelector("#go"); out.innerHTML = ""; btn.disabled = true; var pb = pbar(out, "Sending the photo to the AI…");
      photoState(f).then(function (P) { var s = preview(P.c, 1536); return AIS.toBlob(s, "image/jpeg", 0.9); }).then(function (b) { return new Promise(function (ok) { var fr = new FileReader(); fr.onload = function () { ok(fr.result); }; fr.readAsDataURL(b); }); })
        .then(function (d) { return aiJob({ action: "ais-img", img: d, mode: mode, note: note }, function (s) { pb.set(Math.min(0.92, 0.1 + s / 90), "The AI is working on the photo… " + s + " s"); }); })
        .then(function (r) { pb.done(); return fetch(r.img).then(function (x) { return x.blob(); }).then(function (blob) { showResult(out, { blob: blob, name: AIS.baseName(f.name) + "_ai." + (blob.type === "image/png" ? "png" : "jpg"), note: (r.note ? r.note + " · " : "") + "Made by " + (r.model || "AI"), extra: function (row) { var b = h('<button class="btn ghost sm">👁 Compare</button>'); b.onclick = function () { b.remove(); compare(row.parentNode, f, blob); }; row.appendChild(b); } }); }); })
        .catch(function (e) { pb.done(); errBox(out, e); }).then(function () { btn.disabled = false; });
    };
  };
  TOOL.convert = function (box, f) {
    var c = h('<div class="card"><h3>🔁 Convert</h3><div class="sub" id="sub"></div><div class="grid" id="g"></div><div id="out"></div></div>'); box.appendChild(c);
    var g = c.querySelector("#g"), out = c.querySelector("#out");
    var add = function (ic, label, sub, fn) { var b = h('<button class="mk"><i>' + ic + "</i><b>" + esc(label) + "</b><small>" + esc(sub) + "</small></button>"); b.onclick = function () { out.innerHTML = ""; var pb = pbar(out, "Working…"); Promise.resolve().then(function () { return fn(pb); }).then(function (R) { pb.done(); if (R) showResult(out, R); }).catch(function (e) { pb.done(); errBox(out, e); }); }; g.appendChild(b); };
    var k = W.kind, base = AIS.baseName(f.name);
    if (k === "image") {
      c.querySelector("#sub").textContent = "Same picture, another format";
      var conv = function (mime, ext) { return function () { return photoState(f).then(function (P) { return AIS.toBlob(P.c, mime, 0.92); }).then(function (b) { return { blob: b, name: base + "." + ext, before: f.size }; }); }; };
      add("🟦", "JPG", "Opens everywhere", conv("image/jpeg", "jpg")); add("🟩", "PNG", "No quality loss, keeps see-through", conv("image/png", "png")); add("🟪", "WebP", "Smallest for the web", conv("image/webp", "webp"));
      add("📕", "PDF", "One A4 page with this photo", function (pb) { return need("pdflib").then(function () { return photoState(f); }).then(function (P) { return AIS.toBlob(P.c, "image/jpeg", 0.9); }).then(function (b) { return b.arrayBuffer(); }).then(function (ab) { return AIS.pdf.build([{ image: { bytes: new Uint8Array(ab), mime: "image/jpeg" } }]); }).then(function (u) { return { blob: new Blob([u], { type: "application/pdf" }), name: base + ".pdf" }; }); });
      add("🎨", "Use in a creative", "Open the designer with this photo", function () { return photoState(f).then(function (P) { creative({ photo: P.c.toDataURL("image/jpeg", 0.9) }); }); });
    } else if (k === "pdf") {
      c.querySelector("#sub").textContent = "Turn the PDF into something else";
      add("🖼️", "Pages → photos", "A JPG for each page (zip if many)", function (pb) { return pdfToImages(f, pb); });
      add("📝", "PDF → Word", "Text and headings into an editable .docx", function (pb) { return pdfToWord(f, pb); });
      add("📗", "PDF → Excel", "Tables read by AI (PDF / photo → Excel tool)", function () { location.href = "docextract.html"; });
      add("✏️", "Edit text in the PDF", "Doc Editor keeps the original look", function () { location.href = "doceditor.html"; });
    } else if (k === "docx") {
      c.querySelector("#sub").textContent = "Word file into another format";
      add("📕", "Word → PDF", "Clean A4 pages (layout simplified)", function (pb) { return need("zip", "pdflib").then(function () { return readBytes(f); }).then(AIS.docx.read).then(function (bl) { return blocksToPdf(bl, pb); }).then(function (b) { return { blob: b, name: base + ".pdf", note: "Pages are drawn from the text and tables; pictures and special formatting from the Word file are not included. Text in this PDF can't be selected." }; }); });
      add("📄", "Plain text", ".txt with all the words", function () { return need("zip").then(function () { return readBytes(f); }).then(AIS.docx.read).then(function (bl) { return { blob: new Blob([AIS.docx.text(bl)], { type: "text/plain" }), name: base + ".txt" }; }); });
      add("📝", "Edit in the writer", "Open the text in Word & letter writer", function () { return need("zip").then(function () { return readBytes(f); }).then(AIS.docx.read).then(function (bl) { wordMaker({ blocks: bl, title: base }); }); });
      add("📊", "Make a deck from it", "PPT maker with this document", function () { return need("zip").then(function () { return readBytes(f); }).then(AIS.docx.read).then(function (bl) { pptMaker({ src: AIS.docx.text(bl), brief: "Presentation of: " + base }); }); });
    } else if (k === "xlsx" || k === "sheet") {
      c.querySelector("#sub").textContent = "Sheets into another format";
      add("📄", "CSV", "One CSV per sheet (zip if many)", function () { return readBook(f).then(function (wb) { var names = wb.SheetNames; if (names.length === 1) return { blob: new Blob(["\ufeff" + XLSX.utils.sheet_to_csv(wb.Sheets[names[0]])], { type: "text/csv" }), name: base + ".csv" }; return need("zip").then(function () { var z = new JSZip(); names.forEach(function (n) { z.file(n.replace(/[\\/:*?"<>|]/g, "_") + ".csv", "\ufeff" + XLSX.utils.sheet_to_csv(wb.Sheets[n])); }); return z.generateAsync({ type: "blob", compression: "DEFLATE" }); }).then(function (b) { return { blob: b, name: base + "_csv.zip" }; }); }); });
      add("📗", "Excel (.xlsx)", "Modern Excel format", function () { return readBook(f).then(function (wb) { return { blob: new Blob([XLSX.write(wb, { bookType: "xlsx", type: "array", compression: true })], { type: mimeOf("a.xlsx") }), name: base + ".xlsx" }; }); });
      add("📊", "Make a deck from it", "PPT maker with this data", function () { return sheetSummary(f).then(function (s) { pptMaker({ src: s.text, brief: "Presentation of the data in " + f.name }); }); });
    } else if (k === "pptx") {
      c.querySelector("#sub").textContent = "Slides into another format";
      add("📝", "Slides → Word", "Each slide's title and points", function () { return need("zip").then(function () { return readBytes(f); }).then(AIS.pptxText).then(function (sl) { var bl = [{ t: "title", text: base }]; sl.forEach(function (s) { bl.push({ t: "h1", text: s.n + ". " + (s.title || "Slide " + s.n) }); s.lines.forEach(function (l) { bl.push({ t: "bullet", text: l }); }); }); return AIS.docx.write({ title: base, blocks: bl }); }).then(function (u) { return { blob: new Blob([u], { type: mimeOf("a.docx") }), name: base + "_outline.docx" }; }); });
      add("🏛", "Deck doctor", "Review with Executive deck & Deck doctor", function () { location.href = "execdeck.html"; });
    }
  };
  TOOL.heic = function (box) { box.appendChild(h('<div class="card"><h3>ℹ️ HEIC photo (iPhone)</h3><div class="ans">This phone\'s browser can\'t open HEIC photos. On the iPhone: Settings → Camera → Formats → <b>Most Compatible</b> makes new photos JPG. For this photo, share it to yourself on WhatsApp (it becomes JPG) and add that copy here.</div></div>')); };
  TOOL.old = function (box, f) { box.appendChild(h('<div class="card"><h3>ℹ️ Old Office file</h3><div class="ans">' + esc(f.name) + ' is in the old format (.doc / .ppt). Open it in Word or PowerPoint and use <b>Save as → .docx / .pptx</b>, then add it here. You can still zip it below.</div></div>')); TOOL.other(box, f); };
  TOOL.other = function (box, f) { var c = h('<div class="card"><h3>🗜️ Zip it</h3><div class="sub">This kind of file can\'t be re-made here, but zipping it never changes it and often makes it smaller.</div><button class="btn pri block">🗜️ Zip it</button><div></div></div>'); box.appendChild(c); c.querySelector("button").onclick = function () { var o = c.lastElementChild; o.innerHTML = ""; zipFiles([f]).then(function (b) { showResult(o, { blob: b, name: AIS.baseName(f.name) + ".zip", before: f.size }); }).catch(function (e) { errBox(o, e); }); }; };
  function zipFiles(fs) { return need("zip").then(function () { var z = new JSZip(), seen = {}; fs.forEach(function (f) { var n = f.name || "file", i = 1; while (seen[n]) n = AIS.baseName(f.name) + "_" + (++i) + "." + String(f.name).split(".").pop(); seen[n] = 1; z.file(n, f); }); return z.generateAsync({ type: "blob", compression: "DEFLATE", compressionOptions: { level: 9 } }); }); }

  // ---------- 📕 PDF: pages, convert, scan ----------
  TOOL.pages = function (box, f) {
    var c = h('<div class="card"><h3>📑 Pages</h3><div class="sub">Tap a page to keep / drop it. Rotate or move pages, then save. Add more PDFs to merge.</div><div class="row"><button class="btn ghost sm" id="all">Select all</button><button class="btn ghost sm" id="none">Select none</button><input class="in" id="rg" placeholder="Pages e.g. 1-3, 7" style="width:160px"><button class="btn ghost sm" id="rgo">Pick</button></div><div class="thumbs" id="th"></div><div id="opts"></div><div id="out"></div></div>');
    box.appendChild(c); pagesEditor(c, [f]);
  };
  function pagesEditor(c, files) {
    var P = [], th = c.querySelector("#th"), out = c.querySelector("#out");
    var pb = pbar(th.parentNode, "Reading pages…");
    var loadOne = function (f, fi) { return readBytes(f).then(function (bytes) { return pdfDoc(bytes).then(function (doc) { var n = doc.numPages, k = 0; var step = function () { if (k >= n || k >= 300) return; k++; return renderPage(doc, k, 0.35).then(function (r) { P.push({ f: fi, bytes: bytes, i: k - 1, rot: 0, on: true, img: r.c.toDataURL("image/jpeg", 0.7), name: f.name }); pb.set(k / n, "Reading " + f.name + " — page " + k + " of " + n); return step(); }); }; return step(); }); }); };
    files.reduce(function (p, f, i) { return p.then(function () { return loadOne(f, i); }); }, Promise.resolve()).then(function () { pb.done(); draw(); opts(); }).catch(function (e) { pb.done(); errBox(c, e); });
    var draw = function () {
      th.innerHTML = "";
      P.forEach(function (p, j) {
        var e = h('<div class="th' + (p.on ? "" : " off") + '"><img src="' + p.img + '" style="transform:rotate(' + p.rot + 'deg)" alt=""><div>' + (files.length > 1 ? esc(String(p.f + 1)) + "·" : "") + "p" + (p.i + 1) + '</div><div class="tb"><button data-a="l" title="Move left">◀</button><button data-a="r" title="Rotate">⟳</button><button data-a="m" title="Move right">▶</button></div></div>');
        e.querySelector("img").onclick = function () { p.on = !p.on; draw(); };
        e.querySelectorAll("button").forEach(function (b) { b.onclick = function () { var a = b.getAttribute("data-a"); if (a === "r") p.rot = (p.rot + 90) % 360; if (a === "l" && j > 0) { P.splice(j, 1); P.splice(j - 1, 0, p); } if (a === "m" && j < P.length - 1) { P.splice(j, 1); P.splice(j + 1, 0, p); } draw(); }; });
        th.appendChild(e);
      });
    };
    c.querySelector("#all").onclick = function () { P.forEach(function (p) { p.on = true; }); draw(); };
    c.querySelector("#none").onclick = function () { P.forEach(function (p) { p.on = false; }); draw(); };
    c.querySelector("#rgo").onclick = function () { var idx = AIS.pdf.ranges(c.querySelector("#rg").value, P.length); if (!idx.length) return toast("Type pages like 1-3, 7"); P.forEach(function (p, j) { p.on = idx.indexOf(j) >= 0; }); draw(); };
    var opts = function () {
      var o = c.querySelector("#opts"); o.innerHTML = '<div class="g2"><div><label class="lb">Page numbers</label><select class="in" id="pn"><option value="">None</option><option value="1">1, 2, 3 (centre)</option><option value="of">1 / 10 (centre)</option></select></div><div><label class="lb">Watermark (optional)</label><input class="in" id="wm" placeholder="e.g. CONFIDENTIAL" maxlength="30"></div></div><div class="row" style="margin-top:10px"><button class="btn pri sm" id="sv">💾 Save selected pages</button><button class="btn sec sm" id="sp">✂️ Split: one PDF per page</button><button class="btn ghost sm" id="ad">➕ Add a PDF</button></div>';
      o.querySelector("#ad").onclick = function () { pickFile(".pdf,application/pdf", true).then(function (fs) { if (fs.length) pdfTools(files.concat(fs)); }); };
      var build = function (sel) {
        var groups = []; sel.forEach(function (p) { var g = groups[groups.length - 1]; if (!g || g.bytes !== p.bytes) groups.push(g = { bytes: p.bytes, pages: [], rotate: [] }); g.pages.push(p.i); g.rotate.push(p.rot); });
        return need("pdflib").then(function () { return AIS.pdf.build(groups, { numbers: o.querySelector("#pn").value, watermark: o.querySelector("#wm").value.trim() }); });
      };
      o.querySelector("#sv").onclick = function () { var sel = P.filter(function (p) { return p.on; }); if (!sel.length) return toast("Select at least one page"); out.innerHTML = ""; build(sel).then(function (u) { showResult(out, { blob: new Blob([u], { type: "application/pdf" }), name: AIS.baseName(files[0].name) + (files.length > 1 ? "_merged" : "_pages") + ".pdf", note: sel.length + " page" + (sel.length === 1 ? "" : "s") }); }).catch(function (e) { errBox(out, e); }); };
      o.querySelector("#sp").onclick = function () { var sel = P.filter(function (p) { return p.on; }); if (!sel.length) return toast("Select pages first"); out.innerHTML = ""; var pb2 = pbar(out, "Splitting…"); need("zip").then(function () { var z = new JSZip(), k = 0; var step = function () { if (k >= sel.length) return z.generateAsync({ type: "blob", compression: "DEFLATE" }); var p = sel[k++]; pb2.set(k / sel.length); return build([p]).then(function (u) { z.file(AIS.baseName(p.name) + "_p" + (p.i + 1) + ".pdf", u); return step(); }); }; return step(); }).then(function (b) { pb2.done(); showResult(out, { blob: b, name: AIS.baseName(files[0].name) + "_split.zip", note: sel.length + " PDFs in one zip" }); }).catch(function (e) { pb2.done(); errBox(out, e); }); };
    };
  }
  function pdfToImages(f, pb) {
    return readBytes(f).then(pdfDoc).then(function (doc) {
      var n = Math.min(doc.numPages, 200), imgs = [], k = 0;
      var step = function () { if (k >= n) return; k++; pb.set(k / n, "Page " + k + " of " + n); return renderPage(doc, k, 2).then(function (r) { return AIS.toBlob(r.c, "image/jpeg", 0.88); }).then(function (b) { imgs.push(b); return step(); }); };
      return step().then(function () {
        var base = AIS.baseName(f.name); if (imgs.length === 1) return { blob: imgs[0], name: base + "_page1.jpg" };
        return need("zip").then(function () { var z = new JSZip(); imgs.forEach(function (b, i) { z.file(base + "_page" + (i + 1) + ".jpg", b); }); return z.generateAsync({ type: "blob" }); }).then(function (b) { return { blob: b, name: base + "_pages.zip", note: imgs.length + " photos (about 144 dpi)" }; });
      });
    });
  }
  function pdfText(bytes, pb) {   // → blocks (headings by font size, paragraphs by gaps)
    return pdfDoc(bytes).then(function (doc) {
      var n = Math.min(doc.numPages, 300), lines = [], k = 0;
      var step = function () { if (k >= n) return; k++; if (pb) pb.set(k / n, "Reading text — page " + k + " of " + n); return doc.getPage(k).then(function (pg) { return pg.getTextContent(); }).then(function (tc) {
        var rows = []; tc.items.forEach(function (it) { if (!it.str) return; var y = Math.round(it.transform[5]), sz = Math.abs(it.transform[3]) || it.height || 10, r = rows.find(function (x) { return Math.abs(x.y - y) <= Math.max(2, sz * 0.35); }); if (!r) rows.push(r = { y: y, sz: sz, parts: [] }); r.parts.push({ x: it.transform[4], s: it.str }); r.sz = Math.max(r.sz, sz); });
        rows.sort(function (a, b) { return b.y - a.y; }).forEach(function (r) { var t = r.parts.sort(function (a, b) { return a.x - b.x; }).map(function (p) { return p.s; }).join(" ").replace(/\s+/g, " ").trim(); if (t) lines.push({ t: t, sz: r.sz, y: r.y, pg: k }); });
        lines.push({ br: true }); return step(); }); };
      return step().then(function () {
        var sizes = lines.filter(function (l) { return l.t; }).map(function (l) { return l.sz; }).sort(function (a, b) { return a - b; }), med = sizes[Math.floor(sizes.length / 2)] || 10, bl = [], para = null, prev = null;
        lines.forEach(function (l) {
          if (l.br) { para = null; prev = null; return; }
          if (l.sz > med * 1.45 && l.t.length < 120) { bl.push({ t: bl.length ? "h1" : "title", text: l.t }); para = null; }
          else if (l.sz > med * 1.15 && l.t.length < 120) { bl.push({ t: "h2", text: l.t }); para = null; }
          else if (/^([•●▪■\-–*]|\d{1,2}[.)])\s+/.test(l.t)) { bl.push({ t: "bullet", text: l.t.replace(/^([•●▪■\-–*]|\d{1,2}[.)])\s+/, "") }); para = null; }
          else if (para && prev && prev.y - l.y < l.sz * 1.9) { para.text += (/-$/.test(para.text) ? "" : " ") + l.t; }
          else { para = { t: "p", text: l.t }; bl.push(para); }
          prev = l;
        });
        return { blocks: bl, pages: n, chars: lines.reduce(function (s, l) { return s + (l.t ? l.t.length : 0); }, 0) };
      });
    });
  }
  function pdfToWord(f, pb) {
    return Promise.all([readBytes(f), need("zip")]).then(function (x) { return pdfText(x[0], pb); }).then(function (r) {
      if (r.chars < 30) throw new Error("This PDF has no text layer (it is a scan). Use PDF / photo → Excel for tables, or the Doc Editor to read scanned text.");
      return AIS.docx.write({ title: AIS.baseName(f.name), blocks: r.blocks }).then(function (u) { return { blob: new Blob([u], { type: mimeOf("a.docx") }), name: AIS.baseName(f.name) + ".docx", note: r.pages + " pages · headings, paragraphs and lists rebuilt; pictures and exact layout are not carried over." }; });
    });
  }
  TOOL.scan = function (box, f) {
    var c = h('<div class="card"><h3>🧽 Clean a scanned PDF</h3><div class="sub">Grey, shadowy phone scans become clean white pages with crisp text — and usually much smaller.</div><div id="m"></div><label class="lb">Size you need (optional)</label><div id="t"></div><button class="btn pri block" style="margin-top:10px">🧽 Clean the pages</button><div id="out"></div></div>');
    box.appendChild(c); var mode = "bw"; chips(c.querySelector("#m"), [["bw", "Black & white (smallest)"], ["color", "Keep colours"]], mode, function (v) { mode = v; });
    var get = targetPicker(c.querySelector("#t"), "doc", f.size, function () { });
    c.querySelector("button.btn").onclick = function () { var out = c.querySelector("#out"); out.innerHTML = ""; var t = get(); var pb = pbar(out, "Cleaning pages…"); readBytes(f).then(function (bytes) { return flattenPdf(bytes, t.target || 0, pb, [[150, 0.82], [130, 0.75], [110, 0.68], [96, 0.6], [80, 0.52]], function (cv) { return canvasOf(AIS.image.enhance(cv, cv.width, cv.height, { preset: "scan", color: mode === "color" })); }); }).then(function (R) { pb.done(); R.name = AIS.baseName(f.name) + "_clean.pdf"; R.note = "Pages cleaned (" + (mode === "bw" ? "black & white" : "colour") + "). " + R.note.replace(/^Pages are now pictures/, "Pictures"); showResult(out, R); }).catch(function (e) { pb.done(); errBox(out, e); }); };
  };
  // draw text blocks on A4 pages (any language the phone has fonts for) → PDF
  function blocksToPdf(blocks, pb) {
    var PW = 1240, PH = 1754, M = 110, pages = [], c, g, y;
    var newPage = function () { c = document.createElement("canvas"); c.width = PW; c.height = PH; g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, PW, PH); g.textBaseline = "top"; y = M; pages.push(c); };
    var wrap = function (t, font, maxW) { g.font = font; var out = []; String(t).split("\n").forEach(function (para) { var line = ""; para.split(/(\s+)/).forEach(function (w) { var tt = line + w; if (g.measureText(tt).width > maxW && line.trim()) { out.push(line.trim()); line = w.trim(); } else line = tt; }); out.push(line.trim()); }); return out; };
    var text = function (t, font, color, lh, before, indent, bullet) { var ls = wrap(t.replace(/\*\*/g, ""), font, PW - 2 * M - (indent || 0)); if (y + before + ls.length * lh > PH - M) newPage(); else y += before; g.font = font; g.fillStyle = color; ls.forEach(function (l, i) { if (y + lh > PH - M) newPage(); if (i === 0 && bullet) g.fillText(bullet, M + (indent || 0) - 34, y); g.fillText(l, M + (indent || 0), y); y += lh; }); };
    newPage();
    var F = "system-ui,'Segoe UI',Roboto,Arial,sans-serif", nn = 0;
    blocks.forEach(function (b) {
      if (b.t === "title") { text(b.text, "800 52px " + F, "#2F3BD4", 64, 0); g.fillStyle = "#2F3BD4"; g.fillRect(M, y + 8, PW - 2 * M, 4); y += 40; }
      else if (b.t === "h1") text(b.text, "800 36px " + F, "#2F3BD4", 46, 34);
      else if (b.t === "h2" || b.t === "h3") text(b.text, "700 30px " + F, "#1B1F5E", 40, 24);
      else if (b.t === "bullet") text(b.text, "400 25px " + F, "#1F2333", 36, 6, 40, "•");
      else if (b.t === "num") text(b.text, "400 25px " + F, "#1F2333", 36, 6, 40, (++nn) + ".");
      else if (b.t === "quote") text(b.text, "italic 400 26px " + F, "#4A4F6A", 38, 14, 30);
      else if (b.t === "table" && b.rows) {
        var nc = Math.max.apply(null, b.rows.map(function (r) { return r.length; })), cw = (PW - 2 * M) / nc; y += 14;
        b.rows.forEach(function (r, ri) { var ls = r.map(function (cell) { return wrap(cell || "", (ri ? "400 " : "700 ") + "22px " + F, cw - 20); }), rh = Math.max.apply(null, ls.map(function (l) { return l.length; })) * 30 + 16; if (y + rh > PH - M) newPage(); g.fillStyle = ri === 0 ? "#2F3BD4" : ri % 2 ? "#fff" : "#F4F5FB"; g.fillRect(M, y, PW - 2 * M, rh); g.strokeStyle = "#D9DCEB"; g.strokeRect(M, y, PW - 2 * M, rh); ls.forEach(function (l, ci) { g.font = (ri ? "400 " : "700 ") + "22px " + F; g.fillStyle = ri === 0 ? "#fff" : "#1F2333"; l.forEach(function (t, k) { g.fillText(t, M + ci * cw + 10, y + 8 + k * 30); }); }); y += rh; });
        y += 10;
      } else { nn = b.t === "num" ? nn : 0; text(b.text || "", "400 25px " + F, "#1F2333", 37, 12); }
    });
    return need("pdflib").then(function () { return PDFLib.PDFDocument.create(); }).then(function (d) {
      var k = 0, step = function () { if (k >= pages.length) return d.save(); var cv = pages[k++]; if (pb) pb.set(k / pages.length, "Page " + k + " of " + pages.length); return AIS.toBlob(cv, "image/jpeg", 0.86).then(function (b) { return b.arrayBuffer(); }).then(function (ab) { return d.embedJpg(ab); }).then(function (im) { d.addPage([595.28, 841.89]).drawImage(im, { x: 0, y: 0, width: 595.28, height: 841.89 }); return step(); }); };
      return step();
    }).then(function (u) { return new Blob([u], { type: "application/pdf" }); });
  }

  // ---------- 📝 Word: AI rewrite ----------
  var HOWS = [["Make it professional and clear", "💼 Professional"], ["Fix spelling and grammar only", "✔️ Fix grammar"], ["Make it shorter, keep every key point", "✂️ Shorter"], ["Translate to Hindi", "🇮🇳 Hindi"], ["Translate to English", "🇬🇧 English"], ["Make it simpler for retailers and ground teams", "🙂 Simpler"]];
  TOOL.aiword = function (box, f) {
    var c = h('<div class="card"><h3>🤖 AI rewrite</h3><div class="sub">The AI changes the words; the new Word file uses a clean professional layout (pictures from the original are not carried over).</div><div id="m"></div><input class="in" id="how" placeholder="Or write your own instruction"><button class="btn pri block" id="go" style="margin-top:10px">🤖 Rewrite</button><div id="out"></div></div>');
    box.appendChild(c);
    var how = HOWS[0][0]; chips(c.querySelector("#m"), HOWS, how, function (v) { how = v; c.querySelector("#how").value = ""; });
    c.querySelector("#go").onclick = function () {
      var ins = c.querySelector("#how").value.trim() || how, out = c.querySelector("#out"), btn = c.querySelector("#go"); out.innerHTML = ""; btn.disabled = true; var pb = pbar(out, "Reading the document…"); var blocks;
      need("zip").then(function () { return readBytes(f); }).then(AIS.docx.read).then(function (bl) {
        blocks = bl; var send = []; bl.forEach(function (b, i) { if (b.t === "table") b.rows.forEach(function (r, ri) { r.forEach(function (cell, ci) { if (cell && /[a-z\u0900-\u097F]{3}/i.test(cell)) send.push({ id: i + "." + ri + "." + ci, t: "cell", text: cell }); }); }); else send.push({ id: String(i), t: b.t, text: b.text }); });
        if (!send.length) throw new Error("No text found in this Word file");
        return aiJob({ action: "ais-write", kind: "improve", brief: ins, blocks: send.slice(0, 400) }, function (s) { pb.set(Math.min(0.9, 0.1 + s / 60), "The AI is rewriting… " + s + " s"); });
      }).then(function (r) {
        var ch = 0; (r.blocks || []).forEach(function (x) { var p = x.id.split("."); if (p.length === 3) { var b = blocks[+p[0]]; if (b && b.rows && b.rows[+p[1]]) { b.rows[+p[1]][+p[2]] = x.text; ch++; } } else if (blocks[+p[0]]) { blocks[+p[0]].text = x.text; ch++; } });
        pb.set(0.95, "Making the Word file…");
        return AIS.docx.write({ title: AIS.baseName(f.name), blocks: blocks }).then(function (u) { pb.done(); showResult(out, { blob: new Blob([u], { type: mimeOf("a.docx") }), name: AIS.baseName(f.name) + "_rewritten.docx", note: ch + " parts changed. " + (r.note || ""), extra: function (row) { var b = h('<button class="btn ghost sm">📝 Open in writer</button>'); b.onclick = function () { wordMaker({ blocks: blocks, title: AIS.baseName(f.name) }); }; row.appendChild(b); } }); });
      }).catch(function (e) { pb.done(); errBox(out, e); }).then(function () { btn.disabled = false; });
    };
  };

  // ---------- 📗 Excel: clean & format, AI summary ----------
  function readBook(f) { return need("xlsx").then(function () { return f.arrayBuffer(); }).then(function (ab) { return XLSX.read(ab, { type: "array", cellDates: true, dense: true }); }); }
  function sheetRows(wb, name) { var rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: true, defval: "" }); var hi = 0; for (var i = 0; i < Math.min(10, rows.length); i++) { if (rows[i].filter(function (v) { return v !== ""; }).length >= Math.max(2, (rows[hi] || []).filter(function (v) { return v !== ""; }).length)) { hi = i; break; } } return { head: rows[hi] || [], rows: rows.slice(hi + 1).map(function (r) { return r.map(function (v) { return v instanceof Date ? new Date(v.getTime() - v.getTimezoneOffset() * 60000).toISOString().slice(0, 10) : v; }); }) }; }
  TOOL.clean = function (box, f) {
    var c = h('<div class="card"><h3>🧹 Clean & format</h3><div class="sub">Removes empty rows / columns, fixes numbers saved as text, and saves a professional sheet: coloured header, filters, frozen header, number formats (₹ in lakh / crore style), totals.</div><div id="sh"></div><label class="lb">Title above the table (optional)</label><input class="in" id="tt" placeholder="e.g. State KPI — December 2026"><label class="cbx"><input type="checkbox" id="dd"> Remove duplicate rows</label><label class="cbx"><input type="checkbox" id="tot" checked> Add a totals row</label><button class="btn pri block" id="go" style="margin-top:10px">🧹 Clean & format</button><div id="out"></div></div>');
    box.appendChild(c);
    var go = c.querySelector("#go"); go.disabled = true; go.textContent = "Reading the file…";
    readBook(f).then(function (wb) {
      go.disabled = false; go.textContent = "🧹 Clean & format";
      var names = wb.SheetNames, pick = names.slice(); var sh = c.querySelector("#sh");
      if (names.length > 1) { sh.innerHTML = '<label class="lb">Sheets</label>'; names.forEach(function (n) { var l = h('<label class="cbx"><input type="checkbox" checked> ' + esc(n) + "</label>"); l.querySelector("input").onchange = function () { pick = names.filter(function (x, i) { return sh.querySelectorAll("input")[i].checked; }); }; sh.appendChild(l); }); }
      c.querySelector("#go").onclick = function () {
        var out = c.querySelector("#out"); out.innerHTML = "";
        try {
          var notes = [], sheets = pick.map(function (n) { var s = sheetRows(wb, n), cl = AIS.xlsx.clean(s.head, s.rows, { dedupe: c.querySelector("#dd").checked }); notes.push(n + ": " + cl.rows.length + " rows" + (cl.notes.length ? " (" + cl.notes.join(", ") + ")" : "")); return { name: n, title: c.querySelector("#tt").value.trim(), cols: cl.head.map(function (hh, i) { return { name: hh, type: cl.types[i] }; }), rows: cl.rows, totals: c.querySelector("#tot").checked && cl.types.some(function (t) { return t === "int" || t === "num" || t === "inr"; }) }; }).filter(function (s) { return s.cols.length; });
          if (!sheets.length) throw new Error("No table found");
          need("zip").then(function () { return AIS.xlsx.write({ sheets: sheets }); }).then(function (u) { showResult(out, { blob: new Blob([u], { type: mimeOf("a.xlsx") }), name: AIS.baseName(f.name) + "_clean.xlsx", note: notes.join(" · ") + ". Only the tables are copied — pictures, charts, formulas and colours of the original are not." }); out.appendChild(tablePreview(sheets[0])); }).catch(function (e) { errBox(out, e); });
        } catch (e) { errBox(out, e); }
      };
    }).catch(function (e) { errBox(c, e); });
  };
  function tablePreview(s) { var hd = s.cols.map(function (x) { return "<th>" + esc(x.name) + '<br><span class="mini">' + esc(x.type || "") + "</span></th>"; }).join(""); var rows = (s.rows || []).slice(0, 25).map(function (r) { return "<tr>" + s.cols.map(function (_, i) { var v = r[i]; return "<td>" + esc(v == null ? "" : typeof v === "number" && s.cols[i].type === "pct" ? Math.round(v * 1000) / 10 + "%" : v) + "</td>"; }).join("") + "</tr>"; }).join(""); return h('<div class="tbw"><table class="tb2"><thead><tr>' + hd + "</tr></thead><tbody>" + rows + "</tbody></table></div>"); }
  function sheetSummary(f) {   // what the AI gets: columns, types, totals, top values and a few rows — never the whole file
    return readBook(f).then(function (wb) {
      var out = [], all = [];
      wb.SheetNames.slice(0, 4).forEach(function (n) {
        var s = sheetRows(wb, n), cl = AIS.xlsx.clean(s.head, s.rows, {}); if (!cl.head.length) return;
        out.push("SHEET " + n + ": " + cl.rows.length + " rows, " + cl.head.length + " columns");
        cl.head.forEach(function (hh, i) {
          var vals = cl.rows.map(function (r) { return r[i]; }).filter(function (v) { return v !== "" && v != null; }), t = cl.types[i];
          if (t === "int" || t === "num" || t === "inr" || t === "pct") { var nums = vals.filter(function (v) { return typeof v === "number"; }), sum = nums.reduce(function (a, b) { return a + b; }, 0); out.push("- " + hh + " (" + t + "): sum " + Math.round(sum * 100) / 100 + ", avg " + Math.round(sum / Math.max(1, nums.length) * 100) / 100 + ", min " + Math.min.apply(null, nums) + ", max " + Math.max.apply(null, nums)); }
          else { var cnt = {}; vals.forEach(function (v) { cnt[v] = (cnt[v] || 0) + 1; }); var top = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; }); out.push("- " + hh + " (" + t + "): " + top.length + " different; top: " + top.slice(0, 8).map(function (k) { return k + " (" + cnt[k] + ")"; }).join(", ")); }
        });
        // a group total for the first text column × numeric columns helps the AI find leaders and laggards
        var tc = cl.types.indexOf("text"), ncs = cl.types.map(function (t, i) { return /int|num|inr/.test(t) ? i : -1; }).filter(function (i) { return i >= 0; }).slice(0, 3);
        if (tc >= 0 && ncs.length) { var g = {}; cl.rows.forEach(function (r) { var k = r[tc]; if (k === "" || k == null) return; g[k] = g[k] || ncs.map(function () { return 0; }); ncs.forEach(function (ci, j) { if (typeof r[ci] === "number") g[k][j] += r[ci]; }); }); var ks = Object.keys(g).sort(function (a, b) { return g[b][0] - g[a][0]; }); if (ks.length > 1 && ks.length <= 400) out.push("TOTALS BY " + cl.head[tc] + " (" + ncs.map(function (i) { return cl.head[i]; }).join(", ") + "): " + ks.slice(0, 15).map(function (k) { return k + " " + g[k].map(function (v) { return Math.round(v); }).join("/"); }).join("; ") + (ks.length > 15 ? "; … lowest: " + ks.slice(-5).map(function (k) { return k + " " + Math.round(g[k][0]); }).join("; ") : "")); }
        out.push("FIRST ROWS: " + cl.head.join(" | ")); cl.rows.slice(0, 12).forEach(function (r) { out.push(r.join(" | ")); });
        all.push({ name: n, cl: cl });
      });
      return { text: out.join("\n").slice(0, 28000), sheets: all };
    });
  }
  TOOL.explain = function (box, f) {
    var c = h('<div class="card"><h3>🤖 AI summary of the sheet</h3><div class="sub">The phone sends the AI only column names, totals, top values and the first 12 rows — not the whole file.</div><input class="in" id="q" placeholder="Optional question, e.g. which states are below target?"><button class="btn pri block" id="go" style="margin-top:10px">🤖 Explain this sheet</button><div id="out"></div></div>');
    box.appendChild(c);
    c.querySelector("#go").onclick = function () {
      var out = c.querySelector("#out"), btn = c.querySelector("#go"); out.innerHTML = ""; btn.disabled = true; var pb = pbar(out, "Reading the sheet…"), sum;
      sheetSummary(f).then(function (s) { sum = s; return aiJob({ action: "ais-write", kind: "explain", brief: c.querySelector("#q").value.trim(), text: s.text }, function (t) { pb.set(Math.min(0.9, 0.1 + t / 50), "The AI is reading… " + t + " s"); }); }).then(function (r) {
        pb.done();
        var txt = (r.summary || "") + "\n\nWhat stands out:\n" + (r.insights || []).map(function (x) { return "• " + x; }).join("\n") + ((r.actions || []).length ? "\n\nNext steps:\n" + r.actions.map(function (x) { return "• " + x; }).join("\n") : "");
        var el = h('<div class="res"><div class="ans"></div><div class="row" style="margin-top:10px"><button class="btn sec sm" id="cp">📋 Copy</button><button class="btn sec sm" id="dk">📊 Make a deck from this</button><button class="btn ghost sm" id="wd">📝 As a Word note</button></div><div class="hint">AI can misread — check numbers against the sheet before sharing.</div></div>');
        el.querySelector(".ans").textContent = txt; out.appendChild(el);
        el.querySelector("#cp").onclick = function () { navigator.clipboard && navigator.clipboard.writeText(txt).then(function () { toast("Copied"); }); };
        el.querySelector("#dk").onclick = function () { pptMaker({ src: txt + "\n\nDATA SUMMARY:\n" + sum.text, brief: "Review of " + f.name }); };
        el.querySelector("#wd").onclick = function () { var bl = [{ t: "title", text: "Summary — " + AIS.baseName(f.name) }, { t: "p", text: r.summary || "" }, { t: "h1", text: "What stands out" }].concat((r.insights || []).map(function (x) { return { t: "bullet", text: x }; })).concat((r.actions || []).length ? [{ t: "h1", text: "Next steps" }].concat(r.actions.map(function (x) { return { t: "bullet", text: x }; })) : []); wordMaker({ blocks: bl, title: "Summary" }); };
      }).catch(function (e) { pb.done(); errBox(out, e); }).then(function () { btn.disabled = false; });
    };
  };
  // ---------- 📙 PPT: AI redesign ----------
  TOOL.aideck = function (box, f) {
    var c = h('<div class="card"><h3>🤖 AI redesign</h3><div class="sub">The AI reads every slide\'s words, plans a sharper storyline and you get a new, designed deck to edit and save.</div><button class="btn pri block" id="go">🤖 Read the slides</button><div id="out"></div></div>');
    box.appendChild(c);
    c.querySelector("#go").onclick = function () { need("zip").then(function () { return readBytes(f); }).then(AIS.pptxText).then(function (sl) { var src = sl.map(function (s) { return "Slide " + s.n + ": " + (s.title || "") + "\n" + s.lines.map(function (l) { return "- " + l; }).join("\n"); }).join("\n\n"); if (src.replace(/\s|Slide \d+:/g, "").length < 20) throw new Error("These slides have almost no text (only pictures) — nothing for the AI to work with."); pptMaker({ src: src, brief: "Redesign of " + AIS.baseName(f.name) + " — keep the content, make the story clearer and more visual", slides: Math.min(20, Math.max(5, sl.length)) }); }).catch(function (e) { errBox(c.querySelector("#out"), e); }); };
  };

  // ---------- 🎬 video ----------
  function videoCompress(box, f) {
    var c = h('<div class="card"><h3>🗜️ Make the video smaller</h3><div class="sub">Re-made as MP4 (H.264) on this device. Tip: keep the screen on until it finishes.</div><div id="t"></div><div class="g2"><div><label class="lb">Picture size</label><select class="in" id="mh"><option value="0">Auto (best for the size)</option><option value="1080">1080p</option><option value="720">720p</option><option value="480">480p</option><option value="360">360p</option></select></div><div><label class="lb">Sound</label><select class="in" id="snd"><option value="1">Keep sound</option><option value="0">No sound (smaller)</option></select></div></div><div class="hint" id="est"></div><button class="btn pri block" id="go" style="margin-top:10px">🎬 Make MP4</button><div id="out"></div></div>');
    box.appendChild(c);
    var info = null, est = c.querySelector("#est");
    var get = targetPicker(c.querySelector("#t"), "video", f.size, function () { plan(); });
    var opts = function () { var t = get(); return { target: t.target || (t.mode === "good" ? 0 : 0), vbr: t.mode === "good" ? null : undefined, maxH: +c.querySelector("#mh").value || 0, mute: c.querySelector("#snd").value === "0", start: W.vs || 0, end: W.ve || 0 }; };
    var plan = function () { if (!info) return; var o = opts(); if (get().mode === "good") o.vbr = Math.min(4e6, Math.max(9e5, info.w * info.h * 30 * 0.07)); var P = AIS.video.plan(info, o); est.textContent = info.w + "×" + info.h + ", " + Math.round(info.dur) + " s → about " + P.w + "×" + P.h + ", " + Math.round(P.vbr / 1000) + " kbps, ≈ " + FS(P.est) + (P.vbr < 250000 ? " · very small for this length — the picture will be soft; a shorter clip or lower size looks better." : ""); };
    c.querySelector("#mh").onchange = plan; c.querySelector("#snd").onchange = plan;
    AIS.video.probe(f).then(function (x) { info = x; URL.revokeObjectURL(x.el.src); plan(); }).catch(function (e) { errBox(c, e); });
    c.querySelector("#go").onclick = function () {
      var t = get(); if (t.bad) return toast("Type the size you need");
      var out = c.querySelector("#out"), btn = c.querySelector("#go"); out.innerHTML = ""; btn.disabled = true;
      var pb = pbar(out, "Getting ready…"), o = opts(); if (t.mode === "good" && info) o.vbr = Math.min(4e6, Math.max(9e5, info.w * info.h * 30 * 0.07));
      need("mp4").catch(function () { }).then(function () { o.onProgress = function (p, m) { pb.set(p, m); }; return AIS.video.encode(f, o); }).then(function (r) {
        if (o.target && r.blob.size > o.target * 1.04) { pb.set(0.02, "A little too big — making it again slightly smaller…"); var o2 = Object.assign({}, o, { target: Math.floor(o.target * o.target / r.blob.size * 0.97) }); return AIS.video.encode(f, o2); }
        return r;
      }).then(function (r) { pb.done(); showResult(out, { blob: r.blob, name: AIS.baseName(f.name) + "_" + r.h + "p." + r.ext, before: f.size, warn: o.target && r.blob.size > o.target, note: r.w + " × " + r.h + (r.plan ? ", " + Math.round(r.plan.dur) + " s" : "") + (r.note ? ". " + r.note : "") }); })
        .catch(function (e) { pb.done(); errBox(out, e); }).then(function () { btn.disabled = false; });
    };
  }
  TOOL.trim = function (box, f) {
    var c = h('<div class="card"><h3>✂️ Trim</h3><div class="sub">Play to a point and tap “Start here” / “End here”. The trim is used when you compress.</div><video id="v" controls playsinline style="width:100%;max-height:50vh;border-radius:12px;background:#000"></video><div class="row" style="margin-top:8px"><button class="btn ghost sm" id="s">⏮ Start here</button><button class="btn ghost sm" id="e">⏭ End here</button><button class="btn ghost sm" id="r">↺ Whole video</button></div><div class="hint" id="info"></div><button class="btn pri block" id="go" style="margin-top:10px">🗜️ Compress this part</button></div>');
    box.appendChild(c); var v = c.querySelector("#v"); v.src = URL.createObjectURL(f);
    var show = function () { c.querySelector("#info").textContent = "From " + (W.vs || 0).toFixed(1) + " s to " + (W.ve ? W.ve.toFixed(1) + " s" : "the end"); };
    c.querySelector("#s").onclick = function () { W.vs = v.currentTime; show(); }; c.querySelector("#e").onclick = function () { W.ve = v.currentTime; show(); }; c.querySelector("#r").onclick = function () { W.vs = 0; W.ve = 0; show(); };
    c.querySelector("#go").onclick = function () { document.querySelector('#tabs [data-t="compress"]').click(); };
    show();
  };
  TOOL.frame = function (box, f) {
    var c = h('<div class="card"><h3>🖼️ Save a frame as a photo</h3><div class="sub">Pause on the moment you want.</div><video id="v" controls playsinline style="width:100%;max-height:50vh;border-radius:12px;background:#000"></video><button class="btn pri block" id="go" style="margin-top:10px">📸 Save this frame</button><div id="out"></div></div>');
    box.appendChild(c); var v = c.querySelector("#v"); v.src = URL.createObjectURL(f);
    c.querySelector("#go").onclick = function () { var out = c.querySelector("#out"); out.innerHTML = ""; AIS.video.frame(f, v.currentTime).then(function (b) { showResult(out, { blob: b, name: AIS.baseName(f.name) + "_" + Math.round(v.currentTime) + "s.jpg" }); }).catch(function (e) { errBox(out, e); }); };
  };

  // ===================== many files =====================
  function batch(fs) {
    VIEW.innerHTML = ""; VIEW.appendChild(back());
    var c = h('<div class="card"><h3>📦 ' + fs.length + ' files</h3><div class="sub">Compress them all to one size each, pack them in a zip, or make one PDF from the photos.</div><div class="lst" id="l"></div><div id="t"></div><div class="row" style="margin-top:10px"><button class="btn pri sm" id="go">🗜️ Compress all</button><button class="btn sec sm" id="zp">🗜️ Zip all (no change)</button><button class="btn sec sm" id="pdf">📕 Photos → one PDF</button></div><div id="out"></div></div>');
    VIEW.appendChild(c);
    var l = c.querySelector("#l"), total = 0;
    fs.forEach(function (f, i) { total += f.size; var it = h('<div class="it"><span>' + iconOf(AIS.kindOf(f)) + "</span><b>" + esc(f.name) + "</b><small>" + FS(f.size) + '</small><button class="btn ghost sm">Open</button></div>'); it.querySelector("button").onclick = function () { openFile(f); }; l.appendChild(it); });
    var get = targetPicker(c.querySelector("#t"), "doc", total, function () { });
    var imgs = fs.filter(function (f) { return AIS.kindOf(f) === "image"; }); if (!imgs.length) c.querySelector("#pdf").style.display = "none";
    c.querySelector("#zp").onclick = function () { var out = c.querySelector("#out"); out.innerHTML = ""; zipFiles(fs).then(function (b) { showResult(out, { blob: b, name: "files.zip", before: total }); }); };
    c.querySelector("#pdf").onclick = function () { photosToPdf(imgs); };
    c.querySelector("#go").onclick = function () {
      var t = get(); if (t.bad) return toast("Type the size you need"); var out = c.querySelector("#out"); out.innerHTML = ""; var pb = pbar(out, "Starting…"), done = [], k = 0;
      var step = function () {
        if (k >= fs.length) return;
        var f = fs[k++], kd = AIS.kindOf(f); pb.set((k - 1) / fs.length, "File " + k + " of " + fs.length + ": " + f.name);
        var job;
        if (kd === "image") job = AIS.image.load(f).then(function (hd) { return AIS.image.fit(hd, { mime: hd.alpha ? "image/png" : "image/jpeg", target: t.target || 0, maxSide: t.target ? 0 : 2560, q: t.target ? undefined : 0.8 }); }).then(function (r) { return { blob: r.blob, name: AIS.baseName(f.name) + "." + (r.blob.type === "image/png" ? "png" : "jpg") }; });
        else if (kd === "pdf" || kd === "docx" || kd === "xlsx" || kd === "pptx") job = need(kd === "pdf" ? "pdflib" : "zip").then(function () { return readBytes(f); }).then(function (b) { var o = { target: t.target || 0, lossless: t.mode === "lossless" }; return kd === "pdf" ? AIS.pdf.shrink(b, o) : AIS.office.shrink(b, o); }).then(function (r) { return { blob: new Blob([r.bytes], { type: mimeOf(f.name) }), name: f.name }; });
        else job = Promise.resolve({ blob: f, name: f.name, same: true });
        return job.then(function (r) { if (r.blob.size >= f.size) r = { blob: f, name: f.name, same: true }; done.push({ f: f, r: r }); }).catch(function () { done.push({ f: f, r: { blob: f, name: f.name, same: true, err: true } }); }).then(step);
      };
      need("zip").then(step).then(function () {
        pb.done(); var after = done.reduce(function (s, x) { return s + x.r.blob.size; }, 0);
        var lst = h('<div class="lst"></div>'); done.forEach(function (x) { var it = h('<div class="it"><b>' + esc(x.r.name) + "</b><small>" + FS(x.f.size) + " → " + FS(x.r.blob.size) + (x.r.err ? " (couldn't change)" : x.r.same ? " (kept)" : "") + (t.target && x.r.blob.size > t.target ? " ⚠️ above the size" : "") + '</small><button class="btn ghost sm">⬇</button></div>'); it.querySelector("button").onclick = function () { download(x.r.blob, x.r.name); }; lst.appendChild(it); });
        var z = new JSZip(); done.forEach(function (x) { z.file(x.r.name, x.r.blob); });
        z.generateAsync({ type: "blob", compression: "STORE" }).then(function (b) { showResult(out, { blob: b, name: "compressed_files.zip", before: total, note: done.length + " files · " + FS(total) + " → " + FS(after) + " (inside the zip)" }); out.appendChild(lst); });
      });
    };
  }
  function photosToPdf(list) {
    VIEW.innerHTML = ""; VIEW.appendChild(back());
    var c = h('<div class="card"><h3>🖼️ Photos → PDF</h3><div class="sub">Add photos or scans in the order you want. Each becomes one page.</div><button class="btn sec sm" id="add">➕ Add photos</button><div class="thumbs" id="th"></div><div class="g2"><div><label class="lb">Page</label><select class="in" id="pg"><option value="a4">A4 with margin</option><option value="image">Same size as the photo</option></select></div><div><label class="lb">Clean-up</label><select class="in" id="cl"><option value="">None</option><option value="scan">Document scan (B/W)</option><option value="scanc">Document scan (colour)</option><option value="auto">Auto fix photos</option></select></div></div><div id="t"></div><button class="btn pri block" id="go" style="margin-top:10px">📕 Make the PDF</button><div id="out"></div></div>');
    VIEW.appendChild(c);
    var L = (list || []).slice(), th = c.querySelector("#th");
    var draw = function () { th.innerHTML = ""; L.forEach(function (f, j) { var e = h('<div class="th"><img src="' + URL.createObjectURL(f) + '" alt=""><div>' + (j + 1) + '</div><div class="tb"><button data-a="l">◀</button><button data-a="x">✕</button><button data-a="r">▶</button></div></div>'); e.querySelectorAll("button").forEach(function (b) { b.onclick = function () { var a = b.getAttribute("data-a"); if (a === "x") L.splice(j, 1); if (a === "l" && j) { L.splice(j, 1); L.splice(j - 1, 0, f); } if (a === "r" && j < L.length - 1) { L.splice(j, 1); L.splice(j + 1, 0, f); } draw(); }; }); th.appendChild(e); }); };
    c.querySelector("#add").onclick = function () { pickFile("image/*", true).then(function (fs) { L = L.concat(fs.filter(function (f) { return AIS.kindOf(f) === "image"; })); draw(); }); };
    var get = targetPicker(c.querySelector("#t"), "doc", 1e12, function () { });
    c.querySelector("#go").onclick = function () {
      if (!L.length) return toast("Add photos first"); var t = get(), out = c.querySelector("#out"); out.innerHTML = ""; var pb = pbar(out, "Reading photos…"), cl = c.querySelector("#cl").value, H2 = [], k = 0;
      var step = function () { if (k >= L.length) return; var f = L[k++]; pb.set(k / L.length * 0.5, "Photo " + k + " of " + L.length); return AIS.image.load(f).then(function (hd) { var cv = AIS.drawScaled(hd.src, hd.w, hd.h, hd.w, hd.h); if (cl) cv = AIS.image.enhance(cv, hd.w, hd.h, cl === "auto" ? { auto: true, sharp: 20 } : { preset: "scan", color: cl === "scanc" }); H2.push({ src: cv, w: hd.w, h: hd.h }); return step(); }); };
      need("pdflib").then(step).then(function () {
        var make = function (li) { var lv = AIS.LEVELS[li]; return Promise.all(H2.map(function (x) { return AIS.browserCodec.encode(x, { mime: "image/jpeg", q: lv[1], maxSide: lv[0] }); })).then(function (encs) { return AIS.pdf.build(encs.map(function (e) { return { image: { bytes: e.bytes, mime: "image/jpeg" } }; }), { fit: c.querySelector("#pg").value }); }).then(function (u) { return { bytes: u, size: u.length }; }); };
        pb.set(0.6, "Making the PDF…");
        return t.target ? AIS.searchLevels(AIS.LEVELS.length, make, t.target) : make(8).then(function (r) { return Object.assign(r, { fits: true, level: 8 }); });
      }).then(function (r) { pb.done(); showResult(out, { blob: new Blob([r.bytes], { type: "application/pdf" }), name: "photos.pdf", warn: !r.fits, note: L.length + " pages · " + AIS.levelName(r.level) + (r.fits ? "" : " — the smallest I could make") }); }).catch(function (e) { pb.done(); errBox(out, e); });
    };
    draw();
  }
  function pdfTools(list) {
    VIEW.innerHTML = ""; VIEW.appendChild(back());
    var c = h('<div class="card"><h3>🧩 PDF tools</h3><div class="sub">Add one or more PDFs. Pick, rotate and reorder pages across all of them, then save one PDF (merge) or split.</div><button class="btn sec sm" id="add">➕ Add PDFs</button><div id="ed"></div></div>');
    VIEW.appendChild(c);
    var start = function (fs) { var ed = c.querySelector("#ed"); ed.innerHTML = '<div class="row" style="margin-top:8px"><button class="btn ghost sm" id="all">Select all</button><button class="btn ghost sm" id="none">Select none</button><input class="in" id="rg" placeholder="Pages e.g. 1-3, 7" style="width:160px"><button class="btn ghost sm" id="rgo">Pick</button></div><div class="thumbs" id="th"></div><div id="opts"></div><div id="out"></div>'; pagesEditor(ed, fs); };
    c.querySelector("#add").onclick = function () { pickFile(".pdf,application/pdf", true).then(function (fs) { if (fs.length) { list = (list || []).concat(fs); start(list); } }); };
    if (list && list.length) start(list);
  }
  function zipper(list) {
    VIEW.innerHTML = ""; VIEW.appendChild(back());
    var c = h('<div class="card"><h3>🗜️ Zip files</h3><div class="sub">Pack files into one .zip — nothing inside changes.</div><button class="btn sec sm" id="add">➕ Add files</button><div class="lst" id="l"></div><button class="btn pri block" id="go" style="margin-top:10px">🗜️ Make the zip</button><div id="out"></div></div>');
    VIEW.appendChild(c); var L = list || [];
    var draw = function () { var l = c.querySelector("#l"); l.innerHTML = ""; L.forEach(function (f, i) { var it = h('<div class="it"><b>' + esc(f.name) + "</b><small>" + FS(f.size) + '</small><button class="btn ghost sm">✕</button></div>'); it.querySelector("button").onclick = function () { L.splice(i, 1); draw(); }; l.appendChild(it); }); };
    c.querySelector("#add").onclick = function () { pickFile("", true).then(function (fs) { L = L.concat(fs); draw(); }); };
    c.querySelector("#go").onclick = function () { if (!L.length) return toast("Add files first"); var out = c.querySelector("#out"); out.innerHTML = ""; var tot = L.reduce(function (s, f) { return s + f.size; }, 0); zipFiles(L).then(function (b) { showResult(out, { blob: b, name: "files.zip", before: tot }); }); };
    draw();
  }
  function recorder() {
    VIEW.innerHTML = ""; VIEW.appendChild(back());
    var c = h('<div class="card"><h3>⏺️ Screen recorder</h3><div class="sub">Record a screen, window or tab (with sound), then make it a small MP4 to share.</div><label class="cbx"><input type="checkbox" id="mic"> Also record my voice (microphone)</label><div class="row" style="margin-top:10px"><button class="btn pri" id="go">⏺️ Start recording</button><button class="btn danger" id="st" disabled>⏹ Stop</button><span id="tm" class="hint"></span></div><div id="out"></div></div>');
    VIEW.appendChild(c);
    if (!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia)) {
      c.querySelector("#go").disabled = true;
      c.querySelector("#out").appendChild(h('<div class="hint" style="color:#9A5B00">This device can\'t record the screen from a web page (phones don\'t allow it). Use the phone\'s own <b>Screen recorder</b> from the quick settings, then add the video here — the Studio makes it a small MP4.</div>'));
      var b = h('<button class="btn sec block" style="margin-top:10px">📂 Add a screen recording</button>'); b.onclick = function () { pickFile("video/*").then(function (fs) { if (fs[0]) openFile(fs[0]); }); }; c.appendChild(b); return;
    }
    var rec, parts = [], t0, timer, streams = [];
    c.querySelector("#go").onclick = function () {
      navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true }).then(function (scr) {
        streams.push(scr);
        var micP = c.querySelector("#mic").checked ? navigator.mediaDevices.getUserMedia({ audio: true }).catch(function () { toast("Microphone not allowed — recording without voice"); return null; }) : Promise.resolve(null);
        return micP.then(function (mic) {
          var tracks = scr.getVideoTracks(), aud = scr.getAudioTracks();
          if (mic) { streams.push(mic); var ac = new AudioContext(), dst = ac.createMediaStreamDestination(); if (aud.length) ac.createMediaStreamSource(new MediaStream(aud)).connect(dst); ac.createMediaStreamSource(mic).connect(dst); aud = dst.stream.getAudioTracks(); }
          var ms = new MediaStream(tracks.concat(aud)), mime = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"].find(function (m) { return MediaRecorder.isTypeSupported(m); }) || "";
          parts = []; rec = new MediaRecorder(ms, mime ? { mimeType: mime, videoBitsPerSecond: 4e6 } : {});
          rec.ondataavailable = function (e) { if (e.data.size) parts.push(e.data); };
          rec.onstop = function () { clearInterval(timer); streams.forEach(function (s) { s.getTracks().forEach(function (tr) { tr.stop(); }); }); c.querySelector("#go").disabled = false; c.querySelector("#st").disabled = true; var ext = /mp4/.test(rec.mimeType) ? "mp4" : "webm", bl = new Blob(parts, { type: ext === "mp4" ? "video/mp4" : "video/webm" }), name = "screen_" + new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "") + "." + ext; var out = c.querySelector("#out"); out.innerHTML = ""; showResult(out, { blob: bl, name: name, note: "Raw recording. Tap “Keep working on this” to make it a small MP4 for WhatsApp / email." }); };
          tracks[0].onended = function () { if (rec.state !== "inactive") rec.stop(); };
          rec.start(1000); t0 = Date.now(); c.querySelector("#go").disabled = true; c.querySelector("#st").disabled = false;
          timer = setInterval(function () { var s = Math.round((Date.now() - t0) / 1000); c.querySelector("#tm").textContent = "⏺ " + Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }, 500);
        });
      }).catch(function (e) { if (e && e.name !== "NotAllowedError") toast("Couldn't start: " + (e.message || e)); });
    };
    c.querySelector("#st").onclick = function () { if (rec && rec.state !== "inactive") rec.stop(); };
  }
