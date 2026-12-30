  // ================= 🧪 sample: 3 months of payout lines + old API logs, with known fraud cases planted (made up — no real IMEI) =================
  var PFSAMPLE = {
    make: function (seed) {
      var s = seed || 11, rnd = function () { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }, ri = function (a, b) { return a + Math.floor(rnd() * (b - a + 1)); }, pick = function (L) { return L[Math.floor(rnd() * L.length)]; };
      var PART = [["Pinelabs Online", "pinelabsnew", 34], ["Bajaj Finserv", "bajajnew", 26], ["Benow", "Benow", 14], ["TVS Credit", "TVS", 12], ["Paytm POS", "PayTmPOS", 8], ["Innoviti", "Innoviti", 6]];
      var MOD = [["Y29 5G(4+128G)", 13999, 12799, 11799, 0.0268, 425.86], ["Y29 5G(6+128G)", 15499, 13999, 12999, 0.0268, 400], ["Y29 5G(8+256G)", 18999, 17149, 16149, 0.0268, 400], ["Y300 5G(8+128G)", 21999, 19799, 18299, 0.0268, 600], ["Y300 5G(8+256G)", 23999, 21599, 20099, 0.0268, 600], ["V50(8+256G)", 36999, 33399, 30399, 0.0472, 1200], ["T4 5G(8+128G)", 19999, 18499, 17499, 0.0268, 500], ["X200 FE(12+256G)", 54999, 51999, 49999, 0.0472, 2000]];
      var DLR = [["MHMR051543", "(MH)Mumbai"], ["MHPR057521", "(MH)Pune"], ["GJD051499", "Gujarat"], ["RJR011006", "Rajasthan"], ["DLR069549", "Delhi"], ["WBR098157", "West Bengal"], ["TSR039434", "Telangana"], ["HRR042444", "Haryana"], ["BRR020311", "Bihar"], ["UPR033871", "Uttar Pradesh"], ["KAR061190", "Karnataka"], ["TNR071245", "Tamil Nadu"], ["MHNR044120", "(MH)Nagpur"], ["NER015022", "North East"]];
      var W = []; PART.forEach(function (p, i) { for (var k = 0; k < p[2]; k++) W.push(i); });
      var used = {}, imei = function () { for (;;) { var b = "86" + String(ri(1000000, 9999999)) + String(ri(100000, 999999)).slice(0, 5), t = 0; for (var i = 0; i < 14; i++) { var n = +b[13 - i]; if (i % 2 === 0) { n *= 2; if (n > 9) n -= 9; } t += n; } var im = b + ((10 - t % 10) % 10); if (!used[im]) { used[im] = 1; return im; } } };
      var LT = function (y, m, d, h, mi) { var p = function (x) { return ("0" + x).slice(-2); }; return y + "-" + p(m) + "-" + p(d) + " " + p(h) + ":" + p(mi) + ":" + p(ri(0, 59)); };
      var MONS = [[2026, 10], [2026, 11], [2026, 12]], rows = { 0: [], 1: [], 2: [] }, logs = [], truth = {};
      var req = function (im, u, m, d) { return JSON.stringify({ strIMEI: im, strUID: u, strPwd: "***", strModel: m, strDealerCode: d }); };
      var lg = function (im, u, api, t, ok, m, d) { logs.push([im, u, api, t, req(im, u, m, d), JSON.stringify(ok ? { Status: /^Update/.test(api) ? "0" : "1", Message: "Success" } : { Status: "0", Message: pick(["IMEI not found", "Model mismatch for this IMEI", "IMEI already blocked by another partner", "Dealer code invalid"]) })]); };
      var line = function (mi, pi, md, dl, im, extra) {
        extra = extra || {}; var P = PART[pi], M = MOD[md], D = DLR[dl], cust = M[3] - (rnd() < 0.3 ? 150 : 0), orig = cust + (M[2] - M[3]), rate = extra.rate || M[4], sub = Math.round(rate * cust * 100) / 100, cb = extra.cb != null ? extra.cb : M[5], mf = Math.round(orig * 0.0025 * 100) / 100, tot = Math.round((sub + cb + mf) * 100) / 100;
        if (extra.subX) sub = Math.round((sub + extra.subX) * 100) / 100; if (extra.totX) tot = Math.round((tot + extra.totX) * 100) / 100; else if (extra.subX) tot = Math.round((sub + cb + mf) * 100) / 100;
        var r = [0, P[0], extra.dealer || D[0], extra.state || D[1], extra.imei || im, M[0], M[1], cust, orig, (rate * 100).toFixed(2) + "%", sub, cb, mf, tot]; rows[mi].push(r); return r;
      };
      var tIn = function (mi) { var y = MONS[mi][0], m = MONS[mi][1], d = ri(1, 27); return { y: y, m: m, d: d, h: ri(10, 20), mi: ri(0, 59) }; };
      var std = function (mi, pi, md, dl, im, t, uOver) { var u = uOver || PART[pi][1]; lg(im, u, "GetIMEIInfoWithNoBlock_NEW", LT(t.y, t.m, t.d, t.h, t.mi), true, MOD[md][0], DLR[dl][0]); lg(im, u, "GetIMEIInfo_NEW", LT(t.y, t.m, t.d, t.h, Math.min(59, t.mi + 1)), true, MOD[md][0], DLR[dl][0]); };
      var T = function (k, im) { truth[im] = (truth[im] ? truth[im] + "," : "") + k; };
      var later = function (t, days) { var d = new Date(Date.UTC(t.y, t.m - 1, t.d) + days * 864e5); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), h: ri(9, 22), mi: ri(0, 59) }; };
      for (var mi = 0; mi < 3; mi++) {
        var n = 1800 + mi * 250;
        for (var i = 0; i < n; i++) {
          var pi = pick(W), md = ri(0, MOD.length - 1), dl = ri(0, DLR.length - 1), im = imei(), t = tIn(mi), x = rnd();
          if (x < 0.012) { line(mi, pi, md, dl, im); T("NOBLOCK", im); continue; }   // never blocked
          if (x < 0.018) { lg(im, PART[pi][1], "GetIMEIInfo_NEW", LT(t.y, t.m, t.d, t.h, t.mi), false, MOD[md][0], DLR[dl][0]); line(mi, pi, md, dl, im); T("BLKFAIL", im); continue; }
          if (x < 0.022) { lg(im, PART[pi][1], "GetIMEIInfoWithNoBlock_NEW", LT(t.y, t.m, t.d, t.h, t.mi), true, MOD[md][0], DLR[dl][0]); line(mi, pi, md, dl, im); T("QUERY", im); continue; }
          std(mi, pi, md, dl, im, t);
          if (x < 0.040) { var rt = later(t, ri(5, 25)); lg(im, PART[pi][1], "UpdateImeiInfo", LT(rt.y, rt.m, rt.d, rt.h, rt.mi), true, MOD[md][0], DLR[dl][0]); line(mi, pi, md, dl, im); T("RELEASED", im); continue; }
          if (x < 0.048 && mi < 2) {   // block → claim → unblock → re-block → claim again next month
            var r1 = later(t, ri(20, 30)); if (r1.m === t.m) r1 = later(t, 32 - t.d); lg(im, PART[pi][1], "UpdateImeiInfo", LT(r1.y, r1.m, r1.d, r1.h, r1.mi), true, MOD[md][0], DLR[dl][0]); var b2 = later(r1, ri(1, 4)); lg(im, PART[pi][1], "GetIMEIInfo_NEW", LT(b2.y, b2.m, b2.d, b2.h, b2.mi), true, MOD[md][0], DLR[dl][0]);
            line(mi, pi, md, dl, im); line(mi + 1, pi, md, dl, im); T("RECLAIM", im); continue; }
          if (x < 0.056) { line(mi, pi, md, dl, im); line(mi, pi, md, dl, im); T("DUPSAME", im); continue; }
          if (x < 0.062 && mi < 2) { line(mi, pi, md, dl, im); line(mi + 1, pi, md, dl, im); T("DUPPREV", im); continue; }
          if (x < 0.066) { var p2 = (pi + 1 + ri(0, 4)) % PART.length; line(mi, pi, md, dl, im); line(Math.min(2, mi + ri(0, 1)), p2, md, dl, im); T("TWOPART", im); continue; }
          if (x < 0.071) { logs.splice(logs.length - 2, 2); std(mi, pi, md, dl, im, t, PART[(pi + 2) % PART.length][1]); line(mi, pi, md, dl, im); T("OTHERP", im); continue; }
          if (x < 0.076 && mi < 2) { logs.splice(logs.length - 2, 2); std(mi, pi, md, dl, im, later(t, 35)); line(mi, pi, md, dl, im); T("LATEBLK", im); continue; }
          if (x < 0.082) { line(mi, pi, md, dl, im, { dealer: DLR[(dl + 3) % DLR.length][0], state: DLR[(dl + 3) % DLR.length][1] }); T("DEALER", im); continue; }
          if (x < 0.087) { line(mi, pi, md, dl, im, { totX: ri(150, 900) }); T("TOTAL", im); continue; }
          if (x < 0.092) { line(mi, pi, md, dl, im, { cb: MOD[md][5] + ri(250, 700) }); T("CBHIGH", im); continue; }
          if (x < 0.095) { line(mi, pi, md, dl, im, { subX: ri(120, 500) }); T("SUBCALC", im); continue; }
          if (x < 0.097) { line(mi, pi, md, dl, im, { imei: im.slice(0, 14) }); T("BADIMEI", im); continue; }
          if (x < 0.099) { line(mi, pi, md, dl, im, { state: DLR[(dl + 5) % DLR.length][1] }); T("STATE", im); continue; }
          if (x < 0.112) { var rc = later(t, ri(40, 70)); lg(im, PART[pi][1], "UpdateImeiInfo", LT(rc.y, rc.m, rc.d, rc.h, rc.mi), true, MOD[md][0], DLR[dl][0]); var bc = later(rc, ri(1, 3)); lg(im, PART[pi][1], "GetIMEIInfo_NEW", LT(bc.y, bc.m, bc.d, bc.h, bc.mi), true, MOD[md][0], DLR[dl][0]); line(mi, pi, md, dl, im); T("CYCLE", im); continue; }
          line(mi, pi, md, dl, im);
        }
      }
      // blocked phones that nobody claimed (normal: payout comes later) — they only add volume to the logs
      for (i = 0; i < 260; i++) { var tS = { y: 2026, m: 9, d: ri(20, 30), h: ri(10, 20), mi: ri(0, 59) }; std(0, pick(W), ri(0, MOD.length - 1), ri(0, DLR.length - 1), imei(), tS); }   // logs from late September too, so October is fully covered
      for (i = 0; i < 900; i++) { var mx = ri(0, 2); std(mx, pick(W), ri(0, MOD.length - 1), ri(0, DLR.length - 1), imei(), tIn(mx)); }
      var H = ["S.No", "Partner Name", "Dealer Code (vivo)", "State/BranchName", "IMEI Number", "ModelName", "MOP", "Transaction Amount (Customer)", "Origional Transaction amt", "Subvention Rate", "Subvention Amount to vivo (without GST)", "Vivo Cashback Without GST", "Machine Fees Vivo Without GST", "Total Vivo(Subvention+cashback+Machine fee+PF+ISV+ICB- BFL Rebeat) without GST"];
      var sheets = MONS.map(function (m, k) { var R = rows[k]; R.forEach(function (r, i) { r[0] = i + 1; }); var sum = function (j) { return Math.round(R.reduce(function (a, r) { return a + r[j]; }, 0)); }; return { name: ["Oct", "Nov", "Dec"][k] + "-26", rows: [["", "", "", "", "", "", "", "", "", "", sum(10), sum(11), sum(12), sum(13)], ["", "Partner", "", "", "Product", "", "", "", "", "", "", "", "", ""], H].concat(R) }; });
      logs.sort(function (a, b) { return a[3] < b[3] ? 1 : a[3] > b[3] ? -1 : 0; });   // the portal lists newest first
      return { sheets: sheets, old: { src: "old", heads: ["imei", "username", "operatemethod", "createdtime", "request", "response"], rows: logs }, truth: truth };
    },
    csv: function (sh) { return sh.rows.map(function (r) { return r.map(function (v) { v = String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(","); }).join("\n"); }
  };
