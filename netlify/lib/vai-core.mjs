// ✨ vWork AI — an AI assistant on top of vivo's vWork (DMS). It never logs in or changes anything in vWork:
// the person opens vWork themselves (BI Admin app or Chrome with the vivo BI helper); a small ✨ panel reads the page
// they are looking at (tables, filters, totals) and sends it here with their question. Answers come from the AI Router.
//
// Session actions (BI login):   vai-tok  vai-ask  vai-hist  vai-get  vai-del  vai-prompts  vai-prompts-save
// Panel actions (vai token):    vai-p-ask  vai-p-ping   — called from the vWork page itself (CORS, see auth-core)
//
// Storage:
//   vaitok:<sha(token)>       { app, key, name, exp }          token for the ✨ panel (30 days; a new one replaces the old)
//   vaitokof:<app>:<key>      { h }                            the user's current panel token (old one is deleted)
//   vai:h:<app>:<key>         [ { id, at, title, url, mode, q, a, rows, src } ]   newest first, 80 kept
//   vai:s:<id>                { tables }                       page data behind an answer (for ⬇ Excel)
//   vai:pr:<app>:<key>        [ { n, q } ]                     the user's saved prompts (chips in the panel)
//   vai:n:<day>:<app>:<key>   { n }                            answers today
import { createHash, randomBytes } from "node:crypto";

const J = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const sha = (s) => createHash("sha256").update(String(s)).digest("hex");
const istDay = (t) => new Date(t + 19800000).toISOString().slice(0, 10);
const DAILY = 200, KEEP = 80, TOK_MS = 30 * 864e5;
const s = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n);

export const VAI_SYSTEM = `You are "vWork AI", an assistant built into vWork — vivo India's DMS (distribution management system) used by vivo state companies, BI teams, sales teams and agents. vWork modules: Customer (agents, retailers, stores, visits, EMI), Distribution (orders, allocation, returns, transfers), Warehouse (inbound, outbound, inventory), Retail (sales upload, affordability, pre-booking), Terminal (store tasks, incentives, price protection), Material (POSM, store assets, decoration), Product, Personnel, Report, Office (Process Center).

You get the page the user is looking at: its title, menu path, filters, totals and tables (sometimes only the first page of a long table). Rules:
- Answer ONLY from this data. Never invent numbers, names or trends. If something is not in the data, say so and say which vWork report or filter would show it.
- If the table is cut (page 1 of many), say the answer covers the rows shown and suggest setting the page size higher or exporting.
- Be short and useful for a busy manager: lead with the answer, then bullets. Use Indian number style (1,23,456; lakh / crore where natural) and ₹ for money.
- For summaries: what the page is, the headline numbers (totals / averages), best and weakest items, anything unusual, then 2–4 concrete actions.
- For "WhatsApp" requests: a ready-to-send message with a short title line, a few emoji bullets, under 900 characters, no markdown tables.
- For "explain this screen": what the page is for, what each filter / column means, and how to use it step by step.
- Match the user's language (English, Hindi or Hinglish).
- Use **bold** for key numbers. Plain bullets ("- "). No HTML.`;

const MODES = {
  sum: "Summarise this page: what it shows, the headline numbers, best and weakest, anything unusual, and 2–4 actions.",
  ins: "Give the key insights and the actions I should take, ranked by impact. Point out outliers, gaps and risks.",
  top: "Show the top 5 and bottom 5 (by the most important number column) with their values, and what separates them.",
  wa: "Write a WhatsApp / vChat message for my team summarising this page.",
  exp: "Explain this screen: what it is for, what the filters and columns mean, and how to use it step by step.",
  mail: "Draft a short email to the state teams based on this page, with the key numbers and the actions needed.",
};

// page = { title, url, crumbs, tab, filters, total, text, tables: [ { name, head: [], rows: [[]], total } ] }
function cleanPage(p) {
  p = p && typeof p === "object" ? p : {};
  const tables = (Array.isArray(p.tables) ? p.tables : []).slice(0, 10).map((t) => ({
    name: s(t && t.name, 120),
    head: (Array.isArray(t && t.head) ? t.head : []).slice(0, 50).map((h) => s(h, 60)),
    rows: (Array.isArray(t && t.rows) ? t.rows : []).slice(0, 500).map((r) => (Array.isArray(r) ? r : []).slice(0, 50).map((c) => s(c, 120))),
    total: s(t && t.total, 80),
  })).filter((t) => t.rows.length || t.head.length);
  return { title: s(p.title, 160), url: s(p.url, 400), crumbs: s(p.crumbs, 300), tab: s(p.tab, 120), filters: s(p.filters, 1500), total: s(p.total, 200), text: String(p.text || "").slice(0, 8000), tables };
}
function pageText(p, max) {
  const out = [];
  out.push("PAGE: " + (p.title || "(no title)") + (p.crumbs ? "  |  MENU: " + p.crumbs : "") + (p.tab ? "  |  TAB: " + p.tab : ""));
  if (p.url) out.push("URL: " + p.url);
  if (p.filters) out.push("FILTERS: " + p.filters);
  if (p.total) out.push("PAGER: " + p.total);
  p.tables.forEach((t, i) => {
    out.push("\nTABLE " + (i + 1) + (t.name ? " — " + t.name : "") + " (" + t.rows.length + " rows shown" + (t.total ? ", " + t.total : "") + ")");
    if (t.head.length) out.push(t.head.join("\t"));
    t.rows.forEach((r) => out.push(r.join("\t")));
  });
  let txt = out.join("\n");
  if (txt.length > max) txt = txt.slice(0, max) + "\n…(cut here — more rows were on the page)";
  if (p.text && txt.length < max - 500) txt += "\n\nOTHER TEXT ON THE PAGE:\n" + p.text.slice(0, max - txt.length - 100);
  return txt;
}

async function ask(ctx, who, b) {
  const { store, t, env, aiFetch, askAI } = ctx;
  const mode = MODES[b.mode] ? b.mode : "ask";
  const q = mode === "ask" ? s(b.q, 1500) : (MODES[mode] + (b.q ? "\nAlso: " + s(b.q, 600) : ""));
  if (!q) return J(400, { ok: false, error: "Type a question." });
  const page = cleanPage(b.page);
  if (!page.tables.length && !page.text && !page.title) return J(400, { ok: false, error: "Nothing to read on this page yet — open a report and press Query first." });
  const nk = `vai:n:${istDay(t)}:${who.app}:${who.key}`, used = ((await store.get(nk)) || { n: 0 }).n;
  if (used >= DAILY) return J(429, { ok: false, error: "Today's limit of " + DAILY + " AI answers is used up. It resets at midnight." });
  const hist = (Array.isArray(b.history) ? b.history : []).slice(-6).map((h) => ({ q: s(h && h.q, 600), a: String((h && h.a) || "").slice(0, 1500) }));
  const r = await askAI(env, q, pageText(page, 26000), hist, aiFetch, { system: VAI_SYSTEM, label: "VWORK PAGE DATA", ctxMax: 28000, maxTokens: 2200, task: "think", budgetMs: 25000, callMs: 18000 });
  if (!r.ok) return J(502, { ok: false, error: r.notConfigured ? "AI is not set up yet — HO adds a free key in 🔀 AI Router." : "The AI is busy right now (" + s(r.error, 120) + "). Try again in a minute." });
  await store.set(nk, { n: used + 1 });
  const id = "va" + t.toString(36) + randomBytes(3).toString("hex");
  const rows = page.tables.reduce((a, x) => a + x.rows.length, 0);
  const hk = `vai:h:${who.app}:${who.key}`, H = (await store.get(hk)) || [];
  H.unshift({ id, at: t, title: page.title || "vWork", url: page.url, crumbs: page.crumbs, mode, q: mode === "ask" ? q : (b.q ? s(b.q, 300) : ""), a: String(r.text).slice(0, 12000), rows, src: b.src === "paste" ? "paste" : "vwork" });
  const gone = H.splice(KEEP);
  await store.set(hk, H);
  if (page.tables.length) await store.set("vai:s:" + id, { tables: page.tables.map((x) => ({ name: x.name, head: x.head, rows: x.rows.slice(0, 500) })) });
  for (const g of gone) { try { await store.delete("vai:s:" + g.id); } catch (e) { } }
  return J(200, { ok: true, id, answer: r.text, model: r.model, left: DAILY - used - 1 });
}

async function prompts(store, who) { const p = await store.get(`vai:pr:${who.app}:${who.key}`); return Array.isArray(p) ? p : []; }

// ---- the ✨ panel inside vWork (token, no BI session) ----
export async function vaiPublic(b, ctx) {
  const { store, t } = ctx;
  const tok = String(b.tok || "");
  if (!/^[A-Za-z0-9_-]{20,80}$/.test(tok)) return J(401, { ok: false, needTok: true, error: "Connect the ✨ panel to your BI login: BI app → ✨ vWork AI." });
  const T = await store.get("vaitok:" + sha(tok));
  if (!T || T.exp < t) return J(401, { ok: false, needTok: true, error: "The ✨ panel was signed out. Open BI app → ✨ vWork AI → Connect again." });
  const rec = await store.get(`user:${T.app}:${T.key}`);
  if (!rec || rec.disabled) return J(401, { ok: false, needTok: true, error: "Your BI account is not active." });
  const who = { app: T.app, key: T.key };
  if (b.action === "vai-p-ping") return J(200, { ok: true, name: rec.fullName || rec.username || "", prompts: await prompts(store, who) });
  if (b.action === "vai-p-ask") return ask(ctx, who, b);
  return J(400, { ok: false, error: "Unknown action" });
}

// ---- BI app / web tool page (logged in) ----
export async function vaiOwner(b, ctx) {
  const { store, t, app, key, rec } = ctx;
  const who = { app, key };
  if (b.action === "vai-tok") {   // a fresh token for the ✨ panel; the previous one stops working
    const old = await store.get(`vaitokof:${app}:${key}`);
    if (old && old.h) { try { await store.delete("vaitok:" + old.h); } catch (e) { } }
    const tok = randomBytes(24).toString("base64url"), h = sha(tok);
    await store.set("vaitok:" + h, { app, key, name: rec.fullName || rec.username || "", exp: t + TOK_MS });
    await store.set(`vaitokof:${app}:${key}`, { h, at: t });
    return J(200, { ok: true, tok, exp: t + TOK_MS });
  }
  if (b.action === "vai-ask") return ask(ctx, who, b);
  if (b.action === "vai-hist") {
    const H = (await store.get(`vai:h:${app}:${key}`)) || [];
    const used = ((await store.get(`vai:n:${istDay(t)}:${app}:${key}`)) || { n: 0 }).n;
    return J(200, { ok: true, items: H.map((x) => Object.assign({}, x, { a: String(x.a).slice(0, 400) })), used, limit: DAILY, prompts: await prompts(store, who) });
  }
  if (b.action === "vai-get") {
    const H = (await store.get(`vai:h:${app}:${key}`)) || [], it = H.find((x) => x.id === b.id);
    if (!it) return J(404, { ok: false, error: "Not found" });
    const d = await store.get("vai:s:" + it.id);
    return J(200, { ok: true, item: it, tables: (d && d.tables) || [] });
  }
  if (b.action === "vai-del") {
    const hk = `vai:h:${app}:${key}`, H = (await store.get(hk)) || [];
    const ids = b.all ? H.map((x) => x.id) : [String(b.id || "")];
    await store.set(hk, H.filter((x) => ids.indexOf(x.id) < 0));
    for (const id of ids) { try { await store.delete("vai:s:" + id); } catch (e) { } }
    return J(200, { ok: true });
  }
  if (b.action === "vai-prompts") return J(200, { ok: true, prompts: await prompts(store, who) });
  if (b.action === "vai-prompts-save") {
    const P = (Array.isArray(b.prompts) ? b.prompts : []).slice(0, 20).map((p) => ({ n: s(p && p.n, 40), q: s(p && p.q, 800) })).filter((p) => p.n && p.q);
    await store.set(`vai:pr:${app}:${key}`, P);
    return J(200, { ok: true, prompts: P });
  }
  return J(400, { ok: false, error: "Unknown action" });
}

// CORS for the ✨ panel: only vivo's own sites (and the helper extension) may call the vai-p-* actions from the browser
export function vaiCorsOrigin(req) {
  const o = req.headers.get("origin") || "";
  return /^https:\/\/([a-z0-9-]+\.)*vivo\.(xyz|com|in|com\.cn)$/i.test(o) || /^chrome-extension:\/\/[a-p]{32}$/.test(o) ? o : "";
}
export function withCors(res, origin) {
  if (!origin) return res;
  const h = new Headers(res.headers);
  h.set("access-control-allow-origin", origin); h.set("vary", "origin");
  return new Response(res.body, { status: res.status, headers: h });
}
export function corsPreflight(origin) {
  return new Response(null, { status: 204, headers: origin ? { "access-control-allow-origin": origin, "access-control-allow-methods": "POST, OPTIONS", "access-control-allow-headers": "content-type, x-bi-app", "access-control-max-age": "86400", vary: "origin" } : {} });
}
