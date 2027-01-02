/* 🎬 Training Studio — the animated video player, shared by the studio (trainstudio.html) and the public course page (/t/<code>).
   A course is drawn live on a canvas, scene by scene: animated characters, cards, flows, error cards, captions and a voice.
   TRNP.mount(box, course, opts) → player   opts: { voice(unit) → Promise<base64 wav | null>, lockForward, unlocked, onBeat({ i, max, secs }), onScene(i), onDone(), start }
   TRNP.record(course, opts) → Promise<Blob>  (a video file: mp4 where the browser can, else webm; voice only where AI voice exists)
   TRNP.cover(canvas, course) · TRNP.dur(course) seconds · TRNP.units(scene, course) · TRNP.clean(course) · TRNP.KINDS */
(function (W) {
  "use strict";
  if (W.TRNP) return;
  var CW = 1280, CH = 720, FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Nirmala UI", "Noto Sans", "Noto Sans Devanagari", "Noto Sans Bengali", "Noto Sans Tamil", "Noto Sans Telugu", "Noto Sans Gujarati", "Noto Sans Gurmukhi", "Noto Sans Kannada", "Noto Sans Malayalam", "Noto Sans Oriya", sans-serif', EMO = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif', MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';
  var THEMES = {
    blue: { a: "#3357FF", b: "#0A1660", c: "#7E97FF", k: "#FFC93C", soft: "#EEF2FF" }, teal: { a: "#00A6A6", b: "#053F4A", c: "#5FD6CF", k: "#FFB23E", soft: "#E6FAF8" },
    purple: { a: "#7A3CFF", b: "#24105E", c: "#B197FF", k: "#FFD23F", soft: "#F2ECFF" }, green: { a: "#13A35B", b: "#07402A", c: "#6FE0A3", k: "#FFD23F", soft: "#E8F8EF" },
    orange: { a: "#F26B1D", b: "#4A1C05", c: "#FFAA70", k: "#FFE14D", soft: "#FFF1E8" }, red: { a: "#E0314B", b: "#4A0A16", c: "#FF8A9A", k: "#FFD23F", soft: "#FDECEF" }
  };
  var KINDS = { title: "🎬 Title", talk: "💬 Conversation", points: "📌 Key points", flow: "➡️ Steps / flow", compare: "⚖️ Compare", scenario: "📍 Real case", error: "🚨 Error card", stat: "🔢 Big number", checklist: "✅ Checklist", shot: "🖼 Screenshot / picture", fun: "😂 Fun moment", summary: "🏁 Summary" };
  var WHO = { ground: ["🟢", "You / store can fix it", "#13A35B"], partner: ["🟠", "Finance partner fixes it", "#E58A00"], vivo: ["🔴", "Escalate to vivo HO", "#E0314B"], none: ["⚪", "Nothing to fix", "#6B7280"] };
  var DEF_CAST = [{ n: "Data Dost", r: "Your guide", c: "#5B7CFF", acc: "🤖", bot: 1, v: "f" }, { n: "Priya", r: "State BI team", c: "#F4A261", acc: "👓", v: "f" }, { n: "Rohit", r: "Sales team", c: "#2A9D8F", acc: "🧢", v: "m" }];

  // languages: the course is written in one (c.lang) and can carry translations (c.tracks[code]) with their own voice
  var LANGS = { en: ["English", "English"], hi: ["Hindi", "हिंदी"], hinglish: ["Hinglish", "Hinglish"], bn: ["Bengali", "বাংলা"], ta: ["Tamil", "தமிழ்"], te: ["Telugu", "తెలుగు"], mr: ["Marathi", "मराठी"], gu: ["Gujarati", "ગુજરાતી"], kn: ["Kannada", "ಕನ್ನಡ"], ml: ["Malayalam", "മലയാളം"], pa: ["Punjabi", "ਪੰਜਾਬੀ"], or: ["Odia", "ଓଡ଼ିଆ"] };
  var ttsLang = function (l) { return l === "hinglish" ? "hi" : LANGS[l] ? l : "en"; };
  // AI narrators (Sarvam AI Indian voices); "" = the default warm voice for the chosen female / male narrator
  var NARR = [["", "Default (Priya / Shubh)", ""], ["priya", "Priya — warm, clear", "f"], ["shubh", "Shubh — friendly", "m"], ["anushka", "Anushka — bright", "f"], ["manisha", "Manisha — calm", "f"], ["vidya", "Vidya — crisp", "f"], ["arya", "Arya — young", "f"], ["abhilash", "Abhilash — deep", "m"], ["karun", "Karun — energetic", "m"], ["hitesh", "Hitesh — steady", "m"]];
  // say short forms letter by letter (EMI → E M I) and the admin's own words the way they want them said
  var WORDS = "OK,NOT,AND,THE,YOU,NOW,ALL,NEW,YES,NO,WHO,WHAT,STOP,SALE,NOTE,DONE,FREE,ONLY,MUST,DO,GO,UP,IS,IT,TO,IN,ON,AT,BY,OR,IF,OF,SO,WE,BE,MY,ME,AS,AN,HE,PIN,SIM,NASA,ASAP,COVID,WIFI,LOL,FAQ".split(",");
  function speakable(text, lex) {
    var t = String(text || ""), keep = {}; WORDS.forEach(function (w) { keep[w] = 1; });
    [["vWork", "V Work"], ["vChat", "V Chat"]].concat(Array.isArray(lex) ? lex : []).forEach(function (p) { if (!p || !p[0]) return; if (p[1] === p[0].toUpperCase() || !p[1]) { keep[p[0].toUpperCase()] = 1; return; } var re = new RegExp("(^|[^A-Za-z0-9])" + String(p[0]).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?=$|[^A-Za-z0-9])", "g"); t = t.replace(re, function (m, a) { return a + p[1]; }); });
    return t.replace(/(^|[^A-Za-z0-9])([A-Z]{2,6})(s?)(?=$|[^A-Za-z0-9])/g, function (m, a, w, pl) { return keep[w] ? m : a + w.split("").join(" ") + (pl ? "'s" : ""); });
  }
  var TX = ["t", "sub", "say", "l", "r", "story", "ask", "ans", "msg", "mean", "fix", "unit", "note", "line"];
  function txOf(sc) { var x = {}; TX.forEach(function (k) { if (sc[k]) x[k] = sc[k]; }); if (sc.items && sc.items.length) x.items = sc.items.slice(); if (sc.lines && sc.lines.length) x.lines = sc.lines.map(function (l) { return l.s; }); if (sc.rows && sc.rows.length) x.rows = sc.rows.map(function (r) { return [r[0], r[1]]; }); return x; }
  function applyTx(sc, x) {
    if (!x || typeof x !== "object") return sc; var o = {}; for (var k in sc) o[k] = sc[k];
    TX.forEach(function (k) { if (typeof x[k] === "string" && x[k].trim() && sc[k] != null) o[k] = x[k]; });
    if (Array.isArray(x.items) && sc.items && x.items.length === sc.items.length) o.items = x.items.map(String);
    if (Array.isArray(x.lines) && sc.lines && x.lines.length === sc.lines.length) o.lines = sc.lines.map(function (l, i) { var v = x.lines[i]; return { w: l.w, s: String(v && typeof v === "object" ? v.s : v || l.s) }; });
    if (Array.isArray(x.rows) && sc.rows && x.rows.length === sc.rows.length) o.rows = x.rows.map(function (r, i) { return [String((r && r[0]) || sc.rows[i][0]), String((r && r[1]) || sc.rows[i][1])]; });
    if (sc.k === "talk" && o.lines) o.say = o.lines.map(function (l) { return l.s; }).join(" ");
    return o;
  }
  function withLang(c, code) {
    if (!c || !code || code === c.lang || !c.tracks || !c.tracks[code]) return c; var tr = c.tracks[code], o = {};
    for (var k in c) o[k] = c[k]; o.lang = code; o.title = tr.title || c.title; o.sub = tr.sub || c.sub; o.scenes = (c.scenes || []).map(function (sc, i) { return applyTx(sc, (tr.scenes || [])[i]); }); return o;
  }
  // a short fingerprint of the words of a course: a translation made from other words shows as out of date
  function contentHash(c) { var j = JSON.stringify([c.title || "", (c.scenes || []).map(function (s) { return [s.k].concat(TX.map(function (k) { return s[k] || ""; }), [s.items || [], (s.lines || []).map(function (l) { return l.s; }), s.rows || []]); }), (c.questions || []).map(function (q) { return [q.q, q.options, q.why]; })]), h = 2166136261; for (var i = 0; i < j.length; i++) { h ^= j.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); }
  // pictures saved in the studio ("img:<id>") are fetched through the page's own loader
  var IMGS = {}, LOADER = null;
  function setLoader(fn) { LOADER = fn; }

  // ---------------------------------------------------------------- course data: cleaned the same way everywhere
  var S = function (v, n) { return String(v == null ? "" : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/\s+/g, " ").trim().slice(0, n); };
  var arr = function (v, n, m) { return (Array.isArray(v) ? v : typeof v === "string" ? v.split("\n") : []).map(function (x) { return S(x, m || 160); }).filter(Boolean).slice(0, n); };
  function clean(c) {
    c = c || {}; var o = { title: S(c.title, 90) || "Training", sub: S(c.sub, 140), theme: THEMES[c.theme] ? c.theme : "blue", lang: LANGS[c.lang] ? c.lang : "en", voice: c.voice === "m" ? "m" : "f", nar: S(c.nar, 20), lex: Array.isArray(c.lex) ? c.lex.slice(0, 80).map(function (p) { return [S(p && p[0], 40), S(p && p[1], 60)]; }).filter(function (p) { return p[0]; }) : [], bg: S(c.bg, 80000) || "auto", pointer: /^(auto|laser|hand|off)$/.test(c.pointer) ? c.pointer : "auto", logoL: c.logoL == null ? "bi" : String(c.logoL), logoR: c.logoR == null ? "vivo" : String(c.logoR) };
    o.cast = (Array.isArray(c.cast) && c.cast.length ? c.cast : DEF_CAST).slice(0, 4).map(function (x, i) { x = x || {}; return { n: S(x.n, 24) || DEF_CAST[i % 3].n, r: S(x.r, 30), c: /^#[0-9a-f]{6}$/i.test(x.c) ? x.c : DEF_CAST[i % 3].c, acc: S(x.acc, 4), bot: x.bot ? 1 : 0, v: x.v === "m" ? "m" : "f", spk: S(x.spk, 20) }; });
    o.scenes = (Array.isArray(c.scenes) ? c.scenes : []).slice(0, 30).map(cleanScene).filter(Boolean);
    return o;
  }
  function cleanScene(s) {
    if (!s || typeof s !== "object") return null; var k = KINDS[s.k] ? s.k : "points", x = { k: k, t: S(s.t, 90), say: S(s.say, 680) };
    if (s.sub) x.sub = S(s.sub, 140);
    if (s.items) x.items = arr(s.items, 7, 150); if (s.icons) x.icons = arr(s.icons, 7, 4);
    if (k === "talk") x.lines = (Array.isArray(s.lines) ? s.lines : []).slice(0, 8).map(function (l) { return { w: Math.max(0, Math.min(3, Math.round(+l.w || 0))), s: S(l.s, 200) }; }).filter(function (l) { return l.s; });
    if (k === "compare") { x.l = S(s.l, 40) || "Before"; x.r = S(s.r, 40) || "After"; x.rows = (Array.isArray(s.rows) ? s.rows : []).slice(0, 6).map(function (r) { return [S(r && r[0], 110), S(r && r[1], 110)]; }).filter(function (r) { return r[0] || r[1]; }); }
    if (k === "scenario") { x.story = S(s.story, 320); x.ask = S(s.ask, 160); x.ans = S(s.ans, 300); }
    if (k === "error") { x.code = S(s.code, 160); x.msg = S(s.msg, 120); x.mean = S(s.mean, 200); x.fix = S(s.fix, 240); x.who = WHO[s.who] ? s.who : "ground"; }
    if (k === "stat") { x.n = S(s.n, 18); x.unit = S(s.unit, 50); x.note = S(s.note, 200); }
    if (k === "fun") { x.e = S(s.e, 8) || "😄"; x.line = S(s.line, 200); }
    if (s.bg) x.bg = S(s.bg, 80000); if (s.img && /^(img:[a-f0-9]{8,32}|data:image\/)/.test(s.img)) x.img = String(s.img).slice(0, 300000);
    if (Array.isArray(s.marks)) x.marks = s.marks.slice(0, 8).map(function (m) { return { x: clamp(+m.x || 0, 0, 1), y: clamp(+m.y || 0, 0, 1) }; });
    if (k === "talk" && !x.say) x.say = x.lines.map(function (l) { return l.s; }).join(" ").slice(0, 680);
    if (!x.say) x.say = [x.t].concat(x.items || []).join(". ").slice(0, 680);
    return x;
  }
  // ---------------------------------------------------------------- speech units: what is said, by which voice, with which captions
  function sentences(s) {
    var out = [], m = String(s || "").match(/[^.!?।]+[.!?।]+["”’)]*|[^.!?।]+$/g) || [];
    m.forEach(function (x) { x = x.trim(); if (!x) return; if (out.length && (x.length < 18 || out[out.length - 1].length < 14) && out[out.length - 1].length + x.length < 150) out[out.length - 1] += " " + x; else out.push(x); });
    var res = []; out.forEach(function (x) { while (x.length > 170) { var cut = x.lastIndexOf(",", 160); if (cut < 60) cut = x.lastIndexOf(" ", 160); if (cut < 40) cut = 160; res.push(x.slice(0, cut + 1).trim()); x = x.slice(cut + 1).trim(); } if (x) res.push(x); });
    return res;
  }
  function units(sc, C) {
    C = C || {}; var cast = C.cast || DEF_CAST;
    if (sc.k === "talk" && sc.lines && sc.lines.length) return sc.lines.map(function (l, i) { var ch = cast[l.w] || cast[0]; return { text: l.s, say: speakable(l.s, C.lex), v: ch.v || "f", spk: ch.spk || "", w: l.w, line: i, caps: sentences(l.s) }; });
    return [{ text: sc.say, say: speakable(sc.say, C.lex), v: C.voice || "f", spk: C.nar || "", caps: sentences(sc.say) }];
  }
  var est = function (t, lang) { return Math.max(1.6, String(t || "").length / (lang && lang !== "en" ? 12.5 : 14.5) + 0.35); };
  function sceneSec(sc, C) { return units(sc, C).reduce(function (a, u) { return a + est(u.text, C && C.lang); }, 0) + 0.9; }
  function dur(C) { return (C.scenes || []).reduce(function (a, s) { return a + sceneSec(s, C); }, 0); }

  // ---------------------------------------------------------------- drawing helpers
  var clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; }, eOut = function (x) { x = clamp(x, 0, 1); return 1 - Math.pow(1 - x, 3); }, eBack = function (x) { x = clamp(x, 0, 1); var c = 1.70158; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  function rr(g, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  var WR = {};
  function wrap(g, text, maxW) {
    var key = g.font + "|" + maxW + "|" + text; if (WR[key]) return WR[key];
    var words = String(text || "").split(/\s+/), lines = [], cur = "";
    words.forEach(function (w) { var tt = cur ? cur + " " + w : w; if (g.measureText(tt).width > maxW && cur) { lines.push(cur); cur = w; } else cur = tt; });
    if (cur) lines.push(cur); if (Object.keys(WR).length > 3000) WR = {}; WR[key] = lines; return lines;
  }
  function T(g, text, x, y, o) {   // o: size, color, w (weight), align, maxW, lh, max (lines), font, base → height drawn
    o = o || {}; var sz = o.size || 28; g.font = (o.w || 600) + " " + sz + "px " + (o.font || FONT); g.fillStyle = o.color || "#fff"; g.textAlign = o.align || "left"; g.textBaseline = "top";
    var L = o.maxW ? wrap(g, text, o.maxW) : [String(text || "")], lh = o.lh || sz * 1.25, mx = o.max || 99;
    if (L.length > mx) { L = L.slice(0, mx); var last = L[mx - 1]; while (last.length > 3 && g.measureText(last + "…").width > (o.maxW || 9999)) last = last.slice(0, -1); L[mx - 1] = last + "…"; }
    L.forEach(function (l, i) { g.fillText(l, x, y + i * lh); }); return L.length * lh;
  }
  function emo(g, e, x, y, sz) { g.font = sz + "px " + EMO; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#000"; g.fillText(e, x, y); }
  function shade(hex, k) { var n = parseInt(hex.slice(1), 16), r = n >> 16, gg = (n >> 8) & 255, b = n & 255, f = function (v) { return Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k); }; return "rgb(" + f(r) + "," + f(gg) + "," + f(b) + ")"; }
  function shadow(g, on, c) { g.shadowColor = on ? (c || "rgba(0,0,0,.22)") : "transparent"; g.shadowBlur = on ? 18 : 0; g.shadowOffsetY = on ? 6 : 0; }
  // background: gradient, then an illustration (shop, store, office, city, phones, shapes, charts, confetti) or the admin's own picture, then slow bubbles
  var AUTO_BG = { title: "shapes", talk: "shop", points: "office", flow: "shapes", compare: "data", scenario: "store", error: "phone", stat: "data", checklist: "office", fun: "confetti", summary: "confetti", shot: "plain" };
  var BGS = { auto: "Automatic (by scene)", plain: "Plain colour", shop: "Mobile shop", store: "Store counter & customer", office: "Office", city: "City skyline", phone: "Phones & apps", shapes: "Shapes", data: "Charts & numbers", confetti: "Confetti & stars" };
  function bg(g, th, t, v) {
    var gr = g.createLinearGradient(0, 0, CW, CH); gr.addColorStop(0, th.b); gr.addColorStop(1, shade(th.a, -0.15)); g.fillStyle = gr; g.fillRect(0, 0, CW, CH);
    if (v && /^(img:|data:image)/.test(v)) { var m = img(v); if (m) { var k = Math.max(CW / m.naturalWidth, CH / m.naturalHeight), z = 1 + 0.03 * Math.sin(t * 0.15); g.save(); g.translate(CW / 2, CH / 2); g.scale(z, z); g.drawImage(m, -m.naturalWidth * k / 2, -m.naturalHeight * k / 2, m.naturalWidth * k, m.naturalHeight * k); g.restore(); var ov = g.createLinearGradient(0, 0, CW, CH); ov.addColorStop(0, "rgba(0,0,0,.55)"); ov.addColorStop(1, "rgba(0,0,0,.35)"); g.fillStyle = ov; g.fillRect(0, 0, CW, CH); g.globalAlpha = 0.45; g.fillStyle = gr; g.fillRect(0, 0, CW, CH); g.globalAlpha = 1; } return; }
    if (ART[v]) { g.save(); ART[v](g, th, t); g.restore(); }
    for (var i = 0; i < 7; i++) { var x = (i * 211 + t * (8 + i * 3)) % (CW + 300) - 150, y = 90 + ((i * 137) % 520) + Math.sin(t * 0.6 + i) * 22, r = 40 + (i * 37) % 90; g.fillStyle = "rgba(255,255,255," + (0.03 + (i % 3) * 0.012) + ")"; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    g.fillStyle = "rgba(255,255,255,.06)"; for (var j = 0; j < 14; j++) { g.beginPath(); g.arc((j * 97 + t * 14) % CW, (j * 53) % CH, 3, 0, 7); g.fill(); }
  }
  var W7 = function (a) { return "rgba(255,255,255," + Math.min(0.3, a * 1.7).toFixed(3) + ")"; };
  function phoneShape(g, x, y, w, h, a, c) { g.fillStyle = W7(a); rr(g, x, y, w, h, w * 0.16); g.fill(); g.fillStyle = c || "rgba(0,0,0,.18)"; rr(g, x + w * 0.08, y + h * 0.07, w * 0.84, h * 0.82, w * 0.08); g.fill(); }
  var ART = {
    shop: function (g, th, t) {   // mobile shop: awning, shelves of phones, counter
      for (var i = 0; i < 16; i++) { g.fillStyle = i % 2 ? W7(0.1) : th.k; g.globalAlpha = i % 2 ? 1 : 0.16; g.beginPath(); g.moveTo(i * 80, 0); g.lineTo(i * 80 + 80, 0); g.lineTo(i * 80 + 80, 60); g.arc(i * 80 + 40, 60, 40, 0, Math.PI); g.closePath(); g.fill(); } g.globalAlpha = 1;
      for (var r = 0; r < 3; r++) { var y = 190 + r * 150; g.fillStyle = W7(0.08); g.fillRect(40, y + 96, CW - 80, 10); for (var k = 0; k < 14; k++) { var px = 70 + k * 84 + (r % 2) * 20, bob = Math.sin(t * 0.8 + k + r) * 2; phoneShape(g, px, y + bob, 44, 88, 0.07, "rgba(255,255,255,.05)"); } }
      g.fillStyle = W7(0.08); rr(g, 0, CH - 90, CW, 90, 0); g.fill(); g.fillStyle = W7(0.1); g.font = "800 46px " + FONT; g.textAlign = "right"; g.textBaseline = "top"; g.fillText("📱 MOBILE STORE", CW - 40, 80);
    },
    store: function (g, th, t) {   // counter, customer, QR standee, bags
      g.fillStyle = W7(0.08); rr(g, 60, CH - 200, CW - 120, 200, 24); g.fill(); g.fillStyle = W7(0.06); rr(g, 60, CH - 215, CW - 120, 24, 12); g.fill();
      var cx = 1080 + Math.sin(t * 0.5) * 6; g.fillStyle = W7(0.1); g.beginPath(); g.arc(cx, 250, 46, 0, 7); g.fill(); rr(g, cx - 70, 300, 140, 200, 60); g.fill();
      g.fillStyle = W7(0.09); rr(g, 110, 200, 120, 230, 14); g.fill(); g.fillStyle = W7(0.12); for (var q = 0; q < 7; q++) for (var w = 0; w < 7; w++) if ((q * 3 + w * 5) % 4 < 2) g.fillRect(128 + w * 12, 240 + q * 12, 10, 10);
      [[900, 480], [960, 500]].forEach(function (b) { g.fillStyle = W7(0.1); rr(g, b[0], b[1], 70, 80, 8); g.fill(); g.strokeStyle = W7(0.12); g.lineWidth = 4; g.beginPath(); g.arc(b[0] + 35, b[1], 18, Math.PI, 0); g.stroke(); });
    },
    office: function (g, th, t) {   // window with city, desks and laptops, a plant
      g.fillStyle = W7(0.05); rr(g, 760, 60, 460, 300, 12); g.fill(); g.strokeStyle = W7(0.08); g.lineWidth = 4; g.beginPath(); g.moveTo(990, 60); g.lineTo(990, 360); g.moveTo(760, 210); g.lineTo(1220, 210); g.stroke();
      for (var b = 0; b < 8; b++) { g.fillStyle = W7(0.06); g.fillRect(780 + b * 55, 360 - 60 - (b * 37) % 120, 40, 60 + (b * 37) % 120); }
      g.fillStyle = W7(0.07); g.fillRect(0, CH - 150, CW, 14); for (var d = 0; d < 4; d++) { var x = 80 + d * 310; g.fillStyle = W7(0.08); rr(g, x, CH - 230, 150, 90, 8); g.fill(); g.fillStyle = W7(0.05); g.beginPath(); g.moveTo(x - 20, CH - 140); g.lineTo(x + 170, CH - 140); g.lineTo(x + 150, CH - 125); g.lineTo(x, CH - 125); g.fill(); }
      g.fillStyle = W7(0.09); for (var l = 0; l < 6; l++) { g.save(); g.translate(1210, CH - 200); g.rotate(-1.2 + l * 0.45 + Math.sin(t + l) * 0.03); g.beginPath(); g.ellipse(0, -40, 14, 44, 0, 0, 7); g.fill(); g.restore(); }
    },
    city: function (g, th, t) { for (var layer = 0; layer < 2; layer++) for (var b = 0; b < 22; b++) { var w = 50 + (b * 29) % 40, h = 120 + ((b * 71 + layer * 40) % 260) - layer * 60, x = b * 62 - layer * 30 - (t * (4 + layer * 4)) % 62; g.fillStyle = W7(0.05 + layer * 0.03); g.fillRect(x, CH - h, w, h); g.fillStyle = W7(0.08); for (var yy = CH - h + 14; yy < CH - 14; yy += 26) for (var xx = x + 8; xx < x + w - 10; xx += 16) if ((xx + yy + b) % 3) g.fillRect(xx, yy, 7, 10); } },
    phone: function (g, th, t) { [[950, 120, 0.2], [1100, 230, -0.15], [80, 360, 0.12]].forEach(function (p, i) { g.save(); g.translate(p[0], p[1] + Math.sin(t * 0.7 + i) * 8); g.rotate(p[2]); phoneShape(g, 0, 0, 150, 300, 0.09, "rgba(255,255,255,.05)"); for (var r = 0; r < 5; r++) for (var c = 0; c < 3; c++) { g.fillStyle = W7(0.1); rr(g, 22 + c * 40, 40 + r * 44, 28, 28, 8); g.fill(); } g.restore(); }); },
    shapes: function (g, th, t) { for (var i = 0; i < 14; i++) { var x = (i * 173 + t * (6 + i % 4 * 3)) % (CW + 200) - 100, y = (i * 97) % CH, r = 18 + (i * 13) % 40; g.save(); g.translate(x, y); g.rotate(t * 0.3 * (i % 2 ? 1 : -1) + i); g.strokeStyle = i % 3 ? W7(0.1) : th.k; g.globalAlpha = i % 3 ? 1 : 0.22; g.lineWidth = 5; g.beginPath(); if (i % 4 === 0) { g.moveTo(0, -r); g.lineTo(r, r); g.lineTo(-r, r); g.closePath(); } else if (i % 4 === 1) g.arc(0, 0, r, 0, 7); else if (i % 4 === 2) g.rect(-r, -r, r * 2, r * 2); else { g.moveTo(-r, 0); g.lineTo(r, 0); g.moveTo(0, -r); g.lineTo(0, r); } g.stroke(); g.restore(); } },
    data: function (g, th, t) { for (var b = 0; b < 9; b++) { var h = (80 + (b * 53) % 220) * (0.85 + 0.15 * Math.sin(t * 0.8 + b)); g.fillStyle = W7(0.06 + (b % 3) * 0.015); g.fillRect(60 + b * 50, CH - 40 - h, 34, h); }
      g.strokeStyle = W7(0.12); g.lineWidth = 5; g.beginPath(); for (var k = 0; k <= 10; k++) { var x = 760 + k * 48, y = 520 - k * 26 - 30 * Math.sin(k * 1.3 + t * 0.4); g[k ? "lineTo" : "moveTo"](x, y); } g.stroke();
      g.fillStyle = W7(0.07); g.beginPath(); g.moveTo(1150, 140); g.arc(1150, 140, 70, t * 0.2, t * 0.2 + 4.2); g.closePath(); g.fill(); },
    confetti: function (g, th, t) { for (var i = 0; i < 46; i++) { var x = (i * 71) % CW, y = ((i * 43 + t * (30 + i % 5 * 10)) % (CH + 40)) - 20; g.save(); g.translate(x, y); g.rotate(t + i); g.globalAlpha = 0.28; g.fillStyle = [th.k, "#fff", th.c, "#FF7A9A"][i % 4]; if (i % 3) g.fillRect(-5, -3, 10, 6); else { g.beginPath(); for (var p = 0; p < 10; p++) { var rr2 = p % 2 ? 4 : 9, an = p * Math.PI / 5; g.lineTo(Math.cos(an) * rr2, Math.sin(an) * rr2); } g.fill(); } g.restore(); } }
  };
  function bgFor(C, s) { var v = s.bg || C.bg || "auto"; if (v === "auto") v = AUTO_BG[s.k] || "plain"; return v; }
  // ---------------------------------------------------------------- the presenter's moves: pointing arm, laser dot, tapping hand, ring around the thing being explained, emoji pops
  function pointMode(C, kind) { var m = C.pointer || "auto"; if (m === "off") return ""; if (m !== "auto") return m; return kind === "flow" || kind === "shot" ? "hand" : "laser"; }
  function gesture(g, from, to, t, mode, th) {
    if (!mode || !to) return; var dx = to.x - from.x, dy = to.y - from.y, len = Math.sqrt(dx * dx + dy * dy) || 1, reach = Math.min(70, len * 0.3), hx = from.x + dx / len * reach, hy = from.y + dy / len * reach;
    g.save(); g.strokeStyle = from.c || "#5B7CFF"; g.lineWidth = 14; g.lineCap = "round"; g.beginPath(); g.moveTo(from.x, from.y + 18); g.quadraticCurveTo(from.x + dx / len * reach * 0.4, from.y + 30, hx, hy); g.stroke(); g.restore();
    if (mode === "laser") {
      emo(g, "🔦", hx, hy, 26); var p = 0.5 + 0.5 * Math.sin(t * 6); g.save();
      var rg = g.createRadialGradient(to.x, to.y, 1, to.x, to.y, 22 + p * 6); rg.addColorStop(0, "rgba(255,40,40,1)"); rg.addColorStop(0.35, "rgba(255,40,40,.55)"); rg.addColorStop(1, "rgba(255,40,40,0)"); g.fillStyle = rg; g.beginPath(); g.arc(to.x, to.y, 28 + p * 6, 0, 7); g.fill(); g.restore();
    } else {
      emo(g, "☝️", hx, hy, 30); var c = (t % 1.1) / 1.1, tap = c < 0.2 ? c / 0.2 : c < 0.35 ? 1 - (c - 0.2) / 0.15 : 0;
      g.save(); if (c > 0.2) { g.strokeStyle = "rgba(255,255,255," + (1 - c) * 0.9 + ")"; g.lineWidth = 4; g.beginPath(); g.arc(to.x, to.y, 10 + (c - 0.2) * 70, 0, 7); g.stroke(); } g.translate(to.x + 14, to.y + 26 - tap * 8); g.scale(1 - tap * 0.15, 1 - tap * 0.15); emo(g, "👆", 0, 0, 44); g.restore();
    }
  }
  function ring(g, x, y, w, h, t, th) { g.save(); g.strokeStyle = th.k; g.globalAlpha = 0.6 + 0.4 * Math.sin(t * 5); g.lineWidth = 5; rr(g, x - 8, y - 8, w + 16, h + 16, 22); g.stroke(); g.restore(); }
  function pop(g, e, x, y, age) { if (age < 0 || age > 1.6) return; var a = age < 0.25 ? eBack(age / 0.25) : 1, f = age > 1.1 ? 1 - (age - 1.1) / 0.5 : 1; g.save(); g.globalAlpha = Math.max(0, f); g.translate(x, y - age * 26); g.scale(a, a); emo(g, e, 0, 0, 38); g.restore(); }
  function sparkle(g, x, y, age, th) { if (age < 0 || age > 0.9) return; g.save(); for (var i = 0; i < 8; i++) { var an = i * Math.PI / 4, d = 14 + age * 60; g.globalAlpha = 1 - age / 0.9; g.fillStyle = i % 2 ? th.k : "#fff"; g.beginPath(); g.arc(x + Math.cos(an) * d, y + Math.sin(an) * d, 4 - age * 3, 0, 7); g.fill(); } g.restore(); }
  // an animated character: head, eyes that blink and look, a mouth that moves while talking, accessory, shoulders, name tag
  function face(g, x, y, r, ch, talk, t, look, xp) {   // xp: expression — "" happy · wow · think · laugh · worry · wink
    ch = ch || DEF_CAST[0]; var c = ch.c || "#5B7CFF", bob = Math.sin(t * 2.2 + x) * r * 0.04; y += bob;
    g.save(); shadow(g, true, "rgba(0,0,0,.25)");
    g.fillStyle = shade(c, -0.25); rr(g, x - r * 1.05, y + r * 0.78, r * 2.1, r * 1.1, r * 0.55); g.fill();   // shoulders
    shadow(g, false); g.fillStyle = shade(c, 0.88); g.beginPath(); g.moveTo(x - r * 0.28, y + r * 0.8); g.lineTo(x, y + r * 1.15); g.lineTo(x + r * 0.28, y + r * 0.8); g.fill();
    shadow(g, true, "rgba(0,0,0,.2)");
    if (ch.bot) { g.fillStyle = shade(c, 0.15); rr(g, x - r, y - r * 0.92, r * 2, r * 1.84, r * 0.5); g.fill(); shadow(g, false); g.strokeStyle = shade(c, -0.3); g.lineWidth = r * 0.07; g.beginPath(); g.moveTo(x, y - r * 0.92); g.lineTo(x, y - r * 1.3); g.stroke(); g.fillStyle = "#FFD23F"; g.beginPath(); g.arc(x, y - r * 1.35, r * 0.13 + Math.sin(t * 6) * r * 0.02, 0, 7); g.fill(); }
    else { g.fillStyle = ch.skin || "#E9B48A"; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); shadow(g, false); g.fillStyle = ch.v === "m" ? "#2B1D16" : "#3A2418"; g.beginPath(); g.arc(x, y - r * 0.12, r * 1.02, Math.PI * 1.08, Math.PI * 1.92); g.fill(); }
    shadow(g, false);
    var blink = (t + x * 0.01) % 3.7 < 0.13, ex = r * 0.36, ey = y - r * 0.08, lx = (look || 0) * r * 0.06, ly = xp === "think" ? -r * 0.07 : 0, shut = xp === "laugh", wink = xp === "wink" && (t % 2.4) < 0.5;
    [-1, 1].forEach(function (s) {
      if (shut || (wink && s > 0)) { g.strokeStyle = "#1B1F3B"; g.lineWidth = r * 0.07; g.beginPath(); g.arc(x + s * ex, ey + r * 0.05, r * 0.15, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); return; }
      g.fillStyle = "#fff"; g.beginPath(); g.ellipse(x + s * ex, ey, r * 0.2, blink ? r * 0.03 : (xp === "wow" ? r * 0.27 : r * 0.23), 0, 0, 7); g.fill();
      if (!blink) { g.fillStyle = "#1B1F3B"; g.beginPath(); g.arc(x + s * ex + lx, ey + r * 0.03 + ly, r * 0.1, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(x + s * ex + lx + r * 0.04, ey - r * 0.02 + ly, r * 0.035, 0, 7); g.fill(); }
    });
    // eyebrows: they lift while talking and show the mood
    var lift = talk ? Math.abs(Math.sin(t * 3.1)) * r * 0.05 : 0; g.strokeStyle = ch.bot ? shade(c, -0.35) : "#3A2418"; g.lineWidth = r * 0.07; g.lineCap = "round";
    [-1, 1].forEach(function (s) { var bx = x + s * ex, by = ey - r * 0.33 - lift - (xp === "wow" ? r * 0.1 : 0) - (xp === "think" && s > 0 ? r * 0.08 : 0), tilt = xp === "worry" ? -s * r * 0.08 : xp === "think" && s < 0 ? s * r * 0.04 : 0; g.beginPath(); g.moveTo(bx - r * 0.15, by + tilt); g.quadraticCurveTo(bx, by - r * 0.06, bx + r * 0.15, by - tilt); g.stroke(); });
    g.fillStyle = "rgba(255,110,110,.35)"; [-1, 1].forEach(function (s) { g.beginPath(); g.arc(x + s * r * 0.58, y + r * 0.3, r * (xp === "laugh" ? 0.17 : 0.13), 0, 7); g.fill(); });
    var open = talk ? Math.abs(Math.sin(t * 15)) * 0.7 + Math.abs(Math.sin(t * 7.3)) * 0.3 : 0;
    g.fillStyle = "#7A1F2B"; g.strokeStyle = "#5A1520"; g.lineWidth = r * 0.06;
    if (xp === "wow" && !talk) { g.beginPath(); g.ellipse(x, y + r * 0.45, r * 0.13, r * 0.17, 0, 0, 7); g.fill(); }
    else if (xp === "laugh") { g.beginPath(); g.moveTo(x - r * 0.3, y + r * 0.3); g.quadraticCurveTo(x, y + r * (0.78 + open * 0.1), x + r * 0.3, y + r * 0.3); g.closePath(); g.fill(); g.fillStyle = "#fff"; g.fillRect(x - r * 0.22, y + r * 0.3, r * 0.44, r * 0.07); }
    else if (open > 0.08) { g.beginPath(); g.ellipse(x, y + r * 0.44, r * 0.22, r * 0.05 + open * r * 0.18, 0, 0, 7); g.fill(); }
    else if (xp === "worry") { g.beginPath(); g.arc(x, y + r * 0.62, r * 0.24, 1.2 * Math.PI, 1.8 * Math.PI); g.stroke(); }
    else if (xp === "think") { g.beginPath(); g.moveTo(x - r * 0.12, y + r * 0.45); g.lineTo(x + r * 0.2, y + r * 0.4); g.stroke(); }
    else { g.beginPath(); g.arc(x, y + r * 0.3, r * 0.3, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); }
    if (ch.acc) emo(g, ch.acc, x + r * 0.72, y - r * 0.78, r * 0.62);
    g.restore();
  }
  function tag(g, x, y, ch, th) { var n = ch.n + (ch.r ? " · " + ch.r : ""); g.font = "700 20px " + FONT; var w = g.measureText(n).width + 28; g.fillStyle = "rgba(255,255,255,.92)"; rr(g, x - w / 2, y, w, 34, 17); g.fill(); T(g, n, x, y + 6, { size: 20, w: 700, color: th.b, align: "center" }); }
  function bubble(g, x, y, w, text, side, a, c) {   // speech bubble, side: -1 tail left, 1 tail right
    g.save(); g.globalAlpha = a; g.font = "600 25px " + FONT; var L = wrap(g, text, w - 40), h = L.length * 32 + 26; shadow(g, true);
    g.fillStyle = c || "#fff"; rr(g, x, y, w, h, 20); g.fill(); g.beginPath(); var tx = side < 0 ? x + 28 : x + w - 28; g.moveTo(tx - 12, y + h - 2); g.lineTo(tx + side * 22, y + h + 20); g.lineTo(tx + 12, y + h - 2); g.fill(); shadow(g, false);
    L.forEach(function (l, i) { T(g, l, x + 20, y + 14 + i * 32, { size: 25, w: 600, color: "#1B1F3B" }); }); g.restore(); return h;
  }
  function card(g, x, y, w, h, fill, r) { shadow(g, true); g.fillStyle = fill || "#fff"; rr(g, x, y, w, h, r || 22); g.fill(); shadow(g, false); }
  function head(g, s, C, th, t) {   // the scene title with an underline that draws itself
    var a = eOut(t / 0.6); g.save(); g.globalAlpha = a; T(g, s.t || "", 70, 64 + (1 - a) * 20, { size: 46, w: 800, maxW: 1100, max: 1 });
    g.fillStyle = th.k; rr(g, 70, 122, 160 * eOut((t - 0.2) / 0.7), 8, 4); g.fill(); g.restore();
  }
  function appear(i, n, D, from, span) { from = from == null ? 0.06 : from; span = span == null ? 0.78 : span; return (from + (n > 1 ? i * span / n : 0)) * D; }

  // ---------------------------------------------------------------- the scenes
  var R = {};
  R.title = function (g, s, C, th, st) {
    var t = st.t, a = eBack(t / 0.9);
    for (var i = 0; i < 40; i++) { var px = (i * 83) % CW, py = ((i * 57 + t * (60 + i % 5 * 20)) % (CH + 40)) - 20; g.fillStyle = [th.k, "#fff", th.c, "#FF7A9A"][i % 4]; g.save(); g.translate(px, py); g.rotate(t * 2 + i); g.fillRect(-5, -3, 10, 6); g.restore(); }
    g.save(); g.translate(CW / 2, 250); g.scale(a, a); T(g, s.t || C.title, 0, -50, { size: 64, w: 900, align: "center", maxW: 1060, max: 2, lh: 76 }); g.restore();
    g.save(); g.globalAlpha = eOut((t - 0.6) / 0.8); T(g, s.sub || C.sub || "", CW / 2, 420, { size: 30, w: 500, align: "center", maxW: 960, max: 2, color: "rgba(255,255,255,.9)" }); g.restore();
    var ch = C.cast[0]; face(g, 110 + Math.sin(t) * 4, 560, 50, ch, st.talk, t, 1); emo(g, "👋", 180, 520 + Math.sin(t * 8) * 8, 40);
  };
  R.talk = function (g, s, C, th, st) {
    var t = st.t, L = s.lines || [], who = L.map(function (l) { return l.w; }), ids = [], shown = [];
    who.forEach(function (w) { if (ids.indexOf(w) < 0) ids.push(w); }); if (ids.length < 2) ids.push(ids[0] === 1 ? 2 : 1); ids = ids.slice(0, 2);
    var cur = st.unit == null ? Math.floor(st.p * L.length) : st.unit; L.forEach(function (l, i) { if (i <= cur) shown.push(i); });
    var speaking = L[cur] ? L[cur].w : -1;
    ids.forEach(function (w, k) { var ch = C.cast[w] || C.cast[0], x = k ? 1090 : 190; var ln = L[cur] && L[cur].w === w ? L[cur].s : "", xp = /\?\s*$/.test(ln) ? "think" : /!\s*$/.test(ln) ? "wow" : speaking === w ? "" : (t % 5 < 0.6 ? "wink" : ""); face(g, x, 330, 78, ch, st.talk && speaking === w, t, k ? -1 : 1, xp); if (st.talk && speaking === w) emo(g, ["👋", "🙌", "👉", "🤲"][(Math.floor(t / 1.6) + k) % 4], x + (k ? -95 : 95), 400 + Math.sin(t * 6) * 8, 34); tag(g, x, 440, ch, th); });
    var y = 560, vis = shown.slice(-3).reverse();
    g.save(); vis.forEach(function (i, n) { var l = L[i], side = ids.indexOf(l.w) === 1 ? 1 : -1, w = 620; g.font = "600 25px " + FONT; var h = wrap(g, l.s, w - 40).length * 32 + 26, a = i === cur ? eOut((t - (st.unitT || 0)) / 0.35) : 1; y -= h + 30; bubble(g, side < 0 ? 330 : 1280 - 330 - w, y + (1 - a) * 18, w, l.s, side, n === 0 ? a : 0.55, n === 0 ? "#fff" : "#E7EAF8"); }); g.restore();
    if (s.t) { g.save(); g.globalAlpha = 0.9; T(g, s.t, CW / 2, 40, { size: 30, w: 800, align: "center", maxW: 900, max: 1 }); g.restore(); }
  };
  R.points = function (g, s, C, th, st) {
    head(g, s, C, th, st.t); var I = s.items || [], n = I.length, top = 160, avail = 440, gap = 14, h = Math.min(92, (avail - gap * (n - 1)) / Math.max(1, n));
    I.forEach(function (it, i) { var a = eOut((st.t - appear(i, n, st.D)) / 0.55); if (a <= 0) return; var y = top + i * (h + gap), x = 250 + (1 - a) * 120; g.save(); g.globalAlpha = a; card(g, x, y, 960, h, "rgba(255,255,255,.96)", 18);
      g.fillStyle = th.a; rr(g, x, y, 12, h, 6); g.fill(); emo(g, (s.icons || [])[i] || "✔️", x + 52, y + h / 2, Math.min(40, h * 0.5)); var fz = h < 70 ? 23 : 26; g.font = "650 " + fz + "px " + FONT; var nl = Math.min(2, wrap(g, it, 840).length), lh2 = fz * 1.18; T(g, it, x + 92, y + (h - nl * lh2) / 2 + 2, { size: fz, w: 650, color: "#1B1F3B", maxW: 840, max: 2, lh: lh2 }); g.restore(); });
    var cur = -1; I.forEach(function (it, i) { if (st.t >= appear(i, n, st.D) + 0.3) cur = i; sparkle(g, 302, top + i * (h + gap) + h / 2, st.t - appear(i, n, st.D) - 0.35, th); });
    if (cur >= 0) { var cy = top + cur * (h + gap); ring(g, 250, cy, 960, h, st.t, th); gesture(g, { x: 160, y: 470, c: C.cast[0].c }, { x: 302, y: cy + h / 2 }, st.t, pointMode(C, "points"), th); }
    face(g, 125, 470, 58, C.cast[0], st.talk, st.t, 1, st.t < 0.8 ? "wow" : "");
  };
  R.checklist = function (g, s, C, th, st) {
    head(g, s, C, th, st.t); var I = s.items || [], n = I.length, h = Math.min(70, (450 - 12 * (n - 1)) / Math.max(1, n));
    card(g, 230, 150, 990, n * (h + 12) + 30, "rgba(255,255,255,.97)", 24);
    I.forEach(function (it, i) { var t0 = appear(i, n, st.D, 0.05, 0.8), a = eOut((st.t - t0) / 0.4), tick = eBack((st.t - t0 - 0.35) / 0.4), y = 165 + i * (h + 12);
      g.save(); g.globalAlpha = 0.35 + 0.65 * a; g.strokeStyle = th.a; g.lineWidth = 4; rr(g, 260, y + h / 2 - 20, 40, 40, 10); g.stroke();
      if (tick > 0) { g.strokeStyle = "#13A35B"; g.lineWidth = 7; g.lineCap = "round"; g.beginPath(); g.moveTo(268, y + h / 2); g.lineTo(268 + 10 * tick, y + h / 2 + 10 * tick); if (tick > 0.5) g.lineTo(278 + 18 * (tick - 0.5) * 2, y + h / 2 + 10 - 24 * (tick - 0.5) * 2); g.stroke(); }
      g.font = "650 25px " + FONT; var nl = Math.min(2, wrap(g, it, 870).length); T(g, it, 320, y + h / 2 - nl * 14.5 + 1, { size: 25, w: 650, color: "#1B1F3B", maxW: 870, max: 2, lh: 29 }); g.restore(); });
    var cur = -1; I.forEach(function (it, i) { if (st.t >= appear(i, n, st.D, 0.05, 0.8) + 0.4) cur = i; });
    if (cur >= 0 && (s.k !== "summary" || st.p < 0.75)) gesture(g, { x: 160, y: 480, c: C.cast[0].c }, { x: 280, y: 165 + cur * (h + 12) + h / 2 }, st.t, pointMode(C, "checklist"), th);
    face(g, 125, 480, 56, C.cast[0], st.talk, st.t, 1, s.k === "summary" && st.p >= 0.75 ? "laugh" : "");
    if (s.k === "summary") { var ag = st.t - st.D * 0.75; pop(g, "🎉", 1180, 150, ag); pop(g, "👍", 200, 400, ag - 0.3); pop(g, "🏆", 840, 150, ag - 0.5); }
  };
  R.summary = function (g, s, C, th, st) {
    R.checklist(g, s, C, th, st); var p = eBack((st.t - st.D * 0.75) / 0.6); if (p <= 0) return;
    g.save(); g.translate(1010, 86); g.scale(p * (1 + Math.sin(st.t * 5) * 0.03), p); g.fillStyle = th.k; shadow(g, true); rr(g, -200, -30, 400, 60, 30); g.fill(); shadow(g, false); T(g, "📝 Now take the test!", 0, -17, { size: 28, w: 900, color: th.b, align: "center" }); g.restore();
  };
  R.flow = function (g, s, C, th, st) {
    head(g, s, C, th, st.t); var I = s.items || [], n = Math.max(1, I.length), gap = 34, w = (1140 - gap * (n - 1)) / n, y = 250, h = 250, ic = s.icons || [];
    I.forEach(function (it, i) { var t0 = appear(i, n, st.D, 0.05, 0.82), a = eBack((st.t - t0) / 0.5), x = 70 + i * (w + gap);
      if (i > 0) { var pa = clamp((st.t - t0 + 0.3) / 0.4, 0, 1), x0 = x - gap + 4; g.strokeStyle = th.k; g.lineWidth = 6; g.beginPath(); g.moveTo(x0, y + h / 2); g.lineTo(x0 + (gap - 8) * pa, y + h / 2); g.stroke(); if (pa >= 1) { g.fillStyle = th.k; g.beginPath(); g.moveTo(x - 4, y + h / 2); g.lineTo(x - 16, y + h / 2 - 10); g.lineTo(x - 16, y + h / 2 + 10); g.fill(); } }
      if (a <= 0) return; g.save(); g.translate(x + w / 2, y + h / 2); g.scale(a, a); card(g, -w / 2, -h / 2, w, h, "#fff", 22); g.fillStyle = th.a; rr(g, -w / 2, -h / 2, w, 10, 5); g.fill();
      g.fillStyle = th.a; g.beginPath(); g.arc(-w / 2 + 30, -h / 2 + 38, 18, 0, 7); g.fill(); T(g, String(i + 1), -w / 2 + 30, -h / 2 + 25, { size: 22, w: 900, align: "center" });
      emo(g, ic[i] || "➡️", 0, -h / 2 + 80, 48); T(g, it, 0, -h / 2 + 116, { size: n > 4 ? 19 : 22, w: 650, color: "#1B1F3B", align: "center", maxW: w - 20, max: 5, lh: n > 4 ? 23 : 26 }); g.restore(); });
    var pos = clamp(st.t / Math.max(1, st.D * 0.9), 0, 1) * (n - 1), k = Math.floor(pos), f = pos - k, dx = 70 + w / 2 + (k + f) * (w + gap);
    g.fillStyle = th.k; g.beginPath(); g.arc(dx, y + h + 38, 12 + Math.sin(st.t * 8) * 2, 0, 7); g.fill(); var fk = Math.min(n - 1, Math.round(pos)); gesture(g, { x: 1130, y: 600, c: C.cast[0].c }, { x: 70 + fk * (w + gap) + w / 2, y: y + 60 }, st.t, pointMode(C, "flow"), th); face(g, 1160, 612, 40, C.cast[0], st.talk, st.t, -1);
  };
  R.compare = function (g, s, C, th, st) {
    head(g, s, C, th, st.t); var rows = s.rows || [], n = rows.length, rh = Math.min(74, 400 / Math.max(1, n)), w = 555;
    [[70, s.l, "#E0314B", "❌"], [655, s.r, "#13A35B", "✅"]].forEach(function (c, k) { var a = eOut((st.t - 0.2 - k * 0.25) / 0.5); g.save(); g.globalAlpha = a; g.fillStyle = c[2]; rr(g, c[0], 150, w, 56, 16); g.fill(); emo(g, c[3], c[0] + 34, 178, 30); T(g, c[1], c[0] + 64, 162, { size: 27, w: 800, maxW: w - 80, max: 1 }); g.restore(); });
    rows.forEach(function (r, i) { var t0 = appear(i, n, st.D, 0.1, 0.78), a = eOut((st.t - t0) / 0.5); if (a <= 0) return; var y = 222 + i * (rh + 10);
      [0, 1].forEach(function (k) { var x = k ? 655 : 70; g.save(); g.globalAlpha = a; card(g, x + (k ? 1 : -1) * (1 - a) * 60, y, w, rh, k ? "#F1FBF5" : "#FFF3F4", 14); T(g, r[k], x + 20 + (k ? 1 : -1) * (1 - a) * 60, y + (rh - (r[k].length > 44 ? 52 : 26)) / 2, { size: 22, w: 650, color: "#1B1F3B", maxW: w - 40, max: 2, lh: 26 }); g.restore(); });
      g.save(); g.globalAlpha = a; emo(g, "➜", 640, y + rh / 2, 26); g.restore(); });
      var cur = -1; rows.forEach(function (r, i) { if (st.t >= appear(i, n, st.D, 0.1, 0.78) + 0.3) cur = i; });
    if (cur >= 0) gesture(g, { x: 1200, y: 650, c: C.cast[0].c }, { x: 640, y: 222 + cur * (rh + 10) + rh / 2 }, st.t, pointMode(C, "compare"), th);
    face(g, 1226, 662, 32, C.cast[0], st.talk, st.t, -1);
  };
  R.scenario = function (g, s, C, th, st) {
    var t = st.t, D = st.D; head(g, { t: s.t || "📍 Real situation" }, C, th, t);
    var a = eOut(t / 0.6); g.save(); g.globalAlpha = a; card(g, 70, 150, 760, 250, "#fff", 24); T(g, "📍 THE SITUATION", 100, 172, { size: 20, w: 800, color: th.a }); var story = s.story || "", nch = Math.floor(story.length * clamp(t / (D * 0.35), 0, 1)); T(g, story.slice(0, nch), 100, 206, { size: 24, w: 600, color: "#1B1F3B", maxW: 700, max: 6, lh: 31 }); g.restore();
    var b = eBack((t - D * 0.3) / 0.5); if (b > 0) { g.save(); g.translate(1040, 240); g.scale(b, b); card(g, -180, -90, 360, 180, th.k, 24); emo(g, "🤔", 0, -42, 56); T(g, s.ask || "What would you do?", 0, 0, { size: 23, w: 800, color: th.b, align: "center", maxW: 320, max: 3, lh: 27 }); g.restore(); }
    var c = eOut((t - D * 0.62) / 0.6); if (c > 0) { g.save(); g.globalAlpha = c; card(g, 70, 430 + (1 - c) * 30, 1140, 160, "#E9F9F0", 24); T(g, "✅ THE RIGHT MOVE", 100, 450 + (1 - c) * 30, { size: 20, w: 800, color: "#13693F" }); T(g, s.ans || "", 100, 482 + (1 - c) * 30, { size: 25, w: 650, color: "#123524", maxW: 1080, max: 3, lh: 32 }); g.restore(); }
    else face(g, 640, 530, 56, C.cast[1] || C.cast[0], false, t, 0, b > 0 ? "think" : "");
    if (c > 0) { pop(g, "💡", 1160, 455, t - D * 0.62); sparkle(g, 1160, 455, t - D * 0.62 - 0.1, th); }
  };
  R.error = function (g, s, C, th, st) {
    var t = st.t, D = st.D, a = eOut(t / 0.5), wh = WHO[s.who] || WHO.ground;
    g.save(); g.globalAlpha = a; T(g, s.t || "Error", 70, 60, { size: 36, w: 800, maxW: 1000, max: 1 }); g.restore();
    card(g, 70, 112, 760, 488, "#fff", 24);
    g.font = "700 19px " + MONO; var CL = wrap(g, (s.code || "").split(" · ").join("  ·  "), 670).slice(0, 3), chh = CL.length * 25 + 22;
    g.save(); g.globalAlpha = a; g.fillStyle = "#1B1F3B"; rr(g, 96, 132, 708, chh, 14); g.fill(); CL.forEach(function (l, i) { T(g, l + (i === CL.length - 1 && t % 1 < 0.5 ? " ▌" : ""), 114, 143 + i * 25, { size: 19, w: 700, font: MONO, color: "#7CF29A" }); }); g.restore();
    var parts = [["📱 The store sees", s.msg ? "“" + s.msg + "”" : "", 0.12], ["💡 What it means", s.mean, 0.3], ["🛠 Do this", s.fix, 0.5]], y = 148 + chh;
    parts.forEach(function (p) { if (!p[1]) return; var b = eOut((t - p[2] * D) / 0.5); g.save(); g.globalAlpha = b; T(g, p[0], 100, y, { size: 19, w: 800, color: th.a }); var hh = T(g, p[1], 100, y + 26, { size: 22, w: 600, color: "#1B1F3B", maxW: 700, max: 3, lh: 28 }); g.restore(); y += 34 + Math.max(28, hh); });
    T(g, "WHO FIXES IT?", 1020, 130, { size: 22, w: 900, align: "center" });
    ["ground", "partner", "vivo"].forEach(function (k, i) { var w2 = WHO[k], on = k === s.who, yy = 176 + i * 140, pulse = on ? 1 + Math.sin(t * 5) * 0.04 : 1, b = eOut((t - D * 0.55 - i * 0.15) / 0.4);
      g.save(); g.globalAlpha = on ? Math.max(0.5, b) : 0.42; g.translate(1020, yy + 55); g.scale(pulse, pulse); card(g, -170, -55, 340, 110, on ? "#fff" : "rgba(255,255,255,.7)", 20); if (on) { g.strokeStyle = w2[2]; g.lineWidth = 6; rr(g, -170, -55, 340, 110, 20); g.stroke(); }
      g.fillStyle = w2[2]; g.beginPath(); g.arc(-118, 0, 28, 0, 7); g.fill(); T(g, w2[1], -76, -30, { size: 21, w: 800, color: "#1B1F3B", maxW: 236, max: 2, lh: 27 }); g.restore(); });
    if (s.who === "none") { g.save(); g.globalAlpha = eOut((t - D * 0.55) / 0.4); T(g, "⚪ Information only, nothing to fix", 1020, 560, { size: 21, w: 800, align: "center", maxW: 360, max: 2 }); g.restore(); }
      var onWho = t > D * 0.6 && s.who !== "none", tgt = onWho ? { x: 870, y: 176 + ["ground", "partner", "vivo"].indexOf(s.who) * 140 + 55 } : { x: 450, y: 150 };
    gesture(g, { x: 1190, y: 650, c: C.cast[0].c }, tgt, t, pointMode(C, "error"), th);
    face(g, 1222, 664, 30, C.cast[0], st.talk, t, -1, s.who === "vivo" ? "worry" : onWho ? "" : "think");
  };
  R.stat = function (g, s, C, th, st) {
    var t = st.t, D = st.D; if (s.t) { g.save(); g.globalAlpha = eOut(t / 0.5); T(g, s.t, CW / 2, 70, { size: 40, w: 800, align: "center", maxW: 960, max: 1 }); g.restore(); }
    var raw = s.n || "", m = /^([^\d]*)([\d,.]+)(.*)$/.exec(raw), p = eOut(t / Math.min(2.2, D * 0.4)), txt = raw;
    if (m) { var v = parseFloat(m[2].replace(/,/g, "")), dec = (m[2].split(".")[1] || "").length, cur = v * p; txt = m[1] + (dec ? cur.toFixed(dec) : Math.round(cur).toLocaleString("en-IN")) + m[3]; }
    var sc = eBack(t / 0.7); g.save(); g.translate(CW / 2, 300); g.scale(sc, sc); g.fillStyle = "rgba(255,255,255,.1)"; g.beginPath(); g.arc(0, 0, 170 + Math.sin(t * 2) * 6, 0, 7); g.fill(); T(g, txt, 0, -70, { size: txt.length > 9 ? 78 : 120, w: 900, align: "center", color: th.k }); T(g, s.unit || "", 0, 66, { size: 34, w: 700, align: "center" }); g.restore();
    g.save(); g.globalAlpha = eOut((t - D * 0.35) / 0.6); T(g, s.note || "", CW / 2, 520, { size: 27, w: 550, align: "center", maxW: 1000, max: 3, color: "rgba(255,255,255,.92)", lh: 34 }); g.restore();
    face(g, 1190, 470, 44, C.cast[0], st.talk, t, -1, "wow"); sparkle(g, CW / 2 - 190, 180, t - 0.5, th); sparkle(g, CW / 2 + 200, 230, t - 0.8, th); pop(g, "✨", CW / 2 + 230, 150, t - 0.6);
  };
  R.fun = function (g, s, C, th, st) {
    var t = st.t, D = st.D, a = eBack(t / 0.6), sh = Math.sin(t * 20) * Math.max(0, 1 - t / 1.2) * 14;
    if (s.t) { g.save(); g.globalAlpha = eOut(t / 0.5); T(g, s.t, CW / 2, 62, { size: 38, w: 800, align: "center", maxW: 960, max: 1 }); g.restore(); }
    g.save(); g.translate(CW / 2 + sh, 270); g.scale(a, a); g.rotate(Math.sin(t * 3) * 0.06); emo(g, s.e || "😄", 0, 0, 170); g.restore();
    var b = eOut((t - 0.6) / 0.6); g.save(); g.globalAlpha = b; card(g, 190, 430, 900, 150, "#fff", 26); T(g, s.line || s.say, CW / 2, 452, { size: 29, w: 750, color: "#1B1F3B", align: "center", maxW: 840, max: 3, lh: 36 }); g.restore();
    face(g, 110, 560, 50, C.cast[1] || C.cast[0], st.talk, t, 1, "laugh"); face(g, 1170, 560, 50, C.cast[2] || C.cast[0], false, t + 1, -1, t > 1 ? "laugh" : "wow"); pop(g, "😂", 1120, 470, t - 1.2);
  };
  // a screenshot or picture in a phone or browser frame, with numbered spots and the presenter pointing at each in turn
  R.shot = function (g, s, C, th, st) {
    var t = st.t, D = st.D, I = s.items || [], n = I.length, m = img(s.img), por = m ? m.naturalHeight / m.naturalWidth > 1.15 : false, box;
    head(g, s, C, th, t);
    if (por) { var ph = 470, pw = Math.min(330, ph / (m.naturalHeight / m.naturalWidth)); box = { x: 1150 - pw, y: 150, w: pw, h: ph }; }
    else { var bw = n ? 700 : 880, ar = m ? m.naturalHeight / m.naturalWidth : 0.6, bh = Math.min(470, bw * ar); bw = bh / ar; box = { x: n ? 1210 - bw : (CW - bw) / 2, y: 165, w: bw, h: bh }; }
    var a = eBack(t / 0.7); g.save(); g.translate(box.x + box.w / 2, box.y + box.h / 2); g.scale(0.85 + 0.15 * a, 0.85 + 0.15 * a); g.translate(-(box.x + box.w / 2), -(box.y + box.h / 2));
    shadow(g, true, "rgba(0,0,0,.35)");
    if (por) { g.fillStyle = "#111"; rr(g, box.x - 14, box.y - 18, box.w + 28, box.h + 36, 34); g.fill(); shadow(g, false); g.fillStyle = "#333"; rr(g, box.x + box.w / 2 - 30, box.y - 11, 60, 6, 3); g.fill(); }
    else { g.fillStyle = "#E9ECF5"; rr(g, box.x - 8, box.y - 38, box.w + 16, box.h + 46, 14); g.fill(); shadow(g, false); ["#FF5F57", "#FEBC2E", "#28C840"].forEach(function (c2, i) { g.fillStyle = c2; g.beginPath(); g.arc(box.x + 12 + i * 20, box.y - 19, 6, 0, 7); g.fill(); }); g.fillStyle = "#fff"; rr(g, box.x + 76, box.y - 29, box.w - 90, 20, 10); g.fill(); }
    g.save(); rr(g, box.x, box.y, box.w, box.h, por ? 20 : 4); g.clip(); g.fillStyle = "#fff"; g.fillRect(box.x, box.y, box.w, box.h);
    if (m) { var z = 1 + 0.03 * clamp(t / D, 0, 1); g.translate(box.x + box.w / 2, box.y + box.h / 2); g.scale(z, z); g.drawImage(m, -box.w / 2, -box.h / 2, box.w, box.h); } else T(g, s.img ? "🖼 Loading the picture…" : "🖼 Add a picture in ✏️ Edit", box.x + box.w / 2, box.y + box.h / 2 - 14, { size: 22, w: 700, color: "#6B7190", align: "center" });
    g.restore(); g.restore();
    var cur = -1; I.forEach(function (it, i) { var t0 = appear(i, n, D, 0.12, 0.75), b = eOut((t - t0) / 0.45); if (t >= t0) cur = i; if (b <= 0) return; var y = 170 + i * 92; g.save(); g.globalAlpha = b; card(g, 70 - (1 - b) * 60, y, box.x - 120, 76, "rgba(255,255,255,.95)", 16);
      g.fillStyle = th.a; g.beginPath(); g.arc(106 - (1 - b) * 60, y + 38, 20, 0, 7); g.fill(); T(g, String(i + 1), 106 - (1 - b) * 60, y + 25, { size: 22, w: 900, align: "center" }); T(g, it, 140 - (1 - b) * 60, y + 12, { size: 21, w: 650, color: "#1B1F3B", maxW: box.x - 210, max: 2, lh: 26 }); g.restore(); });
    var M = (s.marks || []).map(function (p) { return { x: box.x + p.x * box.w, y: box.y + p.y * box.h }; });
    M.forEach(function (p, i) { var on = n ? i <= cur : t > appear(i, M.length, D, 0.12, 0.75); if (!on) return; g.save(); g.fillStyle = th.k; shadow(g, true); g.beginPath(); g.arc(p.x, p.y, 17, 0, 7); g.fill(); shadow(g, false); T(g, String(i + 1), p.x, p.y - 11, { size: 20, w: 900, color: th.b, align: "center" }); g.restore(); });
    var k = M.length ? (n ? Math.min(M.length - 1, Math.max(0, cur)) : Math.min(M.length - 1, Math.floor(clamp(t / (D * 0.9), 0, 0.999) * M.length))) : -1, tg = k >= 0 ? M[k] : cur >= 0 ? { x: box.x - 40, y: 170 + cur * 92 + 38 } : null;
    if (k >= 0) { g.save(); g.strokeStyle = th.k; g.lineWidth = 4; g.globalAlpha = 0.5 + 0.5 * Math.sin(t * 6); g.beginPath(); g.arc(M[k].x, M[k].y, 30 + Math.sin(t * 6) * 4, 0, 7); g.stroke(); g.restore(); }
    if (tg) gesture(g, { x: 120, y: 630, c: C.cast[0].c }, tg, t, pointMode(C, "shot"), th);
    face(g, 90, 640, 38, C.cast[0], st.talk, t, 1);
  };
  function caption(g, text, th) {
    if (!text) return; g.font = "600 27px " + FONT; var L = wrap(g, text, 1060); if (L.length > 2) L = [L.slice(0, Math.ceil(L.length / 2)).join(" "), L.slice(Math.ceil(L.length / 2)).join(" ")];
    var h = L.length * 34 + 22; g.fillStyle = "rgba(8,10,30,.74)"; rr(g, 90, CH - h - 20, 1100, h, 16); g.fill();
    L.forEach(function (l, i) { T(g, l, CW / 2, CH - h - 9 + i * 34, { size: 27, w: 600, align: "center", color: "#fff", maxW: 1090, max: 1 }); });
  }
  // the two corner logos: "bi" / "vivo" (files of this site), "none", or a picture the admin uploaded (data URL)
  function logoSrc(v) { if (!v || v === "none") return ""; if (v === "bi") return (W.TRNP_BASE || "") + "/trn-bi.png"; if (v === "vivo") return (W.TRNP_BASE || "") + "/trn-vivo.png"; return /^data:image\//.test(v) || /^https?:\/\//.test(v) || /^\//.test(v) ? v : ""; }
  function img(src) {
    if (!src || typeof Image === "undefined") return null; var m = IMGS[src];
    if (!m) { m = IMGS[src] = new Image(); if (/^img:/.test(src)) { if (LOADER) Promise.resolve(LOADER(src.slice(4))).then(function (d) { if (d) m.src = d; }, function () { }); } else m.src = src; }
    return m.complete && m.naturalWidth ? m : null;
  }
  function logo(g, v, right) { var src = logoSrc(v); if (!src) return false; var m = img(src); if (!m) return true; var h = 40, w = Math.min(190, h * m.naturalWidth / m.naturalHeight), pw = w + 20, x = right ? CW - 14 - pw : 14; g.save(); g.fillStyle = "rgba(255,255,255,.94)"; shadow(g, true, "rgba(0,0,0,.18)"); rr(g, x, 10, pw, h + 12, 14); g.fill(); shadow(g, false); g.drawImage(m, x + 10, 16, w, h); g.restore(); return true; }
  function frame(g, C, i, st) {   // st: { t, D, p, talk, unit, unitT, cap, fade }
    var th = THEMES[C.theme] || THEMES.blue, s = C.scenes[i]; if (!s) return; g.save(); bg(g, th, st.t + i * 7, bgFor(C, s));
    var fa = clamp(st.t / 0.35, 0, 1); g.globalAlpha = fa; (R[s.k] || R.points)(g, s, C, th, st); g.globalAlpha = 1;
    var hasL = logo(g, C.logoL, 0), hasR = logo(g, C.logoR, 1);
    if (!hasL) T(g, C.title, 24, 14, { size: 17, w: 700, maxW: 560, max: 1, color: "rgba(255,255,255,.7)" });
    if (!hasR) T(g, (i + 1) + " / " + C.scenes.length, CW - 24, 14, { size: 17, w: 700, align: "right", color: "rgba(255,255,255,.7)" });
    if (st.cap !== false && s.k !== "talk") caption(g, st.capText, th); g.restore();
  }
  function capAt(u, frac) { if (!u || !u.caps.length) return ""; var tot = u.caps.reduce(function (a, c) { return a + c.length; }, 0), acc = 0; for (var i = 0; i < u.caps.length; i++) { acc += u.caps[i].length; if (acc / tot >= frac) return u.caps[i]; } return u.caps[u.caps.length - 1]; }

  // ---------------------------------------------------------------- voice: AI clip (cached on the server) → the device's own voice
  function pickVoice(lang, v) {
    var L = (W.speechSynthesis && speechSynthesis.getVoices()) || [], want = new RegExp("^" + (BCP[lang] || "en-IN").replace("-", "[-_]"), "i");
    var cand = L.filter(function (x) { return want.test(x.lang); }); if (!cand.length) cand = L.filter(function (x) { return new RegExp("^" + (BCP[lang] || "en").slice(0, 2), "i").test(x.lang); }); if (!cand.length && (lang === "en" || lang === "hinglish")) cand = L.filter(function (x) { return /^en/i.test(x.lang); });
    var male = cand.filter(function (x) { return /male|ravi|hemant|prabhat|rishi|kumar|man\b|guy/i.test(x.name) && !/female/i.test(x.name); }), fem = cand.filter(function (x) { return /female|heera|kalpana|neerja|swara|veena|lekha|woman|girl/i.test(x.name); });
    return (v === "m" ? male[0] : fem[0]) || cand[0] || null;
  }
  var BCP = { en: "en-IN", hi: "hi-IN", hinglish: "hi-IN", bn: "bn-IN", ta: "ta-IN", te: "te-IN", mr: "mr-IN", gu: "gu-IN", kn: "kn-IN", ml: "ml-IN", pa: "pa-IN", or: "or-IN" };
  function Speaker(lang, lex) { this.lang = lang || "en"; this.lex = lex || []; this.tok = 0; this.aud = null; }
  Speaker.prototype.stop = function () { this.tok++; try { if (this.aud) { this.aud.pause(); this.aud = null; } } catch (e) { } try { if (W.BITTS && W.BITTS.stop) W.BITTS.stop(); } catch (e) { } try { if (W.speechSynthesis) speechSynthesis.cancel(); } catch (e) { } };
  // say one unit. cb.onCap(text), cb.onEnd(). b64 = AI clip or null. Returns nothing; stop() cancels.
  Speaker.prototype.say = function (u, b64, cb, fromCap) {
    var me = this; me.stop(); var tok = me.tok, done = false, fin = function () { if (done || tok !== me.tok) return; done = true; cb.onEnd && cb.onEnd(); };
    if (b64 && !fromCap) { var a = me.aud = new Audio("data:audio/wav;base64," + b64), fell = false; a.ontimeupdate = function () { if (tok === me.tok && a.duration) cb.onCap && cb.onCap(capAt(u, a.currentTime / a.duration), a.currentTime / a.duration); }; a.onended = fin; a.onerror = function () { if (!fell) { fell = true; me.aud = null; dev(0); } };
      a.play().catch(function () { if (!fell) { fell = true; me.aud = null; dev(0); } }); return; }
    dev(fromCap || 0);
    function dev(k) {
      if (tok !== me.tok) return; if (k >= u.caps.length) return fin(); var line = u.caps[k], estMs = est(line, me.lang) * 1000, ended = false, next = function () { if (ended || tok !== me.tok) return; ended = true; clearTimeout(guard); dev(k + 1); };
      cb.onCap && cb.onCap(line, k / u.caps.length, k); var guard = setTimeout(next, estMs + 4500);
      if (W.BITTS && W.BITTS.speak) { W.__bitts = function (type, x) { if (tok !== me.tok) return; if ((type === "end" && x !== "stop") || type === "error") next(); }; try { W.BITTS.speak(speakable(line, me.lex), BCP[me.lang] || "en-IN", 0.95); } catch (e) { clearTimeout(guard); setTimeout(next, estMs); } return; }
      if (W.speechSynthesis && W.SpeechSynthesisUtterance) { var ut = new SpeechSynthesisUtterance(speakable(line, me.lex)), vo = pickVoice(me.lang, u.v); if (vo) { ut.voice = vo; ut.lang = vo.lang; } else ut.lang = BCP[me.lang] || "en-IN"; ut.rate = 0.98; ut.pitch = u.v === "m" ? 0.85 : 1.08; ut.onend = next; ut.onerror = next; speechSynthesis.speak(ut); return; }
      clearTimeout(guard); setTimeout(next, estMs);   // no voice at all: captions only
    }
  };
  // soft background music (generated, no file): a slow 4-chord pad
  function Music(ac, out) { this.ac = ac; this.g = ac.createGain(); this.g.gain.value = 0; this.g.connect(out); this.on = false; this.t = 0; this.osc = []; }
  Music.prototype.start = function (vol) {
    if (this.on) return; this.on = true; var ac = this.ac, me = this, CH4 = [[220, 277.2, 329.6], [196, 246.9, 293.7], [174.6, 220, 261.6], [196, 246.9, 329.6]], t0 = ac.currentTime + 0.05;
    me.g.gain.setTargetAtTime(vol || 0.035, t0, 1.2);
    for (var bar = 0; bar < 400; bar++) { (CH4[bar % 4]).forEach(function (f) { var o = ac.createOscillator(), e = ac.createGain(); o.type = "triangle"; o.frequency.value = f; e.gain.setValueAtTime(0, t0 + bar * 3); e.gain.linearRampToValueAtTime(0.33, t0 + bar * 3 + 0.8); e.gain.linearRampToValueAtTime(0, t0 + bar * 3 + 3.1); o.connect(e); e.connect(me.g); o.start(t0 + bar * 3); o.stop(t0 + bar * 3 + 3.2); me.osc.push(o); }); if (bar > 0 && bar * 3 > 1500) break; }
  };
  Music.prototype.stop = function () { if (!this.on) return; this.on = false; try { this.g.gain.setTargetAtTime(0, this.ac.currentTime, 0.2); } catch (e) { } var L = this.osc; this.osc = []; setTimeout(function () { L.forEach(function (o) { try { o.stop(); } catch (e) { } }); }, 600); };

  // ---------------------------------------------------------------- the player
  var CSS = ".trnp{position:relative;background:#0A1030;border-radius:16px;overflow:hidden;user-select:none;-webkit-user-select:none;touch-action:manipulation}.trnp canvas{display:block;width:100%;height:auto;aspect-ratio:16/9;background:#0A1030}" +
    ".trnp .bar{display:flex;align-items:center;gap:6px;padding:8px 10px;background:#11183F}.trnp button{border:0;background:rgba(255,255,255,.12);color:#fff;border-radius:10px;min-width:40px;height:38px;font-size:17px;cursor:pointer;padding:0 10px}.trnp button:disabled{opacity:.35;cursor:default}.trnp button.on{background:#FFC93C;color:#1B1F3B}" +
    ".trnp .seg{flex:1;display:flex;gap:3px;height:10px;cursor:pointer}.trnp .seg i{flex:1;background:rgba(255,255,255,.18);border-radius:5px;position:relative;overflow:hidden}.trnp .seg i.w{background:rgba(255,201,60,.55)}.trnp .seg i.c b{position:absolute;left:0;top:0;bottom:0;background:#FFC93C}.trnp .tm{color:#C9D0F5;font:600 12px system-ui,sans-serif;min-width:74px;text-align:right}" +
    ".trnp .big{position:absolute;left:50%;top:42%;transform:translate(-50%,-50%);width:96px;height:96px;border-radius:50%;font-size:40px;background:rgba(255,201,60,.95);color:#1B1F3B;box-shadow:0 10px 30px rgba(0,0,0,.35)}.trnp .msg{position:absolute;left:10px;right:10px;top:10px;text-align:center;color:#fff;font:600 13px system-ui,sans-serif;text-shadow:0 1px 3px #000;pointer-events:none}" +
    ".trnp:fullscreen{display:flex;flex-direction:column;justify-content:center;border-radius:0}.trnp:fullscreen canvas{max-height:calc(100vh - 56px);width:auto;margin:0 auto}";
  function css() { if (document.getElementById("trnp-css")) return; var s = document.createElement("style"); s.id = "trnp-css"; s.textContent = CSS; document.head.appendChild(s); }
  function fmt(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ":" + ("0" + s % 60).slice(-2); }
  function mount(box, course, o) {
    o = o || {}; css(); var C = clean(course), N = C.scenes.length, P = { i: Math.min(Math.max(0, o.start || 0), Math.max(0, N - 1)), playing: false, max: Math.max(o.unlocked || 0, o.start || 0), secs: 0, done: false, mute: false, music: false, cap: true };
    box.innerHTML = '<div class="trnp"><canvas width="' + CW + '" height="' + CH + '"></canvas><button class="big">▶</button><div class="msg"></div><div class="bar"><button data-a="prev" title="Previous scene">⏮</button><button data-a="play" title="Play / pause">▶</button><button data-a="next" title="Next scene">⏭</button><div class="seg"></div><span class="tm"></span><button data-a="cc" class="on" title="Captions">CC</button><button data-a="mute" title="Voice on / off">🔊</button><button data-a="music" title="Music">🎵</button><button data-a="fs" title="Full screen">⛶</button></div></div>';
    var root = box.firstChild, cv = root.querySelector("canvas"), g = cv.getContext("2d"), big = root.querySelector(".big"), msg = root.querySelector(".msg"), seg = root.querySelector(".seg"), tm = root.querySelector(".tm"), B = function (a) { return root.querySelector('[data-a="' + a + '"]'); };
    var SP = new Speaker(C.lang, C.lex), U = [], ui = 0, st = { t: 0, D: 1, p: 0, talk: false, unit: 0, unitT: 0, capText: "" }, t0 = 0, acc = 0, lastBeat = 0, voiceDone = false, raf = 0, dead = false, clips = {}, AC = null, MU = null, lastTick = 0, lockF = o.lockForward !== false;
    var TOT = dur(C);
    seg.innerHTML = C.scenes.map(function (s, i) { return '<i data-i="' + i + '" style="flex:' + sceneSec(s, C).toFixed(1) + '"><b></b></i>'; }).join("");
    function clip(i, k) { var key = i + ":" + k; if (key in clips) return clips[key]; var u = units(C.scenes[i], C)[k]; clips[key] = o.voice ? Promise.resolve(o.voice(u, i, k)).catch(function () { return null; }) : Promise.resolve(null); return clips[key]; }
    function segs() { [].forEach.call(seg.children, function (e, i) { e.className = i < P.i || (i <= P.max && i !== P.i) ? "w" : i === P.i ? "c" : ""; if (i === P.i) e.firstChild.style.width = Math.round(st.p * 100) + "%"; else e.firstChild.style.width = "0"; });
      var done = C.scenes.slice(0, P.i).reduce(function (a, s) { return a + sceneSec(s, C); }, 0) + st.p * sceneSec(C.scenes[P.i] || {}, C); tm.textContent = fmt(done) + " / " + fmt(TOT);
      B("prev").disabled = P.i === 0; B("next").disabled = lockF && P.i >= P.max; }
    function now() { return performance.now() / 1000; }
    function elapsed() { return acc + (P.playing ? now() - t0 : 0); }
    function startScene(i, autoplay) {
      SP.stop(); P.i = i; U = units(C.scenes[i], C); ui = 0; acc = 0; t0 = now(); voiceDone = false; st.doneAt = 0; st.p = 0; st.D = sceneSec(C.scenes[i], C); st.unit = 0; st.unitT = 0; st.capText = U[0] ? U[0].caps[0] : ""; if (o.onScene) o.onScene(i);
      if (i + 1 < N) units(C.scenes[i + 1], C).forEach(function (u, k) { clip(i + 1, k); });
      if (autoplay) speak(); segs();
    }
    function speak() {
      if (!P.playing) return; if (ui >= U.length) { voiceDone = true; st.talk = false; st.doneAt = now(); return; }
      var my = P.i, myU = ui; st.unit = ui; st.unitT = elapsed();
      if (P.mute) { st.talk = false; var d = est(U[ui].text, C.lang) * 1000, s0 = Date.now(), tick = setInterval(function () { if (my !== P.i || myU !== ui || !P.playing) { clearInterval(tick); return; } var f = (Date.now() - s0) / d; st.capText = capAt(U[ui], Math.min(1, f)); if (f >= 1) { clearInterval(tick); ui++; speak(); } }, 120); return; }
      clip(my, myU).then(function (b64) {
        if (my !== P.i || myU !== ui || !P.playing) return; st.talk = true;
        SP.say(U[ui], b64, { onCap: function (c) { if (my === P.i) st.capText = c; }, onEnd: function () { if (my !== P.i || myU !== ui) return; st.talk = false; ui++; setTimeout(function () { if (my === P.i && P.playing) speak(); }, 180); } });
      });
    }
    function loop() {
      if (dead) return; raf = requestAnimationFrame(loop); var e = elapsed(), D = st.D;
      if (!voiceDone) st.p = Math.min(0.97, e / D); else if (P.playing) st.p = Math.min(1, Math.max(st.p + 0.025, e / D));
      st.t = voiceDone ? Math.max(e, D * st.p) : e;
      frame(g, C, P.i, { t: st.t, D: D, p: st.p, talk: st.talk && P.playing, unit: st.unit, unitT: st.unitT, capText: st.capText, cap: P.cap });
      var nt = now(); if (P.playing && !document.hidden) { P.secs += Math.min(0.5, nt - (lastTick || nt)); } lastTick = nt;
      if (P.playing && nt - lastBeat > 5) { lastBeat = nt; if (o.onBeat) o.onBeat({ i: P.i, max: P.max, secs: Math.round(P.secs) }); }
      if (P.playing && voiceDone && st.p >= 1 && nt - (st.doneAt || nt) > 0.9) next(true);
      if (Math.random() < 0.08) segs();
    }
    function next(auto) {
      if (P.i + 1 >= N) { if (P.playing) pause(); st.p = 1; if (!P.done) { P.done = true; P.max = N - 1; if (o.onBeat) o.onBeat({ i: P.i, max: P.max, secs: Math.round(P.secs) }); if (o.onDone) o.onDone({ secs: Math.round(P.secs) }); } big.textContent = "↺"; big.style.display = ""; segs(); return; }
      if (!auto && lockF && P.i + 1 > P.max) return; P.max = Math.max(P.max, P.i + 1); startScene(P.i + 1, P.playing);
    }
    function play() {
      if (!N) return; if (P.done && P.i === N - 1 && st.p >= 1) { startScene(0, false); }
      P.playing = true; t0 = now(); lastTick = now(); big.style.display = "none"; B("play").textContent = "⏸"; msg.textContent = "";
      if (W.speechSynthesis) try { speechSynthesis.getVoices(); } catch (e) { }
      if (P.music) musicOn(); speak();
    }
    function pause() { if (!P.playing) return; acc = elapsed(); P.playing = false; SP.stop(); st.talk = false; ui = Math.min(ui, U.length); B("play").textContent = "▶"; big.textContent = "▶"; big.style.display = ""; if (MU) MU.stop(); }
    function resume() { play(); }   // the unit that was cut off is said again from its start
    function musicOn() { try { if (!AC) { var A = W.AudioContext || W.webkitAudioContext; AC = new A(); MU = new Music(AC, AC.destination); } AC.resume(); MU.start(0.03); } catch (e) { } }
    big.onclick = function () { P.playing ? pause() : resume(); };
    cv.onclick = function () { P.playing ? pause() : resume(); };
    root.querySelector(".bar").onclick = function (ev) { var b = ev.target.closest("button"); if (!b) return; var a = b.dataset.a;
      if (a === "play") P.playing ? pause() : resume(); else if (a === "prev") { if (P.i > 0) startScene(P.i - 1, P.playing); } else if (a === "next") next(false);
      else if (a === "mute") { P.mute = !P.mute; b.textContent = P.mute ? "🔇" : "🔊"; if (P.playing) { SP.stop(); speak(); } }
      else if (a === "music") { P.music = !P.music; b.classList.toggle("on", P.music); if (P.music && P.playing) musicOn(); else if (MU) MU.stop(); }
      else if (a === "cc") { P.cap = !P.cap; b.classList.toggle("on", P.cap); }
      else if (a === "fs") { try { if (document.fullscreenElement) document.exitFullscreen(); else if (root.requestFullscreen) root.requestFullscreen().then(function () { try { screen.orientation.lock("landscape").catch(function () { }); } catch (e) { } }).catch(function () { }); } catch (e) { } } };
    seg.onclick = function (ev) { var e = ev.target.closest("i"); if (!e) return; var i = +e.dataset.i; if (lockF && i > P.max) { msg.textContent = "🔒 Watch the scenes in order — this part opens when you get there"; setTimeout(function () { msg.textContent = ""; }, 2500); return; } startScene(i, P.playing); };
    var vis = function () { if (document.hidden && P.playing) { pause(); msg.textContent = "Paused while the screen was away"; } }; document.addEventListener("visibilitychange", vis);
    startScene(P.i, false); loop();
    return { play: play, pause: pause, goto: function (i) { if (i >= 0 && i < N && (!lockF || i <= P.max)) startScene(i, P.playing); }, state: function () { return { i: P.i, max: P.max, secs: Math.round(P.secs), done: P.done, n: N }; },
      destroy: function () { dead = true; cancelAnimationFrame(raf); SP.stop(); if (MU) MU.stop(); try { AC && AC.close(); } catch (e) { } document.removeEventListener("visibilitychange", vis); box.innerHTML = ""; } };
  }

  // ---------------------------------------------------------------- recording a video file (real time: the course plays into the recorder)
  // ---------------------------------------------------------------- video file: fast MP4 (frames encoded straight to H.264, no waiting in real time) where the browser can, else a real-time recording
  function loadMux() { if (W.Mp4Muxer) return Promise.resolve(true); return new Promise(function (res) { var s = document.createElement("script"); s.src = (W.TRNP_BASE || "") + "/vendor/mp4muxer/mp4-muxer.min.js"; s.onload = function () { res(!!W.Mp4Muxer); }; s.onerror = function () { res(false); }; document.head.appendChild(s); }); }
  function firstOk(L, test) { var i = 0; return (function next() { if (i >= L.length) return Promise.resolve(null); var x = L[i++]; return Promise.resolve(test(x)).then(function (r) { return r && r.supported ? x : next(); }, next); })(); }
  function fastCfg() {
    if (!W.VideoEncoder || !W.VideoFrame || !W.AudioEncoder || !W.AudioData || !(W.OfflineAudioContext || W.webkitOfflineAudioContext)) return Promise.resolve(null);
    return firstOk(["avc1.640028", "avc1.4d0028", "avc1.42001f"], function (c) { return VideoEncoder.isConfigSupported({ codec: c, width: CW, height: CH, bitrate: 2500000, framerate: 25 }); }).then(function (vc) {
      if (!vc) return null; return firstOk([["mp4a.40.2", "aac"], ["opus", "opus"]], function (a) { return AudioEncoder.isConfigSupported({ codec: a[0], sampleRate: 48000, numberOfChannels: 1, bitrate: 128000 }); }).then(function (ac) { return ac ? loadMux().then(function (ok) { return ok ? { vc: vc, ac: ac } : null; }) : null; });
    }).catch(function () { return null; });
  }
  function record(course, o) {
    o = o || {}; var C = clean(course), A = W.AudioContext || W.webkitAudioContext;
    if (!A) return Promise.reject(new Error("This browser can't make video files. Use Chrome on a phone or computer."));
    var cv = document.createElement("canvas"); cv.width = CW; cv.height = CH; var g = cv.getContext("2d"), dac = new A();
    var preP = new Promise(function (res) { preload(C, res); setTimeout(res, 8000); }), plan = [], total = 0, have = 0, want = 0, tl = [];
    C.scenes.forEach(function (s, i) { units(s, C).forEach(function (u, k) { want++; plan.push({ i: i, k: k, u: u }); }); });
    var b64ToBuf = function (b) { var bin = atob(b), a = new Uint8Array(bin.length); for (var j = 0; j < bin.length; j++) a[j] = bin.charCodeAt(j); return a.buffer; };
    function drawAt(tt) {
      var sc = tl.filter(function (x) { return tt >= x.a && tt < x.b; })[0] || tl[tl.length - 1], D = sc.b - sc.a - 0.8, lt = Math.max(0, tt - sc.a), cu = sc.us.filter(function (x) { return tt >= x.at; }).pop() || sc.us[0], f = cu ? clamp((tt - cu.at) / cu.len, 0, 1) : 0, talking = cu && tt < cu.at + cu.len;
      frame(g, C, sc.i, { t: lt, D: Math.max(1, D), p: clamp(lt / Math.max(1, D), 0, 1), talk: talking, unit: cu ? cu.k : 0, unitT: cu ? cu.at - sc.a : 0, capText: cu ? capAt(cu.u, f) : "" });
    }
    return Promise.all([preP].concat(plan.map(function (x) { return Promise.resolve(o.voice ? o.voice(x.u, x.i, x.k) : null).catch(function () { return null; }).then(function (b) { if (!b) return null; return new Promise(function (ok) { dac.decodeAudioData(b64ToBuf(b), function (buf) { ok(buf); }, function () { ok(null); }); }); }).then(function (buf) { x.buf = buf; if (buf) have++; if (o.onProgress) o.onProgress({ stage: "voice", done: have, of: want }); }); }))).then(function () {
      // timeline: every unit gets its clip length (or the estimate), scenes get a short tail
      var t = 0.3; C.scenes.forEach(function (s, i) { var st0 = t, us = plan.filter(function (x) { return x.i === i; }); us.forEach(function (x) { x.at = t; x.len = x.buf ? x.buf.duration : est(x.u.text, C.lang); t += x.len + 0.18; }); t += 0.8; tl.push({ i: i, a: st0, b: t, us: us }); }); total = t;
      return o.fast === false ? null : fastCfg();
    }).then(function (fc) {
      if (fc) return fastMp4(fc).catch(function () { return realTime(); });
      return realTime();
    }).then(function (blob) { try { dac.close(); } catch (e) { } return blob; });
    function fastMp4(fc) {
      var FPS = 25, NF = Math.ceil((total + 0.5) * FPS), SR = 48000, err = null, OAC = W.OfflineAudioContext || W.webkitOfflineAudioContext;
      var mux = new W.Mp4Muxer.Muxer({ target: new W.Mp4Muxer.ArrayBufferTarget(), video: { codec: "avc", width: CW, height: CH, frameRate: FPS }, audio: { codec: fc.ac[1], numberOfChannels: 1, sampleRate: SR }, fastStart: "in-memory", firstTimestampBehavior: "offset" });
      var venc = new VideoEncoder({ output: function (c, m) { mux.addVideoChunk(c, m); }, error: function (e) { err = e; } });
      venc.configure({ codec: fc.vc, width: CW, height: CH, bitrate: 2500000, framerate: FPS });
      var oac = new OAC(1, Math.ceil((total + 0.6) * SR), SR), out = oac.createGain(); out.connect(oac.destination);
      plan.forEach(function (x) { if (!x.buf) return; var src = oac.createBufferSource(); src.buffer = x.buf; src.connect(out); src.start(x.at); });
      if (o.music !== false) new Music(oac, out).start(have ? 0.022 : 0.045);
      return new Promise(function (ok, no) {
        var i = 0; (function step() {
          if (err) return no(err); if (venc.encodeQueueSize > 8) return setTimeout(step, 5);
          var lim = Math.min(NF, i + 10);
          for (; i < lim; i++) { drawAt(i / FPS); var fr = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); venc.encode(fr, { keyFrame: i % (FPS * 2) === 0 }); fr.close(); }
          if (o.onProgress) o.onProgress({ stage: "fast", done: i / FPS, of: NF / FPS });
          if (i < NF) return setTimeout(step, 0);
          venc.flush().then(function () { return oac.startRendering(); }).then(function (buf) {
            var d = buf.getChannelData(0), aenc = new AudioEncoder({ output: function (c, m) { mux.addAudioChunk(c, m); }, error: function (e) { err = e; } });
            aenc.configure({ codec: fc.ac[0], sampleRate: SR, numberOfChannels: 1, bitrate: 128000 });
            for (var q = 0; q < d.length; q += 4800) { var n = Math.min(4800, d.length - q), ad = new AudioData({ format: "f32", sampleRate: SR, numberOfFrames: n, numberOfChannels: 1, timestamp: Math.round(q / SR * 1e6), data: d.slice(q, q + n) }); aenc.encode(ad); ad.close(); }
            return aenc.flush();
          }).then(function () { if (err) throw err; mux.finalize(); ok(new Blob([mux.target.buffer], { type: "video/mp4" })); }).catch(no);
        })();
      });
    }
    function realTime() {
      if (!W.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) return Promise.reject(new Error("This browser can't record video. Use Chrome on a phone or computer."));
      var ac = new A(), dest = ac.createMediaStreamDestination(), master = ac.createGain(); master.gain.value = 1; master.connect(dest); if (o.hear) master.connect(ac.destination);
      if (o.music !== false) { var mu = new Music(ac, master); mu.start(have ? 0.022 : 0.045); }
      var vs = cv.captureStream(30), ms = new MediaStream(vs.getVideoTracks().concat(dest.stream.getAudioTracks())), types = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4;codecs=avc1,mp4a", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"], mt = types.filter(function (x) { try { return MediaRecorder.isTypeSupported(x); } catch (e) { return false; } })[0];
      var mr = new MediaRecorder(ms, mt ? { mimeType: mt, videoBitsPerSecond: 1200000 } : { videoBitsPerSecond: 1200000 }), ch = [];
      return new Promise(function (ok, no) {
        mr.ondataavailable = function (e) { if (e.data && e.data.size) ch.push(e.data); };
        mr.onstop = function () { try { ac.close(); } catch (e) { } var ty = (mr.mimeType || mt || "video/webm").split(";")[0]; ok(new Blob(ch, { type: ty })); };
        mr.onerror = function (e) { no(e.error || new Error("Recording failed")); };
        var T0 = ac.currentTime + 0.25; plan.forEach(function (x) { if (!x.buf) return; var src = ac.createBufferSource(); src.buffer = x.buf; src.connect(master); src.start(T0 + x.at); });
        mr.start(1000); var stop = false;
        (function draw() {
          if (stop) return; var tt = ac.currentTime - T0; if (tt >= total + 0.5) { stop = true; mr.stop(); return; }
          drawAt(tt); if (o.onProgress) o.onProgress({ stage: "rec", done: tt, of: total });
          if (document.hidden) setTimeout(draw, 33); else requestAnimationFrame(draw);
        })();
      });
    }
  }
  function preload(C, cb) { var L = [logoSrc(C.logoL), logoSrc(C.logoR)].concat((C.scenes || []).reduce(function (a, s) { if (s.img) a.push(s.img); var b = bgFor(C, s); if (/^(img:|data:)/.test(b)) a.push(b); return a; }, [])).filter(function (x, i, A) { return x && A.indexOf(x) === i; }), n = L.length; if (!n || typeof Image === "undefined") return cb && cb(); L.forEach(function (s) { img(s); var m = IMGS[s]; if (m.complete && m.naturalWidth) { if (!--n && cb) cb(); } else { m.addEventListener("load", function () { if (!--n && cb) cb(); }); m.addEventListener("error", function () { if (!--n && cb) cb(); }); } }); }
  function cover(cv, course, i) { var C = clean(course); if (!C.scenes.length) return; var g = cv.getContext("2d"); cv.width = CW; cv.height = CH; var s = C.scenes[i || 0], D = sceneSec(s, C), go = function () { frame(g, C, i || 0, { t: D * 0.95, D: D, p: 1, talk: false, unit: 99, unitT: 0, capText: "", cap: false }); }; go(); preload(C, go); }

  W.TRNP = { LANGS: LANGS, NARR: NARR, BGS: BGS, ttsLang: ttsLang, speakable: speakable, txOf: txOf, applyTx: applyTx, withLang: withLang, contentHash: contentHash, setLoader: setLoader, preload: preload, logoSrc: logoSrc, mount: mount, record: record, cover: cover, dur: dur, sceneSec: sceneSec, units: units, clean: clean, cleanScene: cleanScene, sentences: sentences, KINDS: KINDS, WHO: WHO, THEMES: THEMES, CAST: DEF_CAST, frame: frame, W: CW, H: CH };
})(window);
