// 📨 AI Auto Reply & Scheduler — the phone reads new messages / mails only from the chats, groups, senders and subjects set here
// (SMS, WhatsApp, WhatsApp Business, vChat, Outlook), pops a notification at once, the AI writes a reply from the chat history /
// mail trail, the person edits it and picks a day + exact time, and the phone sends it then (direct reply from the notification,
// else by working the app's screen). The server keeps the settings, the threads, the drafts and the status — the phone sends.
//
// Actions (BI login, Admin app):  vai-rx-cfg · vai-rx-in · vai-rx-list · vai-rx-save · vai-rx-redraft · vai-rx-done · vai-rx-sync · vai-rx-del
// Storage (u = app:key):
//   vrx:cfg:u           { on, allDay, from, to, days, tone, lang, sign, notes, rules:[{ id, app, kind, match, auto, autoTime, note, on }] }
//   vrx:items:u         [ item ]  newest first (300): { id, rule, app, pkg, thread, who, group, email, subject, msg, at, draft, summary, urgency,
//                                   st: new|draft|scheduled|sending|sent|failed|dismissed, sendAt, sentAt, how, err, to, subj, edited }
//   vrx:th:u:<hash>     [ { me, who, text, at } ]  the thread's last 40 messages (incoming + what was sent)
import { createHash, randomBytes } from "node:crypto";
import { stopped, note as agNote } from "./agents-core.mjs";   // 🎛 Control Room: stop button and log

const J = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const s = (v, n) => String(v == null ? "" : v).replace(/[ \t]+/g, " ").trim().slice(0, n || 200);
const IST = 19800000;
const ist = (t) => new Date(t + IST).toISOString().slice(0, 16).replace("T", " ");
const uid = () => Date.now().toString(36) + randomBytes(3).toString("hex");
const hash = (x) => createHash("sha1").update(String(x)).digest("hex").slice(0, 16);
export const RX_APPS = { sms: "📱 SMS / Messages", whatsapp: "🟢 WhatsApp", w4b: "🟢 WhatsApp Business", vchat: "💬 vChat", outlook: "📧 Outlook" };
const KINDS = ["contact", "group", "chat", "any", "sender", "subject"];

function cleanCfg(c, old) {
  c = c || {}; old = old || {};
  const rules = (Array.isArray(c.rules) ? c.rules : old.rules || []).slice(0, 60).map((r) => ({
    id: s(r && r.id, 20) || uid(), app: RX_APPS[r && r.app] ? r.app : "whatsapp", kind: KINDS.indexOf(r && r.kind) >= 0 ? r.kind : "contact",
    match: s(r && r.match, 300), auto: ["none", "time", "after"].indexOf(r && r.auto) >= 0 ? r.auto : "none", autoTime: /^\d{1,2}:\d{2}$/.test(String(r && r.autoTime || "")) ? r.autoTime : "09:00",
    after: Math.max(1, Math.min(1440, +(r && r.after) || 30)), note: s(r && r.note, 400), on: !(r && r.on === false),
  })).filter((r) => r.match || r.kind === "any");
  return { on: c.on != null ? !!c.on : !!old.on, allDay: c.allDay != null ? !!c.allDay : old.allDay !== false, from: Math.max(0, Math.min(1439, +(c.from != null ? c.from : old.from) || 540)), to: Math.max(0, Math.min(1440, +(c.to != null ? c.to : old.to) || 1260)),
    days: (Array.isArray(c.days) ? c.days : old.days || [0, 1, 2, 3, 4, 5, 6]).map(Number).filter((d) => d >= 0 && d <= 6), tone: s(c.tone != null ? c.tone : old.tone || "polite, short, professional", 120),
    lang: ["auto", "en", "hi", "hinglish"].indexOf(c.lang) >= 0 ? c.lang : old.lang || "auto", sign: s(c.sign != null ? c.sign : old.sign || "", 300), notes: s(c.notes != null ? c.notes : old.notes || "", 1500), rules, at: Date.now() };
}
const L = async (store, k) => { const v = await store.get(k); return Array.isArray(v) ? v : []; };
const pubItem = (x) => Object.assign({}, x);

const DRAFT_SYS = `You write the reply that a vivo India employee will send from their own phone. You get WHO wrote, the APP (WhatsApp / vChat / SMS / Outlook mail), the CHAT HISTORY or MAIL TRAIL (oldest first; "ME" = the person), the NEW MESSAGE and the person's style settings.
Return ONLY JSON: {"draft":"the reply text","subject":"mail subject (mails only, keep RE: + the original subject)","summary":"one line: what they want / said","urgency":"high|normal|low","when":"if they asked for a time/deadline, say it briefly, else ''"}
Rules:
- Write AS the person (first person), never as an AI. Match the chat's language: reply in Hindi / Hinglish if they wrote that, else the configured language.
- Chats (WhatsApp, vChat, SMS): short and natural, 1-4 lines, no greeting line unless it's the first message of the day, no signature.
- Outlook mail: proper mail — greeting with their name, clear body in short paragraphs, closing line, then the SIGNATURE if given.
- Answer what was asked. Don't invent facts, numbers, dates, approvals or promises you can't know — put a [square-bracket placeholder] for the person to fill, e.g. [time], [figure].
- If it's only information / thanks, a short acknowledgement is enough. If it needs action, say you'll check and revert, with a placeholder time.
- Follow the person's STYLE and NOTES and the RULE note.`;

async function draftFor(ctx, u, it, cfg, hint) {
  const { store, env, aiFetch, askAI, rec } = ctx;
  const th = await L(store, "vrx:th:" + u + ":" + hash(it.pkg + "|" + it.thread));
  const rule = (cfg.rules || []).find((r) => r.id === it.rule) || {};
  let mem = []; try { mem = (await L(store, "vag:mem:" + u)).slice(0, 25).map((m) => "- " + m.f); } catch (e) { }
  const me = rec || {};
  const context = "ME: " + [me.fullName || me.username, me.designation, me.state, "vivo India"].filter(Boolean).join(" · ") +
    "\nSTYLE: tone " + cfg.tone + " · language " + ({ auto: "same as the chat", en: "English", hi: "Hindi", hinglish: "Hinglish" }[cfg.lang] || "same as the chat") + (cfg.sign ? "\nSIGNATURE (mails): " + cfg.sign : "") + (cfg.notes ? "\nNOTES: " + cfg.notes : "") + (rule.note ? "\nRULE NOTE for this chat: " + rule.note : "") +
    (mem.length ? "\nWHAT I KNOW ABOUT ME:\n" + mem.join("\n") : "") +
    "\nAPP: " + RX_APPS[it.app] + (it.group ? " (group: " + it.thread + ")" : "") + "\nWHO: " + it.who + (it.email ? " <" + it.email + ">" : "") + (it.subject ? "\nMAIL SUBJECT: " + it.subject : "") +
    "\nCHAT HISTORY / MAIL TRAIL:\n" + (th.slice(-30).map((m) => "[" + ist(m.at) + "] " + (m.me ? "ME" : m.who || it.who) + ": " + String(m.text).slice(0, 1500)).join("\n") || "(none)") +
    "\nNEW MESSAGE (" + ist(it.at) + "):\n" + it.msg + (hint ? "\n\nCHANGE REQUEST FROM ME: " + hint + (it.draft ? "\nPREVIOUS DRAFT:\n" + it.draft : "") : "");
  const r = await askAI(env, "Write the reply (JSON).", context, [], aiFetch, { system: DRAFT_SYS, label: "MESSAGE", ctxMax: 30000, maxTokens: 1200, json: true, raw: true, task: hint ? "think" : "fast", budgetMs: 18000, callMs: 16000 });
  if (!r || !r.ok) return null;
  let d = null; try { const x = String(r.text || "").replace(/```(json)?/g, ""); d = JSON.parse(x.slice(x.indexOf("{"), x.lastIndexOf("}") + 1)); } catch (e) { }
  if (!d) d = { draft: String(r.text || "").slice(0, 3000) };
  return { draft: String(d.draft || "").slice(0, 6000), subject: s(d.subject, 200), summary: s(d.summary, 200), urgency: ["high", "normal", "low"].indexOf(d.urgency) >= 0 ? d.urgency : "normal", when: s(d.when, 120) };
}
// the next "HH:MM" (IST) after t; "after" = t + N minutes
function autoAt(rule, t) {
  if (!rule || rule.auto === "none") return 0;
  if (rule.auto === "after") return t + rule.after * 60000;
  const m = String(rule.autoTime).match(/(\d{1,2}):(\d{2})/); const d = new Date(t + IST); d.setUTCHours(+m[1], +m[2], 0, 0); let at = d.getTime() - IST; if (at <= t + 30000) at += 864e5; return at;
}

export async function rxAction(b, ctx) {
  const { store, t, app, key } = ctx, u = app + ":" + key, a = b.action;
  if (app !== "admin") return J(403, { ok: false, error: "Auto Reply is in the Admin app only" });
  const ck = "vrx:cfg:" + u, ik = "vrx:items:" + u;
  if (a === "vai-rx-cfg") {
    if (b.cfg) { const c = cleanCfg(b.cfg, await store.get(ck)); await store.set(ck, c); return J(200, { ok: true, cfg: c }); }
    return J(200, { ok: true, cfg: (await store.get(ck)) || cleanCfg({}), apps: RX_APPS });
  }
  if (a === "vai-rx-in") {   // the phone: a new matching message / mail
    const cfg = (await store.get(ck)) || cleanCfg({}), I = await L(store, ik);
    const it = { id: uid(), rule: s(b.rule, 20), app: RX_APPS[b.app] ? b.app : "whatsapp", pkg: s(b.pkg, 120), thread: s(b.thread, 160), who: s(b.who, 120) || s(b.thread, 120), group: !!b.group, email: s(b.email, 160), phone: s(b.phone, 30), subject: s(b.subject, 300),
      msg: String(b.msg || "").slice(0, 6000), at: +b.at || t, draft: "", summary: "", urgency: "normal", st: "new", sendAt: 0, local: s(b.local, 40) };
    if (!it.msg && !it.subject) return J(400, { ok: false, error: "Empty message" });
    const tk = "vrx:th:" + u + ":" + hash(it.pkg + "|" + it.thread), TH = await L(store, tk);
    (Array.isArray(b.hist) ? b.hist : []).slice(-15).forEach((h) => { const x = { me: !!(h && h.me), who: s(h && h.who, 80), text: String(h && h.text || "").slice(0, 2000), at: +(h && h.at) || 0 }; if (x.text && !TH.some((y) => y.text === x.text && Math.abs((y.at || 0) - x.at) < 120000)) TH.push(x); });
    if (!TH.some((y) => y.text === it.msg && Math.abs((y.at || 0) - it.at) < 120000)) TH.push({ me: false, who: it.group ? s(b.sender, 80) || it.who : it.who, text: it.msg, at: it.at });
    TH.sort((x, y) => (x.at || 0) - (y.at || 0)); await store.set(tk, TH.slice(-40));
    const off = await stopped(store, "reply"), d = off ? null : await draftFor(ctx, u, it, cfg);
    if (d) { Object.assign(it, { draft: d.draft, subj: d.subject || (it.subject ? (/^re:/i.test(it.subject) ? it.subject : "RE: " + it.subject) : ""), summary: d.summary, urgency: d.urgency, when: d.when, st: "draft" }); }
    if (it.app === "outlook") it.to = it.email;
    const rule = (cfg.rules || []).find((r) => r.id === it.rule); const at = d ? autoAt(rule, t) : 0;
    if (at) { it.sendAt = at; it.st = "scheduled"; it.auto = true; }
    I.unshift(it); await store.set(ik, I.slice(0, 300));
    return J(200, { ok: true, item: it, ai: !!d });
  }
  if (a === "vai-rx-list") { const I = await L(store, ik); return J(200, { ok: true, items: I.filter((x) => b.all || x.st !== "dismissed").slice(0, 150), cfg: (await store.get(ck)) || cleanCfg({}), apps: RX_APPS, now: t }); }
  if (a === "vai-rx-thread") { const I = await L(store, ik), it = I.find((x) => x.id === b.id); if (!it) return J(404, { ok: false, error: "Not found" }); return J(200, { ok: true, thread: await L(store, "vrx:th:" + u + ":" + hash(it.pkg + "|" + it.thread)) }); }
  if (a === "vai-rx-save" || a === "vai-rx-del") {
    const I = await L(store, ik), it = I.find((x) => x.id === b.id); if (!it) return J(404, { ok: false, error: "Not found" });
    if (a === "vai-rx-del") { I.splice(I.indexOf(it), 1); await store.set(ik, I); return J(200, { ok: true }); }
    if (it.st === "sent") return J(400, { ok: false, error: "Already sent" });
    if (b.draft != null) { it.draft = String(b.draft).slice(0, 6000); it.edited = true; }
    if (b.to != null) it.to = s(b.to, 200); if (b.subj != null) it.subj = s(b.subj, 300);
    if (b.st === "dismissed") { it.st = "dismissed"; it.sendAt = 0; }
    else if (b.st === "draft") { it.st = "draft"; it.sendAt = 0; }
    else if (b.st === "scheduled") { const at = +b.sendAt || 0; if (!at) return J(400, { ok: false, error: "Pick the day and time" }); if (!it.draft.trim()) return J(400, { ok: false, error: "The message is empty" }); it.sendAt = at; it.st = "scheduled"; it.auto = false; delete it.err; }
    else if (b.st === "sending") { it.st = "sending"; it.sendAt = t; }
    it.upd = t; await store.set(ik, I); return J(200, { ok: true, item: it });
  }
  if (a === "vai-rx-redraft") {
    const I = await L(store, ik), it = I.find((x) => x.id === b.id); if (!it) return J(404, { ok: false, error: "Not found" });
    const d = await draftFor(ctx, u, it, (await store.get(ck)) || cleanCfg({}), s(b.hint, 400) || "write it again, better");
    if (!d) return J(502, { ok: false, error: "The AI is busy — try again in a minute." });
    it.draft = d.draft; if (d.subject) it.subj = d.subject; it.summary = d.summary || it.summary; it.edited = false; if (it.st === "new") it.st = "draft"; it.upd = t;
    await store.set(ik, I); return J(200, { ok: true, item: it });
  }
  if (a === "vai-rx-done") {   // the phone: sent / failed / waiting for unlock
    const I = await L(store, ik), it = I.find((x) => x.id === b.id); if (!it) return J(404, { ok: false, error: "Not found" });
    it.st = ["sent", "failed", "waiting"].indexOf(b.st) >= 0 ? b.st : "failed"; it.how = s(b.how, 40); it.err = s(b.err, 300); if (it.st === "sent") { it.sentAt = +b.at || t; delete it.err; }
    it.upd = t; await store.set(ik, I); await agNote(store, "reply", { u, who: (ctx.rec || {}).fullName || key, st: it.st === "sent" ? "done" : it.st === "failed" ? "fail" : "wait", t: (it.st === "sent" ? "Reply sent to " : it.st === "failed" ? "Reply not sent to " : "Waits for the phone: ") + it.who, d: it.err || it.summary || "", page: "portalbot-ai.html#reply" });
    if (it.st === "sent") { const tk = "vrx:th:" + u + ":" + hash(it.pkg + "|" + it.thread), TH = await L(store, tk); TH.push({ me: true, who: "ME", text: it.draft, at: it.sentAt }); await store.set(tk, TH.slice(-40)); }
    return J(200, { ok: true, item: it });
  }
  if (a === "vai-rx-sync") {   // the phone: settings + every scheduled message (also those set on the web)
    const I = (await stopped(store, "reply")) ? [] : await L(store, ik);   // stopped in the Control Room: nothing is handed to the phone for sending
    return J(200, { ok: true, cfg: (await store.get(ck)) || cleanCfg({}), sched: I.filter((x) => (x.st === "scheduled" || x.st === "sending" || x.st === "waiting") && x.sendAt > t - 6 * 3600000).map((x) => ({ id: x.id, at: x.sendAt, text: x.draft, app: x.app, pkg: x.pkg, thread: x.thread, who: x.who, group: x.group, to: x.to || x.email, subj: x.subj, phone: x.phone, local: x.local, st: x.st })), now: t });
  }
  return J(400, { ok: false, error: "Unknown action" });
}
