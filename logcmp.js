/* 🔀 Compare saved API log reads — used by Product permissions → API logs → 📚 Saved log reads.
   Pick two or more saved reads (mostly an old SOAP read against a new JSON read) and see them side by side:
   results, service errors, response time, load and blocking, by partner, by API and by error topic,
   with what changed, an AI dashboard, Ask AI, Excel and the comparison one-pagers.
   Every figure comes from the summaries of the selected reads (APIPERF.digest). Nothing is estimated:
   a figure a read doesn't have shows “—”, and reads of different partners or periods are said to be so. */
(function (G) {
  "use strict";
  if (G.LOGCMP) return;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var nI = function (v) { return v == null || !isFinite(v) ? "—" : (Math.round(+v) || 0).toLocaleString("en-IN"); };
  var pct = function (v) { if (v == null || !isFinite(v)) return "—"; var x = Math.round(v * 1000) / 10; return (v < 1 && x === 100 ? "99.9" : v > 0 && x === 0 ? "<0.1" : String(x)) + " %"; };
  var sec = function (v) { return v == null || !isFinite(v) ? "—" : (v < 10 ? +v.toFixed(2) : Math.round(v)) + " s"; };
  var d1 = function (v) { return v == null || !isFinite(v) ? "—" : String(Math.round(v * 10) / 10); };
  var d2 = function (v) { return v == null || !isFinite(v) ? "—" : String(Math.round(v * 100) / 100); };
  var per1k = function (v) { return v == null || !isFinite(v) ? "—" : d2(v * 1000); };
  var nz = function (v) { return String(v || "").toLowerCase().replace(/[^a-z0-9]+/g, ""); };
  var MN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var dt = function (d) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ""); return m ? +m[3] + " " + MN[+m[2] - 1] + " " + m[1] : String(d || ""); };
  var div = function (a, b) { return b ? a / b : null; };
  var PF = function () { return G.APIPERF; };

  // ================================================================ one read → its comparable figures
  // D = APIPERF.digest of the read, meta = its line in the saved-reads list
  function figures(D, meta) {
    meta = meta || {}; var f = meta.f || {}, P = D.p || [], an = D.ok + D.fail, i;
    var sum = function (k) { return P.reduce(function (a, p) { return a + (+p[k] || 0); }, 0); };
    var hn = new Array(24).fill(0), hf = new Array(24).fill(0), dm = {}, side = { partner: 0, vivo: 0, check: 0 };
    P.forEach(function (p) { (p.hn || []).forEach(function (v, h) { hn[h] += v; }); (p.hf || []).forEach(function (v, h) { hf[h] += v; }); Object.keys(p.day || {}).forEach(function (d) { var a = p.day[d], z = dm[d] || (dm[d] = [0, 0, 0]); z[0] += a[0]; z[1] += a[1]; z[2] += a[2]; }); Object.keys(side).forEach(function (k) { side[k] += (p.side && p.side[k]) || 0; }); });
    var days = Object.keys(dm).filter(function (d) { return d !== "—"; }).sort(), nDays = days.length || D.days || 1, hrs = hn.reduce(function (a, v) { return a + v; }, 0);
    var top3 = hn.map(function (v, h) { return h; }).sort(function (a, b) { return hn[b] - hn[a]; }).slice(0, 3), bN = 0, bF = 0; top3.forEach(function (h) { bN += hn[h]; bF += hf[h]; });
    var qN = hrs - bN, qF = hf.reduce(function (a, v) { return a + v; }, 0) - bF, mxDay = days.reduce(function (a, d) { return Math.max(a, dm[d][0]); }, 0), mxH = top3[0];
    var T = PF() ? PF().topics(D) : {}, gen = T.generic || 0, tf = 0; Object.keys(T).forEach(function (k) { tf += T[k]; });
    var du = D.dur, b = du && du.bands ? du.bands : null, nd = b ? b.reduce(function (a, v) { return a + v; }, 0) : 0, bs = function (lo, hi) { if (!nd) return null; var s = 0; for (i = lo; i <= hi; i++) s += b[i]; return s / nd; };
    var need = sum("need"), after = sum("after"), who = f.company || f.username || "";
    var api = (D.api || []).map(function (a) { return { k: a[0], n: a[1], ok: a[2], fail: a[3], p50: a[4], p90: a[5] }; });
    return {
      id: D.id || meta.id || "", src: D.src, who: who, whoL: who || (P.length === 1 ? P[0].k : "all partners"), nP: P.length, pNames: P.map(function (p) { return p.k; }),
      from: String(f.from || D.from || "").slice(0, 10), to: String(f.to || D.to || "").slice(0, 10), dFrom: D.from, dTo: D.to, days: nDays, trunc: !!D.trunc, at: meta.at || D.at || 0, apiF: f.method || f.api || "",
      n: D.n, ok: D.ok, fail: D.fail, nores: D.nores, an: an, vr: div(D.ok, an), fr: div(D.fail, an), nrr: div(D.nores, D.n),
      perDay: D.n / nDays, failDay: D.fail / nDays, ims: D.ims, rpi: div(D.n, D.ims), imFr: div(D.imF, D.ims), nApi: api.length,
      gen: gen, genR: div(gen, D.n), vivo: side.vivo, vivoR: div(side.vivo, D.n), named: tf ? 1 - gen / tf : null, nErr: (D.err || []).length, T: T, err: (D.err || []).slice(0, 15),
      p50: du ? du.p50 : null, p90: du ? du.p90 : null, p99: du ? du.p99 : null, mx: du ? du.mx : null, nd: nd, t1: bs(0, 1), t2: bs(0, 2), t3: bs(0, 3), s6: bs(5, 5), bands: b ? b.slice() : null,
      pkM: D.pk ? D.pk.m : null, pkS: D.pk ? D.pk.s : null, pkH: hrs ? (mxH < 10 ? "0" : "") + mxH + ":00" : "", pkHN: hrs ? hn[mxH] : null, pkHs: div(hn[mxH], hrs), pkD: mxDay || null, pkDr: mxDay && D.n ? mxDay / (D.n / nDays) : null,
      busyFr: div(bF, bN), quietFr: div(qF, qN), hn: hn, hf: hf, dm: dm, dl: days,
      tr: D.tr, blk: D.blk, end: D.end, rel: D.rel, br: div(D.blk, D.tr), ub: div(D.rel, D.blk), rpb: div(D.n, D.blk), need1: div(need, D.blk), after1: div(after, D.blk),
      P: P.map(function (p) { var a = p.ok + p.fail; return { k: p.k, n: p.n, ok: p.ok, fail: p.fail, nores: p.nores, vr: div(p.ok, a), p50: p.p50, tr: p.tr, blk: p.blk, br: div(p.blk, p.tr) }; }), api: api
    };
  }
  // several reads of one side → one line of totals (rates from the totals; percentiles only when they can't be wrong)
  function merge(L) {
    if (L.length === 1) return L[0].D; var D = { v: 2, src: L[0].D.src, n: 0, ok: 0, fail: 0, nores: 0, ims: 0, imF: 0, tr: 0, blk: 0, end: 0, rel: 0, days: 0, p: [], api: [], err: [], dur: null, pk: null, trunc: false, from: "", to: "" }, A = {}, E = {}, B = null;
    L.forEach(function (x) { var d = x.D; ["n", "ok", "fail", "nores", "ims", "imF", "tr", "blk", "end", "rel", "days"].forEach(function (k) { D[k] += +d[k] || 0; }); D.p = D.p.concat(d.p || []); D.trunc = D.trunc || !!d.trunc;
      if (!D.from || d.from && d.from < D.from) D.from = d.from; if (!D.to || d.to > D.to) D.to = d.to;
      (d.api || []).forEach(function (a) { var z = A[a[0]] || (A[a[0]] = [a[0], 0, 0, 0, null, null, null]); z[1] += a[1]; z[2] += a[2]; z[3] += a[3]; });
      (d.err || []).forEach(function (e) { var k = e.k + "\u0001" + e.ec, z = E[k] || (E[k] = { k: e.k, ec: e.ec, code: e.code, n: 0, p: {} }); z.n += e.n; });
      if (d.dur && d.dur.bands) { if (!B) B = [0, 0, 0, 0, 0, 0]; d.dur.bands.forEach(function (v, i) { B[i] += v; }); }
      if (d.pk) D.pk = { m: Math.max(D.pk ? D.pk.m : 0, d.pk.m), s: Math.max(D.pk ? D.pk.s : 0, d.pk.s) }; });
    D.api = Object.keys(A).map(function (k) { return A[k]; }).sort(function (a, b) { return b[1] - a[1]; }); D.err = Object.keys(E).map(function (k) { return E[k]; }).sort(function (a, b) { return b.n - a.n; });
    if (B) D.dur = { n: B.reduce(function (a, v) { return a + v; }, 0), p50: null, p90: null, p99: null, mx: Math.max.apply(null, L.map(function (x) { return x.D.dur ? x.D.dur.mx : 0; })), bands: B };
    return D;
  }

  // ================================================================ the measures, their direction (+1 higher is better, -1 lower is better, 0 neither)
  var MET = [
    ["📦 Volume and load", [
      ["n", "Requests", nI, 0], ["perDay", "Requests per active day", nI, 0], ["days", "Days with requests", nI, 0], ["ims", "Different IMEIs", nI, 0], ["rpi", "Requests per IMEI", d2, -1],
      ["nP", "Partners", nI, 0], ["nApi", "API names", nI, 0], ["pkM", "Most requests in one minute (handled)", nI, 0], ["pkS", "Most requests in one second (handled)", nI, 0],
      ["pkHN", "Requests in the busiest hour of the day", nI, 0], ["pkHs", "Share of the busiest hour", pct, 0], ["pkDr", "Busiest day ÷ average day", function (v) { return v == null ? "—" : d2(v) + "×"; }, 0],
      ["busyFr", "Failure rate in the 3 busiest hours", pct, -1], ["quietFr", "Failure rate in the other hours", pct, -1]]],
    ["✅ Results", [["vr", "Success rate (of answered requests)", pct, 1], ["fr", "Failure rate (of answered requests)", pct, -1], ["nrr", "No response logged (of all requests)", pct, -1], ["imFr", "IMEIs with a failure", pct, -1], ["failDay", "Failed requests per active day", nI, -1]]],
    ["🛡 Service errors", [["genR", "Errors without a clear reason, per 1,000 requests", per1k, -1], ["gen", "Errors without a clear reason", nI, -1], ["vivoR", "vivo-side failures, per 1,000 requests", per1k, -1], ["named", "Failures that name their reason", pct, 1], ["nErr", "Different error texts", nI, 0]]],
    ["⏱ Response time", [["p50", "Median answer time", sec, -1], ["p90", "90 % answered within", sec, -1], ["p99", "99 % answered within", sec, -1], ["mx", "Slowest answer", sec, -1], ["t1", "Answered within 1 s", pct, 1], ["t2", "Answered within 2 s", pct, 1], ["s6", "Slower than 6 s", pct, -1]]],
    ["🔒 Blocking", [["tr", "IMEIs tried to block", nI, 0], ["blk", "IMEIs blocked", nI, 0], ["br", "Blocking success", pct, 1], ["rpb", "Requests per blocked IMEI", d2, -1], ["need1", "Calls before an IMEI is blocked", d2, -1], ["after1", "Calls after an IMEI was blocked (per blocked IMEI)", d2, -1], ["ub", "Unblocked again after blocking", pct, -1]]]
  ];
  var RATE = { vr: 1, fr: 1, nrr: 1, imFr: 1, named: 1, t1: 1, t2: 1, s6: 1, br: 1, ub: 1, pkHs: 1, busyFr: 1, quietFr: 1 };
  function delta(k, a, b, dir) {   // a = before, b = after
    if (a == null || b == null || !isFinite(a) || !isFinite(b)) return null; var d = b - a, tiny = RATE[k] ? Math.abs(d) < .001 : a ? Math.abs(d / a) < .01 : d === 0, good = dir && !tiny ? (d > 0 ? 1 : -1) * dir : 0;   // a change under 0.1 point / 1 % counts as no change
    var t = RATE[k] ? (d >= 0 ? "+" : "−") + d1(Math.abs(d) * 100) + " pts" : /genR|vivoR/.test(k) ? (d >= 0 ? "+" : "−") + d2(Math.abs(d) * 1000) + " /1,000" : /p50|p90|p99|mx/.test(k) ? (d >= 0 ? "+" : "−") + sec(Math.abs(d)) : a ? (d >= 0 ? "+" : "−") + d1(Math.abs(d / a) * 100) + " %" : "";
    return { d: d, t: t, good: good, rel: a ? d / a : null };
  }

  // ================================================================ the comparison
  // items: [{ D: digest, meta: line of the saved-reads list }]; opt.map = old username → new company (by hand), opt.apiMap = old API → new API
  function build(items, opt) {
    opt = opt || {}; items = items.slice().sort(function (x, y) { return (x.D.src === "old" ? 0 : 1) - (y.D.src === "old" ? 0 : 1) || String(x.D.from || "").localeCompare(String(y.D.from || "")); });   // old reads first, then by date
    var R = items.map(function (x, i) { var F = figures(x.D, x.meta); F.i = i; F.D = x.D; F.lab = (F.src === "old" ? "Old" : "New") + " · " + F.whoL + " · " + (F.from ? dt(F.from) + (F.to && F.to !== F.from ? " – " + dt(F.to) : "") : ""); F.short = (F.src === "old" ? "🟨 Old" : "🟦 New") + " " + (i + 1); return F; });
    var O = R.filter(function (r) { return r.src === "old"; }), N = R.filter(function (r) { return r.src === "new"; }), M = { reads: R, at: Date.now() };
    if (O.length && N.length) { M.mode = "on"; M.A = figures(merge(O), { f: {} }); M.B = figures(merge(N), { f: {} }); M.A.lab = O.length > 1 ? "Old APIs, " + O.length + " reads together" : O[0].lab; M.B.lab = N.length > 1 ? "New APIs, " + N.length + " reads together" : N[0].lab; M.A.src = "old"; M.B.src = "new"; M.nO = O.length; M.nN = N.length; }
    else { M.mode = "same"; M.A = R[0]; M.B = R[R.length - 1]; }
    // like for like? partners, periods and limits of the reads
    var W = [], whoS = {}, perS = {}; R.forEach(function (r) { whoS[nz(r.who) || "all"] = 1; perS[r.from + "|" + r.to] = 1; });
    var pm = partnerMatch(R, opt.map);
    if (Object.keys(whoS).length > 1) W.push(pm.common.length ? "The reads are of different partners. Totals and rates of the whole reads mix partners; the 🤝 partner table compares the " + pm.common.length + " partner" + (pm.common.length > 1 ? "s" : "") + " found in both, like for like." : "The reads are of different partners (" + R.map(function (r) { return r.whoL; }).join(" · ") + "), so no partner is in both. The figures show how each read did, not the same partner before and after.");
    if (Object.keys(perS).length > 1) W.push("The periods differ (" + R.map(function (r) { return r.days + " day" + (r.days > 1 ? "s" : ""); }).join(" · ") + " with requests). Compare the rates, times and per-day figures; the totals differ because the periods do.");
    R.forEach(function (r) { if (r.trunc) W.push(r.short + " stopped at its row limit, so it doesn't hold the whole period."); if (r.apiF) W.push(r.short + " was read for one API only (" + r.apiF + ")."); if (r.an < 200) W.push(r.short + " has only " + nI(r.an) + " answered requests: read its rates with care."); });
    if (M.mode === "on" && M.A.p50 == null && M.A.bands && M.nO > 1) W.push("Median and 90 % times can't be added up over several reads; the time bands can, so they are shown for the reads together.");
    M.warn = W; M.pm = pm; M.api = apiMatch(R, opt.apiMap || {}); M.top = topicMatch(R); M.say = verdicts(M); return M;
  }
  function partnerMatch(R, map) {
    var newNames = []; R.forEach(function (r) { if (r.src === "new") r.P.forEach(function (p) { if (newNames.indexOf(p.k) < 0) newNames.push(p.k); }); });
    var K = {}, order = [];
    R.forEach(function (r) { r.P.forEach(function (p) { var name = r.src === "old" && PF() ? PF().mapOf(p.k, newNames, map || {}) || p.k : p.k, k = nz(name) || "—", z = K[k]; if (!z) { z = K[k] = { k: name, al: {}, by: {} }; order.push(k); } z.al[p.k] = 1; var c = z.by[r.i] || (z.by[r.i] = { n: 0, ok: 0, fail: 0, nores: 0, tr: 0, blk: 0, p50: p.p50 }); c.n += p.n; c.ok += p.ok; c.fail += p.fail; c.nores += p.nores; c.tr += p.tr || 0; c.blk += p.blk || 0; }); });
    var L = order.map(function (k) { var z = K[k]; z.cnt = Object.keys(z.by).length; z.srcs = {}; Object.keys(z.by).forEach(function (i) { z.srcs[R[i].src] = 1; }); z.both = !!(z.srcs.old && z.srcs.new); z.al = Object.keys(z.al); z.tot = Object.keys(z.by).reduce(function (a, i) { return a + z.by[i].n; }, 0); return z; });
    L.sort(function (a, b) { return (b.both - a.both) || (b.cnt - a.cnt) || (b.tot - a.tot); });
    return { L: L, common: L.filter(function (z) { return R.some(function (r) { return r.src === "old"; }) && R.some(function (r) { return r.src === "new"; }) ? z.both : z.cnt > 1; }) };
  }
  function apiMatch(R, AM) {
    var K = {}, order = [];
    R.forEach(function (r) { r.api.forEach(function (a) { var nm = r.src === "old" ? AM[String(a.k).toLowerCase()] || a.k : a.k, k = nz(nm), z = K[k]; if (!z) { z = K[k] = { k: nm, al: {}, by: {} }; order.push(k); } z.al[a.k] = 1; var c = z.by[r.i] || (z.by[r.i] = { n: 0, ok: 0, fail: 0, p50: a.p50, p90: a.p90 }); c.n += a.n; c.ok += a.ok; c.fail += a.fail; }); });
    return order.map(function (k) { var z = K[k]; z.al = Object.keys(z.al); z.cnt = Object.keys(z.by).length; z.tot = Object.keys(z.by).reduce(function (a, i) { return a + z.by[i].n; }, 0); return z; }).sort(function (a, b) { return (b.cnt - a.cnt) || (b.tot - a.tot); });
  }
  function topicMatch(R) {
    var TOP = PF() ? PF().TOP.concat([{ id: "other", t: "Other reasons", fixed: "" }]) : [];
    return TOP.map(function (t) { var by = {}, any = 0; R.forEach(function (r) { var v = r.T[t.id] || 0; by[r.i] = { n: v, sf: div(v, r.fail), s1k: div(v, r.n) }; any += v; }); return { id: t.id, k: t.t, fixed: t.fixed || "", by: by, any: any }; }).filter(function (t) { return t.any > 0; });
  }
  // what changed, in words — only figures that both sides have
  function verdicts(M) {
    var a = M.A, b = M.B, L = [], on = M.mode === "on", A0 = on ? "the old APIs" : a.short, B0 = on ? "the new APIs" : b.short, ch = function (k) { return delta(k, a[k], b[k], dirOf(k)); };
    var x = ch("vr"); if (x) L.push([x.good > 0 ? "✅" : x.good < 0 ? "⚠️" : "•", "Success rate " + (x.d >= 0 ? "rose" : "fell") + " from <b>" + pct(a.vr) + "</b> on " + A0 + " to <b>" + pct(b.vr) + "</b> on " + B0 + " (" + x.t + ")."]);
    x = ch("fr"); if (x && a.fr != null && b.fr != null && a.n) { var av = Math.round(a.n * (a.fr - b.fr)); L.push([x.good > 0 ? "📉" : x.good < 0 ? "📈" : "•", "Failed requests: " + pct(a.fr) + " → " + pct(b.fr) + " of answered requests" + (av > 0 ? ". At the new rate, the " + nI(a.n) + " requests of " + A0 + " would have had about <b>" + nI(av) + " fewer failures</b>." : ".")]); }
    x = ch("genR"); if (x && (a.gen || b.gen)) L.push([x.good > 0 ? "🛡" : x.good < 0 ? "⚠️" : "•", "Errors without a clear reason (system error, time-out, busy): <b>" + per1k(a.genR) + "</b> → <b>" + per1k(b.genR) + "</b> per 1,000 requests."]);
    x = ch("named"); if (x) L.push(["🏷", pct(b.named) + " of failures on " + B0 + " name their reason, against " + pct(a.named) + " on " + A0 + "."]);
    x = ch("nrr"); if (x && (a.nores || b.nores)) L.push([x.good > 0 ? "📡" : x.good < 0 ? "⚠️" : "•", "No response logged: " + pct(a.nrr) + " → " + pct(b.nrr) + " of all requests."]);
    if (a.p50 != null && b.p50 != null) L.push([b.p50 <= a.p50 ? "⚡" : "🐢", "Median answer time: " + sec(a.p50) + " → <b>" + sec(b.p50) + "</b>" + (a.p90 != null && b.p90 != null ? "; 90 % within " + sec(a.p90) + " → " + sec(b.p90) : "") + "."]);
    else if (a.t2 != null && b.t2 != null) L.push([b.t2 >= a.t2 ? "⚡" : "🐢", "Answered within 2 seconds: " + pct(a.t2) + " → <b>" + pct(b.t2) + "</b>."]);
    else if (b.p50 != null) L.push(["⏱", B0 + " answer in " + sec(b.p50) + " (median). " + A0.charAt(0).toUpperCase() + A0.slice(1) + " have no answer time in the log, so the time can't be compared from these reads."]);
    if (b.pkM != null) L.push(["📶", B0 + " handled up to <b>" + nI(b.pkM) + " requests in one minute</b>" + (a.pkM != null ? " (" + A0 + ": " + nI(a.pkM) + ")" : "") + (b.busyFr != null && b.quietFr != null ? "; failure rate in the busiest hours " + pct(b.busyFr) + " against " + pct(b.quietFr) + " in the other hours" : "") + "."]);
    x = ch("rpb"); if (x) L.push([x.good > 0 ? "🔒" : x.good < 0 ? "⚠️" : "•", "Requests per blocked IMEI: " + d2(a.rpb) + " → <b>" + d2(b.rpb) + "</b>" + (b.after1 != null && a.after1 != null ? "; calls after an IMEI was blocked: " + d2(a.after1) + " → " + d2(b.after1) : "") + "."]);
    x = ch("br"); if (x) L.push([x.good > 0 ? "🎯" : x.good < 0 ? "⚠️" : "•", "Blocking success: " + pct(a.br) + " → <b>" + pct(b.br) + "</b> of IMEIs tried."]);
    var c = (M.pm.common || []).filter(function (z) { return z.both; }).slice(0, 3); c.forEach(function (z) { var o = null, w = null; M.reads.forEach(function (r) { var q = z.by[r.i]; if (!q) return; var t = r.src === "old" ? o || (o = { ok: 0, fail: 0 }) : w || (w = { ok: 0, fail: 0 }); t.ok += q.ok; t.fail += q.fail; }); if (o && w && o.ok + o.fail && w.ok + w.fail) L.push(["🤝", "<b>" + esc(z.k) + "</b> (same partner in both): success " + pct(o.ok / (o.ok + o.fail)) + " → " + pct(w.ok / (w.ok + w.fail)) + "."]); });
    return L.map(function (s) { s[1] = s[1].replace(/^(<b>)?([a-z])/, function (m, b, c) { return (b || "") + c.toUpperCase(); }); return s; });
  }
  function dirOf(k) { var d = 0; MET.forEach(function (g) { g[1].forEach(function (m) { if (m[0] === k) d = m[3]; }); }); return d; }

  // ================================================================ the screen
  var CSS = ".lcx .lc-tb{width:100%;border-collapse:collapse;font-size:12.5px}.lcx .lc-tb th{font-size:11px;color:#5F6485;text-align:right;padding:6px 7px;border-bottom:2px solid #DADDF0;white-space:nowrap;vertical-align:bottom}.lcx .lc-tb th:first-child{text-align:left}.lcx .lc-tb td{padding:6px 7px;border-bottom:1px solid #EEF0F6;text-align:right;white-space:nowrap}.lcx .lc-tb td:first-child{text-align:left;white-space:normal;min-width:170px}.lcx .lc-tb tr.g td{background:#F3F4FB;font-weight:800;color:#23264A;text-align:left}" +
    ".lcx .up{color:#13693F;font-weight:800}.lcx .dn{color:#B42318;font-weight:800}.lcx .nt{color:#5F6485}.lcx .lc-k{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-top:8px}.lcx .lc-k>div{background:#F6F7FC;border-radius:14px;padding:11px 12px}.lcx .lc-k b{display:block;font-size:12px;color:#5F6485;font-weight:700}.lcx .lc-k .v{display:flex;gap:6px;align-items:baseline;margin-top:4px;flex-wrap:wrap}.lcx .lc-k .o{font-size:14px;color:#8A6D00;font-weight:800}.lcx .lc-k .n{font-size:20px;color:#1D2FA8;font-weight:900}.lcx .lc-k .d{font-size:11.5px;margin-top:3px}" +
    ".lcx .lc-w{border-left:4px solid #B54708;background:#FFF8EC}.lcx .lc-say{display:grid;gap:7px;margin-top:6px}.lcx .lc-say div{display:flex;gap:9px;font-size:13px;line-height:1.5}.lcx .lc-say i{font-style:normal;flex:0 0 22px}.lcx .lc-ch{margin-top:8px}.lcx .lc-bar{display:grid;grid-template-columns:minmax(110px,36%) 1fr 62px;gap:8px;align-items:center;font-size:12px;margin:3px 0}.lcx .lc-bar .t{height:12px;border-radius:6px;background:#EEF0F6;overflow:hidden}.lcx .lc-bar .t i{display:block;height:100%;border-radius:6px}.lcx .lc-bar span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
    ".lcx .lc-st{display:flex;height:16px;border-radius:8px;overflow:hidden;background:#EEF0F6}.lcx .lc-st i{display:block;height:100%}.lcx .lc-lg{display:flex;gap:10px;flex-wrap:wrap;font-size:11.5px;color:#5F6485;margin-top:6px}.lcx .lc-lg span{display:flex;gap:4px;align-items:center}.lcx .lc-lg em{display:inline-block;width:10px;height:10px;border-radius:3px}.lcx .sx{overflow-x:auto;-webkit-overflow-scrolling:touch}.lcx .lc-ask{width:100%;box-sizing:border-box;border:1px solid #D7DAEA;border-radius:12px;padding:9px 11px;font:inherit;font-size:13px;min-height:56px}";
  var COLS = ["#B7791F", "#2B4ACB", "#0E9384", "#9E3FD1", "#D9480F", "#1F7A1F", "#C2185B", "#5B6475"];
  function colOf(r) { return r.src === "old" ? ["#B7791F", "#D69E2E", "#8A5A00", "#E0A93B"][r.i % 4] : ["#2B4ACB", "#0E9384", "#5B3FD1", "#1D7FD1"][r.i % 4]; }

  function mount(el, M, ctx) {
    G.LOGCMP.last = M; try { localStorage.setItem("pp-cmp-last", JSON.stringify(slim(M))); } catch (e) { }
    if (!document.getElementById("lccss")) { var st = document.createElement("style"); st.id = "lccss"; st.textContent = CSS; document.head.appendChild(st); }
    var R = M.reads, on = M.mode === "on", X = [], cols = R.slice();
    var tbl = function (title, head, rows, note, raw) { var k = X.push({ title: title, head: head.map(strip), rows: rows.map(function (r) { return r.map(strip); }) }) - 1; return '<div class="card" style="margin-top:8px"><div class="tbh"><b>' + esc(title) + '</b><span class="tbx"><button class="btn sec" style="padding:3px 8px;font-size:11.5px" data-lx="' + k + '" data-f="xlsx">⬇ Excel</button><button class="btn sec" style="padding:3px 8px;font-size:11.5px" data-lx="' + k + '" data-f="csv">CSV</button></span></div>' + (note ? '<div class="muted" style="font-size:12px;margin-top:2px">' + note + "</div>" : "") + '<div class="sx" style="margin-top:6px"><table class="lc-tb"><tr>' + head.map(function (h) { return "<th>" + h + "</th>"; }).join("") + "</tr>" + (raw || rows.map(function (r) { return "<tr>" + r.map(function (c) { return "<td>" + c + "</td>"; }).join("") + "</tr>"; }).join("")) + "</table></div></div>"; };
    var dcell = function (x) { return !x ? '<span class="nt">—</span>' : '<span class="' + (x.good > 0 ? "up" : x.good < 0 ? "dn" : "nt") + '">' + esc(x.t) + "</span>"; };
    // the key figures: before → after
    var KEY = [["vr", "Success rate"], ["fr", "Failure rate"], ["genR", "Unclear errors /1,000 req."], ["named", "Failures with a reason"], ["p50", "Median answer time"], ["t2", "Answered within 2 s"], ["pkM", "Peak per minute (handled)"], ["rpb", "Requests per blocked IMEI"], ["nrr", "No response logged"], ["perDay", "Requests per day"]];
    var fmtK = {}; MET.forEach(function (g) { g[1].forEach(function (m) { fmtK[m[0]] = m; }); });
    var kp = KEY.filter(function (k) { return M.A[k[0]] != null || M.B[k[0]] != null; }).map(function (k) { var m = fmtK[k[0]], x = delta(k[0], M.A[k[0]], M.B[k[0]], m[3]); return "<div><b>" + esc(k[1]) + '</b><div class="v"><span class="o">' + m[2](M.A[k[0]]) + '</span><span class="nt">→</span><span class="n">' + m[2](M.B[k[0]]) + '</span></div><div class="d">' + dcell(x) + "</div></div>"; }).join("");
    // the full matrix
    var head = ["Measure"].concat(cols.map(function (r) { return '<span style="color:' + colOf(r) + '">' + esc(r.short) + "</span>"; })).concat(on && (M.nO > 1 || M.nN > 1) ? ["Old together", "New together"] : []).concat(["Change " + (on ? "old → new" : esc(M.A.short) + " → " + esc(M.B.short))]);
    var rows = [], raw = "";
    MET.forEach(function (g) {
      raw += '<tr class="g"><td colspan="' + head.length + '">' + esc(g[0]) + "</td></tr>"; rows.push([g[0]]);
      g[1].forEach(function (m) { var vals = cols.map(function (r) { return m[2](r[m[0]]); }); if (vals.every(function (v) { return v === "—"; }) && M.A[m[0]] == null) return; var ex = on && (M.nO > 1 || M.nN > 1) ? [m[2](M.A[m[0]]), m[2](M.B[m[0]])] : [], x = delta(m[0], M.A[m[0]], M.B[m[0]], m[3]), r = [esc(m[1])].concat(vals, ex, [dcell(x)]); rows.push(r); raw += "<tr>" + r.map(function (c) { return "<td>" + c + "</td>"; }).join("") + "</tr>"; });
    });
    var readsTbl = tbl("📚 The selected reads", ["Read", "Source", "Partner filter", "Period", "Days with requests", "Requests", "Saved"], R.map(function (r) { return ['<b style="color:' + colOf(r) + '">' + esc(r.short) + "</b>", r.src === "old" ? "Old · Imei Opera Logs" : "New · vWork EMI log", esc(r.whoL), esc(r.from ? dt(r.from) + " – " + dt(r.to) : "—"), nI(r.days), nI(r.n) + (r.trunc ? " ⚠" : ""), esc(r.at ? new Date(r.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "")]; }));
    // charts drawn here (simple bars, so they read the same on a phone)
    var bars = function (title, key, fmt, note) { var L = cols.filter(function (r) { return r[key] != null; }); if (!L.length) return ""; var mx = Math.max.apply(null, L.map(function (r) { return Math.abs(r[key]); })) || 1; return '<div class="lc-ch"><b style="font-size:12.5px">' + esc(title) + "</b>" + (note ? '<span class="muted" style="font-size:11.5px"> · ' + note + "</span>" : "") + L.map(function (r) { return '<div class="lc-bar"><span title="' + esc(r.lab) + '">' + esc(r.short + " · " + r.whoL) + '</span><span class="t"><i style="width:' + Math.max(2, Math.abs(r[key]) / mx * 100) + "%;background:" + colOf(r) + '"></i></span><b>' + fmt(r[key]) + "</b></div>"; }).join("") + "</div>"; };
    var stack = function (title, parts, legend) { var L = cols.filter(function (r) { return parts(r); }); if (!L.length) return ""; return '<div class="lc-ch"><b style="font-size:12.5px">' + esc(title) + "</b>" + L.map(function (r) { var P = parts(r), t = P.reduce(function (a, p) { return a + p[1]; }, 0) || 1; return '<div class="lc-bar"><span>' + esc(r.short + " · " + r.whoL) + '</span><span class="lc-st">' + P.map(function (p) { return '<i title="' + esc(p[0] + " " + pct(p[1] / t)) + '" style="width:' + p[1] / t * 100 + "%;background:" + p[2] + '"></i>'; }).join("") + "</span><b>" + nI(t) + "</b></div>"; }).join("") + '<div class="lc-lg">' + legend.map(function (l) { return "<span><em style=\"background:" + l[1] + '"></em>' + esc(l[0]) + "</span>"; }).join("") + "</div></div>"; };
    var BC = ["#12B76A", "#6CE9A6", "#FEC84B", "#FDB022", "#F79009", "#D92D20"], BL = ["≤ 0.5 s", "0.5–1 s", "1–2 s", "2–3 s", "3–6 s", "> 6 s"];
    var hours = function () { var L = cols.filter(function (r) { return r.hn && r.hn.some(Boolean); }); if (!L.length) return ""; var w = 600, h = 170, mx = 0; L.forEach(function (r) { var t = r.hn.reduce(function (a, v) { return a + v; }, 0) || 1; r._hs = r.hn.map(function (v) { return v / t; }); mx = Math.max(mx, Math.max.apply(null, r._hs)); }); mx = mx || 1;
      var s = '<svg viewBox="0 0 ' + w + " " + (h + 24) + '" style="width:100%;height:auto">'; for (var i = 0; i < 24; i += 3) s += '<text x="' + (20 + i * (w - 30) / 23) + '" y="' + (h + 18) + '" font-size="11" fill="#6B7090" text-anchor="middle">' + (i < 10 ? "0" : "") + i + "</text>";
      L.forEach(function (r) { s += '<polyline fill="none" stroke="' + colOf(r) + '" stroke-width="2.5" points="' + r._hs.map(function (v, i) { return (20 + i * (w - 30) / 23).toFixed(1) + "," + (h - v / mx * (h - 10)).toFixed(1); }).join(" ") + '"/>'; });
      return '<div class="lc-ch"><b style="font-size:12.5px">🕐 Load through the day</b><span class="muted" style="font-size:11.5px"> · share of each read\'s requests by hour, so reads of different size compare</span>' + s + '</svg><div class="lc-lg">' + L.map(function (r) { return '<span><em style="background:' + colOf(r) + '"></em>' + esc(r.short + " · " + r.whoL) + "</span>"; }).join("") + "</div></div>"; };
    var charts = '<div class="card" style="margin-top:8px"><b>📊 Side by side</b>' + bars("Success rate", "vr", pct) + bars("Failure rate", "fr", pct) + bars("Errors without a clear reason", "genR", per1k, "per 1,000 requests") + bars("No response logged", "nrr", pct) + bars("Median answer time", "p50", sec) + bars("Requests per active day", "perDay", nI) + bars("Most requests in one minute", "pkM", nI) + bars("Requests per blocked IMEI", "rpb", d2) +
      stack("Request status", function (r) { return r.n ? [["Success", r.ok, "#12B76A"], ["Failed with a named reason", r.fail - Math.min(r.fail, r.gen), "#FDB022"], ["Failed without a clear reason", Math.min(r.fail, r.gen), "#D92D20"], ["No response logged", r.nores, "#98A2B3"]] : null; }, [["Success", "#12B76A"], ["Failed with a named reason", "#FDB022"], ["Failed without a clear reason", "#D92D20"], ["No response logged", "#98A2B3"]]) +
      stack("Answer time bands", function (r) { return r.bands ? r.bands.map(function (v, i) { return [BL[i], v, BC[i]]; }) : null; }, BL.map(function (l, i) { return [l, BC[i]]; })) + hours() + "</div>";
    // partners, APIs, topics, errors
    var pcol = cols.map(function (r) { return esc(r.short); });
    var pmT = tbl("🤝 Partners in the reads — requests · success", ["Partner"].concat(pcol), M.pm.L.slice(0, 60).map(function (z) { return ["<b>" + esc(z.k) + "</b>" + (z.both ? ' <span class="pill g">old and new</span>' : "") + (z.al.length > 1 || z.al[0] !== z.k ? '<div class="muted" style="font-size:11px">' + esc(z.al.join(", ")) + "</div>" : "")].concat(cols.map(function (r) { var q = z.by[r.i]; return q ? nI(q.n) + " · " + pct(div(q.ok, q.ok + q.fail)) : "—"; })); }), M.pm.common.length ? "Partners found in more than one read come first: those are like-for-like. Old usernames are matched to new company names where they are clearly the same partner." : "No partner is in more than one read.");
    var apT = tbl("🔌 APIs — requests · success · median time", ["API (new name)"].concat(pcol), M.api.slice(0, 40).map(function (z) { return ["<b>" + esc(z.k) + "</b>" + (z.al.length > 1 || z.al[0] !== z.k ? '<div class="muted" style="font-size:11px">' + esc(z.al.join(", ")) + "</div>" : "")].concat(cols.map(function (r) { var q = z.by[r.i]; return q ? nI(q.n) + " · " + pct(div(q.ok, q.ok + q.fail)) + (q.p50 != null ? " · " + sec(q.p50) : "") : "—"; })); }), "Old API names are shown under the new API that does the same job.");
    var toT = tbl("🧩 Failures by topic — share of failures · per 1,000 requests", ["Topic"].concat(pcol).concat(["What the new APIs changed"]), M.top.map(function (t) { return ["<b>" + esc(t.k) + "</b>"].concat(cols.map(function (r) { var q = t.by[r.i]; return q && q.n ? nI(q.n) + " · " + pct(q.sf) + " · " + per1k(q.s1k) : "—"; }), ['<span style="white-space:normal;display:block;min-width:220px">' + esc(t.fixed) + "</span>"]); }), "The same problem in both worlds: old texts and new error codes are grouped into one topic.");
    var erT = tbl("❌ Most frequent failures in each read", ["Read", "Error text", "Code", "Failed", "Share of the read's failures"], [].concat.apply([], cols.map(function (r) { return r.err.slice(0, 8).map(function (e) { return ['<b style="color:' + colOf(r) + '">' + esc(r.short) + "</b>", '<span style="white-space:normal">' + esc(e.k) + "</span>", esc(e.ec || e.code || ""), nI(e.n), pct(div(e.n, r.fail))]; }); })));
    var dayL = []; cols.forEach(function (r) { r.dl.forEach(function (d) { var a = r.dm[d]; dayL.push(['<b style="color:' + colOf(r) + '">' + esc(r.short) + "</b>", d, nI(a[0]), nI(a[1]), nI(a[2]), pct(div(a[1], a[1] + a[2]))]); }); });
    var dyT = dayL.length && dayL.length <= 1200 ? tbl("📅 Day by day", ["Read", "Day", "Requests", "Success", "Failed", "Success rate"], dayL) : "";
    var sayH = M.say.length ? '<div class="card" style="margin-top:8px"><b>🧭 What changed</b><div class="lc-say">' + M.say.map(function (s) { return "<div><i>" + s[0] + "</i><span>" + s[1] + "</span></div>"; }).join("") + "</div></div>" : "";
    el.innerHTML = '<div class="lcx"><div class="card" style="margin-top:12px"><div class="row" style="gap:6px;flex-wrap:wrap"><b>🔀 Comparison of ' + R.length + " saved reads</b>" + '<button class="btn sec" id="lcback" style="margin-left:auto;padding:5px 10px;font-size:12.5px">✕ Close</button></div>' +
      '<div class="muted" style="font-size:12.5px;margin-top:4px">' + (on ? "Before = " + esc(M.A.lab) + " · After = " + esc(M.B.lab) : "Before = " + esc(M.A.lab) + " · After = " + esc(M.B.lab)) + "</div>" +
      '<div class="lc-k">' + kp + "</div>" +
      '<div class="lgbt" style="margin-top:10px"><button class="btn pri" id="lcai">📊 AI dashboard</button><button class="btn pri" id="lcask" style="background:#5B2BA6">💬 Ask AI about this comparison</button><button class="btn pri" id="lccr" style="background:#0E7C66">📄 Comparison one-pagers</button><button class="btn sec" id="lcxl">⬇ Excel (all tables)</button></div>' +
      '<div id="lcasko"></div></div>' +
      (M.warn.length ? '<div class="card lc-w" style="margin-top:8px"><b>⚖️ How alike are these reads?</b><div class="lc-say">' + M.warn.map(function (w) { return "<div><i>•</i><span>" + esc(w) + "</span></div>"; }).join("") + "</div></div>" : "") +
      sayH + readsTbl + tbl("🧮 All measures side by side", head, rows.filter(function (r) { return r.length > 1; }), "Green = better, red = worse, for measures where higher or lower is clearly better. Rates are of answered requests unless said otherwise.", raw) + charts + pmT + apT + toT + erT + dyT + "</div>";
    var q = function (id) { return el.querySelector("#" + id); };
    [].forEach.call(el.querySelectorAll("[data-lx]"), function (b) { b.onclick = function () { var T = X[+b.dataset.lx]; ctx.exp(T.title, T.head, T.rows.filter(function (r) { return r.length > 1; }), b.dataset.f); }; });
    q("lcback").onclick = function () { ctx.close(); };
    q("lcxl").onclick = function () { ctx.book(X.map(function (T) { return { name: strip(T.title).replace(/[^\w ]+/g, "").trim().slice(0, 30) || "Table", rows: [T.head].concat(T.rows) }; }), "API_log_comparison"); };
    q("lcai").onclick = function () { aiDash(M, ctx); };
    q("lcask").onclick = function () { ask(M, ctx, q("lcasko")); };
    q("lccr").onclick = function () { ctx.creatives(M); };
  }
  function strip(s) { return String(s == null ? "" : s).replace(/<div[^>]*>/g, " · ").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim(); }
  // the comparison as text and tables (AI dashboard, Ask AI)
  function asText(M) {
    var L = ["Comparison of " + M.reads.length + " saved API log reads of vivo's EMI partner APIs (OLD = SOAP Imei Opera Logs, NEW = JSON vWork EMI log)."];
    M.reads.forEach(function (r) { L.push(r.short + ": " + r.lab + "; " + r.days + " days with requests; " + r.n + " requests, " + r.ok + " ok, " + r.fail + " failed, " + r.nores + " no response" + (r.trunc ? "; stopped at its row limit" : "")); });
    if (M.mode === "on") L.push("BEFORE = " + M.A.lab + "; AFTER = " + M.B.lab + ".");
    L.push("How alike: " + (M.warn.length ? M.warn.join(" ") : "same partner filter and period."));
    L.push("What changed: " + M.say.map(function (s) { return strip(s[1]); }).join(" "));
    return L.join("\n");
  }
  function matrix(M) { var R = M.reads, out = [["Measure"].concat(R.map(function (r) { return r.short; })).concat(["Before", "After", "Change"])]; MET.forEach(function (g) { g[1].forEach(function (m) { if (R.every(function (r) { return r[m[0]] == null; })) return; var x = delta(m[0], M.A[m[0]], M.B[m[0]], m[3]); out.push([m[1]].concat(R.map(function (r) { return m[2](r[m[0]]); }), [m[2](M.A[m[0]]), m[2](M.B[m[0]]), x ? x.t : "—"])); }); }); return out; }
  function aiDash(M, ctx) {
    if (!G.AIDASH) return ctx.toast("Refresh the page and try again"); var mx = matrix(M);
    G.AIDASH.open({ tool: "apilogs-cmp", title: "API logs compared · " + M.reads.length + " reads", api: ctx.api, toast: ctx.toast, download: ctx.download, tabs: [],
      focus: [["all", "🧭 Old vs new — overall"], ["err", "🛡 Service errors & failures"], ["load", "📶 Load & response time"], ["partner", "🤝 Partner by partner"], ["act", "✅ What to do next"]],
      sections: function () { return [
        { name: "Comparison summary", text: asText(M), tables: [] },
        { name: "All measures", text: "", tables: [{ name: "All measures", head: mx[0], rows: mx.slice(1) }] },
        { name: "Partners", text: "", tables: [{ name: "Partners (requests / success)", head: ["Partner"].concat(M.reads.map(function (r) { return r.short; })), rows: M.pm.L.slice(0, 30).map(function (z) { return [z.k + (z.both ? " (old and new)" : "")].concat(M.reads.map(function (r) { var q = z.by[r.i]; return q ? q.n + " / " + pct(div(q.ok, q.ok + q.fail)) : "—"; })); }) }] },
        { name: "Failure topics", text: "", tables: [{ name: "Failures by topic (failed / share of failures)", head: ["Topic"].concat(M.reads.map(function (r) { return r.short; })), rows: M.top.map(function (t) { return [t.k].concat(M.reads.map(function (r) { var q = t.by[r.i]; return q && q.n ? q.n + " / " + pct(q.sf) : "—"; })); }) }] },
        { name: "APIs", text: "", tables: [{ name: "APIs (requests / success / median)", head: ["API"].concat(M.reads.map(function (r) { return r.short; })), rows: M.api.slice(0, 25).map(function (z) { return [z.k].concat(M.reads.map(function (r) { var q = z.by[r.i]; return q ? q.n + " / " + pct(div(q.ok, q.ok + q.fail)) + (q.p50 != null ? " / " + sec(q.p50) : "") : "—"; })); }) }] }
      ]; } });
  }
  function ask(M, ctx, out) {
    out.innerHTML = '<div class="card" style="margin-top:8px"><textarea class="lc-ask" id="lcq" placeholder="e.g. How much did the new APIs reduce service errors? Which partner improved most? Is the load handled better at peak hours?"></textarea><div class="bar2"><button class="btn pri" id="lcqgo">Ask</button></div><div id="lcqa"></div></div>';
    var hist = []; out.querySelector("#lcqgo").onclick = function () {
      var qq = out.querySelector("#lcq").value.trim(); if (!qq) return; var a = out.querySelector("#lcqa"); a.innerHTML = '<div class="loading"><div class="spin"></div>Thinking…</div>';
      var res = { measures: matrix(M), partners: M.pm.L.slice(0, 40).map(function (z) { var o = { partner: z.k, in_old_and_new: z.both }; M.reads.forEach(function (r) { var q = z.by[r.i]; if (q) o[r.short] = { requests: q.n, ok: q.ok, failed: q.fail, success: pct(div(q.ok, q.ok + q.fail)) }; }); return o; }), topics: M.top.map(function (t) { var o = { topic: t.k, new_api_change: t.fixed }; M.reads.forEach(function (r) { var q = t.by[r.i]; if (q && q.n) o[r.short] = q.n; }); return o; }), top_errors: M.reads.map(function (r) { return { read: r.short, errors: r.err.slice(0, 8).map(function (e) { return [e.k, e.ec || "", e.n]; }) }; }) };
      ctx.api({ action: "pp-log-chat", mode: "answer", q: qq, summary: asText(M), results: JSON.stringify(res), hist: hist }).then(function (r) { if (!r || !r.ok) { a.innerHTML = '<div class="err">' + esc((r && r.error) || "The AI didn't answer") + "</div>"; return; } hist.push({ q: qq, a: r.answer }); a.innerHTML = '<div style="margin-top:8px">' + ctx.md(r.answer) + "</div>"; }, function (e) { a.innerHTML = '<div class="err">' + esc(e && e.message || e) + "</div>"; });
    };
  }
  // what the one-pagers keep of a comparison (small enough for the device's storage)
  function slim(M) {
    var keep = ["src", "short", "lab", "whoL", "from", "to", "days", "n", "ok", "fail", "nores", "vr", "fr", "nrr", "perDay", "ims", "rpi", "gen", "genR", "vivoR", "named", "nErr", "p50", "p90", "t1", "t2", "s6", "bands", "pkM", "pkS", "pkH", "pkHN", "busyFr", "quietFr", "hn", "tr", "blk", "br", "rpb", "after1", "need1", "ub", "nP", "nApi", "trunc"], pick = function (r) { var o = {}; keep.forEach(function (k) { if (r[k] != null) o[k] = r[k]; }); return o; };
    return { at: M.at, mode: M.mode, A: pick(M.A), B: pick(M.B), reads: M.reads.map(pick), warn: M.warn, say: M.say.map(function (s) { return [s[0], strip(s[1])]; }), top: M.top.slice(0, 10).map(function (t) { var o = { k: t.k, fixed: t.fixed, a: 0, b: 0 }; M.reads.forEach(function (r) { var q = t.by[r.i]; if (!q) return; if (M.mode !== "on" ? r.i === 0 : r.src === "old") o.a += q.n; else o.b += q.n; }); return o; }),
      pm: M.pm.L.filter(function (z) { return z.cnt > 1; }).slice(0, 12).map(function (z) { var o = { k: z.k, a: [0, 0], b: [0, 0] }; M.reads.forEach(function (r) { var q = z.by[r.i]; if (!q) return; var t = (M.mode === "on" ? r.src === "old" : r.i === 0) ? o.a : o.b; t[0] += q.ok; t[1] += q.fail; }); return o; }) };
  }
  function lastSlim() { if (G.LOGCMP.last) return slim(G.LOGCMP.last); try { return JSON.parse(localStorage.getItem("pp-cmp-last") || "null"); } catch (e) { return null; } }
  G.LOGCMP = { build: build, mount: mount, figures: figures, merge: merge, delta: delta, MET: MET, slim: slim, lastSlim: lastSlim, asText: asText, matrix: matrix, u: { nI: nI, pct: pct, sec: sec, d2: d2, per1k: per1k, dt: dt }, last: null };
})(window);
