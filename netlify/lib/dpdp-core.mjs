// 🛡️ DPDP kit — server part. One set of records for vivo HO and one for every state company; HO sees all, a state only its own.
//   dpd-get { e }                      → { e, me, parts: { p, reg, ans, plan, ven, req, inc, trn, scan, doc } }
//   dpd-put { e, part, id, item }      one entry, item null = delete           dpd-many { e, part, items: { id: item } }  up to 300 at once
//   dpd-all { }                        HO: figures of all companies            dpd-share { part, ids, to }  HO gives entries to the states; nothing there is overwritten
//   dpd-doc-get / dpd-doc-set { e, id, l, text }  own version of a paper       dpd-log { e }
//   dpd-ask { q, src } · dpd-tr { text, lang } · dpd-draft { text }            AI: answer from the given pieces, translate a paper, draft a register entry
// Storage: dpd:e:<company>:<part> { id: entry } · dpd:d:<company>:<paper> { en, hi, … } · dpd:l:<company> [log]      company = ho | st_<state>
// Names and contacts of requests are taken out one year after they were closed.
import { J, S, one, arr, istDay, jsonOf, textAI, quota, pmap } from "./ai-help.mjs";
export const STATES = ["Bihar", "Chhattisgarh", "Delhi", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu & Kashmir", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh", "MHA", "MHM", "MHN", "MHP", "North East", "Odisha", "Punjab", "Rajasthan", "Tamil Nadu", "Telangana", "Uttar Pradesh", "Uttarakhand", "West Bengal"];
const MAX = { p: 1, reg: 400, ans: 120, plan: 400, ven: 400, req: 3000, inc: 400, trn: 4000, scan: 60 }, PARTS = Object.keys(MAX);
const slug = (s) => "st_" + String(s || "none").toLowerCase().replace(/[^a-z0-9]+/g, "_"), cid = (v) => String(v || "").replace(/[^\w-]/g, "").slice(0, 60), key = (e, part) => `dpd:e:${e}:${part}`;
export const entOf = (e) => (e === "ho" || !e ? "ho" : slug(e));
const DAY = /^20\d\d-(0[1-9]|1[0-2])-([0-2]\d|3[01])$/, day = (v) => (DAY.test(String(v || "")) ? String(v) : ""), num = (v, a, b) => { const n = Number(v); return Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : undefined; }, pick = (v, L, d) => (L.includes(v) ? v : d);
const codes = (v) => arr(v, 40, (x) => String(x || "").replace(/[^a-z]/g, "").slice(0, 6));
// every part has a fixed list of fields; everything else is dropped
const CLEAN = {
  p: (x) => ({ legal: one(x.legal, 140), short: one(x.short, 40), addr: one(x.addr, 240), person: one(x.person, 80), fn: one(x.fn, 80), mail: one(x.mail, 120), phone: one(x.phone, 40), days: num(x.days, 1, 90) || 30, web: one(x.web, 160), store: one(x.store, 100), verts: arr(x.verts, 10, (v) => cid(v).slice(0, 4)), lang: one(x.lang, 30), reqLink: one(x.reqLink, 200) }),
  reg: (x) => (one(x.n, 100) ? { n: one(x.n, 100), v: cid(x.v).slice(0, 4), who: pick(x.who, ["ho", "st", "both"], "both"), p: one(x.p, 120), d: codes(x.d), why: one(x.why, 240), b: pick(x.b, ["con", "vol", "emp", "law", "med", "mix"], "vol"), keep: one(x.keep, 200), kw: one(x.kw, 160), to: one(x.to, 240), risk: num(x.risk, 1, 3) || 1, tip: one(x.tip, 240), own: one(x.own, 80), sys: one(x.sys, 160), loc: one(x.loc, 80), ok: x.ok ? 1 : 0, okAt: day(x.okAt), nt: pick(x.nt, ["yes", "no", "part"], ""), src: cid(x.src).slice(0, 20), note: S(x.note, 600) } : null),
  ans: (x) => (["y", "p", "n", "x"].includes(x.a) ? { a: x.a, n: S(x.n, 500) } : null),
  plan: (x) => ({ st: pick(x.st, ["open", "do", "done", "skip"], "open"), due: day(x.due), own: one(x.own, 80), n: S(x.n, 500), t: one(x.t, 120), how: one(x.how, 300), ph: cid(x.ph).slice(0, 3), c: x.c ? 1 : 0, done: day(x.done) }),
  ven: (x) => (one(x.n, 100) ? { n: one(x.n, 100), k: num(x.k, 0, 40), role: pick(x.role, ["own", "proc", "both"], "proc"), d: codes(x.d), con: pick(x.con, ["yes", "sent", "no"], "no"), conD: day(x.conD), loc: one(x.loc, 80), sub: one(x.sub, 200), ct: one(x.ct, 160), chk: day(x.chk), br: num(x.br, 0, 720), note: S(x.note, 600) } : null),
  req: (x, t) => ({ typ: pick(x.typ, ["acc", "cor", "del", "wit", "nom", "gri", "oth"], "oth"), nm: one(x.nm, 100), ct: one(x.ct, 160), ch: one(x.ch, 40), d: day(x.d) || istDay(t), due: day(x.due), what: S(x.what, 2000), st: pick(x.st, ["new", "chk", "work", "done", "no"], "new"), own: one(x.own, 80), child: x.child ? 1 : 0, ans: S(x.ans, 4000), done: day(x.done), why: one(x.why, 300), src: one(x.src, 60), h: arr(x.h, 40, (r) => (r && r.w ? { at: num(r.at, 0, 4e12) || t, w: one(r.w, 160), by: one(r.by, 60) } : null)), gone: x.gone ? 1 : 0 }),
  inc: (x, t) => (one(x.t, 140) ? { t: one(x.t, 140), day: day(x.day), known: num(x.known, 1.6e12, 4e12) || t, kind: one(x.kind, 40), what: S(x.what, 1500), where: one(x.where, 160), num: num(x.num, 0, 2e9), d: codes(x.d), cyber: x.cyber ? 1 : 0, sev: num(x.sev, 1, 3) || 1, risk: S(x.risk, 800), do: S(x.do, 1500), tip: S(x.tip, 800), cause: S(x.cause, 1500), next: S(x.next, 1500), told: S(x.told, 500), lead: one(x.lead, 80), st: pick(x.st, ["open", "closed"], "open"), test: x.test ? 1 : 0, s: Object.fromEntries(Object.entries(x.s && typeof x.s === "object" ? x.s : {}).slice(0, 14).map(([k, v]) => [cid(k).slice(0, 8), v && v.at ? { at: num(v.at, 1.6e12, 4e12) || t, by: one(v.by, 60), n: one(v.n, 200) } : null]).filter((r) => r[1])) } : null),
  trn: (x, t) => (one(x.nm, 80) ? { nm: one(x.nm, 80), role: cid(x.role).slice(0, 6), sc: num(x.sc, 0, 100), day: day(x.day) || istDay(t), le: arr(x.le, 20, (v) => cid(v).slice(0, 6)), via: pick(x.via, ["quiz", "list", "link"], "list") } : null),
  scan: (x, t) => ({ at: num(x.at, 1.6e12, 4e12) || t, files: num(x.files, 0, 1e6) || 0, hit: num(x.hit, 0, 1e6) || 0, high: num(x.high, 0, 1e6) || 0, ty: Object.fromEntries(Object.entries(x.ty && typeof x.ty === "object" ? x.ty : {}).slice(0, 40).map(([k, v]) => [cid(k).slice(0, 6), num(v, 0, 1e9) || 0])), dept: one(x.dept, 60) }),
};
const NAME = { p: "Company profile", reg: "Register", ans: "Gap check", plan: "Plan", ven: "Partner", req: "Request", inc: "Breach", trn: "Training", scan: "File scan", doc: "Paper" };
const title = (part, id, x) => (part === "reg" || part === "ven" ? x.n : part === "inc" ? x.t : part === "plan" ? id + " → " + x.st : part === "ans" ? id + " → " + { y: "yes", p: "partly", n: "no", x: "not needed" }[x.a] : part === "req" ? id + " → " + x.st : part === "trn" ? x.nm : part === "scan" ? x.files + " files" : id) || id;
async function log(store, t, e, by, rows) { const k = "dpd:l:" + e, L = (await store.get(k)) || []; rows.forEach((r) => L.push(Object.assign({ at: t, by }, r))); await store.set(k, L.slice(-900)); }
// a request that arrives over a public page (info link)
export async function dpdIncoming(store, t, e, x) {
  const k = key(e, "req"), R = (await store.get(k)) || {}, P = (await store.get(key(e, "p"))) || {}, p = P._ || {}, id = "R" + istDay(t).slice(2).replace(/-/g, "") + "-" + (Object.keys(R).filter((i) => i.startsWith("R" + istDay(t).slice(2).replace(/-/g, ""))).length + 1);
  if (Object.keys(R).length >= MAX.req) return null; R[id] = Object.assign(CLEAN.req(Object.assign({}, x, { d: istDay(t), due: istDay(t + (p.days || 30) * 864e5), st: "new", h: [{ at: t, w: "Came in over the public page", by: "" }] }), t), { at: t, by: "Public page" });
  await store.set(k, R); await log(store, t, e, "Public page", [{ p: "req", id, w: "New request" }]); return { id, due: R[id].due };
}
// somebody read the rules over a training link and confirmed them
export async function dpdTrained(store, t, e, x) { const k = key(e, "trn"), R = (await store.get(k)) || {}, c = CLEAN.trn({ nm: x.nm, role: x.role, via: "link", sc: 0, le: [] }, t); if (!c || Object.keys(R).length >= MAX.trn) return; R["l" + t.toString(36) + Math.random().toString(36).slice(2, 5)] = Object.assign(c, { at: t, upd: t, by: "Training link" }); await store.set(k, R); }
// daily: requests that were closed a year ago lose their name and contact, also if nobody opens the kit
export async function dpdPurge(store, t) { const lim = istDay(t - 365 * 864e5); for (const k of await store.list("dpd:e:")) { if (!k.endsWith(":req")) continue; const R = (await store.get(k)) || {}; let ch = 0; Object.values(R).forEach((r) => { if ((r.st === "done" || r.st === "no") && r.done && r.done < lim && !r.gone) { r.nm = ""; r.ct = ""; r.what = ""; r.ans = ""; r.gone = 1; ch = 1; } }); if (ch) await store.set(k, R); } }
// what needs attention today: requests close to their date, open breaches, late tasks → number on the tool
export async function dpdDue(store, t, e) {
  const [R, I, P] = await Promise.all(["req", "inc", "plan"].map((p) => store.get(key(e, p)))), d3 = istDay(t + 3 * 864e5), today = istDay(t); let n = 0;
  Object.values(R || {}).forEach((r) => { if (r.st !== "done" && r.st !== "no" && (r.st === "new" || r.due <= d3)) n++; }); Object.values(I || {}).forEach((r) => { if (r.st === "open" && !r.test) n++; }); Object.values(P || {}).forEach((r) => { if ((r.st === "open" || r.st === "do") && r.due && r.due < today) n++; }); return n;
}
export async function dpdpAction(b, ctx) {
  const { store, t, app, rec } = ctx; if (rec.linkOnly) return J(403, { ok: false, error: "Not available on a shared link." });
  const ho = app === "admin", mine = ho ? "ho" : slug(rec.state), e = ho ? entOf(b.e) : mine, by = one(rec.fullName || rec.username, 60), a = b.action, who = app + ":" + ctx.key;
  if (ho && e !== "ho" && !STATES.some((s) => slug(s) === e)) return J(400, { ok: false, error: "This company is not known" });
  if (!ho && b.e && entOf(b.e) !== mine) return J(403, { ok: false, error: "You can open only your own state company." });
  if (!ho && !rec.state) return J(400, { ok: false, error: "Your login has no state yet. HO can add it under Teams and users." });

  if (a === "dpd-get") {
    const got = await Promise.all(PARTS.map((p) => store.get(key(e, p)))), parts = {}; PARTS.forEach((p, i) => { parts[p] = got[i] || {}; }); parts.doc = (await store.get(key(e, "doc"))) || {};
    // one year after a request was closed its name and contact go; the entry stays as proof
    let ch = 0; const lim = istDay(t - 365 * 864e5); Object.values(parts.req).forEach((r) => { if ((r.st === "done" || r.st === "no") && r.done && r.done < lim && !r.gone) { r.nm = ""; r.ct = ""; r.what = ""; r.ans = ""; r.gone = 1; ch = 1; } }); if (ch) await store.set(key(e, "req"), parts.req);
    return J(200, { ok: true, e, ho, state: rec.state || "", me: { n: by, k: ctx.key }, at: t, parts });
  }
  const put = async (part, items) => {
    if (!CLEAN[part]) return { err: "Unknown part" }; const k = key(e, part), all = (await store.get(k)) || {}, rows = [], out = {};
    for (const id0 of Object.keys(items || {}).slice(0, 300)) {
      const id = part === "p" ? "_" : cid(id0), x = items[id0]; if (!id) continue; if (x === null) { if (all[id]) { rows.push({ p: part, id, w: "Deleted: " + one(title(part, id, all[id]), 100) }); delete all[id]; } out[id] = null; continue; }
      const c = CLEAN[part](x && typeof x === "object" ? x : {}, t); if (!c) return { err: part === "ans" ? "No answer chosen" : "Type a name first" }; if (!all[id] && Object.keys(all).length >= MAX[part]) return { err: "This list is full (" + MAX[part] + " entries)." };
      const was = all[id]; all[id] = Object.assign(c, { at: was && was.at || t, upd: t, by }); out[id] = all[id]; rows.push({ p: part, id, w: (was ? "Changed: " : "Added: ") + one(title(part, id, c), 100) });
    }
    await store.set(k, all); if (rows.length > 12) await log(store, t, e, by, [{ p: part, id: "", w: rows.length + " entries changed" }]); else await log(store, t, e, by, rows); return { out };
  };
  if (a === "dpd-put") { const r = await put(b.part, { [b.part === "p" ? "_" : b.id]: b.item === undefined ? null : b.item }); return r.err ? J(400, { ok: false, error: r.err }) : J(200, { ok: true, items: r.out }); }
  if (a === "dpd-many") { const r = await put(b.part, b.items); return r.err ? J(400, { ok: false, error: r.err }) : J(200, { ok: true, items: r.out }); }
  if (a === "dpd-log") return J(200, { ok: true, rows: ((await store.get("dpd:l:" + e)) || []).slice(-400).reverse() });

  // ---- papers: own versions
  if (a === "dpd-doc-get") return J(200, { ok: true, doc: (await store.get(`dpd:d:${e}:${cid(b.id)}`)) || {} });
  if (a === "dpd-doc-set") {
    const id = cid(b.id), l = cid(b.l).slice(0, 20) || "en"; if (!id) return J(400, { ok: false, error: "No paper chosen" }); const k = `dpd:d:${e}:${id}`, D = (await store.get(k)) || {}, ix = (await store.get(key(e, "doc"))) || {};
    if (!ix[id] && Object.keys(ix).length >= 200) return J(400, { ok: false, error: "200 own papers are saved already." }); if (b.text === null) delete D[l]; else { const x = String(b.text || "").replace(/\r/g, "").slice(0, 40000); if (x.trim().length < 10) return J(400, { ok: false, error: "The paper is empty" }); D[l] = x; } if (b.n) D.n = one(b.n, 100);
    const L = Object.keys(D).filter((x) => x !== "n"); if (L.length) { await store.set(k, D); ix[id] = { l: L, n: D.n || "", at: t, by }; } else { await store.delete(k); delete ix[id]; } await store.set(key(e, "doc"), ix); await log(store, t, e, by, [{ p: "doc", id, w: (b.text === null ? "Back to the standard: " : "Changed: ") + one(b.title || id, 80) + " (" + l + ")" }]); return J(200, { ok: true, doc: ix[id] || null });
  }

  // ---- HO: all companies, and giving entries to the states
  if (a === "dpd-all") {
    if (!ho) return J(403, { ok: false, error: "Only HO sees all companies." });
    const ents = [["ho", "vivo HO"]].concat(STATES.map((s) => [slug(s), s])), have = store.list ? new Set(await store.list("dpd:e:")) : null, today = istDay(t);
    const L = await pmap(ents, 8, async ([id, n]) => {
      const g = async (p) => (have && !have.has(key(id, p)) ? null : (await store.get(key(id, p))) || null), [P, A, PL, R, V, Q, I, T, SC, D] = await Promise.all(["p", "ans", "plan", "reg", "ven", "req", "inc", "trn", "scan", "doc"].map(g)), v = (o) => Object.values(o || {}); const p = (P || {})._ || {};
      const open = v(Q).filter((r) => r.st !== "done" && r.st !== "no"); let last = 0; [P, A, PL, R, V, Q, I, T, SC].forEach((o) => v(o).forEach((x) => { if (!String(x.by || "").startsWith("HO: ")) last = Math.max(last, x.upd || x.at || 0); }));
      return { e: id, n, person: p.person || "", phone: p.phone || "", mail: p.mail || "", legal: p.legal || "", ans: Object.fromEntries(Object.entries(A || {}).map(([k, x]) => [k, x.a])), plan: Object.fromEntries(Object.entries(PL || {}).map(([k, x]) => [k, [x.st, x.due, x.c ? 1 : 0]])), reg: v(R).length, regOk: v(R).filter((r) => r.ok).length, regHi: v(R).filter((r) => r.risk > 2).length, ven: v(V).length, venNo: v(V).filter((r) => r.role !== "own" && r.con !== "yes").length, reqOpen: open.length, reqLate: open.filter((r) => r.due && r.due < today).length, reqAll: v(Q).length, incOpen: v(I).filter((r) => r.st === "open" && !r.test).length, incAll: v(I).filter((r) => !r.test).length, drill: v(I).filter((r) => r.test).length, trn: v(T).length, trnOk: v(T).filter((r) => (r.sc || 0) >= 80).length, doc: Object.keys(D || {}).length, scan: v(SC).reduce((s, r) => s + (r.files || 0), 0), last };
    });
    return J(200, { ok: true, all: L, at: t });
  }
  if (a === "dpd-share") {
    if (!ho) return J(403, { ok: false, error: "Only HO can give entries to the states." }); const part = b.part, ids = arr(b.ids, 300, cid), to = arr(b.to, 24, (s) => (STATES.includes(s) ? s : null)); if (!["reg", "plan", "ven", "doc"].includes(part) || !ids.length || !to.length) return J(400, { ok: false, error: "Choose what to give and to which states" });
    const src = (await store.get(key("ho", part))) || {}, texts = {}; if (part === "doc") for (const id of ids) texts[id] = await store.get(`dpd:d:ho:${id}`); let n = 0;
    await pmap(to, 6, async (s) => {
      const en = slug(s), k = key(en, part), all = (await store.get(k)) || {}; let c = 0;
      for (const id of ids) { const x = part === "reg" && !src[id] && b.items && b.items[id] ? CLEAN.reg(b.items[id], t) : part === "plan" && !src[id] && b.items && b.items[id] ? CLEAN.plan(b.items[id], t) : src[id]; if (!x || all[id] || Object.keys(all).length >= (MAX[part] || 200)) continue; if (part === "doc") { if (!texts[id]) continue; await store.set(`dpd:d:${en}:${id}`, texts[id]); } all[id] = Object.assign({}, x, { at: t, upd: t, by: "HO: " + by }, part === "reg" ? { ok: 0, okAt: "" } : part === "plan" ? { st: "open", done: "" } : {}); c++; }
      if (c) { n += c; await store.set(k, all); await log(store, t, en, "HO: " + by, [{ p: part, id: "", w: c + " entries from HO" }]); }
    });
    return J(200, { ok: true, n, states: to.length });
  }

  // ---- AI helpers; the answers are marked as drafts on the page
  const none = "No AI key is set up yet (All tools → AI Router).";
  if (a === "dpd-ask") {
    const q = one(b.q, 600), src = arr(b.src, 12, (x) => (x && x.x ? { t: one(x.t, 90), x: S(x.x, 900), s: one(x.s, 90) } : null)); if (q.length < 3) return J(400, { ok: false, error: "Type a question" }); if (!src.length) return J(200, { ok: true, a: "", none: 1 }); if (!(await quota(store, t, who, "dpd:ask", 120))) return J(429, { ok: false, error: "120 questions today. Please continue tomorrow." });
    const r = await textAI(ctx, `You answer questions of the staff of vivo India about the Digital Personal Data Protection Act 2023 and the DPDP Rules 2025. Use ONLY the numbered pieces. If they don't answer the question, say which part is missing and that the legal team has to look at it. Never invent sections, dates, amounts or cases. Plain, short English: first the answer in one or two sentences, then at most 4 short points on what to do. Put the number of the piece behind each statement, like [2]. Don't call it legal advice. No headings.${b.hi ? " Answer in simple Hindi (Devanagari)." : ""}`, "PIECES:\n" + src.map((x, i) => `[${i + 1}] ${x.t} (${x.s}): ${x.x}`).join("\n") + "\n\nQUESTION: " + q, { json: false, maxTokens: 900, task: "fast" });
    return r.ok ? J(200, { ok: true, a: S(r.text, 4000), model: r.model || "" }) : J(200, { ok: true, a: "", err: r.none ? none : "The AI didn't answer." });
  }
  if (a === "dpd-tr") {
    const text = S(b.text, 14000), lang = one(b.lang, 30); if (text.length < 10 || !lang) return J(400, { ok: false, error: "Nothing to translate" }); if (!(await quota(store, t, who, "dpd:tr", 60))) return J(429, { ok: false, error: "60 translations today. Please continue tomorrow." });
    const marks = (x) => (x.match(/\{\w+\}/g) || []).sort().join(), r = await textAI(ctx, `Translate a data protection paper of an Indian company into ${lang}, in the normal script of this language. Simple everyday words that a shop customer understands. Keep EVERY line and its marks exactly: "# ", "## ", "- ", "1. ", "|" of tables, "**", "☐", "[____]" and everything in curly brackets like {legal}. Keep names, email addresses, numbers, dpbi.gov.in, IMEI, GST, PAN, SMS, WhatsApp. Leave nothing out and add nothing. Output only the translation.`, text, { json: false, maxTokens: 8000, task: "translate", budgetMs: 25000, callMs: 24000, accept: (x) => x.length > text.length * 0.4 });
    if (!r.ok) return J(502, { ok: false, error: r.none ? none : "The AI didn't answer. Please try again." }); const out = r.text.replace(/^```\w*\n?|```\s*$/g, "").trim(); return J(200, { ok: true, text: out, same: marks(out) === marks(text), model: r.model || "" });
  }
  if (a === "dpd-draft") {
    const text = S(b.text, 8000); if (text.length < 15) return J(400, { ok: false, error: "Describe the process in one or two sentences" }); if (!(await quota(store, t, who, "dpd:dr", 80))) return J(429, { ok: false, error: "80 drafts today. Please continue tomorrow." });
    const r = await textAI(ctx, `You draft one entry for the list of processing activities of vivo India (phones, retailers, promoters, service centres) under the DPDP Act 2023. Input: a process in somebody's own words. Use only what is said; where something important is not said, write your suggestion and list it in "ask" as a question.
Answer with one JSON object: n name of the process (max 60 letters) · v one of ret, cus, ser, hr, fld, fin, it (retail and stores, marketing and customers, service centres, HR and promoters, field and BI, finance legal office, IT and platforms) · who decides: ho, st or both · p persons · d list of data codes from: ${S(b.types, 1600)} · why purpose, one short sentence · b legal reason: con (consent), vol (person gave it for exactly this purpose, s. 7(a)), emp (employment, s. 7(i)), law (duty by law), mix · keep how long · kw why so long · to receivers · risk 1 to 3 · tip the most important thing to watch, one sentence · ask up to 4 questions that are still open. Plain, short English.`, text, { maxTokens: 1200, accept: (x) => { const o = jsonOf(x); return !!(o && o.n); } });
    if (!r.ok) return J(502, { ok: false, error: r.none ? none : "The AI didn't answer. You can fill in the entry by hand." }); const o = jsonOf(r.text), c = CLEAN.reg(o, t); return c ? J(200, { ok: true, item: c, ask: arr(o.ask, 4, (x) => one(x, 200)), model: r.model || "" }) : J(502, { ok: false, error: "The AI answer was not usable. Please try again." });
  }
  return J(400, { ok: false, error: "Unknown action" });
}
