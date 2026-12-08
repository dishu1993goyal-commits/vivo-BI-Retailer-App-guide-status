// 🔎 BI AI Search — a search engine over every screen the AI helpers have read (vWork panel, vChat / phone-app bubble,
// websites added in 🌐 Apps & websites, Agile BI, saved data, formulas, workflows), and AI answers built from those records.
// History (vai:h) keeps only the last 80 answers; this archive keeps much more, in month chunks:
//   vai:x:<app>:<key>:<YYYY-MM>   [ doc ]   newest first, ≤ 600 a month   doc = { id, at, src, app, where, url, q, a, heads, text }
//   vai:xs:<id>                   { text, tables }   the screen behind a doc (≤ 12k chars text, ≤ 2 tables × 400 rows)
//   vai:xm:<app>:<key>            { months: ["2026-12", …], filled: 1 }
const J = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const s = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n);
const mon = (t) => new Date(t + 19800000).toISOString().slice(0, 7);
const ist = (t) => new Date(t + 19800000).toISOString().slice(0, 16).replace("T", " ");
const PER_MONTH = 600;

/** what a record is: where it came from, in words the person uses */
export function srcOf(item, page) {
  const u = String((item && item.url) || (page && page.url) || ""), app = page && page.app && page.app.name, src = item && item.src;
  if (src === "abi") return { src: "Agile BI", app: "Agile BI" };
  if (src === "askbi") return { src: "Ask BI", app: "Ask BI" };
  if (src === "flow") return { src: "Workflow", app: "Workflow" };
  if (app) return /vchat/i.test(app) ? { src: "vChat", app: "vChat" } : { src: "Phone app", app: s(app, 40) };
  if (src === "paste") return { src: /vchat/i.test((item && item.title) || "") ? "vChat" : "Pasted / file", app: /vchat/i.test((item && item.title) || "") ? "vChat" : "Pasted / file" };
  let h = ""; try { h = new URL(u).hostname; } catch (e) { }
  if (!h || /(^|\.)vivo\.(xyz|com|in|com\.cn)$/.test(h)) return /imei|imq/i.test(u + " " + ((item && item.title) || "")) ? { src: "IMEI Query", app: "IMEI Query" } : { src: "vWork", app: "vWork" };
  return { src: "Website", app: h.replace(/^www\./, "") };
}
function tableText(T, rows) { return T ? (T.name ? T.name + ": " : "") + (T.head || []).join(" | ") + "\n" + (T.rows || []).slice(0, rows).map((r) => (r || []).join(" | ")).join("\n") : ""; }

/** add one read screen + its answer to the archive (called wherever an answer is kept in History) */
export async function archiveAdd(store, who, item, page, extra) {
  try {
    if (!item || !item.id) return;
    const t = item.at || Date.now(), so = Object.assign(srcOf(item, page), extra || {}), P = Object.assign({}, page || {}), T = (P.tables || []).filter((x) => x && x.head);
    P.text = String(P.text || "").replace(/^THIS SCREEN IS FROM:[^\n]*\n(WHAT THE USER SAYS ABOUT THIS APP:[^\n]*\n)?\n?/, "");   // our own note to the AI, not the screen
    const heads = T.slice(0, 3).map((x) => (x.head || []).join(", ")).join(" · ");
    const text = (String(P.text || "").slice(0, 1800) + "\n" + T.slice(0, 2).map((x) => tableText(x, 25)).join("\n")).slice(0, 4000);
    const doc = { id: item.id, at: t, src: so.src, app: so.app, where: s(item.crumbs || item.title, 160), title: s(item.title, 160), url: s(item.url || P.url, 300), q: s(item.q, 300), a: s(String(item.a || "").replace(/[#*|>_`]/g, " "), 900), heads: s(heads, 600), rows: T.reduce((a, x) => a + (x.rows || []).length, 0), text };
    const k = `vai:x:${who.app}:${who.key}:${mon(t)}`, L = (await store.get(k)) || [];
    if (L.some((d) => d.id === doc.id)) return;
    L.unshift(doc); L.splice(PER_MONTH); await store.set(k, L);
    await store.set("vai:xs:" + doc.id, { text: String(P.text || "").slice(0, 12000), tables: T.slice(0, 2).map((x) => ({ name: s(x.name, 80), head: (x.head || []).slice(0, 30), rows: (x.rows || []).slice(0, 400) })) });
    const mk = `vai:xm:${who.app}:${who.key}`, M = (await store.get(mk)) || { months: [] };
    if (!M.months.includes(mon(t))) { M.months.push(mon(t)); M.months.sort().reverse(); await store.set(mk, M); }
  } catch (e) { }
}
/** first use: put the answers already in History into the archive */
async function backfill(store, who) {
  const mk = `vai:xm:${who.app}:${who.key}`, M = (await store.get(mk)) || { months: [] };
  if (M.filled) return;
  const H = (await store.get(`vai:h:${who.app}:${who.key}`)) || [];
  for (const h of H.slice().reverse()) { const d = (await store.get("vai:s:" + h.id)) || {}; await archiveAdd(store, who, h, { url: h.url, text: d.text || "", tables: d.tables || [] }); }
  const M2 = (await store.get(mk)) || { months: [] }; M2.filled = 1; await store.set(mk, M2);
}
async function allDocs(store, who, months) {
  const M = (await store.get(`vai:xm:${who.app}:${who.key}`)) || { months: [] }, out = [];
  for (const m of M.months.slice(0, months)) out.push(...((await store.get(`vai:x:${who.app}:${who.key}:${m}`)) || []));
  return out;
}

// ---- ranking: words (English / Hindi / numbers, IMEI-style codes) with field weights, rarer words count more, newer a little more
const STOP = new Set("the a an and or of to in on for is are was were be by with at from this that these those what which who how many much show me give list all my our i we it as do did does about please tell कितने क्या है के की का में और".split(" "));
function words(q) { return String(q || "").toLowerCase().replace(/[^\p{L}\p{N}\s.-]/gu, " ").split(/\s+/).map((w) => w.replace(/^[.-]+|[.-]+$/g, "")).filter((w) => w.length > 1 && !STOP.has(w)); }
function search(docs, q, f) {
  const W = [...new Set(words(q))], now = Date.now();
  let D = docs.filter((d) => (!f.src || d.src === f.src || d.app === f.src) && (!f.from || d.at >= f.from) && (!f.to || d.at <= f.to + 864e5));
  if (!W.length) return D.slice(0, f.n || 30).map((d) => ({ d, score: 0 }));
  const F = [["where", 3], ["title", 3], ["app", 2.5], ["q", 2.5], ["heads", 2], ["a", 1.5], ["text", 1]];
  const lc = D.map((d) => F.map(([k]) => String(d[k] || "").toLowerCase()));
  const df = W.map((w) => lc.filter((x) => x.some((v) => v.includes(w))).length), N = D.length || 1;
  const R = D.map((d, i) => {
    let sc = 0, hit = 0;
    W.forEach((w, j) => { let ws = 0; F.forEach(([, wt], k) => { const v = lc[i][k]; if (!v.includes(w)) return; let c = 0, p = v.indexOf(w); while (p >= 0 && c < 6) { c++; p = v.indexOf(w, p + w.length); } ws += wt * (1 + Math.log(c)); }); if (ws) { hit++; sc += ws * Math.log(1 + N / (1 + df[j])); } });
    if (!hit) return null;
    sc *= 0.5 + hit / W.length; sc *= 1 + 0.25 * Math.exp(-(now - d.at) / (30 * 864e5));
    return { d, score: sc };
  }).filter(Boolean).sort((a, b) => b.score - a.score);
  return R.slice(0, f.n || 30);
}
function snippet(d, q) {
  const W = words(q), T = (d.a + " \n " + d.text).replace(/\s+/g, " ");
  let p = -1; for (const w of W) { p = T.toLowerCase().indexOf(w); if (p >= 0) break; }
  const a = Math.max(0, p - 80); return (a ? "…" : "") + T.slice(a, a + 260) + (T.length > a + 260 ? "…" : "");
}
const pub = (x, q) => ({ id: x.d.id, at: x.d.at, when: ist(x.d.at), src: x.d.src, app: x.d.app, where: x.d.where, url: x.d.url, q: x.d.q, rows: x.d.rows, heads: x.d.heads, snip: snippet(x.d, q), score: Math.round(x.score * 10) / 10 });

const SYS = `You are "BI AI Search" for vivo India's BI team. You answer from the person's OWN HISTORY RECORDS — screens their AI helper read earlier in vWork, vChat, phone apps (WhatsApp, Amazon…), websites and Agile BI, with the answers given then — COMBINED with your own knowledge.
Rules:
- First the answer, in 2-6 short lines or a small table, with numbers from the records.
- Every fact from a record ends with its tag like [#3]. Use the record's date when it matters ("on 4 Dec in vWork…"). If records disagree, say so and prefer the newest.
- Then, only if useful, a section "**AI adds**" with your general knowledge, advice or next steps — clearly not from the records. Never present general knowledge as if it were in the records, and never invent numbers.
- If the records don't contain what is asked, say plainly "Not found in your history" and give what AI knowledge can offer, plus what to open / read next with the helper.
- Same language as the question (Hindi or English).`;

export async function searchAction(b, ctx, who) {
  const { store, env, aiFetch, askAI } = ctx;
  await backfill(store, who);
  const f = { src: s(b.src, 40), from: +b.from || 0, to: +b.to || 0 }, months = b.months === "all" ? 36 : Math.max(1, Math.min(36, +b.months || 6));
  if (b.action === "vai-srch") {
    const docs = await allDocs(store, who, months), q = s(b.q, 300);
    const R = search(docs, q, Object.assign({ n: 60 }, f)), srcs = {};
    docs.forEach((d) => { srcs[d.app] = (srcs[d.app] || 0) + 1; });
    return J(200, { ok: true, total: docs.length, hits: R.map((x) => pub(x, q)), sources: Object.entries(srcs).sort((a, c) => c[1] - a[1]).map(([k, n]) => ({ name: k, n })), oldest: docs.length ? ist(Math.min(...docs.map((d) => d.at))) : "" });
  }
  if (b.action === "vai-srch-rec") {   // one record: what was read + the answer then
    const id = s(b.id, 30), docs = await allDocs(store, who, 36), d = docs.find((x) => x.id === id); if (!d) return J(404, { ok: false, error: "Not found" });
    const x = (await store.get("vai:xs:" + id)) || {}; return J(200, { ok: true, rec: Object.assign({ when: ist(d.at) }, d, { text: x.text || d.text, tables: (x.tables || []).map((t) => ({ name: t.name, head: t.head, rows: t.rows.slice(0, 200) })) }) });
  }
  if (b.action === "vai-srch-ask") {   // AI answer from the best records + AI knowledge
    const q = s(b.q, 1200); if (!q) return J(400, { ok: false, error: "Type a question." });
    const docs = await allDocs(store, who, months);
    let R = search(docs, q, Object.assign({ n: 10 }, f));
    if (R.length < 4) { const seen = new Set(R.map((x) => x.d.id)); R = R.concat(docs.filter((d) => !seen.has(d.id) && (!f.src || d.app === f.src || d.src === f.src)).slice(0, 8 - R.length).map((d) => ({ d, score: 0 }))); }   // few word matches → also the newest records, AI decides
    let ctxt = "";
    for (let i = 0; i < R.length; i++) {
      const d = R[i].d, x = (await store.get("vai:xs:" + d.id)) || {}, T = (x.tables || []).map((t) => tableText(t, i < 4 ? 120 : 40)).join("\n");
      ctxt += `\n\n=== RECORD [#${i + 1}] · ${ist(d.at)} IST · ${d.app} · ${d.where} ===\n${d.q ? "Asked then: " + d.q + "\n" : ""}Answer then: ${d.a}\nScreen: ${String(x.text || d.text).slice(0, i < 4 ? 3500 : 1200)}\n${T}`.slice(0, i < 4 ? 9000 : 3000);
    }
    if (!R.length) ctxt = "(The person has no history records yet.)";
    const r = await askAI(env, q, "TODAY: " + ist(Date.now()) + " IST\nHISTORY RECORDS (best matches first):" + ctxt.slice(0, 42000), (Array.isArray(b.history) ? b.history : []).slice(-4).map((h) => ({ q: s(h && h.q, 400), a: s(h && h.a, 1200) })), aiFetch, { system: SYS, label: "RECORDS", ctxMax: 46000, maxTokens: 1800, task: "think", budgetMs: 25000, callMs: 22000 });
    if (!r || !r.ok) return J(502, { ok: false, error: r && r.notConfigured ? "AI is not set up yet — HO adds a key in 🔀 AI Router." : "The AI is busy — try again in a minute." });
    return J(200, { ok: true, answer: r.text, model: r.model || "", recs: R.map((x, i) => Object.assign(pub(x, q), { n: i + 1 })) });
  }
  return J(400, { ok: false, error: "Unknown action" });
}

/** 📊 dashboard of a BI AI Search answer: the records behind it, as tabs of data (only the person's own records) */
export async function recSections(store, who, ids) {
  const docs = await allDocs(store, who, 36), out = [];
  for (const id of (Array.isArray(ids) ? ids : []).slice(0, 10)) {
    const d = docs.find((x) => x.id === String(id)); if (!d) continue;
    const x = (await store.get("vai:xs:" + d.id)) || {};
    out.push({ name: d.app + " · " + ist(d.at).slice(5) + " · " + s(d.where, 50), text: (d.q ? "Asked then: " + d.q + "\n" : "") + "Answer then: " + d.a + "\n" + String(x.text || d.text).slice(0, 3000), tables: (x.tables || []).map((t) => ({ name: t.name || "Data", head: t.head, rows: t.rows.slice(0, 300) })) });
  }
  return out;
}
