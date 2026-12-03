// vivo BI — in-app "Guide me" assistant: step-by-step tour with a moving pointer, highlight, voice (English / 中文)
// and typed or spoken commands ("show me compare", "下一步"). Steps come from tools/guide_spec.py (same as the video manual).
(function () {
  "use strict";
  var G = /*GUIDE_DATA*/{};
  var TLX = /*TIMELINE*/{};
  var PRES = /*PRESENTER*/"";
  var page = (location.pathname.split("/").pop() || "").replace(/\.html$/, "");
  var D = G[page]; if (!D || window.__biGuide) return; window.__biGuide = 1;
  var LS = function (k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  var lang = LS("biw-guide-lang") || ((navigator.language || "").toLowerCase().indexOf("zh") === 0 ? "zh" : "en");
  var voice = LS("biw-guide-voice") !== "0", auto = false, i = 0, on = false, timer = null, rec = null;
  var TX = {
    en: { start: "Guide me", step: "Step %1 of %2", back: "◀ Back", next: "Next ▶", done: "Finish", auto: "▶ Auto", pause: "⏸ Pause", ask: "Ask: e.g. how to compare, reports, next…", nf: "This part is not on this screen — skipped.", nomatch: "No step matches that. Try: compare, reports, payments, next, back.", hi: "Hi! I'll walk you through %1 step by step. Tap Next, or ▶ Auto and I'll do it for you." },
    zh: { start: "引导", step: "第 %1 步，共 %2 步", back: "◀ 上一步", next: "下一步 ▶", done: "完成", auto: "▶ 自动", pause: "⏸ 暂停", ask: "提问：例如 如何对比、报告、下一步…", nf: "此屏幕上没有这一部分——已跳过。", nomatch: "没有匹配的步骤。试试：对比、报告、付款、下一步、上一步。", hi: "你好！我将一步步带你了解 %1。点击下一步，或点击 ▶ 自动 由我演示。" } };
  var t = function (k) { return TX[lang][k]; };
  var css = document.createElement("style");
  css.textContent = "#bg-btn{position:fixed;right:14px;bottom:52px;z-index:100000;width:52px;height:52px;border-radius:50%;border:0;background:linear-gradient(135deg,#5B50E6,#8B3FD9);color:#fff;font:700 22px/52px Arial;box-shadow:0 6px 20px rgba(60,40,180,.45);cursor:pointer}" +
    "#bg-btn span{position:absolute;right:58px;top:13px;background:#12163A;color:#fff;font:600 12px Arial;padding:5px 9px;border-radius:99px;white-space:nowrap}" +
    "#bg-spot{position:fixed;z-index:100001;border-radius:14px;border:3px solid #FFC83D;box-shadow:0 0 0 9999px rgba(10,12,35,.55),0 0 18px 4px rgba(255,200,61,.7);pointer-events:none;transition:all .55s cubic-bezier(.4,0,.2,1)}" +
    "#bg-ptr{position:fixed;z-index:100003;width:34px;height:34px;pointer-events:none;transition:left .7s cubic-bezier(.4,0,.2,1),top .7s cubic-bezier(.4,0,.2,1);filter:drop-shadow(0 3px 4px rgba(0,0,0,.4))}" +
    "#bg-rip{position:fixed;z-index:100002;width:20px;height:20px;margin:-10px 0 0 -10px;border:3px solid #fff;border-radius:50%;pointer-events:none;opacity:0}" +
    "#bg-rip.go{animation:bgr 1s ease-out 2}@keyframes bgr{0%{transform:scale(.5);opacity:.9}100%{transform:scale(3.2);opacity:0}}" +
    "#bg-card{position:fixed;left:50%;transform:translateX(-50%);z-index:100004;width:min(440px,94vw);background:#fff;border-radius:18px;box-shadow:0 10px 40px rgba(0,0,0,.35);padding:14px 16px 12px;font:14px/1.45 Arial,'PingFang SC','Microsoft YaHei',sans-serif;color:#12163A;transition:top .4s,bottom .4s}" +
    "#bg-card .h{display:flex;align-items:center;gap:8px}#bg-card .h b{flex:1;font-size:13px;color:#5B50E6}#bg-card .x{border:0;background:#EEF0F8;border-radius:99px;padding:4px 9px;font:600 12px Arial;cursor:pointer;color:#12163A}#bg-card .x.on{background:#5B50E6;color:#fff}" +
    "#bg-card .tt{font-size:16px;font-weight:600;margin:8px 0 10px;min-height:44px}#bg-card .bar{height:4px;background:#EEF0F8;border-radius:9px;overflow:hidden;margin-top:6px}#bg-card .bar i{display:block;height:100%;background:#5B50E6;transition:width .3s}" +
    "#bg-card .nv{display:flex;gap:8px}#bg-card .nv button{flex:1;border:0;border-radius:12px;padding:10px;font:700 14px Arial;cursor:pointer}#bg-card .b1{background:#EEF0F8;color:#12163A}#bg-card .b2{background:#5B50E6;color:#fff}#bg-card .b3{background:#FFF1CC;color:#7A5200}" +
    "#bg-card .ask{display:flex;gap:6px;margin-top:10px}#bg-card .ask input{flex:1;border:1px solid #DDE0F0;border-radius:10px;padding:8px 10px;font:13px Arial}#bg-card .ask button{border:0;border-radius:10px;background:#EEF0F8;padding:0 11px;font-size:16px;cursor:pointer}#bg-card .note{font-size:12px;color:#B42318;margin-top:6px;min-height:0}" +
    "#bg-card .pv{position:absolute;right:14px;top:-66px;width:62px;height:74px;pointer-events:none}#bg-card .pv svg{width:62px;height:74px;filter:drop-shadow(0 4px 8px rgba(0,0,0,.3))}" +
    "#bg-vid{position:fixed;inset:0;z-index:100010;background:#0B0D24;display:flex;flex-direction:column}#bg-vid video{flex:1;width:100%;min-height:0;background:#000}#bg-vid .vb{display:flex;gap:8px;align-items:center;padding:10px;color:#fff;font:600 13px Arial,'PingFang SC',sans-serif}" +
    "#bg-vid .vb button,#bg-vid .vb select{border:0;border-radius:10px;padding:8px 11px;font:700 13px Arial,'PingFang SC',sans-serif;background:#23286A;color:#fff}#bg-vid .vb button.on{background:#5B50E6}#bg-vid select{min-width:0;max-width:100%;text-overflow:ellipsis}#bg-vid .cap{padding:8px 110px 4px 14px;color:#E9EAFF;font:15px/1.45 Arial,'PingFang SC',sans-serif;min-height:66px}" +
    "#bg-vid .vp{position:absolute;right:10px;bottom:66px;width:92px;height:110px;pointer-events:none}#bg-vid .vp svg{width:92px;height:110px;filter:drop-shadow(0 6px 12px rgba(0,0,0,.5))}";
  document.head.appendChild(css);
  var btn = document.createElement("button"); btn.id = "bg-btn"; btn.type = "button"; btn.innerHTML = "🧭<span>" + t("start") + "</span>";
  btn.onclick = function () { on ? stop() : start(); };
  document.body.appendChild(btn);
  setTimeout(function () { var s = btn.querySelector("span"); if (s) s.style.display = "none"; }, 6000);
  var spot, ptr, rip, card;
  function el(tag, id, html) { var e = document.createElement(tag); e.id = id; if (html) e.innerHTML = html; document.body.appendChild(e); return e; }
  function vis(e) { var r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4) return false; var s = getComputedStyle(e); return s.visibility !== "hidden" && s.display !== "none"; }
  function find(q) {
    if (!q) return null; var mine = function (e) { return e.closest && e.closest("#bg-card,#bg-btn"); };
    if (q.indexOf("css:") === 0) { var L = q.slice(4).split(","); for (var k = 0; k < L.length; k++) { var a = [].slice.call(document.querySelectorAll(L[k].trim())).filter(function (e) { return vis(e) && !mine(e); }); if (a.length) return a[0]; } return null; }
    var best = null, ba = 1e12;
    [].forEach.call(document.body.querySelectorAll("*"), function (e) { if (mine(e) || !vis(e)) return; var tx = e.innerText || e.placeholder || e.value || ""; if (tx.indexOf(q) < 0) return; var r = e.getBoundingClientRect(), a = r.width * r.height; if (a < ba) { ba = a; best = e; } });
    if (best) { var c = best.closest("button,a,.tile,.card,li,tr,label"); if (c && c.getBoundingClientRect().height < 160 && !mine(c)) best = c; }
    return best;
  }
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  function press(e) { ["pointerdown", "mousedown", "pointerup", "mouseup"].forEach(function (ty) { try { e.dispatchEvent(new MouseEvent(ty, { bubbles: true, cancelable: true, view: window })); } catch (x) { } }); e.click(); }
  async function run(do_) {
    for (var k = 0; k < do_.length; k++) {
      var a = do_[k], e;
      if (a[0] === "page" && a[1] !== page) return false;
      if (a[0] === "wait") await sleep(Math.min(a[1], 2500));
      if (a[0] === "top") { scrollTo({ top: 0, behavior: "smooth" }); await sleep(350); }
      if (a[0] === "clicktext" && (e = find(a[1]))) { press(e); await sleep(900); }
      if (a[0] === "clickcss" && (e = find("css:" + a[1]))) { press(e); await sleep(900); }
      if ((a[0] === "scrolltext" || a[0] === "scroll") && (e = find(a[1]))) { e.scrollIntoView({ block: "center", behavior: "smooth" }); await sleep(500); }
      if (a[0] === "fill" && (e = find("css:" + a[1]))) { e.focus(); await sleep(300); e.value = a[2]; e.dispatchEvent(new Event("input", { bubbles: true })); await sleep(900); }
    }
    return true;
  }
  var curEl = null;
  function place() {
    if (!on) return;
    if (!curEl || !document.contains(curEl)) { spot.style.opacity = 0; ptr.style.opacity = 0; card.style.top = "auto"; card.style.bottom = "14px"; return; }
    var r = curEl.getBoundingClientRect(), p = 6;
    spot.style.opacity = 1; ptr.style.opacity = 1;
    spot.style.left = (r.left - p) + "px"; spot.style.top = (r.top - p) + "px"; spot.style.width = (r.width + p * 2) + "px"; spot.style.height = (Math.min(r.height, innerHeight - 40) + p * 2) + "px";
    var cx = r.left + Math.min(r.width / 2, 120), cy = r.top + Math.min(r.height / 2, 60);
    ptr.style.left = cx + "px"; ptr.style.top = cy + "px"; rip.style.left = cx + "px"; rip.style.top = cy + "px";
    if (cy > innerHeight * 0.52) { card.style.bottom = "auto"; card.style.top = "12px"; } else { card.style.top = "auto"; card.style.bottom = "14px"; }
  }
  addEventListener("scroll", function () { if (on) requestAnimationFrame(place); }, { passive: true }); addEventListener("resize", function () { if (on) place(); });
  var sayTok = 0, talking = false;
  function talk(onOff) { talking = onOff; }
  setInterval(function () {   // presenter: mouth moves while talking, blinks now and then
    var k = Math.floor(Date.now() / 120) % 8, m = talking ? [1, 2, 1, 0, 2, 1, 2, 0][k] : 0, bl = Date.now() % 3600 < 140;
    [].forEach.call(document.querySelectorAll(".bi-pres"), function (svg) { for (var q = 0; q < 3; q++) { var g = svg.querySelector(".bp-m" + q); if (g) g.style.display = q === m ? "" : "none"; } var e = svg.querySelector(".bp-eyes"), b = svg.querySelector(".bp-blink"); if (e) e.style.display = bl ? "none" : ""; if (b) b.style.display = bl ? "" : "none"; });
  }, 120);
  function hush() { sayTok++; talk(false); try { if (window.BITTS) window.BITTS.stop(); } catch (e) { } try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) { } }
  function say(text, cb, langOverride) {
    hush(); var tok = sayTok, lg = langOverride || lang, clean = String(text || "").replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, "").trim();
    var est = 1800 + clean.length * (lg === "zh" ? 230 : 70);
    if (!voice) { if (cb) timer = setTimeout(cb, 2500 + clean.length * (lg === "zh" ? 180 : 55)); return; }
    if (window.BITTS) {   // inside the BI app: Android text-to-speech (the app's WebView has no working speechSynthesis)
      var doneB = false, finB = function () { if (doneB || tok !== sayTok) return; doneB = true; talk(false); if (cb) timer = setTimeout(cb, 600); };
      window.__bitts = function (type, a) {
        if (tok !== sayTok) return;
        if (type === "start") talk(true); else if (type === "end" && a !== "stop") finB(); else if (type === "error") finB();
        else if (type === "nolang") { var n = card && card.querySelector(".note"); if (n) n.textContent = lg === "zh" ? "此手机没有中文语音——请在 设置 → 文字转语音 中安装。" : "No voice for this language on the phone — install it in Settings → Text-to-speech."; }
      };
      talk(true); try { window.BITTS.speak(clean, lg === "zh" ? "zh-CN" : "en-IN", 1); } catch (e) { finB(); }
      setTimeout(function () { if (!doneB && tok === sayTok) finB(); }, est + 4000);
      return;
    }
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) { talk(true); setTimeout(function () { if (tok === sayTok) talk(false); }, est); if (cb) timer = setTimeout(cb, est); return; }
    var u = new SpeechSynthesisUtterance(clean);
    u.lang = lg === "zh" ? "zh-CN" : "en-IN"; u.rate = lg === "zh" ? 1 : 1.02;
    var vs = speechSynthesis.getVoices().filter(function (v) { return v.lang && v.lang.toLowerCase().indexOf(lg === "zh" ? "zh" : "en") === 0; });
    var pref = vs.filter(function (v) { return /IN|India/i.test(v.lang + v.name); })[0]; if (lg === "en" && pref) u.voice = pref; else if (vs[0]) u.voice = vs[0];
    var fired = false, fin = function () { if (fired || tok !== sayTok) return; fired = true; talk(false); if (cb) timer = setTimeout(cb, 700); };
    u.onstart = function () { talk(true); }; u.onend = fin; u.onerror = fin; talk(true); speechSynthesis.speak(u);
    setTimeout(function () { if (!fired && tok === sayTok && !speechSynthesis.speaking) fin(); }, 2500);
    setTimeout(function () { if (!fired && tok === sayTok) fin(); }, est + 5000);
  }
  function render(note) {
    var S = D.steps, s = S[i];
    card.innerHTML = '<div class="pv">' + PRES + '</div><div class="h"><b>' + "🧭 " + D.title[lang] + " · " + t("step").replace("%1", i + 1).replace("%2", S.length) + '</b><button class="x' + (lang === "en" ? " on" : "") + '" data-l="en">EN</button><button class="x' + (lang === "zh" ? " on" : "") + '" data-l="zh">中文</button><button class="x' + (voice ? " on" : "") + '" data-v>🔊</button><button class="x" data-vid title="Video manual">🎬</button><button class="x" data-q>✕</button></div>' +
      '<div class="bar"><i style="width:' + Math.round((i + 1) * 100 / S.length) + '%"></i></div><div class="tt"></div>' +
      '<div class="nv"><button class="b1" data-b>' + t("back") + '</button><button class="b3" data-a>' + (auto ? t("pause") : t("auto")) + '</button><button class="b2" data-n>' + (i === S.length - 1 ? t("done") : t("next")) + "</button></div>" +
      '<div class="ask"><input placeholder="' + t("ask") + '"><button data-m title="Speak">🎤</button></div><div class="note"' + (note && note.indexOf(t("hi").slice(0, 6)) === 0 ? ' style="color:#5B50E6"' : "") + ">" + (note || "") + "</div>";
    card.querySelector(".tt").textContent = s[lang];
    card.querySelector("[data-b]").onclick = function () { auto = false; go(i - 1); };
    card.querySelector("[data-n]").onclick = function () { if (i === S.length - 1) stop(); else go(i + 1); };
    card.querySelector("[data-a]").onclick = function () { auto = !auto; if (auto) go(i, true); else { clearTimeout(timer); hush(); render(); } };
    card.querySelector("[data-q]").onclick = stop;
    card.querySelector("[data-vid]").onclick = function () { auto = false; clearTimeout(timer); hush(); openVid(); };
    card.querySelector("[data-v]").onclick = function () { voice = !voice; LS("biw-guide-voice", voice ? "1" : "0"); if (!voice) hush(); render(); };
    [].forEach.call(card.querySelectorAll("[data-l]"), function (b) { b.onclick = function () { lang = b.dataset.l; LS("biw-guide-lang", lang); render(); say(S[i][lang]); }; });
    var inp = card.querySelector("input"); inp.onkeydown = function (e) { if (e.key === "Enter") command(inp.value); };
    card.querySelector("[data-m]").onclick = listen;
  }
  async function go(n, keepAuto) {
    var S = D.steps; if (n < 0) n = 0; if (n >= S.length) return stop();
    clearTimeout(timer); i = n; if (!keepAuto && !auto) auto = false;
    render(); if (spot) spot.style.opacity = 0.35;
    var s = S[i], ok = true; try { ok = await run(s.do); } catch (x) { }
    if (!ok && !s.opt) { render(t("nf")); return auto ? go(i + 1, true) : null; }
    curEl = find(s.at);
    if (curEl) { var r = curEl.getBoundingClientRect(); if (r.top < 60 || r.bottom > innerHeight - 60 || r.left < 0 || r.right > innerWidth) { curEl.scrollIntoView({ block: r.top < 60 || r.bottom > innerHeight - 60 ? "center" : "nearest", inline: "center", behavior: "smooth" }); await sleep(450); } }
    if (!curEl && s.opt) { if (i < S.length - 1) return go(i + 1, keepAuto); }
    render(); place();
    rip.classList.remove("go"); if (s.tap && curEl) { void rip.offsetWidth; rip.classList.add("go"); }
    say(s[lang], auto ? function () { if (auto && on) { if (i < S.length - 1) go(i + 1, true); else { auto = false; render(); } } } : null);
  }
  function norm(x) { return (x || "").toLowerCase().replace(/[^\p{L}\p{N} ]/gu, " ").replace(/\s+/g, " ").trim(); }
  function command(q) {
    var n = norm(q); if (!n) return;
    if (/^(next|下一步|继续)/.test(n)) return go(i + 1);
    if (/^(back|previous|上一步|返回)/.test(n)) return go(i - 1);
    if (/^(stop|close|exit|停止|关闭|退出)/.test(n)) return stop();
    if (/^(auto|play|自动|播放)/.test(n)) { auto = true; return go(i, true); }
    if (/^(chinese|中文)/.test(n)) { lang = "zh"; LS("biw-guide-lang", lang); return go(i); }
    if (/^(english|英文)/.test(n)) { lang = "en"; LS("biw-guide-lang", lang); return go(i); }
    var stopw = /^(how|to|the|a|an|me|show|i|do|what|is|where|can|of|in|on|for|and|tab|please|如何|怎么|怎样|显示|给我|看)$/;
    var words = n.split(" ").filter(function (w) { return w && !stopw.test(w); });
    var cjk = n.replace(/[a-z0-9 ]/g, "");
    var best = -1, bs = 0;
    D.steps.forEach(function (s, k) {
      var hay = norm(s.en + " " + s.zh + " " + s.at), key = norm(s.at + " " + s.do.map(function (a) { return a[0] === "clicktext" ? a[1] : ""; }).join(" ")), sc = 0;
      words.forEach(function (w) { if (hay.indexOf(w) >= 0) sc += w.length > 3 ? 2 : 1; if (key.indexOf(w) >= 0) sc += 3; });
      for (var c = 0; c + 1 < cjk.length; c++) { if (hay.indexOf(cjk.substr(c, 2)) >= 0) sc += 1; if (key.indexOf(cjk.substr(c, 2)) >= 0) sc += 2; }
      if (sc > bs) { bs = sc; best = k; }
    });
    if (best < 0) return render(t("nomatch"));
    auto = false; go(best);
  }
  function listen() {
    var R = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!R && window.BISpeech) {   // inside the BI app: Android speech recogniser
      window.__bisp = function (type, a) {
        var inp = card && card.querySelector("input"), m = card && card.querySelector("[data-m]");
        if (type === "partial" && inp) inp.value = a; else if (type === "final") { if (inp) inp.value = a; command(a); }
        else if (type === "error") { var n = card && card.querySelector(".note"); if (n) n.textContent = a === "not-allowed" ? (lang === "zh" ? "请允许应用使用麦克风" : "Allow the microphone for the app") : (lang === "zh" ? "没听清——请再说一次" : "Didn't catch that — try again"); }
        if ((type === "end" || type === "final" || type === "error") && m) m.textContent = "🎤";
      };
      try { window.BISpeech.start(lang === "zh" ? "zh-CN" : "en-IN", true); var mm = card.querySelector("[data-m]"); if (mm) mm.textContent = "⏺"; } catch (e) { }
      return;
    }
    if (!R) return render(lang === "zh" ? "此设备不支持语音输入——请输入文字。" : "Voice input is not available here — type instead.");
    try { if (rec) rec.abort(); rec = new R(); rec.lang = lang === "zh" ? "zh-CN" : "en-IN"; rec.interimResults = false;
      rec.onresult = function (e) { var q = e.results[0][0].transcript; var inp = card.querySelector("input"); if (inp) inp.value = q; command(q); };
      rec.start(); var m = card.querySelector("[data-m]"); if (m) m.textContent = "⏺"; } catch (e) { }
  }
  // ---- 🎬 narrated video manual: the phone speaks every step in sync and holds the picture until each sentence ends ----
  var vid = null;
  function closeVid() { if (!vid) return; var vv = vid.querySelector("video"); vid.remove(); vid = null; try { vv.pause(); } catch (e) { } hush(); }
  function openVid() {
    closeVid(); var vl = lang, T = TLX[vl] || [], cur = -1, wait = false;
    vid = document.createElement("div"); vid.id = "bg-vid";
    vid.innerHTML = '<div class="vb"><b style="flex:1">🎬 ' + (vl === "zh" ? "视频手册 · 有声讲解" : "Video manual · narrated") + '</b><button data-vl="en" class="' + (vl === "en" ? "on" : "") + '">EN</button><button data-vl="zh" class="' + (vl === "zh" ? "on" : "") + '">中文</button><button data-vv class="' + (voice ? "on" : "") + '">🔊</button><button data-vx>✕</button></div>' +
      '<div class="vb" style="padding-top:0"><button data-vexp style="flex:1;background:#13693F">⬇ ' + (vl === "zh" ? "导出带语音的视频 (MP4)" : "Export video with voice (MP4)") + '</button></div><div class="xp" style="display:none;padding:0 12px 8px;color:#C9F2D9;font:13px Arial,\'PingFang SC\',sans-serif"><div class="xt"></div><div style="height:6px;background:#23286A;border-radius:9px;margin-top:6px;overflow:hidden"><i style="display:block;height:100%;width:0;background:#3DD68C"></i></div></div>' +
      '<video playsinline controls preload="metadata" src="/media/vbi-tools-manual-' + vl + '.mp4"></video><div class="cap"></div><div class="vb"><select data-vc style="flex:1"></select></div><div style="color:#9AA0D0;font:12px Arial;padding:0 12px 10px">' + (vl === "zh" ? "横屏观看效果更好 · 语音由手机朗读" : "Turn the phone sideways for a bigger picture · the phone reads every step aloud") + '</div><div class="vp">' + PRES + "</div>";
    document.body.appendChild(vid);
    var v = vid.querySelector("video"), cap = vid.querySelector(".cap"), sel = vid.querySelector("[data-vc]");
    T.forEach(function (x, k) { if (x[3]) { var o = document.createElement("option"); o.value = k; o.textContent = "▶ " + x[2]; sel.appendChild(o); } });
    sel.onchange = function () { var k = +sel.value; cur = -1; wait = false; hush(); v.currentTime = T[k][0] + 0.05; v.play().catch(function () { }); };
    vid.querySelector("[data-vx]").onclick = closeVid;
    var xp = vid.querySelector(".xp"), xt = vid.querySelector(".xt"), xbar = xp.querySelector("i"), xb = vid.querySelector("[data-vexp]");
    xb.onclick = function () {
      var zh = vl === "zh";
      if (!(window.BITTS && window.BITTS.canExport && +window.BITTS.canExport() >= 2)) {
        xp.style.display = ""; xt.textContent = zh ? "导出带语音的视频需要 BI 应用 9.2 或更高版本（应用内使用手机语音生成）。请在应用中更新后，从这里导出。" : "Export with voice works in the BI app (version 9.2 or later) — it uses the phone's voice. Update the app, then export from here.";
        return;
      }
      try { v.pause(); } catch (e) { } hush();
      window.__bivx = function (type, a) {
        if (!vid) return; xp.style.display = "";
        if (type === "prog") { var q = String(a).split("|"); xt.textContent = q[0]; xbar.style.width = (+q[1] || 0) + "%"; }
        else if (type === "done") { xbar.style.width = "100%"; xt.textContent = (zh ? "✅ 已保存到“下载”：" : "✅ Saved to Downloads: ") + a; xb.disabled = false; }
        else if (type === "error") { xt.textContent = a === "nolang" ? (zh ? "此手机没有中文语音。请在 设置 → 文字转语音 中安装中文语音后重试。" : "This phone has no voice for this language — install it in Settings → Text-to-speech, then try again.") : (zh ? "导出失败：" : "Export failed: ") + a; xb.disabled = false; }
      };
      var r = window.BITTS.exportVideo(location.origin + "/media/vbi-tools-manual-" + vl + ".mp4", vl, JSON.stringify(T.map(function (x) { return [x[0], x[1], x[2]]; })), "vivo_BI_Tools_Manual_" + vl.toUpperCase() + "_voice.mp4");
      if (r === "busy") { xp.style.display = ""; xt.textContent = zh ? "正在导出中，请稍候。" : "An export is already running — please wait."; return; }
      if (r !== "ok") { xp.style.display = ""; xt.textContent = zh ? "无法开始导出。" : "Couldn't start the export."; return; }
      xb.disabled = true; xp.style.display = ""; xt.textContent = zh ? "正在开始… 约需 3–6 分钟，请保持应用打开。" : "Starting… takes about 3–6 minutes — keep the app open.";
    };
    vid.querySelector("[data-vv]").onclick = function () { voice = !voice; LS("biw-guide-voice", voice ? "1" : "0"); this.classList.toggle("on", voice); if (!voice) { hush(); if (wait) { wait = false; v.play(); } } };
    [].forEach.call(vid.querySelectorAll("[data-vl]"), function (b) { b.onclick = function () { lang = b.dataset.vl; LS("biw-guide-lang", lang); openVid(); }; });
    v.addEventListener("seeking", function () { if (!wait) { cur = -1; hush(); } });
    v.addEventListener("timeupdate", function () {
      if (!vid) return; var t = v.currentTime, k = -1;
      for (var q = 0; q < T.length; q++) if (t >= T[q][0] && t < T[q][1]) { k = q; break; }
      if (k < 0) return;
      if (k !== cur) { cur = k; cap.textContent = T[k][2]; var myK = k; if (voice) say(T[k][2], function () { if (vid && wait && cur === myK) { wait = false; v.play().catch(function () { }); } }, vl); }
      if (voice && talking && t > T[k][1] - 0.3 && !v.paused) { wait = true; v.pause(); }   // hold until the sentence is finished
    });
    v.addEventListener("pause", function () { if (!wait) hush(); });
    v.play().catch(function () { });
  }
  function start() {
    on = true; auto = false; i = 0; btn.innerHTML = "✕";
    spot = el("div", "bg-spot"); rip = el("div", "bg-rip"); card = el("div", "bg-card");
    ptr = el("div", "bg-ptr", '<svg viewBox="0 0 40 40" width="34" height="34"><path d="M5 3 L5 33 L13 26 L19 38 L25 35 L19 23 L30 23 Z" fill="#fff" stroke="#12163A" stroke-width="2.5" stroke-linejoin="round"/></svg>');
    ptr.style.left = (innerWidth / 2) + "px"; ptr.style.top = (innerHeight * 0.7) + "px";
    var m = document.getElementById("bi-link-menu"); if (m) m.remove();
    curEl = null; card.style.bottom = "14px"; i = 0;
    D.steps[0] && render(t("hi").replace("%1", D.title[lang])) ; say(t("hi").replace("%1", D.title[lang]));
    setTimeout(function () { if (on) go(0); }, 1800);
  }
  function stop() {
    on = false; auto = false; clearTimeout(timer); hush(); try { rec && rec.abort(); } catch (e) { } closeVid();
    ["bg-spot", "bg-ptr", "bg-rip", "bg-card"].forEach(function (id) { var e = document.getElementById(id); if (e) e.remove(); });
    btn.innerHTML = "🧭";
  }
  window.biGuide = { start: start, stop: stop, cmd: command, go: function (n) { if (!on) start(); setTimeout(function () { go(n); }, 1900); } };
  if (/[?&]guide=1/.test(location.search)) setTimeout(start, 1500);
})();
