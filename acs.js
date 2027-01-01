/* 🪄 AI Creative Studio — the facts. One "brief" per piece of work, made from uploaded files (Excel, CSV, PDF, Word, PowerPoint, pictures) and / or a prompt.
   Every one-pager and every slide fills itself from the brief: {token} texts, KPI figures, points, steps, comparisons, plan, insights, charts and a table.
   This file: the brief, reading the files in the browser (tables are counted here, never guessed), the brief without AI, and the tokens.
   Needs apicir.js. Designs: acst.js (one-pagers, slides). Editor: apicirui.js through acsui.js. */
(function () {
  "use strict";
  var A = window.APICIR; if (!A || window.ACS) return;
  var MON = "January February March April May June July August September October November December".split(" "), MN = MON.map(function (m) { return m.slice(0, 3); });
  var J = JSON.stringify, esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  // ---------------------------------------------------------------- numbers, Indian style
  function num(v) { if (typeof v === "number") return v; var s = String(v == null ? "" : v).trim(); if (!s) return NaN; var neg = /^\(.*\)$/.test(s) || /^-/.test(s), m = /-?\d[\d,]*(?:\.\d+)?/.exec(s.replace(/\s/g, "")); if (!m) return NaN; var x = +m[0].replace(/,/g, ""); if (/crore|\bcr\b/i.test(s)) x *= 1e7; else if (/lakh|lac\b|\bL\b/i.test(s)) x *= 1e5; else if (/\bk\b/i.test(s) && x < 1e5) x *= 1e3; return neg && x > 0 ? -x : x; }
  function isNum(v) { if (typeof v === "number") return isFinite(v); var s = String(v == null ? "" : v).trim(); if (!s || s.length > 24) return false; return /^[-(+]?\s*(?:₹|rs\.?|inr)?\s*-?\d[\d,]*(?:\.\d+)?\s*(?:%|cr|crore|lakh|lac|k)?\)?$/i.test(s); }
  function fmtN(v, o) { o = o || {}; if (!isFinite(v)) return ""; var a = Math.abs(v), s; if (o.pc) return (Math.round(v * 10) / 10).toLocaleString("en-IN") + "%"; if (a >= 1e7 && !o.full) s = (Math.round(v / 1e5) / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 }) + " crore"; else if (a >= 1e5 && !o.full) s = (Math.round(v / 1e3) / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 }) + " lakh"; else s = (a >= 100 ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString("en-IN"); return (o.cur ? "₹" : "") + s; }
  var nb = function (s) { return String(s).replace(/ /g, "\u00a0"); };
  function cut(s, n) { s = String(s || "").replace(/\s+/g, " ").trim(); if (s.length <= n) return s; var c = s.slice(0, n), i = Math.max(c.lastIndexOf(". "), c.lastIndexOf("; ")); if (i > n * .55) return c.slice(0, i + 1); return c.slice(0, c.lastIndexOf(" ")).replace(/[,;:]$/, "") + "…"; }
  function today() { var d = new Date(Date.now() + 19800000); return d.getUTCDate() + " " + MON[d.getUTCMonth()] + " " + d.getUTCFullYear(); }

  // ---------------------------------------------------------------- the brief
  var TXT = { n: 90, short: 40, tag: 150, big: 110, sum: 700, why: 420, who: 140, by: 80, ct: 120, date: 40, ref: 40, cta: 110, note: 220, q: 260, src: 220, th: 14, f: 14, kind: 20, lang: 20 };
  var ROWS = { kpi: 3, pts: 3, steps: 2, cmp: 3, ms: 2, sec: 2, faq: 2 }, LIST = ["ins", "risk", "next", "g"], MAXR = { kpi: 8, pts: 8, steps: 6, cmp: 6, ms: 8, sec: 10, faq: 5, ins: 8, risk: 6, next: 8, g: 6 };
  var ICONS = ["check", "chart", "target", "users", "bolt", "shield", "bulb", "star", "trend", "clock", "rupee", "store", "phone", "doc", "gear", "find", "link", "box", "cal", "bell", "chat", "key", "globe", "layers", "trophy", "tag", "book", "robot", "spark", "lock", "eye", "list", "head", "mail", "truck", "pin", "gift", "wallet"];
  var BLANK = { n: "", short: "", tag: "", big: "", sum: "", why: "", who: "", by: "", ct: "", date: "", ref: "", cta: "", note: "", q: "", src: "", th: "", f: "", kind: "report", kpi: [], pts: [], steps: [], cmp: [], ms: [], sec: [], faq: [], ins: [], risk: [], next: [], g: [], charts: [], tbl: null };
  function sheet(o) {
    var F = J(BLANK), k; F = JSON.parse(F); o = o || {};
    Object.keys(TXT).forEach(function (x) { if (typeof o[x] === "string") F[x] = o[x].slice(0, TXT[x]); });
    Object.keys(ROWS).forEach(function (x) { if (Array.isArray(o[x])) F[x] = o[x].filter(Array.isArray).slice(0, MAXR[x]).map(function (r) { return r.slice(0, ROWS[x]).map(function (v) { return String(v == null ? "" : v).slice(0, 360); }); }).filter(function (r) { return r.some(function (v) { return v.trim(); }); }); });
    LIST.forEach(function (x) { if (Array.isArray(o[x])) F[x] = o[x].slice(0, MAXR[x]).map(function (v) { return String(v == null ? "" : v).slice(0, 260); }).filter(function (v) { return v.trim(); }); });
    F.pts = F.pts.map(function (r) { if (r.length < 3) r = ["", r[0], r[1] || ""]; if (ICONS.indexOf(r[0]) < 0 && !(A.IC && A.IC[r[0]])) r[0] = ICONS[F.pts.indexOf(r) % ICONS.length] || "check"; return r; });
    if (Array.isArray(o.charts)) F.charts = o.charts.slice(0, 8).map(function (c) { c = c || {}; return { t: String(c.t || "").slice(0, 90), k: String(c.k || "").replace(/[^\w]/g, "").slice(0, 12), u: String(c.u || "").slice(0, 20), s: Array.isArray(c.s) ? c.s.slice(0, 3).map(function (x) { return String(x).slice(0, 30); }) : undefined, rows: (Array.isArray(c.rows) ? c.rows : []).slice(0, 24).map(function (r) { return (Array.isArray(r) ? r : [r]).slice(0, 5).map(function (v) { return String(v == null ? "" : v).slice(0, 60); }); }).filter(function (r) { return r[0] || r[1]; }) }; }).filter(function (c) { return c.rows.length; });
    if (o.tbl && Array.isArray(o.tbl.rows)) F.tbl = { t: String(o.tbl.t || "").slice(0, 90), rows: o.tbl.rows.slice(0, 16).map(function (r) { return (Array.isArray(r) ? r : []).slice(0, 5).map(function (v) { return String(v == null ? "" : v).slice(0, 60); }); }).filter(function (r) { return r.some(Boolean); }) };
    if (F.tbl && F.tbl.rows.length < 2) F.tbl = null; if (!F.g.length) F.g = pickG(F); if (!F.n) F.n = "Your topic"; if (!F.short) F.short = cut(F.n, 28); if (!F.big) F.big = F.n; return F;
  }
  // graphics that suit the words of the brief
  var GW = [[/sale|revenue|growth|target|kpi|perform/i, ["growth", "target", "trophy"]], [/emi|loan|finance|payout|cash|rupee|price|offer|discount/i, ["coins", "wallet", "zero"]], [/api|system|server|data|it\b|tech|digital|app/i, ["apihub", "db", "monitor"]], [/store|retail|dealer|shop|counter/i, ["store", "bag", "handover"]], [/team|people|staff|training|promoter|vba|vbm/i, ["team", "headset", "checklist"]], [/launch|new|release|festive|diwali/i, ["rocket", "megaphone", "spark"]], [/security|privacy|dpdp|law|policy|fraud/i, ["shield", "lock", "checklist"]], [/plan|roadmap|timeline|month|quarter/i, ["road", "calendar", "checklist"]]];
  function pickG(F) { var t = [F.n, F.tag, F.sum, (F.pts || []).map(function (p) { return p[1]; }).join(" ")].join(" "), L = []; GW.forEach(function (g) { if (g[0].test(t)) g[1].forEach(function (x) { if (L.indexOf(x) < 0) L.push(x); }); }); ["growth", "target", "bulbg", "team", "checklist", "monitor"].forEach(function (x) { if (L.indexOf(x) < 0) L.push(x); }); return L.filter(function (x) { return !window.APICIRG || window.APICIRG.G[x]; }).slice(0, 6); }

  // ---------------------------------------------------------------- D: what the designs use
  function edOf(rows) { var o = { n: String(rows.length) }; rows.forEach(function (r, i) { r.forEach(function (v, j) { o["r" + i + "c" + j] = String(v == null ? "" : v).slice(0, 110); }); }); return o; }
  function make(F, C) {
    var D = { pj: 1, acs: 1, native: 1, F: F, k: {}, P: [], R: [], S: [], V: [], all: [], days: [], hn: [], hf: [], topics: [], sum: {}, title: F.n, C: C || {} }, k = D.k, L = function (a, f) { return a.map(f || function (x) { return x; }).join("\n"); };
    k.n = F.n; k.short = nb(F.short || F.n); k.tag = F.tag || ""; k.big = F.big || F.n; k.sum = F.sum || ""; k.why = F.why || ""; k.who = F.who || ""; k.cta = F.cta || ""; k.q = F.q || F.tag || ""; k.note = F.note || ""; k.src = F.src || "";
    k.by = F.by || "Business Innovation, vivo India"; k.ct = F.ct || "BI team, vivo India"; k.date = nb(F.date || today()); k.mon = nb(String(F.date || today()).replace(/^\d+ /, "")); k.ref = F.ref || "BI/" + String(F.short || F.n || "DOC").replace(/[^A-Za-z]/g, "").toUpperCase().slice(0, 5) + "/" + new Date(Date.now() + 19800000).getUTCFullYear(); k.int = "";
    F.kpi.forEach(function (r, i) { k["k" + (i + 1) + "v"] = nb(r[0]); k["k" + (i + 1) + "l"] = r[1] || ""; k["k" + (i + 1) + "s"] = r[2] || ""; });
    F.pts.forEach(function (r, i) { k["p" + (i + 1) + "t"] = r[1]; k["p" + (i + 1) + "d"] = r[2] || ""; });
    F.steps.forEach(function (r, i) { k["s" + (i + 1) + "t"] = r[0]; k["s" + (i + 1) + "d"] = r[1] || ""; });
    F.cmp.forEach(function (r, i) { k["c" + (i + 1) + "a"] = r[0]; k["c" + (i + 1) + "b"] = r[1] || ""; k["c" + (i + 1) + "c"] = r[2] || ""; });
    F.ms.forEach(function (r, i) { k["m" + (i + 1) + "d"] = nb(r[0]); k["m" + (i + 1) + "t"] = r[1] || ""; });
    F.sec.forEach(function (r, i) { k["h" + (i + 1) + "t"] = r[0]; k["h" + (i + 1) + "d"] = r[1] || ""; });
    F.faq.forEach(function (r, i) { k["q" + (i + 1) + "q"] = r[0]; k["q" + (i + 1) + "a"] = r[1] || ""; });
    [["ins", "i"], ["risk", "x"], ["next", "e"]].forEach(function (z) { F[z[0]].forEach(function (v, i) { k[z[1] + (i + 1)] = v; }); k[z[0] + "L"] = L(F[z[0]]); });
    F.charts.forEach(function (c, i) { k["ch" + (i + 1) + "t"] = c.t || ""; k["ch" + (i + 1) + "u"] = c.u || ""; }); k.tbt = F.tbl ? F.tbl.t || "" : "";
    k.kpiL = L(F.kpi, function (r) { return "**" + r[0] + "** " + r[1]; }); k.ptL = L(F.pts, function (r) { return "**" + r[1] + ".** " + (r[2] || ""); }); k.stepL = L(F.steps, function (r) { return "**" + r[0] + ".** " + (r[1] || ""); }); k.msL = L(F.ms, function (r) { return "**" + r[0] + ":** " + r[1]; }); k.secL = L(F.sec, function (r) { return "**" + r[0] + ".** " + (r[1] || ""); }); k.cmpL = L(F.cmp, function (r) { return "**" + r[0] + ":** " + r[1] + " → " + r[2]; });
    D.F.data = F.charts.length ? F.charts[0].rows.map(function (r) { return [r[0], r[1]]; }) : F.kpi.filter(function (r) { return isFinite(num(r[0])); }).map(function (r) { return [r[1], r[0]]; });
    D.F.ms = F.ms.map(function (r) { return [r[0], r[0], r[1]]; }); D.F.prog = 0;
    Object.keys(D.C.tx || {}).forEach(function (z) { if (D.C.tx[z]) k[z] = D.C.tx[z]; }); return D;
  }
  var TOK = [["n", "Title"], ["short", "Short title"], ["tag", "Line below the title"], ["big", "Headline"], ["sum", "Summary"], ["why", "Background"], ["q", "Key message"], ["who", "For whom"], ["cta", "Call to action"], ["by", "From"], ["ct", "Contact"], ["date", "Date"], ["ref", "Reference"], ["src", "Source of the figures"], ["kpiL", "All key figures"], ["ptL", "All key points"], ["stepL", "All steps"], ["cmpL", "Before and now"], ["msL", "Plan with dates"], ["insL", "All insights"], ["riskL", "All risks"], ["nextL", "All next steps"], ["secL", "All sections"]];
  function tokens(D) { var L = TOK.slice(), F = D.F; F.kpi.forEach(function (r, i) { L.push(["k" + (i + 1) + "v", "Figure " + (i + 1) + ": " + cut(r[1], 30)]); }); F.pts.forEach(function (r, i) { L.push(["p" + (i + 1) + "t", "Point " + (i + 1)]); }); F.ins.forEach(function (r, i) { L.push(["i" + (i + 1), "Insight " + (i + 1)]); }); return L; }

  // ---------------------------------------------------------------- tables from the files: profile and figures
  var IDLIKE = /(^|[\s_])(id|code|no\.?|number|imei|serial|mobile|phone|pin ?code|pincode|zip|gst|pan|aadhaar|account|s\.?no|sr\.?no|sl\.?no|row)([\s_]|$)/i, MEASURE = /amount|value|sales?|revenue|qty|quantity|units?|volume|count|total|price|cost|payout|target|achiev|profit|margin|spend|orders?|activations?|sell|stock|score/i;
  var MRX = new RegExp("\\b(" + MN.join("|") + ")[a-z]*\\.?[\\s'/-]*(\\d{2,4})?\\b", "i");
  function dateOf(v) {   // → months since year 0, or null
    if (v instanceof Date && !isNaN(v)) return v.getFullYear() * 12 + v.getMonth();
    if (typeof v === "number") { if (v > 20000 && v < 80000) { var d = new Date(Math.round((v - 25569) * 864e5)); return d.getUTCFullYear() * 12 + d.getUTCMonth(); } return null; }
    var s = String(v == null ? "" : v).trim(); if (!s || s.length > 30) return null; var m = /^(\d{4})[-/.](\d{1,2})(?:[-/.](\d{1,2}))?/.exec(s); if (m && +m[2] >= 1 && +m[2] <= 12) return +m[1] * 12 + +m[2] - 1;
    m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/.exec(s); if (m) { var y = +m[3] < 100 ? 2000 + +m[3] : +m[3], mo = +m[2] > 12 ? +m[1] : +m[2]; if (mo >= 1 && mo <= 12) return y * 12 + mo - 1; }
    m = MRX.exec(s); if (m && s.length < 20) { var i = MN.map(function (x) { return x.toLowerCase(); }).indexOf(m[1].toLowerCase().slice(0, 3)); if (i >= 0 && m[2]) return (m[2].length === 2 ? 2000 + +m[2] : +m[2]) * 12 + i; } return null;
  }
  var monS = function (n) { return MN[n % 12] + " " + String(Math.floor(n / 12)).slice(2); };
  // rows (arrays) → the header row and the data below it
  function headed(R) {
    R = R.filter(function (r) { return r && r.some(function (v) { return String(v == null ? "" : v).trim() !== ""; }); }); if (R.length < 2) return null; var hi = 0, best = -1, i;
    for (i = 0; i < Math.min(12, R.length - 1); i++) { var r = R[i], t = r.filter(function (v) { return String(v == null ? "" : v).trim() && !isNum(v) && dateOf(v) == null; }).length, f = r.filter(function (v) { return String(v == null ? "" : v).trim(); }).length; var sc = t * 2 + f - (i * .3); if (t >= Math.max(2, f * .6) && sc > best) { best = sc; hi = i; } }
    var H = R[hi].map(function (v, j) { v = String(v == null ? "" : v).replace(/\s+/g, " ").trim(); return v || "Column " + (j + 1); }), body = R.slice(hi + 1), w = Math.max(H.length, Math.max.apply(null, body.slice(0, 200).map(function (r) { return r.length; })));
    while (H.length < w) H.push("Column " + (H.length + 1)); body = body.filter(function (r) { var f = String(r[0] == null ? "" : r[0]).trim().toLowerCase(); return !/^(grand )?total$/.test(f); });
    return { head: H, rows: body };
  }
  var lab = function (h) { return String(h).replace(/\s*\((₹|rs\.?|inr|%|nos?\.?|units?)\)\s*/ig, " ").replace(/\s*(in ₹|₹)\s*$/i, "").trim() || h; };
  function profile(T) {
    var H = T.head, R = T.rows, n = R.length, cols = H.map(function (h, j) {
      var vals = [], nn = 0, nd = 0, ne = 0, seen = {}, dist = 0; for (var i = 0; i < n; i++) { var v = R[i][j]; if (v == null || String(v).trim() === "") continue; ne++; if (isNum(v)) nn++; if (dateOf(v) != null && !(typeof v === "number" && v < 20000)) nd++; var s = String(v).trim(); if (!seen[s]) { seen[s] = 1; dist++; } if (vals.length < 5) vals.push(s); }
      var kind = !ne ? "empty" : nd >= ne * .8 && !/amount|value|qty/i.test(h) ? "date" : nn >= ne * .8 ? "num" : dist <= Math.max(40, ne * .5) ? "cat" : "text"; if (kind === "num" && (IDLIKE.test(h) || dist === ne && ne > 20 && !MEASURE.test(h))) kind = "id";
      return { h: lab(h), raw: h, j: j, kind: kind, ne: ne, dist: dist, ex: vals };
    });
    cols.forEach(function (c) { if (c.kind !== "num") return; var s = 0, mx = -Infinity, mn = Infinity; R.forEach(function (r) { var v = num(r[c.j]); if (isFinite(v)) { s += v; if (v > mx) mx = v; if (v < mn) mn = v; } }); c.sum = s; c.max = mx; c.min = mn; c.pc = /%|percent|rate|share/i.test(c.raw) || (mx <= 100 && mn >= 0 && /%/.test(c.ex.join(" "))); c.cur = /amount|value|revenue|price|cost|payout|₹|rs\b|inr|spend|profit/i.test(c.raw); });
    var M = cols.filter(function (c) { return c.kind === "num"; }).sort(function (a, b) { return (MEASURE.test(b.h) ? 1 : 0) - (MEASURE.test(a.h) ? 1 : 0) || (a.pc ? 1 : 0) - (b.pc ? 1 : 0) || Math.abs(b.sum) - Math.abs(a.sum); }), Dm = cols.filter(function (c) { return c.kind === "cat" && c.dist >= 2 && c.dist <= 60 && !IDLIKE.test(c.h); }).sort(function (a, b) { var sa = a.dist >= 3 && a.dist <= 25 ? 0 : 1, sb = b.dist >= 3 && b.dist <= 25 ? 0 : 1; return sa - sb || a.j - b.j; }), Dt = cols.filter(function (c) { return c.kind === "date"; });
    return { n: n, cols: cols, m: M, d: Dm, t: Dt };
  }
  function group(T, dj, mj, lim) { var G = {}, order = []; T.rows.forEach(function (r) { var k = String(r[dj] == null ? "" : r[dj]).trim() || "(blank)", v = mj == null ? 1 : num(r[mj]); if (!G[k]) { G[k] = { k: k, v: 0, n: 0 }; order.push(k); } if (isFinite(v)) G[k].v += v; G[k].n++; }); var L = order.map(function (k) { return G[k]; }).sort(function (a, b) { return b.v - a.v; }); return lim ? L.slice(0, lim) : L; }
  function months(T, tj, mj) { var G = {}; T.rows.forEach(function (r) { var m = dateOf(r[tj]); if (m == null) return; var v = mj == null ? 1 : num(r[mj]); G[m] = (G[m] || 0) + (isFinite(v) ? v : 0); }); var K = Object.keys(G).map(Number).sort(function (a, b) { return a - b; }); return K.map(function (m) { return { m: m, s: monS(m), v: G[m] }; }); }
  var short = function (s, n) { s = String(s); return s.length > (n || 22) ? s.slice(0, (n || 22) - 1) + "…" : s; };
  // figures of one table → { kpi, charts, tbl, facts (plain sentences for the AI), sum (stats tables for the dashboard) }
  // one scale for all figures of a chart: the unit goes into the chart's name, the figures stay plain numbers
  function scale(mx, c) { var a = Math.abs(mx), k = a >= 1e7 ? [1e7, " crore"] : a >= 1e5 ? [1e5, " lakh"] : [1, ""]; return { d: k[0], u: ((c && c.cur ? "₹ " : "") + k[1].trim()).trim(), f: function (v) { if (c && c.pc) return fmtN(v, { pc: 1 }); var x = v / k[0]; return (Math.abs(x) >= 100 ? Math.round(x) : Math.round(x * 100) / 100).toLocaleString("en-IN"); } }; }
  var uname = function (c, S) { return c ? c.h + (S.u ? " (" + S.u.replace(/^₹$/, "₹") + ")" : "") : "rows"; };
  function figures(T, name) {
    var P = profile(T), out = { kpi: [], charts: [], tbl: null, facts: [], tables: [] }, m = P.m[0], m2 = P.m[1], d = P.d[0], d2 = P.d[1], t = P.t[0], F = function (v, c) { return c && c.pc ? fmtN(v, { pc: 1 }) : fmtN(v, { cur: c && c.cur }); }, nm = name ? name + ": " : "";
    out.facts.push(nm + P.n.toLocaleString("en-IN") + " rows, columns: " + P.cols.map(function (c) { return c.h + " (" + c.kind + ")"; }).join(", "));
    if (m && !m.pc) { out.kpi.push([F(m.sum, m), "total " + m.h.toLowerCase(), nm ? cut(name, 30) : ""]); out.facts.push("Total " + m.h + " = " + F(m.sum, m) + "; average per row " + F(m.sum / Math.max(1, P.n), m)); }
    var rowsK = [P.n.toLocaleString("en-IN"), "rows in " + (name ? cut(name, 26) : "the data"), ""];
    if (d) { var G = group(T, d.j, m ? m.j : null), tot = G.reduce(function (a, g) { return a + g.v; }, 0) || 1, top = G[0]; out.kpi.push([String(G.length), (G.length === 1 ? d.h : plural(d.h)).toLowerCase(), ""]); if (top) { out.kpi.push([fmtN(top.v / tot * 100, { pc: 1 }), "share of " + short(top.k, 26), m ? "of " + m.h.toLowerCase() : "of rows"]); out.facts.push("Largest " + d.h + ": " + top.k + " with " + F(top.v, m) + " (" + fmtN(top.v / tot * 100, { pc: 1 }) + ")" + (G[1] ? "; second " + G[1].k + " with " + F(G[1].v, m) : "") + (G.length > 2 ? "; smallest " + G[G.length - 1].k + " with " + F(G[G.length - 1].v, m) : "")); }
      var top8 = G.slice(0, 8), S1 = scale(top8.length ? top8[0].v : 0, m); out.charts.push({ t: (m ? m.h : "Rows") + " by " + d.h.toLowerCase(), k: "ubar", u: uname(m, S1), rows: top8.map(function (g) { return [short(g.k), S1.f(g.v)]; }) });
      if (G.length >= 2) { var six = G.slice(0, 5), rest = G.slice(5).reduce(function (a, g) { return a + g.v; }, 0); out.charts.push({ t: "Share by " + d.h.toLowerCase(), k: "udon", u: "share", rows: six.map(function (g) { return [short(g.k, 18), fmtN(g.v / tot * 100, { pc: 1 })]; }).concat(rest > 0 ? [["Others", fmtN(rest / tot * 100, { pc: 1 })]] : []) }); }
      var TB = [[d.h, m ? m.h : "Rows", "Share"].concat(m2 && !m2.pc ? [m2.h] : ["Rows"])]; G.slice(0, 8).forEach(function (g) { var v2 = m2 && !m2.pc ? T.rows.reduce(function (a, r) { return String(r[d.j] == null ? "" : r[d.j]).trim() === g.k ? a + (isFinite(num(r[m2.j])) ? num(r[m2.j]) : 0) : a; }, 0) : g.n; TB.push([short(g.k, 24), F(g.v, m), fmtN(g.v / tot * 100, { pc: 1 }), m2 && !m2.pc ? F(v2, m2) : g.n.toLocaleString("en-IN")]); }); out.tbl = { t: "Top " + plural(d.h).toLowerCase() + (m ? " by " + m.h.toLowerCase() : ""), rows: TB };
      out.tables.push({ name: "By " + d.h, head: TB[0], rows: G.slice(0, 60).map(function (g) { return [g.k, F(g.v, m), fmtN(g.v / tot * 100, { pc: 1 }), g.n.toLocaleString("en-IN")]; }) });
      if (m2 && !m2.pc) { var G2 = G.slice(0, 6).map(function (g) { var v2 = T.rows.reduce(function (a, r) { return String(r[d.j] == null ? "" : r[d.j]).trim() === g.k ? a + (isFinite(num(r[m2.j])) ? num(r[m2.j]) : 0) : a; }, 0); return [short(g.k, 16), g.v, v2]; }), Sa = scale(Math.max.apply(null, G2.map(function (r) { return r[1]; }).concat([0])), m), Sb = scale(Math.max.apply(null, G2.map(function (r) { return r[2]; }).concat([0])), m2), ra = Math.max.apply(null, G2.map(function (r) { return r[1] / Sa.d; }).concat([1e-9])), rb = Math.max.apply(null, G2.map(function (r) { return r[2] / Sb.d; }).concat([1e-9])); if (Math.max(ra, rb) / Math.min(ra, rb) <= 6) out.charts.push({ t: m.h + " and " + m2.h.toLowerCase() + " by " + d.h.toLowerCase(), k: "ugrp", u: "", s: [uname(m, Sa), uname(m2, Sb)], rows: G2.map(function (r) { return [r[0], Sa.f(r[1]), Sb.f(r[2])]; }) }); else out.charts.push({ t: m2.h + " by " + d.h.toLowerCase(), k: "ucol", u: uname(m2, Sb), rows: G2.map(function (r) { return [r[0], Sb.f(r[2])]; }) }); out.kpi.push([F(m2.sum, m2), "total " + m2.h.toLowerCase(), ""]); out.facts.push("Total " + m2.h + " = " + F(m2.sum, m2)); }
    }
    if (t) { var Mo = months(T, t.j, m ? m.j : null).slice(-12); if (Mo.length >= 2) { var SM = scale(Math.max.apply(null, Mo.map(function (x) { return x.v; })), m); out.charts.push({ t: (m ? m.h : "Rows") + " by month", k: Mo.length > 5 ? "uline" : "ucol", u: uname(m, SM), rows: Mo.map(function (x) { return [x.s, SM.f(x.v)]; }) }); var a = Mo[Mo.length - 2].v, z = Mo[Mo.length - 1].v; if (a) { var g = (z - a) / Math.abs(a) * 100; out.kpi.push([(g >= 0 ? "+" : "") + fmtN(g, { pc: 1 }), Mo[Mo.length - 1].s + " against " + Mo[Mo.length - 2].s, m ? m.h : "rows"]); out.facts.push(m ? m.h + " in " + Mo[Mo.length - 1].s + " = " + F(z, m) + ", in " + Mo[Mo.length - 2].s + " = " + F(a, m) + " (" + (g >= 0 ? "+" : "") + fmtN(g, { pc: 1 }) + ")" : ""); } out.tables.push({ name: "By month", head: ["Month", m ? m.h : "Rows"], rows: Mo.map(function (x) { return [x.s, F(x.v, m)]; }) }); } }
    if (d2) { var H2 = group(T, d2.j, m ? m.j : null, 6); var S2 = scale(H2.length ? H2[0].v : 0, m); if (H2.length >= 2) out.charts.push({ t: (m ? m.h : "Rows") + " by " + d2.h.toLowerCase(), k: "ucol", u: uname(m, S2), rows: H2.map(function (g) { return [short(g.k, 14), S2.f(g.v)]; }) }); }
    P.m.filter(function (c) { return c.pc; }).slice(0, 2).forEach(function (c) { var avg = c.sum / Math.max(1, P.n); out.kpi.push([fmtN(avg, { pc: 1 }), "average " + c.h.toLowerCase(), ""]); out.facts.push("Average " + c.h + " = " + fmtN(avg, { pc: 1 })); });
    out.kpi.push(rowsK); return { P: P, o: out };
  }
  function plural(s) { s = String(s).trim(); return /s$/i.test(s) ? s : /y$/i.test(s) && !/[aeiou]y$/i.test(s) ? s.slice(0, -1) + "ies" : s + "s"; }

  // ---------------------------------------------------------------- text: headings, bullets, sentences, figures
  function textParts(text) {
    var lines = String(text || "").split(/\r?\n/).map(function (l) { return l.replace(/\s+/g, " ").trim(); }).filter(Boolean).filter(function (l) { return !/^--- (slide|page) \d+ ---$/.test(l); }), heads = [], bul = [], sent = [];
    lines.forEach(function (l) { var b = /^([-•*▪●◦·–]|\d{1,2}[.)])\s+(.+)$/.exec(l); if (b) { bul.push(b[2]); return; } if (l.length <= 70 && !/[.!?:;,]$/.test(l) && /[A-Za-z]/.test(l) && l.split(" ").length <= 10) { heads.push(l); return; } l.split(/(?<=[.!?])\s+(?=[A-Z0-9"“])/).forEach(function (s) { if (s.length > 25) sent.push(s); }); });
    return { lines: lines, heads: heads, bul: bul, sent: sent };
  }
  function textFigures(sent) { var L = [], seen = {}; sent.forEach(function (s) { var re = /(₹\s?\d[\d,]*(?:\.\d+)?\s*(?:crore|lakh|cr|k)?|\d[\d,]*(?:\.\d+)?\s?%|\d[\d,]{2,}(?:\.\d+)?(?:\s?(?:crore|lakh))?)\s+([a-z][a-z ]{3,40})/gi, m; while ((m = re.exec(s)) && L.length < 10) { var v = m[1].trim(), l = m[2].trim().split(" ").slice(0, 5).join(" "); if (seen[v]) continue; seen[v] = 1; L.push([v, l, ""]); } }); return L; }
  function split2(s) { s = String(s).replace(/[.\s]+$/, ""); var m = /^([^:–—]{3,48})[:–—]\s+(.+)$/.exec(s); if (m) return [m[1].trim(), cut(m[2], 110)]; var w = s.split(" "); if (w.length <= 6 || s.length <= 56) return [s, ""]; var c = /^(.{18,52}?[,;])\s+(.+)$/.exec(s); if (c) return [c[1].replace(/[,;]$/, ""), cut(c[2], 140)]; var i = s.indexOf(" ", 26); i = i > 0 && i < 48 ? i : s.slice(0, 44).lastIndexOf(" "); while (i > 12 && /\b(a|an|the|of|in|on|to|for|with|and|or|by|at|from|is|are)$/i.test(s.slice(0, i))) i = s.slice(0, i).lastIndexOf(" "); return [s.slice(0, i).replace(/[,;]$/, ""), cut(s.slice(i + 1), 140)]; }

  // ---------------------------------------------------------------- reading mistakes out: photos and scans give broken words ("e", "ae", "TiDecwISDEC…")
  var SHORTW = " a i an to of in on is at by we no or as it be do if up so my us vs me go am pm re hi ok ".split(" ").reduce(function (o, w) { if (w) o[w] = 1; return o; }, {});
  function junkTok(w) {
    var t = String(w).replace(/^[("'“‘\[]+|[)"'”’\].,;:!?]+$/g, ""); if (!t) return true;
    if (/^[-+]?[₹$]?\d[\d,.]*(%|k|cr|x|st|nd|rd|th)?$/i.test(t)) return false;
    if (/[^\x00-\x7F]/.test(t) && /[\u0900-\u097F\u0A00-\u0DFF]/.test(t)) return false;   // Hindi and other Indian scripts
    if (/[^A-Za-z0-9₹%&\/+\-.,'’@#()]/.test(t)) return true;
    var letters = t.replace(/[^A-Za-z]/g, "");
    if (t.length <= 2) return !(SHORTW[t.toLowerCase()] || /^[A-Z]{2}$/.test(t) || /\d/.test(t) || t === "&");
    var sw = (t.match(/[a-z][A-Z]|[A-Z]{2}[a-z]/g) || []).length; if (sw >= 2) return true;
    if (/\d/.test(t) && /[A-Za-z]{2}/.test(t) && (t.match(/\d+/g) || []).length > 1) return true;
    if (letters.length >= 4 && !/[aeiouy]/i.test(letters) && !/^[A-Z0-9&\/-]+$/.test(t)) return true;
    return false;
  }
  function cleanLine(l) {
    l = String(l).replace(/\s+/g, " ").trim(); if (/^#{1,3}\s*(page|slide|sheet)\s*\d+\s*$/i.test(l)) return ""; if (!l || /\|/.test(l) || /^--- (slide|page) \d+ ---$/.test(l)) return l;
    var b = /^([-•*▪●◦·–]|\d{1,2}[.)])\s+/.exec(l), pre = b ? b[0] : "", w = l.slice(pre.length).split(" "), bad = w.filter(junkTok).length, good = w.filter(function (x) { return !junkTok(x) && x.replace(/[^A-Za-z\u0900-\u0DFF]/g, "").length >= 3; }).length;
    if (!w.length || bad / w.length > .34 || (good < 2 && !(good >= 1 && /\d/.test(l)) && !(good === 1 && w.length === 1 && l.length >= 4))) return "";
    return (pre + w.filter(function (x) { return !junkTok(x); }).join(" ")).replace(/\s+([,.;:!?])/g, "$1").replace(/^[\s,;:.–—-]+/, "").trim();
  }
  // lines of a photo or a PDF often break inside a sentence: join them back
  function cleanText(T) {
    var out = [];
    String(T || "").split(/\r?\n/).forEach(function (raw) {
      var l = cleanLine(raw); if (!l) return; var prev = out[out.length - 1];
      if (prev && !/\|/.test(prev) && !/\|/.test(l) && !/^--- /.test(prev) && !/^([-•*▪●◦·–]|\d{1,2}[.)])\s/.test(l) && !/[.!?:;]$/.test(prev) && prev.length < 400 && (/^[a-z(₹&]/.test(l) || /\b(and|or|to|of|the|for|with|in|on|a|an|by|from|at|is|are|was|were|will|&)$/i.test(prev) || (/,$/.test(prev) && /^[a-z0-9₹]/.test(l)))) out[out.length - 1] = prev + " " + l;
      else out.push(l);
    });
    return out.join("\n");
  }
  function cleanSrc(src) { var o = Object.assign({}, src); o.texts = (src.texts || []).map(function (t) { return { name: t.name, text: cleanText(t.text) }; }).filter(function (t) { return t.text.trim(); }); return o; }
  // a line that says something: two real words, or a figure and a word
  function good(s) { s = String(s || ""); var w = s.split(/\s+/).filter(function (x) { return !junkTok(x) && x.replace(/[^A-Za-z\u0900-\u0DFF]/g, "").length >= 3; }).length; return w >= 2 || (w >= 1 && /\d/.test(s)); }
  function goodRow(r) { return r && good(r.filter(function (v, i) { return i > 0 || !ICONS.includes(v); }).join(" ")); }

  // ---------------------------------------------------------------- empty templates: every slot filled with sample words to type over
  function starter(n) {
    return sheet({
      n: n || "Your headline goes here", short: "Your topic", tag: "One line that says what this page is about", big: "Your main message\nin two short lines", kind: "report",
      sum: "Write two or three sentences here: what happened, why it matters and what comes next. Replace every sample word with your own.", why: "Write the background in one or two sentences.", q: "Write the one message people should remember.", who: "State BI teams", by: "Business Innovation, vivo India", cta: "Write the action you want from the reader", note: "Add a short note or condition here.", date: today(),
      kpi: [["00", "Key figure 1", "short note"], ["00%", "Key figure 2", "short note"], ["₹0 crore", "Key figure 3", "short note"], ["0 lakh", "Key figure 4", "short note"], ["00", "Key figure 5", ""], ["00%", "Key figure 6", ""]],
      pts: [["check", "First point title", "One line of detail for the first point"], ["chart", "Second point title", "One line of detail for the second point"], ["target", "Third point title", "One line of detail for the third point"], ["users", "Fourth point title", "One line of detail for the fourth point"], ["bolt", "Fifth point title", "One line of detail for the fifth point"], ["shield", "Sixth point title", "One line of detail for the sixth point"]],
      steps: [["First step", "What happens in this step"], ["Second step", "What happens in this step"], ["Third step", "What happens in this step"], ["Fourth step", "What happens in this step"]],
      cmp: [["First topic", "How it was before", "How it is now"], ["Second topic", "How it was before", "How it is now"], ["Third topic", "How it was before", "How it is now"]],
      ms: [["Jan 2027", "First milestone"], ["Feb 2027", "Second milestone"], ["Mar 2027", "Third milestone"], ["Apr 2027", "Fourth milestone"]],
      sec: [["First part", "Two or three sentences about the first part."], ["Second part", "Two or three sentences about the second part."], ["Third part", "Two or three sentences about the third part."]],
      faq: [["First question people ask?", "The short answer."], ["Second question people ask?", "The short answer."], ["Third question people ask?", "The short answer."]],
      ins: ["First insight with its figure", "Second insight with its figure", "Third insight with its figure", "Fourth insight with its figure"],
      risk: ["First risk to watch", "Second risk to watch"], next: ["First next step, who and by when", "Second next step, who and by when", "Third next step, who and by when"],
      charts: [{ t: "Chart title 1", k: "ubar", u: "value", rows: [["Item A", "48"], ["Item B", "40"], ["Item C", "33"], ["Item D", "27"], ["Item E", "20"]] }, { t: "Chart title 2", k: "udon", u: "share %", rows: [["Part A", "40"], ["Part B", "30"], ["Part C", "20"], ["Part D", "10"]] }, { t: "Chart title 3", k: "uline", u: "value", rows: [["Jan", "20"], ["Feb", "26"], ["Mar", "31"], ["Apr", "38"], ["May", "44"], ["Jun", "50"]] }],
      tbl: { t: "Table title", rows: [["Name", "Figure 1", "Figure 2"], ["Row 1", "00", "00%"], ["Row 2", "00", "00%"], ["Row 3", "00", "00%"], ["Row 4", "00", "00%"]] },
      src: "Source: write where the figures come from"
    });
  }

  // ---------------------------------------------------------------- the brief without AI: from what was read and the prompt
  function auto(src, prompt) {
    src = cleanSrc(src);
    var F = { kpi: [], pts: [], steps: [], cmp: [], ms: [], sec: [], ins: [], risk: [], next: [], charts: [], faq: [] }, T = [].concat.apply([], (src.texts || []).map(function (t) { return [t.text]; })).join("\n"), P = textParts(T + "\n" + (prompt || "")), figs = [];
    (src.tables || []).forEach(function (t, i) { var r = figures(t, (src.tables.length > 1 ? t.name : "")); figs.push(r); });
    figs.forEach(function (r, i) { r.o.kpi.forEach(function (k) { if (F.kpi.length < 8 && !F.kpi.some(function (x) { return x[1] === k[1]; })) F.kpi.push(k); }); r.o.charts.forEach(function (c) { if (F.charts.length < 8) F.charts.push(c); }); if (!F.tbl && r.o.tbl) F.tbl = r.o.tbl; r.o.facts.slice(1).forEach(function (s) { if (s && F.ins.length < 6) F.ins.push(s); }); });
    textFigures(P.sent).forEach(function (k) { if (F.kpi.length < 6) F.kpi.push(k); });
    var first = (src.files && src.files[0]) || "", head = P.heads[0] || (prompt ? cut(prompt, 60) : "") || String(first).replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ") || "Your topic";
    F.n = cut(head, 70); F.short = cut(F.n, 28); F.sum = cut(P.sent.slice(0, 3).join(" ") || (figs[0] ? figs[0].o.facts.slice(1, 3).join(". ") + "." : "") || prompt || "", 420); F.tag = cut(P.sent[0] || (figs[0] && figs[0].o.facts[1]) || "", 110); F.big = cut(F.n, 60);
    var pts = P.bul.length >= 3 ? P.bul : P.heads.slice(1).concat(P.sent.slice(3)); pts.slice(0, 8).forEach(function (s, i) { var q = split2(s); F.pts.push([ICONS[i % ICONS.length], cut(q[0], 60), q[1]]); });
    if (F.pts.length < 3) F.kpi.slice(0, 6).forEach(function (k, i) { if (F.pts.length < 6) F.pts.push([ICONS[(i + 2) % ICONS.length], k[0] + " " + k[1], k[2]]); });
    var st = P.lines.filter(function (l) { return /^(step\s*\d|\d{1,2}[.)]\s)/i.test(l); }); st.slice(0, 6).forEach(function (s) { var t = s.replace(/^(step\s*\d+[:.)-]?|\d{1,2}[.)])\s*/i, ""), q = t.length <= 64 && !/[:–—]/.test(t) ? [t, ""] : split2(t); F.steps.push([cut(q[0], 64), q[1]]); });
    var heads = P.heads.slice(1, 11); heads.forEach(function (h) { var i = P.lines.indexOf(h), body = P.lines.slice(i + 1, i + 4).filter(function (l) { return P.heads.indexOf(l) < 0; }).join(" "); if (body) F.sec.push([cut(h, 60), cut(body, 260)]); });
    P.sent.forEach(function (s) { if (/\b(risk|delay|issue|problem|concern|fail|drop|decline|low)\w*\b/i.test(s) && F.risk.length < 4) F.risk.push(cut(s, 160)); else if (/\b(will|should|next|plan|need to|must|action)\b/i.test(s) && F.next.length < 5) F.next.push(cut(s, 160)); });
    if (F.ins.length < 3) P.sent.slice(0, 6).forEach(function (s) { if (F.ins.length < 5 && F.ins.indexOf(s) < 0) F.ins.push(cut(s, 170)); });
    var mo = P.lines.filter(function (l) { var m = MRX.exec(l); return m && m.index === 0 && m[2] && l.length < 140 && l.length > m[0].length + 3; }); mo.slice(0, 8).forEach(function (l) { var m = MRX.exec(l); F.ms.push([m[0].trim(), cut(l.replace(m[0], "").replace(/^[\s:–—-]+/, ""), 70)]); });
    F.pts = F.pts.filter(goodRow); F.steps = F.steps.filter(goodRow); F.sec = F.sec.filter(goodRow); F.ms = F.ms.filter(function (r) { return good(r[1]) || good(r.join(" ")); }); ["ins", "risk", "next"].forEach(function (k) { F[k] = F[k].filter(good); }); F.kpi = F.kpi.filter(function (k) { return k[0] && good(k[0] + " " + k[1]); });
    if (!good(F.tag)) F.tag = ""; if (!good(F.n)) F.n = String(first).replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ") || "Your topic"; F.short = cut(F.n, 28); F.big = cut(F.n, 60);
    F.q = F.kpi[0] ? F.kpi[0][0] + " " + F.kpi[0][1] : F.tag; F.src = src.files && src.files.length ? "Source: " + src.files.slice(0, 3).join(", ") + (src.files.length > 3 ? " and " + (src.files.length - 3) + " more" : "") : "";
    return sheet(F);
  }
  // figures and tables for the AI and the dashboard (never the whole file)
  function digest(src, prompt) {
    src = cleanSrc(src); var out = { text: "", facts: [], tables: [], sections: [] }, tx = (src.texts || []).map(function (t) { return "=== " + t.name + " ===\n" + t.text; }).join("\n\n");
    out.text = tx.slice(0, 30000);
    (src.tables || []).forEach(function (t) { var r = figures(t, t.name); out.facts = out.facts.concat(r.o.facts); r.o.tables.forEach(function (x) { out.tables.push({ name: t.name + " · " + x.name, head: x.head, rows: x.rows.slice(0, 60) }); }); out.sections.push({ name: t.name, text: r.o.facts.join("\n"), tables: [{ name: t.name + " (first rows)", head: t.head.slice(0, 14), rows: t.rows.slice(0, 150).map(function (row) { return t.head.slice(0, 14).map(function (h, j) { return String(row[j] == null ? "" : row[j]).slice(0, 60); }); }) }].concat(r.o.tables.map(function (x) { return { name: x.name, head: x.head, rows: x.rows.slice(0, 60) }; })) }); });
    (src.texts || []).forEach(function (t) { out.sections.push({ name: t.name, text: t.text.slice(0, 11000), tables: [] }); });
    if (prompt) out.sections.unshift({ name: "Request", text: prompt.slice(0, 2000), tables: [] });
    return out;
  }
  // AI brief over the brief without AI: texts of the AI, figures counted here first
  function merge(base, ai) {
    var F = JSON.parse(J(base)); ai = ai || {};
    ["n", "short", "tag", "big", "sum", "why", "who", "cta", "q", "note"].forEach(function (k) { if (ai[k]) F[k] = ai[k]; });
    ["pts", "steps", "cmp", "ms", "sec", "faq"].forEach(function (k) { var L = Array.isArray(ai[k]) ? ai[k].filter(function (r) { return Array.isArray(r) && good(r.join(" ")); }) : []; if (L.length) F[k] = L; });
    ["ins", "risk", "next"].forEach(function (k) { var L = Array.isArray(ai[k]) ? ai[k].filter(good) : []; if (L.length) F[k] = L; });
    if (Array.isArray(ai.kpi) && ai.kpi.length) { var L = base.kpi.slice(0, 4); ai.kpi.forEach(function (k) { if (L.length < 8 && !L.some(function (x) { return String(x[0]).replace(/\s/g, "") === String(k[0]).replace(/\s/g, ""); })) L.push(k); }); F.kpi = base.kpi.length ? L : ai.kpi; }
    if (Array.isArray(ai.charts)) ai.charts.forEach(function (c) { if (F.charts.length < 8) F.charts.push(c); });
    if (!F.tbl && ai.tbl) F.tbl = ai.tbl; return sheet(F);
  }

  // ---------------------------------------------------------------- reading the files in the browser
  // one file → { texts: [{name, text}], tables: [{name, head, rows}], images: [{name, data}] }
  function readFile(file, lib) {
    var n = file.name || "file", ext = (n.split(".").pop() || "").toLowerCase(), out = { texts: [], tables: [], images: [], files: [n] };
    if (/^(xlsx|xlsm|xls|csv|tsv|ods)$/.test(ext)) return lib("/vendor/xlsx.full.min.js", function () { return window.XLSX; }).then(function () { return file.arrayBuffer(); }).then(function (buf) {
      var wb = ext === "csv" || ext === "tsv" ? window.XLSX.read(new TextDecoder().decode(buf), { type: "string", cellDates: true, FS: ext === "tsv" ? "\t" : undefined }) : window.XLSX.read(buf, { type: "array", cellDates: true });
      wb.SheetNames.slice(0, 8).forEach(function (s) { var R = window.XLSX.utils.sheet_to_json(wb.Sheets[s], { header: 1, raw: true, defval: "", blankrows: false }); if (R.length > 200000) R = R.slice(0, 200000); var T = headed(R); if (T && T.rows.length) out.tables.push({ name: wb.SheetNames.length > 1 ? n.replace(/\.[^.]+$/, "") + " · " + s : n.replace(/\.[^.]+$/, ""), head: T.head, rows: T.rows }); else { var tx = R.map(function (r) { return r.join(" | "); }).join("\n").trim(); if (tx) out.texts.push({ name: n + " · " + s, text: tx.slice(0, 20000) }); } });
      return out;
    });
    if (/^(png|jpe?g|webp|gif|bmp|heic|heif)$/.test(ext)) return shrink(file, 1600).then(function (d) { out.images.push({ name: n, data: d }); return out; });
    if (ext === "pdf" && window.DOCREAD) return window.DOCREAD.read(file, { maxPages: 24, maxSide: 1500 }).then(function (r) { var T = (r.pages || []).map(function (p) { return p.text || ""; }).join("\n").trim(); if (T.replace(/\s/g, "").length > 80 * Math.max(1, (r.pages || []).length) * .2) out.texts.push({ name: n, text: T.slice(0, 60000) }); (r.pages || []).filter(function (p) { return p.img && (p.text || "").replace(/\s/g, "").length < 60; }).slice(0, 8).forEach(function (p) { out.images.push({ name: n + " · page " + p.n, data: p.img }); }); tablesFromText(pdfPipes(T), n).forEach(function (t) { out.tables.push(t); }); return out; });
    return lib("/filetext.js", function () { return window.BIFILES; }).then(function () { return window.BIFILES.extract(file); }).then(function (r) { var T = String(r && (r.text || r) || ""); if (T.trim()) out.texts.push({ name: n, text: T.slice(0, 60000) }); tablesFromText(T, n).forEach(function (t) { out.tables.push(t); }); return out; });
  }
  // PDF rows come with 2+ spaces between the cells: runs of 3+ such rows with the same number of cells (one a figure) become " | " rows
  function pdfPipes(T) {
    var L = String(T || "").split("\n"), cells = L.map(function (l) { var c = l.trim().split(/\s{2,}/); return c.length >= 2 && c.length <= 10 && c.some(isNum) ? c : null; }), out = L.slice(), i = 0;
    while (i < L.length) { if (!cells[i]) { i++; continue; } var j = i, w = cells[i].length; while (j + 1 < L.length && cells[j + 1] && Math.abs(cells[j + 1].length - w) <= 1) j++; if (i > 0 && !cells[i - 1] && L[i - 1].trim().split(/\s{2,}/).length === w) i--; if (j - i >= 2) for (var k = i; k <= j; k++) out[k] = L[k].trim().split(/\s{2,}/).join(" | "); i = j + 1; }
    return out.join("\n");
  }
  // tables inside Word, PowerPoint and PDF text: lines with " | " between the cells
  function tablesFromText(T, n) { var L = String(T || "").split("\n"), out = [], cur = []; var flush = function () { if (cur.length >= 3) { var R = cur.map(function (l) { return l.split(/\s*\|\s*/); }), w = R[0].length; if (w >= 2 && R.filter(function (r) { return r.length === w; }).length >= cur.length * .7) { var H = headed(R); if (H && H.rows.length >= 2 && H.rows.some(function (r) { return r.some(isNum); })) out.push({ name: n.replace(/\.[^.]+$/, "") + " · table " + (out.length + 1), head: H.head, rows: H.rows }); } } cur = []; }; L.forEach(function (l) { if ((l.match(/\|/g) || []).length >= 1 && l.length < 600) cur.push(l.trim()); else flush(); }); flush(); return out.slice(0, 6); }
  function shrink(file, max) { return new Promise(function (ok, no) { var u = URL.createObjectURL(file), im = new Image(); im.onload = function () { var k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement("canvas"); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); var g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL("image/jpeg", .84)); }; im.onerror = function () { URL.revokeObjectURL(u); no(new Error(/heic|heif/i.test(file.name) ? "HEIC photos can't be opened in this browser. Save the photo as JPG first." : "This picture couldn't be opened")); }; im.src = u; }); }
  function joinSrc(L) { var o = { texts: [], tables: [], images: [], files: [] }; L.forEach(function (x) { if (!x) return; ["texts", "tables", "images", "files"].forEach(function (k) { o[k] = o[k].concat(x[k] || []); }); }); return o; }

  // ---------------------------------------------------------------- frozen copy of a design: texts and chart figures stay as they are now
  function freeze(doc, D) { doc.el.forEach(function (e) { if (e.t === "t") { e.s = A.fill(e.s != null ? e.s : e.q, D); delete e.q; } if (e.t === "c" && A.CH[e.k] && A.CH[e.k][2] === "own" && !e.ed) e.ed = edOf(A.ownRows(e, D)); }); return doc; }

  window.ACS = { starter: starter, cleanText: cleanText, cleanSrc: cleanSrc, good: good, sheet: sheet, make: make, tokens: tokens, edOf: edOf, num: num, isNum: isNum, fmtN: fmtN, cut: cut, today: today, esc: esc, ICONS: ICONS, TXT: TXT, ROWS: ROWS, LIST: LIST, MAXR: MAXR, headed: headed, profile: profile, figures: figures, textParts: textParts, auto: auto, digest: digest, merge: merge, readFile: readFile, joinSrc: joinSrc, tablesFromText: tablesFromText, freeze: freeze, dateOf: dateOf, list: [], by: {}, slides: [], sby: {}, add: function (d) { this.list.push(d); this.by[d.id] = d; }, addS: function (d) { this.slides.push(d); this.sby[d.id] = d; } };
})();
