/* 🀄 Mandarin Bridge — a Chinese Excel / Word / PowerPoint file in English, translated inside the file itself, so colours, column widths,
   formulas, charts and pictures stay as they are.
   MBFILE.open(buffer, name, JSZip) → { kind, zip, name, zh:[each Chinese text once], n, info }
   MBFILE.save(doc, map, { both })  → { data:Uint8Array, name, done, left:[…], warn:[…] }      map: { "中文": "English" }
   Excel keeps working after the change: sheet names and every reference to them, table headers, text inside formulas (COUNTIF(A:A,"已激活")),
   drop-down lists, chart labels and pivot field names are all changed with the same words. */
(function (root) {
  "use strict";
  var ZH = /[\u3400-\u9fff\uf900-\ufaff]/, has = function (s) { return ZH.test(String(s || "")); };
  var un = function (s) { return String(s).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#x([0-9a-f]+);/gi, function (m, h) { return String.fromCodePoint(parseInt(h, 16)); }).replace(/&#(\d+);/g, function (m, d) { return String.fromCodePoint(+d); }).replace(/&amp;/g, "&"); };
  var en = function (s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }, enA = function (s) { return en(s).replace(/"/g, "&quot;"); };
  var key = function (s) { return String(s).replace(/\r\n?/g, "\n").trim(); };
  var KIND = { xlsx: "xlsx", xlsm: "xlsx", xltx: "xlsx", docx: "docx", docm: "docx", dotx: "docx", pptx: "pptx", pptm: "pptx", potx: "pptx" };

  // ---------- paragraphs of Word (w:) and PowerPoint / charts / drawings (a:): text pieces with their place in the file
  function paras(x, ns) {
    var re = new RegExp("<(\\/?)" + ns + ":(p|r|rPr|t|br|tab|cr)(?=[\\s/>])([^>]*?)(\\/?)>", "g"), m, st = [], out = [], run = null, rp = -1;
    while ((m = re.exec(x))) {
      var close = m[1] === "/", tag = m[2], self = m[4] === "/";
      if (tag === "p") { if (!close && !self) st.push({ t: [], at: m.index }); else if (close && st.length) { var P = st.pop(); if (P.t.length) out.push(P); } run = null; }
      else if (tag === "r") { run = close || self ? null : { pr: "" }; }
      else if (tag === "rPr") { if (!close && !self) rp = m.index; else if (close && run && rp >= 0) { run.pr = x.slice(rp, m.index); rp = -1; } else if (self && run) run.pr = m[0]; }
      else if (tag === "t" && !close && !self && st.length) { var s = re.lastIndex, e = x.indexOf("</" + ns + ":t>", s); if (e < 0) break; st[st.length - 1].t.push({ s: s, e: e, o: m.index, tag: m[0], v: un(x.slice(s, e)), pr: run ? run.pr : "" }); re.lastIndex = e; }
      else if ((tag === "br" || tag === "tab" || tag === "cr") && !close && st.length && st[st.length - 1].t.length) st[st.length - 1].t.push({ sep: tag === "tab" ? "\t" : "\n" });
    }
    return out;
  }
  // one paragraph → pieces between line breaks / tabs; a piece can be made of several runs
  function pieces(P) { var L = [], c = []; P.t.forEach(function (t) { if (t.sep) { if (c.length) L.push(c); c = []; } else c.push(t); }); if (c.length) L.push(c); return L.map(function (r) { return { r: r, v: r.map(function (t) { return t.v; }).join("") }; }).filter(function (p) { return has(p.v); }); }
  function putParas(x, ns, T) {
    var E = [], n = 0; paras(x, ns).forEach(function (P) { pieces(P).forEach(function (p) {
      var v = T(p.v); if (v == null) return; n++;
      var by = {}; p.r.forEach(function (t, i) { by[t.pr] = (by[t.pr] || 0) + t.v.length; }); var best = p.r[0], bn = -1; p.r.forEach(function (t) { if (has(t.v) && by[t.pr] > bn) { bn = by[t.pr]; best = t; } });   // the look of most of the sentence
      var lead = /^\s*/.exec(p.v)[0], trail = /\s*$/.exec(p.v)[0];
      p.r.forEach(function (t) { E.push([t.s, t.e, t === best ? en(lead + v + trail) : ""]); if (ns === "w" && t === best && !/xml:space/.test(t.tag)) E.push([t.o, t.s, '<w:t xml:space="preserve">']); });
    }); });
    E.sort(function (a, b) { return b[0] - a[0]; }); E.forEach(function (e) { x = x.slice(0, e[0]) + e[2] + x.slice(e[1]); }); return { x: x, n: n };
  }

  // ---------- Excel
  var SI = /<si(?:\s[^>]*)?>[\s\S]*?<\/si>|<si\/>/g, IS = /<is(?:\s[^>]*)?>([\s\S]*?)<\/is>/g;
  function siText(si) { var s = si.replace(/<rPh[\s\S]*?<\/rPh>/g, ""); return (s.match(/<t(?:\s[^>]*)?>[\s\S]*?<\/t>/g) || []).map(function (t) { return un(t.replace(/^<t[^>]*>|<\/t>$/g, "")); }).join(""); }
  function siPut(si, v) {   // keeps the format of the first formatted part
    var s = si.replace(/<rPh[\s\S]*?<\/rPh>/g, "").replace(/<phoneticPr[^>]*\/>/g, ""), first = true;
    return s.replace(/<t(?:\s[^>]*)?>[\s\S]*?<\/t>|<t\/>/g, function () { if (first) { first = false; return '<t xml:space="preserve">' + en(v) + "</t>"; } return "<t></t>"; });
  }
  var strs = function (f) { var L = []; un(f).replace(/"((?:[^"]|"")*)"/g, function (m, a) { L.push(a.replace(/""/g, '"')); return m; }); return L; };
  function sheetNm(v, used) { var b = String(v).replace(/[\[\]:*?/\\]/g, " ").replace(/^'+|'+$/g, "").replace(/\s+/g, " ").trim().slice(0, 31) || "Sheet", n = b, i = 2; while (used[n.toLowerCase()]) { var s = " " + i++; n = b.slice(0, 31 - s.length) + s; } used[n.toLowerCase()] = 1; return n; }

  function open(buf, name, JSZip) {
    var ext = (/\.([a-z]+)$/i.exec(name || "") || [])[1] || "", kind = KIND[ext.toLowerCase()]; if (!kind) return Promise.reject(new Error("This tool changes .xlsx, .docx and .pptx files"));
    return (JSZip || root.JSZip).loadAsync(buf).then(function (zip) {
      var D = { kind: kind, zip: zip, name: name, x: {}, zh: [], n: 0, info: "" }, names = Object.keys(zip.files).filter(function (n) { return /\.xml$/.test(n) && want(kind, n); });
      if (!Object.keys(zip.files).some(function (n) { return n === "[Content_Types].xml"; })) throw new Error("This file is protected or damaged and can't be read");
      return Promise.all(names.map(function (n) { return zip.file(n).async("string").then(function (s) { D.x[n] = s; }); })).then(function () { collect(D); return D; });
    }, function () { throw new Error("This file is password-protected or damaged, so it can't be read here"); });
  }
  function want(k, n) {
    if (k === "docx") return /^word\/(document|header\d*|footer\d*|footnotes|endnotes|comments)\.xml$/.test(n) || /^word\/(charts\/chart|diagrams\/data)\d*\.xml$/.test(n);
    if (k === "pptx") return /^ppt\/(slides\/slide|notesSlides\/notesSlide|charts\/chart|diagrams\/data)\d+\.xml$/.test(n);
    return /^xl\/(workbook|sharedStrings)\.xml$/.test(n) || /^xl\/(worksheets\/sheet|tables\/table|drawings\/drawing|charts\/chart|comments|pivotCache\/pivotCacheDefinition|pivotTables\/pivotTable|chartsheets\/sheet)\d+\.xml$/.test(n) || /^xl\/threadedComments\//.test(n) || /^xl\/comments\/comment\d+\.xml$/.test(n);
  }
  function collect(D) {
    var seen = {}, add = function (s) { var k = key(s); if (!has(k)) return; D.n++; if (!seen[k]) { seen[k] = 1; D.zh.push(k); } };
    Object.keys(D.x).forEach(function (n) {
      var x = D.x[n]; if (D.kind === "docx") return /charts|diagrams/.test(n) ? (paras(x, "a").forEach(function (P) { pieces(P).forEach(function (p) { add(p.v); }); }), cv(x, add)) : paras(x, "w").forEach(function (P) { pieces(P).forEach(function (p) { add(p.v); }); });
      if (D.kind === "pptx") { paras(x, "a").forEach(function (P) { pieces(P).forEach(function (p) { add(p.v); }); }); if (/charts/.test(n)) cv(x, add); return; }
      if (/sharedStrings/.test(n)) { (x.match(SI) || []).forEach(function (s) { add(siText(s)); }); return; }
      if (/workbook/.test(n)) { x.replace(/<sheet\s[^>]*?name="([^"]*)"/g, function (m, a) { add(un(a)); }); return; }
      if (/worksheets/.test(n)) { x.replace(IS, function (m, a) { add(siText(a)); }); x.replace(/<c\s[^>]*t="str"[^>]*>(?:<f[^>]*>[\s\S]*?<\/f>|<f[^>]*\/>)?<v>([^<]*)<\/v>/g, function (m, a) { add(un(a)); }); x.replace(/<formula1>([^<]*)<\/formula1>/g, function (m, f) { var q = un(f); if (/^"/.test(q)) q.replace(/^"|"$/g, "").split(",").forEach(add); }); x.replace(/<f(?:\s[^>]*)?>([^<]*)<\/f>/g, function (m, f) { if (has(un(f))) strs(f).forEach(function (s) { add(s.replace(/^[*?]+|[*?]+$/g, "")); }); }); return; }
      if (/tables/.test(n) && !/pivot/i.test(n)) { x.replace(/<tableColumn\s[^>]*?name="([^"]*)"/g, function (m, a) { add(un(a).replace(/_x000a_/gi, "\n")); }); return; }
      if (/pivotCache/.test(n)) { x.replace(/<cacheField\s[^>]*?name="([^"]*)"/g, function (m, a) { add(un(a)); }).replace(/<s\s[^>]*?v="([^"]*)"/g, function (m, a) { add(un(a)); }); return; }
      if (/pivotTables/.test(n)) { x.replace(/<dataField\s[^>]*?name="([^"]*)"|(?:rowHeader|colHeader|grandTotal|data)Caption="([^"]*)"/g, function (m, a, b) { add(un(a || b || "")); }); return; }
      if (/omments/.test(n)) { x.replace(/<text>([\s\S]*?)<\/text>/g, function (m, a) { if (/<t[ >]/.test(a)) add(siText(a)); else add(un(a)); }); return; }
      paras(x, "a").forEach(function (P) { pieces(P).forEach(function (p) { add(p.v); }); }); if (/charts/.test(n)) cv(x, add);
    });
    var sh = Object.keys(D.x).filter(function (n) { return /worksheets\/sheet/.test(n); }).length, sl = Object.keys(D.x).filter(function (n) { return /slides\/slide/.test(n); }).length; D.info = D.kind === "xlsx" ? sh + " sheet" + (sh === 1 ? "" : "s") : D.kind === "pptx" ? sl + " slide" + (sl === 1 ? "" : "s") : "Word document";
  }
  function cv(x, add) { x.replace(/<(c:)?strCache>[\s\S]*?<\/(?:c:)?strCache>/g, function (m) { m.replace(/<(?:c:)?v>([^<]*)<\/(?:c:)?v>/g, function (q, a) { add(un(a)); }); return m; }); }

  function caches(x, T) { return x.replace(/<(?:c:)?strCache>[\s\S]*?<\/(?:c:)?strCache>/g, function (m) { return m.replace(/(<(?:c:)?v>)([^<]*)(<\/(?:c:)?v>)/g, function (q, p, a, z) { var v = T(un(a)); return v == null ? q : p + en(v) + z; }); }); }
  function save(D, map, o) {
    o = o || {}; var left = {}, done = 0, warn = [], M = {}; Object.keys(map).forEach(function (k) { M[key(k)] = map[k]; });
    var T = function (s) { var k = key(s); if (!has(k)) return null; var v = M[k]; if (v == null || !String(v).trim()) { left[k] = 1; return null; } done++; return o.both ? v + " " + k : String(v); };
    var X = {}; Object.keys(D.x).forEach(function (n) { X[n] = D.x[n]; });
    var a = function (n) { X[n] = /slides\/slide/.test(n) ? slide(X[n], T) : putParas(X[n], "a", T).x; if (/charts/.test(n)) X[n] = caches(X[n], T); };
    if (D.kind === "docx") Object.keys(X).forEach(function (n) { if (/charts|diagrams/.test(n)) a(n); else X[n] = putParas(X[n], "w", T).x; });
    else if (D.kind === "pptx") Object.keys(X).forEach(a); else excel(D, X, T, warn);
    Object.keys(X).forEach(function (n) { if (X[n] !== D.x[n]) D.zip.file(n, X[n]); });
    var nm = String(D.name).replace(/\.(\w+)$/, "") + " (English)." + (/\.(\w+)$/.exec(D.name) || [0, D.kind])[1];
    var base = nm.replace(/ \(English\)\.\w+$/, ""), tn = M[key(base)]; if (tn && has(base)) nm = String(tn).replace(/[\\/:*?"<>|&#']+/g, " ").trim() + " (English)" + nm.slice(nm.lastIndexOf("."));
    return D.zip.generateAsync({ type: "uint8array", compression: "DEFLATE", compressionOptions: { level: 6 } }).then(function (u) { Object.keys(X).forEach(function (n) { if (X[n] !== D.x[n]) D.zip.file(n, D.x[n]); }); return { data: u, name: nm, done: done, left: Object.keys(left), warn: warn }; });
  }
  // English is longer than Chinese: a slide's text box gets a smaller text scale when it needs more room
  var wide = function (s) { var n = 0; for (var i = 0; i < s.length; i++) n += ZH.test(s[i]) ? 1 : 0.5; return n; }, txtOf = function (x) { return paras(x, "a").map(function (P) { return P.t.map(function (t) { return t.v || ""; }).join(""); }).join(" "); };
  function slide(x, T) {
    x = x.replace(/<p:txBody>[\s\S]*?<\/p:txBody>/g, function (b) {
      var r = putParas(b, "a", T); if (!r.n) return b; var k = wide(txtOf(r.x)) / Math.max(1, wide(txtOf(b))); if (k <= 1.2) return r.x;
      var old = (/<a:normAutofit[^>]*fontScale="(\d+)"/.exec(r.x) || [])[1], sc = Math.round(Math.max(0.55, Math.min(1, Math.sqrt(1.15 / k))) * (old ? +old / 100000 : 1) * 100) * 1000, fit = '<a:normAutofit fontScale="' + sc + '"' + (sc < 80000 ? ' lnSpcReduction="10000"' : "") + "/>";
      return r.x.replace(/<a:bodyPr([^>]*?)\/>|<a:bodyPr([^>]*?)>([\s\S]*?)<\/a:bodyPr>/, function (m, a1, a2, inn) { inn = (inn || "").replace(/<a:(?:noAutofit|spAutoFit|normAutofit)[^>]*\/>/g, ""); var i = inn.search(/<a:(?:scene3d|sp3d|flatTx|extLst)/); return "<a:bodyPr" + (a1 != null ? a1 : a2) + ">" + (i < 0 ? inn + fit : inn.slice(0, i) + fit + inn.slice(i)) + "</a:bodyPr>"; });
    });
    return putParas(x, "a", T).x;   // tables, charts and anything else on the slide
  }
  function excel(D, X, T, warn) {
    var N = Object.keys(X), wb = "xl/workbook.xml", used = {}, re = {};
    // sheet names (unique, max 31) — and every place that mentions them
    if (X[wb]) { X[wb].replace(/<sheet\s[^>]*?name="([^"]*)"/g, function (m, a) { var q = un(a); if (!has(q)) used[q.toLowerCase()] = 1; }); X[wb] = X[wb].replace(/(<sheet\s[^>]*?name=")([^"]*)(")/g, function (m, p, a, z) { var q = un(a), v = T(q); if (v == null) return m; var nn = sheetNm(v, used); re[q] = nn; return p + enA(nn) + z; }); }
    var RK = Object.keys(re).sort(function (p, q) { return q.length - p.length; });
    var refs = function (f) { RK.forEach(function (k) { var q = k.replace(/'/g, "''"), nq = "'" + re[k].replace(/'/g, "''") + "'"; f = f.split("'" + q + "'!").join(nq + "!"); f = f.replace(new RegExp("(^|[^\\w\\u3400-\\u9fff'\\]])" + k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "!", "g"), function (m, a) { return a + nq + "!"; }); }); return f; };
    // table headers: Excel needs the header cell and the table's own list to be the same and unique
    var HD = {}, TC = {}; N.filter(function (n) { return /xl\/tables\/table/.test(n); }).forEach(function (n) {
      var seen = {}, map = {}; X[n].replace(/<tableColumn\s[^>]*?name="([^"]*)"/g, function (m, a) { var q = un(a); if (!has(q)) seen[q.toLowerCase()] = 1; });
      X[n] = X[n].replace(/(<tableColumn\s[^>]*?name=")([^"]*)(")/g, function (m, p, a, z) { var q = un(a), v = T(q.replace(/_x000a_/gi, "\n")); if (v == null) return m; var b = v, i = 2; while (seen[b.toLowerCase()]) b = v + " " + i++; seen[b.toLowerCase()] = 1; map[q] = b; return p + enA(b).replace(/\n/g, "_x000a_") + z; });
      var tn = (/displayName="([^"]*)"/.exec(X[n]) || [])[1]; TC[n] = map; HD[n] = { ref: (/<table\s[^>]*?ref="([A-Z]+)(\d+):/.exec(X[n]) || []).slice(1), cols: [] }; if (tn) HD[n].tn = tn;
      var cs = []; D.x[n].replace(/<tableColumn\s[^>]*?name="([^"]*)"/g, function (m, a) { cs.push(map[un(a)] || null); }); HD[n].cols = cs;
    });
    var cols = {}; Object.keys(TC).forEach(function (n) { Object.keys(TC[n]).forEach(function (k) { cols[k] = TC[n][k]; }); });
    var CK = Object.keys(cols).sort(function (p, q) { return q.length - p.length; }), part = 0;
    var fx = function (raw) {   // a formula: sheet names, [table columns], "text"
      var f = un(raw); if (!has(f)) return raw; var P = f.split(/("(?:[^"]|"")*")/);
      return en(P.map(function (s, i) {
        if (i % 2) { var q = s.slice(1, -1).replace(/""/g, '"'); if (!has(q)) return s; var m = /^([*?]*)([\s\S]*?)([*?]*)$/.exec(q), v = T(m[2]); if (v == null) return s; if (m[1] || m[3]) part++; return '"' + (m[1] + v + m[3]).replace(/"/g, '""') + '"'; }
        s = refs(s); CK.forEach(function (k) { if (s.indexOf(k) >= 0) s = s.split("[" + k + "]").join("[" + cols[k] + "]").split("[@" + k + "]").join("[@" + (/[^\w]/.test(cols[k]) ? "[" + cols[k] + "]" : cols[k]) + "]"); }); return s;
      }).join(""));
    };
    if (X["xl/sharedStrings.xml"]) X["xl/sharedStrings.xml"] = X["xl/sharedStrings.xml"].replace(SI, function (si) { var v = T(siText(si)); return v == null ? si : siPut(si, v); });
    if (X[wb]) X[wb] = X[wb].replace(/(<definedName\b[^>]*>)([^<]*)(<\/definedName>)/g, function (m, p, f, z) { return p + fx(f) + z; });
    N.forEach(function (n) {
      if (/worksheets\/sheet/.test(n)) {
        var x = X[n].replace(/(<f(?:\s[^>]*)?>)([^<]*)(<\/f>)/g, function (m, p, f, z) { return p + fx(f) + z; }).replace(IS, function (m, q) { var v = T(siText(q)); return v == null ? m : "<is>" + siPut(q, v) + "</is>"; });
        x = x.replace(/(<c\s[^>]*t="str"[^>]*>(?:<f[^>]*>[\s\S]*?<\/f>|<f[^>]*\/>)?<v>)([^<]*)(<\/v>)/g, function (m, p, q, z) { var v = T(un(q)); return v == null ? m : p + en(v) + z; });
        x = x.replace(/<(formula[12]?)>([^<]*)<\/\1>/g, function (m, t, f) { var q = un(f); if (!has(q)) return m; if (/^"[^"]*"$/.test(q)) return "<" + t + ">" + en('"' + q.slice(1, -1).split(",").map(function (s) { var v = T(s); return v == null ? s : v.replace(/,/g, " "); }).join(",") + '"') + "</" + t + ">"; return "<" + t + ">" + fx(f) + "</" + t + ">"; });
        x = x.replace(/(<hyperlink\s[^>]*?location=")([^"]*)(")/g, function (m, p, f, z) { return p + enA(refs(un(f))) + z; });
        Object.keys(HD).forEach(function (t) { var h = HD[t]; if (!h.cols.some(Boolean) || !h.ref.length || h.sheet) return; if (!sheetHasTable(D, n, t)) return; h.sheet = n; var c0 = colN(h.ref[0]); h.cols.forEach(function (v, i) { if (!v) return; var ref = colL(c0 + i) + h.ref[1]; x = x.replace(new RegExp('<c r="' + ref + '"([^>]*?)(?:/>|>[\\s\\S]*?</c>)'), function (m, at) { return '<c r="' + ref + '"' + at.replace(/\s+t="[^"]*"/, "").replace(/\/$/, "") + ' t="inlineStr"><is><t xml:space="preserve">' + en(v) + "</t></is></c>"; }); }); });
        X[n] = x; return;
      }
      if (/charts\/chart|chartsheets/.test(n)) { var r = putParas(X[n], "a", T); X[n] = caches(r.x.replace(/(<(?:c:)?f>)([^<]*)(<\/(?:c:)?f>)/g, function (m, p, f, z) { return p + en(refs(un(f))) + z; }), T); return; }
      if (/drawings/.test(n)) { X[n] = putParas(X[n], "a", T).x; return; }
      if (/tables\/table/.test(n) && !/pivot/i.test(n)) { X[n] = X[n].replace(/(<(?:calculatedColumnFormula|totalsRowFormula)[^>]*>)([^<]*)(<\/)/g, function (m, p, f, z) { return p + fx(f) + z; }); return; }
      if (/pivotCache/.test(n)) { X[n] = X[n].replace(/(<cacheField\s[^>]*?name=")([^"]*)(")/g, function (m, p, a, z) { var v = T(un(a)); return v == null ? m : p + enA(v) + z; }).replace(/(<s\s[^>]*?v=")([^"]*)(")/g, function (m, p, a, z) { var v = T(un(a)); return v == null ? m : p + enA(v) + z; }).replace(/(<worksheetSource\s[^>]*?sheet=")([^"]*)(")/g, function (m, p, a, z) { return re[un(a)] ? p + enA(re[un(a)]) + z : m; }); return; }
      if (/pivotTables/.test(n)) { X[n] = X[n].replace(/(<dataField\s[^>]*?name="|(?:rowHeader|colHeader|grandTotal|data)Caption=")([^"]*)(")/g, function (m, p, a, z) { var v = T(un(a)); return v == null ? m : p + enA(/dataField/.test(p) ? v + " " : v) + z; }); return; }
      if (/omments/.test(n)) X[n] = X[n].replace(/<text>([\s\S]*?)<\/text>/g, function (m, a) { if (/<t[ >]/.test(a)) { var v = T(siText(a)); return v == null ? m : "<text>" + siPut(a, v) + "</text>"; } var w = T(un(a)); return w == null ? m : "<text>" + en(w) + "</text>"; });
    });
    if (part) warn.push(part + " formula" + (part > 1 ? "s look" : " looks") + " for a part of a Chinese text (with *). The words were changed too — check the result of " + (part > 1 ? "these formulas" : "this formula") + ".");
  }
  function colN(s) { var n = 0; for (var i = 0; i < s.length; i++) n = n * 26 + s.charCodeAt(i) - 64; return n; }
  function colL(n) { var s = ""; while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }
  function sheetHasTable(D, sheet, table) { var r = D.rel && D.rel[sheet]; return r ? r.indexOf(table.split("/").pop()) >= 0 : true; }
  function openAll(buf, name, JSZip) {   // + which table belongs to which sheet
    return open(buf, name, JSZip).then(function (D) { if (D.kind !== "xlsx") return D; D.rel = {}; var L = Object.keys(D.zip.files).filter(function (n) { return /^xl\/worksheets\/_rels\/sheet\d+\.xml\.rels$/.test(n); }); return Promise.all(L.map(function (n) { return D.zip.file(n).async("string").then(function (s) { D.rel["xl/worksheets/" + n.split("/").pop().replace(/\.rels$/, "")] = (s.match(/tables\/(table\d+\.xml)/g) || []).map(function (z) { return z.split("/").pop(); }); }); })).then(function () { Object.keys(D.x).forEach(function (n) { if (/worksheets\/sheet/.test(n) && !D.rel[n]) D.rel[n] = []; }); return D; }); });
  }
  root.MBFILE = { open: openAll, save: save, kindOf: function (n) { return KIND[((/\.([a-z]+)$/i.exec(n || "") || [])[1] || "").toLowerCase()] || ""; }, _paras: paras };
})(typeof window !== "undefined" ? window : globalThis);
