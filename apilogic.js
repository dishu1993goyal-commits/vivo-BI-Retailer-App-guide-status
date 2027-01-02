/* 🧠 API logic — one rule engine for the EMI API tester (JSON) and the Old API tester (SOAP).
   A logic = rules { who / which API · WHEN conditions · THEN skip a check | reject | pass | change a message }.
   Used by: the Logic builder screen (logicui.js), the developer pack (logicdoc.js), the server (netlify/lib/alog-core.mjs reads the same file) and the tests.
   Everything here is plain calculation: no network, no AI. vivo's present checks are copied from vivo's API documents (Installment v1.3 …, GetImeiInfo_New V4.0). */
(function (G) {
  "use strict";
  var IST = 330 * 60000, DAY = 86400000;
  var norm = function (v) { return String(v == null ? "" : v).toLowerCase().replace(/^vivo\s+/, "").replace(/[\s\-_]+/g, ""); }, has = function (v) { return v != null && v !== ""; };
  var clone = function (o) { return JSON.parse(JSON.stringify(o == null ? null : o)); };
  // "2026-12-24 10:30:05" (India time, as vWork shows it) → a number that can be compared; dates without a time = 00:00:00
  function ms(v) { if (v == null || v === "") return null; if (typeof v === "number") return v; var m = String(v).trim().match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/); if (m) return Date.UTC(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)); m = String(v).trim().match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/); return m ? Date.UTC(+m[3], m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) : null; }
  function dt(n, dateOnly) { if (n == null) return ""; var d = new Date(n), p = function (x) { return (x < 10 ? "0" : "") + x; }, a = d.getUTCFullYear() + "-" + p(d.getUTCMonth() + 1) + "-" + p(d.getUTCDate()); return dateOnly ? a : a + " " + p(d.getUTCHours()) + ":" + p(d.getUTCMinutes()) + ":" + p(d.getUTCSeconds()); }
  function nowIst() { return Date.now() + IST; }
  // days between a date and the request: calendar days (India dates) or exact 24-hour periods
  function days(from, now, mode) { from = ms(from); if (from == null || now == null) return null; return mode === "h24" ? (now - from) / DAY : Math.floor(now / DAY) - Math.floor(from / DAY); }

  // ================= what a rule can look at =================
  // t: b yes/no · n number · s text · d date-time · e list    ·   k: j JSON (new) / o SOAP (old) / both   ·   src = where vivo's own screens show it
  var FACTS = [
    { id: "exists", t: "b", g: "imei", en: "IMEI exists in vivo's system", zh: "IMEI 在 vivo 系统中存在", y: ["the IMEI exists in vivo's system", "IMEI 在 vivo 系统中存在"], n: ["the IMEI doesn't exist in vivo's system", "IMEI 在 vivo 系统中不存在"], src: "vWork · IMEI query" },
    { id: "model", t: "s", g: "imei", en: "Model of the IMEI", zh: "IMEI 对应机型", src: "vWork · IMEI query → Model" },
    { id: "modelOk", t: "b", g: "imei", en: "modelName matches the IMEI", zh: "modelName 与 IMEI 机型一致", y: ["modelName in the request matches the IMEI", "请求中的 modelName 与 IMEI 机型一致"], n: ["modelName in the request doesn't match the IMEI", "请求中的 modelName 与 IMEI 机型不一致"], dv: 1, src: "request.modelName compared with the IMEI's model" },
    { id: "blacklisted", t: "b", g: "imei", en: "IMEI is blacklisted", zh: "IMEI 在黑名单中", y: ["the IMEI is on the serial number blacklist", "IMEI 在串号黑名单中"], n: ["the IMEI is not blacklisted", "IMEI 不在黑名单中"], src: "EMI configuration → Serial number blacklist" },
    { id: "productOk", t: "b", g: "imei", en: "Model is an instalment product", zh: "机型已配置为分期产品", y: ["the model is configured as an instalment product", "机型已配置为分期产品"], n: ["the model isn't configured as an instalment product", "机型未配置为分期产品"], src: "EMI configuration → Installment product configuration" },
    { id: "permOk", t: "b", g: "imei", en: "Partner has the model permission", zh: "合作方有该机型权限", y: ["the partner has the product permission for this model", "合作方拥有该机型的产品权限"], n: ["the partner doesn't have the product permission for this model", "合作方没有该机型的产品权限"], src: "EMI product permission (state company × partner × model)" },
    { id: "price", t: "n", g: "imei", u: ["₹", "卢比"], en: "Price of the model", zh: "机型价格", src: "model price master" },
    { id: "uploaded", t: "b", g: "stock", en: "Sales upload done", zh: "已做销售上传", y: ["the sales upload is done (the IMEI is in a retailer's / store's stock)", "已做销售上传（IMEI 已在零售商/门店库存中）"], n: ["the sales upload is not done (the IMEI isn't in any retailer's / store's stock)", "未做销售上传（IMEI 不在任何零售商/门店库存中）"], src: "EMI validation detail → Upload time (empty = not uploaded)" },
    { id: "uploadDate", t: "d", g: "stock", en: "Sales upload time", zh: "销售上传时间", src: "EMI validation detail → Upload time" },
    { id: "daysUpload", t: "n", g: "stock", u: ["days", "天"], en: "Days since the sales upload", zh: "销售上传后的天数", dv: 1, src: "request time − Upload time" },
    { id: "stock", t: "e", g: "stock", en: "Where the IMEI is in stock", zh: "IMEI 当前库存位置", o: [["hq", "company warehouse", "公司仓"], ["agent", "distributor", "代理商"], ["retailer", "retailer", "零售商"], ["store", "store", "门店"], ["sold", "sold to a customer", "已售给消费者"], ["returned", "returned", "已退货"]], src: "vWork · IMEI query → stock status" },
    { id: "dealer", t: "s", g: "stock", en: "Store / retailer holding the IMEI", zh: "IMEI 所在门店/零售商代码", src: "vWork · IMEI query → store / retailer code" },
    { id: "dealerOk", t: "b", g: "stock", en: "dealerCode holds the IMEI", zh: "dealerCode 与 IMEI 所在门店一致", y: ["dealerCode in the request is the store / retailer holding the IMEI", "请求中的 dealerCode 为 IMEI 所在门店/零售商"], n: ["dealerCode in the request isn't the store / retailer holding the IMEI", "请求中的 dealerCode 不是 IMEI 所在门店/零售商"], dv: 1, src: "request.dealerCode compared with the IMEI's store / retailer" },
    { id: "state", t: "s", g: "stock", en: "State company of the IMEI", zh: "IMEI 所属州公司", src: "EMI validation detail → Company" },
    { id: "activated", t: "b", g: "act", en: "Phone is activated", zh: "手机已激活", y: ["the phone is activated", "手机已激活"], n: ["the phone is not activated", "手机未激活"], src: "EMI validation detail → Activation time (empty = not activated)" },
    { id: "actDate", t: "d", g: "act", en: "Activation time", zh: "激活时间", src: "EMI validation detail → Activation time" },
    { id: "daysAct", t: "n", g: "act", u: ["days", "天"], en: "Days since activation", zh: "激活后的天数", dv: 1, src: "request time − Activation time" },
    { id: "blocked", t: "b", g: "biz", en: "IMEI is blocked (EMI done)", zh: "IMEI 已锁定（已办理分期）", y: ["the IMEI is blocked by a partner now", "IMEI 当前已被合作方锁定"], n: ["the IMEI is not blocked", "IMEI 当前未锁定"], src: "Installment serial number management → Company name / Handling business" },
    { id: "blockedBy", t: "s", g: "biz", en: "Partner that blocked it", zh: "锁定该 IMEI 的合作方", src: "Installment serial number management → Company name" },
    { id: "samePartner", t: "b", g: "biz", en: "Blocked by the same partner", zh: "由同一合作方锁定", y: ["the IMEI was blocked by the same partner", "IMEI 由同一合作方锁定"], n: ["the IMEI was blocked by a different partner", "IMEI 由其他合作方锁定"], dv: 1, src: "request.companyName compared with the partner that blocked it" },
    { id: "blockDate", t: "d", g: "biz", en: "Block (validation) time", zh: "锁定（验证）时间", src: "EMI validation detail → Validation time" },
    { id: "daysBlock", t: "n", g: "biz", u: ["days", "天"], en: "Days since the block", zh: "锁定后的天数", dv: 1, src: "request time − Validation time" },
    { id: "released", t: "b", g: "biz", en: "Released before", zh: "曾经解绑", y: ["the IMEI was released before", "IMEI 曾被解绑"], n: ["the IMEI was never released", "IMEI 从未解绑"], src: "EMI log → releaseInstallment" },
    { id: "other", t: "e", g: "biz", en: "Other business on the IMEI", zh: "IMEI 上的其他业务", o: [["tradein", "trade-in", "以旧换新"], ["service", "service protection", "服务保障"], ["buyback", "assured buyback", "保值回购"], ["student", "student offer", "学生优惠"], ["corporate", "corporate offer", "企业优惠"], ["none", "none", "无"]], src: "Handling business of the IMEI" },
    { id: "r.companyName", t: "s", g: "req", en: "Partner (companyName)", zh: "合作方（companyName）", src: "request" },
    { id: "r.modelName", t: "s", g: "req", en: "modelName in the request", zh: "请求中的 modelName", src: "request" },
    { id: "r.dealerCode", t: "s", g: "req", en: "dealerCode in the request", zh: "请求中的 dealerCode", src: "request" },
    { id: "r.scheme", t: "s", g: "req", en: "scheme", zh: "scheme（分期方案）", src: "request" },
    { id: "r.financeAmount", t: "n", g: "req", u: ["₹", "卢比"], en: "Finance amount", zh: "贷款金额 financeAmount", src: "request" },
    { id: "finPct", t: "n", g: "req", u: ["% of the price", "% 机型价格"], en: "Finance amount as % of the price", zh: "贷款金额占机型价格的百分比", dv: 1, src: "financeAmount ÷ price × 100" },
    { id: "r.oldPhoneBrand", t: "s", g: "req", en: "Old phone brand", zh: "旧机品牌", src: "request" },
    { id: "hour", t: "n", g: "req", u: ["h (India time)", "时（印度时间）"], en: "Hour of the request (0–23)", zh: "请求时间（小时，0–23）", dv: 1, src: "server time, IST" },
    { id: "today", t: "n", g: "req", u: ["requests", "次"], en: "Requests for this IMEI today (same partner, same API)", zh: "该 IMEI 当日请求次数（同一合作方、同一接口）", src: "EMI log" }
  ];
  var FMAP = {}; FACTS.forEach(function (f) { FMAP[f.id] = f; });
  var OPS = { b: ["is"], n: [">", ">=", "<", "<=", "=", "!=", "between"], s: ["in", "notin", "contains", "starts", "empty", "filled"], d: ["after", "before", "empty", "filled"], e: ["in", "notin"] };
  var OPT = { ">": ["more than", "大于"], ">=": ["at least", "大于或等于"], "<": ["less than", "小于"], "<=": ["at most", "小于或等于"], "=": ["exactly", "等于"], "!=": ["not", "不等于"], between: ["between", "介于"], "in": ["is", "为"], notin: ["is not", "不为"], contains: ["contains", "包含"], starts: ["starts with", "开头为"], empty: ["is empty / unknown", "为空/未知"], filled: ["is available", "不为空"], after: ["is on or after", "不早于"], before: ["is before", "早于"] };

  // ================= vivo's present checks (documents: order of the error tables) =================
  var J = function (en, zh, msg, pt, bad) { return { en: en, zh: zh, msg: msg, pt: pt, bad: bad }; };
  var CHECKS = {
    CHECK_PARAM_MISSING: J("A mandatory field is missing", "必填参数缺失", "Missing parameter {0}", "Required information is missing: {0}. Please complete and submit the request again.", null),
    COMPANY_NAME_IS_NOT_EXISTS: J("companyName isn't registered", "公司名称不存在", "Company name does not exist", "Invalid business partner credentials", { companyOk: false }),
    INSUFFICIENT_PERMISSION: J("Wrong password / no permission for the API", "密码错误或无接口权限", "User does not have permission", "You do not have permission to perform this action", { apiOk: false }),
    BI_IMEI_NOT_EXIST: J("IMEI isn't in vivo's system", "IMEI 不存在", "BI serial number does not exist", "IMEI number is incorrect", { exists: false }),
    IMEI_MODEL_NOT_MATCH_MODEL: J("modelName doesn't match the IMEI", "机型与 IMEI 不匹配", "Serial number mismatch", "Model Name and IMEI Mismatch", { modelOk: false }),
    IMEI_MODEL_NOT_IN_EMI_PRODUCT: J("Model isn't an instalment product", "机型未配置为分期产品", "IMEI model is not configured as an installment product", "This model is not eligible for this business", { productOk: false }),
    EMI_PRODUCT_NOT_EXIST: J("Product configuration missing", "产品配置不存在", "Product configuration not available", "This model is not configured. Please contact the finance partner or vivo Business team.", { productCfg: false }),
    AGENCY_PERMISSION_NOT_EXIST: J("No permission configuration for the model", "机型无一代权限配置", "Permission configuration of the first generation model does not exist", "This model is not eligible for this offer", { permCfg: false }),
    IMEI_PRODUCT_NOT_IN_AGENCY_PERMISSION: J("Model isn't in the partner's permission", "机型不在对应权限配置中", "IMEI model is not in the corresponding permission configuration", "This model is not configured. Please contact the finance partner or vivo Business team.", { permOk: false }),
    IMEI_NOT_BELONG_DEALER: J("dealerCode isn't the store holding the IMEI", "IMEI 不属于当前门店/零售商", "IMEI does not belong to the current store/retailer", "Invalid Dealer Code", { dealerOk: false }),
    CHOOSE_STORE_RETAILER_DIFFERENT_IMEI_RETAILER: J("IMEI belongs to another retailer", "IMEI 属于其他零售商", "IMEI belongs to a different retailer", "Invalid Dealer Code", { otherRetailer: true }),
    IMEI_NOT_IN_RETAIL_OR_STORE: J("IMEI isn't in a retailer's / store's stock", "IMEI 不在门店/零售商仓库", "IMEI is not in the store/retailer's warehouse", "Please check the IMEI stock in system and contact with business partner", { uploaded: false }),
    IMEI_IN_BLACK_LIST: J("IMEI is blacklisted", "IMEI 在黑名单中", "IMEI is in blacklist configuration", "IMEI already Blacklisted", { blacklisted: true }),
    ACTIVATION_TIME_ERROR: J("Activation time is abnormal", "激活时间异常", "Abnormal activation time", "Handset already sold", { actAbnormal: true }),
    ACTIVATION_TIME_EXPIRED: J("Activated too long ago for this business", "超过可办理业务的激活时间", "Exceeded the activation time which can be processed", "This handset is no longer eligible for this Business.", { actExpired: true }),
    BUSINESS_TYPE_ALREADY_EXIST: J("Already done — the IMEI is blocked", "业务已存在，请勿重复办理", "Service already exists; please do not process it again", "Handset already sold", { blocked: true }),
    BUSINESS_IS_PROCESSING: J("Same request still in progress", "业务处理中", "Business is in progress", "Handset already sold", { processing: true }),
    BUSINESS_MUTEX_CONFLICT: J("Another business on the IMEI blocks this one", "业务互斥，无法办理", "Services are mutually exclusive and cannot be processed", "Offer not applicable", { mutex: true }),
    BUSINESS_PROCESS_CODE_INVALID: J("Process configuration error", "流程配置校验错误", "Process configuration verification error", "Invalid business process code. Please verify the request configuration with the business partner.", { procOk: false }),
    BUSINESS_NOT_EXIST: J("Nothing to release — never processed", "取消失败，业务尚未办理", "Cancellation failed; transaction has not yet been processed", "IMEI is not eligible for unblocking request", { blocked: false }),
    BUSINESS_ALREADY_RELEASED: J("Already released", "业务已解绑，请勿重复操作", "Business has been unbundled, please do not repeat the operation", "IMEI already unflagged & Eligible for EMI", { blocked: false, released: true }),
    BUSINESS_TYPE_ALREADY_RELEASE: J("Already released (this business)", "当前业务已解绑", "Current business has been unbound", "IMEI already unflagged & Eligible for EMI", null),
    IMEI_BUSINESS_NOT_EXIST: J("No business on this IMEI yet", "当前 IMEI 未办理业务", "Current IMEI business has not been processed", "This IMEI is eligible for EMI/Upgrade Business", null),
    // old SOAP APIs — Status + Message (ids are ours; the messages are vivo's, document V4.0)
    S_AUTH: J("Wrong user ID / password", "用户名或密码错误", "Invalid username or password", "", { companyOk: false }), S_MODEL: J("modelName is empty", "机型名称必填", "Model name is mandatory", "", null), S_STATE: J("stateCode is empty", "州代码必填", "State code is mandatory", "", null), S_DEALER: J("dealercode is empty", "经销商代码必填", "Dealer code is mandatory", "", null),
    S_IMEI: J("IMEI is incorrect (unknown, IMEI 2, sample, or model not activated for the partner)", "IMEI 不正确（不存在 / IMEI2 / 样机 / 合作方未开通该机型）", "IMEI number is incorrect", "", { exists: false }), S_BADMODEL: J("modelName isn't a vivo model", "机型名称无效", "Invalid Model Name", "", { modelKnown: false }), S_MISMATCH: J("modelName doesn't match the IMEI", "机型与 IMEI 不匹配", "Model name & IMEI mismatch", "", { modelOk: false }),
    S_CHANNEL: J("IMEI belongs to a different state", "渠道无效（IMEI 属于其他州）", "Invalid Channel", "", { stateOk: false }), S_BADDEALER: J("dealercode doesn't match the IMEI's store", "经销商代码无效", "Invalid dealer code", "", { dealerOk: false }), S_SOLD: J("Already sold / activated / EMI done", "已售出 / 已激活 / 已办理分期", "Handset already sold or EMI done", "", { sold: true }), S_NA: J("Offer not applicable (e.g. upgrade already done)", "优惠不适用（如已办理换新）", "Offer Not Applicable", "", { mutex: true }),
    S_NOTBLOCKED: J("Not blocked by this partner, or already released", "非本合作方锁定或已解锁", "", "", { blocked: false })
  };
  var PROC = ["CHECK_PARAM_MISSING", "COMPANY_NAME_IS_NOT_EXISTS", "INSUFFICIENT_PERMISSION", "BI_IMEI_NOT_EXIST", "IMEI_MODEL_NOT_MATCH_MODEL", "IMEI_MODEL_NOT_IN_EMI_PRODUCT", "EMI_PRODUCT_NOT_EXIST", "AGENCY_PERMISSION_NOT_EXIST", "IMEI_PRODUCT_NOT_IN_AGENCY_PERMISSION", "IMEI_NOT_BELONG_DEALER", "CHOOSE_STORE_RETAILER_DIFFERENT_IMEI_RETAILER", "IMEI_NOT_IN_RETAIL_OR_STORE", "IMEI_IN_BLACK_LIST", "ACTIVATION_TIME_ERROR", "ACTIVATION_TIME_EXPIRED", "BUSINESS_TYPE_ALREADY_EXIST", "BUSINESS_IS_PROCESSING", "BUSINESS_MUTEX_CONFLICT", "BUSINESS_PROCESS_CODE_INVALID"];
  var A3 = ["CHECK_PARAM_MISSING", "COMPANY_NAME_IS_NOT_EXISTS", "INSUFFICIENT_PERMISSION", "BI_IMEI_NOT_EXIST"], TAIL = ["IMEI_IN_BLACK_LIST", "ACTIVATION_TIME_ERROR", "ACTIVATION_TIME_EXPIRED", "BUSINESS_TYPE_ALREADY_EXIST", "BUSINESS_IS_PROCESSING", "BUSINESS_MUTEX_CONFLICT", "BUSINESS_PROCESS_CODE_INVALID"], DLR = ["IMEI_NOT_BELONG_DEALER", "CHOOSE_STORE_RETAILER_DIFFERENT_IMEI_RETAILER", "IMEI_NOT_IN_RETAIL_OR_STORE"];
  var cn = ["companyName", "password", "imei"];
  var APIS = {   // d: q only looks · b blocks · r releases
    queryInstallment: { k: "json", d: "q", biz: "Installment", en: "Query Installment", zh: "查询分期", f: cn.concat(["modelName", "dealerCode"]), m: cn.concat(["modelName", "dealerCode"]), c: PROC },
    processInstallment: { k: "json", d: "b", biz: "Installment", en: "Process Installment", zh: "办理分期（锁定）", f: cn.concat(["modelName", "scheme", "financeAmount", "dealerCode"]), m: cn.concat(["modelName", "scheme", "financeAmount", "dealerCode"]), c: PROC },
    releaseInstallment: { k: "json", d: "r", biz: "Installment", en: "Release Installment", zh: "解绑分期（解锁）", f: cn, m: cn, c: A3.concat(["BUSINESS_ALREADY_RELEASED", "BUSINESS_NOT_EXIST"]) },
    queryTradeIn: { k: "json", d: "q", biz: "Trade-in", en: "Query Trade-In", zh: "查询以旧换新", f: cn.concat(["modelName", "dealerCode"]), m: cn.concat(["modelName"]), c: A3.concat(["IMEI_MODEL_NOT_MATCH_MODEL"], TAIL) },
    processTradeIn: { k: "json", d: "b", biz: "Trade-in", en: "Process Trade-In", zh: "办理以旧换新（非零售渠道）", f: cn.concat(["oldPhoneBrand", "oldPhoneModel", "modelName", "dealerCode"]), m: cn.concat(["modelName"]), c: A3.concat(["IMEI_MODEL_NOT_MATCH_MODEL", "AGENCY_PERMISSION_NOT_EXIST"], TAIL) },
    processTradeInRetail: { k: "json", d: "b", biz: "Trade-in", en: "Process Trade-In Retail", zh: "办理以旧换新（零售渠道）", f: cn.concat(["oldPhoneBrand", "oldPhoneModel", "modelName", "dealerCode"]), m: cn.concat(["modelName"]), c: A3.concat(["IMEI_MODEL_NOT_MATCH_MODEL"], DLR, TAIL) },
    processServiceProtection: { k: "json", d: "b", biz: "Service protection", en: "Process Service Protection", zh: "办理服务保障", f: cn.concat(["dealerCode", "plan"]), m: cn, c: A3.concat(TAIL) },
    processBuyback: { k: "json", d: "b", biz: "ABB", en: "Process Buyback", zh: "办理保值回购", f: cn.concat(["modelName"]), m: cn.concat(["modelName"]), c: A3.concat(["IMEI_MODEL_NOT_MATCH_MODEL"], TAIL) },
    studentAuthentication: { k: "json", d: "b", biz: "Student", en: "Student Authentication", zh: "学生认证", f: ["imei", "isRocketIdAuthenticated", "companyName", "password"], m: ["imei", "isRocketIdAuthenticated", "companyName", "password"], c: A3.concat(["BUSINESS_TYPE_ALREADY_EXIST"]) },
    enterpriseDiscount: { k: "json", d: "b", biz: "Corporate", en: "Enterprise Discount", zh: "企业优惠", f: ["imei"], m: ["imei"], c: ["CHECK_PARAM_MISSING", "BI_IMEI_NOT_EXIST", "BUSINESS_TYPE_ALREADY_EXIST"] }
  };
  var SO = function (d, en, zh, f, c, res) { return { k: "soap", d: d, biz: d === "r" ? "Unblock" : d === "b" ? "Validate & block" : "Check only", en: en, zh: zh, f: f, m: f, c: c, res: res }; }, U = ["strUID", "strPwd"], SF = ["S_AUTH", "S_MODEL", "S_STATE", "S_DEALER", "S_IMEI", "S_BADMODEL", "S_MISMATCH", "S_CHANNEL", "S_BADDEALER", "S_SOLD", "S_NA"], S3 = ["S_AUTH", "S_MODEL", "S_STATE", "S_IMEI", "S_BADMODEL", "S_MISMATCH", "S_CHANNEL", "S_SOLD", "S_NA"], S1 = ["S_AUTH", "S_IMEI", "S_SOLD", "S_NA"], SR = ["S_AUTH", "S_NOTBLOCKED"];
  Object.assign(APIS, {
    GetIMEIInfo_NEW: SO("b", "Validate & block (GetIMEIInfo_NEW)", "验证并锁定 GetIMEIInfo_NEW", U.concat(["strIMEINo", "modelName", "stateCode", "dealercode", "scheme", "financeAmount"]), SF, "item"),
    GetIMEIInfo: SO("b", "Validate & block (GetIMEIInfo)", "验证并锁定 GetIMEIInfo", U.concat(["strIMEINo", "modelName", "stateCode"]), S3, "item"),
    Flag: Object.assign(SO("b", "Flag (block)", "锁定 Flag", U.concat(["strIMEINo", "stateCode", "scheme", "financeAmount"]), ["S_AUTH", "S_STATE", "S_IMEI", "S_CHANNEL", "S_SOLD", "S_NA"], "flag"), { z: 1 }),   // z: ResponseCode 0 = success, every other code = failed
    Flag02: SO("b", "Flag02 (upgrade block)", "换新锁定 Flag02", U.concat(["strIMEINo", "modelName", "oldPhoneBrand", "oldPhoneModel"]), ["S_AUTH", "S_MODEL", "S_IMEI", "S_BADMODEL", "S_MISMATCH", "S_SOLD", "S_NA"], "flag2"),
    Flag03: SO("b", "Flag03 (block)", "锁定 Flag03", U.concat(["strIMEINo"]), S1, "flag"),
    Flag04: SO("b", "Flag04 (block)", "锁定 Flag04", U.concat(["strIMEINo", "modelName", "stateCode", "dealerCode"]), SF, "item"),
    GetIMEIInfo_Retailer: SO("b", "Retailer upgrade (GetIMEIInfo_Retailer)", "零售换新 GetIMEIInfo_Retailer", ["userID", "password", "IMEINo", "modelName", "stateCode", "dealercode", "oldPhoneBrand", "oldPhoneModel"], SF, "item"),
    GetIMEIActivation: SO("b", "Activation / plan (GetIMEIActivation)", "激活/保障计划 GetIMEIActivation", U.concat(["imei", "statecode", "dealercode", "plan", "planValue"]), ["S_AUTH", "S_STATE", "S_DEALER", "S_IMEI", "S_CHANNEL", "S_BADDEALER", "S_NA"], "act"),
    GetIMEIInfoWithNoBlock: SO("q", "Check, no block (GetIMEIInfoWithNoBlock)", "仅查询 GetIMEIInfoWithNoBlock", U.concat(["strIMEINo", "modelName", "stateCode"]), S3, "item"),
    GetIMEIInfoWithNoBlock_NEW: SO("q", "Check, no block (GetIMEIInfoWithNoBlock_NEW)", "仅查询 GetIMEIInfoWithNoBlock_NEW", U.concat(["strIMEINo", "modelName", "stateCode", "dealercode"]), SF, "item"),
    GetIMEISoldStatus: SO("q", "Sold status (GetIMEISoldStatus)", "销售状态 GetIMEISoldStatus", U.concat(["modelName", "strIMEINo"]), ["S_AUTH", "S_MODEL", "S_IMEI", "S_MISMATCH"], "smd"),
    UpdateImeiInfo: SO("r", "Unblock (UpdateImeiInfo)", "解锁 UpdateImeiInfo", U.concat(["strIMEINo", "transDateTime", "Status"]), SR, "unflag"),
    UnFlag04: SO("r", "Unblock (UnFlag04)", "解锁 UnFlag04", U.concat(["strIMEINo", "transDateTime", "Status"]), SR, "unflag"),
    UpdateImeiflag02: SO("r", "Unblock (UpdateImeiflag02)", "解锁 UpdateImeiflag02", U.concat(["strIMEINo", "transDateTime", "Status"]), SR, "unflag"),
    UpdateImeiflag03: SO("r", "Unblock (UpdateImeiflag03)", "解锁 UpdateImeiflag03", U.concat(["strIMEINo", "transDateTime", "Status"]), SR, "unflag")
  });
  var PAIR = { queryInstallment: "GetIMEIInfoWithNoBlock_NEW", processInstallment: "GetIMEIInfo_NEW", releaseInstallment: "UpdateImeiInfo", processTradeIn: "Flag02", processTradeInRetail: "GetIMEIInfo_Retailer", processServiceProtection: "GetIMEIActivation", processBuyback: "GetIMEISoldStatus" };
  function apisOf(kind) { return Object.keys(APIS).filter(function (a) { return APIS[a].k === kind; }); }
  function reqv(r, k) { if (!r) return undefined; if (k in r) return r[k]; var alt = { companyName: ["strUID", "userID"], imei: ["strIMEINo", "IMEINo", "imeiNO"], dealerCode: ["dealercode"], stateCode: ["statecode"], password: ["strPwd"] }[k] || []; for (var i = 0; i < alt.length; i++) if (alt[i] in r) return r[alt[i]]; return undefined; }

  // ================= values: what is known about one IMEI + one request =================
  function val(id, r, f, now, mode) {   // → value, or null when it isn't known
    f = f || {}; r = r || {}; var a, b;
    if (id.slice(0, 2) === "r.") { a = reqv(r, id.slice(2)); if (!has(a)) return null; return FMAP[id] && FMAP[id].t === "n" ? (isNaN(+String(a).replace(/,/g, "")) ? null : +String(a).replace(/,/g, "")) : String(a); }
    switch (id) {
      case "modelOk": if (f.modelOk != null) return f.modelOk; a = f.model; b = reqv(r, "modelName"); return has(a) && has(b) ? norm(a) === norm(b) : null;
      case "uploaded": if (f.uploaded != null) return f.uploaded; if (has(f.uploadDate)) return true; return f.stock === "retailer" || f.stock === "store" ? true : f.stock === "hq" || f.stock === "agent" ? false : null;
      case "dealerOk": if (f.dealerOk != null) return f.dealerOk; if (val("uploaded", r, f, now) === false) return null; a = f.dealer; b = reqv(r, "dealerCode"); return has(a) && has(b) ? norm(a) === norm(b) : null;
      case "activated": return f.activated != null ? f.activated : has(f.actDate) ? true : null;
      case "samePartner": if (f.samePartner != null) return f.samePartner; if (f.blocked === false) return null; a = f.blockedBy; b = reqv(r, "companyName"); return has(a) && has(b) ? norm(a) === norm(b) : null;
      case "daysAct": if (f.daysAct != null) return f.daysAct; return days(f.actDate, now, mode);
      case "daysBlock": if (f.daysBlock != null) return f.daysBlock; return days(f.blockDate, now, mode);
      case "daysUpload": if (f.daysUpload != null) return f.daysUpload; return days(f.uploadDate, now, mode);
      case "finPct": a = val("r.financeAmount", r, f, now); return a != null && +f.price > 0 ? a / +f.price * 100 : null;
      case "hour": return now == null ? null : Math.floor(now % DAY / 3600000);
      case "actDate": case "uploadDate": case "blockDate": return ms(f[id]);
      default: return has(f[id]) ? f[id] : null;
    }
  }
  var OWN = { daysAct: "activated", actDate: "activated", daysUpload: "uploaded", uploadDate: "uploaded", daysBlock: "blocked", blockDate: "blocked" };
  function test1(c, r, f, now, mode) {   // one condition → true / false / null (not known)
    var F = FMAP[c.f]; if (!F) return null; var v = val(c.f, r, f, now, mode);
    if (c.op === "empty") return v == null; if (c.op === "filled") return v != null; if (v == null) return OWN[c.f] && val(OWN[c.f], r, f, now) === false ? false : null;   // not activated = "activated N days ago" is simply not true
    if (F.t === "b") return v === (c.v === true || c.v === "true");
    if (F.t === "n") { v = +v; var n = +c.v, m = +c.v2; return c.op === ">" ? v > n : c.op === ">=" ? v >= n : c.op === "<" ? v < n : c.op === "<=" ? v <= n : c.op === "=" ? v === n : c.op === "!=" ? v !== n : c.op === "between" ? (n <= m ? v >= n && v <= m : v >= n || v <= m) : null; }
    if (F.t === "d") { var d = ms(c.v); return d == null ? null : c.op === "after" ? v >= d : v < d; }
    var L = (Array.isArray(c.v) ? c.v : String(c.v == null ? "" : c.v).split(",")).map(norm).filter(Boolean), x = norm(v);
    return c.op === "in" ? L.indexOf(x) >= 0 : c.op === "notin" ? L.indexOf(x) < 0 : c.op === "contains" ? L.some(function (y) { return x.indexOf(y) >= 0; }) : c.op === "starts" ? L.some(function (y) { return x.indexOf(y) === 0; }) : null;
  }
  function inScope(s, v) { if (!s || !s.mode || s.mode === "all" || !(s.list || []).length) return true; var x = norm(v), hit = (s.list || []).some(function (y) { return norm(y) === x; }); return s.mode === "only" ? hit : !hit; }
  // does the rule apply? → { hit, unknown: [facts that aren't known], out: "why it is out of scope" }
  function match(rule, api, r, f, now, env) {
    if (rule.off) return { hit: false, out: "off" }; if ((rule.apis || []).indexOf(api) < 0) return { hit: false, out: "api" };
    if (!inScope(rule.partners, reqv(r, "companyName"))) return { hit: false, out: "partner" }; if (!inScope(rule.states, (f || {}).state || reqv(r, "stateCode"))) return { hit: false, out: "state" }; if (!inScope(rule.models, (f || {}).model || reqv(r, "modelName"))) return { hit: false, out: "model" };
    var a = ms(rule.from), b = ms(rule.to); if (a != null && now < a) return { hit: false, out: "date" }; if (b != null && now >= b + (/:/.test(String(rule.to)) ? 0 : DAY)) return { hit: false, out: "date" };
    if (rule.old === "new" && a != null) { var bd = val("blockDate", r, f, now); if (bd != null && bd < a) return { hit: false, out: "old" }; }
    var unk = [], W = rule.when || [], any = !W.length, i, j;
    for (i = 0; i < W.length; i++) { var all = true, u = []; for (j = 0; j < W[i].length; j++) { var t = test1(W[i][j], r, f, now, rule.days || "cal"); if (t === false) { all = false; break; } if (t === null) u.push(W[i][j].f); } if (!all) continue; if (!u.length) return { hit: true, unknown: [] }; unk = unk.concat(u); }
    if (any) return { hit: true, unknown: [] }; unk = unk.filter(function (x, k) { return unk.indexOf(x) === k; });
    return { hit: !!unk.length && rule.unknown === "apply", unknown: unk, out: unk.length ? "unknown" : "cond" };
  }

  // ================= one request through vivo's checks, with or without the new rules =================
  function fails(id, api, r, f, now, cfg) {   // true = this check refuses the request, false = passes, null = the fact isn't known
    var A = APIS[api], v, m;
    switch (id) {
      case "CHECK_PARAM_MISSING": m = A.m.filter(function (k) { return k !== "password" && !has(reqv(r, k)); }); return m.length ? m[0] : false;
      case "S_MODEL": return !has(reqv(r, "modelName")); case "S_STATE": return !has(reqv(r, "stateCode")); case "S_DEALER": return !has(reqv(r, "dealerCode"));
      case "IMEI_NOT_IN_RETAIL_OR_STORE": v = val("uploaded", r, f, now); if (f.stock === "sold" || f.stock === "returned") return true; return v == null ? null : !v;
      case "IMEI_NOT_BELONG_DEALER": if (f.otherRetailer) return false; v = val("dealerOk", r, f, now); return v == null ? null : !v;
      case "S_BADDEALER": v = val("uploaded", r, f, now); if (v === false) return true; v = val("dealerOk", r, f, now); return v == null ? null : !v;
      case "S_IMEI": if (f.exists === false || f.productOk === false || f.permOk === false) return true; return f.exists == null ? null : false;
      case "S_SOLD": if (val("activated", r, f, now) || f.blocked || f.stock === "sold" || f.sold) return true; return f.activated == null && f.blocked == null && f.stock == null && f.sold == null ? null : false;
      case "ACTIVATION_TIME_EXPIRED": if (f.actExpired != null) return f.actExpired; if (!cfg || !(+cfg.actDays >= 0) || cfg.actDays === "" || cfg.actDays == null) return val("activated", r, f, now) ? null : false; v = val("daysAct", r, f, now, "cal"); return v == null ? (val("activated", r, f, now) === false ? false : null) : v > +cfg.actDays;
      case "BUSINESS_NOT_EXIST": case "S_NOTBLOCKED": if (f.blocked === false) return true; v = val("samePartner", r, f, now); if (f.blocked && v === false) return true; return f.blocked == null ? null : false;
      case "BUSINESS_ALREADY_RELEASED": return f.blocked === false && f.released === true ? true : f.blocked == null ? null : false;
      case "BUSINESS_TYPE_ALREADY_EXIST": return f.blocked == null ? null : f.blocked;
    }
    var bad = (CHECKS[id] || {}).bad; if (!bad) return null; var k = Object.keys(bad)[0]; v = k === "modelOk" ? val("modelOk", r, f, now) : f[k]; return v == null ? null : v === bad[k];
  }
  var AUTH = { CHECK_PARAM_MISSING: 1, COMPANY_NAME_IS_NOT_EXISTS: 1, INSUFFICIENT_PERMISSION: 1, S_AUTH: 1, S_MODEL: 1, S_STATE: 1, S_DEALER: 1 };
  function refuse(api, id, param) {   // the answer of one of vivo's own checks
    var A = APIS[api], c = CHECKS[id], m = c.msg.replace("{0}", param || "");
    return A.k === "json" ? { ok: false, code: 30000, errorCode: id, message: m, partner: c.pt.replace("{0}", param || ""), id: id } : { ok: false, code: id === "S_AUTH" ? "-1" : failCode(api), message: m, id: id };
  }
  // the code of a refusal by the old APIs: unblock APIs 2, Flag 1 (its 0 means success), all others 0; st = the code written in a rule
  function failCode(api, st) { var A = APIS[api] || {}; st = st == null ? "" : String(st); return A.z ? (st && st !== "0" ? st : "1") : st || (A.d === "r" ? "2" : "0"); }
  function codeName(api) { return /flag/.test((APIS[api] || {}).res || "") ? "ResponseCode" : "Status"; }
  function okAns(api) { var A = APIS[api]; return A.k === "json" ? { ok: true, code: 200, processStatus: true, message: "" } : { ok: true, code: A.d === "r" || A.z ? "0" : "1", message: "Success" }; }
  function byRule(api, rule) { var A = APIS[api], t = rule.then || {}; return A.k === "json" ? { ok: false, code: 30000, errorCode: t.code || "BUSINESS_RULE_REJECTED", message: t.msg || "", partner: t.pmsg || t.msg || "", id: t.code, rule: rule.id } : { ok: false, code: failCode(api, t.status), message: APIS[api].res === "item" || APIS[api].res === "smd" || APIS[api].res === "act" ? t.msg || "" : "", id: "rule", rule: rule.id }; }
  function sortRules(R) { return (R || []).slice().sort(function (a, b) { return (a.prio || 100) - (b.prio || 100); }); }
  // o: { rules, now, cfg, env, stopUnknown }  → { ok, code, errorCode, message, …, trace, hits, skipped, unsure }
  function run(api, r, f, o) {
    o = o || {}; f = f || {}; var A = APIS[api], now = o.now == null ? nowIst() : o.now, tr = [], hits = [], unsure = [], skipped = {}, i;
    var R = sortRules(o.rules).filter(function (x) { return !x.off; }), M = R.map(function (x) { return match(x, api, r, f, now, o.env); });
    var end = function (a) { if (!a.ok) { R.forEach(function (x, k) { if (M[k].hit && x.then && x.then.do === "message" && (x.then.on || "") === (a.errorCode || a.id)) { a = Object.assign({}, a, { message: x.then.msg || a.message, partner: x.then.pmsg || x.then.msg || a.partner, reworded: x.id }); hits.push(x.id); tr.push({ t: "rule", id: x.id, r: "message" }); } }); } a.trace = tr; a.hits = hits; a.skipped = Object.keys(skipped); a.unsure = unsure; a.matches = M.map(function (m, k) { return { id: R[k].id, hit: m.hit, out: m.out, unknown: m.unknown }; }); return a; };
    var reject = function (at) { for (var k = 0; k < R.length; k++) { var t = R[k].then || {}; if (t.do === "reject" && (t.at || "after") === at) { if (M[k].hit) { hits.push(R[k].id); tr.push({ t: "rule", id: R[k].id, r: "reject" }); return byRule(api, R[k]); } if (M[k].out !== "api") tr.push({ t: "rule", id: R[k].id, r: "miss", why: M[k].out, unknown: M[k].unknown }); } } return null; };
    var chk = function (id) { var x = fails(id, api, r, f, now, o.cfg); if (skipped[id] && x !== false) { tr.push({ t: "check", id: id, r: "skip", by: skipped[id], was: x === null ? "unknown" : "fail" }); return null; } if (x === null) { unsure.push(id); tr.push({ t: "check", id: id, r: "unknown" }); return null; } tr.push({ t: "check", id: id, r: x ? "fail" : "pass" }); return x ? refuse(api, id, typeof x === "string" ? x : "") : null; };
    for (i = 0; i < A.c.length; i++) if (AUTH[A.c[i]]) { var z = chk(A.c[i]); if (z) return end(z); }
    var b = reject("before"); if (b) return end(b);
    for (i = 0; i < R.length; i++) { var t = R[i].then || {}; if (!M[i].hit) { if (t.do !== "reject" && M[i].out !== "api") tr.push({ t: "rule", id: R[i].id, r: "miss", why: M[i].out, unknown: M[i].unknown }); continue; } if (t.do === "skip") { hits.push(R[i].id); (t.checks || []).forEach(function (c) { if (!skipped[c]) skipped[c] = R[i].id; }); tr.push({ t: "rule", id: R[i].id, r: "skip", checks: (t.checks || []).filter(function (c) { return A.c.indexOf(c) >= 0; }) }); } if (t.do === "pass") { hits.push(R[i].id); tr.push({ t: "rule", id: R[i].id, r: "pass" }); var p = okAns(api); p.already = true; return end(p); } }
    for (i = 0; i < A.c.length; i++) if (!AUTH[A.c[i]]) { z = chk(A.c[i]); if (z) return end(z); }
    b = reject("after"); if (b) return end(b);
    tr.push({ t: "do", id: A.d, r: "ok" }); return end(okAns(api));
  }
  // vivo's REAL answer → what it tells about the IMEI: every check before the refused one passed, that one failed, later ones weren't reached
  function infer(api, live) {
    var A = APIS[api], out = {}, good = function (id) { var bad = (CHECKS[id] || {}).bad; if (!bad) return; Object.keys(bad).forEach(function (k) { if (k === "released") return; if (typeof bad[k] === "boolean" && !(k in out)) out[k] = !bad[k]; }); }, at = live && !live.ok ? liveId(api, live) : null, n = at ? A.c.indexOf(at) : A.c.length;
    if (!live || live.net || (!live.ok && n < 0)) return {};
    for (var i = 0; i < n; i++) good(A.c[i]);
    if (at) { var bad = CHECKS[at].bad; if (bad) Object.keys(bad).forEach(function (k) { out[k] = bad[k]; }); if (at === "S_BADDEALER") delete out.uploaded; }
    if (live.ok && A.d !== "r" && A.k === "json") { out.uploaded = A.c.indexOf("IMEI_NOT_IN_RETAIL_OR_STORE") >= 0 ? true : out.uploaded; }
    if (out.sold === false) { out.activated = false; out.blocked = false; } if (out.uploaded == null) delete out.uploaded; return out;
  }
  function liveId(api, a) { if (!a || a.ok) return null; if (APIS[api].k === "json") return a.errorCode && CHECKS[a.errorCode] ? a.errorCode : null; if (String(a.code) === "-1") return "S_AUTH"; if (APIS[api].d === "r") return "S_NOTBLOCKED"; var m = String(a.message || "").toLowerCase().trim(), hit = null; APIS[api].c.forEach(function (id) { var x = CHECKS[id].msg.toLowerCase(); if (x && !hit && (m.indexOf(x) >= 0 || (m.length > 6 && x.indexOf(m) >= 0))) hit = id; }); return hit; }
  // today (vivo's real answer when we have it, else vivo's documented checks) against the new logic, for one IMEI
  function compare(api, r, f, rules, o) {
    o = o || {}; var F = Object.assign({}, o.live ? infer(api, o.live) : {}, pick(f)), base = { now: o.now, cfg: o.cfg, env: o.env };
    var twin = run(api, r, F, base), today = o.live && !o.live.net ? Object.assign({}, o.live, { real: true }) : twin, next = run(api, r, F, Object.assign({}, base, { rules: rules }));
    if (!next.hits.length) { var tr = next.trace; next = Object.assign({}, today, { trace: tr, hits: [], skipped: [], unsure: next.unsure, matches: next.matches, same: true }); }
    var changed = next.ok !== today.ok || (!next.ok && (next.errorCode || next.message) !== (today.errorCode || today.message)) || (next.message || "") !== (today.message || "") && !next.ok;
    return { today: today, next: next, changed: changed, facts: F, clash: clashOf(api, o.live, f) };
  }
  function pick(f) { var o = {}; Object.keys(f || {}).forEach(function (k) { if (f[k] !== "" && f[k] != null) o[k] = f[k]; }); return o; }
  function clashOf(api, live, f) { if (!live || !f) return []; var I = infer(api, live), L = []; Object.keys(I).forEach(function (k) { var v = f[k]; if (k === "uploaded" && v == null && has(f.uploadDate)) v = true; if (v != null && v !== "" && typeof v === "boolean" && v !== I[k] && FMAP[k]) L.push(k); }); return L; }

  // ================= checking a rule =================
  function cleanRule(x, kind, i) {   // whatever came in (AI, screen, file) → a well-formed rule; anything unknown is dropped
    x = x && typeof x === "object" ? x : {}; var A = apisOf(kind), nm = {}; A.forEach(function (a) { nm[norm(a)] = a; }); var S = function (v, n) { return String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n || 200); };
    var alt = function (a) { var k = norm(a); if (nm[k]) return nm[k]; if (kind === "soap") { var p = Object.keys(PAIR).filter(function (j) { return norm(j) === k; })[0]; return p ? PAIR[p] : ""; } var q = Object.keys(PAIR).filter(function (j) { return norm(PAIR[j]) === k; })[0]; return q || ""; };
    var sc = function (s) { s = s && typeof s === "object" ? s : {}; var L = (Array.isArray(s.list) ? s.list : String(s.list || "").split(",")).map(function (v) { return S(v, 80); }).filter(Boolean).slice(0, 60); return { mode: L.length && /^(only|except)$/.test(s.mode) ? s.mode : "all", list: L.length && /^(only|except)$/.test(s.mode) ? L : [] }; };
    var cond = function (c) { c = c && typeof c === "object" ? c : {}; var F = FMAP[c.f]; if (!F) return null; var op = String(c.op || "").trim(), v = c.v; if (F.t === "b") { if (v === "true") v = true; if (v === "false") v = false; return typeof v === "boolean" ? { f: c.f, op: "is", v: v } : null; } if (op === "==") op = "="; if (op === "is") op = F.t === "n" ? "=" : "in"; if (OPS[F.t].indexOf(op) < 0) return null; if (op === "empty" || op === "filled") return { f: c.f, op: op }; if (F.t === "n") { if (v === "" || v == null || isNaN(+v)) return null; var o = { f: c.f, op: op, v: +v }; if (op === "between") { if (c.v2 == null || isNaN(+c.v2)) return null; o.v2 = +c.v2; } return o; } if (F.t === "d") return ms(v) == null ? null : { f: c.f, op: op, v: S(v, 20) }; var L = (Array.isArray(v) ? v : String(v == null ? "" : v).split(",")).map(function (y) { return S(y, 80); }).filter(Boolean).slice(0, 60); if (F.t === "e") L = L.filter(function (y) { return F.o.some(function (z) { return z[0] === y; }); }); return L.length ? { f: c.f, op: op, v: L } : null; };
    var W = x.when; if (W && !Array.isArray(W) && W.any) W = W.any; W = (Array.isArray(W) ? W : []).map(function (g) { return (Array.isArray(g) ? g : g && g.all ? g.all : [g]).map(cond).filter(Boolean).slice(0, 8); }).filter(function (g) { return g.length; }).slice(0, 6);
    var t = x.then && typeof x.then === "object" ? x.then : {}, d = /^(skip|reject|pass|message)$/.test(t.do) ? t.do : "", T = { do: d };
    if (d === "skip") T.checks = (Array.isArray(t.checks) ? t.checks : []).map(function (c) { return String(c || "").trim(); }).filter(function (c, k, L) { return CHECKS[c] && !AUTH[c] && (kind === "soap") === (c.slice(0, 2) === "S_") && L.indexOf(c) === k; });
    if (d === "reject") { T.at = t.at === "before" ? "before" : "after"; T.msg = S(t.msg, 300); if (kind === "json") { T.code = S(t.code, 80).toUpperCase().replace(/[^A-Z0-9_]/g, "_").replace(/^_+|_+$/g, ""); T.pmsg = S(t.pmsg, 300); } else T.status = /^-?\d$/.test(String(t.status)) ? String(t.status) : ""; }
    if (d === "message") { T.on = S(t.on, 80); T.msg = S(t.msg, 300); T.pmsg = S(t.pmsg, 300); }
    var o = { id: S(x.id, 12) || "R" + ((i || 0) + 1), name: S(x.name, 120), apis: (Array.isArray(x.apis) ? x.apis : []).map(alt).filter(function (a, k, L) { return a && L.indexOf(a) === k; }), partners: sc(x.partners), states: sc(x.states), models: sc(x.models), from: ms(x.from) == null ? "" : S(x.from, 19), to: ms(x.to) == null ? "" : S(x.to, 19), when: W, then: T, days: x.days === "h24" ? "h24" : "cal", unknown: x.unknown === "apply" ? "apply" : "ignore", old: x.old === "new" ? "new" : "all", prio: +x.prio > 0 ? Math.min(999, Math.round(+x.prio)) : 100 };
    if (x.off === true || x.off === 1 || x.off === "true") o.off = true; if (x.ans && typeof x.ans === "object") { o.ans = {}; Object.keys(x.ans).slice(0, 20).forEach(function (k) { o.ans[S(k, 20)] = S(Array.isArray(x.ans[k]) ? x.ans[k].join(",") : x.ans[k], 200); }); }
    return o;
  }
  function problems(rule, kind) {   // what is missing before the rule can be used
    var P = [], add = function (c, en, zh) { P.push({ c: c, en: en, zh: zh }); };
    if (!rule.apis.length) add("apis", "Choose at least one API", "请选择至少一个接口"); if (!rule.then.do) add("then", "Choose what should happen", "请选择处理动作");
    if (rule.then.do !== "message" && !rule.when.length) add("when", "Add at least one condition — otherwise the rule applies to every request", "请添加至少一个条件，否则规则对所有请求生效");
    if (rule.then.do === "skip" && !rule.then.checks.length) add("checks", "Choose which of vivo's checks to skip", "请选择需要跳过的校验");
    if (rule.then.do === "skip" && rule.apis.length && rule.then.checks.length) rule.apis.forEach(function (a) { if (!rule.then.checks.some(function (c) { return APIS[a].c.indexOf(c) >= 0; })) add("checks", a + " doesn't have any of the chosen checks — nothing would change there", a + " 没有所选校验，规则不会产生效果"); });
    if (rule.then.do === "reject" && kind === "json" && !rule.then.code) add("code", "Give the errorCode the partner should get", "请填写返回给合作方的 errorCode");
    if (rule.then.do === "reject" && !rule.then.msg && !(kind === "soap" && rule.apis.length && rule.apis.every(function (a) { return APIS[a].d === "r" || /^flag/.test(APIS[a].res); }))) add("msg", "Write the error message", "请填写错误信息");
    if (rule.then.do === "message" && !rule.then.on) add("on", "Choose which error gets the new text", "请选择需要修改文案的错误"); if (rule.then.do === "message" && !rule.then.msg) add("msg", "Write the new message", "请填写新的文案");
    if (rule.from && rule.to && ms(rule.to) < ms(rule.from)) add("to", "The end date is before the start date", "结束日期早于开始日期");
    rule.when.forEach(function (g) { for (var i = 0; i < g.length; i++) for (var j = i + 1; j < g.length; j++) if (g[i].f === g[j].f && FMAP[g[i].f].t === "b" && g[i].v !== g[j].v) add("when", "Two conditions contradict each other: " + FMAP[g[i].f].en, "条件相互矛盾：" + FMAP[g[i].f].zh); });
    return P;
  }
  // the questions that cause misunderstandings later — asked before the document is written, and printed in it with the answers
  var up1 = function (s) { return s ? s[0].toUpperCase() + s.slice(1) : s; };
  function questions(rule, kind) {
    var Q = [], t = rule.then || {}, ans = rule.ans || {}, conds = [].concat.apply([], rule.when), dn = conds.filter(function (c) { return /^days/.test(c.f) && /^[<>]=?$/.test(c.op); }), rel = rule.apis.some(function (a) { return APIS[a].d === "r"; }), n;
    var q = function (id, en, zh, opts, cur) { Q.push({ id: id, en: en, zh: zh, o: opts, v: cur, done: id in ans }); };
    if (dn.length) {
      n = dn[0]; var up = n.op[0] === ">", N = n.v, w = FMAP[n.f], incl = n.op === ">" || n.op === "<";
      q("days", "How are the " + N + " days counted?", N + " 天如何计算？", [["cal", "Calendar days, date to date (India time)", "按自然日计算（印度时间，日期差）"], ["h24", "Exact 24-hour periods from the time itself", "按精确 24 小时计算"]], rule.days);
      q("edge", "Is day " + N + " itself still " + (up ? "allowed" : "inside the limit") + "?", "第 " + N + " 天当天是否" + (up ? "仍允许" : "计入范围内") + "？", [["in", up ? "Yes — it changes from day " + (N + 1) : "No — only before day " + N, up ? "是，从第 " + (N + 1) + " 天起生效" : "否，仅第 " + N + " 天之前"], ["out", up ? "No — it changes on day " + N + " itself" : "Yes — day " + N + " is included", up ? "否，第 " + N + " 天当天即生效" : "是，包含第 " + N + " 天"]], up ? (incl ? "in" : "out") : (incl ? "in" : "out"));
    }
    if (conds.some(function (c) { return /^(days|actDate|uploadDate|blockDate|activated|uploaded)/.test(c.f) && c.op !== "empty"; })) {
      var c0 = conds.filter(function (c) { return /^(days|actDate|uploadDate|blockDate|activated|uploaded)/.test(c.f); })[0], nmE = /Act|act/.test(c0.f) ? ["activation time", "激活时间"] : /pload/.test(c0.f) ? ["sales upload data", "销售上传数据"] : ["block time", "锁定时间"];
      q("unknown", "If vivo's system can't give the " + nmE[0] + " at that moment (time-out, no data)?", "若系统当时取不到" + nmE[1] + "（超时或无数据）？", [["ignore", "Keep today's logic (this rule doesn't apply)", "沿用现有逻辑（本规则不生效）"], ["apply", "Apply this rule anyway", "仍按本规则处理"]], rule.unknown);
    }
    if (t.do === "reject") q("at", "If the IMEI also fails one of vivo's present checks, which error does the partner see?", "若 IMEI 同时不满足现有校验，返回哪个错误？", [["after", "vivo's present error first (new check runs last)", "优先返回现有错误（新校验放在最后）"], ["before", "The new error first (new check runs before the others)", "优先返回新错误（新校验放在最前）"]], t.at);
    if (t.do === "skip" && kind === "json" && (t.checks || []).indexOf("IMEI_NOT_IN_RETAIL_OR_STORE") >= 0) q("dealer", "Without a sales upload vivo has no store for the IMEI. What about the dealerCode checks?", "未做销售上传时系统无法得知 IMEI 所在门店，dealerCode 校验如何处理？", [["skip", "Skip them for these IMEIs", "对此类 IMEI 跳过"], ["keep", "Keep them (dealerCode must still match)", "保留（dealerCode 仍需匹配）"]], (t.checks || []).indexOf("IMEI_NOT_BELONG_DEALER") >= 0 ? "skip" : "keep");
    if (t.do === "skip") q("rest", "All other checks of vivo (blacklist, permission, activation, already blocked …) stay as they are?", "其他现有校验（黑名单、权限、激活、重复办理等）是否保持不变？", [["yes", "Yes — only the chosen checks are skipped", "是，仅跳过所选校验"], ["no", "No — these IMEIs should pass every check", "否，此类 IMEI 跳过所有业务校验"]], (t.checks || []).length > 6 ? "no" : "yes");
    if (rel && t.do === "reject") q("old", "IMEIs blocked BEFORE the go-live date: does the new rule apply to them too?", "上线日期之前已锁定的 IMEI 是否也适用新规则？", [["all", "Yes, to all IMEIs", "是，适用于所有 IMEI"], ["new", "No, only to blocks made on / after the go-live date", "否，仅适用于上线后锁定的 IMEI"]], rule.old);
    q("who", "For which partners?", "适用于哪些合作方？", [["all", "Every partner", "所有合作方"], rule.partners.mode === "all" ? ["some", "Only some / all except some", "仅部分 / 排除部分"] : ["some", up1(scopeText(rule.partners, "en", ["partners", "合作方"])), scopeText(rule.partners, "zh", ["partners", "合作方"])]], rule.partners.mode === "all" ? "all" : "some");
    return Q;
  }
  function answer(rule, kind, id, v) {   // an answer changes the rule itself, so document, code and tests always follow it
    var r = clone(rule); r.ans = r.ans || {}; r.ans[id] = v; var t = r.then;
    if (id === "days") r.days = v; if (id === "unknown") r.unknown = v; if (id === "at") t.at = v; if (id === "old") r.old = v;
    if (id === "edge") r.when.forEach(function (g) { g.forEach(function (c) { if (/^days/.test(c.f) && /^[<>]=?$/.test(c.op)) c.op = c.op[0] + ((v === "in") ? "" : "="); }); });
    if (id === "dealer") { var D = ["IMEI_NOT_BELONG_DEALER", "CHOOSE_STORE_RETAILER_DIFFERENT_IMEI_RETAILER"]; t.checks = (t.checks || []).filter(function (c) { return D.indexOf(c) < 0; }); if (v === "skip") t.checks = D.concat(t.checks); }
    if (id === "rest" && v === "no") { var all = []; r.apis.forEach(function (a) { APIS[a].c.forEach(function (c) { if (!AUTH[c] && all.indexOf(c) < 0) all.push(c); }); }); t.checks = all; }
    if (id === "rest" && v === "yes" && (t.checks || []).length > 6) t.checks = kind === "json" ? DLR.slice() : ["S_BADDEALER"];
    if (id === "who" && v === "all") r.partners = { mode: "all", list: [] }; return r;
  }

  // ================= in words (English / Chinese) =================
  var L2 = function (lang, en, zh) { return lang === "zh" ? zh : en; };
  function listT(L, lang) { return L.join(L2(lang, ", ", "、")); }
  // how a fact is called inside a sentence
  var SUBJ = { model: "the model of the IMEI", price: "the price of the model", uploadDate: "the sales upload time", stock: "the stock location of the IMEI", dealer: "the store / retailer holding the IMEI", state: "the state company of the IMEI", actDate: "the activation time", blockedBy: "the partner that blocked the IMEI", blockDate: "the block (validation) time", other: "the other business on the IMEI", "r.companyName": "companyName in the request", "r.modelName": "modelName in the request", "r.dealerCode": "dealerCode in the request", "r.scheme": "scheme in the request", "r.financeAmount": "financeAmount in the request", finPct: "financeAmount in % of the model price", "r.oldPhoneBrand": "oldPhoneBrand in the request", hour: "the hour of the request (0–23, India time)", today: "the number of requests for this IMEI today (same partner, same API)" };
  var zhs = function (t) { return t.replace(/([\u4e00-\u9fff）]) +(?=[\u4e00-\u9fff（])/g, "$1").replace(/([A-Za-z0-9%])(?=[\u4e00-\u9fff])/g, "$1 ").replace(/([\u4e00-\u9fff])(?=[A-Za-z0-9])/g, "$1 "); };
  function condText(c, lang, daysMode) { var t = condText0(c, lang, daysMode); return lang === "zh" ? zhs(t) : t; }
  function condText0(c, lang, daysMode) {
    var F = FMAP[c.f], Z = lang === "zh"; if (!F) return ""; if (F.t === "b") return (c.v ? F.y : F.n)[Z ? 1 : 0]; var nm = Z ? (c.f === "hour" ? "请求时间（印度时间，0–23 时）" : F.zh) : SUBJ[c.f] || F.en, u = F.u ? F.u[Z ? 1 : 0] : "", op = (OPT[c.op] || [c.op, c.op])[Z ? 1 : 0];
    if (c.op === "empty") return nm + (Z ? "为空/未知" : " is empty / not known"); if (c.op === "filled") return nm + (Z ? "不为空" : " is filled");
    if (F.t === "n") {
      if (/^days/.test(c.f)) {
        var what = { daysAct: ["the phone was activated", "激活", "activation"], daysBlock: ["the IMEI was blocked", "锁定", "the block"], daysUpload: ["the sales upload was done", "销售上传", "the sales upload"] }[c.f], k = Z ? (daysMode === "h24" ? "（按 24 小时）" : "（自然日）") : daysMode === "h24" ? " (24-hour periods)" : " (calendar days)";
        if (c.op === "between") return Z ? what[1] + "后 " + c.v + "–" + c.v2 + " 天" + k : what[0] + " " + c.v + "–" + c.v2 + " days ago" + k; if (c.op === "!=" && !Z) return "the days since " + what[2] + " are not " + c.v + k;
        return Z ? what[1] + "后的天数 " + ({ ">": "> ", ">=": "≥ ", "<": "< ", "<=": "≤ ", "=": "= ", "!=": "≠ " }[c.op]) + c.v + k : what[0] + " " + op + " " + c.v + " day" + (+c.v === 1 ? "" : "s") + " ago" + k;
      }
      var num = function (v) { return u === "₹" ? "₹" + (+v).toLocaleString("en-IN") : c.f === "finPct" ? v + "%" : c.f === "hour" ? String(v) : c.f === "today" ? v + (Z ? " 次" : "") : v + (u ? " " + u : ""); }; if (Z && c.f === "price" || Z && c.f === "r.financeAmount") u = "卢比";
      if (c.op === "between") return Z ? nm + "介于 " + num(c.v) + " 与 " + num(c.v2) + " 之间" : nm + " is between " + num(c.v) + " and " + num(c.v2); return Z ? nm + op + " " + num(c.v) : nm + " is " + op + " " + num(c.v);
    }
    if (F.t === "d") return nm + " " + op + " " + c.v; var L = (Array.isArray(c.v) ? c.v : [c.v]).map(function (v) { if (F.t !== "e") return v; var z = F.o.filter(function (y) { return y[0] === v; })[0]; return z ? z[Z ? 2 : 1] : v; });
    return nm + " " + op + " " + (L.length > 1 ? L.slice(0, -1).join(Z ? "、" : ", ") + (Z ? "或" : " or ") + L[L.length - 1] : L[0]);
  }
  function whenText(rule, lang) { if (!rule.when.length) return L2(lang, "always", "所有请求"); return rule.when.map(function (g) { var x = g.map(function (c) { return condText(c, lang, rule.days); }).join(L2(lang, " AND ", " 且 ")); return rule.when.length > 1 && g.length > 1 ? L2(lang, "(", "（") + x + L2(lang, ")", "）") : x; }).join(L2(lang, " OR ", " 或 ")); }
  function scopeText(s, lang, what) { return !s || s.mode === "all" || !s.list.length ? "" : s.mode === "only" ? L2(lang, "only " + what[0] + " ", "仅" + what[1] + "：") + listT(s.list, lang) : L2(lang, "all " + what[0] + " except ", "除以下" + what[1] + "外：") + listT(s.list, lang); }
  function whoText(rule, lang) { var L = [scopeText(rule.partners, lang, ["partners", "合作方"]) || L2(lang, "every partner", "所有合作方"), scopeText(rule.states, lang, ["state companies", "州公司"]), scopeText(rule.models, lang, ["models", "机型"])].filter(Boolean); if (rule.from) L.push(L2(lang, "from " + rule.from, "自 " + rule.from + " 起")); if (rule.to) L.push(L2(lang, "until " + rule.to, "至 " + rule.to)); if (rule.old === "new") L.push(L2(lang, "only IMEIs blocked on / after the go-live date", "仅限上线后锁定的 IMEI")); return L.join(L2(lang, " · ", "；")); }
  function checkText(id, lang) { var c = CHECKS[id]; return c ? c[lang === "zh" ? "zh" : "en"] : id; }
  function checkName(id, kind) { return kind === "soap" || id.slice(0, 2) === "S_" ? "“" + (CHECKS[id].msg || "ResponseCode 2") + "”" : id; }
  // what is different between two lists of rules, point by point → [{ id, k: new|gone|chg, what: [en, zh], was: [en, zh], now: [en, zh] }]
  function rulesDiff(A, B, kind) {
    var lg = ["en", "zh"], on = function (X) { return (X || []).filter(function (r) { return !r.off; }); }, both = function (f) { return lg.map(function (l) { return f(l) || "—"; }); }, out = [], P = [
      [["API", "接口"], function (r, l) { return r.apis.join(l === "zh" ? "、" : ", "); }], [["When", "条件"], function (r, l) { return whenText(r, l); }], [["Then", "处理"], function (r, l) { return thenText(r, kind, l); }], [["Applies to", "适用范围"], function (r, l) { return whoText(r, l); }],
      [["Text for the partner's screen", "合作方展示文案"], function (r) { return r.then.pmsg || ""; }], [["If the data isn't available", "数据缺失时"], function (r, l) { return r.unknown === "apply" ? L2(l, "the rule applies", "按本规则处理") : L2(l, "today's logic runs", "沿用现有逻辑"); }]];
    A = on(A); B = on(B);
    A.forEach(function (a) { var b = B.filter(function (z) { return z.id === a.id; })[0]; if (!b) return out.push({ id: a.id, k: "gone", what: ["Rule removed", "删除规则"], was: both(function (l) { return say(a, kind, l); }), now: ["—", "—"] }); P.forEach(function (p) { if (p[1](a, "en") !== p[1](b, "en")) out.push({ id: a.id, k: "chg", what: p[0], was: both(function (l) { return p[1](a, l); }), now: both(function (l) { return p[1](b, l); }) }); }); });
    B.forEach(function (b) { if (!A.some(function (z) { return z.id === b.id; })) out.push({ id: b.id, k: "new", what: ["New rule", "新增规则"], was: ["—", "—"], now: both(function (l) { return say(b, kind, l); }) }); }); return out;
  }
  // two readings of the same text (AI and built-in reader): the situations in which they answer differently
  function differ(A, B, kind, cfg) {
    var out = [], seen = {}, on = function (X) { return (X || []).filter(function (r) { return !r.off && !problems(r, kind).length; }); }; A = on(A); B = on(B);
    [A, B].forEach(function (src) { cases({ kind: kind, cfg: cfg || {}, rules: src }, { max: 60 }).forEach(function (c) { var o = { now: ms(c.now), cfg: cfg || {} }, a = slim(run(c.api, c.req, c.facts, Object.assign({ rules: A }, o))), b = slim(run(c.api, c.req, c.facts, Object.assign({ rules: B }, o))), k = c.api + JSON.stringify([c.facts, c.req, c.now]); if (!!a.ok === !!b.ok || seen[k]) return; seen[k] = 1; out.push({ c: c, a: a, b: b }); }); }); return out;
  }
  // a title / name that still carries a number of the old rule (7 days → now 10 days)
  function stale(t, was, now) { var has = function (s, n) { return new RegExp("(^|\\D)" + n + "(\\D|$)").test(s); }; return (String(t || "").match(/\d+/g) || []).some(function (n) { return has(was, n) && !has(now, n); }); }
  // short names without AI: "Allow when the sales upload is not done"
  function ruleName(rule, lang) {
    var Z = lang === "zh", w = whenText(rule, Z ? "zh" : "en").replace(Z ? /（[^（）]*）/g : / ?\([^()]*\)/g, "").replace(/ {2,}/g, " ").trim(), t = rule.then || {}, on = /^S_/.test(t.on) && CHECKS[t.on] ? "“" + (CHECKS[t.on].msg || CHECKS[t.on].en) + "”" : t.on, sp = Z && /[\w)]$/.test(w) ? " " : "";
    if (t.do === "message") return Z ? "修改 " + (on || "错误") + " 的文案" : "New text for " + (on || "an error");
    return Z ? w + sp + ({ skip: "时允许通过", reject: "时拒绝", pass: "时直接返回成功" }[t.do] || "") : ({ skip: "Allow when ", reject: "Refuse when ", pass: "Answer success when " }[t.do] || "When ") + w;
  }
  function setTitle(rules, lang) { var L1 = rules.filter(function (r) { return !r.off; }).map(function (r) { return ruleName(r, lang); }), s = L1.map(function (t, i) { return i && lang !== "zh" ? t[0].toLowerCase() + t.slice(1) : t; }).join(lang === "zh" ? "；" : "; "); return s.length > 170 ? s.slice(0, 167).replace(/\s+\S*$/, "") + "…" : s; }
  function soapFail(rule, lang) {   // old APIs: Status + Message, or only a ResponseCode (Flag / unblock APIs have no message field)
    var t = rule.then || {}, A = rule.apis.map(function (a) { return APIS[a]; }), only = A.length && A.every(function (a) { return /flag/.test(a.res); }), zs = rule.apis.filter(function (a) { return APIS[a].z; }), ot = rule.apis.filter(function (a) { return !APIS[a].z; }), st = failCode(ot[0] || zs[0], t.status), Z = lang === "zh", mix = zs.length && ot.length ? (Z ? "；" + zs.join("、") + " 返回 ResponseCode " : "; " + zs.join(", ") + ": ResponseCode ") + failCode(zs[0], t.status) : "";
    return only ? "ResponseCode " + st + (t.msg ? (Z ? "（接口无 Message 字段，日志原因：“" : " (no message field in this API; reason for the log: “") + t.msg + (Z ? "”）" : "”)") : "") + mix : "Status " + st + (t.msg ? " · “" + t.msg + "”" : "") + mix;
  }
  function thenText(rule, kind, lang) {
    var t = rule.then || {}, Z = lang === "zh";
    if (t.do === "skip") return Z ? "跳过以下现有校验：" + t.checks.map(function (c) { return checkName(c, kind) + "（" + checkText(c, "zh") + "）"; }).join("、") + "；其他校验保持不变" : "skip " + (t.checks.length > 1 ? "these present checks" : "this present check") + ": " + t.checks.map(function (c) { return checkName(c, kind); }).join(", ") + " — every other check stays";
    if (t.do === "reject") { var a = kind === "json" ? "code 30000 · errorCode " + t.code + (t.msg ? " · “" + t.msg + "”" : "") : soapFail(rule, lang); return Z ? "拒绝请求：" + a + (t.at === "before" ? "（在现有业务校验之前判断）" : "（现有校验全部通过后判断）") : "refuse the request: " + a + (t.at === "before" ? " (checked before vivo's business checks)" : " (checked after vivo's present checks passed)"); }
    if (t.do === "pass") return Z ? "直接返回成功，不重复办理（幂等）" : "return success without doing anything again (idempotent)";
    if (t.do === "message") return Z ? "错误 " + checkName(t.on, kind) + " 的文案改为：“" + t.msg + "”" : "change the text of " + (CHECKS[t.on] ? checkName(t.on, kind) : t.on) + " to “" + t.msg + "”"; return "";
  }
  function say(rule, kind, lang) {
    var A = rule.apis.map(function (a) { return a; }).join(lang === "zh" ? "、" : " / ") || "—", who = whoText(rule, lang);
    return lang === "zh" ? "【" + rule.id + "】当合作方调用 " + A + "，且" + whenText(rule, "zh") + "时：" + thenText(rule, kind, "zh") + "。适用范围：" + who + "。" : "When a partner calls " + A + " and " + whenText(rule, "en") + ": " + thenText(rule, kind, "en") + ". Applies to: " + who + ".";
  }

  // ================= test cases: written by the engine, both sides of every limit =================
  function goodFacts(api) { var A = APIS[api], f = { exists: true, modelOk: true, productOk: true, permOk: true, productCfg: true, permCfg: true, companyOk: true, apiOk: true, uploaded: true, dealerOk: true, blacklisted: false, activated: false, actAbnormal: false, blocked: A.d === "r", released: false, processing: false, mutex: false, procOk: true, stateOk: true, modelKnown: true, otherRetailer: false }; if (A.d === "r") { f.samePartner = true; } return f; }
  function goodReq(api, rule) { var o = { companyName: "Benow", imei: "861234567890127", modelName: "vivo V60 (8+256G)", scheme: "6M-0%", financeAmount: "25999", dealerCode: "DLR00143120", oldPhoneBrand: "vivo", oldPhoneModel: "Y20", plan: "1Y", isRocketIdAuthenticated: true, strUID: "Benow", userID: "Benow", strIMEINo: "861234567890127", IMEINo: "861234567890127", stateCode: "INHP01", statecode: "INHP01", dealercode: "KLD000031", planValue: "999", transDateTime: "2026-12-24", Status: "2" }, r = {}; if (APIS[api].k === "soap") o.dealerCode = "KLD000031"; APIS[api].f.forEach(function (k) { r[k] = /passw|strPwd/i.test(k) ? "********" : o[k] == null ? "" : o[k]; }); if (rule && rule.partners.mode === "only") { var k = "companyName" in r ? "companyName" : "strUID" in r ? "strUID" : "userID"; r[k] = rule.partners.list[0]; } if (rule && rule.models.mode === "only" && "modelName" in r) r.modelName = rule.models.list[0]; return r; }
  function setTo(c, yes, rule, now, F, r) {   // change facts / request so that condition c is met (yes) or not (no) → words for the title
    var D = FMAP[c.f], v, o; if (D.t === "b") { v = yes ? c.v : !c.v; if (c.f === "uploaded") { F.uploaded = v; delete F.stock; if (!v) delete F.dealerOk; } else if (c.f === "activated") { F.activated = v; if (v && !F.actDate) F.actDate = dt(now - 2 * DAY); if (!v) delete F.actDate; } else if (c.f === "samePartner") { F.blocked = true; F.samePartner = v; } else F[c.f] = v; return; }
    if (D.t === "n") { var n = c.v, e = /^(>=|<=|=)$/.test(c.op); v = c.op === ">" ? (yes ? n + 1 : n) : c.op === ">=" ? (yes ? n : n - 1) : c.op === "<" ? (yes ? n - 1 : n) : c.op === "<=" ? (yes ? n : n + 1) : c.op === "=" ? (yes ? n : n + 1) : c.op === "!=" ? (yes ? n + 1 : n) : yes ? n : c.v2 + 1; setNum(c.f, v, now, F, r); return; }
    if (D.t === "d") { v = ms(c.v); F[c.f] = c.op === "empty" ? (yes ? "" : dt(now - DAY)) : c.op === "filled" ? (yes ? dt(now - DAY) : "") : dt((c.op === "after") === yes ? v + DAY : v - DAY); return; }
    var L = Array.isArray(c.v) ? c.v : [c.v || ""], x = c.op === "empty" ? (yes ? "" : "X") : c.op === "filled" ? (yes ? "X" : "") : (c.op === "notin") === yes ? "OTHER" : L[0]; if (D.t === "e" && x === "OTHER") { o = D.o.filter(function (y) { return L.indexOf(y[0]) < 0; })[0]; x = o ? o[0] : ""; } if (c.f.slice(0, 2) === "r.") { var k = c.f.slice(2), rk = k in r ? k : { companyName: "strUID" in r ? "strUID" : "userID", dealerCode: "dealercode" }[k] || k; r[rk] = x; } else F[c.f] = x;
  }
  function setNum(id, v, now, F, r) { if (id === "daysAct") { F.activated = true; F.actDate = dt(now - v * DAY); delete F.daysAct; } else if (id === "daysBlock") { F.blockDate = dt(now - v * DAY); delete F.daysBlock; } else if (id === "daysUpload") { F.uploaded = true; F.uploadDate = dt(now - v * DAY); delete F.daysUpload; } else if (id === "finPct") { F.price = 20000; r.financeAmount = String(Math.round(200 * v)); } else if (id.slice(0, 2) === "r.") r[id.slice(2)] = String(v); else if (id !== "hour") F[id] = v; }
  function hourAt(now, c, yes) { var h = c.op === "between" ? (yes ? c.v : (c.v2 + 1) % 24) : c.op === ">" ? (yes ? c.v + 1 : c.v) : c.op === ">=" ? (yes ? c.v : c.v - 1) : c.op === "<" ? (yes ? c.v - 1 : c.v) : c.op === "<=" ? (yes ? c.v : c.v + 1) : yes ? c.v : c.v + 1; return Math.floor(now / DAY) * DAY + ((h + 24) % 24) * 3600000 + 600000; }
  function cases(set, opt) {
    opt = opt || {}; var kind = set.kind, R = set.rules.filter(function (r) { return !r.off && !problems(r, kind).length; }), out = [], seen = {}, base = ms(opt.now) == null ? Math.floor(nowIst() / DAY) * DAY + 11 * 3600000 : ms(opt.now), cfg = set.cfg || {};
    var add = function (rule, api, en, zh, mut, tag) {
      var F = goodFacts(api), r = goodReq(api, rule), now = base, a = ms(rule.from); if (a != null && now < a) now = a + 11 * 3600000; if (rule.states.mode === "only") F.state = rule.states.list[0]; if (rule.models.mode === "only") F.model = rule.models.list[0];
      var ctx = { F: F, r: r, now: now }; (rule.when[0] || []).forEach(function (c) { if (c.f === "hour") ctx.now = hourAt(ctx.now, c, true); }); (rule.when[0] || []).forEach(function (c) { setTo(c, true, rule, ctx.now, F, r); }); if (rule.old === "new" && !F.blockDate) F.blockDate = dt(ctx.now - DAY > (a || 0) ? ctx.now - DAY : a || ctx.now); if (mut) mut(ctx);
      var o = { now: ctx.now, cfg: cfg }, t = run(api, ctx.r, F, o), x = run(api, ctx.r, F, Object.assign({ rules: R }, o)), key = api + "|" + JSON.stringify(F) + "|" + JSON.stringify(ctx.r) + "|" + ctx.now; if (seen[key]) return; seen[key] = 1;
      out.push({ id: "TC-" + ("0" + (out.length + 1)).slice(-2), rule: rule.id, api: api, en: en, zh: zh, tag: tag || "", facts: F, req: ctx.r, now: dt(ctx.now), today: slim(t), next: slim(x), changed: diff(t, x), hooks: hooks(R, api, ctx.r, F, ctx.now), rf: [].concat.apply([], rule.when).map(function (c) { return c.f; }).filter(function (f, i, L) { return L.indexOf(f) === i && /^(r\.|finPct|hour)/.test(f) && f !== "r.companyName"; }), h24: rule.days === "h24" ? 1 : 0 });
    };
    R.forEach(function (rule) {
      rule.apis.forEach(function (api, ai) {
        var A = APIS[api]; add(rule, api, rule.id + " applies: " + whenText(rule, "en"), rule.id + " 生效：" + whenText(rule, "zh"), null, "main"); if (ai > 1) return;
        (rule.when[0] || []).forEach(function (c, ci) {
          var D = FMAP[c.f];
          if (D.t === "n" && c.f !== "hour") { [-1, 0, 1].forEach(function (k) { var v = +c.v + k; if (v < 0) return; add(rule, api, D.en + " = " + v + (D.u ? " " + D.u[0] : ""), D.zh + " = " + v, function (x) { setNum(c.f, v, x.now, x.F, x.r); }, "limit"); }); if (c.op === "between") [-1, 0, 1].forEach(function (k) { var v = +c.v2 + k; add(rule, api, D.en + " = " + v, D.zh + " = " + v, function (x) { setNum(c.f, v, x.now, x.F, x.r); }, "limit"); }); }
          else add(rule, api, "Condition not met: " + (D.t === "b" ? (c.v ? D.n : D.y)[0] : "not (" + condText(c, "en", rule.days) + ")"), "条件不满足：" + (D.t === "b" ? (c.v ? D.n : D.y)[1] : "非（" + condText(c, "zh", rule.days) + "）"), function (x) { if (c.f === "hour") x.now = hourAt(x.now, c, false); setTo(c, false, rule, x.now, x.F, x.r); }, "not");
          if (rule.days === "h24" && /^days/.test(c.f)) { add(rule, api, D.en + ": 1 minute before " + c.v + " × 24 h", D.zh + "：距 " + c.v + "×24 小时还差 1 分钟", function (x) { x.F[{ daysAct: "actDate", daysBlock: "blockDate", daysUpload: "uploadDate" }[c.f]] = dt(x.now - c.v * DAY + 60000); }, "limit"); add(rule, api, D.en + ": 1 minute after " + c.v + " × 24 h", D.zh + "：超过 " + c.v + "×24 小时 1 分钟", function (x) { x.F[{ daysAct: "actDate", daysBlock: "blockDate", daysUpload: "uploadDate" }[c.f]] = dt(x.now - c.v * DAY - 60000); }, "limit"); }
          if (/^days/.test(c.f) && ci === 0) add(rule, api, (/Act/.test(c.f) ? "Not activated" : "No date available"), /Act/.test(c.f) ? "未激活" : "无日期", function (x) { delete x.F[{ daysAct: "actDate", daysBlock: "blockDate", daysUpload: "uploadDate" }[c.f]]; if (c.f === "daysAct") x.F.activated = false; if (c.f === "daysUpload") { x.F.uploaded = false; delete x.F.dealerOk; } }, "not");
        });
        rule.when.slice(1).forEach(function (g, gi) { add(rule, api, "Other condition: " + g.map(function (c) { return condText(c, "en", rule.days); }).join(" AND "), "其他条件：" + g.map(function (c) { return condText(c, "zh", rule.days); }).join(" 且 "), function (x) { var F2 = goodFacts(api); Object.keys(x.F).forEach(function (k) { delete x.F[k]; }); Object.assign(x.F, F2); g.forEach(function (c) { if (c.f === "hour") x.now = hourAt(x.now, c, true); setTo(c, true, rule, x.now, x.F, x.r); }); }, "main"); });
        // the rule is met AND one of vivo's other checks fails: that check must still answer
        var kp = rule.then.do === "skip" ? A.c.filter(function (c) { return !AUTH[c] && rule.then.checks.indexOf(c) < 0 && CHECKS[c].bad && !/^(EMI_PRODUCT_NOT_EXIST|AGENCY_PERMISSION_NOT_EXIST|BUSINESS_PROCESS_CODE_INVALID|BUSINESS_IS_PROCESSING|ACTIVATION_TIME_ERROR)$/.test(c); }) : A.c.filter(function (c) { return !AUTH[c] && CHECKS[c].bad; });
        var pref = ["IMEI_IN_BLACK_LIST", "BUSINESS_TYPE_ALREADY_EXIST", "BUSINESS_NOT_EXIST", "IMEI_MODEL_NOT_MATCH_MODEL", "S_SOLD", "S_MISMATCH", "S_NOTBLOCKED"]; kp = pref.filter(function (c) { return kp.indexOf(c) >= 0; }).slice(0, ai ? 1 : 2);
        kp.forEach(function (c) { var bad = CHECKS[c].bad; if ((rule.when[0] || []).some(function (z) { return z.f in bad; })) return; add(rule, api, rule.id + " is met, but also: " + CHECKS[c].en, rule.id + " 条件满足，但同时：" + CHECKS[c].zh, function (x) { Object.assign(x.F, bad); if (c === "S_SOLD") { x.F.blocked = true; delete x.F.sold; } }, "other"); });
        if (!ai && rule.partners.mode !== "all") add(rule, api, "Partner outside the rule", "不在适用范围内的合作方", function (x) { var k = "companyName" in x.r ? "companyName" : "strUID" in x.r ? "strUID" : "userID"; x.r[k] = rule.partners.mode === "only" ? "OtherPartner" : rule.partners.list[0]; }, "scope");
        if (!ai && rule.from) add(rule, api, "Before the go-live date", "上线日期之前", function (x) { var d = ms(rule.from) - 3600000, sh = d - x.now; ["actDate", "blockDate", "uploadDate"].forEach(function (k) { if (x.F[k]) x.F[k] = dt(ms(x.F[k]) + sh); }); x.now = d; }, "scope");
        if (!ai && rule.old === "new" && rule.from) add(rule, api, "IMEI blocked before the go-live date", "上线日期之前锁定的 IMEI", function (x) { x.F.blockDate = dt(ms(rule.from) - DAY); }, "scope");
      });
      var A2 = apisOf(kind).filter(function (a) { return rule.apis.indexOf(a) < 0 && APIS[a].biz === (APIS[rule.apis[0]] || {}).biz; })[0]; if (A2) add(rule, A2, "Another API (" + A2 + ") — not part of " + rule.id, "其他接口（" + A2 + "）不受 " + rule.id + " 影响", null, "scope");
    });
    return out.slice(0, opt.max || 60).map(function (c, i) { c.id = "TC-" + ("0" + (i + 1)).slice(-2); return c; });
  }
  function slim(a) { return { ok: a.ok, code: a.code, errorCode: a.errorCode || "", message: a.message || "", partner: a.partner || "", id: a.id || "", already: a.already || undefined, rule: a.rule || undefined }; }
  function diff(a, b) { return a.ok !== b.ok || !a.ok && ((a.errorCode || "") !== (b.errorCode || "") || (a.message || "") !== (b.message || "")) || !!b.already !== !!a.already; }
  // what the new code itself must answer (this is what the generated Java / C# is tested against)
  function hooks(R, api, r, f, now) { var S = sortRules(R).filter(function (x) { return !x.off; }), M = S.map(function (x) { return match(x, api, r, f, now).hit; }), first = function (at) { for (var i = 0; i < S.length; i++) if (M[i] && S[i].then.do === "reject" && S[i].then.at === at) return S[i].id; return ""; }, sk = []; S.forEach(function (x, i) { if (M[i] && x.then.do === "skip") x.then.checks.forEach(function (c) { if (sk.indexOf(c) < 0) sk.push(c); }); }); return { before: first("before"), skip: sk.sort(), pass: S.filter(function (x, i) { return M[i] && x.then.do === "pass"; }).map(function (x) { return x.id; })[0] || "", after: first("after") }; }
  // two saved logics that say different things about the same request
  function conflicts(set, others) {
    var out = []; (others || []).forEach(function (o) { if (o.id === set.id || o.kind !== set.kind) return; (o.rules || []).forEach(function (b) { set.rules.forEach(function (a) { var ap = a.apis.filter(function (x) { return b.apis.indexOf(x) >= 0; }); if (!ap.length || !b.then || !a.then) return; if (a.partners.mode === "only" && b.partners.mode === "only" && !a.partners.list.some(function (p) { return b.partners.list.map(norm).indexOf(norm(p)) >= 0; })) return; var kind = ""; if (a.then.do === "skip" && b.then.do === "reject" && a.then.checks.indexOf(b.then.code) >= 0 || b.then.do === "skip" && a.then.do === "reject" && b.then.checks.indexOf(a.then.code) >= 0) kind = "one skips the error the other returns"; else if (JSON.stringify(a.when) === JSON.stringify(b.when) && JSON.stringify(a.then) !== JSON.stringify(b.then)) kind = "same condition, different result"; else if (JSON.stringify([a.when, a.then]) === JSON.stringify([b.when, b.then])) kind = "same rule already exists"; if (kind) out.push({ rule: a.id, with: o.no || o.id, withRule: b.id, title: o.title, apis: ap, why: kind }); }); }); }); return out;
  }

  // ================= plain words → rules, without AI (used when no AI answers) =================
  // Reads English and Hinglish. Whatever it is not sure about goes into R.left — nothing is guessed silently.
  var PNAMES = ["Benow", "BFL", "Bajaj", "HDB", "HDFC", "TVS", "Paytm", "Pinelabs", "Pine Labs", "IDFC", "Axio", "Home Credit", "HomeCredit", "DMI", "Kotak", "ICICI", "Razorpay", "Ezetap", "Mswipe", "Innoviti", "SBI", "Axis", "PhonePe", "LazyPay", "Snapmint", "Chola", "Poonawalla", "L&T"], SNAMES = ["Andhra Pradesh", "Assam", "Bihar", "Chhattisgarh", "Delhi", "Gujarat", "Haryana", "Himachal", "Jammu", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Mumbai", "Nagpur", "Pune", "Aurangabad", "North East", "Odisha", "Punjab", "Rajasthan", "Tamil Nadu", "Telangana", "UP East", "UP West", "Uttarakhand", "Uttar Pradesh", "West Bengal", "Kolkata"], MON = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  var HI = [[/\b(nahi|nahin|nahee|nhi)\b|नहीं|नही/g, " not "], [/\bna (ho|hona|kar|kare|mile)\b|\bmat\b|मत/g, " not "], [/\b(bina|bagair)\b|बिना/g, " without "], [/\b(din|dino|dinon)\b|दिनों|दिन/g, " days "], [/\bmahin[ae]\b|महीने|महीना/g, " months "], [/\bhaft[ae]\b|हफ्ते|हफ्ता/g, " weeks "], [/\b(?:(?:ke|k|hone ke) )?(?:baad|bad)\b|के बाद|बाद/g, " after "], [/\b(?:(?:ke|k) )?(?:andar|ander)\b|\btak\b|के अंदर|तक/g, " within "], [/\b(?:(?:se|ke) )?(?:pehle|pahle)\b|से पहले|पहले/g, " before "], [/\b(chahiye|chaiye|chahie)\b|चाहिए/g, " should "], [/\bband\b/g, " stop "], [/\b(?:se )?kam\b|से कम|कम/g, " less than "], [/\b(?:se )?(zyada|jyada)\b|से ज्यादा|ज्यादा|ज़्यादा/g, " more than "], [/\b(sirf|kewal|keval)\b|सिर्फ|केवल/g, " only "], [/\bko chh?od ?kar\b|\bke alawa\b|के अलावा/g, " except "], [/\bbaar\b|बार/g, " times "], [/\bek\b/g, " 1 "]];
  function parse(text, kind, names) {
    var J1 = kind === "json", R = [], left = [], esc1 = function (s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }, sh = function (s) { s = s.trim(); return "“" + (s.length > 90 ? s.slice(0, 88) + "…" : s) + "”"; };
    var apiW = /\b(quer(?:y|ies)|check api|process|block(?!ed|list)|release|unblock|unbind|cancel|trade.?in|exchange|buy.?back|service protection)/i, dirW = /\b(allow|pass(?!word)|permit|accept|success|succeed|skip|bypass|ignore|exempt|fail|reject|refus|den[yi]|stop|restrict|error|disallow|prevent)/i;
    var parts = String(text || "").split(/\n+|(?:\.|;)\s+(?=[A-Z0-9(])|\.\.+|\b(?:also|and also|secondly|second(?:ly)? one|2\)|2\.)\b|\bas well as\b/i), P2 = [];
    parts.forEach(function (s) { var m = s.match(/^([\s\S]+?)(?:,\s*(?:and|but)?|\band\b|\bbut\b)\s*((?:the\s+)?(?:quer|process|releas|unblock|trade|buy)[\s\S]+)$/i); if (m && apiW.test(m[1]) && dirW.test(m[1]) && dirW.test(m[2]) && /\d|upload|activ|black|dealer/i.test(m[2])) P2.push(m[1], m[2]); else P2.push(s); }); parts = P2.map(function (x) { return x.trim(); }).filter(function (x) { return x.length > 7; });
    (parts.length ? parts : [String(text || "")]).forEach(function (s) {
      var l = " " + s.toLowerCase().replace(/[‘’]/g, "'") + " ", l0 = l, W = [], used = [], ap = [], note = [], m; HI.forEach(function (h) { l = l.replace(h[0], h[1]); }); var hi = l !== l0; l = l.replace(/\s+/g, " ");
      // ---- which APIs
      var q0 = /\b(quer(y|ies)|check api|validat\w* api)\b/.test(l), p0 = /\bprocess(?!ed|ing time)|\bblock(?!ed|list|ing)\b|\bblocked only\b|\bemi api\b/.test(l), r0 = /\breleas|\bunblock|\bunbind|\bcancel/.test(l); if (q0) ap.push("queryInstallment"); if (p0) ap.push("processInstallment"); if (r0) ap.push("releaseInstallment");
      if (/trade.?in|exchange|upgrade/.test(l)) ap = ap.map(function (a) { return a === "queryInstallment" ? "queryTradeIn" : a === "processInstallment" ? "processTradeIn" : a; }).concat(ap.length ? [] : ["processTradeIn"]); if (/service protection|extended warranty|damage protection/.test(l)) ap = ["processServiceProtection"]; if (/buy.?back|\babb\b/.test(l)) ap = ["processBuyback"];
      if (!J1) (kind === "soap" ? apisOf("soap") : []).forEach(function (a) { if (new RegExp("\\b" + a + "\\b", "i").test(s)) ap.push(a); }); else apisOf("json").forEach(function (a) { if (new RegExp("\\b" + a + "\\b", "i").test(s) && ap.indexOf(a) < 0) ap.push(a); });
      if (!J1 && ap.some(function (a) { return APIS[a] && APIS[a].k === "soap" || apisOf("soap").indexOf(a) >= 0; })) ap = ap.filter(function (a) { return apisOf("soap").indexOf(a) >= 0; });
      // ---- partners · states
      var who = function (N, strict) { var hit = []; N.slice().sort(function (a, b) { return b.length - a.length; }).forEach(function (nm) { var i = s.search(new RegExp("(^|[^A-Za-z])" + esc1(nm) + "(?![A-Za-z])", strict ? "" : "i")); if (i >= 0 && !hit.some(function (h) { return h.i <= i && i < h.i + h.n.length; })) hit.push({ i: i, n: nm }); }); if (!hit.length) return null; hit.sort(function (a, b) { return a.i - b.i; }); var pre = s.slice(Math.max(0, hit[0].i - 22), hit[0].i + 1), post = s.slice(hit[hit.length - 1].i + hit[hit.length - 1].n.length, hit[hit.length - 1].i + hit[hit.length - 1].n.length + 20); return { mode: /\b(except|excluding|other than|but not|apart from|not for|without)\b[^.]{0,14}$/i.test(pre) || /ko chh?od|ke alawa|अलावा/i.test(post) ? "except" : "only", list: hit.map(function (h) { return h.n; }), at: hit[0].i, end: hit[hit.length - 1].i + hit[hit.length - 1].n.length }; };
      var PR = who((names || []).concat(PNAMES.filter(function (p) { return !(names || []).some(function (q) { return norm(q) === norm(p); }); }))), ST = who(SNAMES); if (PR && (names || []).length) PR.list.forEach(function (p) { if (!names.some(function (q) { return norm(q) === norm(p); })) note.push("“" + p + "” — use the exact companyName this partner sends"); }); if (ST) note.push("State “" + ST.list.join(", ") + "” — use the name / code vWork shows for the state company");
      // ---- allow or refuse
      var X = l, NA = /\b(?:not|never|cannot|can'?t|don'?t|doesn'?t|shouldn'?t|mustn'?t|won'?t)\s+(?:be\s+|get\s+|to\s+be\s+|to\s+)?(?:\w+ly\s+)?(?:allow|pass|permit|accept|work|succe|process|releas|possible|eligible|go through|block(?!ed))\w*/g, NR = /\b(?:not|never|don'?t|doesn'?t|shouldn'?t|mustn'?t|won'?t|without)\s+(?:be\s+|give\s+|get\s+|have\s+|to\s+)?(?:any\s+|an\s+)?(?:fail|reject|refus|den[yi]|stop|error|restrict|check|validat|appl)\w*/g, no = 0, yes = 0;
      X = X.replace(NA, function () { no++; return " "; }).replace(NR, function () { yes++; return " "; }); if (hi) X = X.replace(/\b(?:allow|pass|permit|accept|success|releas|process)\w*\s+(?:should\s+)?not\b(?=\s*(?:should|hona|ho|hoga|hogi|kar|de\b|mil|$))/g, function () { no++; return " "; }).replace(/\b(?:fail|reject|error)\w*\s+(?:should\s+)?not\b/g, function () { yes++; return " "; });
      if (/\b(allow|pass(?!word)|permit|accept|success|succeed|skip|bypass|ignore|exempt|go through)|\bshould (be )?(work|process)|\bremove (the )?(check|validation|restriction)/.test(X)) yes++; if (/\b(fail|reject|refus|den[yi]|stop|restrict|error|disallow|prevent|prohibit)/.test(X)) no++;
      if (/\bnot (be|get) blocked\b/.test(l)) { no++; if (ap.indexOf("processInstallment") < 0 && !ap.length) ap.push(J1 ? "processInstallment" : "GetIMEIInfo_NEW"); }
      var dir = yes && !no ? "allow" : no && !yes ? "refuse" : "", onAt = l0.search(/\b(only|just|sirf|kewal|keval)\b/), only = /\bonly\b|\bjust\b/.test(l) && ![PR, ST].some(function (z) { return z && onAt > z.at - 16 && onAt < z.end + 6; }), cap = /\b(min(imum)?|max(imum)?|at least|at most|limit)\b/.test(l);
      if (yes && no) { dir = X.search(/\b(fail|reject|refus|den[yi]|stop|restrict|error)/) > X.search(/\b(allow|pass|permit|accept|success|skip)/) ? "refuse" : "allow"; note.push("This part says both “allow” and “refuse” — check THEN: " + sh(s)); }
      // ---- days since …
      var UP = /(sales?\s*upload\w*|upload\w*\s*(?:of\s*)?sales?|\bupload\w*|sell.?in|sales? entry)/, EV = function (t) { return /^activ/.test(t) ? "daysAct" : /^(sale|upload|sell)/.test(t) ? "daysUpload" : "daysBlock"; }, re = /(\d+)\s*(\+)?\s*-?\s*(day|days|week|weeks|month|months)\b/g, anch = "";
      while ((m = re.exec(l))) {
        var n = +m[1], bf = l.slice(Math.max(0, m.index - 24), m.index), af = l.slice(m.index + m[0].length, m.index + m[0].length + 40), op = "", w1 = af.match(/^[^,]{0,18}?\b(activat\w*|block\w*|validat\w*|process(?:ed|ing)?(?! inst| api)|sales? ?upload\w*|upload\w*)/), w2 = (l.slice(Math.max(0, m.index - 60), m.index).match(/\b(activat\w*|blocked|blocking|validat\w*|processed|sales? ?upload\w*|uploaded)/g) || []).pop(), all = l.match(/\b(activat\w*|blocked|blocking|sales? ?upload\w*|uploaded)/g) || [], ev = w1 && /^\s*(of|after|since|from|post|within|before|old|the|\w*ing|$|activ|block|valid|sale|upl|proc)/.test(af) ? w1[1] : w2 || (all.length === 1 ? all[0] : "");
        used.push(m[1]); if (/^\s*(day|days)?\s*$/.test("") && /\b(times?|requests?|attempts?)\b/.test(bf)) continue;
        if (/week/.test(m[3])) { n *= 7; note.push(m[0].trim() + " is read as " + n + " days"); } if (/month/.test(m[3])) { n *= 30; note.push(m[0].trim() + " is read as " + n + " days"); }
        if (!ev) { note.push("“" + m[0].trim() + "” — counted from what? Activation, block (validation) or sales upload"); continue; }
        if (/(less than|under|below)\s*$/.test(bf)) op = "<"; else if (/(within|up ?to|till|until|at most|max(imum)?( of)?|not more than|first|last)\s*$/.test(bf) || /^\s*(within)\b/.test(af)) op = "<="; else if (/(at least|minimum( of)?)\s*$/.test(bf) || m[2] || /^\s*(or more|and above)/.test(af)) op = ">="; else if (/(more than|after|over|beyond|older than|cross\w*|exceed\w*|greater than|post|past)\s*(the\s*)?$/.test(bf) || /^\s*(after|later|past|post|since)\b/.test(af)) op = ">"; else if (/\bbefore\s*$/.test(bf)) { op = "<="; note.push("“before " + m[0].trim() + "” is read as “at most " + n + " days ago”"); } else { op = /\bup ?to\b|\bwithin\b|\bless than\b/.test(l) ? "<=" : ">"; note.push("“" + m[0].trim() + "” is read as “" + (op === ">" ? "more than " : "at most ") + n + " days ago”"); }
        anch += " " + ev; W.push({ f: EV(ev), op: op, v: n, _d: 1 });
      }
      // ---- other conditions
      m = l.match(UP); if (m && !W.some(function (c) { return c.f === "daysUpload"; })) { var at = m.index; W.push({ f: "uploaded", op: "is", v: !/\b(no|not|without|non|haven'?t|hasn'?t|isn'?t|pending|missing|before|un)\b/.test(l.slice(Math.max(0, at - 25), at + m[0].length + 26)) }); }
      if (!/activat/.test(anch) && /activ/.test(l)) { if (/\b(?:not|non|without|no|never)[\s-]+(?:yet\s+)?(?:been\s+)?activ|\b(?:un|in)activ/.test(l) || hi && /activ\w*\s+not\b(?!\s+(be|allow|pass|permit|accept|should))/.test(l)) W.push({ f: "activated", op: "is", v: false }); else if (/\bactivated\b/.test(l)) W.push({ f: "activated", op: "is", v: true }); }
      if (/black.?list/.test(l)) W.push({ f: "blacklisted", op: "is", v: !/not\s+(\w+\s+)?black/.test(l) }); if (/same partner|already blocked by (the )?same/.test(l)) W.push({ f: "samePartner", op: "is", v: true }, { f: "blocked", op: "is", v: true }); else if (/\balready blocked\b/.test(l) && !/block/.test(anch)) W.push({ f: "blocked", op: "is", v: true });
      if (/(other|different|another|any) (dealer|store|retailer)|cross.?store|(dealer|store) ?code.*(not match|mismatch|differ)/.test(l) || (/(dealer|store) ?code/.test(l) && dir === "allow" && !W.length)) W.push({ f: "dealerOk", op: "is", v: false });
      // money
      var num = function (v, u) { return +String(v).replace(/,/g, "") * (/^k/.test(u || "") ? 1000 : /^la/.test(u || "") ? 100000 : 1); }, low = /\b(less than|below|under|min(imum)?|at least|smaller|lower)\b/, highW = /\b(more than|above|over|max(imum)?|at most|up ?to|greater|exceed\w*|higher)\b/;
      if (/\b(amount|loan|finance|price|mrp|mop|₹|rs\.?|rupees|inr|value)\b|₹/.test(l)) { var mm, r2 = /(?:₹|\brs\.?|\binr)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|lakhs?|lacs?)?\b(?!\s*(?:days?|weeks?|months?|times?|am|pm|%|gb|st|nd|rd|th))/g, F1 = /\b(price|mrp|mop)\b/.test(l) ? "price" : "r.financeAmount"; while ((mm = r2.exec(l))) { var v0 = num(mm[1], mm[2]); if (v0 < 100 || used.indexOf(mm[1]) >= 0) continue; used.push(mm[1]); var bw = l.slice(Math.max(0, mm.index - 30), mm.index) + " " + l.slice(mm.index + mm[0].length, mm.index + mm[0].length + 14), lo = low.test(bw) || (!highW.test(bw) && low.test(l)), hg = highW.test(bw); if (!lo && !hg) note.push("“" + mm[1] + "” is read as a maximum — check the condition"); W.push({ f: F1, op: lo ? "<" : ">", v: v0, _m: /\b(min|minimum|at least|max|maximum|at most|up ?to)\b/.test(bw) }); break; } }
      // requests a day · time of the day
      m = l.match(/(\d+|once|twice|one|two|three)\s*(?:times?|requests?|attempts?|calls?|hits?)?\s*(?:only\s*)?(?:in\s*(?:a|1|one)|per|a|each|every)\s*days?\b/) || l.match(/\b(?:daily|per day)\s*(?:limit\s*)?(?:of\s*)?(\d+)/) || l.match(/(\d+)\s*(?:times|requests|attempts|calls)\s*(?:today|daily)/); if (m) { var c1 = { once: 1, one: 1, twice: 2, two: 2, three: 3 }[m[1]] || +m[1]; used.push(m[1]); W = W.filter(function (c) { return !(c._d && c.v === 1); }); note = note.filter(function (x) { return !/^“1 days?”/.test(x); }); W.push({ f: "today", op: ">", v: c1, _m: 1 }); used.push("1"); }
      var hr = function (x, p) { x = +x % 12; return /^p/.test(p) ? x + 12 : x; }; m = l.match(/(?:between|from)?\s*(\d{1,2})\s*(am|pm)?\s*(?:and|to|-|–)\s*(\d{1,2})\s*(am|pm)/); if (m) { used.push(m[1], m[3]); W.push({ f: "hour", op: "between", v: hr(m[1], m[2] || m[4]), v2: (hr(m[3], m[4]) + 23) % 24 }); } else if ((m = l.match(/\b(after|before)\s*(\d{1,2})\s*(am|pm)/))) { used.push(m[2]); W.push({ f: "hour", op: m[1] === "after" ? ">=" : "<", v: hr(m[2], m[3]) }); }
      // models · start date
      var md = (s.match(/\b(?:vivo\s+)?((?:V|Y|X|T|S)\d{1,3}[a-z]?(?:\s?(?:Pro\+?|Lite|FE|Ultra))?)\b/g) || []).map(function (x) { return x.replace(/^vivo\s+/i, ""); }); if (md.length) { W.push({ f: "model", op: "contains", v: md }); (md.join(" ").match(/\d+/g) || []).forEach(function (x) { used.push(x); }); note.push("Model " + md.join(", ") + ": every model whose name contains it — choose exact names under “Applies to” if you need only some"); }
      var from = "", fd = l.match(/\b(?:from|starting|wef|w\.e\.f\.?|effective)\s+(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\s*(\d{4})?/); if (fd) { var Y = fd[3] || (function () { var t = dt(nowIst(), true), y = +t.slice(0, 4), mo = MON.indexOf(fd[2]) + 1; return mo < +t.slice(5, 7) ? y + 1 : y; })(); from = Y + "-" + ("0" + (MON.indexOf(fd[2]) + 1)).slice(-2) + "-" + ("0" + fd[1]).slice(-2); used.push(fd[1], String(fd[3] || "")); }
      // ---- “allowed up to 7 days” = “refused after 7 days” · “minimum 5,000” = “refused below 5,000”
      if (W.some(function (c) { return c._m; }) && !(dir === "allow" && !only && !cap && !/up ?to/.test(l))) dir = "refuse"; var allR = ap.length && ap.every(function (a) { return a === "releaseInstallment" || (APIS[a] || {}).d === "r"; });
      if (dir === "allow" && (only || allR)) W.forEach(function (c) { if (c._d && /^</.test(c.op)) { c.op = c.op === "<" ? ">=" : ">"; dir = "refuse"; } });
      var cond = W.map(function (c) { var o = { f: c.f, op: c.op, v: c.v }; if (c.v2 != null) o.v2 = c.v2; return o; }), has = function (f) { return cond.some(function (c) { return c.f === f; }); };
      if (!cond.length || !dir) { if (note.length) left = left.concat(note); left.push((cond.length ? "Allow or refuse? Not clear in " : "No condition found in ") + sh(s)); return; }
      var th; if (dir === "allow") {
        var C = []; cond.forEach(function (c) { if (c.f === "uploaded" || c.f === "daysUpload") C = C.concat(J1 ? DLR : ["S_BADDEALER"]); if (c.f === "dealerOk") C = C.concat(J1 ? DLR.slice(0, 2) : ["S_BADDEALER"]); if (c.f === "blacklisted") C.push(J1 ? "IMEI_IN_BLACK_LIST" : "S_NA"); if (c.f === "activated" || c.f === "daysAct") C = C.concat(J1 ? ["ACTIVATION_TIME_ERROR", "ACTIVATION_TIME_EXPIRED"] : ["S_SOLD"]); });
        th = has("samePartner") ? { do: "pass" } : { do: "skip", checks: C };
      } else th = { do: "reject", at: has("today") || has("hour") ? "before" : "after", code: has("daysAct") || has("activated") ? "ACTIVATION_TIME_EXPIRED" : has("uploaded") || has("daysUpload") ? "IMEI_NOT_IN_RETAIL_OR_STORE" : has("blacklisted") ? "IMEI_IN_BLACK_LIST" : has("daysBlock") ? "RELEASE_TIME_EXPIRED" : has("r.financeAmount") ? "FINANCE_AMOUNT_NOT_ALLOWED" : has("price") ? "MODEL_PRICE_NOT_ALLOWED" : has("today") ? "TOO_MANY_REQUESTS_TODAY" : has("hour") ? "SERVICE_CLOSED" : has("model") ? "MODEL_NOT_ALLOWED" : "BUSINESS_NOT_ALLOWED" };
      if (th.do === "reject") { var k0 = CHECKS[th.code]; th.msg = k0 ? k0.msg : { RELEASE_TIME_EXPIRED: "The release period for this IMEI has expired", FINANCE_AMOUNT_NOT_ALLOWED: "Finance amount is not allowed for this IMEI", MODEL_PRICE_NOT_ALLOWED: "The price of this model is not allowed for EMI", TOO_MANY_REQUESTS_TODAY: "Too many requests for this IMEI today", SERVICE_CLOSED: "The service is closed at this time", MODEL_NOT_ALLOWED: "This model is not allowed" }[th.code] || "This request is not allowed"; th.pmsg = k0 ? k0.pt : th.msg; if (!J1) th.status = allR ? "2" : "0"; }
      if (!ap.length) { ap = th.do === "skip" ? ["queryInstallment", "processInstallment"] : ["processInstallment"]; note.push("No API named — taken: " + ap.join(", ")); }
      (l.match(/\d[\d,]*/g) || []).forEach(function (x) { if (used.indexOf(x) < 0 && !(fd && fd[0].indexOf(x) >= 0)) { used.push(x); note.push("“" + x + "” is in your text but in no rule: " + sh(s)); } }); if (/\b(unless|otherwise|except|excluding)\b/.test(l) && !(PR && PR.mode === "except") && !(ST && ST.mode === "except")) note.push("Check the “" + l.match(/\b(unless|otherwise|except|excluding)\b/)[1] + "” part: " + sh(s)); if (only && !PR && !ST && dir === "allow") note.push("Check the “only” part: " + sh(s));
      var nr = cleanRule({ id: "R" + (R.length + 1), apis: ap, when: [cond], then: th, partners: PR, states: ST, from: from, name: "" }, kind, R.length); if (nr.then.do === "skip") nr.then.checks = nr.then.checks.filter(function (c) { return nr.apis.some(function (a) { return APIS[a].c.indexOf(c) >= 0; }); }); nr.name = ruleName(nr, "en").slice(0, 120); R.push(nr); note.forEach(function (x) { left.push(nr.id + ": " + x); });
    });
    R.left = left.filter(function (x, i) { return left.indexOf(x) === i; }).slice(0, 8); return R;
  }
  // a simple change without AI: number of days · only for / except partners · start / end date. Anything it doesn't fully understand → null, never half a change
  function tweak(rules, text, kind, names) {
    var t = String(text || "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim(), l = " " + t.toLowerCase() + " ", N = clone(rules), id = l.match(/\br(\d{1,2})\b/), R = N.filter(function (r) { return !r.off && (!id || r.id === "R" + id[1]); }), hit = 0, rest = l; if (!R.length || t.length > 160) return null;
    var DT = "(\\d{4}-\\d\\d-\\d\\d|\\d{1,2}(?:st|nd|rd|th)?\\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:\\s*,?\\s*\\d{4})?)", day = function (s) { if (/^\d{4}/.test(s)) return s; var m = s.match(/^(\d{1,2})\D*?\s+([a-z]{3})[a-z]*\D*(\d{4})?/), mo = MON.indexOf(m[2]) + 1, now = dt(nowIst(), true), y = m[3] || (mo < +now.slice(5, 7) ? +now.slice(0, 4) + 1 : now.slice(0, 4)); return y + "-" + ("0" + mo).slice(-2) + "-" + ("0" + m[1]).slice(-2); };
    [["to", "(?:until|till|up ?to|ends?(?:ing)?(?: on)?|valid till)"], ["from", "(?:from|start(?:s|ing)?(?: from| on)?|effective(?: from)?|wef|go.?live(?: on)?|live from)"]].forEach(function (q) { var m = rest.match(new RegExp("\\b" + q[1] + "\\s+" + DT)); if (!m) return; var v = day(m[1]); if (ms(v) == null) return; R.forEach(function (r) { r[q[0]] = v; }); hit++; rest = rest.replace(m[0], " "); });
    rest = rest.replace(/\binstead of \d+( days?)?/, " "); var d = rest.match(/\b(\d{1,4})\s*(?:days?|din)\b/), D = []; if (d) { R.forEach(function (r) { r.when.forEach(function (g) { g.forEach(function (c) { if (/^days/.test(c.f) && c.op !== "between" && typeof c.v === "number") D.push(c); }); }); }); if (D.length !== 1) return null; D[0].v = +d[1]; hit++; rest = rest.replace(d[0], " "); }
    var P = parse("Unblock must fail 7 days after activation " + t, kind, names), W = P.length === 1 ? P[0].partners : null; if (W && W.mode !== "all") { R.forEach(function (r) { r.partners = clone(W); }); hit++; W.list.forEach(function (n) { rest = rest.replace(n.toLowerCase(), " "); }); if (P[0].states.mode !== "all") return null; }
    rest = rest.replace(/\b(?:only|just|sirf|except|excluding|other than|apart from|not for|for|and|or|partners?|company|companies|make|it|this|change|to|set|with|please|the|rules?|r\d{1,2}|should|must|be|apply|applies|valid|limit|now|is|of|after|activation|ke liye|kar do|karo)\b/g, " "); if (!hit || /[a-z0-9\u0900-\u097f]/.test(rest)) return null;
    N = N.map(function (r, i) { return cleanRule(r, kind, i); }); R = N.filter(function (r) { return !r.off && (!id || r.id === "R" + id[1]); }); R.forEach(function (r) { r.name = ruleName(r, "en").slice(0, 120); }); return N;
  }
  function newSet(kind, o) { return Object.assign({ v: 1, id: "", no: "", kind: kind, title: "", text: "", rules: [], cfg: {}, status: "draft", ver: 1 }, o || {}); }
  function hash(o) { var s = typeof o === "string" ? o : JSON.stringify(o), h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return ("0000000" + (h >>> 0).toString(16)).slice(-8); }
  G.APILOGIC = { FACTS: FACTS, FMAP: FMAP, OWN: OWN, OPS: OPS, OPT: OPT, CHECKS: CHECKS, APIS: APIS, AUTH: AUTH, PAIR: PAIR, DLR: DLR, apisOf: apisOf, ms: ms, dt: dt, nowIst: nowIst, days: days, val: val, test1: test1, match: match, run: run, infer: infer, liveId: liveId, compare: compare, cleanRule: cleanRule, problems: problems, questions: questions, answer: answer, condText: condText, whenText: whenText, whoText: whoText, thenText: thenText, checkText: checkText, checkName: checkName, ruleName: ruleName, setTitle: setTitle, diff: rulesDiff, differ: differ, stale: stale, soapFail: soapFail, failCode: failCode, codeName: codeName, say: say, cases: cases, hooks: hooks, conflicts: conflicts, parse: parse, tweak: tweak, newSet: newSet, goodFacts: goodFacts, goodReq: goodReq, reqv: reqv, norm: norm, hash: hash, clone: clone, sortRules: sortRules };
})(typeof globalThis !== "undefined" ? globalThis : window);
