// 🪄 AI Creative Studio — a person's pieces of work (brief + what was read), the one-pagers and slides they changed, and the AI that writes the brief.
// Everything is kept per person, so the web portal and the app show the same. Uploaded files themselves are never stored: only the brief,
// the prompt, the file names and a short digest (counted figures, first rows) for the AI dashboard.
//   acs-list {}                          → { items: [{ id, n, at, files, decks, docs }] }
//   acs-get { id }  · acs-set { id, n, F, prompt, files, dig, decks } · acs-del { id }
//   acs-doc-list / -get / -set / -del { p, … }          one-pagers changed in the editor
//   acs-sl-list / -get / -set / -del { p, d, … }        slides changed in the editor (d = deck)
//   acs-pic-list { p } · acs-pic-get { p, id } · acs-pic-set { p, id, n, md, src } · acs-pic-ix { p, L, col }   banners and pictures of the long pages
//   acs-brief { text, facts, prompt, files }  → { brief, cut }   the AI writes the brief, only from what it got
//   acs-see { images: [dataUrl], name }       → { text }         the AI reads pictures and scanned pages
// Storage: acs:ix:<who> [..]  acs:p:<who>:<id>  acs:dx:<who>:<p> [..]  acs:d:<who>:<p>:<id>  acs:sx:<who>:<p>:<d> [..]  acs:s:<who>:<p>:<d>:<id>  acs:px:<who>:<p> {L,col}  acs:pic:<who>:<p>:<id>
import { J, S, one, arr, jsonOf, textAI, seeAI, quota } from "./ai-help.mjs";
const cid = (v) => String(v || "").replace(/[^\w-]/g, "").slice(0, 60);
const TXT = { n: 90, short: 40, tag: 150, big: 110, sum: 700, why: 420, who: 140, by: 80, ct: 120, date: 40, ref: 40, cta: 110, note: 220, q: 260, src: 220, th: 14, f: 14, kind: 20 };
const ROWS = { kpi: 3, pts: 3, steps: 2, cmp: 3, ms: 2, sec: 2, faq: 2 }, LIST = ["ins", "risk", "next", "g"], MAXR = { kpi: 8, pts: 8, steps: 6, cmp: 6, ms: 8, sec: 10, faq: 5, ins: 8, risk: 6, next: 8, g: 6 };
export function cleanBrief(x) {
  const o = {}; if (!x || typeof x !== "object") return o;
  for (const k in TXT) if (typeof x[k] === "string") o[k] = S(x[k], TXT[k]);
  for (const k in ROWS) if (Array.isArray(x[k])) o[k] = arr(x[k], MAXR[k], (r) => (Array.isArray(r) ? r.slice(0, ROWS[k]).map((v) => one(v, 360)) : typeof r === "string" ? [one(r, 360)] : null)).filter((r) => r.some(Boolean));
  for (const k of LIST) if (Array.isArray(x[k])) o[k] = arr(x[k], MAXR[k], (v) => one(v, 260));
  if (Array.isArray(x.charts)) o.charts = arr(x.charts, 8, (c) => (c && typeof c === "object" ? { t: one(c.t, 90), k: cid(c.k).slice(0, 12), u: one(c.u, 24), s: Array.isArray(c.s) ? c.s.slice(0, 3).map((v) => one(v, 30)) : undefined, rows: arr(c.rows, 24, (r) => (Array.isArray(r) ? r.slice(0, 5).map((v) => one(v, 60)) : null)).filter((r) => r[0] || r[1]) } : null)).filter((c) => c.rows.length);
  if (x.tbl && typeof x.tbl === "object" && Array.isArray(x.tbl.rows)) o.tbl = { t: one(x.tbl.t, 90), rows: arr(x.tbl.rows, 16, (r) => (Array.isArray(r) ? r.slice(0, 5).map((v) => one(v, 60)) : null)) };
  return o;
}
function cleanDigest(d) {   // for the AI dashboard: text parts and counted tables, kept small
  if (!d || typeof d !== "object") return null;
  const secs = arr(d.sections, 10, (x) => (x && typeof x === "object" ? { name: one(x.name, 80), text: S(x.text, 9000), tables: arr(x.tables, 6, (t) => (t && Array.isArray(t.head) ? { name: one(t.name, 80), head: t.head.slice(0, 14).map((h) => one(h, 40)), rows: arr(t.rows, 150, (r) => (Array.isArray(r) ? r.slice(0, 14).map((c) => one(c, 60)) : null)) } : null)) } : null)).filter((x) => x.name);
  return { sections: secs, facts: arr(d.facts, 60, (f) => one(f, 300)) };
}
const cleanSlides = (L) => arr(L, 60, (s) => (s && typeof s === "object" ? { u: cid(s.u), r: cid(s.r).slice(0, 12), i: Math.max(0, Math.min(40, +s.i || 0)), a: Math.max(0, Math.min(40, +s.a || 0)), n: Math.max(0, Math.min(12, +s.n || 0)), t: one(s.t, 90), no: Math.max(0, Math.min(40, +s.no || 0)), k: one(s.k, 160), items: Array.isArray(s.items) ? s.items.slice(0, 12).map((v) => one(v, 90)) : undefined } : null)).filter((s) => s.u && s.r);
const cleanDash = (L) => arr(L, 20, (d) => (d && typeof d === "object" && cid(d.id) ? { id: cid(d.id).slice(0, 30), n: one(d.n, 90), at: +d.at || Date.now() } : null));
const cleanDecks = (L) => arr(L, 12, (d) => (d && typeof d === "object" ? { id: cid(d.id), n: one(d.n, 80), ds: Math.max(0, Math.min(40, +d.ds || 0)), N: Math.max(3, Math.min(40, +d.N || 10)), at: +d.at || Date.now(), slides: cleanSlides(d.slides) } : null)).filter((d) => d.id);

export async function acsAction(b, ctx) {
  const { store, t, app, rec } = ctx; if (rec.linkOnly) return J(403, { ok: false, error: "Not available on a shared link." });
  const who = cid(app + "_" + (ctx.key || rec.username || "u")), ixk = `acs:ix:${who}`, ix = async () => (await store.get(ixk)) || [], pk = (id) => `acs:p:${who}:${cid(id)}`, by = one(rec.fullName || rec.username, 60);
  if (b.action === "acs-list") return J(200, { ok: true, items: await ix() });
  // everything saved in the tool: works, changed one-pagers, presentations and dashboards
  if (b.action === "acs-saved") {
    const L = await ix(), docs = [], decks = [], dash = [];
    let heavy = 0;
    for (const w of L) {
      let dk = w.dk, ds = w.dash;
      if (!dk || !ds) { if (heavy++ < 20) { const p = await store.get(pk(w.id)); dk = dk || (p && p.decks || []).map((d) => ({ id: d.id, n: d.n, ds: d.ds, len: (d.slides || []).length, at: d.at })); ds = ds || (p && p.dash) || []; } }
      (dk || []).forEach((d) => decks.push(Object.assign({ p: w.id, pn: w.n }, d)));
      (ds || []).forEach((d) => dash.push(Object.assign({ p: w.id, pn: w.n }, d)));
      for (const d of (await store.get(`acs:dx:${who}:${cid(w.id)}`)) || []) docs.push({ p: w.id, pn: w.n, id: d.id, n: d.n, copy: d.copy ? 1 : 0, at: d.at, w: d.w, h: d.h });
    }
    const by = (a, b2) => (b2.at || 0) - (a.at || 0);
    return J(200, { ok: true, works: L.map((w) => ({ id: w.id, n: w.n, at: w.at, files: w.files })), docs: docs.sort(by).slice(0, 200), decks: decks.sort(by).slice(0, 100), dash: dash.sort(by).slice(0, 100) });
  }
  if (b.action === "acs-get") { const p = await store.get(pk(b.id)); return p ? J(200, { ok: true, item: p }) : J(404, { ok: false, error: "This piece of work is not there any more" }); }
  if (b.action === "acs-set") {
    const id = cid(b.id); if (!id) return J(400, { ok: false, error: "No piece of work" }); const was = (await store.get(pk(id))) || {};
    const p = { id, n: one(b.n || (b.F && b.F.n) || was.n || "Untitled", 90), F: b.F ? cleanBrief(b.F) : was.F || {}, prompt: b.prompt != null ? S(b.prompt, 4000) : was.prompt || "", files: Array.isArray(b.files) ? b.files.slice(0, 20).map((f) => one(f, 120)) : was.files || [], dig: b.dig !== undefined ? cleanDigest(b.dig) : was.dig || null, decks: b.decks ? cleanDecks(b.decks) : was.decks || [], dash: b.dash ? cleanDash(b.dash) : was.dash || [], at: t, by };
    const size = JSON.stringify(p).length; if (size > 2_500_000) return J(413, { ok: false, error: "This piece of work is too large to keep. Use fewer or smaller files." });
    await store.set(pk(id), p); let L = (await ix()).filter((x) => x.id !== id); L.unshift({ id, n: p.n, at: t, files: p.files.slice(0, 6), decks: p.decks.length, dk: p.decks.map((d) => ({ id: d.id, n: d.n, ds: d.ds, len: d.slides.length, at: d.at })), dash: p.dash.slice(0, 20) });
    for (const x of L.splice(60)) { try { await store.delete(pk(x.id)); } catch (e) { } } await store.set(ixk, L); return J(200, { ok: true, items: L, at: t });
  }
  if (b.action === "acs-del") { const id = cid(b.id), L = (await ix()).filter((x) => x.id !== id); try { await store.delete(pk(id)); } catch (e) { } for (const d of (await store.get(`acs:dx:${who}:${id}`)) || []) { try { await store.delete(`acs:d:${who}:${id}:${d.id}`); } catch (e) { } } try { await store.delete(`acs:dx:${who}:${id}`); } catch (e) { } const px = await store.get(`acs:px:${who}:${id}`); for (const d of (px && px.L) || []) { try { await store.delete(`acs:pic:${who}:${id}:${d.id}`); } catch (e) { } } try { await store.delete(`acs:px:${who}:${id}`); } catch (e) { } await store.set(ixk, L); return J(200, { ok: true, items: L }); }
  // ---------------------------------------------------------------- banners and pictures of a piece of work, used in its long pages
  const pm = /^acs-pic-(list|get|set|ix)$/.exec(b.action);
  if (pm) {
    const p = cid(b.p); if (!p) return J(400, { ok: false, error: "Nothing chosen" }); const xk = `acs:px:${who}:${p}`, k = (id) => `acs:pic:${who}:${p}:${cid(id)}`, X = (await store.get(xk)) || { L: [], col: 0 }, md = (v) => (["melt", "cut", "fill"].includes(v) ? v : "");
    if (pm[1] === "list") return J(200, { ok: true, L: X.L, col: X.col });
    if (pm[1] === "get") { const src = await store.get(k(b.id)); return src ? J(200, { ok: true, src }) : J(404, { ok: false, error: "This picture is not there any more" }); }
    if (pm[1] === "set") {
      const id = cid(b.id), src = String(b.src || ""); if (!id || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(src)) return J(400, { ok: false, error: "No picture to keep" }); if (src.length > 1_600_000) return J(413, { ok: false, error: "This picture is too large. Use a smaller one." });
      if (!X.L.some((x) => x.id === id) && X.L.length >= 8) return J(400, { ok: false, error: "8 pictures are the limit for one piece of work" }); await store.set(k(id), src); const was = X.L.find((x) => x.id === id), v = { id, n: one(b.n, 60), md: md(b.md) }; if (was) Object.assign(was, v); else X.L.push(v); await store.set(xk, X); return J(200, { ok: true, L: X.L, col: X.col });
    }
    // order, use and names; what is missing in the list is deleted
    const N = arr(b.L, 8, (x) => { const h = x && X.L.find((y) => y.id === cid(x.id)); return h ? { id: h.id, n: one(x.n, 60) || h.n, md: md(x.md) } : null; }); for (const x of X.L) if (!N.some((y) => y.id === x.id)) { try { await store.delete(k(x.id)); } catch (e) { } }
    await store.set(xk, { L: N, col: b.col ? 1 : 0 }); return J(200, { ok: true, L: N, col: b.col ? 1 : 0 });
  }
  // ---------------------------------------------------------------- changed one-pagers and slides (the editor's -list -get -set -del)
  const m = /^acs-(doc|sl)-(list|get|set|del)$/.exec(b.action);
  if (m) {
    const p = cid(b.p), d = cid(b.d); if (!p || (m[1] === "sl" && !d)) return J(400, { ok: false, error: "Nothing chosen" });
    const base = m[1] === "doc" ? `${who}:${p}` : `${who}:${p}:${d}`, xk = m[1] === "doc" ? `acs:dx:${base}` : `acs:sx:${base}`, dk = (id) => (m[1] === "doc" ? `acs:d:${base}:${cid(id)}` : `acs:s:${base}:${cid(id)}`), X = async () => (await store.get(xk)) || [];
    if (m[2] === "list") return J(200, { ok: true, docs: await X() });
    if (m[2] === "get") { const doc = await store.get(dk(b.id)); return doc ? J(200, { ok: true, doc }) : J(404, { ok: false, error: "This version is not there any more" }); }
    if (m[2] === "set") {
      const id = cid(b.id), doc = b.doc; if (!id || !doc || typeof doc !== "object" || !Array.isArray(doc.el) || doc.el.length > 1500 || !(+doc.w >= 200 && +doc.w <= 4200 && +doc.h >= 200 && +doc.h <= 16000)) return J(400, { ok: false, error: "No design to save" });
      if (JSON.stringify(doc).length > 3_400_000) return J(413, { ok: false, error: "The pictures in this design are too large together. Remove one or use a smaller one." });
      await store.set(dk(id), doc); const L = (await X()).filter((x) => x.id !== id); L.unshift({ id, n: one(b.name, 80), base: cid(b.base), copy: b.copy ? 1 : undefined, at: t, by, w: Math.round(+doc.w), h: Math.round(+doc.h) });
      for (const x of L.splice(120)) { try { await store.delete(dk(x.id)); } catch (e) { } } await store.set(xk, L); return J(200, { ok: true, docs: L });
    }
    const L = (await X()).filter((x) => x.id !== cid(b.id)); try { await store.delete(dk(b.id)); } catch (e) { } await store.set(xk, L); return J(200, { ok: true, docs: L });
  }
  // ---------------------------------------------------------------- the AI writes the brief
  if (b.action === "acs-brief") {
    const text = S(b.text, 30000), facts = arr(b.facts, 60, (f) => one(f, 300)), prompt = S(b.prompt, 4000), files = arr(b.files, 20, (f) => one(f, 120)), pics = arr(b.images, 3, (u) => (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(String(u || "")) && String(u).length < 3_000_000 ? String(u) : null));
    if ((text + facts.join(" ") + prompt).trim().length < 12 && !pics.length) return J(400, { ok: false, error: "Add a file or write a few words about what the creatives should show." });
    if (!(await quota(store, t, who, "acs:ai", 80))) return J(429, { ok: false, error: "80 AI briefs today. The creatives still fill from your files without AI; please continue with AI tomorrow." });
    const sys = `You write the content brief for business creatives (one-pagers, dashboards, slides) of vivo India's BI team. You get what was read from files (TEXT), figures that were counted exactly from the spreadsheets (FACTS), and the person's request (REQUEST). Follow the REQUEST for focus, audience, tone and language (English unless the request asks for another language).
RULES: TEXT read from photos or scans can hold reading mistakes (single letters, broken words, lines cut in the middle of a sentence, garbled dates). Never copy such fragments: join the pieces into complete, correct sentences, and leave out what cannot be understood. Every title and point must be complete and make sense on its own. Use ONLY facts from TEXT, FACTS and REQUEST. Never invent numbers, dates, names, partners, targets or results. Every figure you write must appear in TEXT, FACTS or REQUEST (you may round it). If something is not given, leave the field out. Short, plain business English; no slogans, no buzzwords, no emoji.
Answer with ONE JSON object (all fields optional):
n title (max 60 letters) · short (max 26) · tag one line under the title (max 100) · big headline of 2 short lines separated by \\n (max 50 letters together) · sum summary, 2-3 sentences · why background, 1-2 sentences · q key message, one sentence · who audience · cta call to action (max 60)
kpi [["figure as written e.g. ₹12.4 crore or 58%","what it is, max 40 letters","small note, max 30"]] 3-8, the most important figures first
pts [["icon","title max 36","detail max 100"]] 3-8; icon one of check chart target users bolt shield bulb star trend clock rupee store phone doc gear find link box cal bell chat key globe layers trophy tag book robot spark lock eye list head mail truck pin gift wallet
steps [["title max 40","detail max 90"]] only for a real process · cmp [["topic","before / until now","now / new"]] only if the text compares · ms [["Jan 2027","what happens"]] only for dated plans
sec [["heading","2-3 sentence summary of that part"]] one per main part of the TEXT, max 10 · faq [["question","answer"]] only if useful · ins ["insight in one sentence with its figure"] 3-6 · risk ["..."] · next ["action, who and when if given"]
charts [{"t":"title","k":"ubar|ucol|uline|udon|upie|ufun|ugrp","u":"unit","rows":[["label","value"]]}] ONLY for figures in TEXT or REQUEST that are NOT already in FACTS.`;
    const user = (files.length ? "FILES: " + files.join(", ") + "\n\n" : "") + (prompt ? "REQUEST:\n" + prompt + "\n\n" : "") + (facts.length ? "FACTS:\n" + facts.join("\n") + "\n\n" : "") + (text ? "TEXT:\n" + text : "");
    const okB = (x) => { const o = jsonOf(x); return !!(o && typeof o === "object" && (o.n || o.sum || o.pts || o.kpi)); };
    // with pictures the AI reads them itself (photos, screenshots, slides): far better than the rough text reading
    const r = pics.length ? await seeAI(ctx, sys + `\nYou ALSO get the picture(s) themselves: read them directly, they are the main source. Add a field "read" with ALL text and figures of the picture(s), written out exactly, one line per line of the picture.`, user || "Write the brief from the picture(s).", pics, { maxTokens: 6000, budgetMs: 80000, callMs: 60000, accept: okB })
      : await textAI(ctx, sys, user, { maxTokens: 4000, task: "think", budgetMs: 26000, callMs: 24000, accept: okB });
    if (!r.ok && pics.length) return J(502, { ok: false, error: "The AI couldn't read the picture.", see: 1 });
    if (!r.ok) return J(502, { ok: false, error: r.none ? "No AI key is set up yet (All tools → AI Router). The creatives still fill from your files." : "The AI didn't answer. The creatives still fill from your files; please try again later.", none: !!r.none });
    const raw = jsonOf(r.text) || {}, read = pics.length ? S(raw.read, 30000) : "", o = cleanBrief(raw);
    // figures that are not in what was given are taken out again
    const src = text + " " + read + " " + facts.join(" ") + " " + prompt + " " + files.join(" "), nums = (v) => (String(v).replace(/(\d),(?=\d)/g, "$1").match(/\d+(?:\.\d+)?/g) || []).map((x) => +x);
    const known = nums(src), has = (v) => nums(v).every((n) => known.some((k) => k === n || (n >= 10 && Math.abs(k - n) / Math.max(1, Math.abs(k)) < 0.006) || (Math.round(k) === n) || (Math.round(k * 10) / 10 === n) || (Math.round(k * 100) / 100 === n)));
    let cut = 0;
    for (const k of ["n", "short", "tag", "big", "sum", "why", "q", "who", "cta"]) if (o[k] && !has(o[k])) { cut++; o[k] = o[k].split(/(?<=[.!?])\s+/).filter(has).join(" "); if (!o[k]) delete o[k]; }
    for (const k in ROWS) if (o[k]) { const n = o[k].length; o[k] = o[k].filter((x) => x.every(has)); cut += n - o[k].length; if (!o[k].length) delete o[k]; }
    for (const k of ["ins", "risk", "next"]) if (o[k]) { const n = o[k].length; o[k] = o[k].filter(has); cut += n - o[k].length; if (!o[k].length) delete o[k]; }
    if (o.charts) { const n = o.charts.length; o.charts = o.charts.filter((c) => c.rows.every((r) => r.every(has))); cut += n - o.charts.length; if (!o.charts.length) delete o.charts; }
    delete o.tbl; delete o.g; delete o.th; delete o.f;
    return J(200, { ok: true, brief: o, cut, read: read || undefined, model: r.model || "" });
  }
  // ---------------------------------------------------------------- the AI reads pictures and scanned pages
  if (b.action === "acs-see") {
    const imgs = arr(b.images, 6, (u) => (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(String(u || "")) && String(u).length < 3_000_000 ? String(u) : null));
    if (!imgs.length) return J(400, { ok: false, error: "No picture to read" });
    if (!(await quota(store, t, who, "acs:see", 60))) return J(429, { ok: false, error: "60 pictures read today. Please continue tomorrow." });
    const sys = "You read pictures of business documents, screenshots, slides, posters, charts and tables. Write out ALL text and figures you can see, exactly as written, in reading order. Keep each sentence or bullet on ONE line even when it wraps in the picture; skip logos and decorative letters. Timelines: one line per step as 'date | what happens'. Tables: one line per row, cells separated by ' | ', first line the headings. Charts: write the title, then one line per bar / point / slice as 'label | value' where values are printed or clearly readable; never guess values. Answer with JSON: {\"text\": \"...\"}.";
    const r = await seeAI(ctx, sys, "Picture(s) from: " + one(b.name, 120), imgs, { maxTokens: 5000, accept: (x) => { const o = jsonOf(x); return !!(o && typeof o.text === "string"); } });
    if (!r.ok) return J(502, { ok: false, error: "The AI couldn't read the picture. Type the figures in the prompt, or use a sharper picture." });
    const o = jsonOf(r.text) || {}; return J(200, { ok: true, text: S(o.text, 40000), model: r.model || "" });
  }
  return J(400, { ok: false, error: "Unknown action" });
}
