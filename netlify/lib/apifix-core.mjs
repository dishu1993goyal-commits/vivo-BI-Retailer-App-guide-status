// 🩺 API Fix Desk — paste what a partner shared (cURL / request / headers / body / response / log) and get, with the
// gateway's own maths, the exact root cause, the corrected request body, the corrected cURL and a ready reply.
// Everything is worked out by code (no guessing): the gwSignature is decoded and RE-COMPUTED with the secret vivo issued
// for that environment, and ~2,000 known wrong ways of signing are tried to name exactly what the partner's code does.
//   gwSignature = Base64(invokerName) + "@#" + timestamp + "@#" + SHA256Hex(secret + timestamp + body)
// Storage: eapifix:<id> { id, at, by, env, ep, partner, cause, causes:[ids], verdict }   (no secrets, password masked)
import { createHash, createHmac, randomBytes } from "node:crypto";
import { EAPI_ENDPOINTS, VIVO_ORDER } from "./emiapi-core.mjs";
import { routerChat } from "./router-core.mjs";
const OCR_SYS = `You transcribe screenshots of API calls (Postman, terminal, logs, e-mails, chat) for vivo's EMI Business API support desk.
Copy the text EXACTLY, character by character — URLs, header names and values, the gwSignature (Base64 + "@#" + digits + "@#" + 64 hex characters), JSON keys, values, quotes, spaces and line breaks as shown. Never fix, shorten, guess or add anything; if a character is unreadable put ⍰ in its place.
If several screenshots are given, combine them (request in one, response in another).
Return ONLY JSON: {"url":"…","method":"POST","headers":[["name","value"]],"body":"the request body exactly as shown (keep its line breaks / indentation)","response":"the response body / error text exactly as shown","status":"HTTP status if shown, else empty","tool":"Postman|curl|log|other","unclear":"which parts were hard to read, if any"}`;

const J = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const sha = (s) => createHash("sha256").update(s, "utf8").digest("hex");
const b64 = (s) => Buffer.from(s, "utf8").toString("base64");
const str = (v, n) => String(v == null ? "" : v).slice(0, n);
const cleanKey = (v) => String(v || "").replace(/[\u200B-\u200D\u2060\uFEFF]/g, "").replace(/\u00A0/g, " ").trim();
const ENVN = { prod: "Production", uat: "UAT" };

// ------------------------------------------------------------ parsing what was pasted
// a shell-like tokenizer for cURL from bash / zsh / Postman / Windows cmd (^) / PowerShell (`)
function tokens(cmd) {
  let s = String(cmd).replace(/\r\n?/g, "\n");
  s = s.replace(/\\\n/g, " ").replace(/\^\n/g, " ").replace(/`\n/g, " ");          // line continuations
  const out = []; let cur = "", i = 0, has = false;
  const win = /\^"/.test(s) || /(^|\s)-[dH]\s+"\{\\"/.test(s);                     // Windows cmd style: "{\"a\":1}" / ^"
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { if (has) { out.push(cur); cur = ""; has = false; } i++; continue; }
    has = true;
    if (c === "'" ) { const j = s.indexOf("'", i + 1); cur += j < 0 ? s.slice(i + 1) : s.slice(i + 1, j); i = j < 0 ? s.length : j + 1; continue; }
    if (c === "$" && s[i + 1] === "'") { let j = i + 2, t = ""; while (j < s.length && s[j] !== "'") { if (s[j] === "\\" && j + 1 < s.length) { const n = s[j + 1]; t += n === "n" ? "\n" : n === "t" ? "\t" : n === "r" ? "\r" : n; j += 2; } else t += s[j++]; } cur += t; i = j + 1; continue; }
    if (c === '"') { let j = i + 1, t = ""; while (j < s.length && s[j] !== '"') { if (s[j] === "\\" && j + 1 < s.length && /["\\$`\n]/.test(s[j + 1])) { t += s[j + 1]; j += 2; } else if (win && s[j] === "^" && j + 1 < s.length) { t += s[j + 1]; j += 2; } else t += s[j++]; } cur += t; i = j + 1; continue; }
    if (c === "^" && win && i + 1 < s.length) { cur += s[i + 1]; i += 2; continue; }
    if (c === "\\" && i + 1 < s.length) { cur += s[i + 1]; i += 2; continue; }
    cur += c; i++;
  }
  if (has) out.push(cur);
  return out;
}
function parseCurl(text) {
  const m = String(text).match(/(^|\n|\s)curl(\.exe)?\s/i); if (!m) return null;
  const T = tokens(String(text).slice(m.index + m[1].length)); const r = { kind: "curl", url: "", method: "", headers: [], body: null, dataFlag: "", form: [], notes: [] };
  for (let i = 1; i < T.length; i++) {
    const t = T[i], nx = () => T[++i];
    if (/^(-X|--request)$/.test(t)) r.method = String(nx() || "").toUpperCase();
    else if (/^-X[A-Z]+$/.test(t)) r.method = t.slice(2);
    else if (/^(-H|--header)$/.test(t)) { const h = String(nx() || ""), k = h.indexOf(":"); if (k > 0) r.headers.push([h.slice(0, k).trim(), h.slice(k + 1).trim()]); }
    else if (/^(-d|--data|--data-raw|--data-binary|--data-ascii|--json|--data-urlencode)$/.test(t)) { const v = nx(); r.dataFlag = t; r.body = r.body == null ? v : r.body + "&" + v; if (t === "--json") r.headers.push(["Content-Type", "application/json"]); if (t === "--data-urlencode") r.notes.push("urlencode"); }
    else if (/^(-F|--form)$/.test(t)) r.form.push(nx());
    else if (/^(--url)$/.test(t)) r.url = nx();
    else if (/^(-u|--user|-A|--user-agent|-e|--referer|-b|--cookie|-o|--output|-w|--write-out|--connect-timeout|-m|--max-time|--cert|--key|--cacert|-x|--proxy)$/.test(t)) i++;
    else if (/^https?:\/\//i.test(t) || (!t.startsWith("-") && /\.\w+\//.test(t) && !r.url)) r.url = t;
  }
  if (!r.method) r.method = r.body != null || r.form.length ? "POST" : "GET";
  return r;
}
function parseHttp(text) {   // raw HTTP as in Postman console / logs:  POST /path HTTP/1.1 \n Header: v \n\n body
  const m = String(text).match(/(^|\n)\s*(POST|GET|PUT)\s+(\S+)(\s+HTTP\/[\d.]+)?\s*\n([\s\S]*)/i); if (!m) return null;
  const r = { kind: "http", url: m[3], method: m[2].toUpperCase(), headers: [], body: null, form: [], notes: [] };
  const lines = m[5].split("\n"); let i = 0;
  for (; i < lines.length; i++) { const l = lines[i].replace(/\r$/, ""); if (!l.trim()) { i++; break; } const k = l.indexOf(":"); if (k > 0 && !/^\s*[{[]/.test(l)) r.headers.push([l.slice(0, k).trim(), l.slice(k + 1).trim()]); else break; }
  const rest = lines.slice(i).join("\n"), o = firstJson(rest); r.body = o ? o.text : rest.trim() || null;
  const host = r.headers.find((h) => /^host$/i.test(h[0])); if (host && r.url.startsWith("/")) r.url = "https://" + host[1] + r.url;
  return r;
}
function firstJson(text, from) {   // the first balanced {...} (strings respected) → { text, start, end }
  const s = String(text); let i = s.indexOf("{", from || 0);
  while (i >= 0) {
    let d = 0, q = false, e = false;
    for (let j = i; j < s.length; j++) { const c = s[j]; if (q) { if (e) e = false; else if (c === "\\") e = true; else if (c === '"' || c === "”" ) q = c === '"' ? false : q; continue; } if (c === '"') q = true; else if (c === "{") d++; else if (c === "}") { d--; if (!d) return { text: s.slice(i, j + 1), start: i, end: j + 1 }; } }
    i = s.indexOf("{", i + 1);
  }
  return null;
}
function tryJson(t) { try { return { ok: true, v: JSON.parse(t) }; } catch (e) { return { ok: false, err: String(e.message || e) }; } }

// ------------------------------------------------------------ helpers
const orderBy = (o, F) => F.filter((k) => k in o).concat(Object.keys(o).filter((k) => !F.includes(k))).reduce((a, k) => { a[k] = o[k]; return a; }, {});
const sortKeys = (o) => Array.isArray(o) ? o.map(sortKeys) : o && typeof o === "object" ? Object.keys(o).sort().reduce((a, k) => { a[k] = sortKeys(o[k]); return a; }, {}) : o;
function canonical(o, ep, mode, cfg) {   // the body string the gateway checks the signature against, for this environment
  if (!o || typeof o !== "object" || Array.isArray(o)) return null;
  if (mode === "sorted") return JSON.stringify(sortKeys(o));
  if (mode === "doc") { const E = EAPI_ENDPOINTS[ep] || {}; return JSON.stringify(orderBy(o, E.docFields || E.fields || VIVO_ORDER)); }
  const eo = (cfg.order || {})[ep] || (EAPI_ENDPOINTS[ep] || {}).order;
  return JSON.stringify(eo && eo.length ? orderBy(orderBy(o, VIVO_ORDER), eo) : orderBy(o, VIVO_ORDER));
}
function lev(a, b) { a = a.toLowerCase(); b = b.toLowerCase(); const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; }
function detectEp(o) { const keys = Object.keys(o || {}); let best = null, bs = -1e9; Object.entries(EAPI_ENDPOINTS).forEach(([k, E]) => { const sc = E.fields.filter((f) => keys.includes(f)).length * 2 - keys.filter((x) => !E.fields.includes(x)).length - E.fields.filter((f) => !keys.includes(f) && !(E.opt || []).includes(f)).length; if (sc > bs) { bs = sc; best = k; } }); return best; }
const istT = (ms) => new Date(ms + 19800000).toISOString().replace("T", " ").slice(0, 19) + " IST";
const maskPw = (s, pw) => { let x = String(s); if (pw) x = x.split(JSON.stringify(pw).slice(1, -1)).join("••••••"); return x.replace(/("password"\s*:\s*")([^"]*)(")/g, (m, a, v, c) => a + (v ? "••••••" : "") + c); };

// ------------------------------------------------------------ the analysis
export async function fixAction(b, ctx) {
  const { store, t, rec, askAI, env: envV, aiFetch, cfg, keys } = ctx, by = rec.fullName || rec.username || "";
  if (b.action === "eapi-fix-list") {
    const ks = (await store.list("eapifix:")).sort().reverse().slice(0, 300), rows = (await Promise.all(ks.map((k) => store.get(k)))).filter(Boolean).sort((x, y) => y.at - x.at);
    const byCause = {}; rows.forEach((r) => { (r.causes || []).forEach((c) => { const z = byCause[c.id] = byCause[c.id] || { id: c.id, title: c.title, n: 0, partners: {} }; z.n++; if (r.partner) z.partners[r.partner] = 1; }); });
    return J(200, { ok: true, rows: rows.slice(0, 200), causes: Object.values(byCause).map((x) => Object.assign(x, { partners: Object.keys(x.partners) })).sort((x, y) => y.n - x.n) });
  }
  if (b.action === "eapi-fix-ocr") {   // 📸 screenshots → the exact text of the request + response (then the normal check runs on it)
    const imgs = (Array.isArray(b.images) ? b.images : []).filter((u) => /^data:image\/(png|jpe?g|webp);base64,/.test(u) && u.length < 6e6).slice(0, 6);
    if (!imgs.length) return J(400, { ok: false, error: "Add a screenshot" });
    if (!envV || !envV.__AIR) return J(400, { ok: false, error: "Reading pictures needs an AI provider that reads images (🔀 AI Router)." });
    const x = await routerChat(envV.__AIR, { task: "vision", system: OCR_SYS, messages: [{ role: "user", content: "Transcribe the API request and response in these " + imgs.length + " screenshot(s)." }], images: imgs, json: true, maxTokens: 4000, temperature: 0 }, aiFetch, { budgetMs: 26000, callMs: 24000, log: envV.__AIRLOG });
    const j = x && x.ok ? (() => { const t2 = String(x.text || "").replace(/```(json)?/gi, ""); const a = t2.indexOf("{"), z = t2.lastIndexOf("}"); try { return JSON.parse(t2.slice(a, z + 1)); } catch (e) { return null; } })() : null;
    if (!j || !(String(j.url || "").trim() || String(j.body || "").trim() || String(j.response || "").trim() || (Array.isArray(j.headers) && j.headers.length))) return J(502, { ok: false, error: (x && !x.ok && x.error) || "No API request could be read from the screenshot — try a sharper / bigger image, or paste the text." });
    const H = (Array.isArray(j.headers) ? j.headers : []).filter((h) => Array.isArray(h) && h[0]).slice(0, 30);
    const q1 = (v) => "'" + String(v).replace(/'/g, "'\\''") + "'";
    const req = String(j.url || "").trim() ? "curl -X " + (String(j.method || "POST").toUpperCase()) + " " + q1(String(j.url).trim()) + H.map((h) => " \\\n  -H " + q1(String(h[0]).trim() + ": " + String(h[1] == null ? "" : h[1]).trim())).join("") + (j.body ? " \\\n  --data-raw " + q1(String(j.body)) : "") : (H.map((h) => h[0] + ": " + h[1]).join("\n") + (j.body ? "\n\n" + j.body : ""));
    const res = (j.status ? "HTTP/1.1 " + String(j.status).replace(/\D/g, "").slice(0, 3) + "\n" : "") + String(j.response || "");
    return J(200, { ok: true, req: req.slice(0, 60000), res: res.slice(0, 30000), unclear: str(j.unclear, 300), tool: str(j.tool, 20), model: x.model || "" });
  }
  if (b.action === "eapi-fix-del") { await store.delete("eapifix:" + String(b.id || "").replace(/[^\w]/g, "")); return J(200, { ok: true }); }
  if (b.action !== "eapi-fix") return J(400, { ok: false, error: "Unknown action" });

  if (b.call) {   // one call of the EMI API tester: address, headers and body come from its own log
    const c = await store.get("eapilog:" + String(b.call).replace(/[^\w]/g, "").slice(0, 30)); if (!c) return J(404, { ok: false, error: "This call isn't in the tester's log any more. Send it again." });
    const q1 = (v) => "'" + String(v).replace(/'/g, "'\\''") + "'"; b = Object.assign({}, b, { req: "curl -X POST " + q1(c.url || "") + " -H " + q1("Content-Type: application/json") + (c.sigFull ? " -H " + q1("gwSignature: " + c.sigFull) : "") + " --data-raw " + q1(c.req || ""), res: (c.status ? "HTTP/1.1 " + c.status + "\n" : "") + (c.resp || c.err || ""), env: c.env, ep: c.ep });
  }
  const reqText = str(b.req, 60000), resText = str(b.res, 30000), F = [], add = (id, lvl, title, detail, fix, sure) => F.push({ id, lvl, title, detail: detail || "", fix: fix || "", sure: !!sure });
  if (!reqText.trim() && !resText.trim()) return J(400, { ok: false, error: "Paste the partner's cURL / request (and vivo's response if they shared it)." });

  // 1) what was sent
  let R = parseCurl(reqText) || parseHttp(reqText);
  if (!R) {   // a JSON log {url, headers, body} or just the body (+ a gwSignature line somewhere)
    const fj = firstJson(reqText), pj = fj ? tryJson(fj.text) : null;
    if (pj && pj.ok && pj.v && (pj.v.url || pj.v.headers) && ("body" in pj.v || "data" in pj.v || "requestBody" in pj.v)) {
      const v = pj.v, H = v.headers || {}; R = { kind: "log", url: v.url || "", method: String(v.method || "POST").toUpperCase(), headers: Array.isArray(H) ? H.map((h) => [h.key || h.name, h.value]) : Object.entries(H), body: typeof (v.body || v.data || v.requestBody) === "string" ? (v.body || v.data || v.requestBody) : JSON.stringify(v.body || v.data || v.requestBody), form: [], notes: [] };
    } else {
      R = { kind: "body", url: (reqText.match(/https?:\/\/[^\s'"<>]+/) || [""])[0], method: "", headers: [], body: fj ? fj.text : null, form: [], notes: [] };
      (fj ? reqText.slice(0, fj.start) + "\n" + reqText.slice(fj.end) : reqText).split("\n").forEach((l) => { const m = l.match(/^\s*(?:-H\s+)?['"]?(content-type|content-length|accept(?:-[\w-]+)?|host|user-agent|cache-control|connection|authorization|gw-?signature)['"]?\s*:\s*['"]?(.+?)['"]?,?\s*$/i); if (m) R.headers.push([m[1], m[2]]); });   // headers pasted as plain lines
    }
    const sg = reqText.match(/gw-?signature["']?\s*[:=]\s*["']?([^\s"',]+)/i); if (sg && !R.headers.some((h) => /signature/i.test(h[0]))) R.headers.push(["gwSignature", sg[1]]);
  }
  const H = (n) => { const x = R.headers.filter((h) => h[0].toLowerCase() === n.toLowerCase()); return x.length ? x[x.length - 1][1] : null; };
  const sigH = R.headers.filter((h) => /sign/i.test(h[0]));

  // 2) which environment
  const envs = cfg.envs || {}; let url = String(R.url || "").trim(), nameOnly = "";
  if (!url && R.kind === "body") { const fj0 = firstJson(reqText), out = fj0 ? reqText.slice(0, fj0.start) + "\n" + reqText.slice(fj0.end) : reqText; nameOnly = Object.keys(EAPI_ENDPOINTS).filter((k) => new RegExp("(^|[^A-Za-z])" + k + "([^A-Za-z]|$)", "i").test(out)).sort((x, y) => y.length - x.length)[0] || ""; }   // the name stands next to the body
  if (/^\/?[A-Za-z]+$/.test(url)) { nameOnly = Object.keys(EAPI_ENDPOINTS).find((k) => k.toLowerCase() === url.replace("/", "").toLowerCase()) || ""; if (nameOnly) url = ""; }   // “POST processInstallment { … }”: the name of the API, not its address
  const pathOnly = /^\/[^/]/.test(url);   // “POST /retail-emi/business/…” without a Host line: the address isn't shown
  // What was pasted may be only a part of the call. A header that isn't shown is not the same as a header that wasn't sent.
  const hdrShown = R.kind === "curl" || R.headers.some((h) => !/sign/i.test(h[0]));
  const urlEnv = ["prod", "uat"].find((e) => envs[e] && envs[e].url && url.toLowerCase().startsWith(envs[e].url.toLowerCase().replace(/\/gw\/\d+$/, "")));
  const e = ["prod", "uat"].includes(b.env) ? b.env : urlEnv || "uat", E = envs[e] || {}, K = keys[e] || {}, OK = keys[e === "prod" ? "uat" : "prod"] || {};
  if (b.env && urlEnv && b.env !== urlEnv) add("env-mismatch", "bad", "The URL is the " + ENVN[urlEnv] + " address, but you picked " + ENVN[b.env], "Production and UAT have different secrets and passwords.", "Use the " + ENVN[e] + " URL: " + (E.url || "(set it up)"), true);
  const fmt = String(E.fmt || "compact|ok").split("|"), bodyMode = fmt[0], sigMode = fmt[1] || "ok";

  // 3) the body
  let raw = R.body, obj = null, ep = EAPI_ENDPOINTS[b.ep] ? b.ep : "";
  if (R.form.length) add("form-data", "bad", "The body is sent as form-data (-F), not JSON", "The gateway signs and reads a raw JSON body.", "Send the fields as one JSON object with header Content-Type: application/json (curl --data-raw '{...}').", true);
  if (raw == null || !String(raw).trim()) add("no-body", "bad", "No request body was found", "Every API is a POST with a JSON body.", "Send the JSON body with --data-raw.", true);
  else {
    if (/^\s*[\w.%-]+=[^{]*(&[\w.%-]+=)/.test(raw) && raw.trim()[0] !== "{") add("urlencoded", "bad", "The body is URL-encoded (a=b&c=d), not JSON", "", "Send one JSON object as the raw body with Content-Type: application/json.", true);
    if (/^\uFEFF/.test(raw)) add("bom", "bad", "The body starts with an invisible BOM character", "The signature is made over the bytes sent; a BOM breaks JSON and the signature.", "Save / send the body as UTF-8 without BOM.", true);
    if (/[“”‘’]/.test(raw)) add("smart-quotes", "bad", "The body has curly “smart” quotes (copied from Word / e-mail / WhatsApp)", "JSON needs straight quotes \" — with curly ones the body isn't JSON at all.", "Replace “ ” with \" and ‘ ’ with ' (type the JSON in a code editor).", true);
    if (/[\u200B-\u200D\u2060\u00A0]/.test(raw)) add("invisible", "warn", "The body has invisible characters (zero-width / non-breaking spaces)", "They change the bytes that are signed.", "Retype the body in a plain-text / code editor.", true);
    const pj = tryJson(String(raw).replace(/^\uFEFF/, ""));
    if (!pj.ok) { const fixed = tryJson(String(raw).replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/,\s*([}\]])/g, "$1")); if (fixed.ok) { obj = fixed.v; add("bad-json", "bad", "The body is not valid JSON", pj.err, "Use straight quotes and no trailing commas (corrected body below).", true); } else add("bad-json", "bad", "The body is not valid JSON", pj.err, "Check quotes, commas and brackets.", true); }
    else if (!pj.v || typeof pj.v !== "object" || Array.isArray(pj.v)) add("not-object", "bad", "The body must be one JSON object { … }", "", "", true);
    else obj = pj.v;
  }
  // 4) URL + endpoint
  const pm = url.match(/\/retail-emi\/business\/([A-Za-z]+)\/?(\?.*)?$/), named = pm ? pm[1] : (url.match(/\/([A-Za-z]+)\/?(\?.*)?$/) || [])[1] || "";
  const exactEp = Object.keys(EAPI_ENDPOINTS).find((k) => k === named), ciEp = Object.keys(EAPI_ENDPOINTS).find((k) => k.toLowerCase() === String(named).toLowerCase());
  const guessed = !ep && !exactEp && !ciEp && !nameOnly; if (!ep) ep = exactEp || ciEp || nameOnly || (obj ? detectEp(obj) : "") || "queryInstallment";
  if (guessed) add("ep-guess", "info", "API worked out from the body: " + ep, "Pick the API at the top if the partner was calling a different one.", "", false);
  if (!url) add("no-url", "warn", "No URL was found in what was pasted", "", "Use " + (E.url || "the gateway URL") + "/retail-emi/business/" + ep);
  else {
    if (/^http:\/\//i.test(url)) add("http", "bad", "The URL uses http:// — the gateway only answers https://", "", "Use https://", true);
    if (E.url && !pathOnly && !url.toLowerCase().replace(/^http:/, "https:").startsWith(E.url.toLowerCase())) add("base", "bad", "The base address is not the " + ENVN[e] + " gateway", "Sent to: " + url.replace(/\/retail-emi.*$/, "") + " — expected: " + E.url, "Use " + E.url + "/retail-emi/business/" + ep, true);
    if (!pm) add("path", "bad", "The path is not /retail-emi/business/<api>", "Got: " + url.replace(/^https?:\/\/[^/]+/, ""), "Use " + (E.url || "") + "/retail-emi/business/" + ep, true);
    else if (!exactEp && ciEp) add("ep-case", "bad", "The API name has the wrong capital letters: " + named, "API names are case-sensitive.", "Use /retail-emi/business/" + ciEp, true);
    else if (!exactEp) { const near = Object.keys(EAPI_ENDPOINTS).sort((x, y) => lev(x, named) - lev(y, named))[0]; add("ep-unknown", "bad", "“" + named + "” is not one of vivo's APIs", "Closest: " + near, "Use /retail-emi/business/" + near, true); }
    if (/\/\/retail|business\/\//.test(url.replace(/^https?:\/\//, ""))) add("double-slash", "warn", "The URL has a double slash //", "", "Remove the extra /", true);
    if (/\/(\?|$)/.test(url) && pm && url.replace(/\?.*$/, "").endsWith("/")) add("trailing-slash", "warn", "The URL ends with a /", "", "Remove the trailing /", true);
    if (/\?/.test(url)) add("query", "warn", "The URL has ?parameters", "All fields go in the JSON body.", "Remove the ?… part and put the fields in the body.", true);
    if (exactEp && ep !== exactEp) ep = exactEp;
  }
  if (R.method && R.method !== "POST") add("method", "bad", "The method is " + R.method + " — every API is POST", "", "Use -X POST (curl does this by itself when a body is given).", true);
  // 5) headers
  const ct = H("content-type");
  if (!ct && !hdrShown) add("ct-missing", "info", "The Content-Type header isn't in what was pasted", "It must be application/json.", "", false);
  else if (!ct) add("ct-missing", "bad", "No Content-Type header", "Without it curl sends application/x-www-form-urlencoded and the gateway cannot read the JSON.", "Add -H 'Content-Type: application/json'", true);
  else if (!/^application\/json(\s*;\s*charset=utf-?8)?$/i.test(ct.trim())) add("ct-wrong", "bad", "Content-Type is “" + ct + "”", "", "Use Content-Type: application/json", true);
  if (!sigH.length && !hdrShown) add("sig-missing", "info", "The gwSignature header isn't in what was pasted, so the signature can't be checked", "Paste the full cURL, or the headers with the body, to check it.", "", false);
  else if (!sigH.length) add("sig-missing", "bad", "No gwSignature header was sent", "Every call must carry gwSignature.", "Add the header gwSignature: Base64(invokerName)@#timestamp@#SHA256Hex(secret+timestamp+body)", true);
  else {
    if (sigH.length > 1) add("sig-dup", "bad", "The signature header is sent " + sigH.length + " times", sigH.map((h) => h[0]).join(", "), "Send gwSignature once.", true);
    const hn = sigH[sigH.length - 1][0]; if (hn.toLowerCase() !== "gwsignature") add("sig-name", "bad", "The header is called “" + hn + "” — it must be gwSignature", "", "Rename the header to gwSignature", true);
    else if (hn !== "gwSignature") add("sig-case", "info", "Header written as “" + hn + "”", "HTTP header names are not case-sensitive, so this is normally fine; vivo's document writes gwSignature.", "", false);
  }
  // 6) body fields
  const PWS = (await store.get("eapipw:" + e)) || {}, PWO = (await store.get("eapipw:" + (e === "prod" ? "uat" : "prod"))) || {};
  let realPw = "", pwSrc = "", company = obj && typeof obj.companyName === "string" ? obj.companyName : "", pwMasked = false, partner = cleanKey(b.partner) || company;
  if (obj) {
    const EP = EAPI_ENDPOINTS[ep];
    EP.fields.filter((k) => !(EP.opt || []).includes(k)).forEach((k) => { if (!(k in obj) || obj[k] === "" || obj[k] == null) add("missing-" + k, "bad", "Mandatory field “" + k + "” is missing or empty", "", "Add “" + k + "”", true); });
    Object.keys(obj).forEach((k) => { if (EP.fields.includes(k)) return; const ci = EP.fields.find((f) => f.toLowerCase() === k.toLowerCase()); if (ci) add("field-case-" + k, "bad", "Field “" + k + "” has the wrong capital letters — it must be “" + ci + "”", "Field names are case-sensitive.", "Rename to “" + ci + "”", true); else if (["stateCode", "state", "erpCode"].includes(k)) add("old-" + k, "bad", "“" + k + "” is from the old API", "The new JSON API doesn't take it.", "Remove “" + k + "”", true); else add("extra-" + k, "warn", "“" + k + "” is not a field of " + ep, "", "Remove it (or check the spelling)", true); });
    if ("imei" in obj && !/^\d{15}$/.test(String(obj.imei))) add("imei", "bad", "imei must be exactly 15 digits", "Got “" + str(obj.imei, 30) + "”" + (/\s/.test(String(obj.imei)) ? " (has spaces)" : ""), "Send the 15-digit IMEI 1 as text, no spaces.", true);
    if ("financeAmount" in obj && !(Number(obj.financeAmount) > 0)) add("amount", "bad", "financeAmount must be a number above 0", "", "", true);
    if ("isRocketIdAuthenticated" in obj && typeof obj.isRocketIdAuthenticated !== "boolean") add("rocket", "warn", "isRocketIdAuthenticated is “" + obj.isRocketIdAuthenticated + "” (text)", "", "Send true / false without quotes", true);
    // the company + password vivo issued (or the login of ⚙️ Set-up)
    const E0 = (cfg.envs || {})[e] || {}, K0 = (keys || {})[e] || {}, setup = !!company && company.trim() === E0.company && !!K0.password;
    const ck = Object.keys(PWS).find((x) => x === company) || Object.keys(PWS).find((x) => x.toLowerCase() === String(company).toLowerCase().trim());
    if (company && company !== company.trim()) add("company-space", "bad", "companyName has extra spaces: “" + company + "”", "", "Send “" + company.trim() + "”", true);
    if (ck && ck !== company && ck === company.trim()) { } else if (ck && ck !== company) add("company-case", "bad", "companyName is “" + company + "” but vivo issued “" + ck + "”", "The name is matched exactly (capital letters count).", "Send companyName “" + ck + "”", true);
    else if (company && !ck && !setup) { const other = Object.keys(PWO).find((x) => x.toLowerCase() === company.toLowerCase().trim()); add("company-unknown", other ? "bad" : "warn", other ? "“" + company + "” has a " + ENVN[e === "prod" ? "uat" : "prod"] + " login, not a " + ENVN[e] + " one" : "“" + company + "” is not in your saved " + ENVN[e] + " partner logins", other ? "UAT and Production logins are separate." : "Can't check the password — add it in 📱 IMEI data → Partner logins.", other ? "Use the " + ENVN[e] + " company name and password vivo issued for " + ENVN[e] + "." : "", !!other); }
    const pw = typeof obj.password === "string" ? obj.password : "";
    pwMasked = !pw || /^[*•xX#.]+$|^\*{3,}|•{3,}|^(your_?password|password|\*\*\*|xxx+|<.*>|\{\{.*\}\})$/i.test(pw);
    if (ck) { realPw = PWS[ck]; pwSrc = ck; } else if (setup) { realPw = K0.password; pwSrc = E0.company; }
    if (ck && pw && !pwMasked) { if (pw === realPw) add("pw-ok", "good", "The password matches the one vivo issued for " + ck + " on " + ENVN[e], "", "", true); else if (pw.trim() === realPw) add("pw-space", "bad", "The password has extra spaces around it", "", "Send it without spaces", true); else if (Object.values(PWO).includes(pw)) add("pw-env", "bad", "The password is the " + ENVN[e === "prod" ? "uat" : "prod"] + " password", "", "Use the " + ENVN[e] + " password for " + ck, true); else add("pw-wrong", "bad", "The password does not match the one vivo issued for " + ck + " on " + ENVN[e], "Length sent: " + pw.length + " · issued: " + realPw.length, "Use the " + ENVN[e] + " password vivo shared for " + ck, true); }
    if (pwMasked && pw) add("pw-masked", "info", "The password in what was pasted is hidden (" + pw.slice(0, 8) + ")", realPw ? "To check the signature, the password vivo issued for " + pwSrc + " was put in (the partner's real body must have had it)." : "Add this partner's password in Partner logins so the signature can be checked exactly.", "", false);
  }

  const SF0 = /sign\s*(is\s*)?not\s*pass|check\s*sign|signature|gwsign/i.test(resText) || /HTTP\/[\d.]+\s+403/i.test(resText);
  // 7) the signature — decode, recompute, and find what the partner's code did
  const SIGV = sigH.length ? cleanKey(sigH[sigH.length - 1][1]).replace(/^["']|["']$/g, "") : "", sigOut = { given: SIGV };
  const secret = cleanKey(K.secret || ""), inv = String(E.invoker || "");
  // the exact body that was hashed: the partner's string, with the real password put back if it was hidden in the paste
  let sentBody = raw == null ? "" : String(raw);
  if (pwMasked && realPw && obj && typeof obj.password === "string" && obj.password) sentBody = sentBody.split(JSON.stringify(obj.password)).join(JSON.stringify(realPw));
  const objReal = obj ? Object.assign({}, obj, realPw && pwMasked && "password" in obj ? { password: realPw } : {}) : null;
  const canonP = () => { try { const o = JSON.parse(canon); if ("password" in o) o.password = "YOUR_PASSWORD"; return bodyMode === "asis" ? JSON.stringify(o) : canonical(o, ep, bodyMode, cfg); } catch (x) { return maskPw(canon, realPw); } };
  const canon = bodyMode === "asis" ? (raw == null ? null : sentBody) : objReal ? canonical(objReal, ep, bodyMode, cfg) : null;
  if (SIGV) {
    const parts = SIGV.split("@#"); sigOut.parts = parts.length;
    if (parts.length !== 3) {
      const alt = SIGV.split(/@|#|\|/);
      add("sig-format", "bad", "gwSignature must have 3 parts joined by “@#” — this one has " + parts.length, "Got: " + str(SIGV, 120), "Format: Base64(invokerName) + \"@#\" + timestamp + \"@#\" + SHA256Hex(secret + timestamp + body)" + (alt.length === 3 ? " (it looks like a different separator was used)" : ""), true);
    } else {
      const [p1, p2, p3] = parts; let invSent = ""; try { invSent = Buffer.from(p1.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"); } catch (x) { }
      sigOut.invoker = invSent; sigOut.ts = p2; sigOut.hash = p3;
      if (!/^[A-Za-z0-9+/=_-]+$/.test(p1) || b64(invSent).replace(/=+$/, "") !== p1.replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "")) { if (p1 === inv) add("inv-plain", "bad", "Part 1 is the invoker name in plain text — it must be Base64", "Sent: " + p1, "Part 1 = Base64(\"" + inv + "\") = " + b64(inv), true); else add("inv-b64", "bad", "Part 1 is not valid Base64", "Sent: " + str(p1, 80), "Part 1 = Base64(\"" + inv + "\") = " + b64(inv), true); }
      else if (inv && invSent !== inv) {
        if (invSent.replace(/\r?\n$/, "") === inv) add("inv-newline", "bad", "Part 1 is Base64 of the invoker name WITH a newline at the end", "Decoded: “" + JSON.stringify(invSent) + "” — typical of `echo` without -n in a shell script.", "Use printf '%s' or echo -n: Base64(\"" + inv + "\") = " + b64(inv), true);
        else if (invSent.trim() === inv) add("inv-space", "bad", "Part 1 is Base64 of the invoker name with extra spaces", "Decoded: " + JSON.stringify(invSent), "Base64(\"" + inv + "\") = " + b64(inv), true);
        else if (envs[e === "prod" ? "uat" : "prod"] && invSent === envs[e === "prod" ? "uat" : "prod"].invoker) add("inv-env", "bad", "Part 1 is the " + ENVN[e === "prod" ? "uat" : "prod"] + " invoker name", "Decoded: " + invSent, "Use the " + ENVN[e] + " invoker “" + inv + "” → " + b64(inv), true);
        else add("inv-wrong", "bad", "Part 1 decodes to “" + invSent + "” — the " + ENVN[e] + " invoker is “" + inv + "”", "", "Part 1 = Base64(\"" + inv + "\") = " + b64(inv), true);
      } else if (inv) add("inv-ok", "good", "Part 1 (invoker) is right: " + invSent, "", "", true);
      if (!/^\d+$/.test(p2)) add("ts-format", "bad", "Part 2 (timestamp) is not a number: “" + str(p2, 40) + "”", "", "Use the time in milliseconds since 1970 (13 digits), e.g. " + t, true);
      else {
        const n = +p2, isSec = p2.length === 10, ms = isSec ? n * 1000 : n; sigOut.tsIst = istT(ms);
        if (sigMode === "secs" ? !isSec : isSec) add("ts-unit", "bad", "The timestamp is in " + (isSec ? "seconds (10 digits)" : "milliseconds (13 digits)") + " — " + ENVN[e] + " expects " + (sigMode === "secs" ? "seconds" : "milliseconds (13 digits)"), "Sent: " + p2, sigMode === "secs" ? "Use Math.floor(Date.now()/1000)" : "Use System.currentTimeMillis() / Date.now() / int(time.time()*1000)", true);
        else if (p2.length !== 10 && p2.length !== 13) add("ts-len", "bad", "The timestamp has " + p2.length + " digits", "Sent: " + p2, "13 digits (milliseconds)", true);
        const resDate = (resText.match(/(?:^|\n)\s*date\s*:\s*([^\n]+)/i) || [])[1], rd = resDate ? Date.parse(resDate) : NaN, resTs = (resText.match(/"(?:timestamp|time|serverTime)"\s*:\s*"?(\d{10,13})/) || [])[1];
        const ref = !isNaN(rd) ? rd : resTs ? (resTs.length === 10 ? +resTs * 1000 : +resTs) : 0;
        if (ref && Math.abs(ref - ms) > 5 * 60000) add("ts-skew", "bad", "The timestamp is " + Math.round(Math.abs(ref - ms) / 60000) + " minutes " + (ms < ref ? "older than" : "ahead of") + " the gateway's time", "Signed at " + istT(ms) + " · gateway time " + istT(ref) + ". The gateway only accepts a fresh timestamp.", "Make a new timestamp for every call (don't reuse / cache it) and sync the server clock (NTP).", true);
        else if (ms > t + 2 * 60000) add("ts-future", "bad", "The timestamp is in the future (" + istT(ms) + ")", "The partner server clock is ahead.", "Sync the server clock (NTP).", true);
        else add("ts-info", "info", "Signed at " + istT(ms), "If the call reached vivo more than a few minutes after this, the gateway rejects it as old.", "", false);
      }
      if (/^[A-F0-9]{64}$/.test(p3) && sigMode !== "upper") add("hash-upper", "bad", "Part 3 (hash) is in CAPITAL letters", "", "Use lower-case hex (e.g. .hexdigest() / %02x)", true);
      else if (/^[a-f0-9]{64}$/.test(p3) && sigMode === "upper") add("hash-lower", "bad", "Part 3 is lower-case — " + ENVN[e] + " expects upper-case hex", "", "", true);
      else if (/^[A-Za-z0-9+/]{43}=$/.test(p3)) add("hash-b64", "bad", "Part 3 is Base64 — it must be hex (64 characters 0-9a-f)", "", "Convert the SHA-256 bytes to lower-case hex, not Base64", true);
      else if (!/^[A-Fa-f0-9]{64}$/.test(p3)) add("hash-shape", "bad", "Part 3 is not a SHA-256 hex (64 characters): " + p3.length + " characters", "Sent: " + str(p3, 90), "SHA256Hex(secret + timestamp + body) — 64 hex characters", true);
      // ---- recompute
      if (!secret) add("no-secret", "warn", "The " + ENVN[e] + " secret is not saved in ⚙️ Set-up, so the hash can't be recomputed", "", "Save the secret in Set-up (it stays hidden).", false);
      else if (/^\d+$/.test(p2)) {
        const want = (body) => { const h = sha(secret + p2 + body); return sigMode === "upper" ? h.toUpperCase() : h; };
        const signedBody = sigMode === "nobody" ? "" : sigMode === "imeionly" ? String(objReal && objReal.imei || "") : null;
        const hSent = signedBody != null ? want(signedBody) : want(sentBody), hCanon = signedBody != null ? hSent : canon != null ? want(canon) : null;
        sigOut.expectSent = hSent; sigOut.expectCanon = hCanon;
        if (p3 === hCanon) { add("hash-ok", "good", "The hash is exactly right — the gateway's maths gives the same value", "", "", true); sigOut.match = "canonical"; }
        else if (p3 === hSent && canon != null && sentBody !== canon) {
          sigOut.match = "sent-not-canonical";
          const so = tryJson(sentBody), pretty = /\n|":\s|,\s/.test(sentBody), oo = so.ok ? Object.keys(so.v).join(",") : "", co = Object.keys(JSON.parse(canon)).join(",");
          add("canon", "bad", "The hash matches the body as sent, but the gateway checks the body " + (oo !== co ? "in vivo's field order" : "") + (oo !== co && pretty ? " and " : "") + (pretty ? "without spaces / line breaks" : "") + (oo === co && !pretty ? "in its compact form" : ""),
            (oo !== co ? "Field order sent: " + oo + " → expected: " + co + ". " : "") + (pretty ? "The body has spaces / new lines (pretty-printed). " : "") + "The gateway reads the JSON and checks the signature against it written compactly in this order, so the hash no longer matches.",
            "Build the body as one compact line in this exact order and sign THAT same string: " + canonP() + (SF0 ? "" : " (vivo's response wasn't pasted — this is what the " + ENVN[e] + " gateway expects as set in ⚙️ Set-up)"), SF0 || !resText.trim());
        } else if (p3 === hSent) { add("hash-ok", "good", "The hash is right for the body sent", "", "", true); sigOut.match = "sent"; }
        else {
          // try the known wrong ways
          const secrets = [["the " + ENVN[e] + " secret", secret], [OK.secret ? "the " + ENVN[e === "prod" ? "uat" : "prod"] + " secret" : "", cleanKey(OK.secret || "")], ["the secret with a new line at the end", secret + "\n"], ["the secret with a space", secret + " "], ["the company password as the secret", realPw], ["the invoker name as the secret", inv]].filter((x) => x[0] && x[1]);
          const so = tryJson(sentBody), bodies = [["the body as sent", sentBody]];
          if (canon != null) bodies.push(["the compact body in vivo order", canon]);
          if (so.ok) { bodies.push(["the body with 2-space indent", JSON.stringify(so.v, null, 2)], ["the body with 4-space indent", JSON.stringify(so.v, null, 4)], ["the body with keys sorted A-Z", JSON.stringify(sortKeys(so.v))], ["the compact body (same order)", JSON.stringify(so.v)]); if (pwMasked && obj) bodies.push(["the body with the hidden password text", String(raw)]); }
          if (raw != null) bodies.push(["the body + a new line", sentBody + "\n"], ["the body with Windows line breaks", sentBody.replace(/\n/g, "\r\n")], ["an empty body", ""], ["only the IMEI", String(objReal && objReal.imei || "")]);
          if (objReal && objReal.password) bodies.push(["the body without the password", JSON.stringify(Object.fromEntries(Object.entries(JSON.parse(canon || JSON.stringify(objReal))).filter(([k]) => k !== "password")))]);
          const tsv = [[p2, p2], [p2.length === 13 ? "the timestamp in seconds" : "the timestamp in ms", p2.length === 13 ? String(Math.floor(+p2 / 1000)) : p2 + "000"]];
          const comps = [["secret + timestamp + body", (s, ts, bd) => s + ts + bd], ["secret + body + timestamp", (s, ts, bd) => s + bd + ts], ["timestamp + secret + body", (s, ts, bd) => ts + s + bd], ["body + secret + timestamp", (s, ts, bd) => bd + s + ts], ["body + timestamp + secret", (s, ts, bd) => bd + ts + s], ["timestamp + body", (s, ts, bd) => ts + bd], ["secret + body", (s, ts, bd) => s + bd], ["body only", (s, ts, bd) => bd], ["secret + timestamp", (s, ts, bd) => s + ts], ["invoker + timestamp + body", (s, ts, bd) => inv + ts + bd], ["secret + \"@#\" + timestamp + \"@#\" + body", (s, ts, bd) => s + "@#" + ts + "@#" + bd]];
          const algos = [["SHA-256 hex", (x) => sha(x)], ["SHA-256 hex in CAPITALS", (x) => sha(x).toUpperCase()], ["SHA-256 Base64", (x) => createHash("sha256").update(x, "utf8").digest("base64")], ["MD5", (x) => createHash("md5").update(x, "utf8").digest("hex")], ["SHA-1", (x) => createHash("sha1").update(x, "utf8").digest("hex")], ["SHA-512 (cut)", (x) => createHash("sha512").update(x, "utf8").digest("hex")]];
          const hmacs = [["HMAC-SHA256(secret, timestamp + body)", (s, ts, bd) => createHmac("sha256", s).update(ts + bd).digest("hex")], ["HMAC-SHA256(secret, body)", (s, ts, bd) => createHmac("sha256", s).update(bd).digest("hex")], ["HMAC-SHA256(secret, body + timestamp)", (s, ts, bd) => createHmac("sha256", s).update(bd + ts).digest("hex")], ["HMAC-SHA256 Base64(secret, timestamp + body)", (s, ts, bd) => createHmac("sha256", s).update(ts + bd).digest("base64")]];
          let hit = null, tries = 0;
          const P3 = p3.trim();
          outer: for (const [sn, sv] of secrets) for (const [bn, bv] of bodies) for (const [tn, tv] of tsv) {
            for (const [cn, cf] of comps) for (const [an, af] of algos) { tries++; const h = af(cf(sv, tv, bv)); if (h === P3 || (an === "SHA-512 (cut)" && h.slice(0, 64) === P3)) { hit = { s: sn, b: bn, ts: tn, c: cn, a: an }; break outer; } }
            for (const [hn, hf] of hmacs) { tries++; if (hf(sv, tv, bv) === P3) { hit = { s: sn, b: bn, ts: tn, c: hn, a: "" }; break outer; } }
          }
          sigOut.tries = tries;
          if (hit) {
            const wrong = [];
            if (hit.s !== "the " + ENVN[e] + " secret") wrong.push("signed with " + hit.s);
            if (hit.b !== "the body as sent" && hit.b !== "the compact body in vivo order") wrong.push("hashed " + hit.b + " (not the exact body sent)");
            if (hit.ts !== p2) wrong.push("used " + hit.ts + " inside the hash but sent " + p2 + " in the header");
            if (hit.c !== "secret + timestamp + body") wrong.push("joined the parts as " + hit.c);
            if (hit.a && hit.a !== "SHA-256 hex") wrong.push("used " + hit.a);
            sigOut.match = "variant"; sigOut.hit = hit;
            add("hash-found", "bad", "Found exactly how the partner's code signs: " + wrong.join("; "), "Recomputed " + tries.toLocaleString("en-IN") + " ways — this one gives the partner's hash byte for byte, so this is the confirmed root cause.", "Sign = SHA256Hex(secret + timestamp + body) with the " + ENVN[e] + " secret, the same timestamp as in the header, and the exact body string that is sent" + (canon != null ? " (compact, vivo order: " + canonP() + ")" : ""), true);
            if (/(prod|uat|Production|UAT) secret/.test(hit.s) && hit.s !== "the " + ENVN[e] + " secret") add("secret-env", "bad", "The partner used the " + hit.s.replace(/^the /, "") + " on " + ENVN[e], "", "Use the " + ENVN[e] + " secret.", true);
          } else if (b.ocr && /⍰/.test(SIGV + sentBody)) add("hash-unreadable", "warn", "Some characters of the signature / body could not be read from the screenshot (⍰)", "The hash can only be checked on the exact characters.", "Ask the partner for the text (copy-paste) of the request, or a sharper screenshot — everything else below is still checked.", false);
          else add("hash-wrong", "bad", "The hash does not match — checked " + tries.toLocaleString("en-IN") + " known ways and none gives it", "So the partner is signing with a secret that is not the " + ENVN[e] + " secret vivo issued" + (pwMasked && !realPw ? ", or the real password (hidden in the paste) changes the body" : "") + ", or their HTTP library changes the body after signing (re-encodes the JSON, adds charset / spaces).", (b.ocr ? "If this came from a screenshot, check the hash and body read below against the picture first (one misread character changes everything). Then ask them to " : "Ask them to ") + "(1) confirm the " + ENVN[e] + " secret character by character (no spaces / new lines), (2) log the exact string they hash and the exact body their library sends — they must be identical, (3) use the sample code below.", false);
        }
      }
    }
  }
  // 8) vivo's response
  let res = null, rStatus = 0; const rs = resText.match(/HTTP\/[\d.]+\s+(\d{3})/i) || resText.match(/"?status"?\s*[:=]\s*(\d{3})\b/i); if (rs) rStatus = +rs[1];
  const rj = firstJson(resText); if (rj) { const p = tryJson(rj.text); if (p.ok) res = p.v; }
  const deep = (o, k, n) => { if (!o || typeof o !== "object" || (n || 0) > 6) return undefined; if (k in o) return o[k]; for (const v of Object.values(o)) { const r = deep(v, k, (n || 0) + 1); if (r !== undefined) return r; } return undefined; };
  const rsum = res ? { code: res.code, msg: res.message || res.msg || "", errorCode: deep(res, "errorCode") || "", errorMessage: deep(res, "errorMessage") || "", processStatus: deep(res, "processStatus"), success: res.success, traceId: deep(res, "traceId") || "" } : null;
  const rTxt = (resText || "").toLowerCase(), signFail = /sign\s*(is\s*)?not\s*pass|check\s*sign|signature|gwsign/i.test(resText) && !(res && String(res.code) === "200" && rsum && rsum.processStatus !== false && !rsum.errorCode);
  if (resText.trim()) {
    if (signFail || rStatus === 403) add("res-sign", "bad", "vivo's gateway rejected the signature" + (rsum && rsum.msg ? " (“" + str(rsum.msg, 80) + "”)" : ""), "The gateway checks gwSignature before the API runs; nothing in the body was checked yet.", "", true);
    else if (rStatus === 404 || /page\s*not\s*found|404/.test(rTxt) && !res) add("res-404", "bad", "The gateway says this API isn't there (404)", "", "Check the path /retail-emi/business/" + ep + " — or the API is not opened for this invoker yet (ask vivo IT).", true);
    else if (/invoker|consumer/.test(rTxt) && /not|invalid|unknown|forbid/.test(rTxt)) add("res-invoker", "bad", "The gateway doesn't know / allow this invoker", "", "Use the invoker vivo IT gave for " + ENVN[e] + ": " + inv, true);
    else if (/time\s*(stamp)?\s*(is\s*)?(expire|invalid|out)|request\s*expired/.test(rTxt)) add("res-ts", "bad", "The gateway says the timestamp expired / is invalid", "", "Make a fresh millisecond timestamp for every call and sync the clock.", true);
    else if (rsum && rsum.errorCode) add("res-biz", "info", "The gateway accepted the call — the API answered with business error " + rsum.errorCode, (rsum.errorMessage || rsum.msg || "") + " — this is not a signature problem: the signature and URL" + (/^(INSUFFICIENT_PERMISSION|COMPANY_NAME_IS_NOT_EXISTS|CHECK_PARAM_MISSING)$/.test(rsum.errorCode) ? "" : " and login") + " are fine.", "", true);
    else if (rsum && (String(rsum.code) === "200") && rsum.processStatus !== false) add("res-ok", "good", "vivo answered success", "", "", true);
  }

  // 9) the corrected request (vivo order, compact) + the cURL — exact for the environment
  let fixed = null;
  if (obj) {
    const EP = EAPI_ENDPOINTS[ep], o = {};
    Object.keys(obj).forEach((k) => { const ci = EP.fields.find((f) => f.toLowerCase() === k.toLowerCase()); if (ci) o[ci] = obj[k]; else if (!["stateCode", "state", "erpCode"].includes(k)) { } });
    if ("companyName" in o && typeof o.companyName === "string") { o.companyName = o.companyName.trim(); const ck2 = Object.keys(PWS).find((x) => x.toLowerCase() === o.companyName.toLowerCase()); if (ck2) o.companyName = ck2; }
    if ("imei" in o) o.imei = String(o.imei).replace(/\D/g, "");
    if ("isRocketIdAuthenticated" in o && typeof o.isRocketIdAuthenticated === "string") o.isRocketIdAuthenticated = /^true$/i.test(o.isRocketIdAuthenticated);
    EP.fields.forEach((f) => { if (!(f in o) && !(EP.opt || []).includes(f)) o[f] = f === "password" ? "YOUR_PASSWORD" : f === "companyName" ? (company || "YOUR_COMPANY_NAME") : "<" + f + ">"; });
    const forPartner = Object.assign({}, o, "password" in o ? { password: "YOUR_PASSWORD" } : {});
    const bodyP = canonical(forPartner, ep, bodyMode, cfg), urlF = (E.url || "<gateway URL>") + "/retail-emi/business/" + ep;
    let live = null;
    if (secret && inv) { const oReal = Object.assign({}, o, "password" in o ? { password: realPw || o.password } : {}), bR = canonical(oReal, ep, bodyMode, cfg), ts = String(sigMode === "secs" ? Math.floor(t / 1000) : t), signed = sigMode === "nobody" ? "" : sigMode === "imeionly" ? String(oReal.imei || "") : bR, h0 = sha(secret + ts + signed), h = sigMode === "upper" ? h0.toUpperCase() : h0;
      live = { ts, at: istT(+ts * (ts.length === 10 ? 1000 : 1)), sig: b64(inv) + "@#" + ts + "@#" + h, bodyMasked: maskPw(bR, realPw), hasRealPw: !!(realPw && "password" in o), pwFrom: pwSrc };
      live.curlMasked = "curl -X POST '" + urlF + "' \\\n  -H 'Content-Type: application/json' \\\n  -H 'gwSignature: " + live.sig + "' \\\n  --data-raw '" + live.bodyMasked.replace(/'/g, "'\\''") + "'";
      live.curlReal = realPw ? "curl -X POST '" + urlF + "' \\\n  -H 'Content-Type: application/json' \\\n  -H 'gwSignature: " + live.sig + "' \\\n  --data-raw '" + bR.replace(/'/g, "'\\''") + "'" : "";
    }
    const tsCmd = sigMode === "secs" ? "$(date +%s)" : "$(date +%s%3N)";
    const script = ["#!/bin/bash", "# vivo EMI Business API — " + ENVN[e] + " · " + ep + " — signs and sends one call (Linux / macOS / Git Bash)", "URL='" + urlF + "'", "INVOKER='" + inv + "'", "SECRET='YOUR_" + (e === "prod" ? "PRODUCTION" : "UAT") + "_SECRET'   # from vivo IT — never share", "# exact body: one line, no spaces, this field order — the SAME string is signed and sent", "BODY='" + bodyP.replace(/'/g, "'\\''") + "'", "TS=" + tsCmd + "   # a NEW timestamp for every call", "HASH=$(printf '%s' \"${SECRET}${TS}${BODY}\" | sha256sum | cut -d' ' -f1)" + (sigMode === "upper" ? " && HASH=${HASH^^}" : ""), "SIGN=\"$(printf '%s' \"$INVOKER\" | base64)@#${TS}@#${HASH}\"   # printf, not echo (echo adds a new line)", "curl -sS -X POST \"$URL\" -H 'Content-Type: application/json' -H \"gwSignature: $SIGN\" --data-raw \"$BODY\""].join("\n");
    fixed = { ep, epName: EP.name, env: e, url: urlF, body: bodyP, bodyPretty: JSON.stringify(JSON.parse(bodyP), null, 2), invoker: inv, invB64: inv ? b64(inv) : "", sigMode, bodyMode, script, live, order: Object.keys(JSON.parse(bodyP)) };
  }

  // 10) verdict: the first confirmed blocker in the order the gateway checks things
  const ORDER = ["sig-missing", "sig-name", "sig-dup", "sig-format", "base", "http", "path", "ep-case", "ep-unknown", "env-mismatch", "method", "ct-missing", "ct-wrong", "form-data", "urlencoded", "bom", "smart-quotes", "bad-json", "not-object", "no-body", "inv-plain", "inv-b64", "inv-newline", "inv-space", "inv-env", "inv-wrong", "ts-format", "ts-unit", "ts-len", "ts-skew", "ts-future", "hash-upper", "hash-lower", "hash-b64", "hash-shape", "secret-env", "hash-found", "canon", "hash-wrong", "invisible", "res-404", "res-invoker", "res-ts", "company-space", "company-case", "company-unknown", "pw-env", "pw-space", "pw-wrong"];
  const SIGG = /^(sig-|inv-|ts-|hash-|canon|secret-env|base|http|path|ep-|ct-|bom|smart-quotes|bad-json|form-data|urlencoded|no-body|not-object|env-mismatch|method|invisible|double-slash|query)/;
  // vivo's answer shows how far the call came. An answer from the API itself means the gateway accepted the address, the headers and the
  // signature, so a difference in those can only be in what was pasted; and an answer about something else clears the fields too.
  const ecode = rsum ? String(rsum.errorCode || "") : "", through = F.some((x) => x.id === "res-biz" || x.id === "res-ok");
  const ABOUT = { CHECK_PARAM_MISSING: /^(missing-|field-case|old-|extra-|imei|amount|rocket|company-|pw-)/, COMPANY_NAME_IS_NOT_EXISTS: /^(company-|pw-env)/, INSUFFICIENT_PERMISSION: /^(pw-|company-)/, BI_IMEI_NOT_EXIST: /^imei/ }[ecode];
  if (through) {
    const gate = F.filter((x) => (x.lvl === "bad" || x.lvl === "warn") && (SIGG.test(x.id) || /^(no-url|trailing-slash)$/.test(x.id))); gate.forEach((x) => F.splice(F.indexOf(x), 1));
    if (reqText.trim() && gate.some((x) => x.lvl === "bad")) add("gate-ok", "info", "vivo's API answered this call, so its address, headers and signature were accepted", "What was pasted is not exactly what was sent (" + gate.filter((x) => x.lvl === "bad").slice(0, 3).map((x) => x.title).join("; ") + ") — so this is not the cause.", "", false);
    F.forEach((x) => { if ((x.lvl === "bad" || (x.lvl === "warn" && /^(company-|pw-)/.test(x.id))) && !(ABOUT && ABOUT.test(x.id))) { x.lvl = "warn"; x.sure = false; x.cleared = 1; x.detail = (x.detail ? x.detail + " " : "") + (ecode ? "vivo's answer (" + ecode + ") is about something else, so this is not why the call was refused." : "vivo answered success, so this didn't stop the call."); } });
  }
  const bads = F.filter((x) => x.lvl === "bad").sort((x, y) => { const a1 = ORDER.indexOf(x.id), b1 = ORDER.indexOf(y.id); return (a1 < 0 ? 900 : a1) - (b1 < 0 ? 900 : b1); });
  if (signFail && !bads.some((x) => SIGG.test(x.id))) { const ok = F.some((x) => x.id === "hash-ok"); const f = { id: "rejected-anyway", lvl: "bad", sure: false, title: ok ? "Our recomputation says the signature is right, but the gateway still rejected it" : "The gateway rejected the signature", detail: ok ? "So the difference is outside the maths: the call reached vivo too late after its timestamp (old / reused timestamp, slow retry), the body the partner's library really sends differs from the logged one, or the " + ENVN[e] + " gateway holds a different secret for invoker “" + inv + "” than the one in ⚙️ Set-up." : "", fix: ok ? "Ask the partner to make a fresh timestamp per call and log the exact bytes sent; if it still fails, test the same body here (▶ Test on vivo) — if ours passes, it's their client; if ours fails too, ask vivo IT to confirm the secret." : "", };
    if (!ok && !SIGV) { f.detail = "The gwSignature header isn't in what was pasted, so the exact mistake can't be named yet."; f.fix = "Ask the partner for the full cURL of the same call (with the gwSignature header) and paste it here."; }
    F.push(f); bads.unshift(f); }
  const pool0 = signFail ? bads.filter((x) => SIGG.test(x.id) || x.id === "rejected-anyway") : bads;
  const root = pool0.find((x) => x.sure) || pool0[0] || bads.find((x) => x.sure && x.id !== "res-sign") || bads[0] || null;
  const verdict = root ? "fail" : F.some((x) => x.id === "hash-ok") || F.some((x) => x.id === "res-ok" || x.id === "res-biz") ? "pass" : "check";
  const item = { id: t.toString(36) + randomBytes(2).toString("hex"), at: t, by, env: e, ep, partner: partner || "", verdict, cause: root ? root.title : "", causes: bads.slice(0, 6).map((x) => ({ id: x.id.replace(/^(missing|extra|old|field-case)-.*/, "$1"), title: x.title.replace(/“[^”]*”/g, "…") })) };
  if (!b.dry) await store.set("eapifix:" + item.id, Object.assign({}, item, { req: maskPw(reqText, realPw).slice(0, 6000), res: resText.slice(0, 3000), findings: F }));

  // 11) a reply for the partner (built from the findings; AI only rewrites it more simply when asked)
  const fixes = bads.filter((x) => x.fix).map((x, i) => (i + 1) + ". " + x.title + "\n   → " + x.fix);
  let reply = "Hi " + (partner || "team") + ",\n\nWe checked the " + ENVN[e] + " request you shared for " + ep + ".\n\n" + (root ? "Root cause: " + root.title + (root.detail ? "\n" + root.detail : "") + "\n\nPlease correct:\n" + (fixes.join("\n") || "—") : (ecode ? "We found no error in the request itself. vivo's system answered " + ecode + (rsum.errorMessage || rsum.msg ? " (" + str(rsum.errorMessage || rsum.msg, 200) + ")" : "") + ", which is about this IMEI / store / model, not about the way the API is called." : !sigH.length ? "We found no error in what was shared. To check the signature too, please send the full cURL with its headers." : "We found no error in the request itself; the signature and fields are correct.")) +
    (fixed ? "\n\nCorrect request (" + ENVN[e] + "):\nPOST " + fixed.url + "\nHeaders:\n  Content-Type: application/json\n  gwSignature: Base64(\"" + fixed.invoker + "\") + \"@#\" + timestamp + \"@#\" + SHA256Hex(secret + timestamp + body)\n  Base64(\"" + fixed.invoker + "\") = " + fixed.invB64 + "\n  timestamp = current time in " + (sigMode === "secs" ? "seconds" : "milliseconds (13 digits)") + ", new for every call\nBody (send exactly this one line, this field order — and sign the very same string):\n" + fixed.body + "\n\nEasiest: import the attached Postman collection, fill the variables secret and password (Collection → Variables) and press Send — it signs every request by itself.\n\nShell script that signs and sends it:\n" + fixed.script : "") + "\n\nRegards,\nvivo Business Innovation";
  if (b.ai && askAI) {
    const r = await askAI(envV, "Rewrite this as a short, polite, very clear e-mail to the partner's developer. Keep every technical value (URL, body, header format, script) exactly as written. No new facts.", maskPw(reply, realPw), [], aiFetch, { maxTokens: 1800, label: "DRAFT", budgetMs: 20000, callMs: 18000 });
    if (r && r.ok && r.text && r.text.includes(fixed ? fixed.body : "")) reply = r.text;
  }
  return J(200, { ok: true, id: item.id, env: e, ep, partner, verdict, root, findings: F, parsed: { kind: R.kind, url, method: R.method, headers: R.headers.map((h) => [h[0], /sign/i.test(h[0]) ? h[1] : h[1]]), body: maskPw(raw == null ? "" : String(raw), realPw) }, sig: sigOut, res: rsum, status: rStatus, fixed, reply: maskPw(reply, realPw), fmt: E.fmt || "compact|ok" });
}
