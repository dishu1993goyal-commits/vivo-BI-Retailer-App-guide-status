// 🔎 IMEI search engine: find IMEIs in all saved searches — the ones that were searched and every IMEI inside their transfer orders —
// and the last known facts of an IMEI (stock, dealer, model, activation, last API calls), used by “Fix an error” in the search engine and in the two API testers.
//   imss:<id>   the saved search itself (written by ims-core)      imsn:<id>   its index: { v, upd, s: text } or { v, upd, z: gzip, base64 }
//   text of an index, one line each:
//     I~imei~status~state company~model~retailer code~flags~second imei (or 86746*****05482)~store code~retailer name~activated (1/0)~activation time~first sale~held by~number of API calls~company it was in before~when it was read (seconds, base 36)
//       flags: I inventory · V EMI validation · F factory report · L API log had it; small letters = looked up there without a hit
//     C~imei~[[time, company, API, "ok"|"fail"|"nores", errorCode, message, dealerCode, modelName], …]   the newest calls
//     V~imei~finance company~partner~validation date~store code
//     M~number~product (SKU)          O~order~from~to~created~status~remark      then the numbers of this order: “imei.model,imei.model,…”
import { gunzipSync, gzipSync } from "node:zlib";
import { LOGX } from "./logx.mjs";
import { flagNow } from "./soapapi-core.mjs";
const V = 3, t1 = (v, n) => String(v == null ? "" : v).replace(/[~\r\n]+/g, " ").replace(/\s+/g, " ").trim().slice(0, n || 90);
const J = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
export const modelOf = (sku) => { const s = String(sku || "").trim(); if (/_EX/i.test(s)) return s.replace(/\s*_EX[\s\S]*$/i, "").trim(); const m = /^(.*?\(\s*\d+\s*(?:\+\s*\d+)?\s*(?:GB?|TB?)?\s*\))/i.exec(s); return (m ? m[1] : s).trim(); };
export const bodyOf = (x) => { if (!x) return null; try { return JSON.parse(x.z ? gunzipSync(Buffer.from(x.z, "base64")).toString("utf8") : x.s || "null"); } catch (e) { return null; } };
const SN = (x) => !/^\d{15}$/.test(x);

export function textIdx(S) {   // one saved search → its text
  const H = S.H || {}, out = [], IX = {}, col = (k, re) => { const q = k + re.source; if (!(q in IX)) IX[q] = (H[k] || []).findIndex((h) => re.test(String(h).trim())); return IX[q]; }, g = (k, r, re, n) => { const i = r ? col(k, re) : -1; return i >= 0 ? t1(r[i], n) : ""; };
  const one = (B, x) => ((S[B] || {})[x] || [])[0] || null, sel = S.sel || {}, qd = S.qd || null, nq = new Set(S.nq || []), was = (x, k, s) => (qd && qd[k] ? !!qd[k][x] : !!sel[s] && !nq.has(x)), Lh = H.l || [], li = (re) => Lh.findIndex((h) => re.test(String(h).trim())), LI = { im: li(/^imei$/i), co: li(/^company\s*name$/i), ap: li(/^api\s*name$/i), t: li(/^request\s*time$/i), q: li(/^request\s*param/i), a: li(/^response\s*param/i) };
  for (const x of S.imeis || []) {
    const i = one("I", x), v = one("V", x), f = one("F", x), l = (S.L || {})[x] || [], c = [], fl = (i ? "I" : was(x, "i", "inv") ? "i" : "") + (v ? "V" : was(x, "v", "val") ? "v" : "") + (f ? "F" : was(x, "f", "fac") ? "f" : "") + (l.length ? "L" : !SN(x) && was(x, "l", "log") ? "l" : "");
    let held = "", i2 = ""; const at = (r, k) => (k >= 0 && r[k] != null ? String(r[k]) : ""), ls = l.slice().sort((p, q) => (at(p, LI.t) < at(q, LI.t) ? 1 : -1));
    for (let k = 0, open = true; k < ls.length && (k < 8 || open); k++) { const r = ls[k], o = LOGX.one("new", { imei: at(r, LI.im), partner: at(r, LI.co), api: at(r, LI.ap), req: at(r, LI.q), res: at(r, LI.a) }), a = at(r, LI.ap).trim(), m2 = i2 ? null : /"imei2"\s*:\s*"?(\d{15})/.exec(at(r, LI.a)); if (m2 && m2[1] !== x) i2 = m2[1]; if (k < 8) c.push([at(r, LI.t).slice(0, 19), t1(o.partner, 40), t1(a, 40), o.st, t1(o.ec, 60), t1(o.st === "fail" ? o.err : o.msg, 160), t1(o.dealer, 40), t1(o.model, 60)]); if (open && o.st === "ok") { if (/release/i.test(a)) open = false; else if (/^process/i.test(a)) { held = t1(o.partner, 40) + ", " + at(r, LI.t).slice(0, 16); open = false; } } }
    const sku = i ? g("i", i, /^product\s*\(sku\)$|^product(\s*name)?$/i, 120) : "", fm = f ? g("f", f, /^model\s*(variant|\/?\s*version)$/i) || g("f", f, /^sku$/i) || g("f", f, /^spu\s*name$/i) : "", bg = g("i", i, /^background\s*status$/i), act = g("i", i, /^background\s*activation\s*time$/i) || g("v", v, /^activation\s*(date|time)$/i) || g("f", f, /^activation\s*date$/i), seen = ((S.G || {})[x] || []).filter((y) => y[0] !== (S.co || {})[x]);
    out.push(["I", x, g("i", i, /^business\s*status$/i) || (!i ? g("v", v, /^business\s*status$/i) : ""), t1((S.co || {})[x], 90), t1(modelOf(sku) || g("v", v, /^model(\s*name)?$/i) || modelOf(fm), 80), g("i", i, /^retailer\s*(code|no\.?|number)$/i, 40) || g("v", v, /^retailer\s*(code|no\.?|number)$/i, 40), fl, t1((S.alt || {})[x], 20) || g("i", i, /^imei\s*\(?2\)?$/i, 20) || g("v", v, /^imei\s*2$/i, 20) || i2 || g("f", f, /^imei\s*\(?2\)?$/i, 20), g("i", i, /^store\s*(code|no\.?|number)$/i, 40) || g("v", v, /^store\s*(code|no\.?|number)$/i, 40), g("i", i, /^retailer\s*name$/i, 70) || g("v", v, /^(store|retailer)\s*name$/i, 70), bg ? (/not/i.test(bg) ? "0" : "1") : act ? "1" : "", act.slice(0, 19), g("i", i, /^first\s*sales?\s*time$/i, 19), held, (S.Lm || {})[x] || l.length || "", seen.map((y) => t1(y[0], 40) + ": " + t1(y[1], 40)).join("; ").slice(0, 160), Math.round((+(S.tm || {})[x] || +S.at || 0) / 1000).toString(36)].join("~"));
    if (c.length) out.push("C~" + x + "~" + JSON.stringify(c)); if (v) out.push(["V", x, g("v", v, /(^|·\s*)finance\s*company$/i, 50), g("v", v, /^partner$/i, 50), (g("v", v, /^system\s*verif\w*\s*date$/i) + " " + g("v", v, /^validation\s*time$/i)).trim().slice(0, 19), g("v", v, /^store\s*code$/i, 40)].join("~"));
  }
  if (S.T && Array.isArray(S.T.O)) { (S.T.M || []).forEach((m, k) => out.push("M~" + k + "~" + t1(m, 120))); for (const o of S.T.O) { out.push(["O", t1(o.n, 40), t1(o.a, 6), t1(o.b, 6), t1(o.t, 19), t1(o.s, 30), t1(o.r, 160)].join("~")); out.push((o.x || []).map((y) => y[0] + "." + y[1]).join(",")); } }
  return out.join("\n") + "\n";
}
const CACHE = new Map();   // kept between two calls of the same server
export async function saveIndex(store, id, S, upd) { try { const s = textIdx(S), d = s.length > 24000 ? { v: V, upd, z: gzipSync(s).toString("base64") } : { v: V, upd, s }; CACHE.set(id, { upd, s }); await store.set("imsn:" + id, d); return s; } catch (e) { return ""; } }
async function textOf(store, row, until) {   // the index of a saved search; older ones get theirs the first time they are looked through
  const c = CACHE.get(row.id); if (c && c.upd === row.upd) return c.s; const d = await store.get("imsn:" + row.id); if (d && d.v === V && d.upd === row.upd) { const s = d.z ? gunzipSync(Buffer.from(d.z, "base64")).toString("utf8") : d.s || ""; CACHE.set(row.id, { upd: row.upd, s }); while (CACHE.size > 80) CACHE.delete(CACHE.keys().next().value); return s; }
  if (Date.now() > until) return null; const S = bodyOf(await store.get("imss:" + row.id)); return S ? await saveIndex(store, row.id, S, row.upd) : "";
}
export async function texts(store, ms) { const X = ((await store.get("imsx")) || []).slice(0, 60), until = Date.now() + (ms || 7000), out = []; let i = 0, more = 0; await Promise.all(Array.from({ length: 8 }, async () => { while (i < X.length) { const k = i++, s = await textOf(store, X[k], until); if (s == null) more++; else out[k] = { row: X[k], s }; } })); return { L: out.filter(Boolean), more }; }
const line = (s, p) => { const a = s.lastIndexOf("\n", p) + 1, b = s.indexOf("\n", p); return s.slice(a, b < 0 ? s.length : b); };
const rowI = (row, l) => { const p = l.split("~"); return { id: row.id, at: row.upd || row.at, rt: p[16] ? parseInt(p[16], 36) * 1000 : 0, k: "s", s: p[2], c: p[3], m: p[4], d: p[5], f: p[6], i2: p[7], st: p[8], rn: p[9], a: p[10], aa: p[11], fs: p[12], h: p[13], n: +p[14] || 0, b: p[15] || "" }; };
const lineI = (s, x) => { const h = "I~" + x + "~", p = s.startsWith(h) ? 0 : s.indexOf("\n" + h) + 1; return p || s.startsWith(h) ? line(s, p) : ""; };
function ordersOf(D, x) {   // every order of this search that has the number
  const s = D.s, out = []; let p = s.indexOf("\nO~"); if (p < 0) p = s.startsWith("O~") ? 0 : -1; if (p < 0) return out; const re = x + "."; while ((p = s.indexOf(re, p)) >= 0) { if (p && !/[\n,]/.test(s[p - 1])) { p += re.length; continue; } const a = s.lastIndexOf("\n", p), h = line(s, a - 1).split("~"), e = s.slice(p + re.length, p + re.length + 6).match(/^\d+/), mp = e ? s.indexOf("\nM~" + e[0] + "~") + 1 : 0; if (h[0] === "O") out.push({ id: D.row.id, at: D.row.upd || D.row.at, k: "o", o: h.slice(1), m: mp > 0 ? line(s, mp).split("~").slice(2).join("~") : "" }); p = s.indexOf("\n", p); if (p < 0) break; } return out;
}
// { q: [numbers or last digits], ord: [order numbers] } → { hits: [{ x, R: [records, newest first] }], none }
export async function findAction(b, ctx) {
  const { store } = ctx, Q = [...new Set((Array.isArray(b.q) ? b.q : []).map((x) => String(x || "").toUpperCase().replace(/[^A-Z0-9]/g, "")).filter((x) => x.length >= 4 && x.length <= 30))].slice(0, 500), OQ = (Array.isArray(b.ord) ? b.ord : []).map((x) => t1(x, 40).toUpperCase()).filter((x) => x.length > 6).slice(0, 50), D = await texts(store, 7000); if (D.more) return J(200, { ok: true, more: D.more });
  const hits = new Map(), got = new Set(), add = (x, r) => { const L = hits.get(x) || hits.set(x, []).get(x); if (L.length < 40) L.push(r); }; let cut = 0;
  for (const d of D.L) { const all = Q.length > 25 ? new Set(d.s.match(/(?<=^|[\n,~])[A-Z0-9]{6,30}(?=[.~])/g) || []) : null; for (const q of Q) {
    if (all && (/^\d{15}$/.test(q) || !/^\d+$/.test(q)) && !all.has(q)) continue;   // long lists: only what is in there is looked at closely
    if (/^\d{15}$/.test(q) || !/^\d+$/.test(q)) { const l = lineI(d.s, q); if (l) { add(q, rowI(d.row, l)); got.add(q); } ordersOf(d, q).forEach((r) => { add(q, r); got.add(q); }); if (!l && /^\d{15}$/.test(q)) { const p = d.s.indexOf("~" + q + "~"); if (p > 0) { const k = line(d.s, p); if (k.startsWith("I~")) { const r = rowI(d.row, k), y = k.split("~")[1]; r.as = q; add(y, r); got.add(q); } } } continue; }   // the second IMEI of a phone finds it too
    const seen = new Set(), re = new RegExp("(?:^|[\\n,]|I~)([A-Z0-9]*" + q + "[A-Z0-9]*)(?=[.~])", "g"); let m; while ((m = re.exec(d.s))) { const y = m[1]; if (y.length < 6 || seen.has(y) || /^TF/.test(y)) continue; seen.add(y); if (hits.size > 300 && !hits.has(y)) { cut = 1; break; } const l = lineI(d.s, y); if (l) add(y, rowI(d.row, l)); ordersOf(d, y).forEach((r) => add(y, r)); if (hits.has(y)) got.add(q); }
  } }
  for (const d of D.L) for (const q of OQ) { let p = -1; while ((p = d.s.indexOf("\nO~" + q, p + 1)) >= 0) { const h = line(d.s, p + 1).split("~"); add(h[1], { id: d.row.id, at: d.row.upd || d.row.at, k: "o", o: h.slice(1), m: "" }); got.add(q); if (hits.size > 200) { cut = 1; break; } } }
  const ord = (x) => { const i = Q.indexOf(x); return i < 0 ? 1e6 : i; }, out = [...hits].map(([x, R]) => ({ x, R: R.sort((p, q) => (q.k === "s" && q.f ? 1 : 0) - (p.k === "s" && p.f ? 1 : 0) || q.at - p.at) })).sort((p, q) => ord(p.x) - ord(q.x));
  return J(200, { ok: true, hits: out, none: Q.concat(OQ).filter((q) => !got.has(q)), cut, n: D.L.length });
}
// ---------------------------------------------------------------- 🩺 Fix an error: what is known about a phone
const nmz = (v) => String(v || "").toLowerCase().replace(/vivo|gb|ram|rom|[^a-z0-9]/g, "");
function pool(D) {   // phones that stand in stock now (they can take another one's place in a test) · the number ranges that vivo uses
  const seen = new Set(), alts = [], tac = new Map();
  for (const d of D) for (const l of d.s.split("\n")) { if (l[0] !== "I" || l[1] !== "~") { if (l[0] === "M" || l[0] === "O") break; continue; } const y = l.slice(2, l.indexOf("~", 2)); if (SN(y)) continue; if (/[IVFL]/.test(l.split("~")[6] || "")) tac.set(y.slice(0, 8), (tac.get(y.slice(0, 8)) || 0) + 1); if (seen.has(y)) continue; seen.add(y); if (!/^I~[^~]*~in\s*stock~/i.test(l)) continue; const r = rowI(d.row, l); r.x = y; if (r.rt) r.at = r.rt; if (r.a !== "1" && r.d && r.m && !r.h) alts.push(Object.assign(r, { z: nmz(r.m) })); }   // the newest search counts
  return { alts, tac };
}
const lu15 = (s) => { let t = 0; for (let i = 0; i < 15; i++) { let n = +s[14 - i]; if (i % 2) { n *= 2; if (n > 9) n -= 9; } t += n; } return t % 10 === 0; };
export function factsOf(D, B, imei, model) {   // from all saved searches, the newest counts
  const F = { inv: null, val: null, calls: [], orders: [], alts: [], near: [] };
  for (const d of D) {
    const l = lineI(d.s, imei) || (() => { const p = SN(imei) ? -1 : d.s.indexOf("~" + imei + "~"), k = p > 0 ? line(d.s, p) : ""; return k.startsWith("I~") ? k : ""; })();
    if (l) {
      const r = rowI(d.row, l), y = l.split("~")[1], c = d.s.indexOf("\nC~" + y + "~"), v = d.s.indexOf("\nV~" + y + "~"); r.x = y; if (r.rt) r.at = r.rt; if (/[Ii]/.test(r.f) && (!F.inv || r.at > F.inv.at)) F.inv = r; if (!model && r.m) model = r.m;
      if ((c >= 0 || /l/.test(r.f)) && (!F.callsAt || r.at > F.callsAt)) { F.calls = []; F.callsAt = r.at; if (c >= 0) try { F.calls = JSON.parse(line(d.s, c + 1).slice(("C~" + y + "~").length)); } catch (e) { } }
      if (v >= 0 && (!F.val || r.at > F.val.at)) { const p = line(d.s, v + 1).split("~"); F.val = { at: r.at, fin: p[2], par: p[3], t: p[4], st: p[5] }; }
    }
    if (F.orders.length < 3) F.orders.push(...ordersOf(d, imei).slice(0, 3 - F.orders.length));
  }
  if ((!F.inv || (/i/.test(F.inv.f) && !/I/.test(F.inv.f))) && !SN(imei)) {   // the second IMEI of a phone, known only with stars: first and last digits fit, and the number lies close to the first IMEI
    const re = new RegExp("^I~(\\d{15})~[^\\n]*~(" + imei.slice(0, 3) + "\\d{0,6})\\*{2,9}(\\d{2,8})~", "gm"); let bd = 3e4; for (const d of D) { let m; re.lastIndex = 0; while ((m = re.exec(d.s))) { const y = m[1], k = Math.abs(+imei.slice(0, 14) - +y.slice(0, 14)); if (y === imei || k >= bd || !imei.startsWith(m[2]) || !imei.endsWith(m[3]) || m[2].length + m[3].length < 7) continue; const q = rowI(d.row, line(d.s, m.index)); q.x = y; if (q.rt) q.at = q.rt; if (!/I/.test(q.f)) continue; bd = k; F.inv = q; if (!model) model = q.m; } }
  }
  if (F.inv) { const i = F.inv; F.inv = { at: i.at, s: i.s, c: i.c, m: i.m, d: i.d, st: i.st, rn: i.rn, a: i.a, aa: i.aa, fs: i.fs, i2: i.i2, x: i.x, b: i.b, gone: /return.{0,16}factor|factor.{0,16}return/i.test(i.s) ? 1 : 0, none: /i/.test(i.f) && !/I/.test(i.f) ? 1 : 0, mk: i.x !== imei && /\*/.test(i.i2) ? 1 : 0 }; }
  const want = nmz(model); F.alts = B.alts.filter((r) => r.x !== imei).map((r, i) => [r.z === want && want ? 0 : want && (r.z.startsWith(want.slice(0, 6)) || want.startsWith(r.z.slice(0, 6))) ? 1 : 2, i, r]).sort((p, q) => p[0] - q[0] || p[1] - q[1]).slice(0, 6).map((x) => { const r = x[2]; return { x: r.x, m: r.m, d: r.d, st: r.st, rn: r.rn, c: r.c, at: r.at, same: x[0] === 0 ? 1 : 0 }; }); F.model = model || "";
  if (!SN(imei) && !(F.inv && !F.inv.none) && !F.orders.length) {   // a typing mistake? One wrong digit, or two neighbours swapped, that leads to a phone vivo knows
    const C = new Set(); for (let i = 0; i < 15; i++) for (let k = 0; k < 10; k++) { const z = imei.slice(0, i) + k + imei.slice(i + 1); if (z !== imei && lu15(z)) C.add(z); } for (let i = 0; i < 14; i++) { const z = imei.slice(0, i) + imei[i + 1] + imei[i] + imei.slice(i + 2); if (z !== imei && lu15(z)) C.add(z); }
    const A = [...C].map((z) => ({ z, k: D.some((d) => !!lineI(d.s, z) || d.s.includes("," + z + ".") || d.s.includes("\n" + z + ".")) ? 2 : B.tac.has(z.slice(0, 8)) && !lu15(imei) && !B.tac.has(imei.slice(0, 8)) ? 1 : 0 })).filter((x) => x.k).sort((p, q) => q.k - p.k); if (A.length) F.near = A.filter((x) => x.k === A[0].k).slice(0, 4).map((x) => [x.z, x.k]);
  }
  return F;
}
// { L: [{ imei, model }], env, sys, logs } → { f: { imei: facts }, names: [saved logins], codes }. logs = 1: also the API logs and the EMI validation report that were read in Product permissions
export async function factsAction(b, ctx) {
  const { store } = ctx, seen = new Set(), Q = (Array.isArray(b.L) ? b.L : []).map((x) => ({ imei: String((x && x.imei) || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 30), model: t1(x && x.model, 80) })).filter((x) => x.imei.length > 5 && !seen.has(x.imei) && seen.add(x.imei)).slice(0, 60); if (!Q.length) return J(400, { ok: false, error: "No IMEI" });
  if (b.logs) {
    const { findImeis } = await import("./logjudge.mjs"), R = await findImeis(store, Q.map((x) => x.imei), { ms: 7000 }), f = {}; for (const q of Q) f[q.imei] = { calls: [], val: null };
    for (const h of R.hits) { const o = f[h.imei]; if (o) o.calls.push([h.time, t1(h.partner, 40), t1(h.api, 40), h.st, t1(h.err, 60), t1(h.msg, 160), t1(h.dealer, 40), t1(h.model, 60), h.src]); } for (const k in f) f[k].calls = f[k].calls.sort((p, q) => (p[0] < q[0] ? 1 : -1)).slice(0, 30);
    for (const v of R.evd) { const o = f[v.imei]; if (o) o.val = { at: v.readAt, fin: t1(v.finance, 50), par: "", t: v.vt, st: "", aa: v.at, s: t1(v.status, 40), d: t1(v.retno, 40), m: t1(v.model, 80), c: t1(v.company, 60), rn: t1(v.store, 60) }; } return J(200, { ok: true, f, runs: R.runs, cut: !!R.cut });
  }
  const [X, cfg, ec, pw, tests] = await Promise.all([texts(store, 6000), store.get("imscfg"), store.get("eapicfg"), store.get(b.sys === "old" ? "sapipw" : "eapipw:" + (b.env === "uat" ? "uat" : "prod")), Promise.all(Q.map((q) => store.get("imst:" + q.imei)))]), B = pool(X.L), f = {}, codes = (cfg && cfg.codes) || {}, cn = (c) => String(c || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  Q.forEach((q, i) => { const F = factsOf(X.L, B, q.imei, q.model); F.tests = ((tests[i] && tests[i].r) || []).slice(0, 14); if (F.inv && F.inv.c) { const k = Object.keys(codes).find((c) => cn(c) === cn(F.inv.c)); if (k) F.stc = codes[k]; } f[q.imei] = F; });
  if (Q.length < 6) { const A = [...new Set(Object.values(f).flatMap((F) => F.alts.map((x) => x.x)))], held = new Set(); await Promise.all(A.map(async (x) => { const d = await store.get("imst:" + x); for (const y0 of (d && d.r) || []) { const y = flagNow(y0); if (!y.ok || y.env === "uat") continue; if (/release|^update|^unflag/i.test(y.ep)) return; if (/^process|^getimeiinfo(_new|_retailer)?$|^flag/i.test(y.ep)) { held.add(x); return; } } })); for (const F of Object.values(f)) F.alts = F.alts.filter((x) => !held.has(x.x)); }   // a phone that an own test holds is no help
  const e = ec && ec.envs && ec.envs[b.env === "uat" ? "uat" : "prod"]; return J(200, { ok: true, f, names: Object.keys(pw || {}).concat(b.sys !== "old" && e && e.company ? [e.company] : []), more: X.more });
}
