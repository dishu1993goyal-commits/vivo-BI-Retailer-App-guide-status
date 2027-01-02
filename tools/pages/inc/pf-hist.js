  // ================= 🕘 history reports: every check is kept on this device (the newest 20), so a past check opens again with every tab, filter, export and Ask AI =================
  // IndexedDB "pf-hist": "m:<id>" = the summary (always kept), "d:<id>" = the whole result, packed (typed arrays + gzip). When the space for whole results (HIST_BYTES)
  // runs out, the oldest checks keep only their summary.
  var PFH = (function () {
    var KEEP = 20, HIST_BYTES = 450 * 1048576;
    var db = null, open = function () { if (db) return db; db = new Promise(function (ok) { try { var q = indexedDB.open("pf-hist", 1); q.onupgradeneeded = function () { q.result.createObjectStore("s"); }; q.onsuccess = function () { ok(q.result); }; q.onerror = function () { ok(null); }; q.onblocked = function () { ok(null); }; } catch (e) { ok(null); } }); return db; };
    var tx = function (mode, fn) { return open().then(function (d) { if (!d) return null; return new Promise(function (ok) { try { var t = d.transaction("s", mode), st = t.objectStore("s"), out = fn(st); t.oncomplete = function () { ok(out && out.result !== undefined ? out.result : true); }; t.onerror = t.onabort = function () { ok(null); }; } catch (e) { ok(null); } }); }); };
    var get = function (k) { return tx("readonly", function (st) { return st.get(k); }); }, put = function (k, v) { return tx("readwrite", function (st) { st.put(v, k); }); }, del = function (k) { return tx("readwrite", function (st) { st.delete(k); }); };
    var list = function () { return tx("readonly", function (st) { return st.getAll(IDBKeyRange.bound("m:", "m:\uffff")); }).then(function (L) { return (L || []).sort(function (a, b) { return b.at - a.at; }); }); };
    // ---- pack: any object → JSON with typed arrays moved into one binary part; functions are dropped (PFE.revive puts them back)
    var TA = { Float64Array: Float64Array, Float32Array: Float32Array, Int32Array: Int32Array, Uint32Array: Uint32Array, Uint16Array: Uint16Array, Int16Array: Int16Array, Uint8Array: Uint8Array, Int8Array: Int8Array };
    function pack(obj) {
      var bufs = [], off = 0, seen = new Map();
      var walk = function (v) {
        if (v == null || typeof v !== "object") return typeof v === "function" ? undefined : v;
        if (ArrayBuffer.isView(v)) { if (seen.has(v)) return seen.get(v); var al = (8 - off % 8) % 8; if (al) { bufs.push(new Uint8Array(al)); off += al; } var o = { $t: v.constructor.name, o: off, n: v.length }; bufs.push(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)); off += v.byteLength; seen.set(v, o); return o; }
        if (v instanceof Map) { var E = []; v.forEach(function (x, k) { E.push([k, walk(x)]); }); return { $m: E }; }
        if (Array.isArray(v)) return v.map(walk);
        var o2 = {}; for (var k in v) { if (!Object.prototype.hasOwnProperty.call(v, k)) continue; var w = walk(v[k]); if (w !== undefined) o2[k] = w; } return o2;
      };
      var head = new TextEncoder().encode(JSON.stringify(walk(obj))), hl = new Uint8Array(8); new DataView(hl.buffer).setFloat64(0, head.length, true);
      var pad = new Uint8Array((8 - head.length % 8) % 8);
      return new Blob([hl, head, pad].concat(bufs));
    }
    function unpack(buf) {
      var hl = new DataView(buf, 0, 8).getFloat64(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, hl))), base = 8 + hl + (8 - hl % 8) % 8;
      var back = function (v) {
        if (v == null || typeof v !== "object") return v;
        if (v.$t) { var C = TA[v.$t]; return new C(buf.slice(base + v.o, base + v.o + v.n * C.BYTES_PER_ELEMENT)); }
        if (v.$m) { var M = new Map(); v.$m.forEach(function (e) { M.set(e[0], back(e[1])); }); return M; }
        if (Array.isArray(v)) return v.map(back);
        for (var k in v) v[k] = back(v[k]); return v;
      };
      return back(head);
    }
    var gz = function (b) { return new Response(b.stream().pipeThrough(new CompressionStream("gzip"))).blob(); };
    var ungz = function (b) { return new Response(b.stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(); };
    // ---- what is kept of a check: R without the pieces that only the reading needed
    function slimR(R) {
      var o = {}, bare = function (S) { var c = {}; for (var k in S) if (k !== "ims") c[k] = S[k]; return c; }; for (var k in R) if (typeof R[k] !== "function" && !/^(parts|E|CF|SC)$/.test(k)) o[k] = R[k]; o.RS = (R.RS || []).map(bare); o.LC = (R.LC || []).map(bare);
      o.E = R.E; o.parts = R.parts.map(function (P) { var p = P.part; return { name: P.name, size: P.size, secs: P.secs, off: P.off, sheets: P.sheets.map(function (s) { var c = {}; for (var k in s) if (k !== "rowsData") c[k] = s[k]; return c; }), part: { n: p.n, rn: p.rn, sh: p.sh, N: p.N, badEg: p.badEg } }; });
      return o;
    }
    function summary(R, A, meta) {
      var D = R.dict, L = PFE.suspects(R, {}, 4).slice(0, 200);
      return Object.assign({ T: A.T, fin: A.fin, flags: A.flags.filter(function (f) { return f.rows; }).map(function (f) { return { k: f.k, sev: f.sev, name: f.name, rows: f.rows, imeis: f.imeis, amt: f.amt }; }),
        partners: A.partner.slice(0, 25).map(function (p) { return { name: p.name, rows: p.rows, pay: p.pay, wrong: p.wrong, check: p.check }; }), months: A.month.map(function (m) { return { name: m.name, rows: m.rows, pay: m.pay, wrong: m.wrong, check: m.check }; }),
        top: L.map(function (r) { return [R.imt(r), D.partner[R.PAR[r]], pfMonLab(R.MON[r]), Math.round(R.TOT[r]), PF_CAT[R.CAT[r]], PFE.flagsOf(R, r).map(function (f) { return f[2]; }).join("; "), PFE.finName[R.FINL[r]]]; }) }, meta);
    }
    // ---- save a finished check; the oldest beyond 20 go; whole results beyond the space keep only their summary
    function save(R, meta) {
      var id = "h" + Date.now().toString(36), A = PFE.agg(R, {}), M = summary(R, A, Object.assign({ id: id, at: Date.now(), full: 0, bytes: 0 }, meta));
      return put("m:" + id, M).then(function () { return gz(pack(slimR(R))); }).then(function (b) { return put("d:" + id, b).then(function (ok) { if (ok) { M.full = 1; M.bytes = b.size; return put("m:" + id, M); } }); }).then(trim).then(function () { return M; });
    }
    function trim() {
      return list().then(function (L) {
        var jobs = [], used = 0; L.forEach(function (m, i) { if (i >= KEEP) { jobs.push(del("m:" + m.id), del("d:" + m.id)); return; } if (!m.full) return; used += m.bytes || 0; if (used > HIST_BYTES && i > 0) { m.full = 0; m.dropped = 1; jobs.push(del("d:" + m.id), put("m:" + m.id, m)); } });
        return Promise.all(jobs);
      });
    }
    function load(id) { return get("d:" + id).then(function (b) { if (!b) throw new Error("Only the summary of this check is kept on this device."); return ungz(b); }).then(function (buf) { return PFE.revive(unpack(buf)); }); }
    function note(id, patch) { return get("m:" + id).then(function (m) { if (!m) return; Object.assign(m, patch); return put("m:" + id, m); }); }
    function remove(id) { return Promise.all([del("m:" + id), del("d:" + id)]); }
    return { list: list, save: save, load: load, note: note, remove: remove, KEEP: KEEP };
  })();
