// 🧪 API Lab (HO only) — the server side: memory, AI, and the test calls that must not come from a phone or browser.
//   lab:hist            { "<day>|new" | "<day>|old": { n, v[7], ph, lost, moved, P:{partner:[n,ok,bad,lost]}, C:{"CAUSE|partner":n}, p50, p95 } }   daily numbers of every read that was analysed
//   lab:fix             { "<CAUSE|partner or state>": { st: "sent" | "fixed", … } }        the fix tracker; whether it really worked is worked out from later logs
//   lab:cfg             { alias: { "old login": "Partner" }, slow }                        names that belong together
//   lab:ai:<hash>       a written briefing, kept so the same data isn't sent to the AI twice
//   lab:api:<id>        one API of the test bench (spec, last results) — without secrets
//   lab:key:<id>        its secrets, write-only: a screen only learns that they exist
//   lab:live            the last checks of vivo's own APIs
// Test calls: only to an address that HO saved, never to private / internal addresses, no redirects, secrets masked in every answer.
import { createHash, randomBytes } from "node:crypto";
import dns from "node:dns";
import net from "node:net";
import { APITEST } from "./apitest.mjs";
import { emiApiAction, EAPI_ENDPOINTS } from "./emiapi-core.mjs";
import { routerChat } from "./router-core.mjs";
const J = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const s = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n);
const tx = (v, n) => String(v == null ? "" : v).slice(0, n);
const sha = (x) => createHash("sha256").update(x, "utf8").digest("hex");
const KEEP_DAYS = 120;
const jsonOf = (t) => { t = String(t || "").replace(/```(json)?/gi, ""); const a = t.indexOf("{"), z = t.lastIndexOf("}"); try { return JSON.parse(t.slice(a, z + 1)); } catch (e) { return null; } };

// ---------------------------------------------------------------- numbers in a written answer must come from the facts
const WORDS = { lakh: 1e5, lakhs: 1e5, lac: 1e5, crore: 1e7, crores: 1e7, cr: 1e7, k: 1e3, thousand: 1e3, million: 1e6 };
export function nums(t) { const out = []; String(t || "").replace(/(?<![A-Za-z_])(\d[\d,]*(?:\.\d+)?)(?:\s?(lakhs?|lac|crores?|cr|thousand|million|k)\b)?(\s?%)?/gi, (m, n, w, p, at) => { const v = +n.replace(/,/g, "") * (w ? WORDS[w.toLowerCase()] || 1 : 1); if (isFinite(v)) out.push({ v, pct: !!p, word: !!w, at }); return m; }); return out; }
export function strange(text, facts) {   // numbers in the text that are nowhere in the facts (rounding allowed)
  const F = nums(facts), K = new Set(F.map((x) => x.v)), L = [...K], near = (x) => {
    if (K.has(x.v)) return true; if (!x.pct && Number.isInteger(x.v) && x.v <= 5) return true;   // “the first 3 fixes”
    const tol = x.word ? 0.02 : 0; return L.some((k) => Math.abs(k - x.v) < 0.0501 || Number.isInteger(x.v) && Math.round(k) === x.v || tol && Math.abs(k - x.v) <= k * tol || x.v >= 1000 && x.v % 100 === 0 && Math.abs(k - x.v) <= k * 0.01) || x.pct && x.v < 100 && L.some((k) => Math.abs(100 - k - x.v) < 0.0501);
  };
  return [...new Set(nums(text).filter((x) => !near(x)).map((x) => x.v))];
}

// ---------------------------------------------------------------- a test call may only go to a public address
const isPrivate = (ip) => {
  if (net.isIPv4(ip)) { const [a, b] = ip.split(".").map(Number); return a === 0 || a === 10 || a === 127 || a >= 224 || a === 100 && b >= 64 && b <= 127 || a === 169 && b === 254 || a === 172 && b >= 16 && b <= 31 || a === 192 && b === 168 || a === 192 && b === 0 || a === 198 && (b === 18 || b === 19); }
  const x = ip.toLowerCase(); if (/^::ffff:/.test(x)) { const v4 = x.slice(7); return net.isIPv4(v4) ? isPrivate(v4) : true; } return x === "::1" || x === "::" || /^f[cd]/.test(x) || /^fe[89ab]/.test(x) || /^ff/.test(x);
};
export async function publicAddress(url, lookup) {
  let u; try { u = new URL(url); } catch (e) { throw new Error("The address isn't valid: " + tx(url, 120)); }
  if (!/^https?:$/.test(u.protocol)) throw new Error("Only http and https addresses can be tested"); if (u.username || u.password) throw new Error("Put the login into the login fields, not into the address");
  const h = u.hostname.replace(/^\[|\]$/g, ""); if (/^(localhost|.*\.(local|internal|localhost|lan|corp|home))$/i.test(h)) throw Object.assign(new Error("PRIVATE_ADDRESS"), { priv: 1 });
  const L = net.isIP(h) ? [{ address: h }] : await (lookup || dns.promises.lookup)(h, { all: true }); if (!L.length) throw new Error("ENOTFOUND " + h);
  if (L.some((x) => isPrivate(x.address))) throw Object.assign(new Error("PRIVATE_ADDRESS"), { priv: 1 }); return u;
}
const errText = (e) => { const c = e && e.cause; return s((c && (c.code || c.message)) || (e && (e.name === "AbortError" || e.name === "TimeoutError") ? "TIMEOUT: no answer within 20 s" : e && e.message) || e, 200); };

// one request of the test bench → { q (as sent, secrets masked), r }
async function sendOne(spec, c, envN, keys, ctx) {
  const { apiFetch, t0now = () => Date.now() } = ctx, q = APITEST.build(spec, c || {}, envN), K = Object.assign({}, keys); if (K.username != null && K.password != null) K.basic = "Basic " + Buffer.from(K.username + ":" + K.password, "utf8").toString("base64");
  const miss = new Set(), esc = (v) => JSON.stringify(String(v)).slice(1, -1), fill = (t, how) => String(t).replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (a, k) => { if (K[k] == null || K[k] === "") { miss.add(k); return a; } return how === "json" ? esc(K[k]) : how === "url" ? encodeURIComponent(K[k]) : how === "xml" ? String(K[k]).replace(/&/g, "&amp;").replace(/</g, "&lt;") : String(K[k]); });
  const url = fill(q.url, "url"), headers = q.headers.map((h) => [h[0], fill(h[1])]), body = q.body == null ? undefined : fill(q.body, spec.ct === "json" ? "json" : spec.ct === "form" ? "url" : spec.ct === "xml" ? "xml" : "");
  let fd; if (q.form) { fd = new FormData(); q.form.forEach((f) => fd.append(f[0], fill(f[1]))); }
  if (miss.size) return { missing: [...miss] };
  const sec = Object.keys(K).filter((k) => String(K[k]).length >= 4).map((k) => String(K[k])).sort((a, b) => b.length - a.length), mask = (v) => sec.reduce((a, x) => a.split(x).join("••••").split(esc(x)).join("••••").split(encodeURIComponent(x)).join("••••"), String(v == null ? "" : v));
  const shown = { method: q.method, url: mask(url), headers: headers.map((h) => [h[0], APITEST.SEC_H.test(h[0]) ? mask(h[1]).replace(/^(Bearer|Basic)\s+\S.*$/i, "$1 ••••") : mask(h[1])]), body: body == null ? null : tx(mask(body), 20000), form: q.form ? q.form.map((f) => [f[0], mask(f[1])]) : undefined }, at = t0now();
  try {
    if (!ctx.allowPrivate) await publicAddress(url, ctx.lookup); const t0 = Date.now(), ac = new AbortController(), to = setTimeout(() => ac.abort(), 20000);
    try {
      const r = await (apiFetch || fetch)(url, { method: q.method, headers, body: /^(GET|HEAD)$/.test(q.method) ? undefined : fd || body, redirect: "manual", signal: ac.signal }), H = {}; let n = 0; r.headers.forEach((v, k) => { if (n++ < 40 && !/^set-cookie$/i.test(k)) H[k] = mask(tx(v, 300)); });
      const text = mask(tx(await r.text(), 60000)); return { q: shown, r: { status: r.status, ms: Date.now() - t0, headers: H, text, at } };
    } finally { clearTimeout(to); }
  } catch (e) { return { q: shown, r: { err: e.priv ? "PRIVATE_ADDRESS" : errText(e), ms: Date.now() - at, at } }; }
}

// ---------------------------------------------------------------- the AI's instructions
const RULES = `Rules:
- Use ONLY the FACTS. Every number you write must be in the FACTS, written the same way (you may round). Never calculate new numbers, never invent a partner, reason, date or amount.
- "Real success rate" already leaves out correct refusals and harmless repeats. "Customers lost" = phones that this partner did not approve after an avoidable failure: never approved, or approved by another finance partner.
- Simple English, short sentences, active verbs. No greetings, no filler, no words like "leverage", "robust", "crucial".
- A cause with 0% proof is "likely", not certain. A cause marked "stopped" is over: don't ask for its fix.`;
const SUM_M = `You brief the management of vivo India about the EMI APIs that finance partners use at the store counter. They don't know API terms: say "store code", not "dealerCode"; "requests", not "calls"; no error codes. ${RULES}
Reply ONLY with JSON: {"head":"the most important message in one sentence, with one number","points":["…"],"acts":[{"who":"Partner name / vivo HO / vivo IT / State team","do":"what exactly to do, one sentence"}],"risk":"what happens if nothing is done, one sentence, or empty"}`;
const SUM_D = `You brief API developers (partner developers, vivo IT China, vivo BI). Name API, errorCode, field and value exactly as in the FACTS. Separate request mistakes, configuration, stock data and service faults. ${RULES}
Reply ONLY with JSON: {"head":"the main technical problem in one sentence, with one number","points":["…"],"acts":[{"who":"Partner name / vivo HO / vivo IT / State team","do":"the exact change: field, value, rule, time-out …"}],"risk":"what breaks next if nothing is done, one sentence, or empty"}`;
const PLAN = (dims, vals) => `You choose the numbers that answer a question about API logs. Reply ONLY with JSON:
{"where":{"partner":[],"state":[],"api":[],"cause":[],"owner":[],"family":[],"src":"","from":"","to":""},"tables":[{"rows":"","cols":"","measure":""}],"why":"what you want to see"}
- where: only filters the question asks for; leave the others out. Use the VALUES exactly as listed. src is "new" or "old". from / to: "YYYY-MM-DD HH:MM".
- tables: 1 to 3. rows and cols are from DIMENSIONS (cols may be empty). measure is one of: n (requests), avoid (avoidable failures), stop (customers lost), ok, ref (refused correctly), tec (vivo service problems), dup (repeats), real (success rate), p50, p95 (answer time).
DIMENSIONS: ${dims}
VALUES: ${vals}`;
const ASK = `You are the API expert of vivo India's Business Innovation team. Answer the question from the FACTS and the TABLES (made from all rows for this question). ${RULES}
Start with the answer. Then the reason, then what to do and who does it. At most 130 words, or a small table (markdown) if the question asks for a list. If the data doesn't contain the answer, say what is missing. Same language as the question (Hindi or English).`;
const READ = `You read API documentation and return the API calls in it. Reply ONLY with JSON {"apis":[{"name":"","owner":"company that offers it","desc":"what it does, one sentence","method":"POST","uat":"full test address or empty","prod":"full production address or empty","ct":"json|form|xml|multi|none","auth":{"t":"none|bearer|basic|key|other","n":"header name","in":"header|query"},"headers":[["name","value"]],"fields":[{"n":"a.b for nested, a.0.b inside a list","in":"body|query|path|header","t":"string|integer|number|boolean|array|object","req":true,"ex":"example from the document","max":0,"en":["allowed","values"],"note":"rule from the document"}],"ok":{"path":"field that shows success, e.g. data.status","val":"its value"},"res":"example of a success answer as text","chg":true}],"missing":["what a developer still has to ask"]}
- Only what is written in the document. Unknown = empty. Never invent an address, field or value. "req" only if the document says mandatory / required / M; false for optional / O; null if it isn't said.
- chg: true if the call creates, changes or cancels something. Put secrets, passwords and tokens in as {{name}}, never the real value.
- At most 12 APIs. All texts in English (translate Chinese or Hindi).`;

export async function labAction(b, ctx) {
  const { store, t, app, rec, env, askAI, aiFetch, pool } = ctx, a = b.action, by = s(rec && (rec.fullName || rec.username), 80);
  if (app !== "admin") return J(403, { ok: false, error: "API Lab is for HO admins." });

  if (a === "lab-home") {
    const [hist, fix, cfg, trk, live, ks] = await Promise.all([store.get("lab:hist"), store.get("lab:fix"), store.get("lab:cfg"), store.get("gl:trk"), store.get("lab:live"), store.list("lab:api:")]);
    const apis = (await pool(ks, 12, (k) => store.get(k))).filter(Boolean).sort((x, y) => (y.upd || 0) - (x.upd || 0)).map(brief);
    const rows = ((trk && trk.rows) || []).slice(0, 60), runs = await pool(rows.flatMap((r) => ["uat", "prod"].map((e) => [r.id, e])), 16, async ([id, e]) => { const R = await store.get("uat:r:" + id + ":" + e).catch(() => null); if (!R || !R.items) return null; const I = Object.values(R.items); return [id, e, I.filter((x) => x.pass).length, I.length, R.upd || R.at]; });
    const uat = {}; runs.filter(Boolean).forEach(([id, e, p, n, at]) => { (uat[id] = uat[id] || {})[e] = [p, n, at]; });
    return J(200, { ok: true, hist: hist || {}, fix: fix || {}, cfg: cfg || {}, trk: trk ? { deadline: trk.deadline, rows: rows.map((r) => ({ id: r.id, name: r.name, type: r.type, uat: r.uat, prod: r.prod, uatDate: r.uatDate, prodDate: r.prodDate, stage: r.stage, prog: r.prog, golive: r.golive, spoc: r.spoc })), issues: (trk.issues || []).filter((x) => x.status !== "Closed").slice(0, 100) } : null, uat, live: live || null, apis, eps: EAPI_ENDPOINTS });
  }
  if (a === "lab-hist-save") {   // [{ d, s, n, v, ph, lost, moved, P, C, p50, p95 }] — of two reads of one day the fuller one stays
    const H = (await store.get("lab:hist")) || {}; let n = 0; const num = (v) => { v = +v; return isFinite(v) ? Math.round(v * 100) / 100 : 0; };
    (Array.isArray(b.days) ? b.days : []).slice(0, 200).forEach((x) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(x && x.d)) || !(+x.n > 0)) return; const k = x.d + "|" + (x.s === "old" ? "old" : "new"); if (H[k] && H[k].n > +x.n) return;
      const P = {}, C = {}; Object.entries(x.P || {}).slice(0, 40).forEach(([p, v]) => { if (Array.isArray(v)) P[s(p, 60)] = v.slice(0, 4).map(num); }); Object.entries(x.C || {}).slice(0, 40).forEach(([c, v]) => { if (/^[A-Z0-9_]+\|/.test(c)) C[s(c, 90)] = num(v); });
      H[k] = { n: num(x.n), v: (Array.isArray(x.v) ? x.v : []).slice(0, 7).map(num), ph: num(x.ph), lost: num(x.lost), moved: num(x.moved), P, C, p50: x.p50 == null ? null : num(x.p50), p95: x.p95 == null ? null : num(x.p95) }; n++;
    });
    const D = [...new Set(Object.keys(H).map((k) => k.slice(0, 10)))].sort().slice(0, -KEEP_DAYS); D.forEach((d) => { delete H[d + "|new"]; delete H[d + "|old"]; }); if (n) await store.set("lab:hist", H); return J(200, { ok: true, saved: n, hist: H });
  }
  if (a === "lab-fix-save") {   // one line of the fix tracker
    const F = (await store.get("lab:fix")) || {}, k = s(b.key, 140); if (!/^[A-Z0-9_]+\|/.test(k)) return J(400, { ok: false, error: "Unknown fix" });
    if (b.del) delete F[k]; else { const o = F[k] || { at: t }; o.st = b.st === "fixed" ? "fixed" : "sent"; o.by = by; if (o.st === "sent") { o.sentAt = t; o.to = s(b.to, 60) || o.to || ""; delete o.fixedAt; } else o.fixedAt = +b.when > 0 && +b.when <= t ? +b.when : t; if (b.note !== undefined) o.note = s(b.note, 300); if (b.snap && typeof b.snap === "object") o.snap = { t: s(b.snap.t, 140), where: s(b.snap.where, 80), own: s(b.snap.own, 2), n: +b.snap.n || 0, calls: +b.snap.calls || 0, stop: +b.snap.stop || 0, from: s(b.snap.from, 20), to: s(b.snap.to, 20) }; F[k] = o; }
    const L = Object.entries(F).sort((x, y) => (y[1].fixedAt || y[1].sentAt || 0) - (x[1].fixedAt || x[1].sentAt || 0)).slice(0, 300); await store.set("lab:fix", Object.fromEntries(L)); return J(200, { ok: true, fix: Object.fromEntries(L) });
  }
  if (a === "lab-cfg-save") { const c = (await store.get("lab:cfg")) || {}; if (b.alias && typeof b.alias === "object") { c.alias = {}; Object.entries(b.alias).slice(0, 200).forEach(([k, v]) => { k = s(k, 80).toLowerCase(); v = s(v, 80); if (k && v) c.alias[k] = v; }); } if (b.slow !== undefined) c.slow = Math.max(1, Math.min(60, +b.slow || 5)); await store.set("lab:cfg", c); return J(200, { ok: true, cfg: c }); }

  // ---------------------------------------------------------------- 🤖 AI: briefing and questions
  if (a === "lab-ai") {
    const dev = b.mode === "dev", det = b.level === "det", facts = tx(b.facts, 16000); if (facts.length < 40) return J(400, { ok: false, error: "No data to describe" });
    const key = "lab:ai:" + sha([dev, det, facts, "v1"].join("|")).slice(0, 32); if (!b.fresh) { const c = await store.get(key); if (c) return J(200, Object.assign({ ok: true, cached: true }, c)); }
    if (!askAI) return J(500, { ok: false, error: "AI not available" }); const want = det ? "Write 5 to 7 points and 4 to 6 acts." : "Write 3 points and 3 acts."; let bad = [], out = null, model = "";
    for (let i = 0; i < 2 && !out; i++) {
      const r = await askAI(env, want + (bad.length ? " Your last answer had numbers that are not in the FACTS: " + bad.slice(0, 10).join(", ") + ". Write it again without them." : ""), facts, [], aiFetch, { system: dev ? SUM_D : SUM_M, label: "FACTS", ctxMax: 17000, maxTokens: 1500, task: "think", json: true, raw: true, budgetMs: i ? 10000 : 14000, callMs: i ? 9500 : 13000 });
      if (!r || !r.ok) return J(502, { ok: false, error: r && r.notConfigured ? "AI is not set up yet. Add a key in 🔀 AI Router." : "The AI is busy.", none: !!(r && r.notConfigured) });
      const j = jsonOf(r.text); if (!j || !j.head) continue; const o = { head: s(j.head, 400), points: (Array.isArray(j.points) ? j.points : []).map((x) => s(x, 400)).filter(Boolean).slice(0, 8), acts: (Array.isArray(j.acts) ? j.acts : []).map((x) => ({ who: s(x && x.who, 60), do: s(x && x.do, 400) })).filter((x) => x.do).slice(0, 7), risk: s(j.risk, 400) };
      bad = strange([o.head, ...o.points, ...o.acts.map((x) => x.do), o.risk].join("\n"), facts); if (!bad.length) { out = o; model = r.model || ""; break; }
      if (i) { const good = (x) => !strange(x, facts).length; o.points = o.points.filter(good); o.acts = o.acts.filter((x) => good(x.do)); if (!good(o.risk)) o.risk = ""; if (good(o.head) && o.points.length) { out = o; model = r.model || ""; } }   // a sentence with a number that can't be checked is left out
    }
    if (!out) return J(502, { ok: false, error: "The AI's text didn't pass the number check.", check: true }); const v = { ai: out, model, at: t }; await store.set(key, v); return J(200, Object.assign({ ok: true }, v));
  }
  if (a === "lab-ask") {   // step 1 "plan": which numbers are needed · step 2: the answer from the tables the page worked out
    if (!askAI) return J(500, { ok: false, error: "AI not available" }); const q = tx(b.q, 1500).trim(); if (!q) return J(400, { ok: false, error: "Type a question" }); const fail = (r) => J(502, { ok: false, error: r && r.notConfigured ? "AI is not set up yet. Add a key in 🔀 AI Router." : "The AI is busy. Try again in a minute.", none: !!(r && r.notConfigured) });
    if (b.step === "plan") { const r = await askAI(env, q, "Question about API logs. Today: " + s(b.today, 20) + ". Logs from " + s(b.period, 60) + ".", [], aiFetch, { system: PLAN(tx(b.dims, 1500), tx(b.vals, 6000)), label: "CONTEXT", ctxMax: 2000, maxTokens: 600, task: "fast", json: true, raw: true, budgetMs: 12000, callMs: 11000 }); if (!r || !r.ok) return fail(r); return J(200, { ok: true, plan: jsonOf(r.text) || {} }); }
    const facts = tx(b.facts, 12000) + "\n\nTABLES FOR THIS QUESTION:\n" + tx(b.tables, 12000); let bad = [], ans = "", model = "";
    for (let i = 0; i < 2; i++) { const r = await askAI(env, q + (bad.length ? "\n(Your last answer had numbers that are not in the data: " + bad.slice(0, 10).join(", ") + ". Answer again without them.)" : ""), facts, Array.isArray(b.hist) ? b.hist.slice(-3) : [], aiFetch, { system: ASK + (b.mode === "dev" ? "\nThe reader is a developer: use the exact technical names." : "\nThe reader is a manager: no technical names or error codes."), label: "FACTS", ctxMax: 25000, maxTokens: 1300, task: "think", budgetMs: i ? 10000 : 14000, callMs: i ? 9500 : 13000 }); if (!r || !r.ok) { if (ans) break; return fail(r); } ans = r.text; model = r.model || ""; bad = strange(ans, facts + "\n" + q); if (!bad.length) break; }
    return J(200, { ok: true, answer: ans, unsure: bad, model });
  }

  // ---------------------------------------------------------------- 🧪 the test bench
  const apiKey = "lab:api:" + String(b.id || "").replace(/[^\w-]/g, "").slice(0, 48), secKey = apiKey.replace("lab:api:", "lab:key:");
  if (a === "lab-api-get") { const x = await store.get(apiKey), k = (await store.get(secKey)) || {}; return x ? J(200, { ok: true, api: x, keys: keyInfo(k) }) : J(404, { ok: false, error: "This API isn't saved any more" }); }
  if (a === "lab-api-save") {
    const x = APITEST.clean(b.spec || {}), id = x.id && !/^vivo-/.test(x.id) ? x.id : t.toString(36) + randomBytes(2).toString("hex"), old = (await store.get("lab:api:" + id)) || {}; if (!x.uat && !x.prod) return J(400, { ok: false, error: "Add the address of the API" });
    for (const e of ["uat", "prod"]) if (x[e] && !/^https?:\/\/[^\s/]+/i.test(x[e])) return J(400, { ok: false, error: "The " + (e === "uat" ? "test" : "production") + " address must start with https://" });
    x.id = id; const o = Object.assign({}, old, { spec: x, at: old.at || t, upd: t, by }); if (JSON.stringify(o).length > 900000) return J(413, { ok: false, error: "This API description is too big" });
    if (b.keys && typeof b.keys === "object") { const K = (await store.get("lab:key:" + id)) || {}; Object.entries(b.keys).slice(0, 30).forEach(([k, v]) => { k = String(k).replace(/[^\w.-]/g, "").slice(0, 60); if (!k) return; if (v === null) delete K[k]; else if (String(v).trim()) K[k] = tx(v, 4000).trim(); }); await store.set("lab:key:" + id, K); }
    await store.set("lab:api:" + id, o); return J(200, { ok: true, id, api: o, keys: keyInfo((await store.get("lab:key:" + id)) || {}) });
  }
  if (a === "lab-api-del") { await store.delete(apiKey); await store.delete(secKey); return J(200, { ok: true }); }
  if (a === "lab-run") {   // one request of the bench. The address comes from the saved API, never from the screen.
    const envN = b.env === "prod" ? "prod" : "uat", c = caseOf(b.c);
    if (/^vivo-/.test(String(b.id || ""))) {   // vivo's own APIs: signed by the EMI API tester (secret stays there)
      const ep = String(b.id).slice(5), E = EAPI_ENDPOINTS[ep]; if (!E) return J(400, { ok: false, error: "Unknown API" }); if (c.method || c.path || c.ctype || c.breakIt) return J(400, { ok: false, error: "This check isn't possible through the signed test call", skip: true });
      const spec = APITEST.clean(APITEST.vivo(ep, E, { uat: "https://x", prod: "https://x" }, null)); if (b.vals) spec.vals = APITEST.clean({ vals: b.vals }).vals; if (E.changes && envN === "prod" && !b.sure && !/^(123456789012345|12345)$/.test(String((c.set || {})["body|imei"] || ""))) return J(400, { ok: false, error: "This request could block a real phone on production. Confirm it first.", confirm: true });
      const q = APITEST.build(spec, Object.assign({}, c, { noAuth: 0, badAuth: 0 }), envN), x = await emiApiAction({ action: "eapi-call", env: envN, ep, raw: q.body, cred: b.cred || undefined, sig: c.noAuth ? "none" : c.badAuth ? "badsecret" : "ok", label: "API Lab" + (b.label ? " · " + s(b.label, 80) : "") }, { store, t: Date.now(), app, rec, apiFetch: ctx.apiFetch || fetch }), j = await x.json(); if (!j.ok) return J(x.status, j);
      const L = j.call; return J(200, { ok: true, q: { method: "POST", url: L.url, headers: [["Content-Type", "application/json"], ["gwSignature", c.noAuth ? "(not sent)" : L.sigShown]], body: L.req }, r: L.err ? { err: L.err, ms: L.ms, at: L.at } : { status: L.status, ms: L.ms, headers: j.headers || {}, text: L.resp, at: L.at, code: L.errorCode, msg: L.errorMessage || L.message, pass: L.processStatus === true, trace: L.traceId } });
    }
    const x = await store.get(apiKey); if (!x) return J(404, { ok: false, error: "Save the API first" }); if (x.spec.auth && x.spec.auth.t === "vivo") return J(400, { ok: false, error: "This is one of vivo's own APIs. Test it under “vivo's APIs”: the signature is made there." });
    const y = await sendOne(x.spec, c, envN, (await store.get(secKey)) || {}, ctx); if (y.missing) return J(400, { ok: false, error: "Fill in first: " + y.missing.join(", "), missing: y.missing }); return J(200, { ok: true, q: y.q, r: y.r });
  }
  if (a === "lab-api-run") {   // keep the result of a test run
    const x = await store.get(apiKey), isV = /^vivo-/.test(String(b.id || "")); if (!x && !isV) return J(404, { ok: false, error: "This API isn't saved any more" }); const o = x || { id: s(b.id, 40), at: t }, e = b.env === "prod" ? "prod" : "uat", R = b.run || {};
    const run = { at: t, by, score: R.score == null ? null : Math.max(0, Math.min(100, Math.round(+R.score) || 0)), grade: s(R.grade, 30), n: +R.n || 0, pass: +R.pass || 0, p50: R.p50 == null ? null : +R.p50, p95: R.p95 == null ? null : +R.p95, safe: !!R.safe, F: (Array.isArray(R.F) ? R.F : []).slice(0, 30).map((f) => ({ id: s(f.id, 80), sev: +f.sev || 1, t: s(f.t, 200), why: s(f.why, 600), fix: s(f.fix, 400), who: s(f.who, 20) })), C: (Array.isArray(R.C) ? R.C : []).slice(0, 60).map((c) => ({ id: s(c.id, 120), g: s(c.g, 40), t: s(c.t, 200), st: s(c.st, 8), note: s(c.note, 300), ms: +c.ms || 0, q: tx(c.q, 3000), a: tx(c.a, 3000) })) };
    if (JSON.stringify(run).length > 500000) run.C.forEach((c) => { c.q = tx(c.q, 600); c.a = tx(c.a, 600); }); o.runs = Object.assign({}, o.runs, { [e]: run }); o.hist = (o.hist || []).concat([[t, e, run.score]]).slice(-40); o.upd = t; await store.set(isV ? "lab:vrun:" + String(b.id).replace(/[^\w-]/g, "").slice(0, 40) : apiKey, o); return J(200, { ok: true, api: o });
  }
  if (a === "lab-vruns") { const ks = await store.list("lab:vrun:"), L = (await pool(ks, 10, (k) => store.get(k))).filter(Boolean), o = {}; L.forEach((x) => { o[x.id] = x; }); return J(200, { ok: true, runs: o }); }
  if (a === "lab-live-save") { const L = (await store.get("lab:live")) || { hist: [] }, e = b.env === "prod" ? "prod" : "uat", rows = (Array.isArray(b.rows) ? b.rows : []).slice(0, 20).map((x) => ({ ep: s(x.ep, 40), st: ["up", "warn", "down", "none"].includes(x.st) ? x.st : "none", ms: x.ms == null ? null : Math.round(+x.ms), note: s(x.note, 300), code: s(x.code, 80) })); L[e] = { at: t, by, rows }; L.hist = (L.hist || []).concat([[t, e, rows.filter((x) => x.st === "up").length, rows.length, Math.round(rows.reduce((q, x) => q + (x.ms || 0), 0) / Math.max(1, rows.length))]]).slice(-100); await store.set("lab:live", L); return J(200, { ok: true, live: L }); }
  if (a === "lab-read") {   // a document the reader in the page can't take apart (Word / PDF text, a screenshot) → API descriptions
    const imgs = (Array.isArray(b.images) ? b.images : []).filter((u) => /^data:image\/(png|jpe?g|webp);base64,/.test(u) && u.length < 5e6).slice(0, 6), text = tx(b.text, 60000); if (!imgs.length && text.trim().length < 20) return J(400, { ok: false, error: "Paste a document or add a file" }); let j = null, model = "", err = "";
    if (imgs.length) { if (!env || !env.__AIR) return J(400, { ok: false, error: "Reading pictures needs an AI that reads images. Add one in 🔀 AI Router." }); const r = await routerChat(env.__AIR, { task: "vision", system: READ, messages: [{ role: "user", content: "Read the API calls in these " + imgs.length + " page(s)." + (text.trim() ? "\nText that belongs to them:\n" + text.slice(0, 20000) : "") }], images: imgs, json: true, maxTokens: 6000, temperature: 0 }, aiFetch, { budgetMs: 25000, callMs: 24000, log: env.__AIRLOG }); j = r && r.ok ? jsonOf(r.text) : null; model = (r && r.model) || ""; err = (r && !r.ok && r.error) || ""; }
    else { if (!askAI) return J(500, { ok: false, error: "AI not available" }); const r = await askAI(env, "Return the API calls of this document.", mask0(text), [], aiFetch, { system: READ, label: "DOCUMENT", ctxMax: 60000, maxTokens: 6000, task: "think", json: true, raw: true, budgetMs: 25000, callMs: 24000 }); if (r && r.notConfigured) return J(502, { ok: false, error: "AI is not set up yet. Add a key in 🔀 AI Router.", none: true }); j = r && r.ok ? jsonOf(r.text) : null; model = (r && r.model) || ""; err = (r && !r.ok && r.error) || ""; }
    const L = ((j && j.apis) || []).slice(0, 12).map((x) => APITEST.clean(x)).filter((x) => x.name || x.uat || x.prod || x.fields.length); if (!L.length) return J(502, { ok: false, error: j ? "No API call was found in this document." : "The AI couldn't read it" + (err ? ": " + s(err, 120) : "") + ". Try a smaller part of the document." }); return J(200, { ok: true, specs: L, missing: ((j && j.missing) || []).map((x) => s(x, 200)).slice(0, 12), model });
  }
  return J(400, { ok: false, error: "Unknown action" });
}
function keyInfo(k) { return Object.fromEntries(Object.keys(k || {}).map((x) => [x, String(k[x]).length])); }
function mask0(t) { return String(t).replace(/("?(?:password|pwd|secret|token|api[_-]?key)"?\s*[:=]\s*"?)([^\s",;}]{4,})/gi, "$1{{secret}}").replace(/(Bearer\s+)[\w.~+/=-]{12,}/g, "$1{{token}}"); }
function brief(x) { const o = x.spec || {}, r = (e) => (x.runs && x.runs[e] ? { at: x.runs[e].at, score: x.runs[e].score, grade: x.runs[e].grade, n: x.runs[e].n, pass: x.runs[e].pass, p50: x.runs[e].p50, bad: x.runs[e].F.filter((f) => f.sev === 3).length } : null); return { id: o.id, name: o.name, owner: o.owner, method: o.method, uat: o.uat, prod: o.prod, chg: o.chg, upd: x.upd, by: x.by, runs: { uat: r("uat"), prod: r("prod") } }; }
function caseOf(c) {   // only the parts a check may change
  c = c && typeof c === "object" ? c : {}; const o = {}; if (c.set && typeof c.set === "object") { o.set = {}; Object.entries(c.set).slice(0, 20).forEach(([k, v]) => { o.set[tx(k, 200)] = typeof v === "string" ? tx(v, 6000) : v; }); } if (c.drop) o.drop = tx(c.drop, 200); if (c.noAuth) o.noAuth = 1; if (c.badAuth) o.badAuth = 1; if (c.breakIt) o.breakIt = 1; if (c.ctype) o.ctype = tx(c.ctype, 80).replace(/[\r\n]/g, ""); if (/^(GET|POST|PUT|PATCH|DELETE)$/.test(c.method || "")) o.method = c.method; if (c.path && /^\/[\w-]{1,60}$/.test(c.path)) o.path = c.path; if (Array.isArray(c.extra)) o.extra = [s(c.extra[0], 60), tx(c.extra[1], 200)]; return o;
}
