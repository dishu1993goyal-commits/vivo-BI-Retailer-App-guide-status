// 📜 Saved API logs and the EMI validation detail, understood on the server (same rules as Product permissions → API logs / EMI validation).
// Used by 🛟 War Room: "what happened to this IMEI?" and "is it only this IMEI, or is the partner failing for everyone?"
//   indexPart(src, heads, rows)            → { v, n, s, r, f }   s = the last 9 digits of every IMEI in this part (packed), r = calls / failures per partner|api|day, f = failure reasons
//   judgeRows(src, heads, rows)            → [{ src, imei, partner, api, time, st, msg, why, fix, side, code, dealer, model, trace }]
//   evdRows(heads, rows)                   → [{ imei, finance, company, state, store, retno, model, vt, at, late, pre, ageing, status, agent }]
//   findImeis(store, imeis, { ms })        → { hits:[…], evd:[…], runs, parts, ms, cut }
//   rollup(store, { ms, days })            → { by:{ "partner|api|day":[n, fail] }, why:{ "partner|api|reason":n }, runs }
import { LOGX, lgNote } from "./logx.mjs";
const s = (v, n) => String(v == null ? "" : v).slice(0, n || 200);
export const OLD_NEW = { getimeiinfowithnoblock_new: "queryInstallment", getimeiinfo_new: "processInstallment", updateimeiinfo: "releaseInstallment", flag02: "processTradeIn", getimeiinfo_retailer: "processTradeInRetail", getimeiactivation: "processServiceProtection", getimeisoldstatus: "processBuyback" };
export const IS_BLOCK = /^(flag\d*|getimeiinfo_new|getimeiinfo_retailer|processInstallment|processTradeIn|processTradeInRetail|RetailEMIWriter)$/i;
export const luhn = (x) => LOGX.luhn(String(x));
const RETST_M = { BR: "Bihar", GJ: "Gujarat", AP: "Telangana (AP & TS)", TS: "Telangana (AP & TS)", TG: "Telangana (AP & TS)", NE: "North East", DL: "Delhi", UP: "Uttar Pradesh", RJ: "Rajasthan", PB: "Punjab", HR: "Haryana", HP: "Himachal Pradesh", JK: "Jammu & Kashmir", UK: "Uttarakhand", UT: "Uttarakhand", MP: "Madhya Pradesh", CG: "Chhattisgarh", CT: "Chhattisgarh", OD: "Odisha", OR: "Odisha", WB: "West Bengal", JH: "Jharkhand", KA: "Karnataka", KL: "Kerala", TN: "Tamil Nadu", GA: "Goa", AS: "Assam", CH: "Chandigarh" };
const RETST_MH = { MHA: "Maharashtra - Aurangabad", MHN: "Maharashtra - Nagpur", MHM: "Maharashtra - Mumbai", MHP: "Maharashtra - Pune" };
export function retState(v) { const p = String(v == null ? "" : v).trim().toUpperCase().replace(/[^A-Z0-9]/g, ""); if (!/^[A-Z]{2}/.test(p)) return ""; if (p.slice(0, 2) === "MH") return RETST_MH[p.slice(0, 3)] || "Maharashtra"; return RETST_M[p.slice(0, 2)] || ""; }
export function normT(v) { const t = String(v || "").trim(), m = t.match(/^(\d{4})[\/.-](\d{1,2})[\/.-](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/), p = (x) => ("0" + (x || "0")).slice(-2); if (!m) return t; return m[1] + "-" + p(m[2]) + "-" + p(m[3]) + (m[4] != null ? " " + p(m[4]) + ":" + p(m[5]) + ":" + p(m[6]) : ""); }
function heads(H, rows) {
  H = (H || []).map((h) => String(h || "").split(/\n/)[0].replace(/\s+(pls\.?\s*(select|enter)|\d{4}[\/-]\d{1,2}[\/-]\d{1,2}).*$/i, "").replace(/[⬍↑↓▲▼↕]/g, "").trim());
  const f = (re) => H.findIndex((h) => re.test(h)), f2 = (...L) => { for (const re of L) { const i = f(re); if (i >= 0) return i; } return -1; };
  let ti = f2(/^(request\s*time|created\s*time|createdtime|time)$/i, /^(request\s*time|created\s*time|createdtime)/i);
  if (ti < 0 && rows && rows.length) for (let j = 0; j < H.length && ti < 0; j++) { let hit = 0, tot = 0; rows.slice(0, 20).forEach((r) => { const v = String((r || [])[j] || "").trim(); if (!v) return; tot++; if (/^\d{4}[\/-]\d{1,2}[\/-]\d{1,2}[ T]\d{1,2}:\d{2}/.test(v)) hit++; }); if (tot && hit / tot > 0.8) ti = j; }
  return { imei: f(/^imei\s*1?$/i), partner: f(/^(company\s*name|user\s*name|username|company)$/i), api: f(/^(api\s*name|operate\s*method|operatemethod|method)$/i), time: ti, req: f2(/^(request(\s*param(eter)?s?)?|params?)$/i, /^(request\s*(data|content|body|info|json)|input|in\s*param\w*)$/i), res: f2(/^(response(\s*param(eter)?s?)?|result|resp\w*|return\w*)$/i, /^(response\s*(data|content|body|info|json|result)|output|out\s*param\w*)$/i) };
}
const deep = (o, k, d) => { if (!o || typeof o !== "object" || (d || 0) > 4) return undefined; if (k in o && o[k] != null) return o[k]; for (const x in o) { const v = deep(o[x], k, (d || 0) + 1); if (v !== undefined) return v; } return undefined; };
const rsn = (e) => String(e || "Failed").replace(/\b\d{14,17}\b/g, "<IMEI>");
// one call as the War Room needs it: err = vivo's errorCode, msg = the exact text of the portal's Response, why / fix / side = BI's note beside it
export function judgeRow(src, M, r) {
  const at = (i) => (i >= 0 ? r[i] || "" : ""), api = String(at(M.api)).trim(), o = LOGX.one(src, { imei: at(M.imei), partner: at(M.partner), api, req: at(M.req), res: at(M.res) }), N = lgNote(src, api, o.st, o.err, o.ec, o.code, o.nt);
  return { src, imei: o.imei, partner: o.partner, api, time: normT(at(M.time)), st: o.st, code: o.code, err: o.ec, msg: o.err || o.msg || "", why: N.why, fix: N.fix, side: N.side, reason: o.st === "fail" ? rsn(o.err) : "", dealer: o.dealer, model: o.model, amt: +String((o.q || {}).financeAmount == null ? "" : o.q.financeAmount).replace(/[^\d.]/g, "") || 0, scheme: s((o.q || {}).scheme, 60), trace: String((o.a && deep(o.a, "traceId")) || "").slice(0, 60) };
}
export function judgeRows(src, H, rows) { const M = heads(H, rows); return rows.map((r) => judgeRow(src, M, r)); }

const EV_ALT = { retno: ["retailernumber", "retailerno", "retailercode", "retailerid", "storecode", "dealercode", "shopcode", "retailernum"], company: ["company", "companyname", "statecompany", "statename", "state", "branch", "branchname", "subsidiary"], finance: ["financecompany", "financecompanyname", "financename", "financer", "financier", "financepartner", "emipartner", "partner", "partnername", "bank", "bankname", "nbfc", "lender", "finance"], date: ["validationtime", "validationdate", "validatedate", "validatetime", "createtime", "createdtime", "createdate", "date"], act: ["activationdate", "activationtime", "activatedate", "activatetime", "activedate", "activetime", "activateddate"], status: ["businessstatus", "status", "imeistatus"], ageing: ["lateactivationageing", "lateactivationaging", "ageing", "aging"], late: ["lateactivation", "islate", "lateactivated", "lateflag"], pre: ["preactivation", "ispre", "preactivated", "preflag"], model: ["model", "modelname", "product", "productname"], store: ["storename", "retailername", "dealername", "shopname", "outletname"], agent: ["agentname", "promotername", "salesname"], imei: ["imei", "imei1", "imeino", "imeinumber"] };
export function evdMap(H) { const N = (H || []).map((h) => String(h == null ? "" : h).toLowerCase().replace(/[^a-z0-9]/g, "")), C = {}; Object.keys(EV_ALT).forEach((k) => { C[k] = -1; for (const w of EV_ALT[k]) { const i = N.indexOf(w); if (i >= 0 && !(k === "finance" && /code|id$/.test(N[i]))) { C[k] = i; break; } } }); return C; }
const yes = (v) => /^(y|yes|true|1|是)$/i.test(String(v || "").trim());
export function evdRows(H, rows) { const C = evdMap(H), g = (r, k) => (C[k] >= 0 ? String(r[C[k]] == null ? "" : r[C[k]]).trim() : ""); return rows.map((r) => ({ src: "evd", imei: g(r, "imei").replace(/\D/g, ""), finance: g(r, "finance"), company: g(r, "company"), retno: g(r, "retno"), state: retState(g(r, "retno")) || g(r, "company"), store: g(r, "store"), model: g(r, "model"), vt: normT(g(r, "date")), at: normT(g(r, "act")), late: yes(g(r, "late")), pre: yes(g(r, "pre")), ageing: g(r, "ageing"), status: g(r, "status"), agent: g(r, "agent") })); }

// ------------------------------------------------------------ index of one saved part (made when it is saved, or the first time it is needed)
const IMR = /(?<!\d)\d{15}(?!\d)/g;
export function indexPart(src, H, rows) {
  const set = new Set(), R = {}, F = {}, M = src === "evd" ? null : heads(H, rows);
  for (const r of rows) { const L = String(r.join("|")).match(IMR); if (L) for (const m of L) set.add(+m.slice(6)); }
  if (src !== "evd") for (const r of rows) { const x = judgeRow(src, M, r); if (x.st === "nores") continue; const d = String(x.time).slice(0, 10), k = s(x.partner, 40) + "|" + s(x.api, 40) + "|" + d, c = R[k] || (R[k] = [0, 0]); c[0]++; if (x.st === "fail") { c[1]++; const w = s(x.partner, 40) + "|" + s(x.api, 40) + "|" + s(x.err || x.reason, 110); F[w] = (F[w] || 0) + 1; } }
  else for (const x of evdRows(H, rows)) { const k = s(x.finance, 40) + "|" + s(x.state, 40) + "|" + String(x.vt).slice(0, 10), c = R[k] || (R[k] = [0, 0, 0]); c[0]++; if (x.late) c[1]++; if (x.pre) c[2]++; }
  const top = (o, n, by) => Object.keys(o).sort((a, b) => by(o[b]) - by(o[a])).slice(0, n).reduce((m, k) => { m[k] = o[k]; return m; }, {});
  const u = new Uint32Array([...set]); return { v: 1, rv: 2, src, n: rows.length, s: Buffer.from(u.buffer).toString("base64"), r: top(R, 400, (c) => c[0]), f: top(F, 80, (c) => c) };
}
const has = (ix, want) => { if (!ix || !ix.s) return []; const b = Buffer.from(ix.s, "base64"), u = new Uint32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), W = new Map(want.map((x) => [+x.slice(6), x])), out = []; for (let i = 0; i < u.length; i++) { const w = W.get(u[i]); if (w) out.push(w); } return out; };
const kx = (id, i) => `pplog:${id}:x${i}`, kp = (id, i) => (i ? `pplog:${id}:p${i}` : `pplog:${id}`);
export async function saveIndex(store, id, i, run, rows) { try { const ix = indexPart(run.src, run.heads, rows); if (!i) Object.assign(ix, { heads: run.heads, parts: +run.parts || 1, at: run.at }); await store.set(kx(id, i), ix); return ix; } catch (e) { return null; } }
// ------------------------------------------------------------ 📦 packed reads (over 50,000 rows, up to 10 lakh): the columns first, a call's own Request / Response only when it is needed
const XC = new Map();
async function openPacked(store, id, end) {
  const now = Date.now(); for (const [k, v] of XC) if (now - v.at > 120e3) XC.delete(k); const c = XC.get(id); if (c) { c.at = now; return c.p; } while (XC.size > 2) XC.delete(XC.keys().next().value);
  const p = (async () => {
    const run = await store.get("pplog:" + id); if (!run || !run.cx) return null; const cx = Object.assign({}, run.cx, { blk: new Array(run.cx.nb || 0) }), n = +run.parts || 1, lack = (L) => L.some((i) => cx.blk[i] == null); let at = 1;
    const more = async (L, until) => { while (lack(L) && at < n && Date.now() < until) { const k = []; while (k.length < 3 && at < n) k.push(at++); (await Promise.all(k.map((i) => store.get(`pplog:${id}:p${i}`)))).forEach((y) => { if (y && y.ix) y.ix.forEach((ix, j) => { cx.blk[ix] = y.b[j]; }); }); } return !lack(L); };
    if (!(await more((cx.cols || []).concat(cx.dict || []), end))) return null; const X = await LOGX.dec(cx);
    X.detail = async (i, until) => { for (const d of (cx.det || []).filter((q) => i >= q.lo && i <= q.hi)) { if (X.D.has(i)) break; if (await more(d.b, until)) await X.block(d); } return X.D.get(i) || null; };
    return { run, X };
  })().catch(() => null);
  XC.set(id, { at: now, p }); const r = await p; if (!r) XC.delete(id); return r;
}
const ST3 = ["ok", "fail", "nores"];
function packedRow(src, X, i, d) {
  const st = ST3[X.st[i]], e = X.str("e", i), api = X.str("a", i), N = lgNote(src, api, st, st === "fail" ? e : "", X.str("k", i), X.str("c", i), X.str("nt", i)), a = d && d[1] ? LOGX.pj(d[1]) : null;
  return { src, imei: X.imei(i), partner: X.str("p", i), api, time: X.time(i), st, code: X.str("c", i), err: X.str("k", i), msg: e, why: N.why, fix: N.fix, side: N.side, reason: st === "fail" ? rsn(e) : "", dealer: X.str("d", i), model: X.str("m", i), trace: String((a && deep(Array.isArray(a) ? a[0] : a, "traceId")) || "").slice(0, 60) };
}
function packedIndex(run, X) {   // calls / failures per partner|api|day and the failure reasons — kept, so the next question doesn't open the read again
  const R = new Map(), F = new Map(), nd = 40000, r = {}, f = {}; for (let i = 0; i < X.n; i++) { if (X.st[i] === 2) continue; const k = (X.p[i] * 256 + X.a[i]) * nd + Math.floor(X.t[i] / 86400); let c = R.get(k); if (!c) R.set(k, c = [0, 0]); c[0]++; if (X.st[i] === 1) { c[1]++; const w = (X.p[i] * 256 + X.a[i]) * 400001 + X.e[i]; F.set(w, (F.get(w) || 0) + 1); } }
  const nm = (v) => s(X.N.p[Math.floor(v / 256)], 40) + "|" + s(X.N.a[v % 256], 40), day = (d) => (d ? new Date((d * 86400 + 946684800) * 1000).toISOString().slice(0, 10) : "");
  [...R].sort((a, b) => b[1][0] - a[1][0]).slice(0, 400).forEach(([k, c]) => { r[nm(Math.floor(k / nd)) + "|" + day(k % nd)] = c; }); [...F].sort((a, b) => b[1] - a[1]).slice(0, 80).forEach(([k, c]) => { const w = nm(Math.floor(k / 400001)) + "|" + s(rsn(X.N.e[k % 400001]), 110); f[w] = (f[w] || 0) + c; });
  return { v: 1, rv: 2, packed: 1, src: run.src, n: X.n, s: "", r, f, heads: run.heads, parts: 1, at: run.at };
}
const stale = (ix, src) => !!ix && src === "old" && !(ix.rv >= 2);   // made before the Flag API was read rightly (0 = blocked): made again
async function pool(L, n, fn) { let i = 0; await Promise.all(Array.from({ length: Math.min(n, L.length) }, async () => { while (i < L.length) { const k = i++; try { await fn(L[k], k); } catch (e) { } } })); }
async function eachIndex(store, end, cb, o = {}) {   // newest runs first; a missing index is made on the way and kept
  const idx = ((await store.get("pplog:idx")) || []).filter((r) => !o.src || o.src.includes(r.src)).slice(0, 30); let cut = false, parts = 0; const metas = [];
  await pool(idx, 6, async (r) => {
    if (Date.now() > end) { cut = true; return; } let m = await store.get(kx(r.id, 0)); if (stale(m, r.src)) m = null;
    if (!m || !m.heads) { const run = await store.get("pplog:" + r.id); if (!run) return; if (run.cx) { const P = await openPacked(store, r.id, end); if (!P) { cut = true; return; } m = packedIndex(run, P.X); await store.set(kx(r.id, 0), m); } else m = (await saveIndex(store, r.id, 0, run, run.rows || [])) || { heads: run.heads, parts: +run.parts || 1, src: run.src, at: run.at }; }
    metas.push({ r, m }); parts++; await cb(r, m, 0, m);
  });
  const L = []; metas.sort((x, y) => y.r.at - x.r.at).forEach(({ r, m }) => { for (let i = 1; i < (m.parts || 1); i++) L.push([r, m, i]); });
  await pool(L, 8, async ([r, m, i]) => {
    if (Date.now() > end) { cut = true; return; } let ix = await store.get(kx(r.id, i)); if (stale(ix, m.src || r.src)) ix = null;
    if (!ix) { const p = await store.get(kp(r.id, i)); if (!p) return; ix = await saveIndex(store, r.id, i, { src: m.src || r.src, heads: m.heads, parts: m.parts }, p.rows || []); }
    parts++; if (ix) await cb(r, m, i, ix);
  });
  return { runs: metas.length, parts, cut };
}
export async function findImeis(store, imeis, o = {}) {
  const t0 = Date.now(), end = t0 + (o.ms || 45000), want = [...new Set(imeis.map(String))].filter((x) => /^\d{15}$/.test(x)).slice(0, 25), at = [], hits = [], evd = []; if (!want.length) return { hits, evd, runs: 0, parts: 0, ms: 0 };
  const big = [], st = await eachIndex(store, end, async (r, m, i, ix) => { if (m.packed) { big.push(r); return; } const h = has(ix, want); if (h.length) at.push([r, m, i, h]); });
  await pool(big.sort((a, b) => b.at - a.at), 1, async (r) => {   // one after the other: each is tens of MB once open
    const P = await openPacked(store, r.id, end); if (!P) { st.cut = true; return; } const X = P.X, W = new Set(want.map(Number)), L = []; for (let i = 0; i < X.n && L.length < 400; i++) if (W.has(X.im[i])) L.push(i);
    const F = L.filter((i) => X.st[i] === 1).sort((a, b) => X.t[b] - X.t[a]).slice(0, 4), D = new Map(); for (const i of F) { if (Date.now() > end - 4000) break; D.set(i, await X.detail(i, end - 3000)); }
    L.forEach((i) => hits.push(Object.assign(packedRow(P.run.src, X, i, D.get(i)), { run: r.id, readAt: r.at })));
  });
  await pool(at.slice(0, 60), 6, async ([r, m, i, h]) => {
    const p = await store.get(kp(r.id, i)); if (!p) return; const rows = (p.rows || []).filter((x) => { const t = x.join("|"); return h.some((im) => t.includes(im)); }).slice(0, 200), src = m.src || r.src;
    if (src === "evd") evdRows(m.heads, rows).forEach((x) => { if (want.includes(x.imei)) evd.push(Object.assign(x, { run: r.id, readAt: r.at })); });
    else judgeRows(src, m.heads, rows).forEach((x) => { const im = want.find((w) => x.imei === w || h.includes(w)); hits.push(Object.assign(x, { imei: want.includes(x.imei) ? x.imei : im, run: r.id, readAt: r.at })); });
  });
  // the same call can be in two saved reads
  const uniq = (L, key) => { const S0 = new Set(); return L.filter((x) => { const k = key(x); if (S0.has(k)) return false; S0.add(k); return true; }); };
  return { hits: uniq(hits, (x) => [x.src, x.imei, x.api, x.time, x.partner, x.st].join("|")).sort((a, b) => (a.time < b.time ? -1 : 1)), evd: uniq(evd, (x) => [x.imei, x.vt, x.finance, x.at].join("|")).sort((a, b) => (a.vt < b.vt ? -1 : 1)), runs: st.runs, parts: st.parts, cut: st.cut, ms: Date.now() - t0 };
}
export async function rollup(store, o = {}) {
  const end = Date.now() + (o.ms || 20000), by = {}, why = {}, seen = new Set();
  const st = await eachIndex(store, end, async (r, m, i, ix) => { for (const k in ix.r || {}) { const c = by[k] || (by[k] = [0, 0, 0]); ix.r[k].forEach((v, j) => { c[j] = (c[j] || 0) + v; }); } for (const k in ix.f || {}) why[k] = (why[k] || 0) + ix.f[k]; seen.add(r.id); }, { src: o.src || ["old", "new"] });
  return { by, why, runs: st.runs, parts: st.parts, cut: st.cut };
}
