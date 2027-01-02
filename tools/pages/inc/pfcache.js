  // 💾 slim copies of big saved log reads kept on this device (IndexedDB, the newest 3): IMEI, time, result, API, partner, model, dealer.
  // Written by 📜 Product permissions right after a read (before its parts finish going up) and by the payout fraud check after a download.
  var PFC = window.PFCACHE || (window.PFCACHE = (function () {
    var db = null, open = function () { if (db) return db; db = new Promise(function (ok) { try { var q = indexedDB.open("pf-logs", 1); q.onupgradeneeded = function () { q.result.createObjectStore("r"); }; q.onsuccess = function () { ok(q.result); }; q.onerror = function () { ok(null); }; q.onblocked = function () { ok(null); }; } catch (e) { ok(null); } }); return db; };
    var tx = function (mode, fn) { return open().then(function (d) { if (!d) return null; return new Promise(function (ok) { try { var t = d.transaction("r", mode), st = t.objectStore("r"), out = fn(st); t.oncomplete = function () { ok(out && out.result !== undefined ? out.result : null); }; t.onerror = t.onabort = function () { ok(null); }; } catch (e) { ok(null); } }); }); };
    return {
      keys: function () { return tx("readonly", function (st) { return st.getAllKeys(); }).then(function (K) { var o = {}; (K || []).forEach(function (k) { o[String(k).split("|")[0]] = 1; }); return o; }, function () { return {}; }); },
      get: function (id, sh) { return tx("readonly", function (st) { return st.get(id + "|" + (sh || 0)); }).then(function (v) { if (!v || !v.im || (!v.rv && v.N && v.N.a.some(function (a) { return /^flag$/i.test(String(a).trim()); }))) return null;   // a copy made before the Flag API was read rightly (0 = blocked) is fetched again
         v.imei = function (i) { return v.im[i] && !(i in v.xi) ? String(v.im[i]) : v.xi[i] || ""; }; return v; }, function () { return null; }); },
      put: function (id, sh, X) { var v = { rv: 2, n: X.n, src: X.src, im: X.im, t: X.t, st: X.st, p: X.p, a: X.a, m: X.m, d: X.d, N: X.N, xi: X.xi, at: Date.now() }; return tx("readwrite", function (st) { st.put(v, id + "|" + (sh || 0)); var q = st.getAllKeys(); q.onsuccess = function () { var K = q.result.filter(function (k) { return k !== id + "|" + (sh || 0); }); if (K.length > 2) K.slice(0, K.length - 2).forEach(function (k) { st.delete(k); }); }; return null; }).catch(function () { }); }
    };
  })());
