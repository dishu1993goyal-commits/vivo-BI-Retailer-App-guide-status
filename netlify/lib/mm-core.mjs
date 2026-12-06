// 📦 Material Hub — branding & POSM material (in-shop / out-shop, fixtures, counters, standees, glow signs, ACP, banners…) for every
// vivo store PAN India (NKA, RKA, exclusive, GT…): requisition → purchase (vendor / factory) → stock-in → shipment (HO → state → store)
// → deployment with photos → store asset register → VBM photo audits → repair / replace requests → loss / damage write-off.
// HO (admin app) sees every state; a state user sees their own state. Built after vWork's Material module, plus AI on every step.
//
// Storage
//   mm:cfg                      { spoc:{state:[usernames]}, sla:{P1,P2,P3 days}, kit:{channel:[{cat,qty}]}, budget:{state:₹} }
//   mm:sku   [ {code,name,cat,place,size,unit,price,sup,life,img} ]        mm:sup [ {id,name,contact,phone,cats} ]
//   mm:wh    [ {id,name,kind:"factory"|"ho"|"state"|"vendor",state,address,contact} ]
//   mm:st:<state>  [ {code,name,channel,region,retailer,address,city,vbm,phone,lat,lng,sales} ]
//   mm:inv:<whId>  { <sku>: qty }                                         (warehouse stock)
//   mm:as:<state>  { <storeCode>: { <sku>: {q,cond,at,img} } }             (store asset register)
//   mm:ix:<type>   [ summary ]   mm:d:<id> full document   (types: req po sh dep rep aud adj)
//   mm:led:<yyyymm> [ {at,doc,sku,q,from,to,kind} ]                        (stock movements)
import { randomBytes } from "node:crypto";
import { routerChat } from "./router-core.mjs";

const J = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const s = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n || 200);
const num = (v) => { const x = Number(String(v == null ? "" : v).replace(/[₹,\s]/g, "")); return isFinite(x) ? x : 0; };
const key = (v) => s(v, 40).replace(/[^A-Za-z0-9_\-.]/g, "");
const stKey = (v) => s(v, 40).replace(/[^A-Za-z0-9]/g, "_").toLowerCase();
const nid = (p) => p + Date.now().toString(36) + randomBytes(2).toString("hex");
const ist = (t) => new Date(t + 19800000).toISOString();
function jsonOf(t) { t = String(t || "").replace(/```(json)?/gi, ""); const a = t.indexOf("{"), z = t.lastIndexOf("}"); if (a < 0 || z <= a) return null; try { return JSON.parse(t.slice(a, z + 1)); } catch (e) { return null; } }

export const CATS = ["In-shop branding", "Out-shop branding", "Glow sign / signage", "ACP / facade", "Fixture / counter", "Demo table", "Light box / backlit", "Standee / cut-out", "Banner / flex / vinyl", "Wall / shelf display", "Promoter uniform / kit", "Third-party material", "Other"];
export const CHANNELS = ["NKA", "RKA", "Exclusive", "GT", "EC", "Service centre", "Other"];
const TYPES = {
  req: { name: "Requisition / material order", flow: ["draft", "submitted", "approved", "executed"], end: ["executed", "rejected"] },
  po: { name: "Purchase order", flow: ["draft", "submitted", "approved", "dispatched", "partial", "received", "settled"], end: ["settled", "rejected", "cancelled"] },
  sh: { name: "Shipment / transfer / return", flow: ["draft", "shipped", "received"], end: ["received", "cancelled"] },
  dec: { name: "Store decoration", flow: ["new", "approved", "assigned", "in_progress", "done", "closed"], end: ["closed", "rejected"] },
  dep: { name: "Deployment", flow: ["pending", "deployed", "verified"], end: ["verified", "rejected"] },
  rep: { name: "Repair / replace", flow: ["new", "approved", "assigned", "in_progress", "done", "closed"], end: ["closed", "rejected"] },
  aud: { name: "Store audit", flow: ["submitted"], end: ["submitted"] },
  adj: { name: "Loss / damage / return", flow: ["submitted", "approved"], end: ["approved", "rejected"] }
};
const DEF_CFG = { spoc: {}, sla: { P1: 2, P2: 5, P3: 10 }, kit: { Exclusive: [{ cat: "Out-shop branding", qty: 1 }, { cat: "Glow sign / signage", qty: 1 }, { cat: "Fixture / counter", qty: 1 }, { cat: "Demo table", qty: 2 }, { cat: "In-shop branding", qty: 2 }], NKA: [{ cat: "Fixture / counter", qty: 1 }, { cat: "In-shop branding", qty: 1 }, { cat: "Demo table", qty: 1 }], RKA: [{ cat: "In-shop branding", qty: 1 }, { cat: "Demo table", qty: 1 }], GT: [{ cat: "Glow sign / signage", qty: 1 }, { cat: "In-shop branding", qty: 1 }] }, budget: {} };

async function lst(store, k) { return (await store.get(k)) || []; }
async function cfgOf(store) { return Object.assign({}, DEF_CFG, (await store.get("mm:cfg")) || {}); }
function canState(ctx, st) { return ctx.HO || (ctx.myState && stKey(st) === stKey(ctx.myState)); }
function isSpoc(ctx, cfg, st) { if (ctx.HO) return true; const L = (cfg.spoc || {})[stKey(st)] || []; return L.map((x) => String(x).toLowerCase()).includes(String(ctx.rec.username || "").toLowerCase()); }
function summary(d) { return { id: d.id, no: d.no, type: d.type, state: d.state, status: d.status, at: d.at, upd: d.upd, by: d.byName, title: d.title, store: d.store ? d.store.name : "", storeCode: d.store ? d.store.code : "", from: d.from ? d.from.name : "", to: d.to ? d.to.name : "", qty: (d.lines || []).reduce((a, l) => a + num(l.qty), 0), amt: Math.round((d.lines || []).reduce((a, l) => a + num(l.qty) * num(l.price), 0)), prio: d.prio || "", due: d.due || 0, assignee: d.assignee || "", sup: d.sup || "", photos: (d.photos || []).length, ai: d.ai && d.ai.cat ? d.ai.cat : (d.cat || ""), biz: d.biz || "", demo: d.demo ? 1 : 0 }; }
async function putDoc(store, d) {
  d.upd = Date.now(); await store.set("mm:d:" + d.id, d);
  const k = "mm:ix:" + d.type, I = await lst(store, k), i = I.findIndex((x) => x.id === d.id), sm = summary(d);
  if (i >= 0) I[i] = sm; else I.unshift(sm);
  await store.set(k, I.slice(0, 20000));
}
async function nextNo(store, type, st) {
  const ym = ist(Date.now()).slice(2, 7).replace("-", ""), k = "mm:no:" + type + ":" + ym, n = ((await store.get(k)) || 0) + 1; await store.set(k, n);
  return type.toUpperCase() + "-" + (st ? stKey(st).slice(0, 3).toUpperCase() + "-" : "") + ym + "-" + String(n).padStart(4, "0");
}
async function ledger(store, rows) {
  if (!rows.length) return; const k = "mm:led:" + ist(Date.now()).slice(0, 7).replace("-", ""), L = await lst(store, k);
  await store.set(k, rows.concat(L).slice(0, 50000));
}
async function invMove(store, whId, lines, sign, check) {
  const k = "mm:inv:" + key(whId), I = (await store.get(k)) || {};
  if (check && sign < 0) { const short = lines.filter((l) => num(I[l.sku]) < num(l.qty)); if (short.length) return { ok: false, short: short.map((l) => l.name + " (have " + num(I[l.sku]) + ", need " + num(l.qty) + ")") }; }
  lines.forEach((l) => { I[l.sku] = Math.max(0, num(I[l.sku]) + sign * num(l.qty)); }); await store.set(k, I); return { ok: true };
}
async function assetMove(store, st, code, lines, sign, extra) {
  const k = "mm:as:" + stKey(st), A = (await store.get(k)) || {}, S = A[code] = A[code] || {};
  lines.forEach((l) => { const x = S[l.sku] = S[l.sku] || { q: 0 }; x.q = Math.max(0, num(x.q) + sign * num(l.qty)); x.at = Date.now(); if (extra) Object.assign(x, extra); if (!x.q) delete S[l.sku]; });
  if (!Object.keys(S).length) delete A[code];
  await store.set(k, A);
}
function cleanLines(L, skus) {
  return (Array.isArray(L) ? L : []).slice(0, 200).map((l) => { const k = skus.find((x) => x.code === s(l.sku, 40)); return { sku: s(l.sku, 40), name: k ? k.name : s(l.name, 120), cat: k ? k.cat : s(l.cat, 40), size: s(l.size, 40) || (k ? k.size : ""), qty: Math.max(0, num(l.qty)), price: num(l.price) || (k ? num(k.price) : 0), recv: Math.max(0, num(l.recv)), note: s(l.note, 200) }; }).filter((l) => l.sku && l.qty > 0);
}

// ---------------------------------------------------------------- AI
const PHOTO_SYS = `You check store photos for vivo India's branding team. For each photo say what vivo branding / POSM material is visible and its condition. Return ONLY JSON {"store_photo":true|false,"vivo_visible":true|false,"items":[{"what":"e.g. glow sign, ACP facade, demo table, standee, backlit panel, wall poster","place":"in-shop|out-shop","condition":"good|dirty|damaged|light not working|missing parts|faded","note":"short"}],"competitor_branding":"brands seen, if any","score":0-100,"issues":["short"],"summary":"one line"}`;
const TRIAGE_SYS = `You triage store branding repair / replacement requests for vivo India. Given the damage text (any language), store details and photos, return ONLY JSON {"cat":"one of: ${CATS.join(" | ")}","issue":"electrical|structural|print/graphic|cleaning|missing|other","prio":"P1|P2|P3","why":"one line","action":"repair|replace|clean|reinstall","sku":"best matching catalogue code or empty","qty":1,"est":rupees or 0,"vendor_note":"one line instruction for the vendor"}. P1 = out-shop / glow sign / safety risk / exclusive store front; P2 = in-shop fixture not usable; P3 = cosmetic.`;
async function vision(env, aiFetch, system, text, images) {
  if (!env || !env.__AIR || !images.length) return null;
  const x = await routerChat(env.__AIR, { task: "vision", system, messages: [{ role: "user", content: text }], images: images.slice(0, 4), json: true, maxTokens: 1200, temperature: 0.2 }, aiFetch, { budgetMs: 22000, callMs: 20000, log: env.__AIRLOG });
  return x && x.ok ? jsonOf(x.text) : null;
}
async function photoData(store, ids) { const out = []; for (const id of (ids || []).slice(0, 4)) { const im = await store.get("pubimg:" + key(id)); if (im && im.b64 && !/svg/.test(im.mime || "")) out.push("data:" + (im.mime || "image/jpeg") + ";base64," + im.b64); } return out; }

export async function mmAction(b, ctx0) {
  const { store, t, app, rec, env, aiFetch, askAI } = ctx0, a = b.action, HO = app === "admin";
  const ctx = { HO, rec, myState: rec.state || "" };
  const meName = rec.fullName || rec.username || "user";
  const scopeState = (st) => (HO ? s(st, 40) : ctx.myState);

  if (a === "mm-boot") {
    const [cfg, skus, whs, sups] = await Promise.all([cfgOf(store), lst(store, "mm:sku"), lst(store, "mm:wh"), lst(store, "mm:sup")]);
    return J(200, { ok: true, ho: HO, state: ctx.myState, me: meName, spoc: ctx.myState ? isSpoc(ctx, cfg, ctx.myState) : HO, cfg, skus, whs: HO ? whs : whs.filter((w) => w.kind !== "state" || stKey(w.state) === stKey(ctx.myState)), sups, cats: CATS, channels: CHANNELS, types: TYPES });
  }
  // ---- 🎓 sample data (HO)
  if (a === "mm-seed") {
    if (!HO) return J(403, { ok: false, error: "Only HO can load sample data" });
    const M = await import("./mm-seed.mjs"), part = Math.max(0, Math.min(3, Math.round(num(b.part)))), t0 = t;
    if (part === 0) {
      const m = M.seedMasters(), cur = await cfgOf(store);
      await Promise.all([store.set("mm:sku", m.skus), store.set("mm:wh", m.whs), store.set("mm:sup", m.sups), store.set("mm:cfg", Object.assign({}, cur, { kit: m.kit, sla: { P1: 2, P2: 5, P3: 10 } })), store.set("mm:inv:FAC-GN", Object.fromEntries(m.skus.map((k) => [k.code, k.price > 30000 ? 40 : /sq ft/.test(k.size) ? 20000 : 600]))), store.set("mm:inv:HO-DEL", Object.fromEntries(m.skus.map((k) => [k.code, k.price > 30000 ? 8 : /sq ft/.test(k.size) ? 5000 : 120])))]
        .concat(Object.keys(M.SEED_PHOTOS).map((id) => store.set("pubimg:" + id, { mime: "image/svg+xml", b64: M.SEED_PHOTOS[id], at: t, by: "demo" }))));
    }
    const o = M.seedPart(part, t0), SL = await lst(store, "mm:states");
    for (const st of Object.keys(o.stores)) { await store.set("mm:st:" + stKey(st), o.stores[st]); await store.set("mm:as:" + stKey(st), o.assets[st]); if (!SL.includes(st)) SL.push(st); }
    await store.set("mm:states", SL);
    for (const w of Object.keys(o.inv)) await store.set("mm:inv:" + w, o.inv[w]);
    for (let i = 0; i < o.docs.length; i += 25) await Promise.all(o.docs.slice(i, i + 25).map((d) => { d.upd = d.hist[d.hist.length - 1].at; return store.set("mm:d:" + d.id, d); }));
    if (part === 0) { const W = { kind: "wh", id: "HO-DEL", name: "HO central material warehouse" }, k = M.SEED_SKUS, L = (c, q, r) => { const z = k.find((x) => x.code === c); return { sku: c, name: z.name, cat: z.cat, size: z.size, qty: q, price: z.price, recv: r == null ? q : r, note: "" }; };
      [["po", "received", "vivo factory — Greater Noida → HO: X series launch kit", [L("IS-TOWER", 120), L("DT-ISL", 30), L("IS-POST", 4000)], 21], ["po", "dispatched", "vivo factory → HO: shop-in-shop units (NKA)", [L("TP-SHOP", 25, 0)], 6], ["po", "submitted", "Krafton Fixtures → HO: counter units PAN India", [L("FX-CTR6", 60, 0), L("FX-CTR4", 90, 0)], 1]].forEach(([ty, stt, title, lines, ago], i) => { const at = t0 - ago * 864e5; o.docs.push({ id: "dmho" + i, type: ty, no: "PO-HO-S00" + (i + 1), at, upd: at + 864e5, by: "demo", byName: "HO branding team", status: stt, state: "HO", title, sup: i === 2 ? "Krafton Fixtures" : "vivo factory", to: W, lines, photos: [], note: "", hist: [{ at, by: "HO branding team", act: "created" }, { at: at + 864e5, by: "HO", act: stt }], demo: true }); });
      await Promise.all(o.docs.filter((d) => d.state === "HO").map((d) => store.set("mm:d:" + d.id, d))); }
    const byT = {}; o.docs.forEach((d) => { (byT[d.type] = byT[d.type] || []).push(summary(d)); });
    for (const ty of Object.keys(byT)) { const ids = new Set(byT[ty].map((x) => x.id)), I = (await lst(store, "mm:ix:" + ty)).filter((x) => !ids.has(x.id)); await store.set("mm:ix:" + ty, byT[ty].concat(I).sort((x, y) => y.upd - x.upd)); }
    const lk = "mm:led:" + ist(t).slice(0, 7).replace("-", ""); await store.set(lk, o.ledger.concat(await lst(store, lk)).slice(0, 50000));
    return J(200, { ok: true, part, states: Object.keys(o.stores), stores: Object.values(o.stores).reduce((x, y) => x + y.length, 0), docs: o.docs.length, more: part < 3 });
  }
  if (a === "mm-seed-clear") {
    if (!HO) return J(403, { ok: false, error: "Only HO" }); if (!store.list) return J(400, { ok: false, error: "Not supported here" });
    const ks = (await store.list("mm:")).concat(["pubimg:mmdemofront", "pubimg:mmdemoinshop", "pubimg:mmdemodamage", "pubimg:mmdemorepaired"]);
    for (let i = 0; i < ks.length; i += 40) await Promise.all(ks.slice(i, i + 40).map((k) => store.delete(k).catch(() => null)));
    return J(200, { ok: true, n: ks.length });
  }
  // ---- masters (HO)
  if (a === "mm-master-save") {
    if (!HO) return J(403, { ok: false, error: "Only HO can change the masters" });
    const L = Array.isArray(b.list) ? b.list : [];
    if (b.kind === "sku") { const out = L.slice(0, 3000).map((x) => ({ code: key(x.code) || nid("M").slice(0, 10), name: s(x.name, 120), cat: CATS.includes(x.cat) ? x.cat : (CATS.find((c) => c.toLowerCase().startsWith(String(x.cat || "").toLowerCase().slice(0, 5))) || "Other"), place: /out/i.test(x.place) ? "out-shop" : "in-shop", size: s(x.size, 60), unit: s(x.unit, 10) || "pcs", price: num(x.price), sup: s(x.sup, 80), life: Math.round(num(x.life)) || 24, img: key(x.img) })).filter((x) => x.name); await store.set("mm:sku", out); return J(200, { ok: true, n: out.length }); }
    if (b.kind === "wh") { const out = L.slice(0, 500).map((x) => ({ id: key(x.id) || nid("W"), name: s(x.name, 100), kind: ["factory", "ho", "state", "vendor"].includes(x.kind) ? x.kind : "state", state: s(x.state, 40), address: s(x.address, 200), contact: s(x.contact, 100) })).filter((x) => x.name); await store.set("mm:wh", out); return J(200, { ok: true, n: out.length }); }
    if (b.kind === "sup") { const out = L.slice(0, 500).map((x) => ({ id: key(x.id) || nid("S"), name: s(x.name, 100), contact: s(x.contact, 80), phone: s(x.phone, 20), cats: s(x.cats, 200), states: s(x.states, 300) })).filter((x) => x.name); await store.set("mm:sup", out); return J(200, { ok: true, n: out.length }); }
    if (b.kind === "cfg") { const c = b.cfg || {}, cur = await cfgOf(store); const nc = { spoc: {}, sla: { P1: num(c.sla && c.sla.P1) || 2, P2: num(c.sla && c.sla.P2) || 5, P3: num(c.sla && c.sla.P3) || 10 }, kit: {}, budget: {} };
      Object.keys(c.spoc || {}).forEach((k) => { nc.spoc[stKey(k)] = String(c.spoc[k] || "").split(/[,\s]+/).map((x) => s(x, 40)).filter(Boolean).slice(0, 10); });
      Object.keys(c.kit || cur.kit).forEach((ch) => { nc.kit[ch] = ((c.kit || cur.kit)[ch] || []).slice(0, 20).map((x) => ({ cat: CATS.includes(x.cat) ? x.cat : "Other", qty: Math.max(1, Math.round(num(x.qty))) })); });
      Object.keys(c.budget || {}).forEach((k) => { nc.budget[stKey(k)] = num(c.budget[k]); });
      await store.set("mm:cfg", nc); return J(200, { ok: true, cfg: nc }); }
    return J(400, { ok: false, error: "Unknown master" });
  }
  if (a === "mm-photo") {   // one photo (already shrunk on the phone) → id served at /api/auth?img=<id>
    const m = String(b.data || "").match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/); if (!m || m[2].length > 2.2e6) return J(400, { ok: false, error: "Photo too big or not an image" });
    const id = "mm" + Date.now().toString(36) + randomBytes(6).toString("hex"); await store.set("pubimg:" + id, { mime: m[1], b64: m[2], at: t, by: rec.username, gps: b.gps || null }); return J(200, { ok: true, id });
  }
  // ---- stores (per state)
  if (a === "mm-stores") {
    const st = scopeState(b.state); if (!st) return J(400, { ok: false, error: "Pick a state" });
    const [S, A, cfg, skus] = await Promise.all([lst(store, "mm:st:" + stKey(st)), store.get("mm:as:" + stKey(st)), cfgOf(store), lst(store, "mm:sku")]);
    const catOf = {}; skus.forEach((k) => { catOf[k.code] = k.cat; });
    const rows = S.map((x) => { const as = (A || {})[x.code] || {}, have = {}; let q = 0, val = 0, bad = 0; Object.keys(as).forEach((k) => { if (k === "__audit") return; const c = catOf[k] || "Other"; have[c] = (have[c] || 0) + num(as[k].q); q += num(as[k].q); val += num(as[k].q) * num((skus.find((z) => z.code === k) || {}).price); if (as[k].cond && as[k].cond !== "good") bad++; });
      const need = (cfg.kit[x.channel] || []).filter((r) => (have[r.cat] || 0) < r.qty).map((r) => r.cat + " ×" + (r.qty - (have[r.cat] || 0)));
      return Object.assign({}, x, { q, val: Math.round(val), bad, need, audit: (as.__audit || {}).at || 0 }); });
    return J(200, { ok: true, state: st, rows });
  }
  if (a === "mm-stores-save") {
    const st = scopeState(b.state); if (!st || !canState(ctx, st)) return J(403, { ok: false, error: "Not your state" });
    const k = "mm:st:" + stKey(st), cur = b.replace ? [] : await lst(store, k), by = {}; cur.forEach((x) => { by[x.code] = x; });
    (Array.isArray(b.rows) ? b.rows : []).slice(0, 30000).forEach((x) => { const code = key(x.code); if (!code) return; const ch = CHANNELS.find((c) => c.toLowerCase() === String(x.channel || "").toLowerCase()) || (/nka|national|croma|reliance|vijay/i.test(x.channel) ? "NKA" : /rka|regional/i.test(x.channel) ? "RKA" : /excl|ec\b/i.test(x.channel) ? "Exclusive" : /gt|general/i.test(x.channel) ? "GT" : "Other");
      by[code] = Object.assign(by[code] || {}, { code, name: s(x.name, 120), channel: ch, region: s(x.region, 80), retailer: s(x.retailer, 120), address: s(x.address, 250), city: s(x.city, 60), vbm: s(x.vbm, 80), phone: s(x.phone, 20), sales: num(x.sales), lat: num(x.lat) || null, lng: num(x.lng) || null }); });
    const out = Object.values(by); await store.set(k, out); const SL = await lst(store, "mm:states"); if (!SL.includes(st)) { SL.push(st); await store.set("mm:states", SL); } return J(200, { ok: true, n: out.length });
  }
  if (a === "mm-store") {   // 🏪 one store: assets, history, open requests, audits
    const st = scopeState(b.state), code = key(b.code), S = (await lst(store, "mm:st:" + stKey(st))).find((x) => x.code === code);
    if (!S) return J(404, { ok: false, error: "Store not found" });
    const A = ((await store.get("mm:as:" + stKey(st))) || {})[code] || {}, types = ["rep", "dep", "aud", "sh"], docs = [];
    for (const ty of types) (await lst(store, "mm:ix:" + ty)).filter((d) => d.storeCode === code).slice(0, 30).forEach((d) => docs.push(d));
    return J(200, { ok: true, store: S, assets: A, docs: docs.sort((x, y) => y.at - x.at) });
  }
  // ---- documents
  if (a === "mm-list") {
    const ty = TYPES[b.type] ? b.type : "rep"; let L = await lst(store, "mm:ix:" + ty);
    if (!HO) L = L.filter((d) => stKey(d.state) === stKey(ctx.myState)); else if (b.state) L = L.filter((d) => stKey(d.state) === stKey(b.state));
    if (b.status) L = L.filter((d) => d.status === b.status);
    if (b.sup) { const v = String(b.sup).toLowerCase(); L = L.filter((d) => String(d.sup || "").toLowerCase() === v || String(d.assignee || "").toLowerCase() === v); }
    if (b.q) { const q = String(b.q).toLowerCase(); L = L.filter((d) => JSON.stringify(d).toLowerCase().includes(q)); }
    return J(200, { ok: true, list: L.slice(0, 1500), total: L.length });
  }
  if (a === "mm-get") { const d = await store.get("mm:d:" + key(b.id)); if (!d || !canState(ctx, d.state)) return J(404, { ok: false, error: "Not found" }); return J(200, { ok: true, doc: d }); }
  if (a === "mm-save") {   // create / edit (draft or new)
    const x = b.doc || {}, ty = TYPES[x.type] ? x.type : null; if (!ty) return J(400, { ok: false, error: "Unknown document" });
    const st = scopeState(x.state) || (ty === "po" && HO ? "HO" : ""); if (!st) return J(400, { ok: false, error: "Pick the state" });
    const skus = await lst(store, "mm:sku"), old = x.id ? await store.get("mm:d:" + key(x.id)) : null;
    if (old && (!canState(ctx, old.state) || !["draft", "new", "pending"].includes(old.status))) return J(400, { ok: false, error: "Only a draft can be edited" });
    const d = old || { id: nid("d"), type: ty, no: await nextNo(store, ty, st === "HO" ? "" : st), at: t, by: rec.username, byName: meName, status: TYPES[ty].flow[0], hist: [{ at: t, by: meName, act: "created" }] };
    Object.assign(d, { state: st, title: s(x.title, 160), from: x.from ? { kind: s(x.from.kind, 10), id: key(x.from.id), name: s(x.from.name, 120) } : d.from || null, to: x.to ? { kind: s(x.to.kind, 10), id: key(x.to.id), name: s(x.to.name, 120) } : d.to || null, store: x.store && x.store.code ? { code: key(x.store.code), name: s(x.store.name, 120), channel: s(x.store.channel, 20) } : d.store || null, lines: cleanLines(x.lines, skus), photos: (Array.isArray(x.photos) ? x.photos : d.photos || []).map(key).filter(Boolean).slice(0, 12), note: s(x.note, 1500), prio: ["P1", "P2", "P3"].includes(x.prio) ? x.prio : d.prio || "", sup: s(x.sup, 100) || d.sup || "", track: s(x.track, 80) || d.track || "", carrier: s(x.carrier, 80) || d.carrier || "", budget: num(x.budget) || d.budget || 0, start: s(x.start, 20), end: s(x.end, 20), place: s(x.place, 20), gps: x.gps || d.gps || null, items: Array.isArray(x.items) ? x.items.slice(0, 80).map((i) => ({ sku: s(i.sku, 40), name: s(i.name, 120), cond: ["good", "dirty", "damaged", "missing", "not working"].includes(i.cond) ? i.cond : "good", q: num(i.q), img: key(i.img) })) : d.items || [] });
    Object.assign(d, { biz: s(x.biz, 40) || d.biz || "", kind: s(x.kind, 20) || d.kind || "", cat: s(x.cat, 40) || d.cat || "", stores: Array.isArray(x.stores) ? x.stores.slice(0, 500).map((z) => ({ code: key(z.code), name: s(z.name, 120), channel: s(z.channel, 20) })) : d.stores || [], dec: x.dec ? { kind: s(x.dec.kind, 40), area: num(x.dec.area), fortress: !!x.dec.fortress, basic: !!x.dec.basic, quote: num(x.dec.quote), points: (Array.isArray(x.dec.points) ? x.dec.points : []).slice(0, 40).map((p) => ({ name: s(p.name, 80), qty: num(p.qty) || 1, req: s(p.req, 200) })) } : d.dec || null, posn: s(x.posn, 80) || d.posn || "" });
    if (ty === "rep" && !d.prio) d.prio = "P2";
    if (ty === "dec" && !d.prio) d.prio = "P2";
    if (ty === "rep") { const cfg = await cfgOf(store); d.due = d.at + (cfg.sla[d.prio] || 5) * 864e5; }
    if (ty === "dec") d.due = Date.parse(d.end) || d.at + 30 * 864e5;
    // a store audit takes effect at once: conditions on the register, missing items reduce it
    if (ty === "aud" && !old) {
      const k = "mm:as:" + stKey(st), A = (await store.get(k)) || {}, S = A[d.store.code] = A[d.store.code] || {};
      d.items.forEach((i) => { if (!i.sku) return; const z = S[i.sku] = S[i.sku] || { q: 0 }; if (i.cond === "missing") z.q = Math.max(0, num(z.q) - Math.max(1, num(i.q) || 1)); else { if (num(i.q)) z.q = num(i.q); z.cond = i.cond; } z.at = t; if (i.img) z.img = i.img; if (!z.q) delete S[i.sku]; });
      S.__audit = { at: t, by: meName, id: d.id }; await store.set(k, A);
    }
    await putDoc(store, d); return J(200, { ok: true, doc: d });
  }
  if (a === "mm-act") {   // move a document along its flow (stock / assets change here)
    const d = await store.get("mm:d:" + key(b.id)); if (!d || !canState(ctx, d.state === "HO" ? ctx.myState || "HO" : d.state) && !HO) return J(404, { ok: false, error: "Not found" });
    const cfg = await cfgOf(store), act = s(b.act, 20), note = s(b.note, 800), photos = (Array.isArray(b.photos) ? b.photos : []).map(key).filter(Boolean).slice(0, 8), spoc = HO || isSpoc(ctx, cfg, d.state);
    const go = (st2) => { d.status = st2; d.hist.push({ at: t, by: meName, act, note, photos }); if (photos.length) d.photos = (d.photos || []).concat(photos).slice(0, 24); };
    const need = (cond, msg) => { if (!cond) throw new Error(msg); };
    try {
      if (act === "reject") { need(spoc, "Only the state SPOC or HO can reject"); go("rejected"); }
      else if (act === "cancel") { need(["draft", "new", "submitted", "pending"].includes(d.status), "Too late to cancel"); go("cancelled"); }
      else if (d.type === "req" || d.type === "adj") {
        if (act === "submit") { need(d.status === "draft", "Already submitted"); go("submitted"); }
        else if (act === "execute") { need(d.type === "req" && d.status === "approved", "Approve first"); need(spoc, "SPOC / HO"); const whs = await lst(store, "mm:wh"), w = whs.find((x) => x.id === key(b.wh)); need(w, "Pick the warehouse to ship from"); const tg = (d.stores || []).length ? d.stores : d.store ? [d.store] : []; need(tg.length, "No stores on this plan"); const made = [];
          for (const z of tg.slice(0, 300)) { const sh = { id: nid("d"), type: "sh", no: await nextNo(store, "sh", d.state), at: t, by: rec.username, byName: meName, status: "draft", state: d.state, biz: d.biz === "Daily order" ? "Daily order" : "Requisition plan", title: "→ " + z.name, from: { kind: "wh", id: w.id, name: w.name }, to: { kind: "store", id: z.code, name: z.name }, store: z, lines: d.lines.map((l) => Object.assign({}, l, { recv: 0 })), photos: [], note: "From " + d.no + " · " + d.title, src: d.id, hist: [{ at: t, by: meName, act: "created from " + d.no }] }; await putDoc(store, sh); made.push(sh.no); }
          d.made = made; go("executed"); d.hist[d.hist.length - 1].note = made.length + " draft shipments: " + made.slice(0, 20).join(", "); }
        else if (act === "approve") { need(spoc, "Only the state SPOC or HO can approve"); need(d.status === "submitted", "Submit first");
          if (d.type === "adj") { const sg = d.kind === "gain" ? 1 : -1; if (d.from && d.from.kind === "wh") await invMove(store, d.from.id, d.lines, sg, false); if (d.store) await assetMove(store, d.state, d.store.code, d.lines, sg); await ledger(store, d.lines.map((l) => ({ at: t, doc: d.no, sku: l.sku, q: sg * l.qty, from: d.from ? d.from.name : d.store ? d.store.name : "", to: sg > 0 ? "count surplus" : "write-off", kind: d.kind || "loss" }))); }
          go("approved"); }
      } else if (d.type === "po") {
        if (act === "submit") { need(d.status === "draft", "Already submitted"); go("submitted"); }
        else if (act === "approve") { need(HO, "HO approves purchase orders"); need(d.status === "submitted", "Submit first"); go("approved"); }
        else if (act === "dispatch") { need(["approved", "dispatched"].includes(d.status), "Approve first"); d.track = s(b.track, 80) || d.track; go("dispatched"); }
        else if (act === "receive") { need(["approved", "dispatched", "partial"].includes(d.status), "Not ready to receive"); need(d.to && d.to.kind === "wh", "No receiving warehouse");
          const got = (Array.isArray(b.recv) ? b.recv : []).reduce((m, r) => { m[r.sku] = num(r.q); return m; }, {}), mv = [];
          d.lines.forEach((l) => { const q = Math.min(num(got[l.sku] != null ? got[l.sku] : l.qty - l.recv), l.qty - l.recv); if (q > 0) { l.recv += q; mv.push({ sku: l.sku, name: l.name, qty: q }); } });
          await invMove(store, d.to.id, mv, 1, false); await ledger(store, mv.map((l) => ({ at: t, doc: d.no, sku: l.sku, q: l.qty, from: d.sup || "supplier", to: d.to.name, kind: "stock-in" })));
          go(d.lines.every((l) => l.recv >= l.qty) ? "received" : "partial"); }
        else if (act === "settle") { need(HO || spoc, "HO / SPOC settles"); need(d.status === "received", "Receive everything first"); d.inv = s(b.inv, 60); d.invAmt = num(b.invAmt) || d.lines.reduce((x, l) => x + l.qty * l.price, 0); d.settledAt = t; go("settled"); }
      } else if (d.type === "sh") {
        if (act === "ship") { need(d.status === "draft", "Already shipped"); need(d.from && (d.from.kind === "wh" || d.from.kind === "store"), "Pick where it ships from");
          if (d.from.kind === "store") { const A = ((await store.get("mm:as:" + stKey(d.state))) || {})[d.from.id] || {}, short = d.lines.filter((l) => num((A[l.sku] || {}).q) < l.qty); if (short.length) throw new Error("The store does not have: " + short.map((l) => l.name + " (has " + num((A[l.sku] || {}).q) + ")").join("; ")); await assetMove(store, d.state, d.from.id, d.lines, -1); }
          else { const r = await invMove(store, d.from.id, d.lines, -1, true); if (!r.ok) throw new Error("Not enough stock: " + r.short.join("; ")); }
          d.track = s(b.track, 80) || d.track; d.carrier = s(b.carrier, 80) || d.carrier; await ledger(store, d.lines.map((l) => ({ at: t, doc: d.no, sku: l.sku, q: -l.qty, from: d.from.name, to: d.to ? d.to.name : "", kind: "ship" }))); go("shipped"); }
        else if (act === "receive") { need(d.status === "shipped", "Not shipped yet");
          if (d.to && d.to.kind === "wh") await invMove(store, d.to.id, d.lines, 1, false);
          else if (d.store) { // received at the store → a deployment task with the same lines
            const dep = { id: nid("d"), type: "dep", no: await nextNo(store, "dep", d.state), at: t, by: rec.username, byName: meName, status: "pending", state: d.state, title: "Install " + d.lines.map((l) => l.name).join(", ").slice(0, 120), store: d.store, lines: d.lines.map((l) => Object.assign({}, l)), photos: [], note: "From shipment " + d.no, src: d.id, hist: [{ at: t, by: meName, act: "created from " + d.no }] };
            await putDoc(store, dep); d.dep = dep.id; }
          await ledger(store, d.lines.map((l) => ({ at: t, doc: d.no, sku: l.sku, q: l.qty, from: d.from ? d.from.name : "", to: d.to ? d.to.name : d.store ? d.store.name : "", kind: "receive" }))); go("received"); }
      } else if (d.type === "dep") {
        if (act === "deploy") { need(d.status === "pending", "Already done"); need(photos.length || (d.photos || []).length, "Add the installation photos"); go("deployed");
          await assetMove(store, d.state, d.store.code, d.lines, 1, { cond: "good", img: photos[0] || (d.photos || [])[0] || "" }); }
        else if (act === "verify") { need(spoc, "SPOC / HO verifies"); go("verified"); }
      } else if (d.type === "rep" || d.type === "dec") {
        if (act === "approve") { need(spoc, "Only the state branding SPOC or HO can approve"); need(d.status === "new", "Already approved"); if (b.prio && ["P1", "P2", "P3"].includes(b.prio)) { d.prio = b.prio; d.due = d.at + (cfg.sla[d.prio] || 5) * 864e5; } go("approved"); }
        else if (act === "assign") { need(spoc, "SPOC / HO assigns"); need(["approved", "assigned"].includes(d.status), "Approve first"); d.assignee = s(b.assignee, 100); d.sup = s(b.sup, 100) || d.sup; if (num(b.quote)) d.quote = num(b.quote); go("assigned"); }
        else if (act === "start") { need(["approved", "assigned"].includes(d.status), "Assign first"); go("in_progress"); }
        else if (act === "done") { need(["approved", "assigned", "in_progress"].includes(d.status), "Not in progress"); need(photos.length, "Add the after-repair photo");
          if (b.useStock && b.wh) { const r = await invMove(store, b.wh, d.lines, -1, true); if (!r.ok) throw new Error("Not enough stock: " + r.short.join("; ")); await ledger(store, d.lines.map((l) => ({ at: t, doc: d.no, sku: l.sku, q: -l.qty, from: b.wh, to: d.store.name, kind: "replace" }))); }
          if (d.store) { const k = "mm:as:" + stKey(d.state), A = (await store.get(k)) || {}, S = A[d.store.code] = A[d.store.code] || {}; d.lines.forEach((l) => { const z = S[l.sku] = S[l.sku] || { q: 0 }; if (!z.q) z.q = l.qty; z.cond = "good"; z.at = t; z.img = photos[0]; }); await store.set(k, A); }
          if (num(b.cost)) d.cost = num(b.cost); d.doneAt = t; go("done"); }
        else if (act === "close") { need(d.status === "done", "Mark it done first"); go("closed"); }
        else if (act === "reopen") { need(["done", "closed"].includes(d.status), "Still open"); go("in_progress"); }
        else if (act === "comment") { d.hist.push({ at: t, by: meName, act: "comment", note, photos }); }
      } else throw new Error("Nothing to do");
    } catch (e) { return J(400, { ok: false, error: e.message }); }
    await putDoc(store, d); return J(200, { ok: true, doc: d });
  }
  if (a === "mm-assets-sum") {   // 🏷 Store assets summary (like vChat "Shop assets": total qty & ₹, by category / SKU / condition / channel)
    const sts = HO ? (b.state ? [b.state] : await lst(store, "mm:states")) : [ctx.myState], skus = await lst(store, "mm:sku"), P = {}; skus.forEach((k) => { P[k.code] = k; });
    const cat = {}, sku = {}, cond = {}, ch = {}; let q = 0, val = 0, storesWith = 0, storesAll = 0;
    for (const st of sts.slice(0, 40)) { const [S, A] = await Promise.all([lst(store, "mm:st:" + stKey(st)), store.get("mm:as:" + stKey(st))]); const chOf = {}; S.forEach((z) => { chOf[z.code] = z.channel; }); storesAll += S.length;
      Object.keys(A || {}).forEach((code) => { let any = false; Object.keys(A[code]).forEach((k) => { if (k === "__audit") return; const x = A[code][k], z = P[k] || { name: k, cat: "Other", price: 0 }, v = num(x.q) * num(z.price); any = true; q += num(x.q); val += v;
        const c = cat[z.cat] = cat[z.cat] || { q: 0, v: 0, bad: 0 }; c.q += num(x.q); c.v += v; if (x.cond && x.cond !== "good") c.bad++;
        const s2 = sku[k] = sku[k] || { name: z.name, cat: z.cat, q: 0, v: 0, stores: 0 }; s2.q += num(x.q); s2.v += v; s2.stores++;
        cond[x.cond || "good"] = (cond[x.cond || "good"] || 0) + 1; const h = chOf[code] || "Other"; ch[h] = (ch[h] || 0) + v; }); if (any) storesWith++; }); }
    return J(200, { ok: true, q, val: Math.round(val), storesWith, storesAll, cat, sku, cond, ch });
  }
  // ---- stock
  if (a === "mm-stock") {
    const whs = (await lst(store, "mm:wh")).filter((w) => HO || w.kind !== "state" || stKey(w.state) === stKey(ctx.myState)), skus = await lst(store, "mm:sku"), out = [];
    for (const w of whs) { const I = (await store.get("mm:inv:" + key(w.id))) || {}; Object.keys(I).forEach((k) => { if (!I[k]) return; const z = skus.find((x) => x.code === k) || {}; out.push({ wh: w.id, whName: w.name, state: w.state, sku: k, name: z.name || k, cat: z.cat || "", qty: I[k], val: Math.round(I[k] * num(z.price)) }); }); }
    const sh = (await lst(store, "mm:ix:sh")).filter((d) => d.status === "shipped" && (HO || stKey(d.state) === stKey(ctx.myState))).slice(0, 300), transit = {};
    for (const x of sh) { const d = await store.get("mm:d:" + x.id); (d && d.lines || []).forEach((l) => { transit[l.sku] = (transit[l.sku] || 0) + l.qty; }); }
    return J(200, { ok: true, rows: out, transit, nTransit: sh.length });
  }
  if (a === "mm-ledger") { const k = "mm:led:" + (s(b.ym, 6) || ist(t).slice(0, 7).replace("-", "")); return J(200, { ok: true, rows: (await lst(store, k)).slice(0, 5000) }); }
  // ---- dashboard
  if (a === "mm-dash") {
    const states = HO ? (b.state ? [b.state] : null) : [ctx.myState], [skus, whs] = await Promise.all([lst(store, "mm:sku"), lst(store, "mm:wh")]);
    const price = {}, catOf = {}; skus.forEach((k) => { price[k.code] = num(k.price); catOf[k.code] = k.cat; });
    const IX = {}; for (const ty of Object.keys(TYPES)) { IX[ty] = (await lst(store, "mm:ix:" + ty)).filter((d) => !states || states.some((x) => stKey(x) === stKey(d.state))); }
    const stList = states || [...new Set((await lst(store, "mm:states")).concat(whs.filter((w) => w.state).map((w) => w.state)).concat(Object.keys(IX).flatMap((k) => IX[k].map((d) => d.state))).filter((x) => x && x !== "HO"))];
    const per = [], cfg = await cfgOf(store);
    for (const st of stList) {
      const [S, A] = await Promise.all([lst(store, "mm:st:" + stKey(st)), store.get("mm:as:" + stKey(st))]); let stores = S.length, branded = 0, gaps = 0, val = 0, bad = 0, audited30 = 0;
      S.forEach((x) => { const as = (A || {})[x.code] || {}, have = {}; let any = false; Object.keys(as).forEach((k) => { if (k === "__audit") return; any = true; have[catOf[k] || "Other"] = (have[catOf[k] || "Other"] || 0) + num(as[k].q); val += num(as[k].q) * (price[k] || 0); if (as[k].cond && as[k].cond !== "good") bad++; }); if (any) branded++; if ((cfg.kit[x.channel] || []).some((r) => (have[r.cat] || 0) < r.qty)) gaps++; if (as.__audit && t - as.__audit.at < 30 * 864e5) audited30++; });
      const rep = IX.rep.filter((d) => stKey(d.state) === stKey(st)), open = rep.filter((d) => !["closed", "rejected", "cancelled"].includes(d.status));
      per.push({ state: st, stores, branded, gaps, val: Math.round(val), bad, audited30, openRep: open.length, overdue: open.filter((d) => d.due && d.due < t && d.status !== "done").length, pendDep: IX.dep.filter((d) => stKey(d.state) === stKey(st) && d.status === "pending").length });
    }
    let stockVal = 0, stockQty = 0; for (const w of whs.filter((w) => !states || states.some((x) => stKey(x) === stKey(w.state)) || (HO && !b.state))) { const I = (await store.get("mm:inv:" + key(w.id))) || {}; Object.keys(I).forEach((k) => { stockQty += num(I[k]); stockVal += num(I[k]) * (price[k] || 0); }); }
    const reps = IX.rep, closed = reps.filter((d) => d.status === "closed" || d.status === "done");
    return J(200, { ok: true, per, stockVal: Math.round(stockVal), stockQty, poOpen: IX.po.filter((d) => !TYPES.po.end.includes(d.status)).length, poVal: IX.po.filter((d) => !["rejected", "cancelled"].includes(d.status)).reduce((x, d) => x + d.amt, 0), shTransit: IX.sh.filter((d) => d.status === "shipped").length, repByCat: reps.reduce((m, d) => { m[d.ai || "Not classified"] = (m[d.ai || "Not classified"] || 0) + 1; return m; }, {}), repOpen: reps.filter((d) => !["closed", "rejected", "cancelled"].includes(d.status)).length, repClosed: closed.length, recent: [].concat(...Object.values(IX)).sort((x, y) => y.upd - x.upd).slice(0, 12) });
  }
  // ---- AI
  if (a === "mm-ai-photo") {   // 📸 what branding is in these photos and in what condition
    const imgs = (Array.isArray(b.data) ? b.data : []).filter((u) => /^data:image\//.test(u)).slice(0, 4).concat(await photoData(store, b.ids));
    if (!imgs.length) return J(400, { ok: false, error: (b.ids || []).length ? "These are sample drawings — take a real store photo to try the AI check." : "Add a photo" });
    const r = await vision(env, aiFetch, PHOTO_SYS, "Store: " + s(b.store, 120) + " · channel " + s(b.channel, 20) + ". Expected material: " + s(b.expect, 300), imgs);
    return r ? J(200, { ok: true, check: r }) : J(502, { ok: false, error: "AI photo check is busy — try again (HO: add a vision key in 🔀 AI Router)." });
  }
  if (a === "mm-ai-triage") {   // 🛠 classify a repair request, set priority, match the catalogue
    const skus = await lst(store, "mm:sku"), imgs = (Array.isArray(b.data) ? b.data : []).filter((u) => /^data:image\//.test(u)).slice(0, 3).concat(await photoData(store, b.ids));
    const text = "DAMAGE: " + s(b.text, 800) + "\nSTORE: " + s(b.store, 120) + " (" + s(b.channel, 20) + ")\nCATALOGUE (code · name · category · size · ₹):\n" + skus.slice(0, 250).map((k) => k.code + " · " + k.name + " · " + k.cat + " · " + k.size + " · " + k.price).join("\n");
    let r = imgs.length ? await vision(env, aiFetch, TRIAGE_SYS, text, imgs) : null;
    if (!r && askAI) { const x = await askAI(env, "Triage this request.", text, [], aiFetch, { system: TRIAGE_SYS, json: true, raw: true, maxTokens: 700, label: "REQUEST" }); r = x && x.ok ? jsonOf(x.text) : null; }
    if (!r) return J(502, { ok: false, error: "AI is busy — try again in a minute." });
    const k = skus.find((x) => x.code === r.sku); r.skuName = k ? k.name : ""; r.price = k ? k.price : 0;
    // same store + same category still open → probably a duplicate
    if (b.storeCode) { const open = (await lst(store, "mm:ix:rep")).filter((d) => d.storeCode === key(b.storeCode) && !["closed", "rejected", "cancelled"].includes(d.status)); r.dupes = open.slice(0, 3).map((d) => d.no + " · " + d.title + " · " + d.status); }
    return J(200, { ok: true, tri: r });
  }
  if (a === "mm-ai-ask" || a === "mm-ai-plan" || a === "mm-ai-digest") {
    const st = HO ? s(b.state, 40) : ctx.myState, skus = await lst(store, "mm:sku"), whs = await lst(store, "mm:wh"), cfg = await cfgOf(store), lines = [];
    const sts = st ? [st] : [...new Set((await lst(store, "mm:states")).concat(whs.map((w) => w.state)).filter(Boolean))];
    for (const x of sts.slice(0, 30)) {
      const [S, A] = await Promise.all([lst(store, "mm:st:" + stKey(x)), store.get("mm:as:" + stKey(x))]), catOf = {}; skus.forEach((k) => { catOf[k.code] = k.cat; });
      const gaps = []; S.forEach((z) => { const as = (A || {})[z.code] || {}, have = {}; Object.keys(as).forEach((k) => { if (k !== "__audit") have[catOf[k] || "Other"] = (have[catOf[k] || "Other"] || 0) + num(as[k].q); }); const need = (cfg.kit[z.channel] || []).filter((r) => (have[r.cat] || 0) < r.qty); if (need.length) gaps.push({ z, need, sales: z.sales || 0 }); });
      gaps.sort((p, q) => q.sales - p.sales);
      lines.push("STATE " + x + ": stores " + S.length + ", stores with gaps " + gaps.length + "\n  TOP GAPS (by sales): " + gaps.slice(0, 25).map((g) => g.z.name + " [" + g.z.code + ", " + g.z.channel + ", sales " + g.sales + "] needs " + g.need.map((r) => r.cat).join("/")).join("; "));
      const W = whs.filter((w) => stKey(w.state) === stKey(x)); for (const w of W) { const I = (await store.get("mm:inv:" + key(w.id))) || {}; lines.push("  STOCK " + w.name + " [" + w.id + "]: " + Object.keys(I).filter((k) => I[k] > 0).map((k) => (skus.find((z) => z.code === k) || { name: k }).name + " [" + k + "] ×" + I[k]).join(", ")); }
    }
    const rep = (await lst(store, "mm:ix:rep")).filter((d) => !st || stKey(d.state) === stKey(st)), open = rep.filter((d) => !["closed", "rejected", "cancelled"].includes(d.status));
    lines.push("OPEN REPAIRS " + open.length + " (overdue " + open.filter((d) => d.due && d.due < t && d.status !== "done").length + "): " + open.slice(0, 40).map((d) => d.no + " " + d.store + " · " + d.title + " · " + d.status + " · " + d.prio + (d.due && d.due < t ? " · OVERDUE" : "")).join("; "));
    const po = (await lst(store, "mm:ix:po")).filter((d) => !["received", "rejected", "cancelled"].includes(d.status)); lines.push("OPEN PURCHASE ORDERS: " + po.slice(0, 20).map((d) => d.no + " " + d.title + " " + d.status + " ₹" + d.amt).join("; "));
    const ctxT = lines.join("\n").slice(0, 30000), sys = "You are the AI assistant of vivo India's Material Hub (branding / POSM material for stores). Answer only from the data. Be specific with store names, codes, quantities and ₹. Short headings and bullets.";
    const q = a === "mm-ai-plan" ? "Make a deployment plan: match the warehouse stock to the stores with gaps, highest-sales stores first. Return ONLY JSON {\"plan\":[{\"wh\":\"warehouse id\",\"store\":\"store code\",\"sku\":\"sku code\",\"qty\":1,\"why\":\"short\"}],\"note\":\"one line\"} using only codes from the data."
      : a === "mm-ai-digest" ? "Write today's short WhatsApp / vChat update for the state branding SPOC(s): open and overdue repairs to act on today (by name), stores to deploy next, stock to reorder. 8–12 lines, emojis ok."
      : s(b.q, 600);
    const r = await askAI(env, q, ctxT, (b.history || []).slice(-4), aiFetch, { system: sys, label: "MATERIAL DATA", json: a === "mm-ai-plan", raw: a === "mm-ai-plan", maxTokens: 2200, task: "think", ctxMax: 30000 });
    if (!r || !r.ok) return J(502, { ok: false, error: "AI is busy — try again in a minute." });
    if (a === "mm-ai-plan") { const j = jsonOf(r.text) || { plan: [] }; return J(200, { ok: true, plan: (j.plan || []).slice(0, 200), note: s(j.note, 300) }); }
    return J(200, { ok: true, text: r.text });
  }
  if (a === "mm-plan-ship") {   // turn an approved AI plan into draft shipments (one per warehouse → store)
    const st = scopeState(b.state); if (!st) return J(400, { ok: false, error: "Pick the state" });
    const skus = await lst(store, "mm:sku"), whs = await lst(store, "mm:wh"), S = await lst(store, "mm:st:" + stKey(st)), grp = {};
    (b.plan || []).forEach((p) => { const k = key(p.wh) + "|" + key(p.store); (grp[k] = grp[k] || []).push({ sku: s(p.sku, 40), qty: num(p.qty) }); });
    const made = [];
    for (const k of Object.keys(grp).slice(0, 100)) { const [wid, sc] = k.split("|"), w = whs.find((x) => x.id === wid), z = S.find((x) => x.code === sc); if (!w || !z) continue;
      const d = { id: nid("d"), type: "sh", no: await nextNo(store, "sh", st), at: t, by: rec.username, byName: meName, status: "draft", state: st, title: "Deployment plan → " + z.name, from: { kind: "wh", id: w.id, name: w.name }, to: { kind: "store", id: z.code, name: z.name }, store: { code: z.code, name: z.name, channel: z.channel }, lines: cleanLines(grp[k], skus), photos: [], note: "Made from the AI deployment plan", hist: [{ at: t, by: meName, act: "created from AI plan" }] };
      if (d.lines.length) { await putDoc(store, d); made.push(d.no); } }
    return J(200, { ok: true, made });
  }
  return J(400, { ok: false, error: "Unknown action" });
}
