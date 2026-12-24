// 🧠 Logic builder (HO) — change requests for vivo's affordability APIs: scenario in plain words → exact rules → tests → developer pack → rule feed.
// The rules and the checks are plain code (apilogic.mjs, the same file the screens use). The AI only reads the scenario and writes the reason / translation;
// everything it returns is cleaned by code, and the answers to the open questions change the rule itself.
//   alogic:idx   [{ id, no, kind, title, titleZh, status, ver, n, apis, at, upd, by, pub }]
//   alogic:<id>  the whole logic (rules, answers, tests, history)
//   alogfeed     { key, secret, ver, upd, on }   feed for vivo's rule kit: only published logics, signed (HMAC-SHA256)
import { createHmac, randomBytes } from "node:crypto";
import { APILOGIC as L } from "./apilogic.mjs";
import { LOGICCODE as C } from "./logiccode.mjs";
const J = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const s = (v, n) => String(v == null ? "" : v).trim().slice(0, n || 200);
const KIND = (k) => (k === "soap" ? "soap" : "json"), STAT = ["draft", "tested", "sent", "uat", "verified", "live", "closed"];

export function cleanSet(x, kind) {
  const k = KIND(kind || x.kind), o = L.newSet(k, { id: s(x.id, 30).replace(/[^a-z0-9]/gi, ""), no: s(x.no, 20), title: s(x.title, 180), titleZh: s(x.titleZh, 180), text: String(x.text || "").slice(0, 6000), status: STAT.includes(x.status) ? x.status : "draft", ver: Math.max(1, Math.floor(+x.ver) || 1) });
  o.rules = (Array.isArray(x.rules) ? x.rules : []).slice(0, 12).map((r, i) => L.cleanRule(r, k, i)); const seen = {}; o.rules.forEach((r, i) => { if (!/^R\d+$/.test(r.id) || seen[r.id]) r.id = "R" + (i + 1); while (seen[r.id]) r.id = "R" + (+r.id.slice(1) + 1); seen[r.id] = 1; });
  o.cfg = { actDays: x.cfg && x.cfg.actDays !== "" && +x.cfg.actDays >= 0 && x.cfg.actDays != null ? Math.min(3650, +x.cfg.actDays) : "" };
  const T = (v, n) => String(v || "").slice(0, n); o.need = { by: T(x.need && x.need.by, 80), date: L.ms(x.need && x.need.date) == null ? "" : s(x.need.date, 10), prio: ["High", "Medium", "Low"].includes(x.need && x.need.prio) ? x.need.prio : "High", owner: T(x.need && x.need.owner, 80) };
  if (x.doc && typeof x.doc === "object") o.doc = { why: T(x.doc.why, 900), whyZh: T(x.doc.whyZh, 900), back: T(x.doc.back, 1400), textZh: T(x.doc.textZh, 3000), h: s(x.doc.h, 20) };
  for (const f of ["pk", "prev"]) if (x[f] && Array.isArray(x[f].rules) && +x[f].ver > 0) o[f] = { ver: Math.floor(+x[f].ver), at: Math.floor(+x[f].at) || 0, rules: x[f].rules.slice(0, 12).map((r, i) => L.cleanRule(r, k, i)) };   // rules of the last pack (and the one before): the next version tells what changed
  if (x.chk && typeof x.chk === "object") o.chk = { ok: !!x.chk.ok, diff: (Array.isArray(x.chk.diff) ? x.chk.diff : []).slice(0, 6).map((d) => T(d, 300)), h: s(x.chk.h, 20), model: s(x.chk.model, 60) };
  o.tests = (Array.isArray(x.tests) ? x.tests : []).slice(0, 12).map((t) => ({ at: Math.floor(+t.at) || 0, by: s(t.by, 60), env: s(t.env, 10), what: s(t.what, 20), n: Math.floor(+t.n) || 0, ok: Math.floor(+t.ok) || 0, h: s(t.h, 20), rows: (Array.isArray(t.rows) ? t.rows : []).slice(0, 60).map((r) => (Array.isArray(r) ? r : []).slice(0, 12).map((c) => s(c, 200))) }));
  if (x.tt) o.tt = 1; if (x.how === "ai" || x.how === "code") o.how = x.how; if (Array.isArray(x.unsure) && x.unsure.length) o.unsure = x.unsure.slice(0, 6).map((u) => T(u, 300));
  if (x.uat && typeof x.uat === "object") { const u = {}; for (const id of Object.keys(x.uat).filter((c) => /^TC-\d{1,3}$/.test(c)).slice(0, 80)) { const m = x.uat[id] || {}, im = s(m.imei, 20).replace(/\D/g, ""); if (!im) continue; u[id] = { imei: im.slice(0, 15), h: s(m.h, 20) }; if (m.a && typeof m.a === "object") { u[id].ok = !!m.ok; u[id].a = { ok: !!m.a.ok, net: m.a.net ? 1 : 0, code: T(m.a.code, 20), errorCode: T(m.a.errorCode, 80), message: T(m.a.message, 300) }; } } if (Object.keys(u).length) o.uat = u; }
  o.hist = (Array.isArray(x.hist) ? x.hist : []).slice(-40).map((h) => ({ at: Math.floor(+h.at) || 0, by: s(h.by, 60), t: s(h.t, 200) }));
  return o;
}
const FACT_LIST = () => L.FACTS.map((f) => `- ${f.id} (${{ b: "yes/no", n: "number", s: "text", d: "date", e: "one of " + (f.o || []).map((o) => o[0] + "=" + o[1]).join(", ") }[f.t]}${f.u ? ", in " + f.u[0] : ""}): ${f.en}${f.y ? " — true: " + f.y[0] + "; false: " + f.n[0] : ""}`).join("\n");
const API_LIST = (k) => L.apisOf(k).map((a) => { const A = L.APIS[a]; return `- ${a} (${A.en}; ${A.d === "q" ? "only looks" : A.d === "b" ? "validates and BLOCKS the IMEI" : "RELEASES / unblocks the IMEI"}): present checks in order: ${A.c.filter((c) => !L.AUTH[c]).join(", ")}`; }).join("\n");
const CHECK_LIST = (k) => Object.keys(L.CHECKS).filter((c) => (k === "soap") === (c.slice(0, 2) === "S_")).map((c) => `- ${c}: ${L.CHECKS[c].en}${L.CHECKS[c].msg ? ' — vivo answers "' + L.CHECKS[c].msg + '"' : ""}`).join("\n");
const RULE_SYS = (k) => `You turn a business scenario from vivo India's BI team into exact rules for vivo's ${k === "soap" ? "OLD SOAP IMEI APIs (ImeiService.asmx)" : "NEW JSON EMI Business APIs (retail-emi/business)"}. The rules are used for testing and are handed to vivo's developers in China, so they must say exactly what the text says — nothing more, nothing less.
Reply ONLY with JSON:
{"title":"short English title, max 80 characters","titleZh":"同样内容的中文标题","rules":[RULE],"unsure":["short question about something the text leaves open that the fields below can't hold"]}
RULE = {"name":"what this rule does","apis":["API ids"],"partners":{"mode":"all|only|except","list":["partner names as typed"]},"states":{"mode":"all|only|except","list":[]},"models":{"mode":"all|only|except","list":[]},"from":"YYYY-MM-DD or empty","to":"YYYY-MM-DD or empty","when":[[COND,COND],[COND]],"then":ACTION,"days":"cal","unknown":"ignore","old":"all","prio":100}
when: outer list = OR, inner list = AND. COND = {"f":"fact id","op":"operator","v":value,"v2":"only for between"}
Operators: yes/no facts: is (v true/false). number: > >= < <= = != between. text and one-of: in, notin, contains, starts (v = list). date: after, before. Every type except yes/no: empty, filled (no v).
ACTION is one of:
{"do":"skip","checks":["check ids"]} = these requests must now PASS although a present check refuses them: list every present check that refuses them BECAUSE OF THIS CONDITION, no other
{"do":"reject","at":"after",${k === "soap" ? '"status":"0 for check / block APIs, 2 for unblock APIs","msg":"English error message"' : '"code":"ERROR_CODE","msg":"English message for the log","pmsg":"short text the partner shows"'}} = these requests must now FAIL (at "before" only if the text says the new error comes first)
{"do":"pass"} = answer success at once and change nothing (e.g. the same partner sends the same request again)
{"do":"message","on":"check id","msg":"new text"${k === "soap" ? "" : ',"pmsg":"new text for the partner"'}} = only the wording of an error changes
RULES FOR YOU:
- One RULE per separate requirement; the same requirement for several APIs = one rule with several apis.
- Use only ids from the lists. Never invent a condition, partner, state, model, date or limit that the text doesn't have. Text may be English, Hindi or Hinglish, with typing mistakes.
- "after 7 days of activation it must fail" = daysAct > 7. "within 7 days" = daysAct <= 7. "older than / more than N days" = > N. A week = 7 days, a month = 30 days unless the text says otherwise.
- "no sales upload / not uploaded / not in stock / not sold in" = uploaded is false. "not activated" = activated is false.
- "query" = the API that only looks; "process / block / EMI validation" = the API that blocks; "release / unblock / unbind" = the API that releases. "all APIs" of the instalment business = query + process + release where the rule makes sense.
- Use a present error code whose meaning fits; otherwise invent a clear UPPER_SNAKE_CASE code.
- If the text can't be turned into rules, return "rules":[] and say why in "unsure".
APIS:
${API_LIST(k)}
FACTS:
${FACT_LIST()}
PRESENT CHECKS:
${CHECK_LIST(k)}
EXAMPLE text: "IMEIs without sales upload must pass in query and process. Release must fail 7 days after activation."
EXAMPLE answer: ${k === "soap" ? `{"title":"Allow IMEIs without sales upload; stop release 7 days after activation","titleZh":"允许未做销售上传的 IMEI；激活 7 天后禁止解锁","rules":[{"name":"No sales upload: allow","apis":["GetIMEIInfoWithNoBlock_NEW","GetIMEIInfo_NEW"],"when":[[{"f":"uploaded","op":"is","v":false}]],"then":{"do":"skip","checks":["S_BADDEALER"]}},{"name":"Release fails 7 days after activation","apis":["UpdateImeiInfo"],"when":[[{"f":"daysAct","op":">","v":7}]],"then":{"do":"reject","at":"after","status":"2","msg":"Exceeded the activation time which can be processed"}}],"unsure":[]}` : `{"title":"Allow IMEIs without sales upload; stop release 7 days after activation","titleZh":"允许未做销售上传的 IMEI；激活 7 天后禁止解绑","rules":[{"name":"No sales upload: allow","apis":["queryInstallment","processInstallment"],"when":[[{"f":"uploaded","op":"is","v":false}]],"then":{"do":"skip","checks":["IMEI_NOT_BELONG_DEALER","CHOOSE_STORE_RETAILER_DIFFERENT_IMEI_RETAILER","IMEI_NOT_IN_RETAIL_OR_STORE"]}},{"name":"Release fails 7 days after activation","apis":["releaseInstallment"],"when":[[{"f":"daysAct","op":">","v":7}]],"then":{"do":"reject","at":"after","code":"ACTIVATION_TIME_EXPIRED","msg":"Exceeded the activation time which can be processed","pmsg":"This handset is no longer eligible for this Business."}}],"unsure":[]}`}`;
const CHECK_SYS = `You are the second pair of eyes for a change request to vivo's APIs. You get the SCENARIO as the business user typed it and the RULES a tool made from it (in plain English, with test results). Decide whether the rules do exactly what the scenario says.
Reply ONLY with JSON {"ok":true|false,"diff":["each real difference in one short sentence: what the scenario says and what the rule does instead"]}.
Real differences: a requirement of the text that no rule covers; a rule or condition the text doesn't ask for; wrong API, wrong direction (pass / fail), wrong number of days or amount, wrong partner scope. NOT differences: the choice of error code, wording, which present checks are skipped to make it work, how days are counted, or details marked as the user's own decisions. If everything matches: {"ok":true,"diff":[]}.`;
const DOC_SYS = `You write two short texts for a change request that vivo India's BI team sends to vivo's IT developers in China. You get the user's scenario and the final rules. Reply ONLY with JSON:
{"titleZh":"the TITLE in simplified Chinese","why":"1-2 plain English sentences: the business reason / problem behind this change, only from the scenario — no invented numbers, names or facts","whyZh":"the same in simplified Chinese as a developer would write it","textZh":"faithful simplified-Chinese translation of the user's scenario text (keep API names, error codes, IMEI, partner names in English)","back":"your literal English translation of whyZh and textZh together, so the user can check the Chinese"}
No markdown, no new requirement, nothing that isn't in the scenario or the rules.`;
const parseJ = (t) => { t = String(t || "").replace(/```(json)?/g, ""); try { return JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1)); } catch (e) { return null; } };
const sayAll = (set) => set.rules.map((r) => L.say(r, set.kind, "en") + (r.days === "h24" ? " Days = exact 24-hour periods." : "") + (Object.keys(r.ans || {}).length ? " (the user decided: " + Object.keys(r.ans).map((q) => { const Q = L.questions(r, set.kind).find((x) => x.id === q); return Q ? Q.en + " " + ((Q.o.find((o) => o[0] === Q.v) || [])[1] || Q.v) : ""; }).filter(Boolean).join("; ") + ")" : "")).join("\n");

const showF = (F) => (F && F.key ? { on: 1, ver: F.ver || 0, upd: F.upd || 0, seen: F.seen || 0, made: F.made || 0 } : null);
export async function alogAction(b, ctx) {
  const { store, t, app, rec, env, askAI, aiFetch } = ctx;
  if (app !== "admin") return J(403, { ok: false, error: "The logic builder is for HO admins only." });
  const by = (rec && (rec.fullName || rec.username)) || "", idx = async () => (await store.get("alogic:idx")) || [], a = b.action;
  const row = (x) => ({ id: x.id, no: x.no, kind: x.kind, title: x.title, titleZh: x.titleZh || "", status: x.status, ver: x.ver, n: x.rules.length, apis: [...new Set(x.rules.flatMap((r) => r.apis))].slice(0, 12), at: x.at, upd: x.upd, by: x.by || "", pub: !!x.pub });
  if (a === "alg-list") { const F = await store.get("alogfeed"); return J(200, { ok: true, who: by, rows: (await idx()).filter((x) => !b.kind || x.kind === KIND(b.kind)), feed: showF(F) }); }
  if (a === "alg-get") { const x = await store.get("alogic:" + s(b.id, 30)); return x ? J(200, { ok: true, who: by, set: x }) : J(404, { ok: false, error: "This logic was deleted" }); }
  if (a === "alg-all") { const R = (await idx()).filter((x) => x.kind === KIND(b.kind)).slice(0, 60), X = await Promise.all(R.map((r) => store.get("alogic:" + r.id))); return J(200, { ok: true, rows: X.filter(Boolean).map((x) => ({ id: x.id, no: x.no, kind: x.kind, title: x.title, status: x.status, rules: x.rules, cfg: x.cfg })) }); }
  if (a === "alg-save") {
    const x = cleanSet(b.set || {}, (b.set || {}).kind), I = await idx(), old = x.id ? await store.get("alogic:" + x.id) : null;
    if (!x.id || !old) { x.id = "al" + t.toString(36) + randomBytes(2).toString("hex"); const y = new Date(t + 19800000).toISOString().slice(0, 4), n = I.reduce((m, r) => { const k = String(r.no || "").match(/^LG-(\d{4})-(\d+)$/); return k && k[1] === y ? Math.max(m, +k[2]) : m; }, 0) + 1; x.no = "LG-" + y + "-" + ("00" + n).slice(-3); x.at = t; x.by = by; }
    else { x.at = old.at; x.by = old.by; x.no = old.no; x.pub = old.pub; if (old.pubSet) x.pubSet = old.pubSet; x.hist = old.hist || []; x.ver = old.ver || 1; const same = (p, q) => L.hash((p || []).map((r) => ({ ...r, ans: 0, name: 0 }))) === L.hash((q || []).map((r) => ({ ...r, ans: 0, name: 0 }))), out = ["sent", "uat", "verified", "live"].includes(old.status) && !same(old.rules, x.rules);
      if (out || (x.pk && x.pk.ver === x.ver && !same(x.pk.rules, x.rules))) { if (!x.pk) x.pk = { ver: x.ver, at: t, rules: old.rules }; x.ver++; if (out) x.status = "draft"; x.hist.push({ at: t, by, t: "Rules changed after the pack was made → version " + x.ver }); }
      else if (x.pk && x.ver > x.pk.ver && same(x.pk.rules, x.rules)) { x.ver = x.pk.ver; x.hist.push({ at: t, by, t: "Change taken back → version " + x.ver + " again" }); } if (old.status !== x.status) x.hist.push({ at: t, by, t: "Status: " + x.status }); x.hist = x.hist.slice(-40); if (x.pub && L.hash(old.rules) !== L.hash(x.rules)) x.pubOld = true; else x.pubOld = old.pubOld; }
    if (!x.title) x.title = s(x.text, 80) || "New logic"; x.upd = t; if (JSON.stringify(x).length > 900000) return J(413, { ok: false, error: "This logic is too big to save" });
    await store.set("alogic:" + x.id, x); const k = I.findIndex((r) => r.id === x.id); if (k >= 0) I[k] = row(x); else I.unshift(row(x)); await store.set("alogic:idx", I.slice(0, 300)); return J(200, { ok: true, set: x });
  }
  if (a === "alg-del") { const id = s(b.id, 30), x = await store.get("alogic:" + id); if (x && x.pub) return J(400, { ok: false, error: "Take it off the rule feed first — vivo's servers may be using it." }); await store.delete("alogic:" + id); await store.set("alogic:idx", (await idx()).filter((r) => r.id !== id)); return J(200, { ok: true }); }
  // 📡 the rule feed for vivo's rule kit: set up (key + signing secret), publish / take off one logic
  if (a === "alg-feed") {   // key and secret are shown once, when they are made — never read back
    let F = (await store.get("alogfeed")) || null, once = null; if (b.make && (!F || b.renew)) { F = { key: randomBytes(16).toString("hex"), secret: randomBytes(24).toString("hex"), ver: ((F || {}).ver || 0) + 1, upd: t, made: t, by }; await store.set("alogfeed", F); await build(store, t); once = { key: F.key, secret: F.secret }; F = await store.get("alogfeed"); }
    return J(200, { ok: true, feed: showF(F), once });
  }
  if (a === "alg-pub") {
    const x = await store.get("alogic:" + s(b.id, 30)); if (!x) return J(404, { ok: false, error: "Not found" }); const F = await store.get("alogfeed"); if (!F || !F.key) return J(400, { ok: false, error: "Set up the rule feed first" });
    if (b.on) { const bad = x.rules.filter((r) => !r.off).flatMap((r) => L.problems(r, x.kind)); if (bad.length) return J(400, { ok: false, error: "Not ready: " + bad[0].en }); const h = L.hash(C.rules(x)); if (!(x.tests || []).some((z) => z.h === h && z.n && z.n === z.ok)) return J(400, { ok: false, error: "Run the test cases on this version first — all must be as expected." }); }
    x.pub = !!b.on; delete x.pubOld; if (b.on) x.pubSet = { ver: x.ver, rules: x.rules, title: x.title }; else delete x.pubSet; x.hist = (x.hist || []).concat({ at: t, by, t: b.on ? "Published on the rule feed" : "Taken off the rule feed" }).slice(-40); if (b.on) x.status = "live"; x.upd = t; await store.set("alogic:" + x.id, x); const I = await idx(), k = I.findIndex((r) => r.id === x.id); if (k >= 0) { I[k] = row(x); await store.set("alogic:idx", I); }
    const f = await build(store, t); return J(200, { ok: true, set: x, feed: showF(f) });
  }
  if (a === "alg-ai") {
    const JSN = "Follow the instructions and answer now with the JSON only.", T0 = Date.now(), left = () => 25500 - (Date.now() - T0);   // the server may answer for about 26 seconds in all
    if (!askAI) return J(500, { ok: false, error: "AI not available" });
    const k = KIND(b.kind), text = String(b.text || "").trim().slice(0, 6000), opt = (sys, max, task) => ({ system: sys, label: "API LOGIC", ctxMax: 24000, maxTokens: max, task: task || "think", json: true, raw: true, budgetMs: Math.max(3000, left()), callMs: Math.max(3000, Math.min(15000, left() - 1500)) });
    const no = (r) => {   // the real reason, so the screen can say it and decide when to ask again
      const e = String((r && r.error) || "").replace(/^Every AI provider is busy or at its free limit right now/, ""), [why, txt] = r && r.notConfigured ? ["key", "AI is not set up yet — add a key in 🔀 AI Router"] : !r || r.ok || !e ? ["read", "The AI's answer couldn't be read"] : /\b429\b|resting|quota|rate.?limit|too many requests/i.test(e) ? ["limit", "The free AI limit is used up for the moment"] : /too long|timed? ?out|abort/i.test(e) ? ["slow", "The AI took too long"] : ["down", "The AI didn't answer"];
      return J(200, { ok: false, error: txt, busy: true, why, who: [...new Set((e.toLowerCase().match(/\b(groq|gemini|cerebras|mistral|openrouter|github|cloudflare|nvidia|sambanova|cohere|claude|anthropic|openai|deepseek|together|huggingface)\b/g) || []))].slice(0, 6) });
    };
    const askJ = async (q, sys, max, good) => { let r = await askAI(env, JSN, q, [], aiFetch, opt(sys, max)), o = r && r.ok ? parseJ(r.text) : null; if (r && r.ok && !(o && good(o)) && left() > 7000) { r = await askAI(env, JSN, q + "\n\nAnswer with the complete JSON only.", [], aiFetch, opt(sys, max + 600)); o = r && r.ok ? parseJ(r.text) : null; } return { r, o: o && good(o) ? o : null }; };
    if (b.mode === "build" || b.mode === "change") {
      if (!text) return J(400, { ok: false, error: "Write the scenario first" });
      const cur = b.mode === "change" ? cleanSet({ rules: b.rules, kind: k }, k).rules : null; let q = cur ? "CURRENT RULES (JSON):\n" + JSON.stringify(cur.map((r) => { const o = { ...r }; delete o.ans; return o; })) + "\n\nTHE USER WANTS THIS CHANGE:\n" + text + "\n\nReturn the COMPLETE new list of rules (keep the id of every rule that stays; change only what the user asked)." : "SCENARIO:\n" + text;
      const NM = (Array.isArray(b.names) ? b.names : []).map((x) => s(x, 40)).filter(Boolean).slice(0, 60); if (NM.length) q += "\n\nCOMPANY NAMES SAVED IN THE TESTER (for partners use these exact values when one fits): " + NM.join(", ");
      let r = await askAI(env, JSN, q, [], aiFetch, opt(RULE_SYS(k), 2600)); if (!r || !r.ok) return no(r); let o = parseJ(r.text), R = o && Array.isArray(o.rules) ? o.rules.map((x, i) => L.cleanRule(x, k, i)) : null, bad = R ? R.flatMap((x) => L.problems(x, k).filter((p) => p.c !== "msg").map((p) => x.id + ": " + p.en)) : ["The answer was not valid JSON"];
      if (bad.length && (!R || R.length) && left() > 7000) { const r2 = await askAI(env, JSN, q + "\n\nYOUR LAST ANSWER had these problems, fix them and answer again with the complete JSON:\n- " + bad.slice(0, 8).join("\n- ") + "\nLAST ANSWER: " + String(r.text).slice(0, 5000), [], aiFetch, opt(RULE_SYS(k), 2600)); const o2 = r2 && r2.ok ? parseJ(r2.text) : null, R2 = o2 && Array.isArray(o2.rules) ? o2.rules.map((x, i) => L.cleanRule(x, k, i)) : null; if (R2 && R2.length && R2.flatMap((x) => L.problems(x, k)).length <= bad.length) { o = o2; R = R2; r = r2; } }
      if (!R) return no();
      // a rule is only switched off when somebody says so: never by a new text, and by a change only if it talks about switching
      const sw = /\b(?:switch|turn)(?:ed|ing)?\b[^.]{0,24}\b(?:on|off)\b|\b(?:pause|disable|enable|resume|deactivate|re-?activate)\b|\b(?:band|chalu)\s+kar/i.test(text); if (!cur || !sw) R.forEach((x) => { const c = cur && cur.find((y) => y.id === x.id); delete x.off; if (c && c.off) x.off = true; });
      if (cur) R.forEach((x) => { const c = cur.find((y) => y.id === x.id); if (c && c.ans) { x.ans = c.ans; x.days = x.days || c.days; } });
      return J(200, { ok: true, title: s(o.title, 120), titleZh: s(o.titleZh, 120), rules: cleanSet({ rules: R, kind: k }, k).rules, unsure: (Array.isArray(o.unsure) ? o.unsure : []).slice(0, 4).map((x) => s(x, 240)).filter(Boolean), model: r.model || "" });
    }
    const set = cleanSet(b.set || {}, k), all = set.rules; set.rules = all.filter((x) => !x.off); if (!set.rules.length) return J(400, { ok: false, error: all.length ? "Every rule is switched off — switch one on first" : "No rules yet" }); const FH = () => L.hash([set.text, all.map((x) => ({ ...x, ans: 0 }))]);   // a switched-off rule isn't checked and isn't in the documents
    if (b.mode === "check") {
      const T = L.cases(set, { max: 24 }).filter((c) => c.changed).slice(0, 14).map((c) => `- ${c.api}: ${C.factText(c, "en")} → today ${C.ansText(c.today, k)}; new ${C.ansText(c.next, k)}`).join("\n");
      const { r, o } = await askJ("SCENARIO (user's words):\n" + (set.text || text) + "\n\nRULES THE TOOL MADE:\n" + sayAll(set) + "\n\nWHAT CHANGES (tested):\n" + (T || "(nothing changes)"), CHECK_SYS, 1200, (x) => "ok" in x || Array.isArray(x.diff)); if (!o) return no(r); const diff = (Array.isArray(o.diff) ? o.diff : []).map((d) => s(d, 300)).filter(Boolean).slice(0, 6); return J(200, { ok: true, chk: { ok: o.ok !== false && !diff.length, diff, h: FH(), model: r.model || "" } });
    }
    if (b.mode === "doc") {
      const { r, o } = await askJ("TITLE: " + set.title + "\n\nSCENARIO (user's words):\n" + set.text + "\n\nFINAL RULES:\n" + sayAll(set), DOC_SYS, 2200, (x) => !!x.why); if (!o) return no(r);
      return J(200, { ok: true, doc: cleanSet({ rules: set.rules, kind: k, doc: { ...o, h: FH() } }, k).doc, titleZh: s(o.titleZh, 180), model: r.model || "" });
    }
  }
  return J(400, { ok: false, error: "Unknown action" });
}
async function build(store, t) {   // the signed text the rule kit reads
  const F = await store.get("alogfeed"), I = ((await store.get("alogic:idx")) || []).filter((r) => r.pub), X = (await Promise.all(I.map((r) => store.get("alogic:" + r.id)))).filter((x) => x && x.pub).map((x) => (x.pubSet ? { ...x, ...x.pubSet } : x));   // the rules as they were published, not a later unfinished edit
  F.ver = (F.ver || 0) + 1; F.upd = t; F.data = JSON.stringify(C.feed(X, F.ver)); F.sig = createHmac("sha256", F.secret).update(F.data).digest("hex"); await store.set("alogfeed", F); return F;
}
// vivo's rule kit (no login, feed key): the published rules as signed text
export async function alogFeed(b, { store, t }) {
  const F = await store.get("alogfeed"); if (!F || !F.key || String(b.key || "").replace(/[^a-f0-9]/g, "") !== F.key) return J(403, { ok: false, error: "Wrong or missing feed key" });
  if (t - (F.seen || 0) > 600000) { F.seen = t; await store.set("alogfeed", F); }
  return +b.have === F.ver ? J(200, { ok: true, same: true, version: F.ver }) : J(200, { ok: true, version: F.ver, data: F.data || "", sig: F.sig || "" });
}
