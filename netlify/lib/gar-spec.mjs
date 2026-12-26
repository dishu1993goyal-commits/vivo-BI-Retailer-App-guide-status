// Garantie API for V-Shield plans — the facts of the partner's guide (v2.0) and what is worked out from them:
// the five calls, every answer in plain words, the practice answers, the test cases, checks before sending, sample code and Postman files.
// Pure functions without storage: garantie-core.mjs (the tool), functions/garantie.mjs (practice address, results from Postman) and the tests use them.
// No key, no contact person and no customer data of the guide is kept here. Every IMEI, name and number below is made up.
export const GUIDE = { ver: "2.0", date: "4 August 2026" };
export const HOSTS = { qa: "https://qa.garantie.in", prod: "https://platform.garantie.in" };
export const ENVN = { practice: "Practice", qa: "QA", prod: "Production" };

// ------------------------------------------------------------------ dates (always India time)
export const today = (t) => new Date((t || Date.now()) + 19800000).toISOString().slice(0, 10);
export const addD = (iso, n) => new Date(Date.parse(iso + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
export const addM = (iso, m) => { const [y, mo, d] = iso.split("-").map(Number), k = new Date(Date.UTC(y, mo - 1 + m, 1)), last = new Date(Date.UTC(k.getUTCFullYear(), k.getUTCMonth() + 1, 0)).getUTCDate(); return new Date(Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), Math.min(d, last))).toISOString().slice(0, 10); };
export const dmy = (iso) => (/^\d{4}-\d\d-\d\d/.test(iso || "") ? iso.slice(8, 10) + "/" + iso.slice(5, 7) + "/" + iso.slice(0, 4) : "");
export const isoOf = (v) => { const m = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec(String(v || "")); if (!m) return ""; const i = m[3] + "-" + m[2] + "-" + m[1], d = new Date(i + "T00:00:00Z"); return isNaN(d) || d.toISOString().slice(0, 10) !== i ? "" : i; };
const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const nice = (iso) => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(iso || ""); return m ? +m[3] + " " + MON[m[2] - 1] + " " + m[1] : ""; };

// ------------------------------------------------------------------ IMEI
const chk = (s) => { let t = 0; for (let i = 0; i < s.length; i++) { let n = +s[s.length - 1 - i]; if (i % 2 === 0) { n *= 2; if (n > 9) n -= 9; } t += n; } return String((10 - (t % 10)) % 10); };
export const imeiOk = (v) => /^\d{15}$/.test(String(v || "")) && chk(String(v).slice(0, 14)) === String(v)[14];
const im = (n) => { const s = "86123450" + String(n).padStart(6, "0"); return s + chk(s); };

// ------------------------------------------------------------------ the plans and the five calls
export const PLANS = { CDP: { n: "Complete damage protection", win: 3 }, SDP: { n: "Screen damage protection", win: 3 }, EW: { n: "Extended warranty", win: 270 } };
// field: k name, t type (text · number · date), must, say (meaning), vrs (where VRS takes it from), rule
const F = (k, t, must, say, vrs, rule) => ({ k, t, must: !!must, say, vrs, rule: rule || "" });
export const APIS = {
  models: { n: "Model list", m: "GET", p: "/api/get-models/v2", say: "All phone models Garantie covers at the moment.", when: "Every morning, and when a model isn't found", f: [] },
  price: { n: "Plan price", m: "POST", p: "/api/premium-info/v2", say: "Price of each plan for one model, with a running promotion.", when: "Right after the IMEI scan", f: [F("model_name", "text", 1, "Phone model", "Item model of the scanned IMEI, changed to Garantie's spelling", "Exactly as in the model list, e.g. Y400 5G(8+256G): no “vivo”, no colour, no space before the bracket")] },
  issue: { n: "Issue a plan", m: "POST", p: "/api/issue-plan/v2", say: "Books the plan for one IMEI and returns the policy number.", when: "Right after the invoice is saved and paid, before printing", f: [
    F("plan_type", "text", 1, "Plan", "Plan chosen at the counter", "CDP, SDP or EW, capital letters"),
    F("model_name", "text", 1, "Phone model", "Item model of the scanned IMEI, changed to Garantie's spelling", "Exactly as in the model list"),
    F("imei_number", "text", 1, "IMEI 1", "IMEI 1 of the phone on the invoice", "15 digits, sent as text"),
    F("customer_name", "text", 1, "Customer's full name", "Bill to: name", ""),
    F("mobile_number", "text", 1, "Customer's mobile", "Bill to: mobile", "10 digits without +91"),
    F("email", "text", 0, "Customer's e-mail", "Bill to: e-mail, if given", "Valid address"),
    F("subscription_fee", "number", 1, "Plan price", "Answer of the price call: promotional_premium if has_promotion is true, otherwise premium", "Number, no quotes"),
    F("state", "text", 1, "vivo state code", "State code of the store's state company", "Like INGJ01"),
    F("city", "text", 0, "City", "Bill to: city", ""),
    F("address_line1", "text", 0, "Address", "Bill to: address", ""),
    F("invoice_date", "date", 1, "Invoice date", "Date of the VRS invoice", "dd/mm/yyyy, not in the future"),
    F("invoice_number", "text", 1, "Invoice number", "Number of the VRS invoice", ""),
    F("invoice_amount", "number", 1, "Price of the phone (MOP)", "Price of the phone on the invoice, GST included, without plan and accessories", "Number, no quotes"),
    F("disbursement_date", "date", 0, "Loan paid out on", "Finance approval, only for finance sales", "dd/mm/yyyy, not in the future"),
    F("partner_dealer_code", "text", 1, "Garantie's code of the store", "New store master field, given by Garantie", ""),
    F("vivo_dealer_code", "text", 1, "vivo dealer code", "Store master", ""),
    F("agreement_number", "text", 1, "Loan agreement number", "Finance approval. Cash sale: to be agreed with Garantie", "Mandatory for Garantie"),
    F("promoter_id", "text", 0, "Promoter (VBA) ID", "Sales person of the invoice", ""),
    F("vendor_name", "text", 0, "Vendor", "Seller company of the store", "")] },
  details: { n: "Plan details", m: "POST", p: "/api/plan-details/v2", say: "Status, dates, policy document, claim status and the customer's portal link of a plan.", when: "Right after the plan is issued, and at every reprint", f: [F("imei_number", "text", 1, "IMEI 1", "IMEI 1 of the phone on the invoice", "15 digits, sent as text"), F("mobile", "text", 1, "Customer's mobile", "The same mobile as in the plan", "10 digits. The name is “mobile” here, not mobile_number")] },
  cancel: { n: "Cancel a plan", m: "POST", p: "/api/cancel-plan/v2", say: "Takes back a plan within 15 days, as long as no claim was raised.", when: "When the credit note of a returned phone is saved", f: [F("policy_number", "text", 0, "Policy number", "Saved with the invoice", "At least one of the two"), F("agreement_number", "text", 0, "Loan agreement number", "Saved with the invoice", "At least one of the two")] },
};
const byPath = (p) => Object.keys(APIS).find((k) => APIS[k].p === p) || "";
export const apiOf = (url) => { let p = String(url || ""); const i = p.indexOf("/api/"); p = i < 0 ? "" : p.slice(i).split(/[?#]/)[0].replace(/\/+$/, ""); return byPath(p); };

// ------------------------------------------------------------------ every answer in plain words
// a: calls · h: HTTP code · w: where the text stands · t: text · g: printed like this in the guide (0 = the guide only describes it) · x: how it is recognised
// n: name · c: text for the counter · who: who acts · v: what VRS does (fix · drop · retry · it · show) · d: reason · do: what to do
const E = (id, a, h, w, t, g, n, c, who, v, d, todo, x) => ({ id, a, h, w, t, g, n, c, who, v, d, do: todo, x });
export const ERRS = [
  E("json", "price issue cancel details", 400, "error", "Invalid JSON format in request payload.", 1, "Request can't be read", "The plan can't be booked right now. vWork support has been informed.", "vivo IT", "it", "The body isn't valid JSON.", "Build the body with a JSON library, never by joining text.", /invalid json/i),
  E("nokey", "*", 401, "error", "Missing Auth-Key header", 1, "No key sent", "V-Shield isn't available right now. The invoice is printed without the plan.", "vivo IT", "it", "The header Auth-Key is missing.", "Send the header Auth-Key with every call. The guide names 400 and 401 for this case, so VRS should accept both.", /missing auth-?key/i),
  E("badkey", "*", 401, "error", "Invalid or inactive Auth-Key", 1, "Key not accepted", "V-Shield isn't available right now. The invoice is printed without the plan.", "vivo IT", "it", "The key is wrong, switched off or belongs to the other environment.", "Check the key saved for this environment. If it is right, ask Garantie whether it is active.", /invalid or inactive auth-?key/i),
  E("ip", "*", 403, "error", "Unauthorized IP address", 1, "Network address not allowed", "V-Shield isn't available right now. The invoice is printed without the plan.", "Garantie", "it", "Garantie only accepts calls from network addresses it has on its list.", "Ask Garantie to add the address named in the answer.", /unauthorized ip|not allowed for this client/i),
  E("nomodels", "models price", 422, "error", "No active models available for the selected criteria.", 1, "No model is active", "No V-Shield plan is available right now.", "Garantie", "drop", "Garantie has no active model for this key.", "Ask Garantie to switch on the vivo models for the key.", /no active models/i),
  E("modelreq", "price", 422, "message", "model_name is required", 1, "Model is missing", "No price for this phone. vWork support has been informed.", "vivo IT", "it", "model_name is missing or empty.", "Send the model of the scanned IMEI.", /model_name is required/i),
  E("noplan", "price issue", 422, "message", "No plans available for this model", 1, "No plan for this model", "There is no V-Shield plan for this phone.", "BI team", "drop", "Garantie has no plan for this model, or the model is written differently.", "Compare the spelling with the model list. If the model is missing there, ask Garantie to add it.", /no plans available/i),
  E("field", "issue", 422, "error", "Missing or invalid mandatory field", 0, "A field is missing or wrong", "Please complete the customer data and try again.", "Store", "fix", "A mandatory field is empty or has the wrong format.", "Check the field named in the answer. VRS should check all fields before it sends them.", /mandatory field|field-level|validation failed|is required|must be a valid|must be a number|valid email/i),
  E("dealer", "issue", 422, "error", "Invalid partner or vivo dealer code", 0, "Dealer code not known", "This store isn't set up for V-Shield yet. The invoice is printed without the plan.", "BI team", "drop", "partner_dealer_code or vivo_dealer_code isn't on Garantie's list, or the two don't belong together.", "Send Garantie the store with both codes and correct the store master.", /dealer code/i),
  E("ptype", "issue", 422, "error", "Invalid or unsupported plan type", 0, "Plan type not known", "The plan can't be booked right now. vWork support has been informed.", "vivo IT", "it", "plan_type isn't CDP, SDP or EW in capital letters.", "Use the names from the price answer.", /plan type/i),
  E("imei15", "issue", 422, "error", "The IMEI number must be 15 digits.", 1, "IMEI isn't 15 digits", "The IMEI must have 15 digits. Please scan it again.", "Store", "fix", "imei_number has too few or too many digits, or other characters.", "Scan the barcode again.", /must be 15 digits/i),
  E("imeibad", "issue", 422, "error", "Invalid IMEI number.", 1, "IMEI isn't valid", "This IMEI isn't valid. Please scan it again.", "Store", "fix", "The check digit is wrong or the IMEI doesn't exist.", "Scan again. VRS can test the check digit before it sends the call.", /invalid imei/i),
  E("imeival", "issue", 422, "error", "IMEI validation failed", 0, "IMEI not confirmed", "Garantie couldn't confirm this IMEI. Please scan it again. If the message stays, print without the plan.", "BI team", "fix", "Garantie couldn't check the IMEI.", "Send the IMEI to Garantie if it is a vivo phone from the store's stock.", /imei validation failed/i),
  E("mismatch", "issue", 422, "error", "IMEI and model name mismatch", 0, "IMEI and model don't match", "The IMEI belongs to another model. Please scan the phone again.", "Store", "fix", "The IMEI belongs to another model than model_name.", "Take the model from the IMEI, never from a list the cashier chooses from.", /mismatch/i),
  E("actfut", "issue", 422, "error", "Activation date is in the future", 0, "Activation date in the future", "The plan can't be booked for this phone right now. vWork support has been informed.", "BI team", "drop", "The phone's activation date lies in the future.", "Check the activation date of the IMEI in vWork.", /activation date/i),
  E("win3", "issue", 422, "error", "SDP/CDP issuance window exceeded (3 days)", 0, "Too late for a damage plan", "Damage plans can be bought only within 3 days of the phone's purchase.", "Customer", "drop", "CDP and SDP must be booked within 3 days.", "VRS should hide CDP and SDP for older invoices.", /(sdp|cdp)[^.]*window|window[^.]*3 days/i),
  E("win270", "issue", 422, "error", "EW issuance window exceeded (270 days)", 0, "Too late for the extended warranty", "The extended warranty can be bought only within 270 days of the phone's purchase.", "Customer", "drop", "EW must be booked within 270 days.", "VRS should hide EW for older invoices.", /ew[^.]*window|window[^.]*270 days/i),
  E("already", "issue", 422, "error", "Plan already purchased for the given IMEI", 0, "The phone already has a plan", "This phone already has a V-Shield plan.", "Customer", "drop", "Another seller has already sold a plan for this IMEI.", "Take the plan off the sale and pay back its amount.", /already purchased/i),
  E("conflict", "issue", 422, "error", "Plan conflict detected for the IMEI", 0, "Doesn't go with the present plan", "This plan can't be added to the plan the phone already has.", "Customer", "drop", "The IMEI already has a plan that can't be combined with this one.", "Show the present plan with the plan-details call.", /conflict/i),
  E("fee", "issue", 422, "error", "Subscription fee does not match system-configured pricing", 0, "Price isn't the present one", "The price of the plan has changed. Please choose the plan again.", "Store", "fix", "subscription_fee differs from Garantie's present price.", "Call the price again and show the new price before the customer pays.", /fee (does not|doesn't) match|subscription fee/i),
  E("invdate", "issue", 422, "error", "Invoice date is in the future or not valid", 0, "Invoice date not accepted", "The invoice date isn't accepted. vWork support has been informed.", "vivo IT", "it", "invoice_date or disbursement_date lies in the future or isn't dd/mm/yyyy.", "Send dates as dd/mm/yyyy in India time.", /(invoice|disbursement)[ _]date/i),
  E("ctx", "cancel", 400, "message", "API client context missing.", 1, "Garantie doesn't know who is calling", "The plan couldn't be cancelled yet. It is sent again.", "vivo IT", "it", "The key wasn't sent or isn't linked to a client.", "Check the header Auth-Key.", /client context missing/i),
  E("noid", "cancel", 422, "message", "Either policy_number or agreement_number is required.", 1, "No number sent", "The plan couldn't be cancelled yet. vWork support has been informed.", "vivo IT", "it", "Both numbers are missing.", "Send the policy number saved with the invoice.", /either policy_number or agreement_number/i),
  E("notfound", "cancel", 404, "message", "Order not found or cannot be cancelled. Please verify the policy number/agreement number and ensure it was issued by your organization.", 1, "Plan not found", "Garantie doesn't find this plan. The BI team checks it.", "BI team", "show", "The number is wrong, or the plan was sold by another partner.", "Compare the number with the one saved at the sale.", /order not found/i),
  E("done", "cancel", 422, "message", "This plan has already been cancelled.", 1, "Already cancelled", "The plan is already cancelled.", "–", "ok", "The plan was cancelled before.", "VRS treats this as done and sets the status to Cancelled.", /already been cancelled/i),
  E("late", "cancel", 422, "message", "Cancellation window has expired. Plans can only be cancelled within 15 days of issuance.", 1, "Too late to cancel", "The plan can't be cancelled after 15 days. Its price isn't paid back.", "Customer", "show", "More than 15 days since the plan was issued.", "Pay back the phone only, or ask Garantie for an exception.", /cancellation window/i),
  E("claim", "cancel", 422, "message", "Policy cannot be cancelled because a claim has already been initiated.", 1, "A claim is running", "The plan can't be cancelled, because a claim was already raised.", "Customer", "show", "A claim was raised for the plan.", "The customer clears the claim with Garantie first.", /claim has already been/i),
  E("nopol", "details", 404, "message", "No policy found for the given IMEI and mobile number.", 1, "No plan for this IMEI and mobile", "No plan is found for this IMEI and mobile number.", "Store", "fix", "IMEI and mobile must both belong to the same plan.", "Use the mobile number the plan was sold with.", /no policy found/i),
  E("mob10", "details", 422, "message", "mobile must be a valid 10-digit number.", 1, "Mobile isn't 10 digits", "Please enter the 10-digit mobile number.", "Store", "fix", "mobile is missing or not 10 digits.", "Send 10 digits without +91.", /mobile must be/i),
  E("server", "*", 500, "error", "Internal server error. Please try again later.", 1, "Garantie's system has a problem", "Garantie's system doesn't answer right now. The policy number follows by SMS.", "Garantie", "retry", "An error inside Garantie's system.", "Send the same call again after a few minutes. A plan is never booked twice for one IMEI.", /internal server error/i),
];
export const VRSDO = { fix: "Show the text, let the cashier correct it and send again", drop: "Take the plan off the sale, pay back its amount and print the invoice without it", retry: "Keep the plan as pending and send the same call again automatically", it: "Print the invoice without the plan and alert vivo IT", show: "Show the text, nothing is changed", ok: "Treat it as done" };
export const msgOf = (j) => { if (!j || typeof j !== "object") return ""; const a = [j.error, j.message].filter((x) => typeof x === "string" && x.trim()); return [...new Set(a)].join(" · "); };
export function explain(api, status, j, err) {   // one answer → what it means and what VRS does with it
  if (err) return { ok: false, id: "none", n: "No answer", d: err, c: "Garantie's system doesn't answer right now. The policy number follows by SMS.", who: "Garantie", v: "retry", do: "The result isn't known. Send the same call again: if the plan was booked, Garantie returns the same policy." };
  const t = msgOf(j), good = status >= 200 && status < 300 && j && j.success === true;
  if (good) {
    const d = j.data || {};
    if (api === "models") { const L = (d.models || []).filter(Boolean); return { ok: true, id: "ok", n: L.length + " model" + (L.length === 1 ? "" : "s") + " can get a plan", d: "Save the list. VRS offers a plan only for these models.", v: "ok" }; }
    if (api === "price") { const P = d.product_details || {}, k = Object.keys(P); return { ok: true, id: "ok", n: k.length ? k.length + " plan" + (k.length === 1 ? "" : "s") + " for this phone" : "No plan in the answer", d: "Show these plans at the counter. The price to send later is the promotion price if there is one.", v: "ok" }; }
    if (api === "issue") return d.policy_number ? (/already issued/i.test(j.message || "") ? { ok: true, id: "same", n: "This phone already had the plan", d: "Garantie returned the plan that exists. No second plan was booked. VRS saves it like a new one and compares fee and dates.", v: "ok" } : { ok: true, id: "ok", n: "Plan is booked", d: "Save the policy number, fetch the plan details and print the invoice.", v: "ok" }) : { ok: false, id: "nonum", n: "Success without a policy number", d: "The answer says success, but policy_number is missing.", who: "Garantie", v: "retry", do: "VRS must not print the plan as booked without a policy number. Send again." };
    if (api === "details") return { ok: true, id: "ok", n: "Plan is " + String(d.policy_status || "found").toLowerCase(), d: "The portal link may be saved and printed as a QR code. The link to the policy document ends after about an hour, so fetch it again each time.", v: "ok" };
    return { ok: true, id: "ok", n: "Plan is cancelled", d: "Set the plan to Cancelled and pay back its amount with the credit note.", v: "ok" };
  }
  let e = ERRS.find((x) => x.x.test(t) && (x.a === "*" || x.a.split(" ").includes(api))) || ERRS.find((x) => x.x.test(t));
  if (!e && status === 401) e = ERRS.find((x) => x.id === "badkey"); if (!e && status === 403) e = ERRS.find((x) => x.id === "ip"); if (!e && status >= 500) e = ERRS.find((x) => x.id === "server");
  if (e) { const o = { ok: false, id: e.id, n: e.n, d: e.d, c: e.c, who: e.who, v: e.v, do: e.do }; if (e.id === "ip") { const m = /IP \(([^)]+)\)/i.exec(t); if (m) { o.ip = m[1]; o.do = "Ask Garantie to add " + m[1] + " to the allowed addresses."; } } return o; }
  if (!j) return { ok: false, id: "nojson", n: status ? "The answer isn't JSON" : "No answer", d: "HTTP " + status + ". A page or a proxy answered instead of the API, or the address is wrong.", c: "Garantie's system doesn't answer right now. The policy number follows by SMS.", who: "Garantie", v: "retry", do: "Check the base address and the path." };
  return { ok: false, id: "new", n: "A text the guide doesn't know", d: t || "HTTP " + status + " without a text.", c: "The plan can't be booked right now.", who: "Garantie", v: status === 422 || status === 400 || status === 404 ? "drop" : "retry", do: "Ask Garantie what this answer means and add it to the list." };
}

// ------------------------------------------------------------------ model names: vWork writes them with brand, colour and spaces
export function modelKey(v) { return String(v || "").toLowerCase().replace(/\bvivo\b/g, "").replace(/\bgb\b|(?<=\d)\s*gb\b/g, "").replace(/(\d)\s*g(?=\s*[)\],;]|\s*$)/g, "$1").replace(/[^a-z0-9+]/g, ""); }
export function toModel(v, list) {   // "vivo Y400 5G (8 GB + 256 GB), Olive Green" → { m: "Y400 5G(8+256G)", sure }
  const s = String(v || "").replace(/\b(ram|rom|storage|internal)\b/gi, " ").replace(/(\d\s*gb?)\s*,\s*(?=\d)/gi, "$1+").replace(/\s+/g, " ").trim(); if (!s) return { m: "", sure: false, near: [] }; const L = list || []; if (L.includes(s)) return { m: s, sure: true, near: [] };
  const mem = /(\d{1,2})\s*(?:gb?)?\s*[+/]\s*(\d{2,4}|[12]\s*tb)\s*(?:gb?)?/i.exec(s), base = (mem ? s.slice(0, mem.index) : s.split(/[,|]/)[0]).replace(/\bvivo\b/gi, "").replace(/[([\s,-]+$/, "").replace(/\s+/g, " ").trim(), std = mem ? base + "(" + mem[1] + "+" + mem[2].replace(/\s/g, "").toUpperCase() + (/tb/i.test(mem[2]) ? "" : "G") + ")" : base;
  const k = modelKey(std), hit = L.find((x) => x.toLowerCase() === std.toLowerCase()) || L.find((x) => modelKey(x) === k); if (hit) return { m: hit, sure: true, near: [] };
  const b = modelKey(base), near = L.filter((x) => b && modelKey(x.split("(")[0]) === b).concat(L.filter((x) => b.length > 1 && modelKey(x).startsWith(b))).filter((x, i, a) => a.indexOf(x) === i).slice(0, 6); return { m: std, sure: false, near };
}

// ------------------------------------------------------------------ checks before sending (the same list VRS should run at the counter)
export function lint(api, b, o = {}) {   // → [ [level bad|warn, field, text] ]
  const R = [], add = (l, f, t) => R.push([l, f, t]), A = APIS[api], D0 = o.today || today(); if (!A || !b || typeof b !== "object" || Array.isArray(b)) return A && api !== "models" ? [["bad", "", "The body isn't a JSON object."]] : R;
  const has = (k) => b[k] != null && String(b[k]).trim() !== "", L = o.models || [];
  A.f.forEach((f) => { if (f.must && !has(f.k)) add("bad", f.k, f.say + " is missing."); });
  Object.keys(b).forEach((k) => { if (!A.f.some((f) => f.k === k) && k !== "notes") add("warn", k, "“" + k + "” isn't in Garantie's guide for this call."); });
  if (has("model_name")) { if (L.length && !L.includes(b.model_name)) { const m = toModel(b.model_name, L); add("bad", "model_name", m.sure ? "Garantie writes this model “" + m.m + "”." : "This model isn't in the model list." + (m.near.length ? " Similar: " + m.near.join(", ") : "")); } else if (/vivo|\s\(|\)\s*\S/i.test(b.model_name)) add("bad", "model_name", "Without “vivo”, colour and the space before the bracket, e.g. Y400 5G(8+256G)."); }
  if (has("imei_number")) { const i = String(b.imei_number); if (typeof b.imei_number !== "string") add("warn", "imei_number", "Send the IMEI as text in quotes."); if (!/^\d{15}$/.test(i)) add("bad", "imei_number", "The IMEI must have 15 digits. This one has " + i.replace(/\D/g, "").length + "."); else if (!imeiOk(i)) add("bad", "imei_number", "The check digit of the IMEI is wrong. Please scan again."); }
  ["mobile_number", "mobile"].forEach((k) => { if (has(k) && !/^[6-9]\d{9}$/.test(String(b[k]))) add("bad", k, "10 digits without +91, starting with 6 to 9."); });
  if (api === "details" && has("mobile_number") && !has("mobile")) add("bad", "mobile", "In this call the field is called “mobile”.");
  if (has("email") && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(b.email)) add("bad", "email", "This isn't a valid e-mail address.");
  if (has("plan_type") && !PLANS[b.plan_type]) add("bad", "plan_type", "Only CDP, SDP or EW in capital letters.");
  ["subscription_fee", "invoice_amount"].forEach((k) => { if (has(k)) { if (typeof b[k] !== "number") add("warn", k, "Send a number without quotes."); if (!(+b[k] > 0)) add("bad", k, "Must be above 0."); } });
  ["invoice_date", "disbursement_date"].forEach((k) => { if (!has(k)) return; const i = isoOf(b[k]); if (!i) add("bad", k, "Write the date as dd/mm/yyyy, e.g. " + dmy(D0) + "."); else if (i > D0) add("bad", k, "The date lies in the future."); else if (k === "invoice_date" && PLANS[b.plan_type] && days(i, D0) > PLANS[b.plan_type].win) add("bad", k, days(i, D0) + " days old. " + b.plan_type + " can be booked only within " + PLANS[b.plan_type].win + " days."); });
  if (api === "issue" && has("subscription_fee") && o.price) { const p = o.price[b.plan_type]; if (p) { const f = feeOf(p); if (+b.subscription_fee !== f) add("bad", "subscription_fee", "Garantie's present price is " + f + "."); } }
  if (api === "cancel" && !has("policy_number") && !has("agreement_number")) add("bad", "policy_number", "Send the policy number or the agreement number.");
  return R;
}
export const feeOf = (p) => (p && p.has_promotion && p.promotional_premium != null ? +p.promotional_premium : p ? +p.premium : 0);

// ------------------------------------------------------------------ practice: answers exactly as the guide describes them
const pr = (c, s, e, promo) => ({ CDP: [c], SDP: [s], EW: [e, promo] });
const PMODEL = { "Y400 5G(8+256G)": pr(1320, 880, 1100, 799), "Y400 5G(8+128G)": pr(1290, 860, 1060), "T1(4+128G)": pr(940, 620, 780), "T1(6+128G)": pr(990, 660, 820), "T1(8+128G)": pr(1040, 690, 860), "T1 Pro 5G(8+128G)": pr(1450, 970, 1210) };
export const PM = "Y400 5G(8+256G)";
// the practice phones: k = role
export const PHONES = [
  { k: "imei1", i: im(101), m: PM, say: "New phone, no plan yet" }, { k: "imei2", i: im(102), m: PM, say: "Second new phone" }, { k: "imei3", i: im(103), m: PM, say: "Third new phone" },
  { k: "imeiOther", i: im(104), m: "T1(6+128G)", say: "Phone of another model" }, { k: "imeiTaken", i: im(105), m: PM, say: "Has a plan from another seller" }, { k: "imeiOld", i: im(106), m: PM, say: "Plan sold 20 days ago, too late to cancel" }, { k: "imeiClaim", i: im(107), m: PM, say: "Plan with a running claim" },
  { k: "imeiFut", i: im(108), m: PM, say: "Activation date in the future" }, { k: "imeiConf", i: im(109), m: PM, say: "Has a plan that can't be combined" }, { k: "imeiErr", i: im(110), m: PM, say: "Garantie's system has a problem (500)" }, { k: "imeiSlow", i: im(111), m: PM, say: "Garantie doesn't answer" }, { k: "imeiFree", i: im(112), m: PM, say: "Never sold with a plan" },
];
const ph = (k) => PHONES.find((x) => x.k === k);
export const PDATA = { model: PM, name: "Asha Sample", mobile: "9000000001", email: "asha@example.com", city: "New Delhi", addr: "House 7, Sample Colony", state: "INDL01", amount: "28999", pdc: "DLD90001", vdc: "DLR900000001", promoter: "VBA000001", vendor: "Sample State Company" };
export function practiceSeed(t) {
  const D0 = today(t), mk = (o) => Object.assign({ name: PDATA.name, mobile: PDATA.mobile, model: PM, fee: 1320, promo: false, type: "CDP", vendor: "vrs", st: "Active", claim: "" }, o);
  return { at: t, n: 100, pol: [
    mk({ no: "99260000000051", imei: ph("imeiTaken").i, vendor: "other", agr: "OTHER-0001", iss: addD(D0, -2), mobile: "9000000009" }),
    mk({ no: "99260000000062", imei: ph("imeiOld").i, agr: "LN-OLD-0001", iss: addD(D0, -20) }),
    mk({ no: "99260000000073", imei: ph("imeiClaim").i, agr: "LN-CLAIM-0001", iss: addD(D0, -6), claim: "Claim in progress" }),
    mk({ no: "99260000000084", imei: ph("imeiConf").i, agr: "LN-CONF-0001", iss: addD(D0, -1), type: "SDP", fee: 880, keep: 1 }),
  ] };
}
const priceOf = (m, D0) => { const P = PMODEL[m]; if (!P) return null; const o = {}; Object.keys(P).forEach((k) => { const [a, b] = P[k]; o[k] = { model_name: m, premium: a, coverage_duration_in_months: 12, has_promotion: b != null, promotional_premium: b == null ? null : b, discount_percentage: b == null ? null : Math.floor((a - b) / a * 100) }; }); return o; };
const span = (p) => ({ start_date: p.iss, end_date: addD(addM(p.iss, 12), -1) });
const planOut = (p) => Object.assign({ policy_number: p.no, any_promotion: !!p.promo, applied_subscription_fee: p.fee }, span(p), { issuance_date: p.iss });
// q: { m, p (path), key: ok|none|bad|ip, raw } · S = the practice data, changed in place · returns { status, body } or { wait: 1 } (no answer)
export function practice(S, q, o = {}) {
  const t = o.t || Date.now(), D0 = today(t), R = (status, body) => ({ status, body }), er = (code, error, x) => R(code, Object.assign({ success: false, error, code }, x || {})), ms = (code, message) => R(code, { success: false, code, message }), txt = (id) => ERRS.find((e) => e.id === id).t, api = byPath(q.p);
  if (q.key === "none") return R(401, { success: false, error: "Missing Auth-Key header" });
  if (q.key === "ip") return R(403, { success: false, code: 403, error: "Unauthorized IP address", message: "Your IP (" + (o.ip || "203.0.113.10") + ") is not allowed for this client." });
  if (q.key !== "ok") return R(401, { success: false, error: "Invalid or inactive Auth-Key", code: 401, data: [] });
  if (!api) return R(404, { success: false, code: 404, message: "Not Found" }); if (q.m !== APIS[api].m) return R(405, { success: false, code: 405, message: "Method Not Allowed" });
  if (api === "models") return R(200, { success: true, message: "Active model list fetched successfully", data: { models: Object.keys(PMODEL) } });
  let b = null; try { b = JSON.parse(q.raw); } catch (e) { } if (!b || typeof b !== "object" || Array.isArray(b)) return er(400, "Invalid JSON format in request payload.");
  const has = (k) => b[k] != null && String(b[k]).trim() !== "";
  if (api === "price") { if (!has("model_name")) return ms(422, "model_name is required"); const P = priceOf(b.model_name, D0); return P ? R(200, { success: true, message: "Available plans fetched successfully", data: { product_details: P } }) : ms(422, "No plans available for this model"); }
  if (api === "details") {
    if (!/^\d{15}$/.test(String(b.imei_number || ""))) return ms(422, "imei_number must be a valid 15-digit number."); if (!/^\d{10}$/.test(String(b.mobile || ""))) return ms(422, "mobile must be a valid 10-digit number.");
    const L = S.pol.filter((x) => x.imei === String(b.imei_number) && x.mobile === String(b.mobile) && x.vendor === "vrs"), p = L.filter((x) => x.st === "Active").pop() || L.pop(); if (!p) return ms(404, "No policy found for the given IMEI and mobile number.");
    const sp = span(p); return R(200, { success: true, message: "Plan details fetched successfully", data: { policy_number: p.no, issuance_date: p.iss, policy_document_url: (o.base || "https://practice.example") + "/plan/" + p.no + "?doc=1&X-Amz-Expires=3600", policy_status: p.st === "Active" && sp.end_date < D0 ? "Expired" : p.st, coverage: sp, claim_status: p.claim || "No claims raised", portal_link: (o.base || "https://practice.example") + "/plan/" + p.no } });
  }
  if (api === "cancel") {
    if (!has("policy_number") && !has("agreement_number")) return ms(422, txt("noid")); const p = S.pol.filter((x) => x.vendor === "vrs" && (!has("policy_number") || x.no === String(b.policy_number)) && (!has("agreement_number") || x.agr === String(b.agreement_number))).pop();
    if (!p) return ms(404, txt("notfound")); if (p.st === "Cancelled") return ms(422, txt("done")); if (days(p.iss, D0) > 15) return ms(422, txt("late")); if (p.claim) return ms(422, txt("claim")); p.st = "Cancelled"; p.cAt = D0;
    return R(200, { success: true, message: "Plan cancelled successfully", data: { policy_number: p.no, agreement_number: p.agr, cancelled_date: D0 } });
  }
  // issue-plan: first the fields, then the phone, then the rules of the plan
  const miss = APIS.issue.f.filter((f) => f.must && !has(f.k)).map((f) => f.k); if (miss.length) return er(422, txt("field") + ": " + miss.join(", "));
  if (!PLANS[b.plan_type]) return er(422, txt("ptype")); const i = String(b.imei_number); if (!/^\d{15}$/.test(i)) return er(422, txt("imei15")); if (!imeiOk(i)) return er(422, txt("imeibad"));
  if (!/^\d{10}$/.test(String(b.mobile_number))) return er(422, txt("field") + ": mobile_number"); if (has("email") && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email)) return er(422, txt("field") + ": email");
  if (!isFinite(+b.subscription_fee) || !isFinite(+b.invoice_amount) || +b.invoice_amount <= 0) return er(422, txt("field") + ": " + (isFinite(+b.subscription_fee) ? "invoice_amount" : "subscription_fee"));
  const inv = isoOf(b.invoice_date), dis = has("disbursement_date") ? isoOf(b.disbursement_date) : D0; if (!inv || inv > D0) return er(422, "Invoice date is in the future or not valid"); if (!dis || dis > D0) return er(422, "Disbursement date is in the future or not valid");
  if (b.partner_dealer_code !== PDATA.pdc || b.vivo_dealer_code !== PDATA.vdc) return er(422, txt("dealer"));
  const P = priceOf(b.model_name, D0); if (!P) return er(422, "No plans available for the given model"); const phn = PHONES.find((x) => x.i === i); if (phn && phn.m !== b.model_name) return er(422, txt("mismatch"));
  if (phn && phn.k === "imeiErr") return er(500, txt("server")); if (phn && phn.k === "imeiSlow") return { wait: 1 }; if (phn && phn.k === "imeiFut") return er(422, txt("actfut"));
  const act = S.pol.filter((x) => x.imei === i && x.st === "Active"), mine = act.find((x) => x.vendor === "vrs"); if (act.some((x) => x.vendor !== "vrs")) return er(422, txt("already"));
  if (mine) return mine.type === b.plan_type ? R(200, { success: true, message: "Plan already issued, returning existing details.", data: planOut(mine) }) : er(422, txt("conflict"));
  if (days(inv, D0) > PLANS[b.plan_type].win) return er(422, txt(b.plan_type === "EW" ? "win270" : "win3")); if (+b.subscription_fee !== feeOf(P[b.plan_type])) return er(422, txt("fee"));
  S.n++; const p = { no: "99" + D0.slice(2).replace(/-/g, "") + String(S.n).padStart(6, "0"), imei: i, model: b.model_name, type: b.plan_type, name: String(b.customer_name).slice(0, 80), mobile: String(b.mobile_number), fee: +b.subscription_fee, promo: !!P[b.plan_type].has_promotion, agr: String(b.agreement_number).slice(0, 60), inv: String(b.invoice_number).slice(0, 40), iss: D0, vendor: "vrs", st: "Active", claim: "" };
  S.pol.push(p); if (S.pol.length > 400) S.pol = S.pol.filter((x) => x.keep || x.vendor !== "vrs" || /^9926000/.test(x.no)).concat(S.pol.slice(-300)).filter((x, k, a) => a.indexOf(x) === k); return R(200, { success: true, message: "Plan issued successfully", data: planOut(p) });
}
