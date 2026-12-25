// ⏱ AI Watch — the hours set in BI (e.g. 12:00–16:00). During those hours the Admin app logs the notifications of the watched
// apps (vChat, Outlook, WhatsApp, Gmail, Teams…, also while they are closed) and the screens opened in them (✨ bubble), and the
// vivo BI helper on the computer re-reads the saved vWork pages every N minutes. The AI turns that into the day's action plan,
// pending items and ready reply drafts; the phone pops a notification for whatever needs the person. Nothing is ever sent for them.
//   vaiw:cfg:<app>:<key>          { me, from, to, days, every, apps[], web }
//   vaiw:d:<app>:<key>:<day>      { day, items[], tasks[], notes[], final }
//   vaiw:days:<app>:<key>         ["YYYY-MM-DD", …] newest first, last 30
import { stopped, note as agNote } from "./agents-core.mjs";   // 🎛 Control Room: stop button and log
const J = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const s = (v, n) => String(v == null ? "" : v).replace(/[ \t]+/g, " ").trim().slice(0, n);
const istDay = (t) => new Date(t + 19800000).toISOString().slice(0, 10);
const hm = (t) => new Date(t + 19800000).toISOString().slice(11, 16);
const MAX_ITEMS = 1500, KEEP_DAYS = 30;

const PUSH_SYS = `You are the personal work assistant of a vivo India HO Business Innovation (BI) manager. You get NEW lines read from his phone during his "AI Watch" hours: notifications and screens of vChat (vivo's chat app), Outlook mails, WhatsApp, Gmail, Teams, and vWork (vivo's DMS) pages. You also get the OPEN TASKS already on his list.
Find every message or mail that needs HIM: a question or request to him, an approval, a deadline, a meeting, an escalation, a data / report request, a complaint, something addressed to his name, team or role. Skip promotions, OTPs, system noise, group chatter not about him, and his own sent messages.
Reply ONLY with JSON: {"tasks":[{"ref":[line numbers],"app":"vChat|Outlook|WhatsApp|…","from":"person or group","subject":"short subject (mail subject or topic)","need":"reply|action|fyi","prio":"high|med|low","due":"time / date if stated, else empty","why":"one line: what they want","action":"what he should do, one line","draft":"ready reply in his voice — short, polite, professional, same language as the sender (Hindi / Hinglish / English); for mails a proper mail body with greeting and sign-off without a name; empty for fyi"}],"note":"2–3 lines: what happened in these lines"}
If a NEW line continues an OPEN TASK (same person / subject), return it again with the same from + subject and an updated draft. high = boss / management / customer escalation / deadline today / money or compliance risk. Never invent facts or numbers that are not in the lines; where data is needed write [add figure].`;

const CLOSE_SYS = `You are the personal work assistant of a vivo India HO BI manager. Write the END-OF-WATCH REPORT for the hours that just ended, from the log of everything read (with times) and the task list.
Markdown, crisp, management style:
**Headline** — one line.
### ⏰ Timeline — what came in and when (group by hour; app · from · one line).
### ✅ Action plan — numbered, most urgent first: what to do, for whom, by when.
### ⏳ Pending replies — table: App | From | Subject | Waiting since | Priority.
### 📊 Numbers — messages / mails read per app, how many need a reply, how many high priority.
### 💡 Watch-outs — risks, escalations, repeated follow-ups.
Use only what is in the log. Same language mix as the messages.`;

function cleanItem(x, t) {
  const kind = ["notif", "screen", "web"].includes(x && x.kind) ? x.kind : "notif";
  return { id: s(x && x.id, 40) || Math.random().toString(36).slice(2, 12), t: Math.min(t, +(x && x.t) || t), app: s(x && x.app, 40) || s(x && x.pkg, 60), pkg: s(x && x.pkg, 80), kind, who: s(x && x.who, 120), title: s(x && x.title, 200), text: String((x && x.text) || "").replace(/\r/g, "").slice(0, kind === "screen" ? 3500 : 2000) };
}
function parseJson(t) { try { const m = String(t).match(/\{[\s\S]*\}/); return m ? JSON.parse(m[0]) : null; } catch (e) { return null; } }
const tkey = (x) => (s(x.app, 30) + "|" + s(x.from, 80) + "|" + s(x.subject, 120)).toLowerCase();

export async function watchAction(b, ctx, who) {
  const { store, t, env, askAI, aiFetch, app, key } = ctx;
  if (app !== "admin") return J(403, { ok: false, error: "AI Watch is in the Admin app only" });
  const ck = `vaiw:cfg:${app}:${key}`, dk = (d) => `vaiw:d:${app}:${key}:${d}`, lk = `vaiw:days:${app}:${key}`;
  const dayOf = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) ? String(v) : istDay(t));
  const getDay = async (d) => (await store.get(dk(d))) || { day: d, items: [], tasks: [], notes: [], final: null };
  const putDay = async (doc) => {
    await store.set(dk(doc.day), doc);
    const L = (await store.get(lk)) || [];
    if (L[0] !== doc.day) { const N = [doc.day].concat(L.filter((x) => x !== doc.day)).sort().reverse(); for (const old of N.splice(KEEP_DAYS)) { try { await store.delete(dk(old)); } catch (e) { } } await store.set(lk, N); }
  };

  if (b.action === "vai-watch-cfg") {
    if (b.cfg && typeof b.cfg === "object") {
      const c = b.cfg, cfg = { me: s(c.me, 300), from: Math.max(0, Math.min(1439, +c.from || 0)), to: Math.max(0, Math.min(1440, +c.to || 0)), days: (Array.isArray(c.days) ? c.days : []).map(Number).filter((d) => d >= 0 && d <= 6),
        every: Math.max(15, Math.min(240, +c.every || 30)), apps: (Array.isArray(c.apps) ? c.apps : []).slice(0, 40).map((x) => s(x, 80)), web: !!c.web, on: !!c.on, at: t };
      await store.set(ck, cfg);
      return J(200, { ok: true, cfg });
    }
    return J(200, { ok: true, cfg: (await store.get(ck)) || null });
  }

  if (b.action === "vai-watch-push") {
    if (await stopped(store, "watch")) return J(200, { ok: true, n: 0, alerts: [], off: true });
    const day = dayOf(b.day), doc = await getDay(day), have = new Set(doc.items.map((x) => x.id));
    const fresh = (Array.isArray(b.items) ? b.items : []).slice(0, 120).map((x) => cleanItem(x, t)).filter((x) => !have.has(x.id) && (x.text || x.title));
    if (!fresh.length) return J(200, { ok: true, n: 0, alerts: [] });
    doc.items = doc.items.concat(fresh).slice(-MAX_ITEMS);
    let alerts = [], ai = false;
    if (askAI) {
      const cfg = (await store.get(ck)) || {}, me = s(b.me || cfg.me, 300);
      const open = doc.tasks.filter((x) => x.st !== "done").slice(-40).map((x) => `- [${x.app}] ${x.from} · ${x.subject} (${x.need}, ${x.prio})`).join("\n");
      const lines = fresh.map((x, i) => `#${i + 1} ${hm(x.t)} [${x.app}${x.kind === "screen" ? " screen" : x.kind === "web" ? " web" : ""}] ${x.who ? x.who + " — " : ""}${x.title}\n${x.text.slice(0, x.kind === "screen" ? 1800 : 1200)}`).join("\n\n");
      const r = await askAI(env, "Which of the NEW lines need me? Give tasks with reply drafts as JSON.", `ME (names / role the messages may use): ${me || "(not set)"}\n\nOPEN TASKS:\n${open || "(none)"}\n\nNEW LINES:\n${lines}`, [], aiFetch, { system: PUSH_SYS, label: "AI WATCH", ctxMax: 30000, maxTokens: 2600, task: "fast", json: true, raw: true, budgetMs: 24000, callMs: 21000 });
      const j = r && r.ok ? parseJson(r.text) : null;
      if (j) {
        ai = true;
        (Array.isArray(j.tasks) ? j.tasks : []).slice(0, 30).forEach((x) => {
          const refs = (Array.isArray(x.ref) ? x.ref : [x.ref]).map((n) => fresh[(+n || 0) - 1]).filter(Boolean);
          const tk = { app: s(x.app, 30) || (refs[0] && refs[0].app) || "", from: s(x.from, 80), subject: s(x.subject, 120), need: ["reply", "action", "fyi"].includes(x.need) ? x.need : "action", prio: ["high", "med", "low"].includes(x.prio) ? x.prio : "med", due: s(x.due, 60), why: s(x.why, 300), action: s(x.action, 300), draft: String(x.draft || "").slice(0, 3000), pkg: (refs[0] && refs[0].pkg) || "", src: refs.map((y) => y.id).slice(0, 8), seen: refs[0] ? refs[0].t : t };
          if (!tk.from && !tk.subject) return;
          const old = doc.tasks.find((y) => y.st !== "done" && tkey(y) === tkey(tk));
          if (old) { Object.assign(old, { prio: tk.prio, need: tk.need, due: tk.due || old.due, why: tk.why || old.why, action: tk.action || old.action, draft: tk.draft || old.draft, src: (old.src || []).concat(tk.src).slice(-12), upd: t }); if (tk.prio !== "low" && tk.need !== "fyi") alerts.push(old); }
          else { tk.id = "w" + t.toString(36) + Math.random().toString(36).slice(2, 6); tk.at = t; tk.st = "open"; doc.tasks.push(tk); if (tk.prio !== "low" && tk.need !== "fyi") alerts.push(tk); }
        });
        doc.tasks = doc.tasks.slice(-300);
        if (j.note) doc.notes.push({ at: t, n: fresh.length, text: s(j.note, 600) });
        doc.notes = doc.notes.slice(-80);
      }
    }
    await putDay(doc); if (alerts.length) await agNote(store, "watch", { u: app + ":" + key, who: (ctx.rec || {}).fullName || key, st: "done", t: alerts.length + " task" + (alerts.length > 1 ? "s" : "") + " found", d: alerts.slice(0, 3).map((x) => x.from + ": " + x.subject).join("; "), n: alerts.length, page: "portalbot-ai.html#watch" });
    return J(200, { ok: true, n: fresh.length, ai, alerts: alerts.slice(0, 8).map((x) => ({ id: x.id, title: (x.prio === "high" ? "🔴 " : "🟠 ") + (x.need === "reply" ? "Reply to " : "Action · ") + (x.from || x.app) + (x.app ? " (" + x.app + ")" : ""), text: (x.subject ? x.subject + " — " : "") + (x.why || x.action || "") + (x.draft ? "\nDraft ready — tap to copy / send." : "") })) });
  }

  if (b.action === "vai-watch-get") {
    const day = dayOf(b.day), doc = await getDay(day), cfg = (await store.get(ck)) || null, days = (await store.get(lk)) || [];
    // 🌐 the helper's interval reads of vWork pages (kept in ✨ History) inside the hours of that day
    let web = [];
    try {
      const H = (await store.get(`vai:h:${app}:${key}`)) || [];
      web = H.filter((x) => istDay(x.at) === day).slice(0, 60).map((x) => ({ id: x.id, t: x.at, app: "vWork (web)", kind: "web", title: s(x.title, 160), text: s(x.a, 600) }));
      if (cfg && cfg.from != null) web = web.filter((x) => { const m = (Math.floor((x.t + 19800000) / 60000)) % 1440; return cfg.from <= cfg.to ? m >= cfg.from && m < cfg.to + 15 : m >= cfg.from || m < cfg.to + 15; });
    } catch (e) { }
    const items = doc.items.map((x) => Object.assign({}, x, { text: x.text.slice(0, 900) })).concat(web).sort((p, q) => q.t - p.t);
    return J(200, { ok: true, day, days, cfg, items, tasks: doc.tasks.slice().reverse(), notes: doc.notes.slice().reverse(), final: doc.final });
  }

  if (b.action === "vai-watch-task") {
    const day = dayOf(b.day), doc = await getDay(day), x = doc.tasks.find((y) => y.id === s(b.id, 30));
    if (!x) return J(404, { ok: false, error: "Not found" });
    if (b.st === "done" || b.st === "open") x.st = b.st;
    if (typeof b.draft === "string") x.draft = b.draft.slice(0, 3000);
    await putDay(doc);
    return J(200, { ok: true, task: x });
  }

  if (b.action === "vai-watch-redraft") {   // ✍️ rewrite one draft: shorter / more formal / Hindi / your own instruction
    if (!askAI) return J(500, { ok: false, error: "AI not available" });
    const day = dayOf(b.day), doc = await getDay(day), x = doc.tasks.find((y) => y.id === s(b.id, 30));
    if (!x) return J(404, { ok: false, error: "Not found" });
    const src = doc.items.filter((y) => (x.src || []).includes(y.id)).map((y) => `${hm(y.t)} [${y.app}] ${y.who} ${y.title}\n${y.text.slice(0, 1500)}`).join("\n\n");
    const r = await askAI(env, `Rewrite the reply draft. Instruction: ${s(b.how, 300) || "make it clear and professional"}. Reply with the new draft text only.`, `MESSAGE(S):\n${src}\n\nTASK: ${x.from} · ${x.subject} — ${x.why}\nCURRENT DRAFT:\n${x.draft}`, [], aiFetch, { system: "You write short, polite, professional replies for a vivo India HO manager, in the sender's language. Output only the reply text.", label: "REPLY", ctxMax: 12000, maxTokens: 900, task: "fast", budgetMs: 20000, callMs: 18000 });
    if (!r || !r.ok) return J(502, { ok: false, error: "The AI is busy — try again in a minute." });
    x.draft = String(r.text).slice(0, 3000); await putDay(doc);
    return J(200, { ok: true, task: x });
  }

  if (b.action === "vai-watch-close") {   // the hours ended (or "Summary now"): the day's report
    if (!askAI) return J(500, { ok: false, error: "AI not available" });
    const day = dayOf(b.day), doc = await getDay(day);
    if (!doc.items.length && !doc.tasks.length) return J(200, { ok: true, headline: "Nothing was read during the hours.", final: null });
    const byApp = {}; doc.items.forEach((x) => { byApp[x.app] = (byApp[x.app] || 0) + 1; });
    const log = doc.items.slice(-260).map((x) => `${hm(x.t)} [${x.app}${x.kind === "screen" ? " screen" : ""}] ${x.who ? x.who + " — " : ""}${x.title} :: ${x.text.replace(/\n+/g, " / ").slice(0, 260)}`).join("\n");
    const tasks = doc.tasks.map((x) => `- ${x.st === "done" ? "[done] " : ""}[${x.app}] ${x.from} · ${x.subject} · ${x.need}/${x.prio}${x.due ? " · due " + x.due : ""} · since ${hm(x.at)} — ${x.action}`).join("\n");
    const r = await askAI(env, "Write the end-of-watch report.", `DAY: ${day}\nREAD PER APP: ${JSON.stringify(byApp)}\n\nTASKS:\n${tasks || "(none)"}\n\nLOG (time · app · from · text):\n${log}\n\nBATCH NOTES:\n${doc.notes.map((n) => hm(n.at) + " " + n.text).join("\n")}`, [], aiFetch, { system: CLOSE_SYS, label: "AI WATCH LOG", ctxMax: 38000, maxTokens: 2400, task: "think", budgetMs: 25000, callMs: 23000 });
    if (!r || !r.ok) return J(502, { ok: false, error: "The AI is busy — try again in a minute." });
    doc.final = { at: t, text: String(r.text).slice(0, 14000) };
    await putDay(doc);
    const open = doc.tasks.filter((x) => x.st !== "done" && x.need !== "fyi");
    return J(200, { ok: true, final: doc.final, headline: doc.items.length + " messages / screens read · " + open.length + " need you (" + open.filter((x) => x.prio === "high").length + " high)" });
  }
  return J(400, { ok: false, error: "Unknown action" });
}
