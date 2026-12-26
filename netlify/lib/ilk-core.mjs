// 🔗 Info links — a web page behind a short link. The visitor sees first who asks, what is saved and why, and agrees; only then the page opens
// and the visit is saved. Without a yes nothing about the person is stored, only a number of opened and declined.
//   ilk:<id>            the page: texts, blocks, look, what is asked, terms, dates                 ilkf:<id>:<n>  pictures and files (base64)
//   ilkc:<id>:<cv>      the consent text exactly as it was shown in version cv (proof)            ilkn:<id>      { seen, no, last }  figures without persons
//   ilkv:<id>:<vid>     one visitor after consent: details, device, place, events, answers        ilkfeed:<user> last events for the live log
//   tlkfeed:<user>      the same pop-ups as the tool links (Admin app and web portal), id = i_<id>
// HO: ilk-list, -get, -set, -del, -off, -short, -vis, -visdel, -addr, -file-set, -feed, -proof, -ai      Public: ilk-p-open, -code, -join, -no, -ev, -file, -form, -me, -wd
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { J, S, one, arr, istDay, jsonOf, textAI, quota, pmap } from "./ai-help.mjs";
import { dpdIncoming, dpdTrained, entOf, STATES } from "./dpdp-core.mjs";
const sha = (s) => createHash("sha256").update(String(s)).digest("hex"), idOk = (v) => { const x = String(v || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12); return x; }, vidOf = (tk) => sha("v|" + tk).slice(0, 14);
const AB = "abcdefghjkmnpqrstuvwxyz23456789", rid = (n) => Array.from(randomBytes(n), (b) => AB[b % AB.length]).join("");
const hashPin = (p, salt = randomBytes(8).toString("hex")) => salt + ":" + scryptSync(String(p), salt, 32).toString("hex"), pinOk = (p, h) => { try { const [s, x] = String(h).split(":"), a = scryptSync(String(p), s, 32), b = Buffer.from(x, "hex"); return a.length === b.length && timingSafeEqual(a, b); } catch (e) { return false; } };
const num = (v, a, b, d) => { const n = Number(v); return Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : d; };
export const ITEMS = ["name", "email", "mob", "comp", "code", "role", "city", "pin", "addr", "gps", "ip", "dev"];
const TYPED = ["name", "email", "mob", "comp", "code", "role", "city", "pin", "addr"];
// questions nobody may ask on such a page: secrets, ID and bank data
export const BAD = /pass\s?word|passwd|pass\s?code|\b(m?pin|atm\s?pin|upi\s?pin)\b(?!\s*code)|\botp\b|one[- ]?time|\bcvv\b|\bcvc\b|card\s*(no|num)|(credit|debit)\s*card|aadh?aa?r|\buid(ai)?\b|\bpan\b|bank\s*(a\/?c|acc|det)|account\s*(no|num)|\bifsc\b|biometric|finger\s?print|पासवर्ड|आधार|ओटीपी|बैंक\s*खाता/i;
const URLOK = (u) => { u = String(u || "").trim().slice(0, 800); return /^(https?:\/\/[^\s"'<>]+|tel:\+?[\d-]{5,20}|mailto:[^\s"'<>]+|upi:\/\/[^\s"'<>]+)$/i.test(u) ? u : /^[\w-]+(\.[\w-]+)+([/?#][^\s"'<>]*)?$/.test(u) ? "https://" + u : /^\+?\d[\d\s-]{8,16}$/.test(u) ? "tel:" + u.replace(/[\s-]/g, "") : ""; };
const quest = (L, n) => arr(L, n, (f) => { const l = one(f && f.l, 120); return l ? { id: idOk(f.id) || rid(4), l, t: ["text", "area", "num", "date", "tel", "sel"].includes(f.t) ? f.t : "text", o: f.t === "sel" ? arr(f.o, 30, (x) => one(x, 80)) : undefined, must: f.must ? 1 : 0 } : null; });
const BLOCK = { h: (b) => ({ x: one(b.x, 160), s: b.s === 2 ? 2 : 1 }), p: (b) => ({ x: S(b.x, 6000) }), img: (b) => ({ f: num(b.f, 0, 99, 0), x: one(b.x, 200), alt: one(b.alt, 160) }), btn: (b) => ({ x: one(b.x, 80), u: URLOK(b.u), s: b.s === 2 ? 2 : 1 }), file: (b) => ({ f: num(b.f, 0, 99, 0), x: one(b.x, 120), n: one(b.n, 120), z: num(b.z, 0, 1e8, 0) }), vid: (b) => ({ u: URLOK(b.u), x: one(b.x, 160) }), list: (b) => ({ x: S(b.x, 5000), s: ["dot", "num", "check"].includes(b.s) ? b.s : "dot" }), note: (b) => ({ x: S(b.x, 1500), s: ["info", "ok", "warn"].includes(b.s) ? b.s : "info" }), tbl: (b) => ({ x: S(b.x, 6000) }), qa: (b) => ({ x: S(b.x, 6000) }), date: (b) => ({ d: /^20\d\d-\d\d-\d\dT\d\d:\d\d/.test(b.d || "") ? String(b.d).slice(0, 16) : "", x: one(b.x, 120) }), form: (b) => ({ x: one(b.x, 120), b: one(b.b, 40), q: quest(b.q, 20), y: one(b.y, 240) }), rsvp: (b) => ({ x: one(b.x, 200), o: arr(b.o, 5, (x) => one(x, 40)) }), ok: (b) => ({ x: one(b.x, 300), b: one(b.b, 60) }), addr: (b) => ({ x: one(b.x, 120), a: one(b.a, 240), u: URLOK(b.u) }), line: () => ({}) };
export function cleanLink(x) {
  const need = {}; ITEMS.forEach((k) => { const v = num((x.need || {})[k], 0, 2, 0); if (v) need[k] = v; }); const th = x.th || {};
  return { t: one(x.t, 120), sub: one(x.sub, 200), kind: ["info", "news", "offer", "event", "file", "video", "link", "form", "train", "ask", "blank"].includes(x.kind) ? x.kind : "info", who: one(x.who, 120), ct: one(x.ct, 120), why: one(x.why, 400), need, own: x.kind === "ask" ? askQ() : quest(x.own, 12), vmail: x.vmail && need.email ? 1 : 0, terms: { en: S((x.terms || {}).en, 5000), hi: S((x.terms || {}).hi, 6000) }, lang: x.lang === "hi" ? "hi" : "en", ret: num(x.ret, 30, 3650, 365), free: x.free ? 1 : 0, max: num(x.max, 0, 100000, 0), exp: num(x.exp, 0, 4e12, 0), pop: x.pop === 0 ? 0 : 1, ent: x.ent === "ho" || STATES.includes(x.ent) ? x.ent : "ho", role: idOk(x.role), th: { c: /^#[0-9a-f]{6}$/i.test(th.c) || /^[a-z]{3,8}$/.test(th.c || "") ? th.c : "blue", k: ["card", "plain", "bold", "dark"].includes(th.k) ? th.k : "card", cov: num(th.cov, 0, 99, 0), logo: th.logo === 0 ? 0 : 1 }, bl: arr(x.bl, 60, (b) => (b && BLOCK[b.t] ? Object.assign({ t: b.t }, BLOCK[b.t](b)) : null)) };
}
const askQ = () => [{ id: "typ", l: "What would you like? / आप क्या चाहते हैं?", t: "sel", o: ["See my data / मेरा डेटा देखना", "Correct my data / डेटा ठीक करना", "Delete my data / डेटा डिलीट करना", "Take back my consent / सहमति वापस लेना", "Name a nominee / नॉमिनी बनाना", "Grievance / शिकायत"], must: 1 }, { id: "txt", l: "Please describe it in a few words / कुछ शब्दों में बताएँ", t: "area", must: 0 }], ASKT = ["acc", "cor", "del", "wit", "nom", "gri"];
const sig = (L) => sha(JSON.stringify([L.who, L.ct, L.why, L.need, L.own, L.terms, L.ret, L.vmail])).slice(0, 16);
const pubAsk = (L) => ({ t: L.t, sub: L.sub, who: L.who, ct: L.ct, why: L.why, need: L.need, own: L.own, terms: L.terms, ret: L.ret, vmail: L.vmail, lang: L.lang, kind: L.kind, th: { c: L.th.c }, cv: L.cv, free: L.free, pin: !!L.pin }), pubPage = (L) => ({ t: L.t, sub: L.sub, th: L.th, bl: L.bl, kind: L.kind, who: L.who, ct: L.ct, lang: L.lang });
const live = (L, t) => L && !L.off && !(L.exp && t > L.exp), nk = (id) => "ilkn:" + id, vk = (id, vid) => `ilkv:${id}:${vid}`;
async function bump(store, id, ch) { const k = nk(id), n = (await store.get(k)) || { seen: 0, no: 0 }; Object.keys(ch).forEach((x) => { n[x] = x === "last" ? ch[x] : (n[x] || 0) + ch[x]; }); await store.set(k, n); }
const place = (g) => g ? [g.city, g.st, g.cc].filter(Boolean).join(", ") : "";
async function feed(store, t, L, V, rows) {
  if (!rows.length) return; const who = (V.f && V.f.name) || "Visitor " + V.v.slice(0, 4), g = V.g && V.g.c ? [V.g.c.city, V.g.c.st].filter(Boolean).join(", ") : place((V.ip || [])[0]), fk = "ilkfeed:" + L.byKey, F = (await store.get(fk)) || [];
  rows.forEach((r) => F.push({ at: t, id: L.id, t: L.t, v: V.v, who, loc: g, k: r.k, w: r.w })); await store.set(fk, F.slice(-160));
  const P = rows.filter((r) => r.pop); if (!P.length || !L.pop) return; const pk = "tlkfeed:" + L.byKey, X = (await store.get(pk)) || { seq: 0, items: [] }; P.forEach((r) => { X.seq++; X.items.push({ seq: X.seq, at: t, id: "i_" + L.id, label: L.t, tool: "Info link", who, mob: (V.f && V.f.mob) || "", ip: ((V.ip || [])[0] || {}).ip || "", loc: g, k: r.k, what: r.w }); }); X.items = X.items.slice(-40); await store.set(pk, X);
}
const DEV = ["model", "os", "br", "scr", "lang", "tz", "net", "bat", "mem", "cpu", "touch", "ref", "dark", "vp", "app"], devClean = (d) => Object.fromEntries(DEV.map((k) => [k, one((d || {})[k], 120)]).filter((r) => r[1]));
const ipOf = (cli, t) => { const g = cli.g || {}; return { ip: cli.ip || "", at: t, city: one(g.city, 60), st: one(g.st, 60), cc: one(g.cc, 40), pc: one(g.pc, 12), lat: num(g.lat, -90, 90), lng: num(g.lng, -180, 180), tz: one(g.tz, 40) }; };
export async function addressOf(f, lat, lng) {   // position → address (OpenStreetMap; the position alone goes there)
  const tm = (ms) => { const a = new AbortController(); setTimeout(() => a.abort(), ms); return a.signal; };
  try { const r = await f(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&accept-language=en&lat=${lat.toFixed(6)}&lon=${lng.toFixed(6)}`, { headers: { "user-agent": "vivo-BI-info-links/1.0 (internal business tool)" }, signal: tm(4500) }); if (r.ok) { const o = await r.json(), a = o.address || {}; if (o.display_name) return { a: one(o.display_name, 300), c: { city: one(a.city || a.town || a.village || a.municipality || a.county, 60), st: one(a.state, 60), pc: one(a.postcode, 12) } }; } } catch (e) { }
  try { const r = await f(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`, { signal: tm(3500) }); if (r.ok) { const o = await r.json(); if (o.city || o.locality || o.principalSubdivision) return { a: one([o.locality, o.city !== o.locality ? o.city : "", o.principalSubdivision, o.postcode, o.countryName].filter(Boolean).join(", "), 300), c: { city: one(o.city || o.locality, 60), st: one(o.principalSubdivision, 60), pc: one(o.postcode, 12) } }; } } catch (e) { }
  return null;
}
// a visitor who took back the consent, or was deleted, goes out of the live log and the pop-ups too
async function forget(store, L, V) { const fk = "ilkfeed:" + L.byKey, F = (await store.get(fk)) || [], pk = "tlkfeed:" + L.byKey, X = await store.get(pk), nm = (V.f && V.f.name) || "Visitor " + V.v.slice(0, 4); await store.set(fk, F.filter((x) => x.v !== V.v)); if (X && X.items) { X.items = X.items.filter((x) => !(x.id === "i_" + L.id && x.who === nm)); await store.set(pk, X); } }
const nameE = { agree: "✅ Agreed and opened the page", back: "👀 Came back" };
// Short-link services that need no account. is.gd is not used any more: Airtel blocks the whole domain, so nobody on that network could open such a link
// (public list of blocked domains: github.com/qurbat/dnsblocks.in; the two services below are on it for no network).
const SHORT = { "tinyurl.com": (u, al) => "https://tinyurl.com/api-create.php?url=" + encodeURIComponent(u) + (al ? "&alias=" + encodeURIComponent(al) : ""), "da.gd": (u, al) => "https://da.gd/s?url=" + encodeURIComponent(u) + (al ? "&shorturl=" + encodeURIComponent(al) : "") };
const DEADS = /^https?:\/\/(www\.)?is\.gd\//i, within = (ms) => { const a = new AbortController(); setTimeout(() => a.abort(), ms); return a.signal; };
async function makeShort(f, s, u, al) {
  const r = await f(SHORT[s](u, al), { signal: within(8000), headers: { "user-agent": "vivo-BI-info-links/1.0", accept: "text/plain, */*" } }), x = (await r.text()).trim().replace(/^http:/, "https:").replace("https://www.", "https://");
  if (!/^https:\/\/[a-z.]+\/[\w-]{3,60}$/i.test(x) || x.split("/")[2] !== s) return { err: al && r.status < 500 ? "This ending is taken or not allowed. Try another one." : s + " refused (" + r.status + ")" };
  let to = "?"; try { const q = await f(x, { redirect: "manual", signal: within(6000) }), l = (q.headers.get("location") || "").split(/[?#]/)[0].replace(/\/+$/, ""); to = q.status >= 300 && q.status < 400 && l ? (l === u ? "ok" : "bad") : q.status === 404 || q.status === 410 ? "bad" : "?"; } catch (e) { }
  return to === "bad" ? { err: "The new short link did not lead to the page" } : { short: x, to };   // the link is followed once before anybody gets it
}
// one short link per service to a tiny picture of this site: the tool loads it, so the phone itself proves that the service opens on its network
async function probes(store, f, t, site) {
  const N = await store.get("ilkn:_img"), same = N && N.site === site; if (same && (Object.keys(SHORT).every((s) => N.r[s]) || t - N.at < 36e5)) return N.r; const r = same ? N.r : {};
  await Promise.all(Object.keys(SHORT).filter((s) => !r[s]).map(async (s) => { try { const x = await makeShort(f, s, site + "/op/ok.png", ""); if (x.short) r[s] = x.short; } catch (e) { } })); await store.set("ilkn:_img", { at: t, site, r }); return r;
}
// GET /api/auth?ilk=<id> — is this page open? (no figures, nothing is counted)   &net=1 — can the server make short links right now? (kept for ten minutes)
export async function ilkPing(id, net, { store, t, env, f = fetch }) {
  const L = await store.get("ilk:" + idOk(id)), o = { ok: true, page: !L ? "unknown" : live(L, t) ? "open" : "closed" };
  if (net) { let N = await store.get("ilkn:_net"); if (!N || t - N.at > 6e5) { N = { at: t, r: {} }; const u = String((env || {}).SITE_URL || "").replace(/\/+$/, "") + "/i/test12"; for (const s in SHORT) { try { const x = await makeShort(f, s, u, ""); N.r[s] = x.err || (x.to === "ok" ? "ok" : "made, not followed"); } catch (e) { N.r[s] = "no answer"; } } await store.set("ilkn:_net", N); } o.short = N.r; o.at = new Date(N.at).toISOString(); }
  return new Response(JSON.stringify(o), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
}

// ============================================================ public page
export async function ilkPublic(b, ctx) {
  const { store, t } = ctx, cli = ctx.cli || {}, a = b.action, id = idOk(b.id), L = id ? await store.get("ilk:" + id) : null; if (!L) return J(404, { ok: false, gone: 1, error: "This link is not complete" });
  const tk = String(b.vt || ""), vid = /^[a-f0-9]{32}$/.test(tk) ? vidOf(tk) : "", V = vid ? await store.get(vk(id, vid)) : null, good = V && V.cv === L.cv && !V.wd;
  if (a === "ilk-p-me") return V ? J(200, { ok: true, me: mine(V), del: delAt(L, V), ct: L.ct, who: L.who }) : J(404, { ok: false, error: "Nothing is saved about you" });
  if (a === "ilk-p-wd") {   // consent taken back: locked at once, deleted after the minimum period
    if (!V) return J(404, { ok: false, error: "Nothing is saved about you" }); if (!V.wd) { V.wd = t; V.ev.push({ at: t, k: "wd", w: "Took back the consent" }); await store.set(vk(id, vid), V); await forget(store, L, V); await feed(store, t, L, { v: "0000", f: { name: "A visitor" }, ip: [] }, [{ k: "wd", w: "↩️ Took back the consent. The data is locked.", pop: 1 }]); } return J(200, { ok: true, del: delAt(L, V) });
  }
  if (!live(L, t)) return J(403, { ok: false, off: 1, error: "This page is not open any more", who: L.who, ct: L.ct, c: L.th.c });
  if (a === "ilk-p-open") {
    if (good) { V.n = (V.n || 1) + 1; V.last = t; if (L.need.ip) { const p = ipOf(cli, t); if (p.ip && !(V.ip || []).some((x) => x.ip === p.ip)) V.ip = [p].concat(V.ip || []).slice(0, 8); } V.ev = V.ev.concat([{ at: t, k: "back", w: "Came back, visit " + V.n }]).slice(-250); await store.set(vk(id, vid), V); await bump(store, id, { last: t }); await feed(store, t, L, V, [{ k: "back", w: nameE.back + " (visit " + V.n + ")" }]); return J(200, { ok: true, page: pubPage(L), ask: pubAsk(L), in: 1 }); }
    await bump(store, id, { seen: 1 }); return J(200, { ok: true, ask: pubAsk(L), renew: V && !V.wd && V.cv !== L.cv ? 1 : 0 });
  }
  if (a === "ilk-p-no") { await bump(store, id, { no: 1 }); return J(200, L.free ? { ok: true, page: pubPage(L), ask: pubAsk(L), free: 1 } : { ok: true }); }
  if (a === "ilk-p-file") {
    if (!good && !(L.free && b.free) ) return J(403, { ok: false, error: "Open the page first" }); const n = num(b.n, 1, 99, 0), f = n ? await store.get(`ilkf:${id}:${n}`) : null; if (!f) return J(404, { ok: false, error: "This file is not there any more" }); return J(200, { ok: true, n: f.n, m: f.m, b: f.b });
  }
  // from here on something is written: slow down machines that try a lot (only a scrambled address, deleted after a day)
  const rk = `ilkr:${id}:${sha("r|" + (cli.ip || "-") + istDay(t)).slice(0, 12)}`, tooMany = async (w, max) => { const r = (await store.get(rk)) || { at: t, c: {} }; if (t - r.at > 36e5) { r.at = t; r.c = {}; } r.c[w] = (r.c[w] || 0) + 1; await store.set(rk, r); return r.c[w] > max; };
  if (a === "ilk-p-code") {
    const m = one(b.email, 120).toLowerCase(); if (!L.vmail || !/^[^\s@<>"',;]+@[^\s@<>"',;]+\.[a-z]{2,}$/.test(m)) return J(400, { ok: false, error: "This email address is not complete" }); if (await tooMany("code", 8)) return J(429, { ok: false, error: "Too many codes. Please try again in an hour." });
    const code = String(100000 + (parseInt(randomBytes(4).toString("hex"), 16) % 900000)), s = await ctx.sendCode(m, code, L.t); if (!s.ok) return J(502, { ok: false, error: s.error || "The code couldn't be sent" }); await store.set(`ilkm:${id}:${sha(m).slice(0, 16)}`, { h: sha(m + ":" + code), exp: t + 6e5, n: 0 }); return J(200, { ok: true });
  }
  if (a === "ilk-p-join") {
    if (b.ok !== 1 || b.adult !== 1) return J(400, { ok: false, error: "Please agree first" }); if (+b.cv !== L.cv) return J(409, { ok: false, stale: 1, ask: pubAsk(L), error: "The text has changed in the meantime. Please read it again." }); if (await tooMany("join", 60)) return J(429, { ok: false, error: "Too many visits from this connection. Please try again later." });
    if (L.pin) { if (!b.pin) return J(401, { ok: false, pin: 1, error: "Type the PIN" }); if (await tooMany("pin", 10)) return J(429, { ok: false, pin: 1, error: "Too many wrong PINs. Please try again in an hour." }); if (!pinOk(b.pin, L.pin)) return J(401, { ok: false, pin: 1, error: "This PIN is not right" }); }
    const f = {}, o = {}, may = arr(b.may, 12, (x) => (ITEMS.includes(x) ? x : null)), has = (k) => L.need[k] === 2 || (L.need[k] === 1 && (TYPED.includes(k) || may.includes(k)));
    for (const k of TYPED) if (L.need[k]) { let v = one((b.f || {})[k], k === "addr" ? 240 : 120); if (k === "mob") { v = v.replace(/\D/g, "").slice(-10); if (v && !/^[6-9]\d{9}$/.test(v)) return J(400, { ok: false, at: k, error: "The mobile number is not complete" }); } if (k === "email" && v && !/^[^\s@<>"',;]+@[^\s@<>"',;]+\.[a-z]{2,}$/i.test(v)) return J(400, { ok: false, at: k, error: "This email address is not complete" }); if (k === "pin" && v && !/^[1-9]\d{5}$/.test(v)) return J(400, { ok: false, at: k, error: "The PIN code has 6 digits" }); if (!v && L.need[k] === 2) return J(400, { ok: false, at: k, error: "Please fill in all needed fields" }); if (v) f[k] = v; }
    for (const q of L.own) { const v = S((b.o || {})[q.id], 1500); if (!v && q.must) return J(400, { ok: false, at: q.id, error: "Please answer: " + q.l }); if (v) o[q.id] = q.t === "sel" && !q.o.includes(v) ? "" : v; }
    let vm = 0; if (L.vmail && f.email) { const mk = `ilkm:${id}:${sha(f.email.toLowerCase()).slice(0, 16)}`, c = await store.get(mk); if (!c || t > c.exp) return J(400, { ok: false, at: "code", error: "Please send a code to your email first" }); if (c.h !== sha(f.email.toLowerCase() + ":" + String(b.code || "").replace(/\D/g, ""))) { c.n++; if (c.n > 5) await store.delete(mk); else await store.set(mk, c); return J(400, { ok: false, at: "code", error: "This code is not right" }); } await store.delete(mk); vm = 1; }
    let g; if (has("gps")) { const p = b.g || {}, lat = num(p.lat, -90, 90), lng = num(p.lng, -180, 180); if (lat == null || lng == null || (!lat && !lng)) { if (L.need.gps === 2) return J(400, { ok: false, at: "gps", error: "This page needs your location" }); } else { g = { lat, lng, acc: Math.round(num(p.acc, 0, 1e6, 0)), at: t }; const ad = await addressOf(ctx.aiFetch || fetch, lat, lng); if (ad) { g.a = ad.a; g.c = ad.c; } } }
    if (L.max && store.list && (await store.list(`ilkv:${id}:`)).length >= L.max) return J(403, { ok: false, full: 1, error: "This page has reached its number of visitors." });
    const nt = randomBytes(16).toString("hex"), v = vidOf(nt), R = { v, at: t, last: t, n: 1, cv: L.cv, la: b.la === "hi" ? "hi" : "en", it: ["log"].concat(ITEMS.filter((k) => (TYPED.includes(k) ? f[k] : k === "gps" ? !!g : has(k)))), f, o, vm, sec: 0, sc: 0, ev: [{ at: t, k: "agree", w: "Agreed to version " + L.cv + " of the consent text and the terms" }], fm: [] };
    R.ch = [[L.cv, t]]; const ot = String(b.ovt || ""), OV = /^[a-f0-9]{32}$/.test(ot) ? await store.get(vk(id, vidOf(ot))) : null;
    if (OV && !OV.wd) { R.at = OV.at; R.n = (OV.n || 1) + 1; R.sec = OV.sec || 0; R.sc = OV.sc || 0; R.fm = OV.fm || []; R.ev = (OV.ev || []).concat(R.ev).slice(-250); R.ch = (OV.ch || [[OV.cv, OV.at]]).concat(R.ch).slice(-20); if (OV.tr) R.tr = 1; }   // the same person agreed to the new text: one entry goes on
    if (has("dev")) R.d = devClean(b.d); if (has("ip")) R.ip = [ipOf(cli, t)]; if (g) R.g = g; let extra = null;
    if (L.kind === "ask") { const ty = L.own[0].o.indexOf(o.typ), r = await dpdIncoming(store, t, entOf(L.ent), { typ: ASKT[ty] || "oth", nm: f.name || "", ct: [f.email, f.mob].filter(Boolean).join(", "), ch: "Page", what: o.txt || "", src: "Info link " + id }); if (r) { extra = { req: r.id, due: r.due }; R.ev.push({ at: t, k: "form", w: "Request " + r.id + " went to the DPDP kit" }); } }
    await store.set(vk(id, v), R); if (OV && !OV.wd) await store.delete(vk(id, OV.v)); await bump(store, id, { last: t }); await feed(store, t, L, R, [{ k: "agree", w: extra ? "🙋 New privacy request " + extra.req : nameE.agree, pop: 1 }]); return J(200, { ok: true, vt: nt, page: pubPage(L), req: extra });
  }
  if (!good) return J(403, { ok: false, again: 1, error: "Please open the page again" });
  if (a === "ilk-p-ev") {   // what the visitor does on the page
    const K = { btn: "🔘 Pressed: ", link: "🔗 Opened the link ", file: "📎 Opened the file ", vid: "🎬 Played the video ", map: "📍 Opened the map: ", qa: "❓ Read: ", read: "📖 Read to ", rsvp: "🙌 Answered: ", ok: "✅ Confirmed: ", leave: "🚪 Left after " }, ev = arr(b.ev, 20, (e) => (e && K[e.k] ? { at: t, k: e.k, w: one(e.w, 160) } : null)); V.last = t; V.sec = Math.min(864e3, (V.sec || 0) + num(b.sec, 0, 3600, 0)); V.sc = Math.max(V.sc || 0, num(b.sc, 0, 100, 0)); V.ev = V.ev.concat(ev).slice(-250);
    if (ev.some((e) => e.k === "rsvp")) V.o.rsvp = ev.filter((e) => e.k === "rsvp").pop().w; await store.set(vk(id, vid), V); if (ev.length) { await bump(store, id, { last: t }); await feed(store, t, L, V, ev.filter((e) => e.k !== "read").map((e) => ({ k: e.k, w: K[e.k] + e.w, pop: ["btn", "link", "file", "rsvp", "ok"].includes(e.k) }))); }
    if (L.kind === "train" && ev.some((e) => e.k === "ok") && !V.tr) { V.tr = 1; await store.set(vk(id, vid), V); await dpdTrained(store, t, entOf(L.ent), { nm: V.f.name || "Visitor " + vid.slice(0, 4), role: L.role }); } return J(200, { ok: true });
  }
  if (a === "ilk-p-form") {
    const i = num(b.i, 0, 60, -1), B = L.bl[i]; if (!B || B.t !== "form") return J(400, { ok: false, error: "This form is not there any more" }); const A = {}; for (const q of B.q || []) { const v = S((b.f || {})[q.id], 1500); if (!v && q.must) return J(400, { ok: false, at: q.id, error: "Please answer: " + q.l }); if (v) A[q.id] = v; } if (!Object.keys(A).length) return J(400, { ok: false, error: "The form is empty" });
    V.fm = V.fm.concat([{ at: t, i, x: B.x, a: (B.q || []).filter((q) => A[q.id]).map((q) => [q.l, A[q.id]]) }]).slice(-30); V.last = t; V.ev = V.ev.concat([{ at: t, k: "form", w: "Sent the form " + (B.x || "") }]).slice(-250); await store.set(vk(id, vid), V); await feed(store, t, L, V, [{ k: "form", w: "📋 Sent the form " + (B.x || ""), pop: 1 }]); return J(200, { ok: true, y: B.y || "" });
  }
  return J(400, { ok: false, error: "Unknown action" });
}
const delAt = (L, V) => Math.max(V.last || V.at, V.wd || 0) + (L.ret || 365) * 864e5;
const mine = (V) => (V.wd ? { v: V.v, at: V.at, wd: V.wd, cv: V.cv } : Object.assign({}, V));
// the daily clean-up: visitors after their period, counters and codes after a day → number deleted
export async function ilkPurge(store, t) {
  let n = 0; const L = {}; for (const k of await store.list("ilk:")) { const x = await store.get(k); if (x && x.id) L[x.id] = x; }
  await pmap(await store.list("ilkv:"), 20, async (k) => { const id = k.split(":")[1], v = await store.get(k); if (!v) return; if (!L[id] || t > delAt(L[id], v)) { await store.delete(k); n++; } });
  await pmap((await store.list("ilkr:")).concat(await store.list("ilkm:")), 20, async (k) => { const v = await store.get(k); if (!v || t - (v.at || v.exp || 0) > 864e5) await store.delete(k); }); return n;
}

// ============================================================ HO
export async function ilkAction(b, ctx) {
  const { store, t, app, rec } = ctx; if (rec.linkOnly) return J(403, { ok: false, error: "Not available on a shared link." }); if (app !== "admin") return J(403, { ok: false, error: "Only HO makes info links. Please ask the BI team of HO." });
  const me = String(ctx.key || "").toLowerCase(), by = one(rec.fullName || rec.username, 60), a = b.action, id = idOk(b.id), base = async () => ((await store.get("cfg:share")) || {}).origin || "", may = (L) => L && L.id && L.th && (L.byKey === me || rec.master), all = async (p) => (await pmap(await store.list(p), 30, (k) => store.get(k))).filter(Boolean);
  if (a === "ilk-list") {
    const Ls = (await all("ilk:")).filter(may).sort((x, y) => y.at - x.at).slice(0, 400), cnt = {}; (await store.list("ilkv:")).forEach((k) => { const i = k.split(":")[1]; cnt[i] = (cnt[i] || 0) + 1; }); const N = await pmap(Ls, 30, (l) => store.get(nk(l.id)));
    return J(200, { ok: true, origin: await base(), site: (ctx.env || {}).SITE_URL || "", me, master: !!rec.master, rows: Ls.map((l, i) => ({ id: l.id, t: l.t, kind: l.kind, off: !!l.off, exp: l.exp || 0, at: l.at, upd: l.upd, by: l.by, mine: l.byKey === me, short: DEADS.test(l.short || "") ? "" : l.short || "", was: DEADS.test(l.short || "") ? l.short : "", prev: l.prev || [], alias: l.alias || "", pin: !!l.pin, need: l.need, ret: l.ret, c: l.th.c, ent: l.ent, vis: cnt[l.id] || 0, seen: (N[i] || {}).seen || 0, no: (N[i] || {}).no || 0, last: (N[i] || {}).last || 0, max: l.max || 0 })), feed: ((await store.get("ilkfeed:" + me)) || []).slice(-80).reverse() });
  }
  if (a === "ilk-feed") return J(200, { ok: true, feed: ((await store.get("ilkfeed:" + me)) || []).slice(-120).reverse() });
  if (a === "ilk-set") {
    const x = cleanLink(b.link || {}), old = id ? await store.get("ilk:" + id) : null; if (id && !may(old)) return J(403, { ok: false, error: "Only the person who made this link, or a master admin, can change it." });
    if (!x.t) return J(400, { ok: false, at: "t", error: "Type a title" }); if (!x.who) return J(400, { ok: false, at: "who", error: "Type the name of the company or person who asks. Visitors have to know it." }); if (x.why.length < 8) return J(400, { ok: false, at: "why", error: "Write in one sentence what the data is for" }); if (!x.ct) return J(400, { ok: false, at: "ct", error: "Type an email or phone for questions" });
    const bad = [].concat(x.own, ...x.bl.filter((q) => q.t === "form").map((q) => q.q || [])).find((q) => BAD.test(q.l)); if (bad) return J(400, { ok: false, at: "own", error: "“" + bad.l + "” can't be asked on such a page. Passwords, codes, ID numbers and bank data don't belong here." });
    if (!old && (await store.list("ilk:")).length >= 800) return J(400, { ok: false, error: "800 links are saved. Delete old ones first." });
    const L = Object.assign(x, { id: old ? old.id : rid(6), at: old ? old.at : t, by: old ? old.by : by, byKey: old ? old.byKey : me, upd: t, off: old ? old.off : 0, short: old ? old.short : "", alias: old ? old.alias : "", prev: old ? old.prev || [] : [], cv: old ? old.cv : 1, pin: b.pin === "" ? "" : b.pin ? hashPin(one(b.pin, 12)) : old ? old.pin || "" : "" }); if (old && sig(old) !== sig(L)) L.cv = old.cv + 1;
    if (!old || L.cv !== old.cv) await store.set(`ilkc:${L.id}:${L.cv}`, { at: t, by, t: L.t, who: L.who, ct: L.ct, why: L.why, need: L.need, own: L.own, terms: L.terms, ret: L.ret, vmail: L.vmail }); await store.set("ilk:" + L.id, L); if (ctx.logEvent && !old) await ctx.logEvent(store, t, app, rec, "info-link", { device: L.t.slice(0, 50), ver: "" });
    return J(200, { ok: true, link: Object.assign({}, L, { pin: !!L.pin }), renew: !!old && L.cv !== old.cv });
  }
  if (a === "ilk-net") { const site = String((ctx.env || {}).SITE_URL || one(b.site, 120)).replace(/\/+$/, ""); return J(200, { ok: true, probe: /^https:\/\//.test(site) ? await probes(store, ctx.aiFetch || fetch, t, site) : {} }); }
  if (a === "ilk-short") {   // skip: services that the caller's network blocks
    const L = await store.get("ilk:" + id); if (!may(L)) return J(403, { ok: false, error: "Not your link" }); const org = (await base()) || (ctx.env || {}).SITE_URL || one(b.site, 120).replace(/\/+$/, ""); if (!/^https:\/\//.test(org)) return J(400, { ok: false, error: "The address of the site is not known" }); const u = org.replace(/\/+$/, "") + "/i/" + L.id, al = String(b.alias || "").trim().replace(/\s+/g, "-").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 30), f = ctx.aiFetch || fetch, skip = arr(b.skip, 6, (x) => String(x)), sv = Object.keys(SHORT).filter((x) => !skip.includes(x)); let err = "";
    if (b.alias && al.length < 5) return J(400, { ok: false, error: "The own ending needs at least 5 letters or digits" });
    for (const s of sv.length ? sv : Object.keys(SHORT)) {
      let x; try { x = await makeShort(f, s, u, al); } catch (e) { x = { err: s + " didn't answer" }; }
      if (x.short) { const W = await store.get("ilk:" + id); if (W.short && W.short !== x.short) W.prev = [...new Set([W.short].concat(W.prev || []))].filter((y) => y !== x.short).slice(0, 5); W.short = x.short; W.alias = al; W.sfor = u; await store.set("ilk:" + id, W); return J(200, { ok: true, short: x.short, prev: W.prev || [], checked: x.to === "ok" }); }
      err = x.err; if (al) break;
    }
    return J(502, { ok: false, error: one(err || "No short link", 160) });
  }
  if (a === "ilk-ai") {
    const text = S(b.text, 16000); if (text.length < 10) return J(400, { ok: false, error: "Describe the page in one or two sentences, or paste a text" }); if (!(await quota(store, t, app + ":" + me, "ilkai", 60))) return J(429, { ok: false, error: "60 drafts today. Please continue tomorrow." });
    const r = await textAI(ctx, `You design a mobile web page of vivo India's BI team from a text or an idea. Use ONLY facts from the input. Never invent dates, prices, names, links or promises; leave a block out if there is nothing for it. Plain, short ${b.hi ? "Hindi (Devanagari)" : "English"} that a shop owner understands. No slogans.
Answer with one JSON object: t title (max 60 letters) · sub one line (max 110) · why for what the visitor data is used, one honest sentence · bl list of 4 to 12 blocks. Blocks: {"t":"h","x":"heading"} · {"t":"p","x":"text, **bold** allowed"} · {"t":"list","s":"dot|num|check","x":"one point per line, separated by \\n"} · {"t":"note","s":"info|ok|warn","x":"..."} · {"t":"tbl","x":"Head 1 | Head 2\\nrow | row"} · {"t":"qa","x":"Question | Answer\\nQuestion | Answer"} · {"t":"btn","x":"label","u":"only a link, phone or mail from the input"} · {"t":"date","x":"label","d":"2027-01-31T18:00, only if the input has the date"} · {"t":"addr","x":"place","a":"address from the input"} · {"t":"rsvp","x":"question","o":["Yes","No"]} for invitations · {"t":"ok","x":"what is confirmed","b":"I have read this"} for instructions that must be read.`, text, { maxTokens: 3000, accept: (x) => { const o = jsonOf(x); return !!(o && o.t && Array.isArray(o.bl)); } });
    if (!r.ok) return J(502, { ok: false, error: r.none ? "No AI key is set up yet (All tools → AI Router). You can build the page by hand." : "The AI didn't answer. Please try again." }); const o = jsonOf(r.text), c = cleanLink({ t: o.t, sub: o.sub, why: o.why, bl: o.bl, who: "x" }); const src = text.replace(/\s+/g, "").toLowerCase(); c.bl = c.bl.filter((q) => (q.t === "btn" ? q.u && src.includes(q.u.replace(/^(https?:\/\/|tel:|mailto:)/i, "").replace(/\s/g, "").toLowerCase().slice(0, 40)) : q.t === "date" ? q.d : !["img", "file", "vid", "form"].includes(q.t) && (q.x || q.t === "line"))); return J(200, { ok: true, t: c.t, sub: c.sub, why: c.why, bl: c.bl, model: r.model || "" });
  }
  // everything below is about one link
  const L = id ? await store.get("ilk:" + id) : null; if (!L) return J(404, { ok: false, error: "This link is not there any more" }); if (!may(L)) return J(403, { ok: false, error: "Only the person who made this link, or a master admin, sees its visitors." });
  if (a === "ilk-get") return J(200, { ok: true, link: Object.assign({}, L, { pin: !!L.pin }) });
  if (a === "ilk-off") { L.off = b.off ? 1 : 0; L.upd = t; await store.set("ilk:" + id, L); return J(200, { ok: true, off: !!L.off }); }
  if (a === "ilk-del") { for (const p of [`ilkv:${id}:`, `ilkf:${id}:`, `ilkc:${id}:`]) await pmap(await store.list(p), 20, (k) => store.delete(k)); await store.delete(nk(id)); await store.delete("ilk:" + id); const F = ((await store.get("ilkfeed:" + L.byKey)) || []).filter((x) => x.id !== id); await store.set("ilkfeed:" + L.byKey, F); return J(200, { ok: true }); }
  if (a === "ilk-file-set") {
    const m = one(b.m, 80), d = String(b.b || ""); if (!/^[A-Za-z0-9+/=]+$/.test(d) || d.length < 20) return J(400, { ok: false, error: "The file is empty" }); if (d.length > 5_600_000) return J(413, { ok: false, error: "The file is larger than 4 MB. Put it on Google Drive and add a button with the link." }); if (/html|javascript|svg|x-msdownload|x-sh|android\.package/i.test(m) || /\.(html?|js|svg|exe|bat|cmd|apk|sh|msi|scr|vbs)$/i.test(b.n || "")) return J(400, { ok: false, error: "This kind of file can't be shared here" });
    const ks = (await store.list(`ilkf:${id}:`)).map((k) => +k.split(":")[2]), n = ks.length ? Math.max(...ks) + 1 : 1; if (ks.length >= 40 || n > 99) return J(400, { ok: false, error: "40 files and pictures are saved for this page already" }); await store.set(`ilkf:${id}:${n}`, { n: one(b.n, 120), m, b: d, at: t }); return J(200, { ok: true, f: n });
  }
  if (a === "ilk-file-get") { const f = await store.get(`ilkf:${id}:${num(b.n, 1, 99, 0)}`); return f ? J(200, { ok: true, n: f.n, m: f.m, b: f.b }) : J(404, { ok: false, error: "Not there" }); }
  if (a === "ilk-vis") { const R = (await all(`ilkv:${id}:`)).sort((x, y) => y.last - x.last).slice(0, 3000); return J(200, { ok: true, link: { id, t: L.t, own: L.own, need: L.need, ret: L.ret, cv: L.cv, kind: L.kind, short: L.short || "", bl: L.bl.map((x) => ({ t: x.t, x: x.x })) }, n: (await store.get(nk(id))) || {}, rows: R.map((v) => Object.assign(mine(v), { del: delAt(L, v) })) }); }
  if (a === "ilk-visdel") { const v = String(b.v || "").replace(/[^a-f0-9]/g, ""); if (!v) return J(400, { ok: false, error: "No visitor chosen" }); const x = await store.get(vk(id, v)); await store.delete(vk(id, v)); if (x) await forget(store, L, x); return J(200, { ok: true }); }
  if (a === "ilk-addr") { const k = vk(id, String(b.v || "").replace(/[^a-f0-9]/g, "")), v = await store.get(k); if (!v || !v.g || v.wd) return J(404, { ok: false, error: "No position saved" }); const ad = await addressOf(ctx.aiFetch || fetch, v.g.lat, v.g.lng); if (!ad) return J(502, { ok: false, error: "The map service didn't answer. Please try again later." }); v.g.a = ad.a; v.g.c = ad.c; await store.set(k, v); return J(200, { ok: true, g: v.g }); }
  if (a === "ilk-proof") { const p = await store.get(`ilkc:${id}:${num(b.cv, 1, 9999, L.cv)}`); return p ? J(200, { ok: true, p }) : J(404, { ok: false, error: "This version is not there any more" }); }
  return J(400, { ok: false, error: "Unknown action" });
}
