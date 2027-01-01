/* 📊 AI dashboard — shared by the analysis tools (Competition analysis, Demand forecast, Scheme ROI, …).
   A tool calls:
     AIDASH.mount({ tool: "compete", title: "Competition analysis", api: api, toast: toast, download: download,
                    tabs: [["mkt", "🧭 Market"], ...],          // tabs that can go on the dashboard (clicked one by one, their screen is read)
                    get: { ask: function () { return {text: "..."} } },   // optional: a tab's data straight from the page instead of its screen
                    focus: [["all", "Overall picture"], ...],   // optional focus presets
                    view: "view" });                             // id of the tool's main area (default "view")
   A "📊 AI dashboard" button is added to the page header. It opens: options (which tabs, focus, audience, detail, own note)
   → the tabs are read → server action aid-build (AI) → visual dashboard with KPIs, charts, tables, insights and an action plan,
   downloadable as image / PDF / web page. Built dashboards are saved per user (aid-list / aid-get / aid-del). */
(function () {
  "use strict";
  if (window.AIDASH) return;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var CSS = ".aid-btn{border:0;border-radius:99px;padding:7px 12px;font:inherit;font-size:12.5px;font-weight:800;background:rgba(255,255,255,.95);color:#2E2A8F;box-shadow:0 2px 8px rgba(20,24,51,.15);cursor:pointer;margin-right:8px;white-space:nowrap}" +
    ".aid-ov{position:fixed;inset:0;background:#EEF0F8;z-index:9999;overflow:auto;-webkit-overflow-scrolling:touch}" +
    ".aid-bar{position:sticky;top:0;z-index:2;display:flex;gap:6px;align-items:center;padding:8px 10px;background:rgba(238,240,248,.95);backdrop-filter:blur(6px);flex-wrap:wrap}" +
    ".aid-bar button{border:0;border-radius:99px;padding:7px 12px;font:inherit;font-size:12.5px;font-weight:800;background:#fff;color:#2b2f6a;box-shadow:0 1px 4px rgba(20,24,51,.1);cursor:pointer}.aid-bar .x{background:#1F2347;color:#fff}.aid-bar .on{background:#4B3FD1;color:#fff}" +
    ".aid-db{max-width:1100px;margin:0 auto;padding:0 12px 30px;font-family:Inter,Segoe UI,Roboto,Arial,sans-serif;color:#151833;font-size:14px}" +
    ".aid-dh{background:linear-gradient(135deg,#2E2A8F,#6D3FE0 60%,#A855F7);color:#fff;border-radius:20px;padding:18px 18px 16px;box-shadow:0 10px 30px rgba(60,40,180,.25)}" +
    ".aid-dh h2{margin:0;font-size:21px;line-height:1.2;color:#fff}.aid-dh .sb{opacity:.85;font-size:12.5px;margin-top:3px}.aid-dh .hl{margin-top:12px;background:rgba(255,255,255,.14);border-radius:12px;padding:9px 12px;font-size:14px;font-weight:700}" +
    ".aid-kg{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-top:12px}@media(min-width:760px){.aid-kg{grid-template-columns:repeat(4,1fr)}}" +
    ".aid-kc{background:#fff;border-radius:16px;padding:12px 12px 11px;box-shadow:0 2px 10px rgba(20,24,51,.06);border-top:4px solid #9CA3AF;position:relative}" +
    ".aid-kc .l{font-size:11.5px;color:#5F6485;font-weight:700;text-transform:uppercase;letter-spacing:.02em;padding-right:26px}.aid-kc .v{font-size:23px;font-weight:900;margin-top:4px;letter-spacing:-.01em}.aid-kc .s{font-size:11.5px;color:#6B7090;margin-top:2px}" +
    ".aid-kc .tr{position:absolute;right:10px;top:10px;font-size:12px;font-weight:900;border-radius:99px;padding:2px 7px}" +
    ".aid-cg{display:grid;grid-template-columns:1fr;gap:12px;margin-top:12px}@media(min-width:760px){.aid-cg{grid-template-columns:1fr 1fr}}" +
    ".aid-cc{background:#fff;border-radius:18px;padding:14px;box-shadow:0 2px 10px rgba(20,24,51,.06)}.aid-cc h4{margin:0 0 2px;font-size:14.5px}.aid-cc .nt{font-size:12px;color:#5F6485;margin-top:8px;background:#F5F6FB;border-radius:10px;padding:6px 9px}.aid-cc .mu{font-size:11.5px;color:#8A8FAF}" +
    ".aid-hb{display:flex;align-items:center;gap:8px;margin-top:7px;font-size:12.5px}.aid-hb .lb{width:34%;min-width:70px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#33385E}.aid-hb .tk{flex:1;display:block;background:#F1F2F9;border-radius:8px;height:16px;overflow:hidden}.aid-hb .fl{display:block;height:100%;border-radius:8px}.aid-hb .vl{min-width:54px;text-align:right;font-weight:800}" +
    ".aid-lg{display:flex;flex-wrap:wrap;gap:6px 12px;margin-top:8px;font-size:12px}.aid-lg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}" +
    ".aid-dt{width:100%;border-collapse:separate;border-spacing:0;font-size:12.5px;margin-top:6px}.aid-dt th{background:#F1F0FF;color:#2E2A8F;text-align:left;padding:7px 8px;font-size:11.5px;text-transform:uppercase}.aid-dt th:first-child{border-radius:10px 0 0 10px}.aid-dt th:last-child{border-radius:0 10px 10px 0}.aid-dt td{padding:7px 8px;border-bottom:1px solid #F0F1F7}.aid-dt .pl{border-radius:99px;padding:2px 9px;font-weight:800;font-size:11px}" +
    ".aid-in{display:grid;grid-template-columns:1fr;gap:8px;margin-top:6px}@media(min-width:760px){.aid-in{grid-template-columns:1fr 1fr}}.aid-in>div{background:#fff;border-radius:14px;padding:10px 12px;font-size:13px;border-left:5px solid #9CA3AF;box-shadow:0 1px 6px rgba(20,24,51,.05);display:flex;gap:8px}.aid-in b{font-size:17px}" +
    ".aid-ac>div{display:flex;gap:10px;align-items:flex-start;background:#fff;border-radius:14px;padding:10px 12px;margin-top:7px;font-size:13px;box-shadow:0 1px 6px rgba(20,24,51,.05)}.aid-ac .n{flex:0 0 26px;height:26px;border-radius:50%;background:#EDEBFF;color:#3C3CD6;font-weight:900;display:flex;align-items:center;justify-content:center}.aid-ac .m{font-size:11.5px;color:#6B7090;margin-top:2px}" +
    ".aid-sec{font-size:13px;font-weight:900;color:#2E2A8F;margin:18px 2px 0;text-transform:uppercase;letter-spacing:.04em}.aid-ft{font-size:11px;color:#8A8FAF;text-align:center;margin-top:16px}" +
    ".aid-op{background:#fff;border-radius:18px;padding:14px;margin-top:12px;box-shadow:0 2px 10px rgba(20,24,51,.06)}.aid-op h4{margin:0 0 6px;font-size:14px}.aid-ch{display:flex;flex-wrap:wrap;gap:7px}.aid-ch label{display:flex;align-items:center;gap:6px;border:1.5px solid #DADDF0;border-radius:99px;padding:6px 11px;font-size:12.5px;cursor:pointer;background:#fff}.aid-ch label.on{border-color:#4B3FD1;background:#F1F0FF;color:#2E2A8F;font-weight:800}.aid-ch input{display:none}" +
    ".aid-go{border:0;border-radius:14px;padding:12px 18px;font:inherit;font-size:14.5px;font-weight:900;background:linear-gradient(135deg,#4B3FD1,#7C3AED);color:#fff;cursor:pointer;width:100%;margin-top:14px}.aid-ta{width:100%;box-sizing:border-box;border:1.5px solid #DADDF0;border-radius:12px;padding:9px 11px;font:inherit;font-size:13px;min-height:56px}" +
    ".aid-sv{display:flex;gap:8px;align-items:center;border-top:1px solid #F0F1F7;padding:8px 0;font-size:13px}.aid-sv b{flex:1;cursor:pointer}.aid-sv button{border:0;background:#F4F5FB;border-radius:99px;padding:5px 10px;font:inherit;font-size:12px;cursor:pointer}" +
    ".aid-st{display:flex;gap:8px;align-items:center;font-size:13px;margin-top:8px}.aid-sp{width:16px;height:16px;border:3px solid #DCD9FF;border-top-color:#4B3FD1;border-radius:50%;animation:aidspin 1s linear infinite;flex:0 0 auto}@keyframes aidspin{to{transform:rotate(360deg)}}" +
    ".aid-warn{background:#FFF4E0;border-radius:12px;padding:9px 12px;font-size:12.5px;margin-top:10px;color:#7A4B00}";
  var PAL = ["#4B3FD1", "#12B5A5", "#F59E0B", "#EF4444", "#8B5CF6", "#0EA5E9", "#22C55E", "#EC4899", "#64748B", "#F97316"];
  var STC = { good: ["#16A34A", "#E8F7EE"], bad: ["#DC2626", "#FDECEC"], warn: ["#D97706", "#FFF4E0"], neutral: ["#6B7280", "#F1F2F9"] };
  var AUD = [["mgmt", "👔 Management / HO"], ["state", "🗺️ State team"], ["field", "🧑‍💼 Field / sales team"]];
  var DEPTH = [["full", "📊 Detailed"], ["one", "📄 One-page"]];
  function fnum(v, unit) {
    var n = +v; if (!isFinite(n)) return esc(v);
    var pct = /%/.test(unit || ""), a = Math.abs(n), t;
    if (pct) t = (Math.round(n * 10) / 10) + "%";
    else if (a >= 1e7) t = (Math.round(n / 1e5) / 100) + " Cr"; else if (a >= 1e5) t = (Math.round(n / 1e3) / 100) + " L"; else t = (Math.round(n * 100) / 100).toLocaleString("en-IN");
    return /₹|rs/i.test(unit || "") ? "₹" + t : t;
  }
  function chartSvg(c) {
    var S = c.series, L = c.labels, max = 0, i, j;
    if (!S || !S.length || !L || !L.length) return '<div class="mu">No numbers for this chart.</div>';
    if (c.type === "hbar") {
      var v = S[0].values, m = Math.max.apply(null, v.map(Math.abs)) || 1, ord = L.map(function (l, i) { return i; }).sort(function (a, b) { return v[b] - v[a]; });
      return ord.map(function (i, k) { return '<div class="aid-hb"><span class="lb" title="' + esc(L[i]) + '">' + esc(L[i]) + '</span><span class="tk"><span class="fl" style="width:' + Math.max(2, Math.abs(v[i]) / m * 100) + "%;background:" + (k === 0 ? "#16A34A" : k === ord.length - 1 && ord.length > 2 ? "#EF4444" : PAL[0]) + '"></span></span><span class="vl">' + fnum(v[i], c.unit) + "</span></div>"; }).join("");
    }
    if (c.type === "donut") {
      var vv = S[0].values.map(function (x) { return Math.max(0, x); }), tot = vv.reduce(function (a, b) { return a + b; }, 0) || 1, R0 = 60, C0 = 2 * Math.PI * R0, off = 0;
      var arcs = vv.map(function (x, i) { var len = x / tot * C0, a = '<circle r="' + R0 + '" cx="90" cy="90" fill="none" stroke="' + PAL[i % PAL.length] + '" stroke-width="26" stroke-dasharray="' + len + " " + (C0 - len) + '" stroke-dashoffset="' + (-off) + '" transform="rotate(-90 90 90)"/>'; off += len; return a; }).join("");
      return '<div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap"><svg viewBox="0 0 180 180" width="160" height="160">' + arcs + '<text x="90" y="86" text-anchor="middle" font-size="20" font-weight="900" fill="#151833">' + fnum(tot, c.unit) + '</text><text x="90" y="106" text-anchor="middle" font-size="11" fill="#6B7090">total</text></svg><div class="aid-lg" style="flex-direction:column;flex:1;min-width:140px">' +
        L.map(function (l, i) { return '<span><i style="background:' + PAL[i % PAL.length] + '"></i>' + esc(l) + " · <b>" + Math.round(vv[i] / tot * 100) + '%</b> <span style="color:#8A8FAF">(' + fnum(vv[i], c.unit) + ")</span></span>"; }).join("") + "</div></div>";
    }
    var W = 360, H = 210, pl = 40, pb = 38, pt = 14, iw = W - pl - 8, ih = H - pt - pb, stacked = c.type === "stacked";
    for (i = 0; i < L.length; i++) { var sum = 0; for (j = 0; j < S.length; j++) { var x = +S[j].values[i] || 0; if (stacked) sum += Math.max(0, x); else max = Math.max(max, x); } if (stacked) max = Math.max(max, sum); }
    max = max || 1; var nice = Math.pow(10, Math.floor(Math.log10(max))), top = Math.ceil(max / nice) * nice, y = function (v) { return pt + ih - v / top * ih; };
    var g = ""; for (i = 0; i <= 4; i++) { var gv = top * i / 4; g += '<line x1="' + pl + '" x2="' + (W - 8) + '" y1="' + y(gv) + '" y2="' + y(gv) + '" stroke="#EEF0F6"/><text x="' + (pl - 4) + '" y="' + (y(gv) + 3) + '" text-anchor="end" font-size="9" fill="#8A8FAF">' + fnum(gv, c.unit) + "</text>"; }
    var step = iw / L.length, every = Math.ceil(L.length / 8), lab = L.map(function (l, i) { return i % every ? "" : '<text x="' + (pl + step * i + step / 2) + '" y="' + (H - pb + 14) + '" text-anchor="middle" font-size="9.5" fill="#5F6485">' + esc(String(l).slice(0, 10)) + "</text>"; }).join(""), body = "";
    if (c.type === "line") {
      S.forEach(function (sr, k) { var pts = sr.values.map(function (v, i) { return (pl + step * i + step / 2) + "," + y(+v || 0); }); body += '<polyline points="' + pts.join(" ") + '" fill="none" stroke="' + PAL[k] + '" stroke-width="2.6" stroke-linejoin="round"/>' + sr.values.map(function (v, i) { return '<circle cx="' + (pl + step * i + step / 2) + '" cy="' + y(+v || 0) + '" r="3.4" fill="#fff" stroke="' + PAL[k] + '" stroke-width="2"/>' + (L.length <= 12 && k === 0 ? '<text x="' + (pl + step * i + step / 2) + '" y="' + (y(+v || 0) - 7) + '" text-anchor="middle" font-size="9" font-weight="700" fill="#33385E">' + fnum(v, c.unit) + "</text>" : ""); }).join(""); });
    } else {
      L.forEach(function (l, i) {
        var base = 0, bw = stacked ? step * 0.6 : step * 0.7 / S.length;
        S.forEach(function (sr, k) { var v = Math.max(0, +sr.values[i] || 0), x0 = stacked ? pl + step * i + step * 0.2 : pl + step * i + step * 0.15 + bw * k, y0 = stacked ? y(base + v) : y(v), h = stacked ? y(base) - y(base + v) : y(0) - y(v); body += '<rect x="' + x0 + '" y="' + y0 + '" width="' + Math.max(2, bw - 2) + '" height="' + Math.max(0, h) + '" rx="3" fill="' + PAL[k] + '"/>' + (!stacked && S.length === 1 && L.length <= 10 ? '<text x="' + (x0 + bw / 2 - 1) + '" y="' + (y0 - 4) + '" text-anchor="middle" font-size="9" font-weight="700" fill="#33385E">' + fnum(v, c.unit) + "</text>" : ""); base += v; });
      });
    }
    return '<svg viewBox="0 0 ' + W + " " + H + '" width="100%" style="display:block">' + g + body + lab + "</svg>" + (S.length > 1 ? '<div class="aid-lg">' + S.map(function (sr, k) { return '<span><i style="background:' + PAL[k] + '"></i>' + esc(sr.name) + "</span>"; }).join("") + "</div>" : "");
  }
  function pillOf(t) { var w = String(t).toLowerCase(), k = /good|achiev|up|ok|high|done|complet|green|✅|above|leader|live/.test(w) ? "good" : /bad|low|down|risk|miss|fail|red|behind|below|❌|weak|absent/.test(w) ? "bad" : /warn|medium|watch|amber|pending|hold|testing/.test(w) ? "warn" : "neutral"; return '<span class="pl" style="color:' + STC[k][0] + ";background:" + STC[k][1] + '">' + esc(t) + "</span>"; }
  function tableHtml(t) {
    var hv = t.heat >= 0 ? t.rows.map(function (r) { return parseFloat(String(r[t.heat]).replace(/[,₹%\s]/g, "")); }) : [], ok = hv.filter(isFinite), mx = Math.max.apply(null, ok.concat([0])), mn = Math.min.apply(null, ok.concat([mx]));
    return '<div style="overflow:auto"><table class="aid-dt"><tr>' + t.head.map(function (h) { return "<th>" + esc(h) + "</th>"; }).join("") + "</tr>" + t.rows.map(function (r, ri) { return "<tr>" + r.map(function (c, i) {
      if (i === t.status) return "<td>" + pillOf(c) + "</td>";
      if (i === t.heat && isFinite(hv[ri]) && mx > mn) { var k = (hv[ri] - mn) / (mx - mn); return '<td style="background:rgba(75,63,209,' + (0.08 + k * 0.42).toFixed(2) + ");font-weight:800;color:" + (k > 0.6 ? "#fff" : "#1F2347") + '">' + esc(c) + "</td>"; }
      return "<td" + (i === 0 ? ' style="font-weight:700"' : "") + ">" + esc(c) + "</td>"; }).join("") + "</tr>"; }).join("") + "</table></div>";
  }
  function dashHtml(d) {
    var tr = function (k) { if (!k.trend) return ""; var up = k.trend === "up", c = k.status === "bad" ? STC.bad : k.status === "good" ? STC.good : k.trend === "flat" ? STC.neutral : up ? STC.good : STC.bad; return '<span class="tr" style="color:' + c[0] + ";background:" + c[1] + '">' + (k.trend === "flat" ? "▬" : up ? "▲" : "▼") + "</span>"; };
    var L = function (a) { return Array.isArray(a) ? a : []; };
    return '<div class="aid-db" id="aidbody"><div class="aid-dh"><h2>📊 ' + esc(d.title) + '</h2><div class="sb">' + esc(d.subtitle || "") + "</div>" + (d.headline ? '<div class="hl">' + esc(d.headline) + "</div>" : "") + "</div>" +
      (L(d.kpis).length ? '<div class="aid-kg">' + d.kpis.map(function (k) { var c = STC[k.status] || STC.neutral; return '<div class="aid-kc" style="border-top-color:' + c[0] + '">' + tr(k) + '<div class="l">' + esc(k.label) + '</div><div class="v" style="color:' + (k.status === "neutral" || !k.status ? "#151833" : c[0]) + '">' + esc(k.value) + '</div><div class="s">' + esc(k.sub) + "</div></div>"; }).join("") + "</div>" : "") +
      (L(d.summary).length ? '<div class="aid-sec">Core summary</div><div class="aid-cc" style="margin-top:6px"><ul style="margin:4px 0;padding-left:20px;line-height:1.6">' + d.summary.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></div>" : "") +
      (L(d.charts).length ? '<div class="aid-sec">Charts</div><div class="aid-cg">' + d.charts.map(function (c) { return '<div class="aid-cc"><h4>' + esc(c.title) + '</h4><div class="mu">' + esc(c.unit || "") + "</div>" + chartSvg(c) + (c.note ? '<div class="nt">💡 ' + esc(c.note) + "</div>" : "") + "</div>"; }).join("") + "</div>" : "") +
      (L(d.insights).length ? '<div class="aid-sec">What it shows</div><div class="aid-in">' + d.insights.map(function (i) { var c = STC[i.status] || STC.neutral; return '<div style="border-left-color:' + c[0] + '"><b>' + esc(i.icon) + "</b><span>" + esc(i.text) + "</span></div>"; }).join("") + "</div>" : "") +
      (L(d.tables).length ? '<div class="aid-sec">Comparison tables</div><div class="aid-cg">' + d.tables.map(function (t) { return '<div class="aid-cc"><h4>' + esc(t.title) + "</h4>" + tableHtml(t) + "</div>"; }).join("") + "</div>" : "") +
      (L(d.actions).length ? '<div class="aid-sec">Action plan</div><div class="aid-ac">' + d.actions.map(function (a, i) { var pc = a.priority === "High" ? STC.bad : a.priority === "Medium" ? STC.warn : STC.neutral; return '<div><span class="n">' + (i + 1) + "</span><span><b>" + esc(a.text) + "</b>" + (a.priority ? ' <span style="font-size:11px;font-weight:800;border-radius:99px;padding:1px 8px;color:' + pc[0] + ";background:" + pc[1] + '">' + esc(a.priority) + "</span>" : "") + '<div class="m">' + [a.impact ? "🎯 " + esc(a.impact) : "", a.owner ? "👤 " + esc(a.owner) : "", a.when ? "📅 " + esc(a.when) : ""].filter(Boolean).join(" · ") + "</div></span></div>"; }).join("") + "</div>" : "") +
      '<div class="aid-ft">✨ AI dashboard · ' + esc(d.src || "") + (d.model ? " · " + esc(d.model) : "") + "</div></div>";
  }
  function lib(src, test) { return new Promise(function (res, rej) { if (test()) return res(); var s2 = document.createElement("script"); s2.src = src; s2.onload = function () { res(); }; s2.onerror = rej; document.head.appendChild(s2); }); }
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  // ---- reading a tab's screen: text + tables (what the person sees, all rows of each table)
  function readView(el) {
    var tables = [].slice.call(el.querySelectorAll("table")).slice(0, 12).map(function (t, k) {
      var rows = [].slice.call(t.querySelectorAll("tr")).map(function (tr) { return [].map.call(tr.children, function (c) { return c.innerText.replace(/\s+/g, " ").trim().slice(0, 80); }); }).filter(function (r) { return r.some(Boolean); });
      if (rows.length < 2) return null;
      var cap = t.closest(".tbw,.cardx,.chart,.card") || t, prev = cap.previousElementSibling, name = prev && /sh|h3|h4|title/i.test(prev.className + prev.tagName) ? prev.innerText.trim().slice(0, 80) : "Table " + (k + 1);
      return { name: name, head: rows[0], rows: rows.slice(1, 300) };
    }).filter(Boolean);
    var c = el.cloneNode(true); [].forEach.call(c.querySelectorAll("table,script,style,input,select,textarea,button,svg,.loading"), function (x) { x.remove(); });
    var text = (c.innerText || c.textContent || "").replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim().slice(0, 9000);
    var svgs = [].slice.call(el.querySelectorAll("svg text")).map(function (x) { return x.textContent.trim(); }).filter(Boolean).slice(0, 300).join(" · ");
    if (svgs) text += "\nCHART LABELS / VALUES: " + svgs.slice(0, 3000);
    return { text: text, tables: tables };
  }
  function settle(el) {   // wait until the tab has loaded (no spinner, screen not changing)
    var last = "", same = 0, t0 = Date.now();
    return new Promise(function (res) {
      (function tick() {
        var h = el.innerHTML.length + "|" + (el.querySelector(".loading,.spin") ? 1 : 0);
        if (h === last && !/\|1$/.test(h)) same++; else same = 0; last = h;
        if (same >= 3 || Date.now() - t0 > 9000) return res(); setTimeout(tick, 250);
      })();
    });
  }
  var ATTR = "data-t";
  function tabBtn(k) { return document.querySelector('.seg [' + ATTR + '="' + k + '"]') || document.querySelector("#view [" + ATTR + '="' + k + '"]') || document.querySelector("[" + ATTR + '="' + k + '"]'); }
  function activeTab(tabs) { for (var i = 0; i < tabs.length; i++) { var b = tabBtn(tabs[i][0]); if (b && /\b(on|act|active|sel)\b/.test(b.className)) return tabs[i][0]; } return ""; }

  function css() { if (!document.getElementById("aid-css")) { var st = document.createElement("style"); st.id = "aid-css"; st.textContent = CSS; document.head.appendChild(st); } }
  function mount(cfg) {
    css();
    var top = document.querySelector(".hero .top"), b = document.createElement("button");
    b.className = "aid-btn"; b.type = "button"; b.textContent = "📊 AI dashboard"; b.onclick = function () { open(cfg); };
    if (top) { var ic = top.querySelector(".hic"); top.insertBefore(b, ic || null); }
    else { b.style.cssText = "position:fixed;right:14px;bottom:18px;z-index:50"; document.body.appendChild(b); }
    cfg._btn = b; return b;
  }
  function open(cfg, startWith) {
    css();
    var api = cfg.api, toast = cfg.toast || function (m) { alert(m); }, tabs = cfg.tabs || [], focus = cfg.focus || [["all", "🧭 Overall picture"], ["risk", "⚠️ Risks & gaps"], ["opp", "🚀 Opportunities"], ["act", "✅ Action plan"]];
    ATTR = cfg.attr || "data-t";
    var O = { tabs: tabs.map(function (t) { return t[0]; }), focus: focus[0][0], aud: "mgmt", depth: "full", note: cfg.note || "" };
    try { var sv = JSON.parse(localStorage.getItem("aid-opt:" + cfg.tool) || "null"); if (sv) { O.tabs = (sv.tabs || O.tabs).filter(function (k) { return tabs.some(function (t) { return t[0] === k; }); }); if (!O.tabs.length) O.tabs = tabs.map(function (t) { return t[0]; }); O.focus = sv.focus || O.focus; O.aud = sv.aud || O.aud; O.depth = sv.depth || O.depth; } } catch (e) { }
    var ov = document.createElement("div"); ov.className = "aid-ov";
    ov.innerHTML = '<div class="aid-bar"><button class="x">✕ Close</button><span id="aidbtns"></span></div><div id="aidwrap"></div>';
    document.body.appendChild(ov); var bodyOv = document.body.style.overflow; document.body.style.overflow = "hidden";
    var W = ov.querySelector("#aidwrap"), BT = ov.querySelector("#aidbtns"), D0 = null, ID = "";
    var close = function () { ov.remove(); document.body.style.overflow = bodyOv; };
    ov.querySelector(".x").onclick = close;
    var chips = function (name, list, multi, sel) { return '<div class="aid-ch">' + list.map(function (x) { var on = multi ? sel.indexOf(x[0]) >= 0 : sel === x[0]; return '<label class="' + (on ? "on" : "") + '"><input type="' + (multi ? "checkbox" : "radio") + '" name="' + name + '" value="' + esc(x[0]) + '"' + (on ? " checked" : "") + ">" + esc(x[1]) + "</label>"; }).join("") + "</div>"; };
    function options() {
      BT.innerHTML = ""; D0 = null;
      W.innerHTML = '<div class="aid-db"><div class="aid-dh"><h2>📊 AI dashboard · ' + esc(cfg.title) + '</h2><div class="sb">Pick what goes on it — AI reads those tabs and builds KPIs, charts, comparison tables, insights and an action plan.</div></div>' +
        (tabs.length ? '<div class="aid-op"><h4>1 · Tabs to include</h4>' + chips("t", tabs, true, O.tabs) + '<div class="mu" style="font-size:11.5px;color:#8A8FAF;margin-top:6px">Each tab is opened and read as it is now — set filters on a tab first if you want only that part.</div></div>' : "") +
        '<div class="aid-op"><h4>2 · Focus</h4>' + chips("f", focus, false, O.focus) + "</div>" +
        '<div class="aid-op"><h4>3 · For whom</h4>' + chips("a", AUD, false, O.aud) + '<h4 style="margin-top:12px">4 · Detail</h4>' + chips("d", DEPTH, false, O.depth) + "</div>" +
        '<div class="aid-op"><h4>5 · Anything special? <span style="font-weight:400;color:#8A8FAF">(optional)</span></h4><textarea class="aid-ta" id="aidnote" placeholder="e.g. compare vivo with Samsung only in ₹15–25k · show states where we lose">' + esc(O.note) + "</textarea></div>" +
        '<button class="aid-go" id="aidgo">✨ Build AI dashboard</button><div id="aidsaved"></div></div>';
      [].forEach.call(W.querySelectorAll(".aid-ch input"), function (i) { i.onchange = function () { var g = i.closest(".aid-ch"); [].forEach.call(g.querySelectorAll("label"), function (l) { l.classList.toggle("on", l.querySelector("input").checked); }); }; });
      W.querySelector("#aidgo").onclick = build;
      api({ action: "aid-list", tool: cfg.tool }).then(function (r) {
        var el = W.querySelector("#aidsaved"); if (!el || !r.ok || !r.items.length) return;
        el.innerHTML = '<div class="aid-op"><h4>💾 Saved dashboards</h4>' + r.items.map(function (x) { return '<div class="aid-sv"><b data-o="' + esc(x.id) + '">📊 ' + esc(x.title) + '<br><span style="font-weight:400;font-size:11.5px;color:#8A8FAF">' + esc(new Date(x.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })) + " · " + esc(x.parts || "") + '</span></b><button data-d="' + esc(x.id) + '">🗑</button></div>'; }).join("") + "</div>";
        [].forEach.call(el.querySelectorAll("[data-o]"), function (x) { x.onclick = function () { W.innerHTML = '<div class="aid-db"><div class="aid-st"><span class="aid-sp"></span>Opening…</div></div>'; api({ action: "aid-get", id: x.dataset.o }).then(function (r) { if (!r.ok) { toast(r.error); return options(); } show(r.dash, r.id); }); }; });
        [].forEach.call(el.querySelectorAll("[data-d]"), function (x) { x.onclick = function () { api({ action: "aid-del", id: x.dataset.d }).then(function () { x.closest(".aid-sv").remove(); }); }; });
      });
    }
    function readOpts() {
      var v = function (n) { return [].map.call(W.querySelectorAll('input[name="' + n + '"]:checked'), function (i) { return i.value; }); };
      O.tabs = tabs.length ? v("t") : []; O.focus = v("f")[0] || O.focus; O.aud = v("a")[0] || O.aud; O.depth = v("d")[0] || O.depth; O.note = (W.querySelector("#aidnote") || {}).value || "";
      try { localStorage.setItem("aid-opt:" + cfg.tool, JSON.stringify({ tabs: O.tabs, focus: O.focus, aud: O.aud, depth: O.depth })); } catch (e) { }
    }
    function status(t) { var s = W.querySelector("#aidst"); if (s) s.innerHTML = '<span class="aid-sp"></span>' + esc(t); }
    function collect() {   // read each chosen tab, one by one, then put the tool back on the tab it was on
      if (cfg.sections) return Promise.resolve(cfg.sections());   // the tool hands over its own data (e.g. 🔎 BI AI Search: answer + records)
      var view = document.getElementById(cfg.view || "view"), was = activeTab(tabs), out = [], chosen = tabs.filter(function (t) { return O.tabs.indexOf(t[0]) >= 0; });
      if (!tabs.length) return Promise.resolve(view ? [Object.assign({ name: cfg.title }, readView(view))] : []);
      var p = Promise.resolve();
      chosen.forEach(function (t) {
        p = p.then(function () {
          status("Reading “" + t[1] + "”…");
          if (cfg.get && cfg.get[t[0]]) return Promise.resolve(cfg.get[t[0]]()).then(function (x) { if (x) out.push(Object.assign({ name: t[1].replace(/^\W+\s*/, "") }, x)); });
          if (cfg.server && cfg.server.indexOf(t[0]) >= 0) { out.push({ name: t[1].replace(/^\W+\s*/, ""), server: t[0] }); return; }
          var b = tabBtn(t[0]); if (!b || !view) return;
          b.click(); return sleep(350).then(function () { return settle(view); }).then(function () { var x = readView(view); if (x.text || x.tables.length) out.push(Object.assign({ name: t[1].replace(/^\W+\s*/, "") }, x)); });
        });
      });
      return p.then(function () {
        var b = was && tabBtn(was); if (b) b.click();
        if (!out.length && view) { var x = readView(view); if (x.text || x.tables.length) out.push(Object.assign({ name: cfg.title }, x)); }   // tabs not shown yet → read the screen as it is
        return out;
      });
    }
    function build() {
      readOpts();
      if (tabs.length && !O.tabs.length) return toast("Pick at least one tab");
      W.innerHTML = '<div class="aid-db"><div class="aid-dh"><h2>📊 Building your dashboard…</h2><div class="sb">' + esc(cfg.title) + ' · reading the tabs, then AI picks the KPIs, charts and actions</div></div><div class="aid-op"><div class="aid-st" id="aidst"><span class="aid-sp"></span>Starting…</div></div></div>';
      collect().then(function (secs) {
        if (!secs.length) throw new Error("Nothing to read on the chosen tabs yet.");
        status("AI is building the dashboard (20–40 s)…");
        var fl = focus.filter(function (f) { return f[0] === O.focus; })[0], au = AUD.filter(function (f) { return f[0] === O.aud; })[0];
        return api({ action: "aid-build", tool: cfg.tool, title: cfg.title, ids: cfg.ids || null, opts: { focus: fl ? fl[1] : O.focus, aud: au ? au[1] : O.aud, depth: O.depth, note: O.note }, sections: secs });
      }).then(function (r) { if (!r.ok) throw new Error(r.error); if (cfg.onbuilt) { try { cfg.onbuilt(r.id, r.dash); } catch (e) { } } show(r.dash, r.id); })
        .catch(function (e) { W.innerHTML = '<div class="aid-db"><div class="aid-warn">⚠️ ' + esc(e.message || e) + '</div><button class="aid-go" id="aidback">← Back to options</button></div>'; W.querySelector("#aidback").onclick = options; });
    }
    function show(d, id) {
      D0 = d; ID = id || ""; W.innerHTML = dashHtml(d);
      BT.innerHTML = '<button data-k="opt">⚙️ Options</button><button data-k="re">🔄 Rebuild</button><button data-k="png">🖼 Image</button><button data-k="pdf">📄 PDF</button><button data-k="html">🌐 Web page</button>';
      [].forEach.call(BT.querySelectorAll("[data-k]"), function (b) { b.onclick = function () { act(b.dataset.k); }; });
      ov.scrollTop = 0;
    }
    var name = function (ext) { return "AI_Dashboard_" + String(D0 && D0.title || cfg.title).replace(/[^A-Za-z0-9]+/g, "_").slice(0, 40) + "." + ext; };
    var dl = function (blob, n) { if (cfg.download) return cfg.download(blob, n); var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = n; document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 500); };
    var png = function () { var el = W.querySelector("#aidbody"); return lib("/vendor/html-to-image.js", function () { return window.htmlToImage; }).then(function () { return htmlToImage.toCanvas(el, { pixelRatio: 2, backgroundColor: "#EEF0F8" }); }); };
    function act(k) {
      if (k === "opt") return options();
      if (k === "re") return build();
      if (!D0) return;
      toast("Making the " + { png: "image", pdf: "PDF", html: "web page" }[k] + "…");
      if (k === "html") return dl(new Blob(['<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(D0.title) + "</title><style>" + CSS + "body{background:#EEF0F8;margin:0;padding:12px 0}</style></head><body>" + dashHtml(D0) + "</body></html>"], { type: "text/html" }), name("html"));
      png().then(function (cv) {
        if (k === "png") return cv.toBlob(function (bl) { dl(bl, name("png")); }, "image/png");
        return lib("/vendor/jspdf/jspdf.umd.min.js", function () { return window.jspdf; }).then(function () {
          var pdf = new jspdf.jsPDF({ unit: "pt", format: "a4" }), pw = pdf.internal.pageSize.getWidth(), ph = pdf.internal.pageSize.getHeight(), m = 18, iw = pw - m * 2, sc = iw / cv.width, sliceH = Math.floor((ph - m * 2) / sc), y = 0, first = true;
          while (y < cv.height) { var h = Math.min(sliceH, cv.height - y), c2 = document.createElement("canvas"); c2.width = cv.width; c2.height = h; c2.getContext("2d").drawImage(cv, 0, y, cv.width, h, 0, 0, cv.width, h); if (!first) pdf.addPage(); pdf.addImage(c2.toDataURL("image/jpeg", 0.92), "JPEG", m, m, iw, h * sc); first = false; y += h; }
          dl(pdf.output("blob"), name("pdf"));
        });
      }).catch(function () { toast("Couldn't make the file — try the web page option"); });
    }
    if (cfg.openId) { W.innerHTML = '<div class="aid-db"><div class="aid-st"><span class="aid-sp"></span>Opening…</div></div>'; api({ action: "aid-get", id: cfg.openId }).then(function (r) { if (!r.ok) { toast(r.error || "This dashboard is not there any more"); if (cfg.onmissing) cfg.onmissing(cfg.openId); return options(); } show(r.dash, r.id); }); }   // a saved dashboard, opened straight away
    else options();
  }
  window.AIDASH = { mount: mount, open: open, html: dashHtml, chart: chartSvg, css: css };
})();
