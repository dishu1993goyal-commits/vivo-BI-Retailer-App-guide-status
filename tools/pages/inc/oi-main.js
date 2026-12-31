  // ================= 🧭 the page: add the online IMEI file → dashboard (ageing, activation, models, customers, heatmaps, compare, trends), IMEI list, checks, Ask AI =================
  var VIEW = $("view");
  var ST = { mode: ls("oi-mode") === "gx" ? "gx" : "imei", gfiles: [], G: null, GP: null, GA: null, GF: {}, files: [], R: null, A: null, F: {}, tab: "ov", page: 0, q: "", sort: "old", chat: [], ai: null, aiBox: null, cmp: { d: "ser", v: [] } };
  var CFG = Object.assign({ asMode: "today", asDate: "", bands: [30, 60, 90, 180], old: 90, dedupe: true }, ls("oi-cfg") || {});
  var tick = function () { return new Promise(function (r) { setTimeout(r, 20); }); };
  function busy(t, p) { var b = $("busy"); if (!b) return; b.style.display = t ? "" : "none"; if (t) b.innerHTML = '<div class="spin"></div><div><b>' + esc(t) + "</b>" + (p == null ? "" : '<div class="pb"><i style="width:' + Math.round(Math.min(1, p) * 100) + '%"></i></div>') + "</div>"; }
  function mb(n) { return (n / 1048576).toFixed(n > 1e8 ? 0 : 1) + " MB"; }
  var ACTC = "#13a36b", STKC = "#257de0", OTHC = "#9AA3BD", UNKC = "#B9BFD3";
  var BSTOP = [[43, 182, 115], [155, 209, 93], [251, 179, 21], [241, 138, 89], [220, 60, 61], [139, 30, 63]];
  function BDc() { return ST.mode === "gx" ? (ST.G && ST.G.BD) : (ST.R && ST.R.BD); }
  function bandC(i) { var BD0 = BDc(), NB = BD0 ? BD0.NB : 5; if (BD0 && i >= NB) return UNKC; var t = NB > 1 ? i / (NB - 1) : 0, x = t * (BSTOP.length - 1), a = Math.floor(x), b = Math.min(BSTOP.length - 1, a + 1), f = x - a, c = BSTOP[a].map(function (v, k) { return Math.round(v + (BSTOP[b][k] - v) * f); }); return "rgb(" + c.join(",") + ")"; }
  function dd(v) { return v == null || !isFinite(v) ? "—" : (Math.round(v * 10) / 10).toLocaleString("en-IN") + " d"; }
  function av(s, n) { return n ? s / n : null; }
  function V(v) { return { h: nI(v), v: +v || 0 }; } function P(a, b) { return { h: pc1(a, b), v: b ? { pct: a / b } : "" }; } function Dv(s, n) { var x = av(s, n); return { h: dd(x), v: x == null ? "" : Math.round(x * 10) / 10 }; }
  function cfgAsOf(R) { if (CFG.asMode === "date" && CFG.asDate) { var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(CFG.asDate); if (m) return Math.floor(Date.UTC(+m[1], m[2] - 1, +m[3]) / 864e5); } if (CFG.asMode === "file" && R) return Math.max(R.shipMax || 0, R.actMax || 0) || oiToday(); return oiToday(); }
  function bandTxt(L) { var B = oiBands(L); return B.B.map(function (b) { return b.name.replace(" days", ""); }).join(" · ") + " days"; }

  // ---------------- the two modes: vivo online IMEI template, or any Excel / CSV ----------------
  function modeBar() { return '<div class="mdb"><button data-md="imei" class="' + (ST.mode === "imei" ? "on" : "") + '"><b>📱 Online IMEI</b><small>vivo online IMEI template: activation, stock ageing</small></button><button data-md="gx" class="' + (ST.mode === "gx" ? "on" : "") + '"><b>🧩 Any Excel / CSV</b><small>vWork reports, IMEI reports, raw data — any columns</small></button></div>'; }
  function bindMode() { [].forEach.call(VIEW.querySelectorAll("[data-md]"), function (b) { b.onclick = function () { if (ST.mode === b.dataset.md) return; ST.mode = b.dataset.md; ls("oi-mode", ST.mode); ST.tab = "ov"; ST.ai = null; ST.chat = []; ST.aiBox = null; setup(); }; }); }

  // ---------------- step 1: the file and the settings ----------------
  var COLS = [["im", "IMEI"], ["im2", "IMEI2"], ["sts", "IMEI status"], ["ser", "Product series"], ["mod", "Model"], ["cus", "Shipping customer name"], ["plt", "Platform/State"], ["ship", "Factory shipping date"], ["act", "Activation date"]];
  function setup() {
    if (ST.mode === "gx") return gSetup();
    var F = ST.files, rowsAll = F.reduce(function (a, f) { return a + f.part.n; }, 0);
    VIEW.innerHTML = modeBar() + (ST.R ? '<div class="bar2" style="margin:0 0 10px"><button class="btn sec" id="back">← Back to the dashboard</button></div>' : "") + '<div class="gd">' +
      box("📤 1 · Online IMEI file", "vivo online IMEI export (IMEI, IMEI2, IMEI status, Product series, Model, Shipping customer name, Platform/State, Factory shipping date, Activation date). Excel (.xlsx) or CSV, up to 400 MB each; every sheet with an IMEI column is read, and other columns are kept too.",
        (F.length ? F.map(function (f, i) { return '<div class="fl"><div class="flh"><b>📄 ' + esc(f.name) + '</b><span class="mut">' + mb(f.size) + " · " + nI(f.part.n) + " IMEIs" + (f.secs ? " · read in " + Math.max(1, Math.round(f.secs)) + " s" : "") + '</span><button class="ic2" data-rm="' + i + '" title="Remove">✕</button></div>' + f.sheets.filter(function (s) { return s.head; }).map(function (s) { return '<div class="fs"><span>🗂 ' + esc(s.name) + " · " + nI(s.rows) + " rows</span>" + COLS.map(function (c) { var j = s.M[c[0]]; return j != null ? '<span class="ok2" title="' + esc(s.head[j]) + '">✓ ' + esc(c[1]) + "</span>" : '<span class="' + (c[0] === "im" || c[0] === "ship" ? "rd" : "warn2") + '" style="font-size:12px">✗ ' + esc(c[1]) + "</span>"; }).join(" ") + "</div>"; }).join("") + (f.part.X.length ? '<div class="mut" style="font-size:12px;margin-top:4px">Other columns kept: ' + f.part.X.map(function (x) { return esc(x.name) + (x.full ? " (too many values, left out)" : ""); }).join(", ") + "</div>" : "") + "</div>"; }).join("") : '<div class="help">No file yet. Tip: a 400 MB file takes about a minute on a computer; on a phone keep the app open while it reads.</div>') +
        '<div class="bar2"><button class="btn pri" id="addf">＋ Add Excel / CSV</button>' + (F.length ? '<span class="mut">' + nI(rowsAll) + " rows in " + F.length + " file" + (F.length > 1 ? "s" : "") + "</span>" : "") + "</div>", "w6") +
      box("⏳ 2 · Ageing bands & settings", "Change any time later from ⚙️ on the dashboard; the file isn't read again.", settingsHtml(), "w6") + "</div>" +
      '<div class="go"><button class="btn pri big" id="go"' + (F.length ? "" : " disabled") + '>📊 Make the dashboard</button><button class="btn sec" id="smp">🧪 Try with sample data</button></div>';
    var on = function (id, fn) { var e = $(id); if (e) e.onclick = fn; };
    bindMode(); on("back", function () { results(); }); on("addf", addFiles); on("go", run); on("smp", sample);
    [].forEach.call(VIEW.querySelectorAll("[data-rm]"), function (b) { b.onclick = function () { ST.files.splice(+b.dataset.rm, 1); setup(); }; });
    bindSettings(VIEW, false);
  }
  function settingsHtml() {
    var PRE = [["Standard", [30, 60, 90, 180]], ["Fine", [15, 30, 45, 60, 90, 120, 180, 365]], ["Weekly", [7, 14, 21, 30, 45, 60, 90]], ["Quarterly", [90, 180, 270, 365]]];
    return '<label class="lb">Band upper limits in days (comma separated)</label><input class="tx" id="cbd" value="' + esc(oiBands(CFG.bands).lim.join(", ")) + '" inputmode="numeric"><div class="mut" id="cbp" style="margin-top:4px">' + esc(bandTxt(CFG.bands)) + ' + “No date / date issue”</div><div class="ex" style="margin-top:6px">' + PRE.map(function (p) { return '<button data-pre="' + p[1].join(",") + '">' + p[0] + ": " + p[1].join(", ") + "</button>"; }).join("") + "</div>" +
      '<div class="g2"><div><label class="lb">Stock age is counted up to</label><select id="cam"><option value="today"' + (CFG.asMode === "today" ? " selected" : "") + '>Today (' + esc(oiDayLab(oiToday())) + ')</option><option value="file"' + (CFG.asMode === "file" ? " selected" : "") + '>The latest date in the file</option><option value="date"' + (CFG.asMode === "date" ? " selected" : "") + '>A date I choose</option></select></div><div><label class="lb">Date</label><input type="date" id="cad" value="' + esc(CFG.asDate || "") + '"' + (CFG.asMode === "date" ? "" : " disabled") + '></div>' +
      '<div><label class="lb">“Old stock” means in stock for more than</label><input id="cold" type="number" min="1" max="2000" value="' + CFG.old + '"></div><div><label class="lb">Repeated IMEIs</label><select id="cdu"><option value="1"' + (CFG.dedupe ? " selected" : "") + '>Count each IMEI once</option><option value="0"' + (CFG.dedupe ? "" : " selected") + ">Count every row</option></select></div></div>" +
      '<div class="mut" style="font-size:12px;margin-top:8px">In stock: age = as-of date − factory shipping date. Activated: days to activate = activation date − factory shipping date. A repeated IMEI keeps its activated row (else its first row).</div>';
  }
  function bindSettings(root, live) {
    var g = function (id) { return root.querySelector("#" + id); };
    var keep = function () { var L = String(g("cbd").value).split(/[^\d]+/).filter(Boolean).map(Number); CFG.bands = oiBands(L).lim; g("cbp").textContent = bandTxt(CFG.bands) + " + “No date / date issue”"; CFG.asMode = g("cam").value; g("cad").disabled = CFG.asMode !== "date"; CFG.asDate = g("cad").value; CFG.old = Math.max(1, Math.min(2000, +g("cold").value || 90)); CFG.dedupe = g("cdu").value === "1"; ls("oi-cfg", CFG); };
    ["cbd", "cam", "cad", "cold", "cdu"].forEach(function (id) { g(id).onchange = keep; });
    [].forEach.call(root.querySelectorAll("[data-pre]"), function (b) { b.onclick = function () { g("cbd").value = b.dataset.pre.split(",").join(", "); keep(); }; });
    return keep;
  }
  function addFiles() {
    var i = document.createElement("input"); i.type = "file"; i.accept = ".xlsx,.xlsm,.csv,.tsv,.txt,.xls"; i.multiple = true;
    i.onchange = function () { var L = [].slice.call(i.files); L.reduce(function (p, f) { return p.then(function () { return readOne(f).then(function (d) { if (!d.part.n) toast("No IMEI rows found in " + f.name + " (the header row needs an “IMEI” column)"); else ST.files.push(d); }); }); }, Promise.resolve()).then(function () { busy(""); setup(); }, function (e) { busy(""); setup(); sheet0("Couldn't read the file", esc(e && e.message || e)); }); };
    i.click();
  }
  function readOne(f) {
    if (/\.xls$/i.test(f.name)) {
      if (f.size > 120 * 1048576) return Promise.reject(new Error(f.name + " is an old .xls file over 120 MB. Open it in Excel and save it as .xlsx or .csv — those can be up to 400 MB."));
      return lgLib("/vendor/xlsx.full.min.js", function () { return window.XLSX; }).then(function () { busy("Opening the old .xls…", 0.1); return f.arrayBuffer(); }).then(function (buf) { var wb = XLSX.read(buf, { type: "array" }), csv = wb.SheetNames.map(function (sn) { return XLSX.utils.sheet_to_csv(wb.Sheets[sn], { rawNumbers: true }); }).join("\n"); return OIR.read(new File([csv], f.name.replace(/\.xls$/i, ".csv"))).then(function (d) { return { name: f.name, size: f.size, part: d.part, sheets: d.sheets }; }); });
    }
    var t0 = Date.now();
    return OIR.read(f, function (done, total, rows) { busy("Reading " + f.name + " · " + nI(rows) + " IMEIs", done / (total || 1)); }).then(function (d) { return { name: f.name, size: f.size, part: d.part, sheets: d.sheets, secs: (Date.now() - t0) / 1000 }; });
  }
  function sample() { busy("Making a sample file…", 0.1); setTimeout(function () { var csv = OISAMPLE.make(36000), f = new File([csv], "sample_online_imeis.csv"); readOne(f).then(function (d) { ST.files = [d]; ST.sample = true; run(); }, function (e) { busy(""); toast(String(e && e.message || e)); }); }, 30); }
  function run() {
    if (!ST.files.length) return toast("Add the online IMEI file first");
    var t0 = Date.now(); busy("Joining the files…", 0.2);
    tick().then(function () {
      var R = OIE.build(ST.files, CFG, function (t) { busy(t, 0.5); }); R.secsRead = ST.files.reduce(function (a, f) { return a + (f.secs || 0); }, 0);
      ST.R = R; ST.F = {}; ST.tab = "ov"; ST.ai = null; ST.chat = []; ST.page = 0; ST.q = ""; ST.cmp = { d: "ser", v: [] };
      busy("Working out the ageing…", 0.8); return tick().then(function () { prepAll(); R.secs = (Date.now() - t0) / 1000; busy(""); results(); api({ action: "tl-use", tool: "onlimei", kind: "acts" }); });
    }).catch(function (e) { busy(""); sheet0("The analysis stopped", esc(e && e.message || e)); });
  }
  function prepAll() { var R = ST.R; OIE.dedupe(R, CFG.dedupe); OIE.prep(R, { asOf: cfgAsOf(R), bands: CFG.bands, old: CFG.old }); var ms = new Map(); for (var i = 0; i < R.N; i++) { var m = R.MOD[i], s = R.SER[i], o = ms.get(m); if (!o) ms.set(m, o = new Set()); o.add(s); } ST.modSer = ms; calc(); }
  function calc() { ST.A = OIE.agg(ST.R, ST.F); ST.page = 0; ST.lst = null; }
  function setF(k, v) { ST.F[k] = v; if (k === "ser" && ST.F.mod >= 0 && v >= 0) { var o = ST.modSer.get(ST.F.mod); if (!o || !o.has(v)) ST.F.mod = -1; } calc(); results(); }
  function filtTxt() { if (ST.mode === "gx") return gFiltTxt(); var R = ST.R, D = R.dict, F = ST.F, o = []; ["ser", "mod", "cus", "plt", "sts"].forEach(function (k, i) { if (F[k] >= 0) o.push(OI_DIMS[i][1] + ": " + (D[k][F[k]] || "(blank)")); }); if (F.stc) o.push("Status: " + OI_STC[F.stc]); if (F.sm) o.push("Shipped: " + oiMonLab(F.sm)); if (F.am) o.push("Activated: " + oiMonLab(F.am)); if (F.band >= 0) o.push("Band: " + R.BD.name[F.band]); (F.x || []).forEach(function (x) { if (x && x.v >= 0) o.push(R.XA[x.i].name + ": " + R.XA[x.i].dict[x.v]); }); return o.join(" · ") || "All IMEIs"; }

  // ---------------- step 2: the dashboard ----------------
  var TABS = [["ov", "📊 Overview"], ["age", "⏳ Stock ageing"], ["act", "✅ Activation"], ["mdl", "📱 Models & series"], ["cus", "🏬 Customers & platforms"], ["hm", "🔥 Heatmaps"], ["cmp", "⚖️ Compare"], ["trd", "📈 Trends & cohorts"], ["oth", "🧩 Other columns"], ["imei", "🔎 IMEI list"], ["chk", "🧾 Data checks"], ["ai", "✨ Ask AI"]];
  function tabs() { return TABS.filter(function (t) { return t[0] !== "oth" || ST.R.XA.length; }); }
  function results() {
    if (ST.mode === "gx") return gResults();
    var R = ST.R, D = R.dict, F = ST.F, opt = function (L, v, all) { return '<option value="">' + all + "</option>" + L.map(function (o) { return '<option value="' + o[0] + '"' + (String(v) === String(o[0]) ? " selected" : "") + ">" + esc(o[1]) + "</option>"; }).join(""); };
    var dl = function (k, only) { return D[k].map(function (n, i) { return [i, n || "(blank)"]; }).filter(function (x) { return x[0] && (!only || only(x[0])); }).sort(function (a, b) { return a[1] < b[1] ? -1 : 1; }); };
    var mOnly = F.ser >= 0 ? function (m) { var o = ST.modSer.get(m); return o && o.has(F.ser); } : null;
    var A0 = ST.A, sm = R.shipMonths || (R.shipMonths = OIE.agg(R, {}).shipM.filter(Boolean));
    var sel = function (id, k, list, all) { return R.has[k] === false ? "" : '<select id="' + id + '">' + opt(list, F[k] >= 0 ? F[k] : "", all) + "</select>"; };
    VIEW.innerHTML = '<div class="fbar"><nav class="tabs0">' + tabs().map(function (t) { return '<button data-t="' + t[0] + '" class="' + (ST.tab === t[0] ? "on" : "") + '">' + t[1] + "</button>"; }).join("") + '</nav><div class="flt">' +
      sel("fser", "ser", dl("ser"), "All series") + sel("fmod", "mod", dl("mod", mOnly), "All models") + sel("fcus", "cus", dl("cus"), "All customers") + sel("fplt", "plt", dl("plt"), "All platforms") +
      '<select id="fstc">' + opt([[1, "Activated"], [2, "In stock"], [3, "Other status"]], F.stc || "", "All statuses") + '</select><select id="fsm">' + opt(sm.map(function (m) { return [m, "Shipped " + oiMonLab(m)]; }), F.sm || "", "All ship months") + '</select><select id="fbd">' + opt(R.BD.name.map(function (n, i) { return [i, n]; }), F.band >= 0 ? F.band : "", "All ageing bands") + "</select>" +
      (Object.keys(F).some(function (k) { return k === "x" ? (F.x || []).some(function (x) { return x && x.v >= 0; }) : F[k] != null && F[k] !== -1 && F[k] !== 0; }) ? '<button class="lk" id="fx">✕ Clear</button>' : "") + '<span class="sp2"></span><button class="btn pri sm" id="xl">⬇ Export</button><button class="btn ghost sm" id="cfg" title="Ageing bands & settings">⚙️</button><button class="btn ghost sm" id="new">＋ Files</button></div></div><div id="tab"></div>';
    [].forEach.call(VIEW.querySelectorAll("[data-t]"), function (b) { b.onclick = function () { ST.tab = b.dataset.t; if (ST.tab === "ai") ST.aiBox = null; results(); }; });
    var num = function (v) { return v === "" ? -1 : +v; };
    $("fser") && ($("fser").onchange = function () { setF("ser", num(this.value)); }); $("fmod") && ($("fmod").onchange = function () { setF("mod", num(this.value)); }); $("fcus") && ($("fcus").onchange = function () { setF("cus", num(this.value)); }); $("fplt") && ($("fplt").onchange = function () { setF("plt", num(this.value)); });
    $("fstc").onchange = function () { setF("stc", +this.value || 0); }; $("fsm").onchange = function () { setF("sm", +this.value || 0); }; $("fbd").onchange = function () { setF("band", num(this.value)); };
    if ($("fx")) $("fx").onclick = function () { ST.F = {}; calc(); results(); };
    $("xl").onclick = allMenu; $("new").onclick = setup; $("cfg").onclick = cfgSheet;
    XDQ.length = 0; for (var xk in XD) delete XD[xk];
    var T = $("tab"); T.innerHTML = (ST.A.T.n || ST.tab === "chk" || ST.tab === "ai" ? TABF[ST.tab]() : '<div class="bx"><div class="help w">No IMEIs match these filters. <button class="lk" data-act="clr">✕ Clear the filters</button></div></div>') + (ST.tab !== "ai" ? '<button class="aifab noexp" id="aifab">✨ Ask AI</button>' : "");
    bindTab(T);
  }
  function cfgSheet() {
    var o = sheet0("⚙️ Ageing bands & settings", settingsHtml() + '<div class="bar2"><button class="btn pri" id="capp">Apply</button></div>');
    var keep = bindSettings(o, true);
    o.querySelector("#capp").onclick = function () { keep(); o.remove(); busy("Working out the ageing again…", 0.5); setTimeout(function () { if (ST.F.band >= 0 && ST.F.band >= oiBands(CFG.bands).K) ST.F.band = -1; prepAll(); busy(""); results(); }, 30); };
  }
  var TABF = { ov: function () { return tOv(); }, age: function () { return tAge(); }, act: function () { return tAct(); }, mdl: function () { return tMdl(); }, cus: function () { return tCus(); }, hm: function () { return tHm(); }, cmp: function () { return tCmp(); }, trd: function () { return tTrd(); }, oth: function () { return tOth(); }, imei: function () { return tImei(); }, chk: function () { return tChk(); }, ai: function () { return tAi(); } };
  function bindTab(T) {
    [].forEach.call(T.querySelectorAll("[data-bxa]"), function (b) { b.onclick = function (e) { e.stopPropagation(); var id = b.dataset.bx; if (b.dataset.bxa === "ai") { ST.tab = "ai"; ST.aiBox = XD[id] || null; results(); } else boxMenu(id); }; });
    if ($("aifab")) $("aifab").onclick = function () { ST.tab = "ai"; ST.aiBox = null; results(); };
    [].forEach.call(T.querySelectorAll("[data-act]"), function (el) { el.onclick = function (e) { e.stopPropagation(); var a = el.dataset.act.split(":"), k = a[0], v = a.slice(1).join(":"); if (k === "clr") { ST.F = {}; calc(); results(); } else if (k === "ser" || k === "mod" || k === "cus" || k === "plt" || k === "sts") setF(k, +v); else if (k === "stc" || k === "sm" || k === "band" || k === "am") setF(k, +v); else if (k === "x") { var b = v.split(","); ST.F.x = ST.F.x || []; ST.F.x[+b[0]] = { i: +b[0], v: +b[1] }; calc(); results(); } else if (k === "im") imeiSheet(+v); else if (k === "tab") { ST.tab = v; results(); } else if (k === "ask") { ST.tab = "ai"; results(); ask(v); } }; });
    if ($("aib")) $("aib").onclick = aiPlan;
    if ($("iq")) { $("iq").oninput = function () { ST.q = this.value.replace(/\D/g, ""); ST.page = 0; ST.lst = null; $("ilst").innerHTML = imeiTable(); bindTab($("ilst")); }; }
    if ($("isrt")) $("isrt").onchange = function () { ST.sort = this.value; ST.page = 0; ST.lst = null; $("ilst").innerHTML = imeiTable(); bindTab($("ilst")); };
    [].forEach.call(T.querySelectorAll("[data-pg]"), function (b) { b.onclick = function () { ST.page = Math.max(0, ST.page + +b.dataset.pg); $("ilst").innerHTML = imeiTable(); bindTab($("ilst")); }; });
    if ($("icsv")) $("icsv").onclick = function () { listCsv(); };
    if ($("cmpd")) { $("cmpd").onchange = function () { ST.cmp = { d: this.value, v: [] }; results(); }; [].forEach.call(T.querySelectorAll("[data-cv]"), function (s) { s.onchange = function () { ST.cmp.v[+s.dataset.cv] = s.value === "" ? null : +s.value; results(); }; }); }
    if ($("aiclr")) $("aiclr").onclick = function () { ST.chat = []; ST.aiBox = null; results(); };
    if ($("aibx")) $("aibx").onclick = function () { ST.aiBox = null; results(); };
    if ($("aiq")) { var go = function () { var q = $("aiq").value.trim(); if (q) ask(q); }; $("aisend").onclick = go; $("aiq").onkeydown = function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); go(); } }; [].forEach.call(T.querySelectorAll("[data-q]"), function (b) { b.onclick = function () { ask(b.dataset.q); }; }); }
  }

  // ---------- more charts: stacked bars, lines, a donut, % heatmap ----------
  function bandHead() { return BDc().name.map(function (n) { return n.replace(" days", " d"); }); }
  function stackRows(L, key, act) {   // L = dims rows; key "bs" (stock) / "ba" (activated): one bar per row split by band
    var R = { BD: BDc() }, K = R.BD.K, BN = bandHead();
    xdPush({ kind: "heat", head: ["Name"].concat(BN), money: false, rows: L.map(function (x) { return [x.name].concat(x[key].slice(0, K)); }) });
    return '<div class="hbs">' + L.map(function (x) { var t = x[key].reduce(function (a, b) { return a + b; }, 0) || 1; return '<div class="hb2"' + (act ? ' data-act="' + esc(act(x)) + '"' : "") + '><div class="hbl"><span>' + esc(x.name) + "</span><b>" + nI(t) + '</b></div><div class="sgb2" style="height:14px">' + x[key].map(function (v, i) { return v ? '<i style="flex:' + v / t + " 1 0;background:" + bandC(i) + '"' + tip(x.name + " · " + R.BD.name[i] + "\n" + nI(v) + " · " + pc1(v, t)) + "></i>" : ""; }).join("") + "</div></div>"; }).join("") + '</div><div class="lgd">' + R.BD.name.map(function (n, i) { return '<span><i style="background:' + bandC(i) + '"></i>' + esc(n) + "</span>"; }).join("") + "</div>";
  }
  function line(labels, S, fmt, h) {
    xdPush({ kind: "cols", head: [""].concat(S.map(function (s) { return stripT(s.name); })), money: false, rows: labels.map(function (lb, i) { return [String(lb)].concat(S.map(function (s) { return s.v[i] == null ? "" : +s.v[i]; })); }) });
    var W = 640, H = h || 200, pl = 48, pb = 34, pt = 12, n = labels.length, mx = 0; S.forEach(function (s) { s.v.forEach(function (v) { if (v > mx) mx = v; }); }); mx = mx || 1;
    var st = Math.pow(10, Math.floor(Math.log10(mx))), top = Math.ceil(mx / st) * st; if (top / st > 6) st *= 2; var X = function (i) { return pl + (n > 1 ? i * (W - pl - 10) / (n - 1) : (W - pl) / 2); }, Y = function (v) { return H - pb - (v / top) * (H - pb - pt); };
    var o = '<svg class="cv" viewBox="0 0 ' + W + " " + H + '" role="img">';
    for (var y = 0; y <= top + 1e-9; y += st) o += '<line x1="' + pl + '" x2="' + (W - 4) + '" y1="' + Y(y) + '" y2="' + Y(y) + '" class="gr"/><text x="' + (pl - 6) + '" y="' + (Y(y) + 4) + '" class="ax" text-anchor="end">' + esc(fmt(y, 1)) + "</text>";
    S.forEach(function (s) { var d = ""; s.v.forEach(function (v, i) { if (v == null) return; d += (d ? "L" : "M") + X(i).toFixed(1) + "," + Y(v).toFixed(1); }); o += '<path d="' + d + '" fill="none" stroke="' + s.c + '" stroke-width="2.2"/>'; if (n <= 60) s.v.forEach(function (v, i) { if (v != null) o += '<g' + tip(labels[i] + " · " + s.name + "\n" + fmt(v)) + '><circle cx="' + X(i) + '" cy="' + Y(v) + '" r="7" fill="transparent"/><circle cx="' + X(i) + '" cy="' + Y(v) + '" r="2.6" fill="' + s.c + '"/></g>'; }); });
    var every = Math.ceil(n / 12); labels.forEach(function (lb, i) { if (i % every === 0 || i === n - 1) o += '<text x="' + X(i) + '" y="' + (H - pb + 15) + '" class="ax" text-anchor="middle">' + esc(String(lb).slice(0, 10)) + "</text>"; });
    o += '<line x1="' + pl + '" x2="' + (W - 4) + '" y1="' + (H - pb) + '" y2="' + (H - pb) + '" class="xl"/></svg>';
    if (S.length > 1) o += '<div class="lgd">' + S.map(function (s) { return '<span><i style="background:' + s.c + '"></i>' + esc(s.name) + "</span>"; }).join("") + "</div>";
    return o;
  }
  function donut(P, fmt) {
    var t = P.reduce(function (a, p) { return a + Math.max(0, p.v); }, 0) || 1, a0 = -Math.PI / 2, o = '<div class="dn"><svg viewBox="0 0 120 120" class="dnv">';
    xdPush({ kind: "seg", head: ["Part", "Value", "Share"], money: false, pctCol: 2, rows: P.map(function (p) { return [stripT(p.name), +p.v || 0, (p.v || 0) / t]; }) });
    P.forEach(function (p) { if (!(p.v > 0)) return; var a1 = a0 + p.v / t * Math.PI * 2, big = a1 - a0 > Math.PI ? 1 : 0, r = 54, ri = 34, c = function (a, rr) { return (60 + rr * Math.cos(a)).toFixed(2) + "," + (60 + rr * Math.sin(a)).toFixed(2); }; if (p.v >= t) o += '<g' + tip(p.name + "\n" + fmt(p.v) + " · 100%") + '><circle cx="60" cy="60" r="44" fill="none" stroke="' + p.c + '" stroke-width="20"/></g>'; else o += '<path' + tip(p.name + "\n" + fmt(p.v) + " · " + pc1(p.v, t)) + ' d="M' + c(a0, r) + "A" + r + "," + r + " 0 " + big + " 1 " + c(a1, r) + "L" + c(a1, ri) + "A" + ri + "," + ri + " 0 " + big + " 0 " + c(a0, ri) + 'Z" fill="' + p.c + '"/>'; a0 = a1; });
    return o + '</svg><div class="lgd" style="flex-direction:column;gap:6px">' + P.map(function (p) { return '<span><i style="background:' + p.c + '"></i>' + esc(p.name) + " <b>" + fmt(p.v) + "</b> <small>" + pc1(p.v, t) + "</small></span>"; }).join("") + "</div></div>";
  }
  function heatP(title, RL, CL, num, den, minN) {   // % heatmap (num / den per cell), cells with fewer than minN shown faded
    minN = minN || 1; var cl = function (p) { var c = p < 0.5 ? [220 + (251 - 220) * p * 2, 60 + (179 - 60) * p * 2, 61 + (21 - 61) * p * 2] : [251 - (251 - 43) * (p - 0.5) * 2, 179 + (182 - 179) * (p - 0.5) * 2, 21 + (115 - 21) * (p - 0.5) * 2]; return "rgb(" + c.map(Math.round).join(",") + ")"; };
    xdPush({ kind: "table", head: [title].concat(CL), rows: RL.map(function (r, i) { return [String(r)].concat(CL.map(function (_, j) { var d = den(i, j); return d ? { pct: num(i, j) / d } : ""; })); }), mcol: [] });
    return '<div class="hs"><table class="ht"><tr><th class="l">' + esc(title) + "</th>" + CL.map(function (c) { return "<th>" + esc(c) + "</th>"; }).join("") + "</tr>" + RL.map(function (r, i) { return '<tr><th class="l">' + esc(r) + "</th>" + CL.map(function (c, j) { var d = den(i, j), n = num(i, j); if (!d) return "<td>·</td>"; var p = n / d, faded = d < minN; return '<td style="background:' + cl(p) + ";color:#fff;opacity:" + (faded ? 0.45 : 1) + '"' + tip(r + " · " + c + "\n" + nI(n) + " of " + nI(d) + " · " + pc1(n, d)) + ">" + Math.round(p * 100) + "%</td>"; }).join("") + "</tr>"; }).join("") + "</table></div>";
  }
  function hist(h, HM, title) {   // days histogram with bins that fit the spread
    var mx = 0; for (var d = HM; d >= 0; d--) if (h[d]) { mx = d; break; } var w = mx <= 60 ? 5 : mx <= 180 ? 10 : mx <= 400 ? 15 : 30, L = [], V2 = [];
    for (var a = 0; a <= mx; a += w) { var s = 0; for (var k = a; k < a + w && k <= HM; k++) s += h[k]; L.push(a >= HM ? HM + "+" : a + "–" + Math.min(a + w - 1, HM)); V2.push(s); }
    return cols(L, [{ name: title, c: STKC, v: V2 }], function (v) { return nI(v); }, 200) + '<div class="mut" style="font-size:12px;margin-top:4px">Bins of ' + w + " days" + (mx >= HM ? " · the last bin holds " + HM + " days and more" : "") + "</div>";
  }
  function dimRows(L, act) {   // table rows of a dimension with every measure
    return L.map(function (x) { return [esc(x.name), V(x.n), V(x.a), V(x.s), V(x.o), P(x.a, x.n), Dv(x.sAge, x.nAge), V(x.old), P(x.old, x.s), Dv(x.sAd, x.nAd)]; });
  }
  var DIMHEAD = ["Name", "IMEIs", "Activated", "In stock", "Other", "Sell-through %", "Avg stock age", "Old stock", "Old % of stock", "Avg days to activate"];
  function dimTable(k, L, limit) { var LL = limit ? L.slice(0, limit) : L, H = DIMHEAD.slice(); H[0] = (OI_DIMS.filter(function (d) { return d[0] === k; })[0] || [0, "Name"])[1]; H[7] = "Old stock (>" + ST.R.old + " d)"; return ttable(H, dimRows(LL), 1, k[0] === "x" ? null : function (i) { return k + ":" + LL[i].k; }) + (limit && L.length > limit ? '<div class="mut" style="font-size:12px;margin-top:6px">Showing ' + limit + " of " + nI(L.length) + " — ⤓ exports all.</div>" : ""); }
  function ageKpis(A) { var T = A.T; return kpi("In stock", nI(T.s), pc1(T.s, T.n) + " of IMEIs") + kpi("Average stock age", dd(av(T.sAge, T.nAge)), "median " + A.medAge + " d · 90% within " + A.p90Age + " d") + kpi("Old stock", nI(T.old), "over " + ST.R.old + " days · " + pc1(T.old, T.s) + " of stock", T.old ? "a" : "") + kpi("Oldest stock", T.mxAge + " d", "since factory shipping"); }
  function actKpis(A) { var T = A.T, w30 = 0; for (var d = 0; d <= 30 && d <= A.HM; d++) w30 += A.ha[d]; return kpi("Activated", nI(T.a), pc1(T.a, T.n) + " sell-through") + kpi("Average days to activate", dd(av(T.sAd, T.nAd)), "median " + A.medAd + " d · 90% within " + A.p90Ad + " d") + kpi("Activated within 30 days", pc1(w30, T.nAd), nI(w30) + " IMEIs") + kpi("Slowest activation", T.mxAd + " d", "after factory shipping"); }

  // ---------- 📊 overview ----------
  function tOv() {
    var R = ST.R, A = ST.A, T = A.T, D = A.dims, NB = R.BD.NB, ser = D.ser || [], mdl = (D.mod || []).slice().sort(function (a, b) { return b.s - a.s; }), mon = A.ship.filter(function (x) { return x.k; });
    var oldest = R.BD.B[NB - 1], oldL = mdl.filter(function (x) { return x.bs[NB - 1]; }).sort(function (a, b) { return b.bs[NB - 1] - a.bs[NB - 1]; });
    return '<div class="hero2"><div><div class="lab">Sell-through (activated of all IMEIs)</div><div class="hn"><b>' + pc1(T.a, T.n) + "</b><small>" + nI(T.a) + " of " + nI(T.n) + ' IMEIs</small></div><p class="vd">' + nI(T.s) + " IMEIs are still in stock (" + pc1(T.s, T.n) + "), on average " + dd(av(T.sAge, T.nAge)) + " after factory shipping; " + nI(T.old) + " of them (" + pc1(T.old, T.s) + ") are older than " + R.old + " days. Activated IMEIs took " + dd(av(T.sAd, T.nAd)) + " on average to activate." + (T.o ? " " + nI(T.o) + " IMEIs have another status." : "") + " Age counted up to " + oiDayLab(R.asOf) + ".</p></div>" +
      '<div class="kpg">' + kpi("IMEIs", nI(T.n), R.dedupe && R.chk.dropped ? nI(R.chk.dropped) + " repeated rows not counted" : nI(R.N) + " rows read") + kpi("✅ Activated", nI(T.a), pc1(T.a, T.n)) + kpi("📦 In stock", nI(T.s), pc1(T.s, T.n), "", "Not activated yet") + kpi("⏳ Avg stock age", dd(av(T.sAge, T.nAge)), "median " + A.medAge + " d") + kpi("🔴 Old stock", nI(T.old), "> " + R.old + " days · " + pc1(T.old, T.s), T.old ? "r" : "") + kpi("⚡ Avg days to activate", dd(av(T.sAd, T.nAd)), "median " + A.medAd + " d") + kpi("Series · models", nI(ser.length) + " · " + nI((D.mod || []).length), nI((D.cus || []).length) + " customers · " + nI((D.plt || []).length) + " platforms") + kpi("Shipped", R.shipMin ? oiMonLab(oiMonKey(R.shipMin)) + " → " + oiMonLab(oiMonKey(R.shipMax)) : "—", R.secs ? "ready in " + Math.max(1, Math.round(R.secs)) + " s" : "") + "</div></div>" +
      '<div class="gd">' +
      box("🧭 Status of every IMEI", "From the IMEI status column" + (R.chk.blankStatus ? "; blank status decided by the activation date" : ""), donut([{ name: "✅ Activated", v: T.a, c: ACTC }, { name: "📦 In stock", v: T.s, c: STKC }].concat(T.o ? [{ name: "Other status", v: T.o, c: OTHC }] : []), nI), "w4") +
      box("⏳ Stock ageing", "IMEIs in stock by days since factory shipping (as of " + oiDayLab(R.asOf) + ")", seg(R.BD.name.map(function (n, i) { return { name: n, v: A.bs[i], c: bandC(i) }; }).filter(function (p, i) { return i < NB || p.v; }), nI) + '<div class="kpg" style="margin-top:12px">' + ageKpis(A) + "</div>", "w4") +
      box("⚡ Days to activate", "Activated IMEIs by days from factory shipping to activation", seg(R.BD.name.map(function (n, i) { return { name: n, v: A.ba[i], c: bandC(i) }; }).filter(function (p, i) { return i < NB || p.v; }), nI) + '<div class="kpg" style="margin-top:12px">' + actKpis(A) + "</div>", "w4") +
      box("📱 Series: activated vs in stock", "Tap a series below to filter", cols(ser.map(function (x) { return x.name; }), [{ name: "Activated", c: ACTC, v: ser.map(function (x) { return x.a; }) }, { name: "In stock", c: STKC, v: ser.map(function (x) { return x.s; }) }], function (v) { return nI(v); }) + '<div style="margin-top:8px">' + hbars(ser.map(function (x) { return { name: x.name, sub: nI(x.n) + " IMEIs · " + nI(x.s) + " in stock · avg age " + dd(av(x.sAge, x.nAge)), v: x.n ? x.a / x.n * 100 : 0, c: ACTC, act: "ser:" + x.k, tip: pc1(x.a, x.n) + " sell-through" }; }), function (v) { return (Math.round(v * 10) / 10) + "%"; }) + "</div>", "w6") +
      box("📦 Models with the most stock", "In stock now · tap to filter", hbars(mdl.filter(function (x) { return x.s; }).slice(0, 12).map(function (x) { return { name: x.name, sub: pc1(x.a, x.n) + " sell-through · avg age " + dd(av(x.sAge, x.nAge)) + " · " + nI(x.old) + " old", v: x.s, c: STKC, act: "mod:" + x.k }; }), nI) || '<div class="help">Nothing in stock.</div>', "w6") +
      (mon.length > 1 ? box("📅 By factory shipping month", "What was shipped each month and how much of it is activated now", cols(mon.map(function (m) { return oiMonLab(m.k); }), [{ name: "Activated", c: ACTC, v: mon.map(function (m) { return m.a; }) }, { name: "In stock", c: STKC, v: mon.map(function (m) { return m.s; }) }], function (v) { return nI(v); }), "w6") : "") +
      (oldL.length ? box("🔴 Oldest stock: " + oldest.name, "Models with IMEIs in the last band · tap to filter", hbars(oldL.slice(0, 10).map(function (x) { return { name: x.name, sub: pc1(x.bs[NB - 1], x.s) + " of its stock", v: x.bs[NB - 1], c: bandC(NB - 1), act: "mod:" + x.k }; }), nI), "w6") : "") +
      box("✨ AI summary & action plan", "The AI reads these numbers and writes what to do first", aiCard(), "w12 ai", "aic") + "</div>";
  }
  function aiCard() { var A = ST.ai; if (!A) return '<div class="bar2"><button class="btn pri" id="aib">✨ Write the AI analysis</button></div>'; if (A.wait) return '<div class="loading"><div class="spin"></div>The AI is reading the dashboard…</div>'; return '<div class="md">' + md(A.text) + '</div><div class="bar2"><button class="btn sec sm" id="aib">↻ Write again</button>' + (A.local ? '<span class="mut">Written from the numbers (the AI was busy)</span>' : "") + "</div>"; }

  // ---------- ⏳ stock ageing ----------
  function tAge() {
    var R = ST.R, A = ST.A, D = A.dims, NB = R.BD.NB, K = R.BD.K, CL = bandHead(), byS = function (L) { return L.filter(function (x) { return x.s; }).sort(function (a, b) { return b.s - a.s; }); };
    var hm = function (k, n, title) { var L = byS(D[k] || []).slice(0, n); return L.length ? heat(title, L.map(function (x) { return x.name; }), CL, function (i, j) { return L[i].bs[j]; }, false, "o", function (i) { return k + ":" + L[i].k; }) : ""; };
    var mon = A.ship.filter(function (x) { return x.s; });
    return '<div class="hero2"><div><div class="lab">In stock</div><div class="hn"><b>' + nI(A.T.s) + "</b><small>IMEIs, as of " + oiDayLab(R.asOf) + '</small></div><p class="vd">Stock age = as-of date − factory shipping date. Bands: ' + esc(bandTxt(R.BD.lim)) + ".</p></div><div class=\"kpg\">" + ageKpis(A) + "</div></div>" +
      '<div class="gd">' +
      box("⏳ Stock by ageing band", "Tap a band to filter everything to it", hbars(R.BD.name.map(function (n, i) { return { name: n, sub: pc1(A.bs[i], A.T.s) + " of stock", v: A.bs[i], c: bandC(i), act: "band:" + i }; }).filter(function (x, i) { return i < NB || x.v; }), nI), "w6") +
      box("📊 Histogram of stock age", "How many IMEIs have been in stock for how many days", hist(A.hs, A.HM, "IMEIs in stock"), "w6") +
      box("📱 Series × ageing band", "IMEIs in stock · tap a series to filter", hm("ser", 30, "Series"), "w6") +
      box("🧱 Ageing mix by series", "Share of each band in each series' stock", stackRows(byS(D.ser || []).slice(0, 20), "bs", function (x) { return "ser:" + x.k; }), "w6") +
      box("📱 Model × ageing band", "Top 30 models by stock · tap to filter", hm("mod", 30, "Model"), "w12") +
      box("🏬 Customer × ageing band", "IMEIs in stock", hm("cus", 25, "Customer"), "w6") +
      box("🧭 Platform × ageing band", "IMEIs in stock", hm("plt", 25, "Platform"), "w6") +
      (mon.length ? box("📅 Ageing by factory shipping month", "Stock left from each month's shipments", heat("Shipped", mon.map(function (m) { return oiMonLab(m.k); }), CL, function (i, j) { return mon[i].bs[j]; }, false, "o", function (i) { return "sm:" + mon[i].k; }), "w12") : "") +
      box("🔴 Old stock by model (> " + R.old + " days)", "Where the old stock sits · tap to filter", hbars((D.mod || []).filter(function (x) { return x.old; }).sort(function (a, b) { return b.old - a.old; }).slice(0, 15).map(function (x) { return { name: x.name, sub: pc1(x.old, x.s) + " of its stock is old · avg age " + dd(av(x.sAge, x.nAge)), v: x.old, c: "#dc3c3d", act: "mod:" + x.k }; }), nI) || '<div class="help">No old stock.</div>', "w6") +
      box("🏬 Old stock by customer", "IMEIs in stock for more than " + R.old + " days", hbars((D.cus || []).filter(function (x) { return x.old; }).sort(function (a, b) { return b.old - a.old; }).slice(0, 15).map(function (x) { return { name: x.name, sub: pc1(x.old, x.s) + " of its stock · avg age " + dd(av(x.sAge, x.nAge)), v: x.old, c: "#dc3c3d", act: "cus:" + x.k }; }), nI) || '<div class="help">No old stock.</div>', "w6") + "</div>";
  }

  // ---------- ✅ activation ----------
  function tAct() {
    var R = ST.R, A = ST.A, D = A.dims, NB = R.BD.NB, CL = bandHead(), T = A.T;
    var cum = [], s = 0, lab = []; for (var d = 0; d <= Math.min(A.HM, Math.max(30, T.mxAd)); d++) { s += A.ha[d]; if (d % 5 === 0 || d === T.mxAd) { lab.push(d + " d"); cum.push(T.nAd ? Math.round(s / T.nAd * 1000) / 10 : 0); } }
    var am = A.act, last = A.aday.slice(-120), WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    var cumT = function (L) { return L.map(function (x) { var t = x.ba.slice(0, NB).reduce(function (a, b) { return a + b; }, 0), c = 0; return [esc(x.name), V(x.a), Dv(x.sAd, x.nAd)].concat(x.ba.slice(0, NB - 1).map(function (v) { c += v; return P(c, t); })); }); };
    var ch = ["Name", "Activated", "Avg days"].concat(R.BD.B.slice(0, NB - 1).map(function (b) { return "≤ " + b.hi + " d"; }));
    var fast = (D.mod || []).filter(function (x) { return x.nAd >= 20; }).sort(function (a, b) { return a.sAd / a.nAd - b.sAd / b.nAd; });
    return '<div class="hero2"><div><div class="lab">Activated</div><div class="hn"><b>' + nI(T.a) + "</b><small>" + pc1(T.a, T.n) + ' sell-through</small></div><p class="vd">Days to activate = activation date − factory shipping date.' + (R.chk.actNoDate ? " " + nI(R.chk.actNoDate) + " activated IMEIs have no activation date (band “No date”)." : "") + "</p></div><div class=\"kpg\">" + actKpis(A) + "</div></div>" +
      '<div class="gd">' +
      box("⚡ Days to activate by band", "Activated IMEIs", hbars(R.BD.name.map(function (n, i) { return { name: n, sub: pc1(A.ba[i], T.a) + " of activated", v: A.ba[i], c: bandC(i) }; }).filter(function (x, i) { return i < NB || x.v; }), nI), "w6") +
      box("📊 Histogram of days to activate", "How long after factory shipping the IMEIs were activated", hist(A.ha, A.HM, "Activated IMEIs"), "w6") +
      box("📈 Cumulative activation curve", "% of activated IMEIs that were activated within N days of shipping", line(lab, [{ name: "% activated within N days", c: ACTC, v: cum }], function (v) { return (Math.round(v * 10) / 10) + "%"; }), "w6") +
      (am.length ? box("📅 Activations by month", "Activated IMEIs by activation month · tap to filter", cols(am.map(function (x) { return oiMonLab(x.k); }), [{ name: "Activations", c: ACTC, v: am.map(function (x) { return x.n; }) }], function (v) { return nI(v); }) + '<div class="ex" style="margin-top:6px">' + am.slice(-12).map(function (x) { return '<button data-act="am:' + x.k + '">' + oiMonLab(x.k) + " · " + nI(x.n) + "</button>"; }).join("") + "</div>", "w6") : "") +
      (last.length > 2 ? box("📆 Daily activations", "The last " + last.length + " days with activations", line(last.map(function (x) { return oiDayLab(x[0]).replace(/ \d{4}$/, ""); }), [{ name: "Activations", c: ACTC, v: last.map(function (x) { return x[1]; }) }], function (v) { return nI(v); }), "w6") : "") +
      box("🗓️ Activations by weekday", "Which days of the week phones get activated", cols(WD, [{ name: "Activations", c: ACTC, v: Array.from(A.wd) }], function (v) { return nI(v); }, 170), "w6") +
      box("📱 Series: how fast they activate", "Cumulative share activated within each band", ttable(ch, cumT((D.ser || []).filter(function (x) { return x.a; })), 1), "w12") +
      box("🏬 Customers: how fast they activate", "Cumulative share activated within each band", ttable(ch, cumT((D.cus || []).filter(function (x) { return x.a; }).slice(0, 25)), 1), "w12") +
      box("🚀 Fastest models to activate", "Average days to activate (models with 20+ activations)", hbars(fast.slice(0, 10).map(function (x) { return { name: x.name, sub: nI(x.a) + " activated · " + pc1(x.a, x.n) + " sell-through", v: x.sAd / x.nAd, c: ACTC, act: "mod:" + x.k }; }), dd), "w6") +
      box("🐢 Slowest models to activate", "Average days to activate (models with 20+ activations)", hbars(fast.slice().reverse().slice(0, 10).map(function (x) { return { name: x.name, sub: nI(x.a) + " activated · " + pc1(x.a, x.n) + " sell-through", v: x.sAd / x.nAd, c: "#f18a59", act: "mod:" + x.k }; }), dd), "w6") + "</div>";
  }

  // ---------- 📱 models & series ----------
  function tMdl() {
    var R = ST.R, A = ST.A, D = A.dims, ser = D.ser || [], mod = D.mod || [], stock = mod.filter(function (x) { return x.s; }).sort(function (a, b) { return b.s - a.s; }), tot = stock.reduce(function (a, x) { return a + x.s; }, 0), c = 0;
    var par = stock.slice(0, 20).map(function (x) { c += x.s; return { name: x.name, sub: "cumulative " + pc1(c, tot) + " of all stock", v: x.s, c: STKC, act: "mod:" + x.k }; });
    var st = mod.filter(function (x) { return x.n >= 50; }).sort(function (a, b) { return b.a / b.n - a.a / a.n; });
    var sts = D.sts || [];
    return '<div class="gd">' +
      box("📱 Product series", "Every measure per series · tap a row to filter", dimTable("ser", ser), "w12") +
      box("📱 Models", nI(mod.length) + " models · tap a row to filter", dimTable("mod", mod, 80), "w12") +
      box("📦 Stock concentration (Pareto)", "Top 20 models by stock and their cumulative share", hbars(par, nI), "w6") +
      box("🏆 Sell-through ranking", "Models with 50+ IMEIs, best first", hbars(st.slice(0, 15).map(function (x) { return { name: x.name, sub: nI(x.a) + " of " + nI(x.n), v: x.a / x.n * 100, c: ACTC, act: "mod:" + x.k, tip: pc1(x.a, x.n) }; }), function (v) { return (Math.round(v * 10) / 10) + "%"; }), "w6") +
      box("🧊 Lowest sell-through", "Models with 50+ IMEIs, lowest first", hbars(st.slice().reverse().slice(0, 15).map(function (x) { return { name: x.name, sub: nI(x.s) + " in stock · avg age " + dd(av(x.sAge, x.nAge)), v: x.a / x.n * 100, c: "#dc3c3d", act: "mod:" + x.k, tip: pc1(x.a, x.n) }; }), function (v) { return (Math.round(v * 10) / 10) + "%"; }), "w6") +
      (sts.length > 1 ? box("🏷️ IMEI status as written in the file", "Every status text and how it was counted", ttable(["Status text", "IMEIs", "Counted as"], sts.map(function (x) { var c = R.stsClass[x.k]; return [esc(x.name), V(x.n), esc(c ? OI_STC[c] : "Blank → by activation date")]; }), 1, function (i) { return "sts:" + sts[i].k; }), "w6") : "") + "</div>";
  }
  // ---------- 🏬 customers & platforms ----------
  function tCus() {
    var R = ST.R, A = ST.A, D = A.dims, cus = D.cus || [], plt = D.plt || [], P1 = OIE.pair(R, A, "cus", "plt", 20, 12), P2 = OIE.pair(R, A, "cus", "ser", 20, 12);
    return '<div class="gd">' +
      box("🏬 Shipping customers", "Every measure per customer · tap a row to filter", dimTable("cus", cus, 60), "w12") +
      box("🧭 Platforms / states", "Every measure per platform · tap a row to filter", dimTable("plt", plt, 60), "w12") +
      box("📦 Stock by customer", "IMEIs in stock", hbars(cus.filter(function (x) { return x.s; }).sort(function (a, b) { return b.s - a.s; }).slice(0, 15).map(function (x) { return { name: x.name, sub: pc1(x.a, x.n) + " sell-through · avg age " + dd(av(x.sAge, x.nAge)), v: x.s, c: STKC, act: "cus:" + x.k }; }), nI), "w6") +
      box("✅ Sell-through by customer", "Activated of all IMEIs shipped to the customer", hbars(cus.slice(0, 15).map(function (x) { return { name: x.name, sub: nI(x.a) + " of " + nI(x.n), v: x.n ? x.a / x.n * 100 : 0, c: ACTC, act: "cus:" + x.k, tip: pc1(x.a, x.n) }; }), function (v) { return (Math.round(v * 10) / 10) + "%"; }), "w6") +
      (P1.rows.length && P1.cols.length ? box("🔥 Customer × platform", "All IMEIs", heat("Customer", P1.rows.map(function (x) { return x.name; }), P1.cols.map(function (x) { return x.name; }), function (i, j) { return P1.V.n[i * P1.cols.length + j]; }, false, "b"), "w6") : "") +
      (P2.rows.length && P2.cols.length ? box("✅ Customer × series sell-through", "Activated of shipped in each cell (faded: under 30 IMEIs)", heatP("Customer", P2.rows.map(function (x) { return x.name; }), P2.cols.map(function (x) { return x.name; }), function (i, j) { return P2.V.a[i * P2.cols.length + j]; }, function (i, j) { return P2.V.n[i * P2.cols.length + j]; }, 30), "w6") : "") + "</div>";
  }
  // ---------- 🔥 heatmaps ----------
  function tHm() {
    var R = ST.R, A = ST.A, out = [], cell = function (P, f) { return function (i, j) { return P.V[f][i * P.cols.length + j]; }; }, nm = function (L) { return L.map(function (x) { return x.name; }); };
    var add = function (t, s, P, f, ramp, w) { if (P.rows.length && P.cols.length) out.push(box(t, s, heat(t.replace(/^\S+\s/, ""), nm(P.rows), nm(P.cols), cell(P, f), false, ramp), w || "w6")); };
    var addP = function (t, s, P, w) { if (P.rows.length && P.cols.length) out.push(box(t, s, heatP(t.replace(/^\S+\s/, ""), nm(P.rows), nm(P.cols), cell(P, "a"), cell(P, "n"), 30), w || "w6")); };
    add("🔥 Series × customer", "All IMEIs", OIE.pair(R, A, "ser", "cus", 15, 12), "n", "b");
    addP("✅ Series × customer sell-through", "Activated of shipped (faded: under 30)", OIE.pair(R, A, "ser", "cus", 15, 12));
    add("📦 Model × customer stock", "IMEIs in stock · top 25 models", OIE.pair(R, A, "mod", "cus", 25, 12), "s", "o", "w12");
    add("📅 Model × shipping month", "IMEIs shipped · top 25 models, last 12 months", OIE.pair(R, A, "mod", "sm", 25, 12), "n", "b", "w12");
    addP("✅ Series × shipping month sell-through", "Activated of shipped (faded: under 30)", OIE.pair(R, A, "ser", "sm", 15, 12), "w12");
    add("🔴 Platform × series old stock", "In stock for more than " + R.old + " days", OIE.pair(R, A, "plt", "ser", 15, 12), "old", "o");
    add("🧭 Series × platform", "All IMEIs", OIE.pair(R, A, "ser", "plt", 15, 12), "n", "b");
    return '<div class="gd">' + out.join("") + "</div>";
  }
  // ---------- ⚖️ compare ----------
  function tCmp() {
    var R = ST.R, A = ST.A, C = ST.cmp, NB = R.BD.NB, DS = [["ser", "Product series"], ["mod", "Model"], ["cus", "Shipping customer"], ["plt", "Platform / State"], ["sm", "Factory shipping month"]].filter(function (d) { return d[0] === "sm" || R.has[d[0]]; });
    var L = C.d === "sm" ? A.ship.filter(function (x) { return x.k; }).map(function (x) { return { k: x.k, name: oiMonLab(x.k), n: x.n, a: x.a, s: x.s, o: x.o, bs: Array.from(x.bs), ba: Array.from(x.ba), sAd: x.sAd, nAd: x.nAd, sAge: null, nAge: 0, old: null }; }) : (A.dims[C.d] || []);
    if (!C.v.filter(function (v) { return v != null; }).length) C.v = L.slice(0, 3).map(function (x) { return x.k; });
    var pick = C.v.map(function (k) { return L.filter(function (x) { return x.k === k; })[0]; }).filter(Boolean);
    var sel = '<div class="flt" style="padding:0 0 8px"><select id="cmpd">' + DS.map(function (d) { return '<option value="' + d[0] + '"' + (d[0] === C.d ? " selected" : "") + ">Compare by: " + d[1] + "</option>"; }).join("") + "</select>" + [0, 1, 2, 3].map(function (i) { return '<select data-cv="' + i + '"><option value="">— pick —</option>' + L.slice(0, 400).map(function (x) { return '<option value="' + x.k + '"' + (C.v[i] === x.k ? " selected" : "") + ">" + esc(x.name) + "</option>"; }).join("") + "</select>"; }).join("") + "</div>";
    if (!pick.length) return '<div class="bx">' + sel + '<div class="help">Nothing to compare in this filter.</div></div>';
    var met = [["IMEIs", function (x) { return V(x.n); }], ["Activated", function (x) { return V(x.a); }], ["In stock", function (x) { return V(x.s); }], ["Sell-through %", function (x) { return P(x.a, x.n); }], ["Avg stock age", function (x) { return x.sAge == null ? { h: "—", v: "" } : Dv(x.sAge, x.nAge); }], ["Old stock (>" + R.old + " d)", function (x) { return x.old == null ? { h: "—", v: "" } : V(x.old); }], ["Avg days to activate", function (x) { return Dv(x.sAd, x.nAd); }]].concat(R.BD.name.slice(0, NB).map(function (n, i) { return ["Stock " + n, function (x) { return P(x.bs[i], x.s); }]; })).concat(R.BD.name.slice(0, NB).map(function (n, i) { return ["Activated " + n, function (x) { return P(x.ba[i], x.a); }]; }));
    var PAL = ["#257de0", "#f18a59", "#6a4ce2", "#13a36b"];
    return '<div class="bx">' + sel + "</div>" + '<div class="gd">' +
      box("⚖️ Side by side", "Every measure for the picked " + esc(DS.filter(function (d) { return d[0] === C.d; })[0][1].toLowerCase()) + " values", ttable(["Measure"].concat(pick.map(function (x) { return esc(x.name); })), met.map(function (m) { return [esc(m[0])].concat(pick.map(function (x) { return m[1](x); })); }), 1), "w12") +
      box("📊 Activated vs in stock", "", cols(pick.map(function (x) { return x.name; }), [{ name: "Activated", c: ACTC, v: pick.map(function (x) { return x.a; }) }, { name: "In stock", c: STKC, v: pick.map(function (x) { return x.s; }) }], function (v) { return nI(v); }), "w6") +
      box("✅ Sell-through %", "", hbars(pick.map(function (x, i) { return { name: x.name, sub: nI(x.a) + " of " + nI(x.n), v: x.n ? x.a / x.n * 100 : 0, c: PAL[i] }; }), function (v) { return (Math.round(v * 10) / 10) + "%"; }), "w6") +
      box("⏳ Stock ageing mix", "Share of each band in the stock", stackRows(pick, "bs"), "w6") +
      box("⚡ Activation speed mix", "Share of each band in the activated IMEIs", stackRows(pick, "ba"), "w6") + "</div>";
  }
  // ---------- 📈 trends & cohorts ----------
  function tTrd() {
    var R = ST.R, A = ST.A, NB = R.BD.NB, mon = A.ship.filter(function (x) { return x.k; }), am = A.act, coh = A.coh;
    var AM = am.map(function (x) { return x.k; }).slice(-18), SMk = mon.map(function (x) { return x.k; }).slice(-18);
    var cumH = ["Shipped in", "Shipped", "Activated", "Sell-through %", "Avg days to activate"].concat(R.BD.B.slice(0, NB - 1).map(function (b) { return "Activated ≤ " + b.hi + " d"; }));
    return '<div class="gd">' +
      (mon.length ? box("📈 Sell-through by shipping month", "Share of each month's shipments that is activated now", line(mon.map(function (m) { return oiMonLab(m.k); }), [{ name: "Sell-through %", c: ACTC, v: mon.map(function (m) { return m.n ? Math.round(m.a / m.n * 1000) / 10 : 0; }) }], function (v) { return (Math.round(v * 10) / 10) + "%"; }), "w6") : "") +
      (mon.length ? box("📦 Shipments by month", "Activated and in stock", cols(mon.map(function (m) { return oiMonLab(m.k); }), [{ name: "Activated", c: ACTC, v: mon.map(function (m) { return m.a; }) }, { name: "In stock", c: STKC, v: mon.map(function (m) { return m.s; }) }], function (v) { return nI(v); }), "w6") : "") +
      (mon.length ? box("🧪 Cohorts: how fast each month's shipments activated", "Cumulative share of the month's shipments activated within each band", ttable(cumH, mon.map(function (m) { var c = 0; return [esc(oiMonLab(m.k)), V(m.n), V(m.a), P(m.a, m.n), Dv(m.sAd, m.nAd)].concat(Array.from(m.ba).slice(0, NB - 1).map(function (v) { c += v; return P(c, m.n); })); }), 1, function (i) { return "sm:" + mon[i].k; }), "w12") : "") +
      (AM.length && SMk.length ? box("🔥 Shipping month × activation month", "Activated IMEIs: shipped in (rows) and activated in (columns)", heat("Shipped ↓ / activated →", SMk.map(oiMonLab), AM.map(oiMonLab), function (i, j) { return coh.get(SMk[i] * 1000000 + AM[j]) || 0; }, false, "b"), "w12") : "") + "</div>";
  }
  // ---------- 🧩 other columns ----------
  function tOth() {
    var R = ST.R, A = ST.A;
    return '<div class="gd">' + R.XA.map(function (x, j) { var L = (A.dims["x" + j] || []); return box("🧩 " + esc(x.name), nI(x.dict.length - 1) + " different values · tap a bar to filter", hbars(L.slice(0, 12).map(function (r) { return { name: r.name, sub: nI(r.s) + " in stock · " + pc1(r.a, r.n) + " sell-through", v: r.n, c: STKC, act: "x:" + j + "," + r.k }; }), nI) + '<div style="margin-top:8px">' + ttable(["Value", "IMEIs", "Activated", "In stock", "Other", "Sell-through %", "Avg stock age", "Old stock", "Old % of stock", "Avg days to activate"], dimRows(L.slice(0, 40)), 1) + "</div>", "w6"); }).join("") + "</div>";
  }
  // ---------- 🔎 IMEI list ----------
  function tImei() {
    return '<div class="bx"><div class="bh"><div><h3>🔎 IMEI list</h3><p>' + nI(ST.A.T.n) + " IMEIs in this filter. Search by IMEI or IMEI2 (any 4+ digits), sort, tap a row for details, or download the list.</p></div></div>" +
      '<div class="smr"><span>🔎</span><input id="iq" inputmode="numeric" placeholder="IMEI or IMEI2 digits" value="' + esc(ST.q) + '"><select id="isrt" class="tx" style="width:auto;border:0"><option value="old"' + (ST.sort === "old" ? " selected" : "") + '>Oldest / slowest first</option><option value="file"' + (ST.sort === "file" ? " selected" : "") + ">File order</option></select></div><div id=\"ilst\">" + imeiTable() + '</div><div class="bar2"><button class="btn sec sm" id="icsv">⤓ Download this list (CSV)</button></div></div>';
  }
  function curList() { if (!ST.lst) ST.lst = OIE.list(ST.R, ST.A, { q: ST.q, sort: ST.sort === "old" ? "old" : "" }); return ST.lst; }
  function rowCells(R, i) { var D = R.dict, d = R.DAYS[i]; return [R.IM[i] ? String(R.IM[i]) : "(invalid)", R.IM2 && R.IM2[i] ? String(R.IM2[i]) : "", OI_STC[R.STC[i]], D.sts[R.STS[i]] || "", D.ser[R.SER[i]] || "", D.mod[R.MOD[i]] || "", D.cus[R.CUS[i]] || "", D.plt[R.PLT[i]] || "", oiDayStr(R.SHIP[i]), R.ACT[i] > 0 ? oiDayStr(R.ACT[i]) : "", d === OI_NODATE ? "" : d, R.BD.name[R.BND[i]], issues(R, i)]; }
  function issues(R, i) { var o = []; if (R.BAD[i] === 1 || R.BAD[i] === 2) o.push("invalid IMEI"); else if (R.BAD[i] === 3) o.push("not 15 digits"); else if (R.IM[i] && !oiLuhn(R.IM[i])) o.push("check digit wrong"); if (R.DUP[i]) o.push("repeated IMEI"); if (R.STC[i] === 1 && R.ACT[i] <= 0) o.push("activated, no date"); if (R.STC[i] === 2 && R.ACT[i] > 0) o.push("in stock with activation date"); if (R.ACT[i] > 0 && R.SHIP[i] > 0 && R.ACT[i] < R.SHIP[i]) o.push("activated before shipping"); if (R.SHIP[i] <= 0) o.push("no shipping date"); else if (R.STC[i] === 2 && R.DAYS[i] < 0 && R.DAYS[i] !== OI_NODATE) o.push("shipped after the as-of date"); return o.join(", "); }
  var LHEAD = ["IMEI", "IMEI2", "Status", "Status text", "Series", "Model", "Customer", "Platform", "Shipped", "Activated", "Days", "Band", "Check"];
  function imeiTable() {
    var R = ST.R, L = curList(), PS = 100, pg = ST.page, rows = L.slice(pg * PS, pg * PS + PS);
    return '<div class="tw"><table class="tb2"><tr><th>IMEI</th><th>Status</th><th>Series · model</th><th>Customer · platform</th><th>Shipped</th><th>Activated</th><th class="n">Days</th><th>Band</th></tr>' + rows.map(function (i) { var c = rowCells(R, i), w = c[12]; return '<tr class="cl" data-act="im:' + i + '"><td><b>' + esc(c[0]) + "</b>" + (c[1] ? "<small>" + esc(c[1]) + "</small>" : "") + (w ? '<small class="rd">⚠ ' + esc(w) + "</small>" : "") + "</td><td>" + (R.STC[i] === 1 ? '<span class="ok2">✅ Activated</span>' : R.STC[i] === 2 ? "📦 In stock" : esc(c[3])) + "</td><td>" + esc(c[4]) + "<small>" + esc(c[5]) + "</small></td><td>" + esc(c[6]) + "<small>" + esc(c[7]) + "</small></td><td>" + esc(c[8]) + "</td><td>" + esc(c[9]) + '</td><td class="n">' + esc(c[10]) + '</td><td><span class="bd" style="background:' + bandC(R.BND[i]) + '"></span>' + esc(c[11]) + "</td></tr>"; }).join("") + "</table></div>" + (L.length ? '<div class="pager"><span class="mut">' + nI(pg * PS + 1) + "–" + nI(Math.min(L.length, pg * PS + PS)) + " of " + nI(L.length) + '</span><button class="btn ghost sm" data-pg="-1"' + (pg ? "" : " disabled") + '>‹ Prev</button><button class="btn ghost sm" data-pg="1"' + ((pg + 1) * PS < L.length ? "" : " disabled") + ">Next ›</button></div>" : '<div class="help">No IMEI matches.</div>');
  }
  function listCsv() {
    var R = ST.R, L = curList(), q = function (v) { v = v == null ? "" : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }, X = R.X.filter(function (x) { return x.c; }), parts = ["\ufeff" + LHEAD.concat(X.map(function (x) { return x.name; })).map(q).join(",") + "\n"], buf = [];
    for (var k = 0; k < L.length; k++) { var i = L[k], c = rowCells(R, i); X.forEach(function (x) { c.push(x.dict[x.c[i]] || ""); }); buf.push(c.map(q).join(",")); if (buf.length >= 20000) { parts.push(buf.join("\n") + "\n"); buf = []; } }
    if (buf.length) parts.push(buf.join("\n") + "\n");
    download(new Blob(parts, { type: "text/csv" }), "online_IMEI_list_" + stampD() + ".csv"); toast("✅ CSV ready · " + nI(L.length) + " IMEIs");
  }
  function stampD() { return new Date(Date.now() + 19800000).toISOString().slice(0, 10); }
  function imeiSheet(i) {
    var R = ST.R, all = R.IM[i] ? OIE.find(R, R.IM[i]) : [i];
    sheet0("📱 " + (R.IM[i] ? R.IM[i] : "Row " + R.RN[i]), all.map(function (r) { var c = rowCells(R, r); return '<div class="bx" style="box-shadow:none;border:1px solid var(--line);margin-bottom:8px">' + ttable(["Field", "Value"], LHEAD.map(function (h, j) { return [esc(h), esc(c[j] === "" ? "—" : c[j])]; }).concat(R.X.filter(function (x) { return x.c; }).map(function (x) { return [esc(x.name), esc(x.dict[x.c[r]] || "—")]; })).concat([["File · row", esc(R.files[R.FI[r]].name + " · row " + R.RN[r])], ["Counted", R.USE[r] ? "Yes" : "No — repeated row"]]), 9) + "</div>"; }).join("") + '<div class="bar2"><button class="btn sec sm" data-ask="1">✨ Ask AI about this IMEI</button></div>', true);
    var b = document.querySelector("[data-ask]"); if (b) b.onclick = function () { var o = document.querySelector(".ov2"); if (o) o.remove(); ST.tab = "ai"; results(); ask("Explain IMEI " + R.IM[i] + ": its status, ageing and anything unusual"); };
  }
  // ---------- 🧾 data checks ----------
  function tChk() {
    var R = ST.R, C = R.chk, N = R.N;
    var L = [["Repeated IMEIs", C.dupImeis, "IMEIs that appear on more than one row (" + nI(C.dupRows) + " extra rows). " + (R.dedupe ? "Each is counted once (its activated row, else the first)." : "Every row is counted (⚙️ to change)."), "dup"],
      ["IMEI not valid", C.invalid + C.sci, "Not a number" + (C.sci ? " (" + nI(C.sci) + " shown in Excel as 8.6E+14 — format the column as text before saving)" : ""), "inv"],
      ["IMEI not 15 digits", C.wrongLen, "14, 16 or 17 digits", "len"], ["IMEI check digit wrong", C.luhn, "15 digits, but the last digit doesn't pass the IMEI (Luhn) check — likely a typing mistake", "luhn"],
      ["Activated, but no activation date", C.actNoDate, "Counted as activated, band “No date”", "and"], ["In stock, but an activation date is filled", C.stockWithDate, "Status says in stock; counted as in stock", "swd"],
      ["Activated before factory shipping", C.actBeforeShip, "Activation date earlier than the shipping date — band “No date / date issue”", "abs"], ["No factory shipping date", C.noShip, "Age can't be worked out — band “No date / date issue”", "nos"],
      ["Shipped after the as-of date", C.future || 0, "In stock with a shipping date after " + oiDayLab(R.asOf), "fut"], ["Blank IMEI status", C.blankStatus, "Decided by the activation date (date → activated, none → in stock)", "bls"],
      ["Other status", C.otherStatus, "Neither activated nor in stock (see Models & series → IMEI status)", "oth"], ["Dates that couldn't be read", R.dateBad.ship + R.dateBad.act, nI(R.dateBad.ship) + " shipping, " + nI(R.dateBad.act) + " activation", "dbad"],
      ["IMEI2 same as IMEI", C.im2Same, "", "i2s"], ["IMEI2 repeated", C.im2Dup, "The same IMEI2 on more than one row", "i2d"], ["No model", C.noModel, "", "nom"], ["No series", C.noSeries, "", "nose"]];
    var miss = []; R.files.forEach(function (f) { f.sheets.filter(function (s) { return s.head; }).forEach(function (s) { COLS.forEach(function (c) { if (s.M[c[0]] == null) miss.push(f.name + " · " + s.name + ": no “" + c[1] + "” column"); }); }); });
    var eg = egRows(R);
    return '<div class="gd">' + box("🧾 Data checks", nI(N) + " rows read from " + R.files.length + " file" + (R.files.length > 1 ? "s" : "") + " · " + nI(ST.A ? ST.A.T.n : 0) + " IMEIs in the current filter. Date order seen: " + (R.order.ymd ? nI(R.order.ymd) + " yyyy/mm/dd" : "") + (R.order.dmy ? " · " + nI(R.order.dmy) + " dd/mm/yyyy" : "") + (R.order.mdy ? " · " + nI(R.order.mdy) + " mm/dd/yyyy" : ""), ttable(["Check", "Rows", "% of rows", "What it means"], L.map(function (x) { return [x[1] ? "⚠ " + esc(x[0]) : "✓ " + esc(x[0]), V(x[1]), P(x[1], N), esc(x[2])]; }), 1) + (miss.length ? '<div class="help w">' + miss.map(esc).join("<br>") + "</div>" : ""), "w12") +
      box("🔍 Examples", "Up to 30 rows per check (file row number to find them in Excel)", ttable(["Check", "IMEI", "File · row", "Status", "Shipped", "Activated"], eg.map(function (e) { var i = e[1]; return [esc(e[0]), { h: '<span class="lk" data-act="im:' + i + '">' + esc(R.IM[i] ? String(R.IM[i]) : "(invalid)") + "</span>", v: R.IM[i] ? String(R.IM[i]) : "" }, esc(R.files[R.FI[i]].name + " · " + R.RN[i]), esc(R.dict.sts[R.STS[i]] || OI_STC[R.STC[i]]), esc(oiDayStr(R.SHIP[i])), esc(R.ACT[i] > 0 ? oiDayStr(R.ACT[i]) : "")]; }), 9) + (R.dateBad.eg.length ? '<div style="margin-top:8px">' + ttable(["File", "Sheet", "Row", "Column", "Value"], R.dateBad.eg.slice(0, 30).map(function (e) { return e.map(function (v) { return esc(v); }); }), 9) + "</div>" : ""), "w12") + "</div>";
  }
  function egRows(R) {
    if (R._eg && R._eg.asOf === R.asOf) return R._eg.L; var L = [], n = {}, add = function (k, i) { n[k] = (n[k] || 0) + 1; if (n[k] <= 30) L.push([k, i]); };
    for (var i = 0; i < R.N && L.length < 400; i++) { if (R.DUP[i]) add("Repeated IMEI", i); if (R.BAD[i] === 1 || R.BAD[i] === 2) add("IMEI not valid", i); else if (R.BAD[i] === 3) add("Not 15 digits", i); else if (R.IM[i] && !oiLuhn(R.IM[i])) add("Check digit wrong", i); if (R.STC[i] === 1 && R.ACT[i] <= 0) add("Activated, no date", i); if (R.STC[i] === 2 && R.ACT[i] > 0) add("In stock with activation date", i); if (R.ACT[i] > 0 && R.SHIP[i] > 0 && R.ACT[i] < R.SHIP[i]) add("Activated before shipping", i); if (R.SHIP[i] <= 0) add("No shipping date", i); }
    L.sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1]; }); R._eg = { asOf: R.asOf, L: L }; return L;
  }
  function sheet0(title, html, wide) {
    var o = document.createElement("div"); o.className = "ov2"; o.innerHTML = '<div class="sh2' + (wide ? " w" : "") + '"><div class="shh"><b>' + esc(title) + '</b><button class="ic2" data-x>✕</button></div><div class="shb">' + html + "</div></div>";
    o.onclick = function (e) { if (e.target === o || e.target.hasAttribute("data-x")) o.remove(); var a = e.target.closest && e.target.closest("[data-act]"); if (a && /^im:/.test(a.dataset.act)) { o.remove(); imeiSheet(+a.dataset.act.slice(3)); } };
    document.body.appendChild(o); return o;
  }

  // ---------- ✨ AI ----------
  function dimAi(L, n) { return (L || []).slice(0, n).map(function (x) { return { name: x.name, imeis: x.n, activated: x.a, inStock: x.s, other: x.o, sellThroughPct: x.n ? +(x.a / x.n * 100).toFixed(1) : 0, avgStockAgeDays: x.nAge ? +(x.sAge / x.nAge).toFixed(1) : null, oldStock: x.old, avgDaysToActivate: x.nAd ? +(x.sAd / x.nAd).toFixed(1) : null, stockByBand: bandObj(x.bs) }; }); }
  function bandObj(a) { var o = {}; ST.R.BD.name.forEach(function (n, i) { if (a[i]) o[n] = a[i]; }); return o; }
  function aiCtx(q, bx) {
    var R = ST.R, A = ST.A, T = A.T, D = A.dims, ql = String(q || "").toLowerCase(), ex = {}, cut = function (o, n) { var s = JSON.stringify(o); return s.length > n ? s.slice(0, n) : s; };
    var base = { about: "vivo India online IMEI data: every IMEI shipped from the factory to online customers (e-commerce, B2B). Status: Activated (sold to a consumer and switched on) or In stock (not activated yet). Stock age = as-of date (" + oiDayStr(R.asOf) + ") − factory shipping date. Days to activate = activation date − factory shipping date. Old stock = in stock more than " + R.old + " days. Sell-through % = activated / all IMEIs.",
      filters: filtTxt(), bands: R.BD.name, totals: { imeis: T.n, activated: T.a, inStock: T.s, otherStatus: T.o, sellThroughPct: +(T.a / (T.n || 1) * 100).toFixed(1), avgStockAgeDays: +(T.sAge / (T.nAge || 1)).toFixed(1), medianStockAge: A.medAge, p90StockAge: A.p90Age, oldestStockDays: T.mxAge, oldStock: T.old, avgDaysToActivate: +(T.sAd / (T.nAd || 1)).toFixed(1), medianDaysToActivate: A.medAd, p90DaysToActivate: A.p90Ad },
      stockByBand: bandObj(A.bs), activatedByBand: bandObj(A.ba), series: dimAi(D.ser, 20), models: dimAi((D.mod || []).slice().sort(function (a, b) { return b.s - a.s; }), 30), customers: dimAi(D.cus, 15), platforms: dimAi(D.plt, 12),
      shipMonths: A.ship.filter(function (x) { return x.k; }).map(function (m) { return { month: oiMonLab(m.k), shipped: m.n, activated: m.a, inStock: m.s, sellThroughPct: m.n ? +(m.a / m.n * 100).toFixed(1) : 0 }; }),
      activationMonths: A.act.map(function (x) { return { month: oiMonLab(x.k), activations: x.n }; }),
      dataChecks: Object.assign({ rowsRead: R.N, repeatedRowsNotCounted: R.chk.dropped }, R.chk), otherColumns: R.XA.map(function (x, j) { return { column: x.name, top: dimAi(D["x" + j], 8) }; }) };
    var named = function (L, key) { return (L || []).filter(function (x) { return x.name && x.name.length > 2 && ql.indexOf(x.name.toLowerCase()) >= 0; }).slice(0, 5); };
    var nm = named(D.mod), nc = named(D.cus), ns = named(D.ser), np = named(D.plt);
    if (nm.length) ex.modelsAsked = dimAi(nm, 5); if (nc.length) ex.customersAsked = dimAi(nc, 5); if (ns.length) ex.seriesAsked = dimAi(ns, 5); if (np.length) ex.platformsAsked = dimAi(np, 5);
    var ims = (String(q || "").match(/\d{14,17}/g) || []).slice(0, 5);
    if (ims.length) ex.imeis = ims.map(function (s) { var rows = OIE.find(R, +s); if (!rows.length) return { imei: s, found: "not in the file" }; return { imei: s, rows: rows.map(function (i) { var c = rowCells(R, i); var o = {}; LHEAD.forEach(function (h, j) { o[h] = c[j]; }); return o; }) }; });
    if (bx && bx.tables) ex.tableAskedAbout = { title: bx.title, note: bx.sub, tables: bx.tables.map(function (t) { return { head: t.head, rows: t.rows.slice(0, 40).map(function (r) { return r.map(function (v) { return v && typeof v === "object" && "pct" in v ? (v.pct * 100).toFixed(1) + "%" : typeof v === "number" ? Math.round(v * 100) / 100 : v; }); }) }; }) };
    var exs = Object.keys(ex).length ? cut(ex, 14000) : "";
    return cut(base, 30000 - exs.length) + (exs ? "\nFOR THIS QUESTION: " + exs : "");
  }
  function localPlan() {
    var R = ST.R, A = ST.A, T = A.T, D = A.dims, mo = (D.mod || []).filter(function (x) { return x.old; }).sort(function (a, b) { return b.old - a.old; }).slice(0, 4), cu = (D.cus || []).filter(function (x) { return x.old; }).sort(function (a, b) { return b.old - a.old; }).slice(0, 3);
    return "**Summary:** " + pc1(T.a, T.n) + " of " + nI(T.n) + " online IMEIs are activated; " + nI(T.s) + " are in stock with an average age of " + dd(av(T.sAge, T.nAge)) + ", and " + nI(T.old) + " (" + pc1(T.old, T.s) + ") are older than " + R.old + " days.\n\n**Old stock sits in these models**\n" + mo.map(function (x) { return "- " + x.name + ": " + nI(x.old) + " old of " + nI(x.s) + " in stock"; }).join("\n") + "\n\n**And with these customers**\n" + cu.map(function (x) { return "- " + x.name + ": " + nI(x.old) + " old · " + pc1(x.a, x.n) + " sell-through"; }).join("\n") +
      "\n\n**Action plan**\n1. Share the old-stock IMEI list (🔎 IMEI list → Oldest first → ⤓) with each customer and agree a liquidation plan or offer.\n2. Slow shipments to customers and models with low sell-through until their stock comes down.\n3. Fix the data issues in 🧾 Data checks before using the numbers for payouts.";
  }
  function aiPlan() {
    ST.ai = { wait: 1 }; if ($("aic")) $("aic").innerHTML = '<div class="bh"><div><h3>✨ AI summary & action plan</h3></div></div>' + aiCard();
    api({ action: "ai-ask", question: "You are vivo India's Business Innovation analyst. From this online IMEI analysis, write for vivo management: 1) a 2-sentence summary with sell-through %, stock in hand and its average age, 2) the key findings on stock ageing (which bands, series, models, customers and platforms hold the old stock), 3) activation speed findings (fastest / slowest series and models, shipping-month cohorts), 4) risks and unusual patterns, including data issues, 5) a numbered action plan with owners (sales, online channel team, supply planning). Short bullet points, Indian number format, only numbers from the data.", context: aiCtx("summary action plan"), history: [], ctxMax: 36000 })
      .then(function (r) { ST.ai = r && r.ok && r.text ? { text: r.text } : { text: localPlan(), local: 1 }; }, function () { ST.ai = { text: localPlan(), local: 1 }; })
      .then(function () { if (ST.tab === "ov") results(); });
  }
  function tAi() {
    var A = ST.A, D = A.dims, m0 = (D.mod || []).filter(function (x) { return x.old; }).sort(function (a, b) { return b.old - a.old; })[0], c0 = (D.cus || [])[0];
    var Q = ["Write a management summary of this online stock and activation data", "Which models and customers hold the oldest stock, and what should we do?", "Compare the series by sell-through and stock ageing", "Which shipping months are activating slowly?", m0 ? "Why is " + m0.name + " stock ageing? What should we do?" : "", c0 ? "How is " + c0.name + " doing on sell-through and stock?" : "", "Which platforms have the most old stock?", "Are there data issues I should fix before using these numbers?", "Make an action plan to reduce stock older than " + ST.R.old + " days"].filter(Boolean);
    var bx = ST.aiBox;
    return '<div class="bx ai"><div class="bh"><div><h3>✨ Ask AI about this data</h3><p>Ask about any series, model, customer, platform, ageing band, month or IMEI (type the 15 digits). The AI sees the totals, every band, the splits and — for your question — the matching rows. The current filters apply.</p></div></div>' + (bx ? '<div class="help">📌 Asking about: <b>' + esc(bx.title) + '</b> <button class="lk" id="aibx">✕ not this table</button></div>' : "") + '<div id="aih">' + ST.chat.map(function (m) { return '<div class="msg ' + m.role + '">' + (m.role === "user" ? esc(m.content) : md(m.content)) + "</div>"; }).join("") + (ST.chatWait ? '<div class="msg assistant"><span class="dots">Thinking</span></div>' : "") + '</div><div class="ex">' + (bx ? ["Explain this table: what stands out?", "Which rows here need action first, and why?", "Turn this table into 3 findings for management"] : Q).map(function (q) { return '<button data-q="' + esc(q) + '">' + esc(q) + "</button>"; }).join("") + '</div><div class="smr"><input id="aiq" placeholder="Ask anything about these IMEIs…"><button class="btn pri sm" id="aisend">Send</button>' + (ST.chat.length ? '<button class="btn ghost sm" id="aiclr">Clear</button>' : "") + "</div></div>";
  }
  function ask(q) {
    if (ST.chatWait) return; var bx = ST.aiBox || null; ST.chat.push({ role: "user", content: q }); ST.chatWait = 1; if (ST.tab === "ai") results();
    var hist = []; for (var i = 0; i + 1 < ST.chat.length - 1; i++) if (ST.chat[i].role === "user" && ST.chat[i + 1].role === "assistant") hist.push({ q: ST.chat[i].content, a: ST.chat[i + 1].content });
    api({ action: "ai-ask", question: "You are vivo India's BI analyst for online sales (IMEIs shipped to online customers, their activation and the stock still unsold). Answer using only the data given. Be concrete and short, use bullet points and Indian number format. If the data doesn't show something, say so.\n\nQuestion: " + q, context: aiCtx(q, bx), history: hist.slice(-5), ctxMax: 36000 })
      .then(function (r) { ST.chat.push({ role: "assistant", content: r && r.ok && r.text ? r.text : (r && r.error) || "The AI is busy — try again in a minute." }); }, function () { ST.chat.push({ role: "assistant", content: "No connection — try again." }); })
      .then(function () { ST.chatWait = 0; if (ST.tab === "ai") { results(); var h = $("aih"); if (h && h.lastElementChild) h.lastElementChild.scrollIntoView({ block: "nearest" }); } });
  }
  function md(t) { return esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/^#{1,4}\s*(.+)$/gm, "<b>$1</b>").replace(/^\s*[-•]\s+(.+)$/gm, "<span class=\"li\">• $1</span>").replace(/\n/g, "<br>"); }

  window.__pageBack = function () { var o = document.querySelector(".ov2"); if (o) { o.remove(); return true; } if ((ST.mode === "gx" ? ST.GA : ST.R) && !$("tab")) { results(); return true; } return false; };
  api({ action: "tl-use", tool: "onlimei" });
  setup();
