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
    hideOos: b("hideOos", false), otpKey: x.otpKey ? str(x.otpKey, 60) : x.clearOtpKey ? "" : o.otpKey || "", otpTest: b("otpTest", true),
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
function cleanMp(x, o) {
  x = x || {}; o = o || {}; const xa = x.amz || {}, oa = o.amz || {}, xo = x.ondc || {}, oo = o.ondc || {};
  const g = (xx, oo2, k, n) => (xx[k] !== undefined ? str(xx[k], n) : oo2[k] || "");
  return { amz: { on: xa.on !== undefined ? !!xa.on : !!oa.on, seller: g(xa, oa, "seller", 30), cid: g(xa, oa, "cid", 120), csec: xa.csec ? str(xa.csec, 200) : xa.clear ? "" : oa.csec || "", rt: xa.rt ? str(xa.rt, 1000) : xa.clear ? "" : oa.rt || "", last: oa.last || 0 },
    ondc: { on: xo.on !== undefined ? !!xo.on : !!oo.on, snp: g(xo, oo, "snp", 60), id: g(xo, oo, "id", 80), note: g(xo, oo, "note", 200) } };
}
const pubCfg = (C, shop) => ({ name: shop.name, owner: shop.owner || "", ph: shop.ph || "", wa: shop.wa || shop.ph || "", addr: C.loc.addr || shop.addr || "", city: shop.city || "", state: shop.state || "", pin: C.loc.pin,
  lat: C.loc.lat, lng: C.loc.lng, tag: C.tag, notice: C.notice, color: C.color, hours: C.hours, open: isOpen(C, Date.now()), gst: shop.gstin || "", banners: C.banners,
  del: { own: C.del.own || C.del.third, pick: C.del.pick, radius: C.del.radius, fee: C.del.fee, free: C.del.free, min: C.del.min, eta: C.del.eta, slots: C.del.slots, express: C.del.express },
  pay: { cod: C.pay.cod, upi: C.pay.upi && !!shop.upi, upiId: C.pay.upi ? shop.upi || "" : "", upiName: shop.upiName || shop.name, rzp: C.pay.rzp && !!(C.pay.keyId && C.pay.secret), key: C.pay.rzp ? C.pay.keyId : "" },
  cb: { pct: C.cb.pct, max: C.cb.max, min: C.cb.min, use: C.cb.use, ref: C.cb.ref, refMin: C.cb.refMin },
  cpns: C.cpns.filter((c) => c.on && (!c.till || c.till >= istDay(Date.now()))).map((c) => ({ code: c.code, kind: c.kind, v: c.v, min: c.min, max: c.max, first: c.first, till: c.till, note: c.note })) });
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
  if (b.action === "kst-p-quote") { const L = me ? await custs(store, sid) : [], c = L.find((x) => x.mob === me); return json(200, Object.assign({ ok: true }, await price(store, sid, C, c, b, t))); }
  if (!me) return json(401, { ok: false, login: true, error: "Please log in with your mobile number" });
  const L = await custs(store, sid), c = L.find((x) => x.mob === me); if (!c) return json(401, { ok: false, login: true, error: "Please log in again" });
  const O = (await store.get(K.ord(sid))) || { list: [], seq: 1000 };
  if (b.action === "kst-p-me") return json(200, { ok: true, me: pubCust(c), orders: O.list.filter((o) => o.mob === me).slice(0, 50).map(pubOrd) });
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
