  // ================= 🧪 sample: an online IMEI file with the same columns as vivo's export (made up, no real IMEI), with a few data issues planted =================
  var OISAMPLE = {
    make: function (n, seed) {
      n = n || 24000; var s = seed || 7, rnd = function () { s = (s + 0x6D2B79F5) | 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, ri = function (a, b) { return a + Math.floor(rnd() * (b - a + 1)); }, pick = function (L) { return L[Math.floor(rnd() * L.length)]; };
      var MOD = [["T Series", "T4 Lite 5G", 22, 0.55], ["T Series", "T4 5G", 14, 0.7], ["T Series", "T4 Pro", 8, 0.75], ["T Series", "T4 Ultra", 5, 0.8], ["T Series", "T5x 5G", 12, 0.6], ["iQOO Z Series", "iQOO Z10R 5G", 9, 0.72], ["iQOO Z Series", "iQOO Z10 Lite 5G", 7, 0.5], ["iQOO Number Series", "iQOO 15", 4, 0.82], ["iQOO Neo Series", "iQOO Neo 10", 5, 0.78], ["Y Series", "Y39 5G", 6, 0.45], ["Y Series", "Y19s", 5, 0.4], ["V Series", "V60e", 3, 0.66]];
      var CUS = [["Paytm B2B", "E-Store", 18], ["Amazon Seller Services", "Amazon", 30], ["Flipkart Internet", "Flipkart", 28], ["vivo E-Store", "E-Store", 10], ["Croma Online", "Marketplace", 5], ["JioMart Digital", "Marketplace", 5], ["Tata CLiQ", "Marketplace", 4]];
      var WM = [], WC = []; MOD.forEach(function (m, i) { for (var k = 0; k < m[2]; k++) WM.push(i); }); CUS.forEach(function (c, i) { for (var k = 0; k < c[2]; k++) WC.push(i); });
      var used = {}, imei = function () { for (;;) { var b = "86" + String(ri(1000000, 9999999)) + String(ri(10000, 99999)), t = 0; for (var i = 0; i < 14; i++) { var d = +b[13 - i]; if (i % 2 === 0) { d *= 2; if (d > 9) d -= 9; } t += d; } var im = b + ((10 - t % 10) % 10); if (!used[im]) { used[im] = 1; return im; } } };
      var day = function (d) { var D = new Date(d * 864e5); return D.getUTCFullYear() + "/" + ("0" + (D.getUTCMonth() + 1)).slice(-2) + "/" + ("0" + D.getUTCDate()).slice(-2); };
      var today = Math.floor((Date.now() + 19800000) / 864e5), start = today - 300, out = ["IMEI,IMEI2,IMEI status,Product series,Model,Shipping customer name,Platform/State,Factory shipping date,Activation date"], keep = [];
      for (var i = 0; i < n; i++) {
        var M = MOD[pick(WM)], C = CUS[pick(WC)], ship = start + Math.floor(Math.pow(rnd(), 0.8) * 290), age = today - ship, im = imei(), im2 = String(+im.slice(0, 14) + 1), t2 = 0;
        for (var k = 0; k < 14; k++) { var d2 = +im2[13 - k]; if (k % 2 === 0) { d2 *= 2; if (d2 > 9) d2 -= 9; } t2 += d2; } im2 = im2 + ((10 - t2 % 10) % 10);
        var pAct = Math.min(0.97, M[3] * (0.35 + Math.min(1, age / 120))), act = rnd() < pAct, ad = act ? Math.min(age, Math.round(-Math.log(1 - rnd()) * (M[3] > 0.6 ? 22 : 45)) + ri(0, 3)) : 0;
        var row = [im, im2, act ? "Activated" : "In stock", M[0], M[1], C[0], C[1], day(ship), act ? day(ship + ad) : ""];
        if (i % 997 === 13) row[8] = "";                                   // activated, but no activation date
        if (i % 1499 === 21 && !act) row[8] = day(ship + 10);              // in stock, but an activation date is filled
        if (i % 1777 === 31 && act) row[8] = day(ship - 5);                // activation before factory shipping
        if (i % 2333 === 41) row[0] = row[0].slice(0, 14);                 // 14 digits
        if (i % 2711 === 51) row[0] = row[0].slice(0, 14) + String((+row[0][14] + 1) % 10);   // check digit wrong
        out.push(row.join(",")); if (i % 3001 === 61) keep.push(row);
      }
      keep.forEach(function (r) { out.push(r.join(",")); });            // the same IMEI twice
      return out.join("\n") + "\n";
    }
  };
