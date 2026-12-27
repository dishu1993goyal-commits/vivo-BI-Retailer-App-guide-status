// 🤖 BI Agent — one AI agent for the web (✨ vWork AI → 🤖 Agent) and the phone bubble. It plans, uses tools, remembers and follows up.
// Each call = one planning step of the AI (or a few quick ones): server tools run here at once, phone / browser actions go back to the
// page (open an app, work a screen, call, WhatsApp, e-mail, alarm, calendar…) which runs them and calls again with what happened.
//
// Actions (BI login):  vai-agent { msg, round, steps, history, screen, phone, apps, web }   → { say, steps, client, cards, files, reply, done }
//                      vai-ag-get · vai-ag-mem · vai-ag-task · vai-ag-note · vai-ag-skill · vai-ag-job · vai-ag-chat
// Storage (u = app:key):
//   vag:mem:u   [{ id, f, at }]                               what the agent remembers about the person (200)
//   vag:task:u  [{ id, title, note, due, rep, done, at, sent }] to-dos and reminders (300)
//   vag:note:u  [{ id, title, text, at }]                     notes (300)
//   vag:skill:u [{ id, name, steps, at }]                     saved skills = named instructions the agent follows (50)
//   vag:job:u   [{ id, name, prompt, hour, min, days, on, lastDay, at }]   agent jobs that run on a schedule (20)
//   vag:chat:u  [{ q, a, at }]                                the running conversation, the same on web and phone (30)
import { randomBytes } from "node:crypto";
import { xlsxFile, docxFile, pdfFile } from "./vai-files.mjs";
import { stopped, note as agNote } from "./agents-core.mjs";   // 🎛 Control Room: stop button and log

const J = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const s = (v, n) => String(v == null ? "" : v).replace(/[ \t]+/g, " ").trim().slice(0, n || 200);
const IST = 19800000;
const istDay = (t) => new Date(t + IST).toISOString().slice(0, 10);
const istNow = (t) => { const d = new Date(t + IST); return d.toISOString().slice(0, 16).replace("T", " ") + " IST (" + ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][d.getUTCDay()] + ")"; };
const uid = () => Date.now().toString(36) + randomBytes(2).toString("hex");
const DAILY = 200;
export const parseDue = (v) => { const m = String(v || "").match(/(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})/); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) - IST : 0; };
const showDue = (t) => t ? new Date(t + IST).toISOString().slice(0, 16).replace("T", " ") : "";
function nextDue(t, rep) {
  const d = new Date(t + IST);
  if (rep === "daily") d.setUTCDate(d.getUTCDate() + 1);
  else if (rep === "weekly") d.setUTCDate(d.getUTCDate() + 7);
  else if (rep === "monthly") d.setUTCMonth(d.getUTCMonth() + 1);
  else if (rep === "weekdays") { do { d.setUTCDate(d.getUTCDate() + 1); } while (d.getUTCDay() === 0); }   // Mon–Sat (vivo works Saturdays)
  else return 0;
  return d.getTime() - IST;
}
const L = async (store, k) => { const v = await store.get(k); return Array.isArray(v) ? v : []; };

// ---------------------------------------------------------------- the tools
export const AGENT_TOOLS = [
  // server
  ["remember", "{text}", "save a lasting fact / preference about the person (who their manager is, how they like reports, their states…)"],
  ["forget", "{text}", "delete remembered facts that match"],
  ["task_add", "{title, due:'YYYY-MM-DD HH:MM' IST or '', repeat:'none|daily|weekdays|weekly|monthly', note}", "a to-do or reminder; with due it notifies the phone at that time"],
  ["task_list", "{}", "open to-dos and reminders"],
  ["task_done", "{id}", "mark a to-do done (repeating ones move to the next time)"],
  ["task_del", "{id}", "delete a to-do"],
  ["note_save", "{title, text}", "save a note (meeting points, numbers, ideas)"],
  ["note_find", "{q}", "search saved notes"],
  ["web_search", "{q}", "search the internet (news, prices, competitors, rules, any public fact)"],
  ["web_read", "{url}", "read a web page"],
  ["ask_bi", "{q}", "answer from the person's saved vWork reports (any day), earlier AI answers and the BI tools — numbers worked out exactly"],
  ["history_search", "{q}", "search everything the AI read before (vWork pages, vChat / WhatsApp / Outlook screens) and earlier answers"],
  ["watch_day", "{day:'YYYY-MM-DD' or ''}", "AI Watch record of a day: messages, mails, screens read, tasks found, summary"],
  ["calc", "{expr}", "exact maths, e.g. (1250*0.18)+40 or round(sqrt(2),3)"],
  ["make_file", "{fmt:'xlsx|docx|pdf|csv', title, text, head:[..], rows:[[..]]}", "make a file to download (Excel table, Word / PDF report)"],
  ["bi_tools", "{q}", "find BI app tools / pages by what they do"],
  ["flows", "{}", "list the person's saved workflows (🌅 Morning Autopilot…)"],
  ["flow_run", "{name}", "run a saved workflow now (result in 📬 Inbox)"],
  ["job_add", "{name, prompt, time:'HH:MM', days:[0-6] (0=Sun)}", "make the agent do something by itself on a schedule (e.g. every weekday 9:30 search news on X and send me 5 lines); result comes as a notification + 📬 Inbox"],
  ["job_list", "{}", "list scheduled agent jobs"],
  ["job_del", "{id}", "delete a scheduled agent job"],
  ["skill_save", "{name, steps}", "save a skill: named step-by-step instructions you can repeat later when the person says its name"],
  ["skill_del", "{name}", "delete a skill"],
  ["draft", "{kind:'email|vchat|whatsapp|sms|outlook', to, subject, text}", "show a ready message card (copy / send buttons)"],
  // 🔄 Data Agent: pull fresh data from vWork, look at raw rows, push rows into vWork / vivo portals (../lib/data-agent.mjs)
  ["vwork_reports", "{}", "the person's saved vWork reports (name, when last read, rows) — the reports the agent can pull"],
  ["vwork_pull", "{reports:['saved report name', …] or ['all'], q:'question to answer when the data is in (optional)'}", "PULL fresh data: read saved vWork reports AGAIN NOW (Chrome with the vivo BI helper or the BI Admin app reads them in vWork with the person's own login; nothing in vWork changes). Takes a few minutes; with q the answer comes as a notification + 📬 Inbox"],
  ["vwork_pull_status", "{}", "where the latest fresh reads stand (waiting / arrived / failed)"],
  ["vwork_data", "{report, day:'YYYY-MM-DD' or 'latest', cols:[…], filter:{column:value}, limit}", "raw rows of a saved report's snapshot: columns, row count, first rows — to look at the data, check columns or feed portal_push"],
  ["inventory", "{state, model, store, by:'state|model|area|channel|store|day', limit}", "HO: stock and sales of phones (in stock, sold, sold in 7 / 30 days, over 60 days without movement, activated, sold but not activated) from the 📦 inventory reports of vWork that were read in the BI app: the newest one of every state company. Use it for every question about stock, sell-out, slow models or stores. To get a fresh one: open_tool portalbot-inventory.html"],
  ["people", "{kind:'per|usr', state}", "HO: counted figures of vWork's personnel list (people on duty, resigned, activated, joined / left in 30 days, by state company, function marker and post) and user list (enabled, disabled, user types) from the 👥 Personnel & user reports read in the BI app. No names or phone numbers. Use it for questions about field force, VBAs, VBMs, resignations, joining or vWork logins. To get a fresh one: open_tool portalbot-personnel.html"],
  ["portal_tasks", "{}", "HO: recorded portal tasks (🤖 Portal task recorder) and the Excel columns each needs"],
  ["portal_push", "{task, rows:[{column:value}], report:'saved report name', day, map:{taskColumn:'report column'}, filter:{reportColumn:value}}", "HO: PUSH data into vWork / a vivo portal — prepares a run of a recorded task with these rows (typed rows, or rows from a saved report snapshot with a column map). It does NOT run: the person checks the rows, tests one row and presses Run on their device"],
  // phone / browser
  ["open_app", "{app}", "PHONE: open an installed app by name (vChat, WhatsApp, Outlook, vWork…)"],
  ["screen", "{cmd, app}", "PHONE: operate an app's screen like a person (tap, type, scroll, read) to do cmd; app = which app to open first (optional). Takes over the screen."],
  ["open_url", "{url}", "open a web link"],
  ["open_tool", "{page}", "open a BI app tool page (from bi_tools)"],
  ["call", "{number}", "PHONE: open the dialer with this number"],
  ["sms", "{number, text}", "PHONE: open an SMS ready to send"],
  ["whatsapp", "{number, text}", "open WhatsApp with the message ready (number with country code, or '' to pick a chat)"],
  ["email", "{to, subject, text}", "open the mail app (Outlook) with the mail ready"],
  ["share", "{text}", "share text to any app"],
  ["alarm", "{time:'HH:MM', label}", "PHONE: set an alarm"],
  ["timer", "{minutes, label}", "PHONE: start a timer"],
  ["calendar", "{title, start:'YYYY-MM-DD HH:MM', end, place, note}", "PHONE: add a calendar event"],
  ["copy", "{text}", "copy text to the clipboard"],
];
const CLIENT = new Set(["open_app", "screen", "open_url", "open_tool", "call", "sms", "whatsapp", "email", "share", "alarm", "timer", "calendar", "copy"]);
const PHONE_ONLY = new Set(["open_app", "screen", "call", "sms", "alarm", "timer", "calendar"]);

const SYS = `You are "BI Agent", a capable personal AI agent for a vivo India employee (BI / sales operations). You get work done, not just talk:
you plan, use TOOLS, check results and finish the job. You work in the BI app (web portal and Android phone with a screen-reading bubble).
vivo context: vWork = vivo's DMS (reports, orders, IMEI, EMI, incentives); vChat = vivo's chat + Workplace app; Outlook = mail; 24 state companies.

Return ONLY JSON: {"say":"one short line of what you are doing (shown while working)","tools":[{"t":"tool name", …args}],"reply":"final answer in markdown when done","done":true|false}
RULES
- Think about the GOAL. Use as many rounds as needed (you see the results in STEPS and get called again). Up to 4 tools per round.
- Prefer doing over explaining. When the person asks for an action you have a tool for, call it. Combine tools: e.g. web_search → make_file; ask_bi → draft → whatsapp.
- Server tools (remember, task_*, note_*, web_*, ask_bi, history_search, watch_day, calc, make_file, bi_tools, flows, flow_run, job_*, skill_*, draft) give results in the next round.
- Phone / browser tools (open_app, screen, open_url, open_tool, call, sms, whatsapp, email, share, alarm, timer, calendar, copy) are done by the device. Use PHONE-only tools only when WHERE says phone.
  If you return such a tool, also set done=true and say in reply what will happen (the device does it after you answer), unless you need its result.
- "screen" is for working inside an app on the phone (e.g. open vChat → Reports → read the EMI report). Give a precise cmd.
- When the person tells you a lasting fact or preference ("my manager is …", "I handle Odisha"), call remember. Use MEMORY when it helps.
- Times are IST. "tomorrow 10" → the date of tomorrow 10:00. Reminders: task_add with due. Something the agent should do by itself regularly: job_add.
- When the person says a skill name or "do my <skill>", follow that SKILL's steps with tools.
- Numbers: never guess — use ask_bi / calc / web_search. Say where facts came from (web links, report names).
- vWork data: ask_bi / vwork_data work on saved snapshots — say the snapshot date. When the person wants today's / fresh / live numbers and the
  latest snapshot is older, call vwork_pull (with q = their question) and tell them it arrives in a few minutes. A report that isn't saved: tell them
  to open it once in vWork, press Query and tap ✨ → ⭐ Save for Autopilot. Agile BI and vChat have no data API: Agile BI SQL is pasted by the person (🧩 Agile BI SQL tool); vChat is read by AI Watch on the phone.
- Putting data INTO vWork / a portal: use portal_push (it only prepares the run). Never say data was entered or saved in vWork — the person runs it.
- Never ask for or type passwords, OTPs, PINs, card / bank / Aadhaar / PAN numbers. Sending money, deleting, approving: only when clearly asked, and the person confirms on the device.
- reply: short, clear, in the person's language (Hindi if they write Hindi / Hinglish). Use bullet points and small tables where useful. No JSON in reply.
- If something failed, try another way once, then explain what the person can do.
TOOLS:
` + AGENT_TOOLS.map((x) => "- " + x[0] + " " + x[1] + " — " + x[2]).join("\n");

// ---------------------------------------------------------------- web search / read
async function geminiSearch(env, q, f) {
  const g = env && env.__AIR && env.__AIR.prov && env.__AIR.prov.gemini; const key = g && g.on !== false && g.keys && g.keys[0];
  if (!key) return null;
  for (const model of ["gemini-2.5-flash", "gemini-3.5-flash", "gemini-2.5-flash-lite"]) {
    try {
      const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 14000);
      const r = await f("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent?key=" + encodeURIComponent(key), { method: "POST", headers: { "content-type": "application/json" }, signal: ac.signal,
        body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "Search the web (today is " + istNow(Date.now()) + ") and give the facts, numbers, dates and names that answer: " + q + "\nKeep it under 250 words, India focus when relevant." }] }], tools: [{ google_search: {} }] }) });
      clearTimeout(tm); if (r.status !== 200) continue;
      const j = await r.json(), c = (j.candidates || [])[0] || {}, txt = ((c.content || {}).parts || []).map((p) => p.text || "").join("").trim();
      const src = (((c.groundingMetadata || {}).groundingChunks) || []).map((x) => x.web).filter(Boolean).slice(0, 6).map((w) => "- " + s(w.title, 90) + " — " + w.uri);
      if (txt) return txt.slice(0, 3500) + (src.length ? "\nSOURCES:\n" + src.join("\n") : "");
    } catch (e) { }
  }
  return null;
}
const unent = (x) => String(x || "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
async function ddg(q, f) {
  try {
    const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 9000);
    const r = await f("https://html.duckduckgo.com/html/?kl=in-en&q=" + encodeURIComponent(q), { headers: { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36", "accept-language": "en-IN,en" }, signal: ac.signal });
    clearTimeout(tm); if (r.status !== 200) return null;
    const h = await r.text(), out = [], parts = h.split(/<a[^>]+class="result__a"/).slice(1);
    for (const p of parts) {
      if (out.length >= 8) break;
      const m = p.match(/href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/); if (!m) continue;
      const sn = (p.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/(a|div|td)>/) || [])[1] || "";
      let u = m[1].replace(/&amp;/g, "&"); const uu = u.match(/uddg=([^&]+)/); if (uu) u = decodeURIComponent(uu[1]); if (u.startsWith("//")) u = "https:" + u;
      if (/duckduckgo\.com\/y\.js/.test(u)) continue;   // ads
      out.push("- " + unent(m[2]).slice(0, 120) + " — " + u + (sn ? "\n  " + unent(sn).slice(0, 260) : ""));
    }
    return out.length ? "WEB RESULTS (open with web_read for details):\n" + out.join("\n") : null;
  } catch (e) { return null; }
}
async function wiki(q, f) {
  try { const r = await f("https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=4&srsearch=" + encodeURIComponent(q)); const j = await r.json(); const L2 = ((j.query || {}).search || []).map((x) => "- " + x.title + " — https://en.wikipedia.org/wiki/" + encodeURIComponent(x.title.replace(/ /g, "_")) + "\n  " + unent(x.snippet)); return L2.length ? "WIKIPEDIA:\n" + L2.join("\n") : null; } catch (e) { return null; }
}
export async function webSearch(env, q, f) { return (await geminiSearch(env, q, f)) || (await ddg(q, f)) || (await wiki(q, f)) || "No web results (the search services did not answer). Try other words."; }
function badHost(u) {
  try { const x = new URL(u); if (!/^https?:$/.test(x.protocol)) return true; const h = x.hostname.toLowerCase();
    return h === "localhost" || /\.(local|internal|lan)$/.test(h) || /^(127\.|10\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h) || h === "[::1]" || /^\[?f[cd]/.test(h) || h === "metadata.google.internal"; } catch (e) { return true; }
}
export async function webRead(url, f) {
  if (badHost(url)) return "That link can't be opened (only public http/https pages).";
  try {
    const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 10000);
    const r = await f(url, { headers: { "user-agent": "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36", "accept-language": "en-IN,en;q=0.8,hi;q=0.6" }, signal: ac.signal, redirect: "follow" });
    clearTimeout(tm);
    const ct = String(r.headers.get("content-type") || ""); if (r.status >= 400) return "The page answered " + r.status + ".";
    if (!/text|json|xml|html/.test(ct)) return "That link is a file (" + ct.split(";")[0] + "), not a page.";
    let h = (await r.text()).slice(0, 600000);
    const title = (h.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "";
    h = h.replace(/<(script|style|noscript|svg|nav|footer|header|form)[\s\S]*?<\/\1>/gi, " ").replace(/<br\s*\/?>|<\/(p|div|li|tr|h\d)>/gi, "\n");
    const txt = unent(h.replace(/\n/g, " ¶ ")).replace(/( ¶ )+/g, "\n").replace(/¶/g, "").trim();
    return ("PAGE: " + unent(title) + "\n" + txt).slice(0, 7000);
  } catch (e) { return "Couldn't open the page (" + (e && e.name === "AbortError" ? "took too long" : s(e && e.message, 80)) + ")."; }
}

// ---------------------------------------------------------------- exact maths
const MATHW = ["sqrt", "round", "min", "max", "abs", "pow", "floor", "ceil", "log", "log10", "exp", "PI", "E"];
export function calc(expr) {
  let e = String(expr || "").replace(/₹/g, "").replace(/(\d),(?=\d{2,3}\b)/g, "$1").replace(/×/g, "*").replace(/÷/g, "/").replace(/\^/g, "**").replace(/(\d+(?:\.\d+)?)\s*%/g, "($1/100)").slice(0, 300);
  if (!/^[\d\s+\-*/().,a-zA-Z0-9_]*$/.test(e)) return "Only numbers and + − × ÷ ( ) % ^ sqrt round min max abs pow floor ceil log are allowed.";
  const words = e.match(/[a-zA-Z_][a-zA-Z_0-9]*/g) || []; if (words.some((w) => MATHW.indexOf(w) < 0)) return "Unknown word in the formula: " + words.filter((w) => MATHW.indexOf(w) < 0)[0];
  const F = { sqrt: Math.sqrt, round: (x, d) => { const p = Math.pow(10, d || 0); return Math.round(x * p) / p; }, min: Math.min, max: Math.max, abs: Math.abs, pow: Math.pow, floor: Math.floor, ceil: Math.ceil, log: Math.log, log10: Math.log10, exp: Math.exp, PI: Math.PI, E: Math.E };
  e = e.replace(/[a-zA-Z_][a-zA-Z_0-9]*/g, (w) => "F." + w);
  try { const v = Function("F", '"use strict";return (' + e + ")")(F); if (typeof v !== "number" || !isFinite(v)) return "Not a number"; return String(Math.round(v * 1e6) / 1e6); } catch (x) { return "Formula error"; }
}

// ---------------------------------------------------------------- files
function makeFile(a) {
  const fmt = ["xlsx", "docx", "pdf", "csv"].indexOf(a.fmt) >= 0 ? a.fmt : (Array.isArray(a.rows) && a.rows.length ? "xlsx" : "docx");
  const title = s(a.title, 120) || "BI Agent", base = title.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 50) || "BI_Agent";
  const head = (Array.isArray(a.head) ? a.head : []).slice(0, 40).map((x) => s(x, 80)), rows = (Array.isArray(a.rows) ? a.rows : []).slice(0, 5000).map((r) => (Array.isArray(r) ? r : [r]).slice(0, 40).map((x) => (typeof x === "number" ? x : s(x, 500))));
  const text = String(a.text || "").slice(0, 30000), sub = "Made by BI Agent · " + istNow(Date.now());
  const T = head.length || rows.length ? [{ name: title.slice(0, 30), head: head.length ? head : (rows[0] || []).map((_, i) => "Col " + (i + 1)), rows: head.length ? rows : rows }] : [];
  let buf, mime;
  if (fmt === "csv") { const q = (v) => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"'; buf = Buffer.from("\ufeff" + (T[0] ? [T[0].head].concat(T[0].rows) : text.split("\n").map((l) => [l])).map((r) => r.map(q).join(",")).join("\r\n")); mime = "text/csv"; }
  else if (fmt === "xlsx") { const sh = []; if (T[0]) sh.push({ name: T[0].name || "Data", rows: [T[0].head].concat(T[0].rows) }); if (text) sh.push({ name: "Notes", head: false, wrap: true, rows: [[title], [sub], [""]].concat(text.replace(/\*\*/g, "").split("\n").map((l) => [l])) }); if (!sh.length) sh.push({ name: "Sheet1", rows: [[title]] }); buf = xlsxFile(sh); mime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"; }
  else if (fmt === "docx") { buf = docxFile({ title, sub, text, tables: T }); mime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"; }
  else { buf = pdfFile({ title, sub, text, tables: T }); mime = "application/pdf"; }
  return { name: base + "." + fmt, mime, b64: buf.toString("base64"), size: buf.length };
}

// ---------------------------------------------------------------- run one tool on the server
async function runTool(ctx, who, u, x, out) {
  const { store, t, env, aiFetch } = ctx, f = (ctx.env && ctx.env.__AIRFETCH) || aiFetch || fetch, n = x.t;
  if (n === "remember") { const M = await L(store, "vag:mem:" + u), f2 = s(x.text, 300); if (!f2) return "Nothing to remember"; if (!M.some((m) => m.f.toLowerCase() === f2.toLowerCase())) M.unshift({ id: uid(), f: f2, at: t }); await store.set("vag:mem:" + u, M.slice(0, 200)); return "Remembered: " + f2; }
  if (n === "forget") { const M = await L(store, "vag:mem:" + u), w = s(x.text, 100).toLowerCase(); const K = M.filter((m) => !w || m.f.toLowerCase().indexOf(w) < 0 && m.id !== w); await store.set("vag:mem:" + u, K); return "Forgot " + (M.length - K.length) + " fact(s)"; }
  if (n === "task_add") {
    const T = await L(store, "vag:task:" + u), due = parseDue(x.due), rep = ["daily", "weekdays", "weekly", "monthly"].indexOf(x.repeat) >= 0 ? x.repeat : "none";
    const k = { id: uid(), title: s(x.title, 200) || "To-do", note: s(x.note, 600), due, rep, done: false, at: t, sent: 0 }; T.unshift(k); await store.set("vag:task:" + u, T.slice(0, 300));
    out.tasks.push(k); return "Added" + (due ? " for " + showDue(due) + " IST" + (rep !== "none" ? " (" + rep + ")" : "") : "") + ": " + k.title + " [id " + k.id + "]";
  }
  if (n === "task_list") { const T = (await L(store, "vag:task:" + u)).filter((k) => !k.done); return T.length ? T.slice(0, 40).map((k) => "- [" + k.id + "] " + k.title + (k.due ? " · due " + showDue(k.due) + (k.rep !== "none" ? " (" + k.rep + ")" : "") : "") + (k.note ? " — " + k.note : "")).join("\n") : "No open to-dos."; }
  if (n === "task_done" || n === "task_del") {
    const T = await L(store, "vag:task:" + u), id = s(x.id, 30), k = T.find((y) => y.id === id) || T.find((y) => !y.done && y.title.toLowerCase().indexOf(id.toLowerCase()) >= 0); if (!k) return "No to-do " + id;
    if (n === "task_del") { await store.set("vag:task:" + u, T.filter((y) => y !== k)); return "Deleted: " + k.title; }
    if (k.rep !== "none" && k.due) { k.due = nextDue(Math.max(k.due, t - 864e5), k.rep); while (k.due && k.due < t) k.due = nextDue(k.due, k.rep); k.sent = 0; } else { k.done = true; k.doneAt = t; }
    await store.set("vag:task:" + u, T); return k.done ? "Done: " + k.title : "Done for now — next: " + showDue(k.due);
  }
  if (n === "note_save") { const N = await L(store, "vag:note:" + u); N.unshift({ id: uid(), title: s(x.title, 120) || "Note", text: String(x.text || "").slice(0, 8000), at: t }); await store.set("vag:note:" + u, N.slice(0, 300)); return "Note saved: " + (s(x.title, 120) || "Note"); }
  if (n === "note_find") { const N = await L(store, "vag:note:" + u), w = s(x.q, 120).toLowerCase().split(/\s+/).filter(Boolean); const R = N.filter((k) => w.every((y) => (k.title + " " + k.text).toLowerCase().indexOf(y) >= 0)).slice(0, 8); return R.length ? R.map((k) => "## " + k.title + " (" + istDay(k.at) + ")\n" + k.text.slice(0, 1500)).join("\n\n") : "No notes match."; }
  if (n === "web_search") return webSearch(env, s(x.q, 300), f);
  if (n === "web_read") return webRead(s(x.url, 600), f);
  if (n === "calc") return s(x.expr, 300) + " = " + calc(x.expr);
  if (n === "make_file") { const F = makeFile(x); if (F.size > 4.5e6) return "File too big"; out.files.push(F); return "File ready: " + F.name + " (the person gets a download button)"; }
  if (n === "inventory") { if (who.app !== "admin") return "The inventory reports are for HO admins only."; const { ivrFacts } = await import("./inv-core.mjs"); return ivrFacts(store, x, t); }
  if (n === "people") { if (who.app !== "admin") return "The personnel and user reports are for HO admins only."; const { ivrPeople } = await import("./inv-core.mjs"); return ivrPeople(store, x); }
  if (/^(vwork_|portal_)/.test(n)) {
    const D = await import("./data-agent.mjs"), head = !!ctx.headless;
    if (n === "vwork_reports") return D.repList(store, u);
    if (n === "vwork_pull_status") return D.pullStatus(store, u, t);
    if (n === "vwork_data") return D.reportData(store, u, x);
    if (n === "portal_tasks") return D.portalTasks(store, u, who.app);
    if (n === "vwork_pull" || n === "portal_push") {
      const r = n === "vwork_pull" ? await D.pullQueue(ctx, who, u, x, head) : await D.portalPush(ctx, who, u, x, head);
      if (r.open) out.client.push({ do: "open_tool", page: r.open });   // the page reads / opens it at once on this device
      return r.text;
    }
  }
  if (n === "draft") { const c = { kind: ["email", "vchat", "whatsapp", "sms", "outlook"].indexOf(x.kind) >= 0 ? x.kind : "vchat", to: s(x.to, 200), subject: s(x.subject, 200), text: String(x.text || "").slice(0, 6000) }; out.cards.push(c); return "Draft card shown (" + c.kind + ")"; }
  if (n === "bi_tools") {
    const { LINK_CATALOG } = await import("./link-catalog.mjs"), w = s(x.q, 100).toLowerCase().split(/\s+/).filter((y) => y.length > 2);
    const R = Object.keys(LINK_CATALOG).map((p) => { const c = LINK_CATALOG[p], hay = (c.name + " " + p + " " + (c.feats || []).map((z) => z[1]).join(" ")).toLowerCase(); return { p, c, sc: w.reduce((a, y) => a + (hay.indexOf(y) >= 0 ? 1 : 0), 0) }; }).filter((r) => r.sc || !w.length).sort((a, b) => b.sc - a.sc).slice(0, 10);
    return R.length ? R.map((r) => "- " + r.c.icon + " " + r.c.name + " → page " + r.p + (r.c.feats && r.c.feats.length ? " (" + r.c.feats.slice(0, 6).map((z) => z[1]).join(", ").slice(0, 160) + ")" : "")).join("\n") : "No BI tool matches.";
  }
  if (n === "ask_bi" || n === "history_search" || n === "watch_day" || n === "flows" || n === "flow_run") {
    const sub = Object.assign({}, ctx, { rec: ctx.rec || {} });
    let r;
    if (n === "ask_bi") { const { askBI } = await import("./vai-flow.mjs"); r = await askBI(sub, u, { q: s(x.q, 800), history: [] }); }
    else if (n === "history_search") { const { searchAction } = await import("./vai-search.mjs"); r = await searchAction({ action: "vai-srch-ask", q: s(x.q, 600), months: 6 }, sub, who); }
    else if (n === "watch_day") { if (who.app !== "admin") return "AI Watch is only in the Admin app."; const { watchAction } = await import("./watch-core.mjs"); r = await watchAction({ action: "vai-watch-get", day: s(x.day, 10) }, sub, who); }
    else { const { vaiFlowOwner } = await import("./vai-flow.mjs"); r = await vaiFlowOwner({ action: "vai-rep-list" }, sub); }
    let j = {}; try { j = await r.json(); } catch (e) { }
    if (!j.ok) return "Couldn't: " + s(j.error || "no answer", 200);
    if (n === "ask_bi" || n === "history_search") return String(j.answer || "").slice(0, 5000) + (j.recs ? "\nRECORDS: " + j.recs.slice(0, 6).map((r2) => s(r2.where || r2.app, 60)).join(" · ") : "");
    if (n === "watch_day") return ("DAY " + j.day + (j.final ? "\nSUMMARY: " + s(typeof j.final === "string" ? j.final : JSON.stringify(j.final), 2500) : "") + "\nTASKS:\n" + (j.tasks || []).slice(0, 25).map((k) => "- " + s(k.text || k.title || JSON.stringify(k), 200)).join("\n") + "\nREAD:\n" + (j.items || []).slice(0, 40).map((k) => "- " + new Date(k.t + IST).toISOString().slice(11, 16) + " " + s(k.app, 30) + " · " + s(k.title, 80) + ": " + s(k.text, 260)).join("\n")).slice(0, 7000);
    const F = j.flows || [];
    if (n === "flows") return F.length ? F.map((y) => "- " + y.name + (y.on ? "" : " (off)")).join("\n") + "\nSaved reports: " + (j.reps || []).map((y) => y.name).join(", ") : "No workflows yet (✨ vWork AI → 🌅 Autopilot).";
    const w = s(x.name, 80).toLowerCase(), fl = F.find((y) => y.name.toLowerCase() === w) || F.find((y) => y.name.toLowerCase().indexOf(w) >= 0 || w.indexOf(y.name.toLowerCase()) >= 0); if (!fl) return "No workflow named " + x.name + ". Have: " + F.map((y) => y.name).join(", ");
    const r2 = await vaiFlowOwnerRun(sub, fl.id); return r2;
  }
  if (n === "job_add") {
    const JB = await L(store, "vag:job:" + u); if (JB.filter((j) => !j.once).length >= 20) return "20 scheduled jobs is the limit — delete one first.";
    const m = String(x.time || "09:00").match(/(\d{1,2}):(\d{2})/) || [0, 9, 0], days = (Array.isArray(x.days) && x.days.length ? x.days : [1, 2, 3, 4, 5, 6]).map(Number).filter((d) => d >= 0 && d <= 6);
    const j = { id: uid(), name: s(x.name, 80) || "Agent job", prompt: String(x.prompt || "").slice(0, 1500), hour: Math.min(23, +m[1]), min: Math.min(59, +m[2]), days, on: true, lastDay: "", at: t };
    if (!j.prompt) return "The job needs a prompt."; JB.push(j); await store.set("vag:job:" + u, JB); out.jobs = true;
    return "Scheduled: " + j.name + " at " + String(j.hour).padStart(2, "0") + ":" + String(j.min).padStart(2, "0") + " IST on " + days.map((d) => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d]).join(",") + " [id " + j.id + "] (runs within the hour; result: notification + 📬 Inbox)";
  }
  if (n === "job_list") { const JB = (await L(store, "vag:job:" + u)).filter((j) => !j.once); return JB.length ? JB.map((j) => "- [" + j.id + "] " + j.name + " · " + String(j.hour).padStart(2, "0") + ":" + String(j.min).padStart(2, "0") + " · " + (j.on ? "on" : "off") + " — " + s(j.prompt, 120)).join("\n") : "No scheduled jobs."; }
  if (n === "job_del") { const JB = await L(store, "vag:job:" + u), id = s(x.id, 40).toLowerCase(), K = JB.filter((j) => j.id !== id && j.name.toLowerCase() !== id); await store.set("vag:job:" + u, K); out.jobs = true; return "Deleted " + (JB.length - K.length) + " job(s)"; }
  if (n === "skill_save") { const S = await L(store, "vag:skill:" + u), nm = s(x.name, 60); if (!nm) return "A skill needs a name"; const k = S.findIndex((y) => y.name.toLowerCase() === nm.toLowerCase()); const sk = { id: k >= 0 ? S[k].id : uid(), name: nm, steps: String(Array.isArray(x.steps) ? x.steps.join("\n") : x.steps || "").slice(0, 3000), at: t }; if (k >= 0) S[k] = sk; else S.push(sk); await store.set("vag:skill:" + u, S.slice(-50)); out.skills = true; return "Skill saved: " + nm; }
  if (n === "skill_del") { const S = await L(store, "vag:skill:" + u), nm = s(x.name, 60).toLowerCase(), K = S.filter((y) => y.name.toLowerCase() !== nm); await store.set("vag:skill:" + u, K); out.skills = true; return "Deleted " + (S.length - K.length) + " skill(s)"; }
  return "Unknown tool " + n;
}
async function vaiFlowOwnerRun(ctx, id) {
  const { vaiFlowOwner } = await import("./vai-flow.mjs");
  try { const r = await vaiFlowOwner({ action: "vai-flow-run", id }, ctx); const j = await r.json(); return j.ok ? j.msg : "Couldn't start: " + s(j.error, 120); } catch (e) { return "Couldn't start the workflow"; }
}

// ---------------------------------------------------------------- one turn
async function context(ctx, who, u, b) {
  const { store, t, rec } = ctx;
  const [M, T, S, CH] = await Promise.all([L(store, "vag:mem:" + u), L(store, "vag:task:" + u), L(store, "vag:skill:" + u), L(store, "vag:chat:" + u)]);
  const user = rec || {}, open = T.filter((k) => !k.done).sort((a, c) => (a.due || 9e15) - (c.due || 9e15)).slice(0, 15);
  const hist = (Array.isArray(b.history) && b.history.length ? b.history : CH.slice(0, 8).reverse()).slice(-8).map((h) => "PERSON: " + s(h.q, 500) + "\nAGENT: " + String(h.a || "").slice(0, 900)).join("\n");
  const apps = (Array.isArray(b.apps) ? b.apps : []).slice(0, 160).map((a) => s(a, 40)).join(", ");
  return "NOW: " + istNow(t) + "\nPERSON: " + [user.fullName || user.username, user.designation, user.state].filter(Boolean).join(" · ") +
    "\nWHERE: " + (b.phone ? "Android phone (BI app" + (b.bubble ? ", opened from the bubble over " + s(b.onApp, 60) : "") + ")" : "web browser (BI portal) — phone-only tools are NOT available; for screen work tell the person to use the ✨ panel in vWork or the phone bubble") +
    (apps ? "\nPHONE APPS: " + apps : "") +
    "\nMEMORY:\n" + (M.length ? M.slice(0, 60).map((m) => "- " + m.f).join("\n") : "(nothing yet)") +
    "\nOPEN TO-DOS:\n" + (open.length ? open.map((k) => "- [" + k.id + "] " + k.title + (k.due ? " · " + showDue(k.due) + (k.rep !== "none" ? " " + k.rep : "") : "")).join("\n") : "(none)") +
    (S.length ? "\nSKILLS:\n" + S.map((k) => "## " + k.name + "\n" + k.steps).join("\n").slice(0, 6000) : "") +
    (b.screen ? "\nSCREEN THE PERSON IS LOOKING AT (" + s(b.onApp, 60) + "):\n" + String(b.screen).slice(0, 6000) : "") +
    (hist ? "\nCONVERSATION SO FAR:\n" + hist.slice(-7000) : "");
}
function parse(text) { try { const x = String(text || "").replace(/```(json)?/g, ""); return JSON.parse(x.slice(x.indexOf("{"), x.lastIndexOf("}") + 1)); } catch (e) { return null; } }

export async function agentTurn(ctx, who, b, opts) {
  opts = opts || {};
  const { store, t, env, aiFetch, askAI } = ctx, u = who.app + ":" + who.key, msg = String(b.msg || "").slice(0, 3000);
  if (!msg.trim()) return { ok: false, error: "Type what you want." };
  const round0 = Math.max(1, +b.round || 1);
  if (!opts.headless && round0 === 1) {
    const nk = `vai:n:${istDay(t)}:${who.app}:${who.key}`, used = ((await store.get(nk)) || { n: 0 }).n;
    if (used >= DAILY) return { ok: false, error: "Today's AI limit is used up. It resets at midnight." };
    await store.set(nk, { n: used + 1 });
  }
  if (opts.headless) ctx = Object.assign({}, ctx, { headless: true });
  const CTX = await context(ctx, who, u, b), t0 = Date.now();
  let steps = (Array.isArray(b.steps) ? b.steps : []).slice(-30).map((x) => ({ t: s(x && x.t, 30), a: x && x.a && typeof x.a === "object" ? x.a : {}, out: String(x && x.out || "").slice(0, 7000) }));
  const out = { files: [], cards: [], tasks: [], client: [], newSteps: [] };
  let say = "", reply = "", done = false, round = round0, model = "";
  for (let k = 0; k < 3; k++) {
    const ST = steps.map((x, i) => "#" + (i + 1) + " " + x.t + " " + JSON.stringify(x.a).slice(0, 300) + "\n→ " + x.out.slice(0, i >= steps.length - 6 ? 6000 : 1200)).join("\n");
    const r = await askAI(env, "Plan (JSON).", CTX + "\n\nGOAL / MESSAGE: " + msg + "\nROUND: " + round + (opts.headless ? "\n(This is a scheduled run: nobody is watching, phone / browser tools can't be used — finish with reply.)" : "") + "\nSTEPS DONE IN THIS TASK:\n" + (ST || "(none yet)"), [], aiFetch,
      { system: SYS, label: "CONTEXT", ctxMax: 60000, maxTokens: 2600, json: true, raw: true, task: "think", budgetMs: k ? 14000 : 20000, callMs: k ? 13000 : 19000 });
    if (!r || !r.ok) { if (k) break; return { ok: false, error: r && r.notConfigured ? "AI is not set up yet — HO adds a key in 🔀 AI Router." : "The AI is busy right now — try again in a minute." }; }
    model = r.model || model;
    const d = parse(r.text);
    if (!d) { reply = String(r.text || "").replace(/^[\s{]*"reply"\s*:\s*"/, "").slice(0, 6000) || "Sorry, I couldn't plan that."; done = true; break; }
    say = s(d.say, 200) || say;
    const tools = (Array.isArray(d.tools) ? d.tools : []).filter((x) => x && typeof x.t === "string").slice(0, 4);
    let ranServer = false;
    for (const x of tools) {
      const a = Object.assign({}, x); delete a.t;
      if (CLIENT.has(x.t)) {
        if (opts.headless) { const st = { t: x.t, a, out: "Not possible in a scheduled run (no phone / browser)." }; steps.push(st); out.newSteps.push(st); continue; }
        if (!b.phone && PHONE_ONLY.has(x.t)) { const st = { t: x.t, a, out: "Not available in the web browser — only on the phone app." }; steps.push(st); out.newSteps.push(st); ranServer = true; continue; }
        out.client.push(Object.assign({ do: x.t }, a)); continue;
      }
      let res; try { res = await runTool(ctx, who, u, x, out); } catch (e) { res = "Tool error: " + s(e && e.message, 160); }
      const st = { t: x.t, a, out: String(res || "").slice(0, 7000) }; steps.push(st); out.newSteps.push(st); ranServer = true;
    }
    reply = String(d.reply || "").slice(0, 12000); done = !!d.done && !!reply;
    if (out.client.length) { done = true; if (!reply) reply = say || "Doing it on your device…"; break; }   // the device does these after this answer
    if (done || !tools.length) { if (!reply) reply = say || "Done."; done = true; break; }
    round++;
    if (!ranServer || Date.now() - t0 > (opts.headless ? 120000 : 9000) || round - round0 >= (opts.headless ? 8 : 3)) break;   // keep going in the next call
  }
  if (done && !opts.headless) {   // keep the conversation (the same on web and phone)
    const CH = await L(store, "vag:chat:" + u); CH.unshift({ q: msg.slice(0, 800), a: reply.slice(0, 3000), at: t }); await store.set("vag:chat:" + u, CH.slice(0, 30));
  }
  return { ok: true, say, reply: done ? reply : "", done, round, steps: out.newSteps, client: out.client, cards: out.cards, files: out.files, tasks: out.tasks.map((k) => ({ id: k.id, title: k.title, due: k.due })), model };
}

// ---------------------------------------------------------------- owner actions
export async function agentAction(b, ctx) {
  const { store, t, app, key } = ctx, who = { app, key }, u = app + ":" + key, a = b.action;
  if (a === "vai-agent") { const r = await agentTurn(ctx, who, b); return J(r.ok ? 200 : (/limit/.test(r.error || "") ? 429 : 502), r); }
  if (a === "vai-ag-pull") {   // 🔄 the page opened with #pull=<id> reads these saved reports now (BI Admin app or Chrome helper)
    const { pullGet } = await import("./data-agent.mjs"), p = await pullGet(store, u, s(b.id, 40), t);
    return p ? J(200, { ok: true, id: p.id, st: p.st, q: p.q, reps: p.reps.filter((r) => p.got[r.rid] == null) }) : J(404, { ok: false, error: "That read isn't there any more — ask the BI Agent again." });
  }
  if (a === "vai-ag-get") {
    const [M, T, N, S, JB, CH] = await Promise.all(["mem", "task", "note", "skill", "job", "chat"].map((k) => L(store, "vag:" + k + ":" + u)));
    return J(200, { ok: true, mem: M, tasks: T.filter((k) => !k.done || t - (k.doneAt || 0) < 3 * 864e5), notes: N.slice(0, 60).map((n) => ({ id: n.id, title: n.title, text: n.text.slice(0, 600), at: n.at })), skills: S, jobs: JB.filter((j) => !j.once), chat: CH.slice(0, 20), tools: AGENT_TOOLS.map((x) => [x[0], x[2]]), now: t });
  }
  if (a === "vai-ag-mem") { const M = await L(store, "vag:mem:" + u); if (b.op === "add" && s(b.f, 300)) M.unshift({ id: uid(), f: s(b.f, 300), at: t }); if (b.op === "del") { const i = M.findIndex((m) => m.id === b.id); if (i >= 0) M.splice(i, 1); } if (b.op === "clear") M.length = 0; await store.set("vag:mem:" + u, M.slice(0, 200)); return J(200, { ok: true, mem: M }); }
  if (a === "vai-ag-task") {
    const T = await L(store, "vag:task:" + u), k = T.find((y) => y.id === b.id);
    if (b.op === "add") { const due = typeof b.due === "number" ? b.due : parseDue(b.due); T.unshift({ id: uid(), title: s(b.title, 200) || "To-do", note: s(b.note, 600), due, rep: ["daily", "weekdays", "weekly", "monthly"].indexOf(b.rep) >= 0 ? b.rep : "none", done: false, at: t, sent: 0 }); }
    else if (k && b.op === "done") { const out = { tasks: [] }; await runTool(ctx, who, u, { t: "task_done", id: k.id }, out); return J(200, { ok: true, tasks: (await L(store, "vag:task:" + u)) }); }
    else if (k && b.op === "undo") { k.done = false; delete k.doneAt; }
    else if (k && b.op === "del") T.splice(T.indexOf(k), 1);
    else if (k && b.op === "snooze") { k.due = t + Math.max(5, Math.min(1440 * 7, +b.min || 60)) * 60000; k.sent = 0; }
    await store.set("vag:task:" + u, T.slice(0, 300)); return J(200, { ok: true, tasks: T });
  }
  if (a === "vai-ag-note") { const N = await L(store, "vag:note:" + u); if (b.op === "del") { const i = N.findIndex((n) => n.id === b.id); if (i >= 0) N.splice(i, 1); } if (b.op === "add") N.unshift({ id: uid(), title: s(b.title, 120) || "Note", text: String(b.text || "").slice(0, 8000), at: t }); await store.set("vag:note:" + u, N.slice(0, 300)); return J(200, { ok: true, notes: N.slice(0, 60) }); }
  if (a === "vai-ag-skill") {
    const S = await L(store, "vag:skill:" + u);
    if (b.op === "save") { const nm = s(b.name, 60); if (!nm) return J(400, { ok: false, error: "Give the skill a name" }); const i = S.findIndex((y) => y.id === b.id || y.name.toLowerCase() === nm.toLowerCase()); const sk = { id: i >= 0 ? S[i].id : uid(), name: nm, steps: String(b.steps || "").slice(0, 3000), at: t }; if (i >= 0) S[i] = sk; else S.push(sk); }
    if (b.op === "del") { const i = S.findIndex((y) => y.id === b.id); if (i >= 0) S.splice(i, 1); }
    await store.set("vag:skill:" + u, S.slice(-50)); return J(200, { ok: true, skills: S });
  }
  if (a === "vai-ag-job") {
    const JB = await L(store, "vag:job:" + u), j = JB.find((y) => y.id === b.id);
    if (j && b.op === "on") j.on = !!b.on;
    if (j && b.op === "del") JB.splice(JB.indexOf(j), 1);
    if (j && b.op === "run") { j.lastDay = ""; await store.set("vag:job:" + u, JB); await startAgentJob(store, u, j.id, ctx); return J(200, { ok: true, jobs: JB, msg: "Started — the result comes to 📬 Inbox (and your phone) in a minute or two." }); }
    await store.set("vag:job:" + u, JB); return J(200, { ok: true, jobs: JB });
  }
  if (a === "vai-ag-chat") { if (b.op === "clear") await store.set("vag:chat:" + u, []); return J(200, { ok: true, chat: b.op === "clear" ? [] : (await L(store, "vag:chat:" + u)).slice(0, 20) }); }
  return J(400, { ok: false, error: "Unknown action" });
}

// ---------------------------------------------------------------- reminders → phone notification (called from the phone's regular check)
export async function agentDue(store, u, t) {
  const T = await L(store, "vag:task:" + u); let ch = false; const fire = [];
  for (const k of T) {
    if (k.done || !k.due || k.due > t + 60000 || k.sent === k.due) continue;
    if (t - k.due > 2 * 864e5 && k.rep === "none") { k.sent = k.due; ch = true; continue; }   // too old: don't ring now
    fire.push({ title: "⏰ " + k.title, text: (k.note || "Reminder from BI Agent") + " · " + showDue(k.due) + " IST", id: k.id });
    k.sent = k.due; ch = true;
    if (k.rep !== "none") { let nd = nextDue(k.due, k.rep); while (nd && nd < t) nd = nextDue(nd, k.rep); k.due = nd; k.sent = 0; }
  }
  if (!ch) return 0;
  await store.set("vag:task:" + u, T);
  if (fire.length) { const nk = "vai:news:" + u, N = (await store.get(nk)) || { seq: 0, items: [] }; fire.forEach((f) => { N.seq++; N.items.push({ seq: N.seq, id: f.id, title: f.title, text: f.text, at: t, kind: "task" }); }); N.items = N.items.slice(-10); await store.set(nk, N); }
  return fire.length;
}

// ---------------------------------------------------------------- scheduled agent jobs (hourly check → background run)
export async function dueAgentJobs(store, t, list) {
  const out = [], d = new Date(t + IST), day = istDay(t), dow = d.getUTCDay(), mins = d.getUTCHours() * 60 + d.getUTCMinutes();
  const keys = list ? await list("vag:job:") : [], off = await stopped(store, "agent");
  for (const k of keys) {
    const u = k.slice(8), JB = await L(store, k);
    if (!off) JB.forEach((j) => { if (j.on && j.lastDay !== day && j.days.indexOf(dow) >= 0 && mins >= j.hour * 60 + j.min && mins < j.hour * 60 + j.min + 180) out.push({ u, id: j.id }); });
    // reminders also ring for web-only users (Inbox)
    try { await agentDue(store, u, t); } catch (e) { }
  }
  return out;
}
export async function startAgentJob(store, u, id, { jobFetch, siteUrl, env } = {}) {
  const job = randomBytes(8).toString("hex"); await store.set("vagjob:" + job, { u, id, at: Date.now() });
  const url = siteUrl || (env && env.SITE_URL) || "";
  if (jobFetch && url) { const ac = new AbortController(); setTimeout(() => ac.abort(), 6000); try { await jobFetch(url + "/.netlify/functions/vaiagent-background", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ job }), signal: ac.signal }); } catch (e) { } }
  return job;
}
export async function runAgentJob(store, job, deps) {
  const J0 = await store.get("vagjob:" + job); if (!J0) return; await store.delete("vagjob:" + job); if (await stopped(store, "agent")) return;
  const u = J0.u, [app, ...kk] = u.split(":"), key = kk.join(":"), JB = await L(store, "vag:job:" + u), j = JB.find((y) => y.id === J0.id); if (!j) return;
  const t = Date.now(); j.lastDay = istDay(t); j.lastAt = t; await store.set("vag:job:" + u, JB);
  const rec = (await store.get(`user:${app}:${key}`)) || {}, ctx = Object.assign({ store, t, app, key, rec }, deps), who = { app, key };
  let reply = "", steps = [], st = "done";
  try {
    const r = await agentTurn(ctx, who, { msg: j.prompt, phone: false }, { headless: true });
    if (!r.ok) { st = "error"; reply = r.error; } else { reply = r.reply || r.say || "(no answer)"; steps = r.steps; if (!r.done) reply = (reply ? reply + "\n\n" : "") + "_(stopped after the step limit)_"; }
  } catch (e) { st = "error"; reply = "Stopped: " + s(e && e.message, 200); }
  j.lastMsg = s(reply.replace(/[#*_|]/g, ""), 200); await store.set("vag:job:" + u, j.once ? JB.filter((y) => y !== j) : JB);   // 🔄 one-time answer after a fresh pull: gone once done
  // → ✨ History (open / Excel / dashboard), 📬 Inbox, phone notification
  const hid = "va" + t.toString(36) + randomBytes(3).toString("hex"), hk = `vai:h:${u}`, H = (await store.get(hk)) || [];
  H.unshift({ id: hid, at: t, title: "🤖 " + j.name, mode: "agent", q: j.prompt.slice(0, 300), a: reply.slice(0, 12000), rows: 0, src: "agent" }); const gone = H.splice(80); await store.set(hk, H);
  for (const g of gone) { try { await store.delete("vai:s:" + g.id); } catch (e) { } }
  await store.set("vai:s:" + hid, { tables: [], text: steps.map((x) => x.t + ": " + x.out).join("\n\n").slice(0, 30000), images: [] });
  const rk = "vai:runs:" + u, R = (await store.get(rk)) || [], head = reply.replace(/[#*_|>]/g, "").split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 2).join(" ").slice(0, 220);
  R.unshift({ id: "ag" + t.toString(36), flow: "agent:" + j.id, name: "🤖 " + j.name, at: t, st, msg: st === "done" ? "BI Agent job done" : "Stopped", hid, headline: head }); await store.set(rk, R.slice(0, 40));
  const nk = "vai:news:" + u, N = (await store.get(nk)) || { seq: 0, items: [] }; N.seq++; N.items.push({ seq: N.seq, id: hid, title: "🤖 " + j.name, text: head || "Ready — open 📬 Inbox", at: t }); N.items = N.items.slice(-10); await store.set(nk, N);
  await agNote(store, "agent", { u, who: rec.fullName || key, st: st === "done" ? "done" : "fail", t: j.name, d: head, page: "portalbot-ai.html#inbox" });
}
