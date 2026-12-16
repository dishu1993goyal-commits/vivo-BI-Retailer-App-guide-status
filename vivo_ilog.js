/* vivo BI · 📜 API logs from the old IMEI Query System (in-transfer.vivo.xyz → Imeis Query → Imei Opera Logs).
   Runs inside the portal page. On the login page it fills the user ID + password saved on this phone (if any) — the captcha is
   always typed by the person. Then: Imeis Query → Imei Opera Logs → fills username · operatemethod · createdtime (from–to) · imei
   exactly like the person would → Search → reads EVERY page of the result (straight from the portal's own list service when it
   can, else page by page from the screen). It only reads: nothing is changed, unblocked, uploaded or exported.
   Called about once a second: window.__biIlogRun(job), job = { id, mode: "ilog", f: { username, method, from, to, imeis: [] }, max }
   Returns JSON { s: login|run|you|done|err|stopped, msg, pct, heads, rows, total, trunc } */
(function () {
  var W = window, KEY = "__biilog";
  function docs() { var L = [document]; (function walk(w) { for (var i = 0; i < w.frames.length; i++) { try { var d = w.frames[i].document; if (d && d.body) { L.push(d); walk(w.frames[i]); } } catch (e) { } } })(W); return L; }
  function vis(e) { try { var r = e.getBoundingClientRect(); if (!(r.width > 0 && r.height > 0)) return false; var s = (e.ownerDocument.defaultView || W).getComputedStyle(e); return s.visibility !== "hidden" && s.display !== "none"; } catch (x) { return false; } }
  function txt(e) { return String((e && (e.innerText || e.textContent || e.value)) || "").replace(/\s+/g, " ").trim(); }
  function tap(e) { try { e.scrollIntoView({ block: "center" }); } catch (x) { } ["mousedown", "mouseup"].forEach(function (t) { try { e.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: e.ownerDocument.defaultView })); } catch (x) { } }); try { e.click(); } catch (x) { } }
  function setv(el, v) { var w = el.ownerDocument.defaultView || W, P = el.tagName === "TEXTAREA" ? w.HTMLTextAreaElement.prototype : el.tagName === "SELECT" ? w.HTMLSelectElement.prototype : w.HTMLInputElement.prototype; try { Object.getOwnPropertyDescriptor(P, "value").set.call(el, v); } catch (x) { el.value = v; } el.dispatchEvent(new w.Event("input", { bubbles: true })); el.dispatchEvent(new w.Event("change", { bubbles: true })); }
  function find(re, root) { var best = null; (root ? [root] : docs()).forEach(function (d) { [].forEach.call(d.querySelectorAll("a,span,div,li,button,td,label,b"), function (e) { var t = txt(e); if (t.length < 40 && re.test(t) && vis(e) && (!best || best.contains(e))) best = e; }); }); return best; }
  function load() { try { return JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch (e) { return null; } }
  function save(S) { try { sessionStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }
  function out(o) { return JSON.stringify(o); }
  function busy() { return docs().some(function (d) { return [].some.call(d.querySelectorAll(".datagrid-mask,.datagrid-mask-msg,.panel-loading,.loading"), vis); }); }
  var CAP = 4500000, ROWMAX = 1e9;   // normal: ~4.5 MB in one piece. Big reads (new app / helper): up to 50,000 rows, handed back in parts
  // 📦 big reads: the app pulls the rows in parts (each ~2 MB), so up to 50,000 rows come back safely
  function bigOn(job) { return !!(job && job.big); }
  function outDone(M, job) {
    if (!(job && job.parts) || !M || !M.rows || M.rows.length < 1500) return out(M);
    var P = W.__biLogParts, cur = [], sz = 0;
    if (!P || P.id !== M.id) { P = W.__biLogParts = { id: M.id, L: [] }; M.rows.forEach(function (r) { var j = JSON.stringify(r); if (sz + j.length > 2000000 && cur.length) { P.L.push(cur); cur = []; sz = 0; } cur.push(r); sz += j.length + 1; }); if (cur.length) P.L.push(cur); }
    var h = {}; for (var k in M) if (k !== "rows") h[k] = M[k]; h.rows = []; h.n = M.rows.length; h.parts = P.L.length; return out(h);
  }
  W.__biLogPart = function (i) { var P = W.__biLogParts; return P && P.L[i] ? JSON.stringify(P.L[i]) : ""; };


  // ---------- login: user ID + password saved on this phone are filled in; the captcha is always the person's ----------
  function loginPage(job) {
    var pw = null; docs().forEach(function (d) { if (!pw) pw = [].filter.call(d.querySelectorAll("input[type=password]"), vis)[0] || null; });
    if (!pw) return null;
    var d = pw.ownerDocument, ins = [].filter.call(d.querySelectorAll("input"), function (i) { return vis(i) && /^(text|email|tel|number|)$/i.test(i.type || "") && !i.readOnly && !i.disabled; });
    var us = ins.filter(function (i) { return i.compareDocumentPosition(pw) & 4; }); us = us[us.length - 1] || null;
    var f = job && job.fill;
    if (f && f.p && !pw.value) { if (us && f.u && !us.value) setv(us, f.u); setv(pw, f.p); }
    return { s: "login", u: us ? us.value : "", p: pw.value, cap: true };
  }
  // ---------- the search form (Imei Opera Logs tab): its label cells → the field next to them ----------
  function formDoc() { var hit = null; docs().forEach(function (d) { if (hit) return; var l = [].filter.call(d.querySelectorAll("td,th,label,span"), function (e) { return vis(e) && /^operatemethod\s*[:：]?$/i.test(txt(e)); })[0]; if (l) hit = d; }); return hit; }
  function cellOf(d, re) {   // the cell right after the label (EasyUI forms are tables: label td · field td)
    var l = [].filter.call(d.querySelectorAll("td,th,label,span"), function (e) { return vis(e) && re.test(txt(e)) && !e.querySelector("input,textarea,select"); })[0];
    if (!l) return null; var c = l.closest("td,th") || l, n = c.nextElementSibling;
    while (n && !n.querySelector("input,textarea,select")) n = n.nextElementSibling;
    return n || (c.parentElement && c.parentElement.querySelector("input,textarea,select") ? c.parentElement : null);
  }
  function setField(cell, v, kind) {   // EasyUI keeps its own copy of the value: use its own setValue when it is there
    if (!cell) return false;
    var w = cell.ownerDocument.defaultView || W, jq = w.jQuery || w.$, ok = false;
    var orig = [].filter.call(cell.querySelectorAll("input,select,textarea"), function (e) { return /(combobox|combo|datebox|datetimebox|textbox|numberbox)-f/.test(e.className); });
    orig.forEach(function (o, i) {
      var val = Array.isArray(v) ? v[i] : v; if (val == null) return;
      try {
        if (!jq) throw 0;
        if (/combobox-f/.test(o.className)) { var data = []; try { data = jq(o).combobox("getData") || []; } catch (x) { } var opt = jq(o).combobox("options") || {}, vf = opt.valueField || "value", tf = opt.textField || "text"; var m = data.filter(function (r) { return String(r[tf]).toLowerCase() === String(val).toLowerCase() || String(r[vf]).toLowerCase() === String(val).toLowerCase(); })[0]; jq(o).combobox("setValue", m ? m[vf] : val); }
        else if (/datetimebox-f/.test(o.className)) jq(o).datetimebox("setValue", val);
        else if (/datebox-f/.test(o.className)) jq(o).datebox("setValue", val);
        else if (/numberbox-f/.test(o.className)) jq(o).numberbox("setValue", val);
        else if (/combo-f/.test(o.className)) jq(o).combo("setValue", val).combo("setText", val);
        else jq(o).textbox("setValue", val);
        ok = true;
      } catch (x) { }
    });
    if (ok) return true;
    var plain = [].filter.call(cell.querySelectorAll("textarea,select,input:not([type=hidden]):not([type=file]):not([type=button])"), vis);   // ordinary fields
    plain.forEach(function (e, i) { var val = Array.isArray(v) ? v[i] : v; if (val == null) return; if (e.tagName === "SELECT") { var o = [].filter.call(e.options, function (x) { return x.text.toLowerCase() === String(val).toLowerCase() || x.value === val; })[0]; if (o) setv(e, o.value); } else setv(e, val); ok = true; });
    return ok;
  }
  // ---------- reading: the portal's own list service (all rows at once) or the screen, page by page ----------
  function gridEl(d) { var w = d.defaultView, jq = w && (w.jQuery || w.$); if (!jq) return null; var g = [].filter.call(d.querySelectorAll("table.datagrid-f"), function () { return true; })[0]; return g ? { g: g, jq: jq } : null; }
  function colsOf(G) { var heads = []; try { var o = G.jq(G.g).datagrid("options"); [].concat(o.frozenColumns || [], o.columns || []).forEach(function (row) { (row || []).forEach(function (c) { if (c && c.field && !c.checkbox && !c.hidden) heads.push({ f: c.field, t: String(c.title || c.field).replace(/<[^>]+>/g, "") }); }); }); } catch (e) { } return heads; }
  function screenRows(d) {   // the visible page: EasyUI splits columns over two views, joined by row index
    var heads = [], by = {};
    [].forEach.call(d.querySelectorAll(".datagrid-header td[field]"), function (td) { var f = td.getAttribute("field"), t = txt(td); if (f && t && !/ck|checkbox/i.test(f) && !heads.some(function (h) { return h.f === f; })) heads.push({ f: f, t: t }); });
    [].forEach.call(d.querySelectorAll(".datagrid-body td[field]"), function (td) { var tr = td.closest("tr"), i = tr && tr.getAttribute("datagrid-row-index"); if (i == null) return; var f = td.getAttribute("field"), cell = td.querySelector(".datagrid-cell") || td; (by[i] = by[i] || {})[f] = cell.getAttribute("title") || txt(cell); });
    return { heads: heads, rows: Object.keys(by).sort(function (a, b) { return a - b; }).map(function (i) { return by[i]; }) };
  }
  function nextBtn(d) { var n = null; [].forEach.call(d.querySelectorAll(".pagination-next"), function (e) { var a = e.closest("a,.l-btn") || e; if (vis(a)) n = a; }); if (!n || /disabled/.test(n.className) || n.closest(".l-btn-disabled")) return null; return n; }
  function pageSig(d) { var i = d.querySelector(".pagination-num"), x = d.querySelector(".pagination-info"); return (i ? i.value : "") + "|" + (x ? txt(x) : ""); }
  function totalOf(d) { var n = -1; [].forEach.call(d.querySelectorAll(".pagination-info"), function (x) { var m = txt(x).match(/of\s+([\d,]+)/i) || txt(x).match(/([\d,]+)\s*(items|records|条)/i); if (m) n = +m[1].replace(/,/g, ""); }); return n; }
  function tips() { var hit = null; docs().forEach(function (d) { [].forEach.call(d.querySelectorAll(".messager-window,.window"), function (w) { if (hit || !vis(w)) return; var b = w.querySelector(".messager-body"); if (!b) return; var ok = [].filter.call(w.querySelectorAll("a,button,span.l-btn-text"), function (e) { return vis(e) && /^(ok|确定)$/i.test(txt(e)); })[0]; hit = { text: txt(b), ok: ok }; }); }); if (hit && hit.ok) tap(hit.ok.closest("a,button") || hit.ok); return hit; }
  function cut(v) { v = v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v); return v.length > 2000 ? v.slice(0, 2000) + "…" : v; }

  W.__biIlogRun = function (job) {
    try {
      CAP = bigOn(job) ? 45000000 : 4500000; ROWMAX = bigOn(job) ? 50000 : 1e9;
      var M = W.__biIlogDone; if (M && (!job || !job.mode || job.id === M.id)) return outDone(M, job);   // finished: the full answer stays in this window
      var S = load();
      if (job && job.mode === "ilog" && (!S || S.id !== job.id)) { S = { id: job.id, f: job.f || {}, max: Math.max(1, Math.min(400, job.max || 200)), st: "nav", tick: 0, t0: 0, tries: 0 }; save(S); W.__biIlogData = null; }
      if (!S) return out({ s: "err", msg: "No job" });
      if (S.done) return outDone(S.done, job);
      var D = W.__biIlogData || (W.__biIlogData = { heads: [], rows: [], seen: {}, size: 0, trunc: false, fetching: false, err: "" });
      var fin = function (s, msg) {
        var heads = D.heads.map(function (h) { return h.t; }), rows = D.rows.map(function (r) { return D.heads.map(function (h) { return cut(r[h.f]); }); });
        S.done = { s: s, mode: "ilog", id: S.id, msg: msg, heads: heads, rows: rows, total: D.total || rows.length, trunc: D.trunc, f: S.f }; W.__biIlogDone = S.done;
        try { sessionStorage.setItem(KEY, JSON.stringify({ id: S.id, done: { s: s, mode: "ilog", id: S.id, msg: msg + " (open the tool again to see them)", heads: [], rows: [] } })); } catch (e) { }
        return outDone(S.done, job);
      };
      if (job && job.stop) return fin("stopped", "Stopped — " + D.rows.length + " log rows read");
      var lg = loginPage(job); if (lg) return out(lg);
      S.tick++; save(S);
      var since = function () { return S.tick - S.t0; }, step = function (st) { S.st = st; S.t0 = S.tick; save(S); };
      if (S.tick > 900) return fin(D.rows.length ? "done" : "err", D.rows.length ? "Read " + D.rows.length + " rows (time limit)" : "The portal took too long");
      var fd = formDoc();
      if (S.st === "nav") {   // Imeis Query → Imei Opera Logs
        if (fd) { step("fill"); return out({ s: "run", pct: 10, msg: "Imei Opera Logs open" }); }
        var lk = find(/^imei\s*opera\s*logs?$/i);
        if (lk && since() % 4 === 0) { tap(lk.closest("a,li,div") || lk); return out({ s: "run", pct: 6, msg: "Opening Imei Opera Logs…" }); }
        var grp = find(/^imeis?\s*query$/i); if (grp && !lk && since() % 4 === 1) tap(grp);
        if (since() > 45) return fin("err", "Couldn't find Imeis Query → Imei Opera Logs on the portal (does this login have it?)");
        return out({ s: "run", pct: 4, msg: "Opening Imeis Query…" });
      }
      if (!fd) { if (since() > 30) return fin("err", "The Imei Opera Logs page closed"); return out({ s: "run", pct: 12, msg: "Waiting for Imei Opera Logs…" }); }
      if (S.st === "fill") {
        if (busy()) return out({ s: "run", pct: 12, msg: "Loading…" });
        var f = S.f, notes = [];
        if (!setField(cellOf(fd, /^user\s*name\s*[:：]?$/i), f.username || "") && f.username) notes.push("username");
        if (!setField(cellOf(fd, /^operate\s*method\s*[:：]?$/i), f.method || "") && f.method) notes.push("operatemethod");
        if ((f.from || f.to) && !setField(cellOf(fd, /^created\s*time\s*[:：]?$/i), [f.from || "", f.to || ""])) notes.push("createdtime");
        if (!setField(cellOf(fd, /^imei\s*[:：]?$/i), (f.imeis || []).join(",")) && (f.imeis || []).length) notes.push("imei");
        S.notes = notes; step("search");
        return out({ s: "run", pct: 18, msg: "Filters typed" + (notes.length ? " (couldn't type: " + notes.join(", ") + " — those are filtered in the BI app instead)" : "") });
      }
      if (S.st === "search") {
        var sb = [].filter.call(fd.querySelectorAll("a,button,span"), function (e) { return vis(e) && /^search$/i.test(txt(e)); })[0];
        if (!sb) { if (since() > 10) return fin("err", "No Search button on Imei Opera Logs"); return out({ s: "run", pct: 20, msg: "Looking for Search…" }); }
        tap(sb.closest("a,button") || sb); step("wait"); return out({ s: "run", pct: 24, msg: "Searching…" });
      }
      if (S.st === "wait") {
        var tp = tips(); if (tp && tp.text) { S.tip = tp.text; save(S); }
        if (since() < 2 || busy()) { if (since() > 90) return fin("err", "The portal didn't answer the search"); return out({ s: "run", pct: 28, msg: "Searching…" }); }
        D.total = totalOf(fd); step("fetch");
      }
      if (S.st === "fetch") {   // the list service the grid itself uses: same filters, big pages
        var G = gridEl(fd);
        if (!G || D.err === "noapi") { step("screen"); return out({ s: "run", pct: 32, msg: "Reading the screen page by page…" }); }
        if (!D.fetching && !D.api) {
          var o = {}; try { o = G.jq(G.g).datagrid("options"); } catch (e) { }
          if (!o.url) { D.err = "noapi"; return out({ s: "run", pct: 30, msg: "Reading the screen…" }); }
          D.heads = colsOf(G); D.api = { url: o.url, method: (o.method || "post").toUpperCase(), q: Object.assign({}, o.queryParams || {}), sort: o.sortName, order: o.sortOrder }; D.page = 1; D.size = 500;
        }
        if (!D.fetching && !D.fast) {   // ⚡ page 1 tells the total and the real page size, then the rest go 6 at a time
          D.fast = 1; D.fetching = true;
          var ask = function (pg, sz) { var data = Object.assign({}, D.api.q, { page: pg, rows: sz }); if (D.api.sort) { data.sort = D.api.sort; data.order = D.api.order; } return new Promise(function (res, rej) { G.jq.ajax({ url: D.api.url, type: D.api.method, data: data, dataType: "json", timeout: 90000 }).done(function (r) { res(r); }).fail(function () { rej(); }); }); };
          var listOf = function (r) { return Array.isArray(r) ? r : (r && (r.rows || r.data || r.list)) || []; };
          var slim = function (L) { if (ROWMAX < 1e9) L.forEach(function (o) { if (o && typeof o === "object") for (var k in o) { var v = o[k]; if (v != null && typeof v === "object") v = JSON.stringify(v); if (typeof v === "string" && v.length > 2000) o[k] = v.slice(0, 2000) + "…"; } }); return L; };
          var addHeads = function (L) { if (!D.heads.length && L[0]) D.heads = Object.keys(L[0]).map(function (k) { return { f: k, t: k }; }); if (L[0]) Object.keys(L[0]).forEach(function (k) { if (!D.heads.some(function (h) { return h.f === k; }) && /resp|result|return|status|msg|error|code/i.test(k)) D.heads.push({ f: k, t: k }); }); };
          var SZ = 2000, pages = {};
          ask(1, SZ).then(function (r) {
            var L = slim(listOf(r)); if (r && r.total != null) D.total = +r.total; addHeads(L);
            if (!L.length) { D.err = "noapi"; D.fetching = false; return; }
            if (L.length < SZ && D.total > L.length) SZ = L.length;   // the portal caps the page size
            pages[1] = L; D.got = L.length;
            var N = D.total > 0 ? Math.min(Math.ceil(D.total / SZ), S.max * 10) : 1, next = 2, live = 0, size = JSON.stringify(L).length;
            var finish = function () { var all = []; for (var q = 1; q <= N; q++) if (pages[q]) all = all.concat(pages[q]); all.forEach(function (row) { var j = JSON.stringify(row); D.size2 = (D.size2 || 0) + j.length; if (D.size2 > CAP || D.rows.length >= ROWMAX) { D.trunc = true; return; } D.rows.push(row); }); D.fetching = false; D.allDone = true; };
            var pump = function () {
              while (live < 6 && next <= N && !D.trunc) {
                (function (pg) { live++; var tries = 0, go = function () { ask(pg, SZ).then(function (r2) { var L2 = slim(listOf(r2)); addHeads(L2); pages[pg] = L2; D.got += L2.length; size += JSON.stringify(L2).length; if (size > CAP * 1.2 || D.got >= ROWMAX) { D.trunc = true; next = N + 1; } live--; pump(); }, function () { if (++tries < 3) return setTimeout(go, 800 * tries); D.miss = (D.miss || 0) + 1; live--; pump(); }); }; go(); })(next++);
              }
              if (!live && (next > N || D.trunc)) finish();
            };
            pump();
          }, function () { D.err = "noapi"; D.fetching = false; });
        }
        if (D.allDone) return fin("done", "⚡ Read " + D.rows.length + (D.total > 0 ? " of " + D.total : "") + " log rows" + (D.miss ? " (" + D.miss + " pages didn't answer)" : "") + (D.trunc ? " (stopped at the limit of " + (ROWMAX < 1e9 ? "50,000 rows" : "the size") + " — narrow the dates)" : ""));
        if (D.fast) return out({ s: "run", pct: Math.min(95, 35 + Math.round(60 * (D.got || 0) / Math.max(1, D.total || 1))), msg: "⚡ Reading logs… " + (D.got || 0) + (D.total > 0 ? " of " + D.total : "") + " rows" });
        return out({ s: "run", pct: Math.min(95, 35 + Math.round(60 * D.rows.length / Math.max(1, D.total || D.rows.length + 500))), msg: "Reading logs… " + D.rows.length + (D.total > 0 ? " of " + D.total : "") + " rows" });
      }
      if (S.st === "screen") {   // fallback: screen by screen with the pager
        if (busy()) return out({ s: "run", pct: 40, msg: "Loading the page…" });
        var sig = pageSig(fd);
        if (sig !== S.sig) {
          var R = screenRows(fd); if (!D.heads.length) D.heads = R.heads;
          R.rows.forEach(function (r) { var k = JSON.stringify(r); if (D.seen[k]) return; D.seen[k] = 1; D.size2 = (D.size2 || 0) + k.length; if (D.size2 > CAP || D.rows.length >= ROWMAX) { D.trunc = true; return; } D.rows.push(r); });
          S.sig = sig; S.pages = (S.pages || 0) + 1; save(S);
          var nb = nextBtn(fd); if (!nb || S.pages >= S.max || D.trunc) return fin("done", "Read " + D.rows.length + " log rows from " + S.pages + " page(s)");
          tap(nb); S.t0 = S.tick; save(S);
        }
        if (since() > 40) return fin("done", "Read " + D.rows.length + " log rows (the next page didn't open)");
        return out({ s: "run", pct: Math.min(95, 40 + S.pages), msg: "Reading page " + (S.pages + 1) + "… " + D.rows.length + " rows" });
      }
      return out({ s: "run", pct: 50, msg: "Working…" });
    } catch (e) { return out({ s: "run", msg: "…" + String(e && e.message || e).slice(0, 80) }); }
  };
})();
