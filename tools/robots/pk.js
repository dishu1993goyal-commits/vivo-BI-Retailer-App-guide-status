  // 📦 rows → one packet of the big-report store (/invwork.js, “INV1”): every column by itself, as a list of texts, numbers, times or plain text, gzip. The same code as in vivo_evd.js
  var PKD = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?:[T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/, PKE = null;
  function pkT(s) { var m = PKD.exec(s); return m ? Math.round(Date.UTC(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) / 1000) - 946684800 : -2147483648; }
  function pkSh(u, w) { var n = u.length / w | 0, o = new Uint8Array(n * w), b, i, x = 0; for (b = 0; b < w; b++) for (i = b; i < n * w; i += w) o[x++] = u[i]; return o; }
  async function pkGz(u) { return typeof CompressionStream === "function" ? new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer()) : u; }
  function pkB64(u) { var s = "", i; for (i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); }
  async function pkBlock(rows, nc) {
    var n = rows.length, H = { v: 1, n: n, c: [], f: {}, co: 0, rng: {} }, J = [], k, i;
    PKE = PKE || new TextEncoder();
    for (k = 0; k < nc; k++) {
      var M = new Map(), tx = [], ix = new Uint32Array(n), num = true, tim = true, sec = false, v, q, h = {}, a;
      for (i = 0; i < n; i++) { v = rows[i][k]; v = v == null ? "" : String(v).replace(/\s+/g, " ").trim(); q = M.get(v); if (q === undefined) { q = tx.length; tx.push(v); M.set(v, q); if (v !== "") { if (num && !/^([1-9]\d{0,14}|0)$/.test(v)) num = false; if (tim && !PKD.test(v)) tim = false; if (tim && /:\d\d:\d\d/.test(v)) sec = true; } } ix[i] = q; }
      var m = tx.length; h.t = m <= 1 ? "C" : tim && m > 64 ? "T" : num && m > 255 ? "N" : m > 3000 && m > n * 0.5 ? "S" : "D";
      if (h.t !== "C" && m <= 400) { var cn = new Array(m).fill(0); for (i = 0; i < n; i++) cn[ix[i]]++; H.f[k] = tx.map(function (s, j) { return [s, cn[j]]; }); }
      if (h.t === "C") { h.v = tx[0] || ""; J.push(null); }
      else if (h.t === "D") { h.m = m; h.b = m <= 256 ? 1 : m <= 65536 ? 2 : 4; a = h.b === 1 ? new Uint8Array(n) : h.b === 2 ? new Uint16Array(n) : new Uint32Array(n); a.set(ix); var j0 = PKE.encode(JSON.stringify(tx)), pd = (4 - (4 + j0.length) % 4) % 4, u = new Uint8Array(4 + j0.length + pd + a.byteLength); new DataView(u.buffer).setUint32(0, j0.length, true); u.set(j0, 4); u.set(h.b > 1 ? pkSh(new Uint8Array(a.buffer), h.b) : a, 4 + j0.length + pd); J.push(u); }
      else if (h.t === "N") { a = new Float64Array(n); for (i = 0; i < n; i++) a[i] = tx[ix[i]] === "" ? NaN : +tx[ix[i]]; J.push(pkSh(new Uint8Array(a.buffer), 8)); }
      else if (h.t === "T") { var tv = tx.map(pkT), lo = 9e9, hi = -9e9; tv.forEach(function (x, j) { if (tx[j]) { if (x < lo) lo = x; if (x > hi) hi = x; } }); H.rng[k] = [lo, hi]; h.f = sec ? 1 : /\d:\d/.test(tx.filter(Boolean)[0] || "") ? 0 : 2; a = new Int32Array(n); for (i = 0; i < n; i++) a[i] = tv[ix[i]]; J.push(pkSh(new Uint8Array(a.buffer), 4)); }
      else { a = new Array(n); for (i = 0; i < n; i++) a[i] = tx[ix[i]]; J.push(PKE.encode(a.join("\n"))); }
      H.c.push(h);
    }
    var Z = await Promise.all(J.map(function (u) { return u ? pkGz(u) : null; })), sum = 0; Z.forEach(function (u, j) { H.c[j].z = u ? u.length : 0; if (u) sum += u.length; }); H.g = typeof CompressionStream === "function" ? 1 : 0;
    var hj = await pkGz(PKE.encode(JSON.stringify(H))), out = new Uint8Array(8 + hj.length + sum), x = 8 + hj.length; out[0] = 73; out[1] = 78; out[2] = 86; out[3] = H.g ? 49 : 48; new DataView(out.buffer).setUint32(4, hj.length, true); out.set(hj, 8); Z.forEach(function (u) { if (u) { out.set(u, x); x += u.length; } });
    return out;
  }
