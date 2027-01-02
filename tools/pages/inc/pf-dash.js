  // ================= 📊 charts (inline SVG / HTML, hover shows the exact numbers) =================
  var rs = function (v) { v = +v || 0; var a = Math.abs(v); return (v < 0 ? "−₹" : "₹") + (a >= 1e7 ? (a / 1e7).toFixed(a >= 1e9 ? 0 : 2) + " Cr" : a >= 1e5 ? (a / 1e5).toFixed(a >= 1e6 ? 1 : 2) + " L" : Math.round(a).toLocaleString("en-IN")); };
  var rsF = function (v) { return "₹" + Math.round(+v || 0).toLocaleString("en-IN"); };
  var rsP = function (v) { v = Math.round((+v || 0) * 100) / 100; return "₹" + v.toLocaleString("en-IN", v % 1 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : {}); };   // with paise: for sums a partner must be able to add up
  var nI = function (v) { return (+v || 0).toLocaleString("en-IN"); };
  var pc1 = function (a, b) { return b ? (a / b * 100).toFixed(a / b < 0.1 ? 2 : 1) + "%" : "—"; };
  var SEVC = ["#9AA3BD", "#fbb315", "#f18a59", "#dc3c3d"];
  // 📤 every chart / table keeps its raw numbers for the box it sits in (XD[box id] = { title, tables: [{ head, rows, money, kind }] }) — used by the box's own Excel / CSV export and by Ask AI
  var XDQ = [], XD = {}, XDN = 0;
  function xdPush(o) { XDQ.push(o); }
  function stripT(s) { return String(s == null ? "" : s).replace(/<br\s*\/?>/g, "; ").replace(/<small>/g, " · ").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim(); }
  function sevPill(s) { return s ? '<span class="sv s' + s + '">' + PF_SEVI[s] + " " + PF_SEVN[s] + "</span>" : '<span class="sv s0">✓ Clean</span>'; }
  function tip(t) { return ' data-tip="' + esc(t) + '"'; }
  // one-hue ramps (light → dark): blue for counts, orange for money at risk
  var RAMP = { b: ["#EEF5FE", "#cce3fd", "#9dc8f7", "#6aabf1", "#338ced", "#2370cd", "#1757ac", "#0e3d7e"], o: ["#FFF4EC", "#FDDCC6", "#F9B88E", "#F49258", "#E8702F", "#C9561C", "#A04312", "#76300B"] };
  function heatC(v, mx, h) { if (!v || !mx) return { bg: "transparent", fg: "var(--mut)" }; var R = RAMP[h || "o"], i = Math.min(R.length - 1, Math.max(1, Math.ceil(Math.sqrt(v / mx) * (R.length - 1)))); return { bg: R[i], fg: i >= 4 ? "#fff" : "#1F2340" }; }
  // horizontal bars: L = [{ name, v, sub, c }]
  function hbars(L, fmt, opt) {
    opt = opt || {}; var mx = Math.max.apply(null, L.map(function (x) { return x.v; }).concat([0])) || 1;
    xdPush({ kind: "bars", head: ["Name", "Value", "Details"], money: fmt === rs || fmt === rsF, rows: L.map(function (x) { return [stripT(x.name), +x.v || 0, x.sub || ""]; }) });
    return '<div class="hbs">' + L.map(function (x) { return '<div class="hb2"' + tip(x.name + "\n" + (x.tip || fmt(x.v))) + (x.act ? ' data-act="' + esc(x.act) + '"' : "") + '><div class="hbl"><span>' + esc(x.name) + (x.sub ? "<small>" + esc(x.sub) + "</small>" : "") + "</span><b>" + fmt(x.v) + '</b></div><div class="hbt"><i style="width:' + Math.max(x.v > 0 ? 1.5 : 0, x.v / mx * 100) + "%;background:" + (x.c || "#257de0") + '"></i></div></div>'; }).join("") + "</div>";
  }
  // columns (one series or two side by side): labels, S = [{ name, c, v: [] }]
  function cols(labels, S, fmt, h) {
    xdPush({ kind: "cols", head: [""].concat(S.map(function (s) { return stripT(s.name); })), money: /₹/.test(fmt(1000)), rows: labels.map(function (lb, i) { return [String(lb)].concat(S.map(function (s) { return +s.v[i] || 0; })); }) });
    var W = 640, H = h || 190, pl = 46, pb = 34, pt = 12, n = labels.length || 1, mx = 1; S.forEach(function (s) { s.v.forEach(function (v) { if (v > mx) mx = v; }); });
    var st = Math.pow(10, Math.floor(Math.log10(mx))), top = Math.ceil(mx / st) * st; if (top / st > 6) st *= 2; var bw = (W - pl - 8) / n, gw = Math.min(46, bw * 0.72), sw = gw / S.length;
    var o = '<svg class="cv" viewBox="0 0 ' + W + " " + H + '" role="img">';
    for (var y = 0; y <= top + 1e-9; y += st) { var yy = H - pb - (y / top) * (H - pb - pt); o += '<line x1="' + pl + '" x2="' + (W - 4) + '" y1="' + yy + '" y2="' + yy + '" class="gr" stroke="#E6E9F2"/><text x="' + (pl - 6) + '" y="' + (yy + 4) + '" class="ax" font-size="11" fill="#6B7390" text-anchor="end">' + esc(fmt(y, 1)) + "</text>"; }
    labels.forEach(function (lb, i) {
      var x0 = pl + i * bw + (bw - gw) / 2; S.forEach(function (s, k) { var v = s.v[i] || 0, bh = (v / top) * (H - pb - pt), x = x0 + k * sw; o += '<g' + tip(lb + " · " + s.name + "\n" + fmt(v)) + '><rect x="' + (x - 2) + '" y="' + pt + '" width="' + (sw + 4) + '" height="' + (H - pb - pt) + '" fill="transparent"/>' + (bh > 0 ? '<path d="M' + (x + 1) + "," + (H - pb) + "V" + (H - pb - bh + Math.min(4, bh)) + "q0,-" + Math.min(4, bh) + " " + Math.min(4, bh) + ",-" + Math.min(4, bh) + "H" + (x + sw - 1 - Math.min(4, bh)) + "q" + Math.min(4, bh) + ",0 " + Math.min(4, bh) + "," + Math.min(4, bh) + "V" + (H - pb) + 'Z" fill="' + s.c + '"/>' : "") + "</g>"; });
      if (n <= 14 || i % Math.ceil(n / 14) === 0) { var mc = Math.max(6, Math.floor(bw * (n > 14 ? Math.ceil(n / 14) : 1) / 5.7)), ws = String(lb).split(" "), l1 = "", l2 = ""; if (String(lb).length <= mc) l1 = String(lb); else { while (ws.length && (l1 ? l1.length + 1 + ws[0].length : 0) <= mc && (!l1 || l1.length + 1 + ws[0].length <= mc)) l1 += (l1 ? " " : "") + ws.shift(); l2 = ws.join(" "); if (l1.length > mc) l1 = l1.slice(0, mc - 1) + "…"; if (l2.length > mc) l2 = l2.slice(0, mc - 1) + "…"; }   // a long name goes on two lines
        [l1, l2].forEach(function (t, q) { if (t) o += '<text x="' + (pl + i * bw + bw / 2) + '" y="' + (H - pb + 14 + q * 12) + '" class="ax" font-size="11" fill="#6B7390" text-anchor="middle">' + esc(t) + "</text>"; }); }
    });
    o += '<line x1="' + pl + '" x2="' + (W - 4) + '" y1="' + (H - pb) + '" y2="' + (H - pb) + '" class="xl" stroke="#9AA3BD"/></svg>';
    if (S.length > 1) o += '<div class="lgd">' + S.map(function (s) { return '<span><i style="background:' + s.c + '"></i>' + esc(s.name) + "</span>"; }).join("") + "</div>";
    return o;
  }
  // one bar split into parts: P = [{ name, v, c }]
  function seg(P, fmt) {
    var t = P.reduce(function (a, p) { return a + Math.max(0, p.v); }, 0) || 1;
    xdPush({ kind: "seg", head: ["Part", "Value", "Share"], money: fmt === rs || fmt === rsF, pctCol: 2, rows: P.map(function (p) { return [stripT(p.name), +p.v || 0, (p.v || 0) / t]; }) });
    return '<div class="sgb2">' + P.filter(function (p) { return p.v > 0; }).map(function (p) { return '<i style="flex:' + p.v / t + " 1 0;background:" + p.c + '"' + tip(p.name + "\n" + fmt(p.v) + " · " + pc1(p.v, t)) + "></i>"; }).join("") + '</div><div class="lgd">' + P.map(function (p) { return '<span><i style="background:' + p.c + '"></i>' + esc(p.name) + " <b>" + fmt(p.v) + "</b> <small>" + pc1(p.v, t) + "</small></span>"; }).join("") + "</div>";
  }
  // heatmap table: rows R (labels), cols C (labels), val(i, j), money?
  function heat(title, RL, CL, val, money, h, rowAct) {
    var mx = 0, i, j; for (i = 0; i < RL.length; i++) for (j = 0; j < CL.length; j++) mx = Math.max(mx, val(i, j) || 0);
    var f = money ? rs : nI, rt = RL.map(function (_, i) { var s = 0; for (var j = 0; j < CL.length; j++) s += val(i, j) || 0; return s; });
    xdPush({ kind: "heat", head: [title].concat(CL), money: !!money, rows: RL.map(function (r, i) { return [String(r)].concat(CL.map(function (_, j) { return +val(i, j) || 0; })); }) });
    return '<div class="hs"><table class="ht"><tr><th class="l">' + esc(title) + "</th>" + CL.map(function (c) { return "<th" + (String(c).length > 16 ? tip(c) : "") + ">" + esc(c) + "</th>"; }).join("") + "<th>Total</th></tr>" + RL.map(function (r, i) { return '<tr><th class="l"' + (rowAct ? ' data-act="' + esc(rowAct(i)) + '" style="cursor:pointer"' : "") + ">" + esc(r) + "</th>" + CL.map(function (c, j) { var v = val(i, j) || 0, k = heatC(v, mx, h || "o"); return '<td style="background:' + k.bg + ";color:" + k.fg + '"' + tip(r + " · " + c + "\n" + (money ? rsF(v) : nI(v))) + ">" + (v ? f(v).replace("₹", "") : "·") + "</td>"; }).join("") + '<td class="tt2">' + (rt[i] ? f(rt[i]) : "—") + "</td></tr>"; }).join("") + "</table></div>";
  }
  function box(title, sub, body, cls, id) {
    id = id || "bx" + (++XDN); var T = XDQ.splice(0); XD[id] = { title: stripT(title), sub: stripT(sub), tables: T };
    return '<div class="bx ' + (cls || "") + '" id="' + id + '"><div class="bh"><div><h3>' + title + "</h3>" + (sub ? "<p>" + sub + "</p>" : "") + "</div>" + (T.length ? '<span class="bxa noexp"><button class="ic3" data-bx="' + id + '" data-bxa="ai" title="Ask AI about this">✨</button><button class="ic3" data-bx="' + id + '" data-bxa="x" title="Export this: Excel, PDF, image, CSV">⤓</button></span>' : "") + "</div>" + body + "</div>";
  }
  function kpi(l, v, s, c, t) { return '<div class="kp2 ' + (c || "") + '"' + (t ? tip(t) : "") + '><span>' + l + "</span><b>" + v + "</b>" + (s ? "<small>" + s + "</small>" : "") + "</div>"; }
  // cells: html, or { h: html shown, v: raw value for the exports }; text cells are exported without their tags
  function cv(c) { return c != null && typeof c === "object" ? c.v : pfNum(stripT(c)); }
  function pfNum(t) { var s = String(t).replace(/^—$/, "").trim(); if (!s) return ""; var m = /^(−|-)?₹?\s?([\d,]+(?:\.\d+)?)\s?(Cr|L)?$/.exec(s); if (m) { var v = +m[2].replace(/,/g, "") * (m[3] === "Cr" ? 1e7 : m[3] === "L" ? 1e5 : 1); return m[1] ? -v : v; } var p = /^(-?[\d.]+)%$/.exec(s); if (p) return { pct: +p[1] / 100 }; return s; }
  function ttable(head, rows, numFrom, act, txt) {   // numbers stand right from column numFrom on; txt = columns further right that hold text (left, may wrap)
    var cN = function (i) { return txt && txt.indexOf(i) >= 0 ? ' class="wr"' : i >= numFrom ? ' class="n"' : ""; };
     xdPush({ kind: "table", head: head.map(stripT), rows: rows.map(function (r) { return r.map(cv); }), mcol: head.map(function (_, j) { return rows.some(function (r) { var c = r[j]; return c != null && (typeof c === "object" ? c.m : /^−?₹/.test(stripT(c))); }); }) }); return '<div class="tw"><table class="tb2"><tr>' + head.map(function (h, i) { return "<th" + cN(i) + ">" + h + "</th>"; }).join("") + "</tr>" + rows.map(function (r, k) { return "<tr" + (act ? ' data-act="' + esc(act(k)) + '" class="cl"' : "") + ">" + r.map(function (c, i) { return "<td" + cN(i) + ">" + (c != null && typeof c === "object" ? c.h : c) + "</td>"; }).join("") + "</tr>"; }).join("") + "</table></div>"; }
  // the floating tooltip for every [data-tip]
  (function () {
    var T = document.createElement("div"); T.className = "tipx"; document.body.appendChild(T);
    var show = function (e) { var el = e.target.closest && e.target.closest("[data-tip]"); if (!el) { T.style.display = "none"; return; } T.textContent = el.getAttribute("data-tip"); T.style.display = "block"; var x = (e.touches ? e.touches[0].clientX : e.clientX) + 14, y = (e.touches ? e.touches[0].clientY : e.clientY) + 14, w = T.offsetWidth, hh = T.offsetHeight; if (x + w > innerWidth - 8) x = innerWidth - w - 8; if (y + hh > innerHeight - 8) y = y - hh - 26; T.style.left = x + "px"; T.style.top = y + "px"; };
    document.addEventListener("mousemove", show); document.addEventListener("touchstart", show, { passive: true }); document.addEventListener("scroll", function () { T.style.display = "none"; }, true);
  })();
