  // a model's name in one form: small letters, one space, normal brackets, without “vivo” in front
  function mdT(s) { return String(s == null ? "" : s).toLowerCase().replace(/[（［]/g, "(").replace(/[）］]/g, ")").replace(/[\s\u00a0]+/g, " ").replace(/\s*([(+)_])\s*/g, "$1").trim().replace(/^vivo (?=\S)/, ""); }
  function mdSplit(v) {   // “X300 Ultra, X200 FE” (also with ; or new lines) → the single models, each once. A comma inside brackets stays
    var out = [], seen = {}; (Array.isArray(v) ? v : [v]).forEach(function (x) { var l = String(x && x.l != null ? x.l : x == null ? "" : x), cur = "", d = 0; l.split("").concat(",").forEach(function (c) { if (/[(（]/.test(c)) d++; else if (/[)）]/.test(c)) d = Math.max(0, d - 1); if (/[\n;；]/.test(c) || (/[,，、]/.test(c) && !d)) { cur = cur.replace(/\s+/g, " ").trim(); if (cur && !seen[mdT(cur)]) { seen[mdT(cur)] = 1; out.push(cur); } cur = ""; } else cur += c; }); }); return out;
  }
  // how well an entry belongs to the wanted model: 0 the same text · 1 this model (then only a bracket, “_” or the end: X200 is not X200 Pro) · 2 the same with 5G behind it · 3 the text as whole words · 4 all its words in this order · 9 no
  function mdFit(name, want) {
    var a = mdT(name), w = mdT(want), i, c, A, B, k = 0; if (!a || !w) return 9; if (a === w) return 0; var end = function (s) { return s === "" || /^[(_\[\/]/.test(s) || /[)\]]$/.test(w) || (/_/.test(w) && /^\W/.test(s)); };
    if (a.indexOf(w) === 0) { c = a.slice(w.length); if (end(c)) return 1; if (/^ ?[45]g\b/.test(c) && end(c.replace(/^ ?[45]g/, ""))) return 2; }
    i = a.indexOf(w); if (i >= 0 && !/[a-z0-9]/.test(a.charAt(i - 1)) && !/[a-z0-9]/.test(a.charAt(i + w.length))) return 3;
    A = a.split(/[^a-z0-9+]+/).filter(Boolean); B = w.split(/[^a-z0-9+]+/).filter(Boolean); A.forEach(function (x) { if (k < B.length && (x === B[k] || (k === B.length - 1 && k > 0 && x.indexOf(B[k]) === 0))) k++; }); return k === B.length ? 4 : 9;
  }
  function mdPick(names, want) {   // → { lv, L: the entries that belong to the model }: the closest kind of fit counts, never a mix
    var best = 9, F = names.map(function (n) { var f = mdFit(n, want); if (f < best) best = f; return f; }); return { lv: best, L: best === 9 ? [] : names.filter(function (n, i) { return F[i] === best; }) };
  }
