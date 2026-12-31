  // ================= 📗 the formula-driven Excel for any table: Cube (grouped rows) + SUMIFS dashboard that follows filter cells, Settings for as-of / bands, analysis sheets, raw rows =================
  function gBook(withRaw, tabsX) {
    var G = ST.G, PL = ST.GP, N = G.N, col = PFXL.col, F = function (f, v, s) { return { f: f, v: v, s: s }; }, T_ = function (v, s) { return { v: v, s: s || XS.text }; }, A0 = GXE.agg(G, PL, {}), UNKN = "No date / date issue";
    var ageOn = G.ageOn, hasEnd = ageOn && PL.age.end >= 0, MS = PL.meas.slice(0, 6), nM = MS.length, d1 = PL.d1 >= 0 ? gC(PL.d1).a : null, MK = GXE.monTab(G), BD = G.BD, NB = BD.NB, asOf = G.asOf, old = G.old;
    var nameOf = function (c, v) { return v === 1e9 ? "(more values)" : v ? String(c.dict[v]) : "(blank)"; };
    // ---- 1. the Cube: fewer group columns if the combinations don't fit in one sheet ----
    var cr, nD = Math.min(5, PL.dims.length), S = ageOn ? gC(PL.age.start).a : null;
    for (;;) {
      var map = new Map(); cr = []; var DC = PL.dims.slice(0, nD).map(function (ci) { return gC(ci); });
      for (var i = 0; i < N; i++) {
        var key = "", e; for (var j = 0; j < nD; j++) key += DC[j].a[i] + "|"; var m1 = d1 ? MK(d1[i]) : 0; key += m1 + "|";
        var cls = 0, sd = 0, du = null; if (ageOn) { var dv = G.DAYS[i]; if (G.OPEN[i]) { cls = 1; sd = S[i]; } else if (dv !== OI_NODATE) { cls = 2; du = dv; } else cls = 3; key += cls + "|" + (cls === 1 ? sd : cls === 2 ? du : ""); }
        e = map.get(key); if (!e) { e = { d: DC.map(function (c) { return nameOf(c, c.a[i]); }), m: m1, cls: cls, sd: sd, du: du, n: 0, s: new Float64Array(nM) }; map.set(key, e); cr.push(e); }
        e.n++; for (var q = 0; q < nM; q++) { var x = gC(MS[q]).a[i]; if (x === x) e.s[q] += x; }
        if (cr.length > 1040000) break;
      }
      if (cr.length <= 1040000) break; if (!nD) throw new Error("This file has too many different dates and values for one Excel sheet. Filter it and export again."); nD--;
    }
    var CN = cr.length, L1 = CN + 1, CLS = ["", "Open", "Closed", "No date"];
    var bandOf = function (d) { if (d == null || d < 0) return UNKN; for (var k = 0; k < BD.lim.length; k++) if (d <= BD.lim[k]) return BD.name[k]; return BD.name[NB - 1]; };
    cr.forEach(function (e) { e.dd = e.cls === 1 ? asOf - e.sd : e.cls === 2 ? e.du : null; e.bd = bandOf(e.dd); e.old = e.cls === 1 && e.dd != null && e.dd > old ? e.n : 0; e.dn = e.dd == null || e.dd < 0 ? 0 : e.dd * e.n; e.on = e.dd == null || e.dd < 0 ? 0 : e.n; });
    // column letters
    var c = 0, CO = { d: [] }; for (var j2 = 0; j2 < nD; j2++) CO.d.push(col(c++)); if (ageOn) { CO.cls = col(c++); CO.sd = col(c++); CO.du = col(c++); } CO.m = col(c++); CO.n = col(c++); CO.s = MS.map(function () { return col(c++); }); if (ageOn) { CO.days = col(c++); CO.band = col(c++); CO.old = col(c++); CO.dn = col(c++); CO.on = col(c++); }
    var NCOL = c, CR = function (cl) { return "Cube!$" + cl + "$2:$" + cl + "$" + L1; };
    var head = PL.dims.slice(0, nD).map(function (ci) { return gC(ci).name; }).concat(ageOn ? ["Open / closed", "Start date (" + gC(PL.age.start).name + ")", "Days to close"] : []).concat([d1 ? "Month of " + gC(PL.d1).name + " (yyyymm)" : "Month", "Rows"]).concat(MS.map(function (m) { return "Σ " + gC(m).name; })).concat(ageOn ? ["Days", "Band", "Old (rows)", "Days × rows", "Rows with days"] : []);
    var CUBE = { name: "Cube", n: CN + 1, widths: head.map(function (h) { return Math.min(28, Math.max(10, h.length + 2)); }), freeze: [1, 0], filter: "A1:" + col(NCOL - 1) + L1, tab: "9AA3BD", row: function (r) {
      if (r === 0) return head.map(function (h) { return { v: h, s: XS.head }; });
      var e = cr[r - 1], n = r + 1, o = e.d.slice();
      if (ageOn) o.push(CLS[e.cls], e.cls === 1 && e.sd > 0 ? { v: e.sd + 25569, s: XS.date } : null, e.cls === 2 ? e.du : null);
      o.push(e.m || 0, e.n); for (var q = 0; q < nM; q++) o.push(Math.round(e.s[q] * 1e6) / 1e6);
      if (ageOn) { var C1 = CO.cls + n, D1 = CO.days + n;
        o.push(F('IF(' + C1 + '="Open",IF(' + CO.sd + n + '="","",Settings!$C$4-' + CO.sd + n + '),IF(' + C1 + '="Closed",IF(' + CO.du + n + '="","",' + CO.du + n + '),""))', e.dd == null ? "" : e.dd),
          F('IF(' + D1 + '="","' + UNKN + '",IF(' + D1 + '<0,"' + UNKN + '",LOOKUP(' + D1 + ',Settings!$B$9:$B$' + (8 + NB) + ',Settings!$D$9:$D$' + (8 + NB) + ')))', e.bd),
          F('IF(' + C1 + '="Open",IF(' + D1 + '="",0,IF(' + D1 + '>Settings!$C$5,' + CO.n + n + ',0)),0)', e.old), F('IF(' + D1 + '="",0,IF(' + D1 + '<0,0,' + D1 + '*' + CO.n + n + '))', e.dn), F('IF(' + D1 + '="",0,IF(' + D1 + '<0,0,' + CO.n + n + '))', e.on)); }
      return o;
    } };
    // ---- 2. Settings ----
    var SET = { name: "Settings", widths: [14, 14, 18, 26, 70], grid: false, tab: "FBB315", rows: [[T_("⚙️ Settings — change the yellow cells; the whole workbook recalculates", XS.title)], [T_(ageOn ? "Age = (" + (hasEnd ? "“" + gC(PL.age.end).name + "”, or the as-of date when it is blank" : "the as-of date") + ") − “" + gC(PL.age.start).name + "”." : "No date column is used for ageing in this file.", XS.sub)], [],
      [null, T_("As-of date", XS.bold), { v: asOf + 25569, s: XS.dateIn }, T_("open rows are aged up to this date", XS.sub)], [null, T_("Old above (days)", XS.bold), { v: old, s: XS.input }, T_("“Old” = open for more than this many days", XS.sub)], [], [T_("Ageing bands: change the “Up to” numbers (keep them rising). To add or remove a band, change the bands in the app and export again.", XS.sub)], ["Band", "From (days)", "Up to (days)", "Band name"].map(function (h) { return T_(h, XS.head); })] };
    BD.B.forEach(function (b, k) { var n = 9 + k; SET.rows.push([{ v: k + 1, s: XS.int }, k ? F("C" + (n - 1) + "+1", b.lo, XS.int) : { v: 0, s: XS.int }, k < NB - 1 ? { v: b.hi, s: XS.input } : T_("and more", XS.sub), F('IF(C' + n + '="and more",B' + n + '&"+ days",B' + n + '&"–"&C' + n + '&" days")', b.name, XS.bold)]); });
    SET.rows.push([{ v: NB + 1, s: XS.int }, null, null, T_(UNKN, XS.bold)]);
    var BNREF = function (k) { return k < NB ? "Settings!$D$" + (9 + k) : '"' + UNKN + '"'; };
    // ---- 3. Lists + Dashboard ----
    var nF = Math.min(4, nD), lists = PL.dims.slice(0, nF).map(function (ci, j) { return [gC(ci).name, ["All"].concat((A0.dims[j] || []).map(function (x) { return x.name; }).sort())]; });
    var LMAX = Math.max.apply(null, [1].concat(lists.map(function (x) { return x[1].length; }))), LST = { name: "Lists", n: LMAX + 1, widths: lists.map(function () { return 26; }), tab: "9AA3BD", row: function (r) { return lists.map(function (x) { return r === 0 ? T_(x[0], XS.head) : x[1][r - 1] != null ? T_(x[1][r - 1]) : null; }); } };
    var DB = { name: "Dashboard", rows: [], widths: [2, 28, 16, 14, 14, 14, 14, 16, 16, 4], grid: false, tab: "257DE0", charts: [], dv: [], merges: ["B2:I2", "B3:I3"] };
    var fcell = function (k) { return "Dashboard!$F$" + (5 + k); }, FILT = function (skip) { return CO.d.slice(0, nF).map(function (cl, k) { return k === skip ? "" : "," + CR(cl) + "," + fcell(k); }).join(""); };
    var SUM = function (cl, more, skip) { return "SUMIFS(" + CR(cl) + FILT(skip) + (more || "") + ")"; }, CLSC = function (v) { return ageOn ? "," + CR(CO.cls) + ',"' + v + '"' : ""; };
    var put = function (r, cc, v) { while (DB.rows.length <= r) DB.rows.push([]); DB.rows[r][cc] = v; };
    put(1, 1, T_("📊 " + G.files.map(function (f) { return f.name; }).join(", "), XS.title)); put(2, 1, T_(nI(N) + " rows" + (ageOn ? " · age as of " + oiDayLab(asOf) + " (Settings)" : "") + " · pick filters in the yellow cells · " + stamp(), XS.sub));
    lists.forEach(function (l, k) { put(4 + k, 1, T_(l[0], XS.bold)); put(4 + k, 2, { v: "All", s: XS.input }); put(4 + k, 3, T_("← pick, or All", XS.sub)); put(4 + k, 5, F('IF(C' + (5 + k) + '="All","*",C' + (5 + k) + ')', "*", XS.sub)); DB.dv.push({ ref: "C" + (5 + k), list: "Lists!$" + col(k) + "$2:$" + col(k) + "$" + (l[1].length + 1) }); });
    var T0 = A0.T, kp = [["Rows", F(SUM(CO.n), T0.n, XS.kI)]];
    MS.slice(0, 4).forEach(function (m, q) { kp.push(["Σ " + gC(m).name, F(SUM(CO.s[q]), Math.round(T0.s[q] * 100) / 100, gMoney(m) ? XS.kM : XS.kI)]); });
    if (ageOn) { if (hasEnd) kp.push(["Open", F(SUM(CO.n, CLSC("Open")), T0.op, XS.kI)], ["Closed", F(SUM(CO.n, CLSC("Closed")), T0.cl, XS.kI)]); kp.push(["Avg age (days)", F("IFERROR(" + SUM(CO.dn, CLSC("Open")) + "/" + SUM(CO.on, CLSC("Open")) + ",0)", T0.nAge ? T0.sAge / T0.nAge : 0, XS.kI)], ["Old", F(SUM(CO.old), T0.old, XS.kI)]); if (hasEnd) kp.push(["Avg days to close", F("IFERROR(" + SUM(CO.dn, CLSC("Closed")) + "/" + SUM(CO.on, CLSC("Closed")) + ",0)", T0.nDur ? T0.sDur / T0.nDur : 0, XS.kI)]); }
    kp.slice(0, 8).forEach(function (x, k) { put(9, 2 + k, T_(x[0], XS.kLab)); put(10, 2 + k, x[1]); }); kp.slice(8).forEach(function (x, k) { put(12, 2 + k, T_(x[0], XS.kLab)); put(13, 2 + k, x[1]); });
    var r0 = kp.length > 8 ? 16 : 13, tbl = function (title, hd, rows, chart) { put(r0, 1, T_(title, XS.sec)); hd.forEach(function (h, jj) { put(r0 + 1, 1 + jj, T_(h, XS.head)); }); var first = r0 + 3; rows.forEach(function (r, ii) { r.forEach(function (v, jj) { put(r0 + 2 + ii, 1 + jj, v); }); }); if (chart) { chart.at = [10, r0, 18, r0 + Math.max(15, rows.length + 4)]; DB.charts.push(chart); } r0 = r0 + 3 + Math.max(rows.length, chart ? 13 : 0) + 1; return first; };
    if (ageOn) [["Open", hasEnd ? "⏳ Open rows by age" : "⏳ Rows by age", T0.bo, "257DE0"]].concat(hasEnd ? [["Closed", "✅ Closed rows by days to close", T0.bc, "13A36B"]] : []).forEach(function (z) {
      var fr = r0 + 3, tot = Array.prototype.reduce.call(z[2], function (a, b) { return a + b; }, 0);
      tbl(z[1], ["Band", "Rows", "Share"], BD.name.map(function (b, k) { return [k < NB ? F(BNREF(k), b, XS.bold) : T_(b, XS.bold), F(SUM(CO.n, CLSC(z[0]) + "," + CR(CO.band) + "," + (k < NB ? "B" + (fr + k) : '"' + UNKN + '"')), z[2][k], XS.int), F("IFERROR(C" + (fr + k) + "/SUM(C$" + fr + ":C$" + (fr + NB) + "),0)", tot ? z[2][k] / tot : 0, XS.pct)]; }),
        { type: "col", title: z[1].replace(/^\S+\s/, ""), cat: { ref: "Dashboard!$B$" + fr + ":$B$" + (fr + NB), cache: BD.name }, series: [{ name: "Rows", ref: "Dashboard!$C$" + fr + ":$C$" + (fr + NB), cache: Array.from(z[2]), color: z[3] }] });
    });
    PL.dims.slice(0, nF).forEach(function (ci, j) {
      var L = (A0.dims[j] || []).slice(0, 40), fs = r0 + 3, hd = [gC(ci).name, "Rows", "Share"].concat(MS.slice(0, 3).map(function (m) { return "Σ " + gC(m).name; })).concat(ageOn ? ["Open", "Avg age"] : []);
      tbl("🧱 By " + gC(ci).name, hd, L.map(function (x, k) { var n = fs + k, crit = "," + CR(CO.d[j]) + ",B" + n, r = [T_(x.name, XS.bold), F(SUM(CO.n, crit, j), x.n, XS.int), F("IFERROR(C" + n + "/$C$11,0)", T0.n ? x.n / T0.n : 0, XS.pct)]; MS.slice(0, 3).forEach(function (m, q) { r.push(F(SUM(CO.s[q], crit, j), Math.round(x.s[q] * 100) / 100, gMoney(m) ? XS.money : XS.int)); }); if (ageOn) r.push(F(SUM(CO.n, crit + CLSC("Open"), j), x.op, XS.int), F("IFERROR(" + SUM(CO.dn, crit + CLSC("Open"), j) + "/" + SUM(CO.on, crit + CLSC("Open"), j) + ",0)", x.nAge ? x.sAge / x.nAge : 0, XS.dec)); return r; }),
        L.length ? { type: L.length > 12 ? "bar" : "col", title: "Rows by " + gC(ci).name, cat: { ref: "Dashboard!$B$" + fs + ":$B$" + (fs + L.length - 1), cache: L.map(function (x) { return x.name; }) }, series: [{ name: "Rows", ref: "Dashboard!$C$" + fs + ":$C$" + (fs + L.length - 1), cache: L.map(function (x) { return x.n; }), color: GPAL[j % GPAL.length].slice(1).toUpperCase() }] } : null);
    });
    if (d1) { var ML = A0.mon.filter(function (x) { return x.k; }).slice(-48), fm = r0 + 3; tbl("📅 By month of " + gC(PL.d1).name, ["Month (yyyymm)", "Rows"].concat(MS.slice(0, 3).map(function (m) { return "Σ " + gC(m).name; })), ML.map(function (x, k) { var n = fm + k, crit = "," + CR(CO.m) + ",B" + n, r = [{ v: x.k, s: XS.bold }, F(SUM(CO.n, crit), x.n, XS.int)]; MS.slice(0, 3).forEach(function (m, q) { r.push(F(SUM(CO.s[q], crit), Math.round(x.s[q] * 100) / 100, gMoney(m) ? XS.money : XS.int)); }); return r; }), ML.length ? { type: "line", title: "Rows by month", cat: { ref: "Dashboard!$B$" + fm + ":$B$" + (fm + ML.length - 1), cache: ML.map(function (x) { return String(x.k); }) }, series: [{ name: "Rows", ref: "Dashboard!$C$" + fm + ":$C$" + (fm + ML.length - 1), cache: ML.map(function (x) { return x.n; }), color: "257DE0" }] } : null); }
    put(r0 + 1, 1, T_("How it works: every number here is a SUMIFS over the Cube sheet (" + nI(CN) + " grouped rows of " + nI(N) + ") and follows the yellow filters" + (nD < Math.min(5, PL.dims.length) ? " (only the first " + nD + " group columns fit in the Cube)" : "") + ". " + (ageOn ? "Change the as-of date, old days or band limits on Settings and everything recalculates. " : "") + "The Analysis sheets are the app's tabs as values (filter in the app: " + gFiltTxt() + ").", XS.sub));
    // ---- 4. Matrices ----
    var MX = { name: "Matrices", rows: [[T_("🔥 Matrices — follow the Dashboard filters", XS.title)], []], widths: [30], grid: false, tab: "DC3C3D", cf: [] };
    var mx = function (title, RL, CL, cellF, cellV, money) { var start = MX.rows.length + 1; MX.rows.push([T_(title, XS.sec)]); MX.rows.push([T_(title.replace(/^\S+\s/, "").split(" × ")[0], XS.head)].concat(CL.map(function (cc) { return cc.f ? F(cc.f, cc.h, XS.head) : T_(cc.h, XS.head); })).concat([T_("Total", XS.head)])); var hr = start + 1;
      RL.forEach(function (r, i) { var n = hr + 1 + i, vals = CL.map(function (cc, jj) { return +cellV(i, jj) || 0; }); MX.rows.push([T_(r.name, XS.bold)].concat(CL.map(function (cc, jj) { return F(cellF(n, col(1 + jj), hr, jj), vals[jj], money ? XS.money : XS.int); })).concat([F("SUM(B" + n + ":" + col(CL.length) + n + ")", vals.reduce(function (a, b) { return a + b; }, 0), XS.totI)])); });
      if (RL.length && CL.length) MX.cf.push({ ref: "B" + (hr + 1) + ":" + col(CL.length) + (hr + RL.length), kind: "scale", c1: "EEF5FE", c2: "1757AC" }); MX.rows.push([]); for (var k = 1; k <= CL.length + 1; k++) MX.widths[k] = 12; };
    var skip2 = function (a, b) { return CO.d.slice(0, nF).map(function (cl, k) { return k === a || k === b ? "" : "," + CR(cl) + "," + fcell(k); }).join(""); };
    for (var a = 0; a < nD; a++) for (var b = a + 1; b < nD && b < 4; b++) {
      var PP = GXE.pair(G, PL, A0, a, b, 40, 15, nM ? 0 : -1), m = PP.cols.length; if (!PP.rows.length || !m) continue;
      (function (a, b, PP, m) {
        var CL = PP.cols.map(function (x) { return { h: x.name }; });
        mx("🔥 " + gC(PL.dims[a]).name + " × " + gC(PL.dims[b]).name + " (rows)", PP.rows, CL, function (n, cc, hr) { return "SUMIFS(" + CR(CO.n) + skip2(a, b) + "," + CR(CO.d[a]) + ",$A" + n + "," + CR(CO.d[b]) + "," + cc + "$" + hr + ")"; }, function (i, jj) { return PP.V.n[i * m + jj]; });
        if (nM) mx("💰 " + gC(PL.dims[a]).name + " × " + gC(PL.dims[b]).name + " (Σ " + gC(MS[0]).name + ")", PP.rows, CL, function (n, cc, hr) { return "SUMIFS(" + CR(CO.s[0]) + skip2(a, b) + "," + CR(CO.d[a]) + ",$A" + n + "," + CR(CO.d[b]) + "," + cc + "$" + hr + ")"; }, function (i, jj) { return Math.round(PP.V.s[i * m + jj] * 100) / 100; }, gMoney(MS[0]));
      })(a, b, PP, m);
    }
    if (ageOn) PL.dims.slice(0, nD).forEach(function (ci, j) { var L = (A0.dims[j] || []).filter(function (x) { return x.op; }).sort(function (x, y) { return y.op - x.op; }).slice(0, 40); if (!L.length) return; mx("⏳ " + gC(ci).name + " × ageing band (open rows)", L, BD.name.map(function (bn, k) { return { h: bn, f: k < NB ? "Settings!$D$" + (9 + k) : null }; }), function (n, cc, hr, k) { return "SUMIFS(" + CR(CO.n) + (j < nF ? skip2(j, -1) : FILT(-1)) + "," + CR(CO.d[j]) + ",$A" + n + CLSC("Open") + "," + CR(CO.band) + "," + (k < NB ? cc + "$" + hr : '"' + UNKN + '"') + ")"; }, function (i, k) { return L[i].bo[k]; }); });
    if (d1 && nD) { var PM = GXE.pair(G, PL, A0, 0, "m", 40, 18), mm = PM.cols.length; if (PM.rows.length && mm) mx("📅 " + gC(PL.dims[0]).name + " × month (rows)", PM.rows, PM.cols.map(function (x) { return { h: x.k }; }), function (n, cc, hr) { return "SUMIFS(" + CR(CO.n) + skip2(0, -1) + "," + CR(CO.d[0]) + ",$A" + n + "," + CR(CO.m) + "," + cc + "$" + hr + ")"; }, function (i, jj) { return PM.V.n[i * mm + jj]; }); }
    // ---- 5. analysis, AI, column profile, raw rows ----
    var AN = tabsX.map(function (t, k) { var S2 = { name: ("A" + (k + 1) + " " + t.name.replace(/[^\w &]+/g, "").trim()).slice(0, 31), rows: [[T_(t.name.replace(/^\S+\s/, "") + " — the app's analysis", XS.title)], [T_("Filter in the app: " + gFiltTxt() + " · values (not linked to the filters above)", XS.sub)], []], widths: [], cf: [], charts: [], grid: false, tab: "F18A59" }; t.boxes.forEach(function (X0) { addBox(S2, X0, ""); }); return S2; });
    var AI = null; if (ST.ai && ST.ai.text || ST.chat.length) { AI = { name: "AI analysis", widths: [140], grid: false, tab: "6A4CE2", rows: [[T_("✨ AI analysis", XS.title)], [T_(gFiltTxt() + " · " + stamp(), XS.sub)], []] }; var lines = function (t) { String(t).split(/\n/).forEach(function (l) { AI.rows.push([T_(l.replace(/\*\*/g, ""), /^\s*(\*\*|#)/.test(l) ? XS.bold : XS.wrap)]); }); }; if (ST.ai && ST.ai.text) lines(ST.ai.text); ST.chat.forEach(function (mm2) { AI.rows.push([]); AI.rows.push([T_(mm2.role === "user" ? "Q:" : "AI:", XS.bold)]); lines(mm2.content); }); }
    var CK = { name: "Columns", widths: [34, 12, 10, 12, 18, 18, 16, 60], grid: false, tab: "C9561C", rows: [[T_("🧩 Every column of the file", XS.title)], [T_(nI(N) + " rows · " + G.files.map(function (f) { return f.name; }).join(", "), XS.sub)], [], ["Column", "Type", "Filled %", "Different", "Min / first", "Max / last", "Total", "Top values"].map(function (h) { return T_(h, XS.head); })] };
    G.cols.forEach(function (cc) { var p = cc.p, isD = cc.kind === "date", isN = cc.kind === "num" || cc.kind === "id"; CK.rows.push([T_(cc.name, XS.bold), T_(GX_KIND[cc.kind].replace(/^\S+\s/, "")), { v: p.fillPct, s: XS.pct }, { v: p.distinct, s: XS.int }, isD ? (p.min ? { v: p.min + 25569, s: XS.date } : null) : isN && p.filled ? { v: p.min, s: XS.dec } : null, isD ? (p.max ? { v: p.max + 25569, s: XS.date } : null) : isN && p.filled ? { v: p.max, s: XS.dec } : null, cc.kind === "num" ? { v: p.sum, s: XS.dec } : null, T_((p.top || []).slice(0, 5).map(function (x) { return x[0] + " (" + x[1] + ")"; }).join(" · "))]); });
    var RAW = [];
    if (withRaw) {
      var PER = 1000000, form = ageOn && N <= 400000, C = G.cols, nc = C.length, sIx = ageOn ? C.indexOf(gC(PL.age.start)) : -1, eIx = hasEnd ? C.indexOf(gC(PL.age.end)) : -1, H2 = C.map(function (cc) { return cc.name; }).concat(ageOn ? ["Days", "Band"] : []).concat(["File", "Row"]);
      for (var s0 = 0; s0 < N; s0 += PER) (function (s0) {
        var n = Math.min(PER, N - s0);
        RAW.push({ name: N > PER ? "Raw data " + (RAW.length + 1) : "Raw data", n: n + 1, freeze: [1, 0], filter: "A1:" + col(H2.length - 1) + (n + 1), widths: H2.map(function (h) { return Math.min(24, Math.max(9, h.length + 2)); }), tab: "1757AC", row: function (r) {
          if (r === 0) return H2.map(function (h) { return { v: h, s: XS.head }; });
          var i = s0 + r - 1, rn = r + 1, o = new Array(nc);
          for (var k = 0; k < nc; k++) { var cc = C[k], v = cc.a[i]; o[k] = cc.kind === "date" ? (v > 0 ? { v: v + 25569, s: XS.date } : v < 0 ? "(not a date)" : null) : cc.kind === "num" ? (v === v ? v : null) : cc.kind === "id" ? (v === v ? String(v) : null) : (v ? (v === 1e9 ? "(more values)" : cc.dict[v]) : null); }
          if (ageOn) { var dv = G.DAYS[i], bv = BD.name[G.BND[i]]; if (form) { var Sx = col(sIx) + rn, Ex = eIx >= 0 ? col(eIx) + rn : null, Dx = col(nc) + rn; o.push(F("IFERROR(IF(" + Sx + '="","",' + (Ex ? "IF(" + Ex + '<>"",' + Ex + "-" + Sx + ",Settings!$C$4-" + Sx + ")" : "Settings!$C$4-" + Sx) + '),"")', dv === OI_NODATE ? "" : dv), F('IF(' + Dx + '="","' + UNKN + '",IF(' + Dx + '<0,"' + UNKN + '",LOOKUP(' + Dx + ',Settings!$B$9:$B$' + (8 + NB) + ',Settings!$D$9:$D$' + (8 + NB) + ')))', bv)); } else { o.push(dv === OI_NODATE ? null : dv, bv); } }
          o.push(G.files[G.FI[i]].name, G.RN[i]); return o;
        } });
      })(s0);
    }
    return { sheets: [DB, MX].concat(ageOn ? [SET] : []).concat(AN).concat(AI ? [AI] : []).concat([CK, CUBE, LST]).concat(RAW), calc: true };
  }
