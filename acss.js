/* 🪄 AI Creative Studio — PowerPoint maker: 16 deck designs × 12 slide types = 192 slide templates, plus the plan that lays a brief out on the
   number of slides the person asks for (never cluttered: long lists go over several slides, short briefs get fewer slides).
   A slide is a normal one-pager of 1920 × 1080, so it is edited with the same editor and exported as an editable PowerPoint. Needs acsb.js. */
(function () {
  "use strict";
  var A = window.APICIR, C = window.ACS; if (!A || !C || !C.B || C.s1) return; C.s1 = 1;
  var B = C.B, U = C.U, W0 = 1920, H0 = 1080;
  // ---------------------------------------------------------------- 16 deck designs: name, colours, font, title style, cover style, background, block styles
  var DS = [
    ["Corporate blue", 0, 0, "bar", 0, 0, { ks: "card", ps: "icons", cs: "white", hs: "bar", sst: "chev" }],
    ["Midnight", 33, 2, "band", 1, 2, { ks: "dark", ps: "num", cs: "soft", hs: "up", sst: "circle" }],
    ["Coral editorial", 2, 7, "under", 2, 11, { ks: "big", ps: "line", cs: "line", hs: "line", sst: "vert" }],
    ["Teal consulting", 3, 3, "side", 3, 0, { ks: "outline", ps: "check", cs: "top", hs: "plain", sst: "cards" }],
    ["Royal purple", 4, 1, "chip", 4, 5, { ks: "bubble", ps: "cards", cs: "white", hs: "chip", sst: "circle" }],
    ["Emerald growth", 5, 4, "number", 5, 0, { ks: "accent", ps: "tiles", cs: "soft", hs: "dot", sst: "stairs" }],
    ["Crimson bold", 6, 10, "corner", 6, 0, { ks: "strip", ps: "num", cs: "none", hs: "bar", sst: "chev" }],
    ["Ocean data", 7, 5, "boxed", 7, 6, { ks: "ring", ps: "icons", cs: "white", hs: "up", sst: "circle" }],
    ["Sunset", 8, 2, "split", 0, 0, { ks: "pill", ps: "two", cs: "soft", hs: "plain", sst: "cards" }],
    ["Graphite minimal", 9, 11, "minimal", 1, 0, { ks: "wall", ps: "line", cs: "line", hs: "line", sst: "vert" }],
    ["Indigo tech", 10, 12, "band", 2, 10, { ks: "icon", ps: "cards", cs: "soft", hs: "chip", sst: "chev" }],
    ["Forest and gold", 11, 8, "under", 3, 11, { ks: "split", ps: "check", cs: "white", hs: "bar", sst: "stairs" }],
    ["Berry", 12, 0, "number", 4, 1, { ks: "card", ps: "tiles", cs: "white", hs: "dot", sst: "circle" }],
    ["Sky and sun", 13, 1, "chip", 5, 5, { ks: "outline", ps: "icons", cs: "top", hs: "up", sst: "cards" }],
    ["Terracotta", 14, 9, "side", 6, 11, { ks: "big", ps: "num", cs: "soft", hs: "plain", sst: "chev" }],
    ["Black and vivo", 15, 4, "corner", 7, 2, { ks: "dark", ps: "line", cs: "white", hs: "bar", sst: "vert" }]
  ];
  // ---------------------------------------------------------------- title of a content slide; returns the content area
  function title(p, S, q, kick, no) {
    var s = U(p), m = 86, st = S[3], y = 64, z = 50, tc = "$ink";
    if (st === "bar") { p.r(m, y + 4, 12, 58, "$acc", { rx: 5 }).h(q, m + 34, y, 1300, z, tc, { mx: 1, h: 66 }); if (kick) p.t(kick, m + 34, y + 74, 1300, 22, "$sub", { mx: 1 }); }
    else if (st === "band") { p.r(0, 0, W0, 170, "$pri", { fill2: "$deep", ga: 90 }).h(q, m, 52, 1500, z, "$on", { mx: 1, h: 70 }); if (kick) p.t(kick, m, 120, 1400, 22, "$on/80", { mx: 1 }); return { x: m, y: 220, w: W0 - 2 * m, h: H0 - 220 - 96 }; }
    else if (st === "under") { p.h(q, m, y, 1500, z + 4, tc, { mx: 1, h: 70, f: "fraunces" }).r(m, y + 86, 140, 6, "$acc", { rx: 3 }); if (kick) p.t(kick, m + 170, y + 76, 1200, 22, "$sub", { mx: 1 }); }
    else if (st === "side") { p.r(0, 0, 26, H0, "$pri").t(String(no || ""), W0 - m - 120, y + 8, 120, 26, "$sub", { a: "r", mx: 1 }).h(q, m, y, 1500, z, tc, { mx: 1, h: 66 }); if (kick) p.t(kick, m, y + 76, 1300, 22, "$pt", { wt: 1, mx: 1 }); }
    else if (st === "chip") { p.tag(kick || "{short}", m, y - 6, 20, "$pri", "$on", { up: 1, ls: 2, mx: 1 }).h(q, m, y + 44, 1500, z, tc, { mx: 1, h: 66 }); return { x: m, y: 210, w: W0 - 2 * m, h: H0 - 210 - 96 }; }
    else if (st === "number") { p.t(String(no || 1).padStart(2, "0"), m, y - 10, 160, 96, "$pri/30", { wt: 2, hd: 1, mx: 1 }).h(q, m + 150, y + 6, 1400, z, tc, { mx: 1, h: 66 }); if (kick) p.t(kick, m + 150, y + 78, 1300, 22, "$sub", { mx: 1 }); }
    else if (st === "corner") { p.p("M0 0H100L0 100Z", [100, 100], 0, 0, 260, 200, "$pri").p("M0 0H100L0 100Z", [100, 100], 0, 0, 130, 100, "$acc").h(q, m + 150, y, 1450, z, tc, { mx: 1, h: 66 }); if (kick) p.t(kick, m + 150, y + 76, 1300, 22, "$sub", { mx: 1 }); }
    else if (st === "boxed") { p.r(m, y - 12, W0 - 2 * m, 104, "$soft", { rx: 22 }).r(m, y - 12, 14, 104, "$pri", { rx: 6 }).h(q, m + 44, y + 8, 1400, z - 4, tc, { mx: 1, h: 64 }); if (kick) p.t(kick, W0 - m - 520, y + 28, 490, 21, "$sub", { a: "r", mx: 1 }); return { x: m, y: 200, w: W0 - 2 * m, h: H0 - 200 - 96 }; }
    else if (st === "split") { p.r(0, 0, 560, H0, "$pri", { fill2: "$deep", ga: 180 }).t(String(no || 1).padStart(2, "0"), 80, 90, 400, 90, "$on/35", { wt: 2, hd: 1, mx: 1 }).h(q, 80, 210, 410, 54, "$on", { h: 420, lh: 1.08 }); if (kick) p.t(kick, 80, 680, 410, 24, "$on/85", { h: 200, lh: 1.3 }); return { x: 640, y: 96, w: W0 - 640 - 80, h: H0 - 96 - 110 }; }
    else { p.t(kick || "{short}", m, y, 1000, 20, "$pt", { wt: 2, up: 1, ls: 3, mx: 1 }).h(q, m, y + 36, 1600, z - 2, tc, { mx: 1, h: 64, wt: 1 }).l(m, y + 118, W0 - m, y + 118, "$line", 2); return { x: m, y: 222, w: W0 - 2 * m, h: H0 - 222 - 96 }; }
    return { x: m, y: 200, w: W0 - 2 * m, h: H0 - 200 - 96 };
  }
  function foot(p, S, no) { var st = S[3]; if (st === "split") { p.t("{short}", 640, H0 - 60, 800, 18, "$sub", { mx: 1 }).t(String(no), W0 - 80 - 100, H0 - 60, 100, 18, "$sub", { a: "r", mx: 1 }); return; } p.t("{by}", 86, H0 - 58, 900, 18, "$sub", { mx: 1 }).t(st === "side" ? "{date}" : String(no), W0 - 86 - 300, H0 - 58, 300, 18, "$sub", { a: "r", mx: 1 }); if (st === "band" || st === "boxed") p.r(0, H0 - 10, W0, 10, "$acc"); }
  // ---------------------------------------------------------------- covers: 8 ways
  var COV = [
    function (p, F) { p.r(0, 0, W0, H0, "$pri", { fill2: "$deep", ga: 135 }).e(1260, -260, 980, 980, "$white/8").e(1460, 520, 700, 700, "$white/6").g(F.g[0], 1280, 250, 560).logo(110, 100, 60, { chip: 1 }).h("{n}", 110, 330, 1100, 96, "$on", { h: 360, lh: 1.02 }).t("{tag}", 110, 720, 1000, 32, "$on/85", { h: 110, lh: 1.3 }).t("{date}  ·  {by}", 110, 930, 1100, 22, "$on/75", { mx: 1 }); },
    function (p, F) { p.r(0, 0, W0, H0, "$deep").p("M0 0H100V100H40Z", [100, 100], 1100, 0, 820, H0, "$pri").g(F.g[0], 1300, 300, 480, { c: "$white", c2: "$acc" }).logo(110, 100, 56, { chip: 1 }).t("{short}", 110, 300, 900, 26, "$acc", { wt: 2, up: 1, ls: 4, mx: 1 }).h("{n}", 110, 360, 960, 88, "$ond", { h: 340, lh: 1.02 }).t("{tag}", 110, 740, 900, 30, "$ond/80", { h: 110 }).t("{date}", 110, 940, 700, 22, "$ond/70", { mx: 1 }); },
    function (p, F) { p.r(0, 0, W0, H0, "#FFFFFF").r(0, 0, 40, H0, "$acc").logo(140, 110, 56).t("{date}", 1100, 120, 680, 22, "$sub", { a: "r", mx: 1 }).h("{big}", 140, 300, 1500, 120, "$ink", { h: 420, lh: .98, f: "fraunces" }).r(140, 780, 220, 10, "$pri", { rx: 5 }).t("{tag}", 400, 760, 1300, 30, "$sub", { h: 100 }).t("{by}", 140, 960, 1000, 22, "$sub", { mx: 1 }); },
    function (p, F) { p.r(0, 0, 820, H0, "$pri").g(F.g[0], 150, 280, 520, { c: "$white", c2: "$acc" }).logo(900, 110, 56).t("{short}", 900, 300, 900, 24, "$pt", { wt: 2, up: 1, ls: 3, mx: 1 }).h("{n}", 900, 360, 920, 76, "$ink", { h: 330, lh: 1.04 }).t("{tag}", 900, 720, 900, 28, "$sub", { h: 120 }).t("{date}  ·  {by}", 900, 940, 920, 21, "$sub", { mx: 1 }); },
    function (p, F) { p.r(0, 0, W0, H0, "$soft").e(-300, 380, 1100, 1100, "$pri/12").e(1350, -200, 700, 700, "$acc/18").r(160, 160, 1600, 760, "#FFFFFF", { rx: 40, sh: 3 }).logo(240, 230, 52).h("{n}", 240, 380, 1100, 80, "$ink", { h: 300, lh: 1.04 }).t("{tag}", 240, 700, 1040, 28, "$sub", { h: 110 }).g(F.g[0], 1330, 330, 380).t("{date}", 240, 850, 800, 21, "$sub", { mx: 1 }); },
    function (p, F) { p.r(0, 0, W0, H0, "$deep", { fill2: "$pri", ga: 160 }); for (var i = 0; i < 6; i++) p.r(1200 + i * 110, 0, 60, H0, "$white/" + (4 + i * 2)); p.logo(110, 100, 56, { chip: 1 }).h("{n}", 110, 340, 1050, 90, "$ond", { h: 340, lh: 1.02 }).tag("{short}", 110, 250, 22, "$acc", "$ona", { mx: 1 }).t("{tag}", 110, 730, 1000, 30, "$ond/80", { h: 110 }).t("{date}  ·  {by}", 110, 940, 1000, 22, "$ond/70", { mx: 1 }); },
    function (p, F) { p.r(0, 0, W0, H0, "#FFFFFF").p("M0 0H100L70 100H0Z", [100, 100], 0, 0, 1180, H0, "$pri").p("M30 0H100V100H0Z", [100, 100], 1080, 640, 840, 440, "$acc").logo(110, 100, 56, { chip: 1 }).h("{n}", 110, 330, 900, 92, "$on", { h: 360, lh: 1.0 }).t("{tag}", 110, 730, 820, 30, "$on/85", { h: 110 }).g(F.g[0], 1300, 160, 440).t("{date}", 110, 940, 700, 22, "$on/75", { mx: 1 }); },
    function (p, F) { p.r(0, 0, W0, H0, "$deep").e(560, 140, 800, 800, "none", { st: "$pri", sw: 6 }).e(640, 220, 640, 640, "none", { st: "$acc/60", sw: 3, dash: "8 14" }).g(F.g[0], 780, 300, 360, { c: "$white", c2: "$acc" }).logo(110, 90, 50, { chip: 1 }).h("{n}", 110, 800, 1700, 66, "$ond", { a: "m", h: 90 }).t("{tag}", 210, 900, 1500, 26, "$ond/80", { a: "m", h: 70 }).t("{date}", 1400, 100, 410, 21, "$ond/70", { a: "r", mx: 1 }); }
  ];
  var look = function (p, S, cover) { var d = p.d, fo = C.FONTS[S[2]]; C.look(d, S[1]); d.fh = fo[0]; d.f = fo[1] || fo[0]; C.bgOf(d, cover ? 0 : S[5]); };
  // ---------------------------------------------------------------- slide types: fn(p, r, F, b, v) where b = what this slide shows
  var R = C.lay, kc = function (v) { return v.ks === "ring" || v.ks === "bubble" ? "card" : v.ks; };
  var TY = {
    cover: ["Cover", null],
    agenda: ["Agenda", function (p, r, F, b, v) { var L = b.items || [], n = L.length, cn = n > 5 ? 2 : 1, rn = Math.ceil(n / cn), cw = (r.w - 60 * (cn - 1)) / cn, rh = Math.min(120, r.h / rn); L.forEach(function (t, i) { var x = r.x + Math.floor(i / rn) * (cw + 60), y = r.y + (i % rn) * rh; p.grp(function () { p.t(String(i + 1).padStart(2, "0"), x, y, 110, Math.min(56, rh * .55), i % 2 ? "$at" : "$pt", { wt: 2, hd: 1, mx: 1 }).t(t, x + 120, y + 8, cw - 130, Math.min(34, rh * .34), "$ink", { wt: 1, mx: 1 }); if (i % rn < rn - 1) p.l(x + 120, y + rh - 14, x + cw, y + rh - 14, "$line", 2); }); }); }],
    section: ["Section", null],
    glance: ["At a glance", function (p, r, F, b, v) { R(p, r, ["r", [.36, { b: "summary", st: "lead" }], [.64, { b: "kpis", st: kc(v), n: Math.min(4, F.kpi.length || 4), cs: "white" }]], F, 36); }],
    kpis: ["Key figures", function (p, r, F, b, v) { var n = Math.min(b.n || 6, F.kpi.length - (b.a || 0)); R(p, r, n > 4 ? { b: "kpis", st: v.ks === "ring" ? "card" : v.ks, a: b.a, n: n, cols: 3 } : ["c", [1.35, { b: "kpis", st: v.ks, a: b.a, n: n, cols: n > 2 ? 2 : 1 }], [.65, { b: "insights", st: "callout", fill: "$pri", n: 1 }]], F, 32); }],
    chart: ["Chart", function (p, r, F, b, v) { R(p, r, ["c", [1.55, { b: "chart", i: b.i, cs: v.cs === "none" ? "none" : v.cs, hs: "none", k: b.k }], [.65, ["r", [.5, { b: "hero", i: b.i % Math.max(1, F.kpi.length) }], [.5, { b: "insights", st: "list", a: b.i, n: 2, ttl: 0 }]]]], F, 40); }],
    charts2: ["Two charts", function (p, r, F, b, v) { R(p, r, ["c", [1, { b: "chart", i: b.i, cs: v.cs, hs: "plain" }], [1, { b: "chart", i: b.i + 1, cs: v.cs, hs: "plain", k: b.k }]], F, 40); }],
    points: ["Key points", function (p, r, F, b, v) { var n = b.n || 4; R(p, r, v.ps === "cards" || v.ps === "tiles" ? { b: "points", st: v.ps, a: b.a, n: n, ttl: 0, cols: n > 3 ? Math.min(4, n) : n } : ["c", [1.4, { b: "points", st: v.ps === "two" ? "icons" : v.ps, a: b.a, n: n, ttl: 0 }], [.6, { b: "graphic", i: (b.a || 0) + 1 }]], F, 40); }],
    steps: ["Steps", function (p, r, F, b, v) { R(p, r, v.sst === "vert" ? ["c", [1.3, { b: "steps", st: "vert", ttl: 0 }], [.7, { b: "graphic", i: 2 }]] : { b: "steps", st: v.sst, ttl: 0 }, F, 40); }],
    plan: ["Plan", function (p, r, F, b, v) { R(p, r, ["r", [.62, { b: "timeline", st: F.ms.length && F.ms.every(function (m) { return A.mon(m[0]) != null; }) && v.hs === "chip" ? "gantt" : "h", ttl: 0 }], [.38, { b: "next", st: "arrows", n: 3, hs: v.hs }]], F, 36); }],
    compare: ["Before and now", function (p, r, F, b, v) { R(p, r, ["c", [1.4, { b: "cmp", st: v.ks === "dark" || v.ks === "strip" ? "vs" : v.cs === "white" ? "cards" : "table", ttl: 0 }], [.6, { b: "kpis", st: kc(v), n: 2, vert: 1 }]], F, 40); }],
    table: ["Table", function (p, r, F, b, v) { R(p, r, ["c", [1.5, { b: "table", ttl: 0 }], [.5, { b: "kpis", st: kc(v), n: 3, vert: 1 }]], F, 40); }],
    insights: ["Insights", function (p, r, F, b, v) { var n = b.n || 4; R(p, r, v.ps === "cards" || v.ps === "tiles" || n <= 2 ? { b: "insights", st: "cards", a: b.a, n: n, ttl: 0 } : ["c", [1.35, { b: "insights", st: "num", a: b.a, n: n, ttl: 0 }], [.65, { b: "chart", i: (b.a || 0) + 1, cs: v.cs, hs: "plain" }]], F, 40); }],
    sec: ["Part of the document", function (p, r, F, b, v) { var i = b.i + 1; R(p, r, ["c", [1.2, { b: "summary", st: "none" }], [.8, F.kpi.length ? { b: "hero", i: b.i % F.kpi.length, cs: "soft" } : { b: "graphic", i: b.i }]], F, 50); }],
    quote: ["Key message", function (p, r, F, b, v) { R(p, C.inset(r, 120, 40), { b: "summary", st: "quote" }, F, 0); }],
    next: ["Next steps", function (p, r, F, b, v) { R(p, r, F.risk.length && F.next.length ? ["c", [1.1, { b: "next", st: "check", ttl: "Next steps", hs: v.hs }], [.9, { b: "next", risk: 1, st: "box", ttl: "Watch out", hs: v.hs }]] : ["c", [1.3, { b: "next", st: "arrows", ttl: 0, n: 6 }], [.7, { b: "cta", st: "grad" }]], F, 50); }],
    faq: ["Questions", function (p, r, F, b, v) { R(p, r, { b: "faq", ttl: 0, n: 4 }, F, 0); }],
    close: ["Closing", null]
  };
  // the body text of a part of the document: draws {hNt} / {hNd} (used by "sec")
  var secBody = function (p, r, i) { p.t("{h" + i + "d}", r.x, r.y, r.w * .56, 30, "$ink", { h: r.h, lh: 1.42 }); };
  // ---------------------------------------------------------------- one slide
  function draw(p, D, S, b, no) {
    var F = D.F, v = S[6]; look(p, S, b.r === "cover" || b.r === "close" || b.r === "section");
    if (b.r === "cover") return COV[S[4]](p, F);
    if (b.r === "section" || b.r === "close") { var cl = b.r === "close"; p.r(0, 0, W0, H0, S[5] === 2 || S[5] === 10 ? "$pri" : "$deep", { fill2: cl ? "$pri" : null, ga: 135 }).g(F.g[(b.i || 0) % F.g.length], 1320, 280, 480, { c: "$white", c2: "$acc" }); if (cl) { p.h(b.t || "Thank you", 120, 330, 1100, 110, "$ond", { mx: 2, h: 260 }).t("{cta}", 120, 640, 1000, 34, "$acc", { wt: 2, h: 120 }).t("{ct}\n{by}", 120, 840, 1000, 24, "$ond/80", { h: 100 }).logo(120, 110, 56, { chip: 1 }); } else p.t(String(b.no || no).padStart(2, "0"), 120, 250, 400, 160, "$acc", { wt: 2, hd: 1, mx: 1 }).h(b.t || "{h" + ((b.i || 0) + 1) + "t}", 120, 450, 1100, 80, "$ond", { h: 260, lh: 1.05 }).t(b.k || "", 120, 760, 1000, 28, "$ond/80", { h: 120 }); return; }
    var q = b.t || TY[b.r][0], kick = b.kick, r = title(p, S, q, kick, no);
    if (b.r === "sec") { secBody(p, r, (b.i || 0) + 1); var gr = { x: r.x + r.w * .62, y: r.y, w: r.w * .38, h: r.h }; if (F.kpi.length) B.hero(p, gr, F, { i: b.i % F.kpi.length, cs: "soft" }); else B.graphic(p, gr, F, { i: b.i }); }
    else TY[b.r][1](p, r, F, b, v);
    foot(p, S, no);
  }
  // ---------------------------------------------------------------- templates for the gallery (one per deck design and slide type)
  var DEFT = { glance: "At a glance", kpis: "Key figures", chart: "{ch1t}", charts2: "The figures", points: "Key points", steps: "How it works", plan: "Plan", compare: "Before and now", table: "{tbt}", insights: "What the figures show", quote: "Key message", next: "Next steps" };
  var SHOW = ["glance", "kpis", "chart", "charts2", "points", "steps", "plan", "compare", "table", "insights", "quote", "next"];
  DS.forEach(function (S, si) { ["cover"].concat(SHOW).forEach(function (t, ti) { if (t === "cover" && 0) return; C.addS({ id: "s" + String(si + 1).padStart(2, "0") + "-" + t, n: S[0] + " · " + (t === "cover" ? "Cover" : TY[t][0]), tag: "Slide of the deck design “" + S[0] + "”", g: ["d" + si], w: W0, h: H0, o: {}, ds: si, ty: t, make: function (p, D) { draw(p, D, S, { r: t, i: 0, a: 0, n: t === "points" ? 4 : t === "insights" ? 3 : 6, t: DEFT[t] }, ti + 1); } }); }); });
  // ---------------------------------------------------------------- the plan: brief + number of slides → slides [{ u, r, i, a, n, t }]
  var uid = 0, nu = function () { return "s" + Date.now().toString(36) + (++uid).toString(36); };
  function chunks(n, per) { var L = [], i; for (i = 0; i < n; i += per) L.push([i, Math.min(per, n - i)]); if (L.length > 1 && L[L.length - 1][1] === 1) { L[L.length - 2][1] += 1; L.pop(); } return L; }
  function plan(F, N) {
    N = Math.max(3, Math.min(40, +N || 10)); var K = [], add = function (pr, s) { K.push({ pr: pr, s: s }); };
    if (F.sum) add(1, { r: "glance", t: "At a glance" }); if (F.kpi.length >= 3) add(2, { r: "kpis", t: "Key figures", a: 0, n: Math.min(6, F.kpi.length) });
    F.charts.forEach(function (c, i) { add(i === 0 ? 3 : i === 1 ? 6 : 12 + i, { r: "chart", i: i, t: "{ch" + (i + 1) + "t}" }); });
    chunks(F.pts.length, 4).forEach(function (c, j) { add(j ? 17 + j : 4, { r: "points", t: j ? "Key points (continued)" : "Key points", a: c[0], n: c[1] }); });
    if (F.steps.length) add(5, { r: "steps", t: "How it works" }); if (F.ins.length >= 2) chunks(F.ins.length, 3).forEach(function (c, j) { add(j ? 19 + j : 7, { r: "insights", t: j ? "What the figures show (continued)" : "What the figures show", a: c[0], n: c[1] }); });
    if (F.cmp.length) add(8, { r: "compare", t: "Before and now" }); if (F.ms.length) add(9, { r: "plan", t: "Plan" }); if (F.tbl) add(10, { r: "table", t: "{tbt}" }); if (F.next.length || F.risk.length) add(11, { r: "next", t: "Next steps" });
    F.sec.forEach(function (x, i) { add(13 + i * .5, { r: "sec", i: i, t: "{h" + (i + 1) + "t}" }); }); if (F.q) add(14, { r: "quote", t: "Key message" }); if (F.faq.length) add(15, { r: "faq", t: "Questions and answers" });
    var room = N - 2, agenda = N >= 8; if (agenda) room--; K.sort(function (a, b) { return a.pr - b.pr; }); var pick = K.slice(0, Math.max(0, room)), short = room - pick.length;
    // more slides than content: section breaks between the groups
    var out = [{ r: "cover" }]; pick.sort(function (a, b) { return order(a.s) - order(b.s); });
    if (agenda) out.push({ r: "agenda", t: "Agenda" }); var brk = short > 0 ? Math.min(short, 4) : 0, groups = [["glance", "kpis"], ["chart", "table", "insights"], ["points", "steps", "compare", "sec"], ["plan", "next", "quote", "faq"]], GN = ["Overview", "The figures", "The details", "The way forward"], gi = -1, secNo = 0;
    pick.forEach(function (k) { var g = groups.findIndex(function (G) { return G.indexOf(k.s.r) >= 0; }); if (brk > 0 && g !== gi && g > 0) { gi = g; brk--; secNo++; out.push({ r: "section", t: GN[g], no: secNo, i: secNo }); } else if (g !== gi) gi = g; out.push(k.s); });
    out.push({ r: "close", t: "Thank you" }); out.forEach(function (s) { s.u = nu(); }); var ag = out.filter(function (s) { return s.r === "agenda"; })[0]; if (ag) ag.items = out.filter(function (s) { return s.r !== "cover" && s.r !== "agenda" && s.r !== "close" && s.r !== "section"; }).map(function (s) { return String(s.t || "").replace(/\{(\w+)\}/g, function (m, a) { return m; }); }).slice(0, 10);
    return { slides: out, asked: N, made: out.length, full: short > 4 };
  }
  var ORD = { glance: 1, kpis: 2, chart: 3, table: 4, insights: 5, points: 6, steps: 7, compare: 8, sec: 9, plan: 10, next: 11, quote: 12, faq: 13 };
  function order(s) { return (ORD[s.r] || 20) * 100 + (s.i || 0) + (s.a || 0) / 100; }
  // slides of a deck as designs for the editor
  function deckDesigns(dk, D) { var S = DS[dk.ds] || DS[0]; return dk.slides.map(function (b, i) { return { id: b.u, n: (i + 1) + " · " + (b.r === "cover" ? "Cover" : TY[b.r] ? TY[b.r][0] : b.r), tag: fillT(b.t || "", D), g: [b.r], w: W0, h: H0, o: {}, make: function (p, D2) { draw(p, D2, S, agendaFill(b, D2), i + 1); } }; }); }
  var fillT = function (t, D) { return A.fill(t, D); };
  function agendaFill(b, D) { if (b.r !== "agenda") return b; return Object.assign({}, b, { items: (b.items || []).map(function (t) { return A.fill(t, D); }) }); }
  C.DS = DS; C.TY = TY; C.plan = plan; C.deckDesigns = deckDesigns; C.drawSlide = draw; C.SHOW = SHOW;
})();
