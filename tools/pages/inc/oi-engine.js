  // ================= 🧮 the engine: files → one table of IMEIs (typed arrays) → every count, ageing band, heatmap and check =================
  // Status: 1 = activated, 2 = still in stock, 3 = any other status written in the file (returned, scrapped …).
  // Days: in stock → as-of date − factory shipping date (stock ageing) · activated → activation date − factory shipping date (days to activate).
  var OI_DIMS = [["ser", "Product series"], ["mod", "Model"], ["cus", "Shipping customer"], ["plt", "Platform / State"], ["sts", "IMEI status (as written)"]];
  var OI_STC = ["", "Activated", "In stock", "Other status"];
  var OI_NODATE = -999999;
  function oiDayStr(d) { if (!d || d === OI_NODATE) return ""; var D = new Date(d * 864e5); return D.getUTCFullYear() + "-" + ("0" + (D.getUTCMonth() + 1)).slice(-2) + "-" + ("0" + D.getUTCDate()).slice(-2); }
  function oiDayLab(d) { if (!d) return ""; var D = new Date(d * 864e5); return D.getUTCDate() + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][D.getUTCMonth()] + " " + D.getUTCFullYear(); }
  function oiMonKey(d) { var D = new Date(d * 864e5); return D.getUTCFullYear() * 100 + D.getUTCMonth() + 1; }
  function oiMonLab(k) { return k ? ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][k % 100 - 1] + "-" + String(Math.floor(k / 100)).slice(2) : "No date"; }
  function oiToday() { return Math.floor((Date.now() + 19800000) / 864e5); }   // today in India
  function oiLuhn(v) { var s = String(v); if (s.length !== 15) return false; var t = 0; for (var i = 0; i < 15; i++) { var d = s.charCodeAt(i) - 48; if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; } t += d; } return t % 10 === 0; }
  // bands from upper limits [30, 60, 90, 180] → 0–30, 31–60, 61–90, 91–180, 181+ (and one more column for "no date / date issue")
  function oiBands(lim) {
    var L = (lim || []).map(function (x) { return Math.round(+x); }).filter(function (x) { return x >= 0 && isFinite(x); }).sort(function (a, b) { return a - b; }).filter(function (x, i, a) { return !i || x !== a[i - 1]; }).slice(0, 15);
    if (!L.length) L = [30, 60, 90, 180];
    var B = [], lo = 0; L.forEach(function (u) { B.push({ lo: lo, hi: u, name: lo + "–" + u + " days" }); lo = u + 1; }); B.push({ lo: lo, hi: Infinity, name: lo + "+ days" });
    return { lim: L, B: B, NB: B.length, K: B.length + 1, unk: B.length, name: B.map(function (b) { return b.name; }).concat(["No date / date issue"]) };
  }
  var OIE = (function () {
    function build(parts, cfg, say) {
      // ---------- 1. join every file into one set of columns (names get one code list) ----------
      var N = parts.reduce(function (a, p) { return a + p.part.n; }, 0), R = { N: N, files: parts.map(function (p) { return { name: p.name, size: p.size, rows: p.part.n, sheets: p.sheets, secs: p.secs }; }) };
      R.IM = new Float64Array(N); R.IM2 = new Float64Array(N); R.BAD = new Uint8Array(N); R.RN = new Uint32Array(N); R.SH = new Uint16Array(N); R.FI = new Uint16Array(N); R.SHIP = new Int32Array(N); R.ACT = new Int32Array(N);
      R.dict = {}; R.has = {}; OI_DIMS.forEach(function (d) { R[d[0].toUpperCase()] = new Uint16Array(N); R.dict[d[0]] = [""]; R.has[d[0]] = false; });
      R.has.im2 = false; R.has.ship = false; R.has.act = false; R.X = []; R.badEg = []; R.dateBad = { ship: 0, act: 0, eg: [] }; R.order = { dmy: 0, ymd: 0, mdy: 0 };
      var at = 0, xi = {};
      parts.forEach(function (p, fi) {
        var P = p.part, n = P.n;
        R.IM.set(P.im, at); if (P.im2) { R.IM2.set(P.im2, at); R.has.im2 = true; } R.BAD.set(P.bad, at); R.RN.set(P.rn, at); R.SH.set(P.sh, at); R.SHIP.set(P.ship, at); R.ACT.set(P.act, at); R.FI.fill(fi, at, at + n);
        p.sheets.forEach(function (s) { if (s.M) { if (s.M.ship != null) R.has.ship = true; if (s.M.act != null) R.has.act = true; } });
        OI_DIMS.forEach(function (d) {
          var k = d[0], src = P.D[k], dst = R[k.toUpperCase()], dl = R.dict[k], map = R["_m" + k] || (R["_m" + k] = new Map([["", 0]]));
          if (!src) return; R.has[k] = true;
          var re = new Uint16Array(P.dict[k].length + 1); P.dict[k].forEach(function (nm, c) { var g = map.get(nm); if (g === undefined) { g = dl.length; if (g >= 65000) g = 65000; else { dl.push(nm); map.set(nm, g); } } re[c] = g; });
          for (var i = 0; i < n; i++) dst[at + i] = re[src[i]];
        });
        (P.X || []).forEach(function (x) {
          if (!x.c) { if (!xi[x.name]) { xi[x.name] = { name: x.name, full: true, c: null, dict: [""], num: false }; R.X.push(xi[x.name]); } return; }
          var X = xi[x.name]; if (!X) { X = xi[x.name] = { name: x.name, c: new Uint16Array(N), dict: [""], map: new Map([["", 0]]), num: x.num, full: false }; R.X.push(X); } if (X.full) return;
          if (!x.num) X.num = false;
          var re = new Uint16Array(x.dict.length + 1); x.dict.forEach(function (nm, c) { var g = X.map.get(nm); if (g === undefined) { g = X.dict.length; if (g >= 65000) g = 65000; else { X.dict.push(nm); X.map.set(nm, g); } } re[c] = g; });
          for (var i = 0; i < n; i++) X.c[at + i] = re[x.c[i]];
        });
        P.badEg.forEach(function (e) { if (R.badEg.length < 300) R.badEg.push([p.name].concat(e)); }); R.dateBad.ship += P.dateBad.ship; R.dateBad.act += P.dateBad.act; P.dateBad.eg.forEach(function (e) { if (R.dateBad.eg.length < 60) R.dateBad.eg.push([p.name].concat(e)); });
        if (P.order) { R.order.dmy += P.order.dmy; R.order.ymd += P.order.ymd; R.order.mdy += P.order.mdy; }
        at += n;
      });
      OI_DIMS.forEach(function (d) { delete R["_m" + d[0]]; }); R.X.forEach(function (x) { delete x.map; });
      if (!R.has.im2) R.IM2 = null;
      R.XA = R.X.filter(function (x) { return x.c && x.dict.length > 2 && x.dict.length <= 3001; });   // other columns good for analysis (2 to 3,000 different values)
      say && say("Working out the status of every IMEI…");
      // ---------- 2. status of every IMEI ----------
      var SL = R.dict.sts, SC = new Uint8Array(SL.length + 1);   // status text → class
      SL.forEach(function (t, c) { var s = String(t).toLowerCase().trim(); SC[c] = !s ? 0 : /\b(not|non|in)\s*-?\s*activ|inactiv|de-?activ|un-?activ/.test(s) ? 2 : /activ|sold\s*out|sell[\s-]*out|registered/.test(s) ? 1 : /stock|inventory|unsold|warehouse|in[\s-]*hand|available|pending/.test(s) ? 2 : 3; });
      R.stsClass = SL.map(function (_, c) { return SC[c]; });
      R.STC = new Uint8Array(N); var STS = R.STS, ACT = R.ACT, SHIP = R.SHIP, IM = R.IM, C = R.chk = { blankStatus: 0, actNoDate: 0, stockWithDate: 0, actBeforeShip: 0, noShip: 0, luhn: 0, invalid: 0, wrongLen: 0, sci: 0, dupImeis: 0, dupRows: 0, dropped: 0, im2Same: 0, im2Dup: 0, noModel: 0, noSeries: 0, otherStatus: 0 };
      for (var i = 0; i < N; i++) {
        var sc = R.has.sts ? SC[STS[i]] : 0;
        if (!sc) { if (R.has.sts) C.blankStatus++; sc = ACT[i] > 0 ? 1 : 2; }
        R.STC[i] = sc;
        if (sc === 1 && ACT[i] <= 0) C.actNoDate++; if (sc === 2 && ACT[i] > 0) C.stockWithDate++; if (sc === 3) C.otherStatus++;
        if (ACT[i] > 0 && SHIP[i] > 0 && ACT[i] < SHIP[i]) C.actBeforeShip++;
        if (SHIP[i] <= 0) C.noShip++;
        if (R.BAD[i] === 1) C.invalid++; else if (R.BAD[i] === 2) C.sci++; else if (R.BAD[i] === 3) C.wrongLen++; else if (IM[i] && !oiLuhn(IM[i])) C.luhn++;
        if (R.has.mod && !R.MOD[i]) C.noModel++; if (R.has.ser && !R.SER[i]) C.noSeries++;
        if (R.IM2 && R.IM2[i] && R.IM2[i] === IM[i]) C.im2Same++;
      }
      say && say("Looking for repeated IMEIs…");
      // ---------- 3. repeated IMEIs: count each IMEI once (keep its activated row, else its first row) ----------
      var srt = new Float64Array(N); var m = 0; for (i = 0; i < N; i++) if (IM[i] > 0) srt[m++] = IM[i]; srt = srt.subarray(0, m); srt.sort(); R.SORT = srt;
      var dupV = []; for (i = 1; i < m; i++) if (srt[i] === srt[i - 1] && dupV[dupV.length - 1] !== srt[i]) dupV.push(srt[i]);
      R.DUPV = dupV; C.dupImeis = dupV.length; R.DUP = new Uint8Array(N); R.USE = new Uint8Array(N).fill(1);
      if (dupV.length) {
        var DS = new Set(dupV), best = new Map();
        for (i = 0; i < N; i++) { if (!(IM[i] > 0) || !DS.has(IM[i])) continue; R.DUP[i] = 1; C.dupRows++; var b = best.get(IM[i]); if (b === undefined) best.set(IM[i], i); else { var sb = R.STC[b] === 1 && ACT[b] > 0, si = R.STC[i] === 1 && ACT[i] > 0; if (si && (!sb || ACT[i] > ACT[b])) best.set(IM[i], i); } }
        C.dupRows -= dupV.length; R.BEST = best;
      }
      if (R.IM2) { var s2 = new Float64Array(N), m2 = 0; for (i = 0; i < N; i++) if (R.IM2[i] > 0) s2[m2++] = R.IM2[i]; s2 = s2.subarray(0, m2); s2.sort(); R.SORT2 = s2; for (i = 1; i < m2; i++) if (s2[i] === s2[i - 1]) C.im2Dup++; }
      dedupe(R, cfg.dedupe !== false);
      // date range in the file
      var mn = 0, mx = 0, amn = 0, amx = 0; for (i = 0; i < N; i++) { var s = SHIP[i], a = ACT[i]; if (s > 0) { if (!mn || s < mn) mn = s; if (s > mx) mx = s; } if (a > 0) { if (!amn || a < amn) amn = a; if (a > amx) amx = a; } }
      R.shipMin = mn; R.shipMax = mx; R.actMin = amn; R.actMax = amx;
      return R;
    }
    function monTab(R) {
      if (R._mk) return R._mk; var lo = Math.min(R.shipMin || 1e9, R.actMin || 1e9), hi = Math.max(R.shipMax, R.actMax); if (!(hi >= lo)) { lo = 0; hi = 0; }
      var T = new Int32Array(hi - lo + 1); for (var d = lo; d <= hi; d++) T[d - lo] = oiMonKey(d);
      return (R._mk = function (d) { return d >= lo && d <= hi ? T[d - lo] : oiMonKey(d); });
    }
    function dedupe(R, on) { var N = R.N, C = R.chk; R.USE.fill(1); C.dropped = 0; R.dedupe = on; if (!on || !R.BEST) return; for (var i = 0; i < N; i++) if (R.DUP[i] && R.BEST.get(R.IM[i]) !== i) { R.USE[i] = 0; C.dropped++; } }
    // ---------- days and band of every IMEI for an as-of date and a set of bands ----------
    function prep(R, cfg) {
      var N = R.N, asOf = cfg.asOf || oiToday(), BD = oiBands(cfg.bands), D = R.DAYS || (R.DAYS = new Int32Array(N)), B = R.BND || (R.BND = new Uint8Array(N));
      var LUT = new Uint8Array(BD.lim[BD.lim.length - 1] + 2); for (var d = 0, k = 0; d < LUT.length; d++) { while (k < BD.NB - 1 && d > BD.B[k].hi) k++; LUT[d] = k; }
      var top = LUT.length - 1, SH = R.SHIP, AC = R.ACT, ST = R.STC, fut = 0;
      for (var i = 0; i < N; i++) {
        var s = SH[i], v = OI_NODATE;
        if (s > 0) { if (ST[i] === 1) { if (AC[i] > 0) v = AC[i] - s; } else if (ST[i] === 2) { v = asOf - s; if (v < 0) fut++; } }
        D[i] = v; B[i] = v === OI_NODATE || v < 0 ? BD.unk : v >= top ? BD.NB - 1 : LUT[v];
      }
      R.asOf = asOf; R.BD = BD; R.chk.future = fut; R.old = cfg.old || 90;
    }
    // ---------- every number of the dashboard for a filter ----------
    function agg(R, F) {
      var N = R.N, BD = R.BD, K = BD.K, U = BD.unk, OLD = R.old, D = R.DAYS, B = R.BND, ST = R.STC, USE = R.USE, SH = R.SHIP, AC = R.ACT;
      var cols = { ser: R.SER, mod: R.MOD, cus: R.CUS, plt: R.PLT, sts: R.STS };
      var fk = ["ser", "mod", "cus", "plt", "sts"].filter(function (k) { return F[k] != null && F[k] >= 0; }), fa = fk.map(function (k) { return cols[k]; }), fv = fk.map(function (k) { return F[k]; });
      var fx = (F.x || []).filter(function (x) { return x && x.v >= 0 && R.XA[x.i]; }).map(function (x) { return [R.XA[x.i].c, x.v]; });
      var fst = F.stc || 0, fsm = F.sm || 0, fb = F.band == null ? -1 : F.band, fam = F.am || 0;
      var MK = monTab(R);   // day → month key, without a Date per row
      var dims = OI_DIMS.map(function (d) { return d[0]; }).concat(R.XA.map(function (_, j) { return "x" + j; }));
      var dcol = dims.map(function (k) { return k[0] === "x" && k.length > 1 && /^\d+$/.test(k.slice(1)) ? R.XA[+k.slice(1)].c : cols[k]; }), dlen = dims.map(function (k, j) { return (k[0] === "x" && /^\d+$/.test(k.slice(1)) ? R.XA[+k.slice(1)].dict.length : R.dict[k].length) + 1; });
      var acc = dims.map(function (_, j) { var L = dlen[j]; return { n: new Int32Array(L), a: new Int32Array(L), s: new Int32Array(L), o: new Int32Array(L), sAge: new Float64Array(L), nAge: new Int32Array(L), sAd: new Float64Array(L), nAd: new Int32Array(L), old: new Int32Array(L), bs: new Int32Array(L * K), ba: new Int32Array(L * K) }; });
      var T = { n: 0, a: 0, s: 0, o: 0, sAge: 0, nAge: 0, sAd: 0, nAd: 0, old: 0, mxAge: 0, mxAd: 0 }, bs = new Int32Array(K), ba = new Int32Array(K), HM = 1100, hs = new Int32Array(HM + 1), ha = new Int32Array(HM + 1), wd = new Int32Array(7);
      var SM = new Map(), AM = new Map(), COH = new Map(), ADAY = new Map(), IDX = new Uint8Array(N); var nd = dims.length;
      for (var i = 0; i < N; i++) {
        if (!USE[i]) continue;
        var ok = true; for (var f = 0; f < fa.length; f++) if (fa[f][i] !== fv[f]) { ok = false; break; } if (!ok) continue;
        for (f = 0; f < fx.length; f++) if (fx[f][0][i] !== fx[f][1]) { ok = false; break; } if (!ok) continue;
        var c = ST[i]; if (fst && c !== fst) continue;
        var sm = SH[i] > 0 ? MK(SH[i]) : 0; if (fsm && sm !== fsm) continue;
        var am = c === 1 && AC[i] > 0 ? MK(AC[i]) : 0; if (fam && am !== fam) continue;
        var b = B[i]; if (fb >= 0 && (b !== fb || c === 3)) continue;
        IDX[i] = 1; var d = D[i]; T.n++;
        var sv = SM.get(sm); if (!sv) { sv = { k: sm, n: 0, a: 0, s: 0, o: 0, bs: new Int32Array(K), ba: new Int32Array(K), sAd: 0, nAd: 0 }; SM.set(sm, sv); } sv.n++;
        if (c === 1) { T.a++; sv.a++; ba[b]++; sv.ba[b]++; if (d !== OI_NODATE && d >= 0) { T.sAd += d; T.nAd++; sv.sAd += d; sv.nAd++; ha[d > HM ? HM : d]++; if (d > T.mxAd) T.mxAd = d; } if (am) { var av = AM.get(am); AM.set(am, (av || 0) + 1); var ck = sm * 1000000 + am; COH.set(ck, (COH.get(ck) || 0) + 1); var ad = AC[i]; ADAY.set(ad, (ADAY.get(ad) || 0) + 1); wd[(ad + 4) % 7]++; } }
        else if (c === 2) { T.s++; sv.s++; bs[b]++; sv.bs[b]++; if (d !== OI_NODATE && d >= 0) { T.sAge += d; T.nAge++; hs[d > HM ? HM : d]++; if (d > T.mxAge) T.mxAge = d; if (d > OLD) T.old++; } }
        else { T.o++; sv.o++; }
        for (var j = 0; j < nd; j++) {
          var col = dcol[j]; if (!col) continue; var g = col[i], A = acc[j]; A.n[g]++;
          if (c === 1) { A.a[g]++; A.ba[g * K + b]++; if (d !== OI_NODATE && d >= 0) { A.sAd[g] += d; A.nAd[g]++; } }
          else if (c === 2) { A.s[g]++; A.bs[g * K + b]++; if (d !== OI_NODATE && d >= 0) { A.sAge[g] += d; A.nAge[g]++; if (d > OLD) A.old[g]++; } }
          else A.o[g]++;
        }
      }
      var out = { T: T, bs: bs, ba: ba, hs: hs, ha: ha, HM: HM, wd: wd, IDX: IDX, K: K, dims: {} };
      dims.forEach(function (k, j) {
        var A = acc[j], L = dlen[j], dl = k[0] === "x" && /^\d+$/.test(k.slice(1)) ? R.XA[+k.slice(1)].dict : R.dict[k], list = [];
        if (!dcol[j]) { out.dims[k] = list; return; }
        for (var g = 0; g < L; g++) { if (!A.n[g]) continue; list.push({ k: g, name: g === 65000 ? "(more names)" : dl[g] || "(blank)", n: A.n[g], a: A.a[g], s: A.s[g], o: A.o[g], sAge: A.sAge[g], nAge: A.nAge[g], sAd: A.sAd[g], nAd: A.nAd[g], old: A.old[g], bs: Array.prototype.slice.call(A.bs, g * K, g * K + K), ba: Array.prototype.slice.call(A.ba, g * K, g * K + K) }); }
        list.sort(function (x, y) { return y.n - x.n || (x.name < y.name ? -1 : 1); }); out.dims[k] = list;
      });
      out.ship = Array.from(SM.values()).sort(function (a, b) { return (a.k || 99999999) - (b.k || 99999999); }); out.shipM = out.ship.map(function (x) { return x.k; });
      out.act = Array.from(AM.entries()).map(function (e) { return { k: e[0], n: e[1] }; }).sort(function (a, b) { return a.k - b.k; });
      out.coh = COH; out.aday = Array.from(ADAY.entries()).sort(function (a, b) { return a[0] - b[0]; });
      out.pct = function (h, p, n) { if (!n) return 0; var want = Math.ceil(n * p), s = 0; for (var d = 0; d <= HM; d++) { s += h[d]; if (s >= want) return d; } return HM; };
      out.medAge = out.pct(hs, 0.5, T.nAge); out.p90Age = out.pct(hs, 0.9, T.nAge); out.medAd = out.pct(ha, 0.5, T.nAd); out.p90Ad = out.pct(ha, 0.9, T.nAd);
      return out;
    }
    // ---------- a heatmap of two dimensions (top rows × top columns) for the rows in the filter ----------
    function pair(R, A, da, db, na, nb, wantBand) {
      var col = function (k) { return k[0] === "x" && /^\d+$/.test(k.slice(1)) ? R.XA[+k.slice(1)].c : k === "sm" ? null : R[k.toUpperCase()]; };
      var LA = A.dims[da] ? A.dims[da].slice(0, na) : [], LB = db === "sm" ? A.ship.filter(function (x) { return x.k; }).slice(-nb).map(function (x) { return { k: x.k, name: oiMonLab(x.k) }; }) : (A.dims[db] || []).slice(0, nb);
      var ca = col(da), cb = col(db), ia = new Map(), ib = new Map(); LA.forEach(function (x, i) { ia.set(x.k, i); }); LB.forEach(function (x, i) { ib.set(x.k, i); });
      var MK = monTab(R), n = LA.length, m = LB.length, V = { n: new Int32Array(n * m), a: new Int32Array(n * m), s: new Int32Array(n * m), old: new Int32Array(n * m) }, IDX = A.IDX, ST = R.STC, D = R.DAYS, SH = R.SHIP, OLD = R.old;
      if (!ca || !n || !m) return { rows: LA, cols: LB, V: V };
      for (var i = 0; i < R.N; i++) { if (!IDX[i]) continue; var x = ia.get(ca[i]); if (x === undefined) continue; var y = ib.get(cb ? cb[i] : SH[i] > 0 ? MK(SH[i]) : 0); if (y === undefined) continue; var q = x * m + y; V.n[q]++; if (ST[i] === 1) V.a[q]++; else if (ST[i] === 2) { V.s[q]++; if (D[i] > OLD && D[i] !== OI_NODATE) V.old[q]++; } }
      return { rows: LA, cols: LB, V: V };
    }
    // ---------- rows of the IMEI list (filtered), in an order ----------
    function list(R, A, opt) {
      var out = [], IDX = A.IDX, q = opt.q || "", qn = q.length >= 4 ? q : "", lim = opt.lim || 5e6;
      for (var i = 0; i < R.N; i++) { if (!IDX[i]) continue; if (qn) { var s1 = String(R.IM[i]), s2 = R.IM2 && R.IM2[i] ? String(R.IM2[i]) : ""; if (s1.indexOf(qn) < 0 && s2.indexOf(qn) < 0) continue; } out.push(i); if (out.length >= lim && !opt.sort) break; }
      if (opt.sort === "old") { var D = R.DAYS; out.sort(function (a, b) { var x = D[a] === OI_NODATE ? -1e9 : D[a], y = D[b] === OI_NODATE ? -1e9 : D[b]; return y - x; }); }
      return out;
    }
    function find(R, v) {   // every row of an IMEI (first or second IMEI)
      var out = []; for (var i = 0; i < R.N; i++) if (R.IM[i] === v || (R.IM2 && R.IM2[i] === v)) out.push(i); return out;
    }
    return { build: build, dedupe: dedupe, prep: prep, agg: agg, pair: pair, list: list, find: find };
  })();
