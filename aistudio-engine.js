// ✨ AI Studio engine — everything that changes a file runs here, on the phone / computer (files are never uploaded).
// window.AIS = { kindOf, fmtSize, searchLevels, image: {...}, pdf: {...}, office: {...}, docx: {...}, xlsx: {...}, pptx: {...}, video: {...}, ssim }
// Needs (loaded by the page when used): window.PDFLib (/vendor/pdf-lib.min.js), window.JSZip (/vendor/jszip.min.js),
// window.PptxGenJS (/vendor/pptx/pptxgen.bundle.js), window.Mp4Muxer (/vendor/mp4muxer/mp4-muxer.min.js).
// The image codec is a parameter so the same PDF / Office code runs in tests without a browser.
(function (root) {
  "use strict";
  var AIS = {};
  var U8 = function (x) { return x instanceof Uint8Array ? x : new Uint8Array(x); };

  // ---------- small helpers ----------
  AIS.fmtSize = function (n) {
    if (n == null || isNaN(n)) return "—";
    if (n < 1024) return n + " B";
    if (n < 1048576) return (n / 1024).toFixed(n < 10240 ? 1 : 0) + " KB";
    return (n / 1048576).toFixed(n < 10485760 ? 2 : 1) + " MB";
  };
  AIS.parseSize = function (s) {   // "800 KB", "2.5mb", "1500" (KB) → bytes
    var m = /^\s*([\d.]+)\s*(b|kb|k|mb|m|gb|g)?\s*$/i.exec(String(s || "")); if (!m) return 0;
    var v = parseFloat(m[1]), u = (m[2] || "kb").toLowerCase();
    return Math.round(v * (u[0] === "g" ? 1073741824 : u[0] === "m" ? 1048576 : u === "b" ? 1 : 1024));
  };
  var EXT = {
    image: /\.(jpe?g|png|webp|bmp|gif|avif|heic|heif)$/i, pdf: /\.pdf$/i, docx: /\.docx$/i, xlsx: /\.(xlsx|xlsm)$/i, xls: /\.(xls|csv|tsv|ods)$/i,
    pptx: /\.pptx$/i, video: /\.(mp4|m4v|mov|webm|mkv|3gp|avi)$/i, audio: /\.(mp3|m4a|aac|wav|ogg|opus)$/i, doc: /\.(doc|ppt|rtf|odt|odp)$/i,
  };
  AIS.kindOf = function (f) {
    var n = String((f && f.name) || ""), t = String((f && f.type) || "");
    if (EXT.pdf.test(n) || t === "application/pdf") return "pdf";
    if (EXT.docx.test(n)) return "docx";
    if (EXT.xlsx.test(n)) return "xlsx";
    if (EXT.pptx.test(n)) return "pptx";
    if (EXT.xls.test(n)) return "sheet";
    if (/^image\//.test(t) || EXT.image.test(n)) return /heic|heif/i.test(n + t) ? "heic" : "image";
    if (/^video\//.test(t) || EXT.video.test(n)) return "video";
    if (/^audio\//.test(t) || EXT.audio.test(n)) return "audio";
    if (EXT.doc.test(n)) return "oldoffice";
    return "other";
  };
  AIS.baseName = function (n) { return String(n || "file").replace(/\.[^.]+$/, "") || "file"; };

  // Try levels light → heavy (sizes shrink as the level rises) and return the lightest level whose size fits the target.
  // evalAt(i) → Promise<{ size, ... }>. Binary search: about log2(n)+1 tries. If none fits → the heaviest result, fits:false.
  AIS.searchLevels = async function (n, evalAt, target, onTry) {
    var cache = {}, ev = async function (i) { if (!cache[i]) { cache[i] = await evalAt(i); if (onTry) onTry(i, cache[i]); } return cache[i]; };
    var first = await ev(0); if (!target || first.size <= target) return Object.assign({ level: 0, fits: true }, first);
    var last = await ev(n - 1); if (last.size > target) return Object.assign({ level: n - 1, fits: false }, last);
    var lo = 0, hi = n - 1;   // lo: too big, hi: fits
    while (hi - lo > 1) { var mid = (lo + hi) >> 1, r = await ev(mid); if (r.size <= target) hi = mid; else lo = mid; }
    return Object.assign({ level: hi, fits: true }, cache[hi]);
  };

  // levels used by PDF / Office image shrinking (long side in px, JPEG quality)
  var LEVELS = [[3200, 0.88], [2800, 0.85], [2600, 0.82], [2400, 0.8], [2200, 0.78], [2000, 0.76], [1900, 0.74], [1750, 0.72], [1600, 0.7], [1500, 0.67], [1400, 0.64], [1300, 0.61], [1200, 0.58], [1100, 0.55], [1024, 0.52], [950, 0.49], [880, 0.46], [820, 0.43], [760, 0.4], [700, 0.37], [640, 0.34]];
  AIS.LEVELS = LEVELS;
  AIS.levelName = function (i) { var L = LEVELS[i]; return L ? "photos up to " + L[0] + " px, quality " + Math.round(L[1] * 100) + "%" : ""; };

  // ---------- browser image codec (canvas) ----------
  function canvas(w, h) {
    if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
    var c = document.createElement("canvas"); c.width = w; c.height = h; return c;
  }
  function toBlob(c, mime, q) {
    if (c.convertToBlob) return c.convertToBlob({ type: mime, quality: q });
    return new Promise(function (ok, no) { c.toBlob(function (b) { b ? ok(b) : no(new Error("Couldn't save the picture")); }, mime, q); });
  }
  // draw src into a w×h canvas with good downscaling (halve in steps for big reductions)
  function drawScaled(src, sw, sh, w, h, bg) {
    var cur = src, cw = sw, ch = sh;
    while (cw / 2 >= w * 1.05 && ch / 2 >= h * 1.05 && cw > 64) {
      var nw = Math.round(cw / 2), nh = Math.round(ch / 2), t = canvas(nw, nh), g = t.getContext("2d");
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(cur, 0, 0, cw, ch, 0, 0, nw, nh); cur = t; cw = nw; ch = nh;
    }
    var c = canvas(w, h), x = c.getContext("2d");
    if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); }
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"; x.drawImage(cur, 0, 0, cw, ch, 0, 0, w, h);
    return c;
  }
  AIS.drawScaled = drawScaled;
  AIS.canvas = canvas;
  AIS.toBlob = toBlob;
  function hasAlpha(src, w, h) {
    var k = Math.min(1, 512 / Math.max(w, h)), cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k)), c = canvas(cw, ch), g = c.getContext("2d");
    g.drawImage(src, 0, 0, cw, ch); var d = g.getImageData(0, 0, cw, ch).data;
    for (var i = 3; i < d.length; i += 4) if (d[i] < 250) return true;
    return false;
  }
  AIS.browserCodec = {
    // input: { kind: "jpeg"|"png"|"blob"|"raw", bytes, mime, w, h, comps }  → handle
    decode: async function (inp) {
      if (inp.kind === "raw") {
        var w = inp.w, h = inp.h, n = inp.comps, src = inp.bytes, c = canvas(w, h), cg = c.getContext("2d"), id = cg.createImageData(w, h), d = id.data;
        for (var i = 0, j = 0; i < w * h; i++, j += n) { if (n === 1) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = src[j]; } else { d[i * 4] = src[j]; d[i * 4 + 1] = src[j + 1]; d[i * 4 + 2] = src[j + 2]; } d[i * 4 + 3] = 255; }
        cg.putImageData(id, 0, 0); return { src: c, w: w, h: h, alpha: false };
      }
      var mime = inp.mime || (inp.kind === "jpeg" ? "image/jpeg" : inp.kind === "png" ? "image/png" : "");
      var bm = await createImageBitmap(new Blob([inp.bytes], { type: mime }));
      return { src: bm, w: bm.width, h: bm.height, alpha: inp.kind === "jpeg" ? false : hasAlpha(bm, bm.width, bm.height) };
    },
    encode: async function (hd, o) {
      var k = Math.min(1, (o.maxSide || 1e9) / Math.max(hd.w, hd.h)), w = Math.max(1, Math.round(hd.w * k)), h = Math.max(1, Math.round(hd.h * k));
      var c = drawScaled(hd.src, hd.w, hd.h, w, h, o.mime === "image/jpeg" ? "#fff" : null), b = await toBlob(c, o.mime || "image/jpeg", o.q);
      return { bytes: new Uint8Array(await b.arrayBuffer()), w: w, h: h, mime: b.type };
    },
    release: function (hd) { try { if (hd && hd.src && hd.src.close) hd.src.close(); } catch (e) { } },
  };

  // ---------- quality score (SSIM on grey, ≤ 384 px) ----------
  AIS.ssimGrey = function (a, b, w, h) {   // a, b: Float32Array grey 0..255
    var C1 = 6.5025, C2 = 58.5225, S = 8, tot = 0, n = 0;
    for (var y = 0; y + S <= h; y += 4) for (var x = 0; x + S <= w; x += 4) {
      var ma = 0, mb = 0, va = 0, vb = 0, cv = 0, i, j, p;
      for (j = 0; j < S; j++) for (i = 0; i < S; i++) { p = (y + j) * w + x + i; ma += a[p]; mb += b[p]; }
      ma /= 64; mb /= 64;
      for (j = 0; j < S; j++) for (i = 0; i < S; i++) { p = (y + j) * w + x + i; var da = a[p] - ma, db = b[p] - mb; va += da * da; vb += db * db; cv += da * db; }
      va /= 63; vb /= 63; cv /= 63;
      tot += ((2 * ma * mb + C1) * (2 * cv + C2)) / ((ma * ma + mb * mb + C1) * (va + vb + C2)); n++;
    }
    return n ? tot / n : 1;
  };
  function greyOf(src, sw, sh, w, h) {
    var c = drawScaled(src, sw, sh, w, h, "#fff"), d = c.getContext("2d").getImageData(0, 0, w, h).data, g = new Float32Array(w * h);
    for (var i = 0, j = 0; j < g.length; i += 4, j++) g[j] = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
    return g;
  }
  AIS.similarity = async function (srcA, wA, hA, blobB) {   // how alike the compressed picture looks (0..100)
    var bm = await createImageBitmap(blobB), k = Math.min(1, 384 / Math.max(wA, hA)), w = Math.max(16, Math.round(wA * k)), h = Math.max(16, Math.round(hA * k));
    var s = AIS.ssimGrey(greyOf(srcA, wA, hA, w, h), greyOf(bm, bm.width, bm.height, w, h), w, h); try { bm.close(); } catch (e) { }
    return Math.max(0, Math.min(100, Math.round(s * 1000) / 10));
  };

  // ---------- images ----------
  AIS.image = {};
  // load any picture file (EXIF rotation applied) → { src (ImageBitmap), w, h, alpha }
  AIS.image.load = async function (file) {
    var bm;
    try { bm = await createImageBitmap(file, { imageOrientation: "from-image" }); } catch (e) {
      bm = await new Promise(function (ok, no) { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = function () { no(new Error("This picture type can't be opened here. Save it as JPG or PNG first.")); }; im.src = URL.createObjectURL(file); });
    }
    var w = bm.width || bm.naturalWidth, h = bm.height || bm.naturalHeight;
    return { src: bm, w: w, h: h, alpha: /png|webp|gif/i.test(file.type || file.name) ? hasAlpha(bm, w, h) : false };
  };
  // compress to a target size: highest quality that fits, then smaller pixels if even low quality is too big
  // o: { target (bytes, 0 = just re-save), mime, maxSide, minQ, q }
  AIS.image.fit = async function (hd, o, onStep) {
    var mime = o.mime || "image/jpeg", side = Math.min(o.maxSide || 1e9, Math.max(hd.w, hd.h)), best = null, tries = 0;
    var enc = async function (q, s) { var k = s / Math.max(hd.w, hd.h), w = Math.max(1, Math.round(hd.w * k)), h = Math.max(1, Math.round(hd.h * k)); var c = drawScaled(hd.src, hd.w, hd.h, w, h, mime === "image/jpeg" ? (o.bg || "#fff") : null); var b = await toBlob(c, mime, q); tries++; if (onStep) onStep(tries); return { blob: b, size: b.size, q: q, w: w, h: h }; };
    if (mime === "image/png") {   // lossless: only the pixel size can change
      for (var r = 0; r < 8; r++) { var p = await enc(undefined, side); best = p; if (!o.target || p.size <= o.target) break; side = Math.max(64, Math.floor(side * Math.min(0.92, Math.sqrt(o.target / p.size) * 0.97))); }
      return Object.assign(best, { fits: !o.target || best.size <= o.target });
    }
    if (!o.target) return Object.assign(await enc(o.q || 0.86, side), { fits: true });
    var minQ = o.minQ || 0.62;   // below this JPEG gets blotchy — fewer pixels at a good quality look better on a phone
    for (var round = 0; round < 7; round++) {
      var top = await enc(0.92, side);
      if (top.size <= o.target) return Object.assign(top, { fits: true });
      var low = await enc(minQ, side);
      if (low.size <= o.target) {
        var lo = minQ, hi = 0.92, ok = low;
        for (var i = 0; i < 6; i++) { var m = (lo + hi) / 2, x = await enc(m, side); if (x.size <= o.target) { ok = x; lo = m; } else hi = m; }
        return Object.assign(ok, { fits: true });
      }
      best = low;
      side = Math.max(64, Math.floor(side * Math.min(0.9, Math.sqrt(o.target / low.size) * 1.02)));
      if (side <= 64) break;
    }
    return Object.assign(best, { fits: best.size <= o.target });
  };

  // photo fixes on a canvas: o = { auto, bright, contrast, sat, warm, sharp, denoise, preset }
  AIS.image.enhance = function (src, w, h, o) {
    var c = canvas(w, h), g = c.getContext("2d"); g.drawImage(src, 0, 0, w, h);
    var id = g.getImageData(0, 0, w, h), d = id.data, n = w * h, i;
    if (o.preset === "scan") {   // clean document scan: even out the paper, crisp black text
      var grey = new Float32Array(n); for (i = 0; i < n; i++) grey[i] = d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114;
      var bg = boxBlur(grey, w, h, Math.max(8, Math.round(Math.max(w, h) / 40)));
      for (i = 0; i < n; i++) { var v = Math.min(255, grey[i] / Math.max(40, bg[i]) * 245); v = v > 200 ? 255 : v < 90 ? v * 0.6 : (v - 90) / 110 * 255; if (o.color) { var f = v / Math.max(1, grey[i]); d[i * 4] = clamp(d[i * 4] * f); d[i * 4 + 1] = clamp(d[i * 4 + 1] * f); d[i * 4 + 2] = clamp(d[i * 4 + 2] * f); } else d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = clamp(v); }
      g.putImageData(id, 0, 0); return c;
    }
    if (o.auto) {   // stretch each channel between its 0.5% and 99.5% points (fixes dull / dark photos)
      var lo = [0, 0, 0], hi = [255, 255, 255];
      for (var ch = 0; ch < 3; ch++) { var hist = new Uint32Array(256); for (i = 0; i < n; i++) hist[d[i * 4 + ch]]++; var cut = n * 0.005, s = 0, a = 0; while (a < 255 && (s += hist[a]) < cut) a++; s = 0; var b = 255; while (b > 0 && (s += hist[b]) < cut) b--; lo[ch] = a; hi[ch] = Math.max(a + 30, b); }
      var lo3 = Math.min(lo[0], lo[1], lo[2]), hi3 = Math.max(hi[0], hi[1], hi[2]);   // same stretch for all channels keeps colours natural
      for (i = 0; i < n * 4; i += 4) for (var k = 0; k < 3; k++) d[i + k] = clamp((d[i + k] - lo3) * 255 / (hi3 - lo3));
    }
    var br = (o.bright || 0) * 2.55, ct = 1 + (o.contrast || 0) / 100, sat = 1 + (o.sat || 0) / 100, wm = (o.warm || 0) * 0.6;
    if (br || ct !== 1 || sat !== 1 || wm) for (i = 0; i < n * 4; i += 4) {
      var r = d[i], gg = d[i + 1], bb = d[i + 2], L = 0.299 * r + 0.587 * gg + 0.114 * bb;
      r = L + (r - L) * sat; gg = L + (gg - L) * sat; bb = L + (bb - L) * sat;
      d[i] = clamp((r - 128) * ct + 128 + br + wm); d[i + 1] = clamp((gg - 128) * ct + 128 + br); d[i + 2] = clamp((bb - 128) * ct + 128 + br - wm);
    }
    if (o.denoise) { var amt = Math.min(1, o.denoise / 100); for (var cc = 0; cc < 3; cc++) { var ch2 = new Float32Array(n); for (i = 0; i < n; i++) ch2[i] = d[i * 4 + cc]; var bl = boxBlur(ch2, w, h, 1); for (i = 0; i < n; i++) { var df = Math.abs(ch2[i] - bl[i]); var wgt = amt * Math.max(0, 1 - df / 28); d[i * 4 + cc] = clamp(ch2[i] * (1 - wgt) + bl[i] * wgt); } } }
    if (o.sharp) {   // unsharp mask on brightness
      var amt2 = o.sharp / 60, Y = new Float32Array(n); for (i = 0; i < n; i++) Y[i] = d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114;
      var Bl = boxBlur(Y, w, h, Math.max(1, Math.round(Math.max(w, h) / 1500)));
      for (i = 0; i < n; i++) { var dd = (Y[i] - Bl[i]) * amt2; if (Math.abs(dd) < 2) continue; d[i * 4] = clamp(d[i * 4] + dd); d[i * 4 + 1] = clamp(d[i * 4 + 1] + dd); d[i * 4 + 2] = clamp(d[i * 4 + 2] + dd); }
    }
    g.putImageData(id, 0, 0); return c;
  };
  function clamp(v) { return v < 0 ? 0 : v > 255 ? 255 : v; }
  function boxBlur(a, w, h, r) {   // two passes of a box blur ≈ gaussian
    var t = new Float32Array(a.length), o = new Float32Array(a.length), x, y, s, k = 2 * r + 1;
    for (var pass = 0; pass < 2; pass++) {
      var src = pass ? o : a;
      for (y = 0; y < h; y++) { s = 0; var row = y * w; for (x = -r; x <= r; x++) s += src[row + Math.min(w - 1, Math.max(0, x))]; for (x = 0; x < w; x++) { t[row + x] = s / k; s += src[row + Math.min(w - 1, x + r + 1)] - src[row + Math.max(0, x - r)]; } }
      for (x = 0; x < w; x++) { s = 0; for (y = -r; y <= r; y++) s += t[Math.min(h - 1, Math.max(0, y)) * w + x]; for (y = 0; y < h; y++) { o[y * w + x] = s / k; s += t[Math.min(h - 1, y + r + 1) * w + x] - t[Math.max(0, y - r) * w + x]; } }
    }
    return o;
  }

  // ---------- zlib + PNG predictors ----------
  async function inflate(bytes) {
    var ds = new DecompressionStream("deflate"), out = new Blob([bytes]).stream().pipeThrough(ds);
    return new Uint8Array(await new Response(out).arrayBuffer());
  }
  async function deflate(bytes) {
    var cs = new CompressionStream("deflate"), out = new Blob([bytes]).stream().pipeThrough(cs);
    return new Uint8Array(await new Response(out).arrayBuffer());
  }
  AIS.inflate = inflate; AIS.deflate = deflate;
  function unPredict(data, colors, bpc, cols) {   // PNG predictors (Predictor ≥ 10)
    var bpp = Math.max(1, Math.ceil(colors * bpc / 8)), rowLen = Math.ceil(cols * colors * bpc / 8), rows = Math.floor(data.length / (rowLen + 1));
    var out = new Uint8Array(rows * rowLen), prev = new Uint8Array(rowLen);
    for (var r = 0; r < rows; r++) {
      var ft = data[r * (rowLen + 1)], src = r * (rowLen + 1) + 1, dst = r * rowLen;
      for (var i = 0; i < rowLen; i++) {
        var x = data[src + i], a = i >= bpp ? out[dst + i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0, v;
        if (ft === 0) v = x; else if (ft === 1) v = x + a; else if (ft === 2) v = x + b; else if (ft === 3) v = x + ((a + b) >> 1);
        else if (ft === 4) { var p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v = x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c); } else throw new Error("bad predictor");
        out[dst + i] = v & 255;
      }
      prev = out.subarray(dst, dst + rowLen);
    }
    return out;
  }
  AIS.unPredict = unPredict;

  // ---------- PDF ----------
  AIS.pdf = {};
  var PRE_OK = ["/ASCII85Decode", "/ASCIIHexDecode", "/FlateDecode"];
  function a85(u) {   // ASCII85 → bytes
    var s = ""; for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); s = s.replace(/^\s*<~/, "").replace(/~>[\s\S]*$/, "").replace(/\s+/g, "");
    var out = [], g = []; for (var j = 0; j < s.length; j++) { var c = s[j]; if (c === "z" && !g.length) { out.push(0, 0, 0, 0); continue; } g.push(c.charCodeAt(0) - 33); if (g.length === 5) { var v = (((g[0] * 85 + g[1]) * 85 + g[2]) * 85 + g[3]) * 85 + g[4]; out.push(v >>> 24 & 255, v >>> 16 & 255, v >>> 8 & 255, v & 255); g = []; } }
    if (g.length) { var n = g.length; while (g.length < 5) g.push(84); var w = (((g[0] * 85 + g[1]) * 85 + g[2]) * 85 + g[3]) * 85 + g[4], b = [w >>> 24 & 255, w >>> 16 & 255, w >>> 8 & 255, w & 255]; for (var k = 0; k < n - 1; k++) out.push(b[k]); }
    return new Uint8Array(out);
  }
  function ahx(u) { var s = ""; for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); s = s.replace(/>[\s\S]*$/, "").replace(/[^0-9a-f]/gi, ""); if (s.length % 2) s += "0"; var o = new Uint8Array(s.length / 2); for (var j = 0; j < o.length; j++) o[j] = parseInt(s.substr(j * 2, 2), 16); return o; }
  async function preDecode(bytes, pre) { for (var i = 0; i < pre.length; i++) bytes = pre[i] === "/ASCII85Decode" ? a85(bytes) : pre[i] === "/ASCIIHexDecode" ? ahx(bytes) : await inflate(bytes); return bytes; }
  AIS.a85 = a85;
  function pdfLib() { var L = root.PDFLib; if (!L) throw new Error("PDF engine not loaded"); return L; }
  // every picture in the PDF that we can safely recompress (keeps text, vectors and links exactly as they are)
  AIS.pdf.scan = async function (bytes) {
    var L = pdfLib(), N = function (s) { return L.PDFName.of(s); };
    var doc = await L.PDFDocument.load(U8(bytes), { ignoreEncryption: true, updateMetadata: false, throwOnInvalidObject: false });
    var ctx = doc.context, imgs = [], plain = [], skipped = 0, imgBytes = 0;
    var look = function (o) { return o ? ctx.lookup(o) : o; };
    var num = function (o) { o = look(o); return o && o.asNumber ? o.asNumber() : (o && o.numberValue) || 0; };
    ctx.enumerateIndirectObjects().forEach(function (pair) {
      var ref = pair[0], obj = pair[1];
      if (!(obj instanceof L.PDFRawStream)) return;
      var d = obj.dict, st = String(look(d.get(N("Subtype"))) || ""), ty = String(look(d.get(N("Type"))) || "");
      var filt = look(d.get(N("Filter"))), fl = filt ? (filt.asArray ? filt.asArray().map(function (x) { return String(look(x)); }) : [String(filt)]) : [];
      if (st !== "/Image") {   // other streams: compress those that were saved without compression
        if (!fl.length && obj.contents.length > 512 && ty !== "/XRef" && ty !== "/ObjStm") plain.push({ ref: ref, obj: obj });
        return;
      }
      imgBytes += obj.contents.length;
      var w = num(d.get(N("Width"))), h = num(d.get(N("Height"))), bpc = num(d.get(N("BitsPerComponent"))) || 8;
      var im = look(d.get(N("ImageMask"))), cs = look(d.get(N("ColorSpace"))), comps = 0, keepCS = null;
      var csName = cs ? (cs.asArray ? String(look(cs.asArray()[0])) : String(cs)) : "";
      if (csName === "/DeviceRGB" || csName === "/CalRGB") comps = 3; else if (csName === "/DeviceGray" || csName === "/CalGray") comps = 1;
      else if (csName === "/ICCBased") { var icc = look(cs.asArray()[1]); comps = icc && icc.dict ? num(icc.dict.get(N("N"))) : 0; }
      if (comps === 3) keepCS = d.get(N("ColorSpace"));
      var why = "";
      if (im && String(im) === "true") why = "mask"; else if (d.get(N("Decode"))) why = "decode"; else if (!w || !h || w * h > 40e6) why = "size";
      var term = fl[fl.length - 1], pre = fl.slice(0, -1);
      if (!why && bpc !== 8) why = "bpc"; else if (!why && comps !== 1 && comps !== 3) why = "colours";
      else if (!why && (!fl.length || (term !== "/DCTDecode" && term !== "/FlateDecode") || pre.some(function (f) { return PRE_OK.indexOf(f) < 0; }))) why = "filter";
      else if (!why && obj.contents.length < 12000) why = "small";
      if (why) { skipped++; return; }
      var dps = look(d.get(N("DecodeParms"))), dp = dps && dps.asArray ? look(dps.asArray()[fl.length - 1]) : dps;
      imgs.push({ ref: ref, obj: obj, w: w, h: h, comps: comps, filter: term, pre: pre, keepCS: keepCS, pred: dp && dp.get ? { p: num(dp.get(N("Predictor"))), colors: num(dp.get(N("Colors"))) || comps, bpc: num(dp.get(N("BitsPerComponent"))) || 8, cols: num(dp.get(N("Columns"))) || w } : null, size: obj.contents.length });
    });
    return { doc: doc, L: L, imgs: imgs, plain: plain, skipped: skipped, imgBytes: imgBytes, pages: doc.getPageCount() };
  };
  // shrink: o = { target, codec, onProgress(p, msg), levels } → { bytes, size, level, fits, note }
  AIS.pdf.shrink = async function (bytes, o) {
    var codec = o.codec || AIS.browserCodec, S = await AIS.pdf.scan(bytes), L = S.L, ctx = S.doc.context, N = function (s) { return L.PDFName.of(s); };
    var prog = o.onProgress || function () { };
    // 1) lossless: compress plain streams + object streams
    for (var i = 0; i < S.plain.length; i++) {
      var p = S.plain[i], z = await deflate(p.obj.contents);
      if (z.length < p.obj.contents.length * 0.95) {
        var ns = ctx.stream(z, {}); p.obj.dict.entries().forEach(function (kv) { if (String(kv[0]) !== "/Length") ns.dict.set(kv[0], kv[1]); }); ns.dict.set(N("Filter"), N("FlateDecode")); ctx.assign(p.ref, ns);
      }
    }
    var save = async function () { var b = await S.doc.save({ useObjectStreams: true, addDefaultPage: false, updateFieldAppearances: false }); return { bytes: b, size: b.length }; };
    var orig = U8(bytes).length;
    prog(0.08, "Tidying the file…");
    var base = await save();
    if (o.lossless) return Object.assign(base, { level: -1, fits: !o.target || base.size <= o.target, note: "", imgs: 0, skipped: S.skipped, orig: orig });
    if (!S.imgs.length) return Object.assign(base, { level: -1, fits: !o.target || base.size <= o.target, note: "This PDF has no photos that can be made smaller, so only lossless tidying was done.", imgs: 0, skipped: S.skipped });
    // 2) decode each picture once
    var H = [];
    for (var k = 0; k < S.imgs.length; k++) {
      var im = S.imgs[k]; prog(0.1 + 0.3 * k / S.imgs.length, "Reading picture " + (k + 1) + " of " + S.imgs.length + "…");
      try {
        var hd;
        var src0 = await preDecode(im.obj.contents, im.pre);
        if (im.filter === "/DCTDecode") hd = await codec.decode({ kind: "jpeg", bytes: src0, w: im.w, h: im.h, comps: im.comps });
        else { var raw = await inflate(src0); if (im.pred && im.pred.p >= 10) raw = unPredict(raw, im.pred.colors, im.pred.bpc, im.pred.cols); else if (im.pred && im.pred.p === 2) throw new Error("tiff predictor"); if (raw.length < im.w * im.h * im.comps) throw new Error("short"); hd = await codec.decode({ kind: "raw", bytes: raw, w: im.w, h: im.h, comps: im.comps }); }
        H.push({ im: im, hd: hd, enc: {} });
      } catch (e) { S.skipped++; }
    }
    var levels = o.levels || LEVELS, applied = -2;
    var apply = async function (li) {
      var lv = levels[li];
      for (var j = 0; j < H.length; j++) {
        var x = H[j];
        if (!x.enc[li]) {
          if (Math.max(x.hd.w, x.hd.h) <= lv[0] && x.im.filter === "/DCTDecode" && !x.im.pre.length && lv[1] >= 0.8) x.enc[li] = { keep: true };
          else { var r = await codec.encode(x.hd, { mime: "image/jpeg", q: lv[1], maxSide: lv[0] }); x.enc[li] = r.bytes.length < x.im.size * 0.92 ? r : { keep: true }; }
        }
        var e = x.enc[li];
        if (e.keep) ctx.assign(x.im.ref, x.im.obj);
        else {
          var s = ctx.stream(e.bytes, { Type: "XObject", Subtype: "Image", Width: e.w, Height: e.h, BitsPerComponent: 8, Filter: "DCTDecode" });
          s.dict.set(N("ColorSpace"), x.im.keepCS || N("DeviceRGB"));
          ["SMask", "Intent", "Interpolate", "OC", "Metadata", "Name"].forEach(function (key) { var v = x.im.obj.dict.get(N(key)); if (v) s.dict.set(N(key), v); });
          ctx.assign(x.im.ref, s);
        }
      }
      applied = li;
      return save();
    };
    var n = levels.length, tried = 0;
    var best = await AIS.searchLevels(n, function (li) { tried++; prog(0.4 + 0.55 * Math.min(1, tried / 5), "Trying " + AIS.levelName(li) + "…"); return apply(li); }, o.target || 0);
    if (!o.target) best = Object.assign(await apply(o.level == null ? 6 : o.level), { level: o.level == null ? 6 : o.level, fits: true });
    else if (applied !== best.level) best = Object.assign(await apply(best.level), { level: best.level, fits: best.fits });
    if (base.size < best.size && (!o.target || base.size <= o.target)) best = Object.assign(base, { level: -1, fits: true });
    H.forEach(function (x) { codec.release(x.hd); });
    best.imgs = H.length; best.skipped = S.skipped; best.orig = orig;
    best.note = best.fits ? "" : "Even at the lowest photo quality the PDF is " + AIS.fmtSize(best.size) + ". Most of it is text, drawings or fonts. Try “Flatten pages to pictures”, or split the PDF.";
    prog(1, "Done");
    return best;
  };
  // page tools with pdf-lib: list of { file bytes, pages: [indexes] | null } → new PDF
  AIS.pdf.build = async function (parts, o) {
    var L = pdfLib(), out = await L.PDFDocument.create(); o = o || {};
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (p.image) {   // picture → A4 page (or the picture's own size)
        var img = p.image.mime === "image/png" ? await out.embedPng(p.image.bytes) : await out.embedJpg(p.image.bytes), pw = 595.28, ph = 841.89;
        if (o.fit === "image") { pw = img.width * 0.75; ph = img.height * 0.75; } else if (img.width > img.height) { pw = 841.89; ph = 595.28; }
        var m = o.fit === "image" ? 0 : 24, k = Math.min((pw - 2 * m) / img.width, (ph - 2 * m) / img.height), pg = out.addPage([pw, ph]);
        pg.drawImage(img, { x: (pw - img.width * k) / 2, y: (ph - img.height * k) / 2, width: img.width * k, height: img.height * k });
        continue;
      }
      var src = await L.PDFDocument.load(U8(p.bytes), { ignoreEncryption: true, updateMetadata: false });
      var idx = p.pages || src.getPageIndices(), copied = await out.copyPages(src, idx);
      copied.forEach(function (pg2, j) { var r = p.rotate && p.rotate[j]; if (r) pg2.setRotation(L.degrees(((pg2.getRotation().angle + r) % 360 + 360) % 360)); out.addPage(pg2); });
    }
    if (o.numbers || o.watermark) {
      var font = await out.embedFont(L.StandardFonts.Helvetica), bold = await out.embedFont(L.StandardFonts.HelveticaBold), pages = out.getPages();
      pages.forEach(function (pg3, j) {
        var sz = pg3.getSize();
        if (o.numbers) { var t = o.numbers === "of" ? (j + 1) + " / " + pages.length : String(j + 1), tw = font.widthOfTextAtSize(t, 9); pg3.drawText(t, { x: o.numPos === "right" ? sz.width - 36 - tw : (sz.width - tw) / 2, y: 20, size: 9, font: font, color: L.rgb(0.35, 0.37, 0.45) }); }
        if (o.watermark) { var ws = Math.min(sz.width, sz.height) / Math.max(6, o.watermark.length) * 1.3, ww = bold.widthOfTextAtSize(o.watermark, ws); pg3.drawText(o.watermark, { x: sz.width / 2 - ww / 2 * 0.707, y: sz.height / 2 - ww / 2 * 0.707, size: ws, font: bold, color: L.rgb(0.75, 0.2, 0.2), opacity: 0.14, rotate: L.degrees(45) }); }
      });
    }
    return out.save({ useObjectStreams: true });
  };
  AIS.pdf.pageCount = async function (bytes) { var L = pdfLib(); var d = await L.PDFDocument.load(U8(bytes), { ignoreEncryption: true, updateMetadata: false }); return d.getPageCount(); };
  // "1-3, 5, 8-" → [0,1,2,4,7,...] for a document of n pages
  AIS.pdf.ranges = function (s, n) {
    var out = []; String(s || "").split(/[,;\s]+/).forEach(function (part) {
      if (!part) return; var m = /^(\d*)\s*-\s*(\d*)$/.exec(part), a, b;
      if (m) { a = m[1] ? +m[1] : 1; b = m[2] ? +m[2] : n; } else if (/^\d+$/.test(part)) a = b = +part; else return;
      if (a > b) { var t = a; a = b; b = t; }
      for (var i = Math.max(1, a); i <= Math.min(n, b); i++) out.push(i - 1);
    });
    return out;
  };

  // ---------- Office files (Word / Excel / PowerPoint are zip files) ----------
  AIS.office = {};
  var MEDIA = /^(word|xl|ppt)\/media\/[^/]+\.(png|jpe?g|bmp|tiff?)$/i;
  AIS.office.shrink = async function (bytes, o) {
    var Z = root.JSZip; if (!Z) throw new Error("Zip engine not loaded");
    var codec = o.codec || AIS.browserCodec, prog = o.onProgress || function () { }, orig = U8(bytes).length;
    var zip = await Z.loadAsync(U8(bytes)), names = Object.keys(zip.files).filter(function (n) { return !zip.files[n].dir; });
    var media = names.filter(function (n) { return MEDIA.test(n); }), rels = names.filter(function (n) { return /\.rels$/i.test(n); }), H = [], skipped = 0, videos = 0;
    names.forEach(function (n) { if (/media\/[^/]+\.(mp4|m4v|mov|wmv|avi|mpe?g)$/i.test(n)) videos++; });
    var relText = {};
    for (var r = 0; r < rels.length; r++) relText[rels[r]] = await zip.file(rels[r]).async("string");
    var ct = await zip.file("[Content_Types].xml").async("string");
    for (var i = 0; i < media.length; i++) {
      var nm = media[i], data = await zip.file(nm).async("uint8array");
      prog(0.05 + 0.3 * i / Math.max(1, media.length), "Reading picture " + (i + 1) + " of " + media.length + "…");
      if (data.length < 20000) continue;
      try { var ext = nm.split(".").pop().toLowerCase(), hd = await codec.decode({ kind: ext === "png" ? "png" : /jpe?g/.test(ext) ? "jpeg" : "blob", bytes: data, mime: ext === "png" ? "image/png" : /jpe?g/.test(ext) ? "image/jpeg" : ext === "bmp" ? "image/bmp" : "image/tiff" }); H.push({ name: nm, ext: ext, data: data, hd: hd, enc: {} }); } catch (e) { skipped++; }
    }
    var levels = o.levels || LEVELS;
    var mime = /^word\//.test(media[0] || "") || /word\/document\.xml/.test(names.join(" ")) ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : names.indexOf("ppt/presentation.xml") >= 0 ? "application/vnd.openxmlformats-officedocument.presentationml.presentation" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    var build = async function (li) {
      var z2 = await Z.loadAsync(U8(bytes)), R = Object.assign({}, relText), C = ct, lv = levels[li];
      for (var j = 0; j < H.length; j++) {
        var x = H[j];
        if (li >= 0 && !x.enc[li]) {
          var asPng = x.hd.alpha, r2 = await codec.encode(x.hd, { mime: asPng ? "image/png" : "image/jpeg", q: lv[1], maxSide: lv[0] });
          x.enc[li] = r2.bytes.length < x.data.length * 0.92 ? r2 : { keep: true };
        }
        var e = li >= 0 ? x.enc[li] : { keep: true };
        if (e.keep) continue;
        var newExt = e.mime === "image/png" ? "png" : "jpeg", newName = x.name.replace(/\.[^.]+$/, "." + newExt);
        if (newName !== x.name) {
          z2.remove(x.name);
          var base = x.name.split("/").pop(), nb = newName.split("/").pop(), rx = new RegExp('(Target="[^"]*/)' + base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + '"', "g");
          Object.keys(R).forEach(function (k) { R[k] = R[k].replace(rx, "$1" + nb + '"'); });
          C = C.replace(new RegExp('PartName="/' + x.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + '"', "g"), 'PartName="/' + newName + '"');
        }
        z2.file(newName, e.bytes);
      }
      if (!/Extension="jpeg"/i.test(C)) C = C.replace(/<Types([^>]*)>/, '<Types$1><Default Extension="jpeg" ContentType="image/jpeg"/>');
      if (!/Extension="png"/i.test(C)) C = C.replace(/<Types([^>]*)>/, '<Types$1><Default Extension="png" ContentType="image/png"/>');
      z2.file("[Content_Types].xml", C);
      Object.keys(R).forEach(function (k) { z2.file(k, R[k]); });
      var out = await z2.generateAsync({ type: "uint8array", compression: "DEFLATE", compressionOptions: { level: 9 }, mimeType: mime });
      return { bytes: out, size: out.length };
    };
    prog(0.4, "Repacking…");
    var tried = 0, best;
    if (o.lossless) { var ll = await build(-1); H.forEach(function (x) { codec.release(x.hd); }); return Object.assign(ll, { level: -1, fits: !o.target || ll.size <= o.target, imgs: 0, skipped: skipped, videos: videos, orig: orig, note: "" }); }
    if (!H.length) best = Object.assign(await build(-1), { level: -1 });
    else best = await AIS.searchLevels(levels.length, function (li) { tried++; prog(0.4 + 0.55 * Math.min(1, tried / 5), "Trying " + AIS.levelName(li) + "…"); return build(li); }, o.target || 0);
    if (H.length && !o.target) best = Object.assign(await build(o.level == null ? 6 : o.level), { level: o.level == null ? 6 : o.level });
    if (H.length && best.level >= 0) { var lossless = await build(-1); if (lossless.size <= (o.target || 0) && lossless.size <= best.size * 1.02) best = Object.assign(lossless, { level: -1 }); }
    best.fits = !o.target || best.size <= o.target;
    H.forEach(function (x) { codec.release(x.hd); });
    best.imgs = H.length; best.skipped = skipped; best.videos = videos; best.orig = orig;
    best.note = best.fits ? "" : "Even at the lowest photo quality it is " + AIS.fmtSize(best.size) + "." + (videos ? " It has " + videos + " video" + (videos > 1 ? "s" : "") + " inside — compress " + (videos > 1 ? "them" : "it") + " in the Video tab and add again." : " Most of the size is not photos (text, charts, fonts or embedded files).");
    prog(1, "Done");
    return best;
  };

  // ---------- Word (.docx) ----------
  AIS.docx = {};
  var xe = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, ""); };
  var xu = function (s) { return String(s).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, function (_, n) { return String.fromCharCode(+n); }).replace(/&amp;/g, "&"); };
  AIS.xmlEsc = xe; AIS.xmlUnesc = xu;
  function pText(px) {   // text of one <w:p> (tabs and breaks kept as spaces / new lines)
    var t = ""; px.replace(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:tab\/>|<w:br\/>|<w:cr\/>/g, function (m, a) { t += a != null ? xu(a) : m === "<w:tab/>" ? "\t" : "\n"; return m; });
    return t;
  }
  // .docx → [{ t: "title"|"h1"|"h2"|"h3"|"p"|"bullet"|"num"|"table", text, rows }]
  AIS.docx.read = async function (bytes) {
    var Z = root.JSZip, zip = await Z.loadAsync(U8(bytes)), f = zip.file("word/document.xml"); if (!f) throw new Error("This is not a Word file");
    var x = await f.async("string"), body = (x.split(/<w:body>/)[1] || "").split("</w:body>")[0], blocks = [];
    var styles = ""; try { styles = await zip.file("word/styles.xml").async("string"); } catch (e) { }
    var styleName = {}; styles.replace(/<w:style\b[^>]*w:styleId="([^"]+)"[^>]*>[\s\S]*?<w:name w:val="([^"]+)"/g, function (m, id, nm) { styleName[id] = nm.toLowerCase(); return m; });
    var re = /<w:tbl>[\s\S]*?<\/w:tbl>|<w:p\b[\s\S]*?<\/w:p>|<w:p\b[^>]*\/>/g, m;
    while ((m = re.exec(body))) {
      var s = m[0];
      if (/^<w:tbl>/.test(s)) {
        var rows = []; s.replace(/<w:tr\b[\s\S]*?<\/w:tr>/g, function (tr) { var row = []; tr.replace(/<w:tc>[\s\S]*?<\/w:tc>/g, function (tc) { var ps = []; tc.replace(/<w:p\b[\s\S]*?<\/w:p>/g, function (p) { ps.push(pText(p)); return p; }); row.push(ps.join("\n").trim()); return tc; }); rows.push(row); return tr; });
        if (rows.length) blocks.push({ t: "table", rows: rows }); continue;
      }
      var txt = pText(s); if (!txt.trim()) continue;
      var sid = (/<w:pStyle w:val="([^"]+)"/.exec(s) || [])[1] || "", nm = (styleName[sid] || sid).toLowerCase(), t = "p";
      if (/^title$/.test(nm)) t = "title"; else if (/heading ?1$/.test(nm)) t = "h1"; else if (/heading ?2$/.test(nm)) t = "h2"; else if (/heading ?[3-9]$/.test(nm)) t = "h3";
      else if (/<w:numPr>/.test(s) || /list/.test(nm)) t = /number/.test(nm) ? "num" : "bullet";
      else if (/<w:b\/>|<w:b w:val="(1|true)"\/>/.test(s) && txt.length < 90 && /<w:sz w:val="(2[8-9]|[3-9]\d)"/.test(s)) t = "h2";
      blocks.push({ t: t, text: txt.trim() });
    }
    return blocks;
  };
  AIS.docx.text = function (blocks) { return blocks.map(function (b) { return b.t === "table" ? b.rows.map(function (r) { return r.join(" | "); }).join("\n") : (b.t === "bullet" ? "• " : "") + b.text; }).join("\n"); };
  // blocks → .docx (clean professional layout: A4, Calibri, brand-coloured headings, real Word lists and tables)
  AIS.docx.write = async function (doc, opt) {
    var Z = root.JSZip, zip = new Z(); opt = opt || {};
    var C = (opt.color || "2F3BD4").replace("#", ""), font = opt.font || "Calibri";
    var run = function (t, rp) { return String(t).split("\n").map(function (ln, i) { return (i ? "<w:r><w:br/></w:r>" : "") + "<w:r>" + (rp ? "<w:rPr>" + rp + "</w:rPr>" : "") + '<w:t xml:space="preserve">' + xe(ln) + "</w:t></w:r>"; }).join(""); };
    var rich = function (t) {   // **bold** inside a line
      return String(t).split(/(\*\*[^*]+\*\*)/).map(function (seg) { return /^\*\*[^*]+\*\*$/.test(seg) ? run(seg.slice(2, -2), "<w:b/>") : seg ? run(seg) : ""; }).join("");
    };
    var P = function (style, t, extra) { return "<w:p><w:pPr>" + (style ? '<w:pStyle w:val="' + style + '"/>' : "") + (extra || "") + "</w:pPr>" + rich(t) + "</w:p>"; };
    var bodyX = (doc.blocks || []).map(function (b) {
      if (b.t === "title") return P("Title", b.text);
      if (b.t === "h1") return P("Heading1", b.text);
      if (b.t === "h2") return P("Heading2", b.text);
      if (b.t === "h3") return P("Heading3", b.text);
      if (b.t === "bullet") return P("ListParagraph", b.text, '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>');
      if (b.t === "num") return P("ListParagraph", b.text, '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="' + (b.list || 2) + '"/></w:numPr>');
      if (b.t === "table" && b.rows && b.rows.length) {
        var nc = Math.max.apply(null, b.rows.map(function (r) { return r.length; })), cw = Math.floor(9360 / nc);
        return '<w:tbl><w:tblPr><w:tblStyle w:val="BITable"/><w:tblW w:w="5000" w:type="pct"/><w:tblLook w:val="04A0" w:firstRow="1"/></w:tblPr><w:tblGrid>' + new Array(nc + 1).join('<w:gridCol w:w="' + cw + '"/>') + "</w:tblGrid>" +
          b.rows.map(function (r, ri) { return "<w:tr>" + (ri === 0 ? "<w:trPr><w:tblHeader/></w:trPr>" : "") + r.concat(new Array(nc - r.length).fill("")).map(function (c) { return '<w:tc><w:tcPr><w:tcW w:w="' + cw + '" w:type="dxa"/>' + (ri === 0 ? '<w:shd w:val="clear" w:color="auto" w:fill="' + C + '"/>' : ri % 2 === 0 ? '<w:shd w:val="clear" w:color="auto" w:fill="F4F5FB"/>' : "") + "</w:tcPr><w:p><w:pPr><w:spacing w:after=\"0\"/></w:pPr>" + run(c, ri === 0 ? '<w:b/><w:color w:val="FFFFFF"/>' : "") + "</w:p></w:tc>"; }).join("") + "</w:tr>"; }).join("") + "</w:tbl>" + P("", "");
      }
      if (b.t === "quote") return P("Quote", b.text);
      return P("", b.text || "");
    }).join("");
    var NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
    zip.file("[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>');
    zip.file("_rels/.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>');
    zip.file("docProps/core.xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>' + xe(doc.title || "") + '</dc:title><dc:creator>vivo BI · AI Studio</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">' + new Date().toISOString().slice(0, 19) + "Z</dcterms:created></cp:coreProperties>");
    zip.file("word/_rels/document.xml.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/></Relationships>');
    var rf = '<w:rFonts w:ascii="' + font + '" w:hAnsi="' + font + '" w:cs="' + font + '" w:eastAsia="' + font + '"/>';
    var sty = function (id, name, ppr, rpr, extra) { return '<w:style w:type="paragraph" w:styleId="' + id + '"><w:name w:val="' + name + '"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/>' + (extra || "") + "<w:qFormat/><w:pPr>" + ppr + "</w:pPr><w:rPr>" + rpr + "</w:rPr></w:style>"; };
    zip.file("word/styles.xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ' + NS + '><w:docDefaults><w:rPrDefault><w:rPr>' + rf + '<w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="en-IN"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="140" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
      '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/><w:rPr><w:color w:val="1F2333"/></w:rPr></w:style>' +
      sty("Title", "Title", '<w:spacing w:after="240"/><w:pBdr><w:bottom w:val="single" w:sz="12" w:space="6" w:color="' + C + '"/></w:pBdr>', '<w:b/><w:color w:val="' + C + '"/><w:sz w:val="48"/><w:szCs w:val="48"/>') +
      sty("Heading1", "heading 1", '<w:keepNext/><w:spacing w:before="300" w:after="120"/><w:outlineLvl w:val="0"/>', '<w:b/><w:color w:val="' + C + '"/><w:sz w:val="32"/><w:szCs w:val="32"/>') +
      sty("Heading2", "heading 2", '<w:keepNext/><w:spacing w:before="220" w:after="80"/><w:outlineLvl w:val="1"/>', '<w:b/><w:color w:val="1B1F5E"/><w:sz w:val="26"/><w:szCs w:val="26"/>') +
      sty("Heading3", "heading 3", '<w:keepNext/><w:spacing w:before="160" w:after="60"/><w:outlineLvl w:val="2"/>', '<w:b/><w:color w:val="4A4F6A"/><w:sz w:val="23"/>') +
      sty("ListParagraph", "List Paragraph", '<w:spacing w:after="60"/><w:ind w:left="720"/><w:contextualSpacing/>', "") +
      sty("Quote", "Quote", '<w:ind w:left="567" w:right="567"/><w:pBdr><w:left w:val="single" w:sz="18" w:space="8" w:color="' + C + '"/></w:pBdr>', '<w:i/><w:color w:val="4A4F6A"/>') +
      '<w:style w:type="table" w:styleId="BITable"><w:name w:val="BI Table"/><w:tblPr><w:tblBorders><w:top w:val="single" w:sz="4" w:color="D9DCEB"/><w:left w:val="single" w:sz="4" w:color="D9DCEB"/><w:bottom w:val="single" w:sz="4" w:color="D9DCEB"/><w:right w:val="single" w:sz="4" w:color="D9DCEB"/><w:insideH w:val="single" w:sz="4" w:color="D9DCEB"/><w:insideV w:val="single" w:sz="4" w:color="D9DCEB"/></w:tblBorders><w:tblCellMar><w:top w:w="60" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style></w:styles>');
    zip.file("word/numbering.xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering ' + NS + '><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr><w:rPr><w:color w:val="' + C + '"/></w:rPr></w:lvl></w:abstractNum><w:abstractNum w:abstractNumId="1"><w:multiLevelType w:val="hybridMultilevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:lvlText w:val="%1."/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num></w:numbering>');
    zip.file("word/document.xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ' + NS + "><w:body>" + bodyX + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1300" w:right="1250" w:bottom="1300" w:left="1250" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>');
    return zip.generateAsync({ type: "uint8array", compression: "DEFLATE", compressionOptions: { level: 9 }, mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
  };

  // ---------- PowerPoint (.pptx) text ----------
  AIS.pptxText = async function (bytes) {
    var Z = root.JSZip, zip = await Z.loadAsync(U8(bytes)), pres = zip.file("ppt/presentation.xml"); if (!pres) throw new Error("This is not a PowerPoint file");
    var px = await pres.async("string"), rx = await zip.file("ppt/_rels/presentation.xml.rels").async("string"), map = {};
    rx.replace(/<Relationship\b[^>]*>/g, function (r) { var id = (/Id="([^"]+)"/.exec(r) || [])[1], tg = (/Target="([^"]+)"/.exec(r) || [])[1]; if (id && tg) map[id] = tg.replace(/^\/?(ppt\/)?/, ""); return r; });
    var ids = []; px.replace(/<p:sldId\b[^>]*r:id="([^"]+)"/g, function (m, id) { ids.push(id); return m; });
    var out = [];
    for (var i = 0; i < ids.length; i++) {
      var f = zip.file("ppt/" + map[ids[i]]); if (!f) continue;
      var s = await f.async("string"), title = "", lines = [];
      s.replace(/<p:sp>[\s\S]*?<\/p:sp>/g, function (sp) {
        var isT = /<p:ph[^>]*type="(title|ctrTitle)"/.test(sp), paras = [];
        sp.replace(/<a:p>[\s\S]*?<\/a:p>/g, function (p) { var t = ""; p.replace(/<a:t>([^<]*)<\/a:t>/g, function (m, a) { t += xu(a); return m; }); if (t.trim()) paras.push(t.trim()); return p; });
        if (isT && !title) title = paras.join(" "); else lines = lines.concat(paras);
        return sp;
      });
      var notes = "";
      out.push({ n: i + 1, title: title, lines: lines, notes: notes });
    }
    return out;
  };

  // ---------- styled Excel (.xlsx) writer ----------
  // book: { sheets: [{ name, title, cols: [{ name, type: text|int|num|pct|date|inr, w }], rows: [[...]], totals }] }
  AIS.xlsx = {};
  AIS.xlsx.dateSerial = function (v) {
    if (v == null || v === "") return null; if (typeof v === "number") return v > 20000 && v < 80000 ? v : null;
    var s = String(v).trim(), m, d = null;
    if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s))) d = Date.UTC(+m[1], m[2] - 1, +m[3]);
    else if ((m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/.exec(s))) d = Date.UTC(m[3].length === 2 ? 2000 + +m[3] : +m[3], m[2] - 1, +m[1]);
    else { var MO = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 }; if ((m = /^(\d{1,2})[-\s]([a-z]{3})[a-z]*[-\s,]+(\d{2,4})$/i.exec(s)) && MO[m[2].toLowerCase()] != null) d = Date.UTC(m[3].length === 2 ? 2000 + +m[3] : +m[3], MO[m[2].toLowerCase()], +m[1]); }
    return d == null || isNaN(d) ? null : d / 864e5 + 25569;
  };
  AIS.xlsx.num = function (v) { if (typeof v === "number") return isFinite(v) ? v : null; var s = String(v == null ? "" : v).replace(/[₹,\s]|rs\.?|inr/gi, ""), p = /%$/.test(s); s = s.replace(/%$/, ""); if (!/^-?\d*\.?\d+(e[-+]?\d+)?$/i.test(s)) return null; var n = parseFloat(s); return p ? n / 100 : n; };
  AIS.xlsx.guessType = function (vals, name) {
    var nn = 0, ints = 0, dates = 0, pcts = 0, filled = 0;
    vals.slice(0, 400).forEach(function (v) { if (v == null || v === "") return; filled++; var s = String(v); if (/%\s*$/.test(s)) pcts++; var n = AIS.xlsx.num(v); if (n != null && !/^0\d+/.test(s.trim()) && s.replace(/\D/g, "").length < 15) { nn++; if (Math.abs(n - Math.round(n)) < 1e-9) ints++; } else if (AIS.xlsx.dateSerial(v) != null && /[-/]/.test(s)) dates++; });
    if (!filled) return "text"; if (dates / filled > 0.8 || /date/i.test(name) && dates / filled > 0.5) return "date";
    if (nn / filled > 0.85) { if (pcts / filled > 0.5) return "pct"; if (/amount|amt|value|payout|price|mrp|₹|rs\b|inr|revenue|sales val|cost|incentive|margin/i.test(name)) return "inr"; return ints === nn ? "int" : "num"; }
    return "text";
  };
  AIS.xlsx.write = async function (book) {
    var Z = root.JSZip, zip = new Z(), C = "FF" + String(book.color || "2F3BD4").replace("#", "").toUpperCase();
    var FMT = { int: 3, num: 4, pct: 5, date: 6, inr: 7, text: 2 }, TOT = { int: 9, num: 10, inr: 11, pct: 13 };
    var colL = function (i) { var s = ""; i++; while (i) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
    var sheets = (book.sheets || []).filter(function (s) { return s && s.cols && s.cols.length; });
    if (!sheets.length) throw new Error("No table to save");
    sheets.forEach(function (sh, si) {
      var cols = sh.cols, rows = sh.rows || [], top = sh.title ? 2 : 0, hr = top + 1, r0 = hr + 1, x = "", widths = cols.map(function (c) { return Math.max(8, Math.min(48, String(c.name).length + 3)); });
      var cell = function (ref, v, s, type) {
        if (v == null || v === "") return '<c r="' + ref + '" s="' + s + '"/>';
        if (type === "f") return '<c r="' + ref + '" s="' + s + '"><f>' + xe(v) + "</f></c>";
        if (typeof v === "number" && isFinite(v)) return '<c r="' + ref + '" s="' + s + '"><v>' + v + "</v></c>";
        return '<c r="' + ref + '" s="' + s + '" t="inlineStr"><is><t xml:space="preserve">' + xe(v) + "</t></is></c>";
      };
      if (sh.title) x += '<row r="1" ht="24" customHeight="1">' + cell("A1", sh.title, 12) + "</row>";
      x += '<row r="' + hr + '" ht="30" customHeight="1">' + cols.map(function (c, ci) { return cell(colL(ci) + hr, c.name, 1); }).join("") + "</row>";
      rows.forEach(function (r, ri) {
        x += '<row r="' + (r0 + ri) + '">' + cols.map(function (c, ci) {
          var v = r[ci], t = c.type || "text", val = v;
          if (t === "date") { var ds = AIS.xlsx.dateSerial(v); val = ds == null ? v : ds; }
          else if (t !== "text") { var nv = AIS.xlsx.num(v); val = nv == null ? v : nv; }
          var len = String(v == null ? "" : v).length + 2; if (len > widths[ci]) widths[ci] = Math.min(60, len);
          return cell(colL(ci) + (r0 + ri), val, typeof val === "number" ? FMT[t] || 4 : 2);
        }).join("") + "</row>";
      });
      var last = r0 + rows.length - 1, tr = last + 1;
      if (sh.totals && rows.length) x += '<row r="' + tr + '">' + cols.map(function (c, ci) { var L2 = colL(ci); if (ci === 0) return cell(L2 + tr, "Total", 8); if (TOT[c.type] && c.type !== "pct") return cell(L2 + tr, "SUBTOTAL(109," + L2 + r0 + ":" + L2 + last + ")", TOT[c.type], "f"); return cell(L2 + tr, "", 8); }).join("") + "</row>";
      var lastCol = colL(cols.length - 1);
      var ws = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><tabColor rgb="' + C + '"/></sheetPr><dimension ref="A1:' + lastCol + Math.max(hr, sh.totals ? tr : last) + '"/><sheetViews><sheetView workbookViewId="0" zoomScale="100"' + (si === 0 ? ' tabSelected="1"' : "") + '><pane ySplit="' + hr + '" xSplit="' + (sh.freezeCol ? 1 : 0) + '" topLeftCell="' + (sh.freezeCol ? "B" : "A") + r0 + '" activePane="' + (sh.freezeCol ? "bottomRight" : "bottomLeft") + '" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols>' +
        widths.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + (cols[i].w || w) + '" customWidth="1"/>'; }).join("") + "</cols><sheetData>" + x + "</sheetData>" +
        (rows.length ? '<autoFilter ref="A' + hr + ":" + lastCol + last + '"/>' : "") + (sh.title ? '<mergeCells count="1"><mergeCell ref="A1:' + lastCol + '1"/></mergeCells>' : "") + '<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup orientation="' + (cols.length > 7 ? "landscape" : "portrait") + '" fitToWidth="1" fitToHeight="0"/></worksheet>';
      zip.file("xl/worksheets/sheet" + (si + 1) + ".xml", ws);
    });
    var defNames = sheets.map(function (sh, si) { if (!(sh.rows || []).length) return ""; var hr = sh.title ? 3 : 1; return '<definedName name="_xlnm._FilterDatabase" localSheetId="' + si + '" hidden="1">\'' + xe(sheetName(sh.name, si).replace(/'/g, "''")) + "'!$A$" + hr + ":$" + colL(sh.cols.length - 1) + "$" + (hr + sh.rows.length) + "</definedName>"; }).filter(Boolean).join("");
    zip.file("[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + sheets.map(function (_, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join("") + "</Types>");
    zip.file("_rels/.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
    zip.file("xl/workbook.xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets>' + sheets.map(function (s, i) { return '<sheet name="' + xe(sheetName(s.name, i)) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join("") + "</sheets>" + (defNames ? "<definedNames>" + defNames + "</definedNames>" : "") + '<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>');
    zip.file("xl/_rels/workbook.xml.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map(function (_, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join("") + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
    var B = '<border><left style="thin"><color rgb="FFD9DCEB"/></left><right style="thin"><color rgb="FFD9DCEB"/></right><top style="thin"><color rgb="FFD9DCEB"/></top><bottom style="thin"><color rgb="FFD9DCEB"/></bottom><diagonal/></border>';
    var xf = function (nf, font, fill, border, align) { return '<xf numFmtId="' + nf + '" fontId="' + font + '" fillId="' + fill + '" borderId="' + border + '" xfId="0"' + (nf ? ' applyNumberFormat="1"' : "") + (font ? ' applyFont="1"' : "") + (fill ? ' applyFill="1"' : "") + (border ? ' applyBorder="1"' : "") + (align ? ' applyAlignment="1">' + align + "</xf>" : "/>"); };
    var INR = '[&gt;=10000000]&quot;₹&quot;##\\,##\\,##\\,##0;[&gt;=100000]&quot;₹&quot;##\\,##\\,##0;&quot;₹&quot;#,##0';
    zip.file("xl/styles.xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="5"><numFmt numFmtId="164" formatCode="#,##0"/><numFmt numFmtId="165" formatCode="#,##0.00"/><numFmt numFmtId="166" formatCode="0.0%"/><numFmt numFmtId="167" formatCode="dd-mmm-yyyy"/><numFmt numFmtId="168" formatCode="' + INR + '"/></numFmts>' +
      '<fonts count="4"><font><sz val="11"/><color rgb="FF1F2333"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="11"/><color rgb="FF1B1F5E"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="15"/><color rgb="' + C + '"/><name val="Calibri"/><family val="2"/></font></fonts>' +
      '<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="' + C + '"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEEF0FF"/><bgColor indexed="64"/></patternFill></fill></fills>' +
      '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>' + B + "</borders>" +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="14">' +
      xf(0, 0, 0, 0) + xf(0, 1, 2, 1, '<alignment horizontal="center" vertical="center" wrapText="1"/>') + xf(0, 0, 0, 1, '<alignment vertical="top"/>') + xf(164, 0, 0, 1) + xf(165, 0, 0, 1) + xf(166, 0, 0, 1) + xf(167, 0, 0, 1, '<alignment horizontal="left"/>') + xf(168, 0, 0, 1) +
      xf(0, 2, 3, 1) + xf(164, 2, 3, 1) + xf(165, 2, 3, 1) + xf(168, 2, 3, 1) + xf(0, 3, 0, 0, '<alignment vertical="center"/>') + xf(166, 2, 3, 1) +
      '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
    return zip.generateAsync({ type: "uint8array", compression: "DEFLATE", compressionOptions: { level: 9 }, mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    function sheetName(n, i) { var s = String(n || "Sheet" + (i + 1)).replace(/[\\/?*[\]:]/g, " ").trim().slice(0, 31) || "Sheet" + (i + 1); var seen = sheets.slice(0, i).map(function (x, j) { return String(x.name || "Sheet" + (j + 1)).replace(/[\\/?*[\]:]/g, " ").trim().slice(0, 31).toLowerCase(); }); return seen.indexOf(s.toLowerCase()) >= 0 ? (s.slice(0, 28) + " " + (i + 1)) : s; }
  };
  // tidy a table: trim, drop empty rows / columns, optional duplicate removal, numbers stored as text → numbers
  AIS.xlsx.clean = function (head, rows, o) {
    o = o || {}; var notes = [], H = head.map(function (h, i) { return String(h == null || h === "" ? "Column " + (i + 1) : h).replace(/\s+/g, " ").trim(); });
    var R = rows.map(function (r) { return H.map(function (_, i) { var v = r[i]; return typeof v === "string" ? v.replace(/\s+/g, " ").trim() : v; }); });
    var before = R.length; R = R.filter(function (r) { return r.some(function (v) { return v != null && v !== ""; }); }); if (before - R.length) notes.push((before - R.length) + " empty rows removed");
    var keep = H.map(function (_, i) { return R.some(function (r) { return r[i] != null && r[i] !== ""; }); }), dropC = keep.filter(function (k) { return !k; }).length;
    if (dropC) { H = H.filter(function (_, i) { return keep[i]; }); R = R.map(function (r) { return r.filter(function (_, i) { return keep[i]; }); }); notes.push(dropC + " empty columns removed"); }
    if (o.dedupe) { var seen = {}, b2 = R.length; R = R.filter(function (r) { var k = JSON.stringify(r); if (seen[k]) return false; seen[k] = 1; return true; }); if (b2 - R.length) notes.push((b2 - R.length) + " duplicate rows removed"); }
    var types = H.map(function (h, i) { return AIS.xlsx.guessType(R.map(function (r) { return r[i]; }), h); });
    var fixed = 0; R.forEach(function (r) { types.forEach(function (t, i) { if (t !== "text" && t !== "date" && typeof r[i] === "string") { var n = AIS.xlsx.num(r[i]); if (n != null) { r[i] = n; fixed++; } } }); });
    if (fixed) notes.push(fixed + " numbers stored as text fixed");
    return { head: H, rows: R, types: types, notes: notes };
  };

  // ---------- PowerPoint maker (PptxGenJS) ----------
  AIS.THEMES = {
    vivo: { name: "vivo blue", bg: "FFFFFF", ink: "141833", mut: "5B6078", acc: "2F3BD4", acc2: "7A4DFF", soft: "EEF0FF", dark: "1B1F5E", head: "Arial", body: "Arial" },
    navy: { name: "Midnight", bg: "0F1330", ink: "FFFFFF", mut: "B9BEDB", acc: "4FD1C5", acc2: "8B7CFF", soft: "1C2250", dark: "070A1E", head: "Georgia", body: "Arial" },
    clean: { name: "Clean white", bg: "FFFFFF", ink: "1F2328", mut: "6B7280", acc: "0F766E", acc2: "F59E0B", soft: "F1F5F4", dark: "134E4A", head: "Georgia", body: "Calibri" },
    sunrise: { name: "Festive", bg: "FFF8F0", ink: "3B1F0E", mut: "7C5A44", acc: "E8590C", acc2: "C2185B", soft: "FFE8D6", dark: "7A2E0E", head: "Georgia", body: "Calibri" },
    mono: { name: "Executive mono", bg: "FFFFFF", ink: "111111", mut: "666666", acc: "111111", acc2: "D4AF37", soft: "F2F2F2", dark: "111111", head: "Arial", body: "Arial" },
  };
  // deck: { title, subtitle, slides: [{ layout: title|agenda|bullets|two|kpi|chart|timeline|table|quote|section|closing, title, sub, bullets[], left{title,bullets}, right{…}, stats[{v,l}], chart{type,labels[],series[{name,values[]}]}, steps[{t,d}], rows[[]], quote, by, notes }] }
  AIS.buildDeck = function (Pptx, deck, themeId, opt) {
    var T = AIS.THEMES[themeId] || AIS.THEMES.vivo, p = new Pptx(); opt = opt || {};
    p.layout = "LAYOUT_WIDE"; p.title = deck.title || "Presentation"; p.company = "vivo Business Innovation";
    var W = 13.333, Hh = 7.5, dark = T.bg !== "FFFFFF" && T.bg !== "FFF8F0";
    var foot = function (s, n) {
      s.addShape(p.ShapeType.rect, { x: 0, y: Hh - 0.08, w: W, h: 0.08, fill: { color: T.acc } });
      s.addText(deck.footer || deck.title || "", { x: 0.5, y: Hh - 0.45, w: 8, h: 0.3, fontSize: 9, color: T.mut, fontFace: T.body });
      s.addText(String(n), { x: W - 1.2, y: Hh - 0.45, w: 0.7, h: 0.3, fontSize: 9, color: T.mut, align: "right", fontFace: T.body });
      if (opt.logo) s.addImage({ data: opt.logo, x: W - 2.3, y: 0.32, w: 1.6, h: 0.5, sizing: { type: "contain", w: 1.6, h: 0.5 } });
    };
    var head = function (s, t, sub) {
      s.addShape(p.ShapeType.rect, { x: 0.5, y: 0.55, w: 0.12, h: 0.62, fill: { color: T.acc } });
      s.addText(t || "", { x: 0.78, y: 0.4, w: W - 3.5, h: 0.9, fontSize: 28, bold: true, color: T.ink, fontFace: T.head, valign: "middle", fit: "shrink" });
      if (sub) s.addText(sub, { x: 0.78, y: 1.22, w: W - 2, h: 0.45, fontSize: 14, color: T.mut, fontFace: T.body });
    };
    var bullets = function (arr, x, y, w, h, size) {
      return [(arr || []).filter(Boolean).map(function (b) { return { text: String(b), options: { bullet: { code: "25A0" }, paraSpaceAfter: 10, breakLine: true } }; }), { x: x, y: y, w: w, h: h, fontSize: size || 18, color: T.ink, fontFace: T.body, valign: "top", lineSpacingMultiple: 1.1, fit: "shrink" }];
    };
    (deck.slides || []).forEach(function (sl, i) {
      var s = p.addSlide(), L = sl.layout || "bullets", n = i + 1;
      s.background = { color: T.bg };
      if (sl.notes) s.addNotes(String(sl.notes));
      if (L === "title" || L === "closing" || L === "section") {
        s.background = { color: L === "section" ? T.acc : T.dark };
        s.addShape(p.ShapeType.ellipse, { x: W - 4.6, y: -1.8, w: 6.2, h: 6.2, fill: { color: T.acc2, transparency: 70 } });
        s.addShape(p.ShapeType.ellipse, { x: W - 2.6, y: 3.6, w: 4.2, h: 4.2, fill: { color: T.acc, transparency: 55 } });
        s.addShape(p.ShapeType.rect, { x: 0.8, y: L === "section" ? 2.7 : 2.35, w: 1.1, h: 0.1, fill: { color: L === "section" ? "FFFFFF" : T.acc2 } });
        s.addText(sl.title || deck.title || "", { x: 0.8, y: L === "section" ? 2.9 : 2.55, w: 9.6, h: 1.6, fontSize: L === "section" ? 36 : 40, bold: true, color: "FFFFFF", fontFace: T.head, valign: "top", fit: "shrink" });
        var sub = sl.sub || (L === "title" ? deck.subtitle : "");
        if (sub) s.addText(sub, { x: 0.8, y: 4.3, w: 9.6, h: 0.8, fontSize: 18, color: "DDE1FF", fontFace: T.body, valign: "top" });
        if (L === "closing" && sl.bullets && sl.bullets.length) s.addText(sl.bullets.join("   ·   "), { x: 0.8, y: 5.3, w: 11, h: 0.6, fontSize: 14, color: "FFFFFF", fontFace: T.body });
        if (opt.logo) s.addImage({ data: opt.logo, x: 0.8, y: 0.6, w: 2, h: 0.62, sizing: { type: "contain", w: 2, h: 0.62 } });
        return;
      }
      head(s, sl.title, sl.sub);
      if (L === "agenda") {
        (sl.bullets || []).slice(0, 8).forEach(function (b, k) {
          var col = k < 4 ? 0 : 1, row = k % 4, x = 0.8 + col * 6.1, y = 2.0 + row * 1.2;
          s.addShape(p.ShapeType.roundRect, { x: x, y: y, w: 5.7, h: 1.0, fill: { color: T.soft }, rectRadius: 0.12, line: { color: T.soft } });
          s.addText(String(k + 1).padStart(2, "0"), { x: x + 0.2, y: y, w: 0.9, h: 1.0, fontSize: 26, bold: true, color: T.acc, fontFace: T.head, valign: "middle" });
          s.addText(String(b), { x: x + 1.1, y: y, w: 4.4, h: 1.0, fontSize: 16, color: T.ink, fontFace: T.body, valign: "middle", fit: "shrink" });
        });
      } else if (L === "two") {
        [sl.left || {}, sl.right || {}].forEach(function (c, k) {
          var x = 0.8 + k * 6.1;
          s.addShape(p.ShapeType.roundRect, { x: x, y: 1.95, w: 5.75, h: 4.9, fill: { color: k ? T.soft : T.bg }, line: { color: k ? T.soft : "D9DCEB", width: 1 }, rectRadius: 0.1 });
          s.addText(c.title || "", { x: x + 0.3, y: 2.1, w: 5.2, h: 0.6, fontSize: 19, bold: true, color: k ? T.acc : T.ink, fontFace: T.head });
          var bl = bullets(c.bullets, x + 0.3, 2.8, 5.2, 3.9, 16); s.addText(bl[0].length ? bl[0] : " ", bl[1]);
        });
      } else if (L === "kpi") {
        var st = (sl.stats || []).slice(0, 4), cw = (W - 1.6 - (st.length - 1) * 0.3) / Math.max(1, st.length);
        st.forEach(function (x2, k) {
          var x = 0.8 + k * (cw + 0.3);
          s.addShape(p.ShapeType.roundRect, { x: x, y: 2.1, w: cw, h: 2.6, fill: { color: k === 0 ? T.acc : T.soft }, rectRadius: 0.12, line: { color: k === 0 ? T.acc : T.soft } });
          s.addText(String(x2.v), { x: x + 0.2, y: 2.3, w: cw - 0.4, h: 1.3, fontSize: 40, bold: true, color: k === 0 ? "FFFFFF" : T.acc, fontFace: T.head, fit: "shrink" });
          s.addText(String(x2.l || ""), { x: x + 0.2, y: 3.55, w: cw - 0.4, h: 1.0, fontSize: 14, color: k === 0 ? "FFFFFF" : T.ink, fontFace: T.body, valign: "top", fit: "shrink" });
        });
        if (sl.bullets && sl.bullets.length) { var b2 = bullets(sl.bullets, 0.8, 5.0, W - 1.6, 1.8, 16); s.addText(b2[0], b2[1]); }
      } else if (L === "chart" && sl.chart && sl.chart.labels && sl.chart.series) {
        var ty = { bar: p.ChartType.bar, line: p.ChartType.line, pie: p.ChartType.doughnut, doughnut: p.ChartType.doughnut, area: p.ChartType.area }[sl.chart.type] || p.ChartType.bar;
        var data = sl.chart.series.map(function (se) { return { name: se.name || "", labels: sl.chart.labels.map(String), values: (se.values || []).map(function (v) { return +v || 0; }) }; });
        var hasB = sl.bullets && sl.bullets.length;
        s.addChart(ty, data, { x: 0.8, y: 1.9, w: hasB ? 8.2 : W - 1.6, h: 5.0, chartColors: [T.acc, T.acc2, "1E9E61", "E69A00", "D93B3B", "5B6078"], showLegend: data.length > 1 || ty === p.ChartType.doughnut, legendPos: "b", legendFontSize: 11, catAxisLabelColor: T.mut, valAxisLabelColor: T.mut, catAxisLabelFontSize: 11, valAxisLabelFontSize: 10, valGridLine: { color: "E6E8F0", size: 0.5 }, showValue: data.length === 1 && sl.chart.labels.length <= 10, dataLabelFontSize: 10, dataLabelColor: T.ink, barGapWidthPct: 60, holeSize: 55 });
        if (hasB) { s.addShape(p.ShapeType.roundRect, { x: 9.3, y: 1.9, w: 3.3, h: 5.0, fill: { color: T.soft }, rectRadius: 0.1, line: { color: T.soft } }); var b3 = bullets(sl.bullets, 9.5, 2.1, 2.95, 4.6, 14); s.addText(b3[0], b3[1]); }
      } else if (L === "timeline") {
        var steps = (sl.steps || []).slice(0, 6), sw = (W - 1.6) / Math.max(1, steps.length);
        s.addShape(p.ShapeType.line, { x: 0.8, y: 3.3, w: W - 1.6, h: 0, line: { color: T.acc, width: 3 } });
        steps.forEach(function (x3, k) {
          var cx = 0.8 + k * sw + sw / 2;
          s.addShape(p.ShapeType.ellipse, { x: cx - 0.28, y: 3.02, w: 0.56, h: 0.56, fill: { color: k % 2 ? T.acc2 : T.acc }, line: { color: "FFFFFF", width: 2 } });
          s.addText(String(k + 1), { x: cx - 0.28, y: 3.02, w: 0.56, h: 0.56, fontSize: 14, bold: true, color: "FFFFFF", align: "center", valign: "middle" });
          s.addText(String(x3.t || ""), { x: cx - sw / 2 + 0.1, y: 2.0, w: sw - 0.2, h: 0.9, fontSize: 16, bold: true, color: T.ink, align: "center", valign: "bottom", fontFace: T.head, fit: "shrink" });
          s.addText(String(x3.d || ""), { x: cx - sw / 2 + 0.1, y: 3.8, w: sw - 0.2, h: 2.6, fontSize: 12.5, color: T.mut, align: "center", valign: "top", fontFace: T.body, fit: "shrink" });
        });
      } else if (L === "table" && sl.rows && sl.rows.length) {
        var R = sl.rows.slice(0, 12).map(function (r, ri) { return r.map(function (c) { return { text: String(c == null ? "" : c), options: ri === 0 ? { bold: true, color: "FFFFFF", fill: { color: T.acc } } : { color: T.ink, fill: { color: ri % 2 ? T.bg : T.soft } } }; }); });
        s.addTable(R, { x: 0.8, y: 1.95, w: W - 1.6, fontSize: 12, fontFace: T.body, border: { type: "solid", color: "D9DCEB", pt: 0.5 }, autoPage: false, rowH: 0.42 });
      } else if (L === "quote") {
        s.addText("“", { x: 0.8, y: 1.6, w: 1.5, h: 1.5, fontSize: 110, color: T.acc, fontFace: "Georgia" });
        s.addText(sl.quote || (sl.bullets || [])[0] || "", { x: 1.6, y: 2.4, w: W - 3.2, h: 2.6, fontSize: 28, italic: true, color: T.ink, fontFace: T.head, valign: "middle", fit: "shrink" });
        if (sl.by) s.addText("— " + sl.by, { x: 1.6, y: 5.1, w: W - 3.2, h: 0.5, fontSize: 16, color: T.mut, fontFace: T.body });
      } else {   // bullets, with a side panel for a highlight
        var hl = sl.highlight, b4 = bullets(sl.bullets, 0.8, 1.95, hl ? 7.9 : W - 1.6, 4.9, (sl.bullets || []).length > 6 ? 16 : 19);
        s.addText(b4[0].length ? b4[0] : " ", b4[1]);
        if (hl) {
          s.addShape(p.ShapeType.roundRect, { x: 9.1, y: 1.95, w: 3.5, h: 4.9, fill: { color: T.acc }, rectRadius: 0.12, line: { color: T.acc } });
          s.addText(String(hl.v || ""), { x: 9.3, y: 2.3, w: 3.1, h: 1.4, fontSize: 36, bold: true, color: "FFFFFF", fontFace: T.head, fit: "shrink" });
          s.addText(String(hl.l || ""), { x: 9.3, y: 3.7, w: 3.1, h: 2.8, fontSize: 15, color: "FFFFFF", fontFace: T.body, valign: "top", fit: "shrink" });
        }
      }
      foot(s, n);
    });
    return p;
  };

  // ---------- video (WebCodecs → MP4; MediaRecorder fallback) ----------
  AIS.video = {};
  AIS.video.probe = function (file) {
    return new Promise(function (ok, no) {
      var v = document.createElement("video"); v.preload = "metadata"; v.muted = true; v.playsInline = true; v.src = URL.createObjectURL(file);
      var done = function () { ok({ el: v, dur: v.duration, w: v.videoWidth, h: v.videoHeight }); };
      v.onloadedmetadata = function () {
        if (isFinite(v.duration) && v.duration > 0) return done();
        v.ontimeupdate = function () { v.ontimeupdate = null; var d = v.duration; v.currentTime = 0; v.onseeked = function () { v.onseeked = null; ok({ el: v, dur: d, w: v.videoWidth, h: v.videoHeight }); }; };   // screen recordings (WebM) often have no duration until the end is read
        v.currentTime = 1e101;
      };
      v.onerror = function () { no(new Error("This video can't be opened on this device. Try an MP4 or WebM file.")); };
    });
  };
  // pick width × height + bitrate for a target file size
  AIS.video.plan = function (info, o) {
    var dur = Math.max(0.5, (o.end || info.dur) - (o.start || 0)), audioBr = o.mute ? 0 : o.audioBr || (o.target && o.target / dur * 8 < 600000 ? 48000 : 96000);
    var fps = o.fps || 30, maxH = o.maxH || Math.min(1080, Math.min(info.w, info.h) >= 1080 ? 1080 : Math.min(info.w, info.h));
    var vbr = o.target ? Math.max(60000, o.target * 8 * 0.95 / dur - audioBr) : o.vbr || 2500000;
    var short = Math.min(info.w, info.h), steps = [1080, 720, 540, 480, 360, 240].filter(function (s) { return s <= maxH && s <= short; }); if (!steps.length) steps = [short];
    var pick = steps[steps.length - 1];
    for (var i = 0; i < steps.length; i++) { var k = steps[i] / short, px = info.w * k * info.h * k; if (vbr / (px * fps) >= 0.045) { pick = steps[i]; break; } }
    var k2 = pick / short, w = Math.round(info.w * k2 / 2) * 2, h = Math.round(info.h * k2 / 2) * 2;
    return { w: w, h: h, fps: fps, vbr: Math.round(vbr), abr: audioBr, dur: dur, est: Math.round((vbr + audioBr) * dur / 8) };
  };
  async function pickCodecs(w, h, br, fps, wantAudio) {
    if (!root.VideoEncoder || !root.VideoFrame) return null;
    var V = ["avc1.640028", "avc1.4d0028", "avc1.42002a", "avc1.42001f", "vp09.00.31.08"], vc = null;
    for (var i = 0; i < V.length && !vc; i++) { try { var r = await VideoEncoder.isConfigSupported({ codec: V[i], width: w, height: h, bitrate: br, framerate: fps }); if (r.supported) vc = V[i]; } catch (e) { } }
    if (!vc) return null;
    var ac = null;
    if (wantAudio && root.AudioEncoder) { var A = [["mp4a.40.2", "aac"], ["opus", "opus"]]; for (var j = 0; j < A.length && !ac; j++) { try { var r2 = await AudioEncoder.isConfigSupported({ codec: A[j][0], sampleRate: 48000, numberOfChannels: 2, bitrate: 96000 }); if (r2.supported) ac = A[j]; } catch (e) { } } }
    return { vc: vc, ac: ac };
  }
  async function decodeAudio(file, start, end) {
    try {
      var AC = root.AudioContext || root.webkitAudioContext, ctx = new AC(), buf = await ctx.decodeAudioData(await file.arrayBuffer()); try { ctx.close(); } catch (e) { }
      var SR = 48000, len = Math.max(1, Math.ceil((end - start) * SR)), off = new (root.OfflineAudioContext || root.webkitOfflineAudioContext)(2, len, SR), src = off.createBufferSource();
      src.buffer = buf; src.connect(off.destination); src.start(0, start, end - start); return await off.startRendering();
    } catch (e) { return null; }
  }
  // o: { start, end, mute, target, maxH, fps, onProgress(p,msg), speed } → { blob, w, h, ext, note }
  AIS.video.encode = async function (file, o) {
    var prog = o.onProgress || function () { }, info = await AIS.video.probe(file), v = info.el;
    var start = Math.max(0, o.start || 0), end = Math.min(info.dur, o.end || info.dur); if (!(end > start)) throw new Error("The start time is after the end time");
    var P = AIS.video.plan(info, Object.assign({}, o, { start: start, end: end }));
    var cfg = await pickCodecs(P.w, P.h, P.vbr, P.fps, !o.mute);
    var audioBuf = o.mute ? null : (prog(0.02, "Reading the sound…"), await decodeAudio(file, start, end));
    if (cfg && root.Mp4Muxer && "requestVideoFrameCallback" in HTMLVideoElement.prototype) {
      var M = root.Mp4Muxer, err = null, useA = !!(audioBuf && cfg.ac);
      var mux = new M.Muxer({ target: new M.ArrayBufferTarget(), video: { codec: /^vp09/.test(cfg.vc) ? "vp9" : "avc", width: P.w, height: P.h, frameRate: P.fps }, audio: useA ? { codec: cfg.ac[1], numberOfChannels: 2, sampleRate: 48000 } : undefined, fastStart: "in-memory", firstTimestampBehavior: "offset" });
      var venc = new VideoEncoder({ output: function (c, m) { mux.addVideoChunk(c, m); }, error: function (e) { err = e; } });
      venc.configure({ codec: cfg.vc, width: P.w, height: P.h, bitrate: P.vbr, framerate: P.fps, latencyMode: "quality", bitrateMode: "variable" });
      var cv = AIS.canvas(P.w, P.h), g = cv.getContext("2d"); g.imageSmoothingQuality = "high";
      v.muted = true; v.playbackRate = o.speed || 1; v.currentTime = start;
      await new Promise(function (r) { v.onseeked = function () { v.onseeked = null; r(); }; });
      var lastT = -1, step = 1 / P.fps, nFrames = 0, total = (end - start) * P.fps;
      await new Promise(function (resolve, reject) {
        var stop = false, finish = function () { if (stop) return; stop = true; v.pause(); resolve(); };
        var onFrame = function (now, meta) {
          if (stop) return; if (err) { stop = true; v.pause(); return reject(err); }
          var t = meta.mediaTime;
          if (t >= end - 0.001) return finish();
          if (t - lastT >= step * 0.85 || lastT < 0) {
            lastT = t; g.drawImage(v, 0, 0, P.w, P.h);
            var fr = new VideoFrame(cv, { timestamp: Math.round((t - start) * 1e6), duration: Math.round(1e6 / P.fps) });
            venc.encode(fr, { keyFrame: nFrames % (P.fps * 2) === 0 }); fr.close(); nFrames++;
            prog(0.05 + 0.85 * Math.min(1, nFrames / total), "Making the video… " + Math.round(Math.min(1, (t - start) / (end - start)) * 100) + "%");
          }
          v.requestVideoFrameCallback(onFrame);
        };
        v.requestVideoFrameCallback(onFrame); v.onended = finish; v.onerror = function () { reject(new Error("The video stopped playing")); };
        v.play().catch(reject);
      });
      await venc.flush(); if (err) throw err;
      if (useA) {
        prog(0.93, "Adding the sound…");
        var aenc = new AudioEncoder({ output: function (c, m) { mux.addAudioChunk(c, m); }, error: function (e) { err = e; } });
        aenc.configure({ codec: cfg.ac[0], sampleRate: 48000, numberOfChannels: 2, bitrate: P.abr || 96000 });
        var L0 = audioBuf.getChannelData(0), R0 = audioBuf.numberOfChannels > 1 ? audioBuf.getChannelData(1) : L0;
        for (var s = 0; s < L0.length; s += 4800) { var n = Math.min(4800, L0.length - s), pl = new Float32Array(n * 2); pl.set(L0.subarray(s, s + n), 0); pl.set(R0.subarray(s, s + n), n); var ad = new AudioData({ format: "f32-planar", sampleRate: 48000, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(s / 48000 * 1e6), data: pl }); aenc.encode(ad); ad.close(); }
        await aenc.flush(); if (err) throw err;
      }
      mux.finalize(); URL.revokeObjectURL(v.src);
      prog(1, "Done");
      return { blob: new Blob([mux.target.buffer], { type: "video/mp4" }), w: P.w, h: P.h, ext: "mp4", plan: P, frames: nFrames, note: (!o.mute && !useA ? "The sound couldn't be read from this file, so the new video has no sound." : "") + (/^vp09/.test(cfg.vc) ? " This phone can't make H.264, so the video is VP9 inside MP4 — it plays in Chrome but may not play in WhatsApp." : "") };
    }
    // fallback: record the playback in real time (WebM / MP4 from MediaRecorder)
    if (!root.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) throw new Error("This device can't re-make videos. Try Chrome on a computer or a newer phone.");
    var cv2 = document.createElement("canvas"); cv2.width = P.w; cv2.height = P.h; var g2 = cv2.getContext("2d");
    var stream = cv2.captureStream(P.fps), tracks = stream.getVideoTracks();
    if (!o.mute && v.captureStream) { try { v.muted = false; v.volume = 1; var as = v.captureStream().getAudioTracks(); tracks = tracks.concat(as); } catch (e) { } }
    var mime = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find(function (m) { return MediaRecorder.isTypeSupported(m); }) || "";
    var rec = new MediaRecorder(new MediaStream(tracks), mime ? { mimeType: mime, videoBitsPerSecond: P.vbr, audioBitsPerSecond: P.abr || 64000 } : {}), parts = [];
    rec.ondataavailable = function (e) { if (e.data.size) parts.push(e.data); };
    v.currentTime = start; await new Promise(function (r) { v.onseeked = function () { v.onseeked = null; r(); }; });
    return new Promise(function (ok, no) {
      rec.onstop = function () { URL.revokeObjectURL(v.src); var ext = /mp4/.test(mime) ? "mp4" : "webm"; ok({ blob: new Blob(parts, { type: ext === "mp4" ? "video/mp4" : "video/webm" }), w: P.w, h: P.h, ext: ext, plan: P, note: "Made in real time (this device has no fast video encoder)." }); };
      rec.start(500); v.play().catch(no);
      (function frame() { g2.drawImage(v, 0, 0, P.w, P.h); prog(Math.min(0.98, (v.currentTime - start) / (end - start)), "Recording " + Math.round(v.currentTime - start) + " / " + Math.round(end - start) + " s — keep this screen open"); if (v.currentTime < end && !v.ended) requestAnimationFrame(frame); else { v.pause(); rec.stop(); } })();
    });
  };
  // one picture from a video at time t
  AIS.video.frame = async function (file, t) {
    var info = await AIS.video.probe(file), v = info.el; v.currentTime = Math.min(info.dur - 0.05, Math.max(0, t));
    await new Promise(function (r) { v.onseeked = function () { r(); }; });
    var c = document.createElement("canvas"); c.width = info.w; c.height = info.h; c.getContext("2d").drawImage(v, 0, 0); URL.revokeObjectURL(v.src);
    return AIS.toBlob(c, "image/jpeg", 0.92);
  };

  root.AIS = AIS;
  if (typeof module !== "undefined" && module.exports) module.exports = AIS;
})(typeof window !== "undefined" ? window : globalThis);
