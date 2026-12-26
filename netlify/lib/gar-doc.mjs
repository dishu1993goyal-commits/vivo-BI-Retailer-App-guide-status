// Garantie API in vWork VRS — the process document for vivo's developers as blocks (the page turns them into screen, Word and PDF),
// its drawings, the open points with owners, the mail to Garantie, the table for the database and the Java client. Only made-up data.
import { APIS, ERRS, GUIDE, PLANS, VRSDO, addD, addM, dmy, nice, practice, practiceSeed, today } from "./gar-spec.mjs";
import { CASES, GROUPS, practiceTd } from "./gar-cases.mjs";

// ------------------------------------------------------------------ drawings (SVG, white paper, 760 wide)
const x0 = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const INK = "#1B1F3B", MUT = "#565C78", LINE = "#8A91AD", BLUE = "#2B33A6", GREEN = "#0E7C66", AMB = "#9A5B00", RED = "#A32A24";
const tx = (x, y, t, o = {}) => (Array.isArray(t) ? t : [t]).map((l, i) => `<text x="${x}" y="${y + i * (o.lh || 15)}" font-size="${o.s || 12}" font-weight="${o.w || 400}" fill="${o.f || INK}" text-anchor="${o.a || "start"}"${o.m ? ' font-family="Consolas,Menlo,monospace"' : ""}>${x0(l)}</text>`).join("");
const rc = (x, y, w, h, o = {}) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${o.r == null ? 9 : o.r}" fill="${o.f || "#fff"}" stroke="${o.c || LINE}" stroke-width="${o.sw || 1.3}"${o.d ? ' stroke-dasharray="5 4"' : ""}/>`;
const pa = (d, o = {}) => `<path d="${d}" fill="none" stroke="${o.c || "#5B6280"}" stroke-width="${o.sw || 1.5}"${o.d ? ' stroke-dasharray="5 4"' : ""}${o.n ? "" : ` marker-end="url(#gm${o.k || ""})"`}/>`;
const svg = (w, h, body, alt) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="Arial,Helvetica,sans-serif" role="img" aria-label="${x0(alt)}"><defs><marker id="gm" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#5B6280"/></marker></defs><rect width="${w}" height="${h}" fill="#fff"/>${body}</svg>`;
const vbox = (n, y, t, s) => rc(80, y, 330, 54, { f: "#EEF0FF", c: BLUE }) + `<circle cx="80" cy="${y + 27}" r="13" fill="${BLUE}"/>` + tx(80, y + 31.5, String(n), { s: 13, w: 700, a: "middle", f: "#fff" }) + tx(104, y + 23, t, { s: 13.5, w: 700 }) + tx(104, y + 41, s, { s: 11.5, f: MUT });
const gbox = (y, t, s) => rc(500, y, 236, 54, { f: "#E6F5F0", c: GREEN }) + tx(516, y + 23, t, { s: 13, w: 700, m: 1, f: "#0A5A4A" }) + tx(516, y + 41, s, { s: 11.5, f: MUT });
const both = (y) => pa(`M410 ${y + 20}H498`) + pa(`M500 ${y + 38}H412`);
const dec = (y, t) => `<path d="M104 ${y}H386L410 ${y + 24}L386 ${y + 48}H104L80 ${y + 24}Z" fill="#FFF6E5" stroke="${AMB}" stroke-width="1.3"/>` + tx(245, y + 29, t, { s: 13, w: 700, a: "middle" });
export function flowSvg() {
  let b = rc(80, 14, 330, 30, { f: BLUE, c: BLUE, r: 8 }) + tx(245, 34, "VRS in vWork", { s: 13.5, w: 700, a: "middle", f: "#fff" }) + rc(500, 14, 236, 30, { f: GREEN, c: GREEN, r: 8 }) + tx(618, 34, "Garantie API", { s: 13.5, w: 700, a: "middle", f: "#fff" });
  b += vbox(1, 66, "Scan the IMEI", "The phone is in the store's stock") + gbox(66, "premium-info", "Price of each plan, promotion") + both(66) + pa("M245 120V142");
  b += dec(144, "Plan available and wanted?") + pa("M245 192V216") + tx(254, 208, "yes", { s: 11.5, f: MUT }) + pa("M80 168H32V757H64") + tx(38, 160, "no", { s: 11.5, f: MUT });
  b += vbox(2, 218, "Choose the plan, customer data, consent", "VRS checks IMEI, mobile, dates, codes, price") + pa("M245 272V294");
  b += vbox(3, 296, "Payment", "One payment, two amounts: phone and plan") + pa("M245 350V372");
  b += vbox(4, 374, "Save the invoice", "Number and date are fixed from now on") + gbox(374, "issue-plan", "Checks the data, books the plan") + both(374) + pa("M245 428V450");
  b += dec(452, "Policy number received?") + pa("M245 500V640") + tx(254, 530, "yes", { s: 11.5, f: MUT });
  b += pa("M410 476H452V506H498") + pa("M452 506V588H498") + tx(418, 469, "no", { s: 11.5, f: MUT });
  b += rc(500, 470, 236, 72, { c: RED, f: "#FDF1F0" }) + tx(516, 490, "Refused (422)", { s: 12.5, w: 700 }) + tx(516, 508, ["Correct and send again, or take the", "plan off and pay back its amount"], { s: 11.5, f: MUT });
  b += rc(500, 552, 236, 72, { c: AMB, f: "#FFF6E5" }) + tx(516, 572, "No answer or error 500", { s: 12.5, w: 700 }) + tx(516, 590, ["Print “policy number follows”,", "send the same call again later"], { s: 11.5, f: MUT });
  b += pa("M736 588H748V757H412") + pa("M736 506H748V588", { n: 1 }) + tx(560, 750, "then print", { s: 11.5, f: MUT });
  b += vbox(5, 642, "Save the policy", "Number, dates, price, status") + gbox(642, "plan-details", "Portal link, status") + both(642) + pa("M245 696V728");
  b += vbox(6, 730, "Print one invoice", "Store's tax invoice with the V-Shield section") + `<path d="M24 806H736" stroke="#C9CDDD" stroke-width="1.2" stroke-dasharray="6 5"/>` + tx(80, 830, "Only if the phone comes back", { s: 12, w: 700, f: MUT });
  b += vbox(7, 842, "Credit note within 15 days", "VRS cancels the plan, then pays it back") + gbox(842, "cancel-plan", "Allowed if no claim was raised") + both(842);
  return svg(760, 914, b, "Flow chart: which step of the sale in VRS calls which Garantie API");
}
export function statusSvg() {
  const B = (x, y, t, s, c, f) => rc(x, y, 160, 52, { c, f }) + tx(x + 80, y + 23, t, { s: 13.5, w: 700, a: "middle" }) + tx(x + 80, y + 40, s, { s: 11, a: "middle", f: MUT });
  let b = B(24, 34, "PAID", "invoice saved", BLUE, "#EEF0FF") + B(300, 34, "ISSUED", "policy number saved", GREEN, "#E6F5F0") + B(576, 34, "CANCELLED", "plan paid back", LINE, "#F3F4F8") + B(24, 164, "REFUSED", "text shown to the store", RED, "#FDF1F0") + B(300, 164, "PENDING", "sent again automatically", AMB, "#FFF6E5") + B(576, 164, "REMOVED", "plan paid back", LINE, "#F3F4F8");
  b += pa("M184 60H298") + tx(241, 52, "policy number", { s: 11, a: "middle", f: MUT }) + pa("M460 60H574") + tx(517, 52, "return, 15 days", { s: 11, a: "middle", f: MUT });
  b += pa("M84 86V162") + tx(78, 128, "422", { s: 11, a: "end", f: MUT }) + pa("M124 162V88") + tx(131, 128, "corrected", { s: 11, f: MUT });
  b += pa("M184 72H222V190H298") + tx(228, 146, ["no answer,", "500"], { s: 11, f: MUT, lh: 13 }) + pa("M380 162V88") + tx(388, 128, "next try works", { s: 11, f: MUT });
  b += pa("M460 190H574") + tx(517, 182, "refused, or day 3", { s: 11, a: "middle", f: MUT }) + pa("M104 216V248H656V218") + tx(380, 242, "can't be corrected", { s: 11, a: "middle", f: MUT });
  return svg(760, 268, b, "Status of a plan in VRS");
}
export function layoutSvg(x) {
  const E = x || example(), L = 24, W = 440, t2 = (y, a, b, o) => tx(L + 18, y, a, Object.assign({ s: 11.5 }, o)) + tx(L + W - 18, y, b, Object.assign({ s: 11.5, a: "end" }, o)), hr = (y, c) => `<path d="M${L + 18} ${y}H${L + W - 18}" stroke="${c || "#D5D9E8"}" stroke-width="1"/>`;
  let b = `<rect x="${L}" y="14" width="${W}" height="560" rx="4" fill="#fff" stroke="#9AA1B9" stroke-width="1.3"/>` + tx(L + 18, 44, "TAX INVOICE", { s: 16, w: 700 }) + tx(L + W - 18, 44, "Logo", { s: 11.5, a: "end", f: MUT }) + tx(L + 18, 66, ["Seller: legal name, address, GSTIN, CIN", "Bill to: " + E.sale.name + ", " + E.sale.city], { s: 11.5, f: MUT }) + tx(L + W - 18, 66, ["No. " + E.sale.no, nice(E.day)], { s: 11.5, a: "end", f: MUT }) + hr(94, "#9AA1B9");
  b += t2(114, "Item", "Amount", { w: 700, f: MUT }) + hr(122) + t2(142, "vivo " + E.sale.model + ", 1 piece", E.inr(E.sale.amount)) + tx(L + 18, 158, "IMEI " + E.sale.imei + " · HSN 851713", { s: 11, f: MUT }) + hr(170) + t2(188, "Taxable value", E.inr(E.tax.tb), { f: MUT }) + t2(205, "CGST 9%", E.inr(E.tax.c), { f: MUT }) + t2(222, "SGST 9%", E.inr(E.tax.c), { f: MUT }) + hr(232) + t2(252, "Invoice total", E.inr(E.sale.amount), { w: 700, s: 13 });
  b += `<rect x="${L + 12}" y="276" width="${W - 24}" height="196" rx="6" fill="#E6F5F0" stroke="${GREEN}" stroke-width="1.3"/>` + tx(L + 26, 298, "V-Shield plan, supplied by Garantie", { s: 13, w: 700, f: "#0A5A4A" }) + tx(L + 26, 322, PLANS[E.sale.plan].n + ", 12 months", { s: 11.5 }) + tx(L + W - 26, 322, E.inr(E.issue.data.applied_subscription_fee), { s: 11.5, a: "end" }) + tx(L + 26, 346, ["Policy no. " + E.issue.data.policy_number, "Valid " + nice(E.issue.data.start_date) + " to " + nice(E.issue.data.end_date), "For IMEI " + E.sale.imei, "Garantie: legal name, GSTIN"], { s: 11.5, lh: 17 });
  b += rc(L + W - 104, 338, 74, 74, { r: 2, c: INK, f: "#fff" }) + tx(L + W - 67, 372, ["QR code", "plan page"], { s: 10.5, a: "middle", f: MUT, lh: 13 }) + tx(L + 26, 432, ["This amount isn't a part of the invoice total above or of its GST.", "Garantie sends its tax invoice for the plan."], { s: 10.5, f: MUT, lh: 14 });
  b += hr(490, "#9AA1B9") + t2(512, "Paid for phone and plan", E.inr(E.sale.amount + E.issue.data.applied_subscription_fee), { w: 700, s: 13 }) + tx(L + 18, 532, "UPI · reference, date and time", { s: 11, f: MUT }) + tx(L + 18, 556, "Terms · signature", { s: 11, f: MUT });
  const C = (y, ya, h, lines, c) => { const X = 496; return `<path d="M${L + W + (ya === 150 || ya === 512 ? 0 : -12)} ${ya}H${X - 6}" stroke="${c}" stroke-width="1.2"/><circle cx="${X - 6}" cy="${ya}" r="3" fill="${c}"/>` + tx(X + 6, y, h, { s: 12.5, w: 700 }) + tx(X + 6, y + 17, lines, { s: 11.5, f: MUT, lh: 15.5 }); };
  b += C(140, 150, "Part 1: the store's tax invoice", ["Only data of VRS. It is valid with", "or without the plan."], BLUE) + C(302, 322, "applied_subscription_fee", ["Price of the plan, from issue-plan"], GREEN) + C(344, 346, "policy_number, dates", ["start_date and end_date, from", "issue-plan"], GREEN) + C(402, 380, "portal_link as QR code", ["From plan-details. The link stays,", "the link to the document ends", "after about an hour."], GREEN) + C(482, 512, "Two amounts, one payment", ["The plan's amount is collected for", "Garantie."], BLUE);
  return svg(760, 590, b, "Layout of the single invoice: store's tax invoice and V-Shield section");
}

// ------------------------------------------------------------------ one made-up sale with real answers of the practice engine
export function example(t) {
  t = t || Date.now(); const D0 = today(t), P = practiceTd(), S = practiceSeed(t), call = (k, body, m) => { const r = practice(S, { m: APIS[k].m, p: APIS[k].p, key: "ok", raw: JSON.stringify(body || {}) }, { t: m || t, base: "https://claims.example" }); return r.body; };
  const sale = { model: P.model, imei: P.imei1, plan: "CDP", name: P.name, mobile: P.mobile, city: P.city, no: "DL01/26-27/00123", amount: 28999 }, price = call("price", { model_name: P.model });
  const req = { plan_type: "CDP", model_name: P.model, imei_number: P.imei1, customer_name: P.name, mobile_number: P.mobile, email: P.email, subscription_fee: price.data.product_details.CDP.premium, state: P.state, city: P.city, address_line1: P.addr, invoice_date: dmy(D0), invoice_number: sale.no, invoice_amount: sale.amount, partner_dealer_code: P.pdc, vivo_dealer_code: P.vdc, agreement_number: "LN-0001234", promoter_id: P.promoter };
  const issue = call("issue", req), again = call("issue", req), details = call("details", { imei_number: P.imei1, mobile: P.mobile }), refused = call("issue", Object.assign({}, req, { imei_number: P.imei2, invoice_date: dmy(addD(D0, -4)) })), cancel = call("cancel", { policy_number: issue.data.policy_number }, t + 5 * 864e5);
  const tb = Math.round(sale.amount / 1.18 * 100) / 100, c = Math.round((sale.amount - tb) / 2 * 100) / 100, inr = (v) => (+v).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  details.data.policy_document_url = "https://…/" + issue.data.policy_number + ".pdf?X-Amz-Expires=3600…"; return { day: D0, sale, price, req, issue, again, details, refused, cancel, tax: { tb, c }, inr };
}

// ------------------------------------------------------------------ open points: [who, short, question for Garantie or task, needed for]
export const OPEN = [
  ["Garantie", "Tax invoice of the plan", "Please add these fields to the answer of issue-plan: invoice number, invoice date, your GSTIN, SAC, taxable value, CGST, SGST, IGST, place of supply. And a credit note number to the answer of cancel-plan.", "Garantie's tax invoice on the same sheet"],
  ["Garantie", "Sales without a loan", "agreement_number is mandatory. What shall we send for cash, card and UPI sales? Our proposal: the VRS invoice number.", "All sales without finance"],
  ["Garantie", "Price to send", "During a promotion, is promotional_premium the right subscription_fee? Does the price include GST?", "Every booking with a promotion"],
  ["Garantie", "Two plans for one phone", "Can a phone have EW together with SDP or CDP? If a plan exists and we send another plan_type, do you refuse, or return the first policy? The answer doesn't name the plan type.", "Offer at the counter"],
  ["Garantie", "Days and start of cover", "Do 3 and 270 days count from the invoice date or from the activation, and does the last day count? From which day does EW cover the phone?", "Which plans VRS may offer"],
  ["Garantie", "Fixed codes for errors", "Please add a fixed code for each reason and send the exact texts of the field errors. Which HTTP code comes without the Auth-Key, 400 or 401?", "Clear texts at the counter"],
  ["Garantie", "Codes of states and stores", "Please send the list of vivo state codes and your partner_dealer_code for each exclusive store. How do we add a new store?", "Store master"],
  ["Garantie", "promoter_id and vendor_name", "The table says they belong in “notes”, the example shows them at the top level. Which is right?", "Promoter reports"],
  ["Garantie", "Characters in numbers", "Our invoice numbers look like DL01/26-27/00123. Are “/” and “-” allowed in invoice_number and agreement_number, and how long may they be?", "Every booking"],
  ["Garantie", "Access", "Please open QA for our test addresses and QA and production for the vWork servers. One key for all, or one for each state company?", "Start of the tests"],
  ["Garantie", "Test data", "Please send QA test phones: three without a plan, one of another model, one with a plan of another seller, one policy older than 15 days, one with a claim.", "All test cases on QA"],
  ["Garantie", "Daily comparison and money", "Is there a daily list of booked and cancelled plans? When is the collected amount paid to you, and how is the store's commission invoiced?", "Settlement"],
  ["vivo IT", "Master data", "Model table (vWork model to Garantie's spelling), store code table, state code table.", "First booking"],
  ["vivo IT", "Server set-up", "Encrypted key, fixed outgoing address of the vWork servers, job for pending plans, call log.", "First booking"],
  ["CA and legal", "Who invoices the plan", "Confirm that the store collects the amount for Garantie, the wording of the V-Shield section and the refund. If the store company resells the plan instead, the plan becomes a taxed line of the store's invoice.", "Go-live"],
  ["BI and legal", "Customer's consent", "Text for sharing name, mobile, address and IMEI with Garantie, in the languages of the stores.", "Go-live"],
];
export function mailText(env) {
  const L = OPEN.filter((x) => x[0] === "Garantie"); return { subject: "vivo VRS and Garantie API v" + GUIDE.ver + ": access and open points", body: "Hello,\n\nWe are connecting your API v" + GUIDE.ver + " to VRS, the billing system of the vivo exclusive stores, so that a customer gets one printed invoice: the store's tax invoice with a section for the V-Shield plan. Your guide already answers most of what our developers need.\n\nTo start testing on " + (env === "prod" ? "production" : "QA") + " we need the Auth-Key and access for our network address [address]. We would also like to clear these points:\n\n" + L.map((x, i) => (i + 1) + ". " + x[1] + ": " + x[2]).join("\n") + "\n\nPoint 1 matters most to us, because without these fields the customer still gets two documents. As it means a change in your API, could we go through the list in a short call this week and agree on a date?\n\nThank you\n[Name]\nvivo India, Business Innovation" };
}

// ------------------------------------------------------------------ the document
const one = (o) => "{ " + Object.keys(o).map((k) => JSON.stringify(k) + ": " + JSON.stringify(o[k])).join(", ") + " }", js = (o) => JSON.stringify(o, null, 2).replace(/\{\s*("start_date": "[^"]*"),\s*("end_date": "[^"]*")\s*\}/, "{ $1, $2 }"), H = (n, t) => ({ t: "h", n, x: t });
export const STEPS = [
  ["Every morning, 06:00", "Scheduled job", "models", "List of covered models", "Keep the list of the day before"],
  ["1 IMEI scan", "The IMEI is accepted as the store's stock", "price", "Price and promotion of each plan", "Sell without a plan"],
  ["4 Save the invoice", "Payment is complete, invoice number and date are fixed", "issue", "Policy number, dates, price", "Section 7"],
  ["5 Before printing", "The policy number is there", "details", "Portal link, status", "Print without the QR code"],
  ["7 Return", "The credit note of the phone is saved", "cancel", "Date of cancellation", "Show the reason, don't pay back the plan"],
  ["Reprint, customer's question", "The invoice is opened", "details", "Status, claim status, policy document", "Show the saved data"],
];
export const SAVED = [
  ["Plan and duration", "plan_type, coverage_duration_in_months", "Yes", "Yes"], ["Policy number", "issue-plan: policy_number", "Yes", "Yes"], ["Cover from and to", "issue-plan: start_date, end_date", "Yes", "Yes"], ["Price paid for the plan", "issue-plan: applied_subscription_fee", "Yes", "Yes, outside the invoice total"], ["IMEI covered", "Item of the invoice", "Yes", "Yes"], ["Customer's plan page", "plan-details: portal_link", "Yes", "Yes, as QR code"], ["Garantie's legal name and GSTIN", "Master data, from the agreement", "Yes", "Yes"],
  ["Normal price, promotion", "premium-info: premium, has_promotion", "Yes", "Only during a promotion"], ["Issue date, status, claim status", "issue-plan, plan-details", "Yes, with time", "No"], ["Policy document", "plan-details: policy_document_url", "No, the link ends after about an hour", "No"], ["Dealer codes, state code, agreement number, promoter", "Sent with issue-plan", "Yes", "No"], ["Customer's consent", "Counter screen: text version, time, user", "Yes", "No"], ["Every call and answer", "HTTP code, text, duration", "Yes, 180 days, mobile masked", "No"], ["Date of cancellation", "cancel-plan: cancelled_date", "Yes", "On the credit note"],
  ["Garantie's invoice number, SAC, taxable value, GST", "Not in API v" + GUIDE.ver + ", requested", "As soon as available", "As soon as available"],
];
export const FAIL = [
  ["Refused, the store can correct it: IMEI, mobile, price", "Show the text, correct, send again with the same invoice number", "REFUSED, then PAID"], ["Refused for good: too late, plan exists, no plan for the model, store not known", "Take the plan off, pay back its amount, print the invoice", "REMOVED"], ["HTTP 400, 401 or 403", "Same as above, alert vivo IT and stop offering plans until it is solved", "REMOVED"], ["No answer in 10 seconds or HTTP 500", "The result isn't known. Print “policy number follows”, send the same call again after 1, 5 and 15 minutes, then every hour until day 3", "PENDING"], ["“Plan already issued, returning existing details”", "Treat as success, compare price and dates with the sale", "ISSUED"],
  ["Phone comes back within 15 days, no claim", "Cancel the plan first, then credit note and refund for phone and plan", "CANCELLED"], ["Phone comes back later, or a claim is running", "Refund for the phone only, show Garantie's text", "ISSUED"], ["Phone is replaced by another one", "Cancel the plan, then book it again for the new IMEI and invoice", "CANCELLED and new ISSUED"],
];
export function docBlocks(o = {}) {
  const X = example(o.t), T0 = today(o.t), D = X.issue.data, call = (k) => APIS[k].m + " " + APIS[k].p;
  return [
    { t: "title", x: "Garantie API in vWork VRS", s: "Process for developers · " + nice(T0) + " · vivo India, Business Innovation" },
    H(1, "In short"), { t: "p", x: "VRS sells the phone, Garantie supplies the V-Shield plan. VRS calls Garantie's API v" + GUIDE.ver + " by itself during the sale and prints one invoice: the store's tax invoice with a V-Shield section filled from Garantie's answer. The cashier only chooses the plan." },
    { t: "ul", x: ["Price after the IMEI scan. Booking and details after the invoice is saved and paid. Cancellation with the credit note.", "The phone's tax invoice never depends on Garantie. If the plan can't be booked, the invoice is printed without it.", "Still open: Garantie's answer has no invoice number and no tax values. Until Garantie adds them, the section shows the policy, and Garantie sends its own tax invoice."] },
    H(2, "Flow chart"), { t: "fig", id: "flow", svg: flowSvg(), cap: "One sale in VRS and the calls to Garantie", w: 396 },
    H(3, "When VRS calls which API"), { t: "tbl", w: [19, 23, 22, 19, 17], mono: [2], head: ["Step in VRS", "Starts by itself when", "Call", "Used from the answer", "If it fails"], rows: STEPS.map((s) => [s[0], s[1], call(s[2]), s[3], s[4]]) },
    { t: "ul", x: ["Calls go out from the vWork server, never from the counter's browser. The server's address must be on Garantie's list.", "Headers: Content-Type application/json and Auth-Key. The key is stored encrypted, one for QA and one for production.", "Success is HTTP 200, success true and, for issue-plan, a policy_number. Wait at most 10 seconds.", "Money, IMEI, mobile, dates and codes are checked in VRS before the customer pays."] },
    H(4, "From the VRS field to the API field (issue-plan)"), { t: "tbl", w: [22, 8, 38, 32], mono: [0], small: 1, head: ["API field", "Must", "Comes from", "Format"], rows: APIS.issue.f.map((f) => [f.k, f.must ? "Yes" : "No", f.vrs, f.rule || (f.t === "number" ? "Number" : "Text")]) },
    { t: "p", x: "plan-details needs imei_number and mobile (not mobile_number). cancel-plan needs policy_number, agreement_number or both." },
    H(5, "What is saved and what is printed"), { t: "tbl", w: [27, 33, 20, 20], small: 1, head: ["Data", "Source", "Saved in VRS", "On the invoice"], rows: SAVED },
    H(6, "One invoice, two parts"), { t: "fig", id: "layout", svg: layoutSvg(X), cap: "Layout of the single invoice, sample data", w: 440 },
    { t: "p", x: "The plan's amount stays outside the taxable value and the GST of part 1, because Garantie supplies the plan. So a refused or cancelled plan never changes the phone's tax invoice. CA and legal confirm the wording before go-live." },
    { t: "tbl", w: [16, 46, 38], head: ["Stage", "Part 2 prints", "Needs"], rows: [["1, now", "Plan, price, policy number, dates, IMEI, QR code", "API v" + GUIDE.ver + " as it is"], ["2, later", "The same, plus Garantie's tax invoice: number, date, GSTIN, SAC, taxable value, GST", "New fields in Garantie's answer"]] },
    H(7, "Failures, returns and retries"), { t: "tbl", w: [34, 48, 18], small: 1, head: ["Case", "What VRS does", "Status"], rows: FAIL }, { t: "fig", id: "status", svg: statusSvg(), cap: "Status of a plan in VRS", w: 470 },
    { t: "p", x: "Sending again is safe: for the same IMEI Garantie returns the policy that exists. Every night VRS compares its plans of the day with Garantie and reports differences." },
    H(8, "Practical example"), { t: "p", x: "Asha buys a " + X.sale.model + " for " + X.inr(X.sale.amount) + " and the damage plan CDP for " + X.inr(D.applied_subscription_fee) + ". All data is made up." },
    { t: "code", cap: "Step 1, after the scan: " + call("price"), x: one({ model_name: X.sale.model }) + "\n\nAnswer, CDP only:\n" + js({ CDP: X.price.data.product_details.CDP }) }, { t: "code", cap: "Step 4, after saving: " + call("issue"), x: js(X.req) }, { t: "code", cap: "Answer, HTTP 200", x: js(X.issue) }, { t: "code", cap: "Step 5, before printing: " + call("details"), x: one({ imei_number: X.sale.imei, mobile: X.sale.mobile }) + "\n\nAnswer, HTTP 200:\n" + js(X.details) },
    { t: "p", x: "Printed in the V-Shield section: “" + PLANS.CDP.n + ", 12 months, " + X.inr(D.applied_subscription_fee) + ". Policy no. " + D.policy_number + ". Valid " + nice(D.start_date) + " to " + nice(D.end_date) + ".” The customer pays " + X.inr(X.sale.amount + D.applied_subscription_fee) + " in total." },
    { t: "code", cap: "Another sale: the invoice is 4 days old, HTTP 422", x: one(X.refused) }, { t: "p", x: "VRS shows: “" + ERRS.find((e) => e.id === "win3").c + "” The plan is taken off and the invoice is printed." },
    { t: "code", cap: "Asha returns the phone on day 5: " + call("cancel"), x: one({ policy_number: D.policy_number }) + "\n\nAnswer, HTTP 200:\n" + js(X.cancel) },
    H(9, "Set-up and open points"), { t: "p", x: "Test before go-live: all " + CASES.length + " cases in the BI tool “Garantie API tester”, first in practice mode, then on QA. Postman files, Java client and database tables are in the developer pack." }, { t: "tbl", w: [5, 15, 21, 41, 18], small: 1, head: ["No.", "Owner", "Point", "Question or task", "Needed for"], rows: OPEN.map((x, i) => [String(i + 1), x[0], x[1], x[2], x[3]]) },
  ];
}
// Excel: mapping, answers, test cases (with the results of an environment, if there are any)
export function sheets(res) {
  const R = (res && res.items) || {}; return [
    { name: "Calls", rows: [["Step in VRS", "Starts by itself when", "Method", "Path", "Used from the answer", "If it fails"]].concat(STEPS.map((s) => [s[0], s[1], APIS[s[2]].m, APIS[s[2]].p, s[3], s[4]])) },
    { name: "Field mapping", rows: [["Call", "API field", "Mandatory", "Type", "Meaning", "Comes from in VRS", "Format"]].concat(...Object.keys(APIS).map((k) => APIS[k].f.map((f) => [APIS[k].n, f.k, f.must ? "Yes" : "No", f.t, f.say, f.vrs, f.rule]))) },
    { name: "Saved and printed", rows: [["Data", "Source", "Saved in VRS", "On the invoice"]].concat(SAVED) },
    { name: "Answers", rows: [["Call", "HTTP", "Text of Garantie", "Printed like this in the guide", "Meaning", "Text for the counter", "Who acts", "What VRS does", "What to do"]].concat(ERRS.map((e) => [e.a === "*" ? "All" : e.a.split(" ").map((k) => APIS[k].n).join(", "), e.h, e.t, e.g ? "Yes" : "No, only described", e.d, e.c, e.who, VRSDO[e.v], e.do])) },
    { name: "Test cases", rows: [["No.", "Group", "Call", "Case", "Expected"].concat(res ? ["Result", "Answer", "HTTP", "Milliseconds", "Tested on"] : [])].concat(CASES.map((c) => { const r = R[c.id]; return [c.id, GROUPS.find((g) => g[0] === c.g)[1], APIS[c.api].n, c.n, c.exp].concat(res ? [r ? { pass: "As in the guide", text: "Right, other text", note: "Noted, guide is open", diff: "Different", none: "No result" }[r.st] : "Not tested", r ? r.why || "" : "", r ? r.http || "" : "", r ? r.ms || "" : "", r ? new Date(r.at + 19800000).toISOString().slice(0, 16).replace("T", " ") : ""] : []); })) },
    { name: "Open points", rows: [["No.", "Owner", "Point", "Question or task", "Needed for"]].concat(OPEN.map((x, i) => [i + 1, x[0], x[1], x[2], x[3]])) },
  ];
}

// ------------------------------------------------------------------ files for the developer
export const SQL = `-- V-Shield plans of VRS invoices (MySQL syntax)
CREATE TABLE vrs_vshield_plan (
  id                  BIGINT        NOT NULL AUTO_INCREMENT,
  invoice_no          VARCHAR(32)   NOT NULL,
  invoice_date        DATE          NOT NULL,
  invoice_amount      DECIMAL(12,2) NOT NULL COMMENT 'price of the phone, sent as invoice_amount',
  vivo_dealer_code    VARCHAR(32)   NOT NULL,
  partner_dealer_code VARCHAR(32)   NOT NULL,
  state_code          VARCHAR(16)   NOT NULL,
  imei                CHAR(15)      NOT NULL,
  model_name          VARCHAR(80)   NOT NULL COMMENT 'spelling of Garantie',
  plan_type           VARCHAR(4)    NOT NULL COMMENT 'CDP, SDP, EW',
  list_price          DECIMAL(10,2) NOT NULL,
  subscription_fee    DECIMAL(10,2) NOT NULL COMMENT 'price sent and paid',
  agreement_number    VARCHAR(64)   NOT NULL,
  disbursement_date   DATE          NULL,
  promoter_id         VARCHAR(32)   NULL,
  consent_text_ver    VARCHAR(16)   NOT NULL,
  consent_at          DATETIME      NOT NULL,
  status              VARCHAR(12)   NOT NULL COMMENT 'PAID, ISSUED, PENDING, REFUSED, REMOVED, CANCELLED',
  policy_number       VARCHAR(32)   NULL,
  issuance_date       DATE          NULL,
  start_date          DATE          NULL,
  end_date            DATE          NULL,
  portal_link         VARCHAR(255)  NULL,
  partner_invoice_no  VARCHAR(32)   NULL COMMENT 'as soon as Garantie sends it',
  last_http           INT           NULL,
  last_message        VARCHAR(255)  NULL,
  tries               INT           NOT NULL DEFAULT 0,
  next_try_at         DATETIME      NULL,
  cancelled_date      DATE          NULL,
  credit_note_no      VARCHAR(32)   NULL,
  created_at          DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_sale (invoice_no, imei),
  KEY ix_pending (status, next_try_at),
  KEY ix_policy (policy_number)
);
-- every call and answer, 180 days, mobile number masked
CREATE TABLE vrs_vshield_log (
  id BIGINT NOT NULL AUTO_INCREMENT, plan_id BIGINT NULL, api VARCHAR(20) NOT NULL, http INT NULL, ok TINYINT(1) NOT NULL,
  request TEXT NULL, answer TEXT NULL, millis INT NULL, created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id), KEY ix_plan (plan_id), KEY ix_time (created_at)
);
-- master data
CREATE TABLE vrs_vshield_model (item_model VARCHAR(80) NOT NULL PRIMARY KEY, model_name VARCHAR(80) NOT NULL, active TINYINT(1) NOT NULL, updated_at DATETIME NOT NULL);
CREATE TABLE vrs_vshield_store (vivo_dealer_code VARCHAR(32) NOT NULL PRIMARY KEY, partner_dealer_code VARCHAR(32) NOT NULL, state_code VARCHAR(16) NOT NULL, active TINYINT(1) NOT NULL);
`;
export const JAVA = `import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.Map;

/** Calls to Garantie (V-Shield plans) from the vWork server. The key comes from the encrypted configuration, never from the counter. */
public class GarantieClient {
  private static final ObjectMapper JSON = new ObjectMapper();
  private static final DateTimeFormatter DMY = DateTimeFormatter.ofPattern("dd/MM/yyyy");
  private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
  private final String baseUrl, authKey;

  public GarantieClient(String baseUrl, String authKey) { this.baseUrl = baseUrl; this.authKey = authKey; }

  /** What VRS does next. */
  public enum Next { DONE, CORRECT_OR_REMOVE, SEND_AGAIN, ALERT_IT }

  /** One answer: HTTP code, success, text and data. http = 0 means no answer. */
  public static class Answer {
    public final int http; public final boolean success; public final String text; public final JsonNode data;
    Answer(int http, boolean success, String text, JsonNode data) { this.http = http; this.success = success; this.text = text; this.data = data; }
    public String get(String field) { JsonNode n = data == null ? null : data.get(field); return n == null || n.isNull() ? null : n.asText(); }
    public Next next() {
      if (http == 200 && success) return Next.DONE;
      if (http == 0 || http >= 500 || http == 200) return Next.SEND_AGAIN;           // result not known: the same call again is safe
      if (http == 400 || http == 401 || http == 403) return Next.ALERT_IT;            // request, key or network address
      return Next.CORRECT_OR_REMOVE;                                                  // 404, 422: show the text
    }
  }

  public Answer models() { return call("GET", "${APIS.models.p}", null); }
  public Answer price(String modelName) { return call("POST", "${APIS.price.p}", Map.of("model_name", modelName)); }
  /** Price to show and to send later: the promotion price if there is one. */
  public static String fee(Answer price, String planType) {
    JsonNode p = price.data == null ? null : price.data.path("product_details").get(planType);
    if (p == null) return null;
    return p.path("has_promotion").asBoolean() && !p.path("promotional_premium").isNull() ? p.get("promotional_premium").asText() : p.get("premium").asText();
  }
  /** Use issueBody(...) for the fields. A plan is booked only if a policy number comes back. */
  public Answer issue(Map<String, Object> body) {
    Answer a = call("POST", "${APIS.issue.p}", body);
    return a.success && a.get("policy_number") == null ? new Answer(a.http, false, "No policy number", a.data) : a;
  }
  public Answer details(String imei, String mobile) { return call("POST", "${APIS.details.p}", Map.of("imei_number", imei, "mobile", mobile)); }
  public Answer cancel(String policyNumber) { return call("POST", "${APIS.cancel.p}", Map.of("policy_number", policyNumber)); }

  /** Fields of issue-plan in the order of the guide. Numbers stay numbers, dates become dd/mm/yyyy, empty optional fields are left out. */
  public static Map<String, Object> issueBody(String planType, String model, String imei, String name, String mobile, String email, Number fee, String state, String city, String address,
      LocalDate invoiceDate, String invoiceNo, Number phonePrice, LocalDate disbursed, String partnerDealer, String vivoDealer, String agreementNo, String promoterId, String vendor) {
    Map<String, Object> b = new LinkedHashMap<>();
    put(b, "plan_type", planType); put(b, "model_name", model); put(b, "imei_number", imei); put(b, "customer_name", name); put(b, "mobile_number", mobile); put(b, "email", email);
    put(b, "subscription_fee", fee); put(b, "state", state); put(b, "city", city); put(b, "address_line1", address);
    put(b, "invoice_date", invoiceDate.format(DMY)); put(b, "invoice_number", invoiceNo); put(b, "invoice_amount", phonePrice); put(b, "disbursement_date", disbursed == null ? null : disbursed.format(DMY));
    put(b, "partner_dealer_code", partnerDealer); put(b, "vivo_dealer_code", vivoDealer); put(b, "agreement_number", agreementNo); put(b, "promoter_id", promoterId); put(b, "vendor_name", vendor);
    return b;
  }
  private static void put(Map<String, Object> b, String k, Object v) { if (v != null && !v.toString().isBlank()) b.put(k, v); }

  private Answer call(String method, String path, Map<String, ?> body) {
    try {
      HttpRequest.Builder r = HttpRequest.newBuilder(URI.create(baseUrl + path)).timeout(Duration.ofSeconds(10)).header("Content-Type", "application/json").header("Auth-Key", authKey);
      HttpRequest q = body == null ? r.method(method, HttpRequest.BodyPublishers.noBody()).build() : r.method(method, HttpRequest.BodyPublishers.ofString(JSON.writeValueAsString(body))).build();
      HttpResponse<String> s = http.send(q, HttpResponse.BodyHandlers.ofString());
      JsonNode j; try { j = JSON.readTree(s.body()); } catch (Exception e) { return new Answer(s.statusCode() == 200 ? 0 : s.statusCode(), false, "Answer isn't JSON", null); }
      String text = j.hasNonNull("error") ? j.get("error").asText() : j.path("message").asText("");
      return new Answer(s.statusCode(), j.path("success").asBoolean(false), text, j.get("data"));
    } catch (InterruptedException e) { Thread.currentThread().interrupt(); return new Answer(0, false, "Stopped", null); }
    catch (Exception e) { return new Answer(0, false, "No answer: " + e.getClass().getSimpleName(), null); }
  }
}
`;
