  // ================= 🔎 the checks: every payout line against the IMEI's block / release history (latest successful call = final status) =================
  var PF_FLAGS = [   // key, severity (3 fraud: wrong payout · 2 suspected fraud · 1 data issue · 0 info, not counted), short name, what it means
    ["NOBLOCK", 3, "Never blocked", "Payout claimed, but the paid partner has no successful block of this IMEI in the API logs."],
    ["BLKFAIL", 3, "Block failed", "Every block request on this IMEI failed, yet payout was claimed."],
    ["QUERY", 3, "Only checked, never blocked", "The partner only called the query (no-block) API, never a successful block."],
    ["RELEASED", 3, "Released (unblocked) now", "The paid partner's latest successful block / release on this IMEI is a release, so the EMI isn't live — payout should be recovered."],
    ["RELCLAIM", 3, "Released at payout time", "At the end of the payout month the IMEI was released, not blocked (it was blocked again later)."],
    ["RECLAIM", 3, "Block → claim → unblock → re-block → claim", "Paid in an earlier month, then released and blocked again, and paid again."],
    ["DUPPREV", 3, "Already paid in an earlier month", "The same IMEI was already settled in an earlier month."],
    ["DUPSAME", 3, "Duplicate in the same month", "The same IMEI appears more than once in the same month's payout."],
    ["TWOPART", 3, "Claimed by two partners", "Different partners claimed payout on the same IMEI."],
    ["OTHERP", 3, "Blocked by another partner", "Only a different EMI partner blocked this IMEI; the partner that was paid never blocked it."],
    ["ACTPRE", 2, "Activated before the EMI block", "The phone was activated days before the EMI block, so the sale may not have been an EMI sale."],
    ["ACTLATE", 2, "Activated very late after the block", "Payout is allowed, but the phone was activated a long time after the EMI block (or after the payout month when there is no block) — a sign the phone may not have reached a customer when the EMI was booked."],
    ["QUICKREL", 2, "Released within 7 days of a block", "The IMEI was blocked and released again within 7 days, yet payout was claimed — a typical block → claim → unblock pattern."],
    ["NOCOVER", 2, "No block found (logs don't cover the month)", "No successful block found, but the logs you chose don't cover the whole month — read the logs for this month to confirm."],
    ["LATEBLK", 2, "Blocked only after the payout month", "Payout was claimed for a month before the IMEI was blocked."],
    ["CYCLE", 2, "Blocked → released → blocked again", "The IMEI was released and re-blocked after this payout; check the loan was really re-booked."],
    ["DEALER", 2, "Dealer differs from the block", "The dealer code in the payout differs from the dealer code sent in the block request."],
    ["TOTAL", 2, "Total ≠ sum of parts", "Total vivo amount doesn't equal subvention + cashback + machine fee (+ PF/ISV/ICB − rebate)."],
    ["SUBCALC", 2, "Subvention ≠ rate × amount", "Subvention amount doesn't match the subvention rate × transaction amount."],
    ["BADIMEI", 2, "IMEI not valid", "Not a 15-digit IMEI, fails the check digit, or was saved as a rounded number."],
    ["CBHIGH", 1, "Cashback above usual", "Cashback is higher than most lines of the same partner, model and month."],
    ["RATEHIGH", 1, "Rate above usual", "Subvention rate is higher than most lines of the same partner, model and month."],
    ["MFHIGH", 1, "Machine fee above usual", "Machine fee % is higher than the partner's usual rate."],
    ["MODEL", 1, "Model differs from the block", "The model name in the payout differs from the model sent in the block request."],
    ["OLDBLK", 1, "Old block claimed late", "The block is much older than the payout month."],
    ["TXNMOP", 1, "Amount above MOP", "Customer transaction amount is above the MOP."],
    ["ORIGLOW", 1, "Original amount below customer amount", "Original transaction amount is lower than the customer's amount."],
    ["STATE", 1, "State doesn't match dealer code", "The dealer code's state letters don't match the state written."],
    ["NOTACT", 0, "Paid, not activated yet (info)", "No activation date for this IMEI. Activation is not a payout rule, so this is only shown for information and is not counted as fraud."]
  ];
  var PF_BIT = {}; PF_FLAGS.forEach(function (f, i) { PF_BIT[f[0]] = i; });
  var PF_SEVN = ["Info", "Data issue", "Suspected fraud", "Fraud (wrong payout)"], PF_SEVI = ["ℹ️", "🟡", "🟠", "🔴"], PF_CAT = ["No issue", "Data issue", "Suspected fraud", "Fraud (wrong payout)"];
  // activation delay groups (days from the EMI block, or from the end of the payout month when there is no block, to activation)
  var PF_ABK = ["No activation data", "Not activated yet", "Before the block", "0–7 days", "8–15 days", "16–30 days", "31–60 days", "61–90 days", "Over 90 days", "Activated (date not given)"];
  // partners in the API logs that are not EMI partners: their calls never decide an IMEI's EMI status (more can be added in ⚙️ Settings)
  var PF_NONEMI = ["garantie", "cashify", "yaantra", "servify"];
  var PF_RB = ["0 · no flag", "1–19", "20–39", "40–59", "60–79", "80–100"];   // risk score bands
  // dealer-code letters → state words (the first 2 letters give the state; Maharashtra's four companies use 3: MHA, MHN, MHM, MHP)
  var PF_ST = { MHA: ["aurangabad", "mh"], MHN: ["nagpur", "mh"], MHM: ["mumbai", "mh"], MHP: ["pune", "mh"], BR: ["bihar"], GJ: ["gujarat"], AP: ["telangana", "andhra", "ap", "ts"], TS: ["telangana", "andhra", "ts", "ap"], TG: ["telangana"], NE: ["north east", "northeast", "assam", "ne"], AS: ["assam", "north east"], DL: ["delhi"], HR: ["haryana"], RJ: ["rajasthan"], WB: ["west bengal", "bengal", "wb"], UP: ["uttar pradesh", "up"], UK: ["uttarakhand", "uttaranchal"], UT: ["uttarakhand"], KA: ["karnataka"], KN: ["karnataka"], TN: ["tamil", "tn"], KL: ["kerala"], KE: ["kerala"], MP: ["madhya pradesh", "mp"], CG: ["chhattisgarh", "chattisgarh", "cg"], CH: ["chhattisgarh", "chandigarh"], OR: ["odisha", "orissa"], OD: ["odisha", "orissa"], PB: ["punjab"], PJ: ["punjab"], JK: ["jammu", "kashmir"], HP: ["himachal"], JH: ["jharkhand"], GA: ["goa"] };
  function pfStateOk(dealer, state) {
    var d = String(dealer || "").toUpperCase(), s = String(state || "").toLowerCase(); if (!d || !s) return true;
    var w = PF_ST[d.slice(0, 3)] || (d.slice(0, 2) !== "MH" && PF_ST[d.slice(0, 2)]); if (!w) return true;
    var tag = (/\(([a-z]{2,3})\)/.exec(s) || [])[1]; return w.some(function (x) { return x.length <= 3 ? tag === x || s === x : s.indexOf(x) >= 0; });
  }
  // partner names: "Pinelabs Online" (payout sheet) = "pinelabsnew" (old API username) = "Pinelabsonline" (new API company)
  var PF_PK = { bfl: "bajaj", bajajfinserv: "bajaj", bajajfinance: "bajaj", hc: "homecredit", hcvivo: "homecredit", hcin: "homecredit", homecreditindia: "homecredit", ezetap: "razorpay", razorpayezetap: "razorpay", tvscredit: "tvs", cifcl: "chola", cholamandalam: "chola", hdbfinancial: "hdb", hdbfs: "hdb", idfcfirst: "idfc", idfcfirstbank: "idfc", paytmpos: "paytm", pinelab: "pinelabs", pine: "pinelabs" };
  function pfPKey(s, alias) {
    var raw = String(s || "").trim(); if (!raw) return ""; if (alias && alias[raw.toLowerCase()]) return alias[raw.toLowerCase()];
    var k = raw.toLowerCase().replace(/[^a-z]/g, "").replace(/(new|old|online|offline|pos|ltd|limited|pvt|private|finance|financial|financials|services|service|bank|nbfc|india|vivo)+$/g, "").replace(/(new|online)/g, "");
    return PF_PK[k] || k;
  }
  function pfLuhn(s) { var t = 0; for (var i = 0; i < s.length; i++) { var n = s.charCodeAt(s.length - 1 - i) - 48; if (i % 2) { n *= 2; if (n > 9) n -= 9; } t += n; } return t % 10 === 0; }
  function pfNormModel(s) { return String(s || "").toUpperCase().split("(")[0].replace(/VIVO|[^A-Z0-9]/g, ""); }
  function pfNormDealer(s) { return String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, ""); }
  function pfMon(m) { return m ? Math.floor(m / 100) + "-" + ("0" + m % 100).slice(-2) : ""; }
  function pfMonLab(m) { return m ? ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m % 100 - 1] + " " + Math.floor(m / 100) : "No month"; }
  function pfNextMon(m) { return m % 100 === 12 ? (Math.floor(m / 100) + 1) * 100 + 1 : m + 1; }

  var PFE = {
    // INP: { parts: [{ part, sheets: [{ mon }], name }], logs: [{ src, X } | { src, recs }], act: { im: Float64Array sorted, day: Int32Array } | null, cfg }
    build: function (INP, prog) {
      var cfg = Object.assign({ oldDays: 60, cover: 0.9, actDays: 30, alias: {} }, INP.cfg || {}), T0S = LOGX.secs("1970-01-01 00:00:00"), DAYS = function (d) { return d * 86400 + T0S; };
      var MS = function (m) { return LOGX.secs(Math.floor(m / 100) + "-" + ("0" + m % 100).slice(-2) + "-01 00:00:00"); };
      var parts = INP.parts, N = 0; parts.forEach(function (P) { P.off = N; N += P.part.n; });
      var R = { N: N, parts: parts, cfg: cfg }, D = R.dict = { partner: [""], state: [""], dealer: [""], model: [""], dname: [""], scheme: [""] }, DM = {}; Object.keys(D).forEach(function (k) { DM[k] = new Map([["", 0]]); });
      var gcode = function (k, s) { var m = DM[k], c = m.get(s); if (c === undefined) { c = D[k].length; D[k].push(s); m.set(s, c); } return c; };
      // ---- 1. one row list over every file
      var IM = new Float64Array(N), ACT = new Int32Array(N), HASA = new Uint8Array(N), MON = new Int32Array(N), PAR = new Uint16Array(N), STA = new Uint16Array(N), DLR = new Uint32Array(N), MOD = new Uint16Array(N), TOT = new Float64Array(N), DNM = new Uint32Array(N), BAD = new Uint8Array(N);
      parts.forEach(function (P) {
        var p = P.part, o = P.off, re = {}; Object.keys(D).forEach(function (k) { re[k] = p.dict[k].map(function (s) { return gcode(k, s); }); });
        var Nn = p.N, has = function (k) { return Nn[k] ? Nn[k] : null; }, tot = has("tot"), cs = ["sub", "cb", "mf", "pf", "isv", "icb"].map(has).filter(Boolean), reb = has("reb");
        for (var i = 0; i < p.n; i++) {
          var r = o + i; IM[r] = p.im[i]; BAD[r] = p.bad[i]; var shM = P.sheets[p.sh[i]] && P.sheets[p.sh[i]].M; if (p.act && shM && shM.act != null) { HASA[r] = 1; ACT[r] = p.act[i]; } MON[r] = p.mon[i] || (P.sheets[p.sh[i]] && P.sheets[p.sh[i]].mon) || 0;
          PAR[r] = p.D.partner ? re.partner[p.D.partner[i]] : 0; STA[r] = p.D.state ? re.state[p.D.state[i]] : 0; DLR[r] = p.D.dealer ? re.dealer[p.D.dealer[i]] : 0; MOD[r] = p.D.model ? re.model[p.D.model[i]] : 0; DNM[r] = p.D.dname ? re.dname[p.D.dname[i]] : 0;
          var t = tot ? tot[i] : NaN; if (isNaN(t)) { t = 0; for (var k = 0; k < cs.length; k++) { var v = cs[k][i]; if (!isNaN(v)) t += v; } if (reb && !isNaN(reb[i])) t -= reb[i]; } TOT[r] = t;
        }
      });
      R.IM = IM; R.ACT = ACT; R.HASA = HASA; R.MON = MON; R.PAR = PAR; R.STA = STA; R.DLR = DLR; R.MOD = MOD; R.TOT = TOT; R.DNM = DNM; R.BAD = BAD;
      R.at = function (r) { for (var j = parts.length - 1; j >= 0; j--) if (r >= parts[j].off) return [parts[j], r - parts[j].off]; return null; };
      R.num = function (k, r) { var a = R.at(r), x = a[0].part.N[k]; return x ? x[a[1]] : NaN; };
      // ---- 2. IMEIs: sorted list, every row gets its IMEI number g (1…K)
      var V = new Float64Array(N), nv = 0; for (var r = 0; r < N; r++) if (IM[r] > 0) V[nv++] = IM[r];
      V = V.subarray(0, nv).sort(); var U = new Float64Array(nv + 1), K = 1; for (r = 0; r < nv; r++) if (r === 0 || V[r] !== V[r - 1]) U[K++] = V[r]; U = U.subarray(0, K); V = null;
      var find = function (v) { var lo = 1, hi = K - 1; while (lo <= hi) { var m = (lo + hi) >> 1, x = U[m]; if (x === v) return m; if (x < v) lo = m + 1; else hi = m - 1; } return 0; };
      var G = new Uint32Array(N); for (r = 0; r < N; r++) if (IM[r] > 0) G[r] = find(IM[r]);
      R.U = U; R.K = K; R.G = G; R.find = find;
      // claims of each IMEI, oldest month first
      var COFF = new Uint32Array(K + 1); for (r = 0; r < N; r++) COFF[G[r] + 1]++; for (var g = 0; g < K; g++) COFF[g + 1] += COFF[g];
      var pos = COFF.slice(0, K), CORD = new Uint32Array(N); for (r = 0; r < N; r++) CORD[pos[G[r]]++] = r; pos = null;
      var cmpC = function (a, b) { return MON[a] - MON[b] || a - b; }, x, y, z; for (g = 1; g < K; g++) { var a0 = COFF[g], a1 = COFF[g + 1]; if (a1 - a0 > 24) CORD.set(Array.prototype.slice.call(CORD.subarray(a0, a1)).sort(cmpC), a0); else if (a1 - a0 > 1) for (x = a0 + 1; x < a1; x++) { y = CORD[x]; z = x - 1; while (z >= a0 && cmpC(CORD[z], y) > 0) { CORD[z + 1] = CORD[z]; z--; } CORD[z + 1] = y; } }
      R.COFF = COFF; R.CORD = CORD;
      if (prog) prog("Matching the API logs…");
      // ---- 3. log events of the claimed IMEIs (other IMEIs are only counted)
      var LP = R.lp = [""], LPM = new Map([["", 0]]), LS = R.ls = [""], LSM = new Map([["", 0]]), lcode = function (s) { s = String(s || ""); var c = LPM.get(s); if (c === undefined) { c = LP.length; LP.push(s); LPM.set(s, c); } return c; }, scode = function (s) { s = String(s || ""); var c = LSM.get(s); if (c === undefined) { c = LS.length; LS.push(s); LSM.set(s, c); } return c; };
      var cap = 1 << 16, EG = new Uint32Array(cap), ET = new Uint32Array(cap), EK = new Uint8Array(cap), EP = new Uint16Array(cap), EM = new Uint32Array(cap), ED = new Uint32Array(cap), ES = new Float64Array(cap), EA = new Uint16Array(cap), ne = 0;
      var grow = function () { cap *= 2; var re = function (a) { var b = new a.constructor(cap); b.set(a); return b; }; EG = re(EG); ET = re(ET); EK = re(EK); EP = re(EP); EM = re(EM); ED = re(ED); ES = re(ES); EA = re(EA); };
      // kind: 1 query · 2 block · 3 release (+8 = not an EMI call: trade-in or service-protection APIs, or a non-EMI partner such as Garantie, Cashify, Yaantra, Servify)
      var NONE = (cfg.nonEmi && cfg.nonEmi.length ? cfg.nonEmi : PF_NONEMI).map(function (w) { return String(w).toLowerCase().replace(/[^a-z0-9]/g, ""); }).filter(Boolean);
      var KC = new Map(), kindOf = function (api) { var k = KC.get(api); if (k === undefined) { var an = apiOf(api), q = lgKind({ api: api, apiN: an }); k = q.t === 3 ? 3 : q.t === 2 ? 2 : q.t === 1 ? 1 : 0; if (k && /^process(tradein|tradeinretail|serviceprotection)$/i.test(an)) k |= 8; KC.set(api, k); } return k; };
      var LNC = [], lnon = R.lnon = function (p) { var v = LNC[p]; if (v === undefined) { var nm = String(LP[p] || "").toLowerCase().replace(/[^a-z0-9]/g, ""); v = LNC[p] = nm && NONE.some(function (w) { return nm.indexOf(w) >= 0; }) ? 1 : 0; } return v; };
      var LA = R.la = [""], LAM = new Map([["", 0]]), acode = function (s) { s = String(s || ""); var c = LAM.get(s); if (c === undefined) { c = LA.length; LA.push(s); LAM.set(s, c); } return c; };
      var DAYC = R.logDays = new Map(), LOGN = { rows: 0, matched: 0, other: 0, srcs: [] }, tmin = 0, tmax = 0, dayAdd = function (t) { if (!t) return; var d = Math.floor(t / 86400); DAYC.set(d, (DAYC.get(d) || 0) + 1); if (!tmin || t < tmin) tmin = t; if (t > tmax) tmax = t; };
      // seq: the order of calls inside the same second — vivo's lists come newest first, so there a later row is an older call
      var push = function (gg, t, kind, ok, p, m, d, seq, a) { if (ne >= cap) grow(); EG[ne] = gg; ET[ne] = t; EK[ne] = kind | (ok ? 4 : 0) | (lnon(p) ? 8 : 0); EP[ne] = p; EM[ne] = m; ED[ne] = d; ES[ne] = seq; EA[ne] = a; ne++; };
      var srcN = 0, descOf = function (n, tAt) { var up = 0, dn = 0, st = Math.max(1, Math.floor(n / 20000)); for (var i = st; i < n; i += st) { var a = tAt(i - st), b = tAt(i); if (a && b) { if (b > a) up++; else if (b < a) dn++; } } return dn > up; };
      (INP.logs || []).forEach(function (L) {
        var n0 = ne, rows = 0;
        if (L.X) {
          var X = L.X, n = X.n, ak = X.N.a.map(function (a) { return kindOf(a); }), aa = X.N.a.map(acode), pk = X.N.p.map(lcode), mk = X.N.m.map(scode), dk = X.N.d.map(scode), dsc = descOf(n, function (i) { return X.t[i]; }), so = ++srcN * 1e8;
          for (var i = 0; i < n; i++) { rows++; var t = X.t[i]; dayAdd(t); var im = X.im[i]; if (!im) { var sv = X.imei(i); im = /^\d{14,17}$/.test(sv) ? +sv : 0; } var gg = im ? find(im) : 0; if (!gg) continue; var kd = ak[X.a[i]]; if (!kd) continue; push(gg, t, kd, X.st[i] === 0, pk[X.p[i]], mk[X.m[i]], dk[X.d[i]], so + (dsc ? n - i : i), aa[X.a[i]]); }
        } else {
          var RC2 = L.recs || [], nR = RC2.length, dR = descOf(nR, function (i) { var x = RC2[i]; return x.ts || LOGX.secs(x.time); }), sR = ++srcN * 1e8;
          RC2.forEach(function (x, i) { rows++; var t = x.ts || LOGX.secs(x.time); dayAdd(t); var s = String(x.imei || "").trim(), gg = /^\d{14,17}$/.test(s) ? find(+s) : 0; if (!gg) return; var kd = kindOf(x.api); if (!kd) return; push(gg, t, kd, x.st === "ok", lcode(x.partner), scode(x.model), scode(x.dealer), sR + (dR ? nR - i : i), acode(x.api)); });
        }
        LOGN.rows += rows; LOGN.matched += ne - n0; LOGN.srcs.push({ src: L.src, name: L.name || "", rows: rows, matched: ne - n0 });
      });
      LOGN.tmin = tmin; LOGN.tmax = tmax; R.LOGN = LOGN; R.hasLogs = LOGN.rows > 0;
      // events of each IMEI, oldest first; the same call read twice (two overlapping reads) is kept once
      var EOFF = new Uint32Array(K + 1); for (var e = 0; e < ne; e++) EOFF[EG[e] + 1]++; for (g = 0; g < K; g++) EOFF[g + 1] += EOFF[g];
      var ep = EOFF.slice(0, K), EO = new Uint32Array(ne); for (e = 0; e < ne; e++) EO[ep[EG[e]]++] = e; ep = null;
      var cmpE = function (a, b) { return ET[a] - ET[b] || ES[a] - ES[b]; };
      for (g = 1; g < K; g++) { var b0 = EOFF[g], b1 = EOFF[g + 1]; if (b1 - b0 > 1) { if (b1 - b0 > 24) { var sl = Array.prototype.slice.call(EO.subarray(b0, b1)).sort(cmpE); EO.set(sl, b0); } else for (x = b0 + 1; x < b1; x++) { y = EO[x]; z = x - 1; while (z >= b0 && cmpE(EO[z], y) > 0) { EO[z + 1] = EO[z]; z--; } EO[z + 1] = y; } } }
      R.E = { G: EG, T: ET, K: EK, P: EP, M: EM, D: ED, A: EA, O: EO, OFF: EOFF, n: ne };
      // month coverage of the logs: days of the month with at least one log row
      var covC = new Map(); R.cover = function (m) { if (!m || !R.hasLogs) return R.hasLogs ? 1 : 0; var c = covC.get(m); if (c != null) return c; var a = Math.floor(MS(m) / 86400) - 7, b = Math.floor(MS(pfNextMon(m)) / 86400), h = 0; for (var d = a; d < b; d++) if (DAYC.get(d)) h++; c = h / (b - a); covC.set(m, c); return c; };
      // ---- 4. usual cashback / rate per partner + model + month, usual machine-fee % per partner (for the "above usual" checks)
      if (prog) prog("Checking amounts…");
      var MODE = function () { var M = new Map(); return { add: function (k, v) { if (isNaN(v)) return; var m = M.get(k); if (!m) M.set(k, m = new Map()); m.set(v, (m.get(v) || 0) + 1); }, get: function (k) { var m = M.get(k); if (!m) return null; var best = null, bn = 0, tot = 0; m.forEach(function (n, v) { tot += n; if (n > bn) { bn = n; best = v; } }); return { v: best, n: tot, share: bn / tot }; } }; };
      var cbM = MODE(), rtM = MODE(), mfM = MODE(), gk = function (r) { return (PAR[r] * 70000 + MOD[r]) * 1000 + (MON[r] % 1000); };
      parts.forEach(function (P) { var p = P.part, o = P.off, cb = p.N.cb, rt = p.N.rate, mf = p.N.mf, og = p.N.orig || p.N.txn; for (var i = 0; i < p.n; i++) { var r = o + i, k = gk(r); if (cb) cbM.add(k, Math.round(cb[i])); if (rt) rtM.add(k, Math.round(rt[i] * 1e5) / 1e5); if (mf && og && og[i] > 0) mfM.add(PAR[r], Math.round(mf[i] / og[i] * 1e4) / 1e4); } });
      var cbC = new Map(), rtC = new Map(), mfC = new Map(), memo = function (C, M, k) { var v = C.get(k); if (v === undefined) { v = M.get(k); C.set(k, v); } return v; };
      // ---- 5. every line
      if (prog) prog("Checking every payout line…");
      var FL = R.FL = new Uint32Array(N), SEV = R.SEV = new Uint8Array(N), ALAG = R.ALAG = new Int32Array(N).fill(-99999), ABK = R.ABK = new Uint8Array(N), RSK = R.RSK = new Uint8Array(N), EXC = R.EXC = new Float32Array(N), BLK = R.BLK = new Int32Array(N).fill(-1), FIN = R.FIN = new Uint8Array(K), PREV = R.PREV = new Int32Array(N).fill(-1);
      var pkey = new Map(), PK = function (p) { var k = pkey.get(p); if (k === undefined) { k = pfPKey(D.partner[p], cfg.alias); pkey.set(p, k); } return k; }, lpk = LP.map(function (s) { return pfPKey(s, cfg.alias); }), lset = {}; lpk.forEach(function (k, i) { if (k && !lnon(i)) lset[k] = 1; });
      R.pkMatch = function (p) { return !!lset[PK(p)]; }; R.lpk = lpk; R.lsetK = Object.keys(lset); R.lnonA = LP.map(function (_, i) { return lnon(i); });
      var setF = function (r, k) { var b = PF_BIT[k]; FL[r] |= 1 << b; var s = PF_FLAGS[b][1]; if (s > SEV[r]) SEV[r] = s; };
      var actF = INP.act, aFind = actF ? function (v) { var A = actF.im, lo = 0, hi = A.length - 1; while (lo <= hi) { var m = (lo + hi) >> 1; if (A[m] === v) return m; if (A[m] < v) lo = m + 1; else hi = m - 1; } return -1; } : null;
      var anyLogs = R.hasLogs, FINL = R.FINL = new Uint8Array(N), LST = R.LST = new Int32Array(N).fill(-1), PUSE = R.PUSE = new Uint8Array(N);
      // 🎯 final status of a payout line = the latest successful block / release on this IMEI by the SAME partner that was paid (Pine Labs payout → pinelabs / pinelabsnew calls).
      // Calls by non-EMI partners (Garantie, Cashify, Yaantra, Servify …) and non-EMI calls (trade-in, service protection) never count. Other EMI partners' calls only tell "blocked by another partner".
      var evOf = function (g, pp) {   // → { L: event ids used (oldest first), other: a successful block by another EMI partner, how: 1 same partner · 2 partner not found in the logs (all EMI partners used) }
        var c = EVC.get(g); if (!c) EVC.set(g, c = {}); if (c[pp]) return c[pp];
        var e0 = EOFF[g], e1 = EOFF[g + 1], use = pp && lset[pp], L = [], other = -1;
        for (var x = e0; x < e1; x++) { var ev = EO[x]; if (EK[ev] & 8) continue; if (!use || lpk[EP[ev]] === pp) L.push(ev); else if ((EK[ev] & 7) === 6 && other < 0) other = ev; }
        return (c[pp] = { L: L, other: other, how: use ? 1 : 2 });
      };
      var EVC = new Map();
      for (g = 1; g < K; g++) {
        var c0 = COFF[g], c1 = COFF[g + 1]; EVC.clear();
        var pmon = 0, pks = "";   // the latest earlier month paid · the partner(s) paid so far
        for (var j = c0; j < c1; j++) {
          r = CORD[j]; var mo = MON[r], ms = mo ? MS(mo) : 0, me = mo ? MS(pfNextMon(mo)) : 4e9, ref = me, cov = R.cover(mo), pp0 = PK(PAR[r]), EV = evOf(g, pp0), EL = EV.L, nE = EL.length, ev, kd, ok;
          var okB = -1, lastS = 0, lastE = -1, anyFail = false, anyQ = false;
          for (x = 0; x < nE; x++) { ev = EL[x]; kd = EK[ev] & 3; ok = EK[ev] & 4; if (kd === 1) anyQ = true; if (!ok) { if (kd === 2) anyFail = true; continue; } if (kd === 2) { if (okB < 0) okB = x; lastS = 2; lastE = ev; } else if (kd === 3) { lastS = 3; lastE = ev; } }
          var fin = okB < 0 && EV.other >= 0 ? 6 : !nE ? 0 : okB < 0 ? (anyFail ? 4 : anyQ ? 5 : 1) : lastS === 3 ? 3 : 2;   // 0 no log · 2 blocked · 3 released · 4 block failed · 5 query only · 6 blocked only by another partner
          FINL[r] = fin; LST[r] = lastE; PUSE[r] = EV.how; if (j === c1 - 1) FIN[g] = fin;
          if (anyLogs) {
            if (okB < 0) { if (EV.other >= 0) { setF(r, "OTHERP"); BLK[r] = EV.other; } else if (cov >= cfg.cover) setF(r, !nE ? "NOBLOCK" : anyFail ? "BLKFAIL" : anyQ ? "QUERY" : "NOBLOCK"); else setF(r, "NOCOVER"); }
            else {
              var bb = -1, st = 0, firstB = ET[EL[okB]]; for (x = 0; x < nE; x++) { ev = EL[x]; if (!(EK[ev] & 4)) continue; kd = EK[ev] & 3; if (ET[ev] >= ref) break; if (kd === 2) { bb = ev; st = 2; } else if (kd === 3) st = 3; }
              if (bb < 0) bb = EL[okB]; BLK[r] = bb;
              if (lastS === 3) setF(r, "RELEASED"); else if (st === 3) setF(r, "RELCLAIM");
              if (firstB >= me) setF(r, "LATEBLK");
              var relAfter = false; for (x = 0; x < nE; x++) { ev = EL[x]; if ((EK[ev] & 7) === 7 && ET[ev] >= ET[bb] && ET[ev] >= ms) { relAfter = true; break; } }
              if (relAfter && lastS === 2) setF(r, "CYCLE");
              var lb2 = -1, qrel = false; for (x = 0; x < nE; x++) { ev = EL[x]; if (!(EK[ev] & 4)) continue; if ((EK[ev] & 3) === 2) lb2 = ET[ev]; else if ((EK[ev] & 3) === 3 && lb2 >= 0 && ET[ev] - lb2 <= 7 * 86400) { qrel = true; break; } }
              if (qrel) setF(r, "QUICKREL");
              if (ms && ET[bb] < ms - cfg.oldDays * 86400 && !(FL[r] & (1 << PF_BIT.RELCLAIM))) setF(r, "OLDBLK");
              var pd = pfNormDealer(D.dealer[DLR[r]]), bd = pfNormDealer(LS[ED[bb]]); if (pd && bd && pd !== bd) setF(r, "DEALER");
              var pm = pfNormModel(D.model[MOD[r]]), bm = pfNormModel(LS[EM[bb]]); if (pm && bm && pm.indexOf(bm) < 0 && bm.indexOf(pm) < 0) setF(r, "MODEL");
            }
          }
          // earlier claims of the same IMEI (claims are in month order: the one before is the latest earlier claim)
          if (j > c0) {
            var r2 = CORD[j - 1], k1 = PK(PAR[r]); PREV[r] = r2;
            if (MON[r2] === mo) { setF(r, "DUPSAME"); if (pmon) setF(r, "DUPPREV"); } else { setF(r, "DUPPREV"); pmon = MON[r2]; }
            if (k1 && pks && pks !== k1) setF(r, "TWOPART"); else if (k1 && pks === "*") setF(r, "TWOPART");
            if (pmon && anyLogs && nE < 20000) { var t1 = MS(pmon), t2 = ref, rel = false, re2 = false; for (x = 0; x < nE; x++) { ev = EL[x]; if (!(EK[ev] & 4)) continue; var tt = ET[ev]; if (tt < t1 || tt >= t2) continue; if ((EK[ev] & 3) === 3) rel = true; else if ((EK[ev] & 3) === 2 && rel) re2 = true; } if (re2) setF(r, "RECLAIM"); }
          }
          var kk = PK(PAR[r]); if (kk) pks = !pks ? kk : pks === kk ? pks : "*";
          // activation: the payout sheet's own activation date column first, else the activation file (both optional)
          var aDay = 0, aKnown = false; if (HASA[r]) { aKnown = true; aDay = ACT[r]; } if (aFind && (!aKnown || !aDay)) { var ai = aFind(IM[r]); aKnown = true; if (ai >= 0) aDay = actF.day[ai] || -1; }
          // activation isn't a payout rule: "not activated" is only info; activation long after the block (or after the month) is suspected fraud
          if (aKnown) {
            if (!aDay) { setF(r, "NOTACT"); ABK[r] = 1; } else if (aDay < 0) ABK[r] = 9;
            else if (aDay > 0) {
              var aT = DAYS(aDay), base = BLK[r] >= 0 ? ET[BLK[r]] : mo ? me : 0;
              if (base) { var lag = Math.floor((aT + 43200 - base) / 86400); ALAG[r] = lag; ABK[r] = BLK[r] >= 0 && aT + 86400 < ET[BLK[r]] - 3 * 86400 ? 2 : lag <= 7 ? 3 : lag <= 15 ? 4 : lag <= 30 ? 5 : lag <= 60 ? 6 : lag <= 90 ? 7 : 8; if (lag > cfg.actDays) setF(r, "ACTLATE"); }
              if (BLK[r] >= 0 && aT + 86400 < ET[BLK[r]] - 3 * 86400) setF(r, "ACTPRE");
            }
          }
        }
      }
      // amounts, IMEI and state checks (every line)
      parts.forEach(function (P) {
        var p = P.part, o = P.off, Nn = p.N, cs = ["sub", "cb", "mf", "pf", "isv", "icb"].filter(function (k) { return Nn[k]; });
        for (var i = 0; i < p.n; i++) {
          var r = o + i, exc = 0;
          if (BAD[r] || !IM[r]) setF(r, "BADIMEI"); else if (!pfLuhn(String(IM[r]))) setF(r, "BADIMEI");
          var tot = Nn.tot ? Nn.tot[i] : NaN;
          if (!isNaN(tot) && cs.length >= 2) { var ex = 0, nn = 0; cs.forEach(function (k) { var v = Nn[k][i]; if (!isNaN(v)) { ex += v; nn++; } }); if (Nn.reb && !isNaN(Nn.reb[i])) ex -= Nn.reb[i]; var d = tot - ex; if (nn >= 2 && Math.abs(d) > Math.max(1, Math.abs(tot) * 0.005)) { setF(r, "TOTAL"); if (d > 0) exc += d; } }
          var rt = Nn.rate ? Nn.rate[i] : NaN, sub = Nn.sub ? Nn.sub[i] : NaN, tx = Nn.txn ? Nn.txn[i] : NaN, og = Nn.orig ? Nn.orig[i] : NaN;
          if (!isNaN(rt) && !isNaN(sub) && (!isNaN(tx) || !isNaN(og))) { var e1 = isNaN(tx) ? Infinity : sub - rt * tx, e2 = isNaN(og) ? Infinity : sub - rt * og, dd = Math.abs(e1) <= Math.abs(e2) ? e1 : e2, base = Math.abs(sub - dd); if (Math.abs(dd) > Math.max(2, base * 0.01)) { setF(r, "SUBCALC"); if (dd > 0) exc += dd; } }
          var mop = Nn.mop ? Nn.mop[i] : NaN; if (!isNaN(mop) && mop > 0 && !isNaN(tx) && tx > mop + 1) setF(r, "TXNMOP"); if (!isNaN(og) && !isNaN(tx) && og + 1 < tx) setF(r, "ORIGLOW");
          var k = gk(r);
          if (Nn.cb && !isNaN(Nn.cb[i])) { var mC = memo(cbC, cbM, k); if (mC && mC.n >= 5 && mC.share >= 0.4 && Nn.cb[i] > mC.v + Math.max(50, mC.v * 0.1)) { setF(r, "CBHIGH"); exc += Nn.cb[i] - mC.v; } }
          if (!isNaN(rt)) { var mR = memo(rtC, rtM, k); if (mR && mR.n >= 5 && mR.share >= 0.4 && rt > mR.v + 0.0005) { setF(r, "RATEHIGH"); if (!isNaN(tx)) exc += (rt - mR.v) * tx; } }
          if (Nn.mf && !isNaN(Nn.mf[i]) && !isNaN(og) && og > 0) { var mF = memo(mfC, mfM, PAR[r]); if (mF && mF.n >= 5 && mF.share >= 0.3) { var over = Nn.mf[i] - mF.v * og; if (Nn.mf[i] / og > mF.v * 1.1 + 0.0002 && over > 5) { setF(r, "MFHIGH"); exc += over; } } }
          if (DLR[r] && STA[r] && !pfStateOk(D.dealer[DLR[r]], D.state[STA[r]])) setF(r, "STATE");
          EXC[r] = exc;
        }
      });
      // risk score 0–100 per line: 40 per fraud pattern, 20 per suspected pattern, 5 per data issue
      var W = PF_FLAGS.map(function (f) { return [0, 5, 20, 40][f[1]]; }); for (r = 0; r < N; r++) { var f = FL[r]; if (!f) continue; var sc = 0; for (var b = 0; f; b++, f >>>= 1) if (f & 1) sc += W[b]; RSK[r] = Math.min(100, sc); }
      R.months = []; var ms0 = {}; for (r = 0; r < N; r++) if (!ms0[MON[r]]) { ms0[MON[r]] = 1; R.months.push(MON[r]); } R.months.sort(function (a, b) { return a - b; });
      return R;
    },
    // ---- totals, splits, matrices and histograms for the dashboard (F: { partner, month, state, sev, flag } filters; -1 / "" = all)
    agg: function (R, F) {
      F = F || {}; var N = R.N, D = R.dict, NF = PF_FLAGS.length, fp = F.partner >= 0 ? F.partner : -1, fm = F.month || 0, fs = F.state >= 0 ? F.state : -1, fl = F.flag != null && F.flag !== "" ? PF_BIT[F.flag] : -1;
      var keep = function (r) { return (fp < 0 || R.PAR[r] === fp) && (!fm || R.MON[r] === fm) && (fs < 0 || R.STA[r] === fs) && (fl < 0 || R.FL[r] & (1 << fl)); };
      var T = { rows: 0, pay: 0, wrong: 0, check: 0, excess: 0, sus: 0, susCheck: 0, data: 0, dataAmt: 0, info: 0, infoAmt: 0, imeis: 0, susImeis: 0, wrongImeis: 0, risk: 0 }, flg = []; for (var b = 0; b < NF; b++) flg.push({ k: PF_FLAGS[b][0], sev: PF_FLAGS[b][1], name: PF_FLAGS[b][2], rows: 0, amt: 0, imeis: 0, _g: 0 });
      var mk = function () { return new Map(); }, BY = { partner: mk(), month: mk(), state: mk(), dealer: mk(), model: mk() }, cell = function (M, k) { var o = M.get(k); if (!o) M.set(k, o = { k: k, rows: 0, pay: 0, wrong: 0, check: 0, data: 0, excess: 0, sus: 0, nW: 0, nC: 0, risk: 0, fm: 0, imeis: 0 }); return o; };
      var NA = PF_ABK.length, NR = PF_RB.length, ACTB = []; for (var a0 = 0; a0 < NA; a0++) ACTB.push({ k: a0, name: PF_ABK[a0], rows: 0, pay: 0, wrong: 0, check: 0 });
      var RB = []; for (a0 = 0; a0 < NR; a0++) RB.push({ k: a0, name: PF_RB[a0], rows: 0, pay: 0 }); var rband = function (v) { return !v ? 0 : v < 20 ? 1 : v < 40 ? 2 : v < 60 ? 3 : v < 80 ? 4 : 5; };
      var MF = new Map(), MOF = new Map(), PAB = new Map(), PRB = new Map(), FS = new Map(), SM = new Map(), CO = new Uint32Array(NF * NF), DFL = new Map();
      var PM = new Map(), SF = new Map(), PF = new Map(), DMx = new Map(), seenG = new Uint8Array(R.K), GL = new Uint32Array(R.K), FIN = [0, 0, 0, 0, 0, 0, 0], HIST = { claims: [0, 0, 0, 0, 0], amtAll: new Array(12).fill(0), amtSus: new Array(12).fill(0), relDays: new Array(10).fill(0), blkLead: new Array(9).fill(0), relHW: [] }, AB = [0, 250, 500, 750, 1000, 1500, 2000, 3000, 4000, 6000, 10000, 1e15];
      for (var h = 0; h < 7; h++) HIST.relHW.push(new Array(24).fill(0));
      var add = function (o, t, s, ex, rk, f) { o.rows++; o.pay += t; if (s === 3) { o.wrong += t; o.nW++; } else if (s === 2) { o.check += t; o.nC++; } else if (s === 1) o.data += t; if (s >= 2) o.sus++; o.excess += ex; o.risk += rk; o.fm |= f; };
      var bin = function (v, E) { for (var i = 1; i < E.length; i++) if (v < E[i]) return i - 1; return E.length - 2; };
      var mx = function (M, a, b, v) { var k = a + "|" + b; M.set(k, (M.get(k) || 0) + v); };
      var E = R.E, T0S = LOGX.secs("1970-01-01 00:00:00"), MS = function (m) { return LOGX.secs(Math.floor(m / 100) + "-" + ("0" + m % 100).slice(-2) + "-01 00:00:00"); };
      for (var r = 0; r < N; r++) {
        if (!keep(r)) continue; var t = R.TOT[r], s = R.SEV[r], g = R.G[r], f = R.FL[r];
        T.rows++; T.pay += t; if (s === 3) { T.wrong += t; T.sus++; } else if (s === 2) { T.check += t; T.susCheck++; } else if (s === 1) { T.data++; T.dataAmt += t; } T.excess += R.EXC[r];
        var rk = R.RSK[r], ab = R.ABK[r], rb = rband(rk); T.risk += rk; if (f && !s) { T.info++; T.infoAmt += t; }
        var A1 = ACTB[ab]; A1.rows++; A1.pay += t; if (s === 3) A1.wrong += t; else if (s === 2) A1.check += t; mx(PAB, R.PAR[r], ab, 1);
        RB[rb].rows++; RB[rb].pay += t; mx(PRB, R.PAR[r], rb, 1); if (g) mx(FS, R.FINL[r], s, 1); if (s === 3) mx(SM, R.STA[r], R.MON[r], t);
        HIST.amtAll[bin(t, AB)]++; if (s >= 2) HIST.amtSus[bin(t, AB)]++;
        var nw = g && seenG[g] === 0; if (g) { if (nw) { T.imeis++; FIN[R.FINL[r]]++; var cn = R.COFF[g + 1] - R.COFF[g]; HIST.claims[Math.min(4, cn - 1)]++; } var s0 = seenG[g]; if (s + 1 > s0) { if (s >= 2 && s0 < 3) T.susImeis++; if (s === 3) T.wrongImeis++; seenG[g] = s + 1; } if (f) { var nb = f & ~GL[g]; GL[g] |= f; for (b = 0; nb; b++, nb >>>= 1) if (nb & 1) flg[b].imeis++; } } else if (f) { for (b = 0; b < NF; b++) if (f & (1 << b)) flg[b].imeis++; }
        var ex = R.EXC[r]; add(cell(BY.partner, R.PAR[r]), t, s, ex, rk, f); add(cell(BY.month, R.MON[r]), t, s, ex, rk, f); add(cell(BY.state, R.STA[r]), t, s, ex, rk, f); add(cell(BY.dealer, R.DLR[r]), t, s, ex, rk, f); add(cell(BY.model, R.MOD[r]), t, s, ex, rk, f);
        if (f) { var bl = []; for (b = 0; b < NF; b++) if (f & (1 << b)) { var q = flg[b]; q.rows++; q.amt += t; mx(SF, R.STA[r], b, 1); mx(PF, R.PAR[r], b, t); mx(MF, R.MON[r], b, 1); mx(MOF, R.MOD[r], b, t); if (s >= 2) mx(DFL, R.DLR[r], b, t); bl.push(b); }
          for (var i1 = 0; i1 < bl.length; i1++) for (var i2 = 0; i2 < bl.length; i2++) CO[bl[i1] * NF + bl[i2]]++; }
        if (s === 3) { mx(PM, R.PAR[r], R.MON[r], t); mx(DMx, R.DLR[r], R.MON[r], t); }
        // releases after the claim, block lead time
        if (g && nw && E.n) { var e0 = E.OFF[g], e1 = E.OFF[g + 1], lb = -1, mo = R.MON[r]; for (var x = e0; x < e1; x++) { var ev = E.O[x], k = E.K[ev]; if (!(k & 4)) continue; if ((k & 3) === 2) lb = E.T[ev]; else if ((k & 3) === 3 && lb >= 0) { var dd = (E.T[ev] - lb) / 86400; HIST.relDays[bin(dd, [0, 1, 3, 7, 15, 30, 60, 90, 180, 365, 1e9])]++; var wd = new Date((E.T[ev] - T0S) * 1000); HIST.relHW[wd.getUTCDay()][wd.getUTCHours()]++; } }
          var bb = R.BLK[r]; if (bb >= 0 && mo) { var lead = (MS(mo) - E.T[bb]) / 86400; HIST.blkLead[bin(lead, [-1e9, -30, 0, 7, 15, 30, 60, 90, 180, 1e9])]++; } }
      }
      var list = function (M, nm) { var L = []; M.forEach(function (o) { o.name = nm(o.k); L.push(o); }); return L.sort(function (a, b) { return b.wrong - a.wrong || b.check - a.check || b.pay - a.pay; }); };
      return { T: T, flags: flg, fin: FIN, hist: HIST, AB: AB,
        partner: list(BY.partner, function (k) { return D.partner[k] || "(no partner)"; }), month: list(BY.month, pfMonLab).sort(function (a, b) { return a.k - b.k; }), state: list(BY.state, function (k) { return D.state[k] || "(no state)"; }), dealer: list(BY.dealer, function (k) { return D.dealer[k] || "(no dealer)"; }), model: list(BY.model, function (k) { return D.model[k] || "(no model)"; }),
        PM: PM, SF: SF, PF: PF, DM: DMx, MF: MF, MOF: MOF, PAB: PAB, PRB: PRB, FS: FS, SM: SM, CO: CO, DFL: DFL, act: ACTB, rb: RB };
    },
    // the suspect lines (most money first) for the table and the Excel
    suspects: function (R, F, minSev) {
      var N = R.N, fp = F.partner >= 0 ? F.partner : -1, fm = F.month || 0, fs = F.state >= 0 ? F.state : -1, fl = F.flag ? PF_BIT[F.flag] : -1, L = [], ms = minSev || 2;
      for (var r = 0; r < N; r++) { if (R.SEV[r] < ms && !(fl >= 0 && (R.FL[r] & (1 << fl)))) continue; if ((fp >= 0 && R.PAR[r] !== fp) || (fm && R.MON[r] !== fm) || (fs >= 0 && R.STA[r] !== fs) || (fl >= 0 && !(R.FL[r] & (1 << fl)))) continue; L.push(r); }
      return L.sort(function (a, b) { return R.SEV[b] - R.SEV[a] || R.TOT[b] - R.TOT[a]; });
    },
    // a check reopened from 🕘 history: put back the look-up functions that build() made
    revive: function (R) {
      var parts = R.parts, U = R.U, K = R.K, lset = {}; (R.lsetK || []).forEach(function (k) { lset[k] = 1; }); var alias = (R.cfg && R.cfg.alias) || {}, pk = new Map();
      R.at = function (r) { for (var j = parts.length - 1; j >= 0; j--) if (r >= parts[j].off) return [parts[j], r - parts[j].off]; return null; };
      R.num = function (k, r) { var a = R.at(r), x = a && a[0].part.N[k]; return x ? x[a[1]] : NaN; };
      R.find = function (v) { var lo = 1, hi = K - 1; while (lo <= hi) { var m = (lo + hi) >> 1, x = U[m]; if (x === v) return m; if (x < v) lo = m + 1; else hi = m - 1; } return 0; };
      var MS = function (m) { return LOGX.secs(Math.floor(m / 100) + "-" + ("0" + m % 100).slice(-2) + "-01 00:00:00"); }, DAYC = R.logDays || new Map(), covC = new Map();
      R.cover = function (m) { if (!m || !R.hasLogs) return R.hasLogs ? 1 : 0; var c = covC.get(m); if (c != null) return c; var a = Math.floor(MS(m) / 86400) - 7, b = Math.floor(MS(pfNextMon(m)) / 86400), h = 0; for (var d = a; d < b; d++) if (DAYC.get(d)) h++; c = h / (b - a); covC.set(m, c); return c; };
      R.pkMatch = function (p) { var k = pk.get(p); if (k === undefined) { k = pfPKey(R.dict.partner[p], alias); pk.set(p, k); } return !!lset[k]; };
      var LN = R.lnonA || []; R.lnon = function (p) { return LN[p] || 0; };
      return R;
    },
    flagsOf: function (R, r) { var f = R.FL[r], o = []; for (var b = 0; b < PF_FLAGS.length; b++) if (f & (1 << b)) o.push(PF_FLAGS[b]); return o.sort(function (a, b) { return b[1] - a[1]; }); },
    finName: ["No API log by this partner", "Other calls only", "🔒 Blocked", "🔓 Released", "❌ Block failed", "🔎 Query only", "🔁 Blocked by another partner"],
    events: function (R, g) { var E = R.E, o = []; if (!g || !E.n) return o; for (var x = E.OFF[g]; x < E.OFF[g + 1]; x++) { var e = E.O[x], k = E.K[e]; o.push({ e: e, t: E.T[e], time: LOGX.tstr(E.T[e]), kind: ["Other", "Query", "Block", "Release"][k & 3], ok: !!(k & 4), ign: !!(k & 8), non: !!R.lnon(E.P[e]), pk: R.lpk[E.P[e]], partner: R.lp[E.P[e]], api: R.la[E.A[e]] || "", model: R.ls[E.M[e]], dealer: R.ls[E.D[e]] }); } return o; },
    // the call that set a line's final status, in words: "Block ✓ 2026-03-31 16:54:44 by pinelabsnew (GetImeiInfo_NEW)"
    lastTxt: function (R, r) { var e = R.LST[r], E = R.E; if (e < 0) return ""; return ["Other", "Query", "Block", "Release"][E.K[e] & 3] + " ✓ " + LOGX.tstr(E.T[e]) + " by " + R.lp[E.P[e]] + (R.la[E.A[e]] ? " (" + R.la[E.A[e]] + ")" : ""); },
    claims: function (R, g) { var o = []; for (var j = R.COFF[g]; j < R.COFF[g + 1]; j++) o.push(R.CORD[j]); return o; }
  };
