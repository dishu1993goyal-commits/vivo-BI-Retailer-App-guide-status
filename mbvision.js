/* 🀄 Mandarin Bridge — reading a Chinese screen on the phone / computer itself (no upload needed for this part).
   BIMBV.read(canvas, { prog })     → { lines:[{ i, t, c, x, y, w, h, bg, fg }], ch, ms }   exact boxes in the picture's own pixels
   BIMBV.paint(canvas, items, opt)  → canvas with the English written where the Chinese was (background repaired, same colours)
   How it reads: every pixel is compared with its local background colour, so white-on-blue buttons, dark menus and light grey hints all
   become dark text on white → pieces are joined into labels (exact boxes) → each label is read on its own by the on-device OCR engine
   (Chinese + English), and doubtful ones are cut out again, enlarged and read a second time in Chinese only. */
(function (root) {
  "use strict";
  var CJK = /[\u3400-\u9fff\uf900-\ufaff]/;
  function mkc(w, h) { var c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
  function g2(c) { return c.getContext("2d", { willReadFrequently: true }); }

  // ---------- 1 · text → dark on white everywhere
  // The flat areas of the screen (page, card, button, menu, tag…) are found first; every other pixel is compared with the flat area it sits on.
  // a JPEG has many tiny differences between neighbours (its specks); a clean screenshot has almost none
  function noise(src) {
    if (src._nz != null) return src._nz; var W = src.width, H = src.height, g = g2(src), n = 0, s = 0, st = Math.max(1, Math.floor(H / 160)), y, x, d;
    for (y = 0; y < H; y += st) { var R = g.getImageData(0, y, W, 1).data; for (x = 0; x + 1 < W; x++) { var i = x * 4; d = Math.max(Math.abs(R[i] - R[i + 4]), Math.abs(R[i + 1] - R[i + 5]), Math.abs(R[i + 2] - R[i + 6])); n++; if (d && d <= 6) s++; } }
    return (src._nz = s > n * 0.05);
  }
  function prep(src, k) {
    var W = Math.round(src.width * k), H = Math.round(src.height * k), N = W * H, c = mkc(W, H), g = g2(c); g.imageSmoothingQuality = "high"; g.drawImage(src, 0, 0, W, H);
    var full = g.getImageData(0, 0, W, H), F = full.data, x, y, i, j, p, q, m, d, e, ch = prep.ch;
    var noisy = noise(src), T = Math.max(3, (noisy ? prep.T1 || 11 : prep.T0 || 8) / Math.max(1, k));   // how different two neighbours of one flat area may be
    var U = F; if (noisy) {   // JPEG: judge flatness on a slightly smoothed copy (3×3), so its specks don't break an area into pieces
      var tmp = new Uint8ClampedArray(F.length); U = new Uint8ClampedArray(F.length);
      for (y = 0; y < H; y++) for (x = 0; x < W; x++) { i = (y * W + x) * 4; j = x > 0 ? i - 4 : i; m = x < W - 1 ? i + 4 : i; tmp[i] = (F[j] + 2 * F[i] + F[m]) >> 2; tmp[i + 1] = (F[j + 1] + 2 * F[i + 1] + F[m + 1]) >> 2; tmp[i + 2] = (F[j + 2] + 2 * F[i + 2] + F[m + 2]) >> 2; }
      for (y = 0; y < H; y++) for (x = 0; x < W; x++) { i = (y * W + x) * 4; j = y > 0 ? i - W * 4 : i; m = y < H - 1 ? i + W * 4 : i; U[i] = (tmp[j] + 2 * tmp[i] + tmp[m]) >> 2; U[i + 1] = (tmp[j + 1] + 2 * tmp[i + 1] + tmp[m + 1]) >> 2; U[i + 2] = (tmp[j + 2] + 2 * tmp[i + 2] + tmp[m + 2]) >> 2; }
      tmp = null;
    }
    var E = new Uint8Array(N);   // 1 = same colour as the pixel on the right, 2 = same as the pixel below
    for (y = 0; y < H; y++) for (x = 0, p = y * W; x < W; x++, p++) {
      i = p * 4; e = 0;
      if (x + 1 >= W) e |= 1; else { d = U[i] - U[i + 4]; if (d <= T && d >= -T) { d = U[i + 1] - U[i + 5]; if (d <= T && d >= -T) { d = U[i + 2] - U[i + 6]; if (d <= T && d >= -T) e |= 1; } } }
      j = i + W * 4; if (y + 1 >= H) e |= 2; else { d = U[i] - U[j]; if (d <= T && d >= -T) { d = U[i + 1] - U[j + 1]; if (d <= T && d >= -T) { d = U[i + 2] - U[j + 2]; if (d <= T && d >= -T) e |= 2; } } }
      E[p] = e;
    }
    // runs of flat pixels → connected flat areas
    var rs = new Int32Array(H + 1), cap = 1 << 16, R0 = new Int32Array(cap), R1 = new Int32Array(cap), par = new Int32Array(cap), nr = 0, grow = function () { cap *= 2; var a0 = new Int32Array(cap); a0.set(R0); R0 = a0; a0 = new Int32Array(cap); a0.set(R1); R1 = a0; a0 = new Int32Array(cap); a0.set(par); par = a0; };
    var find = function (a) { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
    for (y = 0; y < H; y++) { rs[y] = nr; var o = y * W, s = -1; for (x = 0; x < W; x++) { p = o + x; var ok = E[p] === 3 && (x === 0 || (E[p - 1] & 1)) && (y === 0 || (E[p - W] & 2)); if (ok) { if (s < 0) s = x; } else if (s >= 0) { if (nr >= cap) grow(); R0[nr] = s; R1[nr] = x - 1; par[nr] = nr; nr++; s = -1; } } if (s >= 0) { if (nr >= cap) grow(); R0[nr] = s; R1[nr] = W - 1; par[nr] = nr; nr++; } }
    rs[H] = nr;
    for (y = 1; y < H; y++) { var a = rs[y - 1], ae = rs[y], b = rs[y], be = rs[y + 1]; while (a < ae && b < be) { if (R1[a] < R0[b]) { a++; continue; } if (R1[b] < R0[a]) { b++; continue; } var pa = find(a), pb = find(b); if (pa !== pb) { if (pa < pb) par[pb] = pa; else par[pa] = pb; } if (R1[a] < R1[b]) a++; else b++; } }
    var area = new Int32Array(nr), need = ch * ch * (noisy ? prep.n1 || 0.7 : 1.05); for (i = 0; i < nr; i++) area[find(i)] += R1[i] - R0[i] + 1;
    // every pixel gets the nearest flat area as its background
    var reg = new Int32Array(N), from = new Int32Array(N), Qe = new Int32Array(N), qh = 0, qt = 0;
    for (y = 0; y < H; y++) for (i = rs[y]; i < rs[y + 1]; i++) { m = find(i); if (area[m] < need) continue; for (x = R0[i]; x <= R1[i]; x++) { p = y * W + x; reg[p] = m + 1; from[p] = p; } }
    for (p = 0; p < N; p++) if (reg[p]) { x = p % W; if ((x > 0 && !reg[p - 1]) || (x < W - 1 && !reg[p + 1]) || (p >= W && !reg[p - W]) || (p < N - W && !reg[p + W])) Qe[qt++] = p; }
    var flatN = qt; var hard = new Uint8Array(N); for (p = 0; p < N; p++) if (reg[p]) hard[p] = 1;
    if (!flatN && !reg[0]) { for (p = 0; p < N; p++) { reg[p] = 1; from[p] = 0; } }
    while (qh < qt) { p = Qe[qh++]; x = p % W; m = reg[p]; j = from[p];
      if (x > 0 && !reg[p - 1]) { reg[p - 1] = m; from[p - 1] = j; Qe[qt++] = p - 1; } if (x < W - 1 && !reg[p + 1]) { reg[p + 1] = m; from[p + 1] = j; Qe[qt++] = p + 1; }
      if (p >= W && !reg[p - W]) { reg[p - W] = m; from[p - W] = j; Qe[qt++] = p - W; } if (p < N - W && !reg[p + W]) { reg[p + W] = m; from[p + W] = j; Qe[qt++] = p + W; } }
    // difference from the background; the soft edge between two flat areas (a button on a card) is not ink
    var S = Math.max(3, Math.round(ch / 6.5)), w = Math.ceil(W / S), h = Math.ceil(H / S), mx = new Uint8Array(w * h), D = new Uint8Array(N), r1 = Math.max(2, Math.round(k * 1.6)), dirs = [-1, 1, -W, W], bx, by;
    for (y = 0; y < H; y++) { by = (y / S) | 0; for (x = 0; x < W; x++) {
      p = y * W + x; if (hard[p]) continue; i = p * 4; j = from[p] * 4; var d0 = Math.abs(F[i] - F[j]), d1 = Math.abs(F[i + 1] - F[j + 1]), d2 = Math.abs(F[i + 2] - F[j + 2]); d = d0 > d1 ? (d0 > d2 ? d0 : d2) : (d1 > d2 ? d1 : d2);
      if (d > 8) for (q = 0; q < 4; q++) { var z = p + dirs[q] * r1; if (z < 0 || z >= N || (q < 2 && (x + dirs[q] * r1 < 0 || x + dirs[q] * r1 >= W)) || reg[z] === reg[p]) continue;
        z = from[z] * 4; var v0 = F[z] - F[j], v1 = F[z + 1] - F[j + 1], v2 = F[z + 2] - F[j + 2], vv = v0 * v0 + v1 * v1 + v2 * v2; if (vv < 100) continue;
        var u0 = F[i] - F[j], u1 = F[i + 1] - F[j + 1], u2 = F[i + 2] - F[j + 2], tt = (u0 * v0 + u1 * v1 + u2 * v2) / vv; if (tt < 0) tt = 0; if (tt > 1) tt = 1; e = Math.max(Math.abs(u0 - tt * v0), Math.abs(u1 - tt * v1), Math.abs(u2 - tt * v2)); if (e < d) d = e; }
      if (d <= 8) d = 0; D[p] = d; bx = (x / S) | 0; if (d > mx[by * w + bx]) mx[by * w + bx] = d;
    } }
    var m2 = new Uint8Array(w * h), m3 = new Uint8Array(w * h);   // local contrast, never below 34, so grey hints become as dark as titles
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) { m = 0; for (q = Math.max(0, x - 5); q <= Math.min(w - 1, x + 5); q++) if (mx[y * w + q] > m) m = mx[y * w + q]; m2[y * w + x] = m; }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) { m = 0; for (q = Math.max(0, y - 2); q <= Math.min(h - 1, y + 2); q++) if (m2[q * w + x] > m) m = m2[q * w + x]; m3[y * w + x] = m; }
    for (y = 0; y < H; y++) { by = Math.min(h - 1, (y / S) | 0); for (x = 0; x < W; x++) { var lm = m3[by * w + Math.min(w - 1, (x / S) | 0)]; if (lm < 34) lm = 34; var v = 255 - D[y * W + x] * 286 / lm; if (v < 0) v = 0; i = (y * W + x) * 4; F[i] = F[i + 1] = F[i + 2] = v; F[i + 3] = 255; } }
    g.putImageData(full, 0, 0); return c;
  }
  prep.ch = 26;

  // ---------- 2 · pieces → labels with exact boxes
  function seg(nc) {
    var W = nc.width, H = nc.height, im = g2(nc).getImageData(0, 0, W, H), F = im.data, N = W * H, B = new Uint8Array(N), i, x, y;
    for (i = 0; i < N; i++) B[i] = F[i * 4] < 140 ? 1 : 0;
    var runs = [], rs = new Int32Array(H + 1), par = [], find = function (a) { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
    for (y = 0; y < H; y++) { rs[y] = runs.length; var o = y * W; for (x = 0; x < W;) { if (!B[o + x]) { x++; continue; } var s = x; while (x < W && B[o + x]) x++; runs.push([s, x - 1, y]); par.push(par.length); } }
    rs[H] = runs.length;
    for (y = 1; y < H; y++) { var a = rs[y - 1], ae = rs[y], b = rs[y], be = rs[y + 1]; while (a < ae && b < be) { var ra = runs[a], rb = runs[b]; if (ra[1] + 1 < rb[0]) { a++; continue; } if (rb[1] + 1 < ra[0]) { b++; continue; } var pa = find(a), pb = find(b); if (pa !== pb) par[Math.max(pa, pb)] = Math.min(pa, pb); if (ra[1] < rb[1]) a++; else b++; } }
    var C = {}, L = [];
    for (i = 0; i < runs.length; i++) { var r = find(i), q = C[r], ru = runs[i]; if (!q) { q = C[r] = { x0: 1e9, y0: 1e9, x1: -1, y1: -1, n: 0, rs: [] }; L.push(q); } if (ru[0] < q.x0) q.x0 = ru[0]; if (ru[1] > q.x1) q.x1 = ru[1]; if (ru[2] < q.y0) q.y0 = ru[2]; if (ru[2] > q.y1) q.y1 = ru[2]; q.n += ru[1] - ru[0] + 1; q.rs.push(i); }
    L.forEach(function (c) { c.w = c.x1 - c.x0 + 1; c.h = c.y1 - c.y0 + 1; });
    var hs = L.filter(function (c) { return c.h >= 9 && c.h <= 120 && c.w <= 140 && c.w >= 3 && c.w / c.h < 2.4 && c.n / (c.w * c.h) < 0.85; }).map(function (c) { return c.h; }).sort(function (p, z) { return p - z; }), ch = hs.length > 5 ? hs[Math.floor(hs.length * 0.7)] : 26;
    var keep = L.filter(function (c) {
      if (c.n < 5 || (c.w < 3 && c.h < 3)) return false;
      if (c.h > ch * 3.4 || c.w > ch * 6) return false;
      if (c.w > 1.6 * ch && c.w >= 3 * c.h) return false;
      if (c.h > 1.7 * ch && c.h >= 3 * c.w) return false;
      if (c.w > 1.9 * ch && c.h > 1.9 * ch && c.n / (c.w * c.h) < 0.16) return false;
      return true;
    });
    var S = Math.max(2, Math.round(ch / 9)), gw = Math.ceil(W / S), gh = Math.ceil(H / S), G = new Int32Array(gw * gh), P = [], fd = function (z) { while (P[z] !== z) { P[z] = P[P[z]]; z = P[z]; } return z; }, un = function (p, z) { p = fd(p); z = fd(z); if (p !== z) P[Math.max(p, z)] = Math.min(p, z); };
    keep.forEach(function (c, k) { P.push(k); c.rs.forEach(function (ri) { var u = runs[ri], gy = (u[2] / S) | 0; for (var gx = (u[0] / S) | 0, e = (u[1] / S) | 0; gx <= e; gx++) G[gy * gw + gx] = k + 1; }); });
    var hx = Math.max(1, Math.round(ch * 0.85 / S)), hy = Math.max(1, Math.round(ch * 0.16 / S)), last, lx, v;
    for (y = 0; y < gh; y++) { last = -1; lx = -99; for (x = 0; x < gw; x++) { v = G[y * gw + x]; if (!v) continue; if (last >= 0 && x - lx <= hx + 1) un(last, v - 1); last = v - 1; lx = x; } }
    for (x = 0; x < gw; x++) { last = -1; lx = -99; for (y = 0; y < gh; y++) { v = G[y * gw + x]; if (!v) continue; if (last >= 0 && y - lx <= hy + 1) un(last, v - 1); last = v - 1; lx = y; } }
    var M = {}, O = [];
    keep.forEach(function (c, k) { var r2 = fd(k), z = M[r2]; if (!z) { z = M[r2] = { x0: 1e9, y0: 1e9, x1: -1, y1: -1, n: 0, k: 0, cs: [] }; O.push(z); } z.x0 = Math.min(z.x0, c.x0); z.y0 = Math.min(z.y0, c.y0); z.x1 = Math.max(z.x1, c.x1); z.y1 = Math.max(z.y1, c.y1); z.n += c.n; z.k++; z.cs.push(c); });
    O.forEach(function (z) {   // bits of a button's or tag's frame stuck to a label: keep the band where the letters are, drop thin lines standing apart at its ends
      var H0 = z.y1 - z.y0 + 1, cs = z.cs; if (cs.length < 2) return;
      if (H0 > ch * 1.45) {
        var top = 0, bs = -1, bh = Math.round(ch * 1.15), prof = new Float64Array(H0 + bh + 2); cs.forEach(function (c) { if (c.w <= ch * 1.6 && c.h <= ch * 1.35) for (var q = c.y0; q <= c.y1; q++) prof[q - z.y0] += c.n / c.h; });
        for (var q = 0; q + bh <= H0; q++) { var s2 = 0; for (var u = 0; u < bh; u++) s2 += prof[q + u]; if (s2 > bs) { bs = s2; top = q; } }
        var y0 = z.y0 + top - ch * 0.12, y1 = z.y0 + top + bh + ch * 0.12, In = cs.filter(function (c) { return c.y0 >= y0 && c.y1 <= y1 && c.w <= ch * 1.6; }), nIn = In.reduce(function (a, c) { return a + c.n; }, 0), more = cs.filter(function (c) { return c.y0 > y1 - ch * 0.3 || c.y1 < y0 + ch * 0.3; }).filter(function (c) { return c.h > ch * 0.5 && c.w > ch * 0.3 && c.w <= ch * 1.6; }).length;
        if (In.length && more < 2 && nIn > z.n * 0.35) cs = In;
      }
      for (var pass = 0; pass < 3 && cs.length > 1; pass++) {
        cs = cs.slice().sort(function (p, q) { return p.x0 - q.x0; }); var f = cs[0], r0 = 1e9, l0 = -1, e = cs.reduce(function (a, c) { return c.x1 > a.x1 ? c : a; }); cs.forEach(function (c) { if (c !== f && c.x0 < r0) r0 = c.x0; if (c !== e && c.x1 > l0) l0 = c.x1; });
        var thin = function (c, gap) { return gap > ch * 0.45 && c.w <= ch * 0.22 && (c.h > ch * 0.95 || c.h < ch * 0.4); }, n0 = cs.length;
        if (thin(f, r0 - f.x1)) cs = cs.filter(function (c) { return c !== f; }); if (cs.length > 1 && thin(e, e.x0 - l0)) cs = cs.filter(function (c) { return c !== e; }); if (cs.length === n0) break;
      }
      if (cs.length !== z.cs.length) { z.cs = cs; z.k = cs.length; z.n = 0; z.x0 = z.y0 = 1e9; z.x1 = z.y1 = -1; cs.forEach(function (c) { z.n += c.n; z.x0 = Math.min(z.x0, c.x0); z.y0 = Math.min(z.y0, c.y0); z.x1 = Math.max(z.x1, c.x1); z.y1 = Math.max(z.y1, c.y1); }); }
    });
    O = O.map(function (z) { return { x: z.x0, y: z.y0, w: z.x1 - z.x0 + 1, h: z.y1 - z.y0 + 1, k: z.k, n: z.n, cs: z.cs }; }).filter(function (z) { return z.h >= ch * 0.42 && z.h <= ch * 3.4 && z.w >= ch * 0.3 && z.n / (z.w * z.h) < 0.8; });
    O.sort(function (p, z) { return Math.abs(p.y + p.h / 2 - z.y - z.h / 2) < ch * 0.5 ? p.x - z.x : p.y - z.y; });
    O.forEach(function (z) {   // where the blank gaps are (查看   编辑 = two words) and how the label ends (a comma leaves a wide blank after it)
      var cs = z.cs.slice().sort(function (p, q) { return p.x0 - q.x0; }), end = cs[0].x1; z.gaps = []; z.tail = null;
      cs.forEach(function (c) { if (c.x0 - end > ch * 0.4) z.gaps.push([end + 1 - z.x, c.x0 - end - 1]); if (c.x1 > end) end = c.x1; });
      var lc = cs.filter(function (c) { return c.x1 >= z.x + z.w - 2; })[0]; z.comma = !!(lc && lc.h < ch * 0.5 && lc.w < ch * 0.4 && lc.y0 > z.y + z.h * 0.5);
    });
    for (i = 0; i + 1 < O.length; i++) { var A = O[i], Z = O[i + 1]; if (A.comma && Math.abs(A.y + A.h / 2 - Z.y - Z.h / 2) < ch * 0.5 && Z.x - A.x - A.w > 0 && Z.x - A.x - A.w < ch * 1.35) { var x1 = Math.max(A.x + A.w, Z.x + Z.w), y1 = Math.max(A.y + A.h, Z.y + Z.h); Z.gaps = []; Z.y = Math.min(A.y, Z.y); Z.x = A.x; Z.w = x1 - Z.x; Z.h = y1 - Z.y; Z.cs = A.cs.concat(Z.cs); O.splice(i, 1); i--; } }
    var cc = mkc(W, H), cg = g2(cc), ci = cg.createImageData(W, H), D = ci.data, DH = 3, DV = 2; D.fill(255);
    O.forEach(function (z) { z.cs.forEach(function (c) { c.rs.forEach(function (ri) { var u = runs[ri]; for (var yy = Math.max(0, u[2] - DV); yy <= Math.min(H - 1, u[2] + DV); yy++) for (var xx = Math.max(0, u[0] - DH); xx <= Math.min(W - 1, u[1] + DH); xx++) { var j = (yy * W + xx) * 4; if (F[j] < D[j]) D[j] = D[j + 1] = D[j + 2] = F[j]; } }); }); delete z.cs; });
    cg.putImageData(ci, 0, 0);
    return { boxes: O, ch: ch, clean: cc };
  }

  // ---------- 3 · the OCR engine (web worker, files hosted with the site)
  var OW = null, ID = 0, CB = {};
  function worker() {
    if (OW) return OW; OW = new Worker("/vendor/ocr-worker.js?v=3");
    OW.onmessage = function (e) { var d = e.data, f = CB[d.id]; if (!f) return; if (d.prog) { f.p && f.p(d.prog, d.of); return; } delete CB[d.id]; f(d); };
    OW.onerror = function () { Object.keys(CB).forEach(function (k) { var f = CB[k]; delete CB[k]; f({ ok: false, error: "the reader could not start" }); }); OW = null; };
    return OW;
  }
  function ocr(c, rects, langs, prog, maxMs) {
    return new Promise(function (res) {
      if (!rects.length) return res([]);
      var w; try { w = worker(); } catch (e) { return res(null); }
      c.toBlob(function (b) { if (!b) return res(null); b.arrayBuffer().then(function (buf) { var id = ++ID, f = function (d) { res(d && d.ok ? d.out : null); }; f.p = prog; CB[id] = f; w.postMessage({ id: id, op: "rects", image: buf, langs: langs, rects: rects, psm: 7, maxMs: maxMs || 40000 }, [buf]); setTimeout(function () { if (CB[id]) { delete CB[id]; res(null); } }, 90000); }); }, "image/png");
    });
  }
  // spaces the engine puts between Chinese characters go away, spaces between Latin words stay
  function clean(t) { return String(t || "").replace(/\s+/g, " ").replace(/([\u3400-\u9fff\uf900-\ufaff，。！？；：、（）“”])\s+(?=[\u3400-\u9fff\uf900-\ufaff，。！？；：、（）“”0-9])/g, "$1").replace(/([0-9%])\s+(?=[\u3400-\u9fff\uf900-\ufaff，。])/g, "$1").trim(); }

  // colours inside a box: background = the most common colour, ink = the colour farthest from it
  function inks(px, W, H, b) {
    var x0 = Math.max(0, Math.round(b.x - 3)), y0 = Math.max(0, Math.round(b.y - 3)), x1 = Math.min(W, Math.round(b.x + b.w + 3)), y1 = Math.min(H, Math.round(b.y + b.h + 3)), H4 = {}, best = 0, bk = "", st = Math.max(1, Math.floor(Math.sqrt((x1 - x0) * (y1 - y0) / 2600))), x, y, i;
    for (y = y0; y < y1; y += st) for (x = x0; x < x1; x += st) { i = (y * W + x) * 4; var k = (px[i] >> 4) + "," + (px[i + 1] >> 4) + "," + (px[i + 2] >> 4), o = H4[k] || (H4[k] = [0, 0, 0, 0]); o[0]++; o[1] += px[i]; o[2] += px[i + 1]; o[3] += px[i + 2]; if (o[0] > best) { best = o[0]; bk = k; } }
    var m = H4[bk] || [1, 255, 255, 255], bg = [m[1] / m[0], m[2] / m[0], m[3] / m[0]], L = [];
    Object.keys(H4).forEach(function (k) { var o = H4[k], c = [o[1] / o[0], o[2] / o[0], o[3] / o[0]], d = Math.abs(c[0] - bg[0]) + Math.abs(c[1] - bg[1]) + Math.abs(c[2] - bg[2]); L.push([d, o[0], c]); });
    L.sort(function (a, z) { return z[0] - a[0]; }); var need = 0, tot = L.reduce(function (a, z) { return a + (z[0] > 40 ? z[1] : 0); }, 0) * 0.3, fg = [0, 0, 0], n = 0;   // the farthest third of the ink pixels
    for (i = 0; i < L.length && need < Math.max(3, tot); i++) { fg[0] += L[i][2][0] * L[i][1]; fg[1] += L[i][2][1] * L[i][1]; fg[2] += L[i][2][2] * L[i][1]; n += L[i][1]; need += L[i][1]; }
    var hx = function (c) { return "#" + c.map(function (v) { return ("0" + Math.max(0, Math.min(255, Math.round(v))).toString(16)).slice(-2); }).join(""); };
    var ink = 0, all = 0; L.forEach(function (z) { all += z[1]; if (z[0] > (L[0] ? L[0][0] : 0) * 0.5) ink += z[1]; });
    return { bg: hx(bg), fg: n ? hx([fg[0] / n, fg[1] / n, fg[2] / n]) : "#111111", cover: all ? ink / all : 0 };
  }
  // a doubtful label again: cut from the original, its own background removed, enlarged, frame edges trimmed, stacked on a white sheet
  function retrySheet(src, px, L, ch0) {
    var T = 40, pad = 14, rows = [], y = 10, W = 0;
    L.forEach(function (l) { var m = Math.max(2, Math.round(l.h * 0.14)), sc = Math.min(4, T / Math.max(8, Math.min(l.h, ch0 * 1.25))), w = Math.round((l.w + 2 * m) * sc), h = Math.round((l.h + 2 * m) * sc); rows.push({ l: l, m: m, sc: sc, x: 16, y: y, w: w, h: h }); y += h + pad * 2; W = Math.max(W, w + 32); });
    var c = mkc(Math.min(6000, W), Math.min(12000, y + 10)), g = g2(c); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = "high";
    rows.forEach(function (r) {
      if (r.y + r.h > c.height) return; var t = mkc(r.w, r.h), tg = g2(t); tg.imageSmoothingQuality = "high"; tg.drawImage(src, r.l.x - r.m, r.l.y - r.m, r.l.w + 2 * r.m, r.l.h + 2 * r.m, 0, 0, r.w, r.h);
      var im = tg.getImageData(0, 0, r.w, r.h), D = im.data, bg = [parseInt(r.l.bg.slice(1, 3), 16), parseInt(r.l.bg.slice(3, 5), 16), parseInt(r.l.bg.slice(5, 7), 16)], mx = 30, i, d;
      for (i = 0; i < D.length; i += 4) { d = Math.max(Math.abs(D[i] - bg[0]), Math.abs(D[i + 1] - bg[1]), Math.abs(D[i + 2] - bg[2])); D[i + 3] = d; if (d > mx) mx = d; }
      for (i = 0; i < D.length; i += 4) { d = 255 - Math.min(255, D[i + 3] * 280 / mx); D[i] = D[i + 1] = D[i + 2] = d; D[i + 3] = 255; }
      // frame edges: rows / columns at the border that are mostly dark
      var dark = function (x, y2) { return D[(y2 * r.w + x) * 4] < 128; }, e, q, n; var wipe = function (x, y2, w2, h2) { for (var yy = y2; yy < y2 + h2; yy++) for (var xx = x; xx < x + w2; xx++) { var j = (yy * r.w + xx) * 4; D[j] = D[j + 1] = D[j + 2] = 255; } }, lim = Math.round(r.h * 0.22);
      for (e = 0; e < lim; e++) { n = 0; for (q = 0; q < r.w; q++) if (dark(q, e)) n++; if (n > r.w * 0.45) wipe(0, 0, r.w, e + 1); n = 0; for (q = 0; q < r.w; q++) if (dark(q, r.h - 1 - e)) n++; if (n > r.w * 0.45) wipe(0, r.h - 1 - e, r.w, e + 1); }
      for (e = 0; e < lim; e++) { n = 0; for (q = 0; q < r.h; q++) if (dark(e, q)) n++; if (n > r.h * 0.7) wipe(0, 0, e + 1, r.h); n = 0; for (q = 0; q < r.h; q++) if (dark(r.w - 1 - e, q)) n++; if (n > r.h * 0.7) wipe(r.w - 1 - e, 0, e + 1, r.h); }
      tg.putImageData(im, 0, 0); g.drawImage(t, r.x, r.y);
    });
    return { c: c, rects: rows.map(function (r) { return [Math.max(0, r.x - 8), Math.max(0, r.y - 8), Math.min(c.width - r.x + 8, r.w + 16), Math.min(c.height - r.y + 8, r.h + 16)]; }) };
  }
  function good(t, c) { var z = clean(t); if (!z) return 0; var zh = (z.match(/[\u3400-\u9fff]/g) || []).length, odd = (z.match(/[^\u3400-\u9fffA-Za-z0-9 .,:;%\/\-+()&#@'"!?，。！？；：、（）“”‘’₹¥*_=<>…·|\[\]【】《》]/g) || []).length; return c - odd * 12 + (zh ? 4 : 0) - (zh === 0 && /[A-Za-z]/.test(z) && !/[aeiouAEIOU0-9]/.test(z) ? 25 : 0); }

  function read(src, o) {
    o = o || {}; var prog = o.prog || function () { }, t0 = Date.now(), W = src.width, H = src.height, k = Math.min(2.4, Math.max(0.5, 2400 / Math.max(W, H))), nc, sg;
    prog(0.04, "Looking for the text…");
    return new Promise(function (r) { setTimeout(r, 20); }).then(function () {
      prep.ch = 26; nc = prep(src, k); sg = seg(nc);
      var TC = o.tc || 24, want = Math.max(0.45, Math.min(3.2, k * TC / sg.ch)); while (W * want * H * want > 9.5e6) want *= 0.95;
      if (sg.boxes.length && Math.abs(want / k - 1) > 0.18) { prep.ch = TC; nc = prep(src, want); sg = seg(nc); k = want; }
      var p = Math.round(sg.ch * 0.35), rects = sg.boxes.map(function (b) { var x = Math.max(0, b.x - p), y = Math.max(0, b.y - p); return [x, y, Math.min(nc.width - x, b.w + 2 * p), Math.min(nc.height - y, b.h + 2 * p)]; });
      prog(0.12, "Reading " + rects.length + " labels…");
      return ocr(sg.clean, rects, o.l1 || "chi_sim", function (n, of) { prog(0.12 + 0.6 * n / of, "Reading " + n + " of " + of + " labels…"); });
    }).then(function (R) {
      if (!R) return { lines: [], ch: sg.ch / k, ms: Date.now() - t0, err: "This browser couldn't run the on-device reader" };
      var px = g2(src).getImageData(0, 0, W, H).data, L = sg.boxes.map(function (b, i) { var l = { t: clean(R[i].t), c: R[i].c, x: b.x / k, y: b.y / k, w: b.w / k, h: b.h / k }, q = inks(px, W, H, l); l.bg = q.bg; l.fg = q.fg; l.cv = q.cover; l.gp = b.gaps.map(function (z) { return [z[0] / b.w, z[1] / b.w]; }); return l; });
      // sure = a dictionary word, or plain numbers / English read clearly; everything else is read a second time, bigger
      var MB = root.MBG, inDict = function (s) { return !!(MB && CJK.test(s) && MB.known(s)); };
      L.forEach(function (l) { l.ok = (inDict(l.t) && l.c >= 50) || (!CJK.test(l.t) && l.c >= 84) ? 1 : 0; });
      var weak = L.filter(function (l) { return !l.ok; }).sort(function (a, z) { return a.c - z.c; }).slice(0, 130); if (!weak.length) return finish(L);
      prog(0.74, "Reading " + weak.length + " labels again to be sure…");
      var sh = retrySheet(src, px, weak, sg.ch / k);
      return ocr(sh.c, sh.rects, o.l2 || "chi_sim", function (n, of) { prog(0.74 + 0.2 * n / of, "Reading " + n + " of " + of + " again to be sure…"); }, 25000).then(function (R2) {
        weak.forEach(function (l, i) {
          var t2 = R2 && R2[i] ? clean(R2[i].t) : "", c2 = R2 && R2[i] ? R2[i].c : 0; if (o.dbg) o.dbg.push([l.t, Math.round(l.c), t2, Math.round(c2), Math.round(l.x), Math.round(l.y), Math.round(l.w), Math.round(l.h)]);
          if (t2 && t2.replace(/\s/g, "") === l.t.replace(/\s/g, "")) { l.ok = 1; l.c = Math.max(l.c, c2, 86); }
          else if (t2 && ((inDict(t2) && !inDict(l.t)) || (!inDict(l.t) && good(t2, c2) > good(l.t, l.c) + (CJK.test(l.t) || CJK.test(t2) ? 0 : 10)))) { l.t = t2; l.c = c2; if (inDict(t2)) l.ok = 1; }
          if (MB && !l.ok) { var f = MB.snap(l.t, l.c); if (f) { l.t = f; l.sn = 1; l.c = Math.min(l.c, 78); } }
        });
        return finish(L);
      });
    });
    function finish(L) {
      // drop what isn't text: icons and borders read as one or two odd marks
      var chS = sg.ch / k, MB = root.MBG, un = [];
      L = L.filter(function (l) {
        var z = l.t.replace(/\s/g, ""), cj = (z.match(/[\u3400-\u9fff]/g) || []).length, bad = !z;
        if (!cj && l.c < 60 && (z.length <= 3 || !/[A-Za-z0-9]{3}/.test(z))) bad = true;
        else if (cj && cj <= 1 && z.length <= 2 && !/\d/.test(z) && !(MB && MB.known(z)) && l.w < l.h * 1.7) bad = true;   // a corner or an icon read as one character
        else if (l.c < 22 && (z.length <= 2 || !(MB && MB.known(z)))) bad = true;
        else if (/^[|()\[\]{}<>\\\/_~`'"^.,:;\-—=+*]+$/.test(z)) bad = true;
        // looks like a label but couldn't be read here: its place is kept for the AI, which sees the picture
        if (bad && l.w >= l.h * 1.5 && l.h >= chS * 0.62 && l.h <= chS * 1.9 && un.length < 60) un.push({ t: "", un: 1, c: 0, x: l.x, y: l.y, w: l.w, h: l.h, bg: l.bg, fg: l.fg, cv: l.cv, ln: 1, lh: l.h, ok: 0 });
        return !bad;
      });
      L.forEach(function (l) {   // 查看 编辑: put the space back where the picture has a real gap
        var z = l.t; if (!l.gp || !l.gp.length || !/^[\u3400-\u9fff]+$/.test(z) || z.length < 3) return;
        var G = l.gp.reduce(function (a, x) { return a + x[1]; }, 0), cw = (1 - G) / z.length, used = 0, cut = []; l.gp.forEach(function (x) { var n = Math.round((x[0] - used) / cw); used += x[1]; if (n > 0 && n < z.length) cut.push(n); });
        if (cut.length) { var out = "", p = 0; cut.forEach(function (n) { if (n > p) { out += z.slice(p, n) + " "; p = n; } }); l.t = out + z.slice(p); }
      });
      // a sentence that runs over several lines is one text: same left edge, same size, the line above is full
      L.sort(function (p, z) { return p.y - z.y || p.x - z.x; }); var used = {}, out2 = [];
      L.forEach(function (l, i) {
        if (used[i]) return; var P = { t: l.t, c: l.c, x: l.x, y: l.y, w: l.w, h: l.h, bg: l.bg, fg: l.fg, cv: l.cv, ok: l.ok, sn: l.sn }, last = l, n = 1, wide = l.w;
        if (CJK.test(l.t) && l.t.replace(/\s/g, "").length >= 10 && !/[。！？!?]$/.test(l.t)) for (var j = i + 1; j < L.length; j++) {
          var m = L[j]; if (used[j] || m.y > last.y + last.h + chS * 1.15) { if (m.y > last.y + last.h + chS * 1.15) break; continue; }
          if (m.y < last.y + last.h * 0.7 || Math.abs(m.x - l.x) > chS * 0.7 || Math.abs(m.h - l.h) > l.h * 0.3 || !CJK.test(m.t) || last.w < wide * 0.82 || m.w > wide * 1.08) continue;
          used[j] = 1; n++; P.t += m.t; P.c = Math.min(P.c, m.c); P.w = Math.max(P.w, m.w); P.h = m.y + m.h - P.y; P.ok = P.ok && m.ok; last = m; if (/[。！？!?]$/.test(m.t)) break;
        }
        P.ln = n; P.lh = l.h; out2.push(P);
      });
      L = out2.concat(un); L.sort(function (p, z) { return Math.abs(p.y + p.lh / 2 - z.y - z.lh / 2) < chS * 0.5 ? p.x - z.x : p.y - z.y; });
      L.forEach(function (l, i) { l.i = String(i + 1); l.bold = l.cv > 0.33; });
      prog(0.95, "Read " + (L.length - un.length) + " labels"); return { lines: L, un: un.length, ch: chS, ms: Date.now() - t0 };
    }
  }

  // ---------- 4 · English in place of the Chinese
  function lum(h) { return 0.3 * parseInt(h.slice(1, 3), 16) + 0.59 * parseInt(h.slice(3, 5), 16) + 0.11 * parseInt(h.slice(5, 7), 16); }
  function wrap(g, t, w) { var out = [], cur = ""; String(t).split(/\s+/).forEach(function (x) { var n = cur ? cur + " " + x : x; if (cur && g.measureText(n).width > w) { out.push(cur); cur = x; } else cur = n; }); if (cur) out.push(cur); return out; }
  // items: every label on the picture [{ x, y, w, h, ln?, lh?, e, bg, fg, bold }] — those without e stay as they are (they only take their place)
  function paint(src, items, o) {
    o = o || {}; var W = src.width, H = src.height, c = mkc(W, H), g = c.getContext("2d"), px = o.px || g2(src).getImageData(0, 0, W, H).data, nz = noise(src), TH = nz ? 27 : 17, RG = nz ? 5 : 1; g.drawImage(src, 0, 0); g.textBaseline = "middle";
    var FF = 'system-ui, "Segoe UI", Roboto, "Noto Sans", sans-serif', rgb = function (h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; };
    var A = items.filter(function (l) { return l.e; }), LH = function (l) { return l.lh || l.h; }, near = function (a, b, t) { return Math.abs(a - b) <= t; }, cen = function (l) { return l.x + l.w / 2; };
    // a column / row of a few pixels averaged (so JPEG noise doesn't look like an edge) against the label's background
    var sm = function (j0, dj, n, b) { var s0 = 0, s1 = 0, s2 = 0; for (var q = 0, j = j0; q < n; q++, j += dj) { s0 += px[j]; s1 += px[j + 1]; s2 += px[j + 2]; } return Math.abs(s0 / n - b[0]) + Math.abs(s1 / n - b[1]) + Math.abs(s2 / n - b[2]) < TH; };
    var col = function (x, y, b, r) { if (x < 0 || x >= W) return false; var y0 = Math.max(0, y - r), y1 = Math.min(H - 1, y + r); return y1 >= y0 && sm((y0 * W + x) * 4, W * 4, y1 - y0 + 1, b); };
    var rowOk = function (y, x0, x1, b) { x0 = Math.max(0, x0); x1 = Math.min(W, x1); return y >= 0 && y < H && x1 > x0 && sm((y * W + x0) * 4, 4, x1 - x0, b); };
    var font = function (l, fs) { return (l.bold ? "700 " : "500 ") + fs + "px " + FF; }, big = function (l) { return Math.max(7, LH(l) * 0.92); };
    // 1 · where does each label sit: free space around it, and is it left-aligned, centred or right-aligned?
    A.forEach(function (l) {
      var b = rgb(l.bg), hh = LH(l), cy = Math.round(l.y + (l.ln > 1 ? hh / 2 : l.h / 2)), rr = Math.max(1, Math.min(5, Math.round(hh * 0.25))), x;
      var row = items.filter(function (z) { return z !== l && z.y < l.y + l.h - 2 && z.y + z.h > l.y + 2; }); l._L = null; l._R = null;
      row.forEach(function (z) { if (cen(z) < l.x) { if (!l._L || z.x + z.w > l._L.x + l._L.w) l._L = z; } else if (cen(z) > l.x + l.w) { if (!l._R || z.x < l._R.x) l._R = z; } });
      var L0 = l._L ? l._L.x + l._L.w + RG : 2, R0 = l._R ? l._R.x - RG : W - 2, eL = false, eR = false;
      for (x = Math.round(l.x - 1 - RG); x > L0; x--) if (!col(x, cy, b, rr)) { eL = true; break; } l._l = eL ? x + 2 : l._L ? L0 - RG : 3;
      for (x = Math.round(l.x + l.w + 1 + RG); x < R0; x++) if (!col(x, cy, b, rr)) { eR = true; break; } l._r = eR ? x - 2 : l._R ? R0 + RG : W - 3;
      l._eL = eL; l._eR = eR; var gl = l.x - l._l, gr = l._r - l.x - l.w, sib = items.filter(function (z) { return z !== l && !near(z.y, l.y, hh * 0.6) && Math.abs(z.y - l.y) < hh * 9; });
      var tt = Math.max(2.5, hh * 0.24), tL = sib.some(function (z) { return near(z.x, l.x, tt); }), tR = sib.some(function (z) { return near(z.x + z.w, l.x + l.w, tt) && !near(z.x, l.x, tt * 1.5); }), tC = sib.some(function (z) { return near(cen(z), cen(l), tt) && !near(z.x, l.x, tt * 1.5); });
      var R1 = row.filter(function (z) { return near(z.y + z.h / 2, l.y + l.h / 2, hh * 0.4) && z.h < hh * 1.6; }).concat([l]).sort(function (p, z) { return p.x - z.x; }).map(cen), grid = false;
      if (R1.length >= 3) { var d0 = (R1[R1.length - 1] - R1[0]) / (R1.length - 1); grid = d0 > hh * 2.5 && R1.every(function (v, i) { return near(v, R1[0] + d0 * i, Math.max(3, d0 * 0.06)); }); }
      var tV = gl > hh * 4 && gr < hh * 2.2 && gr < gl * 0.3 && (l._L || !eL || gl > W * 0.3) && sib.some(function (z) { return near(z.x + z.w, l.x + l.w, tt); });
      l._al = l.ln > 1 ? "l" : tV ? "r" : eL && eR && near(gl, gr, Math.max(4, hh * 0.45)) && gl < hh * 6 ? "c" : grid ? "c" : tR && !tL ? "r" : tC && !tL && !tR ? "c" : !tL && near(cen(l), W / 2, W * 0.012) && l.w < W * 0.6 ? "c" : "l";
      var up = 0, dn = 0, c0 = Math.round(l.x), c1 = Math.round(l.x + l.w); while (up < hh * 0.6 && rowOk(Math.round(l.y - 2 - RG - up), c0, c1, b)) up++; while (dn < hh * 0.6 && rowOk(Math.round(l.y + l.h + 1 + RG + dn), c0, c1, b)) dn++;
      l._v = Math.max(0, Math.min(up, dn) + RG - 1); g.font = font(l, big(l)); l._need = g.measureText(l.e).width;
    });
    // 2 · neighbours share the gap between them by what each one needs
    var ex = function (l, side) { var m = Math.max(0, l._need - l.w); return l._al === "c" ? m / 2 : l._al === "r" ? (side < 0 ? m : 0) : side > 0 ? m : 0; };
    A.forEach(function (l) {
      if (!l._eR && l._R) { var z = l._R, gap = z.x - l.x - l.w, sp = Math.min(gap * 0.5, LH(l) * 0.4), a1 = ex(l, 1), a2 = z.e ? ex(z, -1) : 0; l._r = l.x + l.w + (a1 + a2 + sp <= gap ? gap - sp - a2 : (gap - sp) * a1 / Math.max(1, a1 + a2)); }
      if (!l._eL && l._L) { var y = l._L, gp = l.x - y.x - y.w, s2 = Math.min(gp * 0.5, LH(l) * 0.4), b1 = ex(l, -1), b2 = y.e ? ex(y, 1) : 0; l._l = l.x - (b1 + b2 + s2 <= gp ? gp - s2 - b2 : (gp - s2) * b1 / Math.max(1, b1 + b2)); }
      if (l._al === "c") { var half = Math.max(0, Math.min(l.x - l._l, l._r - l.x - l.w) - 1); l._x = l.x - half; l._w = l.w + 2 * half; }
      else if (l._al === "r") { l._x = Math.min(l.x, l._l + 1); l._w = l.x + l.w - l._x; }
      else { l._x = l.x; l._w = Math.max(l.w, l._r - 1 - l.x); }
    });
    // 3 · the Chinese goes away, 4 · the English is written: the biggest size that fits, on one line or more
    A.forEach(function (l) { g.fillStyle = l.bg; g.fillRect(Math.floor(l.x - 1), Math.floor(l.y - 1), Math.ceil(l.w + 2), Math.ceil(l.h + 2)); });
    A.forEach(function (l) {
      var hh = LH(l), w = l._w, hMax = l.h + 2 * l._v, min = Math.max(6.5, hh * 0.52), fit = function (t) {
        for (var fs = big(l); fs >= min; fs *= 0.96) { g.font = font(l, fs); if (g.measureText(t).width <= w) return { fs: fs, T: [t] }; if (l.ln > 1 || fs < hh * 0.74) { var T = wrap(g, t, w); if (T.length * fs * 1.12 <= hMax && T.every(function (z) { return g.measureText(z).width <= w + 0.5; })) return { fs: fs, T: T }; } } return null; };
      var f = fit(l.e), sh = l.e.replace(/\s*\([^)]*\)\s*$/, ""); l.cut = 0;
      if (sh !== l.e && sh && (!f || f.fs < hh * 0.72)) { var f2 = fit(sh); if (f2 && (!f || f2.fs > f.fs * 1.12)) f = f2; }   // "Agent (state company)" → "Agent" when the place is small
      if (!f) { g.font = font(l, min); var t = l.e; while (t.length > 2 && g.measureText(t + "…").width > w) t = t.slice(0, -1); f = { fs: min, T: [t.replace(/\s+$/, "") + (t.length < l.e.length ? "…" : "")] }; l.cut = 1; }
      var lh = f.fs * 1.12, y0 = l.y + l.h / 2 - f.T.length * lh / 2, fg = l.fg; g.font = font(l, f.fs);
      if (Math.abs(lum(fg) - lum(l.bg)) < 42) fg = lum(l.bg) > 140 ? "#1a1a1a" : "#ffffff"; g.fillStyle = fg;
      f.T.forEach(function (s, i) { var tw = g.measureText(s).width; g.fillText(s, l._al === "c" ? l._x + (w - tw) / 2 : l._al === "r" ? l._x + w - tw : l._x, y0 + lh * (i + 0.5) + f.fs * 0.03); });
      delete l._L; delete l._R;
    });
    return c;
  }
  root.BIMBV = { _prep: prep, colours: function (c, b) { var q = inks(g2(c).getImageData(0, 0, c.width, c.height).data, c.width, c.height, b); return { bg: q.bg, fg: q.fg }; }, read: read, paint: paint, clean: clean, prep: prep, seg: seg, hasZh: function (s) { return CJK.test(String(s || "")); }, stop: function () { if (OW) { OW.terminate(); OW = null; CB = {}; } } };
})(window);
