// 📜 Product permissions → API logs (HO). The robots in the app / vivo BI helper read the logs on the two portals:
//   old APIs · IMEI Query System → Imeis Query → Imei Opera Logs (vivo_ilog.js)      new APIs · vWork → EMI Mgmt → EMI configuration → EMI log (vivo_elog.js)
// The page sends the rows here to keep them (view / export / analyse later, on the web and the app alike) and asks the AI for root causes.
//   pplog:idx        [{ id, at, by, src, n, ok, fail, f, msg }]   newest first, last 30
//   pplog:<id>       { id, at, by, src, f, heads[], rows[][], msg, trunc }   ·   pplog:<id>:p<i> { rows } the next parts
//   pplog:perf     { w: score weights, map: old login → new partner, old: { s, src }, txt: texts of the dashboard, cr: texts of the creatives }
//   pplog:dgi / pplog:dg:<id>   the summary of a read (per partner, no IMEIs) — stays when the read itself is dropped, so an old SOAP read can always be compared
//   📦 over 50,000 rows (up to 10 lakh): packed by tools/robots/logx.js → pplog:<id> { …, rows: [], cx: header } · pplog:<id>:p<i> { ix: [block numbers], b: [base64 blocks] }
import { EAPI_ENDPOINTS } from "./emiapi-core.mjs";
import { saveIndex } from "./logjudge.mjs";   // a small index per part (IMEIs + failure counts), so 🛟 War Room finds an IMEI without reading every row
const J = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const s = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n);
const KEEP = 30, KEEP_BIG = 5;   // 📦 packed reads (over 50,000 rows) are several MB each: only the newest 5 stay
// old portal operatemethod ↔ new vWork API (vivo's mapping)
const OLD_NEW = { GetIMEIInfoWithNoBlock_NEW: "queryInstallment", GetImeiInfoWithNoBlock_NEW: "queryInstallment", GetImeiInfo_NEW: "processInstallment", GetIMEIInfo_NEW: "processInstallment", UpdateImeiInfo: "releaseInstallment", Flag02: "processTradeIn", Getimeiinfo_retailer: "processTradeInRetail", GetImeiInfo_Retailer: "processTradeInRetail", GetIMEIActivation: "processServiceProtection", GetIMEISoldStatus: "processBuyback", GetImeiSoldStatus: "processBuyback" };

const AI_SYS = `You are the API support engineer for vivo India's affordability (EMI / trade-in / service protection / ABB / student / corporate) partner APIs.
You get a SUMMARY of API logs read from vivo's portals — OLD APIs (IMEI Query System "Imei Opera Logs": imei, username = partner, operatemethod = API, createdtime, request, response) and/or NEW APIs (vWork "EMI log": IMEI, Company name, API Name, Request Time, Request Parameters, Response Parameters) — with the failure groups the app already found and SAMPLES of failed and successful requests, plus the API RULES (mandatory fields per API, the old→new API mapping).
Write for the HO business user and for the partner's developer:
1. **What is failing** — 2-4 lines with numbers (partner × API, share of failures).
2. **Root causes** — one block per failure group: the exact parameter or condition (e.g. "dealerCode JKR135458 is not mapped to the IMEI's store", "financeAmount missing", "IMEI not in in-stock status at vivo", "scheme sent as number", "old field stateCode still sent", "wrong companyName / password", "IMEI not 15 digits"), whether it is a PARTNER request error or a VIVO-side data / configuration issue (stock, model permission, dealer mapping, company configuration), and how sure you are.
3. **Fix for the partner** — per partner: what to change, and a corrected request body as JSON in a code block (keep their values, fix only what is wrong; never show a real password — write "<your password>").
4. **Fix on vivo's side** — what BI / IT should check or configure (permissions, stock, mapping), if any.
5. **Old vs new** — if both are present: differences between old and new API behaviour that explain failures (renamed / removed / new mandatory fields).
The error text and errorCode in the logs are vivo's own words: quote them exactly and never replace them with another message ("BI note" lines are the app's explanation, not vivo's message).
Be precise and practical; don't invent facts not in the logs; say "needs checking" when unsure. Same language as the question (Hindi or English).`;

const ints = (a) => (Array.isArray(a) ? a : []).slice(0, 400).map((n) => Math.max(0, Math.floor(+n) || 0));
const cleanCx = (c) => ({ v: 1, src: c.src === "old" ? "old" : "new", n: Math.min(7000000, Math.floor(+c.n) || 0), ok: Math.floor(+c.ok) || 0, fail: Math.floor(+c.fail) || 0, nf: Math.floor(+c.nf) || 0, no: Math.floor(+c.no) || 0, nb: Math.floor(+c.nb), cols: ints(c.cols), dict: ints(c.dict), det: (Array.isArray(c.det) ? c.det : []).slice(0, 400).map((d) => ({ b: ints(d && d.b), lo: Math.floor(+(d && d.lo)) || 0, hi: Math.floor(+(d && d.hi)) || 0, n: Math.floor(+(d && d.n)) || 0 })) });
const cid = (v) => String(v == null ? "" : v).replace(/[^a-z0-9_-]/gi, "").slice(0, 40);
export async function plogAction(b, ctx) {
  const { store, t, rec, env, askAI, aiFetch } = ctx, by = (rec && (rec.fullName || rec.username)) || "";
  const idx = async () => (await store.get("pplog:idx")) || [];
  if (b.action === "pp-log-list") return J(200, { ok: true, runs: await idx() });
  if (b.action === "pp-log-get") { const x = await store.get("pplog:" + s(b.id, 30)); return x ? J(200, { ok: true, run: x }) : J(404, { ok: false, error: "Not found" }); }
  const delRun = async (id) => { let n = 1; try { const x = await store.get("pplog:" + id); n = (x && +x.parts) || 1; } catch (e) { } try { await store.delete("pplog:" + id); await store.delete("pplog:" + id + ":x0"); } catch (e) { } for (let i = 1; i < Math.min(n, 400); i++) { try { await Promise.all([store.delete("pplog:" + id + ":p" + i), store.delete("pplog:" + id + ":x" + i)]); } catch (e) { } } };
  const cleanRows = (R) => (Array.isArray(R) ? R : []).slice(0, 1100000).map((r) => (Array.isArray(r) ? r : []).slice(0, 100).map((c) => String(c == null ? "" : c).slice(0, 12100)));
  if (b.action === "pp-log-del") { const L = (await idx()).filter((x) => x.id !== s(b.id, 30)); await store.set("pplog:idx", L); await delRun(s(b.id, 30)); return J(200, { ok: true, runs: L }); }
  // 📦 big reads (up to 50,000 rows) go up and come back in parts of ~3.5 MB — one request can't carry more than ~6 MB
  if (b.action === "pp-log-part") {
    const id = s(b.id, 30), i = Math.floor(+b.i), run = await store.get("pplog:" + id);
    if (!run) return J(404, { ok: false, error: "Not found" });
    if (!(i >= 1 && i < (+run.parts || 1))) return J(400, { ok: false, error: "Bad part" });
    if (run.cx) {   // blocks of a packed read
      const nb = +run.cx.nb || 0, ix = (Array.isArray(b.ix) ? b.ix : []).map(Number), B = (Array.isArray(b.b) ? b.b : []).map(String);
      if (!ix.length || ix.length !== B.length || ix.some((n) => !(n >= 0 && n < nb)) || B.some((x) => !/^[A-Za-z0-9+/]*={0,2}$/.test(x))) return J(400, { ok: false, error: "Bad blocks" });
      if (B.reduce((a, x) => a + x.length, 0) > 5_500_000) return J(413, { ok: false, error: "Part too big" });
      await store.set("pplog:" + id + ":p" + i, { ix, b: B }); return J(200, { ok: true });
    }
    const rows = cleanRows(b.rows); if (!rows.length) return J(400, { ok: false, error: "No rows" });
    if (JSON.stringify(rows).length > 5_500_000) return J(413, { ok: false, error: "Part too big" });
    await store.set("pplog:" + id + ":p" + i, { rows });
    await saveIndex(store, id, i, { src: run.src, heads: run.heads, parts: run.parts, at: run.at }, rows);
    return J(200, { ok: true });
  }
  // a read in parts is "not fully saved" (inc) until every part is there; pp-log-done checks and clears it, pp-log-missing lists the gaps
  const missing = async (id, parts) => { const have = new Set(); try { for (const k of await store.list("pplog:" + id + ":p")) { const m = /:p(\d+)$/.exec(k); if (m) have.add(+m[1]); } } catch (e) { return null; } const o = []; for (let i = 1; i < Math.min(parts, 400); i++) if (!have.has(i)) o.push(i); return o; };
  if (b.action === "pp-log-done" || b.action === "pp-log-missing") {
    const id = s(b.id, 30), run = await store.get("pplog:" + id); if (!run) return J(404, { ok: false, error: "Not found" });
    const miss = await missing(id, +run.parts || 1);   // null: the store couldn't list — the page saw every part answer ok, so it is trusted
    if (b.action === "pp-log-done" && (miss == null || !miss.length) && run.inc) { delete run.inc; await store.set("pplog:" + id, run); const L = await idx(); const e = L.find((x) => x.id === id); if (e) { delete e.inc; await store.set("pplog:idx", L); } }
    return J(200, { ok: true, missing: miss || [], unknown: miss == null || undefined, parts: +run.parts || 1 });
  }
  if (b.action === "pp-log-part-get") { const id = s(b.id, 30), i = Math.floor(+b.i); if (!(i >= 1 && i < 400)) return J(400, { ok: false, error: "Bad part" }); const x = await store.get("pplog:" + id + ":p" + i); return x ? J(200, x.ix ? { ok: true, ix: x.ix, b: x.b } : { ok: true, rows: x.rows || [] }) : J(404, { ok: false, error: "Part not found" }); }
  if (b.action === "pp-log-save") {
    const heads = (Array.isArray(b.heads) ? b.heads : []).slice(0, 100).map((h) => s(h, 60)), rows = cleanRows(b.rows), parts = Math.max(1, Math.min(400, Math.floor(+b.parts) || 1));
    const cx = b.cx && typeof b.cx === "object" && +b.cx.nb > 0 && +b.cx.nb <= 400 && +b.cx.n > 0 ? cleanCx(b.cx) : null;
    if (!heads.length || !rows.length && !cx) return J(400, { ok: false, error: "No log rows to keep" });
    const id = "lg" + t.toString(36) + Math.random().toString(36).slice(2, 6), src = b.src === "old" ? "old" : b.src === "evd" ? "evd" : "new";
    const run = { id, at: t, by, src, inc: parts > 1 ? 1 : undefined, f: b.f || {}, rv: src === "old" ? Math.floor(+b.rv) || undefined : undefined, heads, rows, parts, cx: cx || undefined, msg: s(b.msg, 300), trunc: !!b.trunc, how: s(b.how, 30) || "portal", bg: /^[a-z0-9]{6,30}$/i.test(String(b.bg || "")) ? String(b.bg) : undefined, nSample: b.nSample != null ? Math.max(0, Math.floor(+b.nSample) || 0) : undefined, sum: b.sum && typeof b.sum === "object" && Array.isArray(b.sum.heads) ? b.sum : undefined, diag: b.diag && typeof b.diag === "object" ? { fast: !!b.diag.fast, err: s(b.diag.err, 60), keys: (Array.isArray(b.diag.keys) ? b.diag.keys : []).slice(0, 60).map((k) => s(k, 40)), tz: s(b.diag.tz, 10) || undefined, ts: s(b.diag.ts, 60) || undefined, zo: Number.isFinite(+b.diag.zo) ? Math.round(+b.diag.zo) : undefined } : null };
    if (JSON.stringify(run).length > 5_500_000) return J(413, { ok: false, error: "Too many rows to keep at once — narrow the dates" });
    await store.set("pplog:" + id, run);
    const L = await idx(); L.unshift({ id, at: t, by, src, inc: parts > 1 ? 1 : undefined, big: cx ? 1 : undefined, rv: run.rv, bg: run.bg, n: cx ? cx.n : parts > 1 || b.sum ? Math.min(11000000, +b.total || rows.length) : rows.length, ok: +b.okN || 0, fail: +b.failN || 0, f: b.f || {}, msg: run.msg, how: run.how });
    const old = L.splice(KEEP); let nb = 0; for (let i = 0; i < L.length; i++) if (L[i].big && ++nb > KEEP_BIG) { old.push(L[i]); L.splice(i--, 1); }
    await store.set("pplog:idx", L);
    for (const x of old) await delRun(x.id);
    if (!cx) await saveIndex(store, id, 0, run, rows);
    return J(200, { ok: true, id, runs: L });
  }
  // a read of the old APIs that was saved before the Flag API was read rightly (0 = success): its counts, taken again by the page that opened it
  if (b.action === "pp-log-cnt") {
    const id = s(b.id, 30), L = await idx(), e = L.find((x) => x.id === id), ok = Math.floor(+b.okN), fail = Math.floor(+b.failN); if (!e || !(ok >= 0 && fail >= 0)) return J(404, { ok: false, error: "Not found" });
    e.ok = ok; e.fail = fail; e.rv = 2; await store.set("pplog:idx", L); const run = await store.get("pplog:" + id); if (run) { run.rv = 2; if (run.cx) { run.cx.ok = ok; run.cx.fail = fail; } await store.set("pplog:" + id, run); } return J(200, { ok: true, runs: L });
  }
  // 🏆 partner performance: weights, partner names old → new, dashboard texts, and the small summaries of the reads
  if (b.action === "pp-log-perf-get") {
    const cfg = (await store.get("pplog:perf")) || {}, med = (a) => { a = a.filter((v) => v > 0).sort((x, y) => x - y); return a.length ? { n: a.length, p50: +(a[Math.floor(a.length / 2)] / 1000).toFixed(2) } : undefined; };
    let o, n; try { o = med(((await store.get("sapilog")) || []).filter((x) => x.status === 200 && x.code !== "window").map((x) => +x.ms)); } catch (e) { }
    try { const ks = (await store.list("eapilog:")).sort().reverse().slice(0, 60); n = med((await Promise.all(ks.map((k) => store.get(k)))).filter((x) => x && x.status === 200 && x.code !== "window").map((x) => +x.ms)); } catch (e) { }
    return J(200, { ok: true, cfg, digs: (await store.get("pplog:dgi")) || [], tst: { o, n } });
  }
  if (b.action === "pp-log-perf-set") {
    const cfg = (await store.get("pplog:perf")) || {}, o = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : null);
    if (o(b.w)) { const w = {}; for (const k of ["blk", "ok", "vol", "eff", "req"]) w[k] = Math.max(0, Math.min(100, Math.round(+b.w[k] || 0))); cfg.w = w; }
    if (o(b.map)) { const m = {}; Object.keys(b.map).slice(0, 100).forEach((k) => { m[s(k, 60)] = s(b.map[k], 60); }); cfg.map = m; }
    if (o(b.old)) cfg.old = { s: b.old.s === "" || b.old.s == null || !(+b.old.s >= 0) ? "" : +(+b.old.s).toFixed(3), src: s(b.old.src, 160) };
    for (const k of ["txt", "cr"]) if (o(b[k])) { if (JSON.stringify(b[k]).length > 120000) return J(413, { ok: false, error: "Too much text" }); cfg[k] = b[k]; }
    cfg.upd = t; cfg.by = by; await store.set("pplog:perf", cfg); return J(200, { ok: true });
  }
  if (b.action === "pp-log-dig") {
    const d = b.dig, id = s(b.id, 30); if (!id || !d || d.v !== 2 || !Array.isArray(d.p) || !/^(old|new)$/.test(d.src)) return J(400, { ok: false, error: "No summary" });
    if (JSON.stringify(d).length > 900000) return J(413, { ok: false, error: "Summary too big" });
    if (d.src === "old" && !(+d.rv >= 2)) return J(200, { ok: false, error: "This page is older than the Flag API rule. Please reload it." });
    d.id = id; await store.set("pplog:dg:" + id, d); let L = ((await store.get("pplog:dgi")) || []).filter((x) => x.id !== id);
    L.unshift({ id, src: d.src, rv: d.src === "old" ? 2 : undefined, from: s(d.from, 10), to: s(d.to, 10), n: Math.floor(+d.n) || 0, at: +d.at || t }); L.sort((x, y) => y.at - x.at);
    const nO = { old: 0, new: 0 }, drop = []; L = L.filter((x) => (++nO[x.src] > 20 ? (drop.push(x.id), false) : true)); await store.set("pplog:dgi", L); for (const k of drop) { try { await store.delete("pplog:dg:" + k); } catch (e) { } }
    return J(200, { ok: true, digs: L });
  }
  if (b.action === "pp-log-dig-get") { const d = await store.get("pplog:dg:" + s(b.id, 30)); return J(200, d ? { ok: true, dig: d } : { ok: false, error: "No summary yet" }); }
  // 📄 API one-pagers: the versions people changed (texts, background, banners, graphics, own pictures) — the same on the web portal and in the app
  if (b.action === "pp-log-cir-list") return J(200, { ok: true, docs: (await store.get("ppcir:idx")) || [] });
  if (b.action === "pp-log-cir-get") { const d = await store.get("ppcir:d:" + cid(b.id)); return d ? J(200, { ok: true, doc: d }) : J(404, { ok: false, error: "This version is not there any more" }); }
  if (b.action === "pp-log-cir-set") {
    const id = cid(b.id), d = b.doc; if (!id || !d || typeof d !== "object" || !Array.isArray(d.el) || d.el.length > 500 || !(+d.w >= 200 && +d.w <= 4200 && +d.h >= 200 && +d.h <= 4200)) return J(400, { ok: false, error: "No one-pager to save" });
    if (JSON.stringify(d).length > 3_400_000) return J(413, { ok: false, error: "The pictures in this one-pager are too large together. Remove one or use a smaller one." });
    await store.set("ppcir:d:" + id, d); const L = ((await store.get("ppcir:idx")) || []).filter((x) => x.id !== id); L.unshift({ id, n: s(b.name, 80), base: cid(b.base), copy: b.copy ? 1 : undefined, at: t, by, w: Math.round(+d.w), h: Math.round(+d.h) });
    for (const x of L.splice(120)) { try { await store.delete("ppcir:d:" + x.id); } catch (e) { } }
    await store.set("ppcir:idx", L); return J(200, { ok: true, docs: L });
  }
  if (b.action === "pp-log-cir-del") { const id = cid(b.id), L = ((await store.get("ppcir:idx")) || []).filter((x) => x.id !== id); try { await store.delete("ppcir:d:" + id); } catch (e) { } await store.set("ppcir:idx", L); return J(200, { ok: true, docs: L }); }
  if (b.action === "pp-log-ai") {
    if (!askAI) return J(500, { ok: false, error: "AI not available" });
    const rules = Object.entries(EAPI_ENDPOINTS).map(([k, v]) => `${k} (${v.biz}; old: ${v.name}): mandatory ${(v.fields || []).filter((f) => f !== "password").join(", ")}. ${s(v.desc, 240)}`).join("\n");
    const ctxt = "API RULES (new vWork APIs):\n" + rules + "\nOLD operatemethod → NEW API: " + Object.entries(OLD_NEW).map(([a, c]) => a + "→" + c).join(", ") +
      "\nOLD APIs are SOAP (not JSON): the response Status decides — blocking / query APIs (GetImeiInfo_NEW, GetIMEIInfoWithNoBlock_NEW, Flag02, GetIMEIActivation, GetIMEISoldStatus, Getimeiinfo_retailer…): 1 = success, 0 = failure; the Flag API (blocks an IMEI for an EMI partner) is the exception: ResponseCode 0 = success (blocked), EVERY other code = failure, and its answer carries no message; unblocking APIs (UpdateImeiInfo, unblockimei): 0 = success, 2 = failure; -1 = wrong credentials (strUID / strPwd). Old request fields: strUID (partner user), strPwd, strIMEI… RetailEMIWriter / EmiSerialCodeCheck are vivo's internal steps (code 200 / code 0 \"Request Success\" = fine).\nNEW APIs (vWork) are JSON: success = code 200 and processStatus true (or a data result without errorMessage). A business failure carries errorCode + message.\n\nSUMMARY FROM THE APP:\n" + String(b.summary || "").slice(0, 14000) +
      "\n\nSAMPLES (failed first, then successful):\n" + (Array.isArray(b.samples) ? b.samples : []).slice(0, 30).map((x, i) => `#${i + 1} [${s(x.status, 10)}] ${s(x.src, 4)} · ${s(x.partner, 60)} · ${s(x.api, 60)} · ${s(x.time, 30)} · IMEI ${s(x.imei, 20)}\nREQUEST: ${String(x.req || "").replace(/("password"\s*:\s*")[^"]*"/gi, '$1***"').slice(0, 1500)}\nRESPONSE: ${String(x.res || "").slice(0, 1200)}${x.why ? "\nBI NOTE: " + s(x.why, 300) : ""}`).join("\n\n");
    const r = await askAI(env, s(b.q, 600) || "Find the root causes of the failed requests and give the partner-ready fixes.", ctxt, [], aiFetch, { system: AI_SYS, label: "API LOGS", ctxMax: 40000, maxTokens: 3500, task: "think", budgetMs: 26000, callMs: 23000 });
    if (!r || !r.ok) return J(502, { ok: false, error: r && r.notConfigured ? "AI is not set up yet — add a key in 🔀 AI Router." : "The AI is busy — try again in a minute." });
    return J(200, { ok: true, answer: r.text, model: r.model || "" });
  }
  if (b.action === "pp-data-chat") {   // 💬 Ask AI about a vWork report (EMI validation detail) or the IMEI comparison: "plan" picks group-bys run in the browser on ALL rows, "answer" explains
    if (!askAI) return J(500, { ok: false, error: "AI not available" });
    const plan = b.mode === "plan";
    const ctxt = (plan ? DATA_TOOLS + "\n\n" : "") + "DATA SUMMARY (all rows the user fetched):\n" + String(b.summary || "").slice(0, 14000) + (b.results ? "\n\nRESULTS OF THE ANALYSES THE APP RAN ON ALL ROWS (JSON):\n" + String(b.results).slice(0, 24000) : "");
    const r = await askAI(env, s(b.q, 1500), ctxt, Array.isArray(b.hist) ? b.hist.slice(-4) : [], aiFetch, { system: plan ? DATA_PLAN_SYS : DATA_SYS, label: "VWORK REPORT", ctxMax: 42000, maxTokens: plan ? 700 : 3000, task: plan ? "fast" : "think", json: plan, raw: plan, budgetMs: 26000, callMs: 23000 });
    if (!r || !r.ok) return J(502, { ok: false, error: r && r.notConfigured ? "AI is not set up yet — add a key in 🔀 AI Router." : "The AI is busy — try again in a minute." });
    return J(200, { ok: true, answer: r.text, model: r.model || "" });
  }
  if (b.action === "pp-log-chat") {   // 💬 Ask AI about the logs: "plan" picks the analyses (run on ALL rows in the browser), "answer" explains the results
    if (!askAI) return J(500, { ok: false, error: "AI not available" });
    const plan = b.mode === "plan";
    const sys = plan ? PLAN_SYS : CHAT_SYS;
    const ctxt = (plan ? PLAN_TOOLS + "\n\n" : "API RULES:\nOLD APIs are SOAP: blocking / query APIs Status 1 = success, 0 = failure; the Flag API: ResponseCode 0 = success (blocked), every other code = failure; unblocking APIs (UpdateImeiInfo, UnFlag04, UpdateImeiflag02/03) 0 = success, 2 = failure; -1 = wrong strUID / strPwd. NEW APIs (vWork) are JSON: success = code 200 and processStatus true.\nKnown issue: partner gateway shows \"Vivo Vendor's Service Unavailable … CircuitBreaker open\" when its own time-out / circuit breaker fires — vivo may still have blocked the IMEI (logged success), so the retry gets \"Handset already sold or EMI done\".\n\n") +
      "LOG SUMMARY (all rows the user fetched):\n" + String(b.summary || "").slice(0, 9000) + (b.results ? "\n\nRESULTS OF THE ANALYSIS THE APP RAN ON ALL ROWS (JSON):\n" + String(b.results).slice(0, 26000) : "");
    const r = await askAI(env, s(b.q, 1500), ctxt, Array.isArray(b.hist) ? b.hist.slice(-4) : [], aiFetch, { system: sys, label: "API LOGS", ctxMax: 42000, maxTokens: plan ? 700 : 2600, task: plan ? "fast" : "think", json: plan, raw: plan, budgetMs: 26000, callMs: 23000 });
    if (!r || !r.ok) return J(502, { ok: false, error: r && r.notConfigured ? "AI is not set up yet — add a key in 🔀 AI Router." : "The AI is busy — try again in a minute." });
    return J(200, { ok: true, answer: r.text, model: r.model || "" });
  }
  return J(400, { ok: false, error: "Unknown action" });
}
const PLAN_TOOLS = `ANALYSES THE APP CAN RUN ON ALL ROWS (pick 1-3):
- sequences {pattern: "fail_then_ok" | "ok_then_fail" | "repeat" , api?: text, partner?: text, within_min?: number} — per IMEI, ordered attempts: e.g. 1st failed then later succeeded; returns cases with every attempt (time, API, status, reason, response time) + stats of the 1st attempt (reasons, response time)
- filter {status?: "ok"|"fail"|"nores", api?: text, partner?: text, contains?: text (searched in reason / request / response), imei?: text, from?: "YYYY-MM-DD HH:MM", to?: "..."} — matching rows: count, reasons, sample
- group {by: "partner"|"api"|"reason"|"hour"|"day"|"code"|"side"|"status", status?: "ok"|"fail"} — counts, success %, response time by group
- durations {by?: "api"|"partner"|"hour"|"status", status?} — response-time stats (only if the logs have a response time / duration)
- imei {imeis: ["…"]} — full timeline of given IMEIs
- errors {} — failure reasons with the app's fix and owner`;
const PLAN_SYS = `You plan analyses of API logs for vivo's affordability partner APIs. Reply ONLY with JSON: {"steps":[{"tool":"…","args":{…}}]} using 1-3 of the listed analyses that best answer the user's question. Use exact field values only when the user gave them. No prose.`;
const CHAT_SYS = `You are the API support engineer for vivo India's affordability partner APIs, answering questions about logs the user fetched (OLD SOAP "Imei Opera Logs" and/or NEW vWork "EMI log").
You get a SUMMARY and the RESULTS of analyses the app ran on ALL the rows. Answer the user's exact question from those results:
- Lead with the answer and the numbers (counts, %, times). Quote IMEIs / times from the results as examples (max 8).
- If they ask why / how to fix: give the root cause and a concrete fix, split by owner (vivo IT developer / partner developer / business set-up) — field names, values, API behaviour, retries, time-outs.
- If the results don't contain what is needed (e.g. no response-time column), say so plainly and say what to fetch or log instead.
- Short: bullets and small tables (markdown), no greetings, no repetition. Never invent data.`;

const DATA_TOOLS = `ANALYSES THE APP CAN RUN ON ALL ROWS (pick 1-3; column names exactly as in the summary):
- group {by: ["column", "optional 2nd column"], where?: {"column": "value" | ["v1","v2"]}, top?: number} — counts, IMEIs, and the share of each value of the summary's KEY columns per group
- filter {where: {"column": "value" | ["v1","v2"]}, contains?: text} — matching rows: count + sample
- imei {imeis: ["…"]} — every row of these IMEIs
- top {column: "…", where?: {…}} — most frequent values`;
const DATA_PLAN_SYS = `You plan analyses of a vWork report (vivo India's EMI / affordability business) for the user's question. Reply ONLY with JSON {"steps":[{"tool":"…","args":{…}}]} using 1-3 of the listed analyses. Use exact column names and values from the summary. No prose.`;
const DATA_SYS = `You are a senior business analyst for vivo India's affordability (EMI) business. The user fetched a vWork report — e.g. EMI validation detail (IMEI-wise EMI validations: state company, finance company / EMI partner, model, business status sold / in stock, late / pre activation, ageing, agent, channel, store, scheme) — or a comparison of EMI API logs with that report.
You get a SUMMARY of all rows and the RESULTS of analyses the app ran on ALL rows. Answer the exact question from those numbers:
- Lead with the answer and the key numbers (counts, %, top / bottom). Use markdown tables for breakdowns.
- Then insights: what stands out, risks (late activation, not activated, pre-activation, missing data, mismatches), and concrete next actions with owners (state BI team, finance partner, sales team, retailer, vivo IT).
- If the data needed isn't in the results, say what to fetch. Never invent numbers. No greetings.`;
