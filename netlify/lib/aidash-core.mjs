// 📊 AI dashboard for the analysis tools (shared page script: /aidash.js).
// The page reads the chosen tabs (text + every table row) — or, for Competition analysis, the server adds the full saved
// research — and AI turns them into one visual dashboard spec (same spec as the vWork AI dashboards: KPIs, charts, tables,
// insights, action plan). Without the AI (or if it fails) a plain dashboard is worked out from the biggest table.
// Storage: aid:h:<app>:<userKey>  [{ id, tool, title, at, parts }]   (last 30)   ·   aid:d:<id>  spec   ·   aid:n:<day>:<app>:<userKey> daily count
import { createHash, randomBytes } from "node:crypto";
import { DASH_SYS, cleanDash, autoDash } from "./vai-core.mjs";
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const str = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n);
const DAILY = 60;
const TOOLS = { apilogs: "API logs of the affordability partner APIs (old IMEI Query System Opera Logs / new vWork EMI log): success vs failure, root causes, partner fixes", aisearch: "BI AI Search (answer built from the person’s history of screens read by the AI helper)", compete: "Competition analysis", forecast: "Demand forecast & allocation", schemeroi: "Scheme ROI analyzer", lostsale: "Lost-sale tracker", manpower: "Promoter productivity & manpower", hygiene: "Market hygiene", golive: "Go-Live Control Tower (partner API migration)", approvals: "Approval bottleneck analyzer", material: "Material Hub", affpen: "Affordability penetration board", launch: "New-launch tracker" };
const istDay = (t) => new Date(t + 19800000).toISOString().slice(0, 10);

function cleanSections(a) {
  return (Array.isArray(a) ? a : []).slice(0, 12).map((x) => ({
    name: str(x && x.name, 60), server: str(x && x.server, 20), text: String((x && x.text) || "").slice(0, 12000),
    tables: (Array.isArray(x && x.tables) ? x.tables : []).slice(0, 12).map((t) => ({ name: str(t && t.name, 80), head: (Array.isArray(t && t.head) ? t.head : []).slice(0, 14).map((h) => str(h, 40)), rows: (Array.isArray(t && t.rows) ? t.rows : []).slice(0, 300).map((r) => (Array.isArray(r) ? r : []).slice(0, 14).map((c) => str(c, 80))) })).filter((t) => t.head.length && t.rows.length)
  })).filter((x) => x.name);
}
function sectionsText(S, max) {   // every tab gets its fair share of the space, so the last tabs are not cut off
  const per = Math.max(2500, Math.floor(max / Math.max(1, S.length)));
  return S.map((s) => {
    let o = `\n\n=== TAB: ${s.name} ===\n${s.text.slice(0, Math.floor(per * 0.4))}`;
    for (const t of s.tables) { const left = per - o.length; if (left < 300) break; const hdr = `\n-- TABLE: ${t.name} (${t.rows.length} rows)\n${t.head.join(" | ")}\n`; let body = ""; for (const r of t.rows) { const line = r.join(" | ") + "\n"; if (hdr.length + body.length + line.length > left) { body += "… (" + t.rows.length + " rows in all)\n"; break; } body += line; } o += hdr + body; }
    return o.slice(0, per);
  }).join("").slice(0, max);
}
export async function aidAction(b, ctx) {
  const { store, t, app, env, askAI, aiFetch } = ctx, who = ctx.key || (ctx.rec && ctx.rec.username) || "u", hk = `aid:h:${app}:${who}`;
  if (b.action === "aid-list") { const H = (await store.get(hk)) || []; return json(200, { ok: true, items: H.filter((x) => !b.tool || x.tool === b.tool).slice(0, 12) }); }
  if (b.action === "aid-get") { const H = (await store.get(hk)) || [], id = str(b.id, 30); if (!H.some((x) => x.id === id)) return json(404, { ok: false, error: "Not found" }); const d = await store.get("aid:d:" + id); return d ? json(200, { ok: true, dash: d, id }) : json(404, { ok: false, error: "Not found" }); }
  if (b.action === "aid-del") { const H = (await store.get(hk)) || [], id = str(b.id, 30); await store.set(hk, H.filter((x) => x.id !== id)); try { await store.delete("aid:d:" + id); } catch (e) { } return json(200, { ok: true }); }
  if (b.action !== "aid-build") return json(400, { ok: false, error: "Unknown action" });

  const tool = TOOLS[b.tool] ? b.tool : "", tname = TOOLS[tool] || str(b.title, 60) || "Tool";
  let S = cleanSections(b.sections);
  if (tool === "compete") {   // the full saved research, not just what is on screen
    const want = S.filter((x) => x.server).map((x) => x.server);
    if (want.length) { const { cmpDashSections } = await import("./cmp-core.mjs"); const add = await cmpDashSections(store, want, ctx.pool); S = S.filter((x) => !x.server).concat(cleanSections(add)); }
  }
  if (tool === "aisearch" && Array.isArray(b.ids) && b.ids.length) { const { recSections } = await import("./vai-search.mjs"); S = S.concat(cleanSections(await recSections(store, { app, key: who }, b.ids))); }
  S = S.filter((x) => x.text.trim() || x.tables.length);
  if (!S.length) return json(400, { ok: false, error: "There's no data on the chosen tabs yet — load or research it first, then build the dashboard." });
  const o = b.opts || {}, focus = str(o.focus, 60), aud = str(o.aud, 60), one = o.depth === "one", note = str(o.note, 400);
  const data = sectionsText(S, 34000);
  const key = createHash("sha1").update(JSON.stringify([tool, focus, aud, one, note, data])).digest("hex").slice(0, 16);
  const cached = !b.fresh && (await store.get("aid:c:" + key));
  let spec = cached ? cached.spec : null, model = cached ? cached.model : "";
  if (!spec) {
    const nk = `aid:n:${istDay(t)}:${app}:${who}`, used = ((await store.get(nk)) || { n: 0 }).n;
    if (used < DAILY && askAI) {
      const sys = DASH_SYS + `\n\nTHIS DASHBOARD: tool "${tname}" of vivo India's BI app. The DATA has one block per tab the user picked (${S.map((x) => x.name).join(", ")}).
Cover EVERY tab: at least one KPI or chart or table from each. Where the data compares things (brands, models, states, price bands, partners, months, people), show that comparison as a chart AND a compact comparison table.
Focus: ${focus || "overall picture"}. Audience: ${aud || "management"} — write for them. ${one ? "ONE-PAGE: 4-6 KPIs, 3-4 charts, 1-2 tables, 4 insights, 3-4 actions — tight." : "DETAILED: 8 KPIs, 5-6 charts, 2-4 tables, 6-8 insights, 4-6 actions."}${note ? `\nThe user also asks: ${note}` : ""}
Research estimates must be labelled as estimates in "sub"/"note". "subtitle" names the tabs covered and the data date if known.`;
      const r = await askAI(env, "Build the dashboard JSON.", data, [], aiFetch, { system: sys, label: "DATA", ctxMax: 36000, maxTokens: 4000, json: true, raw: true, task: "think", budgetMs: 26000, callMs: 23000 });
      if (r && r.ok) { const txt = String(r.text || "").replace(/```(json)?/g, ""), a = txt.indexOf("{"), z = txt.lastIndexOf("}"); try { spec = cleanDash(JSON.parse(txt.slice(a, z + 1))); } catch (e) { spec = null; } model = r.model || ""; if (spec) await store.set(nk, { n: used + 1 }); }
    }
    const BIG = S.flatMap((x) => x.tables).sort((x, y) => y.rows.length - x.rows.length)[0];
    if (!spec && BIG) { spec = autoDash({ name: BIG.name, head: BIG.head, rows: BIG.rows }, tname); model = "worked out from the tables (AI not available)"; }
    if (!spec) return json(502, { ok: false, error: "Couldn't build the dashboard right now — try again in a minute." });
    await store.set("aid:c:" + key, { spec, model, at: t });
  }
  spec = Object.assign({}, spec, { at: t, model, src: tname + " · " + S.map((x) => x.name).join(", ") + " · " + new Date(t + 19800000).toISOString().slice(0, 16).replace("T", " ") + " IST" });
  const id = randomBytes(6).toString("hex"); await store.set("aid:d:" + id, spec);
  const H = (await store.get(hk)) || []; H.unshift({ id, tool: b.tool ? str(b.tool, 20) : "", title: str(spec.title, 90), at: t, parts: S.map((x) => x.name).join(", ").slice(0, 120) });
  const drop = H.splice(30); await store.set(hk, H); for (const x of drop) { try { await store.delete("aid:d:" + x.id); } catch (e) { } }
  return json(200, { ok: true, dash: spec, id, cached: !!cached });
}
