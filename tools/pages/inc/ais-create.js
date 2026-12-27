  // ===================== 🎨 Creative designer =====================
  var SIZES = [["post", "Square post", 1080, 1080], ["portrait", "Portrait post", 1080, 1350], ["story", "Status / story", 1080, 1920], ["slide", "Slide 16:9", 1920, 1080], ["a4", "A4 poster", 1240, 1754], ["wide", "Web banner", 1500, 500], ["dp", "Profile picture", 640, 640]];
  var FONTS = [["Sora", "sora", [400, 600, 800]], ["Outfit", "outfit", [400, 600, 800]], ["Manrope", "manrope", [500, 800]], ["Archivo", "archivo", [500, 800, 900]], ["Anton", "anton", [400]], ["Barlow", "barlow", [500, 700]], ["Playfair Display", "playfair", [700, 900]], ["Fraunces", "fraunces", [400, 600, 900]], ["DM Serif Display", "dmserif", [400]], ["IBM Plex Sans", "plex", [400, 600]], ["Space Grotesk", "space", [500, 700]], ["Libre Franklin", "franklin", [400, 600, 800]], ["System", "", [400, 700]]];
  var PAL = ["#415FFF", "#1B1F5E", "#7A4DFF", "#00B2A9", "#1E9E61", "#FF6B35", "#E53935", "#F5B700", "#FFD54A", "#111111", "#4A4F6A", "#FFFFFF"];
  var CR = null, IMGS = {}, IMGD = {}, SEL = null, UNDO = [], REDO = [], CV = null, FONTS_OK = null;
  function loadFonts() {
    if (FONTS_OK) return FONTS_OK;
    var list = []; FONTS.forEach(function (f) { if (f[1]) f[2].forEach(function (w) { try { var ff = new FontFace(f[0], "url(/vendor/fonts/" + f[1] + "-" + w + ".woff2)", { weight: String(w) }); document.fonts.add(ff); list.push(ff.load().catch(function () { })); } catch (e) { } }); });
    try { var pi = new FontFace("Playfair Display", "url(/vendor/fonts/playfair-400-italic.woff2)", { weight: "400", style: "italic" }); document.fonts.add(pi); list.push(pi.load().catch(function () { })); } catch (e) { }
    FONTS_OK = Promise.all(list); return FONTS_OK;
  }
  function loadImg(id, src) { return new Promise(function (ok) { var im = new Image(); im.onload = function () { IMGS[id] = im; IMGD[id] = src; ok(im); }; im.onerror = function () { ok(null); }; im.src = src; }); }
  function uidL() { return "l" + Math.random().toString(36).slice(2, 8); }
  function TX(o) { return Object.assign({ id: uidL(), t: "text", s: "Text", font: "Sora", wt: 800, size: 64, color: "#FFFFFF", align: "left", lh: 1.15, ls: 0, up: false, it: false, bg: "", pad: 0, rad: 0, shadow: false, op: 1 }, o); }
  function RC(o) { return Object.assign({ id: uidL(), t: "rect", fill: "#415FFF", fill2: "", rad: 0, stroke: "", sw: 0, op: 1 }, o); }
  function EL(o) { return Object.assign({ id: uidL(), t: "ellipse", fill: "#FFFFFF", op: 1 }, o); }
  function IM(o) { return Object.assign({ id: uidL(), t: "image", img: "", fit: "cover", rad: 0, op: 1 }, o); }
  // templates: (W, H) → { bg, layers }   (roles: headline, sub, body, bullets, cta, tag, date — filled by ✨ AI words)
  var TPLS = [
    ["offer", "Offer poster", function (W, H) { var m = W * 0.07, u = Math.min(W, H) / 1080; return { bg: { type: "grad", c1: "#1B1F5E", c2: "#415FFF", a: 135, pattern: "glow" }, layers: [
      RC({ x: m, y: m, w: 300 * u, h: 96 * u, fill: "#FFFFFF", rad: 48 * u }), IM({ x: m + 24 * u, y: m + 14 * u, w: 252 * u, h: 68 * u, img: "logo", fit: "contain" }),
      TX({ role: "tag", flowHead: true, s: "LIMITED OFFER", x: m, y: m + 140 * u, w: W * 0.6, h: 60, size: 34 * u, wt: 800, color: "#1B1F5E", bg: "#FFD54A", pad: 16 * u, rad: 40 * u, ls: 2, up: true }),
      TX({ role: "headline", flow: 30 * u, s: "Big festive savings on vivo phones", x: m, y: H * 0.29, w: W - 2 * m, h: 300, size: 88 * u, wt: 900, font: "Archivo", lh: 1.02 }),
      TX({ role: "sub", flow: 24 * u, s: "No-cost EMI · instant cashback · exchange bonus", x: m, y: H * 0.56, w: W - 2 * m, h: 100, size: 40 * u, wt: 500, color: "#DDE3FF" }),
      TX({ role: "bullets", flow: 34 * u, s: "• Zero down payment\n• Up to ₹5,000 off\n• Easy exchange", x: m, y: H * 0.66, w: W * 0.6, h: 160, size: 36 * u, wt: 600, lh: 1.4 }),
      TX({ role: "cta", s: "Visit your nearest store", x: m, y: H - m - 96 * u, w: W * 0.62, h: 80, size: 36 * u, wt: 800, color: "#1B1F5E", bg: "#FFFFFF", pad: 22 * u, rad: 60 * u, align: "center" })] }; }],
    ["launch", "New launch", function (W, H) { var m = W * 0.07, u = Math.min(W, H) / 1080; return { bg: { type: "grad", c1: "#070A1E", c2: "#1B1F5E", a: 160, pattern: "glow2" }, layers: [
      IM({ x: W / 2 - 140 * u, y: m, w: 280 * u, h: 80 * u, img: "logo-w", fit: "contain" }),
      TX({ role: "tag", flowHead: true, s: "NEW LAUNCH", x: W * 0.2, y: m + 120 * u, w: W * 0.6, h: 50, size: 32 * u, wt: 800, color: "#8EA2FF", align: "center", ls: 8, up: true }),
      TX({ role: "headline", flow: 14 * u, s: "The future, in your hands", x: m, y: H * 0.19, w: W - 2 * m, h: 200, size: 92 * u, wt: 800, font: "Sora", align: "center", lh: 1.05 }),
      IM({ x: W * 0.2, y: H * 0.4, w: W * 0.6, h: H * 0.38, img: "", fit: "contain", rad: 24 * u }),
      TX({ role: "sub", s: "Pre-book now at your nearest vivo store", x: m, y: H * 0.81, w: W - 2 * m, h: 80, size: 38 * u, wt: 500, color: "#C9D2FF", align: "center" }),
      TX({ role: "date", s: "Launching soon", x: m, y: H - m - 60 * u, w: W - 2 * m, h: 60, size: 34 * u, wt: 700, color: "#FFD54A", align: "center", ls: 3, up: true })] }; }],
    ["kpi", "KPI highlight", function (W, H) { var m = W * 0.08, u = Math.min(W, H) / 1080; return { bg: { type: "solid", c1: "#FFFFFF" }, layers: [
      RC({ x: 0, y: 0, w: W, h: 18 * u, fill: "#415FFF", fill2: "#7A4DFF" }), IM({ x: m, y: m, w: 260 * u, h: 72 * u, img: "logo", fit: "contain" }),
      TX({ role: "tag", flowHead: true, s: "STATE KPI UPDATE", x: m, y: H * 0.2, w: W - 2 * m, h: 50, size: 32 * u, wt: 800, color: "#415FFF", ls: 4, up: true }),
      TX({ role: "headline", flow: 10 * u, s: "92%", x: m, y: H * 0.26, w: W - 2 * m, h: 260, size: 230 * u, wt: 900, font: "Archivo", color: "#1B1F5E", lh: 1 }),
      TX({ role: "sub", flow: 16 * u, s: "Retailer App usability — highest ever", x: m, y: H * 0.5, w: W - 2 * m, h: 100, size: 48 * u, wt: 700, color: "#141833" }),
      RC({ x: m, y: H * 0.64, w: W - 2 * m, h: H * 0.24, fill: "#EEF0FF", rad: 28 * u }),
      TX({ role: "bullets", s: "• 24 states above target\n• +12 points vs last quarter\n• Bihar & Gujarat lead", x: m + 36 * u, y: H * 0.665, w: W - 2 * m - 72 * u, h: 200, size: 38 * u, wt: 600, color: "#1B1F5E", lh: 1.45 })] }; }],
    ["congrats", "Congratulations", function (W, H) { var m = W * 0.07, u = Math.min(W, H) / 1080, d = Math.min(W, H) * 0.36; return { bg: { type: "grad", c1: "#2A1B5E", c2: "#5B2A86", a: 140, pattern: "confetti" }, layers: [
      TX({ role: "tag", s: "CONGRATULATIONS", x: m, y: H * 0.08, w: W - 2 * m, h: 60, size: 44 * u, wt: 800, color: "#FFD54A", align: "center", ls: 6, up: true }),
      EL({ x: W / 2 - d / 2 - 10 * u, y: H * 0.2 - 10 * u, w: d + 20 * u, h: d + 20 * u, fill: "#FFD54A" }), IM({ x: W / 2 - d / 2, y: H * 0.2, w: d, h: d, img: "", fit: "cover", rad: d / 2 }),
      TX({ role: "headline", flowHead: true, s: "Name Surname", x: m, y: H * 0.2 + d + 50 * u, w: W - 2 * m, h: 120, size: 80 * u, wt: 800, font: "Playfair Display", align: "center" }),
      TX({ role: "sub", flow: 18 * u, s: "Top performer of the month · Bihar", x: m, y: H * 0.2 + d + 170 * u, w: W - 2 * m, h: 80, size: 40 * u, wt: 500, color: "#E9DDFF", align: "center" }),
      IM({ x: W / 2 - 130 * u, y: H - m - 72 * u, w: 260 * u, h: 72 * u, img: "logo-w", fit: "contain" })] }; }],
    ["notice", "Notice / circular", function (W, H) { var m = W * 0.08, u = Math.min(W, H) / 1080; return { bg: { type: "solid", c1: "#FFFFFF" }, layers: [
      RC({ x: 0, y: 0, w: W, h: H * 0.13, fill: "#1B1F5E", fill2: "#415FFF" }), IM({ x: m, y: H * 0.035, w: 250 * u, h: H * 0.06, img: "logo-w", fit: "contain" }),
      TX({ role: "tag", s: "NOTICE", x: W - m - 300 * u, y: H * 0.045, w: 300 * u, h: 50, size: 38 * u, wt: 800, color: "#FFFFFF", align: "right", ls: 6 }),
      TX({ role: "headline", flowHead: true, s: "Q1-2027 KPI changes for all states", x: m, y: H * 0.18, w: W - 2 * m, h: 200, size: 64 * u, wt: 800, color: "#141833", lh: 1.1 }),
      TX({ role: "date", flow: 26 * u, s: "Date: 1 January 2027", x: m, y: H * 0.34, w: W - 2 * m, h: 50, size: 30 * u, wt: 600, color: "#415FFF" }),
      TX({ role: "body", flow: 30 * u, s: "Write the notice here. Keep it short: what changes, from when, who must act and by which date.", x: m, y: H * 0.4, w: W - 2 * m, h: 500, size: 36 * u, wt: 400, font: "IBM Plex Sans", color: "#333849", lh: 1.5 }),
      TX({ role: "cta", s: "— BI Team, vivo India", x: m, y: H - m - 120 * u, w: W - 2 * m, h: 50, size: 32 * u, wt: 700, color: "#1B1F5E" }), RC({ x: 0, y: H - 14 * u, w: W, h: 14 * u, fill: "#415FFF" })] }; }],
    ["invite", "Event / training invite", function (W, H) { var m = W * 0.07, u = Math.min(W, H) / 1080; return { bg: { type: "grad", c1: "#F4F6FF", c2: "#E2E7FF", a: 160, pattern: "dots" }, layers: [
      IM({ x: m, y: m, w: 260 * u, h: 72 * u, img: "logo", fit: "contain" }),
      RC({ x: m, y: H * 0.2, w: 230 * u, h: 250 * u, fill: "#415FFF", fill2: "#7A4DFF", rad: 28 * u }),
      TX({ role: "date", s: "15\nJAN", x: m, y: H * 0.2 + 30 * u, w: 230 * u, h: 200, size: 78 * u, wt: 900, font: "Archivo", align: "center", lh: 1.05 }),
      TX({ role: "tag", flowHead: true, s: "YOU'RE INVITED", x: m + 270 * u, y: H * 0.2 + 10 * u, w: W - 2 * m - 270 * u, h: 50, size: 30 * u, wt: 800, color: "#415FFF", ls: 4 }),
      TX({ role: "headline", flow: 10 * u, s: "vWork training: new material module", x: m + 270 * u, y: H * 0.2 + 60 * u, w: W - 2 * m - 270 * u, h: 220, size: 58 * u, wt: 800, color: "#141833", lh: 1.08 }),
      TX({ role: "sub", s: "11:00 AM · Online (vChat meeting link)", x: m, y: H * 0.5, w: W - 2 * m, h: 80, size: 38 * u, wt: 600, color: "#1B1F5E" }),
      TX({ role: "body", s: "For all state BI teams. Bring your questions on stock and material transfer.", x: m, y: H * 0.58, w: W - 2 * m, h: 200, size: 34 * u, wt: 400, color: "#4A4F6A", lh: 1.45 }),
      TX({ role: "cta", s: "Join on time", x: m, y: H - m - 96 * u, w: 380 * u, h: 80, size: 36 * u, wt: 800, color: "#FFFFFF", bg: "#415FFF", pad: 22 * u, rad: 60 * u, align: "center" })] }; }],
    ["festive", "Festive greeting", function (W, H) { var m = W * 0.08, u = Math.min(W, H) / 1080; return { bg: { type: "grad", c1: "#FF8A3D", c2: "#C2185B", a: 150, pattern: "rings" }, layers: [
      TX({ role: "tag", s: "SEASON'S GREETINGS", x: m, y: H * 0.18, w: W - 2 * m, h: 50, size: 32 * u, wt: 700, color: "#FFE8D6", align: "center", ls: 6 }),
      TX({ role: "headline", flowHead: true, s: "Happy New Year 2027", x: m, y: H * 0.3, w: W - 2 * m, h: 300, size: 110 * u, wt: 400, font: "Playfair Display", it: true, align: "center", lh: 1.05, shadow: true }),
      TX({ role: "sub", flow: 30 * u, s: "Wishing you and your family joy and success", x: m, y: H * 0.62, w: W - 2 * m, h: 100, size: 40 * u, wt: 500, color: "#FFF3EA", align: "center" }),
      RC({ x: W / 2 - 160 * u, y: H - m - 100 * u, w: 320 * u, h: 100 * u, fill: "#FFFFFF", rad: 50 * u }), IM({ x: W / 2 - 125 * u, y: H - m - 86 * u, w: 250 * u, h: 72 * u, img: "logo", fit: "contain" })] }; }],
    ["quote", "Quote card", function (W, H) { var m = W * 0.09, u = Math.min(W, H) / 1080; return { bg: { type: "solid", c1: "#111111" }, layers: [
      TX({ s: "“", x: m - 10 * u, y: H * 0.1, w: 300 * u, h: 300, size: 300 * u, wt: 900, font: "Playfair Display", color: "#415FFF", lh: 1 }),
      TX({ role: "body", flowHead: true, s: "The best way to get retailers on the app is to make their day easier.", x: m, y: H * 0.34, w: W - 2 * m, h: 400, size: 62 * u, wt: 400, font: "Fraunces", color: "#FFFFFF", lh: 1.25 }),
      RC({ flow: 40 * u, x: m, y: H * 0.76, w: 90 * u, h: 8 * u, fill: "#415FFF" }),
      TX({ role: "sub", flow: 24 * u, s: "Name, Role", x: m, y: H * 0.79, w: W - 2 * m, h: 60, size: 36 * u, wt: 600, color: "#BFC5DA" })] }; }],
    ["hiring", "We're hiring / referral", function (W, H) { var m = W * 0.07, u = Math.min(W, H) / 1080; return { bg: { type: "grad", c1: "#00B2A9", c2: "#415FFF", a: 135, pattern: "waves" }, layers: [
      RC({ x: m, y: m, w: 300 * u, h: 96 * u, fill: "#FFFFFF", rad: 48 * u }), IM({ x: m + 24 * u, y: m + 14 * u, w: 252 * u, h: 68 * u, img: "logo", fit: "contain" }),
      TX({ role: "tag", flowHead: true, s: "WE'RE HIRING", x: m, y: H * 0.22, w: W - 2 * m, h: 60, size: 40 * u, wt: 800, color: "#FFFFFF", ls: 6 }),
      TX({ role: "headline", flow: 20 * u, s: "vivo Brand Ambassadors (VBA)", x: m, y: H * 0.29, w: W - 2 * m, h: 240, size: 88 * u, wt: 900, font: "Archivo", lh: 1.03 }),
      TX({ role: "bullets", flow: 30 * u, s: "• Fixed salary + incentives\n• Training by vivo\n• Work at a store near you", x: m, y: H * 0.55, w: W - 2 * m, h: 200, size: 40 * u, wt: 600, lh: 1.45 }),
      TX({ role: "cta", s: "Refer a friend today", x: m, y: H - m - 96 * u, w: 460 * u, h: 80, size: 36 * u, wt: 800, color: "#0B5E5A", bg: "#FFFFFF", pad: 22 * u, rad: 60 * u, align: "center" })] }; }],
    ["photo", "Photo + caption", function (W, H) { var m = W * 0.07, u = Math.min(W, H) / 1080; return { bg: { type: "solid", c1: "#222" }, layers: [
      IM({ x: 0, y: 0, w: W, h: H, img: "", fit: "cover" }), RC({ x: 0, y: H * 0.45, w: W, h: H * 0.55, fill: "rgba(10,12,30,0)", fill2: "rgba(10,12,30,0.88)" }),
      TX({ role: "headline", flowHead: true, s: "Your headline here", x: m, y: H * 0.66, w: W - 2 * m, h: 200, size: 78 * u, wt: 800, lh: 1.05, shadow: true }),
      TX({ role: "sub", flow: 18 * u, s: "A short line about the photo", x: m, y: H * 0.85, w: W - 2 * m, h: 80, size: 36 * u, wt: 500, color: "#E3E7FF" }),
      IM({ x: W - m - 220 * u, y: m, w: 220 * u, h: 62 * u, img: "logo-w", fit: "contain" })] }; }],
    ["blank", "Blank", function () { return { bg: { type: "solid", c1: "#FFFFFF" }, layers: [] }; }],
  ];
  // ---- drawing ----
  function fam(f) { return f && f !== "System" ? '"' + f + '", system-ui, sans-serif' : "system-ui, 'Segoe UI', Roboto, sans-serif"; }
  function wrapLines(g, text, maxW) { var out = []; String(text).split("\n").forEach(function (para) { var words = para.split(/(\s+)/), line = ""; words.forEach(function (w) { var t = line + w; if (g.measureText(t).width > maxW && line.trim()) { out.push(line.replace(/\s+$/, "")); line = w.replace(/^\s+/, ""); } else line = t; }); out.push(line); }); return out; }
  function rr(g, x, y, w, h, r) { r = Math.max(0, Math.min(r || 0, w / 2, h / 2)); g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else { g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); } }
  function drawBg(g, D) {
    var b = D.bg || {}, W = D.w, H = D.h;
    if (b.type === "grad") { var a = (b.a || 135) * Math.PI / 180, dx = Math.cos(a) * W / 2, dy = Math.sin(a) * H / 2, gr = g.createLinearGradient(W / 2 - dx, H / 2 - dy, W / 2 + dx, H / 2 + dy); gr.addColorStop(0, b.c1); gr.addColorStop(1, b.c2 || b.c1); g.fillStyle = gr; } else g.fillStyle = b.c1 || "#fff";
    g.fillRect(0, 0, W, H);
    if (b.type === "image" && IMGS[b.img]) { drawFit(g, IMGS[b.img], 0, 0, W, H, "cover"); if (b.dark) { g.fillStyle = "rgba(0,0,0," + b.dark + ")"; g.fillRect(0, 0, W, H); } }
    var p = b.pattern, s = Math.min(W, H); if (!p) return; g.save();
    if (p === "glow" || p === "glow2") { [[0.85, 0.12, 0.55, p === "glow" ? "rgba(122,77,255,.55)" : "rgba(65,95,255,.6)"], [0.1, 0.95, 0.45, p === "glow" ? "rgba(0,178,169,.35)" : "rgba(122,77,255,.45)"]].forEach(function (c) { var r = s * c[2], gr2 = g.createRadialGradient(W * c[0], H * c[1], 0, W * c[0], H * c[1], r); gr2.addColorStop(0, c[3]); gr2.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr2; g.fillRect(0, 0, W, H); }); }
    if (p === "dots") { g.fillStyle = "rgba(65,95,255,.12)"; for (var y = s * 0.04; y < H; y += s * 0.045) for (var x = s * 0.04; x < W; x += s * 0.045) { g.beginPath(); g.arc(x, y, s * 0.005, 0, 7); g.fill(); } }
    if (p === "waves") { g.strokeStyle = "rgba(255,255,255,.12)"; g.lineWidth = s * 0.006; for (var k = 0; k < 12; k++) { g.beginPath(); for (var x2 = 0; x2 <= W; x2 += 10) { var y2 = H * (0.55 + k * 0.04) + Math.sin(x2 / W * Math.PI * 2 + k * 0.6) * s * 0.04; x2 ? g.lineTo(x2, y2) : g.moveTo(x2, y2); } g.stroke(); } }
    if (p === "rings") { g.strokeStyle = "rgba(255,255,255,.16)"; for (var r2 = 1; r2 < 9; r2++) { g.lineWidth = s * (r2 % 2 ? 0.004 : 0.01); g.beginPath(); g.arc(W * 0.5, H * 0.45, s * 0.08 * r2, 0, 7); g.stroke(); } }
    if (p === "confetti") { var seed = 7, rnd = function () { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }, cols = ["#FFD54A", "#FF6B9D", "#7AE2FF", "#FFFFFF"]; for (var i = 0; i < 70; i++) { g.fillStyle = cols[i % 4]; g.globalAlpha = 0.5 + rnd() * 0.4; g.save(); g.translate(rnd() * W, rnd() * H); g.rotate(rnd() * 3); g.fillRect(0, 0, s * 0.018, s * 0.008); g.restore(); } g.globalAlpha = 1; }
    if (p === "grid") { g.strokeStyle = "rgba(255,255,255,.08)"; g.lineWidth = 1.5; for (var gx = 0; gx < W; gx += s * 0.06) { g.beginPath(); g.moveTo(gx, 0); g.lineTo(gx, H); g.stroke(); } for (var gy = 0; gy < H; gy += s * 0.06) { g.beginPath(); g.moveTo(0, gy); g.lineTo(W, gy); g.stroke(); } }
    g.restore();
  }
  function drawFit(g, im, x, y, w, h, fit) { var iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, k = fit === "contain" ? Math.min(w / iw, h / ih) : Math.max(w / iw, h / ih), dw = iw * k, dh = ih * k; g.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh); }
  function drawLayer(g, L, edit) {
    g.save(); g.globalAlpha = L.op == null ? 1 : L.op;
    if (L.t === "rect") { if (L.fill2) { var gr = g.createLinearGradient(L.x, L.y, L.x, L.y + L.h); gr.addColorStop(0, L.fill); gr.addColorStop(1, L.fill2); g.fillStyle = gr; } else g.fillStyle = L.fill; rr(g, L.x, L.y, L.w, L.h, L.rad); g.fill(); if (L.stroke && L.sw) { g.strokeStyle = L.stroke; g.lineWidth = L.sw; g.stroke(); } }
    else if (L.t === "ellipse") { g.fillStyle = L.fill; g.beginPath(); g.ellipse(L.x + L.w / 2, L.y + L.h / 2, Math.abs(L.w / 2), Math.abs(L.h / 2), 0, 0, 7); g.fill(); }
    else if (L.t === "image") {
      var im = IMGS[L.img];
      g.save(); rr(g, L.x, L.y, L.w, L.h, L.rad); g.clip();
      if (im) drawFit(g, im, L.x, L.y, L.w, L.h, L.fit);
      else if (edit) { g.fillStyle = "rgba(255,255,255,.18)"; g.fillRect(L.x, L.y, L.w, L.h); g.setLineDash([16, 12]); g.strokeStyle = "rgba(160,170,210,.9)"; g.lineWidth = 4; g.strokeRect(L.x + 2, L.y + 2, L.w - 4, L.h - 4); g.setLineDash([]); g.fillStyle = "rgba(120,130,170,.95)"; g.font = "600 " + Math.max(20, Math.min(48, Math.min(L.w, L.h) / 9)) + "px system-ui"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("🖼 Tap, then “Photo”", L.x + L.w / 2, L.y + L.h / 2); }
      g.restore();
    } else if (L.t === "text") {
      var txt = L.up ? String(L.s).toUpperCase() : String(L.s), pad = L.pad || 0;
      g.font = (L.it ? "italic " : "") + L.wt + " " + L.size + "px " + fam(L.font);
      if ("letterSpacing" in g) g.letterSpacing = (L.ls || 0) + "px";
      var ls = wrapLines(g, txt, Math.max(10, L.w - 2 * pad)), lh = L.size * (L.lh || 1.15), th = ls.length * lh + 2 * pad;
      L._h = th;
      var widest = Math.max.apply(null, ls.map(function (l) { return g.measureText(l).width; }));
      if (L.bg) { var bw = Math.min(L.w, widest + 2 * pad), bx = L.align === "center" ? L.x + (L.w - bw) / 2 : L.align === "right" ? L.x + L.w - bw : L.x; g.fillStyle = L.bg; rr(g, bx, L.y, bw, th, L.rad); g.fill(); }
      g.fillStyle = L.color; g.textBaseline = "alphabetic"; g.textAlign = L.align || "left";
      if (L.shadow) { g.shadowColor = "rgba(0,0,0,.45)"; g.shadowBlur = L.size * 0.25; g.shadowOffsetY = L.size * 0.06; }
      var tx = L.align === "center" ? L.x + L.w / 2 : L.align === "right" ? L.x + L.w - pad : L.x + pad;
      ls.forEach(function (l, i) { g.fillText(l, tx, L.y + pad + i * lh + L.size * 0.9 + (lh - L.size) / 2); });
    }
    g.restore();
  }
  function hOf(L) { return L.t === "text" ? (L._h || L.size * 1.2) : L.h; }
  function render(g, D, edit, scale) {
    g.save(); if (scale) g.scale(scale, scale);
    drawBg(g, D); D.layers.forEach(function (L) { drawLayer(g, L, edit); });
    if (edit && SEL) { var L = D.layers.find(function (x) { return x.id === SEL; }); if (L) { var k = D.w / (CV ? CV.getBoundingClientRect().width || D.w : D.w), hh = hOf(L); g.strokeStyle = "#4D5BF9"; g.lineWidth = 3 * k; g.setLineDash([10 * k, 6 * k]); g.strokeRect(L.x, L.y, L.w, hh); g.setLineDash([]); g.fillStyle = "#4D5BF9"; g.strokeStyle = "#fff"; g.beginPath(); g.arc(L.x + L.w, L.y + hh, 13 * k, 0, 7); g.fill(); g.lineWidth = 3 * k; g.stroke(); } }
    if (edit && GUIDE) { g.strokeStyle = "#FF3D7F"; g.lineWidth = 2; g.beginPath(); g.moveTo(D.w / 2, 0); g.lineTo(D.w / 2, D.h); g.stroke(); }
    g.restore();
  }
  var GUIDE = false, DRAG = null, SCR = null;
  function reflow(D) {   // stack the text of a template (tag → headline → sub → points) so longer words never overlap
    SCR = SCR || document.createElement("canvas"); SCR.width = 8; SCR.height = 8; var g = SCR.getContext("2d");
    var last = null; D.layers.forEach(function (L) { if (L.t === "text") { g.save(); drawLayer(g, L, false); g.restore(); } if (L.flowHead) last = L; else if (L.flow != null && last) { L.y = last.y + hOf(last) + L.flow; last = L; } });
  }
  function redraw() { if (!CV || !CR) return; CV.width = CR.w; CV.height = CR.h; render(CV.getContext("2d"), CR, true); }
  function snap() { UNDO.push(JSON.stringify(CR)); if (UNDO.length > 60) UNDO.shift(); REDO = []; }
  function selL() { return CR && CR.layers.find(function (x) { return x.id === SEL; }); }
  function prepImages() {   // logos for light and dark backgrounds
    var p = []; if (!IMGS.logo) p.push(loadImg("logo", "brand-logo.png"));
    return Promise.all(p).then(function () {
      if (!IMGS["logo-w"] && IMGS.logo) { var im = IMGS.logo, c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; var g = c.getContext("2d"); g.drawImage(im, 0, 0); var d = g.getImageData(0, 0, c.width, c.height); for (var i = 0; i < d.data.length; i += 4) { var lum = d.data[i] * 0.3 + d.data[i + 1] * 0.59 + d.data[i + 2] * 0.11; if (lum > 225) d.data[i + 3] = 0; else { d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; } } g.putImageData(d, 0, 0); return loadImg("logo-w", c.toDataURL("image/png")); }
    });
  }
  function applyTpl(id, W, H, keepText) {
    var t = TPLS.find(function (x) { return x[0] === id; }) || TPLS[0], d = t[2](W, H), old = CR ? CR.layers : [];
    if (keepText) d.layers.forEach(function (L) { if (L.role) { var o = old.find(function (x) { return x.role === L.role && x.t === "text" && x.edited; }); if (o) { L.s = o.s; L.edited = true; } } if (L.t === "image" && !L.img) { var oi = old.find(function (x) { return x.t === "image" && x.img && x.img.indexOf("logo") !== 0; }); if (oi) L.img = oi.img; } });
    CR = { w: W, h: H, bg: d.bg, layers: d.layers, tpl: id, name: CR && CR.name || t[1] }; SEL = null; reflow(CR);
  }
  function resizeDoc(W, H) { var sx = W / CR.w, sy = H / CR.h, k = Math.min(sx, sy); CR.layers.forEach(function (L) { L.x *= sx; L.y *= sy; L.w *= L.t === "text" ? sx : sx; L.h *= sy; if (L.t === "image" && L.fit === "contain") { L.h = L.h / sy * k; L.w = L.w / sx * k; } if (L.size) L.size *= k; if (L.pad) L.pad *= k; if (L.rad) L.rad *= k; }); CR.w = W; CR.h = H; }
  function creative(pre) {
    pre = pre || {}; VIEW.innerHTML = ""; VIEW.appendChild(back());
    var c = h('<div class="card" style="padding:10px"><div class="tbar" id="tb"></div><div class="dz"><div><div class="stagew"><canvas id="cv"></canvas></div><div class="hint" style="text-align:center">Tap to select · drag to move · drag the blue dot to resize · double-tap text to edit</div></div><div class="pan" id="pan"></div></div></div>');
    VIEW.appendChild(c);
    var ex = h('<div class="card"><h3>💾 Save the creative</h3><div id="fmt"></div><div id="tgt"></div><div class="row" style="margin-top:10px"><button class="btn pri" id="sv">⬇ Make the file</button><button class="btn sec" id="ds">⭐ Keep this design</button></div><div id="res"></div></div>');
    VIEW.appendChild(ex);
    CV = c.querySelector("#cv");
    var pan = c.querySelector("#pan"), fmt = "png";
    chips(ex.querySelector("#fmt"), [["png", "PNG (sharpest)"], ["jpg", "JPG (smaller)"], ["pdf", "PDF (print)"]], fmt, function (v) { fmt = v; });
    var getT = targetPicker(ex.querySelector("#tgt"), "image", 1e12, function () { });
    var TB = [["↶", "Undo", function () { if (!UNDO.length) return; REDO.push(JSON.stringify(CR)); CR = JSON.parse(UNDO.pop()); SEL = null; panel(); redraw(); }], ["↷", "Redo", function () { if (!REDO.length) return; UNDO.push(JSON.stringify(CR)); CR = JSON.parse(REDO.pop()); SEL = null; panel(); redraw(); }],
      ["＋ Text", "", function () { snap(); var L = TX({ s: "Double-tap to edit", x: CR.w * 0.1, y: CR.h * 0.4, w: CR.w * 0.8, h: 100, size: Math.round(CR.w / 15), color: CR.bg.type === "solid" && /^#f|^#e|^#d/i.test(CR.bg.c1) ? "#141833" : "#FFFFFF" }); CR.layers.push(L); SEL = L.id; panel(); redraw(); }],
      ["▭ Shape", "", function () { snap(); var L = RC({ x: CR.w * 0.3, y: CR.h * 0.3, w: CR.w * 0.4, h: CR.h * 0.2, rad: 24 }); CR.layers.push(L); SEL = L.id; panel(); redraw(); }],
      ["◯ Circle", "", function () { snap(); var s = Math.min(CR.w, CR.h) * 0.3, L = EL({ x: CR.w / 2 - s / 2, y: CR.h / 2 - s / 2, w: s, h: s, fill: "#FFD54A" }); CR.layers.push(L); SEL = L.id; panel(); redraw(); }],
      ["🖼 Photo", "", function () { addPhoto(); }],
      ["🏷 Logo", "", function () { snap(); var w = CR.w * 0.28, L = IM({ x: CR.w * 0.07, y: CR.h * 0.05, w: w, h: w * 0.3, img: CR.bg.type === "solid" && /^#f|^#e/i.test(CR.bg.c1) ? "logo" : "logo-w", fit: "contain" }); CR.layers.push(L); SEL = L.id; panel(); redraw(); }],
      ["😀 Emoji", "", function () { snap(); var e = ["🎉", "🔥", "📱", "⭐", "✅", "🏆", "🎁", "💰", "📣", "🚀"][Math.floor(Math.random() * 10)], L = TX({ s: e, x: CR.w * 0.42, y: CR.h * 0.42, w: CR.w * 0.2, h: 100, size: CR.w * 0.12, align: "center", wt: 400 }); CR.layers.push(L); SEL = L.id; panel(); redraw(); }],
      ["✨ AI words", "", function () { SEL = null; panel("ai"); }], ["🤖 AI picture", "", function () { SEL = null; panel("aipic"); }], ["📐 Size & look", "", function () { SEL = null; panel(); }]];
    var tb = c.querySelector("#tb"); TB.forEach(function (x) { var b = h("<button" + (x[1] ? ' title="' + x[1] + '"' : "") + ">" + x[0] + "</button>"); b.onclick = x[2]; tb.appendChild(b); });
    function addPhoto() { pickFile("image/*").then(function (fs) { if (!fs[0]) return; AIS.image.load(fs[0]).then(function (hd) { var k = Math.min(1, 2000 / Math.max(hd.w, hd.h)), cv = AIS.drawScaled(hd.src, hd.w, hd.h, Math.round(hd.w * k), Math.round(hd.h * k)); var d = canvasOf(cv).toDataURL(hd.alpha ? "image/png" : "image/jpeg", 0.9), id = "p" + Date.now(); return loadImg(id, d).then(function () { snap(); var L = selL(); if (L && L.t === "image" && (!L.img || L.img.indexOf("logo") !== 0)) L.img = id; else { var w = CR.w * 0.6, hh = w * hd.h / hd.w; L = IM({ x: (CR.w - w) / 2, y: (CR.h - hh) / 2, w: w, h: hh, img: id, fit: "cover", rad: 16 }); CR.layers.push(L); SEL = L.id; } panel(); redraw(); }); }).catch(function (e) { toast(e.message || "Couldn't open the photo"); }); }); }
    // ---- pointer: select, move, resize, double-tap to edit ----
    var pt = function (e) { var r = CV.getBoundingClientRect(); return { x: (e.clientX - r.left) * CR.w / r.width, y: (e.clientY - r.top) * CR.h / r.height, k: CR.w / r.width }; };
    var lastTap = 0;
    CV.addEventListener("pointerdown", function (e) {
      var p = pt(e), L = selL();
      if (L && Math.hypot(p.x - (L.x + L.w), p.y - (L.y + hOf(L))) < 26 * p.k) { snap(); DRAG = { mode: "rs", p: p, o: { w: L.w, h: L.h, size: L.size, ar: L.h / L.w } }; CV.setPointerCapture(e.pointerId); return; }
      var hit = null; for (var i = CR.layers.length - 1; i >= 0; i--) { var x = CR.layers[i]; if (x.lock) continue; if (p.x >= x.x && p.x <= x.x + x.w && p.y >= x.y && p.y <= x.y + hOf(x)) { hit = x; break; } }
      if (hit) { if (SEL !== hit.id) { SEL = hit.id; panel(); } snap(); DRAG = { mode: "mv", p: p, o: { x: hit.x, y: hit.y } }; CV.setPointerCapture(e.pointerId); var now = Date.now(); if (hit.t === "text" && now - lastTap < 350) { var ta = pan.querySelector("#tx"); if (ta) { ta.focus(); ta.select(); } } lastTap = now; }
      else { SEL = null; panel(); }
      redraw();
    });
    CV.addEventListener("pointermove", function (e) {
      if (!DRAG) return; var p = pt(e), L = selL(); if (!L) return;
      if (DRAG.mode === "mv") { L.x = DRAG.o.x + p.x - DRAG.p.x; L.y = DRAG.o.y + p.y - DRAG.p.y; var cx = L.x + L.w / 2; GUIDE = Math.abs(cx - CR.w / 2) < 10 * p.k; if (GUIDE) L.x = CR.w / 2 - L.w / 2; }
      else { var nw = Math.max(20, DRAG.o.w + p.x - DRAG.p.x); if (L.t === "text") { L.w = nw; } else if (L.t === "image" && !e.shiftKey && L.fit === "contain") { L.w = nw; L.h = nw * DRAG.o.ar; } else { L.w = nw; L.h = Math.max(10, DRAG.o.h + p.y - DRAG.p.y); } }
      redraw();
    });
    ["pointerup", "pointercancel"].forEach(function (ev) { CV.addEventListener(ev, function () { if (DRAG) { DRAG = null; GUIDE = false; redraw(); panel(); } }); });
    document.onkeydown = function (e) { if (!CR || !SEL || /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName)) return; var L = selL(); if (!L) return; var st = e.shiftKey ? 10 : 2; if (e.key === "Delete" || e.key === "Backspace") { snap(); CR.layers = CR.layers.filter(function (x) { return x !== L; }); SEL = null; panel(); redraw(); e.preventDefault(); } else if (/^Arrow/.test(e.key)) { L.x += e.key === "ArrowLeft" ? -st : e.key === "ArrowRight" ? st : 0; L.y += e.key === "ArrowUp" ? -st : e.key === "ArrowDown" ? st : 0; redraw(); e.preventDefault(); } };
    // ---- side panel ----
    function inp(label, html) { return '<label class="lb">' + label + "</label>" + html; }
    function colorRow(id, val) { return '<div class="row"><input type="color" id="' + id + '" value="' + (/^#[0-9a-f]{6}$/i.test(val) ? val : "#ffffff") + '"><div class="sw" data-for="' + id + '">' + PAL.map(function (p) { return '<i style="background:' + p + '" data-c="' + p + '"></i>'; }).join("") + "</div></div>"; }
    function wireColor(id, set) { var i = pan.querySelector("#" + id); if (!i) return; i.oninput = function () { set(i.value); redraw(); }; i.onchange = function () { panel(); }; pan.querySelectorAll('.sw[data-for="' + id + '"] i').forEach(function (s) { s.onclick = function () { snap(); set(s.getAttribute("data-c")); i.value = s.getAttribute("data-c"); redraw(); }; }); }
    function layersList() { return "<h4>Layers</h4>" + CR.layers.slice().reverse().map(function (L) { var nm = L.t === "text" ? "T  " + String(L.s).split("\n")[0].slice(0, 26) : L.t === "image" ? (String(L.img).indexOf("logo") === 0 ? "🏷 Logo" : "🖼 Photo") : L.t === "rect" ? "▭ Shape" : "◯ Circle"; return '<div class="lyr' + (L.id === SEL ? " on" : "") + '" data-id="' + L.id + '"><span>' + esc(nm) + '</span><button data-a="up" title="Forward">▲</button><button data-a="dn" title="Back">▼</button><button data-a="lk" title="Lock">' + (L.lock ? "🔒" : "🔓") + "</button></div>"; }).join(""); }
    function wireLayers() { pan.querySelectorAll(".lyr").forEach(function (r) { var id = r.getAttribute("data-id"); r.onclick = function (e) { var a = e.target.getAttribute("data-a"), i = CR.layers.findIndex(function (x) { return x.id === id; }), L = CR.layers[i]; if (a === "up" && i < CR.layers.length - 1) { snap(); CR.layers.splice(i, 1); CR.layers.splice(i + 1, 0, L); } else if (a === "dn" && i > 0) { snap(); CR.layers.splice(i, 1); CR.layers.splice(i - 1, 0, L); } else if (a === "lk") L.lock = !L.lock; else SEL = id; panel(); redraw(); }; }); }
    function panel(mode) {
      var L = selL(); pan.innerHTML = "";
      if (mode === "ai") {
        pan.innerHTML = '<h4>✨ AI writes the words</h4><textarea class="in" id="ab" placeholder="What is it about? e.g. Year-end offer on vivo V-series: no-cost EMI, ₹3,000 cashback with HDFC, till 31 Dec"></textarea><div id="lg"></div><button class="btn pri block" id="ag" style="margin-top:8px">✨ Write the words</button><div id="ao"></div><div class="hint">Words go into the headline, sub-line, points and button of this design. Check offers and dates before sharing.</div>';
        var getL = langPick(pan.querySelector("#lg"));
        pan.querySelector("#ag").onclick = function () { var b = pan.querySelector("#ab").value.trim(); if (!b) return toast("Write what it is about"); var ao = pan.querySelector("#ao"); ao.innerHTML = ""; var pb = pbar(ao, "Writing…"); aiJob({ action: "ais-write", kind: "copy", brief: b, lang: getL(), opts: { type: (TPLS.find(function (x) { return x[0] === CR.tpl; }) || [0, "poster"])[1] + " " + CR.w + "x" + CR.h } }, function (s) { pb.set(Math.min(0.9, 0.1 + s / 25), "Writing… " + s + " s"); }).then(function (r) {
          pb.done(); snap(); var set = function (role, v) { if (!v) return; CR.layers.forEach(function (x) { if (x.role === role && x.t === "text") { x.s = v; x.edited = true; } }); };
          set("headline", r.headline); set("sub", r.sub); set("body", r.body || r.sub); set("cta", r.cta); set("tag", r.tag); set("date", r.date); if (r.bullets && r.bullets.length) set("bullets", r.bullets.map(function (x) { return "• " + x; }).join("\n"));
          reflow(CR); redraw(); tl("creative:ai");
          var opts = (r.options || []).filter(function (o) { return o && o.headline; }); if (opts.length) { ao.appendChild(h('<div class="mini" style="margin-top:8px">Other headlines — tap to use:</div>')); opts.forEach(function (o) { var bt = h('<button class="btn ghost sm" style="margin:4px 4px 0 0">' + esc(o.headline) + "</button>"); bt.onclick = function () { snap(); set("headline", o.headline); if (o.sub) set("sub", o.sub); reflow(CR); redraw(); }; ao.appendChild(bt); }); }
          if (r.hashtags && r.hashtags.length) ao.appendChild(h('<div class="hint">Caption tags: ' + esc(r.hashtags.join(" ")) + "</div>"));
        }).catch(function (e) { pb.done(); errBox(ao, e); }); };
        return;
      }
      if (mode === "aipic") {
        pan.innerHTML = '<h4>🤖 AI picture</h4><textarea class="in" id="pd" placeholder="Describe the picture, e.g. modern phone store at night with warm lights, blurred, premium look"></textarea><div class="chips" id="pu"></div><button class="btn pri block" id="pg" style="margin-top:8px">🤖 Make the picture</button><div id="po"></div><div class="hint">No words or logos are drawn by the AI — your text stays editable on top.</div>';
        var use = "bg"; chips(pan.querySelector("#pu"), [["bg", "As background"], ["layer", "As a photo layer"]], use, function (v) { use = v; });
        aiStatus().then(function (s) { if (!s.img) pan.querySelector("#po").appendChild(h('<div class="hint" style="color:#9A5B00">⚠️ Needs a Google Gemini key with picture access (🔀 AI Router). You can add your own photo instead.</div>')); });
        pan.querySelector("#pg").onclick = function () { var d = pan.querySelector("#pd").value.trim(); if (!d) return toast("Describe the picture"); var po = pan.querySelector("#po"); po.innerHTML = ""; var pb = pbar(po, "Drawing…"); var R = CR.w / CR.h, ratio = [["1:1", 1], ["4:5", 0.8], ["9:16", 0.5625], ["16:9", 1.778], ["3:4", 0.75], ["4:3", 1.333], ["21:9", 2.33]].reduce(function (a, b) { return Math.abs(b[1] - R) < Math.abs(a[1] - R) ? b : a; })[0];
          aiJob({ action: "ais-img", mode: "generate", note: d, ratio: ratio }, function (s) { pb.set(Math.min(0.92, 0.1 + s / 80), "Drawing… " + s + " s"); }).then(function (r) { pb.done(); var id = "ai" + Date.now(); return loadImg(id, r.img).then(function () { snap(); if (use === "bg") CR.bg = { type: "image", img: id, dark: 0.25, c1: "#000" }; else { var w = CR.w * 0.7, im = IMGS[id], hh = w * im.naturalHeight / im.naturalWidth; var L2 = IM({ x: (CR.w - w) / 2, y: (CR.h - hh) / 2, w: w, h: hh, img: id, rad: 20 }); CR.layers.push(L2); SEL = L2.id; } panel(); redraw(); tl("creative:aipic"); }); }).catch(function (e) { pb.done(); errBox(po, e); }); };
        return;
      }
      if (!L) {
        var szs = SIZES.map(function (s) { return '<option value="' + s[0] + '"' + (s[2] === CR.w && s[3] === CR.h ? " selected" : "") + ">" + s[1] + " · " + s[2] + "×" + s[3] + "</option>"; }).join("");
        pan.innerHTML = "<h4>Templates</h4><div class=\"tpls\" id=\"tp\"></div><h4>Size</h4><select class=\"in\" id=\"sz\">" + szs + '</select><h4>Background</h4><div id="bgt"></div><div id="bgc"></div><h4>My designs</h4><div id="my" class="mini">—</div>' + layersList();
        var tp = pan.querySelector("#tp"); TPLS.forEach(function (t) { var b = h('<button title="' + esc(t[1]) + '"><canvas width="160" height="' + Math.round(160 * CR.h / CR.w) + '" style="width:100%;display:block;border-radius:6px;margin-bottom:3px"></canvas>' + esc(t[1]) + "</button>"); var cc = b.querySelector("canvas"), d = t[2](CR.w, CR.h); reflow({ layers: d.layers }); render(cc.getContext("2d"), { w: CR.w, h: CR.h, bg: d.bg, layers: d.layers }, false, 160 / CR.w); b.onclick = function () { snap(); applyTpl(t[0], CR.w, CR.h, true); panel(); redraw(); }; tp.appendChild(b); });
        pan.querySelector("#sz").onchange = function () { var s = SIZES.find(function (x) { return x[0] === this.value; }, this); snap(); resizeDoc(s[2], s[3]); reflow(CR); panel(); redraw(); };
        var bg = CR.bg;
        chips(pan.querySelector("#bgt"), [["solid", "Colour"], ["grad", "Gradient"], ["image", "Photo"]], bg.type, function (v) { snap(); if (v === "image") { pickFile("image/*").then(function (fs) { if (!fs[0]) return; AIS.image.load(fs[0]).then(function (hd) { var k = Math.min(1, 2400 / Math.max(hd.w, hd.h)); var d = canvasOf(AIS.drawScaled(hd.src, hd.w, hd.h, Math.round(hd.w * k), Math.round(hd.h * k))).toDataURL("image/jpeg", 0.9), id = "bg" + Date.now(); return loadImg(id, d).then(function () { CR.bg = { type: "image", img: id, dark: 0.2, c1: "#000" }; panel(); redraw(); }); }); }); return; } bg.type = v; if (v === "grad" && !bg.c2) bg.c2 = "#7A4DFF"; panel(); redraw(); });
        var bgc = pan.querySelector("#bgc");
        if (bg.type === "image") { bgc.innerHTML = '<div class="sl"><label>Darken</label><input type="range" min="0" max="80" id="dk" value="' + Math.round((bg.dark || 0) * 100) + '"><span></span></div>'; pan.querySelector("#dk").oninput = function () { bg.dark = this.value / 100; redraw(); }; }
        else {
          bgc.innerHTML = inp(bg.type === "grad" ? "From" : "Colour", colorRow("c1", bg.c1)) + (bg.type === "grad" ? inp("To", colorRow("c2", bg.c2)) + '<div class="sl"><label>Angle</label><input type="range" min="0" max="360" id="ang" value="' + (bg.a || 135) + '"><span></span></div>' : "") + inp("Pattern", '<select class="in" id="pat"><option value="">None</option><option value="glow">Glow</option><option value="glow2">Soft glow</option><option value="dots">Dots</option><option value="waves">Waves</option><option value="rings">Rings</option><option value="confetti">Confetti</option><option value="grid">Grid</option></select>');
          wireColor("c1", function (v) { bg.c1 = v; }); wireColor("c2", function (v) { bg.c2 = v; });
          var an = pan.querySelector("#ang"); if (an) an.oninput = function () { bg.a = +this.value; redraw(); };
          pan.querySelector("#pat").value = bg.pattern || ""; pan.querySelector("#pat").onchange = function () { snap(); bg.pattern = this.value; redraw(); };
        }
        kv("get", "designs").then(function (list) { var my = pan.querySelector("#my"); if (!my || !list || !list.length) return; my.innerHTML = ""; list.forEach(function (d, i) { var it = h('<div class="lyr"><span>⭐ ' + esc(d.name || "Design") + " · " + new Date(d.at).toLocaleDateString("en-IN") + '</span><button data-a="o">Open</button><button data-a="x">🗑</button></div>'); it.querySelector('[data-a="o"]').onclick = function () { Promise.all(Object.keys(d.imgs || {}).map(function (k) { return IMGS[k] ? null : loadImg(k, d.imgs[k]); })).then(function () { CR = JSON.parse(JSON.stringify(d.cr)); SEL = null; UNDO = []; panel(); redraw(); }); }; it.querySelector('[data-a="x"]').onclick = function () { list.splice(i, 1); kv("put", "designs", list).then(function () { panel(); }); }; my.appendChild(it); }); }).catch(function () { });
        wireLayers(); return;
      }
      var html = "";
      if (L.t === "text") {
        html += inp("Text", '<textarea class="in" id="tx" style="min-height:70px"></textarea>') + inp("Font", '<select class="in" id="ff">' + FONTS.map(function (f) { return '<option value="' + f[0] + '"' + (f[0] === L.font ? " selected" : "") + ">" + f[0] + "</option>"; }).join("") + "</select>") +
          '<div class="g2">' + inp("Size", '<input class="in" type="number" id="fs" value="' + Math.round(L.size) + '">') + inp("Weight", '<select class="in" id="fw">' + [300, 400, 500, 600, 700, 800, 900].map(function (w) { return "<option" + (w === +L.wt ? " selected" : "") + ">" + w + "</option>"; }).join("") + "</select>") + "</div>" +
          inp("Colour", colorRow("fc", L.color)) + '<div class="chips" id="al"></div><div class="chips" id="sty"></div>' +
          '<div class="sl"><label>Line gap</label><input type="range" min="80" max="200" id="lh" value="' + Math.round((L.lh || 1.15) * 100) + '"><span></span></div><div class="sl"><label>Letter gap</label><input type="range" min="-4" max="20" id="lsp" value="' + (L.ls || 0) + '"><span></span></div>' +
          inp("Box behind text", colorRow("bgx", L.bg || "#ffffff") + '<div class="row" style="margin-top:4px"><button class="btn ghost sm" id="nobg">No box</button><div class="sl" style="flex:1;margin:0"><label>Padding</label><input type="range" min="0" max="80" id="pad" value="' + Math.round(L.pad || 0) + '"><span></span></div></div>');
      } else if (L.t === "rect" || L.t === "ellipse") {
        html += inp("Fill", colorRow("f1", L.fill)) + (L.t === "rect" ? inp("Gradient to (optional)", colorRow("f2", L.fill2 || "#ffffff") + '<button class="btn ghost sm" id="nof2" style="margin-top:4px">No gradient</button>') + '<div class="sl"><label>Round corners</label><input type="range" min="0" max="300" id="rad" value="' + Math.round(L.rad || 0) + '"><span></span></div>' : "");
      } else if (L.t === "image") {
        html += '<div class="row"><button class="btn sec sm" id="rp">🖼 ' + (L.img ? "Replace photo" : "Add photo") + '</button></div><div class="chips" id="fit"></div><div class="sl"><label>Round corners</label><input type="range" min="0" max="600" id="rad" value="' + Math.round(L.rad || 0) + '"><span></span></div>';
      }
      html += '<div class="sl"><label>See-through</label><input type="range" min="10" max="100" id="op" value="' + Math.round((L.op == null ? 1 : L.op) * 100) + '"><span></span></div><div class="row" style="margin-top:8px"><button class="btn ghost sm" id="dup">⧉ Duplicate</button><button class="btn ghost sm" id="cx">↔ Centre</button><button class="btn danger sm" id="del">🗑 Delete</button><button class="btn ghost sm" id="done">✓ Done</button></div>' + layersList();
      pan.innerHTML = "<h4>" + (L.t === "text" ? "Text" : L.t === "image" ? "Photo" : "Shape") + "</h4>" + html;
      var on = function (id, ev, fn) { var x = pan.querySelector("#" + id); if (x) x[ev] = fn; };
      if (L.t === "text") {
        var ta = pan.querySelector("#tx"); ta.value = L.s; ta.onfocus = function () { snap(); }; ta.oninput = function () { L.s = ta.value; L.edited = true; redraw(); };
        on("ff", "onchange", function () { snap(); L.font = this.value; var f = FONTS.find(function (x) { return x[0] === L.font; }); if (f && f[2].indexOf(+L.wt) < 0) L.wt = f[2][f[2].length - 1]; panel(); redraw(); });
        on("fs", "oninput", function () { L.size = Math.max(6, +this.value || 10); redraw(); }); on("fw", "onchange", function () { snap(); L.wt = +this.value; redraw(); });
        wireColor("fc", function (v) { L.color = v; }); wireColor("bgx", function (v) { L.bg = v; if (!L.pad) L.pad = Math.round(L.size * 0.35); });
        on("nobg", "onclick", function () { snap(); L.bg = ""; redraw(); }); on("pad", "oninput", function () { L.pad = +this.value; redraw(); });
        on("lh", "oninput", function () { L.lh = this.value / 100; redraw(); }); on("lsp", "oninput", function () { L.ls = +this.value; redraw(); });
        chips(pan.querySelector("#al"), [["left", "⟸ Left"], ["center", "Centre"], ["right", "Right ⟹"]], L.align, function (v) { snap(); L.align = v; redraw(); });
        var sty = pan.querySelector("#sty"); [["up", "AA Capitals"], ["it", "Italic"], ["shadow", "Shadow"]].forEach(function (s) { var b = h('<button type="button" class="' + (L[s[0]] ? "on" : "") + '">' + s[1] + "</button>"); b.onclick = function () { snap(); L[s[0]] = !L[s[0]]; b.className = L[s[0]] ? "on" : ""; redraw(); }; sty.appendChild(b); });
      }
      if (L.t === "rect" || L.t === "ellipse") { wireColor("f1", function (v) { L.fill = v; }); wireColor("f2", function (v) { L.fill2 = v; }); on("nof2", "onclick", function () { snap(); L.fill2 = ""; redraw(); }); }
      on("rad", "oninput", function () { L.rad = +this.value; redraw(); });
      if (L.t === "image") { on("rp", "onclick", function () { addPhoto(); }); chips(pan.querySelector("#fit"), [["cover", "Fill the box"], ["contain", "Whole photo"]], L.fit, function (v) { snap(); L.fit = v; redraw(); }); }
      on("op", "oninput", function () { L.op = this.value / 100; redraw(); });
      on("dup", "onclick", function () { snap(); var n = JSON.parse(JSON.stringify(L)); n.id = uidL(); n.x += 30; n.y += 30; delete n.role; CR.layers.push(n); SEL = n.id; panel(); redraw(); });
      on("cx", "onclick", function () { snap(); L.x = CR.w / 2 - L.w / 2; redraw(); });
      on("del", "onclick", function () { snap(); CR.layers = CR.layers.filter(function (x) { return x !== L; }); SEL = null; panel(); redraw(); });
      on("done", "onclick", function () { SEL = null; panel(); redraw(); });
      pan.querySelectorAll(".sl input").forEach(function (r) { var sp = r.parentNode.querySelector("span"); if (sp) sp.textContent = r.value; r.addEventListener("input", function () { if (sp) sp.textContent = r.value; }); r.addEventListener("pointerdown", function () { snap(); }); });
      wireLayers();
    }
    // ---- save ----
    var full = function () { var c2 = document.createElement("canvas"); c2.width = CR.w; c2.height = CR.h; render(c2.getContext("2d"), CR, false); return c2; };
    ex.querySelector("#sv").onclick = function () {
      var res = ex.querySelector("#res"); res.innerHTML = ""; var cv2 = full(), t = getT(), base = String(CR.name || "creative").replace(/[\\/:*?"<>|]+/g, " ").trim() || "creative";
      var done = function (R) { showResult(res, R); tl("creative:save"); };
      if (fmt === "pdf") return need("pdflib").then(function () { return AIS.toBlob(cv2, "image/png"); }).then(function (b) { return b.arrayBuffer(); }).then(function (ab) { return PDFLib.PDFDocument.create().then(function (d) { return d.embedPng(ab).then(function (im) { d.addPage([CR.w * 0.75, CR.h * 0.75]).drawImage(im, { x: 0, y: 0, width: CR.w * 0.75, height: CR.h * 0.75 }); return d.save(); }); }); }).then(function (u) { done({ blob: new Blob([u], { type: "application/pdf" }), name: base + ".pdf", note: CR.w + " × " + CR.h }); }).catch(function (e) { errBox(res, e); });
      var hd = { src: cv2, w: CR.w, h: CR.h };
      AIS.image.fit(hd, { mime: fmt === "png" ? "image/png" : "image/jpeg", target: t.target || 0, q: 0.92 }).then(function (r) { done({ blob: r.blob, name: base + "." + (r.blob.type === "image/png" ? "png" : "jpg"), warn: !r.fits, note: r.w + " × " + r.h + " px" + (r.q ? ", quality " + Math.round(r.q * 100) + "%" : "") + (!r.fits ? " — the smallest I could make; try JPG" : "") }); }).catch(function (e) { errBox(res, e); });
    };
    ex.querySelector("#ds").onclick = function () {
      var used = {}; CR.layers.forEach(function (L) { if (L.img && IMGD[L.img] && L.img.indexOf("logo") !== 0) used[L.img] = IMGD[L.img]; }); if (CR.bg.img && IMGD[CR.bg.img]) used[CR.bg.img] = IMGD[CR.bg.img];
      kv("get", "designs").then(function (list) { list = (list || []).filter(function (d) { return d.id !== CR.id; }); CR.id = CR.id || "d" + Date.now(); list.unshift({ id: CR.id, name: CR.name, at: Date.now(), cr: JSON.parse(JSON.stringify(CR)), imgs: used }); return kv("put", "designs", list.slice(0, 12)); }).then(function () { toast("Kept on this device — find it under My designs"); }).catch(function () { toast("Couldn't keep it (storage full?)"); });
    };
    Promise.all([loadFonts(), prepImages()]).then(function () {
      if (!CR || pre.fresh) applyTpl(pre.photo ? "photo" : "offer", 1080, 1080);
      if (pre.photo) { var id = "p" + Date.now(); return loadImg(id, pre.photo).then(function () { applyTpl("photo", 1080, 1350); CR.layers.forEach(function (L) { if (L.t === "image" && !L.img) L.img = id; }); }); }
    }).then(function () { UNDO = []; panel(); redraw(); });
    window.addEventListener("resize", redraw);
  }
