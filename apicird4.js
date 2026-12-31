/* 📄 API one-pagers, set 4: 18 designs on the comparison of the old SOAP APIs with the new JSON EMI APIs.
   They are filled by Product permissions → 📚 Saved log reads → 🔀 Compare reads: the last comparison made on this device
   (LOGCMP.lastSlim()). Each one says the status (partners live, old APIs off) and the result of the comparison in brief.
   Every figure comes from the compared reads; a figure that the comparison doesn't have is never guessed: the design then
   shows a box that says how to fill it. Same kind of documents as apicird1–3: every element can be changed in the editor. */
(function () {
  "use strict";
  var A = window.APICIR, PF = window.APIPERF; if (!A || !A.d3 || A.d4) return; A.d4 = 1;
  var H = A.H, U = PF.u, nI = U.nI, T1 = A.T1, tw = A.tw, mix = A.mix, dash = "–";
  var pc = function (v) { return v == null || !isFinite(v) ? null : U.pct(v).replace(" %", "%"); };
  var d2 = function (v) { return v == null || !isFinite(v) ? null : String(Math.round(v * 100) / 100); };
  var p1k = function (v) { return v == null || !isFinite(v) ? null : String(Math.round(v * 100000) / 100); };
  var sec = function (v) { return v == null || !isFinite(v) ? null : U.sec(v); };
  var MN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], dt = function (d) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ""); return m ? +m[3] + " " + MN[+m[2] - 1] + " " + m[1] : ""; };
  var per = function (r) { return r && r.from ? (r.to && r.to !== r.from ? dt(r.from) + " – " + dt(r.to) : dt(r.from)) : ""; };

  // ================================================================ the comparison → D.cx and the {cx…} figures
  // measures: [label, format, max of a bar (1 = a share), lower is better]
  var CXM = { vr: ["Success rate", pc, 1, 0], fr: ["Failure rate", pc, 1, 1], genR: ["Errors without a clear reason, per 1,000 requests", p1k, 0, 1], named: ["Failures that name their reason", pc, 1, 0], nrr: ["No response logged", pc, 1, 1], t2: ["Answered within 2 seconds", pc, 1, 0], t1: ["Answered within 1 second", pc, 1, 0], s6: ["Slower than 6 seconds", pc, 1, 1], p50: ["Median answer time", sec, 0, 1], rpb: ["Requests per blocked IMEI", d2, 0, 1], br: ["Blocking success", pc, 1, 0], pkM: ["Most requests in one minute", nI, 0, 0], perDay: ["Requests per day", nI, 0, 0], busyFr: ["Failure rate in the busiest hours", pc, 1, 1] };
  var TOK4 = [["cxA", "Compared: before (old)"], ["cxB", "Compared: after (new)"], ["cxPerA", "Period of the old read"], ["cxPerB", "Period of the new read"], ["cxVrA", "Success rate before"], ["cxVrB", "Success rate after"], ["cxVrD", "Success rate change (points)"], ["cxFrA", "Failure rate before"], ["cxFrB", "Failure rate after"], ["cxFrCut", "Failure rate cut by (relative)"],
    ["cxGenA", "Unclear errors per 1,000 before"], ["cxGenB", "Unclear errors per 1,000 after"], ["cxGenCut", "Unclear errors cut by (relative)"], ["cxNamA", "Failures with a reason before"], ["cxNamB", "Failures with a reason after"], ["cxP50A", "Median time before"], ["cxP50B", "Median time after"], ["cxT2A", "Within 2 s before"], ["cxT2B", "Within 2 s after"],
    ["cxPkA", "Peak per minute before"], ["cxPkB", "Peak per minute after"], ["cxRpbA", "Requests per blocked IMEI before"], ["cxRpbB", "Requests per blocked IMEI after"], ["cxNrA", "No response before"], ["cxNrB", "No response after"], ["cxReqA", "Requests in the old read"], ["cxReqB", "Requests in the new read"], ["cxDayA", "Requests per day before"], ["cxDayB", "Requests per day after"], ["cxAvoid", "Failures avoided at the new rate"], ["cxN", "Reads compared"],
    ["cxS1", "What changed 1"], ["cxS2", "What changed 2"], ["cxS3", "What changed 3"], ["cxS4", "What changed 4"], ["cxS5", "What changed 5"], ["cxW", "How alike the reads are"]];
  function cxOf() { var L = window.LOGCMP; if (L && L.lastSlim) return L.lastSlim(); try { return JSON.parse(localStorage.getItem("pp-cmp-last") || "null"); } catch (e) { return null; } }
  function enrich(D) {
    var c = cxOf(), k = D.k; TOK4.forEach(function (t) { k[t[0]] = dash; }); D.cx = null;
    if (!c || !c.A || !c.B || !c.reads || c.reads.length < 2) return D; D.cx = c; var a = c.A, b = c.B, on = c.mode === "on";
    var st = function (z, f, v) { var x = f(v); if (x != null) k[z] = x; };
    k.cxA = on ? "Old SOAP APIs" : a.short || "Before"; k.cxB = on ? "New JSON APIs" : b.short || "After"; k.cxPerA = per(a) || dash; k.cxPerB = per(b) || dash; k.cxN = String(c.reads.length);
    st("cxVrA", pc, a.vr); st("cxVrB", pc, b.vr); if (a.vr != null && b.vr != null) k.cxVrD = (b.vr >= a.vr ? "+" : "−") + (Math.round(Math.abs(b.vr - a.vr) * 1000) / 10) + " pts";
    st("cxFrA", pc, a.fr); st("cxFrB", pc, b.fr); if (a.fr > 0 && b.fr != null && b.fr < a.fr) k.cxFrCut = pc((a.fr - b.fr) / a.fr);
    st("cxGenA", p1k, a.genR); st("cxGenB", p1k, b.genR); if (a.genR > 0 && b.genR != null && b.genR < a.genR) k.cxGenCut = pc((a.genR - b.genR) / a.genR);
    st("cxNamA", pc, a.named); st("cxNamB", pc, b.named); st("cxP50A", sec, a.p50); st("cxP50B", sec, b.p50); st("cxT2A", pc, a.t2); st("cxT2B", pc, b.t2);
    if (a.pkM != null) k.cxPkA = nI(a.pkM); if (b.pkM != null) k.cxPkB = nI(b.pkM); st("cxRpbA", d2, a.rpb); st("cxRpbB", d2, b.rpb); st("cxNrA", pc, a.nrr); st("cxNrB", pc, b.nrr);
    k.cxReqA = nI(a.n); k.cxReqB = nI(b.n); if (a.perDay != null) k.cxDayA = nI(a.perDay); if (b.perDay != null) k.cxDayB = nI(b.perDay);
    if (a.n && a.fr != null && b.fr != null && a.fr > b.fr) k.cxAvoid = nI(a.n * (a.fr - b.fr));
    (c.say || []).slice(0, 5).forEach(function (s, i) { k["cxS" + (i + 1)] = s[1]; }); k.cxW = (c.warn || []).length ? c.warn[0] : "Same partner filter and period in both reads.";
    return D;
  }
  var mk0 = A.make; A.make = function (M, C) { return enrich(mk0(M, C)); };
  TOK4.forEach(function (t) { A.TOK.push(t); });
  function has(D, m) { var c = D.cx; if (!c) return false; if (!m) return true; return c.A[m] != null && c.B[m] != null; }

  // ================================================================ charts (before = grey, after = the main colour)
  function lgd(b, S, I, main, x, y, z, D) { var t = z * .86, A0 = D.k.cxA, B0 = D.k.cxB, w2 = tw(S, B0, t, 1), x2 = x - w2, w1 = tw(S, A0, t), x1 = x2 - t * 2.6 - w1; b.r(x1 - t * 1.1, y - t * .74, t * .78, t * .78, I.grey, { rx: 3 }); T1(b, S, x1, y, A0, t, I.sub); b.r(x2 - t * 1.1, y - t * .74, t * .78, t * .78, main, { rx: 3 }); T1(b, S, x2, y, B0, t, I.ink, { w: 1 }); }
  function keys(b, S, I, L, x0, y, w, t) { var x = x0; L.forEach(function (c) { var iw = t * 1.45 + tw(S, c[0], t); if (x > x0 && x + iw > x0 + w) { x = x0; y += t * 1.7; } b.r(x, y - t * .9, t, t, c[1], { rx: 3 }); T1(b, S, x + t * 1.45, y, c[0], t, I.sub); x += iw + t * 1.6; }); }   // a legend that wraps
  var noCx = function (b, e, S, I) { return A.noData(b, e, S, I, "Compare an old and a new read in Product permissions → 📚 Saved log reads → 🔀 Compare reads. The figures then stand here."); };
  A.CH.cxpair = ["Before and after, several measures", function (b, e, D, P, S, I, main) {
    if (!D.cx) return noCx(b, e, S, I); var a = D.cx.A, c = D.cx.B, z = e.z || 22, L = String(e.m || "vr,fr,genR,named,t2,nrr").split(",").filter(function (m) { return CXM[m] && a[m] != null && c[m] != null; });
    if (!L.length) return A.noData(b, e, S, I, "The compared reads don't have these figures"); var hh = z * 2, rh = Math.min((e.h - hh) / L.length, z * 4.6), lw = e.w * .34, vw = z * 5.2, bw = e.w - lw - vw, bh = Math.min(rh * .26, z * 1.1);
    lgd(b, S, I, main, e.x + e.w, e.y + z, z, D);
    L.forEach(function (m, i) { var y = e.y + hh + i * rh, M = CXM[m], mx = M[2] || Math.max(a[m], c[m], 1e-9) * 1.08, good = M[3] ? c[m] <= a[m] : c[m] >= a[m];
      T1(b, S, e.x, y + rh * .42, M[0], z * .9, I.ink, { w: 1, max: lw - z * .6 }); [[a[m], I.grey, I.sub], [c[m], main, good ? I.ink : I.bad]].forEach(function (q, j) { var yy = y + rh * .14 + j * (bh + z * .35), w = Math.max(bh * .4, bw * Math.min(1, q[0] / mx)); b.r(e.x + lw, yy, bw, bh, I.soft === I.bg ? I.line : I.soft, { rx: bh / 2 }).r(e.x + lw, yy, w, bh, q[1], { rx: bh / 2 }); T1(b, S, e.x + e.w, yy + bh * .82, M[1](q[0]) || dash, z * .86, q[2], { w: j ? 2 : 0, a: "end" }); }); });
  }];
  A.CH.cxstat = ["Request status, before and after", function (b, e, D, P, S, I, main) {
    if (!D.cx) return noCx(b, e, S, I); var z = e.z || 22, rows = [[D.k.cxA, D.cx.A], [D.k.cxB, D.cx.B]], C = [["Successful", main], ["Failed, reason named", mix(main, I.bg, .55)], ["Failed, no clear reason", I.bad], ["No response", I.grey]], bh = Math.min(e.h * .2, z * 2.4);
    rows.forEach(function (r, i) { var o = r[1], n = (o.ok || 0) + (o.fail || 0) + (o.nores || 0), y = e.y + i * (bh + z * 2.8); if (!n) return; var g = Math.min(o.fail || 0, o.gen || 0), V = [o.ok || 0, (o.fail || 0) - g, g, o.nores || 0], x = e.x; T1(b, S, e.x, y + z * .9, r[0], z, I.ink, { w: 1 }); V.forEach(function (v, j) { if (!v) return; var w = Math.max(3, e.w * v / n); b.r(x, y + z * 1.4, w, bh, C[j][1], { rx: 6 }); x += w + 2; }); T1(b, S, e.x + e.w, y + z * .9, pc(o.ok / Math.max(1, o.ok + o.fail)) + " success", z * .9, I.ink, { w: 2, a: "end" }); });
    keys(b, S, I, C, e.x, e.y + 2 * (bh + z * 2.8) + z * .4, e.w, z * .78);
  }];
  A.CH.cxband = ["Answer time bands, before and after", function (b, e, D, P, S, I, main) {
    if (!D.cx) return noCx(b, e, S, I); var z = e.z || 22, R = [[D.k.cxA, D.cx.A.bands], [D.cx && D.k.cxB, D.cx.B.bands]].filter(function (r) { return r[1]; }); if (!R.length) return A.noData(b, e, S, I, "The compared reads have no answer times");
    var BL = ["≤ 0.5 s", "0.5–1 s", "1–2 s", "2–3 s", "3–6 s", "> 6 s"], C = [main, mix(main, I.bg, .3), mix(main, I.bg, .55), "#F5B83D", "#F08A24", I.bad], bh = Math.min(e.h * .2, z * 2.4);
    R.forEach(function (r, i) { var B = r[1], n = B.reduce(function (s, v) { return s + v; }, 0) || 1, y = e.y + i * (bh + z * 2.8), x = e.x; T1(b, S, e.x, y + z * .9, r[0], z, I.ink, { w: 1 }); B.forEach(function (v, j) { if (!v) return; var w = Math.max(2, e.w * v / n); b.r(x, y + z * 1.4, w, bh, C[j], { rx: 5 }); x += w + 2; }); T1(b, S, e.x + e.w, y + z * .9, pc((B[0] + B[1] + B[2]) / n) + " within 2 s", z * .9, I.ink, { w: 2, a: "end" }); });
    keys(b, S, I, BL.map(function (l, j) { return [l, C[j]]; }), e.x, e.y + R.length * (bh + z * 2.8) + z * .4, e.w, z * .76);
  }];
  A.CH.cxhour = ["Load through the day, before and after", function (b, e, D, P, S, I, main) {
    if (!D.cx || !D.cx.A.hn || !D.cx.B.hn) return D.cx ? A.noData(b, e, S, I, "The compared reads have no times by hour") : noCx(b, e, S, I); var z = e.z || 20, pt = z * 2.6, pb = z * 1.8, ih = e.h - pt - pb, st = e.w / 23, mx = 0;
    var sh = [D.cx.A.hn, D.cx.B.hn].map(function (h) { var t = h.reduce(function (s, v) { return s + v; }, 0) || 1; return h.map(function (v) { var x = v / t; if (x > mx) mx = x; return x; }); }); mx = mx || 1;
    var X = function (i) { return e.x + i * st; }, Y = function (v) { return e.y + pt + ih - v / mx * ih; }; b.l(e.x, Y(0), e.x + e.w, Y(0), I.grey, 2); b.l(e.x, Y(mx / 2), e.x + e.w, Y(mx / 2), I.line, 1.2);
    sh.forEach(function (H, j) { var d = H.map(function (v, i) { return (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1); }).join(""); b.p(d, { s: j ? main : I.grey, sw: Math.max(3, z * (j ? .24 : .16)), cap: "round", join: "round", f: "none", dash: j ? null : "10 8" }); });
    for (var i = 0; i < 24; i += 3) T1(b, S, X(i), e.y + e.h - z * .3, (i < 10 ? "0" : "") + i + ":00", z * .8, I.sub, { a: "middle" }); lgd(b, S, I, main, e.x + e.w, e.y + z, z, D); T1(b, S, e.x, e.y + z, "share of each read's requests by hour", z * .8, I.sub);
  }];
  A.CH.cxtop = ["Failures by topic, before and after", function (b, e, D, P, S, I, main) {
    if (!D.cx) return noCx(b, e, S, I); var T = (D.cx.top || []).filter(function (t) { return t.a || t.b; }), fa = D.cx.A.fail || 0, fb = D.cx.B.fail || 0, z = e.z || 22; if (!T.length || !(fa + fb)) return A.noData(b, e, S, I, "No failures in the compared reads");
    T = T.slice().sort(function (x, y) { return (y.a / (fa || 1) + y.b / (fb || 1)) - (x.a / (fa || 1) + x.b / (fb || 1)); }).slice(0, e.n || 6); var hh = z * 2, rh = Math.min((e.h - hh) / T.length, z * 4.2), lw = e.w * .36, vw = z * 4.4, bw = e.w - lw - vw, bh = Math.min(rh * .26, z);
    lgd(b, S, I, main, e.x + e.w, e.y + z, z, D);
    T.forEach(function (t, i) { var y = e.y + hh + i * rh; T1(b, S, e.x, y + rh * .42, t.k, z * .86, I.ink, { w: 1, max: lw - z * .5 }); [[fa ? t.a / fa : 0, I.grey], [fb ? t.b / fb : 0, main]].forEach(function (q, j) { var yy = y + rh * .14 + j * (bh + z * .3); b.r(e.x + lw, yy, bw, bh, I.soft === I.bg ? I.line : I.soft, { rx: bh / 2 }).r(e.x + lw, yy, Math.max(bh * .3, bw * q[0]), bh, q[1], { rx: bh / 2 }); T1(b, S, e.x + e.w, yy + bh * .85, pc(q[0]) || dash, z * .82, I.ink, { w: j ? 2 : 0, a: "end" }); }); });
  }];
  A.CH.cxpart = ["Same partners, before and after", function (b, e, D, P, S, I, main) {
    if (!D.cx) return noCx(b, e, S, I); var L = (D.cx.pm || []).filter(function (p) { return p.a[0] + p.a[1] && p.b[0] + p.b[1]; }).slice(0, e.n || 8), z = e.z || 22; if (!L.length) return A.noData(b, e, S, I, "No partner is in both compared reads. Compare reads of the same partner to see this.");
    var hh = z * 2, rh = Math.min((e.h - hh) / L.length, z * 2.8), lw = e.w * .3, vw = z * 6, bw = e.w - lw - vw; lgd(b, S, I, main, e.x + e.w, e.y + z, z, D);
    L.forEach(function (p, i) { var y = e.y + hh + i * rh + rh / 2, va = p.a[0] / (p.a[0] + p.a[1]), vb = p.b[0] / (p.b[0] + p.b[1]), xa = e.x + lw + bw * va, xb = e.x + lw + bw * vb; T1(b, S, e.x, y + z * .32, p.k, z * .9, I.ink, { w: 1, max: lw - z * .6 }); b.l(e.x + lw, y, e.x + lw + bw, y, I.line, 2).l(xa, y, xb, y, vb >= va ? main : I.bad, Math.max(4, z * .3)); b.c(xa, y, z * .42, I.grey).c(xb, y, z * .5, main); T1(b, S, e.x + e.w, y + z * .32, (pc(va) || dash) + " → " + (pc(vb) || dash), z * .82, I.ink, { w: 2, a: "end" }); });
  }];
  A.CH.cxtable = ["Before, after and the change", function (b, e, D, P, S, I, main) {
    if (!D.cx) return noCx(b, e, S, I); var a = D.cx.A, c = D.cx.B, z = e.z || 21, L = String(e.m || "vr,fr,genR,named,nrr,p50,t2,s6,pkM,rpb,br").split(",").filter(function (m) { return CXM[m] && (a[m] != null || c[m] != null); });
    var rh = Math.min(e.h / (L.length + 1), z * 2.3), cw = [e.w * .46, e.w * .18, e.w * .18, e.w * .18]; T1(b, S, e.x, e.y + rh * .62, "Measure", z * .82, I.sub, { w: 1 }); [D.k.cxA, D.k.cxB, "Change"].forEach(function (t, j) { T1(b, S, e.x + cw[0] + cw[1] * (j + 1), e.y + rh * .62, t, z * .82, I.sub, { w: 1, a: "end", max: cw[1] - z * .4 }); }); b.l(e.x, e.y + rh, e.x + e.w, e.y + rh, I.ink, 2);
    L.forEach(function (m, i) { var M = CXM[m], y = e.y + (i + 1) * rh, va = a[m], vb = c[m], ch = "", good = null; if (va != null && vb != null) { var d = vb - va; good = d === 0 ? null : M[3] ? d < 0 : d > 0; ch = M[2] === 1 ? (d >= 0 ? "+" : "−") + Math.round(Math.abs(d) * 1000) / 10 + " pts" : va ? (d >= 0 ? "+" : "−") + Math.round(Math.abs(d / va) * 1000) / 10 + "%" : ""; }
      if (i % 2) b.r(e.x, y, e.w, rh, I.soft === I.bg ? I.line : I.soft, { fo: .5 }); T1(b, S, e.x + z * .3, y + rh * .64, M[0], z * .9, I.ink, { w: 1, max: cw[0] - z }); T1(b, S, e.x + cw[0] + cw[1], y + rh * .64, M[1](va) || dash, z * .9, I.sub, { a: "end" }); T1(b, S, e.x + cw[0] + cw[1] * 2, y + rh * .64, M[1](vb) || dash, z * .9, I.ink, { w: 2, a: "end" }); T1(b, S, e.x + e.w, y + rh * .64, ch || dash, z * .9, good == null ? I.sub : good ? I.ok : I.bad, { w: 2, a: "end" }); });
  }];

  // ================================================================ helpers for the designs
  var A4 = function (d) { return Object.assign({ w: 1240, h: 1754, set4: 1, g: ["cmp"] }, d); }, WD = function (d) { return Object.assign({ w: 1920, h: 1080, set4: 1, g: ["cmp"] }, d); }, SQ = function (d) { return Object.assign({ w: 1080, h: 1080, set4: 1, g: ["cmp"] }, d); }, PH = function (d) { return Object.assign({ w: 1080, h: 1350, set4: 1, g: ["cmp"] }, d); }, LS = function (d) { return Object.assign({ w: 1754, h: 1240, set4: 1, g: ["cmp"] }, d); };
  var add = function (d) { d.g = ["cmp"].concat((d.g || []).filter(function (x) { return x !== "cmp"; })); A.add(d); };
  function slot(p, x, y, w, h, what, c) { p.r(x, y, w, h, c ? c + "/10" : "$soft", { rx: 16 }).t("**" + what + "**\nFills itself when you compare an old and a new read in Product permissions → 📚 Saved log reads → 🔀 Compare reads.", x + 28, y + 26, w - 56, Math.min(26, h / 5), c || "$sub", { h: h - 52, v: "m", lh: 1.35, cb: c || "$ink" }); }
  // the status line every design carries: partners live, old APIs off, what was compared
  function status(p, x, y, w, z, c, cb) { p.t("**Status:** {live} partners live on the new APIs · old APIs off from {offd} · compared {cxA} ({cxPerA}) with {cxB} ({cxPerB}).", x, y, w, z, c || "$sub", { h: z * 3.2, lh: 1.35, cb: cb || "$ink" }); }
  // before → after figure pair
  function pair(p, x, y, w, lab, a, b, o) { o = o || {}; p.grp(function () { p.t(lab, x, y, w, o.lz || 24, o.lc || "$sub", { wt: 1, h: 34 }).t(a, x, y + 44, w * .42, o.za || 40, o.ca || "$sub", { wt: 1, mx: 1 }).t("→", x + w * .43, y + 48, w * .1, o.za || 40, o.lc || "$sub").t(b, x + w * .53, y + 30, w * .47, o.zb || 62, o.cb || "$pt", { wt: 2, mx: 1 }); }); }
  function foot(p, o) { H.foot(p, o); }

  // ================================================================ the designs
  // 1 ---------------------------------------------------------------- cover
  add(A4({ id: "cx-cov", n: "Old vs new: the result", tag: "Black cover, three before → after figures", g: ["mgt", "news"], o: { th: "black", f: "sora", fs: ["anton"], bg: { c1: "$deep", pat: "net" } }, make: function (p, D) {
    p.logo(90, 80, 70, { chip: true }).t("Business Innovation · vivo India", 700, 96, 450, 24, "$ond/70", { a: "r" }).tag("OLD vs NEW APIs", 90, 220, 24, "$acc", "#0B0E1C");
    p.h("What the new APIs changed", 90, 300, 1060, 92, "$ond", { h: 220, lh: 1.02 }).t("Measured on the API logs: {cxA}, {cxPerA}, against {cxB}, {cxPerB}.", 90, 540, 1000, 28, "$ond/75", { h: 90 });
    if (has(D, "vr")) { pair(p, 90, 680, 1060, "Success rate", "{cxVrA}", "{cxVrB}", { lc: "$ond/70", ca: "$ond/60", cb: "$acc", zb: 96 }); pair(p, 90, 900, 1060, "Errors without a clear reason, per 1,000 requests", "{cxGenA}", "{cxGenB}", { lc: "$ond/70", ca: "$ond/60", cb: "$acc", zb: 96 }); pair(p, 90, 1120, 1060, has(D, "p50") ? "Median answer time" : "No response logged", has(D, "p50") ? "{cxP50A}" : "{cxNrA}", has(D, "p50") ? "{cxP50B}" : "{cxNrB}", { lc: "$ond/70", ca: "$ond/60", cb: "$acc", zb: 96 }); }
    else slot(p, 90, 680, 1060, 600, "Success rate, unclear errors and answer time, before and after", "#FFFFFF");
    status(p, 90, 1420, 1060, 26, "$ond/75", "$ond"); foot(p, { c: "$ond/60", lc: "$ond/20" });
  } }));
  // 2 ---------------------------------------------------------------- scoreboard
  add(WD({ id: "cx-sb", n: "Scoreboard old → new", tag: "Six tiles, each before → after", g: ["mgt"], o: { th: "vivo", f: "archivo" }, make: function (p, D) {
    p.logo(90, 60, 56).t("{cxA} → {cxB}", 1230, 72, 600, 24, "$sub", { a: "r" }).h("Old APIs against new APIs, in six numbers", 90, 150, 1500, 60, "$ink", { mx: 1 });
    var K = [["Success rate", "vr", "{cxVrA}", "{cxVrB}"], ["Failure rate", "fr", "{cxFrA}", "{cxFrB}"], ["Unclear errors /1,000", "genR", "{cxGenA}", "{cxGenB}"], ["Failures with a reason", "named", "{cxNamA}", "{cxNamB}"], ["Median answer time", "p50", "{cxP50A}", "{cxP50B}"], ["Peak per minute", "pkM", "{cxPkA}", "{cxPkB}"], ["Answered within 2 s", "t2", "{cxT2A}", "{cxT2B}"], ["No response logged", "nrr", "{cxNrA}", "{cxNrB}"], ["Requests per blocked IMEI", "rpb", "{cxRpbA}", "{cxRpbB}"]].filter(function (x) { return has(D, x[1]); }).slice(0, 6);
    if (!K.length) slot(p, 90, 280, 1740, 600, "Six figures before and after");
    K.forEach(function (x, i) { var cx = 90 + (i % 3) * 590, cy = 280 + Math.floor(i / 3) * 310; p.grp(function () { p.r(cx, cy, 560, 280, "$soft", { rx: 22 }); pair(p, cx + 30, cy + 30, 500, x[0], x[2], x[3], { zb: 70 }); }); });
    status(p, 90, 930, 1740, 22); foot(p, { m: 90 });
  } }));
  // 3 ---------------------------------------------------------------- success rate
  add(SQ({ id: "cx-sr", n: "Success rate before and after", tag: "Square, two bars and the gain in points", g: ["news"], o: { th: "teal", f: "manrope" }, make: function (p, D) {
    p.logo(70, 64, 56).h("More checks succeed on the new APIs", 70, 160, 940, 56, "$ink", { h: 130 });
    if (has(D, "vr")) { p.h("{cxVrD}", 70, 310, 940, 150, "$pt", { mx: 1 }).t("success rate: {cxVrA} on the old APIs, **{cxVrB}** on the new APIs", 70, 480, 940, 30, "$ink", { h: 90 }).c("cxpair", 70, 600, 940, 230, { m: "vr,fr", z: 24 }); } else slot(p, 70, 300, 940, 520, "Success rate before and after");
    status(p, 70, 880, 940, 21); foot(p, { m: 70 });
  } }));
  // 4 ---------------------------------------------------------------- unclear service errors
  add(A4({ id: "cx-ue", n: "Fewer unclear service errors", tag: "Errors without a reason, per 1,000 requests", g: ["biz", "mgt"], o: { th: "slate", f: "franklin" }, make: function (p, D) {
    p.logo(90, 70, 60).h("Fewer errors that nobody can explain", 90, 190, 1060, 62, "$ink", { h: 140 });
    p.t("“System error”, time-outs and “busy” left the counter without a reason. On the new APIs a failure names its reason and carries a traceId.", 90, 360, 1060, 27, "$sub", { h: 90 });
    if (has(D, "genR")) { pair(p, 90, 490, 1060, "Errors without a clear reason, per 1,000 requests", "{cxGenA}", "{cxGenB}", { zb: 110 }); p.t("Cut by **{cxGenCut}** · failures that name their reason: {cxNamA} → **{cxNamB}**", 90, 700, 1060, 28, "$ink", { h: 80 }); }
    else slot(p, 90, 490, 1060, 280, "Unclear errors per 1,000 requests, before and after");
    p.t("Why checks fail, old and new", 90, 820, 1060, 30, "$pt", { wt: 1 }); p.c("cxtop", 90, 870, 1060, 600, { z: 22, n: 6 });
    status(p, 90, 1510, 1060, 22); foot(p);
  } }));
  // 5 ---------------------------------------------------------------- request status
  add(WD({ id: "cx-st", n: "Request status side by side", tag: "Two status bars: success, failed with and without reason, no response", g: ["mgt", "biz"], o: { th: "indigo", f: "outfit" }, make: function (p, D) {
    p.logo(90, 60, 56).h("Where every request ended, old and new", 90, 150, 1500, 58, "$ink", { mx: 1 }).t("Of all requests in each read: successful, failed with a named reason, failed with no clear reason, or no response logged.", 90, 240, 1600, 25, "$sub", { h: 60 });
    p.c("cxstat", 90, 340, 1740, 460, { z: 26 }); status(p, 90, 880, 1740, 22); foot(p, { m: 90 });
  } }));
  // 6 ---------------------------------------------------------------- answer time
  add(PH({ id: "cx-at", n: "Answer time before and after", tag: "4:5, the time bands of both reads", g: ["load"], o: { th: "vivo", f: "sora", bg: { c1: "#0E1120" } }, make: function (p, D) {
    p.logo(70, 60, 64, { chip: true }).t("How fast the answer comes", 70, 180, 940, 30, "$acc", { wt: 1 });
    if (has(D, "t2")) { p.h("{cxT2B}", 64, 226, 960, 150, "#FFFFFF", { mx: 1 }).t("of answers within 2 seconds on the new APIs (old: {cxT2A})", 70, 400, 940, 30, "#FFFFFF/75", { h: 80 }).c("cxband", 70, 520, 940, 330, { z: 24 }); }
    else if (has(D, "p50")) p.h("{cxP50A} → {cxP50B}", 64, 240, 960, 120, "#FFFFFF", { mx: 1 }).t("median answer time, old → new", 70, 400, 940, 30, "#FFFFFF/75");
    else slot(p, 70, 240, 940, 600, "Answer time bands of both reads", "#FFFFFF");
    status(p, 70, 1010, 940, 22, "#FFFFFF/70", "#FFFFFF"); foot(p, { c: "#FFFFFF/55", lc: "#FFFFFF/15", m: 70 });
  } }));
  // 7 ---------------------------------------------------------------- load through the day
  add(WD({ id: "cx-ld", n: "Load through the day", tag: "Requests by hour of both reads, with the peak per minute", g: ["load", "mgt"], o: { th: "vivo", f: "archivo" }, make: function (p, D) {
    p.logo(90, 60, 56).h("The new APIs carry the busy hours", 90, 150, 1100, 58, "$ink", { h: 140 });
    p.c("cxhour", 90, 330, 1140, 560, { z: 22 });
    [["{cxPkB}", "most requests in one minute on the new APIs (old: {cxPkA})", has(D, "pkM") || (D.cx && D.cx.B.pkM != null)], ["{cxDayB}", "requests per day on the new APIs (old: {cxDayA})", has(D, "perDay")], ["{cxFrB}", "failure rate on the new APIs (old: {cxFrA})", has(D, "fr")]].filter(function (a) { return a[2]; }).forEach(function (a, i) { var y = 340 + i * 190; p.grp(function () { p.t(a[0], 1330, y, 500, 64, "$pt", { wt: 2, mx: 1 }).t(a[1], 1330, y + 84, 480, 23, "$sub", { h: 70 }); }); });
    status(p, 90, 930, 1740, 22); foot(p, { m: 90 });
  } }));
  // 8 ---------------------------------------------------------------- peak handling
  add(SQ({ id: "cx-pk", n: "Peak load handled", tag: "Square, requests per minute and failures in the busy hours", g: ["load", "news"], o: { th: "navy", f: "outfit", bg: { c1: "$deep" } }, make: function (p, D) {
    p.logo(70, 64, 58, { chip: true }).h("Busy hours, without more failures", 70, 170, 940, 60, "$ond", { h: 140 });
    if (D.cx && D.cx.B.pkM != null) { p.h("{cxPkB}", 70, 330, 940, 140, "$acc", { mx: 1 }).t("requests in one minute handled by the new APIs" + (has(D, "pkM") ? " (old: {cxPkA})" : ""), 70, 490, 940, 28, "$ond/80", { h: 80 }).c("cxpair", 70, 600, 940, 220, { m: "busyFr,fr", z: 24 }); }
    else slot(p, 70, 330, 940, 480, "Peak per minute and failures in the busy hours", "#FFFFFF");
    status(p, 70, 880, 940, 20, "$ond/70", "$ond"); foot(p, { c: "$ond/60", lc: "$ond/20", m: 70 });
  } }));
  // 9 ---------------------------------------------------------------- failures avoided
  add(A4({ id: "cx-av", n: "Failures avoided", tag: "The old volume at the new failure rate", g: ["mgt", "biz"], o: { th: "forest", f: "manrope" }, make: function (p, D) {
    p.logo(90, 70, 62).h("Failed checks the new APIs avoid", 90, 200, 1060, 66, "$ink", { h: 150 });
    if (D.k.cxAvoid !== dash) { p.h("{cxAvoid}", 90, 400, 1060, 170, "$pt", { mx: 1 }).t("fewer failed requests, if the {cxReqA} requests of the old read had failed at the new rate", 90, 600, 1060, 30, "$ink", { h: 100 }); }
    else slot(p, 90, 400, 1060, 300, "Failed requests avoided at the new failure rate");
    p.c("cxpair", 90, 780, 1060, 330, { m: "fr,genR,nrr", z: 24 });
    p.t("How it is worked out", 90, 1170, 1060, 28, "$pt", { wt: 1 }).t(["Failure rate of the old read: **{cxFrA}** of answered requests.", "Failure rate of the new read: **{cxFrB}**.", "Requests of the old read × the difference = failures avoided. Both rates come from the logs; nothing is estimated beyond that."].join("\n"), 90, 1220, 1060, 23, "$ink", { bl: "check", bc: "$pt", h: 200, ps: .35 });
    status(p, 90, 1470, 1060, 22); foot(p);
  } }));
  // 10 ---------------------------------------------------------------- topics
  add(A4({ id: "cx-tp", n: "Failure topics, old and new", tag: "Topic bars with what the new APIs changed", g: ["biz"], o: { th: "plum", f: "outfit" }, make: function (p, D) {
    p.logo(90, 70, 60).h("The same problems, handled better", 90, 190, 1060, 62, "$ink", { h: 140 }).t("Old reply texts and new error codes, grouped into the same topics. Share of each read's failures.", 90, 360, 1060, 26, "$sub", { h: 80 });
    p.c("cxtop", 90, 470, 1060, 700, { z: 23, n: 7 });
    var T = D.cx ? (D.cx.top || []).filter(function (t) { return t.fixed; }).slice(0, 3) : []; if (T.length) p.t(T.map(function (t) { return "**" + t.k + ":** " + t.fixed; }).join("\n"), 90, 1210, 1060, 22, "$ink", { bl: "check", bc: "$pt", h: 240, ps: .35 });
    status(p, 90, 1480, 1060, 22); foot(p);
  } }));
  // 11 ---------------------------------------------------------------- partners
  add(LS({ id: "cx-pt", n: "Same partners, old and new", tag: "Landscape, success rate of each partner in both reads", g: ["par", "mgt"], o: { th: "sky", f: "franklin" }, make: function (p, D) {
    p.logo(90, 70, 60).h("Partner by partner: old APIs → new APIs", 90, 170, 1500, 60, "$ink", { mx: 1 }).t("Success rate of the partners found in both reads. Only these are a like-for-like comparison.", 90, 260, 1500, 25, "$sub", { h: 60 });
    p.c("cxpart", 90, 340, 1574, 700, { z: 24, n: 9 }); status(p, 90, 1080, 1574, 21); foot(p, { m: 90 });
  } }));
  // 12 ---------------------------------------------------------------- blocking
  add(SQ({ id: "cx-bk", n: "Fewer calls per blocked IMEI", tag: "Square, requests per blocked IMEI before and after", g: ["biz", "par"], o: { th: "ember", f: "manrope" }, make: function (p, D) {
    p.logo(70, 64, 56).h("Fewer calls to block one IMEI", 70, 170, 940, 58, "$ink", { mx: 1 });
    if (has(D, "rpb")) { pair(p, 70, 300, 940, "Requests per blocked IMEI", "{cxRpbA}", "{cxRpbB}", { zb: 110 }); p.c("cxpair", 70, 520, 940, 260, { m: "rpb,br", z: 24 }); } else slot(p, 70, 300, 940, 480, "Requests per blocked IMEI, before and after");
    status(p, 70, 860, 940, 20); foot(p, { m: 70 });
  } }));
  // 13 ---------------------------------------------------------------- no response
  add(PH({ id: "cx-nr", n: "Every request answered", tag: "4:5, no response logged before and after", g: ["biz", "load"], o: { th: "teal", f: "sora" }, make: function (p, D) {
    p.logo(70, 64, 60).h("Every request gets an answer", 70, 180, 940, 66, "$ink", { h: 160 });
    if (has(D, "nrr")) { pair(p, 70, 400, 940, "Requests with no response logged", "{cxNrA}", "{cxNrB}", { zb: 120 }); p.c("cxstat", 70, 640, 940, 360, { z: 22 }); } else slot(p, 70, 400, 940, 600, "Requests with no response, before and after");
    status(p, 70, 1060, 940, 21); foot(p, { m: 70 });
  } }));
  // 14 ---------------------------------------------------------------- the matrix
  add(A4({ id: "cx-mx", n: "All measures, old against new", tag: "A table: before, after and the change", g: ["mgt"], o: { th: "slate", f: "manrope" }, make: function (p, D) {
    p.logo(90, 70, 60).t("API logs compared · {cxN} reads", 640, 82, 510, 24, "$sub", { a: "r" }).h("Old APIs against new APIs, measure by measure", 90, 200, 1060, 58, "$ink", { h: 140 });
    p.t("{cxA}: {cxPerA} · {cxReqA} requests\n{cxB}: {cxPerB} · {cxReqB} requests", 90, 360, 1060, 24, "$sub", { h: 80, lh: 1.5 });
    p.c("cxtable", 90, 470, 1060, 820, { z: 23 }); p.t("Note: {cxW}", 90, 1330, 1060, 21, "$sub", { h: 110, lh: 1.4 });
    status(p, 90, 1480, 1060, 22); foot(p);
  } }));
  // 15 ---------------------------------------------------------------- what changed
  add(WD({ id: "cx-wc", n: "What changed, in five lines", tag: "The comparison's findings as a list", g: ["mgt", "news"], o: { th: "black", f: "space", bg: { c1: "#0B0E1C" } }, make: function (p, D) {
    p.logo(90, 64, 58, { chip: true }).tag("OLD vs NEW · FINDINGS", 1300, 76, 20, "$acc", "#0B0E1C", { a: "r", w: 460 }).h("What the API logs show", 90, 170, 1500, 72, "#FFFFFF", { mx: 1 });
    if (D.cx) p.t(["{cxS1}", "{cxS2}", "{cxS3}", "{cxS4}", "{cxS5}"].filter(function (t, i) { return D.k["cxS" + (i + 1)] !== dash; }).join("\n"), 90, 300, 1740, 28, "#FFFFFF/88", { bl: "check", bc: "$acc", h: 560, ps: .5, lh: 1.4 }); else slot(p, 90, 300, 1740, 560, "Five findings of the comparison", "#FFFFFF");
    status(p, 90, 920, 1740, 21, "#FFFFFF/60", "#FFFFFF"); foot(p, { c: "#FFFFFF/50", lc: "#FFFFFF/15", m: 90 });
  } }));
  // 16 ---------------------------------------------------------------- migration status report
  add(A4({ id: "cx-ms", n: "Migration status report", tag: "Status, the compared reads and the results", g: ["mgt"], o: { th: "indigo", f: "franklin" }, make: function (p, D) {
    p.logo(90, 70, 62).tag("STATUS REPORT", 760, 84, 20, "$pri", "#FFFFFF", { a: "r", w: 390 }).h("Move to the new EMI APIs: where we stand", 90, 200, 1060, 62, "$ink", { h: 150 });
    p.r(90, 380, 1060, 200, "$soft", { rx: 20 }).t("**{live}** partners live on the new APIs\nOld APIs off from **{offd}**\nReads compared: **{cxN}** · {cxA} {cxPerA} · {cxB} {cxPerB}", 124, 410, 990, 25, "$ink", { h: 150, lh: 1.55 });
    p.t("Results", 90, 630, 1060, 30, "$pt", { wt: 1 }); p.c("cxpair", 90, 680, 1060, 520, { m: "vr,genR,named,t2,nrr", z: 22 });
    p.t("Next steps", 90, 1240, 1060, 30, "$pt", { wt: 1 }).t(["Move the partners still on the old APIs before the switch-off date.", "Follow the remaining failures by error code with each partner.", "Compare again after each partner goes live."].join("\n"), 90, 1290, 1060, 23, "$ink", { bl: "check", bc: "$pt", h: 170, ps: .35 });
    p.t("{cxW}", 90, 1480, 1060, 19, "$sub", { h: 80, lh: 1.35 }); foot(p);
  } }));
  // 17 ---------------------------------------------------------------- social square
  add(SQ({ id: "cx-so", n: "Failures cut (post)", tag: "Square for chat groups: the failure rate cut", g: ["news"], o: { th: "fest", f: "outfit", bg: { c1: "#FFF8EE" } }, make: function (p, D) {
    p.logo(70, 64, 56).tag("NEW EMI APIs", 710, 76, 20, "$acc", "#FFFFFF", { a: "r", w: 300 });
    if (D.k.cxFrCut !== dash) { p.h("{cxFrCut}", 70, 200, 940, 210, "$pt", { mx: 1 }).t("fewer failed requests on the new APIs than on the old APIs", 70, 440, 940, 36, "$ink", { h: 100 }).t("Failure rate {cxFrA} → **{cxFrB}** · success rate {cxVrA} → **{cxVrB}**", 70, 580, 940, 28, "$sub", { h: 90, cb: "$ink" }); }
    else if (has(D, "vr")) p.h("{cxVrB}", 70, 200, 940, 200, "$pt", { mx: 1 }).t("success rate on the new APIs (old: {cxVrA})", 70, 440, 940, 36, "$ink", { h: 100 });
    else slot(p, 70, 200, 940, 460, "Failure rate cut by the new APIs");
    status(p, 70, 820, 940, 20); foot(p, { m: 70 });
  } }));
  // 18 ---------------------------------------------------------------- management one-pager
  add(LS({ id: "cx-mg", n: "Management one-pager", tag: "Landscape: key figures, request status and findings", g: ["mgt"], o: { th: "vivo", f: "manrope" }, make: function (p, D) {
    p.logo(90, 64, 58).t("Business Innovation · vivo India", 1064, 76, 600, 22, "$sub", { a: "r" }).h("New EMI APIs against the old APIs", 90, 160, 1574, 58, "$ink", { mx: 1 });
    var K = [["vr", "Success rate", "{cxVrA}", "{cxVrB}"], ["genR", "Unclear errors /1,000", "{cxGenA}", "{cxGenB}"], ["t2", "Within 2 seconds", "{cxT2A}", "{cxT2B}"], ["nrr", "No response", "{cxNrA}", "{cxNrB}"], ["rpb", "Requests per blocked IMEI", "{cxRpbA}", "{cxRpbB}"]].filter(function (x) { return has(D, x[0]); }).slice(0, 4);
    K.forEach(function (x, i) { var cx = 90 + i * 400; p.grp(function () { p.r(cx, 260, 380, 200, "$soft", { rx: 18 }); pair(p, cx + 24, 282, 340, x[1], x[2], x[3], { zb: 52, za: 30, lz: 21 }); }); }); if (!K.length) slot(p, 90, 260, 1574, 200, "Key figures before and after");
    p.c("cxstat", 90, 510, 760, 420, { z: 21 }); if (D.cx) p.t(["{cxS1}", "{cxS2}", "{cxS3}", "{cxS4}"].join("\n"), 900, 510, 764, 21, "$ink", { bl: "check", bc: "$pt", h: 440, ps: .4, lh: 1.35 }); else slot(p, 900, 510, 764, 420, "Findings of the comparison");
    status(p, 90, 1000, 1574, 21); foot(p, { m: 90 });
  } }));
})();
