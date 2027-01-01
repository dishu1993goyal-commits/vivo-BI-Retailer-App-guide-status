// 🎬 Training Studio: courses = an animated video + a short test, shared by a short link (/t/<code>), tracked live.
//   trn-*    signed in:  trn-list · trn-get · trn-track · trn-voice-status (everyone: live courses; HO admin: all)
//                        trn-save · trn-del · trn-status · trn-cfg-get · trn-cfg-set · trn-seed · trn-reset (HO admin only)
//   trn-p-*  public page (no login): trn-p-get · trn-p-reg · trn-p-beat · trn-p-vdone · trn-p-test · trn-p-submit · trn-p-voice
// A course counts as COMPLETED only when the video was watched to the end (checked on the server by watch time) AND the test was passed.
// Keys: trn:c:<id> course · trn:code:<code> → { id } · trn:cfg defaults · trn:v:<id>:<pid> one viewer · trn:o:<id> link opens · trn:seeded
import { createHash, randomBytes } from "node:crypto";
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
const KINDS = ["title", "talk", "points", "flow", "compare", "scenario", "error", "stat", "checklist", "fun", "summary"];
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
  if (k === "talk" && !x.say) x.say = x.lines.map((l) => l.s).join(" ").slice(0, 680);
  if (!x.say) x.say = [x.t].concat(x.items || []).join(". ").slice(0, 680);
  return x;
}
function cleanQ(L) {
  return (Array.isArray(L) ? L : []).slice(0, 30).map((q) => { const options = (Array.isArray(q && q.options) ? q.options : []).slice(0, 5).map((o) => S(o, 160)).filter(Boolean); return { q: S(q && q.q, 320), options, correct: Math.max(0, Math.min(options.length - 1, Math.round(num(q && q.correct, 0)))), why: S(q && q.why, 300) }; }).filter((q) => q.q && q.options.length >= 2);
}
const est = (t, lang) => Math.max(1.6, String(t || "").length / (lang === "hi" ? 12.5 : 14.5) + 0.35);
function unitsOf(sc, c) {
  if (sc.k === "talk" && sc.lines && sc.lines.length) return sc.lines.map((l) => ({ text: l.s, v: ((c.cast || [])[l.w] || {}).v === "m" ? "m" : "f" }));
  return [{ text: sc.say, v: c.voice === "m" ? "m" : "f" }];
}
export function durOf(c) { return (c.scenes || []).reduce((a, sc) => a + unitsOf(sc, c).reduce((b, u) => b + est(u.text, c.lang), 0) + 0.9, 0); }
function cleanCourse(x, old, cfg, by, t) {
  const c = {
    id: (old && old.id) || cid(x.id) || t.toString(36) + randomBytes(3).toString("hex"), title: S(x.title, 90) || "Training", sub: S(x.sub, 140), topic: S(x.topic, 60), about: S(x.about, 600),
    theme: THEMES.includes(x.theme) ? x.theme : "blue", lang: x.lang === "hi" ? "hi" : "en", voice: x.voice === "m" ? "m" : "f",
    cast: (Array.isArray(x.cast) ? x.cast : []).slice(0, 4).map((k) => ({ n: S(k && k.n, 24) || "Guide", r: S(k && k.r, 30), c: /^#[0-9a-f]{6}$/i.test(k && k.c) ? k.c : "#5B7CFF", acc: S(k && k.acc, 4), bot: k && k.bot ? 1 : 0, v: k && k.v === "m" ? "m" : "f" })),
    scenes: (Array.isArray(x.scenes) ? x.scenes : []).slice(0, 30).map(cleanScene).filter(Boolean), questions: cleanQ(x.questions),
    pass: Math.max(30, Math.min(100, Math.round(num(x.pass, cfg.pass)))), tries: Math.max(0, Math.min(20, Math.round(num(x.tries, cfg.tries)))), qn: Math.max(0, Math.min(30, Math.round(num(x.qn, 0)))),
    shuffle: x.shuffle == null ? true : !!x.shuffle, rewatch: x.rewatch == null ? !!cfg.rewatch : !!x.rewatch,
    aud: { mode: ["all", "states", "list"].includes(x.aud && x.aud.mode) ? x.aud.mode : "all", states: arr(x.aud && x.aud.states, 30, 40).filter((s) => PLACES.includes(s)), list: [] },
    status: ["draft", "live", "off"].includes(x.status) ? x.status : (old ? old.status : "draft"), code: old ? old.code : "", seed: x.seed ? S(x.seed, 20) : (old && old.seed) || "",
    createdAt: old ? old.createdAt : t, by: old ? old.by : by, updatedAt: t, upBy: by, ver: ((old && old.ver) || 0) + 1
  };
  const seen = new Set(); c.aud.list = (Array.isArray(x.aud && x.aud.list) ? x.aud.list : []).map((r) => ({ m: String((r && r.m) || "").replace(/\D/g, "").slice(-10), n: S(r && r.n, 60), st: S(r && r.st, 40) })).filter((r) => /^[6-9]\d{9}$/.test(r.m) && !seen.has(r.m) && seen.add(r.m)).slice(0, 10000);
  if (c.qn >= c.questions.length) c.qn = 0; c.dur = Math.round(durOf(c));
  return c;
}
async function loadCfg(store) { const c = (await store.get("trn:cfg")) || {}; return { pass: Math.max(30, Math.min(100, Math.round(num(c.pass, 70)))), tries: Math.max(0, Math.min(20, Math.round(num(c.tries, 3)))), rewatch: !!c.rewatch, keepDays: Math.max(30, Math.min(1095, Math.round(num(c.keepDays, 365)))) }; }
async function newCode(store) { const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; for (let k = 0; k < 12; k++) { let s = ""; const b = randomBytes(6); for (let i = 0; i < 6; i++) s += A[b[i] % A.length]; if (!(await store.get("trn:code:" + s))) return s; } return randomBytes(5).toString("hex").toUpperCase(); }
const pub = (c) => ({ id: c.id, title: c.title, sub: c.sub, topic: c.topic, theme: c.theme, lang: c.lang, nsc: c.scenes.length, nq: c.questions.length, qn: c.qn || c.questions.length, pass: c.pass, tries: c.tries, rewatch: c.rewatch, status: c.status, code: c.code, seed: c.seed, aud: { mode: c.aud.mode, states: c.aud.states, n: c.aud.list.length }, dur: c.dur, createdAt: c.createdAt, updatedAt: c.updatedAt, by: c.by, ver: c.ver });
const forPlayer = (c) => ({ title: c.title, sub: c.sub, theme: c.theme, lang: c.lang, voice: c.voice, cast: c.cast, scenes: c.scenes });

// one viewer → a row of the tracking table (status in words)
function stage(v) { return v.doneAt ? "completed" : v.passed ? "passed" : v.tries && v.tries.length ? "failed" : v.vDone ? "watched" : v.vSec > 0 ? "watching" : "opened"; }
function row(v, c, full) {
  const best = (v.tries || []).reduce((a, x) => Math.max(a, x.pct), -1);
  return { pid: v.pid, n: v.name, m: full ? v.mob : v.mob.slice(0, 2) + "••••" + v.mob.slice(-3), st: v.state, role: v.role, emp: v.emp, first: v.first, last: v.last, opens: v.opens || 1, vpct: c.scenes.length ? Math.round(Math.min(1, ((v.vMax || 0) + (v.vDone ? 1 : 0)) / c.scenes.length) * 100) : 0, vSec: Math.round(v.vSec || 0), vDone: v.vDone || 0,
    tries: (v.tries || []).length, best: best < 0 ? null : best, passed: !!v.passed, doneAt: v.doneAt || 0, cert: v.cert || "", stage: stage(v), locked: !!(c.tries && !v.passed && (v.tries || []).length >= c.tries) };
}
const sameState = (a, b) => { const x = low(a), y = low(b); return !!x && !!y && (x === y || x.includes(y) || y.includes(x)); };

async function seedIfNeeded(store, t) {
  if (await store.get("trn:seeded")) return; const cfg = await loadCfg(store);
  for (const s of SEED) { if (await store.get("trn:c:" + s.id)) continue; const c = cleanCourse(Object.assign({}, s, { status: "live" }), null, cfg, "vivo BI (ready course)", t); c.code = await newCode(store); await store.set("trn:code:" + c.code, { id: c.id }); await store.set("trn:c:" + c.id, c); }
  await store.set("trn:seeded", { at: t });
}
async function viewers(store, id, pool) { const keys = await store.list("trn:v:" + id + ":"); const L = pool ? await pool(keys.slice(0, MAXV), 40, (k) => store.get(k)) : await Promise.all(keys.slice(0, MAXV).map((k) => store.get(k))); return L.filter(Boolean); }

// ================================================================ signed in
export async function trnAction(b, ctx) {
  const { store, t, app, rec, pool } = ctx, a = b.action, isHO = app === "admin", by = S(rec.fullName || rec.username, 60), myState = isHO ? "" : S(rec.state, 40);
  if (rec.linkOnly && a !== "trn-list" && a !== "trn-get") return J(403, { ok: false, error: "Not available on a shared link." });
  await seedIfNeeded(store, t);
  const cfg = await loadCfg(store);
  const getC = async (id) => store.get("trn:c:" + cid(id));
  if (a === "trn-list") {
    const keys = await store.list("trn:c:"), L = (await Promise.all(keys.map((k) => store.get(k)))).filter(Boolean).filter((c) => isHO || c.status === "live");
    const sums = await Promise.all(L.map((c) => store.get("trn:sum:" + c.id)));
    return J(200, { ok: true, isHO, cfg: isHO ? cfg : undefined, places: PLACES, roles: ROLES, myState, items: L.sort((x, y) => (y.updatedAt || 0) - (x.updatedAt || 0)).map((c, i) => Object.assign(pub(c), { sum: sums[i] || null })) });
  }
  if (a === "trn-get") {
    const c = await getC(b.id); if (!c || (!isHO && c.status !== "live")) return J(404, { ok: false, error: "Course not found." });
    const out = Object.assign(pub(c), { cast: c.cast, scenes: c.scenes, voice: c.voice, about: c.about, shuffle: c.shuffle, questions: isHO ? c.questions : c.questions.map((q) => ({ q: q.q, options: q.options })), aud: isHO ? c.aud : pub(c).aud });
    return J(200, { ok: true, course: out, isHO });
  }
  if (a === "trn-voice-status") {   // how many voice clips of this course are ready on the server (the public page can only use ready ones)
    const c = await getC(b.id); if (!c) return J(404, { ok: false, error: "Course not found." }); let have = 0, n = 0;
    for (const sc of c.scenes) for (const u of unitsOf(sc, c)) { n++; if (await store.get(ttsKey(u.text, c.lang, u.v).ck)) have++; }
    return J(200, { ok: true, have, n });
  }
  if (a === "trn-track") {
    const c = await getC(b.id); if (!c || (!isHO && c.status !== "live")) return J(404, { ok: false, error: "Course not found." });
    let V = await viewers(store, c.id, pool); if (!isHO) V = V.filter((v) => sameState(v.state, myState));
    const R = V.map((v) => row(v, c, true)), cnt = (f) => R.filter(f).length, o = (await store.get("trn:o:" + c.id)) || { n: 0, d: {} };
    const k = { opens: isHO ? o.n : null, reg: R.length, started: cnt((r) => r.vSec > 0 || r.vDone), watched: cnt((r) => r.vDone), tested: cnt((r) => r.tries > 0), passed: cnt((r) => r.passed), failed: cnt((r) => r.tries > 0 && !r.passed), completed: cnt((r) => r.doneAt), locked: cnt((r) => r.locked) };
    const byState = {}; R.forEach((r) => { const s = byState[r.st] || (byState[r.st] = { st: r.st, reg: 0, watched: 0, tested: 0, passed: 0, failed: 0, completed: 0 }); s.reg++; if (r.vDone) s.watched++; if (r.tries) s.tested++; if (r.passed) s.passed++; if (r.tries && !r.passed) s.failed++; if (r.doneAt) s.completed++; });
    const byRole = {}; R.forEach((r) => { const s = byRole[r.role] || (byRole[r.role] = { role: r.role, reg: 0, completed: 0 }); s.reg++; if (r.doneAt) s.completed++; });
    let pending = []; if (c.aud.mode === "list") { const seen = new Set(V.map((v) => v.mob)); pending = c.aud.list.filter((x) => !seen.has(x.m) && (isHO || !x.st || sameState(x.st, myState))).map((x) => ({ n: x.n, m: x.m, st: x.st })); }
    if (isHO) await store.set("trn:sum:" + c.id, { reg: k.reg, completed: k.completed, passed: k.passed, opens: k.opens, at: t });
    const days = {}; R.forEach((r) => { const d = ist(r.first || t); days[d] = days[d] || { reg: 0, completed: 0 }; days[d].reg++; }); R.forEach((r) => { if (r.doneAt) { const d = ist(r.doneAt); days[d] = days[d] || { reg: 0, completed: 0 }; days[d].completed++; } });
    return J(200, { ok: true, isHO, course: pub(c), k, rows: R.sort((x, y) => (y.last || 0) - (x.last || 0)), byState: Object.values(byState).sort((x, y) => y.reg - x.reg), byRole: Object.values(byRole).sort((x, y) => y.reg - x.reg), pending: pending.slice(0, 5000), npending: pending.length, opensByDay: isHO ? o.d : {}, days, scope: isHO ? "All states" : myState || "Your state", at: t });
  }
  if (!isHO) return J(403, { ok: false, error: "Only a BI app admin can change courses and pass marks." });
  if (a === "trn-cfg-get") return J(200, { ok: true, cfg });
  if (a === "trn-cfg-set") { const x = b.cfg || {}, c = { pass: Math.max(30, Math.min(100, Math.round(num(x.pass, cfg.pass)))), tries: Math.max(0, Math.min(20, Math.round(num(x.tries, cfg.tries)))), rewatch: !!x.rewatch, keepDays: Math.max(30, Math.min(1095, Math.round(num(x.keepDays, cfg.keepDays)))), by, at: t }; await store.set("trn:cfg", c); return J(200, { ok: true, cfg: c }); }
  if (a === "trn-save") {
    const x = b.course || {}, old = x.id ? await getC(x.id) : null; if (x.id && !old && !b.asNew) return J(404, { ok: false, error: "This course was deleted." });
    if (old && b.ver && old.ver !== b.ver) return J(409, { ok: false, error: "Someone else saved this course a moment ago (" + (old.upBy || "") + "). Open it again to see their changes." });
    const c = cleanCourse(x, old, cfg, by, t); if (!c.scenes.length) return J(400, { ok: false, error: "The course needs at least one scene." });
    if (c.status === "live" && c.questions.length < 3) return J(400, { ok: false, error: "A live course needs at least 3 test questions." });
    if (!c.code) { c.code = await newCode(store); await store.set("trn:code:" + c.code, { id: c.id }); }
    await store.set("trn:c:" + c.id, c); return J(200, { ok: true, course: Object.assign(pub(c), { cast: c.cast, scenes: c.scenes, voice: c.voice, about: c.about, shuffle: c.shuffle, questions: c.questions, aud: c.aud }) });
  }
  if (a === "trn-status") { const c = await getC(b.id); if (!c) return J(404, { ok: false, error: "Course not found." }); const s = ["draft", "live", "off"].includes(b.status) ? b.status : c.status; if (s === "live" && c.questions.length < 3) return J(400, { ok: false, error: "A live course needs at least 3 test questions." }); c.status = s; c.updatedAt = t; c.upBy = by; c.ver = (c.ver || 0) + 1; await store.set("trn:c:" + c.id, c); return J(200, { ok: true, status: s, ver: c.ver }); }
  if (a === "trn-del") {
    const c = await getC(b.id); if (!c) return J(200, { ok: true });
    for (const k of await store.list("trn:v:" + c.id + ":")) await store.delete(k);
    if (c.code) await store.delete("trn:code:" + c.code); await store.delete("trn:o:" + c.id); await store.delete("trn:sum:" + c.id); await store.delete("trn:c:" + c.id); return J(200, { ok: true });
  }
  if (a === "trn-seed") {   // put the ready courses back as they were shipped (results of viewers stay)
    let n = 0; for (const s of SEED) { const old = await store.get("trn:c:" + s.id); const c = cleanCourse(Object.assign({}, s, { status: old ? old.status : "live", pass: old ? old.pass : undefined, tries: old ? old.tries : undefined, rewatch: old ? old.rewatch : undefined, aud: old ? old.aud : undefined }), old, cfg, by, t); if (!c.code) { c.code = await newCode(store); await store.set("trn:code:" + c.code, { id: c.id }); } await store.set("trn:c:" + c.id, c); n++; }
    await store.set("trn:seeded", { at: t }); return J(200, { ok: true, n });
  }
  if (a === "trn-reset") {   // give a person new test attempts (their video progress stays)
    const c = await getC(b.id); if (!c) return J(404, { ok: false, error: "Course not found." }); const k = "trn:v:" + c.id + ":" + String(b.pid || "").replace(/[^a-f0-9]/g, "").slice(0, 24), v = await store.get(k); if (!v) return J(404, { ok: false, error: "Person not found." });
    v.oldTries = (v.oldTries || []).concat(v.tries || []).slice(-30); v.tries = []; v.cur = null; v.resetBy = by; v.resetAt = t; await store.set(k, v); return J(200, { ok: true });
  }
  if (a === "trn-delv") { const c = await getC(b.id); if (!c) return J(404, { ok: false, error: "Course not found." }); await store.delete("trn:v:" + c.id + ":" + String(b.pid || "").replace(/[^a-f0-9]/g, "").slice(0, 24)); return J(200, { ok: true }); }
  return J(400, { ok: false, error: "Unknown action" });
}

// ================================================================ public course page (no login)
function shuffled(n, seed) { const a = Array.from({ length: n }, (_, i) => i); let s = parseInt(hash(seed).slice(0, 8), 16); for (let i = n - 1; i > 0; i--) { s = (s * 1103515245 + 12345) >>> 0; const j = s % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export async function trnPublic(b, { store, t }) {
  const code = String(b.code || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12), m = code ? await store.get("trn:code:" + code) : null, c = m ? await store.get("trn:c:" + m.id) : null;
  if (!c || c.status !== "live") return J(404, { ok: false, gone: true, error: c && c.status === "draft" ? "This training is not published yet." : "This training link is not valid or was switched off." });
  const a = b.action, NQ = c.qn && c.qn < c.questions.length ? c.qn : c.questions.length;
  const meta = { code, title: c.title, sub: c.sub, about: c.about, pass: c.pass, tries: c.tries, nq: NQ, rewatch: c.rewatch, dur: c.dur, nsc: c.scenes.length, aud: c.aud.mode, states: c.aud.mode === "states" && c.aud.states.length ? c.aud.states : PLACES, roles: ROLES };
  if (a === "trn-p-get") {
    if (!b.again) { const o = (await store.get("trn:o:" + c.id)) || { n: 0, d: {} }, d = ist(t); o.n++; o.d[d] = (o.d[d] || 0) + 1; const ks = Object.keys(o.d).sort(); if (ks.length > 120) delete o.d[ks[0]]; await store.set("trn:o:" + c.id, o); }
    return J(200, { ok: true, meta, course: forPlayer(c) });
  }
  if (a === "trn-p-voice") {   // a voice clip that was made in the studio (🎙 Prepare AI voice); null → the page uses the phone's own voice
    const sc = c.scenes[Math.round(num(b.i, -1))], u = sc ? unitsOf(sc, c)[Math.round(num(b.k, 0))] : null; if (!u) return J(200, { ok: false });
    const hit = await store.get(ttsKey(u.text, c.lang, u.v).ck); return J(200, hit && hit.b64 ? { ok: true, b64: hit.b64 } : { ok: false });
  }
  if (a === "trn-p-reg") {   // name + mobile → one record per person and course (the same mobile on another phone continues)
    const name = S(b.name, 60), mob = String(b.mob || "").replace(/\D/g, "").slice(-10), place = S(b.state, 40), role = S(b.role, 40), emp = S(b.emp, 30);
    if (name.length < 2) return J(400, { ok: false, error: "Please type your name." });
    if (!/^[6-9]\d{9}$/.test(mob)) return J(400, { ok: false, error: "Please type your 10-digit mobile number." });
    if (!meta.states.includes(place)) return J(400, { ok: false, error: c.aud.mode === "states" ? "This training is for these teams only: " + meta.states.join(", ") + "." : "Please choose your state." });
    if (!role) return J(400, { ok: false, error: "Please choose your team." });
    if (c.aud.mode === "list" && !c.aud.list.some((x) => x.m === mob)) return J(403, { ok: false, error: "This training was sent to a list of people, and this mobile number is not on it. Ask the person who shared the link." });
    if (!b.consent) return J(400, { ok: false, error: "Please agree to the note about your data first." });
    const pid = hash("trn|" + c.id + "|" + mob).slice(0, 24), k = "trn:v:" + c.id + ":" + pid; let v = await store.get(k);
    if (!v) { if ((await store.list("trn:v:" + c.id + ":")).length >= MAXV) return J(429, { ok: false, error: "This training is full." }); v = { pid, mob, first: t, opens: 0, vSec: 0, vMax: 0, tries: [], toks: [] }; }
    const tok = randomBytes(12).toString("hex"); Object.assign(v, { name, state: place, role, emp, last: t, opens: (v.opens || 0) + 1, consentAt: v.consentAt || t }); v.toks = [hash(tok)].concat(v.toks || []).slice(0, 4);
    await store.set(k, v); return J(200, { ok: true, pid, tok, me: mine(v, c) });
  }
  // everything else needs the person's own pass from trn-p-reg
  const pid = String(b.pid || "").replace(/[^a-f0-9]/g, "").slice(0, 24), k = "trn:v:" + c.id + ":" + pid, v = pid ? await store.get(k) : null;
  if (!v || !(v.toks || []).includes(hash(String(b.tok || "")))) return J(401, { ok: false, reg: true, error: "Please type your name and mobile number again." });
  if (a === "trn-p-me") { v.last = t; v.opens = (v.opens || 0) + 1; await store.set(k, v); return J(200, { ok: true, me: mine(v, c) }); }
  if (a === "trn-p-beat") {   // watch time counts only as fast as real time passes, so it can't be sped up
    const sec = Math.max(0, num(b.secs, 0)), d = sec >= (v.cSecs || 0) ? sec - (v.cSecs || 0) : sec, gap = v.lastBeat ? (t - v.lastBeat) / 1000 : 0, add = Math.max(0, Math.min(gap, 12, d + 3));   // a new page starts its own count at 0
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
    const seed = pid + "|" + t, qi = c.shuffle ? shuffled(c.questions.length, seed).slice(0, NQ) : Array.from({ length: NQ }, (_, i) => i), oi = qi.map((q, n) => (c.shuffle ? shuffled(c.questions[q].options.length, seed + "|" + n) : c.questions[q].options.map((_, i) => i)));
    v.cur = { q: qi, o: oi, at: t, ver: c.ver }; v.last = t; await store.set(k, v);
    return J(200, { ok: true, questions: qi.map((q, n) => ({ q: c.questions[q].q, options: oi[n].map((i) => c.questions[q].options[i]) })), pass: c.pass, tries: c.tries, used: (v.tries || []).length });
  }
  if (a === "trn-p-submit") {
    const cur = v.cur; if (!cur || !cur.q || !cur.q.length) return J(400, { ok: false, error: "Open the test again." }); if (!v.vDone) return J(403, { ok: false, error: "Watch the full video first." });
    if (cur.q.some((q) => !c.questions[q])) { v.cur = null; await store.set(k, v); return J(409, { ok: false, error: "The test was changed a moment ago. Please open it again." }); }
    const ans = Array.isArray(b.answers) ? b.answers.slice(0, cur.q.length) : []; if (ans.length < cur.q.length || ans.some((x) => x == null || x === "")) return J(400, { ok: false, error: "Please answer every question." });
    let score = 0; const review = cur.q.map((q, n) => { const Q = c.questions[q], pick = cur.o[n][Math.round(num(ans[n], -1))], right = pick === Q.correct; if (right) score++; return { right, yours: Math.round(num(ans[n], -1)), correct: cur.o[n].indexOf(Q.correct), why: Q.why }; });
    const pct = Math.round(score / cur.q.length * 100), passed = pct >= c.pass, secs = Math.max(0, Math.round((t - cur.at) / 1000));
    v.tries = (v.tries || []).concat([{ at: t, s: score, n: cur.q.length, pct, secs }]); v.cur = null; v.last = t;
    if (passed && !v.passed) { v.passed = true; v.passAt = t; v.doneAt = v.vDone ? t : 0; v.cert = "VBI-" + code + "-" + pid.slice(0, 6).toUpperCase(); }
    const left = c.tries ? Math.max(0, c.tries - v.tries.length) : null, showAll = passed || left === 0;
    if (!passed && c.rewatch && left !== 0) { v.vDone = 0; v.vSec = 0; v.vMax = 0; v.cSecs = 0; v.lastBeat = 0; }
    await store.set(k, v);
    return J(200, { ok: true, score, total: cur.q.length, pct, passed, pass: c.pass, left, rewatch: !passed && c.rewatch && left !== 0, review: review.map((r) => (showAll ? r : { right: r.right, yours: r.yours })), me: mine(v, c) });
  }
  return J(400, { ok: false, error: "Unknown action" });
}
function mine(v, c) { const r = row(v, c, true); return { name: v.name, state: v.state, role: v.role, vMax: v.vMax || 0, vAt: v.vAt || 0, vSec: Math.round(v.vSec || 0), vDone: v.vDone || 0, tries: r.tries, best: r.best, passed: r.passed, doneAt: r.doneAt, cert: r.cert, locked: r.locked, stage: r.stage, need: Math.round(c.dur * 0.6) }; }
