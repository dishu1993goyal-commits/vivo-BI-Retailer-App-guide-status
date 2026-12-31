/* 📄 API one-pagers, set 5 (new year 2027): 24 designs announcing the advanced EMI APIs, live from 1 January 2027,
   each with its own theme, layout and type — clean, with plenty of space. Plus the 🎉 New Year 2027 heading:
   a band at the top or bottom of every new one-pager, with a heading picked from the list or typed by the user.
   Same kind of documents as apicird1–4: every element can be changed in the editor. A figure of the log ({vr}, {p50} …)
   appears only when the open log has it; otherwise the design leaves it out — nothing is guessed. */
(function () {
  "use strict";
  var A = window.APICIR; if (!A || !A.d4 || A.d5) return; A.d5 = 1;
  var H = A.H, dash = "–";

  // ================================================================ 🎉 the New Year 2027 heading (a band added to any new one-pager)
  var NYH = ["Happy New Year 2027 · Advanced EMI APIs, live from 1 January", "2027 begins with smarter EMI APIs", "New year, new tech: advanced EMI APIs from 1 January 2027", "Welcome 2027 · Faster, clearer, stronger EMI checks", "Ring in 2027 with vivo's next-generation affordability APIs", "Fresh year, fresh code: JSON APIs now power vivo EMI",
    "2027: the year every EMI check gets a clear answer", "Happy 2027 · Built for speed, scale and trust", "New year upgrade: vivo affordability goes real-time", "Cheers to 2027 · Fewer errors, faster approvals", "Hello 2027! Advanced APIs for every EMI partner", "A new year, a new engine for vivo affordability", "Happy New Year 2027 · Advanced tech APIs release", "Start 2027 strong: one API platform for every partner"];
  var NYS = ["Advanced EMI APIs live from 1 January 2027", "vivo Business Innovation · affordability technology", "Better checks for every customer at every counter", "Old APIs switched off · one modern platform for all partners", ""];
  A.NYH = NYH; A.NYS = NYS;
  function nyOf(D) { var t = (D && D.C && D.C.tx) || {}; return { pos: t.nyPos === "top" || t.nyPos === "bottom" ? t.nyPos : "", h: t.nyH || NYH[0], s: t.nyS != null ? t.nyS : NYS[0], th: t.nyTh || "night" }; }
  var BAND = { night: ["#120F38", "#4B2FB8", "#FFFFFF", "#F2C14E"], gold: ["#2A1F05", "#7A5A12", "#FFF6DD", "#F7D36B"], blue: ["#0B1B5A", "#2B49E0", "#FFFFFF", "#9EC5FF"], light: ["#FFF7E6", "#FFE7B8", "#2A1F05", "#B7791F"] };
  function band(doc, D) {
    var o = nyOf(D); if (!o.pos || !doc || !doc.el || doc.el.some(function (e) { return /^ny/.test(e.id); })) return doc;
    var w = doc.w, bh = Math.round(Math.min(w, doc.h) * .12), y0 = o.pos === "top" ? 0 : doc.h, c = BAND[o.th] || BAND.night, p = new A.Pen(w, bh), pad = Math.round(bh * .55), hasS = !!String(o.s || "").trim();
    if (o.pos === "top") doc.el.forEach(function (e) { e.y = (+e.y || 0) + bh; });
    p.r(0, y0, w, bh, c[0], { fill2: c[1], ga: 90 }).r(0, o.pos === "top" ? y0 + bh - Math.max(3, bh * .04) : y0, w, Math.max(3, bh * .04), c[3]);
    p.g("spark", pad * .35, y0 + bh * .22, bh * .56).g("spark", w - pad * .35 - bh * .56, y0 + bh * .22, bh * .56);
    p.t(o.h, pad + bh * .4, y0 + (hasS ? bh * .17 : bh * .3), w - 2 * pad - bh * .8, bh * (hasS ? .3 : .34), c[2], { wt: 2, a: "m", mx: 1, hd: 1 });
    if (hasS) p.t(o.s, pad + bh * .4, y0 + bh * .6, w - 2 * pad - bh * .8, bh * .17, c[3], { wt: 1, a: "m", mx: 1 });
    p.d.el.forEach(function (e) { e.id = "ny" + e.id; }); doc.el = o.pos === "top" ? p.d.el.concat(doc.el) : doc.el.concat(p.d.el); doc.h += bh; return doc;
  }
  var b0 = A.build; A.build = function (d, D) { var doc = b0(d, D); return d && d.noNy ? doc : band(doc, D); };
  A.nyBand = band;
  // the choice, on top of the gallery: off / top / bottom, the heading, the line under it, the colours
  A.nyGal = function (ov, X, save) {
    var fz = ov.querySelector(".fz"); if (!fz || !X.C) return; X.C.tx = X.C.tx || {}; var t = X.C.tx, on = t.nyPos === "top" || t.nyPos === "bottom";
    var bar = document.createElement("div"); bar.style.cssText = "display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:8px 12px;margin:6px 10px 0;border-radius:14px;background:" + (on ? "#1B1650;color:#fff" : "#FFF4D6;color:#3A2A00");
    bar.innerHTML = '<b style="font-size:13px">🎉 New Year 2027 heading</b><span style="font-size:12px;opacity:.85;flex:1;min-width:140px">' + (on ? esc(t.nyH || NYH[0]) + " · " + (t.nyPos === "top" ? "on top" : "at the bottom") : "Add a new year heading to all new one-pagers") + '</span><button class="b' + (on ? "" : " p") + '" data-ny="1">' + (on ? "Change" : "Add") + "</button>";
    fz.parentNode.insertBefore(bar, fz.nextSibling);
    bar.querySelector("[data-ny]").onclick = function () { panel(ov, X, save); };
  };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function panel(ov, X, save) {
    var t = X.C.tx, cur = { pos: t.nyPos || "top", h: t.nyH || NYH[0], s: t.nyS != null ? t.nyS : NYS[0], th: t.nyTh || "night" }, wrap = document.createElement("div");
    wrap.style.cssText = "position:absolute;inset:0;z-index:50;background:rgba(10,12,30,.55);display:flex;align-items:flex-end;justify-content:center";
    var chip = function (k, v, lab, onv) { return '<button class="ch' + (onv ? " on" : "") + '" data-' + k + '="' + esc(v) + '" style="margin:3px">' + esc(lab) + "</button>"; };
    var draw = function () {
      wrap.innerHTML = '<div style="background:#fff;color:#171A38;width:100%;max-width:640px;max-height:88%;overflow:auto;border-radius:20px 20px 0 0;padding:16px 16px 20px;box-sizing:border-box;font-size:13.5px">' +
        '<div style="display:flex;align-items:center;gap:8px"><b style="font-size:16px">🎉 New Year 2027 heading</b><span style="flex:1"></span><button class="b d" data-x="1">✕</button></div>' +
        '<div style="color:#5F6485;font-size:12.5px;margin:4px 0 10px">A band with the heading goes on every new one-pager (the first 20 designs keep their look). It can be changed or removed in the editor like any other text.</div>' +
        "<b>Where</b><div>" + chip("pos", "top", "On top", cur.pos === "top") + chip("pos", "bottom", "At the bottom", cur.pos === "bottom") + "</div>" +
        '<b style="display:block;margin-top:10px">Heading</b><div style="display:grid;gap:4px;margin-top:4px">' + NYH.map(function (h) { return '<label style="display:flex;gap:8px;align-items:flex-start;padding:6px 8px;border-radius:10px;background:' + (cur.h === h ? "#EEEBFF" : "#F6F7FC") + '"><input type="radio" name="nyh" value="' + esc(h) + '"' + (cur.h === h ? " checked" : "") + "><span>" + esc(h) + "</span></label>"; }).join("") + '</div><input data-hc="1" placeholder="…or type your own heading" value="' + esc(NYH.indexOf(cur.h) < 0 ? cur.h : "") + '" style="width:100%;box-sizing:border-box;margin-top:6px;padding:8px 10px;border:1px solid #D7DAEA;border-radius:10px;font:inherit">' +
        '<b style="display:block;margin-top:10px">Line under it</b><div>' + NYS.map(function (s) { return chip("sub", s, s || "No line", cur.s === s); }).join("") + '</div><input data-sc="1" placeholder="…or type your own line" value="' + esc(NYS.indexOf(cur.s) < 0 ? cur.s : "") + '" style="width:100%;box-sizing:border-box;margin-top:6px;padding:8px 10px;border:1px solid #D7DAEA;border-radius:10px;font:inherit">' +
        '<b style="display:block;margin-top:10px">Colours</b><div>' + [["night", "Night & gold"], ["gold", "Gold"], ["blue", "vivo blue"], ["light", "Light"]].map(function (c) { return chip("th", c[0], c[1], cur.th === c[0]); }).join("") + "</div>" +
        '<div style="display:flex;gap:8px;margin-top:14px">' + (t.nyPos ? '<button class="b" data-off="1">Remove the heading</button>' : "") + '<span style="flex:1"></span><button class="b p" data-ok="1">Put it on the one-pagers</button></div></div>';
      var q = function (s) { return wrap.querySelector(s); }, qa = function (s, f) { [].forEach.call(wrap.querySelectorAll(s), f); };
      q("[data-x]").onclick = function () { wrap.remove(); };
      qa("[data-pos]", function (b) { b.onclick = function () { cur.pos = b.dataset.pos; draw(); }; }); qa("[data-sub]", function (b) { b.onclick = function () { cur.s = b.dataset.sub; draw(); }; }); qa("[data-th]", function (b) { b.onclick = function () { cur.th = b.dataset.th; draw(); }; });
      qa('input[name="nyh"]', function (r) { r.onchange = function () { cur.h = r.value; q("[data-hc]").value = ""; draw(); }; });
      q("[data-hc]").oninput = function () { var v = this.value.trim(); if (v) cur.h = v.slice(0, 120); }; q("[data-sc]").oninput = function () { cur.s = this.value.trim().slice(0, 120); };
      if (q("[data-off]")) q("[data-off]").onclick = function () { delete t.nyPos; wrap.remove(); save(); };
      q("[data-ok]").onclick = function () { t.nyPos = cur.pos; t.nyH = cur.h; t.nyS = cur.s; t.nyTh = cur.th; wrap.remove(); save(); };
    };
    draw(); ov.appendChild(wrap);
  }

  // ================================================================ helpers for the designs
  var mk = function (w, h) { return function (d) { return Object.assign({ w: w, h: h, set5: 1 }, d, { g: ["ny27"].concat(d.g || []) }); }; };
  var A4 = mk(1240, 1754), WD = mk(1920, 1080), SQ = mk(1080, 1080), PH = mk(1080, 1350), LS = mk(1754, 1240), ST = mk(1080, 1920), BN = mk(1920, 640);
  var add = function (d) { A.add(d); };
  function k(D, z) { var v = D.k[z]; return v != null && v !== "" && v !== dash; }   // the open log has this figure
  function foot(p, o) { H.foot(p, o); }
  function date(D) { var t = (D.C && D.C.tx) || {}; return t.nyD || "1 January 2027"; }
  var GOLD = "#E9B949";
  function figs(D, L) { return L.filter(function (a) { return k(D, a[0]); }).map(function (a) { return ["{" + a[0] + "}" + (a[2] || ""), a[1]]; }); }

  // ================================================================ the designs
  // 1 ---------------------------------------------------------------- gold numerals
  add(A4({ id: "ny-gold", n: "2027 in gold", tag: "Black and gold, the year in large numerals", g: ["news", "mgt"], o: { th: "black", f: "sora", fs: ["anton"], co: { acc: GOLD }, bg: { c1: "#07080F", c2: "#16182C", a: 160, pat: "dots", po: .07 } }, make: function (p, D) {
    p.logo(90, 80, 66, { chip: true }).t("Business Innovation · vivo India", 700, 94, 450, 22, "#FFFFFF/65", { a: "r" });
    p.h("2027", 70, 260, 1100, 470, "$acc", { f: "anton", mx: 1, lh: .9, ls: -8 });
    p.r(90, 820, 120, 6, "$acc").h("Advanced EMI APIs", 90, 870, 1060, 86, "#FFFFFF", { mx: 1 }).t("Live from " + date(D) + " for every EMI partner of vivo India.", 90, 990, 1000, 32, "#FFFFFF/75", { h: 90 });
    p.t(["One modern JSON platform for every check", "A clear reason with every answer", "Built for the busiest days of the year"].join("\n"), 90, 1160, 1000, 28, "#FFFFFF/85", { bl: "check", bc: "$acc", h: 220, ps: .5 });
    foot(p, { c: "#FFFFFF/50", lc: "#FFFFFF/15" });
  } }));
  // 2 ---------------------------------------------------------------- countdown
  add(SQ({ id: "ny-cd", n: "Countdown 3 · 2 · 1", tag: "Square, three circles and the launch", g: ["news"], o: { th: "indigo", f: "outfit", bg: { c1: "#14123A", c2: "#2E1F78", a: 135 } }, make: function (p, D) {
    p.logo(70, 64, 54, { chip: true });
    ["3", "2", "1"].forEach(function (n, i) { var x = 120 + i * 300; p.grp(function () { p.e(x, 230, 240, 240, i === 2 ? "$acc" : "#FFFFFF/10").t(n, x, 278, 240, 130, "#FFFFFF", { wt: 2, a: "m", mx: 1 }); }); });
    p.h("New year. New APIs.", 70, 560, 940, 80, "#FFFFFF", { a: "m", mx: 1 }).t("The advanced EMI APIs go live on " + date(D) + ".", 70, 680, 940, 32, "#FFFFFF/75", { a: "m", h: 90 });
    p.tag("HAPPY NEW YEAR 2027", 70, 830, 22, "$acc", "#14123A", { a: "m", w: 940 }); foot(p, { c: "#FFFFFF/50", lc: "#FFFFFF/15", m: 70 });
  } }));
  // 3 ---------------------------------------------------------------- midnight sky
  add(PH({ id: "ny-sky", n: "Midnight sky", tag: "4:5, lights over the year and one line", g: ["news"], o: { th: "navy", f: "sora", bg: { c1: "#050A24", c2: "#1A2A6C", a: 180, pat: "dots", po: .12 } }, make: function (p, D) {
    p.g("lights", 60, 70, 960 / 3).g("spark", 760, 120, 220).g("spark", 140, 360, 120);
    p.t("HAPPY NEW YEAR", 70, 520, 940, 34, "#FFFFFF/80", { a: "m", wt: 1, ls: 6 }).h("2027", 70, 570, 940, 260, "#FFFFFF", { a: "m", mx: 1 });
    p.t("A new engine for vivo affordability:\n**advanced EMI APIs, live from " + date(D) + "**", 70, 880, 940, 32, "#FFFFFF/80", { a: "m", h: 120, cb: "#FFFFFF", lh: 1.4 });
    p.logo(70, 1170, 60, { chip: true }); foot(p, { c: "#FFFFFF/50", lc: "#FFFFFF/15", m: 70 });
  } }));
  // 4 ---------------------------------------------------------------- calendar date
  add(SQ({ id: "ny-cal", n: "1 January on the calendar", tag: "Square, one calendar page", g: ["news", "biz"], o: { th: "ember", f: "manrope", bg: { c1: "#FFF8F2" } }, make: function (p, D) {
    p.logo(70, 64, 54).r(300, 190, 480, 500, "#FFFFFF", { rx: 30, sh: 3 }).r(300, 190, 480, 120, "$pri", { rx: 30 }).r(300, 270, 480, 40, "$pri");
    p.t("JANUARY 2027", 300, 228, 480, 40, "#FFFFFF", { a: "m", wt: 2, mx: 1 }).h("1", 300, 330, 480, 300, "$ink", { a: "m", mx: 1 });
    p.h("Advanced EMI APIs go live", 70, 750, 940, 58, "$ink", { a: "m", mx: 1 }).t("Faster checks, clear answers and one platform for all partners.", 70, 840, 940, 28, "$sub", { a: "m", h: 80 }); foot(p, { m: 70 });
  } }));
  // 5 ---------------------------------------------------------------- roadmap
  add(WD({ id: "ny-road", n: "The road to 2027", tag: "Three milestones on one line", g: ["mgt", "biz"], o: { th: "teal", f: "archivo" }, make: function (p, D) {
    p.logo(90, 60, 54).h("The road to the advanced APIs", 90, 150, 1500, 62, "$ink", { mx: 1 }).t("From the old SOAP APIs to one modern platform, ready for the new year.", 90, 240, 1500, 27, "$sub");
    p.l(190, 560, 1730, 560, "$pri", 8);
    [["Before", "Old SOAP APIs", "Status numbers, one envelope per call, separate set-up per state"], ["2026", "Move to JSON", "Partners build and test the new APIs with vivo IT"], ["1 Jan 2027", "Advanced APIs live", "One platform, named error codes, a traceId on every request"]].forEach(function (m, i) { var x = 190 + i * 770; p.grp(function () { p.e(x - 34, 526, 68, 68, i === 2 ? "$acc" : "$pri").t(m[0], x - 200, 360, 400, 30, i === 2 ? "$acc" : "$pt", { a: "m", wt: 2 }).t(m[1], x - 220, 640, 440, 34, "$ink", { a: "m", wt: 2, mx: 1 }).t(m[2], x - 220, 700, 440, 23, "$sub", { a: "m", h: 120 }); }); });
    foot(p, { m: 90 });
  } }));
  // 6 ---------------------------------------------------------------- editorial minimal
  add(A4({ id: "ny-ed", n: "Editorial, white", tag: "Serif heading, one paragraph, lots of white", g: ["mgt"], o: { th: "slate", f: "manrope", fs: ["playfair"], bg: { c1: "#FFFFFF" } }, make: function (p, D) {
    p.logo(90, 90, 56).t(date(D), 640, 100, 510, 22, "$sub", { a: "r" }).l(90, 200, 1150, 200, "$line", 2);
    p.h("New year.\nNew APIs.", 90, 380, 1060, 150, "$ink", { f: "playfair", h: 360, lh: 1.05 });
    p.t("From the first day of 2027, every EMI check of our partners runs on the advanced APIs: lighter JSON requests, a named reason for every refusal and a traceId that leads straight to the answer.", 90, 820, 980, 32, "$sub", { h: 260, lh: 1.55 });
    p.l(90, 1200, 290, 1200, "$pri", 4).t("Business Innovation\nvivo India", 90, 1240, 600, 26, "$ink", { wt: 1, h: 90 }); foot(p);
  } }));
  // 7 ---------------------------------------------------------------- six upgrades
  add(WD({ id: "ny-six", n: "Six upgrades for 2027", tag: "Six tiles with an icon each", g: ["biz", "mgt"], o: { th: "vivo", f: "franklin", bg: { c1: "#F6F8FF" } }, make: function (p, D) {
    p.logo(90, 60, 54).tag("NEW YEAR 2027", 1530, 72, 20, "$acc", "#FFFFFF", { a: "r", w: 300 }).h("Six upgrades that start the new year", 90, 150, 1600, 62, "$ink", { mx: 1 });
    [["code", "JSON requests", "Short and readable for every partner system"], ["warn", "Named error codes", "Each refusal says exactly why"], ["find", "traceId", "One number finds any request"], ["bolt", "Quick answers", "Built for the counter, not the queue"], ["shield", "Signed requests", "A SHA-256 signature on every call"], ["layers", "One platform", "Same APIs for every partner and state"]].forEach(function (a, i) { var x = 90 + (i % 3) * 590, y = 300 + Math.floor(i / 3) * 320; p.grp(function () { p.r(x, y, 560, 290, "#FFFFFF", { rx: 24, sh: 2 }).ic(a[0], x + 36, y + 36, 60, "$pri").t(a[1], x + 36, y + 130, 490, 32, "$ink", { wt: 2, mx: 1 }).t(a[2], x + 36, y + 180, 490, 23, "$sub", { h: 80 }); }); });
    foot(p, { m: 90 });
  } }));
  // 8 ---------------------------------------------------------------- starting on strong numbers (figures of the log only)
  add(PH({ id: "ny-num", n: "Starting 2027 on strong numbers", tag: "4:5, up to three figures of the log", g: ["mgt", "news"], o: { th: "forest", f: "outfit", bg: { c1: "#F3FAF6" } }, make: function (p, D) {
    p.logo(70, 64, 58).h("We start 2027 on strong numbers", 70, 180, 940, 66, "$ink", { h: 160 });
    var F = figs(D, [["vr", "successful requests on the new APIs"], ["t2", "answered within 2 seconds"], ["live", "partners live on the new APIs"], ["p50", "usual answer time"]]).slice(0, 3);
    if (F.length) F.forEach(function (a, i) { var y = 420 + i * 220; p.grp(function () { p.r(70, y, 940, 190, "#FFFFFF", { rx: 22 }).t(a[0], 110, y + 36, 400, 80, "$pt", { wt: 2, mx: 1 }).t(a[1], 520, y + 62, 450, 28, "$ink", { h: 80 }); }); });
    else p.t("The advanced EMI APIs go live on " + date(D) + " for every partner.", 70, 420, 940, 40, "$ink", { h: 200 });
    p.t("Advanced EMI APIs · live from " + date(D), 70, 1120, 940, 24, "$sub"); foot(p, { m: 70 });
  } }));
  // 9 ---------------------------------------------------------------- letter to partners
  add(A4({ id: "ny-let", n: "Letter to partners", tag: "A formal new year letter with the go-live date", g: ["biz", "par"], o: { th: "navy", f: "manrope" }, make: function (p, D) {
    p.logo(90, 80, 62).t("{ref}\n{date}", 700, 86, 450, 21, "$sub", { a: "r", h: 70 }).l(90, 190, 1150, 190, "$line", 2);
    p.t("Dear partners,", 90, 260, 1000, 30, "$ink", { wt: 1 });
    p.t("We wish you and your teams a happy new year 2027.\n\nFrom " + date(D) + ", all EMI checks of vivo India run on the advanced EMI APIs. The old SOAP APIs are switched off on the same day.\n\nWhat this brings to every store: lighter JSON requests, a named error code with every refusal, a traceId to follow each request, and answers built for the busiest days of the year.\n\nYour vivo contact is ready to help with any last step of the move.", 90, 330, 1060, 27, "$ink", { h: 820, lh: 1.6 });
    p.t("With best wishes,\n**{by}**", 90, 1260, 700, 27, "$ink", { h: 100, lh: 1.5 }); p.r(90, 1420, 1060, 130, "$soft", { rx: 18 }).t("Live from **" + date(D) + "** · Old APIs off from **{offd}** · Contact: {ct}", 124, 1458, 990, 22, "$sub", { h: 70, cb: "$ink" }); foot(p);
  } }));
  // 10 ---------------------------------------------------------------- boarding pass
  add(LS({ id: "ny-tkt", n: "Boarding pass to 2027", tag: "Landscape ticket, from SOAP to JSON", g: ["news", "biz"], o: { th: "sky", f: "space", fs: ["jet"], bg: { c1: "#E8F4FB" } }, make: function (p, D) {
    p.r(110, 170, 1534, 900, "#FFFFFF", { rx: 34, sh: 3 }).r(1210, 170, 434, 900, "$pri", { rx: 34 }).r(1210, 170, 60, 900, "$pri");
    p.logo(170, 230, 56).t("BOARDING PASS · NEW YEAR 2027", 170, 330, 900, 24, "$sub", { wt: 1, ls: 3 });
    p.t("FROM", 170, 430, 300, 22, "$sub").h("SOAP", 170, 470, 420, 120, "$ink", { mx: 1 }).t("old APIs", 170, 610, 300, 24, "$sub");
    p.t("TO", 660, 430, 300, 22, "$sub").h("JSON", 660, 470, 420, 120, "$pt", { mx: 1 }).t("advanced APIs", 660, 610, 300, 24, "$sub");
    [["DEPARTS", date(D)], ["GATE", "vWork"], ["SEAT", "Every partner"]].forEach(function (a, i) { var x = 170 + i * 330; p.grp(function () { p.t(a[0], x, 760, 300, 20, "$sub", { wt: 1 }).t(a[1], x, 795, 310, 30, "$ink", { wt: 2, mx: 1 }); }); });
    p.t("HAPPY\nNEW YEAR", 1290, 300, 320, 46, "#FFFFFF", { wt: 2, h: 140, lh: 1.05 }).h("2027", 1290, 460, 320, 120, "#FFFFFF", { mx: 1 }).g("rocket", 1330, 700, 230);
    foot(p, { m: 110 });
  } }));
  // 11 ---------------------------------------------------------------- code editor
  add(WD({ id: "ny-code", n: "Release in code", tag: "Dark editor, the release as a few lines of code", g: ["biz"], o: { th: "black", f: "space", fs: ["jet"], bg: { c1: "#0A0C16" } }, make: function (p, D) {
    p.logo(90, 64, 54, { chip: true }).h("Shipping on 1 January: the advanced EMI APIs", 90, 160, 1700, 58, "#FFFFFF", { mx: 1 });
    p.r(90, 290, 1740, 560, "#FFFFFF/6", { rx: 24 }); ["#FF5F57", "#FEBC2E", "#28C840"].forEach(function (c, i) { p.e(124 + i * 34, 318, 18, 18, c); });
    p.t("$ vivo-emi release --year 2027\n\n✔ JSON requests        lighter, readable\n✔ errorCode + message   a reason for every refusal\n✔ traceId              every request can be found\n✔ signature            SHA-256 on each call\n✔ one platform         every partner, every state\n\n→ live " + date(D) + "  ·  happy new year 🎉", 130, 370, 1660, 28, "#7EE2A8", { f: "jet", h: 460, lh: 1.55 });
    foot(p, { c: "#FFFFFF/45", lc: "#FFFFFF/12", m: 90 });
  } }));
  // 12 ---------------------------------------------------------------- festive
  add(SQ({ id: "ny-fest", n: "Festive new year", tag: "Saffron and blue, lights and one promise", g: ["news"], o: { th: "fest", f: "outfit", bg: { c1: "#FFF8EE", pat: "dots", po: .08 } }, make: function (p, D) {
    p.logo(70, 64, 54).g("lights", 640, 40, 380);
    p.t("Happy New Year", 70, 300, 940, 44, "$pt", { wt: 2 }).h("2027", 70, 350, 940, 220, "$ink", { mx: 1 }).t("Faster EMI approvals at every counter, with the advanced APIs from " + date(D) + ".", 70, 620, 860, 32, "$ink", { h: 110 });
    p.g("diya", 820, 760, 190); foot(p, { m: 70 });
  } }));
  // 13 ---------------------------------------------------------------- 2026 → 2027 split
  add(LS({ id: "ny-split", n: "2026 → 2027", tag: "Landscape, two halves: then and now", g: ["mgt", "biz"], o: { th: "indigo", f: "franklin" }, make: function (p, D) {
    p.r(0, 0, 877, 1240, "#F1F2F8").r(877, 0, 877, 1240, "$pri");
    p.logo(90, 70, 56).h("2026", 90, 220, 700, 150, "#8A8FB0", { mx: 1 }).t("Old SOAP APIs", 90, 400, 700, 34, "$ink", { wt: 2 });
    p.t(["A status number, not a reason", "An envelope around every call", "Set-up per state code", "No trace of a single request"].join("\n"), 90, 500, 700, 34, "$sub", { bl: "x", bc: "#8A8FB0", h: 420, ps: .7 });
    p.h("2027", 967, 220, 700, 150, "#FFFFFF", { mx: 1 }).t("Advanced JSON APIs", 967, 400, 700, 34, "#FFFFFF", { wt: 2 });
    p.t(["A named errorCode and message", "Short JSON bodies", "One platform for every state", "A traceId on every request"].join("\n"), 967, 500, 700, 34, "#FFFFFF/90", { bl: "check", bc: "$acc", h: 420, ps: .7 });
    p.tag("LIVE FROM " + date(D).toUpperCase(), 967, 980, 24, "#FFFFFF", "$pri"); foot(p, { m: 90 });
  } }));
  // 14 ---------------------------------------------------------------- orbit
  add(SQ({ id: "ny-orb", n: "2027 in orbit", tag: "Square, the year in a ring with icons around it", g: ["news", "mgt"], o: { th: "navy", f: "sora", bg: { c1: "$deep", pat: "rings", po: .08 } }, make: function (p, D) {
    p.logo(70, 64, 54, { chip: true }).e(290, 240, 500, 500, "none", { st: "$acc", sw: 5 }).h("2027", 290, 410, 500, 150, "#FFFFFF", { a: "m", mx: 1 });
    [["bolt", 540, 240], ["shield", 790, 490], ["code", 717, 667], ["find", 363, 667], ["sync", 290, 490]].forEach(function (a) { p.e(a[1] - 48, a[2] - 48, 96, 96, "$acc").ic(a[0], a[1] - 24, a[2] - 24, 48, "#FFFFFF"); });
    p.t("Advanced EMI APIs · live from " + date(D), 70, 850, 940, 30, "#FFFFFF/85", { a: "m", wt: 1 }); foot(p, { c: "#FFFFFF/50", lc: "#FFFFFF/15", m: 70 });
  } }));
  // 15 ---------------------------------------------------------------- our 2027 promise
  add(A4({ id: "ny-pro", n: "Our 2027 promise", tag: "Five promises with checks", g: ["par", "biz"], o: { th: "teal", f: "outfit", bg: { c1: "#F2FAF9" } }, make: function (p, D) {
    p.logo(90, 70, 60).tag("NEW YEAR 2027", 810, 84, 20, "$pri", "#FFFFFF", { a: "r", w: 340 }).h("Our promise to every EMI partner in 2027", 90, 200, 1060, 66, "$ink", { h: 160 });
    [["Every check answers", "A success, or a named reason and a traceId."], ["Fast at the counter", "Answers built for seconds, not minutes."], ["One platform", "The same APIs for every partner and state."], ["Safe by design", "Signed requests and checked fields."], ["Help when needed", "vivo IT and the BI team follow every error code."]].forEach(function (a, i) { var y = 440 + i * 200; p.grp(function () { p.e(90, y, 80, 80, "$pri").ic("check", 106, y + 16, 48, "#FFFFFF").t(a[0], 200, y + 4, 940, 34, "$ink", { wt: 2, mx: 1 }).t(a[1], 200, y + 54, 940, 25, "$sub", { h: 70 }); }); });
    p.t("Live from **" + date(D) + "**", 90, 1460, 1060, 28, "$sub", { cb: "$ink" }); foot(p);
  } }));
  // 16 ---------------------------------------------------------------- story (9:16)
  add(ST({ id: "ny-st", n: "Status story 9:16", tag: "Tall story for WhatsApp and vChat status", g: ["news"], o: { th: "plum", f: "sora", bg: { c1: "#2A0A33", c2: "#6B1A7A", a: 170, pat: "glow", po: .2 } }, make: function (p, D) {
    p.logo(70, 90, 60, { chip: true }).g("spark", 760, 200, 220);
    p.t("HAPPY NEW YEAR", 70, 560, 940, 40, "#FFFFFF/80", { a: "m", wt: 1, ls: 6 }).h("2027", 70, 620, 940, 300, "#FFFFFF", { a: "m", mx: 1 });
    p.r(240, 1010, 600, 6, "$acc").t("Advanced EMI APIs\nlive from " + date(D), 70, 1070, 940, 46, "#FFFFFF", { a: "m", wt: 2, h: 140, lh: 1.25 });
    p.t(["Faster answers", "A clear reason every time", "One platform for all partners"].join("\n"), 240, 1300, 700, 30, "#FFFFFF/85", { bl: "check", bc: "$acc", h: 220, ps: .5 }); foot(p, { c: "#FFFFFF/50", lc: "#FFFFFF/15", m: 70 });
  } }));
  // 17 ---------------------------------------------------------------- mail banner
  add(BN({ id: "ny-bn", n: "Mail banner", tag: "Wide banner for mail and intranet headers", g: ["news"], o: { th: "vivo", f: "archivo", bg: { c1: "#14205B", c2: "#415FFF", a: 90, pat: "circuit", po: .1 } }, make: function (p, D) {
    p.logo(80, 70, 56, { chip: true }).t("Happy New Year 2027", 80, 200, 1200, 42, "$acc", { wt: 2 }).h("Advanced EMI APIs are live", 80, 260, 1300, 96, "#FFFFFF", { mx: 1 }).t("From " + date(D) + " · one modern platform for every vivo EMI partner", 80, 400, 1300, 30, "#FFFFFF/80");
    p.g("gateway", 1440, 120, 400);
  } }));
  // 18 ---------------------------------------------------------------- five quick answers
  add(A4({ id: "ny-faq", n: "New year, new APIs: 5 answers", tag: "Questions and answers for stores and partners", g: ["biz", "par"], o: { th: "sky", f: "franklin" }, make: function (p, D) {
    p.logo(90, 70, 60).h("New year, new APIs: five quick answers", 90, 200, 1060, 62, "$ink", { h: 150 });
    [["What changes on " + date(D) + "?", "All EMI checks run on the advanced JSON APIs; the old SOAP APIs stop."], ["Does the store do anything new?", "No. The partner app checks the same IMEI, faster and with a clear reason."], ["What if a check fails?", "The answer names the reason and carries a traceId to follow it."], ["Is it safe?", "Every request is signed and its fields are checked."], ["Who helps?", "The partner's vivo contact, vivo IT and the BI team."]].forEach(function (a, i) { var y = 420 + i * 220; p.grp(function () { p.t("Q" + (i + 1), 90, y, 80, 30, "$pt", { wt: 2 }).t(a[0], 180, y, 970, 30, "$ink", { wt: 2, h: 80 }).t(a[1], 180, y + 76, 970, 24, "$sub", { h: 110 }); }); });
    foot(p);
  } }));
  // 19 ---------------------------------------------------------------- thank you partners
  add(WD({ id: "ny-thx", n: "Thank you, partners", tag: "Team picture and the partners live", g: ["par", "mgt"], o: { th: "ember", f: "outfit", bg: { c1: "#FFF6F1" } }, make: function (p, D) {
    p.logo(90, 60, 54).g("team", 1240, 200, 560).h("Thank you, partners", 90, 220, 1100, 86, "$ink", { mx: 1 });
    p.t((k(D, "live") ? "**{live} partners** start 2027 on the advanced EMI APIs. " : "Our partners start 2027 on the advanced EMI APIs. ") + "Together we made every EMI check faster and clearer for the customer at the counter.", 90, 360, 1080, 32, "$ink", { h: 200, lh: 1.5 });
    p.tag("HAPPY NEW YEAR 2027", 90, 640, 24, "$pri", "#FFFFFF"); p.t("Live from " + date(D), 90, 740, 1000, 26, "$sub"); foot(p, { m: 90 });
  } }));
  // 20 ---------------------------------------------------------------- one number
  add(SQ({ id: "ny-one", n: "One number for 2027", tag: "Square, one large figure of the log", g: ["news", "mgt"], o: { th: "teal", f: "manrope", bg: { c1: "#0B3B39" } }, make: function (p, D) {
    p.logo(70, 64, 54, { chip: true }).t("ONE NUMBER FOR THE NEW YEAR", 70, 190, 940, 26, "#FFFFFF/70", { wt: 1, ls: 3 });
    var f = figs(D, [["t2", "of answers within 2 seconds on the new APIs"], ["vr", "of requests successful on the new APIs"], ["live", "partners live on the new APIs"]])[0];
    if (f) p.h(f[0], 70, 260, 940, 260, "#FFFFFF", { mx: 1 }).t(f[1], 70, 560, 900, 34, "#FFFFFF/85", { h: 110 }); else p.h("1.1.2027", 70, 280, 940, 200, "#FFFFFF", { mx: 1 }).t("The advanced EMI APIs go live.", 70, 560, 900, 34, "#FFFFFF/85");
    p.t("Happy New Year 2027 · advanced EMI APIs live from " + date(D), 70, 860, 940, 22, "#FFFFFF/60"); foot(p, { c: "#FFFFFF/45", lc: "#FFFFFF/12", m: 70 });
  } }));
  // 21 ---------------------------------------------------------------- smooth waves
  add(PH({ id: "ny-wave", n: "A smoother year", tag: "4:5 gradient with waves", g: ["news"], o: { th: "indigo", f: "outfit", bg: { c1: "#3B2BB5", c2: "#A23CC9", a: 150, pat: "waves", po: .16 } }, make: function (p, D) {
    p.logo(70, 64, 58, { chip: true }).h("A smoother year for every EMI check", 70, 300, 900, 84, "#FFFFFF", { h: 320, lh: 1.05 });
    p.t("The advanced EMI APIs answer faster, name every reason and carry far more requests at the same time.", 70, 700, 900, 32, "#FFFFFF/85", { h: 150, lh: 1.45 }).tag("LIVE FROM " + date(D).toUpperCase(), 70, 940, 22, "#FFFFFF", "#3B2BB5");
    foot(p, { c: "#FFFFFF/55", lc: "#FFFFFF/15", m: 70 });
  } }));
  // 22 ---------------------------------------------------------------- safer from day one
  add(A4({ id: "ny-safe", n: "Safer from day one", tag: "Security of the new APIs, shield and three points", g: ["biz", "mgt"], o: { th: "slate", f: "manrope", bg: { c1: "#F5F7FA" } }, make: function (p, D) {
    p.logo(90, 70, 60).g("shield", 820, 160, 330).h("Safer from the first day of 2027", 90, 230, 700, 72, "$ink", { h: 260 });
    [["Signed requests", "Every call carries a SHA-256 signature besides the password."], ["Checked fields", "Missing or wrong fields are named in the answer, not accepted."], ["Traceable", "A traceId on every request makes each one easy to follow."]].forEach(function (a, i) { var y = 640 + i * 230; p.grp(function () { p.r(90, y, 1060, 200, "#FFFFFF", { rx: 22 }).t(a[0], 130, y + 40, 980, 34, "$ink", { wt: 2 }).t(a[1], 130, y + 96, 980, 25, "$sub", { h: 80 }); }); });
    p.t("Advanced EMI APIs · live from **" + date(D) + "**", 90, 1400, 1060, 26, "$sub", { cb: "$ink" }); foot(p);
  } }));
  // 23 ---------------------------------------------------------------- partner checklist
  add(SQ({ id: "ny-chk", n: "Partner checklist for 1 January", tag: "Square, four steps to tick", g: ["par", "biz"], o: { th: "forest", f: "franklin", bg: { c1: "#F4FAF6" } }, make: function (p, D) {
    p.logo(70, 64, 54).h("Ready for " + date(D) + "?", 70, 170, 940, 64, "$ink", { mx: 1 });
    [["Point every call to the new API address"], ["Send JSON requests with the signature"], ["Read errorCode and message on every answer"], ["Keep the traceId of each request"]].forEach(function (a, i) { var y = 320 + i * 140; p.grp(function () { p.r(70, y, 940, 110, "#FFFFFF", { rx: 18 }).r(100, y + 30, 50, 50, "none", { rx: 10, st: "$pri", sw: 4 }).ic("check", 105, y + 35, 40, "$pri").t(a[0], 180, y + 36, 800, 30, "$ink", { wt: 1, mx: 1 }); }); });
    p.t("Happy New Year 2027 · questions: your vivo contact", 70, 920, 940, 22, "$sub"); foot(p, { m: 70 });
  } }));
  // 24 ---------------------------------------------------------------- bold poster
  add(LS({ id: "ny-pst", n: "New year. New engine.", tag: "Landscape poster, bold type and a rocket", g: ["news", "mgt"], o: { th: "black", f: "archivo", fs: ["anton"], co: { acc: GOLD }, bg: { c1: "#0B0D18", pat: "net", po: .06 } }, make: function (p, D) {
    p.logo(90, 80, 60, { chip: true }).h("NEW YEAR.\nNEW ENGINE.", 90, 260, 1100, 190, "#FFFFFF", { f: "anton", h: 440, lh: .98 });
    p.t("The advanced EMI APIs power vivo affordability from **" + date(D) + "**.", 90, 760, 1000, 34, "#FFFFFF/80", { h: 110, cb: "$acc" }).g("rocket", 1240, 280, 440);
    p.tag("HAPPY NEW YEAR 2027", 90, 940, 24, "$acc", "#0B0D18"); foot(p, { c: "#FFFFFF/45", lc: "#FFFFFF/12", m: 90 });
  } }));
})();
