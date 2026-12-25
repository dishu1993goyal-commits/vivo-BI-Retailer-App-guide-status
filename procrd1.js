/* 📄 Project one-pagers, designs part 1: announcements, management, how it works. Every call adds one element that can be moved, rewritten, recoloured or deleted.
   {field} = fact of the project sheet. A design is only offered if the sheet has what it needs (need). */
(function () {
  "use strict";
  var A = window.APICIR, R = window.PROCR; if (!A || !R || R.d1) return; R.d1 = 1;
  var A4 = [1240, 1754], AL = [1754, 1240], WD = [1920, 1080], SQ = [1080, 1080], PO = [1080, 1350], ST = [1080, 1920], BN = [1200, 628];
  // one design: id, name, line below, groups, size, options, drawing, need
  function add(id, n, tag, g, sz, o, mk, need, ids) {
    R.add({ id: id, n: n, tag: tag, g: g, w: sz[0], h: sz[1], o: o, need: need, ids: ids, make: function (p, D, k) { var F = D.F; if (!p.d.th || !o.th) p.d.th = A.TH[F.th] ? F.th : "vivo"; if (!o.f) p.d.f = A.FT[F.f] ? F.f : "manrope"; mk(p, F, D, k); } });
  }
  var H = {
    add: add, A4: A4, AL: AL, WD: WD, SQ: SQ, PO: PO, ST: ST, BN: BN, g: function (F, i) { return F.g[i % F.g.length]; },
    foot: function (p, o) { o = o || {}; var d = p.d, m = o.m || (d.w > d.h ? 80 : 90), z = o.z || (d.w > 1700 && d.w > d.h ? 21 : 20), y = o.y || d.h - 58, c = o.c || "$sub"; if (o.line !== 0) p.l(m, y - 22, d.w - m, y - 22, o.lc || "$line", 2); p.t(o.l || "{by}", m, y, d.w - 2 * m - 330, z, c, { mx: 1 }).t(o.r || "{int}", d.w - m - 320, y, 320, z, c, { a: "r", mx: 1 }); },
    // steps as cards: number, title, detail
    n: function (a, i) { return a + (i + 1); }, st: function (F, m) { return F.steps.slice(0, m || 6); }, has: function (k, n) { return function (F) { return (F[k] || []).length >= (n || 1); }; }, and: function () { var L = [].slice.call(arguments); return function (F) { return L.every(function (f) { return f(F); }); }; },
    // phone frame with room for the content; returns the inner area
    phone: function (p, x, y, w, h, o) { o = o || {}; p.r(x, y, w, h, o.c || "$deep", { rx: w * .13, sh: o.sh == null ? 2 : o.sh }).r(x + w * .045, y + w * .045, w * .91, h - w * .09, o.bg || "#FFFFFF", { rx: w * .095 }).r(x + w * .38, y + w * .075, w * .24, w * .035, o.c || "$deep", { rx: 20 }); return { x: x + w * .045, y: y + w * .045, w: w * .91, h: h - w * .09, u: w / 100 }; }
  }; R.H = H; var g = H.g, foot = H.foot, has = H.has, and = H.and, dated = function (F) { return !!F.start; };

  // ================================================================ announcements
  add("laun", "Launch poster", "Large headline on colour, three points below", ["ann"], A4, { bg: { c1: "$deep", c2: "$pri", a: 160, pat: "rings", po: .16, pc: "$white" } }, function (p, F) {
    p.logo(90, 76, 74, { chip: 1 }).g(g(F, 0), 650, 130, 510).tag("{stage}", 90, 470, 26, "$acc", "$ona").h("{big}", 90, 676, 1060, 114, "$ond", { h: 356, lh: 1.02, ps: .04 }).t("{sum}", 90, 1062, 1000, 32, "$ond/90", { h: 140, lh: 1.4 });
    H.st({ steps: F.feat }, 3).forEach(function (f, i) { var x = 90 + i * 360; p.grp(function () { p.r(x, 1236, 340, 296, "$card", { rx: 24 }).ic(f[0], x + 30, 1266, 62, "$cpt", { bgc: "$pri/12" }).t("{f" + (i + 1) + "t}", x + 30, 1348, 286, 28, "$cink", { wt: 1, h: 70, lh: 1.18 }).t("{f" + (i + 1) + "d}", x + 30, 1424, 286, 22.5, "$csub", { h: 92, lh: 1.32 }); }); });
    p.t("{cta}", 90, 1592, 1060, 34, "$ond", { wt: 1, mx: 1 }); foot(p, { c: "$ond/80", lc: "$ond/25", line: 0, y: 1668 });
  }, has("feat", 3));

  add("splt", "Two halves", "Graphic on colour, text on white", ["ann", "ret"], A4, {}, function (p, F) {
    p.r(0, 0, 500, 1754, "$pri").e(-140, 1240, 620, 620, "$deep/35").e(210, -170, 460, 460, "$ond/12").g(g(F, 0), 60, 520, 380).logo(80, 84, 74, { chip: 1 }).t("{short}", 60, 940, 380, 46, "$on", { wt: 2, a: "m", h: 120, lh: 1.1 }).t("{stage}", 60, 1070, 380, 26, "$on/85", { a: "m", mx: 1 });
    p.h("{tag}", 570, 150, 590, 68, "$ink", { h: 310, lh: 1.08 }).t("{sum}", 570, 490, 590, 27, "$sub", { h: 200 });
    F.feat.slice(0, 5).forEach(function (f, i) { var y = 730 + i * 150; p.grp(function () { p.ic(f[0], 570, y, 74, "$pt", { bgc: "$pri/12" }).t("{f" + (i + 1) + "t}", 670, y - 2, 490, 28, "$ink", { wt: 1, mx: 1 }).t("{f" + (i + 1) + "d}", 670, y + 38, 490, 24, "$sub", { h: 66, lh: 1.32 }); }); });
    p.r(570, 1512, 590, 110, "$soft", { rx: 18 }).t("{cta}", 600, 1512, 530, 27, "$ink", { wt: 1, h: 110, v: "m", lh: 1.25 }); p.t("{by}", 570, 1682, 420, 20, "$sub", { mx: 1 }).t("{int}", 960, 1682, 200, 20, "$sub", { a: "r", mx: 1 });
  }, has("feat", 3));

  add("circ", "Official circular", "Letterhead with reference, reason, steps and date", ["ann", "mgt"], A4, { f: "franklin" }, function (p, F) {
    var y = 246; p.logo(90, 66, 60).t("{by}", 640, 70, 510, 25, "$ink", { a: "r", wt: 1, mx: 1 }).t("Circular", 640, 104, 510, 23, "$sub", { a: "r" }).r(90, 152, 1060, 5, "$pri");
    p.t("**Reference**  {ref}", 90, 180, 370, 21, "$sub", { cb: "$ink", mx: 1 }).t("**Date**  {date}", 450, 180, 290, 21, "$sub", { cb: "$ink", mx: 1 }).t("**To**  {who}", 740, 180, 410, 21, "$sub", { cb: "$ink", a: "r", mx: 1 });
    p.h("{n}: {tag}", 90, y, 1060, 52, "$ink", { h: 122, lh: 1.14 }).t("{sum}", 90, 386, 1060, 27, "$ink", { h: 112 }); y = 520;
    if (F.why) { p.t("Why", 90, y, 1060, 31, "$pt", { wt: 1 }).t("{why}", 90, y + 48, 1060, 26, "$ink", { h: 76 }); y += 156; }
    if (F.steps.length) { p.t("How it works", 90, y, 1060, 31, "$pt", { wt: 1 }).t("{stepL}", 90, y + 48, 1060, 26, "$ink", { bl: "num", h: 40 + F.steps.length * 46, ps: .34 }); y += 116 + F.steps.length * 46; }
    if (F.do.length) { p.t("Please note", 90, y, 1060, 31, "$pt", { wt: 1 }).t("{doL}", 90, y + 48, 1060, 26, "$ink", { bl: "check", bc: "$pt", h: 30 + F.do.length * 46, ps: .34 }); y += 106 + F.do.length * 46; }
    p.r(90, Math.min(1440, Math.max(y + 10, 1380)), 1060, 150, "$soft", { rx: 16 }); var by = Math.min(1440, Math.max(y + 10, 1380)); [["Status", "{stage}"], [F.start ? "Period" : "For", F.start ? "{span}" : "{who}"], ["Where", "{states}"]].forEach(function (a, i) { p.t(a[0], 122 + i * 350, by + 28, 320, 21, "$sub").t(a[1], 122 + i * 350, by + 60, 316, 25, "$ink", { wt: 1, h: 72, lh: 1.25 }); });
    p.t("Questions: **{ct}**", 90, 1622, 700, 24, "$ink", { mx: 1 }); foot(p, { l: "{src}" });
  }, has("steps", 3));

  add("typo", "Big letters", "The headline as large as possible", ["ann", "soc"], A4, { f: "manrope", fh: "anton", bg: { c1: "$soft" } }, function (p, F) {
    p.r(0, 0, 1240, 30, "$pri").logo(90, 90, 66).t("{date}", 700, 106, 450, 24, "$sub", { a: "r", mx: 1 }).h("{big}", 90, 230, 1060, 250, "$ink", { h: 830, lh: 1.04, up: 1, ls: 0, bal: 0, ps: .04 }).r(90, 1100, 220, 14, "$acc").t("{sum}", 90, 1150, 760, 32, "$ink", { h: 190, lh: 1.42 }).g(g(F, 0), 890, 1096, 270);
    H.st(F, 4).forEach(function (s, i, L) { var w = 1060 / L.length, x = 90 + i * w; p.grp(function () { p.r(x, 1410, w - 18, 6, "$pri").t("{s" + (i + 1) + "t}", x, 1434, w - 26, 26, "$ink", { wt: 1, h: 68, lh: 1.2 }).t("{s" + (i + 1) + "d}", x, 1508, w - 26, 21, "$sub", { h: 84, lh: 1.32 }); }); }); foot(p);
  }, has("steps", 3));

  add("fram", "Classic frame", "Centred text in a fine frame, for formal news", ["ann", "mgt"], A4, { f: "franklin", fh: "playfair", bg: { c1: "#FFFFFF" } }, function (p, F) {
    p.r(46, 46, 1148, 1662, "none", { st: "$pri", sw: 5 }).r(62, 62, 1116, 1630, "none", { st: "$pri/45", sw: 2 }).logo(518, 118, 78).t("Announcement", 90, 256, 1060, 24, "$sub", { a: "m", ls: 6, up: 1 }).h("{n}", 140, 320, 960, 82, "$ink", { a: "m", h: 200, lh: 1.08 }).r(540, 540, 160, 4, "$acc");
    p.e(420, 588, 400, 400, "$soft").g(g(F, 0), 470, 638, 300).t("{tag}", 170, 1030, 900, 40, "$pt", { a: "m", wt: 1, h: 110, lh: 1.25 }).t("{sum}", 170, 1160, 900, 28, "$ink", { a: "m", h: 170, lh: 1.5 });
    [["Status", "{stage}"], [F.start ? "Period" : "For", F.start ? "{span}" : "{who}"], ["Where", "{states}"]].forEach(function (a, i) { var x = 130 + i * 330; if (i) p.l(x - 6, 1390, x - 6, 1500, "$line", 2); p.t(a[0], x + 10, 1390, 300, 21, "$sub", { a: "m" }).t(a[1], x + 10, 1426, 300, 25, "$ink", { a: "m", wt: 1, h: 80, lh: 1.25 }); }); p.t("{by}  ·  {date}", 130, 1600, 980, 22, "$sub", { a: "m", mx: 1 });
  });

  add("wave", "Wave and circle", "Coloured wave with the graphic in a circle", ["ann", "ret"], A4, {}, function (p, F) {
    p.p("M0 0H1240V560C1000 700 820 480 560 580S160 700 0 590Z", [1240, 700], 0, 0, 1240, 700, "$pri").p("M0 610C160 720 320 690 560 600S1000 720 1240 580V610C1000 750 820 530 560 630S160 750 0 640Z", [1240, 760], 0, 0, 1240, 760, "$acc").logo(90, 76, 74, { chip: 1 }).h("{n}", 90, 210, 660, 82, "$on", { h: 190, lh: 1.04 }).t("{tag}", 90, 412, 600, 32, "$on/92", { h: 90, lh: 1.3 });
    p.e(766, 190, 420, 420, "#FFFFFF", { sh: 3 }).g(g(F, 0), 816, 240, 320).t("{sum}", 90, 790, 1060, 30, "$ink", { h: 130, lh: 1.46 });
    var L = F.ben.length ? F.ben.slice(0, 4).map(function (b, i) { return ["{b" + (i + 1) + "w}", "{b" + (i + 1) + "t}", ["user", "store", "users", "trend"][i]]; }) : F.feat.slice(0, 4).map(function (f, i) { return ["{f" + (i + 1) + "t}", "{f" + (i + 1) + "d}", f[0]]; });
    L.forEach(function (a, i) { var x = 90 + (i % 2) * 540, y = 960 + Math.floor(i / 2) * 230; p.grp(function () { p.r(x, y, 520, 206, "$soft", { rx: 22 }).ic(a[2], x + 28, y + 30, 60, "$pt", { bgc: "$pri/14" }).t(a[0], x + 112, y + 28, 380, 28, "$ink", { wt: 1, h: 66, lh: 1.16 }).t(a[1], x + 112, y + 96, 380, 24, "$sub", { h: 94, lh: 1.34 }); }); });
    p.r(90, 1450, 1060, 120, "$deep", { rx: 22 }).t("{cta}", 130, 1450, 980, 33, "$ond", { wt: 1, a: "m", h: 120, v: "m", lh: 1.2 }); foot(p);
  }, function (F) { return F.ben.length >= 3 || F.feat.length >= 3; });

  add("wide", "Screen or TV", "Wide picture for a store screen or a meeting", ["ann", "ret"], WD, { bg: { c1: "$pri", c2: "$deep", a: 115, pat: "glow", po: .2, pc: "$acc" } }, function (p, F) {
    p.logo(110, 90, 84, { chip: 1 }).h("{big}", 110, 300, 1040, 128, "$on", { h: 330, lh: 1.02, ps: .04 }).t("{tag}", 110, 660, 980, 42, "$on/92", { h: 116, lh: 1.3 }).tag("{cta}", 110, 832, 32, "$acc", "$ona", { mx: 1 }).e(1190, 150, 760, 760, "$on/10").e(1270, 230, 600, 600, "$on/12").g(g(F, 0), 1300, 260, 540).t("{by}", 110, 984, 900, 24, "$on/75", { mx: 1 });
  });

  add("date", "Save the date", "Large date on a calendar sheet", ["ann", "plan", "soc"], PO, { bg: { c1: "$soft" } }, function (p, F) {
    p.logo(70, 66, 62).t("{short}", 560, 78, 450, 26, "$sub", { a: "r", mx: 1, wt: 1 }).r(190, 200, 700, 640, "#FFFFFF", { rx: 40, sh: 4 }).r(190, 200, 700, 190, "$pri", { rx: 40 }).r(190, 340, 700, 50, "$pri").r(330, 160, 34, 100, "$deep", { rx: 17 }).r(716, 160, 34, 100, "$deep", { rx: 17 }).t("{m1t}", 220, 258, 640, 52, "$on", { a: "m", wt: 1, mx: 1 }).t("{start}", 220, 390, 640, 112, "$cpt", { a: "m", wt: 2, h: 450, v: "m", lh: 1.04 });
    p.h("{n}", 70, 906, 940, 74, "$ink", { a: "m", mx: 1 }).t("{tag}", 110, 1006, 860, 33, "$sub", { a: "m", h: 94, lh: 1.3 }).t("{msL}", 200, 1124, 680, 25, "$ink", { h: 130, ps: .24, cb: "$pt", lh: 1.24, a: "m" }); p.t("{by}", 70, 1286, 700, 21, "$sub", { mx: 1 });
  }, and(dated, has("ms", 2)));

  // ================================================================ for the management
  add("exec", "Executive summary", "Dark header, status, reason, benefits, next steps", ["mgt"], A4, { f: "manrope" }, function (p, F) {
    p.r(0, 0, 1240, 610, "$deep").logo(90, 62, 72, { chip: 1 }).t("Executive summary", 700, 80, 450, 25, "$ond/80", { a: "r" }).h("{n}", 90, 184, 1060, 78, "$ond", { mx: 1 }).t("{sum}", 90, 288, 1010, 29, "$ond/88", { h: 126, lh: 1.42 }).r(90, 434, 1060, 2, "$ond/25");
    [["Status", "{stage}"], [F.start ? "Period" : "For", F.start ? "{span}" : "{who}"], ["Where", "{states}"], F.prog ? ["Progress", "{prog}"] : ["Owner", "{by}"]].forEach(function (a, i) { p.t(a[0], 90 + i * 266, 464, 240, 21, "$ond/70").t(a[1], 90 + i * 266, 498, 244, 27, "$ond", { wt: 1, h: 84, lh: 1.22 }); });
    var y = 672; if (F.why) { p.r(90, y, 8, 104, "$acc", { rx: 4 }).t("{why}", 126, y, 1024, 30, "$ink", { wt: 1, h: 104, v: "m", lh: 1.32 }); y += 158; }
    p.t(F.ben.length ? "What everybody gains" : "What it brings", 90, y, 500, 31, "$ink", { wt: 1 }); (F.ben.length ? F.ben.slice(0, 4).map(function (b, i) { return ["{b" + (i + 1) + "w}", "{b" + (i + 1) + "t}"]; }) : F.feat.slice(0, 4).map(function (b, i) { return ["{f" + (i + 1) + "t}", "{f" + (i + 1) + "d}"]; })).forEach(function (a, i) { var q = y + 62 + i * 128; p.grp(function () { p.ic("check", 90, q + 2, 46, "$pri", { bgc: "$pri/12", sw: 3 }).t(a[0], 156, q - 2, 434, 26, "$ink", { wt: 1, mx: 1 }).t(a[1], 156, q + 33, 434, 23, "$sub", { h: 66, lh: 1.32 }); }); });
    p.t("How it works", 660, y, 490, 31, "$ink", { wt: 1 }); H.st(F, 6).forEach(function (s, i, L) { var st = Math.min(128, 512 / L.length), q = y + 62 + i * st; if (i < L.length - 1) p.l(683, q + 48, 683, q + st, "$mid", 3); p.e(660, q, 46, 46, "$pri").t(String(i + 1), 660, q, 46, 24, "$on", { a: "m", wt: 1, h: 46, v: "m" }).t("{s" + (i + 1) + "t}", 726, q - 2, 424, 25, "$ink", { wt: 1, mx: 1 }).t("{s" + (i + 1) + "d}", 726, q + 31, 424, 21.5, "$sub", { h: st - 42, lh: 1.26 }); });
    if (F.next.length) p.r(90, 1452, 1060, 176, "$soft", { rx: 18 }).t("Next steps", 124, 1476, 260, 28, "$ink", { wt: 1 }).t("{nextL}", 390, 1474, 730, 24.5, "$ink", { bl: "num", h: 134, ps: .24 }); foot(p, { l: "{src}" });
  }, has("steps", 3));

  add("case", "Business case", "Problem, solution, gain and plan in four fields", ["mgt"], A4, { bg: { c1: "$soft" } }, function (p, F) {
    p.logo(90, 66, 66).t("{date}", 700, 82, 450, 23, "$sub", { a: "r", mx: 1 }).h("{n}: why, what and when", 90, 172, 1060, 62, "$ink", { h: 144, lh: 1.1 });
    var B = [["The problem", "{why}", "warn", "$bad"], ["The solution", "{sum}", "bulb", "$pri"], ["The gain", "{benL}", "trend", "$ok"], F.ms.length ? ["The plan", "{msL}", "cal", "$acc"] : ["Next steps", "{nextL}", "cal", "$acc"]];
    B.forEach(function (a, i) { var x = 90 + (i % 2) * 540, y = 344 + Math.floor(i / 2) * 560; p.grp(function () { p.r(x, y, 520, 534, "$card", { rx: 22 }).r(x, y, 520, 12, a[3], { rx: 6 }).ic(a[2], x + 34, y + 48, 66, "#FFFFFF", { bgc: a[3] }).t(a[0], x + 120, y + 60, 370, 34, "$cink", { wt: 1, mx: 1 }).t(a[1], x + 34, y + 146, 454, 26, "$cink", { h: 356, lh: 1.44, cb: "$cpt", ps: .4 }); }); });
    p.r(90, 1486, 1060, 140, "$deep", { rx: 22 }).g(g(F, 0), 116, 1496, 120).t("{tag}", 262, 1486, 850, 34, "$ond", { wt: 1, h: 140, v: "m", lh: 1.2 }); foot(p, { l: "{src}" });
  }, and(function (F) { return !!F.why; }, has("ben", 2)));

  add("stat", "Project status", "Progress ring, phases, next steps and KPIs", ["mgt", "plan"], A4, { f: "outfit" }, function (p, F) {
    p.logo(90, 66, 66).tag("{stage}", 750, 74, 25, "$pri/12", "$pt", { a: "r", w: 400 }).h("{n}", 90, 178, 1060, 74, "$ink", { mx: 1 }).t("{now}", 90, 282, 1060, 30, "$sub", { h: 84, lh: 1.36 });
    p.r(90, 398, 480, 480, "$soft", { rx: 26 }).c("uprog", 140, 448, 380, 380, {}).r(600, 398, 550, 480, "$soft", { rx: 26 }).t("Phases", 640, 430, 470, 30, "$ink", { wt: 1 });
    var now = new Date(Date.now() + 19800000), m = now.getUTCFullYear() * 12 + now.getUTCMonth(); (F.ms.slice(0, 5)).forEach(function (q, i, L) { var a = A.mon(q[0]), z = A.mon(q[2] ? q[1] : q[0]), s = z < m ? 2 : a <= m ? 1 : 0, st = Math.min(86, 360 / L.length), y = 494 + i * st; p.grp(function () { p.e(640, y, 44, 44, s === 2 ? "$ok" : s ? "$pri" : "$card", { st: s ? "none" : "$mid", sw: 3 }); if (s === 2) p.ic("check", 650, y + 10, 24, "#FFFFFF", { sw: 3.4 }); else p.t(String(i + 1), 640, y, 44, 22, s ? "$on" : "$csub", { a: "m", h: 44, v: "m", wt: 1 }); p.t("{m" + (i + 1) + "t}", 704, y - 2, 410, 26, "$ink", { wt: 1, mx: 1 }).t("{m" + (i + 1) + "d}", 704, y + 32, 410, 21.5, "$sub", { mx: 1 }); }); });
    p.t("Next steps", 90, 940, 500, 32, "$ink", { wt: 1 }).t("{nextL}", 90, 1000, 500, 26, "$ink", { bl: "num", h: 240, ps: .5 }).t("What we measure", 660, 940, 490, 32, "$ink", { wt: 1 }).t("{kpiL}", 660, 1000, 490, 26, "$ink", { bl: "check", bc: "$pt", h: 240, ps: .5 });
    p.r(90, 1290, 1060, 280, "$deep", { rx: 26 }).g(g(F, 1), 126, 1322, 216).t("{tag}", 380, 1340, 730, 36, "$ond", { wt: 1, h: 92, lh: 1.24 }).t("{states}", 380, 1452, 730, 26, "$ond/80", { h: 74, lh: 1.36 }); foot(p, { l: "{src}" });
  }, and(has("ms", 2), has("next", 1), has("kpi", 1), function (F) { return F.prog > 0 || F.stage !== "live"; }));

  add("canv", "Project canvas", "Eight fields on one landscape page", ["mgt"], AL, { f: "sora", bg: { c1: "#F4F6FB" } }, function (p, F) {
    p.logo(70, 52, 62).h("{n}", 270, 54, 960, 48, "$ink", { mx: 1 }).tag("{stage}", 1284, 56, 23, "$pri", "$on", { a: "r", w: 400 });
    var b = function (t, q, x, y, w, h, ic, o) { p.grp(function () { p.r(x, y, w, h, (o || {}).f || "$card", { rx: 16 }).ic(ic, x + 24, y + 22, 36, (o || {}).i || "$cpt").t(t, x + 74, y + 24, w - 96, 24, (o || {}).c || "$cink", { wt: 1, mx: 1 }).t(q, x + 24, y + 76, w - 48, 21.5, (o || {}).c || "$cink", { h: h - 96, lh: 1.4, cb: (o || {}).c || "$cpt", bl: (o || {}).bl, bc: "$cpt", ps: .4 }); }); };
    b("Why", "{why}", 70, 152, 390, 330, "warn"); b("What", "{sum}", 480, 152, 390, 330, "bulb", { f: "$pri", c: "$on", i: "$on" }); b("For whom", "{who}\n\n{states}", 890, 152, 390, 330, "users"); b("What we measure", "{kpiL}", 1300, 152, 384, 330, "target", { bl: "check" });
    b("How it works", "{stepL}", 70, 502, 800, 340, "layers", { bl: "num" }); b("Who gains what", "{benL}", 890, 502, 794, 340, "trend", { bl: "dot" }); b(F.ms.length ? "Plan" : "What is needed", F.ms.length ? "{msL}" : "{needL}", 70, 862, 800, 268, "cal", { bl: "dot" }); b("Next steps", "{nextL}", 890, 862, 794, 268, "flag", { bl: "num" }); foot(p, { m: 70, y: 1180, line: 0, l: "{src}" });
  }, and(has("steps", 3), has("ben", 2), has("next", 1), has("kpi", 1)));

  add("slid", "Management slide", "Wide slide with reason, solution and three gains", ["mgt"], WD, { f: "manrope" }, function (p, F) {
    p.r(0, 0, 640, 1080, "$deep").logo(80, 70, 74, { chip: 1 }).g(g(F, 0), 130, 250, 380).h("{n}", 80, 690, 490, 60, "$ond", { h: 140, lh: 1.08 }).t("{tag}", 80, 846, 490, 28, "$ond/85", { h: 112, lh: 1.36 }).t("{by}", 80, 1006, 490, 21, "$ond/65", { mx: 1 });
    p.t("Why", 720, 84, 500, 25, "$pt", { wt: 1 }).t(F.why ? "{why}" : "{sum}", 720, 124, 1110, 34, "$ink", { wt: 1, h: 136, lh: 1.32 }); (F.ben.length ? F.ben.slice(0, 3).map(function (b, i) { return ["{b" + (i + 1) + "w}", "{b" + (i + 1) + "t}"]; }) : F.feat.slice(0, 3).map(function (b, i) { return ["{f" + (i + 1) + "t}", "{f" + (i + 1) + "d}"]; })).forEach(function (a, i) { var x = 720 + i * 376; p.grp(function () { p.r(x, 306, 358, 270, "$soft", { rx: 20 }).t("0" + (i + 1), x + 30, 328, 120, 40, "$pt", { wt: 2 }).t(a[0], x + 30, 392, 300, 27, "$ink", { wt: 1, h: 36, mx: 1 }).t(a[1], x + 30, 434, 300, 24, "$sub", { h: 126, lh: 1.36 }); }); });
    p.t("How it works", 720, 634, 600, 25, "$pt", { wt: 1 }); H.st(F, 6).forEach(function (s, i, L) { var w = 1110 / L.length, x = 720 + i * w; p.grp(function () { p.e(x, 680, 54, 54, "$pri").t(String(i + 1), x, 680, 54, 27, "$on", { a: "m", h: 54, v: "m", wt: 1 }); if (i < L.length - 1) p.l(x + 66, 707, x + w - 12, 707, "$mid", 4); p.t("{s" + (i + 1) + "t}", x, 752, w - 20, 25, "$ink", { wt: 1, h: 64, lh: 1.2 }).t("{s" + (i + 1) + "d}", x, 822, w - 20, 21, "$sub", { h: 80, lh: 1.32 }); }); });
    p.r(720, 926, 1110, 4, "$line"); [["Status", "{stage}"], [F.start ? "Period" : "For", F.start ? "{span}" : "{who}"], ["Where", "{states}"]].forEach(function (a, i) { p.t(a[0], 720 + i * 376, 950, 350, 20, "$sub").t(a[1], 720 + i * 376, 980, 350, 25, "$ink", { wt: 1, h: 62, lh: 1.2 }); });
  }, has("steps", 3));

  add("news", "Front page", "The project as a newspaper page", ["mgt", "ann"], A4, { f: "franklin", fh: "dmserif", bg: { c1: "#FBF8F1" } }, function (p, F) {
    p.r(80, 70, 1080, 4, "$ink").h("Business Innovation News", 80, 92, 1080, 78, "$ink", { a: "m", mx: 1, ls: 0 }).r(80, 190, 1080, 2, "$ink").t("{date}", 80, 204, 400, 21, "$ink", { mx: 1 }).t("Issue: {short}", 440, 204, 360, 21, "$ink", { a: "m", mx: 1 }).t("{by}", 760, 204, 400, 21, "$ink", { a: "r", mx: 1 }).r(80, 244, 1080, 2, "$ink");
    p.h("{tag}", 80, 276, 1080, 92, "$ink", { h: 210, lh: 1.04, ls: 0 }).t("{sum}", 80, 504, 1080, 28, "$ink", { h: 116, lh: 1.42, wt: 1 }).r(80, 650, 700, 470, "$pri").g(g(F, 0), 250, 690, 390).t("{n}: {stage}", 80, 1134, 700, 20, "$sub", { mx: 1 });
    p.t("Why now", 820, 650, 340, 31, "$pt", { wt: 1 }).t("{why}", 820, 698, 340, 24, "$ink", { h: 210, lh: 1.46 }).r(820, 930, 340, 2, "$ink/40").t("What is next", 820, 952, 340, 31, "$pt", { wt: 1 }).t("{nextL}", 820, 1000, 340, 23, "$ink", { bl: "dash", h: 160, lh: 1.36 });
    p.r(80, 1180, 1080, 2, "$ink").t("How it works", 80, 1202, 1080, 31, "$ink", { wt: 1 }); H.st(F, 4).forEach(function (s, i, L) { var w = 1080 / L.length, x = 80 + i * w; if (i) p.l(x - 14, 1262, x - 14, 1430, "$ink/30", 2); p.t("**{s" + (i + 1) + "t}.** {s" + (i + 1) + "d}", x, 1258, w - 30, 23, "$ink", { h: 176, lh: 1.42 }); });
    p.r(80, 1460, 1080, 180, "$pri/10").t(F.faq.length ? "{q1q}" : "{who}", 110, 1484, 1020, 28, "$ink", { wt: 1, mx: 1 }).t(F.faq.length ? "{q1a}" : "{cta}", 110, 1530, 1020, 25, "$ink", { h: 90, lh: 1.42 }); foot(p, { m: 80, lc: "$ink", c: "$ink", l: "{src}" });
  }, and(has("steps", 3), has("next", 1), function (F) { return !!F.why; }));

  add("kpis", "What we measure", "KPIs as large lines with a target", ["mgt", "plan"], A4, { f: "sora", bg: { c1: "$deep" } }, function (p, F) {
    p.logo(90, 76, 74, { chip: 1 }).g("target", 830, 60, 320).h("How we know that it works", 90, 230, 720, 74, "$ond", { h: 170, lh: 1.08 }).t("{n}", 90, 420, 1000, 32, "$at", { wt: 1, mx: 1 });
    F.kpi.slice(0, 5).forEach(function (s, i, L) { var h = Math.min(220, 830 / L.length), y = 512 + i * h; p.grp(function () { p.r(90, y, 1060, h - 24, "$ond/9", { rx: 22 }).t("0" + (i + 1), 126, y, 130, 58, "$at", { wt: 2, h: h - 24, v: "m" }).t("{k" + (i + 1) + "}", 270, y, 600, 34, "$ond", { wt: 1, h: h - 24, v: "m", lh: 1.24 }).t("Target:\n……", 900, y, 220, 26, "$ond/75", { a: "r", h: h - 24, v: "m" }); }); });
    p.t("Fill in the targets together with the state teams.", 90, 1392, 1060, 26, "$ond/75").t("{now}", 90, 1468, 1060, 30, "$ond", { h: 110, lh: 1.4 }); foot(p, { c: "$ond/75", lc: "$ond/25" });
  }, has("kpi", 2));

  // ================================================================ how it works
  add("line", "Steps from top to bottom", "Numbered line with short texts", ["how", "ret"], A4, {}, function (p, F) {
    var L = H.st(F, 6), h = 1010 / L.length; p.logo(90, 70, 66).t("How it works", 700, 88, 450, 24, "$sub", { a: "r" }).h("{n}", 90, 178, 780, 76, "$ink", { h: 94, mx: 1 }).t("{tag}", 90, 286, 760, 31, "$sub", { h: 88, lh: 1.32 }).g(g(F, 0), 900, 150, 250);
    p.l(150, 480, 150, 480 + h * (L.length - 1), "$mid", 8); L.forEach(function (s, i) { var y = 430 + i * h; p.grp(function () { p.e(98, y, 104, 104, "$pri").t(String(i + 1), 98, y, 104, 50, "$on", { a: "m", wt: 2, h: 104, v: "m" }).r(240, y - 14, 910, h - 26, "$soft", { rx: 22 }).t("{s" + (i + 1) + "t}", 276, y + 6, F.who2[i] ? 620 : 840, 34, "$ink", { wt: 1, mx: 1 }).t("{s" + (i + 1) + "d}", 276, y + 54, 840, 27, "$sub", { h: h - 104, lh: 1.34 }); if (F.who2[i]) p.tag("{s" + (i + 1) + "w}", 900, y + 4, 21, "$pri/14", "$pt", { a: "r", w: 220 }); }); });
    p.r(90, 1478, 1060, 130, "$deep", { rx: 22 }).t("{cta}", 130, 1478, 980, 33, "$ond", { a: "m", wt: 1, h: 130, v: "m", lh: 1.2 }); foot(p);
  }, has("steps", 3));

  add("zigz", "Zigzag", "Steps left and right of a line, with graphics", ["how", "ann"], A4, { f: "outfit" }, function (p, F) {
    var L = H.st(F, 5), h = 1090 / L.length; p.r(0, 0, 1240, 380, "$pri").logo(90, 66, 70, { chip: 1 }).h("{n}", 90, 172, 1060, 76, "$on", { mx: 1 }).t("{tag}", 90, 282, 1060, 31, "$on/90", { mx: 1 }).l(620, 420, 620, 420 + h * L.length - 40, "$mid", 5, { dash: "4 14", cap: "round" });
    L.forEach(function (s, i) { var y = 430 + i * h, le = i % 2 === 0, x = le ? 90 : 690; p.grp(function () { p.r(x, y, 460, h - 34, "$soft", { rx: 24 }).t("{s" + (i + 1) + "t}", x + 32, y + 24, 396, 31, "$ink", { wt: 1, h: 42, mx: 1 }).t("{s" + (i + 1) + "d}", x + 32, y + 74, 396, 26, "$sub", { h: h - 128, lh: 1.36 }).e(578, y + (h - 34) / 2 - 42, 84, 84, "$pri", { st: "#FFFFFF", sw: 7 }).t(String(i + 1), 578, y + (h - 34) / 2 - 42, 84, 38, "$on", { a: "m", wt: 2, h: 84, v: "m" }).g(g(F, i + 1), le ? 760 : 160, y + 2, Math.min(300, h - 40)); }); }); foot(p, { l: "{cta}" });
  }, has("steps", 3));

  add("flow", "Process on one slide", "Steps from left to right with arrows", ["how", "mgt"], WD, { bg: { c1: "$soft" } }, function (p, F) {
    var L = H.st(F, 6), w = 1740 / L.length, z = Math.min(230, w - 90); p.logo(90, 66, 72).h("{n}", 90, 178, 1260, 78, "$ink", { mx: 1 }).t("{tag}", 90, 286, 1260, 34, "$sub", { mx: 1 }).tag("{stage}", 1430, 80, 26, "$pri", "$on", { a: "r", w: 400 });
    L.forEach(function (s, i) { var x = 90 + i * w, cx = x + (w - 30) / 2; p.grp(function () { p.r(x, 420, w - 30, 470, "$card", { rx: 28 }).e(cx - z / 2, 452, z, z, "$pri/12").g(g(F, i), cx - z / 2 + z * .16, 452 + z * .16, z * .68).e(x + 18, 438, 58, 58, "$pri").t(String(i + 1), x + 18, 438, 58, 29, "$on", { a: "m", wt: 1, h: 58, v: "m" }).t("{s" + (i + 1) + "t}", x + 22, 452 + z + 26, w - 74, 29, "$cink", { a: "m", wt: 1, h: 72, lh: 1.18 }).t("{s" + (i + 1) + "d}", x + 22, 452 + z + 102, w - 74, 23.5, "$csub", { a: "m", h: 470 - z - 148, lh: 1.34 }); }); if (i < L.length - 1) p.p("M0 0L100 50L0 100z", [100, 100], x + w - 28, 636, 26, 38, "$acc"); });
    p.t("{cta}", 90, 946, 1200, 32, "$ink", { wt: 1, mx: 1 }).t("{by}", 1330, 952, 500, 22, "$sub", { a: "r", mx: 1 });
  }, has("steps", 3));

  add("ring", "Circle of steps", "Steps around the project name", ["how", "soc"], SQ, {}, function (p, F) {
    var L = H.st(F, 6), n = L.length, cx = 540, cy = 566, rr = 366; p.logo(56, 48, 54).t("{by}", 520, 62, 504, 20, "$sub", { a: "r", mx: 1 }).e(cx - rr, cy - rr, rr * 2, rr * 2, "none", { st: "$mid", sw: 10 }).e(cx - 200, cy - 200, 400, 400, "$pri").g(g(F, 0), cx - 78, cy - 168, 156).h("{short}", cx - 165, cy + 2, 330, 40, "$on", { a: "m", h: 92, lh: 1.08 }).t("{stage}", cx - 150, cy + 104, 300, 23, "$on/85", { a: "m", mx: 1 });
    L.forEach(function (s, i) { var a = -Math.PI / 2 + i * 2 * Math.PI / n, x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr; p.grp(function () { p.r(x - 128, y - 62, 256, 124, "$card", { rx: 20, sh: 2, st: "$line", sw: 1.5 }).e(x - 27, y - 90, 54, 54, "$acc").t(String(i + 1), x - 27, y - 90, 54, 27, "$ona", { a: "m", wt: 2, h: 54, v: "m" }).t("{s" + (i + 1) + "t}", x - 114, y - 26, 228, 24, "$cink", { a: "m", wt: 1, h: 76, v: "m", lh: 1.18 }); }); });
  }, has("steps", 4));

  add("phon", "Steps on the phone", "Each step as a small screen", ["how", "ret"], AL, { bg: { c1: "$soft" } }, function (p, F) {
    var L = H.st(F, 4), n = L.length, w = 250, sp = (1754 - 160 - n * w) / (n - 1 || 1); p.logo(80, 60, 64).h("{n}", 300, 62, 900, 54, "$ink", { mx: 1 }).t("{tag}", 80, 156, 1590, 29, "$sub", { a: "l", mx: 1 }).tag("{stage}", 1270, 66, 23, "$pri", "$on", { a: "r", w: 404 });
    L.forEach(function (s, i) { var x = 80 + i * (w + sp); p.grp(function () { var q = H.phone(p, x, 236, w, 520, {}), u = q.w; p.r(q.x, q.y + 34, u, 64, "$pri").t("{s" + (i + 1) + "t}", q.x + 14, q.y + 34, u - 28, 19, "$on", { a: "m", wt: 1, h: 64, v: "m", lh: 1.14 }).g(g(F, i), q.x + (u - 150) / 2, q.y + 118, 150).r(q.x + 18, q.y + 290, u - 36, 14, "$pri/16", { rx: 7 }).r(q.x + 18, q.y + 314, (u - 36) * .74, 14, "$pri/16", { rx: 7 }).r(q.x + 18, q.y + 350, u - 36, 46, "#FFFFFF", { rx: 12, st: "$pri/35", sw: 2 }).r(q.x + 18, q.y + 410, u - 36, 50, i === n - 1 ? "$ok" : "$acc", { rx: 14 }).ic(i === n - 1 ? "check" : "arrow", q.x + u / 2 - 14, q.y + 421, 28, "#FFFFFF", { sw: 3 }); }); if (i < n - 1) p.l(x + w + sp * .2, 500, x + w + sp * .8, 500, "$pri", 6, { ar: 1 }); p.e(x + w / 2 - 28, 780, 56, 56, "$pri").t(String(i + 1), x + w / 2 - 28, 780, 56, 28, "$on", { a: "m", wt: 1, h: 56, v: "m" }).t("{s" + (i + 1) + "t}", x - 50, 852, w + 100, 28, "$ink", { a: "m", wt: 1, h: 72, lh: 1.18 }).t("{s" + (i + 1) + "d}", x - 50, 928, w + 100, 24, "$sub", { a: "m", h: 100, lh: 1.34 }); });
    p.t("Illustration of the steps. The real screens can look different.", 80, 1090, 1590, 21, "$sub", { a: "m", mx: 1 }); foot(p, { y: 1172 });
  }, has("steps", 3));

  add("lane", "Who does what", "One lane for each person or team", ["how", "mgt"], AL, { f: "manrope" }, function (p, F) {
    var L = H.st(F, 6), W = []; L.forEach(function (s, i) { var w = F.who2[i] || "Team"; if (W.indexOf(w) < 0) W.push(w); }); var x0 = 330, cw = (1674 - x0) / L.length, y0 = 332, rh = Math.min(236, 740 / W.length); p.logo(80, 60, 64).h("{n}: who does what", 80, 152, 1594, 58, "$ink", { mx: 1 }).t("{tag}", 80, 238, 1594, 27, "$sub", { mx: 1 });
    L.forEach(function (s, i) { p.t(String(i + 1), x0 + i * cw, 296, cw, 24, "$sub", { a: "m", wt: 1 }); }); W.forEach(function (w, r) { p.r(80, y0 + r * rh, 1594, rh - 12, r % 2 ? "$soft" : "$pri/8", { rx: 16 }).r(80, y0 + r * rh, 224, rh - 12, "$pri", { rx: 16 }).t(w, 92, y0 + r * rh, 200, 28, "$on", { a: "m", wt: 1, h: rh - 12, v: "m", lh: 1.15 }); });
    var cx = function (i) { return x0 + i * cw + cw / 2; }, cy = function (i) { return y0 + W.indexOf(F.who2[i] || "Team") * rh + (rh - 12) / 2; }; L.forEach(function (s, i) { if (!i) return; p.l(cx(i - 1), cy(i - 1), cx(i), cy(i), "$acc", 5); }); L.forEach(function (s, i) { p.grp(function () { p.r(cx(i) - cw / 2 + 10, cy(i) - Math.min(62, rh / 2 - 16), cw - 20, Math.min(124, rh - 32), "$card", { rx: 16, sh: 2, st: "$acc", sw: 3 }).t("{s" + (i + 1) + "t}", cx(i) - cw / 2 + 20, cy(i) - Math.min(62, rh / 2 - 16), cw - 40, 24, "$cink", { a: "m", wt: 1, h: Math.min(124, rh - 32), v: "m", lh: 1.18 }); }); }); foot(p);
  }, function (F) { return F.steps.length >= 3 && F.who2.length >= 3; });

  add("cntr", "Counter card", "Steps on the left, do and don't on the right", ["how", "ret"], AL, {}, function (p, F) {
    p.r(0, 0, 980, 1240, "$pri").logo(80, 62, 66, { chip: 1 }).h("{n}", 80, 164, 830, 70, "$on", { mx: 1 }); var L = H.st(F, 6), h = 800 / L.length; L.forEach(function (s, i) { var y = 290 + i * h; p.grp(function () { p.e(80, y, 76, 76, "$on").t(String(i + 1), 80, y, 76, 36, "$pri", { a: "m", wt: 2, h: 76, v: "m" }).t("{s" + (i + 1) + "t}", 186, y - 4, 730, 33, "$on", { wt: 1, mx: 1 }).t("{s" + (i + 1) + "d}", 186, y + 42, 730, 25, "$on/85", { h: h - 58, lh: 1.32 }); }); }); p.t("{by}", 80, 1168, 820, 21, "$on/75", { mx: 1 });
    p.t("Do", 1050, 80, 600, 40, "$ok", { wt: 2 }).t("{doL}", 1050, 146, 630, 27, "$ink", { bl: "check", bc: "$ok", h: 330, ps: .62, lh: 1.34 }).l(1050, 520, 1680, 520, "$line", 3).t("Don't", 1050, 556, 600, 40, "$bad", { wt: 2 }).t("{dontL}", 1050, 622, 630, 27, "$ink", { bl: "x", bc: "$bad", h: 330, ps: .62, lh: 1.34 });
    p.r(1050, 990, 630, 150, "$soft", { rx: 20 }).t("{cta}", 1084, 990, 562, 29, "$ink", { wt: 1, h: 150, v: "m", lh: 1.28 });
  }, and(has("steps", 3), has("do", 2), has("dont", 1)));

  add("faqs", "Questions and answers", "The usual questions on one page", ["how", "ret"], A4, { bg: { c1: "$soft" } }, function (p, F) {
    var L = F.faq.slice(0, 5), h = Math.min(290, 1090 / L.length); p.logo(90, 70, 66).g("faqg", 900, 60, 250).h("{n}: questions and answers", 90, 176, 780, 62, "$ink", { h: 154, lh: 1.08 }); L.forEach(function (q, i) { var y = 392 + i * h; p.grp(function () { p.r(90, y, 1060, h - 26, "$card", { rx: 24 }).e(122, y + 32, 74, 74, "$pri").t("?", 122, y + 32, 74, 42, "$on", { a: "m", wt: 2, h: 74, v: "m" }).t("{q" + (i + 1) + "q}", 226, y + 30, 880, 31, "$cink", { wt: 1, h: 80, lh: 1.2 }).t("{q" + (i + 1) + "a}", 226, y + (h > 240 ? 112 : 92), 880, 27, "$csub", { h: h - (h > 240 ? 156 : 130), lh: 1.4 }); }); });
    p.t("More questions? **{ct}**", 90, 1580, 1060, 27, "$ink", { mx: 1 }); foot(p);
  }, has("faq", 2));

  add("chek", "Checklist", "What is needed, with boxes to tick", ["how", "ret"], A4, { f: "franklin" }, function (p, F) {
    p.r(60, 60, 1120, 1634, "none", { st: "$pri", sw: 6, rx: 34 }).logo(120, 116, 66).g("checklist", 890, 100, 230).h("{n}: checklist", 120, 220, 740, 62, "$ink", { h: 146, lh: 1.08 }); var y = 420, box = function (t, a, L, ic) { p.t(t, 120, y, 1000, 32, "$pt", { wt: 1 }); y += 62; L.forEach(function (s, i) { p.grp(function () { p.r(120, y, 46, 46, "none", { st: "$pri", sw: 4, rx: 10 }).t("{" + a + (i + 1) + "}", 194, y, 920, 28, "$ink", { h: 72, lh: 1.3 }); }); y += Math.min(92, 74); }); y += 34; };
    box("What you need", "n", F.need.slice(0, 5)); if (F.do.length) box("Before you start", "d", F.do.slice(0, 5)); p.r(120, 1430, 1000, 130, "$soft", { rx: 20 }).t("Name, date and signature", 150, 1512, 940, 22, "$sub").l(150, 1500, 1090, 1500, "$sub", 2); p.t("{by}", 120, 1612, 700, 21, "$sub", { mx: 1 }).t("{int}", 820, 1612, 300, 21, "$sub", { a: "r", mx: 1 });
  }, has("need", 2));
})();
