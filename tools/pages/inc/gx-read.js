  // ================= 🧩 any Excel / CSV: read every column in a worker and work out its type (date, number, ID, text) =================
  // Each column is kept in the smallest form that fits: dates as day numbers, numbers and IDs as 64-bit numbers, text as codes into a list.
  // The type is decided from the first 3,000 filled values of the column; later values that don't fit are counted as "not matching".
  function GXW(self) {
    "use strict";
    var TD = new TextDecoder("utf-8");
    var u16 = function (b, o) { return b[o] | (b[o + 1] << 8); }, u32 = function (b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }, u64 = function (b, o) { return u32(b, o) + u32(b, o + 4) * 4294967296; };
    function bytes(f, a, z) { return f.slice(a, z).arrayBuffer().then(function (x) { return new Uint8Array(x); }); }
    async function zipDir(f) {
      var n = f.size, tl = Math.min(n, 65557 + 20), T = await bytes(f, n - tl, n), e = -1, i;
      for (i = T.length - 22; i >= 0; i--) if (u32(T, i) === 0x06054b50) { e = i; break; }
      if (e < 0) throw new Error("This isn't an .xlsx file, or it is damaged / still downloading. Save it again from Excel as .xlsx or .csv.");
      var cnt = u16(T, e + 10), csz = u32(T, e + 12), cof = u32(T, e + 16);
      if (cnt === 0xFFFF || csz === 0xFFFFFFFF || cof === 0xFFFFFFFF) { var L = e - 20; if (L >= 0 && u32(T, L) === 0x07064b50) { var off = u64(T, L + 8), E = await bytes(f, off, off + 56); if (u32(E, 0) === 0x06064b50) { cnt = u64(E, 32); csz = u64(E, 40); cof = u64(E, 48); } } }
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
    async function shared(f, ents) {   // long digit strings (IDs, IMEIs saved as text) are kept as numbers — lakhs of them stay small
      var en = ents["xl/sharedStrings.xml"], S = [], N = new Float64Array(1024), n = 0; if (!en) return { s: S, n: N };
      var r = await rdr(f, en), s = "", re = /<si>([\s\S]*?)<\/si>|<si\/>/g, dg = /^[1-9]\d{9,14}$/;
      for (;;) {
        var z = await r.read(); if (z.value) s += z.value; var k = s.lastIndexOf("</si>"); if (k < 0 && !z.done) continue;
        var ch = k >= 0 ? s.slice(0, k + 5) : s; s = k >= 0 ? s.slice(k + 5) : ""; re.lastIndex = 0; var m;
        while ((m = re.exec(ch))) { var v = m[1] ? tText(m[1]) : ""; if (n >= N.length) { var N2 = new Float64Array(N.length * 2); N2.set(N); N = N2; } if (dg.test(v)) { N[n] = +v; S.push(null); } else { N[n] = NaN; S.push(v); } n++; }
        if (z.done) break;
      }
      return { s: S, n: N };
    }
    async function dateStyles(f, ents) {
      var en = ents["xl/styles.xml"], out = []; if (!en) return out;
      var x = await wholeText(f, en), fm = {}, m, re = /<numFmt\b[^>]*numFmtId="(\d+)"[^>]*formatCode="([^"]*)"/g; while ((m = re.exec(x))) fm[m[1]] = unx(m[2]);
      var cx = /<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/.exec(x); if (!cx) return out;
      var xr = /<xf\b([^>]*)\/?>/g; while ((m = xr.exec(cx[1]))) { var id = /numFmtId="(\d+)"/.exec(m[1]), k = id ? +id[1] : 0, code = fm[k] || ""; out.push((k >= 14 && k <= 22) || (k >= 45 && k <= 47) || (!!code && /[dmy]/i.test(code.replace(/\[[^\]]*\]|"[^"]*"|\\./g, "")) && !/^[#0.,%\s]*$/.test(code))); }
      return out;
    }
    async function sheets(f, ents) {
      var wb = ents["xl/workbook.xml"] ? await wholeText(f, ents["xl/workbook.xml"]) : "", rel = ents["xl/_rels/workbook.xml.rels"] ? await wholeText(f, ents["xl/_rels/workbook.xml.rels"]) : "", R = {}, m, out = [];
      var rr = /<Relationship\b[^>]*>/g; while ((m = rr.exec(rel))) { var id = /Id="([^"]+)"/.exec(m[0]), t = /Target="([^"]+)"/.exec(m[0]); if (id && t) R[id[1]] = t[1].replace(/^\/?(xl\/)?/, "xl/"); }
      var sr = /<sheet\b[^>]*>/g; while ((m = sr.exec(wb))) { var nm = /name="([^"]*)"/.exec(m[0]), id2 = /r:id="([^"]+)"/.exec(m[0]), hid = /state="(hidden|veryHidden)"/.test(m[0]), pth = id2 && R[id2[1]]; if (nm && pth && ents[pth]) out.push({ name: unx(nm[1]), path: pth, hidden: hid }); }
      if (!out.length) Object.keys(ents).filter(function (k) { return /^xl\/worksheets\/sheet\d+\.xml$/.test(k); }).sort().forEach(function (k, i) { out.push({ name: "Sheet" + (i + 1), path: k }); });
      return out;
    }
    var colIx = function (ref) { var n = 0; for (var i = 0; i < ref.length; i++) { var c = ref.charCodeAt(i); if (c < 65 || c > 90) break; n = n * 26 + c - 64; } return n - 1; };
    var MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12, january: 1, february: 2, march: 3, april: 4, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12 };
    function sday(s) {   // a text date → days since 1970 (0 = not a date)
      var m; s = String(s).trim(); if (s.length < 6 || s.length > 40) return 0;
      if ((m = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?:[ T]\d{1,2}:\d\d(?::\d\d(?:\.\d+)?)?\s*(?:am|pm)?(?:z|[+-]\d\d:?\d\d)?)?$/i.exec(s))) return ok(+m[1], +m[2], +m[3]);
      if ((m = /^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4}|\d\d)(?:[ T]\d{1,2}:\d\d(?::\d\d)?\s*(?:am|pm)?)?$/i.exec(s))) { var y = +m[3]; if (y < 100) y += 2000; var a = +m[1], b = +m[2]; return b > 12 && a <= 12 ? ok(y, a, b) : ok(y, b, a); }
      if ((m = /^(\d{1,2})[- ]([a-z]{3,9})[- ,]*(\d{4}|\d\d)(?:[ T]\d{1,2}:\d\d(?::\d\d)?\s*(?:am|pm)?)?$/i.exec(s)) && MON[m[2].toLowerCase()]) { var y2 = +m[3]; if (y2 < 100) y2 += 2000; return ok(y2, MON[m[2].toLowerCase()], +m[1]); }
      if ((m = /^([a-z]{3,9})[- ](\d{1,2}),?[- ](\d{4})$/i.exec(s)) && MON[m[1].toLowerCase()]) return ok(+m[3], MON[m[1].toLowerCase()], +m[2]);
      return 0;
      function ok(y, mo, d) { if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1950 || y > 2100) return 0; var t = Date.UTC(y, mo - 1, d); if (new Date(t).getUTCDate() !== d) return 0; return Math.floor(t / 864e5); }
    }
    function snum(s) { if (typeof s === "number") return s; var t = String(s).trim(); if (!t || t.length > 24) return NaN; var neg = /^\(.*\)$/.test(t); t = t.replace(/^\(|\)$/g, "").replace(/[₹$,\s]|rs\.?|inr/gi, ""); var pc = /%$/.test(t); if (pc) t = t.slice(0, -1); if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t)) return NaN; var v = +t; if (pc) v /= 100; return neg ? -v : v; }
    var IDH = /imei|serial|\bs\.?\s*no\b|\bid\b|_id$|code|mobile|phone|contact|\bno\.?$|number|pin\s*code|pincode|\bsku\b|order|invoice|bill|ean|barcode|account|gst|pan\b|aadhaar|ref/i, DATEH = /date|\bdt\b|time|day|month|created|updated|on$/i;
    // ---------- columns ----------
    var SAMPLE = 3000;
    function Col(name, cap) { return { name: name, kind: null, buf: [], st: { n: 0, date: 0, dsty: 0, num: 0, int: 0, big: 0, lead0: 0, digits: 0, len: 0, dlong: 0 }, a: null, dict: null, map: null, full: false, bad: 0, badEg: [], nn: 0, cap: cap }; }
    function seen(C, v, sty) {   // a value for the type sample
      var s = C.st; s.n++;
      if (typeof v === "number") { s.num++; if (Math.round(v) === v) { s.int++; if (Math.abs(v) >= 1e9) s.big++; } if (sty || (v > 20000 && v < 80000 && Math.round(v) === v)) s.dsty += sty ? 1 : 0; if (v > 20000 && v < 80000) s.date += sty ? 1 : 0; }
      else if (typeof v === "boolean") { }
      else { var t = String(v).trim(); s.len += t.length; if (sday(t)) s.date++; else { var nv = snum(t); if (!isNaN(nv)) { s.num++; if (/^\d+$/.test(t)) { s.digits++; if (t[0] === "0" && t.length > 1) s.lead0++; if (t.length >= 10) s.dlong++; } if (Math.round(nv) === nv) { s.int++; if (Math.abs(nv) >= 1e9) s.big++; } } } }
    }
    function decide(C) {
      var s = C.st, n = s.n || 1, nm = C.name;
      if (s.date / n >= 0.9 || (s.dsty / n >= 0.9)) C.kind = "date";
      else if ((s.num + s.date) / n >= 0.95 && s.num > 0) {
        if (s.lead0 / n > 0.05) C.kind = "text";
        else if (IDH.test(nm) && s.int / n >= 0.95) C.kind = "id";
        else if (s.dlong / n >= 0.9 || (s.big / n >= 0.9 && s.int / n >= 0.99)) C.kind = "id";
        else if (DATEH.test(nm) && s.int / n >= 0.99 && C.buf.every(function (x) { var v = typeof x[1] === "number" ? x[1] : snum(x[1]); return isNaN(v) || (v > 20000 && v < 80000); })) C.kind = "date";
        else C.kind = "num";
      } else C.kind = "text";
      var cap = C.cap; C.a = C.kind === "date" ? new Int32Array(cap) : C.kind === "text" ? new Uint32Array(cap) : new Float64Array(cap).fill(NaN);
      if (C.kind === "text") { C.dict = [""]; C.map = new Map([["", 0]]); }
      var B = C.buf; C.buf = null; for (var i = 0; i < B.length; i++) put(C, B[i][0], B[i][1], B[i][2]);
    }
    var TMAX = 400000;   // most different texts kept per column (more → "(more values)")
    function put(C, i, v, sty) {
      if (C.kind === "date") { var d = 0; if (typeof v === "number") d = v > 20000 && v < 80000 ? Math.floor(v - 25569) : 0; else d = sday(v); if (!d) { var t0 = String(v).trim(); if (t0 && !/^(-|na|n\/a|null|none|nil|0)$/i.test(t0)) { C.bad++; d = -1; if (C.badEg.length < 8) C.badEg.push(t0.slice(0, 30)); } } C.a[i] = d; return; }
      if (C.kind === "num" || C.kind === "id") { var x = typeof v === "number" ? v : snum(v); if (isNaN(x)) { var t1 = String(v).trim(); if (t1 && !/^(-|na|n\/a|null|none|nil)$/i.test(t1)) { C.bad++; if (C.badEg.length < 8) C.badEg.push(t1.slice(0, 30)); } } else C.a[i] = x; return; }
      var s = typeof v === "number" ? (Math.round(v) === v && Math.abs(v) < 1e16 ? String(v) : String(Math.round(v * 1e6) / 1e6)) : String(v).replace(/\s+/g, " ").trim(); if (!s) return;
      var c = C.map.get(s); if (c === undefined) { if (C.dict.length >= TMAX) { C.full = true; c = 1e9; } else { c = C.dict.length; C.dict.push(s); C.map.set(s, c); } } C.a[i] = c;
    }
    function grow(C, cap) { if (!C.a) { C.cap = cap; return; } var b = new C.a.constructor(cap); if (C.kind === "num" || C.kind === "id") b.fill(NaN, C.a.length); b.set(C.a); C.a = b; C.cap = cap; }
    // ---------- the table: header row found by looking at the first rows ----------
    function Table(est) {
      var T = { n: 0, cap: Math.max(4096, Math.ceil(est || 0)), cols: [], byName: new Map(), sheetCol: null, sh: [], rn: null, sheetsSeen: [] };
      T.rn = new Uint32Array(T.cap); T.si = new Uint16Array(T.cap);
      T.col = function (name) { var c = T.byName.get(name); if (c) return c; c = Col(name, T.cap); T.byName.set(name, c); T.cols.push(c); return c; };
      T.ensure = function (want) { if (want <= T.cap) return; var cap = Math.ceil(Math.max(want, T.cap * 1.35)); var r = new Uint32Array(cap); r.set(T.rn); T.rn = r; var s = new Uint16Array(cap); s.set(T.si); T.si = s; T.cols.forEach(function (c) { grow(c, cap); }); T.cap = cap; };
      return T;
    }
    function headOf(rows) {   // the header row = the first row with the most text cells (2 or more) among the first rows
      var best = -1, bn = 1, wmax = 0; rows.forEach(function (r) { var w = 0; r.c.forEach(function (v) { if (v !== "" && v != null) w++; }); if (w > wmax) wmax = w; });
      rows.forEach(function (r, k) { var t = 0; r.c.forEach(function (v) { if (typeof v === "string" && v.trim() && !sday(v) && isNaN(snum(v))) t++; }); if (t > bn && t >= Math.max(2, 0.5 * wmax)) { best = k; bn = t; } });
      return best;
    }
    function Sheet(T, si, name) {
      var S = { name: name, head: null, map: null, rows: 0, pre: [], hr: -1, blank: 0 };
      S.row = function (cells, rn, sty) {
        if (!S.head) { S.pre.push({ c: cells, rn: rn, sty: sty }); if (S.pre.length >= 30) return S.flush(); return; }
        var e = false; for (var j = 0; j < cells.length; j++) if (cells[j] !== "" && cells[j] != null) { e = true; break; } if (!e) { S.blank++; return; }
        var i = T.n; T.ensure(i + 1); T.n++; S.rows++; T.rn[i] = rn + 1; T.si[i] = si;
        for (j = 0; j < S.map.length; j++) { var C = S.map[j]; if (!C) continue; var v = cells[j]; if (v === "" || v == null) continue; C.nn++; var st = sty && sty[j]; if (!C.kind) { C.buf.push([i, v, st]); seen(C, v, st); if (C.st.n >= SAMPLE) decide(C); } else put(C, i, v, st); }
      };
      S.flush = function () {
        var P = S.pre; S.pre = []; var k = headOf(P);
        if (k < 0) { if (!P.length) return; S.head = P[0].c.map(function (_, j) { return "Column " + (j + 1); }); k = -1; } else { S.head = P[k].c.map(function (c, j) { var h = String(c == null ? "" : c).replace(/\s+/g, " ").trim(); return h || "Column " + (j + 1); }); S.hr = P[k].rn; }
        var used = {}; S.head = S.head.map(function (h) { var b = h, n = 2; while (used[h.toLowerCase()]) h = b + " (" + n++ + ")"; used[h.toLowerCase()] = 1; return h; });
        S.map = S.head.map(function (h) { return T.col(h); });
        for (var q = k + 1; q < P.length; q++) { var r = P[q]; if (r.c.length > S.head.length) { for (var j = S.head.length; j < r.c.length; j++) { var h = "Column " + (j + 1); S.head.push(h); S.map.push(T.col(h)); } } S.row(r.c, r.rn, r.sty); }
      };
      return S;
    }
    function cellsOf(x, ss, ds) {
      var cells = [], sty = null, m, seq = 0, re = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
      while ((m = re.exec(x))) {
        var at = m[1], rp = at.indexOf(' r="'), ix = seq; if (rp >= 0) ix = colIx(at.slice(rp + 4, rp + 12)); seq = ix + 1;
        var tp = at.indexOf(' t="'), t = tp >= 0 ? at.slice(tp + 4, at.indexOf('"', tp + 4)) : "n", inner = m[2] || "", v = "";
        if (t === "inlineStr") v = tText(inner);
        else { var a = inner.indexOf("<v>"), raw = a >= 0 ? inner.slice(a + 3, inner.indexOf("</v>", a)) : ""; if (t === "s") { var si = +raw; v = ss.s[si] === null ? ss.n[si] : ss.s[si] != null ? ss.s[si] : ""; } else if (t === "n" || t === "") { v = raw === "" ? "" : +raw; if (typeof v === "number" && ds.length) { var sp = at.indexOf(' s="'); if (sp >= 0 && ds[+at.slice(sp + 4, at.indexOf('"', sp + 4))]) (sty || (sty = []))[ix] = true; } } else if (t === "b") v = raw === "1" ? "TRUE" : "FALSE"; else if (t === "e") v = ""; else v = unx(raw); }
        cells[ix] = v;
      }
      for (var i = 0; i < cells.length; i++) if (cells[i] === undefined) cells[i] = "";
      return { c: cells, sty: sty };
    }
    var T0 = 0; function prog(done, total, rows) { var t = Date.now(); if (t - T0 < 400) return; T0 = t; self.postMessage({ p: 1, done: done, total: total, rows: rows }); }
    async function readXlsx(f, only) {
      var ents = await zipDir(f), SH = (await sheets(f, ents)).filter(function (s) { return !s.hidden; }); if (!SH.length) throw new Error("No sheets in this Excel file");
      if (only && only.length) SH = SH.filter(function (s) { return only.indexOf(s.name) >= 0; });
      var ss = await shared(f, ents), ds = await dateStyles(f, ents), tot = SH.reduce(function (a, s) { return a + (ents[s.path].us || 0); }, 0) || 1, base = 0, T = Table(tot / 300), OUT = [];
      for (var si = 0; si < SH.length; si++) {
        var sh = SH[si], en = ents[sh.path], S = Sheet(T, si, sh.name); OUT.push(S); var r = await rdr(f, en), s = "", rowNo = 0, got = 0;
        var rowRe = /<row\b([^>]*)>([\s\S]*?)<\/row>|<row\b([^>]*)\/>/g;
        for (;;) {
          var z = await r.read(); if (z.value) { s += z.value; got += z.value.length; }
          var k = s.lastIndexOf("</row>"); if (k >= 0 || z.done) {
            var ch = k >= 0 ? s.slice(0, k + 6) : s; s = k >= 0 ? s.slice(k + 6) : ""; rowRe.lastIndex = 0; var m;
            while ((m = rowRe.exec(ch))) { var ra = m[1] || m[3] || "", rp = ra.indexOf(' r="'), at = rp >= 0 ? parseInt(ra.slice(rp + 4), 10) - 1 : rowNo; rowNo = at; if (m[2] != null) { var cc = cellsOf(m[2], ss, ds); S.row(cc.c, rowNo, cc.sty); } rowNo++; }
            prog(base + got, tot, T.n);
          }
          if (z.done) break;
        }
        if (!S.head) S.flush(); base += en.us || got;
      }
      return { T: T, S: OUT };
    }
    async function readCsv(f) {
      var T = Table(f.size / 120), S = Sheet(T, 0, f.name.replace(/\.\w+$/, "")), r = f.stream().pipeThrough(new TextDecoderStream()).getReader(), s = "", got = 0, rn = 0, SEP = /\.tsv$/i.test(f.name) ? "\t" : null, q = false, cur = "", row = [];
      for (;;) {
        var z = await r.read(); if (z.value) { s += z.value; got += z.value.length; }
        if (!SEP) { var nl = s.indexOf("\n"); if (nl < 0 && !z.done) continue; var l0 = s.slice(0, nl < 0 ? s.length : nl); SEP = l0.split("\t").length > l0.split(",").length ? "\t" : l0.split(";").length > l0.split(",").length ? ";" : l0.split("|").length > l0.split(",").length ? "|" : ","; }
        var L = s.length;
        for (var i = 0; i < L; i++) { var c = s[i]; if (q) { if (c === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; continue; } if (c === '"') q = true; else if (c === SEP) { row.push(cur); cur = ""; } else if (c === "\n") { row.push(cur.replace(/\r$/, "")); cur = ""; if (rn === 0 && row.length) row[0] = String(row[0]).replace(/^\ufeff/, ""); S.row(row, rn++); row = []; } else cur += c; }
        s = ""; prog(got, f.size, T.n);
        if (z.done) { if (cur || row.length) { row.push(cur); S.row(row, rn++); } break; }
      }
      if (!S.head) S.flush();
      return { T: T, S: [S] };
    }
    self.onmessage = function (e) {
      var f = e.data.f, go = /\.(csv|tsv|txt)$/i.test(f.name) ? readCsv(f) : readXlsx(f, e.data.only);
      go.then(function (R) {
        var T = R.T, n = T.n, tr = [];
        T.cols.forEach(function (C) { if (!C.kind) { C.cap = Math.max(C.cap, n); decide(C); } });
        var cols = T.cols.map(function (C) { var a = C.a.slice(0, n); tr.push(a.buffer); return { name: C.name, kind: C.kind, a: a, dict: C.dict, full: C.full, bad: C.bad, badEg: C.badEg, nn: C.nn }; });
        var rn = T.rn.slice(0, n), si = T.si.slice(0, n); tr.push(rn.buffer, si.buffer);
        self.postMessage({ ok: 1, part: { n: n, cols: cols, rn: rn, si: si }, sheets: R.S.map(function (S) { return { name: S.name, head: S.head, rows: S.rows, hr: S.hr }; }) }, tr);
      }, function (err) { self.postMessage({ err: String(err && err.message || err) }); });
    };
    self.GXW_TEST = { sday: sday, snum: snum };
  }
  var GXR = {
    read: function (file, onProg) {
      return new Promise(function (ok, no) {
        var w, url; try { url = URL.createObjectURL(new Blob(["(" + GXW.toString() + ")(self);"], { type: "text/javascript" })); w = new Worker(url); } catch (e) { return no(new Error("This browser can't read big files in the background. Please use Chrome or the latest BI app.")); }
        w.onmessage = function (e) { var d = e.data; if (d.p) { if (onProg) onProg(d.done, d.total, d.rows); return; } w.terminate(); URL.revokeObjectURL(url); if (d.err) no(new Error(d.err)); else ok(d); };
        w.onerror = function (e) { w.terminate(); no(new Error((e && e.message) || "The file reader stopped (the device may be out of memory). Try the file on a computer.")); };
        w.postMessage({ f: file });
      });
    }
  };
