  // ================= 📤 exports: each box (Excel with formulas + chart, PDF, PNG, CSV) and the whole dashboard (formula-driven Excel with raw IMEIs, PDF, images, PowerPoint, HTML, CSV) =================
  var XS = PFXL.S;
  function fname(s) { return String(s || "export").replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "_").slice(0, 60) || "export"; }
  function stamp() { return new Date(Date.now() + 19800000).toISOString().slice(0, 10); }
  function libImg() { return lgLib("/vendor/html-to-image.js", function () { return window.htmlToImage; }); }
  function libPdf() { return lgLib("/vendor/jspdf/jspdf.umd.min.js", function () { return window.jspdf && window.jspdf.jsPDF; }); }
  function bgCol() { var c = getComputedStyle(document.body).backgroundColor; return !c || c === "rgba(0, 0, 0, 0)" || c === "transparent" ? "#ffffff" : c; }
  function imgOpt(px) { return { pixelRatio: px || 2, backgroundColor: bgCol(), cacheBust: true, filter: function (n) { return !(n.classList && (n.classList.contains("noexp") || n.classList.contains("tipx"))); } }; }
  function u8(dataUrl) { var b = atob(dataUrl.split(",")[1]), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  function pick(title, opts) {
    var o = document.createElement("div"); o.className = "ov2"; o.innerHTML = '<div class="sh2"><div class="shh"><b>' + esc(title) + '</b><button class="ic2" data-x>✕</button></div><div class="shb"><div class="xpm">' + opts.map(function (x, i) { return '<button class="xpb" data-i="' + i + '"><i>' + x[0] + "</i><span><b>" + esc(x[1]) + "</b><small>" + esc(x[2] || "") + "</small></span></button>"; }).join("") + "</div></div></div>";
    o.onclick = function (e) { var b = e.target.closest && e.target.closest("[data-i]"); if (b) { o.remove(); opts[+b.dataset.i][3](); } else if (e.target === o || e.target.hasAttribute("data-x")) o.remove(); };
    document.body.appendChild(o);
  }
  function fail(e) { busy(""); toast("Export failed: " + (e && e.message || e)); }
  var TITLE = "vivo online IMEI analysis";

  // ---------- one box ----------
  function boxMenu(id) {
    var X0 = XD[id]; if (!X0) return;
    pick("⤓ " + X0.title, [["📗", "Excel", "Its numbers with total formulas and a chart", function () { boxExcel(id); }], ["📕", "PDF", "This box as a page", function () { boxShot(id, "pdf"); }], ["🖼️", "Image (PNG)", "A picture of this box", function () { boxShot(id, "png"); }], ["📄", "CSV", "Plain numbers, opens anywhere", function () { boxCsv(id); }], ["✨", "Ask AI about this", "The AI reads this table", function () { ST.tab = "ai"; ST.aiBox = XD[id] || null; results(); }]]);
  }
  function cellOut(v, pct) { if (v != null && typeof v === "object" && "pct" in v) return { v: v.pct, s: XS.pct }; if (typeof v === "number") return { v: v, s: Math.round(v) === v ? XS.int : XS.dec }; return v === "" || v == null ? null : { v: String(v), s: XS.text }; }
  // a box's tables appended to a sheet: title, each table with a total row (SUM formulas), heat tables with row totals and a colour scale, one native chart per chart-like table
  function addBox(SH, X0, filt) {
    var rows = SH.rows, ref = function (c, r) { return PFXL.col(c) + r; }, q = "'" + SH.name.replace(/'/g, "''") + "'!";
    rows.push([{ v: X0.title, s: XS.sec }]); rows.push([{ v: (X0.sub ? X0.sub + " · " : "") + (filt || ""), s: XS.sub }]);
    X0.tables.forEach(function (T) {
      var heat = T.kind === "heat", nc = T.head.length, start = rows.length + 1;
      var isPct = T.head.map(function (_, j) { return T.pctCol === j || T.rows.some(function (r) { return r[j] && typeof r[j] === "object" && "pct" in r[j]; }); });
      var isNum = T.head.map(function (_, j) { return j > 0 && T.rows.length && T.rows.every(function (r) { var v = r[j]; return v === "" || v == null || typeof v === "number"; }); });
      rows.push(T.head.concat(heat ? ["Total"] : []).map(function (h) { return { v: h || "", s: XS.head }; }));
      T.rows.forEach(function (r, i) {
        var rn = start + 1 + i, o = r.map(function (v, j) { if (T.kind === "seg" && j === 2) return { f: "IFERROR(" + ref(1, rn) + "/SUM(" + ref(1, start + 1) + ":" + ref(1, start + T.rows.length) + "),0)", v: typeof v === "number" ? v : 0, s: XS.pct }; return j === 0 ? { v: v == null ? "" : String(v), s: XS.bold } : cellOut(v, isPct[j]); });
        if (heat) o.push({ f: "SUM(" + ref(1, rn) + ":" + ref(nc - 1, rn) + ")", v: r.slice(1).reduce(function (a, b) { return a + (+b || 0); }, 0), s: XS.totI });
        rows.push(o);
      });
      var last = start + T.rows.length;
      if (T.rows.length > 1 && (heat || T.kind === "seg" || isNum.some(function (x, j) { return x && !isPct[j]; }))) { var tr = [{ v: "Total", s: XS.bold }]; for (var j = 1; j < nc + (heat ? 1 : 0); j++) { if (heat || (isNum[j] && !isPct[j] && T.kind !== "seg") || (T.kind === "seg" && j === 1)) tr.push({ f: "SUM(" + ref(j, start + 1) + ":" + ref(j, last) + ")", v: T.rows.reduce(function (a, r) { return a + (heat && j === nc ? r.slice(1).reduce(function (x, y) { return x + (+y || 0); }, 0) : +r[j] || 0); }, 0), s: XS.totI }); else tr.push({ v: "", s: XS.bold }); } rows.push(tr); }
      if (heat && T.rows.length && nc > 1) SH.cf.push({ ref: ref(1, start + 1) + ":" + ref(nc - 1, last), kind: "scale", c1: "EEF5FE", c2: "1757AC" });
      T.head.forEach(function (h, j) { SH.widths[j] = Math.max(SH.widths[j] || 8, Math.min(j ? 16 : 34, String(h).length + 3)); });
      T.rows.forEach(function (r) { SH.widths[0] = Math.max(SH.widths[0] || 8, Math.min(36, String(r[0] || "").length + 2)); });
      if (/bars|cols|seg/.test(T.kind) && T.rows.length && T.rows.length <= 60) {
        var cat = { ref: q + "$A$" + (start + 1) + ":$A$" + last, cache: T.rows.map(function (r) { return String(r[0]); }) };
        var ser = T.kind === "cols" ? T.head.slice(1).map(function (h, k) { return { name: h || "Value", ref: q + "$" + PFXL.col(k + 1) + "$" + (start + 1) + ":$" + PFXL.col(k + 1) + "$" + last, cache: T.rows.map(function (r) { return r[k + 1]; }), color: ["13A36B", "257DE0", "F18A59", "6A4CE2"][k % 4] }; }) : [{ name: T.head[1] || "Value", ref: q + "$B$" + (start + 1) + ":$B$" + last, cache: T.rows.map(function (r) { return r[1]; }), color: "257DE0" }];
        SH.charts.push({ type: T.kind === "seg" ? "doughnut" : T.kind === "bars" ? "bar" : (T.head.length === 2 && T.rows.length > 14 ? "line" : "col"), title: X0.title, cat: cat, series: ser, at: [Math.max(nc + 1, 6), start - 1, Math.max(nc + 1, 6) + 8, start - 1 + Math.max(15, Math.min(28, T.rows.length + 3))], colors: ["13A36B", "257DE0", "9AA3BD", "FBB315", "F18A59", "DC3C3D"] });
        var need = start - 1 + Math.max(15, Math.min(28, T.rows.length + 3)); while (rows.length < need) rows.push([]);
      }
      rows.push([]);
    });
    rows.push([]);
  }
  function boxExcel(id) {
    var X0 = XD[id], SH = { name: X0.title.replace(/[^\w ]+/g, "").trim().slice(0, 28) || "Table", rows: [[{ v: X0.title, s: XS.title }], []], widths: [], cf: [], charts: [], merges: ["A1:H1"], grid: false, tab: "257DE0" };
    busy("Making the Excel…", 0.3); addBox(SH, X0, filtTxt() + " · " + stamp());
    PFXL.write({ sheets: [SH], calc: true }).then(function (b) { busy(""); download(b, fname(X0.title) + "_" + stamp() + ".xlsx"); toast("✅ Excel ready"); }, fail);
  }
  function csvOf(tables) { var q = function (v) { if (v != null && typeof v === "object" && "pct" in v) v = (v.pct * 100).toFixed(2) + "%"; v = v == null ? "" : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }; return "\ufeff" + tables.map(function (T) { return [T.head].concat(T.rows).map(function (r) { return r.map(q).join(","); }).join("\n"); }).join("\n\n"); }
  function boxCsv(id) { var X0 = XD[id]; download(new Blob([csvOf(X0.tables)], { type: "text/csv" }), fname(X0.title) + "_" + stamp() + ".csv"); toast("✅ CSV ready"); }
  function boxShot(id, kind) {
    var el = document.getElementById(id), X0 = XD[id]; if (!el) return toast("Open the tab with this box first");
    busy("Drawing the " + (kind === "pdf" ? "PDF" : "picture") + "…", 0.3);
    libImg().then(function () { return window.htmlToImage.toPng(el, imgOpt(2)); }).then(function (u) {
      if (kind === "png") { busy(""); download(new Blob([u8(u)], { type: "image/png" }), fname(X0.title) + "_" + stamp() + ".png"); return toast("✅ Picture ready"); }
      return libPdf().then(function () { var w = el.offsetWidth, h = el.offsetHeight, d = new window.jspdf.jsPDF({ unit: "pt", format: "a4", orientation: w > h ? "landscape" : "portrait" }), PW = d.internal.pageSize.getWidth(), PH = d.internal.pageSize.getHeight(), k = Math.min((PW - 48) / w, (PH - 70) / h);
        d.setFontSize(9); d.setTextColor(90, 99, 133); d.text("vivo BI · " + TITLE + " · " + filtTxt() + " · " + stamp(), 24, 24); d.addImage(u, "PNG", (PW - w * k) / 2, 40, w * k, h * k); busy(""); download(d.output("blob"), fname(X0.title) + "_" + stamp() + ".pdf"); toast("✅ PDF ready"); });
    }).catch(fail);
  }

  // ---------- the whole dashboard ----------
  var XTABS = [["ov", "📊 Overview"], ["age", "⏳ Stock ageing"], ["act", "✅ Activation"], ["mdl", "📱 Models & series"], ["cus", "🏬 Customers & platforms"], ["hm", "🔥 Heatmaps"], ["cmp", "⚖️ Compare"], ["trd", "📈 Trends & cohorts"], ["oth", "🧩 Other columns"], ["chk", "🧾 Data checks"]];
  function xtabs() { return XTABS.filter(function (t) { return t[0] !== "oth" || ST.R.XA.length; }); }
  function MD() { return ST.mode === "gx" ? gExp() : { tabs: xtabs(), tabf: TABF, line: nI(ST.A.T.n) + " IMEIs · age as of " + oiDayLab(ST.R.asOf), title: TITLE, base: "Online_IMEI", rows: ST.R.N, unit: "IMEI" }; }
  function allMenu() {
    var M0 = MD(), big = M0.rows > 400000;
    pick("⬇ Export the dashboard", [
      ["📗", "Excel dashboard + every row (formulas)", "Live dashboard with filters, ageing bands you can change, heatmaps, charts, all the analysis and the complete " + M0.unit + "-wise raw data" + (big ? " · " + nI(M0.rows) + " rows take a few minutes" : ""), function () { dashExcel(true); }],
      ["📗", "Excel dashboard only (quick)", "The same, without the raw data sheets", function () { dashExcel(false); }],
      ["📕", "PDF", "Every section of every tab, page by page", function () { allShots("pdf"); }],
      ["🖼️", "Images (PNG)", "One picture per tab, in a .zip", function () { allShots("png"); }],
      ["📙", "PowerPoint", "One slide per section", function () { allShots("pptx"); }],
      ["🌐", "Web page (HTML)", "The whole dashboard in one file that opens offline", function () { allHtml(); }],
      ["📄", "CSV of every row", "All rows with days and band — opens anywhere, fastest for very big files", function () { if (ST.mode === "gx") gRawCsv(); else rawCsv(); }]]);
  }
  function renderAll() {
    var M0 = MD(), keep = { tab: ST.tab, page: ST.page }, host = document.createElement("div"); host.className = "xall"; host.setAttribute("style", "position:fixed;left:-30000px;top:0;width:1240px;z-index:-1;pointer-events:none");
    var head = '<div class="xhd"><h1>' + esc(M0.title) + "</h1><p>" + esc(filtTxt()) + " · " + esc(new Date().toLocaleString("en-IN")) + " · " + esc(M0.line) + "</p></div>";
    host.innerHTML = head + M0.tabs.map(function (t) { ST.tab = t[0]; ST.page = 0; XDQ.length = 0; return '<section class="xsec" data-k="' + t[0] + '"><h2>' + t[1] + "</h2>" + M0.tabf[t[0]]() + "</section>"; }).join("") + (ST.ai && ST.ai.text ? '<section class="xsec" data-k="ai"><h2>✨ AI analysis</h2><div class="bx"><div class="md">' + md(ST.ai.text) + "</div></div>" + (ST.chat.length ? '<div class="bx">' + ST.chat.map(function (m) { return '<div class="msg ' + m.role + '">' + (m.role === "user" ? esc(m.content) : md(m.content)) + "</div>"; }).join("") + "</div>" : "") + "</section>" : "");
    ST.tab = keep.tab; ST.page = keep.page; [].forEach.call(host.querySelectorAll(".noexp,.aifab"), function (e) { e.remove(); });
    document.body.appendChild(host);
    return { host: host, secs: [].map.call(host.querySelectorAll(".xsec"), function (s) { return { key: s.dataset.k, name: s.querySelector("h2").textContent, el: s }; }) };
  }
  function allShots(kind) {
    busy("Drawing every section…", 0.02); var RA = null;
    libImg().then(function () { return kind === "pdf" ? libPdf() : kind === "pptx" ? lgLib("/vendor/pptx/pptxgen.bundle.js", function () { return window.PptxGenJS; }) : lgLib("/vendor/jszip.min.js", function () { return window.JSZip; }); }).then(function () {
      RA = renderAll(); var H = window.htmlToImage, shots = [], items = [];
      if (kind === "png") RA.secs.forEach(function (s) { items.push({ el: s.el, sec: s.name, whole: 1 }); });
      else { items.push({ el: RA.host.querySelector(".xhd"), sec: "", head: 1 }); RA.secs.forEach(function (s) { var hero = s.el.querySelector(".hero2"); if (hero) items.push({ el: hero, sec: s.name }); [].forEach.call(s.el.querySelectorAll(".bx"), function (b) { if (b.offsetHeight > 20) items.push({ el: b, sec: s.name }); }); }); }
      return items.reduce(function (p, it, i) { return p.then(function () { busy("Drawing " + (i + 1) + " of " + items.length + "…", (i + 1) / (items.length + 1)); return (kind === "pdf" ? H.toJpeg(it.el, Object.assign(imgOpt(1.6), { quality: 0.9 })) : H.toPng(it.el, imgOpt(it.whole ? 1.25 : 1.6))).then(function (u) { shots.push({ u: u, w: it.el.offsetWidth, h: it.el.offsetHeight, sec: it.sec, head: it.head }); }); }); }, Promise.resolve()).then(function () { return shots; });
    }).then(function (shots) {
      var M0 = MD(), base = M0.base + "_analysis_" + stamp();
      if (kind === "png") { var Z = new window.JSZip(); shots.forEach(function (s, i) { Z.file((i + 1) + "_" + fname(s.sec) + ".png", u8(s.u)); }); return Z.generateAsync({ type: "blob" }).then(function (b) { download(b, base + "_images.zip"); }); }
      if (kind === "pdf") {
        var d = new window.jspdf.jsPDF({ unit: "pt", format: "a4", orientation: "landscape" }), PW = d.internal.pageSize.getWidth(), PH = d.internal.pageSize.getHeight(), y = 40, pg = 1, sec = null;
        var foot = function () { d.setFontSize(8); d.setTextColor(120, 128, 155); d.text("vivo BI · " + M0.title + " · " + stamp() + " · page " + pg, 24, PH - 14); };
        shots.forEach(function (s) {
          var k = Math.min((PW - 48) / s.w, (PH - 80) / s.h, 0.62), w = s.w * k, h = s.h * k, needT = s.sec && s.sec !== sec;
          if (y + h + (needT ? 22 : 0) > PH - 30 && y > 40) { foot(); d.addPage(); pg++; y = 40; }
          if (needT) { d.setFontSize(13); d.setTextColor(31, 35, 64); d.text(s.sec.replace(/^[^\w]+/, ""), 24, y + 4); y += 20; sec = s.sec; }
          d.addImage(s.u, "JPEG", 24, y, w, h); y += h + 12;
        });
        foot(); download(d.output("blob"), base + ".pdf"); return;
      }
      var P = new window.PptxGenJS(); P.layout = "LAYOUT_WIDE";
      var t0 = P.addSlide(); t0.background = { color: "FFFFFF" }; t0.addText(M0.title, { x: 0.6, y: 2.3, w: 12, h: 1, fontSize: 36, bold: true, color: "1F2340" }); t0.addText(filtTxt() + " · " + M0.line + " · " + stamp(), { x: 0.6, y: 3.3, w: 12, h: 0.6, fontSize: 18, color: "257DE0" });
      shots.filter(function (s) { return !s.head; }).forEach(function (s) { var sl = P.addSlide(); sl.background = { color: "FFFFFF" }; sl.addText(s.sec, { x: 0.4, y: 0.15, w: 12.5, h: 0.45, fontSize: 14, bold: true, color: "1F2340" }); var k = Math.min(12.5 / (s.w / 96), 6.6 / (s.h / 96)), w = s.w / 96 * k, h = s.h / 96 * k; sl.addImage({ data: s.u, x: (13.33 - w) / 2, y: 0.7 + (6.7 - h) / 2, w: w, h: h }); });
      return P.write({ outputType: "blob" }).then(function (b) { download(b, base + ".pptx"); });
    }).then(function () { if (RA) RA.host.remove(); busy(""); toast("✅ Dashboard exported"); }, function (e) { if (RA) RA.host.remove(); fail(e); });
  }
  function allHtml() {
    busy("Making the web page…", 0.3);
    setTimeout(function () {
      var RA = renderAll(), css = [].map.call(document.querySelectorAll("style"), function (s) { return s.textContent; }).join("\n"), theme = document.documentElement.getAttribute("data-theme") || "";
      var html = '<!DOCTYPE html><html lang="en"' + (theme ? ' data-theme="' + esc(theme) + '"' : "") + '><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + TITLE + " · " + stamp() + "</title><style>" + css + "\n.xsec{margin:18px auto;max-width:1240px}.xsec h2{margin:18px 4px 10px}.xhd{max-width:1240px;margin:0 auto;padding:10px 4px}</style></head><body><main style=\"padding:12px\">" + RA.host.innerHTML + "</main></body></html>";
      RA.host.remove(); busy(""); download(new Blob([html], { type: "text/html" }), MD().base + "_analysis_" + stamp() + ".html"); toast("✅ Web page ready");
    }, 30);
  }
  function rawCsv() {
    var R = ST.R, q = function (v) { v = v == null ? "" : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }, X = R.X.filter(function (x) { return x.c; }), parts = ["\ufeff" + LHEAD.concat(X.map(function (x) { return x.name; })).concat(["Counted", "File", "Row"]).map(q).join(",") + "\n"], buf = [];
    busy("Making the CSV…", 0.1);
    setTimeout(function () {
      for (var i = 0; i < R.N; i++) { var c = rowCells(R, i); X.forEach(function (x) { c.push(x.dict[x.c[i]] || ""); }); c.push(R.USE[i] ? "Yes" : "No (repeated)", R.files[R.FI[i]].name, R.RN[i]); buf.push(c.map(q).join(",")); if (buf.length >= 20000) { parts.push(buf.join("\n") + "\n"); buf = []; } }
      if (buf.length) parts.push(buf.join("\n") + "\n"); busy(""); download(new Blob(parts, { type: "text/csv" }), "Online_IMEIs_all_" + stamp() + ".csv"); toast("✅ CSV ready · " + nI(R.N) + " rows");
    }, 30);
  }

  // ---------- 📗 the formula-driven Excel dashboard ----------
  // "Cube" holds the IMEIs grouped (series, model, customer, platform, status, shipping date / month, days to activate) with a count; its Days, Band and Old columns are
  // formulas that read the as-of date, the band limits and the old-stock days on "Settings". Every number on Dashboard, Matrices, Tables and Trends is a SUMIFS over
  // the Cube that follows the yellow filter cells on Dashboard — so changing a filter, the as-of date or a band limit recalculates the whole workbook.
  function dashExcel(withRaw) {
    busy("Grouping the IMEIs…", 0.02);
    setTimeout(function () {
      var RA = null;
      try { RA = renderAll(); var tabsX = RA.secs.map(function (s) { return { name: s.name, boxes: [].map.call(s.el.querySelectorAll(".bx[id]"), function (b) { return XD[b.id]; }).filter(function (x) { return x && x.tables && x.tables.length; }) }; }); RA.host.remove(); RA = null;
        var book = ST.mode === "gx" ? gBook(withRaw, tabsX) : dashBook(withRaw, tabsX); }
      catch (e) { if (RA) RA.host.remove(); return fail(e); }
      PFXL.write(book, function (p) { busy("Writing the Excel… " + Math.round(p * 100) + "%", 0.1 + p * 0.9); }).then(function (b) { busy(""); download(b, MD().base + "_dashboard_" + stamp() + ".xlsx"); toast("✅ Excel dashboard ready"); results(); }, function (e) { results(); fail(e); });
    }, 40);
  }
  function dashBook(withRaw, tabsX) {
    var R = ST.R, BD = R.BD, NB = BD.NB, A0 = OIE.agg(R, {}), D = R.dict, N = R.N, col = PFXL.col, F = function (f, v, s) { return { f: f, v: v, s: s }; }, T_ = function (v, s) { return { v: v, s: s || XS.text }; };
    var STN = ["", "Activated", "In stock", "Other status"], UNKN = "No date / date issue";
    // ---- 1. the Cube ----
    var cube = new Map(), cr = [], key, MK = function (d) { return d > 0 ? oiMonKey(d) : 0; }, mkC = new Map(), mkf = function (d) { if (d <= 0) return 0; var v = mkC.get(d); if (v === undefined) { v = oiMonKey(d); mkC.set(d, v); } return v; };
    var nm = function (L, c) { var s = L[c]; return s ? String(s) : "(blank)"; };
    for (var i = 0; i < N; i++) {
      if (!R.USE[i]) continue; var c = R.STC[i], sh = R.SHIP[i], g = c === 1 && R.ACT[i] > 0 && sh > 0 ? R.ACT[i] - sh : null;
      key = R.SER[i] + "|" + R.MOD[i] + "|" + R.CUS[i] + "|" + R.PLT[i] + "|" + c + "|" + (c === 2 ? sh : mkf(sh)) + "|" + (c === 1 ? (g == null ? "n" : g) + "|" + (R.ACT[i] > 0 ? mkf(R.ACT[i]) : 0) : "");
      var e = cube.get(key); if (!e) { e = { a: nm(D.ser, R.SER[i]), b: nm(D.mod, R.MOD[i]), cu: nm(D.cus, R.CUS[i]), p: nm(D.plt, R.PLT[i]), c: c, sh: c === 2 && sh > 0 ? sh : 0, g: g, sm: mkf(sh), am: c === 1 && R.ACT[i] > 0 ? mkf(R.ACT[i]) : 0, n: 0 }; cube.set(key, e); cr.push(e); } e.n++;
    }
    cube = null; var CN = cr.length; if (CN > 1040000) throw new Error("This file has too many different combinations for one Excel sheet (" + nI(CN) + "). Filter it (for example one series) and export again.");
    var asOf = R.asOf, lim = BD.lim, old = R.old;
    var bandOf = function (d) { if (d == null || d < 0) return UNKN; for (var k = 0; k < lim.length; k++) if (d <= lim[k]) return BD.name[k]; return BD.name[NB - 1]; };
    cr.forEach(function (e) { e.d = e.c === 2 ? (e.sh ? asOf - e.sh : null) : e.c === 1 ? e.g : null; e.bd = bandOf(e.d); e.old = e.c === 2 && e.d != null && e.d > old ? e.n : 0; e.dn = e.d == null || e.d < 0 ? 0 : e.d * e.n; e.on = e.d == null || e.d < 0 ? 0 : e.n; });
    var L1 = CN + 1, CR = function (cl) { return "Cube!$" + cl + "$2:$" + cl + "$" + L1; };
    var CUBE = { name: "Cube", n: CN + 1, widths: [16, 22, 24, 16, 12, 12, 12, 9, 9, 18, 11, 11, 9, 11, 9], freeze: [1, 0], filter: "A1:O" + L1, tab: "9AA3BD", row: function (r) {
      if (r === 0) return ["Series", "Model", "Customer", "Platform", "Status", "Shipping date", "Days to activate", "IMEIs", "Days", "Band", "Ship month", "Activation month", "Old stock", "Days × IMEIs", "IMEIs with days"].map(function (h) { return { v: h, s: XS.head }; });
      var e = cr[r - 1], n = r + 1;
      return [e.a, e.b, e.cu, e.p, STN[e.c], e.sh ? { v: e.sh + 25569, s: XS.date } : null, e.g == null ? null : e.g, e.n,
        F('IF(E' + n + '="In stock",IF(F' + n + '="","",Settings!$C$4-F' + n + '),IF(G' + n + '="","",G' + n + '))', e.d == null ? "" : e.d),
        F('IF(I' + n + '="","' + UNKN + '",IF(I' + n + '<0,"' + UNKN + '",LOOKUP(I' + n + ',Settings!$B$9:$B$' + (8 + NB) + ',Settings!$D$9:$D$' + (8 + NB) + ')))', e.bd),
        e.sm || 0, e.am || 0,
        F('IF(E' + n + '="In stock",IF(I' + n + '="",0,IF(I' + n + '>Settings!$C$5,H' + n + ',0)),0)', e.old),
        F('IF(I' + n + '="",0,IF(I' + n + '<0,0,I' + n + '*H' + n + '))', e.dn), F('IF(I' + n + '="",0,IF(I' + n + '<0,0,H' + n + '))', e.on)];
    } };
    // ---- 2. Settings ----
    var SET = { name: "Settings", widths: [14, 14, 18, 26, 70], grid: false, tab: "FBB315", rows: [[T_("⚙️ Settings — change the yellow cells; the whole workbook recalculates", XS.title)], [T_("Dates are counted in days. In stock: age = as-of date − factory shipping date. Activated: days to activate = activation date − factory shipping date.", XS.sub)], [],
      [null, T_("As-of date", XS.bold), { v: asOf + 25569, s: XS.dateIn }, T_("the date stock age is counted up to", XS.sub)], [null, T_("Old stock above (days)", XS.bold), { v: old, s: XS.input }, T_("“Old stock” = in stock for more than this many days", XS.sub)], [], [T_("Ageing bands: change the “Up to” numbers (keep them rising). To add or remove a band, change the bands in the app and export again.", XS.sub)],
      ["Band", "From (days)", "Up to (days)", "Band name"].map(function (h) { return T_(h, XS.head); })] };
    BD.B.forEach(function (b, k) { var n = 9 + k; SET.rows.push([{ v: k + 1, s: XS.int }, k ? F("C" + (n - 1) + "+1", b.lo, XS.int) : { v: 0, s: XS.int }, k < NB - 1 ? { v: b.hi, s: XS.input } : T_("and more", XS.sub), F('IF(C' + n + '="and more",B' + n + '&"+ days",B' + n + '&"–"&C' + n + '&" days")', b.name, XS.bold)]); });
    SET.rows.push([{ v: NB + 1, s: XS.int }, null, null, T_(UNKN, XS.bold), T_("no shipping date, activated with no activation date, activated before shipping, or shipped after the as-of date", XS.sub)]);
    var BNREF = function (k) { return k < NB ? "Settings!$D$" + (9 + k) : '"' + UNKN + '"'; };
    // ---- 3. Lists (drop-downs) ----
    var lists = [["Series", A0.dims.ser || []], ["Model", A0.dims.mod || []], ["Customer", A0.dims.cus || []], ["Platform", A0.dims.plt || []]].map(function (x) { return [x[0], ["All"].concat(x[1].map(function (y) { return y.name; }).sort())]; });
    var LMAX = Math.max.apply(null, lists.map(function (x) { return x[1].length; })), LST = { name: "Lists", n: LMAX + 1, widths: [24, 26, 28, 20], tab: "9AA3BD", row: function (r) { return lists.map(function (x) { return r === 0 ? T_(x[0], XS.head) : x[1][r - 1] != null ? T_(x[1][r - 1]) : null; }); } };
    // ---- 4. Dashboard ----
    var DB = { name: "Dashboard", rows: [], widths: [2, 26, 16, 14, 14, 14, 14, 16, 16, 4], grid: false, tab: "257DE0", charts: [], cf: [], dv: [], merges: ["B2:I2", "B3:I3"] };
    var fk = ["A", "B", "C", "D"], fcell = function (k) { return "Dashboard!$F$" + (5 + k); };
    var FILT = function (skip) { return fk.map(function (cl, k) { return k === skip ? "" : "," + CR(cl) + "," + fcell(k); }).join(""); };
    var SUM = function (cl, more, skip) { return "SUMIFS(" + CR(cl) + FILT(skip) + (more || "") + ")"; };
    var E = function (v) { return "," + CR("E") + ',"' + v + '"'; };
    var put = function (r, c, v) { while (DB.rows.length <= r) DB.rows.push([]); DB.rows[r][c] = v; };
    put(1, 1, T_("📱 " + TITLE, XS.title)); put(2, 1, T_("Age as of " + oiDayLab(asOf) + " (Settings) · " + nI(A0.T.n) + " IMEIs · pick filters in the yellow cells · " + stamp(), XS.sub));
    ["Series", "Model", "Customer", "Platform"].forEach(function (l, k) { put(4 + k, 1, T_(l, XS.bold)); put(4 + k, 2, { v: "All", s: XS.input }); put(4 + k, 3, T_("← pick, or All", XS.sub)); put(4 + k, 5, F('IF(C' + (5 + k) + '="All","*",C' + (5 + k) + ')', "*", XS.sub)); DB.dv.push({ ref: "C" + (5 + k), list: "Lists!$" + col(k) + "$2:$" + col(k) + "$" + (lists[k][1].length + 1) }); });
    var T0 = A0.T, kp = [["IMEIs", F(SUM("H"), T0.n, XS.kI)], ["Activated", F(SUM("H", E("Activated")), T0.a, XS.kI)], ["In stock", F(SUM("H", E("In stock")), T0.s, XS.kI)], ["Other status", F(SUM("H", E("Other status")), T0.o, XS.kI)],
      ["Sell-through %", F("IFERROR(D11/C11,0)", T0.n ? T0.a / T0.n : 0, XS.kP)], ["Avg stock age (days)", F("IFERROR(" + SUM("N", E("In stock")) + "/" + SUM("O", E("In stock")) + ",0)", T0.nAge ? T0.sAge / T0.nAge : 0, XS.kI)], ["Old stock", F(SUM("M"), T0.old, XS.kI)], ["Avg days to activate", F("IFERROR(" + SUM("N", E("Activated")) + "/" + SUM("O", E("Activated")) + ",0)", T0.nAd ? T0.sAd / T0.nAd : 0, XS.kI)]];
    kp.forEach(function (x, k) { put(9, 2 + k, T_(x[0], XS.kLab)); put(10, 2 + k, x[1]); });
    kp[4][1].f = "IFERROR(D11/C11,0)"; // C11 = IMEIs, D11 = activated
    var r0 = 13, tbl = function (title, head, rows, chart) {   // a table on Dashboard from row r0; returns its first data row (1-based)
      put(r0, 1, T_(title, XS.sec)); head.forEach(function (h, j) { put(r0 + 1, 1 + j, T_(h, XS.head)); }); var first = r0 + 3;
      rows.forEach(function (r, i) { r.forEach(function (v, j) { put(r0 + 2 + i, 1 + j, v); }); });
      if (chart) { chart.at = [10, r0, 18, r0 + Math.max(15, rows.length + 4)]; DB.charts.push(chart); }
      r0 = r0 + 3 + Math.max(rows.length, chart ? 13 : 0) + 1; return first;
    };
    var cat = function (first, n, c) { return { ref: "Dashboard!$" + (c || "B") + "$" + first + ":$" + (c || "B") + "$" + (first + n - 1) }; };
    // status
    var stv = [T0.a, T0.s, T0.o], f1 = r0 + 3;
    var f = tbl("🧭 Status", ["Status", "IMEIs", "Share"], ["Activated", "In stock", "Other status"].map(function (s, k) { return [T_(s, XS.bold), F(SUM("H", E(s)), stv[k], XS.int), F("IFERROR(C" + (f1 + k) + "/SUM(C$" + f1 + ":C$" + (f1 + 2) + "),0)", T0.n ? stv[k] / T0.n : 0, XS.pct)]; }),
      { type: "doughnut", title: "Status of every IMEI", cat: { ref: "Dashboard!$B$" + f1 + ":$B$" + (f1 + 2), cache: ["Activated", "In stock", "Other status"] }, series: [{ name: "IMEIs", ref: "Dashboard!$C$" + f1 + ":$C$" + (f1 + 2), cache: stv }], colors: ["13A36B", "257DE0", "9AA3BD"] });
    // bands (stock, then activated)
    [["In stock", "⏳ Stock ageing (in stock, by days since factory shipping)", A0.bs, "Stock ageing"], ["Activated", "⚡ Days to activate (activated IMEIs)", A0.ba, "Days to activate"]].forEach(function (z) {
      var fr = r0 + 3, tot = Array.prototype.reduce.call(z[2], function (a, b) { return a + b; }, 0);
      tbl(z[1], ["Band", "IMEIs", "Share"], BD.name.map(function (b, k) { return [k < NB ? F(BNREF(k), b, XS.bold) : T_(b, XS.bold), F(SUM("H", E(z[0]) + "," + CR("J") + "," + (k < NB ? "B" + (fr + k) : '"' + UNKN + '"')), z[2][k], XS.int), F("IFERROR(C" + (fr + k) + "/SUM(C$" + fr + ":C$" + (fr + NB) + "),0)", tot ? z[2][k] / tot : 0, XS.pct)]; }),
        { type: "col", title: z[3], cat: { ref: "Dashboard!$B$" + fr + ":$B$" + (fr + NB), cache: BD.name }, series: [{ name: "IMEIs", ref: "Dashboard!$C$" + fr + ":$C$" + (fr + NB), cache: Array.from(z[2]), color: z[0] === "In stock" ? "257DE0" : "13A36B" }] });
    });
    // series
    var SL = (A0.dims.ser || []).slice(0, 60), fs = r0 + 3;
    tbl("📱 By series", ["Series", "IMEIs", "Activated", "In stock", "Sell-through %", "Avg stock age", "Old stock", "Avg days to activate"], SL.map(function (x, k) { var n = fs + k, crit = "," + CR("A") + ",B" + n; return [T_(x.name, XS.bold), F(SUM("H", crit, 0), x.n, XS.int), F(SUM("H", crit + E("Activated"), 0), x.a, XS.int), F(SUM("H", crit + E("In stock"), 0), x.s, XS.int), F("IFERROR(D" + n + "/C" + n + ",0)", x.n ? x.a / x.n : 0, XS.pct), F("IFERROR(" + SUM("N", crit + E("In stock"), 0) + "/" + SUM("O", crit + E("In stock"), 0) + ",0)", x.nAge ? x.sAge / x.nAge : 0, XS.dec), F(SUM("M", crit, 0), x.old, XS.int), F("IFERROR(" + SUM("N", crit + E("Activated"), 0) + "/" + SUM("O", crit + E("Activated"), 0) + ",0)", x.nAd ? x.sAd / x.nAd : 0, XS.dec)]; }),
      SL.length ? { type: "col", title: "Activated vs in stock by series", cat: { ref: "Dashboard!$B$" + fs + ":$B$" + (fs + SL.length - 1), cache: SL.map(function (x) { return x.name; }) }, series: [{ name: "Activated", ref: "Dashboard!$D$" + fs + ":$D$" + (fs + SL.length - 1), cache: SL.map(function (x) { return x.a; }), color: "13A36B" }, { name: "In stock", ref: "Dashboard!$E$" + fs + ":$E$" + (fs + SL.length - 1), cache: SL.map(function (x) { return x.s; }), color: "257DE0" }] } : null);
    // shipping months
    var ML = A0.ship.filter(function (x) { return x.k; }).slice(-36), fm = r0 + 3;
    tbl("📅 By factory shipping month", ["Month (yyyymm)", "Shipped", "Activated", "In stock", "Sell-through %"], ML.map(function (x, k) { var n = fm + k, crit = "," + CR("K") + ",B" + n; return [{ v: x.k, s: XS.bold }, F(SUM("H", crit), x.n, XS.int), F(SUM("H", crit + E("Activated")), x.a, XS.int), F(SUM("H", crit + E("In stock")), x.s, XS.int), F("IFERROR(D" + n + "/C" + n + ",0)", x.n ? x.a / x.n : 0, XS.pct)]; }),
      ML.length ? { type: "col", title: "Shipped by month: activated and in stock", stacked: true, cat: { ref: "Dashboard!$B$" + fm + ":$B$" + (fm + ML.length - 1), cache: ML.map(function (x) { return String(x.k); }) }, series: [{ name: "Activated", ref: "Dashboard!$D$" + fm + ":$D$" + (fm + ML.length - 1), cache: ML.map(function (x) { return x.a; }), color: "13A36B" }, { name: "In stock", ref: "Dashboard!$E$" + fm + ":$E$" + (fm + ML.length - 1), cache: ML.map(function (x) { return x.s; }), color: "257DE0" }] } : null);
    put(r0 + 1, 1, T_("How it works: every number here is a SUMIFS over the Cube sheet (" + nI(CN) + " grouped rows of " + nI(A0.T.n) + " IMEIs) and follows the yellow filters. Change the as-of date, old-stock days or band limits on Settings and everything recalculates. Matrices, Tables and Trends follow the same filters. The Analysis sheets are the app's tabs as values (filter in the app: " + filtTxt() + ").", XS.sub));
    // ---- 5. Matrices ----
    var MX = { name: "Matrices", rows: [[T_("🔥 Matrices — follow the Dashboard filters", XS.title)], [T_("Cells are SUMIFS over the Cube; colour scale from light to dark", XS.sub)], []], widths: [30], grid: false, tab: "DC3C3D", cf: [] };
    var mx = function (title, RLs, CLs, cellF, cellV, rowDimSkip, pctMode) {
      var start = MX.rows.length + 1; MX.rows.push([T_(title, XS.sec)]); MX.rows.push([T_(title.replace(/^\S+\s/, "").split(" × ")[0], XS.head)].concat(CLs.map(function (c) { return c.f ? F(c.f, c.h, XS.head) : T_(c.h, XS.head); })).concat(pctMode ? [] : [T_("Total", XS.head)]));
      var hr = start + 1; RLs.forEach(function (r, i) { var n = hr + 1 + i; MX.rows.push([T_(r.name, XS.bold)].concat(CLs.map(function (c, j) { return F(cellF(n, col(1 + j), hr, j, r, c), cellV(r, c, i, j), pctMode ? XS.pct : XS.int); })).concat(pctMode ? [] : [F("SUM(B" + n + ":" + col(CLs.length) + n + ")", CLs.reduce(function (a, c, j) { return a + (+cellV(r, c, i, j) || 0); }, 0), XS.totI)])); });
      if (!pctMode && RLs.length > 1) MX.rows.push([T_("Total", XS.bold)].concat(CLs.map(function (c, j) { return F("SUM(" + col(1 + j) + (hr + 1) + ":" + col(1 + j) + (hr + RLs.length) + ")", RLs.reduce(function (a, r, i) { return a + (+cellV(r, c, i, j) || 0); }, 0), XS.totI); })).concat([F("SUM(" + col(CLs.length + 1) + (hr + 1) + ":" + col(CLs.length + 1) + (hr + RLs.length) + ")", RLs.reduce(function (a, r, i) { return a + CLs.reduce(function (b, c, j) { return b + (+cellV(r, c, i, j) || 0); }, 0); }, 0), XS.totI)]));
      if (RLs.length && CLs.length) MX.cf.push({ ref: "B" + (hr + 1) + ":" + col(CLs.length) + (hr + RLs.length), kind: "scale", c1: pctMode ? "FDECEC" : "EEF5FE", c2: pctMode ? "13693F" : "1757AC" });
      MX.rows.push([]); MX.widths = MX.widths.concat([]); for (var j = 1; j <= CLs.length + 1; j++) MX.widths[j] = Math.max(MX.widths[j] || 11, 11);
    };
    var bandCols = BD.name.map(function (b, k) { return { h: b, k: k, f: k < NB ? "Settings!$D$" + (9 + k) : null }; }), bandCritH = function (hr, j) { return j < NB ? col(1 + j) + "$" + hr : '"' + UNKN + '"'; };
    var dimMx = function (title, dk, cl, skip, L, key) { mx(title, L, bandCols, function (n, c, hr, j) { return "SUMIFS(" + CR("H") + FILT(skip) + "," + CR(cl) + ",$A" + n + E(key) + "," + CR("J") + "," + bandCritH(hr, j) + ")"; }, function (r, c) { return (key === "In stock" ? r.bs : r.ba)[c.k]; }); };
    var byS = function (L) { return L.filter(function (x) { return x.s; }).sort(function (a, b) { return b.s - a.s; }); };
    dimMx("⏳ Series × stock ageing band", "ser", "A", 0, byS(A0.dims.ser || []).slice(0, 60), "In stock");
    dimMx("⏳ Model × stock ageing band (top 60 by stock)", "mod", "B", 1, byS(A0.dims.mod || []).slice(0, 60), "In stock");
    dimMx("⏳ Customer × stock ageing band", "cus", "C", 2, byS(A0.dims.cus || []).slice(0, 60), "In stock");
    dimMx("⏳ Platform × stock ageing band", "plt", "D", 3, byS(A0.dims.plt || []).slice(0, 60), "In stock");
    dimMx("⚡ Series × days-to-activate band", "ser", "A", 0, (A0.dims.ser || []).filter(function (x) { return x.a; }).slice(0, 60), "Activated");
    var pairMx = function (title, da, db, ca, cb, sa, sb, na, nb, field, pct) {
      var P = OIE.pair(R, A0, da, db, na, nb), RL = P.rows, CL = P.cols.map(function (x) { return { h: x.name, k: x.k }; }), m = CL.length;
      mx(title, RL, CL, function (n, c, hr, j) { var base = "," + CR(ca) + ",$A" + n + "," + CR(cb) + "," + c + "$" + hr; var fl = fk.map(function (cl, k) { return k === sa || k === sb ? "" : "," + CR(cl) + "," + fcell(k); }).join(""); return pct ? "IFERROR(SUMIFS(" + CR("H") + fl + base + E("Activated") + ")/SUMIFS(" + CR("H") + fl + base + "),\"\")" : "SUMIFS(" + CR(field === "s" ? "H" : field === "old" ? "M" : "H") + fl + base + (field === "s" ? E("In stock") : "") + ")"; },
        function (r, c, i, j) { var q = i * m + j; return pct ? (P.V.n[q] ? P.V.a[q] / P.V.n[q] : "") : P.V[field][q]; }, null, pct);
    };
    pairMx("🔥 Series × customer (IMEIs)", "ser", "cus", "A", "C", 0, 2, 40, 15, "n");
    pairMx("✅ Series × customer sell-through %", "ser", "cus", "A", "C", 0, 2, 40, 15, "n", true);
    pairMx("🔥 Customer × platform (IMEIs)", "cus", "plt", "C", "D", 2, 3, 40, 12, "n");
    pairMx("📦 Model × customer (in stock, top 40 models)", "mod", "cus", "B", "C", 1, 2, 40, 15, "s");
    pairMx("🔴 Platform × series (old stock)", "plt", "ser", "D", "A", 3, 0, 30, 15, "old");
    // series × shipping month (shipped) — month keys in the header row
    (function () { var P = OIE.pair(R, A0, "ser", "sm", 40, 18), CL = P.cols.map(function (x) { return { h: x.k, k: x.k }; }), m = CL.length; if (!m) return; mx("📅 Series × factory shipping month (IMEIs shipped)", P.rows, CL, function (n, c, hr) { return "SUMIFS(" + CR("H") + FILT(0) + "," + CR("A") + ",$A" + n + "," + CR("K") + "," + c + "$" + hr + ")"; }, function (r, c, i, j) { return P.V.n[i * m + j]; }); })();
    // ---- 6. Tables: every series, model, customer, platform with formulas ----
    var TB = { name: "Tables", rows: [[T_("📋 Tables — follow the Dashboard filters", XS.title)], []], widths: [30, 11, 11, 11, 11, 12, 12, 11, 12, 12], grid: false, tab: "13A36B", freeze: [0, 1] };
    var dimTb = function (title, cl, skip, L) {
      var hd = ["IMEIs", "Activated", "In stock", "Other", "Sell-through %", "Avg stock age", "Old stock", "Old % of stock", "Avg days to activate"].concat(BD.name.map(function (b) { return "Stock " + b; }));
      TB.rows.push([T_(title, XS.sec)]); var hr = TB.rows.length + 1; TB.rows.push([T_(title.replace(/^\S+\s/, "").split(" (")[0], XS.head)].concat(hd.map(function (h, j) { var k = j - 9; return k >= 0 && k < NB ? F('"Stock "&Settings!$D$' + (9 + k), h, XS.head) : T_(h, XS.head); })));
      L.forEach(function (x, i) { var n = hr + 1 + i, crit = "," + CR(cl) + ",$A" + n;
        TB.rows.push([T_(x.name, XS.bold), F(SUM("H", crit, skip), x.n, XS.int), F(SUM("H", crit + E("Activated"), skip), x.a, XS.int), F(SUM("H", crit + E("In stock"), skip), x.s, XS.int), F(SUM("H", crit + E("Other status"), skip), x.o, XS.int), F("IFERROR(C" + n + "/B" + n + ",0)", x.n ? x.a / x.n : 0, XS.pct), F("IFERROR(" + SUM("N", crit + E("In stock"), skip) + "/" + SUM("O", crit + E("In stock"), skip) + ",0)", x.nAge ? x.sAge / x.nAge : 0, XS.dec), F(SUM("M", crit, skip), x.old, XS.int), F("IFERROR(H" + n + "/D" + n + ",0)", x.s ? x.old / x.s : 0, XS.pct), F("IFERROR(" + SUM("N", crit + E("Activated"), skip) + "/" + SUM("O", crit + E("Activated"), skip) + ",0)", x.nAd ? x.sAd / x.nAd : 0, XS.dec)].concat(BD.name.map(function (b, k) { return F(SUM("H", crit + E("In stock") + "," + CR("J") + "," + (k < NB ? BNREF(k) : '"' + UNKN + '"'), skip), x.bs[k], XS.int); }))); });
      if (L.length > 1) { var tr = [T_("Total", XS.bold)]; for (var j = 1; j <= hd.length; j++) { var C = col(j); tr.push(j === 5 ? F("IFERROR(C" + (hr + L.length + 1) + "/B" + (hr + L.length + 1) + ",0)", (function () { var n0 = 0, a0 = 0; L.forEach(function (x) { n0 += x.n; a0 += x.a; }); return n0 ? a0 / n0 : 0; })(), XS.totP) : j === 6 || j === 9 || j === 8 ? T_("", XS.bold) : F("SUM(" + C + (hr + 1) + ":" + C + (hr + L.length) + ")", L.reduce(function (a, x) { var v = [0, x.n, x.a, x.s, x.o, 0, 0, x.old][j]; return a + (j <= 7 ? v || 0 : x.bs[j - 10] || 0); }, 0), XS.totI)); } TB.rows.push(tr); }
      TB.rows.push([]); for (var w = 10; w <= hd.length; w++) TB.widths[w] = 12;
    };
    dimTb("📱 Series", "A", 0, (A0.dims.ser || []).slice(0, 500));
    dimTb("📱 Models (" + nI((A0.dims.mod || []).length) + ")", "B", 1, (A0.dims.mod || []).slice(0, 1500));
    dimTb("🏬 Customers", "C", 2, (A0.dims.cus || []).slice(0, 1000));
    dimTb("🧭 Platforms", "D", 3, (A0.dims.plt || []).slice(0, 1000));
    // ---- 7. Trends ----
    var TR = { name: "Trends", rows: [[T_("📈 Trends — follow the Dashboard filters", XS.title)], []], widths: [16, 12, 12, 12, 13, 14], grid: false, tab: "6A4CE2", charts: [] };
    var ML2 = A0.ship.filter(function (x) { return x.k; }), AL = A0.act;
    TR.rows.push([T_("📅 By factory shipping month", XS.sec)]); var h1 = TR.rows.length + 1; TR.rows.push(["Month (yyyymm)", "Shipped", "Activated", "In stock", "Sell-through %", "Avg days to activate"].map(function (h) { return T_(h, XS.head); }));
    ML2.forEach(function (x, i) { var n = h1 + 1 + i, crit = "," + CR("K") + ",$A" + n; TR.rows.push([{ v: x.k, s: XS.bold }, F(SUM("H", crit), x.n, XS.int), F(SUM("H", crit + E("Activated")), x.a, XS.int), F(SUM("H", crit + E("In stock")), x.s, XS.int), F("IFERROR(C" + n + "/B" + n + ",0)", x.n ? x.a / x.n : 0, XS.pct), F("IFERROR(" + SUM("N", crit + E("Activated")) + "/" + SUM("O", crit + E("Activated")) + ",0)", x.nAd ? x.sAd / x.nAd : 0, XS.dec)]); });
    if (ML2.length) TR.charts.push({ type: "line", title: "Sell-through % by shipping month", cat: { ref: "Trends!$A$" + (h1 + 1) + ":$A$" + (h1 + ML2.length), cache: ML2.map(function (x) { return String(x.k); }) }, series: [{ name: "Sell-through %", ref: "Trends!$E$" + (h1 + 1) + ":$E$" + (h1 + ML2.length), cache: ML2.map(function (x) { return x.n ? x.a / x.n : 0; }), color: "13A36B" }], at: [7, h1 - 2, 15, h1 + 14], fmt: "0%" });
    while (TR.rows.length < h1 + 16) TR.rows.push([]); TR.rows.push([]);
    TR.rows.push([T_("⚡ Activations by month", XS.sec)]); var h2 = TR.rows.length + 1; TR.rows.push(["Month (yyyymm)", "Activations"].map(function (h) { return T_(h, XS.head); }));
    AL.forEach(function (x, i) { var n = h2 + 1 + i; TR.rows.push([{ v: x.k, s: XS.bold }, F(SUM("H", "," + CR("L") + ",$A" + n), x.n, XS.int)]); });
    if (AL.length) TR.charts.push({ type: "col", title: "Activations by month", cat: { ref: "Trends!$A$" + (h2 + 1) + ":$A$" + (h2 + AL.length), cache: AL.map(function (x) { return String(x.k); }) }, series: [{ name: "Activations", ref: "Trends!$B$" + (h2 + 1) + ":$B$" + (h2 + AL.length), cache: AL.map(function (x) { return x.n; }), color: "13A36B" }], at: [7, h2 - 2, 15, h2 + 14] });
    // ---- 8. Analysis sheets: every tab of the app as values, with total formulas and charts ----
    var AN = tabsX.map(function (t, k) { var S = { name: ("A" + (k + 1) + " " + t.name.replace(/[^\w &]+/g, "").trim()).slice(0, 31), rows: [[T_(t.name.replace(/^\S+\s/, "") + " — the app's analysis", XS.title)], [T_("Filter in the app: " + filtTxt() + " · age as of " + oiDayLab(asOf) + " · values (not linked to the filters above)", XS.sub)], []], widths: [], cf: [], charts: [], grid: false, tab: "F18A59" }; t.boxes.forEach(function (X0) { addBox(S, X0, ""); }); return S; });
    // ---- 9. AI + checks ----
    var AI = null; if (ST.ai && ST.ai.text || ST.chat.length) { AI = { name: "AI analysis", widths: [140], grid: false, tab: "6A4CE2", rows: [[T_("✨ AI analysis", XS.title)], [T_(filtTxt() + " · " + stamp(), XS.sub)], []] }; var lines = function (t) { String(t).split(/\n/).forEach(function (l) { AI.rows.push([T_(l.replace(/\*\*/g, ""), /^\s*(\*\*|#)/.test(l) ? XS.bold : XS.wrap)]); }); }; if (ST.ai && ST.ai.text) lines(ST.ai.text); ST.chat.forEach(function (m) { AI.rows.push([]); AI.rows.push([T_((m.role === "user" ? "Q: " : "AI: ") + "", XS.bold)]); lines(m.content); }); }
    var C = R.chk, CK = { name: "Data checks", widths: [40, 12, 90], grid: false, tab: "C9561C", rows: [[T_("🧾 Data checks", XS.title)], [T_(nI(N) + " rows read · " + R.files.map(function (f) { return f.name; }).join(", "), XS.sub)], [], ["Check", "Rows", "What it means"].map(function (h) { return T_(h, XS.head); })] };
    [["Repeated IMEIs", C.dupImeis, nI(C.dupRows) + " extra rows; " + (R.dedupe ? "each IMEI counted once" : "every row counted")], ["IMEI not valid", C.invalid + C.sci, "not a number / shown as 8.6E+14"], ["IMEI not 15 digits", C.wrongLen, ""], ["IMEI check digit wrong", C.luhn, "fails the IMEI (Luhn) check"], ["Activated, no activation date", C.actNoDate, ""], ["In stock with an activation date", C.stockWithDate, ""], ["Activated before factory shipping", C.actBeforeShip, ""], ["No factory shipping date", C.noShip, ""], ["Shipped after the as-of date", C.future || 0, ""], ["Blank IMEI status", C.blankStatus, "decided by the activation date"], ["Other status", C.otherStatus, ""], ["Dates that couldn't be read", R.dateBad.ship + R.dateBad.act, ""], ["IMEI2 repeated", C.im2Dup, ""], ["No model", C.noModel, ""], ["No series", C.noSeries, ""]].forEach(function (x) { CK.rows.push([T_(x[0], XS.bold), { v: x[1], s: XS.int }, T_(x[2])]); });
    CK.rows.push([]); CK.rows.push(["Check", "IMEI", "File · row"].map(function (h) { return T_(h, XS.head); })); egRows(R).forEach(function (e) { CK.rows.push([T_(e[0]), T_(R.IM[e[1]] ? String(R.IM[e[1]]) : "(invalid)"), T_(R.files[R.FI[e[1]]].name + " · " + R.RN[e[1]])]); });
    // ---- 10. raw IMEI data (1,000,000 rows per sheet) ----
    var RAW = [];
    if (withRaw) {
      var X = R.X.filter(function (x) { return x.c; }), PER = 1000000, form = N <= 400000, nX = X.length, cIM = 0;
      var head = ["IMEI", "IMEI2", "IMEI status", "Status", "Product series", "Model", "Shipping customer name", "Platform/State", "Factory shipping date", "Activation date"].concat(X.map(function (x) { return x.name; })).concat(["Days", "Band", "Counted", "Check", "File", "Row"]);
      var cD = 10 + nX, cB = cD + 1, L = function (k) { return col(k); };
      for (var s0 = 0; s0 < N; s0 += PER) (function (s0) {
        var n = Math.min(PER, N - s0);
        RAW.push({ name: N > PER ? "Raw data " + (RAW.length + 1) : "Raw data", n: n + 1, freeze: [1, 1], filter: "A1:" + col(head.length - 1) + (n + 1), widths: [17, 17, 12, 10, 16, 20, 24, 14, 12, 12].concat(X.map(function () { return 14; })).concat([8, 18, 10, 26, 18, 8]), tab: "1757AC", row: function (r) {
          if (r === 0) return head.map(function (h) { return { v: h, s: XS.head }; });
          var i = s0 + r - 1, rn = r + 1, c = R.STC[i], d = R.DAYS[i], out = [R.IM[i] ? String(R.IM[i]) : "(invalid)", R.IM2 && R.IM2[i] ? String(R.IM2[i]) : null, D.sts[R.STS[i]] || null, STN[c], D.ser[R.SER[i]] || null, D.mod[R.MOD[i]] || null, D.cus[R.CUS[i]] || null, D.plt[R.PLT[i]] || null, R.SHIP[i] > 0 ? { v: R.SHIP[i] + 25569, s: XS.date } : null, R.ACT[i] > 0 ? { v: R.ACT[i] + 25569, s: XS.date } : null];
          for (var k = 0; k < nX; k++) { var v = X[k].dict[X[k].c[i]]; out.push(v ? (X[k].num ? +v : v) : null); }
          var dv = d === OI_NODATE ? "" : d, bv = R.BD.name[R.BND[i]];
          if (form) { out.push(F('IF(D' + rn + '="In stock",IF(I' + rn + '="","",Settings!$C$4-I' + rn + '),IF(AND(D' + rn + '="Activated",I' + rn + '<>"",J' + rn + '<>""),J' + rn + '-I' + rn + ',""))', dv)); out.push(F('IF(' + L(cD) + rn + '="","' + UNKN + '",IF(' + L(cD) + rn + '<0,"' + UNKN + '",LOOKUP(' + L(cD) + rn + ',Settings!$B$9:$B$' + (8 + NB) + ',Settings!$D$9:$D$' + (8 + NB) + ')))', bv)); }
          else { out.push(dv === "" ? null : dv); out.push(bv); }
          out.push(R.USE[i] ? "Yes" : "No (repeated)", issues(R, i) || null, R.files[R.FI[i]].name, R.RN[i]);
          return out;
        } });
      })(s0);
    }
    return { sheets: [DB, MX, TB, TR, SET].concat(AN).concat(AI ? [AI] : []).concat([CK, CUBE, LST]).concat(RAW), calc: true };
  }
