  // ================= ☑ lists of vWork's filters: open, search, tick (tools/robots/sel.js — put into vivo_evd.js by tools/pages/build.py; vivo_inv.js takes it from there) =================
  function flo(e) { var s; try { s = (e.ownerDocument.defaultView || W).getComputedStyle(e).position; } catch (x) { return false; } return s === "absolute" || s === "fixed"; }
  function floats() { var L = []; docs().forEach(function (d) { [].forEach.call(d.querySelectorAll("body > *,body > * > *,[class*=pop],[class*=dropdown],[class*=overlay],[class*=trigger],[class*=picker],[class*=panel],[class*=select],[class*=menu],[role=listbox],[role=tree],[role=dialog]"), function (e) { if (L.indexOf(e) < 0 && vis(e) && flo(e)) L.push(e); }); }); return L; }
  async function openBox(E, b, need) {   // presses a filter box until its list (or calendar) is open → the floating frame
    var was = floats(), B = b.getBoundingClientRect(), t = selTarget(b), S = [["mouse", t], ["touch", t], ["self", b], ["click", t]], k, see = function () {
      var N = floats().filter(function (e) { if (was.indexOf(e) >= 0 || e.contains(b)) return false; var r = e.getBoundingClientRect(); return r.width > 60 && r.height > 24 && r.left < B.right + 420 && r.right > B.left - 420 && !/toast|message|notif|tooltip/i.test(String(e.className)); }); N = N.filter(function (e) { return !N.some(function (o) { return o !== e && o.contains(e); }); }); if (need) N = N.filter(need); return N.sort(function (x, y) { var q = function (e) { var r = e.getBoundingClientRect(); return Math.abs(r.left - B.left) + Math.min(Math.abs(r.top - B.bottom), Math.abs(r.bottom - B.top)) * 2; }; return q(x) - q(y); })[0] || null;
    }, p;
    for (k = 0; k < S.length; k++) { if (S[k][0] === "click") clickEv(S[k][1]); else pressIt(S[k][1], S[k][0]); p = await until(see, k ? 500 : 750, 40); if (p) { await until(function () { return rowsOf(p).length || p.querySelector("input"); }, 900, 40); return p; } }
    for (k = 0; k < 2; k++) if (await realTap(t)) { p = await until(see, 1500, 40); if (p) return p; } return null;
  }
  async function closeBox(p, b) { if (!p || !p.isConnected || !vis(p)) return; esc0(); if (!(await until(function () { return !p.isConnected || !vis(p); }, 160, 30))) { var l = labRect(/^category$/i) || labRect(/^remarks?$/i) || labRect(/^validation\s*period$/i); pressIt(l ? l.el : D0.body); if (!(await until(function () { return !p.isConnected || !vis(p); }, 300, 30))) { pressIt(selTarget(b)); await until(function () { return !p.isConnected || !vis(p); }, 300, 30); } } }
  var NOOPT = /contains\s*subordinates|^include\s*subor|^does\s*not\s*inclu|^(confirm|cancel|ok|reset|clear|select\s*all(\s*[(（].*)?|all|no\s*data|loading.*|only\s*enabled|demo\s*phone\s*included|暂无.*|确定|取消|\d+\s*\/\s*\d+)$/i;
  function rowsOf(p) {   // the entries of an open list: [{ t, el, cb, on, dis }]
    var L = [], seen = [], tw = p.ownerDocument.createTreeWalker(p, 4, null), n;
    while ((n = tw.nextNode())) {
      var s = String(n.nodeValue || "").replace(/\s+/g, " ").trim(), e = n.parentElement; if (!s || s.length > 160 || !e || !/[0-9A-Za-z\u00c0-\u024f\u0900-\u0dff\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af]/.test(s) || /^(STYLE|SCRIPT)$/.test(e.tagName)) continue;
      var r = e.closest("li,label,[role=option],[role=treeitem],[class*=option],[class*=tree-node],[class*=treenode],[class*=node],[class*=item]"); if (!r || !p.contains(r) || r === p || r.getBoundingClientRect().height > 64) r = e.parentElement && e.parentElement !== p && e.parentElement.getBoundingClientRect().height < 48 ? e.parentElement : e; if (seen.indexOf(r) >= 0) { var o = L[seen.indexOf(r)]; if (o.t.indexOf(s) < 0) o.t += " " + s; continue; } if (!vis(r)) continue;
      seen.push(r); var ti = r.getAttribute("title") || e.getAttribute("title") || "", cb = r.querySelector("input[type=checkbox],input[type=radio]") || r.querySelector("[class*=checkbox]") || null; L.push({ t: ti.length > s.length ? ti.trim() : s, el: r, cb: cb, tx: e });
    }
    L.forEach(function (x) { var c = x.cb, k = cls(x.el) + " " + (c ? cls(c) + " " + (c.parentElement ? cls(c.parentElement) : "") : ""); x.on = !!((c && c.checked) || x.el.getAttribute("aria-selected") === "true" || x.el.getAttribute("aria-checked") === "true" || (c && c.getAttribute && c.getAttribute("aria-checked") === "true") || /(^|[\s_-])(checked|selected|is-active)([\s_-]|$)/i.test(k)); x.dis = /disabled/i.test(k) || x.el.getAttribute("aria-disabled") === "true"; });
    return L;
  }
  function rowFor(p, lab) { var L = rowsOf(p).filter(function (x) { return !x.dis; }), w = nrm(lab), k = lab.replace(/\s+/g, " ").trim().toLowerCase(); return L.filter(function (x) { return x.t.toLowerCase() === k; })[0] || L.filter(function (x) { return nrm(x.t) === w && w; })[0] || L.filter(function (x) { return /(…|\.\.\.)$/.test(x.t) && w.indexOf(nrm(x.t.replace(/(…|\.\.\.)$/, ""))) === 0; })[0] || null; }
  function seekIn(p, b) { return [].filter.call(p.querySelectorAll("input"), function (i) { return vis(i) && !i.readOnly && !i.disabled && !/^(checkbox|radio|hidden)$/.test(i.type); })[0] || [].filter.call(b.querySelectorAll("input"), function (i) { return vis(i) && !i.readOnly && !i.disabled && !/^(checkbox|radio|hidden)$/.test(i.type); })[0] || null; }
  async function readShown(p, m) {   // every entry of an open list, scrolled through (m = how many there are, when the list says so)
    var seen = {}, out = [], sb = scrollBox(p), q, add = function () { rowsOf(p).forEach(function (x) { if (!NOOPT.test(x.t) && !seen[x.t]) { seen[x.t] = 1; out.push(x.t); } }); }; if (sb && sb.scrollTop) { sb.scrollTop = 0; await sleep(120); sb = scrollBox(p); } add();
    for (q = 0; sb && q < 160 && !(m && out.length >= m); q++) { var y = sb.scrollTop; sb.scrollTop += Math.max(60, sb.clientHeight * 0.85); await sleep(q % 6 === 5 ? 240 : 80); add(); if (sb.scrollTop === y) break; } if (sb) sb.scrollTop = 0; return out.slice(0, 5000);
  }
  async function findRow(E, p, b, lab) {
    var r = rowFor(p, lab), sk, sb, q, words; if (r) return r; sk = seekIn(p, b); if (sk) { words = [lab, lab.slice(0, 24), lab.split(/[(（_]/)[0]].filter(function (x, i, a) { return x.trim().length > 1 && a.indexOf(x) === i; }); for (q = 0; q < words.length; q++) { setInput(sk, words[q]); if (q) enter(sk); r = await until(function () { return rowFor(p, lab); }, q ? 1400 : 2600, 60); if (r) return r; } setInput(sk, ""); await sleep(250); }
    sb = scrollBox(p); for (q = 0; sb && q < 60; q++) { r = rowFor(p, lab); if (r) return r; var y = sb.scrollTop; sb.scrollTop += Math.max(60, sb.clientHeight * 0.85); await sleep(q % 6 === 5 ? 260 : 70); if (sb.scrollTop === y && q > 3) break; } return rowFor(p, lab);
  }
  async function tickRow(p, b, r, want) {   // want = 1: ticked, 0: not ticked
    var lab = r.t, now = function () { if (!p.isConnected || !vis(p)) return { gone: 1 }; var x = rowFor(p, lab); return x || null; }, ok = function () { var x = now(); if (!x) return null; if (x.gone) return 1; return !!x.on === !!want ? 1 : null; }, box0 = boxText(b), S = [], k, bx = function () { return boxText(b) !== box0 && !!want && nrm(boxText(b)).indexOf(nrm(lab).slice(0, 18)) >= 0 ? 1 : null; };
    if (!!r.on === !!want) return true; if (r.cb && vis(r.cb)) S.push(["mouse", r.cb]); S.push(["mouse", r.tx || r.el], ["touch", r.cb && vis(r.cb) ? r.cb : r.el], ["self", r.el]);
    for (k = 0; k < S.length; k++) { pressIt(S[k][1].isConnected ? S[k][1] : (rowFor(p, lab) || r).el, S[k][0]); if (await until(function () { return ok() || bx(); }, k ? 420 : 520, 35)) return true; } if (await realTap(r.cb && vis(r.cb) ? r.cb : r.el)) return !!(await until(function () { return ok() || bx(); }, 900, 40)); return false;
  }
  function okBtn(p) { return [].filter.call(p.querySelectorAll("button,[role=button],a,span"), function (e) { return vis(e) && /^(confirm|ok|sure|apply|确定|确认)$/i.test(txt(e)); })[0] || null; }
  // ---------- 📱 Select product: “X300 Ultra, X200 FE” → one model after the other, every entry of the model is ticked, as a person does it
  /*@@MDLIB@@*/
  function mdAsk(want) { var w = String(want).replace(/\s+/g, " ").trim(), v = w.replace(/^vivo\s+(?=\S)/i, ""), m = v.split(/\s*[(（_]/)[0].trim(), br = /^[^)）]*[)）]/.exec(v), L = [v, w, br ? br[0] : "", m, m.split(" ").slice(0, 2).join(" "), m.split(" ")[0]]; return L.filter(function (x, i) { return x.length > 1 && L.indexOf(x) === i; }); }   // the texts to search with, the exact one first
  function cntOf(p) { var m = /select\s*all\s*[(（]?\s*(\d+)\s*\/\s*(\d+)/i.exec(txt(p)), e; if (m) return [+m[1], +m[2]]; e = [].filter.call(p.querySelectorAll("span,div,label,em,b"), function (x) { return !x.childElementCount && /^\(?\s*\d+\s*\/\s*\d+\s*\)?$/.test(String(x.textContent || "")) && vis(x); })[0]; m = e && /(\d+)\s*\/\s*(\d+)/.exec(e.textContent); return m ? [+m[1], +m[2]] : null; }   // “Select all(3/18)” → [3, 18]
  function spinIn(p) { return [].some.call(p.querySelectorAll("[class*=spin],[class*=loading],[class*=loader]"), function (e) { return vis(e) && !/icon-hover/.test(cls(e)); }); }
  // types a text into the search box of an open list and waits for the answer to exactly this text (vWork asks its server after every key press: the list on the screen can still be the one of the text before)
  async function askList(E, p, b, text, tree) {
    var sk = seekIn(p, b), low = text.toLowerCase(), t0, sig, sig0, since = 0, R, sigOf = function () { R = rowsOf(p).filter(function (x) { return !NOOPT.test(x.t); }); return R.map(function (x) { return x.t; }).join("|") + "#" + cntOf(p); }, asked = function () { return netAll().filter(function (r) { var s = (r.b || "") + " " + r.u; return r.at >= t0 - 3 && (s + " " + dec(s)).toLowerCase().indexOf(low) >= 0; }); };
    if (!sk) return false; if (sk.value === text) { setInput(sk, ""); await sleep(60); } sig = sig0 = sigOf(); t0 = Date.now(); setInput(sk, text);
    return !!(await until(function () {
      var L = asked(), now = Date.now(), s, q = L.filter(function (r) { return r.done; }).pop(), good, chg; if (L.some(function (r) { return !r.done; })) { since = now; return null; } s = sigOf(); if (s !== sig || spinIn(p)) { sig = s; since = now; return null; } if (!since) since = now;
      chg = sig !== sig0 || !!q; good = R.length && (tree ? R.some(function (x) { return x.t.toLowerCase().indexOf(low) >= 0; }) : R.every(function (x) { return x.t.toLowerCase().indexOf(low) >= 0; }));
      return good ? now - since >= (chg ? 110 : 1100) : q ? now - q.done > 800 && now - since > 400 : now - t0 > 2000 && now - since > 900;
    }, 30000, 35));
  }
  async function tickMod(p, b, r, H) {   // ticks one entry. Whether it worked is read from vWork's own counter, else from the tick, else from the box. H.how = the way of pressing that worked before
    var n0 = (cntOf(p) || [-1])[0], b0 = boxText(b), S = [], k, i, ok = function () { if (!p.isConnected || !vis(p)) return 1; var c = cntOf(p), x; if (c && n0 >= 0) return c[0] > n0 ? 1 : null; x = rowFor(p, r.t); return (x && x.on) || boxText(b) !== b0 ? 1 : null; };
    if (r.cb && vis(r.cb)) S.push(["mouse", "cb"]); S.push(["mouse", "tx"], ["touch", "cb"], ["self", "el"], ["click", "el"]); if (H.how != null && S[H.how]) S.unshift(S.splice(H.how, 1)[0]);
    for (k = 0; k < S.length; k++) { var x = r.el.isConnected ? r : rowFor(p, r.t) || r, t = S[k][1] === "cb" && x.cb && vis(x.cb) ? x.cb : S[k][1] === "tx" ? x.tx || x.el : x.el; if (S[k][0] === "click") clickEv(t); else pressIt(t, S[k][0]); if (await until(ok, k ? 600 : 1100, 30)) { if (H.how == null) H.how = k; return true; } } return !!(await realTap(r.el)) && !!(await until(ok, 1000, 40));
  }
  async function tickEach(p, b, T, H) {   // every entry named in T, from the top of the list to its end → how many are ticked
    var sb = scrollBox(p), q, y, on = {}, i, R, r, bad = 0; if (sb && sb.scrollTop) { sb.scrollTop = 0; await sleep(120); }
    for (q = 0; q < 220 && bad < 3; q++) {
      for (i = 0; i < 60; i++) { R = rowsOf(p).filter(function (x) { return T[x.t] && !x.dis; }); R.forEach(function (x) { if (x.on) on[x.t] = 1; }); r = R.filter(function (x) { return !x.on && !on[x.t]; })[0]; if (!r) break; if (await tickMod(p, b, r, H)) { on[r.t] = 1; bad = 0; } else if (++bad > 2) break; else on[r.t] = 0; if (!p.isConnected || !vis(p)) return Object.keys(on).length; if (bad) break; }
      if (Object.keys(on).filter(function (k) { return on[k]; }).length >= Object.keys(T).length) break; sb = scrollBox(p); if (!sb) break; y = sb.scrollTop; sb.scrollTop += Math.max(40, sb.clientHeight * 0.7); await sleep(q % 6 === 5 ? 220 : 90); if (sb.scrollTop === y) break;
    } return Object.keys(on).filter(function (k) { return on[k]; }).length;
  }
  async function oneMod(E, p, b, w, H) {   // one model: searched, all its entries found, all of them ticked → { w, n: ticked, of: entries, lv, L }
    var R = { w: w, n: 0, of: 0, lv: 9, L: [] }, T = mdAsk(w), q, N = [], X = { L: [] }, c, sa, k, W1 = {}; for (q = 0; q < T.length && !X.L.length; q++) { await askList(E, p, b, T[q]); c = cntOf(p); N = await readShown(p, c ? c[1] : 0); X = mdPick(N, w); } if (!X.L.length) return R; R.lv = X.lv; R.L = X.L; R.of = X.L.length; X.L.forEach(function (x) { W1[x] = 1; });
    c = cntOf(p); sa = rowsOf(p).filter(function (x) { return /^select\s*all/i.test(x.t); })[0]; var full = X.L.length === N.length && c && c[1] === N.length;
    if (full && sa && c[0] < c[1] && N.length > 1) for (k = 0; k < 2 && c && c[0] < c[1]; k++) { pressIt(k || !sa.cb || !vis(sa.cb) ? sa.tx || sa.el : sa.cb, "mouse"); await until(function () { c = cntOf(p); return c && c[0] === c[1]; }, 900, 35); c = cntOf(p); }
    if (full && c && c[0] === c[1]) { R.n = c[1]; return R; } for (k = 0; k < 2 && R.n < R.of; k++) { q = await tickEach(p, b, W1, H); c = cntOf(p); R.n = c ? Math.min(c[0], R.of) : q; } return R;
  }
  async function pickMods(E, boxOf, W2, say) {   // → one result per model, or null when the list doesn't open
    var b = boxOf(), p = null, k, i, out = [], H = {}, ok; for (k = 0; k < 3 && !p; k++) { b = boxOf() || b; if (b) p = await openBox(E, b); if (!p) await sleep(300); } if (!p) return null; await until(function () { return seekIn(p, b) || rowsOf(p).length > 1; }, 4000, 50);
    for (i = 0; i < W2.length; i++) { if (!p.isConnected || !vis(p)) { b = boxOf() || b; p = await openBox(E, b); if (!p) break; } if (say) say(W2[i], i, out); out.push(await oneMod(E, p, b, W2[i], H)); }
    if (p && p.isConnected && vis(p)) { ok = okBtn(p); if (ok) pressIt(ok); await closeBox(p, b); } return out;
  }
  // other lists (Company, Finance Company, Yes/No …): every value searched by its name and ticked → the values that vWork's list doesn't have, or null when the list doesn't open
  async function pickVals(E, boxOf, W2, say) {
    var b = boxOf(), p = null, k, i, r, t, miss = [], H = {}, w, find = function (x) { var R = rowsOf(p).filter(function (y) { return !y.dis && !NOOPT.test(y.t); }), l = x.toLowerCase(); return R.filter(function (y) { return y.t.toLowerCase() === l; })[0] || rowFor(p, x) || R.filter(function (y) { return y.t.toLowerCase().indexOf(l) >= 0; })[0] || null; }, open1 = async function () { for (var q = 0; q < 3; q++) { b = boxOf() || b; p = b && await openBox(E, b); if (p) { await until(function () { return rowsOf(p).filter(function (y) { return !NOOPT.test(y.t); }).length; }, 5000, 50); return p; } await sleep(300); } return null; };
    if (!(await open1())) return null; for (i = 0; i < W2.length; i++) {
      w = W2[i]; if (say) say(w); if (!p.isConnected || !vis(p)) if (!(await open1())) { miss.push(w); continue; } r = seekIn(p, b) && W2.length + rowsOf(p).length > 9 ? null : find(w); if (!r) { if (seekIn(p, b)) await askList(E, p, b, w); r = find(w); } if (!r) { var sk = seekIn(p, b); if (sk) { setInput(sk, ""); await sleep(300); } r = await findRow(E, p, b, w); }
      if (!r) { miss.push(w); continue; } t = r.on ? true : await tickMod(p, b, r, H); if (!t && !(boxText(boxOf() || b) || "").length) miss.push(w);
    }
    if (p && p.isConnected && vis(p)) { k = okBtn(p); if (k) pressIt(k); await closeBox(p, b); } return miss;
  }
