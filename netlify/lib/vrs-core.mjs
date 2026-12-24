// 🧾 VRS invoice studio (HO) — design and legal check of the invoice for vivo exclusive stores (COCO / FOCO) with the V-Shield plan of Garantie.
// The page does the drawing, the tax arithmetic and the legal check itself. The server keeps the work and asks the AI:
//   vrs:cos        { list: [state companies / franchisees], at, by }        shared by HO
//   vrs:tpl        { list: [{ id, name, T, at, by }] }                      shared by HO
//   vrs:chk        { …points ticked before go-live }                        shared by HO
//   vrs:w:<user>   { sale, look, com, ans, at }                             the draft of one user
//   vrs-ai  mode design: a description → designs from the page's building blocks · look: a picture → the same · read: a picture of an invoice → its fields for the legal check (nothing is stored)
import { readImages } from "./schemecalc-core.mjs";
import { aiKeys } from "./aff-core.mjs";

const J = (s, o) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const str = (v, n) => String(v == null ? "" : v).slice(0, n);
function parse(t) {
  const s = String(t || "").replace(/```(?:json)?/gi, "").trim(), a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch (e) { return null; }
}
const BLOCKS = `BUILDING BLOCKS (the only allowed values)
"head": "plain" logo left, title right | "band" coloured band with white title | "center" logo and title in the middle | "split" big title left, logo right | "under" thick line below
"table": "lines" | "zebra" | "boxed" | "dark" dark head row | "tint" light coloured head row
"items": "full" 10 columns | "mid" 5 columns | "list" cards without a table
"box": "none" | "line" thin frames | "soft" tinted boxes | "card" white cards on a light page | "top" coloured line above each block
"total": "bar" filled bar | "big" very large amount | "line" between two lines | "pill" round bar in the accent colour
"deco": "none" | "topbar" | "corner" | "wave" | "dots" | "frame" | "stripe"
"side": "none" | "left" | "right" dark side panel; then "sideBlocks" is a list of 2 to 4 of seller, bill, ship, pay
"radius": 0 to 20 · "bg": page colour, white or a very light colour
"above": rows of blocks above the items, from: seller, bill, ship, meta (invoice number, date, place of supply)
"below": rows of blocks below the items, from: pay, totals, words (amount in words), plan (V-Shield box), hsum (tax by HSN), terms, qr, sign, thanks
"font": "manrope" modern | "outfit" round, friendly | "franklin" newspaper, serious | "fraunces" elegant serif | "plex" typewriter | "base" neutral | "arial" | "times"
"lang": "en" | "hi" | "bi" English and Hindi together
"main": dark colour for titles and filled areas (white text must be readable on it) · "acc": second colour`;
const ONE = `{"name":"at most 4 words","why":"one short plain sentence","main":"#1F3A8A","acc":"#B45309","font":"manrope","lang":"en","off":[],"spec":{"head":"band","table":"zebra","items":"full","box":"soft","total":"bar","deco":"none","side":"none","sideBlocks":[],"radius":8,"bg":"#FFFFFF","above":[["seller","bill","ship","meta"]],"below":[["pay","totals"],["words"],["plan"],["terms","qr","sign"]]}}`;
const SYS_DESIGN = `VRS_DESIGN
You design tax invoices for mobile phone stores in India. You never write HTML: you choose from building blocks, the app draws the invoice and puts in every field the law asks for.
${BLOCKS}
Rules: use each block at most once. "off" may only hold: mrp, words, hsum, loy, saved, copy. Never leave out seller, bill, ship, meta, totals, pay, terms or sign. Make the designs clearly different from each other in head, table, box, side and colours. If the user names a well-known company's look, take only the mood, not its layout or logo. Follow the user's wishes about colours, size of the text and language.
Answer ONLY JSON: {"designs":[${ONE}]}`;
const ASK_LOOK = `VRS_LOOK
The picture shows an invoice or a bill. Describe only its LOOK with these building blocks, so that an app can draw a new invoice in a similar style. Never return names, numbers, addresses or logos from the picture.
${BLOCKS}
Also give "labels": the printed field labels you see (for example "Invoice No", "IMEI", "HSN"), at most 40, labels only and no values.
Answer ONLY JSON: {"design":${ONE},"labels":["…"]}`;
const ASK_READ = `VRS_READ
Read this invoice exactly as printed. Never guess and never correct: if something isn't printed, give "" (or false). Amounts as plain numbers without commas.
Answer ONLY JSON: {"title":"","copyMark":"","sellerName":"","sellerAddress":"","sellerGstin":"","sellerCin":"","sellerPhone":"","sellerEmail":"","logo":"brand of the logo or empty","invoiceNo":"","date":"","buyerName":"","buyerAddress":"","buyerState":"","buyerGstin":"","shipTo":"","placeOfSupply":"","reverseCharge":"","items":[{"name":"","hsn":"","qty":"","unit":"","imei":"","mrp":"","rate":"","discount":"","taxable":"","gstRate":"","cgst":"","sgst":"","igst":"","amount":""}],"taxableTotal":"","cgstTotal":"","sgstTotal":"","igstTotal":"","roundOff":"","total":"","totalInWords":"","payments":[{"mode":"","reference":"","amount":""}],"irn":"","qrCode":false,"signature":false,"customerCare":"","terms":[""],"planText":"text about an extended warranty, protection plan or insurance, or empty"}`;
const cut = (o, d = 0) => (o == null ? o : typeof o === "string" ? str(o, 400) : typeof o !== "object" ? o : d > 6 ? null : Array.isArray(o) ? o.slice(0, 60).map((x) => cut(x, d + 1)) : Object.fromEntries(Object.entries(o).slice(0, 60).map(([k, v]) => [str(k, 40), cut(v, d + 1)])));

export async function vrsAction(b, ctx) {
  if (ctx.app !== "admin") return J(403, { ok: false, error: "Only for the HO team." });
  if (ctx.rec && ctx.rec.linkOnly) return J(403, { ok: false, error: "Not available on a shared link." });
  const { store, env = {} } = ctx, by = (ctx.rec && (ctx.rec.fullName || ctx.rec.username)) || ctx.who || "HO", user = str((ctx.rec && ctx.rec.username) || ctx.key || "ho", 60).toLowerCase().replace(/[^a-z0-9._-]/g, "_");
  if (b.action === "vrs-get") {
    const [cos, tpl, chk, w] = await Promise.all(["vrs:cos", "vrs:tpl", "vrs:chk", "vrs:w:" + user].map((k) => store.get(k)));
    return J(200, { ok: true, cos: (cos && cos.list) || null, cosAt: cos && cos.at, cosBy: cos && cos.by, tpl: (tpl && tpl.list) || [], chk: (chk && chk.v) || {}, work: w || null });
  }
  if (b.action === "vrs-set") {
    const k = str(b.k, 10), v = b.v, at = Date.now(), size = JSON.stringify(v || null).length;
    if (k === "cos") { if (!Array.isArray(v) || size > 4e5) return J(400, { ok: false, error: "The company list is too big." }); await store.set("vrs:cos", { list: v.slice(0, 1500).map((c) => cut(c)), at, by }); return J(200, { ok: true, at, by }); }
    if (k === "chk") { await store.set("vrs:chk", { v: cut(v) || {}, at, by }); return J(200, { ok: true }); }
    if (k === "work") { if (size > 1.6e6) return J(400, { ok: false, error: "The logos are too big. Use pictures below 400 KB." }); await store.set("vrs:w:" + user, Object.assign({}, v, { at })); return J(200, { ok: true, at }); }
    if (k === "tpl") {
      const L = ((await store.get("vrs:tpl")) || {}).list || [], id = str(v && v.id, 30);
      if (v && v.del) { const N = L.filter((x) => x.id !== id); await store.set("vrs:tpl", { list: N }); return J(200, { ok: true, tpl: N }); }
      if (!v || !v.T || size > 9e5) return J(400, { ok: false, error: "This template is too big. Use smaller logos." });
      const N = [{ id: id || "t" + at.toString(36), name: str(v.name, 60) || "My template", T: v.T, at, by }].concat(L.filter((x) => x.id !== id)).slice(0, 40); await store.set("vrs:tpl", { list: N }); return J(200, { ok: true, tpl: N });
    }
    return J(400, { ok: false, error: "Unknown part" });
  }
  if (b.action === "vrs-ai") {
    if (b.mode === "design") {
      const n = Math.max(1, Math.min(6, Math.round(+b.n) || 3)), q = str(b.text, 1500).trim(); if (q.length < 3) return J(400, { ok: false, error: "Describe the invoice in a few words." });
      const r = await ctx.askAI(env, `Make ${n} different designs.`, "WISH OF THE USER: " + q + (b.now ? "\nPRESENT DESIGN (change only what the wish asks): " + str(JSON.stringify(b.now), 1800) : ""), [], ctx.aiFetch, { system: SYS_DESIGN, label: "INVOICE", json: true, raw: true, maxTokens: 3600, ctxMax: 6000, budgetMs: 40000, callMs: 28000 });
      const j = r && r.ok ? parse(r.text) : null, D = j && Array.isArray(j.designs) ? j.designs.filter((x) => x && x.spec) : j && j.spec ? [j] : [];
      return D.length ? J(200, { ok: true, designs: cut(D.slice(0, 6)), model: r.model || "" }) : J(200, { ok: false, error: (r && r.error) || "The AI gave no usable design. Please try again.", notConfigured: !!(r && r.notConfigured) });
    }
    if (b.mode === "look" || b.mode === "read") {
      const im = (Array.isArray(b.imgs) ? b.imgs : []).filter((x) => typeof x === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(x)).slice(0, 3); if (!im.length || im.join("").length > 5.2e6) return J(400, { ok: false, error: "Choose a clear picture or PDF of the invoice." });
      const look = b.mode === "look", r = await readImages(await aiKeys(store, env), env, im, ctx.aiFetch || fetch, look ? ASK_LOOK : ASK_READ, { timeout: 45000, maxModels: 3, prefer: "gemini", accept: (t) => { const j = parse(t); return !!j && (look ? !!j.design : "sellerName" in j); } });
      if (!r.ok) return J(200, { ok: false, error: "The AI couldn't read the picture: " + str(r.error, 200) });
      return J(200, { ok: true, r: cut(parse(r.text)) });
    }
  }
  return J(400, { ok: false, error: "Unknown action" });
}
