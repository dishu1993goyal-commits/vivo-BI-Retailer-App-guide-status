/* 🏆 API performance — used by Product permissions → API logs.
   digest()  one log read → a small summary per partner (requests, valid answers, IMEIs blocked, errors, days, hours, response time)
   score()   the final score: blocking with few failures counts, the number of requests alone earns nothing (weights can be changed)
   compare() an old SOAP read against a new JSON read: rates only, because the two reads cover different days
   The numbers always come from the log that is open. Nothing is estimated; where a figure is missing the screen says so. */
(function (G) {
  "use strict";
  var W0 = { blk: 35, ok: 25, vol: 25, eff: 15, req: 0 };
  var WN = {
    blk: ["Blocking success", "IMEIs blocked ÷ IMEIs the partner tried to block"],
    ok: ["Few failures", "no failed request = full points, every 1 % of failures costs 2 %, half failed = none"],
    vol: ["Blocking volume", "IMEIs blocked, compared with the strongest partner (log scale, so a small partner isn't crushed)"],
    eff: ["Few repeat calls", "2 calls per blocked IMEI (query + process) = full points, more calls = fewer points"],
    req: ["Number of requests", "0 by default: many requests alone are not a good result"]
  };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var nI = function (v) { return (Math.round(+v) || 0).toLocaleString("en-IN"); };
  var p1 = function (v) { return v == null || !isFinite(v) ? null : Math.round(v * 1000) / 10; };
  var pct = function (v) { var x = p1(v); return x == null ? "—" : (v < 1 && x === 100 ? "99.9" : v > 0 && x === 0 ? "<0.1" : String(x)) + " %"; };   // 99.96 % is never shown as 100 %
  var sec = function (v) { return v == null ? "—" : (v < 10 ? +v.toFixed(2) : Math.round(v)) + " s"; };
  var dec = function (v, d) { return v == null || !isFinite(v) ? "—" : String(+v.toFixed(d == null ? 1 : d)); };
  var nz = function (v) { return String(v || "").toLowerCase().replace(/[^a-z0-9]+/g, ""); };

  // ---------------------------------------------------------------- one read → its summary
  function digest(run, C, kind) {
    var L = [], P = {}, i, g, x, o, A = C.A, days = {}, TM = [];
    A.partner.forEach(function (a) { o = { k: a.k, n: a.n, ok: a.ok, fail: a.fail, nores: a.nores, ims: a.ims, p50: a.p50, p90: a.p90, mx: a.mx, nd: a.nd || 0, slow: a.slow || 0, q: 0, p: 0, r: 0, rOk: 0, tr: 0, blk: 0, end: 0, rel: 0, clean: 0, need: 0, after: 0, side: { partner: 0, vivo: 0, check: 0 }, e: {}, day: {}, hn: new Array(24).fill(0), hf: new Array(24).fill(0), api: {} }; P[a.k] = o; L.push(o); });
    for (i = 0; i < C.n; i++) {
      x = C.R[i]; o = P[x.partner || "—"]; var k = kind(x), st = x.st, d = x.day || "—", ap = x.api || "—", t = x.ts;
      if (k.t === 1) o.q++; else if (k.t === 2) o.p++; else if (k.t === 3) { o.r++; if (st === "ok") o.rOk++; }
      var D = o.day[d] || (o.day[d] = [0, 0, 0, 0]); D[0]++; var ai = o.api[ap] || (o.api[ap] = [0, 0, 0]); ai[0]++; days[d] = 1;
      if (st === "ok") { D[1]++; ai[1]++; } else if (st === "fail") { D[2]++; ai[2]++; var s = x.side; if (o.side[s] != null) o.side[s]++; var ek = x.reason + "\u0001" + (x.ec || "") + "\u0001" + (x.code || ""); o.e[ek] = (o.e[ek] || 0) + 1; }
      if (t) { TM.push(t); var h = Math.floor(t % 86400 / 3600); o.hn[h]++; if (st === "fail") o.hf[h]++; }
    }
    // every IMEI of every partner: tried to block → blocked → released, and how many calls it needed
    var all = { tr: 0, blk: 0, end: 0, rel: 0 };
    for (g = 1; g < C.K; g++) {
      var S = [], any = { tr: 0, blk: 0 };
      for (i = C.off[g]; i < C.off[g + 1]; i++) {
        x = C.O[i]; var pk = x.partner || "—", z = null, j; for (j = 0; j < S.length; j++) if (S[j].k === pk) { z = S[j]; break; }
        if (!z) S.push(z = { k: pk, tr: 0, blk: 0, c: 0, f: 0, need: 0, clean: 0, rel: 0, after: 0 });
        var kd = kind(x), okk = x.st === "ok";
        if (kd.t === 1 || kd.t === 2) { if (z.blk && !z.rel) z.after++; if (!z.blk) z.c++; }
        if (kd.blk) { z.tr = 1; any.tr = 1; if (okk) { if (!z.blk) { z.blk = 1; z.need = z.c; z.clean = z.f ? 0 : 1; var dd = P[pk].day[x.day || "—"]; if (dd) dd[3]++; } z.rel = 0; any.blk = 1; } }
        if (kd.t === 3 && okk && z.blk) z.rel = 1;
        if (!z.blk && x.st === "fail") z.f++;
      }
      for (j = 0; j < S.length; j++) { z = S[j]; o = P[z.k]; o.tr += z.tr; o.blk += z.blk; o.need += z.need; o.clean += z.clean; o.after += z.after; if (z.blk) { if (z.rel) o.rel++; else o.end++; } }
      all.tr += any.tr; all.blk += any.blk; if (C.J.fv[g] === 1) all.end++; else if (C.J.fv[g] === 2) all.rel++;
    }
    var E = {}; L.forEach(function (p) {
      p.err = Object.keys(p.e).map(function (k) { var a = k.split("\u0001"); return [a[0], a[1], p.e[k], a[2]]; }).sort(function (a, b) { return b[2] - a[2]; }); delete p.e;
      p.err.forEach(function (e) { var k = e[0] + "\u0001" + e[1], z = E[k] || (E[k] = { k: e[0], ec: e[1], code: e[3], n: 0, p: {} }); z.n += e[2]; z.p[p.k] = (z.p[p.k] || 0) + e[2]; });
      if (p.err.length > 25) p.err = p.err.slice(0, 25).concat([["(other error texts)", "", p.err.slice(25).reduce(function (a, e) { return a + e[2]; }, 0), ""]]);
    });
    var dl = Object.keys(days).filter(function (d) { return d !== "—"; }).sort(), bands = [0, 0, 0, 0, 0, 0], lim = [0.5, 1, 2, 3, 6]; for (i = 0; i < C.nd; i++) { var v = C.D[i], b = 0; while (b < 5 && v > lim[b]) b++; bands[b]++; }
    // most requests within 60 seconds and within the same second (0 = the log has no seconds)
    var Q = Float64Array.from(TM).sort(), pm = 0, ps = 0, w0 = 0, sc = 0, hasS = false; for (i = 0; i < Q.length; i++) { if (Q[i] % 60) hasS = true; while (Q[i] - Q[w0] >= 60) w0++; if (i - w0 + 1 > pm) pm = i - w0 + 1; sc = i && Math.floor(Q[i]) === Math.floor(Q[i - 1]) ? sc + 1 : 1; if (sc > ps) ps = sc; }
    return { v: 2, rv: 2, pk: pm && hasS ? { m: pm, s: ps } : undefined, id: run.id || "", src: run.src, at: run.at || 0, from: dl[0] || "", to: dl[dl.length - 1] || "", days: dl.length || 1, dl: dl.slice(-31), trunc: !!run.trunc, n: A.n, ok: A.ok, fail: A.fail, nores: A.nores, ims: C.nIm, imF: A.nImF, tr: all.tr, blk: all.blk, end: all.end, rel: all.rel,
      api: A.api.map(function (a) { return [a.k, a.n, a.ok, a.fail, a.p50, a.p90, a.mx]; }).slice(0, 20), dur: C.nd ? { n: C.nd, p50: C.qt(0.5), p90: C.qt(0.9), p99: C.qt(0.99), mx: C.D[C.nd - 1], bands: bands } : null, p: L.slice(0, 60), err: Object.keys(E).map(function (k) { return E[k]; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 80) };
  }

  // ---------------------------------------------------------------- the three rankings and the final score
  function rank(L, key, f) { var S = L.filter(function (p) { return f(p) > 0; }).sort(function (a, b) { return f(b) - f(a) || (a.k < b.k ? -1 : 1); }), r = 0, pv = null; S.forEach(function (p, i) { if (f(p) !== pv) { r = i + 1; pv = f(p); } p[key] = r; }); }
  function grade(s) { return s == null ? "—" : s >= 90 ? "A+" : s >= 80 ? "A" : s >= 65 ? "B" : s >= 50 ? "C" : "D"; }
  function score(D, W) {
    W = Object.assign({}, W0, W || {}); var mxB = 0, mxN = 0, sum = 0, k; D.p.forEach(function (p) { mxB = Math.max(mxB, p.blk); mxN = Math.max(mxN, p.n); }); for (k in W0) sum += Math.max(0, +W[k] || 0); sum = sum || 1;
    var L = D.p.map(function (p) {
      var o = Object.assign({}, p), an = p.ok + p.fail; o.vr = an ? p.ok / an : null; o.fr = an ? p.fail / an : null; o.br = p.tr ? p.blk / p.tr : null; o.need1 = p.blk ? p.need / p.blk : null; o.rpb = p.blk ? p.n / p.blk : null; o.cl = p.blk ? p.clean / p.blk : null;
      o.part = { blk: o.br || 0, ok: o.fr == null ? 0 : Math.max(0, 1 - 2 * o.fr), vol: p.blk && mxB ? Math.log1p(p.blk) / Math.log1p(mxB) : 0, eff: p.blk ? Math.min(1, 2 / Math.max(2, o.need1)) : 0, req: mxN ? p.n / mxN : 0 };
      o.pts = {}; var s = 0; for (var k in W0) { o.pts[k] = o.part[k] * Math.max(0, +W[k] || 0) / sum * 100; s += o.pts[k]; }
      o.score = p.tr ? Math.round(s * 10) / 10 : null; o.few = p.tr > 0 && p.tr < 20; o.grade = grade(o.score); return o;
    });
    rank(L, "rReq", function (p) { return p.n; }); rank(L, "rOk", function (p) { return p.ok; }); rank(L, "rBlk", function (p) { return p.blk; });
    var S = L.filter(function (p) { return p.score != null; }).sort(function (a, b) { return b.score - a.score || b.blk - a.blk; }); S.forEach(function (p, i) { p.rFin = i + 1; });
    return S.concat(L.filter(function (p) { return p.score == null; }).sort(function (a, b) { return b.n - a.n; }));
  }
  var weak = function (p, W) { var w = null, m = 0; ["blk", "ok", "vol", "eff"].forEach(function (k) { var lost = Math.max(0, +(W || W0)[k] || 0) - p.pts[k]; if (lost > m) { m = lost; w = k; } }); return w; };
  function insights(D, L, W) {
    var R = L.filter(function (p) { return p.score != null; }), O = [], T = D.ok + D.fail; if (!R.length) return [["ℹ️", "No partner tried to block an IMEI in this read, so there is no final score. Fetch a period with process requests."]];
    var a = R[0], big = R.slice().sort(function (x, y) { return y.n - x.n; })[0], many = R.slice().sort(function (x, y) { return y.after - x.after; })[0], e = D.err[0];
    O.push(["🏆", "<b>" + esc(a.k) + "</b> leads the final score with " + a.score + " points: " + nI(a.blk) + " of " + nI(a.tr) + " tried IMEIs blocked (" + pct(a.br) + "), " + pct(a.fr) + " of its requests failed."]);
    if (big !== a) { var w = weak(big, W); O.push(["📣", "<b>" + esc(big.k) + "</b> sends the most requests (" + nI(big.n) + ") but is no. " + big.rFin + " in the final score. " + ({ blk: "Only " + pct(big.br) + " of the IMEIs it tried to block were blocked.", ok: pct(big.fr) + " of its requests failed.", vol: "It blocked " + nI(big.blk) + " IMEIs.", eff: "It needs " + dec(big.need1) + " calls to block one IMEI." }[w] || "")]); }
    if (e && T) { var tp = Object.keys(e.p).sort(function (x, y) { return e.p[y] - e.p[x]; })[0]; O.push(["🔧", "Quickest win: “" + esc(e.k) + "” is " + nI(e.n) + " of " + nI(D.fail) + " failures (" + pct(e.n / D.fail) + "), " + nI(e.p[tp]) + " of them from " + esc(tp) + ". Without it the success rate would be " + pct(D.ok / (T - e.n)) + " instead of " + pct(D.ok / T) + "."]); }
    if (many && many.after > 0) O.push(["🔁", "<b>" + esc(many.k) + "</b> called " + nI(many.after) + " more times for IMEIs that were already blocked. These calls only add load and errors."]);
    var fw = R.filter(function (p) { return p.few; }); if (fw.length) O.push(["⚠️", "Small base (fewer than 20 IMEIs tried): " + fw.map(function (p) { return esc(p.k); }).join(", ") + ". Read their score with care."]);
    return O;
  }

  // ---------------------------------------------------------------- old SOAP ↔ new JSON
  // one topic = the same problem in both worlds. old: vivo's text of the SOAP answer · neu: errorCodes of the JSON answer
  var TOP = [
    { id: "state", t: "Wrong or missing state code", old: /invalid channel|state\s*code/i, neu: [], fixed: "The new request has no state code at all, so this error can't come any more." },
    { id: "generic", t: "Error without a reason", old: /get data error|system error|exception|internal|time[d ]*\s*out|busy/i, neu: [], ntx: /system error|exception|internal error|time[d ]*\s*out|busy|unavailable/i, fixed: "Every failure now carries its own errorCode and a traceId for vivo IT." },
    { id: "sold", t: "Already sold, activated or EMI done", old: /already sold|emi done|already (block|used|flag)|do not process/i, neu: ["ACTIVATION_TIME_ERROR", "ACTIVATION_TIME_EXPIRED", "BUSINESS_TYPE_ALREADY_EXIST", "BUSINESS_IS_PROCESSING"], fixed: "One vague text is now separate codes: activation date, activation too old, already done, still processing." },
    { id: "model", t: "Model name doesn't match", old: /model\s*name\s*(&|and|&amp;)?\s*imei|invalid model|mismatch/i, neu: ["IMEI_MODEL_NOT_MATCH_MODEL"], fixed: "The query call checks the model before the EMI is processed." },
    { id: "miss", t: "Mandatory field missing", old: /mandatory|required|missing/i, neu: ["CHECK_PARAM_MISSING"], fixed: "The answer names the missing field." },
    { id: "imei", t: "IMEI not known to vivo", old: /imei.*(incorrect|invalid|not exist|not found|length)|invalid imei/i, neu: ["BI_IMEI_NOT_EXIST"], fixed: "Checked directly against vivo's IMEI data in vWork." },
    { id: "dealer", t: "Dealer code or store stock", old: /dealer\s*code|not in (in-?)?stock|warehouse/i, neu: ["IMEI_NOT_BELONG_DEALER", "CHOOSE_STORE_RETAILER_DIFFERENT_IMEI_RETAILER", "IMEI_NOT_IN_RETAIL_OR_STORE"], fixed: "Three codes say whether it is another store, another retailer or no sales upload." },
    { id: "offer", t: "Offer can't be combined", old: /offer not applicable|not applicable/i, neu: ["BUSINESS_MUTEX_CONFLICT"], fixed: "Student and corporate offers are listed in the answer (specialBusinessList)." },
    { id: "perm", t: "Model not set up for the partner", old: /not permitted|permission.*model|model.*(not allowed|not permitted|not configured)/i, neu: ["IMEI_MODEL_NOT_IN_EMI_PRODUCT", "EMI_PRODUCT_NOT_EXIST", "AGENCY_PERMISSION_NOT_EXIST", "IMEI_PRODUCT_NOT_IN_AGENCY_PERMISSION"], fixed: "Model permission per partner and state is set by vivo in vWork." },
    { id: "login", t: "Login of the partner", old: /user\s*name or password|invalid user|password/i, neu: ["COMPANY_NAME_IS_NOT_EXISTS", "INSUFFICIENT_PERMISSION"], fixed: "Each request carries a SHA-256 signature besides the password." },
    { id: "black", t: "Blacklisted IMEI", old: /black\s*list/i, neu: ["IMEI_IN_BLACK_LIST"], fixed: "New check of the new APIs." },
    { id: "rel", t: "Nothing to release", old: /already (un|rel)|unblock|unflag|not (blocked|flagged)|no record/i, neu: ["BUSINESS_NOT_EXIST", "BUSINESS_ALREADY_RELEASED", "BUSINESS_TYPE_ALREADY_RELEASE", "IMEI_BUSINESS_NOT_EXIST"], fixed: "The answer says whether it was never done or already released." }
  ];
  function topicOf(src, text, ec, code) {
    var i; text = String(text || "");
    if (src === "new") { if (ec) for (i = 0; i < TOP.length; i++) if (String(ec).split(/,\s*/).some(function (c) { return TOP[i].neu.indexOf(c) >= 0; })) return TOP[i].id; if (TOP[1].ntx.test(text)) return "generic"; }
    if (src === "old" && /-1$/.test(String(code || ""))) return "login";
    for (i = 0; i < TOP.length; i++) if (TOP[i].old.test(text)) return TOP[i].id;
    return "other";
  }
  function topics(D, only) { var M = {}; D.p.forEach(function (p) { if (only && !only[p.k]) return; p.err.forEach(function (e) { var t = topicOf(D.src, e[0], e[1], e[3]); M[t] = (M[t] || 0) + e[2]; }); }); return M; }
  // old username → new company name: only names that are clearly the same partner; the rest is chosen by hand on the screen
  var MAP0 = { bajajnew: "BFL", benow: "Benow", paytmpos: "PayTmPOS", pinelabsnew: "Pinelabsonline", tvs: "TVS", dmi: "DMI", innoviti: "Innoviti", garantie: "Garantie" };
  function mapOf(o, names, M) { M = M || {}; if (Object.prototype.hasOwnProperty.call(M, o)) return M[o]; var k = nz(o), w = MAP0[k], hit = names.filter(function (n) { return w && nz(n) === nz(w) || nz(n) === k; })[0]; return hit || ""; }
  function agg(P) {   // several partners → one line of totals
    var z = { n: 0, ok: 0, fail: 0, nores: 0, ims: 0, tr: 0, blk: 0, need: 0, clean: 0, after: 0, p: P.length }; P.forEach(function (p) { ["n", "ok", "fail", "nores", "ims", "tr", "blk", "need", "clean", "after"].forEach(function (k) { z[k] += p[k] || 0; }); });
    var an = z.ok + z.fail; z.vr = an ? z.ok / an : null; z.fr = an ? z.fail / an : null; z.br = z.tr ? z.blk / z.tr : null; z.need1 = z.blk ? z.need / z.blk : null; z.cl = z.blk ? z.clean / z.blk : null; z.after1 = z.blk ? z.after / z.blk : null; return z;
  }
  function compare(O, N, M) {
    var nn = N.p.map(function (p) { return p.k; }), by = {}, un = []; O.p.forEach(function (p) { var m = mapOf(p.k, nn, M); if (m) (by[m] = by[m] || []).push(p); else un.push(p); });
    var rows = N.p.map(function (p) { return { k: p.k, o: by[p.k] ? agg(by[p.k]) : null, on: (by[p.k] || []).map(function (x) { return x.k; }), n: Object.assign(agg([p]), { p50: p.p50, p90: p.p90, mx: p.mx }) }; }).sort(function (a, b) { return (b.o ? 1 : 0) - (a.o ? 1 : 0) || b.n.n - a.n.n; });
    var to = topics(O), tn = topics(N), ans = function (D) { return D.ok + D.fail || 1; }, T = TOP.concat([{ id: "other", t: "Other errors", fixed: "" }]).map(function (t) {
      var a = to[t.id] || 0, b = tn[t.id] || 0, ra = a / ans(O) * 1000, rb = b / ans(N) * 1000, s = !a && !b ? "none" : a && !b ? "gone" : !a && b ? "new" : rb <= ra * 0.8 ? "less" : rb >= ra * 1.25 ? "more" : "same";
      return { id: t.id, t: t.t, fixed: t.fixed, o: a, n: b, ro: ra, rn: rb, s: s, ch: ra ? (rb - ra) / ra : null };
    }).filter(function (t) { return t.o || t.n; }).sort(function (a, b) { return b.ro - a.ro || b.rn - a.rn; });
    return { rows: rows, un: un, O: agg(O.p), N: agg(N.p), top: T };
  }
  var TS = { gone: ["✅", "Gone"], less: ["⬇", "Fewer"], same: ["＝", "About the same"], more: ["⬆", "More"], "new": ["🆕", "New check"], none: ["", ""] };

  // what changed by design — from vivo's own API documents (old: GetImeiInfo_New v4.0, UpdateImeiInfo v1.0 · new: EMI Business API of 14 Oct 2026)
  var FACTS = [
    ["Format", "SOAP / XML", "JSON over REST", "Lighter messages, easier to build and to test"],
    ["Security", "User ID and password as plain fields", "Password plus a SHA-256 signature on every request", "vivo can check who sent a request and that nobody changed it"],
    ["Answer", "Status 1 = success for most APIs, but 0 = success for Flag and for unblocking", "One answer format for all APIs: code, errorCode, message, data", "One piece of code in the partner's app for every API"],
    ["Errors", "12 texts without a code (“Handset already sold or EMI done” covers three reasons)", "23 named errorCodes, one per reason", "The store and the partner see the real reason"],
    ["State code", "Mandatory: “Invalid Channel” when it doesn't fit", "Not needed", "A whole group of errors is gone"],
    ["Support", "No reference number", "traceId in every answer", "vivo IT can find one single request by its ID"],
    ["Offers", "“Offer Not Applicable”", "Student and corporate offers listed in the answer", "The partner app shows the right offer"],
    ["Check before EMI", "Query API with model, state code and dealer code", "Query API with the same checks as process: model, permission, store", "Problems show before the EMI is processed"],
    ["Unblock", "Besides the login: IMEI, date and the value “2”", "Besides the login: only the IMEI", "Fewer mistakes when an EMI is cancelled"],
    ["IMEI data", "IMEI Query System (in-transfer portal)", "vWork itself: store stock, activation, permission", "Partner and vivo see the same IMEI status in real time"]
  ];
  G.APIPERF = { W0: W0, WN: WN, digest: digest, score: score, grade: grade, insights: insights, weak: weak, topicOf: topicOf, topics: topics, compare: compare, mapOf: mapOf, MAP0: MAP0, agg: agg, TOP: TOP, TS: TS, FACTS: FACTS, u: { esc: esc, nI: nI, pct: pct, sec: sec, dec: dec, nz: nz, p1: p1 } };
})(typeof window !== "undefined" ? window : globalThis);
