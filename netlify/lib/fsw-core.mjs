// 🎭 Face Swap Studio — replaces a face in a photo with the face of a person from reference photos (Google Gemini image model).
// The page sends only a crop around the chosen face (+ 1-3 reference face crops); it blends the result back into the
// full-resolution photo on the phone. Photos are kept on the server only until the result is fetched, then deleted.
// Every run is logged (who, when, consent) without any image.
import { randomBytes } from "node:crypto";

const J = (s, o) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const str = (v, n) => String(v == null ? "" : v).slice(0, n);
const isImg = (s) => typeof s === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]/.test(s.slice(0, 40));
const RATIOS = ["1:1", "2:3", "3:2", "3:4", "4:3", "4:5", "5:4", "9:16", "16:9"];
const PART = 3500000;   // result is returned in parts (Netlify response limit is ~6 MB)
export const FSW_MODELS = ["gemini-3-pro-image-preview", "gemini-2.5-flash-image", "gemini-2.5-flash-image-preview"];

export async function fswAction(b, ctx) {
  const { store, app, t, rec, env } = ctx, ho = app === "admin", user = app + ":" + ((rec && rec.username) || "");
  const name = (rec && (rec.fullName || rec.name || rec.username)) || "";
  if (b.action === "fsw-status") return J(200, { ok: true, ai: !!(env && env.GEMINI_API_KEY), model: (env && env.GEMINI_IMAGE_MODEL) || "auto", ho });
  if (b.action === "fsw-start") {
    if (!env || !env.GEMINI_API_KEY) return J(400, { ok: false, error: "AI is not set up yet (GEMINI_API_KEY missing in Netlify)." });
    if (b.consent !== true) return J(400, { ok: false, error: "Tick the box to confirm everyone in the photo agreed." });
    const refs = (Array.isArray(b.refs) ? b.refs : []).slice(0, 3).filter(isImg);
    if (!isImg(b.target)) return J(400, { ok: false, error: "No photo" });
    if (!refs.length) return J(400, { ok: false, error: "Add at least one photo of the new person" });
    if (b.target.length > 4.4e6 || refs.some((r) => r.length > 1.6e6) || b.target.length + refs.reduce((s, r) => s + r.length, 0) > 5.4e6) return J(400, { ok: false, error: "Photos are too large" });
    const o = b.opts || {};
    const opts = { hair: o.hair === "ref" ? "ref" : "keep", expr: o.expr === "ref" ? "ref" : "keep", ratio: RATIOS.includes(o.ratio) ? o.ratio : "1:1", pos: str(o.pos, 120), others: !!o.others, note: str(o.note, 400), seed: +o.seed || 0 };
    // tidy: drop jobs older than 6 hours
    try { for (const k of await store.list("fsw:job:")) { const ts = parseInt(k.slice(8).slice(0, 8), 36); if (ts && t - ts > 6 * 3600e3) await store.delete(k); } } catch (e) { }
    const jid = t.toString(36) + randomBytes(3).toString("hex");
    await store.set("fsw:job:" + jid, { id: jid, user, state: "queued", at: t, msg: "Starting…", input: { target: b.target, refs, opts } });
    const L = (await store.get("fsw:log")) || [];
    L.unshift({ at: t, user, name, state: (rec && rec.state) || "", refs: refs.length, consent: true, purpose: str(b.purpose, 120), kind: "photo", engine: "gemini-call", job: jid });
    await store.set("fsw:log", L.slice(0, 500));
    const site = env.SITE_URL || env.URL;
    if (site && ctx.jobFetch) {
      try { const ac = new AbortController(); setTimeout(() => ac.abort(), 8000); await ctx.jobFetch(site + "/.netlify/functions/fswjob-background", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ job: jid }), signal: ac.signal }); return J(200, { ok: true, job: jid }); } catch (e) { }
    }
    await runFswJob(store, jid, ctx.aiFetch || fetch, env);   // no background runner → do it now
    return J(200, { ok: true, job: jid });
  }
  if (b.action === "fsw-job" || b.action === "fsw-part") {
    const k = "fsw:job:" + str(b.job, 30), j = await store.get(k);
    if (!j || j.user !== user) return J(404, { ok: false, error: "Job not found (it may have expired)" });
    if (b.action === "fsw-job") return J(200, { ok: true, job: { id: j.id, state: j.state, msg: j.msg, error: j.error || "", model: j.model || "", ms: j.ms || 0, parts: j.out ? Math.ceil(j.out.length / PART) : 0, note: j.note || "" } });
    if (!j.out) return J(400, { ok: false, error: "Not ready" });
    const i = Math.max(0, +b.i || 0), n = Math.ceil(j.out.length / PART), data = j.out.slice(i * PART, (i + 1) * PART);
    if (i >= n - 1) await store.delete(k);   // fetched → nothing kept on the server
    return J(200, { ok: true, i, n, data });
  }
  if (b.action === "fsw-note") {   // free engine runs on the phone — log it like a server run (no images)
    if (b.consent !== true) return J(400, { ok: false, error: "Consent needed" });
    const L = (await store.get("fsw:log")) || [];
    L.unshift({ at: t, user, name, state: (rec && rec.state) || "", refs: Math.min(9, +b.refs || 0), consent: true, purpose: str(b.purpose, 120), kind: b.kind === "video" ? "video" : "photo", engine: b.engine === "gemini" ? "gemini" : "free" });
    await store.set("fsw:log", L.slice(0, 500)); return J(200, { ok: true });
  }
  if (b.action === "fsw-log") {
    if (!ho) return J(403, { ok: false, error: "HO only" });
    return J(200, { ok: true, log: ((await store.get("fsw:log")) || []).slice(0, 300) });
  }
  return J(400, { ok: false, error: "Unknown action" });
}

function prompt(o, nRef) {
  const R = nRef > 1 ? "IMAGES 2-" + (nRef + 1) : "IMAGE 2";
  return [
    "You are a senior high-end photo retoucher doing a professional face replacement for a company marketing creative. Everyone shown has given consent.",
    "IMAGE 1 is the photo to edit. Change only ONE person: the one whose face is " + (o.pos || "in the centre") + " of IMAGE 1." + (o.others ? " Other people in IMAGE 1 must stay exactly as they are." : ""),
    R + " show the NEW person. Copy their facial identity exactly: face shape, jawline, chin, cheekbones, forehead, eyes (shape, colour, spacing, eyelids), eyebrows, nose, lips, ears, skin tone and texture, facial hair, freckles, moles and marks, and apparent age.",
    "Output IMAGE 1 with that person's face replaced by the new person's face, so the photo looks like an untouched, original photograph of the new person.",
    "Rules:",
    "1. Identity: anyone who knows the new person must recognise them instantly. Do not blend or average the two faces, and do not make the face more generic or more attractive.",
    "2. Pose: keep IMAGE 1's head position, size, angle, tilt and gaze direction. " + (o.expr === "ref" ? "Use the new person's natural expression from the reference photos, adapted to this pose." : "Keep IMAGE 1's facial expression (mouth, smile, eyes), performed by the new person's face."),
    "3. Hair: " + (o.hair === "ref" ? "use the new person's own hairstyle and hair colour, fitted naturally to the head, the lighting and the background." : "keep IMAGE 1's hairstyle, hairline, headwear, glasses and accessories unless they hide the face."),
    "4. Light: relight the new face to match IMAGE 1 exactly — light direction, softness, colour temperature, shadows, highlights, specular shine and the catch-lights in the eyes. Make the skin tone continuous with the neck, ears and hands (adjust them to the new person's skin tone if needed).",
    "5. Camera: match IMAGE 1's focus and depth of field, sharpness, lens perspective, noise/grain, compression and colour grade. The face must not be sharper, smoother or cleaner than the rest of the photo.",
    "6. Real skin: visible pores and fine natural texture, natural asymmetry. No smoothing, no beauty filter, no added makeup, no plastic, waxy or CGI look.",
    "7. Keep everything else unchanged: same framing, crop, zoom and aspect ratio. Background, body, clothes, hands, other people, text and logos stay identical to IMAGE 1.",
    "8. No visible seams, halos, colour patches, double edges or blur around the face, hairline, jaw, ears or neck.",
    o.note ? "Extra instruction from the user: " + o.note : "",
    "Return only the edited image.",
  ].filter(Boolean).join("\n");
}
const part = (d) => { const m = /^data:(image\/[a-z]+);base64,(.*)$/s.exec(d); return { inline_data: { mime_type: m[1], data: m[2] } }; };

async function pickModels(f, env) {
  const want = [env.GEMINI_IMAGE_MODEL].filter(Boolean).concat(FSW_MODELS);
  try {
    const r = await f("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", { headers: { "x-goog-api-key": env.GEMINI_API_KEY } });
    const j = await r.json(), have = (j.models || []).filter((m) => /image/i.test(m.name) && !/imagen/i.test(m.name) && (m.supportedGenerationMethods || []).includes("generateContent")).map((m) => m.name.replace(/^models\//, ""));
    if (have.length) {
      const extra = have.filter((m) => !want.includes(m)).sort((a, b) => (/pro/.test(b) - /pro/.test(a)) || b.localeCompare(a));
      return [...new Set(want.filter((m) => m === env.GEMINI_IMAGE_MODEL || have.includes(m)).concat(extra))].slice(0, 4);
    }
  } catch (e) { }
  return [...new Set(want)];
}

export async function runFswJob(store, jid, f, env) {
  const k = "fsw:job:" + jid, j = await store.get(k);
  if (!j || j.state === "done" || !j.input) return;
  const t0 = Date.now(), set = async (o) => { Object.assign(j, o); await store.set(k, j); };
  await set({ state: "running", msg: "Replacing the face with AI…" });
  const { target, refs, opts } = j.input;
  const parts = [{ text: prompt(opts, refs.length) }, { text: "IMAGE 1 — the photo to edit:" }, part(target)];
  refs.forEach((r, i) => { parts.push({ text: "IMAGE " + (i + 2) + " — reference photo of the new person:" }); parts.push(part(r)); });
  let lastErr = "";
  for (const m of await pickModels(f, env)) {
    for (const big of /pro|-3/.test(m) ? [true, false] : [false]) {
      const gc = { responseModalities: ["TEXT", "IMAGE"], imageConfig: Object.assign({ aspectRatio: opts.ratio }, big ? { imageSize: "2K" } : {}) };
      if (opts.seed) gc.seed = opts.seed;
      let r, x;
      for (let tries = 0; tries < 2; tries++) {
        try {
          r = await f(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY }, body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig: gc }) });
          x = await r.json().catch(() => ({}));
        } catch (e) { lastErr = String(e.message || e); r = null; }
        if (r && r.status === 429 && tries === 0) { await new Promise((ok) => setTimeout(ok, 5000)); continue; }
        break;
      }
      if (!r) continue;
      if (!r.ok) { lastErr = (x.error && x.error.message) || "HTTP " + r.status; if (r.status === 400 && big) continue; if (r.status === 429 && /limit: ?0\b/.test(lastErr)) lastErr = "QUOTA: Gemini image editing needs billing on this Google account (free tier = 0 images). " + lastErr; break; }
      const c = (x.candidates || [])[0] || {}, ps = (c.content && c.content.parts) || [];
      const img = ps.find((p) => p.inlineData || p.inline_data), txt = ps.map((p) => p.text || "").join(" ").trim();
      if (img) {
        const d = img.inlineData || img.inline_data;
        await set({ state: "done", msg: "Done", model: m, ms: Date.now() - t0, note: txt.slice(0, 300), out: "data:" + (d.mimeType || d.mime_type || "image/png") + ";base64," + d.data, input: null });
        return;
      }
      const why = (x.promptFeedback && x.promptFeedback.blockReason) || c.finishReason || "";
      lastErr = (txt || "The AI returned no image") + (why ? " (" + why + ")" : "");
      break;   // the model answered but refused → try the next model
    }
  }
  await set({ state: "error", msg: "Failed", error: lastErr.slice(0, 400) || "AI busy — try again", input: null });
}
