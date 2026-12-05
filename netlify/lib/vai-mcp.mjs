// 🔌 BI connector for Claude / ChatGPT (MCP, Streamable HTTP, JSON answers). The person makes a private connector link in
// BI → ✨ vWork AI → 🔌 Connect Claude / ChatGPT; the link holds a secret, so treat it like a password. Read-only: it only gives
// the saved vWork AI answers, the vWork data read with them, and the formula templates. Nothing in vWork or BI is changed.
//   vaimcp:<sha(token)> { app, key, at }     vaimcpof:<app>:<key> { h }
import { createHash, randomBytes } from "node:crypto";
import { LOGIC, runLogic } from "./vai-core.mjs";
const sha = (s) => createHash("sha256").update(String(s)).digest("hex");
const JR = (id, result) => new Response(JSON.stringify({ jsonrpc: "2.0", id, result }), { status: 200, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const JE = (id, code, message) => new Response(JSON.stringify({ jsonrpc: "2.0", id, error: { code, message } }), { status: 200, headers: { "content-type": "application/json" } });
const TXT = (o) => ({ content: [{ type: "text", text: typeof o === "string" ? o : JSON.stringify(o, null, 1) }] });

export async function mcpToken(store, app, key, t) {
  const old = await store.get(`vaimcpof:${app}:${key}`);
  if (old && old.h) { try { await store.delete("vaimcp:" + old.h); } catch (e) { } }
  const tok = "m" + randomBytes(24).toString("base64url"), h = sha(tok);
  await store.set("vaimcp:" + h, { app, key, at: t });
  await store.set(`vaimcpof:${app}:${key}`, { h, at: t });
  return tok;
}
export async function mcpRevoke(store, app, key) {
  const old = await store.get(`vaimcpof:${app}:${key}`);
  if (old && old.h) { try { await store.delete("vaimcp:" + old.h); } catch (e) { } await store.delete(`vaimcpof:${app}:${key}`); }
}
export async function mcpStatus(store, app, key) { const o = await store.get(`vaimcpof:${app}:${key}`); return o ? { on: true, at: o.at } : { on: false }; }

const TOOLS = [
  { name: "list_vwork_answers", description: "List the person's saved vWork AI answers (newest first): id, time, vWork page, question, how many data rows were read. Use it first to find the report the person means.", inputSchema: { type: "object", properties: { limit: { type: "integer", description: "How many (default 20, max 80)" }, search: { type: "string", description: "Only answers whose page or question contains this text" } } } },
  { name: "get_vwork_answer", description: "One saved answer in full: the AI answer text plus the column names and the first rows of the vWork data it was based on, and any formula result.", inputSchema: { type: "object", properties: { id: { type: "string" }, rows: { type: "integer", description: "How many data rows to include (default 100, max 1000)" } }, required: ["id"] } },
  { name: "get_vwork_rows", description: "Page through the full vWork data saved with an answer (up to 10,000 rows were read from all pages of the report).", inputSchema: { type: "object", properties: { id: { type: "string" }, offset: { type: "integer" }, limit: { type: "integer", description: "max 1000" } }, required: ["id"] } },
  { name: "list_formulas", description: "The formula templates that work out exact numbers on vWork data (count by, total by, pivot, ageing, month trend, achievement %, growth %, open items by owner, duplicates, blanks, number summary, filter).", inputSchema: { type: "object", properties: {} } },
  { name: "run_formula", description: "Work out a formula template exactly over ALL saved rows of an answer's vWork data. Columns are given by their exact column names (see get_vwork_answer).", inputSchema: { type: "object", properties: { id: { type: "string" }, template: { type: "string", description: "Template id from list_formulas, e.g. count, sum, pivot, age, month, ach, growth, open, dup, blank, stats, find, top, bottom" }, a: { type: "string" }, b: { type: "string" }, c: { type: "string" }, k: { type: "string", description: "N for top/bottom, or the text for find" } }, required: ["id", "template"] } },
];

export async function mcpHandle(req, store) {
  if (req.method === "GET") return new Response("vivo BI connector — add this link as a custom connector in Claude or ChatGPT.", { status: 405, headers: { allow: "POST" } });
  if (req.method !== "POST") return new Response(null, { status: 405 });
  const tok = (new URL(req.url).pathname.match(/\/api\/mcp\/([A-Za-z0-9_-]{20,80})$/) || [])[1] || "";
  const T = tok ? await store.get("vaimcp:" + sha(tok)) : null;
  let m; try { m = await req.json(); } catch (e) { return JE(null, -32700, "Parse error"); }
  if (Array.isArray(m)) return JE(null, -32600, "Batches are not supported");
  const id = m.id == null ? null : m.id;
  if (m.id == null) return new Response(null, { status: 202 });   // notifications
  if (!T) return JE(id, -32001, "This connector link was switched off or replaced. Make a new one in BI → ✨ vWork AI.");
  const rec = await store.get(`user:${T.app}:${T.key}`);
  if (!rec || rec.disabled) return JE(id, -32001, "The BI account is not active.");
  if (m.method === "initialize") return JR(id, { protocolVersion: (m.params && m.params.protocolVersion) || "2025-06-18", capabilities: { tools: { listChanged: false } }, serverInfo: { name: "vivo-bi-vwork", title: "vivo BI · vWork AI", version: "1.0.0" }, instructions: "Read-only access to " + (rec.fullName || rec.username) + "'s vWork AI answers and the vWork report data read with them (vivo India DMS). Start with list_vwork_answers. Use run_formula for exact counts and totals instead of counting rows yourself." });
  if (m.method === "ping") return JR(id, {});
  if (m.method === "tools/list") return JR(id, { tools: TOOLS });
  if (m.method !== "tools/call") return JE(id, -32601, "Method not found");
  const name = m.params && m.params.name, a = (m.params && m.params.arguments) || {};
  const H = (await store.get(`vai:h:${T.app}:${T.key}`)) || [];
  const pick = async (x) => { const it = H.find((h) => h.id === String(x || "")); if (!it) return null; return { it, d: (await store.get("vai:s:" + it.id)) || {} }; };
  try {
    if (name === "list_vwork_answers") {
      const s = String(a.search || "").toLowerCase(), L = H.filter((h) => !s || (String(h.title) + " " + h.crumbs + " " + h.q).toLowerCase().indexOf(s) >= 0).slice(0, Math.min(80, +a.limit || 20));
      return JR(id, TXT(L.map((h) => ({ id: h.id, time_ist: new Date(h.at + 19800000).toISOString().slice(0, 16).replace("T", " "), page: h.crumbs || h.title, question: h.q || h.mode, rows_read: h.rows, source: h.src === "paste" ? "uploaded / pasted file" : "vWork screen" }))));
    }
    if (name === "get_vwork_answer") {
      const x = await pick(a.id); if (!x) return JR(id, Object.assign(TXT("No answer with that id — use list_vwork_answers."), { isError: true }));
      const T0 = (x.d.tables || [])[0], n = Math.min(1000, +a.rows || 100);
      return JR(id, TXT({ id: x.it.id, page: x.it.crumbs || x.it.title, url: x.it.url, question: x.it.q || x.it.mode, answer: x.it.a, formula_result: x.d.result ? { title: x.d.result.title, head: x.d.result.head, rows: x.d.result.rows.slice(0, 200).map((r) => r.map((c) => (c && typeof c === "object" ? c.v : c))) } : null, data: T0 ? { columns: T0.head, total_rows: T0.rows.length, rows: T0.rows.slice(0, n) } : null }));
    }
    if (name === "get_vwork_rows") {
      const x = await pick(a.id); if (!x || !(x.d.tables || [])[0]) return JR(id, Object.assign(TXT("No data saved with that answer."), { isError: true }));
      const T0 = x.d.tables[0], o = Math.max(0, +a.offset || 0), l = Math.min(1000, +a.limit || 500);
      return JR(id, TXT({ columns: T0.head, total_rows: T0.rows.length, offset: o, rows: T0.rows.slice(o, o + l) }));
    }
    if (name === "list_formulas") return JR(id, TXT(LOGIC.map((L) => ({ template: L.id, name: L.n, what: L.d, excel: L.f, a: L.a || null, b: L.b || null, c: L.c || null, k: L.k || null }))));
    if (name === "run_formula") {
      const x = await pick(a.id); if (!x || !(x.d.tables || [])[0]) return JR(id, Object.assign(TXT("No data saved with that answer."), { isError: true }));
      const r = runLogic(x.d.tables[0], { t: a.template, a: a.a, b: a.b, c: a.c, k: a.k });
      if (r.error) return JR(id, Object.assign(TXT(r.error), { isError: true }));
      return JR(id, TXT({ title: r.title, excel_formula: r.formula, note: r.note, over_rows: r.n, head: r.head, rows: r.rows.slice(0, 500).map((row) => row.map((c) => (c && typeof c === "object" ? c.v : c))) }));
    }
    return JE(id, -32602, "Unknown tool");
  } catch (e) { return JR(id, Object.assign(TXT("Error: " + (e && e.message || e)), { isError: true })); }
}
