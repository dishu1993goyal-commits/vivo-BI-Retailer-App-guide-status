/* 🪄 AI Creative Studio — pictures that become part of the design. Everything runs on the device.
   ACSPIC.read(file)  → { src, w, h, na, cut, cna, kind, e: { l, r, t, b }, c: [main, second], lt }
     src = the picture, small enough to keep · cut = the same without its plain background · e = colours of its edges · c = its strongest colours · kind = cut | melt | fill (what suits it)
   ACSPIC.fit(pic, frame, o) → the picture as an editor element that melts into the frame. */
(function () {
  "use strict";
  if (window.ACSPIC) return;
  var hx = function (a) { return "#" + a.map(function (v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? "0" : "") + v.toString(16); }).join("").toUpperCase(); };
  function cv(w, h) { var c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
  function load(file) { return new Promise(function (ok, no) { var u = typeof file === "string" ? file : URL.createObjectURL(file), im = new Image(), end = function () { if (typeof file !== "string") URL.revokeObjectURL(u); }; im.onload = function () { end(); ok(im); }; im.onerror = function () { end(); no(new Error(/heic|heif/i.test(file.name || "") ? "HEIC photos can't be opened in this browser. Save the photo as JPG first." : "This file is not a picture that can be read")); }; im.src = u; }); }
  function small(im, mx) { var w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, k = Math.min(1, mx / Math.max(w, h)), c = cv(w * k, h * k), g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(im, 0, 0, c.width, c.height); return c; }
  // as small as needed: first the quality, then the size
  function data(c, alpha, lim) { var q = .88, s, k = c, n = 0; for (; ;) { s = alpha ? k.toDataURL("image/webp", q) : k.toDataURL("image/jpeg", q); if (alpha && !/^data:image\/webp/.test(s)) s = k.toDataURL("image/png"); if (s.length <= lim || n++ > 7) return s; if (q > .7 && !/png/.test(s.slice(0, 20))) q -= .09; else { k = small(k, Math.max(k.width, k.height) * .82); q = .8; } } }
  var dist = function (d, i, r, g, b) { return Math.max(Math.abs(d[i] - r), Math.abs(d[i + 1] - g), Math.abs(d[i + 2] - b)); };
  // colour of each edge and whether it is one plain colour
  function edges(d, w, h) {
    var side = function (at, n) { var R = [], G = [], B = [], i, j; for (i = 0; i < n; i += Math.max(1, Math.floor(n / 160))) for (j = 0; j < 3; j++) { var p = at(i, j) * 4; R.push(d[p]); G.push(d[p + 1]); B.push(d[p + 2]); } var med = function (a) { a = a.slice().sort(function (x, y) { return x - y; }); return a[a.length >> 1]; }, m = [med(R), med(G), med(B)], ok = 0; for (i = 0; i < R.length; i++) if (Math.max(Math.abs(R[i] - m[0]), Math.abs(G[i] - m[1]), Math.abs(B[i] - m[2])) < 20) ok++; return { c: m, p: ok / R.length }; };
    return { l: side(function (i, j) { return i * w + j; }, h), r: side(function (i, j) { return i * w + w - 1 - j; }, h), t: side(function (i, j) { return j * w + i; }, w), b: side(function (i, j) { return (h - 1 - j) * w + i; }, w) };
  }
  // takes a plain background away: from the edges inwards, soft at the outline, then crops to what is left
  function cutout(c) {
    var w = c.width, h = c.height, g = c.getContext("2d", { willReadFrequently: true }), I = g.getImageData(0, 0, w, h), d = I.data, E = edges(d, w, h), S = [E.l, E.r, E.t, E.b].filter(function (s) { return s.p > .8; }); if (S.length < 3) return null; var m = S[0].c, same = S.every(function (s) { return Math.max(Math.abs(s.c[0] - m[0]), Math.abs(s.c[1] - m[1]), Math.abs(s.c[2] - m[2])) < 26; }); if (!same) return null;
    var N = w * h, bg = new Uint8Array(N), st = new Int32Array(N), n = 0, i, x, y, T0 = 15, T1 = 42, push = function (k) { if (!bg[k] && dist(d, k * 4, m[0], m[1], m[2]) < T0) { bg[k] = 1; st[n++] = k; } }; for (x = 0; x < w; x++) { push(x); push((h - 1) * w + x); } for (y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
    var step = function () { while (n) { var k = st[--n], kx = k % w; if (kx) push(k - 1); if (kx < w - 1) push(k + 1); if (k >= w) push(k - w); if (k < N - w) push(k + w); } }; step();
    // small closed areas of the same colour (inside letters, between fingers) go too
    var seen = new Uint8Array(N), lim = N * .0035, out = 0; for (i = 0; i < N; i++) if (!bg[i] && !seen[i] && dist(d, i * 4, m[0], m[1], m[2]) < 7) { var q = [i], a = 0, L = []; seen[i] = 1; while (q.length) { var k = q.pop(); L.push(k); a++; if (a > lim) { while (q.length) { k = q.pop(); } break; } [k - 1, k + 1, k - w, k + w].forEach(function (z) { if (z >= 0 && z < N && !seen[z] && !bg[z] && dist(d, z * 4, m[0], m[1], m[2]) < 9) { seen[z] = 1; q.push(z); } }); } if (a <= lim && a > 5) L.forEach(function (z) { bg[z] = 1; }); }
    for (i = 0; i < N; i++) if (bg[i]) out++; if (out / N < .08 || out / N > .97) return null;
    var x0 = w, y0 = h, x1 = 0, y1 = 0; for (i = 0; i < N; i++) { var p = i * 4; if (bg[i]) { d[p + 3] = 0; continue; } x = i % w; y = (i - x) / w; var nb = (x && bg[i - 1]) || (x < w - 1 && bg[i + 1]) || (y && bg[i - w]) || (y < h - 1 && bg[i + w]) || (x > 1 && bg[i - 2]) || (x < w - 2 && bg[i + 2]) || (y > 1 && bg[i - 2 * w]) || (y < h - 2 && bg[i + 2 * w]); if (nb) { var t = Math.max(.04, Math.min(1, (dist(d, p, m[0], m[1], m[2]) - T0 * .5) / (T1 - T0 * .5))); if (t < 1) { d[p] = Math.max(0, Math.min(255, (d[p] - (1 - t) * m[0]) / t)); d[p + 1] = Math.max(0, Math.min(255, (d[p + 1] - (1 - t) * m[1]) / t)); d[p + 2] = Math.max(0, Math.min(255, (d[p + 2] - (1 - t) * m[2]) / t)); d[p + 3] = Math.round(255 * t); } } if (d[p + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
    if (x1 - x0 < w * .06 || y1 - y0 < h * .06) return null; g.putImageData(I, 0, 0); var o = cv(x1 - x0 + 1, y1 - y0 + 1); o.getContext("2d").drawImage(c, -x0, -y0); return o;
  }
  function trim(c) { var w = c.width, h = c.height, d = c.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, w, h).data, x0 = w, y0 = h, x1 = 0, y1 = 0, i, x, y; for (i = 0; i < w * h; i++) if (d[i * 4 + 3] > 24) { x = i % w; y = (i - x) / w; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (x1 <= x0) return c; var o = cv(x1 - x0 + 1, y1 - y0 + 1); o.getContext("2d").drawImage(c, -x0, -y0); return o; }
  // the strongest colours and how bright the picture is
  function colours(c) {
    var s = small(c, 72), d = s.getContext("2d").getImageData(0, 0, s.width, s.height).data, H = [], i, n = 0, L = 0; for (i = 0; i < 24; i++) H.push([0, 0, 0, 0]);
    for (i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) continue; var r = d[i], g = d[i + 1], b = d[i + 2], M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2; n++; L += .3 * r + .59 * g + .11 * b; var sa = M - m; if (sa < 34 || l < 26 || l > 236) continue; var h = M === r ? ((g - b) / sa + 6) % 6 : M === g ? (b - r) / sa + 2 : (r - g) / sa + 4, q = H[Math.floor(h * 4) % 24], v = sa / 255; q[0] += v; q[1] += r * v; q[2] += g * v; q[3] += b * v; }
    var O = H.map(function (q, i) { return { i: i, v: q[0], c: q[0] ? [q[1] / q[0], q[2] / q[0], q[3] / q[0]] : null }; }).filter(function (q) { return q.v > n * .006; }).sort(function (a, b) { return b.v - a.v; }), c1 = O[0], c2 = O.filter(function (q) { var z = Math.abs(q.i - (c1 || q).i); return Math.min(z, 24 - z) > 3; })[0];
    return { c: [c1, c2].filter(Boolean).map(function (q) { return hx(deep(q.c)); }), lt: n ? L / n / 255 : .5 };
  }
  function deep(c) { var l = (.3 * c[0] + .59 * c[1] + .11 * c[2]) / 255, k = l > .52 ? .52 / l : 1; return c.map(function (v) { return v * k; }); }
  function read(file) {
    return load(file).then(function (im) {
      var c = small(im, 1500), w = c.width, h = c.height, d = c.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, w, h).data, al = 0, i; for (i = 3; i < d.length; i += 4 * 37) if (d[i] < 200) al++; al = al / (d.length / 148) > .02;
      var E = edges(d, w, h), col = colours(c), o = { w: w, h: h, na: +(w / h).toFixed(4), e: { l: hx(E.l.c), r: hx(E.r.c), t: hx(E.t.c), b: hx(E.b.c) }, pl: +((E.l.p + E.r.p) / 2).toFixed(2), c: col.c, lt: +col.lt.toFixed(2) }, k = null;
      if (al) { o.al = 1; k = trim(c); o.kind = "cut"; var f = cv(w, h), g = f.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(c, 0, 0); o.src = data(f, 0, 420000); } else { o.src = data(c, 0, 620000); k = cutout(small(c, 1500)); o.kind = k ? (o.na > 1.7 ? "melt" : "cut") : E.l.p > .82 && E.r.p > .82 && o.na > 1.5 ? "melt" : "fill"; }
      if (k) { o.cut = data(k, 1, 640000); o.cna = +(k.width / k.height).toFixed(4); var kc = colours(k); if (kc.c.length) o.c = kc.c; o.clt = +kc.lt.toFixed(2); } return o;
    });
  }
  // frame { x, y, w, h } → element; o: { mode, edge: soft sides { l r t b } in %, al: where a cut-out stands (px, py), sh, rx, shp }
  function fit(p, r, o) {
    o = o || {}; var m = o.mode || p.kind, e = { t: "im", x: r.x, y: r.y, w: r.w, h: r.h }, s = o.edge || {}; if (m === "cut" && p.cut) { e.src = p.cut; e.na = p.cna; e.fit = "contain"; e.px = o.px == null ? 50 : o.px; e.py = o.py == null ? 100 : o.py; e.sh = o.sh == null ? 3 : o.sh; return e; }
    e.src = p.src; e.na = p.na; if (m === "melt") { e.fit = "contain"; e.px = o.px == null ? 50 : o.px; e.py = o.py == null ? 50 : o.py; e.fl = s.l == null ? 7 : s.l; e.fr = s.r == null ? 7 : s.r; if (s.t) e.ft = s.t; if (s.b) e.fb = s.b; return e; }
    e.fit = "cover"; e.px = o.fx == null ? 50 : o.fx; e.py = o.fy == null ? 42 : o.fy; ["l", "r", "t", "b"].forEach(function (k) { if (s[k]) e["f" + k] = s[k]; }); if (o.shp) e.shp = o.shp; if (o.rx) e.rx = o.rx; return e;
  }
  window.ACSPIC = { read: read, fit: fit, cutout: cutout, load: load, small: small, data: data };
})();
