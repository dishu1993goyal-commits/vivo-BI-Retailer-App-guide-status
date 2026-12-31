/* 📄 API one-pagers, set 3 (new year 2027): 36 more designs on the benefits and the performance of the new JSON EMI APIs.
   Same kind of documents as apicird1.js / apicird2.js: every element can be changed in the editor, {field} = figure of the open log.
   This file also adds partner measures that the log already has (repeat calls, unblocking after blocking, query to process),
   a five-parameter partner rating, three charts that use them and the December EMI figures as wording the HO can retype.
   Figures that the open log doesn't have are never guessed: the design then shows a box that says which log fills it. */
(function () {
  "use strict";
  var A = window.APICIR, R = window.APICR, PF = window.APIPERF; if (!A || !A.d2 || A.d3) return; A.d3 = 1;
  var H = A.H, U = PF.u, nI = U.nI, T1 = A.T1, tw = A.tw, mix = A.mix;
  var pc = function (v) { return v == null || !isFinite(v) ? null : U.pct(v).replace(" %", "%"); };
  var d1 = function (v) { return v == null || !isFinite(v) ? null : (Math.round(v * 10) / 10).toFixed(1); };
  var dash = "–";

  // ================================================================ partner measures and the rating
  // limits for 5 / 4 / 3 / 2 points (below = 1); proposed by the BI team, the HO can change them here
  var LIM = {
    cpb: { n: "Repeat calls", d: "API requests for each IMEI that stays blocked", lo: 1, v: [1.5, 2, 3, 5], f: function (v) { return d1(v) + "×"; } },
    ub: { n: "Block then unblock", d: "share of blocked IMEIs that were unblocked again", lo: 1, v: [.01, .05, .1, .2], f: pc },
    conv: { n: "Query to process", d: "process calls for every query call", lo: 0, v: [.9, .75, .6, .4], f: pc },
    vr: { n: "Success", d: "successful requests of all answered requests", lo: 0, v: [.98, .95, .9, .8], f: pc },
    p50: { n: "Answer time", d: "usual answer time of the partner's requests", lo: 1, v: [.5, 1, 2, 3], f: function (v) { return U.sec(v); } }
  };
  var PAR = ["cpb", "ub", "conv", "vr", "p50"];
  function pts(m, v) { if (v == null || !isFinite(v)) return null; var L = LIM[m], i; for (i = 0; i < 4; i++) if (L.lo ? v <= L.v[i] : v >= L.v[i]) return 5 - i; return 1; }
  function enrich(D, M) {
    var by = {}; (M.L || []).forEach(function (p) { by[p.k] = p; });
    (D.all || D.P).forEach(function (p) {
      var s = by[p.raw]; if (!s || p.add) return;
      var still = s.end != null ? s.end : (s.blk != null && s.rel != null ? s.blk - s.rel : null);
      p.ims = s.ims; p.q = s.q; p.pq = s.p; p.rel = s.rel; p.still = still; p.after = s.after;
      p.ub = s.blk ? (s.rel || 0) / s.blk : null;
      p.cpb = still ? s.n / still : null;
      p.conv = s.q ? Math.min(1, (s.p || 0) / s.q) : null;
      p.rt = {}; var sum = 0, n = 0; PAR.forEach(function (m) { var v = pts(m, p[m]); p.rt[m] = v; if (v != null) { sum += v; n++; } });
      p.rate = n ? sum / n : null; p.rn = n;
    });
    var P = D.P.filter(function (p) { return !p.add; }), tot = function (f) { return P.reduce(function (a, p) { var v = f(p); return a + (v > 0 ? v : 0); }, 0); };
    var blk = tot(function (p) { return p.blk; }), rel = tot(function (p) { return p.rel; }), still = tot(function (p) { return p.still; }), req = tot(function (p) { return p.req; }), q = tot(function (p) { return p.q; }), pq = tot(function (p) { return p.pq; });
    var X = D.x3 = { ub: blk && P.some(function (p) { return p.rel != null; }) ? rel / blk : null, cpb: still ? req / still : null, conv: q ? Math.min(1, pq / q) : null, still: still || null };
    X.rated = P.filter(function (p) { return p.rate != null; }).sort(function (a, b) { return b.rate - a.rate || (b.still || 0) - (a.still || 0); });
    X.used = PAR.filter(function (m) { return P.some(function (p) { return p.rt && p.rt[m] != null; }); });
    X.clean = P.filter(function (p) { return p.ub != null && p.ub <= .05 && p.cpb != null && p.cpb <= 2; }).length;
    var k = D.k; k.ubA = pc(X.ub); k.cpbA = X.cpb == null ? null : d1(X.cpb); k.convA = pc(X.conv); k.still = still ? nI(still) : null; k.clean = String(X.clean);
    [0, 1, 2].forEach(function (i) { var p = X.rated[i]; if (p) { k["r" + (i + 1)] = p.n; k["r" + (i + 1) + "s"] = d1(p.rate); } });
    // a log with no answered request can't say how many answers were clear
    if (!(D.sum.ok + D.sum.fail)) { D.clear = null; delete k.clear; }
    if (M.prev) { D.prev = 1; delete k.perDay; delete k.days; }
    // wording that stays the same in every log; the HO can retype it once for all designs
    var W = { emiN: "8,85,693", emiAmt: "₹3,270.4 Cr", emiAvg: "₹36,925", emiStores: "52,428", emiStates: "24", emiAct: "95.6%", emiP: "1 to 29 December 2026", yr: "2027" };
    Object.keys(W).forEach(function (z) { if (k[z] == null) k[z] = W[z]; }); Object.keys((D.C && D.C.tx) || {}).forEach(function (z) { if (D.C.tx[z] && W[z] != null) k[z] = D.C.tx[z]; });
    return D;
  }
  var mk0 = A.make; A.make = function (M, C) { return enrich(mk0(M, C), M); };
  A.LIM3 = LIM; A.pts3 = pts;
  A.TOK.push(["ubA", "Unblocked after blocking, all partners"], ["cpbA", "Requests per blocked IMEI, all partners"], ["convA", "Query to process, all partners"], ["still", "IMEIs still blocked"], ["clean", "Partners within both limits"], ["r1", "Best rated partner"], ["r1s", "Its rating out of 5"], ["r2", "Second rated partner"], ["r3", "Third rated partner"],
    ["emiN", "EMI validations in December (typed)"], ["emiAmt", "Finance amount in December (typed)"], ["emiAvg", "Average finance amount (typed)"], ["emiStores", "Stores with EMI (typed)"], ["emiStates", "States with EMI (typed)"], ["emiAct", "Validated phones activated (typed)"], ["emiP", "Period of the EMI figures (typed)"], ["yr", "New year"]);

  // table columns and bar measures
  Object.assign(A.COL, {
    ub: ["Unblocked after block", 1.15, function (p) { return pc(p.ub) || dash; }],
    cpb: ["Requests per blocked IMEI", 1.2, function (p) { return p.cpb == null ? dash : d1(p.cpb) + "×"; }],
    conv: ["Query to process", 1.05, function (p) { return pc(p.conv) || dash; }],
    still: ["IMEIs still blocked", 1.15, function (p) { return p.still == null ? dash : nI(p.still); }],
    rate: ["Rating", .8, function (p) { return p.rate == null ? dash : d1(p.rate); }, "m"]
  });

  // ================================================================ charts
  var star = function (cx, cy, r) { var P = [], i; for (i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .45 : r; P.push([cx + Math.cos(a) * q, cy + Math.sin(a) * q]); } return P; };
  function stars(b, x, cy, z, v, main, I) { for (var i = 0; i < 5; i++) { var f = v - i; b.pg(star(x + z / 2 + i * z * 1.08, cy, z / 2), I.soft === I.bg ? I.line : I.soft); if (f > 0) b.pg(star(x + z / 2 + i * z * 1.08, cy, z / 2), main, f < 1 ? { op: .55 } : {}); } }
  // rating matrix: one row for each partner, points for each parameter
  A.CH.rate = ["Partner rating", function (b, e, D, P, S, I, main) {
    var X = D.x3 || {}, L = (X.rated || []).slice(0, e.n || 14), C = (X.used || []).filter(function (m) { return (e.only || PAR).indexOf(m) >= 0; }), z = e.z || 22;
    if (!L.length || !C.length) return A.noData(b, e, S, I, "Partner ratings need a log of the new APIs with blocking and unblocking requests");
    var nw = e.w * .24, ow = e.w * .13, cw = (e.w - nw - ow) / C.length, hh = z * 3, rh = Math.min((e.h - hh) / L.length, z * 2.7), zz = Math.min(z, rh * .5), sz = Math.min(cw / 6.4, zz * 1.05);
    T1(b, S, e.x, e.y + hh * .62, "Partner", z * .82, I.sub, { w: 1 }); C.forEach(function (m, j) { var cx = e.x + nw + cw * j + cw / 2; T1(b, S, cx, e.y + hh * .42, LIM[m].n, z * .82, I.ink, { w: 1, a: "middle", max: cw - 8 }); T1(b, S, cx, e.y + hh * .78, LIM[m].lo ? "lower is better" : "higher is better", z * .62, I.sub, { a: "middle", max: cw - 8 }); });
    T1(b, S, e.x + e.w, e.y + hh * .62, "Overall", z * .82, I.ink, { w: 1, a: "end" }); b.l(e.x, e.y + hh, e.x + e.w, e.y + hh, I.ink, 2);
    L.forEach(function (p, i) {
      var y = e.y + hh + i * rh, cy = y + rh / 2; if (i % 2) b.r(e.x, y, e.w, rh, I.soft === I.bg ? I.line : I.soft, { fo: .5 });
      T1(b, S, e.x + zz * .4, cy + zz * .36, p.n, zz, I.ink, { w: 1, max: nw - zz });
      C.forEach(function (m, j) { var v = p.rt[m], x0 = e.x + nw + cw * j + (cw - sz * 5.32) / 2; if (v == null) T1(b, S, e.x + nw + cw * j + cw / 2, cy + zz * .36, dash, zz, I.sub, { a: "middle" }); else stars(b, x0, cy, sz, v, main, I); });
      var s = d1(p.rate), g = p.rate >= 4 ? I.ok : p.rate < 2.5 ? I.bad : main; b.r(e.x + e.w - ow * .78, cy - zz * .82, ow * .78, zz * 1.64, g, { rx: zz * .82 }); T1(b, S, e.x + e.w - ow * .39, cy + zz * .36, s, zz, "#FFFFFF", { w: 2, a: "middle" });
    });
  }];
  // partner bars of one measure, best first, with the limit as a line
  A.CH.pbar = ["Partner bars, one measure", function (b, e, D, P, S, I, main) {
    var m = LIM[e.m] ? e.m : "cpb", L = D.P.filter(function (p) { return !p.add && p[m] != null && isFinite(p[m]); }), z = e.z || 22, lo = LIM[m].lo;
    if (!L.length) return A.noData(b, e, S, I, ({ conv: "Query to process needs a log of the new APIs with query and process requests", vr: "Success needs a log with answered requests", p50: "Answer times need a log with response times" })[m] || "No partner figures for this in the open log");
    L.sort(function (a, c) { return lo ? a[m] - c[m] : c[m] - a[m]; }); L = L.slice(0, e.n || 14);
    var n = L.length, rh = Math.min(e.h / n, z * 2.7), zz = Math.min(z, rh * .58), lw = Math.max.apply(null, L.map(function (p) { return tw(S, p.n, zz, 1); }).concat([1])), nw = Math.min(e.w * .34, lw + zz), vw = zz * 4.2, bw = e.w - nw - vw, lim = e.lim != null ? e.lim : LIM[m].v[1];
    var mx = m === "cpb" ? Math.max(lim * 1.6, Math.max.apply(null, L.map(function (p) { return p[m]; }))) : m === "ub" ? Math.max(lim * 2, Math.max.apply(null, L.map(function (p) { return p[m]; }))) : 1;
    L.forEach(function (p, i) { var y = e.y + i * rh, bh = Math.min(rh * .5, zz * 1.1), v = p[m], bad = lo ? v > lim : v < lim, w = Math.max(bh * .4, bw * Math.min(1, v / mx)); T1(b, S, e.x, y + rh / 2 + zz * .35, p.n, zz, I.ink, { w: 1, max: nw - zz * .6 }); b.r(e.x + nw, y + (rh - bh) / 2, bw, bh, I.soft === I.bg ? I.line : I.soft, { rx: bh / 2 }).r(e.x + nw, y + (rh - bh) / 2, w, bh, bad ? I.bad : main, { rx: bh / 2 }); T1(b, S, e.x + e.w, y + rh / 2 + zz * .35, LIM[m].f(v), zz, bad ? I.bad : I.ink, { w: 2, a: "end" }); });
    var lx = e.x + nw + bw * Math.min(1, lim / mx); b.l(lx, e.y - z * .3, lx, e.y + n * rh, I.ink, 2, { dash: "6 6" }); T1(b, S, lx, e.y - z * .6, "limit " + LIM[m].f(lim), z * .72, I.ink, { w: 1, a: lx > e.x + e.w - z * 4 ? "end" : "middle" });
  }];
  // podium: the three best rated partners
  A.CH.podium = ["Podium of the best rated", function (b, e, D, P, S, I, main) {
    var L = ((D.x3 || {}).rated || []).slice(0, 3), z = e.z || 26; if (L.length < 2) return A.noData(b, e, S, I, "The podium needs ratings of two partners or more");
    var O = L.length === 3 ? [1, 0, 2] : [0, 1], cw = e.w / 3, H3 = [e.h * .74, e.h * .58, e.h * .46];
    O.forEach(function (ix, j) { var p = L[ix], x = e.x + (L.length === 3 ? j : j + .5) * cw, h = H3[ix], y = e.y + e.h - h, c = ix === 0 ? main : mix(main, I.bg, ix === 1 ? .3 : .5); b.r(x + cw * .08, y, cw * .84, h, c, { rx: 14 }); T1(b, S, x + cw / 2, y + z * 2.4, String(ix + 1), z * 2.2, "#FFFFFF", { w: 2, a: "middle" }); T1(b, S, x + cw / 2, y - z * 2.1, p.n, z, I.ink, { w: 2, a: "middle", max: cw * .92 }); stars(b, x + cw / 2 - z * 2.9, y - z * .85, z * 1.05, p.rate, main, I); T1(b, S, x + cw / 2, y + h - z * .9, d1(p.rate) + " of 5", z * .9, "#FFFFFF", { w: 1, a: "middle" }); });
  }];

  // request status: successful, failed with a reason, no answer, as one bar
  A.CH.rstat = ["Status of requests", function (b, e, D, P, S, I, main) {
    var s = D.sum, n = s.ok + s.fail + s.nores, z = e.z || 24; if (!n) return A.noData(b, e, S, I, "Request status needs a log with answered requests");
    var gen = Math.min(s.fail, D.gen || 0), L = [["Successful", s.ok, main], ["Failed with a named reason", s.fail - gen, mix(main, I.bg, .5)], ["Failed without a clear reason", gen, I.bad], ["No answer", s.nores, I.grey]].filter(function (r) { return r[1] > 0; }), bh = Math.min(e.h * .3, z * 3), x = e.x;
    L.forEach(function (r) { var w = Math.max(4, e.w * r[1] / n); b.r(x, e.y, w, bh, r[2], { rx: 8 }); x += w + 3; });
    var rh = Math.min((e.h - bh - z) / L.length, z * 2.4); L.forEach(function (r, i) { var y = e.y + bh + z * 1.2 + i * rh; b.r(e.x, y, z * .9, z * .9, r[2], { rx: 4 }); T1(b, S, e.x + z * 1.5, y + z * .78, r[0], z, I.ink, { w: 1, max: e.w * .6 }); T1(b, S, e.x + e.w, y + z * .78, nI(r[1]) + "  ·  " + pc(r[1] / n), z, I.ink, { w: 2, a: "end" }); });
  }];

  // ================================================================ helpers for the designs
  var A4 = function (d) { return Object.assign({ w: 1240, h: 1754, set3: 1 }, d); }, WD = function (d) { return Object.assign({ w: 1920, h: 1080, set3: 1 }, d); }, SQ = function (d) { return Object.assign({ w: 1080, h: 1080, set3: 1 }, d); }, PH = function (d) { return Object.assign({ w: 1080, h: 1350, set3: 1 }, d); }, LS = function (d) { return Object.assign({ w: 1754, h: 1240, set3: 1 }, d); };
  // a figure that this log can't give: a calm box that says where it comes from
  function slot(p, x, y, w, h, what, c) { p.r(x, y, w, h, c ? c + "/10" : "$soft", { rx: 16 }).t("**" + what + "**\nFills itself from the EMI log of the new APIs in Product permissions.", x + 28, y + 26, w - 56, Math.min(26, h / 5), c || "$sub", { h: h - 52, v: "m", lh: 1.35, cb: c || "$ink" }); }
  // key figures: [value, label]; only those the log has
  function tiles(p, K, x, y, w, h, o) { o = o || {}; var n = K.length, g = o.g == null ? 24 : o.g, cw = (w - g * (n - 1)) / n; K.forEach(function (a, i) { var cx = x + i * (cw + g); p.grp(function () { if (o.bg !== 0) p.r(cx, y, cw, h, o.bg || "$soft", { rx: o.rx == null ? 18 : o.rx }); p.t(a[0], cx + 24, y + h * .16, cw - 48, o.z || 54, o.c || "$pt", { wt: 2, mx: 1 }).t(a[1], cx + 24, y + h * .16 + (o.z || 54) * 1.3, cw - 40, o.lz || 24, o.lc || "$sub", { h: h * .84 - (o.z || 54) * 1.3 - 16, lh: 1.25 }); }); }); }
  function has(D, f) { return f === "vr" ? D.vr != null : f === "t" ? !!D.bands : f === "pk" ? !!D.pk : f === "pm" ? !!D.pm : f === "clear" ? D.clear != null : f === "cmp" ? !!D.cmp : f === "days" ? D.days.length > 1 : f === "ub" ? D.x3.ub != null : f === "cpb" ? D.x3.cpb != null : f === "conv" ? D.x3.conv != null : f === "rate" ? D.x3.rated.length > 1 : !!D.k[f]; }
  // the best facts for a front: [value, label]
  function front(D, n, skip) {
    var L = [["{live}", "partners live on the new APIs", 1], ["{req}", D.nd > 1 && !D.prev ? "requests in {days}" : "API requests in the log", D.sum.n > 0], ["{vr}", "successful requests", D.vr != null && D.vr >= .5], ["{t2}", "answered within 2 seconds", D.t2 >= .5], ["{clear}", "with a clear answer", D.clear >= .9], ["{still}", "IMEIs blocked and kept", has(D, "still")], ["{cpbA}×", "requests per blocked IMEI", has(D, "cpb")], ["{ubA}", "unblocked after blocking", has(D, "ub")]];
    return L.filter(function (a, i) { return a[2] && (skip || []).indexOf(i) < 0; }).slice(0, n);
  }
  var SRC3 = "Partner figures: vWork EMI log of the new APIs. EMI figures: vWork EMI validation report, {emiP}.";
  function foot(p, o) { H.foot(p, o); }

  // ================================================================ the designs
  // 1 ---------------------------------------------------------------- new year cover
  A.add(A4({ id: "n27", n: "New year cover", tag: "Black, the year in large figures", g: ["news", "mgt"], o: { th: "black", f: "sora", fs: ["anton"], bg: { c1: "$deep", pat: "net" } }, make: function (p, D) {
    p.logo(90, 80, 70, { chip: true }).t("Business Innovation · vivo India", 700, 96, 450, 24, "$ond/70", { a: "r" });
    p.h("{yr}", 76, 210, 1100, 400, "$acc", { f: "anton", mx: 1, lh: .95, ls: -6 }).h("vivo affordability starts the year on new JSON APIs", 90, 650, 980, 70, "$ond", { h: 240 });
    p.t("Faster answers, a clear reason for every result, and room for far more EMI transactions.", 90, 920, 960, 32, "$ond/80", { h: 110, lh: 1.35 });
    tiles(p, front(D, 3), 90, 1130, 1060, 240, { bg: "#FFFFFF/8", c: "$ond", lc: "$ond/70", z: 62 });
    p.g("rocket", 880, 1400, 260).t("Old APIs off from **{offd}**", 90, 1470, 700, 30, "$ond/85", { cb: "$ond" }); foot(p, { c: "$ond/60", lc: "$ond/20" });
  } }));

  // 2 ---------------------------------------------------------------- why JSON
  A.add(WD({ id: "json", n: "Why JSON", tag: "Two code panels: the old SOAP envelope and the new JSON body", g: ["biz", "mgt"], o: { th: "black", f: "space", fs: ["jet"], bg: { c1: "#0B0E1C" } }, make: function (p) {
    p.logo(90, 64, 58, { chip: true }).tag("TECH NOTE", 1300, 76, 20, "$acc", "#0B0E1C", { a: "r", w: 400 }).h("Same EMI check. Half the noise.", 90, 170, 1300, 72, "#FFFFFF", { mx: 1 });
    p.t("The old APIs wrapped every check in a SOAP envelope. The new APIs send a short JSON body that any system reads directly.", 90, 268, 1200, 28, "#FFFFFF/70", { h: 80 });
    var panel = function (x, t, code, c) { p.r(x, 390, 820, 520, "#FFFFFF/6", { rx: 22 }).t(t, x + 36, 412, 760, 24, c, { wt: 1 }).t(code, x + 36, 470, 760, 23, "#FFFFFF/88", { f: "jet", h: 420, lh: 1.5 }); };
    panel(90, "OLD · SOAP / XML", "<soapenv:Envelope ...>\n  <soapenv:Body>\n    <ns:blockImei>\n      <ns:imei>86xxxxxxxxxxxxx</ns:imei>\n      <ns:state>..</ns:state>\n    </ns:blockImei>\n  </soapenv:Body>\n</soapenv:Envelope>\n→ Status 1 / 0 / 2 / -1", "#FF8A80");
    panel(1010, "NEW · JSON", "{\n  \"imei\": \"86xxxxxxxxxxxxx\",\n  \"scheme\": \"...\",\n  \"financeAmount\": 24999,\n  \"specialBusinessList\": [5]\n}\n→ processStatus, errorCode,\n   message, traceId", "#7EE2A8");
    [["bolt", "Lighter to send", "No envelope and no namespaces, so each call carries only the data."], ["code", "Easy to build", "Every partner platform reads and writes JSON without extra tools."], ["find", "Clear to read", "Fields have plain names; the answer names its result and reason."]].forEach(function (a, i) { var x = 90 + i * 590; p.grp(function () { p.ic(a[0], x, 950, 46, "$acc").t(a[1], x + 66, 948, 500, 28, "#FFFFFF", { wt: 1 }).t(a[2], x + 66, 990, 500, 22, "#FFFFFF/65", { h: 56 }); }); });
  } }));

  // 3 ---------------------------------------------------------------- error codes
  A.add(A4({ id: "ecod", n: "Every error has a code", tag: "Old status numbers against named error codes", g: ["biz", "mgt"], o: { f: "manrope" }, make: function (p) {
    p.logo(90, 70, 62).t("New EMI APIs · error handling", 640, 82, 510, 24, "$sub", { a: "r" }).h("A failed check now says exactly why", 90, 200, 1060, 66, "$ink", { h: 150 });
    p.t("Before, a refusal came back as a bare number. Now each answer carries a code, a message and a traceId.", 90, 380, 1040, 28, "$sub", { h: 84 });
    p.r(90, 500, 500, 560, "$soft", { rx: 22 }).t("Old APIs", 124, 530, 440, 26, "$sub", { wt: 1 }).h("12", 124, 580, 440, 150, "$sub", { mx: 1 }).t("unclear reply texts", 124, 740, 430, 26, "$sub").t("Blocking: 1 = success, 0 = failure\nUnblocking: 0 = success, 2 = failure\n-1 = wrong credentials", 124, 820, 440, 22, "$sub", { h: 200, lh: 1.6, f: "jet" });
    p.r(650, 500, 500, 560, "$pri", { rx: 22 }).t("New APIs", 684, 530, 440, 26, "$on/85", { wt: 1 }).h("23", 684, 580, 440, 150, "$on", { mx: 1 }).t("named error codes", 684, 740, 430, 26, "$on").t("errorCode + message\nprocessStatus true / false\ntraceId on every request", 684, 820, 440, 22, "$on/90", { h: 200, lh: 1.6, f: "jet" });
    p.r(90, 1100, 1060, 250, "#0E1120", { rx: 20 }).t("Example of a refusal on the new APIs", 124, 1126, 990, 21, "#FFFFFF/60", { wt: 1 }).t("{ \"processStatus\": false,\n  \"errorCode\": \"BI_IMEI_NOT_EXIST\",\n  \"message\": \"...\",  \"traceId\": \"...\" }", 124, 1170, 990, 23, "#7EE2A8", { f: "jet", h: 160, lh: 1.5 });
    p.t("What this changes", 90, 1390, 1060, 30, "$pt", { wt: 1 });
    p.t(["**The counter knows the reason.** The cashier sees why a check failed: IMEI not found, model not allowed, already blocked, scheme not valid.", "**Partners fix faster.** The code points to the field or rule; no guessing from a number.", "**We find patterns.** Codes can be counted by partner, state and day in the EMI log."].join("\n"), 90, 1436, 1060, 23, "$ink", { bl: "check", bc: "$pt", h: 230, ps: .35 });
    foot(p);
  } }));

  // 4 ---------------------------------------------------------------- traceId
  A.add(SQ({ id: "trid", n: "One traceId per request", tag: "Square, a path from request to fix", g: ["biz"], o: { th: "navy", f: "outfit", bg: { c1: "$deep" } }, make: function (p) {
    p.logo(70, 64, 58, { chip: true }).h("Every request leaves a trace", 70, 170, 940, 64, "$ond", { mx: 1 }).t("Each answer of the new APIs carries a traceId. One number finds the request in the vWork EMI log.", 70, 262, 900, 27, "$ond/75", { h: 80 });
    [["emiphone", "Partner sends the check"], ["trace", "vWork answers with a traceId"], ["monitor", "BI team finds it in the EMI log"], ["approved", "Cause fixed the same day"]].forEach(function (a, i) { var y = 400 + i * 150; p.grp(function () { p.r(70, y, 940, 120, "#FFFFFF/7", { rx: 20 }).g(a[0], 92, y + 10, 100).t(a[1], 220, y + 42, 760, 32, "$ond", { wt: 1, mx: 1 }).t(String(i + 1), 960, y + 34, 40, 40, "$acc", { wt: 2, a: "r" }); }); });
    p.t("Report a problem with the **IMEI, the time and the traceId**.", 70, 1000, 940, 26, "$ond/85", { cb: "$ond" });
  } }));

  // 5 ---------------------------------------------------------------- built for volume
  A.add(WD({ id: "volm", n: "Built for volume", tag: "Requests by hour with the busiest hour", g: ["load", "mgt"], o: { th: "vivo", f: "archivo" }, make: function (p, D) {
    p.logo(90, 60, 56).t("{day}", 1230, 72, 600, 24, "$sub", { a: "r" }).h("More EMI checks at the same time, without a slowdown", 90, 150, 1100, 58, "$ink", { h: 140 });
    if (has(D, "pk")) p.c("hours", 90, 330, 1140, 560, { z: 24, st: "area" }); else slot(p, 90, 330, 1140, 560, "Requests by hour");
    var K = [has(D, "pk") ? ["{pkN}", "requests in the busiest hour ({pkH})"] : null, has(D, "pm") ? ["{pm}", "most requests in one minute"] : null, ["{req}", "requests in this log"], ["{live}", "partners sending at once"]].filter(Boolean).slice(0, 3);
    K.forEach(function (a, i) { var y = 340 + i * 190; p.grp(function () { p.t(a[0], 1330, y, 500, 64, "$pt", { wt: 2, mx: 1 }).t(a[1], 1330, y + 84, 480, 24, "$sub", { h: 60 }); }); });
    p.t("EMI attach keeps rising. The new APIs take many requests in parallel, so festival peaks don't turn into “no service available”.", 90, 930, 1740, 25, "$ink", { h: 66 }); foot(p, { m: 90 });
  } }));

  // 6 ---------------------------------------------------------------- answer time
  A.add(PH({ id: "spd2", n: "Answer time", tag: "4:5, one large time and the time bands", g: ["load", "biz"], o: { th: "vivo", f: "sora", bg: { c1: "#0E1120" } }, make: function (p, D) {
    p.logo(70, 60, 64, { chip: true }).t("How fast vWork answers", 70, 180, 940, 30, "$acc", { wt: 1 });
    if (has(D, "t")) { p.h("{p50}", 64, 226, 960, 150, "#FFFFFF", { mx: 1 }).t("usual answer time of an EMI check", 70, 400, 940, 30, "#FFFFFF/75").c("time", 70, 520, 940, 230, { z: 26 }).t("**{t2}** of all answers arrive within 2 seconds.", 70, 820, 940, 30, "#FFFFFF/85", { cb: "#FFFFFF", h: 90 }); }
    else slot(p, 70, 240, 940, 560, "Usual answer time and time bands", "#FFFFFF");
    p.t("A quick answer keeps the customer at the counter and the EMI sale on track.", 70, 1000, 940, 30, "#FFFFFF/70", { h: 90 }); foot(p, { c: "#FFFFFF/55", lc: "#FFFFFF/15", m: 70 });
  } }));

  // 7 ---------------------------------------------------------------- success rate
  A.add(SQ({ id: "sucr", n: "Success rate", tag: "Square ring with the success rate", g: ["mgt", "news"], o: { th: "teal", f: "manrope" }, make: function (p, D) {
    p.logo(70, 64, 56).h("Success on the new APIs", 70, 170, 940, 58, "$ink", { mx: 1 });
    if (has(D, "vr")) p.c("ring", 70, 290, 470, 470, { v: "vr" }).t("**{ok}** successful of {req} requests", 590, 380, 420, 30, "$ink", { h: 120 }).t("Failed requests name their reason, so each one can be followed up.", 590, 540, 420, 24, "$sub", { h: 120 }); else slot(p, 70, 290, 940, 470, "Success rate of all answered requests");
    p.t("Measured on all answered requests of {live} live partners.", 70, 860, 940, 24, "$sub", { h: 60 }); foot(p, { m: 70 });
  } }));

  // 8 ---------------------------------------------------------------- fewer "no service"
  A.add(A4({ id: "nosv", n: "Fewer “no service available”", tag: "Clear answers and the reasons of failures", g: ["biz", "mgt"], o: { th: "slate", f: "franklin" }, make: function (p, D) {
    p.logo(90, 70, 60).h("Fewer “no service available” at the counter", 90, 190, 1060, 62, "$ink", { h: 140 });
    p.t("On the new APIs a check either succeeds or comes back with a named reason. Unknown server errors were the main source of “no service”.", 90, 360, 1060, 27, "$sub", { h: 90 });
    if (has(D, "clear")) p.c("ring", 90, 500, 400, 400, { v: "clear" }).t("**{clear}** of requests got a clear answer: a success or a failure with its reason.", 540, 600, 610, 30, "$ink", { h: 160 }); else slot(p, 90, 500, 1060, 400, "Share of requests with a clear answer");
    p.t("Why checks fail now", 90, 980, 1060, 30, "$pt", { wt: 1 }); if (D.sum.fail > 0) p.c("reasons", 90, 1036, 1060, 440, { z: 23, n: 6 }); else slot(p, 90, 1036, 1060, 440, "Failed checks by reason");
    p.t("Most failures are checks that worked: IMEI already sold, not activated in time, model not allowed for the partner.", 90, 1510, 1060, 23, "$sub", { h: 60 }); foot(p);
  } }));

  // 9 ---------------------------------------------------------------- offers without development
  A.add(A4({ id: "offr", n: "Offers without new development", tag: "Saffron, scheme fields that open new offers", g: ["biz", "mgt"], o: { th: "fest", f: "outfit", bg: { c1: "#FFF8EE" } }, make: function (p) {
    p.logo(90, 70, 62).tag("FOR BUSINESS TEAMS", 750, 84, 20, "$acc", "#FFFFFF", { a: "r", w: 400 }).h("New schemes and offers, without a new build", 90, 200, 1060, 66, "$ink", { h: 150 });
    p.t("Scheme and finance amount travel with every check, so an offer is set up in vWork and validated in the same call.", 90, 380, 1040, 28, "$sub", { h: 84 });
    [["tag", "scheme", "mandatory: the offer is known at validation"], ["rupee", "financeAmount", "mandatory: subvention and cashback match the real loan"], ["student", "specialBusinessList 5", "student offer on the same API"], ["employee", "specialBusinessList 6", "corporate offer on the same API"]].forEach(function (a, i) { var y = 500 + i * 170; p.grp(function () { p.r(90, y, 1060, 146, "#FFFFFF", { rx: 20 }).ic(a[0], 124, y + 46, 54, "$acc").t(a[1], 210, y + 34, 900, 32, "$ink", { wt: 2, f: "jet", mx: 1 }).t(a[2], 210, y + 84, 900, 25, "$sub", { mx: 1 }); }); });
    p.t("What the business gains", 90, 1200, 1060, 30, "$pt", { wt: 1 }).t("Festival and state offers go live faster.\nStudent and corporate offers run on every partner that is live.\nFewer change requests to IT for each new scheme.", 90, 1250, 1060, 26, "$ink", { bl: "check", bc: "$acc", h: 200, ps: .4 });
    p.g("gift", 930, 1430, 210); foot(p);
  } }));

  // 10 --------------------------------------------------------------- go-live SOP
  A.add(WD({ id: "sop5", n: "Our go-live SOP", tag: "Five steps from kick-off to live monitoring", g: ["biz", "mgt"], o: { th: "indigo", f: "manrope" }, make: function (p) {
    p.logo(90, 60, 56).h("Every partner goes live the same way", 90, 150, 1500, 62, "$ink", { mx: 1 }).t("A fixed SOP keeps each go-live safe: no partner switches before business and technical approval.", 90, 240, 1500, 27, "$sub", { mx: 1 });
    var S = [["team", "Kick-off", "API document walked through with the partner's tech team"], ["otp", "UAT", "Credentials and test IMEIs; every use case and error tested"], ["checklist", "Production test", "First live checks watched end to end"], ["approved", "Two approvals", "Business go-ahead from the affordability team, technical go-ahead from BI"], ["monitor", "Live watch", "China IT watches the first days on India time"]];
    S.forEach(function (a, i) { var x = 90 + i * 352; p.grp(function () { p.r(x, 360, 328, 470, "$soft", { rx: 22 }).g(a[0], x + 24, 384, 130).t(String(i + 1), x + 280, 392, 30, 40, "$pri", { wt: 2, a: "r" }).t(a[1], x + 28, 560, 280, 32, "$ink", { wt: 2, mx: 1 }).t(a[2], x + 28, 616, 276, 23, "$sub", { h: 190, lh: 1.35 }); }); if (i < 4) p.l(x + 330, 595, x + 350, 595, "$pri", 4, { ar: 1 }); });
    p.r(90, 880, 1740, 100, "$pri", { rx: 18 }).t("After go-live, the EMI log of each partner is reviewed against the same limits every week.", 124, 916, 1680, 28, "$on", { wt: 1, mx: 1 }); foot(p, { m: 90 });
  } }));

  // 11 --------------------------------------------------------------- what we monitor
  A.add(A4({ id: "mon6", n: "What we monitor", tag: "Six measures with their limits", g: ["mgt", "par"], o: { f: "archivo", bg: { c1: "#F3F5FB" } }, make: function (p, D) {
    p.logo(90, 70, 60).t("API performance watch", 640, 82, 510, 24, "$sub", { a: "r" }).h("Six measures we watch for every partner", 90, 190, 1060, 62, "$ink", { h: 140 });
    p.t("The BI team reviews the EMI log of the new APIs regularly and takes up every partner that crosses a limit.", 90, 350, 1060, 26, "$sub", { h: 80 });
    var M6 = [["Success", has(D, "vr") ? "{vr}" : null, "aim 95% or more"], ["Answer time", has(D, "t") ? "{p50}" : null, "aim under 1 second"], ["Repeat calls", has(D, "cpb") ? "{cpbA}×" : null, "aim 2 or fewer requests per blocked IMEI"], ["Block then unblock", has(D, "ub") ? "{ubA}" : null, "aim 5% or less"], ["Query to process", has(D, "conv") ? "{convA}" : null, "aim 75% or more"], ["Clear answers", has(D, "clear") ? "{clear}" : null, "aim 99% or more"]];
    M6.forEach(function (a, i) { var x = 90 + (i % 2) * 540, y = 470 + Math.floor(i / 2) * 300; p.grp(function () { p.r(x, y, 520, 276, "#FFFFFF", { rx: 20 }).t(a[0], x + 30, y + 28, 460, 26, "$sub", { wt: 1 }).t(a[1] || "from the log", x + 30, y + 74, 460, a[1] ? 64 : 34, a[1] ? "$pt" : "$sub", { wt: 2, mx: 1 }).t(a[2], x + 30, y + 190, 460, 23, "$ink", { h: 60 }); }); });
    p.t("Limits are proposed by the BI team and can be tightened as partners improve. All partner figures: all partners together, {day}.", 90, 1400, 1060, 22, "$sub", { h: 70 }); foot(p);
  } }));

  // 12 --------------------------------------------------------------- partner rating matrix
  A.add(LS({ id: "rtmx", n: "Partner rating on five parameters", tag: "A4 landscape, stars for each parameter", g: ["par", "mgt"], o: { f: "franklin" }, make: function (p, D) {
    p.logo(80, 60, 56).t("{day}", 1074, 74, 600, 24, "$sub", { a: "r" }).h("How each partner uses the new APIs", 80, 144, 1594, 56, "$ink", { mx: 1 });
    p.c("rate", 80, 240, 1594, 820, { z: 24 });
    p.t("**Points:** repeat calls 5 = up to 1.5 requests per blocked IMEI · block then unblock 5 = up to 1% · query to process 5 = 90% or more · success 5 = 98% or more · answer time 5 = up to 0.5 s. Overall = average of the parameters the log has. Limits proposed by the BI team.", 80, 1080, 1594, 21, "$sub", { h: 70, cb: "$ink" }); foot(p, { m: 80 });
  } }));

  // 13 --------------------------------------------------------------- one IMEI, one request
  A.add(A4({ id: "rpt1", n: "One IMEI, one request", tag: "Black, repeat calls by partner", g: ["par"], o: { th: "vivo", f: "space", bg: { c1: "#0E1120" } }, make: function (p, D) {
    p.logo(90, 70, 60, { chip: true }).h("One IMEI. One request.", 90, 190, 1060, 76, "#FFFFFF", { mx: 1 }).t("Every extra call for an IMEI that is already blocked adds load for all partners. The clean pattern is one query and one process call.", 90, 300, 1040, 27, "#FFFFFF/70", { h: 84 });
    if (has(D, "cpb")) tiles(p, [["{cpbA}×", "requests per blocked IMEI, all partners"], ["{clean} of {live}", "partners within the limit"]], 90, 430, 1060, 190, { bg: "#FFFFFF/8", c: "$acc", lc: "#FFFFFF/70", z: 58 });
    p.t("Requests per IMEI that stays blocked", 90, 680, 1060, 28, "#FFFFFF", { wt: 1 }).c("pbar", 90, 760, 1060, 700, { m: "cpb", z: 24, on: 0 });
    foot(p, { c: "#FFFFFF/55", lc: "#FFFFFF/15" });
  } }));

  // 14 --------------------------------------------------------------- block once, keep it blocked
  A.add(PH({ id: "unb1", n: "Block once, keep it blocked", tag: "4:5, unblocking after blocking by partner", g: ["par"], o: { th: "navy", f: "outfit" }, make: function (p, D) {
    p.logo(70, 60, 60).h("Block once. Keep it blocked.", 70, 160, 940, 66, "$ink", { mx: 1 }).t("An IMEI that is blocked and then unblocked again costs two calls and can leave a wrong final status for payout.", 70, 250, 940, 26, "$sub", { h: 84 });
    if (has(D, "ub")) p.t("**{ubA}** of blocked IMEIs were unblocked again, all partners together.", 70, 360, 940, 30, "$ink", { h: 80 });
    p.c("pbar", 70, 480, 940, 720, { m: "ub", z: 24 }); foot(p, { m: 70 });
  } }));

  // 15 --------------------------------------------------------------- query to process
  A.add(SQ({ id: "q2p", n: "Query to process", tag: "Square, how many queries become a sale", g: ["par", "biz"], o: { th: "teal", f: "manrope" }, make: function (p, D) {
    p.logo(70, 60, 54).h("From query to process", 70, 160, 940, 60, "$ink", { mx: 1 }).t("A high share of query calls that end in a process call means checks are made for real sales, not for trials.", 70, 246, 940, 25, "$sub", { h: 80 });
    if (has(D, "conv")) p.t("**{convA}** of query calls led to a process call.", 70, 350, 940, 30, "$ink", { mx: 1 });
    p.c("pbar", 70, 430, 940, 540, { m: "conv", z: 22 }); foot(p, { m: 70 });
  } }));

  // 16 --------------------------------------------------------------- podium
  A.add(PH({ id: "pod3", n: "Best rated partners", tag: "4:5 podium, saffron and blue", g: ["par", "news"], o: { th: "fest", f: "archivo", bg: { c1: "#F5F7FF" } }, make: function (p, D) {
    p.logo(70, 60, 60).tag("PARTNER RATING", 610, 74, 20, "$acc", "#FFFFFF", { a: "r", w: 400 }).h("Best rated on the new APIs", 70, 180, 940, 66, "$ink", { mx: 1 }).t("Rated on repeat calls, block then unblock, query to process, success and answer time.", 70, 268, 940, 26, "$sub", { h: 80 });
    p.c("podium", 70, 430, 940, 650, { z: 30 }); p.t("Ratings out of 5, {day}. Every partner gets its own sheet with the details.", 70, 1120, 940, 24, "$sub", { h: 70 }); foot(p, { m: 70 });
  } }));

  // 17 --------------------------------------------------------------- EMI is growing
  A.add(A4({ id: "grw", n: "EMI is growing", tag: "December EMI figures and why APIs carry them", g: ["mgt", "news"], o: { f: "sora", bg: { c1: "$pri", c2: "$deep", a: 160 } }, make: function (p) {
    p.logo(90, 70, 62, { chip: true }).t("{emiP}", 640, 84, 510, 24, "$on/80", { a: "r" }).h("Every EMI sale passes through these APIs", 90, 200, 1060, 70, "$on", { h: 160 });
    tiles(p, [["{emiN}", "phones validated for EMI"], ["{emiAmt}", "finance amount"]], 90, 430, 1060, 230, { bg: "#FFFFFF/10", c: "$on", lc: "$on/75", z: 66 });
    tiles(p, [["{emiAvg}", "average finance per phone"], ["{emiStores}", "stores in {emiStates} states"], ["{emiAct}", "of validated phones activated"]], 90, 690, 1060, 210, { bg: "#FFFFFF/10", c: "$on", lc: "$on/75", z: 48 });
    p.t("As EMI attach grows, the APIs decide how fast and how reliably each sale goes through. That is why the move to the new APIs matters for every state.", 90, 980, 1040, 30, "$on/90", { h: 140, lh: 1.4 });
    p.g("growth", 880, 1240, 270); foot(p, { src: "Source: vWork EMI validation report, {emiP}, without demo phones.", c: "$on/65", lc: "$on/20" });
  } }));

  // 18 --------------------------------------------------------------- at the counter
  A.add(PH({ id: "ctr3", n: "What changes at the counter", tag: "4:5 for ground teams", g: ["biz", "news"], o: { th: "sky", f: "outfit" }, make: function (p) {
    p.r(0, 0, 1080, 470, "$pri").logo(70, 60, 64, { chip: true }).g("pos", 770, 70, 250).h("What changes at the counter", 70, 200, 680, 70, "$on", { h: 170 });
    [["bolt", "Quicker approval", "The EMI check comes back fast, even in rush hours."], ["find", "A clear reason", "If a check fails, the screen says why, so the next step is clear."], ["tag", "The right offer", "Scheme, student and corporate offers are checked in the same call."], ["shield", "Safe IMEI status", "Blocked means blocked; the IMEI can't be financed twice."]].forEach(function (a, i) { var y = 520 + i * 180; p.grp(function () { p.ic(a[0], 70, y + 6, 54, "$pri").t(a[1], 150, y, 860, 34, "$ink", { wt: 2, mx: 1 }).t(a[2], 150, y + 50, 860, 26, "$sub", { h: 80 }); }); });
    p.t("Share this with your stores and promoters.", 70, 1260, 940, 24, "$sub");
  } }));

  // 19 --------------------------------------------------------------- what to tell the retailer
  A.add(A4({ id: "tell", n: "What to tell your retailer", tag: "Green, talking points for state teams", g: ["biz"], o: { th: "forest", f: "franklin" }, make: function (p) {
    p.logo(90, 70, 60).tag("FOR STATE TEAMS", 750, 84, 20, "$pri", "#FFFFFF", { a: "r", w: 400 }).h("Four lines for your retailers", 90, 200, 1060, 66, "$ink", { mx: 1 });
    [["vivo EMI checks now run on new, faster APIs.", "Partners move by {all}; the old APIs stop on {offd}."], ["A failed check now shows its reason.", "Note the message and the IMEI; the reason tells what to do."], ["Offers are checked in the same step.", "Scheme, student and corporate offers are validated with the IMEI."], ["Problems reach vivo with a reference.", "Share the IMEI, the time and the screen message with your BI team."]].forEach(function (a, i) { var y = 360 + i * 250; p.grp(function () { p.t(String(i + 1), 90, y, 80, 90, "$pri", { wt: 2 }).t(a[0], 200, y + 8, 950, 34, "$ink", { wt: 2, h: 90 }).t(a[1], 200, y + 106, 950, 26, "$sub", { h: 80 }); }); if (i < 3) p.l(200, y + 220, 1150, y + 220, "$line", 2); });
    p.r(90, 1400, 1060, 150, "$soft", { rx: 18 }).t("Questions from stores: **{ct}**", 124, 1450, 1000, 28, "$ink"); foot(p);
  } }));

  // 20 --------------------------------------------------------------- old vs new, feature by feature
  A.add(WD({ id: "fmx", n: "Old and new, feature by feature", tag: "Black matrix with ticks", g: ["mgt", "biz"], o: { th: "black", f: "manrope", bg: { c1: "#0E1120" } }, make: function (p) {
    p.logo(90, 60, 56, { chip: true }).h("Old APIs and new APIs, side by side", 90, 150, 1500, 62, "#FFFFFF", { mx: 1 });
    var F = [["Message format", "SOAP / XML", "JSON"], ["Reply to a failure", "a status number", "named errorCode and message"], ["Finding one request", "search by IMEI and time", "traceId on every answer"], ["Scheme and finance amount", "not mandatory", "mandatory in every check"], ["Student and corporate offers", "no field for them", "specialBusinessList 5 and 6"], ["State code", "needed", "not needed"], ["Logs", "IMEI Opera Logs", "vWork EMI log, with the BI tools"]];
    p.t("Feature", 90, 270, 600, 24, "#FFFFFF/55", { wt: 1 }).t("Old APIs", 720, 270, 500, 24, "#FFFFFF/55", { wt: 1 }).t("New APIs", 1280, 270, 550, 24, "$acc", { wt: 1 });
    F.forEach(function (r, i) { var y = 320 + i * 92; p.grp(function () { p.r(90, y, 1740, 80, i % 2 ? "#FFFFFF/0" : "#FFFFFF/6", { rx: 12 }).t(r[0], 120, y + 26, 580, 27, "#FFFFFF", { wt: 1, mx: 1 }).ic("x", 720, y + 24, 30, "#FF8A80").t(r[1], 768, y + 26, 480, 26, "#FFFFFF/70", { mx: 1 }).ic("check", 1280, y + 24, 30, "#7EE2A8").t(r[2], 1328, y + 26, 480, 26, "#FFFFFF", { wt: 1, mx: 1 }); }); });
    p.t("Old APIs stop working on {offd}.", 90, 990, 1740, 22, "#FFFFFF/55");
  } }));

  // 21 --------------------------------------------------------------- before and now in numbers
  A.add(A4({ id: "bnw", n: "Before and now, measured", tag: "Old SOAP log against the new JSON log", g: ["mgt", "par"], o: { th: "vivo", f: "archivo" }, make: function (p, D) {
    p.logo(90, 70, 60).h("Before and now, measured on real logs", 90, 190, 1060, 62, "$ink", { h: 140 });
    p.t("The same measures read from the old IMEI Opera Logs and from the new vWork EMI log. Rates are compared, because the two logs cover different days.", 90, 350, 1060, 26, "$sub", { h: 84 });
    if (has(D, "cmp")) p.c("pair", 90, 480, 1060, 620, { z: 25 }).c("dumb", 90, 1150, 1060, 360, { z: 22, n: 10 }); else slot(p, 90, 480, 1060, 1000, "Old and new side by side: fetch one log of the old APIs (Old APIs → Fetch logs) and one of the new");
    foot(p, { src: "{src} {srcO}" });
  } }));

  // 22 --------------------------------------------------------------- how one check flows
  A.add(WD({ id: "flw3", n: "How one EMI check flows", tag: "Navy, partner to vWork and back", g: ["biz", "mgt"], o: { th: "navy", f: "outfit", bg: { c1: "$deep" } }, make: function (p) {
    p.logo(90, 60, 56, { chip: true }).h("One EMI check, start to finish", 90, 150, 1500, 62, "$ond", { mx: 1 });
    var S = [["pos", "Partner POS or bank", "sends IMEI, scheme and finance amount"], ["apihub", "vWork JSON API", "checks credentials and mandatory fields"], ["imei", "Rules in vWork", "IMEI, model permission, scheme, activation time"], ["approved", "Answer", "processStatus, errorCode, message and traceId"]];
    S.forEach(function (a, i) { var x = 90 + i * 445; p.grp(function () { p.r(x, 300, 400, 560, "#FFFFFF/7", { rx: 24 }).g(a[0], x + 100, 330, 200).t(a[1], x + 30, 580, 340, 32, "$ond", { wt: 2, a: "m", mx: 1 }).t(a[2], x + 30, 640, 340, 24, "$ond/75", { a: "m", h: 160 }); }); if (i < 3) p.l(x + 404, 580, x + 440, 580, "$acc", 5, { ar: 1 }); });
    p.t("The whole check runs inside vWork, so the IMEI status, the offer and the log stay in one place.", 90, 920, 1740, 27, "$ond/85", { mx: 1 });
  } }));

  // 23 --------------------------------------------------------------- cleaner payouts
  A.add(A4({ id: "payc", n: "Cleaner IMEI status, cleaner payouts", tag: "Final status per IMEI and the payout check", g: ["mgt", "biz"], o: { th: "plum", f: "manrope", bg: { c1: "#FBF7FC" } }, make: function (p, D) {
    p.logo(90, 70, 60).h("Cleaner IMEI status means cleaner payouts", 90, 200, 1060, 66, "$ink", { h: 150 });
    p.t("Subvention and cashback are paid IMEI by IMEI. The new APIs log every block and unblock, so the final status of each IMEI is certain.", 90, 380, 1060, 27, "$sub", { h: 90 });
    [["The latest request decides", "The last block or unblock in the EMI log is the final status used for payout."], ["No double claims", "An IMEI that was unblocked and blocked again, or claimed in two months, is found at once."], ["Checked with a tool", "The BI app's EMI payout check compares the payout sheet with the API logs."]].forEach(function (a, i) { var y = 520 + i * 210; p.grp(function () { p.r(90, y, 1060, 186, "#FFFFFF", { rx: 20 }).ic(["check", "shield", "find"][i], 124, y + 40, 54, "$pri").t(a[0], 210, y + 34, 900, 32, "$ink", { wt: 2, mx: 1 }).t(a[1], 210, y + 86, 900, 25, "$sub", { h: 80 }); }); });
    if (has(D, "ub")) tiles(p, [["{still}", "IMEIs blocked and kept"], ["{ubA}", "unblocked after blocking"]], 90, 1180, 1060, 200, {}); else slot(p, 90, 1180, 1060, 200, "IMEIs blocked and kept");
    foot(p);
  } }));

  // 24 --------------------------------------------------------------- secure by design
  A.add(SQ({ id: "sec3", n: "Secure by design", tag: "Square, black with a lock", g: ["mgt", "biz"], o: { th: "black", f: "space", bg: { c1: "#0B0E1C" } }, make: function (p) {
    p.logo(70, 60, 56, { chip: true }).g("lock", 790, 40, 220).h("Secure by design", 70, 260, 940, 70, "#FFFFFF", { mx: 1 });
    ["Separate credentials for every partner", "Signed requests and checked mandatory fields", "Wrong credentials refused at once", "Every call logged in vWork with its traceId"].forEach(function (s, i) { p.grp(function () { p.ic("check", 70, 420 + i * 120, 40, "#7EE2A8").t(s, 134, 422 + i * 120, 880, 30, "#FFFFFF", { wt: 1, mx: 1 }); }); });
    p.t("Only vivo's own systems decide whether an IMEI can be financed.", 70, 940, 940, 25, "#FFFFFF/65", { mx: 1 });
  } }));

  // 25 --------------------------------------------------------------- 2027 roadmap
  A.add(A4({ id: "rm27", n: "What the new APIs open up in 2027", tag: "Indigo roadmap, marked as plans", g: ["mgt", "biz"], o: { th: "indigo", f: "sora" }, make: function (p) {
    p.logo(90, 70, 60).tag("PLANS FOR {yr}", 750, 84, 20, "$acc", "#FFFFFF", { a: "r", w: 400 }).h("What the new APIs open up in {yr}", 90, 200, 1060, 66, "$ink", { h: 150 });
    [["emiphone", "Mobile + IoT bundles", "Validate a phone and a vivo IoT product for one combo offer, and report which two were sold together."], ["coins", "CD and SD programmes", "Consumer and special discount programmes on the same request flow."], ["gradcap", "Student and corporate on every partner", "Offers checked with specialBusinessList, without a separate process."], ["bolt", "Faster scheme launches", "New schemes set up in vWork and live on all partners in less time."]].forEach(function (a, i) { var y = 400 + i * 270; p.grp(function () { p.r(90, y, 1060, 240, "$soft", { rx: 22 }).g(a[0], 116, y + 30, 180).t(a[1], 330, y + 50, 780, 34, "$ink", { wt: 2, mx: 1 }).t(a[2], 330, y + 108, 780, 25, "$sub", { h: 110 }); }); });
    p.t("These are plans of the BI and affordability teams; dates follow partner readiness.", 90, 1520, 1060, 22, "$sub", { mx: 1 }); foot(p);
  } }));

  // 26 --------------------------------------------------------------- busiest minute
  A.add(SQ({ id: "bmin", n: "Busiest minute", tag: "Square, peak requests in one minute", g: ["load", "news"], o: { th: "black", f: "sora", fs: ["anton"], bg: { c1: "#0E1120" } }, make: function (p, D) {
    p.logo(70, 60, 56, { chip: true }).t("THE BUSIEST MINUTE", 70, 190, 940, 34, "$acc", { wt: 1 });
    if (has(D, "pm")) p.h("{pm}", 64, 250, 960, 340, "#FFFFFF", { f: "anton", mx: 1, lh: 1 }).t("EMI requests in a single minute, and up to **{ps}** in one second, answered by the new APIs.", 70, 640, 940, 34, "#FFFFFF/80", { h: 160, cb: "#FFFFFF" }); else slot(p, 70, 260, 940, 500, "Most requests in one minute and in one second", "#FFFFFF");
    p.t("{day}", 70, 960, 940, 24, "#FFFFFF/55");
  } }));

  // 27 --------------------------------------------------------------- day by day
  A.add(WD({ id: "dbd", n: "Day by day", tag: "Requests on each day of the log", g: ["load", "mgt"], o: { th: "slate", f: "franklin" }, make: function (p, D) {
    p.logo(90, 60, 56).t("{day}", 1230, 72, 600, 24, "$sub", { a: "r" }).h("Requests on the new APIs, day by day", 90, 150, 1500, 60, "$ink", { mx: 1 });
    if (has(D, "days")) p.c("days", 90, 280, 1740, 600, { z: 24 }); else slot(p, 90, 280, 1740, 600, "Requests on each day");
    p.t(has(D, "days") ? "Busiest day: **{bdD}** with {bdN} requests, {bdX} times the average day." : "Each bar is one day of the log; the dashed line is the average day.", 90, 920, 1740, 27, "$ink", { mx: 1 }); foot(p, { m: 90 });
  } }));

  // 28 --------------------------------------------------------------- partners, one standard
  A.add(SQ({ id: "p12", n: "Partners, one standard", tag: "Square, partner names as chips", g: ["news", "par"], o: { th: "vivo", f: "outfit" }, make: function (p) {
    p.logo(70, 60, 56).h("Every partner. One standard.", 70, 160, 940, 66, "$ink", { mx: 1 }).t("Banks, NBFCs and POS partners send their EMI checks to the same new APIs.", 70, 250, 940, 26, "$sub", { mx: 1 });
    p.nm(70, 340, 940, 560, { st: "chips", z: 30 }); p.t("Old APIs off from **{offd}**.", 70, 960, 940, 26, "$ink", { mx: 1 });
  } }));

  // 29 --------------------------------------------------------------- new year greeting
  A.add(PH({ id: "hny", n: "New year greeting", tag: "4:5 festive card for the ground teams", g: ["news"], o: { th: "fest", f: "playfair", fs: ["outfit"], bg: { c1: "$deep", pat: "conf" } }, make: function (p) {
    p.logo(70, 60, 62, { chip: true }).g("lights", 640, 40, 380).t("Happy New Year", 70, 380, 940, 44, "$acc", { it: 1, wt: 1 }).h("{yr}", 64, 430, 960, 250, "$ond", { mx: 1, lh: 1 });
    p.t("Thank you, ground teams. You start the year with stronger EMI APIs: faster checks, clear reasons and room for more sales.", 70, 740, 940, 34, "$ond/90", { f: "outfit", h: 200, lh: 1.4 });
    p.r(70, 1040, 940, 150, "#FFFFFF/10", { rx: 22 }).t("**{live}** partners live · old APIs off from **{offd}**", 100, 1094, 880, 30, "$ond", { f: "outfit", mx: 1, a: "m" }).t("Business Innovation, vivo India", 70, 1262, 940, 24, "$ond/65", { f: "outfit", a: "m" });
  } }));

  // 30 --------------------------------------------------------------- most failures are genuine checks
  A.add(A4({ id: "gen3", n: "Most failures are genuine checks", tag: "Teal, failures by reason", g: ["biz", "par"], o: { th: "teal", f: "manrope" }, make: function (p, D) {
    p.logo(90, 70, 60).h("A failed check is usually the system doing its job", 90, 200, 1060, 62, "$ink", { h: 150 });
    p.t("The new APIs refuse an IMEI that is already blocked, not activated in time or not allowed for the partner. That protects vivo and the customer.", 90, 370, 1060, 27, "$sub", { h: 90 });
    if (D.sum.fail > 0) p.c("reasons", 90, 500, 1060, 640, { z: 25, n: 7 }); else slot(p, 90, 500, 1060, 640, "Failed checks by reason");
    p.t(has(D, "vr") ? "Successful requests: **{vr}** of all answered requests. Failed: {fr}." : "Success and failure shares fill themselves from the EMI log.", 90, 1200, 1060, 27, "$ink", { h: 80 }); foot(p);
  } }));

  // 31 --------------------------------------------------------------- partner best practice
  A.add(A4({ id: "bpr", n: "Partner best practice", tag: "Four rules for clean API use", g: ["par", "biz"], o: { th: "vivo", f: "outfit", bg: { c1: "#F4F6FC" } }, make: function (p) {
    p.logo(90, 70, 60).tag("FOR PARTNERS", 750, 84, 20, "$pri", "#FFFFFF", { a: "r", w: 400 }).h("Four rules for clean API use", 90, 200, 1060, 66, "$ink", { mx: 1 });
    p.t("Clean calls keep the APIs fast for every partner, especially in peak hours.", 90, 300, 1060, 27, "$sub", { mx: 1 });
    [["target", "One block call per confirmed sale", "Query first, then process once the customer has agreed."], ["redo", "No repeat call after a success", "A success answer is final; calling again only adds load."], ["clock", "Few retries, with a gap", "After a timeout, wait before trying again, and stop after a few tries."], ["doc", "A reason for every unblock", "Unblock only for a real cancellation or return, and record why."]].forEach(function (a, i) { var y = 420 + i * 250; p.grp(function () { p.r(90, y, 1060, 220, "#FFFFFF", { rx: 22 }).ic(a[0], 128, y + 48, 60, "$pri").t(a[1], 220, y + 44, 900, 32, "$ink", { wt: 2, mx: 1 }).t(a[2], 220, y + 100, 900, 25, "$sub", { h: 80 }); }); });
    foot(p);
  } }));

  // 32 --------------------------------------------------------------- a day on the new APIs
  A.add(WD({ id: "day1", n: "A day on the new APIs", tag: "Sky infographic, tiles of one day", g: ["news", "load"], o: { th: "sky", f: "sora" }, make: function (p, D) {
    p.logo(90, 60, 56).h("A day on the new EMI APIs", 90, 150, 1500, 62, "$ink", { mx: 1 });
    var K = [[has(D, "perDay") ? "{perDay}" : "{req}", has(D, "perDay") ? "requests on an average day" : "requests in this log", "chart"], [has(D, "pk") ? "{pkN}" : "{live}", has(D, "pk") ? "in the busiest hour, {pkH}" : "partners sending checks", "clock"], [has(D, "still") ? "{still}" : "{blk}", "IMEIs blocked for EMI", "lock"], [has(D, "t") ? "{p50}" : "JSON", has(D, "t") ? "usual answer time" : "one format for all partners", "bolt"]];
    K.forEach(function (a, i) { var x = 90 + i * 440; p.grp(function () { p.r(x, 300, 410, 520, i % 2 ? "$soft" : "$pri", { rx: 26 }).ic(a[2], x + 34, 340, 56, i % 2 ? "$pri" : "#FFFFFF").t(a[0], x + 34, 480, 350, 62, i % 2 ? "$pt" : "#FFFFFF", { wt: 2, mx: 1 }).t(a[1], x + 34, 580, 350, 25, i % 2 ? "$sub" : "#FFFFFF/85", { h: 120 }); }); });
    p.t("All figures from the vWork EMI log, {day}.", 90, 880, 1740, 24, "$sub", { mx: 1 }); foot(p, { m: 90 });
  } }));

  // 33 --------------------------------------------------------------- minimal poster
  A.add(A4({ id: "qte", n: "Minimal poster", tag: "White, one sentence in large type", g: ["news", "mgt"], o: { th: "black", f: "playfair", fs: ["franklin"] }, make: function (p, D) {
    p.logo(90, 90, 60).r(90, 330, 140, 10, "$acc").h("Every EMI check now ends with a clear answer.", 90, 420, 1060, 110, "$ink", { h: 520, lh: 1.12 });
    p.t(has(D, "clear") ? "**{clear}** of requests on the new APIs got a success or a named reason." : "A success, or a failure with its reason and a traceId.", 90, 1040, 1000, 34, "$sub", { f: "franklin", h: 140, cb: "$ink" });
    p.t("New EMI APIs · vivo India · {yr}", 90, 1560, 1060, 24, "$sub", { f: "franklin" });
  } }));

  // 34 --------------------------------------------------------------- state affordability news
  A.add(A4({ id: "afn", n: "State affordability news", tag: "Sand newspaper with masthead and columns", g: ["news"], o: { th: "coffee", f: "playfair", fs: ["franklin"], bg: { c1: "#FBF7F0" } }, make: function (p, D) {
    p.t("{date} · New year edition", 90, 70, 1060, 22, "$sub", { f: "franklin", a: "m" }).h("The Affordability Times", 90, 110, 1060, 92, "$ink", { a: "m", mx: 1 }).l(90, 230, 1150, 230, "$ink", 3).l(90, 240, 1150, 240, "$ink", 1);
    p.h("All EMI partners move to vivo's new APIs", 90, 290, 1060, 64, "$ink", { h: 150 });
    p.t("**{live} partners live.** EMI checks now run on JSON APIs inside vWork. The old APIs stop on {offd}.", 90, 460, 1060, 28, "$ink", { f: "franklin", h: 90 });
    p.t("Faster at the counter\n\nA check now comes back with a clear result and its reason, so stores know the next step at once.", 90, 600, 330, 23, "$ink", { f: "franklin", h: 420, lh: 1.42 });
    p.t("Ready for festivals\n\nThe new APIs take many requests in parallel. Peak days no longer mean “no service available”.", 455, 600, 330, 23, "$ink", { f: "franklin", h: 420, lh: 1.42 });
    p.t("New offers, faster\n\nScheme and finance amount travel with each check, so student, corporate and state offers launch with less IT work.", 820, 600, 330, 23, "$ink", { f: "franklin", h: 420, lh: 1.42 });
    p.l(437, 600, 437, 1000, "$line", 2).l(802, 600, 802, 1000, "$line", 2);
    p.r(90, 1060, 1060, 300, "$soft", { rx: 6 }).t("December in figures", 124, 1090, 1000, 26, "$sub", { f: "franklin", wt: 1 }).t("**{emiN}** phones validated for EMI · **{emiAmt}** financed · **{emiStores}** stores", 124, 1150, 1000, 32, "$ink", { f: "franklin", h: 180, lh: 1.4 });
    foot(p, { src: "Source: vWork EMI validation report, {emiP}." });
  } }));

  // 35 --------------------------------------------------------------- watch list
  A.add(LS({ id: "wtl", n: "Partner watch list", tag: "A4 landscape table with repeat calls and unblocking", g: ["par", "mgt"], o: { th: "ember", f: "franklin" }, make: function (p, D) {
    p.logo(80, 60, 56).t("{day}", 1074, 74, 600, 24, "$sub", { a: "r" }).h("Partner watch list: repeat calls and unblocking", 80, 144, 1594, 56, "$ink", { mx: 1 });
    p.tb(80, 236, 1594, 790, { sort: "req", badge: 0, cols: ["rk", "n", "req", "still", "cpb", "ub", has(D, "conv") ? "conv" : "blk", has(D, "vr") ? "vr" : "share", "rate"], z: 24, zb: 1, bars: has(D, "vr") ? ["vr"] : ["share"], bold: "rate" });
    p.t("**Watch** above 2 requests per blocked IMEI or 5% unblocked after blocking. **Action** above 3 requests or 15%. Rating: average points of five parameters, 5 is best.", 80, 1052, 1594, 22, "$sub", { h: 70, cb: "$ink" }); foot(p, { m: 80 });
  } }));

  // 36 --------------------------------------------------------------- management one-pager
  A.add(A4({ id: "mg1", n: "Management one-pager", tag: "Black header, wins and next steps", g: ["mgt"], o: { th: "black", f: "manrope" }, make: function (p, D) {
    p.r(0, 0, 1240, 600, "$deep").logo(90, 62, 66, { chip: true }).t("For management · {date}", 640, 78, 510, 24, "$ond/75", { a: "r" }).h("New EMI APIs: live, measured and improving", 90, 190, 1060, 66, "$ond", { h: 150 });
    var K = front(D, 4); tiles(p, K, 90, 380, 1060, 180, { bg: 0, c: "$acc", lc: "$ond/75", z: 50, g: 20 });
    p.t("What we have achieved", 90, 660, 1060, 30, "$pt", { wt: 1 }).t("All live partners on JSON APIs before the old APIs stop on {offd}.\nEvery failure has a named code and every request a traceId.\nOffers checked with scheme and finance amount in one call.", 90, 712, 1060, 25, "$ink", { bl: "check", bc: "$pt", h: 230, ps: .4 });
    p.t("What we do next", 90, 1000, 1060, 30, "$pt", { wt: 1 }).t("Weekly review of each partner against the limits; partners above them get a written action plan.\nSOP for every new partner and scheme, with live monitoring on go-live days.\nIoT bundle validation and CD / SD programmes on the same APIs in {yr}.", 90, 1052, 1060, 25, "$ink", { bl: "num", h: 260, ps: .4 });
    if (has(D, "rate")) p.t("Best rated partners: **{r1}** ({r1s} of 5), {r2}, {r3}.", 90, 1380, 1060, 25, "$ink", { mx: 1 });
    foot(p);
  } }));

  // 37 --------------------------------------------------------------- request status
  A.add(SQ({ id: "rqs", n: "Status of every request", tag: "Square, successful, failed and unanswered requests", g: ["mgt", "par"], o: { th: "navy", f: "manrope", bg: { c1: "#F3F6FC" } }, make: function (p, D) {
    p.logo(70, 60, 54).t("{day}", 560, 72, 450, 22, "$sub", { a: "r" }).h("Status of every request", 70, 170, 940, 62, "$ink", { mx: 1 }).t("Each request on the new APIs ends as a success or with a reason. Requests without any answer are watched every day.", 70, 256, 940, 25, "$sub", { h: 80 });
    if (D.sum.ok + D.sum.fail + D.sum.nores > 0) p.c("rstat", 70, 380, 940, 520, { z: 26 }); else slot(p, 70, 380, 940, 520, "Successful, failed and unanswered requests");
    foot(p, { m: 70 });
  } }));
})();
