// 📑 BRD / FRD studio: a detailed (or summary) Business + Functional Requirements Document written from what the AI read on real
// screens (🎨 Screen design in vWork AI / the BI AI bubble), from a UI/UX studio design, or from a description. Built as a background
// AI job (vx-job kind "brd", several AI passes) on top of an exact screen inventory (menus, tabs, filters + options, buttons, tables,
// images…) that is never invented. Editable in the page, exported to Word / PDF there.
//   brd:d:<app>:<key>:<id>  { id, title, level, at, upd, by, doc, html? }
import { randomBytes } from "node:crypto";
import { getSet, inventory, capToDoc, kindName } from "./uicap-core.mjs";
import { cleanDoc } from "./ux-core.mjs";

const J = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const str = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]+/g, " ").trim().slice(0, n);
const arr = (v, n) => (Array.isArray(v) ? v : []).slice(0, n);
const day = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);
function parse(t) { const s = String(t || "").replace(/^```(json)?/i, "").replace(/```\s*$/, ""); try { return JSON.parse(s); } catch (e) { } const a = s.indexOf("{"), b = s.lastIndexOf("}"); if (a >= 0 && b > a) { try { return JSON.parse(s.slice(a, b + 1)); } catch (e) { } } return null; }
// only safe tags / attributes are kept in edited documents
export function cleanHtml(h) {
  return String(h || "").slice(0, 3000000)
    .replace(/<\s*(script|style|iframe|object|embed|link|meta|form|input|button|textarea|select)[\s\S]*?(<\/\s*\1\s*>|\/?>)/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src|xlink:href)\s*=\s*("|')\s*(javascript|vbscript):[^"']*\2/gi, "")
    .replace(/\scontenteditable\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
}

export async function brdAction(b, ctx) {
  const { store, app, key, rec } = ctx, owner = app + ":" + key, a = b.action;
  const pk = (id) => "brd:d:" + owner + ":" + str(id, 24).replace(/[^\w-]/g, "");
  if (a === "brd-list") {
    const L = (await store.list("brd:d:" + owner + ":")).slice(-200), R = [];
    for (const k of L) { const x = await store.get(k); if (x) R.push({ id: x.id, title: x.title, level: x.level, upd: x.upd, src: x.doc && x.doc.source ? x.doc.source.label : "", edited: !!x.html }); }
    R.sort((p, q) => q.upd - p.upd); return J(200, { ok: true, rows: R });
  }
  if (a === "brd-get") { const x = await store.get(pk(b.id)); return x ? J(200, { ok: true, item: x }) : J(404, { ok: false, error: "Not found" }); }
  if (a === "brd-del") { await store.delete(pk(b.id)); return J(200, { ok: true }); }
  if (a === "brd-save") {
    const id = str(b.id, 24).replace(/[^\w-]/g, "") || Date.now().toString(36) + randomBytes(2).toString("hex"), old = await store.get(pk(id));
    const x = { id, title: str(b.title || (b.doc && b.doc.title) || (old && old.title), 160) || "BRD / FRD", level: b.level === "summary" ? "summary" : (old && old.level) || "detailed",
      by: (old && old.by) || rec.fullName || rec.username || "", at: old ? old.at : Date.now(), upd: Date.now(), doc: b.doc && typeof b.doc === "object" ? b.doc : old ? old.doc : {}, html: b.reset ? "" : b.html != null ? cleanHtml(b.html) : old ? old.html || "" : "" };
    if (JSON.stringify(x).length > 4500000) return J(413, { ok: false, error: "The document is too big to save — remove some pictures." });
    await store.set(pk(id), x); return J(200, { ok: true, id });
  }
  if (a === "brd-sources") {   // what a BRD can be made from
    const S = [], U = [];
    for (const k of (await store.list("uic:s:" + owner + ":")).slice(-60)) { const x = await store.get(k); if (x) S.push({ id: x.id, name: x.name, app: x.app, src: x.src, n: x.screens.length, upd: x.upd, names: x.screens.map((s) => s.name).slice(0, 8) }); }
    for (const k of (await store.list("ux:d:" + owner + ":")).slice(-60)) { const x = await store.get(k); if (x) U.push({ id: x.id, title: x.title, n: ((x.doc && x.doc.screens) || []).length, upd: x.upd || x.at }); }
    S.sort((p, q) => q.upd - p.upd); U.sort((p, q) => q.upd - p.upd); return J(200, { ok: true, caps: S, designs: U });
  }
  if (a === "brd-ai") {   // ✨ change one section of an edited document
    if (!ctx.askAI) return J(400, { ok: false, error: "AI is not set up yet." });
    const html = str(b.html, 40000), ins = str(b.prompt, 1500); if (ins.length < 3) return J(400, { ok: false, error: "Say what to change" });
    const r = await ctx.askAI(ctx.env, "Rewrite the section.", html, [], ctx.aiFetch, { system: "You edit ONE section of a Business / Functional Requirements Document (BRD / FRD) written for software developers. Apply the change asked for and return the WHOLE section as clean HTML only (h2/h3/p/ul/ol/li/table/tr/th/td/b/i — no styles, no scripts, no markdown fences). Keep requirement IDs (FR-, UC-, US-, NFR-, AC-) stable unless asked; keep it precise, testable and easy for developers to understand.\nCHANGE: " + ins, label: "SECTION", raw: true, maxTokens: 6000, ctxMax: 40000, budgetMs: 24000, callMs: 22000 });
    if (!r.ok) return J(502, { ok: false, error: r.error || "AI didn't answer — try again." });
    return J(200, { ok: true, html: cleanHtml(String(r.text).replace(/^```(html)?/i, "").replace(/```\s*$/, "")) });
  }
  return J(400, { ok: false, error: "Unknown action" });
}

// ---------------- the background job (vx-job kind "brd") ----------------
const PRI = ["Must", "Should", "Could", "Won't"];
export async function buildBrd(ctx, R, upd) {
  const owner = ctx.app + ":" + ctx.key, level = R.level === "summary" ? "summary" : "detailed";
  const M = R.meta && typeof R.meta === "object" ? R.meta : {};
  const owners = arr(M.owners, 15).map((o) => ({ role: str(o && o.role, 60), name: str(o && o.name, 60), resp: str(o && o.resp, 200) })).filter((o) => o.role || o.name);
  let inv = [], ux = null, source = { kind: "text", label: "Description" }, shots = [];
  if (R.cap) {
    const set = await getSet(ctx.store, owner, R.cap); if (!set) return { ok: false, error: "Those screens were not found." };
    const only = Array.isArray(R.only) && R.only.length ? set.screens.filter((s) => R.only.includes(s.id)) : set.screens;
    set.screens = only; inv = only.map(inventory); ux = capToDoc(set, { style: "wireframe" });
    shots = only.map((s) => s.shot || "");
    source = { kind: "cap", id: set.id, label: set.name + " · " + only.length + " screen" + (only.length > 1 ? "s" : "") + " read by AI", app: set.app, platform: set.src };
  } else if (R.ux) {
    const x = await ctx.store.get("ux:d:" + owner + ":" + str(R.ux, 24)); if (!x) return { ok: false, error: "That design was not found." };
    ux = cleanDoc(x.doc); source = { kind: "ux", id: x.id, label: "UI/UX studio design · " + ux.title };
    inv = ux.screens.map((s) => ({ id: s.id, name: s.name, design: JSON.stringify(s.children).slice(0, 3000) }));
  }
  const brief = { project: str(M.project, 160), goal: str(M.goal, 1500), audience: str(M.audience, 200) || "software developers (vivo China IT) and the business team", notes: str(M.notes, 3000), describe: str(R.text, 8000), owners, source: source.label, platform: source.platform || (ux && ux.platform) || "" };
  if (!inv.length && brief.describe.length < 30) return { ok: false, error: "Choose screens read by AI, a design, or describe the app / process in a few lines." };
  const facts = JSON.stringify({ brief, screens: inv }).slice(0, 26000);
  const ownerList = owners.length ? owners.map((o) => o.role + (o.name ? " (" + o.name + ")" : "")).join("; ") : "Business owner; Product owner; IT / Dev PIC; QA / UAT PIC";
  const base = `You are a senior business analyst writing a ${level === "summary" ? "SHORT SUMMARY BRD" : "DETAILED BRD + FRD"} for vivo India (Business Innovation team). Readers: ${brief.audience}. It must be precise, testable and easy for developers to understand: short sentences, exact screen / field / button / menu names in quotes as they appear, no vague words.
The SCREENS are what an AI read on the real app / web portal (menus, tabs, filters with their drop-down options, buttons, tables with their columns, images, banners, texts). Build the requirements on them: describe what exists accurately; mark anything that is a proposal / improvement with "(proposed)". Never invent screens, fields or options that are not in the data unless the brief asks for new features — then mark them "(new)".
Owners / PIC to assign work to (use exactly these): ${ownerList}.
Reply with ONE JSON object only, no markdown.`;
  const ask = async (label, sys, max, p0, p1) => {
    let r = null;
    for (let i = 0; i < 2; i++) {
      await upd(p0 + (p1 - p0) * i * 0.4, label + (i ? " (retrying)" : "") + "…");
      const x = await ctx.askAI(ctx.env, "Write it now.", facts, [], ctx.aiFetch, { system: base + "\n" + sys, label: "FACTS", json: true, raw: true, maxTokens: max, ctxMax: 30000, budgetMs: 400000, callMs: 180000 });
      r = x.ok ? parse(x.text) : null; if (r) break;
    }
    return r || {};
  };
  const n = (v) => Math.max(1, Math.min(60, +v || 1));
  const A = await ask("📝 Writing the overview, scope and stakeholders", `Return {"title":"document title","summary":"executive summary, ${level === "summary" ? "4-6" : "6-10"} sentences","background":"…","problem":"the business problem / need","objectives":["SMART objective"],"kpis":[{"name":"…","baseline":"…","target":"…"}],"scope_in":["…"],"scope_out":["…"],"stakeholders":[{"role":"…","name":"…","resp":"…","raci":"R|A|C|I"}],"modules":[{"name":"module","desc":"what it does","screens":["screen name"]}],"screens":[{"name":"exact screen name","purpose":"what the user does here","key":["the 3-6 most important elements and what they do"]}],"assumptions":["…"],"constraints":["…"],"dependencies":["systems / APIs / teams"]}`, 7000, 0.08, 0.3);
  const B = await ask("⚙️ Writing functional requirements" + (level === "detailed" ? " and use cases" : ""), level === "detailed"
    ? `Return {"fr":[{"id":"FR-01","module":"…","screen":"exact screen name","title":"…","desc":"The system shall … (one clear, testable behaviour)","priority":"Must|Should|Could","rules":["business rule / validation, with exact field names and options"],"owner":"one owner role from the list"}],"usecases":[{"id":"UC-01","name":"…","actor":"…","pre":"precondition","trigger":"…","main":["1. user taps \\"Query\\" …"],"alt":["alternate flow"],"exc":["error / exception flow with the message shown"],"post":"postcondition","screen":"…"}]}. Cover EVERY screen and EVERY filter, drop-down, button, tab, table and menu in the data (aim for ${Math.min(40, 6 + inv.length * 6)} FRs and ${Math.min(14, 2 + inv.length * 2)} use cases).`
    : `Return {"fr":[{"id":"FR-01","module":"…","screen":"…","title":"…","desc":"The system shall …","priority":"Must|Should|Could","rules":[],"owner":"…"}]} with the 8-12 most important requirements.`, level === "detailed" ? 12000 : 5000, 0.3, 0.5);
  const C = await ask("👤 Writing user stories, acceptance criteria and flow charts", level === "detailed"
    ? `Return {"stories":[{"id":"US-01","epic":"…","as":"role","want":"…","so":"…","priority":"Must|Should|Could","points":3,"owner":"…","fr":["FR-01"],"ac":[{"id":"AC-01.1","given":"…","when":"…","then":"…"}]}],"flows":[{"name":"process name","actor":"main actor","steps":[{"id":"s1","type":"start|step|decision|end","text":"short label (max 8 words)","lane":"who does it","next":"id of the next step","yes":"id if decision yes","no":"id if decision no"}]}]}. One story per user goal (aim for ${Math.min(24, 4 + inv.length * 3)}), 2-4 Given/When/Then criteria each. 2-5 process flows (the main journeys, with the decisions and error paths, 6-16 steps each; every decision has yes and no).`
    : `Return {"stories":[{"id":"US-01","epic":"…","as":"…","want":"…","so":"…","priority":"Must","owner":"…","ac":[{"id":"AC-01.1","given":"…","when":"…","then":"…"}]}],"flows":[{"name":"main journey","actor":"…","steps":[{"id":"s1","type":"start|step|decision|end","text":"…","lane":"…","next":"…","yes":"…","no":"…"}]}]} with the 5-8 key stories and ONE main flow.`, level === "detailed" ? 12000 : 5000, 0.5, 0.72);
  const D = level === "detailed" ? await ask("🧾 Writing data fields, NFRs, user guide, UX improvements and UAT cases",
    `Return {"data":[{"field":"exact field name","screen":"…","type":"text|number|date|drop-down|…","mandatory":"Y|N","rule":"validation / format","options":"drop-down options if any","source":"where the value comes from"}],"messages":[{"screen":"…","case":"when","message":"exact message shown"}],"nfr":[{"id":"NFR-01","cat":"Performance|Security|Usability|Availability|Audit|Compatibility","req":"…","measure":"how it is tested"}],"reports":[{"name":"…","metric":"…","filters":"…"}],"guide":[{"screen":"…","action":"step-by-step: what to tap / enter, exact names","result":"what the user sees","tip":"…"}],"ux":[{"screen":"…","issue":"current UI / UX problem","fix":"concrete improvement (label, navigation, tab, filter, KPI, layout)","impact":"High|Medium|Low"}],"uat":[{"id":"TC-01","story":"US-01","scenario":"…","steps":"…","expected":"…"}],"risks":[{"risk":"…","impact":"High|Medium|Low","mitigation":"…","owner":"…"}],"open":[{"q":"open question","owner":"…"}],"glossary":[{"term":"…","meaning":"…"}]}. Data: every input / drop-down / date / search field in the screens. Guide: the complete step-by-step user guide in order (aim for ${Math.min(30, 4 + inv.length * 4)} steps).`, 12000, 0.72, 0.95)
    : await ask("🧾 Writing the step-by-step guide and next steps", `Return {"guide":[{"screen":"…","action":"…","result":"…"}],"ux":[{"screen":"…","issue":"…","fix":"…","impact":"High|Medium|Low"}],"risks":[{"risk":"…","impact":"High|Medium|Low","mitigation":"…","owner":"…"}],"open":[{"q":"…","owner":"…"}]} — short.`, 4000, 0.72, 0.95);
  if (!A.summary && !(B.fr || []).length) return { ok: false, error: "The AI couldn't write the document right now (busy or not set up) — please try again in a minute." };
  const T = (v, k) => str(v, k || 600);
  const doc = {
    title: T(A.title || brief.project || (source.app ? source.app + " — requirements" : "BRD / FRD"), 160), level, version: "1.0", date: day(), project: brief.project, goal: brief.goal, owners, source,
    summary: T(A.summary, 3000), background: T(A.background, 2000), problem: T(A.problem, 1500),
    objectives: arr(A.objectives, 12).map((x) => T(x, 300)), kpis: arr(A.kpis, 12).map((x) => ({ name: T(x.name, 100), baseline: T(x.baseline, 60), target: T(x.target, 60) })),
    scope_in: arr(A.scope_in, 25).map((x) => T(x, 300)), scope_out: arr(A.scope_out, 15).map((x) => T(x, 300)),
    stakeholders: arr(A.stakeholders, 20).map((x) => ({ role: T(x.role, 80), name: T(x.name, 80), resp: T(x.resp, 300), raci: T(x.raci, 8) })),
    modules: arr(A.modules, 20).map((x) => ({ name: T(x.name, 100), desc: T(x.desc, 400), screens: arr(x.screens, 20).map((y) => T(y, 100)) })),
    screens: arr(A.screens, 30).map((x) => ({ name: T(x.name, 120), purpose: T(x.purpose, 400), key: arr(x.key, 8).map((y) => T(y, 200)) })),
    assumptions: arr(A.assumptions, 15).map((x) => T(x, 300)), constraints: arr(A.constraints, 15).map((x) => T(x, 300)), dependencies: arr(A.dependencies, 15).map((x) => T(x, 300)),
    fr: arr(B.fr, 60).map((x, i) => ({ id: T(x.id, 12) || "FR-" + String(i + 1).padStart(2, "0"), module: T(x.module, 80), screen: T(x.screen, 100), title: T(x.title, 140), desc: T(x.desc, 800), priority: PRI.includes(x.priority) ? x.priority : "Should", rules: arr(x.rules, 10).map((y) => T(y, 300)), owner: T(x.owner, 80) })),
    usecases: arr(B.usecases, 20).map((x, i) => ({ id: T(x.id, 12) || "UC-" + String(i + 1).padStart(2, "0"), name: T(x.name, 140), actor: T(x.actor, 80), pre: T(x.pre, 300), trigger: T(x.trigger, 300), main: arr(x.main, 20).map((y) => T(y, 300)), alt: arr(x.alt, 10).map((y) => T(y, 300)), exc: arr(x.exc, 10).map((y) => T(y, 300)), post: T(x.post, 300), screen: T(x.screen, 100) })),
    stories: arr(C.stories, 40).map((x, i) => ({ id: T(x.id, 12) || "US-" + String(i + 1).padStart(2, "0"), epic: T(x.epic, 80), as: T(x.as, 100), want: T(x.want, 300), so: T(x.so, 300), priority: PRI.includes(x.priority) ? x.priority : "Should", points: x.points ? n(x.points) : "", owner: T(x.owner, 80), fr: arr(x.fr, 8).map((y) => T(y, 12)), ac: arr(x.ac, 6).map((y, j) => ({ id: T(y.id, 14) || "AC-" + (i + 1) + "." + (j + 1), given: T(y.given, 300), when: T(y.when, 300), then: T(y.then, 300) })) })),
    flows: arr(C.flows, 6).map((f) => ({ name: T(f.name, 120), actor: T(f.actor, 80), steps: arr(f.steps, 24).map((s, i) => ({ id: T(s.id, 12) || "s" + (i + 1), type: ["start", "step", "decision", "end"].includes(s.type) ? s.type : "step", text: T(s.text, 80), lane: T(s.lane, 40), next: T(s.next, 12), yes: T(s.yes, 12), no: T(s.no, 12) })) })).filter((f) => f.steps.length > 1),
    data: arr(D.data, 80).map((x) => ({ field: T(x.field, 100), screen: T(x.screen, 100), type: T(x.type, 40), mandatory: T(x.mandatory, 4), rule: T(x.rule, 300), options: T(x.options, 400), source: T(x.source, 200) })),
    messages: arr(D.messages, 40).map((x) => ({ screen: T(x.screen, 100), case: T(x.case, 200), message: T(x.message, 300) })),
    nfr: arr(D.nfr, 25).map((x, i) => ({ id: T(x.id, 12) || "NFR-" + String(i + 1).padStart(2, "0"), cat: T(x.cat, 40), req: T(x.req, 400), measure: T(x.measure, 300) })),
    reports: arr(D.reports, 15).map((x) => ({ name: T(x.name, 100), metric: T(x.metric, 300), filters: T(x.filters, 300) })),
    guide: arr(D.guide, 40).map((x) => ({ screen: T(x.screen, 100), action: T(x.action, 500), result: T(x.result, 300), tip: T(x.tip, 300) })),
    ux: arr(D.ux, 25).map((x) => ({ screen: T(x.screen, 100), issue: T(x.issue, 400), fix: T(x.fix, 400), impact: ["High", "Medium", "Low"].includes(x.impact) ? x.impact : "Medium" })),
    uat: arr(D.uat, 40).map((x) => ({ id: T(x.id, 12), story: T(x.story, 12), scenario: T(x.scenario, 300), steps: T(x.steps, 600), expected: T(x.expected, 400) })),
    risks: arr(D.risks, 15).map((x) => ({ risk: T(x.risk, 300), impact: T(x.impact, 10), mitigation: T(x.mitigation, 300), owner: T(x.owner, 80) })),
    open: arr(D.open, 15).map((x) => ({ q: T(x.q, 300), owner: T(x.owner, 80) })), glossary: arr(D.glossary, 25).map((x) => ({ term: T(x.term, 60), meaning: T(x.meaning, 300) })),
    inventory: inv.filter((s) => s.menus).map((s) => Object.assign({}, s, { texts: (s.texts || []).slice(0, 25) })),
    ux_doc: ux ? Object.assign({}, ux, { video: undefined }) : null,
    req: { cap: R.cap || "", only: Array.isArray(R.only) ? R.only.slice(0, 30) : [], ux: R.ux || "", text: brief.describe, meta: { project: brief.project, goal: brief.goal, audience: str(M.audience, 200), notes: brief.notes, owners } }
  };
  // phone screenshots: small copies, one per screen, for the screen pages of the document
  doc.shots = shots.map((u) => (u && u.length < 260000 ? u : ""));
  if (!doc.shots.some(Boolean)) delete doc.shots;
  await upd(0.97, "Saving…");
  const id = Date.now().toString(36) + randomBytes(2).toString("hex");
  const x = { id, title: doc.title, level, by: ctx.rec.fullName || ctx.rec.username || "", at: Date.now(), upd: Date.now(), doc, html: "" };
  while (JSON.stringify(x).length > 4500000 && doc.shots && doc.shots.some(Boolean)) doc.shots[doc.shots.findIndex(Boolean)] = "";
  await ctx.store.set("brd:d:" + owner + ":" + id, x);
  return { ok: true, id };
}
export { kindName };
