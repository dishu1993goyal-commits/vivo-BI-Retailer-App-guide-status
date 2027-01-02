  // =========== 📜 API log engine — the same code for 100 rows or a packed read of 70 lakh rows ===========
  // The error shown is ALWAYS the text of the portal's Response, word for word (x.err / x.reason). BI's own explanation is a separate note (x.why / x.fix / x.side).
  var BIN = {   // vWork errorCode → [cause, what to do, who]
    CHECK_PARAM_MISSING: ["A mandatory field is missing or empty in the request (the message names it)", "Send every mandatory field of this API", "partner"],
    COMPANY_NAME_IS_NOT_EXISTS: ["companyName isn't registered in vWork", "Send companyName exactly as vivo shared it; BI: check EMI configuration → Company configuration", "partner"],
    INSUFFICIENT_PERMISSION: ["This company / password isn't allowed to call this API", "Check the password first, then the company's business permission in vWork", "partner"],
    BI_IMEI_NOT_EXIST: ["vivo has no such IMEI", "Send the 15-digit IMEI 1; if it is right, check its sell-in in vWork", "partner"],
    IMEI_MODEL_NOT_MATCH_MODEL: ["modelName in the request isn't this IMEI's model", "Send modelName exactly as vivo's model list has it for this IMEI", "partner"],
    IMEI_MODEL_NOT_IN_EMI_PRODUCT: ["The model isn't set up as an instalment product", "vivo: add it in EMI configuration → Installment product configuration", "vivo"],
    EMI_PRODUCT_NOT_EXIST: ["No instalment-product configuration for this model", "vivo: add it in EMI configuration → Installment product configuration", "vivo"],
    AGENCY_PERMISSION_NOT_EXIST: ["No product permission for this state company + model", "vivo: set the product permission (this tool)", "vivo"],
    IMEI_PRODUCT_NOT_IN_AGENCY_PERMISSION: ["The model isn't in the product permission of this partner / state company", "vivo: set the product permission (this tool)", "vivo"],
    IMEI_NOT_BELONG_DEALER: ["dealerCode isn't the store / retailer that holds this IMEI", "Send the dealer code of the store holding the IMEI; BI: check stock transfer / sales upload", "partner"],
    CHOOSE_STORE_RETAILER_DIFFERENT_IMEI_RETAILER: ["The IMEI is in stock with a different retailer", "Send the dealer code of the retailer holding the IMEI; BI: check stock transfer / sales upload", "partner"],
    IMEI_NOT_IN_RETAIL_OR_STORE: ["The IMEI isn't in any retailer's / store's stock at vivo (sales upload pending, sold out or returned)", "BI: check the sell-in / sales upload of the IMEI in vWork", "vivo"],
    IMEI_IN_BLACK_LIST: ["The IMEI is on the serial number blacklist", "vivo: check EMI configuration → Serial number blacklist", "vivo"],
    ACTIVATION_TIME_ERROR: ["The activation time isn't as this business needs", "Check the activation date in EMI validation detail", "vivo"],
    ACTIVATION_TIME_EXPIRED: ["Activated longer ago than this business allows", "Check the activation date; the limit is in EMI configuration → Allowed activation time", "vivo"],
    BUSINESS_TYPE_ALREADY_EXIST: ["This business is already done — the IMEI is already blocked", "Release the earlier transaction first; don't send the same IMEI again", "partner"],
    BUSINESS_IS_PROCESSING: ["Another request for this IMEI is still being processed", "Wait, then check with the query API before sending again", "partner"],
    BUSINESS_MUTEX_CONFLICT: ["Another offer on this IMEI can't be combined with this one", "vivo: check EMI configuration → Business Mutual Exclusion", "vivo"],
    BUSINESS_PROCESS_CODE_INVALID: ["The company's business configuration isn't valid", "vivo: check EMI configuration → Company configuration", "vivo"],
    BUSINESS_NOT_EXIST: ["Nothing to release: this business was never done on the IMEI", "Release only after a successful process call, with the same companyName", "partner"],
    BUSINESS_ALREADY_RELEASED: ["Already released earlier", "Nothing to do — don't send the release again", "partner"],
    BUSINESS_TYPE_ALREADY_RELEASE: ["Already released earlier", "Nothing to do — don't send the release again", "partner"],
    IMEI_BUSINESS_NOT_EXIST: ["No business has been done on this IMEI yet", "Nothing to fix — the IMEI is free", "check"]
  };
  var KNOWN = [   // for answers without an errorCode: vivo's MESSAGE (never the raw response) → [note, what to do, who]
    [/already\s*sold|emi\s*done/i, "The IMEI is already sold / already blocked by an earlier request", "Check the IMEI's block owner; release the earlier transaction or don't resend", "partner"],
    [/not\s+in\s+in-?stock|not in stock|warehouse/i, "The IMEI isn't in stock at vivo (not sold in, already sold, or returned)", "Check the IMEI's sell-in, dealer and activation in vWork", "vivo"],
    [/dealer\s*code|store.*not.*(exist|found|match)|cross.?store|different retailer/i, "dealerCode doesn't match the IMEI's store", "Send the dealer code of the store that holds the IMEI (exact, no spaces)", "partner"],
    [/model.*(not|no).*(permi|allow|config|match)|not.*(permi|authori[sz]ed).*model/i, "The model isn't permitted for this partner, or modelName doesn't match", "vivo: check the product permission. Partner: send modelName exactly as vivo's list", "vivo"],
    [/password|authentic|sign(ature)?\b|unauthori[sz]ed|permission|company.*(not|invalid)/i, "Credentials, signature or permission of the company", "Check companyName, password and the gateway signature for this environment", "partner"],
    [/already.*(block|used|process|exist)|duplicate|do not process it again/i, "The IMEI is already blocked by an earlier request", "Release the earlier transaction first; don't send the same IMEI again", "partner"],
    [/unbound|unbundl|released|unflag/i, "Already released earlier", "Nothing to do — don't send the release again", "partner"],
    [/activat/i, "The activation condition of this API isn't met", "Check the activation date in EMI validation detail", "vivo"],
    [/scheme|finance\s*amount|missing/i, "A mandatory field is missing or wrong", "Send every mandatory field (scheme as text, financeAmount as a number)", "partner"],
    [/busy|currently unavailable|service unavailable|time[d ]*\s*out|system error|internal error|exception/i, "vivo's service couldn't finish this request", "Retry once; if it repeats, give vivo IT the request time and IMEI", "vivo"],
    [/imei.*(invalid|format|length|not exist|not found|incorrect)|invalid imei|serial number does not exist/i, "vivo doesn't know this IMEI", "Send the 15-digit IMEI 1 of a vivo phone", "partner"]
  ];
  var NOTES = new Map();
  function lgNote(src, api, st, err, ec, code, nt) {   // BI's note beside vivo's error: cause · what to do · who
    var key = src + "|" + api + "|" + st + "|" + ec + "|" + code + "|" + nt + "|" + err, h = NOTES.get(key); if (h) return h;
    var w = [], f = [], s = "", b = BIN[ec];
    if (st === "fail") {
      if (src === "old" && /-1$/.test(code)) { w.push("strUID / strPwd weren't accepted (-1)"); f.push("Use the user ID and password vivo gave for the old API"); s = "partner"; }
      else if (src === "old" && /^flag$/i.test(api) && /^Status \d+$/.test(code)) { w.push("vivo didn't block the IMEI (Flag API: ResponseCode 0 = blocked, every other code = not blocked; its answer gives no reason)"); f.push("Look at the earlier calls of this IMEI: mostly it was blocked already, or the check before (GetImeiInfoWithNoBlock_NEW) names the reason"); s = "check"; }
      else if (b) { w.push(b[0]); f.push(b[1]); s = b[2]; }
      else KNOWN.some(function (k) { if (!k[0].test(err)) return false; w.push(k[1]); f.push(k[2]); s = k[3]; return true; });
    }
    if (nt) { var P = nt.split("¦"); w.push(P[0]); if (P[1]) f.push(P[1]); s = s || P[2]; }
    h = st === "ok" ? { why: "", fix: "", side: "" } : { why: w.join(" · "), fix: f.join(" · "), side: s || (st === "fail" ? "check" : "") };
    if (NOTES.size > 60000) NOTES.clear(); NOTES.set(key, h); return h;
  }
  var RSN = new Map(); function lgRsn(e) { var r = RSN.get(e); if (r == null) { r = String(e || "Failed").replace(/\b\d{14,17}\b/g, "<IMEI>"); if (RSN.size > 60000) RSN.clear(); RSN.set(e, r); } return r; }   // the group name of an error = the exact text (only an IMEI inside it is blanked, so the same error stays one line)
  function lgPlain(run) {   // the portal's own rows → records
    var H = run.heads, M = lgHeadsMap(H, run.rows), at = function (r, i) { return i >= 0 ? r[i] || "" : ""; };
    return run.rows.map(function (r, n) {
      var o = LOGX.one(run.src, { imei: at(r, M.imei), partner: at(r, M.partner), api: at(r, M.api), req: at(r, M.req), res: at(r, M.res) }), api = String(at(r, M.api)).trim();
      var x = { n: n, src: run.src, imei: o.imei, partner: o.partner, api: api, time: normT(at(r, M.time)), req: at(r, M.req), res: at(r, M.res), row: r, st: o.st, code: o.code, ec: o.ec, err: o.err, msg: o.err || o.msg || "", model: o.model, dealer: o.dealer, q: o.q || {}, nt: o.nt || "", dur: null, g: 0, fv: "", fvLast: false, pk: undefined };
      if (M.dur >= 0) { var dv = parseFloat(String(r[M.dur] == null ? "" : r[M.dur]).replace(/[^\d.]/g, "")); if (!isNaN(dv)) x.dur = M.durMs ? +(dv / 1000).toFixed(3) : dv; }
      else if (M.rt >= 0) { var t1 = lgDtMs(r[M.durTime >= 0 ? M.durTime : M.time]), t2 = lgDtMs(r[M.rt]); if (!isNaN(t2) && !isNaN(t1) && t2 >= t1) x.dur = +((t2 - t1) / 1000).toFixed(3); }
      if (x.dur == null && o.a) x.dur = lgDurIn(o.a, 0);
      x.ts = LOGX.secs(x.time); x.apiN = apiOf(x.api); x.day = String(x.time).slice(0, 10); x.reason = x.st === "fail" ? lgRsn(x.err) : "";
      var N = lgNote(x.src, x.api, x.st, x.err, x.ec, x.code, o.nt); x.why = N.why; x.fix = N.fix; x.side = N.side;
      return x;
    });
  }
  function lgPacked(run) {   // a packed read: each record is only its row number, the rest is looked up when asked
    var X = run.X, N = X.N, P = {}, days = new Map(), apN = N.a.map(apiOf), SS = ["ok", "fail", "nores"], g = function (k, f) { Object.defineProperty(P, k, { get: f }); };
    var note = function (r) { var i = r.n, f = X.st[i] === 1; return lgNote(run.src, N.a[X.a[i]], SS[X.st[i]], f ? N.e[X.e[i]] : "", N.k[X.k[i]], N.c[X.c[i]], N.nt[X.nt[i]]); };
    P.src = run.src; P.packed = true;
    g("imei", function () { return X.imei(this.n); }); g("partner", function () { return N.p[X.p[this.n]]; }); g("api", function () { return N.a[X.a[this.n]]; }); g("apiN", function () { return apN[X.a[this.n]]; });
    g("ts", function () { return X.t[this.n]; }); g("time", function () { return X.time(this.n); }); g("day", function () { var d = Math.floor(X.t[this.n] / 86400), v = days.get(d); if (v == null) days.set(d, v = X.t[this.n] ? LOGX.tstr(d * 86400 || 1).slice(0, 10) : ""); return v; });
    g("st", function () { return SS[X.st[this.n]]; }); g("dur", function () { var d = X.du[this.n]; return d === 65535 ? null : d / 100; }); g("code", function () { return N.c[X.c[this.n]]; }); g("ec", function () { return N.k[X.k[this.n]]; });
    g("msg", function () { return N.e[X.e[this.n]]; }); g("err", function () { return X.st[this.n] === 1 ? N.e[X.e[this.n]] : ""; }); g("reason", function () { return X.st[this.n] === 1 ? lgRsn(N.e[X.e[this.n]]) : ""; });
    g("model", function () { return N.m[X.m[this.n]]; }); g("dealer", function () { return N.d[X.d[this.n]]; }); g("why", function () { return note(this).why; }); g("fix", function () { return note(this).fix; }); g("side", function () { return note(this).side; });
    g("req", function () { var d = X.D.get(this.n); return d ? d[0] : ""; }); g("res", function () { var d = X.D.get(this.n); return d ? d[1] : ""; }); g("q", function () { return obj0(pj(this.req)) || {}; });
    g("row", function () { return [this.imei, this.partner, this.api, this.time, this.dur == null ? "" : String(this.dur), this.req, this.res]; });
    var Rec = function (n) { this.n = n; this.g = 0; this.fv = ""; this.fvLast = false; }; Rec.prototype = P;
    var L = new Array(X.n), O = X.ord; for (var i = 0; i < X.n; i++) L[i] = new Rec(O[i]); return L;
  }
  function lgRecs(run) { return run.X ? lgPacked(run) : lgPlain(run); }
  function lgFilter(R, run) {   // the same filters again here: anything the portal didn't take is applied on the rows
    var f = ((run || LG.run) && (run || LG.run).f) || {}, ims = null, C1 = new Map(), C2 = new Map(), nz = function (v) { return String(v || "").toLowerCase().replace(/[^a-z0-9]+/g, ""); };
    if ((f.imeis || []).length) { ims = {}; f.imeis.forEach(function (v) { ims[String(v).trim()] = 1; }); }
    var pf = String(f.username || f.company || "").toLowerCase(), af = nz(f.method || f.api), end = function (v) { v = String(v || "").replace("T", " "); var t = LOGX.secs(v); return !t ? 0 : /\d:\d{2}:\d{2}/.test(v) ? t : /\d:\d{2}/.test(v) ? t + 59 : t + 86399; }, t1 = LOGX.secs(f.from), t2 = end(f.to);
    if (!ims && !pf && !af && !t1 && !t2) return R;
    var memo = function (M, k, fn) { var v = M.get(k); if (v === undefined) M.set(k, v = fn(k)); return v; };
    return R.filter(function (x) {
      if (ims && !ims[String(x.imei).trim()]) return false;
      if (pf && !memo(C1, x.partner, function (p) { return String(p).toLowerCase().indexOf(pf) >= 0; })) return false;
      if (af && !memo(C2, x.api, function (a) { return nz(a).indexOf(af) >= 0; })) return false;
      var t = x.ts; return !t || !(t1 && t < t1) && !(t2 && t > t2);
    });
  }
  // what a call does: 1 = query, 2 = process / block, 3 = release · blk = it leaves the IMEI blocked
  var KIND = new Map();
  function lgKind(x) {
    var a = String(x.apiN || x.api || ""), k = KIND.get(a); if (k) return k;
    var rel = /release|unblock|updateimeiinfo|unflag|updateimeiflag|cancel/i.test(a), q = !rel && /query|noblock|getimeisold|getimeiinformation|emiserialcodecheck|authentication|discount/i.test(a), blk = !rel && !q && (/^process(installment|tradein|tradeinretail|serviceprotection)$|^getimeiinfo(_new|_retailer)?$|^flag(0?\d)?$|^getimeiactivation$/i.test(a) || /block/i.test(a));
    k = { t: rel ? 3 : q ? 1 : blk || /process|install/i.test(a) ? 2 : 0, blk: blk }; KIND.set(a, k); return k;
  }
  function lgAsc(R) {   // the same records, oldest first (vivo's lists come newest first; inside one second the later row number is the older call)
    var n = R.length, dn = true, up = true, p = n ? R[0].ts : 0; for (var i = 1; i < n && (dn || up); i++) { var t = R[i].ts; if (t > p) dn = false; if (t < p) up = false; p = t; }
    if (dn) { var L = new Array(n); for (i = 0; i < n; i++) L[i] = R[n - 1 - i]; return L; } if (up) return R.slice();
    var nf = R[0].ts >= R[n - 1].ts ? -1 : 1; return R.slice().sort(function (a, b) { return a.ts - b.ts || nf * (a.n - b.n); });
  }
  var FVL = ["· Not blocked", "🔒 Blocked · never released", "🔓 Blocked → released"];
  function lgCtx(run) {   // everything the screen needs, worked out once per read: IMEI ids, final validation, journeys, groups
    if (run.C) return run.C;
    var R = lgFilter(lgRecs(run), run), n = R.length, C = { R: R, n: n }, K, i, k, x;
    if (run.X) {   // IMEI → id by its place in the sorted list of numbers (no big dictionary)
      var X = run.X, S = new Float64Array(n), u = 0; for (i = 0; i < n; i++) S[i] = X.im[R[i].n]; S.sort(); var U = new Float64Array(n + 1); for (i = 0; i < n; i++) if (S[i] && (i === 0 || S[i] !== S[i - 1])) U[++u] = S[i]; S = null; K = u + 1; U = U.slice(0, K);
      var fnd = function (v) { var lo = 1, hi = u; while (lo <= hi) { var m = (lo + hi) >> 1; if (U[m] === v) return m; if (U[m] < v) lo = m + 1; else hi = m - 1; } return 0; };
      for (i = 0; i < n; i++) { var v = X.im[R[i].n]; R[i].g = v ? fnd(v) : 0; } C.im = function (g) { return g ? String(U[g]) : ""; };
    } else {
      var M = new Map(), I = [""]; for (i = 0; i < n; i++) { x = R[i]; if (!x.imei) { x.g = 0; continue; } k = M.get(x.imei); if (k === undefined) { k = I.length; I.push(x.imei); M.set(x.imei, k); } x.g = k; } K = I.length; C.im = function (g) { return I[g] || ""; };
    }
    C.K = K; C.nIm = K - 1;
    // the calls of every IMEI, oldest first
    var A = lgAsc(R), off = new Uint32Array(K + 2), g; for (i = 0; i < n; i++) off[A[i].g + 1]++; for (i = 1; i <= K + 1; i++) off[i] += off[i - 1]; var pos = off.slice(), O = new Array(n); for (i = 0; i < n; i++) O[pos[A[i].g]++] = A[i]; C.off = off; C.O = O; C.A = A;
    var U32 = function () { return new Uint32Array(K); }, J = C.J = { n: U32(), fail: U32(), q: U32(), p: U32(), pOk: U32(), rel: U32(), after: U32(), afterQ: U32(), afterP: U32(), qp: new Float64Array(K).fill(-1), pr: new Float64Array(K).fill(-1), mx: new Float32Array(K).fill(-1), last: new Uint8Array(K), fv: new Uint8Array(K) };
    C.blk = [];
    for (g = 1; g < K; g++) {
      var lq = -1, lp = -1, okT = -1, relA = 0, blk = null, fv = 0;
      for (i = off[g]; i < off[g + 1]; i++) {
        x = O[i]; var kd = lgKind(x), st = x.st, ts = x.ts, d = x.dur; J.n[g]++; if (st === "fail") J.fail[g]++;
        if (okT >= 0 && !relA && (kd.t === 1 || kd.t === 2)) { J.after[g]++; if (kd.t === 1) J.afterQ[g]++; else J.afterP[g]++; }   // called again although it was already blocked
        if (kd.t === 1) { J.q[g]++; if (ts) { lq = ts; if (lp >= 0 && (J.qp[g] < 0 || ts - lp < J.qp[g])) J.qp[g] = ts - lp; } }
        if (kd.t === 2) { J.p[g]++; if (ts) { lp = ts; if (lq >= 0 && (J.qp[g] < 0 || ts - lq < J.qp[g])) J.qp[g] = ts - lq; } if (st === "ok") { J.pOk[g]++; if (okT < 0 || relA) { okT = ts; relA = 0; } } }
        if (kd.t === 3) { J.rel[g]++; if (st === "ok" && okT >= 0 && ts) { var g2 = ts - okT; if (g2 >= 0 && (J.pr[g] < 0 || g2 < J.pr[g])) J.pr[g] = g2; relA = 1; } }
        if (st === "ok") { if (kd.t === 3) { if (blk) fv = 2; } else if (kd.blk) { fv = 1; blk = x; } }
        if (d != null && d > J.mx[g]) J.mx[g] = d; J.last[g] = st === "ok" ? 1 : st === "fail" ? 2 : 0;
      }
      J.fv[g] = fv; for (i = off[g]; i < off[g + 1]; i++) O[i].fv = FVL[fv]; if (fv === 1) { blk.fvLast = true; C.blk.push(blk); }
    }
    C.path = function (g, mx) { var P = [], l = ""; for (var i = off[g]; i < off[g + 1] && P.length < (mx || 12); i++) { var a = O[i].api; if (a !== l) P.push(l = a); } return P.join(" → "); };
    C.first = function (g) { return O[off[g]]; }; C.lastX = function (g) { return O[off[g + 1] - 1]; };
    C.grp = function (key) { return lgGrp(C, key); };
    // totals
    var ok = 0, fail = 0, hasD = false, hasM = false, hasDl = false, D = new Float64Array(n), nd = 0; for (i = 0; i < n; i++) { x = R[i]; if (x.st === "ok") ok++; else if (x.st === "fail") fail++; var du = x.dur; if (du != null) { hasD = true; D[nd++] = du; } if (!hasM && x.model) hasM = true; if (!hasDl && x.dealer) hasDl = true; }
    D = D.slice(0, nd).sort(); C.D = D; C.nd = nd; C.qt = function (q) { return nd ? D[Math.min(nd - 1, Math.floor(nd * q))] : null; }; C.HASD = hasD; C.HASM = hasM; C.HASDL = hasDl;
    var by = function (a, b) { return b.fail - a.fail || b.n - a.n; };
    C.A = { n: n, ok: ok, fail: fail, nores: n - ok - fail, pa: C.grp(function (x) { return x.partner + " · " + x.api; }).sort(by), partner: C.grp(function (x) { return x.partner || "—"; }).sort(by), api: C.grp(function (x) { return x.api || "—"; }).sort(by), reason: C.grp(function (x) { return x.st === "fail" ? x.reason : ""; }).sort(by), day: C.grp(function (x) { return x.day || "—"; }).sort(function (a, b) { return a.k < b.k ? -1 : 1; }), imei: [] };
    C.A.reason.forEach(function (a) { var m = {}, c = 0; for (var i = 0; i < a.eg.length; i++) if (a.eg[i].ec && !m[a.eg[i].ec]) { m[a.eg[i].ec] = 1; c++; } a.ec = Object.keys(m).join(", "); });
    for (g = 1; g < K; g++) if (J.fail[g]) C.A.imei.push(lgJ(C, g)); C.A.imei.sort(function (a, b) { return b.fail - a.fail; }); C.A.nImF = C.A.imei.length;
    return run.C = C;
  }
  function LgJ(C, g) { this.C = C; this.g = g; }
  (function (P) { var J = function (k, f) { Object.defineProperty(P, k, { get: f }); }; J("k", function () { return this.C.im(this.g); }); ["n", "fail", "after", "afterQ", "afterP"].forEach(function (f) { J(f, function () { return this.C.J[f][this.g]; }); }); J("partner", function () { return this.C.first(this.g).partner; }); J("path", function () { return this.C.path(this.g); }); J("first", function () { return this.C.first(this.g).time; }); J("last", function () { return this.C.lastX(this.g).time; }); J("lastSt", function () { return this.C.lastX(this.g).st; }); J("mx", function () { var v = this.C.J.mx[this.g]; return v < 0 ? null : +v.toFixed(3); }); P.test = function (x) { return x.g === this.g; }; })(LgJ.prototype);
  function lgJ(C, g) { return new LgJ(C, g); }
  function lgGrp(C, key) {   // rows by key(x): requests · ok · failed · different IMEIs (and how many of them stay blocked / were released) · response time
    var R = C.R, n = R.length, M = new Map(), L = [], gi = new Int32Array(n), i, a, o, x;
    for (i = 0; i < n; i++) { x = R[i]; var k = key(x); if (k == null || k === "") { gi[i] = -1; continue; } a = M.get(k); if (a === undefined) { a = L.length; M.set(k, a); L.push({ k: k, n: 0, ok: 0, fail: 0, nores: 0, slow: 0, ims: 0, blk: 0, rel: 0, p50: null, p90: null, mx: null, eg: [], kf: key }); } gi[i] = a; o = L[a]; o.n++; if (o.eg.length < 3) o.eg.push(x); var st = x.st; if (st === "ok") o.ok++; else if (st === "fail") o.fail++; else o.nores++; }
    var off = new Uint32Array(L.length + 1); L.forEach(function (o, j) { off[j + 1] = off[j] + o.n; }); var pos = off.slice(), O = new Uint32Array(off[L.length]); for (i = 0; i < n; i++) if (gi[i] >= 0) O[pos[gi[i]]++] = i;
    var seen = new Int32Array(C.K).fill(-1), D = new Float64Array(C.nd == null ? n : Math.max(1, n));
    for (a = 0; a < L.length; a++) { o = L[a]; var nd = 0; for (i = off[a]; i < off[a + 1]; i++) { x = R[O[i]]; var g = x.g; if (g && seen[g] !== a) { seen[g] = a; o.ims++; var f = C.J.fv[g]; if (f === 1) o.blk++; else if (f === 2) o.rel++; } var d = x.dur; if (d != null) { D[nd++] = d; if (d >= 6) o.slow++; } } if (nd) { var S = D.slice(0, nd).sort(), q = function (p) { return S[Math.min(nd - 1, Math.floor(nd * p))]; }; o.p50 = q(0.5); o.p90 = q(0.9); o.mx = S[nd - 1]; } o.nd = nd; }
    return L;
  }
  function fvMark(R) {   // 🔒 final validation of every IMEI in a list of records → { imei: { st, blk } }
    var by = {}; lgAsc(R).forEach(function (x) { if (!x.imei) return; var j = by[x.imei] = by[x.imei] || { st: "none", blk: null }; if (x.st !== "ok") return; var k = lgKind(x); if (k.t === 3) { if (j.blk) j.st = "released"; j.rel = x; } else if (k.blk) { j.st = "blocked"; j.blk = x; } });
    R.forEach(function (x) { var j = by[x.imei]; x.fv = !j ? "" : FVL[j.st === "blocked" ? 1 : j.st === "released" ? 2 : 0]; x.fvLast = !!(j && j.st === "blocked" && j.blk === x); });
    return by;
  }
  // ---------- 📦 packing in the page (an uploaded export of lakhs of rows) and opening a packed read ----------
  function lgOpen(run) { return LOGX.dec(run.cx).then(function (X) { run.X = X; run.rows = run.rows || []; var keep = {}; (run.cx.det || []).forEach(function (d) { d.b.forEach(function (i) { keep[i] = 1; }); }); run.cx.blk = run.cx.blk.map(function (b, i) { return keep[i] ? b : ""; }); return run; }); }
  function lgPack(src, heads, rows, from) {   // portal rows (an export file) → packed read
    var M = lgHeadsMap(heads, rows.slice(from || 0, 400)), E = new LOGX.Enc(src), B = [], at = function (r, i) { return i >= 0 ? r[i] || "" : ""; };
    for (var i = from || 0; i < rows.length; i++) { var r = rows[i], d = null; if (M.dur >= 0) { var dv = parseFloat(String(r[M.dur] == null ? "" : r[M.dur]).replace(/[^\d.]/g, "")); if (!isNaN(dv)) d = M.durMs ? dv / 1000 : dv; } else if (M.rt >= 0) { var t1 = lgDtMs(r[M.durTime >= 0 ? M.durTime : M.time]), t2 = lgDtMs(r[M.rt]); if (t2 >= t1) d = (t2 - t1) / 1000; } B.push({ imei: at(r, M.imei), partner: at(r, M.partner), api: at(r, M.api), time: normT(at(r, M.time)), req: at(r, M.req), res: at(r, M.res), dur: d }); if (B.length >= 2000) { E.feed(B); B = []; } }
    E.feed(B); return E.done();
  }
  // ---------- ⬇ Excel of any size: rows are written and compressed piece by piece (70 lakh rows stay out of memory) ----------
  var CRCT = null; function crcBig(c, u) { if (!CRCT) { CRCT = new Uint32Array(256); for (var i = 0; i < 256; i++) { var v = i; for (var k = 0; k < 8; k++) v = v & 1 ? (v >>> 1) ^ 0xEDB88320 : v >>> 1; CRCT[i] = v >>> 0; } } for (var j = 0; j < u.length; j++) c = CRCT[(c ^ u[j]) & 255] ^ (c >>> 8); return c; }
  function xlsxBig(sheets, prog) {   // sheets: [{ name, head: [], n, row: (i) → [] , widths }] → Promise<Blob>
    var te = new TextEncoder(), col = function (i) { var s = ""; i++; while (i) { s = String.fromCharCode(65 + (i - 1) % 26) + s; i = Math.floor((i - 1) / 26); } return s; }, X = function (v) { return String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); };
    var line = function (r, i, st) { var o = '<row r="' + i + '">'; for (var j = 0; j < r.length; j++) { var v = r[j]; if (v == null || v === "") continue; o += typeof v === "number" && isFinite(v) ? '<c r="' + col(j) + i + '"' + st + "><v>" + v + "</v></c>" : '<c r="' + col(j) + i + '" t="inlineStr"' + st + '><is><t xml:space="preserve">' + X(String(v).slice(0, 32000)) + "</t></is></c>"; } return o + "</row>"; };
    var base = [["[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + sheets.map(function (_, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join("") + "</Types>"],
      ["_rels/.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ["xl/workbook.xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + sheets.map(function (s, i) { return '<sheet name="' + X(s.name.slice(0, 31)).replace(/"/g, "&quot;") + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join("") + "</sheets></workbook>"],
      ["xl/_rels/workbook.xml.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map(function (_, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join("") + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
      ["xl/styles.xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF2B33A6"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>']];
    var out = [], ents = [], at = 0, tot = sheets.reduce(function (a, s) { return a + s.n; }, 0) || 1, did = 0;
    var file = async function (name, gen) {
      var cs = new CompressionStream("deflate-raw"), w = cs.writable.getWriter(), parts = [], sz = 0, crc = 0xFFFFFFFF, raw = 0, rd = (async function () { var r = cs.readable.getReader(); for (;;) { var z = await r.read(); if (z.done) break; parts.push(z.value); sz += z.value.length; } })();
      for (;;) { var s = gen(); if (s == null) break; var u = te.encode(s); crc = crcBig(crc, u); raw += u.length; await w.write(u); await new Promise(function (r) { setTimeout(r, 0); }); } await w.close(); await rd; crc = (crc ^ 0xFFFFFFFF) >>> 0;
      var nb = te.encode(name), h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 8, true); h.setUint32(14, crc, true); h.setUint32(18, sz, true); h.setUint32(22, raw, true); h.setUint16(26, nb.length, true);
      ents.push({ nb: nb, crc: crc, sz: sz, raw: raw, at: at }); out.push(new Uint8Array(h.buffer), nb, new Blob(parts)); at += 30 + nb.length + sz;
    };
    return (async function () {
      for (var i = 0; i < base.length; i++) { var one = base[i][1]; await file(base[i][0], function () { var v = one; one = null; return v; }); }
      for (var k = 0; k < sheets.length; k++) {
        var S = sheets[k], r = -1, fin = false; await file("xl/worksheets/sheet" + (k + 1) + ".xml", function () {
          if (fin) return null; if (r < 0) { r = 0; return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' + (S.widths ? "<cols>" + S.widths.map(function (w, j) { return '<col min="' + (j + 1) + '" max="' + (j + 1) + '" width="' + w + '" customWidth="1"/>'; }).join("") + "</cols>" : "") + "<sheetData>" + line(S.head, 1, ' s="1"'); }
          if (r >= S.n) { fin = true; return "</sheetData></worksheet>"; }
          var b = "", e = Math.min(S.n, r + 4000); for (; r < e; r++) { b += line(S.row(r), r + 2, ""); did++; } if (prog) prog(did / tot); return b; });
      }
      var cd = [], cs = 0; ents.forEach(function (e) { var d = new DataView(new ArrayBuffer(46)); d.setUint32(0, 0x02014b50, true); d.setUint16(4, 20, true); d.setUint16(6, 20, true); d.setUint16(8, 0x0800, true); d.setUint16(10, 8, true); d.setUint32(16, e.crc, true); d.setUint32(20, e.sz, true); d.setUint32(24, e.raw, true); d.setUint16(28, e.nb.length, true); d.setUint32(42, e.at, true); cd.push(new Uint8Array(d.buffer), e.nb); cs += 46 + e.nb.length; });
      var z = new DataView(new ArrayBuffer(22)); z.setUint32(0, 0x06054b50, true); z.setUint16(8, ents.length, true); z.setUint16(10, ents.length, true); z.setUint32(12, cs, true); z.setUint32(16, at, true);
      return new Blob(out.concat(cd, [new Uint8Array(z.buffer)]), { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    })();
  }
