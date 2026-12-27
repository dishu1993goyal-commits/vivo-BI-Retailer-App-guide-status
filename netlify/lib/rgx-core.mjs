// 🤖 vWork Regression Robot — after a China IT release, re-read a "test suite" of the person's saved vWork reports (through the
// 🔄 Data Agent pull queue: the vivo BI helper in Chrome or the BI Admin app reads them with the person's own vWork login) and compare
// each fresh read with the last good snapshot from before the release: report didn't load, columns removed / renamed / added, rows
// gone, totals jumped, a column that became blank, error values (#N/A, null, undefined…), changed formats (dates, IMEI length,
// decimals), a key column that is no longer unique, filters changed. Each report gets Pass / Warn / Fail; the AI writes the bug
// report for China IT (English + 中文). Nothing in vWork is changed.  (📡 Release Radar only spots column / filter changes of pages.)
//
// Storage (u = <app>:<key>):
//   rgx:suite:<u>   [{ id, name, rids:[rid], tolRows, tolTot, at }]
//   rgx:runs:<u>    [{ id, sid, name, label, at, base, pull, st:"wait"|"done", res:[…], sum }]  newest first (25)
import { randomBytes } from "node:crypto";

const J = (s, o) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const s = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n || 200);
const IST = 19800000;
const istDay = (t) => new Date(t + IST).toISOString().slice(0, 10);
const nid = (p) => p + Date.now().toString(36) + randomBytes(3).toString("hex");
const arr = async (store, k) => { const v = await store.get(k); return Array.isArray(v) ? v : []; };
const nv = (x) => { if (x == null || x === "") return null; const n = Number(String(x).replace(/[,₹\s%]/g, "")); return isFinite(n) ? n : null; };
const ERR = /^(#n\/a|#value!?|#ref!?|#div\/0!?|#name\?|null|undefined|nan|infinity|-infinity|error|exception|\[object object\]|n\/a error)$/i;

export function pattern(v) {
  const x = String(v == null ? "" : v).trim();
  if (!x) return "";
  if (/^\d{4}-\d{2}-\d{2}([ t]\d{2}:\d{2}(:\d{2})?)?$/i.test(x)) return x.length > 10 ? "yyyy-mm-dd hh:mm" : "yyyy-mm-dd";
  if (/^\d{1,2}[-/.]\d{1,2}[-/.]\d{4}( \d{1,2}:\d{2}(:\d{2})?)?$/.test(x)) return x.length > 10 ? "dd-mm-yyyy hh:mm" : "dd-mm-yyyy";
  if (/^\d{1,2}[- ][a-z]{3}[- ]\d{2,4}/i.test(x)) return "dd-Mon-yy";
  if (/^\d{15}$/.test(x)) return "15 digits";
  if (/^\d{10}$/.test(x)) return "10 digits";
  if (/^-?\d+$/.test(x)) return "whole number";
  if (/^-?\d+\.\d+$/.test(x)) return "decimal (" + x.split(".")[1].length + ")";
  if (/^-?[\d,]+(\.\d+)?$/.test(x)) return "number with commas";
  if (/^-?\d+(\.\d+)?%$/.test(x)) return "percent";
  return "text";
}
function profile(T) {
  const H = T.head || [], R = (T.rows || []).slice(0, 25000), n = R.length;
  return H.map((h, i) => {
    let fill = 0, err = 0, sum = 0, nums = 0; const pat = {}, seen = new Set(); let dup = 0;
    R.forEach((r) => { const v = r[i]; const x = String(v == null ? "" : v).trim(); if (x) { fill++; const p = pattern(x); pat[p] = (pat[p] || 0) + 1; if (seen.has(x)) dup++; else seen.add(x); } if (ERR.test(x)) err++; const k = nv(v); if (k != null && x) { sum += k; nums++; } });
    const top = Object.entries(pat).sort((a, b) => b[1] - a[1])[0];
    return { h, fill: n ? fill / n : 0, err, sum, num: n && nums > fill * 0.8 && fill > n * 0.5 && !/(^|\s|_)(id|no|code|mobile|imei|phone|pin|year|month)(\s|$|_)/i.test(h), pat: top && fill ? top[0] : "", patShare: top && fill ? top[1] / fill : 0, uniq: fill > 20 && dup === 0, dup };
  });
}
const pct = (a, b) => (b ? Math.round((a - b) / Math.abs(b) * 1000) / 10 : a ? 100 : 0);
const fmt = (x) => (Math.round(x * 100) / 100).toLocaleString("en-IN");

// compare a fresh read (A) with the baseline (B) → { st, checks:[{ sev:"fail"|"warn"|"info", what, detail }] }
export function compareSnaps(A, B, tol) {
  const tR = tol && tol.rows != null ? tol.rows : 30, tT = tol && tol.tot != null ? tol.tot : 30, C = [];
  const add = (sev, what, detail) => C.push({ sev, what, detail });
  if (!A) { add("fail", "Report didn't load", "No fresh read arrived — vWork may have failed to open the page or the Query button / table changed."); return { st: "fail", checks: C }; }
  if (!B) { add("info", "No baseline yet", "This read becomes the baseline for the next release check."); return { st: "info", checks: C }; }
  const ha = A.head || [], hb = B.head || [], gone = hb.filter((h) => !ha.includes(h)), neu = ha.filter((h) => !hb.includes(h)), ren = [];
  gone.slice().forEach((h) => { const i = hb.indexOf(h), cand = ha[i]; if (cand && neu.includes(cand)) { ren.push([h, cand]); gone.splice(gone.indexOf(h), 1); neu.splice(neu.indexOf(cand), 1); } });
  if (gone.length) add("fail", "Columns removed", gone.join(", "));
  if (ren.length) add("fail", "Columns renamed", ren.map((r) => r[0] + " → " + r[1]).join(", "));
  if (neu.length) add("warn", "New columns", neu.join(", "));
  const deep = !!(A.profile && B.profile);   // both read in full → compare every row; otherwise compare like with like (the first 25,000 rows of each)
  const ra = deep ? A.profile.n : (A.rows || []).length, rb = deep ? B.profile.n : (B.rows || []).length;
  if (!ra && rb) add("fail", "No rows any more", "Baseline had " + rb + " rows, the fresh read has none.");
  else if (Math.abs(pct(ra, rb)) > tR) add("warn", "Row count changed " + (ra > rb ? "+" : "") + pct(ra, rb) + "%", rb + " → " + ra + " rows (allowed ±" + tR + "%)");
  if (s(A.filters, 600) !== s(B.filters, 600) && (A.filters || B.filters)) add("info", "Filters changed", s(B.filters, 160) + " → " + s(A.filters, 160));
  const PA = deep ? A.profile.cols : profile(A), PB = deep ? B.profile.cols : profile(B), map = {}; PB.forEach((p) => { map[p.h] = p; }); ren.forEach((r) => { const p = PB.find((x) => x.h === r[0]); if (p) map[r[1]] = p; });
  PA.forEach((a) => {
    const b = map[a.h]; if (!b) return;
    if (b.fill > 0.5 && a.fill < 0.05 && ra) add("fail", "Column became blank", a.h + ": " + Math.round(b.fill * 100) + "% filled → " + Math.round(a.fill * 100) + "%");
    else if (b.fill - a.fill > 0.3 && ra) add("warn", "Column much emptier", a.h + ": " + Math.round(b.fill * 100) + "% → " + Math.round(a.fill * 100) + "% filled");
    if (a.err > Math.max(2, b.err * 2) && a.err > (ra || 1) * 0.01) add("fail", "Error values", a.h + ": " + a.err + " cells like #N/A / null / undefined (baseline " + b.err + ")");
    if (b.pat && a.pat && b.pat !== a.pat && b.patShare > 0.8 && a.patShare > 0.5) add(/digits/.test(b.pat) || /yyyy|dd-/.test(b.pat) ? "fail" : "warn", "Format changed", a.h + ": " + b.pat + " → " + a.pat);
    if (b.uniq && a.dup > 0) add("fail", "Duplicates in a unique column", a.h + ": " + a.dup + " repeated values (baseline had none)");
    if (b.num && a.num) { const d = pct(a.sum, b.sum); if (Math.abs(d) > tT) add("warn", "Total of " + a.h + " changed " + (d > 0 ? "+" : "") + d + "%", fmt(b.sum) + " → " + fmt(a.sum) + " (allowed ±" + tT + "%)"); }
  });
  const st = C.some((c) => c.sev === "fail") ? "fail" : C.some((c) => c.sev === "warn") ? "warn" : "pass";
  if (st === "pass") add("info", "Same as before", ra + " rows · " + ha.length + " columns · formats, totals and keys match the baseline");
  return { st, checks: C.slice(0, 40) };
}

async function snapIdx(store, u, rid) { return (await store.get(`vai:snapi:${u}:${rid}`)) || []; }
async function snap(store, u, rid, d) { const x = d ? await store.get(`vai:snap:${u}:${rid}:${d}`) : null; return x ? Object.assign({ day: d }, x) : null; }

// 📌 screens recorded for ⏱ AI Watch (e.g. vChat → Workplace → Reports): the phone reads them in the watch hours; each read is a snapshot
const isScreen = (url) => /^screen:/.test(String(url || ""));
async function screenReads(store, u, url, maxDays) {
  const want = String(url).slice(7), days = ((await store.get("vaiw:days:" + u)) || []).slice(0, maxDays || 14), out = [];
  for (const d of days) { const doc = await store.get("vaiw:d:" + u + ":" + d); ((doc && doc.items) || []).forEach((x) => { if (x.kind === "screen" && (s(x.pkg, 80) + "|" + s(x.title, 120)) === want && x.text) out.push({ at: x.t, day: d, text: String(x.text) }); }); }
  return out.sort((p, q) => q.at - p.at);
}
// screen text → a small table [Item, Value] of the numbers it shows ("Sales  1,234" or "Sales" then "1,234" on the next line)
export function screenTable(text) {
  const L = String(text || "").split(/\n+/).map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean), rows = [], numRx = /^(₹\s?)?-?[\d,]+(\.\d+)?\s?(%|l|cr|k)?$/i;
  for (let i = 0; i < L.length; i++) {
    const m = L[i].match(/^(.{2,60}?)[\s:：=\-]+((?:₹\s?)?-?[\d,]+(?:\.\d+)?\s?(?:%|L|Cr|K)?)$/i);
    if (m && !numRx.test(m[1])) rows.push([m[1].trim(), m[2].replace(/\s/g, "")]);
    else if (numRx.test(L[i]) && i > 0 && !numRx.test(L[i - 1]) && L[i - 1].length <= 60) rows.push([L[i - 1], L[i].replace(/\s/g, "")]);
  }
  const seen = {}; return { head: ["Item", "Value"], rows: rows.filter((r) => { const k = r[0].toLowerCase(); if (seen[k]) { seen[k]++; r[0] = r[0] + " (" + seen[k] + ")"; } else seen[k] = 1; return true; }).slice(0, 400), lines: L.length };
}
function compareScreens(A, B, tol) {
  const tT = tol && tol.tot != null ? tol.tot : 30, C = [], add = (sev, what, detail) => C.push({ sev, what, detail });
  if (!A) { add("fail", "Screen not read", "AI Watch hasn't read this screen yet — tap 🔄 Read now in ✨ vWork AI → AI Watch, or wait for the watch hours."); return { st: "fail", checks: C }; }
  if (!B) { add("info", "No baseline yet", "This read becomes the baseline for the next check."); return { st: "info", checks: C }; }
  const TA = screenTable(A.text), TB = screenTable(B.text), mb = {}; TB.rows.forEach((r) => { mb[r[0]] = r[1]; });
  if (TA.lines < TB.lines * 0.5) add("fail", "Screen much shorter", TB.lines + " → " + TA.lines + " lines — the screen may not have loaded or the layout changed.");
  const gone = TB.rows.filter((r) => !TA.rows.some((x) => x[0] === r[0])).map((r) => r[0]), neu = TA.rows.filter((r) => mb[r[0]] == null).map((r) => r[0]);
  if (gone.length) add("warn", "Items missing", gone.slice(0, 12).join(", "));
  if (neu.length) add("info", "New items", neu.slice(0, 12).join(", "));
  const big = []; TA.rows.forEach((r) => { if (mb[r[0]] == null) return; const a = nv(r[1]), b0 = nv(mb[r[0]]); if (a == null || b0 == null) return; const p = pct(a, b0); if (Math.abs(p) > tT) big.push(r[0] + " " + mb[r[0]] + " → " + r[1] + " (" + (p > 0 ? "+" : "") + p + "%)"); });
  if (big.length) add("warn", "Numbers changed beyond ±" + tT + "%", big.slice(0, 10).join("; "));
  if (!C.length) add("info", "Same as before", TA.rows.length + " numbers on the screen match the baseline within ±" + tT + "%");
  return { st: C.some((x) => x.sev === "fail") ? "fail" : C.some((x) => x.sev === "warn") ? "warn" : "pass", checks: C };
}
async function evaluate(ctx, u, run, suite) {
  const { store } = ctx, P = await arr(store, "dag:pull:" + u), pull = run.pull ? P.find((x) => x.id === run.pull) : null, runDay = istDay(run.at), res = [];
  const reps = await arr(store, "vai:rep:" + u);
  for (const rid of run.rids) {
    const rep = reps.find((r) => r.rid === rid) || { rid, name: "(removed report)" };
    if (isScreen(rep.url)) {
      const R = await screenReads(store, u, rep.url), A = R[0] || null, B = A ? (R.find((x) => x.day < A.day) || R[1] || null) : null, c = compareScreens(A, B, { tot: suite ? suite.tolTot : 30 });
      res.push({ rid, name: rep.name, st: c.st, checks: c.checks, aDay: A ? A.day : "", bDay: B ? B.day : "", aAt: A ? A.at : 0, bAt: B ? B.at : 0, screen: true, rows: A ? screenTable(A.text).rows.length : 0 });
      continue;
    }
    const idx = await snapIdx(store, u, rid);
    let A = null, waiting = false, failed = false;
    if (run.pull) {
      if (pull && pull.got && pull.got[rid] != null) A = await snap(store, u, rid, idx[0]);
      else if (pull && (pull.fail || []).includes(rep.name)) failed = true;
      else if (!pull || pull.st === "old") failed = true;
      else waiting = true;
      if (A && A.at < run.at) A = null;
    } else A = await snap(store, u, rid, idx[0]);
    const bDay = run.base && run.base !== "auto" ? idx.find((d) => d <= run.base) : idx.find((d) => d < (A ? A.day : runDay)) || (run.pull ? null : idx[1]);
    let B = bDay && (!A || bDay !== A.day) ? await snap(store, u, rid, bDay) : null;
    let bPrev = false; if (!B && A && (!run.base || run.base === "auto")) { const pv = await store.get(`vai:snapprev:${u}:${rid}`); if (pv && pv.at < A.at && pv.head) { B = pv; bPrev = true; } }   // only one day of reads: the earlier read of the same day is the baseline
    if (waiting) { res.push({ rid, name: rep.name, st: "wait", checks: [{ sev: "info", what: "Waiting for the fresh read", detail: "Chrome with the vivo BI helper or the BI Admin app reads it with your vWork login." }] }); continue; }
    const c = failed ? { st: "fail", checks: [{ sev: "fail", what: "Report didn't load", detail: (pull && pull.why && pull.why[rep.name]) ? "Why: " + pull.why[rep.name] + "." : "The helper / app couldn't read it after the release (page, login, Query button or table changed)." }] } : compareSnaps(A, B, { rows: suite ? suite.tolRows : 30, tot: suite ? suite.tolTot : 30 });
    res.push({ rid, name: rep.name, st: c.st, checks: c.checks, aDay: A ? A.day : "", bDay: B ? B.day : "", bPrev, aAt: A ? A.at || 0 : 0, bAt: B ? B.at || 0 : 0, rows: A ? (A.profile ? A.profile.n : (A.rows || []).length) : 0, secs: A && A.secs ? A.secs : 0, deep: !!(A && A.profile) });
  }
  const sum = { pass: 0, warn: 0, fail: 0, wait: 0, info: 0 }; res.forEach((r) => { sum[r.st] = (sum[r.st] || 0) + 1; });
  return { res, sum, st: sum.wait ? "wait" : "done" };
}

export async function rgxAction(b, ctx) {
  const { store, t, app, key } = ctx, u = app + ":" + key, a = b.action;
  const suites = async () => arr(store, "rgx:suite:" + u), runs = async () => arr(store, "rgx:runs:" + u);
  if (a === "rgx-get") {
    const reps = (await arr(store, "vai:rep:" + u)).map((r) => ({ rid: r.rid, name: r.name, url: s(r.url, 300), crumbs: s(r.crumbs, 80), last: r.last || 0, lastRows: r.lastRows || 0 }));
    for (const r of reps) r.days = (await snapIdx(store, u, r.rid)).slice(0, 15);
    // every vWork page the BI knows that isn't saved yet: your vWork menu (helper 2.10 reads it), pages you read with ✨, pages the team's helpers have seen
    const have = new Set((await arr(store, "vai:rep:" + u)).map((r) => r.url)), C = [], seenU = new Set();
    const put = (url, name, group, src) => { url = s(url, 600); if (!url || have.has(url) || seenU.has(url) || !/^https:\/\/([a-z0-9-]+\.)*vivo\.(xyz|com|in|com\.cn)\//i.test(url)) return; seenU.add(url); C.push({ url, name: s(name, 80) || "vWork page", group: s(group, 60), src }); };
    (((await store.get("vai:menu:" + u)) || {}).items || []).forEach((x) => put(x.url, x.name, x.group, "menu"));
    (await arr(store, "vai:h:" + u)).slice(0, 200).forEach((h) => put(h.url, h.title, "", "mine"));
    try { for (const k of ((await store.list("bot:r:" + u + ":")) || []).slice(0, 60)) { const x = await store.get(k); if (x && x.url) put(x.url, x.name, "Portal task recorder", "rec"); } } catch (e) { }
    try {   // 📌 screens recorded for ⏱ AI Watch
      const days = ((await store.get("vaiw:days:" + u)) || []).slice(0, 14), seenS = new Set();
      for (const d of days) { const doc = await store.get("vaiw:d:" + u + ":" + d); ((doc && doc.items) || []).forEach((x) => { if (x.kind !== "screen" || !x.text) return; const url = "screen:" + s(x.pkg, 80) + "|" + s(x.title, 120); if (seenS.has(url) || have.has(url)) return; seenS.add(url); C.push({ url, name: s(x.title, 80) || s(x.app, 40) || "Recorded screen", group: s(x.app, 60), src: "screen" }); }); }
    } catch (e) { }
    try { Object.values(((await store.get("rad:cat")) || {}).pages || {}).slice(0, 400).forEach((pg) => put(pg.url, pg.title, String(pg.crumbs || "").split(/\s*[›>\/]\s*/).slice(0, -1).pop() || "", "team")); } catch (e) { }
    return J(200, { ok: true, reps, cands: C.slice(0, 600), suites: await suites(), runs: (await runs()).map((r) => ({ id: r.id, sid: r.sid, name: r.name, label: r.label, at: r.at, st: r.st, sum: r.sum, base: r.base, fresh: !!r.pull })) });
  }
  if (a === "rgx-suite-save") {
    const S = await suites(), x = b.suite || {}, rids = (Array.isArray(x.rids) ? x.rids : []).map((r) => s(r, 40)).filter(Boolean).slice(0, 40);
    if (!rids.length) return J(400, { ok: false, error: "Pick at least one saved report." });
    const o = { id: s(x.id, 30) || nid("s"), name: s(x.name, 60) || "Release check", rids, tolRows: Math.max(1, Math.min(500, +x.tolRows || 30)), tolTot: Math.max(1, Math.min(500, +x.tolTot || 30)), at: t };
    const i = S.findIndex((y) => y.id === o.id); if (i >= 0) S[i] = o; else { if (S.length >= 20) return J(400, { ok: false, error: "20 suites is the limit." }); S.push(o); }
    await store.set("rgx:suite:" + u, S); return J(200, { ok: true, suites: S });
  }
  if (a === "rgx-add") {   // add vWork pages to the saved reports (not read by the morning Autopilot: auto false)
    const L = await arr(store, "vai:rep:" + u), add = (Array.isArray(b.items) ? b.items : []).slice(0, 40), out = [];
    for (const x of add) {
      const url = s(x && x.url, 600); if (!/^https:\/\/([a-z0-9-]+\.)*vivo\.(xyz|com|in|com\.cn)\//i.test(url) && !isScreen(url)) continue;
      let r = L.find((y) => y.url === url);
      if (!r) { if (L.length >= 80) return J(400, { ok: false, error: "80 saved vWork reports is the limit — remove some in ✨ vWork AI → Autopilot first." }); r = { rid: nid("r"), at: t, auto: false, name: s(x.name, 80) || "vWork page", url, crumbs: s(x.group, 200), by: "robot" }; L.push(r); }
      out.push(r.rid);
    }
    await store.set("vai:rep:" + u, L); return J(200, { ok: true, rids: out });
  }
  if (a === "rgx-suite-del") { const S = (await suites()).filter((x) => x.id !== b.id); await store.set("rgx:suite:" + u, S); return J(200, { ok: true, suites: S }); }
  if (a === "rgx-run") {
    const S = await suites(), su = S.find((x) => x.id === b.id); if (!su) return J(404, { ok: false, error: "Suite not found." });
    const reps = await arr(store, "vai:rep:" + u), R = su.rids.map((rid) => reps.find((r) => r.rid === rid)).filter(Boolean);
    if (!R.length) return J(400, { ok: false, error: "The reports of this suite are no longer saved." });
    const base = /^\d{4}-\d{2}-\d{2}$/.test(String(b.base || "")) ? b.base : "auto";
    const run = { id: nid("r"), sid: su.id, name: su.name, label: s(b.label, 80), at: t, base, rids: R.map((r) => r.rid), pull: "", st: "wait", res: [], sum: null };
    if (b.fresh !== false && R.some((r) => !isScreen(r.url))) {   // fresh read through the 🔄 Data Agent queue (helper 2.10+ asks every minute; the BI Admin app reads on open)
      try { const { may } = await import("./agents-core.mjs"); const ok = await may(store, "data", "pull", R.length); if (!ok.ok) return J(200, { ok: false, error: ok.why }); } catch (e) { }
      const P = await arr(store, "dag:pull:" + u), job = { id: nid("p"), reps: R.filter((r) => !isScreen(r.url)).map((r) => ({ rid: r.rid, name: r.name, url: r.url, deep: 1 })), q: "", at: t, st: "wait", got: {}, fail: [], taken: 0, by: "regression" };
      P.unshift(job); await store.set("dag:pull:" + u, P.slice(0, 30)); run.pull = job.id;
    } else { const e = await evaluate(ctx, u, run, su); Object.assign(run, e); }
    const RN = await runs(); RN.unshift(run); await store.set("rgx:runs:" + u, RN.slice(0, 25));
    return J(200, { ok: true, run: { id: run.id, st: run.st }, open: run.pull ? "portalbot-ai.html#pull=" + run.pull : "" });
  }
  if (a === "rgx-result") {
    const RN = await runs(), run = RN.find((x) => x.id === b.id); if (!run) return J(404, { ok: false, error: "Run not found." });
    if (run.st === "wait" || b.again) { const su = (await suites()).find((x) => x.id === run.sid); const e = await evaluate(ctx, u, run, su); Object.assign(run, e); delete run.sumAi; await store.set("rgx:runs:" + u, RN); }
    return J(200, { ok: true, run });
  }
  if (a === "rgx-del") { const RN = (await runs()).filter((x) => x.id !== b.id); await store.set("rgx:runs:" + u, RN); return J(200, { ok: true }); }
  // 📊 dashboard data for one report of a run: both reads' column profiles (every row when read deep) + a row sample for charts
  if (a === "rgx-data") {
    const run = (await runs()).find((x) => x.id === b.id), r = run && (run.res || []).find((x) => x.rid === b.rid); if (!r) return J(404, { ok: false, error: "Not found." });
    if (r.screen) {
      const rep = (await arr(store, "vai:rep:" + u)).find((x) => x.rid === r.rid), R = rep ? await screenReads(store, u, rep.url) : [], fa = R.find((x) => x.at === r.aAt), fb = R.find((x) => x.at === r.bAt);
      const sp = (x) => { if (!x) return null; const T = screenTable(x.text); return { day: x.day, at: x.at, head: T.head, rows: T.rows, n: T.rows.length, total: "", filters: "", how: "📌 screen read by AI Watch", secs: 0, prof: profile(T), deep: false, text: x.text.slice(0, 6000) }; };
      return J(200, { ok: true, name: r.name, st: r.st, checks: r.checks, a: sp(fa), b: sp(fb), screen: true });
    }
    const A = r.aDay ? await snap(store, u, r.rid, r.aDay) : null;
    const B = r.bPrev ? await store.get(`vai:snapprev:${u}:${r.rid}`) : r.bDay ? await snap(store, u, r.rid, r.bDay) : null;
    const pack = (S) => S ? { day: S.day || "", at: S.at || 0, head: S.head || [], rows: (S.rows || []).slice(0, 3000), n: S.profile ? S.profile.n : (S.rows || []).length, total: S.total || "", filters: S.filters || "", how: S.how || "", secs: S.secs || 0, prof: S.profile ? S.profile.cols : profile(S), deep: !!S.profile } : null;
    return J(200, { ok: true, name: r.name, st: r.st, checks: r.checks, a: pack(A), b: pack(B) });
  }
  // ✨ short + detailed summary of a whole run (what changed, what broke, what to watch) for the BI team
  if (a === "rgx-sum") {
    const { askAI, env, aiFetch } = ctx; if (!askAI) return J(500, { ok: false, error: "AI not available" });
    const RN = await runs(), run = RN.find((x) => x.id === b.id); if (!run || !(run.res || []).length) return J(404, { ok: false, error: "Run not found." });
    if (run.sumAi && !b.again) return J(200, { ok: true, sum: run.sumAi });
    const lines = [];
    for (const r of run.res.slice(0, 40)) {
      if (r.screen) { lines.push("SCREEN " + r.name + " — " + String(r.st).toUpperCase() + "\nChecks: " + (r.checks || []).map((c) => c.sev + " " + c.what + (c.detail ? ": " + c.detail : "")).join(" | ")); continue; }
      const A = r.aDay ? await snap(store, u, r.rid, r.aDay) : null, B = r.bPrev ? await store.get(`vai:snapprev:${u}:${r.rid}`) : r.bDay ? await snap(store, u, r.rid, r.bDay) : null;
      const deep = !!(A && A.profile && B && B.profile), PA = A ? (deep ? A.profile.cols : profile(A)) : [], PB = B ? (deep ? B.profile.cols : profile(B)) : [];
      const na = A ? (deep ? A.profile.n : (A.rows || []).length) : 0, nb = B ? (deep ? B.profile.n : (B.rows || []).length) : 0;
      const tot = PA.filter((c) => c.num).slice(0, 8).map((c) => { const o = PB.find((x) => x.h === c.h); return c.h + " " + fmt(c.sum) + (o ? " (was " + fmt(o.sum) + ", " + pct(c.sum, o.sum) + "%)" : ""); });
      lines.push("REPORT " + r.name + " — " + String(r.st).toUpperCase() + (A ? " · rows " + na + (B ? " (was " + nb + ")" : "") : " · not read") + (tot.length ? "\nTotals: " + tot.join("; ") : "") + "\nChecks: " + (r.checks || []).map((c) => c.sev + " " + c.what + (c.detail ? ": " + c.detail : "")).join(" | "));
    }
    const sys = "You are a senior BI analyst at vivo India. vWork (vivo's DMS) reports were read again after a vWork release and compared with the previous read. Write for the BI team lead. Use only facts and numbers given; never invent. Reply ONLY with JSON: {\"short\":\"3 short lines: overall verdict, the biggest problems, the biggest data changes\",\"detail\":\"markdown: ## Verdict, ## Broken (each report: what broke, likely cause, who to tell), ## Data changes (key totals and row counts with %), ## Watch next, ## Next steps\"}";
    const q = await askAI(env, "Summarise this vWork regression check. Release: " + (run.label || "(not given)") + ", checked " + istDay(run.at) + ".", lines.join("\n\n").slice(0, 14000), [], aiFetch, { system: sys, label: "CHECK RESULTS", ctxMax: 15000, maxTokens: 2000, task: "think", budgetMs: 25000 });
    if (!q || !q.ok) return J(200, { ok: false, error: q && q.notConfigured ? "AI is not set up yet" : "AI busy — try again" });
    let j = null; try { const x = String(q.text).replace(/```(json)?/g, ""); j = JSON.parse(x.slice(x.indexOf("{"), x.lastIndexOf("}") + 1)); } catch (e) { }
    const sum = j && j.short ? { short: String(j.short).slice(0, 800), detail: String(j.detail || "").slice(0, 8000), at: t } : { short: String(q.text).slice(0, 400), detail: String(q.text).slice(0, 8000), at: t };
    run.sumAi = sum; await store.set("rgx:runs:" + u, RN);
    return J(200, { ok: true, sum });
  }
  if (a === "rgx-ai") {
    const { askAI, env, aiFetch } = ctx; if (!askAI) return J(500, { ok: false, error: "AI not available" });
    const run = (await runs()).find((x) => x.id === b.id); if (!run || !run.res.length) return J(404, { ok: false, error: "Run not found." });
    const brief = run.res.filter((r) => r.st === "fail" || r.st === "warn").map((r) => "REPORT: " + r.name + " [" + r.st.toUpperCase() + "] baseline " + (r.bDay || "-") + " vs " + (r.aDay || "-") + "\n" + r.checks.filter((c) => c.sev !== "info").map((c) => "- " + c.sev + ": " + c.what + " — " + c.detail).join("\n")).join("\n\n");
    if (!brief) return J(200, { ok: true, text: "Every report passed — nothing to report to China IT." });
    const sys = "You write bug reports for vivo China IT (the vWork DMS team) on behalf of the vivo India Business Innovation team. vWork reports were checked after an IT release against the last good snapshot. Write: a title line; release / date; for each failing report: what is broken, expected vs actual, business impact for state teams (one line), priority P1/P2/P3. Then the same report in Simplified Chinese (中文). Be exact, short, no greetings, use only the facts given.";
    const r = await askAI(env, "Write the bug report for China IT. Release label: " + (run.label || "(not given)") + ", checked " + istDay(run.at) + ".", brief.slice(0, 12000), [], aiFetch, { system: sys, label: "REGRESSION RESULTS", ctxMax: 13000, maxTokens: 2200, task: "think", budgetMs: 25000 });
    return J(200, r && r.ok ? { ok: true, text: r.text } : { ok: false, error: r && r.notConfigured ? "AI is not set up yet" : "AI busy — try again" });
  }
  return J(400, { ok: false, error: "Unknown action" });
}
