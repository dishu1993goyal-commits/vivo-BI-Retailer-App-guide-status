  // 💰 EMI validation detail: the money of every finance partner and every state. Subvention (vWork's “Subvention Amount with GST”), cashback of vivo, and vivo's payout = subvention + cashback,
  // as tables, comparison matrices, heatmaps, histograms and trends; then the payout on phones that need a check (late, not activated, pre-activated) and the other columns that had no card yet.
  // The worker counts (invwork.js: epay, erat and the bands eamtb, esubb, ecashb, epayb, eratb, embdb, emony, etenb), so 25 lakh rows stay quick.
  function mHas(K) { return !!(K.sub || K.cash); }
  function mPct(v) { return v == null || v !== v ? "–" : (Math.round(v * 100) / 100).toLocaleString("en-IN") + "%"; }
  function mRs(v) { return v == null || v !== v ? "–" : "₹" + Math.round(v).toLocaleString("en-IN"); }   // ₹1,234 (per validation)
  function mDv(a, b) { return b ? a / b : null; }
  // the measures every money table asks for, by name, so that the rows read the same everywhere
  function mMeas(m, K) {
    var d8 = addDays(istDay(m.at), -8), L = [["n", "Validations", { t: "n" }]];
    if (K.amt) L.push(["amt", "Finance amount ₹", { t: "sum", k: K.amt + ":num" }]); if (K.inv) L.push(["inv", "Invoice amount ₹", { t: "sum", k: K.inv + ":num" }]);
    if (K.sub) L.push(["sub", "Subvention ₹", { t: "sum", k: K.sub + ":num" }], ["wsub", "With subvention", { t: "n", f: [{ k: K.sub + ":num", a: "0.01" }] }]);
    if (K.cash) L.push(["cash", "Cashback ₹", { t: "sum", k: K.cash + ":num" }], ["wcash", "With cashback", { t: "n", f: [{ k: K.cash + ":num", a: "0.01" }] }]);
    L.push(["pay", "vivo payout ₹", { t: "sum", k: "epay" }]); if (K.mbd) L.push(["mbd", "MBD % (average)", { t: "avg", k: K.mbd + ":num" }]); if (K.cost) L.push(["cost", "Total cost ₹", { t: "sum", k: K.cost + ":num" }]);
    if (K.late) L.push(["plate", "Payout on late activations ₹", { t: "sum", k: "epay", f: [yes1(K.late)] }]); if (K.eact && K.ver) L.push(["pna7", "Payout on phones not activated after 7 days ₹", { t: "sum", k: "epay", f: [{ k: K.eact, nul: 1 }, { k: K.ver, a: "2000-01-01", b: d8 }] }]); if (K.pre) L.push(["ppre", "Payout on pre-activated phones ₹", { t: "sum", k: "epay", f: [yes1(K.pre)] }]);
    return L;
  }
  function mRows(P, L) { return P && P.R ? P.R.map(function (r, i) { var v = {}; L.forEach(function (q, j) { v[q[0]] = P.V[j] ? P.V[j].row[i] : null; }); v.ppv = mDv(v.pay, v.n); v.prt = v.amt ? v.pay / v.amt * 100 : null; return { l: r[0] || "(empty)", k: r[0], v: v }; }) : []; }
  function mAll(P, L) { var v = {}; if (!P || !P.V) return v; L.forEach(function (q, j) { v[q[0]] = P.V[j] ? (P.V[j].all != null ? P.V[j].all : 0) : null; }); v.ppv = mDv(v.pay, v.n); v.prt = v.amt ? v.pay / v.amt * 100 : null; return v; }
  function mCards(m, K) {
    if (!mHas(K)) return [];
    var C = INVDASH.C, L = mMeas(m, K), Lm = L.map(function (q) { return q[2]; }), fc = K.fc, z = eDays(m), long1 = z[0] && (Date.parse(z[1]) - Date.parse(z[0])) / 864e5 > 62, ok = function () { var a = [].slice.call(arguments); return function () { return a.every(function (k) { return k === "st" ? true : !!K[k]; }); }; };
    var payI = L.map(function (q) { return q[0]; }).indexOf("pay"), SP = { mm_fc: function (x) { return ["mm_fc", { f: x.f, r: [fc], m: Lm, top: 30, by: payI }]; }, mm_st: function (x) { return ["mm_st", { f: x.f, r: ["st"], m: Lm, top: 40, by: payI }]; } }, spN = function (key) { return key === "st" ? "mm_st" : key === fc ? "mm_fc" : ""; }, pctF = function (v) { return mPct(v); }, shortP = function (v) { return (Math.round(v * 10) / 10) + "%"; };
    var out = [
      { id: "m_kpi", t: "Money at a glance", sub: "vivo's payout to the finance partners: subvention + cashback", sz: 2, lv: 1, a: "smu", ok: function () { return true; }, sp: function () { return []; },
        list: function (x) { var Z = []; mTiles(x, K, function (l, v, s, f, c) { Z.push({ l: l, v: String(v), s: s || "", f: f, c: c || "" }); }); return Z; },
        draw: function (x) { var Z = this.list(x); return Z.length ? '<div class="vd-ks" style="margin:0">' + Z.map(function (q) { return '<div class="vd-k ' + q.c + '"' + (q.f ? ' data-f="' + C.esc(JSON.stringify(q.f)) + '"' : "") + "><span>" + C.esc(q.l) + "</span><b>" + C.esc(q.v) + "</b><small>" + C.esc(q.s) + "</small></div>"; }).join("") + "</div>" : C.none(); },
        tab: function (x) { return { h: ["Figure", "Value", "Note"], r: this.list(x).map(function (q) { return [q.l, q.v, q.s]; }) }; } },
      mTab("m_fc", "Finance partners: money", "validations, subvention, cashback and vivo's payout of every finance partner", fc, 30, { lv: 1, ok: ok("fc") }),
      mTab("m_st", "States: money", "the same, state by state", "st", 40, { lv: 1 }),
      mShare("m_fcsh", "Share of the business and of the payout", "a finance partner that takes more of the payout than of the validations costs more per phone", fc, { ok: ok("fc") }),
      mShare("m_stsh", "States: share of the business and of the payout", "", "st", { lv: 2 }),
      mSplit("m_fcsp", "Subvention and cashback by finance partner", "₹, summed", fc, { ok: function () { return !!(fc && K.sub && K.cash); } }),
      mSplit("m_stsp", "Subvention and cashback by state", "₹, summed", "st", { lv: 2, ok: function () { return !!(K.sub && K.cash); } }),
      mRate("m_fcrt", "Payout rate by finance partner", "vivo's payout as a share of the finance amount", fc, { ok: ok("fc", "amt") }),
      mRate("m_strt", "Payout rate by state", "vivo's payout as a share of the finance amount", "st", { ok: ok("amt") }),
      mHeat("m_hpay", "Payout: finance partner × state", "₹ of subvention + cashback; the darker, the more", fc, "st", { t: "sum", k: "epay" }, { lv: 1, ok: ok("fc"), fmt: rs1 }),
      mHeat("m_hppv", "Payout per validation: finance partner × state", "₹ on average", fc, "st", { t: "avg", k: "epay" }, { ok: ok("fc"), fmt: mRs, short: function (v) { return NF(Math.round(v)); } }),
      mHeat("m_hprt", "Payout rate: finance partner × state", "payout as % of the finance amount", fc, "st", [{ t: "sum", k: "epay" }, { t: "sum", k: (K.amt || "") + ":num" }], { ok: ok("fc", "amt"), fmt: pctF, short: shortP, pct: 1 }),
      mHeat("m_hsub", "Subvention: finance partner × state", "₹ summed", fc, "st", { t: "sum", k: (K.sub || "") + ":num" }, { ok: ok("fc", "sub"), fmt: rs1 }),
      mHeat("m_hcash", "Cashback: finance partner × state", "₹ summed", fc, "st", { t: "sum", k: (K.cash || "") + ":num" }, { ok: ok("fc", "cash"), fmt: rs1 }),
      mHeat("m_hcsh", "Phones with cashback: finance partner × state", "% of the validations", fc, "st", [{ t: "n", f: [{ k: (K.cash || "") + ":num", a: "0.01" }] }, { t: "n" }], { ok: ok("fc", "cash"), fmt: pctF, short: shortP, pct: 1 }),
      mTrend(),
      { id: "m_mony", t: "Subvention and cashback, how they combine", sub: "validations", sz: 1, lv: 1, a: "sm", ok: function () { return true; }, sp: function (x) { return [["m_mony", { f: x.f, r: ["emony"] }]]; }, draw: function (x) { var P = x.R.m_mony; return P && P.R ? C.donut(P.R.map(function (r, i) { return { l: r[0] || "(empty)", v: P.V[0].row[i], c: { "Subvention and cashback": C.ser[6], "Subvention only": C.ser[0], "Cashback only": C.ser[1], "Neither": C.rest }[r[0]] || C.rest, f: [{ k: "emony", in: [r[0]] }] }; })) : C.none(); }, tab: function (x) { var P = x.R.m_mony; return { h: ["Kind", "Validations"], r: (P && P.R || []).map(function (r, i) { return [r[0], P.V[0].row[i]]; }), ch: "bar" }; } },
      mHeat("m_hmony", "Finance partners: subvention and cashback", "validations of each kind; the darker, the more in this finance partner", fc, "emony", { t: "n" }, { ok: ok("fc"), by: "row" }),
      mRisk("m_risk", "Payout on phones that need a check", "subvention and cashback paid on late activations, on phones not activated 7 days after the validation and on pre-activated phones", fc, { lv: 1, ok: function () { return !!(fc && (K.late || K.pre || (K.eact && K.ver))); } }),
      mRisk("m_rskst", "Payout on phones that need a check, state by state", "", "st", { ok: function () { return !!(K.late || K.pre || (K.eact && K.ver)); } }),
      mHist("m_hamt", "Finance amount: how it spreads", "validations per finance amount band", "eamtb", { ok: ok("amt"), lv: 1 }),
      mHist("m_hsb", "Subvention per phone: how it spreads", "validations per band", "esubb", { ok: ok("sub") }),
      mHist("m_hcb", "Cashback per phone: how it spreads", "validations per band", "ecashb", { ok: ok("cash") }),
      mHist("m_hpb", "vivo payout per phone: how it spreads", "validations per band of subvention + cashback", "epayb", {}),
      mHist("m_hrb", "Payout rate: how it spreads", "validations per band of payout as % of the finance amount", "eratb", { ok: ok("amt") }),
      mHeat("m_hamtf", "Finance amount bands by finance partner", "validations; the darker, the more in this finance partner", fc, "eamtb", { t: "n" }, { ok: ok("fc", "amt"), by: "row" }),
      mHeat("m_hamts", "Finance amount bands by state", "validations; the darker, the more in this state", "st", "eamtb", { t: "n" }, { ok: ok("amt"), by: "row" }),
      mHeat("m_hmbd", "MBD % bands by finance partner", "validations; the darker, the more in this finance partner", fc, "embdb", { t: "n" }, { ok: ok("fc", "mbd"), by: "row" }),
      mMbd(),
      mHeat("m_hten", "Tenure by finance partner", "validations; the darker, the more in this finance partner", fc, "etenb", { t: "n" }, { ok: function () { return !!(fc && (K.ten || K.schs)); }, by: "row" }),
      mTab("m_ten", "Tenure: money", "validations and payout per tenure", "etenb", 30, { ok: function () { return !!(K.ten || K.schs); }, order: "name" }),
      mTab("m_sch", "Schemes with the most payout", "scheme as vWork gives it", K.schs || K.sch, 20, { ok: function () { return !!(K.schs || K.sch); }, by: "pay" }),
      mHeat("m_hsch", "Schemes by finance partner", "payout ₹; the darker, the more", K.schs || K.sch, fc, { t: "sum", k: "epay" }, { ok: function () { return !!(fc && (K.schs || K.sch)); }, fmt: rs1, n: 15 }),
      mHeat("m_hband", "Price bands by finance partner", "payout ₹; the darker, the more", K.band, fc, { t: "sum", k: "epay" }, { ok: ok("band", "fc"), fmt: rs1 }),
      mHeat("m_hch", "Channels by finance partner", "payout ₹; the darker, the more", K.ch, fc, { t: "sum", k: "epay" }, { ok: ok("ch", "fc"), fmt: rs1 }),
      mTab("m_mod", "Models with the most payout", "", K.sku ? "model" : "", 25, { ok: ok("sku"), by: "pay" }),
      mTab("m_sto", "Stores with the most payout", "", K.store ? K.store + "@" : "", 25, { ok: ok("store"), by: "pay" }),
      mPareto(),
      mTab("m_pc", "Partner categories: money", "", K.pc, 12, { ok: ok("pc") }), mTab("m_pt", "Partners: money", "", K.pt, 20, { ok: ok("pt") }),
      c2("m_scht", "Scheme types", "validations", "donut", K.scht, 8, ok("scht")), c2("m_upg", "Upgrade partners", "validations", "bars", K.upg, 12, ok("upg"), [K.upg ? { k: K.upg, nn: 1 } : null].filter(Boolean)),
      c2("m_obr", "Old phone brands", "trade-in validations", "bars", K.obr, 12, ok("obr"), [K.obr ? { k: K.obr, nn: 1 } : null].filter(Boolean)), c2("m_pser", "Product series", "validations", "donut", K.pser, 8, ok("pser")),
      mPlan()
    ];
    return out;
    function c2(id, t, s, type, r, n, okf, f) { return INVDASH.card({ id: id, t: t, s: s, type: type, r: r, n: n, f: f || [] }, { lv: 2, ok: okf }); }
    // a money table: one line per finance partner / state / …
    function mTab(id, t, sub, key, top, o) {
      o = o || {}; var by = o.by ? L.map(function (q) { return q[0]; }).indexOf(o.by) : 0, nm = { m_fc: "Finance partner", m_st: "State", m_ten: "Tenure", m_sch: "Scheme", m_mod: "Model", m_sto: "Store", m_pc: "Partner category", m_pt: "Partner" }[id] || "Entry";
      return { id: id, t: t, sub: sub, sz: 2, lv: o.lv || 2, a: "sm", ok: o.ok || function () { return !!key; }, sp: function (x) { var q = SP[spN(key)]; return [q ? q(x) : [id, { f: x.f, r: [key], m: Lm, top: top, by: by > 0 ? by : 0, order: o.order || "value" }]]; }, ser: function (x) { return mRows(x.R[spN(key) || id], L).filter(function (r) { return !/^Others \(/.test(r.l); }); },
        draw: function (x, w, n) {
          var S = this.ser(x).slice(0, n || 12), wide = w > 480, H = [nm, wide ? "Validations" : "EMI"].concat(K.amt && wide ? ["Finance amount"] : [], K.sub && wide ? ["Subvention"] : [], K.cash && wide ? ["Cashback"] : [], ["Payout", wide ? "Per validation" : "Per phone"], K.amt ? [wide ? "% of finance" : "Rate"] : [], K.cash && wide ? ["With cashback"] : []), f = {};
          H.forEach(function (h, j) { if (/^(Finance amount|Subvention|Cashback|Payout)$/.test(h)) f[j] = rs1; if (/^(Per validation|Per phone)$/.test(h)) f[j] = mRs; if (/^(% of finance|Rate|With cashback)$/.test(h)) f[j] = mPct; });
          return S.length ? C.table(H, S.map(function (r) { var v = r.v; return { v: [trim1(r.l, wide ? 50 : 22), v.n].concat(K.amt && wide ? [v.amt] : [], K.sub && wide ? [v.sub] : [], K.cash && wide ? [v.cash] : [], [v.pay, v.ppv], K.amt ? [v.prt] : [], K.cash && wide ? [pc1(v.wcash, v.n)] : []), f: INVDASH.dimF(key, r.k) }; }), { bar: wide ? H.indexOf("Payout") : 0, fmt: f }) + (wide ? "" : '<div class="vd-cap">Payout = subvention + cashback. Rate = payout as % of the finance amount.</div>') : C.none();
        },
        tab: function (x) { return { h: [nm].concat(L.map(function (q) { return q[1]; }), ["Payout per validation ₹"], K.amt ? ["Payout, % of finance amount"] : [], K.sub ? ["With subvention %"] : [], K.cash ? ["With cashback %"] : []), r: this.ser(x).map(function (r) { var v = r.v; return [r.l].concat(L.map(function (q) { var y = v[q[0]]; return y == null ? "" : /^(mbd|fee)$/.test(q[0]) ? Math.round(y * 100) / 100 : Math.round(y); }), [v.ppv == null ? "" : Math.round(v.ppv)], K.amt ? [v.prt == null ? "" : Math.round(v.prt * 100) / 100] : [], K.sub ? [pc1(v.wsub, v.n)] : [], K.cash ? [pc1(v.wcash, v.n)] : []); }) }; } };
    }
    // share of the validations next to the share of the payout
    function mShare(id, t, sub, key, o) {
      o = o || {}; return { id: id, t: t, sub: sub, sz: 1, lv: o.lv || 1, a: "sm", ok: o.ok || function () { return !!key; }, sp: function (x) { return [SP[spN(key)](x)]; },
        ser: function (x) { var P = x.R[spN(key)], A = mAll(P, L); return mRows(P, L).filter(function (r) { return !/^Others \(/.test(r.l); }).sort(function (a, b) { return b.v.n - a.v.n; }).map(function (r) { return { l: r.l, k: r.k, v: [pc1(r.v.n, A.n), pc1(r.v.pay, A.pay)] }; }); },
        draw: function (x) { var S = this.ser(x); return S.length ? C.group(S.slice(0, 10).map(function (r) { return { l: trim1(r.l, 24), v: r.v, f: INVDASH.dimF(key, r.k) }; }), ["Validations", "Payout"], { fmt: C.pt, cs: [C.ser[0], C.ser[1]] }) : C.none(); }, tab: function (x) { return { h: ["Entry", "Share of the validations %", "Share of the payout %"], r: this.ser(x).map(function (r) { return [r.l].concat(r.v); }) }; } };
    }
    function mSplit(id, t, sub, key, o) {
      o = o || {}; return { id: id, t: t, sub: sub, sz: 1, lv: o.lv || 1, a: "sm", ok: o.ok, sp: function (x) { return [SP[spN(key)](x)]; },
        ser: function (x) { return mRows(x.R[spN(key)], L).filter(function (r) { return !/^Others \(/.test(r.l); }).map(function (r) { return { l: r.l, k: r.k, v: [r.v.sub || 0, r.v.cash || 0] }; }); },
        draw: function (x) { var S = this.ser(x); return S.length ? C.stackb(S.slice(0, 10).map(function (r) { return { l: trim1(r.l, 24), v: r.v, f: function () { return INVDASH.dimF(key, r.k); } }; }), ["Subvention", "Cashback"], { cs: [C.ser[0], C.ser[1]], abs: 1, fmt: rs1 }) : C.none(); }, tab: function (x) { return { h: ["Entry", "Subvention ₹", "Cashback ₹"], r: this.ser(x).map(function (r) { return [r.l, Math.round(r.v[0]), Math.round(r.v[1])]; }) }; } };
    }
    function mRate(id, t, sub, key, o) {
      o = o || {}; return { id: id, t: t, sub: sub, sz: 1, lv: o.lv || 1, a: "sm", ok: o.ok, sp: function (x) { return [SP[spN(key)](x)]; },
        ser: function (x) { return mRows(x.R[spN(key)], L).map(function (r) { return { l: r.l, k: r.k, n: r.v.n, p: r.v.pay, a: r.v.amt, r: r.v.prt || 0 }; }).filter(function (r) { return r.n >= 20 && !/^Others \(/.test(r.l); }).sort(function (a, b) { return b.r - a.r; }); },
        draw: function (x, w, n) { var S = this.ser(x), A = mAll(x.R[spN(key)], L), av = A.prt || 0; return S.length ? C.bars(S.slice(0, n || 12).map(function (r) { return { l: trim1(r.l, 24), s: rs1(r.p) + " of " + rs1(r.a), v: Math.round(r.r * 100) / 100, c: r.r > av * 1.3 ? "#ec4647" : r.r > av ? "#f2a600" : "#00b894", f: INVDASH.dimF(key, r.k) }; }), { fmt: mPct }) + '<div class="vd-cap">All together ' + mPct(av) + ". Red: over 1.3 times that.</div>" : C.none("Too few validations to compare"); },
        tab: function (x) { return { h: ["Entry", "Payout, % of finance amount", "Payout ₹", "Finance amount ₹", "Validations"], r: this.ser(x).map(function (r) { return [r.l, Math.round(r.r * 100) / 100, Math.round(r.p), Math.round(r.a), r.n]; }), ch: "bar" }; } };
    }
    // rows × columns; meas = one measure, or [numerator, denominator] for a rate
    function mHeat(id, t, sub, r, c, meas, o) {
      o = o || {}; var two = Array.isArray(meas);
      return { id: id, t: t, sub: sub, sz: 2, lv: o.lv || 2, a: "sm", ok: o.ok || function () { return !!(r && c); }, sp: function (x) { return [[id, { f: x.f, r: [r], c: [c], m: two ? meas : [meas], top: o.n || 14, topc: 14 }]]; },
        mat: function (x) { var P = x.R[id]; if (!P || !P.R || !P.R.length) return null; var nc = P.C.length, cell = function (i, j) { if (!two) return P.V[0].cell[i * nc + j]; var b = P.V[1].cell[i * nc + j]; return b ? P.V[0].cell[i * nc + j] / b * 100 : null; }, tot = P.R.map(function (_, i) { if (!two) return o.fmt === mRs ? null : P.V[0].row[i]; var b = P.V[1].row[i]; return b ? P.V[0].row[i] / b * 100 : null; }); return { R: P.R.map(function (q) { return q[0] || "(empty)"; }), Rk: P.R.map(function (q) { return q[0]; }), C: P.C.map(function (q) { return q[0] || "(empty)"; }), Ck: P.C.map(function (q) { return q[0]; }), V: P.R.map(function (_, i) { return P.C.map(function (_, j) { return cell(i, j); }); }), T: tot }; },
        draw: function (x) { var M = this.mat(x); if (!M) return C.none(); var oth = function (s) { return /^Others \(/.test(s); }; return C.heat(M.R, M.C.map(function (s) { return trim1(s, 18); }), M.V, { fmt: o.fmt || NF, short: o.short, by: o.by, tot: M.T.some(function (v) { return v != null; }) ? M.T : null, f: function (i, j) { return oth(M.R[i]) || oth(M.C[j]) ? null : INVDASH.dimF(r, M.Rk[i]).concat(INVDASH.dimF(c, M.Ck[j])); } }); },
        tab: function (x) { var M = this.mat(x); if (!M) return { h: [], r: [] }; return { h: [""].concat(M.C), r: M.R.map(function (l, i) { return [l].concat(M.V[i].map(function (v) { return v == null ? "" : two || o.pct ? Math.round(v * 100) / 100 : Math.round(v); })); }) }; } };
    }
    function mHist(id, t, sub, key, o) {
      o = o || {}; return { id: id, t: t, sub: sub, sz: 1, lv: o.lv || 2, a: "sm", ok: o.ok || function () { return true; }, sp: function (x) { return [[id, { f: x.f, r: [key], m: [{ t: "n" }, { t: "sum", k: "epay" }], order: "name" }]]; },
        ser: function (x) { var P = x.R[id]; return P && P.R ? P.R.map(function (r, i) { return { l: r[0], n: P.V[0].row[i], p: P.V[1].row[i] }; }).filter(function (r) { return r.l !== "" && !/^Others \(/.test(r.l); }) : []; },
        draw: function (x, w) { var S = this.ser(x); return S.length ? C.cols(S.map(function (r) { return r.l.replace(/^Up to /, "≤ "); }), [{ n: "Validations", v: S.map(function (r) { return r.n; }) }], { w: w, h: 200, f: function (i) { return [{ k: key, in: [S[i].l] }]; } }) : C.none(); },
        tab: function (x) { return { h: ["Band", "Validations", "vivo payout ₹"], r: this.ser(x).map(function (r) { return [r.l, r.n, Math.round(r.p)]; }), ch: "col" }; } };
    }
    function mRisk(id, t, sub, key, o) {
      o = o || {}; var R = [["plate", "Late"], ["pna7", "Not activated"], ["ppre", "Pre-activated"]].filter(function (q) { return L.some(function (y) { return y[0] === q[0]; }); });
      return { id: id, t: t, sub: sub, sz: 2, lv: o.lv || 2, a: "sm", ok: o.ok, sp: function (x) { return [SP[spN(key)](x)]; }, ser: function (x) { return mRows(x.R[spN(key)], L).filter(function (r) { return !/^Others \(/.test(r.l) && R.some(function (q) { return r.v[q[0]] > 0; }); }).sort(function (a, b) { var s = function (r) { return R.reduce(function (t, q) { return t + (r.v[q[0]] || 0); }, 0); }; return s(b) - s(a); }); },
        draw: function (x, w, n) { var S = this.ser(x), wide = w > 480, H = [key === "st" ? "State" : "Finance partner", "Payout"].concat(R.map(function (q) { return q[1]; }), wide ? ["Share of payout"] : []), f = {}; H.forEach(function (h, j) { if (j) f[j] = rs1; }); if (wide) f[H.length - 1] = mPct; return S.length ? C.table(H, S.slice(0, n || 12).map(function (r) { var a = R.reduce(function (t, q) { return t + (r.v[q[0]] || 0); }, 0); return { v: [trim1(r.l, wide ? 40 : 18), r.v.pay].concat(R.map(function (q) { return r.v[q[0]] || 0; }), wide ? [r.v.pay ? Math.min(100, a / r.v.pay * 100) : 0] : []), f: INVDASH.dimF(key, r.k) }; }), { fmt: f }) + '<div class="vd-cap">Money that was paid on phones that are worth a second look before the settlement. A phone can stand in two of these columns.</div>' : C.none("✓ No payout on such phones"); },
        tab: function (x) { return { h: [key === "st" ? "State" : "Finance partner", "Payout ₹"].concat(R.map(function (q) { return "Payout, " + q[1].toLowerCase() + " ₹"; })), r: this.ser(x).map(function (r) { return [r.l, Math.round(r.v.pay)].concat(R.map(function (q) { return Math.round(r.v[q[0]] || 0); })); }) }; } };
    }
    function mTrend() {
      var tk = K.ver ? K.ver + (long1 ? ":week" : ":day") : "", a0 = z[0] || addDays(z[1], -59);
      return { id: "m_trend", t: "Payout per " + (long1 ? "week" : "day"), sub: "subvention and cashback, ₹", sz: 2, lv: 1, a: "smu", ok: function () { return !!K.ver; }, sp: function (x) { return [["m_trend", { f: x.f.concat([{ k: K.ver, a: a0, b: z[1] }]), r: [tk], m: [{ t: "sum", k: "epay" }].concat(K.sub ? [{ t: "sum", k: K.sub + ":num" }] : [], K.cash ? [{ t: "sum", k: K.cash + ":num" }] : []), order: "name", top: 400 }]]; },
        ser: function (x) { var P = x.R.m_trend; return P && P.R ? P.R.map(function (r, i) { return { l: r[0], v: P.V.map(function (v) { return v.row[i] || 0; }) }; }).filter(function (r) { return r.l; }) : []; },
        draw: function (x, w) { var S = this.ser(x).slice(-62), Ser = []; if (!S.length) return C.none(); if (K.sub) Ser.push({ n: "Subvention", v: S.map(function (r) { return r.v[1]; }), c: C.ser[0] }); if (K.cash) Ser.push({ n: "Cashback", v: S.map(function (r) { return r.v[K.sub ? 2 : 1]; }), c: C.ser[1] }); return C.cols(S.map(function (r) { return C.dl(r.l); }), Ser, { w: w, h: 210, stack: 1, fmt: rs1, f: function (i) { return [{ k: K.ver, a: S[i].l, b: long1 ? addDays(S[i].l, 6) : S[i].l }]; } }); },
        tab: function (x) { return { h: [long1 ? "Week from" : "Day", "Payout ₹"].concat(K.sub ? ["Subvention ₹"] : [], K.cash ? ["Cashback ₹"] : []), r: this.ser(x).map(function (r) { return [r.l].concat(r.v.map(Math.round)); }), ch: "col" }; } };
    }
    function mMbd() {   // what vWork's MBD % says next to what was paid as subvention
      return { id: "m_mbd", t: "Subvention against MBD %", sub: "per finance partner: the average MBD % that vWork gives, and the subvention as % of the finance amount and of the invoice amount", sz: 2, lv: 2, a: "sm", ok: function () { return !!(fc && K.mbd && K.sub && K.amt); },
        sp: function (x) { return [["m_mbd", { f: x.f, r: [fc], m: [{ t: "n" }, { t: "avg", k: K.mbd + ":num" }, { t: "sum", k: K.sub + ":num" }, { t: "sum", k: K.amt + ":num" }].concat(K.inv ? [{ t: "sum", k: K.inv + ":num" }] : []), top: 20 }]]; },
        ser: function (x) { var P = x.R.m_mbd; return P && P.R ? P.R.map(function (r, i) { var g = function (j) { return P.V[j] ? P.V[j].row[i] : null; }; return { l: r[0] || "(empty)", k: r[0], n: g(0), mbd: g(1), sf: g(3) ? g(2) / g(3) * 100 : null, si: K.inv && g(4) ? g(2) / g(4) * 100 : null }; }).filter(function (r) { return !/^Others \(/.test(r.l); }) : []; },
        draw: function (x) { var S = this.ser(x), f = { 2: mPct, 3: mPct, 4: mPct }; return S.length ? C.table(["Finance partner", "Validations", "MBD % (avg)", "Subvention, % of finance"].concat(K.inv ? ["… of invoice"] : []), S.slice(0, 14).map(function (r) { return { v: [trim1(r.l, 30), r.n, r.mbd, r.sf].concat(K.inv ? [r.si] : []), f: INVDASH.dimF(fc, r.k) }; }), { fmt: f }) + '<div class="vd-cap">A big gap between the MBD % and the subvention share is a question for the settlement with that finance partner, not a proof of an error.</div>' : C.none(); },
        tab: function (x) { return { h: ["Finance partner", "Validations", "MBD % (average)", "Subvention, % of finance amount"].concat(K.inv ? ["Subvention, % of invoice amount"] : []), r: this.ser(x).map(function (r) { var q = function (v) { return v == null ? "" : Math.round(v * 100) / 100; }; return [r.l, r.n, q(r.mbd), q(r.sf)].concat(K.inv ? [q(r.si)] : []); }) }; } };
    }
    function mPareto() {   // how few stores take most of the payout
      var ks = K.store ? K.store + "@" : ""; return { id: "m_par", t: "How few stores take most of the payout", sub: "stores sorted by their payout, and the share they add up to", sz: 1, lv: 2, a: "sm", ok: function () { return !!ks; }, sp: function (x) { return [["m_par", { f: x.f, r: [ks], m: [{ t: "sum", k: "epay" }], top: 100000 }]]; },
        ser: function (x) { var P = x.R.m_par; return P && P.R ? P.R.map(function (r, i) { return P.V[0].row[i] || 0; }).filter(function (v) { return v > 0; }).sort(function (a, b) { return b - a; }) : []; },
        draw: function (x, w) { var V = this.ser(x); if (!V.length) return C.none(); var t = V.reduce(function (a, b) { return a + b; }, 0), s = 0, k = 0; for (; k < V.length && s < t * 0.8; k++) s += V[k]; return C.pareto(V.length > 400 ? V.slice(0, 400) : V, { w: w }) + '<div class="vd-cap">' + NF(k) + " of " + NF(V.length) + " stores with a payout (" + pc1(k, V.length) + "%) take 80% of it.</div>"; },
        tab: function (x) { var V = this.ser(x), t = V.reduce(function (a, b) { return a + b; }, 0), s = 0; return { h: ["Stores", "Payout ₹", "Share so far %"], r: V.slice(0, 2000).map(function (v, i) { s += v; return [i + 1, Math.round(v), pc1(s, t)]; }) }; } };
    }
    function mPlan() {   // V-Shield plans: how many and their value per partner
      return { id: "m_plan", t: "V-Shield plans", sub: "plans sold with the EMI and their value", sz: 1, lv: 2, a: "sm", ok: function () { return !!(K.vsh && K.plan); }, sp: function (x) { return [["m_plan", { f: x.f.concat([{ k: K.vsh, nn: 1 }]), r: [K.vsh], m: [{ t: "n" }, { t: "sum", k: K.plan + ":num" }], top: 12 }]]; },
        draw: function (x) { var P = x.R.m_plan; return P && P.R && P.R.length ? C.table(["V-Shield partner", "Plans", "Plan value"], P.R.map(function (r, i) { return { v: [trim1(r[0] || "(empty)", 30), P.V[0].row[i], P.V[1].row[i]], f: INVDASH.dimF(K.vsh, r[0]) }; }), { fmt: { 2: rs1 }, bar: 1 }) : C.none(); }, tab: function (x) { var P = x.R.m_plan; return { h: ["V-Shield partner", "Plans", "Plan value ₹"], r: (P && P.R || []).map(function (r, i) { return [r[0], P.V[0].row[i], Math.round(P.V[1].row[i])]; }) }; } };
    }
  }
  // ---------- tiles, findings and the figures for the AI
  function mMs(m, K) { if (!mHas(K)) return []; var L = [["pay", { t: "sum", k: "epay" }], ["wpay", { t: "n", f: [{ k: "epay", a: "0.01" }] }]]; if (K.sub) L.push(["sub", { t: "sum", k: K.sub + ":num" }]); if (K.cash) L.push(["cash", { t: "sum", k: K.cash + ":num" }]); if (K.amt) L.push(["amt", { t: "sum", k: K.amt + ":num" }]); var d8 = addDays(istDay(m.at), -8); if (K.late) L.push(["plate", { t: "sum", k: "epay", f: [yes1(K.late)] }]); if (K.eact && K.ver) L.push(["pna7", { t: "sum", k: "epay", f: [{ k: K.eact, nul: 1 }, { k: K.ver, a: "2000-01-01", b: d8 }] }]); if (K.pre) L.push(["ppre", { t: "sum", k: "epay", f: [yes1(K.pre)] }]); return L; }
  function mTiles(x, K, t) {
    var F = x.F, n = F.n || 0; if (!mHas(K) || F.pay == null) return; t("vivo payout", rs1(F.pay), (K.sub && K.cash ? "subvention + cashback" : K.sub ? "subvention" : "cashback") + ", on " + NF(F.wpay || 0) + " phones");
    if (K.sub) t("Subvention", rs1(F.sub), F.pay ? pc1(F.sub, F.pay) + "% of the payout" : ""); if (K.cash) t("Cashback", rs1(F.cash), F.pay ? pc1(F.cash, F.pay) + "% of the payout" : "");
    t("Payout per validation", mRs(mDv(F.pay, n)), F.wpay ? mRs(F.pay / F.wpay) + " per phone with a payout" : ""); if (K.amt && F.amt) t("Payout rate", mPct(F.pay / F.amt * 100), "of the finance amount");
    var risk = (F.plate || 0) + (F.pna7 || 0) + (F.ppre || 0); if (risk) t("Payout to check", rs1(risk), "on late, not activated or pre-activated phones", null, "a");
  }
  function mTabs(m, K, f) { if (!mHas(K)) return []; var L = mMeas(m, K).map(function (q) { return q[2]; }), o = []; var pI = mMeas(m, K).map(function (q) { return q[0]; }).indexOf("pay"); if (K.fc) o.push(["mm_fc", { f: f, r: [K.fc], m: L, top: 30, by: pI }]); o.push(["mm_st", { f: f, r: ["st"], m: L, top: 40, by: pI }]); if (K.fc) o.push(["tm_fs", { f: f, r: [K.fc], c: ["st"], m: [{ t: "sum", k: "epay" }, { t: "sum", k: (K.amt || "") + ":num" }], top: 8, topc: 30 }]); return o; }
  function mFind(x, m, K) {
    var F = x.F, L = [], n = F.n || 0, add = function (s, t, f) { L.push({ s: s, t: t, f: f || null }); }, M = mMeas(m, K); if (!mHas(K) || !F.pay) return L;
    var A = mRows(x.R.mm_fc, M).filter(function (r) { return !/^Others \(/.test(r.l); }), S = mRows(x.R.mm_st, M).filter(function (r) { return !/^Others \(/.test(r.l); }), avg = F.amt ? F.pay / F.amt * 100 : null;
    add("info", "vivo's payout to the finance partners is " + rs1(F.pay) + (K.sub && K.cash ? ": subvention " + rs1(F.sub) + ", cashback " + rs1(F.cash) : "") + (avg != null ? ", " + mPct(avg) + " of the finance amount" : "") + ".");
    if (A.length > 1) { var top = A.slice().sort(function (a, b) { return b.v.pay - a.v.pay; })[0], sp = pc1(top.v.pay, F.pay), sn = pc1(top.v.n, n); add(sp - sn > 10 ? "warn" : "info", top.l + " takes " + sp + "% of the payout for " + sn + "% of the validations" + (top.v.ppv != null ? " (" + mRs(top.v.ppv) + " per validation)" : "") + ".", INVDASH.dimF(K.fc, top.k)); }
    if (avg && A.length > 1) { var hi = A.filter(function (r) { return r.v.n >= 50 && r.v.prt != null; }).sort(function (a, b) { return b.v.prt - a.v.prt; })[0]; if (hi && hi.v.prt > avg * 1.3) add("warn", "Among the finance partners " + hi.l + " costs vivo the most: " + mPct(hi.v.prt) + " of the finance amount, against " + mPct(avg) + " for all.", INVDASH.dimF(K.fc, hi.k)); }
    if (avg && S.length > 1) { var hs = S.filter(function (r) { return r.v.n >= 50 && r.v.prt != null; }).sort(function (a, b) { return b.v.prt - a.v.prt; })[0]; if (hs && hs.v.prt > avg * 1.3) add("warn", hs.l + " has the highest payout rate of the states: " + mPct(hs.v.prt) + " of the finance amount, against " + mPct(avg) + " for all.", INVDASH.dimF("st", hs.k)); }
    if (F.pna7) add(F.pna7 > F.pay * 0.02 ? "crit" : "ser", rs1(F.pna7) + " of subvention and cashback was paid on phones that are still not activated 7 days after the validation.", [{ k: K.eact, nul: 1 }, { k: K.ver, a: "2000-01-01", b: addDays(istDay(m.at), -8) }]);
    if (F.plate) add("warn", rs1(F.plate) + " of the payout is on phones with a late activation.", [yes1(K.late)]); if (F.ppre) add("warn", rs1(F.ppre) + " of the payout is on phones that were active before the validation.", [yes1(K.pre)]);
    return L;
  }
  function mAct(y) { var t = y.t; return /still not activated 7 days/.test(t) ? { who: "Affordability team", do: "Hold these phones out of the next settlement until the stores confirm the hand-over." } : /payout is on phones/.test(t) ? { who: "Affordability team", do: "Go through these phones with the finance partner before the settlement." } : /costs vivo the most|highest payout rate/.test(t) ? { who: "Affordability team", do: "Compare the schemes and the MBD % of this finance partner or state with the others." } : /takes .* of the payout/.test(t) ? { who: "Affordability team", do: "Check whether this finance partner's schemes are worth their cost per phone." } : null; }
  function mFacts(x, m, K, det) {
    var F = x.F, M = mMeas(m, K), L = []; if (!mHas(K) || F.pay == null) return ""; var avg = F.amt ? F.pay / F.amt * 100 : null;
    L.push("\nMONEY (vivo's payout = subvention + cashback): payout " + rs1(F.pay) + (K.sub ? ", subvention " + rs1(F.sub) : "") + (K.cash ? ", cashback " + rs1(F.cash) : "") + (avg != null ? ", " + mPct(avg) + " of the finance amount" : "") + ", " + mRs(mDv(F.pay, F.n)) + " per validation." + (F.pna7 ? " Payout on phones not activated 7 days after the validation: " + rs1(F.pna7) + "." : "") + (F.plate ? " On late activations: " + rs1(F.plate) + "." : "") + (F.ppre ? " On pre-activated phones: " + rs1(F.ppre) + "." : ""));
    var tb = function (h, k, top) { var A = mRows(x.R[k], M).filter(function (r) { return !/^Others \(/.test(r.l); }); if (!A.length) return; L.push("\n" + h + ":"); A.slice(0, top).forEach(function (r) { var v = r.v; L.push("- " + r.l + ": " + NF(v.n) + " validations" + (v.amt ? ", finance " + rs1(v.amt) : "") + (K.sub ? ", subvention " + rs1(v.sub) : "") + (K.cash ? ", cashback " + rs1(v.cash) + " (" + pc1(v.wcash, v.n) + "% with cashback)" : "") + ", payout " + rs1(v.pay) + ", " + mRs(v.ppv) + " per validation" + (v.prt != null ? ", " + mPct(v.prt) + " of finance" : "") + (v.mbd != null && K.mbd ? ", average MBD " + mPct(v.mbd) : "")); }); };
    tb("MONEY BY FINANCE PARTNER (most payout first)", "mm_fc", det ? 16 : 8); tb("MONEY BY STATE (most payout first)", "mm_st", det ? 27 : 10);
    var P = x.R.tm_fs; if (P && P.R && P.R.length) { var nc = P.C.length; L.push("\nPAYOUT RATE, FINANCE PARTNER × STATE (% of the finance amount):"); P.R.slice(0, det ? 8 : 5).forEach(function (r, i) { if (/^Others \(/.test(r[0])) return; var c = P.C.map(function (q, j) { var b = P.V[1].cell[i * nc + j]; return b && !/^Others \(/.test(q[0]) ? q[0] + " " + mPct(P.V[0].cell[i * nc + j] / b * 100) : ""; }).filter(Boolean).slice(0, det ? 30 : 12); L.push("- " + (r[0] || "(empty)") + ": " + c.join(", ")); }); }
    return L.join("\n");
  }
