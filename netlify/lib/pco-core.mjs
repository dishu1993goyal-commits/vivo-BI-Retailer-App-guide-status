// 📄 Project one-pagers — fact sheets of the projects and the one-pagers people changed. The same on the web portal and in the app.
// HO shares one set; every state keeps its own set and starts from the fact sheet of HO.
//   pco-list { }                       → { sheets: { pid: sheet }, own: [{ id, … }], docs: { pid: count }, ho }
//   pco-sheet-set { p, sheet, own }    pco-sheet-del { p }
//   pco-doc-list { p } · pco-doc-get { p, id } · pco-doc-set { p, id, name, base, copy, doc } · pco-doc-del { p, id }
//   pco-ai { text, name, sheet }       → { sheet }  a draft of the fact sheet; the person checks and saves it
// Storage: pco:s:<scope> { pid: sheet }   pco:ix:<scope>:<pid> [..]   pco:d:<scope>:<pid>:<id>     scope = ho | st_<state>
import { J, S, one, arr, jsonOf, textAI, quota } from "./ai-help.mjs";
const cid = (v) => String(v || "").replace(/[^\w-]/g, "").slice(0, 60), HOONLY = ["api", "cro"];
const TXT = { n: 80, short: 40, tag: 140, big: 120, sum: 600, why: 400, who: 160, states: 160, now: 240, cta: 120, by: 80, ct: 120, date: 40, ref: 40, note: 200, src: 200, dataT: 100, amt: 40, ic: 8, stage: 12, start: 12, end: 12, th: 12, f: 12, kind: 12, grp: 40 };
const ROWS = { steps: 2, feat: 4, ben: 2, fig: 2, cmp: 3, faq: 2, ms: 3, waves: 2, data: 2 }, LIST = ["need", "do", "dont", "kpi", "next", "who2", "g"];
export function cleanSheet(x) {
  const o = {}; if (!x || typeof x !== "object") return o;
  for (const k in TXT) if (typeof x[k] === "string") o[k] = S(x[k], TXT[k]);
  if (x.prog != null) o.prog = Math.max(0, Math.min(100, Math.round(+x.prog || 0))); if (x.pub != null) o.pub = x.pub ? 1 : 0;
  for (const k in ROWS) if (Array.isArray(x[k])) o[k] = arr(x[k], 16, (r) => (Array.isArray(r) ? r.slice(0, ROWS[k]).map((v) => one(v, 320)) : null)).filter((r) => r.some(Boolean));
  for (const k of LIST) if (Array.isArray(x[k])) o[k] = arr(x[k], 14, (v) => one(v, 240));
  return o;
}
export async function pcoAction(b, ctx) {
  const { store, t, app, rec } = ctx; if (rec.linkOnly) return J(403, { ok: false, error: "Not available on a shared link." });
  const ho = app === "admin", sc = ho ? "ho" : "st_" + String(rec.state || "none").toLowerCase().replace(/[^a-z0-9]+/g, "_"), by = one(rec.fullName || rec.username, 60), pid = cid(b.p), sk = "pco:s:" + sc;
  if (!ho && HOONLY.includes(pid)) return J(403, { ok: false, error: "This project is for HO only." });
  const ixk = `pco:ix:${sc}:${pid}`, dk = (id) => `pco:d:${sc}:${pid}:${cid(id)}`, ix = async () => (await store.get(ixk)) || [];
  if (b.action === "pco-list") {
    const mine = (await store.get(sk)) || {}, base = ho ? {} : (await store.get("pco:s:ho")) || {}, sheets = {};
    Object.keys(base).forEach((k) => { const s = base[k]; if (HOONLY.includes(k) || s.own && !s.pub) return; sheets[k] = Object.assign({}, s, { from: "ho" }); }); Object.keys(mine).forEach((k) => { sheets[k] = mine[k]; });
    const cnt = (await store.get("pco:n:" + sc)) || {}; return J(200, { ok: true, sheets, docs: cnt, ho });
  }
  if (b.action === "pco-sheet-set") {
    if (!pid) return J(400, { ok: false, error: "No project chosen" }); const all = (await store.get(sk)) || {}, s = cleanSheet(b.sheet); if (b.own || (all[pid] || {}).own) { s.own = 1; if (!s.n) return J(400, { ok: false, error: "Type the name of the project" }); }
    if (!all[pid] && Object.keys(all).length >= 150) return J(400, { ok: false, error: "150 fact sheets are saved already. Delete one that you don't need." });
    s.at = t; s.by = s.by || undefined; s.editor = by; all[pid] = s; await store.set(sk, all); return J(200, { ok: true, sheet: s });
  }
  if (b.action === "pco-sheet-del") {
    const all = (await store.get(sk)) || {}, was = all[pid]; delete all[pid]; await store.set(sk, all);
    if (was && was.own) { for (const d of await ix()) { try { await store.delete(dk(d.id)); } catch (e) { } } await store.delete(ixk); const c = (await store.get("pco:n:" + sc)) || {}; delete c[pid]; await store.set("pco:n:" + sc, c); }
    return J(200, { ok: true });
  }
  const count = async (L) => { const c = (await store.get("pco:n:" + sc)) || {}; if (L.length) c[pid] = L.length; else delete c[pid]; await store.set("pco:n:" + sc, c); };
  if (b.action === "pco-doc-list") return J(200, { ok: true, docs: await ix() });
  if (b.action === "pco-doc-get") { const d = await store.get(dk(b.id)); return d ? J(200, { ok: true, doc: d }) : J(404, { ok: false, error: "This version is not there any more" }); }
  if (b.action === "pco-doc-set") {
    const id = cid(b.id), d = b.doc; if (!pid || !id || !d || typeof d !== "object" || !Array.isArray(d.el) || d.el.length > 500 || !(+d.w >= 200 && +d.w <= 4200 && +d.h >= 200 && +d.h <= 4200)) return J(400, { ok: false, error: "No one-pager to save" });
    if (JSON.stringify(d).length > 3_400_000) return J(413, { ok: false, error: "The pictures in this one-pager are too large together. Remove one or use a smaller one." });
    await store.set(dk(id), d); const L = (await ix()).filter((x) => x.id !== id); L.unshift({ id, n: one(b.name, 80), base: cid(b.base), copy: b.copy ? 1 : undefined, at: t, by, w: Math.round(+d.w), h: Math.round(+d.h) });
    for (const x of L.splice(90)) { try { await store.delete(dk(x.id)); } catch (e) { } } await store.set(ixk, L); await count(L); return J(200, { ok: true, docs: L });
  }
  if (b.action === "pco-doc-del") { const L = (await ix()).filter((x) => x.id !== cid(b.id)); try { await store.delete(dk(b.id)); } catch (e) { } await store.set(ixk, L); await count(L); return J(200, { ok: true, docs: L }); }
  if (b.action === "pco-ai") {
    const text = S(b.text, 24000); if (text.length < 30) return J(400, { ok: false, error: "Paste a text about the project first (a few sentences or a document)." });
    if (!(await quota(store, t, app + ":" + ctx.key, "pco:ai", 60))) return J(429, { ok: false, error: "60 AI drafts today. Please continue tomorrow, or fill in the sheet by hand." });
    const sys = `You fill in a fact sheet about a project of vivo India's Business Innovation team. Use ONLY facts from the text. Never invent numbers, dates, names, partners or promises: leave a field out if the text doesn't say it. Plain, short English that a store owner understands. No slogans, no buzzwords.
Answer with one JSON object, fields (all optional except n):
n name (max 40 letters) · short (max 24) · tag one-line promise (max 60) · big headline of 2 short lines separated by \\n (max 46 letters together) · sum 2 sentences · why the problem today, 1-2 sentences · who for whom · states where · now status in one sentence · stage one of upcoming|pilot|live|done|idea · start, end as YYYY-MM · prog percent number · cta call to action (max 45) · kind one of offer|app|process|service|platform|program
steps [["title max 28","detail max 60"]] 3-6 · feat [["icon","title max 28","detail max 60"]] 3-9, icon one of cap id brief build pct rupee gift calc wallet cal bell chat mail doc clip cam qr pin truck star target trophy book bulb robot spark gear eye trend list key globe head shield lock check find layers phone store clock chart link box tag users · ben [["who","benefit"]] 2-4 · fig [["figure","label"]] · cmp [["topic","until now","new"]] 3-6 · faq [["question","answer"]] 2-4 · ms phases [["Jan 2027","Mar 2027","phase"]] · need [..] · do [..] · dont ["Don't …"] · kpi [..] · next [..]`;
    const r = await textAI(ctx, sys, (b.name ? "Project: " + one(b.name, 80) + "\n\n" : "") + "TEXT:\n" + text, { maxTokens: 3500, accept: (x) => { const o = jsonOf(x); return !!(o && typeof o === "object" && (o.n || o.sum || o.steps)); } });
    if (!r.ok) return J(502, { ok: false, error: r.none ? "No AI key is set up yet (All tools → AI Router). You can fill in the sheet by hand." : "The AI didn't answer. Please try again, or fill in the sheet by hand." });
    const o = cleanSheet(jsonOf(r.text)); if (o.stage && !["upcoming", "prep", "pilot", "live", "done", "risk", "idea"].includes(o.stage)) delete o.stage; ["start", "end"].forEach((k) => { if (o[k] && !/^20\d\d-(0[1-9]|1[0-2])$/.test(o[k])) delete o[k]; }); delete o.th; delete o.f; delete o.g; delete o.by;
    // figures the text doesn't contain are taken out again: a sentence, a row or a list entry with such a figure goes
    const nums = (v) => (String(v).replace(/(\d),(?=\d)/g, "$1").match(/\d+(?:\.\d+)?/g) || []).map((x) => String(+x)), WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, twenty: 20, thirty: 30, fifty: 50, hundred: 100 };
    const known = new Set(nums(text + " " + one(b.name, 80)).concat(Object.keys(WORDS).filter((w) => new RegExp("\\b" + w + "\\b", "i").test(text)).map((w) => String(WORDS[w])))), has = (v) => nums(v).every((n) => known.has(n)); let cut = 0;
    for (const k of ["tag", "big", "sum", "why", "who", "states", "now", "cta", "note"]) if (o[k] && !has(o[k])) { cut++; o[k] = o[k].split(/(?<=[.!?])\s+/).filter(has).join(" "); if (!o[k]) delete o[k]; }
    for (const k in ROWS) if (o[k]) { const n = o[k].length; o[k] = o[k].filter((x) => x.every(has)); cut += n - o[k].length; if (!o[k].length) delete o[k]; }
    for (const k of LIST) if (o[k]) { const n = o[k].length; o[k] = o[k].filter(has); cut += n - o[k].length; if (!o[k].length) delete o[k]; }
    if (o.prog != null && !known.has(String(o.prog))) { delete o.prog; cut++; } ["start", "end"].forEach((k) => { if (o[k] && !known.has(o[k].slice(0, 4))) { delete o[k]; cut++; } });
    return J(200, { ok: true, sheet: o, cut, model: r.model || "" });
  }
  return J(400, { ok: false, error: "Unknown action" });
}
