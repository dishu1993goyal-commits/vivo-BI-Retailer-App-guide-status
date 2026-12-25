// Relay — a whole process as one chain. The person says how the work goes (English, Hindi, Hinglish); AI builds the steps from the tools the BI app has;
// the server runs them one after the other, waits for people and for time, and shows every result. Same data in the app and on the web portal.
//
// Actions (BI login):  rly-get · rly-build · rly-save · rly-del · rly-start · rly-run · rly-list · rly-stop · rly-again · rly-file · rly-link · rly-act
// Public (secure link): rly-p-get · rly-p-send           a form or an approval for people without a BI login
// Storage:
//   rly:p:<id>      process { id, name, goal, owner, by, share, on, trig, ins:[…], steps:[…], upd, runs, ok, due }
//   rly:r:<id>      run     { id, pid, name, u, by, at, st, cur, ins, steps, in, out:{ s1:{…} }, log:[…], wait, due, lock }
//   rly:ri:<user>   [run ids] newest first (80)      rly:all [run ids] for HO (300)
//   rly:f:<id>      file    { name, mime, b64 }       rly:tk:<token>  { pid } | { run, sid }
import { randomBytes } from "node:crypto";
import { J, s, txt, nid, istDay, istTime, IST, jsonOf, pool, AGENTS, may, note, news, ask, unask, people, nameOf, later, startWork, callTool, aiJson, stopped } from "./agents-core.mjs";
import { readFiles } from "./vai-att.mjs";
import { xlsxFile, docxFile, pdfFile } from "./vai-files.mjs";
import { cleanTables, runCalcs, fillAnswer, num } from "./vai-calc.mjs";
import { routerChat } from "./router-core.mjs";

const arr = (v, n, f) => (Array.isArray(v) ? v : []).slice(0, n || 50).map(f || ((x) => x)).filter((x) => x != null && x !== "");
const MIME = { xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", pdf: "application/pdf", csv: "text/csv;charset=utf-8", txt: "text/plain;charset=utf-8" };

// ------------------------------------------------------------------ the steps a process can be made of
// f = fields of the step: [key, label, kind, default / choices]   kinds: text · long · num · pick · who · states · bool · fields · list
export const STEPS = [
  { t: "read", g: "Read", n: "Read a file", d: "Text and tables of an uploaded Excel, Word, PowerPoint, PDF or picture", act: "read", f: [["from", "Which file", "ref", ""]] },
  { t: "report", g: "Read", n: "Saved vWork report", d: "The newest read of a report you saved for Autopilot", act: "read", f: [["name", "Report name", "text", ""]] },
  { t: "logs", g: "Read", n: "Look up IMEIs", d: "What happened to these IMEIs in the saved EMI logs", act: "read", f: [["imeis", "IMEIs", "ref", ""]] },
  { t: "web", g: "Read", n: "Search the web", d: "Facts from the internet with their links", act: "web", f: [["q", "Search for", "long", ""]] },
  { t: "ai", g: "Think", n: "Ask the AI", d: "Summarise, write, sort, compare or translate with the earlier results", act: "ai", f: [["q", "What the AI should do", "long", ""], ["out", "Result as", "pick", [["text", "Text"], ["table", "Table"], ["yes", "Yes or no"]]], ["cols", "Columns of the table", "text", ""], ["each", "Once per group of step", "ref", ""]] },
  { t: "num", g: "Think", n: "Exact numbers", d: "Totals, averages, top and bottom, worked out by code from a table", act: "ai", f: [["q", "Which numbers", "long", ""], ["from", "Table", "ref", ""]] },
  { t: "table", g: "Think", n: "Filter and group a table", d: "Keep rows, group, total, sort, top N, without AI", act: "read", f: [["from", "Table", "ref", ""], ["col", "Keep rows where column", "text", ""], ["op", "is", "pick", [["", "(all rows)"], ["eq", "equal to"], ["ne", "not equal to"], ["has", "contains"], ["gt", "above"], ["lt", "below"]]], ["val", "this value", "text", ""], ["by", "Group by column", "text", ""], ["sum", "Add up column", "text", ""], ["dir", "Order", "pick", [["desc", "highest first"], ["asc", "lowest first"]]], ["top", "Keep the first", "num", 0]] },
  { t: "split", g: "Think", n: "One piece per group", d: "Splits a table by state, partner, person …; a later AI step can work on each piece", act: "read", f: [["from", "Table", "ref", ""], ["by", "Split by column", "text", ""], ["max", "At most", "num", 30]] },
  { t: "if", g: "Think", n: "Check a rule", d: "Go on, skip steps or stop, depending on a result", act: "read", f: [["a", "Look at", "ref", ""], ["op", "Rule", "pick", [["has", "contains"], ["no", "does not contain"], ["gt", "is above"], ["lt", "is below"], ["eq", "is equal to"], ["some", "has rows or text"], ["none", "is empty"]]], ["b", "Value", "text", ""], ["else", "If not", "pick", [["stop", "Finish the process here"], ["skip", "Skip the next step"], ["ask", "Ask me what to do"]]]] },
  { t: "zh", g: "Think", n: "English, Hindi and Chinese", d: "Natural Chinese for the China team, or Chinese into English, checked by reading it back", act: "ai", f: [["text", "Text", "ref", ""], ["tone", "Style", "pick", [["chat", "vChat"], ["mail", "E-mail"], ["dev", "For IT"]]]] },
  { t: "file", g: "Make", n: "Make a file", d: "Excel, Word, PDF or CSV from the earlier results", act: "make", f: [["fmt", "Format", "pick", [["docx", "Word"], ["xlsx", "Excel"], ["pdf", "PDF"], ["csv", "CSV"]]], ["title", "Title", "text", ""], ["use", "What goes in", "long", ""]] },
  { t: "diff", g: "Make", n: "What changed", d: "Compares the old and the new version of a circular or policy", act: "ai", f: [["old", "Old version", "ref", ""], ["new", "New version", "ref", ""]] },
  { t: "less", g: "Make", n: "Lesson and quiz", d: "A lesson with a quiz from a circular, saved as a draft in Circular lessons", act: "draft", f: [["from", "Circular", "ref", ""], ["who", "For whom", "text", "retailers and promoters"]] },
  { t: "rules", g: "Make", n: "Payout rules", d: "Rules from a scheme letter, saved in the Scheme payout calculator", act: "draft", f: [["from", "Scheme letter", "ref", ""]] },
  { t: "min", g: "Make", n: "Minutes and actions", d: "Minutes, decisions and actions from notes or a transcript", act: "draft", f: [["from", "Notes", "ref", ""]] },
  { t: "itr", g: "Make", n: "Requirement for China IT", d: "A requirement in English and Chinese, saved as a draft in China IT bridge", act: "draft", f: [["from", "Description", "ref", ""]] },
  { t: "todo", g: "Make", n: "To-do", d: "A to-do with a date, for yourself", act: "draft", f: [["title", "What", "text", ""], ["days", "In how many days", "num", 1], ["note", "Note", "long", ""]] },
  { t: "ok", g: "People", n: "Approval", d: "A person approves or rejects; reminders come by themselves", act: "", f: [["who", "Who approves", "who", ["me"]], ["text", "What they see", "long", ""], ["hrs", "Remind after hours", "num", 24], ["no", "If rejected", "pick", [["stop", "Finish the process"], ["back", "Go back one step"], ["go", "Go on anyway"]]]] },
  { t: "form", g: "People", n: "Ask a person for details", d: "A short form for a colleague or, by link, for anybody", act: "", f: [["who", "Who fills it in", "who", ["me"]], ["text", "What to tell them", "long", ""], ["fields", "Questions, one per line", "list", ""], ["hrs", "Remind after hours", "num", 24]] },
  { t: "msg", g: "People", n: "Message ready to send", d: "Text for vChat, WhatsApp or Outlook; you send it and tap Sent", act: "", f: [["ch", "Where", "pick", [["vchat", "vChat"], ["whatsapp", "WhatsApp"], ["outlook", "Outlook"], ["sms", "SMS"]]], ["to", "To", "text", ""], ["text", "Message", "long", ""]] },
  { t: "tell", g: "People", n: "Notification in the BI app", d: "A pop-up on the phone and a card on the portal", act: "app", f: [["who", "Who gets it", "who", ["me"]], ["title", "Title", "text", ""], ["text", "Text", "long", ""]] },
  { t: "board", g: "People", n: "Notice board", d: "A notice for all or chosen states", act: "app", f: [["title", "Title", "text", ""], ["text", "Text", "long", ""], ["states", "States (empty = all)", "states", []], ["level", "Level", "pick", [["info", "Information"], ["important", "Important"], ["urgent", "Urgent"]]]] },
  { t: "mail", g: "People", n: "E-mail through BI", d: "An e-mail with files to addresses you name", act: "mail", f: [["to", "To (addresses)", "text", ""], ["subject", "Subject", "text", ""], ["text", "Text", "long", ""], ["file", "Attach the file of step", "ref", ""]] },
  { t: "bot", g: "Machines", n: "Open a tool or the robot", d: "Opens the right tool with the data copied; you finish there and tap Done", act: "robot", f: [["page", "Tool page", "text", ""], ["text", "What to do there", "long", ""], ["copy", "Copy this for me", "ref", ""]] },
  { t: "hook", g: "Machines", n: "Send to another system", d: "Posts the result to an https address (Power Automate, Google Sheets …)", act: "hook", f: [["url", "Address", "text", ""], ["use", "What to send", "ref", ""]] },
  { t: "wait", g: "Machines", n: "Wait", d: "Goes on after some hours or at a time", act: "", f: [["hrs", "Hours", "num", 24], ["at", "or at (HH:MM, next time)", "text", ""]] },
];
const ST = Object.fromEntries(STEPS.map((x) => [x.t, x]));
const F_IN = ["file", "text", "long", "num", "date", "pick"];

// ------------------------------------------------------------------ cleaning a process, and what is wrong with it
export function cleanProc(p, old) {
  const x = Object.assign({}, old || {}); p = p || {};
  x.name = s(p.name, 80) || x.name || "New process"; x.goal = txt(p.goal != null ? p.goal : x.goal, 1200); x.share = ["me", "ho", "all"].includes(p.share) ? p.share : x.share || "me"; x.on = p.on !== false;
  const g = p.trig || x.trig || {}; x.trig = { k: ["hand", "time", "link"].includes(g.k) ? g.k : "hand", days: arr(g.days, 7, (d) => (+d >= 0 && +d <= 6 ? +d : null)), at: /^\d{1,2}:\d{2}$/.test(g.at || "") ? g.at : "09:00", token: (x.trig && x.trig.token) || "" }; if (x.trig.k === "time" && !x.trig.days.length) x.trig.days = [1, 2, 3, 4, 5, 6];
  const ks = new Set(); x.ins = arr(p.ins || x.ins, 12, (i, k) => { const id = (s(i && i.k, 20).replace(/[^\w]/g, "") || "in" + (k + 1)).toLowerCase(); if (ks.has(id)) return null; ks.add(id); return { k: id, n: s(i.n, 80) || "Input " + (k + 1), t: F_IN.includes(i.t) ? i.t : "text", req: i.req !== false, opts: arr(i.opts, 20, (o) => s(o, 60)) }; });
  const raw = arr(p.steps || x.steps, 40, (q) => (q && ST[q.t] ? q : null)), map = {}; raw.forEach((q, i) => { map[String(q.id || "s" + (i + 1))] = "s" + (i + 1); });
  const re = (v) => String(v).replace(/\{\{\s*([\w]+)((?:\.[\w]+)?)\s*\}\}/g, (m, a, b) => "{{" + (map[a] || a) + b + "}}");
  x.steps = raw.map((q, i) => { const D = ST[q.t], c = {}, c0 = q.c && typeof q.c === "object" ? q.c : {}; D.f.forEach(([k, , kind, def]) => { let v = c0[k]; if (kind === "pick") { const L = def.map((o) => o[0]); c[k] = L.includes(v) ? v : L[0]; } else if (kind === "num") { v = +v; c[k] = isFinite(v) && c0[k] != null && c0[k] !== "" ? Math.max(0, Math.min(10000, v)) : def; } else if (kind === "who") c[k] = arr(Array.isArray(v) ? v : v ? [v] : def, 30, (w) => s(w, 80)); else if (kind === "states") c[k] = arr(v, 40, (w) => s(w, 40)); else c[k] = re(txt(v != null ? v : def, 4000)); });
    if (q.t === "ok" || q.t === "form" || q.t === "tell") { if (!c.who.length) c.who = ["me"]; }
    return { id: "s" + (i + 1), t: q.t, n: s(q.n, 90) || D.n, c, bad: ["stop", "skip"].includes(q.bad) ? q.bad : "stop" }; });
  return x;
}
export function refs(st) { const out = []; Object.values(st.c || {}).forEach((v) => { String(typeof v === "string" ? v : "").replace(/\{\{\s*(\w+)(?:\.(\w+))?\s*\}\}/g, (m, a, b) => { out.push([a, b || ""]); return m; }); }); return out; }
export function problems(p) {   // [{ s: step id or "", lvl: bad | warn, m }]
  const out = [], ins = new Set((p.ins || []).map((i) => i.k)), ids = (p.steps || []).map((q) => q.id), bad = (sid, m) => out.push({ s: sid, lvl: "bad", m }), warn = (sid, m) => out.push({ s: sid, lvl: "warn", m });
  if (!(p.steps || []).length) bad("", "Add at least one step.");
  (p.steps || []).forEach((q, i) => {
    refs(q).forEach(([a, b]) => { if (a === "in") { if (!ins.has(b)) bad(q.id, "Uses the input “" + b + "”, which isn't in the start form."); } else if (a === "run" || a === "item") { } else if (!ids.includes(a)) bad(q.id, "Uses the result of “" + a + "”, which doesn't exist."); else if (ids.indexOf(a) >= i) bad(q.id, "Uses the result of step " + (ids.indexOf(a) + 1) + ", which comes later."); });
    ST[q.t].f.forEach(([k, l, kind]) => { if (kind === "ref" && !q.c[k] && !["each", "file", "copy", "use"].includes(k)) bad(q.id, "“" + l + "” is empty."); });
    if (q.t === "ai" && !q.c.q) bad(q.id, "Say what the AI should do."); if (q.t === "msg" && !q.c.text) bad(q.id, "The message is empty."); if (q.t === "web" && !q.c.q) bad(q.id, "Say what to search for."); if (q.t === "report" && !q.c.name) bad(q.id, "Name the saved report.");
    if (q.t === "hook" && !/^https:\/\//.test(q.c.url)) bad(q.id, "The address must start with https://"); if (q.t === "mail" && !/@/.test(q.c.to)) bad(q.id, "Add at least one e-mail address."); if (q.t === "form" && !q.c.fields.trim()) bad(q.id, "Add at least one question.");
    if ((q.t === "tell" || q.t === "board") && !p.steps.slice(0, i).some((y) => y.t === "ok")) warn(q.id, "No approval before this step. Relay will ask you before it goes out.");
  });
  return out;
}

// ------------------------------------------------------------------ results of earlier steps in texts
const tsv = (t, n) => (t && t.head ? t.head.join(" | ") + "\n" + (t.rows || []).slice(0, n || 200).map((r) => r.join(" | ")).join("\n") + ((t.rows || []).length > (n || 200) ? "\n… " + t.rows.length + " rows in all" : "") : "");
export const outText = (o, n) => (o == null ? "" : o.text ? o.text : o.table ? tsv(o.table, n) : o.vals ? Object.entries(o.vals).map(([k, v]) => k + ": " + v).join("\n") : o.file ? o.file.name : "");
function valOf(R, a, b) {
  if (a === "in") { const v = R.in[b]; if (v && v.file) return outText(R.out["in." + b]) || v.name; return v == null ? "" : String(v); }
  if (a === "run") return { date: istDay(R.at), time: istTime(R.at), by: R.by, name: R.name, no: R.id.slice(-6).toUpperCase() }[b] || "";
  if (a === "item") return R.item ? (b === "table" ? tsv(R.item.table, 200) : b === "name" || !b ? R.item.k : "") : "";
  const o = R.out[a]; if (!o) return ""; if (b === "rows") return String(((o.table || {}).rows || []).length); if (b === "table") return tsv(o.table, 400); if (b === "file") return (o.file || {}).name || ""; if (b === "link") return (o.link || {}).page || ""; if (o.vals && b && b !== "text") return String(o.vals[b] == null ? "" : o.vals[b]);
  return outText(o);
}
export const fill = (R, v) => String(v == null ? "" : v).replace(/\{\{\s*(\w+)(?:\.(\w+))?\s*\}\}/g, (m, a, b) => valOf(R, a, b || ""));
const refOne = (R, v) => { const m = String(v || "").trim().match(/^\{\{\s*(\w+)(?:\.(\w+))?\s*\}\}$/); if (!m) return null; return m[1] === "in" ? R.out["in." + m[2]] || (R.in[m[2]] != null && !R.in[m[2]].file ? { text: String(R.in[m[2]]) } : null) : R.out[m[1]] || null; };
const tableOf = (R, v) => { const o = refOne(R, v); return o && o.table ? o.table : null; };

// ------------------------------------------------------------------ doing one step
async function readIn(ctx, R, k) {   // an uploaded file → text + table (PDF and pictures are read by the AI)
  const v = R.in[k]; if (!v || !v.file || R.out["in." + k]) return R.out["in." + k];
  const F = await ctx.store.get("rly:f:" + v.file); if (!F) throw new Error("The file “" + v.name + "” isn't there any more");
  const X = readFiles([F]); let text = X.text.replace(/^\s*=== FILE .*? ===\n/, "").trim(); const T = X.tables.sort((a, b) => b.rows.length - a.rows.length)[0];
  if (X.media.length) {
    if (!(ctx.env && ctx.env.__AIR)) throw new Error("Reading a PDF or picture needs a key in the AI Router");
    const r = await routerChat(ctx.env.__AIR, { task: "vision", pdf: /^data:application\/pdf/.test(X.media[0]), system: "You read business documents exactly. Write out ALL the text, top to bottom, page by page; keep every table as rows with cells separated by ' | '. Never summarise, never add anything.", messages: [{ role: "user", content: "Write out the whole document." }], images: X.media, maxTokens: 8000, temperature: 0 }, ctx.aiFetch, { budgetMs: 120000, callMs: 90000, log: ctx.env.__AIRLOG });
    if (!r.ok) throw new Error("The AI couldn't read “" + v.name + "”: " + s(r.error, 120)); text = (text + "\n" + r.text).trim();
  }
  if (!text && !T) throw new Error("“" + v.name + "” couldn't be read" + (X.notes[0] ? " (" + X.notes[0] + ")" : ""));
  return (R.out["in." + k] = { text: text.slice(0, 60000), table: T ? { name: T.name, head: T.head.slice(0, 40), rows: T.rows.slice(0, 5000) } : null });
}
const lowN = (v) => String(v == null ? "" : v).toLowerCase().trim();
function colOf(t, c) { const n = lowN(c); if (!n) return -1; let i = t.head.findIndex((h) => lowN(h) === n); if (i < 0) i = t.head.findIndex((h) => lowN(h).includes(n) || (lowN(h).length > 2 && n.includes(lowN(h)))); return i; }
const test = (v, op, b) => { const x = num(v), y = num(b); if (op === "gt") return x != null && y != null && x > y; if (op === "lt") return x != null && y != null && x < y; if (op === "eq") return x != null && y != null ? x === y : lowN(v) === lowN(b); if (op === "ne") return !(x != null && y != null ? x === y : lowN(v) === lowN(b)); if (op === "has") return lowN(v).includes(lowN(b)); if (op === "no") return !lowN(v).includes(lowN(b)); if (op === "some") return !!lowN(v); if (op === "none") return !lowN(v); return true; };
export function tableStep(t, c) {
  let rows = t.rows.slice(), head = t.head.slice(), note1 = "";
  if (c.op && c.col) { const i = colOf(t, c.col); if (i < 0) throw new Error("There is no column “" + c.col + "”. Columns: " + t.head.slice(0, 12).join(", ")); rows = rows.filter((r) => test(r[i], c.op, c.val)); }
  if (c.by) { const g = colOf(t, c.by), k = c.sum ? colOf(t, c.sum) : -1; if (g < 0) throw new Error("There is no column “" + c.by + "”. Columns: " + t.head.slice(0, 12).join(", ")); if (c.sum && k < 0) throw new Error("There is no column “" + c.sum + "”."); const M = new Map(); rows.forEach((r) => { const z = String(r[g] == null ? "" : r[g]).trim() || "(empty)", m = M.get(z) || [0, 0]; m[0]++; if (k >= 0) m[1] += num(r[k]) || 0; M.set(z, m); }); head = k >= 0 ? [t.head[g], t.head[k] + " (total)", "Rows"] : [t.head[g], "Rows"]; rows = [...M].map(([z, m]) => (k >= 0 ? [z, Math.round(m[1] * 100) / 100, m[0]] : [z, m[0]])); rows.sort((a, b) => (c.dir === "asc" ? a[1] - b[1] : b[1] - a[1])); }
  else if (c.sum) { const k = colOf(t, c.sum); if (k < 0) throw new Error("There is no column “" + c.sum + "”."); rows.sort((a, b) => ((num(a[k]) || 0) - (num(b[k]) || 0)) * (c.dir === "asc" ? 1 : -1)); note1 = "Total of " + t.head[k] + ": " + (Math.round(rows.reduce((x, r) => x + (num(r[k]) || 0), 0) * 100) / 100).toLocaleString("en-IN"); }
  const all = rows.length; if (c.top > 0) rows = rows.slice(0, c.top);
  return { table: { name: t.name || "Table", head, rows }, msg: (note1 ? note1 + ". " : "") + all.toLocaleString("en-IN") + " rows" + (c.top > 0 && all > c.top ? ", first " + c.top + " kept" : "") };
}
const AI_SYS = `You are one step inside a business process of an office in India (sales, finance, HR, IT, operations). Do exactly what the step asks, using ONLY the material given. Never invent names, numbers, dates or rules. If something needed is missing, say what is missing. Write plain, short, professional language in the language the step asks for (else English). No emojis.`;
async function aiStep(ctx, R, c, extra) {
  const q = fill(R, c.q), want = c.out === "table" ? 'Return ONLY JSON: {"head":["…"],"rows":[["…"]]}' + (c.cols ? " with exactly these columns: " + c.cols : "") + ". Max 300 rows." : c.out === "yes" ? 'Return ONLY JSON: {"yes":true,"why":"one sentence"}' : "Answer with the finished text only: no introduction, no comments about the task.";
  const used = refs({ c: { q: c.q } }).length, data = extra || (used ? "(the material is in the task)" : lastText(R));
  if (c.out === "text" || !c.out) { const r = await ctx.askAI(ctx.env, "TASK: " + q + "\n" + want, data, [], ctx.aiFetch, { system: AI_SYS, label: "MATERIAL", raw: true, maxTokens: 3500, ctxMax: 60000, qMax: 60000, task: "think", budgetMs: 100000, callMs: 60000 }); if (!r || !r.ok) throw new Error((r && r.error) || "The AI is busy"); return { text: txt(String(r.text).replace(/^```\w*\n?|```$/g, ""), 30000) }; }
  const r = await aiJson(ctx, "TASK: " + q + "\n" + want, data, AI_SYS, { maxTokens: 6000, qMax: 60000, label: "MATERIAL" }); if (!r.ok) throw new Error(r.error);
  if (c.out === "yes") return { text: (r.j.yes ? "Yes. " : "No. ") + s(r.j.why, 600), vals: { yes: r.j.yes ? "yes" : "no", why: s(r.j.why, 600) } };
  const T = { name: "Result", head: arr(r.j.head, 20, (x) => s(x, 60)), rows: arr(r.j.rows, 300, (x) => (Array.isArray(x) ? x.slice(0, 20).map((y) => (typeof y === "number" ? y : s(y, 400))) : null)) }; if (!T.head.length) throw new Error("The AI gave no table"); return { table: T };
}
function lastText(R) { const ks = Object.keys(R.out), k = ks[ks.length - 1]; return k ? outText(R.out[k], 200) : ""; }
async function saveFile(ctx, name, mime, buf) { const id = nid("f"); await ctx.store.set("rly:f:" + id, { name, mime, b64: buf.toString("base64"), at: Date.now() }); return { id, name, mime, size: buf.length }; }
const safeName = (v) => s(v, 70).replace(/[\\/:*?"<>|#%&{}$!'@+`=]+/g, " ").replace(/\s+/g, " ").trim() || "File";
export async function whoIs(ctx, R, L) {   // who → users; "me" · "ho" · "states" · "state:Bihar" · "admin:name" · "link"
  const P = await people(ctx.store), out = new Set(); let link = false;
  for (const w of L) { if (w === "me") out.add(R.u); else if (w === "ho") P.ho.forEach((u) => out.add(u)); else if (w === "states") Object.values(P.st).forEach((x) => x.forEach((u) => out.add(u))); else if (/^state:/.test(w)) { const n = w.slice(6); if (P.ho.length + 1 && P.st[n]) P.st[n].forEach((u) => out.add(u)); else out.add(w); } else if (w === "link") link = true; else if (/^(admin|state):/.test(w)) out.add(w); }
  return { users: [...out].filter((u) => /^(admin|state):[a-z0-9 ._-]{3,30}$/.test(u)), link };
}
export async function sendMail(ctx, to, subject, text, files) {
  let e = ctx.env || {}; if (!(e.BREVO_API_KEY && e.OTP_FROM_EMAIL)) { const c = await ctx.store.get("config:email"); if (c && c.apiKey && c.from) e = Object.assign({}, e, { BREVO_API_KEY: c.apiKey, OTP_FROM_EMAIL: c.from, OTP_FROM_NAME: c.name || "" }); }
  if (!(e.BREVO_API_KEY && e.OTP_FROM_EMAIL)) return { ok: false, error: "E-mail isn't set up in the BI app yet (Account security → E-mail)." };
  const L = [...new Set(String(to).split(/[\s,;]+/).map((x) => x.trim().toLowerCase()).filter((x) => /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(x)))].slice(0, 50); if (!L.length) return { ok: false, error: "No valid e-mail address." };
  const h = (v) => String(v).replace(/[<>&]/g, (x) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[x])), body = { sender: { name: e.OTP_FROM_NAME || "vivo BI", email: e.OTP_FROM_EMAIL }, to: L.map((x) => ({ email: x })), subject: s(subject, 200) || "From vivo BI", htmlContent: '<div style="font:14px/1.6 Arial,sans-serif;color:#1b1f3b;white-space:pre-line">' + h(txt(text, 20000)) + "</div>" };
  const A = (files || []).filter(Boolean).slice(0, 5).map((f) => ({ name: f.name, content: f.b64 })); if (A.length) body.attachment = A;
  try { const r = await (ctx.mailFetch || ctx.apiFetch || fetch)("https://api.brevo.com/v3/smtp/email", { method: "POST", headers: { "content-type": "application/json", accept: "application/json", "api-key": e.BREVO_API_KEY }, body: JSON.stringify(body) }); if (r.ok) return { ok: true, n: L.length }; let m = ""; try { m = (await r.json()).message || ""; } catch (x) { } return { ok: false, error: "The mail service answered " + r.status + (m ? ": " + s(m, 120) : "") }; } catch (x) { return { ok: false, error: "The mail service couldn't be reached" }; }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function doStep(ctx, R, st) {   // → an output, or { wait: … } when a person or time is needed
  const { store } = ctx, c = st.c, F = (k) => fill(R, c[k]), need = (k) => { const v = F(k).trim(); if (!v) throw new Error("There is nothing to work on: “" + (ST[st.t].f.find((x) => x[0] === k) || [])[1] + "” is empty."); return v; };
  switch (st.t) {
    case "read": { const o = refOne(R, c.from); if (o) return { text: o.text || tsv(o.table, 400), table: o.table || null }; throw new Error("No file was given."); }
    case "report": {
      const L = (await store.get("vai:rep:" + R.u)) || [], n = lowN(F("name")), r = L.find((x) => lowN(x.name) === n) || L.find((x) => lowN(x.name).includes(n) || n.includes(lowN(x.name))); if (!r) throw new Error("No saved vWork report is called “" + F("name") + "”. Saved: " + (L.map((x) => x.name).slice(0, 8).join(", ") || "none yet") + ".");
      const days = (await store.get("vai:snapi:" + R.u + ":" + r.rid)) || []; if (!days.length) throw new Error("“" + r.name + "” hasn't been read yet. Open vWork with the AI panel or run Autopilot once."); const S0 = await store.get("vai:snap:" + R.u + ":" + r.rid + ":" + days[0]);
      return { table: { name: r.name, head: S0.head, rows: S0.rows.slice(0, 5000) }, msg: r.name + ", read on " + days[0] + ", " + S0.rows.length.toLocaleString("en-IN") + " rows", warn: days[0] < istDay(Date.now()) ? "The newest read is from " + days[0] + "." : "" };
    }
    case "logs": {
      const { findImeis } = await import("./logjudge.mjs"), im = [...new Set(need("imeis").match(/\b\d{15}\b/g) || [])]; if (!im.length) throw new Error("No 15-digit IMEI was found."); const X = await findImeis(store, im, { ms: 60000 });
      const rows = im.slice(0, 25).map((i) => { const h = X.hits.filter((y) => y.imei === i), l = h[h.length - 1], v = X.evd.filter((y) => y.imei === i).pop(); return [i, l ? l.partner : v ? v.finance : "", l ? l.api : "", l ? l.time : "", l ? (l.st === "ok" ? "Success" : l.st === "fail" ? "Failed" : "No answer") : "Not in the saved logs", l ? l.msg || l.err || "" : "", l && l.st === "fail" ? l.fix || l.why || "" : "", v ? v.at || "not activated" : ""]; });
      return { table: { name: "IMEI look-up", head: ["IMEI", "Partner", "API", "Time", "Result", "vivo's answer", "What to do", "Activation"], rows }, msg: im.length > 25 ? "First 25 of " + im.length + " IMEIs" : im.length + " IMEI" + (im.length > 1 ? "s" : "") + " looked up" };
    }
    case "web": { const { webSearch } = await import("./vai-agent.mjs"); return { text: txt(await webSearch(ctx.env, need("q"), ctx.aiFetch), 8000) }; }
    case "ai": {
      const src = c.each ? refOne(R, c.each) : null;
      if (src && src.groups) { const G = src.groups.slice(0, 40), out = await pool(G, 4, async (g) => { const R2 = Object.assign({}, R, { item: g }); try { const o = await aiStep(ctx, R2, c, "GROUP: " + g.k + "\n" + tsv(g.table, 150)); return { k: g.k, text: outText(o), table: g.table }; } catch (e) { return { k: g.k, text: "", err: s(e.message, 160), table: g.table }; } }); if (out.every((x) => x.err)) throw new Error(out[0].err); return { groups: out, text: out.map((x) => x.k + ":\n" + (x.text || "(not written: " + x.err + ")")).join("\n\n"), msg: out.filter((x) => !x.err).length + " of " + out.length + " pieces written" }; }
      return aiStep(ctx, R, c);
    }
    case "num": {
      const T = tableOf(R, c.from); if (!T) throw new Error("“Table” has no table in it."); const { smartAsk } = await import("./vai-calc.mjs");
      const r = await smartAsk({ store, env: ctx.env, aiFetch: ctx.aiFetch, routerChat, askAI: ctx.askAI, sha: (x) => x }, { tables: [{ name: T.name || "Table", head: T.head, rows: T.rows }], images: [], text: "" }, need("q"), true); if (!r || !r.text) throw new Error("The AI couldn't plan this calculation. Say it with the column names: " + T.head.slice(0, 10).join(", "));
      return { text: txt(r.text, 8000) };
    }
    case "table": { const T = tableOf(R, c.from); if (!T) throw new Error("“Table” has no table in it."); return tableStep(T, Object.assign({}, c, { val: F("val"), col: F("col"), by: F("by"), sum: F("sum") })); }
    case "split": { const T = tableOf(R, c.from); if (!T) throw new Error("“Table” has no table in it."); const i = colOf(T, F("by")); if (i < 0) throw new Error("There is no column “" + F("by") + "”. Columns: " + T.head.slice(0, 12).join(", ")); const M = new Map(); T.rows.forEach((r) => { const k = String(r[i] == null ? "" : r[i]).trim() || "(empty)"; if (!M.has(k)) M.set(k, []); M.get(k).push(r); }); const G = [...M].slice(0, Math.max(1, Math.min(40, c.max || 30))).map(([k, rows]) => ({ k, table: { name: k, head: T.head, rows: rows.slice(0, 400) } })); return { groups: G, table: { name: "Pieces", head: [T.head[i], "Rows"], rows: [...M].map(([k, r]) => [k, r.length]) }, msg: M.size + " groups" + (M.size > G.length ? ", first " + G.length + " used" : "") }; }
    case "if": { const o = refOne(R, c.a), v = ["some", "none"].includes(c.op) && o && o.table ? (o.table.rows.length ? "x" : "") : F("a"), yes = test(c.op === "gt" || c.op === "lt" ? (v.match(/-?[\d,]+(?:\.\d+)?/) || [v])[0] : v, c.op, F("b")); return { text: yes ? "Yes" : "No", vals: { yes: yes ? "yes" : "no" }, go: yes ? "" : c.else, msg: yes ? "The rule fits" : "The rule doesn't fit" }; }
    case "zh": {
      const r = await callTool(ctx, R.u, { action: "mb-msg", text: need("text").slice(0, 7000), tone: c.tone }); if (!r.ok) throw new Error(r.error); let j = null; for (let i = 0; i < 75; i++) { j = await store.get("mb:j:" + r.job); if (j && j.st !== "run") break; await sleep(i < 5 ? 800 : 2000); }
      if (!j || j.st !== "done") throw new Error((j && j.err) || "The translation took too long"); const P = j.part || {}; return { text: P.out, msg: P.dir === "out" ? (P.chk === "same" ? "Read back: says the same" : P.chk === "diff" ? "Read back differs: " + P.diff : "Not read back") : "From Chinese", warn: P.chk === "diff" ? P.diff : "", vals: P.back ? { back: P.back } : null };
    }
    case "file": {
      const title = F("title") || R.name, T = refs({ c: { u: c.use } }).map(([a, b]) => R.out[a === "in" ? "in." + b : a]).filter((o) => o && o.table).map((o) => o.table), nm = safeName(title), hasUse = String(c.use || "").trim(), text = hasUse ? fill(R, String(c.use).replace(/\{\{\s*(\w+)(?:\.(\w+))?\s*\}\}/g, (m, a, b) => { const o = R.out[a === "in" ? "in." + b : a]; return o && o.table && !o.text && b !== "text" ? "" : m; })) : lastText(R); let buf;
      if (c.fmt === "xlsx") { const S1 = (T.length ? T : cleanTables([{ name: "Text", head: ["Text"], rows: text.split("\n").filter((l) => l.trim()).map((l) => [l]) }])).slice(0, 10); buf = xlsxFile(S1.map((t) => ({ name: t.name || "Table", rows: [t.head].concat(t.rows) }))); }
      else if (c.fmt === "csv") { const t = T[0]; if (!t) throw new Error("CSV needs a table."); const q1 = (v) => { v = String(v == null ? "" : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }; buf = Buffer.from("\ufeff" + [t.head].concat(t.rows).map((r) => r.map(q1).join(",")).join("\r\n"), "utf8"); }
      else { const doc = { title, foot: "vivo BI", sub: istDay(Date.now()), text, tables: T.slice(0, 6).map((t) => ({ name: t.name || "", head: t.head, rows: t.rows.slice(0, 500) })) }; if (c.fmt === "pdf" && /[^\x00-\xff\u2010-\u2027\u20ac\u20b9\u2022]/.test(text + title)) { buf = docxFile(doc); return { file: await saveFile(ctx, nm + ".docx", MIME.docx, buf), msg: "Made as Word: the PDF maker can't write Hindi or Chinese letters" }; } buf = c.fmt === "pdf" ? pdfFile(doc) : docxFile(doc); }
      return { file: await saveFile(ctx, nm + "." + c.fmt, MIME[c.fmt], buf), msg: nm + "." + c.fmt };
    }
    case "diff": { const r = await callTool(ctx, R.u, { action: "cs-diff", old: need("old"), new: need("new") }); if (!r.ok) throw new Error(r.error); const d = r.diff; return { text: d.summary, table: { name: "What changed", head: ["Area", "Before", "After", "Who is affected"], rows: d.changes.map((x) => [x.area, x.before, x.after, x.impact]) }, msg: d.changes.length + " changes" }; }
    case "less": {
      const r = await callTool(ctx, R.u, { action: "cs-lesson", text: need("from"), audience: F("who"), nq: 6 }); if (!r.ok) throw new Error(r.error); let j = null; for (let i = 0; i < 90; i++) { j = await store.get("cs:job:" + r.job); if (j && (j.state === "done" || j.state === "err")) break; await sleep(i < 5 ? 800 : 2000); }
      if (!j || j.state !== "done") throw new Error((j && j.state === "err" && j.msg) || "Writing the lesson took too long"); const v = await callTool(ctx, R.u, { action: "cs-save", langs: { en: j.lesson }, pub: false, src: need("from") }); if (!v.ok) throw new Error(v.error); return { text: j.lesson.title + "\n" + txt(j.lesson.summary, 1500), link: { page: "circular.html", n: "Open the lesson" }, msg: "Saved as a draft lesson with " + (j.lesson.quiz || []).length + " quiz questions" };
    }
    case "rules": { const r = await callTool(ctx, R.u, { action: "sc-parse", text: need("from"), fileName: R.name }); if (!r.ok) throw new Error(r.error); const v = await callTool(ctx, R.u, { action: "sc-save", scheme: r.scheme }); if (!v.ok) throw new Error(v.error); return { text: s(r.scheme.name, 120) + "\n" + (r.scheme.rules || []).map((x, i) => i + 1 + ". " + s(x.name || x.type, 120)).join("\n"), link: { page: "schemecalc.html", n: "Open the payout calculator" }, msg: (r.scheme.rules || []).length + " rules, saved as your own draft. Check them before you use them." }; }
    case "min": { const r = await callTool(ctx, R.u, { action: "meet-make", text: need("from"), title: R.name }); if (!r.ok) throw new Error(r.error); const m = r.meet; return { text: m.summary + (m.decisions.length ? "\n\nDecisions:\n" + m.decisions.map((x) => "- " + x).join("\n") : ""), table: { name: "Actions", head: ["Task", "Owner", "State", "Due", "Priority"], rows: m.actions.map((x) => [x.task, x.owner, x.state, x.due, x.priority]) }, link: { page: "meet.html", n: "Open the meeting" }, msg: m.actions.length + " actions" }; }
    case "itr": { const r = await callTool(ctx, R.u, { action: "itb-make", text: need("from") }); if (!r.ok) throw new Error(r.error); const q = r.item.req; return { text: r.item.no + " " + q.title_en + "\n" + q.title_zh + "\n\n" + q.expected_en + "\n" + q.expected_zh + "\n\n" + q.details_en.map((x, i) => i + 1 + ". " + x + (q.details_zh[i] ? "\n   " + q.details_zh[i] : "")).join("\n"), link: { page: "itbridge.html", n: "Open the requirement" }, vals: { no: r.item.no }, msg: r.item.no + " saved as a draft" }; }
    case "todo": { const due = Date.now() + Math.max(0, c.days) * 864e5, r = await callTool(ctx, R.u, { action: "vai-ag-task", op: "add", title: need("title"), note: F("note"), due }); if (!r.ok) throw new Error(r.error); return { text: F("title"), msg: "Due " + istDay(due), link: { page: "portalbot-ai.html#todo", n: "Open your to-dos" } }; }
    case "ok": case "form": case "msg": case "bot": return { wait: { k: st.t } };
    case "tell": { const W = await whoIs(ctx, R, c.who); if (!W.users.length) throw new Error("Nobody was found to notify."); await pool(W.users.slice(0, 400), 20, (u) => news(store, u, F("title") || R.name, F("text"), "relay.html#run=" + R.id)); return { text: F("title") + "\n" + F("text"), msg: W.users.length + " people notified" }; }
    case "board": { const r = await callTool(ctx, R.u, { action: "board-save", notice: { title: need("title"), body: F("text"), level: c.level, states: c.states, to: istDay(Date.now() + 7 * 864e5) } }); if (!r.ok) throw new Error(r.error); return { text: F("title"), msg: "On the notice board for 7 days" + (c.states.length ? ", " + c.states.length + " states" : ", all states"), link: { page: "calendar.html#board", n: "Open the notice board" } }; }
    case "mail": { const o = c.file ? refOne(R, c.file) : null, f = o && o.file ? await store.get("rly:f:" + o.file.id) : null, r = await sendMail(ctx, F("to"), F("subject"), F("text"), f ? [f] : []); if (!r.ok) throw new Error(r.error); return { text: F("subject"), msg: "Sent to " + r.n + " address" + (r.n > 1 ? "es" : "") + (f ? " with " + f.name : "") }; }
    case "hook": {
      const url = F("url").trim(); let h = ""; try { h = new URL(url).hostname; } catch (e) { } if (!/^https:\/\//.test(url) || !/\./.test(h) || /localhost|^(127|10|0)\.|^192\.168\.|^169\.254\.|^172\.(1[6-9]|2\d|3[01])\.|\.(local|internal)$|^\[/i.test(h)) throw new Error("This address isn't allowed. Use a public https:// address.");
      const o = refOne(R, c.use), body = { process: R.name, run: R.id, at: istTime(Date.now()), text: o ? outText(o, 1000) : F("use"), head: o && o.table ? o.table.head : undefined, rows: o && o.table ? o.table.rows.slice(0, 2000) : undefined }, ac = new AbortController(), tm = setTimeout(() => ac.abort(), 15000);
      try { const r = await (ctx.aiFetch || fetch)(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: ac.signal, redirect: "manual" }); clearTimeout(tm); if (!r || r.status >= 400) throw new Error("The other system answered " + (r && r.status)); return { text: "HTTP " + r.status, msg: "Taken by " + h }; } catch (e) { clearTimeout(tm); throw new Error(e.name === "AbortError" ? h + " didn't answer in 15 seconds" : e.message); }
    }
    case "wait": { let at = Date.now() + Math.max(0.02, c.hrs || 0) * 36e5; const m = String(c.at || "").match(/^(\d{1,2}):(\d{2})$/); if (m) { at = Date.parse(istDay(Date.now()) + "T00:00:00Z") - IST + (+m[1] * 60 + +m[2]) * 6e4; if (at <= Date.now()) at += 864e5; } return { wait: { k: "wait", till: at } }; }
  }
  throw new Error("Unknown step");
}

// ------------------------------------------------------------------ running a process
const short = (o) => (o ? { text: txt(o.text, 6000), table: o.table ? { name: o.table.name, head: o.table.head, rows: o.table.rows.slice(0, 60), n: o.table.rows.length } : null, groups: o.groups ? o.groups.slice(0, 40).map((g) => ({ k: g.k, text: txt(g.text, 2500), n: g.table ? g.table.rows.length : 0, err: g.err || "" })) : null, file: o.file || null, link: o.link || null, vals: o.vals || null, msg: o.msg || "", warn: o.warn || "" } : null);
export async function newRun(ctx, P, u, by, input) {
  const { store } = ctx, R = { id: nid("r"), pid: P.id, name: P.name, u, by, at: Date.now(), st: "run", cur: 0, ins: P.ins, steps: P.steps, in: input || {}, out: {}, log: [], wait: null, due: "" };
  await store.set("rly:r:" + R.id, R);
  for (const [k, n] of [["rly:ri:" + u, 80], ["rly:all", 300]]) { const L = (await store.get(k)) || []; L.unshift(R.id); await store.set(k, L.slice(0, n)); }
  const p = await store.get("rly:p:" + P.id); if (p) { p.runs = (p.runs || 0) + 1; p.last = R.at; await store.set("rly:p:" + P.id, p); }
  await startWork(ctx, [{ kind: "relay", ref: R.id }]); return R;
}
async function waitFor(ctx, R, st, W) {   // someone must do something: approval, form, message, tool
  const { store } = ctx, c = st.c, w = { k: W.k, at: Date.now(), n: 0, till: W.till || 0 };
  if (W.k === "wait") { w.txt = "Goes on at " + istTime(W.till); R.wait = w; R.st = "wait"; R.due = await later(store, "relay", R.id, W.till, R.due); return; }
  const go = W.k === "go", text = go ? W.text : fill(R, c.text), P = go || W.k === "msg" || W.k === "bot" ? { users: [R.u], link: false } : await whoIs(ctx, R, c.who);
  if (!P.users.length && !P.link) P.users = [R.u];
  const acts = go ? [["yes", "Do it"], ["no", "Don't"]] : W.k === "ok" ? [["yes", "Approve"], ["no", "Reject"]] : W.k === "form" ? [["yes", "Send"]] : W.k === "msg" ? [["yes", "I've sent it"], ["no", "Don't send"]] : [["yes", "Done"], ["no", "Couldn't do it"]];
  if (P.link) { w.token = randomBytes(12).toString("hex"); await store.set("rly:tk:" + w.token, { run: R.id, sid: st.id, at: Date.now() }); if (!P.users.length) w.linkOnly = true; }
  Object.assign(w, { text: txt(text, 6000), acts, who: P.users.slice(0, 60), fields: W.k === "form" ? String(c.fields).split("\n").map((x) => s(x, 160)).filter(Boolean).slice(0, 15) : null, msg: W.k === "msg" ? { ch: c.ch, to: fill(R, c.to), text: txt(fill(R, c.text), 8000) } : null, bot: W.k === "bot" ? { page: s(fill(R, c.page), 160), copy: txt(fill(R, c.copy), 20000) } : null });
  const a = await ask(store, { a: "relay", to: P.users.length ? P.users : [R.u], u: R.u, who: R.by, t: (W.k === "msg" ? "Send a message: " : W.k === "bot" ? "Finish in the tool: " : W.k === "form" ? "Details needed: " : "") + st.n + " (" + R.name + ")", d: text, acts: W.k === "form" || W.k === "msg" || W.k === "bot" ? [] : acts, note: W.k === "ok", page: "relay.html#run=" + R.id, ref: { run: R.id, sid: st.id } });
  w.ask = a.id; R.wait = w; R.st = "wait"; const hrs = c.hrs > 0 ? c.hrs : W.k === "ok" || W.k === "form" ? 24 : 0; R.due = await later(store, "relay", R.id, hrs ? Date.now() + hrs * 36e5 : 0, R.due); w.hrs = hrs;
}
export async function runRelay(ctx, id) {
  const { store } = ctx, k = "rly:r:" + id; let R = await store.get(k); if (!R || !["run", "wait", "hold"].includes(R.st)) return R;
  if (R.lock && Date.now() - R.lock < 14 * 60e3) return R;
  if (R.st === "wait") {   // woken by the clock
    const w = R.wait || {}; if (w.k === "wait") { if (w.till > Date.now() + 5000) { R.due = await later(store, "relay", R.id, w.till, ""); await store.set(k, R); return R; } R.out[R.steps[R.cur].id] = { text: "", msg: "Waited" }; mark(R, R.steps[R.cur], "done", "Waited"); R.cur++; R.wait = null; R.st = "run"; }
    else { w.n = (w.n || 0) + 1; for (const u of (w.who || []).slice(0, 40)) await news(store, u, "Reminder: " + R.steps[R.cur].n, R.name + " waits for you since " + istTime(w.at), "relay.html#run=" + R.id); if (w.n >= 2 && !(w.who || []).includes(R.u)) await news(store, R.u, "Still waiting: " + R.steps[R.cur].n, "No answer after " + w.n + " reminders. Open the run to answer yourself or ask someone else.", "relay.html#run=" + R.id); R.due = w.n < 10 && w.hrs ? await later(store, "relay", R.id, Date.now() + w.hrs * 36e5, "") : ""; await store.set(k, R); return R; }
  }
  R.lock = Date.now(); R.st = "run"; R.due = ""; await store.set(k, R);
  const t0 = Date.now();
  try {
    for (const i of R.ins) if (i.t === "file" && R.in[i.k] && R.in[i.k].file && !R.out["in." + i.k]) { const ok = await may(store, "relay", "read", 1); if (!ok.ok) return hold(ctx, R, ok); await readIn(ctx, R, i.k); await store.set(k, R); }
    while (R.cur < R.steps.length) {
      const st = R.steps[R.cur], D = ST[st.t]; if (Date.now() - t0 > 12 * 60e3) { R.lock = 0; await store.set(k, R); await startWork(ctx, [{ kind: "relay", ref: R.id }]); return R; }
      const live = await store.get(k); if (live && live.kill) { R.st = "stop"; R.kill = live.kill; mark(R, st, "stop", "Stopped by " + live.kill); break; }
      let pre = null; if (D.act) { const m = await may(store, "relay", D.act, 1); if (!m.ok) { if (m.stop || m.lim) return hold(ctx, R, m); throw Object.assign(new Error(m.why), { off: 1 }); } const pv = R.steps[R.cur - 1]; if (m.how === "tap" && R.okd !== st.id && !(pv && pv.t === "ok" && R.out[pv.id] && (R.out[pv.id].vals || {}).yes === "yes" && R.out[pv.id].u === R.u) && !["bot"].includes(st.t)) pre = { wait: { k: "go", text: preview(R, st) } }; }
      const a = Date.now(); let o = null, err = null;
      try { o = pre || (await doStep(ctx, R, st)); } catch (e) { err = e; if (!e.off && !["mail", "hook", "tell", "board", "ok", "form"].includes(st.t)) { await sleep(1500); try { o = await doStep(ctx, R, st); err = null; } catch (e2) { err = e2; } } }   // one more try for steps that can safely run twice
      if (err) { const m = s(err.message || err, 400); R.out[st.id] = { text: "", err: m }; mark(R, st, "fail", m, Date.now() - a); if (st.bad === "skip") { R.cur++; await store.set(k, R); continue; } R.st = "fail"; break; }
      if (o.wait) { await waitFor(ctx, R, st, o.wait); mark(R, st, "wait", R.wait.txt || (R.wait.linkOnly ? "Waits for an answer by link" : "Waits for " + (R.wait.who.length === 1 ? await nameOf(store, R.wait.who[0]) : R.wait.who.length + " people")), 0); break; }
      R.out[st.id] = o; mark(R, st, "done", o.msg || "", Date.now() - a); R.okd = ""; R.cur++;
      if (o.go === "stop") { R.cur = R.steps.length; R.end = "The rule in “" + st.n + "” ended the process."; } else if (o.go === "skip") { if (R.steps[R.cur]) { mark(R, R.steps[R.cur], "skip", "Skipped by the rule"); R.cur++; } } else if (o.go === "ask") { R.cur--; await waitFor(ctx, R, st, { k: "go", text: "The rule doesn't fit: “" + st.n + "”. Go on anyway?" }); R.wait.rule = 1; mark(R, st, "wait", "Asks what to do"); break; }
      await store.set(k, R);
    }
    if (R.st === "run" && R.cur >= R.steps.length) R.st = "done";
  } catch (e) { R.st = "fail"; R.err = s(e && e.message, 300); }
  R.lock = 0; R.upd = Date.now(); await store.set(k, R);
  if (["done", "fail", "stop"].includes(R.st)) await finish(ctx, R);
  return R;
}
function mark(R, st, s1, m, ms) { R.log = R.log.filter((x) => !(x.s === st.id && x.st === "wait")); R.log.push({ s: st.id, st: s1, m: s(m, 400), at: Date.now(), ms: ms || 0 }); if (R.log.length > 200) R.log.splice(0, R.log.length - 200); }
function preview(R, st) { const c = st.c, F = (k) => fill(R, c[k]); return st.t === "mail" ? "E-mail to " + F("to") + "\nSubject: " + F("subject") + "\n\n" + F("text") : st.t === "tell" ? "Notification to " + c.who.join(", ") + "\n" + F("title") + "\n" + F("text") : st.t === "board" ? "Notice for " + (c.states.length ? c.states.join(", ") : "all states") + "\n" + F("title") + "\n" + F("text") : st.t === "hook" ? "Send the data to " + F("url") : st.n; }
async function hold(ctx, R, m) { R.st = "hold"; R.lock = 0; R.err = m.why; await ctx.store.set("rly:r:" + R.id, R); const H = (await ctx.store.get("rly:hold")) || []; if (!H.includes(R.id)) { H.push(R.id); await ctx.store.set("rly:hold", H.slice(-200)); } if (m.lim) R.due = await later(ctx.store, "relay", R.id, Date.now() + 36e5, R.due); return R; }
export async function wakeAll(ctx) { const H = (await ctx.store.get("rly:hold")) || []; await ctx.store.set("rly:hold", []); if (H.length) await startWork(ctx, H.map((x) => ({ kind: "relay", ref: x }))); return H.length; }
async function finish(ctx, R) {
  const { store } = ctx; if (R.wait && R.wait.ask) await unask(store, R.wait.ask); R.wait = null; await later(store, "relay", R.id, 0, R.due); R.due = ""; await store.set("rly:r:" + R.id, R);
  const bad = R.log.filter((x) => x.st === "fail").pop();
  await note(store, "relay", { u: R.u, who: R.by, st: R.st === "done" ? "done" : R.st === "fail" ? "fail" : "stop", t: R.name, d: R.st === "done" ? ((n) => n + (n === 1 ? " step" : " steps") + " finished")(R.log.filter((x) => x.st === "done").length) : R.st === "fail" ? "Stopped at “" + ((R.steps.find((x) => bad && x.id === bad.s) || {}).n || "") + "”: " + (bad ? bad.m : R.err || "") : "Stopped by " + (R.kill || "a person"), page: "relay.html#run=" + R.id, ms: Date.now() - R.at });
  await news(store, R.u, R.st === "done" ? "Finished: " + R.name : R.st === "fail" ? "Needs you: " + R.name : "Stopped: " + R.name, R.st === "done" ? "All steps are done. Tap to see the results." : bad ? bad.m : R.err || "", "relay.html#run=" + R.id);
  const p = await store.get("rly:p:" + R.pid); if (p && R.st === "done") { p.ok = (p.ok || 0) + 1; await store.set("rly:p:" + R.pid, p); }
}
export async function decide(ctx, w, D) {   // an answer: from the Control Room, from the run's page or by link
  const { store } = ctx, k = "rly:r:" + (w.ref || {}).run, R = await store.get(k); if (!R) return { ok: false, error: "This run was deleted." }; const W = R.wait, st = R.steps[R.cur]; if (R.st !== "wait" || !W || !st || st.id !== w.ref.sid) return { ok: false, error: "This step was already answered." };
  const yes = D.act === "yes", by = D.who || "Someone", vals = {}; if (W.fields) { const V = D.vals || {}; W.fields.forEach((f, i) => { vals["a" + (i + 1)] = txt(V["a" + (i + 1)], 3000); }); if (!Object.values(vals).some(Boolean)) return { ok: false, error: "Fill in at least one answer." }; }
  if (W.ask) await unask(store, W.ask); if (W.token) await store.delete("rly:tk:" + W.token); R.due = await later(store, "relay", R.id, 0, R.due);
  R.wait = null; R.st = "run"; R.lock = 0;
  if (W.k === "go") { if (W.rule) { if (yes) { R.out[st.id] = { text: "Go on", vals: { yes: "yes" } }; mark(R, st, "done", by + ": go on"); R.cur++; } else { mark(R, st, "stop", by + ": finish here"); R.st = "stop"; R.kill = by; } } else if (yes) { R.okd = st.id; } else { mark(R, st, "skip", by + ": don't do it" + (D.note ? ". " + D.note : "")); R.out[st.id] = { text: "", msg: "Not done" }; R.cur++; } }
  else if (W.fields) { R.out[st.id] = { text: W.fields.map((f, i) => f + ": " + vals["a" + (i + 1)]).join("\n"), vals, table: { name: st.n, head: ["Question", "Answer"], rows: W.fields.map((f, i) => [f, vals["a" + (i + 1)]]) }, by, at: Date.now() }; mark(R, st, "done", "Answered by " + by); R.cur++; }
  else if (yes) { R.out[st.id] = { text: D.note || "", vals: { yes: "yes", note: D.note || "", by }, by, u: D.u || "", at: Date.now() };   // u: only the owner's own approval also counts as the tap for the next step
    mark(R, st, "done", (W.k === "ok" ? "Approved by " : W.k === "msg" ? "Sent by " : "Done by ") + by + (D.note ? ": " + D.note : "")); R.cur++; }
  else { R.out[st.id] = { text: D.note || "", vals: { yes: "no", note: D.note || "", by }, by, at: Date.now() }; const m = (W.k === "ok" ? "Rejected by " : "Not done, " ) + by + (D.note ? ": " + D.note : ""), how = W.k === "ok" ? st.c.no : W.k === "msg" ? "go" : "stop"; mark(R, st, how === "go" ? "skip" : "stop", m); if (how === "go") R.cur++; else if (how === "back" && R.cur > 0) { R.cur = Math.max(0, R.cur - 1); R.back = D.note; } else { R.st = "stop"; R.kill = by; } }
  await store.set(k, R); if (R.st === "stop") { await finish(ctx, R); return { ok: true, run: R.id }; }
  await startWork(ctx, [{ kind: "relay", ref: R.id }]); return { ok: true, run: R.id };
}
// ------------------------------------------------------------------ starting by the clock
export function nextAt(trig, now) { const m = String(trig.at).match(/^(\d{1,2}):(\d{2})$/); if (!m || trig.k !== "time") return 0; for (let i = 0; i < 8; i++) { const d = istDay(now + i * 864e5), at = Date.parse(d + "T00:00:00Z") - IST + (+m[1] * 60 + +m[2]) * 6e4; if (at > now + 30000 && trig.days.includes(new Date(at + IST).getUTCDay())) return at; } return 0; }
export async function startByTime(ctx, pid) {
  const { store } = ctx, P = await store.get("rly:p:" + pid); if (!P || !P.on || P.trig.k !== "time") return;
  if (!(await stopped(store, "relay"))) { const bad = problems(P).filter((x) => x.lvl === "bad"), miss = P.ins.filter((i) => i.req); if (bad.length || miss.length) await news(store, P.owner, "Not started: " + P.name, bad.length ? bad[0].m : "It needs “" + miss[0].n + "” at the start, so it can't start by the clock.", "relay.html#p=" + P.id); else await newRun(ctx, P, P.owner, await nameOf(store, P.owner), {}); }
  P.due = await later(store, "rlystart", P.id, nextAt(P.trig, Date.now()), ""); await store.set("rly:p:" + P.id, P);
}

// ------------------------------------------------------------------ AI builds the chain
const BUILD_SYS = () => `You design office processes for "Relay", part of an internal business app in India. The person describes how a piece of work goes, in English, Hindi or Hinglish. Turn it into a chain of steps made ONLY from the step types below.

STEP TYPES (t: name. what it does. fields):
${STEPS.map((x) => "- " + x.t + ": " + x.n + ". " + x.d + ". Fields: " + x.f.map((f) => f[0] + " (" + f[1] + (f[2] === "pick" ? ": " + f[3].map((o) => o[0] || "''").join(" | ") : f[2] === "ref" ? ", a reference" : "") + ")").join(", ")).join("\n")}

REFERENCES: {{in.key}} = an input of the start form, {{s1}} = the result of step s1, {{s1.table}} = its table, {{s1.rows}} = number of rows, {{run.date}}, {{run.by}}, {{item}} = the group in an "ai" step with "each". Put them inside texts and fields. A step may only use steps before it.
WHO: "me" (the person who starts it), "ho" (all HO admins), "states" (all state teams), "state:Bihar", "link" (anybody by a secure link). Never invent people's names or e-mail addresses: when a name is said, use "me" and put the name in the step's name, and ask about it in "ask".

RULES
- 3 to 12 steps, in the order the work really happens. Every step name is short and says what happens ("Check the bill against the order").
- Files, texts or dates that are needed at the start go in "ins" (t: file | text | long | num | date | pick with opts).
- Put an "ok" step before anything that goes out to other people (tell, board, mail, msg) unless the person says no approval is needed.
- Numbers from tables: "table" or "num", never "ai". Texts: "ai". For one text per state or person: "split", then "ai" with each.
- Messages in vChat, WhatsApp or Outlook: "msg" (the person sends it). "bot" only when the work must be done inside vWork or a portal.
- Write the instructions of "ai" steps completely, with the references they need, the language and the length.
- If the person wants it by the clock: trig {"k":"time","days":[1,2,3,4,5,6],"at":"09:00"} (0 = Sunday); otherwise {"k":"hand"}. A process by the clock can't have required inputs.
- Don't add steps the person didn't ask for or doesn't need. No emojis.
Return ONLY JSON: {"name":"…","goal":"one sentence","trig":{"k":"hand"},"ins":[{"k":"file1","n":"…","t":"file","req":true}],"steps":[{"id":"s1","t":"…","n":"…","c":{…},"bad":"stop|skip"}],"ask":["max 2 short questions, only when the answer changes the process"]}`;
async function build(ctx, b) {
  const q = txt(b.text, 6000); if (q.length < 12) return { ok: false, error: "Say in a few words how the work goes." };
  const old = b.proc ? "THE PROCESS NOW:\n" + JSON.stringify({ name: b.proc.name, goal: b.proc.goal, trig: b.proc.trig, ins: b.proc.ins, steps: (b.proc.steps || []).map((x) => ({ id: x.id, t: x.t, n: x.n, c: x.c, bad: x.bad })) }).slice(0, 20000) + "\n\nCHANGE IT like this: " : "";
  const rep = arr(((await ctx.store.get("vai:rep:" + ctx.app + ":" + ctx.key)) || []), 25, (x) => x.name);
  const r = await aiJson(ctx, old + q, "SAVED VWORK REPORTS: " + (rep.join("; ") || "none"), BUILD_SYS(), { maxTokens: 6000, qMax: 28000, budgetMs: 24000, callMs: 23000, label: "KNOWN" }); if (!r.ok) return { ok: false, error: "The AI is busy (" + s(r.error, 100) + "). Try again in a minute, or start from a ready process." };
  const P = cleanProc(Object.assign({}, r.j, { share: "me" })); if (!P.steps.length) return { ok: false, error: "The AI found no steps in this. Describe the work in the order it happens." };
  return { ok: true, proc: P, ask: arr(r.j.ask, 2, (x) => s(x, 200)), problems: problems(P) };
}

// ------------------------------------------------------------------ actions
export async function myProcs(store, u) { const app = u.slice(0, u.indexOf(":")); return (await pool(await store.list("rly:p:"), 30, (k) => store.get(k))).filter((p) => p && p.on && canSee(p, u, app)).map((p) => ({ id: p.id, name: p.name, goal: p.goal })); }
const canSee = (P, u, app) => P.owner === u || P.share === "all" || (P.share === "ho" && app === "admin");
const card = (P, u) => ({ id: P.id, name: P.name, goal: P.goal, by: P.by, mine: P.owner === u, share: P.share, on: P.on, trig: P.trig, n: P.steps.length, ts: P.steps.map((x) => x.t), runs: P.runs || 0, ok: P.ok || 0, last: P.last || 0, upd: P.upd, next: P.due ? +P.due.split(":")[2] : 0, bad: problems(P).filter((x) => x.lvl === "bad").length });
const rcard = (R, u) => ({ id: R.id, pid: R.pid, name: R.name, by: R.by, mine: R.u === u, at: R.at, st: R.st, cur: R.cur, n: R.steps.length, step: (R.steps[R.cur] || {}).n || "", wait: R.wait ? { k: R.wait.k, me: (R.wait.who || []).includes(u) } : null, m: (R.log[R.log.length - 1] || {}).m || "" });
function runView(R, u, app) {
  const mine = R.u === u || app === "admin", me = R.wait && (R.wait.who || []).includes(u);
  return { id: R.id, pid: R.pid, name: R.name, by: R.by, at: R.at, upd: R.upd, st: R.st, cur: R.cur, end: R.end || "", err: R.err || "", mine: R.u === u, ins: R.ins, in: mine || me ? Object.fromEntries(Object.entries(R.in).map(([k, v]) => [k, v && v.file ? { file: v.file, name: v.name } : txt(v, 3000)])) : {}, steps: R.steps.map((x) => ({ id: x.id, t: x.t, n: x.n })), out: Object.fromEntries(Object.entries(R.out).filter(([k]) => !k.startsWith("in.")).map(([k, v]) => [k, Object.assign(short(v), { err: v.err || "", by: v.by || "" })])), log: R.log, wait: R.wait ? Object.assign({}, R.wait, { me: !!me || (R.u === u), token: R.u === u ? R.wait.token : undefined, who: (R.wait.who || []).length }) : null, busy: !!R.lock };
}
export async function rlyAction(b, ctx) {
  const { store, t, app, key, rec } = ctx, u = app + ":" + key, who = rec.fullName || rec.username || "", a = b.action, ho = app === "admin"; if (rec.linkOnly) return J(403, { ok: false, error: "Not available on a shared link." });
  const X = Object.assign({}, ctx, { app, key });
  if (a === "rly-get") {
    const P = (await pool(await store.list("rly:p:"), 30, (k) => store.get(k))).filter((p) => p && canSee(p, u, app)).sort((x, y) => (y.upd || 0) - (x.upd || 0)), ids = [...new Set(((await store.get("rly:ri:" + u)) || []).slice(0, 40).concat(ho ? ((await store.get("rly:all")) || []).slice(0, 60) : []))];
    const R = (await pool(ids, 30, (k) => store.get("rly:r:" + k))).filter(Boolean).sort((x, y) => y.at - x.at).slice(0, 80); const reps = arr((await store.get("vai:rep:" + u)) || [], 25, (x) => x.name), pp = await people(store);
    return J(200, { ok: true, me: u, ho, procs: P.map((p) => card(p, u)), runs: R.map((r) => rcard(r, u)), steps: STEPS, reps, states: Object.keys(pp.st).sort(), stop: await stopped(store, "relay"), origin: ((await store.get("cfg:share")) || {}).origin || "" });
  }
  if (a === "rly-build") { const r = await build(X, b); return J(r.ok ? 200 : 502, r); }
  if (a === "rly-open") { const P = await store.get("rly:p:" + s(b.id, 40)); if (!P || !canSee(P, u, app)) return J(404, { ok: false, error: "This process isn't there any more." }); return J(200, { ok: true, proc: P, mine: P.owner === u, problems: problems(P) }); }
  if (a === "rly-check") { const P = cleanProc(b.proc); return J(200, { ok: true, proc: P, problems: problems(P) }); }
  if (a === "rly-save") {
    const id = s(b.id, 40).replace(/[^\w]/g, ""), old = id ? await store.get("rly:p:" + id) : null; if (old && old.owner !== u && !(ho && rec.master)) return J(403, { ok: false, error: "This process belongs to " + old.by + ". Copy it to change it." });
    const P = cleanProc(b.proc, old ? { trig: old.trig } : null); if (P.share !== "me" && !ho) P.share = "me"; Object.assign(P, { id: old ? old.id : nid("p"), owner: old ? old.owner : u, by: old ? old.by : who, at: old ? old.at : t, upd: t, runs: old ? old.runs || 0 : 0, ok: old ? old.ok || 0 : 0, last: old ? old.last || 0 : 0, due: old ? old.due : "" }); if (old) P.trig.token = (old.trig || {}).token || ""; if (P.trig.k === "link" && !P.trig.token) { P.trig.token = randomBytes(12).toString("hex"); } if (P.trig.token) { if (P.trig.k === "link" && P.on) await store.set("rly:tk:" + P.trig.token, { pid: P.id }); else await store.delete("rly:tk:" + P.trig.token); }
    P.due = await later(store, "rlystart", P.id, P.on && P.trig.k === "time" ? nextAt(P.trig, t) : 0, P.due); await store.set("rly:p:" + P.id, P); return J(200, { ok: true, proc: P, problems: problems(P) });
  }
  if (a === "rly-del") { const P = await store.get("rly:p:" + s(b.id, 40)); if (!P) return J(200, { ok: true }); if (P.owner !== u && !(ho && rec.master)) return J(403, { ok: false, error: "This process belongs to " + P.by + "." }); if (P.due) await store.delete(P.due); if ((P.trig || {}).token) await store.delete("rly:tk:" + P.trig.token); await store.delete("rly:p:" + P.id); return J(200, { ok: true }); }
  if (a === "rly-up") { const n = safeName(b.name), b64 = String(b.b64 || "").replace(/^data:[^,]*,/, ""); if (!/^[A-Za-z0-9+/=]+$/.test(b64) || b64.length > 5.4e6) return J(400, { ok: false, error: "The file is empty or bigger than 4 MB." }); const id = nid("f"); await store.set("rly:f:" + id, { name: n, mime: s(b.mime, 120), b64, at: t }); return J(200, { ok: true, file: id, name: n }); }
  if (a === "rly-start") {
    const P = await store.get("rly:p:" + s(b.id, 40)); if (!P || !canSee(P, u, app)) return J(404, { ok: false, error: "This process isn't there any more." }); const bad = problems(P).filter((x) => x.lvl === "bad"); if (bad.length) return J(400, { ok: false, error: "Correct the process first: " + bad[0].m }); const m = await may(store, "relay", "read", 0); if (!m.ok) return J(400, { ok: false, error: m.why });
    const I = b.in && typeof b.in === "object" ? b.in : {}, input = {}; for (const i of P.ins) { let v = I[i.k]; if (i.t === "file") { v = v && v.file ? { file: s(v.file, 40), name: s(v.name, 120) } : null; } else v = txt(v, i.t === "long" ? 60000 : 2000); if (i.req && !v) return J(400, { ok: false, error: "“" + i.n + "” is missing." }); if (v) input[i.k] = v; }
    const R = await newRun(X, P, u, who, input); return J(200, { ok: true, run: R.id });
  }
  if (a === "rly-run") { const R = await store.get("rly:r:" + s(b.id, 40)); if (!R || !(R.u === u || ho || (R.wait && (R.wait.who || []).includes(u)))) return J(404, { ok: false, error: "This run isn't there any more." }); return J(200, { ok: true, run: runView(R, u, app) }); }
  if (a === "rly-file") { const F = await store.get("rly:f:" + s(b.id, 40)); if (!F) return J(404, { ok: false, error: "The file isn't there any more." }); return J(200, { ok: true, name: F.name, mime: F.mime, b64: F.b64 }); }
  const R = await store.get("rly:r:" + s(b.id, 40)); if (!R) return J(404, { ok: false, error: "This run isn't there any more." }); const may1 = R.u === u || ho;
  if (a === "rly-act") {   // answer the waiting step from the run's page
    const W = R.wait; if (!W || !((W.who || []).includes(u) || R.u === u)) return J(403, { ok: false, error: "This step waits for someone else." }); const r = await decide(X, { ref: { run: R.id, sid: (R.steps[R.cur] || {}).id } }, { act: b.act === "no" ? "no" : "yes", note: txt(b.note, 1000), who, u, vals: b.vals }); return J(r.ok ? 200 : 400, r);
  }
  if (!may1) return J(403, { ok: false, error: "This run belongs to " + R.by + "." });
  if (a === "rly-stop") { if (["done", "stop"].includes(R.st)) return J(200, { ok: true }); if (R.lock) { R.kill = who; await store.set("rly:r:" + R.id, R); return J(200, { ok: true, soon: true }); } R.st = "stop"; R.kill = who; await finish(X, R); return J(200, { ok: true }); }
  if (a === "rly-again") {   // after an error: the same step once more, or from the start
    if (b.fresh) { const P = (await store.get("rly:p:" + R.pid)) || { id: R.pid, name: R.name, ins: R.ins, steps: R.steps }; const N = await newRun(X, { id: P.id, name: P.name, ins: P.ins, steps: P.steps }, u, who, R.in); return J(200, { ok: true, run: N.id }); }
    if (!["fail", "hold"].includes(R.st)) return J(400, { ok: false, error: "This run isn't waiting for a new try." }); if (b.skip) { mark(R, R.steps[R.cur], "skip", "Skipped by " + who); R.cur++; } R.st = "run"; R.lock = 0; R.err = ""; await store.set("rly:r:" + R.id, R); await startWork(X, [{ kind: "relay", ref: R.id }]); return J(200, { ok: true, run: R.id });
  }
  if (a === "rly-rdel") { if (!["done", "fail", "stop"].includes(R.st)) return J(400, { ok: false, error: "Stop the run first." }); await store.delete("rly:r:" + R.id); for (const k of ["rly:ri:" + R.u, "rly:all"]) { const L = (await store.get(k)) || []; await store.set(k, L.filter((x) => x !== R.id)); } for (const v of Object.values(R.in)) if (v && v.file) await store.delete("rly:f:" + v.file); return J(200, { ok: true }); }
  return J(400, { ok: false, error: "Unknown action" });
}
// ------------------------------------------------------------------ people without a BI login (secure link)
export async function rlyPublic(b, ctx) {
  const { store, t } = ctx, tk = String(b.k || "").replace(/[^a-f0-9]/g, ""), T = tk.length === 24 ? await store.get("rly:tk:" + tk) : null; if (!T) return J(404, { ok: false, error: "This link was already used or switched off. Please ask the sender for a new one." }); if (await stopped(store, "relay")) return J(503, { ok: false, error: "This form is paused right now. Please try later." });
  if (T.pid) {
    const P = await store.get("rly:p:" + T.pid); if (!P || !P.on || P.trig.k !== "link") return J(404, { ok: false, error: "This form is closed." });
    if (b.action === "rly-p-get") return J(200, { ok: true, kind: "start", name: P.name, text: P.goal, ins: P.ins });
    if (b.action === "rly-p-up") { const k = "rly:pn:" + istDay(t) + ":" + tk, n = ((await store.get(k)) || { n: 0 }).n; if (n >= 200) return J(429, { ok: false, error: "This form took too many files today. Please try tomorrow." }); await store.set(k, { n: n + 1 }); const b64 = String(b.b64 || "").replace(/^data:[^,]*,/, ""); if (!/^[A-Za-z0-9+/=]+$/.test(b64) || b64.length > 5.4e6) return J(400, { ok: false, error: "The file is empty or bigger than 4 MB." }); const id = nid("f"); await store.set("rly:f:" + id, { name: safeName(b.name), mime: s(b.mime, 120), b64, at: t }); return J(200, { ok: true, file: id, name: safeName(b.name) }); }
    if (b.action === "rly-p-send") { const k = "rly:pn:" + istDay(t) + ":" + tk + ":s", n = ((await store.get(k)) || { n: 0 }).n; if (n >= 200) return J(429, { ok: false, error: "This form took too many answers today. Please try tomorrow." }); await store.set(k, { n: n + 1 }); const I = b.in || {}, input = {}; for (const i of P.ins) { let v = I[i.k]; if (i.t === "file") v = v && v.file ? { file: s(v.file, 40), name: s(v.name, 120) } : null; else v = txt(v, i.t === "long" ? 60000 : 2000); if (i.req && !v) return J(400, { ok: false, error: "“" + i.n + "” is missing." }); if (v) input[i.k] = v; } const nm = s(b.name, 60) || "Someone by link"; await newRun(ctx, P, P.owner, nm + " (link)", input); await news(store, P.owner, "New: " + P.name, nm + " filled in the form.", "relay.html"); return J(200, { ok: true }); }
    return J(400, { ok: false, error: "Unknown action" });
  }
  const R = await store.get("rly:r:" + T.run); if (!R || R.st !== "wait" || !R.wait || R.wait.token !== tk) return J(404, { ok: false, error: "This was already answered. Thank you." });
  if (b.action === "rly-p-get") return J(200, { ok: true, kind: "step", name: R.name, by: R.by, step: R.steps[R.cur].n, text: R.wait.text, fields: R.wait.fields, acts: R.wait.acts, note: R.wait.k === "ok" });
  if (b.action === "rly-p-send") { const nm = s(b.name, 60); if (nm.length < 2) return J(400, { ok: false, error: "Please type your name." }); const r = await decide(ctx, { ref: T.run ? { run: T.run, sid: T.sid } : {} }, { act: b.act === "no" ? "no" : "yes", note: txt(b.note, 1000), who: nm + " (link)", vals: b.vals }); return J(r.ok ? 200 : 400, r); }
  return J(400, { ok: false, error: "Unknown action" });
}
