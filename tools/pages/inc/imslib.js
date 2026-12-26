  // shared by the vWork engine (tools/robots/ims.js) and the tool page (tools/pages/inc/ims-*.js): which state a text means, which state company belongs to it
  var STL = [["MHA", "Maharashtra (Aurangabad)", /aurangabad|sambhaji/], ["MHN", "Maharashtra (Nagpur)", /nagpur/], ["MHM", "Maharashtra (Mumbai)", /mumbai/], ["MHP", "Maharashtra (Pune)", /pune/], ["RJ", "Rajasthan", /rajasthan|^rj$/], ["TS", "Telangana", /tel[ae]ngana|^t[sg]$/], ["KA", "Karnataka", /karnataka|^ka$/], ["MP", "Madhya Pradesh", /madhyapradesh|^mp$/], ["HR", "Haryana", /haryana|^hr$/], ["DL", "Delhi", /delhi|^dl$|^ncr$/], ["WB", "West Bengal", /westbengal|^wb$|kolkata/], ["GJ", "Gujarat", /guj[ae]?rat|^gj$/], ["PB", "Punjab", /punjab|^pb$/], ["OD", "Odisha", /odisha|orissa|^o[dr]$/], ["AP", "Andhra Pradesh", /andhra|^ap$/], ["TN", "Tamil Nadu", /tamilnadu|^tn$/], ["JH", "Jharkhand", /jharkhand|^jh$/], ["HP", "Himachal Pradesh", /himachal|^hp$/], ["JK", "Jammu & Kashmir", /jammu|kashmir|^jk$/], ["KL", "Kerala", /kerala|^kl$/], ["NE", "North East", /northeast|^ne$|assam|guwahati/], ["UP", "Uttar Pradesh", /uttarpradesh|^up[ew]?$/], ["CG", "Chhattisgarh", /chh?att?isgarh|^cg$/], ["BR", "Bihar", /bihar|^br$|patna/], ["UK", "Uttarakhand", /uttarakhand|uttaranchal|^uk$/], ["GA", "Goa", /^goa$/]];
  // vWork keeps two kinds of numbers in its IMEI field: IMEIs (15 digits), and the serial numbers of accessories (watch, charger, extender, earphones …: digits and letters)
  function isSN(x) { x = String(x == null ? "" : x); return x.length > 5 && x.length < 31 && /^[A-Z0-9]+$/.test(x) && /\d/.test(x) && !/^\d{15}$/.test(x); }
  function ncs(s) { return String(s == null ? "" : s).toLowerCase().replace(/[^a-z0-9]/g, ""); }
  function stKey(s) {   // "(MH)Aurangabad - Junwei Electronic" → MHA · "HR-Vigour Mobile India" → HR · "" when no state is named
    s = String(s == null ? "" : s).trim(); if (!s) return ""; var a = ncs(s.split(/\s*[-–—_/]\s*/)[0]), b = ncs(s), i;
    for (i = 0; i < STL.length; i++) if (STL[i][2].test(a)) return STL[i][0]; for (i = 0; i < STL.length; i++) if (STL[i][2].source.indexOf("^") !== 0 && new RegExp(STL[i][2].source.split("|").filter(function (x) { return x.indexOf("^") < 0; }).join("|") || "(?!)").test(b)) return STL[i][0]; return "";
  }
  function stName(k) { for (var i = 0; i < STL.length; i++) if (STL[i][0] === k) return STL[i][1]; return ""; }
  function coSame(a, b) { a = String(a || ""); b = String(b || ""); var x = ncs(a.replace(/(…|\.\.\.)$/, "")), y = ncs(b.replace(/(…|\.\.\.)$/, "")); if (!x || !y) return false; if (x === y) return true; return (Math.min(x.length, y.length) >= 8) && (x.indexOf(y) === 0 || y.indexOf(x) === 0); }
  function coFirm(c) { return ncs(String(c || "").replace(/^[^-–]{1,24}\s*[-–]\s*/, "").replace(/(…|\.\.\.)$/, "")); }
  // platform text + shipping customer name of the factory report → the company of the drop-down
  function coOf(pf, cust, cos, al) {
    var k = ncs(pf), i, L; if (al) for (i in al) if (ncs(i) === k && k) { L = cos.filter(function (c) { return coSame(c, al[i]); })[0]; return L || al[i]; }
    var st = stKey(pf); if (st) { L = cos.filter(function (c) { return stKey(c) === st; }); if (L.length) return L[0]; }
    if (k.length > 3) { L = cos.filter(function (c) { return ncs(c).indexOf(k) === 0; }); if (L.length === 1) return L[0]; }
    var cu = ncs(cust); if (cu.length > 5) { L = cos.filter(function (c) { var f = coFirm(c), g = ncs(c); return (f.length > 5 && (cu.indexOf(f) === 0 || f.indexOf(cu) === 0)) || g.indexOf(cu) === 0 || cu.indexOf(g) === 0; }); if (L.length === 1 && (!st || !stKey(L[0]) || stKey(L[0]) === st)) return L[0]; }
    return "";
  }
