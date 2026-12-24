// 🀄 Mandarin Bridge — Chinese screens, messages and files for a team that doesn't read Chinese (vWork, vChat, IMEI Query System, Agile BI).
// Every label goes: person's own dictionary → HO's dictionary → vivo dictionary (mb-gloss, ~980 entries) → fixed shapes (共 1,284 条) →
// shared memory of labels already translated → AI. Answers are checked by code: no Chinese left, every number still there (万 / 亿 worked out).
//
// BI login:  mb-t { items:[{i,z}], title, app, explain, to }    labels / cells → { out:{ i:{ e, k, d, r, src, w } }, miss:[i] }
//            mb-see { img, lines:[{i,t,b,c}], title, app, to }  a screenshot + what the phone read → { job }
//            mb-msg { text, to, tone }                          a message, both ways, with a blind read-back check → { job }
//            mb-job { id }                                      → { st:"run|done|err", part }
//            mb-x { z, e, title, near[] }                       "explain more"
//            mb-gl-list · mb-gl-save · mb-gl-del · mb-gl-import      dictionary (HO's entries are for everyone, others are personal)
//            mb-h-list · mb-h-get · mb-h-save · mb-h-del             history — the same on the web and in the app
// ✨ panel (token): vai-p-mb-t · vai-p-mb-x     (see vai-core)
// Storage:   mb:gl:team · mb:gl:u:<u>   { z: { e, k, d, r, by, at } }      mb:tm:<lang>:<0-31>  { z: [e, k, d, r] }
//            mb:j:<id>  job      mb:h:<u>  [ {id, at, kind, title, …} ] 80 kept      mb:d:<id>  { u, data, img }
import { randomBytes } from "node:crypto";
import { J, S, one, arr, jsonOf, textAI, seeAI, quota, pmap } from "./ai-help.mjs";
import { lookup, draft, glossIn, hasZh, zhCount, normZ, numsKept, MB_SEED } from "./mb-gloss.mjs";

const KINDS = ["btn", "menu", "tab", "field", "col", "status", "msg", "title", "text", "term", "unit", "dept", "chat", "name"];
const LANG = { en: "clear, simple English", hi: "simple Hindi (Devanagari), keeping common English business words such as IMEI, EMI, stock, store, report" };
const nid = () => Date.now().toString(36) + randomBytes(4).toString("hex");
const uOf = (who) => who.app + ":" + who.key;
const kindOf = (k) => (KINDS.includes(k) ? k : "text");
const risk = (r) => Math.max(0, Math.min(2, Math.round(+r || 0)));

const CORE = `You are "Mandarin Bridge", the Chinese–English specialist of vivo India's Business Innovation (BI) team. Your readers are Indian managers, state teams and retailers who cannot read Chinese.
The texts come from vWork (vivo's DMS: dealers, stores, stock, IMEIs, EMI, approvals), vChat (chat and workplace), the IMEI Query System, Agile BI, and messages or files from vivo's IT team in China.
RULES
1. Say what it MEANS in this software, in the short words a good app would use. Labels and buttons: 1–5 words, sentence case, no full stop. Messages: clear, natural sentences.
2. When a word of the VIVO DICTIONARY appears, use exactly that translation. In vivo: 串号 = IMEI, 门店 = store, 代理商 / 一代 = agent (the state company, not "first generation"), 分期 = EMI, 返利 = rebate (payout), 激活 = activation, 导购 = promoter, 样机 = demo phone.
3. Copy every number, date, code, IMEI, e-mail, link, model name and Latin word exactly. 万 = 10,000 and 亿 = 100,000,000: write the full number (3.5万 → 35,000). 元 = yuan (¥), never rupees.
4. People's names in pinyin (张伟 → Zhang Wei), places by their usual English name.
5. No Chinese characters in the translation. No notes, no alternatives, no added quotes.
6. If a text is cut or unclear, translate only what is there. Never invent.`;
const EXPL = `For every text also give "k" = btn | menu | tab | field | col | status | msg | title | text | name, "d" = one plain sentence (max 16 words) saying what happens when it is pressed, or what the column / status / message means for the user ("" for names and plain data), "r" = 0 safe to press · 1 changes or sends data · 2 deletes something or can't be undone.`;

// ------------------------------------------------------------ dictionary + memory
export async function glossary(store, who) {
  const [team, mine] = await Promise.all([store.get("mb:gl:team"), store.get("mb:gl:u:" + uOf(who))]);
  return { team: team || {}, mine: mine || {} };
}
const shard = (z) => { let h = 0; for (const c of z) h = (h * 31 + c.codePointAt(0)) >>> 0; return h % 32; };
const memo = (z) => { const n = zhCount(z); return n >= 1 && n <= 14 && !/\d/.test(z) && !/[@/\\]/.test(z); };   // UI labels only — never messages, names with numbers, IMEIs
async function tmGet(store, to, zs) {
  const by = {}; zs.forEach((z) => { const k = shard(z); (by[k] = by[k] || []).push(z); });
  const out = {}; await pmap(Object.keys(by), 16, async (k) => { const d = (await store.get(`mb:tm:${to}:${k}`)) || {}; by[k].forEach((z) => { if (d[z]) out[z] = d[z]; }); });
  return out;
}
async function tmPut(store, to, L) {   // [[z, [e,k,d,r]]]
  const by = {}; L.forEach((x) => { const k = shard(x[0]); (by[k] = by[k] || []).push(x); });
  await pmap(Object.keys(by), 8, async (k) => { const key = `mb:tm:${to}:${k}`, d = (await store.get(key)) || {}; by[k].forEach((x) => { d[x[0]] = x[1]; }); const ks = Object.keys(d); if (ks.length > 3000) ks.slice(0, ks.length - 3000).forEach((z) => delete d[z]); await store.set(key, d); });
}
async function tmDrop(store, z) { for (const to of ["en", "hi"]) { const key = `mb:tm:${to}:${shard(z)}`, d = await store.get(key); if (d && d[z]) { delete d[z]; await store.set(key, d); } } }

function badOf(z, e) {   // what is wrong with an answer ("" = fine)
  if (!String(e || "").trim()) return "empty";
  if (hasZh(e)) return "zh";
  const m = numsKept(z, e); return m.length ? "num:" + m.slice(0, 4).join(", ") : "";
}
function rowsOf(text, explain) {   // both answer shapes: [{i,e,…}] and [[i,e]]
  const j = jsonOf(text); if (!j) return null; const L = Array.isArray(j) ? j : j.r || j.items || j.results || j.lines; if (!Array.isArray(L)) return null;
  return L.map((x) => (Array.isArray(x) ? { i: String(x[0]), e: x[1] } : x && typeof x === "object" ? Object.assign({}, x, { i: String(x.i != null ? x.i : x.id) }) : null)).filter(Boolean);
}
// items [{ i, z }] → { out, miss, model, ai }
export async function translate(ctx, who, items, o = {}) {
  const { store } = ctx, to = o.to === "hi" ? "hi" : "en", G = o.G || (await glossary(store, who)), out = {}, need = [], explain = o.explain !== false, end = Date.now() + (o.budgetMs || 23000);
  items.forEach((x) => {
    const z = String(x.z || "").slice(0, 4000); if (!z.trim()) return;
    if (!hasZh(z)) { out[x.i] = { e: z.trim(), k: "text", d: "", r: 0, src: "same" }; return; }
    const g = lookup(z, G.mine, G.team);
    if (g && to === "en") { out[x.i] = { e: g.e, k: g.k || "text", d: g.d || "", r: risk(g.r), src: g.src }; return; }
    need.push({ i: String(x.i), z: z.trim(), n: normZ(z) });
  });
  if (need.length) { const M = await tmGet(store, to, need.map((x) => x.n).filter(memo)); for (let k = need.length - 1; k >= 0; k--) { const h = M[need[k].n]; if (h && (!explain || h[1])) { out[need[k].i] = { e: h[0], k: h[1] || "text", d: h[2] || "", r: risk(h[3]), src: "mem" }; need.splice(k, 1); } } }
  if (!need.length || o.noAI) return { out, miss: need.map((x) => x.i), ai: 0 };
  // the same text once
  const uniq = {}, U = []; need.forEach((x) => { if (!uniq[x.n]) { uniq[x.n] = { i: String(U.length + 1), z: x.z, n: x.n, ids: [] }; U.push(uniq[x.n]); } uniq[x.n].ids.push(x.i); });
  const chunks = []; let cur = [], len = 0; U.forEach((x) => { if (cur.length && (cur.length >= (explain ? 36 : 60) || len + x.z.length > (explain ? 2200 : 3200))) { chunks.push(cur); cur = []; len = 0; } cur.push(x); len += x.z.length; }); if (cur.length) chunks.push(cur);
  const got = {}; let model = "", err = "", none = false;
  const sys = CORE + "\nTranslate every numbered text into " + LANG[to] + ".\n" + (explain ? EXPL + '\nReturn ONLY JSON: {"r":[{"i":"1","e":"…","k":"btn","d":"…","r":0}]} — one entry for EVERY text, same i.' : 'Return ONLY JSON: {"r":[["1","translation"],["2","translation"]]} — one entry for EVERY text, same number.') + (to === "hi" ? '\nWrite "e" and "d" in Hindi.' : "");
  const call = async (L, note) => {
    const left = end - Date.now(); if (left < 2500) return;
    const gl = glossIn(L.map((x) => x.z).join("\n"), G.mine, G.team, 50);
    const user = (o.title || o.app ? "SCREEN: " + one(o.title, 120) + (o.app ? " (" + one(o.app, 60) + ")" : "") + "\n" : "") + (o.hint ? "CONTEXT: " + S(o.hint, 1200) + "\n" : "") + (gl.length ? "VIVO DICTIONARY: " + gl.map((g) => g[0] + " = " + g[1]).join("; ") + "\n" : "") + (note ? note + "\n" : "") + "TEXTS:\n" + JSON.stringify(L.map((x) => (x.note ? { i: x.i, z: x.z, fix: x.note } : { i: x.i, z: x.z })));
    const r = await textAI(ctx, sys, user, { task: o.task || "think", maxTokens: explain ? 6000 : 5000, budgetMs: left, callMs: Math.min(20000, left), accept: (t) => !!rowsOf(t) });
    if (!r.ok) { err = r.error; none = none || r.none; return; } model = r.model || model;
    (rowsOf(r.text) || []).forEach((y) => { const x = L.find((q) => q.i === y.i); if (x && String(y.e || "").trim()) got[x.n] = { e: S(y.e, 4000), k: kindOf(y.k), d: S(y.d, 240), r: risk(y.r), bad: badOf(x.z, y.e) }; });
  };
  await pmap(chunks, 3, (L) => call(L));
  // second look at the ones the checks don't accept (missing, Chinese left in it, a number lost)
  const redo = U.filter((x) => !got[x.n] || got[x.n].bad).slice(0, 60); const first = {}; redo.forEach((x) => { first[x.n] = got[x.n]; });
  if (redo.length && !none && end - Date.now() > 4000) {
    redo.forEach((x) => { const b = got[x.n] && got[x.n].bad; x.note = !b ? "" : b === "zh" ? "earlier answer still had Chinese characters" : b.startsWith("num") ? "earlier answer lost or changed the number(s) " + b.slice(4) + " — keep them" : ""; });
    await pmap(Array.from({ length: Math.ceil(redo.length / 30) }, (_, k) => redo.slice(k * 30, k * 30 + 30)), 2, (L) => call(L));
    redo.forEach((x) => { if (got[x.n] && got[x.n].bad && first[x.n] && !first[x.n].bad) got[x.n] = first[x.n]; });
  }
  const mem = [], miss = [];
  U.forEach((x) => {
    const g = got[x.n];
    if (!g) { const d = to === "en" ? draft(x.z, G.mine, G.team) : null; x.ids.forEach((i) => { if (d) out[i] = { e: d.e, k: "text", d: "", r: 0, src: "draft" }; miss.push(i); }); return; }
    x.ids.forEach((i) => { out[i] = { e: g.e, k: g.k, d: g.d, r: g.r, src: "ai" }; if (g.bad) out[i].w = g.bad; });
    if (!g.bad && explain && memo(x.n) && !["name", "text", "chat"].includes(g.k)) mem.push([x.n, [g.e, g.k, g.d, g.r]]);
  });
  if (mem.length) await tmPut(store, to, mem);
  return { out, miss, model, ai: U.length, err: miss.length ? err : "", none };
}

// ------------------------------------------------------------ 📷 a screen: picture + the phone's own reading
const SEE = (to) => CORE + `
You see ONE screenshot. A reader on the phone already found the text lines; each has an id "i", what it read "t", and its box "b" = [x, y, width, height] on a 0–1000 scale of the picture. The reader makes mistakes with small, bold or light text — trust the picture.
For EVERY id return: "z" = the Chinese exactly as printed (only when the reader's text is wrong), "e" = the translation into ${LANG[to]}, "k", "d", "r". Use "x":1 when there is no text there (an icon, a border).
Also list Chinese text the reader MISSED in "extra": [{"z","e","k","d","r","b":[ymin,xmin,ymax,xmax]}] with a tight box on the 0–1000 scale. Never repeat a line that has an id.
${EXPL}
Return ONLY JSON: {"r":[{"i":"1","z":"","e":"…","k":"btn","d":"…","r":0}],"extra":[]}`;
const ABOUT = (to) => `You are "Mandarin Bridge", helping an Indian manager at vivo who cannot read Chinese to USE this screen. You see a screenshot and the text read from it. Answer in ${LANG[to]}, short plain sentences, no Chinese characters except in "ask".
Return ONLY JSON: {"app":"vWork | vChat | IMEI Query System | Agile BI | Excel | other name","screen":"name of the screen","what":"what this screen is for (max 2 sentences)","now":"what it shows right now: the filters, the result, a warning or an error (max 2 sentences)","do":["step by step: how to use this screen for its usual job — name the buttons in English with the Chinese in brackets, e.g. Query (查询)"],"careful":["buttons here that change, send or delete data, and what they do"],"error":{"zh":"the error / warning text exactly as shown","en":"translation","why":"most likely reason","fix":"what to do now"},"ask":{"en":"one useful question to send the China team about this screen","zh":"the same in polite Chinese"}}
"error" is null when no error or warning is shown. "do": 2–6 steps. Only what is visible; never invent buttons.`;
const okRows = (t) => { const r = rowsOf(t); return !!(r && r.length); };
async function runSee(ctx, job, save) {
  const { store } = ctx, q = job.req, who = job.who, to = q.to === "hi" ? "hi" : "en", G = await glossary(store, who);
  const L = arr(q.lines, 400, (l) => (l && l.t != null ? { i: String(l.i).slice(0, 8), t: S(l.t, 400), b: arr(l.b, 4, (v) => Math.round(+v || 0)), c: +l.c || 0 } : null));
  const P = (job.part = { lines: null, extra: [], about: null, how: "picture" }), byI = {}; L.forEach((l) => { byI[l.i] = l; });
  // numbers and plain English stay as they are; Chinese and doubtful readings go to the AI
  const ask = L.filter((l) => hasZh(l.t) || l.c < 72), res = {}, extra = [];
  const gl = glossIn(L.map((l) => l.t).join("\n"), G.mine, G.team, 70), glT = gl.length ? "VIVO DICTIONARY: " + gl.map((g) => g[0] + " = " + g[1]).join("; ") + "\n" : "";
  const parts = []; for (let k = 0; k < Math.max(1, ask.length); k += 60) parts.push(ask.slice(k, k + 60));
  let seen = 0, model = "", err = "";
  const about = (async () => {
    const txt = "SCREEN: " + one(q.title, 160) + (q.app ? " · app: " + one(q.app, 60) : "") + "\nTEXT READ (top to bottom):\n" + L.map((l) => l.t).join("\n").slice(0, 7000);
    let r = await seeAI(ctx, ABOUT(to), txt, [q.img], { maxTokens: 1800, budgetMs: 70000, callMs: 45000, accept: (t) => { const j = jsonOf(t); return !!(j && (j.what || j.screen)); } });
    if (!r.ok) r = await textAI(ctx, ABOUT(to), txt, { maxTokens: 1500, budgetMs: 40000, callMs: 25000, accept: (t) => { const j = jsonOf(t); return !!(j && (j.what || j.screen)); } });
    const j = r.ok ? jsonOf(r.text) : null; if (!j) return;
    P.about = { app: S(j.app, 60), screen: S(j.screen, 120), what: S(j.what, 500), now: S(j.now, 500), do: arr(j.do, 8, (x) => S(x, 300)), careful: arr(j.careful, 8, (x) => S(x, 300)), error: j.error && typeof j.error === "object" && (j.error.zh || j.error.en) ? { zh: S(j.error.zh, 400), en: S(j.error.en, 400), why: S(j.error.why, 400), fix: S(j.error.fix, 400) } : null, ask: j.ask && j.ask.zh ? { en: S(j.ask.en, 300), zh: S(j.ask.zh, 300) } : null };
    await save();
  })();
  await pmap(parts, 3, async (part, k) => {
    const user = "SCREEN: " + one(q.title, 160) + (q.app ? " · app: " + one(q.app, 60) : "") + "\n" + glT + (parts.length > 1 ? "This is part " + (k + 1) + " of " + parts.length + " of the lines." + (k ? ' Leave "extra" empty.' : "") + "\n" : "") + "LINES:\n" + JSON.stringify(part.map((l) => ({ i: l.i, t: l.t, b: l.b })));
    const r = await seeAI(ctx, SEE(to), user, [q.img], { maxTokens: 8000, budgetMs: 110000, callMs: 60000, accept: part.length ? okRows : (t) => !!jsonOf(t) });
    if (!r.ok) { err = r.error; return; } seen++; model = r.model || model;
    (rowsOf(r.text) || []).forEach((y) => { if (byI[y.i]) res[y.i] = y; });
    const j = jsonOf(r.text); if (!k && j && Array.isArray(j.extra)) j.extra.slice(0, 80).forEach((x) => { const b = x && Array.isArray(x.b) && x.b.length === 4 ? x.b.map((v) => Math.max(0, Math.min(1000, Math.round(+v || 0)))) : null; if (!b || b[2] <= b[0] || b[3] <= b[1] || !String(x.e || "").trim()) return; extra.push({ z: S(x.z, 400), e: S(x.e, 400), k: kindOf(x.k), d: S(x.d, 240), r: risk(x.r), b: [b[1], b[0], b[3] - b[1], b[2] - b[0]] }); });
  });
  if (!seen) { P.how = "text"; P.why = S(err, 200); }
  // put together + check every line by code; anything missing or doubtful goes through the text translator once
  const fin = {}, redo = []; let same = 0, cmp = 0;
  ask.forEach((l) => {
    const y = res[l.i]; if (y && y.x) { fin[l.i] = { x: 1 }; return; }
    const z = y && hasZh(y.z) ? S(y.z, 400) : l.t; if (y) { cmp++; if (normZ(z) === normZ(l.t)) same++; }
    if (!hasZh(z)) { if (y && String(y.z || y.e || "").trim()) fin[l.i] = { z: S(y.z || y.e, 400), e: S(y.e || y.z, 400), k: kindOf(y.k), d: "", r: 0, src: "same" }; else if (l.c < 45) fin[l.i] = { x: 1 }; else fin[l.i] = { z: l.t, e: l.t, k: "text", d: "", r: 0, src: "same" }; return; }
    const g = to === "en" ? lookup(z, G.mine, G.team) : null;
    if (g) { fin[l.i] = { z, e: g.e, k: y && kindOf(y.k) && !["text", "term"].includes(kindOf(y.k)) ? kindOf(y.k) : g.k, d: g.d || (y ? S(y.d, 240) : ""), r: risk(g.r), src: g.src }; return; }
    const bad = y ? badOf(z, y.e) : "empty";
    if (!bad) { fin[l.i] = { z, e: S(y.e, 400), k: kindOf(y.k), d: S(y.d, 240), r: risk(y.r), src: "ai", chg: normZ(z) !== normZ(l.t) ? 1 : undefined }; return; }
    if (y && String(y.e || "").trim() && bad !== "zh") fin[l.i] = { z, e: S(y.e, 400), k: kindOf(y.k), d: S(y.d, 240), r: risk(y.r), src: "ai", w: bad };
    if (l.c >= 40 || y) redo.push({ i: l.i, z }); else fin[l.i] = { x: 1 };
  });
  if (redo.length) { const T = await translate(ctx, who, redo, { title: q.title, app: q.app, to, G, budgetMs: 60000 }); redo.forEach((x) => { const y = T.out[x.i]; if (y && (!y.w || !fin[x.i])) fin[x.i] = Object.assign({ z: x.z }, y); else if (!fin[x.i]) fin[x.i] = { z: x.z, e: "", k: "text", d: "", r: 0, src: "none" }; }); model = model || T.model; if (!model && T.err) P.err = S(T.err, 200); }
  L.forEach((l) => { if (!fin[l.i]) fin[l.i] = { z: l.t, e: l.t, k: "text", d: "", r: 0, src: "same" }; });
  P.lines = L.map((l) => Object.assign({ i: l.i }, fin[l.i])); P.extra = extra.filter((x) => hasZh(x.z) && !badOf(x.z, x.e)); P.model = model; P.same = same; P.cmp = cmp;
  // good labels are remembered for everyone (labels only)
  const mem = []; P.lines.forEach((x) => { if (x.src === "ai" && !x.w && x.z && memo(normZ(x.z)) && x.k !== "text" && x.k !== "name") mem.push([normZ(x.z), [x.e, x.k, x.d, x.r]]); }); if (mem.length) await tmPut(store, to, mem);
  await save(); await about;
}

// ------------------------------------------------------------ 💬 a message, both ways
const IN_SYS = (to) => CORE + `
Now you explain ONE Chinese message to an Indian manager, in ${LANG[to]}. Return ONLY JSON:
{"out":"full natural translation, same line breaks","gist":"one line: what they are telling me or want from me","asks":["what I must do, and by when (only if they ask for something)"],"mood":"neutral|friendly|polite|urgent|unhappy","sents":[{"z":"each Chinese sentence","e":"its translation"}],"replies":[{"n":"Agree","e":"reply in English","z":"the same reply in natural, polite Chinese for vChat"},{"n":"Ask for time / details","e":"…","z":"…"},{"n":"Politely disagree","e":"…","z":"…"}],"notes":["only if a phrase has a hidden or cultural meaning the reader must know"]}`;
const TONES = {
  chat: "a short vChat / WeChat message to a colleague: natural and polite (您好 … 谢谢), no stiff book language",
  mail: "a formal business e-mail with greeting and closing",
  dev: "a requirement for software developers: line 1 = one-line summary, then at most 6 short numbered points; crisp, exact, no story, no politeness phrases",
};
const OUT_SYS = (tone) => `You are "Mandarin Bridge" for vivo India's Business Innovation team. Turn the message (English, Hindi or Hinglish) into natural, professional Simplified Chinese that a vivo colleague in Dongguan would write — not word by word.
STYLE: ${TONES[tone] || TONES.chat}.
RULES: keep every number, date, IMEI, code, model name, link and person's name exactly (names stay in Latin letters). Keep the meaning and the firmness; add nothing, drop nothing. vivo words: IMEI = 串号, store = 门店, retailer = 零售商, agent / state company = 代理商, EMI = 分期, payout / rebate = 返利, activation = 激活, promoter = 导购, exchange = 以旧换新, price protection = 价保, go live = 上线, UAT = 测试环境, requirement = 需求, schedule = 排期.
Return ONLY JSON: {"out":"the Chinese message","sents":[{"s":"each sentence of the original","z":"its Chinese"}],"notes":["only if something was unclear and you had to choose"]}`;
async function runMsg(ctx, job, save) {
  const { store } = ctx, q = job.req, G = await glossary(store, job.who), text = S(q.text, 8000), zhIn = zhCount(text) >= Math.max(2, text.replace(/\s/g, "").length * 0.12), P = (job.part = { dir: zhIn ? "in" : "out", src: text });
  if (zhIn) {
    const to = q.to === "hi" ? "hi" : "en", gl = glossIn(text, G.mine, G.team, 60);
    const acc = (t) => { const j = jsonOf(t); return !!(j && String(j.out || "").trim()); };
    const ask = (note) => textAI(ctx, IN_SYS(to), (gl.length ? "VIVO DICTIONARY: " + gl.map((g) => g[0] + " = " + g[1]).join("; ") + "\n" : "") + (note || "") + "MESSAGE:\n" + text, { maxTokens: 5000, budgetMs: 80000, callMs: 45000, accept: acc });
    let r = await ask(); if (!r.ok) throw new Error(r.none ? "AI is not set up yet — HO adds a free key in 🔀 AI Router." : "The AI is busy — try again in a minute.");
    let j = jsonOf(r.text), miss = numsKept(text, j.out);
    if (miss.length) { const r2 = await ask("Your earlier translation lost or changed the number(s) " + miss.slice(0, 6).join(", ") + ". Keep them.\n"); const j2 = r2.ok ? jsonOf(r2.text) : null; if (j2 && numsKept(text, j2.out).length < miss.length) { j = j2; miss = numsKept(text, j.out); } }
    Object.assign(P, { out: S(j.out, 12000), gist: S(j.gist, 400), asks: arr(j.asks, 8, (x) => S(x, 300)), mood: S(j.mood, 20), sents: arr(j.sents, 60, (x) => (x && x.z ? { z: S(x.z, 600), e: S(x.e, 900) } : null)), replies: arr(j.replies, 4, (x) => (x && x.z ? { n: S(x.n, 40), e: S(x.e, 600), z: S(x.z, 600) } : null)), notes: arr(j.notes, 5, (x) => S(x, 300)), num: miss, model: r.model });
    return save();
  }
  const tone = TONES[q.tone] ? q.tone : "chat", acc = (t) => { const j = jsonOf(t); return !!(j && hasZh(j.out)); };
  const mine = Object.entries(Object.assign({}, G.team, G.mine)).filter(([, x]) => x.e && text.toLowerCase().includes(String(x.e).toLowerCase())).slice(0, 30);   // HO's own words, the other way round
  const make = (note) => textAI(ctx, OUT_SYS(tone), (mine.length ? "USE THESE WORDS: " + mine.map(([z, x]) => x.e + " = " + z).join("; ") + "\n" : "") + (note || "") + "MESSAGE:\n" + text, { maxTokens: 4000, budgetMs: 70000, callMs: 40000, accept: acc });
  let r = await make(); if (!r.ok) throw new Error(r.none ? "AI is not set up yet — HO adds a free key in 🔀 AI Router." : "The AI is busy — try again in a minute.");
  const put = (j) => Object.assign(P, { out: S(j.out, 8000), sents: arr(j.sents, 60, (x) => (x && x.z ? { s: S(x.s, 600), z: S(x.z, 600) } : null)), notes: arr(j.notes, 5, (x) => S(x, 300)), num: numsKept(j.out, text).concat(numsKept(text, j.out)).filter((v, i, a) => a.indexOf(v) === i), tone, model: r.model });
  put(jsonOf(r.text)); P.chk = "run"; await save();
  // read-back: another call that has not seen the original turns the Chinese into English, then the two are compared
  const back = async () => { const b = await textAI(ctx, 'Translate this Chinese message into plain English, sentence by sentence, exactly what it says. Return ONLY JSON: {"back":"…"}', P.out, { task: "fast", maxTokens: 2500, budgetMs: 40000, callMs: 20000, accept: (t) => { const j = jsonOf(t); return !!(j && j.back); } }); return b.ok ? S(jsonOf(b.text).back, 6000) : ""; };
  const judge = async (bk) => { const c = await textAI(ctx, 'Compare an original message with an English read-back of its Chinese translation. Does the reader in China get the same facts, requests, numbers, dates, names and firmness? Ignore wording and politeness. Return ONLY JSON: {"same":true,"diff":"what is missing, added or changed (empty when same)"}', "ORIGINAL:\n" + text + "\n\nREAD-BACK:\n" + bk, { task: "fast", maxTokens: 500, budgetMs: 30000, callMs: 15000, accept: (t) => { const j = jsonOf(t); return !!(j && typeof j.same === "boolean"); } }); return c.ok ? jsonOf(c.text) : null; };
  P.back = await back(); let v = P.back ? await judge(P.back) : null;
  if (v && !v.same) {   // not the same: write it again with what was wrong, and check that one too
    const was = { out: P.out, sents: P.sents, back: P.back }, r2 = await make("An earlier Chinese version was wrong: " + S(v.diff, 400) + ". Correct that.\n");
    if (r2.ok) { r = r2; put(jsonOf(r2.text)); const b2 = await back(), v2 = b2 ? await judge(b2) : null; if (v2 && v2.same) { P.back = b2; v = v2; P.fixed = 1; } else if (v2) { P.back = b2; v = v2; } else Object.assign(P, was); }
  }
  P.chk = v ? (v.same ? "same" : "diff") : "none"; P.diff = v && !v.same ? S(v.diff, 400) : ""; await save();
}

// ------------------------------------------------------------ jobs
async function startJob(ctx, who, kind, req) {
  const id = nid(), job = { id, kind, who, req, at: Date.now(), st: "run", part: {} };
  await ctx.store.set("mb:j:" + id, job);
  if (ctx.jobFetch && ctx.siteUrl) { try { await ctx.jobFetch(ctx.siteUrl + "/.netlify/functions/wrjob-background", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "mb", job: id }) }); } catch (e) { } }
  else runMbJob(ctx, id);   // tests / local
  return J(200, { ok: true, job: id });
}
export async function runMbJob(ctx, id) {
  const { store } = ctx, k = "mb:j:" + id, job = await store.get(k); if (!job || job.st !== "run" || job.go) return;
  job.go = Date.now(); await store.set(k, job);
  let last = Promise.resolve(); const save = () => (last = last.then(() => store.set(k, Object.assign({}, job, { req: undefined }))));   // the picture isn't kept with the result
  try { if (job.kind === "see") await runSee(ctx, job, save); else await runMsg(ctx, job, save); job.st = "done"; } catch (e) { job.st = "err"; job.err = S(e && e.message, 300) || "Something went wrong"; }
  job.end = Date.now(); await save();
}

const GOODIMG = (u, n) => typeof u === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(u) && u.length < n;
export async function mbAction(b, ctx) {
  const { store, t, app, key, rec } = ctx, who = { app, key }, u = uOf(who), ho = app === "admin", a = b.action, by = (rec && (rec.fullName || rec.username)) || "";
  if (a === "mb-t") {
    const items = arr(b.items, 160, (x) => (x && x.z != null ? { i: String(x.i).slice(0, 12), z: S(x.z, 4000) } : null)); if (!items.length) return J(400, { ok: false, error: "Nothing to translate" });
    if (items.reduce((n, x) => n + x.z.length, 0) > 14000) return J(413, { ok: false, error: "Too much at once" });
    // quick = dictionary + words already translated, no AI (the first, instant pass of "English on this page")
    if (b.quick) { const q = await translate(ctx, who, items, { noAI: true, explain: false, to: b.to }); return J(200, { ok: true, out: q.out, miss: q.miss, ai: 0 }); }
    if (!(await quota(store, t, u, "mb", ho ? 3000 : 600))) return J(429, { ok: false, error: "Today's translation limit is used up. It resets at midnight." });
    const r = await translate(ctx, who, items, { title: b.title, app: b.src, explain: b.explain !== false, to: b.to, hint: b.hint });
    return J(200, { ok: true, out: r.out, miss: r.miss, model: r.model || "", ai: r.ai, note: r.err ? (r.none ? "AI is not set up yet — HO adds a free key in 🔀 AI Router. Words in the vivo dictionary still work." : "The AI is busy — some words are waiting.") : "" });
  }
  if (a === "mb-see") {
    if (!GOODIMG(b.img, 4.2e6)) return J(400, { ok: false, error: "Add a screenshot or a photo (JPG / PNG)." });
    if (!(await quota(store, t, u, "mbs", ho ? 300 : 80))) return J(429, { ok: false, error: "Today's limit for screens is used up. It resets at midnight." });
    return startJob(ctx, who, "see", { img: b.img, lines: arr(b.lines, 400), title: S(b.title, 160), app: S(b.src, 60), to: b.to });
  }
  if (a === "mb-msg") {
    const text = S(b.text, 8000); if (text.length < 1) return J(400, { ok: false, error: "Type or paste a message." });
    if (!(await quota(store, t, u, "mbm", ho ? 400 : 120))) return J(429, { ok: false, error: "Today's limit for messages is used up. It resets at midnight." });
    return startJob(ctx, who, "msg", { text, to: b.to, tone: b.tone });
  }
  if (a === "mb-job") { const j = await store.get("mb:j:" + S(b.id, 40).replace(/[^\w]/g, "")); if (!j || uOf(j.who) !== u) return J(404, { ok: false, error: "Not found" }); const dead = j.st === "run" && Date.now() - j.at > 12 * 60e3; return J(200, { ok: true, st: dead ? "err" : j.st, part: j.part || {}, err: dead ? "It took too long — try again." : j.err || "", ms: (j.end || Date.now()) - j.at }); }
  if (a === "mb-x") return J(200, await explainMore(ctx, b));
  if (a === "mb-gl-list") { const G = await glossary(store, who), L = (o, sc) => Object.keys(o).map((z) => Object.assign({ z, sc }, o[z])).sort((x, y) => (y.at || 0) - (x.at || 0)); return J(200, { ok: true, team: L(G.team, "team"), mine: L(G.mine, "mine"), seed: MB_SEED.length, ho }); }
  if (a === "mb-gl-save" || a === "mb-gl-import") {
    const rows = a === "mb-gl-save" ? [b] : arr(b.rows, 3000), team = ho && b.scope !== "mine", k = team ? "mb:gl:team" : "mb:gl:u:" + u, D = (await store.get(k)) || {}; let n = 0; const bad = [];
    for (const r of rows) { const z = normZ(S(r && r.z, 80)), e = S(r && r.e, 160); if (!hasZh(z) || !e || hasZh(e)) { bad.push(S(r && (r.z || r.e), 40)); continue; } D[z] = { e, k: kindOf(r.k || "term"), d: S(r.d, 240), r: risk(r.r), by, at: t }; n++; }
    if (!n) return J(400, { ok: false, error: "Needs the Chinese word and its English meaning" });
    if (Object.keys(D).length > 6000) return J(400, { ok: false, error: "The dictionary is full (6,000 words)" });
    await store.set(k, D); if (a === "mb-gl-save") await tmDrop(store, normZ(S(b.z, 80)));
    return J(200, { ok: true, n, bad: bad.slice(0, 20), scope: team ? "team" : "mine" });
  }
  if (a === "mb-gl-del") { const z = normZ(S(b.z, 80)), team = b.scope === "team"; if (team && !ho) return J(403, { ok: false, error: "Only HO can remove a team word" }); const k = team ? "mb:gl:team" : "mb:gl:u:" + u, D = (await store.get(k)) || {}; delete D[z]; await store.set(k, D); return J(200, { ok: true }); }
  if (a === "mb-h-list") return J(200, { ok: true, items: (await store.get("mb:h:" + u)) || [] });
  if (a === "mb-h-get") { const d = await store.get("mb:d:" + S(b.id, 40).replace(/[^\w]/g, "")); if (!d || d.u !== u) return J(404, { ok: false, error: "Not found — it may have been deleted" }); return J(200, { ok: true, item: d }); }
  if (a === "mb-h-save") {
    const kind = ["screen", "msg", "file", "page"].includes(b.kind) ? b.kind : "screen", H = (await store.get("mb:h:" + u)) || [], id = /^[\w]{8,40}$/.test(String(b.id || "")) && H.some((x) => x.id === b.id) ? b.id : nid();
    const d = { id, u, at: t, kind, title: one(b.title, 140) || "Untitled", data: b.data && typeof b.data === "object" ? b.data : {}, img: GOODIMG(b.img, 1.6e6) ? b.img : "" };
    if (JSON.stringify(d).length > 3.6e6) return J(413, { ok: false, error: "Too big to keep in history" });
    await store.set("mb:d:" + id, d);
    const L = [{ id, at: t, kind, title: d.title, n: Math.max(0, +b.n || 0), via: S(b.via, 20), sub: one(b.sub, 160), thumb: GOODIMG(b.thumb, 24000) ? b.thumb : "" }].concat(H.filter((x) => x.id !== id)); for (const g of L.splice(80)) { try { await store.delete("mb:d:" + g.id); } catch (e) { } }
    await store.set("mb:h:" + u, L); return J(200, { ok: true, id, items: L });
  }
  if (a === "mb-h-del") { const H = (await store.get("mb:h:" + u)) || [], ids = b.all ? H.map((x) => x.id) : [String(b.id || "")]; const mineIds = ids.filter((i) => H.some((x) => x.id === i)); await store.set("mb:h:" + u, H.filter((x) => !mineIds.includes(x.id))); for (const i of mineIds) { try { await store.delete("mb:d:" + i); } catch (e) { } } return J(200, { ok: true }); }
  return J(400, { ok: false, error: "Unknown action" });
}
export async function explainMore(ctx, b) {
  const z = S(b.z, 400), e = S(b.e, 300); if (!z) return { ok: false, error: "Nothing to explain" };
  const r = await textAI(ctx, `You explain one item of a Chinese business app (vivo's vWork DMS, vChat, IMEI Query System or Agile BI) to an Indian manager who cannot read Chinese. ${b.to === "hi" ? "Answer in simple Hindi." : "Simple English."} Only what this kind of item normally does; when you are not sure, say "Probably". Return ONLY JSON: {"does":"what it does or means, 1–2 sentences","when":"when you would use it","example":"a short vivo example","careful":"what could go wrong, or empty"}`,
    "ITEM: " + z + (e ? " (" + e + ")" : "") + "\nSCREEN: " + one(b.title, 160) + "\nOTHER TEXT ON THE SCREEN: " + arr(b.near, 40, (x) => one(x, 40)).join(" · ").slice(0, 1600), { task: "fast", maxTokens: 600, budgetMs: 20000, callMs: 15000, accept: (t) => { const j = jsonOf(t); return !!(j && j.does); } });
  if (!r.ok) return { ok: false, error: r.none ? "AI is not set up yet (🔀 AI Router)." : "The AI is busy — try again in a minute." };
  const j = jsonOf(r.text); return { ok: true, does: S(j.does, 500), when: S(j.when, 400), example: S(j.example, 400), careful: S(j.careful, 400) };
}
