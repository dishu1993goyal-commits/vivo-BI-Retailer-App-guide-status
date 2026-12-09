// 🎨 Screen designs read by vWork AI (web) and the BI AI bubble (phone apps): every menu, tab, filter, drop-down, search box,
// button, table, image / banner, chart, section and text with its position on the screen. Grouped in "capture sets"
// (one app / website journey) → UI/UX studio (editable wireframe / hi-fi design → Figma) and BRD / FRD studio.
//   uic:s:<app>:<key>:<id>  { id, name, src:"web"|"app", app, at, upd, screens:[SCREEN] }
//   uic:cur:<app>:<key>     { id, at }        the set new screens go to (a new one after 6 hours or for another app)
// SCREEN { id, name, src, app, url, title, crumbs, w, h, at, els:[EL], shot? (phone screenshot, jpeg data URL) }
// EL     { k, t, l, p, o[], x, y, w, h, on, lv, n, cols[], rows[[]], ic }
import { randomBytes } from "node:crypto";
import { cleanDoc } from "./ux-core.mjs";

const J = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const str = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const num = (v, lo, hi) => { const n = Math.round(+v); return isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo; };
export const KINDS = ["header", "nav", "menu", "tab", "crumb", "heading", "text", "stat", "button", "link", "input", "search", "select", "date", "check", "radio", "toggle",
  "table", "list", "item", "image", "banner", "icon", "chart", "card", "pager", "badge", "dialog", "tabbar", "section", "upload"];
const KIND_NAME = { header: "Header", nav: "Menu item", menu: "Menu", tab: "Tab", crumb: "Breadcrumb", heading: "Heading", text: "Text", stat: "Key number", button: "Button", link: "Link", input: "Input box",
  search: "Search box", select: "Drop-down", date: "Date picker", check: "Check box", radio: "Radio option", toggle: "Switch", table: "Table", list: "List", item: "List item", image: "Image", banner: "Banner",
  icon: "Icon", chart: "Chart", card: "Card", pager: "Pagination", badge: "Badge", dialog: "Pop-up", tabbar: "Bottom tab", section: "Section", upload: "Upload" };
export const kindName = (k) => KIND_NAME[k] || k;
const IMG = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

export function cleanScreen(s) {
  s = s && typeof s === "object" ? s : {};
  const W = num(s.w, 200, 4000), H = num(s.h, 200, 30000);
  const els = (Array.isArray(s.els) ? s.els : []).slice(0, 1200).map((e) => {
    if (!e || typeof e !== "object") return null;
    const k = KINDS.includes(e.k) ? e.k : "text", o = { k, x: num(e.x, 0, 4000), y: num(e.y, 0, 30000), w: num(e.w, 0, 4000), h: num(e.h, 0, 30000) };
    const t = str(e.t, k === "text" || k === "heading" ? 300 : 160); if (t) o.t = t;
    const l = str(e.l, 120); if (l) o.l = l; const p = str(e.p, 120); if (p) o.p = p;
    if (Array.isArray(e.o) && e.o.length) o.o = e.o.slice(0, 60).map((x) => str(x, 80)).filter(Boolean);
    if (e.on) o.on = 1; if (e.lv) o.lv = num(e.lv, 0, 6); if (e.n != null) o.n = num(e.n, 0, 1e9); if (e.ic) o.ic = str(e.ic, 40);
    if (Array.isArray(e.cols)) o.cols = e.cols.slice(0, 60).map((x) => str(x, 60));
    if (Array.isArray(e.rows)) o.rows = e.rows.slice(0, 5).map((r) => (Array.isArray(r) ? r : []).slice(0, 60).map((x) => str(x, 60)));
    if (!o.t && !o.l && !o.p && !o.o && !o.cols && !["image", "banner", "chart", "icon", "card", "section", "dialog", "list"].includes(k)) return null;
    return o;
  }).filter(Boolean);
  const shot = IMG.test(String(s.shot || "")) && String(s.shot).length < 450000 ? String(s.shot) : "";
  const out = { id: str(s.id, 24).replace(/[^\w-]/g, "") || Date.now().toString(36) + randomBytes(2).toString("hex"), name: str(s.name || s.crumbs || s.title, 100) || "Screen",
    src: s.src === "app" ? "app" : "web", app: str(s.app, 60), url: str(s.url, 300), title: str(s.title, 160), crumbs: str(s.crumbs, 200), w: W, h: H, dpr: Math.max(1, Math.min(5, +s.dpr || 1)), at: Date.now(), els };
  if (shot) out.shot = shot;
  return out;
}

// ---------------- storage ----------------
const setKey = (owner, id) => "uic:s:" + owner + ":" + str(id, 24).replace(/[^\w-]/g, "");
const brief = (x) => ({ id: x.id, name: x.name, src: x.src, app: x.app, at: x.at, upd: x.upd, n: x.screens.length, names: x.screens.map((s) => s.name).slice(0, 20), els: x.screens.reduce((a, s) => a + s.els.length, 0), shot: !!x.screens.some((s) => s.shot) });

export async function addScreen(store, owner, screen, opt) {
  opt = opt || {};
  const S = cleanScreen(screen); if (!S.els.length) return { ok: false, error: "Nothing readable on this screen yet — wait for it to load and try again." };
  const ck = "uic:cur:" + owner, cur = await store.get(ck); let x = null;
  if (opt.set && opt.set !== "new") x = await store.get(setKey(owner, opt.set));
  if (!x && opt.set !== "new" && cur && Date.now() - cur.at < 6 * 3600e3) { const y = await store.get(setKey(owner, cur.id)); if (y && y.app === S.app && y.screens.length < 30) x = y; }
  if (!x) { const id = Date.now().toString(36) + randomBytes(2).toString("hex"); x = { id, name: str(opt.name, 100) || (S.app || "Screens") + " · " + new Date(Date.now() + 19800000).toISOString().slice(0, 16).replace("T", " "), src: S.src, app: S.app, at: Date.now(), upd: Date.now(), screens: [] }; }
  // the same screen read again replaces itself (same address / name)
  const i = x.screens.findIndex((s) => s.name === S.name && s.url === S.url);
  if (i >= 0) { S.id = x.screens[i].id; x.screens[i] = S; } else x.screens.push(S);
  if (x.screens.length > 30) x.screens = x.screens.slice(-30);
  x.upd = Date.now();
  while (JSON.stringify(x).length > 4500000) { const j = x.screens.findIndex((s) => s.shot); if (j < 0) { x.screens.shift(); continue; } delete x.screens[j].shot; }
  await store.set(setKey(owner, x.id), x); await store.set(ck, { id: x.id, at: Date.now() });
  return { ok: true, set: x.id, setName: x.name, screen: S.id, n: x.screens.length, els: S.els.length, counts: counts(S) };
}
export function counts(S) { const c = {}; S.els.forEach((e) => { c[e.k] = (c[e.k] || 0) + 1; }); return c; }

export async function uicAction(b, ctx) {
  const { store, app, key } = ctx, owner = app + ":" + key, a = b.action;
  if (a === "uic-add") { const r = await addScreen(store, owner, b.screen, { set: b.set, name: b.name }); return J(r.ok ? 200 : 400, r); }
  if (a === "uic-sets") {
    const L = (await store.list("uic:s:" + owner + ":")).slice(-200), R = [];
    for (const k of L) { const x = await store.get(k); if (x) R.push(brief(x)); }
    R.sort((p, q) => q.upd - p.upd); return J(200, { ok: true, sets: R });
  }
  const x = b.id ? await store.get(setKey(owner, b.id)) : null;
  if (a === "uic-get") { if (!x) return J(404, { ok: false, error: "Not found" }); if (b.lite) x.screens.forEach((s) => { if (s.shot) s.shot = 1; }); return J(200, { ok: true, set: x }); }
  if (!x) return J(404, { ok: false, error: "Not found" });
  if (a === "uic-ren") { x.name = str(b.name, 100) || x.name; x.upd = Date.now(); await store.set(setKey(owner, x.id), x); return J(200, { ok: true }); }
  if (a === "uic-del") { await store.delete(setKey(owner, x.id)); return J(200, { ok: true }); }
  if (a === "uic-scr") {   // rename / delete / reorder screens
    if (b.del) x.screens = x.screens.filter((s) => s.id !== b.del);
    if (b.ren) { const s = x.screens.find((q) => q.id === b.ren); if (s) s.name = str(b.name, 100) || s.name; }
    if (Array.isArray(b.order)) { const m = {}; x.screens.forEach((s) => { m[s.id] = s; }); const o = b.order.map((id) => m[id]).filter(Boolean); if (o.length === x.screens.length) x.screens = o; }
    x.upd = Date.now(); await store.set(setKey(owner, x.id), x); return J(200, { ok: true, set: brief(x) });
  }
  if (a === "uic-ux") return J(200, { ok: true, doc: capToDoc(x, { style: b.style, only: b.only }) });
  if (a === "uic-inv") return J(200, { ok: true, text: inventoryText(x) });
  return J(400, { ok: false, error: "Unknown action" });
}
export const getSet = (store, owner, id) => store.get(setKey(owner, id));

// ---------------- captured screen → UI/UX studio design (exact labels, same order and layout; no AI, nothing invented) ----------------
const slug = (s, i) => (String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 18) || "screen") + "-" + (i + 1);
function rowsOf(L) {   // group elements that sit side by side (overlapping vertically) into rows, top to bottom
  const S = L.slice().sort((a, b) => a.y - b.y || a.x - b.x), R = [];
  S.forEach((e) => { const cy = e.y + Math.min(e.h, 60) / 2, r = R.find((q) => Math.abs(q.cy - cy) < Math.max(10, Math.min(e.h, q.h) * 0.5) && !(e.k === "table" || q.big));
    if (r && e.k !== "table" && e.k !== "banner" && e.k !== "chart") { r.items.push(e); r.h = Math.max(r.h, e.h); } else R.push({ cy, h: e.h, big: e.k === "table" || e.k === "banner" || e.k === "chart", items: [e] }); });
  R.forEach((r) => r.items.sort((a, b) => a.x - b.x)); return R;
}
function nodeOf(e, W, ids) {
  const t = e.t || e.l || e.p || "";
  switch (e.k) {
    case "heading": return { t: "text", text: t, size: e.h > 30 ? 20 : 16, weight: 700 };
    case "stat": return { t: "stat", label: e.l || "", value: e.t || "" };
    case "text": case "crumb": case "badge": return e.k === "badge" ? { t: "badge", text: t } : { t: "text", text: t, size: 13, muted: e.k === "crumb" };
    case "button": case "link": case "upload": return { t: "button", text: t || (e.ic ? "" : "Button"), icon: e.ic && e.ic.length <= 4 ? e.ic : undefined, variant: e.k === "link" ? "ghost" : e.on ? "primary" : "secondary" };
    case "input": case "search": case "select": case "date": return { t: "input", label: e.l || "", placeholder: e.p || (e.k === "select" && e.o ? e.o.slice(0, 4).join(" / ") : e.t || ""), kind: e.k === "input" ? "text" : e.k };
    case "check": case "radio": return { t: "check", label: t, on: !!e.on };
    case "toggle": return { t: "toggle", label: t, on: !!e.on };
    case "image": case "icon": return e.k === "icon" ? { t: "icon", name: e.ic || "◻", size: 24 } : { t: "image", h: Math.max(24, Math.min(400, Math.round(e.h))), label: t || "Image" };
    case "banner": return { t: "image", h: Math.max(60, Math.min(400, Math.round(e.h * Math.min(1, 1280 / W)))), label: "Banner" + (t ? ": " + t : ""), radius: 8 };
    case "chart": return { t: "chart", kind: "bar", values: [4, 7, 5, 9, 6, 8], label: t || "Chart", h: Math.max(100, Math.min(300, Math.round(e.h))) };
    case "table": return { t: "table", cols: (e.cols || []).slice(0, 24), rows: (e.rows || []).slice(0, 4).map((r) => r.slice(0, 24)) };
    case "pager": return { t: "text", text: t || "‹ 1 2 3 ›", size: 12, muted: true, align: "right" };
    case "list": return { t: "list", items: (e.o || []).slice(0, 12).map((x) => ({ title: x })) };
    case "item": return { t: "list", items: [{ title: e.t || "", sub: e.l || "" }] };
    default: return t ? { t: "text", text: t, size: 13 } : null;
  }
}
function layout(L, W, ids) {   // rows → row/col nodes; consecutive tabs become chips
  const out = [];
  rowsOf(L).forEach((r) => {
    const it = r.items.filter((e) => !["nav", "menu", "header", "tabbar", "card", "section", "dialog"].includes(e.k));
    if (!it.length) return;
    if (it.every((e) => e.k === "tab")) { out.push({ t: "chips", items: it.map((e) => e.t || e.l || "Tab").slice(0, 12), active: Math.max(0, it.findIndex((e) => e.on)) }); return; }
    const N = it.map((e) => e.k === "tab" ? { t: "badge", text: e.t || "Tab" } : nodeOf(e, W, ids)).filter(Boolean);
    if (N.length === 1) out.push(N[0]); else out.push({ t: "row", gap: 8, align: "center", children: N });
  });
  return out;
}
export function capToDoc(set, opt) {
  opt = opt || {};
  const S = set.screens.filter((s) => !opt.only || opt.only.includes(s.id)), web = S.some((s) => s.src === "web" && s.w > 700);
  const ids = S.map((s, i) => slug(s.name, i));
  const screens = S.map((s, i) => {
    const W = s.w, E = s.els, head = E.filter((e) => e.y + e.h <= 72 && e.k !== "table" && e.k !== "banner");
    const side = web ? E.filter((e) => (e.k === "nav" || e.k === "menu") && e.x + e.w < W * 0.3) : [];
    const bottom = !web ? E.filter((e) => (e.k === "tabbar" || ((e.k === "nav" || e.k === "button" || e.k === "tab") && e.y > s.h - 110 && s.h > 500))) : [];
    const fields = E.filter((e) => e.l && ["input", "search", "select", "date", "toggle", "upload"].includes(e.k));
    const stats = E.filter((e) => e.k === "stat" && e.l);
    const isLabel = (e) => e.k === "text" && (fields.some((f) => f.l === e.t && Math.abs(f.y - e.y) < 50 && Math.abs(f.x - e.x) < 260) || stats.some((f) => f.l === e.t && Math.abs(f.y - e.y) < 60 && Math.abs(f.x - e.x) < 120));   // the label is already on its field / key number
    const used = new Set([].concat(head, side, bottom)), main = E.filter((e) => !used.has(e) && !(e.k === "nav" && !web) && !isLabel(e));
    const appNav = !web ? E.filter((e) => e.k === "nav" && !used.has(e)) : [];
    const children = [];
    const title = (head.find((e) => e.k === "heading") || head.find((e) => e.k === "text") || {}).t || s.title || s.name;
    children.push({ t: "nav", title: str(title, 60), back: !web && i > 0, actions: web ? [] : head.filter((e) => e.k === "button" || e.k === "icon").slice(0, 3).map((e) => (e.ic || e.t || "•").slice(0, 8)) });
    if (web && head.length) { const hl = layout(head.filter((e) => e.k !== "heading" && e.k !== "icon" && !(e.k === "text" && e.t === title)), W, ids); if (hl.length) children.push({ t: "row", gap: 10, pad: 6, justify: "end", children: hl.slice(0, 10) }); }
    const body = layout(main, W, ids);
    if (appNav.length) body.unshift({ t: "list", items: appNav.slice(0, 20).map((e) => ({ title: e.t || e.l || "Menu" })) });
    if (web && side.length) {
      children.push({ t: "row", gap: 12, align: "start", children: [
        { t: "col", w: 220, gap: 2, pad: 10, bg: "#FFFFFF", radius: 10, children: side.sort((a, b) => a.y - b.y).slice(0, 40).map((e) => ({ t: "text", text: (e.lv > 1 ? "   ".repeat(e.lv - 1) : "") + (e.t || e.l || ""), size: 13, weight: e.on ? 700 : e.k === "menu" ? 600 : 400, color: e.on ? "#4D5BF9" : undefined })) },
        { t: "col", w: "fill", gap: 10, children: body.length ? body : [{ t: "text", text: "(empty)", muted: true }] }] });
    } else children.push({ t: "col", gap: 10, pad: 12, scroll: true, children: body.length ? body : [{ t: "text", text: "(empty)", muted: true }] });
    if (bottom.length >= 2) children.push({ t: "tabbar", items: bottom.sort((a, b) => a.x - b.x).slice(0, 5).map((e, q) => ({ icon: e.ic && e.ic.length <= 4 ? e.ic : "◻", label: (e.t || e.l || "Tab").slice(0, 16), link: ids[q] && q < ids.length ? undefined : undefined })), active: Math.max(0, bottom.findIndex((e) => e.on)) });
    return { id: ids[i], name: s.name, children };
  });
  const steps = S.length > 1 ? S.map((s, i) => ({ screen: ids[i], title: s.name, action: i < S.length - 1 ? "Go on to " + S[i + 1].name : "End of the journey", why: "" })) : undefined;
  return cleanDoc({ title: set.name, platform: web ? "web" : "mobile", style: opt.style === "hifi" ? "hifi" : "wireframe", theme: { primary: "#4D5BF9", bg: "#F5F6FA", surface: "#FFFFFF", text: "#141833", muted: "#6B7090", radius: 10, font: "Inter" }, screens, steps });
}

// ---------------- the screen inventory: exact facts the BRD / FRD is built on ----------------
export function inventory(s) {
  const by = (k) => s.els.filter((e) => e.k === k), T = (e) => e.t || e.l || e.p || "";
  const menus = s.els.filter((e) => e.k === "nav" || e.k === "menu").map((e) => ({ name: T(e), level: e.lv || 1, active: !!e.on }));
  return {
    id: s.id, name: s.name, app: s.app, src: s.src, url: s.url, crumbs: s.crumbs, size: s.w + "×" + s.h,
    menus, tabs: by("tab").map((e) => ({ name: T(e), active: !!e.on })), crumbs2: by("crumb").map(T),
    headings: by("heading").map(T), filters: s.els.filter((e) => ["input", "search", "select", "date", "check", "radio", "toggle", "upload"].includes(e.k)).map((e) => ({ field: e.l || e.p || e.t || kindName(e.k), type: kindName(e.k), placeholder: e.p || "", options: e.o || [], value: e.k === "select" || e.k === "input" ? e.t || "" : "", on: !!e.on })),
    buttons: s.els.filter((e) => e.k === "button" || e.k === "upload").map((e) => T(e) || e.ic || "(icon)"), links: by("link").map(T),
    tables: by("table").map((e) => ({ columns: e.cols || [], rows: e.n || (e.rows || []).length, sample: (e.rows || []).slice(0, 2) })),
    lists: s.els.filter((e) => e.k === "list").map((e) => ({ items: (e.o || []).slice(0, 15), n: e.n || 0 })),
    stats: by("stat").map((e) => ({ label: e.l || "", value: e.t || "" })), images: s.els.filter((e) => e.k === "image" || e.k === "banner").map((e) => ({ kind: kindName(e.k), alt: T(e), size: e.w + "×" + e.h })),
    charts: by("chart").map(T), pager: by("pager").map(T), dialogs: by("dialog").map(T), bottomTabs: by("tabbar").map(T),
    texts: s.els.filter((e) => e.k === "text").map(T).filter((x) => x.length > 1).slice(0, 60)
  };
}
export function inventoryText(set) { return set.screens.map((s, i) => "SCREEN " + (i + 1) + ": " + JSON.stringify(inventory(s))).join("\n"); }
