  // ================= 🧩 engine for any table: join files → profile every column → a plan (which columns drive the dashboard) → every number for a filter =================
  var GX_KIND = { date: "📅 Date", num: "🔢 Number", id: "🆔 ID", text: "🔤 Text" };
  var GXE = (function () {
    function str(kind, v, dict) { if (kind === "text") return v ? (v === 1e9 ? "(more values)" : dict[v]) : ""; if (kind === "date") return v > 0 ? oiDayStr(v) : v < 0 ? "(not a date)" : ""; return v === v ? (kind === "id" ? String(v) : String(Math.round(v * 1e6) / 1e6)) : ""; }
    // ---------- 1. join files: columns by name; a column with different types in two files becomes text ----------
    function build(parts) {
      var N = parts.reduce(function (a, p) { return a + p.part.n; }, 0), G = { N: N, files: parts.map(function (p) { return { name: p.name, size: p.size, rows: p.part.n, sheets: p.sheets, secs: p.secs }; }), cols: [], FI: new Uint16Array(N), RN: new Uint32Array(N), SI: new Uint16Array(N) };
      var byName = new Map(), at = 0;
      parts.forEach(function (p) { p.part.cols.forEach(function (c) { var k = c.name.toLowerCase(), o = byName.get(k); if (!o) { o = { name: c.name, kinds: {} }; byName.set(k, o); G.cols.push(o); } o.kinds[c.kind] = 1; }); });
      G.cols.forEach(function (o) { var ks = Object.keys(o.kinds); o.kind = ks.length === 1 ? ks[0] : ks.every(function (k) { return k === "num" || k === "id"; }) ? "num" : "text"; o.a = o.kind === "date" ? new Int32Array(N) : o.kind === "text" ? new Uint32Array(N) : new Float64Array(N).fill(NaN); if (o.kind === "text") { o.dict = [""]; o.map = new Map([["", 0]]); } o.full = false; o.bad = 0; o.badEg = []; o.nn = 0; });
      parts.forEach(function (p, fi) {
        var P = p.part, n = P.n; G.FI.fill(fi, at, at + n); G.RN.set(P.rn, at); G.SI.set(P.si, at);
        P.cols.forEach(function (c) {
          var o = byName.get(c.name.toLowerCase()), a = c.a; o.bad += c.bad; o.nn += c.nn; c.badEg.forEach(function (x) { if (o.badEg.length < 8) o.badEg.push(x); }); if (c.full) o.full = true;
          if (o.kind === c.kind && o.kind !== "text") { o.a.set(a, at); return; }
          if (o.kind === "num" && c.kind === "id" || o.kind === "id" && c.kind === "num") { o.a.set(a, at); return; }
          if (o.kind === "text" && c.kind === "text") { var re = new Uint32Array(c.dict.length); c.dict.forEach(function (s, k) { var g = o.map.get(s); if (g === undefined) { if (o.dict.length >= 400000) { g = 1e9; o.full = true; } else { g = o.dict.length; o.dict.push(s); o.map.set(s, g); } } re[k] = g; }); for (var i = 0; i < n; i++) { var v = a[i]; o.a[at + i] = v === 1e9 ? 1e9 : re[v]; } return; }
          for (var j = 0; j < n; j++) { var s = str(c.kind, a[j], c.dict); if (!s) continue; var g2 = o.map.get(s); if (g2 === undefined) { if (o.dict.length >= 400000) { g2 = 1e9; o.full = true; } else { g2 = o.dict.length; o.dict.push(s); o.map.set(s, g2); } } o.a[at + j] = g2; }
        });
        at += n;
      });
      G.cols.forEach(function (o) { delete o.map; delete o.kinds; });
      if (parts.length > 1 || parts.some(function (p) { return p.sheets.filter(function (s) { return s.rows; }).length > 1; })) {   // where each row came from, as a column
        var sc = { name: parts.length > 1 ? "File · sheet" : "Sheet", kind: "text", a: new Uint32Array(N), dict: [""], full: false, bad: 0, badEg: [], nn: N, src: 1 }, mp = new Map();
        for (var i = 0; i < N; i++) { var nm = (parts.length > 1 ? G.files[G.FI[i]].name + " · " : "") + (G.files[G.FI[i]].sheets[G.SI[i]] || {}).name, g = mp.get(nm); if (g === undefined) { g = sc.dict.length; sc.dict.push(nm); mp.set(nm, g); } sc.a[i] = g; }
        G.cols.push(sc);
      }
      profile(G); return G;
    }
    // ---------- 2. profile: how full each column is, how many different values, range, top values ----------
    function profile(G) {
      var N = G.N, SAMP = N > 2000000;
      G.cols.forEach(function (c, ci) {
        c.ix = ci; var a = c.a, P = c.p = { filled: 0, distinct: 0, approx: false };
        if (c.kind === "text") { var cnt = new Int32Array(c.dict.length + 1); var ov = 0; for (var i = 0; i < N; i++) { var v = a[i]; if (!v) continue; P.filled++; if (v === 1e9) ov++; else cnt[v]++; } var d = 0, top = []; for (var k = 1; k < cnt.length; k++) if (cnt[k]) { d++; top.push([k, cnt[k]]); } top.sort(function (x, y) { return y[1] - x[1]; }); P.distinct = d + (ov ? 1 : 0); P.top = top.slice(0, 12).map(function (x) { return [c.dict[x[0]], x[1]]; }); P.overflow = ov; P.avgLen = 0; var L = 0; for (k = 1; k < Math.min(c.dict.length, 2000); k++) L += c.dict[k].length; P.avgLen = c.dict.length > 1 ? L / Math.min(c.dict.length - 1, 1999) : 0; }
        else if (c.kind === "date") { var mn = 0, mx = 0; for (i = 0; i < N; i++) { var dv = a[i]; if (dv > 0) { P.filled++; if (!mn || dv < mn) mn = dv; if (dv > mx) mx = dv; } } P.min = mn; P.max = mx; var s2 = new Int32Array(P.filled), m2 = 0; for (i = 0; i < N; i++) if (a[i] > 0) s2[m2++] = a[i]; s2.sort(); P.distinct = 0; for (i = 0; i < m2; i++) if (!i || s2[i] !== s2[i - 1]) P.distinct++; P.med = m2 ? s2[m2 >> 1] : 0; }
        else { var sum = 0, mn2 = Infinity, mx2 = -Infinity, neg = 0; for (i = 0; i < N; i++) { var x = a[i]; if (x !== x) continue; P.filled++; sum += x; if (x < mn2) mn2 = x; if (x > mx2) mx2 = x; if (x < 0) neg++; } P.sum = sum; P.min = P.filled ? mn2 : null; P.max = P.filled ? mx2 : null; P.neg = neg;
          var lim = SAMP ? 2000000 : N, s3 = new Float64Array(Math.min(P.filled, lim)), m3 = 0; for (i = 0; i < N && m3 < s3.length; i++) if (a[i] === a[i]) s3[m3++] = a[i]; s3.sort(); var dd = 0, dup = 0; for (i = 0; i < m3; i++) { if (!i || s3[i] !== s3[i - 1]) dd++; else dup++; } P.distinct = dd; P.dupRows = dup; P.approx = m3 < P.filled; P.med = m3 ? s3[m3 >> 1] : null; P.p90 = m3 ? s3[Math.floor(m3 * 0.9)] : null; P.int = true; for (i = 0; i < Math.min(m3, 5000); i++) if (Math.round(s3[i]) !== s3[i]) { P.int = false; break; }
          if (c.kind === "id" || /imei/i.test(c.name)) { var l15 = 0, luhn = 0, ck = Math.min(N, 300000), seenN = 0; for (i = 0; i < ck; i++) { var y = a[i]; if (y !== y) continue; seenN++; if (y >= 1e14 && y < 1e15) { l15++; if (oiLuhn(y)) luhn++; } } P.imeiLike = seenN > 50 && l15 / seenN > 0.9 && luhn / Math.max(1, l15) > 0.9; } }
        P.fillPct = N ? P.filled / N : 0;
      });
    }
    // ---------- 3. a plan: which columns drive the dashboard ----------
    var DIMW = /status|state|zone|region|branch|city|district|area|territory|cluster|channel|platform|series|model|product|brand|category|type|segment|dealer|retailer|distributor|customer|partner|bank|lender|scheme|offer|tier|slab|grade|class|month|week|quarter|year|team|vbm|asm|tsm|source|reason|remark|colou?r|ram|storage|variant/i;
    var MEAW = /amount|amt|value|price|mop|mrp|dp\b|total|qty|quantity|units?|volume|sales|revenue|payout|incentive|subvention|cashback|fee|cost|margin|discount|count|target|achiev|stock|inventory|balance/i;
    function auto(G) {
      var C = G.cols, N = G.N, P = { dims: [], meas: [], id: -1, status: -1, d1: -1, age: { on: false, start: -1, end: -1 } };
      var ids = C.filter(function (c) { return !/pin\s*code|pincode|^\s*s\.?\s*no\.?\s*$|sr\.?\s*no|mobile|phone/i.test(c.name) && ((c.kind === "id" || (c.kind === "num" && /imei|serial/i.test(c.name))) || (c.kind === "text" && !c.full && !c.src && c.p.filled > 100 && c.p.distinct >= 0.9 * c.p.filled && /imei|serial|invoice|order|\bid\b|code|number|\bno\b/i.test(c.name))) && c.p.filled > 0; }).sort(function (a, b) { return (b.p.imeiLike ? 2 : 0) + (/imei|serial|\bid\b/i.test(b.name) ? 1 : 0) + b.p.distinct / Math.max(1, b.p.filled) - ((a.p.imeiLike ? 2 : 0) + (/imei|serial|\bid\b/i.test(a.name) ? 1 : 0) + a.p.distinct / Math.max(1, a.p.filled)); });
      if (ids.length) P.id = ids[0].ix;
      P.meas = C.filter(function (c) { return c.kind === "num" && c.p.filled > 0 && !/imei|serial|mobile|phone|pin\s*code|pincode|year/i.test(c.name) && !(c.p.int && c.p.distinct > 0.95 * c.p.filled && c.p.filled > 1000); }).sort(function (a, b) { return (MEAW.test(b.name) ? 1 : 0) - (MEAW.test(a.name) ? 1 : 0) || b.p.fillPct - a.p.fillPct; }).slice(0, 8).map(function (c) { return c.ix; });
      var dcand = C.filter(function (c) { return c.kind === "text" && c.p.distinct >= 2 && c.p.distinct <= 5000 && c.p.fillPct >= 0.2 && (c.p.avgLen || 0) < 60; });
      dcand.sort(function (a, b) { var s = function (c) { return (DIMW.test(c.name) ? 3 : 0) + (c.p.distinct <= 12 ? 3 : c.p.distinct <= 50 ? 2.5 : c.p.distinct <= 200 ? 1.5 : c.p.distinct <= 1000 ? 0.5 : 0) + c.p.fillPct + (c.src ? -2 : 0) + (/\bname\b/i.test(c.name) && c.p.distinct > 50 ? -1 : 0); }; return s(b) - s(a); });
      P.dims = dcand.slice(0, 8).map(function (c) { return c.ix; });
      var st = dcand.filter(function (c) { return /status|stage|state\s*of/i.test(c.name) && c.p.distinct <= 25; })[0]; if (st) P.status = st.ix;
      var ds = C.filter(function (c) { return c.kind === "date" && c.p.filled > 0; }).sort(function (a, b) { return b.p.filled - a.p.filled; });
      if (ds.length) { P.d1 = ds[0].ix; var two = ds.slice(0, 4).sort(function (a, b) { return a.p.med - b.p.med; }); P.age = { on: true, start: two[0].ix, end: ds.length > 1 ? two[two.length - 1].ix : -1 }; if (P.age.end === P.age.start) P.age.end = -1; }
      return P;
    }
    // ---------- 4. days and band of every row: age = (end date, or the as-of date if the end is blank) − start date ----------
    function prep(G, P, cfg) {
      var N = G.N, BD = oiBands(cfg.bands), D = G.DAYS || (G.DAYS = new Int32Array(N)), B = G.BND || (G.BND = new Uint8Array(N)), O = G.OPEN || (G.OPEN = new Uint8Array(N)), asOf = cfg.asOf || oiToday();
      G.BD = BD; G.asOf = asOf; G.old = cfg.old || 90; G.ageOn = !!(P.age.on && P.age.start >= 0);
      if (!G.ageOn) { D.fill(OI_NODATE); B.fill(BD.unk); O.fill(0); return; }
      var S = G.cols[P.age.start].a, E = P.age.end >= 0 ? G.cols[P.age.end].a : null, LUT = new Uint8Array(BD.lim[BD.lim.length - 1] + 2); for (var d = 0, k = 0; d < LUT.length; d++) { while (k < BD.NB - 1 && d > BD.B[k].hi) k++; LUT[d] = k; } var top = LUT.length - 1;
      for (var i = 0; i < N; i++) { var s = S[i], v = OI_NODATE, o = 0; if (s > 0) { if (E && E[i] > 0) v = E[i] - s; else if (E && E[i] < 0) v = OI_NODATE; else { v = asOf - s; o = 1; } } D[i] = v; O[i] = o; B[i] = v === OI_NODATE || v < 0 ? BD.unk : v >= top ? BD.NB - 1 : LUT[v]; }
    }
    // ---------- 5. every number for a filter ----------
    function monTab(G) {
      if (G._mk) return G._mk; var lo = 1e9, hi = 0; G.cols.forEach(function (c) { if (c.kind === "date" && c.p.filled) { if (c.p.min < lo) lo = c.p.min; if (c.p.max > hi) hi = c.p.max; } }); if (G.asOf > hi) hi = G.asOf; if (!(hi >= lo)) { lo = 0; hi = 0; }
      var T = new Int32Array(hi - lo + 1); for (var d = lo; d <= hi; d++) T[d - lo] = oiMonKey(d); return (G._mk = function (d) { return d <= 0 ? 0 : d >= lo && d <= hi ? T[d - lo] : oiMonKey(d); });
    }
    function agg(G, P, F) {
      var N = G.N, C = G.cols, BD = G.BD, K = BD.K, D = G.DAYS, B = G.BND, O = G.OPEN, OLD = G.old, MK = monTab(G);
      var fl = (F.d || []).map(function (v, j) { return v != null && v >= 0 ? [C[P.dims[j]].a, v] : null; }).filter(Boolean), fm = F.m || 0, fb = F.band == null ? -1 : F.band, fo = F.open || 0, d1 = P.d1 >= 0 ? C[P.d1].a : null, d2c = P.age.end >= 0 && P.age.end !== P.d1 ? C[P.age.end] : (P.age.start >= 0 && P.age.start !== P.d1 ? C[P.age.start] : null), d2 = d2c ? d2c.a : null;
      var M = P.meas.map(function (i) { return C[i].a; }), nm = M.length, ageOn = G.ageOn;
      var mk = function () { return { n: 0, s: new Float64Array(nm), c: new Int32Array(nm), op: 0, cl: 0, sAge: 0, nAge: 0, sDur: 0, nDur: 0, old: 0, bo: new Int32Array(K), bc: new Int32Array(K) }; };
      var T = mk(), dims = P.dims.map(function (ix) { var L = (C[ix].dict || []).length + 1; return { a: C[ix].a, n: new Int32Array(L), s: nm ? new Float64Array(L * nm) : null, op: new Int32Array(L), cl: new Int32Array(L), sAge: new Float64Array(L), nAge: new Int32Array(L), sDur: new Float64Array(L), nDur: new Int32Array(L), old: new Int32Array(L), bo: new Int32Array(L * K), bc: new Int32Array(L * K), ov: 0 }; });
      var HM = 1100, ho = new Int32Array(HM + 1), hc = new Int32Array(HM + 1), MS = new Map(), M2 = new Map(), COH = new Map(), DAY = new Map(), wd = new Int32Array(7), IDX = new Uint8Array(N), mn = new Float64Array(nm).fill(Infinity), mx = new Float64Array(nm).fill(-Infinity);
      var nd = dims.length;
      for (var i = 0; i < N; i++) {
        var ok = true; for (var f = 0; f < fl.length; f++) if (fl[f][0][i] !== fl[f][1]) { ok = false; break; } if (!ok) continue;
        var m1 = d1 ? MK(d1[i]) : 0; if (fm && m1 !== fm) continue;
        var b = B[i], o = O[i], dv = D[i]; if (fb >= 0 && b !== fb) continue; if (fo && (fo === 1 ? !o : (o || dv === OI_NODATE))) continue;
        IDX[i] = 1; T.n++;
        for (var q = 0; q < nm; q++) { var x = M[q][i]; if (x === x) { T.s[q] += x; T.c[q]++; if (x < mn[q]) mn[q] = x; if (x > mx[q]) mx[q] = x; } }
        if (ageOn) { if (o) { T.op++; T.bo[b]++; if (dv >= 0) { T.sAge += dv; T.nAge++; ho[dv > HM ? HM : dv]++; if (dv > OLD) T.old++; } } else if (dv !== OI_NODATE) { T.cl++; T.bc[b]++; if (dv >= 0) { T.sDur += dv; T.nDur++; hc[dv > HM ? HM : dv]++; } } else T.bc[b]++; }
        var ms = MS.get(m1); if (!ms) { ms = { k: m1, n: 0, s: new Float64Array(nm), op: 0, cl: 0, bo: new Int32Array(K), bc: new Int32Array(K) }; MS.set(m1, ms); } ms.n++; for (q = 0; q < nm; q++) { var x1 = M[q][i]; if (x1 === x1) ms.s[q] += x1; } if (ageOn) { if (o) { ms.op++; ms.bo[b]++; } else { ms.cl++; ms.bc[b]++; } }
        if (d1 && d1[i] > 0) { DAY.set(d1[i], (DAY.get(d1[i]) || 0) + 1); wd[(d1[i] + 4) % 7]++; }
        if (d2 && d2[i] > 0) { var m2 = MK(d2[i]); M2.set(m2, (M2.get(m2) || 0) + 1); if (m1) { var ck = m1 * 1000000 + m2; COH.set(ck, (COH.get(ck) || 0) + 1); } }
        for (var j = 0; j < nd; j++) {
          var A = dims[j], g = A.a[i]; if (g === 1e9) { A.ov++; continue; } A.n[g]++; if (nm) for (q = 0; q < nm; q++) { var x2 = M[q][i]; if (x2 === x2) A.s[g * nm + q] += x2; }
          if (ageOn) { if (o) { A.op[g]++; A.bo[g * K + b]++; if (dv >= 0) { A.sAge[g] += dv; A.nAge[g]++; if (dv > OLD) A.old[g]++; } } else { A.bc[g * K + b]++; if (dv !== OI_NODATE) { A.cl[g]++; if (dv >= 0) { A.sDur[g] += dv; A.nDur[g]++; } } } }
        }
      }
      var out = { T: T, ho: ho, hc: hc, HM: HM, wd: wd, IDX: IDX, K: K, mn: mn, mx: mx, dims: [], d2name: d2c ? d2c.name : "" };
      dims.forEach(function (A, j) {
        var c = C[P.dims[j]], L = [], len = A.n.length;
        for (var g = 0; g < len; g++) { if (!A.n[g]) continue; L.push({ k: g, name: c.dict[g] || "(blank)", n: A.n[g], s: nm ? Array.prototype.slice.call(A.s, g * nm, g * nm + nm) : [], op: A.op[g], cl: A.cl[g], sAge: A.sAge[g], nAge: A.nAge[g], sDur: A.sDur[g], nDur: A.nDur[g], old: A.old[g], bo: Array.prototype.slice.call(A.bo, g * K, g * K + K), bc: Array.prototype.slice.call(A.bc, g * K, g * K + K) }); }
        L.sort(function (x, y) { return y.n - x.n || (x.name < y.name ? -1 : 1); }); L.ov = A.ov; out.dims.push(L);
      });
      out.mon = Array.from(MS.values()).sort(function (a, b) { return (a.k || 99999999) - (b.k || 99999999); }); out.mon2 = Array.from(M2.entries()).map(function (e) { return { k: e[0], n: e[1] }; }).sort(function (a, b) { return a.k - b.k; });
      out.coh = COH; out.day = Array.from(DAY.entries()).sort(function (a, b) { return a[0] - b[0]; });
      var pct = function (h, p, n) { if (!n) return 0; var want = Math.ceil(n * p), s = 0; for (var d = 0; d <= HM; d++) { s += h[d]; if (s >= want) return d; } return HM; };
      out.medAge = pct(ho, 0.5, T.nAge); out.p90Age = pct(ho, 0.9, T.nAge); out.medDur = pct(hc, 0.5, T.nDur); out.p90Dur = pct(hc, 0.9, T.nDur);
      return out;
    }
    function uniq(G, P, A) {   // different IDs in the filter (and how many rows repeat one)
      if (P.id < 0) return null; var c = G.cols[P.id], a = c.a, tx = c.kind === "text", IDX = A.IDX, n = 0, s = new Float64Array(A.T.n); for (var i = 0; i < G.N; i++) if (IDX[i] && (tx ? a[i] > 0 && a[i] !== 1e9 : a[i] === a[i])) s[n++] = a[i]; s = s.subarray(0, n); s.sort(); var d = 0, rep = 0; for (i = 0; i < n; i++) { if (!i || s[i] !== s[i - 1]) d++; else rep++; } return { ids: d, rep: rep, blank: A.T.n - n };
    }
    function pair(G, P, A, ja, jb, na, nb, wantM) {   // dim × dim (or "m" = month of the main date); cells: rows, open rows, measure sums
      var C = G.cols, LA = (A.dims[ja] || []).slice(0, na), LB = jb === "m" ? A.mon.filter(function (x) { return x.k; }).slice(-nb).map(function (x) { return { k: x.k, name: oiMonLab(x.k) }; }) : (A.dims[jb] || []).slice(0, nb);
      var ca = C[P.dims[ja]].a, cb = jb === "m" ? null : C[P.dims[jb]].a, d1 = P.d1 >= 0 ? C[P.d1].a : null, MK = monTab(G), ia = new Map(), ib = new Map(); LA.forEach(function (x, i) { ia.set(x.k, i); }); LB.forEach(function (x, i) { ib.set(x.k, i); });
      var n = LA.length, m = LB.length, V = { n: new Int32Array(n * m), op: new Int32Array(n * m), old: new Int32Array(n * m), s: wantM >= 0 ? new Float64Array(n * m) : null }, ma = wantM >= 0 ? C[P.meas[wantM]].a : null, IDX = A.IDX, O = G.OPEN, D = G.DAYS, OLD = G.old;
      if (!n || !m) return { rows: LA, cols: LB, V: V };
      for (var i = 0; i < G.N; i++) { if (!IDX[i]) continue; var x = ia.get(ca[i]); if (x === undefined) continue; var y = ib.get(cb ? cb[i] : d1 ? MK(d1[i]) : 0); if (y === undefined) continue; var q = x * m + y; V.n[q]++; if (O[i]) { V.op[q]++; if (D[i] > OLD) V.old[q]++; } if (ma && ma[i] === ma[i]) V.s[q] += ma[i]; }
      return { rows: LA, cols: LB, V: V };
    }
    function hist(G, A, ci, bins) {   // a number column's spread in the filter
      var a = G.cols[ci].a, IDX = A.IDX, lo = Infinity, hi = -Infinity, i; for (i = 0; i < G.N; i++) if (IDX[i] && a[i] === a[i]) { if (a[i] < lo) lo = a[i]; if (a[i] > hi) hi = a[i]; }
      if (!(hi >= lo)) return null; var nb = bins || 20, w = (hi - lo) / nb || 1, mag = Math.pow(10, Math.floor(Math.log10(w))); w = Math.ceil(w / mag) * mag; var start = Math.floor(lo / w) * w, n = Math.max(1, Math.ceil((hi - start) / w + 1e-9)); if (n > 40) n = 40;
      var H = new Int32Array(n), s = [], top = new Map(); for (i = 0; i < G.N; i++) { if (!IDX[i]) continue; var v = a[i]; if (v !== v) continue; var k = Math.min(n - 1, Math.floor((v - start) / w)); H[k]++; if (top.size < 50000 || top.has(v)) top.set(v, (top.get(v) || 0) + 1); s.push(v); }
      var f = Float64Array.from(s); f.sort(); var q = function (p) { return f.length ? f[Math.min(f.length - 1, Math.floor(f.length * p))] : null; };
      return { lo: lo, hi: hi, start: start, w: w, H: H, n: f.length, med: q(0.5), p10: q(0.1), p90: q(0.9), p25: q(0.25), p75: q(0.75), top: Array.from(top.entries()).sort(function (x, y) { return y[1] - x[1]; }).slice(0, 10) };
    }
    function list(G, A, q) { var out = [], IDX = A.IDX, ql = String(q || "").toLowerCase().trim(); if (!ql) { for (var i = 0; i < G.N; i++) if (IDX[i]) out.push(i); return out; }
      var C = G.cols, qn = /^[\d.]+$/.test(ql) ? ql : null, tm = C.map(function (c) { if (c.kind !== "text") return null; var hit = new Uint8Array(c.dict.length); for (var k = 1; k < c.dict.length; k++) if (c.dict[k].toLowerCase().indexOf(ql) >= 0) hit[k] = 1; return hit; });
      for (i = 0; i < G.N; i++) { if (!IDX[i]) continue; var ok = false; for (var j = 0; j < C.length && !ok; j++) { var c = C[j], v = c.a[i]; if (c.kind === "text") { if (v && v !== 1e9 && tm[j][v]) ok = true; } else if (qn && (c.kind === "num" || c.kind === "id") && v === v && String(v).indexOf(qn) >= 0) ok = true; else if (c.kind === "date" && v > 0 && oiDayStr(v).indexOf(ql) >= 0) ok = true; } if (ok) out.push(i); }
      return out; }
    return { build: build, auto: auto, prep: prep, agg: agg, uniq: uniq, pair: pair, hist: hist, list: list, str: str, monTab: monTab };
  })();
