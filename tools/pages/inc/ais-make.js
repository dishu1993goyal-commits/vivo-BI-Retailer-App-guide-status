  // ===================== makers: PPT, Excel, Word =====================
  var LANGS = [["en", "English"], ["hi", "हिन्दी"], ["hinglish", "Hinglish"]];
  function sourceBox(c, initial) {   // paste text or add a file; the phone reads the file's words (the file itself never leaves the phone)
    var box = h('<div><label class="lb">Material to use (optional)</label><textarea class="in" id="src" placeholder="Paste notes, numbers or a table — or add a file below"></textarea><div class="row" style="margin-top:6px"><button class="btn ghost sm" id="sf">📎 Read a file (Excel, Word, PDF, PPT, CSV)</button><span class="hint" id="sfn"></span></div></div>');
    c.appendChild(box); var ta = box.querySelector("#src"); if (initial) ta.value = initial;
    box.querySelector("#sf").onclick = function () { pickFile(".xlsx,.xls,.csv,.docx,.pdf,.pptx,.txt").then(function (fs) { var f = fs[0]; if (!f) return; var k = AIS.kindOf(f), s = box.querySelector("#sfn"); s.textContent = "Reading " + f.name + "…";
      var p = k === "xlsx" || k === "sheet" ? sheetSummary(f).then(function (x) { return x.text; }) : k === "docx" ? need("zip").then(function () { return readBytes(f); }).then(AIS.docx.read).then(AIS.docx.text) : k === "pptx" ? need("zip").then(function () { return readBytes(f); }).then(AIS.pptxText).then(function (sl) { return sl.map(function (x) { return "Slide " + x.n + ": " + x.title + "\n" + x.lines.join("\n"); }).join("\n\n"); }) : k === "pdf" ? readBytes(f).then(function (b) { return pdfText(b); }).then(function (r) { return AIS.docx.text(r.blocks); }) : f.text();
      p.then(function (t) { ta.value = (ta.value ? ta.value + "\n\n" : "") + "From " + f.name + ":\n" + String(t).slice(0, 40000); s.textContent = "✓ " + f.name; }).catch(function (e) { s.textContent = "⚠️ " + (e.message || e); }); }); };
    return function () { return ta.value; };
  }
  function langPick(c, v) { var cur = v || "en"; c.appendChild(h('<label class="lb">Language</label>')); chips(c, LANGS, cur, function (x) { cur = x; }); return function () { return cur; }; }
  function aiNote(box) { aiStatus().then(function (s) { if (!s.ai) box.appendChild(h('<div class="hint" style="color:#9A5B00">⚠️ AI is not set up yet — an admin can add free keys in 🔀 AI Router. You can still type everything yourself below.</div>')); }); }

  // ---------- 📊 PPT maker ----------
  var LAYOUTS = [["title", "Title"], ["agenda", "Agenda"], ["bullets", "Points"], ["two", "Two columns"], ["kpi", "Big numbers"], ["chart", "Chart"], ["timeline", "Timeline"], ["table", "Table"], ["quote", "Quote"], ["section", "Section break"], ["closing", "Closing"]];
  var K = { theme: "vivo" };
  function pptMaker(pre) {
    pre = pre || {}; VIEW.innerHTML = ""; VIEW.appendChild(back());
    var c = h('<div class="card"><h3>📊 PPT maker</h3><div class="sub">Write what the deck is about. The AI plans the story and slides; you edit every word, then download an editable PowerPoint.</div><label class="lb">What is the deck about?</label><textarea class="in" id="br" placeholder="e.g. Q4 2026 BI review for HO: KPI ranking changes, Retailer App usability, VRS migration status, plan for Q1-2027"></textarea><div class="g2"><div><label class="lb">Audience</label><input class="in" id="au" placeholder="vivo management"></div><div><label class="lb">Slides</label><select class="in" id="n"><option>5</option><option>6</option><option selected>8</option><option>10</option><option>12</option><option>15</option></select></div></div><div id="lg"></div><div id="sb"></div><label class="lb">Look</label><div id="th"></div><button class="btn pri block" id="go" style="margin-top:10px">🤖 Plan the deck</button><button class="btn ghost block" id="man" style="margin-top:6px">✍️ Start with an empty outline</button><div id="out"></div></div>');
    VIEW.appendChild(c); aiNote(c);
    if (pre.brief) c.querySelector("#br").value = pre.brief; if (pre.slides) c.querySelector("#n").value = [5, 6, 8, 10, 12, 15].reduce(function (a, b) { return Math.abs(b - pre.slides) < Math.abs(a - pre.slides) ? b : a; });
    var getL = langPick(c.querySelector("#lg")), getS = sourceBox(c.querySelector("#sb"), pre.src);
    chips(c.querySelector("#th"), Object.keys(AIS.THEMES).map(function (k) { return [k, AIS.THEMES[k].name]; }), K.theme, function (v) { K.theme = v; });
    c.querySelector("#man").onclick = function () { K.deck = { title: c.querySelector("#br").value.trim().slice(0, 80) || "Presentation", subtitle: "", slides: [{ layout: "title", title: c.querySelector("#br").value.trim().slice(0, 80) || "Presentation" }, { layout: "bullets", title: "Key points", bullets: ["", ""] }, { layout: "closing", title: "Thank you" }] }; outline(c.querySelector("#out")); };
    c.querySelector("#go").onclick = function () {
      var br = c.querySelector("#br").value.trim(); if (!br && !getS().trim()) return toast("Write what the deck is about");
      var out = c.querySelector("#out"), btn = c.querySelector("#go"); out.innerHTML = ""; btn.disabled = true; var pb = pbar(out, "The AI is planning the deck…");
      aiJob({ action: "ais-write", kind: "deck", brief: br, text: getS(), lang: getL(), opts: { audience: c.querySelector("#au").value.trim(), slides: +c.querySelector("#n").value } }, function (s) { pb.set(Math.min(0.92, 0.08 + s / 80), "The AI is planning the deck… " + s + " s"); })
        .then(function (d) { pb.done(); K.deck = d; outline(out); tl("ppt:ai"); }).catch(function (e) { pb.done(); errBox(out, e); }).then(function () { btn.disabled = false; });
    };
    if (pre.deck) { K.deck = pre.deck; outline(c.querySelector("#out")); }
  }
  function lines(a) { return (a || []).join("\n"); }
  function unlines(s) { return String(s || "").split("\n").map(function (x) { return x.replace(/^\s*[-•*]\s*/, "").trim(); }).filter(Boolean); }
  function pipes(s) { return String(s || "").split("\n").map(function (x) { return x.split("|").map(function (y) { return y.trim(); }); }).filter(function (r) { return r.join("").length; }); }
  function outline(out) {
    out.innerHTML = ""; var D = K.deck; D.slides = D.slides || [];
    var top = h('<div style="margin-top:12px"><div class="g2"><div><label class="lb">Deck title</label><input class="in" id="dt"></div><div><label class="lb">Footer</label><input class="in" id="ft" placeholder="e.g. vivo BI · Dec 2026"></div></div><div id="sl"></div><div class="row" style="margin-top:8px"><button class="btn ghost sm" id="add">➕ Add slide</button></div><div class="row" style="margin-top:12px"><button class="btn pri" id="mk">📥 Make the PowerPoint</button></div><div id="res"></div><div class="hint">Want a top-management review of the finished deck? Open it in 🏛 Executive deck & Deck doctor.</div></div>');
    out.appendChild(top);
    top.querySelector("#dt").value = D.title || ""; top.querySelector("#ft").value = D.footer || ""; top.querySelector("#dt").oninput = function () { D.title = this.value; }; top.querySelector("#ft").oninput = function () { D.footer = this.value; };
    var sl = top.querySelector("#sl");
    var draw = function () {
      sl.innerHTML = "";
      D.slides.forEach(function (s, i) {
        var e = h('<div class="sc"><div class="hd"><b>' + (i + 1) + '</b><select class="in">' + LAYOUTS.map(function (l) { return '<option value="' + l[0] + '"' + (l[0] === s.layout ? " selected" : "") + ">" + l[1] + "</option>"; }).join("") + '</select><input class="in" placeholder="Slide headline"><button data-a="u">▲</button><button data-a="d">▼</button><button data-a="x">🗑</button></div><div class="bd"></div></div>');
        var sel = e.querySelector("select"), ti = e.querySelector(".hd input"); ti.value = s.title || "";
        sel.onchange = function () { s.layout = sel.value; draw(); }; ti.oninput = function () { s.title = ti.value; };
        e.querySelectorAll(".hd button").forEach(function (b) { b.onclick = function () { var a = b.getAttribute("data-a"); if (a === "x") D.slides.splice(i, 1); if (a === "u" && i) { D.slides.splice(i, 1); D.slides.splice(i - 1, 0, s); } if (a === "d" && i < D.slides.length - 1) { D.slides.splice(i, 1); D.slides.splice(i + 1, 0, s); } draw(); }; });
        var bd = e.querySelector(".bd"), fld = function (label, val, set, big) { var w = h('<div><label class="lb">' + label + "</label>" + (big ? '<textarea class="in" style="min-height:70px"></textarea>' : '<input class="in">') + "</div>"), x = w.querySelector(".in"); x.value = val || ""; x.oninput = function () { set(x.value); }; bd.appendChild(w); };
        var L = s.layout;
        if (L === "title" || L === "section") fld("Subtitle", s.sub, function (v) { s.sub = v; });
        if (L === "bullets" || L === "agenda" || L === "closing" || L === "kpi" || L === "chart") fld(L === "agenda" ? "Agenda items (one per line)" : L === "closing" ? "Contact / closing lines (one per line)" : "Points (one per line)", lines(s.bullets), function (v) { s.bullets = unlines(v); }, true);
        if (L === "bullets") fld("Highlight box (optional): value | meaning", s.highlight ? (s.highlight.v || "") + " | " + (s.highlight.l || "") : "", function (v) { var p = v.split("|"); s.highlight = v.trim() ? { v: (p[0] || "").trim(), l: (p[1] || "").trim() } : null; });
        if (L === "two") { s.left = s.left || {}; s.right = s.right || {}; fld("Left title", s.left.title, function (v) { s.left.title = v; }); fld("Left points", lines(s.left.bullets), function (v) { s.left.bullets = unlines(v); }, true); fld("Right title", s.right.title, function (v) { s.right.title = v; }); fld("Right points", lines(s.right.bullets), function (v) { s.right.bullets = unlines(v); }, true); }
        if (L === "kpi") fld("Big numbers (one per line): value | label", (s.stats || []).map(function (x) { return x.v + " | " + (x.l || ""); }).join("\n"), function (v) { s.stats = pipes(v).map(function (r) { return { v: r[0], l: r[1] || "" }; }); }, true);
        if (L === "chart") { s.chart = s.chart || { type: "bar", labels: [], series: [{ name: "", values: [] }] }; fld("Chart type: bar, line or doughnut", s.chart.type, function (v) { s.chart.type = /line|doughnut|pie/.test(v) ? v.trim() : "bar"; }); fld("Labels (comma separated)", (s.chart.labels || []).join(", "), function (v) { s.chart.labels = v.split(",").map(function (x) { return x.trim(); }).filter(Boolean); }); fld("Series (one per line): name: 10, 20, 30", (s.chart.series || []).map(function (x) { return (x.name || "") + ": " + (x.values || []).join(", "); }).join("\n"), function (v) { s.chart.series = String(v).split("\n").filter(function (x) { return x.trim(); }).map(function (x) { var p = x.split(":"), vals = (p.length > 1 ? p.slice(1).join(":") : p[0]).split(",").map(function (y) { return parseFloat(String(y).replace(/[₹,%\s]/g, "")) || 0; }); return { name: p.length > 1 ? p[0].trim() : "", values: vals }; }); }, true); }
        if (L === "timeline") fld("Steps (one per line): title | detail", (s.steps || []).map(function (x) { return x.t + " | " + (x.d || ""); }).join("\n"), function (v) { s.steps = pipes(v).map(function (r) { return { t: r[0], d: r[1] || "" }; }); }, true);
        if (L === "table") fld("Rows (one per line, cells with | ) — first row is the header", (s.rows || []).map(function (r) { return r.join(" | "); }).join("\n"), function (v) { s.rows = pipes(v); }, true);
        if (L === "quote") { fld("Quote", s.quote, function (v) { s.quote = v; }, true); fld("By", s.by, function (v) { s.by = v; }); }
        fld("Speaker notes (optional)", s.notes, function (v) { s.notes = v; }, true);
        sl.appendChild(e);
      });
    };
    top.querySelector("#add").onclick = function () { D.slides.splice(Math.max(0, D.slides.length - 1), 0, { layout: "bullets", title: "", bullets: [] }); draw(); };
    top.querySelector("#mk").onclick = function () {
      var res = top.querySelector("#res"); res.innerHTML = ""; var pb = pbar(res, "Designing the slides…");
      Promise.all([need("pptx"), logoData()]).then(function (x) { var p = AIS.buildDeck(window.PptxGenJS, D, K.theme, { logo: x[1] }); return p.write({ outputType: "blob" }); }).then(function (b) {
        pb.done(); var name = (D.title || "deck").replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 60) + ".pptx";
        showResult(res, { blob: b.type ? b : new Blob([b], { type: mimeOf(name) }), name: name, note: D.slides.length + " slides · " + AIS.THEMES[K.theme].name + " look · every text box is editable in PowerPoint" }); tl("ppt:make");
      }).catch(function (e) { pb.done(); errBox(res, e); });
    };
    draw();
  }
  var LOGO = null;
  function logoData() { if (LOGO) return Promise.resolve(LOGO); return fetch("brand-logo.png").then(function (r) { return r.blob(); }).then(function (b) { return new Promise(function (ok) { var fr = new FileReader(); fr.onload = function () { LOGO = fr.result; ok(LOGO); }; fr.readAsDataURL(b); }); }).catch(function () { return null; }); }

  // ---------- 📈 Excel maker ----------
  function excelMaker(pre) {
    pre = pre || {}; VIEW.innerHTML = ""; VIEW.appendChild(back());
    var c = h('<div class="card"><h3>📈 Excel maker</h3><div class="sub">Describe the sheet you need, or paste messy data — you get a clean, formatted Excel with filters, frozen header, ₹ and % formats and totals.</div><label class="lb">What is the sheet for?</label><textarea class="in" id="br" placeholder="e.g. Daily market visit tracker for VBMs: date, store code, state, visit purpose, photos taken, issue, follow-up date"></textarea><div id="lg"></div><div id="sb"></div><div class="row" style="margin-top:10px"><button class="btn pri" id="go">🤖 Make it with AI</button><button class="btn sec" id="raw">📋 Format my pasted table (no AI)</button></div><div id="out"></div></div>');
    VIEW.appendChild(c); aiNote(c);
    if (pre.brief) c.querySelector("#br").value = pre.brief;
    var getL = langPick(c.querySelector("#lg")), getS = sourceBox(c.querySelector("#sb"), pre.src);
    c.querySelector("#raw").onclick = function () {
      var t = getS().replace(/^From .+:\n/gm, ""); if (!t.trim()) return toast("Paste a table first");
      var sep = (t.split("\n")[0].match(/\t/g) || []).length ? "\t" : (t.split("\n")[0].match(/\|/g) || []).length >= 2 ? "|" : ",";
      var rows = t.split(/\r?\n/).filter(function (l) { return l.trim() && !/^[\s|:-]+$/.test(l); }).map(function (l) { return (sep === "|" ? l.replace(/^\s*\||\|\s*$/g, "") : l).split(sep).map(function (x) { return x.trim().replace(/^"|"$/g, ""); }); });
      var cl = AIS.xlsx.clean(rows[0] || [], rows.slice(1), {}); bookEditor(c.querySelector("#out"), { sheets: [{ name: "Sheet1", title: "", cols: cl.head.map(function (n, i) { return { name: n, type: cl.types[i] }; }), rows: cl.rows, totals: cl.types.some(function (x) { return /int|num|inr/.test(x); }) }] });
    };
    c.querySelector("#go").onclick = function () {
      var br = c.querySelector("#br").value.trim(); if (!br && !getS().trim()) return toast("Describe the sheet or paste data");
      var out = c.querySelector("#out"), btn = c.querySelector("#go"); out.innerHTML = ""; btn.disabled = true; var pb = pbar(out, "The AI is building the sheet…");
      aiJob({ action: "ais-write", kind: "excel", brief: br, text: getS(), lang: getL() }, function (s) { pb.set(Math.min(0.92, 0.08 + s / 70), "The AI is building the sheet… " + s + " s"); })
        .then(function (d) { pb.done(); bookEditor(out, d); tl("excel:ai"); }).catch(function (e) { pb.done(); errBox(out, e); }).then(function () { btn.disabled = false; });
    };
  }
  function bookEditor(out, book) {
    out.innerHTML = ""; var TYPES = [["text", "Text"], ["int", "Whole number"], ["num", "Number"], ["inr", "₹ amount"], ["pct", "%"], ["date", "Date"]];
    (book.sheets || []).forEach(function (s, si) {
      s.cols = (s.cols || []).map(function (x) { return typeof x === "string" ? { name: x, type: "text" } : x; });
      var e = h('<div class="sc"><div class="hd"><b>📄</b><input class="in" placeholder="Sheet name"></div><label class="lb">Title above the table</label><input class="in" id="tt"><div class="mini" style="margin-top:6px">Columns — rename or change the kind:</div><div id="cols" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:6px;margin-top:4px"></div><label class="cbx"><input type="checkbox" id="tot"> Totals row</label><div id="pv"></div></div>');
      var nm = e.querySelector(".hd input"); nm.value = s.name || "Sheet" + (si + 1); nm.oninput = function () { s.name = nm.value; };
      e.querySelector("#tt").value = s.title || ""; e.querySelector("#tt").oninput = function () { s.title = this.value; };
      e.querySelector("#tot").checked = !!s.totals; e.querySelector("#tot").onchange = function () { s.totals = this.checked; };
      var pv = e.querySelector("#pv"), redraw = function () { pv.innerHTML = ""; pv.appendChild(tablePreview(s)); };
      s.cols.forEach(function (col) { var w = h('<div style="display:flex;gap:4px"><input class="in" style="flex:1;padding:6px 8px;font-size:13px"><select class="in" style="width:auto;padding:6px;font-size:12px">' + TYPES.map(function (t) { return '<option value="' + t[0] + '"' + (t[0] === col.type ? " selected" : "") + ">" + t[1] + "</option>"; }).join("") + "</select></div>"); w.querySelector("input").value = col.name; w.querySelector("input").oninput = function () { col.name = this.value; }; w.querySelector("select").onchange = function () { col.type = this.value; redraw(); }; e.querySelector("#cols").appendChild(w); });
      redraw(); out.appendChild(e);
    });
    if (book.note) out.appendChild(h('<div class="hint">' + esc(book.note) + "</div>"));
    var row = h('<div class="row" style="margin-top:10px"><button class="btn pri" id="sv">📥 Make the Excel</button><button class="btn ghost" id="csv">CSV</button></div>'), res = h("<div></div>"); out.appendChild(row); out.appendChild(res);
    row.querySelector("#sv").onclick = function () { res.innerHTML = ""; need("zip").then(function () { return AIS.xlsx.write(book); }).then(function (u) { var name = String((book.sheets[0] || {}).title || (book.sheets[0] || {}).name || "sheet").replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 60) + ".xlsx"; showResult(res, { blob: new Blob([u], { type: mimeOf(name) }), name: name, note: book.sheets.length + " sheet" + (book.sheets.length > 1 ? "s" : "") + " · " + book.sheets.reduce(function (a, s) { return a + (s.rows || []).length; }, 0) + " rows" }); tl("excel:make"); }).catch(function (e) { errBox(res, e); }); };
    row.querySelector("#csv").onclick = function () { var s = book.sheets[0], q = function (v) { v = v == null ? "" : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }; var t = [s.cols.map(function (x) { return q(x.name); }).join(",")].concat((s.rows || []).map(function (r) { return s.cols.map(function (_, i) { return q(r[i]); }).join(","); })).join("\r\n"); res.innerHTML = ""; showResult(res, { blob: new Blob(["\ufeff" + t], { type: "text/csv" }), name: (s.name || "sheet") + ".csv" }); };
  }

  // ---------- 📝 Word & letter writer ----------
  var DOCT = [["letter", "✉️ Letter"], ["notice", "📌 Notice / circular"], ["report", "📊 Report"], ["sop", "📋 SOP / process"], ["email", "📧 Email"], ["minutes", "🗒 Meeting minutes"], ["proposal", "💡 Proposal"], ["document", "📄 Other"]];
  function toMd(bl) { var n = 0; return bl.map(function (b) { if (b.t !== "num") n = 0; return b.t === "title" ? "# " + b.text : b.t === "h1" ? "## " + b.text : b.t === "h2" || b.t === "h3" ? "### " + b.text : b.t === "bullet" ? "- " + b.text : b.t === "num" ? (++n) + ". " + b.text : b.t === "quote" ? "> " + b.text : b.t === "table" ? b.rows.map(function (r) { return "| " + r.join(" | ") + " |"; }).join("\n") : b.text; }).join("\n\n"); }
  function fromMd(s) {
    var out = [], tbl = null;
    String(s || "").split(/\r?\n/).forEach(function (l) {
      var t = l.trim(); if (/^\|.*\|$/.test(t)) { if (/^\|[\s:|-]+\|$/.test(t)) return; var cells = t.slice(1, -1).split("|").map(function (x) { return x.trim(); }); if (!tbl) { tbl = { t: "table", rows: [] }; out.push(tbl); } tbl.rows.push(cells); return; } tbl = null;
      if (!t) return; var m;
      if ((m = /^#\s+(.*)/.exec(t))) out.push({ t: "title", text: m[1] }); else if ((m = /^##\s+(.*)/.exec(t))) out.push({ t: "h1", text: m[1] }); else if ((m = /^###+\s+(.*)/.exec(t))) out.push({ t: "h2", text: m[1] });
      else if ((m = /^[-•*]\s+(.*)/.exec(t))) out.push({ t: "bullet", text: m[1] }); else if ((m = /^\d+[.)]\s+(.*)/.exec(t))) out.push({ t: "num", text: m[1] }); else if ((m = /^>\s*(.*)/.exec(t))) out.push({ t: "quote", text: m[1] });
      else { var last = out[out.length - 1]; if (last && last.t === "p" && !/^\s*$/.test(l) && last._open) last.text += "\n" + t; else out.push({ t: "p", text: t, _open: true }); }
    });
    return out.map(function (b) { delete b._open; return b; });
  }
  function wordMaker(pre) {
    pre = pre || {}; VIEW.innerHTML = ""; VIEW.appendChild(back());
    var c = h('<div class="card"><h3>📝 Word & letter writer</h3><div class="sub">Pick the kind, say what it should say. The AI writes it in proper format; you edit, then save Word or PDF.</div><div id="ty"></div><label class="lb">What should it say?</label><textarea class="in" id="br" placeholder="e.g. Notice to all state BI teams: from 1 Jan 2027 Q1 KPI changes — Support desk optional, VRS migration added; submit data by the 5th of each month"></textarea><div class="g2"><div><label class="lb">Length</label><select class="in" id="ln"><option value="short">Short</option><option value="medium" selected>Medium</option><option value="long">Detailed</option></select></div><div id="lg"></div></div><div id="sb"></div><button class="btn pri block" id="go" style="margin-top:10px">🤖 Write it</button><div id="out"></div></div>');
    VIEW.appendChild(c); aiNote(c);
    var ty = "notice"; chips(c.querySelector("#ty"), DOCT, ty, function (v) { ty = v; });
    var getL = langPick(c.querySelector("#lg")), getS = sourceBox(c.querySelector("#sb"), pre.src);
    c.querySelector("#go").onclick = function () {
      var br = c.querySelector("#br").value.trim(); if (!br) return toast("Write what it should say");
      var out = c.querySelector("#out"), btn = c.querySelector("#go"); out.innerHTML = ""; btn.disabled = true; var pb = pbar(out, "The AI is writing…");
      aiJob({ action: "ais-write", kind: "doc", brief: br, text: getS(), lang: getL(), opts: { type: ty, length: c.querySelector("#ln").value } }, function (s) { pb.set(Math.min(0.92, 0.08 + s / 60), "The AI is writing… " + s + " s"); })
        .then(function (d) { pb.done(); docEditor(out, d.blocks, d.title); tl("word:ai"); }).catch(function (e) { pb.done(); errBox(out, e); }).then(function () { btn.disabled = false; });
    };
    if (pre.blocks) docEditor(c.querySelector("#out"), pre.blocks, pre.title);
  }
  function docEditor(out, blocks, title) {
    out.innerHTML = "";
    var e = h('<div style="margin-top:12px"><label class="lb">Edit the text — # title, ## heading, - bullet, 1. numbered, | table | row |, **bold**</label><textarea class="in" id="md" style="min-height:340px;font-size:13.5px"></textarea><div class="row" style="margin-top:8px"><button class="btn pri" id="dx">📥 Word (.docx)</button><button class="btn sec" id="pd">📕 PDF</button><button class="btn ghost" id="cp">📋 Copy text</button></div><div class="row" style="margin-top:8px"><input class="in" id="ins" placeholder="Change the wording, e.g. more formal / shorter / in Hindi" style="flex:1;min-width:180px"><button class="btn ghost" id="ai">🤖 Improve wording</button></div><div id="res"></div></div>');
    out.appendChild(e); var md = e.querySelector("#md"); md.value = toMd(blocks || []);
    var res = e.querySelector("#res"), name = function (ext) { var b = fromMd(md.value), t = (b.find(function (x) { return x.t === "title"; }) || {}).text || title || "document"; return t.replace(/\*\*/g, "").replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 60) + "." + ext; };
    e.querySelector("#dx").onclick = function () { res.innerHTML = ""; need("zip").then(function () { return AIS.docx.write({ title: name("x"), blocks: fromMd(md.value) }); }).then(function (u) { showResult(res, { blob: new Blob([u], { type: mimeOf("a.docx") }), name: name("docx"), note: "Opens in Word, Google Docs and WPS — headings, lists and tables are real Word styles" }); tl("word:make"); }).catch(function (x) { errBox(res, x); }); };
    e.querySelector("#pd").onclick = function () { res.innerHTML = ""; var pb = pbar(res, "Drawing pages…"); blocksToPdf(fromMd(md.value), pb).then(function (b) { pb.done(); showResult(res, { blob: b, name: name("pdf"), note: "A4 pages. Text in this PDF can't be selected — use the Word file when someone needs to edit." }); }).catch(function (x) { pb.done(); errBox(res, x); }); };
    e.querySelector("#cp").onclick = function () { navigator.clipboard && navigator.clipboard.writeText(md.value.replace(/^#+\s+/gm, "").replace(/\*\*/g, "")).then(function () { toast("Copied"); }); };
    e.querySelector("#ai").onclick = function () {
      var ins = e.querySelector("#ins").value.trim() || "Make it more professional and concise";
      var bl = fromMd(md.value), send = bl.map(function (b, i) { return b.t === "table" ? null : { id: String(i), t: b.t, text: b.text }; }).filter(Boolean);
      res.innerHTML = ""; var pb = pbar(res, "The AI is improving the wording…");
      aiJob({ action: "ais-write", kind: "improve", brief: ins, blocks: send }, function (s) { pb.set(Math.min(0.9, 0.1 + s / 50), "The AI is improving the wording… " + s + " s"); }).then(function (r) { pb.done(); (r.blocks || []).forEach(function (x) { if (bl[+x.id]) bl[+x.id].text = x.text; }); md.value = toMd(bl); toast((r.blocks || []).length + " parts changed"); }).catch(function (x) { pb.done(); errBox(res, x); });
    };
  }
