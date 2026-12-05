// 🧮 Exact maths for vWork / vChat AI. The AI does NOT add up numbers itself:
//  1. EXTRACT: the screens (screenshots + phone text) become clean tables — chat lists, report KPIs, chart points — duplicates
//     from overlapping scrolls removed. Kept for later questions on the same screens.
//  2. PLAN: the AI turns the question into calculation steps (count / sum / group / difference / % …) on those tables.
//  3. RUN: the steps are worked out here in code, exactly, and the numbers are filled into the answer.

const S = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n || 200);
export function num(v) {
  if (typeof v === "number") return isFinite(v) ? v : null;
  let t = String(v == null ? "" : v).trim().toLowerCase().replace(/[,₹\s]|rs\.?|inr/g, "");
  let m = 1;
  if (/cr(ore)?s?$/.test(t)) { m = 1e7; t = t.replace(/cr(ore)?s?$/, ""); }
  else if (/(l|lakh|lac|lakhs)$/.test(t)) { m = 1e5; t = t.replace(/(l|lakh|lac|lakhs)$/, ""); }
  else if (/k$/.test(t)) { m = 1e3; t = t.slice(0, -1); }
  t = t.replace(/%$/, "").replace(/^\+/, "");
  if (/^\(?-?\d+(\.\d+)?\)?$/.test(t)) { const n = +t.replace(/[()]/g, ""); return (/^\(/.test(t) ? -n : n) * m; }
  return null;
}
export const CALC_RX = /how many|how much|count|total|sum\b|add up|average|\bavg\b|mean|median|difference|differ|compare|comparison|vs\.?\b|versus|more than|less than|greater|fewer|percent|percentage|%|ratio|share|growth|increase|decrease|drop|highest|lowest|\bmax|\bmin|top \d|bottom \d|rank|number of|\bno\.? ?of\b|unread|kitne|kitna|kitni|kul\b|jod|ginti|sabse|zyada|kam\b|calculate|formula|tally|breakdown|split|by type|group|individual/i;

export const CALC_HELP = `CALCULATION STEPS ("calcs") — each step is one object:
{"id":"c1","label":"short label","op":"count|sum|avg|min|max|median|distinct|list|group_count|group_sum|group_avg|add|diff|ratio|pct","table":"table name","col":"column","by":"column to group by","where":[{"col":"column","op":"eq|ne|contains|not_contains|gt|gte|lt|lte|empty|not_empty","value":"..."}],"a":"id of an earlier step","b":"id of an earlier step or a number"}
- count: rows (after "where"). sum/avg/min/max/median: of "col". distinct: number of different values in "col". list: the values of "col" (max 40).
- group_count: rows per value of "by". group_sum / group_avg: "col" per value of "by".
- add / diff (a − b) / ratio (a ÷ b) / pct (a ÷ b × 100) combine earlier steps (or a number in "b").
- Use the exact table and column names given. Use "where" to filter (e.g. Unread gt 0, Type eq group).
ANSWER: write the final answer in Markdown and put {c1}, {c2} … wherever a calculated number or breakdown goes. NEVER type a number you would have to count or add yourself — always use a step.`;

const EXTRACT_SYS = `You read screens from vivo India's apps (vChat chat lists and chats, Workplace modules, vWork / BI reports, dashboards, charts) — as screenshots, as text the phone read, or both.
STEP 1 — EXTRACT everything on the screens into tables:
- The screens may overlap (the person scrolled). List every item ONCE.
- Chat list: one row per chat with columns Name, Type, Last sender, Last message, Time, Unread. Type = "group" if it is a group / team chat (a group name like Team / Group / Update / State / BI / National / vWork, the last message starts with "Someone: ", or a group icon or member count shows), otherwise "individual". Unread = the number on the red badge (0 if no badge; a red dot without number = 1).
- Chat messages: one row per message: Sender, Time, Message.
- Report / KPI cards: one row per figure: Section, Metric, Value, Unit, Period / Compared to.
- Tables on screen: copy them as tables.
- Charts / graphs: one row per point: Chart, Label (x-axis / slice), Series, Value, Estimated ("no" if a data label shows the value, "yes" if read from the axis).
- Values: plain numbers in number columns (no commas; 1.2L → 120000, 3.4Cr → 34000000, 45% → 45).
STEP 2 — if a QUESTION is given, plan the exact calculations for it.
${CALC_HELP}
Return ONLY JSON: {"tables":[{"name":"...","kind":"chat_list|messages|kpis|table|chart|other","head":["..."],"rows":[["..."]]}],"calcs":[...],"answer":"..."}`;

const PLAN_SYS = `You answer questions about tables read from vivo India's app screens (vChat / vWork). Plan the exact calculations, then write the answer with placeholders.
${CALC_HELP}
Return ONLY JSON: {"calcs":[...],"answer":"..."}. If the question needs no numbers, return {"calcs":[],"answer":"..."} with the answer written from the tables.`;

function jsonOf(t) { t = String(t || "").replace(/```(json)?/gi, ""); const a = t.indexOf("{"), z = t.lastIndexOf("}"); if (a < 0 || z <= a) return null; try { return JSON.parse(t.slice(a, z + 1)); } catch (e) { return null; } }
export function cleanTables(T) {
  return (Array.isArray(T) ? T : []).slice(0, 12).map((t) => {
    const head = (Array.isArray(t && t.head) ? t.head : []).slice(0, 30).map((h) => S(h, 60));
    const seen = new Set(), rows = [];
    (Array.isArray(t && t.rows) ? t.rows : []).forEach((r) => { if (!Array.isArray(r)) return; const row = head.map((_, i) => S(r[i], 300)); const k = row.join("\u0001").toLowerCase(); if (!row.some(Boolean) || seen.has(k)) return; seen.add(k); rows.push(row); });
    return { name: S(t && t.name, 80) || "Table", kind: S(t && t.kind, 20), head, rows: rows.slice(0, 5000) };
  }).filter((t) => t.head.length && t.rows.length);
}
// the phone's "[ROW] a | b | c" lines (one per list item) → a table
export function rowsFromText(text) {
  const L = String(text || "").split("\n").filter((l) => /^\[ROW\] /.test(l)).map((l) => l.slice(6).split(" | ").map((x) => x.trim()));
  if (L.length < 3) return null;
  const w = Math.min(10, Math.max(...L.map((r) => r.length))), seen = new Set(), rows = [];
  L.forEach((r) => { const k = r.join("|").toLowerCase(); if (seen.has(k)) return; seen.add(k); rows.push(Array.from({ length: w }, (_, i) => r[i] || "")); });
  return { name: "Rows on screen", kind: "list", head: Array.from({ length: w }, (_, i) => "Field " + (i + 1)), rows };
}

// ---------------------------------------------------------------- running the steps
function pickTable(T, name) { if (!T.length) return null; if (name != null) { const n = String(name).toLowerCase(); const t = T.find((x) => x.name.toLowerCase() === n) || T.find((x) => x.name.toLowerCase().includes(n) || n.includes(x.name.toLowerCase())); if (t) return t; if (/^\d+$/.test(String(name)) && T[+name]) return T[+name]; } return T.slice().sort((a, b) => b.rows.length - a.rows.length)[0]; }
function pickCol(t, c) { if (c == null || c === "") return -1; const n = String(c).toLowerCase().trim(); let i = t.head.findIndex((h) => h.toLowerCase() === n); if (i < 0) i = t.head.findIndex((h) => h.toLowerCase().includes(n) || n.includes(h.toLowerCase())); return i; }
function test(cell, op, val) {
  const c = String(cell == null ? "" : cell).trim(), cl = c.toLowerCase(), vl = String(val == null ? "" : val).toLowerCase().trim(), cn = num(c), vn = num(val);
  switch (op) {
    case "eq": return cn != null && vn != null ? cn === vn : cl === vl;
    case "ne": return cn != null && vn != null ? cn !== vn : cl !== vl;
    case "contains": return cl.includes(vl);
    case "not_contains": return !cl.includes(vl);
    case "gt": return cn != null && vn != null && cn > vn;
    case "gte": return cn != null && vn != null && cn >= vn;
    case "lt": return cn != null && vn != null && cn < vn;
    case "lte": return cn != null && vn != null && cn <= vn;
    case "empty": return !c;
    case "not_empty": return !!c;
    default: return true;
  }
}
const r2 = (n) => Math.round(n * 100) / 100;
export function runCalcs(T, calcs) {
  const out = {}, list = [];
  (Array.isArray(calcs) ? calcs : []).slice(0, 30).forEach((c, k) => {
    const id = S(c && c.id, 12) || "c" + (k + 1), op = S(c && c.op, 20), label = S(c && c.label, 80) || id;
    let res = { id, label, op, value: null, note: "" };
    try {
      if (["add", "diff", "ratio", "pct"].includes(op)) {
        const A = out[c.a] ? out[c.a].value : num(c.a), Bv = out[c.b] ? out[c.b].value : num(c.b);
        if (typeof A !== "number" || typeof Bv !== "number") res.note = "missing input";
        else res.value = op === "add" ? A + Bv : op === "diff" ? A - Bv : Bv === 0 ? null : op === "ratio" ? A / Bv : A / Bv * 100;
        if (op === "pct" && typeof res.value === "number") res.unit = "%";
      } else {
        const t = pickTable(T, c.table); if (!t) throw new Error("no table");
        res.table = t.name;
        let rows = t.rows;
        let bad = false;
        (Array.isArray(c.where) ? c.where : []).forEach((w) => { const ci = pickCol(t, w && w.col); if (ci < 0) { res.note += "column “" + S(w && w.col, 30) + "” not found; "; bad = true; return; } rows = rows.filter((r) => test(r[ci], w.op, w.value)); });
        if (bad) throw new Error("can't filter");
        const ci = pickCol(t, c.col), bi = pickCol(t, c.by), vals = ci >= 0 ? rows.map((r) => num(r[ci])).filter((x) => x != null) : [];
        if (op === "count") res.value = rows.length;
        else if (["sum", "avg", "min", "max", "median"].includes(op)) {
          if (ci < 0) throw new Error("column “" + S(c.col, 30) + "” not found");
          const sum = vals.reduce((a, b) => a + b, 0), srt = vals.slice().sort((a, b) => a - b);
          res.value = !vals.length ? 0 : op === "sum" ? sum : op === "avg" ? sum / vals.length : op === "min" ? srt[0] : op === "max" ? srt[srt.length - 1] : (srt.length % 2 ? srt[(srt.length - 1) / 2] : (srt[srt.length / 2 - 1] + srt[srt.length / 2]) / 2);
          res.n = vals.length;
        } else if (op === "distinct") { if (ci < 0) throw new Error("column not found"); res.value = new Set(rows.map((r) => String(r[ci]).trim().toLowerCase()).filter(Boolean)).size; }
        else if (op === "list") { if (ci < 0) throw new Error("column not found"); res.list = rows.map((r) => r[ci]).filter(Boolean).slice(0, 40); res.value = res.list.length; }
        else if (["group_count", "group_sum", "group_avg"].includes(op)) {
          if (bi < 0) throw new Error("group column “" + S(c.by, 30) + "” not found");
          const m = new Map();
          rows.forEach((r) => { const key = String(r[bi] || "(blank)").trim() || "(blank)", g = m.get(key) || { n: 0, s: 0, c: 0 }; g.n++; const v = ci >= 0 ? num(r[ci]) : null; if (v != null) { g.s += v; g.c++; } m.set(key, g); });
          res.groups = [...m.entries()].map(([k2, g]) => [k2, op === "group_count" ? g.n : op === "group_sum" ? g.s : (g.c ? g.s / g.c : 0)]).sort((a, b) => b[1] - a[1]).slice(0, 40);
          res.value = res.groups.reduce((a, g) => a + g[1], 0);
          if (op === "group_avg") res.value = null;
        } else throw new Error("unknown step “" + op + "”");
        res.rows = rows.length;
      }
    } catch (e) { res.note += e.message; }
    out[id] = res; list.push(res);
  });
  return list;
}
const fmtN = (v, unit) => (typeof v !== "number" || !isFinite(v) ? "—" : (Math.abs(v) >= 1000 ? r2(v).toLocaleString("en-IN") : String(r2(v))) + (unit === "%" ? "%" : ""));
function showRes(r) {
  if (r.groups) return r.groups.map((g) => g[0] + ": **" + fmtN(g[1]) + "**").join(", ");
  if (r.list) return r.list.join(", ");
  return "**" + fmtN(r.value, r.unit) + "**";
}
export function fillAnswer(tpl, res, T) {
  const by = {}; res.forEach((r) => (by[r.id] = r));
  let txt = String(tpl || "").replace(/\{(\w+)\}/g, (m, id) => (by[id] ? showRes(by[id]).replace(/^\*\*(.*)\*\*$/, "$1") : m));
  txt = txt.replace(/\*\*\*\*/g, "");
  const lines = res.filter((r) => !r.groups && !r.list).map((r) => "| " + r.label + " | " + fmtN(r.value, r.unit) + (r.note ? " ⚠ " + r.note : "") + " |");
  const groups = res.filter((r) => r.groups && r.groups.length).map((r) => "\n\n**" + r.label + "**\n\n| " + "Group | " + (r.op === "group_count" ? "Count" : r.op === "group_sum" ? "Total" : "Average") + " |\n|---|---|\n" + r.groups.map((g) => "| " + g[0] + " | " + fmtN(g[1]) + " |").join("\n"));
  const src = T.map((t) => t.name + " (" + t.rows.length + " rows)").join(", ");
  return txt + (lines.length ? "\n\n**🧮 Worked out exactly**\n\n| Calculation | Result |\n|---|---|\n" + lines.join("\n") : "") + groups.join("\n") + "\n\n_Read from: " + src + " · duplicates from overlapping screens removed._";
}

// ---------------------------------------------------------------- the whole flow
// returns { text, tables, model } or null (then the normal answer path is used)
export async function smartAsk({ store, env, aiFetch, routerChat, askAI, sha }, page, q, wantCalc) {
  let T = cleanTables(page.tables), plan = null, model = "";
  const xkey = page.images.length || (!T.length && page.text) ? "vai:x:" + sha(page.images.map((u) => u.length + u.slice(40, 120) + u.slice(-60)).join("|") + "#" + String(page.text || "").length + String(page.text || "").slice(0, 400)) : "";
  if (!T.length && xkey) { const c = await store.get(xkey); if (c && c.tables) T = c.tables; }
  if (!T.length) { const rt = rowsFromText(page.text); if (rt && !page.images.length) T = [rt]; }
  if (!T.length) {   // extract the screens (+ plan this question in the same call)
    const content = "PHONE TEXT (may be partial):\n" + String(page.text || "").slice(0, 18000) + "\n\nQUESTION: " + q;
    let x = null;
    if (page.images.length && env && env.__AIR) x = await routerChat(env.__AIR, { task: "vision", system: EXTRACT_SYS, messages: [{ role: "user", content: page.images.length + " screenshot(s) attached, in order.\n" + content }], images: page.images, json: true, maxTokens: 6000, temperature: 0.1 }, aiFetch, { budgetMs: 24000, callMs: 23000, log: env.__AIRLOG });
    else { const r = await askAI(env, content, "", [], aiFetch, { system: EXTRACT_SYS, json: true, raw: true, maxTokens: 6000, task: "think", budgetMs: 22000, callMs: 20000 }); x = r && r.ok ? { ok: true, text: r.text, provider: "", model: r.model } : null; }
    if (!x || !x.ok) return null;
    const j = jsonOf(x.text); if (!j) return null;
    T = cleanTables(j.tables); model = (x.provider ? x.provider + "/" : "") + x.model;
    if (!T.length) return null;
    if (xkey) await store.set(xkey, { tables: T, at: Date.now() });
    plan = { calcs: j.calcs, answer: j.answer };
  }
  if (!wantCalc && plan == null) return { text: null, tables: T, model };   // tables only (the normal answer uses them)
  if (!plan || !Array.isArray(plan.calcs)) {   // plan this question on the tables we have
    const schema = T.map((t) => "TABLE \"" + t.name + "\" (" + t.rows.length + " rows) columns: " + t.head.map((h) => "\"" + h + "\"").join(", ") + "\nfirst rows:\n" + t.rows.slice(0, 8).map((r) => r.join(" | ")).join("\n")).join("\n\n");
    const r = await askAI(env, "QUESTION: " + q, schema, [], aiFetch, { system: PLAN_SYS, label: "TABLES", json: true, raw: true, maxTokens: 1800, task: "think", budgetMs: 18000, callMs: 15000 });
    if (!r || !r.ok) return { text: null, tables: T, model };
    plan = jsonOf(r.text); model = model || r.model;
    if (!plan) return { text: null, tables: T, model };
  }
  const calcs = Array.isArray(plan.calcs) ? plan.calcs : [];
  if (!calcs.length) return plan.answer ? { text: String(plan.answer), tables: T, model } : { text: null, tables: T, model };
  const res = runCalcs(T, calcs);
  return { text: fillAnswer(plan.answer || res.map((r) => "- " + r.label + ": {" + r.id + "}").join("\n"), res, T), tables: T, model, calcs: res };
}
