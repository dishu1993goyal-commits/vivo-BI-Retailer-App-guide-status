  // ================= 📤 the online IMEI file: read in a worker, piece by piece (a 400 MB Excel never has to fit in memory at once) =================
  // .xlsx is a zip: only its directory is read first, then each sheet is unzipped and parsed as it streams. Every row becomes numbers in typed
  // arrays (IMEIs, dates as day numbers, names as codes into short lists), so lakhs of rows stay small. .csv / .tsv / .txt work the same way.
  function OIW(self) {
    "use strict";
    var TD = new TextDecoder("utf-8");
    var u16 = function (b, o) { return b[o] | (b[o + 1] << 8); }, u32 = function (b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }, u64 = function (b, o) { return u32(b, o) + u32(b, o + 4) * 4294967296; };
    function bytes(f, a, z) { return f.slice(a, z).arrayBuffer().then(function (x) { return new Uint8Array(x); }); }
    async function zipDir(f) {
      var n = f.size, tl = Math.min(n, 65557 + 20), T = await bytes(f, n - tl, n), e = -1, i;
      for (i = T.length - 22; i >= 0; i--) if (u32(T, i) === 0x06054b50) { e = i; break; }
      if (e < 0) throw new Error("This isn't an .xlsx file, or it is damaged / still downloading. Save it again from Excel as .xlsx or .csv.");
      var cnt = u16(T, e + 10), csz = u32(T, e + 12), cof = u32(T, e + 16);
      if (cnt === 0xFFFF || csz === 0xFFFFFFFF || cof === 0xFFFFFFFF) {   // zip64
        var L = e - 20; if (L >= 0 && u32(T, L) === 0x07064b50) { var off = u64(T, L + 8), E = await bytes(f, off, off + 56); if (u32(E, 0) === 0x06064b50) { cnt = u64(E, 32); csz = u64(E, 40); cof = u64(E, 48); } }
      }
      var C = await bytes(f, cof, cof + csz), p = 0, out = {};
      for (var k = 0; k < cnt && p + 46 <= C.length; k++) {
        if (u32(C, p) !== 0x02014b50) break;
        var meth = u16(C, p + 10), cs = u32(C, p + 20), us = u32(C, p + 24), nl = u16(C, p + 28), xl = u16(C, p + 30), cl = u16(C, p + 32), lho = u32(C, p + 42), nm = TD.decode(C.subarray(p + 46, p + 46 + nl));
        if (cs === 0xFFFFFFFF || us === 0xFFFFFFFF || lho === 0xFFFFFFFF) { var x = p + 46 + nl, xe = x + xl; while (x + 4 <= xe) { var id = u16(C, x), sz = u16(C, x + 2), q = x + 4; if (id === 1) { if (us === 0xFFFFFFFF) { us = u64(C, q); q += 8; } if (cs === 0xFFFFFFFF) { cs = u64(C, q); q += 8; } if (lho === 0xFFFFFFFF) { lho = u64(C, q); q += 8; } } x += 4 + sz; } }
        out[nm] = { lho: lho, cs: cs, us: us, meth: meth }; p += 46 + nl + xl + cl;
      }
      return out;
    }
    async function rdr(f, en) {
      if (en.off == null) { var H = await bytes(f, en.lho, en.lho + 30); en.off = en.lho + 30 + u16(H, 26) + u16(H, 28); }
      var s = f.slice(en.off, en.off + en.cs).stream();
      if (en.meth === 8) s = s.pipeThrough(new DecompressionStream("deflate-raw")); else if (en.meth !== 0) throw new Error("This Excel file is packed in a way the browser can't open (method " + en.meth + "). Open it in Excel and save it again.");
      return s.pipeThrough(new TextDecoderStream()).getReader();
    }
    async function wholeText(f, en) { var r = await rdr(f, en), s = ""; for (;;) { var z = await r.read(); if (z.done) break; s += z.value; } return s; }
    var ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
    var unx = function (s) { return s.indexOf("&") < 0 ? s : s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, function (m, e) { return e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e.toLowerCase()] || m; }); };
    var tText = function (x) { if (x.indexOf("<t") < 0) return ""; var s = "", m, re = /<t\b[^>]*>([\s\S]*?)<\/t>/g; while ((m = re.exec(x))) s += m[1]; return unx(s); };
    // shared strings: long digit strings (IMEIs saved as text) are kept as numbers, so lakhs of them stay small
    async function shared(f, ents) {
      var en = ents["xl/sharedStrings.xml"], S = [], N = new Float64Array(1024), n = 0; if (!en) return { s: S, n: N };
      var r = await rdr(f, en), s = "", re = /<si>([\s\S]*?)<\/si>|<si\/>/g, dg = /^\d{12,17}$/;
      for (;;) {
        var z = await r.read(); if (z.value) s += z.value; var k = s.lastIndexOf("</si>"); if (k < 0 && !z.done) continue;
        var ch = k >= 0 ? s.slice(0, k + 5) : s; s = k >= 0 ? s.slice(k + 5) : ""; re.lastIndex = 0; var m;
        while ((m = re.exec(ch))) { var v = m[1] ? tText(m[1]) : ""; if (n >= N.length) { var N2 = new Float64Array(N.length * 2); N2.set(N); N = N2; } if (dg.test(v)) { N[n] = +v; S.push(null); } else { N[n] = NaN; S.push(v); } n++; }
        if (z.done) break;
      }
      return { s: S, n: N };
    }
    // date styles: which cell styles show a number as a date (so 45000 in a date-styled cell is read as a date)
    async function dateStyles(f, ents) {
      var en = ents["xl/styles.xml"], out = []; if (!en) return out;
      var x = await wholeText(f, en), fm = {}, m, re = /<numFmt\b[^>]*numFmtId="(\d+)"[^>]*formatCode="([^"]*)"/g; while ((m = re.exec(x))) fm[m[1]] = unx(m[2]);
      var cx = /<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/.exec(x); if (!cx) return out;
      var xr = /<xf\b([^>]*)\/?>/g; while ((m = xr.exec(cx[1]))) { var id = /numFmtId="(\d+)"/.exec(m[1]), k = id ? +id[1] : 0, code = fm[k] || ""; out.push((k >= 14 && k <= 22) || (k >= 45 && k <= 47) || (code && /[dmy]/i.test(code.replace(/\[[^\]]*\]|"[^"]*"/g, "")) && !/^[#0.,%\s]*$/.test(code))); }
      return out;
    }
    async function sheets(f, ents) {
      var wb = ents["xl/workbook.xml"] ? await wholeText(f, ents["xl/workbook.xml"]) : "", rel = ents["xl/_rels/workbook.xml.rels"] ? await wholeText(f, ents["xl/_rels/workbook.xml.rels"]) : "", R = {}, m, out = [];
      var rr = /<Relationship\b[^>]*>/g; while ((m = rr.exec(rel))) { var id = /Id="([^"]+)"/.exec(m[0]), t = /Target="([^"]+)"/.exec(m[0]); if (id && t) R[id[1]] = t[1].replace(/^\/?(xl\/)?/, "xl/"); }
      var sr = /<sheet\b[^>]*>/g; while ((m = sr.exec(wb))) { var nm = /name="([^"]*)"/.exec(m[0]), id2 = /r:id="([^"]+)"/.exec(m[0]), pth = id2 && R[id2[1]]; if (nm && pth && ents[pth]) out.push({ name: unx(nm[1]), path: pth }); }
      if (!out.length) Object.keys(ents).filter(function (k) { return /^xl\/worksheets\/sheet\d+\.xml$/.test(k); }).sort().forEach(function (k, i) { out.push({ name: "Sheet" + (i + 1), path: k }); });
      return out;
    }
    var colIx = function (ref) { var n = 0; for (var i = 0; i < ref.length; i++) { var c = ref.charCodeAt(i); if (c < 65 || c > 90) break; n = n * 26 + c - 64; } return n - 1; };

    // ---------- the columns, found by their titles (first match wins, one column per key) ----------
    var KEYS = [
      ["sts", /status|imei\s*state|^state\s*of/i],
      ["im2", /imei\s*[-_ ]?\s*(2|ii|two)\b|second\s*imei|imei\s*no\.?\s*2/i],
      ["im", /imei|serial\s*no/i],
      ["act", /activ/i],
      ["ship", /ship|dispatch|factory|billing\s*date|invoice\s*date|sell[\s-]*in\s*date|out\s*date/i],
      ["ser", /series|product\s*line|product\s*family|^\s*brand\s*series/i],
      ["mod", /model|^\s*product\s*name|^\s*sku\s*name/i],
      ["cus", /customer|cust\.?\s*name|party|buyer|distributor|account\s*name|sold\s*to|ship\s*to/i],
      ["plt", /platform|channel|^\s*state\s*$|state|region|zone/i]
    ];
    var NAMES = { im: "IMEI", im2: "IMEI2", sts: "IMEI status", ser: "Product series", mod: "Model", cus: "Shipping customer name", plt: "Platform/State", ship: "Factory shipping date", act: "Activation date" };
    var DK = ["ser", "mod", "cus", "plt", "sts"];
    function mapHead(H) {
      var M = {}, used = {};
      KEYS.forEach(function (k) { for (var j = 0; j < H.length; j++) { if (used[j]) continue; var h = String(H[j] == null ? "" : H[j]).replace(/\s+/g, " ").trim(); if (!h || !k[1].test(h)) continue;
        if (k[0] === "sts" && /date|time/i.test(h)) continue; if ((k[0] === "im" || k[0] === "im2") && /activ|date|time|status/i.test(h)) continue; if (k[0] === "ship" && /customer|name|platform/i.test(h)) continue; if (k[0] === "cus" && /date/i.test(h)) continue; if (k[0] === "plt" && /date/i.test(h)) continue; if (k[0] === "mod" && /date/i.test(h)) continue;
        M[k[0]] = j; used[j] = 1; return; } });
      return M;
    }
    function isHead(r) { var t = 0, im = false; for (var j = 0; j < r.length; j++) { var v = r[j]; if (typeof v === "string" && v.trim()) { t++; if (/imei|serial\s*no/i.test(v) && v.length < 40) im = true; } } return im && t >= 3; }
    var MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12, january: 1, february: 2, march: 3, april: 4, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12 };
    var DMY = 0, YMD = 0, MDY = 0;   // how many dates of each order were seen (dd/mm/yyyy is assumed for Indian files)
    function pday(v, isDate) {   // a date → days since 1970 (0 = none, -1 = there is something but it isn't a date)
      if (v == null || v === "") return 0;
      if (typeof v === "number") { if (v > 20000 && v < 80000) return Math.floor(v - 25569); if (v >= 19000101 && v <= 20991231) { var y0 = Math.floor(v / 10000), m0 = Math.floor(v / 100) % 100, d0 = v % 100; if (m0 >= 1 && m0 <= 12 && d0 >= 1 && d0 <= 31) return Math.floor(Date.UTC(y0, m0 - 1, d0) / 864e5); } return isDate === false ? -1 : -1; }
      if (typeof v === "boolean") return -1;
      var s = String(v).trim(), m; if (!s || /^(-|na|n\/a|null|none|nil|0)$/i.test(s)) return 0;
      if ((m = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/.exec(s))) { YMD++; return ok(+m[1], +m[2], +m[3]); }
      if ((m = /^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4}|\d\d)\b/.exec(s))) { var y = +m[3]; if (y < 100) y += 2000; var a = +m[1], b = +m[2]; if (b > 12 && a <= 12) { MDY++; return ok(y, a, b); } DMY++; return ok(y, b, a); }
      if ((m = /^(\d{1,2})[- ]([a-z]{3,9})[- ,]*(\d{4}|\d\d)/i.exec(s)) && MON[m[2].toLowerCase()]) { var y2 = +m[3]; if (y2 < 100) y2 += 2000; return ok(y2, MON[m[2].toLowerCase()], +m[1]); }
      if ((m = /^([a-z]{3,9})[- ](\d{1,2}),?[- ](\d{4})/i.exec(s)) && MON[m[1].toLowerCase()]) return ok(+m[3], MON[m[1].toLowerCase()], +m[2]);
      if ((m = /^(\d{4})(\d\d)(\d\d)$/.exec(s))) return ok(+m[1], +m[2], +m[3]);
      if (/^\d+(\.\d+)?$/.test(s)) return pday(+s, isDate);
      return -1;
      function ok(y, mo, d) { if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1990 || y > 2100) return -1; var t = Date.UTC(y, mo - 1, d); if (new Date(t).getUTCDate() !== d) return -1; return Math.floor(t / 864e5); }
    }
    function imeiOf(v) { if (typeof v === "number") return v >= 1e13 && v < 1e17 ? Math.round(v) : v > 0 ? -1 : 0; var s = String(v == null ? "" : v).replace(/^'|\s/g, ""); if (!s) return 0; if (/^\d{14,17}$/.test(s)) return +s; if (/^\d+(\.\d+)?e\+?\d+$/i.test(s)) return -2; var d = s.replace(/\D/g, ""); return d.length === 15 && d.length >= s.length - 3 ? +d : -1; }

    // ---------- the rows of every sheet → columns ----------
    var XMAX = 12;   // other columns kept as short lists (colour, RAM, warehouse, price …)
    function Out(est) {
      var cap = Math.max(4096, Math.ceil(est || 0)), O = { n: 0, cap: cap, im: new Float64Array(cap), im2: null, bad: new Uint8Array(cap), rn: new Uint32Array(cap), sh: new Uint16Array(cap), ship: new Int32Array(cap), act: new Int32Array(cap), D: {}, dict: {}, dmap: {}, X: [], badEg: [], dateBad: { ship: 0, act: 0, eg: [] } };
      DK.forEach(function (k) { O.D[k] = null; O.dict[k] = [""]; O.dmap[k] = new Map([["", 0]]); });
      O.grow = function (want) { if (want <= O.cap) return; var c = Math.ceil(Math.max(want, O.cap * 1.35)), re = function (a) { if (!a) return a; var b = new a.constructor(c); b.set(a); return b; }; ["im", "im2", "bad", "rn", "sh", "ship", "act"].forEach(function (k) { O[k] = re(O[k]); }); DK.forEach(function (k) { O.D[k] = re(O.D[k]); }); O.X.forEach(function (x) { x.c = re(x.c); }); O.cap = c; };
      O.need = function (M) { if (M.im2 != null && !O.im2) O.im2 = new Float64Array(O.cap); DK.forEach(function (k) { if (M[k] != null && !O.D[k]) O.D[k] = new Uint16Array(O.cap); }); };
      O.code = function (k, v) { var s = v == null ? "" : String(v).replace(/\s+/g, " ").trim(), m = O.dmap[k], c = m.get(s); if (c === undefined) { c = O.dict[k].length; if (c >= 65000) return 65000; O.dict[k].push(s); m.set(s, c); } return c; };
      O.xcol = function (name) { for (var i = 0; i < O.X.length; i++) if (O.X[i].name === name) return O.X[i]; if (O.X.length >= XMAX) return null; var x = { name: name, c: new Uint16Array(O.cap), dict: [""], map: new Map([["", 0]]), num: true, nn: 0, full: false }; O.X.push(x); return x; };
      O.xput = function (x, i, v) { if (x.full) return; var s = v == null ? "" : typeof v === "number" ? String(Math.round(v * 1e6) / 1e6) : String(v).replace(/\s+/g, " ").trim(); if (s === "") return; x.nn++; if (x.num && !/^-?\d+(\.\d+)?$/.test(s)) x.num = false; var c = x.map.get(s); if (c === undefined) { c = x.dict.length; if (c >= 65000) { x.full = true; return; } x.dict.push(s); x.map.set(s, c); } x.c[i] = c; };
      return O;
    }
    function Sheet(O, si, name, dst) {   // header found → every next row is one IMEI
      var S = { name: name, head: null, M: null, rows: 0, noImei: 0, hr: -1, xs: [] };
      S.row = function (r, rn, sty) {
        if (!S.head) { if (isHead(r)) { S.head = r.map(function (c) { return String(c == null ? "" : c).replace(/\s+/g, " ").trim(); }); S.M = mapHead(S.head); S.hr = rn; O.need(S.M); var used = {}; Object.keys(S.M).forEach(function (k) { used[S.M[k]] = 1; }); S.head.forEach(function (h, j) { if (!used[j] && h) { var x = O.xcol(h); if (x) S.xs.push([j, x]); } }); return; } if (rn > 60) return false; return; }
        var M = S.M, e = false; for (var j = 0; j < r.length; j++) if (r[j] !== "" && r[j] != null) { e = true; break; } if (!e) return;
        var im = M.im != null ? imeiOf(r[M.im]) : 0;
        if (!im) { S.noImei++; return; }
        var i = O.n; O.grow(i + 1); O.n++; S.rows++;
        if (im < 0) { O.bad[i] = im === -2 ? 2 : 1; O.im[i] = 0; if (O.badEg.length < 300) O.badEg.push([name, rn + 1, String(r[M.im])]); } else { O.im[i] = im; if (String(im).length !== 15) O.bad[i] = 3; }
        if (M.im2 != null) { var i2 = imeiOf(r[M.im2]); O.im2[i] = i2 > 0 ? i2 : 0; }
        O.sh[i] = si; O.rn[i] = rn + 1;
        for (var k = 0; k < DK.length; k++) { var dk = DK[k], c2 = M[dk]; if (c2 != null) O.D[dk][i] = O.code(dk, r[c2]); }
        if (M.ship != null) { var d1 = pday(r[M.ship], sty ? sty[M.ship] : undefined); if (d1 < 0) { O.dateBad.ship++; if (O.dateBad.eg.length < 60) O.dateBad.eg.push([name, rn + 1, NAMES.ship, String(r[M.ship]).slice(0, 30)]); d1 = 0; } O.ship[i] = d1; }
        if (M.act != null) { var d2 = pday(r[M.act], sty ? sty[M.act] : undefined); if (d2 < 0) { O.dateBad.act++; if (O.dateBad.eg.length < 60) O.dateBad.eg.push([name, rn + 1, NAMES.act, String(r[M.act]).slice(0, 30)]); d2 = 0; } O.act[i] = d2; }
        for (k = 0; k < S.xs.length; k++) { var xj = S.xs[k]; O.xput(xj[1], i, r[xj[0]]); }
      };
      return S;
    }
    function cellsOf(x, ss, ds) {
      var cells = [], sty = null, m, seq = 0, re = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
      while ((m = re.exec(x))) {
        var at = m[1], rp = at.indexOf(' r="'), ix = seq; if (rp >= 0) ix = colIx(at.slice(rp + 4, rp + 12)); seq = ix + 1;
        var tp = at.indexOf(' t="'), t = tp >= 0 ? at.slice(tp + 4, at.indexOf('"', tp + 4)) : "n", inner = m[2] || "", v = "";
        if (t === "inlineStr") v = tText(inner);
        else { var a = inner.indexOf("<v>"), raw = a >= 0 ? inner.slice(a + 3, inner.indexOf("</v>", a)) : ""; if (t === "s") { var si = +raw; v = ss.s[si] === null ? ss.n[si] : ss.s[si] != null ? ss.s[si] : ""; } else if (t === "n" || t === "") { v = raw === "" ? "" : +raw; if (typeof v === "number" && ds.length) { var sp = at.indexOf(' s="'); if (sp >= 0 && ds[+at.slice(sp + 4, at.indexOf('"', sp + 4))]) { (sty || (sty = []))[ix] = true; } } } else if (t === "b") v = raw === "1"; else if (t === "d") v = raw; else v = unx(raw); }
        cells[ix] = v;
      }
      for (var i = 0; i < cells.length; i++) if (cells[i] === undefined) cells[i] = "";
      return { c: cells, sty: sty };
    }
    var T0 = 0; function prog(done, total, rows) { var t = Date.now(); if (t - T0 < 400) return; T0 = t; self.postMessage({ p: 1, done: done, total: total, rows: rows }); }
    async function readXlsx(f) {
      var ents = await zipDir(f), SH = await sheets(f, ents); if (!SH.length) throw new Error("No sheets in this Excel file");
      var ss = await shared(f, ents), ds = await dateStyles(f, ents), tot = SH.reduce(function (a, s) { return a + (ents[s.path].us || 0); }, 0) || 1, base = 0, O = Out(tot / 420), OUT = [];
      for (var si = 0; si < SH.length; si++) {
        var sh = SH[si], en = ents[sh.path], S = Sheet(O, si, sh.name); OUT.push(S); var r = await rdr(f, en), s = "", rowNo = 0, got = 0, stop = false;
        var rowRe = /<row\b([^>]*)>([\s\S]*?)<\/row>|<row\b([^>]*)\/>/g;
        for (;;) {
          var z = await r.read(); if (z.value) { s += z.value; got += z.value.length; }
          var k = s.lastIndexOf("</row>"); if (k >= 0 || z.done) {
            var ch = k >= 0 ? s.slice(0, k + 6) : s; s = k >= 0 ? s.slice(k + 6) : ""; rowRe.lastIndex = 0; var m;
            while ((m = rowRe.exec(ch))) { var ra = m[1] || m[3] || "", rp = ra.indexOf(' r="'), at = rp >= 0 ? parseInt(ra.slice(rp + 4), 10) - 1 : rowNo; rowNo = at; if (m[2] != null) { var cc = cellsOf(m[2], ss, ds); if (S.row(cc.c, rowNo, cc.sty) === false) { stop = true; break; } } rowNo++; }
            prog(base + got, tot, O.n);
          }
          if (z.done || stop) { if (stop) try { r.cancel(); } catch (e) { } break; }
        }
        base += en.us || got;
      }
      return { O: O, S: OUT };
    }
    async function readCsv(f) {
      var O = Out(f.size / 110), S = Sheet(O, 0, f.name), r = f.stream().pipeThrough(new TextDecoderStream()).getReader(), s = "", got = 0, rn = 0, SEP = /\.tsv$/i.test(f.name) ? "\t" : null, q = false, cur = "", row = [];
      var cell = function (x) { return /^-?\d+(\.\d+)?$/.test(x) && x.length < 16 && !/^0\d/.test(x) ? +x : x; };
      for (;;) {
        var z = await r.read(); if (z.value) { s += z.value; got += z.value.length; }
        if (!SEP) { var nl = s.indexOf("\n"); if (nl < 0 && !z.done) continue; var l0 = s.slice(0, nl < 0 ? s.length : nl); SEP = l0.split("\t").length > l0.split(",").length ? "\t" : l0.split(";").length > l0.split(",").length ? ";" : ","; }
        var L = s.length, i = 0, stop = false;
        for (; i < L; i++) {   // quotes may hold commas and new lines
          var c = s[i];
          if (q) { if (c === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; continue; }
          if (c === '"') q = true; else if (c === SEP) { row.push(cell(cur)); cur = ""; } else if (c === "\n") { row.push(cell(cur.replace(/\r$/, ""))); cur = ""; if (rn === 0 && row.length) row[0] = String(row[0]).replace(/^\ufeff/, ""); if (S.row(row, rn++) === false) { stop = true; break; } row = []; } else cur += c;
        }
        s = ""; prog(got, f.size, O.n);
        if (stop) { try { r.cancel(); } catch (e) { } break; }
        if (z.done) { if (cur || row.length) { row.push(cell(cur)); S.row(row, rn++); } break; }
      }
      return { O: O, S: [S] };
    }
    self.onmessage = function (e) {
      var f = e.data.f, go = /\.(csv|tsv|txt)$/i.test(f.name) ? readCsv(f) : readXlsx(f);
      go.then(function (R) {
        var O = R.O, n = O.n, cut = function (a) { return a ? a.slice(0, n) : null; };
        var P = { n: n, im: cut(O.im), im2: cut(O.im2), bad: cut(O.bad), rn: cut(O.rn), sh: cut(O.sh), ship: cut(O.ship), act: cut(O.act), D: {}, dict: O.dict, badEg: O.badEg, dateBad: O.dateBad, order: { dmy: DMY, ymd: YMD, mdy: MDY },
          X: O.X.map(function (x) { return { name: x.name, c: x.full ? null : x.c.slice(0, n), dict: x.full ? [""] : x.dict, num: x.num && x.nn > 0, nn: x.nn, full: x.full }; }) };
        DK.forEach(function (k) { P.D[k] = cut(O.D[k]); if (!P.D[k]) P.dict[k] = [""]; });
        var sheetsOut = R.S.map(function (S) { return { name: S.name, head: S.head, M: S.M, rows: S.rows, noImei: S.noImei, hr: S.hr }; });
        var tr = [P.im.buffer, P.bad.buffer, P.rn.buffer, P.sh.buffer, P.ship.buffer, P.act.buffer]; if (P.im2) tr.push(P.im2.buffer); DK.forEach(function (k) { if (P.D[k]) tr.push(P.D[k].buffer); }); P.X.forEach(function (x) { if (x.c) tr.push(x.c.buffer); });
        self.postMessage({ ok: 1, part: P, sheets: sheetsOut }, tr);
      }, function (err) { self.postMessage({ err: String(err && err.message || err) }); });
    };
    self.OIW_TEST = { pday: pday, mapHead: mapHead, imeiOf: imeiOf, NAMES: NAMES };
  }
  var OIR = {
    read: function (file, onProg) {   // → Promise({ part, sheets })
      return new Promise(function (ok, no) {
        var w, url; try { url = URL.createObjectURL(new Blob(["(" + OIW.toString() + ")(self);"], { type: "text/javascript" })); w = new Worker(url); } catch (e) { return no(new Error("This browser can't read big files in the background. Please use Chrome or the latest BI app.")); }
        w.onmessage = function (e) { var d = e.data; if (d.p) { if (onProg) onProg(d.done, d.total, d.rows); return; } w.terminate(); URL.revokeObjectURL(url); if (d.err) no(new Error(d.err)); else ok(d); };
        w.onerror = function (e) { w.terminate(); no(new Error((e && e.message) || "The file reader stopped (the device may be out of memory). Try the file on a computer.")); };
        w.postMessage({ f: file });
      });
    }
  };
