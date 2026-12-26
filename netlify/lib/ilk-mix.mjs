// 🔗 Info links — puts the details of one person into a page with personal links: {{Name}}, {{Store}}, {{Offer|your offer}} …
// The server uses it for the visitor's page and the messages; tools/pages/build.py copies the same functions into infolinks.html for the preview.
// Plain functions only, no imports.
// questions and columns nobody may ask or upload: secrets, ID and bank data
export const BAD = /pass\s?word|passwd|pass\s?code|\b(m?pin|atm\s?pin|upi\s?pin)\b(?!\s*code)|\botp\b|one[- ]?time|\bcvv\b|\bcvc\b|card\s*(no|num)|(credit|debit)\s*card|aadh?aa?r|\buid(ai)?\b|\bpan\b|bank\s*(a\/?c|acc|det)|account\s*(no|num)|\bifsc\b|biometric|finger\s?print|पासवर्ड|आधार|ओटीपी|बैंक\s*खाता/i;
export const PH = /\{\{\s*([^{}|]{1,60}?)\s*(?:\|([^{}]*))?\}\}/g;
export function phKey(s) { return String(s == null ? "" : s).toLowerCase().replace(/[\s_]+/g, " ").trim(); }
export function urlOk(u) { u = String(u || "").trim().slice(0, 800); return /^(https?:\/\/[^\s"'<>]+|tel:\+?[\d-]{5,20}|mailto:[^\s"'<>]+|upi:\/\/[^\s"'<>]+)$/i.test(u) ? u : /^[\w-]+(\.[\w-]+)+([/?#][^\s"'<>]*)?$/.test(u) ? "https://" + u : /^\+?\d[\d\s-]{8,16}$/.test(u) ? "tel:" + u.replace(/[\s-]/g, "") : ""; }
// { n name, e email, m mobile, d { column: value } } → { "name": …, "first name": …, "store": … }
export function personData(P) {
  const D = {}, d = (P && P.d) || {}, n = String((P && P.n) || "").trim(); D.name = n; D["first name"] = (n.replace(/^(mr|mrs|ms|miss|dr|shri|smt|m\/s)\.?\s+/i, "").split(/\s+/)[0] || n).replace(/^[A-Z]{3,}$/, (x) => x[0] + x.slice(1).toLowerCase()); D.email = (P && P.e) || ""; D.mobile = (P && P.m) || "";
  Object.keys(d).forEach((k) => { D[phKey(k)] = d[k]; }); return D;
}
// {{Column}} → the value (a text of the list may itself hold {{Name}}); {{Column|other words}} → these words when the value is empty. flat = no new lines and no | (tables, lists of answers, one-line texts)
export function fillText(s, D, flat) {
  if (!/\{\{/.test(String(s || ""))) return s || ""; let gap = 0;
  const val = (k, alt) => { const v = D[phKey(k)]; return v == null || String(v).trim() === "" ? String(alt || "").trim() : String(v).trim(); };
  const r = String(s).replace(PH, (m, k, alt) => { const v = val(k, alt).replace(PH, (m2, k2, alt2) => val(k2, alt2).replace(/[{}]/g, "")); if (!v) gap = 1; return flat ? v.replace(/\s*[\r\n\t|]+\s*/g, " ") : v; });
  return gap ? r.replace(/[ \t]{2,}/g, " ").replace(/ +([,.;:!?])/g, "$1").replace(/^[ \t,]+/gm, "") : r;
}
// names of all details that a page uses
export function phUsed(o) {
  const L = [], add = (s) => { String(s || "").replace(PH, (m, k) => { if (L.indexOf(k) < 0) L.push(k); return m; }); }; add(o.t); add(o.sub); add(o.ty);
  (o.bl || []).forEach((b) => { Object.keys(b).forEach((k) => { if (typeof b[k] === "string") add(b[k]); }); (Array.isArray(b.o) ? b.o : []).forEach(add); (Array.isArray(b.q) ? b.q : []).forEach((q) => add(q && q.l)); }); return L;
}
// a longer text of one person with simple signs: "- point", "1. step", "# heading", "> note", empty line = new paragraph
export function mdBlocks(x) {
  const out = []; let p = [], l = null;
  const endP = () => { const s = p.join("\n").trim(); if (s) out.push({ t: "p", x: s }); p = []; };
  const endL = () => { if (l) { if (l.s === "num" && l.x.length < 2) p.push(l.r[0]); else out.push({ t: "list", s: l.s, x: l.x.join("\n") }); } l = null; };
  String(x || "").replace(/\r/g, "").split("\n").forEach((r) => {
    const s = r.trim(); let m = /^[-•*–]\s+(.+)$/.exec(s) || /^\d{1,2}[.)]\s+(.+)$/.exec(s);
    if (m) { const k = /^\d/.test(s) ? "num" : "dot"; if (l && l.s !== k) endL(); if (!l) { endP(); l = { s: k, x: [], r: [] }; } l.x.push(m[1]); l.r.push(s); return; }
    endL(); m = /^(#{1,3})\s+(.+)$/.exec(s); if (m) { endP(); out.push({ t: "h", s: m[1].length > 1 ? 2 : 1, x: m[2] }); return; }
    m = /^>\s*(.+)$/.exec(s); if (m) { endP(); out.push({ t: "note", s: "info", x: m[1] }); return; }
    if (!s) return endP(); p.push(s);
  });
  endL(); endP(); return out;
}
const MDL = /^\s*([-•*–]\s|\d{1,2}[.)]\s|#{1,3}\s|>)/m;
// the page as one person sees it. Parts that stay empty for this person go away. Answer parts keep their number of the template in n0.
export function mixPage(o, D) {
  const bl = [], has = (s) => /\{\{/.test(String(s || ""));
  (o.bl || []).forEach((b, i) => {
    const c = Object.assign({}, b), lines = b.t === "p" || b.t === "note" || b.t === "list";
    Object.keys(c).forEach((k) => { if (k !== "t" && typeof c[k] === "string") c[k] = fillText(c[k], D, !(lines && k === "x")); });
    if (Array.isArray(b.o)) c.o = b.o.map((x) => fillText(x, D, 1)).filter(Boolean);
    if (Array.isArray(b.q)) c.q = b.q.map((q) => Object.assign({}, q, { l: fillText(q.l, D, 1) }));
    if ((b.t === "btn" || b.t === "vid") && has(b.u)) { c.u = urlOk(c.u); if (!c.u) return; }
    if (["h", "p", "note", "list", "tbl", "qa"].indexOf(b.t) >= 0 && has(b.x) && !String(c.x).trim()) return;
    if (b.t === "addr" && has(b.x + b.a) && !c.x && !c.a) return;
    if (b.t === "ok" || b.t === "rsvp" || b.t === "form") c.n0 = i;
    if (b.t === "p" && has(b.x) && MDL.test(c.x)) { mdBlocks(c.x).forEach((x) => bl.push(x)); return; }
    bl.push(c);
  });
  return Object.assign({}, o, { t: fillText(o.t, D, 1), sub: fillText(o.sub, D, 1), ty: fillText(o.ty, D), bl });
}
