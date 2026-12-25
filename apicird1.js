/* 📄 API one-pagers, designs 1 to 13. Every call below adds one element that can be moved, rewritten, recoloured or deleted in the editor.
   {field} = figure of the open log. A sentence that needs a figure is only used if the log has it. */
(function () {
  "use strict";
  var A = window.APICIR; if (!A || A.d1) return; A.d1 = 1;
  var H = A.H = {
    foot: function (p, o) { o = o || {}; var d = p.d, wide = d.w > d.h, m = o.m || (wide ? 80 : 90), y = o.y || d.h - (wide ? 54 : 60), z = o.z || (wide ? 21 : 19.5), c = o.c || "$sub"; if (o.line !== 0) p.l(m, y - z, d.w - m, y - z, o.lc || "$line", 2); p.t(o.src || "{src}", m, y, d.w - 2 * m - 240, z, c, { mx: 1 }).t("{int}", d.w - m - 230, y, 230, z, c, { a: "r" }); },
    fast: function (D) { return D.faster ? "The usual answer time went from {osl} to {p50}." : D.t2 >= .5 ? "{t2} of the answers arrive within 2 seconds." : D.k.p90 ? "9 of 10 requests are answered within {p90}." : "Each request gets one short answer."; },
    peak: function (D) { return !D.pk ? "The system takes many requests at the same time." : D.nd > 1 ? "On an average day {pkN} requests come in during the busiest hour ({pkH})" + (D.pk.same ? ", and the failure rate does not rise." : ", {pkX} times the average hour.") : D.pk.same ? "In the busiest hour ({pkH}) {pkN} requests came in, and the failure rate did not rise." : "In the busiest hour ({pkH}) {pkN} requests came in, {pkX} times the average hour."; },
    // key figures that the log has and that are good enough to stand in front
    kp: function (D, n, skip) {
      var ok = { live: 1, req: D.sum.n > 0, t2: D.t2 >= .5, vr: D.vr >= .5, clear: D.clear >= .9, pk: !!D.pk, blk: D.sum.blk > 0, t1: D.t1 >= .5 }, L = [["live", "{live}", D.P.length === 1 ? "partner live" : "partners live"], ["req", "{req}", D.nd > 1 ? "requests in {days}" : "requests in one day"], ["t2", "{t2}", "answered within 2 seconds"], ["vr", "{vr}", "successful requests"], ["clear", "{clear}", "with a clear answer"], ["pk", "{pkN}", "requests in the busiest hour"], ["blk", "{blk}", "IMEIs blocked"], ["t1", "{t1}", "answered within 1 second"]];
      return L.filter(function (a) { return ok[a[0]] && (skip || []).indexOf(a[0]) < 0; }).slice(0, n);
    },
    // most failures are checks that worked (sold, other store, wrong model), not missing reasons
    good: function (D) { return D.sum.fail > 0 && D.gen < D.sum.fail * .4; },
    time: function (D) { return D.bands ? "p50" : "blk"; }, per: function (D) { return D.nd > 1 ? "{days}" : "one day"; }
  };
  var A4 = function (d) { return Object.assign({ w: 1240, h: 1754 }, d); }, WD = function (d) { return Object.assign({ w: 1920, h: 1080 }, d); };

  // 1 ------------------------------------------------------------------ official circular
  A.add(A4({ id: "circ", n: "Official circular", tag: "Letterhead with all partners in one table", g: ["biz", "mgt", "par"], o: { f: "franklin" }, make: function (p, D) {
    p.logo(90, 66, 60).t("{by}", 640, 70, 510, 25, "$ink", { a: "r", wt: 1 }).t("Circular", 640, 104, 510, 23, "$sub", { a: "r" }).r(90, 152, 1060, 5, "$pri");
    p.t("**Reference**  {ref}", 90, 180, 370, 21, "$sub", { cb: "$ink", mx: 1 }).t("**Date**  {date}", 450, 180, 290, 21, "$sub", { cb: "$ink", mx: 1 }).t("**To**  {to}", 740, 180, 410, 21, "$sub", { cb: "$ink", a: "r", mx: 1 });
    p.h("EMI validation now runs on new APIs in vWork", 90, 246, 1060, 58, "$ink", { h: 128 });
    p.t("**{live} partners** already send their EMI checks to the new APIs. All other partners move by **{all}**. The old APIs stop working on **{offd}**.", 90, 392, 1060, 27, "$ink", { h: 80 });
    p.t("What is better now", 90, 506, 1060, 31, "$pt", { wt: 1 });
    p.t(["**Server faults and unknown errors are fixed.** A failed request now names its exact reason, with 23 error codes instead of 12 unclear texts.", "**Answers come faster.** " + H.fast(D), "**Many requests at the same time.** EMI checks keep running in peak hours and at festivals, when far more requests come in than on a normal day.", "**IMEI status in real time.** Stock, activation and offers are checked in vWork itself."].join("\n"), 90, 556, 1060, 25, "$ink", { bl: "check", bc: "$pt", h: 276, ps: .4 });
    p.t("Partners live on the new APIs, {day}", 90, 862, 1060, 31, "$pt", { wt: 1, mx: 1 }).tb(90, 912, 1060, 470, { cols: ["rk", "n", "req", "vr", H.time(D), "grade"], z: 23, zb: 1, badge: 0 });
    p.t("What to do now", 90, 1418, 1060, 31, "$pt", { wt: 1 });
    p.t("Look up requests in vWork: EMI Mgmt, EMI configuration, EMI log.\nReport a problem with the IMEI, the time and the traceId of the request.\nPlan no partner launch or offer on the old APIs any more.", 90, 1468, 1060, 25, "$ink", { bl: "num", h: 130, ps: .28 }).t("Questions: **{ct}**", 90, 1622, 1060, 25, "$ink");
    H.foot(p);
  } }));

  // 2 ------------------------------------------------------------------ executive summary
  A.add(A4({ id: "exec", n: "Executive summary", tag: "Dark header with key figures, one page for management", g: ["mgt"], o: { f: "manrope" }, make: function (p, D) {
    var K = H.kp(D, 4), w = 1060 / K.length; p.r(0, 0, 1240, 640, "$deep").logo(90, 62, 72, { chip: true }).t("Executive summary", 700, 78, 450, 25, "$ond/80", { a: "r" });
    p.h("The new EMI APIs answer faster, name every error and are ready for peak load", 90, 196, 1000, 62, "$ond", { h: 215 }).r(90, 452, 1060, 2, "$ond/25");
    K.forEach(function (a, i) { p.grp(function () { p.t(a[1], 90 + i * w, 486, w - 40, 52, "$ond", { wt: 2, mx: 1 }).t(a[2], 90 + i * w, 552, w - 24, 23, "$ond/75", { h: 60 }); }); });
    p.t("What has changed", 90, 700, 500, 32, "$ink", { wt: 1 });
    [["shield", "Server faults are fixed", "The checks run in vWork itself. The faults of the old server are gone."], ["find", "Every error has a name", "23 error codes instead of 12 unclear texts. Each request has a traceId."], ["bolt", "Faster at the counter", H.fast(D)], ["layers", "Ready for festivals", "Many requests are handled at the same time, far above a normal day."]].forEach(function (a, i) { var y = 768 + i * 156; p.grp(function () { p.ic(a[0], 90, y, 58, "$pri", { bgc: "$pri/12" }).t(a[1], 170, y - 2, 420, 27, "$ink", { wt: 1, mx: 1 }).t(a[2], 170, y + 36, 420, 23, "$sub", { h: 96 }); }); });
    p.t("Requests per partner, {day}", 660, 700, 490, 32, "$ink", { wt: 1, mx: 1 }).c("bars", 660, 762, 490, 620, { m: "req", z: 23 });
    p.r(90, 1430, 1060, 190, "$soft", { rx: 18 }).g("road", 116, 1448, 150).t("Next steps", 296, 1462, 820, 28, "$ink", { wt: 1 }).t("All other partners move to the new APIs by **{all}**.\nThe old APIs stop working on **{offd}**.", 296, 1508, 820, 26, "$ink", { h: 90, ps: .2 });
    H.foot(p);
  } }));

  // 3 ------------------------------------------------------------------ before and now
  A.add(A4({ id: "befo", n: "Before and now", tag: "Old and new side by side, six points", g: ["biz", "mgt"], o: { f: "outfit" }, make: function (p, D) {
    p.logo(90, 70, 58).t("API migration", 700, 84, 450, 24, "$sub", { a: "r" }); p.h("What the new APIs do better", 90, 172, 1060, 72, "$ink", { mx: 1 }).t("The checks behind every EMI sale have moved from the old SOAP APIs to new JSON APIs in vWork.", 90, 270, 1060, 28, "$sub", { h: 80 });
    p.r(738, 366, 412, 896, "$pri", { rx: 22 }).t("Old APIs", 350, 394, 350, 30, "$sub", { wt: 1 }).t("New APIs", 772, 394, 350, 30, "$on", { wt: 1 });
    [["Server", "Server faults stopped EMI checks", "Faults fixed, checks run in vWork itself"], ["Errors", "12 texts, some without a clear reason", "23 error codes, one for each reason"], ["Speed", D.old != null ? "Usual answer after {osl}" : "Slow answers when many stores sent requests", D.faster ? "Usual answer after {p50}" : D.t2 >= .5 ? "{t2} of the answers within 2 seconds" : "One short answer per request"], ["Load", "Peak hours and festivals caused trouble", "Handles many requests at the same time"], ["Tracing", "No reference number", "A traceId in every answer"], ["Partner effort", "State code needed, two meanings of “success”", "No state code, one answer format"]].forEach(function (r, i) {
      var y = 462 + i * 131; p.l(90, y, 706, y, "$line", 2).l(772, y, 1118, y, "$on/28", 2).t(r[0], 90, y + 14, 240, 28, "$ink", { wt: 1, h: 103, v: "m", lh: 1.2 }).t(r[1], 350, y + 14, 352, 27, "$sub", { h: 103, v: "m", lh: 1.26 }).t(r[2], 772, y + 14, 352, 27, "$on", { wt: 1, h: 103, v: "m", lh: 1.26 });
    });
    p.t("{live} partners are live on the new APIs", 90, 1318, 1060, 32, "$ink", { wt: 1, mx: 1 }).nm(90, 1376, 1060, 236, { st: "grid", cols2: 3, z: 25 }); H.foot(p);
  } }));

  // 4 ------------------------------------------------------------------ scorecard
  A.add(A4({ id: "score", n: "Partner scorecard", tag: "Top three and the full ranking", g: ["par", "mgt"], o: { f: "sora", bg: { c1: "#F2F4FB" } }, make: function (p, D) {
    p.logo(90, 58, 74).tag("{day}", 750, 76, 22, "$pri/12", "$pt", { a: "r", w: 400 });
    p.h("How the partners perform on the new APIs", 90, 172, 1060, 60, "$ink", { h: 132 }).t("{live} partners are live. The final score counts blocked IMEIs, few failures, volume and few repeat calls.", 90, 316, 1060, 26, "$sub", { h: 76 });
    D.S.slice(0, 3).forEach(function (q, i) { var x = 90 + i * 360, n = i + 1; p.grp(function () { p.r(x, 424, 340, 232, i ? "$card" : "$pri", { rx: 20 }).t(["Rank 1", "Rank 2", "Rank 3"][i], x + 28, 450, 280, 23, i ? "$csub" : "$on/80").t("{top" + n + "}", x + 28, 488, 290, 31, i ? "$cink" : "$on", { wt: 1, mx: 1 }).t("{top" + n + "s}", x + 28, 540, 180, 66, i ? "$cpt" : "$on", { wt: 2, mx: 1, lh: 1 }).t("points", x + 212, 578, 110, 24, i ? "$csub" : "$on/80"); }); });
    p.r(90, 684, 1060, 872, "$card", { rx: 20 }).tb(116, 706, 1008, 828, { cols: ["rk", "n", "score", "vr", "br", "req", "grade"], bars: ["vr", "score"], z: 23, hd: "line", on: 1, bold: "score", rmax: 3.4 });
    p.t("Success = successful requests of all answered requests. Blocking success = blocked IMEIs of all IMEIs a partner tried to block.", 90, 1590, 1060, 21, "$sub", { h: 62 }); H.foot(p);
  } }));

  // 5 ------------------------------------------------------------------ peak hours
  A.add(WD({ id: "peak", n: "Peak hours", tag: "Requests by hour, large and calm", g: ["load", "mgt"], o: { f: "franklin" }, make: function (p, D) {
    p.logo(80, 62, 60).t("API performance, {day}", 1240, 78, 600, 25, "$sub", { a: "r" }); p.h("The new APIs carry the busiest hours", 80, 172, 560, 66, "$ink", { h: 225 });
    p.t("Many stores send EMI checks at the same time in the evening, on weekends and at festivals. The new system handles these requests side by side.", 80, 420, 540, 28, "$sub", { h: 200 });
    var y = 650; [["{pkN}", D.nd > 1 ? "requests in the busiest hour, per day" : "requests in the busiest hour"], D.pk ? ["{pkX} ×", "the average hour"] : null, D.pk && D.pk.same ? ["{pkF}", "failed in that hour, {pkR} in the others"] : D.pk ? ["{pkV}", "successful in that hour"] : null].filter(function (a) { return a && D.pk; }).forEach(function (a, i) { p.t(a[0], 80, y + i * 82, 230, 46, "$pt", { wt: 2, mx: 1, a: "l" }).t(a[1], 320, y + 6 + i * 82, 320, 25, "$ink", { h: 62, lh: 1.2 }); });
    p.c("hours", 720, 168, 1120, 640, { z: 25 }); p.l(80, 906, 1840, 906, "$line", 2).t("Live partners", 80, 930, 230, 25, "$ink", { wt: 1 }).t("{names}", 300, 930, 1540, 25, "$sub", { h: 68, lh: 1.3 }); H.foot(p, { line: 0 });
  } }));

  // 6 ------------------------------------------------------------------ problem and solution
  A.add(A4({ id: "fixd", n: "Problem and solution", tag: "Five old problems, five answers", g: ["biz", "mgt"], o: { f: "archivo" }, make: function (p, D) {
    p.logo(90, 70, 58).t("{date}", 700, 84, 450, 24, "$sub", { a: "r" }); p.h("Five problems of the old APIs are solved", 90, 172, 1060, 64, "$ink", { h: 140 }).t("Problem before", 90, 338, 440, 25, "$sub", { wt: 1 }).t("With the new APIs", 652, 338, 498, 25, "$pt", { wt: 1 });
    [["Server faults stopped the EMI check", "Faults fixed", "The checks run in vWork itself, on the current system.", "server"], ["Errors without a reason", "Every error has a name", "23 error codes tell the store and the partner what is wrong.", "find"], ["Slow answers in busy hours", "Faster answers", H.fast(D), "bolt"], ["Trouble at festivals and peak hours", "Built for many requests", H.peak(D), "chart"], ["A failed case could not be traced", "Every request has a number", "vivo IT finds a single request with its traceId.", "link"]].forEach(function (r, i) {
      var y = 384 + i * 186; p.grp(function () { p.r(90, y, 440, 164, "none", { st: "$line", sw: 2, rx: 16 }).ic("x", 116, y + 60, 44, "$bad", { sw: 2.6 }).t(r[0], 184, y + 20, 326, 27, "$ink", { h: 124, v: "m", lh: 1.25 }); }); p.l(546, y + 82, 638, y + 82, "$pri", 5, { ar: 1 });
      p.grp(function () { p.r(652, y, 498, 164, "$soft", { rx: 16 }).ic(r[3], 676, y + 24, 56, "$on", { bgc: "$pri" }).t(r[1], 752, y + 22, 380, 27, "$ink", { wt: 1, mx: 1 }).t(r[2], 752, y + 62, 380, 23, "$sub", { h: 92, lh: 1.3 }); });
    });
    p.t("Live on the new APIs", 90, 1344, 1060, 28, "$ink", { wt: 1 }).nm(90, 1396, 1060, 224, { st: "chips", z: 24 }); H.foot(p);
  } }));

  // 7 ------------------------------------------------------------------ response time, dark
  A.add(WD({ id: "speed", n: "Response time", tag: "Dark, one large figure and every partner", g: ["mgt", "load", "par"], o: { f: "manrope", bg: { c1: "$deep" } }, make: function (p, D) {
    var t = D.t2 >= .5; p.logo(80, 60, 72, { chip: true }).t("Response time, {day}", 1240, 80, 600, 25, "$sub", { a: "r" });
    p.h(t ? "{t2}" : D.vr >= .5 ? "{vr}" : "{live}", 80, 210, 800, 214, "$ink", { mx: 1, lh: 1, ls: -8 }).h(t ? "of the EMI checks are answered within 2 seconds" : D.vr >= .5 ? "of the EMI checks are successful" : "partners check EMIs on the new APIs", 80, 446, 760, 48, "$ink", { h: 112, wt: 1, ls: 0 });
    p.t("The new APIs answer much faster than the old ones, also when many stores send requests at the same time.", 80, 582, 720, 29, "$sub", { h: 120 }); p.c("time", 80, 736, 790, 190, { z: 24 });
    p.r(960, 178, 880, 762, "$card/8", { rx: 24 }).t("Answer time per partner", 1000, 208, 800, 30, "$ink", { wt: 1 }).tb(1000, 262, 800, 656, { cols: D.bands ? ["n", "req", "p50", "p90"] : ["n", "req", "vr"], sort: "req", hd: "line", z: 26, bold: "p50" }); H.foot(p);
  } }));

  // 8 ------------------------------------------------------------------ what each side gains
  A.add(A4({ id: "gain", n: "What each side gains", tag: "Customer, store, partner and vivo", g: ["biz", "mgt"], o: { f: "outfit", bg: { c1: "#F5F6FB" } }, make: function (p, D) {
    p.logo(90, 58, 74).t("New EMI APIs", 700, 84, 450, 24, "$sub", { a: "r" }); p.h("A better EMI check helps everybody", 90, 170, 1060, 66, "$ink", { mx: 1 }).t("Customer, store, finance partner and vivo all use the same check. This is what the new APIs change for them.", 90, 264, 1060, 27, "$sub", { h: 78 });
    [["bag", "Customer", ["Shorter wait at the counter", "A clear answer if the EMI is not possible", "The right offer for the phone"]], ["store", "Store", ["The screen says why a check failed", "Checks also run on busy days", "Stock and activation status in real time"]], ["bank", "Finance partner", ["One format for all requests", "23 error codes to work with", "No state code any more"]], ["shield", "vivo", ["Fewer EMI sales lost to system faults", "Every request can be traced", "Ready for new partners and offers"]]].forEach(function (c, i) {
      var x = 90 + (i % 2) * 540, y = 372 + Math.floor(i / 2) * 470; p.grp(function () { p.r(x, y, 520, 446, "$card", { rx: 22 }).g(c[0], x + 24, y + 24, 142, { on: 1 }).t(c[1], x + 190, y + 74, 306, 36, "$cink", { wt: 1, mx: 1 }).t(c[2].join("\n"), x + 32, y + 192, 462, 29, "$cink", { bl: "check", bc: "$cpt", h: 236, ps: .5, lh: 1.26 }); });
    });
    p.t("Live partners, {day}", 90, 1346, 1060, 28, "$ink", { wt: 1, mx: 1 }).nm(90, 1396, 1060, 220, { st: "chips", z: 24, on: 0 }); H.foot(p);
  } }));

  // 9 ------------------------------------------------------------------ roadmap
  A.add(WD({ id: "road", n: "Migration roadmap", tag: "Five steps with dates", g: ["biz", "mgt"], o: { f: "franklin" }, make: function (p, D) {
    p.logo(80, 62, 60).t("{by}", 1240, 78, 600, 25, "$sub", { a: "r" }); p.h("The way to the new APIs", 80, 168, 1100, 78, "$ink", { mx: 1 }).t("Partners move one after the other. Each one tests first and goes live only after the business and the technical approval.", 80, 272, 1180, 29, "$sub", { h: 84 }).g("road", 1560, 140, 250);
    p.r(80, 540, 1760, 10, "$line", { rx: 5 }).r(80, 540, 1008, 10, "$pri", { rx: 5 });
    [["Done", "New APIs in vWork", "JSON format, 23 error codes, a traceId for each request"], ["Done", "Tests with partners", "Block, release and error cases with test IMEIs"], ["{date}", "{live} partners live", "EMI checks run on the new APIs every day"], ["{all}", "All partners live", "Each remaining partner has its own go-live date"], ["{offd}", "Old APIs off", "The old SOAP APIs do not answer any more"]].forEach(function (s, i) {
      var x = 80 + i * 360, on = i < 3; p.t(s[0], x, 468, 330, 27, on ? "$pt" : "$sub", { wt: 1, mx: 1 }); p.grp(function () { p.e(x, 518, 54, 54, on ? "$pri" : "$bg", { st: on ? "$pri" : "$grey", sw: 5 }); if (on) p.ic("check", x + 13, 531, 28, "$on", { sw: 3.4 }); else p.t(String(i + 1), x, 531, 54, 27, "$sub", { a: "m", wt: 1 }); }); p.t(s[1], x, 602, 330, 32, "$ink", { wt: 1, h: 76, lh: 1.2 }).t(s[2], x, 656, 318, 26, "$sub", { h: 140, lh: 1.32 });
    });
    p.r(80, 840, 1760, 132, "$soft", { rx: 18 }).t("Already live", 112, 852, 240, 28, "$ink", { wt: 1, h: 108, v: "m" }).t("{names}", 330, 852, 1480, 27, "$ink", { h: 108, v: "m", lh: 1.36 }); H.foot(p, { line: 0 });
  } }));

  // 10 ----------------------------------------------------------------- partner wall
  A.add(WD({ id: "wall", n: "Partner wall", tag: "One card for each live partner", g: ["par", "biz"], o: { f: "sora", bg: { c1: "#F2F4FB" } }, make: function (p, D) {
    p.r(0, 0, 560, 1080, "$pri").logo(70, 66, 74, { chip: true }).h("{live}", 70, 292, 440, 230, "$on", { mx: 1, lh: 1, ls: -8 }).h("partners are live on the new EMI APIs", 70, 540, 430, 46, "$on", { h: 160, ls: 0, wt: 1 });
    p.t("{req} requests, {day}. " + (D.t2 >= .5 ? "{t2} answered within 2 seconds." : ""), 70, 730, 430, 27, "$on/85", { h: 130 }).t("{int}", 70, 1006, 430, 21, "$on/70");
    p.nm(620, 80, 1220, 880, { st: "cards", z: 30, gp: 22, cols2: D.P.length > 16 ? 4 : 3, rmax: 210 }).t("Success = successful requests of all answered requests. {src}", 620, 988, 1220, 21, "$sub", { h: 62, lh: 1.32 });
  } }));

  // 11 ----------------------------------------------------------------- dashboard
  A.add(WD({ id: "dash", n: "Performance dashboard", tag: "Six panels with the figures of the log", g: ["mgt", "par", "load"], o: { f: "manrope", bg: { c1: "#EDF0F8" } }, make: function (p, D) {
    var K = H.kp(D, 5), w = (1800 - 20 * (K.length - 1)) / K.length; p.logo(60, 32, 74).t("New EMI APIs, performance", 262, 48, 900, 38, "$ink", { wt: 1, mx: 1 }).t("{day}", 1260, 58, 600, 27, "$sub", { a: "r" });
    K.forEach(function (a, i) { var x = 60 + i * (w + 20); p.grp(function () { p.r(x, 126, w, 150, i ? "$card" : "$pri", { rx: 18 }).t(a[1], x + 26, 146, w - 50, 50, i ? "$cink" : "$on", { wt: 2, mx: 1 }).t(a[2], x + 26, 216, w - 50, 24, i ? "$csub" : "$on/85", { mx: 1 }); }); });
    p.r(60, 298, 1080, 356, "$card", { rx: 18 }).t("Requests by hour", 88, 316, 1000, 26, "$cink", { wt: 1 }).c("hours", 88, 356, 1024, 278, { z: 20, on: 1 });
    p.r(1160, 298, 700, 356, "$card", { rx: 18 }).t("Response time", 1188, 316, 640, 26, "$cink", { wt: 1 }).c("time", 1188, 372, 644, 176, { z: 21, on: 1 }).t(D.t2 >= .5 ? "{t2} of the answers come within 2 seconds." : "", 1188, 560, 644, 27, "$cink", { h: 72, wt: 1 });
    p.r(60, 676, 1080, 330, "$card", { rx: 18 }).t("Partners by requests", 88, 694, 1000, 26, "$cink", { wt: 1 }).c("share", 88, 740, 1024, 246, { z: 24, on: 1 });
    p.r(1160, 676, 700, 330, "$card", { rx: 18 }).t("Highest score", 1188, 694, 640, 26, "$cink", { wt: 1 }).tb(1188, 734, 644, 258, { cols: ["rk", "n", "vr", "score"], n: 6, hd: "line", z: 22, on: 1, bold: "score", badge: 0 }); H.foot(p, { line: 0, y: 1032, m: 60, z: 20 });
  } }));

  // 12 ----------------------------------------------------------------- questions and answers
  A.add(A4({ id: "faq", n: "Questions and answers", tag: "Seven short answers for the business team", g: ["biz"], o: { f: "franklin" }, make: function (p, D) {
    p.r(0, 0, 1240, 306, "$soft").logo(90, 46, 74).h("New EMI APIs: questions and answers", 90, 150, 800, 56, "$ink", { h: 122 }).g("question", 912, 38, 236);
    [["What has changed?", "Partners send EMI checks to new APIs in vWork. The old APIs in the IMEI Query System are being switched off."], ["Why did vivo change?", "The old APIs had server faults and errors without a reason, and they were slow when many stores sent requests."], ["What does the store notice?", "The answer comes faster. A failed check says why, for example that the IMEI belongs to another store."], ["Which partners are live?", "{namesA}."], ["What about the other partners?", "They move by {all}. The old APIs stop working on {offd}."], ["Can the new APIs take festival load?", "Yes, they are made for many requests at the same time. " + H.peak(D)], ["How do I follow up a failed EMI?", "Open the EMI log in vWork and search with the IMEI. Send vivo IT the traceId of the request."]].forEach(function (q, i) {
      var y = 350 + i * 176; p.grp(function () { p.t(String(i + 1), 90, y, 60, 44, "$pt", { wt: 2, lh: 1 }).t(q[0], 168, y, 982, 30, "$ink", { wt: 1, mx: 1 }).t(q[1], 168, y + 44, 982, 25.5, "$sub", { h: 104, lh: 1.36 }); }); if (i < 6) p.l(168, y + 152, 1150, y + 152, "$line", 2);
    });
    p.t("More questions: **{ct}**", 90, 1604, 1060, 25, "$ink"); H.foot(p);
  } }));

  // 13 ----------------------------------------------------------------- festival readiness
  A.add(A4({ id: "fest", n: "Festival readiness", tag: "Festive rush, busiest hour and a checklist", g: ["load", "biz"], o: { th: "fest", f: "outfit" }, make: function (p, D) {
    p.r(0, 0, 1240, 540, "$deep").logo(90, 60, 72, { chip: true }).g("rush", 760, 96, 400).h("Ready for the festival rush", 90, 190, 640, 76, "$ond", { h: 170 }).t("On festival days far more EMI requests come in than on a normal day. The new APIs handle many requests at the same time, so EMI checks keep running.", 90, 372, 620, 26, "$ond/85", { h: 142 });
    p.t(D.pk ? "The load of {day}, by hour" : "Partners by requests", 90, 584, 1060, 31, "$ink", { wt: 1, mx: 1 }).c(D.pk ? "hours" : "bars", 90, 636, 1060, 330, { z: 23, c: "$acc" }).t(H.peak(D), 90, 984, 1060, 26, "$ink", { h: 76 });
    p.t("Checklist before the sale starts", 90, 1078, 1060, 31, "$ink", { wt: 1 });
    ["All partners of the sale are on the new APIs", "New models and offers are set up in vWork", "Block and release are tested with every partner", "The EMI log is watched in the busiest hours", "vivo IT, BI and partner contacts are known", "Old APIs are not used for the sale"].forEach(function (t, i) { var x = 90 + (i % 2) * 540, y = 1136 + Math.floor(i / 2) * 84; p.grp(function () { p.r(x, y, 36, 36, "none", { st: "$pri", sw: 3.4, rx: 8 }).t(t, x + 56, y - 2, 458, 25, "$ink", { h: 70, lh: 1.28 }); }); });
    p.t("Live partners", 90, 1410, 1060, 28, "$ink", { wt: 1 }).nm(90, 1458, 1060, 168, { st: "chips", z: 23 }); H.foot(p);
  } }));
})();
