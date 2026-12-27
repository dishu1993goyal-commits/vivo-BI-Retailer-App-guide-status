// ✨ AI Studio — the AI half. Files are changed on the phone (aistudio-engine.js); they never come here.
// Only two kinds of AI work reach the server, each as a short-lived background job (aisjob:<id>, deleted once the page has read it):
//   ais-write  text the person typed (or text read from their file on the phone) → a deck outline, an Excel table, a document,
//              improved wording, creative copy or a summary of a sheet — through 🔀 AI Router (askAI)
//   ais-img    ONE picture (≤ ~2.5 MB) + what to do with it → an edited picture from the Gemini image model (needs a Gemini key)
// ais-poll { job, i } → { st: run|done|fail, data | part i of the picture }
import { randomBytes } from "node:crypto";
import { loadRouter } from "./router-core.mjs";

const J = (s, o) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const str = (v, n) => String(v == null ? "" : v).slice(0, n || 200);
const one = (v, n) => str(v, n * 2).replace(/\s+/g, " ").trim().slice(0, n);
const istDay = (t) => new Date(t + 19800000).toISOString().slice(0, 10);
const PART = 3500000;   // a picture comes back in parts (Netlify answers are limited to ~6 MB)
const LIMIT = { write: 150, img: 25 };   // per person per day
export const AIS_IMG_MODELS = ["gemini-3-pro-image-preview", "gemini-2.5-flash-image", "gemini-2.5-flash-image-preview"];
function jsonOf(t) { try { const x = String(t || "").replace(/```(json)?/g, ""); return JSON.parse(x.slice(x.indexOf("{"), x.lastIndexOf("}") + 1)); } catch (e) { return null; } }
const LANG = { en: "English", hi: "Hindi (Devanagari script)", hinglish: "Hinglish (simple Hindi and English mixed, Roman script)" };
const isImg = (s) => typeof s === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]/.test(s.slice(0, 40));

const HOUSE = "You work for the vivo India Business Innovation (BI) team: state BI teams, HO, sales teams, retailers. Write clear, professional, top-management quality content. Never invent numbers, names, dates or facts that are not in the input: where a figure is needed but missing, write XX so the person can fill it in.";
const SYS = {
  deck: `${HOUSE}
You plan a presentation. Reply ONLY with JSON:
{"title":"","subtitle":"","footer":"short footer","slides":[{"layout":"title|agenda|bullets|two|kpi|chart|timeline|table|quote|section|closing","title":"slide headline that states the message (not a topic label)","sub":"optional one-line subtitle","bullets":["max 6, max 14 words each"],"highlight":{"v":"big number or word","l":"what it means"},"left":{"title":"","bullets":[]},"right":{"title":"","bullets":[]},"stats":[{"v":"value","l":"label"}],"chart":{"type":"bar|line|doughnut","labels":[],"series":[{"name":"","values":[numbers]}]},"steps":[{"t":"short","d":"one line"}],"rows":[["header",".."],["..",".."]],"quote":"","by":"","notes":"what the presenter says, 2-3 sentences"}]}
Rules: first slide layout "title", last "closing". Use a varied mix of layouts that fits the content (never all bullets). Use "kpi" (2-4 stats) and "chart" only with numbers from the input. "agenda" for 5+ slides. Tables max 6 rows x 5 columns. Keep every slide short and visual.`,
  excel: `${HOUSE}
You build a clean Excel workbook. Reply ONLY with JSON:
{"sheets":[{"name":"short sheet name","title":"title shown above the table","cols":[{"name":"","type":"text|int|num|pct|date|inr"}],"rows":[[...]],"totals":true}],"note":"one sentence on what you made"}
Rules: if the input has data, put ALL of it in the table (keep every row, fix obvious typos in headers only, split combined columns when clear, numbers as numbers, percentages as fractions e.g. 0.45 with type pct, dates as YYYY-MM-DD). If the input only describes a sheet, make the empty template: the right columns plus at most 3 rows of example values where the first cell starts with "Example". "totals": true only when summing makes sense. Max 3 sheets, max 1500 rows.`,
  doc: `${HOUSE}
You write a document. Reply ONLY with JSON:
{"title":"","blocks":[{"t":"title|h1|h2|p|bullet|num|table|quote","text":"","rows":[["header",".."],["..",".."]]}]}
Rules: start with one "title" block. Use headings, short paragraphs, bullet lists and tables where they help. Letters and notices: proper Indian business format (date line as XX if not given, subject line, salutation, body, sign-off). Use **bold** for key words sparingly.`,
  improve: `${HOUSE}
You edit the wording of a document for an editor that keeps the layout. You get blocks (id + kind + text) and an instruction.
Change only what the instruction asks. One block in, one block out, same id. Keep names, numbers, codes, product names and the meaning. Translations: natural and professional.
Reply ONLY with JSON: {"blocks":[{"id":"","text":"new text"}],"note":"one short sentence on what changed"}. Leave out blocks that don't change.`,
  copy: `${HOUSE}
You write the words for a marketing / internal creative (poster, social post, WhatsApp status, notice, invite). Short, punchy, on-brand for vivo India.
Reply ONLY with JSON: {"headline":"max 7 words","sub":"max 14 words","body":"max 30 words","bullets":["max 4, max 6 words each"],"cta":"max 4 words","tag":"tiny label like NEW / OFFER / ALERT","date":"if given","hashtags":["max 4"],"options":[{"headline":"","sub":""},{"headline":"","sub":""}]}`,
  explain: `${HOUSE}
You read a summary of a spreadsheet (column names, types, totals, top values, sample rows) and explain it for a busy manager.
Reply ONLY with JSON: {"summary":"3-4 sentences","insights":["5-7 specific observations with the numbers from the input"],"actions":["2-4 suggested next steps"],"chart":{"type":"bar|line|doughnut","title":"","labels":[],"series":[{"name":"","values":[]}]}}`,
};

const IMG_MODES = {
  enhance: "Enhance this photo like a professional photo editor: correct exposure and white balance, recover shadows and highlights, natural vivid colours, reduce noise, sharpen details. Keep the content, people, text and composition exactly the same.",
  product: "Turn this into a clean professional product photo: keep the product exactly as it is (shape, colours, logos, text), remove the background clutter and place it on a seamless soft white studio background with a soft natural shadow and even studio lighting.",
  white: "Remove the background completely and replace it with plain pure white (#FFFFFF). Keep the main subject exactly the same with clean, natural edges.",
  restore: "Restore this photo: remove blur, noise, compression artefacts, scratches and fading; sharpen details naturally; correct the colours. Do not change faces, people, text or composition.",
  studio: "Make this look like a professional studio shot for a corporate presentation: better lighting, cleaner background, balanced colours, crisp focus. Keep every person, product and text exactly the same.",
  poster: "Use this photo as the base for a premium advertising visual: dramatic but natural lighting, rich colours, clean uncluttered background with empty space at the top for a headline. Keep the main subject (product / person) exactly the same.",
  custom: "",
  generate: "Create a high-quality, professional picture for a vivo India business creative (poster, slide or social post): clean, modern, premium look, good composition with empty space for text. Do not put any words, letters, numbers, logos or watermarks in the picture.",
};

async function aiWrite(ctx, b) {
  const kind = SYS[b.kind] ? b.kind : null; if (!kind) return { ok: false, error: "Unknown AI job" };
  const lang = LANG[b.lang] || "English", o = b.opts || {};
  let q = "";
  if (kind === "deck") q = `Write the deck in ${lang}. About: ${one(b.brief, 600)}\nAudience: ${one(o.audience, 80) || "vivo management"}. Tone: ${one(o.tone, 60) || "confident, crisp"}. About ${Math.max(4, Math.min(20, +o.slides || 8))} slides.` + (str(b.text, 30000).trim() ? "\nSOURCE MATERIAL (use these facts and numbers):\n" + str(b.text, 30000) : "");
  else if (kind === "excel") q = `Language for headers: ${lang}. What the sheet is for: ${one(b.brief, 600)}` + (str(b.text, 40000).trim() ? "\nDATA (pasted or read from a file):\n" + str(b.text, 40000) : "");
  else if (kind === "doc") q = `Write in ${lang}. Kind of document: ${one(o.type, 60) || "document"}. Length: ${one(o.length, 30) || "medium"}. What it should say: ${one(b.brief, 1500)}` + (str(b.text, 30000).trim() ? "\nSOURCE MATERIAL:\n" + str(b.text, 30000) : "");
  else if (kind === "improve") q = `Instruction: ${one(b.brief, 600)}. Output language: ${b.lang ? lang : "same as the input"}.\nBLOCKS (JSON): ${JSON.stringify((Array.isArray(b.blocks) ? b.blocks : []).slice(0, 400).map((x) => ({ id: str(x.id, 12), t: str(x.t, 10), text: str(x.text, 1500) })))}`;
  else if (kind === "copy") q = `Write in ${lang}. Creative type: ${one(o.type, 60) || "poster"}. Brief: ${one(b.brief, 800)}`;
  else if (kind === "explain") q = `Explain in ${lang}. Question (optional): ${one(b.brief, 300)}\nSHEET SUMMARY:\n${str(b.text, 30000)}`;
  const max = { deck: 6000, excel: 8000, doc: 5000, improve: 7000, copy: 1500, explain: 2500 }[kind];
  const bg = !!ctx.bg, r = await ctx.askAI(ctx.env, q, "-", [], ctx.aiFetch, { system: SYS[kind], label: "INPUT", json: true, raw: true, task: kind === "copy" ? "fast" : "think", maxTokens: max, qMax: 45000, budgetMs: bg ? 240000 : 24000, callMs: bg ? 120000 : 22000 });
  if (!r || !r.ok) return { ok: false, error: r && r.notConfigured ? "AI is not set up yet — an admin can add free keys in 🔀 AI Router." : (r && r.error) || "AI busy — try again" };
  const j = jsonOf(r.text); if (!j) return { ok: false, error: "The AI answer couldn't be read — try again" };
  if (kind === "deck" && !Array.isArray(j.slides)) return { ok: false, error: "The AI answer had no slides — try again" };
  if (kind === "excel" && !Array.isArray(j.sheets)) return { ok: false, error: "The AI answer had no table — try again" };
  if (kind === "doc" && !Array.isArray(j.blocks)) return { ok: false, error: "The AI answer had no text — try again" };
  if (kind === "improve") { const ids = new Set((b.blocks || []).map((x) => String(x.id))); j.blocks = (Array.isArray(j.blocks) ? j.blocks : []).filter((x) => x && ids.has(String(x.id))).map((x) => ({ id: String(x.id), text: str(x.text, 3000) })); }
  return { ok: true, data: Object.assign(j, { model: r.model || "" }) };
}

async function imgKeys(ctx) {
  const env = ctx.env || {}, keys = [];
  try { const cfg = env.__AIR && env.__AIR.prov ? env.__AIR : await loadRouter(ctx.store, env); ((cfg.prov || {}).gemini || {}).keys.forEach((k) => { if (k && keys.indexOf(k) < 0) keys.push(k); }); } catch (e) { }
  if (env.GEMINI_API_KEY && keys.indexOf(env.GEMINI_API_KEY) < 0) keys.unshift(env.GEMINI_API_KEY);
  return keys;
}
async function aiImage(ctx, input) {
  const f = ctx.aiFetch || fetch, env = ctx.env || {}, keys = await imgKeys(ctx);
  if (!keys.length) return { ok: false, error: "AI photo editing needs a Google Gemini key — an admin can add one in 🔀 AI Router." };
  const m = input.img ? /^data:(image\/[a-z]+);base64,(.*)$/s.exec(input.img) : null; if (!m && input.mode !== "generate") return { ok: false, error: "No picture" };
  const prompt = [IMG_MODES[input.mode] || "", input.note ? (input.mode === "generate" ? "What the picture should show: " : "Instruction from the user: ") + input.note : "", input.ratio ? "Aspect ratio " + input.ratio + "." : "", m ? "Never add text, watermarks or logos that are not in the photo. Return only the edited image." : "Return only the image."].filter(Boolean).join("\n");
  const parts = m ? [{ text: prompt }, { inline_data: { mime_type: m[1], data: m[2] } }] : [{ text: prompt }];
  let lastErr = "";
  const models = [env.GEMINI_IMAGE_MODEL].filter(Boolean).concat(AIS_IMG_MODELS);
  for (const key of keys.slice(0, 3)) for (const model of models) {
    let r, x;
    try { r = await f(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": key }, body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig: { responseModalities: ["TEXT", "IMAGE"] } }) }); x = await r.json().catch(() => ({})); } catch (e) { lastErr = String(e.message || e); continue; }
    if (!r.ok) { lastErr = (x.error && x.error.message) || "HTTP " + r.status; if (r.status === 429 && /limit: ?0\b/.test(lastErr)) lastErr = "Gemini image editing needs billing switched on for this Google key (the free tier allows 0 pictures)."; if (r.status === 404 || r.status === 400) continue; if (r.status === 429 || r.status === 403) break; continue; }
    const c = (x.candidates || [])[0] || {}, ps = (c.content && c.content.parts) || [], img = ps.find((p) => p.inlineData || p.inline_data);
    if (img) { const d = img.inlineData || img.inline_data; return { ok: true, out: "data:" + (d.mimeType || d.mime_type || "image/png") + ";base64," + d.data, model, note: ps.map((p) => p.text || "").join(" ").trim().slice(0, 300) }; }
    lastErr = ps.map((p) => p.text || "").join(" ").trim().slice(0, 200) || "The AI returned no picture" + (c.finishReason ? " (" + c.finishReason + ")" : "");
  }
  return { ok: false, error: lastErr.slice(0, 400) || "AI busy — try again" };
}

export async function runAisJob(ctx, id) {
  const { store } = ctx, k = "aisjob:" + id, j = await store.get(k);
  if (!j || j.st !== "run") return;
  let out;
  try { out = j.type === "img" ? await aiImage(Object.assign({}, ctx, { bg: true }), j.input) : await aiWrite(Object.assign({}, ctx, { bg: true }), j.input); } catch (e) { out = { ok: false, error: "AI error — try again" }; }
  await store.set(k, { key: j.key, type: j.type, at: j.at, st: out.ok ? "done" : "fail", data: out.data || null, out: out.out || null, model: out.model || "", note: out.note || "", error: out.error || "", end: Date.now() });
}

export async function aisAction(b, ctx) {
  const { store, t, app, key, env } = ctx, a = b.action, user = app + ":" + key;
  if (a === "ais-status") {
    const keys = await imgKeys(ctx).catch(() => []);
    const ai = !!(env && (env.GEMINI_API_KEY || env.GROQ_API_KEY || (env.__AIR && Object.values(env.__AIR.prov || {}).some((x) => x.on && x.keys.length))));
    return J(200, { ok: true, ai, img: keys.length > 0 });
  }
  if (a === "ais-poll") {
    const id = String(b.job || ""); if (!/^[a-z0-9]{10,40}$/.test(id)) return J(400, { ok: false, error: "Bad job" });
    const j = await store.get("aisjob:" + id); if (!j || j.key !== user) return J(404, { ok: false, error: "Not found — try again" });
    if (j.st === "run") return t - j.at > 8 * 60e3 ? J(200, { ok: true, st: "fail", error: "The AI didn't answer in time — try again" }) : J(200, { ok: true, st: "run" });
    if (j.st === "fail") { try { await store.delete("aisjob:" + id); } catch (e) { } return J(200, { ok: true, st: "fail", error: j.error || "AI error" }); }
    if (j.type !== "img") { try { await store.delete("aisjob:" + id); } catch (e) { } return J(200, { ok: true, st: "done", data: j.data }); }
    const n = Math.ceil((j.out || "").length / PART), i = Math.max(0, Math.min(n - 1, +b.i || 0));
    if (i >= n - 1) { try { await store.delete("aisjob:" + id); } catch (e) { } }   // fetched → nothing kept
    return J(200, { ok: true, st: "done", i, n, data: (j.out || "").slice(i * PART, (i + 1) * PART), model: j.model, note: j.note });
  }
  if (a !== "ais-write" && a !== "ais-img") return J(400, { ok: false, error: "Unknown action" });
  const type = a === "ais-img" ? "img" : "write", ck = "ais:n:" + istDay(t) + ":" + type + ":" + user, used = ((await store.get(ck)) || { n: 0 }).n;
  if (used >= LIMIT[type]) return J(429, { ok: false, error: "Today's AI limit for this is used up — try again tomorrow." });
  let input;
  if (type === "img") {
    const mode = IMG_MODES[b.mode] != null ? b.mode : "enhance";
    if (mode !== "generate" && (!isImg(b.img) || b.img.length > 3.6e6)) return J(400, { ok: false, error: "Picture missing or too large" });
    input = { img: mode === "generate" ? (isImg(b.img) && b.img.length < 3.6e6 ? b.img : "") : b.img, mode, note: one(b.note, 500), ratio: /^\d{1,2}:\d{1,2}$/.test(String(b.ratio || "")) ? b.ratio : "" };
    if ((mode === "custom" || mode === "generate") && !input.note) return J(400, { ok: false, error: mode === "generate" ? "Describe the picture first" : "Write what to change in the photo" });
  } else {
    if (!SYS[b.kind]) return J(400, { ok: false, error: "Unknown AI job" });
    if (!one(b.brief, 10) && !str(b.text, 10).trim() && !(Array.isArray(b.blocks) && b.blocks.length)) return J(400, { ok: false, error: "Write what you need first" });
    input = { kind: b.kind, brief: str(b.brief, 2000), text: str(b.text, 45000), blocks: Array.isArray(b.blocks) ? b.blocks.slice(0, 400) : undefined, lang: LANG[b.lang] ? b.lang : "", opts: b.opts && typeof b.opts === "object" ? { audience: b.opts.audience, tone: b.opts.tone, slides: b.opts.slides, type: b.opts.type, length: b.opts.length } : {} };
  }
  try { for (const k of await store.list("aisjob:")) { const x = await store.get(k); if (x && t - (x.end || x.at || 0) > 3 * 3600e3) await store.delete(k); } } catch (e) { }   // tidy old jobs
  await store.set(ck, { n: used + 1 });
  const id = randomBytes(9).toString("hex");
  await store.set("aisjob:" + id, { key: user, type, at: t, st: "run", input });
  const site = ctx.siteUrl || (env && (env.SITE_URL || env.URL));
  if (ctx.jobFetch && site) {
    const ac = new AbortController(); setTimeout(() => ac.abort(), 6000);
    try { await ctx.jobFetch(site + "/.netlify/functions/aisjob-background", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ job: id }), signal: ac.signal }); } catch (e) { }   // a background function answers 202 at once; a slow answer still started the job
    return J(200, { ok: true, job: id });
  }
  await runAisJob(ctx, id);   // no background runner (tests / local) → do it now
  return J(200, { ok: true, job: id });
}
