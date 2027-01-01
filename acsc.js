/* 🪄 AI Creative Studio — more charts whose figures are typed in the editor (or filled from an uploaded file).
   Every chart here works in every one-pager set (API logs, projects, tools, AI Creative Studio): A.CH[kind] = [name, draw, "own", example rows, columns].
   Loaded after apicir.js and apicirx.js. Own drawings, no brand marks. */
(function () {
  "use strict";
  var A = window.APICIR; if (!A || !A.CH || !A.ownRows || A.acsc) return; A.acsc = 1;
  var T1 = A.T1, tw = A.tw, mix = A.mix, lum = A.lum, W = "#FFFFFF", rows = A.ownRows;
  var num = function (v) { var m = /-?\d[\d,]*(?:\.\d+)?/.exec(String(v == null ? "" : v)); return m ? +m[0].replace(/,/g, "") : NaN; };
  var fin = function (v) { return isFinite(v) ? v : 0; };
  var pal = function (main, I, n) { var L = [main, mix(main, I.bg, .34), A.mix(main, "#F59A1B", .72), mix(main, I.ink, .45), mix(main, I.bg, .6), mix(A.mix(main, "#0EA5E9", .6), I.bg, .15), mix(main, "#DB2777", .55), I.grey]; return L.slice(0, Math.max(1, n || L.length)); };
  var ex = function (D, def) { var L = ((D && D.F && (D.F.data || [])) || []).filter(function (r) { return r && r[0] && isFinite(num(r[1])); }); return L.length ? L.map(function (r) { return [r[0], String(r[1])]; }) : def || [["North", "42"], ["South", "35"], ["East", "28"], ["West", "21"]]; };
  var exN = function (cols, def) { return function () { return def; }; };
  var none = function (b, e, S, I, t) { A.noData(b, e, S, I, t || "Type the figures of this chart"); };
  var seriesNames = function (e, n, def) { var o = e.lab || {}; var L = []; for (var i = 0; i < n; i++) L.push(o["s" + i] || def[i]); return L; };
  function legend(b, S, I, names, C, x, y, w, z) { var cx = x, i; for (i = 0; i < names.length; i++) { var t = names[i], lw = tw(S, t, z * .9) + z * 2.2; if (cx + lw > x + w && i) { break; } b.r(cx, y - z * .72, z * .8, z * .8, C[i], { rx: 3 }); T1(b, S, cx + z * 1.15, y, t, z * .9, I.sub); cx += lw + z * .6; } }

  // ---------------------------------------------------------------- columns in parts: first column = name, the others = parts
  A.CH.ustk = ["Columns in parts", function (b, e, D, P, S, I, main) {
    var L = rows(e, D).filter(function (r) { return r[0]; }), z = e.z || 22, n = L.length; if (!n) return none(b, e, S, I); var m = Math.max.apply(null, L.map(function (r) { return r.length; })) - 1, C = pal(main, I, m), V = L.map(function (r) { return r.slice(1).map(function (v) { return Math.max(0, fin(num(v))); }); }), T = V.map(function (a) { return a.reduce(function (s, v) { return s + v; }, 0); }), mx = Math.max.apply(null, T.concat([1e-9])), pt = z * 2.6, pb = z * 1.9, ih = e.h - pt - pb, st = e.w / n, names = seriesNames(e, m, ["Part 1", "Part 2", "Part 3", "Part 4"]);
    legend(b, S, I, names.slice(0, m), C, e.x, e.y + z * .9, e.w, z);
    L.forEach(function (r, i) { var x = e.x + i * st + st * .18, w = st * .64, y = e.y + pt + ih; V[i].forEach(function (v, j) { var h = v / mx * ih; if (h > .5) b.r(x, y - h, w, h, C[j % C.length], { rx: j === V[i].length - 1 ? Math.min(6, w * .12) : 0 }); y -= h; }); T1(b, S, x + w / 2, y - z * .4, fmt(T[i], r), z * .95, I.ink, { w: 1, a: "middle", max: st - 4 }); T1(b, S, x + w / 2, e.y + e.h - z * .4, r[0], z * .86, I.sub, { a: "middle", max: st - 4 }); });
    b.l(e.x, e.y + pt + ih, e.x + e.w, e.y + pt + ih, I.grey, 2);
  }, "own", function () { return [["Q1", "30", "20", "10"], ["Q2", "34", "24", "12"], ["Q3", "40", "26", "15"], ["Q4", "46", "30", "18"]]; }, ["Name", "Part 1", "Part 2", "Part 3"]];
  function fmt(v, r) { var s = String(r[1] || ""), pc = /%/.test(s), dec = /\.\d/.test(s); return (Math.round(v * (dec ? 10 : 1)) / (dec ? 10 : 1)).toLocaleString("en-IN") + (pc ? "%" : ""); }

  // ---------------------------------------------------------------- columns side by side (two or three series)
  A.CH.ugrp = ["Columns side by side", function (b, e, D, P, S, I, main) {
    var L = rows(e, D).filter(function (r) { return r[0]; }), z = e.z || 22, n = L.length; if (!n) return none(b, e, S, I); var m = Math.max(1, Math.max.apply(null, L.map(function (r) { return r.filter(function (v, j) { return j && String(v).trim(); }).length; }))), C = [main, mix(main, I.bg, .5), A.mix(main, "#F59A1B", .7)], V = L.map(function (r) { return r.slice(1, m + 1).map(function (v) { return Math.max(0, fin(num(v))); }); }), mx = Math.max.apply(null, [].concat.apply([], V).concat([1e-9])), pt = z * 2.6, pb = z * 1.9, ih = e.h - pt - pb, st = e.w / n, bw = st * .74 / m, names = seriesNames(e, m, ["Before", "Now", "Target"]);
    legend(b, S, I, names, C, e.x, e.y + z * .9, e.w, z);
    L.forEach(function (r, i) { V[i].forEach(function (v, j) { var h = v / mx * ih, x = e.x + i * st + st * .13 + j * bw; if (h > .5) b.r(x + bw * .06, e.y + pt + ih - h, bw * .88, h, C[j], { rx: Math.min(5, bw * .16) }); if (bw > z * 1.3) T1(b, S, x + bw / 2, e.y + pt + ih - h - z * .35, r[j + 1], z * .78, I.ink, { w: 1, a: "middle", max: bw }); }); T1(b, S, e.x + i * st + st / 2, e.y + e.h - z * .4, r[0], z * .86, I.sub, { a: "middle", max: st - 4 }); });
    b.l(e.x, e.y + pt + ih, e.x + e.w, e.y + pt + ih, I.grey, 2);
  }, "own", function () { return [["North", "38", "52"], ["South", "30", "41"], ["East", "22", "35"], ["West", "26", "30"]]; }, ["Name", "Series 1", "Series 2", "Series 3"]];

  // ---------------------------------------------------------------- columns and a curve: first figure = columns, second = curve
  A.CH.ucombo = ["Columns and curve", function (b, e, D, P, S, I, main) {
    var L = rows(e, D).filter(function (r) { return r[0]; }), z = e.z || 22, n = L.length; if (!n) return none(b, e, S, I); var V1 = L.map(function (r) { return Math.max(0, fin(num(r[1]))); }), V2 = L.map(function (r) { return num(r[2]); }), m1 = Math.max.apply(null, V1.concat([1e-9])), ok2 = V2.filter(isFinite), m2 = Math.max.apply(null, ok2.concat([1e-9])), n2 = Math.min.apply(null, ok2.concat([0])), pt = z * 2.6, pb = z * 1.9, ih = e.h - pt - pb, st = e.w / n, c2 = A.mix(main, "#F59A1B", .75), names = seriesNames(e, 2, ["Columns", "Curve"]), d = "";
    legend(b, S, I, names, [mix(main, I.bg, .35), c2], e.x, e.y + z * .9, e.w, z);
    L.forEach(function (r, i) { var h = V1[i] / m1 * ih, x = e.x + i * st + st * .2; if (h > .5) b.r(x, e.y + pt + ih - h, st * .6, h, mix(main, I.bg, .35), { rx: Math.min(6, st * .1) }); T1(b, S, e.x + i * st + st / 2, e.y + e.h - z * .4, r[0], z * .86, I.sub, { a: "middle", max: st - 4 }); });
    var Y = function (v) { return e.y + pt + ih - (v - n2) / (m2 - n2 || 1) * ih * .9; }; L.forEach(function (r, i) { if (!isFinite(V2[i])) return; var x = e.x + i * st + st / 2; d += (d ? "L" : "M") + x.toFixed(1) + " " + Y(V2[i]).toFixed(1); }); if (d) b.p(d, { s: c2, sw: Math.max(4, z * .22), cap: "round", join: "round" }); L.forEach(function (r, i) { if (!isFinite(V2[i])) return; var x = e.x + i * st + st / 2; b.c(x, Y(V2[i]), z * .32, c2, { s: I.bg, sw: z * .12 }); T1(b, S, x, Y(V2[i]) - z * .65, r[2], z * .82, I.ink, { w: 1, a: "middle", max: st }); });
    b.l(e.x, e.y + pt + ih, e.x + e.w, e.y + pt + ih, I.grey, 2);
  }, "own", function () { return [["Jan", "120", "8%"], ["Feb", "140", "11%"], ["Mar", "135", "9%"], ["Apr", "170", "14%"], ["May", "190", "16%"]]; }, ["Name", "Columns", "Curve"]];

  // ---------------------------------------------------------------- lollipop
  A.CH.ulol = ["Lollipops", function (b, e, D, P, S, I, main) {
    var L = rows(e, D).filter(function (r) { return r[0] || r[1]; }), z = e.z || 22, n = L.length; if (!n) return none(b, e, S, I); var rh = Math.min(e.h / n, z * 2.8), zz = Math.min(z, rh * .55), V = L.map(function (r) { return fin(num(r[1])); }), mx = Math.max.apply(null, V.concat([1e-9])), nw = Math.min(e.w * .4, Math.max.apply(null, L.map(function (r) { return tw(S, r[0], zz, 1); })) + zz), bw = e.w - nw - zz * 4;
    L.forEach(function (r, i) { var y = e.y + i * rh + rh / 2, x1 = e.x + nw + Math.max(0, V[i]) / mx * bw; T1(b, S, e.x, y + zz * .35, r[0], zz, I.ink, { w: 1, max: nw - zz * .6 }); b.l(e.x + nw, y, x1, y, I.line, Math.max(3, zz * .16)).c(x1, y, zz * .55, i === 0 ? main : mix(main, I.bg, .3)); T1(b, S, x1 + zz * .9, y + zz * .35, r[1], zz, I.ink, { w: 2 }); });
  }, "own", ex, ["Name", "Figure"]];

  // ---------------------------------------------------------------- pie
  A.CH.upie = ["Pie", function (b, e, D, P, S, I, main) {
    var L = rows(e, D).filter(function (r) { return num(r[1]) > 0; }).slice(0, 8), z = e.z || 22; if (!L.length) return none(b, e, S, I); var tot = L.reduce(function (a, r) { return a + num(r[1]); }, 0), R0 = Math.min(e.h / 2, e.w * .26), cx = e.x + R0, cy = e.y + e.h / 2, a0 = -Math.PI / 2, C = pal(main, I);
    L.forEach(function (r, i) { var a1 = a0 + num(r[1]) / tot * Math.PI * 2, big = a1 - a0 > Math.PI ? 1 : 0, p0 = [cx + Math.cos(a0) * R0, cy + Math.sin(a0) * R0], p1 = [cx + Math.cos(a1) * R0, cy + Math.sin(a1) * R0]; if (L.length === 1) b.c(cx, cy, R0, C[0]); else b.p("M" + cx + " " + cy + "L" + p0[0].toFixed(1) + " " + p0[1].toFixed(1) + "A" + R0 + " " + R0 + " 0 " + big + " 1 " + p1[0].toFixed(1) + " " + p1[1].toFixed(1) + "Z", { f: C[i % C.length], s: I.bg, sw: 3 }); var am = (a0 + a1) / 2, sh = num(r[1]) / tot; if (sh > .07) T1(b, S, cx + Math.cos(am) * R0 * .64, cy + Math.sin(am) * R0 * .64 + z * .35, Math.round(sh * 100) + "%", z * .9, lum(C[i % C.length]) > .45 ? "#12162E" : W, { w: 2, a: "middle" }); a0 = a1; });
    var x = e.x + R0 * 2 + z * 1.4, rh = Math.min(e.h / L.length, z * 2.2), y0 = cy - rh * L.length / 2; L.forEach(function (r, i) { var y = y0 + i * rh + rh / 2; b.r(x, y - z * .42, z * .84, z * .84, C[i % C.length], { rx: 4 }); T1(b, S, x + z * 1.3, y + z * .35, r[0], z, I.ink, { w: 1, max: e.x + e.w - x - z * 2 - tw(S, r[1], z, 1) }); T1(b, S, e.x + e.w, y + z * .35, r[1], z, I.ink, { w: 1, a: "end" }); });
  }, "own", ex, ["Name", "Figure"]];

  // ---------------------------------------------------------------- funnel
  A.CH.ufun = ["Funnel", function (b, e, D, P, S, I, main) {
    var L = rows(e, D).filter(function (r) { return r[0]; }).slice(0, 7), z = e.z || 22, n = L.length; if (!n) return none(b, e, S, I); var V = L.map(function (r) { return Math.max(0, fin(num(r[1]))); }), mx = Math.max.apply(null, V.concat([1e-9])), rh = e.h / n, gw = e.w * .62, cx = e.x + gw / 2, C = pal(main, I);
    L.forEach(function (r, i) { var w0 = Math.max(gw * .18, gw * V[i] / mx), w1 = i < n - 1 ? Math.max(gw * .18, gw * V[i + 1] / mx) : w0 * .8, y = e.y + i * rh, c = mix(main, I.bg, Math.min(.7, i * .13)); b.pg([[cx - w0 / 2, y + 2], [cx + w0 / 2, y + 2], [cx + w1 / 2, y + rh - 2], [cx - w1 / 2, y + rh - 2]], c); T1(b, S, cx, y + rh / 2 + z * .38, r[1], Math.min(z * 1.1, rh * .45), lum(c) > .45 ? "#12162E" : W, { w: 2, a: "middle", max: Math.max(w1, 40) * .9 }); T1(b, S, e.x + gw + z, y + rh / 2 + z * .2, r[0], Math.min(z, rh * .4), I.ink, { w: 1, max: e.w - gw - z }); if (i && V[i - 1]) T1(b, S, e.x + gw + z, y + rh / 2 + z * 1.25, Math.round(V[i] / V[i - 1] * 100) + "% of the step before", Math.min(z * .78, rh * .3), I.sub, { max: e.w - gw - z }); });
  }, "own", function () { return [["Visitors", "10,000"], ["Interested", "6,200"], ["Applied", "3,100"], ["Approved", "2,400"], ["Sold", "1,900"]]; }, ["Step", "Figure"]];

  // ---------------------------------------------------------------- pyramid
  A.CH.upyr = ["Pyramid", function (b, e, D, P, S, I, main) {
    var L = rows(e, D).filter(function (r) { return r[0]; }).slice(0, 6), z = e.z || 22, n = L.length; if (!n) return none(b, e, S, I); var pw = e.w * .56, rh = e.h / n, cx = e.x + pw / 2;
    L.forEach(function (r, i) { var y = e.y + i * rh, w0 = pw * (i / n), w1 = pw * ((i + 1) / n), c = mix(main, I.bg, Math.max(0, .55 - i * .11)); b.pg([[cx - w0 / 2, y + 3], [cx + w0 / 2, y + 3], [cx + w1 / 2, y + rh - 3], [cx - w1 / 2, y + rh - 3]], c); if (r[1]) T1(b, S, cx, y + rh * .68, r[1], Math.min(z, rh * .38), lum(c) > .45 ? "#12162E" : W, { w: 2, a: "middle", max: Math.max(20, w1 * .62) }); b.l(cx + (w0 + w1) / 4 + 6, y + rh / 2, e.x + pw + z * .6, y + rh / 2, I.line, 2, { dash: "5 5" }); T1(b, S, e.x + pw + z, y + rh / 2 + z * .35, r[0], Math.min(z, rh * .4), I.ink, { w: 1, max: e.w - pw - z }); });
  }, "own", function () { return [["Top partners", "3"], ["Growing", "6"], ["Stable", "9"], ["New", "14"]]; }, ["Level", "Figure"]];

  // ---------------------------------------------------------------- waterfall: each line = change, the last line may be the total
  A.CH.uwf = ["Waterfall", function (b, e, D, P, S, I, main) {
    var L = rows(e, D).filter(function (r) { return r[0]; }).slice(0, 10), z = e.z || 22, n = L.length; if (!n) return none(b, e, S, I); var cum = 0, pts = L.map(function (r, i) { var v = fin(num(r[1])), tot = /total|sum|end|net|closing/i.test(r[0]) && i === n - 1, a = tot ? 0 : cum, z1 = tot ? cum : cum + v; if (!tot) cum += v; return { a: a, z: z1, v: tot ? cum : v, tot: tot, i: i === 0 }; }), hi = Math.max.apply(null, pts.map(function (p) { return Math.max(p.a, p.z); }).concat([0])), lo = Math.min.apply(null, pts.map(function (p) { return Math.min(p.a, p.z); }).concat([0])), pt = z * 1.8, pb = z * 1.9, ih = e.h - pt - pb, st = e.w / n, Y = function (v) { return e.y + pt + (hi - v) / (hi - lo || 1) * ih; };
    pts.forEach(function (p, i) { var x = e.x + i * st + st * .16, w = st * .68, c = p.tot || p.i ? main : p.z >= p.a ? P.ok : P.bad, y0 = Y(Math.max(p.a, p.z)), h = Math.max(2, Math.abs(Y(p.a) - Y(p.z))); b.r(x, y0, w, h, c, { rx: 4 }); if (i < n - 1) b.l(x + w, Y(p.z), x + st, Y(p.z), I.grey, 1.5, { dash: "4 4" }); T1(b, S, x + w / 2, y0 - z * .35, L[i][1], z * .86, I.ink, { w: 1, a: "middle", max: st }); T1(b, S, x + w / 2, e.y + e.h - z * .4, L[i][0], z * .82, I.sub, { a: "middle", max: st - 3 }); });
  }, "own", function () { return [["Start", "100"], ["New stores", "+24"], ["Offers", "+12"], ["Closed", "-9"], ["Total", ""]]; }, ["Name", "Change"]];

  // ---------------------------------------------------------------- radar (figures 0 to 100)
  A.CH.urad = ["Radar", function (b, e, D, P, S, I, main) {
    var L = rows(e, D).filter(function (r) { return r[0]; }).slice(0, 9), z = e.z || 22, n = L.length; if (n < 3) return none(b, e, S, I, "A radar needs three lines or more"); var V = L.map(function (r) { return Math.max(0, fin(num(r[1]))); }), mx = Math.max(100, Math.max.apply(null, V)), R0 = Math.min(e.w * .34, e.h / 2 - z * 1.4), cx = e.x + e.w / 2, cy = e.y + e.h / 2, ang = function (i) { return -Math.PI / 2 + i * 2 * Math.PI / n; }, pt = function (i, r) { return [cx + Math.cos(ang(i)) * r, cy + Math.sin(ang(i)) * r]; };
    [.25, .5, .75, 1].forEach(function (g) { b.pg(L.map(function (r, i) { return pt(i, R0 * g); }), "none", { s: I.line, sw: 1.5 }); }); L.forEach(function (r, i) { var q = pt(i, R0); b.l(cx, cy, q[0], q[1], I.line, 1.5); var t = pt(i, R0 + z * 1.2), an = Math.abs(t[0] - cx) < 4 ? "middle" : t[0] > cx ? null : "end"; T1(b, S, t[0], t[1] + z * .35, r[0], z * .86, I.ink, { w: 1, a: an, max: e.w * .3 }); });
    b.pg(V.map(function (v, i) { return pt(i, R0 * v / mx); }), main, { fo: .28, s: main, sw: Math.max(3, z * .16), join: "round" }); V.forEach(function (v, i) { var q = pt(i, R0 * v / mx); b.c(q[0], q[1], z * .28, main); });
  }, "own", function () { return [["Speed", "82"], ["Quality", "74"], ["Reach", "66"], ["Cost", "58"], ["Support", "88"]]; }, ["Name", "Figure (0 to 100)"]];

  // ---------------------------------------------------------------- 100 squares
  A.CH.uwaf = ["100 squares", function (b, e, D, P, S, I, main) {
    var L = rows(e, D), r = L[0] || [], v = Math.max(0, Math.min(100, Math.round(fin(num(r[1]))))), z = e.z || 22, side = Math.min(e.h, e.w * .5), g = side / 10, s = g * .84, i;
    for (i = 0; i < 100; i++) { var cx = e.x + (i % 10) * g, cy = e.y + (e.h - side) / 2 + Math.floor(i / 10) * g; b.r(cx, cy, s, s, i < v ? main : I.soft, { rx: s * .22 }); }
    var tx = e.x + side + z * 1.4; T1(b, S, tx, e.y + e.h / 2, (r[1] || v + "%"), Math.min(z * 3.4, side * .32), I.ink, { w: 2, max: e.w - side - z * 1.6 }); if (r[0]) T1(b, S, tx, e.y + e.h / 2 + z * 1.6, r[0], z, I.sub, { max: e.w - side - z * 1.6 });
  }, "own", function () { return [["of orders came through the app", "64%"]]; }, ["Label", "Percent"]];

  // ---------------------------------------------------------------- speed dial with own figure
  A.CH.ugau = ["Speed dial", function (b, e, D, P, S, I, main) {
    var L = rows(e, D), r = L[0] || [], v = Math.max(0, Math.min(1, fin(num(r[1])) / 100)), z = e.z || 22, R0 = Math.min(e.w / 2, e.h * .8), w = R0 * .2, cx = e.x + e.w / 2, cy = e.y + Math.min(e.h, R0 + z * 2.2) - z * 2, rr = R0 - w / 2;
    b.p(b.arc(cx, cy, rr, Math.PI, 2 * Math.PI), { s: I.soft === I.bg ? I.line : I.soft, sw: w }); if (v > 0) b.p(b.arc(cx, cy, rr, Math.PI, Math.PI + Math.PI * Math.min(.9999, v)), { s: main, sw: w }); var na = Math.PI + Math.PI * v; b.l(cx, cy, cx + Math.cos(na) * rr * .78, cy + Math.sin(na) * rr * .78, I.ink, Math.max(3, w * .2), { cap: "round" }).c(cx, cy, w * .4, I.ink);
    T1(b, S, cx, cy - rr * .32, r[1] || Math.round(v * 100) + "%", R0 * .3, I.ink, { w: 2, a: "middle", max: rr * 1.2 }); if (r[0]) T1(b, S, cx, cy + z * 1.5, r[0], z, I.sub, { a: "middle", max: e.w });
  }, "own", function (D) { return [["of the target reached", "72%"]]; }, ["Label", "Percent"]];

  // ---------------------------------------------------------------- boxes by size
  A.CH.utree = ["Boxes by size", function (b, e, D, P, S, I, main) {
    var L = rows(e, D).filter(function (r) { return num(r[1]) > 0; }).slice(0, 12), z = e.z || 22; if (!L.length) return none(b, e, S, I); var tot = L.reduce(function (a, r) { return a + num(r[1]); }, 0), A0 = L.map(function (r) { return { r: r, a: num(r[1]) / tot * e.w * e.h }; }).sort(function (x, y) { return y.a - x.a; }), x = e.x, y = e.y, w = e.w, h = e.h, out = [], G = 5;
    while (A0.length) { var sd = Math.min(w, h), row = [], best = 1e9, s = 0; while (A0.length) { var t = row.concat([A0[0]]), ss = s + A0[0].a, th = ss / sd, worst = Math.max.apply(null, t.map(function (q) { var l = q.a / th; return Math.max(l / th, th / l); })); if (worst > best) break; best = worst; row = t; s = ss; A0.shift(); } var tk = s / sd, o = 0; row.forEach(function (q) { var l = q.a / tk; if (w >= h) out.push([q.r, x, y + o, tk, l]); else out.push([q.r, x + o, y, l, tk]); o += l; }); if (w >= h) { x += tk; w -= tk; } else { y += tk; h -= tk; } }
    out.forEach(function (q, i) { var c = mix(main, I.bg, Math.min(.75, i * .09)), w2 = q[3] - G, h2 = q[4] - G, tc = lum(c) > .45 ? "#12162E" : W, zz = Math.min(z, w2 / 5.5, h2 / 2.6); if (w2 < 3 || h2 < 3) return; b.r(q[1], q[2], w2, h2, c, { rx: 8 }); if (zz >= 8) { T1(b, S, q[1] + zz * .7, q[2] + zz * 1.4, q[0][0], zz, tc, { w: 1, max: w2 - zz * 1.2 }); if (h2 > zz * 2.9) T1(b, S, q[1] + zz * .7, q[2] + zz * 2.6, q[0][1], zz * .95, tc, { max: w2 - zz * 1.2 }); } });
  }, "own", ex, ["Name", "Figure"]];

  // ---------------------------------------------------------------- bubbles
  A.CH.ubub = ["Bubbles", function (b, e, D, P, S, I, main) {
    var L = rows(e, D).filter(function (r) { return num(r[1]) > 0; }).slice(0, 7), z = e.z || 22, n = L.length; if (!n) return none(b, e, S, I); var V = L.map(function (r) { return num(r[1]); }), mx = Math.max.apply(null, V), st = e.w / n, rm = Math.min(st * .48, e.h * .34);
    L.forEach(function (r, i) { var rr = Math.max(z * .9, rm * Math.sqrt(V[i] / mx)), cx = e.x + i * st + st / 2, cy = e.y + e.h * .44 + (i % 2 ? rm * .3 : -rm * .3), c = i === V.indexOf(mx) ? main : mix(main, I.bg, .3 + (i % 3) * .12); b.c(cx, cy, rr, c); T1(b, S, cx, cy + z * .35, r[1], Math.min(z * 1.1, rr * .6), lum(c) > .45 ? "#12162E" : W, { w: 2, a: "middle", max: rr * 1.7 }); T1(b, S, cx, Math.min(e.y + e.h - z * .3, cy + rr + z * 1.2), r[0], z * .86, I.ink, { w: 1, a: "middle", max: st - 4 }); });
  }, "own", ex, ["Name", "Figure"]];

  // ---------------------------------------------------------------- before and after lines
  A.CH.uslope = ["Before and after", function (b, e, D, P, S, I, main) {
    var L = rows(e, D).filter(function (r) { return r[0] && isFinite(num(r[1])) && isFinite(num(r[2])); }).slice(0, 8), z = e.z || 22; if (!L.length) return none(b, e, S, I, "Type a name, a figure before and a figure after"); var V = [].concat.apply([], L.map(function (r) { return [num(r[1]), num(r[2])]; })), hi = Math.max.apply(null, V), lo = Math.min.apply(null, V), nw = Math.min(e.w * .3, Math.max.apply(null, L.map(function (r) { return tw(S, r[0], z * .9, 1); })) + z), x1 = e.x + nw + tw(S, "0000000", z), x2 = e.x + e.w - nw - tw(S, "0000000", z), pt = z * 2, pb = z * .8, Y = function (v) { return e.y + pt + (hi - v) / (hi - lo || 1) * (e.h - pt - pb); }, names = seriesNames(e, 2, ["Before", "After"]);
    T1(b, S, x1, e.y + z, names[0], z * .9, I.sub, { a: "middle", w: 1 }); T1(b, S, x2, e.y + z, names[1], z * .9, I.ink, { a: "middle", w: 1 }); b.l(x1, e.y + pt - z * .4, x1, e.y + e.h, I.line, 2).l(x2, e.y + pt - z * .4, x2, e.y + e.h, I.line, 2);
    L.forEach(function (r, i) { var a = num(r[1]), c = num(r[2]), up = c >= a, col = up ? main : P.bad, ya = Y(a), yc = Y(c); b.l(x1, ya, x2, yc, col, Math.max(3, z * .16)).c(x1, ya, z * .3, col).c(x2, yc, z * .3, col); T1(b, S, x1 - z * .7, ya + z * .32, r[1], z * .82, I.sub, { a: "end" }); T1(b, S, x2 + z * .7, yc + z * .32, r[2], z * .86, I.ink, { w: 1 }); T1(b, S, e.x, ya + z * .32, r[0], z * .82, I.ink, { w: 1, max: nw - z * .4 }); });
  }, "own", function () { return [["Success rate", "91", "97"], ["Answer time (s)", "4.2", "1.1"], ["Complaints", "38", "12"]]; }, ["Name", "Before", "After"]];

  // ---------------------------------------------------------------- actual against target
  A.CH.ubul = ["Actual against target", function (b, e, D, P, S, I, main) {
    var L = rows(e, D).filter(function (r) { return r[0]; }).slice(0, 8), z = e.z || 22, n = L.length; if (!n) return none(b, e, S, I); var rh = Math.min(e.h / n, z * 3.6), zz = Math.min(z, rh / 2.4);
    L.forEach(function (r, i) { var a = fin(num(r[1])), t = fin(num(r[2])), mx = Math.max(a, t, 1e-9) * 1.12, y = e.y + i * rh, bw = e.w, bh = zz * .78; T1(b, S, e.x, y + zz, r[0], zz, I.ink, { w: 1, max: e.w * .6 }); T1(b, S, e.x + e.w, y + zz, r[1] + (r[2] ? " of " + r[2] : ""), zz, I.ink, { w: 1, a: "end", max: e.w * .4 }); var by = y + zz * 1.45; b.r(e.x, by, bw, bh, I.soft, { rx: bh / 2 }); b.r(e.x, by, Math.max(bh, bw * a / mx), bh, a >= t && t ? P.ok : main, { rx: bh / 2 }); if (t) b.r(e.x + bw * t / mx - 2, by - bh * .35, 4, bh * 1.7, I.ink, { rx: 2 }); });
  }, "own", function () { return [["Retailers active", "1,840", "2,000"], ["Orders in app", "620", "500"], ["Support tickets closed", "92", "95"]]; }, ["Name", "Actual", "Target"]];

  // ---------------------------------------------------------------- heat grid: first line = headings
  A.CH.uheat = ["Heat grid", function (b, e, D, P, S, I, main) {
    var L = rows(e, D).filter(function (r) { return r.some(function (v) { return String(v).trim(); }); }).slice(0, 12), z = e.z || 20; if (L.length < 2) return none(b, e, S, I, "First line: headings. Then one line for each name."); var H = L[0], R1 = L.slice(1), nc = Math.max.apply(null, L.map(function (r) { return r.length; })), V = [].concat.apply([], R1.map(function (r) { return r.slice(1).map(num).filter(isFinite); })), hi = Math.max.apply(null, V.concat([1e-9])), lo = Math.min.apply(null, V.concat([0])), nw = e.w * .28, cw = (e.w - nw) / Math.max(1, nc - 1), rh = Math.min((e.h - z * 1.8) / R1.length, z * 2.6), zz = Math.min(z, rh * .5);
    H.slice(1).forEach(function (h, j) { T1(b, S, e.x + nw + j * cw + cw / 2, e.y + z * 1.1, h, z * .82, I.sub, { a: "middle", w: 1, max: cw - 4 }); });
    R1.forEach(function (r, i) { var y = e.y + z * 1.8 + i * rh; T1(b, S, e.x, y + rh / 2 + zz * .35, r[0], zz, I.ink, { w: 1, max: nw - zz * .5 }); r.slice(1, nc).forEach(function (v, j) { var x = num(v), f = isFinite(x) ? (x - lo) / (hi - lo || 1) : 0, c = isFinite(x) ? mix(I.soft, main, .12 + f * .88) : I.bg; b.r(e.x + nw + j * cw + 2, y + 2, cw - 4, rh - 4, c, { rx: 6 }); T1(b, S, e.x + nw + j * cw + cw / 2, y + rh / 2 + zz * .35, v, zz * .9, lum(c) > .45 ? "#12162E" : W, { a: "middle", w: 1, max: cw - 8 }); }); });
  }, "own", function () { return [["", "Q1", "Q2", "Q3", "Q4"], ["North", "62", "68", "71", "80"], ["South", "55", "59", "66", "70"], ["East", "41", "47", "52", "58"], ["West", "58", "61", "60", "67"]]; }, ["Name", "Column 1", "Column 2", "Column 3", "Column 4"]];

  // ---------------------------------------------------------------- table: first line = headings
  A.CH.utab = ["Table", function (b, e, D, P, S, I, main) {
    var L = rows(e, D).filter(function (r) { return r.some(function (v) { return String(v).trim(); }); }).slice(0, 16), z = e.z || 20; if (!L.length) return none(b, e, S, I, "First line: headings. Then one line for each row."); var nc = Math.max.apply(null, L.map(function (r) { return r.filter(function (v, j) { return String(v).trim() || j === 0; }).length; })), rh = Math.min(e.h / L.length, z * 2.5), zz = Math.min(z, rh * .48), W0 = [], i, j, tot = 0;
    for (j = 0; j < nc; j++) { W0[j] = Math.max.apply(null, L.map(function (r) { return tw(S, r[j] || "", zz, j === 0 ? 1 : 0); }).concat([zz * 2])) + zz * 1.4; tot += W0[j]; } var k = e.w / tot; W0 = W0.map(function (w) { return w * k; }); if (k > 1.6) { W0 = W0.map(function () { return e.w / nc; }); }
    L.forEach(function (r, i) { var y = e.y + i * rh, x = e.x; if (i === 0) b.r(e.x, y, e.w, rh, main, { rx: 8 }); else if (i % 2 === 0) b.r(e.x, y, e.w, rh, I.soft, { rx: 6 }); for (j = 0; j < nc; j++) { var v = r[j] || "", right = j > 0 && isFinite(num(v)) && !/[a-z]{4}/i.test(v); T1(b, S, right ? x + W0[j] - zz * .7 : x + zz * .7, y + rh / 2 + zz * .36, v, zz * (i ? 1 : .92), i === 0 ? (lum(main) > .45 ? "#12162E" : W) : I.ink, { w: i === 0 || j === 0 ? 1 : 0, a: right ? "end" : null, max: W0[j] - zz * 1.2 }); x += W0[j]; } });
  }, "own", function () { return [["State", "Sales", "Growth", "Share"], ["Rajasthan", "12,400", "18%", "22%"], ["Gujarat", "10,900", "12%", "19%"], ["Punjab", "8,150", "9%", "14%"]]; }, ["Column 1", "Column 2", "Column 3", "Column 4", "Column 5"]];

  // ---------------------------------------------------------------- people: out of 10
  A.CH.upeo = ["People out of 10", function (b, e, D, P, S, I, main) {
    var L = rows(e, D), r = L[0] || [], v = Math.max(0, Math.min(10, Math.round(fin(num(r[1])) / 10))), z = e.z || 22, g = Math.min(e.w / 10, e.h * .55), i, y = e.y + z * .4;
    for (i = 0; i < 10; i++) { var cx = e.x + i * g + g / 2, c = i < v ? main : I.soft, hs = g * .22; b.c(cx, y + hs, hs, c); b.p("M" + (cx - g * .3) + " " + (y + g * 1.05) + "C" + (cx - g * .3) + " " + (y + hs * 2.2) + " " + (cx + g * .3) + " " + (y + hs * 2.2) + " " + (cx + g * .3) + " " + (y + g * 1.05) + "Z", { f: c }); }
    T1(b, S, e.x, y + g * 1.05 + z * 1.6, (r[1] || v * 10 + "%") + (r[0] ? "  " + r[0] : ""), z, I.ink, { w: 1, max: e.w });
  }, "own", function () { return [["of the retailers use the app every week", "70%"]]; }, ["Label", "Percent"]];

  // ---------------------------------------------------------------- area with two curves
  A.CH.uarea2 = ["Two curves", function (b, e, D, P, S, I, main) {
    var L = rows(e, D).filter(function (r) { return r[0]; }), z = e.z || 22, n = L.length; if (n < 2) return none(b, e, S, I, "Two curves need two lines or more"); var c2 = A.mix(main, "#F59A1B", .75), S1 = L.map(function (r) { return num(r[1]); }), S2 = L.map(function (r) { return num(r[2]); }), all = S1.concat(S2).filter(isFinite), hi = Math.max.apply(null, all.concat([1e-9])), lo = Math.min(0, Math.min.apply(null, all)), pt = z * 2.6, pb = z * 1.9, ih = e.h - pt - pb, X = function (i) { return e.x + z * .5 + i * (e.w - z) / (n - 1); }, Y = function (v) { return e.y + pt + ih - (v - lo) / (hi - lo || 1) * ih; }, names = seriesNames(e, 2, ["Series 1", "Series 2"]);
    legend(b, S, I, names, [main, c2], e.x, e.y + z * .9, e.w, z); b.l(e.x, Y(lo), e.x + e.w, Y(lo), I.grey, 2);
    [[S1, main, .26], [S2, c2, .16]].forEach(function (q, k) { var d = "", fst = -1, lst = -1; q[0].forEach(function (v, i) { if (!isFinite(v)) return; if (fst < 0) fst = i; lst = i; d += (d ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1); }); if (!d) return; b.p(d + "L" + X(lst).toFixed(1) + " " + Y(lo).toFixed(1) + "L" + X(fst).toFixed(1) + " " + Y(lo).toFixed(1) + "Z", { f: q[1], fo: q[2] }).p(d, { s: q[1], sw: Math.max(3.5, z * .2), join: "round", cap: "round" }); });
    var ev = Math.max(1, Math.ceil(z * 3.4 / ((e.w - z) / (n - 1)))); L.forEach(function (r, i) { if (i % ev && i !== n - 1) return; T1(b, S, X(i), e.y + e.h - z * .4, r[0], z * .84, I.sub, { a: i === 0 ? null : i === n - 1 ? "end" : "middle" }); });
  }, "own", function () { return [["Jan", "40", "30"], ["Feb", "46", "33"], ["Mar", "52", "35"], ["Apr", "49", "39"], ["May", "61", "42"], ["Jun", "70", "47"]]; }, ["Name", "Series 1", "Series 2"]];

  // ---------------------------------------------------------------- half ring with parts
  A.CH.uhalf = ["Half ring with parts", function (b, e, D, P, S, I, main) {
    var L = rows(e, D).filter(function (r) { return num(r[1]) > 0; }).slice(0, 6), z = e.z || 22; if (!L.length) return none(b, e, S, I); var tot = L.reduce(function (a, r) { return a + num(r[1]); }, 0), R0 = Math.min(e.w / 2, e.h * .62), w = R0 * .3, cx = e.x + e.w / 2, cy = e.y + R0, rr = R0 - w / 2, a0 = Math.PI, C = pal(main, I);
    L.forEach(function (r, i) { var a1 = a0 + num(r[1]) / tot * Math.PI; b.p(b.arc(cx, cy, rr, a0 + .012, a1 - .012), { s: C[i % C.length], sw: w }); a0 = a1; }); T1(b, S, cx, cy - z * .2, L[0][1], R0 * .26, I.ink, { w: 2, a: "middle", max: rr * 1.2 }); T1(b, S, cx, cy + z * .9, L[0][0], z * .86, I.sub, { a: "middle", max: rr * 1.5 });
    var ly = cy + z * 2.4, lx = e.x, cw = e.w / Math.min(3, L.length); L.forEach(function (r, i) { var x = lx + (i % 3) * cw, y = ly + Math.floor(i / 3) * z * 1.6; if (y > e.y + e.h) return; b.r(x, y - z * .7, z * .8, z * .8, C[i % C.length], { rx: 3 }); T1(b, S, x + z * 1.2, y, r[0] + " · " + r[1], z * .84, I.ink, { max: cw - z * 1.5 }); });
  }, "own", ex, ["Name", "Figure"]];

  A.OWNK = ["ubar", "ucol", "uline", "udon", "upbar", "uprog", "gantt", "ustk", "ugrp", "ucombo", "ulol", "upie", "ufun", "upyr", "uwf", "urad", "uwaf", "ugau", "utree", "ubub", "uslope", "ubul", "uheat", "utab", "upeo", "uarea2", "uhalf"].filter(function (k) { return A.CH[k]; });
})();
