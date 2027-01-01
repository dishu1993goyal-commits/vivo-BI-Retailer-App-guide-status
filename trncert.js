/* Training Studio — certificates. 36 ready designs (6 layouts × 6 colour styles), every word, colour, logo and signature editable.
   Used by the studio (designer + preview) and by the public course page (the learner's own certificate).
   TRNC.draw(canvas, cert, data) → Promise · TRNC.LIST · TRNC.defaults() · TRNC.fill(text, data) · TRNC.pdf(canvas, name) → Promise<Blob> */
(function (W) {
  var BASE = function () { return W.TRNC_BASE || W.TRNP_BASE || ""; };
  var CW = 1600, CH = 1130;
  var STYLES = [
    { id: "royal", n: "Royal blue", a: "#1E3A8A", b: "#C9A227", bg: "#FFFDF6", ink: "#1B1F3B", font: "serif", pat: "guil" },
    { id: "vivo", n: "vivo blue", a: "#3357FF", b: "#FFC93C", bg: "#FFFFFF", ink: "#15183A", font: "sans", pat: "dots" },
    { id: "emerald", n: "Emerald", a: "#0F766E", b: "#C9A227", bg: "#F7FBF8", ink: "#10302B", font: "serif", pat: "lines" },
    { id: "crimson", n: "Crimson", a: "#9F1239", b: "#E0B15A", bg: "#FFF8F5", ink: "#2A1016", font: "script", pat: "guil" },
    { id: "slate", n: "Graphite", a: "#1F2937", b: "#14B8A6", bg: "#F8FAFC", ink: "#0F172A", font: "sans", pat: "grid" },
    { id: "sunset", n: "Sunset", a: "#EA580C", b: "#7C3AED", bg: "#FFFBF5", ink: "#231A12", font: "round", pat: "dots" }
  ];
  var LAYOUTS = [
    { id: "classic", n: "Classic frame" }, { id: "ribbon", n: "Side ribbon" }, { id: "modern", n: "Modern header" },
    { id: "elegant", n: "Elegant corners" }, { id: "wave", n: "Waves" }, { id: "badge", n: "Bold card" }
  ];
  var LIST = [];
  LAYOUTS.forEach(function (L, li) { STYLES.forEach(function (S, si) { var i = li * 6 + si + 1; LIST.push({ id: "c" + (i < 10 ? "0" : "") + i, n: L.n + " · " + S.n, L: L.id, S: S }); }); });
  var FONTS = {   // family per role: [title, name, text]
    serif: ["TrnPlayfair", "TrnPlayfair", "TrnManrope"], sans: ["TrnManrope", "TrnManrope", "TrnManrope"], script: ["TrnPlayfair", "TrnPlayfairI", "TrnManrope"],
    mono: ["TrnJet", "TrnJet", "TrnJet"], round: ["TrnOutfit", "TrnOutfit", "TrnOutfit"]
  };
  var FACES = [["TrnPlayfair", "playfair-700", "700"], ["TrnPlayfair", "playfair-900", "900"], ["TrnPlayfairI", "playfair-400-italic", "400"], ["TrnManrope", "manrope-500", "500"], ["TrnManrope", "manrope-800", "800"],
    ["TrnJet", "jet-400", "400"], ["TrnJet", "jet-700", "700"], ["TrnOutfit", "outfit-400", "400"], ["TrnOutfit", "outfit-600", "600"], ["TrnOutfit", "outfit-800", "800"]];
  var SYS = 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
  var fontsP = null;
  function loadFonts() {
    if (fontsP) return fontsP;
    if (typeof FontFace === "undefined" || !document.fonts) return (fontsP = Promise.resolve());
    fontsP = Promise.all(FACES.map(function (f) { try { var ff = new FontFace(f[0], "url(" + BASE() + "/vendor/fonts/" + f[1] + ".woff2)", { weight: f[2], style: /I$/.test(f[0]) ? "italic" : "normal" }); return ff.load().then(function (x) { document.fonts.add(x); }).catch(function () { }); } catch (e) { return null; } })).then(function () { });
    return fontsP;
  }
  var IMGS = {};
  function loadImg(src) {
    if (!src) return Promise.resolve(null);
    if (IMGS[src]) return IMGS[src];
    return (IMGS[src] = new Promise(function (res) { if (typeof Image === "undefined") return res(null); var m = new Image(); m.onload = function () { res(m.naturalWidth ? m : null); }; m.onerror = function () { res(null); }; m.src = src; setTimeout(function () { res(m.complete && m.naturalWidth ? m : null); }, 6000); }));
  }
  function logoSrc(v) { if (!v || v === "none") return ""; if (v === "bi") return BASE() + "/trn-bi.png"; if (v === "vivo") return BASE() + "/trn-vivo.png"; return /^data:image\//.test(v) || /^https?:\/\//.test(v) || /^\//.test(v) ? v : ""; }

  var TEXT = { title: "Certificate of Completion", pre: "This is to certify that", body: "has watched the full training video and passed the test", foot: "", issuer: "vivo Business Innovation", s1n: "", s1r: "", s2n: "", s2r: "", extra: "" };
  var SHOW = { logoL: true, logoR: true, score: true, marks: true, time: true, date: true, cert: true, seal: true, state: true, role: true, emp: false, sig1: true, sig2: true, qr: true };
  var SHOWN = { logoL: "Left logo", logoR: "Right logo", state: "State", role: "Role", emp: "Employee ID", score: "Final marks", marks: "Correct answers", time: "Time taken", date: "Date", cert: "Certificate number", seal: "Seal", sig1: "Signature 1", sig2: "Signature 2", qr: "QR code to check it" };
  function defaults() { return { tpl: "c01", t: {}, c: {}, img: { l: "bi", r: "vivo" }, show: {}, font: "", nameSize: 0 }; }
  function tplOf(id) { for (var i = 0; i < LIST.length; i++) if (LIST[i].id === id) return LIST[i]; return LIST[0]; }
  function resolve(cert) {
    cert = cert || {}; var T = tplOf(cert.tpl), S = T.S, t = {}, sh = {}, c = cert.c || {}, im = cert.img || {};
    Object.keys(TEXT).forEach(function (k) { t[k] = cert.t && cert.t[k] != null ? String(cert.t[k]) : TEXT[k]; });
    Object.keys(SHOW).forEach(function (k) { sh[k] = cert.show && typeof cert.show[k] === "boolean" ? cert.show[k] : SHOW[k]; });
    var font = cert.font && FONTS[cert.font] ? cert.font : S.font;
    return { T: T, L: T.L, a: c.a || S.a, b: c.b || S.b, bg: c.bg || S.bg, ink: c.ink || S.ink, pat: S.pat, F: FONTS[font], font: font, t: t, sh: sh,
      img: { l: im.l == null ? "bi" : im.l, r: im.r == null ? "vivo" : im.r, s1: im.s1 || "", s2: im.s2 || "" }, nameSize: +cert.nameSize || 0 };
  }
  function fmtDate(ms) { try { return new Date(ms || Date.now()).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }); } catch (e) { return new Date(ms || Date.now()).toDateString(); } }
  function fmtTime(s) { s = Math.round(+s || 0); if (!s) return ""; var m = Math.floor(s / 60), r = s % 60; return m ? m + " min" + (r ? " " + r + " s" : "") : r + " s"; }
  function vars(d) {
    d = d || {};
    return { name: d.name || "", course: d.course || "", state: d.state || "", role: d.role || "", emp: d.emp || "", date: fmtDate(d.date), score: d.score != null && d.score !== "" ? d.score + "%" : "",
      marks: d.ok != null && d.of ? d.ok + " / " + d.of : "", time: fmtTime(d.secs), cert: d.cert || "", issuer: d.issuer || "" };
  }
  function fill(s, v) { return String(s || "").replace(/\{(name|course|state|role|emp|date|score|marks|time|cert|issuer)\}/g, function (_, k) { return v[k] || ""; }); }

  // ---------------------------------------------------------------- drawing helpers
  function rgba(hex, a) { var h = String(hex || "#000000").replace("#", ""); if (h.length === 3) h = h.replace(/(.)/g, "$1$1"); var n = parseInt(h, 16); return "rgba(" + (n >> 16 & 255) + "," + (n >> 8 & 255) + "," + (n & 255) + "," + a + ")"; }
  function lum(hex) { var h = String(hex || "#000").replace("#", ""), n = parseInt(h.length === 3 ? h.replace(/(.)/g, "$1$1") : h, 16); return ((n >> 16 & 255) * 0.299 + (n >> 8 & 255) * 0.587 + (n & 255) * 0.114) / 255; }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function fit(g, text, font, size, maxW, min) { var s = size; g.font = font.replace("@", s); while (g.measureText(text).width > maxW && s > (min || 14)) { s -= 2; g.font = font.replace("@", s); } return s; }
  function clip(g, text, maxW) { if (g.measureText(text).width <= maxW) return text; while (text.length > 4 && g.measureText(text + "…").width > maxW) text = text.slice(0, -1); return text + "…"; }
  function wrap(g, text, maxW, maxL) {
    var out = [], words = String(text || "").split(/\s+/), cur = "";
    words.forEach(function (w) { var t = cur ? cur + " " + w : w; if (g.measureText(t).width > maxW && cur) { out.push(cur); cur = w; } else cur = t; });
    if (cur) out.push(cur); if (out.length > maxL) { out = out.slice(0, maxL); out[maxL - 1] = clip(g, out[maxL - 1] + " …", maxW); }
    return out;
  }
  function F(R, i, w, px) { return w + " " + px + "px " + R.F[i] + "," + (i === 2 || R.font === "sans" || R.font === "round" ? SYS : "Georgia,serif"); }
  function pattern(g, R, x, y, w, h, a) {
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.strokeStyle = rgba(R.a, a); g.fillStyle = rgba(R.a, a); g.lineWidth = 1.2;
    if (R.pat === "dots") { for (var yy = y + 10; yy < y + h; yy += 26) for (var xx = x + ((yy / 26 | 0) % 2 ? 23 : 10); xx < x + w; xx += 26) { g.beginPath(); g.arc(xx, yy, 2.2, 0, 6.283); g.fill(); } }
    else if (R.pat === "lines") { for (var k = -h; k < w; k += 22) { g.beginPath(); g.moveTo(x + k, y); g.lineTo(x + k + h, y + h); g.stroke(); } }
    else if (R.pat === "grid") { for (var gx = x; gx < x + w; gx += 40) { g.beginPath(); g.moveTo(gx, y); g.lineTo(gx, y + h); g.stroke(); } for (var gy = y; gy < y + h; gy += 40) { g.beginPath(); g.moveTo(x, gy); g.lineTo(x + w, gy); g.stroke(); } }
    else { var cx = x + w / 2, cy = y + h / 2; for (var r = 40; r < Math.max(w, h); r += 18) { g.beginPath(); for (var q = 0; q <= 360; q += 3) { var an = q * Math.PI / 180, rad = r + 6 * Math.sin(an * 12); g[q ? "lineTo" : "moveTo"](cx + rad * Math.cos(an) * 1.6, cy + rad * Math.sin(an)); } g.stroke(); } }
    g.restore();
  }
  function seal(g, R, x, y, r, label) {
    g.save(); g.translate(x, y);
    g.fillStyle = R.b; g.beginPath(); for (var i = 0; i < 48; i++) { var an = i / 48 * 6.283, rad = i % 2 ? r : r * 0.9; g[i ? "lineTo" : "moveTo"](rad * Math.cos(an), rad * Math.sin(an)); } g.closePath(); g.fill();
    g.fillStyle = R.a; g.beginPath(); g.moveTo(-r * 0.45, r * 0.55); g.lineTo(-r * 0.7, r * 1.45); g.lineTo(-r * 0.42, r * 1.28); g.lineTo(-r * 0.25, r * 1.5); g.lineTo(-r * 0.1, r * 0.7); g.fill();
    g.beginPath(); g.moveTo(r * 0.45, r * 0.55); g.lineTo(r * 0.7, r * 1.45); g.lineTo(r * 0.42, r * 1.28); g.lineTo(r * 0.25, r * 1.5); g.lineTo(r * 0.1, r * 0.7); g.fill();
    g.beginPath(); g.arc(0, 0, r * 0.74, 0, 6.283); g.fill(); g.strokeStyle = rgba("#FFFFFF", 0.7); g.lineWidth = 2; g.setLineDash([4, 5]); g.beginPath(); g.arc(0, 0, r * 0.64, 0, 6.283); g.stroke(); g.setLineDash([]);
    g.fillStyle = "#FFFFFF"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "800 " + Math.round(r * 0.5) + "px " + SYS; g.fillText("★", 0, -r * 0.12);
    g.font = "800 " + Math.round(r * 0.17) + "px " + SYS; g.fillText(label || "CERTIFIED", 0, r * 0.3); g.restore();
  }
  function drawLogo(g, m, x, y, h, maxW, alignRight, pill) {
    if (!m) return; var w = Math.min(maxW, h * m.naturalWidth / m.naturalHeight), hh = w * m.naturalHeight / m.naturalWidth, xx = alignRight ? x - w : x;
    if (pill) { g.save(); g.fillStyle = "rgba(255,255,255,.96)"; rr(g, xx - 14, y - 10, w + 28, hh + 20, 16); g.fill(); g.restore(); }
    g.drawImage(m, xx, y, w, hh);
  }
  function qrDraw(g, text, x, y, size, ink) {
    if (!W.qrcode || !text) return false;
    try { var q = W.qrcode(0, "M"); q.addData(text); q.make(); var n = q.getModuleCount(), c = size / (n + 2); g.fillStyle = "#FFFFFF"; g.fillRect(x, y, size, size); g.fillStyle = ink || "#111";
      for (var r = 0; r < n; r++) for (var k = 0; k < n; k++) if (q.isDark(r, k)) g.fillRect(x + (k + 1) * c, y + (r + 1) * c, Math.ceil(c), Math.ceil(c)); return true; } catch (e) { return false; }
  }

  // ---------------------------------------------------------------- the 6 layouts share one content block; each sets the frame and the box the content sits in
  var FRAMES = {
    classic: function (g, R) {
      g.fillStyle = R.bg; g.fillRect(0, 0, CW, CH); pattern(g, R, 60, 60, CW - 120, CH - 120, 0.05);
      g.strokeStyle = R.a; g.lineWidth = 22; g.strokeRect(24, 24, CW - 48, CH - 48); g.strokeStyle = R.b; g.lineWidth = 5; g.strokeRect(58, 58, CW - 116, CH - 116);
      g.lineWidth = 1.5; g.strokeRect(70, 70, CW - 140, CH - 140);
      [[58, 58], [CW - 58, 58], [58, CH - 58], [CW - 58, CH - 58]].forEach(function (p) { g.save(); g.translate(p[0], p[1]); g.rotate(Math.PI / 4); g.fillStyle = R.b; g.fillRect(-14, -14, 28, 28); g.fillStyle = R.a; g.fillRect(-6, -6, 12, 12); g.restore(); });
      return { x: 110, y: 100, w: CW - 220, align: "center", logoY: 105, sig: 950, foot: 1036, seal: "mid" };
    },
    ribbon: function (g, R) {
      g.fillStyle = R.bg; g.fillRect(0, 0, CW, CH); pattern(g, R, 360, 0, CW - 360, CH, 0.045);
      g.fillStyle = R.a; g.fillRect(0, 0, 330, CH); g.fillStyle = R.b; g.fillRect(330, 0, 14, CH);
      g.fillStyle = rgba("#FFFFFF", 0.08); for (var i = 0; i < 9; i++) { g.beginPath(); g.moveTo(0, i * 150); g.lineTo(330, i * 150 - 180); g.lineTo(330, i * 150 - 120); g.lineTo(0, i * 150 + 60); g.fill(); }
      g.strokeStyle = R.a; g.lineWidth = 3; g.strokeRect(380, 40, CW - 420, CH - 80);
      return { x: 420, y: 70, w: CW - 500, align: "center", logoY: 80, sig: 955, foot: 1048, seal: [165, CH / 2 - 60], sealR: 104, qrAt: [106, CH - 250], qrInk: "#FFFFFF", band: true };
    },
    modern: function (g, R) {
      g.fillStyle = R.bg; g.fillRect(0, 0, CW, CH);
      g.fillStyle = R.a; g.fillRect(0, 0, CW, 190); g.fillStyle = R.b; g.fillRect(0, 190, CW, 10);
      g.fillStyle = rgba(R.b, 0.9); g.beginPath(); g.moveTo(CW, CH); g.lineTo(CW - 420, CH); g.lineTo(CW, CH - 300); g.fill();
      g.fillStyle = rgba(R.a, 0.85); g.beginPath(); g.moveTo(CW, CH); g.lineTo(CW - 250, CH); g.lineTo(CW, CH - 180); g.fill();
      pattern(g, R, 0, 200, 420, CH - 200, 0.05);
      return { x: 130, y: 60, w: CW - 260, align: "left", logoY: 62, headerDark: true, top: 270, sig: 985, foot: 1080, seal: [CW - 250, 360], qrAt: [CW - 309, 560], sigX: [300, 720] };
    },
    elegant: function (g, R) {
      g.fillStyle = R.bg; g.fillRect(0, 0, CW, CH); pattern(g, R, 0, 0, CW, CH, 0.035);
      g.strokeStyle = R.b; g.lineWidth = 3; g.strokeRect(46, 46, CW - 92, CH - 92); g.strokeStyle = R.a; g.lineWidth = 1.5; g.strokeRect(60, 60, CW - 120, CH - 120);
      [[60, 60, 1, 1], [CW - 60, 60, -1, 1], [60, CH - 60, 1, -1], [CW - 60, CH - 60, -1, -1]].forEach(function (p) {
        g.save(); g.translate(p[0], p[1]); g.scale(p[2], p[3]); g.strokeStyle = R.a; g.lineWidth = 3;
        for (var k = 0; k < 3; k++) { g.beginPath(); g.moveTo(0, 30 + k * 26); g.bezierCurveTo(50 + k * 20, 40 + k * 20, 40 + k * 20, 50 + k * 20, 30 + k * 26, 0); g.stroke(); }
        g.fillStyle = R.b; g.beginPath(); g.arc(22, 22, 9, 0, 6.283); g.fill(); g.restore();
      });
      return { x: 180, y: 100, w: CW - 360, align: "center", logoY: 96, sig: 945, foot: 1034, seal: "mid" };
    },
    wave: function (g, R) {
      g.fillStyle = R.bg; g.fillRect(0, 0, CW, CH);
      function wave(y0, amp, col, flip) { g.fillStyle = col; g.beginPath(); g.moveTo(0, flip ? CH : 0); for (var x = 0; x <= CW; x += 20) g.lineTo(x, y0 + amp * Math.sin(x / 190 + (flip ? 1.5 : 0))); g.lineTo(CW, flip ? CH : 0); g.closePath(); g.fill(); }
      wave(120, 26, rgba(R.b, 0.55), false); wave(90, 30, R.a, false); wave(CH - 110, 24, rgba(R.b, 0.55), true); wave(CH - 80, 28, R.a, true);
      pattern(g, R, 0, 160, CW, CH - 320, 0.04);
      return { x: 140, y: 110, w: CW - 280, align: "center", logoY: 20, logoPill: true, sig: 888, foot: CH - 26, footInk: "#FFFFFF", seal: "mid" };
    },
    badge: function (g, R) {
      g.fillStyle = R.a; g.fillRect(0, 0, CW, CH); g.fillStyle = rgba("#000000", 0.18); g.beginPath(); g.moveTo(0, CH); g.lineTo(CW * 0.55, 0); g.lineTo(CW * 0.75, 0); g.lineTo(CW * 0.2, CH); g.fill();
      g.fillStyle = R.b; g.fillRect(0, CH - 26, CW, 26);
      g.save(); g.shadowColor = "rgba(0,0,0,.3)"; g.shadowBlur = 40; g.shadowOffsetY = 12; g.fillStyle = R.bg; rr(g, 70, 70, CW - 140, CH - 170, 34); g.fill(); g.restore();
      pattern(g, R, 70, 70, CW - 140, CH - 170, 0.04);
      g.fillStyle = R.b; rr(g, 70, 70, 18, CH - 170, 9); g.fill();
      return { x: 150, y: 100, w: CW - 300, align: "center", logoY: 100, sig: 935, foot: 1066, footInk: "rgba(255,255,255,.85)", seal: "mid" };
    }
  };

  function content(g, R, box, d, v, I) {
    var A = box.align, cx = A === "left" ? box.x : box.x + box.w / 2, maxW = box.w - (A === "left" ? 340 : 60), t = R.t, y;
    g.textAlign = A === "left" ? "left" : "center"; g.textBaseline = "alphabetic";
    var lh = box.headerDark ? 66 : 72;
    if (R.sh.logoL && I.l) drawLogo(g, I.l, box.x, box.logoY, lh, 280, false, box.headerDark || box.logoPill);
    if (R.sh.logoR && I.r) drawLogo(g, I.r, box.x + box.w, box.logoY, lh, 280, true, box.headerDark || box.logoPill);
    y = box.top || box.y + 142;
    if (t.issuer) { g.fillStyle = R.a; g.font = F(R, 2, 800, 25); try { g.letterSpacing = "4px"; } catch (e) { } g.fillText(clip(g, fill(t.issuer, v).toUpperCase(), maxW), cx, y); try { g.letterSpacing = "0px"; } catch (e) { } }
    var tt = fill(t.title, v); g.fillStyle = R.ink; var ts = fit(g, tt, F(R, 0, 900, "@"), R.font === "script" ? 72 : 66, maxW, 34); y += 30 + ts; g.fillText(tt, cx, y);
    y += 18; g.fillStyle = R.b; if (A === "left") g.fillRect(cx, y, 160, 6); else g.fillRect(cx - 90, y, 180, 6);
    y += 58; if (t.pre) { g.fillStyle = rgba(R.ink, 0.62); g.font = F(R, 2, 500, 30); g.fillText(clip(g, fill(t.pre, v), maxW), cx, y); }
    var nm = v.name || "Name", nsz = R.nameSize || (R.font === "script" ? 92 : 80), ns = fit(g, nm, F(R, 1, R.font === "script" ? 400 : 900, "@"), nsz, maxW, 34);
    y += 18 + ns; g.fillStyle = R.a; g.fillText(nm, cx, y); var nw = Math.min(maxW, g.measureText(nm).width + 80);
    y += 20; g.fillStyle = R.b; if (A === "left") g.fillRect(cx, y, nw - 80, 4); else g.fillRect(cx - nw / 2, y, nw, 4);
    var who = [R.sh.state ? v.state : "", R.sh.role ? v.role : "", R.sh.emp && v.emp ? "ID " + v.emp : ""].filter(Boolean).join("  ·  ");
    y += 44; if (who) { g.fillStyle = rgba(R.ink, 0.6); g.font = F(R, 2, 500, 27); g.fillText(clip(g, who, maxW), cx, y); } else y -= 24;
    if (t.body) { y += 52; g.fillStyle = rgba(R.ink, 0.78); g.font = F(R, 2, 500, 29); var bl = wrap(g, fill(t.body, v), maxW, 2); bl.forEach(function (l, k) { g.fillText(l, cx, y + k * 38); }); y += (bl.length - 1) * 38; }
    g.fillStyle = R.ink; var cs = fit(g, v.course, F(R, 0, 800, "@"), 42, maxW, 32), cl = g.measureText(v.course).width > maxW ? (g.font = F(R, 0, 800, 36), wrap(g, v.course, maxW, 2)) : [v.course];
    y += 20 + (cl.length > 1 ? 36 : cs); cl.forEach(function (l, k) { g.fillText(l, cx, y + k * 44); }); y += (cl.length - 1) * 44;
    if (t.extra) { g.fillStyle = rgba(R.ink, 0.7); g.font = F(R, 2, 500, 25); var el = wrap(g, fill(t.extra, v), maxW, 2); el.forEach(function (l, k) { g.fillText(l, cx, y + 38 + k * 34); }); y += 38 + (el.length - 1) * 34; }
    var chips = []; if (R.sh.score && v.score) chips.push(["Final marks", v.score]); if (R.sh.marks && v.marks) chips.push(["Correct answers", v.marks]); if (R.sh.time && v.time) chips.push(["Time taken", v.time]); if (R.sh.date) chips.push(["Date", v.date]);
    if (chips.length) {
      y += 26; var cw = chips.map(function (c) { g.font = F(R, 2, 800, 24); var a = g.measureText(c[1]).width; g.font = F(R, 2, 600, 16); return Math.max(a, g.measureText(c[0].toUpperCase()).width) + 40; }), tot = cw.reduce(function (a, b) { return a + b; }, 0) + (chips.length - 1) * 14;
      var sx = A === "left" ? cx : cx - tot / 2;
      chips.forEach(function (c, i) { g.fillStyle = rgba(R.a, 0.08); rr(g, sx, y, cw[i], 66, 14); g.fill(); g.strokeStyle = rgba(R.a, 0.25); g.lineWidth = 1.5; g.stroke();
        g.textAlign = "center"; g.fillStyle = rgba(R.ink, 0.55); g.font = F(R, 2, 600, 16); g.fillText(c[0].toUpperCase(), sx + cw[i] / 2, y + 24); g.fillStyle = R.a; g.font = F(R, 2, 800, 24); g.fillText(c[1], sx + cw[i] / 2, y + 53); sx += cw[i] + 14; });
      g.textAlign = A === "left" ? "left" : "center"; y += 66;
    }
    // bottom row: signatures · seal · QR
    var sigs = []; if (R.sh.sig1 && (t.s1n || I.s1)) sigs.push([t.s1n, t.s1r, I.s1]); if (R.sh.sig2 && (t.s2n || I.s2)) sigs.push([t.s2n, t.s2r, I.s2]);
    var sy = Math.max(box.sig, y + 150), hasQr = R.sh.qr && d.qr && W.qrcode, mid = box.seal === "mid" && R.sh.seal;
    var slots = box.sigX ? box.sigX : sigs.length === 2 ? [box.x + box.w * 0.24, box.x + box.w * 0.76] : [mid || hasQr ? box.x + box.w * 0.24 : box.x + box.w / 2];
    if (hasQr && !box.qrAt && sigs.length === 2) slots = [box.x + box.w * 0.24, box.x + box.w * 0.7];
    sigs.forEach(function (s, i) { var sx2 = slots[i]; g.textAlign = "center";
      if (s[2]) { var m = s[2], h = 78, w2 = Math.min(280, h * m.naturalWidth / m.naturalHeight), h2 = w2 * m.naturalHeight / m.naturalWidth; g.drawImage(m, sx2 - w2 / 2, sy - 8 - h2, w2, h2); }
      else if (s[0]) { g.fillStyle = R.a; g.font = "400 44px TrnPlayfairI,Georgia,serif"; g.fillText(clip(g, s[0], 300), sx2, sy - 16); }
      g.strokeStyle = rgba(R.ink, 0.5); g.lineWidth = 2; g.beginPath(); g.moveTo(sx2 - 150, sy); g.lineTo(sx2 + 150, sy); g.stroke();
      g.fillStyle = R.ink; g.font = F(R, 2, 800, 23); g.fillText(clip(g, s[0] || "", 320), sx2, sy + 32); g.fillStyle = rgba(R.ink, 0.6); g.font = F(R, 2, 500, 19); g.fillText(clip(g, s[1] || "", 320), sx2, sy + 57); });
    if (R.sh.seal) { if (mid) seal(g, R, box.x + box.w / 2, sy - 40, 66, "PASSED"); else if (box.seal && box.seal.length) seal(g, R, box.seal[0], box.seal[1], box.sealR || 86, "PASSED"); }
    if (hasQr) { var qs = box.qrAt ? 118 : 104, q = box.qrAt || [box.x + box.w - qs, sy - qs + 30];
      if (qrDraw(g, d.qr, q[0], q[1], qs, "#111111")) { g.fillStyle = box.qrInk || rgba(R.ink, 0.5); g.font = "600 14px " + SYS; g.textAlign = "center"; g.fillText("Scan to check", q[0] + qs / 2, q[1] + qs + 20); } }
    var foot = [R.sh.cert && v.cert ? "Certificate no. " + v.cert : "", fill(t.foot, v)].filter(Boolean).join("   ·   ");
    if (foot) { g.fillStyle = box.footInk || rgba(R.ink, 0.5); g.font = F(R, 2, 600, 19); g.textAlign = "center"; g.fillText(clip(g, foot, box.w - 200), box.x + box.w / 2, Math.max(box.foot, sy + 90)); }
  }

  function draw(cv, cert, d) {
    d = d || {}; var R = resolve(cert), v = vars(d);
    if (!v.issuer) v.issuer = fill(R.t.issuer, v);
    cv.width = CW; cv.height = CH;
    return Promise.all([loadFonts(), loadImg(logoSrc(R.img.l)), loadImg(logoSrc(R.img.r)), loadImg(R.img.s1), loadImg(R.img.s2)]).then(function (x) {
      var g = cv.getContext("2d"), box = FRAMES[R.L](g, R); box.L = R.L;
      content(g, R, box, d, v, { l: x[1], r: x[2], s1: x[3], s2: x[4] });
      return cv;
    });
  }
  // small preview of a design with sample data (gallery)
  function thumb(cv, tpl, base, d) {
    var big = document.createElement("canvas"), c = JSON.parse(JSON.stringify(base || defaults())); c.tpl = tpl; c.c = {}; c.font = "";
    return draw(big, c, d || sample()).then(function () { var w = cv.width || 320, h = Math.round(w * CH / CW); cv.width = w; cv.height = h; var g = cv.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(big, 0, 0, w, h); return cv; });
  }
  function sample() { return { name: "Priya Sharma", course: "DPDP Act 2023 — what every vivo team must know", state: "Maharashtra", role: "State BI", emp: "VBI1024", date: Date.now(), score: 88, ok: 9, of: 10, secs: 252, cert: "VBI-ABC123-7F3A2C", qr: "https://example.com/t/ABC123?cert=VBI-ABC123-7F3A2C" }; }
  var jsP = null;
  function lib(src, test) { if (test()) return Promise.resolve(); return new Promise(function (res, rej) { var s = document.createElement("script"); s.src = BASE() + src; s.onload = function () { res(); }; s.onerror = rej; document.head.appendChild(s); }); }
  function pdf(cv) {
    return (jsP = jsP || lib("/vendor/jspdf/jspdf.umd.min.js", function () { return !!(W.jspdf && W.jspdf.jsPDF); })).then(function () {
      var doc = new W.jspdf.jsPDF({ orientation: "landscape", unit: "mm", format: "a4" }); doc.addImage(cv.toDataURL("image/jpeg", 0.94), "JPEG", 0, 0, 297, 210); return doc.output("blob");
    });
  }
  function needQr() { return lib("/vendor/qrcode/qrcode.js", function () { return !!W.qrcode; }).catch(function () { }); }
  W.TRNC = { LIST: LIST, STYLES: STYLES, LAYOUTS: LAYOUTS, TEXT: TEXT, SHOW: SHOW, SHOWN: SHOWN, FONTS: Object.keys(FONTS), draw: draw, thumb: thumb, sample: sample, defaults: defaults, resolve: resolve, fill: fill, vars: vars, pdf: pdf, needQr: needQr, loadFonts: loadFonts, W: CW, H: CH };
})(typeof window !== "undefined" ? window : this);
