// Transfer Ready-Check — after a stock transfer or a sales upload, asks vivo's query API about every IMEI with its NEW dealer code until the EMI system knows it there.
// Query Installment only looks something up: nothing is blocked and nothing changes at vivo.
//
// Actions (BI login): trc-get · trc-cfg · trc-new · trc-run · trc-open · trc-set · trc-del · trc-stats
// Storage:
//   trc:cfg       { env, cred, states }                       which saved login is used, may state teams start their own checks
//   trc:b:<id>    { id, name, by, u, st0, states:[…], doneAt, env, cred, every, until, tell, on, at, rs, nx, due, busy, rows:[…], hist:[…] }
//     row         { i: IMEI, m: model, f: old code, t: new code, s: new | ready | wait | fix | net, ec, msg, old: 1 | 0, first, last, w: last time it waited, rdy, n }
import { J, s, nid, istDay, istTime, pool, may, note, news, people, later, codeState, IST } from "./agents-core.mjs";
import { emiApiAction } from "./emiapi-core.mjs";
import { APIERR } from "./apierr.mjs";
import { findImeis } from "./logjudge.mjs";

export const WAITS = ["IMEI_NOT_BELONG_DEALER", "CHOOSE_STORE_RETAILER_DIFFERENT_IMEI_RETAILER", "IMEI_NOT_IN_RETAIL_OR_STORE"];
const LOGIN = ["COMPANY_NAME_IS_NOT_EXISTS", "INSUFFICIENT_PERMISSION"], MAX = 500;
export async function trcCfg(store) { return Object.assign({ env: "prod", cred: "", states: false }, (await store.get("trc:cfg")) || {}); }
// one answer of vivo → what it means for a transferred phone
export function verdict(c) {
  if (!c) return { s: "net", why: "No answer" }; if (c.cfg) return { s: "stop", why: c.err };
  if (c.signFail) return { s: "stop", why: "vivo's gateway didn't accept the signature. Check the secret in the EMI API tester." };
  if (c.err || !c.status || c.status >= 500) return { s: "net", why: c.err || "vivo's server answered " + c.status };
  if (c.processStatus === true && String(c.code) === "200") return { s: "ready", why: "" };
  const msg = c.errorMessage || c.message || "", x = APIERR.of({ errorCode: c.errorCode, message: msg, status: c.status }), ec = x.code || String(c.errorCode || "").toUpperCase();
  if (LOGIN.includes(ec)) return { s: "stop", ec, why: msg || "The login isn't accepted" }; if (WAITS.includes(ec)) return { s: "wait", ec, why: msg };
  return { s: "fix", ec, why: msg || "vivo answered without a reason", tip: x.g ? x.g.m.en : "" };
}
async function ask1(ctx, B, r, code) {
  const res = await emiApiAction({ action: "eapi-call", env: B.env, ep: "queryInstallment", cred: B.cred || "", sig: "ok", label: "Transfer Ready-Check", raw: JSON.stringify({ companyName: "{{companyName}}", password: "{{password}}", imei: r.i, modelName: r.m, dealerCode: code }) }, { store: ctx.store, t: Date.now(), app: "admin", rec: { fullName: "Transfer Ready-Check" }, apiFetch: ctx.apiFetch || ctx.mailFetch || fetch, nolog: true });
  const j = await res.json(); return j.ok ? j.call : { cfg: 1, err: j.error };
}
async function checkRow(ctx, B, r) {
  const now = Date.now(), v = verdict(await ask1(ctx, B, r, r.t)); let calls = 1; if (v.s === "stop") return { stop: v.why, calls };
  r.n = (r.n || 0) + 1; r.last = now; if (!r.first) r.first = now; r.ec = v.ec || ""; r.msg = s(v.why, 200); r.tip = v.tip || "";
  if (v.s === "ready") { r.s = "ready"; r.rdy = now; r.old = undefined; }
  else if (v.s === "wait") {   // still at the old store? asked at the first check and then every fourth time: it tells "not synced yet" from "never uploaded"
    r.s = "wait"; r.w = now; if (r.f && r.f !== r.t && (r.n === 1 || r.n % 4 === 0)) { const o = verdict(await ask1(ctx, B, r, r.f)); calls++; if (o.s === "ready") r.old = 1; else if (o.s === "wait") r.old = 0; }
  } else r.s = v.s === "net" ? (r.s === "wait" ? "wait" : "net") : "fix";
  return { calls };
}
const openRows = (B) => B.rows.filter((r) => r.s === "new" || r.s === "wait" || r.s === "net");
const count = (B) => { const n = { all: B.rows.length, ready: 0, wait: 0, fix: 0, net: 0, new: 0 }; B.rows.forEach((r) => { n[r.s] = (n[r.s] || 0) + 1; }); return n; };
export function nextCheck(B, now) { if (!B.on || !openRows(B).length) return 0; const h = new Date(now + IST).getUTCHours(), gap = Math.max(h >= 22 || h < 6 ? 60 : 0, B.every) * 6e4, at = now + gap; return at <= B.until ? at : 0; }
// check the rows that are still open, until the time or the rows are used up → how many are left in this round
async function round(ctx, B, ms) {
  const end = Date.now() + ms, L = openRows(B).filter((r) => (r.last || 0) < B.rs), q = await may(ctx.store, "ready", "query", Math.min(L.length, 40)); if (!q.ok) return { stop: q.why, hold: true, left: L.length };
  let i = 0, stop = "", calls = 0; await Promise.all(Array.from({ length: 5 }, async () => { while (i < L.length && !stop && Date.now() < end) { const r = L[i++], x = await checkRow(ctx, B, r); calls += x.calls; if (x.stop) stop = x.stop; } }));
  if (calls > 40) await may(ctx.store, "ready", "query", calls - 40);
  return { stop, left: openRows(B).filter((r) => (r.last || 0) < B.rs).length, calls };
}
async function after(ctx, B, was, auto) {   // a round is over: history, the next time, who is told
  const { store } = ctx, now = Date.now(), n = count(B), fresh = n.ready - was.ready; B.hist = (B.hist || []).concat([{ at: now, r: n.ready, w: n.wait + n.net + n.new, f: n.fix }]).slice(-120); B.rounds = (B.rounds || 0) + 1;
  const open = openRows(B).length, was0 = B.on, link = "transferready.html#" + B.id; B.nx = nextCheck(B, now); if (!open) { B.on = false; B.end = now; } else if (was0 && !B.nx) { B.on = false; B.end = now; B.late = 1; } B.due = await later(store, "ready", B.id, B.nx, B.due);
  const tellSt = async (title, text) => { if (!B.tell) return; const P = await people(store); for (const st of B.states) for (const u of (P.st[st] || []).slice(0, 40)) if (u !== B.u) await news(store, u, title, text, link); };
  const ok = await may(store, "ready", "app", 0);
  if (ok.ok && !open && was0) { const t1 = n.fix ? n.ready + " of " + n.all + " phones are ready for EMI, " + n.fix + " need a correction." : "All " + n.all + " phones are ready for EMI."; if (auto || B.tell) { if (auto) await news(store, B.u, "Ready: " + B.name, t1, link); await tellSt("Ready for EMI: " + B.name, t1); } }
  else if (ok.ok && auto && fresh > 0) { await news(store, B.u, fresh + " more ready: " + B.name, n.ready + " of " + n.all + " phones can be sold on EMI now.", link); await tellSt(fresh + " more ready for EMI: " + B.name, n.ready + " of " + n.all + " phones can be sold on EMI at the new store. We keep checking the others."); }
  else if (ok.ok && B.late && auto) await news(store, B.u, "Still not ready: " + B.name, open + " phones weren't ready until " + istTime(now) + ". The checks have ended. Send the list to IT.", link);
  if (fresh > 0 || !open) await note(store, "ready", { u: B.u, who: B.by, st: "done", t: B.name + ": " + n.ready + " of " + n.all + " ready", d: B.states.join(", "), n: fresh, page: link });
}
export async function recheck(ctx, id) {   // by the clock
  const { store } = ctx, k = "trc:b:" + id, B = await store.get(k); if (!B || !B.on) return; const m = await may(store, "ready", "recheck", 0);
  if (!m.ok || (B.busy && Date.now() - B.busy < 90000)) { B.due = await later(store, "ready", B.id, Date.now() + (m.ok ? 5 : 60) * 6e4, ""); await store.set(k, B); return; }
  const was = count(B); B.busy = Date.now(); B.rs = Date.now(); B.err = ""; await store.set(k, B); let r = null;
  for (let i = 0; i < 25; i++) { r = await round(ctx, B, 25000); B.busy = Date.now(); if (r.stop || !r.left) break; const live = await store.get(k); if (!live) return; if (!live.on) { B.on = false; break; } await store.set(k, B); }
  B.busy = 0; if (r.stop) { B.err = r.stop; if (r.hold) B.due = await later(store, "ready", B.id, Date.now() + 60 * 6e4, ""); else { B.on = false; B.nx = 0; await news(store, B.u, "Stopped: " + B.name, r.stop, "transferready.html#" + B.id); } await store.set(k, B); return; }
  await after(ctx, B, was, true); await store.set(k, B);
}

// ------------------------------------------------------------------ numbers for IT: how long does a transfer need until EMI knows it?
export function stats(L) {   // rows that became ready while they were watched (first check said "wait") and rows that were ready at once
  const med = (a) => { if (!a.length) return null; a = a.slice().sort((x, y) => x - y); const i = a.length >> 1; return a.length % 2 ? a[i] : (a[i - 1] + a[i]) / 2; }, P = { b: L.length, n: 0, now: 0, later: 0, open: 0, fix: 0, late: [], byH: {}, bySt: {} };
  L.forEach((B) => B.rows.forEach((r) => {
    P.n++; const t0 = B.doneAt || B.at, st = codeState(r.t) || "Other", S = P.bySt[st] = P.bySt[st] || { n: 0, now: 0, later: 0, open: 0, d: [] }, h = B.doneAt ? new Date(B.doneAt + IST).getUTCHours() : -1, H = h >= 0 ? (P.byH[h] = P.byH[h] || { n: 0, d: [] }) : null; S.n++; if (H) H.n++;
    if (r.s === "ready") { if (r.w) { P.later++; S.later++; const d = Math.max(0, (r.rdy + r.w) / 2 - t0); P.late.push(d); S.d.push(d); if (H) H.d.push(d); } else { P.now++; S.now++; if (H) H.d.push(Math.max(0, r.rdy - t0)); } } else if (r.s === "fix") P.fix++; else { P.open++; S.open++; }
  }));
  const min = (v) => (v == null ? null : Math.round(v / 6e4)); return { batches: P.b, phones: P.n, atOnce: P.now, later: P.later, open: P.open, fix: P.fix, med: min(med(P.late)), max: min(P.late.length ? Math.max(...P.late) : null), byHour: Object.keys(P.byH).map(Number).sort((a, b) => a - b).map((h) => ({ h, n: P.byH[h].n, med: min(med(P.byH[h].d)) })), byState: Object.keys(P.bySt).sort((a, b) => P.bySt[b].n - P.bySt[a].n).map((k) => ({ st: k, n: P.bySt[k].n, now: P.bySt[k].now, later: P.bySt[k].later, open: P.bySt[k].open, med: min(med(P.bySt[k].d)) })) };
}

// ------------------------------------------------------------------ actions
const code = (v) => s(v, 30).toUpperCase().replace(/\s+/g, "");
const cardOf = (B, u) => { const n = count(B); return { id: B.id, name: B.name, by: B.by, mine: B.u === u, at: B.at, doneAt: B.doneAt || 0, states: B.states, n, on: B.on, nx: B.nx || 0, end: B.end || 0, late: B.late || 0, err: B.err || "", every: B.every, until: B.until, last: (B.hist && B.hist.length && B.hist[B.hist.length - 1].at) || 0 }; };
export async function trcAction(b, ctx) {
  const { store, t, app, key, rec } = ctx, u = app + ":" + key, ho = app === "admin", who = rec.fullName || rec.username || "", a = b.action; if (rec.linkOnly) return J(403, { ok: false, error: "Not available on a shared link." });
  const C = await trcCfg(store), can = (B) => B && (ho || B.u === u || (B.tell && B.states.includes(rec.state))), mine = (B) => ho || B.u === u;
  const list = async () => (await pool((await store.list("trc:b:")).sort().reverse().slice(0, 300), 25, (k) => store.get(k))).filter(can);
  const view = (B) => Object.assign({}, B, { cred: ho ? B.cred : undefined, env: ho ? B.env : undefined, due: undefined, n: count(B), mine: mine(B) });
  if (a === "trc-get") {
    const L = await list(), out = { ok: true, ho, state: rec.state || "", allowed: ho || C.states, list: L.sort((x, y) => y.at - x.at).slice(0, 120).map((B) => cardOf(B, u)), max: ho ? MAX : 100 };
    if (ho) { const N = {}; for (const e of ["prod", "uat"]) N[e] = Object.keys((await store.get("eapipw:" + e)) || {}).sort(); const c = (await store.get("eapicfg")) || {}, K = (await store.get("eapikeys")) || {}; out.cfg = C; out.logins = N; out.setup = Object.fromEntries(["prod", "uat"].map((e) => [e, { co: ((c.envs || {})[e] || {}).company || (e === "prod" ? "Benow" : ""), ready: !!((K[e] || {}).secret && (((c.envs || {})[e] || {}).url || e === "prod")), pw: !!(K[e] || {}).password }])); }
    return J(200, out);
  }
  if (a === "trc-cfg") { if (!ho) return J(403, { ok: false, error: "HO only" }); const N = { env: b.env === "uat" ? "uat" : "prod", cred: s(b.cred, 120), states: !!b.states, by: who, at: t }; await store.set("trc:cfg", N); return J(200, { ok: true, cfg: N }); }
  if (a === "trc-stats") { if (!ho) return J(403, { ok: false, error: "HO only" }); const from = t - Math.max(1, Math.min(90, +b.days || 30)) * 864e5; return J(200, { ok: true, stats: stats((await list()).filter((B) => B.at >= from && B.env === "prod")) }); }
  if (a === "trc-new") {
    if (!ho && !C.states && !ctx.grant) return J(403, { ok: false, error: "Only HO starts checks at the moment. HO can allow state teams in this tool under Settings." });
    const seen = new Set(), rows = [], skip = []; (Array.isArray(b.rows) ? b.rows : []).slice(0, 2000).forEach((x) => { const i = String((x || {}).i || "").replace(/\D/g, ""), r = { i, m: s(x.m, 80), f: code(x.f), t: code(x.t), s: "new", n: 0 }; if (!/^\d{15}$/.test(i)) { skip.push([s((x || {}).i, 24), "not 15 digits"]); return; } if (seen.has(i)) { skip.push([i, "twice in the list"]); return; } if (!r.t) { skip.push([i, "no new dealer code"]); return; } if (!ho && codeState(r.t) !== rec.state) { skip.push([i, r.t + " isn't a code of " + rec.state]); return; } seen.add(i); rows.push(r); });
    if (!rows.length) return J(400, { ok: false, error: skip.length ? "No phone can be checked: " + skip[0][0] + " " + skip[0][1] + "." : "Add at least one IMEI with its new dealer code." }); if (rows.length > (ho ? MAX : 100)) return J(400, { ok: false, error: "At most " + (ho ? MAX : 100) + " phones in one check." });
    const noM = rows.filter((r) => !r.m);   // the model from the test list or from saved EMI logs, so nobody has to type it
    if (noM.length) { const env = ho && b.env === "uat" ? "uat" : C.env, D = ((await store.get("eapiimei:" + env)) || { rows: [] }).rows, M = new Map(D.map((x) => [x.imei, x.model])); noM.forEach((r) => { if (M.get(r.i)) { r.m = M.get(r.i); r.mf = 1; } }); const L = noM.filter((r) => !r.m).slice(0, 25); if (L.length) { try { const X = await findImeis(store, L.map((r) => r.i), { ms: 9000 }); L.forEach((r) => { const h = X.hits.filter((y) => y.imei === r.i && y.model && y.st === "ok").pop() || X.hits.filter((y) => y.imei === r.i && y.model).pop(); if (h) { r.m = s(h.model, 80); r.mf = 1; } }); } catch (e) { } } const bad = rows.filter((r) => !r.m); if (bad.length) return J(400, { ok: false, need: bad.map((r) => r.i), error: "The model is missing for " + bad.length + " phone" + (bad.length > 1 ? "s" : "") + ", for example " + bad[0].i + ". Write it as on the box, with RAM and storage." }); }
    const B = { id: nid("t"), name: s(b.name, 80) || "Transfer " + istDay(t), by: who, u, st0: rec.state || "", states: [...new Set(rows.map((r) => codeState(r.t)).filter(Boolean))], doneAt: +b.doneAt > t - 60 * 864e5 && +b.doneAt <= t + 6e4 ? +b.doneAt : 0, env: ho && ["prod", "uat"].includes(b.env) ? b.env : C.env, cred: ho && b.cred != null ? s(b.cred, 120) : C.cred, every: [15, 30, 60, 120, 240].includes(+b.every) ? +b.every : 30, until: Math.min(t + 7 * 864e5, Math.max(t + 36e5, +b.until || t + 24 * 36e5)), tell: b.tell !== false, on: b.auto !== false, at: t, rs: t, nx: 0, due: "", busy: 0, rows, hist: [], rounds: 0 };
    await store.set("trc:b:" + B.id, B); return J(200, { ok: true, id: B.id, skip: skip.slice(0, 50), b: view(B) });
  }
  const k = "trc:b:" + s(b.id, 40).replace(/[^\w]/g, ""), B = await store.get(k); if (!B || !can(B)) return J(404, { ok: false, error: "This check isn't there any more." });
  if (a === "trc-open") return J(200, { ok: true, b: view(B) });
  if (!mine(B)) return J(403, { ok: false, error: "Only " + B.by + " or HO can change this check." });
  if (a === "trc-run") {   // the page checks in pieces of about 18 seconds and shows the progress
    if (B.busy && t - B.busy < 60000 && !b.go) return J(200, { ok: true, wait: true, b: view(B) }); if (b.fresh) { B.rs = t; B.was = count(B); B.err = ""; } const was = B.was || count(B); B.busy = t; await store.set(k, B); const r = await round(ctx, B, 15000); B.busy = 0;
    if (r.stop) { B.err = r.stop; B.nx = 0; await store.set(k, B); return J(200, { ok: true, stop: r.stop, b: view(B) }); } if (r.left) { B.busy = Date.now(); await store.set(k, B); return J(200, { ok: true, left: r.left, b: view(B) }); }
    await after(ctx, B, was, false); B.was = null; await store.set(k, B); return J(200, { ok: true, left: 0, b: view(B) });
  }
  if (a === "trc-set") {
    if (b.name) B.name = s(b.name, 80); if (b.every && [15, 30, 60, 120, 240].includes(+b.every)) B.every = +b.every; if (b.until) B.until = Math.min(t + 7 * 864e5, Math.max(t + 36e5, +b.until)); if (b.tell != null) B.tell = !!b.tell; if (b.on != null) { B.on = !!b.on && openRows(B).length > 0; if (B.on) { B.late = 0; B.end = 0; if (B.until < t + 36e5) B.until = t + 24 * 36e5; } }
    if (b.row) { const r = B.rows.find((x) => x.i === b.row.i); if (r) { if (b.row.del) B.rows = B.rows.filter((x) => x !== r); else { r.m = s(b.row.m, 80) || r.m; r.t = code(b.row.t) || r.t; r.s = "new"; r.ec = ""; r.msg = ""; r.last = 0; if (!ho && codeState(r.t) !== rec.state) return J(403, { ok: false, error: r.t + " isn't a code of " + rec.state + "." }); B.states = [...new Set(B.rows.map((y) => codeState(y.t)).filter(Boolean))]; } } if (!B.rows.length) { await later(store, "ready", B.id, 0, B.due); await store.delete(k); return J(200, { ok: true, gone: true }); } }
    B.nx = nextCheck(B, t); B.due = await later(store, "ready", B.id, B.nx, B.due); await store.set(k, B); return J(200, { ok: true, b: view(B) });
  }
  if (a === "trc-del") { await later(store, "ready", B.id, 0, B.due); await store.delete(k); return J(200, { ok: true }); }
  return J(400, { ok: false, error: "Unknown action" });
}
