// ✏️ Doc Editor (AI) — edit text, pictures and icons in PDFs and images, keeping the original look.
// The page does the layout work on the phone (pdf.js text + fonts, on-device OCR, background repair, exports).
// The server only does two AI jobs, nothing is stored:
//   de-read  photo / scanned page + the OCR lines → corrected text, bold/italic/serif per line, lines the OCR missed (with boxes)
//   de-ai    "change all dates to …", "translate to Hindi", "fix spelling" → new text for the lines that change
import { readImages } from "./schemecalc-core.mjs";
import { aiKeys } from "./aff-core.mjs";

const J = (s, o) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const str = (v, n) => String(v == null ? "" : v).slice(0, n);
function parse(t) {
  const s = String(t || "").replace(/```(?:json)?/gi, "").trim(), a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch (e) { return null; }
}
const box = (b) => (Array.isArray(b) && b.length === 4 && b.every((v) => typeof v === "number" && v >= 0 && v <= 1000) ? b.map((v) => Math.round(v)) : null);

const READ = (lines) => `DOCEDIT_READ
You are checking a document image for an editor. Below are the text lines an OCR engine found, each with an id and its box [x, y, width, height] on a 0-1000 scale of the image width / height.
OCR LINES (JSON): ${JSON.stringify(lines)}
Do this:
1. For every OCR line, give the exact text as printed in the image (fix OCR mistakes: missing or wrong letters, ₹ signs, numbers, punctuation; keep the original language and spelling; never translate or rephrase). If an OCR line is not real text (noise, part of a picture or table border), set "drop": true.
2. For each line also say: "bold" true/false, "italic" true/false, "serif" true/false (serif typeface like Times), "mono" true/false, and "font": the most likely typeface name (e.g. Calibri, Arial, Helvetica, Times New Roman, Georgia, Montserrat, Poppins, Roboto, Open Sans, Futura, Gotham) or "" if unsure.
3. List printed text lines the OCR MISSED (e.g. table cells, small labels, text on coloured or dark areas, logos' words) in "extra", one entry per line of text, with "box": [ymin, xmin, ymax, xmax] on a 0-1000 scale, tight around the letters, plus the same style flags. Do not repeat lines already in the OCR list.
Answer ONLY JSON: {"lines":[{"id":"…","text":"…","bold":false,"italic":false,"serif":false,"mono":false,"font":"","drop":false}],"extra":[{"text":"…","box":[0,0,0,0],"bold":false,"italic":false,"serif":false,"mono":false,"font":""}]}`;

const CMD_SYS = `DOCEDIT_CMD
You edit the text of a document for an editor that keeps the original layout. You get the document's text lines (id + text) and the user's instruction.
Rules: change only what the instruction asks. Keep each line on its own (one line in → one line out, same id). Keep lengths close to the original where possible so the layout still fits. Keep names, numbers, codes and formatting unless the instruction is about them. Translations: natural, short, professional.
Answer ONLY JSON: {"changes":[{"id":"…","text":"new text"}],"note":"one short sentence on what you changed"}. Leave out lines that don't change.`;

export async function deAction(b, ctx) {
  const env = ctx.env || {};
  if (b.action === "de-read") {
    const img = typeof b.img === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(b.img) ? b.img : "";
    if (!img || img.length > 4.5e6) return J(400, { ok: false, error: "No page image" });
    const lines = (Array.isArray(b.lines) ? b.lines : []).slice(0, 300).map((l) => ({ id: str(l.id, 12), text: str(l.text, 300), box: (Array.isArray(l.box) ? l.box : []).slice(0, 4).map((v) => Math.round(+v || 0)) }));
    const keys = await aiKeys(ctx.store, env);
    const r = await readImages(keys, env, [img], ctx.aiFetch || fetch, READ(lines), { timeout: 45000, maxModels: 3, prefer: "gemini", accept: (t) => !!parse(t) });
    if (!r.ok) return J(200, { ok: false, error: "AI couldn't read the page: " + str(r.error, 200) });
    const j = parse(r.text) || {};
    const flags = (x) => ({ bold: !!x.bold, italic: !!x.italic, serif: !!x.serif, mono: !!x.mono, font: str(x.font, 40) });
    return J(200, {
      ok: true,
      lines: (Array.isArray(j.lines) ? j.lines : []).slice(0, 300).map((x) => Object.assign({ id: str(x.id, 12), text: str(x.text, 300), drop: !!x.drop }, flags(x))),
      extra: (Array.isArray(j.extra) ? j.extra : []).slice(0, 200).map((x) => Object.assign({ text: str(x.text, 300), box: box(x.box) }, flags(x))).filter((x) => x.text.trim() && x.box),
    });
  }
  if (b.action === "de-ai") {
    const cmd = str(b.cmd, 600).trim(); if (!cmd) return J(400, { ok: false, error: "Write what to change" });
    const items = (Array.isArray(b.items) ? b.items : []).slice(0, 600).map((x) => ({ id: str(x.id, 12), text: str(x.text, 400) })).filter((x) => x.text.trim());
    if (!items.length) return J(400, { ok: false, error: "No text on these pages" });
    if (!ctx.askAI) return J(400, { ok: false, error: "AI is not set up yet." });
    const r = await ctx.askAI(env, cmd, JSON.stringify(items), [], ctx.aiFetch, { system: CMD_SYS, label: "DOCUMENT LINES (JSON)", json: true, raw: true, maxTokens: 6000, ctxMax: 60000, budgetMs: 40000, callMs: 30000 });
    if (!r.ok) return J(200, { ok: false, error: r.error || "AI didn't answer — try again" });
    const j = parse(r.text); if (!j) return J(200, { ok: false, error: "The AI answer wasn't readable — try again" });
    const ids = new Set(items.map((x) => x.id));
    return J(200, { ok: true, note: str(j.note, 300), changes: (Array.isArray(j.changes) ? j.changes : []).filter((c) => c && ids.has(String(c.id))).map((c) => ({ id: String(c.id), text: str(c.text, 600) })) });
  }
  return J(400, { ok: false, error: "Unknown action" });
}
