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
  var XTABS = [["ov", "📊 Overview"], ["pat", "🚩 Fraud patterns"], ["cmp", "🔍 Field comparison"], ["prf", "🧷 Proof"], ["mx", "🔥 Matrices & heatmaps"], ["deep", "🧮 Deep analysis"], ["prt", "🤝 Partners"], ["geo", "🗺️ States & dealers"], ["sus", "🕵️ Suspect IMEIs (first 100)"], ["chk", "🧾 Data checks"]];
  function allMenu() {
    pick("⬇ Export the dashboard", [
      ["📗", "Excel dashboard (formulas)", "Every section with live formulas, filters, charts, heatmaps and all the data behind them", function () { dashExcel(); }],
      ["📕", "PDF", "Every section of every tab, page by page", function () { allShots("pdf"); }],
      ["🖼️", "Images (PNG)", "One picture per tab, in a .zip", function () { allShots("png"); }],
      ["📙", "PowerPoint", "One slide per section", function () { allShots("pptx"); }],
      ["🌐", "Web page (HTML)", "The whole dashboard in one file that opens offline", function () { allHtml(); }],
      ["📄", "CSV of suspect lines", "Fraud, suspected and overpaid lines with their proof, plain text", function () { allCsv(); }],
      ["📋", "Suspect lines only (very big lists)", "Every flagged line with its proof, and the API history of the fraud lines. Fast, no formulas", function () { excel(); }]]);
  }
  // draws every tab once, out of sight, at desktop width; fn(sections) gets [{ key, name, el }]
  function renderAll(fit) {   // fit = for pictures: every table in its full width, nothing behind a scroll bar
    var keep = { tab: ST.tab, page: ST.page }, host = document.createElement("div"); host.className = "xall" + (fit ? " fit" : ""); ST.exp = 1; host.setAttribute("style", "position:fixed;left:-30000px;top:0;width:1240px;z-index:-1;pointer-events:none");
    var head = '<div class="xhd"><h1>🚨 EMI payout fraud check</h1><p>' + esc(filtTxt()) + " · " + esc(new Date().toLocaleString("en-IN")) + " · " + nI(ST.R.N) + " payout lines · " + esc(srcLine()) + "</p></div>";
    host.innerHTML = head + XTABS.map(function (t) { ST.tab = t[0]; ST.page = 0; XDQ.length = 0; return '<section class="xsec" data-k="' + t[0] + '"><h2>' + t[1] + "</h2>" + TABF[t[0]]() + "</section>"; }).join("") + (ST.ai && ST.ai.text ? '<section class="xsec" data-k="ai"><h2>✨ AI summary & action plan</h2><div class="bx"><div class="md">' + md(ST.ai.text) + "</div></div>" + (ST.chat.length ? '<div class="bx">' + ST.chat.map(function (m) { return '<div class="msg ' + m.role + '">' + (m.role === "user" ? esc(m.content) : md(m.content)) + "</div>"; }).join("") + "</div>" : "") + "</section>" : "");
    ST.tab = keep.tab; ST.page = keep.page; ST.exp = 0; [].forEach.call(host.querySelectorAll(".noexp,.aifab,button.btn,.ic3,input"), function (e) { e.remove(); });   // buttons do nothing on paper
    [].forEach.call(host.querySelectorAll(".bar2"), function (e) { if (!e.textContent.trim()) e.remove(); }); [].forEach.call(host.querySelectorAll(".bx"), function (b) { if (/^\s*✨ AI summary/.test(b.textContent) && !(ST.ai && ST.ai.text)) b.remove(); }); [].forEach.call(host.querySelectorAll(".smr"), function (e) { if (!e.textContent.trim()) e.remove(); });
    if (fit) {   // on paper: patterns that weren't found are only named, and a box that two tabs show stands there once
      var no = [], seen = {}; [].forEach.call(host.querySelectorAll(".bx.pt.off"), function (b) { var t = b.querySelector(".pth b"); if (t) no.push(t.textContent); b.remove(); }); var gp = host.querySelector('.xsec[data-k="pat"] .gd') || host.querySelector('.xsec[data-k="pat"]'); if (no.length && gp) gp.insertAdjacentHTML("beforeend", '<div class="bx w12"><h3>✓ Checked and not found (' + no.length + ')</h3><p class="mut">' + esc(no.join(" · ")) + "</p></div>");
      [].forEach.call(host.querySelectorAll(".bx"), function (b) { var t = b.textContent.replace(/\s+/g, " ").trim(); if (t.length > 200 && seen[t]) b.remove(); seen[t] = 1; }); [].forEach.call(host.querySelectorAll(".ht"), function (t) { if (t.rows[0] && t.rows[0].cells.length > 16) t.classList.add("many"); });
    }
    document.body.appendChild(host);
    if (fit) [].forEach.call(host.querySelectorAll(".bx"), function (b) { var more = 0; [].forEach.call(b.querySelectorAll(".tw,.hs"), function (t) { more = Math.max(more, t.scrollWidth - t.clientWidth); }); if (more > 2) { b.style.gridColumn = "1/-1"; more = 0; [].forEach.call(b.querySelectorAll(".tw,.hs"), function (t) { more = Math.max(more, t.scrollWidth - t.clientWidth); }); if (more > 2) b.style.width = b.offsetWidth + more + 4 + "px"; } });
    return { host: host, secs: [].map.call(host.querySelectorAll(".xsec"), function (s) { return { key: s.dataset.k, name: s.querySelector("h2").textContent, el: s }; }) };
  }
  // the boxes of every tab on pages: side by side where they stand side by side on the screen, a long table goes on over several pages and is only cut between two lines
  function pagesOf(shots, PW, PH, top, bot) {
    var L = 24, CW = PW - 2 * L, out = [], sec = null, open = [], add = function (t) { var p = { t: t, cur: [], it: [] }; for (var i = 0; i < 12; i++) p.cur.push(top); out.push(p); open.push(p); return p; };
    shots.forEach(function (s, si) {
      if (s.sec !== sec) { sec = s.sec; open = []; add(sec); }
      var k = Math.min(CW / s.W, CW / s.w), h = s.h * k, x = Math.max(0, Math.min(s.x, s.W)), t0 = s.w > s.W ? 0 : Math.max(0, Math.min(11, Math.floor(x / s.W * 12 + 0.3))), t1 = s.w > s.W ? 12 : Math.max(t0 + 1, Math.min(12, Math.ceil((x + s.w) / s.W * 12 - 0.3))), yOf = function (p) { return Math.max.apply(null, p.cur.slice(t0, t1)); }, put = function (p, y, sy, sh, gap) { p.it.push({ s: si, sy: sy, sh: sh, x: L + (s.w > s.W ? 0 : x * k), y: y, w: s.w * k, h: sh * k }); for (var i = t0; i < t1; i++) p.cur[i] = y + sh * k + (gap == null ? 9 : gap); };
      var full = PH - bot - top, p = null; if (h > full && h <= full * 1.3) { k *= full / h * 0.999; h = s.h * k; } if (h <= full) { for (var i = Math.max(0, open.length - 2); i < open.length && !p; i++) if (yOf(open[i]) + h <= PH - bot) p = open[i]; p = p || add(sec); return put(p, yOf(p), 0, s.h); }
      var sy = 0; p = open[open.length - 1]; if (PH - bot - yOf(p) < full * 0.35) p = add(sec);
      while (sy < s.h - 1) { if (s.hd && sy > s.hd[0] + s.hd[1]) put(p, yOf(p), s.hd[0], s.hd[1], 0); var y = yOf(p), room = (PH - bot - y) / k, sh = s.h - sy; if (sh > room) { var c = 0; s.cuts.forEach(function (q) { if (q > sy + 20 && q <= sy + room && q > c) c = q; }); sh = (c || sy + room) - sy; } put(p, y, sy, sh); sy += sh; if (sy < s.h - 1) p = add(sec); }
    });
    return out;
  }
  function cropOf(u, H, parts) { return new Promise(function (ok, no) { var im = new Image(); im.onload = function () { var f = im.naturalHeight / H; ok(parts.map(function (q) { var c = document.createElement("canvas"), y = Math.round(q.sy * f), h = Math.max(1, Math.min(im.naturalHeight - y, Math.round(q.sh * f))); c.width = im.naturalWidth; c.height = h; c.getContext("2d").drawImage(im, 0, y, im.naturalWidth, h, 0, 0, im.naturalWidth, h); return c.toDataURL("image/jpeg", 0.9); })); }; im.onerror = function () { no(new Error("a picture couldn't be drawn")); }; im.src = u; }); }
  function allShots(kind) {
    busy("Drawing every section…", 0.02); var RA = null, H = null, shots = [], clean = function (t) { return String(t || "").replace(/[^\x20-\x7e]+/g, " ").replace(/\s+/g, " ").trim(); };   // the PDF's own letters know no symbols
    libImg().then(function () { return kind === "pdf" ? libPdf() : kind === "pptx" ? lgLib("/vendor/pptx/pptxgen.bundle.js", function () { return window.PptxGenJS; }) : lgLib("/vendor/jszip.min.js", function () { return window.JSZip; }); }).then(function () {
      RA = renderAll(true); H = window.htmlToImage; var items = [];
      if (kind === "png") RA.secs.forEach(function (s) { items.push({ el: s.el, sec: s.name }); });
      else RA.secs.forEach(function (s) { var R0 = s.el.getBoundingClientRect(); [].forEach.call(s.el.querySelectorAll(".hero2,.bx,.sec0"), function (b) { if (b.offsetHeight <= 20 || (b.parentElement && b.parentElement.closest(".bx"))) return; var r = b.getBoundingClientRect(), C = {}; [].forEach.call(b.querySelectorAll("tr,.hb2,.fs,.te,.whyr,.lk,.msg,p,li"), function (e) { var q = e.getBoundingClientRect(); if (q.height) C[Math.round(q.bottom - r.top)] = 1; }); var TB = b.querySelectorAll("table"), hr = TB.length === 1 && TB[0].rows.length > 12 && TB[0].rows[0].getBoundingClientRect(); items.push({ el: b, sec: s.name, x: r.left - R0.left, w: r.width, h: r.height, W: R0.width, cuts: Object.keys(C).map(Number), hd: hr ? [hr.top - r.top, hr.height] : null }); }); });
      return items.reduce(function (p, it, i) { return p.then(function () { busy("Drawing " + (i + 1) + " of " + items.length + "…", (i + 1) / (items.length + 1)); if (kind === "png") { var wd = 0; [].forEach.call(it.el.querySelectorAll(".bx"), function (b) { wd = Math.max(wd, b.offsetLeft + b.offsetWidth - it.el.offsetLeft); }); var o = imgOpt(1.25); if (wd > it.el.offsetWidth + 2) { o.width = wd + 16; o.height = it.el.offsetHeight; } return H.toPng(it.el, o).then(function (u) { shots.push({ u: u, sec: it.sec }); }); } return H.toJpeg(it.el, Object.assign(imgOpt(1.5), { quality: 0.85 })).then(function (u) { shots.push({ u: u, x: it.x, w: it.w, h: it.h, W: it.W, sec: it.sec, cuts: it.cuts, hd: it.hd }); }); }); }, Promise.resolve());
    }).then(function () {
      var base = "EMI_payout_fraud_dashboard_" + stamp();
      if (kind === "png") { var Z = new window.JSZip(); shots.forEach(function (s, i) { Z.file((i + 1) + "_" + fname(s.sec) + ".png", u8(s.u)); }); return Z.generateAsync({ type: "blob" }).then(function (b) { download(b, base + "_images.zip"); }); }
      var pdf = kind === "pdf", d = pdf ? new window.jspdf.jsPDF({ unit: "pt", format: "a4", orientation: "landscape" }) : null, PW = pdf ? d.internal.pageSize.getWidth() : 960, PH = pdf ? d.internal.pageSize.getHeight() : 540, PG = pagesOf(shots, PW, PH, 46, pdf ? 30 : 14), need = {}; PG.forEach(function (p) { p.it.forEach(function (q) { if (q.sh < shots[q.s].h - 1) (need[q.s] = need[q.s] || []).push(q); }); });
      return Object.keys(need).reduce(function (p, i) { return p.then(function () { return cropOf(shots[i].u, shots[i].h, need[i]).then(function (U) { need[i].forEach(function (q, j) { q.u = U[j]; }); }); }); }, Promise.resolve()).then(function () {
        var sub = clean(filtTxt().replace(/₹/g, "Rs ")) + " - " + stamp() + " - " + nI(ST.R.N) + " payout lines";
        if (pdf) {
          PG.forEach(function (p, i) { if (i) d.addPage(); d.setFont("helvetica", "bold"); d.setFontSize(13); d.setTextColor(31, 35, 64); d.text((i ? "" : "EMI payout fraud check: ") + clean(p.t), 24, 30); d.setFont("helvetica", "normal"); d.setFontSize(8); d.setTextColor(120, 128, 155); d.text(sub, PW - 24, 30, { align: "right" }); p.it.forEach(function (q) { d.addImage(q.u || shots[q.s].u, "JPEG", q.x, q.y, q.w, q.h); }); d.text("vivo BI - EMI payout fraud check - page " + (i + 1) + " of " + PG.length, 24, PH - 12); });
          return download(d.output("blob"), base + ".pdf");
        }
        var P = new window.PptxGenJS(); P.layout = "LAYOUT_WIDE"; var t0 = P.addSlide(); t0.background = { color: "FFFFFF" }; t0.addText("EMI payout fraud check", { x: 0.6, y: 2.3, w: 12, h: 1, fontSize: 38, bold: true, color: "1F2340" }); t0.addText(filtTxt() + " · " + stamp(), { x: 0.6, y: 3.3, w: 12, h: 0.6, fontSize: 18, color: "DC3C3D" });
        PG.forEach(function (p) { var sl = P.addSlide(); sl.background = { color: "FFFFFF" }; sl.addText(p.t, { x: 0.33, y: 0.1, w: 12.6, h: 0.45, fontSize: 15, bold: true, color: "1F2340" }); p.it.forEach(function (q) { sl.addImage({ data: q.u || shots[q.s].u, x: q.x / 72, y: q.y / 72, w: q.w / 72, h: q.h / 72 }); }); });
        return P.write({ outputType: "blob" }).then(function (b) { download(b, base + ".pptx"); });
      });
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
    var R = ST.R, D = R.dict, L = PFE.suspects(R, ST.F, 3), q = function (v) { v = v == null ? "" : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }, out = ["Class,IMEI,Partner,Month,Dealer,State,Model,Paid,At risk,Risk score,Patterns,Proof,EMI status,EMI date,Activation date"];
    L.forEach(function (r) { var w = PFE.why(R, r).filter(function (x) { return x[0]; }); out.push([PF_CAT[R.CAT[r]], R.imt(r), D.partner[R.PAR[r]], pfMonLab(R.MON[r]), D.dealer[R.DLR[r]], D.state[R.STA[r]], D.model[R.MOD[r]], r2(R.TOT[r]), r2(R.AMT[r]), R.RSK[r], w.map(function (x) { return x[0][2]; }).join("; "), w.map(function (x) { return x[1]; }).join(" | "), stName(R, r), R.BT[r] ? LOGX.tstr(R.BT[r]) : "", R.ACT[r] > 0 ? LOGX.tstr(R.ACT[r] * 86400).slice(0, 10) : ""].map(q).join(",")); });
    download(new Blob(["\ufeff" + out.join("\n")], { type: "text/csv" }), "EMI_payout_suspect_lines_" + stamp() + ".csv"); toast("✅ CSV ready · " + nI(L.length) + " lines");
  }
  function r2(v) { return Math.round((+v || 0) * 100) / 100; }
  function r6(v) { return Math.round((+v || 0) * 1e6) / 1e6; }   // for rows that formulas add up: the sum is the sum of the payout sheet, also when its amounts have more than two decimals
  function stName(R, r) { return R.G[r] ? PFE.finName[R.FINL[r]].replace(/^\W+\s*/, "") : "No IMEI"; }
