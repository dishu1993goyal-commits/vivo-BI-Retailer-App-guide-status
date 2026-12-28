  // ================= the reading engine: works in the page and inside background workers (it uses nothing from outside itself) =================
  // page()  : one answer of vWork → its columns as short lists of different values + one index per row
  // pack()  : several pages → one packed block (every column by itself: constant · list of values · depends on another column · number · time · text)
  function invEngine() {
    var TE = new TextEncoder(), NUL = -2147483648, CS = typeof CompressionStream === "function", P = {}, SP = null;
    function at(o, p) { for (var i = 0; i < p.length && o != null; i++) o = o[p[i]]; return o; }
    function prim(v) { return v == null || typeof v !== "object"; }
    function z2(x) { return ("0" + (x || 0)).slice(-2); }
    var DX = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?:[T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/;
    function dp(v) { var s = String(v == null ? "" : v).trim(), m, x; if (/^\d{4}-\d\d-\d\dT.*(Z|[+-]\d\d:?\d\d)$/.test(s)) { x = new Date(s); if (!isNaN(x)) return { y: "" + x.getFullYear(), m: z2(x.getMonth() + 1), d: z2(x.getDate()), h: z2(x.getHours()), i: z2(x.getMinutes()), s: z2(x.getSeconds()) }; } m = DX.exec(s); if (m) return { y: m[1], m: z2(m[2]), d: z2(m[3]), h: z2(m[4]), i: z2(m[5]), s: z2(m[6]) }; if (/^\d{10}$/.test(s) && +s > 1e9 && +s < 3e9) s = s + "000"; if (/^\d{12,13}$/.test(s) && +s > 1e11 && +s < 3e12) { x = new Date(+s); return { y: "" + x.getFullYear(), m: z2(x.getMonth() + 1), d: z2(x.getDate()), h: z2(x.getHours()), i: z2(x.getMinutes()), s: z2(x.getSeconds()) }; } return null; }
    function dshow(v, f) { var d = dp(v), p, b, D; if (!d) return null; p = f.charAt(1) || "/"; b = f.charAt(0); D = d.y + p + d.m + p + d.d; return b === "d" ? D : b === "t" ? d.h + ":" + d.i : b === "s" ? d.h + ":" + d.i + ":" + d.s : b === "m" ? D + " " + d.h + ":" + d.i : D + " " + d.h + ":" + d.i + ":" + d.s; }
    function show(v, c) {   // one value as vWork shows it · c = [heading, field, form of the time, { code: word }]
      if (v == null) return ""; if (typeof v === "object") v = Array.isArray(v) ? v.filter(prim).join(", ") : JSON.stringify(v); var s = String(v).replace(/\s+/g, " ").trim(), d; if (c[3] && c[3][s] != null) return c[3][s]; if (s === "") return "";
      if (c[2] && /^[dtsmf]/.test(c[2])) { d = dshow(v, c[2]); if (d) return d; } if (c[4] === "t" && (d = dshow(v, /^\d{4}[-\/.]\d{1,2}[-\/.]\d{1,2}$/.test(s) ? "d/" : "m/"))) return d; if (/^\d{12,13}$/.test(s) && /time|date/i.test(c[0] + c[1])) return dshow(v, "m/") || s; return s;
    }
    function page(j, sp) {
      var a = at(j, sp.lp), n, C = sp.paths, out = [], k, i, p, f, v, q, d, M, ix, lv, lq, one; if (!Array.isArray(a)) a = []; n = a.length;
      for (k = 0; k < C.length; k++) {
        p = C[k]; f = p[0]; one = p.length === 1; d = []; M = new Map(); ix = n > 65535 ? new Uint32Array(n) : new Uint16Array(n); lq = -1; lv = undefined;
        if (p.length) for (i = 0; i < n; i++) { v = one ? a[i][f] : at(a[i], p); if (v === undefined) v = null; else if (v !== null && typeof v === "object") v = Array.isArray(v) ? v.filter(prim).join(", ") : JSON.stringify(v); if (v !== lv || lq < 0) { q = M.get(v); if (q === undefined) { q = d.length; d.push(v); M.set(v, q); } lv = v; lq = q; } ix[i] = lq; } else d.push(null);
        out.push({ d: d, ix: ix });
      }
      return { n: n, cols: out };
    }
    function shuf(u, w) { var n = u.length / w | 0, o = new Uint8Array(n * w), b, i, x = 0; for (b = 0; b < w; b++) for (i = b; i < n * w; i += w) o[x++] = u[i]; return o; }
    async function gz(u) { return CS ? new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer()) : u; }
    function dict(L, ix, w) { var j = TE.encode(JSON.stringify(L)), pad = (4 - (4 + j.length) % 4) % 4, u = new Uint8Array(4 + j.length + pad + (ix ? ix.byteLength : 0)); new DataView(u.buffer).setUint32(0, j.length, true); u.set(j, 4); if (ix) u.set(w > 1 ? shuf(new Uint8Array(ix.buffer, ix.byteOffset, ix.byteLength), w) : new Uint8Array(ix.buffer, ix.byteOffset, ix.byteLength), 4 + j.length + pad); return u; }
    function hash(s) { var a = 2166136261, b = 5381, i, c; for (i = 0; i < s.length; i++) { c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b, 33) ^ c; } return 1e15 + (a >>> 0) * 2097152 % 4e15 + (b >>> 11); }
    function tnum(s) { var m = DX.exec(s); if (!m) return NUL; return Math.round(Date.UTC(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) / 1000) - 946684800; }   // seconds since 2000, as on the wall clock
    async function pack(L, sp, meta) {
      var n = L.reduce(function (s, p) { return s + p.n; }, 0), C = sp.cols, H = { v: 1, n: n, c: [], f: {} }, cols = [], B = [], unk = {}, rng = {}, keys = new Float64Array(n), k, i;
      for (k = 0; k < C.length; k++) (function (k) {
        var raw = [], M = new Map(), ix = new Uint32Array(n), off = 0, tx = [], T = new Map(), to, m, c = C[k], s, q, num = true, tim = true, sec = false, r, o; L.forEach(function (pg) { var x = pg.cols[k], mp = new Uint32Array(x.d.length), a = x.ix, i, v; for (i = 0; i < x.d.length; i++) { v = x.d[i]; q = M.get(v); if (q === undefined) { q = raw.length; raw.push(v); M.set(v, q); } mp[i] = q; } for (i = 0; i < pg.n; i++) ix[off + i] = mp[a[i]]; off += pg.n; });
        to = new Uint32Array(raw.length); for (r = 0; r < raw.length; r++) { s = show(raw[r], c); if (c[3] && raw[r] != null) { var rs = String(raw[r]).trim(); if (rs && c[3][rs] == null && /^[A-Z0-9_]{1,24}$/i.test(rs)) (unk[k] = unk[k] || {})[rs] = r; } q = T.get(s); if (q === undefined) { q = tx.length; tx.push(s); T.set(s, q); if (s !== "") { if (num && !/^([1-9]\d{0,14}|0)$/.test(s)) num = false; if (tim && !DX.test(s)) tim = false; if (tim && !sec && /:\d\d:\d\d/.test(s)) sec = true; } } to[r] = q; }
        if (unk[k]) Object.keys(unk[k]).forEach(function (rs) { var r = unk[k][rs], i = ix.indexOf(r); unk[k][rs] = i; }); if (raw.length !== tx.length || r) for (i = 0; i < n; i++) ix[i] = to[ix[i]]; m = tx.length; o = { ix: ix, tx: tx, m: m };
        if (k === sp.key) { var kv = tx.map(function (s) { return s === "" ? 0 : /^[1-9]\d{0,14}$/.test(s) ? +s : hash(s); }); for (i = 0; i < n; i++) keys[i] = kv[ix[i]]; }
        o.t = m <= 1 ? "C" : tim && m > 64 ? "T" : num && m > 255 ? "N" : m > 3000 && m > n * 0.5 ? "S" : "D"; o.sec = sec; if (tim && m > 1) { var lo = 9e9, hi = -9e9; tx.forEach(function (s) { if (!s) return; var x = tnum(s); if (x < lo) lo = x; if (x > hi) hi = x; }); rng[k] = [lo, hi]; } cols[k] = o;
      })(k);
      if (sp.kx && sp.kx.length > 1) { var KC = sp.kx.map(function (k) { return cols[k]; }); for (i = 0; i < n; i++) { var ks = ""; for (k = 0; k < KC.length; k++) ks += KC[k].tx[KC[k].ix[i]] + "|"; keys[i] = hash(ks); } }   // rows that aren't told apart by one number
      // columns that follow from another one (the name of a store follows from its code …) are kept once per value of the other column
      var ord = cols.map(function (c, i) { return i; }).filter(function (i) { return cols[i].t === "D"; }).sort(function (a, b) { return cols[b].m - cols[a].m || a - b; }), PA = [];
      ord.forEach(function (i) { var c = cols[i], w; for (w = 0; w < PA.length && w < 9; w++) { var p = cols[PA[w]], mp = new Int32Array(p.m).fill(-1), a = p.ix, b = c.ix, x, ok = 1, r; for (r = 0; r < n; r++) { x = mp[a[r]]; if (x === -1) mp[a[r]] = b[r]; else if (x !== b[r]) { ok = 0; break; } } if (ok) { c.t = "R"; c.p = PA[w]; c.mp = mp; break; } } if (c.t === "D" && c.m > 7) PA.push(i); });
      var J = cols.map(function (c, k) {
        var h = { t: c.t }, i, a; if (c.t === "C") { h.v = c.tx[0] || ""; H.c.push(h); return null; }
        if (c.m <= 400) { var cnt = new Array(c.m).fill(0); for (i = 0; i < n; i++) cnt[c.ix[i]]++; H.f[k] = c.tx.map(function (s, q) { return [s, cnt[q]]; }); }
        if (c.t === "D") { h.m = c.m; h.b = c.m <= 256 ? 1 : c.m <= 65536 ? 2 : 4; a = h.b === 1 ? new Uint8Array(n) : h.b === 2 ? new Uint16Array(n) : new Uint32Array(n); a.set(c.ix); H.c.push(h); return dict(c.tx, a, h.b); }
        if (c.t === "R") { h.p = c.p; h.m = c.m; H.c.push(h); var U = []; for (i = 0; i < c.mp.length; i++) U.push(c.mp[i]); a = c.m <= 256 ? new Uint8Array(U) : c.m <= 65536 ? new Uint16Array(U) : new Uint32Array(U); h.b = a.BYTES_PER_ELEMENT; return dict(c.tx, a, h.b); }
        if (c.t === "N") { var nv = c.tx.map(function (s) { return s === "" ? NaN : +s; }); a = new Float64Array(n); for (i = 0; i < n; i++) a[i] = nv[c.ix[i]]; c.a = a; for (var q = 0; q < k; q++) if (cols[q].t === "N" && !cols[q].e) { var pa = cols[q].a, ok = 1, d = new Int32Array(n); for (i = 0; i < n; i++) { var z = a[i] !== a[i] ? NUL : a[i] - pa[i]; if (!(z >= NUL && z < 1e5 && (z > -1e5 || z === NUL))) { ok = 0; break; } d[i] = z; } if (ok) { h.t = "E"; h.p = q; c.e = 1; H.c.push(h); return shuf(new Uint8Array(d.buffer), 4); } } H.c.push(h); return shuf(new Uint8Array(a.buffer), 8); }
        if (c.t === "T") { var tv = c.tx.map(tnum); h.f = c.sec ? 1 : /\d:\d/.test(c.tx.filter(Boolean)[0] || "") ? 0 : 2; a = new Int32Array(n); for (i = 0; i < n; i++) a[i] = tv[c.ix[i]]; H.c.push(h); return shuf(new Uint8Array(a.buffer), 4); }
        H.c.push(h); a = new Array(n); for (i = 0; i < n; i++) a[i] = c.tx[c.ix[i]]; return TE.encode(a.join("\n"));
      });
      var Z = await Promise.all(J.map(function (u) { return u ? gz(u) : null; })), sum = 0; Z.forEach(function (u, k) { H.c[k].z = u ? u.length : 0; if (u) sum += u.length; }); H.g = CS ? 1 : 0; for (k in meta) H[k] = meta[k]; H.rng = rng; var hj = await gz(TE.encode(JSON.stringify(H))), out = new Uint8Array(8 + hj.length + sum), x = 8 + hj.length; out[0] = 73; out[1] = 78; out[2] = 86; out[3] = CS ? 49 : 48; new DataView(out.buffer).setUint32(4, hj.length, true); out.set(hj, 8); Z.forEach(function (u) { if (u) { out.set(u, x); x += u.length; } });
      return { buf: out, n: n, keys: keys, f: H.f, rng: rng, unk: unk };
    }
    // the report's window can have its data on yet another vivo address. Some of these answer only without cookies: tried once in the other way, as long as this address has never answered
    var CK = {};
    function ask(rq) {
      var o = ""; try { o = new URL(rq.u).origin; } catch (e) { } if (!o || o === String(self.location && self.location.origin)) return ask0(rq, true); var c = CK[o] = CK[o] || { on: true, ok: 0, n: 0 };
      return ask0(rq, c.on).then(function (a) { if (a.st > 0) c.ok = 1; if (a.st !== 0 || c.ok || c.n > 5) return a; c.n++; var w = !c.on; return ask0(rq, w).then(function (b) { if (b.st === 200 && !c.ok) { c.ok = 1; c.on = w; } return b.st > 0 ? b : a; }); });
    }
    function ask0(rq, cred) {
      return new Promise(function (ok) {
        try {
          var x = new XMLHttpRequest(), b = rq.b, t0 = Date.now(); x.__biOwn = 1; x.open(rq.m || "GET", rq.u, true); x.withCredentials = cred; Object.keys(rq.h || {}).forEach(function (k) { if (rq.fd && /^content-type$/i.test(k)) return; try { x.setRequestHeader(k, rq.h[k]); } catch (e) { } });
          x.timeout = rq.to || 90000; x.onload = function () { ok({ st: x.status, t: x.responseText, ms: Date.now() - t0 }); }; x.onerror = function () { ok({ st: 0, t: "", ms: Date.now() - t0 }); }; x.ontimeout = function () { ok({ st: -1, t: "", ms: Date.now() - t0 }); };
          if (rq.fd) { var fd = new FormData(); rq.fd.forEach(function (p) { fd.append(p[0], p[1]); }); b = fd; } x.send(/^(GET|HEAD)$/i.test(rq.m || "GET") ? null : b);
        } catch (e) { ok({ st: -2, t: "", ms: 0 }); }
      });
    }
    // one question → its page is kept here under its number; only the facts go back
    async function take(id, rq, want) {
      var a = await ask(rq), r = { id: id, st: a.st, ms: a.ms, by: a.t.length, n: -1, t: -1 }, j; if (a.st !== 200) { r.msg = a.t.slice(0, 300); return r; } try { j = JSON.parse(a.t); } catch (e) { r.st = -3; return r; } a.t = "";
      r.code = SP.sc ? at(j, SP.sc[0]) : null; var arr = at(j, SP.lp); if (SP.tp) { r.t = +at(j, SP.tp); if (!(r.t >= 0)) r.t = -1; } if (SP.cu) r.cu = at(j, SP.cu); if (!Array.isArray(arr)) { r.msg = JSON.stringify(j).slice(0, 400); return r; } r.n = arr.length; if (SP.cl && arr.length) r.cu = at(arr[arr.length - 1], SP.cl);
      if (SP.im && arr.length) { r.k0 = String(at(arr[0], SP.im)); r.k1 = String(at(arr[arr.length - 1], SP.im)); } if (want === "raw") r.raw = arr; if (want !== "count") P[id] = page(j, SP); return r;
    }
    var api = {
      at: at, show: show, gz: gz, hash: hash, dp: dp, ask: ask, spec: function (s) { SP = s; }, keep: function (id, j) { P[id] = page(j, SP); return P[id].n; }, take: take, drop: function (L) { (L || Object.keys(P)).forEach(function (x) { delete P[x]; }); },
      pack: async function (L, meta) { var A = L.map(function (x) { return P[x]; }).filter(Boolean), r = await pack(A, SP, meta); L.forEach(function (x) { delete P[x]; }); return r; }, live: function () { return Object.keys(P).length; }
    };
    api.serve = function (S) {
      S.onmessage = function (e) {
        var m = e.data, back = function (r, tr) { S.postMessage({ no: m.no, r: r }, tr || []); }, bad = function (x) { S.postMessage({ no: m.no, e: String(x && x.message || x) }); };
        if (m.op === "spec") { SP = m.sp; return back(1); } if (m.op === "take") return void take(m.id, m.rq, m.want).then(back, bad); if (m.op === "drop") { api.drop(m.L); return back(1); }
        if (m.op === "pack") return void api.pack(m.L, m.meta).then(function (r) { back(r, [r.buf.buffer, r.keys.buffer]); }, bad);
      };
    };
    return api;
  }
