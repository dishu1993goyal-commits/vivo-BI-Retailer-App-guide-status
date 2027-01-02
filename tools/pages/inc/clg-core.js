  // ===== 🖼 Collage engine 1/2: photos (smart framing, colours) and arrangements. Everything runs on the phone. =====
  var TAU = Math.PI * 2;
  function rng(s) { s = (s >>> 0) || 1; return function () { s = (s + 0x6D2B79F5) | 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function mkc(w, h) { var c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function shuf(a, R) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(R() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  // ---- colours
  function h2r(h) { h = h.replace("#", ""); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
  function r2h(r) { return "#" + r.map(function (v) { v = clamp(Math.round(v), 0, 255); return (v < 16 ? "0" : "") + v.toString(16); }).join(""); }
  function mixc(a, b, t) { var A = h2r(a), B = h2r(b); return r2h([0, 1, 2].map(function (i) { return A[i] + (B[i] - A[i]) * t; })); }
  function rgba(h, a) { var r = h2r(h); return "rgba(" + r[0] + "," + r[1] + "," + r[2] + "," + a + ")"; }
  function lum(h) { var r = h2r(h).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return r[0] * 0.2126 + r[1] * 0.7152 + r[2] * 0.0722; }
  function contrast(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function r2hsl(r) { var R = r[0] / 255, G = r[1] / 255, B = r[2] / 255, M = Math.max(R, G, B), m = Math.min(R, G, B), l = (M + m) / 2, d = M - m, s = d ? d / (1 - Math.abs(2 * l - 1)) : 0, h = !d ? 0 : M === R ? ((G - B) / d + 6) % 6 : M === G ? (B - R) / d + 2 : (R - G) / d + 4; return [h * 60, s, l]; }
  function hsl(h, s, l) { h = ((h % 360) + 360) % 360; var c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2, a = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]; return r2h(a.map(function (v) { return (v + m) * 255; })); }
  function inkOn(bg, dark, light) { dark = dark || "#1B1B22"; light = light || "#FFFFFF"; return contrast(bg, dark) >= contrast(bg, light) ? dark : light; }

  // ---- reading photos
  function openImg(file) {
    var viaImg = function () { return new Promise(function (ok, no) { var u = URL.createObjectURL(file), im = new Image(); im.onload = function () { ok(im); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); }; im.onerror = function () { URL.revokeObjectURL(u); no(new Error("can't be opened")); }; im.src = u; }); };
    return window.createImageBitmap ? createImageBitmap(file, { imageOrientation: "from-image" }).catch(viaImg) : viaImg();
  }
  function toCanvas(bm, max) { var w = bm.naturalWidth || bm.width, h = bm.naturalHeight || bm.height, k = Math.min(1, max / Math.max(w, h)), c = mkc(w * k, h * k), g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = "high"; g.drawImage(bm, 0, 0, c.width, c.height); return c; }
  var PID = 0;
  function loadPhoto(file, max) {
    return openImg(file).then(function (bm) {
      var w = bm.naturalWidth || bm.width, h = bm.naturalHeight || bm.height, c = toCanvas(bm, max); if (bm.close) bm.close();
      var p = { id: ++PID, file: file, w: w, h: h, a: w / h, big: c, th: toCanvas(c, 420), faces: [], name: file.name || "" }; analyse(p); return p;
    });
  }
  // where is the interesting part? edges + colour + skin tones, with a mild pull to the middle; also sharpness and main colours
  function analyse(p) {
    var S = 56, w = p.a >= 1 ? S : Math.max(8, Math.round(S * p.a)), h = p.a >= 1 ? Math.max(8, Math.round(S / p.a)) : S, c = mkc(w, h), g = c.getContext("2d", { willReadFrequently: true });
    g.imageSmoothingQuality = "high"; g.drawImage(p.th, 0, 0, w, h); var d = g.getImageData(0, 0, w, h).data, L = new Float32Array(w * h), E = new Float32Array(w * h), x, y, i, tot = 0, sx = 0, sy = 0, sharp = 0, bins = {}, mean = 0;
    for (i = 0; i < w * h; i++) { L[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11; mean += L[i]; }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      i = y * w + x; var r = d[i * 4], gg = d[i * 4 + 1], b = d[i * 4 + 2], e = Math.abs(L[i] - L[y * w + Math.min(w - 1, x + 1)]) + Math.abs(L[i] - L[Math.min(h - 1, y + 1) * w + x]), M = Math.max(r, gg, b), m = Math.min(r, gg, b), sat = M ? (M - m) / M : 0;
      var skin = r > 95 && gg > 40 && b > 20 && r > gg && gg > b && r - b > 15 && r - gg > 8 && r - gg < 90 ? 22 : 0, cx = (x + 0.5) / w - 0.5, cy = (y + 0.5) / h - 0.47, pull = 1.15 - 1.3 * (cx * cx + cy * cy);
      var v = (Math.min(e, 90) + sat * 26 + skin) * Math.max(0.35, pull); E[i] = v; tot += v; sx += v * (x + 0.5); sy += v * (y + 0.5); sharp += Math.min(e, 90);
      var k = (r >> 5) + "," + (gg >> 5) + "," + (b >> 5), B = bins[k] || (bins[k] = [0, 0, 0, 0]); B[0]++; B[1] += r; B[2] += gg; B[3] += b;
    }
    p.fx = tot ? sx / tot / w : 0.5; p.fy = tot ? sy / tot / h : 0.5; p.sharp = sharp / (w * h); p.mean = mean / (w * h);
    p.cols = Object.keys(bins).map(function (k) { var B = bins[k]; return { n: B[0] / (w * h), c: [B[1] / B[0], B[2] / B[0], B[3] / B[0]] }; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 14);
    score(p);
  }
  function score(p) { var f = p.faces.length ? 1.2 + Math.min(0.6, p.faces.length * 0.12) : 0, mp = Math.min(1, p.w * p.h / 2e6), ex = 1 - Math.abs(p.mean - 128) / 128; p.score = f + Math.min(1, p.sharp / 24) * 0.7 + mp * 0.5 + ex * 0.4; }
  // faces (the same small model as Face Swap Studio, on the phone): nobody's face is cut by a frame
  var FREADY = null;
  function faceEngine() {
    if (FREADY) return FREADY;
    FREADY = new Promise(function (ok, no) { if (window.faceapi) return ok(); var s = document.createElement("script"); s.src = "/vendor/faceapi/face-api.js"; s.onload = ok; s.onerror = function () { no(new Error("no face reader")); }; document.head.appendChild(s); })
      .then(function () { var tf = faceapi.tf; return tf.setBackend("webgl").catch(function () { return tf.setBackend("cpu"); }).then(function () { return tf.ready(); }); })
      .then(function () { return faceapi.nets.tinyFaceDetector.loadFromUri("/vendor/faceapi/model"); });
    FREADY.catch(function () { FREADY = null; }); return FREADY;
  }
  function findFaces(p) {
    return faceEngine().then(function () { var c = toCanvas(p.big, 640); return faceapi.detectAllFaces(c, new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.45 })).then(function (a) {
      p.faces = a.map(function (f) { var b = f.box; return { x: b.x / c.width, y: b.y / c.height, w: b.width / c.width, h: b.height / c.height, s: f.score }; }).filter(function (b) { return b.w * b.h > 0.0009; });
      if (p.faces.length) { var W = 0, X = 0, Y = 0; p.faces.forEach(function (b) { var q = b.w * b.h; W += q; X += q * (b.x + b.w / 2); Y += q * (b.y + b.h * 0.5); }); p.fx = X / W; p.fy = Y / W; }
      p._c = null; score(p);
    }); });
  }
  // the crop for a frame of aspect A → {x,y,w,h} as fractions of the photo + how much is lost
  function cropOf(p, A, adj) {
    var z = adj && adj.z || 1, key = A.toFixed(3); if (!adj && p._c && p._c[key]) return p._c[key];
    var w = p.a > A ? A / p.a : 1, h = p.a > A ? 1 : p.a / A; w /= z; h /= z;
    var cx = p.fx, cy = p.fy, cut = 0;
    if (p.faces.length) {
      var x0 = 1, y0 = 1, x1 = 0, y1 = 0; p.faces.forEach(function (b) { x0 = Math.min(x0, b.x - b.w * 0.25); y0 = Math.min(y0, b.y - b.h * 0.45); x1 = Math.max(x1, b.x + b.w * 1.25); y1 = Math.max(y1, b.y + b.h * 1.3); });
      x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(1, x1); y1 = Math.min(1, y1);
      if (x1 - x0 <= w) cx = clamp(cx, x1 - w / 2, x0 + w / 2); else cut += (x1 - x0 - w);
      if (y1 - y0 <= h) cy = clamp(cy + h * 0.08, y1 - h / 2, y0 + h / 2); else cut += (y1 - y0 - h);
    }
    var x = clamp(cx - w / 2, 0, 1 - w), y = clamp(cy - h / 2, 0, 1 - h);
    if (adj) { x = clamp(x + (adj.dx || 0), 0, 1 - w); y = clamp(y + (adj.dy || 0), 0, 1 - h); }
    var o = { x: x, y: y, w: w, h: h, loss: 1 - w * h * z * z + cut * 2.2 }; if (!adj) { p._c = p._c || {}; p._c[key] = o; } return o;
  }
  // colours of the whole set: a strong accent, a second one, a soft tint and a deep shade
  function palette(ph) {
    var hb = []; for (var i = 0; i < 24; i++) hb.push([0, 0, 0]);
    ph.forEach(function (p) { p.cols.forEach(function (q) { var t = r2hsl(q.c); if (t[1] < 0.18 || t[2] < 0.12 || t[2] > 0.9) return; var v = q.n * (0.3 + t[1]) * (1 - Math.abs(t[2] - 0.5)), b = hb[Math.floor(t[0] / 15) % 24]; b[0] += v; b[1] += v * t[1]; b[2] += v * t[0]; }); });
    var tot = hb.reduce(function (s, b) { return s + b[0]; }, 0), ord = hb.map(function (b, i) { return [b[0], b[0] ? b[2] / b[0] : i * 15 + 7, b[0] ? b[1] / b[0] : 0]; }).sort(function (a, b) { return b[0] - a[0]; });
    var h1 = tot > 0.02 ? ord[0][1] : 222, s1 = tot > 0.02 ? clamp(ord[0][2], 0.45, 0.78) : 0.5, h2 = null; for (i = 1; i < 8 && h2 == null; i++) { var dh = Math.abs(ord[i][1] - h1); dh = Math.min(dh, 360 - dh); if (ord[i][0] > 0 && dh > 50) h2 = ord[i][1]; } if (h2 == null) h2 = h1 + 165;
    return { h: h1, h2: h2, ac: hsl(h1, s1, 0.46), ac2: hsl(h2, 0.62, 0.5), tint: hsl(h1, 0.42, 0.94), tint2: hsl(h2, 0.4, 0.92), soft: hsl(h1, 0.4, 0.84), deep: hsl(h1, 0.45, 0.13), mid: hsl(h1, 0.4, 0.3), pastel: hsl(h1, 0.55, 0.88), pastel2: hsl(h2, 0.55, 0.88) };
  }

  // ---- arrangements. Each returns cells {x,y,w,h,...}
  // "perfect fit": tries many split trees and keeps the one where the photos need almost no cropping
  function fit(ph, B, gap, R, o) {
    o = o || {}; var n = ph.length, best = null, target = B.w / B.h, tries = o.tries || (n > 18 ? 900 : 2200), as = ph.map(function (p) { return clamp(p.a, 0.62, 1.75); }), ids = ph.map(function (_, i) { return i; });
    function build(l, d) { if (l.length === 1) return { i: l[0], a: as[l[0]] }; var k = l.length === 2 ? 1 : clamp(Math.round(l.length * (0.25 + R() * 0.5)), 1, l.length - 1), A = build(l.slice(0, k), !d), C = build(l.slice(k), !d), H = R() < 0.78 ? d : !d; return { H: H, A: A, C: C, a: H ? A.a + C.a : 1 / (1 / A.a + 1 / C.a) }; }
    function areas(t, f, out) { if (t.i != null) { out[t.i] = f; return; } var k = t.H ? t.A.a / (t.A.a + t.C.a) : (1 / t.A.a) / (1 / t.A.a + 1 / t.C.a); areas(t.A, f * k, out); areas(t.C, f * (1 - k), out); }
    for (var q = 0; q < tries; q++) {
      var t = build(shuf(ids, R), R() < 0.5), e = Math.abs(Math.log(t.a / target)); if (best && e * 2.4 > best.s) continue;
      var ar = []; areas(t, n, ar); var v = 0, mn = 9; ar.forEach(function (x, i) { var w = i === o.hero ? x / (o.heroBy || 2.4) : x; v += Math.pow(Math.log(w), 2); mn = Math.min(mn, x); });
      var s = e * 2.4 + Math.sqrt(v / n) * 0.55 + (mn < 0.4 ? (0.4 - mn) * 2.5 : 0); if (!best || s < best.s) best = { s: s, t: t };
    }
    var out = []; (function put(t, x, y, w, h) {
      if (t.i != null) { out.push({ x: x, y: y, w: w, h: h, pi: t.i }); return; }
      if (t.H) { var w1 = (w - gap) * t.A.a / (t.A.a + t.C.a); w1 = clamp(w1, w * 0.12, w * 0.88); put(t.A, x, y, w1, h); put(t.C, x + w1 + gap, y, w - w1 - gap, h); }
      else { var q = (1 / t.A.a) / (1 / t.A.a + 1 / t.C.a), h1 = clamp((h - gap) * q, h * 0.12, h * 0.88); put(t.A, x, y, w, h1); put(t.C, x, y + h1 + gap, w, h - h1 - gap); }
    })(best.t, B.x, B.y, B.w, B.h); return out;
  }
  // equal cells: rows differ by at most one photo and the longer rows are spread out (3-2-3-2, never one lonely photo)
  function evenRows(n, r) { var b = Math.floor(n / r), e = n % r, a = [], i, acc = 0; for (i = 0; i < r; i++) a.push(b); if (e) for (i = 0; i < e; i++) a[Math.floor(i * r / e)]++; return a; }
  // rows with 1 or 2 different counts; o.eq = equal cells, last row centred
  function counts(n, r, R) { var a = [], b = Math.floor(n / r), e = n % r, i; for (i = 0; i < r; i++) a.push(b); var ix = shuf(a.map(function (_, i) { return i; }), R || rng(7)); for (i = 0; i < e; i++) a[ix[i]]++; return a; }
  function rowsFor(n, B, gap, ca, eq, lim) {
    var best = 1, bs = 1e9; for (var r = 1; r <= n; r++) {
      var c = Math.ceil(n / r), cw = (B.w - gap * (c - 1)) / c, ch = (B.h - gap * (r - 1)) / r, s; if (cw < 20 || ch < 20) continue;
      if (eq) { var l = lim || 1.25, w = Math.min(cw, ch * ca * l), h = Math.min(ch, w / ca * l); s = -w * h / (B.w * B.h) * n * (n % r ? 0.96 : 1) * (Math.floor(n / r) < 1 ? 0 : 1); }
      else s = Math.abs(Math.log((B.w / (n / r)) / ch / ca)) + (n % r ? 0 : 0.06);
      if (s < bs) { bs = s; best = r; }
    } return best;
  }
  function rows(n, B, gap, ca, o) {
    o = o || {}; var r = o.r || rowsFor(n, B, gap, ca, o.eq, o.lim), out = [], i, j;
    if (o.eq) {
      var c = Math.ceil(n / r), cw = (B.w - gap * (c - 1)) / c, ch = (B.h - gap * (r - 1)) / r, lim = o.lim || 1.25; if (cw / ch > ca * lim) cw = ch * ca * lim; else if (cw / ch < ca / lim) ch = cw / ca * lim;
      var H = ch * r + gap * (r - 1), y = B.y + (B.h - H) * (o.top == null ? 0.5 : o.top), cq = evenRows(n, r); for (i = 0; i < r; i++) { var k = cq[i]; var W = cw * k + gap * (k - 1), x = B.x + (B.w - W) / 2; for (j = 0; j < k; j++) out.push({ x: x + j * (cw + gap), y: y, w: cw, h: ch, r: i, c: j }); y += ch + gap; }
      return out;
    }
    var cs = o.cs || counts(n, r, o.R), yy = B.y, tot = 0, hs = cs.map(function (k) { var v = o.flat ? 1 : Math.pow(1 / k, 0.55); tot += v; return v; });
    cs.forEach(function (k, i) { var ch = (B.h - gap * (r - 1)) * hs[i] / tot, cw = (B.w - gap * (k - 1)) / k; for (j = 0; j < k; j++) out.push({ x: B.x + j * (cw + gap), y: yy, w: cw, h: ch, r: i, c: j, of: k }); yy += ch + gap; }); return out;
  }
  function cols(n, B, gap, ca, o) { return rows(n, { x: B.y, y: B.x, w: B.h, h: B.w }, gap, 1 / ca, o).map(function (c) { return { x: c.y, y: c.x, w: c.h, h: c.w, r: c.c, c: c.r, of: c.of }; }); }
  function hero(n, B, gap, side, share, ca) {   // one big photo + the others in a strip
    if (n === 1) return [{ x: B.x, y: B.y, w: B.w, h: B.h, hero: 1 }]; var v = side === "top" || side === "bottom", a = share * (v ? B.h : B.w) - gap / 2, b = (v ? B.h : B.w) - a - gap, H, S;
    if (v) { H = { x: B.x, w: B.w, h: a, y: side === "top" ? B.y : B.y + b + gap }; S = { x: B.x, w: B.w, h: b, y: side === "top" ? B.y + a + gap : B.y }; } else { H = { y: B.y, h: B.h, w: a, x: side === "left" ? B.x : B.x + b + gap }; S = { y: B.y, h: B.h, w: b, x: side === "left" ? B.x + a + gap : B.x }; }
    H.hero = 1; return [H].concat(rows(n - 1, S, gap, ca || 1, { flat: 1 }));
  }
  function around(n, B, gap, R) {   // one in the middle, the others form a frame around it
    if (n < 6) return hero(n, B, gap, B.h > B.w ? "top" : "left", 0.6); var port = B.h >= B.w, m = n - 1, s = port ? 0.27 : 0.25, tw = B.w * s, th = tw;
    if (!port) { th = B.h * s; tw = B.w * 0.235; } var sh = B.h - 2 * (th + gap), sw = B.w - 2 * (tw + gap), per = 2 * B.w + 2 * sh, top = clamp(Math.round(m * B.w / per), 1, m), bot = clamp(Math.round(m * B.w / per), 1, m), rest = m - top - bot; while (rest < 2) { if (top > bot) top--; else bot--; rest++; } var L = Math.ceil(rest / 2), Q = rest - L;
    var o = [{ x: B.x + tw + gap, y: B.y + th + gap, w: sw, h: sh, hero: 1 }]; o = o.concat(rows(top, { x: B.x, y: B.y, w: B.w, h: th }, gap, 1, { r: 1 }), rows(bot, { x: B.x, y: B.y + B.h - th, w: B.w, h: th }, gap, 1, { r: 1 }), rows(L, { x: B.x, y: B.y + th + gap, w: tw, h: sh }, gap, 1, { r: L }), rows(Q, { x: B.x + B.w - tw, y: B.y + th + gap, w: tw, h: sh }, gap, 1, { r: Q })); return o;
  }
  function scatter(n, B, ca, R, o) {   // cards on a table: a loose grid, each turned a little, well inside the page
    o = o || {}; var g = rows(n, B, 0, ca, { eq: 1, lim: 1.02 }), k = o.k || 1.0, mr = o.rot || 7, mx = 1e9, my = 1e9, Mx = -1e9, My = -1e9; g.forEach(function (c) { mx = Math.min(mx, c.x); my = Math.min(my, c.y); Mx = Math.max(Mx, c.x + c.w); My = Math.max(My, c.y + c.h); });
    var ex = Mx - mx > c0(g).w ? (B.w - c0(g).w * k) / (Mx - mx - c0(g).w) : 0, ey = My - my > c0(g).h ? (B.h - c0(g).h * k) / (My - my - c0(g).h) : 0; ex = clamp(ex, 0, 1.28); ey = clamp(ey, 0, 1.28); var BX = B.x + B.w / 2, BY = B.y + B.h / 2, GX = (mx + Mx) / 2, GY = (my + My) / 2;
    return g.map(function (c, i) { var w = c.w * k, h = c.h * k, cx = BX + (c.x + c.w / 2 - GX) * (ex || 1) + (R() - 0.5) * c.w * 0.07, cy = BY + (c.y + c.h / 2 - GY) * (ey || 1) + (R() - 0.5) * c.h * 0.07; var rot = (i % 2 ? 1 : -1) * (mr * 0.35 + R() * mr * 0.65) * (o.flip && R() < 0.3 ? -1 : 1); return { x: clamp(cx - w / 2, B.x, B.x + B.w - w), y: clamp(cy - h / 2, B.y, B.y + B.h - h), w: w, h: h, rot: rot, z: R() }; });
  }
  function c0(g) { return g[0]; }
  function bubbles(n, B, gap, R) {
    var rr = [], i, j; for (i = 0; i < n; i++) rr.push(i === 0 ? 1.5 : i < 1 + n * 0.3 ? 1.12 : 0.82); var best = null;
    for (var att = 0; att < (n > 16 ? 4 : 9); att++) {
      var P = rr.map(function (r) { return { x: B.x + R() * B.w, y: B.y + R() * B.h, r: r }; }), lo = 0, hi = Math.sqrt(B.w * B.h / (Math.PI * rr.reduce(function (s, r) { return s + r * r; }, 0))) * 1.05, s = hi * 0.6, ok = null;
      for (var st = 0; st < 11; st++) {
        for (var it = 0; it < 130; it++) { var mv = 0; for (i = 0; i < n; i++) { for (j = i + 1; j < n; j++) { var a = P[i], b = P[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01, need = (a.r + b.r) * s + gap; if (d < need) { var m = (need - d) / 2 / d; a.x -= dx * m; a.y -= dy * m; b.x += dx * m; b.y += dy * m; mv = Math.max(mv, need - d); } } } for (i = 0; i < n; i++) { var q = P[i], e = q.r * s; q.x = clamp(q.x, B.x + Math.min(e, B.w / 2), B.x + B.w - Math.min(e, B.w / 2)); q.y = clamp(q.y, B.y + Math.min(e, B.h / 2), B.y + B.h - Math.min(e, B.h / 2)); } if (mv < 0.6) break; }
        var bad = 0; for (i = 0; i < n; i++) { if (P[i].r * s * 2 > Math.min(B.w, B.h)) bad = 99; for (j = i + 1; j < n; j++) bad = Math.max(bad, (P[i].r + P[j].r) * s + gap - Math.hypot(P[i].x - P[j].x, P[i].y - P[j].y)); }
        if (bad < 2.5) { ok = { s: s, P: P.map(function (q) { return { x: q.x, y: q.y, r: q.r * s }; }) }; lo = s; } else hi = s; s = (lo + hi) / 2;
      }
      if (ok && (!best || ok.s > best.s)) best = ok;
    }
    if (!best) return rows(n, B, gap, 1, { eq: 1, lim: 1 }).map(function (c, i) { c.s = "circle"; c.hero = i === 0; return c; });
    return best.P.map(function (q, i) { return { x: q.x - q.r, y: q.y - q.r, w: q.r * 2, h: q.r * 2, s: "circle", hero: i === 0 }; });
  }
  function honey(n, B, gap) {   // pointed-top hexagons; rows alternate so they always lock together
    var best = null; for (var c = 1; c <= n; c++) for (var st = 0; st < 2; st++) for (var r = 1; r <= n; r++) {
      var a = [], s = 0, i; for (i = 0; i < r; i++) { var v = Math.max(1, c - ((i + st) % 2)); a.push(v); s += v; } if (c === 1 && r > 1) continue; var d = s - n; if (d < 0 || d % 2) continue; var g = 0; while (d > 0 && g++ < 60) { var x = g % 2 ? 0 : r - 1; if (g > 2) x = Math.floor(r / 2) + (g % 3 - 1); if (a[x] > 2) { a[x] -= 2; d -= 2; } else if (g > 50) break; } if (d) continue;
      var M = Math.max.apply(null, a), w = Math.min((B.w - gap * (M - 1)) / M, 0), W = (B.w - gap * (M - 1)) / M, Hh = (B.h - (r - 1) * gap * 0.87) / (1 + 0.75 * (r - 1)), ww = Math.min(W, Hh * 0.866); if (!best || ww > best.w * 1.005) best = { w: ww, a: a };
    }
    var h = best.w / 0.866, sy = h * 0.75 + gap * 0.87, H = h + sy * (best.a.length - 1), y = B.y + (B.h - H) / 2, out = []; best.a.forEach(function (k, i) { var Wd = k * best.w + (k - 1) * gap, x = B.x + (B.w - Wd) / 2; for (var j = 0; j < k; j++) out.push({ x: x + j * (best.w + gap), y: y + i * sy, w: best.w, h: h, s: "hex" }); }); return out;
  }
  function slant(n, B, gap, k, R) {   // full-page bands with sloping edges
    var port = B.h >= B.w, L = port ? B.w : B.h, sl = k, r = rowsFor(n, port ? B : { x: 0, y: 0, w: B.h, h: B.w }, gap, 1.25), cs = counts(n, r, R), D = port ? B.h : B.w, out = [], ext = sl * L / 2, tot = 0, hs = cs.map(function (q) { var v = Math.pow(1 / q, 0.45); tot += v; return v; }), y = 0;
    cs.forEach(function (q, i) {
      var t0 = y, t1 = y + (D - gap * (r - 1)) * hs[i] / tot; y = t1 + gap; if (i === 0) t0 -= ext + 6; if (i === r - 1) t1 += ext + 6; var w = (L - gap * (q - 1)) / q;
      for (var j = 0; j < q; j++) { var x0 = j * (w + gap), x1 = x0 + w, f = function (x, t) { var yy = t + sl * (x - L / 2); return port ? [B.x + x, B.y + yy] : [B.x + yy, B.y + x]; }, pts = [f(x0, t0), f(x1, t0), f(x1, t1), f(x0, t1)].map(function (p) { return [clamp(p[0], B.x, B.x + B.w), clamp(p[1], B.y, B.y + B.h)]; }); out.push(polyCell(pts)); }
    }); return out;
  }
  function polyCell(p) { var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; p.forEach(function (q) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }); return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, s: "poly", pts: p.map(function (q) { return [(q[0] - x0) / (x1 - x0), (q[1] - y0) / (y1 - y0)]; }) }; }
  function heartPts(B, m) { var a = [], x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, i; for (i = 0; i < (m || 160); i++) { var t = TAU * i / (m || 160), x = 16 * Math.pow(Math.sin(t), 3), y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)); a.push([x, y]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } var k = Math.min(B.w / (x1 - x0), B.h / (y1 - y0) * 1), ky = Math.min(B.h / (y1 - y0), k * 1.16), W = (x1 - x0) * k, H = (y1 - y0) * ky; return a.map(function (p) { return [B.x + (B.w - W) / 2 + (p[0] - x0) * k, B.y + (B.h - H) / 2 + (p[1] - y0) * ky]; }); }
  function heartCells(n, B, gap) {
    var H = heartPts(B), x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; H.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
    var span = function (y) { var a = 1e9, b = -1e9; for (var i = 0; i < H.length; i++) { var p = H[i], q = H[(i + 1) % H.length]; if ((p[1] - y) * (q[1] - y) <= 0 && p[1] !== q[1]) { var x = p[0] + (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]); a = Math.min(a, x); b = Math.max(b, x); } } return [a, b]; };
    var r = n <= 3 ? Math.min(n, 2) : n <= 7 ? 3 : n <= 13 ? 4 : n <= 21 ? 5 : 6, edge = [0, 0.34, 0.6, 0.8, 1]; if (r === 2) edge = [0, 0.52, 1]; if (r === 3) edge = [0, 0.38, 0.68, 1]; if (r === 4) edge = [0, 0.3, 0.53, 0.75, 1]; if (r === 5) edge = [0, 0.25, 0.44, 0.61, 0.79, 1]; if (r === 6) edge = [0, 0.21, 0.37, 0.52, 0.67, 0.82, 1]; if (r === 1) edge = [0, 1];
    var W = [], sum = 0, i; for (i = 0; i < r; i++) { var s1 = span(y0 + (y1 - y0) * (edge[i] + (edge[i + 1] - edge[i]) * (i === 0 ? 0.75 : 0.2))); W.push(s1); sum += (s1[1] - s1[0]); }
    var cs = W.map(function (s) { return Math.max(1, Math.round(n * (s[1] - s[0]) / sum)); }), t = cs.reduce(function (a, b) { return a + b; }, 0), g = 0; while (t !== n && g++ < 99) { var ix = -1, bv = t < n ? -1 : 1e9; cs.forEach(function (c, i) { var v = (W[i][1] - W[i][0]) / c; if (t < n ? v > bv : (c > 1 && v < bv)) { bv = v; ix = i; } }); if (ix < 0) break; cs[ix] += t < n ? 1 : -1; t += t < n ? 1 : -1; }
    var out = []; cs.forEach(function (c, i) { var a = y0 + (y1 - y0) * edge[i] + (i ? gap / 2 : 0), b = y0 + (y1 - y0) * edge[i + 1] - (i < r - 1 ? gap / 2 : 0), xs = W[i], w = (xs[1] - xs[0] - gap * (c - 1)) / c; if (i === 0) { xs = [x0, x1]; w = (x1 - x0 - gap * (c - 1)) / c; } for (var j = 0; j < c; j++) out.push({ x: xs[0] + j * (w + gap), y: a, w: w, h: b - a }); }); return { cells: out, path: H, box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } };
  }
  function ring(n, B, gap, R) {   // one big circle, the others around it
    if (n < 4) return bubbles(n, B, gap, R); var m = n - 1, W = B.w, H = B.h, port = H / W, cx = B.x + W / 2, cy = B.y + H / 2, out;
    var ex = 1, r, big; if (m <= 12) { var mi = Math.min(W, H), a = Math.min(W / 2, mi * 0.86), b = Math.min(H / 2, mi * 0.86), lo = 10, hi = Math.min(W, H) / 4; for (var q = 0; q < 24; q++) { r = (lo + hi) / 2; var pts = ell(m, a - r, b - r), mn = 1e9; for (var i = 0; i < m; i++) { var p = pts[i], s = pts[(i + 1) % m]; mn = Math.min(mn, Math.hypot(p[0] - s[0], p[1] - s[1])); } if (m > 1 && mn < 2 * r + gap) hi = r; else lo = r; } r = Math.min(lo, mi * 0.15); pts = ell(m, a - r, b - r); big = mi / 2 - 2 * r - gap * 1.6; out = [{ x: cx - big, y: cy - big, w: big * 2, h: big * 2, s: "circle", hero: 1 }].concat(pts.map(function (p) { return { x: cx + p[0] - r, y: cy + p[1] - r, w: 2 * r, h: 2 * r, s: "circle" }; })); return out; }
    return bubbles(n, B, gap, R);
    function ell(m, a, b) { var N = 720, P = [], L = [0], i; for (i = 0; i <= N; i++) { var t = -Math.PI / 2 + TAU * i / N; P.push([Math.cos(t) * a, Math.sin(t) * b]); if (i) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); } var o = [], k = 0; for (i = 0; i < m; i++) { var want = L[N] * i / m; while (L[k] < want) k++; o.push(P[k]); } return o; }
  }
  function puzzle(n, B, R) {   // jigsaw pieces
    var r = rowsFor(n, B, 0, 1.05), cs = counts(n, r, R), hh = B.h / r, out = [], V = [], i, j; cs.forEach(function (k, i) { V.push([]); for (j = 0; j < k - 1; j++) V[i].push(R() < 0.5 ? 1 : -1); });
    var Hh = []; for (i = 0; i < r - 1; i++) { Hh.push([]); if (cs[i] === cs[i + 1]) for (j = 0; j < cs[i]; j++) Hh[i].push(R() < 0.5 ? 1 : -1); }
    cs.forEach(function (k, i) { var w = B.w / k; for (j = 0; j < k; j++) out.push({ x: B.x + j * w, y: B.y + i * hh, w: w, h: hh, s: "jig", e: [i ? (Hh[i - 1][j] ? -Hh[i - 1][j] : 0) : 0, j < k - 1 ? V[i][j] : 0, i < r - 1 ? (Hh[i][j] || 0) : 0, j ? -V[i][j - 1] : 0], tab: Math.min(w, hh) * 0.2 }); }); return out;
  }
  function towers(n, B, gap, R, amp) {   // columns that start at different heights
    var c = clamp(Math.round(Math.sqrt(n * B.w / B.h * 1.15)), Math.min(2, n), 7), cs = counts(n, c, rng(11)), w = (B.w - gap * (c - 1)) / c, out = []; cs.forEach(function (k, i) { var off = (i % 2 ? 1 : 0) * amp, y = B.y + off, H = B.h - amp, h = (H - gap * (k - 1)) / k; for (var j = 0; j < k; j++) out.push({ x: B.x + i * (w + gap), y: y + j * (h + gap), w: w, h: h, c: i, r: j, of: k }); }); return out;
  }
  // who goes where: the best photos take the big frames, and every photo goes to the frame that cuts it least
  function assign(cells, ph, R, keep) {
    var n = cells.length, A = cells.map(function (c) { var p = c.pad || [0, 0, 0, 0]; return (c.w - p[1] - p[3]) / (c.h - p[0] - p[2]); }), ar = cells.map(function (c) { return c.w * c.h; }), mx = ar.reduce(function (a, b) { return a + b; }, 0) / n;
    var rank = ph.map(function (p, i) { return i; }).sort(function (a, b) { return ph[b].score - ph[a].score; }), pos = []; rank.forEach(function (p, i) { pos[p] = i / Math.max(1, n - 1); });
    if (!keep) { var bySize = cells.map(function (_, i) { return i; }).sort(function (a, b) { return (cells[b].hero ? 1e9 : ar[b]) - (cells[a].hero ? 1e9 : ar[a]); }); bySize.forEach(function (ci, k) { cells[ci].pi = rank[k]; }); }
    var cost = function (ci, pi) { var p = ph[pi], l = cropOf(p, A[ci]).loss, big = ar[ci] / mx; return l * (0.5 + 0.5 * Math.min(3, big)) * (cells[ci].s && cells[ci].s !== "poly" && p.faces.length ? 0.9 : 1) + (big > 1.5 ? pos[pi] * 0.5 : 0); };
    for (var it = 0; it < 5; it++) { var ch = 0; for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++) { var a = cells[i].pi, b = cells[j].pi; if (cost(i, b) + cost(j, a) < cost(i, a) + cost(j, b) - 0.002) { cells[i].pi = b; cells[j].pi = a; ch = 1; } } if (!ch) break; }
    return cells;
  }
