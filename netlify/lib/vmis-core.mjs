// VBM Dashboard from raw vWork exports (MIS). The browser reads the vWork files and builds every base with the shared
// engine (vbm-vw.mjs); the server keeps the results so HO sees all states and each state sees its own.
//   vmis:cfg                 settings (state mapping, categories, rules)
//   vmis:idx                 { "<YYYY-MM>": { "<state>": { at, by, stores, vbms, vol } } }
//   vmis:sum:<mo>            { "<state>": state summary }                      (national dashboard, Final raw data)
//   vmis:st:<mo>:<state>     { vbms: [...], ex: {...} }                         (VBM base + exceptions)
//   vmis:d:<mo>:<state>:<i>  [store base rows]                                   (Format Required for Base, in parts)
import { vcfgOf, stateOf, STATE_CO } from "./vbm-vw.mjs";
const J = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const str = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n);
const okMo = (m) => /^20\d\d-(0[1-9]|1[0-2])$/.test(m);
const okSt = (s) => /^[A-Za-z][A-Za-z0-9 &.-]{0,24}$/.test(s);
const big = (o, n) => JSON.stringify(o || null).length <= n;

export async function vmisAction(b, ctx) {
  const { store, t, app, rec, pool } = ctx, isHO = app === "admin", by = rec.fullName || rec.username || "";
  const cfgRaw = (await store.get("vmis:cfg")) || {}, cfg = vcfgOf(cfgRaw);
  const codes = STATE_CO.map((s) => s[0]);
  const myState = isHO ? "" : (codes.find((c) => c.toLowerCase() === String(rec.state || "").toLowerCase().trim()) || stateOf(rec.state, cfg) || "");
  const may = (st) => isHO || (myState && st === myState);
  const a = b.action;
  if (!isHO && !myState) return J(403, { ok: false, error: "Your login has no state company — ask HO to set it." });

  if (a === "vmis-get") {
    const idx = (await store.get("vmis:idx")) || {}, out = {};
    Object.keys(idx).sort().forEach((m) => { const S = {}; Object.keys(idx[m]).forEach((st) => { if (may(st)) S[st] = idx[m][st]; }); if (Object.keys(S).length) out[m] = S; });
    return J(200, { ok: true, isHO, myState, cfg: cfgRaw, idx: out });
  }
  if (a === "vmis-cfg") {
    if (!isHO) return J(403, { ok: false, error: "Only HO can change the settings." });
    if (!big(b.cfg, 60000)) return J(400, { ok: false, error: "Settings too large" });
    await store.set("vmis:cfg", Object.assign(vcfgOf(b.cfg), { at: t, by })); return J(200, { ok: true });
  }
  if (a === "vmis-sums") {   // every saved state summary (all months) — national dashboard and Final raw data
    const idx = (await store.get("vmis:idx")) || {}, ms = Object.keys(idx).sort();
    const L = await pool(ms, 8, (m) => store.get("vmis:sum:" + m)), out = {};
    ms.forEach((m, i) => { const S = L[i] || {}, o = {}; Object.keys(S).forEach((st) => { if (may(st)) o[st] = S[st]; }); if (Object.keys(o).length) out[m] = o; });
    return J(200, { ok: true, sums: out });
  }
  if (a === "vmis-up") {   // one state × month: summary + VBM base + exceptions (store base parts follow with vmis-up-stores)
    const mo = str(b.mo, 7), st = str(b.st, 25);
    if (!okMo(mo) || !okSt(st)) return J(400, { ok: false, error: "Bad month or state" });
    if (!may(st)) return J(403, { ok: false, error: "You can save only " + myState + " data (this is " + st + ")." });
    if (!big(b.sum, 200000) || !big(b.vbms, 3500000) || !big(b.ex, 1500000)) return J(400, { ok: false, error: "Data too large for one save" });
    const S = (await store.get("vmis:sum:" + mo)) || {}; S[st] = Object.assign({}, b.sum, { st, mo, at: t, by }); await store.set("vmis:sum:" + mo, S);
    await store.set("vmis:st:" + mo + ":" + st, { vbms: Array.isArray(b.vbms) ? b.vbms : [], ex: b.ex || {} });
    const old = await store.list("vmis:d:" + mo + ":" + st + ":"); await Promise.all(old.map((k) => store.delete(k).catch(() => 0)));
    const idx = (await store.get("vmis:idx")) || {}; idx[mo] = idx[mo] || {}; idx[mo][st] = { at: t, by, stores: +b.nStores || 0, vbms: (b.sum && b.sum.vbm) || 0, vol: (b.sum && b.sum.vol) || 0, parts: +b.parts || 0 };
    await store.set("vmis:idx", idx); return J(200, { ok: true });
  }
  if (a === "vmis-up-stores") {
    const mo = str(b.mo, 7), st = str(b.st, 25), i = Math.round(+b.part); if (!okMo(mo) || !okSt(st) || !(i >= 0 && i < 200)) return J(400, { ok: false, error: "Bad part" });
    if (!may(st)) return J(403, { ok: false, error: "Not your state." });
    if (!Array.isArray(b.rows) || !big(b.rows, 4500000)) return J(400, { ok: false, error: "Part too large" });
    await store.set("vmis:d:" + mo + ":" + st + ":" + i, b.rows); return J(200, { ok: true });
  }
  if (a === "vmis-state") {
    const mo = str(b.mo, 7), st = str(b.st, 25); if (!okMo(mo) || !may(st)) return J(403, { ok: false, error: "Not allowed" });
    const d = (await store.get("vmis:st:" + mo + ":" + st)) || { vbms: [], ex: {} }; return J(200, Object.assign({ ok: true }, d));
  }
  if (a === "vmis-stores") {
    const mo = str(b.mo, 7), st = str(b.st, 25), i = Math.round(+b.part || 0); if (!okMo(mo) || !may(st)) return J(403, { ok: false, error: "Not allowed" });
    const rows = (await store.get("vmis:d:" + mo + ":" + st + ":" + i)) || []; return J(200, { ok: true, rows });
  }
  if (a === "vmis-del") {
    const mo = str(b.mo, 7), st = str(b.st, 25); if (!okMo(mo)) return J(400, { ok: false, error: "Bad month" });
    if (!isHO && (!st || !may(st))) return J(403, { ok: false, error: "You can delete only your state's data." });
    const idx = (await store.get("vmis:idx")) || {}, S = (await store.get("vmis:sum:" + mo)) || {}, L = Object.keys(idx[mo] || {}).filter((k) => !st || k === st);
    for (const k of L) { delete S[k]; if (idx[mo]) delete idx[mo][k]; await store.delete("vmis:st:" + mo + ":" + k).catch(() => 0); const ks = await store.list("vmis:d:" + mo + ":" + k + ":"); await Promise.all(ks.map((x) => store.delete(x).catch(() => 0))); }
    if (Object.keys(S).length) await store.set("vmis:sum:" + mo, S); else { await store.delete("vmis:sum:" + mo).catch(() => 0); delete idx[mo]; }
    await store.set("vmis:idx", idx); return J(200, { ok: true, removed: L.length });
  }
  return J(400, { ok: false, error: "Unknown action" });
}
