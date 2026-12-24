// Small helpers shared by 🀄 Mandarin Bridge and 🛟 War Room: ask a text / picture AI through the 🔀 AI Router (all keys saved there,
// with fallback), then the older single keys; and read the JSON answers even when a model wraps, cuts or decorates them.
import { routerChat, loadRouter, makeLog } from "./router-core.mjs";
import { readImages } from "./schemecalc-core.mjs";
import { aiKeys } from "./aff-core.mjs";

export const J = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
export const S = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, " ").trim().slice(0, n || 200);
export const one = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n || 200);
export const arr = (a, n, f) => (Array.isArray(a) ? a : []).slice(0, n || 20).map(f || ((x) => x)).filter((x) => x != null && x !== "");
export const istDay = (t) => new Date(t + 19800000).toISOString().slice(0, 10);

export function jsonOf(t) {
  const x = String(t || "").replace(/<think>[\s\S]*?<\/think>/gi, "").replace(/```(?:json)?/gi, "").trim();
  const a = x.search(/[{[]/); if (a < 0) return null;
  const close = x[a] === "{" ? "}" : "]", b = x.lastIndexOf(close);
  const tries = [b > a ? x.slice(a, b + 1) : "", x.slice(a)];
  for (const y of tries) { if (!y) continue; for (const z of [y, y.replace(/,\s*([}\]])/g, "$1"), y.replace(/[\u201c\u201d]/g, '"').replace(/,\s*([}\]])/g, "$1")]) { try { return JSON.parse(z); } catch (e) { } } }
  // cut in the middle (answer limit): close what is still open after the last complete value
  const y = x.slice(a); let q = false, esc = false; const st = []; let good = -1, goodSt = null;
  for (let i = 0; i < y.length; i++) { const c = y[i]; if (q) { if (esc) esc = false; else if (c === "\\") esc = true; else if (c === '"') q = false; continue; } if (c === '"') q = true; else if (c === "{" || c === "[") st.push(c === "{" ? "}" : "]"); else if (c === "}" || c === "]") { st.pop(); good = i; goodSt = st.slice(); } }
  if (good > 0 && goodSt) { try { return JSON.parse(y.slice(0, good + 1).replace(/,\s*$/, "") + goodSt.reverse().join("")); } catch (e) { } }
  return null;
}

async function cfgOf(ctx) {   // the router's keys (cached on the request by auth-core; read here in background jobs)
  const env = ctx.env || {}; if (env.__AIR) return env.__AIR;
  if (!ctx.__air) { ctx.__air = await loadRouter(ctx.store, env); ctx.__airlog = makeLog(ctx.store); }
  return ctx.__air;
}
// → { ok, text, model, error }
export async function textAI(ctx, sys, user, o = {}) {
  const f = ctx.aiFetch || fetch, cfg = await cfgOf(ctx), msgs = (o.history || []).concat([{ role: "user", content: String(user) }]);
  let err = "";
  if (cfg) {
    const r = await routerChat(cfg, { task: o.task || "think", system: sys, messages: msgs, json: o.json !== false, maxTokens: o.maxTokens || 3000, temperature: o.temperature != null ? o.temperature : 0.15 }, f, { budgetMs: o.budgetMs || 24000, callMs: o.callMs || 20000, log: (ctx.env && ctx.env.__AIRLOG) || ctx.__airlog });
    if (r.ok && (!o.accept || o.accept(r.text))) return { ok: true, text: r.text, model: r.provider + "/" + r.model };
    err = r.ok ? "answer not usable" : r.error;
  }
  if (ctx.askAI) { const r = await ctx.askAI(ctx.env, o.ask || "Answer as asked in the system message.", String(user), [], f, { system: sys, label: "INPUT", ctxMax: 60000, json: o.json !== false, raw: true, noRouter: true, maxTokens: o.maxTokens || 3000 }).catch((e) => ({ ok: false, error: e.message })); if (r.ok && (!o.accept || o.accept(r.text))) return r; if (!err) err = r.error; }
  return { ok: false, error: err || "No AI answered", none: !cfg || /No AI keys|not set up/i.test(err) };
}
export async function seeAI(ctx, sys, user, images, o = {}) {
  const f = ctx.aiFetch || fetch, cfg = await cfgOf(ctx); let err = "";
  if (cfg) {
    const r = await routerChat(cfg, { task: "vision", pdf: images.some((u) => /^data:application\/pdf/.test(u)), system: sys, messages: [{ role: "user", content: String(user) }], images, json: o.json !== false, maxTokens: o.maxTokens || 6000, temperature: 0.1 }, f, { budgetMs: o.budgetMs || 60000, callMs: o.callMs || 50000, log: (ctx.env && ctx.env.__AIRLOG) || ctx.__airlog });
    if (r.ok && (!o.accept || o.accept(r.text))) return { ok: true, text: r.text, model: r.provider + "/" + r.model };
    err = r.ok ? "answer not usable" : r.error;
  }
  const pics = images.filter((u) => /^data:image\//.test(u)); if (!pics.length) return { ok: false, error: err || "No AI that reads this file" };
  try {   // the older keys (Affordability → AI keys / Netlify)
    const keys = await aiKeys(ctx.store, ctx.env || {}), r = await readImages(keys, ctx.env || {}, pics, f, sys + "\n\n" + user, { timeout: o.callMs || 45000, maxModels: 2, prefer: "gemini", fast: true, json: true, accept: o.accept });
    if (r.ok) return { ok: true, text: r.text, model: r.model || "" }; err = err || r.error;
  } catch (e) { err = err || e.message; }
  return { ok: false, error: err || "No AI that reads pictures answered" };
}
export async function quota(store, t, u, name, max) {   // calls per person per day → true when still allowed
  const k = `${name}:n:${istDay(t)}:${u}`, c = ((await store.get(k)) || { n: 0 }).n; if (c >= max) return false;
  await store.set(k, { n: c + 1 }); return true;
}
export async function pmap(items, n, fn) { const out = new Array(items.length); let i = 0; await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; try { out[k] = await fn(items[k], k); } catch (e) { out[k] = null; } } })); return out; }
