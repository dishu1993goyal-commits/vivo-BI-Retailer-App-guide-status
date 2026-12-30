  // 💳 EMI validation detail: read exactly like 🛡️ Product permissions → 📋 EMI validation report. The same job ({ mode: "evd", f, max, big, parts }),
  // the same reader in vWork (vivo_evd.js), the same filters and the same clean-up afterwards (evCols / evModels are taken over from prodperm.src.html when the page is built).
  // Only then the rows are packed into the blocks of this tool, so rows, matrix, dashboard, Ask AI, Excel and the comparison with the inventory work on them as before.
  /*@@ENGINE@@*/
  /*@@PPFN:evCols,evModels@@*/
  function evdOn() { return REP === "emi"; }
  // the form of this tab → the filters of Product permissions (evKeepF there): from / to, company, finance, ageing, late, pre, channel, agent, product, imeis
  function evdF(f, at) {
    f = f || {}; var lab = function (x) { return String(typeof x === "string" ? x : x && x.l || "").trim(); }, L = function (k) { var o = []; [].concat(f[k] || []).forEach(function (x) { var l = lab(x); if (l && o.indexOf(l) < 0) o.push(l); }); return o; }, one = function (k) { return L(k)[0] || ""; }, p = f.period, a = "", b = "";
    if (p && p.p) { var s = spanOf(p.p, at); a = s[0]; b = s[1]; } else if (p) { a = p.a || p.b || ""; b = p.b || p.a || ""; }
    var prod = []; L("product").forEach(function (x) { mdSplit([x]).forEach(function (m) { if (prod.indexOf(m) < 0) prod.push(m); }); });
    var ims = [].concat(f.codes || []).map(function (x) { return String(x).replace(/\D/g, ""); }).filter(function (x, i, A) { return x.length >= 14 && A.indexOf(x) === i; });
    return { from: a, to: b, company: L("company"), finance: L("finance"), ageing: L("ageing"), late: one("late"), pre: one("pre"), channel: L("channel"), agent: L("agent"), product: prod, imeis: ims.slice(0, 500), more: ims.length > 500 ? ims.length - 500 : 0 };
  }
  function evdJob(id, f) {
    var F = evdF(f), more = F.more; delete F.more; var job = { id: id, mode: "evd", f: F, max: 1000000 };
    if (BB && (BB.helper || typeof BB.part === "function")) job.big = 1;
    if (BB && typeof BB.part === "function") job.parts = 1;
    var st = !INAPP; try { st = st || !!(BB && BB.stream && BB.stream()); } catch (e) { }
    if (job.big && st) { job.pack = 1; job.max = 2500000; }   // 📦 up to 25 lakh rows: the reader packs them into this tool's blocks and hands them out while it reads (as the inventory reader does)
    return { job: job, more: more };
  }
  // the answer of vivo_evd.js → the rows (also in parts), the filters vWork's form didn't take applied as in Product permissions, then packed
  async function finEvd(r, h) {
    var R = RUN, id = R.id, F = (R.job && R.job.f) || r.f || evdF(R.o.f || {}), heads = (r.heads || []).map(function (x) { return String(x == null ? "" : x); }), rows = r.rows || [], notes = [], i, p;
    if (r.parts > 0 && BB && typeof BB.part === "function") {
      var all = []; for (i = 0; i < r.parts; i++) { p = ""; try { p = BB.part(id, i) || ""; } catch (e) { } if (!p) break; try { all = all.concat(JSON.parse(p)); } catch (e) { break; } R.msg = "Taking over the rows… " + Math.round((i + 1) / r.parts * 100) + "%"; paintRun(); if (i % 8 === 7) await new Promise(function (q) { setTimeout(q, 0); }); }
      rows = r.sum && r.nSample != null ? all.slice(0, r.nSample) : all; var want = r.sum && r.nSample != null ? r.nSample : r.n; if (want && rows.length < want) notes.push("only " + NF(rows.length) + " of " + NF(want) + " rows reached the app, please fetch again");
    }
    var log = []; try { var dg = r.diag || {}; log = (dg.dbg || []).map(String).concat((dg.lf || []).map(function (x) { return "BI filter: " + x; }), ["fast read: " + (dg.fast ? "yes" : "no" + (dg.err ? " (" + dg.err + ")" : "")), "message: " + (r.msg || "")]); } catch (e) { }
    var bad = function (m) { var e = new Error(r.msg || m); e.log = log; return e; };
    if (r.pkd && heads.length) return finPk(r, heads, log, notes);
    if (!rows.length || !heads.length) { if (r.s === "stopped") throw bad("Stopped"); if (r.s === "done") { var e0 = new Error("vWork has no EMI validations for these filters"); e0.log = log; throw e0; } throw bad("vWork couldn't be read"); }
    var n0 = rows.length, cut = r.sum ? Math.max(+r.total || 0, +(r.sum && r.sum.total) || 0) : 0;
    // filters vWork's form didn't take (r.cf) are applied here, on the rows, so the read still matches what was asked (as evGot in Product permissions)
    var miss = {}; (r.cf || []).forEach(function (c) { miss[String(c).split(":")[0].trim().toLowerCase()] = 1; });
    if (Object.keys(miss).length) {
      var C = evCols(heads), has = function (v, L) { v = String(v || "").toLowerCase(); return L.some(function (w) { w = String(w).toLowerCase(); return v === w || v.indexOf(w) >= 0; }); };
      [["company", "company"], ["finance", "finance"], ["ageing", "ageing"], ["channel", "channel"], ["agent", "agent"]].forEach(function (q) { var L = F[q[0]] || []; if (miss[q[0]] && L.length && C[q[1]] >= 0) rows = rows.filter(function (x) { return has(x[C[q[1]]], L); }); });
      if (miss.product && !(r.pk && r.pk.length) && (F.product || []).length) { var pi = heads.findIndex(function (x) { return /^product\s*name$/i.test(x.trim()); }); if (pi < 0) pi = C.model; if (pi >= 0) { var sn = {}; rows.forEach(function (x) { sn[x[pi]] = 1; }); var ok2 = evModels(Object.keys(sn), F.product); if (ok2) rows = rows.filter(function (x) { return ok2[x[pi]]; }); } }
      [["late", "late"], ["pre", "pre"]].forEach(function (q) { if (miss[q[0]] && F[q[0]] && C[q[1]] >= 0) rows = rows.filter(function (x) { return String(x[C[q[1]]]).trim().toLowerCase() === F[q[0]].toLowerCase(); }); });
      if (miss.imei && (F.imeis || []).length && C.imei >= 0) rows = rows.filter(function (x) { return F.imeis.indexOf(String(x[C.imei]).replace(/\D/g, "")) >= 0; });
      if (rows.length !== n0) notes.push(NF(n0 - rows.length) + " rows removed by the BI app (" + Object.keys(miss).join(", ") + ": filters vWork didn't take)");
    }
    if (R.more) notes.push("only the first 500 IMEIs were asked, as in Product permissions (" + NF(R.more) + " more were left out)");
    if (cut) notes.push("As in Product permissions, the reader hands out the first " + NF(n0) + " validations with every column. A shorter Validation Period brings all of them");
    // packed into this tool's blocks, 20,000 rows each, with vWork's own headings
    var EN = invEngine(), C2 = heads.map(function (x, k) { return [x, "c" + k, "", 0, ""]; }), key = heads.findIndex(function (x) { return /^imei\s*1?$/i.test(x.trim()); });
    EN.spec({ lp: ["x"], cols: C2, paths: heads.map(function (x, k) { return [String(k)]; }), key: key, nv: heads.length });
    var per = { co: "All India", T: cut || (rows.length === n0 ? Math.max(+r.total || 0, rows.length) : rows.length), n: rows.length, short: 0, cut: cut ? cut : 0, err: "", how: "evd", ms: 0, z: 0, parts: 1, b: [] }, nb = 0, sz = 0, x;
    if (!cut && per.T > per.n) per.short = per.T - per.n;
    for (x = 0; x < rows.length; x += 20000) {
      R.msg = "Packing the rows… " + Math.round(x / rows.length * 100) + "%"; paintRun();
      EN.keep("s" + x, { x: rows.slice(x, x + 20000).map(function (q) { var o = {}; for (var k = 0; k < heads.length; k++) o[k] = q[k] == null ? "" : q[k]; return o; }) });
      var pk = await EN.pack(["s" + x], { co: 0 }); await wk("put", { id: id, L: [{ i: nb, b: btoa1(pk.buf) }] }); per.b.push(nb); nb++; sz += pk.buf.length; R.n += pk.n; R.sz += pk.buf.length;
    }
    per.ms = Date.now() - R.t0;
    var msg = (r.msg || "") + (notes.length ? " · " + notes.join(" · ") : "");
    var meta = { id: id, rep: "emi", evd: 1, evn: notes.length ? notes.join(". ") + "." : undefined, name: R.o.name || "", by: G.me, at: R.t0, done: Date.now(), f: R.o.f || {}, xf: (R.o.xf || []).slice(), ft: ftext(R.o.f || {}, R.o.xf, "emi"), cos: ["All India"], cols: heads.map(function (x, k) { return { h: x, f: "c" + k, x: 0 }; }), nv: heads.length, key: key, per: [per], twice: [], fix: {}, n: rows.length, T: per.T, nb: nb, sz: sz, ms: per.ms, st: r.s === "stopped" ? "stopped" : "done", msg: msg, src: R.o.src || (INAPP ? "app" : "web"), sid: R.o.sid || "", log: log, hb: "", rv: "evd" };
    emiHeads(meta); await wk("meta", { meta: meta }); LOC[id] = meta;
    if (meta.n) try { await wk("open", { id: id }); if (meta.xf.some(function (c) { return c.md; })) await aftMd(meta); await emiCos(meta); } catch (e) { }
    endRun(null, { id: id, meta: meta, r: r }); if (!R.o.nosync) push(id); if (!BG) setTimeout(function () { digest(id).catch(function () { }); }, 2600);
  }
  // 📦 packed read: the blocks came while vWork was being read (__biBotPart → takeBlocks); the reader already kept only the rows of the filters
  async function finPk(r, heads, log, notes) {
    var R = RUN, id = R.id, P = r.pkd, i, miss = [], key = heads.findIndex(function (x) { return /^imei\s*1?$/i.test(x.trim()); });
    await R.put; if (R.err) throw new Error(R.err);
    for (i = 0; i < P.nb; i++) if (!R.got[i]) miss.push(i); if (miss.length) { var hv = await wk("has", { id: id }); miss = miss.filter(function (x) { return hv.indexOf(x) < 0; }); }
    if (miss.length) { var e = new Error(miss.length + " of " + P.nb + " packets of rows did not arrive. Please fetch the report again."); e.log = log; throw e; }
    if (!P.n) { var e2 = new Error(r.msg || "vWork has no EMI validations for these filters"); e2.log = log; throw e2; }
    var tot = +r.total || 0, got = P.g != null ? +P.g : (P.n || 0) + (P.rm || 0), rm = Math.max(0, got - P.n); if (rm) notes.push(NF(rm) + " rows outside the filters removed by the reader (filters vWork didn't take)"); if (R.more) notes.push("only the first 500 IMEIs were asked, as in Product permissions (" + NF(R.more) + " more were left out)"); if (r.trunc) notes.push("the reader stops at 25 lakh rows: a shorter Validation Period brings the rest");
    var per = { co: "All India", T: rm ? P.n : Math.max(tot, P.n), n: P.n, short: rm || tot <= got ? 0 : tot - got, cut: r.trunc && tot > got ? tot : 0, err: "", how: "evd", ms: Date.now() - R.t0, z: 0, parts: 1, b: [] }; for (i = 0; i < P.nb; i++) per.b.push(i);
    var meta = { id: id, rep: "emi", evd: 1, evn: notes.length ? notes.join(". ") + "." : undefined, name: R.o.name || "", by: G.me, at: R.t0, done: Date.now(), f: R.o.f || {}, xf: (R.o.xf || []).slice(), ft: ftext(R.o.f || {}, R.o.xf, "emi"), cos: ["All India"], cols: heads.map(function (x, k) { return { h: x, f: "c" + k, x: 0 }; }), nv: heads.length, key: key, per: [per], twice: [], fix: {}, n: P.n, T: per.T, nb: P.nb, sz: R.sz, ms: per.ms, st: r.s === "stopped" ? "stopped" : "done", msg: r.msg || "", src: R.o.src || (INAPP ? "app" : "web"), sid: R.o.sid || "", log: log, hb: "", rv: "evd-pack" };
    emiHeads(meta); await wk("meta", { meta: meta }); LOC[id] = meta;
    try { await wk("open", { id: id }); if (meta.xf.some(function (c) { return c.md; })) await aftMd(meta); await emiCos(meta); } catch (e3) { }
    endRun(null, { id: id, meta: meta, r: r }); if (!R.o.nosync) push(id); if (!BG) setTimeout(function () { digest(id).catch(function () { }); }, 2600);
  }
