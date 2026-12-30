  // ================= 📊 charts (inline SVG / HTML, hover shows the exact numbers) =================
  var rs = function (v) { v = +v || 0; var a = Math.abs(v); return (v < 0 ? "−₹" : "₹") + (a >= 1e7 ? (a / 1e7).toFixed(a >= 1e9 ? 0 : 2) + " Cr" : a >= 1e5 ? (a / 1e5).toFixed(a >= 1e6 ? 1 : 2) + " L" : Math.round(a).toLocaleString("en-IN")); };
  var rsF = function (v) { return "₹" + Math.round(+v || 0).toLocaleString("en-IN"); };
  var nI = function (v) { return (+v || 0).toLocaleString("en-IN"); };
  var pc1 = function (a, b) { return b ? (a / b * 100).toFixed(a / b < 0.1 ? 2 : 1) + "%" : "—"; };
  var SEVC = ["#9AA3BD", "#fbb315", "#f18a59", "#dc3c3d"];
  function sevPill(s) { return s ? '<span class="sv s' + s + '">' + PF_SEVI[s] + " " + PF_SEVN[s] + "</span>" : '<span class="sv s0">✓ Clean</span>'; }
  function tip(t) { return ' data-tip="' + esc(t) + '"'; }
  // one-hue ramps (light → dark): blue for counts, orange for money at risk
  var RAMP = { b: ["#EEF5FE", "#cce3fd", "#9dc8f7", "#6aabf1", "#338ced", "#2370cd", "#1757ac", "#0e3d7e"], o: ["#FFF4EC", "#FDDCC6", "#F9B88E", "#F49258", "#E8702F", "#C9561C", "#A04312", "#76300B"] };
  function heatC(v, mx, h) { if (!v || !mx) return { bg: "transparent", fg: "var(--mut)" }; var R = RAMP[h || "o"], i = Math.min(R.length - 1, Math.max(1, Math.ceil(Math.sqrt(v / mx) * (R.length - 1)))); return { bg: R[i], fg: i >= 4 ? "#fff" : "#1F2340" }; }
  // horizontal bars: L = [{ name, v, sub, c }]
  function hbars(L, fmt, opt) {
    opt = opt || {}; var mx = Math.max.apply(null, L.map(function (x) { return x.v; }).concat([1]));
    return '<div class="hbs">' + L.map(function (x) { return '<div class="hb2"' + tip(x.name + "\n" + (x.tip || fmt(x.v))) + (x.act ? ' data-act="' + esc(x.act) + '"' : "") + '><div class="hbl"><span>' + esc(x.name) + (x.sub ? "<small>" + esc(x.sub) + "</small>" : "") + "</span><b>" + fmt(x.v) + '</b></div><div class="hbt"><i style="width:' + Math.max(x.v > 0 ? 1.5 : 0, x.v / mx * 100) + "%;background:" + (x.c || "#257de0") + '"></i></div></div>'; }).join("") + "</div>";
  }
  // columns (one series or two side by side): labels, S = [{ name, c, v: [] }]
  function cols(labels, S, fmt, h) {
    var W = 640, H = h || 190, pl = 46, pb = 34, pt = 12, n = labels.length || 1, mx = 1; S.forEach(function (s) { s.v.forEach(function (v) { if (v > mx) mx = v; }); });
    var st = Math.pow(10, Math.floor(Math.log10(mx))), top = Math.ceil(mx / st) * st; if (top / st > 6) st *= 2; var bw = (W - pl - 8) / n, gw = Math.min(46, bw * 0.72), sw = gw / S.length;
    var o = '<svg class="cv" viewBox="0 0 ' + W + " " + H + '" role="img">';
    for (var y = 0; y <= top + 1e-9; y += st) { var yy = H - pb - (y / top) * (H - pb - pt); o += '<line x1="' + pl + '" x2="' + (W - 4) + '" y1="' + yy + '" y2="' + yy + '" class="gr"/><text x="' + (pl - 6) + '" y="' + (yy + 4) + '" class="ax" text-anchor="end">' + esc(fmt(y, 1)) + "</text>"; }
    labels.forEach(function (lb, i) {
      var x0 = pl + i * bw + (bw - gw) / 2; S.forEach(function (s, k) { var v = s.v[i] || 0, bh = (v / top) * (H - pb - pt), x = x0 + k * sw; o += '<g' + tip(lb + " · " + s.name + "\n" + fmt(v)) + '><rect x="' + (x - 2) + '" y="' + pt + '" width="' + (sw + 4) + '" height="' + (H - pb - pt) + '" fill="transparent"/>' + (bh > 0 ? '<path d="M' + (x + 1) + "," + (H - pb) + "V" + (H - pb - bh + Math.min(4, bh)) + "q0,-" + Math.min(4, bh) + " " + Math.min(4, bh) + ",-" + Math.min(4, bh) + "H" + (x + sw - 1 - Math.min(4, bh)) + "q" + Math.min(4, bh) + ",0 " + Math.min(4, bh) + "," + Math.min(4, bh) + "V" + (H - pb) + 'Z" fill="' + s.c + '"/>' : "") + "</g>"; });
      if (n <= 14 || i % Math.ceil(n / 14) === 0) o += '<text x="' + (pl + i * bw + bw / 2) + '" y="' + (H - pb + 15) + '" class="ax" text-anchor="middle">' + esc(String(lb).slice(0, 12)) + "</text>";
    });
    o += '<line x1="' + pl + '" x2="' + (W - 4) + '" y1="' + (H - pb) + '" y2="' + (H - pb) + '" class="xl"/></svg>';
    if (S.length > 1) o += '<div class="lgd">' + S.map(function (s) { return '<span><i style="background:' + s.c + '"></i>' + esc(s.name) + "</span>"; }).join("") + "</div>";
    return o;
  }
  // one bar split into parts: P = [{ name, v, c }]
  function seg(P, fmt) {
    var t = P.reduce(function (a, p) { return a + Math.max(0, p.v); }, 0) || 1;
    return '<div class="sgb2">' + P.filter(function (p) { return p.v > 0; }).map(function (p) { return '<i style="flex:' + p.v / t + " 1 0;background:" + p.c + '"' + tip(p.name + "\n" + fmt(p.v) + " · " + pc1(p.v, t)) + "></i>"; }).join("") + '</div><div class="lgd">' + P.map(function (p) { return '<span><i style="background:' + p.c + '"></i>' + esc(p.name) + " <b>" + fmt(p.v) + "</b> <small>" + pc1(p.v, t) + "</small></span>"; }).join("") + "</div>";
  }
  // heatmap table: rows R (labels), cols C (labels), val(i, j), money?
  function heat(title, RL, CL, val, money, h, rowAct) {
    var mx = 0, i, j; for (i = 0; i < RL.length; i++) for (j = 0; j < CL.length; j++) mx = Math.max(mx, val(i, j) || 0);
    var f = money ? rs : nI, rt = RL.map(function (_, i) { var s = 0; for (var j = 0; j < CL.length; j++) s += val(i, j) || 0; return s; });
    return '<div class="hs"><table class="ht"><tr><th class="l">' + esc(title) + "</th>" + CL.map(function (c) { return "<th>" + esc(c) + "</th>"; }).join("") + "<th>Total</th></tr>" + RL.map(function (r, i) { return '<tr><th class="l"' + (rowAct ? ' data-act="' + esc(rowAct(i)) + '" style="cursor:pointer"' : "") + ">" + esc(r) + "</th>" + CL.map(function (c, j) { var v = val(i, j) || 0, k = heatC(v, mx, h || "o"); return '<td style="background:' + k.bg + ";color:" + k.fg + '"' + tip(r + " · " + c + "\n" + (money ? rsF(v) : nI(v))) + ">" + (v ? f(v).replace("₹", "") : "·") + "</td>"; }).join("") + '<td class="tt2">' + (rt[i] ? f(rt[i]) : "—") + "</td></tr>"; }).join("") + "</table></div>";
  }
  function box(title, sub, body, cls, id) { return '<div class="bx ' + (cls || "") + '"' + (id ? ' id="' + id + '"' : "") + '><div class="bh"><div><h3>' + title + "</h3>" + (sub ? "<p>" + sub + "</p>" : "") + "</div></div>" + body + "</div>"; }
  function kpi(l, v, s, c, t) { return '<div class="kp2 ' + (c || "") + '"' + (t ? tip(t) : "") + '><span>' + l + "</span><b>" + v + "</b>" + (s ? "<small>" + s + "</small>" : "") + "</div>"; }
  function ttable(head, rows, numFrom, act) { return '<div class="tw"><table class="tb2"><tr>' + head.map(function (h, i) { return "<th" + (i >= numFrom ? ' class="n"' : "") + ">" + h + "</th>"; }).join("") + "</tr>" + rows.map(function (r, k) { return "<tr" + (act ? ' data-act="' + esc(act(k)) + '" class="cl"' : "") + ">" + r.map(function (c, i) { return "<td" + (i >= numFrom ? ' class="n"' : "") + ">" + c + "</td>"; }).join("") + "</tr>"; }).join("") + "</table></div>"; }
  // the floating tooltip for every [data-tip]
  (function () {
    var T = document.createElement("div"); T.className = "tipx"; document.body.appendChild(T);
    var show = function (e) { var el = e.target.closest && e.target.closest("[data-tip]"); if (!el) { T.style.display = "none"; return; } T.textContent = el.getAttribute("data-tip"); T.style.display = "block"; var x = (e.touches ? e.touches[0].clientX : e.clientX) + 14, y = (e.touches ? e.touches[0].clientY : e.clientY) + 14, w = T.offsetWidth, hh = T.offsetHeight; if (x + w > innerWidth - 8) x = innerWidth - w - 8; if (y + hh > innerHeight - 8) y = y - hh - 26; T.style.left = x + "px"; T.style.top = y + "px"; };
    document.addEventListener("mousemove", show); document.addEventListener("touchstart", show, { passive: true }); document.addEventListener("scroll", function () { T.style.display = "none"; }, true);
  })();
