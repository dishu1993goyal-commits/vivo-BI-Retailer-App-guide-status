  // ================= 📤 exports: each box on its own (Excel with formulas + chart, PDF, PNG, CSV) and the whole dashboard (formula-driven Excel, PDF, images, PowerPoint, HTML, CSV) =================
  var XS = PFXL.S;
  function fname(s) { return String(s || "export").replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "_").slice(0, 60) || "export"; }
  function stamp() { return new Date(Date.now() + 19800000).toISOString().slice(0, 10); }
  function filtTxt() { var D = ST.R.dict, fl = ST.F; return [fl.partner >= 0 ? "Partner: " + D.partner[fl.partner] : "", fl.month ? "Month: " + pfMonLab(fl.month) : "", fl.state >= 0 ? "State: " + D.state[fl.state] : "", fl.flag ? "Pattern: " + PF_FLAGS[PF_BIT[fl.flag]][2] : ""].filter(Boolean).join(" · ") || "All partners, months and states"; }
  function libImg() { return lgLib("/vendor/html-to-image.js", function () { return window.htmlToImage; }); }
  function libPdf() { return lgLib("/vendor/jspdf/jspdf.umd.min.js", function () { return window.jspdf && window.jspdf.jsPDF; }); }
  function bgCol() { var c = getComputedStyle(document.body).backgroundColor; return !c || c === "rgba(0, 0, 0, 0)" || c === "transparent" ? "#ffffff" : c; }
  function imgOpt(px) { return { pixelRatio: px || 2, backgroundColor: bgCol(), cacheBust: true, filter: function (n) { return !(n.classList && (n.classList.contains("noexp") || n.classList.contains("tipx"))); } }; }
  function u8(dataUrl) { var b = atob(dataUrl.split(",")[1]), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  function pick(title, opts) {   // a small sheet of buttons
    var o = document.createElement("div"); o.className = "ov2"; o.innerHTML = '<div class="sh2"><div class="shh"><b>' + esc(title) + '</b><button class="ic2" data-x>✕</button></div><div class="shb"><div class="xpm">' + opts.map(function (x, i) { return '<button class="xpb" data-i="' + i + '"><i>' + x[0] + "</i><span><b>" + esc(x[1]) + "</b><small>" + esc(x[2] || "") + "</small></span></button>"; }).join("") + "</div></div></div>";
    o.onclick = function (e) { var b = e.target.closest && e.target.closest("[data-i]"); if (b) { o.remove(); opts[+b.dataset.i][3](); } else if (e.target === o || e.target.hasAttribute("data-x")) o.remove(); };
    document.body.appendChild(o);
  }
  function fail(e) { busy(""); toast("Export failed: " + (e && e.message || e)); }

  // ---------- one box ----------
  function boxMenu(id) {
    var X0 = XD[id]; if (!X0) return;
    pick("⤓ " + X0.title, [["📗", "Excel", "Its numbers with total formulas and a chart", function () { boxExcel(id); }], ["📕", "PDF", "This box as a page", function () { boxShot(id, "pdf"); }], ["🖼️", "Image (PNG)", "A picture of this box", function () { boxShot(id, "png"); }], ["📄", "CSV", "Plain numbers, opens anywhere", function () { boxCsv(id); }], ["✨", "Ask AI about this", "The AI reads this table", function () { ST.tab = "ai"; ST.aiBox = XD[id] || null; results(); }]]);
  }
  function cellOut(v, money, pct) { if (v != null && typeof v === "object" && "pct" in v) return { v: v.pct, s: XS.pct }; if (typeof v === "number") return { v: v, s: money ? XS.money : Math.round(v) === v ? XS.int : XS.dec }; return v === "" || v == null ? null : { v: String(v), s: XS.text }; }
  // a box's tables as sheet rows: title, each table with a total row (SUM formulas), heat tables with row and column totals and a colour scale; one chart per chart-like table
  function boxSheet(X0, name) {
    var rows = [[{ v: X0.title, s: XS.title }], [{ v: (X0.sub ? X0.sub + " · " : "") + filtTxt() + " · " + stamp(), s: XS.sub }], []], cf = [], charts = [], merges = ["A1:H1"], wmax = [];
    var ref = function (c, r) { return PFXL.col(c) + r; }, q = "'" + name.replace(/'/g, "''") + "'!";
    X0.tables.forEach(function (T) {
      var heat = T.kind === "heat", nc = T.head.length, start = rows.length + 1, mc = T.mcol || [];
      var isPct = T.head.map(function (_, j) { return T.rows.some(function (r) { return r[j] && typeof r[j] === "object" && "pct" in r[j]; }) || (T.pctCol === j); });
      var isNum = T.head.map(function (_, j) { return j > 0 && T.rows.length && T.rows.every(function (r) { var v = r[j]; return v === "" || v == null || typeof v === "number" || (typeof v === "object" && "pct" in v); }); });
      var money = function (j) { return T.money && !isPct[j] && !(T.kind === "seg" && j === 2) || mc[j]; };
      rows.push(T.head.concat(heat ? ["Total"] : []).map(function (h) { return { v: h || "", s: XS.head }; }));
      T.rows.forEach(function (r, i) {
        var rn = start + 1 + i, o = r.map(function (v, j) { if (T.kind === "seg" && j === 2) return { f: "IFERROR(" + ref(1, rn) + "/SUM(" + ref(1, start + 1) + ":" + ref(1, start + T.rows.length) + "),0)", v: typeof v === "number" ? v : 0, s: XS.pct }; return j === 0 ? { v: v == null ? "" : String(v), s: XS.bold } : cellOut(v, money(j), isPct[j]); });
        if (heat) o.push({ f: "SUM(" + ref(1, rn) + ":" + ref(nc - 1, rn) + ")", v: r.slice(1).reduce(function (a, b) { return a + (+b || 0); }, 0), s: T.money ? XS.totM : XS.totI });
        rows.push(o);
      });
      var last = start + T.rows.length;
      if (T.rows.length > 1) { var tr = [{ v: "Total", s: XS.bold }]; for (var j = 1; j < nc + (heat ? 1 : 0); j++) { if (heat || (isNum[j] && !isPct[j] && T.kind !== "seg") || (T.kind === "seg" && j === 1)) tr.push({ f: "SUM(" + ref(j, start + 1) + ":" + ref(j, last) + ")", v: T.rows.reduce(function (a, r) { return a + (+r[j] || 0); }, 0) + (heat && j === nc ? 0 : 0), s: money(j) || (heat && T.money) ? XS.totM : XS.totI }); else tr.push({ v: "", s: XS.bold }); } if (heat) tr[nc].v = T.rows.reduce(function (a, r) { return a + r.slice(1).reduce(function (x, y) { return x + (+y || 0); }, 0); }, 0); rows.push(tr); }
      if (heat && T.rows.length && nc > 1) cf.push({ ref: ref(1, start + 1) + ":" + ref(nc - 1, last), kind: "scale", c1: T.money ? "FFF4EC" : "EEF5FE", c2: T.money ? "C9561C" : "1757AC" });
      T.head.forEach(function (h, j) { wmax[j] = Math.max(wmax[j] || 8, Math.min(j ? 16 : 34, String(h).length + 3)); });
      T.rows.forEach(function (r) { wmax[0] = Math.max(wmax[0] || 8, Math.min(36, String(r[0] || "").length + 2)); });
      if (/bars|cols|seg/.test(T.kind) && T.rows.length) {
        var cat = { ref: q + "$A$" + (start + 1) + ":$A$" + last, cache: T.rows.map(function (r) { return String(r[0]); }) };
        var ser = T.kind === "cols" ? T.head.slice(1).map(function (h, k) { return { name: h || "Value", ref: q + "$" + PFXL.col(k + 1) + "$" + (start + 1) + ":$" + PFXL.col(k + 1) + "$" + last, cache: T.rows.map(function (r) { return r[k + 1]; }), color: ["257DE0", "F18A59", "FBB315", "6A4CE2"][k % 4] }; }) : [{ name: T.head[1] || "Value", ref: q + "$B$" + (start + 1) + ":$B$" + last, cache: T.rows.map(function (r) { return r[1]; }), color: "DC3C3D" }];
        if (T.kind === "cols" && T.head.length === 2) ser[0].color = "257DE0";
        charts.push({ type: T.kind === "seg" ? "doughnut" : T.kind === "bars" ? "bar" : "col", title: X0.title, cat: cat, series: ser, at: [nc + 2, start - 1, nc + 10, start - 1 + Math.max(16, T.rows.length + 3)], fmt: T.money ? "#,##0" : "#,##0" });
      }
      rows.push([]);
    });
    return { name: name, rows: rows, widths: wmax.map(function (w) { return w || 12; }), merges: merges, cf: cf, charts: charts, grid: false, tab: "257DE0" };
  }
  function boxExcel(id) {
    var X0 = XD[id]; busy("Making the Excel…", 0.3);
    PFXL.write({ sheets: [boxSheet(X0, X0.title.replace(/[^\w ]+/g, "").trim().slice(0, 28) || "Table")], calc: true }).then(function (b) { busy(""); download(b, fname(X0.title) + "_" + stamp() + ".xlsx"); toast("✅ Excel ready"); }, fail);
  }
  function csvOf(tables) { var q = function (v) { if (v != null && typeof v === "object" && "pct" in v) v = (v.pct * 100).toFixed(2) + "%"; v = v == null ? "" : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }; return "\ufeff" + tables.map(function (T) { return [T.head].concat(T.rows).map(function (r) { return r.map(q).join(","); }).join("\n"); }).join("\n\n"); }
  function boxCsv(id) { var X0 = XD[id]; download(new Blob([csvOf(X0.tables)], { type: "text/csv" }), fname(X0.title) + "_" + stamp() + ".csv"); toast("✅ CSV ready"); }
  function boxShot(id, kind) {
    var el = document.getElementById(id), X0 = XD[id]; if (!el) return toast("Open the tab with this box first");
    busy("Drawing the " + (kind === "pdf" ? "PDF" : "picture") + "…", 0.3);
    libImg().then(function () { return window.htmlToImage.toPng(el, imgOpt(2)); }).then(function (u) {
      if (kind === "png") { busy(""); download(new Blob([u8(u)], { type: "image/png" }), fname(X0.title) + "_" + stamp() + ".png"); return toast("✅ Picture ready"); }
      return libPdf().then(function () { var w = el.offsetWidth, h = el.offsetHeight, d = new window.jspdf.jsPDF({ unit: "pt", format: "a4", orientation: w > h ? "landscape" : "portrait" }), PW = d.internal.pageSize.getWidth(), PH = d.internal.pageSize.getHeight(), k = Math.min((PW - 48) / w, (PH - 70) / h);
        d.setFontSize(9); d.setTextColor(90, 99, 133); d.text("vivo BI · EMI payout fraud check · " + filtTxt() + " · " + stamp(), 24, 24); d.addImage(u, "PNG", (PW - w * k) / 2, 40, w * k, h * k); busy(""); download(d.output("blob"), fname(X0.title) + "_" + stamp() + ".pdf"); toast("✅ PDF ready"); });
    }).catch(fail);
  }

  // ---------- the whole dashboard ----------
  var XTABS = [["ov", "📊 Overview"], ["pat", "🚩 Fraud patterns"], ["mx", "🔥 Matrices & heatmaps"], ["deep", "🧮 Deep analysis"], ["prt", "🤝 Partners"], ["geo", "🗺️ States & dealers"], ["sus", "🕵️ Suspect IMEIs (first 100)"], ["chk", "🧾 Data checks"]];
  function allMenu() {
    pick("⬇ Export the dashboard", [
      ["📗", "Excel dashboard (formulas)", "Every section with live formulas, filters, charts, heatmaps and all the data behind them", function () { dashExcel(); }],
      ["📕", "PDF", "Every section of every tab, page by page", function () { allShots("pdf"); }],
      ["🖼️", "Images (PNG)", "One picture per tab, in a .zip", function () { allShots("png"); }],
      ["📙", "PowerPoint", "One slide per section", function () { allShots("pptx"); }],
      ["🌐", "Web page (HTML)", "The whole dashboard in one file that opens offline", function () { allHtml(); }],
      ["📄", "CSV of suspect lines", "Fraud and suspected lines, plain text", function () { allCsv(); }],
      ["📋", "Suspect lines only (very big lists)", "Every flagged line and its API history — fast, no formulas", function () { excel(); }]]);
  }
  // draws every tab once, out of sight, at desktop width; fn(sections) gets [{ key, name, el }]
  function renderAll() {
    var keep = { tab: ST.tab, page: ST.page }, host = document.createElement("div"); host.className = "xall"; host.setAttribute("style", "position:fixed;left:-30000px;top:0;width:1240px;z-index:-1;pointer-events:none");
    var head = '<div class="xhd"><h1>🚨 EMI payout fraud check</h1><p>' + esc(filtTxt()) + " · " + esc(new Date().toLocaleString("en-IN")) + " · " + nI(ST.R.N) + " payout lines · " + nI(ST.R.LOGN.rows) + " API log rows</p></div>";
    host.innerHTML = head + XTABS.map(function (t) { ST.tab = t[0]; ST.page = 0; XDQ.length = 0; return '<section class="xsec" data-k="' + t[0] + '"><h2>' + t[1] + "</h2>" + TABF[t[0]]() + "</section>"; }).join("") + (ST.ai && ST.ai.text ? '<section class="xsec" data-k="ai"><h2>✨ AI summary & action plan</h2><div class="bx"><div class="md">' + md(ST.ai.text) + "</div></div>" + (ST.chat.length ? '<div class="bx">' + ST.chat.map(function (m) { return '<div class="msg ' + m.role + '">' + (m.role === "user" ? esc(m.content) : md(m.content)) + "</div>"; }).join("") + "</div>" : "") + "</section>" : "");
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
      var base = "EMI_payout_fraud_dashboard_" + stamp();
      if (kind === "png") { var Z = new window.JSZip(); shots.forEach(function (s, i) { Z.file((i + 1) + "_" + fname(s.sec) + ".png", u8(s.u)); }); return Z.generateAsync({ type: "blob" }).then(function (b) { download(b, base + "_images.zip"); }); }
      if (kind === "pdf") {
        var d = new window.jspdf.jsPDF({ unit: "pt", format: "a4", orientation: "landscape" }), PW = d.internal.pageSize.getWidth(), PH = d.internal.pageSize.getHeight(), y = 40, pg = 1, sec = null;
        var foot = function () { d.setFontSize(8); d.setTextColor(120, 128, 155); d.text("vivo BI · EMI payout fraud check · " + stamp() + " · page " + pg, 24, PH - 14); };
        shots.forEach(function (s) {
          var k = Math.min((PW - 48) / s.w, (PH - 80) / s.h, 0.62), w = s.w * k, h = s.h * k, needT = s.sec && s.sec !== sec;
          if (y + h + (needT ? 22 : 0) > PH - 30 && y > 40) { foot(); d.addPage(); pg++; y = 40; }
          if (needT) { d.setFontSize(13); d.setTextColor(31, 35, 64); d.text(s.sec, 24, y + 4); y += 20; sec = s.sec; }
          d.addImage(s.u, "JPEG", 24, y, w, h); y += h + 12;
        });
        foot(); download(d.output("blob"), base + ".pdf"); return;
      }
      var P = new window.PptxGenJS(); P.layout = "LAYOUT_WIDE";
      var t0 = P.addSlide(); t0.background = { color: "FFFFFF" }; t0.addText("EMI payout fraud check", { x: 0.6, y: 2.3, w: 12, h: 1, fontSize: 38, bold: true, color: "1F2340" }); t0.addText(filtTxt() + " · " + stamp(), { x: 0.6, y: 3.3, w: 12, h: 0.6, fontSize: 18, color: "DC3C3D" });
      shots.filter(function (s) { return !s.head; }).forEach(function (s) { var sl = P.addSlide(); sl.background = { color: "FFFFFF" }; sl.addText(s.sec, { x: 0.4, y: 0.15, w: 12.5, h: 0.45, fontSize: 14, bold: true, color: "1F2340" }); var k = Math.min(12.5 / (s.w / 96), 6.6 / (s.h / 96)), w = s.w / 96 * k, h = s.h / 96 * k; sl.addImage({ data: s.u, x: (13.33 - w) / 2, y: 0.7 + (6.7 - h) / 2, w: w, h: h }); });
      return P.write({ outputType: "blob" }).then(function (b) { download(b, base + ".pptx"); });
    }).then(function () { if (RA) RA.host.remove(); busy(""); toast("✅ Dashboard exported"); }, function (e) { if (RA) RA.host.remove(); fail(e); });
  }
  function allHtml() {
    busy("Making the web page…", 0.3);
    setTimeout(function () {
      var RA = renderAll(), css = [].map.call(document.querySelectorAll("style"), function (s) { return s.textContent; }).join("\n"), theme = document.documentElement.getAttribute("data-theme") || "";
      var html = '<!DOCTYPE html><html lang="en"' + (theme ? ' data-theme="' + esc(theme) + '"' : "") + '><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>EMI payout fraud check · ' + stamp() + "</title><style>" + css + "\n.xsec{margin:18px auto;max-width:1240px}.xsec h2{margin:18px 4px 10px}.xhd{max-width:1240px;margin:0 auto;padding:10px 4px}</style></head><body><main style=\"padding:12px\">" + RA.host.innerHTML + "</main></body></html>";
      RA.host.remove(); busy(""); download(new Blob([html], { type: "text/html" }), "EMI_payout_fraud_dashboard_" + stamp() + ".html"); toast("✅ Web page ready");
    }, 30);
  }
  function allCsv() {
    var R = ST.R, D = R.dict, L = PFE.suspects(R, ST.F, 2), q = function (v) { v = v == null ? "" : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var out = ["Category,IMEI,Partner,Month,Dealer,State,Model,Total vivo,Risk score,Patterns,Final API status,Activation"];
    L.forEach(function (r) { out.push([PF_CAT[R.SEV[r]], R.IM[r] ? String(R.IM[r]) : "", D.partner[R.PAR[r]], pfMonLab(R.MON[r]), D.dealer[R.DLR[r]], D.state[R.STA[r]], D.model[R.MOD[r]], Math.round(R.TOT[r] * 100) / 100, R.RSK[r], PFE.flagsOf(R, r).map(function (f) { return f[2]; }).join("; "), R.G[r] ? PFE.finName[R.FIN[R.G[r]]].replace(/^\W+\s*/, "") : "", PF_ABK[R.ABK[r]]].map(q).join(",")); });
    download(new Blob(["\ufeff" + out.join("\n")], { type: "text/csv" }), "EMI_payout_suspect_lines_" + stamp() + ".csv"); toast("✅ CSV ready · " + nI(L.length) + " lines");
  }

  // ---------- 📗 the formula-driven Excel dashboard ----------
  // Data sheet: one row per payout line (fraud and suspected always; the rest grouped by partner, month, state, dealer, model, category, status and patterns when the file is very big),
  // so every number on the Dashboard and Matrices sheets is a SUMIFS over Data that follows the filter cells (Partner / Month / State).
  function dashExcel() {
    busy("Making the Excel dashboard…", 0.02);
    setTimeout(function () {
      try { var book = dashBook(); } catch (e) { return fail(e); }
      PFXL.write(book, function (p) { busy("Making the Excel dashboard…", 0.05 + p * 0.95); }).then(function (b) { busy(""); download(b, "EMI_payout_fraud_dashboard_" + stamp() + ".xlsx"); toast("✅ Excel dashboard ready · " + nI(book.nd) + " data rows"); }, fail);
    }, 30);
  }
  function dashBook() {
    var R = ST.R, D = R.dict, N = R.N, F0 = { partner: ST.F.partner, month: ST.F.month, state: ST.F.state, flag: "" }, A = PFE.agg(R, F0), A0 = PFE.agg(R, {});
    var pn = function (k) { return D.partner[k] || "(no partner)"; }, sn = function (k) { return D.state[k] || "(no state)"; }, dn = function (k) { return D.dealer[k] || "(no dealer)"; }, mdn = function (k) { return D.model[k] || "(no model)"; };
    var FLG = A0.flags.map(function (f, b) { return { b: b, k: f.k, name: f.name, sev: f.sev, rows: f.rows }; }).filter(function (f) { return f.rows; });
    // ---- Data rows
    // one row per line for small files; for big ones fraud / suspected lines stay one row each (up to 2.5 lakh) and the rest is grouped — first by everything, then without model, then without dealer — so Data stays under 4 lakh rows
    var NDC = 15, CAP = 250000, MAXR = 400000, IND = [], GL = [], drop = 0, r, cnt = function (m) { var n = 0; for (var i = 0; i < N; i++) if (R.SEV[i] >= m) n++; return n; };
    var sevMin = N <= 300000 ? -1 : cnt(2) <= CAP ? 2 : cnt(3) <= CAP ? 3 : 9;
    for (r = 0; r < N; r++) if (sevMin < 0 || R.SEV[r] >= sevMin) IND.push(r);
    for (drop = 0; drop < 3; drop++) {
      var GR = new Map(); GL = [];
      for (r = 0; r < N; r++) { if (sevMin < 0 || R.SEV[r] >= sevMin) continue; var g = R.G[r], key = R.PAR[r] + "|" + R.MON[r] + "|" + R.STA[r] + "|" + (drop < 2 ? R.DLR[r] : "") + "|" + (drop < 1 ? R.MOD[r] : "") + "|" + R.SEV[r] + "|" + (g ? R.FIN[g] : 9) + "|" + R.ABK[r] + "|" + R.FL[r], o = GR.get(key); if (!o) { GR.set(key, o = { r: r, n: 0, t: 0, x: 0 }); GL.push(o); } o.n++; o.t += R.TOT[r]; o.x += R.EXC[r]; }
      GR = null; if (IND.length + GL.length <= MAXR) break;
    }
    drop = Math.min(drop, 2); var nd = IND.length + GL.length, LR = nd + 1;
    var dHead = ["Kind", "Lines", "IMEI", "Partner", "Month", "State", "Dealer", "Model", "Category", "Total vivo (₹)", "Over-calculated (₹)", "Risk score", "Final API status", "Activation", "Days block → activation"].concat(FLG.map(function (f) { return f.name; }));
    var fin = function (r) { return R.G[r] ? PFE.finName[R.FIN[R.G[r]]].replace(/^\W+\s*/, "") : "No IMEI"; };
    var dRow = function (i) {
      if (i === 0) return dHead.map(function (h) { return { v: h, s: XS.head }; });
      var ind = i - 1 < IND.length, r = ind ? IND[i - 1] : GL[i - 1 - IND.length].r, o = ind ? null : GL[i - 1 - IND.length], f = R.FL[r];
      var row = [ind ? "Line" : "Group", ind ? 1 : o.n, ind && R.IM[r] ? String(R.IM[r]) : "", pn(R.PAR[r]), pfMonLab(R.MON[r]), sn(R.STA[r]), ind || drop < 2 ? dn(R.DLR[r]) : "(grouped)", ind || drop < 1 ? mdn(R.MOD[r]) : "(grouped)", PF_CAT[R.SEV[r]], Math.round((ind ? R.TOT[r] : o.t) * 100) / 100, Math.round((ind ? R.EXC[r] : o.x) * 100) / 100, R.RSK[r], fin(r), PF_ABK[R.ABK[r]], ind && R.ALAG[r] > -99999 ? R.ALAG[r] : ""];
      FLG.forEach(function (fl) { row.push(f & (1 << fl.b) ? 1 : ""); }); return row;
    };
    var DC = function (c) { return "Data!$" + PFXL.col(c) + "$2:$" + PFXL.col(c) + "$" + LR; }, cB = DC(1), cP = DC(3), cM = DC(4), cS = DC(5), cDl = DC(6), cMd = DC(7), cC = DC(8), cJ = DC(9), cK = DC(10), cL = DC(11), cF = DC(12), cN = DC(13), cFl = function (b) { return DC(NDC + FLG.findIndex(function (x) { return x.b === b; })); };
    var FILT = cP + ",$E$4," + cM + ",$E$5," + cS + ",$E$6";
    var sumF = function (col, more) { return "SUMIFS(" + col + "," + FILT + (more ? "," + more : "") + ")"; };
    var qs = function (s) { return '"' + String(s).replace(/"/g, '""') + '"'; };
    // ---- Lists (drop-downs)
    var LP = ["All"].concat(A0.partner.map(function (p) { return p.name; })), LM = ["All"].concat(A0.month.map(function (m) { return m.name; })), LS = ["All"].concat(A0.state.map(function (s) { return s.name; }));
    var lists = { name: "Lists", rows: [], widths: [30, 16, 24] }; for (var i = 0; i < Math.max(LP.length, LM.length, LS.length); i++) lists.rows.push([LP[i] || null, LM[i] || null, LS[i] || null]);
    // ---- Dashboard
    var Rw = [], cf = [], charts = [], merges = ["A1:R1", "A2:R2"], put = function (r, c, v) { while (Rw.length < r) Rw.push([]); var row = Rw[r - 1]; row[c] = v; };
    var rf = function (c, r) { return PFXL.col(c) + r; }, Q = "Dashboard!";
    put(1, 0, { v: "🚨 EMI partner payout fraud check — dashboard", s: XS.title });
    put(2, 0, { v: "Made " + new Date().toLocaleString("en-IN") + " · " + nI(N) + " payout lines · " + nI(R.LOGN.rows) + " API log rows · Every number below is a formula over the Data sheet: change Partner, Month or State in C4:C6 and the whole dashboard and its charts follow.", s: XS.sub });
    var fv = function (k, nm) { return k >= 0 && nm ? nm : "All"; };
    put(4, 1, { v: "Partner", s: XS.bold }); put(4, 2, { v: fv(ST.F.partner, ST.F.partner >= 0 && pn(ST.F.partner)), s: XS.input }); put(4, 4, { f: 'IF(OR(C4="All",C4=""),"*",C4)', v: ST.F.partner >= 0 ? pn(ST.F.partner) : "*", s: XS.sub });
    put(5, 1, { v: "Month", s: XS.bold }); put(5, 2, { v: ST.F.month ? pfMonLab(ST.F.month) : "All", s: XS.input }); put(5, 4, { f: 'IF(OR(C5="All",C5=""),"*",C5)', v: ST.F.month ? pfMonLab(ST.F.month) : "*", s: XS.sub });
    put(6, 1, { v: "State", s: XS.bold }); put(6, 2, { v: ST.F.state >= 0 ? sn(ST.F.state) : "All", s: XS.input }); put(6, 4, { f: 'IF(OR(C6="All",C6=""),"*",C6)', v: ST.F.state >= 0 ? sn(ST.F.state) : "*", s: XS.sub });
    put(4, 6, { v: "◀ pick from the list (All = everything). Column E is what the formulas use.", s: XS.sub });
    var T = A.T, row = 8;
    var sec = function (t) { put(row, 1, { v: t, s: XS.sec }); for (var c = 2; c <= 8; c++) put(row, c, { v: "", s: XS.sec }); row++; };
    // KPIs
    sec("Key numbers");
    var kp = [["Payout lines checked", sumF(cB), T.rows, XS.kI], ["Payout checked", sumF(cJ), T.pay, XS.kM], ["🔴 Fraud (wrong payout)", sumF(cJ, cC + "," + qs(PF_CAT[3])), T.wrong, XS.kM], ["Fraud % of payout", null, T.pay ? T.wrong / T.pay : 0, XS.kP], ["Fraud lines", sumF(cB, cC + "," + qs(PF_CAT[3])), T.sus, XS.kI], ["🟠 Suspected fraud", sumF(cJ, cC + "," + qs(PF_CAT[2])), T.check, XS.kM], ["Suspected % of payout", null, T.pay ? T.check / T.pay : 0, XS.kP], ["Suspected lines", sumF(cB, cC + "," + qs(PF_CAT[2])), T.susCheck, XS.kI], ["🟡 Data issue", sumF(cJ, cC + "," + qs(PF_CAT[1])), T.dataAmt, XS.kM], ["Over-calculated amount", sumF(cK), T.excess, XS.kM]];
    var na = FLG.filter(function (f) { return f.k === "NOTACT"; })[0]; if (na) kp.push(["ℹ️ Paid, not activated (lines · info only)", sumF(cB, cFl(na.b) + ",1"), A.flags[na.b].rows, XS.kI]);
    var k0 = row; kp.forEach(function (k, i) { var rr = k0 + i; put(rr, 1, { v: k[0], s: XS.kLab }); put(rr, 2, k[1] ? { f: k[1], v: k[2], s: k[3] } : { f: "IFERROR(" + rf(2, rr - (i === 3 ? 2 : 3 - (i === 6 ? 2 : 0))) + "/$C$" + (k0 + 1) + ",0)", v: k[2], s: k[3] }); });
    // fix the two % formulas exactly: fraud % = C(k0+2)/C(k0+1), suspected % = C(k0+5)/C(k0+1)
    put(k0 + 3, 2, { f: "IFERROR(C" + (k0 + 2) + "/C" + (k0 + 1) + ",0)", v: T.pay ? T.wrong / T.pay : 0, s: XS.kP }); put(k0 + 6, 2, { f: "IFERROR(C" + (k0 + 5) + "/C" + (k0 + 1) + ",0)", v: T.pay ? T.check / T.pay : 0, s: XS.kP });
    row = k0 + kp.length + 1;
    // a table: head, rows of [label, [formula, value, style]...], total row with SUM; returns [first data row, last]
    var table = function (title, head, items, opt) {
      opt = opt || {}; sec(title); head.forEach(function (h, c) { put(row, 1 + c, { v: h, s: XS.head }); }); row++;
      var r0 = row; items.forEach(function (it) { put(row, 1, { v: it[0], s: XS.bold }); it.slice(1).forEach(function (x, c) { put(row, 2 + c, x == null ? null : typeof x === "object" && !x.f && !("v" in x) ? null : x); }); row++; });
      var r1 = row - 1;
      if (opt.total && items.length > 1) { put(row, 1, { v: "Total", s: XS.bold }); opt.total.forEach(function (t, c) { if (t === "sum") put(row, 2 + c, { f: "SUM(" + rf(2 + c, r0) + ":" + rf(2 + c, r1) + ")", v: items.reduce(function (a, it) { return a + (+(it[1 + c] && it[1 + c].v) || 0); }, 0), s: opt.money && opt.money[c] ? XS.totM : XS.totI }); else if (t && t.pct) put(row, 2 + c, { f: "IFERROR(" + rf(2 + t.pct[0], row) + "/" + rf(2 + t.pct[1], row) + ",0)", v: t.v, s: XS.totP }); else put(row, 2 + c, { v: "", s: XS.bold }); }); row++; }
      row++; return [r0, r1];
    };
    var minNext = 0, gap = function () { if (row < minNext) row = minNext; };
    var chartAt = function (r0, h) { var at = [10, r0 - 2, 18, r0 - 2 + Math.max(15, h)]; minNext = at[3] + 2; return at; };
    var catRef = function (r0, r1) { return { ref: Q + "$B$" + r0 + ":$B$" + r1 }; };
    var serRef = function (c, r0, r1) { return Q + "$" + PFXL.col(c) + "$" + r0 + ":$" + PFXL.col(c) + "$" + r1; };
    var mkChart = function (type, title, r0, r1, labels, ser, h) { charts.push({ type: type, title: title, cat: { ref: catRef(r0, r1).ref, cache: labels }, series: ser.map(function (s) { return { name: s[0], ref: serRef(s[1], r0, r1), cache: s[2], color: s[3] }; }), at: chartAt(r0, h || labels.length + 3), stacked: false }); };
    var cell = function (f, v, s) { return { f: f, v: v, s: s }; };
    var pctC = function (rr, a, b, v) { return { f: "IFERROR(" + rf(a, rr) + "/" + rf(b, rr) + ",0)", v: v, s: XS.pct }; };
    // categories
    var CAT = [3, 2, 1, 0], catV = function (s) { return s === 3 ? [T.sus, T.wrong] : s === 2 ? [T.susCheck, T.check] : s === 1 ? [T.data, T.dataAmt] : [T.rows - T.sus - T.susCheck - T.data, T.pay - T.wrong - T.check - T.dataAmt]; };
    gap(); var rC = row + 2, tc = table("Where the money went (by category)", ["Category", "Lines", "Payout (₹)", "Share of payout"], CAT.map(function (s, i) { var rr = rC + i, v = catV(s); return [PF_CAT[s], cell(sumF(cB, cC + "," + qs(PF_CAT[s])), v[0], XS.int), cell(sumF(cJ, cC + "," + qs(PF_CAT[s])), v[1], XS.money), cell("IFERROR(D" + rr + "/SUM($D$" + rC + ":$D$" + (rC + 3) + "),0)", T.pay ? v[1] / T.pay : 0, XS.pct)]; }), { total: ["sum", "sum", null], money: [0, 1] });
    mkChart("doughnut", "Payout by category", tc[0], tc[1], CAT.map(function (s) { return PF_CAT[s]; }), [["Payout", 3, CAT.map(function (s) { return catV(s)[1]; })]], 14); charts[charts.length - 1].colors = ["DC3C3D", "F18A59", "FBB315", "9AA3BD"];
    // months
    var MO = A0.month, mI = function (k) { return A.month.filter(function (m) { return m.k === k; })[0] || { rows: 0, pay: 0, wrong: 0, check: 0 }; };
    gap(); var rM = row + 2, tm = table("Month by month", ["Month", "Lines", "Payout (₹)", "🔴 Fraud (₹)", "🟠 Suspected (₹)", "Fraud %", "Suspected %"], MO.map(function (m0, i) { var rr = rM + i, m = mI(m0.k), cr = cM + "," + qs(m0.name); return [m0.name, cell(sumF(cB, cr), m.rows, XS.int), cell(sumF(cJ, cr), m.pay, XS.money), cell(sumF(cJ, cr + "," + cC + "," + qs(PF_CAT[3])), m.wrong, XS.red), cell(sumF(cJ, cr + "," + cC + "," + qs(PF_CAT[2])), m.check, XS.org), pctC(rr, 4, 3, m.pay ? m.wrong / m.pay : 0), pctC(rr, 5, 3, m.pay ? m.check / m.pay : 0)]; }), { total: ["sum", "sum", "sum", "sum", { pct: [2, 1], v: T.pay ? T.wrong / T.pay : 0 }, { pct: [3, 1], v: T.pay ? T.check / T.pay : 0 }], money: [0, 1, 1, 1] });
    mkChart("col", "Fraud and suspected fraud by month", tm[0], tm[1], MO.map(function (m) { return m.name; }), [["🔴 Fraud", 4, MO.map(function (m) { return mI(m.k).wrong; }), "DC3C3D"], ["🟠 Suspected", 5, MO.map(function (m) { return mI(m.k).check; }), "F18A59"]]);
    // partners
    var PA = A0.partner.slice(0, 40), pI = function (k) { return A.partner.filter(function (p) { return p.k === k; })[0] || { rows: 0, pay: 0, wrong: 0, check: 0, data: 0 }; };
    gap(); var rP = row + 2, tp = table("Partners", ["Partner", "Lines", "Payout (₹)", "🔴 Fraud (₹)", "🟠 Suspected (₹)", "🟡 Data issue (₹)", "Fraud %", "Suspected %"], PA.map(function (p0, i) { var rr = rP + i, p = pI(p0.k), cr = cP + "," + qs(p0.name); return [p0.name, cell(sumF(cB, cr), p.rows, XS.int), cell(sumF(cJ, cr), p.pay, XS.money), cell(sumF(cJ, cr + "," + cC + "," + qs(PF_CAT[3])), p.wrong, XS.red), cell(sumF(cJ, cr + "," + cC + "," + qs(PF_CAT[2])), p.check, XS.org), cell(sumF(cJ, cr + "," + cC + "," + qs(PF_CAT[1])), p.data, XS.money), pctC(rr, 4, 3, p.pay ? p.wrong / p.pay : 0), pctC(rr, 5, 3, p.pay ? p.check / p.pay : 0)]; }), { total: ["sum", "sum", "sum", "sum", "sum", { pct: [2, 1], v: T.pay ? T.wrong / T.pay : 0 }, { pct: [3, 1], v: T.pay ? T.check / T.pay : 0 }], money: [0, 1, 1, 1, 1] });
    mkChart("bar", "Fraud and suspected fraud by partner", tp[0], Math.min(tp[1], tp[0] + 14), PA.slice(0, 15).map(function (p) { return p.name; }), [["🔴 Fraud", 4, PA.slice(0, 15).map(function (p) { return pI(p.k).wrong; }), "DC3C3D"], ["🟠 Suspected", 5, PA.slice(0, 15).map(function (p) { return pI(p.k).check; }), "F18A59"]], 18);
    // patterns
    gap(); var FS2 = FLG.slice().sort(function (a, b) { return b.sev - a.sev || b.rows - a.rows; }), rF = row + 2;
    var tf = table("Fraud patterns (a line can show more than one)", ["Pattern", "Category", "Lines", "Payout (₹)", "Share of payout"], FS2.map(function (f, i) { var rr = rF + i, a = A.flags[f.b]; return [f.name, { v: PF_SEVN[f.sev], s: XS.text }, cell(sumF(cB, cFl(f.b) + ",1"), a.rows, XS.int), cell(sumF(cJ, cFl(f.b) + ",1"), a.amt, f.sev === 3 ? XS.red : f.sev === 2 ? XS.org : XS.money), cell("IFERROR(E" + rr + "/$C$" + (k0 + 1) + ",0)", T.pay ? a.amt / T.pay : 0, XS.pct)]; }));
    if (FS2.length) { cf.push({ ref: "E" + tf[0] + ":E" + tf[1], kind: "bar", c1: "DC3C3D" }); mkChart("bar", "Payout by pattern", tf[0], tf[1], FS2.map(function (f) { return f.name; }), [["Payout", 4, FS2.map(function (f) { return A.flags[f.b].amt; }), "DC3C3D"]]); }
    // activation
    var AK = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].filter(function (k) { return A0.act[k].rows; });
    if (AK.some(function (k) { return k; })) { gap(); var rA = row + 2, ta = table("Activation after the EMI block (activation is not a payout rule; over " + (CFG.actDays || 30) + " days = suspected fraud)", ["Activation", "Lines", "Payout (₹)", "🔴 Fraud (₹)", "🟠 Suspected (₹)"], AK.map(function (k) { var x = A.act[k], cr = cN + "," + qs(PF_ABK[k]); return [PF_ABK[k], cell(sumF(cB, cr), x.rows, XS.int), cell(sumF(cJ, cr), x.pay, XS.money), cell(sumF(cJ, cr + "," + cC + "," + qs(PF_CAT[3])), x.wrong, XS.red), cell(sumF(cJ, cr + "," + cC + "," + qs(PF_CAT[2])), x.check, XS.org)]; }), { total: ["sum", "sum", "sum", "sum"], money: [0, 1, 1, 1] });
      mkChart("col", "Lines by activation delay", ta[0], ta[1], AK.map(function (k) { return PF_ABK[k]; }), [["Lines", 2, AK.map(function (k) { return A.act[k].rows; }), "257DE0"]]); }
    // risk bands
    gap(); var RBR = [["=0", null], [">=1", "<20"], [">=20", "<40"], [">=40", "<60"], [">=60", "<80"], [">=80", null]], rR = row + 2;
    var trb = table("Risk score per line (40 per fraud pattern, 20 per suspected, 5 per data issue)", ["Risk score", "Lines", "Payout (₹)", "Share of payout"], A.rb.map(function (x, i) { var rr = rR + i, cr = cL + "," + qs(RBR[i][0]) + (RBR[i][1] ? "," + cL + "," + qs(RBR[i][1]) : ""); return [x.name, cell(sumF(cB, cr), x.rows, XS.int), cell(sumF(cJ, cr), x.pay, XS.money), cell("IFERROR(D" + rr + "/$C$" + (k0 + 1) + ",0)", T.pay ? x.pay / T.pay : 0, XS.pct)]; }), { total: ["sum", "sum", null], money: [0, 1] });
    mkChart("col", "Lines by risk score", trb[0], trb[1], A.rb.map(function (x) { return x.name; }), [["Lines", 2, A.rb.map(function (x) { return x.rows; }), "6A4CE2"]]);
    // states, models, dealers
    var top = function (L, n) { return L.filter(function (x) { return x.rows; }).sort(function (a, b) { return b.wrong + b.check - a.wrong - a.check || b.pay - a.pay; }).slice(0, n); };
    var dimT = function (title, L, col, nmf, n, chartT) {
      var LL = top(L, n), I = function (k) { return (title === "States" ? A.state : title === "Models" ? A.model : A.dealer).filter(function (x) { return x.k === k; })[0] || { rows: 0, pay: 0, wrong: 0, check: 0 }; }; gap(); var r0 = row + 2;
      var tt = table(title, [title.replace(/s$/, ""), "Lines", "Payout (₹)", "🔴 Fraud (₹)", "🟠 Suspected (₹)", "Fraud %"], LL.map(function (x0, i) { var rr = r0 + i, x = I(x0.k), cr = col + "," + qs(nmf(x0.k)); return [nmf(x0.k), cell(sumF(cB, cr), x.rows, XS.int), cell(sumF(cJ, cr), x.pay, XS.money), cell(sumF(cJ, cr + "," + cC + "," + qs(PF_CAT[3])), x.wrong, XS.red), cell(sumF(cJ, cr + "," + cC + "," + qs(PF_CAT[2])), x.check, XS.org), pctC(rr, 4, 3, x.pay ? x.wrong / x.pay : 0)]; }));
      if (LL.length && chartT) mkChart("bar", chartT, tt[0], Math.min(tt[1], tt[0] + 14), LL.slice(0, 15).map(function (x) { return nmf(x.k); }), [["🔴 Fraud", 4, LL.slice(0, 15).map(function (x) { return I(x.k).wrong; }), "DC3C3D"], ["🟠 Suspected", 5, LL.slice(0, 15).map(function (x) { return I(x.k).check; }), "F18A59"]], 18);
    };
    dimT("States", A0.state, cS, sn, 36, "Fraud by state"); dimT("Dealers", A0.dealer, cDl, dn, 30, "Top dealers by fraud"); dimT("Models", A0.model, cMd, mdn, 25, "Top models by fraud");
    var dash = { name: "Dashboard", rows: Rw, widths: [2, 36, 20, 16, 16, 16, 16, 13, 13, 3, 10, 10, 10, 10, 10, 10, 10, 10], merges: merges, cf: cf, charts: charts, dv: [{ ref: "C4", list: "Lists!$A$1:$A$" + LP.length }, { ref: "C5", list: "Lists!$B$1:$B$" + LM.length }, { ref: "C6", list: "Lists!$C$1:$C$" + LS.length }], grid: false, tab: "DC3C3D" };
    // ---- Matrices
    var MR = [], mcf = [], mrow = 1, mput = function (r, c, v) { while (MR.length < r) MR.push([]); MR[r - 1][c] = v; };
    mput(1, 0, { v: "🔥 Matrices — every cell is a SUMIFS over Data and follows the Dashboard filters", s: XS.title }); mput(2, 0, { v: filtTxt() + " when made · darker = more", s: XS.sub }); mrow = 4;
    var FILTM = cP + ",Dashboard!$E$4," + cM + ",Dashboard!$E$5," + cS + ",Dashboard!$E$6", sumM = function (col, more) { return "SUMIFS(" + col + "," + FILTM + "," + more + ")"; };
    var matrix = function (title, rowsL, colsL, fx, vx, money, c1, c2) {
      if (!rowsL.length || !colsL.length) return; mput(mrow, 0, { v: title, s: XS.sec }); mrow++;
      mput(mrow, 0, { v: "", s: XS.head }); colsL.forEach(function (c, j) { mput(mrow, 1 + j, { v: c.name, s: XS.head }); }); mput(mrow, 1 + colsL.length, { v: "Total", s: XS.head }); var hr = mrow; mrow++;
      var r0 = mrow; rowsL.forEach(function (rw, i) { mput(mrow, 0, { v: rw.name, s: XS.bold }); var tot = 0; colsL.forEach(function (c, j) { var v = +vx(rw, c) || 0; tot += v; mput(mrow, 1 + j, { f: fx(rw, c, i, j), v: v, s: money ? XS.money : XS.int }); }); mput(mrow, 1 + colsL.length, { f: "SUM(" + rf(1, mrow) + ":" + rf(colsL.length, mrow) + ")", v: tot, s: money ? XS.totM : XS.totI }); mrow++; });
      var r1 = mrow - 1; mput(mrow, 0, { v: "Total", s: XS.bold }); for (var j = 1; j <= colsL.length + 1; j++) { var s = 0; for (var rr = r0; rr <= r1; rr++) { var c0 = MR[rr - 1][j]; s += c0 && +c0.v || 0; } mput(mrow, j, { f: "SUM(" + rf(j, r0) + ":" + rf(j, r1) + ")", v: s, s: money ? XS.totM : XS.totI }); }
      mcf.push({ ref: rf(1, r0) + ":" + rf(colsL.length, r1), kind: "scale", c1: c1 || (money ? "FFF4EC" : "EEF5FE"), c2: c2 || (money ? "C9561C" : "1757AC") }); mrow += 3;
    };
    var PR = A0.partner.filter(function (p) { return p.rows; }).slice(0, 20).map(function (p) { return { k: p.k, name: p.name }; }), MC = A0.month.filter(function (m) { return m.k; }).map(function (m) { return { k: m.k, name: m.name }; }), FC = FS2.slice(0, 20).map(function (f) { return { k: f.b, name: f.name }; });
    var SR = top(A0.state, 25).map(function (s) { return { k: s.k, name: s.name }; }), MDR = top(A0.model, 15).map(function (m) { return { k: m.k, name: m.name }; }), DLR = A0.dealer.filter(function (d) { return d.wrong; }).slice(0, 15).map(function (d) { return { k: d.k, name: d.name }; });
    var fC = function (c) { return cFl(c.k) + ",1"; };
    matrix("🤝 × 📅 Fraud (₹): partner by month", PR, MC, function (p, m) { return sumM(cJ, cP + "," + qs(p.name) + "," + cM + "," + qs(m.name) + "," + cC + "," + qs(PF_CAT[3])); }, function (p, m) { return A.PM.get(p.k + "|" + m.k); }, true);
    matrix("🤝 × 📅 Suspected fraud (₹): partner by month", PR, MC, function (p, m) { return sumM(cJ, cP + "," + qs(p.name) + "," + cM + "," + qs(m.name) + "," + cC + "," + qs(PF_CAT[2])); }, function (p, m) { var s = 0; return null; }, true);
    matrix("🤝 × 🚩 Payout (₹): partner by pattern", PR, FC, function (p, c) { return sumM(cJ, cP + "," + qs(p.name) + "," + fC(c)); }, function (p, c) { return A.PF.get(p.k + "|" + c.k); }, true);
    matrix("🗺️ × 🚩 Lines: state by pattern", SR, FC, function (s, c) { return sumM(cB, cS + "," + qs(s.name) + "," + fC(c)); }, function (s, c) { return A.SF.get(s.k + "|" + c.k); }, false);
    matrix("📅 × 🚩 Lines: month by pattern", MC, FC, function (m, c) { return sumM(cB, cM + "," + qs(m.name) + "," + fC(c)); }, function (m, c) { return A.MF.get(m.k + "|" + c.k); }, false);
    matrix("🗺️ × 📅 Fraud (₹): state by month", SR, MC, function (s, m) { return sumM(cJ, cS + "," + qs(s.name) + "," + cM + "," + qs(m.name) + "," + cC + "," + qs(PF_CAT[3])); }, function (s, m) { return A.SM.get(s.k + "|" + m.k); }, true);
    matrix("📱 × 🚩 Payout (₹): model by pattern", MDR, FC, function (m, c) { return sumM(cJ, cMd + "," + qs(m.name) + "," + fC(c)); }, function (m, c) { return A.MOF.get(m.k + "|" + c.k); }, true);
    matrix("🏪 × 📅 Fraud (₹): top dealers by month", DLR, MC, function (d, m) { return sumM(cJ, cDl + "," + qs(d.name) + "," + cM + "," + qs(m.name) + "," + cC + "," + qs(PF_CAT[3])); }, function (d, m) { return A.DM.get(d.k + "|" + m.k); }, true);
    var ACols = AK.filter(function (k) { return k; }).map(function (k) { return { k: k, name: PF_ABK[k] }; }); if (ACols.length) matrix("🤝 × ⏱ Lines: partner by activation delay", PR, ACols, function (p, a) { return sumM(cB, cP + "," + qs(p.name) + "," + cN + "," + qs(a.name)); }, function (p, a) { return A.PAB.get(p.k + "|" + a.k); }, false);
    matrix("🤝 × 🎚 Lines: partner by risk score", PR, A.rb.map(function (x, i) { return { k: i, name: x.name }; }), function (p, b) { var c = RBR[b.k]; return sumM(cB, cP + "," + qs(p.name) + "," + cL + "," + qs(c[0]) + (c[1] ? "," + cL + "," + qs(c[1]) : "")); }, function (p, b) { return A.PRB.get(p.k + "|" + b.k); }, false);
    var FSN = [2, 3, 4, 5, 1, 0].map(function (f) { return { k: f, name: PFE.finName[f].replace(/^\W+\s*/, "") }; }), CATC = [3, 2, 1, 0].map(function (s) { return { k: s, name: PF_CAT[s] }; });
    matrix("🔒 × 🎯 Lines: final API status by category", FSN, CATC, function (f, c) { return sumM(cB, cF + "," + qs(f.name) + "," + cC + "," + qs(c.name)); }, function (f, c) { return A.FS.get(f.k + "|" + c.k); }, false);
    // the suspected-fraud matrix needs its own values (partner × month, category 2)
    (function () { var V = new Map(); for (var r = 0; r < N; r++) { if (R.SEV[r] !== 2) continue; if ((F0.partner >= 0 && R.PAR[r] !== F0.partner) || (F0.month && R.MON[r] !== F0.month) || (F0.state >= 0 && R.STA[r] !== F0.state)) continue; var k = R.PAR[r] + "|" + R.MON[r]; V.set(k, (V.get(k) || 0) + R.TOT[r]); }
      for (var i = 0; i < MR.length; i++) { var c0 = MR[i][0]; if (c0 && c0.v === "🤝 × 📅 Suspected fraud (₹): partner by month") { var hr = i + 2, k, j; for (k = 0; k < PR.length; k++) { var tot = 0; for (j = 0; j < MC.length; j++) { var v = V.get(PR[k].k + "|" + MC[j].k) || 0; MR[hr + k][1 + j].v = v; tot += v; } MR[hr + k][1 + MC.length].v = tot; } var tr = hr + PR.length; for (j = 1; j <= MC.length + 1; j++) { var s = 0; for (k = 0; k < PR.length; k++) s += +MR[hr + k][j].v || 0; MR[tr][j].v = s; } break; } } })();
    var mat = { name: "Matrices", rows: MR, widths: [34].concat(new Array(24).fill(13)), cf: mcf, grid: false, tab: "F18A59", freeze: [0, 1] };
    // ---- Data, guide, suspect details, API history, AI
    var data = { name: "Data", n: nd + 1, row: dRow, widths: [7, 7, 18, 20, 11, 16, 14, 18, 18, 14, 14, 9, 14, 18, 10].concat(FLG.map(function () { return 12; })), freeze: [1, 3], filter: "A1:" + PFXL.col(dHead.length - 1) + "1", tab: "257DE0" };
    var guide = { name: "Pattern guide", widths: [22, 40, 90], rows: [[{ v: "How the checks work", s: XS.title }], [{ v: "The latest successful block / release API call of each IMEI is its final status. Activation is not a payout rule: 'Paid, not activated' is info only; activation more than " + (CFG.actDays || 30) + " days after the block is suspected fraud.", s: XS.sub }], [], ["Category", "Pattern", "What it means"].map(function (h) { return { v: h, s: XS.head }; })].concat(PF_FLAGS.slice().sort(function (a, b) { return b[1] - a[1]; }).map(function (f) { return [{ v: PF_SEVN[f[1]], s: XS.text }, { v: f[2], s: XS.bold }, { v: f[3], s: XS.wrap }]; })).concat([[], [{ v: "Data sheet", s: XS.bold }, { v: nd > IND.length ? (sevMin === 2 ? "Fraud and suspected lines are one row each" : sevMin === 3 ? "Fraud lines are one row each" : "Lines are grouped") + "; the other " + nI(N - IND.length) + " lines are grouped into " + nI(GL.length) + " rows (column Lines = how many)" + (drop === 2 ? ", without dealer and model, so the dealer and model tables count only the single lines" : drop === 1 ? ", without model, so the model tables count only the single lines" : "") + ". Totals, partners, months, states, patterns, activation and risk are exact." : "One row per payout line.", s: XS.wrap }]]) };
    var L = PFE.suspects(R, {}, 2), DET = L.length > 300000 ? L.slice(0, 300000) : L;
    var det = { name: "Suspect lines", n: DET.length + 1, widths: [18, 18, 20, 11, 14, 16, 18, 13, 13, 9, 60, 16, 20, 12, 18, 14, 16, 10], freeze: [1, 2], filter: "A1:R1", row: function (i) {
      if (!i) return ["Category", "IMEI", "Partner", "Month", "Dealer code", "State", "Model", "Total vivo (₹)", "Over-calculated (₹)", "Risk score", "Patterns", "Final API status", "Block time", "Blocked by", "Activation", "Days block → activation", "Earlier payout month", "File row"].map(function (h) { return { v: h, s: XS.head }; });
      var r = DET[i - 1], bb = R.BLK[r], a = R.at(r);
      return [PF_CAT[R.SEV[r]], R.IM[r] ? String(R.IM[r]) : "", pn(R.PAR[r]), pfMonLab(R.MON[r]), D.dealer[R.DLR[r]], D.state[R.STA[r]], D.model[R.MOD[r]], { v: Math.round(R.TOT[r] * 100) / 100, s: R.SEV[r] === 3 ? XS.red : XS.org }, { v: Math.round(R.EXC[r] * 100) / 100, s: XS.money }, R.RSK[r], PFE.flagsOf(R, r).map(function (f) { return f[2]; }).join("; "), fin(r), bb >= 0 ? LOGX.tstr(R.E.T[bb]) : "", bb >= 0 ? R.lp[R.E.P[bb]] : "", PF_ABK[R.ABK[r]], R.ALAG[r] > -99999 ? R.ALAG[r] : "", R.PREV[r] >= 0 ? pfMonLab(R.MON[R.PREV[r]]) : "", a ? a[0].name + " · row " + a[0].part.rn[a[1]] : ""];
    } };
    var ev = []; L.forEach(function (r) { if (R.SEV[r] === 3 && R.G[r] && ev.length < 200000) PFE.events(R, R.G[r]).forEach(function (e) { ev.push([String(R.IM[r]), e.time, e.kind, e.ok ? "Success" : "Failed", e.partner, e.dealer, e.model]); }); });
    var seenE = {}; ev = ev.filter(function (e) { var k = e.join("|"); if (seenE[k]) return false; seenE[k] = 1; return true; });
    var hist = { name: "API history (fraud)", n: ev.length + 1, widths: [18, 18, 10, 10, 16, 14, 18], freeze: [1, 1], row: function (i) { return i ? ev[i - 1] : ["IMEI", "Time", "Call", "Result", "Partner", "Dealer", "Model"].map(function (h) { return { v: h, s: XS.head }; }); } };
    var sheets = [dash, mat];
    if (ST.ai && ST.ai.text || ST.chat.length) sheets.push({ name: "AI", widths: [120], rows: [[{ v: "✨ AI summary, action plan and questions", s: XS.title }], []].concat(ST.ai && ST.ai.text ? [[{ v: ST.ai.text, s: XS.wrap }], []] : []).concat(ST.chat.map(function (m) { return [{ v: (m.role === "user" ? "Q: " : "A: ") + m.content, s: m.role === "user" ? XS.bold : XS.wrap }]; })) });
    sheets.push(det, hist, guide, data, lists);
    return { sheets: sheets, calc: nd <= 200000, nd: nd };
  }
