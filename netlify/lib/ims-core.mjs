// 🔎 IMEI search engine (HO only) — IMEIs found in vWork by the robot (tools/robots/ims.js), kept here for the web and the app,
// and tested in one go with vivo's new (JSON) and old (SOAP) IMEI APIs. The calls themselves are made by the two testers' own code
// (emiapi-core / soapapi-core): same signature, same saved partner passwords (never on a screen), same unblock window, same logs.
//   imscfg         { cos: [state company as in vWork], al: { factory platform text: company }, codes: { company: state code of the old API }, dl: { state key: dealer code used in tests for IMEIs without one }, lv: [statuses that also mean “the phone has left this state company”], upd, by }
//   imsu:<user>    { tpl, ctl }  how vWork is asked for this login: addresses, field names, headings — no login token, no password
//   imsknow        { c: [company], m: { imei: index } }  where an IMEI was found last time (saves the factory report next time)
//   imss:<id>      one search: { id, s: "<json>" } or { id, z: "<gzip, base64>" } · imse:<id> corrections made by hand
//   imsx           [{ id, name, at, by, n, inv, val, cos: [[company, count]], sel, tf: transfer orders, tp: their period, gn: only “Returned to factory”, lg: API calls from the EMI log }]  newest first
//   imsn:<id>      index of a search for 🔎 Find in all saved searches (imsfind-core.mjs)
//   (an accessory stands with its serial number wherever an IMEI stands)
//   imst:<imei>    { r: [{ sys, env, ep, ok, st, code, msg, co, by, at, ms, src, q: { m: model, d: dealer code, s: state code } as sent, a: { m: model, i: IMEI 1, j: IMEI 2, t: trace ID, b: offers } from vivo's answer, lid: eapilog id }] }  last tests of an IMEI, whichever screen sent them
//   imstl          { L: [[imei, at]] }  what changed last (for open screens)
import { flagNow } from "./soapapi-core.mjs";   // tests that were kept with the earlier reading of the Flag API (1 = success)
const J = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const str = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, n);
export const numOk = (v) => { const s = String(v || ""); return /^\d{15}$/.test(s) || (/^[A-Z0-9]{6,30}$/.test(s) && /\d/.test(s)); };   // an IMEI, or the serial number of an accessory (watch, charger, extender …)
const im15 = numOk, idOk = (v) => /^[a-z0-9]{6,24}$/i.test(String(v || "")) ? String(v) : "";
const pmap = async (L, n, f) => { const out = []; let i = 0; await Promise.all(Array.from({ length: Math.min(n, L.length) }, async () => { while (i < L.length) { const k = i++; out[k] = await f(L[k], k); } })); return out; };
const strMap = (o, n, kl, vl) => { const r = {}; Object.keys(o && typeof o === "object" && !Array.isArray(o) ? o : {}).slice(0, n).forEach((k) => { const a = str(k, kl), v = str(o[k], vl); if (a && v) r[a] = v; }); return r; };
const SECRET = /token|auth|cookie|passw|secret|session|ticket/i;

// the result of one API call, as it is shown in the search tool and in the testers
export const newRes = (c) => {
  const ok = c.processStatus === true && (c.code == null || String(c.code) === "200") && !c.err && !c.window;
  return { ok, st: c.window ? "Unblock window closed" : c.err ? "Not reached" : ok ? "Success" : "Failure", code: str(c.errorCode || (c.status && c.status !== 200 ? "HTTP " + c.status : c.code == null ? "" : c.code), 60), msg: str(ok ? c.message || "" : c.errorMessage || c.message || c.err || (c.processStatus === false ? "processStatus false" : "No processStatus in the answer"), 300) };
};
// what the answer itself says about the phone: right model name, both IMEIs, offers on it, trace ID
const deepF = (o, k, n) => { if (!o || typeof o !== "object" || (n || 0) > 6) return undefined; if (k in o && o[k] != null && o[k] !== "") return o[k]; for (const v of Object.values(o)) { const r = deepF(v, k, (n || 0) + 1); if (r !== undefined) return r; } return undefined; };
export const ansOf = (resp) => { let j = null; try { j = JSON.parse(resp); } catch (e) { } if (!j || typeof j !== "object") return null; const g = (k) => { const v = deepF(j, k); return v == null || typeof v === "object" ? "" : str(v, 80); }, sb = deepF(j, "specialBusinessList"), o = {}, i = g("imei"), i2 = g("imei2"); if (g("model")) o.m = g("model"); if (/^\d{15}$/.test(i)) o.i = i; if (/^\d{15}$/.test(i2)) o.j = i2; if (g("traceId")) o.t = g("traceId"); if (Array.isArray(sb) && sb.length) o.b = sb.slice(0, 5).map((x) => str(typeof x === "object" ? JSON.stringify(x) : x, 40)); return Object.keys(o).length ? o : null; };
const sentOf = (m, d, s) => { const o = {}; if (str(m, 80)) o.m = str(m, 80); if (str(d, 60)) o.d = str(d, 60); if (str(s, 20)) o.s = str(s, 20); return o; };
export const oldRes = (V) => ({ ok: !!V.ok, st: str(V.t, 80), code: str(V.code, 30), msg: str(V.why, 300) });

// remembers a test next to the IMEI — called for the search tool's own tests and for single tests sent from the two testers
export async function noteTest(store, imei, x) {
  if (!im15(imei)) return; const k = "imst:" + imei, D = (await store.get(k)) || { r: [] };
  D.r = [{ sys: x.sys, env: x.env || "prod", ep: str(x.ep, 40), ok: !!x.ok, st: str(x.st, 80), code: str(x.code, 60), msg: str(x.msg, 300), co: str(x.co, 80), by: str(x.by, 60), at: x.at, ms: x.ms || 0, src: x.src || "tester", ...(x.q ? { q: sentOf(x.q.m, x.q.d, x.q.s) } : {}), ...(x.a ? { a: x.a } : {}), ...(x.lid ? { lid: str(x.lid, 30) } : {}) }].concat(D.r || []).slice(0, 14);
  await store.set(k, D); return D.r;
}
export async function noteLast(store, L) { try { const X = (await store.get("imstl")) || { L: [] }, S = new Set(L.map((x) => x[0])); X.L = L.concat((X.L || []).filter((x) => !S.has(x[0]))).slice(0, 600); await store.set("imstl", X); } catch (e) { } }

// rows for the testers' own IMEI lists: only filled values are written, what is there stays
const upsert = (D, rows, t, pre) => { const by = new Map(D.rows.map((x) => [x.imei, x])); let a = 0, u = 0, full = 0; rows.forEach((x, i) => { const o = by.get(x.imei); if (o) { Object.keys(x).forEach((k) => { if (x[k] != null && x[k] !== "") o[k] = x[k]; }); u++; } else if (by.size >= 20000) full++; else { by.set(x.imei, Object.assign({ id: t.toString(36) + pre + i.toString(36) }, x)); a++; } }); D.rows = [...by.values()]; return { a, u, full }; };   // a full list keeps what it has
const rowOf = (x) => ({ imei: str(x && x.imei, 40).toUpperCase().replace(/[^A-Z0-9]/g, ""), model: str(x && x.model, 80), dealer: str(x && x.dealer, 60), state: str(x && x.state, 60), code: str(x && x.code, 20) });
async function pushRows(store, t, by, rows, to, env, last) {
  const out = {};
  if (to.includes("new")) { const k = "eapiimei:" + env, D = (await store.get(k)) || { rows: [] }; out.new = upsert(D, rows.map((r) => ({ imei: r.imei, model: r.model, state: r.code || r.state, dealer: r.dealer, label: "IMEI search" + (r.state ? " · " + r.state : ""), last: last && last[r.imei] })), t, "s"); D.upd = t; D.by = by; await store.set(k, D); }
  if (to.includes("old")) { const D = (await store.get("sapiimei")) || { rows: [] }; out.old = upsert(D, rows.map((r) => ({ imei: r.imei, model: r.model, state: r.code || "", dealer: r.dealer, note: r.state ? "IMEI search · " + r.state : "IMEI search", last: last && last[r.imei] })), t, "s"); D.upd = t; D.by = by; await store.set("sapiimei", D); }
  return out;
}
// the documents that every call reads: read once per request; the block dates of a batch are collected and written once
function batchStore(store) {
  const M = new Map(), dirty = new Set(), once = /^(eapicfg|eapikeys|eapipw:|sapicfg|sapipw|sapilog|ubwin$|ubblk:)/, coll = /^(sapilog|ubblk:)/;
  return { S: Object.assign(Object.create(Object.getPrototypeOf(store) || {}), store, { get: (k) => once.test(k) ? (M.has(k) ? M.get(k) : (M.set(k, store.get(k).then((v) => v || (coll.test(k) ? (k === "sapilog" ? [] : {}) : v))), M.get(k))) : store.get(k), set: async (k, v) => { if (coll.test(k)) { M.set(k, Promise.resolve(v)); dirty.add(k); return; } return store.set(k, v); }, list: (p) => store.list(p), delete: (k) => store.delete(k) }), flush: async () => { for (const k of dirty) await store.set(k, await M.get(k)); } };
}

export async function imsAction(b, ctx) {
  const { store, t, app, rec, key } = ctx, a = b.action; if (app !== "admin" || rec.linkOnly) return J(403, { ok: false, error: "The IMEI search engine is for HO admins only." });
  const by = str(rec.fullName || rec.username, 60), uk = "imsu:" + String(key || rec.username || "").toLowerCase(), cfg = async () => Object.assign({ cos: [], al: {}, codes: {}, dl: {}, lv: [] }, (await store.get("imscfg")) || {});
  const SK = (k) => /^[A-Z]{2,3}$/.test(k), DLC = (v) => str(v, 40).toUpperCase().replace(/[^A-Z0-9_\/.-]/g, "");
  const idx = async () => ((await store.get("imsx")) || []);

  if (a === "ims-state") {
    const E = await import("./emiapi-core.mjs"), O = await import("./soapapi-core.mjs"), [c, u, x, ec, pwP, pwU, pwO, ek] = await Promise.all([cfg(), store.get(uk), idx(), store.get("eapicfg"), store.get("eapipw:prod"), store.get("eapipw:uat"), store.get("sapipw"), store.get("eapikeys")]);
    const envs = (ec && ec.envs) || {}, base = (e) => { const v = envs[e] || {}; return Object.assign({ company: v.company || (e === "prod" ? "Benow" : "") }, v.base || {}); }, names = (o) => Object.keys(o || {}).sort((p, q) => p.toLowerCase() < q.toLowerCase() ? -1 : 1);
    return J(200, { ok: true, cfg: c, tpl: (u && u.tpl) || null, ctl: (u && u.ctl) || null, list: x.slice(0, 60), eps: E.EAPI_ENDPOINTS, ops: O.SAPI_OPS, base: { prod: base("prod"), uat: base("uat") }, ready: { prod: !!(ek && ek.prod && ek.prod.secret), uat: !!(ek && ek.uat && ek.uat.secret && envs.uat && envs.uat.url) }, logins: { prod: names(pwP), uat: names(pwU), old: names(pwO) }, me: by });
  }
  if (a === "ims-know") {   // where were these numbers found last time? near = where a phone with nearly the same IMEI was found (one carton goes to one state): it only says which company is asked first
    const K = (await store.get("imsknow")) || { c: [], m: {} }, r = {}, near = {}, un = []; (Array.isArray(b.imeis) ? b.imeis : []).slice(0, 3000).forEach((x) => { const i = K.m[x]; if (i != null && K.c[i]) r[x] = K.c[i]; else if (/^\d{15}$/.test(x)) un.push(x); });
    if (un.length) { const A = Object.keys(K.m).filter((x) => /^\d{15}$/.test(x)).sort(); un.forEach((x) => { let lo = 0, hi = A.length, best = "", bd = 61; while (lo < hi) { const m = (lo + hi) >> 1; if (A[m] < x) lo = m + 1; else hi = m; } [A[lo - 1], A[lo]].forEach((y) => { if (y && y.slice(0, 8) === x.slice(0, 8)) { const d = Math.abs(y.slice(8, 14) - x.slice(8, 14)); if (d < bd) { bd = d; best = y; } } }); if (best && K.c[K.m[best]]) near[x] = K.c[K.m[best]]; }); }
    return J(200, { ok: true, know: r, near });
  }

  if (a === "ims-save") {   // one finished search (large ones arrive packed) + what the robot learned
    const id = idOk(b.id); if (!id) return J(400, { ok: false, error: "Bad search id" }); const body = typeof b.z === "string" && b.z ? { id, z: b.z.slice(0, 5500000) } : { id, s: String(b.s || "").slice(0, 5500000) }, m = b.meta || {};
    const jobs = [store.set("imss:" + id, body)];
    jobs.push((async () => { const X = await idx(), old = X.find((x) => x.id === id), row = { id, name: str(m.name, 80), at: old ? old.at : t, upd: t, by, n: Math.max(0, +m.n || 0), sn: Math.max(0, +m.sn || 0), inv: Math.max(0, +m.inv || 0), val: m.val == null ? null : Math.max(0, +m.val || 0), cos: (Array.isArray(m.cos) ? m.cos : []).slice(0, 40).map((c) => [str(c && c[0], 90), +(c && c[1]) || 0]), sel: str(m.sel, 200) }; if (+m.gn > 0) row.gn = Math.min(3000, Math.round(+m.gn)); if (m.lg != null && m.lg !== "") row.lg = Math.max(0, Math.round(+m.lg) || 0); if (+m.tf > 0) { row.tf = Math.min(99999, Math.round(+m.tf)); row.tp = str(m.tp, 60); } const L = [row].concat(X.filter((x) => x.id !== id)); for (const g of L.slice(60)) for (const k of ["imss:", "imse:", "imsn:"]) await store.delete(k + g.id); await store.set("imsx", L.slice(0, 60)); })());
    jobs.push(learn(b)); jobs.push(import("./imsfind-core.mjs").then((F) => { const S = F.bodyOf(body); return S ? F.saveIndex(store, id, S, t) : store.delete("imsn:" + id); }).catch(() => { }));   // the index for the search in all saved searches
    if (b.know && typeof b.know === "object") jobs.push((async () => { const K = (await store.get("imsknow")) || { c: [], m: {} }; Object.keys(b.know).slice(0, 80).forEach((c) => { const co = str(c, 120); if (!co) return; let i = K.c.indexOf(co); if (i < 0) { K.c.push(co); i = K.c.length - 1; } (Array.isArray(b.know[c]) ? b.know[c] : []).slice(0, 3000).forEach((x) => { if (im15(x)) { delete K.m[x]; K.m[x] = i; } }); }); const ks = Object.keys(K.m); if (ks.length > 60000) ks.slice(0, ks.length - 60000).forEach((x) => delete K.m[x]); await store.set("imsknow", K); })());
    await Promise.all(jobs); return J(200, { ok: true, id, list: (await idx()).slice(0, 60) });
  }
  if (a === "ims-find") return (await import("./imsfind-core.mjs")).findAction(b, ctx);   // one or many IMEIs in all saved searches and their transfer orders
  if (a === "ims-facts") return (await import("./imsfind-core.mjs")).factsAction(b, ctx);   // 🩺 Fix an error: what is known about these phones
  if (a === "ims-learn") { await learn(b); return J(200, { ok: true }); }
  if (a === "ims-forget") { await store.delete(uk); return J(200, { ok: true }); }   // the robot learns vWork's screens again
  async function learn(q) {
    const jobs = [];
    if (q.tpl || q.ctl) jobs.push((async () => {
      const U = (await store.get(uk)) || {}, T = q.tpl && typeof q.tpl === "object" ? q.tpl : null; U.tpl = U.tpl || {};
      if (T) ["f", "i", "v", "l", "sw"].forEach((k) => { const x = T[k]; if (!x) return; const hc = {}; Object.keys(x.hc || {}).slice(0, 40).forEach((h) => { const v = str(x.hc[h], 200); if (!SECRET.test(h) && v.length <= 80) hc[h] = v; }); const y = Object.assign({}, x, { hc }); if (JSON.stringify(y).length < 250000) U.tpl[k] = y; });
      if (q.ctl && typeof q.ctl === "object") { const C = U.ctl || { i: {} }, N = q.ctl; ["f", "v", "l"].forEach((k) => { if (im15(N[k])) C[k] = N[k]; }); C.i = C.i || {}; (Array.isArray(N.drop) ? N.drop : []).forEach((c) => delete C.i[str(c, 120)]); Object.keys(N.i || {}).slice(0, 80).forEach((c) => { if (im15(N.i[c])) C.i[str(c, 120)] = N.i[c]; }); U.ctl = C; }
      U.at = t; await store.set(uk, U);
    })());
    const cos = (Array.isArray(q.cos) ? q.cos : []).map((c) => str(c, 120)).filter((c) => c.length > 2).slice(0, 120), codes = strMap(q.codes, 80, 120, 20), dl = strMap(q.dl, 60, 3, 40);
    if (cos.length || Object.keys(codes).length || Object.keys(dl).length) jobs.push((async () => { const C = await cfg(); if (cos.length) C.cos = cos; Object.keys(codes).forEach((k) => { if (!C.codes[k]) C.codes[k] = codes[k]; }); Object.keys(dl).forEach((k) => { const v = DLC(dl[k]); if (SK(k) && v && !C.dl[k]) C.dl[k] = v; }); await store.set("imscfg", C); })());   // a code typed by hand is never overwritten
    await Promise.all(jobs);
  }
  if (a === "ims-cfg") { const C = await cfg(); if (b.al) { Object.assign(C.al, strMap(b.al, 100, 80, 120)); (Array.isArray(b.alDel) ? b.alDel : []).forEach((k) => delete C.al[k]); } if (b.codes) Object.keys(b.codes).slice(0, 100).forEach((k) => { const c = str(k, 120), v = str(b.codes[k], 20).toUpperCase(); if (!c) return; if (v) C.codes[c] = v; else delete C.codes[c]; }); if (b.dl && typeof b.dl === "object") Object.keys(b.dl).slice(0, 60).forEach((k) => { if (!SK(k)) return; const v = DLC(b.dl[k]); if (v) C.dl[k] = v; else delete C.dl[k]; }); if (Array.isArray(b.lv)) C.lv = b.lv.map((x) => str(x, 60)).filter((x, i, L) => x && L.indexOf(x) === i).slice(0, 30); C.upd = t; C.by = by; await store.set("imscfg", C); return J(200, { ok: true, cfg: C }); }
  if (a === "ims-get") { const id = idOk(b.id), [x, ed, X] = await Promise.all([store.get("imss:" + id), store.get("imse:" + id), idx()]); if (!x) return J(404, { ok: false, error: "This search was deleted." }); return J(200, { ok: true, s: x.s || "", z: x.z || "", ed: ed || {}, row: X.find((q) => q.id === id) || null }); }
  if (a === "ims-edit") { const id = idOk(b.id); if (!id) return J(400, { ok: false, error: "Bad search id" }); const E = (await store.get("imse:" + id)) || {}; Object.keys(b.ed || {}).slice(0, 3000).forEach((x) => { if (!im15(x)) return; const o = E[x] || {}; ["model", "dealer", "state", "code"].forEach((k) => { if (b.ed[x][k] !== undefined) { const v = str(b.ed[x][k], 80); if (v) o[k] = v; else delete o[k]; } }); if (Object.keys(o).length) E[x] = o; else delete E[x]; }); await store.set("imse:" + id, E); return J(200, { ok: true, ed: E }); }
  if (a === "ims-name") { const X = await idx(), x = X.find((q) => q.id === b.id); if (x) { x.name = str(b.name, 80); await store.set("imsx", X); } return J(200, { ok: true, list: X.slice(0, 60) }); }
  if (a === "ims-del") { const S = new Set((Array.isArray(b.ids) ? b.ids : [b.id]).map(idOk).filter(Boolean)), X = (await idx()).filter((x) => !S.has(x.id)); for (const i of S) for (const k of ["imss:", "imse:", "imsn:"]) await store.delete(k + i); await store.set("imsx", X); return J(200, { ok: true, list: X.slice(0, 60) }); }
  if (a === "ims-push") { const rows = (Array.isArray(b.rows) ? b.rows : []).slice(0, 3000).map(rowOf).filter((r) => im15(r.imei)); if (!rows.length) return J(400, { ok: false, error: "No numbers chosen" }); return J(200, { ok: true, r: await pushRows(store, t, by, rows, Array.isArray(b.to) ? b.to : ["new", "old"], b.env === "uat" ? "uat" : "prod") }); }
  if (a === "ims-res") {   // saved test results of these IMEIs; since = only what changed (for open screens)
    let L = (Array.isArray(b.imeis) ? b.imeis : []).filter(im15).slice(0, 3000); const X = (await store.get("imstl")) || { L: [] }, now = Date.now();
    if (b.since) { const C = new Set(X.L.filter((x) => x[1] > +b.since).map((x) => x[0])); L = L.filter((x) => C.has(x)); } else if (L.length > 60) { const K = new Set((await store.list("imst:")).map((k) => k.slice(5))); L = L.filter((x) => K.has(x)); }
    const r = {}; await pmap(L.slice(0, 1500), 25, async (x) => { const d = await store.get("imst:" + x); if (d) r[x] = (d.r || []).map(flagNow); }); const I = await idx(); return J(200, { ok: true, res: r, at: now, top: I[0] ? I[0].id + ":" + I[0].upd : "", n: I.length });
  }

  // all chosen IMEIs through one API: the screen sends them in small batches, a batch runs side by side
  if (a === "ims-test") {
    const old = b.sys === "old", env = b.env === "uat" ? "uat" : "prod", rows = (Array.isArray(b.rows) ? b.rows : []).slice(0, 12).map(rowOf).filter((r) => im15(r.imei)); if (!rows.length) return J(400, { ok: false, error: "No numbers chosen" });
    const M = await import(old ? "./soapapi-core.mjs" : "./emiapi-core.mjs"), ep = old ? M.SAPI_OPS[b.ep] : M.EAPI_ENDPOINTS[b.ep]; if (!ep) return J(400, { ok: false, error: "Choose an API" });
    if ((old ? ep.grp !== "check" && ep.grp !== "other" : ep.changes) && b.confirm !== 1) return J(409, { ok: false, need: "confirm", error: "This API changes the IMEI. Confirm it first." });
    const vals = strMap(b.vals, 30, 40, 200), B = batchStore(store), cred = str(b.cred, 120), t0 = Date.now(), out = [], ec = old ? null : await B.S.get("eapicfg"), own = cred || (ec && ec.envs && ec.envs[env] && ec.envs[env].company) || "Benow";
    await pmap(rows, 12, async (r, i) => {
      const at = Date.now() + i, c2 = Object.assign({}, ctx, { store: B.S, t: at, noims: 1, tmo: 9000 }); let R, ms = 0, ans = null, lid = "";
      try {
        if (old) {
          const v = {}; ep.f.forEach((k) => { v[k] = /^(strIMEINo|IMEINo|imei|imeiNO)$/.test(k) ? r.imei : k === "modelName" ? r.model : /^statecode$/i.test(k) ? r.code : /^dealercode$/i.test(k) ? r.dealer : vals[k] || ""; });
          const q = await (await M.soapApiAction({ action: "sapi-call", op: b.ep, vals: v, company: cred }, c2)).json(); if (!q.ok) R = { ok: false, st: "Not sent", code: "", msg: q.error || "" }; else { R = oldRes(q.verdict); ms = q.ms; }
        } else {
          const o = {}; ep.fields.forEach((k) => { const v = k === "companyName" ? "{{companyName}}" : k === "password" ? "{{password}}" : k === "imei" ? r.imei : k === "modelName" ? r.model : k === "dealerCode" ? r.dealer : vals[k] || ""; if ((ep.opt || []).includes(k) && !v) return; o[k] = (ep.bool || []).includes(k) ? /^(true|1|yes)$/i.test(v) : v; });
          const q = await (await M.emiApiAction({ action: "eapi-call", env, ep: b.ep, raw: JSON.stringify(o), cred, label: "IMEI search" }, c2)).json(); if (!q.ok) R = { ok: false, st: "Not sent", code: "", msg: q.error || "" }; else { R = newRes(q.call); ms = q.call.ms; ans = ansOf(q.call.resp); lid = q.call.id; }
        }
      } catch (e) { R = { ok: false, st: "Not sent", code: "", msg: str(e && e.message || e, 160) }; }
      const x = { sys: old ? "old" : "new", env: old ? "prod" : env, ep: b.ep, ok: R.ok, st: R.st, code: R.code, msg: R.msg, co: old ? cred : own, by, at, ms, src: "search", q: sentOf(r.model, r.dealer, old ? r.code : "") }; if (ans) x.a = ans; if (lid) x.lid = lid; if (R.st !== "Not sent") await noteTest(store, r.imei, x); out[i] = Object.assign({ imei: r.imei }, x);
    });
    await B.flush(); await noteLast(store, out.filter((x) => x.st !== "Not sent").map((x) => [x.imei, x.at])); return J(200, { ok: true, rows: out, ms: Date.now() - t0 });
  }
  if (a === "ims-tested") {   // after a run: the chosen IMEIs with their details and last result also stand in the tester's own list
    const rows = (Array.isArray(b.rows) ? b.rows : []).slice(0, 3000), last = {}; rows.forEach((r) => { if (r && r.last) last[r.imei] = { ep: str(r.last.ep, 40), op: str(r.last.ep, 40), ok: !!r.last.ok, msg: str(r.last.msg, 160), at: +r.last.at || t, rv: 2 }; });
    const R = rows.map(rowOf).filter((r) => im15(r.imei)); if (R.length) await pushRows(store, t, by, R, [b.sys === "old" ? "old" : "new"], b.env === "uat" ? "uat" : "prod", last); return J(200, { ok: true });
  }
  return J(400, { ok: false, error: "Unknown action" });
}
