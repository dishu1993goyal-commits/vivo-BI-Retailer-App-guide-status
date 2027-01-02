  // ================= 🧭 step 1: the payout sheets + vivo's own records (📜 API logs · 📋 EMI validation detail · 🗂 Registeration Imeis) → 🔎 check =================
  var VIEW = $("view"), BB = window.BIBot && window.BIBot.version ? window.BIBot : null;
  var ST = { readWarn: [], files: [], runs: null, sel: ls("pf-sel") || {}, rsel: ls("pf-rsel") || {}, upl: [], act: null, R: null, A: null, F: { partner: -1, month: 0, state: -1, flag: "" }, tab: "ov", page: 0, q: "", cls: 0, sus: null, chat: [], ai: null, busy: "" };
  var CFG0 = { oldDays: 60, cover: 1, actDays: 30, look: 15, gen: "auto", box: 5, tolR: 5, tolP: 1, alias: {} }, CFG = Object.assign({}, CFG0, ls("pf-cfg") || {}); if (CFG.cv !== 2) { CFG.cover = 1; CFG.cv = 2; }   // earlier versions called a month covered with 90% of its days: a phone blocked on a missing day looked like fraud
   if (CFG.nonEmi && CFG.nonEmi.map(function (w) { return w.toLowerCase(); }).join() === "garantie,cashify,yaantra,servify") delete CFG.nonEmi;
  var RC = {}, tick = function () { return new Promise(function (r) { setTimeout(r, 20); }); };
  function busy(t, p) { ST.busy = t || ""; var b = $("busy"); if (!b) return; b.style.display = t ? "" : "none"; if (t) b.innerHTML = '<div class="spin"></div><div><b>' + esc(t) + "</b>" + (p == null ? "" : '<div class="pb"><i style="width:' + Math.round(Math.max(0, Math.min(1, p)) * 100) + '%"></i></div>') + "</div>"; }
  function mb(n) { return (n / 1048576).toFixed(n > 1e8 ? 0 : 1) + " MB"; }
  function inMon(m) { return m ? Math.floor(m / 100) + "-" + ("0" + m % 100).slice(-2) : ""; }
  function when(t) { return new Date(t).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); }
  function dS2(s) { return Math.floor(LOGX.secs(String(s).slice(0, 10) + " 00:00:00") / 86400); }

  // ---------- what can be chosen: log reads, and the two reports (on this device or on the server; older EMI validation reads too)
  function logRuns() { return (ST.runs || []).filter(function (r) { return r.src === "old" || r.src === "new"; }); }
  function logBad(r) { return !!r.inc || !!r.trunc || /didn't answer|stopped at the limit|portal counted|narrow the dates/i.test(r.msg || ""); }
  function repItems(rep) {
    var L = BR.list(rep).map(function (r) { var m = BR.meta(r.id); return { id: r.id, rep: rep, n: r.n, at: r.at, f: (m || r).f || {}, ft: r.ft || "", name: r.name || "", loc: r.loc, srv: r.srv, full: r.loc || r.full, sz: r.sz, src: r.src, by: r.by || "", m: m || { f: r.f || {}, at: r.at, n: r.n, src: r.src, trunc: r.trunc, span: r.span, fins: r.fins, ec: r.ec, st: r.st } }; }), have = {}; L.forEach(function (x) { have[x.id] = 1; });
    if (rep === "emi") (ST.runs || []).forEach(function (r) { if (r.src !== "evd" || (r.bg && have[r.bg])) return; var f = r.f || {}, more = r.n > 50000; L.push({ id: "evd:" + r.id, rep: rep, n: r.n, at: r.at, f: f, ft: [f.from || f.to ? dW(f.from) + " to " + dW(f.to) : "", (f.finance || []).join(", "), (f.company || []).join(", ")].filter(Boolean).join(" · "), name: "", loc: false, srv: 1, full: 1, old: r, by: r.by || "", m: { f: f, at: r.at, n: Math.min(r.n, 50000), trunc: more || logBad(r) ? 1 : 0, posT: more ? "only the first 50,000 of its rows are kept. Read it again to get all rows" : "" } }); });
    return L.sort(function (a, b) { return b.at - a.at; });
  }
  function chosen(rep) { return repItems(rep).filter(function (x) { return ST.rsel[x.id]; }); }
  function scopeTxt(x) { var c = PFE.repCover({ kind: x.rep, meta: x.m, name: "" }, 0, CFG.alias); return c.pos ? '<span class="warn2">◐ proves only what is in it: ' + esc(c.pos) + "</span>" : c.up ? '<span class="ok2">✓ counts as complete when at least 80% of the paid IMEIs of a month are in it</span>' : c.fins || c.sts ? '<span class="ok2">✓ complete for ' + esc([c.fins ? Object.keys(c.fins).length + " finance compan" + (Object.keys(c.fins).length > 1 ? "ies" : "y") : "", c.sts ? c.sts.length + " state compan" + (c.sts.length > 1 ? "ies" : "y") : ""].filter(Boolean).join(" and ")) + "</span>" : '<span class="ok2">✓ complete: also proves that an IMEI is missing</span>'; }
  function dW(s) { return /^\d{4}-\d\d-\d\d/.test(String(s || "")) ? PFE.dLab(dS2(s)) : String(s || ""); }
  function repList(rep) {
    var L = repItems(rep), up = ST.upBusy && ST.upBusy[rep]; if (ST.runs == null) return '<div class="loading"><div class="spin"></div>Loading the saved reports…</div>';
    return (up ? '<div class="help"><div class="spin"></div> ' + esc(up) + "</div>" : "") + (L.length ? '<div class="rl">' + L.slice(0, 40).map(function (x) { return '<label class="ck"><input type="checkbox" data-rr="' + esc(x.id) + '"' + (ST.rsel[x.id] ? " checked" : "") + (x.full ? "" : " disabled") + "><span><b>" + nI(x.n) + " rows</b> · " + esc(x.ft || "all") + (x.name ? " · " + esc(x.name) : "") + "<small>read " + esc(when(x.at)) + (x.by ? " by " + esc(x.by) : "") + " · " + (x.loc ? "📱 on this device" : x.full ? "☁ on the server" + (x.sz ? " (" + BR.mb(x.sz) + ")" : "") : "only its summary is kept, read it again") + "<br>" + scopeTxt(x) + "</small></span></label>"; }).join("") + "</div>" : '<div class="help">None yet. Read it in <b>Product permissions → ' + (rep === "emi" ? "📋 EMI validation detail" : "🗂 Registeration Imeis") + "</b>, or upload an export.</div>");
  }

  // ---------- 📅 is there proof for every payout month? (worked out from the filters, before anything is loaded)
  function fileMonths() { var M = {}; ST.files.forEach(function (f) { f.sheets.forEach(function (s, si) { if (!s.head || s.off) return; var c = s.mons || {}; Object.keys(c).forEach(function (m) { var k = +m || s.mon || 0; M[k] = (M[k] || 0) + c[m]; }); }); }); return Object.keys(M).map(Number).sort(function (a, b) { return a - b; }).map(function (m) { return [m, M[m]]; }); }
  function ready() {
    var M = fileMonths(); if (!M.length) return ""; var day = function (m) { return dS2(inMon(m) + "-01"); }, runs = logRuns().filter(function (r) { return ST.sel[r.id]; }), gens = ["old", "new"].map(function (g) { return runs.filter(function (r) { return r.src === g; }).map(function (r) { var f = r.f || {}; return { a: f.from ? dS2(f.from) : -1e9, b: f.to ? dS2(f.to) : 1e9, part: !!(f.username || f.company || f.method || f.api || (f.imeis || []).length), bad: logBad(r) }; }).concat(ST.upl.filter(function (u) { return u.run.src === g; }).map(function (u) { return { a: u.lo || 0, b: u.hi || 0 }; })); }), reps = ["emi", "reg"].map(function (k) { return chosen(k).map(function (x) { var c = PFE.repCover({ kind: k, meta: x.m, name: "" }, 0, CFG.alias); return { a: c.a == null ? -1e9 : c.a, b: c.b == null ? 1e9 : c.b, part: !!(c.pos || c.fins || c.sts || c.ims) }; }); });
    var cell = function (L, m, after) { if (!L.length) return '<span class="mut">not chosen</span>'; var a = day(m), b = day(pfNextMon(m)) - 1, t = Math.min(b, Math.floor((Date.now() / 1000 + 19800 - 946684800) / 86400)), n = 0, l = 0, d, hit = function (d) { return L.some(function (x) { return d >= x.a && d <= x.b; }); }; for (d = a; d <= t; d++) if (hit(d)) n++; for (d = a - CFG.look; d < a; d++) if (hit(d)) l++; var tot = Math.max(1, t - a + 1), part = L.every(function (x) { return x.part || d < x.a; }) && L.some(function (x) { return x.part; }), bad = L.some(function (x) { return x.bad; }); if (!n) return '<span class="rd">✕ no day</span>'; if (n < tot) return '<span class="warn2">◐ ' + n + " of " + tot + " days</span>"; if (bad) return '<span class="warn2">◐ rows missing</span>'; if (l < CFG.look * CFG.cover - 0.001) return '<span class="warn2">◐ days before missing</span>'; return '<span class="ok2">✓ all days' + (part ? " (with filters)" : "") + "</span>"; };
    var low = M.filter(function (x) { return x[0]; })[0], none = !gens[0].length && !gens[1].length && !reps[0].length && !reps[1].length;
    return box("📅 Is there proof for every payout month?", "Two independent sources for the same month give the strongest result. “Days before” are the " + CFG.look + " days before the month.", '<div class="tw"><table class="tb2"><tr><th>Month</th><th class="n">Lines</th><th>📜 Old API logs</th><th>📜 New API logs</th><th>📋 EMI validation</th><th>🗂 Registeration Imeis</th></tr>' + M.map(function (x) { return "<tr><td><b>" + (x[0] ? pfMonLab(x[0]) : "No month: choose it above") + '</b></td><td class="n">' + nI(x[1]) + "</td>" + (x[0] ? [gens[0], gens[1], reps[0], reps[1]].map(function (L) { return "<td>" + cell(L, x[0]) + "</td>"; }).join("") : '<td colspan="4">—</td>') + "</tr>"; }).join("") + "</table></div>" + (logRuns().length || repItems("emi").length || repItems("reg").length ? '<div class="bar2"><button class="btn sec sm" id="pfbest">⚡ Choose the best reads for me</button></div>' + (ST.best ? '<div class="help">⚡ Chosen for you: ' + esc(ST.best) + ". You can change the ticks below.</div>" : "") : "") + (none ? '<div class="help w">Nothing is chosen yet, so only duplicates and amounts could be checked.</div>' : "") + (low && (!reps[0].length || none) ? '<div class="help">💡 The strongest single source is one EMI validation report from <b>' + esc(PFE.dLab(day(low[0]) - CFG.look)) + "</b> until today, for all state companies and all finance companies.</div>" : ""), "w12");
  }

  // ⚡ which reads prove these payout months best: complete ones without filters, the newest first, until every day (and the days before the months) is there
  function bestPick(quiet) {
    var M = fileMonths().map(function (x) { return x[0]; }).filter(Boolean); if (!M.length) { if (!quiet) toast("Add a payout sheet with a month first"); return false; }
    var day = function (m) { return dS2(inMon(m) + "-01"); }, now = Math.floor((Date.now() / 1000 + 19800 - 946684800) / 86400), want = {}; M.forEach(function (m) { for (var d = day(m) - CFG.look; d < day(pfNextMon(m)) && d <= now; d++) want[d] = 1; });
    var greedy = function (L) { var left = Object.assign({}, want), out = [], use = {}; L.sort(function (x, y) { return y.at - x.at; }); for (var k = 0; k < 12; k++) { var best = null, bn = 0; L.forEach(function (x) { if (use[x.id]) return; var n = 0; Object.keys(left).forEach(function (d) { if (+d >= x.a && +d <= x.b) n++; }); if (n > bn * 1.03 + 0.5) { best = x; bn = n; } }); if (!best) break; use[best.id] = 1; out.push(best.id); Object.keys(left).forEach(function (d) { if (+d >= best.a && +d <= best.b) delete left[d]; }); } return { ids: out, left: Object.keys(left).length }; };
    var got = {}, sel = {}, rsel = {}, miss = []; ["old", "new"].forEach(function (g) { var z = greedy(logRuns().filter(function (r) { var f = r.f || {}; return r.src === g && !logBad(r) && !f.username && !f.company && !f.method && !f.api && !(f.imeis || []).length; }).map(function (r) { var f = r.f || {}; return { id: r.id, at: r.at, a: f.from ? dS2(f.from) : -1e9, b: f.to ? dS2(f.to) : 1e9 }; })); got[g] = z.ids.length; z.ids.forEach(function (id) { sel[id] = 1; }); if (z.ids.length && z.left) miss.push((g === "old" ? "old" : "new") + " API logs: " + z.left + " days"); });
    ["emi", "reg"].forEach(function (k) { var z = greedy(repItems(k).filter(function (x) { return x.full; }).map(function (x) { var c = PFE.repCover({ kind: k, meta: x.m, name: "" }, 0, CFG.alias); return { id: x.id, at: x.at, a: c.a == null ? -1e9 : c.a, b: c.b == null ? 1e9 : c.b, no: c.pos || c.ims || c.sts || (c.fins && !c.up) }; }).filter(function (x) { return !x.no; })); got[k] = z.ids.length; z.ids.forEach(function (id) { rsel[id] = 1; }); if (z.ids.length && z.left) miss.push((k === "emi" ? "EMI validation" : "Registeration Imeis") + ": " + z.left + " days"); });
    if (!got.old && !got.new && !got.emi && !got.reg) { if (!quiet) toast("No saved read covers these months completely. Read them in Product permissions"); return false; }
    ST.sel = sel; ST.rsel = rsel; ls("pf-sel", sel); ls("pf-rsel", rsel); ST.best = [got.emi && got.emi + " EMI validation", got.reg && got.reg + " Registeration Imeis", got.old && got.old + " old API log", got.new && got.new + " new API log"].filter(Boolean).join(", ") + (got.emi + got.reg + got.old + got.new > 1 ? " reads" : " read") + (miss.length ? ". Still missing: " + miss.join(", ") : ""); return true;
  }
  function autoPick() { if (ST.runs == null || !ST.files.length || ST.auto || ST.upl.length || chosen("emi").length || chosen("reg").length || logRuns().some(function (r) { return ST.sel[r.id]; })) return; ST.auto = 1; bestPick(true); }   // nothing chosen yet: the best reads are ticked, and the person can change them

  // ---------------- step 1: what goes in ----------------
  function setup() {
    var F = ST.files, L = logRuns(), nSel = L.filter(function (r) { return ST.sel[r.id]; }).length + ST.upl.length, rowsAll = F.reduce(function (a, f) { return a + f.sheets.reduce(function (b, s) { return b + (s.head && !s.off ? s.rows : 0); }, 0); }, 0), sel = function (id, v, O) { return '<select id="' + id + '">' + O.map(function (o) { return '<option value="' + o[0] + '"' + (String(v) === String(o[0]) ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select>"; };
    var sheetRow = function (f, i, s) {
      var si = f.sheets.indexOf(s), miss = ["imei", "tot"].filter(function (k) { return s.M[k] == null; }), nm = { imei: "IMEI", tot: "Total vivo amount" }, own = s.mons && Object.keys(s.mons).filter(function (m) { return +m; }).map(Number).sort(function (a, b) { return a - b; });
      return '<div class="fs' + (s.off ? " offs" : "") + '"><label class="ckl"><input type="checkbox" data-us="' + i + ":" + si + '"' + (s.off ? "" : " checked") + "> 🗂 " + esc(s.name) + " · " + nI(s.rows) + " lines" + (s.hid ? " · hidden sheet" : "") + "</label>" + (s.guess ? '<span class="warn2">⚠ No heading says IMEI. Column “' + esc(s.head[s.M.imei] || "") + '” holds the IMEIs, please check 🧭</span>' : "") + (own && own.length && s.M.month == null && s.M.date == null ? "" : own && own.length ? '<span class="mut">📅 ' + own.slice(0, 3).map(pfMonLab).join(", ") + (own.length > 3 ? " +" + (own.length - 3) : "") + "</span>" : "") + "<label>Payout month <input type=\"month\" data-mo=\"" + i + ":" + si + '" value="' + inMon(s.mon) + '"' + (own && own.length ? ' title="Lines with their own month or date use it"' : "") + "></label>" + (s.M.partner == null ? '<label>Partner <input class="pin" data-pa="' + i + ":" + si + '" value="' + esc(s.par || "") + '" placeholder="e.g. Benow"></label>' : "") + (miss.length ? '<span class="warn2">⚠ No ' + miss.map(function (k) { return nm[k]; }).join(", ") + " column</span>" : "") + '<button class="btn ghost sm" data-cm="' + i + ":" + si + '">🧭 ' + Object.keys(s.M).filter(function (k) { return s.M[k] != null; }).length + " of " + s.head.filter(Boolean).length + " columns used</button></div>";
    };
    VIEW.innerHTML = (ST.R ? '<div class="bar2" style="margin:0 0 10px"><button class="btn sec" id="back">← Back to the results</button></div>' : "") +
      '<div class="gd">' + histBox() +
      box("💰 1 · Payout settlement sheets", "The month-wise IMEI payout sheets settled to partners (vivo template). Excel or CSV, up to 400 MB each. Every sheet with an IMEI column is read.",
        (F.length ? F.map(function (f, i) { return '<div class="fl"><div class="flh"><b>📄 ' + esc(f.name) + '</b><span class="mut">' + mb(f.size) + " · " + nI(f.part.n) + ' lines</span><button class="ic2" data-rm="' + i + '" title="Remove">✕</button></div>' + f.sheets.filter(function (s) { return s.head; }).map(function (s) { return sheetRow(f, i, s); }).join("") + (f.sheets.some(function (s) { return !s.head; }) ? '<div class="mut" style="font-size:12px">Skipped (no IMEI heading): ' + f.sheets.filter(function (s) { return !s.head; }).map(function (s) { return esc(s.name); }).join(", ") + "</div>" : "") + "</div>"; }).join("") : '<div class="help">No payout sheet yet.</div>') +
        '<div class="bar2"><button class="btn pri" id="addp">＋ Add payout files</button>' + (F.length ? '<span class="mut">' + nI(rowsAll) + " lines in " + F.length + " file" + (F.length > 1 ? "s" : "") + "</span>" : "") + "</div>", "w12") +
      ready() +
      box("📋 2 · EMI validation detail (vWork)", "The live EMI of every phone in vWork: partner, state, dealer, validation and activation date, cashback, subvention, machine fee. Every column is compared with the payout sheet.",
        repList("emi") + '<div class="bar2"><button class="btn sec" data-go="evd">📥 Read it in Product permissions</button><button class="btn sec" data-uq="emi">📤 Upload an export</button></div><div class="mut" style="font-size:12px">' + chosen("emi").length + " chosen</div>", "w6") +
      box("🗂 3 · Registeration Imeis (IMEI Query System)", "The present EMI holder of every phone in the IMEI Query System, with registration date, scheme, finance amount, dealer and activation date.",
        repList("reg") + '<div class="bar2"><button class="btn sec" data-go="reg">📥 Read it in Product permissions</button><button class="btn sec" data-uq="reg">📤 Upload an export</button></div><div class="mut" style="font-size:12px">' + chosen("reg").length + " chosen</div>", "w6") +
      box("📜 4 · API logs (block / unblock)", "Every block and release call of the partners, from the old and the new APIs. They show when a phone was blocked, released and blocked again.",
        (ST.runs == null ? '<div class="loading"><div class="spin"></div>Loading saved log reads…</div>' : L.length ? '<div class="rl">' + L.slice(0, 40).map(function (r) { var f = r.f || {}; return '<label class="ck"><input type="checkbox" data-rd="' + esc(r.id) + '"' + (ST.sel[r.id] ? " checked" : "") + '><span><b>' + (r.src === "old" ? "🟨 Old APIs" : "🟦 New APIs") + " · " + nI(r.n) + " rows</b>" + (r.big ? " 📦" : "") + (ST.kept && ST.kept[r.id] ? ' <span class="ok2">📱 kept on this device</span>' : r.inc ? ' <span class="warn2">⚠ not fully saved</span>' : "") + (/didn't answer|stopped at the limit|portal counted/i.test(r.msg || "") ? ' <span class="warn2">⚠ read is missing rows</span>' : "") + "<small>" + esc([dW(f.from) + (f.to ? " to " + dW(f.to) : ""), f.username || f.company, f.method || f.api, (f.imeis || []).length ? f.imeis.length + " IMEIs only" : ""].filter(Boolean).join(" · ") || "all") + " · read " + esc(when(r.at)) + "</small></span></label>"; }).join("") + "</div>" : '<div class="help">No saved log reads yet. Read them in <b>Product permissions → 📜 API logs</b> for the payout months, or upload an export below.</div>') +
        ST.upl.map(function (u, i) { return '<div class="fs"><span>📤 ' + esc(u.name) + " · " + nI(u.n) + ' rows</span><button class="ic2" data-ru="' + i + '">✕</button></div>'; }).join("") +
        '<div class="bar2"><button class="btn sec" data-go="log">📥 Read logs in Product permissions</button><button class="btn sec" id="uplog">📤 Upload a log export</button><button class="btn ghost" id="relist">⟳</button></div><div class="mut" style="font-size:12px">' + nSel + " log source" + (nSel === 1 ? "" : "s") + " chosen. Partners moved from the old to the new APIs, so choose both for the same days.</div>", "w6") +
      box("✅ 5 · Activation (optional)", "Not needed when an EMI validation or Registeration Imeis report is chosen, or when the payout sheet has an <b>Activation Date</b> column. Otherwise add a file with IMEI + activation date.",
        (ST.act ? '<div class="fs"><span>📄 ' + esc(ST.act.name) + " · " + nI(ST.act.im.length) + ' IMEIs</span><button class="ic2" id="rmact">✕</button></div>' : "") + '<div class="bar2"><button class="btn sec" id="addact">＋ Add activation file</button></div>', "w6") +
      box("⚙️ Settings", "How strict the checks are and how partner names fit together.",
        '<div class="g2"><div><label class="lb">Days before the payout month that must be covered too</label>' + sel("clk", CFG.look, [[0, "0 days"], [7, "7 days"], [15, "15 days"], [30, "30 days"], [60, "60 days"], [90, "90 days"]]) + '</div><div><label class="lb">A missing EMI is proved only when a source holds</label>' + sel("ccv", CFG.cover, [[1, "every day (recommended)"], [0.9, "90% of the days"], [0.75, "75% of the days"], [0.5, "50% of the days"]]) + '</div><div><label class="lb">API logs needed as proof</label>' + sel("cgn", CFG.gen, [["auto", "Automatic (recommended)"], ["both", "Old and new APIs"], ["old", "Old APIs only"], ["new", "New APIs only"]]) + '</div><div><label class="lb">Old block (days before the month)</label><input id="cod" type="number" min="15" max="365" value="' + CFG.oldDays + '"></div><div><label class="lb">Very late activation (days after the block)</label><input id="cad" type="number" min="7" max="365" value="' + (CFG.actDays || 30) + '"></div><div><label class="lb">Neighbouring IMEIs at one dealer on one day</label>' + sel("cbx", CFG.box, [[3, "from 3 phones"], [5, "from 5 phones"], [8, "from 8 phones"], [12, "from 12 phones"], [0, "don't check"]]) + '</div><div><label class="lb">Ignore amount differences up to</label><div style="display:flex;gap:6px"><input id="ctr" type="number" min="0" max="500" value="' + CFG.tolR + '" title="₹"><input id="ctp" type="number" min="0" max="20" step="0.5" value="' + CFG.tolP + '" title="%"></div><div class="mut" style="font-size:11.5px">₹ and % (the larger one counts)</div></div></div><div class="mut" style="font-size:12px;margin:6px 0 8px">Activation is not a payout rule: a paid phone that isn\'t activated is shown only as info.</div>' +
        '<label class="lb">Partner name matches <span class="mut">(one per line: payout name = name in the logs or reports)</span></label><textarea class="tx" id="cal" rows="3" placeholder="Pinelabs Online = pinelabsnew">' + esc(CFG.aliasText != null ? CFG.aliasText : Object.keys(CFG.alias).map(function (k) { return k + " = " + CFG.alias[k]; }).join("\n")) + '</textarea><div class="mut" style="font-size:12px">Names like Pinelabs Online, pinelabsnew and Pine Labs already match by themselves.</div><label class="lb">Not EMI partners <span class="mut">(their calls and rows never decide an EMI · comma or one per line)</span></label><textarea class="tx" id="cne" rows="2">' + esc((CFG.nonEmi && CFG.nonEmi.length ? CFG.nonEmi : PF_NONEMI).join(", ")) + '</textarea><label class="lb">vivo\'s own accounts in the logs <span class="mut">(their release counts for every partner)</span></label><textarea class="tx" id="cow" rows="1">' + esc((CFG.own && CFG.own.length ? CFG.own : PF_VIVO).join(", ")) + "</textarea>", "w12") +
      "</div>" +
      '<div class="go"><button class="btn pri big" id="go"' + (F.length ? "" : " disabled") + '>🔎 Check the payouts</button><button class="btn sec" id="smp">🧪 Try with sample data</button></div>';
    var on = function (id, fn) { var e = $(id); if (e) e.onclick = fn; }, all = function (q, fn) { [].forEach.call(VIEW.querySelectorAll(q), fn); }, at = function (v) { var a = v.split(":"); return ST.files[+a[0]].sheets[+a[1]]; };
    on("back", function () { results(); }); on("pfbest", function () { if (bestPick()) { setup(); toast("✓ The best reads are ticked"); } }); on("hall", histView); all("[data-ho]", function (b) { b.onclick = function () { histOpen(b.dataset.ho); }; }); on("addp", addPay); on("uplog", function () { lgUpload(); }); on("relist", loadRuns); on("addact", addAct); on("go", run); on("smp", sample); on("rmact", function () { ST.act = null; setup(); });
    all("[data-go]", function (b) { b.onclick = function () { try { localStorage.setItem("pp-mode", b.dataset.go); if (b.dataset.go === "log") localStorage.setItem("pp-lg-src", "old"); } catch (e) { } location.href = "prodperm.html"; }; });
    all("[data-uq]", function (b) { b.onclick = function () { upReport(b.dataset.uq); }; });
    all("[data-rm]", function (b) { b.onclick = function () { ST.files.splice(+b.dataset.rm, 1); setup(); }; });
    all("[data-ru]", function (b) { b.onclick = function () { ST.upl.splice(+b.dataset.ru, 1); setup(); }; });
    all("[data-rd]", function (c) { c.onchange = function () { ST.best = ""; if (c.checked) ST.sel[c.dataset.rd] = 1; else delete ST.sel[c.dataset.rd]; ls("pf-sel", ST.sel); setup(); }; });
    all("[data-rr]", function (c) { c.onchange = function () { ST.best = ""; if (c.checked) ST.rsel[c.dataset.rr] = 1; else delete ST.rsel[c.dataset.rr]; ls("pf-rsel", ST.rsel); setup(); }; });
    all("[data-mo]", function (c) { c.onchange = function () { at(c.dataset.mo).mon = +c.value.replace("-", "") || 0; setup(); }; });
    all("[data-pa]", function (c) { c.onchange = function () { at(c.dataset.pa).par = c.value.trim(); }; });
    all("[data-us]", function (c) { c.onchange = function () { at(c.dataset.us).off = c.checked ? 0 : 1; setup(); }; });
    all("[data-cm]", function (b) { b.onclick = function () { var a = b.dataset.cm.split(":"); colDlg(+a[0], +a[1]); }; });
    var num = function (id, d, a, b) { var v = parseFloat($(id).value); return isNaN(v) ? d : Math.max(a, Math.min(b, v)); }, list = function (id) { return String($(id).value).split(/[,\n]/).map(function (w) { return w.trim(); }).filter(Boolean); };
    var keep = function () { CFG.oldDays = num("cod", 60, 15, 365); CFG.cover = +$("ccv").value || 1; CFG.look = +$("clk").value; CFG.gen = $("cgn").value; CFG.box = +$("cbx").value; CFG.tolR = num("ctr", 5, 0, 500); CFG.tolP = num("ctp", 1, 0, 20); CFG.actDays = num("cad", 30, 7, 365); CFG.alias = aliasOf($("cal").value); CFG.aliasText = $("cal").value; var ne = list("cne"), ow = list("cow"); CFG.nonEmi = ne.join() === PF_NONEMI.join() ? undefined : ne; CFG.own = ow.join() === PF_VIVO.join() ? undefined : ow; ls("pf-cfg", CFG); };
    ["cod", "cad", "ctr", "ctp", "cal", "cne", "cow"].forEach(function (id) { $(id).onchange = keep; }); ["ccv", "clk", "cgn", "cbx"].forEach(function (id) { $(id).onchange = function () { keep(); if (id !== "cbx") setup(); }; });
  }
  function aliasOf(t) { var A = {}; String(t || "").split(/\n/).forEach(function (l) { var m = l.split("="); if (m.length === 2 && m[0].trim() && m[1].trim()) { var key = pfPKey(m[1].trim()); A[m[0].trim().toLowerCase()] = key; A[m[1].trim().toLowerCase()] = key; } }); return A; }

  // ---------- reading files
  function pickFiles(acc, multi, cb) { var i = document.createElement("input"); i.type = "file"; i.accept = acc; i.multiple = !!multi; i.onchange = function () { if (i.files.length) cb([].slice.call(i.files)); }; i.click(); }
  // after a read: which months the lines name themselves, the partner from the file name, a “company” column that holds states
  function dress(f) {
    f.sheets.forEach(function (s, si) {
      if (!s.head) return; var p = f.part, i, c = {}; for (i = 0; i < p.n; i++) if (p.sh[i] === si) { var m = p.mon[i] || 0; c[m] = (c[m] || 0) + 1; } s.mons = c; if (s.par === undefined) s.par = s.M.partner == null ? pfNameIn(s.name) || pfNameIn(f.name) : ""; if (s.off === undefined) s.off = s.hid || (s.guess && !["tot", "sub", "cb", "mf"].some(function (k) { return s.M[k] != null; }) && f.sheets.some(function (z) { return z !== s && z.head && !z.guess; })) ? 1 : 0;   // a hidden sheet, or a plain IMEI list beside a real payout sheet, is left out until the person ticks it
      if (s.M.partner != null && s.M.state == null && p.D.partner) { var seen = {}, n = 0, y = 0; for (i = 0; i < p.n && n < 300; i++) if (p.sh[i] === si) { var v = p.dict.partner[p.D.partner[i]]; if (v && !seen[v]) { seen[v] = 1; n++; if (STC.of(v) && !pfNameIn(v)) y++; } } if (n && y / n >= 0.7) { s.swap = 1; } }
    });
    if (f.sheets.length && f.sheets.every(function (s) { return !s.head || s.swap; })) { f.part.D.state = f.part.D.partner; f.part.dict.state = f.part.dict.partner; f.part.D.partner = null; f.part.dict.partner = [""]; f.sheets.forEach(function (s) { if (!s.head) return; s.M.state = s.M.partner; delete s.M.partner; if (!s.par) s.par = pfNameIn(s.name) || pfNameIn(f.name); }); }
    return f;
  }
  function readOne(f, map) {   // .xlsx / .csv in the worker; an old .xls is turned into CSV per sheet first (small files only)
    if (/\.xls$/i.test(f.name) && !f._zip) {
      return f.slice(0, 4).arrayBuffer().then(function (b) { var u = new Uint8Array(b); if (u[0] === 0x50 && u[1] === 0x4B) { var g = new File([f], f.name + "x"); return readOne(g, map).then(function (A) { A.forEach(function (x) { x.name = f.name; }); return A; }); }   // a new Excel file that is only named .xls
        if (f.size > 120 * 1048576) throw new Error(f.name + " is an old .xls file over 120 MB. Open it in Excel and save it as .xlsx or .csv. Those can be up to 400 MB.");
        return lgLib("/vendor/xlsx.full.min.js", function () { return window.XLSX; }).then(function () { return f.arrayBuffer(); }).then(function (buf) { var wb = XLSX.read(buf, { type: "array" }), out = []; return wb.SheetNames.reduce(function (p, sn) { return p.then(function () { var csv = XLSX.utils.sheet_to_csv(wb.Sheets[sn], { rawNumbers: true }), nm = f.name.replace(/\.xls$/i, "") + " · " + sn + ".csv", F2 = new File([new Blob([csv])], nm); return PFR.read(F2, null, map).then(function (d) { if (d.part.n) { d.sheets.forEach(function (s) { s.name = sn; s.mon = PFW_MON(sn) || PFW_MON(f.name); }); out.push(dress({ name: f.name + " · " + sn, size: csv.length, part: d.part, sheets: d.sheets, file: F2 })); } }); }); }, Promise.resolve()).then(function () { return out; }); }); });
    }
    var t0 = Date.now();
    return PFR.read(f, function (done, total, rows) { busy("Reading " + f.name + " · " + nI(rows) + " lines", done / (total || 1)); }, map).then(function (d) { return [dress({ name: f.name, size: f.size, part: d.part, sheets: d.sheets, secs: (Date.now() - t0) / 1000, file: f })]; });
  }
  function PFW_MON(s) { var o = {}; PFW(o); return o.PFW_TEST.pmonth(s); }
  function addPay() {
    pickFiles(".xlsx,.xlsm,.xls,.csv,.tsv,.txt", true, function (L) {
      var errs = []; L = L.filter(function (f) { var dup = ST.files.some(function (x) { return x.name === f.name && x.size === f.size; }); if (dup) errs.push(f.name + ": already added"); return !dup; }); L.reduce(function (p, f) { return p.then(function () { busy("Reading " + f.name + "…", 0); return readOne(f).then(function (A) { A.forEach(function (x) { if (!x.part.n) errs.push(f.name + ": no column with IMEIs found"); else ST.files.push(x); }); }, function (e) { errs.push(f.name + ": " + (e && e.message || e)); }); }); }, Promise.resolve())
        .then(function () { busy(""); autoPick(); setup(); if (errs.length) sheet0("Some files weren't read", errs.map(esc).join("<br>")); else { var last = ST.files[ST.files.length - 1]; if (last) toast("✓ " + nI(last.part.n) + " lines read" + (last.secs ? " in " + Math.max(1, Math.round(last.secs)) + " s" : "")); } });
    });
  }
  function addAct() {
    pickFiles(".xlsx,.xlsm,.csv,.tsv,.txt,.xls", false, function (L) {
      var f = L[0]; busy("Reading " + f.name + "…", 0); readOne(f).then(function (A) {
        var P = A[0] && A[0].part; if (!P || !P.n) throw new Error("No IMEI column found in it"); var D = P.act && P.act.some(function (v) { return v; }) ? P.act : P.day;
        var idx = []; for (var i = 0; i < P.n; i++) if (P.im[i] > 0) idx.push(i); idx.sort(function (a, b) { return P.im[a] - P.im[b] || (D[a] || 9e9) - (D[b] || 9e9); });
        var im = new Float64Array(idx.length), day = new Int32Array(idx.length), k = 0; idx.forEach(function (i) { if (k && im[k - 1] === P.im[i]) return; im[k] = P.im[i]; day[k] = D[i]; k++; });
        ST.act = { name: f.name, im: im.slice(0, k), day: day.slice(0, k) }; busy(""); setup(); toast("✓ " + nI(k) + " activated IMEIs");
      }).catch(function (e) { busy(""); toast("Couldn't read it: " + (e && e.message || e)); });
    });
  }
  function upReport(rep) { pickFiles(".xlsx,.xls,.csv,.txt", false, function (L) { var f = L[0]; ST.upBusy = {}; ST.upBusy[rep] = "Reading " + f.name + "…"; setup(); var t = 0; BR.upload(rep, f, function (p) { if (Date.now() - t < 700) return; t = Date.now(); ST.upBusy[rep] = "Reading " + f.name + "… " + Math.round(p * 100) + "%"; var h = VIEW.querySelector('[data-uq="' + rep + '"]'); if (h) busy(ST.upBusy[rep], p); }).then(function (m) { ST.upBusy = null; busy(""); ST.rsel[m.id] = 1; ls("pf-rsel", ST.rsel); setup(); toast("✓ " + nI(m.n) + " rows, selected for the check"); }, function (e) { ST.upBusy = null; busy(""); setup(); sheet0("This file wasn't read", esc(e && e.message || e)); }); }); }

  // ---------- 🧭 which column is what? Found from the headings, every choice can be corrected
  var COLN = { tot: "Total vivo amount", sub: "Subvention amount", cb: "Cashback", mf: "Machine fee", pf: "PF", isv: "ISV", icb: "ICB", reb: "Rebate", gst: "GST amount", rate: "Subvention rate", txn: "Transaction / loan amount", orig: "Original amount", inv: "Invoice amount", mop: "MOP", imei: "IMEI", imei2: "IMEI 2", partner: "Partner", dealer: "Dealer code", dname: "Dealer name", state: "State", model: "Model", month: "Payout month", date: "Transaction date", act: "Activation date", scheme: "Scheme", tenure: "Tenure", bank: "Bank", sno: "S.No" };
  var COLX = [["productname", "Product name"], ["storecode", "Store code"], ["storename", "Store name"], ["retailercode", "Retailer code"], ["retailername", "Retailer name"], ["retailerstatus", "Retailer status"], ["retailergst", "Retailer GST"], ["channeltype", "Channel type"], ["area", "Area"], ["productseries", "Product series"], ["colors", "Colour"], ["businessstatus", "Business status"], ["pricebandb", "Price band"], ["agentcode", "Agent code"], ["schemetype", "Scheme type"], ["partnercategory", "Partner category"], ["lateactivation", "Late activation"], ["preactivation", "Pre activation"], ["systemverificationdate", "Verification date"], ["uploaddate", "Upload date"], ["financecompany", "Finance company"], ["company", "Company"], ["totalcost", "Total cost"], ["recommendedretailprice", "Recommended retail price"]];
  function colDlg(i, si) {
    var f = ST.files[i], s = f.sheets[si], opt = function (v) { return '<option value="">not in the sheet</option>' + s.head.map(function (h, j) { return h ? '<option value="' + j + '"' + (v === j ? " selected" : "") + ">" + esc(h) + "</option>" : ""; }).join(""); }, XL = COLX.map(function (x) { return ["x:" + x[0], x[1]]; }).concat(Object.keys(s.M).filter(function (k) { return k.slice(0, 2) === "x:" && !COLX.some(function (x) { return "x:" + x[0] === k; }); }).map(function (k) { return [k, s.head[s.M[k]] || k.slice(2)]; }));
    var row = function (k, n) { return '<div><label class="lb">' + esc(n) + '</label><select data-k="' + esc(k) + '">' + opt(s.M[k]) + "</select></div>"; };
    sheet0("🧭 Columns of " + s.name, '<div class="help">Found from the headings. Change a line if the tool took the wrong column; the sheet is then read again.</div><div class="g2">' + Object.keys(COLN).filter(function (k) { return k !== "sno"; }).map(function (k) { return row(k, COLN[k]); }).join("") + '</div><b class="st2">More columns to compare with vivo\'s reports</b><div class="g2">' + XL.map(function (x) { return row(x[0], x[1]); }).join("") + '</div><div class="bar2"><button class="btn pri" id="cmok">✓ Use these columns</button></div>', true);
    $("cmok").onclick = function () {
      var M = {}, o = document.querySelector(".ov2"); [].forEach.call(o.querySelectorAll("[data-k]"), function (e) { if (e.value !== "") M[e.dataset.k] = +e.value; }); if (M.imei == null) return toast("Choose the IMEI column"); o.remove(); var map = f.map || {}; f.sheets.forEach(function (x) { if (x.head && f.map) map[x.name] = x.M; }); map[s.name] = M; if (!f.file) return toast("This file has to be added again first"); busy("Reading " + f.name + " again…", 0);
      readOne(f.file, map).then(function (A) { var g = A[0]; g.map = map; g.name = f.name; g.sheets.forEach(function (x, j) { var w = f.sheets[j]; if (w) { x.mon = w.mon; x.off = w.off; if (w.par) x.par = w.par; } }); ST.files[i] = g; busy(""); setup(); toast("✓ Read again with your columns"); }, function (e) { busy(""); toast("Couldn't read it: " + (e && e.message || e)); });
    };
  }

  // ---------- an exported log file (📤): read like in Product permissions (📦 packed when big), kept for this check
  function lgGot(st, meta) {
    var none = !st || !(st.cx && st.cx.n || st.rows && st.rows.length); if (none) return toast("No log rows in that file");
    var run = { src: meta.src || (st.mode === "ilog" ? "old" : "new"), heads: st.heads, rows: st.rows || [], f: {}, msg: st.msg || "" };
    var P = st.cx ? (run.cx = st.cx, lgOpen(run)) : Promise.resolve(run);
    P.then(function () { var n = run.X ? run.X.n : run.rows.length, u = { name: String(st.msg || "file").replace(/^Uploaded /, ""), n: n, run: run }, lo = 0, hi = 0, add = function (t) { if (!t) return; if (!lo || t < lo) lo = t; if (t > hi) hi = t; }; if (run.X) for (var i = 0; i < n; i++) add(run.X.t[i]); else { u.recs = lgRecs(run); u.recs.forEach(function (x) { add(x.ts); }); } u.lo = Math.floor(lo / 86400); u.hi = Math.floor(hi / 86400); ST.upl.push(u); setup(); toast("✓ " + nI(n) + " log rows added"); }, function (e) { toast("Couldn't open these rows: " + (e && e.message || e)); });
  }
  function loadRuns() {
    ST.runs = null; setup(); Promise.all([api({ action: "pp-log-list" }), PFC.keys(), PFH.list().catch(function () { return []; }), BR.load().catch(function () { })]).then(function (A) {
      var r = A[0]; ST.kept = A[1] || {}; ST.hist = A[2] || []; ST.runs = r.ok ? r.runs || [] : []; if (!r.ok && r.error) toast(r.error);
      var pre = ls("pf-pre"); if (pre && Date.now() - (pre.at || 0) < 864e5) { var n = 0; ["emi", "reg"].forEach(function (k) { (pre[k] || []).forEach(function (id) { ST.rsel[id] = 1; n++; }); }); ls("pf-rsel", ST.rsel); try { localStorage.removeItem("pf-pre"); } catch (e) { } if (n) toast("The report is selected. Now add the payout sheet"); }
      autoPick(); if (!ST.R || !$("tab")) setup();
    });
  }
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
        return pfApi({ action: "pp-log-missing", id: id }, 2).then(function (mi) { var M = mi && mi.ok ? mi.missing || [] : []; if (M.length) throw new Error("This saved read is incomplete: " + M.length + " of its " + ((mi.parts || 1) - 1) + " parts never reached the server (first missing: part " + M[0] + "). The saving stopped before the end, usually because the app was closed or the network dropped while it showed “💾 Saving …”. Read these logs again in Product permissions and keep that page open until it says “✅ … saved”. A read made on this phone is also kept here, so the check can use it even if saving stops again."); return pfSlim(run, prog); }).then(function (X) { if (lgTzOld(run) && lgTshGet(id)) { var T = X.t, sh = lgTshGet(id); for (var i = 0; i < X.n; i++) if (T[i]) T[i] += sh; } X.src = run.src; PFC.put(id, lgTshGet(id), X); var run2 = { id: id, src: run.src, X: X, trunc: run.trunc }; RC[id] = run2; return run2; });
      });
    });
  }
  function pfApi(body, tries) {   // one server call, tried again (1 s, 3 s, 6 s …) when the connection or the server stumbles
    var k = 0, go = function () { return api(body).then(function (r) { if (r && r.ok) return r; if (k++ < tries && !(r && /not found|bad part/i.test(r.error || ""))) return new Promise(function (res) { setTimeout(res, 1000 * k * k); }).then(go); return r; }); };
    return go();
  }
  var PF_COLS = [["im", 8, Float64Array], ["t", 4, Uint32Array], ["st", 1, Uint8Array], ["du", 2, null], ["p", 2, Uint16Array], ["a", 1, Uint8Array], ["e", 4, null], ["c", 2, Uint16Array], ["k", 2, null], ["m", 2, Uint16Array], ["d", 4, Uint32Array], ["nt", 2, null]];   // logx.js column order; null = not needed here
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
    var fetchAll = new Promise(function (ok, no) {
      var i = 1, live = 0, done = false, bad = "", last = Date.now();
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
      if (run.src === "old") flagRight(X, J.N.c || []); delete X.c;
      X.imei = function (i) { return X.im[i] && !(i in X.xi) ? String(X.im[i]) : X.xi[i] || ""; };
      return X;
    });
  }
  // 🚩 the Flag API answers 0 when it blocked the IMEI, every other code is a failure. Reads that were saved with the earlier rule are corrected from the kept code
  function flagRight(X, C) { var fl = X.N.a.map(function (a) { return /^flag$/i.test(String(a).trim()); }), K = C.map(function (s) { var m = /^Status (-?\d+)$/.exec(s); return m ? (m[1] === "0" ? 0 : 1) : -1; }), n = 0; if (!fl.some(Boolean)) return; for (var i = 0; i < X.n; i++) if (fl[X.a[i]]) { var k = K[X.c[i]]; if (k >= 0 && X.st[i] !== k) { X.st[i] = k; n++; } } X.fixed = n; }
  function ub64x(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }

  // ---------- one chosen report → something the check can ask for its IMEIs. The looking up runs in a worker of its own that gives its memory back
  function workMatch(w, id) { return function (ims, cols, by, sum, pr) { return w.run("match", { id: id, ims: ims, cols: cols, by: by, sum: sum }, pr, [ims.buffer]).then(function (r) { w.end(); return r; }, function (e) { w.end(); throw e; }); }; }
  function rowsRep(kind, name, heads, rows, meta) { var w = BR.once(), id = "pfm" + Math.random().toString(36).slice(2); return w.run("mem", { id: id, meta: { id: id, rep: kind, cols: heads.map(function (h, i) { return { h: h, f: "c" + i, x: 0 }; }), cos: ["x"], nv: heads.length, key: Math.max(0, heads.findIndex(function (h) { return /^imei\s*(1|no\.?)?$/i.test(String(h).trim()); })), xf: [], per: [], fix: {}, n: rows.length }, G: [rows] }).then(function () { return { kind: kind, id: id, name: name, meta: meta, match: workMatch(w, id) }; }); }
  function repName(x) { return (x.rep === "emi" ? "📋 EMI validation" : "🗂 Registeration Imeis") + " (" + nI(x.n) + " rows" + (x.ft ? ", " + x.ft : "") + ")"; }
  function repInput(x, pr) {
    if (!x.old) return BR.pull(x.id, pr).then(function (m) { return { kind: x.rep, id: x.id, name: repName(x), meta: m, match: workMatch(BR.once(), x.id) }; });
    return pfApi({ action: "pp-log-get", id: x.old.id }, 3).then(function (r) { if (!r.ok) throw new Error(r.error || "The saved report didn't load"); return new Promise(function (ok, no) { var to = setTimeout(function () { no(new Error("The saved report didn't load completely. Check the internet connection.")); }, 600000); lgParts(r.run, function (z) { clearTimeout(to); ok(z); }); }); }).then(function (run) { var rows = run.nSample != null ? run.rows.slice(0, run.nSample) : run.rows; return rowsRep("emi", repName(x), run.heads, rows, Object.assign({}, x.m, { n: rows.length, trunc: x.m.trunc || rows.length < x.n ? 1 : 0 })); });
  }

  // ---------- the lines of the chosen sheets only
  function usedPart(f) {
    if (!f.sheets.some(function (s) { return s.head && s.off; })) return f; var p = f.part, keep = [], i; for (i = 0; i < p.n; i++) if (!f.sheets[p.sh[i]].off) keep.push(i); var K = Uint32Array.from(keep), cut = function (a) { if (!a) return a; var b = new a.constructor(K.length); for (var j = 0; j < K.length; j++) b[j] = a[K[j]]; return b; }, q = { n: K.length, N: {}, D: {}, dict: p.dict, badEg: p.badEg, ser: p.ser }; ["im", "im2", "sh", "rn", "mon", "day", "act", "bad"].forEach(function (k) { q[k] = cut(p[k]); }); Object.keys(p.N).forEach(function (k) { q.N[k] = cut(p.N[k]); }); Object.keys(p.D).forEach(function (k) { q.D[k] = cut(p.D[k]); }); return { name: f.name, size: f.size, secs: f.secs, sheets: f.sheets, part: q };
  }
  // the same sheet twice (an old and a new version, a hidden copy)? Then every line would look like a double payout: ask first
  function twinSheets() {
    var S = []; ST.files.forEach(function (f, i) { f.sheets.forEach(function (s, si) { if (!s.head || s.off || s.rows < 20) return; S.push({ i: i, si: si, s: s, f: f, n: s.rows, L: null }); }); }); if (S.length < 2) return null;
    var imeis = function (x) { if (x.L) return x.L; var p = x.f.part, a = new Float64Array(x.n), k = 0, j; for (j = 0; j < p.n; j++) if (p.sh[j] === x.si && p.im[j] > 0) a[k++] = p.im[j]; return (x.L = a.subarray(0, k).sort()); }, months = function (x) { return Object.keys(x.s.mons || {}).map(function (m) { return +m || x.s.mon; }); };
    for (var a = 0; a < S.length; a++) for (var b = a + 1; b < S.length; b++) { var x = S[a], y = S[b]; if (ST.twinOk && ST.twinOk[x.i + ":" + x.si + "|" + y.i + ":" + y.si]) continue; if (!months(x).some(function (m) { return months(y).indexOf(m) >= 0; })) continue; var pa = ["sub", "cb", "mf", "pf", "isv", "icb"], px = pa.filter(function (q) { return x.s.M[q] != null; }), py = pa.filter(function (q) { return y.s.M[q] != null; }); if (px.length && py.length && !px.some(function (q) { return py.indexOf(q) >= 0; })) continue;   // subvention in one sheet, cashback in the other: one payout on two sheets
      var A = imeis(x), B = imeis(y), i = 0, j = 0, same = 0; while (i < A.length && j < B.length) { if (A[i] === B[j]) { same++; i++; j++; } else if (A[i] < B[j]) i++; else j++; } if (same >= 20 && same >= Math.min(A.length, B.length) * 0.8) return { x: x, y: y, same: same }; } return null;
  }
  function twinAsk(t) {
    var n = function (x) { return "<b>" + esc(x.f.name + " · " + x.s.name) + "</b> (" + nI(x.n) + " lines)"; }, small = t.y.n <= t.x.n ? t.y : t.x; sheet0("The same IMEIs are in two sheets", "<p>" + n(t.x) + " and " + n(t.y) + " hold " + nI(t.same) + " equal IMEIs for the same month.</p><p>Is it the same payout twice in your files, or was it really paid twice?</p><div class=\"bar2\"><button class=\"btn pri\" id=\"tw1\">Same payout: leave out “" + esc(small.s.name) + "” of " + esc(small.f.name) + '</button><button class="btn sec" id="tw2">Two payouts: check both</button></div>');
    $("tw1").onclick = function () { small.s.off = 1; document.querySelector(".ov2").remove(); run(); }; $("tw2").onclick = function () { ST.twinOk = ST.twinOk || {}; ST.twinOk[t.x.i + ":" + t.x.si + "|" + t.y.i + ":" + t.y.si] = 1; document.querySelector(".ov2").remove(); run(); };
  }

  // ---------------- 🧪 sample ----------------
  function sample() {
    busy("Making the sample…", 0.05); tick().then(function () {
      var S = PFSAMPLE.make(11); ST.files = []; ST.upl = []; ST.smpReps = null;
      return S.sheets.reduce(function (p, sh) { return p.then(function () { var nm = "Sample payout " + sh.name + ".csv", b = new File([PFSAMPLE.csv(sh)], nm); return PFR.read(b).then(function (d) { d.sheets[0].name = sh.name; d.sheets[0].mon = PFW_MON(sh.name); ST.files.push(dress({ name: nm, size: b.size, part: d.part, sheets: d.sheets, file: b })); }); }); }, Promise.resolve()).then(function () {
        S.logs.forEach(function (l) { ST.upl.push({ name: l.name, n: l.rows.length, lo: dS2("2026-09-01"), hi: dS2("2026-12-31"), run: { src: l.src, heads: l.heads, rows: l.rows, f: l.f, at: l.at } }); });
        ST.smpReps = function () { return S.reps.reduce(function (p, x) { return p.then(function (A) { return rowsRep(x.kind, x.name, x.heads, x.rows, x.meta).then(function (r) { A.push(r); return A; }); }); }, Promise.resolve([])); }; ST.sampleOnly = true; return run();
      });
    }).catch(function (e) { busy(""); toast("The sample didn't load: " + (e && e.message || e)); });
  }
  // ---------------- step 2: check ----------------
  function run() {
    var U = ST.files.filter(function (f) { return f.sheets.some(function (s) { return s.head && !s.off; }); }); if (!U.length) return toast("Add a payout sheet first"); var smp = !!ST.sampleOnly;
    var tw = smp ? null : twinSheets(); if (tw) return twinAsk(tw);
    var ids = smp ? [] : logRuns().filter(function (r) { return ST.sel[r.id]; }).map(function (r) { return r.id; }), RP = smp ? [] : chosen("emi").concat(chosen("reg")), logs = [], reps = [], t0 = Date.now(), n = 0, all = ids.length + RP.length;
    if (!smp && !all && !ST.upl.length && !confirm("No EMI validation report, no Registeration Imeis report and no API logs are chosen. Then only duplicates and amounts can be checked. Go on?")) return;
    busy("Loading vivo's records…", 0.02); ST.readWarn = [];
    return ids.reduce(function (p, id) { return p.then(function () { var k = n, m = (ST.runs || []).filter(function (r) { return r.id === id; })[0] || {}, nm = (m.src === "old" ? "old API" : "new API") + " read (" + nI(m.n) + " rows)"; busy("Loading the " + nm + "…", 0.4 * k / all); return loadRun(id, function (f, t) { busy("Loading the " + nm + " · " + Math.round(f * 100) + "% · " + t, 0.4 * (k + f) / all); }).then(function (run) { n++; var wm = String(m.msg || run.msg || ""), bad = logBad(m) || !!run.trunc || /didn't answer|stopped at the limit|portal counted|narrow the dates/i.test(run.msg || ""); if (bad) ST.readWarn.push({ name: nm, msg: wm.replace(/^⚡\s*/, "") || "some rows are missing", from: m.f && m.f.from || "", to: m.f && m.f.to || "" }); logs.push(Object.assign({ src: run.src, name: (m.src === "old" ? "Old APIs" : "New APIs") + " · read " + when(m.at || Date.now()), id: id, f: m.f || run.f || {}, at: m.at, bad: bad }, run.X ? { X: run.X } : { recs: lgRecs(run) })); return tick(); }); }); }, Promise.resolve())
      .then(function () { return RP.reduce(function (p, x) { return p.then(function () { var k = n; busy("Opening " + repName(x) + "…", 0.4 * k / all); return repInput(x, function (f) { busy("Loading " + repName(x) + " · " + Math.round(f * 100) + "%", 0.4 * (k + f) / all); }).then(function (r) { n++; reps.push(r); }, function (e) { throw new Error(repName(x) + ": " + (e && e.message || e)); }); }); }, Promise.resolve()); })
      .then(function () { return smp && ST.smpReps ? ST.smpReps().then(function (A) { reps = A; }) : null; })
      .then(function () { ST.upl.forEach(function (u) { logs.push(Object.assign({ src: u.run.src, name: u.name, f: u.run.f || {}, at: u.run.at }, u.run.X ? { X: u.run.X } : { recs: u.recs || (u.recs = lgRecs(u.run)) })); }); busy("Checking every payout line…", 0.4); return tick(); })
      .then(function () { return PFE.build({ parts: U.map(usedPart), logs: logs, reps: reps, act: ST.act, cfg: CFG }, function (t, p) { busy(t, 0.4 + 0.6 * (p || 0)); }); })
      .then(function (R) { R.secs = (Date.now() - t0) / 1000; ST.R = R; ST.F = { partner: -1, month: 0, state: -1, flag: "" }; ST.tab = "ov"; ST.ai = null; ST.chat = []; ST.sampleOnly = false; ST.histId = null; ST.histMeta = null; ST.cls = 0; ST.smp = smp; calc(); busy(""); results(); if (!smp) histSave(R); api({ action: "tl-use", tool: "payfraud", kind: "acts" }); })
      .catch(function (e) { busy(""); ST.sampleOnly = false; sheet0("The check stopped", esc(e && e.message || e)); });
  }
  function calc() { ST.A = PFE.agg(ST.R, ST.F); ST.sus = null; ST.page = 0; }
  function susList() { if (!ST.sus) { var c = ST.cls; ST.sus = PFE.suspects(ST.R, ST.F, ST.F.flag ? 9 : c ? c : 4).filter(function (r) { return !c || ST.R.CAT[r] === c; }); } return ST.sus; }
