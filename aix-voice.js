/* 🎤 Voice helpers for the BI AI tools (Meeting → actions, China IT bridge, Retailer 360, Ask BI).
   AIXV.listen({ lang, onPartial, onFinal, onEnd })  — speech → text (BI app: Android recogniser; Chrome / Edge: Web Speech)
   AIXV.recorder({ seconds, onPiece, onLevel })       — long recordings (meetings): a standalone audio piece every N seconds
   AIXV.split(file, seconds)                          — an uploaded recording → pieces of N seconds (16 kHz WAV), for files up to ~30 min
   AIXV.speak(text, lang)                             — spoken answers */
(function () {
  "use strict";
  var W = window;
  function listen(o) {
    o = o || {}; var lang = o.lang || "en-IN";
    if (W.BISpeech && W.BISpeech.start) {
      W.__bisp = function (type, a) { if (type === "partial" && o.onPartial) o.onPartial(a); else if (type === "final" && o.onFinal) o.onFinal(a); else if (type === "error" && o.onError) o.onError(a); if ((type === "end" || type === "final" || type === "error") && o.onEnd) o.onEnd(); };
      try { W.BISpeech.start(lang, true); return { stop: function () { try { W.BISpeech.stop && W.BISpeech.stop(); } catch (e) { } } }; } catch (e) { }
    }
    var R = W.SpeechRecognition || W.webkitSpeechRecognition;
    if (!R) { if (o.onError) o.onError("no-speech-service"); if (o.onEnd) o.onEnd(); return null; }
    var r = new R(); r.lang = lang; r.interimResults = true; r.continuous = false;
    r.onresult = function (e) { var t = "", fin = false; for (var i = 0; i < e.results.length; i++) { t += e.results[i][0].transcript; if (e.results[i].isFinal) fin = true; } if (fin) { if (o.onFinal) o.onFinal(t); } else if (o.onPartial) o.onPartial(t); };
    r.onerror = function (e) { if (o.onError) o.onError(e.error); }; r.onend = function () { if (o.onEnd) o.onEnd(); };
    try { r.start(); } catch (e) { }
    return { stop: function () { try { r.stop(); } catch (e) { } } };
  }
  function blobToDataUrl(b) { return new Promise(function (res) { var f = new FileReader(); f.onload = function () { res(String(f.result)); }; f.readAsDataURL(b); }); }
  // a new MediaRecorder every N seconds, so every piece is a complete file the speech service can read on its own
  function recorder(o) {
    var sec = o.seconds || 30, stream = null, mr = null, live = true, timer = null, ac = null, an = null, raf = 0;
    var type = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].filter(function (t) { return W.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t); })[0] || "";
    function piece() {
      if (!live) return;
      var chunks = []; mr = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 32000 } : undefined);
      mr.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      mr.onstop = function () { var b = new Blob(chunks, { type: (mr.mimeType || type || "audio/webm").split(";")[0] }); if (b.size > 1500) blobToDataUrl(b).then(function (u) { o.onPiece(u.replace(/^data:audio\/([a-z0-9]+);[^,]*,/, "data:audio/$1;base64,")); }); piece(); };
      mr.start(); timer = setTimeout(function () { try { mr.stop(); } catch (e) { } }, sec * 1000);
    }
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).then(function (s) {
      stream = s; piece();
      try { ac = new (W.AudioContext || W.webkitAudioContext)(); an = ac.createAnalyser(); ac.createMediaStreamSource(s).connect(an); var buf = new Uint8Array(an.fftSize); (function lv() { an.getByteTimeDomainData(buf); var m = 0; for (var i = 0; i < buf.length; i++) m = Math.max(m, Math.abs(buf[i] - 128)); if (o.onLevel) o.onLevel(m / 128); raf = requestAnimationFrame(lv); })(); } catch (e) { }
      return { stop: function () { live = false; clearTimeout(timer); try { if (mr && mr.state !== "inactive") mr.stop(); } catch (e) { } setTimeout(function () { s.getTracks().forEach(function (t) { t.stop(); }); }, 300); cancelAnimationFrame(raf); try { ac && ac.close(); } catch (e) { } } };
    });
  }
  function wav(f32, rate) {
    var b = new ArrayBuffer(44 + f32.length * 2), v = new DataView(b), w = function (o2, s2) { for (var i = 0; i < s2.length; i++) v.setUint8(o2 + i, s2.charCodeAt(i)); };
    w(0, "RIFF"); v.setUint32(4, 36 + f32.length * 2, true); w(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, f32.length * 2, true);
    for (var i = 0; i < f32.length; i++) { var x = Math.max(-1, Math.min(1, f32[i])); v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true); }
    return new Blob([b], { type: "audio/wav" });
  }
  function split(file, sec) {
    sec = sec || 30;
    return file.arrayBuffer().then(function (ab) {
      var C = W.OfflineAudioContext || W.webkitOfflineAudioContext, ctx = new C(1, 16000, 16000);
      return new Promise(function (res, rej) { ctx.decodeAudioData(ab, res, rej); });
    }).then(function (buf) {
      if (buf.duration > 40 * 60) throw new Error("The recording is longer than 40 minutes — record live with 🎙 instead, or split it.");
      var rate = 16000, n = Math.ceil(buf.duration * rate), off = new (W.OfflineAudioContext || W.webkitOfflineAudioContext)(1, n, rate), src = off.createBufferSource();
      src.buffer = buf; src.connect(off.destination); src.start();
      return off.startRendering();
    }).then(function (mono) {
      var d = mono.getChannelData(0), step = sec * 16000, out = [];
      for (var i = 0; i < d.length; i += step) out.push(wav(d.subarray(i, Math.min(d.length, i + step)), 16000));
      return Promise.all(out.map(blobToDataUrl));
    });
  }
  function speak(text, lang) {
    var t = String(text || "").replace(/[*#|_`>]/g, " ").replace(/\s+/g, " ").slice(0, 600);
    if (W.BITTS && W.BITTS.speak) { try { W.BITTS.speak(t, lang || "en-IN", 1.0); return; } catch (e) { } }
    if (W.speechSynthesis) { try { var u = new SpeechSynthesisUtterance(t); u.lang = lang || "en-IN"; W.speechSynthesis.cancel(); W.speechSynthesis.speak(u); } catch (e) { } }
  }
  W.AIXV = { listen: listen, recorder: recorder, split: split, speak: speak };
})();
