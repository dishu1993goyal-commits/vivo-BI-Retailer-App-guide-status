/* 🗺 Pictures of the Logic builder's developer pack: technical flow chart of the API, decision chart of every rule, workflow of one request, way to production.
   One drawing = a list of simple shapes → SVG (screen, .svg file) · canvas → PNG (Word, picture) · PDF (vector). Everything is taken from the approved rules
   (APILOGIC / LOGICCODE), never written by an AI, so a picture can't say something else than the code. */
(function () {
  "use strict";
  var L = window.APILOGIC, C = window.LOGICCODE, T = function (en, zh) { return { en: en, zh: zh == null ? en : zh }; };
  var K = { ink: "#1F2340", zh: "#3B4A8C", old: "#2B33A6", line: "#6F79A6", neu: "#0E7C66", neuBg: "#E6F6F1", bad: "#B42318", badBg: "#FDEEEC", ok: "#13693F", okBg: "#E9F7EE", soft: "#F4F6FB", mute: "#6B7191", white: "#FFFFFF" };
  var FONT = 'Arial,"Noto Sans","Noto Sans SC","Noto Sans CJK SC","Microsoft YaHei","PingFang SC",sans-serif', CJK = "\\u2E80-\\u9FFF\\u3000-\\u303F\\uFF00-\\uFFEF";
  var ctx0 = null, measure = function (t, s, b) { if (!ctx0) ctx0 = document.createElement("canvas").getContext("2d"); ctx0.font = (b ? "bold " : "") + "100px " + FONT; return ctx0.measureText(t).width * s / 100; };

  // ================= a drawing board: shapes + text that is measured and wrapped =================
  function Board(w, lang, M) { this.w = w; this.h = 0; this.lang = lang; this.M = M || measure; this.S = []; }
  Board.prototype = {
    two: function (c) { if (this.lang === "both" && c.both) return [[c.both, 0]]; var e = String(c.en == null ? "" : c.en), z = String(c.zh == null ? "" : c.zh); return this.lang === "en" ? [[e || z, 0]] : this.lang === "zh" ? [[z || e, 0]] : z && z !== e ? [[e, 0], [z, 1]] : [[e, 0]]; },
    wrap: function (t, s, w, b) {
      var me = this, out = [], RX = new RegExp("[" + CJK + "][，。；：、！？）”】]?|[^\\s" + CJK + "]+|\\s+", "g");
      String(t).split("\n").forEach(function (ln) {
        var cur = "", put = function (x) { if (cur && me.M(cur + x, s, b) > w) { out.push(cur.replace(/\s+$/, "")); cur = x.replace(/^\s+/, ""); } else cur += x; };
        (ln.match(RX) || [""]).forEach(function (x) { if (me.M(x, s, b) <= w) return put(x); (x.match(/[^_\/,.()|-]*[_\/,.()|-]?/g) || [x]).forEach(function (y) { if (me.M(y, s, b) <= w) return put(y); y.split("").forEach(put); }); }); out.push(cur.replace(/\s+$/, ""));
      }); return out.length ? out : [""];
    },
    // text in the chosen language(s) → lines with their size; the Chinese line under the English one is a little smaller
    block: function (c, w, o) { var me = this, R = [], h = 0, mw = 0; o = o || {}; this.two(c).forEach(function (t) { var s = (o.s || 14) * (t[1] ? 0.92 : 1), col = o.c || (t[1] ? K.zh : K.ink); if (t[1]) h += 2; me.wrap(t[0], s, w, o.b).forEach(function (l) { h += s * 1.3; mw = Math.max(mw, me.M(l, s, o.b)); R.push({ t: l, s: s, c: col, b: o.b, y: h - s * 0.32 }); }); }); return { L: R, h: h, w: mw }; },
    put: function (B, x, y, w, al) { var me = this; B.L.forEach(function (l) { if (l.t) me.S.push({ k: "t", t: l.t, s: l.s, c: l.c, b: l.b ? 1 : 0, x: al === "l" ? x : al === "r" ? x + w : x + w / 2, y: y + l.y, al: al || "c", w: me.M(l.t, l.s, l.b) }); }); },
    rect: function (x, y, w, h, o) { o = o || {}; this.S.push({ k: "r", x: x, y: y, w: w, h: h, r: o.r || 0, f: o.f || "", c: o.c || "", sw: o.sw || 1.2, d: o.d ? 1 : 0 }); },
    poly: function (P, o) { this.S.push({ k: "p", p: P, f: o.f || "", c: o.c || "", sw: o.sw || 1.2 }); },
    line: function (P, o) { o = o || {}; this.S.push({ k: "l", p: P, c: o.c || K.line, sw: o.sw || 1.4, d: o.d ? 1 : 0 }); if (o.a) { var n = P.length, a = P[n - 2], b = P[n - 1], g = Math.atan2(b[1] - a[1], b[0] - a[0]), z = 7.5, q = function (d) { return [b[0] - z * Math.cos(g + d), b[1] - z * Math.sin(g + d)]; }; this.poly([b, q(0.42), q(-0.42)], { f: o.c || K.line }); } },
    dot: function (x, y, r, f, t) { this.S.push({ k: "c", x: x, y: y, r: r, f: f }); if (t) this.S.push({ k: "t", t: String(t), s: r * 1.15, c: K.white, b: 1, x: x, y: y + r * 0.4, al: "c", w: this.M(String(t), r * 1.15, 1) }); }
  };
  var EDGE = { old: K.line, mute: K.line, neu: K.neu, bad: K.bad, ok: K.ok, end: K.old }, TONE = { old: [K.white, K.old, K.ink], neu: [K.neuBg, K.neu, K.neu], bad: [K.badBg, K.bad, K.bad], ok: [K.okBg, K.ok, K.ok], end: [K.old, K.old, K.white], mute: [K.soft, "#C3C9E2", K.mute] };

  // one box of a chart: title, small text, list → { h, draw(x, y, w, h) }
  function shape(B, n, w) {
    var t = TONE[n.tone || "old"], pad = 11, s = n.s || 14, inner = w - 2 * pad - (n.k === "start" ? 16 : 0), dec = n.k === "dec", best = null;
    if (dec) [0.5, 0.56, 0.62].forEach(function (q) { var b = B.block(n.c, w * q, { s: s, b: 1, c: n.tone === "neu" ? K.neu : "" }), sb = n.sub ? B.block(n.sub, w * q, { s: 11.5, c: K.mute }) : null, th = b.h + (sb ? sb.h + 2 : 0), h = Math.max(62, (th + 4) / (1 - Math.min(0.8, Math.max(b.w, sb ? sb.w : 0) / w)) + 6); if (!best || h < best.h) best = { b: b, sb: sb, th: th, h: h }; });
    if (dec) return { h: best.h, draw: function (x, y) { var h = best.h; B.poly([[x + w / 2, y], [x + w, y + h / 2], [x + w / 2, y + h], [x, y + h / 2]], { f: t[0], c: t[1], sw: n.tone === "neu" ? 2 : 1.3 }); B.put(best.b, x, y + (h - best.th) / 2, w); if (best.sb) B.put(best.sb, x, y + (h - best.th) / 2 + best.b.h + 2, w); if (n.no) B.dot(x + 9, y + h / 2, 9.5, t[1], n.no); } };
    var al = n.list ? "l" : n.al || "c", b = B.block(n.c, inner - (n.no && al === "l" ? 16 : 0), { s: s, b: n.b === 0 ? 0 : 1, c: n.tone && n.tone !== "old" ? t[2] : "" }), sb = n.sub ? B.block(n.sub, inner, { s: 12, c: n.tone === "end" ? "#DCE0FF" : "" }) : null, li = (n.list || []).map(function (i) { return { i: i, b: B.block(i.c, inner - 14, { s: i.s || 11.8, c: i.neu ? K.neu : "", b: i.neu ? 1 : 0 }) }; }), h = b.h + (sb ? sb.h + 3 : 0) + li.reduce(function (a, q) { return a + q.b.h + 2.5; }, 0) + (li.length ? 5 : 0) + 2 * pad - 4;
    return { h: Math.max(h, 40), draw: function (x, y, H) {
      H = H || this.h; B.rect(x, y, w, H, { r: n.k === "start" ? Math.min(22, H / 2) : 6, f: t[0], c: t[1], sw: n.tone === "neu" ? 2 : 1.3, d: n.d }); var yy = y + (li.length ? pad - 2 : (H - (b.h + (sb ? sb.h + 3 : 0))) / 2); B.put(b, x + pad + (n.k === "start" ? 8 : 0) + (n.no && al === "l" ? 16 : 0), yy, inner - (n.no && al === "l" ? 16 : 0), al); yy += b.h + 3; if (sb) { B.put(sb, x + pad + (n.k === "start" ? 8 : 0), yy, inner, al); yy += sb.h; } yy += li.length ? 3 : 0;
      li.forEach(function (q) { B.rect(x + pad + 1, yy + 5.2, 4.6, 4.6, { f: q.i.neu ? K.neu : "#9AA3C7", r: q.i.neu ? 0 : 2.3 }); B.put(q.b, x + pad + 14, yy, inner - 14, "l"); yy += q.b.h + 2.5; }); if (n.no) B.dot(x + 1, y + 1 + (al === "l" ? 12 : H / 2 - 1), 9.5, t[1], n.no);
    } };
  }
  var CW = 840, MX = 16, MW = 430, SX = 524, SW = 306;   // main column · side column
  // a chart that runs downwards; a node may have a side box (with an arrow label) that ends there or comes back
  function column(B, N, y) {
    var cx = MX + MW / 2; y = y || 6;
    N.forEach(function (n, i) {
      if (n.k === "link") { B.dot(cx, y + 13, 13, K.old, n.c); if (i) B.line([[cx, N[i - 1].yb], [cx, y - 1]], { a: 1 }); n.yb = y + 26; var tx = B.block(n.sub, 330, { s: 12, c: K.mute }); B.put(tx, cx + 22, y + 13 - tx.h / 2, 330, "l"); y += 26 + 26; return; }
      if (n.k === "stop") n.k = "start"; var a = shape(B, n, MW), s = n.side ? shape(B, Object.assign({ s: 13 }, n.side), SW) : null, h = Math.max(a.h, s ? s.h : 0), ya = y + (h - a.h) / 2, my = ya + a.h / 2;
      if (i) { var lb = N[i - 1].down; B.line([[cx, N[i - 1].yb], [cx, ya - 1]], { a: 1 }); if (lb) B.put(B.block(lb, 150, { s: 12.5, b: 1, c: K.mute }), cx + 8, N[i - 1].yb + 2, 150, "l"); } a.draw(MX, ya); n.yb = ya + a.h;
      if (s) {
        var ys = y + (h - s.h) / 2, ec = EDGE[n.side.tone || "old"], lab = B.block(n.side.lab || T(""), SX - MX - MW - 6, { s: 12.5, b: 1, c: ec === K.line ? K.mute : ec }); B.line([[MX + MW, my], [SX - 1, my]], { a: 1, c: ec }); B.put(lab, MX + MW + 2, my - lab.h - 4, SX - MX - MW - 8, "c"); s.draw(SX, ys);
        if (n.side.back) { var bt = B.lang === "both", yb = Math.max(ys + s.h + 14, n.yb + (bt ? 40 : 22)); B.line([[SX + SW / 2, ys + s.h], [SX + SW / 2, yb], [cx + 1, yb]], { a: 1, c: ec }); n.gap = Math.max(yb + 20 - Math.max(y + h, n.yb), bt ? 58 : 40); }
      }
      y = Math.max(y + h, n.yb) + (n.gap || (n.down ? (B.lang === "both" && n.down.zh !== n.down.en ? 42 : 32) : 26));
    }); B.h = Math.max(B.h, y - 18); return y;
  }

  // ================= words shared by the charts =================
  var noBr = function (t) { return String(t).replace(/ ?[（(][^()（）]*[)）]/g, "").replace(/ {2,}/g, " ").trim(); }, cut = function (t, n) { t = String(t); return t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : t; }, up = function (t) { return t ? t[0].toUpperCase() + t.slice(1) : t; };
  function cond(r, n) {   // the question of a rule; a long one points to the rule's own chart
    var e = noBr(L.whenText(r, "en")), z = noBr(L.whenText(r, "zh")), w = scope(r), t = T(r.id + ": " + up(e) + (w ? "\n(" + w.en + ")" : "") + "?", r.id + "：" + z + (w ? "（" + w.zh + "）" : "") + "？");
    return Object.assign(n, t.en.length <= 95 ? { c: t } : { c: T("Rule " + r.id + " applies?", "规则 " + r.id + " 是否生效？"), sub: T("see the chart “Decision inside rule " + r.id + "”", "见“规则 " + r.id + " 的判断流程”") });
  }
  function scope(r) { var e = L.whoText(r, "en"), z = L.whoText(r, "zh"); return e === "every partner" ? null : T(cut(e, 120), cut(z, 70)); }
  function nameOf(c, kind) { return c.slice(0, 2) === "S_" ? (L.CHECKS[c].msg ? "“" + L.CHECKS[c].msg + "”" : "not blocked by this partner") : c; }
  function failTxt(r, kind) { var t = r.then; return kind === "json" ? T("errorCode " + t.code + (t.msg ? "\n“" + cut(t.msg, 90) + "”" : "")) : T(L.soapFail(r, "en"), L.soapFail(r, "zh")); }
  function okTxt(api, kind) { var A = L.APIS[api]; return kind === "json" ? T("code 200 · processStatus true") : A.d === "r" || A.z ? T("ResponseCode 0 · success", "ResponseCode 0 · 成功") : /flag/.test(A.res) ? T("ResponseCode 1 · success", "ResponseCode 1 · 成功") : T("Status 1 · Success"); }
  var DO = { q: T("Nothing is saved — this API only looks", "不保存任何数据（仅查询）"), b: T("Save the business and block the IMEI", "保存业务并锁定 IMEI"), r: T("Release the IMEI", "解绑 IMEI") };
  // APIs that are treated alike by the rules and have the same present checks
  function groups(set) { var R = C.rules(set), G = []; [].concat.apply([], R.map(function (r) { return r.apis; })).filter(function (a, i, X) { return X.indexOf(a) === i; }).forEach(function (a) { var ids = R.filter(function (r) { return r.apis.indexOf(a) >= 0; }).map(function (r) { return r.id; }).join(","), g = G.filter(function (z) { return z.ids === ids; })[0]; if (g) g.apis.push(a); else G.push({ ids: ids, apis: [a] }); }); return G; }

  // ================= A · technical flow chart of the API =================
  function apiFlow(set, g) {
    var kind = set.kind, J = kind === "json", api = g.apis[0], A = L.APIS[api], R = C.rules(set).filter(function (r) { return r.apis.indexOf(api) >= 0; }), by = function (d, at) { return R.filter(function (r) { return r.then.do === d && (!at || (r.then.at || "after") === at); }); }, N = [], yes = T("Yes", "是"), no = T("No", "否"), sk = {}, au = A.c.filter(function (c) { return L.AUTH[c]; }), F = C.used(Object.assign({}, set, { rules: R })).facts;
    N.push({ k: "start", tone: "end", c: T((J ? "POST " : "SOAP ") + (J ? "/" + api : api), (J ? "POST " : "SOAP ") + (J ? "/" + api : api)), sub: T("request of the partner" + (g.apis.length > 1 ? "\nsame way, each with its own checks: " + g.apis.slice(1).join(", ") : ""), "合作方请求" + (g.apis.length > 1 ? "\n以下接口同理（各自的现有校验不同）：" + g.apis.slice(1).join("、") : "")) });
    N.push({ k: "step", c: J ? T("Gateway and partner check", "网关与合作方校验") : T("User and mandatory fields", "用户与必填项校验"), sub: J ? T("signature, mandatory fields, companyName, password", "签名、必填参数、companyName、password") : T("user ID, password, mandatory fields", "用户名、密码、必填参数"), side: { lab: T("fails", "失败"), tone: "mute", c: T("Present error, as today", "返回现有错误，与现状一致"), sub: J ? T(au.join(", ")) : T("Status −1 / 0", "Status −1 / 0") } });
    N.push({ k: "step", tone: "neu", c: T("NEW: fill Facts from vWork data", "新增：用 vWork 数据填充 Facts"), sub: F.length ? T(F.map(function (f) { return C.FLD[f][0]; }).filter(function (f, i, X) { return X.indexOf(f) === i; }).join(", ")) : T("no extra data needed", "无需额外数据") });
    by("reject", "before").forEach(function (r) { N.push(cond(r, { k: "dec", tone: "neu", down: no, side: { lab: yes, tone: "bad", c: T("NEW: refuse", "新增：拒绝"), sub: failTxt(r, kind) } })); });
    R.forEach(function (r) {
      if (r.then.do === "skip") { var X = r.then.checks.filter(function (c) { return A.c.indexOf(c) >= 0; }); X.forEach(function (c) { (sk[c] = sk[c] || []).push(r.id); }); N.push(cond(r, { k: "dec", tone: "neu", down: no, side: { lab: yes, tone: "neu", back: 1, c: T("NEW: remember to skip", "新增：标记需跳过的校验"), list: X.map(function (c) { return { c: T(nameOf(c, kind)), neu: 1 }; }) } })); }
      if (r.then.do === "pass") N.push(cond(r, { k: "dec", tone: "neu", down: no, side: { lab: yes, tone: "ok", c: T("NEW: answer success at once", "新增：直接返回成功"), sub: T(okTxt(api, kind).en + "\nnothing is saved or changed again", okTxt(api, kind).zh + "\n不重复办理，不修改数据") } }));
    });
    var ms = by("message"), pc = A.c.filter(function (c) { return !L.AUTH[c]; });
    N.push({ k: "step", c: T("Present business checks, in today's order", "现有业务校验，顺序不变"), list: pc.map(function (c) { return { c: sk[c] ? { en: nameOf(c, kind) + "  → skipped by " + sk[c].join(" / "), zh: nameOf(c, kind) + "  → " + sk[c].join(" / ") + " 跳过", both: nameOf(c, kind) + "  → " + sk[c].join(" / ") + " skip 跳过" } : T(nameOf(c, kind)), neu: !!sk[c] }; }), down: T("all OK", "全部通过"), side: { lab: T("one fails", "不通过"), tone: ms.length ? "neu" : "mute", c: ms.length ? T("Present errorCode, NEW text", "错误码不变，新增文案") : T("Present error, as today", "返回现有错误，与现状一致"), sub: ms.length ? T(ms.map(function (r) { return r.id + " → " + nameOf(r.then.on, kind) + ": “" + cut(r.then.msg, 80) + "”"; }).join("\n")) : null } });
    by("reject", "after").forEach(function (r) { N.push(cond(r, { k: "dec", tone: "neu", down: no, side: { lab: yes, tone: "bad", c: T("NEW: refuse", "新增：拒绝"), sub: failTxt(r, kind) } })); });
    N.push({ k: "step", c: DO[A.d] }); N.push({ k: "stop", tone: "end", c: T("Answer: success", "返回：成功"), sub: okTxt(api, kind) });
    var no9 = 0; N.forEach(function (n) { if (n.k === "step" || n.k === "dec") n.no = ++no9; });
    return { id: "flow_" + api, cap: T("Flow chart: " + api, "流程图：" + api), draw: function (lang, M) {
      var cp = function (X) { return X.map(function (n) { return Object.assign({}, n, n.side ? { side: Object.assign({}, n.side) } : {}); }); }, one = function (X) { var b = new Board(CW, lang, M); legend(b); b.y = column(b, cp(X), 34); return b; }, B = one(N), y, parts = [B];
      if (B.y > 1290) {   // too tall for one page: cut between two steps, at the place that makes both parts about equal
        var best = null; for (var i = 2; i < N.length - 1; i++) { var a1 = one(N.slice(0, i).concat({ k: "link", c: "A", sub: T("goes on in part 2", "接第 2 部分") })), a2 = one([{ k: "link", c: "A", sub: T("from part 1", "接第 1 部分") }].concat(N.slice(i))), mx = Math.max(a1.y, a2.y + 40); if (!best || mx < best.m) best = { m: mx, p: [a1, a2] }; } parts = best.p; B = parts[1];
      }
      y = B.y; var lg = B.block(T("NEW: when a rule changed the answer, write its number in the EMI log, e.g. " + (set.no || "LG") + "/" + R[0].id, "新增：规则改变返回结果时，在 EMI log 中记录规则编号，如 " + (set.no || "LG") + "/" + R[0].id), CW - 60, { s: 12.5, b: 1, c: K.neu }); B.rect(MX, y - 6, CW - 2 * MX, lg.h + 14, { f: K.neuBg, c: K.neu, r: 6, d: 1 }); B.put(lg, MX + 12, y + 1, CW - 60, "l"); B.h = y + lg.h + 12; return parts;
    } };
  }
  function legend(B) { var x = MX, it = [[K.white, K.old, T("present, stays as it is", "现有逻辑，不变")], [K.neuBg, K.neu, T("NEW", "新增")], [K.badBg, K.bad, T("NEW: refuse", "新增：拒绝")]]; it.forEach(function (i) { B.rect(x, 5, 18, 12, { f: i[0], c: i[1], sw: 1.6, r: 2 }); var t = B.lang === "both" ? T(i[2].en + " / " + i[2].zh) : i[2], b = B.block(t, 400, { s: 12, c: K.mute }); B.put(b, x + 24, 3, 400, "l"); x += 24 + b.w + 24; }); }

  // ================= B · how one rule is decided =================
  function ruleFlow(set, r) {
    var kind = set.kind, D = [], sc = function (s, en, zh) { var t = s.list.slice(0, 5).join(", ") + (s.list.length > 5 ? " … (" + s.list.length + ")" : ""); return s.mode === "only" ? T(en + " is " + t + "?", zh + "为 " + t + "？") : T(en + " is not " + t + "?", zh + "不为 " + t + "？"); };
    D.push(T("API is " + (r.apis.length > 4 ? r.apis.slice(0, 3).join(", ") + " … (" + r.apis.length + " APIs)" : r.apis.join(" / ")) + "?", "接口为 " + (r.apis.length > 4 ? r.apis.slice(0, 3).join("、") + " …（共 " + r.apis.length + " 个）" : r.apis.join(" / ")) + "？")); if (r.partners.mode !== "all") D.push(sc(r.partners, "Partner (companyName)", "合作方（companyName）")); if (r.states.mode !== "all") D.push(sc(r.states, "State company", "州公司")); if (r.models.mode !== "all") D.push(sc(r.models, "Model", "机型"));
    if (r.from || r.to) D.push(T("Request date " + (r.from ? "on / after " + r.from : "") + (r.from && r.to ? " and " : "") + (r.to ? "until " + r.to : "") + "?", "请求日期" + (r.from ? "不早于 " + r.from : "") + (r.from && r.to ? "，且" : "") + (r.to ? "不晚于 " + r.to : "") + "？")); if (r.old === "new" && r.from) D.push(T("IMEI blocked on / after " + r.from + "?", "IMEI 于 " + r.from + " 及之后锁定？"));
    var or = r.when.length > 1, W = or ? r.when.map(function (g) { return T(up(noBr(g.map(function (c) { return L.condText(c, "en", r.days); }).join(" AND "))) + "?", noBr(g.map(function (c) { return L.condText(c, "zh", r.days); }).join(" 且 ")) + "？"); }) : (r.when[0] || []).map(function (c) { return T(up(noBr(L.condText(c, "en", r.days))) + "?", noBr(L.condText(c, "zh", r.days)) + "？"); });
    var t = r.then, res = t.do === "skip" ? { c: T(r.id + " applies: skip " + (t.checks.length > 1 ? "these checks" : "this check"), r.id + " 生效：跳过以下校验"), list: t.checks.map(function (c) { return { c: T(nameOf(c, kind)), neu: 1 }; }), tone: "neu" } : t.do === "reject" ? { c: T(r.id + " applies: refuse the request", r.id + " 生效：拒绝请求"), sub: failTxt(r, kind), tone: "bad" } : t.do === "pass" ? { c: T(r.id + " applies: answer success, change nothing", r.id + " 生效：直接返回成功，不重复办理"), tone: "ok" } : { c: T(r.id + " applies: new text for " + nameOf(t.on, kind), r.id + " 生效：修改 " + nameOf(t.on, kind) + " 的文案"), sub: T("“" + cut(t.msg, 120) + "”"), tone: "neu" };
    return { id: "rule_" + r.id, cap: T("Decision inside rule " + r.id, "规则 " + r.id + " 的判断流程"), draw: function (lang, M) {
      var B = new Board(CW, lang, M), x = 46, w = 420, cx = x + w / 2, bus = 498, y = 8, yes = T("Yes", "是"), no = T("No", "否"), lab = function (c, px, py, al, col) { B.put(B.block(c, 60, { s: 12.5, b: 1, c: col || K.mute }), px, py, 60, al); }, gap = lang === "both" ? 40 : 31, prev, ors = [], first = null;
      var st = shape(B, { k: "start", tone: "end", c: T("Request r + Facts f + time now", "请求 r + 数据 f + 当前时间 now"), s: 13.5 }, w); st.draw(x, y); prev = y + st.h; y += st.h + 24;
      D.map(function (c) { return [c, 0]; }).concat(W.map(function (c, i) { return [c, or ? (i === W.length - 1 ? 2 : 1) : 0]; })).forEach(function (q, i) {
        var a = shape(B, { k: "dec", tone: "neu", c: q[0], s: 13.5, no: i + 1 }, w), my = y + a.h / 2; B.line([[cx, prev], [cx, y - 1]], { a: 1 }); if (i) lab(D.length + (or ? 0 : 0) > i - 0 || !or || i === D.length ? yes : no, cx + 8, prev + 2, "l"); a.draw(x, y); if (first == null) first = my;
        if (q[1] === 1) { ors.push(my); lab(yes, x - 36, my - (lang === "both" ? 36 : 20), "l", K.neu); } else { B.line([[x + w, my], [bus, my]]); lab(no, x + w - 26, my - (lang === "both" ? 38 : 21), "c"); }   // “no” leaves to the right, the “yes” of an OR part to the left
        prev = y + a.h; y += a.h + gap;
      });
      var a2 = shape(B, Object.assign({ k: "step" }, res, { s: 13.5 }), w), note = shape(B, { k: "step", tone: "mute", c: T(r.id + " doesn't apply", r.id + " 不生效"), sub: T("today's logic runs, nothing changes", "沿用现有逻辑，结果不变"), s: 13.5 }, CW - bus - 34 - MX), unk = B.block(r.unknown === "apply" ? T("Data can't be read (null)? The rule applies.", "数据读取失败（null）时：本规则生效。") : T("Data can't be read (null)? Counts as “No”.", "数据读取失败（null）时：按“否”处理。"), CW - bus - 34 - MX, { s: 12, c: K.mute });
      B.line([[cx, prev], [cx, y - 1]], { a: 1, c: K.neu }); lab(yes, cx + 8, prev + 2, "l", K.neu); a2.draw(x, y); if (ors.length) ors.forEach(function (m) { B.line([[x, m], [x - 30, m], [x - 30, y + a2.h / 2], [x - 1, y + a2.h / 2]], { a: 1, c: K.neu }); });
      var ny = y + Math.max(0, (a2.h - note.h) / 2); B.line([[bus, first], [bus, ny + note.h / 2], [bus + 33, ny + note.h / 2]], { a: 1 }); note.draw(bus + 34, ny); B.put(unk, bus + 34, ny + note.h + 6, CW - bus - 34 - MX, "l"); B.h = Math.max(y + a2.h, ny + note.h + 6 + unk.h) + 8; return [B];
    } };
  }

  // ================= C · workflow of one request: who calls whom =================
  function seqFlow(set, c) {
    var kind = set.kind, J = kind === "json", N = C.cname(set), R = C.rules(set), n = c.next, d = L.APIS[c.api].d, hit = R.filter(function (r) { var h = c.hooks || {}; return h.before === r.id || h.after === r.id || h.pass === r.id || r.then.do === "skip" && L.match(r, c.api, c.req, c.facts, L.ms(c.now)).hit || n.reworded === r.id; })[0] || R.filter(function (r) { return r.id === c.rule; })[0] || R[0], act = hit.then.do, cmp = c.req.companyName || c.req.strUID || c.req.userID || "Benow", hk = J ? { reject: hit.then.at === "before" ? "before" : "after", skip: "skip", pass: "alreadyDone", message: "text" }[act] : { reject: hit.then.at === "before" ? "Before" : "After", skip: "Skip", pass: "AlreadyDone", message: "Text" }[act];
    var LN = J ? [T("Partner system", "合作方系统"), T("vivo gateway", "vivo 网关"), T("EMI Business API", "EMI 业务接口"), T("NEW: " + N, "新增：" + N), T("vWork data", "vWork 数据")] : [T("Partner system", "合作方系统"), T("ImeiService.asmx"), T("NEW: " + N, "新增：" + N), T("vWork data", "vWork 数据")], P = 0, G = J ? 1 : -1, A = J ? 2 : 1, U = J ? 3 : 2, V = J ? 4 : 3, S = [], m = function (a, b, en, zh, k, dash) { S.push({ a: a, b: b, c: T(en, zh), k: k, d: dash }); };
    var fl = C.used(set).facts.filter(function (f) { return c.facts[f] !== undefined && c.facts[f] !== ""; }).map(function (f) { return C.FLD[f][0] + " = " + c.facts[f]; }).slice(0, 5).join(", ") || "no extra data";
    m(P, J ? G : A, c.api + "\nIMEI 861234567890127\n" + cmp, c.api + "\nIMEI 861234567890127\n" + cmp); if (J) m(G, A, "signature OK → forward", "签名通过 → 转发"); m(A, A, J ? "mandatory fields, companyName, password" : "user, password, mandatory fields", J ? "必填参数、companyName、password" : "用户名、密码、必填参数"); m(A, V, "read the IMEI's data", "读取 IMEI 数据"); m(V, A, fl, fl, "neu", 1);
    var sx = act === "skip" ? hit.then.checks.filter(function (x) { return L.APIS[c.api].c.indexOf(x) >= 0; }) : [], early = act === "reject" && hit.then.at === "before" || act === "pass"; if (act === "skip" || early) { m(A, U, hk + "(r, f, now)", hk + "(r, f, now)", "neu"); m(U, A, act === "skip" ? hit.id + " applies → skip " + (sx.length > 1 ? sx.length + " checks" : nameOf(sx[0] || "", kind)) : act === "pass" ? hit.id + " applies → true" : hit.id + " applies → Reject", act === "skip" ? hit.id + " 生效 → 跳过 " + (sx.length > 1 ? sx.length + " 项校验" : nameOf(sx[0] || "", kind)) : act === "pass" ? hit.id + " 生效 → true" : hit.id + " 生效 → Reject", "neu", 1); }
    if (!early) m(A, A, act === "message" ? "present checks → one fails" : act === "skip" ? "present checks, without the skipped ones → all OK" : "present checks → all OK", act === "message" ? "现有校验 → 不通过" : act === "skip" ? "现有校验（不含已跳过的）→ 全部通过" : "现有校验 → 全部通过"); if (act === "reject" && !early || act === "message") { m(A, U, hk + (act === "message" ? "(error, r, f, now)" : "(r, f, now)"), hk + (act === "message" ? "(error, r, f, now)" : "(r, f, now)"), "neu"); m(U, A, hit.id + (act === "message" ? " applies → new text" : " applies → Reject"), hit.id + (act === "message" ? " 生效 → 新文案" : " 生效 → Reject"), "neu", 1); }
    if (n.ok && !n.already && d !== "q") m(A, V, d === "r" ? "release the IMEI" : "save the business, block the IMEI", d === "r" ? "解绑 IMEI" : "保存业务并锁定 IMEI"); m(A, V, "EMI log: " + (set.no || "LG") + "/" + hit.id, "EMI log：" + (set.no || "LG") + "/" + hit.id, "neu"); m(A, P, n.ok ? okTxt(c.api, kind).en + (n.already ? " (nothing changed)" : "") : kind === "json" ? "code 30000 · " + n.errorCode : L.codeName(c.api) + " " + n.code + (n.message ? " · “" + cut(n.message, 60) + "”" : ""), n.ok ? okTxt(c.api, kind).zh + (n.already ? "（未做变更）" : "") : kind === "json" ? "code 30000 · " + n.errorCode : L.codeName(c.api) + " " + n.code + (n.message ? " · “" + cut(n.message, 60) + "”" : ""), n.ok ? "ok" : "bad", 1);
    return { id: "workflow", cap: T("Workflow of one request (" + c.id + ", " + c.api + ")", "单次请求的处理流程（" + c.id + "，" + c.api + "）"), draw: function (lang, M) {
      var B = new Board(CW, lang, M), k = LN.length, step = (CW - 20) / k, X = LN.map(function (z, i) { return 10 + step * (i + 0.5); }), hb = LN.map(function (z, i) { return B.block(z, step - 26, { s: 13, b: 1, c: i === U ? K.neu : K.white }); }), hh = Math.max.apply(null, hb.map(function (b) { return b.h; })) + 16, y = hh + 26, no = 0;
      S.forEach(function (s) {
        var col = s.k === "neu" ? K.neu : s.k === "bad" ? K.bad : s.k === "ok" ? K.ok : K.old, self = s.a === s.b, x1 = X[s.a], x2 = X[s.b], w = self ? step * 1.75 : Math.abs(x2 - x1) - 34, tb = B.block(s.c, Math.max(w, 118), { s: 12, b: s.k ? 1 : 0, c: s.k ? col : "" }); no++;
        if (self) { var hs = Math.max(26, tb.h + 4); B.line([[x1, y], [x1 + 24, y], [x1 + 24, y + 20], [x1 + 3, y + 20]], { a: 1, c: col }); B.rect(x1 + 30, y - 4, tb.w + 6, tb.h + 3, { f: K.white }); B.put(tb, x1 + 33, y - 3, Math.max(w, 118), "l"); B.dot(x1 - 13, y + 8, 8.5, col, no); y += hs + 14; }
        else { var mid = (x1 + x2) / 2, bw = Math.max(w, 118); y += tb.h; B.rect(mid - tb.w / 2 - 3, y - tb.h - 1, tb.w + 6, tb.h + 1, { f: K.white }); B.put(tb, mid - bw / 2, y - tb.h - 1, bw, "c"); y += 5; B.line([[x1 + (x2 > x1 ? 2 : -2), y], [x2 + (x2 > x1 ? -2 : 2), y]], { a: 1, c: col, d: s.d, sw: s.k ? 1.8 : 1.4 }); B.dot(x1 + (x2 > x1 ? 13 : -13), y, 8.5, col, no); y += 19; }
      });
      B.h = y + 4; var pre = new Board(CW, lang, M); X.forEach(function (x, i) { pre.line([[x, hh], [x, B.h - 2]], { c: i === U ? "#9CCFC2" : "#C3C9E2", d: 1, sw: 1.2 }); pre.rect(x - step / 2 + 6, 2, step - 12, hh - 2, { f: i === U ? K.neuBg : K.old, c: i === U ? K.neu : K.old, r: 6, sw: i === U ? 2 : 1 }); pre.put(hb[i], x - step / 2 + 13, 2 + (hh - 2 - hb[i].h) / 2, step - 26, "c"); }); B.S = pre.S.concat(B.S); return [B];
    } };
  }

  // ================= D · from this document to production =================
  function rollOut(set, n) {
    var J = set.kind === "json", N = C.cname(set) + (J ? ".java" : ".cs"), P = [["BI", T("Rules and " + n + " examples approved", "确认规则及 " + n + " 条用例"), T("this document", "本文档")], ["DEV", T("Add " + N, "加入 " + N), T("fill Facts from data the present checks already read", "用现有校验已读取的数据填充 Facts")], ["DEV", T("Run " + (J ? "main()" : "Main()"), "运行 " + (J ? "main()" : "Main()")), T("every line must say PASS", "每行均须输出 PASS")], ["DEV", T("Call the hooks, behind a switch", "接入调用点，并加开关"), T("switch off = today's logic", "关闭开关 = 现有逻辑")], ["DEV", T("UAT: switch on", "UAT：打开开关"), T("run the " + n + " test cases", "执行 " + n + " 条测试用例")], ["BI", T("BI checks UAT and signs", "BI 验证 UAT 并签字"), T("same cases, real test IMEIs", "同一批用例，使用真实测试 IMEI")], ["DEV", T("Production: switch on", "生产环境：打开开关"), T("after BI's confirmation", "BI 确认后")], ["BOTH", T("Watch the EMI log for 3 days", "连续 3 天观察 EMI log"), T((set.no || "LG") + "/R… shows each use; switch off = roll-back", (set.no || "LG") + "/R… 为规则命中记录；关闭开关即回滚")]], WHO = { BI: [T("BI team", "BI 团队"), "#5B2BA6", "#F4F1FC"], DEV: [T("vivo IT", "vivo IT"), K.old, "#EEF0FF"], BOTH: [T("Both", "双方"), K.neu, K.neuBg] };
    return { id: "way_to_production", cap: T("From this document to production", "从本文档到上线"), draw: function (lang, M) {
      var B = new Board(CW, lang, M), w = 186, g = (CW - 12 - 4 * w) / 3, y = 6, rows = [P.slice(0, 4), P.slice(4)], no = 0; rows.forEach(function (R, ri) {
        var Z = R.map(function (p) { return [B.block(WHO[p[0]][0], w - 44, { s: 11.5, b: 1, c: WHO[p[0]][1] }), B.block(p[1], w - 22, { s: 13, b: 1 }), B.block(p[2], w - 22, { s: 11.5, c: K.mute })]; }), h = Math.max.apply(null, Z.map(function (z) { return z[0].h + z[1].h + z[2].h; })) + 30;
        R.forEach(function (p, i) { var x = 6 + i * (w + g), k = WHO[p[0]], z = Z[i]; no++; B.rect(x, y, w, h, { f: k[2], c: k[1], r: 8, sw: 1.4 }); B.dot(x + 16, y + 9 + z[0].h / 2, 9.5, k[1], no); B.put(z[0], x + 31, y + 9, w - 44, "l"); B.put(z[1], x + 11, y + 17 + z[0].h, w - 22, "l"); B.put(z[2], x + 11, y + 20 + z[0].h + z[1].h, w - 22, "l"); if (i < 3) B.line([[x + w + 2, y + h / 2], [x + w + g - 2, y + h / 2]], { a: 1 }); });
        if (!ri) { var x9 = 6 + 3 * (w + g) + w / 2; B.line([[x9, y + h], [x9, y + h + 14], [6 + w / 2, y + h + 14], [6 + w / 2, y + h + 27]], { a: 1 }); } y += h + 28;
      }); B.h = y - 22; return [B];
    } };
  }
  // all pictures of one logic, in the order of the document
  function charts(set, cases) {
    var R = C.rules(set), G = groups(set), K0 = cases || [], mm = K0.filter(function (c) { return c.changed && c.tag === "main"; }), m = mm.filter(function (c) { return L.APIS[c.api].d !== "q"; })[0] || mm[0] || K0.filter(function (c) { return c.changed; })[0] || K0[0]; if (!R.length) return { flow: [], rules: [], seq: null, way: null, groups: [] };
    return { groups: G, flow: G.slice(0, 3).map(function (g) { return apiFlow(set, g); }), rules: R.slice(0, 5).map(function (r) { return ruleFlow(set, r); }), seq: m ? seqFlow(set, m) : null, way: rollOut(set, K0.length) };
  }

  // ================= shapes → SVG · PNG · PDF =================
  var xe = function (s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }, f1 = function (n) { return Math.round(n * 10) / 10; };
  function svg(B, o) {
    o = o || {}; var P = function (p) { return p.map(function (q) { return f1(q[0]) + "," + f1(q[1]); }).join(" "); }, h = Math.ceil(B.h);
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + B.w + " " + h + '"' + (o.style ? ' style="' + o.style + '"' : ' width="' + B.w + '" height="' + h + '"') + ' role="img" aria-label="' + xe(o.alt || "") + '" font-family=\'' + FONT + "'>" + '<rect width="' + B.w + '" height="' + h + '" fill="#fff"/>' + B.S.map(function (s) {
      var st = (s.f ? ' fill="' + s.f + '"' : ' fill="none"') + (s.c && s.k !== "t" ? ' stroke="' + s.c + '" stroke-width="' + s.sw + '"' : "") + (s.d ? ' stroke-dasharray="5 4"' : "");
      if (s.k === "r") return '<rect x="' + f1(s.x) + '" y="' + f1(s.y) + '" width="' + f1(s.w) + '" height="' + f1(s.h) + '"' + (s.r ? ' rx="' + s.r + '"' : "") + st + "/>"; if (s.k === "p") return '<polygon points="' + P(s.p) + '"' + st + ' stroke-linejoin="round"/>'; if (s.k === "l") return '<polyline points="' + P(s.p) + '"' + st + ' stroke-linejoin="round"/>'; if (s.k === "c") return '<circle cx="' + f1(s.x) + '" cy="' + f1(s.y) + '" r="' + s.r + '"' + st + "/>";
      return '<text x="' + f1(s.x) + '" y="' + f1(s.y) + '" font-size="' + f1(s.s) + '" fill="' + s.c + '"' + (s.b ? ' font-weight="700"' : "") + (s.al === "c" ? ' text-anchor="middle"' : s.al === "r" ? ' text-anchor="end"' : "") + (s.t.length > 3 ? ' textLength="' + f1(s.w) + '" lengthAdjust="spacingAndGlyphs"' : "") + ">" + xe(s.t) + "</text>";
    }).join("") + "</svg>";
  }
  function paint(g, B, k, dy) {   // onto a canvas
    g.save(); g.scale(k, k); g.translate(0, dy || 0); var path = function (p, cl) { g.beginPath(); p.forEach(function (q, i) { if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); if (cl) g.closePath(); }, ink = function (s) { if (s.f) { g.fillStyle = s.f; g.fill(); } if (s.c) { g.strokeStyle = s.c; g.lineWidth = s.sw; g.setLineDash(s.d ? [5, 4] : []); g.lineJoin = "round"; g.stroke(); } };
    B.S.forEach(function (s) {
      if (s.k === "r") { var r = Math.min(s.r, s.w / 2, s.h / 2), x = s.x, y = s.y, w = s.w, h = s.h; g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); ink(s); }
      else if (s.k === "p") { path(s.p, 1); ink(s); } else if (s.k === "l") { path(s.p); ink(s); } else if (s.k === "c") { g.beginPath(); g.arc(s.x, s.y, s.r, 0, 6.2832); ink(s); }
      else { g.font = (s.b ? "bold " : "") + f1(s.s) + "px " + FONT; g.fillStyle = s.c; g.textAlign = s.al === "c" ? "center" : s.al === "r" ? "right" : "left"; g.textBaseline = "alphabetic"; g.fillText(s.t, s.x, s.y); }
    }); g.restore();
  }
  function canvas(L1, scale) {   // one or several boards under each other; stays within what a phone can draw
    var w = L1[0].w, h = L1.reduce(function (a, B) { return a + Math.ceil(B.h) + 22; }, -22), k = Math.min(scale || 2.4, Math.sqrt(15e6 / (w * h)), 8000 / h), cv = document.createElement("canvas"), y = 0; cv.width = Math.round(w * k); cv.height = Math.round(h * k); var g = cv.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height); L1.forEach(function (B) { paint(g, B, k, y); y += Math.ceil(B.h) + 22; }); return cv;
  }
  function png(B, scale) { var cv = canvas(Array.isArray(B) ? B : [B], scale), u = cv.toDataURL("image/png"), o = { b64: u.split(",")[1] || "", w: cv.width, h: cv.height }; cv.width = cv.height = 0; if (o.b64.length < 200) throw new Error("This device couldn't draw the flow chart"); return o; }
  // all charts under each other with their titles: one picture to share
  function poster(F, lang, title, M) { var L1 = [], cap = function (c, s, col, h) { var b = new Board(CW, lang, M), t = b.block(c, CW - 2 * MX, { s: s, b: 1, c: col }); b.put(t, MX, h, CW - 2 * MX, "l"); b.h = t.h + h; return b; }; L1.push(cap(title, 19, K.old, 12)); F.forEach(function (f) { var P = f.draw(lang, M); P.forEach(function (b, i) { L1.push(cap(T(f.cap.en + (P.length > 1 ? " (" + (i + 1) + "/" + P.length + ")" : ""), f.cap.zh + (P.length > 1 ? "（" + (i + 1) + "/" + P.length + "）" : "")), 15, K.ink, 8)); L1.push(b); }); }); var e = new Board(CW, lang, M); e.h = 4; L1.push(e); return L1; }
  function pdf(P, B, x0, y0, k, txt) {   // vector shapes on a jsPDF page; txt(text, x, y, size, colour, bold) writes with the document's font
    var X = function (x) { return x0 + x * k; }, Y = function (y) { return y0 + y * k; }, set = function (s) { if (s.f) P.setFillColor(s.f); if (s.c) { P.setDrawColor(s.c); P.setLineWidth(s.sw * k); } P.setLineDashPattern(s.d ? [5 * k, 4 * k] : [], 0); return s.f && s.c ? "FD" : s.f ? "F" : "S"; }, rel = function (p) { return p.slice(1).map(function (q, i) { return [(q[0] - p[i][0]) * k, (q[1] - p[i][1]) * k]; }); };
    B.S.forEach(function (s) {
      if (s.k === "r") { if (!s.f && !s.c) return; var m = set(s); if (s.r) P.roundedRect(X(s.x), Y(s.y), s.w * k, s.h * k, Math.min(s.r, s.h / 2) * k, Math.min(s.r, s.h / 2) * k, m); else P.rect(X(s.x), Y(s.y), s.w * k, s.h * k, m); }
      else if (s.k === "p") { var m2 = set(s); P.lines(rel(s.p), X(s.p[0][0]), Y(s.p[0][1]), [1, 1], m2, true); } else if (s.k === "l") { set(s); P.lines(rel(s.p), X(s.p[0][0]), Y(s.p[0][1]), [1, 1], "S", false); } else if (s.k === "c") { set(s); P.circle(X(s.x), Y(s.y), s.r * k, "F"); }
      else txt(s.t, X(s.x) - (s.al === "c" ? s.w * k / 2 : s.al === "r" ? s.w * k : 0), Y(s.y), s.s * k, s.c, s.b);
    }); P.setLineDashPattern([], 0);
  }
  window.LOGICFLOW = { all: function (H) { return H.flow.concat(H.rules, H.seq || [], H.way || []); }, poster: poster, charts: charts, groups: groups, svg: svg, png: png, canvas: canvas, pdf: pdf, measure: measure, Board: Board, nameOf: nameOf };
})();
