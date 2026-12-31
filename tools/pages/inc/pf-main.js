  // ================= 🧭 the page: add payout sheets + API logs → check → dashboard, suspect IMEIs, Ask AI =================
  var VIEW = $("view"), BB = window.BIBot && window.BIBot.version ? window.BIBot : null;
  var ST = { readWarn: [], files: [], runs: null, sel: ls("pf-sel") || {}, upl: [], act: null, R: null, A: null, F: { partner: -1, month: 0, state: -1, flag: "" }, tab: "ov", page: 0, q: "", sus: null, chat: [], ai: null, busy: "" };
  var CFG = Object.assign({ oldDays: 60, cover: 0.9, actDays: 30, alias: {} }, ls("pf-cfg") || {});
  var RC = {}, tick = function () { return new Promise(function (r) { setTimeout(r, 20); }); };
  function busy(t, p) { ST.busy = t || ""; var b = $("busy"); if (!b) return; b.style.display = t ? "" : "none"; if (t) b.innerHTML = '<div class="spin"></div><div><b>' + esc(t) + "</b>" + (p == null ? "" : '<div class="pb"><i style="width:' + Math.round(Math.min(1, p) * 100) + '%"></i></div>') + "</div>"; }
  function mb(n) { return (n / 1048576).toFixed(n > 1e8 ? 0 : 1) + " MB"; }
  function inMon(m) { return m ? Math.floor(m / 100) + "-" + ("0" + m % 100).slice(-2) : ""; }

  // ---------------- step 1: what goes in ----------------
  function setup() {
    var F = ST.files, L = (ST.runs || []).filter(function (r) { return r.src === "old" || r.src === "new"; }), nSel = L.filter(function (r) { return ST.sel[r.id]; }).length + ST.upl.length;
    var rowsAll = F.reduce(function (a, f) { return a + f.part.n; }, 0);
    VIEW.innerHTML = (ST.R ? '<div class="bar2" style="margin:0 0 10px"><button class="btn sec" id="back">← Back to the results</button></div>' : "") +
      '<div class="gd">' + histBox() +
      box("💰 1 · Payout settlement sheets", "The month-wise IMEI payout sheets settled to partners (vivo template). Excel or CSV, up to 400 MB each; every sheet with an IMEI column is read.",
        (F.length ? F.map(function (f, i) { return '<div class="fl"><div class="flh"><b>📄 ' + esc(f.name) + '</b><span class="mut">' + mb(f.size) + " · " + nI(f.part.n) + ' lines</span><button class="ic2" data-rm="' + i + '" title="Remove">✕</button></div>' + f.sheets.filter(function (s) { return s.head; }).map(function (s) { var si = f.sheets.indexOf(s), miss = ["imei", "partner", "tot"].filter(function (k) { return s.M[k] == null; }), nm = { imei: "IMEI", partner: "Partner name", tot: "Total vivo amount" }; return '<div class="fs"><span>🗂 ' + esc(s.name) + " · " + nI(s.rows) + ' lines</span><label>Payout month <input type="month" data-mo="' + i + ":" + si + '" value="' + inMon(s.mon) + '"' + (s.M.month != null || s.M.date != null ? ' title="Lines with their own month / date column use it"' : "") + "></label>" + (s.M.act != null ? '<span class="ok2">📅 Activation: “' + esc(s.head[s.M.act]) + '”</span>' : '<span class="mut">No activation column — activation checks off</span>') + (miss.length ? '<span class="warn2">⚠ No ' + miss.map(function (k) { return nm[k]; }).join(", ") + " column</span>" : '<span class="ok2">✓ ' + Object.keys(s.M).length + " columns matched</span>") + "</div>"; }).join("") + (f.sheets.some(function (s) { return !s.head; }) ? '<div class="mut" style="font-size:12px">Skipped (no IMEI heading): ' + f.sheets.filter(function (s) { return !s.head; }).map(function (s) { return esc(s.name); }).join(", ") + "</div>" : "") + "</div>"; }).join("") : '<div class="help">No payout sheet yet.</div>') +
        '<div class="bar2"><button class="btn pri" id="addp">＋ Add payout files</button>' + (F.length ? '<span class="mut">' + nI(rowsAll) + " lines in " + F.length + " file" + (F.length > 1 ? "s" : "") + "</span>" : "") + "</div>", "w6") +
      box("📜 2 · API logs (block / unblock)", "The latest successful block or release of each IMEI is its final status. Use the logs read in Product permissions, or upload an exported log file.",
        (ST.runs == null ? '<div class="loading"><div class="spin"></div>Loading saved log reads…</div>' : L.length ? '<div class="rl">' + L.slice(0, 40).map(function (r) { var f = r.f || {}; return '<label class="ck"><input type="checkbox" data-rd="' + esc(r.id) + '"' + (ST.sel[r.id] ? " checked" : "") + '><span><b>' + (r.src === "old" ? "🟨 Old APIs" : "🟦 New APIs") + " · " + nI(r.n) + " rows</b>" + (r.big ? " 📦" : "") + (ST.kept && ST.kept[r.id] ? ' <span class="ok2">📱 kept on this phone</span>' : r.inc ? ' <span class="warn2">⚠ not fully saved</span>' : "") + (/didn't answer|stopped at the limit|portal counted/i.test(r.msg || "") ? ' <span class="warn2">⚠ read is missing rows</span>' : "") + "<small>" + esc([String(f.from || "").slice(0, 10) + (f.to ? " → " + String(f.to).slice(0, 10) : ""), f.username || f.company, f.method || f.api, (f.imeis || []).length ? f.imeis.length + " IMEIs only" : ""].filter(Boolean).join(" · ") || "all") + " · read " + esc(new Date(r.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })) + "</small></span></label>"; }).join("") + "</div>" : '<div class="help">No saved log reads yet. Read the old API logs in <b>Product permissions → 📜 API logs → Old APIs</b> for the payout months, or upload an export below.</div>') +
        ST.upl.map(function (u, i) { return '<div class="fs"><span>📤 ' + esc(u.name) + " · " + nI(u.n) + ' rows</span><button class="ic2" data-ru="' + i + '">✕</button></div>'; }).join("") +
        '<div class="bar2"><button class="btn sec" id="fetch">📥 Read new logs in Product permissions</button><button class="btn sec" id="uplog">📤 Upload a log export</button><button class="btn ghost" id="relist">⟳</button></div><div class="mut" style="font-size:12px">' + nSel + " log source" + (nSel === 1 ? "" : "s") + " chosen. Choose reads that cover the payout months (a few days before too).</div>", "w6") +
      box("✅ 3 · Activation (optional)", "Not needed for now. When the payout sheet has an <b>Activation Date</b> column it is used by itself (no date = not activated; activated long after the month or before the EMI block is flagged). Or add a separate file with IMEI + activation date.",
        (ST.act ? '<div class="fs"><span>📄 ' + esc(ST.act.name) + " · " + nI(ST.act.im.length) + ' IMEIs</span><button class="ic2" id="rmact">✕</button></div>' : "") + '<div class="bar2"><button class="btn sec" id="addact">＋ Add activation file</button></div>', "w6") +
      box("⚙️ Settings", "How partner names in the payout sheet match the API usernames, and how strict the checks are.",
        '<div class="g2"><div><label class="lb">Old block (days before the month)</label><input id="cod" type="number" min="15" max="365" value="' + CFG.oldDays + '"></div><div><label class="lb">Logs must cover this much of a month</label><select id="ccv">' + [[0.9, "90% of the days"], [0.75, "75%"], [0.5, "50%"], [1, "Every day"]].map(function (o) { return '<option value="' + o[0] + '"' + (+CFG.cover === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + '</select></div><div><label class="lb">Very late activation (days after the block)</label><input id="cad" type="number" min="7" max="365" value="' + (CFG.actDays || 30) + '"></div></div><div class="mut" style="font-size:12px;margin:-4px 0 8px">Activation is not a payout rule: a paid IMEI that isn\'t activated is shown only as info. Activation more than these days after the EMI block is shown as suspected fraud.</div><label class="lb">Partner name matches <span class="mut">(one per line: payout name = API username)</span></label><textarea class="tx" id="cal" rows="3" placeholder="Pinelabs Online = pinelabsnew">' + esc(Object.keys(CFG.alias).map(function (k) { return k + " = " + CFG.alias[k]; }).join("\n")) + '</textarea><div class="mut" style="font-size:12px">Names like Pinelabs Online / pinelabsnew / Pinelabsonline already match by themselves.</div><label class="lb">Not EMI partners <span class="mut">(their calls never decide an IMEI\'s status · comma or one per line)</span></label><textarea class="tx" id="cne" rows="2">' + esc((CFG.nonEmi && CFG.nonEmi.length ? CFG.nonEmi : PF_NONEMI).join(", ")) + '</textarea>', "w6") +
      "</div>" +
      '<div class="go"><button class="btn pri big" id="go"' + (F.length ? "" : " disabled") + '>🔎 Check the payouts</button><button class="btn sec" id="smp">🧪 Try with sample data</button></div>';
    var on = function (id, fn) { var e = $(id); if (e) e.onclick = fn; };
    on("back", function () { results(); }); on("hall", histView); [].forEach.call(VIEW.querySelectorAll("[data-ho]"), function (b) { b.onclick = function () { histOpen(b.dataset.ho); }; }); on("addp", addPay); on("uplog", function () { lgUpload(); }); on("relist", loadRuns); on("addact", addAct); on("go", run); on("smp", sample); on("rmact", function () { ST.act = null; setup(); });
    on("fetch", function () { try { localStorage.setItem("pp-mode", "log"); localStorage.setItem("pp-lg-src", "old"); } catch (e) { } location.href = "prodperm.html"; });
    [].forEach.call(VIEW.querySelectorAll("[data-rm]"), function (b) { b.onclick = function () { ST.files.splice(+b.dataset.rm, 1); setup(); }; });
    [].forEach.call(VIEW.querySelectorAll("[data-ru]"), function (b) { b.onclick = function () { ST.upl.splice(+b.dataset.ru, 1); setup(); }; });
    [].forEach.call(VIEW.querySelectorAll("[data-rd]"), function (c) { c.onchange = function () { if (c.checked) ST.sel[c.dataset.rd] = 1; else delete ST.sel[c.dataset.rd]; ls("pf-sel", ST.sel); setup(); }; });
    [].forEach.call(VIEW.querySelectorAll("[data-mo]"), function (c) { c.onchange = function () { var a = c.dataset.mo.split(":"), v = c.value.replace("-", ""); ST.files[+a[0]].sheets[+a[1]].mon = +v || 0; }; });
    var keepCfg = function () { CFG.oldDays = Math.max(15, Math.min(365, +$("cod").value || 60)); CFG.cover = +$("ccv").value || 0.9; CFG.actDays = Math.max(7, Math.min(365, +$("cad").value || 30)); var A = {}; String($("cal").value).split(/\n/).forEach(function (l) { var m = l.split("="); if (m.length === 2 && m[0].trim() && m[1].trim()) { var key = pfPKey(m[1].trim()); A[m[0].trim().toLowerCase()] = key; A[m[1].trim().toLowerCase()] = key; } }); CFG.alias = A; CFG.aliasText = $("cal").value; CFG.nonEmi = String($("cne").value).split(/[,\n]/).map(function (w) { return w.trim(); }).filter(Boolean); ls("pf-cfg", CFG); };
    ["cod", "ccv", "cad", "cal", "cne"].forEach(function (id) { $(id).onchange = keepCfg; });
    if (CFG.aliasText != null) $("cal").value = CFG.aliasText;
  }
  function pickFiles(acc, multi, cb) { var i = document.createElement("input"); i.type = "file"; i.accept = acc; i.multiple = !!multi; i.onchange = function () { if (i.files.length) cb([].slice.call(i.files)); }; i.click(); }
  function readOne(f) {   // .xlsx / .csv in the worker; an old .xls is turned into CSV per sheet first (small files only)
    if (/\.xls$/i.test(f.name)) {
      if (f.size > 120 * 1048576) return Promise.reject(new Error(f.name + " is an old .xls file over 120 MB. Open it in Excel and save it as .xlsx or .csv — those can be up to 400 MB."));
      return lgLib("/vendor/xlsx.full.min.js", function () { return window.XLSX; }).then(function () { return f.arrayBuffer(); }).then(function (buf) { var wb = XLSX.read(buf, { type: "array" }), out = []; return wb.SheetNames.reduce(function (p, sn) { return p.then(function () { var csv = XLSX.utils.sheet_to_csv(wb.Sheets[sn], { rawNumbers: true }); var b = new Blob([csv]); b.name = f.name.replace(/\.xls$/i, "") + " · " + sn + ".csv"; return PFR.read(new File([b], b.name)).then(function (d) { if (d.part.n) { d.sheets.forEach(function (s) { s.name = sn; s.mon = s.mon || PFW_MON(sn) || PFW_MON(f.name); }); out.push({ name: f.name + " · " + sn, size: csv.length, part: d.part, sheets: d.sheets }); } }); }); }, Promise.resolve()).then(function () { return out; }); });
    }
    var t0 = Date.now();
    return PFR.read(f, function (done, total, rows) { busy("Reading " + f.name + " · " + nI(rows) + " lines", done / (total || 1)); }).then(function (d) { d.secs = (Date.now() - t0) / 1000; return [{ name: f.name, size: f.size, part: d.part, sheets: d.sheets, secs: d.secs }]; });
  }
  function PFW_MON(s) { var o = {}; PFW(o); return o.PFW_TEST.pmonth(s); }
  function addPay() {
    pickFiles(".xlsx,.xlsm,.xls,.csv,.tsv,.txt", true, function (L) {
      var errs = []; L = L.filter(function (f) { var dup = ST.files.some(function (x) { return x.name === f.name && x.size === f.size; }); if (dup) errs.push(f.name + ": already added"); return !dup; }); L.reduce(function (p, f) { return p.then(function () { busy("Reading " + f.name + "…", 0); return readOne(f).then(function (A) { A.forEach(function (x) { if (!x.part.n) errs.push(f.name + ": no lines with an IMEI heading found"); else ST.files.push(x); }); }, function (e) { errs.push(f.name + ": " + (e && e.message || e)); }); }); }, Promise.resolve())
        .then(function () { busy(""); setup(); if (errs.length) sheet0("Some files weren't read", errs.map(esc).join("<br>")); else { var last = ST.files[ST.files.length - 1]; if (last) toast("✓ " + nI(last.part.n) + " lines read" + (last.secs ? " in " + Math.round(last.secs) + " s" : "")); } });
    });
  }
  function addAct() {
    pickFiles(".xlsx,.xlsm,.csv,.tsv,.txt,.xls", false, function (L) {
      var f = L[0]; busy("Reading " + f.name + "…", 0); readOne(f).then(function (A) {
        var P = A[0] && A[0].part; if (!P || !P.n) throw new Error("No IMEI column found in it");
        var idx = []; for (var i = 0; i < P.n; i++) if (P.im[i] > 0) idx.push(i); idx.sort(function (a, b) { return P.im[a] - P.im[b] || (P.day[a] || 9e9) - (P.day[b] || 9e9); });
        var im = new Float64Array(idx.length), day = new Int32Array(idx.length), k = 0; idx.forEach(function (i) { if (k && im[k - 1] === P.im[i]) return; im[k] = P.im[i]; day[k] = P.day[i]; k++; });
        ST.act = { name: f.name, im: im.slice(0, k), day: day.slice(0, k) }; busy(""); setup(); toast("✓ " + nI(k) + " activated IMEIs");
      }).catch(function (e) { busy(""); toast("Couldn't read it: " + (e && e.message || e)); });
    });
  }
  // an exported log file (📤): read like in Product permissions (📦 packed when big), kept for this check
  function lgGot(st, meta) {
    var none = !st || !(st.cx && st.cx.n || st.rows && st.rows.length); if (none) return toast("No log rows in that file");
    var run = { src: meta.src || (st.mode === "ilog" ? "old" : "new"), heads: st.heads, rows: st.rows || [], f: {}, msg: st.msg || "" };
    var P = st.cx ? (run.cx = st.cx, lgOpen(run)) : Promise.resolve(run);
    P.then(function () { var n = run.X ? run.X.n : run.rows.length; ST.upl.push({ name: String(st.msg || "file").replace(/^Uploaded /, ""), n: n, run: run }); setup(); toast("✓ " + nI(n) + " log rows added"); }, function (e) { toast("Couldn't open these rows: " + (e && e.message || e)); });
  }
  function loadRuns() { ST.runs = null; setup(); Promise.all([api({ action: "pp-log-list" }), PFC.keys(), PFH.list().catch(function () { return []; })]).then(function (A) { var r = A[0]; ST.kept = A[1] || {}; ST.hist = A[2] || []; ST.runs = r.ok ? r.runs || [] : []; if (!r.ok && r.error) toast(r.error); if (!ST.R || !$("tab")) setup(); }); }
  // a saved read from Product permissions. A packed (📦) read comes in parts of ~3 MB: only the parts with the columns this check needs are
  // fetched (the kept request / response texts are skipped), 6 at a time, each tried again if it fails, and unpacked while it arrives.
  // The slim copy (IMEI, time, result, API, partner, model, dealer) is then kept on this device, so the next check opens it at once.
  function loadRun(id, prog) {
    if (RC[id]) return Promise.resolve(RC[id]);
    var meta = (ST.runs || []).filter(function (r) { return r.id === id; })[0] || {};
    return PFC.get(id, lgTshGet(id)).then(function (X) {
      if (X) { var run0 = { id: id, src: meta.src || X.src, X: X, cached: 1 }; RC[id] = run0; return run0; }
      return pfApi({ action: "pp-log-get", id: id }, 3).then(function (r) {
        if (!r.ok) throw new Error(r.error === "Not found" ? "This saved read was removed from the server (only the newest 5 big reads are kept). Read the logs again in Product permissions." : r.error || "The saved read didn't load");
        var run = r.run;
        if (!run.cx) return new Promise(function (ok, no) { var to = setTimeout(function () { no(new Error("The saved read didn't load completely. Check the internet connection.")); }, 600000); lgParts(run, function (x) { clearTimeout(to); RC[id] = x; ok(x); }); });
        // a read whose parts didn't all reach the server can't be opened: say so before downloading anything
        return pfApi({ action: "pp-log-missing", id: id }, 2).then(function (mi) { var M = mi && mi.ok ? mi.missing || [] : []; if (M.length) throw new Error("This saved read is incomplete: " + M.length + " of its " + ((mi.parts || 1) - 1) + " parts never reached the server (first missing: part " + M[0] + "). The saving stopped before the end — usually the app was closed or the network dropped while it showed “💾 Saving …”. Read these logs again in Product permissions and keep that page open until it says “✅ … saved”. A read made on this phone is also kept here, so the check can use it even if saving stops again."); return pfSlim(run, prog); }).then(function (X) { if (lgTzOld(run) && lgTshGet(id)) { var T = X.t, sh = lgTshGet(id); for (var i = 0; i < X.n; i++) if (T[i]) T[i] += sh; } X.src = run.src; PFC.put(id, lgTshGet(id), X); var run2 = { id: id, src: run.src, X: X }; RC[id] = run2; return run2; });
      });
    });
  }
  function pfApi(body, tries) {   // one server call, tried again (1 s, 3 s, 6 s …) when the connection or the server stumbles
    var k = 0, go = function () { return api(body).then(function (r) { if (r && r.ok) return r; if (k++ < tries && !(r && /not found|bad part/i.test(r.error || ""))) return new Promise(function (res) { setTimeout(res, 1000 * k * k); }).then(go); return r; }); };
    return go();
  }
  var PF_COLS = [["im", 8, Float64Array], ["t", 4, Uint32Array], ["st", 1, Uint8Array], ["du", 2, null], ["p", 2, Uint16Array], ["a", 1, Uint8Array], ["e", 4, null], ["c", 2, null], ["k", 2, null], ["m", 2, Uint16Array], ["d", 4, Uint32Array], ["nt", 2, null]];   // logx.js column order; null = not needed here
  function pfSlim(run, prog) {
    var cx = run.cx, n = cx.n, nParts = +run.parts || 1, need = {}, left = 0, B = new Array(cx.nb || 0), X = { n: n, N: null, xi: {} };
    if (cx.v !== 1 || !cx.cols || !cx.cols.length) return Promise.reject(new Error("This read was saved in a format the check doesn't know yet."));
    cx.cols.concat(cx.dict).forEach(function (i) { need[i] = 1; left++; }); var total = left, gotB = 0;
    // the columns as they unzip: kept or skipped byte by byte, in logx.js's order
    var V = PF_COLS.map(function (c) { var a = c[2] ? new c[2](n) : null; if (a) X[c[0]] = a; return { v: a ? new Uint8Array(a.buffer) : null, len: n * c[1] }; }), col = 0, off = 0;
    var put = function (u) { var p = 0; while (p < u.length && col < V.length) { var C = V[col], m = Math.min(u.length - p, C.len - off); if (C.v) C.v.set(u.subarray(p, p + m), off); p += m; off += m; if (off >= C.len) { col++; off = 0; } } };
    var ds = new DecompressionStream("gzip"), w = ds.writable.getWriter(), rd = ds.readable.getReader(), nextC = 0, wq = Promise.resolve(), shut = false;
    var pump = function () { while (nextC < cx.cols.length && B[cx.cols[nextC]] != null) { var bi = cx.cols[nextC++], s = B[bi]; B[bi] = null; wq = wq.then((function (u) { return function () { return w.write(u); }; })(ub64x(s))); } if (nextC >= cx.cols.length && !shut) { shut = true; wq = wq.then(function () { return w.close(); }); } };
    var reading = (function take() { return rd.read().then(function (x) { if (x.done) return; put(x.value); return take(); }); })();
    var wErr = null;
    var fetchAll = new Promise(function (ok, no) {
      var i = 1, live = 0, done = false, bad = "", last = Date.now(), closed = false;
      var dog = setInterval(function () { if (!done && Date.now() - last > 180000) { done = true; clearInterval(dog); no(new Error("No part of the saved read arrived for 3 minutes. Check the internet connection and try again.")); } }, 5000);
      var finish = function () { if (done) return; done = true; clearInterval(dog); ok(); };
      var go = function () {
        if (done) return; if (left <= 0) return finish();
        if (i >= nParts && !live) { done = true; clearInterval(dog); return no(new Error(bad || "Some parts of the saved read are missing on the server. Read the logs again in Product permissions.")); }
        while (live < 6 && i < nParts && left > 0) (function (k) {
          live++; pfApi({ action: "pp-log-part-get", id: run.id, i: k }, 4).then(function (y) {
            live--; if (done) return; last = Date.now();
            if (!y || !y.ok || !y.ix) { bad = "Part " + k + " of the saved read didn't load (" + ((y && y.error) || "no answer") + "). Try again, or read the logs again in Product permissions."; done = true; clearInterval(dog); return no(new Error(bad)); }
            y.ix.forEach(function (ix, j) { if (need[ix] && B[ix] == null) { B[ix] = y.b[j]; left--; gotB++; } });
            if (prog) prog(gotB / total, "part " + k + " of " + (nParts - 1));
            pump(); go();
          });
        })(i++);
      };
      go();
    });
    return fetchAll.then(function () { pump(); return wq; }).then(function () { return reading; }).then(function () {
      var D2 = cx.dict.map(function (bi) { var s = B[bi]; B[bi] = null; return s; });
      return new Response(new Blob(D2.map(ub64x)).stream().pipeThrough(new DecompressionStream("gzip"))).text();
    }).then(function (t2) {
      var J = JSON.parse(t2); X.N = { p: J.N.p, a: J.N.a, m: J.N.m, d: J.N.d }; X.xi = J.xi || {};
      X.imei = function (i) { return X.im[i] && !(i in X.xi) ? String(X.im[i]) : X.xi[i] || ""; };
      return X;
    });
  }
  function ub64x(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  function sample() {
    busy("Making the sample…", 0.05); tick().then(function () {
      var S = PFSAMPLE.make(11); ST.files = []; ST.upl = []; ST.sample = S.truth;
      return S.sheets.reduce(function (p, sh) { return p.then(function () { var nm = "Sample payout " + sh.name + ".csv", b = new File([PFSAMPLE.csv(sh)], nm); return PFR.read(b).then(function (d) { d.sheets[0].name = sh.name; d.sheets[0].mon = PFW_MON(sh.name); ST.files.push({ name: nm, size: b.size, part: d.part, sheets: d.sheets }); }); }); }, Promise.resolve()).then(function () { ST.upl.push({ name: "Sample old API logs (Imei Opera Logs)", n: S.old.rows.length, run: { src: "old", heads: S.old.heads, rows: S.old.rows, f: {} } }); ST.sampleOnly = true; return run(); });
    }).catch(function (e) { busy(""); toast("The sample didn't load: " + (e && e.message || e)); });
  }
  // ---------------- step 2: check ----------------
  function run() {
    if (!ST.files.length) return toast("Add a payout sheet first");
    var ids = (ST.runs || []).filter(function (r) { return ST.sel[r.id] && (r.src === "old" || r.src === "new"); }).map(function (r) { return r.id; }), logs = [], t0 = Date.now(), n = 0;
    if (!ST.sampleOnly && !ids.length && !ST.upl.length && !confirm("No API logs are chosen, so only duplicates and amounts can be checked (not block / unblock). Go on?")) return;
    busy("Loading the saved logs…", 0.02); ST.readWarn = []; var smp = !!ST.sampleOnly;
    return ids.reduce(function (p, id) { return p.then(function () { var k = n, m = (ST.runs || []).filter(function (r) { return r.id === id; })[0] || {}, nm = (m.src === "old" ? "old API" : "new API") + " read (" + nI(m.n) + " rows)"; busy("Loading the " + nm + "…", k / ids.length); return loadRun(id, function (f, t) { busy("Loading the " + nm + " · " + Math.round(f * 100) + "% · " + t, (k + f) / ids.length); }).then(function (run) { n++; var wm = String(m.msg || run.msg || ""); if (/didn't answer|stopped at the limit|portal counted|narrow the dates/i.test(wm) || run.trunc || m.inc) ST.readWarn.push({ name: nm, msg: wm.replace(/^⚡\s*/, ""), from: m.f && m.f.from || "", to: m.f && m.f.to || "" }); busy(run.cached ? "Opened the " + nm + " kept on this device" : "Loaded the " + nm, n / ids.length); logs.push(run.X ? { src: run.src, X: run.X, name: id } : { src: run.src, recs: lgRecs(run), name: id }); return tick(); }); }); }, Promise.resolve())
      .then(function () { ST.upl.forEach(function (u) { logs.push(u.run.X ? { src: u.run.src, X: u.run.X, name: u.name } : { src: u.run.src, recs: u.recs || (u.recs = lgRecs(u.run)), name: u.name }); }); busy("Checking every payout line…", 0.4); return tick(); })
      .then(function () { var R = PFE.build({ parts: ST.files, logs: logs, act: ST.act, cfg: CFG }, function (t) { busy(t); }); R.secs = (Date.now() - t0) / 1000; ST.R = R; ST.F = { partner: -1, month: 0, state: -1, flag: "" }; ST.tab = "ov"; ST.ai = null; ST.chat = []; ST.sampleOnly = false; ST.histId = null; ST.histMeta = null; calc(); busy(""); results(); if (!smp) histSave(R); api({ action: "tl-use", tool: "payfraud", kind: "acts" }); })
      .catch(function (e) { busy(""); sheet0("The check stopped", esc(e && e.message || e)); });
  }
  function calc() { ST.A = PFE.agg(ST.R, ST.F); ST.sus = null; ST.page = 0; }
  function susList() { if (!ST.sus) ST.sus = PFE.suspects(ST.R, ST.F, ST.F.flag ? 1 : 2); return ST.sus; }

  // ---------------- step 3: the dashboard ----------------
  var TABS = [["ov", "📊 Overview"], ["pat", "🚩 Fraud patterns"], ["mx", "🔥 Matrices & heatmaps"], ["deep", "🧮 Deep analysis"], ["sus", "🕵️ Suspect IMEIs"], ["prt", "🤝 Partners"], ["geo", "🗺️ States & dealers"], ["chk", "🧾 Data checks"], ["ai", "✨ Ask AI"]];
  function results() {
    var R = ST.R, D = R.dict, F = ST.F, opt = function (L, v, all) { return '<option value="">' + all + "</option>" + L.map(function (o) { return '<option value="' + o[0] + '"' + (String(v) === String(o[0]) ? " selected" : "") + ">" + esc(o[1]) + "</option>"; }).join(""); };
    var pL = D.partner.map(function (n, i) { return [i, n]; }).filter(function (x) { return x[0] && x[1]; }), sL = D.state.map(function (n, i) { return [i, n]; }).filter(function (x) { return x[0] && x[1]; }).sort(function (a, b) { return a[1] < b[1] ? -1 : 1; });
    VIEW.innerHTML = '<div class="fbar"><nav class="tabs0">' + TABS.map(function (t) { return '<button data-t="' + t[0] + '" class="' + (ST.tab === t[0] ? "on" : "") + '">' + t[1] + "</button>"; }).join("") + '</nav><div class="flt"><select id="fp">' + opt(pL, F.partner >= 0 ? F.partner : "", "All partners") + '</select><select id="fm">' + opt(R.months.map(function (m) { return [m, pfMonLab(m)]; }), F.month || "", "All months") + '</select><select id="fs">' + opt(sL, F.state >= 0 ? F.state : "", "All states") + '</select><select id="ff">' + opt(PF_FLAGS.map(function (f) { return [f[0], PF_SEVI[f[1]] + " " + f[2]]; }), F.flag, "All patterns") + "</select>" + (F.partner >= 0 || F.month || F.state >= 0 || F.flag ? '<button class="lk" id="fx">✕ Clear</button>' : "") + '<span class="sp2"></span><button class="btn pri sm" id="xl">⬇ Export dashboard</button><button class="btn ghost sm" id="new">＋ Files</button><button class="btn ghost sm" id="hbtn">🕘 History</button></div></div>' + (ST.histMeta ? '<div class="help hbn">📂 Saved check from <b>' + esc(new Date(ST.histMeta.at).toLocaleString("en-IN")) + "</b> · " + esc(ST.histMeta.title || "") + "</div>" : "") + '<div id="tab"></div>';
    [].forEach.call(VIEW.querySelectorAll("[data-t]"), function (b) { b.onclick = function () { ST.tab = b.dataset.t; if (ST.tab === "ai") ST.aiBox = null; results(); }; });
    var setF = function (k, v) { ST.F[k] = v; calc(); results(); };
    $("fp").onchange = function () { setF("partner", this.value === "" ? -1 : +this.value); }; $("fm").onchange = function () { setF("month", +this.value || 0); }; $("fs").onchange = function () { setF("state", this.value === "" ? -1 : +this.value); }; $("ff").onchange = function () { setF("flag", this.value); };
    if ($("fx")) $("fx").onclick = function () { ST.F = { partner: -1, month: 0, state: -1, flag: "" }; calc(); results(); };
    $("xl").onclick = allMenu; $("new").onclick = setup; $("hbtn").onclick = histView;
    XDQ.length = 0; for (var xk in XD) delete XD[xk]; var T = $("tab"); T.innerHTML = TABF[ST.tab]() + (ST.tab !== "ai" ? '<button class="aifab noexp" id="aifab">✨ Ask AI</button>' : "");
    bindTab(T);
  }
  var TABF = { ov: function () { return tOv(); }, pat: function () { return tPat(); }, mx: function () { return tMx(); }, deep: function () { return tDeep(); }, sus: function () { return tSus(); }, prt: function () { return tPrt(); }, geo: function () { return tGeo(); }, chk: function () { return tChk(); }, ai: function () { return tAi(); } };
  function bindTab(T) {
    [].forEach.call(T.querySelectorAll("[data-bxa]"), function (b) { b.onclick = function (e) { e.stopPropagation(); var id = b.dataset.bx; if (b.dataset.bxa === "ai") { ST.tab = "ai"; ST.aiBox = XD[id] || null; results(); } else boxMenu(id); }; });
    if ($("aifab")) $("aifab").onclick = function () { ST.tab = "ai"; ST.aiBox = null; results(); };
    [].forEach.call(T.querySelectorAll("[data-act]"), function (el) { el.onclick = function () { var a = el.dataset.act.split(":"), k = a[0], v = a.slice(1).join(":"); if (k === "flag") { ST.F.flag = v; ST.tab = "sus"; calc(); results(); } else if (k === "p") { ST.F.partner = +v; calc(); results(); } else if (k === "m") { ST.F.month = +v; calc(); results(); } else if (k === "s") { ST.F.state = +v; calc(); results(); } else if (k === "im") imeiSheet(+v); else if (k === "tab") { ST.tab = v; results(); } else if (k === "ask") { ST.tab = "ai"; results(); ask(v); } }; });
    if ($("aib")) $("aib").onclick = aiPlan;
    if ($("sq")) { $("sq").oninput = function () { ST.q = this.value.replace(/\D/g, ""); ST.page = 0; $("sut").innerHTML = susTable(); bindTab($("sut")); }; }
    [].forEach.call(T.querySelectorAll("[data-pg]"), function (b) { b.onclick = function () { ST.page = Math.max(0, ST.page + +b.dataset.pg); $("sut").innerHTML = susTable(); bindTab($("sut")); }; });
    if ($("suslive")) $("suslive").onclick = function () { var R = ST.R, seen = {}, L = []; susList().forEach(function (r) { var s = R.IM[r] ? String(R.IM[r]) : ""; if (s && !seen[s] && L.length < 500) { seen[s] = 1; L.push(s); } }); liveCheck(L); };
    if ($("aiclr")) $("aiclr").onclick = function () { ST.chat = []; ST.aiBox = null; results(); };
    if ($("aibx")) $("aibx").onclick = function () { ST.aiBox = null; results(); };
    if ($("aiq")) { var go = function () { var q = $("aiq").value.trim(); if (q) ask(q); }; $("aisend").onclick = go; $("aiq").onkeydown = function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); go(); } }; [].forEach.call(T.querySelectorAll("[data-q]"), function (b) { b.onclick = function () { ask(b.dataset.q); }; }); }
  }
  // table cells with their raw value kept for the exports
  function M(v) { return { h: rs(v), v: Math.round((+v || 0) * 100) / 100, m: 1 }; } function V(v) { return { h: nI(v), v: +v || 0 }; } function P(a, b) { return { h: pc1(a, b), v: b ? { pct: a / b } : "" }; }
  // what the final statuses rest on: the period of the logs, and any read that is missing pages
  function logNote() {
    var R = ST.R; if (!R.hasLogs) return "";
    var W = (ST.readWarn || []).map(function (w) { return '<div class="help w">⚠ The ' + esc(w.name) + " is incomplete: " + esc(w.msg) + ". IMEIs whose later calls are missing can show the wrong final status — read these logs again in Product permissions and check again.</div>"; }).join("");
    return W + '<div class="help">📜 Final status = the latest successful block or release on each IMEI by the partner that was paid (non-EMI partners such as Garantie, Cashify, Yaantra and Servify are ignored). The logs used run from <b>' + esc(LOGX.tstr(R.LOGN.tmin)) + "</b> to <b>" + esc(LOGX.tstr(R.LOGN.tmax)) + "</b>: a block or release after that isn\'t known here.</div>";
  }
  function verdictLine(A) { var T = A.T; return T.wrong > 0 ? rs(T.wrong) + " of " + rs(T.pay) + " (" + pc1(T.wrong, T.pay) + ") was paid on " + nI(T.wrongImeis) + " IMEIs that shouldn't have got a payout" : "No fraud (wrong payout) found in " + nI(T.rows) + " lines"; }
  function tOv() {
    var R = ST.R, A = ST.A, T = A.T, hiF = A.flags.filter(function (f) { return f.rows; }).sort(function (a, b) { return b.sev - a.sev || b.amt - a.amt; }), cov = R.months.map(function (m) { return [m, R.cover(m)]; });
    var noLog = !R.hasLogs ? '<div class="help w">⚠ No API logs were used, so block / unblock checks didn\'t run. Add the old API logs for these months and check again.</div>' : cov.filter(function (c) { return c[0] && c[1] < CFG.cover; }).length ? '<div class="help w">⚠ The logs don\'t cover ' + cov.filter(function (c) { return c[0] && c[1] < CFG.cover; }).map(function (c) { return pfMonLab(c[0]) + " (" + Math.round(c[1] * 100) + "% of days)"; }).join(", ") + '. Lines of those months with no block are shown as "Check", not as wrong payout.</div>' : "";
    var mon = A.month.filter(function (m) { return m.k; });
    noLog += logNote();
    return '<div class="hero2"><div><div class="lab">Fraud: wrong payout found</div><div class="hn"><b>' + rs(T.wrong) + "</b><small>" + pc1(T.wrong, T.pay) + ' of the payout</small></div><p class="vd">' + esc(verdictLine(A)) + ". Another " + rs(T.check) + " is suspected fraud, and " + rs(T.excess) + " looks over-calculated." + (T.info ? " " + nI(T.info) + " paid lines (" + rs(T.infoAmt) + ") aren't activated yet — shown only as info, not as fraud." : "") + "</p></div>" +
      '<div class="kpg">' + kpi("Payout checked", rs(T.pay), nI(T.rows) + " lines · " + nI(T.imeis) + " IMEIs") + kpi("🔴 Fraud (wrong payout)", rs(T.wrong), nI(T.sus) + " lines · " + nI(T.wrongImeis) + " IMEIs", "r", "Lines with at least one fraud pattern: never blocked, released, paid twice and so on") + kpi("🟠 Suspected fraud", rs(T.check), nI(T.susCheck) + " lines", "a", "Lines to look into: very late activation, release within 7 days of a block, dealer differs and so on") + kpi("🟡 Over-calculated", rs(T.excess), "extra over the usual amounts", "y", "The amount above the right formula / the usual cashback, rate and machine fee") + kpi("Suspect IMEIs", nI(T.susImeis), pc1(T.susImeis, T.imeis) + " of IMEIs") + (T.info ? kpi("ℹ️ Paid, not activated", nI(T.info), rs(T.infoAmt) + " · info only", "", "Activation is not a payout rule, so these lines are not counted as fraud") : "") + kpi("Checked in", Math.max(1, Math.round(R.secs)) + " s", nI(R.LOGN.rows) + " log rows") + "</div></div>" + noLog +
      '<div class="gd">' +
      box("💸 Where the money went", "Every rupee of the payout, by what the checks found", seg([{ name: "🔴 Fraud (wrong payout)", v: T.wrong, c: SEVC[3] }, { name: "🟠 Suspected fraud", v: T.check, c: SEVC[2] }, { name: "🟡 Data issue", v: T.dataAmt, c: SEVC[1] }, { name: "✓ No problem found", v: T.pay - T.wrong - T.check - T.dataAmt, c: "#9AA3BD" }], rs) + '<div style="margin-top:14px"><b class="st2">Final status of the paid IMEIs (latest successful block / release by the partner that was paid)</b>' + seg([{ name: "🔒 Blocked", v: A.fin[2], c: "#257de0" }, { name: "🔓 Released", v: A.fin[3], c: SEVC[3] }, { name: "🔁 Blocked by another partner", v: A.fin[6], c: "#b0479a" }, { name: "❌ Block failed", v: A.fin[4], c: "#f47230" }, { name: "🔎 Query only", v: A.fin[5], c: "#f2a600" }, { name: "No API log by this partner", v: A.fin[0], c: "#6a4ce2" }], nI) + "</div>", "w6") +
      box("🚩 Patterns by money", "Tap a pattern to see its IMEIs. A line can show more than one pattern.", hbars(hiF.slice(0, 12).map(function (f) { return { name: PF_SEVI[f.sev] + " " + f.name, sub: nI(f.rows) + " lines · " + nI(f.imeis) + " IMEIs", v: f.amt, c: SEVC[f.sev], act: "flag:" + f.k }; }), rs) || '<div class="help">Nothing flagged.</div>', "w6") +
      (mon.length > 1 ? box("📅 Month by month", "Fraud and suspected fraud per month", cols(mon.map(function (m) { return m.name; }), [{ name: "🔴 Fraud", c: SEVC[3], v: mon.map(function (m) { return m.wrong; }) }, { name: "🟠 Suspected", c: SEVC[2], v: mon.map(function (m) { return m.check; }) }], function (v) { return rs(v); }) + '<div class="tw" style="margin-top:6px">' + ttable(["Month", "Lines", "Payout", "Fraud", "Fraud %", "Suspected"], mon.map(function (m) { return [esc(m.name), V(m.rows), M(m.pay), { h: '<b class="rd">' + rs(m.wrong) + "</b>", v: m.wrong, m: 1 }, P(m.wrong, m.pay), M(m.check)]; }), 1, function (k) { return "m:" + mon[k].k; }) + "</div>", "w6") : "") +
      box("🤝 Partners", "Fraud (wrong payout) by partner — tap to filter", hbars(A.partner.slice(0, 10).map(function (p) { return { name: p.name, sub: nI(p.sus) + " suspect lines · " + pc1(p.wrong, p.pay) + " of " + rs(p.pay), v: p.wrong, c: SEVC[3], act: "p:" + p.k }; }), rs), "w6") +
      box("✨ AI summary & action plan", "The AI reads these numbers and writes what to do first", aiCard(), "w12 ai", "aic") + "</div>";
  }
  function aiCard() { var A = ST.ai; if (!A) return '<div class="bar2"><button class="btn pri" id="aib">✨ Write the AI summary & action plan</button></div>'; if (A.wait) return '<div class="loading"><div class="spin"></div>The AI is reading the results…</div>'; return '<div class="md">' + md(A.text) + '</div><div class="bar2"><button class="btn sec sm" id="aib">↻ Write again</button>' + (A.local ? '<span class="mut">Written from the numbers (the AI was busy)</span>' : "") + "</div>"; }
  function tPat() {
    var A = ST.A, R = ST.R, L = A.flags.slice().sort(function (a, b) { return b.sev - a.sev || b.amt - a.amt; });
    return '<div class="gd">' + L.map(function (f) {
      var meta = PF_FLAGS[PF_BIT[f.k]], eg = f.rows ? PFE.suspects(R, Object.assign({}, ST.F, { flag: f.k }), 1).slice(0, 3) : [];
      return '<div class="bx w4 pt' + (f.rows ? "" : " off") + '"><div class="pth">' + sevPill(f.sev) + "<b>" + esc(f.name) + '</b></div><p class="mut">' + esc(meta[3]) + '</p><div class="ptn"><div><b>' + nI(f.rows) + "</b><span>lines</span></div><div><b>" + nI(f.imeis) + "</b><span>IMEIs</span></div><div><b>" + rs(f.amt) + "</b><span>payout</span></div></div>" + (eg.length ? '<div class="eg">' + eg.map(function (r) { return '<button class="lk" data-act="im:' + r + '">' + R.IM[r] + " · " + esc(R.dict.partner[R.PAR[r]]) + " · " + rs(R.TOT[r]) + "</button>"; }).join("") + '</div><button class="btn sec sm" data-act="flag:' + f.k + '">See all ' + nI(f.rows) + " lines →</button>" : '<div class="mut" style="font-size:12.5px">Not found ✓</div>') + "</div>";
    }).join("") + "</div>";
  }
  function tMx() {
    var A = ST.A, R = ST.R, D = R.dict, H = A.hist, P = A.partner.filter(function (p) { return p.rows; }).slice(0, 14), M = A.month.filter(function (m) { return m.k; }), F = A.flags.filter(function (f) { return f.rows; }), S = A.state.slice(0, 20), DL = A.dealer.filter(function (d) { return d.wrong; }).slice(0, 15);
    var pm = function (i, j) { return A.PM.get(P[i].k + "|" + M[j].k); }, sf = function (i, j) { return A.SF.get(S[i].k + "|" + PF_BIT[F[j].k]); }, pf = function (i, j) { return A.PF.get(P[i].k + "|" + PF_BIT[F[j].k]); }, dm = function (i, j) { return A.DM.get(DL[i].k + "|" + M[j].k); };
    var hw = H.relHW, wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], hrs = []; for (var h = 0; h < 24; h++) hrs.push(h < 10 ? "0" + h : String(h));
    var relN = H.relDays.reduce(function (a, b) { return a + b; }, 0);
    return '<div class="gd">' +
      (M.length ? box("🤝 × 📅 Fraud (wrong payout): partner by month", "Darker = more money paid wrongly", heat("Partner", P.map(function (p) { return p.name; }), M.map(function (m) { return pfMonLab(m.k); }), pm, true, "o", function (i) { return "p:" + P[i].k; }), "w12") : "") +
      box("🤝 × 🚩 Partner by pattern (₹ payout)", "Which partner shows which pattern", heat("Partner", P.map(function (p) { return p.name; }), F.map(function (f) { return f.name; }), pf, true, "o", function (i) { return "p:" + P[i].k; }), "w12") +
      box("🗺️ × 🚩 State by pattern (lines)", "Where each pattern happens", heat("State", S.map(function (s) { return s.name; }), F.map(function (f) { return f.name; }), sf, false, "b", function (i) { return "s:" + S[i].k; }), "w12") +
      (DL.length && M.length ? box("🏪 Top dealers: fraud by month", "The 15 dealers with the most fraud (wrong payout)", heat("Dealer", DL.map(function (d) { return d.name + (R.DNM ? "" : ""); }), M.map(function (m) { return pfMonLab(m.k); }), dm, true, "o"), "w12") : "") +
      box("🕒 When IMEIs are released (unblocked)", "Release calls on paid IMEIs by weekday and hour — releases at night or right after month-end are a warning sign", heat("Day", wd, hrs, function (i, j) { return hw[i][j]; }, false, "b"), "w12") +
      box("📈 How soon after the block the IMEI was released", relN ? nI(relN) + " releases of paid IMEIs" : "No releases of paid IMEIs in the logs", cols(["< 1 day", "1–3 d", "3–7 d", "7–15 d", "15–30 d", "1–2 mo", "2–3 mo", "3–6 mo", "6–12 mo", "> 1 yr"], [{ name: "Releases", c: "#257de0", v: H.relDays }], function (v) { return nI(v); }), "w6") +
      box("🗓️ Block date vs the payout month", "Days from the block to the start of the payout month", cols(["After month", "In month", "0–7 d before", "7–15 d", "15–30 d", "1–2 mo", "2–3 mo", "3–6 mo", "> 6 mo"], [{ name: "Lines", c: "#257de0", v: [H.blkLead[0] + H.blkLead[1], H.blkLead[2]].concat(H.blkLead.slice(3)).slice(0, 9) }], function (v) { return nI(v); }), "w6") +
      box("🔁 Payouts per IMEI", "Should always be one", cols(["1 time", "2 times", "3 times", "4 times", "5+"], [{ name: "IMEIs", c: "#257de0", v: H.claims }], function (v) { return nI(v); }), "w6") +
      box("💰 Payout amount per line", "All lines and suspect lines side by side", cols(["< 250", "250–500", "500–750", "750–1k", "1–1.5k", "1.5–2k", "2–3k", "3–4k", "4–6k", "6–10k", "10k +"], [{ name: "All lines", c: "#9AA3BD", v: H.amtAll.slice(0, 11) }, { name: "Suspect lines", c: SEVC[3], v: H.amtSus.slice(0, 11) }], function (v) { return nI(v); }), "w6") +
      "</div>";
  }
  // 🧮 more criteria, side by side: categories per partner, activation delay, risk score, patterns found together, months / states / models by pattern, dealer ranking, concentration
  function tDeep() {
    var A = ST.A, R = ST.R, T = A.T, P = A.partner.filter(function (p) { return p.rows; }).slice(0, 14), M2 = A.month.filter(function (m) { return m.k; }), F = A.flags.filter(function (f) { return f.rows; }).sort(function (a, b) { return b.sev - a.sev || b.rows - a.rows; }).slice(0, 16), S = A.state.filter(function (s) { return s.rows; }).slice(0, 20), MD = A.model.filter(function (m) { return m.wrong + m.check; }).slice(0, 15);
    var NF = PF_FLAGS.length, ab = A.act, hasAct = ab.slice(1).some(function (x) { return x.rows; }), abK = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(function (k) { return ab[k].rows; });
    var DL = A.dealer.filter(function (d) { return d.wrong + d.check > 0; }).sort(function (a, b) { return b.wrong + b.check - a.wrong - a.check; }).slice(0, 50);
    var dn = {}; for (var r = 0; r < R.N && Object.keys(dn).length < 5000; r++) if (R.DNM[r] && !dn[R.DLR[r]]) dn[R.DLR[r]] = R.dict.dname[R.DNM[r]];
    var topF = function (dk) { var best = null; for (var b = 0; b < NF; b++) { var v = A.DFL.get(dk + "|" + b); if (v && (!best || v > best[1])) best = [PF_FLAGS[b][2], v]; } return best; };
    var bits = function (m) { var n = 0; while (m) { n += m & 1; m >>>= 1; } return n; };
    var conc = function (L, key) { var tot = L.reduce(function (a, x) { return a + x[key]; }, 0) || 1, S2 = L.slice().sort(function (a, b) { return b[key] - a[key]; }), out = [], acc = 0, cut = [1, 5, 10, 20, 50, 100]; S2.forEach(function (x, i) { acc += x[key]; if (cut.indexOf(i + 1) >= 0) out.push({ name: "Top " + (i + 1), v: acc / tot }); }); return out; };
    var cD = conc(A.dealer, "wrong"), cP = conc(A.partner, "wrong");
    var FS = [2, 3, 6, 4, 5, 0, 1].filter(function (f) { return [0, 1, 2, 3].some(function (s) { return A.FS.get(f + "|" + s); }); });
    return '<div class="gd">' +
      box("🎯 Fraud categories by partner", "Each rupee of a partner's payout: fraud, suspected fraud, data issue, or no issue", cols(P.map(function (p) { return p.name; }), [{ name: "🔴 Fraud", c: SEVC[3], v: P.map(function (p) { return p.wrong; }) }, { name: "🟠 Suspected", c: SEVC[2], v: P.map(function (p) { return p.check; }) }, { name: "🟡 Data issue", c: SEVC[1], v: P.map(function (p) { return p.data; }) }], rs) +
        ttable(["Partner", "Payout", "🔴 Fraud", "🟠 Suspected", "🟡 Data issue", "✓ No issue", "Fraud %", "Suspected %"], P.map(function (p) { return ["<b>" + esc(p.name) + "</b>", M(p.pay), M(p.wrong), M(p.check), M(p.data), M(p.pay - p.wrong - p.check - p.data), P2(p.wrong, p.pay), P2(p.check, p.pay)]; }), 1, function (k) { return "p:" + P[k].k; }), "w12") +
      (hasAct ? box("⏱ Activation after the EMI block", "Days from the EMI block (or the end of the payout month when there is no block) to activation. Not activated = info only; over " + CFG.actDays + " days = suspected fraud", cols(abK.map(function (k) { return ab[k].name; }), [{ name: "Lines", c: "#257de0", v: abK.map(function (k) { return ab[k].rows; }) }], nI) +
        ttable(["Activation", "Lines", "Payout", "🔴 Fraud", "🟠 Suspected"], abK.map(function (k) { var x = ab[k]; return [esc(x.name) + (k === 1 ? " <small>info only</small>" : ""), V(x.rows), M(x.pay), M(x.wrong), M(x.check)]; }), 1), "w6") +
        box("🤝 × ⏱ Partner by activation delay (lines)", "Which partners' IMEIs get activated late", heat("Partner", P.map(function (p) { return p.name; }), abK.map(function (k) { return ab[k].name; }), function (i, j) { return A.PAB.get(P[i].k + "|" + abK[j]); }, false, "b", function (i) { return "p:" + P[i].k; }), "w6") : "") +
      box("🎚 Risk score per payout line", "40 points per fraud pattern, 20 per suspected pattern, 5 per data issue (0–100). Average: " + (T.rows ? (T.risk / T.rows).toFixed(1) : "0"), cols(A.rb.map(function (x) { return x.name; }), [{ name: "Lines", c: "#6a4ce2", v: A.rb.map(function (x) { return x.rows; }) }], nI) +
        ttable(["Risk score", "Lines", "Payout", "Share of payout"], A.rb.map(function (x) { return [esc(x.name), V(x.rows), M(x.pay), P2(x.pay, T.pay)]; }), 1), "w6") +
      box("🤝 × 🎚 Partner by risk score (lines)", "High scores = many patterns on the same line", heat("Partner", P.map(function (p) { return p.name; }), A.rb.map(function (x) { return x.name; }), function (i, j) { return A.PRB.get(P[i].k + "|" + j); }, false, "o", function (i) { return "p:" + P[i].k; }), "w6") +
      (F.length > 1 ? box("🔗 Patterns found together (lines)", "How often two patterns show on the same payout line — the diagonal is each pattern's own count", heat("Pattern", F.map(function (f) { return f.name; }), F.map(function (f) { return f.name; }), function (i, j) { return A.CO[PF_BIT[F[i].k] * NF + PF_BIT[F[j].k]]; }, false, "b", function (i) { return "flag:" + F[i].k; }), "w12") : "") +
      (M2.length && F.length ? box("📅 × 🚩 Month by pattern (lines)", "Is a pattern growing month after month?", heat("Month", M2.map(function (m) { return m.name; }), F.map(function (f) { return f.name; }), function (i, j) { return A.MF.get(M2[i].k + "|" + PF_BIT[F[j].k]); }, false, "b", function (i) { return "m:" + M2[i].k; }), "w12") : "") +
      (M2.length && S.length ? box("🗺️ × 📅 State by month (fraud ₹)", "Where and when the wrong payout happened", heat("State", S.map(function (s) { return s.name; }), M2.map(function (m) { return m.name; }), function (i, j) { return A.SM.get(S[i].k + "|" + M2[j].k); }, true, "o", function (i) { return "s:" + S[i].k; }), "w12") : "") +
      (MD.length && F.length ? box("📱 × 🚩 Model by pattern (₹ payout)", "The 15 models with the most fraud and suspected fraud", heat("Model", MD.map(function (m) { return m.name; }), F.map(function (f) { return f.name; }), function (i, j) { return A.MOF.get(MD[i].k + "|" + PF_BIT[F[j].k]); }, true, "o"), "w12") : "") +
      (DL.length ? box("🏪 Dealer risk ranking", "Top 50 dealers by fraud + suspected fraud", ttable(["Dealer", "Lines", "Payout", "🔴 Fraud", "🟠 Suspected", "Fraud %", "Patterns", "Avg risk", "Biggest pattern"], DL.map(function (d) { var tf = topF(d.k); return ["<b>" + esc(d.name) + "</b>" + (dn[d.k] ? "<small>" + esc(dn[d.k]) + "</small>" : ""), V(d.rows), M(d.pay), M(d.wrong), M(d.check), P2(d.wrong, d.pay), V(bits(d.fm)), V(Math.round(d.risk / (d.rows || 1))), tf ? esc(tf[0]) + " · " + rs(tf[1]) : "—"]; }), 1), "w12") : "") +
      (T.wrong ? box("📈 How concentrated the fraud is", "Share of the fraud (wrong payout) from the top dealers and partners", hbars(cD.map(function (x) { return { name: x.name + " dealers", v: x.v, c: SEVC[3] }; }).concat(cP.slice(0, 3).map(function (x) { return { name: x.name + " partner" + (x.name === "Top 1" ? "" : "s"), v: x.v, c: "#6a4ce2" }; })), function (v) { return (v * 100).toFixed(1) + "%"; }), "w6") : "") +
      (FS.length ? box("🔒 Final API status by category (lines)", "The latest successful API call on each paid IMEI, against what we found", heat("Final status", FS.map(function (f) { return PFE.finName[f]; }), [3, 2, 1, 0].map(function (s) { return PF_CAT[s]; }), function (i, j) { return A.FS.get(FS[i] + "|" + [3, 2, 1, 0][j]); }, false, "b"), "w6") : "") +
      "</div>";
  }
  function P2(a, b) { return { h: pc1(a, b), v: b ? { pct: a / b } : "" }; }
  function tSus() {
    var L = susList();
    return '<div class="bx"><div class="bh"><div><h3>🕵️ Suspect IMEIs</h3><p>' + nI(L.length) + " lines" + (ST.F.flag ? " with “" + esc(PF_FLAGS[PF_BIT[ST.F.flag]][2]) + "”" : " that are fraud (wrong payout) or suspected fraud") + ", most money first. Tap a line for the IMEI's full block / release history.</p></div></div><div class=\"smr\"><input id=\"sq\" inputmode=\"numeric\" placeholder=\"🔎 Search an IMEI…\" value=\"" + esc(ST.q) + '"><button class="btn sec sm" id="suslive">🔎 Check the first ' + nI(Math.min(500, L.length)) + ' live</button></div><div id="sut">' + susTable() + "</div></div>";
  }
  function susTable() {
    var R = ST.R, D = R.dict, L = susList(); if (ST.q) L = L.filter(function (r) { return String(R.IM[r]).indexOf(ST.q) >= 0; });
    var P = 100, p0 = ST.page * P, page = L.slice(p0, p0 + P);
    return ttable(["", "IMEI", "Partner", "Month", "Dealer", "State", "Model", "Total vivo", "What we found", "Final status"], page.map(function (r) { var fl = PFE.flagsOf(R, r); return [sevPill(R.SEV[r]), "<b>" + (R.IM[r] || "—") + "</b>", esc(D.partner[R.PAR[r]]), pfMonLab(R.MON[r]), esc(D.dealer[R.DLR[r]]), esc(D.state[R.STA[r]]), esc(D.model[R.MOD[r]]), rsF(R.TOT[r]), fl.map(function (f) { return PF_SEVI[f[1]] + " " + esc(f[2]); }).join("<br>"), R.G[r] ? PFE.finName[R.FINL[r]] : "—"]; }), 7, function (k) { return "im:" + page[k]; }) +
      '<div class="pager"><span class="mut">' + (L.length ? nI(p0 + 1) + "–" + nI(Math.min(L.length, p0 + P)) + " of " + nI(L.length) : "No lines") + "</span>" + (ST.page ? '<button class="btn sec sm" data-pg="-1">← Previous</button>' : "") + (p0 + P < L.length ? '<button class="btn sec sm" data-pg="1">Next →</button>' : "") + "</div>";
  }
  function tPrt() {
    var A = ST.A, R = ST.R, L = A.partner.filter(function (p) { return p.rows; });
    return box("🤝 Partner comparison", "Payout, fraud (wrong payout), suspected fraud and what to recover per partner. Tap a partner to filter everything.", ttable(["Partner", "Name in API logs", "Lines", "Payout", "🔴 Fraud", "Fraud %", "🟠 Suspected", "Suspected %", "🟡 Data issue", "Over-calculated", "Avg risk", "Biggest fraud pattern"], L.map(function (p) {
      var best = null; A.flags.forEach(function (f) { var v = A.PF.get(p.k + "|" + PF_BIT[f.k]) || 0; if (f.sev === 3 && v && (!best || v > best[1])) best = [f.name, v]; });
      var mt = R.hasLogs ? (R.pkMatch(p.k) ? "✓ " + esc(R.lp.filter(function (s, i) { return R.lpk[i] && R.lpk[i] === pfPKey(p.name, CFG.alias); }).slice(0, 3).join(", ")) : '<span class="warn2">Not found — set it in ⚙️ Settings</span>') : "—";
      return ["<b>" + esc(p.name) + "</b>", mt, V(p.rows), M(p.pay), { h: '<b class="rd">' + rs(p.wrong) + "</b>", v: Math.round(p.wrong), m: 1 }, { h: '<span class="hc" style="background:' + heatC(p.wrong / (p.pay || 1), 0.2, "o").bg + '">' + pc1(p.wrong, p.pay) + "</span>", v: p.pay ? { pct: p.wrong / p.pay } : "" }, M(p.check), P(p.check, p.pay), M(p.data), M(p.excess), V(Math.round(p.risk / (p.rows || 1))), best ? esc(best[0]) + " · " + rs(best[1]) : "—"];
    }), 2, function (k) { return "p:" + L[k].k; }));
  }
  function tGeo() {
    var A = ST.A, R = ST.R, S = A.state.filter(function (s) { return s.rows; }), DL = A.dealer.filter(function (d) { return d.sus; }).slice(0, 60);
    var dn = {}; for (var r = 0; r < R.N && Object.keys(dn).length < 5000; r++) if (R.DNM[r] && !dn[R.DLR[r]]) dn[R.DLR[r]] = R.dict.dname[R.DNM[r]];
    return '<div class="gd">' + box("🗺️ States", "Tap a state to filter", ttable(["State", "Lines", "Payout", "🔴 Fraud", "Fraud %", "🟠 Suspected"], S.map(function (s) { return ["<b>" + esc(s.name) + "</b>", V(s.rows), M(s.pay), { h: '<b class="rd">' + rs(s.wrong) + "</b>", v: Math.round(s.wrong), m: 1 }, P(s.wrong, s.pay), M(s.check)]; }), 1, function (k) { return "s:" + S[k].k; }), "w6") +
      box("🏪 Dealers with suspect lines", "Most fraud first (top 60)", ttable(["Dealer", "Lines", "Suspect lines", "🔴 Fraud", "🟠 Suspected"], DL.map(function (d) { return ["<b>" + esc(d.name) + "</b>" + (dn[d.k] ? "<small>" + esc(dn[d.k]) + "</small>" : ""), V(d.rows), V(d.sus), { h: '<b class="rd">' + rs(d.wrong) + "</b>", v: Math.round(d.wrong), m: 1 }, M(d.check)]; }), 1), "w6") +
      box("📱 Models", "Fraud and suspected fraud by model", ttable(["Model", "Lines", "Payout", "🔴 Fraud", "Fraud %", "🟠 Suspected"], A.model.filter(function (m) { return m.rows; }).slice(0, 30).map(function (m) { return [esc(m.name), V(m.rows), M(m.pay), M(m.wrong), P(m.wrong, m.pay), M(m.check)]; }), 1), "w6") + "</div>";
  }
  function tChk() {
    var R = ST.R, NM = { tot: "Total vivo", rate: "Subvention rate", orig: "Original txn amount", txn: "Customer txn amount", sub: "Subvention", cb: "Cashback", mf: "Machine fee", pf: "PF", isv: "ISV", icb: "ICB", reb: "Rebate", imei: "IMEI", partner: "Partner", dealer: "Dealer code", dname: "Dealer name", act: "Activation date", state: "State", model: "Model", mop: "MOP", month: "Month", date: "Date", scheme: "Scheme", sno: "S.No" };
    var files = (ST.R.parts || ST.files).map(function (f) { return f.sheets.filter(function (s) { return s.head; }).map(function (s) {
      var rev = {}; Object.keys(s.M).forEach(function (k) { rev[s.M[k]] = k; });
      var tr = (s.pre || []).filter(function (r) { return r.filter(function (v) { return typeof v === "number"; }).length >= 2; }).pop(), chk = [];
      if (tr) s.head.forEach(function (h, j) { if (typeof tr[j] === "number" && s.stat[j] && s.stat[j].nn) { var d = s.stat[j].sum - tr[j]; chk.push([esc(h), rsF(tr[j]), rsF(s.stat[j].sum), Math.abs(d) <= Math.max(2, Math.abs(tr[j]) * 0.0005) ? '<span class="ok2">✓ matches</span>' : '<span class="warn2">differs by ' + rsF(d) + "</span>"]); } });
      return box("📄 " + esc(f.name) + " · " + esc(s.name), nI(s.rows) + " lines · heading on row " + (s.hr + 1) + (s.noImei ? " · " + nI(s.noImei) + " rows without an IMEI skipped (" + rs(s.noImeiAmt) + ")" : "") + (f.secs ? " · read in " + Math.max(1, Math.round(f.secs)) + " s" : ""),
        (chk.length ? '<b class="st2">Sheet\'s total row vs the sum of its lines</b>' + ttable(["Column", "Total row", "Sum of lines", ""], chk, 1) : "") +
        '<b class="st2">Every column</b>' + ttable(["Column", "Used as", "Filled", "Numbers", "Sum", "Min", "Max", "Examples"], s.head.map(function (h, j) { var st = s.stat[j] || {}; return [esc(h || "(blank)"), rev[j] != null ? "<b>" + NM[rev[j]] + "</b>" : '<span class="mut">extra</span>', pc1(st.f, s.rows), nI(st.nn), st.nn ? nI(Math.round(st.sum)) : "—", st.mn != null ? nI(st.mn) : "—", st.mx != null ? nI(st.mx) : "—", esc((st.ex || []).join(", "))]; }), 2), "w12");
    }).join(""); }).join("");
    var L = R.LOGN, cov = R.months.filter(Boolean).map(function (m) { var c = R.cover(m); return [pfMonLab(m), Math.round(c * 100) + "%", c >= CFG.cover ? '<span class="ok2">✓ checked</span>' : '<span class="warn2">partly — read more logs</span>']; });
    var bad = []; (ST.R.parts || ST.files).forEach(function (f) { (f.part.badEg || []).slice(0, 20).forEach(function (b) { bad.push([esc(f.name), esc(b[0]), nI(b[1]), esc(b[2])]); }); });
    return logNote() + '<div class="gd">' + box("📜 API logs used", nI(L.rows) + " log rows · " + nI(L.matched) + " calls on paid IMEIs" + (L.tmin ? " · " + esc(LOGX.tstr(L.tmin).slice(0, 10)) + " → " + esc(LOGX.tstr(L.tmax).slice(0, 10)) : ""), ttable(["Source", "Rows", "Calls on paid IMEIs"], L.srcs.map(function (s) { return [(s.src === "old" ? "🟨 Old APIs" : "🟦 New APIs") + " · " + esc(s.name), nI(s.rows), nI(s.matched)]; }), 1) + (cov.length ? '<b class="st2">Do the logs cover each payout month?</b>' + ttable(["Month", "Days with logs", ""], cov, 1) : ""), "w6") +
      (bad.length ? box("⚠️ IMEIs that couldn't be read", "Saved as text with letters, cut short, or as a rounded number (like 8.64E+14)", ttable(["File", "Sheet", "Row", "Value"], bad, 2), "w6") : "") + files + "</div>";
  }
  // ---------------- IMEI: every payout + every API call ----------------
  function imeiSheet(r) {
    var R = ST.R, D = R.dict, g = R.G[r], cl = g ? PFE.claims(R, g) : [r], ev = PFE.events(R, g), pk = pfPKey(D.partner[R.PAR[r]], CFG.alias), own = R.PUSE[r] === 1;
    var tEnd = R.LOGN.tmax ? LOGX.tstr(R.LOGN.tmax) : "";
    var body = '<div class="kpg">' + kpi("IMEI", String(R.IM[r] || "—")) + kpi("Final status for " + esc(D.partner[R.PAR[r]] || "this partner"), PFE.finName[R.FINL[r]], esc(PFE.lastTxt(R, r) || "no block or release by this partner")) + kpi("Paid", cl.length + " time" + (cl.length > 1 ? "s" : ""), rs(cl.reduce(function (a, x) { return a + R.TOT[x]; }, 0))) + "</div>" +
      '<div class="help">🎯 The final status is the latest successful block or release on this IMEI by <b>the partner that was paid</b>' + (own ? "" : ' (this partner\'s name wasn\'t found in the logs, so every EMI partner\'s calls were used — set the name in ⚙️ Settings)') + '. Calls by non-EMI partners (Garantie, Cashify, Yaantra, Servify …) and trade-in / service-protection calls are ignored. ' + (tEnd ? "The logs used end at <b>" + esc(tEnd) + "</b>: a call after that isn\'t known here." : "") + "</div>" +
      '<b class="st2">Payouts on this IMEI</b>' + ttable(["", "Month", "Partner", "Dealer", "Model", "Total vivo", "Final status for this partner", "What we found"], cl.map(function (x) { return [sevPill(R.SEV[x]), pfMonLab(R.MON[x]), esc(D.partner[R.PAR[x]]), esc(D.dealer[R.DLR[x]]), esc(D.model[R.MOD[x]]), rsF(R.TOT[x]), "<b>" + PFE.finName[R.FINL[x]] + "</b><small>" + esc(PFE.lastTxt(R, x)) + "</small>", PFE.flagsOf(R, x).map(function (f) { return PF_SEVI[f[1]] + " " + esc(f[2]); }).join("<br>") || "—"]; }), 5) +
      '<b class="st2">API calls (oldest first) · ' + nI(ev.length) + '</b>' + (ev.length ? '<div class="tl2">' + ev.map(function (e) {
        var tag = e.non ? "not an EMI partner — ignored" : e.ign ? "not an EMI call — ignored" : own && e.pk !== pk ? "another partner — not used for " + D.partner[R.PAR[r]] : "", last = e.e === R.LST[r];
        return '<div class="te ' + (e.ok ? "ok" : "no") + " k" + e.kind + (tag ? " ig" : "") + (last ? " fin" : "") + '"><i>' + (e.kind === "Block" ? "🔒" : e.kind === "Release" ? "🔓" : e.kind === "Query" ? "🔎" : "•") + "</i><div><b>" + esc(e.kind) + (e.ok ? " ✓" : " ✕ failed") + "</b> · " + esc(e.time) + (last ? ' <span class="fin2">← final status</span>' : "") + "<small>" + esc([e.partner, e.api, e.dealer, e.model].filter(Boolean).join(" · ")) + (tag ? " · <em>" + esc(tag) + "</em>" : "") + "</small></div></div>"; }).join("") + "</div>" : '<div class="help">No API call for this IMEI in the logs used.</div>');
    sheet0("🕵️ IMEI " + (R.IM[r] || ""), body + '<div class="bar2"><button class="btn sec sm" id="imai">✨ Ask AI about this IMEI</button><button class="btn sec sm" id="imlive">🔎 Check it live in Product permissions</button></div>', true);
    var il = document.getElementById("imlive"); if (il) il.onclick = function () { liveCheck([String(R.IM[r])]); };
    var ib = document.getElementById("imai"); if (ib) ib.onclick = function () { var o = document.querySelector(".ov2"); if (o) o.remove(); ST.tab = "ai"; ST.aiBox = null; results(); ask("Explain IMEI " + R.IM[r] + ": is this payout fraud, suspected fraud or fine, and why? Walk through its payouts and API calls."); };
  }
  // ---------------- 🕘 history reports ----------------
  function histMetaOf(R) {
    var T = PFE.agg(R, {}).T, files = (R.parts || []).map(function (P) { return { name: P.name, size: P.size, lines: P.part.n }; });
    return { title: files.map(function (f) { return f.name.replace(/\.(xlsx|xlsm|xls|csv|txt)$/i, ""); }).join(" + ").slice(0, 140), files: files, logs: R.LOGN.srcs.map(function (s) { return { src: s.src, name: s.name, rows: s.rows }; }), from: R.LOGN.tmin ? LOGX.tstr(R.LOGN.tmin) : "", to: R.LOGN.tmax ? LOGX.tstr(R.LOGN.tmax) : "", lines: T.rows, partners: R.dict.partner.filter(Boolean).slice(0, 8), months: R.months.filter(Boolean).map(pfMonLab), readWarn: ST.readWarn || [], cfg: { actDays: CFG.actDays, cover: CFG.cover, oldDays: CFG.oldDays } };
  }
  function histSave(R) {
    var meta = histMetaOf(R);
    PFH.save(R, meta).then(function (M) { if (ST.R === R) { ST.histId = M.id; if (ST.ai || ST.chat.length) histNote(); } toast(M.full ? "🕘 Saved to History reports" : "🕘 Saved the summary to History reports (not enough space on this device for the whole check)"); return PFH.list(); }).then(function (L) { if (L) ST.hist = L; }, function (e) { toast("Couldn't save to History reports: " + (e && e.message || e)); });
  }
  function histNote() { if (ST.histId) PFH.note(ST.histId, { ai: ST.ai && ST.ai.text ? ST.ai : null, chat: ST.chat.slice(-40) }); }
  function histRow(m) {
    var T = m.T || {};
    return '<div class="hr2"><div><b>' + esc(m.title || "Payout check") + '</b><small>' + esc(new Date(m.at).toLocaleString("en-IN")) + " · " + nI(T.rows) + " lines · " + (m.months || []).slice(0, 4).join(", ") + ((m.months || []).length > 4 ? " …" : "") + (m.to ? " · logs to " + esc(m.to.slice(0, 10)) : "") + '</small><span class="hk"><i class="r">🔴 ' + rs(T.wrong) + '</i><i class="a">🟠 ' + rs(T.check) + "</i><i>of " + rs(T.pay) + "</i>" + (m.full ? "" : '<i class="m">summary only</i>') + '</span></div><div class="hb"><button class="btn sec sm" data-ho="' + esc(m.id) + '">Open</button></div></div>';
  }
  function histBox() {
    var L = ST.hist || []; if (!L.length) return "";
    return box("🕘 History reports", "Your last " + Math.min(L.length, PFH.KEEP) + " checks, kept on this device — open one to see every tab, filter, export and Ask AI again.", L.slice(0, 5).map(histRow).join("") + (L.length > 5 ? '<div class="bar2"><button class="btn ghost sm" id="hall">See all ' + L.length + " →</button></div>" : ""), "w12");
  }
  function histView() {
    busy("Opening History reports…", 0.3);
    PFH.list().then(function (L) {
      busy(""); ST.hist = L;
      VIEW.innerHTML = '<div class="bar2" style="margin:0 0 10px">' + (ST.R ? '<button class="btn sec" id="hback">← Back to the results</button>' : "") + '<button class="btn ghost" id="hnew">＋ New check</button></div>' +
        box("🕘 History reports", L.length ? "The last " + PFH.KEEP + " EMI payout fraud checks on this device, newest first. A check opens with every tab, filter, export and Ask AI, as it was." : "No checks yet. Every check you run is kept here (the last " + PFH.KEEP + ").", L.map(function (m) { return histRow(m).replace('<div class="hb">', '<div class="hb"><button class="ic2" data-hd="' + esc(m.id) + '" title="Delete">🗑</button>'); }).join("") + '<div class="mut" style="font-size:12px;margin-top:8px">Kept only on this device (phone or computer) and only for you — clearing the app\'s data removes them. When space runs short, the oldest checks keep only their summary.</div>', "w12");
      if ($("hback")) $("hback").onclick = function () { results(); }; $("hnew").onclick = setup;
      [].forEach.call(VIEW.querySelectorAll("[data-ho]"), function (b) { b.onclick = function () { histOpen(b.dataset.ho); }; });
      [].forEach.call(VIEW.querySelectorAll("[data-hd]"), function (b) { b.onclick = function () { if (!confirm("Delete this check from History reports?")) return; PFH.remove(b.dataset.hd).then(histView); }; });
    }, function () { busy(""); toast("History reports couldn't be opened on this device"); });
  }
  function histOpen(id) {
    var m = (ST.hist || []).filter(function (x) { return x.id === id; })[0]; if (!m) return;
    if (!m.full) return histSummary(m);
    busy("Opening the saved check…", 0.2);
    PFH.load(id).then(function (R) {
      ST.R = R; ST.F = { partner: -1, month: 0, state: -1, flag: "" }; ST.tab = "ov"; ST.ai = m.ai || null; ST.chat = m.chat || []; ST.histId = id; ST.histMeta = m; ST.readWarn = m.readWarn || []; ST.q = ""; ST.aiBox = null;
      calc(); busy(""); results();
    }).catch(function (e) { busy(""); toast(e && e.message || "Couldn't open it"); histSummary(m); });
  }
  function histSummary(m) {
    var T = m.T || {};
    sheet0("🕘 " + (m.title || "Payout check") + " · " + new Date(m.at).toLocaleString("en-IN"), '<div class="help w">Only the summary of this check is kept on this device. To see every tab again, run the check again with the same files.</div><div class="kpg">' + kpi("Payout checked", rs(T.pay), nI(T.rows) + " lines") + kpi("🔴 Fraud", rs(T.wrong), nI(T.sus) + " lines", "r") + kpi("🟠 Suspected", rs(T.check), nI(T.susCheck) + " lines", "a") + "</div>" +
      '<b class="st2">Partners</b>' + ttable(["Partner", "Lines", "Payout", "Fraud", "Suspected"], (m.partners || []).map(function (p) { return [esc(p.name), nI(p.rows), rs(p.pay), rs(p.wrong), rs(p.check)]; }), 1) +
      '<b class="st2">Patterns</b>' + ttable(["Pattern", "Lines", "IMEIs", "Payout"], (m.flags || []).map(function (f) { return [PF_SEVI[f.sev] + " " + esc(f.name), nI(f.rows), nI(f.imeis), rs(f.amt)]; }), 1) +
      '<b class="st2">Top suspect lines</b>' + ttable(["IMEI", "Partner", "Month", "Total", "Category", "Found", "Final status"], (m.top || []).slice(0, 100).map(function (x) { return [x[0], esc(x[1]), esc(x[2]), rsF(x[3]), esc(x[4]), esc(x[5]), esc(x[6])]; }), 3), true);
  }
  // 🔎 a second opinion straight from the portals: Product permissions' IMEI search reads every old / new API log of these IMEIs (up to 500)
  function liveCheck(L) {
    L = L.filter(Boolean).slice(0, 500); if (!L.length) return;
    try { var IS = JSON.parse(localStorage.getItem("pp-is") || "null") || { q: [], res: {}, src: { evd: 1, elog: 1, ilog: 1 }, f: {} }; IS.imeis = L; IS.q = []; IS.res = {}; IS.src = Object.assign({ evd: 1, elog: 1, ilog: 1 }, IS.src || {}); localStorage.setItem("pp-is", JSON.stringify(IS)); localStorage.setItem("pp-mode", "imei"); } catch (e) { return toast("Couldn't open the IMEI search"); }
    toast("Opening IMEI search with " + nI(L.length) + " IMEI" + (L.length > 1 ? "s" : "") + " — tap 🔎 Search everywhere"); setTimeout(function () { location.href = "prodperm.html"; }, 600);
  }
  function sheet0(title, html, wide) {
    var o = document.createElement("div"); o.className = "ov2"; o.innerHTML = '<div class="sh2' + (wide ? " w" : "") + '"><div class="shh"><b>' + esc(title) + '</b><button class="ic2" data-x>✕</button></div><div class="shb">' + html + "</div></div>";
    o.onclick = function (e) { if (e.target === o || e.target.hasAttribute("data-x")) o.remove(); }; document.body.appendChild(o);
  }
  // ---------------- ⬇ Excel: summary, patterns, partners, months, states, dealers, every suspect line, API history of the wrong-payout IMEIs ----------------
  function excel() {
    var R = ST.R, A = ST.A, D = R.dict, L = PFE.suspects(R, ST.F, 1), T = A.T, fl = ST.F;
    var filt = [fl.partner >= 0 ? "Partner: " + D.partner[fl.partner] : "", fl.month ? "Month: " + pfMonLab(fl.month) : "", fl.state >= 0 ? "State: " + D.state[fl.state] : "", fl.flag ? "Pattern: " + PF_FLAGS[PF_BIT[fl.flag]][2] : ""].filter(Boolean).join(" · ") || "All";
    var sum = [["EMI partner payout fraud check"], ["Filters", filt], ["Made", new Date().toLocaleString("en-IN")], [], ["Indicator", "Value"], ["Payout lines checked", T.rows], ["IMEIs", T.imeis], ["Payout checked (₹)", Math.round(T.pay)], ["Fraud — wrong payout (₹)", Math.round(T.wrong)], ["Fraud %", +(T.wrong / (T.pay || 1) * 100).toFixed(2)], ["Fraud lines", T.sus], ["Fraud IMEIs", T.wrongImeis], ["Suspected fraud (₹)", Math.round(T.check)], ["Over-calculated (₹)", Math.round(T.excess)], ["API log rows used", R.LOGN.rows]];
    if (ST.ai && ST.ai.text) sum.push([], ["AI summary & action plan"], [ST.ai.text]);
    var ev = []; L.forEach(function (r) { if (R.SEV[r] === 3 && R.G[r] && ev.length < 300000) PFE.events(R, R.G[r]).forEach(function (e) { ev.push([R.IM[r], e.time, e.kind, e.ok ? "Success" : "Failed", e.partner, e.dealer, e.model]); }); });
    var seen = {}; ev = ev.filter(function (e) { var k = e.join("|"); if (seen[k]) return false; seen[k] = 1; return true; });
    var at = R.at, numv = function (k, r) { var v = R.num(k, r); return isNaN(v) ? "" : Math.round(v * 100) / 100; };
    var sheets = [
      { name: "Summary", head: ["", ""], n: sum.length, row: function (i) { return sum[i]; } },
      { name: "Patterns", head: ["Severity", "Pattern", "What it means", "Lines", "IMEIs", "Payout (₹)"], n: A.flags.length, row: function (i) { var f = A.flags[i]; return [PF_SEVN[f.sev], f.name, PF_FLAGS[PF_BIT[f.k]][3], f.rows, f.imeis, Math.round(f.amt)]; } },
      { name: "Partners", head: ["Partner", "Lines", "Payout (₹)", "Fraud (₹)", "Fraud %", "Suspected (₹)", "Over-calculated (₹)", "Suspect lines"], n: A.partner.length, row: function (i) { var p = A.partner[i]; return [p.name, p.rows, Math.round(p.pay), Math.round(p.wrong), +(p.wrong / (p.pay || 1) * 100).toFixed(2), Math.round(p.check), Math.round(p.excess), p.sus]; } },
      { name: "Months", head: ["Month", "Lines", "Payout (₹)", "Fraud (₹)", "Fraud %", "Suspected (₹)"], n: A.month.length, row: function (i) { var m = A.month[i]; return [m.name, m.rows, Math.round(m.pay), Math.round(m.wrong), +(m.wrong / (m.pay || 1) * 100).toFixed(2), Math.round(m.check)]; } },
      { name: "States", head: ["State", "Lines", "Payout (₹)", "Fraud (₹)", "Fraud %", "Suspected (₹)"], n: A.state.length, row: function (i) { var m = A.state[i]; return [m.name, m.rows, Math.round(m.pay), Math.round(m.wrong), +(m.wrong / (m.pay || 1) * 100).toFixed(2), Math.round(m.check)]; } },
      { name: "Dealers", head: ["Dealer", "Lines", "Payout (₹)", "Fraud (₹)", "Suspected (₹)", "Suspect lines"], n: A.dealer.length, row: function (i) { var m = A.dealer[i]; return [m.name, m.rows, Math.round(m.pay), Math.round(m.wrong), Math.round(m.check), m.sus]; } },
      { name: "Suspect lines", head: ["Severity", "IMEI", "Partner", "Month", "Dealer code", "State", "Model", "MOP", "Customer amount", "Original amount", "Subvention rate", "Subvention", "Cashback", "Machine fee", "Total vivo", "Over-calculated", "Patterns", "Activation date", "Final API status", "Block time", "Blocked by", "Earlier payout month", "File", "Sheet", "Row"], n: L.length, row: function (i) {
        var r = L[i], a = at(r), P = a[0], k = a[1], bb = R.BLK[r], sh = P.sheets[P.part.sh[k]] || {};
        return [PF_SEVN[R.SEV[r]], R.IM[r] ? String(R.IM[r]) : "", D.partner[R.PAR[r]], pfMonLab(R.MON[r]), D.dealer[R.DLR[r]], D.state[R.STA[r]], D.model[R.MOD[r]], numv("mop", r), numv("txn", r), numv("orig", r), (function () { var v = R.num("rate", r); return isNaN(v) ? "" : +(v * 100).toFixed(3) + "%"; })(), numv("sub", r), numv("cb", r), numv("mf", r), Math.round(R.TOT[r] * 100) / 100, Math.round(R.EXC[r] * 100) / 100, PFE.flagsOf(R, r).map(function (f) { return f[2]; }).join("; "), R.HASA[r] ? (R.ACT[r] > 0 ? new Date(R.ACT[r] * 864e5).toISOString().slice(0, 10) : R.ACT[r] < 0 ? "Activated" : "Not activated") : "", R.G[r] ? PFE.finName[R.FINL[r]].replace(/^\W+\s*/, "") : "", bb >= 0 ? LOGX.tstr(R.E.T[bb]) : "", bb >= 0 ? R.lp[R.E.P[bb]] : "", R.PREV[r] >= 0 ? pfMonLab(R.MON[R.PREV[r]]) : "", P.name, sh.name || "", P.part.rn[k]];
      } },
      { name: "API history (fraud)", head: ["IMEI", "Time", "Call", "Result", "Partner", "Dealer", "Model"], n: ev.length, row: function (i) { var e = ev[i]; return [String(e[0])].concat(e.slice(1)); } }
    ];
    busy("Making the Excel…", 0); xlsxBig(sheets, function (p) { busy("Making the Excel…", p); }).then(function (b) { busy(""); download(b, "EMI_payout_fraud_check_" + new Date(Date.now() + 19800000).toISOString().slice(0, 10) + ".xlsx"); toast("Excel ready · " + nI(L.length) + " suspect lines"); }, function (e) { busy(""); toast("Excel failed: " + (e && e.message || e)); });
  }
  // ---------------- ✨ Ask AI ----------------
  // what the AI reads: the totals and every criterion, plus (for the question asked) the IMEIs, partners, states, dealers, models, months and patterns it names, and the box it was asked from
  function aiCtx(q, boxId) {
    var R = ST.R, A = ST.A, D = R.dict, T = A.T, NF = PF_FLAGS.length, ql = String(q || "").toLowerCase(), ex = {};
    var cut = function (o, n) { var s = JSON.stringify(o); return s.length > n ? s.slice(0, n) : s; };
    var base = { about: "vivo India pays EMI affordability partners (POS, banks, NBFCs) subvention + cashback + machine fee per IMEI. Payout is valid only when the IMEI is really blocked (EMI booked) and stays blocked; the final status is the latest successful block/release API call on the IMEI by the SAME partner that was paid (calls by non-EMI partners like Garantie, Cashify, Yaantra, Servify are ignored). A status can only be as recent as the logs used (see logs.to). Activation is NOT a payout rule: 'Paid, not activated' is info only; activation more than " + CFG.actDays + " days after the block is suspected fraud. Categories: Fraud (wrong payout) = sev 3, Suspected fraud = sev 2, Data issue = sev 1. Risk score per line: 40 per fraud pattern, 20 per suspected, 5 per data issue (max 100).",
      filters: { partner: ST.F.partner >= 0 ? D.partner[ST.F.partner] : "all", month: ST.F.month ? pfMonLab(ST.F.month) : "all", state: ST.F.state >= 0 ? D.state[ST.F.state] : "all", pattern: ST.F.flag ? PF_FLAGS[PF_BIT[ST.F.flag]][2] : "all" },
      totals: { lines: T.rows, imeis: T.imeis, payout: Math.round(T.pay), fraud: Math.round(T.wrong), fraudPct: +(T.wrong / (T.pay || 1) * 100).toFixed(2), fraudLines: T.sus, fraudImeis: T.wrongImeis, suspected: Math.round(T.check), suspectedLines: T.susCheck, dataIssue: Math.round(T.dataAmt), overCalculated: Math.round(T.excess), paidNotActivatedInfo: T.info, avgRisk: +(T.risk / (T.rows || 1)).toFixed(1) },
      logs: { rows: R.LOGN.rows, from: R.LOGN.tmin ? LOGX.tstr(R.LOGN.tmin).slice(0, 10) : "", to: R.LOGN.tmax ? LOGX.tstr(R.LOGN.tmax).slice(0, 10) : "", monthCoverage: R.months.filter(Boolean).map(function (m) { return pfMonLab(m) + " " + Math.round(R.cover(m) * 100) + "%"; }) },
      patterns: A.flags.map(function (f, b) { if (!f.rows) return null; var tp = A.partner.map(function (p) { return [p.name, A.PF.get(p.k + "|" + b) || 0]; }).filter(function (x) { return x[1]; }).sort(function (x, y) { return y[1] - x[1]; }).slice(0, 3); return { pattern: f.name, category: PF_SEVN[f.sev], meaning: PF_FLAGS[b][3], lines: f.rows, imeis: f.imeis, payout: Math.round(f.amt), topPartners: tp.map(function (x) { return x[0] + " " + Math.round(x[1]); }) }; }).filter(Boolean),
      partners: A.partner.slice(0, 15).map(function (p) { return { partner: p.name, lines: p.rows, payout: Math.round(p.pay), fraud: Math.round(p.wrong), fraudPct: +(p.wrong / (p.pay || 1) * 100).toFixed(2), suspected: Math.round(p.check), dataIssue: Math.round(p.data), avgRisk: +(p.risk / (p.rows || 1)).toFixed(1) }; }),
      months: A.month.map(function (m) { return { month: m.name, payout: Math.round(m.pay), fraud: Math.round(m.wrong), suspected: Math.round(m.check) }; }),
      states: A.state.slice(0, 12).map(function (s) { return { state: s.name, fraud: Math.round(s.wrong), suspected: Math.round(s.check) }; }),
      dealers: A.dealer.filter(function (d) { return d.wrong + d.check; }).slice(0, 12).map(function (d) { return { dealer: d.name, lines: d.rows, fraud: Math.round(d.wrong), suspected: Math.round(d.check), avgRisk: +(d.risk / (d.rows || 1)).toFixed(1) }; }),
      models: A.model.filter(function (m) { return m.wrong + m.check; }).slice(0, 8).map(function (m) { return { model: m.name, fraud: Math.round(m.wrong), suspected: Math.round(m.check) }; }),
      activationAfterBlock: A.act.filter(function (x) { return x.rows; }).map(function (x) { return { group: x.name, lines: x.rows, payout: Math.round(x.pay), fraud: Math.round(x.wrong), suspected: Math.round(x.check) }; }),
      riskBands: A.rb.map(function (x) { return { band: x.name, lines: x.rows, payout: Math.round(x.pay) }; }),
      finalStatusOfPaidImeis: { rule: "latest successful block/release by the partner that was paid; non-EMI partners ignored", blocked: A.fin[2], released: A.fin[3], blockedOnlyByAnotherPartner: A.fin[6], blockFailed: A.fin[4], queryOnly: A.fin[5], noLogByThisPartner: A.fin[0] } };
    // the IMEIs in the question: every payout and every API call
    var ims = (String(q || "").match(/\d{14,17}/g) || []).slice(0, 5);
    if (ims.length) ex.imeis = ims.map(function (s) { var g = R.find(+s); if (!g) return { imei: s, found: "not in the payout files" }; var cl = PFE.claims(R, g); return { imei: s, payouts: cl.map(function (x) { return { month: pfMonLab(R.MON[x]), partner: D.partner[R.PAR[x]], finalStatusForThisPartner: PFE.finName[R.FINL[x]], statusFrom: PFE.lastTxt(R, x), dealer: D.dealer[R.DLR[x]], model: D.model[R.MOD[x]], total: Math.round(R.TOT[x]), category: PF_CAT[R.SEV[x]], risk: R.RSK[x], found: PFE.flagsOf(R, x).map(function (f) { return f[2]; }), activation: PF_ABK[R.ABK[x]] }; }), apiCalls: PFE.events(R, g).slice(-60).map(function (e) { return e.time + " " + e.kind + (e.ok ? " ok" : " failed") + " · " + e.partner + " · " + e.api + (e.ign ? " · ignored (not EMI)" : ""); }), logsEndAt: R.LOGN.tmax ? LOGX.tstr(R.LOGN.tmax) : "" }; });
    // names in the question: partners, states, dealers, models, months → their split by pattern
    var named = function (dict, field, L, byFlag) { var out = []; dict.forEach(function (n, k) { if (!k || !n || n.length < 3) return; if (ql.indexOf(String(n).toLowerCase()) < 0) return; var o = L.filter(function (x) { return x.k === k; })[0]; if (!o) return; out.push({ name: n, lines: o.rows, payout: Math.round(o.pay), fraud: Math.round(o.wrong), suspected: Math.round(o.check), byPattern: byFlag ? byFlag(k) : undefined }); }); return out.slice(0, 4); };
    var flagSplit = function (M, k) { var o = {}; for (var b = 0; b < NF; b++) { var v = M.get(k + "|" + b); if (v) o[PF_FLAGS[b][2]] = Math.round(v); } return o; };
    var np = named(D.partner, "partner", A.partner, function (k) { return flagSplit(A.PF, k); }), ns = named(D.state, "state", A.state, function (k) { return flagSplit(A.SF, k); }), nd = named(D.dealer, "dealer", A.dealer), nm = named(D.model, "model", A.model, function (k) { return flagSplit(A.MOF, k); });
    if (np.length) ex.partnersAsked = np; if (ns.length) ex.statesAsked = ns; if (nd.length) ex.dealersAsked = nd; if (nm.length) ex.modelsAsked = nm;
    // patterns named (by words of their name or key) → 12 example lines with their API calls
    var fl = PF_FLAGS.map(function (f, b) { var w = f[2].toLowerCase().replace(/[()]/g, "").split(/[^a-z0-9]+/).filter(function (x) { return x.length > 3 && !/payout|after|before|month|lines|from|with/.test(x); }); var hit = ql.indexOf(f[0].toLowerCase()) >= 0 || (w.length && w.filter(function (x) { return ql.indexOf(x) >= 0; }).length >= Math.min(2, w.length)); return hit && A.flags[b].rows ? b : -1; }).filter(function (b) { return b >= 0; }).slice(0, 3);
    if (!fl.length && /suspect|case|example|scenario|imei/.test(ql)) fl = A.flags.map(function (f, b) { return [b, f.amt]; }).filter(function (x) { return x[1]; }).sort(function (x, y) { return y[1] - x[1]; }).slice(0, 2).map(function (x) { return x[0]; });
    if (fl.length) ex.patternExamples = fl.map(function (b) { return { pattern: PF_FLAGS[b][2], examples: PFE.suspects(R, Object.assign({}, ST.F, { flag: PF_FLAGS[b][0] }), 0).slice(0, 12).map(function (r) { return { imei: String(R.IM[r]), partner: D.partner[R.PAR[r]], month: pfMonLab(R.MON[r]), dealer: D.dealer[R.DLR[r]], total: Math.round(R.TOT[r]), found: PFE.flagsOf(R, r).map(function (f) { return f[2]; }), calls: R.G[r] ? PFE.events(R, R.G[r]).slice(-6).map(function (e) { return e.time.slice(0, 16) + " " + e.kind + (e.ok ? "" : " failed"); }) : [] }; }) }; });
    if (boxId && boxId.tables) ex.tableAskedAbout = { title: boxId.title, note: boxId.sub, tables: boxId.tables.map(function (t) { return { head: t.head, rows: t.rows.slice(0, 40).map(function (r) { return r.map(function (v) { return v && typeof v === "object" && "pct" in v ? (v.pct * 100).toFixed(1) + "%" : typeof v === "number" ? Math.round(v * 100) / 100 : v; }); }) }; }) };
    var exs = Object.keys(ex).length ? cut(ex, 16000) : "";
    return cut(base, 30000 - exs.length) + (exs ? "\nFOR THIS QUESTION: " + exs : "");
  }
  function localPlan() {
    var A = ST.A, T = A.T, f = A.flags.filter(function (x) { return x.sev === 3 && x.rows; }).sort(function (a, b) { return b.amt - a.amt; }), p = A.partner.filter(function (x) { return x.wrong; });
    return "**Summary:** " + verdictLine(A) + ". " + rs(T.check) + " more needs a check.\n\n**Biggest patterns**\n" + f.slice(0, 4).map(function (x) { return "- " + x.name + ": " + nI(x.imeis) + " IMEIs, " + rs(x.amt); }).join("\n") + "\n\n**Recover first from**\n" + p.slice(0, 3).map(function (x) { return "- " + x.name + ": " + rs(x.wrong) + " (" + pc1(x.wrong, x.pay) + " of its payout)"; }).join("\n") +
      "\n\n**Action plan**\n1. Send each partner its list of fraud (wrong-payout) IMEIs (⬇ Excel → Suspect lines) and adjust it in the next settlement.\n2. Before every settlement, pay only IMEIs whose latest successful API call is a block, and pay each IMEI once.\n3. Ask partners to explain releases right after month-end, and re-blocks of the same IMEI.\n4. Correct the over-calculated cashback / subvention / machine-fee lines with the reconciliation team.";
  }
  function aiPlan() {
    ST.ai = { wait: 1 }; if ($("aic")) $("aic").innerHTML = '<div class="bh"><div><h3>✨ AI summary & action plan</h3></div></div>' + aiCard();
    api({ action: "ai-ask", question: "You are vivo India's Business Innovation analyst. From these EMI partner payout fraud check results, write for vivo management: 1) a 2-sentence summary with the fraud (wrong payout) amount and %, and the suspected fraud amount, 2) the 3-4 biggest fraud and suspected-fraud patterns and what each means (fraud, partner system gap or reconciliation mistake), 3) which partners, months, states and dealers to act on first with amounts, 4) a numbered action plan: recovery from partners, controls before the next settlement, API / vWork checks, and who owns each step. Activation is not a payout rule (only very late activation is suspected). Short bullet points, ₹ in Indian format, only numbers from the data.", context: aiCtx("summary action plan"), history: [], ctxMax: 36000 })
      .then(function (r) { ST.ai = r && r.ok && r.text ? { text: r.text } : { text: localPlan(), local: 1 }; }, function () { ST.ai = { text: localPlan(), local: 1 }; })
      .then(function () { histNote(); if (ST.tab === "ov") results(); });
  }
  function tAi() {
    var A = ST.A, D = ST.R.dict, f3 = A.flags.map(function (f, b) { return [f, b]; }).filter(function (x) { return x[0].rows && x[0].sev >= 2; }).sort(function (x, y) { return y[0].amt - x[0].amt; }).slice(0, 3), tp = A.partner.filter(function (p) { return p.wrong; })[0], td = A.dealer.filter(function (d) { return d.wrong; })[0];
    var Q = ["Make an action plan to recover the fraud (wrong payout)", "Which partner looks like deliberate fraud and why?"].concat(f3.map(function (x) { return "Explain the " + nI(x[0].rows) + " “" + x[0].name + "” cases with examples"; })).concat([tp ? "What should we do with " + tp.name + "? Show its patterns" : "", td ? "Why is dealer " + td.name + " risky?" : "", "Compare partners by fraud % and suspected fraud %", "Is very late activation concentrated in some dealers or models?", "Which IMEIs show block → unblock → re-block?", "What controls stop this before the next settlement?", tp ? "Write an email to " + tp.name + " with these findings" : "Write an email to the partners with these findings"]).filter(Boolean);
    var bx = ST.aiBox;
    return '<div class="bx ai"><div class="bh"><div><h3>✨ Ask AI about these results</h3><p>Ask about any criterion, scenario, partner, dealer, state, model or IMEI (type the 15 digits). The AI sees the totals, every pattern, the splits, the activation and risk analysis and — for your question — the matching suspect cases and their API calls.</p></div></div>' + (bx ? '<div class="help">📌 Asking about: <b>' + esc(bx.title) + '</b> <button class="lk" id="aibx">✕ not this table</button></div>' : "") + '<div id="aih">' + (ST.chat.length ? ST.chat.map(function (m) { return '<div class="msg ' + m.role + '">' + (m.role === "user" ? esc(m.content) : md(m.content)) + "</div>"; }).join("") : "") + (ST.chatWait ? '<div class="msg assistant"><span class="dots">Thinking</span></div>' : "") + '</div><div class="ex">' + (bx ? ["Explain this table: what stands out?", "Which rows here need action first, and why?", "Turn this table into 3 findings for management"] : Q).map(function (q) { return '<button data-q="' + esc(q) + '">' + esc(q) + "</button>"; }).join("") + '</div><div class="smr sm1"><input id="aiq" placeholder="Ask anything about these payouts…"><button class="btn pri sm" id="aisend">Send</button>' + (ST.chat.length ? '<button class="btn ghost sm" id="aiclr">Clear</button>' : "") + "</div></div>";
  }
  function ask(q) {
    if (ST.chatWait) return; var boxId = ST.aiBox || null; ST.chat.push({ role: "user", content: q }); ST.chatWait = 1; if (ST.tab === "ai") results();
    var hist = []; for (var i = 0; i + 1 < ST.chat.length - 1; i++) if (ST.chat[i].role === "user" && ST.chat[i + 1].role === "assistant") hist.push({ q: ST.chat[i].content, a: ST.chat[i + 1].content });
    api({ action: "ai-ask", question: "You are vivo India's BI analyst for EMI partner payouts (subvention, cashback, machine fee per IMEI). Answer using only the data given. Be concrete and short, use bullet points, ₹ in Indian format. Say which category (fraud, suspected fraud, data issue, info) a case falls in and why. If the data doesn't show something, say so.\n\nQuestion: " + q, context: aiCtx(q, boxId), history: hist.slice(-5), ctxMax: 36000 })
      .then(function (r) { ST.chat.push({ role: "assistant", content: r && r.ok && r.text ? r.text : (r && r.error) || "The AI is busy — try again in a minute." }); }, function () { ST.chat.push({ role: "assistant", content: "No connection — try again." }); })
      .then(function () { ST.chatWait = 0; histNote(); if (ST.tab === "ai") { results(); var h = $("aih"); if (h) h.lastElementChild && h.lastElementChild.scrollIntoView({ block: "nearest" }); } });
  }
  function md(t) { return esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/^#{1,4}\s*(.+)$/gm, "<b>$1</b>").replace(/^\s*[-•]\s+(.+)$/gm, "<span class=\"li\">• $1</span>").replace(/\n/g, "<br>"); }

  window.__pageBack = function () { if (document.querySelector(".ov2")) { document.querySelector(".ov2").remove(); return true; } if (ST.R && !$("tab")) { results(); return true; } return false; };
  api({ action: "tl-use", tool: "payfraud" });
  setup(); loadRuns();
