// Counter Rescue — customers who are at the counter right now and whose EMI request failed.
// A "watch station" (an HO phone or computer that is signed in to vWork) reads the new EMI log every few minutes and hands the calls over here;
// every failed customer becomes a case for the state team, with the cause in simple words and what to do now. A later approval in the log closes the case by itself.
//
// Actions (BI login): crs-get · crs-in · crs-beat · crs-cfg · crs-act · crs-test · crs-watch · crs-days
// Storage:
//   crs:cfg               { every, on:{V1:1,…}, h0, h1, min, ho }
//   crs:st                { on, u, by, at, last, every, n, err, dev }                    the watch station
//   crs:d:<day>:<state>   { c: { "<imei>|<group>": case } }
//     case                { im, g, p, ps:[…], api, v, ec, msg, d: dealer, m: model, amt, sch, t1, tn, n, st: open | ready | sold, okAt, okP, rdAt, told }
//   crs:a:<day>:<state>:<case> { st: on | ok | no, by, at, note }                       what a person said about it
//   crs:ok:<day>          { <imei>: [time, partner, dealer, model, group] }             approvals of the day
//   crs:h:<day>           { h: { <hour>: [calls, failed] }, p: { <partner>: [calls, failed] } }
//   crs:seen              calls of the last reads (a read overlaps the one before)
import { J, s, istDay, istTime, pool, may, note, news, people, later, codeState, IST } from "./agents-core.mjs";
import { judgeRows } from "./logjudge.mjs";
import { APIERR } from "./apierr.mjs";

const DEF = { every: 5, on: { V1: 1, V2: 1, V3: 1, V4: 1, V5: 0, V6: 1, V7: 1, V9: 1 }, h0: 10, h1: 22, min: 1, ho: 1, fast: 1 };
export async function crsCfg(store) { const c = (await store.get("crs:cfg")) || {}; return Object.assign({}, DEF, c, { on: Object.assign({}, DEF.on, c.on || {}) }); }
// what the state team does now (V = the simple cause)
export const DO = {
  V1: { t: "IMEI or model is wrong", now: ["Call the store. Let them scan IMEI 1 from the box.", "Let them choose the model with the same RAM and storage as on the box.", "Try again while the customer is there."] },
  V2: { t: "Phone isn't in this store's stock", now: ["Ask the store: is {d} your own dealer code?", "Yes: let the distributor do the sales upload of this IMEI to {d} now.", "Phone came by stock transfer today: vivo may know it only tomorrow. Tap “Watch until ready”."] },
  V3: { t: "Model isn't set up for this partner", now: ["Let the store offer another finance partner now.", "The model should be in the offer: tell HO the model and the partner."] },
  V4: { t: "An EMI or offer is already active", now: ["Ask the store to open the last transaction. It may already be approved.", "It was cancelled: that finance partner must release the IMEI first.", "Another customer: use another phone."] },
  V5: { t: "Result not known yet", now: ["The store must not send it again. Check the status in the partner app first."] },
  V6: { t: "Activation date doesn't allow it", now: ["Use a new, sealed phone for this customer.", "The phone is still sealed: ask for a photo of the box and send it to HO."] },
  V7: { t: "Phone is blocked by vivo", now: ["Use another phone for this customer.", "Send the IMEI to HO."] },
  V9: { t: "Technical problem at the partner", now: ["Nothing to correct in the store. HO sees this case too.", "Let the store offer another finance partner meanwhile."] },
};
const kind = (api) => (/release|updateimeiinfo/i.test(api) ? "r" : /^query|NoBlock/i.test(api) ? "q" : "p"), group = (api) => (/installment|getimeiinfo_new|getimeiinfowithnoblock/i.test(api) ? "emi" : /trade/i.test(api) ? "trade" : "other");
const fnv = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
export const tms = (x) => Date.parse(String(x).replace(" ", "T") + "Z") - IST;   // "2026-12-25 14:03:07" (IST) → ms
const mask = (im) => "•••••••••" + String(im).slice(-6);

// ------------------------------------------------------------------ a read of the log → cases
export async function takeRows(ctx, heads, raw, part) {   // part: more pieces of the same read follow, the alerts wait for the last one
  const { store } = ctx, C = await crsCfg(store), now = Date.now(), simple = ((await store.get("eapimsg")) || {}).simple, rows = judgeRows("new", heads, raw).filter((x) => /^\d{15}$/.test(x.imei) && /^\d{4}-\d{2}-\d{2} \d{2}:/.test(x.time)).sort((a, b) => (a.time < b.time ? -1 : 1));
  const old = new Set((await store.get("crs:seen")) || []), keys = [], fresh = rows.filter((x) => { const k = fnv([x.imei, x.api, x.time, x.partner, x.st, x.trace].join("|")); if (old.has(k)) return false; old.add(k); keys.push(k); return true; });
  await store.set("crs:seen", [...old].slice(-8000)); const out = { rows: rows.length, fresh: fresh.length, cases: 0, sold: 0, ready: 0, newest: rows.length ? rows[rows.length - 1].time : "" }, tell = {};
  for (const day of [...new Set(fresh.map((x) => x.time.slice(0, 10)).concat(part ? [] : istDay(now)))]) {
    const ds = await pool(await store.list("crs:d:" + day + ":"), 20, async (k) => [k.slice(17), (await store.get(k)) || { c: {} }]), D = Object.fromEntries(ds), dirty = new Set(), OK = (await store.get("crs:ok:" + day)) || {}, H = (await store.get("crs:h:" + day)) || { h: {}, p: {} }; let okDirty = false;
    const find = (k) => { for (const st in D) if (D[st].c[k]) return st; return ""; };
    for (const x of fresh.filter((y) => y.time.slice(0, 10) === day)) {
      const kd = kind(x.api), g = group(x.api), k = x.imei + "|" + g, h = +x.time.slice(11, 13), a = (H.h[h] = H.h[h] || [0, 0]), pn = s(x.partner, 40) || "?", pp = (H.p[pn] = H.p[pn] || [0, 0]); a[0]++; pp[0]++; if (x.st === "fail") { a[1]++; pp[1]++; } if (kd === "r") continue;
      const at = find(k), c = at ? D[at].c[k] : null, ho = codeState(x.dealer);
      if (x.st === "ok") {
        if (kd === "p") { OK[x.imei] = [x.time.slice(11), pn, s(x.dealer, 30), s(x.model, 60), g]; okDirty = true; if (c && c.st !== "sold") { Object.assign(c, { st: "sold", okAt: x.time, okP: pn, okD: s(x.dealer, 30) }); if (x.amt) c.amt = x.amt; dirty.add(at); out.sold++; } }
        else if (c && c.st === "open" && x.time >= c.tn) { c.st = "ready"; c.rdAt = x.time; dirty.add(at); out.ready++; } continue;
      }
      const e = APIERR.of({ errorCode: x.err, message: x.msg, net: x.st === "nores" }, simple), v = e.id; if (v === "V8" || v === "V10" || !C.on[v]) continue; const okk = OK[x.imei]; if (okk && okk[4] === g && okk[0] <= x.time.slice(11)) continue;   // sold already: a second try after the approval isn't a lost customer
      let st = at; if (!c) { st = ho || "Other"; D[st] = D[st] || { c: {} }; D[st].c[k] = { im: x.imei, g, ps: [], n: 0, t1: x.time, st: "open" }; out.cases++; } else if (ho && ho !== at && x.dealer !== c.d) { D[ho] = D[ho] || { c: {} }; D[ho].c[k] = c; delete D[at].c[k]; dirty.add(at); st = ho; c.told = 0; }   // tried again with a code of another state: that team can help
      const z = D[st].c[k]; if (z.st === "sold") continue; Object.assign(z, { p: pn, api: s(x.api, 40), v, ec: e.code || s(x.err, 60), msg: s(x.msg, 200), d: s(x.dealer, 30), m: s(x.model, 60), tn: x.time, st: "open" }); z.n++; if (x.amt) z.amt = x.amt; if (x.scheme) z.sch = x.scheme; if (!z.ps.includes(pn)) z.ps = z.ps.concat(pn).slice(-8); dirty.add(st);
    }
    // who must know: typing mistakes get a few minutes, everything else goes out at once
    if (day === istDay(now) && !part) for (const st in D) for (const k in D[st].c) { const z = D[st].c[k]; if (z.st !== "open" || z.told) continue; const age = (now - tms(z.t1)) / 6e4; if (z.n < C.min || (z.v === "V1" && z.n < 2 && age < 4) || age > 180) continue; z.told = now; dirty.add(st); (tell[st] = tell[st] || []).push(z); }
    await pool([...dirty], 8, (st) => store.set("crs:d:" + day + ":" + st, Object.assign({}, D[st], { upd: now }))); if (okDirty) await store.set("crs:ok:" + day, OK); if (fresh.length) await store.set("crs:h:" + day, H);
  }
  out.told = await sendAlerts(ctx, C, tell); await bigOnes(ctx, C, fresh, simple); return out;
}
const say = (L) => { const n = {}; L.forEach((z) => { n[z.v] = (n[z.v] || 0) + 1; }); return Object.keys(n).sort((a, b) => n[b] - n[a]).map((v) => n[v] + " × " + (DO[v] || DO.V9).t.toLowerCase()).join(", "); };
async function sendAlerts(ctx, C, tell) {
  const { store } = ctx, h = new Date(Date.now() + IST).getUTCHours(), sts = Object.keys(tell); if (!sts.length || h < C.h0 || h >= C.h1) return 0; const m = await may(store, "rescue", "app", sts.length); if (!m.ok) return 0; const P = await people(store); let n = 0;
  for (const st of sts) { const L = tell[st], z = L[L.length - 1], U = (P.st[st] || []).slice(0, 40), t = L.length === 1 ? "A customer can't finish the EMI" : L.length + " customers can't finish the EMI", d = say(L) + ". " + (z.d ? "Store " + z.d + ", " : "") + (z.m || "phone") + ", " + z.p + ". Tap to help."; for (const u of U) await news(store, u, t, d, "portalbot-rescue.html#" + (L.length === 1 ? z.im.slice(-6) : "")); n += U.length; await note(store, "rescue", { who: "Watch station", st: "done", t: st + ": " + t.toLowerCase(), d: say(L), n: L.length, page: "portalbot-rescue.html" }); }
  return n;
}
async function bigOnes(ctx, C, fresh, simple) {   // the same failure at many stores at once: that is for HO, not for one store
  if (!C.ho || !fresh.length) return; const { store } = ctx, G = {}, T = {}; fresh.forEach((x) => { const p = s(x.partner, 40) || "?"; T[p] = (T[p] || 0) + 1; if (x.st === "ok" || kind(x.api) === "r") return; const e = APIERR.of({ errorCode: x.err, message: x.msg, net: x.st === "nores" }, simple), k = p + "|" + e.id; (G[k] = G[k] || { p, v: e.id, ec: e.code || x.err, msg: x.msg, im: new Set(), st: new Set() }).im.add(x.imei); G[k].st.add(x.dealer); });
  const day = istDay(Date.now()), A = (await store.get("crs:al:" + day)) || {}; let ch = false;
  for (const k in G) { const g = G[k], n = g.im.size, lim = g.v === "V9" ? 3 : 8; if (n < lim || (g.v !== "V9" && n < T[g.p] * 0.6) || (A[k] && Date.now() - A[k] < 36e5) || !["V3", "V5", "V9", "V7", "V2"].includes(g.v)) continue; A[k] = Date.now(); ch = true; const P = await people(store); for (const u of P.ho.slice(0, 40)) await news(store, u, g.p + ": the same error at " + g.st.size + " stores", n + " customers in the last minutes: " + (g.ec || (DO[g.v] || DO.V9).t) + (g.msg ? " (" + s(g.msg, 90) + ")" : "") + ". This looks like a problem of the partner or of the set-up, not of the stores.", "portalbot-rescue.html"); }
  if (ch) await store.set("crs:al:" + day, A);
}

// ------------------------------------------------------------------ numbers of a day
export async function crsFast(store) {   // minutes between two looks of a state team's phone while the station is on, 0 = the usual 15
  const C = await crsCfg(store), S = await store.get("crs:st"), h = new Date(Date.now() + IST).getUTCHours(); return C.fast && S && S.on && Date.now() - S.at < 25 * 6e4 && h >= C.h0 && h < C.h1 ? 4 : 0;
}
export async function crsOpen(store, st) {   // badge of a state team: customers of the last two hours nobody works on yet
  if (!st) return 0; const L = await dayDocs(store, istDay(Date.now()), st), from = Date.now() - 2 * 36e5; return L.filter((c) => (c.st === "open" || c.st === "ready") && !c.a && tms(c.tn) > from).length;
}
export async function stationCheck(store) {   // every 5 minutes: the station said it would watch, but nothing has come from it for 25 minutes
  const S = await store.get("crs:st"); if (!S || !S.on || S.gone || Date.now() - S.at < 25 * 6e4) return false; const C = await crsCfg(store), h = new Date(Date.now() + IST).getUTCHours(); S.gone = Date.now(); await store.set("crs:st", S); if (h < C.h0 || h >= C.h1) return false;
  await note(store, "rescue", { u: S.u, who: S.by, st: "fail", t: "The watch station went silent", d: S.dev + ", last sign " + istTime(S.at).slice(11, 16), page: "portalbot-rescue.html" }); if (S.u) await news(store, S.u, "Counter Rescue isn't watching any more", "The last sign of the watch station came at " + istTime(S.at).slice(11, 16) + ". Open Counter Rescue on that device again.", "portalbot-rescue.html"); return true;
}
async function dayDocs(store, day, st) { const ks = st ? ["crs:d:" + day + ":" + st] : await store.list("crs:d:" + day + ":"), L = await pool(ks, 20, async (k) => [k.slice(17), await store.get(k)]), A = {}; (await pool(await store.list("crs:a:" + day + ":" + (st ? st + ":" : "")), 30, async (k) => [k.slice(17), await store.get(k)])).forEach(([k, v]) => { if (v) A[k] = v; }); return L.filter((x) => x[1]).flatMap(([s0, d]) => Object.keys(d.c).map((k) => Object.assign({ id: k, s: s0, a: A[s0 + ":" + k] || null }, d.c[k]))); }
const med = (a) => { if (!a.length) return null; a = a.slice().sort((x, y) => x - y); const i = a.length >> 1; return Math.round(a.length % 2 ? a[i] : (a[i - 1] + a[i]) / 2); };
export function sumUp(L) {   // "helped" = approved after the failure (seen in the log) or marked solved by a person
  const S = { n: L.length, sold: 0, hand: 0, ready: 0, open: 0, val: 0, valN: 0, valOk: 0, V: {}, P: {}, S: {}, H: {}, D: {} }, d = []; const add = (o, k, ok) => { if (!k) return; const x = (o[k] = o[k] || [0, 0]); x[0]++; if (ok) x[1]++; };
  L.forEach((z) => { const hand = z.a && z.a.st === "ok", ok = z.st === "sold" || hand; if (z.st === "sold") { S.sold++; d.push(Math.max(0, (tms(z.okAt) - tms(z.t1)) / 6e4)); } else if (hand) S.hand++; else if (z.st === "ready") S.ready++; else S.open++; if (z.amt) { S.val += z.amt; S.valN++; if (ok) S.valOk += z.amt; } add(S.V, z.v, ok); add(S.P, z.p, ok); add(S.S, z.s, ok); add(S.H, +z.t1.slice(11, 13), ok); add(S.D, z.d, ok); });
  S.med = med(d); const top = {}; Object.keys(S.D).sort((a, b) => S.D[b][0] - S.D[a][0]).slice(0, 15).forEach((k) => { top[k] = S.D[k]; }); S.D = top; return S;
}
export async function closeDay(ctx, day) {   // in the evening: the day in one line
  const { store } = ctx; if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return; const L = await dayDocs(store, day); if (!L.length) return; const S = sumUp(L), P = await people(store), line = (S0) => S0.sold + S0.hand + " of " + S0.n + " customers could still finish their EMI" + (S0.med != null ? ", typically after " + S0.med + " minutes" : "") + "."; const m = await may(store, "rescue", "app", 0); if (!m.ok) return;
  const st0 = await store.get("crs:st"); if (st0 && st0.u) await news(store, st0.u, "Counter Rescue today", line(S), "portalbot-rescue.html"); for (const st in S.S) if (P.st[st]) { const X = sumUp(L.filter((z) => z.s === st)); if (X.n >= 3) for (const u of P.st[st].slice(0, 40)) await news(store, u, "Counter Rescue today: " + st, line(X), "portalbot-rescue.html"); }
}

// ------------------------------------------------------------------ actions
const okDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || "");
const stView = (S) => (S ? { on: !!S.on && Date.now() - S.at < Math.max(15, (S.every || 5) * 3) * 6e4, by: S.by, at: S.at, last: S.last || "", every: S.every || 5, n: S.n || 0, err: S.err || "", dev: S.dev || "" } : { on: false });
export async function crsAction(b, ctx) {
  const { store, t, app, key, rec } = ctx, u = app + ":" + key, ho = app === "admin", who = rec.fullName || rec.username || "", a = b.action; if (rec.linkOnly) return J(403, { ok: false, error: "Not available on a shared link." });
  const C = await crsCfg(store), day = okDay(b.day) ? b.day : istDay(t), full = ho || (await may(store, "rescue", "share", 0)).ok;
  if (a === "crs-get") {
    const L = await dayDocs(store, day, ho ? s(b.st, 40) : rec.state), S = sumUp(L), OK = {}, H = (await store.get("crs:h:" + day)) || { h: {}, p: {} };
    if (L.some((z) => z.v === "V3" || z.v === "V9")) { const O = (await store.get("crs:ok:" + day)) || {}, M = {}; Object.values(O).forEach((x) => { if (x[4] === "emi" && x[3]) { const q = (M[x[3]] = M[x[3]] || {}); q[x[1]] = (q[x[1]] || 0) + 1; } }); L.forEach((z) => { if ((z.v === "V3" || z.v === "V9") && M[z.m]) OK[z.m] = Object.entries(M[z.m]).filter(([p]) => p !== z.p).sort((x, y) => y[1] - x[1]).slice(0, 4); }); }
    const simple = ((await store.get("eapimsg")) || {}).simple, T = {}; APIERR.list(simple).forEach((g) => { if (!g.own) T[g.id] = { t: g.t, m: g.m, d: g.d, c: g.c }; }); const O2 = (await store.get("crs:ok:" + day)) || {}; let sold = 0; Object.values(O2).forEach(() => sold++);
    const rows = L.sort((x, y) => (x.tn < y.tn ? 1 : -1)).slice(0, 1500).map((z) => Object.assign({}, z, { id: full ? z.id : fnv(z.id), im: full ? z.im : mask(z.im), told: undefined }));
    return J(200, { ok: true, ho, state: rec.state || "", day, today: istDay(t), cases: rows, more: L.length > 1500, sum: S, h: H, sold, works: OK, station: stView(await store.get("crs:st")), cfg: C, T, DO, hist: ho ? undefined : null });
  }
  if (a === "crs-days") {
    if (!ho) return J(403, { ok: false, error: "HO only" }); const n = Math.max(2, Math.min(31, +b.n || 14)), out = []; for (let i = n - 1; i >= 0; i--) { const d = istDay(t, i), k = "crs:sum:" + d; let S = i > 0 ? await store.get(k) : null; if (!S) { S = sumUp(await dayDocs(store, d)); if (i > 1 && S.n) await store.set(k, S); } out.push({ d, n: S.n, ok: S.sold + S.hand, med: S.med, val: S.val, valOk: S.valOk, V: S.V }); } return J(200, { ok: true, days: out });
  }
  if (a === "crs-cfg") {
    if (!ho) return J(403, { ok: false, error: "HO only" }); const N = { every: [3, 5, 10, 15].includes(+b.every) ? +b.every : C.every, on: Object.assign({}, C.on), h0: Math.max(0, Math.min(23, b.h0 == null ? C.h0 : Math.round(+b.h0) || 0)), h1: Math.max(1, Math.min(24, b.h1 == null ? C.h1 : Math.round(+b.h1) || 24)), min: Math.max(1, Math.min(5, +b.min || C.min)), ho: b.ho == null ? C.ho : b.ho ? 1 : 0, fast: b.fast == null ? C.fast : b.fast ? 1 : 0, by: who, at: t }; if (b.on && typeof b.on === "object") Object.keys(DEF.on).forEach((v) => { if (b.on[v] != null) N.on[v] = b.on[v] ? 1 : 0; }); if (N.h1 <= N.h0) return J(400, { ok: false, error: "The alerts must end later than they start." }); await store.set("crs:cfg", N); return J(200, { ok: true, cfg: N });
  }
  if (a === "crs-beat") {   // the watch station says that it is there (or stops)
    if (!ho) return J(403, { ok: false, error: "Only HO can run the watch station." }); const S = (await store.get("crs:st")) || {}, v = stView(S); if (b.on && v.on && S.sid && S.sid !== s(b.sid, 30) && !b.take) return J(200, { ok: false, busy: true, by: S.by, at: S.at, error: S.by + " is already watching on another device." }); const m = await may(store, "rescue", "read", 0); if (b.on && !m.ok) return J(200, { ok: false, off: true, error: m.why });
    if (!b.on && S.sid && S.sid !== s(b.sid, 30)) return J(200, { ok: true, station: v }); const N = Object.assign({}, S, { on: !!b.on, sid: s(b.sid, 30), u, by: who, at: t, every: C.every, err: s(b.err, 200), dev: s(b.dev, 40) }); if (b.on && (!S.on || S.sid !== N.sid)) { N.from = t; await note(store, "rescue", { u, who, st: "info", t: "Watch station started", d: N.dev, page: "portalbot-rescue.html" }); const at = Date.parse(istDay(t) + "T21:45:00Z") - IST; if (at > t) N.due = await later(store, "rescue", istDay(t), at, N.due); } if (!b.on && S.on) await note(store, "rescue", { u, who, st: "info", t: "Watch station stopped", page: "portalbot-rescue.html" });
    if (b.on && N.err && t - (S.errAt || 0) > 90 * 6e4) { N.errAt = t; await news(store, u, "Counter Rescue can't read the EMI log", N.err, "portalbot-rescue.html"); } if (b.on) delete N.gone; await store.set("crs:st", N); return J(200, { ok: true, station: stView(N), last: N.last || "" });
  }
  if (a === "crs-in") {
    if (!ho) return J(403, { ok: false, error: "Only HO can run the watch station." }); const m = await may(store, "rescue", "read", 0); if (!m.ok) return J(200, { ok: false, off: true, error: m.why }); const heads = (Array.isArray(b.heads) ? b.heads : []).slice(0, 40).map((h) => s(h, 80)), rows = (Array.isArray(b.rows) ? b.rows : []).slice(0, 4000).filter(Array.isArray).map((r) => r.slice(0, 40).map((v) => String(v == null ? "" : v).slice(0, 6000)));
    const out = rows.length || !b.part ? await takeRows(ctx, heads, rows, !!b.part) : { rows: 0, fresh: 0, cases: 0, sold: 0, ready: 0 }; if (!b.part) { const S = (await store.get("crs:st")) || {}; Object.assign(S, { at: Date.now(), n: (S.n || 0) + 1, err: "" }); if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(b.to || "")) S.last = b.to; await store.set("crs:st", S); } return J(200, Object.assign({ ok: true }, out));
  }
  // one case
  const L = await dayDocs(store, day, ho ? s(b.s, 40) : rec.state), z = L.find((x) => x.id === b.id || fnv(x.id) === b.id); if (!z) return J(404, { ok: false, error: "This customer isn't in the list any more." }); const ak = "crs:a:" + day + ":" + z.s + ":" + z.id;
  if (a === "crs-act") { const st = ["on", "ok", "no"].includes(b.st) ? b.st : ""; if (!st) await store.delete(ak); else { await store.set(ak, { st, by: who, at: t, note: s(b.note, 300) }); if (st !== "on") await note(store, "rescue", { u, who, st: st === "ok" ? "done" : "info", t: (st === "ok" ? "Solved by hand: " : "Can't be solved: ") + z.d + ", " + z.m, d: s(b.note, 300), page: "portalbot-rescue.html" }); } return J(200, { ok: true, a: st ? { st, by: who, at: t, note: s(b.note, 300) } : null }); }
  if (a === "crs-test") {   // is it possible now? the query API blocks nothing
    if (z.g !== "emi") return J(400, { ok: false, error: "Only EMI requests can be checked again." }); const m = await may(store, "ready", "query", 1); if (!m.ok) return J(400, { ok: false, error: m.why }); const R = await import("./ready-core.mjs"), T = await R.trcCfg(store), { emiApiAction } = await import("./emiapi-core.mjs"), dc = s(b.d, 30).toUpperCase().replace(/\s/g, "") || z.d; if (!ho && codeState(dc) !== rec.state) return J(400, { ok: false, error: dc + " isn't a dealer code of " + rec.state + "." });
    const r = await (await emiApiAction({ action: "eapi-call", env: "prod", ep: "queryInstallment", cred: T.cred || "", sig: "ok", raw: JSON.stringify({ companyName: "{{companyName}}", password: "{{password}}", imei: z.im, modelName: z.m, dealerCode: dc }) }, { store, t, app: "admin", rec: { fullName: "Counter Rescue" }, apiFetch: ctx.apiFetch || fetch, nolog: true })).json(), v = R.verdict(r.ok ? r.call : { cfg: 1, err: r.error });
    if (v.s === "ready" && z.st === "open") { const k = "crs:d:" + day + ":" + z.s, D = await store.get(k); if (D && D.c[z.id] && D.c[z.id].st === "open") { D.c[z.id].st = "ready"; D.c[z.id].rdAt = istTime(Date.now()) + ":00"; await store.set(k, D); } } return J(200, { ok: true, r: { s: v.s, ec: v.ec || "", why: ho || v.s !== "stop" ? v.why : "The check isn't set up. Please tell HO.", tip: v.tip || "" }, d: dc });
  }
  if (a === "crs-watch") { const { trcAction } = await import("./ready-core.mjs"); return trcAction({ action: "trc-new", name: "Counter Rescue " + (z.d || ""), rows: [{ i: z.im, m: z.m, t: s(b.d, 30) || z.d }], every: 15, until: t + 24 * 36e5, tell: true }, Object.assign({}, ctx, { grant: true })); }
  return J(400, { ok: false, error: "Unknown action" });
}
