// 🛒 Online shop for a Shop Khata shop (first: Goyal Kirana Merchant) — customers browse the shop's own items, order for
// home delivery or pickup, pay (cash / UPI / Razorpay), use coupons, cashback wallet and referrals, and track the order.
// The owner runs it from his Khata login (kshop.html → "kh-o-st-<op>"), delivery boys from a rider link.
// Items, prices, pictures and stock come straight from the Khata books; a delivered order is posted as a counter sale
// (stock goes down, the day's cash / UPI sale goes up). Marketplace orders (ONDC buyer apps, Amazon) land in one inbox.
//
// Storage (sid = Khata shop id)
//   kst:cfg:<sid>          settings (slug, hours, location, delivery, payments, cashback, referral, OTP, coupons, deals, marketplaces)
//   kst:slug:<slug>        → sid                                kst:cat:<sid>  public catalogue snapshot (rebuilt when items change)
//   kst:cust:<sid>         { list: customers [{ mob, n, em, addrs, wal, wh: wallet history, ref, refBy, orders, at }] }
//   kst:cs:<sha(token)>    customer session { sid, mob, exp }    kst:otp:<sid>:<mob> { h, exp, tries, sent: [t] }
//   kst:ord:<sid>          { list: orders newest first, seq }   kst:rider:<token> { sid, n, ph }   kst:rzp:<orderId> { sid, oid }
//   kst:mp:<sid>           { list: marketplace orders }
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { khBooks, khSendWa, khPimK, khOwnerOp } from "./kh-core.mjs";

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const str = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n);
const num = (v) => { const n = Number(String(v == null ? "" : v).replace(/[₹,\s]/g, "")); return isFinite(n) ? Math.round(n * 100) / 100 : 0; };
const r2 = (n) => Math.round(n * 100) / 100;
const ph10 = (v) => { const d = String(v || "").replace(/\D/g, "").slice(-10); return /^[6-9]\d{9}$/.test(d) ? d : ""; };
const sha = (s) => createHash("sha256").update(String(s)).digest("hex");
const cid = (v) => String(v || "").replace(/[^a-z0-9_-]/gi, "").slice(0, 40);
const nid = (p) => (p || "") + Date.now().toString(36).slice(-6) + randomBytes(3).toString("hex");
const istDay = (t) => new Date(t + 19800000).toISOString().slice(0, 10);
const istMin = (t) => { const d = new Date(t + 19800000); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
const istDow = (t) => new Date(t + 19800000).getUTCDay();
const rs = (n) => "₹" + Math.round(Number(n) || 0).toLocaleString("en-IN");
const K = { cfg: (s) => "kst:cfg:" + s, slug: (x) => "kst:slug:" + x, cat: (s) => "kst:cat:" + s, cust: (s) => "kst:cust:" + s, cs: (h) => "kst:cs:" + h, otp: (s, m) => `kst:otp:${s}:${m}`, ord: (s) => "kst:ord:" + s, rider: (t) => "kst:rider:" + t, rzp: (o) => "kst:rzp:" + o, mp: (s) => "kst:mp:" + s };
const ST = ["placed", "accepted", "packed", "out", "delivered", "cancelled"];
const STN = { placed: "Order placed", accepted: "Accepted by the shop", packed: "Packed", out: "Out for delivery", delivered: "Delivered", cancelled: "Cancelled", ready: "Ready for pickup" };
const km = (a, b) => { if (!a || !b || !a.lat || !b.lat) return null; const R = 6371, dLa = (b.lat - a.lat) * Math.PI / 180, dLo = (b.lng - a.lng) * Math.PI / 180, x = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.sin(dLo / 2) ** 2; return Math.round(R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x)) * 10) / 10; };
const SLUG_RE = /^[a-z0-9][a-z0-9-]{2,39}$/;

// ---------- settings ----------
export function cleanCfg(x, o) {
  x = x || {}; o = o || {};
  const g = (k, n) => (x[k] !== undefined ? str(x[k], n) : o[k] || ""), b = (k, d) => (x[k] !== undefined ? !!x[k] : o[k] !== undefined ? !!o[k] : d);
  const n = (obj, oo, k, d, lo, hi) => { const v = obj && obj[k] !== undefined && obj[k] !== "" ? num(obj[k]) : oo && oo[k] != null ? oo[k] : d; return Math.max(lo, Math.min(hi, v)); };
  const xd = x.del || {}, od = o.del || {}, xp = x.pay || {}, op = o.pay || {}, xc = x.cb || {}, oc = o.cb || {}, xh = x.hours || {}, oh = o.hours || {}, xl = x.loc || {}, ol = o.loc || {};
  const slots = (Array.isArray(xd.slots) ? xd.slots : xd.slots !== undefined ? String(xd.slots).split(",") : od.slots || ["8 am – 11 am", "11 am – 2 pm", "4 pm – 7 pm", "7 pm – 9 pm"]).map((s) => str(s, 24)).filter(Boolean).slice(0, 8);
  const lat = xl.lat !== undefined ? num(xl.lat) : ol.lat || 0, lng = xl.lng !== undefined ? num(xl.lng) : ol.lng || 0;
  return {
    on: b("on", false), slug: o.slug || "", tag: g("tag", 120), notice: g("notice", 200), color: /^#[0-9a-f]{6}$/i.test(x.color || "") ? x.color : o.color || "#0F9D58",
    hours: { open: /^\d{2}:\d{2}$/.test(xh.open || "") ? xh.open : oh.open || "07:00", close: /^\d{2}:\d{2}$/.test(xh.close || "") ? xh.close : oh.close || "22:00", off: Array.isArray(xh.off) ? xh.off.map((d) => Math.round(num(d))).filter((d) => d >= 0 && d <= 6) : oh.off || [] },
    loc: { lat: lat >= 6 && lat <= 37 ? lat : 0, lng: lng >= 68 && lng <= 98 ? lng : 0, addr: xl.addr !== undefined ? str(xl.addr, 200) : ol.addr || "", pin: xl.pin !== undefined ? String(xl.pin).replace(/\D/g, "").slice(0, 6) : ol.pin || "" },
    del: { own: xd.own !== undefined ? !!xd.own : od.own !== false, pick: xd.pick !== undefined ? !!xd.pick : od.pick !== false, third: xd.third !== undefined ? !!xd.third : !!od.third,
      radius: n(xd, od, "radius", 5, 0, 50), fee: n(xd, od, "fee", 20, 0, 1000), free: n(xd, od, "free", 499, 0, 100000), min: n(xd, od, "min", 99, 0, 100000), eta: xd.eta !== undefined ? str(xd.eta, 30) : od.eta || "30–60 min", slots, express: xd.express !== undefined ? !!xd.express : od.express !== false },
    pay: { cod: xp.cod !== undefined ? !!xp.cod : op.cod !== false, upi: xp.upi !== undefined ? !!xp.upi : op.upi !== false, rzp: xp.rzp !== undefined ? !!xp.rzp : !!op.rzp,
      keyId: xp.keyId !== undefined ? (/^rzp_(live|test)_[A-Za-z0-9]{6,30}$/.test(String(xp.keyId)) ? String(xp.keyId) : "") : op.keyId || "", secret: xp.secret ? str(xp.secret, 80) : xp.clearSecret ? "" : op.secret || "" },
    cb: { pct: n(xc, oc, "pct", 2, 0, 50), max: n(xc, oc, "max", 50, 0, 10000), min: n(xc, oc, "min", 199, 0, 100000), use: n(xc, oc, "use", 20, 0, 100), ref: n(xc, oc, "ref", 50, 0, 5000), refMin: n(xc, oc, "refMin", 299, 0, 100000) },
    hideOos: b("hideOos", false), khata: b("khata", false), smart: b("smart", true), otpKey: x.otpKey ? str(x.otpKey, 60) : x.clearOtpKey ? "" : o.otpKey || "", otpTest: b("otpTest", true),
    cpns: x.cpns !== undefined ? cleanCpns(x.cpns) : o.cpns || [], deals: x.deals !== undefined ? cleanDeals(x.deals) : o.deals || {},
    banners: x.banners !== undefined ? (Array.isArray(x.banners) ? x.banners : []).slice(0, 6).map((y) => ({ t: str(y.t, 60), s: str(y.s, 90), q: str(y.q, 40), c: /^#[0-9a-f]{6}$/i.test(y.c || "") ? y.c : "" })).filter((y) => y.t) : o.banners || [],
    mp: cleanMp(x.mp, o.mp), old: o.old || [], hidden: x.hidden !== undefined ? [...new Set((Array.isArray(x.hidden) ? x.hidden : []).map(cid).filter(Boolean))].slice(0, 20000) : o.hidden || [], at: Date.now(),
  };
}
function cleanCpns(a) {
  return (Array.isArray(a) ? a : []).slice(0, 40).map((c) => ({ code: str(c.code, 20).toUpperCase().replace(/[^A-Z0-9]/g, ""), kind: c.kind === "flat" ? "flat" : "pct", v: Math.max(0, Math.min(c.kind === "flat" ? 10000 : 90, num(c.v))), min: Math.max(0, num(c.min)), max: Math.max(0, num(c.max)),
    first: !!c.first, till: /^\d{4}-\d{2}-\d{2}$/.test(c.till || "") ? c.till : "", on: c.on !== false, per: Math.max(0, Math.min(100, Math.round(num(c.per)))), note: str(c.note, 80) })).filter((c) => c.code && c.v > 0);
}
function cleanDeals(o) { const out = {}; Object.keys(o || {}).slice(0, 500).forEach((k) => { const v = num(o[k]); if (cid(k) && v > 0) out[cid(k)] = v; }); return out; }
const mpN = (x, o, k, d, lo, hi) => { const v = x[k] !== undefined && x[k] !== "" ? Math.round(num(x[k])) : o[k] != null ? o[k] : d; return Math.max(lo, Math.min(hi, v)); };
function cleanMp(x, o) {
  x = x || {}; o = o || {}; const xa = x.amz || {}, oa = o.amz || {}, xo = x.ondc || {}, oo = o.ondc || {};
  const g = (xx, oo2, k, n) => (xx[k] !== undefined ? str(xx[k], n) : oo2[k] || "");
  return { amz: { on: xa.on !== undefined ? !!xa.on : !!oa.on, seller: g(xa, oa, "seller", 30), cid: g(xa, oa, "cid", 120), csec: xa.csec ? str(xa.csec, 200) : xa.clear ? "" : oa.csec || "", rt: xa.rt ? str(xa.rt, 1000) : xa.clear ? "" : oa.rt || "", last: oa.last || 0 },
    ondc: { on: xo.on !== undefined ? !!xo.on : !!oo.on, snp: g(xo, oo, "snp", 60), id: g(xo, oo, "id", 80), note: g(xo, oo, "note", 200),
      tts: mpN(xo, oo, "tts", 2, 1, 72), ret: mpN(xo, oo, "ret", 1, 0, 30), qty: mpN(xo, oo, "qty", 50, 0, 999) } };   // Mystore file: hours to ship, return days, stock shown for items you don't count
}
const pubCfg = (C, shop) => ({ name: shop.name, owner: shop.owner || "", ph: shop.ph || "", wa: shop.wa || shop.ph || "", addr: C.loc.addr || shop.addr || "", city: shop.city || "", state: shop.state || "", pin: C.loc.pin,
  lat: C.loc.lat, lng: C.loc.lng, tag: C.tag, notice: C.notice, color: C.color, hours: C.hours, open: isOpen(C, Date.now()), gst: shop.gstin || "", banners: C.banners,
  del: { own: C.del.own || C.del.third, pick: C.del.pick, radius: C.del.radius, fee: C.del.fee, free: C.del.free, min: C.del.min, eta: C.del.eta, slots: C.del.slots, express: C.del.express },
  pay: { cod: C.pay.cod, upi: C.pay.upi && !!shop.upi, upiId: C.pay.upi ? shop.upi || "" : "", upiName: shop.upiName || shop.name, rzp: C.pay.rzp && !!(C.pay.keyId && C.pay.secret), key: C.pay.rzp ? C.pay.keyId : "" },
  cb: { pct: C.cb.pct, max: C.cb.max, min: C.cb.min, use: C.cb.use, ref: C.cb.ref, refMin: C.cb.refMin }, khata: !!C.khata, smart: C.smart !== false,
  cpns: C.cpns.filter((c) => c.on && (!c.till || c.till >= istDay(Date.now()))).map((c) => ({ code: c.code, kind: c.kind, v: c.v, min: c.min, max: c.max, first: c.first, till: c.till, note: c.note })) });
// ✨ smart shopping: a list (photo of the parchi / typed / spoken), a recipe or an occasion → items from this shop
const jsonOf = (t) => { t = String(t || "").replace(/```(json)?/gi, ""); const a = t.indexOf("{"), z = t.lastIndexOf("}"); if (a < 0 || z <= a) return null; try { return JSON.parse(t.slice(a, z + 1)); } catch (e) { return null; } };
const toks = (v) => String(v || "").toLowerCase().replace(/[^a-z0-9\u0900-\u097f ]+/g, " ").split(/\s+/).filter((w) => w.length > 1 && !/^(the|and|of|for|with|pack|pkt|gm|kg|ml|ltr|g|l|pc|pcs)$/.test(w));
const tokHit = (a, b) => a === b || (a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a)));
function cands(line, IX) {
  const ws = toks([line.name, line.hi, line.written].join(" ")), main = toks(line.name);
  return IX.map((e) => { let sc = 0; ws.forEach((w) => { if (e.w.some((x) => tokHit(w, x))) sc += w.length > 3 ? 2 : 1; }); if (main.length && main.every((w) => e.w.some((x) => tokHit(w, x)))) sc += 3; return { e, sc }; })
    .filter((z) => z.sc > 0).sort((a, b) => b.sc - a.sc || (a.e.x.p || 0) - (b.e.x.p || 0)).slice(0, 6);
}
function qtyFor(line, x) {
  const q = Number(line.qty) || 0, lu = String(line.unit || "").toLowerCase(), u = String(x.u || "").toLowerCase();
  if (/^(kg|l|ltr)$/.test(u)) { if (/^(g|ml)$/.test(lu) && q) return Math.max(1, Math.round(q / 1000)); if (/^(kg|l)$/.test(lu) && q) return Math.max(1, Math.min(50, Math.round(q))); return 1; }
  if (/^(pc|pkt|box|bag|dozen)$/.test(lu) && q >= 1) return Math.min(50, Math.round(q));
  return 1;
}
const pubIt = (x) => x ? { id: x.id, n: x.n, p: x.p, m: x.m || 0, u: x.u, b: x.b || "", c: x.c, i: x.i || "", o: x.o || 0 } : null;
async function smartList(ctx, sid, C, b, cat) {
  const { store, t } = ctx, mode = ["list", "recipe", "occasion"].includes(b.mode) ? b.mode : "list";
  const kctx = { store, t, sid, by: "Online customer", env: ctx.env, aiFetch: ctx.aiFetch, askAI: ctx.askAI };
  let lines = [], title = "", note = "";
  if (mode === "list") {
    const r = await khOwnerOp("list-read", { text: String(b.text || "").slice(0, 3000), images: b.images, audio: b.audio }, kctx), j = await r.json().catch(() => ({ ok: false, error: "Server error" }));
    if (!j.ok) return json(r.status || 502, j); lines = j.items || []; title = j.heard ? "“" + str(j.heard, 120) + "”" : "Your list";
  } else {
    const what = str(b.text, 300); if (what.length < 2) return json(400, { ok: false, error: mode === "recipe" ? "Type the dish, e.g. paneer butter masala for 4" : "Type the occasion, e.g. Diwali puja, birthday party for 20" });
    const r = await ctx.askAI(ctx.env, (mode === "recipe" ? "Shopping list to cook: " : "Shopping list for: ") + what, "SHOP SELLS (categories): " + cat.cats.map((c) => c[0]).slice(0, 40).join(", "), [], ctx.aiFetch, { system: `You are the friendly assistant of an Indian kirana (grocery) shop. Make the shopping list a family needs from a kirana for the request — ${mode === "recipe" ? "every ingredient (spices, oil, dal, atta, dairy, packaged items) in household pack sizes for the number of people given (default 4)" : "the samagri / supplies for that occasion (puja items, sweets, snacks, drinks, disposables) for the number of people given"}. Skip fresh vegetables and meat unless the shop sells them. Reply ONLY JSON {"title":"short title","note":"one short helpful tip","items":[{"name":"English name","hi":"हिंदी नाम","qty":1,"unit":"kg|g|L|ml|pc|pkt"}]} with at most 25 items.`, json: true, raw: true, maxTokens: 1500, label: "SHOP" });
    const j = r && r.ok ? jsonOf(r.text) : null; if (!j || !Array.isArray(j.items)) return json(502, { ok: false, error: "The assistant is busy — try again in a minute." });
    lines = j.items.slice(0, 25).map((x) => ({ name: str(x.name, 80), hi: str(x.hi, 80), qty: Number(x.qty) || 1, unit: str(x.unit, 8) })).filter((x) => x.name); title = str(j.title, 80) || str(b.text, 80); note = str(j.note, 200);
  }
  const IX = cat.items.map((x) => ({ x, w: toks(x.n + " " + (x.b || "") + " " + x.c) }));
  const out = lines.slice(0, 60).map((l) => { const cs = cands(l, IX); return { l, cs, pick: cs.length && (cs.length === 1 || cs[0].sc >= cs[1].sc + 2) ? cs[0].e.x : null }; });
  const unsure = out.map((o, i) => ({ o, i })).filter((z) => !z.o.pick && z.o.cs.length > 1);
  if (unsure.length) {
    try { const r = await khOwnerOp("match-ai", { lines: unsure.map((z) => ({ i: z.i, name: z.o.l.name, hi: z.o.l.hi, written: z.o.l.written, unit: z.o.l.unit, cands: z.o.cs.map((c) => ({ k: c.e.x.id, n: c.e.x.n + (c.e.x.b ? " (" + c.e.x.b + ")" : "") + " · " + c.e.x.u + " · ₹" + c.e.x.p })) })) }, kctx), j = await r.json();
      (j.picks || []).forEach((pk) => { const o = out[pk.i]; if (o && !o.pick) o.pick = (o.cs.find((c) => c.e.x.id === pk.k) || {}).e ? o.cs.find((c) => c.e.x.id === pk.k).e.x : null; }); } catch (e) { }
    unsure.forEach((z) => { if (!z.o.pick && z.o.cs[0].sc >= 3) z.o.pick = z.o.cs[0].e.x; });
  }
  return json(200, { ok: true, mode, title, note, lines: out.map((o) => ({ name: o.l.name, hi: o.l.hi || "", want: [o.l.qty || "", o.l.unit || ""].join(" ").trim(), pick: pubIt(o.pick), q: o.pick ? qtyFor(o.l, o.pick) : 0, alts: o.cs.map((c) => c.e.x).filter((x) => !o.pick || x.id !== o.pick.id).slice(0, 3).map(pubIt) })) });
}
function isOpen(C, t) { if ((C.hours.off || []).includes(istDow(t))) return false; const m = istMin(t), [oh, om] = C.hours.open.split(":").map(Number), [ch, cm] = C.hours.close.split(":").map(Number), a = oh * 60 + om, z = ch * 60 + cm; return z > a ? m >= a && m < z : m >= a || m < z; }

// ---------- catalogue (names, pack, price, picture, in stock — never cost or stock numbers) ----------
async function catalogue(store, sid, C) {
  const P = (await store.get("kh:prod:" + sid)) || {}, v = JSON.stringify([P.vers || 0, P.at || 0, C.at, C.hideOos, (C.hidden || []).length]);
  const old = await store.get(K.cat(sid)); if (old && old.v === v) return old;
  const B = await khBooks(store, sid, false), items = [], cats = {}, HID = new Set(C.hidden || []);
  B.prods.forEach((x) => {
    if (x.on === false || !(x.sp || x.mrp) || HID.has(x.id)) return;
    const oos = x.stk != null && x.stk <= 0 && (x.lots || []).length > 0; if (oos && C.hideOos) return;
    const price = C.deals[x.id] && C.deals[x.id] < (x.sp || x.mrp) ? C.deals[x.id] : x.sp || x.mrp;
    const it = { id: x.id, n: x.n, c: x.cat || "General", b: x.br || "", u: x.u || "pc", p: price, m: x.mrp && x.mrp > price ? x.mrp : 0 };
    if (x.iu) it.i = x.iu; else if (x.im) it.i = "k"; if (oos) it.o = 1; if (C.deals[x.id]) it.d = 1;
    items.push(it); cats[it.c] = (cats[it.c] || 0) + 1;
  });
  const out = { v, at: Date.now(), items, cats: Object.keys(cats).sort((a, b) => cats[b] - cats[a]).map((c) => [c, cats[c]]) };
  await store.set(K.cat(sid), out); return out;
}
export async function kstImage(q, store) {   // GET ?kpi=<sid>.<itemId> → the item's own photo (from Khata)
  const [sid, id] = String(q).split("."); if (!cid(sid) || !cid(id)) return new Response("", { status: 404 });
  const C = await store.get(K.cfg(cid(sid))); if (!C || !C.on) return new Response("", { status: 404 });
  const g = await store.get(khPimK(cid(sid), cid(id))), m = g && /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(g.img || "");
  if (!m) return new Response("", { status: 404 });
  return new Response(Buffer.from(m[2], "base64"), { status: 200, headers: { "content-type": m[1], "cache-control": "public, max-age=86400" } });
}

// ---------- pricing an order (server decides every rupee) ----------
async function price(store, sid, C, cust, b, t) {
  const cat = await catalogue(store, sid, C), M = Object.fromEntries(cat.items.map((x) => [x.id, x]));
  const lines = (Array.isArray(b.items) ? b.items : []).slice(0, 120).map((i) => { const x = M[cid(i.id)], q = Math.max(0, Math.min(999, Math.round(num(i.q)))); return x && q ? { p: x.id, n: x.n, u: x.u, q, r: x.p, mrp: x.m || x.p, amt: r2(q * x.p) } : null; }).filter(Boolean);
  const sub = r2(lines.reduce((s, l) => s + l.amt, 0)), save = r2(lines.reduce((s, l) => s + (l.mrp - l.r) * l.q, 0));
  let disc = 0, cpn = null, err = "";
  if (b.cpn) {
    const c = C.cpns.find((x) => x.code === str(b.cpn, 20).toUpperCase() && x.on);
    const used = cust ? (cust.cpn || {})[c ? c.code : ""] || 0 : 0;
    if (!c || (c.till && c.till < istDay(t))) err = "This coupon is not valid";
    else if (sub < c.min) err = "Add " + rs(c.min - sub) + " more to use " + c.code;
    else if (c.first && cust && cust.orders) err = c.code + " is only for the first order";
    else if (c.per && used >= c.per) err = "You have already used " + c.code;
    else { disc = c.kind === "flat" ? c.v : r2(sub * c.v / 100); if (c.max) disc = Math.min(disc, c.max); disc = Math.min(disc, sub); cpn = c.code; }
  }
  const mode = b.mode === "pick" ? "pick" : "del";
  const dfee = mode === "del" && sub - disc < C.del.free ? C.del.fee : 0;
  const after = r2(sub - disc + dfee), walMax = cust ? Math.min(cust.wal || 0, r2((sub - disc) * C.cb.use / 100)) : 0, wal = b.wal ? Math.max(0, Math.round(walMax)) : 0;
  const total = r2(after - wal), cb = C.cb.pct && sub - disc >= C.cb.min ? Math.min(C.cb.max || 1e9, Math.floor((sub - disc) * C.cb.pct / 100)) : 0;
  return { lines, sub, save, disc, cpn, cpnErr: err, dfee, walMax: Math.round(walMax), wal, total, cb, mode };
}

// ---------- customers ----------
async function custs(store, sid) { return ((await store.get(K.cust(sid))) || { list: [] }).list; }
const pubCust = (c) => ({ mob: c.mob, n: c.n || "", em: c.em || "", addrs: c.addrs || [], wal: Math.round(c.wal || 0), wh: (c.wh || []).slice(0, 30), ref: c.ref, orders: c.orders || 0 });
function credit(c, amt, why, t) { amt = Math.round(amt); if (!amt) return; c.wal = r2((c.wal || 0) + amt); c.wh = [{ a: amt, why: str(why, 80), at: t }].concat(c.wh || []).slice(0, 100); }
async function sendOtp(ctx, C, shop, mob, code) {
  if (C.otpKey) {
    try { const r = await (ctx.mailFetch || fetch)("https://2factor.in/API/V1/" + encodeURIComponent(C.otpKey) + "/SMS/" + mob + "/" + code + "/OTP1"); const j = await r.json().catch(() => ({})); if (r.ok && j.Status === "Success") return { ok: true, via: "SMS" }; } catch (e) { }
  }
  if (shop.pk && shop.pk.key) { const w = await khSendWa(ctx, shop, mob, `${code} is your ${shop.name} login code. Don't share it with anyone.`); if (w.ok) return { ok: true, via: "WhatsApp" }; }
  if (C.otpTest) return { ok: true, via: "test", test: code };
  return { ok: false, error: "The shop hasn't set up login codes yet. Please call the shop." };
}
async function notifyShop(ctx, shop, text) { if (shop.pk && shop.pk.key && (shop.wa || shop.ph)) await khSendWa(ctx, shop, shop.wa || shop.ph, text).catch(() => { }); }
async function notifyCust(ctx, shop, mob, text) { if (shop.pk && shop.pk.key) await khSendWa(ctx, shop, mob, text).catch(() => { }); }
async function inboxAdd(store, sid, t, text, extra) { const I = (await store.get("kh:inbox:" + sid)) || { list: [] }; I.list.unshift(Object.assign({ id: nid("n"), kind: "shop", text: str(text, 300), at: t }, extra || {})); I.list = I.list.slice(0, 500); await store.set("kh:inbox:" + sid, I); }

// order → what the customer sees
const pubOrd = (o) => ({ id: o.id, no: o.no, at: o.at, st: o.st, hist: o.hist, mode: o.mode, slot: o.slot, addr: o.addr, items: o.items, sub: o.sub, save: o.save, disc: o.disc, cpn: o.cpn, dfee: o.dfee, wal: o.wal, total: o.total, cb: o.cb, cbDone: !!o.cbDone,
  pay: { m: o.pay.m, st: o.pay.st, utr: o.pay.utr || "" }, rider: o.rider ? { n: o.rider.n, ph: o.rider.ph, via: o.rider.via, track: o.rider.track || "" } : null, note: o.note, rate: o.rate || 0, eta: o.eta || "", km: o.km });

// delivered → Khata counter sale (stock down, day's sale up); cashback + referral credited
async function settle(ctx, store, sid, C, o, t, shop) {
  if (!o.posted) {
    try { const r = await khOwnerOp("counter", { items: o.items.map((i) => ({ p: i.p, n: i.n, q: i.q, r: i.r, u: i.u, mrp: i.mrp })), disc: r2(o.disc + o.wal), mode: o.pay.m === "cod" && !o.pay.upiAtDoor ? "Cash" : "UPI", d: istDay(t) }, Object.assign({}, ctx, { sid, by: "Online shop" }));
      const j = await r.json().catch(() => ({})); if (j.ok) o.posted = { at: t, bill: j.bill && j.bill.id }; } catch (e) { }
  }
  const L = await custs(store, sid), c = L.find((x) => x.mob === o.mob);
  if (c && !o.cbDone) {
    if (o.cb) credit(c, o.cb, "Cashback on order " + o.no, t);
    c.orders = (c.orders || 0) + 1; c.spent = r2((c.spent || 0) + o.total);
    if (c.refBy && !c.refPaid && C.cb.ref && o.sub - o.disc >= C.cb.refMin) { const rf = L.find((x) => x.ref === c.refBy && x.mob !== c.mob); if (rf) { credit(rf, C.cb.ref, "Referral: " + (c.n || "a friend") + " ordered", t); credit(c, C.cb.ref, "Referral bonus", t); c.refPaid = t; } }
    o.cbDone = t; await store.set(K.cust(sid), { list: L });
    if (o.cb) await notifyCust(ctx, shop, o.mob, `🎉 ${rs(o.cb)} cashback added to your ${shop.name} wallet for order ${o.no}.`);
  }
}

// ======================= public (customers) + rider =======================
export async function kstPublic(b, ctx) {
  const { store, t } = ctx;
  // rider link: delivery boy sees his orders, calls / navigates, marks out for delivery / delivered / cash collected
  if (/^kst-r-/.test(b.action)) {
    const R = await store.get(K.rider(String(b.r || "").replace(/[^a-f0-9]/g, "").slice(0, 40))); if (!R) return json(404, { ok: false, error: "This delivery link isn't valid any more — ask the shop." });
    const O = (await store.get(K.ord(R.sid))) || { list: [] }, shop = (await khBooks(store, R.sid, true)).shop || {}, C = cleanCfg({}, await store.get(K.cfg(R.sid)));
    const mine = O.list.filter((o) => o.rider && o.rider.tok === R.tok && (["accepted", "packed", "out"].includes(o.st) || (o.st === "delivered" && t - (o.dAt || 0) < 864e5)));
    if (b.action === "kst-r-list") return json(200, { ok: true, rider: R.n, shop: shop.name, items: mine.map((o) => Object.assign(pubOrd(o), { name: o.name, mob: o.mob })), shopLoc: C.loc });
    if (b.action === "kst-r-set") {
      const o = mine.find((x) => x.id === cid(b.id)); if (!o) return json(404, { ok: false, error: "Order not found" });
      if (b.st === "out" && ["accepted", "packed"].includes(o.st)) { o.st = "out"; o.hist.push({ st: "out", at: t, by: R.n }); await notifyCust(ctx, shop, o.mob, `🛵 Your ${shop.name} order ${o.no} is out for delivery with ${R.n} (${R.ph}).`); }
      else if (b.st === "delivered" && o.st !== "delivered") {
        o.st = "delivered"; o.dAt = t; o.hist.push({ st: "delivered", at: t, by: R.n });
        if (b.cash && o.pay.m === "cod") { o.pay.st = "paid"; o.pay.by = R.n; o.pay.how = b.cash === "upi" ? "UPI at door" : "Cash"; o.pay.upiAtDoor = b.cash === "upi"; }
        await settle(ctx, store, R.sid, C, o, t, shop);
      } else return json(400, { ok: false, error: "Can't change this order now" });
      await store.set(K.ord(R.sid), O); await inboxAdd(store, R.sid, t, `🛵 ${R.n}: order ${o.no} ${STN[o.st].toLowerCase()}`, { ord: o.id });
      return json(200, { ok: true });
    }
    return json(400, { ok: false, error: "Unknown action" });
  }
  // shop by its web name (goyal-kirana)
  const slug = str(b.s, 40).toLowerCase(), sid = SLUG_RE.test(slug) ? await store.get(K.slug(slug)) : null;
  const raw = sid ? await store.get(K.cfg(sid)) : null;
  if (!raw || !raw.on) return json(404, { ok: false, error: "This shop is not online right now." });
  const C = cleanCfg({}, raw), B = await khBooks(store, sid, true), shop = B.shop; if (!shop || shop.off) return json(404, { ok: false, error: "This shop is not online right now." });
  // customer session (optional for browsing)
  const ch = b.ctok ? sha(String(b.ctok)) : "", S = ch ? await store.get(K.cs(ch)) : null, me = S && S.sid === sid && S.exp > t ? S.mob : "";
  if (b.action === "kst-p-info") return json(200, { ok: true, shop: pubCfg(C, shop), me: !!me });
  if (b.action === "kst-p-cat") { const c = await catalogue(store, sid, C); return json(200, { ok: true, v: c.v.length + "." + c.at, cats: c.cats, items: c.items, sid }); }
  if (b.action === "kst-p-otp") {
    const mob = ph10(b.mob); if (!mob) return json(400, { ok: false, error: "Enter a 10-digit mobile number" });
    const k = K.otp(sid, mob), O = (await store.get(k)) || {}, sent = (O.sent || []).filter((x) => t - x < 36e5);
    if (sent.length >= 5) return json(429, { ok: false, error: "Too many codes — try again in an hour." });
    const code = String(100000 + (randomBytes(4).readUInt32BE(0) % 900000)), r = await sendOtp(ctx, C, shop, mob, code);
    if (!r.ok) return json(400, r);
    await store.set(k, { h: sha(sid + mob + code), exp: t + 10 * 60000, tries: 0, sent: sent.concat(t) });
    return json(200, { ok: true, via: r.via, test: r.test || undefined });
  }
  if (b.action === "kst-p-login") {
    const mob = ph10(b.mob), k = K.otp(sid, mob), O = mob ? await store.get(k) : null;
    if (!O || O.exp < t) return json(400, { ok: false, error: "The code has expired — get a new one." });
    if (O.tries >= 5) return json(429, { ok: false, error: "Too many wrong codes — get a new one." });
    if (O.h !== sha(sid + mob + String(b.code || "").replace(/\D/g, ""))) { O.tries++; await store.set(k, O); return json(400, { ok: false, error: "Wrong code" }); }
    await store.delete(k);
    const L = await custs(store, sid); let c = L.find((x) => x.mob === mob);
    if (!c) { c = { mob, n: str(b.name, 60), addrs: [], wal: 0, wh: [], ref: (str(b.name, 6).replace(/[^A-Za-z]/g, "").toUpperCase() || "GK") + mob.slice(-4), at: t, orders: 0 };
      const rb = str(b.refBy, 12).toUpperCase(); if (rb && L.some((x) => x.ref === rb)) c.refBy = rb; L.push(c); }
    else if (b.name && !c.n) c.n = str(b.name, 60);
    c.last = t; await store.set(K.cust(sid), { list: L });
    const tok = randomBytes(24).toString("hex"); await store.set(K.cs(sha(tok)), { sid, mob, at: t, exp: t + 365 * 864e5 });
    return json(200, { ok: true, ctok: tok, me: pubCust(c) });
  }
  if (b.action === "kst-p-list") {   // ✨ parchi photo / typed / spoken list, recipe or occasion → items in the cart (no login needed; 30 an hour per device)
    if (C.smart === false) return json(400, { ok: false, error: "Not available in this shop" });
    const rk = "kst:ail:" + sid + ":" + sha(String(ctx.cli || "x") + (me || "")).slice(0, 16) + ":" + Math.floor(t / 36e5), n = ((await store.get(rk)) || 0) + 1;
    if (n > 30) return json(429, { ok: false, error: "That's a lot of lists this hour — try again a little later." });
    await store.set(rk, n);
    return smartList(ctx, sid, C, b, await catalogue(store, sid, C));
  }
  if (b.action === "kst-p-quote") { const L = me ? await custs(store, sid) : [], c = L.find((x) => x.mob === me); return json(200, Object.assign({ ok: true }, await price(store, sid, C, c, b, t))); }
  if (!me) return json(401, { ok: false, login: true, error: "Please log in with your mobile number" });
  const L = await custs(store, sid), c = L.find((x) => x.mob === me); if (!c) return json(401, { ok: false, login: true, error: "Please log in again" });
  const O = (await store.get(K.ord(sid))) || { list: [], seq: 1000 };
  if (b.action === "kst-p-me") return json(200, { ok: true, me: pubCust(c), orders: O.list.filter((o) => o.mob === me).slice(0, 50).map(pubOrd) });
  if (b.action === "kst-p-khata") {   // 📖 my udhaar balance with the shop (Shop Khata), only if the owner switched it on
    if (!C.khata) return json(200, { ok: true, off: true });
    const P = ((await store.get("kh:party:" + sid)) || {}).list || [], p = P.find((x) => x.k === "c" && !x.del && (x.ph === me || x.wa === me));
    if (!p) return json(200, { ok: true, none: true });
    const s0 = p.s || {}; return json(200, { ok: true, bal: r2(s0.bal || 0), over: r2(s0.over || 0), nextDue: s0.nextDue || "", lastPay: s0.lastCr || "", lastAmt: s0.lastAmt || 0, upi: C.pay.upi ? (B.shop.upi || "") : "" });
  }
  if (b.action === "kst-p-mylist") {   // 🗓 monthly ration list (saved on the account, works on any phone)
    if (b.set) { c.ml = (Array.isArray(b.items) ? b.items : []).slice(0, 120).map((x) => ({ id: cid(x.id), q: Math.max(1, Math.min(99, Math.round(num(x.q)) || 1)) })).filter((x) => x.id); c.mlDay = Math.max(0, Math.min(28, Math.round(num(b.day)))); c.mlAt = t; await store.set(K.cust(sid), { list: L }); }
    return json(200, { ok: true, items: c.ml || [], day: c.mlDay || 0, at: c.mlAt || 0 });
  }
  if (b.action === "kst-p-profile") {
    if (b.name !== undefined) c.n = str(b.name, 60); if (b.em !== undefined) c.em = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(b.em).trim()) ? String(b.em).trim().toLowerCase().slice(0, 80) : "";
    if (Array.isArray(b.addrs)) c.addrs = b.addrs.slice(0, 6).map((a) => ({ id: cid(a.id) || nid("a"), tag: str(a.tag, 16) || "Home", line: str(a.line, 160), lm: str(a.lm, 80), pin: String(a.pin || "").replace(/\D/g, "").slice(0, 6), lat: num(a.lat) || 0, lng: num(a.lng) || 0 })).filter((a) => a.line);
    await store.set(K.cust(sid), { list: L }); return json(200, { ok: true, me: pubCust(c) });
  }
  if (b.action === "kst-p-order") {
    if (O.list.filter((o) => o.mob === me && ["placed"].includes(o.st)).length >= 3) return json(429, { ok: false, error: "You have 3 orders waiting for the shop — please wait a little." });
    const q = await price(store, sid, C, c, b, t); if (!q.lines.length) return json(400, { ok: false, error: "Your cart is empty" });
    if (q.cpnErr) return json(400, { ok: false, error: q.cpnErr });
    if (q.sub < C.del.min && q.mode === "del") return json(400, { ok: false, error: "Minimum order for delivery is " + rs(C.del.min) });
    if (q.mode === "del" && !(C.del.own || C.del.third)) return json(400, { ok: false, error: "This shop offers pickup only" });
    if (q.mode === "pick" && !C.del.pick) return json(400, { ok: false, error: "This shop delivers only" });
    let addr = null, dist = null;
    if (q.mode === "del") { const a = b.addr || {}; addr = { line: str(a.line, 160), lm: str(a.lm, 80), pin: String(a.pin || "").replace(/\D/g, "").slice(0, 6), lat: num(a.lat) || 0, lng: num(a.lng) || 0 }; if (!addr.line) return json(400, { ok: false, error: "Add your delivery address" });
      dist = km(C.loc, addr); if (dist != null && C.del.radius && dist > C.del.radius) return json(400, { ok: false, error: "Sorry, you are " + dist + " km away — we deliver up to " + C.del.radius + " km. Choose store pickup." }); }
    const pm = ["cod", "upi", "rzp"].includes(b.pay) ? b.pay : "cod", P = pubCfg(C, shop).pay;
    if ((pm === "cod" && !P.cod) || (pm === "upi" && !P.upi) || (pm === "rzp" && !P.rzp)) return json(400, { ok: false, error: "This payment option is not available" });
    if (q.wal) { c.wal = r2((c.wal || 0) - q.wal); c.wh = [{ a: -q.wal, why: "Used on an order", at: t }].concat(c.wh || []).slice(0, 100); }
    if (q.cpn) { c.cpn = c.cpn || {}; c.cpn[q.cpn] = (c.cpn[q.cpn] || 0) + 1; }
    O.seq = (O.seq || 1000) + 1;
    const o = { id: nid("o"), no: "#" + (String(shop.name || "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w.charAt(0)).join("").replace(/[^A-Za-z]/g, "").toUpperCase() || "OD") + O.seq, at: t, mob: me, name: c.n || str(b.name, 60), st: "placed", hist: [{ st: "placed", at: t, by: "Customer" }],
      mode: q.mode, slot: str(b.slot, 30) || (q.mode === "del" ? "Express" : "Pickup"), addr, km: dist, items: q.lines, sub: q.sub, save: q.save, disc: q.disc, cpn: q.cpn, dfee: q.dfee, wal: q.wal, total: q.total, cb: q.cb,
      pay: { m: pm, st: pm === "upi" && b.utr ? "claimed" : "due", utr: pm === "upi" ? str(b.utr, 22).replace(/\s/g, "").toUpperCase() : "" }, note: str(b.note, 200), src: "app", ip: (ctx.cli || {}).ip || "" };
    O.list.unshift(o); O.list = O.list.slice(0, 5000);
    await Promise.all([store.set(K.ord(sid), O), store.set(K.cust(sid), { list: L })]);
    await inboxAdd(store, sid, t, `🛒 New online order ${o.no} — ${o.name || me} · ${o.items.length} items · ${rs(o.total)} · ${o.mode === "del" ? "delivery " + o.slot : "pickup"} · ${pm.toUpperCase()}`, { ord: o.id });
    await notifyShop(ctx, shop, `🛒 New order ${o.no} from ${o.name || me} (${me}) — ${o.items.length} items, ${rs(o.total)}, ${o.mode === "del" ? "delivery " + o.slot : "pickup"}, ${pm.toUpperCase()}. Open your online shop orders.`);
    return json(200, { ok: true, order: pubOrd(o), me: pubCust(c) });
  }
  const o = O.list.find((x) => x.id === cid(b.id) && x.mob === me);
  if (b.action === "kst-p-ord") return o ? json(200, { ok: true, order: pubOrd(o) }) : json(404, { ok: false, error: "Order not found" });
  if (!o) return json(404, { ok: false, error: "Order not found" });
  if (b.action === "kst-p-cancel") {
    if (!["placed", "accepted"].includes(o.st)) return json(400, { ok: false, error: "The order is already packed — please call the shop." });
    o.st = "cancelled"; o.hist.push({ st: "cancelled", at: t, by: "Customer", why: str(b.why, 120) });
    if (o.wal) credit(c, o.wal, "Refund: order " + o.no + " cancelled", t); if (o.pay.st === "paid" && o.pay.m === "rzp") o.refund = "due";
    await Promise.all([store.set(K.ord(sid), O), store.set(K.cust(sid), { list: L })]); await inboxAdd(store, sid, t, `❌ ${o.name || me} cancelled order ${o.no}`, { ord: o.id });
    return json(200, { ok: true, order: pubOrd(o) });
  }
  if (b.action === "kst-p-rate") { o.rate = Math.max(1, Math.min(5, Math.round(num(b.rate)))); o.review = str(b.review, 300); await store.set(K.ord(sid), O); return json(200, { ok: true }); }
  if (b.action === "kst-p-utr") { if (o.pay.m !== "upi" || o.pay.st === "paid") return json(400, { ok: false, error: "Not needed" }); o.pay.utr = str(b.utr, 22).replace(/\s/g, "").toUpperCase(); o.pay.st = "claimed"; await store.set(K.ord(sid), O); await inboxAdd(store, sid, t, `💰 ${o.name || me} paid ${rs(o.total)} by UPI for ${o.no} — UTR ${o.pay.utr}`, { ord: o.id }); return json(200, { ok: true, order: pubOrd(o) }); }
  if (b.action === "kst-p-rzp") {   // Razorpay order for this shop order
    if (o.pay.m !== "rzp" || o.pay.st === "paid") return json(400, { ok: false, error: "Not needed" });
    if (!(C.pay.keyId && C.pay.secret)) return json(400, { ok: false, error: "Online payment is not set up" });
    try {
      const r = await (ctx.payFetch || fetch)("https://api.razorpay.com/v1/orders", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Basic " + Buffer.from(C.pay.keyId + ":" + C.pay.secret).toString("base64") }, body: JSON.stringify({ amount: Math.round(o.total * 100), currency: "INR", receipt: o.no.replace("#", ""), notes: { shop: shop.name.slice(0, 60), order: o.no } }) });
      const j = await r.json().catch(() => ({})); if (!r.ok || !j.id) return json(502, { ok: false, error: "Razorpay didn't accept the order" + (j.error && j.error.description ? ": " + j.error.description : "") });
      o.pay.oid = j.id; await store.set(K.ord(sid), O); return json(200, { ok: true, order: j.id, key: C.pay.keyId, amount: Math.round(o.total * 100), name: shop.name });
    } catch (e) { return json(502, { ok: false, error: "Couldn't reach Razorpay" }); }
  }
  if (b.action === "kst-p-rzpok") {
    const want = createHmac("sha256", C.pay.secret || "").update(String(o.pay.oid) + "|" + str(b.payment_id, 40)).digest("hex"), sig = str(b.signature, 128);
    if (!o.pay.oid || want.length !== sig.length || !timingSafeEqual(Buffer.from(want), Buffer.from(sig))) return json(400, { ok: false, error: "Payment not verified — if money was taken, the shop will check it." });
    o.pay.st = "paid"; o.pay.pid = str(b.payment_id, 40); o.pay.at = t; await store.set(K.ord(sid), O); await inboxAdd(store, sid, t, `💳 ${o.no} paid online ${rs(o.total)} (${o.pay.pid})`, { ord: o.id });
    return json(200, { ok: true, order: pubOrd(o) });
  }
  return json(400, { ok: false, error: "Unknown action" });
}

// ======================= owner (Khata login) =======================
export async function kstOwner(op, b, ctx) {
  const { store, t, sid } = ctx, B = await khBooks(store, sid, true), shop = B.shop || {};
  const raw = (await store.get(K.cfg(sid))) || {}, C = cleanCfg({}, raw);
  const O = (await store.get(K.ord(sid))) || { list: [], seq: 1000 };
  const cfgOut = (C2) => Object.assign({}, C2, { pay: Object.assign({}, C2.pay, { secret: "", hasSecret: !!C2.pay.secret }), otpKey: "", hasOtpKey: !!C2.otpKey, mp: { amz: Object.assign({}, C2.mp.amz, { csec: "", rt: "", hasKeys: !!(C2.mp.amz.csec && C2.mp.amz.rt) }), ondc: C2.mp.ondc } });
  if (op === "st-get") {
    const today = istDay(t), L = O.list, td = L.filter((o) => istDay(o.at) === today && o.st !== "cancelled");
    const stats = { today: td.length, todayAmt: r2(td.reduce((s, o) => s + o.total, 0)), open: L.filter((o) => ["placed", "accepted", "packed", "out"].includes(o.st)).length, newN: L.filter((o) => o.st === "placed").length, cust: (await custs(store, sid)).length,
      month: r2(L.filter((o) => istDay(o.at).slice(0, 7) === today.slice(0, 7) && o.st === "delivered").reduce((s, o) => s + o.total, 0)) };
    const R = (await store.get("kst:riders:" + sid)) || { list: [] };
    return json(200, { ok: true, cfg: cfgOut(C), shop: { name: shop.name, upi: shop.upi || "", ph: shop.ph || "", addr: shop.addr || "", wa: !!(shop.pk && shop.pk.key) }, stats, riders: R.list });
  }
  // 🚀 Grow: free listings / selling platforms checklist, AI promo copy, pricing advisor
  if (op === "st-grow-get") return json(200, { ok: true, g: (await store.get("kst:grow:" + sid)) || { ch: {} } });
  if (op === "st-grow-save") {
    const G = (await store.get("kst:grow:" + sid)) || { ch: {} }, id = cid(b.id);
    if (id) G.ch[id] = { st: ["", "todo", "applied", "live", "no"].includes(b.st) ? b.st : "", note: str(b.note, 300), link: /^https?:\/\//.test(String(b.link || "")) ? str(b.link, 300) : "", at: t };
    await store.set("kst:grow:" + sid, G); return json(200, { ok: true, g: G });
  }
  if (op === "st-grow-ai") {
    const cat = await catalogue(store, sid, C), kind = str(b.kind, 20) || "wa", lang = ["hi", "en", "hn"].includes(b.lang) ? b.lang : "hn";
    const deals = cat.items.filter((x) => !x.o && (x.d || (x.m && (x.m - x.p) / x.m >= 0.08))).slice(0, 12).map((x) => `${x.n} ${x.u}: ₹${x.p}${x.m ? " (MRP ₹" + x.m + ")" : ""}`);
    const picked = (Array.isArray(b.items) ? b.items : []).slice(0, 12).map((id) => cat.items.find((x) => x.id === cid(id))).filter(Boolean).map((x) => `${x.n} ${x.u}: ₹${x.p}${x.m ? " (MRP ₹" + x.m + ")" : ""}`);
    const facts = `SHOP: ${shop.name}${shop.city ? ", " + shop.city : ""} · link: ${b.link || ""} · delivery: ${C.del.own || C.del.third ? "home delivery within " + C.del.radius + " km, " + C.del.eta + ", free above ₹" + C.del.free : "pickup"} · min order ₹${C.del.min}\nCOUPONS: ${C.cpns.filter((c) => c.on).map((c) => c.code + " " + (c.kind === "pct" ? c.v + "%" : "₹" + c.v) + " off" + (c.first ? " (first order)" : "")).join("; ") || "none"}\nCASHBACK: ${C.cb.pct}% up to ₹${C.cb.max} · REFERRAL: ₹${C.cb.ref}\nITEMS: ${cat.items.length}\nFEATURE THESE: ${(picked.length ? picked : deals).join("; ")}\nTHEME: ${str(b.theme, 200)}`;
    const KIND = { wa: "a WhatsApp broadcast message (8–12 lines, emojis, prices, link at the end)", status: "3 short WhatsApp Status lines (each under 12 words)", gbp: "a Google Business Profile post (under 1200 characters, with a clear call to action)", insta: "an Instagram / Facebook caption with 8–12 local hashtags", sms: "an SMS under 300 characters", flyer: "flyer text: a big headline (max 6 words), a sub-line, 4 bullet offers, and a call to action", banner: "5 different banner headlines (max 6 words each) with a sub-line each", review: "a polite WhatsApp message asking a happy customer for a Google review (with a placeholder [review link])", society: "a friendly message for a housing-society / colony WhatsApp group introducing the shop's free home delivery and app" };
    const r = await ctx.askAI(ctx.env, "Write " + (KIND[kind] || KIND.wa) + ". Language: " + (lang === "hi" ? "Hindi (Devanagari)" : lang === "en" ? "simple English" : "Hinglish (Hindi in English letters)") + ". Only use prices and offers from the facts. If the THEME names a festival or occasion, build around it.", facts, [], ctx.aiFetch, { system: "You write short, warm, high-converting local marketing for an Indian neighbourhood kirana shop. Never invent offers, prices or claims. For banner / status / flyer return JSON {\"lines\":[{\"h\":\"headline\",\"s\":\"sub-line\"}],\"text\":\"full text\"}; otherwise JSON {\"text\":\"…\"}.", json: true, raw: true, maxTokens: 1200, label: "FACTS" });
    const j = r && r.ok ? jsonOf(r.text) : null; if (!j) return json(502, { ok: false, error: "AI is busy — try again in a minute." });
    return json(200, { ok: true, text: str(j.text, 3000).replace(/ \\n/g, "\n"), raw: String(j.text || "").slice(0, 3000), lines: (Array.isArray(j.lines) ? j.lines : []).slice(0, 6).map((x) => ({ h: str(x.h, 60), s: str(x.s, 100) })) });
  }
  if (op === "st-price-ai") {
    const cat = await catalogue(store, sid, C), I = cat.items, withM = I.filter((x) => x.m > 0), atMrp = I.filter((x) => !x.m).length;
    const disc = withM.map((x) => (x.m - x.p) / x.m * 100), avg = disc.length ? r2(disc.reduce((a, b2) => a + b2, 0) / disc.length) : 0;
    const byCat = {}; I.forEach((x) => { const c2 = byCat[x.c] = byCat[x.c] || { n: 0, d: 0, dn: 0 }; c2.n++; if (x.m) { c2.d += (x.m - x.p) / x.m * 100; c2.dn++; } });
    const P = ((await store.get("kh:prod:" + sid)) || {}).list || [], cost = {}; P.forEach((x) => { if (x.cost > 0) cost[x.id] = x.cost; });
    const margins = I.filter((x) => cost[x.id]).map((x) => ({ n: x.n, u: x.u, p: x.p, m: x.m, c: cost[x.id], mg: r2((x.p - cost[x.id]) / x.p * 100) }));
    const thin = margins.filter((x) => x.mg < 4).slice(0, 15), fat = margins.filter((x) => x.mg > 25).slice(0, 15);
    const facts = `ITEMS ${I.length} · with MRP ${withM.length} · sold at MRP (no discount) ${atMrp} · average discount ${avg}% · deals running ${Object.keys(C.deals).length}\nCOUPONS: ${C.cpns.length} · CASHBACK ${C.cb.pct}% · FREE DELIVERY above ₹${C.del.free} · DELIVERY FEE ₹${C.del.fee} · MIN ORDER ₹${C.del.min}\nCATEGORIES (items, avg discount): ${Object.entries(byCat).sort((a, b2) => b2[1].n - a[1].n).slice(0, 15).map(([k, v]) => k + " " + v.n + " / " + (v.dn ? r2(v.d / v.dn) : 0) + "%").join("; ")}\nTHIN MARGIN (<4%): ${thin.map((x) => x.n + " sells ₹" + x.p + " cost ₹" + x.c).join("; ") || "unknown"}\nHIGH MARGIN (>25%): ${fat.map((x) => x.n + " sells ₹" + x.p + " cost ₹" + x.c).join("; ") || "unknown"}\nCOST PRICES KNOWN FOR: ${margins.length} items`;
    const r = await ctx.askAI(ctx.env, "Give this kirana owner a practical pricing strategy for his online shop and marketplaces: (1) 5–7 strategies with exactly how to set them in his app (deals, coupons, free-delivery threshold, cashback, combos, member / bulk prices, festival pricing, round-number vs ₹x9 endings), (2) which categories to use as traffic pullers vs profit makers, (3) specific item actions from the facts, (4) how to price on ONDC / quick-commerce vs his own app. Use only the facts. Plain text with short headings and bullets, under 450 words. Hinglish is fine if natural.", facts, [], ctx.aiFetch, { system: "You are a retail pricing expert for Indian kirana stores competing with Blinkit, Zepto, JioMart and DMart. Be specific and practical; numbers only from the facts.", maxTokens: 1600, label: "FACTS" });
    return json(200, { ok: true, facts: { items: I.length, withM: withM.length, atMrp, avg, deals: Object.keys(C.deals).length, known: margins.length, thin, fat }, advice: r && r.ok ? r.text : "" });
  }
  if (op === "st-save") {
    const x = b.cfg || {}, C2 = cleanCfg(x, raw);
    if (x.slug !== undefined) {
      const s = String(x.slug || "").toLowerCase().trim().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
      if (!SLUG_RE.test(s)) return json(400, { ok: false, error: "Web name: 3–40 letters, numbers or - (e.g. goyal-kirana)" });
      if (s !== C2.slug) { const other = await store.get(K.slug(s)); if (other && other !== sid) return json(400, { ok: false, error: "This web name is taken — try another" }); await store.set(K.slug(s), sid); C2.old = [...new Set([C2.slug].concat(raw.old || []).filter(Boolean))].slice(0, 5); C2.slug = s; }   // the old web name keeps opening the shop (links already shared, the app)
    }
    if (C2.on && !C2.slug) return json(400, { ok: false, error: "Choose the shop's web name first" });
    await store.set(K.cfg(sid), C2); await store.delete(K.cat(sid));
    return json(200, { ok: true, cfg: cfgOut(C2) });
  }
  if (op === "st-orders") {
    const f = String(b.f || "open"), L = O.list.filter((o) => f === "all" ? true : f === "open" ? ["placed", "accepted", "packed", "out"].includes(o.st) : o.st === f);
    return json(200, { ok: true, items: L.slice(0, 300).map((o) => Object.assign(pubOrd(o), { name: o.name, mob: o.mob, posted: !!o.posted, review: o.review || "", rider: o.rider || null, refund: o.refund || "" })) });
  }
  if (op === "st-ord") {
    const o = O.list.find((x) => x.id === cid(b.id)); if (!o) return json(404, { ok: false, error: "Order not found" });
    const L = await custs(store, sid), c = L.find((x) => x.mob === o.mob);
    if (b.st && ST.concat("ready").includes(b.st) && b.st !== o.st) {
      if (o.st === "delivered" || o.st === "cancelled") return json(400, { ok: false, error: "This order is closed" });
      o.st = b.st; o.hist.push({ st: b.st, at: t, by: "Shop", why: str(b.why, 120) });
      if (b.st === "cancelled") { if (o.wal && c) credit(c, o.wal, "Refund: order " + o.no + " cancelled by the shop", t); if (o.pay.st === "paid" && o.pay.m !== "cod") o.refund = "due"; }
      if (b.st === "delivered") { o.dAt = t; if (b.paid) { o.pay.st = "paid"; o.pay.how = b.paid; } await settle(ctx, store, sid, C, o, t, shop); }
      const msg = { accepted: `✅ ${shop.name} accepted your order ${o.no}${b.eta ? " — " + b.eta : ""}.`, packed: `📦 Your order ${o.no} is packed.`, ready: `🛍 Your order ${o.no} is ready for pickup at ${shop.name}.`, out: `🛵 Your order ${o.no} is out for delivery${o.rider ? " with " + o.rider.n + " (" + o.rider.ph + ")" : ""}.`, delivered: `✅ Order ${o.no} delivered. Thank you for shopping with ${shop.name}!`, cancelled: `❌ ${shop.name} cancelled your order ${o.no}${b.why ? ": " + str(b.why, 100) : ""}.` }[b.st];
      if (msg) await notifyCust(ctx, shop, o.mob, msg);
    }
    if (b.eta !== undefined) o.eta = str(b.eta, 40);
    if (b.rider !== undefined) {   // own delivery boy (with his link) or a third-party rider (Porter / Shadowfax / Dunzo) with its tracking link
      const R = (await store.get("kst:riders:" + sid)) || { list: [] }, rd = R.list.find((x) => x.tok === b.rider.tok);
      o.rider = rd ? { tok: rd.tok, n: rd.n, ph: rd.ph, via: "own" } : b.rider && b.rider.via ? { n: str(b.rider.n, 40) || str(b.rider.via, 20), ph: ph10(b.rider.ph), via: str(b.rider.via, 20), track: /^https:\/\/\S+$/.test(String(b.rider.track || "")) ? String(b.rider.track).slice(0, 300) : "", ref: str(b.rider.ref, 40) } : null;
    }
    if (b.paid) { o.pay.st = "paid"; o.pay.how = str(b.paid, 20); o.pay.at = t; }
    if (b.refund) o.refund = "done";
    if (b.items && o.st !== "delivered") {   // shop changes quantities (item not available) before packing
      const q = (Array.isArray(b.items) ? b.items : []); o.items = o.items.map((i) => { const n = q.find((x) => cid(x.p) === i.p); if (!n) return i; const qq = Math.max(0, Math.round(num(n.q))); return Object.assign({}, i, { q: qq, amt: r2(qq * i.r) }); }).filter((i) => i.q > 0);
      o.sub = r2(o.items.reduce((s, i) => s + i.amt, 0)); o.disc = Math.min(o.disc, o.sub); o.total = r2(o.sub - o.disc + o.dfee - o.wal); o.hist.push({ st: o.st, at: t, by: "Shop", why: "Items changed" });
    }
    await Promise.all([store.set(K.ord(sid), O), store.set(K.cust(sid), { list: L })]);
    return json(200, { ok: true, order: Object.assign(pubOrd(o), { name: o.name, mob: o.mob, posted: !!o.posted, rider: o.rider || null }) });
  }
  if (op === "st-riders") {   // delivery boys: each gets his own link
    const R = (await store.get("kst:riders:" + sid)) || { list: [] };
    if (b.add) { const n = str(b.add.n, 40), ph = ph10(b.add.ph); if (!n || !ph) return json(400, { ok: false, error: "Name and 10-digit mobile" }); const tok = randomBytes(16).toString("hex"); R.list.push({ tok, n, ph, at: t }); await store.set(K.rider(tok), { sid, tok, n, ph }); }
    if (b.del) { const x = R.list.find((y) => y.tok === b.del); if (x) { await store.delete(K.rider(x.tok)); R.list = R.list.filter((y) => y !== x); } }
    await store.set("kst:riders:" + sid, R); return json(200, { ok: true, riders: R.list });
  }
  if (op === "st-custs") {
    const L = await custs(store, sid);
    if (b.wallet) { const c = L.find((x) => x.mob === ph10(b.wallet.mob)); if (!c) return json(404, { ok: false, error: "Customer not found" }); credit(c, num(b.wallet.a), str(b.wallet.why, 60) || "From the shop", t); await store.set(K.cust(sid), { list: L }); }
    return json(200, { ok: true, items: L.slice().sort((a, c) => (c.last || 0) - (a.last || 0)).slice(0, 2000).map((c) => Object.assign(pubCust(c), { spent: c.spent || 0, last: c.last || 0, refBy: c.refBy || "" })) });
  }
  // ---- 🛍 products: the Khata items, managed from here (add / edit / photo / stock / show online / remove; bulk Excel) ----
  if (op === "st-prods") {
    const HID = new Set(C.hidden || []), BP = await khBooks(store, sid, false);
    return json(200, { ok: true, sid, items: BP.prods.filter((x) => x.on !== false).map((x) => ({ id: x.id, n: x.n, c: x.cat || "General", b: x.br || "", u: x.u || "pc", mrp: x.mrp || 0, sp: x.sp || 0, stk: x.ns ? null : x.stk || 0, bc: x.bc || "", im: x.im ? 1 : 0, iu: x.iu || "", web: HID.has(x.id) ? 0 : 1 })) });
  }
  const call = async (o2, body) => { const r = await khOwnerOp(o2, body, ctx); return r.json().catch(() => ({ ok: false, error: "Server error" })); };
  const setHidden = async (ids, hide) => { const R0 = (await store.get(K.cfg(sid))) || {}, H = new Set(R0.hidden || []); ids.forEach((i) => hide ? H.add(i) : H.delete(i)); await store.set(K.cfg(sid), Object.assign({}, R0, { hidden: [...H], at: Date.now() })); await store.delete(K.cat(sid)); };
  if (op === "st-prod-save") {
    const x = b.item || {}, it = { id: x.id || undefined, n: x.n, cat: x.c, br: x.b, u: x.u, mrp: x.mrp, sp: x.sp, bc: x.bc };
    if (x.iu !== undefined) it.iu = x.iu;
    if (!x.id && x.stk !== undefined && x.stk !== "" && x.stk !== null) it.stk = x.stk;
    const r = await call("prod-save", { item: it }); if (!r.ok) return json(400, r);
    const id = r.item.id;
    if (x.id && x.stk !== undefined && x.stk !== "" && x.stk !== null && Number(x.stk) !== Number(r.item.stk || 0)) await call("count", { rows: [{ p: id, c: x.stk }] });
    if (b.img) { const ri = await call("prod-img", { id, img: b.img }); if (!ri.ok) return json(400, ri); }
    if (b.noImg) await call("prod-img", { id, remove: true });
    if (x.web !== undefined) await setHidden([id], !x.web);
    await store.delete(K.cat(sid));
    return json(200, { ok: true, id });
  }
  if (op === "st-prod-web") { const ids = (Array.isArray(b.ids) ? b.ids : []).map(cid).filter(Boolean); await setHidden(ids, !b.web); return json(200, { ok: true, n: ids.length }); }
  if (op === "st-prod-del") {   // remove from the shop AND from Khata items (history stays in old bills)
    const ids = (Array.isArray(b.ids) ? b.ids : []).map(cid).filter(Boolean).slice(0, 2000); let n = 0;
    for (const id of ids) { const r = await call("prod-del", { id }); if (r.ok) n++; }
    await store.delete(K.cat(sid)); return json(200, { ok: true, n });
  }
  if (op === "st-prod-bulk") {   // rows from Excel: name, category, brand, unit, MRP, selling price, stock, image URL, barcode, online (yes/no)
    const rows = (Array.isArray(b.rows) ? b.rows : []).slice(0, 3000).map((r) => ({ n: str(r.n, 90), cat: str(r.c, 40), br: str(r.b, 40), u: str(r.u, 12), mrp: r.mrp, sp: r.sp, stk: r.stk, iu: /^https:\/\/\S{8,400}$/.test(String(r.iu || "").trim()) ? String(r.iu).trim() : undefined, bc: r.bc, web: r.web })).filter((r) => r.n);
    if (!rows.length) return json(400, { ok: false, error: "No rows with an item name" });
    const r = await call("prod-bulk", { rows: rows.map((x) => { const o = Object.assign({}, x); delete o.web; return o; }) }); if (!r.ok) return json(400, r);
    // stock for items that already existed (prod-bulk only sets stock on new ones) + online on / off
    const B2 = await khBooks(store, sid, false), by = {}; B2.prods.forEach((p) => { if (p.on !== false) { by[p.n.toLowerCase() + "|" + (p.u || "pc")] = p; if (p.bc) by["bc:" + p.bc] = p; } });
    const cnt = [], hide = [], show = [];
    rows.forEach((x) => { const p = (x.bc && by["bc:" + String(x.bc).replace(/\.0$/, "").trim()]) || by[x.n.toLowerCase() + "|" + (x.u || "pc")]; if (!p) return;
      if (x.stk !== undefined && x.stk !== "" && x.stk !== null && !isNaN(Number(x.stk)) && Number(x.stk) !== Number(p.stk || 0)) cnt.push({ p: p.id, c: Number(x.stk) });
      const w = String(x.web == null ? "" : x.web).trim().toLowerCase(); if (/^(no|n|0|hide|false)$/.test(w)) hide.push(p.id); else if (/^(yes|y|1|show|true)$/.test(w)) show.push(p.id); });
    if (cnt.length) await call("count", { rows: cnt });
    if (hide.length) await setHidden(hide, true); if (show.length) await setHidden(show, false);
    await store.delete(K.cat(sid));
    return json(200, { ok: true, add: r.add, upd: r.upd, stock: cnt.length, hidden: hide.length });
  }
  if (op === "st-cat") { const c = await catalogue(store, sid, C); return json(200, { ok: true, items: c.items, cats: c.cats, sid }); }
  if (op === "st-ondc") {   // Mystore (ONDC seller app) file: the online items plus HSN, GST, barcode and stock, which only the owner sees
    const c = await catalogue(store, sid, C), B2 = await khBooks(store, sid, false), P = {}; B2.prods.forEach((p) => { P[p.id] = p; });
    const items = c.items.map((x) => { const p = P[x.id] || {}; return Object.assign({}, x, { hsn: p.hsn || "", gst: p.gst || 0, bc: p.bc || "", stk: Math.max(0, Math.floor(Number(p.stk) || 0)), trk: (p.lots || []).length > 0 ? 1 : 0 }); });
    return json(200, { ok: true, items, sid, ondc: C.mp.ondc, shop: { name: shop.name || "", city: shop.city || "", state: shop.state || "" } });
  }
  // ---- marketplaces: ONDC buyer apps (Paytm, Magicpin…) through a seller app, Amazon via SP-API; one inbox for all ----
  if (op === "st-mp") {
    const M = (await store.get(K.mp(sid))) || { list: [] };
    if (b.add) {   // order typed / pasted from a marketplace seller panel
      const a = b.add, items = (Array.isArray(a.items) ? a.items : []).slice(0, 60).map((i) => ({ n: str(i.n, 90), q: Math.max(1, Math.round(num(i.q))), r: num(i.r), p: cid(i.p) })).filter((i) => i.n);
      if (!items.length) return json(400, { ok: false, error: "Add the items" });
      M.list.unshift({ id: nid("m"), src: str(a.src, 20) || "Other", ref: str(a.ref, 40), at: t, name: str(a.name, 60), ph: ph10(a.ph), addr: str(a.addr, 200), items, total: num(a.total) || r2(items.reduce((s, i) => s + i.q * i.r, 0)), by: a.by === "us" ? "us" : "them", st: "new", hist: [{ st: "new", at: t }] });
    }
    if (b.set) { const m = M.list.find((x) => x.id === cid(b.set.id)); if (m) { m.st = ["new", "accepted", "packed", "shipped", "delivered", "cancelled"].includes(b.set.st) ? b.set.st : m.st; m.hist.push({ st: m.st, at: t }); if (b.set.track !== undefined) m.track = str(b.set.track, 200);
      if (m.st === "delivered" && !m.posted) { const its = m.items.filter((i) => i.p); if (its.length) { try { const r = await khOwnerOp("counter", { items: its.map((i) => ({ p: i.p, n: i.n, q: i.q, r: i.r || 0.01 })), mode: "UPI", d: istDay(t) }, Object.assign({}, ctx, { by: m.src })); const j = await r.json(); if (j.ok) m.posted = t; } catch (e) { } } } } }
    M.list = M.list.slice(0, 3000); await store.set(K.mp(sid), M);
    return json(200, { ok: true, items: M.list.slice(0, 300) });
  }
  if (op === "st-amz") {   // pull new orders from Amazon Seller Central (SP-API, India = EU endpoint)
    const A = C.mp.amz; if (!(A.cid && A.csec && A.rt)) return json(400, { ok: false, error: "Add your Amazon SP-API app keys first" });
    const f = ctx.payFetch || fetch;
    try {
      const tk = await f("https://api.amazon.com/auth/o2/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: A.rt, client_id: A.cid, client_secret: A.csec }).toString() });
      const tj = await tk.json().catch(() => ({})); if (!tj.access_token) return json(400, { ok: false, error: "Amazon login failed — check the keys (" + (tj.error_description || tj.error || tk.status) + ")" });
      const since = new Date(Math.max(A.last || 0, t - 7 * 864e5)).toISOString(), H = { "x-amz-access-token": tj.access_token, accept: "application/json" };
      const r = await f("https://sellingpartnerapi-eu.amazon.com/orders/v0/orders?MarketplaceIds=A21TJRUUN4KGV&CreatedAfter=" + encodeURIComponent(since), { headers: H });
      const j = await r.json().catch(() => ({})); if (!r.ok) return json(400, { ok: false, error: "Amazon: " + ((j.errors && j.errors[0] && j.errors[0].message) || r.status) });
      const M = (await store.get(K.mp(sid))) || { list: [] }, have = new Set(M.list.map((x) => x.ref)); let n = 0;
      for (const ao of ((j.payload && j.payload.Orders) || []).slice(0, 50)) {
        if (have.has(ao.AmazonOrderId)) continue;
        const ri = await f("https://sellingpartnerapi-eu.amazon.com/orders/v0/orders/" + ao.AmazonOrderId + "/orderItems", { headers: H }), ij = await ri.json().catch(() => ({}));
        const items = ((ij.payload && ij.payload.OrderItems) || []).map((i) => ({ n: str(i.Title, 90), q: i.QuantityOrdered || 1, r: num(i.ItemPrice && i.ItemPrice.Amount) / Math.max(1, i.QuantityOrdered || 1), sku: str(i.SellerSKU, 40), p: cid(i.SellerSKU) }));
        M.list.unshift({ id: nid("m"), src: "Amazon", ref: ao.AmazonOrderId, at: Date.parse(ao.PurchaseDate) || t, name: "", addr: [ao.ShippingAddress && ao.ShippingAddress.City, ao.ShippingAddress && ao.ShippingAddress.PostalCode].filter(Boolean).join(" "), items, total: num(ao.OrderTotal && ao.OrderTotal.Amount), by: ao.FulfillmentChannel === "AFN" ? "them" : "us", amzSt: ao.OrderStatus, st: "new", hist: [{ st: "new", at: t }] }); n++;
      }
      raw.mp = Object.assign({}, C.mp, { amz: Object.assign({}, C.mp.amz, { last: t }) }); await store.set(K.cfg(sid), Object.assign({}, C, { mp: raw.mp })); await store.set(K.mp(sid), M);
      return json(200, { ok: true, added: n, items: M.list.slice(0, 300) });
    } catch (e) { return json(502, { ok: false, error: "Couldn't reach Amazon: " + String(e.message || e).slice(0, 80) }); }
  }
  return json(400, { ok: false, error: "Unknown action" });
}

// 💬 WhatsApp / Facebook catalogue as a scheduled data feed: GET ?kfeed=<slug> → Meta product CSV. Paste the link once in
// Commerce Manager (Data sources → Data feed → Scheduled feed, every hour) and price, stock and photo changes reach WhatsApp by themselves.
// Same public items as the shop page (no cost, no stock numbers); only items with a photo, because Meta needs one.
const fcell = (v) => { const s = String(v == null ? "" : v).replace(/[\r\n]+/g, " "); return /[",]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
export async function kstFeed(slug, store, origin) {
  slug = String(slug || "").toLowerCase(); const sid = SLUG_RE.test(slug) ? await store.get(K.slug(slug)) : null, raw = sid ? await store.get(K.cfg(sid)) : null;
  if (!raw || !raw.on) return new Response("Shop not online", { status: 404, headers: { "content-type": "text/plain" } });
  const shop = ((await khBooks(store, sid, true)).shop) || null; if (!shop || shop.off) return new Response("Shop not online", { status: 404, headers: { "content-type": "text/plain" } });
  const C = cleanCfg({}, raw), cat = await catalogue(store, sid, C), base = /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(String(origin || "")) ? String(origin) : "";
  const rows = [["id", "title", "description", "availability", "condition", "price", "sale_price", "link", "image_link", "brand", "google_product_category", "product_type", "custom_label_0"]];
  cat.items.forEach((x) => {
    if (!x.i) return; const img = x.i === "k" ? base + "/api/auth?kpi=" + sid + "." + x.id : x.i, mrp = x.m || x.p;
    rows.push([x.id, String(x.n).slice(0, 150), (x.n + (x.u ? " · " + x.u : "") + (x.b ? " · " + x.b : "") + " — order online from " + shop.name + ", home delivery").slice(0, 500), x.o ? "out of stock" : "in stock", "new",
      mrp.toFixed(2) + " INR", x.m && x.m > x.p ? x.p.toFixed(2) + " INR" : "", base + "/s/" + slug + "?q=" + encodeURIComponent(x.n), img, x.b || shop.name, "Food, Beverages & Tobacco", x.c, x.c]);
  });
  return new Response(rows.map((r) => r.map(fcell).join(",")).join("\n") + "\n", { status: 200, headers: { "content-type": "text/csv; charset=utf-8", "cache-control": "public, max-age=600", "x-items": String(rows.length - 1) } });
}

// installable app: GET ?kman=<slug> (manifest) and ?kicon=<slug> (round icon with the shop's first letter)
export async function kstManifest(slug, store, kind) {
  slug = String(slug || "").toLowerCase(); const sid = SLUG_RE.test(slug) ? await store.get(K.slug(slug)) : null, raw = sid ? await store.get(K.cfg(sid)) : null;
  if (!raw || !raw.on) return new Response("", { status: 404 });
  const shop = ((await khBooks(store, sid, true)).shop) || { name: "Shop" }, col = raw.color || "#0F9D58";
  if (kind === "icon") {
    const ch = String(shop.name || "S").trim().charAt(0).toUpperCase().replace(/[<&>"]/g, "");
    return new Response(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="110" fill="${col}"/><text x="256" y="330" font-family="Arial,sans-serif" font-size="260" font-weight="800" fill="#fff" text-anchor="middle">${ch}</text><text x="256" y="430" font-family="Arial,sans-serif" font-size="60" fill="#fff" text-anchor="middle" opacity=".9">🛒</text></svg>`, { status: 200, headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=86400" } });
  }
  const m = { name: shop.name, short_name: String(shop.name).slice(0, 12), start_url: "/s/" + slug, scope: "/", display: "standalone", background_color: "#ffffff", theme_color: col, description: "Order from " + shop.name + " — home delivery",
    icons: [{ src: "/api/auth?kicon=" + slug, sizes: "any", type: "image/svg+xml", purpose: "any maskable" }] };
  return new Response(JSON.stringify(m), { status: 200, headers: { "content-type": "application/manifest+json", "cache-control": "public, max-age=3600" } });
}
