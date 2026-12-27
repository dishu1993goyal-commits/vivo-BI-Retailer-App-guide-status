// 🏠 Personal tools (HO admin app only) — the AI half of 🏠 Home Build Copilot, 📅 Life Admin Radar and 📖 Story Studio.
// The pages keep their own data on the phone (localStorage). Each AI request runs as a short-lived background job (pvjob:<id>,
// deleted when the page has read the answer) because a picture + a long answer takes longer than the 26-second web request limit.
import { routerChat } from "./router-core.mjs";
import { randomBytes } from "node:crypto";

const J = (s, o) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const s = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n || 200);
const IST = 19800000;
const istDay = (t) => new Date(t + IST).toISOString().slice(0, 10);
const DAILY = 80;
function jsonOf(t) { try { const x = String(t || "").replace(/```(json)?/g, ""); return JSON.parse(x.slice(x.indexOf("{"), x.lastIndexOf("}") + 1)); } catch (e) { return null; } }
const imgs = (L) => (Array.isArray(L) ? L : []).filter((u) => typeof u === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(u.slice(0, 40) + "A") && u.length < 2.2e6).slice(0, 4);

async function ai(ctx, system, text, images, maxTokens) {
  const bg = !!ctx.bg, budgetMs = bg ? 240000 : 24000, callMs = bg ? 90000 : 22000;
  const { env, aiFetch, askAI } = ctx;
  if (images.length) {
    if (!env || !env.__AIR) return { ok: false, error: "Reading pictures needs an AI that reads images. Add a Gemini key in 🔀 AI Router." };
    const x = await routerChat(env.__AIR, { task: "vision", system, messages: [{ role: "user", content: text }], images, json: true, maxTokens: maxTokens || 2400, temperature: 0.4 }, aiFetch, { budgetMs, callMs, log: env.__AIRLOG });
    return x && x.ok ? { ok: true, j: jsonOf(x.text) } : { ok: false, error: (x && x.error) || "AI busy — try again" };
  }
  const r = await askAI(env, text, "-", [], aiFetch, { system, label: "INPUT", maxTokens: maxTokens || 2400, json: true, raw: true, task: "think", budgetMs, callMs, qMax: 6000 });
  return r && r.ok ? { ok: true, j: jsonOf(r.text) } : { ok: false, error: r && r.notConfigured ? "AI is not set up yet" : "AI busy — try again" };
}

const HOME_SYS = `You are an experienced Indian interior designer and carpenter-estimator helping a family in India plan home work (almirah / wardrobe, modular kitchen, TV unit, doors, bathroom, room makeover). Work in feet and inches, Indian materials and brands (BWP / MR plywood, HDHMR, laminates / mica such as Merino, Greenlam, Century, Royale Touche, Lexus; hardware such as Hettich, Hafele, Ebco), and 2026 Indian prices in rupees (give ranges when unsure, never fake precision).
Reply ONLY with JSON: {"summary":"2 sentences on the space and what fits","options":[{"name":"short catchy name","look":"1-2 sentences","palette":["#hex","#hex","#hex"],"laminate":"finish / shade idea (brand shade if you know one, else describe)","hardware":"key hardware","cost_low":number,"cost_high":number,"why":"who this suits"}],"materials":[{"item":"","spec":"","qty":number,"unit":"sheet|sqft|rft|pcs|set|job","rate_low":number,"rate_high":number}],"cutlist":[{"part":"","w_in":number,"h_in":number,"qty":number,"material":""}],"checks":["things to measure or confirm before ordering"],"carpenter_brief":"a short work brief in simple Hindi-English the carpenter can follow"}
3 options. Materials for the recommended option (the first one). Cut list for the main carcass parts only (sides, top, bottom, shelves, shutters, back), sizes in inches from the given dimensions; skip it if no dimensions were given.`;
const QUOTE_SYS = `You check a carpenter / contractor quotation for a family in India against fair 2026 Indian market rates. Reply ONLY with JSON: {"verdict":"fair|a bit high|too high|incomplete","total_quoted":number|null,"fair_low":number|null,"fair_high":number|null,"lines":[{"item":"","quoted":number|null,"fair_low":number|null,"fair_high":number|null,"note":"short: ok / high / missing spec / ask for brand"}],"missing":["things the quote should state but doesn't: brand of ply, thickness, laminate both sides, edge banding, hardware brand, labour, transport, GST, warranty"],"ask":["3-5 polite questions to ask the carpenter"]}. Use only what the quote shows; say when you can't read a line.`;
const LIFE_SYS = `You read household documents for a family in India — utility bills, insurance policies, product warranty cards and invoices, vehicle papers (insurance, PUC, RC), subscriptions, school fee receipts, ID documents (Aadhaar, PAN, passport, driving licence) — and pull out what needs a date reminder.
Reply ONLY with JSON: {"items":[{"type":"bill|insurance|warranty|vehicle|id|subscription|fee|loan|other","title":"short name e.g. Electricity bill · Bihar DISCOM","provider":"","ref_last4":"only the LAST 4 characters of any policy / account / ID number, never the full number","amount":number|null,"due":"YYYY-MM-DD or empty","renew":"YYYY-MM-DD or empty (expiry / renewal / warranty end)","repeat":"monthly|quarterly|yearly|once","note":"one line: what to do and when"}]}.
Never return a full ID, Aadhaar, PAN, card or account number. Dates must be real calendar dates; if only a period is shown, compute the end. If nothing useful is visible, return {"items":[]}.`;
const STORY_SYS = `You write warm, age-appropriate bedtime stories for a young child in India, starring the child by first name. Simple words, short sentences, gentle humour, a kind lesson, no scary or violent parts, no brands, nothing romantic. Indian settings and names are welcome.
Reply ONLY with JSON: {"title":"","pages":[{"text":"2-4 short sentences","emoji":"1-3 emoji that picture the page","bg":"#hex soft pastel","scene":"one of: forest, sea, sky, space, home, bedroom, school, garden, village, city, festival, rain, snow, farm, park, night, party","cast":"2-3 emoji: the characters on this page, the hero first (a child emoji)","pic":"one English sentence describing this page's picture for an illustrator: soft colourful children's book style, no text in the picture"}],"moral":"one line","questions":["2 gentle questions to talk about after the story"]}.`;
const PIC_STYLE = "Children's picture-book illustration, soft pastel watercolour, warm light, cute rounded characters, Indian setting where it fits, gentle and happy, no text, no letters, no logos, no real people. ";
const IMG_MODELS = ["gemini-2.5-flash-image", "gemini-3-pro-image-preview", "gemini-2.5-flash-image-preview"];
// 🎨 one picture for a story page (Gemini image model; needs a Gemini key with billing — about ₹3–4 a picture)
async function storyPic(ctx, prompt) {
  const env = ctx.env || {}, f = ctx.aiFetch || fetch, keys = [];
  try { const cfg = env.__AIR && env.__AIR.prov ? env.__AIR : null; (((cfg && cfg.prov) || {}).gemini || { keys: [] }).keys.forEach((k) => { if (k && !keys.includes(k)) keys.push(k); }); } catch (e) { }
  if (env.GEMINI_API_KEY && !keys.includes(env.GEMINI_API_KEY)) keys.unshift(env.GEMINI_API_KEY);
  if (!keys.length) return { ok: false, error: "AI pictures need a Google Gemini key — add one in 🔀 AI Router." };
  let last = "";
  for (const key of keys.slice(0, 3)) for (const model of [env.GEMINI_IMAGE_MODEL].filter(Boolean).concat(IMG_MODELS)) {
    let r, x;
    try { r = await f(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": key }, body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: PIC_STYLE + "Portrait 3:4 picture. " + prompt }] }], generationConfig: { responseModalities: ["TEXT", "IMAGE"] } }) }); x = await r.json().catch(() => ({})); } catch (e) { last = String(e.message || e); continue; }
    if (!r.ok) { last = (x.error && x.error.message) || "HTTP " + r.status; if (r.status === 429 && /limit: ?0\b/.test(last)) { last = "AI pictures need billing switched on for the Google Gemini key (the free tier allows 0 pictures)."; break; } if (r.status === 404 || r.status === 400) continue; if (r.status === 429 || r.status === 403) break; continue; }
    const c = (x.candidates || [])[0] || {}, img = ((c.content && c.content.parts) || []).find((p) => p.inlineData || p.inline_data);
    if (img) { const d = img.inlineData || img.inline_data; return { ok: true, data: { img: "data:" + (d.mimeType || d.mime_type || "image/png") + ";base64," + d.data } }; }
    last = "The AI returned no picture" + (c.finishReason ? " (" + c.finishReason + ")" : "");
  }
  return { ok: false, error: last.slice(0, 300) || "AI busy — try again" };
}

// the AI work of one request → { ok, data } | { ok:false, error }   (runs in pvjob-background: up to 15 minutes, no 26-second limit)
export async function pvRun(b, ctx) {
  const { t } = ctx, a = b.action;
  let r;
  if (a === "pv-home-plan") {
    const txt = "Space: " + s(b.room, 60) + ". Size: " + s(b.size, 80) + ". Style / colours wanted: " + s(b.style, 200) + ". Budget: " + s(b.budget, 60) + ". Notes: " + s(b.notes, 800) + (imgs(b.images).length ? "\nThe photos show the current space." : "");
    r = await ai(ctx, HOME_SYS, txt, imgs(b.images), 3200);
    if (r.ok && (!r.j || !Array.isArray(r.j.options))) r = { ok: false, error: "AI reply couldn't be read — try again" };
  } else if (a === "pv-home-quote") {
    const txt = "Work planned: " + s(b.plan, 600) + "\nQuotation text (may be empty if only a photo):\n" + String(b.quote || "").slice(0, 5000);
    r = await ai(ctx, QUOTE_SYS, txt, imgs(b.images), 2200);
    if (r.ok && (!r.j || !Array.isArray(r.j.lines))) r = { ok: false, error: "AI reply couldn't be read — try again" };
  } else if (a === "pv-life-read") {
    const txt = "Today is " + istDay(t) + ". " + (String(b.text || "").trim() ? "Text of the document(s):\n" + String(b.text).slice(0, 5000) : "Read the document photo(s).");
    r = await ai(ctx, LIFE_SYS, txt, imgs(b.images), 1800);
    if (r.ok && (!r.j || !Array.isArray(r.j.items))) r = { ok: false, error: "AI reply couldn't be read — try again" };
    if (r.ok) r.j.items = r.j.items.slice(0, 20).map((x) => Object.assign({}, x, { ref_last4: s(x.ref_last4, 12).replace(/[^A-Za-z0-9]/g, "").slice(-4) }));
  } else if (a === "pv-story") {
    const lang = { hi: "Hindi (Devanagari script)", en: "simple English", both: "Hinglish — easy Hindi and English mixed, Roman script" }[b.lang] || "simple English";
    const txt = "Child's first name: " + s(b.name, 30) + ". Age: " + s(b.age, 10) + ". Language: " + lang + ". Theme / setting: " + s(b.theme, 200) + ". Lesson: " + s(b.lesson, 120) + ". Pages: " + Math.max(4, Math.min(10, +b.pages || 6)) + ". Other characters or favourite things: " + s(b.extra, 200);
    r = await ai(ctx, STORY_SYS, txt + (b.tpl ? ". Story style: " + s(b.tpl, 300) : ""), [], 3200);
    if (r.ok && (!r.j || !Array.isArray(r.j.pages) || !r.j.pages.length)) r = { ok: false, error: "AI reply couldn't be read — try again" };
  } else if (a === "pv-pic") {
    return storyPic(ctx, s(b.text, 600));
  } else return { ok: false, error: "Unknown action" };
  return r.ok ? { ok: true, data: r.j } : { ok: false, error: r.error };
}
export async function runPvJob(ctx, id) {
  const { store } = ctx, k = "pvjob:" + id, j = await store.get(k);
  if (!j || j.st !== "run") return;
  let out; try { out = await pvRun(j.b, Object.assign({}, ctx, { bg: true, t: Date.now() })); } catch (e) { out = { ok: false, error: "AI error — try again" }; }
  if (out.ok) { const ck = "pv:n:" + istDay(Date.now()) + ":" + j.key, used = ((await store.get(ck)) || { n: 0 }).n; await store.set(ck, { n: used + 1 }); }
  await store.set(k, { key: j.key, at: j.at, st: out.ok ? "done" : "fail", data: out.data || null, error: out.error || "", end: Date.now() });
}

// pv-home-plan / pv-home-quote / pv-life-read / pv-story → start a background job { job };  pv-poll { job } → { st, data, error }
export async function pvAction(b, ctx) {
  const { store, t, app, key } = ctx, a = b.action;
  if (app !== "admin") return J(403, { ok: false, error: "Personal tools are only in the Admin app." });
  if (a === "pv-poll") {
    const id = String(b.job || ""); if (!/^[a-z0-9]{10,40}$/.test(id)) return J(400, { ok: false, error: "Bad job" });
    const j = await store.get("pvjob:" + id); if (!j || j.key !== key) return J(404, { ok: false, error: "Not found — try again" });
    if (j.st === "run" && t - j.at > 6 * 60e3) return J(200, { ok: true, st: "fail", error: "The AI didn't answer in time — try again" });
    if (j.st !== "run") { try { await store.delete("pvjob:" + id); } catch (e) { } }
    return J(200, { ok: true, st: j.st, data: j.data || null, error: j.error || "" });
  }
  if (!["pv-home-plan", "pv-home-quote", "pv-life-read", "pv-story", "pv-pic"].includes(a)) return J(400, { ok: false, error: "Unknown action" });
  const ck = "pv:n:" + istDay(t) + ":" + key, used = ((await store.get(ck)) || { n: 0 }).n;
  if (used >= DAILY) return J(429, { ok: false, error: "Daily limit for personal AI reached — try tomorrow." });
  const id = randomBytes(9).toString("hex"), body = { action: a, room: b.room, size: b.size, style: b.style, budget: b.budget, notes: b.notes, plan: b.plan, quote: b.quote, text: b.text, name: b.name, age: b.age, lang: b.lang, theme: b.theme, lesson: b.lesson, pages: b.pages, extra: b.extra, tpl: b.tpl, images: imgs(b.images) };
  await store.set("pvjob:" + id, { key, at: t, st: "run", b: body });
  if (ctx.jobFetch && ctx.siteUrl) {
    const ac = new AbortController(); setTimeout(() => ac.abort(), 6000);
    try { await ctx.jobFetch(ctx.siteUrl + "/.netlify/functions/pvjob-background", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ job: id }), signal: ac.signal }); } catch (e) { }
  } else await runPvJob(ctx, id);   // tests / local: run in place
  return J(200, { ok: true, job: id });
}
