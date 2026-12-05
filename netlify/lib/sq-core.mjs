// Agile BI SQL helper (HO). vivo IT's Agile BI needs SQL for every dataset; this tool keeps the list of
// tables + their columns and lets AI write / fix / explain StarRocks SQL in plain English.
//   sq:cols:<table>      { table, cols:[{ n, t, c }], at, by }      columns as pasted from Agile BI
//   sq:q:<userKey>:<id>  { id, title, sql, note, at }               a user's saved queries
import { randomBytes } from "node:crypto";
const J = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const str = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n);
const txt = (v, n) => String(v == null ? "" : v).replace(/\r/g, "").slice(0, n);
const DB = "app_vwork_indwarehouse";
export const SQ_TABLES = [
  ["ta_vk_vbm_query_detail", "VBM query detail", "VBM查询明细", "VBM documents / queries: number, title, creator, status, handler"],
  ["tf_vk_delivery_inbound", "Inbound orders (stock received)", "入库单", "Stock coming in to an agency / store"],
  ["tf_vk_delivery_outbound", "Outbound orders (stock sent)", "出库单", "Stock going out from an agency / store"],
  ["v_td_vk_agency", "Agencies (distributors)", "代理商", "Master list of agencies"],
  ["v_td_vk_employee", "Employee details", "人员明细", "Master list of employees / sales team"],
  ["v_td_vk_pricing", "Product pricing", "产品定价", "Price of each product"],
  ["v_td_vk_product", "Product master", "产品主数据", "Master list of products / models"],
  ["v_td_vk_product_material", "Product → material codes", "产品主数据 → 物料", "Material (SKU / colour / memory) codes under each product"],
  ["v_td_vk_retailer", "Retailers", "零售商", "Master list of retailers (dealers)"],
  ["v_td_vk_store", "Stores", "门店", "Master list of stores (outlets)"],
  ["v_tf_vk_competitors_report", "Competitor tracking — uploads", "竞品追踪 → 上传历史", "Competitor sales reported by the field"],
  ["v_tf_vk_competitors_setting", "Competitor tracking — settings", "竞品追踪 → 竞品设置", "Which competitor brands / models are tracked"],
  ["v_tf_vk_d_sale_active_detail", "Sales detail — activation (system)", "进销存明细 → 销售→后台", "Sell-out counted by the back end (activation)"],
  ["v_tf_vk_d_sale_report_detail", "Sales detail — reported", "进销存明细 → 销售→上报", "Sell-out reported by stores / promoters"]
];
const TN = SQ_TABLES.map((x) => x[0]);
const parse = (s) => { try { return JSON.parse(String(s).replace(/^[^{[]*/, "").replace(/[^}\]]*$/, "")); } catch (e) { return null; } };
const safeSql = (s) => { const q = txt(s, 34000).trim().replace(/;+\s*$/, ""); return /^\s*(select|with)\b/i.test(q) && !/\b(insert|update|delete|drop|alter|truncate|create|grant|revoke|replace\s+into|merge)\b/i.test(q.replace(/'[^']*'/g, "''")) ? q : ""; };

export async function sqAction(b, ctx) {
  const { store, t, app, rec, key, pool, env = {}, askAI, aiFetch } = ctx;
  if (app !== "admin") return J(403, { ok: false, error: "Only HO can use this tool" });
  const EXTRA = ((await store.get("sq:tables:extra")) || []).filter((x) => x && x.name);   // tables HO added (e.g. store relationship, visits, inventory)
  const ALLT = SQ_TABLES.concat(EXTRA.filter((x) => !SQ_TABLES.some((y) => y[0] === x.name)).map((x) => [x.name, x.en, x.zh || "", x.about || "", 1])), TNX = ALLT.map((x) => x[0]);
  const uk = app + ":" + key, by = rec.fullName || rec.username || "";
  const allCols = async () => { const M = {}; (await pool(TNX, 14, (n) => store.get("sq:cols:" + n))).forEach((c) => { if (c && c.cols && c.cols.length) M[c.table] = c; }); return M; };

  if (b.action === "sq-get") {
    const M = await allCols(), mine = (await pool(await store.list("sq:q:" + uk + ":"), 30, (k) => store.get(k))).filter(Boolean).sort((x, y) => y.at - x.at).slice(0, 100);
    return J(200, { ok: true, db: DB, tables: ALLT.map((x) => ({ name: x[0], en: x[1], zh: x[2], about: x[3], added: !!x[4], cols: M[x[0]] ? M[x[0]].cols : [], at: M[x[0]] ? M[x[0]].at : 0 })), saved: mine, ai: !!askAI });
  }
  if (b.action === "sq-cols") {   // { sets: { table: [{n,t,c}] } }
    const sets = b.sets && typeof b.sets === "object" ? b.sets : {}; let n = 0;
    for (const tb of Object.keys(sets)) {
      const name = String(tb).toLowerCase().replace(/^.*\./, ""); if (!TNX.includes(name)) continue;
      const seen = {}, cols = (Array.isArray(sets[tb]) ? sets[tb] : []).map((c) => ({ n: str(c.n, 64).replace(/[^\w]/g, ""), t: str(c.t, 30).toLowerCase(), c: str(c.c, 80) })).filter((c) => c.n && !seen[c.n] && (seen[c.n] = 1)).slice(0, 300);
      if (!cols.length) { await store.delete("sq:cols:" + name); continue; }
      await store.set("sq:cols:" + name, { table: name, cols, at: t, by }); n++;
    }
    return J(200, { ok: true, saved: n });
  }
  if (b.action === "sq-addtable") {   // HO adds a warehouse table that IT has opened (name as in Agile BI)
    const name = str(b.name, 80).toLowerCase().replace(/^.*\./, "").replace(/[^a-z0-9_]/g, "");
    if (!/^[a-z][a-z0-9_]{2,79}$/.test(name)) return J(400, { ok: false, error: "Type the table name as Agile BI shows it, e.g. v_tf_vk_store_relationship" });
    if (b.remove) { await store.set("sq:tables:extra", EXTRA.filter((x) => x.name !== name)); return J(200, { ok: true }); }
    if (SQ_TABLES.some((x) => x[0] === name)) return J(400, { ok: false, error: "That table is already in the list" });
    const L = EXTRA.filter((x) => x.name !== name).concat([{ name, en: str(b.en, 60) || name, about: str(b.about, 160), at: t, by }]).slice(-40);
    await store.set("sq:tables:extra", L); return J(200, { ok: true });
  }
  if (b.action === "sq-save") {
    const sql = txt(b.sql, 34000).trim(); if (!sql) return J(400, { ok: false, error: "Nothing to save" });
    const id = str(b.id, 20) || t.toString(36).toUpperCase() + randomBytes(2).toString("hex");
    await store.set(`sq:q:${uk}:${id}`, { id, title: str(b.title, 90) || "Query", sql, note: txt(b.note, 800), at: t }); return J(200, { ok: true, id });
  }
  if (b.action === "sq-del") { await store.delete(`sq:q:${uk}:${str(b.id, 20)}`); return J(200, { ok: true }); }

  if (b.action === "sq-check") {   // ✅ exact check: every table and column in the SQL against the columns loaded from Agile BI (no AI)
    const sql0 = txt(b.sql, 34000); if (!sql0.trim()) return J(400, { ok: false, error: "Paste the SQL" });
    const M = await allCols(), sql = sql0.replace(/'(?:[^'\\]|\\.)*'/g, "''").replace(/--[^\n]*/g, " ").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/`/g, "");
    const KW = new Set("select from where and or not in is null as on join left right inner outer full cross group by order having limit offset union all distinct case when then else end with asc desc between like ilike exists interval date day month year week quarter hour minute second true false over partition rows range preceding following current row filter within lateral using natural cast convert if ifnull coalesce nullif count sum avg min max round floor ceil ceiling abs concat concat_ws substr substring left right length char_length upper lower trim ltrim rtrim replace date_format str_to_date to_date date_add date_sub datediff now curdate current_date current_timestamp year month day dayofweek weekofyear last_day date_trunc from_unixtime unix_timestamp row_number rank dense_rank lag lead first_value last_value ntile percentile_approx group_concat any_value cast varchar int bigint decimal double float string datetime timestamp char signed unsigned array split_part regexp_extract regexp_replace instr locate lpad rpad greatest least sqrt power mod truncate approx_count_distinct bitmap_union_count hll_union_agg json_extract get_json_string get_json_int".split(" "));
    const tables = [], unknownTables = [], alias = {}, ignore = new Set();
    for (const m of sql.matchAll(/\b([a-z_][a-z0-9_]*)\s+as\s*\(/gi)) ignore.add(m[1].toLowerCase());   // CTE names
    for (const m of sql.matchAll(/\bas\s+([a-z_][a-z0-9_]*)/gi)) ignore.add(m[1].toLowerCase());      // column / table aliases
    for (const m of sql.matchAll(/\)\s*(?:as\s+)?([a-z_][a-z0-9_]*)/gi)) ignore.add(m[1].toLowerCase()); // sub-query aliases
    for (const m of sql.matchAll(/\b(from|join)\s+([a-z0-9_.]+)(?:\s+(?:as\s+)?([a-z_][a-z0-9_]*))?/gi)) {
      const name = m[2].toLowerCase().replace(/^.*\./, ""); if (ignore.has(name)) continue;
      if (TNX.includes(name)) { if (!tables.includes(name)) tables.push(name); } else if (!unknownTables.includes(name)) unknownTables.push(name);
      alias[name] = name; if (m[3] && !KW.has(m[3].toLowerCase())) { alias[m[3].toLowerCase()] = name; ignore.add(m[3].toLowerCase()); }
    }
    const colsOf = (tb) => (M[tb] ? M[tb].cols.map((c) => c.n.toLowerCase()) : null);
    const lev = (a, b2) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b2.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b2.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b2[j - 1] ? 0 : 1)); return d[a.length][b2.length]; };
    const near = (c, L) => L.map((x) => [x, lev(c, x) - (x.includes(c) || c.includes(x) ? 2 : 0)]).sort((p, q) => p[1] - q[1]).filter((x) => x[1] <= Math.max(3, c.length / 3)).slice(0, 3).map((x) => x[0]);
    const problems = [], seen = new Set();
    for (const m of sql.matchAll(/\b([a-z_][a-z0-9_]*)\.([a-z_][a-z0-9_]*)\b/gi)) {
      const a2 = m[1].toLowerCase(), c = m[2].toLowerCase(); if (a2 === DB || seen.has(a2 + "." + c)) continue; seen.add(a2 + "." + c);
      const tb = alias[a2]; if (!tb) { if (!ignore.has(a2)) problems.push({ ref: m[0], msg: "“" + m[1] + "” is not a table or alias in this query" }); continue; }
      const L = colsOf(tb); if (L && !L.includes(c)) problems.push({ ref: m[0], msg: "column not in " + tb, suggest: near(c, L) });
    }
    const refd = tables.filter((tb) => colsOf(tb)), allC = new Set(refd.flatMap((tb) => colsOf(tb)));
    const bare = sql.replace(/\b[a-z_][a-z0-9_]*\.[a-z_][a-z0-9_]*\b/gi, " ").replace(/\b[a-z0-9_]+\s*\(/gi, "(").replace(/\b(from|join)\s+[a-z0-9_.]+(\s+(as\s+)?[a-z_][a-z0-9_]*)?/gi, " ");
    if (refd.length === tables.length && tables.length) for (const m of bare.matchAll(/\b([a-z_][a-z0-9_]*)\b/gi)) {
      const w = m[1].toLowerCase(); if (KW.has(w) || ignore.has(w) || alias[w] || seen.has("~" + w) || /^\d/.test(w)) continue; seen.add("~" + w);
      if (!allC.has(w)) problems.push({ ref: m[1], msg: "column not found in " + tables.join(", "), suggest: near(w, [...allC]) });
    }
    return J(200, { ok: true, tables, unknownTables, noCols: tables.filter((tb) => !colsOf(tb)), problems: problems.slice(0, 40) });
  }
  if (b.action === "sq-ai") {
    if (!askAI) return J(400, { ok: false, error: "AI is not set up yet." });
    const M = await allCols(), mode = b.mode, pick = (Array.isArray(b.tables) ? b.tables : []).filter((n) => TNX.includes(n));
    const use = pick.length ? pick : TNX;
    let schema = ALLT.filter((x) => use.includes(x[0])).map((x) => {
      const c = M[x[0]];
      return DB + "." + x[0] + " — " + x[1] + " (" + x[2] + "). " + x[3] + "\n  " + (c ? "COLUMNS: " + c.cols.map((k) => k.n + (k.t ? ":" + k.t : "") + (k.c ? "[" + k.c + "]" : "")).join(", ") : "COLUMNS: NOT KNOWN YET");
    }).join("\n");
    if (schema.length > 13500) schema = ALLT.filter((x) => use.includes(x[0])).map((x) => { const c = M[x[0]]; return DB + "." + x[0] + " — " + x[1] + "\n  " + (c ? "COLUMNS: " + c.cols.map((k) => k.n + (k.c ? "[" + k.c.slice(0, 18) + "]" : "")).join(", ") : "COLUMNS: NOT KNOWN YET"); }).join("\n").slice(0, 13500);
    const base = "You write SQL for vivo India's Agile BI tool. Database engine: StarRocks (MySQL-style syntax; use date_format, date_trunc, datediff, ifnull, count(distinct …)). The user knows no SQL and is on the sales Business Innovation team. RULES: only SELECT statements. Always write tables with the full name " + DB + ".table_name and give short aliases. Use ONLY tables and columns listed under TABLES, spelled exactly; the text in [brackets] is the column's meaning (often Chinese). Columns listed under a table are exact — use them as spelled. If a table you need shows COLUMNS: NOT KNOWN YET (or a needed column is missing), STILL write the full query using the most likely vWork warehouse column names (lower snake_case, e.g. imei, model_name, product_code, brand_name, state_name, city_name, agency_code, agency_name, store_code, store_name, retailer_code, employee_code, qty, active_date / sale_date / report_date, create_time, status, price), put EVERY such guessed column in \"guessed\" as table.column, and list the table in \"need\". Never guess when the real column list is given. Give result columns clear English names with AS. A dataset should be aggregated or limited to the needed columns and a sensible date range, not select * on a big table. Reply with JSON only.";
    let sys, q, ctxText = schema, max = 2200;
    if (mode === "write") { sys = base + ' JSON shape: {"title":"short name for the dataset","sql":"the query, formatted on several lines","explain":"3-5 short plain-English sentences: what it returns and how","uses":["table_name"],"chart":"which chart to build in Agile BI with which column as dimension and which as value","checks":["things the user should verify, e.g. an assumed status value or join key"],"need":["table_name whose columns are needed first"],"guessed":["table.column names you guessed"]}'; q = txt(b.q, 700); if (q.length < 6) return J(400, { ok: false, error: "Describe what you want to see" }); }
    else if (mode === "fix") { const sql = txt(b.sql, 6000), err = txt(b.err, 1200); if (!sql) return J(400, { ok: false, error: "Paste the SQL" }); sys = base + ' The user ran a query in Agile BI and got an error or a wrong result. Correct it. JSON shape: {"title":"","sql":"corrected query","explain":"what was wrong and what changed, in plain English","uses":[],"chart":"","checks":[],"need":[]}'; ctxText = ("SQL:\n" + sql + "\n\nERROR OR PROBLEM:\n" + (err || "(not given)") + "\n\nTABLES:\n" + schema).slice(0, 13900); q = "Fix this query."; }
    else if (mode === "explain") { const sql = txt(b.sql, 7000); if (!sql) return J(400, { ok: false, error: "Paste the SQL" }); sys = "You explain SQL (StarRocks) to a sales manager who knows no SQL. Reply with JSON only: {\"explain\":\"plain English, step by step, max 8 short sentences\",\"checks\":[\"risks or things to verify\"]}"; ctxText = ("SQL:\n" + sql + "\n\nTABLES:\n" + schema).slice(0, 13900); q = "Explain this query."; }
    else if (mode === "ideas") { sys = base.replace("Reply with JSON only.", "") + ' Suggest useful datasets / dashboards the sales BI team can build from the tables whose columns are known. Reply with JSON only: {"ideas":[{"title":"…","ask":"the plain-English request the user can send to get the SQL, max 25 words","why":"one line"}]} with 8 ideas.'; q = "Suggest ideas."; max = 1800; }
    else return J(400, { ok: false, error: "Unknown mode" });
    const r = await askAI(env, q, ctxText, mode === "write" ? b.history : [], aiFetch, { system: sys, label: mode === "fix" || mode === "explain" ? "INPUT" : "TABLES", json: true, maxTokens: mode === "write" || mode === "fix" ? Math.max(max, 3000) : max });
    if (!r.ok) return J(502, { ok: false, error: r.error || "AI didn't answer — try again." });
    const j = parse(r.text); if (!j) return J(502, { ok: false, error: "The AI answer wasn't readable — try again." });
    if (mode === "ideas") return J(200, { ok: true, ideas: (Array.isArray(j.ideas) ? j.ideas : []).slice(0, 10).map((x) => ({ title: str(x.title, 70), ask: str(x.ask, 240), why: str(x.why, 140) })).filter((x) => x.ask) });
    const list = (a, n, len) => (Array.isArray(a) ? a : []).map((x) => str(x, len)).filter(Boolean).slice(0, n);
    if (mode === "explain") return J(200, { ok: true, out: { explain: txt(j.explain, 1500), checks: list(j.checks, 6, 200) } });
    let sql = safeSql(j.sql || ""); const need = list(j.need, 14, 60).map((n) => n.replace(/^.*\./, "")).filter((n) => TNX.includes(n));
    // a column the AI used that is not in the saved list is flagged, never silently accepted
    const warn = [];
    if (sql) {
      const used = TNX.filter((n) => new RegExp("\\b" + n + "\\b", "i").test(sql));
      used.forEach((n) => { if (!M[n] && !need.includes(n)) need.push(n); });
      if (j.sql && !sql) warn.push("The AI returned something that is not a plain SELECT, so it was dropped.");
      const other = (sql.match(new RegExp(DB + "\\.(\\w+)", "gi")) || []).map((x) => x.split(".")[1].toLowerCase()).filter((n) => !TNX.includes(n));
      if (other.length) { warn.push("It used a table that is not in your list: " + [...new Set(other)].join(", ")); }
    } else if (j.sql) warn.push("The AI returned something that is not a plain SELECT, so it was dropped.");
    return J(200, { ok: true, out: { title: str(j.title, 80), sql, explain: txt(j.explain, 1500), uses: list(j.uses, 14, 60), chart: str(j.chart, 300), checks: list(j.checks, 8, 220).concat(warn), need, guessed: list(j.guessed, 40, 80) } });
  }
  return J(400, { ok: false, error: "Unknown action" });
}
