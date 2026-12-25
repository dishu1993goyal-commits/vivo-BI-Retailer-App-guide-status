/* 📄 API one-pagers, designs 14 to 26 (see apicird1.js) */
(function () {
  "use strict";
  var A = window.APICIR; if (!A || A.d2) return; A.d2 = 1;
  var H = A.H, A4 = function (d) { return Object.assign({ w: 1240, h: 1754 }, d); }, WD = function (d) { return Object.assign({ w: 1920, h: 1080 }, d); };

  // 14 ----------------------------------------------------------------- one EMI check, step by step
  A.add(WD({ id: "flow", n: "One EMI check, step by step", tag: "From the store to vWork and back", g: ["biz", "par"], o: { f: "outfit" }, make: function (p, D) {
    p.logo(80, 60, 60).t("New EMI APIs", 1240, 76, 600, 25, "$sub", { a: "r" }); p.h("How one EMI check works now", 80, 160, 1300, 74, "$ink", { mx: 1 }).t("The store scans the IMEI once. vWork checks everything in one go and answers with a clear result.", 80, 256, 1500, 29, "$sub", { mx: 1 });
    [["imei", "Store scans the IMEI", "In the app or POS machine of the partner"], ["code", "Partner sends the request", "Short JSON message with a signature"], ["server", "vWork checks", "Model, permission, stock, activation, offers"], ["lock", "IMEI is blocked", "In real time, for this one partner"], ["approved", "Clear answer", "Success, or the exact reason, with a traceId"]].forEach(function (s, i) {
      var x = 80 + i * 360; p.grp(function () { p.r(x, 344, 304, 396, i === 2 ? "$pri/10" : "$soft", { rx: 22 }).g(s[0], x + 72, 364, 160).t(s[1], x + 20, 542, 264, 28, "$ink", { a: "m", wt: 1, h: 70, lh: 1.2 }).t(s[2], x + 22, 618, 260, 24, "$sub", { a: "m", h: 104, lh: 1.32 }); }); if (i < 4) p.l(x + 310, 542, x + 354, 542, "$pri", 5, { ar: 1 });
    });
    p.r(80, 780, 1760, 118, "$deep", { rx: 18 }); H.kp(D, 4).forEach(function (a, i) { p.t(a[1], 112 + i * 436, 800, 400, 42, "$ond", { wt: 2, mx: 1 }).t(a[2], 112 + i * 436, 852, 410, 24, "$ond/80", { mx: 1 }); });
    p.t("Live partners", 80, 924, 230, 25, "$ink", { wt: 1 }).t("{names}", 300, 924, 1540, 25, "$sub", { h: 68, lh: 1.3 }); H.foot(p, { line: 0 });
  } }));

  // 15 ----------------------------------------------------------------- errors with a name
  A.add(A4({ id: "errs", n: "Errors with a name", tag: "Old answer, new answer and the reasons in the log", g: ["biz", "par"], o: { f: "franklin" }, make: function (p, D) {
    p.logo(90, 70, 58).t("{day}", 700, 84, 450, 24, "$sub", { a: "r" }); p.h("A failed EMI check now says why", 90, 168, 1060, 66, "$ink", { mx: 1 }).t("The old APIs often returned a general error. Nobody could tell if the server, the phone or the store was the reason. The new APIs name each reason with its own code.", 90, 262, 1060, 27, "$sub", { h: 116 });
    p.grp(function () { p.r(90, 404, 510, 250, "none", { st: "$line", sw: 2.5, rx: 18 }).t("Answer before", 118, 426, 450, 24, "$sub", { wt: 1 }).t("Status: 0\nGet Data Error", 118, 474, 454, 30, "$ink", { f: "plex", ps: .3, h: 90 }).t("What went wrong? Unknown.", 118, 594, 454, 25, "$bad", { wt: 1 }); });
    p.grp(function () { p.r(640, 404, 510, 250, "$pri", { rx: 18 }).t("Answer now", 668, 426, 450, 24, "$on/85", { wt: 1 }).t("IMEI_NOT_BELONG_DEALER\ntraceId: 7f3a…", 668, 474, 454, 29, "$on", { f: "plex", ps: .3, h: 90 }).t("The IMEI belongs to another store.", 668, 594, 454, 25, "$on", { wt: 1 }); });
    p.t("Why requests failed, {day}", 90, 704, 1060, 31, "$ink", { wt: 1, mx: 1 }).c("reasons", 90, 760, 1060, 452, { n: 6, z: 24 });
    p.t(D.clear >= .9 ? "**{clear}** of all requests got a clear answer: success, or a failure with its reason." + (H.good(D) ? " Most failures are correct checks, for example an IMEI that is already sold." : "") : (H.good(D) ? "Most failures are correct checks, for example an IMEI that is already sold. " : "") + "The error code tells the store and the partner what to do next.", 90, 1226, 1060, 26, "$ink", { h: 80 });
    p.t("Live partners", 90, 1338, 1060, 28, "$ink", { wt: 1 }).nm(90, 1388, 1060, 232, { st: "chips", z: 24 }); H.foot(p);
  } }));

  // 16 ----------------------------------------------------------------- letter to management
  A.add(A4({ id: "lett", n: "Letter to management", tag: "Plain letter with a small table", g: ["mgt"], o: { f: "franklin" }, make: function (p, D) {
    p.logo(90, 74, 56).t("{by}\n{date}", 640, 74, 510, 24, "$sub", { a: "r", ps: .1 }).l(90, 168, 1150, 168, "$line", 2);
    p.t("To: Management, vivo India", 90, 208, 1060, 25, "$ink").h("Status of the API migration for EMI validation", 90, 268, 1060, 42, "$ink", { mx: 1, ls: 0 });
    p.t(["Dear management team,", "**{live} finance and POS partners** now run their EMI checks on the new APIs in vWork: {namesA}. All other partners follow by **{all}**. The old APIs stop working on **{offd}**.", "The old APIs had server faults and errors without a reason. Both are fixed. " + H.fast(D) + " " + (D.clear >= .9 ? "{clear} of the requests got a clear answer." : "23 error codes name the reason of a failure."), "The new system handles many requests at the same time. This matters most in peak hours and at festivals, when far more requests come in than on a normal day. " + H.peak(D)].join("\n"), 90, 350, 1060, 27.2, "$ink", { h: 510, ps: .56, lh: 1.43 });
    p.t("Performance of the live partners, {day}", 90, 894, 1060, 27, "$ink", { wt: 1, mx: 1 }).tb(90, 940, 1060, 430, { cols: ["n", "req", "vr", H.time(D), "blk"], sort: "req", hd: "line", z: 22 });
    p.t("**Next steps:** we agree a go-live date with each remaining partner, test with test IMEIs and watch the first live requests together with vivo IT.\nWe will report again when all partners are live.", 90, 1398, 1060, 26, "$ink", { h: 156, ps: .5 }).t("Regards,\n**{ct}**", 90, 1566, 700, 26, "$ink", { ps: .15 }); H.foot(p);
  } }));

  // 17 ----------------------------------------------------------------- stability report
  A.add(A4({ id: "stab", n: "Stability report", tag: "Success in every hour, missing answers per partner", g: ["mgt", "load", "par"], o: { f: "manrope" }, make: function (p, D) {
    var nr = D.sum.nores; p.r(0, 0, 26, 1754, "$pri").logo(90, 70, 58).t("Stability report, {day}", 640, 84, 510, 24, "$sub", { a: "r" });
    p.h(D.pk && D.pk.same ? "Stable through the whole day, also in the busiest hour" : "Stability of the new EMI APIs", 90, 168, 1060, 60, "$ink", { h: 134 });
    H.kp(D, 3, ["live", "t1", "blk"]).forEach(function (a, i) { var x = 90 + i * 360; p.grp(function () { p.r(x, 332, 340, 156, "$soft", { rx: 16 }).t(a[1], x + 24, 352, 296, 48, "$pt", { wt: 2, mx: 1 }).t(a[2], x + 24, 418, 296, 23, "$sub", { h: 60, lh: 1.22 }); }); });
    p.t("Share of successful requests in each hour", 90, 538, 1060, 29, "$ink", { wt: 1 }).c("steady", 90, 590, 1060, 370, { z: 22 }).t("Answers of every partner", 90, 1000, 1060, 29, "$ink", { wt: 1 });
    p.tb(90, 1048, 1060, 440, { cols: ["n", "req", "ok", "vr", "p90"].filter(function (c) { return c !== "p90" || D.bands; }), sort: "req", zb: 1, z: 22 });
    p.t([nr === 0 ? "No request stayed without an answer." : "{nores} of {req} requests stayed without an answer.", "Server faults of the old system are fixed. The checks run in vWork itself.", H.good(D) ? "Failed requests are mostly correct checks, for example phones that are already sold." : "23 error codes name the reason of a failed request."].join("\n"), 90, 1512, 1060, 25, "$ink", { bl: "check", bc: "$pt", h: 124, ps: .22 }); H.foot(p);
  } }));

  // 18 ----------------------------------------------------------------- one number
  A.add(A4({ id: "onen", n: "One number", tag: "Poster in one colour", g: ["news", "mgt"], o: { f: "archivo", bg: { c1: "$pri" } }, make: function (p, D) {
    var t = D.t2 >= .7 ? ["{t2}", "of the EMI checks are answered within 2 seconds"] : D.vr >= .7 ? ["{vr}", "of the EMI checks are successful"] : ["{live}", "partners check EMIs on the new APIs"]; p.logo(90, 84, 80, { chip: true }).h(t[0], 82, 360, 1076, 400, "$ink", { mx: 1, lh: 1, ls: -14 }).h(t[1], 90, 800, 1000, 74, "$ink", { h: 246, ls: -1 });
    p.t("The new EMI APIs of vivo are live. Server faults are fixed, every error names its reason, and the system is ready for peak hours and festivals.", 90, 1080, 1000, 32, "$ink/88", { h: 180, lh: 1.42 }).l(90, 1306, 1150, 1306, "$ink/35", 2).t("Live partners", 90, 1336, 1060, 27, "$ink", { wt: 1 }).t("{names}", 90, 1386, 1060, 28, "$ink", { h: 200, lh: 1.46 }); H.foot(p, { line: 0, c: "$ink/75" });
  } }));

  // 19 ----------------------------------------------------------------- comparison matrix, landscape
  A.add({ id: "matr", n: "Comparison matrix", tag: "A4 landscape, nine columns for each partner", g: ["par", "mgt"], w: 1754, h: 1240, o: { f: "franklin" }, make: function (p, D) {
    p.logo(80, 60, 56).t("{day}", 1074, 74, 600, 25, "$sub", { a: "r" }).h("Partner comparison on the new EMI APIs", 80, 146, 1594, 56, "$ink", { mx: 1 });
    p.tb(80, 240, 1594, 792, { cols: ["rk", "n", "req", "share", "vr", "blk", "br", D.bands ? "p50" : "need", "score", "grade"], bars: ["share", "vr", "br"], z: 24, zb: 1, bold: "score", rmax: 2.95 });
    p.t("**How to read it:** Success is the share of successful requests. Blocking success is the share of blocked IMEIs among all IMEIs a partner tried to block. The score counts blocking, few failures, volume and few repeat calls (100 is best).", 80, 1056, 1594, 23, "$sub", { h: 72, cb: "$ink" }); H.foot(p, { m: 80 });
  } });

  // 20 ----------------------------------------------------------------- who does what
  A.add(A4({ id: "role", n: "Who does what now", tag: "Tasks and dates for each team", g: ["biz"], o: { f: "outfit" }, make: function (p, D) {
    p.r(0, 0, 1240, 330, "$pri").logo(90, 62, 68, { chip: true }).t("{date}", 700, 78, 450, 25, "$on/85", { a: "r" }).h("New EMI APIs: who does what now", 90, 192, 1060, 62, "$on", { mx: 1 });
    [["team", "BI team", "Answers questions of the partners, agrees the go-live dates and watches the EMI log in vWork."], ["approved", "Affordability team", "Gives the business approval for each partner and informs the partner's management."], ["server", "vivo IT", "Sets up partner accounts and model permissions, watches the servers on each go-live day."], ["bank", "Finance and POS partners", "Build and test block, release and error cases. Go live by {all}."], ["store", "State teams and stores", "Report a failed check with the IMEI, the time and a photo of the message."]].forEach(function (r, i) {
      var y = 372 + i * 176; p.grp(function () { p.g(r[0], 90, y, 138).t(r[1], 264, y + 14, 880, 33, "$ink", { wt: 1, mx: 1 }).t(r[2], 264, y + 62, 880, 26, "$sub", { h: 80, lh: 1.36 }); }); if (i < 4) p.l(264, y + 157, 1150, y + 157, "$line", 2);
    });
    p.r(90, 1274, 520, 138, "$soft", { rx: 16 }).t("All partners live by", 118, 1294, 470, 25, "$sub").t("{all}", 118, 1334, 470, 40, "$ink", { wt: 1, mx: 1 }).r(630, 1274, 520, 138, "$deep", { rx: 16 }).t("Old APIs stop on", 658, 1294, 470, 25, "$ond/80").t("{offd}", 658, 1334, 470, 40, "$ond", { wt: 1, mx: 1 });
    p.t("Already live", 90, 1446, 1060, 28, "$ink", { wt: 1 }).t("{names}", 90, 1490, 1060, 26, "$ink", { h: 126, lh: 1.42 }); H.foot(p);
  } }));

  // 21 ----------------------------------------------------------------- bulletin
  A.add(A4({ id: "news", n: "Monthly bulletin", tag: "Newsletter with a lead story and the numbers", g: ["news", "biz", "par"], o: { f: "franklin", fh: "fraunces" }, make: function (p, D) {
    var K = H.kp(D, 4, ["live"]); p.h("API bulletin", 90, 70, 700, 84, "$ink", { mx: 1 }).logo(975, 82, 66).l(90, 188, 1150, 188, "$ink", 3).t("{mon}", 90, 204, 500, 23, "$sub").t("For the management and business teams of vivo India", 450, 204, 700, 23, "$sub", { a: "r" }).l(90, 248, 1150, 248, "$ink", 1.5);
    p.h("{live} partners now check EMIs on the new APIs", 90, 286, 700, 58, "$ink", { h: 134, ls: -.5 }).t("The move from the old APIs is well on its way. " + H.fast(D) + " Server faults and errors without a reason are fixed. When a check fails, the store sees the reason at once.\nThe new system is made for many requests at the same time. That helps most in peak hours and at festivals, when far more EMI requests come in than on a normal day.", 90, 444, 700, 28.5, "$ink", { h: 476, ps: .5, lh: 1.44 });
    p.r(840, 286, 310, 626, "$soft", { rx: 14 }).t("In numbers", 866, 308, 260, 25, "$pt", { wt: 1 }); K.forEach(function (a, i) { p.t(a[1], 866, 360 + i * 134, 262, 44, "$ink", { wt: 2, mx: 1 }).t(a[2], 866, 416 + i * 134, 262, 23, "$sub", { h: 60, lh: 1.22 }); });
    p.l(90, 950, 1150, 950, "$line", 2).t("Who sends the most requests", 90, 976, 620, 28, "$ink", { wt: 1 }).c("share", 90, 1026, 660, 330, { z: 22 }).t("Best scores", 800, 976, 350, 28, "$ink", { wt: 1 }).tb(800, 1022, 350, 334, { cols: ["rk", "n", "score"], n: 8, hd: "none", z: 23, bold: "score", more: 0 });
    p.r(90, 1396, 1060, 118, "$deep", { rx: 14 }).ic("flag", 118, 1428, 52, "$ond", { sw: 1.8 }).t("**Next dates:** all other partners live by {all}. The old APIs stop working on {offd}.", 196, 1420, 926, 26, "$ond", { h: 76, v: "m" }).t("Live: {names}", 90, 1536, 1060, 23, "$sub", { h: 96, lh: 1.36 }); H.foot(p);
  } }));

  // 22 ----------------------------------------------------------------- old and new in numbers
  A.add(WD({ id: "nums", n: "Old and new in numbers", tag: "Large pairs, with measured values if an old log is there", g: ["mgt", "biz"], o: { f: "sora" }, make: function (p, D) {
    p.logo(80, 60, 60).t("API migration, {date}", 1240, 76, 600, 25, "$sub", { a: "r" }).h("Old and new APIs in numbers", 80, 156, 1500, 68, "$ink", { mx: 1 });
    var B = [["12", "23", "error reasons", "Before: 12 texts without a code. Now: 23 codes, one per reason."], ["2", "1", "answer formats", "Before, “success” had two meanings. Now all APIs answer in one format."], D.faster ? ["{os}", "{ns}", "usual answer time", "Median of the old and the new APIs."] : ["0", "1", "trace number per request", "Each request can now be found by its traceId."]];
    B.forEach(function (b, i) { var x = 80 + i * 600; p.grp(function () { p.r(x, 284, 560, 306, "$soft", { rx: 22 }).h(b[0], x + 34, 318, 160, 96, "$sub", { mx: 1, lh: 1, ls: 0 }).l(x + 208, 370, x + 286, 370, "$pri", 6, { ar: 1 }).h(b[1], x + 312, 306, 226, 116, "$pt", { mx: 1, lh: 1, ls: 0 }).t(b[2], x + 34, 446, 500, 30, "$ink", { wt: 1, mx: 1 }).t(b[3], x + 34, 492, 500, 25, "$sub", { h: 76, lh: 1.3 }); }); });
    p.t(D.cmp ? "Measured: before and now" : "Success rate of the live partners, {day}", 80, 634, 860, 30, "$ink", { wt: 1, mx: 1 }).c(D.cmp ? "pair" : "bars", 80, 690, 860, 298, { m: "vr", z: 22, n: D.cmp ? 4 : 25 });
    p.t("What this means", 1010, 634, 830, 30, "$ink", { wt: 1 }).t(["Server faults and unknown errors are fixed.", H.fast(D), "Peak hours and festivals: many requests are handled at the same time.", "{live} partners are live: {names}."].join("\n"), 1010, 690, 830, 27, "$ink", { bl: "check", bc: "$pt", h: 306, ps: .5, lh: 1.32 }); H.foot(p, D.k.srcO ? { src: "{src} {srcO}" } : null);
  } }));

  // 23 ----------------------------------------------------------------- announcement
  A.add(WD({ id: "live", n: "Go-live announcement", tag: "Blue, one message, all partner names", g: ["news", "biz"], o: { f: "outfit", bg: { c1: "$pri", c2: "$deep", a: 115 } }, make: function (p, D) {
    p.logo(90, 78, 84, { chip: true }).g("rocket", 1280, 190, 520).tag("{date}", 90, 262, 27, "$card/18", "$ink").h("The new EMI APIs of vivo are live", 90, 336, 1100, 108, "$ink", { h: 240 }).t("Faster answers, a clear reason for every failed check, and enough power for peak hours and festivals.", 90, 606, 1060, 36, "$ink/90", { h: 110, lh: 1.36 });
    p.l(90, 772, 1830, 772, "$ink/32", 2).t("{live} partners are live", 90, 804, 1740, 32, "$ink", { wt: 1 }).t("{names}", 90, 856, 1740, 31, "$ink", { h: 110, lh: 1.42 }).t("All other partners follow by {all}.", 90, 996, 1300, 25, "$ink/85", { mx: 1 }).t("{int}", 1430, 996, 400, 23, "$ink/75", { a: "r" });
  } }));

  // 24 ----------------------------------------------------------------- capacity
  A.add(A4({ id: "capa", n: "Capacity for peak load", tag: "Load curve and why the system keeps up", g: ["load", "mgt"], o: { f: "sora" }, make: function (p, D) {
    var F = []; if (D.pk) F.push(["{pkN}", D.nd > 1 ? "requests in the busiest hour, per day" : "requests in the busiest hour"]); if (D.k.pm) F.push(["{pm}", "requests in the busiest minute"]); else if (D.pk) F.push(["{pkX} ×", "the average hour"]); if (D.pk) F.push(D.pk.same ? ["{pkF}", "failed in the busiest hour, {pkR} in the other hours"] : ["{pkV}", "successful in the busiest hour"]); if (!F.length) F = H.kp(D, 3).map(function (a) { return [a[1], a[2]]; });
    p.logo(90, 70, 58).t("{day}", 640, 84, 510, 24, "$sub", { a: "r" }).h("Built for many requests at the same time", 90, 168, 760, 62, "$ink", { h: 204 }).g("load", 880, 150, 270).t("When thousands of customers buy on EMI at once, every check still needs an answer. The new APIs handle these requests side by side.", 90, 396, 1060, 27, "$sub", { h: 80 });
    p.c("hours", 90, 506, 1060, 390, { z: 23, st: "area" }); F.forEach(function (a, i) { var x = 90 + i * 360; p.grp(function () { p.r(x, 928, 340, 168, "$soft", { rx: 16 }).t(a[0], x + 24, 950, 296, 48, "$pt", { wt: 2, mx: 1 }).t(a[1], x + 24, 1016, 296, 22.5, "$sub", { h: 68, lh: 1.24 }); }); });
    p.t("Why it keeps up", 90, 1138, 1060, 30, "$ink", { wt: 1 }).t("**Short messages.** JSON replaces the longer XML messages.\n**One system.** Stock, activation and permission are checked in vWork itself.\n**Fewer repeat calls.** The first query already finds problems, before the EMI is processed.\n**No state code.** A whole group of failed requests is gone.", 90, 1188, 1060, 25.5, "$ink", { bl: "check", bc: "$pt", h: 226, ps: .4 });
    p.t("Live partners", 90, 1432, 1060, 27, "$ink", { wt: 1 }).nm(90, 1478, 1060, 146, { st: "chips", z: 22 }); H.foot(p);
  } }));

  // 25 ----------------------------------------------------------------- business impact
  A.add(WD({ id: "impa", n: "What vivo gains", tag: "Three effects on the business", g: ["mgt"], o: { f: "franklin", bg: { c1: "#F4F6FC" } }, make: function (p, D) {
    p.logo(80, 50, 76).t("{by}", 1240, 76, 600, 25, "$sub", { a: "r" }).h("What vivo gains with the new EMI APIs", 80, 158, 1500, 70, "$ink", { mx: 1 });
    [["growth", "Fewer lost EMI sales", "A check that fails for a technical reason can cost a sale. Server faults and unknown errors are fixed, so customers don't leave because of the system.", D.vr >= .5 ? ["{vr}", "successful requests"] : ["{req}", "requests handled"]], ["rush", "Good service on the busiest days", "Festivals and weekends bring far more requests than normal days. The new system handles many requests at the same time.", D.pk ? ["{pkN}", "requests in the busiest hour"] : D.t2 >= .5 ? ["{t2}", "answered within 2 seconds"] : ["{live}", "partners live"]], ["trace", "Less follow-up work", "Every failure names its reason and every request can be traced. Teams solve cases without long mail chains.", D.clear >= .9 ? ["{clear}", "with a clear answer"] : ["23", "named error reasons"]]].forEach(function (c, i) {
      var x = 80 + i * 596; p.grp(function () { p.r(x, 282, 568, 560, "$card", { rx: 22 }).g(c[0], x + 28, 306, 150, { on: 1 }).t(c[3][0], x + 200, 324, 344, 54, "$cpt", { wt: 2, mx: 1 }).t(c[3][1], x + 200, 392, 344, 24, "$csub", { h: 62, lh: 1.22 }).t(c[1], x + 34, 496, 500, 34, "$cink", { wt: 1, h: 84, lh: 1.18 }).t(c[2], x + 34, 588, 500, 29, "$csub", { h: 236, lh: 1.4 }); });
    });
    p.t("Live partners", 80, 880, 230, 27, "$ink", { wt: 1 }).t("{names}", 300, 880, 1540, 27, "$ink", { h: 84, lh: 1.36 }); H.foot(p);
  } }));

  // 26 ----------------------------------------------------------------- card for chat groups
  A.add({ id: "chat", n: "Card for chat groups", tag: "4:5, easy to read on a phone", g: ["news", "biz"], w: 1080, h: 1350, o: { f: "outfit" }, make: function (p, D) {
    var K = H.kp(D, 3); p.r(0, 0, 1080, 560, "$pri").logo(70, 60, 74, { chip: true }).g("shield", 772, 48, 250).h("EMI checks run on new APIs", 70, 196, 720, 82, "$on", { h: 184 }).t("Faster answers. Clear reasons.\nReady for peak hours and festivals.", 70, 408, 940, 36, "$on/92", { ps: .1, h: 110, lh: 1.32 });
    K.forEach(function (a, i) { var x = 70 + i * 320; p.t(a[1], x, 604, 296, 58, "$pt", { wt: 2, mx: 1 }).t(a[2], x, 680, 290, 27, "$sub", { h: 74, lh: 1.24 }); }); p.l(70, 784, 1010, 784, "$line", 2.5);
    p.t("Live partners", 70, 812, 940, 32, "$ink", { wt: 1 }).nm(70, 866, 940, 272, { st: "chips", z: 28 }).r(70, 1166, 940, 104, "$deep", { rx: 18 }).t("All partners by **{all}**. Old APIs stop on **{offd}**.", 100, 1180, 880, 30, "$ond", { h: 76, v: "m", a: "m", lh: 1.24, bal: 1 }).t("{int}", 70, 1292, 940, 24, "$sub", { a: "m" });
  } });
})();
