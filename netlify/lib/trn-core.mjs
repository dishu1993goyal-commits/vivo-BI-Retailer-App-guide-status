// 🎬 Training Studio: courses = an animated video + a short test, shared by a short link (/t/<code>), tracked live.
//   trn-*    signed in:  trn-list · trn-get · trn-track · trn-voice-status (everyone: live courses; HO admin: all)
//                        trn-save · trn-del · trn-status · trn-cfg-get · trn-cfg-set · trn-seed · trn-reset (HO admin only)
//   trn-p-*  public page (no login): trn-p-get · trn-p-reg · trn-p-beat · trn-p-vdone · trn-p-test · trn-p-submit · trn-p-voice
//   trn-portal · trn-short · trn-remind · trn-gform · trn-gres · trn-job-get (HO admin) · trn-p-geo · trn-p-me · trnRemind() hourly · runTrnJob() background
// A course counts as COMPLETED only when the video was watched to the end (checked on the server by watch time) AND the test was passed.
// Keys: trn:c:<id> course · trn:code:<code> → { id } · trn:cfg defaults · trn:v:<id>:<pid> one viewer · trn:o:<id> link opens · trn:seeded
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { SEED } from "./trn-seed.mjs";
import { ttsKey } from "./man-core.mjs";

const J = (s, b) => new Response(JSON.stringify(b), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const S = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/\s+/g, " ").trim().slice(0, n);
const num = (v, d) => { const n = Number(v); return isFinite(n) ? n : d; };
const low = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
const cid = (v) => String(v || "").replace(/[^a-zA-Z0-9]/g, "").slice(0, 40);
const ist = (t) => new Date(t + 19800000).toISOString().slice(0, 10);
const hash = (s) => createHash("sha256").update(String(s)).digest("hex");
export const STATES = ["Bihar", "Chhattisgarh", "Delhi", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu & Kashmir", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh", "MHA", "MHM", "MHN", "MHP", "North East", "Odisha", "Punjab", "Rajasthan", "Tamil Nadu", "Telangana", "Uttar Pradesh", "Uttarakhand", "West Bengal"];
export const PLACES = STATES.concat(["HO (head office)", "Other"]);
export const ROLES = ["State BI team", "Affordability team", "Sales team", "VBM / promoter team", "Retailer / store", "HR & admin", "Marketing", "Service centre", "Finance & legal", "IT", "Management", "Finance partner", "Other"];
const KINDS = ["title", "talk", "points", "flow", "compare", "scenario", "error", "stat", "checklist", "fun", "summary", "shot"];
// languages a course can be written in or translated into (Hinglish is voiced by the Hindi voice); the regional language of each state for the learner's switch
export const LANGS = ["en", "hi", "hinglish", "bn", "ta", "te", "mr", "gu", "kn", "ml", "pa", "or"];
export const ttsLang = (l) => (l === "hinglish" ? "hi" : LANGS.includes(l) ? l : "en");
export const STATE_LANG = { Bihar: "hi", Chhattisgarh: "hi", Delhi: "hi", Gujarat: "gu", Haryana: "hi", "Himachal Pradesh": "hi", "Jammu & Kashmir": "hi", Jharkhand: "hi", Karnataka: "kn", Kerala: "ml", "Madhya Pradesh": "hi", MHA: "mr", MHM: "mr", MHN: "mr", MHP: "mr", "North East": "bn", Odisha: "or", Punjab: "pa", Rajasthan: "hi", "Tamil Nadu": "ta", Telangana: "te", "Uttar Pradesh": "hi", Uttarakhand: "hi", "West Bengal": "bn" };
const NARR = ["priya", "shubh", "anushka", "manisha", "vidya", "arya", "abhilash", "karun", "hitesh"];
const BGS = ["auto", "plain", "shop", "store", "office", "city", "phone", "shapes", "data", "confetti"];
const IMGREF = /^img:[a-f0-9]{16}$/;
// short forms are said letter by letter (EMI → E M I); the admin's own words the way they want them said — the same rule as trnplay.js
const WORDS = "OK,NOT,AND,THE,YOU,NOW,ALL,NEW,YES,NO,WHO,WHAT,STOP,SALE,NOTE,DONE,FREE,ONLY,MUST,DO,GO,UP,IS,IT,TO,IN,ON,AT,BY,OR,IF,OF,SO,WE,BE,MY,ME,AS,AN,HE,PIN,SIM,NASA,ASAP,COVID,WIFI,LOL,FAQ".split(",");
export function speakable(text, lex) {
  let t = String(text || ""); const keep = {}; WORDS.forEach((w) => { keep[w] = 1; });
  [["vWork", "V Work"], ["vChat", "V Chat"]].concat(Array.isArray(lex) ? lex : []).forEach((p) => { if (!p || !p[0]) return; if (p[1] === p[0].toUpperCase() || !p[1]) { keep[p[0].toUpperCase()] = 1; return; } const re = new RegExp("(^|[^A-Za-z0-9])" + String(p[0]).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?=$|[^A-Za-z0-9])", "g"); t = t.replace(re, (m, a) => a + p[1]); });
  return t.replace(/(^|[^A-Za-z0-9])([A-Z]{2,6})(s?)(?=$|[^A-Za-z0-9])/g, (m, a, w, pl) => (keep[w] ? m : a + w.split("").join(" ") + (pl ? "'s" : "")));
}
const TX = ["t", "sub", "say", "l", "r", "story", "ask", "ans", "msg", "mean", "fix", "unit", "note", "line"];
function applyTx(sc, x) {
  if (!x || typeof x !== "object") return sc; const o = Object.assign({}, sc);
  TX.forEach((k) => { if (typeof x[k] === "string" && x[k].trim() && sc[k] != null) o[k] = x[k]; });
  if (Array.isArray(x.items) && sc.items && x.items.length === sc.items.length) o.items = x.items.map(String);
  if (Array.isArray(x.lines) && sc.lines && x.lines.length === sc.lines.length) o.lines = sc.lines.map((l, i) => { const v = x.lines[i]; return { w: l.w, s: String(v && typeof v === "object" ? v.s : v || l.s) }; });
  if (Array.isArray(x.rows) && sc.rows && x.rows.length === sc.rows.length) o.rows = x.rows.map((r, i) => [String((r && r[0]) || sc.rows[i][0]), String((r && r[1]) || sc.rows[i][1])]);
  if (sc.k === "talk" && o.lines) o.say = o.lines.map((l) => l.s).join(" ");
  return o;
}
export function withLang(c, code) {
  if (!code || code === c.lang || !c.tracks || !c.tracks[code]) return c; const tr = c.tracks[code];
  return Object.assign({}, c, { lang: code, title: tr.title || c.title, sub: tr.sub || c.sub, scenes: c.scenes.map((sc, i) => applyTx(sc, (tr.scenes || [])[i])) });
}
function cleanTrack(x, c) {   // a translation: the same scenes and questions, text only
  if (!x || typeof x !== "object" || !Array.isArray(x.scenes)) return null; const tx = (v) => { const o = {}; if (!v || typeof v !== "object") return o; TX.forEach((k) => { if (v[k] != null) o[k] = S(v[k], k === "say" ? 900 : 400); }); if (Array.isArray(v.items)) o.items = v.items.slice(0, 7).map((i) => S(i, 220)); if (Array.isArray(v.lines)) o.lines = v.lines.slice(0, 8).map((l) => S(l && typeof l === "object" ? l.s : l, 300)); if (Array.isArray(v.rows)) o.rows = v.rows.slice(0, 6).map((r) => [S(r && r[0], 160), S(r && r[1], 160)]); return o; };
  return { title: S(x.title, 140), sub: S(x.sub, 200), about: S(x.about, 900), scenes: x.scenes.slice(0, 30).map(tx), questions: (Array.isArray(x.questions) ? x.questions : []).slice(0, 30).map((q) => ({ q: S(q && q.q, 480), options: (Array.isArray(q && q.options) ? q.options : []).slice(0, 5).map((o) => S(o, 240)), why: S(q && q.why, 450) })), h: S(x.h, 40), at: num(x.at, 0), by: S(x.by, 60) };
}
const WHO = ["ground", "partner", "vivo", "none"];
const THEMES = ["blue", "teal", "purple", "green", "orange", "red"];
const MAXV = 30000;

// ---------------------------------------------------------------- cleaning (the same limits as trnplay.js)
const arr = (v, n, m) => (Array.isArray(v) ? v : typeof v === "string" ? v.split("\n") : []).map((x) => S(x, m || 160)).filter(Boolean).slice(0, n);
function cleanScene(s) {
  if (!s || typeof s !== "object") return null; const k = KINDS.includes(s.k) ? s.k : "points", x = { k, t: S(s.t, 90), say: S(s.say, 680) };
  if (s.sub) x.sub = S(s.sub, 140); if (s.items) x.items = arr(s.items, 7, 150); if (s.icons) x.icons = arr(s.icons, 7, 4);
  if (k === "talk") x.lines = (Array.isArray(s.lines) ? s.lines : []).slice(0, 8).map((l) => ({ w: Math.max(0, Math.min(3, Math.round(num(l && l.w, 0)))), s: S(l && l.s, 200) })).filter((l) => l.s);
  if (k === "compare") { x.l = S(s.l, 40) || "Before"; x.r = S(s.r, 40) || "After"; x.rows = (Array.isArray(s.rows) ? s.rows : []).slice(0, 6).map((r) => [S(r && r[0], 110), S(r && r[1], 110)]).filter((r) => r[0] || r[1]); }
  if (k === "scenario") { x.story = S(s.story, 320); x.ask = S(s.ask, 160); x.ans = S(s.ans, 300); }
  if (k === "error") { x.code = S(s.code, 160); x.msg = S(s.msg, 120); x.mean = S(s.mean, 200); x.fix = S(s.fix, 240); x.who = WHO.includes(s.who) ? s.who : "ground"; }
  if (k === "stat") { x.n = S(s.n, 18); x.unit = S(s.unit, 50); x.note = S(s.note, 200); }
  if (k === "fun") { x.e = S(s.e, 8) || "😄"; x.line = S(s.line, 200); }
  if (s.bg && (BGS.includes(s.bg) || IMGREF.test(s.bg))) x.bg = s.bg; if (s.img && IMGREF.test(s.img)) x.img = s.img;
  if (Array.isArray(s.marks) && s.marks.length) x.marks = s.marks.slice(0, 8).map((m) => ({ x: Math.max(0, Math.min(1, num(m && m.x, 0))), y: Math.max(0, Math.min(1, num(m && m.y, 0))) }));
  if (k === "talk" && !x.say) x.say = x.lines.map((l) => l.s).join(" ").slice(0, 680);
  if (!x.say) x.say = [x.t].concat(x.items || []).join(". ").slice(0, 680);
  return x;
}
function cleanQ(L) {
  return (Array.isArray(L) ? L : []).slice(0, 30).map((q) => { const options = (Array.isArray(q && q.options) ? q.options : []).slice(0, 5).map((o) => S(o, 160)).filter(Boolean); return { q: S(q && q.q, 320), options, correct: Math.max(0, Math.min(options.length - 1, Math.round(num(q && q.correct, 0)))), why: S(q && q.why, 300) }; }).filter((q) => q.q && q.options.length >= 2);
}
const est = (t, lang) => Math.max(1.6, String(t || "").length / (lang && lang !== "en" ? 12.5 : 14.5) + 0.35);
function unitsOf(sc, c) {   // what is said aloud (say), by which voice (v) and narrator (spk)
  if (sc.k === "talk" && sc.lines && sc.lines.length) return sc.lines.map((l) => { const ch = (c.cast || [])[l.w] || {}; return { text: l.s, say: speakable(l.s, c.lex), v: ch.v === "m" ? "m" : "f", spk: ch.spk || "" }; });
  return [{ text: sc.say, say: speakable(sc.say, c.lex), v: c.voice === "m" ? "m" : "f", spk: c.nar || "" }];
}
const voiceKey = (u, c) => ttsKey(u.say, ttsLang(c.lang), u.v, u.spk).ck;
export function durOf(c) { return (c.scenes || []).reduce((a, sc) => a + unitsOf(sc, c).reduce((b, u) => b + est(u.text, c.lang), 0) + 0.9, 0); }
// ---------------------------------------------------------------- course settings beyond the video: branding, deadline, timer, reminders, certificate, access
const IMG = (v, max) => (typeof v === "string" && /^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/.test(v) && v.length <= (max || 220000) ? v : "");
const logo = (v, d) => (["bi", "vivo", "none"].includes(v) ? v : IMG(v) || d);
const hex = (v, d) => (/^#[0-9a-f]{6}$/i.test(String(v || "")) ? v : d);
export const CERT_TEXT = ["title", "pre", "body", "foot", "issuer", "s1n", "s1r", "s2n", "s2r", "extra"];
export const CERT_SHOW = ["logoL", "logoR", "score", "marks", "time", "date", "cert", "seal", "state", "role", "emp", "sig1", "sig2", "qr"];
function cleanCert(x) {
  x = x && typeof x === "object" ? x : {}; const o = { tpl: /^c\d{2}$/.test(x.tpl) ? x.tpl : "c01", t: {}, c: {}, img: {}, show: {}, font: ["sans", "serif", "script", "mono", "round"].includes(x.font) ? x.font : "", nameSize: Math.max(0, Math.min(140, Math.round(num(x.nameSize, 0)))) };
  CERT_TEXT.forEach((k) => { if (x.t && x.t[k] != null) o.t[k] = String(x.t[k]).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").slice(0, k === "body" || k === "extra" ? 400 : 160); });
  ["a", "b", "bg", "ink"].forEach((k) => { if (x.c && x.c[k]) o.c[k] = hex(x.c[k], ""); if (!o.c[k]) delete o.c[k]; });
  ["l", "r", "s1", "s2"].forEach((k) => { const v = x.img && x.img[k]; if (v === "none" || v === "bi" || v === "vivo") o.img[k] = v; else if (IMG(v, 160000)) o.img[k] = v; });
  CERT_SHOW.forEach((k) => { if (x.show && typeof x.show[k] === "boolean") o.show[k] = x.show[k]; });
  return o;
}
function cleanCourse(x, old, cfg, by, t) {
  const A = x.aud || {}, R = x.rem || {}, c = {
    id: (old && old.id) || cid(x.id) || t.toString(36) + randomBytes(3).toString("hex"), title: S(x.title, 90) || "Training", sub: S(x.sub, 140), topic: S(x.topic, 60), about: S(x.about, 600),
    theme: THEMES.includes(x.theme) ? x.theme : "blue", lang: LANGS.includes(x.lang) ? x.lang : "en", voice: x.voice === "m" ? "m" : "f", nar: NARR.includes(x.nar) ? x.nar : "",
    cast: (Array.isArray(x.cast) ? x.cast : []).slice(0, 4).map((k) => ({ n: S(k && k.n, 24) || "Guide", r: S(k && k.r, 30), c: /^#[0-9a-f]{6}$/i.test(k && k.c) ? k.c : "#5B7CFF", acc: S(k && k.acc, 4), bot: k && k.bot ? 1 : 0, v: k && k.v === "m" ? "m" : "f", spk: NARR.includes(k && k.spk) ? k.spk : "" })),
    lex: (Array.isArray(x.lex) ? x.lex : []).slice(0, 80).map((p) => [S(p && p[0], 40), S(p && p[1], 60)]).filter((p) => p[0]), bg: BGS.includes(x.bg) || IMGREF.test(x.bg || "") ? x.bg : "auto", pointer: ["auto", "laser", "hand", "off"].includes(x.pointer) ? x.pointer : "auto",
    tracks: {}, langSw: !!x.langSw, media: (Array.isArray(x.media) ? x.media : []).filter((m) => m && IMGREF.test("img:" + m.id)).slice(0, 40).map((m) => ({ id: m.id, cap: S(m.cap, 160), w: Math.round(num(m.w, 0)), h: Math.round(num(m.h, 0)) })),
    scenes: (Array.isArray(x.scenes) ? x.scenes : []).slice(0, 30).map(cleanScene).filter(Boolean), questions: cleanQ(x.questions),
    pass: Math.max(30, Math.min(100, Math.round(num(x.pass, cfg.pass)))), tries: Math.max(0, Math.min(20, Math.round(num(x.tries, cfg.tries)))), qn: Math.max(0, Math.min(30, Math.round(num(x.qn, 0)))),
    shuffle: x.shuffle == null ? true : !!x.shuffle, rewatch: x.rewatch == null ? !!cfg.rewatch : !!x.rewatch,
    tlim: Math.max(0, Math.min(180, Math.round(num(x.tlim, 0)))), wAcc: Math.max(50, Math.min(100, Math.round(num(x.wAcc, 80)))), low: Math.max(0, Math.min(100, Math.round(num(x.low, 50)))),
    deadline: num(x.deadline, 0) > 1e12 ? Math.round(num(x.deadline, 0)) : 0, geo: x.geo == null ? true : !!x.geo, vonly: x.vonly == null ? true : !!x.vonly,
    logoL: logo(x.logoL, "bi"), logoR: logo(x.logoR, "vivo"), cert: cleanCert(x.cert),
    rem: { on: !!R.on, email: R.email == null ? true : !!R.email, wa: !!R.wa, days: (Array.isArray(R.days) ? R.days : [3, 1, 0]).map((d) => Math.round(num(d, -1))).filter((d) => d >= 0 && d <= 60).slice(0, 6), after: Math.max(0, Math.min(14, Math.round(num(R.after, 2)))), hour: Math.max(0, Math.min(23, Math.round(num(R.hour, 10)))), text: S(R.text, 500) },
    aud: { mode: ["all", "states", "list", "app", "portal"].includes(A.mode) ? A.mode : "all", states: arr(A.states, 30, 40).filter((s) => PLACES.includes(s)), list: [], hosts: arr(A.hosts, 10, 80).map((h) => h.toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "")).filter((h) => /^[a-z0-9.-]+\.[a-z]{2,}$/.test(h)), key: (old && old.aud && old.aud.key) || randomBytes(18).toString("hex"), plist: !!A.plist },
    status: ["draft", "live", "off"].includes(x.status) ? x.status : (old ? old.status : "draft"), code: old ? old.code : "", seed: x.seed ? S(x.seed, 20) : (old && old.seed) || "",
    short: (old && old.short) || "", shortVo: (old && old.shortVo) || "", shortSvc: (old && old.shortSvc) || "", gform: (old && old.gform) || null, gres: (old && old.gres) || null,
    createdAt: old ? old.createdAt : t, by: old ? old.by : by, updatedAt: t, upBy: by, ver: ((old && old.ver) || 0) + 1
  };
  if (!c.rem.days.length && !c.rem.after) c.rem.days = [1];
  const seen = new Set(); c.aud.list = (Array.isArray(A.list) ? A.list : []).map((r) => ({ m: String((r && r.m) || "").replace(/\D/g, "").slice(-10), n: S(r && r.n, 60), st: S(r && r.st, 40), e: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String((r && r.e) || "").trim()) ? String(r.e).trim().toLowerCase().slice(0, 80) : "", u: S(r && r.u, 60) })).filter((r) => (/^[6-9]\d{9}$/.test(r.m) || r.e || r.u) && !seen.has(r.m || r.e || r.u) && seen.add(r.m || r.e || r.u)).slice(0, 10000);
  if (c.qn >= c.questions.length) c.qn = 0; c.dur = Math.round(durOf(c));
  if (x.tracks && typeof x.tracks === "object") LANGS.forEach((l) => { if (l !== c.lang && x.tracks[l]) { const tr = cleanTrack(x.tracks[l], c); if (tr) c.tracks[l] = tr; } });
  return c;
}
async function loadCfg(store) {
  const c = (await store.get("trn:cfg")) || {};
  return { pass: Math.max(30, Math.min(100, Math.round(num(c.pass, 70)))), tries: Math.max(0, Math.min(20, Math.round(num(c.tries, 3)))), rewatch: !!c.rewatch, keepDays: Math.max(30, Math.min(1095, Math.round(num(c.keepDays, 365)))),
    base: /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}$/i.test(c.base || "") ? c.base.toLowerCase() : "", waTpl: S(c.waTpl, 60), waLang: S(c.waLang, 10) || "en", remFrom: S(c.remFrom, 60) };
}
async function newCode(store) { const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; for (let k = 0; k < 12; k++) { let s = ""; const b = randomBytes(6); for (let i = 0; i < 6; i++) s += A[b[i] % A.length]; if (!(await store.get("trn:code:" + s))) return s; } return randomBytes(5).toString("hex").toUpperCase(); }
const pub = (c) => ({ id: c.id, title: c.title, sub: c.sub, topic: c.topic, theme: c.theme, lang: c.lang, nsc: c.scenes.length, nq: c.questions.length, qn: c.qn || c.questions.length, pass: c.pass, tries: c.tries, rewatch: c.rewatch, status: c.status, code: c.code, seed: c.seed, langs: Object.keys(c.tracks || {}), langSw: !!c.langSw, aud: { mode: c.aud.mode, states: c.aud.states, n: c.aud.list.length, hosts: c.aud.hosts || [] }, dur: c.dur, createdAt: c.createdAt, updatedAt: c.updatedAt, by: c.by, ver: c.ver,
  deadline: c.deadline || 0, tlim: c.tlim || 0, wAcc: c.wAcc || 80, low: c.low == null ? 50 : c.low, short: c.short || "", shortVo: c.shortVo || "", vonly: c.vonly !== false, gform: c.gform ? { url: c.gform.url, edit: c.gform.edit, at: c.gform.at, n: c.gres ? c.gres.rows.length : 0, pulled: c.gres ? c.gres.at : 0 } : null, remOn: !!(c.rem && c.rem.on) });
const forPlayer = (c) => ({ title: c.title, sub: c.sub, theme: c.theme, lang: c.lang, voice: c.voice, nar: c.nar || "", lex: c.lex || [], bg: c.bg || "auto", pointer: c.pointer || "auto", cast: c.cast, scenes: c.scenes, logoL: c.logoL || "bi", logoR: c.logoR || "vivo",
  tracks: Object.fromEntries(Object.entries(c.tracks || {}).map(([l, tr]) => [l, { title: tr.title, sub: tr.sub, scenes: tr.scenes }])) });
const full = (c) => Object.assign(pub(c), { nar: c.nar || "", lex: c.lex || [], bg: c.bg || "auto", pointer: c.pointer || "auto", tracks: c.tracks || {}, langSw: !!c.langSw, media: c.media || [], cast: c.cast, scenes: c.scenes, voice: c.voice, about: c.about, shuffle: c.shuffle, questions: c.questions, aud: c.aud, logoL: c.logoL || "bi", logoR: c.logoR || "vivo", cert: c.cert || cleanCert({}), rem: c.rem || {}, geo: c.geo !== false });

// one viewer → a row of the tracking table (status in words)
function stage(v) { return v.doneAt ? "completed" : v.passed ? "passed" : v.tries && v.tries.length ? "failed" : v.vDone ? "watched" : v.vSec > 0 ? "watching" : "opened"; }
const bestTry = (v) => (v.tries || []).reduce((a, x) => (!a || (x.fin != null ? x.fin : x.pct) > (a.fin != null ? a.fin : a.pct) ? x : a), null);
const VIA = { link: "Link", app: "BI app", portal: "Web portal", pack: "LMS / portal package", google: "Google Form", vonly: "Video link" };
function row(v, c, full, now) {
  const b = bestTry(v), last = (v.tries || []).slice(-1)[0], mob = v.mob || "", dl = c.deadline || 0;
  return { pid: v.pid, n: v.name, m: full ? mob : mob ? mob.slice(0, 2) + "••••" + mob.slice(-3) : "", e: v.email || "", uid: v.uid || "", via: VIA[v.via] || "Link", st: v.state, role: v.role, emp: v.emp, first: v.first, last: v.last, opens: v.opens || 1,
    vpct: c.scenes.length ? Math.round(Math.min(1, ((v.vMax || 0) + (v.vDone ? 1 : 0)) / c.scenes.length) * 100) : 0, vSec: Math.round(v.vSec || 0), vDone: v.vDone || 0,
    tries: (v.tries || []).length, best: b ? b.pct : null, fin: b ? (b.fin != null ? b.fin : b.pct) : null, ok: b ? b.s : null, of: b ? b.n : null, secs: b ? b.secs : null, over: !!(last && last.over), passed: !!v.passed, doneAt: v.doneAt || 0, cert: v.cert || "", stage: stage(v),
    locked: !!(c.tries && !v.passed && (v.tries || []).length >= c.tries), late: !!(dl && v.doneAt && v.doneAt > dl), overdue: !!(dl && !v.doneAt && (now || Date.now()) > dl),
    ip: full && v.cli ? v.cli.ip || "" : "", loc: v.cli ? v.cli.loc || "" : "", dev: v.cli ? v.cli.dev || "" : "", gps: full && v.gps ? v.gps : null, tz: v.info ? v.info.tz || "" : "", net: v.info ? v.info.net || "" : "", scr: v.info ? v.info.scr || "" : "", lang: v.info ? v.info.lang || "" : "", rem: v.remN || 0, remAt: v.remAt || 0 };
}
const sameState = (a, b) => { const x = low(a), y = low(b); return !!x && !!y && (x === y || x.includes(y) || y.includes(x)); };

async function seedIfNeeded(store, t) {
  if (await store.get("trn:seeded")) return; const cfg = await loadCfg(store);
  for (const s of SEED) { if (await store.get("trn:c:" + s.id)) continue; const c = cleanCourse(Object.assign({}, s, { status: "live" }), null, cfg, "vivo BI (ready course)", t); c.code = await newCode(store); await store.set("trn:code:" + c.code, { id: c.id }); await store.set("trn:c:" + c.id, c); }
  await store.set("trn:seeded", { at: t });
}
async function viewers(store, id, pool) { const keys = await store.list("trn:v:" + id + ":"); const L = pool ? await pool(keys.slice(0, MAXV), 40, (k) => store.get(k)) : await Promise.all(keys.slice(0, MAXV).map((k) => store.get(k))); return L.filter(Boolean); }
// free short-link services, tried in this order (TinyURL first: the most widely allowed on office and mobile networks)
const SHORT = {
  tinyurl: { name: "TinyURL", make: (u) => "https://tinyurl.com/api-create.php?url=" + encodeURIComponent(u), read: (x) => x, ok: /^https:\/\/tinyurl\.com\/[\w-]+$/ },
  isgd: { name: "is.gd", make: (u) => "https://is.gd/create.php?format=simple&url=" + encodeURIComponent(u), read: (x) => x, ok: /^https:\/\/is\.gd\/\w+$/ },
  vgd: { name: "v.gd", make: (u) => "https://v.gd/create.php?format=simple&url=" + encodeURIComponent(u), read: (x) => x, ok: /^https:\/\/v\.gd\/\w+$/ },
  dagd: { name: "da.gd", make: (u) => "https://da.gd/s?url=" + encodeURIComponent(u), read: (x) => x, ok: /^https:\/\/da\.gd\/\w+$/ },
};
export function linkOf(c, cfg, site) { return (cfg.base || site || "https://vivo-business-innovation-dashboard-22.netlify.app") + "/t/" + c.code; }
const when = (t) => (t ? new Date(t + 19800000).toISOString().replace("T", " ").slice(0, 16) + " IST" : "");
const dateTxt = (t) => { if (!t) return ""; const d = new Date(t + 19800000); return d.getUTCDate() + " " + "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")[d.getUTCMonth()] + " " + d.getUTCFullYear() + ", " + ((d.getUTCHours() + 11) % 12 + 1) + ":" + String(d.getUTCMinutes()).padStart(2, "0") + (d.getUTCHours() < 12 ? " AM" : " PM"); };
// the app identity of a signed-in BI app / web dashboard user (same check as the server's own session check)
async function appUser(store, au) {
  if (!au || !["admin", "state"].includes(au.app)) return null; const n = String(au.username || "").trim().replace(/\s+/g, " ");
  if (n.length < 3 || n.length > 30 || !/^[A-Za-z0-9 ._-]+$/.test(n)) return null; const rec = await store.get(`user:${au.app}:${n.toLowerCase()}`);
  if (!rec || rec.disabled || rec.linkOnly) return null; const th = hash(String(au.token || "")); if (!(rec.sessions || []).some((x) => x.h === th)) return null;
  return { uid: au.app + ":" + n.toLowerCase(), name: rec.fullName || rec.username || n, state: rec.state || "", mob: String(rec.phone || "").replace(/\D/g, "").slice(-10), email: rec.email || "", app: au.app };
}
// a web portal opens the course with its own user: ?u=<user id>&n=<name>&ts=<unix seconds>&sig=<hex HMAC-SHA256(key, code|u|n|ts)>
export function portalSig(key, code, u, n, ts) { return createHmac("sha256", key).update(code + "|" + u + "|" + n + "|" + ts).digest("hex"); }

// ================================================================ signed in
export async function trnAction(b, ctx) {
  const { store, t, app, rec, pool } = ctx, a = b.action, isHO = app === "admin", by = S(rec.fullName || rec.username, 60), myState = isHO ? "" : S(rec.state, 40), site = (ctx.env && ctx.env.SITE_URL) || "";
  if (rec.linkOnly && a !== "trn-list" && a !== "trn-get") return J(403, { ok: false, error: "Not available on a shared link." });
  await seedIfNeeded(store, t);
  const cfg = await loadCfg(store);
  const getC = async (id) => store.get("trn:c:" + cid(id));
  const myUid = app + ":" + String(rec.username || "").trim().replace(/\s+/g, " ").toLowerCase();
  if (a === "trn-list") {
    const keys = await store.list("trn:c:"), L = (await Promise.all(keys.map((k) => store.get(k)))).filter(Boolean).filter((c) => isHO || c.status === "live");
    const sums = await Promise.all(L.map((c) => store.get("trn:sum:" + c.id))), mineL = await Promise.all(L.map((c) => store.get("trn:v:" + c.id + ":" + hash("trn|" + c.id + "|u|" + myUid).slice(0, 24))));
    return J(200, { ok: true, isHO, cfg: isHO ? cfg : undefined, base: cfg.base || site, places: PLACES, roles: ROLES, myState, me: { uid: myUid, name: by },
      items: L.sort((x, y) => (y.updatedAt || 0) - (x.updatedAt || 0)).map((c, i) => Object.assign(pub(c), { sum: sums[i] || null, mine: mineL[i] ? { stage: stage(mineL[i]), doneAt: mineL[i].doneAt || 0 } : null, link: linkOf(c, cfg, site) })) });
  }
  if (a === "trn-get") {
    const c = await getC(b.id); if (!c || (!isHO && c.status !== "live")) return J(404, { ok: false, error: "Course not found." });
    const out = full(c); if (!isHO) { out.questions = c.questions.map((q) => ({ q: q.q, options: q.options })); out.aud = pub(c).aud; out.rem = undefined; }
    out.link = linkOf(c, cfg, site); return J(200, { ok: true, course: out, isHO });
  }
  if (a === "trn-voice-status") {
    const c = await getC(b.id); if (!c) return J(404, { ok: false, error: "Course not found." }); let have = 0, n = 0;
    const cl = withLang(c, LANGS.includes(b.lang) ? b.lang : c.lang); for (const sc of cl.scenes) for (const u of unitsOf(sc, cl)) { n++; if (await store.get(voiceKey(u, cl))) have++; }
    return J(200, { ok: true, have, n });
  }
  if (a === "trn-track") {
    const c = await getC(b.id); if (!c || (!isHO && c.status !== "live")) return J(404, { ok: false, error: "Course not found." });
    let V = await viewers(store, c.id, pool); if (!isHO) V = V.filter((v) => sameState(v.state, myState));
    const R = V.map((v) => { const x = row(v, c, true, t); if (!isHO) { x.ip = ""; x.gps = null; } return x; }), cnt = (f) => R.filter(f).length, o = (await store.get("trn:o:" + c.id)) || { n: 0, d: {}, vo: 0 };
    // Google Form answers (the test sent apart from the video) count as test results of their own
    const G = (c.gres && c.gres.rows || []).filter((g) => isHO || sameState(g.st, myState));
    const k = { opens: isHO ? o.n : null, vopens: isHO ? o.vo || 0 : null, reg: R.length, started: cnt((r) => r.vSec > 0 || r.vDone), watched: cnt((r) => r.vDone), tested: cnt((r) => r.tries > 0), passed: cnt((r) => r.passed), failed: cnt((r) => r.tries > 0 && !r.passed), completed: cnt((r) => r.doneAt), locked: cnt((r) => r.locked), late: cnt((r) => r.late), overdue: cnt((r) => r.overdue), low: cnt((r) => r.fin != null && r.fin < (c.low || 0)), gform: G.length, gpass: G.filter((g) => g.passed).length };
    const byState = {}; R.forEach((r) => { const s = byState[r.st] || (byState[r.st] = { st: r.st, reg: 0, watched: 0, tested: 0, passed: 0, failed: 0, completed: 0, overdue: 0, fin: 0, nf: 0 }); s.reg++; if (r.vDone) s.watched++; if (r.tries) s.tested++; if (r.passed) s.passed++; if (r.tries && !r.passed) s.failed++; if (r.doneAt) s.completed++; if (r.overdue) s.overdue++; if (r.fin != null) { s.fin += r.fin; s.nf++; } });
    Object.values(byState).forEach((s) => { s.avg = s.nf ? Math.round(s.fin / s.nf) : null; delete s.fin; delete s.nf; });
    const byRole = {}; R.forEach((r) => { const s = byRole[r.role] || (byRole[r.role] = { role: r.role, reg: 0, completed: 0 }); s.reg++; if (r.doneAt) s.completed++; });
    let pending = []; if (c.aud.list.length) { const seen = new Set(V.map((v) => v.mob).filter(Boolean)), seenU = new Set(V.map((v) => v.uid).filter(Boolean)), seenE = new Set(V.map((v) => v.email).filter(Boolean)); pending = c.aud.list.filter((x) => !(x.m && seen.has(x.m)) && !(x.u && seenU.has(x.u)) && !(x.e && seenE.has(x.e)) && (isHO || !x.st || sameState(x.st, myState))).map((x) => ({ n: x.n, m: x.m, st: x.st, e: x.e, u: x.u })); }
    if (isHO) await store.set("trn:sum:" + c.id, { reg: k.reg, completed: k.completed, passed: k.passed, opens: k.opens, at: t });
    const days = {}; R.forEach((r) => { const d = ist(r.first || t); days[d] = days[d] || { reg: 0, completed: 0 }; days[d].reg++; }); R.forEach((r) => { if (r.doneAt) { const d = ist(r.doneAt); days[d] = days[d] || { reg: 0, completed: 0 }; days[d].completed++; } });
    const rl = isHO ? ((await store.get("trn:rl:" + c.id)) || []).slice(-10) : [];
    return J(200, { ok: true, isHO, course: pub(c), k, rows: R.sort((x, y) => (y.last || 0) - (x.last || 0)), byState: Object.values(byState).sort((x, y) => y.reg - x.reg), byRole: Object.values(byRole).sort((x, y) => y.reg - x.reg), pending: pending.slice(0, 5000), npending: pending.length, gform: G.slice(0, 3000), opensByDay: isHO ? o.d : {}, days, remLog: rl, scope: isHO ? "All states" : myState || "Your state", at: t });
  }
  if (a === "trn-tts") {   // the AI voice for one line: narrator, language, short forms said letter by letter (the same cache the course link reads)
    const dk = "trn:tts:" + ist(t) + ":" + myUid, n = ((await store.get(dk)) || 0) + 1; if (n > (isHO ? 1500 : 200)) return J(200, { ok: false, error: "Daily voice limit reached for your account." }); await store.set(dk, n);
    const { manTts } = await import("./man-core.mjs"); return manTts({ text: S(b.text, 900), voice: b.voice === "m" ? "m" : "f", spk: NARR.includes(b.spk) ? b.spk : "" }, ctx, ttsLang(b.lang));
  }
  if (a === "trn-img-get") { const id = String(b.id || "").replace(/[^a-f0-9]/g, "").slice(0, 16), m = id.length === 16 ? await store.get("trn:img:" + id) : null; return J(200, m ? { ok: true, d: m.d } : { ok: false, error: "Picture not found" }); }
  if (!isHO) return J(403, { ok: false, error: "Only a BI app admin can change courses and pass marks." });
  if (a === "trn-img-put") {   // a picture for a scene or a background (kept apart from the course so the link page stays light)
    const d = String(b.data || ""); if (!/^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/.test(d) || d.length > 1400000) return J(400, { ok: false, error: "Use a PNG, JPG or WEBP picture under 1 MB." });
    const id = hash(d).slice(0, 16); if (!(await store.get("trn:img:" + id))) await store.set("trn:img:" + id, { d, at: t, by }); return J(200, { ok: true, id });
  }
  if (a === "trn-cfg-get") return J(200, { ok: true, cfg, wa: await waInfo(store), mail: !!(ctx.env && ctx.env.BREVO_API_KEY && ctx.env.OTP_FROM_EMAIL) });
  if (a === "trn-cfg-set") {
    const x = b.cfg || {}, base = String(x.base || "").trim().replace(/\/+$/, "");
    if (base && !/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}$/i.test(base)) return J(400, { ok: false, error: "The short domain must look like https://learn.example.in (no path)." });
    const c = { pass: Math.max(30, Math.min(100, Math.round(num(x.pass, cfg.pass)))), tries: Math.max(0, Math.min(20, Math.round(num(x.tries, cfg.tries)))), rewatch: !!x.rewatch, keepDays: Math.max(30, Math.min(1095, Math.round(num(x.keepDays, cfg.keepDays)))), base, waTpl: S(x.waTpl, 60), waLang: S(x.waLang, 10) || "en", remFrom: S(x.remFrom, 60), by, at: t };
    await store.set("trn:cfg", c); return J(200, { ok: true, cfg: await loadCfg(store) });
  }
  if (a === "trn-save") {
    const x = b.course || {}, old = x.id ? await getC(x.id) : null; if (x.id && !old && !b.asNew) return J(404, { ok: false, error: "This course was deleted." });
    if (old && b.ver && old.ver !== b.ver) return J(409, { ok: false, error: "Someone else saved this course a moment ago (" + (old.upBy || "") + "). Open it again to see their changes." });
    const c = cleanCourse(x, old, cfg, by, t); if (!c.scenes.length) return J(400, { ok: false, error: "The course needs at least one scene." });
    if (c.status === "live" && c.questions.length < 3) return J(400, { ok: false, error: "A live course needs at least 3 test questions." });
    if (JSON.stringify(c).length > 4500000) return J(400, { ok: false, error: "The course is too big — use smaller logo, signature and picture files." });
    if (!c.code) { c.code = await newCode(store); await store.set("trn:code:" + c.code, { id: c.id }); }
    if (old && old.short && c.code !== old.code) { c.short = ""; c.shortVo = ""; }
    await store.set("trn:c:" + c.id, c); const out = full(c); out.link = linkOf(c, cfg, site); return J(200, { ok: true, course: out });
  }
  if (a === "trn-status") { const c = await getC(b.id); if (!c) return J(404, { ok: false, error: "Course not found." }); const s = ["draft", "live", "off"].includes(b.status) ? b.status : c.status; if (s === "live" && c.questions.length < 3) return J(400, { ok: false, error: "A live course needs at least 3 test questions." }); c.status = s; c.updatedAt = t; c.upBy = by; c.ver = (c.ver || 0) + 1; await store.set("trn:c:" + c.id, c); return J(200, { ok: true, status: s, ver: c.ver }); }
  if (a === "trn-del") {
    const c = await getC(b.id); if (!c) return J(200, { ok: true });
    for (const k of await store.list("trn:v:" + c.id + ":")) await store.delete(k);
    if (c.code) await store.delete("trn:code:" + c.code); for (const k of ["trn:o:", "trn:sum:", "trn:rl:"]) await store.delete(k + c.id); await store.delete("trn:c:" + c.id); return J(200, { ok: true });
  }
  if (a === "trn-seed") {
    let n = 0; for (const s of SEED) { const old = await store.get("trn:c:" + s.id); const keep = old ? { status: old.status, pass: old.pass, tries: old.tries, rewatch: old.rewatch, aud: old.aud, deadline: old.deadline, tlim: old.tlim, wAcc: old.wAcc, low: old.low, rem: old.rem, cert: old.cert, logoL: old.logoL, logoR: old.logoR, geo: old.geo, vonly: old.vonly, nar: old.nar, lex: old.lex, bg: old.bg, pointer: old.pointer, tracks: old.tracks, langSw: old.langSw, media: old.media } : { status: "live" };
      const c = cleanCourse(Object.assign({}, s, keep), old, cfg, by, t); if (!c.code) { c.code = await newCode(store); await store.set("trn:code:" + c.code, { id: c.id }); } await store.set("trn:c:" + c.id, c); n++; }
    await store.set("trn:seeded", { at: t }); return J(200, { ok: true, n });
  }
  if (a === "trn-reset") {
    const c = await getC(b.id); if (!c) return J(404, { ok: false, error: "Course not found." }); const k = "trn:v:" + c.id + ":" + String(b.pid || "").replace(/[^a-f0-9]/g, "").slice(0, 24), v = await store.get(k); if (!v) return J(404, { ok: false, error: "Person not found." });
    v.oldTries = (v.oldTries || []).concat(v.tries || []).slice(-30); v.tries = []; v.cur = null; v.resetBy = by; v.resetAt = t; await store.set(k, v); return J(200, { ok: true });
  }
  if (a === "trn-delv") { const c = await getC(b.id); if (!c) return J(404, { ok: false, error: "Course not found." }); await store.delete("trn:v:" + c.id + ":" + String(b.pid || "").replace(/[^a-f0-9]/g, "").slice(0, 24)); return J(200, { ok: true }); }
  if (a === "trn-portal") {   // the web-portal key and a signed sample, so vivo IT can open the course with their own user
    const c = await getC(b.id); if (!c) return J(404, { ok: false, error: "Course not found." });
    if (b.newKey) { c.aud.key = randomBytes(18).toString("hex"); c.ver = (c.ver || 0) + 1; await store.set("trn:c:" + c.id, c); }
    const ts = Math.floor(t / 1000), u = "EMP1001", n = "Sample User"; return J(200, { ok: true, key: c.aud.key, code: c.code, link: linkOf(c, cfg, site), sample: linkOf(c, cfg, site) + "?u=" + u + "&n=" + encodeURIComponent(n) + "&ts=" + ts + "&sig=" + portalSig(c.aud.key, c.code, u, n, ts), ver: c.ver });
  }
  if (a === "trn-short") {   // a short link from a free service (no sign-up); each one is checked: it must forward to this course's own link
    const c = await getC(b.id); if (!c) return J(404, { ok: false, error: "Course not found." });
    if (b.clear) { if (b.vo) c.shortVo = ""; else c.short = ""; c.ver = (c.ver || 0) + 1; await store.set("trn:c:" + c.id, c); return J(200, { ok: true, ver: c.ver }); }
    if (c.status !== "live") return J(400, { ok: false, error: "Publish the course first." });
    const long = linkOf(c, cfg, site) + (b.vo ? "?v=1" : ""), F = ctx.aiFetch || fetch, order = SHORT[b.svc] ? [b.svc] : Object.keys(SHORT), tried = [];
    for (const k of order) {
      const S = SHORT[k]; let u = "";
      try { const r = await F(S.make(long)); const x = (await r.text()).trim(); u = S.read(x); } catch (e) { u = ""; }
      if (!u || !S.ok.test(u)) { tried.push(S.name + " didn't answer"); continue; }
      let to = "";   // follow it once: it must lead to this course, not anywhere else
      try { const r = await F(u, { method: "GET", redirect: "manual" }); to = r.headers.get("location") || ""; } catch (e) { to = "?"; }
      if (to && to !== "?" && to.replace(/\/$/, "") !== long.replace(/\/$/, "")) { tried.push(S.name + " pointed somewhere else"); continue; }
      if (b.vo) c.shortVo = u; else { c.short = u; c.shortSvc = k; } c.ver = (c.ver || 0) + 1; await store.set("trn:c:" + c.id, c);
      return J(200, { ok: true, short: u, svc: S.name, checked: !!to && to !== "?", ver: c.ver });
    }
    return J(502, { ok: false, error: "No short-link service worked just now (" + tried.join(", ") + "). The normal link still works." });
  }

  if (a === "trn-remind") {   // preview who would get a reminder now, or send them now
    const c = await getC(b.id); if (!c) return J(404, { ok: false, error: "Course not found." });
    const r = await remindCourse(store, c, { env: ctx.env || {}, f: ctx.mailFetch || ctx.aiFetch || fetch, t, cfg, site, dry: !b.send, by });
    return J(200, Object.assign({ ok: true }, r));
  }
  if (a === "trn-gform" || a === "trn-gres") {   // the test as a Google Form (through the Google connector of 📝 Survey & poll creator), as a background job
    const c = await getC(b.id); if (!c) return J(404, { ok: false, error: "Course not found." });
    const sf = (await store.get("sf:cfg")) || {}; if (!sf.gasUrl || !sf.gasKey) return J(400, { ok: false, error: "Google Forms is not connected yet — connect it once in 📝 Survey & poll creator → Set-up." });
    if (a === "trn-gres" && !c.gform) return J(400, { ok: false, error: "Make the Google Form first." });
    const id = t.toString(36) + randomBytes(4).toString("hex"); await store.set("trnjob:" + id, { id, kind: a === "trn-gform" ? "form" : "res", cid: c.id, st: "queued", at: t, by });
    if (ctx.jobFetch && site) { try { await ctx.jobFetch(site + "/.netlify/functions/trnjob-background", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ job: id }) }); } catch (e) { } }
    else await runTrnJob(store, id, ctx.aiFetch || fetch, ctx.env || {});
    return J(200, { ok: true, job: id });
  }
  if (a === "trn-job-get") { const j = await store.get("trnjob:" + String(b.job || "").replace(/[^a-z0-9]/g, "")); return J(200, j ? { ok: true, st: j.st, msg: j.msg || "", out: j.out || null } : { ok: false, error: "Job not found" }); }
  return J(400, { ok: false, error: "Unknown action" });
}

// ================================================================ Google Form of the test (background job)
export async function runTrnJob(store, id, f, env) {
  const k = "trnjob:" + id, j = await store.get(k); if (!j || j.st === "done" || j.st === "err") return;
  const up = async (o) => { Object.assign(j, o); await store.set(k, j); };
  try {
    const { gas } = await import("./sf-core.mjs"); const sf = (await store.get("sf:cfg")) || {}, c = await store.get("trn:c:" + j.cid); if (!c) return up({ st: "err", msg: "Course not found" });
    await up({ st: "run", msg: j.kind === "form" ? "Building the Google Form…" : "Reading the answers…" });
    if (j.kind === "form") {
      const ping = await gas(sf, { action: "ping" }, f), quiz = !!(ping && ping.ok && +ping.version >= 4);
      const survey = { title: c.title + " — test", description: "Fill in your details, then answer every question. Pass mark " + c.pass + "%." + (c.deadline ? " Complete it by " + dateTxt(c.deadline) + "." : ""), confirmation: "Thank you! Your answers are recorded." + (quiz ? " Tap “View score” to see your result." : ""),
        settings: { progressBar: true, isQuiz: quiz, shuffle: !!c.shuffle },
        sections: [{ id: "s1", title: "Your details", questions: [{ id: "n", type: "short", title: "Full name", required: true }, { id: "m", type: "phone", title: "Mobile number", required: true }, { id: "st", type: "dropdown", title: "State / company", options: PLACES, required: true }, { id: "rl", type: "dropdown", title: "Your team", options: ROLES, required: true }] },
          { id: "s2", title: "Test", questions: c.questions.map((q, i) => ({ id: "q" + i, type: "single", title: (i + 1) + ". " + q.q, options: q.options, required: true, correct: quiz ? q.options[q.correct] : undefined, points: 1, why: q.why })) }] };
      const r = await gas(sf, { action: "create", survey, opts: {} }, f); if (!r || !r.ok) return up({ st: "err", msg: (r && r.error) || "Google didn't answer" });
      c.gform = { id: r.id, url: r.shortUrl || r.url, edit: r.editUrl, at: Date.now(), quiz }; c.gres = null; await store.set("trn:c:" + c.id, c);
      return up({ st: "done", msg: quiz ? "Ready" : "Ready — update the Google connector to show scores inside the form", out: { url: c.gform.url, edit: c.gform.edit } });
    }
    const r = await gas(sf, { action: "results", id: c.gform.id, max: 5000 }, f); if (!r || !r.ok) return up({ st: "err", msg: (r && r.error) || "Google didn't answer" });
    const H = r.head || [], col = (re) => H.findIndex((h) => re.test(String(h))), iN = col(/full name/i), iM = col(/mobile/i), iS = col(/state/i), iR = col(/team/i);
    const qi = c.questions.map((q, i) => H.findIndex((h) => String(h).replace(/^\d+\.\s*/, "").trim() === q.q.trim()));
    const rows = (r.rows || []).map((x) => { let s = 0, n = 0; c.questions.forEach((q, i) => { if (qi[i] < 0) return; n++; if (String(x[qi[i]] || "").trim() === q.options[q.correct]) s++; }); const pct = n ? Math.round(s / n * 100) : 0;
      return { at: String(x[0] || ""), n: S(x[iN], 60), m: String(x[iM] || "").replace(/\D/g, "").slice(-10), st: S(x[iS], 40), role: S(x[iR], 40), s, of: n, pct, passed: pct >= c.pass }; });
    c.gres = { rows, at: Date.now() }; await store.set("trn:c:" + c.id, c); return up({ st: "done", msg: rows.length + " answers", out: { n: rows.length } });
  } catch (e) { return up({ st: "err", msg: String(e.message || e).slice(0, 200) }); }
}

// ================================================================ reminders before and after the deadline
async function waInfo(store) { const c = (await store.get("config:wa")) || {}; return c.provider === "periskope" ? { provider: "periskope", ok: !!(c.pkKey && c.pkPhone) } : { provider: "meta", ok: !!(c.token && c.phoneId) }; }
export const REM_TEXT = "Hi {name}, a reminder from vivo BI: please complete the training “{course}” by {deadline}. Watch the full video and pass the test here: {link}";
async function remindCourse(store, c, o) {
  const { env, f, t, cfg, site, dry } = o, V = await viewers(store, c.id), link = c.short || linkOf(c, cfg, site), R = c.rem || {};
  const seenM = new Set(V.map((v) => v.mob).filter(Boolean)), seenE = new Set(V.map((v) => v.email).filter(Boolean)), seenU = new Set(V.map((v) => v.uid).filter(Boolean));
  const who = V.filter((v) => !v.doneAt).map((v) => ({ n: v.name, m: v.mob || "", e: v.email || "", key: "trn:v:" + c.id + ":" + v.pid, st: v.state, why: stage(v) }))
    .concat(c.aud.list.filter((x) => !(x.m && seenM.has(x.m)) && !(x.e && seenE.has(x.e)) && !(x.u && seenU.has(x.u))).map((x) => ({ n: x.n || "", m: x.m, e: x.e, st: x.st, why: "not opened" })));
  const fill = (p) => String(R.text || REM_TEXT).replace(/\{(name|course|deadline|link|state)\}/g, (_, k) => ({ name: p.n || "colleague", course: c.title, deadline: c.deadline ? dateTxt(c.deadline) : "the deadline", link, state: p.st || "" })[k]);
  const wa = (await store.get("config:wa")) || {}, pk = wa.provider === "periskope" && wa.pkKey && wa.pkPhone, meta = !pk && wa.token && wa.phoneId && cfg.waTpl, mailOk = !!(env.BREVO_API_KEY && env.OTP_FROM_EMAIL);
  const plan = { people: who.length, email: R.email && mailOk ? who.filter((p) => p.e).length : 0, wa: R.wa && (pk || meta) ? who.filter((p) => p.m).length : 0, noContact: who.filter((p) => !(p.e && R.email && mailOk) && !(p.m && R.wa && (pk || meta))).length, mailOk, waOk: !!(pk || meta), waWhy: pk || meta ? "" : wa.provider === "periskope" ? "Periskope is not set up" : !cfg.waTpl ? "set a WhatsApp template name in ⚙️ Settings" : "WhatsApp is not set up", sample: fill({ n: "Ravi", st: "Bihar" }), vchat: who.slice(0, 500).map((p) => "• " + (p.n || p.m || p.e) + (p.st ? " (" + p.st + ")" : "")).join("\n") };
  if (dry) return plan;
  let sent = 0, failed = 0, pkLeft = 40; const errs = [];
  if (pk) { const dk = "wapk:day:" + ist(t), used = ((await store.get(dk)) || {}).n || 0; pkLeft = Math.max(0, (wa.pkDaily || 40) - used); }
  let pkUsed = 0;
  for (const p of who.slice(0, 300)) {
    let okOne = false; const text = fill(p);
    if (R.email && mailOk && p.e) { try { const r = await f("https://api.brevo.com/v3/smtp/email", { method: "POST", headers: { "content-type": "application/json", accept: "application/json", "api-key": env.BREVO_API_KEY }, body: JSON.stringify({ sender: { name: cfg.remFrom || "vivo BI Training", email: env.OTP_FROM_EMAIL }, to: [{ email: p.e }], subject: "Reminder: " + c.title + (c.deadline ? " — due " + dateTxt(c.deadline) : ""), htmlContent: "<p>" + text.replace(/[&<>]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[ch]).replace(link, '<a href="' + link + '">' + link + "</a>") + "</p>" }) }); if (r.ok) okOne = true; else errs.push("mail " + r.status); } catch (e) { errs.push("mail"); } }
    if (R.wa && p.m && (pk || meta)) {
      try {
        if (pk && pkUsed < pkLeft) { const r = await f("https://api.periskope.app/v1/message/send", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + wa.pkKey, "x-phone": wa.pkPhone }, body: JSON.stringify({ chat_id: "91" + p.m + "@c.us", message: text }) }); if (r.ok) { okOne = true; pkUsed++; } else errs.push("WhatsApp " + r.status); }
        else if (meta) { const r = await f(`https://graph.facebook.com/v21.0/${wa.phoneId}/messages`, { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + wa.token }, body: JSON.stringify({ messaging_product: "whatsapp", to: "91" + p.m, type: "template", template: { name: cfg.waTpl, language: { code: cfg.waLang || "en" }, components: [{ type: "body", parameters: [p.n || "colleague", c.title, c.deadline ? dateTxt(c.deadline) : "soon", link].map((x) => ({ type: "text", text: String(x).slice(0, 200) })) }] } }) }); if (r.ok) okOne = true; else errs.push("WhatsApp " + r.status); }
      } catch (e) { errs.push("WhatsApp"); }
    }
    if (okOne) { sent++; if (p.key) { const v = await store.get(p.key); if (v) { v.remN = (v.remN || 0) + 1; v.remAt = t; await store.set(p.key, v); } } } else if ((p.e && R.email && mailOk) || (p.m && R.wa && (pk || meta))) failed++;
  }
  if (pk && pkUsed) { const dk = "wapk:day:" + ist(t), used = ((await store.get(dk)) || {}).n || 0; await store.set(dk, { n: used + pkUsed, at: t }); }
  const log = ((await store.get("trn:rl:" + c.id)) || []).concat([{ at: t, by: o.by || "schedule", people: who.length, sent, failed, noContact: plan.noContact, err: errs.slice(0, 3).join(", ") }]).slice(-30); await store.set("trn:rl:" + c.id, log);
  return Object.assign(plan, { sent, failed, capped: who.length > 300 });
}
// called every hour by the scheduler: sends each course's reminders on the chosen days, at the chosen IST hour, once a day
export async function trnRemind(store, env, f, t) {
  const cfg = await loadCfg(store), site = env.URL || env.SITE_URL || "", out = []; const h = new Date(t + 19800000).getUTCHours(), today = ist(t);
  for (const k of await store.list("trn:c:")) {
    const c = await store.get(k); if (!c || c.status !== "live" || !c.rem || !c.rem.on || !c.deadline || c.rem.hour !== h) continue;
    const left = Math.round((Date.parse(ist(c.deadline) + "T00:00:00Z") - Date.parse(today + "T00:00:00Z")) / 86400000), due = left >= 0 ? c.rem.days.includes(left) : -left <= c.rem.after;
    if (!due || (await store.get("trn:rs:" + c.id + ":" + today))) continue;
    await store.set("trn:rs:" + c.id + ":" + today, { at: t });
    try { out.push(Object.assign({ id: c.id }, await remindCourse(store, c, { env, f, t, cfg, site, dry: false, by: "schedule" }))); } catch (e) { }
  }
  return out;
}

// ================================================================ public course page (no login)
function shuffled(n, seed) { const a = Array.from({ length: n }, (_, i) => i); let s = parseInt(hash(seed).slice(0, 8), 16); for (let i = n - 1; i > 0; i--) { s = (s * 1103515245 + 12345) >>> 0; const j = s % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const cleanInfo = (x) => { x = x && typeof x === "object" ? x : {}; return { tz: S(x.tz, 40), lang: S(x.lang, 20), scr: S(x.scr, 20), net: S(x.net, 10), plat: S(x.plat, 30), mem: S(x.mem, 6), cpu: S(x.cpu, 4), touch: !!x.touch, host: S(x.host, 80) }; };
export async function trnPublic(b, { store, t, cli, env }) {
  const code = String(b.code || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12), m = code ? await store.get("trn:code:" + code) : null, c = m ? await store.get("trn:c:" + m.id) : null;
  if (b.action === "trn-p-verify") {   // anyone can check a certificate number (printed as a QR on the certificate)
    const no = String(b.cert || "").toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 40), mm = /^VBI-([A-Z0-9]{4,12})-([A-F0-9]{6})$/.exec(no);
    const m2 = mm ? await store.get("trn:code:" + mm[1]) : null, c2 = m2 ? await store.get("trn:c:" + m2.id) : null;
    if (!c2) return J(200, { ok: true, valid: false });
    const k = (await store.list("trn:v:" + c2.id + ":" + mm[2].toLowerCase())).find(Boolean), v = k ? await store.get(k) : null;
    if (!v || v.cert !== no || !v.passed) return J(200, { ok: true, valid: false });
    const bt = bestTry(v); return J(200, { ok: true, valid: true, name: v.name, state: v.state, course: c2.title, date: v.doneAt || v.passAt || 0, done: !!v.doneAt, score: bt ? (bt.fin != null ? bt.fin : bt.pct) : null });
  }
  if (!c || c.status !== "live") return J(404, { ok: false, gone: true, error: c && c.status === "draft" ? "This training is not published yet." : "This training link is not valid or was switched off." });
  const a = b.action, NQ = c.qn && c.qn < c.questions.length ? c.qn : c.questions.length, mode = c.aud.mode;
  const meta = { code, title: c.title, sub: c.sub, about: c.about, pass: c.pass, tries: c.tries, nq: NQ, rewatch: c.rewatch, dur: c.dur, nsc: c.scenes.length, aud: mode, states: mode === "states" && c.aud.states.length ? c.aud.states : PLACES, roles: ROLES,
    deadline: c.deadline || 0, tlim: c.tlim || 0, wAcc: c.wAcc || 80, geo: c.geo !== false, vonly: c.vonly !== false, cert: c.cert || cleanCert({}), plist: !!c.aud.plist, hosts: mode === "portal" ? c.aud.hosts || [] : [],
    lang: c.lang, langs: [c.lang].concat(Object.keys(c.tracks || {})), langSw: !!c.langSw, stateLang: STATE_LANG };
  if (a === "trn-p-get") {
    if (b.vo && c.vonly === false) return J(403, { ok: false, error: "This training can only be opened with its full link." });
    if (!b.again) { const o = (await store.get("trn:o:" + c.id)) || { n: 0, d: {}, vo: 0 }, d = ist(t); if (b.vo) o.vo = (o.vo || 0) + 1; else { o.n++; o.d[d] = (o.d[d] || 0) + 1; } const ks = Object.keys(o.d).sort(); if (ks.length > 120) delete o.d[ks[0]]; await store.set("trn:o:" + c.id, o); }
    return J(200, { ok: true, meta, course: forPlayer(c) });
  }
  if (a === "trn-p-voice") {
    const cl = withLang(c, LANGS.includes(b.lang) ? b.lang : c.lang), sc = cl.scenes[Math.round(num(b.i, -1))], u = sc ? unitsOf(sc, cl)[Math.round(num(b.k, 0))] : null; if (!u) return J(200, { ok: false });
    const hit = await store.get(voiceKey(u, cl)); return J(200, hit && hit.b64 ? { ok: true, b64: hit.b64 } : { ok: false });
  }
  if (a === "trn-p-img") {   // a picture the course uses (only ids the course itself names)
    const id = String(b.id || "").replace(/[^a-f0-9]/g, "").slice(0, 16); if (id.length !== 16 || !JSON.stringify(c.scenes).concat(c.bg || "").includes("img:" + id)) return J(404, { ok: false });
    const m = await store.get("trn:img:" + id); return J(200, m ? { ok: true, d: m.d } : { ok: false });
  }
  if (a === "trn-p-reg") {
    let name = S(b.name, 60), mob = String(b.mob || "").replace(/\D/g, "").slice(-10), place = S(b.state, 40), role = S(b.role, 40), emp = S(b.emp, 30), email = String(b.email || "").trim().toLowerCase().slice(0, 80), uid = "", via = "link";
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return J(400, { ok: false, error: "Please check your email address, or leave it empty." });
    if (!b.consent) return J(400, { ok: false, error: "Please agree to the note about your data first." });
    if (mode === "app") {   // only people signed in to the vivo BI app or the web dashboard
      const u = await appUser(store, b.au); if (!u) return J(403, { ok: false, needApp: true, error: "This training opens only inside the vivo BI app or the BI web dashboard. Sign in there and open it again." });
      uid = u.uid; via = "app"; name = name || u.name; place = place || u.state; mob = mob || u.mob; email = email || u.email;
    } else if (mode === "portal") {   // opened inside a web portal that passes its own signed-in user
      const pu = S(b.pu, 60), pn = S(b.pn, 60), ts = Math.round(num(b.ts, 0)), sig = String(b.sig || "").toLowerCase(), host = S(b.host, 80).toLowerCase();
      const signed = pu && sig.length === 64 && Math.abs(t / 1000 - ts) < 86400 && timingSafeEqual(Buffer.from(sig), Buffer.from(portalSig(c.aud.key, code, pu, pn, ts)));
      const hostOk = pu && host && (c.aud.hosts || []).some((h) => host === h || host.endsWith("." + h));
      if (!signed && !hostOk) return J(403, { ok: false, needPortal: true, error: "This training opens only inside the portal it was published on. Open it from there." });
      uid = "p:" + pu; via = "portal"; name = name || pn;
    } else if (b.pk && /^[a-z0-9:._@-]{1,80}$/i.test(String(b.pk))) { uid = "lms:" + String(b.pk).slice(0, 80); via = "pack"; }
    if (name.length < 2) return J(400, { ok: false, error: "Please type your name." });
    if (!uid && !/^[6-9]\d{9}$/.test(mob)) return J(400, { ok: false, error: "Please type your 10-digit mobile number." });
    if (mob && !/^[6-9]\d{9}$/.test(mob)) mob = "";
    if (!meta.states.includes(place)) { if (uid && !place) place = "Other"; else if (!meta.states.includes(place)) return J(400, { ok: false, error: mode === "states" ? "This training is for these teams only: " + meta.states.join(", ") + "." : "Please choose your state." }); }
    if (!role) return J(400, { ok: false, error: "Please choose your team." });
    if (mode === "list" && !c.aud.list.some((x) => (x.m && x.m === mob) || (x.e && x.e === email))) return J(403, { ok: false, error: "This training was sent to a list of people, and this mobile number is not on it. Ask the person who shared the link." });
    if (c.aud.plist && (mode === "app" || mode === "portal") && !c.aud.list.some((x) => (x.u && (uid.endsWith(":" + x.u.toLowerCase()) || uid === x.u)) || (x.m && x.m === mob))) return J(403, { ok: false, error: "This training was assigned to a list of people, and you are not on it." });
    const pid = hash("trn|" + c.id + "|" + (uid ? "u|" + uid : mob)).slice(0, 24), k = "trn:v:" + c.id + ":" + pid; let v = await store.get(k);
    if (!v) { if ((await store.list("trn:v:" + c.id + ":")).length >= MAXV) return J(429, { ok: false, error: "This training is full." }); v = { pid, mob, first: t, opens: 0, vSec: 0, vMax: 0, tries: [], toks: [] }; }
    const tok = randomBytes(12).toString("hex"); Object.assign(v, { name, state: place, role, emp, mob: mob || v.mob || "", email: email || v.email || "", uid: uid || v.uid || "", via, last: t, opens: (v.opens || 0) + 1, consentAt: v.consentAt || t, info: cleanInfo(b.info) });
    if (cli) { v.cli = { ip: cli.ip, loc: cli.loc, dev: cli.dev }; v.ips = [cli.ip].concat((v.ips || []).filter((x) => x !== cli.ip)).slice(0, 5); }
    v.toks = [hash(tok)].concat(v.toks || []).slice(0, 4);
    await store.set(k, v); return J(200, { ok: true, pid, tok, me: mine(v, c) });
  }
  const pid = String(b.pid || "").replace(/[^a-f0-9]/g, "").slice(0, 24), k = "trn:v:" + c.id + ":" + pid, v = pid ? await store.get(k) : null;
  if (!v || !(v.toks || []).includes(hash(String(b.tok || "")))) return J(401, { ok: false, reg: true, error: "Please type your name and mobile number again." });
  if (a === "trn-p-me") { v.last = t; v.opens = (v.opens || 0) + 1; if (cli && cli.ip) { v.cli = { ip: cli.ip, loc: cli.loc, dev: cli.dev }; v.ips = [cli.ip].concat((v.ips || []).filter((x) => x !== cli.ip)).slice(0, 5); } await store.set(k, v); return J(200, { ok: true, me: mine(v, c) }); }
  if (a === "trn-p-geo") {   // GPS only after the person allowed the browser's location prompt
    if (c.geo === false) return J(200, { ok: false }); const lat = num(b.lat, NaN), lng = num(b.lng, NaN), acc = num(b.acc, 0);
    if (!(lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180)) { v.gps = { no: S(b.no, 40) || "not allowed", at: t }; } else v.gps = { lat: Math.round(lat * 1e5) / 1e5, lng: Math.round(lng * 1e5) / 1e5, acc: Math.round(acc), at: t };
    await store.set(k, v); return J(200, { ok: true });
  }
  if (a === "trn-p-beat") {
    const sec = Math.max(0, num(b.secs, 0)), d = sec >= (v.cSecs || 0) ? sec - (v.cSecs || 0) : sec, gap = v.lastBeat ? (t - v.lastBeat) / 1000 : 0, add = Math.max(0, Math.min(gap, 12, d + 3));
    if (gap > 0 && add > 0) v.vSec = (v.vSec || 0) + add; v.cSecs = sec; v.lastBeat = t; v.last = t;
    v.vMax = Math.max(v.vMax || 0, Math.min(c.scenes.length - 1, Math.max(0, Math.round(num(b.max, 0))))); v.vAt = Math.max(0, Math.min(c.scenes.length - 1, Math.round(num(b.i, 0))));
    await store.set(k, v); return J(200, { ok: true, me: mine(v, c) });
  }
  if (a === "trn-p-vdone") {
    const gap = v.lastBeat ? (t - v.lastBeat) / 1000 : 0; v.vSec = (v.vSec || 0) + Math.max(0, Math.min(gap, 12)); v.lastBeat = t;
    const need = Math.round(c.dur * 0.6); if ((v.vSec || 0) + 2 < need) { await store.set(k, v); return J(200, { ok: false, short: true, error: "The video wasn't watched to the end yet. Please watch it completely — about " + Math.max(1, Math.ceil((need - v.vSec) / 60)) + " more minute(s).", me: mine(v, c) }); }
    if (!v.vDone) v.vDone = t; v.vMax = c.scenes.length - 1; v.last = t; await store.set(k, v); return J(200, { ok: true, me: mine(v, c) });
  }
  if (a === "trn-p-test") {
    if (!v.vDone) return J(403, { ok: false, error: "Watch the full video first. The test opens after it." });
    if (v.passed) return J(200, { ok: false, done: true, error: "You have already passed this test.", me: mine(v, c) });
    if (c.tries && (v.tries || []).length >= c.tries) return J(403, { ok: false, locked: true, error: "You have used all " + c.tries + " attempts. Ask your BI admin to give you a new attempt.", me: mine(v, c) });
    const tq = qText(c, b.lang), lim = (c.tlim || 0) * 60, qOut = (cu) => cu.q.map((q, n) => ({ q: tq(q).q, options: cu.o[n].map((i) => tq(q).options[i]) }));
    if (lim && v.cur && v.cur.q && v.cur.ver === c.ver && v.cur.q.every((q) => c.questions[q])) {   // a timed test keeps running if the page is reloaded
      const gone = Math.round((t - v.cur.at) / 1000);
      if (gone <= lim + 20) return J(200, { ok: true, questions: qOut(v.cur), pass: c.pass, tries: c.tries, used: (v.tries || []).length, tlim: c.tlim, wAcc: c.wAcc || 80, elapsed: gone, resumed: true, serverNow: t });
      v.tries = (v.tries || []).concat([{ at: t, s: 0, n: v.cur.q.length, pct: 0, fin: 0, speed: 0, secs: gone, over: true, left: 1 }]); v.cur = null;   // left the timed test open past its time: counts as a failed attempt
      if (c.tries && v.tries.length >= c.tries) { await store.set(k, v); return J(403, { ok: false, locked: true, error: "Your last test was left open past its time limit, so it counted as an attempt. You have used all " + c.tries + " attempts.", me: mine(v, c) }); }
    }
    const seed = pid + "|" + t, qi = c.shuffle ? shuffled(c.questions.length, seed).slice(0, NQ) : Array.from({ length: NQ }, (_, i) => i), oi = qi.map((q, n) => (c.shuffle ? shuffled(c.questions[q].options.length, seed + "|" + n) : c.questions[q].options.map((_, i) => i)));
    v.cur = { q: qi, o: oi, at: t, ver: c.ver }; v.last = t; await store.set(k, v);
    return J(200, { ok: true, questions: qOut(v.cur), pass: c.pass, tries: c.tries, used: (v.tries || []).length, tlim: c.tlim || 0, wAcc: c.wAcc || 80, elapsed: 0, serverNow: t });
  }
  if (a === "trn-p-submit") {
    const cur = v.cur; if (!cur || !cur.q || !cur.q.length) return J(400, { ok: false, error: "Open the test again." }); if (!v.vDone) return J(403, { ok: false, error: "Watch the full video first." });
    if (cur.q.some((q) => !c.questions[q])) { v.cur = null; await store.set(k, v); return J(409, { ok: false, error: "The test was changed a moment ago. Please open it again." }); }
    const used = Math.max(0, Math.round((t - cur.at) / 1000)), lim = (c.tlim || 0) * 60, over = !!(lim && used > lim + 20);   // 20 s grace for slow networks
    const ans = Array.isArray(b.answers) ? b.answers.slice(0, cur.q.length) : []; if (!over && !b.timeup && (ans.length < cur.q.length || ans.some((x) => x == null || x === ""))) return J(400, { ok: false, error: "Please answer every question." });
    const tq = qText(c, b.lang); let score = 0; const review = cur.q.map((q, n) => { const Q = c.questions[q], y = ans[n] == null || ans[n] === "" ? -1 : Math.round(num(ans[n], -1)), pick = cur.o[n][y], right = y >= 0 && pick === Q.correct; if (right) score++; return { right, yours: y, correct: cur.o[n].indexOf(Q.correct), why: tq(q).why }; });
    const pct = Math.round(score / cur.q.length * 100), speed = lim ? Math.max(0, Math.round((1 - Math.min(used, lim) / lim) * 100)) : null, w = (c.wAcc || 80) / 100;
    const fin = lim ? Math.round(pct * w + speed * (1 - w)) : pct, passed = !over && fin >= c.pass;
    v.tries = (v.tries || []).concat([{ at: t, s: score, n: cur.q.length, pct, fin, speed, secs: used, over }]); v.cur = null; v.last = t;
    if (passed && !v.passed) { v.passed = true; v.passAt = t; v.doneAt = v.vDone ? t : 0; v.cert = "VBI-" + code + "-" + pid.slice(0, 6).toUpperCase(); }
    const left = c.tries ? Math.max(0, c.tries - v.tries.length) : null, showAll = passed || left === 0;
    if (!passed && c.rewatch && left !== 0) { v.vDone = 0; v.vSec = 0; v.vMax = 0; v.cSecs = 0; v.lastBeat = 0; }
    await store.set(k, v);
    return J(200, { ok: true, score, total: cur.q.length, pct, fin, speed, secs: used, tlim: c.tlim || 0, over, passed, pass: c.pass, left, rewatch: !passed && c.rewatch && left !== 0, review: review.map((r) => (showAll ? r : { right: r.right, yours: r.yours })), me: mine(v, c) });
  }
  return J(400, { ok: false, error: "Unknown action" });
}
// the test in the learner's language: a translation is used only where it has the same number of answers (the right answer stays by position)
function qText(c, lang) { const tr = lang && lang !== c.lang && c.tracks && c.tracks[lang]; return (q) => { const Q = c.questions[q], T = tr && tr.questions && tr.questions[q]; return T && T.q && T.options && T.options.length === Q.options.length && T.options.every(Boolean) ? { q: T.q, options: T.options, why: T.why || Q.why } : Q; }; }
function mine(v, c) { const r = row(v, c, true); return { name: v.name, state: v.state, role: v.role, emp: v.emp || "", email: v.email || "", uid: v.uid || "", vMax: v.vMax || 0, vAt: v.vAt || 0, vSec: Math.round(v.vSec || 0), vDone: v.vDone || 0, tries: r.tries, best: r.best, fin: r.fin, ok: r.ok, of: r.of, secs: r.secs, passed: r.passed, doneAt: r.doneAt, cert: r.cert, locked: r.locked, stage: r.stage, need: Math.round(c.dur * 0.6), gps: !!v.gps }; }
