  // ================= 🗂 Imeis Query → Registeration Imeis (job.rep = "reg"): which finance company holds an IMEI now, since when, scheme, amount, dealer, activation =================
  // The same filters as on the portal. The report's own list service is asked directly, many questions side by side. A question costs the portal about the same time whether it brings
  // 15 rows or 30,000, so every question brings as many rows as possible: a long period goes in pieces of whole days that fit into ONE answer each. So no row can slip from one page to
  // the next while the report is read. Every row with every column goes out in packets at once, so 1 crore rows never have to fit into the memory. At the end: rows = the portal's own count?
  var RKEY = "__bireg", RL = { company: /^company\s*name\s*[:：]?$/i, imei: /^imei\s*[:：]?$/i, dealer: /^dealer\s*code\s*[:：]?$/i, fin1: /^finance\s*company\s*(0?1)?\s*[:：]?$/i, model: /^model\s*name\s*[:：]?$/i, d1: /^registration\s*date\s*(0?1)?\s*[:：]?$/i, fin2: /^finance\s*company\s*0?2\s*[:：]?$/i, d2: /^registration\s*date\s*0?2\s*[:：]?$/i, fin3: /^finance\s*company\s*0?3\s*[:：]?$/i, d3: /^registration\s*date\s*0?3\s*[:：]?$/i };
  function rLoad() { try { return JSON.parse(sessionStorage.getItem(RKEY) || "null"); } catch (e) { return null; } }
  function rSave(S) { var T = (S.f && (S.f.imeis || []).length > 200) ? Object.assign({}, S, { f: Object.assign({}, S.f, { imeis: [] }) }) : S; try { sessionStorage.setItem(RKEY, JSON.stringify(T)); } catch (e) { } }   // a long IMEI list comes with every call of the app again
  function regDoc() { var hit = null; docs().forEach(function (d) { if (hit) return; var n = 0; [].forEach.call(d.querySelectorAll("td,th,label,span"), function (e) { var t = txt(e); if (t.length < 30 && (RL.d1.test(t) || RL.fin1.test(t) || RL.fin2.test(t)) && vis(e)) n++; }); if (n >= 2) hit = d; }); return hit; }
  function regSel(fd, re) { var c = cellOf(fd, re); return c ? c.querySelector("select:not(.combobox-f):not(.combo-f)") : null; }
  function regOpts(fd, re) {   // the choices of a drop-down: [[text, value]]
    var e = regSel(fd, re), c = cellOf(fd, re), w = fd.defaultView, jq = w && (w.jQuery || w.$), o = c && c.querySelector(".combobox-f"), cl = function (L) { return L.filter(function (x) { return x[0] && !/^[-—\s]*(please\s*select|select|all|请选择|全部)?[-—\s.]*$/i.test(x[0]); }); };
    if (e && e.options.length) return cl([].map.call(e.options, function (x) { return [String(x.text).replace(/\s+/g, " ").trim(), x.value]; }));
    if (o && jq) try { var op = jq(o).combobox("options"), D = jq(o).combobox("getData") || []; return cl(D.map(function (r) { return [String(r[op.textField]).trim(), String(r[op.valueField])]; })); } catch (e2) { }
    return [];
  }
  function regPut(fd, re, o) {   // o = [text, value] or null = empty
    var e = regSel(fd, re), c = cellOf(fd, re), w = fd.defaultView, jq = w && (w.jQuery || w.$), b = c && c.querySelector(".combobox-f,.combo-f");
    if (e) { var i = o ? [].findIndex.call(e.options, function (x) { return x.value === o[1] && String(x.text).replace(/\s+/g, " ").trim() === o[0]; }) : [].findIndex.call(e.options, function (x) { return !String(x.text).trim(); }); if (i < 0) i = 0; if (e.selectedIndex !== i) { e.selectedIndex = i; e.dispatchEvent(new (w.Event || Event)("change", { bubbles: true })); } return true; }
    if (b && jq) try { if (o) jq(b).combobox("setValue", o[1]); else jq(b).combobox("clear"); return true; } catch (x) { } return false;
  }
  function regBtn(fd, re, root) { return [].filter.call((root || fd).querySelectorAll("a,button,span"), function (e) { return vis(e) && re.test(txt(e)); })[0] || null; }
  function regOpt(G) { try { return G.jq(G.g).datagrid("options"); } catch (e) { return null; } }
  // What would the portal ask for now? A press on Search (or Ok) runs the page's own code, but the question is caught before it is sent: nothing waits 20 seconds for it, and the
  // names of the portal's parameters, its address and its way of writing dates come from the portal itself.
  function regGrab(fd, G, btn) {
    return new Promise(function (ok) {
      var o = regOpt(G), w = fd.defaultView, XP = w.XMLHttpRequest && w.XMLHttpRequest.prototype, o0 = XP && XP.open, s0 = XP && XP.send, old = o && o.loader, done = 0, tm, was = o ? JSON.stringify(o.queryParams || {}) : "";
      var own = function (q) { var z = Object.assign({}, q); ["page", "rows", "sort", "order"].forEach(function (k) { delete z[k]; }); return z; }, end = function (r) { if (done) return; done = 1; clearTimeout(tm); if (o && o.loader !== old) o.loader = old; if (XP) { XP.open = o0; XP.send = s0; } ok(r); };
      if (o && typeof old === "function") o.loader = function (p) { var x = regOpt(G) || o; end({ q: own(p), url: x.url, m: x.method, s: p.sort, r: p.order, how: "grid" }); return false; };
      if (XP) {
        XP.open = function (m, u) { try { this.__bg = [m, u]; } catch (e) { } return o0.apply(this, arguments); };
        XP.send = function (b) { try { var t = this.__bg, s = typeof b === "string" ? b : "", u = String(t && t[1] || ""), all = s || u.split("?")[1] || ""; if (t && /(^|&)rows=\d/.test(all) && /(^|&)page=\d/.test(all)) { var q = {}; new URLSearchParams(all).forEach(function (v, k) { q[k] = v; }); end({ q: own(q), url: s ? u : u.split("?")[0], m: t[0], s: q.sort, r: q.order, how: "net" }); return; } } catch (e) { } return s0.apply(this, arguments); };
      }
      tap(btn.closest("a,button") || btn);
      var late = function () { var x = regOpt(G) || o; end(x && x.url ? { q: own(x.queryParams || {}), url: x.url, m: x.method, s: x.sortName, r: x.sortOrder, how: "options", same: JSON.stringify(x.queryParams || {}) === was } : null); }; if (!done) tm = setTimeout(late, 3500);
    });
  }
  function regPk(id) { return W.__biRegPk = { id: id, q: [], nb: 0, n: 0, z: 0 }; }
  function regPush(P, L) { L.forEach(function (b) { P.q.push({ i: P.nb++, b: pkB64(b.u), n: b.n, z: b.u.length }); P.n += b.n; P.z += b.u.length; }); }
  function regOut(P, D) { var L = [], z = 0, mx = P.q.length > 4 ? 7200000 : 3200000; while (P.q.length && (!L.length || z + P.q[0].b.length < mx)) { var b = P.q.shift(); L.push(b); z += b.b.length; } return out({ s: "part", id: P.id, q: L[0].i, pct: regPct(D), msg: JSON.stringify({ say: "⚡ " + regSay(D), L: L }) }); }
  function regPct(D) { return D && D.T ? Math.min(96, 30 + Math.round(66 * Math.min(1, D.got / Math.max(1, D.T)))) : 30; }
  function regSay(D) {
    if (!D || !D.t0) return "Reading…"; var ms = (D.t1 || Date.now()) - D.t0, v = D.got / Math.max(1, ms / 1000), left = D.T > D.got && D.got > 20000 ? (D.T - D.got) / v : 0;
    return D.got.toLocaleString("en-IN") + (D.T > 0 ? " of " + D.T.toLocaleString("en-IN") : "") + " rows" + tIn(D.t0).replace(" · in ", " · ") + (v > 50 && ms > 3000 ? " · " + Math.round(v).toLocaleString("en-IN") + " rows a second" : "") + (left > 15 && !D.end ? " · about " + (left > 90 ? Math.round(left / 60) + " min" : Math.round(left / 10) * 10 + " s") + " left" : "");
  }
  function regRun(job) {
    var P = W.__biRegPk, D = W.__biRegD; if (job && P && P.id === job.id && P.q.length) return regOut(P, D);
    var M = W.__biRegDone; if (M && (!job || !job.mode || job.id === M.id)) return outDone(M, job);
    var S = rLoad(); if (job && job.mode === "ilog" && (!S || S.id !== job.id)) { S = { id: job.id, rep: "reg", op: job.op || "", f: job.f || {}, max: Math.min(11000000, +job.max || 10500000), pack: job.pack ? 1 : 0, st: "nav", tick: 0, t0: 0 }; rSave(S); W.__biRegD = null; W.__biRegPk = null; W.__biRegDone = null; W.__biRegGo = null; D = P = null; }
    if (!S) return out({ s: "err", msg: "No job" }); if (S.done) return out(S.done); if (job && job.f) S.f = job.f;
    var fin = function (s, msg, more) {
      var A = Object.assign({ s: s, mode: "ilog", rep: "reg", id: S.id, msg: msg, heads: D ? D.heads.map(function (h) { return h.t; }) : [], flds: D ? D.heads.map(function (h) { return h.f; }) : [], rows: [], total: D ? Math.max(D.T, D.got) : 0, trunc: !!(D && D.trunc), f: Object.assign({}, S.f, { imeis: (S.f.imeis || []).slice(0, 20) }), nim: (S.f.imeis || []).length, lists: S.lists || null, lack: D ? D.lack || [] : [], diag: D ? { rv: "reg2", how: D.api && D.api.how, par: D.C, rows: D.R, mode: D.mode || "", pcs: D.pcs || 0, ask: D.asks || 0, retry: D.retry || 0, dup: D.dup || 0, ms: (D.t1 || Date.now()) - D.t0, t0n: D.T0 || 0, zo: D.zo || 0, thr: D.thr || 0, note: D.notes, asked: D.q1 || "" } : { rv: "reg2" } }, more || {});
      W.__biRegDone = A; try { sessionStorage.setItem(RKEY, JSON.stringify({ id: S.id, done: { s: s, mode: "ilog", rep: "reg", id: S.id, msg: msg + " (open the tool again to see them)", heads: [], rows: [] } })); } catch (e) { } return outDone(A, job);
    };
    if (job && job.stop) { if (D && !D.end && D.on) { D.stop = 1; D.tick && D.tick(); return out({ s: "run", pct: 97, msg: "Stopping. The rows read so far are kept…" }); } if (!D || !D.on) return fin("stopped", "Stopped before any row was read"); }
    var lg = loginPage(job); if (lg) { if (!S.lg) { S.lg = 1; if (S.st !== "nav") { S.st = "nav"; W.__biRegD = null; W.__biRegGo = null; } rSave(S); } return out(lg); } if (S.lg) { S.lg = 0; S.t0 = S.tick; }
    S.tick++; rSave(S);
    var since = function () { return S.tick - S.t0; }, step = function (st) { S.st = st; S.t0 = S.tick; rSave(S); }, fd = regDoc(), run = function (pct, msg) { return out({ s: "run", pct: pct, msg: msg }); };
    if (S.st === "nav") {
      if (fd && gridEl(fd)) { step("fill"); return run(10, "Registeration Imeis is open"); }
      var lk = find(/^regist\w*ation\s*imeis?$/i); if (!fd && lk && since() % 5 === 0) { tap(lk.closest("a") || lk); return run(6, "Opening Registeration Imeis…"); }
      var gr = find(/^imeis?\s*query$/i); if (!fd && gr && !lk && since() % 5 === 2) tap(gr); if (since() > 60) return fin("err", "Couldn't find Imeis Query → Registeration Imeis on the portal. Does this login have it?");
      return run(5, fd ? "Waiting for the report…" : "Opening Imeis Query → Registeration Imeis…");
    }
    if (S.st === "fill") {
      if (!fd || !gridEl(fd)) { if (since() > 40) return fin("err", "The Registeration Imeis page closed"); return run(12, "Waiting for the report…"); }
      if (!S.lists) { var c0 = regOpts(fd, RL.company), f0 = regOpts(fd, RL.fin1); if ((!c0.length || !f0.length) && since() < 12) return run(13, "The portal loads its drop-down lists…"); S.lists = { company: c0.map(function (x) { return x[0]; }), finance: f0.map(function (x) { return x[0]; }) }; rSave(S); }
      if (S.op === "lists") return fin("done", S.lists.company.length + " companies and " + S.lists.finance.length + " finance companies in the portal's drop-downs");
      if (!regBtn(fd, /^search$/i)) return since() > 15 ? fin("err", "No Search button on Registeration Imeis") : run(15, "Looking for Search…");
      var go = W.__biRegGo = { id: S.id }; step("read"); regStart(fd, gridEl(fd), S, S.f || {}).then(function () { go.ok = 1; }, function (e) { go.err = String(e && e.message || e); }); return run(18, "Setting the filters…");
    }
    if (S.st === "read") {
      var g1 = W.__biRegGo; if (!g1 || g1.id !== S.id) { step(fd ? "fill" : "nav"); return run(12, "Starting again…"); } if (g1.err) return fin("err", g1.err);
      D = W.__biRegD; if (!D) { var tp = tips(); if (tp && tp.text) S.tip = tp.text; return run(20, "Filters set. Asking the portal…"); }
      if (D.err) return fin("err", D.err); if (!D.end) return out({ s: "run", pct: regPct(D), msg: (D.stop ? "Stopping · " : "⚡ ") + (D.say || regSay(D)) });
      P = W.__biRegPk; if (P && P.q.length) return regOut(P, D);
      var n = D.got, lack = D.lack || [], nl = lack.length, few = D.T0 && n < D.T0 && !D.trunc && !D.stop && !nl ? D.T0 - n : 0, msg = D.stop ? "Stopped. " + n.toLocaleString("en-IN") + " rows were read" : "Read " + (few || nl ? n.toLocaleString("en-IN") + (D.T0 > n ? " of " + D.T0.toLocaleString("en-IN") : "") : "all " + n.toLocaleString("en-IN")) + " rows · " + D.heads.length + " columns" + tIn(D.t0) + (D.trunc ? " · stopped at the limit of " + S.max.toLocaleString("en-IN") + " rows: a shorter period brings the rest" : "") + (nl ? " · ⚠ " + (D.out ? "the portal ended the login, not read: " : "the portal didn't answer for ") + lack.slice(0, 4).join(", ") + (nl > 4 ? " and " + (nl - 4) + " more" : "") + ". Please read " + (nl > 1 ? "them" : "it") + " again" : few ? " · ⚠ the portal counted " + few.toLocaleString("en-IN") + " more at the start" : "") + (D.notes.length ? " · ⚠ " + D.notes.join(". ") : "");
      if (!n && !D.stop) return nl ? fin("err", "The portal didn't answer. Please try again") : fin("done", "The portal has no rows for these filters" + (S.tip ? " (" + S.tip + ")" : "")); return fin(D.stop ? "stopped" : "done", msg, S.pack ? { pkd: { nb: P.nb, n: P.n, z: P.z } } : { rows: D.rows });
    }
    return run(50, "Working…");
  }
  // one date as the portal writes it: the sample is the portal's own text for a known day, e.g. 2024-03-04, 2024-3-4, 2024/03/04, 03/04/2024 (month first), with or without a time behind it
  function regDate(ex, t) {
    var d = new Date(t).toISOString().slice(0, 10).split("-"), m, Y = d[0], M = d[1], D = d[2], p = function (pad, x) { return pad ? x : String(+x); };
    if ((m = /(\d{4})(\D)(\d{1,2})\2(\d{1,2})/.exec(ex))) return ex.slice(0, m.index) + Y + m[2] + p(m[3].length > 1, M) + m[2] + p(m[4].length > 1, D) + ex.slice(m.index + m[0].length);
    if ((m = /(\d{1,2})(\D)(\d{1,2})\2(\d{4})/.exec(ex))) { var mf = +m[1] === 3 || +m[1] === 5; return ex.slice(0, m.index) + (mf ? p(m[1].length > 1, M) + m[2] + p(m[3].length > 1, D) : p(m[1].length > 1, D) + m[2] + p(m[3].length > 1, M)) + m[2] + Y + ex.slice(m.index + m[0].length); } return Y + "-" + M + "-" + D;
  }
  function ymd10(s) { var m = /(\d{4})\D(\d{1,2})\D(\d{1,2})/.exec(s || ""); return m ? m[1] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[3]).slice(-2) : ""; }
  // the filters go into the portal's own form; which parameter is which is learned by changing one field and catching the question again
  async function regStart(fd, G, S, f) {
    var L = function (v) { return (Array.isArray(v) ? v : v ? [v] : []).map(function (x) { return String(x).trim(); }).filter(Boolean); }, notes = [], k0 = function (s) { return String(s).toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]/g, ""); };
    var pick = function (re, want, nm) { var O = regOpts(fd, re), R = []; want.forEach(function (w) { var h = O.filter(function (o) { return o[0] === w; })[0] || O.filter(function (o) { return o[0].toLowerCase() === w.toLowerCase(); })[0] || O.filter(function (o) { return k0(o[0]) === k0(w); })[0]; if (h) { if (!R.some(function (x) { return x[0] === h[0]; })) R.push(h); } else notes.push(nm + " “" + w + "” isn't in the portal's list"); }); if (want.length && !R.length) throw new Error(notes.join(". ")); return R; };
    var co = pick(RL.company, L(f.company), "Company"), f1 = pick(RL.fin1, L(f.fin1 || f.finance), "Finance company"), f2 = pick(RL.fin2, L(f.fin2).slice(0, 1), "Finance company 02"), f3 = pick(RL.fin3, L(f.fin3).slice(0, 1), "Finance company 03"), ims = [], U = {}, per = [["d1", f.from, f.to], ["d2", f.from2, f.to2], ["d3", f.from3, f.to3]];
    L(f.imeis).forEach(function (x) { x = x.replace(/\D/g, ""); if (/^\d{14,16}$/.test(x) && !U[x]) { U[x] = 1; ims.push(x); } });
    if (!per.some(function (x) { return x[1] || x[2]; }) && !ims.length && !f2.length && !f3.length && !f.dealer && !f.model && !co.length && !f1.length) throw new Error("Please choose a Registration Date or give IMEIs");
    var put = function (re, v, nm) { if (!setField(cellOf(fd, re), v) && (Array.isArray(v) ? v.some(Boolean) : v)) throw new Error("The field “" + nm + "” wasn't found on the portal"); }, sb = function () { return regBtn(fd, /^search$/i); };
    var all = function (c, x) {   // the whole form, so that nothing of an earlier search stays in it
      regPut(fd, RL.company, c || null); regPut(fd, RL.fin1, x || null); regPut(fd, RL.fin2, f2[0] || null); regPut(fd, RL.fin3, f3[0] || null); put(RL.dealer, f.dealer || "", "Dealer Code"); put(RL.model, f.model || "", "Model Name"); put(RL.imei, "", "imei");
      per.forEach(function (p, i) { put(RL[p[0]], [p[1] || "", p[2] || ""], "Registration Date" + ["", " 02", " 03"][i]); });
    };
    all(co[0], f1[0]); var B = await regGrab(fd, G, sb()), K = {}; if (!B || !B.url) { if (!(await regScreen(fd, G, S, notes))) throw new Error("The portal's list service wasn't found. Please send a screen recording of the page"); return; }
    var sv = function (v) { return v == null ? "" : String(v); }, diff = function (A, C) { var o = {}; Object.keys(Object.assign({}, A, C)).forEach(function (k) { if (sv(A[k]) !== sv(C[k])) o[k] = [sv(A[k]), sv(C[k])]; }); return o; };
    if (B.how !== "options") {
      var two = async function (set, a, b) { set(a); var x = await regGrab(fd, G, sb()); set(b); var y = await regGrab(fd, G, sb()); return x && y ? diff(x.q, y.q) : {}; }, O1;
      if (co.length > 1) K.co = Object.keys(await two(function (o) { regPut(fd, RL.company, o); }, co[0], co[1]))[0]; if (f1.length > 1) K.fin = Object.keys(await two(function (o) { regPut(fd, RL.fin1, o); }, f1[0], f1[1]))[0];
      for (O1 = 0; O1 < 3 && !K.a; O1++) if (per[O1][1] && per[O1][2] && ymd10(per[O1][1]) < ymd10(per[O1][2])) {
        var d = await two(function (o) { put(RL[per[O1][0]], o, "Registration Date"); }, ["2024-03-04", "2024-05-06"], ["2024-03-04", "2024-09-10"]), e = await two(function (o) { put(RL[per[O1][0]], o, "Registration Date"); }, ["2024-03-04", "2024-05-06"], ["2024-02-10", "2024-05-06"]), kb = Object.keys(d)[0], ka = Object.keys(e)[0];
        if (ka && kb && ka !== kb && /2024/.test(e[ka][0]) && /2024/.test(d[kb][0])) { K.a = ka; K.b = kb; K.xa = e[ka][0]; K.xb = d[kb][0]; K.from = ymd10(per[O1][1]); K.to = ymd10(per[O1][2]); K.nm = O1; }
      }
      all(co[0], f1[0]); B = (await regGrab(fd, G, sb())) || B;
    } else if (f.from && f.to && f.from !== f.to) { var hit = function (v) { return Object.keys(B.q).filter(function (k) { return ymd10(B.q[k]) === ymd10(v); }); }, ha = hit(f.from), hb = hit(f.to); if (ha.length === 1 && hb.length === 1) { K.a = ha[0]; K.b = hb[0]; K.xa = String(B.q[ha[0]]); K.xb = String(B.q[hb[0]]); K.from = ymd10(f.from); K.to = ymd10(f.to); K.nm = 0; } }
    if (co.length > 1 && !K.co) { notes.push("only “" + co[0][0] + "” was read: the portal's parameter for the company wasn't found"); } if (f1.length > 1 && !K.fin) notes.push("only “" + f1[0][0] + "” was read: the portal's parameter for the finance company wasn't found");
    var D = { t0: Date.now(), got: 0, T: 0, T0: 0, heads: colsOf(G), notes: notes, rows: [], K: K, api: B, lack: [], S: S };
    // a list of IMEIs goes through the portal's own Batch Search window, which shows how the list is sent
    if (ims.length) {
      var W1 = [], t2 = ims.length > 1 ? ims.slice(0, 2) : [ims[0]], fk = function (Q) { return Q && Object.keys(Q.q).filter(function (k) { return sv(Q.q[k]).indexOf(t2[0]) >= 0; })[0]; }, way = function (Q, k) { if (!k) return; var v = sv(Q.q[k]), ia = v.indexOf(t2[0]), ib = t2[1] ? v.indexOf(t2[1]) : -1; W1.push({ q: Object.assign({}, Q.q), url: Q.url, m: Q.m, k: k, pre: v.slice(0, ia), sep: ib > ia ? v.slice(ia + t2[0].length, ib) : ",", post: v.slice((ib > ia ? ib + t2[1].length : ia + t2[0].length)) }); }, got;
      var bl = regBtn(fd, /^batch\s*(search|query)$/i); if (bl) try { tap(bl.closest("a,button") || bl); await new Promise(function (r) { setTimeout(r, 250); }); var ta = [].filter.call(fd.querySelectorAll("textarea"), vis)[0], wn = ta && (ta.closest(".window,.dialog,.panel") || ta.closest("div")), okb = ta && (regBtn(fd, /^(ok|确定)$/i, wn) || regBtn(fd, /^(ok|确定)$/i)); if (ta && okb) { setv(ta, t2.join(",")); got = await regGrab(fd, G, okb); way(got, fk(got)); } } catch (e) { }
      try { [].forEach.call(fd.querySelectorAll(".window-body"), function (e) { if (vis(e)) try { G.jq(e).window("close"); } catch (x) { } }); } catch (e) { }
      put(RL.imei, t2.join(","), "imei"); got = await regGrab(fd, G, sb()); way(got, fk(got)); if (!W1.length) throw new Error("The portal's IMEI field wasn't found"); K.ways = W1;
    }
    var X = []; (co.length > 1 && K.co ? co : [null]).forEach(function (c) { (f1.length > 1 && K.fin ? f1 : [null]).forEach(function (x) { var q = Object.assign({}, B.q), nm = []; if (c) { regVal(q, K.co, c, co[0]); nm.push(c[0]); } if (x) { regVal(q, K.fin, x, f1[0]); nm.push(x[0]); } X.push({ q: q, nm: nm.join(" · ") }); }); });
    regPk(S.id); W.__biRegD = D; regRead(fd, G, D, S, X, ims); D.on = 1;
  }
  function regVal(q, k, o, o1) { q[k] = String(q[k]) === o1[0] ? o[0] : o[1]; }   // the portal sends the text or the value of a drop-down: the same kind for the others
  // ---------- one answer of the list service → packed rows (in background threads; here where the page doesn't allow them)
  function regCore(LOGX) {
    var NUL = -2147483648, TE = new TextEncoder(), WS = /\s\s|[^\S ]|^ | $/, NUM = /^([1-9]\d{0,14}|0)$/, ISO = /^\d{4}-\d\d?-\d\d?T\d/;
    function sh(u, w) { var n = u.length / w | 0, o = new Uint8Array(n * w), b, i, x = 0; for (b = 0; b < w; b++) for (i = b; i < n * w; i += w) o[x++] = u[i]; return o; }
    async function gz(u) { return typeof CompressionStream === "function" ? new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer()) : u; }
    function secs(v, zo) {   // a time of the service → seconds since 2000 on India's wall clock; NUL = empty, NaN = not a time
      if (v == null || v === "") return NUL; var n; if (typeof v === "string" && v.charCodeAt(0) === 47 && v.slice(0, 6) === "/Date(") { n = parseInt(v.slice(6), 10); return n < -6e13 ? NUL : n === n ? Math.floor((n + 19800000) / 1000) - 946684800 : NaN; }
      var P = LOGX.tparts(v); if (!P) return NaN; if (P.ms < -2.1e12) return NUL; return Math.floor((P.z == null ? P.ms + (P.f ? (zo || 0) * 60000 : 0) : P.ms + 19800000) / 1000) - 946684800;
    }
    function p2(n) { return n < 10 ? "0" + n : n; }
    function ttx(a, d) { if (a === NUL) return ""; var x = new Date((a + 946684800) * 1000), s = x.getUTCFullYear() + "-" + p2(x.getUTCMonth() + 1) + "-" + p2(x.getUTCDate()); return d ? s : s + " " + p2(x.getUTCHours()) + ":" + p2(x.getUTCMinutes()) + ":" + p2(x.getUTCSeconds()); }
    function cln(s) { return WS.test(s) ? s.replace(/\s+/g, " ").trim() : s; }
    async function block(L, a, b, P, unk) {
      var n = b - a, nc = P.h.length, H = { v: 1, n: n, c: [], f: {}, co: 0, rng: {} }, J = [], k, i, v, q, h, F, f, arr, M, tx, m, u;
      for (k = 0; k < nc; k++) {
        f = P.h[k]; F = P.F[k]; h = {}; var ok = false;
        if (F && F.t) { arr = new Int32Array(n); M = new Map(); var lo = 2147483647, hi = NUL; ok = true; for (i = 0; i < n; i++) { v = secs(L[a + i][f], F.zo); if (v !== v) { ok = false; break; } arr[i] = v; if (v !== NUL) { if (v < lo) lo = v; if (v > hi) hi = v; } if (M.size < 66 && !M.has(v)) M.set(v, M.size); }
          if (ok && f === P.rt) { if (hi > P.hi) P.hi = hi; if (lo < P.lo) P.lo = lo; } if (ok) { if (M.size > 64) { h.t = "T"; h.f = F.d ? 2 : 1; H.rng[k] = [lo, hi]; J.push(sh(new Uint8Array(arr.buffer), 4)); H.c.push(h); continue; } tx = []; M.forEach(function (x, z) { tx[x] = ttx(z, F.d); }); var iy = new Uint32Array(n); for (i = 0; i < n; i++) iy[i] = M.get(arr[i]); dic(iy, tx, false); continue; } }
        var M0 = new Map(), ix = new Uint32Array(n), num = true, s; M = new Map(); tx = [];
        for (i = 0; i < n; i++) { v = L[a + i][f]; q = M0.get(v); if (q === undefined) {
            if (P.show && F && F.w) s = P.show(k, v, L[a + i]); else if (v == null) s = ""; else if (F && F.m) { s = F.m.get(String(v)); if (s === undefined) { if (unk) { (unk[k] = unk[k] || {})[String(v)] = 1; s = ""; } else s = String(v); } } else s = typeof v === "string" ? v.charCodeAt(0) === 47 && v.slice(0, 6) === "/Date(" || ISO.test(v) ? ttx(secs(v, P.zo) || NUL, 0) : v : typeof v === "object" ? JSON.stringify(v) : typeof v === "boolean" ? (v ? "true" : "false") : String(v);
            s = cln(s); q = M.get(s); if (q === undefined) { q = tx.length; tx.push(s); M.set(s, q); if (num && s !== "" && !NUM.test(s)) num = false; } if (!(P.show && F && F.w)) M0.set(v, q);
          } ix[i] = q; }
        dic(ix, tx, num);
      }
      function dic(ix, tx, num) {
        m = tx.length; h.t = m <= 1 ? "C" : num && m > 255 ? "N" : m > 3000 && m > n * 0.5 ? "S" : "D"; if (h.t !== "C" && m <= 400) { var cn = new Array(m).fill(0); for (i = 0; i < n; i++) cn[ix[i]]++; H.f[k] = tx.map(function (s, j) { return [s, cn[j]]; }); }
        if (h.t === "C") { h.v = tx[0] || ""; J.push(null); }
        else if (h.t === "D") { h.m = m; h.b = m <= 256 ? 1 : m <= 65536 ? 2 : 4; arr = h.b === 1 ? new Uint8Array(n) : h.b === 2 ? new Uint16Array(n) : new Uint32Array(n); arr.set(ix); var j0 = TE.encode(JSON.stringify(tx)), pd = (4 - (4 + j0.length) % 4) % 4; u = new Uint8Array(4 + j0.length + pd + arr.byteLength); new DataView(u.buffer).setUint32(0, j0.length, true); u.set(j0, 4); u.set(h.b > 1 ? sh(new Uint8Array(arr.buffer), h.b) : arr, 4 + j0.length + pd); J.push(u); }
        else if (h.t === "N") { var nv = tx.map(function (s) { return s === "" ? NaN : +s; }); arr = new Float64Array(n); for (i = 0; i < n; i++) arr[i] = nv[ix[i]]; J.push(sh(new Uint8Array(arr.buffer), 8)); }
        else { arr = new Array(n); for (i = 0; i < n; i++) arr[i] = tx[ix[i]]; J.push(TE.encode(arr.join("\n"))); }
        H.c.push(h);
      }
      var Z = await Promise.all(J.map(function (x) { return x ? gz(x) : null; })), sum = 0; Z.forEach(function (x, j) { H.c[j].z = x ? x.length : 0; if (x) sum += x.length; }); H.g = typeof CompressionStream === "function" ? 1 : 0;
      var hj = await gz(TE.encode(JSON.stringify(H))), o = new Uint8Array(8 + hj.length + sum), x = 8 + hj.length; o[0] = 73; o[1] = 78; o[2] = 86; o[3] = H.g ? 49 : 48; new DataView(o.buffer).setUint32(4, hj.length, true); o.set(hj, 8); Z.forEach(function (z) { if (z) { o.set(z, x); x += z.length; } }); return o;
    }
    return { secs: secs, ttx: ttx, run: async function (t, P) {
      var r; try { r = typeof t === "string" ? JSON.parse(t) : t; } catch (e) { throw new Error(/^\s*</.test(t) ? "html" : "json"); }
      if (r && typeof r === "object" && !Array.isArray(r) && !r.rows && r.data && !Array.isArray(r.data) && typeof r.data === "object") r = r.data; var L = Array.isArray(r) ? r : (r && (r.rows || r.data || r.list)) || [], tt = r && (r.total != null ? r.total : r.count != null ? r.count : r.records), n = L.length, O = { n: n, T: tt != null && !isNaN(+tt) ? +tt : n, B: [], tr: [] }, i, v; if (!Array.isArray(L)) throw new Error("json");
      if (!P || P.cnt) return O; if (P.F) P.F = P.F.map(function (F) { return F && Array.isArray(F.m) ? Object.assign({}, F, { m: new Map(F.m) }) : F; });
      if (P.im) { var I = new Float64Array(n); for (i = 0; i < n; i++) { v = +L[i][P.im]; I[i] = v === v ? v : 0; } O.ims = I; O.tr.push(I.buffer); if (P.im2) { var I2 = new Float64Array(n); for (i = 0; i < n; i++) { v = +L[i][P.im2]; I2[i] = v === v ? v : 0; } O.ims2 = I2; O.tr.push(I2.buffer); } }
      P.hi = NUL; P.lo = 2147483647; var unk = P.show ? null : {}, a, step = P.cut || 20000; for (a = 0; a < n; a += step) { var b = Math.min(n, a + step); if (n - b < step / 4) b = n; var u = await block(L, a, b, P, unk); O.B.push({ u: u, n: b - a }); O.tr.push(u.buffer); if (b === n) break; }
      if (unk && Object.keys(unk).length) { O.unk = {}; Object.keys(unk).forEach(function (k) { O.unk[k] = Object.keys(unk[k]); }); O.B = []; } O.hi = P.hi; O.lo = P.lo; return O;
    } };
  }
  function regPool() {   // the threads; { run(text, plan) → Promise } — falls back to this page when they aren't allowed or stop answering
    var C = regCore(LOGX), WK = [], wt = new Map(), id = 0, rr = 0, dead = false, url = "", last = 0, ans = false, dog = 0;
    var kill = function () { if (dead) return; dead = true; clearInterval(dog); WK.forEach(function (w) { try { w.terminate(); } catch (e) { } }); try { URL.revokeObjectURL(url); } catch (e) { } var L = Array.from(wt.values()); wt.clear(); L.forEach(function (c) { c.no("pool"); }); };
    try {
      url = URL.createObjectURL(new Blob(["var LOGX=" + LOGX.src() + ",C=(" + regCore.toString() + ")(LOGX);onmessage=function(e){var d=e.data;C.run(d.x,d.p).then(function(o){var t=o.tr;delete o.tr;postMessage({id:d.id,o:o},t);},function(x){postMessage({id:d.id,e:String(x&&x.message||x)});});};"], { type: "text/javascript" }));
      for (var i = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)); i > 0; i--) { var w = new Worker(url); w.onmessage = function (e) { last = Date.now(); ans = true; var c = wt.get(e.data.id); if (!c) return; wt.delete(e.data.id); if (e.data.e != null) c.no(new Error(e.data.e)); else c.ok(e.data.o); }; w.onerror = function (e) { try { e.preventDefault(); } catch (x) { } kill(); }; WK.push(w); }
      dog = setInterval(function () { if (wt.size && Date.now() - last > (ans ? 45000 : 12000)) kill(); }, 3000);
    } catch (e) { dead = true; }
    return { n: function () { return dead ? 0 : WK.length; }, C: C, stop: kill, run: function (t, P) { if (dead || P && P.show) return C.run(t, P); var k = ++id; return new Promise(function (ok, no) { if (!wt.size) last = Date.now(); wt.set(k, { ok: ok, no: no }); try { WK[rr++ % WK.length].postMessage({ id: k, x: t, p: P }); } catch (e) { kill(); } }).catch(function (e) { if (e === "pool") return C.run(t, P); throw e; }); } };
  }
  // ---------- reading
  function regRead(fd, G, D, S, X, ims) {
    var P = W.__biRegPk, POOL = regPool(), phone = /android|mobile/i.test(navigator.userAgent) || (navigator.deviceMemory || 8) <= 4, X0 = G.jq.ajaxSettings && G.jq.ajaxSettings.xhr, ownX = function () { var x = X0 ? X0() : new XMLHttpRequest(), o = x.open; x.open = function () { var r = o.apply(x, arguments); try { x.__biOwn = 1; if (x.__bi) x.__bi.mine = 1; } catch (e) { } return r; }; return x; };
    D.R = phone ? 25000 : 40000; D.C = 6; D.asks = 0; D.retry = 0; D.pcs = 0; D.dup = 0; var CMAX = phone ? 10 : 14, RBIG = phone ? 90000 : 250000, ended = 0, lv = 0, Q = [], OUT = [], oi = 0, SL = [], html = 0, good = 0;
    var ask = function (o, pg, sz) { var data = Object.assign({}, o.q, { page: pg, rows: sz }); if (D.api.s) { data.sort = D.api.s; data.order = D.api.r; } D.asks++; if (!D.q1) { var z = Object.assign({}, data); Object.keys(z).forEach(function (k) { if (String(z[k]).length > 60) z[k] = "…"; }); D.q1 = JSON.stringify(z).slice(0, 700); } return new Promise(function (ok, no) { G.jq.ajax({ url: o.url || D.api.url, type: (o.m || D.api.m || "post").toUpperCase(), data: data, dataType: "text", timeout: 300000, global: false, xhr: ownX }).done(function (t) { ok(t); }).fail(function (x, t) { no(new Error(t === "timeout" ? "timeout" : "http " + (x && x.status || 0))); }); }); };
    // headings and how their values are written: the portal's own formatter tells how times and codes look on its screen; text stays text
    var plan = null, FN = [], prep = function (t) {
      var r = JSON.parse(t); if (r && !r.rows && r.data && !Array.isArray(r.data)) r = r.data; var L = Array.isArray(r) ? r : (r.rows || r.data || r.list) || []; if (!L.length) return; var C = {}, o = regOpt(G), have = {}, A = L.length > 1500 ? L.filter(function (x, i) { return i % Math.ceil(L.length / 1500) === 0; }) : L; [].concat(o && o.frozenColumns || [], o && o.columns || []).forEach(function (r1) { (r1 || []).forEach(function (c) { if (c && c.field) C[c.field] = c; }); });
      D.heads = D.heads.filter(function (h) { return !/^(ck|opt|operate|action)$/i.test(h.f); }); D.heads.forEach(function (h) { have[h.f] = 1; }); Object.keys(L[0]).forEach(function (k) { if (!have[k] && !/^(rn|rownum(ber)?|row_?number|row_?id|ck)$/i.test(k) && A.some(function (x) { return x[k] != null && x[k] !== ""; })) D.heads.push({ f: k, t: k, x: 1 }); });
      var zo = 0, F = D.heads.map(function (h) {
        var c = C[h.f], fn = c && typeof c.formatter === "function" ? c.formatter : null, V = A.filter(function (x) { return x[h.f] != null && x[h.f] !== ""; }), isT = /time|date/i.test(h.t + " " + h.f), show = fn ? function (v, x, i) { try { var s = fn.call(c, v, x || {}, i || 0); return String(s == null ? "" : s).replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").trim(); } catch (e) { return String(v); } } : null; FN.push(show);
        if (!V.length) return isT ? { t: 1, zo: null, d: 0 } : fn ? { m: [] } : null;
        if (V.every(function (x) { return !!LOGX.tparts(x[h.f]); }) && (isT || V.some(function (x) { return /Date\(|T\d\d:/.test(String(x[h.f])); }))) { var z = show ? LOGX.zoff(V.slice(0, 80).map(function (x, i) { return [show(x[h.f], x, i), x[h.f]]; })) : 0; if (z) zo = z; return { t: 1, zo: null, d: V.every(function (x) { var s = POOL.C.secs(x[h.f], z); return s === -2147483648 || s % 86400 === 0; }) ? 1 : 0 }; }
        if (!show) return null; var nu = function (s) { s = String(s).replace(/,/g, "").trim(); return s === "" ? NaN : +s; }, by = new Map(), one = true; if (V.every(function (x, i) { var s = show(x[h.f], x, i); return !s || s === String(x[h.f]).trim() || nu(s) === nu(x[h.f]); })) return null;
        V.forEach(function (x, i) { var k = String(x[h.f]), s = show(x[h.f], x, i); if (by.has(k)) { if (by.get(k) !== s) one = false; } else by.set(k, s); }); return one && by.size < 400 ? { m: Array.from(by) } : { w: 1 };
      }); F.forEach(function (x) { if (x && x.t) x.zo = zo; }); D.zo = zo;
      var hx = function (re) { var h = D.heads.filter(function (x) { return re.test(x.t); })[0] || D.heads.filter(function (x) { return re.test(x.f); })[0]; return h ? h.f : ""; }; plan = { h: D.heads.map(function (h) { return h.f; }), F: F, zo: zo, im: hx(/^imei\s*(1|no)?$/i), im2: hx(/^imei\s*2$/i), rt: D.K.nm != null ? hx([/^registration\s*date\s*(0?1)?$/i, /^registration\s*date\s*0?2$/i, /^registration\s*date\s*0?3$/i][D.K.nm]) : "" }; if (F.some(function (x) { return x && x.w; })) { plan.show = function (k, v, row) { return FN[k](v, row, 0); }; }
    };
    var work = function (t, cnt) { if (cnt) return POOL.run(t, { cnt: 1 }); if (!plan) { try { prep(t); } catch (e) { return Promise.reject(new Error(/^\s*</.test(t) ? "html" : "json")); } } if (!plan) return POOL.run(t, { cnt: 1 }); var turn = function (i) { var p = Object.assign({}, plan, { F: plan.F.map(function (F) { return F && F.m ? { m: F.m } : F; }) }); return POOL.run(t, p).then(function (O) { if (!O.unk || i > 6) return O; Object.keys(O.unk).forEach(function (k) { var have = new Set(plan.F[k].m.map(function (x) { return x[0]; })); O.unk[k].forEach(function (v) { if (!have.has(v)) plan.F[k].m.push([v, FN[k] ? FN[k](v, (function () { var o = {}; o[plan.h[k]] = v; return o; })(), 0) : v]); }); }); return turn(i + 1); }); }; return turn(0); };
    // as many questions at once as really bring more rows a second, not more: the portal also works for the partners and the other users
    var w0 = { t: Date.now(), n: 0, k: 0 }, best = 0, bestC = 6, rest = 0, tune = function (n) { w0.n += n; if (++w0.k < D.C) return; var now = Date.now(), v = w0.n / Math.max(1, now - w0.t); w0 = { t: now, n: 0, k: 0 }; if (rest > 0) { rest--; return; } if (v > best * 1.12) { best = v; bestC = D.C; D.C = Math.min(CMAX, D.C + 2); } else { if (D.C !== bestC) { D.C = bestC; rest = 5; } best = Math.max(v, best * 0.9); } };
    var flush = function () { while (oi < OUT.length) { var o = OUT[oi], k; if (o.str) while (o.nx <= o.pages && o.B[o.nx]) { emit(o.B[o.nx]); o.B[o.nx] = null; o.nx++; } if (!o.ok) break; for (k = o.nx; k <= o.pages; k++) if (o.B[k]) { emit(o.B[k]); o.B[k] = null; } oi++; } };
    var emit = function (L) { if (S.pack) regPush(P, L); else L.forEach(function (b) { D.raw = (D.raw || []).concat([b]); }); };
    var piece = function (q, more) { return Object.assign({ q: q, B: {}, n: -1, n0: -1, sz: 0, pages: 0, nx: 1, tr: 0, left: 0, ok: 0, U: null, rows: 0 }, more || {}); };
    var nmOf = function (o) { return o.a ? (o.a === o.b ? o.a : o.a + " to " + o.b) + (o.nm ? " (" + o.nm + ")" : "") : o.nm || "these filters"; };
    // whole days that fit into one answer, newest first; how many days that is follows the last answers
    var Slicer = function (x, N) { var K = D.K, t0 = Date.parse(K.from + "T00:00:00Z"), cur = Date.parse(K.to + "T00:00:00Z"), days = (cur - t0) / 864e5 + 1, rec = [], dens = N > 0 ? N / days * 1.35 : 0; this.more = function () { return cur >= t0; }; this.rest = function () { return cur < t0 ? "" : day(t0) + " to " + day(cur) + (x.nm ? " (" + x.nm + ")" : ""); }; this.seen = function (o) { rec.push(o.n / o.days); if (rec.length > 6) rec.shift(); dens = Math.max.apply(null, rec) * 1.12; };
      this.next = function () { if (cur < t0) return null; var d = dens > 0 ? Math.max(1, Math.min(200, Math.floor(0.95 * D.R / dens))) : 1, a = Math.max(t0, cur - (d - 1) * 864e5); var o = part(x, a, cur, this); cur = a - 864e5; return o; }; };
    var day = function (t) { return new Date(t).toISOString().slice(0, 10); }, part = function (x, a, b, sl) { var q = Object.assign({}, x.q), K = D.K; q[K.a] = regDate(K.xa, a); q[K.b] = regDate(K.xb, D.midn ? b + 864e5 : b); return piece(q, { a: day(a), b: day(b), ta: a, tb: b, days: (b - a) / 864e5 + 1, nm: x.nm, x: x, sl: sl }); };
    var total = function () { var t = 0, known = true; X.forEach(function (x) { if (x.N >= 0) t += x.N; else known = false; }); var s = 0; OUT.forEach(function (o) { if (o.n > 0) s += o.n; }); D.T0 = known ? t : 0; D.T = known ? Math.max(t, D.got) : s > D.got ? s : 0; };
    var gen = 0, afresh = function () { gen++; P = regPk(S.id); D.got = D.pcs = D.dup = 0; OUT = []; oi = 0; Q = []; SL = []; };
    var finish = function () {
      if (ended) return; total(); if (D.mode === "days" && !D.whole && !D.midn && !D.stop && !D.trunc && !D.lack.length && D.T0 > 0 && D.got < D.T0 * 0.995) {   // the portal takes "to" as the beginning of that day: once more with the day after as the end
        D.midn = 1; afresh(); SL = X.map(function (x) { return new Slicer(x, x.N); }); return pump(); }
      ended = 1; OUT.forEach(function (o) { o.ok = 1; }); flush(); total(); D.t1 = Date.now(); D.thr = POOL.n(); POOL.stop(); if (S.pack) { D.end = 1; return; } regRows(D).then(function () { D.end = 1; }, function () { D.end = 1; }); };
    var pump = D.tick = function () {
      if (ended) return; while (lv < D.C && !D.stop && D.got < S.max) { var j = Q.shift(), o; if (!j) { o = null; while (SL.length && !(o = SL[0].next())) SL.shift(); if (!o) break; D.pcs++; OUT.push(o); j = { o: o, pg: 1 }; } go(j); }
      if (!lv && (D.stop || D.got >= S.max || (!Q.length && !SL.some(function (s) { return s.more(); })))) { if (D.got >= S.max && (Q.length || SL.some(function (s) { return s.more(); }))) D.trunc = 1; finish(); }
    };
    var closeP = function (o) {   // a piece is complete
      if (o.pages > 1 && !o.str && o.U && o.U.size < o.rows && !o.re && o.n <= RBIG && !D.stop) { o.re = 1; o.was = o.B; o.B = {}; D.got -= o.rows; o.wr = o.rows; o.rows = 0; o.U = null; o.sz = Math.ceil(o.n * 1.02) + 200; Q.unshift({ o: o, pg: 1, full: 1 }); return; }   // the pages overlapped: the whole piece once more in one answer
      if (o.U) { var dd = o.rows - o.U.size; if (dd > 0) D.dup += dd; o.U = null; } o.ok = 1; if (o.sl) o.sl.seen(o); flush();
    };
    var lost = function (o, pg) { D.lack.push(nmOf(o) + (o.pages > 1 ? " (page " + pg + " of " + o.pages + ")" : "")); };
    var got = function (o, pg, O) {
      good++; html = 0; if (o.ta != null && !D.midn && O.hi > -2147483648 && ((O.hi + 946684800) * 1000 >= o.tb + 864e5 || (O.lo + 946684800) * 1000 < o.ta)) { afresh(); D.mode = "pages"; X.forEach(function (x) { var p = piece(x.q, { whole: 1, can: false, x: x, nm: x.nm }); OUT.push(p); D.pcs++; Q.push({ o: p, pg: 1 }); }); return; } if (o.cnt) { o.x.N = O.T; total(); return; } if (o.ta != null && !D.whole && O.hi > -2147483648 && Math.floor(O.hi / 86400) * 864e5 + 9466848e5 === o.tb && O.hi % 86400) D.whole = 1; if (pg === 1) {
        o.n = Math.max(O.T, O.n); if (o.n0 < 0) o.n0 = o.n; var sz = o.sz || D.R; if (O.n < sz && o.n > O.n && O.n > 0) { sz = O.n; if (!o.re) D.R = Math.min(D.R, O.n); } o.sz = sz;
        if (o.re) { if (O.n < o.n0 * 0.98 && o.was) { o.B = o.was; o.was = null; o.rows = o.wr; D.got += o.rows; o.U = null; o.pages = Object.keys(o.B).length; D.dup += 1; o.ok = 1; return flush(); } o.was = null; o.pages = 1; }
        else { if (o.whole) { o.x.N = o.n; total(); if (o.n > O.n && o.can) { o.pages = 0; o.ok = 1; D.mode = "days"; SL.push(new Slicer(o.x, o.n)); return flush(); } if (!D.mode) D.mode = "one"; }
          var open = o.n % 10000 === 0 && O.n === sz && o.n === O.n; o.open = open; o.pages = o.n ? Math.ceil(o.n / sz) : 1; if (open) o.pages = 2; if (o.pages > 1) { if (!D.mode || D.mode === "one") D.mode = "pages"; if (o.n > 400000) o.str = 1; else o.U = new Set(); var fr = []; for (var g = 2; g <= o.pages; g++) fr.push({ o: o, pg: g }); Q = fr.concat(Q); } o.left = o.pages; }
      } else { if (o.open && O.n >= o.sz && pg >= o.pages) { o.pages++; o.left++; Q.unshift({ o: o, pg: o.pages }); } if (O.T > o.n && !o.open) { o.n = O.T; var np = Math.ceil(o.n / o.sz); if (np > o.pages) { o.left += np - o.pages; for (var z = o.pages + 1; z <= np; z++) Q.unshift({ o: o, pg: z }); o.pages = np; } } }
      if (o.chk && !o.chk(O, pg)) return; if (o.U && O.ims) for (var i = 0; i < O.ims.length; i++) if (O.ims[i]) o.U.add(O.ims[i]); else o.U.add(-(pg * 1e6 + i)); o.B[pg] = O.B; o.rows += O.n; D.got += O.n; total(); if (o.re) return closeP(o); if (--o.left <= 0) closeP(o); else flush();
    };
    var go = function (j) {
      var o = j.o, pg = j.pg, sz = o.cnt ? 1 : o.sz || D.R, g0 = gen; lv++; ask(o, pg, sz).then(function (t) { return work(t, o.cnt); }).then(function (O) { lv--; if (g0 !== gen && !o.cnt) return pump(); if (!o.cnt) tune(O.n); got(o, pg, O); pump(); }, function (e) {
        if ((g0 !== gen && !o.cnt) || D.out) { lv--; return pump(); } var m = String(e && e.message || e); D.retry++; D.last = m; if (D.stop) { lv--; return pump(); } if (o.cnt) { lv--; if (++o.tr < 2) Q.push(j); else o.x.N = -2; return pump(); }
        if (m === "html" && !D.out && ++html > 4) {   // the login is over: what was read stays, the rest is named
          if (!good) { lv--; D.err = "The portal ended the login while reading. Please start again and log in"; ended = 1; return; }
          lv--; D.out = 1; [j].concat(Q).forEach(function (q) { if (!q.o.ok) lost(q.o, q.pg); }); OUT.forEach(function (x) { if (!x.ok && !x.str) { if (D.lack.indexOf(nmOf(x)) < 0 && x.pages < 2) lost(x, 1); D.got -= x.rows; x.B = {}; x.rows = 0; } }); Q = []; SL.forEach(function (s) { var r = s.rest(); if (r) D.lack.push(r); }); SL = []; return lv ? 0 : finish();
        }
        j.tr = (j.tr || 0) + 1; if (m === "html") return setTimeout(function () { lv--; if (!ended) { Q.unshift(j); pump(); } }, 800 * j.tr);
        if (pg === 1 && !o.re && j.tr >= 2) {   // too much for one answer: fewer days, then fewer rows
          if (o.sl && o.ta < o.tb) { var mid = o.ta + Math.floor((o.tb - o.ta) / 864e5 / 2) * 864e5, A = part(o.x, mid + 864e5, o.tb, o.sl), B = part(o.x, o.ta, mid, o.sl), at = OUT.indexOf(o); OUT.splice(at, 1, A, B); D.pcs++; lv--; Q.unshift({ o: A, pg: 1 }, { o: B, pg: 1 }); return pump(); }
          if (o.whole && o.can && j.tr >= 2) { o.pages = 0; o.ok = 1; o.x.N = -1; D.mode = "days"; SL.push(new Slicer(o.x, 0)); lv--; flush(); return pump(); } var cut = [10000, 4000, 1500, 500].filter(function (x) { return x < sz; })[0]; if (cut) { o.sz = cut; D.R = Math.min(D.R, cut); } }
        if (o.re && j.tr >= 2) { o.B = o.was; o.was = null; o.rows = o.wr; D.got += o.rows; D.dup++; o.pages = Object.keys(o.B).length; o.ok = 1; lv--; flush(); return pump(); }
        if (j.tr < 7 && !D.out) { if (/http 5|timeout/.test(m) && D.C > 3) { D.C--; bestC = Math.min(bestC, D.C); rest = 5; } return setTimeout(function () { lv--; Q.unshift(j); pump(); }, 700 * j.tr); }
        lv--; if (pg === 1) { o.n = 0; o.pages = 0; lost(o, 1); o.ok = 1; if (!good && !Q.length && !SL.some(function (s) { return s.more(); }) && !lv) { D.err = "The portal didn't answer (" + m + "). Please try again in a minute"; ended = 1; return; } } else { lost(o, pg); o.B[pg] = []; if (--o.left <= 0) { o.U = null; closeP(o); } } flush(); pump();
      });
    };
    // a list of IMEIs: 2,000 at a time; the first answer shows whether the portal really searched for them
    if (ims.length) {
      D.mode = "imei"; var ways = D.K.ways, IS = new Set(ims.map(Number)), wi = 0, CH = /^get$/i.test(ways[0].m || "") ? 80 : 2000, known = null;
      var build = function (w, Lx) { var q = Object.assign({}, w.q); q[w.k] = w.pre + Lx.join(w.sep) + w.post; return q; }, start = function (w) { X.forEach(function (x) { x.N = -1; for (var i = 0; i < ims.length; i += CH) { var q = build(w, ims.slice(i, i + CH)); Object.keys(x.q).forEach(function (k) { if (k !== w.k && String(x.q[k]) !== String(D.api.q[k])) q[k] = x.q[k]; }); var o = piece(q, { url: w.url, m: w.m, nm: "IMEIs " + (i + 1) + " to " + Math.min(ims.length, i + CH), x: x }); OUT.push(o); Q.push({ o: o, pg: 1 }); } }); D.pcs = Q.length; pump(); };
      var test = async function () {   // two IMEIs that surely stand in the report: does a way bring exactly them?
        D.say = "Checking how the portal searches for IMEIs…"; var t, O, ex = [], i, r; try { t = await ask({ q: D.api.q }, 1, 15); prep(t); O = JSON.parse(t); ex = (O.rows || O.data || []).map(function (z) { return String(z[plan.im]); }).filter(function (z) { return /^\d{15}$/.test(z); }).slice(0, 3); } catch (e) { }
        for (i = 0; i < ways.length; i++) { try { t = await ask({ q: build(ways[i], ims.length > 1 ? ims.slice(0, 200) : ims), url: ways[i].url, m: ways[i].m }, 1, 1000); O = JSON.parse(t); r = O.rows || O.data || []; if (!plan && r.length) prep(t); if (r.length && r.every(function (z) { return IS.has(+z[plan.im]) || IS.has(+z[plan.im2]); })) return i; if (ex.length) { t = await ask({ q: build(ways[i], ex), url: ways[i].url, m: ways[i].m }, 1, 50); O = JSON.parse(t); r = O.rows || O.data || []; if (r.length >= ex.length && r.length <= ex.length * 2 && ex.every(function (z) { return r.some(function (y) { return String(y[plan.im]) === z || String(y[plan.im2]) === z; }); })) return i; } } catch (e) { } } return ex.length ? -1 : 0;
      };
      test().then(function (i) { D.say = ""; if (i < 0) { D.err = "The portal didn't search for a list of IMEIs. Please read the report by Registration Date instead: the BI tools then find the IMEIs in it"; ended = 1; return; } start(ways[i]); }); return;
    }
    var K = D.K, can = !!(K.a && K.b), days = can ? (Date.parse(K.to + "T00:00:00Z") - Date.parse(K.from + "T00:00:00Z")) / 864e5 + 1 : 0, wide = can && ((days >= 8 && !(S.f.fin1 || S.f.finance || []).length && !(S.f.company || []).length) || days >= 100);
    D.say = "The portal counts the rows…"; var sy = setInterval(function () { if (D.got || D.end || D.err) { D.say = ""; clearInterval(sy); } }, 300);
    X.forEach(function (x) { x.N = -1; if (wide) { D.mode = "days"; SL.push(new Slicer(x, 0)); Q.push({ o: piece(x.q, { cnt: 1, x: x }), pg: 1 }); } else { var o = piece(x.q, { whole: 1, can: can && days >= 2, x: x, nm: x.nm }); OUT.push(o); D.pcs++; Q.push({ o: o, pg: 1 }); } }); pump();
  }
  async function regRows(D) {   // without the packed way (an old app): at most 50,000 plain rows
    var L = D.raw || [], i, k, r; D.raw = null; for (i = 0; i < L.length && D.rows.length < 50000; i++) { var u = L[i].u, z = u[3] === 49, gun = async function (b) { return z ? new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()) : b; }, TD = new TextDecoder(), hl = new DataView(u.buffer, u.byteOffset).getUint32(4, true), H = JSON.parse(TD.decode(await gun(u.subarray(8, 8 + hl)))), x = 8 + hl, C = [], R = [], T = regCore(LOGX).ttx;
      var un = function (b, w) { var n = b.length / w | 0, o = new Uint8Array(n * w), a = 0, p, q; for (p = 0; p < w; p++) for (q = p; q < n * w; q += w) o[q] = b[a++]; return o; };
      for (k = 0; k < H.c.length; k++) { var c = H.c[k], b = c.z ? await gun(u.subarray(x, x + c.z)) : null, a; x += c.z || 0; if (c.t === "C") C.push((function (v) { return function () { return v; }; })(c.v || "")); else if (c.t === "D") { var l = new DataView(b.buffer, b.byteOffset).getUint32(0, true), d = JSON.parse(TD.decode(b.subarray(4, 4 + l))), pd = (4 - (4 + l) % 4) % 4, bb = b.subarray(4 + l + pd); a = c.b > 1 ? un(bb, c.b) : bb.slice(); a = c.b === 1 ? a : c.b === 2 ? new Uint16Array(a.buffer, 0, a.length / 2) : new Uint32Array(a.buffer, 0, a.length / 4); C.push((function (d, a) { return function (j) { return d[a[j]]; }; })(d, a)); } else if (c.t === "N") { a = new Float64Array(un(b, 8).buffer); C.push((function (a) { return function (j) { return a[j] === a[j] ? String(a[j]) : ""; }; })(a)); } else if (c.t === "T") { a = new Int32Array(un(b, 4).buffer); C.push((function (a, f) { return function (j) { return T(a[j], f === 2); }; })(a, c.f)); } else { a = TD.decode(b).split("\n"); C.push((function (a) { return function (j) { return a[j]; }; })(a)); } }
      for (r = 0; r < H.n && D.rows.length < 50000; r++) D.rows.push(C.map(function (g) { return g(r); })); } if (D.got > D.rows.length) D.trunc = 1;
  }
  // the service can't be found at all: the pages of the screen, one after the other (small reports)
  async function regScreen(fd, G, S, notes) {
    var D = { t0: Date.now(), got: 0, T: 0, T0: 0, heads: colsOf(G), notes: notes.concat("read from the screen, page by page"), rows: [], api: { how: "screen" }, K: {}, lack: [], on: 1, R: 0, C: 1, mode: "screen" }, wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); }, seen = {}, sig = "", i, j, R; await wait(1500); for (i = 0; i < 300 && busy(); i++) await wait(500); R = screenRows(fd); if (!R.rows.length) return false; regPk(S.id); W.__biRegD = D; if (!D.heads.length) D.heads = R.heads;
    (async function () { for (i = 0; i < 400 && !D.stop; i++) { for (j = 0; j < 240 && busy(); j++) await wait(300); D.T = D.T0 = Math.max(0, totalOf(fd)); if (pageSig(fd) === sig) { await wait(400); if (pageSig(fd) === sig) break; } sig = pageSig(fd); screenRows(fd).rows.forEach(function (r) { var k = JSON.stringify(r); if (seen[k]) return; seen[k] = 1; D.rows.push(D.heads.map(function (h) { return r[h.f] == null ? "" : r[h.f]; })); }); D.got = D.rows.length; var nb = nextBtn(fd); if (!nb) break; tap(nb); await wait(500); } if (S.pack && D.rows.length) for (i = 0; i < D.rows.length; i += 20000) { var p = D.rows.slice(i, i + 20000); regPush(W.__biRegPk, [{ u: await pkBlock(p, D.heads.length), n: p.length }]); } D.t1 = Date.now(); D.end = 1; })(); return true;
  }
