/* 🔳 VRS invoice studio — the QR codes of an invoice.
   B2C: the payment code (UPI link with the GST details of Circular 146/02/2021 and 156/12/2021). The seller's billing system makes it.
   B2B: the signed QR code of the e-invoice. ONLY the Invoice Registration Portal (IRP) makes it. This file never makes one: it reads the portal's text, compares it with the invoice and draws it unchanged.
   Until the real data is there, every code says SAMPLE and can't be paid. Nothing leaves the device. Works without a screen too (tests). */
(function (G) {
  "use strict";
  var V = G.VRSINV, r2 = V.r2, num = V.num, MM = 25.4 / 96, DEMO = "not.for.payment@sample";
  var has = function (x) { return !!String(x == null ? "" : x).trim(); }, up = function (x) { return String(x || "").toUpperCase().replace(/\s/g, ""); };
  function opt(v) { return Object.assign({ b2c: "auto", b2b: "auto", pay2: "no", order: "", mins: "", size: 1, signed: "", ackNo: "", ackDt: "", one: "" }, (v && v.qr) || {}); }
  var vpaOk = function (s) { return /^[a-z0-9][a-z0-9._-]{1,254}@[a-z][a-z0-9]{1,63}$/i.test(String(s || "").trim()) && !/@(sample|example|test)$/i.test(String(s).trim()); }, mccOk = function (s) { return /^\d{4}$/.test(String(s || "")); };

  // ---------------------------------------------------------------- the picture of a code: exact modules, quiet zone of 4, size in mm so that phones can read it
  var MEM = {}, MK = [];
  function matrix(t, ec) { var q = G.qrcode(0, ec); q.addData(t); q.make(); return q; }
  function pic(t, ec) {
    var k = ec + t, m = MEM[k]; if (m) return m; var q = matrix(t, ec), n = q.getModuleCount(), o = "", i, j, a; for (i = 0; i < n; i++) for (j = 0; j < n; j++) if (q.isDark(i, j)) { a = j; while (j + 1 < n && q.isDark(i, j + 1)) j++; o += "M" + (a + 4) + " " + (i + 4) + "h" + (j - a + 1) + "v1H" + (a + 4) + "z"; }
    m = MEM[k] = { n: n, uri: "data:image/svg+xml;base64," + G.btoa('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + (n + 8) + " " + (n + 8) + '" width="' + (n + 8) * 4 + '" height="' + (n + 8) * 4 + '" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h' + (n + 8) + "v" + (n + 8) + 'H0z"/><path fill="#000" d="' + o + '"/></svg>') }; MK.push(k); if (MK.length > 60) delete MEM[MK.shift()]; return m;
  }
  // one module: 0.33 mm on A4 / A5 (laser), 0.375 mm on the bill roll (3 dots at 203 dpi)
  function shape(t, roll, k) { var ec = t.length > 500 ? "L" : "M", m = pic(t, ec), mod = (roll ? .375 : .33) * Math.max(1, +k || 1), mm = (m.n + 8) * mod; return { text: t, ec: ec, n: m.n, uri: m.uri, mod: mod, mm: Math.round(mm), px: Math.ceil(mm / MM) }; }
  function png(t, k) { var ec = t.length > 500 ? "L" : "M", q = matrix(t, ec), n = q.getModuleCount(), c = document.createElement("canvas"), g, i, j; k = k || 8; c.width = c.height = (n + 8) * k; g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.fillStyle = "#000"; for (i = 0; i < n; i++) for (j = 0; j < n; j++) if (q.isDark(i, j)) g.fillRect((j + 4) * k, (i + 4) * k, k, k); return { src: c.toDataURL("image/png"), w: c.width, h: c.height }; }

  // ---------------------------------------------------------------- B2C: the payment code
  // o.amt = amount to pay · o.order = order ID instead of the invoice number (code on the counter screen, before the invoice exists)
  function link(v, o) {
    o = o || {}; var C = V.calc(v), s = v.seller || {}, q = opt(v), live = vpaOk(s.vpa), pa = live ? String(s.vpa).trim() : DEMO, no = o.order || v.no || "", iso = function (m) { var d = new Date(Date.parse((v.date || "2026-01-01") + "T" + (v.time || "00:00") + ":00Z") + (m || 0) * 60000); return isNaN(d) ? "" : d.toISOString().slice(0, 19) + "+05:30"; }, P = [];
    var add = function (k, x, t, l) { if (has(x)) P.push({ k: k, v: String(x), t: t, l: l || "" }); };
    add("pa", pa, "UPI ID of the seller", "Supplier UPI ID"); add("pn", s.pname || s.name, "Name of the payee"); if (mccOk(s.mcc)) add("mc", s.mcc, "Merchant code from the bank");
    add("tr", String(no).replace(/[^A-Za-z0-9]/g, "").slice(0, 35), "Reference that comes back with the payment"); add("tn", (o.order ? "Order " : "Invoice ") + no, "Text in the customer's UPI app"); add("am", (o.amt == null ? C.due : o.amt).toFixed(2), o.rest ? "Amount still to pay" : "Amount to pay", "Total invoice value"); add("cu", "INR", "Currency"); add("mode", "15", "Dynamic QR code"); add("ver", "01", "Version of the format");
    add("gstIn", up(s.gstin), "GSTIN of the seller", "Supplier GSTIN"); add("gstBrkUp", C.intra ? "CGST:" + C.T.c.toFixed(2) + "|SGST:" + C.T.s.toFixed(2) : "IGST:" + C.T.i.toFixed(2), "GST of the invoice", "GST amount with break-up"); add("invoiceNo", no, o.order ? "Order ID, because the invoice number doesn't exist yet" : "Invoice number", "Invoice number and date"); add("invoiceDate", iso(), "Date and time"); if (num(q.mins) > 0) add("QRexpire", iso(num(q.mins)), "The code ends");
    return { text: "upi://pay?" + P.map(function (p) { return p.k + "=" + encodeURIComponent(p.v).replace(/%40/g, "@").replace(/%3A/g, ":"); }).join("&"), parts: P, live: live, pa: pa };
  }
  // a paid invoice gets no payable code (nobody shall pay twice): only its details, as plain text
  function details(v) {
    var C = V.calc(v), s = v.seller || {}, a = function (x) { return String(x || "").replace(/₹/g, "Rs ").replace(/[^\x20-\x7E]/g, ""); }, L = []; if (v.sample) L.push("SAMPLE - NOT A VALID INVOICE"); L.push("PAID INVOICE - NOT FOR PAYMENT", "Seller: " + a(s.name), "GSTIN: " + up(s.gstin), "Invoice: " + a(v.no) + ", " + V.dt(v.date), "Total: Rs " + C.T.total.toFixed(2), C.intra ? "CGST: Rs " + C.T.c.toFixed(2) + ", " + C.sg + ": Rs " + C.T.s.toFixed(2) : "IGST: Rs " + C.T.i.toFixed(2));
    if (C.exch) L.push("Old phone in exchange: Rs " + C.exch.toFixed(2)); (v.pay || []).filter(function (p) { return num(p.amt); }).slice(0, 3).forEach(function (p) { L.push("Paid: " + [a(p.mode), a(p.ref), p.at ? V.dt(p.at) + (p.tm ? " " + p.tm : "") : "", "Rs " + num(p.amt).toFixed(2)].filter(Boolean).join(", ")); }); return L.join("\n");
  }

  // ---------------------------------------------------------------- B2B: the signed text of the invoice portal
  function b64u(s) { s = String(s).replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; var b = G.atob(s), o = ""; for (var i = 0; i < b.length; i++) o += "%" + ("0" + b.charCodeAt(i).toString(16)).slice(-2); return decodeURIComponent(o); }
  function read(t) {   // header.payload.signature → the fields inside. The signature is checked by the portal or the "e-Invoice QR Code Verifier" app, not here
    var raw = String(t || "").trim().replace(/^["']|["']$/g, "").replace(/\s+/g, ""), p = raw.split("."), h, b, d; if (!raw) return { ok: false, err: "Nothing to read." };
    if (p.length !== 3 || !p.every(function (x) { return /^[\w-]+$/.test(x); })) return { ok: false, err: /^upi:/i.test(raw) ? "This is a payment code (UPI), not the code of an e-invoice." : /^[0-9a-f]{64}$/i.test(raw) ? "This is only the IRN. The code needs the whole signed text (SignedQRCode) from the portal's answer." : "This isn't the signed QR text of the invoice portal. It is one long text with two dots in it." };
    try { h = JSON.parse(b64u(p[0])); b = JSON.parse(b64u(p[1])); d = typeof b.data === "string" ? JSON.parse(b.data) : b.data && typeof b.data === "object" ? b.data : b; } catch (e) { return { ok: false, err: "The text is damaged or cut off. Copy it again completely." }; }
    if (/^RS/.test(h.alg || "") && [256, 384, 512].indexOf(Math.floor(p[2].length * 3 / 4)) < 0) return { ok: false, err: "The text is cut off at the end. Copy it again completely." };
    var g = function (k) { var x = Object.keys(d).filter(function (z) { return z.toLowerCase() === k.toLowerCase(); })[0]; return x == null || d[x] == null ? "" : String(d[x]).trim(); }, o = { seller: up(g("SellerGstin")), buyer: up(g("BuyerGstin")), no: g("DocNo"), typ: g("DocTyp"), date: g("DocDt"), total: num(g("TotInvVal")), items: num(g("ItemCnt")), hsn: g("MainHsnCode"), irn: g("Irn").toLowerCase(), irnDt: g("IrnDt") };
    if (!o.seller || !/^[0-9a-f]{64}$/.test(o.irn)) return { ok: false, err: "There is no IRN in this code, so it isn't the code of an e-invoice." }; return { ok: true, raw: raw, d: o, iss: String(b.iss || ""), alg: String(h.alg || "") };
  }
  // the portal's answer as a file (JSON), in whatever wrapping the GSP or the ERP puts around it
  function fromJson(j) {
    var o = { signed: "", irn: "", ackNo: "", ackDt: "" }, n = 0; (function go(x, d) { if (!x || d > 8 || n++ > 4000) return; if (typeof x === "string") { if (/^\s*[{[]/.test(x) && x.length > 40) { try { go(JSON.parse(x), d + 1); } catch (e) { } } return; } if (typeof x !== "object") return; Object.keys(x).forEach(function (k) { var y = x[k], z = k.toLowerCase().replace(/[^a-z]/g, ""); if (z === "signedqrcode" && typeof y === "string") o.signed = o.signed || y; else if (z === "irn" && has(y)) o.irn = o.irn || String(y); else if ((z === "ackno" || z === "acknowledgementnumber" || z === "acknowledgementno") && has(y)) o.ackNo = o.ackNo || String(y); else if ((z === "ackdt" || z === "ackdate" || z === "acknowledgementdate") && has(y)) o.ackDt = o.ackDt || String(y); else go(y, d + 1); }); })(typeof j === "string" ? JSON.parse(j) : j, 0); return o;
  }
  var dIso = function (s) { var m = /^(\d{2})[/-](\d{2})[/-](\d{4})/.exec(s || ""); if (m) return m[3] + "-" + m[2] + "-" + m[1]; m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ""); return m ? m[0] : ""; };
  function match(v, d) {   // [point, on the invoice, in the code, equal?]
    var C = V.calc(v), big = C.lines.slice().sort(function (a, b) { return b.tb - a.tb; })[0] || {}, dg = function (x) { return String(x || "").replace(/\D/g, ""); }, a = dg(big.hsn), b = dg(d.hsn), n = Math.min(a.length, b.length); return [
      ["Seller's GSTIN", up((v.seller || {}).gstin), d.seller, up((v.seller || {}).gstin) === d.seller], ["Buyer's GSTIN", up((v.cust || {}).gstin), d.buyer, up((v.cust || {}).gstin) === d.buyer], ["Invoice number", v.no || "", d.no, String(v.no || "").toUpperCase() === d.no.toUpperCase()], ["Invoice date", V.dt(v.date), V.dt(dIso(d.date)) || d.date, v.date === dIso(d.date)],
      ["Total", "₹" + V.inr(C.T.total), "₹" + V.inr(d.total), Math.abs(C.T.total - d.total) <= 1], ["Number of items", String(C.lines.length), String(d.items || "—"), !d.items || d.items === C.lines.length], ["HSN of the main item", big.hsn || "", d.hsn, n >= 4 && a.slice(0, n) === b.slice(0, n)], ["IRN printed on the invoice", v.irn ? v.irn.slice(0, 12) + "…" : "taken from the code", d.irn.slice(0, 12) + "…", !v.irn || v.irn.toLowerCase() === d.irn]];
  }
  function sampleE() { var s = "SAMPLE - NOT AN E-INVOICE. The real code is the signed text that the invoice portal (IRP) returns for this invoice, with IRN, both GSTINs, number, date, total, number of items and HSN. VRS prints it unchanged. "; while (s.length < 936) s += "SAMPLE "; return s.slice(0, 936); }

  // ---------------------------------------------------------------- which code stands on this invoice?
  function codes(v, T) {
    T = T || {}; var o = opt(v), b2b = !!v.cust && v.cust.kind === "b2b", t = v.turn || "b", C = V.calc(v), rest = Math.max(0, r2(C.due - C.paid)), roll = T.id === "roll", R = { o: o, b2b: b2b, turn: t, total: C.T.total, rest: rest, part: rest > 0 && rest < C.due - .004, needE: b2b && t !== "a", needP: !b2b && t === "c" && rest > 0, e: null, p: null, i: null }; if (rest < .5) rest = R.rest = 0; if (!rest) R.needP = false;
    var c = T.qrAlways && o.b2c === "auto" ? "on" : o.b2c, d;
    if (b2b && (o.b2b === "on" || o.b2b !== "off" && R.needE)) { d = o.signed ? read(o.signed) : null; R.e = shape(d && d.ok ? d.raw : sampleE(), roll, o.size); R.e.real = !!(d && d.ok); R.e.d = d && d.ok ? d.d : null; R.e.err = d && !d.ok ? d.err : ""; }
    if (rest > 0 && (b2b ? o.pay2 === "yes" : c === "on" || c !== "off" && R.needP)) { d = link(v, { amt: rest, rest: R.part }); R.p = Object.assign(shape(d.text, roll, o.size), { parts: d.parts, live: d.live, pa: d.pa }); }
    if (!rest && !b2b && c === "on") R.i = shape(details(v), roll, o.size);
    return R;
  }
  // the code on the counter screen: one payment for everything the customer takes along (also what the store collects for Garantie), with the order ID
  function counter(v) { var C = V.calc(v), o = opt(v), one = o.one === "yes", amt = one ? 1 : C.all, k = link(v, { amt: amt, order: o.order || "SO" + String(v.no || "").replace(/[^A-Za-z0-9]/g, "") }); return Object.assign(shape(k.text, false, 1), { parts: k.parts, live: k.live, pa: k.pa, amt: amt, one: one, order: k.parts.filter(function (p) { return p.k === "invoiceNo"; })[0].v }); }

  // ---------------------------------------------------------------- the points of the legal check: [title, result, remark, source, where to fix]
  function payRef(v) {   // paid: which part of the payment reference is missing?
    var m = []; (v.pay || []).filter(function (p) { return num(p.amt); }).forEach(function (p) { var cash = /cash/i.test(p.mode) && !/back/i.test(p.mode), x = []; if (!cash && !has(p.ref)) x.push("transaction no."); if (!has(p.at)) x.push("date"); if (!cash && !has(p.tm)) x.push("time"); if (x.length) m.push(p.mode + ": " + x.join(", ")); }); return m;
  }
  function rules(v) {
    var K = codes(v), o = K.o, R = [], add = function (t, s, m, l) { R.push([t, s, m, l, "qr"]); }, S = v.seller || {};
    if (K.b2b) {
      var sg = K.e && K.e.real ? K.e.d : null;
      if (!K.needE) add("E-invoice: IRN and signed QR code", "na", "Only above ₹5 crore yearly turnover." + (K.e ? " You print the code anyway." : ""), "r48");
      else if (o.b2b === "off") add("E-invoice: IRN and signed QR code", "bad", "The code is switched off. A business invoice of this seller isn't a valid tax invoice without it.", "r48"); else if (!sg) add("E-invoice: IRN and signed QR code", "bad", (K.e && K.e.err) || "Not there yet: the sample code only shows the place and the size. VRS reports the invoice to the portal first and prints the answer (from ₹10 crore turnover within 30 days of the invoice date).", "r48");
      if (sg) { var M = match(v, sg), bad = M.filter(function (x) { return !x[3]; }), a = dIso(sg.date), b = dIso(sg.irnDt), days = a && b ? Math.round((Date.parse(b) - Date.parse(a)) / 864e5) : null; add("E-invoice code belongs to this invoice", bad.length ? "bad" : "ok", bad.length ? "Different: " + bad.map(function (x) { return x[0] + " (invoice " + (x[1] || "—") + ", code " + (x[2] || "—") + ")"; }).join("; ") + "." : "GSTIN of seller and buyer, number, date, total, items, HSN and IRN are the same in the code and on the invoice.", "r48"); if (days != null) add("Reported to the portal in time", days > 30 ? "bad" : "ok", days > 30 ? "IRN date is " + days + " days after the invoice date. From ₹10 crore turnover only 30 days are allowed." : "IRN date is " + (days < 1 ? "the day of the invoice" : days + " day" + (days > 1 ? "s" : "") + " after the invoice date") + ".", "r48"); }
      if (K.p) add("Payment code beside the e-invoice code", K.p.live ? "ok" : "bad", K.p.live ? "Allowed as an extra. Both codes carry their own label so that nobody mixes them up." : "The seller's UPI ID is missing.", "qr");
    } else {
      var miss = K.rest ? [] : payRef(v), c = K.turn === "c";
      if (o.b2c === "off" && K.needP) add("Dynamic QR code or payment reference", "bad", "Payment is still open and the code is switched off. Above ₹500 crore turnover this invoice needs it.", "qr");
      else if (K.rest) add("Dynamic QR code or payment reference", !c && !K.p ? "na" : K.p && K.p.live ? "ok" : "bad", !c && !K.p ? "Needed only if this seller's turnover (on its PAN) was above ₹500 crore in a year since 2017-18." : K.p && K.p.live ? "₹" + V.inr(K.rest) + " is still open: the invoice carries a payment code with exactly this amount." : "₹" + V.inr(K.rest) + " is still open and the seller's UPI ID is missing or wrong.", "qr");
      else add("Dynamic QR code or payment reference", !c ? "na" : miss.length ? "bad" : "ok", !c ? "Needed only if this seller's turnover (on its PAN) was above ₹500 crore in a year since 2017-18. Check each state company on its own." : miss.length ? "Paid, but the payment reference isn't complete. " + miss.join("; ") + "." : "Paid already: mode, transaction no., date, time and amount are printed, that is enough.", "qr");
      if (K.p) { var no = []; if (!V.gstinOk(S.gstin)) no.push("GSTIN of the seller"); if (!K.p.live) no.push("UPI ID"); if (!/^[A-Za-z0-9/-]{1,16}$/.test(v.no || "")) no.push("invoice number"); add("Content of the payment code", no.length ? "bad" : "ok", no.length ? "Missing or wrong: " + no.join(", ") + "." : "GSTIN, UPI ID, invoice number and date, amount and GST break-up are in it. The bank account isn't needed besides the UPI ID.", "c156"); if (K.part) add("Part payment", "ok", "The invoice shows total, paid part and rest; the code asks only for the rest.", "c156"); }
      if (has(o.order)) add("Order ID of the counter code", /^[A-Za-z0-9/-]{1,20}$/.test(o.order) ? "ok" : "bad", "The code on the counter screen was made before the invoice number existed. The invoice prints the order ID with the payment reference, and VRS keeps the link between both.", "c156");
    }
    return R;
  }
  // one sentence for the screen
  function why(v) {
    var K = codes(v), T = { a: "up to ₹5 crore", b: "₹5 to 500 crore", c: "above ₹500 crore" }[K.turn]; if (K.b2b) return K.needE ? ["Business customer, seller " + T + ": the signed QR code of the e-invoice is mandatory.", 1] : ["Business customer, seller " + T + ": no code is needed.", 0];
    if (K.turn !== "c") return ["Private customer, seller " + T + ": no code is needed. You may print one as a service.", 0]; return K.rest ? ["Private customer, seller " + T + ", payment open: a dynamic QR code is mandatory.", 1] : ["Private customer, seller " + T + ", already paid: the printed payment reference is enough. A code is optional.", 0];
  }
  G.VRSQR = { opt: opt, vpaOk: vpaOk, mccOk: mccOk, shape: shape, png: png, link: link, details: details, read: read, fromJson: fromJson, match: match, codes: codes, counter: counter, rules: rules, payRef: payRef, why: why, DEMO: DEMO, SAMPLE: sampleE(), MM: MM };
})(typeof window !== "undefined" ? window : globalThis);
