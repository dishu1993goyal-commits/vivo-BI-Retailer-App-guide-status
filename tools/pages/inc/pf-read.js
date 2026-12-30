  // ================= 📤 big payout sheets: read in a worker, piece by piece (a 400 MB Excel never has to fit in memory at once) =================
  // The .xlsx is a zip: only its directory is read first, then the sheet is unzipped and parsed as it streams. Rows become columns of numbers
  // (typed arrays) and short lists of names, so lakhs of rows stay small. Works the same for .csv / .tsv / .txt.
  function PFW(self) {
    "use strict";
    var TD = new TextDecoder("utf-8");
    var u16 = function (b, o) { return b[o] | (b[o + 1] << 8); }, u32 = function (b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }, u64 = function (b, o) { return u32(b, o) + u32(b, o + 4) * 4294967296; };
    function bytes(f, a, z) { return f.slice(a, z).arrayBuffer().then(function (x) { return new Uint8Array(x); }); }
    async function zipDir(f) {
      var n = f.size, tl = Math.min(n, 65557 + 20), T = await bytes(f, n - tl, n), e = -1, i;
      for (i = T.length - 22; i >= 0; i--) if (u32(T, i) === 0x06054b50) { e = i; break; }
      if (e < 0) throw new Error("This isn't an .xlsx file, or it is damaged / still downloading. Save it again from Excel as .xlsx or .csv.");
      var cnt = u16(T, e + 10), csz = u32(T, e + 12), cof = u32(T, e + 16);
      if (cnt === 0xFFFF || csz === 0xFFFFFFFF || cof === 0xFFFFFFFF) {   // zip64 (sheets over 4 GB unzipped)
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
    // shared strings: long digit strings (IMEIs saved as text) are kept as numbers — lakhs of them stay small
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
    async function sheets(f, ents) {
      var wb = ents["xl/workbook.xml"] ? await wholeText(f, ents["xl/workbook.xml"]) : "", rel = ents["xl/_rels/workbook.xml.rels"] ? await wholeText(f, ents["xl/_rels/workbook.xml.rels"]) : "", R = {}, m, out = [];
      var rr = /<Relationship\b[^>]*>/g; while ((m = rr.exec(rel))) { var id = /Id="([^"]+)"/.exec(m[0]), t = /Target="([^"]+)"/.exec(m[0]); if (id && t) R[id[1]] = t[1].replace(/^\/?(xl\/)?/, "xl/"); }
      var sr = /<sheet\b[^>]*>/g; while ((m = sr.exec(wb))) { var nm = /name="([^"]*)"/.exec(m[0]), id2 = /r:id="([^"]+)"/.exec(m[0]), st = /state="(hidden|veryHidden)"/.test(m[0]), pth = id2 && R[id2[1]]; if (nm && pth && ents[pth]) out.push({ name: unx(nm[1]), path: pth, hidden: st }); }
      if (!out.length) Object.keys(ents).filter(function (k) { return /^xl\/worksheets\/sheet\d+\.xml$/.test(k); }).sort().forEach(function (k, i) { out.push({ name: "Sheet" + (i + 1), path: k }); });
      return out;
    }
    var colIx = function (ref) { var n = 0; for (var i = 0; i < ref.length; i++) { var c = ref.charCodeAt(i); if (c < 65 || c > 90) break; n = n * 26 + c - 64; } return n - 1; };

    // ---------- the columns of a payout sheet, found by their titles ----------
    var KEYS = [   // first match wins; one column per key
      ["tot", /^\s*total|total\s*vivo|net\s*payout|payout\s*amount|claim\s*amount|amount\s*payable|total\s*payout/i],
      ["rate", /subvention\s*rate|subv?\.?\s*%|\brate\b|\bsub\s*%/i],
      ["orig", /orig(i?o)?nal|origional|actual\s*transaction|gross\s*(txn|transaction)/i],
      ["txn", /transaction\s*amount|txn\s*amount|loan\s*amount|finance\s*amount|financed\s*amount|invoice\s*amount|sale\s*amount|transaction\s*amt/i],
      ["sub", /subvention|subvension|\bsubv\b/i],
      ["cb", /cash\s*-?back/i],
      ["mf", /machine\s*fee|\bmdr\b|pos\s*fee|terminal\s*fee/i],
      ["pf", /\bpf\b|processing\s*fee/i], ["isv", /\bisv\b/i], ["icb", /\bicb\b/i], ["reb", /rebate|rebeat/i],
      ["act", /activ/i], ["imei", /imei/i], ["partner", /partner|financ(e|ier)\s*(company|name|partner)|\bnbfc\b|^bank(\s*name)?$|lender|^company(\s*name)?$|aggregator/i],
      ["dealer", /dealer\s*(code|no|id)|retailer\s*(code|no|number|id)|store\s*code|shop\s*code|^dealer$|^retailer$/i],
      ["dname", /dealer\s*name|retailer\s*name|store\s*name|shop\s*name/i],
      ["state", /state|branch|region|zone/i], ["model", /model/i], ["mop", /^\s*mop\b|market\s*operating|\bmop\b/i],
      ["month", /month|period|\bcycle\b/i], ["date", /date|time|\bday\b/i],
      ["scheme", /scheme|offer|tenure|plan\b/i], ["sno", /^\s*s\.?\s*no\.?\s*$|^\s*sr\.?\s*no|^\s*#\s*$/i]
    ];
    var NUMK = ["mop", "txn", "orig", "rate", "sub", "cb", "mf", "pf", "isv", "icb", "reb", "tot"], DICK = ["partner", "dealer", "dname", "state", "model", "scheme"];
    function mapHead(H) {
      var M = {}, used = {};
      KEYS.forEach(function (k) { for (var j = 0; j < H.length; j++) { if (used[j]) continue; var h = String(H[j] == null ? "" : H[j]).replace(/\s+/g, " ").trim(); if (h && k[1].test(h)) { if (k[0] === "rate" && /amount|amt/i.test(h)) continue; if (k[0] === "sub" && /rate|%/i.test(h)) continue; if (k[0] === "date" && /month/i.test(h)) continue; if (k[0] === "imei" && /activ|date|time/i.test(h)) continue; M[k[0]] = j; used[j] = 1; return; } } });
      return M;
    }
    function isHead(r) { var t = 0, im = false; for (var j = 0; j < r.length; j++) { var v = r[j]; if (typeof v === "string" && v.trim()) { t++; if (/imei/i.test(v) && v.length < 40) im = true; } } return im && t >= 3; }
    var MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12, january: 1, february: 2, march: 3, april: 4, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12 };
    function pmonth(v) {   // "Nov-26", "November 2026", "2026-11", "11/2026", "202611", an Excel date number → 202611
      if (typeof v === "number") { if (v > 20000 && v < 80000) { var d = new Date(Math.round((v - 25569) * 864e5)); return d.getUTCFullYear() * 100 + d.getUTCMonth() + 1; } if (v >= 200001 && v <= 209912 && v % 100 >= 1 && v % 100 <= 12) return v; return 0; }
      var s = String(v || "").toLowerCase(), m;
      if ((m = /(20\d\d)\s*[-\/._ ]\s*(0?[1-9]|1[0-2])(?!\d)/.exec(s))) return +m[1] * 100 + +m[2];
      if ((m = /(?:^|\D)(0?[1-9]|1[0-2])\s*[-\/._ ]\s*(20\d\d)/.exec(s))) return +m[2] * 100 + +m[1];
      if ((m = /(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)[a-z]*\W{0,3}(20\d\d|\d\d)(?!\d)/.exec(s))) { var y = +m[2]; if (y < 100) y += 2000; return y * 100 + MON[m[1]]; }
      if ((m = /(?:^|\D)(20\d\d)(0[1-9]|1[0-2])(?!\d)/.exec(s))) return +m[1] * 100 + +m[2];
      return 0;
    }
    function pday(v) {   // a date → days since 1970 (0 = none)
      if (typeof v === "number") return v > 20000 && v < 80000 ? Math.floor(v - 25569) : 0;
      var s = String(v || "").trim(), m;
      if ((m = /^(20\d\d)[-\/.](\d{1,2})[-\/.](\d{1,2})/.exec(s))) return Math.floor(Date.UTC(+m[1], m[2] - 1, +m[3]) / 864e5);
      if ((m = /^(\d{1,2})[-\/.](\d{1,2})[-\/.](20\d\d|\d\d)/.exec(s))) { var y = +m[3]; if (y < 100) y += 2000; return Math.floor(Date.UTC(y, m[2] - 1, +m[1]) / 864e5); }   // Indian order: day first
      if ((m = /^(\d{1,2})[- ]([a-z]{3,9})[- ,]*(20\d\d|\d\d)/i.exec(s)) && MON[m[2].toLowerCase()]) { var y2 = +m[3]; if (y2 < 100) y2 += 2000; return Math.floor(Date.UTC(y2, MON[m[2].toLowerCase()] - 1, +m[1]) / 864e5); }
      return 0;
    }
    function actOf(v) { if (v == null || v === "" || v === false) return 0; if (v === true) return -1; var d = pday(v); if (d) return d; var s = String(v).trim().toLowerCase(); if (/^(n|no|not\s*activated|inactive|pending|na|n\/a|-|0)$/.test(s)) return 0; if (/^(y|yes|activated|active|done|1)$/.test(s)) return -1; return 0; }
    function num(v) { if (typeof v === "number") return v; if (v == null) return NaN; var s = String(v).replace(/[₹,\s]|rs\.?|inr/gi, ""); if (s === "" || s === "-") return NaN; if (/^\(.*\)$/.test(s)) s = "-" + s.slice(1, -1); var n = parseFloat(s); return isNaN(n) ? NaN : n; }
    function rate(v) { if (v == null || v === "") return NaN; var pc = typeof v === "string" && v.indexOf("%") >= 0, n = num(String(v).replace("%", "")); if (isNaN(n)) return NaN; return pc || n > 1 ? n / 100 : n; }
    function imeiOf(v) { if (typeof v === "number") return v >= 1e13 && v < 1e17 ? Math.round(v) : v > 0 ? -1 : 0; var s = String(v == null ? "" : v).replace(/^'|\s/g, ""); if (!s) return 0; if (/^\d{14,17}$/.test(s)) return +s; if (/^\d+(\.\d+)?e\+?\d+$/i.test(s)) return -2; var d = s.replace(/\D/g, ""); return d.length === 15 && d.length >= s.length - 3 ? +d : -1; }

    // ---------- the rows of one file → columns ----------
    function Out(est) {
      var cap = Math.max(4096, Math.ceil(est || 0)), O = { n: 0, cap: cap, im: new Float64Array(cap), sh: new Uint16Array(cap), rn: new Uint32Array(cap), mon: new Int32Array(cap), day: new Int32Array(cap), act: new Int32Array(cap), bad: new Uint8Array(cap), N: {}, D: {}, dict: {}, dmap: {}, badEg: [] };
      NUMK.forEach(function (k) { O.N[k] = null; }); DICK.forEach(function (k) { O.D[k] = null; O.dict[k] = [""]; O.dmap[k] = new Map([["", 0]]); });
      O.grow = function (want) { if (want <= O.cap) return; var c = Math.ceil(Math.max(want, O.cap * 1.3)), re = function (a) { if (!a) return a; var b = new a.constructor(c); b.set(a); return b; }; ["im", "sh", "rn", "mon", "day", "act", "bad"].forEach(function (k) { O[k] = re(O[k]); }); NUMK.forEach(function (k) { O.N[k] = re(O.N[k]); }); DICK.forEach(function (k) { O.D[k] = re(O.D[k]); }); O.cap = c; };
      O.need = function (M) { NUMK.forEach(function (k) { if (M[k] != null && !O.N[k]) { O.N[k] = new Float32Array(O.cap).fill(NaN); } }); DICK.forEach(function (k) { if (M[k] != null && !O.D[k]) O.D[k] = k === "dealer" || k === "dname" ? new Uint32Array(O.cap) : new Uint16Array(O.cap); }); };
      O.code = function (k, v) { var s = v == null ? "" : String(v).replace(/\s+/g, " ").trim(), m = O.dmap[k], c = m.get(s); if (c === undefined) { c = O.dict[k].length; if (k !== "dealer" && k !== "dname" && c >= 65000) return 65000; O.dict[k].push(s); m.set(s, c); } return c; };
      return O;
    }
    function Sheet(O, si, name, est) {   // header found → every next row is a payout line
      var S = { name: name, head: null, M: null, pre: [], rows: 0, noImei: 0, noImeiAmt: 0, foot: null, stat: null, hr: -1, skipped: 0, est: est };
      S.row = function (r, rn) {
        if (!S.head) { if (isHead(r)) { S.head = r.map(function (c) { return String(c == null ? "" : c).replace(/\s+/g, " ").trim(); }); S.M = mapHead(S.head); S.hr = rn; O.need(S.M); S.stat = S.head.map(function () { return { f: 0, nn: 0, sum: 0, mn: Infinity, mx: -Infinity, ex: [] }; }); return; } if (S.pre.length < 40) S.pre.push(r); if (rn > 60) return false; return; }
        var M = S.M, e = false; for (var j = 0; j < r.length; j++) if (r[j] !== "" && r[j] != null) { e = true; break; } if (!e) return;
        var im = M.imei != null ? imeiOf(r[M.imei]) : 0;
        if (!im) { S.noImei++; var tv = M.tot != null ? num(r[M.tot]) : NaN; if (!isNaN(tv)) S.noImeiAmt += tv; var first = String(r.filter(function (x) { return x !== ""; })[0] || ""); if (/total/i.test(first) || (M.partner != null && !r[M.partner] && !isNaN(tv))) S.foot = r; return; }
        var i = O.n; O.grow(i + 1); O.n++; S.rows++;
        if (im < 0) { O.bad[i] = im === -2 ? 2 : 1; O.im[i] = 0; if (O.badEg.length < 300) O.badEg.push([name, rn + 1, String(r[M.imei])]); } else { O.im[i] = im; var sm = String(im); if (sm.length !== 15) O.bad[i] = 3; }
        O.sh[i] = si; O.rn[i] = rn + 1;
        for (var k = 0; k < NUMK.length; k++) { var nk = NUMK[k], c = M[nk]; if (c != null) O.N[nk][i] = nk === "rate" ? rate(r[c]) : num(r[c]); }
        for (k = 0; k < DICK.length; k++) { var dk = DICK[k], c2 = M[dk]; if (c2 != null) O.D[dk][i] = O.code(dk, r[c2]); }
        if (M.act != null) O.act[i] = actOf(r[M.act]);   // activation date (days since 1970) · -1 activated, date not given · 0 not activated
        if (M.month != null) O.mon[i] = pmonth(r[M.month]); if (M.date != null) { var dd = pday(r[M.date]); O.day[i] = dd; if (!O.mon[i] && dd) { var D = new Date(dd * 864e5); O.mon[i] = D.getUTCFullYear() * 100 + D.getUTCMonth() + 1; } }
        for (j = 0; j < S.head.length; j++) { var v = r[j], st = S.stat[j]; if (v === "" || v == null) continue; st.f++; var nv = typeof v === "number" ? v : num(v); if (!isNaN(nv)) { st.nn++; st.sum += nv; if (nv < st.mn) st.mn = nv; if (nv > st.mx) st.mx = nv; } else if (st.ex.length < 6 && st.ex.indexOf(String(v)) < 0) st.ex.push(String(v).slice(0, 40)); }
      };
      return S;
    }
    function cellsOf(x, ss) {
      var cells = [], m, seq = 0, re = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
      while ((m = re.exec(x))) {
        var at = m[1], rp = at.indexOf(' r="'), ix = seq; if (rp >= 0) ix = colIx(at.slice(rp + 4, rp + 12)); seq = ix + 1;
        var tp = at.indexOf(' t="'), t = tp >= 0 ? at.slice(tp + 4, at.indexOf('"', tp + 4)) : "n", inner = m[2] || "", v = "";
        if (t === "inlineStr") v = tText(inner);
        else { var a = inner.indexOf("<v>"), raw = a >= 0 ? inner.slice(a + 3, inner.indexOf("</v>", a)) : ""; if (t === "s") { var si = +raw; v = ss.s[si] === null ? ss.n[si] : ss.s[si] != null ? ss.s[si] : ""; } else if (t === "n" || t === "") v = raw === "" ? "" : +raw; else if (t === "b") v = raw === "1"; else v = unx(raw); }
        cells[ix] = v;
      }
      for (var i = 0; i < cells.length; i++) if (cells[i] === undefined) cells[i] = "";
      return cells;
    }
    var T0 = 0; function prog(done, total, rows) { var t = Date.now(); if (t - T0 < 400) return; T0 = t; self.postMessage({ p: 1, done: done, total: total, rows: rows }); }
    async function readXlsx(f) {
      var ents = await zipDir(f), SH = await sheets(f, ents); if (!SH.length) throw new Error("No sheets in this Excel file");
      var ss = await shared(f, ents), tot = SH.reduce(function (a, s) { return a + (ents[s.path].us || 0); }, 0) || 1, base = 0, O = Out(tot / 520), OUT = [];
      for (var si = 0; si < SH.length; si++) {
        var sh = SH[si], en = ents[sh.path], S = Sheet(O, si, sh.name, (en.us || 0) / 520); OUT.push(S); var r = await rdr(f, en), s = "", rowNo = 0, got = 0, stop = false;
        var rowRe = /<row\b([^>]*)>([\s\S]*?)<\/row>|<row\b([^>]*)\/>/g;
        for (;;) {
          var z = await r.read(); if (z.value) { s += z.value; got += z.value.length; }
          var k = s.lastIndexOf("</row>"); if (k >= 0 || z.done) {
            var ch = k >= 0 ? s.slice(0, k + 6) : s; s = k >= 0 ? s.slice(k + 6) : ""; rowRe.lastIndex = 0; var m;
            while ((m = rowRe.exec(ch))) { var ra = m[1] || m[3] || "", rp = ra.indexOf(' r="'), at = rp >= 0 ? parseInt(ra.slice(rp + 4), 10) - 1 : rowNo; rowNo = at; if (m[2] != null && S.row(cellsOf(m[2], ss), rowNo) === false) { stop = true; break; } rowNo++; }
            prog(base + got, tot, O.n);
          }
          if (z.done || stop) { if (stop) try { r.cancel(); } catch (e) { } break; }
        }
        base += en.us || got;
      }
      return { O: O, S: OUT };
    }
    async function readCsv(f) {
      var O = Out(f.size / 160), S = Sheet(O, 0, f.name, f.size / 160), r = f.stream().pipeThrough(new TextDecoderStream()).getReader(), s = "", got = 0, rn = 0, SEP = /\.tsv$/i.test(f.name) ? "\t" : null, q = false, cur = "", row = [];
      var cell = function (x) { return /^-?\d+(\.\d+)?$/.test(x) && x.length < 16 && !/^0\d/.test(x) ? +x : x; };
      for (;;) {
        var z = await r.read(); if (z.value) { s += z.value; got += z.value.length * 1; }
        if (!SEP) { var nl = s.indexOf("\n"); if (nl < 0 && !z.done) continue; var l0 = s.slice(0, nl < 0 ? s.length : nl); SEP = l0.split("\t").length > l0.split(",").length ? "\t" : l0.split(";").length > l0.split(",").length ? ";" : ","; }
        var L = s.length, i = 0, stop = false;
        for (; i < L; i++) {   // quotes may hold commas and new lines
          var c = s[i];
          if (q) { if (c === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; continue; }
          if (c === '"') q = true; else if (c === SEP) { row.push(cell(cur)); cur = ""; } else if (c === "\n") { row.push(cell(cur.replace(/\r$/, ""))); cur = ""; if (S.row(row, rn++) === false) { stop = true; break; } row = []; } else cur += c;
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
        var O = R.O, n = O.n, cut = function (a) { return a ? a.slice(0, n) : null; }, P = { n: n, im: cut(O.im), sh: cut(O.sh), rn: cut(O.rn), mon: cut(O.mon), day: cut(O.day), act: cut(O.act), bad: cut(O.bad), N: {}, D: {}, dict: O.dict, badEg: O.badEg };
        NUMK.forEach(function (k) { P.N[k] = cut(O.N[k]); }); DICK.forEach(function (k) { P.D[k] = cut(O.D[k]); if (!P.D[k]) P.dict[k] = [""]; });
        var sheetsOut = R.S.map(function (S) { return { name: S.name, head: S.head, M: S.M, pre: S.pre.slice(-6), rows: S.rows, noImei: S.noImei, noImeiAmt: S.noImeiAmt, foot: S.foot, stat: S.stat && S.stat.map(function (x) { return { f: x.f, nn: x.nn, sum: x.sum, mn: isFinite(x.mn) ? x.mn : null, mx: isFinite(x.mx) ? x.mx : null, ex: x.ex }; }), hr: S.hr, mon: pmonth(S.name) || pmonth(f.name) }; });
        var tr = [P.im.buffer, P.sh.buffer, P.rn.buffer, P.mon.buffer, P.day.buffer, P.act.buffer, P.bad.buffer]; NUMK.forEach(function (k) { if (P.N[k]) tr.push(P.N[k].buffer); }); DICK.forEach(function (k) { if (P.D[k]) tr.push(P.D[k].buffer); });
        self.postMessage({ ok: 1, part: P, sheets: sheetsOut }, tr);
      }, function (err) { self.postMessage({ err: String(err && err.message || err) }); });
    };
    self.PFW_TEST = { actOf: actOf, pmonth: pmonth, pday: pday, mapHead: mapHead, imeiOf: imeiOf, rate: rate, num: num };
  }
  var PFR = {
    read: function (file, onProg) {   // → Promise({ part, sheets })
      return new Promise(function (ok, no) {
        var w, url; try { url = URL.createObjectURL(new Blob(["(" + PFW.toString() + ")(self);"], { type: "text/javascript" })); w = new Worker(url); } catch (e) { return no(new Error("This browser can't read big files in the background. Please use Chrome or the latest BI app.")); }
        w.onmessage = function (e) { var d = e.data; if (d.p) { if (onProg) onProg(d.done, d.total, d.rows); return; } w.terminate(); URL.revokeObjectURL(url); if (d.err) no(new Error(d.err)); else ok(d); };
        w.onerror = function (e) { w.terminate(); no(new Error((e && e.message) || "The file reader stopped (the device may be out of memory). Try the file on a computer.")); };
        w.postMessage({ f: file });
      });
    }
  };
