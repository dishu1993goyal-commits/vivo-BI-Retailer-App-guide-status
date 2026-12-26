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
import { xlsxFile, docxFile, pdfFile, colL } from "./vai-files.mjs";
import { routerChat } from "./router-core.mjs";
import { readFiles } from "./vai-att.mjs";
import { smartAsk, CALC_RX } from "./vai-calc.mjs";
import { archiveAdd, searchAction } from "./vai-search.mjs";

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
- If the screen shows only a file's name or size, or a notice such as "Please view it on a computer per company security requirements", you can NOT see what is in that file: say so, never guess its content, and don't suggest ways around the company's security rule (the file is for the computer; vivo IT can give permission).
- Match the user's language (English, Hindi or Hinglish).
- Use **bold** for key numbers. Plain bullets ("- "). No HTML.`;

const MODES = {
  ux: "UX & PRODUCT REVIEW of this app / web page itself (not a summary of its data). Use the screen text, its layout and the screenshots. Sections with emoji headings, short specific bullets that name what is on THIS screen:\n1. 🎯 What this screen is for and who uses it (1-2 lines).\n2. 🏷️ Labels & wording — table: Now → Better, why.\n3. 🧭 Navigation, menus & tabs — what to merge, move, rename, add.\n4. 📊 Key indicators, insights & summary that should be on top (KPI cards, alerts, trends) — name them.\n5. 🎨 UI & UX design — layout, hierarchy, density, colours, empty / loading / error states, mobile use, accessibility.\n6. ➕ Features & functionality to add (filters, export, search, AI, notifications, automation…).\n7. 🔁 Better alternatives — 3-5 well-known apps / portals / tools that do this job better and exactly what to copy from each.\n8. ✅ Top 5 quick wins — table: change, effort (Low/Med/High), impact (Low/Med/High).",
  sum: "Summarise this page: what it shows, the headline numbers, best and weakest, anything unusual, and 2–4 actions.",
  ins: "Give the key insights and the actions I should take, ranked by impact. Point out outliers, gaps and risks.",
  top: "Show the top 5 and bottom 5 (by the most important number column) with their values, and what separates them.",
  wa: "Write a WhatsApp / vChat message for my team summarising this page.",
  exp: "Explain this screen: what it is for, what the filters and columns mean, and how to use it step by step.",
  mail: "Draft a short email to the state teams based on this page, with the key numbers and the actions needed.",
  calc: "Count and total everything that matters on these screens (items, groups / types, statuses, unread, amounts, totals) and show the breakdowns as tables.",
  status: "Give a status-wise count with % share (use the status / stage column). Say which status needs attention and why.",
  pend: "List the pending / open items (not completed, closed, approved or rejected): how many, the oldest ones first with their age, and who or which area holds the most.",
  owner: "Workload by person / creator / owner / area: count per person, who has the most open items, and who needs a follow-up.",
  trend: "Show the trend over time (by day, week or month from the date column): totals per period, direction, and any spike or drop.",
  dq: "Check data quality: blank or missing values per column, duplicates, odd values, and what to fix first.",
  risk: "What needs action TODAY? List risks, exceptions and overdue or stuck items, with the reason and who should act.",
  cmp: "Compare the groups (state / region / area / type): best vs weakest with numbers, the gap, and what the best do differently if the data shows it.",
  plan: "Make an action plan: a table of Action, Owner (person / area from the data), Why (with the number), By when.",
  kpi: "Build a KPI table: the 5–8 most important metrics on this page with their values, and a one-line comment for each.",
  mgmt: "Write a 5-line management summary for HO: the headline, 2 key numbers, the biggest risk and the main ask.",
  hindi: "Summarise this page in simple Hindi (Devanagari) for my team, with the key numbers.",
  next: "Based on only this data, what is likely next week / month if the pattern continues? Be careful, say what it rests on.",
  csum: "This is a chat screen. Summarise the conversation: who said what (key points), decisions, open questions.",
  reply: "This is a chat screen. Draft a short, polite, professional reply I can send to the last message(s). Give only the reply text.",
  tasks: "This is a chat screen. List the action items / requests in it: what, who, by when (if said).",
  tr: "Translate the text on this screen: Hindi to English, or English to simple Hindi. Keep names and numbers.",
  polish: "Rewrite the text as a clear, polite, professional message. Keep it short. Give only the rewritten message.",
};
export const MODE_LIST = [["sum", "📝 Summarise"], ["ux", "💡 Improve this app"], ["calc", "🧮 Count & totals"], ["ins", "💡 Insights & actions"], ["top", "🏆 Top / bottom"], ["wa", "💬 vChat / WhatsApp message"], ["exp", "❓ Explain this screen"], ["mail", "✉️ Email draft"], ["status", "📊 Status-wise count"], ["pend", "⏳ Pending & oldest"], ["owner", "👤 Workload by person"], ["trend", "📈 Trend over time"], ["cmp", "⚖️ Compare groups"], ["risk", "🚨 Action needed today"], ["plan", "🗂 Action plan table"], ["kpi", "🎯 KPI table"], ["mgmt", "🧾 HO summary (5 lines)"], ["dq", "🧹 Data quality check"], ["hindi", "🇮🇳 Hindi summary"], ["next", "🔮 What next?"]];

// page = { title, url, crumbs, tab, filters, total, text, tables: [ { name, head: [], rows: [[]], total } ] }
function cleanPage(p) {
  p = p && typeof p === "object" ? p : {};
  const tables = (Array.isArray(p.tables) ? p.tables : []).slice(0, 10).map((t) => ({
    name: s(t && t.name, 120),
    head: (Array.isArray(t && t.head) ? t.head : []).slice(0, 50).map((h) => s(h, 60)),
    rows: (Array.isArray(t && t.rows) ? t.rows : []).slice(0, 100000).map((r) => (Array.isArray(r) ? r : []).slice(0, 50).map((c) => s(c, 120))),
    all: !!(t && t.all),
    total: s(t && t.total, 80),
  })).filter((t) => t.rows.length || t.head.length);
  const images = (Array.isArray(p.images) ? p.images : []).filter((u) => typeof u === "string" && /^data:(image\/(jpeg|png|webp)|application\/pdf);base64,/.test(u) && u.length < 6e6).slice(-20);
  return { images, title: s(p.title, 160), url: s(p.url, 400), crumbs: s(p.crumbs, 300), tab: s(p.tab, 120), filters: s(p.filters, 1500), total: s(p.total, 200), text: String(p.text || "").slice(0, 60000), tables };
}
// ---- very big reads arrive in parts first (vai-p-dput), then the question names the data id
async function loadBig(store, who, b) {
  const T = b && b.page && Array.isArray(b.page.tables) && b.page.tables[0];
  if (!T || !T.dataId) return;
  const did = String(T.dataId).replace(/[^a-z0-9]/gi, "").slice(0, 30), base = `vai:d:${who.app}:${who.key}:${did}:`, meta = await store.get(base + "m");
  if (!meta) return;
  const parts = await Promise.all(Array.from({ length: Math.min(60, meta.n) }, (_, i) => store.get(base + i)));
  T.rows = [].concat(...parts.map((x) => (x && x.rows) || [])).slice(0, 100000); T.head = meta.head || T.head;
}
async function dput(ctx, who, b) {
  const { store, t } = ctx, did = String(b.did || "").replace(/[^a-z0-9]/gi, "").slice(0, 30), i = Math.max(0, Math.min(59, +b.i || 0)), base = `vai:d:${who.app}:${who.key}:${did}:`;
  if (!did || !Array.isArray(b.rows)) return J(400, { ok: false, error: "Bad data" });
  await store.set(base + i, { rows: b.rows.slice(0, 40000).map((r) => (Array.isArray(r) ? r : []).slice(0, 50).map((c) => s(c, 120))) });
  if (i === 0) await store.set(base + "m", { n: Math.max(1, Math.min(60, +b.n || 1)), head: (Array.isArray(b.head) ? b.head : []).slice(0, 50).map((h) => s(h, 60)), at: t });
  return J(200, { ok: true });
}
// ---- big tables (all pages read): exact numbers are worked out here, the AI gets the profile + a sample
const nv = (v) => { const t = String(v == null ? "" : v).replace(/[,₹\s]/g, "").replace(/%$/, ""); return /^-?\d+(\.\d+)?$/.test(t) && t.length < 16 ? +t : null; };
const dv = (v) => { const t = String(v || "").trim(); let m = t.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/); if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3]); m = t.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})/); if (m) return Date.UTC(+m[3], +m[2] - 1, +m[1]); return null; };
const fmt = (n) => (Math.round(n * 100) / 100).toLocaleString("en-IN");
export function colTypes(t) {
  return t.head.map((h, i) => {
    const vals = t.rows.map((r) => r[i]).filter((v) => v != null && String(v).trim() !== ""), n = vals.length || 1;
    const nn = vals.filter((v) => nv(v) != null).length, dd = vals.filter((v) => dv(v) != null).length;
    return { i, h: h || "Column " + (i + 1), filled: vals.length, type: dd / n > 0.8 ? "date" : nn / n > 0.8 && !/(^|\s)(id|no|num|code|mobile|phone|imei|pin)/i.test(h) ? "num" : "text", distinct: new Set(vals).size };
  });
}
function profile(t) {
  const C = colTypes(t), N = t.rows.length, out = ["FULL DATA PROFILE — worked out exactly over ALL " + N + " rows" + (t.name ? " of " + t.name : "") + ":"];
  C.forEach((c) => {
    const vals = t.rows.map((r) => r[c.i]);
    if (c.type === "num") { const a = vals.map(nv).filter((x) => x != null), sum = a.reduce((x, y) => x + y, 0); out.push(`- ${c.h} (number): filled ${c.filled}/${N}, total ${fmt(sum)}, average ${fmt(sum / (a.length || 1))}, min ${fmt(Math.min(...a))}, max ${fmt(Math.max(...a))}`); }
    else if (c.type === "date") { const a = vals.map(dv).filter((x) => x != null).sort((x, y) => x - y), m = {}; a.forEach((x) => { const k = new Date(x).toISOString().slice(0, 7); m[k] = (m[k] || 0) + 1; }); out.push(`- ${c.h} (date): ${new Date(a[0]).toISOString().slice(0, 10)} to ${new Date(a[a.length - 1]).toISOString().slice(0, 10)}; rows per month: ` + Object.keys(m).sort().map((k) => k + "=" + m[k]).join(", ")); }
    else if (c.distinct >= c.filled * 0.95 && c.filled > 50) out.push(`- ${c.h} (text): ${c.distinct} different values — almost every row is different (an ID / name)`);
    else { const m = {}; vals.forEach((v) => { const k = String(v == null ? "" : v).trim() || "(blank)"; m[k] = (m[k] || 0) + 1; }); const top = Object.entries(m).sort((x, y) => y[1] - x[1]); out.push(`- ${c.h} (text): ${c.distinct} different values; ` + (c.distinct <= 60 ? "counts: " : "top 15: ") + top.slice(0, c.distinct <= 60 ? 60 : 15).map(([k, n]) => k.slice(0, 40) + "=" + n + " (" + Math.round(n * 100 / N) + "%)").join("; ")); }
  });
  const cats = C.filter((c) => c.type === "text" && c.distinct >= 2 && c.distinct <= 40).slice(0, 3), nums = C.filter((c) => c.type === "num").slice(0, 3);
  cats.forEach((c) => nums.forEach((n) => { const m = {}; t.rows.forEach((r) => { const k = String(r[c.i] || "(blank)").trim() || "(blank)", v = nv(r[n.i]); if (v != null) m[k] = (m[k] || 0) + v; }); out.push(`- Total ${n.h} by ${c.h}: ` + Object.entries(m).sort((x, y) => y[1] - x[1]).slice(0, 40).map(([k, v]) => k.slice(0, 30) + "=" + fmt(v)).join("; ")); }));
  for (let x = 0; x < cats.length; x++) for (let y = x + 1; y < cats.length; y++) { const a = cats[x], b = cats[y]; if (a.distinct * b.distinct > 200) continue; const m = {}; t.rows.forEach((r) => { const k = (r[a.i] || "(blank)") + " × " + (r[b.i] || "(blank)"); m[k] = (m[k] || 0) + 1; }); out.push(`- Count by ${a.h} × ${b.h}: ` + Object.entries(m).sort((p, q) => q[1] - p[1]).slice(0, 60).map(([k, n]) => k + "=" + n).join("; ")); }
  return out.join("\n");
}
export function pageTextFor(p, max) { return pageText(cleanPage(p), max); }
function pageText(p, max) {
  const out = [];
  out.push("PAGE: " + (p.title || "(no title)") + (p.crumbs ? "  |  MENU: " + p.crumbs : "") + (p.tab ? "  |  TAB: " + p.tab : ""));
  if (p.url) out.push("URL: " + p.url);
  if (p.filters) out.push("FILTERS: " + p.filters);
  if (p.total) out.push("PAGER: " + p.total);
  p.tables.forEach((t, i) => {
    if (t.rows.length > 150) { out.push("\n" + profile(t)); out.push("SAMPLE — first 60 of the " + t.rows.length + " rows (use the profile above for totals and counts):"); if (t.head.length) out.push(t.head.join("\t")); t.rows.slice(0, 60).forEach((r) => out.push(r.join("\t"))); return; }
    out.push("\nTABLE " + (i + 1) + (t.name ? " — " + t.name : "") + " (" + t.rows.length + " rows shown" + (t.total ? ", " + t.total : "") + ")");
    if (t.head.length) out.push(t.head.join("\t"));
    t.rows.forEach((r) => out.push(r.join("\t")));
  });
  let txt = out.join("\n");
  if (txt.length > max) txt = txt.slice(0, max) + "\n…(cut here — more rows were on the page)";
  if (p.text && txt.length < max - 500) txt += "\n\nOTHER TEXT ON THE PAGE:\n" + p.text.slice(0, max - txt.length - 100);
  return txt;
}

// 🧠 Agile BI assistant (vivo IT's Power-BI-like tool, StarRocks SQL on app_vwork_indwarehouse): the panel reads the Agile BI screen
// (SQL editor, error messages, dataset fields, charts) and answers with the table / column list kept in 🗄 Agile BI SQL helper.
const ABI_SYS = `You are an expert assistant for vivo India's "Agile BI" (敏捷BI) — vivo IT's self-service BI tool, similar to Power BI — used by the BI team.
Data: StarRocks database app_vwork_indwarehouse (vWork DMS warehouse views, data source Starrocks_pro), custom SQL datasets, then charts / dashboards / indicators.
You see what is on the user's Agile BI screen (SQL editor text, error messages, dataset fields, chart settings, page text; Chinese labels are common — translate them) and the TABLES & COLUMNS the user has loaded.
Rules:
- Write StarRocks (MySQL-compatible) SELECT / WITH queries only — never INSERT / UPDATE / DELETE / DDL. Put SQL in a fenced \`\`\`sql block, formatted, with short comments.
- Use ONLY tables and columns from the list (or visible on screen). If a needed column is unknown, say which one and how to find it (Agile BI → dataset → fields). Never invent column names.
- For errors: quote the key error text, explain the cause in one line, give the fixed SQL. Common causes: unknown column / table (wrong name or missing alias), GROUP BY missing non-aggregated columns, ambiguous column (add table alias), wrong quotes (use single quotes for text, backticks for names), date functions (use DATE_FORMAT, DATE_SUB, CURDATE, STR_TO_DATE), division by zero (NULLIF), type mismatch (CAST), LIMIT / time-outs on big tables (filter by date first, partition columns).
- For dashboards: say which chart type, dimension, measure, filter and sort to use in Agile BI, step by step.
- Keep answers short and practical: numbered steps, then the SQL. English (add the Chinese menu name in brackets when helpful).`;
async function abiSchema(store) {
  try {
    const { SQ_TABLES } = await import("./sq-core.mjs");
    const extra = ((await store.get("sq:tables:extra")) || []).filter((x) => x && x.name);
    const T = SQ_TABLES.map((x) => [x[0], x[1], x[3]]).concat(extra.map((x) => [x.name, x.en, x.about || ""]));
    const cols = await Promise.all(T.map((x) => store.get("sq:cols:" + x[0]).catch(() => null)));
    return "DATABASE app_vwork_indwarehouse — TABLES & COLUMNS loaded by the user:\n" + T.map((x, i) => "• " + x[0] + " — " + x[1] + (x[2] ? " (" + x[2] + ")" : "") + (cols[i] && cols[i].cols ? "\n   columns: " + cols[i].cols.map((c) => c.n + (c.t ? " " + c.t : "") + (c.c ? " /*" + c.c + "*/" : "")).join(", ").slice(0, 2500) : "\n   columns: (not loaded yet)")).join("\n");
  } catch (e) { return ""; }
}

// 🌐 Apps & websites the ✨ panel may open on, besides vWork / vChat / IMEI Query (per user; the helper asks Chrome's permission for each)
const SITE_TYPES = ["Reports / BI", "CRM / DMS", "Sales portal", "Partner / bank portal", "Email / office", "HR / admin", "E-commerce / marketplace", "Government / tax", "Other"];
function siteHost(u) {   // "https://crm.abc.com/x" · "crm.abc.com" · "*.abc.com" → host pattern
  let x = String(u || "").trim().toLowerCase().replace(/^[a-z]+:\/\//, "").split(/[\/?#]/)[0].replace(/:\d+$/, "");
  if (!/^(\*\.)?[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(x) && !/^localhost$/.test(x)) return "";
  return x;
}
function cleanSite(x, t) {
  if (x && x.kind === "app") {   // 📱 phone app: the ✨ bubble shows on it (Android package name, e.g. com.whatsapp)
    const pkg = String(x.pkg || "").trim(); if (!/^[a-zA-Z][\w]*(\.[a-zA-Z_][\w]*)+$/.test(pkg) || pkg.length > 120) return null;
    return { id: s(x.id, 20) || ("ap" + t.toString(36) + randomBytes(2).toString("hex")), kind: "app", name: s(x.name, 50) || pkg, pkg, url: "", host: "", type: SITE_TYPES.includes(x.type) ? x.type : "Other", notes: s(x.notes, 600), on: x.on !== false, at: +x.at || t };
  }
  const host = siteHost(x && (x.host || x.url)); if (!host) return null;
  return { id: s(x.id, 20) || ("st" + t.toString(36) + randomBytes(2).toString("hex")), kind: "web", name: s(x.name, 50) || host, url: s(x.url, 300) || "https://" + host.replace(/^\*\./, "") + "/", host, type: SITE_TYPES.includes(x.type) ? x.type : "Other", notes: s(x.notes, 600), on: x.on !== false, at: +x.at || t };
}
// 📱 sample phone apps every user starts with (switch off or delete any; add more by package name)
export const SAMPLE_APPS = [
  { name: "WhatsApp", pkg: "com.whatsapp", type: "Email / office", notes: "Chats and groups with retailers, distributors and the team. Summarise chats, list orders / issues / promises, draft replies." },
  { name: "Amazon", pkg: "in.amazon.mShop.android.shopping", type: "E-commerce / marketplace", notes: "Online prices, offers, bank / EMI deals and reviews of phones — compare with vivo and competitor offline prices." },
  { name: "Blinkit", pkg: "com.grofers.customerapp", type: "E-commerce / marketplace", notes: "Quick-commerce: phones and accessories delivered in minutes — check listed models, prices, offers and delivery time." },
  { name: "Zomato", pkg: "com.application.zomato", type: "E-commerce / marketplace", notes: "Food delivery app — orders, bills and offers (e.g. team meals, event spends)." }
];
const hostMatch = (pat, h) => (pat.startsWith("*.") ? h === pat.slice(2) || h.endsWith(pat.slice(1)) : h === pat);
async function userSites(store, who) {
  const k = `vai:sites:${who.app}:${who.key}`, d = (await store.get(k)) || { sites: [] };
  if (!d.seeded) { const t = Date.now(); d.sites = (d.sites || []).concat(SAMPLE_APPS.filter((a) => !(d.sites || []).some((x) => x.pkg === a.pkg)).map((a, i) => cleanSite(Object.assign({ kind: "app", id: "ap" + (t + i).toString(36) }, a), t))); d.seeded = 1; await store.set(k, d); }
  return (d.sites || []).map((x) => Object.assign({ kind: x.pkg ? "app" : "web" }, x));
}
async function siteFor(store, who, url, app) {
  if (app && (app.pkg || app.name)) { const L = await userSites(store, who), n = String(app.name || "").toLowerCase(); const a = L.find((x) => x.on && x.kind === "app" && ((app.pkg && x.pkg === app.pkg) || (n && x.name.toLowerCase() === n))); if (a) return Object.assign({}, a, { host: a.pkg }); }
  let h = ""; try { h = new URL(String(url || "")).hostname.toLowerCase(); } catch (e) { return null; }
  if (!h || /(^|\.)vivo\.(xyz|com|in|com\.cn)$/.test(h)) return null;
  return (await userSites(store, who)).find((x) => x.on && x.kind !== "app" && hostMatch(x.host, h)) || null;
}
async function sitesOp(store, who, b, t) {
    const k = `vai:sites:${who.app}:${who.key}`; let L = await userSites(store, who);
  if (b.op === "save") { const x = cleanSite(b.site || {}, t); if (!x) return J(400, { ok: false, error: b.site && b.site.kind === "app" ? "Enter the app's package name, e.g. com.whatsapp (Play Store link → after id=)" : "Enter a website link like https://crm.company.com or a domain like *.company.com" }); if (x.kind === "web" && /(^|\.)vivo\.(xyz|com|in|com\.cn)$/.test(x.host.replace(/^\*\./, ""))) return J(400, { ok: false, error: "vivo sites (vWork, vChat, IMEI Query) already have the ✨ panel." }); const i = L.findIndex((y) => y.id === x.id || (x.kind === "app" ? y.pkg === x.pkg : y.kind !== "app" && y.host === x.host)); if (i >= 0) L[i] = Object.assign({}, L[i], x, { id: L[i].id, at: L[i].at }); else { if (L.length >= 60) return J(400, { ok: false, error: "Up to 60 apps & websites." }); L.unshift(x); } await store.set(k, { sites: L, at: t, seeded: 1 }); }
  if (b.op === "del") { L = L.filter((y) => y.id !== s(b.id, 20)); await store.set(k, { sites: L, at: t, seeded: 1 }); }
  if (b.op === "on") { L.forEach((y) => { if (y.id === s(b.id, 20)) y.on = !!b.on; }); await store.set(k, { sites: L, at: t, seeded: 1 }); }
  return J(200, { ok: true, sites: L, types: SITE_TYPES });

}

// 🤖 Do it: the AI works the screen for the person — web panel (vai-p-act) and phone bubble (vai-act). It plans the next 1-4 steps on what
// is on screen now; the page / phone does them, reads the screen again and asks for the next steps until done. Risky buttons are asked first there.
const ACT_SYS = `You operate a web page or a phone app screen for a vivo India employee, ONLY to do the COMMAND they typed.
You get the COMMAND, what is on the screen, the numbered ELEMENTS you can use ([i] kind "label" = value) and DONE (steps already done and what happened).
Return ONLY JSON: {"say":"one short line on what you are doing now","steps":[{"do":"...","i":number,"text":"...","n":number,"dir":"down|up","enter":true|false,"why":"short"}],"done":true|false}
Step kinds: click {i} · type {i,text,enter} · select {i,text} (pick an option of a list / dropdown) · scroll {i or none, dir} · key {i, text:"Enter"} · wait {n: ms ≤ 4000} · back (phone only: the phone's Back) ·
exportPages {n} (web only: reads n pages of the main table by pressing next page and downloads ONE Excel) · excel (web only: every page of the main table to Excel) · readPages {n} (web only: read n pages, then answer).
Rules: plan 1-4 steps for the CURRENT screen only; after they run you will see the new screen. Use only i numbers from ELEMENTS. To open a menu item first click its menu. "Export / download N pages" → exportPages with n (unless they clearly mean the site's own Export button). Never type passwords, OTPs, PINs, card / bank / Aadhaar / PAN numbers — say the person must do that. If the screen says a file may only be viewed on a computer for company security, stop with done=true and tell the person — never look for a way around it. Payment, buy / place order, send, delete, submit, approve, release are allowed only if the COMMAND clearly asks for exactly that (the person will still be asked to confirm). When the goal is reached, or it cannot be done here, set done:true and say why / what the person should do. Max 15 rounds. Same language as the COMMAND.`;
// 📝 AI Form Filler: "📝 Fill this form" on any web page (✨ panel in the BI app browser / Chrome helper) or phone app (✨ bubble).
// The AI fills every field it can from 🪪 My info (saved in BI, the same on app and web) + the BI profile, and for the rest says what to put and where to find it.
const FILL_RX = /^\s*📝|\bfill (this|the|my|all|in)\b.*\b(form|fields?|details)\b|\bform ?fill|\bauto ?fill\b/i;
const FILL_RULES = `\nFORM-FILL MODE: the COMMAND asks to fill the form on screen. Use MY INFO (the person's own saved details) and the screen.
- Plan up to 15 steps: "type" for every empty textbox you know the value for (match by label / hint / meaning: name, mobile, email, emp code, designation, company, address, city, state, PIN, GST, dates…); "select" + then "click" the option for dropdowns; "click" for radio / checkbox only when MY INFO clearly says so. Skip fields that already have the right value.
- NEVER type passwords, OTP, PIN, CVV, card / bank account / Aadhaar / PAN numbers, and NEVER click Submit / Save / Send / Pay — the person checks and submits.
- If the form continues below, add a scroll step and set done=false.
- Add "guide":[{"field":"label","tip":"what to put / format","where":"where to find it (document, portal, person)"}] for EVERY field you could not fill. Return done=true when all visible fields are handled.`;
async function act(ctx, who, b) {
  const { store, t, env, aiFetch, askAI } = ctx, cmd = s(b.cmd, 500), FILL = FILL_RX.test(cmd);
  if (!cmd) return J(400, { ok: false, error: "Type what to do." });
  const nk = `vai:n:${istDay(t)}:${who.app}:${who.key}`, used = ((await store.get(nk)) || { n: 0 }).n;
  if (used >= DAILY) return J(429, { ok: false, error: "Today's AI limit is used up. It resets at midnight." });
  const E = (Array.isArray(b.els) ? b.els : []).slice(0, 250).map((e) => "[" + (+e.i) + "] " + s(e.k, 14) + ' "' + s(e.l, 70) + '"' + (e.v ? " = " + s(e.v, 40) : "") + (e.x ? " (" + s(e.x, 30) + ")" : "")).join("\n");
  const P = b.page || {}, done = (Array.isArray(b.done) ? b.done : []).slice(-20).map((x) => "- " + s(x, 200)).join("\n");
  const SITE = await siteFor(store, who, P.url, P.app ? { pkg: s(P.app.pkg, 120), name: s(P.app.name, 60) } : null);
  let ME = "";
  if (FILL) {
    const me = (await store.get(`vai:me:${who.app}:${who.key}`)) || {}, u = (await store.get(`user:${who.app}:${who.key}`)) || {};
    const base = [["Full name", u.fullName], ["Mobile", u.phone], ["Email", u.email], ["Designation", u.designation], ["State", u.state], ["Company", "vivo Mobile India Pvt. Ltd."]].filter((x) => x[1]);
    ME = "\nMY INFO:\n" + base.concat((me.items || []).map((x) => [x.k, x.v])).map((x) => "- " + s(x[0], 60) + ": " + s(x[1], 300)).join("\n") + (me.notes ? "\nNOTES: " + s(me.notes, 1500) : "") + ((me.docs || []).length ? "\nFROM MY DOCUMENTS:\n" + me.docs.slice(0, 12).map((x) => "[" + s(x.name, 80) + "] " + String(x.facts || "").slice(0, 1200)).join("\n").slice(0, 9000) : "");
  }
  const ctxt = (ME ? ME + "\n" : "") + "COMMAND: " + cmd + "\nWHERE: " + (b.phone ? "phone app " : "web page ") + s((P.app && P.app.name) || P.title, 120) + (P.url ? " · " + s(P.url, 200) : "") + (P.crumbs ? " · " + s(P.crumbs, 160) : "") + (P.pager ? " · pager: " + s(P.pager, 80) : "") + (SITE && SITE.notes ? "\nABOUT THIS APP: " + SITE.notes : "") +
    "\nROUND: " + (+b.round || 1) + "\nDONE:\n" + (done || "(nothing yet)") + "\n\nSCREEN TEXT:\n" + String(P.text || "").slice(0, 4000) + "\n\nELEMENTS:\n" + E;
  const r = await askAI(env, "Plan the next steps (JSON).", ctxt, [], aiFetch, { system: ACT_SYS + (FILL ? FILL_RULES : ""), label: "SCREEN", ctxMax: 30000, maxTokens: FILL ? 1800 : 700, json: true, raw: true, task: "fast", budgetMs: 15000, callMs: 13000 });
  if (!r || !r.ok) return J(502, { ok: false, error: "The AI is busy — try again in a minute." });
  let d = null; try { const x = String(r.text || ""); d = JSON.parse(x.slice(x.indexOf("{"), x.lastIndexOf("}") + 1)); } catch (e) { }
  if (!d) return J(200, { ok: true, say: "I couldn't plan that — try saying it another way.", steps: [], done: true });
  if ((+b.round || 1) === 1) await store.set(nk, { n: used + 1 });
  const KIND = ["click", "type", "select", "scroll", "key", "wait", "back", "exportPages", "excel", "readPages"];
  const steps = (Array.isArray(d.steps) ? d.steps : []).slice(0, FILL ? 15 : 4).filter((x) => x && KIND.includes(x.do)).map((x) => ({ do: x.do, i: Number.isInteger(+x.i) ? +x.i : -1, text: s(x.text, 300), n: Math.max(0, Math.min(x.do === "wait" ? 4000 : 200, +x.n || 0)), dir: x.dir === "up" ? "up" : "down", enter: !!x.enter, why: s(x.why, 120) }));
  const guide = FILL && Array.isArray(d.guide) ? d.guide.slice(0, 25).map((g) => "• " + s(g && g.field, 70) + " — " + s(g && g.tip, 200) + (g && g.where ? " (find it: " + s(g.where, 160) + ")" : "")).join("\n") : "";
  return J(200, { ok: true, say: s(d.say, 200), steps, done: !!d.done || !steps.length, fill: FILL, guide });
}
// 🪪 My info for the form filler (owner: BI app / web portal; the ✨ panel and bubble use it through act)
async function meOp(ctx, who, b) {
  const { store, t, env, aiFetch, askAI } = ctx, k = `vai:me:${who.app}:${who.key}`;
  if (b.action === "vai-me-set") {
    const items = (Array.isArray(b.items) ? b.items : []).slice(0, 80).map((x) => ({ k: s(x && x.k, 60), v: s(x && x.v, 300) })).filter((x) => x.k && x.v && !/password|otp|cvv|pin\b/i.test(x.k));
    const old = (await store.get(k)) || {};
    const doc = { items, notes: s(b.notes, 3000), docs: old.docs || [], at: t }; await store.set(k, doc); return J(200, { ok: true, me: doc });
  }
  if (b.action === "vai-me-doc-del") { const me = (await store.get(k)) || {}; me.docs = (me.docs || []).filter((x) => x.id !== s(b.id, 30)); await store.set(k, me); return J(200, { ok: true, me }); }
  if (b.action === "vai-me-extract") {   // 📎 a picture / PDF / Word / Excel / CSV / pasted text → the AI picks out the details; the file's useful facts are kept for the form filler
    let txt = String(b.text || "").slice(0, 20000), media = [], notes = [], fname = s(b.name, 120) || "Pasted text";
    if (Array.isArray(b.files) && b.files.length) {
      const A = readFiles(b.files.slice(0, 1)); notes = A.notes; media = A.media.slice(0, 1); fname = s(b.files[0] && b.files[0].name, 120) || "file";
      txt = (A.text || "") + A.tables.slice(0, 6).map((T) => "\n\n=== TABLE " + T.name + " ===\n" + [T.head].concat(T.rows.slice(0, 300)).map((r) => r.join(" | ")).join("\n")).join("");
      txt = txt.slice(0, 30000);
    }
    if (txt.trim().length < 5 && !media.length) return J(400, { ok: false, error: notes[0] || "Nothing to read in that file." });
    const SYS = 'You read documents for a form-filling assistant. Pull out every detail that could fill a form: names, father\'s / mother\'s name, DOB, gender, mobile, email, addresses, city, state, PIN, company, designation, emp code, department, joining date, GSTIN, CIN, website, bank branch / IFSC, qualifications, experience, vehicle / product / model numbers, dates, amounts, IDs that are not secret. Do NOT return passwords, OTPs, card numbers, bank account numbers, Aadhaar or PAN numbers. Reply ONLY JSON {"items":[{"k":"label","v":"value"}],"doc":"what this document is + the other useful facts / table rows in short lines (max 1500 characters)"}.';
    let out = "";
    if (media.length && env && env.__AIR) {
      const x = await routerChat(env.__AIR, { task: "vision", pdf: /^data:application\/pdf/.test(media[0]), system: SYS, messages: [{ role: "user", content: "FILE: " + fname + (txt ? "\nTEXT ALSO READ:\n" + txt.slice(0, 8000) : "") + "\n\nRead every word in the picture / PDF and reply with the JSON." }], images: media, maxTokens: 1800, temperature: 0.2 }, aiFetch, { budgetMs: 25000, callMs: 22000, log: env.__AIRLOG });
      out = x && x.ok ? x.text : "";
      if (!out && !txt) return J(502, { ok: false, error: "No AI that reads pictures / PDFs answered — check 🔀 AI Router (a vision model), or try again in a minute." });
    }
    if (!out && txt.trim().length < 5) return J(502, { ok: false, error: "Pictures and PDFs need an AI that reads them — add a vision model in 🔀 AI Router, or paste the text." });
    if (!out) { const r = await askAI(env, "Pick out the details as JSON.", "FILE: " + fname + "\n" + txt, [], aiFetch, { system: SYS, label: "TEXT", ctxMax: 32000, maxTokens: 1800, json: true, raw: true, task: "fast", budgetMs: 22000, callMs: 20000 }); out = r && r.ok ? r.text : ""; }
    let d = null; try { const x = String(out || ""); d = JSON.parse(x.slice(x.indexOf("{"), x.lastIndexOf("}") + 1)); } catch (e) { }
    if (!d || !Array.isArray(d.items)) return J(502, { ok: false, error: "The AI is busy — try again in a minute." });
    const items = d.items.slice(0, 60).map((x) => ({ k: s(x && x.k, 60), v: s(x && x.v, 300) })).filter((x) => x.k && x.v && !/password|otp|cvv|aadhaar|aadhar|\bpan\b|card number|account number/i.test(x.k));
    const me = (await store.get(k)) || { items: [], notes: "" }, facts = String(d.doc || "").slice(0, 1800) + (items.length ? "\n" + items.map((x) => x.k + ": " + x.v).join("\n") : "");
    me.docs = [{ id: t.toString(36), name: fname, at: t, facts: facts.slice(0, 4000) }].concat((me.docs || []).filter((x) => x.name !== fname)).slice(0, 25);
    await store.set(k, me);
    return J(200, { ok: true, items, doc: String(d.doc || "").slice(0, 600), notes, me });
  }
  return J(200, { ok: true, me: (await store.get(k)) || { items: [], notes: "" } });
}
async function ask(ctx, who, b) {
  const { store, t, env, aiFetch, askAI } = ctx;
  const mode = MODES[b.mode] ? b.mode : "ask";
  const q = mode === "ask" ? s(b.q, 1500) : (MODES[mode] + (b.q ? "\nAlso: " + s(b.q, 600) : ""));
  if (!q) return J(400, { ok: false, error: "Type a question." });
  const page = cleanPage(b.page);
  const SITE = await siteFor(store, who, page.url, b.page && b.page.app ? { pkg: s(b.page.app.pkg, 120), name: s(b.page.app.name, 60) } : null);
  if (SITE) page.text = ("THIS SCREEN IS FROM: " + SITE.name + " (" + SITE.type + ", " + (SITE.kind === "app" ? "phone app " : "") + SITE.host + ") — NOT vWork; use this app's own terms." + (SITE.notes ? "\nWHAT THE USER SAYS ABOUT THIS APP: " + SITE.notes : "") + "\n\n" + (page.text || "")).slice(0, 60000);
  let attNotes = [];
  if (b.page && Array.isArray(b.page.files) && b.page.files.length) {   // 📎 attachments read with the page
    let tot = 0; const files = b.page.files.filter((f) => { tot += String(f && f.b64 || "").length; return tot < 5.8e6; });
    const A = readFiles(files); attNotes = A.notes;
    const FT = cleanPage({ tables: A.tables }).tables, big = Math.max(0, ...page.tables.map((x) => x.rows.length));
    page.tables = (FT.length && FT[0].rows.length > big ? FT.concat(page.tables) : page.tables.concat(FT)).slice(0, 12);   // an exported Excel with more rows than the screen goes first
    if (A.text) page.text = (page.text + "\n\nATTACHMENTS:" + A.text).slice(0, 60000);
    page.images = page.images.concat(A.media).slice(-22);
    if (attNotes.length) page.text += "\n(Attachments: " + attNotes.join("; ") + ")";
  }
  if (!page.tables.length && !page.text && !page.images.length && !page.title) return J(400, { ok: false, error: "Nothing to read on this page yet — open a report and press Query first." });
  const nk = `vai:n:${istDay(t)}:${who.app}:${who.key}`, used = ((await store.get(nk)) || { n: 0 }).n;
  if (used >= DAILY) return J(429, { ok: false, error: "Today's limit of " + DAILY + " AI answers is used up. It resets at midnight." });
  const hist = (Array.isArray(b.history) ? b.history : []).slice(-6).map((h) => ({ q: s(h && h.q, 600), a: String((h && h.a) || "").slice(0, 1500) }));
  let r, t0 = Date.now();
  if (b.abi) {   // 🧠 Agile BI
    const sch = await abiSchema(store);
    const r0 = await askAI(env, q, "AGILE BI SCREEN:\n" + pageText(page, 18000) + (b.page && b.page.sql ? "\n\nSQL IN THE EDITOR:\n" + String(b.page.sql).slice(0, 12000) : "") + (b.page && b.page.errs ? "\n\nERROR / MESSAGES ON SCREEN:\n" + String(b.page.errs).slice(0, 3000) : "") + "\n\n" + sch.slice(0, 26000), hist, aiFetch, { system: ABI_SYS, label: "CONTEXT", ctxMax: 48000, maxTokens: 2500, task: "think" });
    if (!r0.ok) return J(502, { ok: false, error: r0.notConfigured ? "AI is not set up yet — HO adds a free key in 🔀 AI Router." : "The AI is busy right now. Try again in a minute." });
    await store.set(nk, { n: used + 1 });
    const id = "va" + t.toString(36) + randomBytes(3).toString("hex"), hk = `vai:h:${who.app}:${who.key}`, H = (await store.get(hk)) || [];
    H.unshift({ id, at: t, title: "Agile BI · " + (page.title || ""), url: page.url, crumbs: page.crumbs, mode: "abi", q: s(q, 300), a: String(r0.text).slice(0, 12000), rows: 0, src: "abi" }); const gone = H.splice(KEEP); await store.set(hk, H); await archiveAdd(store, who, H[0], page);
    await store.set("vai:s:" + id, { tables: page.tables.slice(0, 3), text: String(page.text || "").slice(0, 20000) });
    for (const g of gone) { try { await store.delete("vai:s:" + g.id); } catch (e) { } }
    const old = !b.pv ? "> ⚠️ **Your vivo BI helper (Chrome / Edge) is out of date** — this old panel can read only the rows shown on screen, not all pages. Update it once: BI → ✨ vWork AI → **Use in vWork** → ⬇ Download helper 2.6, unzip over the old folder, then chrome://extensions → ⟳ Reload. From 2.6 the panel updates itself.\n\n" : "";
    return J(200, { ok: true, id, answer: old + r0.text, model: r0.model, left: DAILY - used - 1 });
  }
  const wantCalc = ["calc", "kpi", "status"].includes(mode) || (mode === "ask" && !b.deep && CALC_RX.test(q)) || (["top", "owner", "pend", "cmp"].includes(mode) && (page.images.length > 0 || !page.tables.length));
  if (wantCalc) {   // 🧮 exact maths: screens → tables → calculation steps worked out in code
    try {
      const sm = await smartAsk({ store, env, aiFetch, routerChat, askAI, sha }, page, q, true);
      if (sm && sm.tables && sm.tables.length && !page.tables.length) page.tables = sm.tables;
      if (sm && sm.text) r = { ok: true, text: sm.text, model: sm.model };
    } catch (e) { }
    if (!r && Date.now() - t0 > 13000) return J(504, { ok: false, error: "Reading all those screens took long — tap the question again; the screens are already read, so it will be quick now." });
  }
  if (!r && page.images.length && env && env.__AIR) {   // screenshots of the screen (vChat bubble): a model that reads pictures
    const msgs = []; hist.forEach((h) => { msgs.push({ role: "user", content: h.q }); if (h.a) msgs.push({ role: "assistant", content: h.a }); });
    msgs.push({ role: "user", content: "SCREEN / FILES: " + page.images.length + " screenshot(s), picture(s) or PDF(s), top to bottom (read every word, number and table in them), plus the text the phone could read:\n" + pageText(page, 20000) + "\n\nQUESTION: " + q });
    const x = await routerChat(env.__AIR, { task: "vision", pdf: page.images.some((u) => /^data:application\/pdf/.test(u)), system: VAI_SYSTEM + "\nThe user may send screenshots of vivo's vChat app (chats, Workplace modules, reports). Read them fully, including tables and small numbers. If a screenshot is black or blank, say the screen could not be captured.", messages: msgs, images: page.images, maxTokens: 2200, temperature: 0.4 }, aiFetch, { budgetMs: 26000, callMs: 22000, log: env.__AIRLOG });
    r = x.ok ? { ok: true, text: x.text, model: x.provider + "/" + x.model } : null;
  }
  if (!r) r = await askAI(env, q, pageText(page, 26000) + (page.images.length ? "\n(Screenshots were sent but no AI that reads pictures is set up in 🔀 AI Router — answer from the text only.)" : ""), hist, aiFetch, { system: VAI_SYSTEM, label: "VWORK PAGE DATA", ctxMax: 28000, maxTokens: 2200, task: "think", budgetMs: 25000, callMs: 18000 });
  if (!r.ok) return J(502, { ok: false, error: r.notConfigured ? "AI is not set up yet — HO adds a free key in 🔀 AI Router." : "The AI is busy right now (" + s(r.error, 120) + "). Try again in a minute." });
  await store.set(nk, { n: used + 1 });
  const id = "va" + t.toString(36) + randomBytes(3).toString("hex");
  const rows = page.tables.reduce((a, x) => a + x.rows.length, 0);
  const hk = `vai:h:${who.app}:${who.key}`, H = (await store.get(hk)) || [];
  H.unshift({ id, at: t, title: page.title || "vWork", url: page.url, crumbs: page.crumbs, mode, q: mode === "ask" ? q : (b.q ? s(b.q, 300) : ""), a: String(r.text).slice(0, 12000), rows, src: b.src === "paste" ? "paste" : "vwork" });
  const gone = H.splice(KEEP);
  await store.set(hk, H);
  await archiveAdd(store, who, H[0], Object.assign({}, page, { app: b.page && b.page.app }), SITE ? { src: SITE.kind === "app" ? "Phone app" : "Website", app: SITE.name } : null);   // 🔎 BI AI Search
  { let tot = 0; const keepImg = page.images.filter((u) => /^data:image/.test(u) && (tot += u.length) < 2.5e6).slice(-8);   // kept for 📊 dashboards
    if (page.tables.length || page.text || keepImg.length) await store.set("vai:s:" + id, { tables: page.tables.map((x) => ({ name: x.name, head: x.head, rows: x.rows.slice(0, 10000) })), result: b.result || null, text: String(page.text || "").slice(0, 40000), images: keepImg }); }
  for (const g of gone) { try { await store.delete("vai:s:" + g.id); } catch (e) { } }
  return J(200, { ok: true, id, answer: r.text, model: r.model, left: DAILY - used - 1, att: attNotes });
}

async function prompts(store, who) { const p = await store.get(`vai:pr:${who.app}:${who.key}`); return Array.isArray(p) ? p : []; }

// ---- the ✨ panel inside vWork (token, no BI session) ----

// 💾 Form memory: what the person typed in a website's form, kept per site, so a form that froze can be filled again in one tap
//   vai:fm:<app>:<key>:<host>  { host, title, url, at, fields:[{ k, lab, v, typ, page, at }] }   ·   vai:fmidx:<app>:<key>  [{ host, title, n, at }]
const fmHost = (h) => String(h || "").toLowerCase().replace(/[^a-z0-9.:-]/g, "").slice(0, 120);
function fmClean(L) {
  return (Array.isArray(L) ? L : []).slice(0, 600).map((x) => ({ k: s(x && x.k, 400), lab: s(x && x.lab, 160), v: typeof (x && x.v) === "boolean" ? x.v : String(x && x.v == null ? "" : x.v).slice(0, 2000), vt: s(x && x.vt, 300), typ: s(x && x.typ, 20), page: s(x && x.page, 200), at: +(x && x.at) || 0 })).filter((x) => x.k && x.v !== "");
}
async function fmOp(ctx, who, b) {
  const { store, t } = ctx, base = `vai:fm:${who.app}:${who.key}:`, ik = `vai:fmidx:${who.app}:${who.key}`;
  const idx = (await store.get(ik)) || [];
  const op = b.action.replace(/^vai-(p-)?fm-/, "");
  if (op === "list") return J(200, { ok: true, forms: idx });
  const host = fmHost(b.host); if (!host) return J(400, { ok: false, error: "Which website?" });
  if (op === "get") return J(200, { ok: true, form: (await store.get(base + host)) || null });
  if (op === "del") { await store.delete(base + host); await store.set(ik, idx.filter((x) => x.host !== host)); return J(200, { ok: true }); }
  if (op === "save") {   // merge: newest value of each field wins (the editor in BI sends the whole list with replace:true)
    const old = (await store.get(base + host)) || { host, fields: [] }, M = {};
    if (!b.replace) old.fields.forEach((f) => { M[f.k] = f; });
    fmClean(b.fields).forEach((f) => { if (!M[f.k] || (f.at || t) >= (M[f.k].at || 0) || b.replace) M[f.k] = Object.assign({}, f, { at: f.at || t }); });
    const fields = Object.keys(M).map((k) => M[k]).slice(0, 600), doc = { host, title: s(b.title, 160) || old.title || host, url: s(b.url, 400) || old.url || "", at: t, fields };
    if (JSON.stringify(doc).length > 400000) return J(400, { ok: false, error: "Too much to keep for one site" });
    await store.set(base + host, doc);
    const i2 = idx.filter((x) => x.host !== host); i2.unshift({ host, title: doc.title, url: doc.url, n: fields.length, at: t }); await store.set(ik, i2.slice(0, 100));
    return J(200, { ok: true, n: fields.length, at: t });
  }
  return J(400, { ok: false, error: "Unknown action" });
}
export async function vaiPublic(b, ctx) {
  const { store, t } = ctx;
  const tok = String(b.tok || "");
  if (!/^[A-Za-z0-9_-]{20,80}$/.test(tok)) return J(401, { ok: false, needTok: true, error: "Connect the ✨ panel to your BI login: BI app → ✨ vWork AI." });
  const T = await store.get("vaitok:" + sha(tok));
  if (!T || T.exp < t) return J(401, { ok: false, needTok: true, error: "The ✨ panel was signed out. Open BI app → ✨ vWork AI → Connect again." });
  const rec = await store.get(`user:${T.app}:${T.key}`);
  if (!rec || rec.disabled) return J(401, { ok: false, needTok: true, error: "Your BI account is not active." });
  const who = { app: T.app, key: T.key };
  if (/^vai-p-fm-(get|save|list)$/.test(b.action)) return fmOp(ctx, who, b);   // 💾 form memory (allowed on every website the panel is on)
  if (T.scope === "ff" && b.action !== "vai-p-ping" && b.action !== "vai-p-act") return J(403, { ok: false, error: "On other websites the ✨ panel can only fill forms (📝)." });
  if (b.action === "vai-p-ping") return J(200, { ok: true, name: rec.fullName || rec.username || "", prompts: await prompts(store, who), modes: MODE_LIST, logic: LOGIC, sites: (await userSites(store, who)).filter((x) => x.on && x.kind !== "app").map((x) => ({ name: x.name, host: x.host, type: x.type })) });
  if (b.action === "vai-p-sites") return sitesOp(store, who, b, t);   // the helper's 🌐 settings page (list / add / switch / remove)
  if (b.action === "vai-p-dput") return dput(ctx, who, b);
  if (b.action === "vai-p-act") return act(ctx, who, b);   // 🤖 Do it (web panel)
  if (/^vai-p-(mb-t|mb-x|mb-gl-save|wr-new|wr-get)$/.test(b.action)) {   // 🀄 English on this page · 🛟 War Room, from the ✨ panel
    const a = b.action.slice(6), X = Object.assign({}, ctx, { app: who.app, key: who.key, rec }), B = Object.assign({}, b, { action: a, via: a === "wr-new" ? "panel" : b.via });
    return a[0] === "m" ? (await import("./mb-core.mjs")).mbAction(B, X) : (await import("./wr-core.mjs")).wrAction(B, X);
  }
  if (b.action === "vai-p-ask" || b.action === "vai-p-keep") await loadBig(store, who, b);
  if (b.action === "vai-p-ask") return ask(ctx, who, b);
  if (b.action === "vai-p-logic") return logic(ctx, who, b);
  if (b.action === "vai-p-file") return file(ctx, who, b);
  if (b.action === "vai-p-keep") return keepTable(ctx, who, b);
  if (b.action === "vai-p-uic") { const { addScreen } = await import("./uicap-core.mjs"); const r = await addScreen(ctx.store, who.app + ":" + who.key, b.screen, { set: b.set, name: b.name }); return J(r.ok ? 200 : 400, r); }   // 🎨 screen design from the ✨ panel
  if (/^vai-p-(rep-save|reps|snap|cap-done|pull|menu)$/.test(b.action)) { const { vaiFlowPublic } = await import("./vai-flow.mjs"); return vaiFlowPublic(b, ctx, who); }
  return J(400, { ok: false, error: "Unknown action" });
}
// 💾 / 📥 save a table that was read (vWork panel, phone bubble pages, an exported Excel) into BI history
async function keepTable(ctx, who, b) {
  const { store, t } = ctx;
  {
    const page = cleanPage(b.page), T = page.tables[0]; if (!T || !T.rows.length) return J(400, { ok: false, error: "Nothing read yet — press Query, then try again." });
    const id = "va" + t.toString(36) + randomBytes(3).toString("hex"), hk = `vai:h:${who.app}:${who.key}`, H = (await store.get(hk)) || [];
    const nm = s(b.name || T.name || page.title, 120);
    H.unshift({ id, at: t, title: nm, url: page.url, crumbs: page.crumbs, mode: "data", q: "💾 Saved data", a: "💾 Saved **" + T.rows.length + " rows** × " + T.head.length + " columns from “" + nm + "”" + (page.total ? " (" + page.total + ")" : "") + ".\nColumns: " + T.head.join(", ").slice(0, 1500) + "\n\nAsk anything about it in BI app → ✨ vWork AI → 📋 Ask about report, or download it as Excel.", rows: T.rows.length, src: "keep" });
    const gone = H.splice(KEEP); await store.set(hk, H);
    await store.set("vai:s:" + id, { tables: [{ name: T.name, head: T.head, rows: T.rows.slice(0, 100000) }], text: "" });
    await archiveAdd(store, who, H[0], page);
    for (const g of gone) { try { await store.delete("vai:s:" + g.id); } catch (e) { } }
    return J(200, { ok: true, id, rows: T.rows.length });
  }
}

// ---- BI app / web tool page (logged in) ----
export async function vaiOwner(b, ctx) {
  const { store, t, app, key, rec } = ctx;
  const who = { app, key };
  if (/^vai-fm-(list|get|save|del)$/.test(b.action)) return fmOp(ctx, who, b);   // 💾 form memory — seen and edited in BI → ✨ vWork AI → 📝 Form filler
  if (b.action === "vai-tok-ff") {   // 📝 form filler on any website in the BI browser: a 3-hour token that can only read the screen and plan fills (vai-p-ping / vai-p-act)
    const tok = randomBytes(24).toString("base64url");
    await store.set("vaitok:" + sha(tok), { app, key, name: rec.fullName || rec.username || "", exp: t + 3 * 3600000, scope: "ff" });
    return J(200, { ok: true, tok });
  }
  if (b.action === "vai-tok") {   // a fresh token for the ✨ panel; the previous one stops working
    const old = await store.get(`vaitokof:${app}:${key}`);
    if (old && old.h) { try { await store.delete("vaitok:" + old.h); } catch (e) { } }
    const tok = randomBytes(24).toString("base64url"), h = sha(tok);
    await store.set("vaitok:" + h, { app, key, name: rec.fullName || rec.username || "", exp: t + TOK_MS });
    await store.set(`vaitokof:${app}:${key}`, { h, at: t });
    return J(200, { ok: true, tok, exp: t + TOK_MS });
  }
  if (b.action === "vai-keep") return keepTable(ctx, who, b);
  if (b.action === "vai-uic") { const { addScreen } = await import("./uicap-core.mjs"); const r = await addScreen(store, app + ":" + key, b.screen, { set: b.set, name: b.name }); return J(r.ok ? 200 : 400, r); }   // 🎨 screen design from the phone bubble   // 📥 phone bubble: a table read from app screens / pages
  if (b.action === "vai-ask" && b.fromId) {   // 🔬 analyse a table kept earlier (📥 Table → BI app) — only the person's own
    const H = (await store.get(`vai:h:${app}:${key}`)) || [], id = s(b.fromId, 30), it = H.find((x) => x.id === id);
    if (!it) return J(404, { ok: false, error: "That table is no longer in History" });
    const d = (await store.get("vai:s:" + id)) || {};
    b.page = { title: it.title || "", url: it.url || "", crumbs: it.crumbs || it.title || "", text: d.text || "", tables: (d.tables || []).slice(0, 3) };
  }
  if (b.action === "vai-ask") return ask(ctx, who, b);
  if (/^vai-rx-/.test(b.action)) { const { rxAction } = await import("./autoreply-core.mjs"); return rxAction(b, ctx); }   // 📨 AI Auto Reply & Scheduler
  if (b.action === "vai-agent" || /^vai-ag-/.test(b.action)) { const { agentAction } = await import("./vai-agent.mjs"); return agentAction(b, ctx); }   // 🤖 BI Agent
  if (b.action === "vai-act") return act(ctx, who, b);   // 🤖 Do it (phone bubble)
  if (/^vai-me-(get|set|extract|doc-del)$/.test(b.action)) return meOp(ctx, who, b);   // 🪪 My info (form filler)
  if (/^vai-srch/.test(b.action)) return searchAction(b, ctx, who);   // 🔎 BI AI Search
  if (b.action === "vai-sites") return sitesOp(store, who, b, t);   // 🌐 Apps & websites (BI web / app settings)
  if (b.action === "vai-logic") return logic(ctx, who, b);
  if (b.action === "vai-mcp") {   // 🔌 connector link for Claude / ChatGPT
    const { mcpToken, mcpRevoke, mcpStatus } = await import("./vai-mcp.mjs");
    if (b.op === "make") { const tok = await mcpToken(store, app, key, t); return J(200, { ok: true, url: (ctx.env && ctx.env.SITE_URL || "https://vivo-business-innovation-dashboard-22.netlify.app") + "/api/mcp/" + tok }); }
    if (b.op === "off") { await mcpRevoke(store, app, key); return J(200, { ok: true }); }
    return J(200, Object.assign({ ok: true }, await mcpStatus(store, app, key)));
  }
  if (b.action === "vai-file") return file(ctx, who, b);
  if (/^vai-watch-/.test(b.action)) { const { watchAction } = await import("./watch-core.mjs"); return watchAction(b, ctx, who); }   // ⏱ AI Watch
  if (b.action === "vai-dash") return dash(ctx, who, b);
  if (/^vai-(rep-|snap-|flow-|runs|run-del|askbi)/.test(b.action)) { const { vaiFlowOwner } = await import("./vai-flow.mjs"); return vaiFlowOwner(b, ctx); }
  if (b.action === "vai-meta") return J(200, { ok: true, modes: MODE_LIST, logic: LOGIC, prompts: await prompts(store, who) });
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
    for (const id of ids) { try { await store.delete("vai:s:" + id); await store.delete("vai:d:" + id); } catch (e) { } }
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

// ---------------------------------------------------------------- 🧮 formula templates (exact, no AI) — the Excel gets real formulas
export const LOGIC = [
  { id: "count", n: "Count by a column", d: "How many rows for each value, with % share", f: "=COUNTIF(Data!A:A, value)", a: "Column to group by" },
  { id: "sum", n: "Total by a column", d: "Sum, average and % share of a number column for each group", f: "=SUMIF(Data!A:A, value, Data!B:B)", a: "Group by", b: "Number column" },
  { id: "pivot", n: "Pivot (rows × columns)", d: "Count of rows for every pair of values", f: "=COUNTIFS(Data!A:A, row, Data!B:B, col)", a: "Rows", b: "Columns" },
  { id: "top", n: "Top N", d: "Biggest rows by a number column", f: "=LARGE(Data!B:B, n)", a: "Label column", b: "Number column", k: "N (e.g. 10)" },
  { id: "bottom", n: "Bottom N", d: "Smallest rows by a number column", f: "=SMALL(Data!B:B, n)", a: "Label column", b: "Number column", k: "N (e.g. 10)" },
  { id: "age", n: "Ageing (days pending)", d: "Days since a date: 0–7, 8–15, 16–30, 31–60, 60+ days — optionally only open items", f: "=TODAY()-date", a: "Date column", b: "Status column (optional)" },
  { id: "month", n: "Month-wise trend", d: "Rows (or total of a number column) per month", f: "=COUNTIFS(Data!A:A, \">=\"&start, Data!A:A, \"<\"&end)", a: "Date column", b: "Number column (optional)" },
  { id: "ach", n: "Achievement %", d: "Actual ÷ Target for each row or group, with gap", f: "=Actual/Target", a: "Group / label column", b: "Actual column", c: "Target column" },
  { id: "growth", n: "Growth % (two columns)", d: "Change from an old value column to a new one", f: "=(New-Old)/Old", a: "Label column", b: "Old value column", c: "New value column" },
  { id: "open", n: "Open items by owner", d: "Items not completed / closed / approved / rejected, counted per person or area", f: "=COUNTIFS(Data!A:A, owner, Data!B:B, \"<>Completed\")", a: "Owner / creator / area column", b: "Status column" },
  { id: "dup", n: "Duplicates", d: "Values that appear more than once", f: "=COUNTIF(Data!A:A, value)>1", a: "Column to check" },
  { id: "blank", n: "Blanks per column", d: "Missing values in every column", f: "=COUNTBLANK(Data!A:A)" },
  { id: "stats", n: "Number summary", d: "Total, average, min, max, median of every number column", f: "=SUM / AVERAGE / MIN / MAX / MEDIAN" },
  { id: "find", n: "Filter rows containing…", d: "Only the rows where a column contains your text", f: "=FILTER(Data!A:Z, ISNUMBER(SEARCH(text, Data!A:A)))", a: "Column", k: "Text to find" },
];
const OPEN_RX = /complet|closed|close|approv|reject|done|cancel|finish|resolved|success/i;
const ci = (head, name) => { if (name === "" || name == null) return -1; const i = head.indexOf(name); return i >= 0 ? i : (/^\d+$/.test(String(name)) ? +name : -1); };
const pct = (a, b) => (b ? Math.round(a * 1000 / b) / 10 : 0);
export function runLogic(t, q) {
  const L = LOGIC.find((x) => x.id === q.t); if (!L) return { error: "Pick a formula" };
  const H = t.head, R = t.rows, N = R.length, A = ci(H, q.a), Bi = ci(H, q.b), Ci = ci(H, q.c), K = String(q.k || "").trim();
  if (L.a && !/optional/.test(L.a) && A < 0) return { error: "Choose: " + L.a };
  if (L.b && !/optional/.test(L.b) && Bi < 0) return { error: "Choose: " + L.b };
  if (L.c && Ci < 0) return { error: "Choose: " + L.c };
  const D = (i) => "Data!$" + colL(i) + "$2:$" + colL(i) + "$" + (N + 1), key = (v) => String(v == null ? "" : v).trim() || "(blank)";
  const groups = (i) => { const m = new Map(); R.forEach((r) => { const k = key(r[i]); m.set(k, (m.get(k) || []).concat([r])); }); return m; };
  let head, rows, note = "";
  if (L.id === "count") {
    const g = [...groups(A)].sort((x, y) => y[1].length - x[1].length);
    head = [H[A], "Count", "% share"]; rows = g.map(([k, v], j) => [k, { f: `COUNTIF(${D(A)},A${j + 2})`, v: v.length }, { f: `B${j + 2}/${N}`, v: pct(v.length, N) / 100 }]);
    rows.push(["Total", { f: `SUM(B2:B${g.length + 1})`, v: N }, ""]);
  } else if (L.id === "sum") {
    const g = [...groups(A)].map(([k, v]) => [k, v.reduce((s, r) => s + (nv(r[Bi]) || 0), 0), v.length]).sort((x, y) => y[1] - x[1]), tot = g.reduce((s, x) => s + x[1], 0);
    head = [H[A], "Total " + H[Bi], "Rows", "Average", "% share"]; rows = g.map(([k, s, n], j) => [k, { f: `SUMIF(${D(A)},A${j + 2},${D(Bi)})`, v: s }, { f: `COUNTIF(${D(A)},A${j + 2})`, v: n }, { f: `IFERROR(B${j + 2}/C${j + 2},0)`, v: n ? s / n : 0 }, { f: `IFERROR(B${j + 2}/${tot || 1},0)`, v: tot ? s / tot : 0 }]);
    rows.push(["Total", { f: `SUM(B2:B${g.length + 1})`, v: tot }, { f: `SUM(C2:C${g.length + 1})`, v: N }, "", ""]);
  } else if (L.id === "pivot") {
    const ra = [...groups(A).keys()].slice(0, 200), cb = [...groups(Bi).keys()].slice(0, 30);
    head = [H[A] + " \\ " + H[Bi]].concat(cb, ["Total"]);
    rows = ra.map((a, j) => { const cells = cb.map((b, x) => ({ f: `COUNTIFS(${D(A)},$A${j + 2},${D(Bi)},${colL(x + 1)}$1)`, v: R.filter((r) => key(r[A]) === a && key(r[Bi]) === b).length })); return [a].concat(cells, [{ f: `SUM(B${j + 2}:${colL(cb.length)}${j + 2})`, v: cells.reduce((s, c) => s + c.v, 0) }]); }).sort((x, y) => y[y.length - 1].v - x[x.length - 1].v);
    rows = rows.map((r, j) => r.map((c, x) => (c && c.f ? { f: x === r.length - 1 ? `SUM(B${j + 2}:${colL(cb.length)}${j + 2})` : `COUNTIFS(${D(A)},$A${j + 2},${D(Bi)},${colL(x)}$1)`, v: c.v } : c)));
  } else if (L.id === "top" || L.id === "bottom") {
    const n = Math.max(1, Math.min(200, parseInt(K, 10) || 10)), s = R.map((r) => [r, nv(r[Bi])]).filter((x) => x[1] != null).sort((x, y) => (L.id === "top" ? y[1] - x[1] : x[1] - y[1])).slice(0, n);
    head = ["#", H[A], H[Bi]].concat(H.filter((h, i) => i !== A && i !== Bi).slice(0, 6)); rows = s.map(([r, v], j) => [j + 1, r[A], v].concat(r.filter((c, i) => i !== A && i !== Bi).slice(0, 6)));
  } else if (L.id === "age") {
    const now = Date.now(), B = [[0, 7, "0–7 days"], [8, 15, "8–15 days"], [16, 30, "16–30 days"], [31, 60, "31–60 days"], [61, 1e9, "60+ days"]], open = R.filter((r) => Bi < 0 || !OPEN_RX.test(r[Bi] || "")), days = open.map((r) => { const d = dv(r[A]); return d == null ? null : Math.floor((now - d) / 864e5); }).filter((x) => x != null);
    head = ["Age", "Items", "% share"]; rows = B.map(([a, b, n]) => { const c = days.filter((x) => x >= a && x <= b).length; return [n, c, pct(c, days.length) / 100]; });
    rows.push(["Total" + (Bi >= 0 ? " open" : ""), days.length, 1]); note = "Oldest: " + (days.length ? Math.max(...days) + " days" : "-") + (Bi >= 0 ? " · open = status not like completed / closed / approved / rejected" : "");
  } else if (L.id === "month") {
    const m = {}; R.forEach((r) => { const d = dv(r[A]); if (d == null) return; const k = new Date(d).toISOString().slice(0, 7); m[k] = m[k] || [0, 0]; m[k][0]++; m[k][1] += Bi >= 0 ? nv(r[Bi]) || 0 : 0; });
    const ks = Object.keys(m).sort(); head = ["Month", "Rows"].concat(Bi >= 0 ? ["Total " + H[Bi]] : [], ["Change vs last month"]);
    rows = ks.map((k, j) => [k, m[k][0]].concat(Bi >= 0 ? [m[k][1]] : [], [j ? { f: `IFERROR(${Bi >= 0 ? "C" : "B"}${j + 2}/${Bi >= 0 ? "C" : "B"}${j + 1}-1,"")`, v: (Bi >= 0 ? m[ks[j - 1]][1] : m[ks[j - 1]][0]) ? (Bi >= 0 ? m[k][1] / m[ks[j - 1]][1] : m[k][0] / m[ks[j - 1]][0]) - 1 : "" } : ""]));
  } else if (L.id === "ach") {
    const g = [...groups(A)].map(([k, v]) => [k, v.reduce((s, r) => s + (nv(r[Bi]) || 0), 0), v.reduce((s, r) => s + (nv(r[Ci]) || 0), 0)]).sort((x, y) => (y[2] ? y[1] / y[2] : 0) - (x[2] ? x[1] / x[2] : 0));
    head = [H[A], H[Bi] + " (actual)", H[Ci] + " (target)", "Achievement %", "Gap"]; rows = g.map(([k, a, tg], j) => [k, a, tg, { f: `IFERROR(B${j + 2}/C${j + 2},0)`, v: tg ? a / tg : 0 }, { f: `B${j + 2}-C${j + 2}`, v: a - tg }]);
  } else if (L.id === "growth") {
    head = [H[A], H[Bi], H[Ci], "Change", "Growth %"]; rows = R.map((r) => [r[A], nv(r[Bi]), nv(r[Ci])]).filter((x) => x[1] != null && x[2] != null).sort((x, y) => (y[1] ? (y[2] - y[1]) / Math.abs(y[1]) : 0) - (x[1] ? (x[2] - x[1]) / Math.abs(x[1]) : 0)).map(([k, o, n], j) => [k, o, n, { f: `C${j + 2}-B${j + 2}`, v: n - o }, { f: `IFERROR((C${j + 2}-B${j + 2})/ABS(B${j + 2}),"")`, v: o ? (n - o) / Math.abs(o) : "" }]);
  } else if (L.id === "open") {
    const open = R.filter((r) => !OPEN_RX.test(r[Bi] || "")), m = {}; open.forEach((r) => { const k = key(r[A]); m[k] = (m[k] || 0) + 1; });
    head = [H[A], "Open items", "% of open"]; rows = Object.entries(m).sort((x, y) => y[1] - x[1]).map(([k, n]) => [k, n, pct(n, open.length) / 100]); rows.push(["Total open", open.length, 1]); note = (N - open.length) + " of " + N + " rows are completed / closed / approved / rejected and left out";
  } else if (L.id === "dup") {
    const m = {}; R.forEach((r, i) => { const k = String(r[A] || "").trim(); if (k) (m[k] = m[k] || []).push(i + 2); });
    head = [H[A], "Times", "Rows in Data sheet"]; rows = Object.entries(m).filter((x) => x[1].length > 1).sort((x, y) => y[1].length - x[1].length).map(([k, v], j) => [k, { f: `COUNTIF(${D(A)},A${j + 2})`, v: v.length }, v.slice(0, 20).join(", ")]);
    if (!rows.length) note = "No duplicates in " + H[A];
  } else if (L.id === "blank") {
    head = ["Column", "Blank", "Filled", "% blank"]; rows = H.map((h, i) => { const b = R.filter((r) => String(r[i] == null ? "" : r[i]).trim() === "").length; return [h || "Column " + (i + 1), { f: `COUNTBLANK(${D(i)})`, v: b }, N - b, pct(b, N) / 100]; }).sort((x, y) => y[1].v - x[1].v);
  } else if (L.id === "stats") {
    head = ["Column", "Total", "Average", "Min", "Max", "Median", "Filled"]; rows = colTypes(t).filter((c) => c.type === "num").map((c) => { const a = R.map((r) => nv(r[c.i])).filter((x) => x != null).sort((x, y) => x - y), s = a.reduce((x, y) => x + y, 0), r = D(c.i); return [c.h, { f: `SUM(${r})`, v: s }, { f: `AVERAGE(${r})`, v: a.length ? s / a.length : 0 }, { f: `MIN(${r})`, v: a[0] }, { f: `MAX(${r})`, v: a[a.length - 1] }, { f: `MEDIAN(${r})`, v: a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2 }, { f: `COUNT(${r})`, v: a.length }]; });
    if (!rows.length) note = "No number columns found";
  } else if (L.id === "find") {
    if (!K) return { error: "Type the text to find" };
    const k = K.toLowerCase(); head = H.slice(); rows = R.filter((r) => String(r[A] || "").toLowerCase().indexOf(k) >= 0); note = rows.length + " of " + N + " rows contain “" + K + "” in " + H[A];
  }
  rows = (rows || []).slice(0, 5000);
  return { title: L.n + (A >= 0 ? " · " + H[A] : "") + (Bi >= 0 && L.b ? " · " + H[Bi] : ""), formula: L.f, head, rows, note, n: N };
}
const plainCell = (c) => (c && typeof c === "object" ? (typeof c.v === "number" ? Math.round(c.v * 10000) / 10000 : c.v) : c);
function resultText(res) {
  const show = (c, h) => { const v = plainCell(c); return typeof v === "number" && /%|share|achiev|growth|change/i.test(h || "") && Math.abs(v) <= 50 ? (Math.round(v * 1000) / 10) + "%" : typeof v === "number" ? v.toLocaleString("en-IN") : v; };
  return "## " + res.title + "\n" + (res.note ? res.note + "\n" : "") + "Formula: " + res.formula + " · worked out over " + res.n + " rows\n\n" + res.rows.slice(0, 15).map((r) => "- " + r.map((c, i) => (i ? res.head[i] + ": " : "") + show(c, res.head[i])).join(" · ")).join("\n") + (res.rows.length > 15 ? "\n- … " + (res.rows.length - 15) + " more rows in the Excel" : "");
}
function mainTable(page) { return page.tables.slice().sort((x, y) => y.rows.length - x.rows.length)[0]; }
async function logic(ctx, who, b) {
  const { store, t } = ctx, page = cleanPage(b.page), T = mainTable(page);
  if (!T || !T.rows.length) return J(400, { ok: false, error: "No table to work on — open a report first." });
  const res = runLogic(T, b.spec || {});
  if (res.error) return J(400, { ok: false, error: res.error });
  const text = resultText(res), id = "va" + t.toString(36) + randomBytes(3).toString("hex");
  const hk = `vai:h:${who.app}:${who.key}`, H = (await store.get(hk)) || [];
  H.unshift({ id, at: t, title: page.title || T.name || "vWork", url: page.url, crumbs: page.crumbs, mode: "logic", q: res.title, a: text, rows: T.rows.length, src: b.src === "paste" ? "paste" : "vwork" });
  const gone = H.splice(KEEP); await store.set(hk, H);
  await archiveAdd(store, who, H[0], page);
  await store.set("vai:s:" + id, { tables: [{ name: T.name || "Data", head: T.head, rows: T.rows.slice(0, 10000) }], result: { title: res.title, head: res.head, rows: res.rows, formula: res.formula, note: res.note } });
  for (const g of gone) { try { await store.delete("vai:s:" + g.id); } catch (e) { } }
  return J(200, { ok: true, id, answer: text, result: { title: res.title, head: res.head, rows: res.rows.slice(0, 300).map((r) => r.map(plainCell)), formula: res.formula, note: res.note } });
}
// files from a saved answer: xlsx (Answer + Result with formulas + Data), docx, pdf
async function file(ctx, who, b) {
  const { store } = ctx, H = (await store.get(`vai:h:${who.app}:${who.key}`)) || [], it = H.find((x) => x.id === b.id);
  if (!it) return J(404, { ok: false, error: "Answer not found" });
  const d = (await store.get("vai:s:" + it.id)) || {}, data = (d.tables || [])[0], R = d.result, base = ("vWork_AI_" + String(it.q && it.mode === "logic" ? it.q : it.title || "answer")).replace(/[^A-Za-z0-9]+/g, "_").slice(0, 50);
  const sub = (it.crumbs || it.title || "vWork") + " · " + new Date(it.at + 19800000).toISOString().slice(0, 16).replace("T", " ") + " IST" + (it.rows ? " · " + it.rows + " rows read" : "");
  const tables = (R ? [{ name: R.title, head: R.head, rows: R.rows.map((r) => r.map(plainCell)) }] : []).concat(data ? [Object.assign({ name: "Data" }, data)] : []);
  const fmt = b.fmt === "docx" || b.fmt === "pdf" ? b.fmt : "xlsx";
  let buf, mime, name;
  if (fmt === "xlsx") {
    const sheets = [{ name: "AI answer", head: false, wrap: true, rows: [[it.mode === "logic" ? it.q : "vWork AI"], [sub], [""]].concat(String(it.a).replace(/\*\*/g, "").split("\n").map((l) => [l])) }];
    if (R) sheets.push({ name: "Result", rows: [R.head].concat(R.rows) });
    if (data) sheets.push({ name: "Data", rows: [data.head].concat(data.rows) });
    buf = xlsxFile(sheets); mime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"; name = base + ".xlsx";
  } else if (fmt === "docx") { buf = docxFile({ title: it.mode === "logic" ? it.q : "vWork AI — " + (it.title || ""), sub, text: it.a, tables: tables.slice(0, R ? 1 : 1) }); mime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"; name = base + ".docx"; }
  else { buf = pdfFile({ title: it.mode === "logic" ? it.q : "vWork AI - " + (it.title || ""), sub, text: it.a, tables: tables.slice(0, 1) }); mime = "application/pdf"; name = base + ".pdf"; }
  if (buf.length > 4.5e6) return J(413, { ok: false, error: "The file is too big to send — use ⬇ Excel from 🕘 History in the BI app." });
  return J(200, { ok: true, name, mime, b64: buf.toString("base64"), hindi: fmt === "pdf" && /[ऀ-ॿ]/.test(it.a) });
}

// ---------------------------------------------------------------- 📊 visual dashboard of an answer (KPI cards, charts, tables, indicators)
export const DASH_SYS = `You turn a business answer and its data into a VISUAL DASHBOARD SPEC as JSON for vivo India managers. They must understand it at a glance without reading paragraphs.
Return ONLY JSON:
{"title": "short title", "subtitle": "scope / period / source", "headline": "one sentence verdict",
 "summary": ["core summary: 4-6 short bullet lines, each with a number — what happened, best, weakest, trend, what it means"],
 "kpis": [{"label": "...", "value": "1,23,456 or 36.1%", "sub": "vs last month / target", "trend": "up|down|flat", "status": "good|bad|warn|neutral"}],
 "charts": [{"type": "bar|hbar|line|donut|stacked", "title": "...", "unit": "units / ₹ / %", "labels": ["..."], "series": [{"name": "...", "values": [number,...]}], "note": "one-line takeaway"}],
 "tables": [{"title": "...", "head": ["..."], "rows": [["..."]], "heat": index of the number column to colour or -1, "status": index of a column holding good/bad/warn words or -1}],
 "insights": [{"icon": "one emoji", "text": "short insight with the number", "status": "good|bad|warn|neutral"}],
 "actions": [{"text": "what to do", "owner": "who", "when": "by when", "priority": "High|Medium|Low", "impact": "expected result, short"}]}
Rules: use ONLY numbers that are in the data / answer / screenshots — never invent. 6–8 KPIs. 3–6 charts, each with real numbers, chosen to fit the data: ranking → hbar, share of a whole → donut (≤8 slices), over time → line, comparisons of 2–3 measures → bar with 2–3 series or stacked. 1–3 compact tables (≤15 rows) for comparisons, top/bottom, status. 4–7 insights, 3–6 actions (an action plan, highest priority first). Numbers in "values" are plain numbers (no commas or %). Keep labels short (≤18 characters).`;
function jsonOf(t) { t = String(t || "").replace(/```(json)?/g, ""); const a = t.indexOf("{"), z = t.lastIndexOf("}"); if (a < 0 || z <= a) return null; try { return JSON.parse(t.slice(a, z + 1)); } catch (e) { return null; } }
const st5 = (x) => (["good", "bad", "warn", "neutral"].includes(x) ? x : "neutral");
export function cleanDash(d) {
  if (!d || typeof d !== "object") return null;
  const num = (v) => { const n = typeof v === "number" ? v : nv(v); return n == null || !isFinite(n) ? 0 : n; };
  const out = { title: s(d.title, 90) || "Dashboard", subtitle: s(d.subtitle, 160), headline: s(d.headline, 240), summary: (Array.isArray(d.summary) ? d.summary : []).slice(0, 8).map((x) => s(x, 220)).filter(Boolean),
    kpis: (Array.isArray(d.kpis) ? d.kpis : []).slice(0, 8).map((k) => ({ label: s(k.label, 40), value: s(k.value, 24), sub: s(k.sub, 60), trend: ["up", "down", "flat"].includes(k.trend) ? k.trend : "", status: st5(k.status) })).filter((k) => k.label && k.value),
    charts: (Array.isArray(d.charts) ? d.charts : []).slice(0, 6).map((c) => { const labels = (Array.isArray(c.labels) ? c.labels : []).slice(0, 24).map((l) => s(l, 24)); return { type: ["bar", "hbar", "line", "donut", "stacked"].includes(c.type) ? c.type : "bar", title: s(c.title, 80), unit: s(c.unit, 20), note: s(c.note, 140), labels, series: (Array.isArray(c.series) ? c.series : []).slice(0, 4).map((x) => ({ name: s(x && x.name, 30), values: labels.map((_, i) => num(x && Array.isArray(x.values) ? x.values[i] : 0)) })) }; }).filter((c) => c.labels.length && c.series.length && c.series.some((x) => x.values.some((v) => v))),
    tables: (Array.isArray(d.tables) ? d.tables : []).slice(0, 4).map((t) => ({ title: s(t.title, 80), head: (Array.isArray(t.head) ? t.head : []).slice(0, 8).map((h) => s(h, 30)), rows: (Array.isArray(t.rows) ? t.rows : []).slice(0, 20).map((r) => (Array.isArray(r) ? r : []).slice(0, 8).map((c) => s(c, 40))), heat: Number.isInteger(t.heat) ? t.heat : -1, status: Number.isInteger(t.status) ? t.status : -1 })).filter((t) => t.rows.length),
    insights: (Array.isArray(d.insights) ? d.insights : []).slice(0, 8).map((i) => ({ icon: s(i.icon, 4) || "💡", text: s(i.text, 200), status: st5(i.status) })).filter((i) => i.text),
    actions: (Array.isArray(d.actions) ? d.actions : []).slice(0, 6).map((a) => ({ text: s(a.text, 160), owner: s(a.owner, 40), when: s(a.when, 30), priority: ["High", "Medium", "Low"].includes(a.priority) ? a.priority : "", impact: s(a.impact, 120) })).filter((a) => a.text) };
  return out.kpis.length || out.charts.length ? out : null;
}
// without the AI: a plain dashboard worked out from the biggest table
export function autoDash(T, title) {
  const C = colTypes(T), N = T.rows.length, d = { title: title || "Dashboard", subtitle: N + " rows", headline: "", kpis: [{ label: "Rows", value: N.toLocaleString("en-IN"), sub: T.name || "", trend: "", status: "neutral" }], charts: [], tables: [], insights: [], actions: [] };
  C.filter((c) => c.type === "num").slice(0, 3).forEach((c) => { const a = T.rows.map((r) => nv(r[c.i])).filter((x) => x != null); d.kpis.push({ label: "Total " + c.h, value: Math.round(a.reduce((x, y) => x + y, 0)).toLocaleString("en-IN"), sub: "avg " + fmt(a.reduce((x, y) => x + y, 0) / (a.length || 1)), trend: "", status: "neutral" }); });
  C.filter((c) => c.type === "text" && c.distinct >= 2 && c.distinct <= 30).slice(0, 3).forEach((c, k) => { const m = {}; T.rows.forEach((r) => { const x = String(r[c.i] || "(blank)"); m[x] = (m[x] || 0) + 1; }); const e = Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 12); d.charts.push({ type: k === 0 && e.length <= 8 ? "donut" : "hbar", title: "Rows by " + c.h, unit: "rows", note: e[0][0] + " is the biggest (" + e[0][1] + ")", labels: e.map((x) => x[0].slice(0, 24)), series: [{ name: "Rows", values: e.map((x) => x[1]) }] }); });
  const dc = C.find((c) => c.type === "date"); if (dc) { const m = {}; T.rows.forEach((r) => { const t = dv(r[dc.i]); if (t != null) { const k = new Date(t).toISOString().slice(0, 7); m[k] = (m[k] || 0) + 1; } }); const k = Object.keys(m).sort(); if (k.length > 1) d.charts.push({ type: "line", title: "Rows per month (" + dc.h + ")", unit: "rows", note: "", labels: k, series: [{ name: "Rows", values: k.map((x) => m[x]) }] }); }
  d.tables.push({ title: "First rows", head: T.head.slice(0, 8), rows: T.rows.slice(0, 12).map((r) => r.slice(0, 8)), heat: -1, status: -1 });
  return d;
}
async function dash(ctx, who, b) {
  const { store, t, env, aiFetch, askAI } = ctx, H = (await store.get(`vai:h:${who.app}:${who.key}`)) || [], it = H.find((x) => x.id === b.id);
  if (!it) return J(404, { ok: false, error: "Answer not found" });
  const ck = "vai:d:" + it.id; if (!b.fresh) { const c = await store.get(ck); if (c) return J(200, { ok: true, dash: c, cached: true }); }
  const d = (await store.get("vai:s:" + it.id)) || {}, tables = d.tables || [], R = d.result;
  const page = { title: it.title, crumbs: it.crumbs, tables: (R ? [{ name: R.title, head: R.head, rows: R.rows.map((r) => r.map(plainCell).map(String)) }] : []).concat(tables), text: d.text || "", images: d.images || [] };
  const ctxText = "ANSWER ALREADY GIVEN:\n" + it.a + "\n\n" + pageText(cleanPage(page), 24000);
  let spec = null, model = "";
  const nk = `vai:n:${istDay(t)}:${who.app}:${who.key}`, used = ((await store.get(nk)) || { n: 0 }).n;
  if (used < DAILY) {
    let r = null;
    if (page.images.length && env && env.__AIR) { const x = await routerChat(env.__AIR, { task: "vision", system: DASH_SYS, messages: [{ role: "user", content: ctxText + "\n\nThe screenshots are attached. Build the dashboard JSON." }], images: page.images, json: true, maxTokens: 3500, temperature: 0.3 }, aiFetch, { budgetMs: 26000, callMs: 24000, log: env.__AIRLOG }); if (x.ok) r = { ok: true, text: x.text, model: x.provider + "/" + x.model }; }
    if (!r) r = await askAI(env, "Build the dashboard JSON.", ctxText, [], aiFetch, { system: DASH_SYS, label: "DATA", ctxMax: 30000, maxTokens: 3500, json: true, raw: true, task: "think", budgetMs: 25000, callMs: 22000 });
    if (r && r.ok) { spec = cleanDash(jsonOf(r.text)); model = r.model; if (spec) await store.set(nk, { n: used + 1 }); }
  }
  const BIG = cleanPage(page).tables.sort((x, y) => y.rows.length - x.rows.length)[0];
  if (!spec) { if (BIG && BIG.rows.length) spec = autoDash(BIG, it.title); }
  else if (BIG && BIG.rows.length > 1 && spec.charts.length < 3) { const a = autoDash(BIG, it.title); spec.charts = spec.charts.concat(a.charts).slice(0, 6); }   // more charts, worked out from ALL the rows
  if (spec && !(spec.summary || []).length) spec.summary = String(it.a || "").split("\n").map((l) => l.replace(/^[#>*\-\s•]+/, "").replace(/\*\*/g, "").trim()).filter((l) => l.length > 20 && /\d/.test(l)).slice(0, 5);
  if (!spec) return J(502, { ok: false, error: "Couldn't build a dashboard for this answer right now — try again in a minute." });
  spec.at = t; spec.model = model || "worked out from the table"; spec.src = (it.crumbs || it.title || "") + " · " + new Date(it.at + 19800000).toISOString().slice(0, 16).replace("T", " ") + " IST";
  await store.set(ck, spec);
  return J(200, { ok: true, dash: spec });
}
