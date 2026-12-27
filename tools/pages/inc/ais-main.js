  // ===================== ✨ AI Studio — shell: libraries, hand-off, AI jobs, home, results =====================
  var VIEW = $("view"), FS = AIS.fmtSize, Q = new URLSearchParams(location.search);
  var EMBED = Q.get("embed") === "1", FROM = (Q.get("from") || "").slice(0, 60), ASK = Q.get("ask") || "";
  var FILES = [], CUR = null, STATUS = null, RECENT = [];
  var LIB = { pdflib: ["/vendor/pdf-lib.min.js", function () { return !!window.PDFLib; }], zip: ["/vendor/jszip.min.js", function () { return !!window.JSZip; }], pdfjs: ["/vendor/pdf.js", function () { return !!window.pdfjsLib; }],
    pptx: ["/vendor/pptx/pptxgen.bundle.js", function () { return !!window.PptxGenJS; }], mp4: ["/vendor/mp4muxer/mp4-muxer.min.js", function () { return !!window.Mp4Muxer; }], xlsx: ["/vendor/xlsx.full.min.js", function () { return !!window.XLSX; }] };
  var LOADING = {};
  function need() {
    var ks = [].slice.call(arguments);
    return Promise.all(ks.map(function (k) {
      var L = LIB[k]; if (L[1]()) return Promise.resolve();
      if (!LOADING[k]) LOADING[k] = new Promise(function (ok, no) { var s = document.createElement("script"); s.src = L[0]; s.onload = function () { if (k === "pdfjs") pdfjsLib.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.js"; ok(); }; s.onerror = function () { delete LOADING[k]; no(new Error("Couldn't load a part of the studio — check the internet connection.")); }; document.head.appendChild(s); });
      return LOADING[k];
    }));
  }
  // ---- IndexedDB (shared with aistudio-link.js: files handed over by other tools, saved designs) ----
  function idb() { return new Promise(function (ok, no) { var r = indexedDB.open("ai-studio", 1); r.onupgradeneeded = function () { r.result.createObjectStore("kv"); }; r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); }; }); }
  function kv(op, k, v) { return idb().then(function (db) { return new Promise(function (ok, no) { var tx = db.transaction("kv", op === "get" ? "readonly" : "readwrite"), st = tx.objectStore("kv"), rq = op === "get" ? st.get(k) : op === "del" ? st.delete(k) : st.put(v, k); rq.onsuccess = function () { ok(rq.result); }; rq.onerror = function () { no(rq.error); }; }); }); }
  // ---- AI jobs (server: ais-*) ----
  function aiStatus() { if (STATUS) return Promise.resolve(STATUS); return api({ action: "ais-status" }).then(function (r) { STATUS = r && r.ok ? r : { ai: false, img: false, off: true }; return STATUS; }); }
  function aiJob(body, onMsg) {
    var t0 = Date.now(), tick = 0;
    return api(body).then(function (r) {
      if (!r || !r.ok) throw new Error((r && r.error) || "AI didn't start — try again");
      var job = r.job;
      return new Promise(function (ok, no) {
        var poll = function () {
          api({ action: "ais-poll", job: job }).then(function (p) {
            if (!p || !p.ok) return no(new Error((p && p.error) || "AI error — try again"));
            if (p.st === "run") { tick++; if (onMsg) onMsg(Math.round((Date.now() - t0) / 1000)); if (Date.now() - t0 > 7 * 60e3) return no(new Error("The AI didn't answer in time — try again")); return setTimeout(poll, tick < 6 ? 2000 : 3500); }
            if (p.st === "fail") return no(new Error(p.error || "AI error — try again"));
            if (p.n == null) return ok(p.data);
            var parts = [p.data], i = 1, next = function () { if (i >= p.n) return ok({ img: parts.join(""), model: p.model, note: p.note }); api({ action: "ais-poll", job: job, i: i }).then(function (q) { if (!q || !q.ok) return no(new Error("Couldn't fetch the picture")); parts.push(q.data); i++; next(); }); };
            next();
          });
        };
        setTimeout(poll, 1800);
      });
    });
  }
  // ---- small UI helpers ----
  function h(html) { var d = document.createElement("div"); d.innerHTML = html; return d.firstElementChild; }
  function pbar(box, msg) {
    var el = h('<div class="pbar"><div class="msg">' + esc(msg || "Working…") + '</div><div class="prog"><i style="width:3%"></i></div></div>'); box.appendChild(el);
    return { set: function (p, m) { el.querySelector("i").style.width = Math.max(3, Math.min(100, p * 100)) + "%"; if (m) el.querySelector(".msg").textContent = m; }, done: function () { el.remove(); }, el: el };
  }
  function errBox(box, e) { box.appendChild(h('<div class="err">⚠️ ' + esc((e && e.message) || e || "Something went wrong") + "</div>")); }
  function iconOf(k) { return { image: "🖼️", pdf: "📕", docx: "📝", xlsx: "📗", sheet: "📗", pptx: "📙", video: "🎬", audio: "🎵", heic: "🖼️", oldoffice: "📄" }[k] || "📦"; }
  function pickFile(accept, multi) { return new Promise(function (ok) { var i = document.createElement("input"); i.type = "file"; if (accept) i.accept = accept; i.multiple = !!multi; i.setAttribute("data-ais", "skip"); i.onchange = function () { ok([].slice.call(i.files || [])); }; i.click(); }); }
  function readBytes(f) { return f.arrayBuffer().then(function (b) { return new Uint8Array(b); }); }
  function mimeOf(name) { var e = String(name).split(".").pop().toLowerCase(); return { pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", mp4: "video/mp4", webm: "video/webm", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation", csv: "text/csv", txt: "text/plain", zip: "application/zip" }[e] || "application/octet-stream"; }
  function asFile(blob, name) { try { return new File([blob], name, { type: blob.type || mimeOf(name) }); } catch (e) { blob.name = name; return blob; } }
  function chips(box, items, val, onPick) {   // items: [[value, label]]
    var c = h('<div class="chips"></div>');
    items.forEach(function (it) { var b = h('<button type="button">' + esc(it[1]) + "</button>"); if (String(it[0]) === String(val)) b.className = "on"; b.onclick = function () { [].forEach.call(c.children, function (x) { x.className = ""; }); b.className = "on"; onPick(it[0]); }; c.appendChild(b); });
    box.appendChild(c); return c;
  }
  function tl(name) { if (AUTH && AUTH.token) api({ action: "tl-use", tool: "aistudio", kind: name === "open" ? "opens" : "acts" }); }

  // ---- results: save / share / use in the tool that opened the studio / keep working on it ----
  function showResult(box, R) {   // R: { blob, name, before, note, warn, quality, extra }
    var saved = R.before ? Math.round((1 - R.blob.size / R.before) * 100) : null;
    var el = h('<div class="res' + (R.warn ? " warn" : "") + '"><div class="big"><b>' + esc(FS(R.blob.size)) + "</b>" + (R.before ? "<s>" + esc(FS(R.before)) + "</s>" + (saved > 0 ? "<em>" + saved + "% smaller</em>" : saved < 0 ? '<em style="color:var(--warn)">' + (-saved) + "% bigger</em>" : "") : "") + "</div>" +
      '<div class="hint" style="margin-top:4px">' + esc(R.name) + (R.quality != null ? " · looks the same: <b>" + R.quality + "%</b> (" + (R.quality >= 98 ? "no visible change" : R.quality >= 95 ? "hardly any change" : R.quality >= 90 ? "slightly softer" : "visible quality loss") + ")" : "") + "</div>" +
      (R.note ? '<div class="hint" style="color:' + (R.warn ? "#9A5B00" : "var(--ink2)") + '">' + esc(R.note) + "</div>" : "") + '<div class="row"></div></div>');
    var row = el.querySelector(".row");
    var bt = function (cls, label, fn) { var b = h('<button class="btn ' + cls + ' sm">' + label + "</button>"); b.onclick = fn; row.appendChild(b); return b; };
    if (EMBED && window.parent !== window) bt("pri", "✅ Use in " + esc(FROM || "the tool"), function () { useInTool(R.blob, R.name); });
    bt(EMBED ? "sec" : "pri", "⬇ Save", function () { download(R.blob, R.name); tl("save"); });
    var f = asFile(R.blob, R.name);
    if (navigator.canShare && navigator.canShare({ files: [f] })) bt("sec", "↗ Share", function () { navigator.share({ files: [f], title: R.name }).catch(function () { }); });
    if (AIS.kindOf(f) !== "other") bt("ghost", "🔁 Keep working on this", function () { addFiles([f], true); });
    if (R.extra) R.extra(row);
    box.appendChild(el);
    RECENT.unshift({ name: R.name, size: R.blob.size, blob: R.blob, at: Date.now() }); RECENT = RECENT.slice(0, 8);
    try { el.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (e) { }
    return el;
  }
  function useInTool(blob, name) {
    try { window.parent.postMessage({ ais: "use", file: asFile(blob, name), name: name }, location.origin); toast("Sent to " + (FROM || "the tool")); tl("use"); } catch (e) { toast("Couldn't send it — save it and add it again."); }
  }
  if (EMBED) {
    document.body.classList.add("embed"); $("ebar").hidden = false; $("etitle").textContent = "✨ AI Studio" + (FROM ? " · for " + FROM : "");
    $("eback").onclick = function () { try { window.parent.postMessage({ ais: "close" }, location.origin); } catch (e) { history.back(); } };
  }

  // ---- home ----
  var MAKERS = [
    ["creative", "🎨", "Creative designer", "Posters, posts, status, invites — templates, full editing", 1],
    ["ppt", "📊", "PPT maker", "Brief or notes → a designed, editable deck", 1],
    ["excel", "📈", "Excel maker", "Describe or paste data → a clean, formatted sheet", 1],
    ["word", "📝", "Word & letter writer", "Letters, notices, reports, SOPs → Word / PDF", 1],
    ["pdftools", "🧩", "PDF tools", "Merge, split, pick pages, page numbers, watermark", 0],
    ["photopdf", "🖼️", "Photos → PDF", "Many photos or scans into one tidy PDF", 0],
    ["record", "⏺️", "Screen recorder", "Record the screen, then make it small MP4", 0],
    ["zip", "🗜️", "Zip files", "Pack many files into one .zip (no quality change)", 0],
  ];
  function home() {
    CUR = null; VIEW.innerHTML = "";
    var c = h('<div class="card"><button class="drop" id="drop"><span>📂</span>Add a file to compress, improve or convert<small>Photo · PDF · Word · Excel · PowerPoint · video · screen recording — or many files at once<br>Nothing is uploaded: the work happens on this device</small></button></div>');
    VIEW.appendChild(c);
    var d = c.querySelector("#drop");
    d.onclick = function () { pickFile("", true).then(function (fs) { if (fs.length) addFiles(fs); }); };
    ["dragenter", "dragover"].forEach(function (e) { d.addEventListener(e, function (ev) { ev.preventDefault(); d.classList.add("on"); }); });
    ["dragleave", "drop"].forEach(function (e) { d.addEventListener(e, function (ev) { ev.preventDefault(); d.classList.remove("on"); if (e === "drop" && ev.dataTransfer.files.length) addFiles([].slice.call(ev.dataTransfer.files)); }); });
    var m = h('<div class="card"><h3>✨ Create</h3><div class="sub">AI writes the first version; you edit everything before saving</div><div class="grid"></div></div>');
    MAKERS.forEach(function (x) { var b = h('<button class="mk"><i>' + x[1] + "</i><b>" + esc(x[2]) + (x[4] ? '<span class="ai">AI</span>' : "") + "</b><small>" + esc(x[3]) + "</small></button>"); b.onclick = function () { go(x[0]); }; m.querySelector(".grid").appendChild(b); });
    VIEW.appendChild(m);
    var t = h('<div class="card"><h3>💡 What each file can do</h3><div class="ans" style="font-size:13px">' +
      "<b>🖼️ Photos:</b> compress to any size (quality score shown), auto-fix, scan clean-up, crop & resize, AI photo edit, JPG / PNG / WebP / PDF.\n" +
      "<b>📕 PDF:</b> compress (text stays sharp & selectable), pick / rotate / delete pages, merge, split, page numbers, watermark, PDF → photos / Word, clean a scanned PDF.\n" +
      "<b>📝 Word · 📗 Excel · 📙 PPT:</b> compress the pictures inside, AI rewrite / translate, clean & format sheets, AI summary of a sheet, AI redesign of a deck.\n" +
      "<b>🎬 Videos & screen recordings:</b> compress to a size (e.g. 16 MB for WhatsApp), trim, mute, MP4, save a frame as a photo.</div>" +
      '<div class="hint">Other BI tools that take files show a ✨ <b>AI Studio</b> button after you pick a file, so you can make it smaller or better first.</div></div>');
    VIEW.appendChild(t);
    if (RECENT.length) {
      var r = h('<div class="card"><h3>🕘 Made in this session</h3><div class="lst"></div></div>');
      RECENT.forEach(function (x) { var it = h('<div class="it"><span>' + iconOf(AIS.kindOf({ name: x.name })) + "</span><b>" + esc(x.name) + "</b><small>" + FS(x.size) + '</small><button class="btn ghost sm">⬇</button></div>'); it.querySelector("button").onclick = function () { download(x.blob, x.name); }; r.querySelector(".lst").appendChild(it); });
      VIEW.appendChild(r);
    }
  }
  function go(screen, arg) {
    try { history.replaceState(null, "", location.pathname + location.search + (screen && screen !== "home" ? "#" + screen : "")); } catch (e) { }
    window.scrollTo(0, 0);
    if (screen === "creative") return creative(arg);
    if (screen === "ppt") return pptMaker(arg);
    if (screen === "excel") return excelMaker(arg);
    if (screen === "word") return wordMaker(arg);
    if (screen === "pdftools") return pdfTools(arg);
    if (screen === "photopdf") return photosToPdf(arg);
    if (screen === "record") return recorder();
    if (screen === "zip") return zipper(arg);
    home();
  }
  function back(label) { var b = h('<button class="back">← ' + esc(label || "AI Studio home") + "</button>"); b.onclick = function () { go("home"); }; return b; }

  // ---- files in ----
  function addFiles(fs, replace) {
    fs = fs.filter(Boolean); if (!fs.length) return;
    if (fs.length > 1) {
      var kinds = fs.map(AIS.kindOf);
      if (kinds.every(function (k) { return k === "pdf"; })) return pdfTools(fs);
      return batch(fs);
    }
    FILES = [fs[0]]; openFile(fs[0]);
  }
  function start() {
    var m = /(?:^|[#&])in=([\w-]+)/.exec(location.hash);
    if (m) {
      return kv("get", "in:" + m[1]).then(function (x) {
        kv("del", "in:" + m[1]).catch(function () { });
        if (x && x.file) { var f = x.file instanceof File ? x.file : asFile(x.file, x.name || "file"); openFile(f, ASK); } else home();
      }).catch(function () { home(); });
    }
    var s = (location.hash || "").replace("#", "");
    if (["creative", "ppt", "excel", "word", "pdftools", "photopdf", "record", "zip"].indexOf(s) >= 0) go(s); else home();
    tl("open");
  }
