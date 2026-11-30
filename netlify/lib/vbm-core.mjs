// VBM Dashboard (National HO · State company · VBM). The phone / browser reads the vWork Excel files and turns them into
// month records with the shared engine (vbm-engine.mjs); the server keeps them and serves each dashboard level.
//   vbm:cfg            { cfg, lay: { nat: [], st: [], vbm: [] }, custom: [{ id, name, f, fmt }], at, by }
//   vbm:idx            { months: { "YYYY-MM": { "<state>": { at, by, vbms, stores } } } }
//   vbm:s:<month>      { states: { "<state>": { sum, vbms: [] } } }          (national + state dashboards, trends)
//   vbm:d:<month>:<st> { stores: [], vbas: [] }                                (VBM dashboard detail)
import { agg, trendPoint, sumOf, cfgOf, vbaBucket, score, bucket } from "./vbm-engine.mjs";
const J = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const str = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n);
const num = (v) => { const x = Number(v); return isFinite(x) ? Math.round(x * 100) / 100 : 0; };
const low = (s) => String(s || "").toLowerCase().trim();
const okMonth = (m) => /^20\d\d-(0[1-9]|1[0-2])$/.test(m);
const stKey = (s) => low(s).replace(/[^a-z0-9]+/g, "-").slice(0, 40) || "unknown";
const nmap = (o, n) => { const r = {}; Object.keys(o && typeof o === "object" ? o : {}).slice(0, n || 12).forEach((k) => { r[str(k, 30)] = num(o[k]); }); return r; };
const arr3 = (a) => [0, 1, 2].map((i) => num((a || [])[i]));
const cSum = (x) => ({ wodAll: num(x.wodAll), wodSale: num(x.wodSale), u: num(x.u), v: num(x.v), u20: num(x.u20), s: nmap(x.s), b: arr3(x.b), po: num(x.po), npo: num(x.npo), unmapped: num(x.unmapped) });
const cT = (t) => (t && typeof t === "object" ? { vol: num(t.vol), v20: num(t.v20), w5: num(t.w5), as: t.as == null ? null : num(t.as), vp: num(t.vp), val: num(t.val) } : null);
const cVbm = (x) => ({ c: str(x.c, 40), n: str(x.n, 60), z: str(x.z, 40), st: str(x.st, 40), on: x.on ? 1 : 0, op: x.op ? 1 : 0, j: x.j ? 1 : 0, l: x.l ? 1 : 0, p: x.p ? 1 : 0,
  vba: num(x.vba), vbaW: num(x.vbaW), wod: num(x.wod), wodS: num(x.wodS), wod5: num(x.wod5), u: num(x.u), v: num(x.v), u20: num(x.u20), s: nmap(x.s), b: arr3(x.b), po: num(x.po), npo: num(x.npo), vu: num(x.vu),
  ch: Object.fromEntries(Object.keys(x.ch || {}).slice(0, 6).map((k) => [str(k, 20), [num(x.ch[k][0]), num(x.ch[k][1])]])), t: cT(x.t) });
const cStore = (x) => ({ c: str(x.c, 40), n: str(x.n, 80), z: str(x.z, 40), city: str(x.city, 40), ch: str(x.ch, 20), m: str(x.m, 40), po: x.po ? 1 : 0, u: num(x.u), v: num(x.v), u20: num(x.u20), s: nmap(x.s), b: arr3(x.b), vu: num(x.vu) });
const cVba = (x) => ({ c: str(x.c, 40), n: str(x.n, 60), m: str(x.m, 40), s: str(x.s, 40), sn: str(x.sn, 80), on: x.on ? 1 : 0, l: x.l ? 1 : 0, u: num(x.u), su: num(x.su), t: x.t == null ? undefined : num(x.t) });
const LAY_IDS = /^[a-z0-9_:]{2,40}$/i;
const cLay = (L) => (Array.isArray(L) ? L : []).slice(0, 60).map((w) => ({ id: str(w && w.id, 40), title: str(w && w.title, 60), size: [1, 2, 3].includes(+(w && w.size)) ? +w.size : 0, hide: !!(w && w.hide) })).filter((w) => LAY_IDS.test(w.id));

export async function vbmAction(b, ctx) {
  const { store, t, app, rec, pool } = ctx, isHO = app === "admin", myState = isHO ? "" : str(rec.state, 40), by = rec.fullName || rec.username || "";
  const mayState = (st) => isHO || (myState && low(st) === low(myState));
  const a = b.action;
  if (!isHO && !myState) return J(403, { ok: false, error: "Your login has no state — ask HO to set it." });

  if (a === "vbm-get") {
    const c = (await store.get("vbm:cfg")) || {}, idx = (await store.get("vbm:idx")) || { months: {} }, months = {};
    Object.keys(idx.months || {}).sort().reverse().forEach((m) => { const S = {}; Object.keys(idx.months[m]).forEach((st) => { if (mayState(st)) S[st] = idx.months[m][st]; }); if (Object.keys(S).length) months[m] = S; });
    return J(200, { ok: true, isHO, myState, cfg: c.cfg || {}, lay: c.lay || null, custom: c.custom || [], cfgAt: c.at || 0, cfgBy: c.by || "", months });
  }
  if (a === "vbm-cfg") {
    if (!isHO) return J(403, { ok: false, error: "Only HO can change the dashboard design and rules." });
    const c = (await store.get("vbm:cfg")) || {};
    if (b.cfg) c.cfg = cfgOf(b.cfg);
    if (b.lay) c.lay = { nat: cLay(b.lay.nat), st: cLay(b.lay.st), vbm: cLay(b.lay.vbm) };
    if (b.resetLay) delete c.lay;
    if (b.custom) c.custom = (Array.isArray(b.custom) ? b.custom : []).slice(0, 30).map((x) => ({ id: "cx_" + str(x.id, 20).replace(/^cx_/, "").replace(/[^a-z0-9_]/gi, ""), name: str(x.name, 60), f: str(x.f, 300), fmt: ["n", "d", "%", "inr"].includes(x.fmt) ? x.fmt : "d", how: str(x.how, 200) })).filter((x) => x.name && x.f && x.id.length > 3);
    c.at = t; c.by = by; await store.set("vbm:cfg", c); return J(200, { ok: true });
  }
  if (a === "vbm-up") {   // one state × one month (the page sends each state of each month in turn)
    const month = str(b.month, 7), st = str(b.state, 40);
    if (!okMonth(month)) return J(400, { ok: false, error: "Bad month " + month });
    if (!st || !mayState(st)) return J(403, { ok: false, error: "You can upload only " + (myState || "your state") + "'s data (this file has " + st + ")." });
    const vbms = (Array.isArray(b.vbms) ? b.vbms : []).slice(0, 3000).map(cVbm).filter((x) => x.c);
    const stores = (Array.isArray(b.stores) ? b.stores : []).slice(0, 60000).map(cStore).filter((x) => x.c), vbas = (Array.isArray(b.vbas) ? b.vbas : []).slice(0, 30000).map(cVba).filter((x) => x.c);
    const sk = stKey(st), S = (await store.get("vbm:s:" + month)) || { states: {} };
    Object.keys(S.states).forEach((k) => { if (stKey(k) === sk) delete S.states[k]; });
    S.states[st] = { sum: cSum(b.sum || {}), vbms };
    await store.set("vbm:s:" + month, S); await store.set("vbm:d:" + month + ":" + sk, { stores, vbas });
    const idx = (await store.get("vbm:idx")) || { months: {} }; idx.months[month] = idx.months[month] || {};
    Object.keys(idx.months[month]).forEach((k) => { if (stKey(k) === sk) delete idx.months[month][k]; });
    idx.months[month][st] = { at: t, by, vbms: vbms.filter((x) => x.on).length, stores: stores.length, vbas: vbas.length, u: num((b.sum || {}).u) };
    await store.set("vbm:idx", idx); return J(200, { ok: true });
  }
  if (a === "vbm-del") {
    const month = str(b.month, 7), st = str(b.state, 40); if (!okMonth(month)) return J(400, { ok: false, error: "Bad month" });
    if (!isHO && (!st || !mayState(st))) return J(403, { ok: false, error: "You can delete only your state's data." });
    const idx = (await store.get("vbm:idx")) || { months: {} }, S = (await store.get("vbm:s:" + month)) || { states: {} };
    const L = Object.keys(S.states).filter((k) => !st || stKey(k) === stKey(st));
    L.forEach((k) => { delete S.states[k]; if (idx.months[month]) delete idx.months[month][k]; });
    await Promise.all(L.map((k) => store.delete("vbm:d:" + month + ":" + stKey(k)).catch(() => 0)));
    if (Object.keys(S.states).length) await store.set("vbm:s:" + month, S); else { await store.delete("vbm:s:" + month).catch(() => 0); delete idx.months[month]; }
    await store.set("vbm:idx", idx); return J(200, { ok: true, removed: L.length });
  }
  // ---- saved masters (VBM, VBA, Store per state + Model), so a later month needs only Sales + Targets ----
  if (a === "vbm-mst-put") {
    if (b.model) { const L = (Array.isArray(b.model) ? b.model : []).slice(0, 5000).map((r) => ({ md: str(r.md, 80), se: str(r.se, 40), p: num(r.p) })).filter((r) => r.md); if (L.length) await store.set("vbm:mst:model", { model: L, at: t, by }); }
    const st = str(b.state, 40); if (!st) return J(200, { ok: true });
    if (!mayState(st)) return J(403, { ok: false, error: "Not your state." });
    const k = "vbm:mst:" + stKey(st), o = (await store.get(k)) || { st };
    const dd = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) ? v : "");
    if (Array.isArray(b.vbm) && b.vbm.length) o.vbm = b.vbm.slice(0, 5000).map((r) => ({ c: str(r.c, 40), n: str(r.n, 60), st: str(r.st, 40), z: str(r.z, 40), doj: dd(r.doj), dol: dd(r.dol), status: str(r.status, 20), promo: dd(r.promo) })).filter((r) => r.c);
    if (Array.isArray(b.vba) && b.vba.length) o.vba = b.vba.slice(0, 40000).map((r) => ({ c: str(r.c, 40), n: str(r.n, 60), m: str(r.m, 40), s: str(r.s, 40), st: str(r.st, 40), doj: dd(r.doj), dol: dd(r.dol), status: str(r.status, 20) })).filter((r) => r.c);
    if (Array.isArray(b.store) && b.store.length) o.store = b.store.slice(0, 80000).map((r) => ({ c: str(r.c, 40), n: str(r.n, 80), st: str(r.st, 40), z: str(r.z, 40), city: str(r.city, 40), ch: str(r.ch, 30), m: str(r.m, 40), status: str(r.status, 20) })).filter((r) => r.c);
    o.st = st; o.at = t; o.by = by; await store.set(k, o);
    return J(200, { ok: true, vbm: (o.vbm || []).length, vba: (o.vba || []).length, store: (o.store || []).length });
  }
  if (a === "vbm-mst-list") {
    const L = (await store.list("vbm:mst:")).filter((k) => k !== "vbm:mst:model"), out = [];
    for (const k of L) { const o = await store.get(k); if (o && mayState(o.st)) out.push({ st: o.st, at: o.at, by: o.by, vbm: (o.vbm || []).length, vba: (o.vba || []).length, store: (o.store || []).length }); }
    const m = await store.get("vbm:mst:model"); return J(200, { ok: true, states: out, model: m ? { n: m.model.length, at: m.at, by: m.by } : null });
  }
  if (a === "vbm-mst-get") {
    if (b.model) { const m = await store.get("vbm:mst:model"); return J(200, { ok: true, model: m ? m.model : [] }); }
    const st = str(b.state, 40); if (!mayState(st)) return J(403, { ok: false, error: "Not your state." });
    const o = (await store.get("vbm:mst:" + stKey(st))) || {}; return J(200, { ok: true, vbm: o.vbm || [], vba: o.vba || [], store: o.store || [] });
  }
  if (a === "vbm-view") {
    const lvl = ["nat", "st", "vbm"].includes(b.level) ? b.level : "nat", month = str(b.month, 7), n = Math.max(1, Math.min(12, Math.round(+b.n || 3)));
    if (!okMonth(month)) return J(400, { ok: false, error: "Pick a month" });
    if (lvl === "nat" && !isHO) return J(403, { ok: false, error: "The national dashboard is for HO." });
    const c = (await store.get("vbm:cfg")) || {}, cfg = c.cfg || {}, idx = (await store.get("vbm:idx")) || { months: {} };
    const tm = Object.keys(idx.months).filter((m) => m <= month).sort().slice(-n);
    const sums = await pool(tm, 6, (m) => store.get("vbm:s:" + m));
    const st = str(b.state, 40), pick = (S) => Object.fromEntries(Object.entries((S && S.states) || {}).filter(([k]) => (lvl === "nat" ? mayState(k) : stKey(k) === stKey(st))));
    if (lvl !== "nat" && (!st || !mayState(st))) return J(403, { ok: false, error: "Not allowed for this state." });
    const cur = pick(sums[tm.length - 1] && tm[tm.length - 1] === month ? sums[tm.length - 1] : null);
    if (!Object.keys(cur).length) return J(200, { ok: true, empty: true, months: tm });
    if (lvl === "nat" || lvl === "st") {
      const trend = tm.map((m, i) => { const P = pick(sums[i]), V = [].concat(...Object.values(P).map((g) => g.vbms)), S = Object.fromEntries(Object.entries(P).map(([k, g]) => [k, g.sum]));
        const tp = trendPoint(V, S, cfg); if (lvl === "st") { tp.byZone = {}; V.forEach((x) => { const z = x.z || "—"; const o = tp.byZone[z] || (tp.byZone[z] = [0, 0]); o[0] += x.po; o[1] += x.npo; }); } return Object.assign({ m }, tp); });
      return J(200, { ok: true, level: lvl, month, states: cur, trend });
    }
    // VBM level: the VBM row + its stores and VBAs, and its own history
    const code = str(b.vbm, 40), g = Object.values(cur)[0], row = g.vbms.find((x) => x.c === code);
    if (!row) return J(404, { ok: false, error: "VBM " + code + " has no data in " + month });
    const dets = await pool(tm, 6, (m) => store.get("vbm:d:" + m + ":" + stKey(st)));
    const d = dets[tm.length - 1] || { stores: [], vbas: [] };
    const trend = tm.map((m, i) => { const P = pick(sums[i]), G = Object.values(P)[0], r = G && G.vbms.find((x) => x.c === code); if (!r) return { m, none: true };
      const A = ((dets[i] || {}).vbas || []).filter((x) => x.m === code && (x.on || x.l)), bk = [0, 0, 0, 0]; A.forEach((x) => { const k = vbaBucket(x, cfg); bk[k < 0 ? 3 : k]++; });
      const s = score(r, cfg); return { m, u: r.u, v: r.v, po: r.po + r.npo ? Math.round(r.po / (r.po + r.npo) * 1000) / 10 : 0, npo: r.po + r.npo ? Math.round(r.npo / (r.po + r.npo) * 1000) / 10 : 0, parts: s, score: s.total, ach: r.t && r.t.vol ? Math.round(r.u / r.t.vol * 1000) / 10 : 0, vbk: bk, bucket: bucket(r, cfg) }; });
    return J(200, { ok: true, level: lvl, month, state: Object.keys(cur)[0], vbm: row, stores: d.stores.filter((x) => x.m === code), vbas: d.vbas.filter((x) => x.m === code), trend });
  }
  return J(400, { ok: false, error: "Unknown action" });
}
