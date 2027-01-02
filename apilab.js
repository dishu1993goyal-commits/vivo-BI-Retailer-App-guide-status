/* 🧪 API Lab — the cause engine. Pure code, no screen: the page and the tests use the same file.
   table(parts)         saved log reads → one compact table (numbers + dictionaries, so 10 lakh rows stay small)
   evd(heads, rows, C)  EMI validation detail → what vWork knows about an IMEI
   analyse(T, EV, opt)  the exact cause of every failed call, its proof and the right value · the outcome of every phone
   view(A, where)       one slice of the calls; kpi · group · packs · plan · trend · heat · compare · contract · flow work on a slice
   A cause is only "proven" when another record shows it (the same phone passing later, another partner's block, vWork's own row …). */
(function (G) {
  "use strict";
  var OK = 0, REF = 1, FIX = 2, TEC = 3, INF = 4, NOA = 5, CHK = 6;   // what a call is: passed · refused correctly · can be fixed · vivo's service · harmless repeat · no answer logged · needs a check
  var CATN = ["Passed", "Refused correctly", "Can be fixed", "vivo service problem", "Harmless repeat", "No answer logged", "Needs a check"];
  var OWN = { P: ["Partner", "Partner developer", "合作方开发"], H: ["vivo HO (BI)", "HO configuration", "vivo 印度总部 BI"], T: ["vivo IT", "vivo IT (China)", "vivo IT"], S: ["State team & distributor", "Stock data (state / distributor)", "省区与经销商"], R: ["Store", "Store / promoter", "门店"], N: ["Nobody: correct answer", "None (by rule)", "无需处理"], "?": ["To be checked", "Unclassified", "待确认"] };
  var SLOW = 5, DAY = 86400;

  // ---------------------------------------------------------------- the causes
  // id: [category, owner, effort 1-3, the call should not be sent at all, one card per: p partner · s state · "" one for all · i incident, title (plain), title (technical), why (plain), details for developers, steps [[owner, text]]]
  var C = {
    DUP_SLOW: [FIX, "P", 2, 1, "p", "Customer was sent again because the first answer was slow", "Retry after a slow success → “already exists”", "The first request had already gone through, but the answer came late. The partner's system asked again and showed an error, although the phone was approved.", "process succeeded, the client timed out and sent it again; the second call fails because the IMEI is already blocked by the same company. Neither side is idempotent.", [["P", "After a time-out, call the query API first. If the phone is already blocked by you, continue the loan and don't send process again."], ["P", "Set the client time-out to 30 seconds or more."], ["T", "Give success again when the same company repeats the same request (idempotent answer), and keep the process API below 3 seconds."]]],
    DUP_DOUBLE: [FIX, "P", 1, 1, "p", "The same request was sent twice within seconds", "Duplicate submit within 10 s of a success", "The phone was approved by the first request. The second, identical one was refused.", "Double click or two threads: a second process call reaches vivo within 10 seconds after the same company's success.", [["P", "Lock the button after the first tap and send one request per transaction, with your own transaction ID as the lock."], ["T", "Give success again when the same company repeats the same request."]]],
    DUP_LATER: [FIX, "P", 1, 1, "p", "An approved phone was sent again later", "process repeated after the same company's success, without a release", "This partner had already approved the phone. It sent the phone again instead of checking its own record.", "The IMEI is still blocked by the same companyName. No release in between.", [["P", "Keep the approval with the transaction and look at it, or call the query API, before you send process again."], ["P", "If the loan was cancelled, send releaseInstallment first."]]],
    QUERY_OWN: [INF, "N", 1, 1, "p", "Status check of a phone the partner had already approved", "query on an IMEI the same company has blocked", "Harmless: the partner asked about a phone it had already approved.", "Expected answer. Show it in the partner app as “already approved by you”.", [["P", "Show “already approved” instead of an error for your own approved phones."]]],
    HELD_OTHER: [REF, "N", 1, 0, "p", "Phone is already on EMI with another finance partner", "IMEI blocked by another company, not released", "vivo was right to refuse: another finance partner had approved this phone before.", "An earlier process call of another company succeeded and no release followed.", [["R", "If the customer changed the finance company, ask the first company to cancel and release the phone."], ["P", "Show the store this step instead of a general error."]]],
    HELD_SOLD: [REF, "N", 1, 0, "p", "Phone was already sold or activated", "IMEI activated before the request (EMI validation detail)", "vWork shows that the phone was activated before this request, so vivo was right to refuse.", "The activation time in vWork is earlier than the request time.", [["R", "Use a sealed phone for the customer."]]],
    HELD_BEFORE: [REF, "N", 1, 0, "p", "Phone was approved or sold before these logs start", "“already exists” without a block in the loaded period", "The phone was approved or sold before the first day of these logs.", "No earlier success for this IMEI in the loaded reads. Load an older period, or open IMEI search, to see who blocked it.", [["H", "Look up the phone in IMEI search if the store disagrees."]]],
    REL_NOEFFECT: [TEC, "T", 2, 0, "", "Phone was released, but vivo still shows it as blocked", "Release succeeded, the next process still answers “already exists”", "The release was confirmed, but a new EMI is still refused.", "releaseInstallment answered success and the following process call fails with “already exists”: the block isn't really removed, or removed late.", [["T", "Check why the block stays after a successful release (cache or delayed update)."], ["H", "Release these phones by hand until it is fixed."]]],
    PARALLEL: [FIX, "P", 1, 1, "p", "Two requests for one phone at the same moment", "BUSINESS_IS_PROCESSING: parallel calls for one IMEI", "The partner sent a second request while the first was still running.", "Two calls for the same IMEI within 30 seconds; the second hits the running one.", [["P", "Send one request at a time for a phone and wait for its answer."]]],
    STUCK: [TEC, "T", 2, 0, "", "An earlier request never finished at vivo", "BUSINESS_IS_PROCESSING without a parallel call", "vivo still shows an old request as running, so the phone is stuck.", "No other call for the IMEI near this time: the “processing” state was left behind by an earlier request.", [["T", "Clear the stuck “processing” records of these phones and let this state end by itself after a few minutes."]]],
    MUTEX: [REF, "H", 1, 0, "p", "Another offer on the phone can't be combined", "BUSINESS_MUTEX_CONFLICT", "The phone already has an offer that can't be used together with this one.", "Rule in vWork → EMI configuration → Business mutual exclusion.", [["H", "If both offers should work together, change the rule in vWork → EMI configuration → Business mutual exclusion."]]],
    DEALER_WRONG: [FIX, "P", 1, 0, "p", "Partner sends the wrong store code", "dealerCode is not the store that holds the IMEI (right code known)", "The same phones passed with another store code. The code saved for these stores in the partner's system is wrong.", "request.dealerCode differs from the code the same IMEI was accepted with.", [["P", "Correct the store codes in your store master. The list has the code you send and the right one."], ["H", "Send the list to the partner and ask for the date of the correction."]]],
    DEALER_FORMAT: [FIX, "P", 1, 0, "p", "Store code has spaces or small letters", "dealerCode format: spaces / lower case", "The code is right but written differently. Without the space or in capital letters it passes.", "Trim dealerCode and send it in upper case.", [["P", "Remove spaces and send the store code in capital letters."]]],
    DEALER_EMPTY: [FIX, "P", 1, 0, "p", "Store code was not sent", "dealerCode is empty", "The request had no store code.", "dealerCode is mandatory for query and process.", [["P", "Send the store code in every request; don't let the store continue without it."]]],
    DEALER_UNKNOWN: [FIX, "P", 2, 0, "p", "Store code never works", "dealerCode without a single success in these logs", "No phone was ever accepted with these store codes. They are typed wrong in the partner's system, or the store isn't created at vivo.", "Several IMEIs failed with this dealerCode and none passed, with any partner.", [["P", "Send us the store name behind each code."], ["S", "Check the retailer number in vWork and create or correct the store."]]],
    OTHER_STORE: [FIX, "S", 2, 0, "s", "Phone is in another store's stock", "dealerCode is valid, but the IMEI belongs to another retailer", "The store code is right, but vWork has the phone in another store's stock. The stock transfer was not entered.", "dealerCode works for other IMEIs; this IMEI passed with a different store.", [["S", "Enter the stock transfer in vWork, from the store that has the phone on paper to the store that sells it."], ["R", "Sell only phones from your own vivo stock."]]],
    DEALER_STOCK: [FIX, "S", 2, 0, "s", "Phone isn't in the stock of this store", "IMEI not assigned to this dealerCode", "vWork doesn't have the phone in this store's stock: sales upload or stock transfer is missing.", "The dealerCode works for other IMEIs or is too rare to judge; the IMEI has no store that is known from these logs.", [["S", "Check in vWork which store has the phone, then do the sales upload or the stock transfer."]]],
    STOCK_LATE: [FIX, "S", 1, 0, "s", "Sales upload came too late", "Accepted later with the same dealerCode", "The first try failed because the distributor had not uploaded the sale to the store yet. Later the same request passed.", "Same IMEI, same dealerCode, later success: stock data arrived after the first call.", [["S", "Upload the sale to the store before the phone leaves the distributor. The list shows the stores with the longest wait."]]],
    STOCK_MISSING: [FIX, "S", 1, 0, "s", "Sales upload is missing", "IMEI not in any retailer's stock", "vWork doesn't show the phone in any store's stock.", "IMEI_NOT_IN_RETAIL_OR_STORE and no later success in these logs.", [["S", "Ask the distributor to upload the sale of these phones to the store."]]],
    MODEL_NAME: [FIX, "P", 1, 0, "p", "Model name in the partner's system is wrong", "modelName differs from vivo's model list (right name known)", "The partner sends a model name that vivo doesn't use for these phones.", "The sent modelName never passes; the same phones pass with another name.", [["P", "Replace the model names in your product master. The list has the name you send and vivo's name."], ["H", "Send the partner vivo's current model list."]]],
    MODEL_PICK: [FIX, "R", 1, 0, "p", "Store picked the wrong model or storage", "modelName is a valid name, but not the one of this IMEI", "The store chose another model or another RAM / storage than the phone has.", "The sent modelName works for other IMEIs; this IMEI is another model.", [["P", "Fill the model from vivo's query answer (data.model) instead of letting the store choose it."], ["R", "Scan the IMEI and check RAM and storage on the box."]]],
    MODEL_UNKNOWN: [FIX, "P", 1, 0, "p", "Model name isn't known to vivo", "modelName never accepted in these logs", "vivo never accepted this model name.", "No success with this modelName by any partner in the loaded logs.", [["P", "Send the model name exactly as in vivo's model list."], ["H", "Check that the model is in the list the partner has."]]],
    PERM_PARTNER: [FIX, "H", 1, 0, "", "Model is not switched on for this partner", "Product permission missing: partner × model", "Other partners can already sell this model on EMI, this partner can't.", "The model passes for other companies; no success for this company in any state.", [["H", "Give the permission in vWork → EMI Mgmt → EMI configuration → First-generation permission configuration. API Lab fills in the list."]]],
    PERM_STATE: [FIX, "H", 1, 0, "", "Model is not switched on in this state", "Product permission missing: partner × model × state company", "The model works for this partner in other states, but not here.", "Success for the same company and model in other states, none in this one.", [["H", "Add the missing state companies in vWork → First-generation permission configuration. API Lab fills in the list."]]],
    PERM_OFF: [FIX, "H", 1, 0, "", "Permission was taken away", "partner × model worked before, refused since", "This model worked for this partner and then stopped. The permission was removed or overwritten.", "Successes before, only refusals after the time shown.", [["H", "Restore the permission and check who changed the configuration at that time."]]],
    PERM_LATE: [FIX, "H", 1, 0, "", "Model was switched on too late", "partner × model refused first, works now", "Customers were refused until the permission was given. It works now.", "Refusals before, successes after the time shown.", [["H", "Set the permission for all partners before the launch day of a model."]]],
    PERM_MODEL: [FIX, "H", 2, 0, "", "Model isn't set up for EMI at all", "Product configuration missing: no partner passes with this model", "No partner could sell this model on EMI.", "EMI_PRODUCT_NOT_EXIST / IMEI_MODEL_NOT_IN_EMI_PRODUCT / permission errors for every company.", [["H", "Add the model in vWork → EMI configuration → Installment product configuration, then give the permissions."]]],
    PARAM_ALWAYS: [FIX, "P", 1, 0, "p", "A mandatory field is never sent", "Mandatory parameter always missing", "The partner's program leaves out a field that vivo needs.", "The field is missing in (almost) every call of this API: a coding mistake, not a store mistake.", [["P", "Add the field to the request in your code. The sample request in the API document shows its place."]]],
    PARAM_SOME: [FIX, "P", 1, 0, "p", "A mandatory field is sometimes empty", "Mandatory parameter missing in part of the calls", "Some requests come without a field that vivo needs, others are complete.", "Missing only in part of the calls: the screen lets the user continue with an empty value, or one flow of the app doesn't fill it.", [["P", "Don't let the user continue while the field is empty, and check it before you call vivo."]]],
    LOGIN_NAME: [FIX, "P", 1, 0, "p", "Partner uses a company name that vivo doesn't know", "companyName not registered", "The company name in the request isn't the one vivo registered.", "COMPANY_NAME_IS_NOT_EXISTS. companyName is case-sensitive.", [["P", "Send companyName exactly as vivo shared it."], ["H", "Check the name in vWork → EMI configuration → Company configuration."]]],
    LOGIN_PASS: [FIX, "P", 1, 0, "p", "Wrong password or missing right of the partner", "Credentials or API right refused", "vivo refused the partner's login for this service.", "INSUFFICIENT_PERMISSION (new) or -1 (old): password of another environment, or the company has no right for this API.", [["P", "Check that the password belongs to this environment (UAT and production are different)."], ["H", "Check that the company may use this API in vWork."]]],
    IMEI_FORMAT: [FIX, "P", 1, 0, "p", "IMEI doesn't have 15 digits", "imei length / characters", "The number sent isn't a complete IMEI.", "The imei field must have exactly 15 digits for phones.", [["P", "Accept only 15 digits and let the store scan the barcode."]]],
    IMEI_TYPO: [FIX, "R", 1, 0, "p", "IMEI was typed wrong", "Check digit (Luhn) fails, or corrected right after", "One or two digits were wrong. In many cases the store corrected them and it passed.", "The number fails the check digit, or the same store passed minutes later with an IMEI that differs in 1–2 digits.", [["P", "Check the last digit (Luhn) on the screen before you call vivo, and offer scanning."], ["R", "Scan the IMEI instead of typing it."]]],
    IMEI2: [FIX, "P", 1, 0, "p", "IMEI 2 was used instead of IMEI 1", "Second IMEI of the phone was sent", "The store scanned the second IMEI. vivo works with IMEI 1.", "The neighbouring number (IMEI 1) of the same phone passed.", [["P", "Ask for IMEI 1 on the screen. If vivo doesn't know the number, tell the store to scan the other barcode."]]],
    IMEI_UNKNOWN: [FIX, "S", 2, 0, "s", "vivo's system doesn't know this IMEI", "Valid IMEI without a sell-in record at vivo", "The number is a correct IMEI, but vivo has no sale of it to a distributor.", "BI_IMEI_NOT_EXIST with a valid check digit.", [["S", "Check the sell-in of the phone with the distributor."], ["H", "If the sell-in is there, send the IMEIs to vivo IT."]]],
    BLACKLIST: [REF, "H", 1, 0, "p", "Phone is on vivo's blacklist", "IMEI_IN_BLACK_LIST", "vivo has blocked this phone for offers.", "vWork → EMI configuration → Serial number blacklist.", [["H", "Check the reason in the blacklist if the store disagrees."]]],
    ACT_RULE: [REF, "N", 1, 0, "p", "Phone was activated too early or too long ago", "ACTIVATION_TIME_ERROR / EXPIRED", "The activation date doesn't fit the rule of this offer.", "The limit is in vWork → EMI configuration → Allowed activation time.", [["R", "Use a sealed phone, or send the bill if the activation date is wrong."]]],
    COMPANY_CFG: [FIX, "H", 1, 0, "p", "Partner's set-up in vWork is not complete", "BUSINESS_PROCESS_CODE_INVALID", "A setting of this partner in vWork is missing or wrong.", "vWork → EMI configuration → Company configuration.", [["H", "Complete the company configuration in vWork."]]],
    REL_NOTHING: [FIX, "P", 1, 1, "p", "Release was sent for a phone that wasn't blocked", "Release without a block", "There was nothing to release.", "No successful process call of this IMEI in the loaded logs.", [["P", "Send a release only for phones that you approved before."]]],
    REL_OTHER: [FIX, "P", 1, 0, "p", "Release was sent by a partner that didn't approve the phone", "Release with another companyName than the block", "Only the partner that approved a phone can release it.", "The block belongs to another company.", [["P", "Send the release with the company name that approved the phone."]]],
    REL_OLD: [FIX, "T", 3, 0, "", "Approved through the old API, can't be released through the new one", "Block in the old system, release in the new API → not found", "The phone was approved in the old system. The new API doesn't know this approval, so the customer's phone stays blocked.", "Successful GetIMEIInfo_NEW in the old log, releaseInstallment in the new log answers BUSINESS_NOT_EXIST.", [["T", "Move the open blocks of the old system to vWork, or let releaseInstallment also release old blocks, before the old APIs are switched off."], ["H", "Until vivo IT has moved them, release these phones in the IMEI Query System."]]],
    REL_LOST: [TEC, "T", 2, 0, "", "vivo didn't find an approval it had confirmed", "process succeeded, release answers “not processed”", "The approval was confirmed, but the release says there is none.", "Successful process call of the same company in the same system, then BUSINESS_NOT_EXIST on release.", [["T", "Check if the successful process call was really saved (time and IMEIs in the list)."]]],
    REL_TWICE: [INF, "N", 1, 1, "p", "Release was sent again", "Already released", "Harmless: the phone was already released.", "Treat it as success in the partner's system.", [["P", "Treat “already released” as success."]]],
    FREE: [INF, "N", 1, 0, "p", "Phone is free, no EMI on it", "IMEI_BUSINESS_NOT_EXIST", "Harmless: the answer says that the phone has no EMI yet.", "Not an error for a check.", []],
    SIGN: [FIX, "P", 2, 0, "p", "Security signature of the request is wrong", "gwSignature refused (403)", "vivo's gateway couldn't confirm who sent the request.", "Wrong secret, other body than signed, or an old timestamp. The API fix desk recomputes the signature and names the mistake.", [["P", "Send one full cURL of a failed call; the API fix desk names the exact mistake."]]],
    INCIDENT: [TEC, "T", 2, 0, "i", "vivo's service had a problem", "Service errors for several partners at the same time", "Several partners failed at the same time, so the problem was at vivo.", "Errors of the service itself (time-out, unavailable, exception) in the same minutes for more than one company.", [["T", "Check the server and gateway logs for these minutes and tell us the cause and the correction."], ["H", "Tell the partners that it was on vivo's side and that they can try again."]]],
    SVC_ONE: [TEC, "T", 2, 0, "", "Single service errors", "Service error without a general incident", "Single requests ended with a service error.", "Time-out, unavailable or exception, not at the same time for several partners.", [["T", "Check these requests in the server log (time and IMEI in the list)."], ["P", "Try once more after 5 seconds; if it was a process call, check with query first."]]],
    NO_ANSWER: [NOA, "T", 2, 0, "", "vivo's log has no answer", "Response empty in the EMI log", "The log shows a request without an answer.", "The response field of the log is empty: the service stopped before answering, or the answer wasn't logged.", [["T", "Check why no response was logged for these requests."]]],
    OTHER: [CHK, "?", 2, 0, "p", "Reason not known yet", "Error text without a rule", "This message isn't in vivo's error list.", "Unknown message: ask vivo IT for its meaning. The tool then learns it.", [["H", "Ask vivo IT what this message means."]]]
  };
  // Chinese titles and requests for vivo IT (causes that need vivo's developers, or an answer from them)
  var ZH = {
    DUP_SLOW: ["首次响应过慢导致重复请求", "同一合作方对同一 IMEI 重复发送相同请求时，请返回成功（幂等处理）；并将 process 接口耗时控制在 3 秒以内。"], DUP_DOUBLE: ["短时间内重复提交", "同一合作方重复发送相同请求时，请返回成功（幂等处理）。"],
    REL_NOEFFECT: ["解绑成功后仍显示已锁定", "请排查解绑成功后锁定状态未清除的原因（缓存或更新延迟）。"], STUCK: ["请求一直处于“处理中”", "请清除这些 IMEI 残留的“处理中”状态，并为该状态设置自动超时。"], REL_OLD: ["旧接口锁定的 IMEI 无法通过新接口解绑", "请在旧接口停用前，将旧系统中未解绑的数据迁移到 vWork，或让 releaseInstallment 支持解绑旧系统的锁定记录。"],
    REL_LOST: ["process 返回成功，但解绑时查无记录", "请核实这些 process 成功请求是否已实际落库（时间和 IMEI 见清单）。"], INCIDENT: ["服务异常（多个合作方同时失败）", "请查看以下时间段的服务与网关日志，告知原因及修复措施。"], SVC_ONE: ["个别请求返回服务异常", "请根据时间和 IMEI 查询以下请求的服务日志。"], NO_ANSWER: ["日志中没有返回内容", "请排查以下请求为何没有记录返回结果。"], OTHER: ["未知错误信息", "请说明以下错误信息的含义及处理方式。"], IMEI_UNKNOWN: ["系统中不存在该 IMEI", "请核实以下 IMEI 是否已有出库记录但未同步到 vWork。"], PERM_MODEL: ["机型未配置分期产品", "请确认该机型的分期产品配置。"]
  };
  var CID = Object.keys(C), CX = {}; CID.forEach(function (k, i) { CX[k] = i + 1; });   // 0 = no cause (the call passed)
  function cause(i) { var k = typeof i === "number" ? CID[i - 1] : i, c = C[k]; return c ? { id: k, cat: c[0], own: c[1], eff: c[2], van: c[3], gk: c[4], m: c[5], d: c[6], why: c[7], tech: c[8], fix: c[9], zh: ZH[k] || null } : null; }

  // ---------------------------------------------------------------- reading the error
  var EC = { BUSINESS_TYPE_ALREADY_EXIST: "ALREADY", BUSINESS_IS_PROCESSING: "BUSY", BUSINESS_MUTEX_CONFLICT: "MUTEX", IMEI_NOT_BELONG_DEALER: "DEALER", CHOOSE_STORE_RETAILER_DIFFERENT_IMEI_RETAILER: "DEALER", IMEI_NOT_IN_RETAIL_OR_STORE: "STOCK", IMEI_MODEL_NOT_MATCH_MODEL: "MODEL", AGENCY_PERMISSION_NOT_EXIST: "PERM", IMEI_PRODUCT_NOT_IN_AGENCY_PERMISSION: "PERM", EMI_PRODUCT_NOT_EXIST: "PROD", IMEI_MODEL_NOT_IN_EMI_PRODUCT: "PROD", CHECK_PARAM_MISSING: "PARAM", COMPANY_NAME_IS_NOT_EXISTS: "COMPANY", INSUFFICIENT_PERMISSION: "AUTH", BI_IMEI_NOT_EXIST: "NOIMEI", IMEI_IN_BLACK_LIST: "BLACK", ACTIVATION_TIME_ERROR: "ACT", ACTIVATION_TIME_EXPIRED: "ACT", BUSINESS_PROCESS_CODE_INVALID: "PROC", BUSINESS_NOT_EXIST: "NOBIZ", BUSINESS_ALREADY_RELEASED: "RELD", BUSINESS_TYPE_ALREADY_RELEASE: "RELD", IMEI_BUSINESS_NOT_EXIST: "FREE" };
  var RX = [
    [/black\s*-?list/i, "BLACK"], [/sign\s+is\s+not|check\s+sign|signature|invalid\s+sign/i, "SIGN"],
    [/already\s+(been\s+)?(un-?flag|releas|unblock|unbound|unbund)|has\s+been\s+(unbound|unbundled|released)|do\s+not\s+repeat\s+the\s+operation/i, "RELD"], [/not\s+eligible\s+for\s+un-?block|cancellation\s+failed|transaction\s+has\s+not\s+yet\s+been\s+processed/i, "NOBIZ"],
    [/already\s*(been\s*)?(sold|block|process|exist|used|done|flag)|emi\s*done|do\s+not\s+process\s+it\s+again/i, "ALREADY"], [/in\s+progress|being\s+processed/i, "BUSY"], [/mutual|offer\s+not\s+applicable|mutex/i, "MUTEX"],
    [/dealer\s*code|different\s+retailer|cross.?store|not\s+belong\s+to\s+the\s+(current\s+)?(store|dealer|retailer)/i, "DEALER"], [/not\s+in\s+(an?\s+)?(in-?\s*)?stock|in-?stock\s+status|warehouse|imei\s+stock/i, "STOCK"],
    [/mis-?match|model.{0,20}(not|doesn.?t)\s*match/i, "MODEL"], [/missing|mandatory|required\s+(information|field|param)|(cannot|must\s+not|can.?t)\s+be\s+(null|empty|blank)/i, "PARAM"],
    [/model.{0,60}not.{0,24}(eligib|permi|allow|configur|exist)|product\s+configuration|permission\s+configuration/i, "PERM"], [/company\s+name\s+does\s+not\s+exist/i, "COMPANY"],
    [/invalid\s+business\s+partner|invalid\s+(user|credential|login)|wrong\s+(user|password)|password|authentic|unauthori[sz]ed|not\s+have\s+permission|access\s+denied/i, "AUTH"],
    [/no\s+longer\s+eligible|exceeded\s+the\s+activation|activation\s+time|already\s+activated/i, "ACT"], [/(imei|serial).{0,40}(incorrect|invalid|not\s+exist|not\s+found|wrong)|(invalid|wrong)\s+(imei|serial)/i, "NOIMEI"],
    [/circuit|unavailable|\bbusy\b|time[d ]*\s*-?out|exception|internal\s+(server\s+)?error|system\s+error|server\s+error|gateway|connection|throwable|\b5\d\d\b/i, "SVC"], [/eligible\s+for\s+emi|has\s+not\s+been\s+processed/i, "FREE"]
  ];
  function clsOf(old, ec, err, code) {
    if (ec && EC[ec]) return EC[ec]; if (old && /-1$/.test(code)) return "AUTH";
    if (old && /^ResponseCode \d+$/.test(err)) return "NOTXT";   // Flag and the unblock APIs send only a code: the phone's other calls tell why
    for (var i = 0; i < RX.length; i++) if (RX[i][0].test(err)) return RX[i][1];
    if (/^403$/.test(code)) return "SIGN"; if (/^5\d\d$/.test(code)) return "SVC"; return "OTHER";
  }
  // ---------------------------------------------------------------- names
  var PN = [[/bajaj|^bfl\b/i, "Bajaj Finance"], [/pine\s*-?labs?/i, "Pine Labs"], [/pay\s*tm/i, "Paytm"], [/razor|ezetap/i, "Razorpay"], [/innoviti/i, "Innoviti"], [/benow/i, "Benow"], [/^tvs/i, "TVS Credit"], [/^hdb/i, "HDB Financial"], [/idfc/i, "IDFC First"], [/^dmi/i, "DMI Finance"], [/cifcl|chola/i, "Chola (CIFCL)"], [/home\s*credit|^hc(vivo|\b)/i, "Home Credit"], [/poonawalla|^pfl\b/i, "Poonawalla (PFL)"], [/icici/i, "ICICI"], [/garantie/i, "Garantie"], [/one\s*assist/i, "OneAssist"], [/yaa?ntr/i, "Yaantra"], [/cashify/i, "Cashify"], [/rocket/i, "Rocket ID"]];
  function partnerName(raw, alias) { var s = String(raw || "").trim(); if (!s) return ""; if (alias && alias[s.toLowerCase()]) return alias[s.toLowerCase()]; for (var i = 0; i < PN.length; i++) if (PN[i][0].test(s)) return PN[i][1]; return s; }
  var ON = { getimeiinfowithnoblock_new: "queryInstallment", getimeiinfowithnoblock: "queryInstallment", getimeiinfo_new: "processInstallment", getimeiinfo: "processInstallment", updateimeiinfo: "releaseInstallment", flag02: "processTradeIn", getimeiinfo_retailer: "processTradeInRetail", getimeiactivation: "processServiceProtection", getimeisoldstatus: "processBuyback" };
  var BZ = ["Installment", "Trade-in", "Service protection", "Buyback", "Offers", "Other"];
  function apiMeta(name) {   // the same rules as the API logs tool: 1 = query, 2 = process, 3 = release
    var a = String(name || "").trim(), l = a.toLowerCase(), nn = ON[l] || a, rel = /release|unblock|updateimeiinfo|unflag|updateimeiflag|cancel/i.test(a), q = !rel && /query|noblock|getimeisold|getimeiinformation|emiserialcodecheck|authentication|discount/i.test(a);
    var blk = !rel && !q && (/^process(installment|tradein|tradeinretail|serviceprotection)$|^getimeiinfo(_new|_retailer)?$|^flag(0?\d)?$|^getimeiactivation$/i.test(a) || /block/i.test(a));
    var b = /tradein|flag0?2|retailer/i.test(nn) ? 1 : /serviceprotection/i.test(nn) ? 2 : /buyback/i.test(nn) ? 3 : /student|enterprise/i.test(nn) ? 4 : /installment/i.test(nn) || /^(flag|unblockimei)$/i.test(a) ? 0 : 5;
    return { n: a, nn: nn, kind: rel ? 3 : /student|enterprise/i.test(a) ? 4 : q ? 1 : blk || /process|install/i.test(a) ? 2 : 0, blk: blk, biz: b, int: /^(retailemiwriter|emiserialcodecheck)$/i.test(a) };
  }
  var ST = { BR: "Bihar", GJ: "Gujarat", AP: "Telangana (AP & TS)", TS: "Telangana (AP & TS)", TG: "Telangana (AP & TS)", NE: "North East", DL: "Delhi", UP: "Uttar Pradesh", RJ: "Rajasthan", PB: "Punjab", HR: "Haryana", HP: "Himachal Pradesh", JK: "Jammu & Kashmir", UK: "Uttarakhand", UT: "Uttarakhand", MP: "Madhya Pradesh", CG: "Chhattisgarh", CT: "Chhattisgarh", OD: "Odisha", OR: "Odisha", WB: "West Bengal", JH: "Jharkhand", KA: "Karnataka", KL: "Kerala", TN: "Tamil Nadu", GA: "Goa", AS: "Assam", CH: "Chandigarh", MHA: "Maharashtra - Aurangabad", MHN: "Maharashtra - Nagpur", MHM: "Maharashtra - Mumbai", MHP: "Maharashtra - Pune" };
  function stateOf(v) { var p = String(v == null ? "" : v).trim().toUpperCase().replace(/[^A-Z0-9]/g, ""); if (!/^[A-Z]{2}/.test(p)) return ""; if (p.slice(0, 2) === "MH") return ST[p.slice(0, 3)] || "Maharashtra"; return ST[p.slice(0, 2)] || p.slice(0, 2); }
  function famOf(m) { return String(m || "").replace(/\(.*$/, "").replace(/\b\d{1,2}\s*(gb)?\s*[+\/]\s*\d{2,4}\s*(gb)?.*$/i, "").replace(/\b\d{1,4}\s*(gb|tb)\b.*$/i, "").replace(/^vivo\s+/i, "").replace(/\s+/g, " ").trim(); }
  function normD(v) { return String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, ""); }
  function normM(v) { return String(v || "").toLowerCase().replace(/vivo|gb|ram|rom|\s|[^a-z0-9]/g, ""); }
  function luhn(s) { var t = 0; for (var i = 0; i < s.length; i++) { var n = +s[s.length - 1 - i]; if (i % 2) { n *= 2; if (n > 9) n -= 9; } t += n; } return t % 10 === 0; }
  function fields(err, nt) {   // which parameter is missing — from vivo's message, else from the request itself
    var F = [], add = function (f) { if (f && F.indexOf(f) < 0) F.push(f); }, m, rx = /\b(companyName|password|imei|modelName|scheme|financeAmount|dealerCode|oldPhoneBrand|oldPhoneModel|plan|isRocketIdAuthenticated|strUID|strPwd|strIMEI)\b/gi, KN = { companyname: "companyName", password: "password", imei: "imei", modelname: "modelName", scheme: "scheme", financeamount: "financeAmount", dealercode: "dealerCode", oldphonebrand: "oldPhoneBrand", oldphonemodel: "oldPhoneModel", plan: "plan", isrocketidauthenticated: "isRocketIdAuthenticated", struid: "strUID", strpwd: "strPwd", strimei: "strIMEI" };
    while ((m = rx.exec(err))) add(KN[m[1].toLowerCase()]); if (!F.length) { rx = /(\w+) missing \/ empty in the request/g; while ((m = rx.exec(nt))) add(m[1]); } return F.sort().join(" + ");
  }

  // ---------------------------------------------------------------- the table
  function Dic() { var m = new Map([["", 0]]), v = [""]; return { v: v, id: function (s) { s = s == null ? "" : String(s); var i = m.get(s); if (i === undefined) { i = v.length; v.push(s); m.set(s, i); } return i; }, get: function (s) { return m.get(s); } }; }
  var DK = ["p", "a", "e", "k", "c", "m", "d", "nt"];
  function table(parts, max) {   // parts: [{ src: "new"|"old", recs: [records] | X: opened packed read, keep: (row) → bool }]
    var N = 0, cut = false; max = Math.min(max || 2000000, 2097000); parts = parts.filter(function (P) { var n = P.X ? P.X.n : (P.recs || []).length; P.n = Math.max(0, Math.min(n, max - N)); if (P.n < n) cut = true; N += P.n; return P.n; });
    var T = { n: 0, im: new Float64Array(N), t: new Uint32Array(N), st: new Uint8Array(N), du: new Uint16Array(N), p: new Uint16Array(N), a: new Uint8Array(N), e: new Uint32Array(N), k: new Uint16Array(N), c: new Uint16Array(N), m: new Uint16Array(N), d: new Uint32Array(N), nt: new Uint16Array(N), s: new Uint8Array(N), r: new Uint8Array(N), ri: new Uint32Array(N), q: new Uint32Array(N), amt: new Float32Array(N), xs: {}, parts: parts, cut: cut }, D = {}, base = 0; DK.forEach(function (k) { D[k] = Dic(); });
    parts.forEach(function (P, r) {
      var X = P.X, R = P.recs, n = P.n, s = P.src === "old" ? 1 : 0, i, j, w, M = null; if (r > 254) return;
      if (X) { M = {}; DK.forEach(function (k) { M[k] = X.N[k].map(function (v) { return D[k].id(v); }); }); }
      var t0 = X ? X.t[0] : R[0].ts, t1 = X ? X.t[n - 1] : R[n - 1].ts, desc = t0 >= t1, k0 = P.keep;
      for (i = 0; i < n && T.n < N; i++) {
        if (k0 && !k0(X ? i : R[i])) continue; j = T.n++;
        if (X) {
          T.im[j] = X.im[i]; if (!X.im[i] || i in X.xi) { w = X.imei(i); if (w) { T.im[j] = 0; T.xs[j] = w; } }
          T.t[j] = X.t[i]; T.st[j] = X.st[i]; T.du[j] = X.du[i]; T.p[j] = M.p[X.p[i]]; T.a[j] = M.a[X.a[i]]; T.e[j] = M.e[X.e[i]]; T.k[j] = M.k[X.k[i]]; T.c[j] = M.c[X.c[i]]; T.m[j] = M.m[X.m[i]]; T.d[j] = M.d[X.d[i]]; T.nt[j] = M.nt[X.nt[i]];
        } else {
          var x = R[i], im = String(x.imei || ""); if (/^[1-9]\d{0,14}$/.test(im)) T.im[j] = +im; else if (im) T.xs[j] = im;
          T.t[j] = x.ts || 0; T.st[j] = x.st === "ok" ? 0 : x.st === "fail" ? 1 : 2; T.du[j] = x.dur == null || isNaN(x.dur) ? 65535 : Math.min(65534, Math.round(x.dur * 100)); T.p[j] = D.p.id(x.partner); T.a[j] = D.a.id(String(x.api || "").trim()); T.e[j] = D.e.id(x.st === "fail" ? x.err : x.msg || ""); T.k[j] = D.k.id(x.ec); T.c[j] = D.c.id(x.code); T.m[j] = D.m.id(x.model); T.d[j] = D.d.id(x.dealer); T.nt[j] = D.nt.id(x.nt || "");
          var fa = x.q && x.q.financeAmount; if (fa != null) { fa = +String(fa).replace(/[^\d.]/g, ""); if (fa > 0 && fa < 1e7) T.amt[j] = fa; }
        }
        T.s[j] = s; T.r[j] = r; T.ri[j] = i; T.q[j] = base + (desc ? n - 1 - i : i);
      }
      base += n;
    });
    T.D = {}; DK.forEach(function (k) { T.D[k] = D[k].v; }); return T;
  }
  function imei(T, i) { return T.im[i] ? String(T.im[i]) : T.xs[i] || ""; }

  // ---------------------------------------------------------------- EMI validation detail: what vWork knows about an IMEI
  function evd(rows, C, sec) {   // C: { imei, imei2, dealer, model, finance, date, act } column numbers · sec: date text → seconds since 2000
    var M = new Map(), I2 = new Map(), g = function (r, i) { return i >= 0 && r[i] != null ? String(r[i]).trim() : ""; }, n = 0;
    rows.forEach(function (r) {
      var im = g(r, C.imei).replace(/\D/g, ""), i2 = g(r, C.imei2).replace(/\D/g, ""); if (!/^\d{15}$/.test(im)) return; n++; if (/^\d{15}$/.test(i2) && i2 !== im) I2.set(+i2, +im);
      var x = { d: g(r, C.dealer), m: g(r, C.model), f: g(r, C.finance), t: sec(g(r, C.date)) || 0, act: sec(g(r, C.act)) || 0 }, o = M.get(+im); if (!o) M.set(+im, x); else { if (x.t && (!o.t || x.t < o.t)) { var act = o.act || x.act; o = Object.assign(o, x); o.act = act; } else if (!o.act) o.act = x.act; o.n = (o.n || 1) + 1; }
    });
    return { n: n, get: function (im) { return M.get(im); }, first: function (im) { return I2.get(im) || 0; }, size: M.size };
  }

  // ---------------------------------------------------------------- the analysis
  function analyse(T, EV, opt) {
    opt = opt || {}; var n = T.n, D = T.D, i, j, g, x, b, z, k, slow = (opt.slow || SLOW) * 100, A = { T: T, EV: EV || null, opt: opt, n: n };
    // names of partners, APIs, states, model families
    var P = Dic(), S = Dic(), F = Dic(), pOf = new Uint16Array(D.p.length), sOf = new Uint8Array(D.d.length), fOf = new Uint16Array(D.m.length), AM = D.a.map(apiMeta);
    for (i = 0; i < D.p.length; i++) pOf[i] = P.id(partnerName(D.p[i], opt.alias)); for (i = 0; i < D.d.length; i++) sOf[i] = S.id(stateOf(D.d[i])); for (i = 0; i < D.m.length; i++) fOf[i] = F.id(famOf(D.m[i]));
    var dn = D.d.map(normD), mn = D.m.map(normM); A.P = P.v; A.S = S.v; A.F = F.v; A.AM = AM; A.pOf = pOf; A.sOf = sOf; A.fOf = fOf;
    // every IMEI gets a number; the calls of each IMEI, oldest first
    var U = new Float64Array(n + 1), u = 0, srt = T.im.slice(0, n).sort(); for (i = 0; i < n; i++) if (srt[i] && (i === 0 || srt[i] !== srt[i - 1])) U[++u] = srt[i]; srt = null; U = U.slice(0, u + 1);
    var find = function (v) { var lo = 1, hi = u; while (lo <= hi) { var m = (lo + hi) >> 1; if (U[m] === v) return m; if (U[m] < v) lo = m + 1; else hi = m - 1; } return 0; };
    var gi = new Uint32Array(n), K = u + 1, OD = new Map(), odd = []; for (i = 0; i < n; i++) { if (T.im[i]) gi[i] = find(T.im[i]); else if (T.xs[i]) { x = T.xs[i]; k = OD.get(x); if (k === undefined) { k = K++; OD.set(x, k); odd.push(x); } gi[i] = k; } }
    var KY = new Float64Array(n); for (i = 0; i < n; i++) KY[i] = T.t[i] * 2097152 + T.q[i]; var idx = new Uint32Array(n);
    (function () { var Q = new Uint32Array(T.parts.reduce(function (a, p) { return a + p.n; }, 1)); for (i = 0; i < n; i++) Q[T.q[i]] = i; KY.sort(); for (i = 0; i < n; i++) idx[i] = Q[KY[i] % 2097152]; })(); KY = null;
    var drop = new Uint8Array(n), nInt = 0, nDup = 0; for (i = 0; i < n; i++) if (AM[T.a[i]].int) { drop[i] = 1; nInt++; }
    var off, O, lay = function () { off = new Uint32Array(K + 2); for (i = 0; i < n; i++) if (!drop[i]) off[gi[i] + 1]++; for (i = 1; i <= K + 1; i++) off[i] += off[i - 1]; var pos = off.slice(), m = off[K]; O = new Uint32Array(m); for (i = 0; i < n; i++) { j = idx[i]; if (!drop[j]) O[pos[gi[j]]++] = j; } };
    lay();
    var many = [0, 0]; T.parts.forEach(function (p) { many[p.src === "old" ? 1 : 0]++; });
    if (many[0] > 1 || many[1] > 1) {   // two reads of the same days: the same call counts once
      var twin = new Set(); for (g = 1; g < K; g++) for (i = off[g] + 1; i < off[g + 1]; i++) { x = O[i]; for (j = i - 1; j >= off[g] && T.t[O[j]] === T.t[x]; j--) { z = O[j]; if (!drop[z] && T.r[z] !== T.r[x] && T.s[z] === T.s[x] && T.a[z] === T.a[x] && T.p[z] === T.p[x] && T.st[z] === T.st[x] && T.e[z] === T.e[x] && !twin.has(z)) { twin.add(z); drop[x] = 1; nDup++; break; } } }
      if (nDup) lay();
    }
    A.K = K; A.U = U; A.odd = odd; A.gi = gi; A.off = off; A.O = O; A.nInt = nInt; A.nDup = nDup; A.im = function (g) { return g <= u ? String(U[g] || "") : odd[g - u - 1] || ""; };
    var R = new Uint32Array(O.length), rn = 0; for (i = 0; i < n; i++) if (!drop[idx[i]]) R[rn++] = idx[i]; A.R = R; A.t0 = 0; for (i = 0; i < rn && !A.t0; i++) A.t0 = T.t[R[i]]; A.t1 = rn ? T.t[R[rn - 1]] : 0;

    // what the successful calls prove
    var nd = D.d.length, nm = D.m.length, dOk = new Uint32Array(nd), dG = new Uint32Array(nd), mOk = new Uint32Array(nm), mG = new Uint32Array(nm), rOk = new Uint32Array(D.p.length), pd = new Map(), pm = new Map(), pms = new Map(), tac = new Map(), tacM = new Map(), pdT = new Map();
    var hit = function (M, key, t, g) { var o = M.get(key); if (!o) { M.set(key, { n: 1, g: g, a: t, z: t }); return; } if (o.g !== g) { o.n++; o.g = g; } if (t < o.a) o.a = t; if (t > o.z) o.z = t; };
    for (g = 0; g < K; g++) for (i = off[g]; i < off[g + 1]; i++) {
      x = O[i]; if (T.st[x]) continue; rOk[T.p[x]]++; var kd = AM[T.a[x]].kind; if (kd !== 1 && kd !== 2) continue; var p = pOf[T.p[x]], d = T.d[x], m = T.m[x], t = T.t[x];
      if (d) { if (dG[d] !== g + 1) { dG[d] = g + 1; dOk[d]++; } hit(pd, p * 4194304 + d, t, g); if (g) { k = p * 4194304 + d; z = pdT.get(k); if (!z) pdT.set(k, z = []); z.push(t * 2097152 + g); } }
      if (m) { if (mG[m] !== g + 1) { mG[m] = g + 1; mOk[m]++; if (g && g <= u && U[g] >= 1e14) { k = Math.floor(U[g] / 1e7); z = tac.get(k * 65536 + m); tac.set(k * 65536 + m, (z || 0) + 1); if (!z) { z = tacM.get(k); if (z) z.push(m); else tacM.set(k, [m]); } } } hit(pm, p * 65536 + m, t, g); if (sOf[d]) hit(pms, (p * 65536 + m) * 256 + sOf[d], t, g); }
    }
    // class of every error
    var CLM = new Map(), clOf = function (x) { var key = (T.e[x] * 65536 + T.k[x]) * 65536 + T.c[x] + (T.s[x] ? 0.5 : 0), c = CLM.get(key); if (c === undefined) CLM.set(key, c = clsOf(T.s[x], D.k[T.k[x]], D.e[T.e[x]], D.c[T.c[x]])); return c; };
    var dFail = new Uint32Array(nd), pf = new Map(); dG.fill(0); for (g = 1; g < K; g++) for (i = off[g]; i < off[g + 1]; i++) { x = O[i]; if (T.st[x] !== 1) continue; k = clOf(x); if (k === "PERM" || k === "PROD") { hit(pf, (pOf[T.p[x]] * 65536 + T.m[x]) * 256 + sOf[T.d[x]], T.t[x], g); continue; } if (T.d[x] && dG[T.d[x]] !== g && (k === "DEALER" || k === "STOCK")) { dG[T.d[x]] = g; dFail[T.d[x]]++; } }

    // ⏱ incidents: 10-minute windows in which the service itself failed
    var BW = 600, W = new Map(), tecN = 0; for (i = 0; i < rn; i++) { x = R[i]; if (!T.t[x] || T.s[x] && T.st[x] === 2) continue; k = Math.floor(T.t[x] / BW); var w = W.get(k); if (!w) W.set(k, w = { k: k, n: 0, f: 0, P: new Map() }); w.n++; var pp = pOf[T.p[x]], q = w.P.get(pp); if (!q) w.P.set(pp, q = [0, 0]); q[0]++; if (T.st[x] === 2 || T.st[x] === 1 && clOf(x) === "SVC") { w.f++; q[1]++; tecN++; } }
    var base = rn ? tecN / rn : 0, INC = [], cur = null; Array.from(W.keys()).sort(function (a, c) { return a - c; }).forEach(function (k) { var w = W.get(k), bad = w.f >= 5 && w.f / w.n >= Math.max(0.12, Math.min(0.6, base * 3)), pb = 0; if (!bad) return; if (cur && k - cur.k1 <= 2) { cur.k1 = k; cur.W.push(w); } else INC.push(cur = { k0: k, k1: k, W: [w] }); });
    INC.forEach(function (I, ix) {   // who is hit: several partners = vivo's side, one partner = its own line
      var M = new Map(); I.n = 0; I.f = 0; I.W.forEach(function (w) { I.n += w.n; I.f += w.f; w.P.forEach(function (v, p) { var q = M.get(p); if (!q) M.set(p, q = [0, 0]); q[0] += v[0]; q[1] += v[1]; }); });
      var act = 0, hitN = 0; M.forEach(function (v) { if (v[0] >= 3) { act++; if (v[1] / v[0] >= 0.1) hitN++; } }); I.P = M; I.act = act; I.hit = hitN; I.all = hitN >= 2 && hitN / Math.max(1, act) >= 0.5; I.t0 = I.k0 * BW; I.t1 = (I.k1 + 1) * BW; I.id = ix; delete I.W;
    }); A.INC = INC; var incAt = new Map(); INC.forEach(function (I) { for (var k = I.k0; k <= I.k1; k++) incAt.set(k, I); });

    // 🎯 the cause of every failed call
    var cs = new Uint8Array(n), ev = new Uint8Array(n), ky = new Uint32Array(n), KD = [null], KM = new Map(), cat = new Uint8Array(n), wait = new Uint32Array(n);
    A.cs = cs; A.ev = ev; A.ky = ky; A.KD = KD; A.cat = cat; A.wait = wait;
    var set = function (x, id, e, o) { cs[x] = CX[id]; ev[x] = e; cat[x] = C[id][0]; var s = id; if (o) for (var f in o) if (f[0] !== "_") s += "|" + f + o[f]; var i = KM.get(s); if (i === undefined) { i = KD.length; KD.push(Object.assign({ c: CX[id] }, o || {})); KM.set(s, i); } ky[x] = i; };
    var NN = new Map(), pn = new Uint16Array(P.v.length + 64); for (i = 0; i < pn.length; i++) pn[i] = i; A.pn = pn;
    var cand = [], pairD = new Map(), pairM = new Map(), prm = [], paN = new Map(); for (i = 0; i < rn; i++) { x = R[i]; k = pOf[T.p[x]] * 256 + T.a[x]; paN.set(k, (paN.get(k) || 0) + 1); }
    var pairHit = function (M, k, g) { var o = M.get(k); if (!o) M.set(k, [1, g]); else if (o[1] !== g) { o[0]++; o[1] = g; } };
    for (g = 0; g < K; g++) {
      b = off[g]; z = off[g + 1]; var L = z - b, bl = [-1, -1, -1, -1, -1, -1], rl = [-1, -1, -1, -1, -1, -1], big = L > 400, nx = null;
      if (!g) { for (i = b; i < z; i++) alone(O[i]); continue; }
      var bad = false; for (i = b; i < z; i++) if (T.st[O[i]]) { bad = true; break; } if (!bad) continue;
      for (i = b; i < z; i++) {
        x = O[i]; var am = AM[T.a[x]], bz = am.biz; if (T.st[x] === 0) { if (am.kind === 3) { rl[bz] = i; bl[bz] = -1; } else if (am.blk) { bl[bz] = i; } continue; }
        if (T.st[x] === 2) { none(x); continue; }
        one(i, x, am, bz);
      }
    }
    function nextOk(i, z, p, lim) { for (var j = i + 1, c = 0; j < z && c < (lim || 300); j++, c++) { var y = O[j]; if (T.st[y]) continue; var kd = AM[T.a[y]].kind; if (kd !== 1 && kd !== 2) continue; if (p < 0 || pOf[T.p[y]] === p) return j; } return -1; }
    function prevOk(i, b, p) { for (var j = i - 1, c = 0; j >= b && c < 300; j--, c++) { var y = O[j]; if (T.st[y]) continue; var kd = AM[T.a[y]].kind; if (kd !== 1 && kd !== 2) continue; if (p < 0 || pOf[T.p[y]] === p) return j; } return -1; }
    function common(x, cl, p) {   // causes that don't need the phone's other calls
      var d = T.d[x], raw = T.p[x], key;
      if (cl === "PARAM") { var f = fields(D.e[T.e[x]], D.nt[T.nt[x]]) || "a field"; prm.push([x, p, T.a[x], f]); return true; }
      if (cl === "COMPANY") { var rn = nearName(raw); set(x, "LOGIN_NAME", rOk[raw] ? 1 : 2, rn ? { p: p, raw: raw, rn: rn } : { p: p, raw: raw }); if (rn) pn[p] = pOf[rn]; return true; } if (cl === "AUTH") { set(x, "LOGIN_PASS", 1, { p: p, raw: raw, a: T.a[x] }); return true; } if (cl === "SIGN") { set(x, "SIGN", 1, { p: p }); return true; } if (cl === "PROC") { set(x, "COMPANY_CFG", 1, { p: p, raw: raw }); return true; } if (cl === "BLACK") { set(x, "BLACKLIST", 2, { p: p }); return true; } if (cl === "FREE") { set(x, "FREE", 2, { p: p }); return true; }
      if (cl === "SVC") { var I = incAt.get(Math.floor(T.t[x] / BW)); if (I && I.all) set(x, "INCIDENT", 2, { inc: I.id }); else set(x, "SVC_ONE", I ? 1 : 0, { p: p, e: T.e[x] }); return true; }
      if (cl === "OTHER") { set(x, "OTHER", 0, { p: p, e: T.e[x] }); return true; }
      if (cl === "DEALER" && !d) { set(x, "DEALER_EMPTY", 2, { p: p, a: T.a[x] }); return true; }
      return false;
    }
    function nearName(raw) {   // “ALPHA” → “Alpha Capital”, when exactly one name with successful calls fits
      if (NN.has(raw)) return NN.get(raw); var a = normD(D.p[raw]), best = 0, bs = 0, two = false; if (a.length >= 3) for (var i = 1; i < D.p.length; i++) { if (i === raw || !rOk[i]) continue; var b = normD(D.p[i]), sc = b === a ? 3 : b.length >= 3 && (b.indexOf(a) === 0 || a.indexOf(b) === 0) ? 2 : 0; if (!sc) continue; if (sc > bs) { bs = sc; best = i; two = false; } else if (sc === bs && pOf[i] !== pOf[best]) two = true; } if (two) best = 0; NN.set(raw, best); return best;
    }
    function none(x) { if (T.s[x]) { cat[x] = NOA; return; } var I = incAt.get(Math.floor(T.t[x] / BW)); if (I && I.all) set(x, "INCIDENT", 2, { inc: I.id }); else set(x, "NO_ANSWER", 0, null); }   // the old log often has no answer by design
    function alone(x) {   // a call without an IMEI: only the error itself can be judged
      if (T.st[x] === 0) return; if (T.st[x] === 2) return none(x); var p = pOf[T.p[x]], cl = clOf(x), d = T.d[x], s = sOf[d]; if (cl === "NOTXT") cl = "OTHER"; if (common(x, cl, p)) return;
      var q = { NOIMEI: ["IMEI_FORMAT", { p: p, len: 0 }], DEALER: ["DEALER_STOCK", { s: s, d1: d }], STOCK: ["STOCK_MISSING", { s: s, d1: d }], MODEL: ["MODEL_PICK", { p: p, m1: T.m[x] }], PERM: ["PERM_PARTNER", { p: p, m1: T.m[x], s: s }], PROD: ["PERM_MODEL", { p: p, m1: T.m[x], s: s }], ALREADY: ["HELD_BEFORE", { p: p }], BUSY: ["STUCK", { p: p }], MUTEX: ["MUTEX", { p: p }], ACT: ["ACT_RULE", { p: p }], NOBIZ: ["REL_NOTHING", { p: p }], RELD: ["REL_TWICE", { p: p }] }[cl]; if (q) set(x, q[0], cl === "NOIMEI" ? 2 : 0, q[1]); else set(x, "OTHER", 0, { p: p, e: T.e[x] });
    }
    function one(i, x, am, bz) {
      var p = pOf[T.p[x]], cl = clOf(x), d = T.d[x], m = T.m[x], s = sOf[d], t = T.t[x], y, j2, e, o, E, pr; if (cl === "NOTXT") cl = am.kind === 3 ? "NOBIZ" : bl[bz] >= 0 ? "ALREADY" : "OTHER"; if (common(x, cl, p)) return;
      if (cl === "ALREADY") {
        j2 = bl[bz]; if (j2 < 0) for (var h = 0; h < 6; h++) if (h !== bz && bl[h] >= 0 && (bz === 5 || h === 5)) j2 = bl[h];
        if (j2 >= 0) {
          y = O[j2]; pr = pOf[T.p[y]]; var gap = t - T.t[y], du = T.du[y], sl = du !== 65535 && du >= slow; wait[x] = gap;
          if (pr !== p) return set(x, "HELD_OTHER", 2, { p: p, q: pr }); if (am.kind === 1) return set(x, "QUERY_OWN", 2, { p: p });
          return set(x, sl && gap <= 300 ? "DUP_SLOW" : gap <= 10 ? "DUP_DOUBLE" : "DUP_LATER", 2, { p: p, a: T.a[x] });
        }
        if (rl[bz] >= 0) { wait[x] = t - T.t[O[rl[bz]]]; return set(x, "REL_NOEFFECT", wait[x] <= DAY ? 2 : 1, { p: p }); }
        E = EV && T.im[x] ? EV.get(T.im[x]) : null;
        if (E) { if (E.act && E.act < t) return set(x, "HELD_SOLD", 2, { p: p }); if (E.t && E.t < t && E.f) { pr = P.id(partnerName(E.f, opt.alias)); return pr === p ? set(x, "DUP_LATER", 1, { p: p, a: T.a[x] }) : set(x, "HELD_OTHER", 2, { p: p, q: pr }); } }
        return set(x, "HELD_BEFORE", 0, { p: p });
      }
      if (cl === "BUSY") { for (j2 = i - 1; j2 >= b && t - T.t[O[j2]] <= 30; j2--) return set(x, "PARALLEL", 2, { p: p, a: T.a[x] }); if (i + 1 < z && T.t[O[i + 1]] - t <= 5) return set(x, "PARALLEL", 2, { p: p, a: T.a[x] }); return set(x, "STUCK", 1, { p: p }); }
      if (cl === "MUTEX") { pr = -1; for (h = 0; h < 6; h++) if (h !== bz && bl[h] >= 0) pr = h; return set(x, "MUTEX", pr >= 0 ? 2 : 1, pr >= 0 ? { p: p, bz: pr, q: pOf[T.p[O[bl[pr]]]] } : { p: p }); }
      if (cl === "ACT") { E = EV && T.im[x] ? EV.get(T.im[x]) : null; if (E && E.act) wait[x] = Math.max(0, t - E.act); return set(x, "ACT_RULE", E && E.act ? 2 : 1, { p: p }); }
      if (cl === "NOBIZ") {
        if (rl[bz] >= 0 && bl[bz] < 0) return set(x, "REL_TWICE", 2, { p: p }); j2 = bl[bz];
        if (j2 >= 0) { y = O[j2]; pr = pOf[T.p[y]]; wait[x] = t - T.t[y]; if (T.s[y] !== T.s[x]) return set(x, "REL_OLD", 2, { p: p }); if (pr !== p) return set(x, "REL_OTHER", 2, { p: p, q: pr }); return set(x, "REL_LOST", 2, { p: p }); }
        E = EV && T.im[x] ? EV.get(T.im[x]) : null; if (E && E.t && E.t < t && E.f && !T.s[x] && P.id(partnerName(E.f, opt.alias)) === p) return set(x, "REL_OLD", 1, { p: p }); return set(x, "REL_NOTHING", 1, { p: p });
      }
      if (cl === "RELD") return set(x, "REL_TWICE", rl[bz] >= 0 ? 2 : 1, { p: p });
      if (cl === "DEALER" || cl === "STOCK") {
        var sm = nextOk(i, z, p), an = sm >= 0 ? sm : nextOk(i, z, -1), rt = 0; e = 0;
        if (sm >= 0 && T.d[O[sm]] && dn[T.d[O[sm]]] === dn[d]) { if (T.d[O[sm]] === d) { wait[x] = T.t[O[sm]] - t; return set(x, "STOCK_LATE", 2, { s: s, d1: d }); } return set(x, "DEALER_FORMAT", 2, { p: p, d1: d, d2: T.d[O[sm]] }); }
        if (sm >= 0 && T.d[O[sm]]) { rt = T.d[O[sm]]; e = T.t[O[sm]] - t <= 7 * DAY ? 2 : 1; wait[x] = T.t[O[sm]] - t; }
        else if (an >= 0 && T.d[O[an]]) { if (dn[T.d[O[an]]] === dn[d]) { wait[x] = T.t[O[an]] - t; return set(x, "STOCK_LATE", 2, { s: s, d1: d }); } rt = T.d[O[an]]; e = 1; wait[x] = T.t[O[an]] - t; }
        if (!rt) { j2 = prevOk(i, b, p); if (j2 >= 0 && T.d[O[j2]] && dn[T.d[O[j2]]] !== dn[d]) { rt = T.d[O[j2]]; e = 2; } }
        if (!rt && EV && T.im[x]) { E = EV.get(T.im[x]); if (E && E.d) { if (normD(E.d) === dn[d]) { if (E.t > t) wait[x] = E.t - t; return set(x, "STOCK_LATE", E.t > t ? 2 : 1, { s: s, d1: d }); } cand.push([x, g, "D", p, d, E.d, 2, s]); pairHit(pairD, p + "|" + d + "|" + normD(E.d), g); return; } }
        if (rt) { cand.push([x, g, "D", p, d, D.d[rt], e, s]); pairHit(pairD, p + "|" + d + "|" + dn[rt], g); return; }
        if (cl === "STOCK") return set(x, "STOCK_MISSING", 1, { s: s, d1: d }); if (!dOk[d]) cand.push([x, g, "D?", p, d]); if (!dOk[d] && dFail[d] >= 3) return set(x, "DEALER_UNKNOWN", 1, { p: p, d1: d }); return set(x, "DEALER_STOCK", dOk[d] ? 1 : 0, { s: s, d1: d });
      }
      if (cl === "MODEL") {
        j2 = nextOk(i, z, -1); if (j2 < 0 || !T.m[O[j2]] || T.m[O[j2]] === m) { j2 = prevOk(i, b, -1); } var m2 = j2 >= 0 && T.m[O[j2]] !== m ? D.m[T.m[O[j2]]] : ""; e = m2 ? 2 : 0;
        if (!m2 && EV && T.im[x]) { E = EV.get(T.im[x]); if (E && E.m && normM(E.m) !== mn[m]) { m2 = vname(E.m); e = 2; } }
        if (!m2 && T.im[x] >= 1e14) { k = Math.floor(T.im[x] / 1e7); var ms = tacM.get(k), bm = 0, bn = 0, tot = 0; if (ms) { ms.forEach(function (q) { var c = tac.get(k * 65536 + q); tot += c; if (q !== m && c > bn) { bn = c; bm = q; } }); if (bn >= 3 && bn / tot >= 0.6) { m2 = D.m[bm]; e = 1; } } }
        cand.push([x, g, "M", p, m, m2, e]); if (m2) pairHit(pairM, p + "|" + m + "|" + m2, g); return;
      }
      if (cl === "PERM" || cl === "PROD") {
        if (!m) return set(x, "PERM_PARTNER", 0, { p: p, m1: 0, s: s }); o = pm.get(p * 65536 + m); var os = s ? pms.get((p * 65536 + m) * 256 + s) : o;
        if (os) { if (os.z < t) { var pn = pf.get((p * 65536 + m) * 256 + s); return set(x, "PERM_OFF", pn && pn.n >= 3 && os.n >= 3 ? 2 : 1, { p: p, m1: m, s: s, _t: os.z }); } if (os.a > t) { wait[x] = os.a - t; return set(x, "PERM_LATE", 2, { p: p, m1: m, s: s }); } return set(x, "PERM_STATE", 0, { p: p, m1: m, s: s }); }
        if (o) return set(x, "PERM_STATE", 2, { p: p, m1: m, s: s }); if (mOk[m]) return set(x, "PERM_PARTNER", 2, { p: p, m1: m, s: s }); return set(x, "PERM_MODEL", 1, { m1: m, p: p, s: s });
      }
      if (cl === "NOIMEI") {
        var v = imei(T, x); if (/[A-Za-z]/.test(v)) return set(x, "IMEI_UNKNOWN", 0, { s: s, d1: d }); if (v.length !== 15) { var fu = d && v.length >= 8 && v.length < 15 ? full(v, p, d, t) : ""; return set(x, "IMEI_FORMAT", 2, fu ? { p: p, len: v.length, i1: v, i2: fu } : { p: p, len: v.length }); }
        if (EV && EV.first(T.im[x])) return set(x, "IMEI2", 2, { p: p, i1: v, i2: String(EV.first(T.im[x])) });
        for (h = -3; h <= 3; h++) if (h && g + h > 0 && g + h <= u && Math.abs(Math.floor(U[g + h] / 10) - Math.floor(U[g] / 10)) <= 2 && okNear(g + h, p, t, DAY)) return set(x, luhn(v) ? "IMEI2" : "IMEI_TYPO", 2, { p: p, i1: v, i2: String(U[g + h]) });
        var ty = d ? typo(v, p, d, t) : ""; if (ty) return set(x, "IMEI_TYPO", 2, { p: p, i1: v, i2: ty }); if (!luhn(v)) return set(x, "IMEI_TYPO", 2, { p: p }); return set(x, "IMEI_UNKNOWN", 1, { s: s, d1: d });
      }
      set(x, "OTHER", 0, { p: p, e: T.e[x] });
    }
    function okNear(g2, p, t, w) { for (var i = off[g2]; i < off[g2 + 1]; i++) { var y = O[i]; if (!T.st[y] && pOf[T.p[y]] === p && Math.abs(T.t[y] - t) <= w) return true; } return false; }
    function near(p, d, t, fn) { var L = pdT.get(p * 4194304 + d); if (!L) return ""; if (!L.so) { L.sort(function (a, c) { return a - c; }); L.so = 1; } var lo = 0, hi = L.length; while (lo < hi) { var m = (lo + hi) >> 1; if (L[m] < (t - 1800) * 2097152) lo = m + 1; else hi = m; } for (; lo < L.length && L[lo] <= (t + 1801) * 2097152; lo++) { var gg = L[lo] % 2097152; if (gg > u) continue; var w = String(U[gg]); if (w.length === 15 && fn(w)) return w; } return ""; }   // phones this partner passed for the same store within 30 minutes
    function typo(v, p, d, t) { return near(p, d, t, function (w) { if (w === v) return false; for (var q = 0, df = 0; q < 15 && df < 3; q++) if (w[q] !== v[q]) df++; return df <= 2; }); }
    function full(v, p, d, t) { return near(p, d, t, function (w) { for (var i = 0, j = 0; i < 15 && j < v.length; i++) if (w[i] === v[j]) j++; return j === v.length; }); }
    var VN = null; function vname(nm) { if (!VN) { VN = new Map(); D.m.forEach(function (v, i) { if (mOk[i]) { var q = VN.get(mn[i]); if (!q || mOk[i] > mOk[q]) VN.set(mn[i], i); } }); } var i = VN.get(normM(nm)); return i ? D.m[i] : nm; }
    var learn = function (M) { var B = new Map(); M.forEach(function (o, key) { var a = key.indexOf("|"), e = key.indexOf("|", a + 1), q = B.get(key.slice(0, e)); if (!q) B.set(key.slice(0, e), q = { n: 0, t: 0, v: "" }); q.t += o[0]; if (o[0] > q.n) { q.n = o[0]; q.v = key.slice(e + 1); } }); return B; }, LD = learn(pairD), LM = learn(pairM), RAW = new Map(); D.d.forEach(function (v, i) { if (dOk[i]) { var q = RAW.get(dn[i]); if (!q || dOk[i] > dOk[q]) RAW.set(dn[i], i); } });
    cand.forEach(function (c) {
      var x = c[0], p = c[3], ln;
      if (c[2] === "D?") { ln = LD.get(p + "|" + c[4]); if (ln && ln.n / ln.t >= 0.6) set(x, "DEALER_WRONG", 1, { p: p, d1: c[4], d2: RAW.has(ln.v) ? D.d[RAW.get(ln.v)] : ln.v }); return; }   // other phones of this partner prove the right code
      if (c[2] === "M" && !c[5] && !mOk[c[4]]) { ln = LM.get(p + "|" + c[4]); if (ln && ln.n / ln.t >= 0.6) { c[5] = ln.v; c[6] = 1; } }
      if (c[2] === "D") { var pc = (pairD.get(p + "|" + c[4] + "|" + normD(c[5])) || [0])[0]; return dOk[c[4]] && pc < 3 ? set(x, "OTHER_STORE", c[6], { s: c[7], d1: c[4], d2: c[5] }) : set(x, "DEALER_WRONG", c[6], { p: p, d1: c[4], d2: c[5] }); }
      var pn = c[5] ? (pairM.get(p + "|" + c[4] + "|" + c[5]) || [0])[0] : 0, own = pm.get(p * 65536 + c[4]);
      if (!c[5]) return mOk[c[4]] ? set(x, "MODEL_PICK", 1, { p: p, m1: c[4] }) : set(x, "MODEL_UNKNOWN", 1, { p: p, m1: c[4] });
      return !mOk[c[4]] || !own && pn >= 3 ? set(x, "MODEL_NAME", c[6], { p: p, m1: c[4], m2: c[5] }) : set(x, "MODEL_PICK", c[6], { p: p, m1: c[4], m2: c[5] });
    });
    if (prm.length) {   // a missing field: always (program) or sometimes (screen)?
      var PM = new Map(); prm.forEach(function (c) { var key = c[1] + "|" + c[2] + "|" + c[3], o = PM.get(key), t = T.t[c[0]]; if (!o) PM.set(key, { n: 1, a: t, z: t, all: 0 }); else { o.n++; if (t < o.a) o.a = t; if (t > o.z) o.z = t; } });
      var PQ = new Map(); PM.forEach(function (o, key) { var c = key.split("|"), k = c[0] * 256 + +c[1], l = PQ.get(k); if (!l) PQ.set(k, l = []); l.push(o); }); for (i = 0; i < rn; i++) { x = R[i]; if (T.st[x] === 2) continue; var pl0 = PQ.get(pOf[T.p[x]] * 256 + T.a[x]); if (pl0) for (j = 0; j < pl0.length; j++) if (T.t[x] >= pl0[j].a && T.t[x] <= pl0[j].z) pl0[j].all++; }
      prm.forEach(function (c) { var o = PM.get(c[1] + "|" + c[2] + "|" + c[3]); set(c[0], o.n >= 3 && o.n / Math.max(1, o.all) >= 0.9 ? "PARAM_ALWAYS" : "PARAM_SOME", 2, { p: c[1], a: c[2], f: c[3] }); });
    }
    A.dOk = dOk; A.mOk = mOk; A.rOk = rOk;

    // 📱 the outcome of every phone: on which failed call did the customer get lost, come back, or go to another partner?
    var pe = new Uint8Array(n), pw = new Uint32Array(n), pt = new Uint16Array(n), pa = new Float32Array(n), OUT = [0, 0, 0, 0, 0, 0, 0, 0], openW = opt.open == null ? 7200 : opt.open;
    A.pe = pe; A.pw = pw; A.pt = pt; A.pa = pa; A.out = new Uint8Array(K);
    var late2 = [], sg = new Uint32Array(K); for (g = 0; g < K; g++) sg[g] = g; A.sg = sg; var TY = [CX.IMEI_TYPO, CX.IMEI2, CX.IMEI_FORMAT];
    for (i = 0; i < rn; i++) { x = R[i]; if (TY.indexOf(cs[x]) < 0 || !gi[x]) continue; var kt = KD[ky[x]]; if (!kt.i2) continue; j = find(+kt.i2); if (j && j !== gi[x]) sg[gi[x]] = j; }
    for (g = 1; g < K; g++) {
      if (sg[g] !== g) { x = -1; for (i = off[g]; i < off[g + 1]; i++) if (T.st[O[i]]) x = O[i]; if (x < 0) continue; for (i = off[sg[g]]; i < off[sg[g] + 1]; i++) { j = O[i]; if (!T.st[j] && T.t[j] >= T.t[x] - 1800 && AM[T.a[j]].kind !== 3) { pe[x] = 3; pw[x] = Math.max(0, T.t[j] - T.t[x]); late2.push(sg[g]); break; } } continue; }
      var okP = -1, okQ = -1, fb = -1, lb = -1, lr = -1, any = 0, mx = 0;
      for (i = off[g]; i < off[g + 1]; i++) { x = O[i]; if (T.amt[x] > mx) mx = T.amt[x]; var kn = AM[T.a[x]].kind; if (kn !== 1 && kn !== 2) continue; any = 1; if (!T.st[x]) { if (kn === 2) { okP = i; break; } okQ = i; continue; } var ct = cat[x], av = (ct === FIX || ct === TEC || ct === CHK) && !C[CID[cs[x] - 1]][3]; if (av) { if (fb < 0) fb = i; lb = i; lr = -1; } else if (ct === REF) lr = i; }
      if (!any) continue; var o2;
      if (okP >= 0) { if (lb < 0) o2 = 1; else { var ps = pOf[T.p[O[okP]]], pl = pOf[T.p[O[lb]]]; if (pn[ps] !== pn[pl]) { o2 = 3; x = O[lb]; pe[x] = 2; pt[x] = ps; pw[x] = T.t[O[okP]] - T.t[x]; } else { o2 = 2; x = O[fb]; pe[x] = 3; pw[x] = T.t[O[okP]] - T.t[x]; } pa[x] = mx; } }
      else if (lb >= 0 && lr < 0) { x = O[lb]; pa[x] = mx; if (okQ > lb) { o2 = 6; pe[x] = 6; } else if (A.t1 - T.t[x] < openW) { o2 = 7; pe[x] = 4; } else { o2 = 5; pe[x] = 1; } }
      else if (lr >= 0) { o2 = 4; pe[O[lr]] = 5; pa[O[lr]] = mx; } else o2 = okQ >= 0 ? 6 : 4;
      A.out[g] = o2; OUT[o2]++;
    }
    late2.forEach(function (g) { if (A.out[g] === 1) { A.out[g] = 2; OUT[1]--; OUT[2]++; } });   // passed, but only after a wrong number
    A.OUT = { first: OUT[1], retry: OUT[2], moved: OUT[3], refused: OUT[4], lost: OUT[5], checked: OUT[6], open: OUT[7] };
    return A;
  }

  // ---------------------------------------------------------------- slices and numbers
  // where: { partner:[names], api:[names], state:[names], src:"new"|"old", from, to (seconds), cause:[ids], own:[..], model, dealer, day … }
  var WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], p2 = function (n) { return (n < 10 ? "0" : "") + n; };
  function dayS(t) { if (!t) return ""; var d = new Date((Math.floor(t / DAY) * DAY + 946684800) * 1000); return d.getUTCFullYear() + "-" + p2(d.getUTCMonth() + 1) + "-" + p2(d.getUTCDate()); }
  function tstr(t) { return t ? dayS(t) + " " + p2(Math.floor(t % DAY / 3600)) + ":" + p2(Math.floor(t % 3600 / 60)) + ":" + p2(t % 60) : ""; }
  function dim(A, k) {   // name of a dimension → [number of a row, its label]
    var T = A.T, D = T.D, q = { };
    switch (k) {
      case "partner": return [function (x) { return A.pOf[T.p[x]]; }, function (v) { return A.P[v] || "—"; }];
      case "api": return [function (x) { return T.a[x]; }, function (v) { return D.a[v] || "—"; }];
      case "step": return [function (x) { return A.AM[T.a[x]].kind; }, function (v) { return ["Other", "Check (query)", "Approve (process)", "Release", "Student / corporate"][v]; }];
      case "biz": return [function (x) { return A.AM[T.a[x]].biz; }, function (v) { return BZ[v]; }];
      case "state": return [function (x) { return A.sOf[T.d[x]]; }, function (v) { return A.S[v] || "—"; }];
      case "dealer": return [function (x) { return T.d[x]; }, function (v) { return D.d[v] || "—"; }];
      case "model": return [function (x) { return T.m[x]; }, function (v) { return D.m[v] || "—"; }];
      case "family": return [function (x) { return A.fOf[T.m[x]]; }, function (v) { return A.F[v] || "—"; }];
      case "cause": return [function (x) { return A.cs[x] || (A.cat[x] === NOA ? 255 : 0); }, function (v) { return v === 255 ? "No answer logged" : v ? C[CID[v - 1]][5] : "Passed"; }];
      case "owner": return [function (x) { var c = A.cs[x]; return c ? "PHTSRN?".indexOf(C[CID[c - 1]][1]) + 1 : A.cat[x] === NOA ? 9 : 0; }, function (v) { return v === 9 ? "No answer logged" : v ? OWN["PHTSRN?"[v - 1]][0] : "Passed"; }];
      case "result": return [function (x) { return A.cat[x]; }, function (v) { return CATN[v]; }];
      case "code": return [function (x) { return T.st[x] === 1 ? T.k[x] : 0; }, function (v) { return D.k[v] || "(no errorCode)"; }];
      case "error": return [function (x) { return T.st[x] === 1 ? T.e[x] : 0; }, function (v) { return D.e[v] || "—"; }];
      case "src": return [function (x) { return T.s[x]; }, function (v) { return v ? "Old API" : "New API"; }];
      case "day": return [function (x) { return Math.floor(T.t[x] / DAY); }, function (v) { return dayS(v * DAY); }];
      case "hour": return [function (x) { return Math.floor(T.t[x] % DAY / 3600); }, function (v) { return p2(v) + ":00"; }];
      case "weekday": return [function (x) { return (Math.floor(T.t[x] / DAY) + 6) % 7; }, function (v) { return WD[v]; }];
      case "speed": return [function (x) { var d = T.du[x]; return d === 65535 ? 9 : d < 100 ? 0 : d < 200 ? 1 : d < 300 ? 2 : d < 500 ? 3 : d < 1000 ? 4 : 5; }, function (v) { return ["under 1 s", "1–2 s", "2–3 s", "3–5 s", "5–10 s", "over 10 s", "", "", "", "no time logged"][v]; }];
    }
    return null;
  }
  var DIMS = [["partner", "Partner"], ["api", "API"], ["step", "Step"], ["biz", "Business"], ["state", "State"], ["dealer", "Store code"], ["family", "Model"], ["model", "Model + storage"], ["cause", "Cause"], ["owner", "Who fixes"], ["result", "Result"], ["code", "errorCode"], ["error", "Error text"], ["src", "Old / new API"], ["day", "Day"], ["hour", "Hour"], ["weekday", "Weekday"], ["speed", "Answer time"]];
  function view(A, where) {
    var R = A.R, T = A.T, W = where || {}, F = []; if (W.src) { var s = W.src === "old" ? 1 : 0; F.push(function (x) { return T.s[x] === s; }); } if (W.from) F.push(function (x) { return T.t[x] >= W.from; }); if (W.to) F.push(function (x) { return T.t[x] <= W.to; });
    DIMS.forEach(function (d) { var v = W[d[0]]; if (v == null || v === "" || Array.isArray(v) && !v.length || d[0] === "src") return; v = (Array.isArray(v) ? v : [v]).map(function (s) { return String(s).toLowerCase(); }); var q = dim(A, d[0]), ok = new Map(); F.push(function (x) { var k = q[0](x), r = ok.get(k); if (r === undefined) ok.set(k, r = v.indexOf(String(q[1](k)).toLowerCase()) >= 0); return r; }); });
    if (F.length) { var L = new Uint32Array(R.length), n = 0; next: for (var i = 0; i < R.length; i++) { for (var j = 0; j < F.length; j++) if (!F[j](R[i])) continue next; L[n++] = R[i]; } R = L.slice(0, n); }
    return { A: A, R: R, n: R.length, w: W };
  }
  function blank() { return { n: 0, ok: 0, ref: 0, fix: 0, tec: 0, inf: 0, noa: 0, chk: 0, ph: 0, lost: 0, moved: 0, saved: 0, open: 0, turned: 0, amt: 0, amtN: 0, dup: 0, slow: 0, nd: 0, p50: null, p95: null, wait: null }; }
  var CF = ["ok", "ref", "fix", "tec", "inf", "noa", "chk"];
  function add(o, A, x) { o.n++; o[CF[A.cat[x]]]++; var e = A.pe[x]; if (e) { if (e === 1) o.lost++; else if (e === 2) o.moved++; else if (e === 3) o.saved++; else if (e === 4) o.open++; else if (e === 5) o.turned++; if (e === 1 || e === 2) { if (A.pa[x]) { o.amt += A.pa[x]; o.amtN++; } } } var c = A.cs[x]; if (c && C[CID[c - 1]][3]) o.dup++; var d = A.T.du[x]; if (d !== 65535) { o.nd++; if (d >= SLOW * 100) o.slow++; } }
  function rates(o) { var f = o.fix + o.tec + o.chk; o.fail = f + o.ref + o.inf; o.avoid = f; o.raw = o.ok + o.fail ? o.ok / (o.ok + o.fail) : null; o.real = o.ok + f ? o.ok / (o.ok + f) : null; o.stop = o.lost + o.moved; return o; }
  function qv(a, q) { return a.length ? a[Math.min(a.length - 1, Math.floor(a.length * q))] : null; }
  function avgLoan(A) { if (A.avg == null) { var s = 0, n = 0, T = A.T; for (var i = 0; i < A.R.length; i++) { var x = A.R[i]; if (T.amt[x] && !T.st[x]) { s += T.amt[x]; n++; } } A.avg = n >= 30 ? s / n : 0; A.avgN = n; } return A.avg; }
  function kpi(V) {
    var A = V.A, T = A.T, o = blank(), R = V.R, seen = new Uint8Array(A.K), D = new Uint16Array(R.length), nd = 0, W = [], P = new Set(); for (var i = 0; i < R.length; i++) { var x = R[i]; add(o, A, x); var g = A.sg[A.gi[x]]; if (g && !seen[g]) { seen[g] = 1; o.ph++; } if (T.du[x] !== 65535) D[nd++] = T.du[x]; if (A.pe[x] === 3) W.push(A.pw[x]); P.add(A.pOf[T.p[x]]); }
    D = D.slice(0, nd).sort(); o.p50 = nd ? qv(D, 0.5) / 100 : null; o.p95 = nd ? qv(D, 0.95) / 100 : null; W.sort(function (a, b) { return a - b; }); o.wait = qv(W, 0.5); o.partners = P.size; o.avg = avgLoan(A); o.est = o.avg ? Math.round(o.amt + o.avg * Math.max(0, o.lost + o.moved - o.amtN)) : 0; o.t0 = R.length ? T.t[R[0]] : 0; o.t1 = R.length ? T.t[R[R.length - 1]] : 0; return rates(o);
  }
  function group(V, by, opt) {   // rows by one or two dimensions, with every measure
    opt = opt || {}; var A = V.A, T = A.T, R = V.R, n = R.length, q = dim(A, by), q2 = opt.by2 ? dim(A, opt.by2) : null, M = new Map(), L = [], gi = new Int32Array(n), i, x, k, a, o; if (!q) return [];
    for (i = 0; i < n; i++) { x = R[i]; if (opt.only && !opt.only(x)) { gi[i] = -1; continue; } k = q[0](x); if (q2) k = k * 1048576 + q2[0](x); a = M.get(k); if (a === undefined) { a = L.length; M.set(k, a); o = blank(); o.v = q2 ? Math.floor(k / 1048576) : k; o.v2 = q2 ? k % 1048576 : null; L.push(o); } gi[i] = a; add(L[a], A, x); }
    var off = new Uint32Array(L.length + 1); L.forEach(function (o, j) { off[j + 1] = off[j] + o.n; }); var pos = off.slice(), O = new Uint32Array(off[L.length]); for (i = 0; i < n; i++) if (gi[i] >= 0) O[pos[gi[i]]++] = R[i];
    var seen = new Int32Array(A.K).fill(-1), buf = new Uint16Array(Math.max(1, n)); L.forEach(function (o, a) { var nd = 0; for (var i = off[a]; i < off[a + 1]; i++) { var x = O[i], g = A.sg[A.gi[x]]; if (g && seen[g] !== a) { seen[g] = a; o.ph++; } if (T.du[x] !== 65535) buf[nd++] = T.du[x]; } if (nd) { var S = buf.slice(0, nd).sort(); o.p50 = qv(S, 0.5) / 100; o.p95 = qv(S, 0.95) / 100; } o.k = q[1](o.v); if (q2) o.k2 = q2[1](o.v2); o.rows = [off[a], off[a + 1]]; rates(o); }); L.O = O;
    var s = opt.sort || "n"; L.sort(s === "k" ? function (a, b) { return a.v - b.v || a.v2 - b.v2; } : function (a, b) { return (b[s] || 0) - (a[s] || 0) || b.n - a.n; }); return L;
  }
  function heat(V, r, c, f, nr, nc) {   // matrix: rows × columns of one measure
    var L = group(V, r, { by2: c }), RT = new Map(), CT = new Map(), M = new Map(); L.forEach(function (o) { M.set(o.v + "|" + o.v2, o); }); var GR = group(V, r), GC = group(V, c), ord = function (G, d) { return /^(day|hour|weekday|speed|step)$/.test(d) ? G.sort(function (a, b) { return a.v - b.v; }) : G; };
    GR = ord(GR, r).slice(0, nr || 12); GC = ord(GC, c); GC = /^(day)$/.test(c) ? GC.slice(-(nc || 12)) : GC.slice(0, nc || 12); return { r: GR, c: GC, at: function (a, b) { return M.get(a.v + "|" + b.v) || null; }, f: f };
  }
  function trend(V) { var A = V.A, d = group(V, "day", { sort: "k" }).filter(function (o) { return o.v; }); if (d.length > 2) return { by: "day", L: d }; return { by: "hour", L: group(V, "hour", { sort: "k" }) }; }

  // ---------------------------------------------------------------- 🧰 fixes: calls with the same cause and the same owner = one job
  function packs(V, opt) {
    opt = opt || {}; var A = V.A, T = A.T, R = V.R, M = new Map(), tot = kpi(V), i, x; opt.all = opt.all || 0;
    for (i = 0; i < R.length; i++) {
      x = R[i]; var c = A.cs[x]; if (!c) continue; var Q = C[CID[c - 1]], ct = Q[0]; if (!opt.all && (ct === REF || ct === INF)) continue;
      var kd = A.KD[A.ky[x]], gk = Q[4], v = gk === "p" ? A.pOf[T.p[x]] : gk === "s" ? (kd && kd.s != null ? kd.s : A.sOf[T.d[x]]) : gk === "i" ? (kd ? kd.inc : 0) : 0, key = c * 65536 + v, o = M.get(key);
      if (!o) { o = blank(); o.id = CID[c - 1]; o.c = c; o.v = v; o.gk = gk; o.ev = [0, 0, 0]; o.a = T.t[x]; o.G = new Set(); o.det = new Map(); o.eg = []; o.P = new Map(); o.ap = new Map(); o.W = []; o.W2 = []; M.set(key, o); }
      add(o, A, x); o.ev[A.ev[x]]++; o.z = T.t[x]; if (A.gi[x]) o.G.add(A.sg[A.gi[x]]); var pp = A.pOf[T.p[x]]; o.P.set(pp, (o.P.get(pp) || 0) + 1); o.ap.set(T.a[x], (o.ap.get(T.a[x]) || 0) + 1);
      var dt = o.det.get(A.ky[x]); if (!dt) o.det.set(A.ky[x], dt = { k: A.ky[x], n: 0, G: new Set(), lost: 0, z: 0, a: T.t[x], ev: 0, eg: x }); dt.n++; if (A.gi[x]) dt.G.add(A.sg[A.gi[x]]); dt.z = T.t[x]; if (A.ev[x] > dt.ev) { dt.ev = A.ev[x]; dt.eg = x; } if (A.pe[x] === 1 || A.pe[x] === 2) dt.lost++;
      if (o.eg.length < 400) o.eg.push(x); if (A.wait[x]) o.W.push(A.wait[x]); if (A.pe[x] === 3) o.W2.push(A.pw[x]);
    }
    var Pn = new Map(); R.forEach(function (x) { var p = A.pOf[T.p[x]], l = Pn.get(p); if (!l) Pn.set(p, l = []); l.push(T.t[x]); });
    var val = tot.ok + tot.avoid, L = Array.from(M.values()).map(function (o) {
      var Q = cause(o.id); o.q = Q; o.ph = o.G.size; delete o.G; o.name = o.gk === "p" ? A.P[o.v] || "—" : o.gk === "s" ? A.S[o.v] || "State not known" : o.gk === "i" ? "" : ""; if (o.id === "LOGIN_NAME" && o.gk === "p" && A.pn[o.v] !== o.v) o.near = A.P[A.pn[o.v]]; o.key = o.id + "|" + (o.gk === "i" ? tstr((A.INC[o.v] || {}).t0) : o.name); o.det = Array.from(o.det.values()).map(function (d) { d.ph = d.G.size; delete d.G; return d; }).sort(function (a, b) { return b.lost - a.lost || b.n - a.n; });
      o.prov = o.n ? o.ev[2] / o.n : 0; o.sure = o.prov >= 0.6 ? 2 : (o.ev[1] + o.ev[2]) / o.n >= 0.5 ? 1 : 0; var md = function (W) { if (!W.length) return null; W.sort(function (a, b) { return a - b; }); return W[W.length >> 1]; }; o.wait = md(o.W); o.back = md(o.W2); delete o.W; delete o.W2; o.P = Array.from(o.P.entries()).sort(function (a, b) { return b[1] - a[1]; }).map(function (e) { return [A.P[e[0]] || "—", e[1], e[0]]; }); o.ap = Array.from(o.ap.entries()).sort(function (a, b) { return b[1] - a[1]; }).map(function (e) { return [T.D.a[e[0]], e[1]]; });
      // did it stop by itself? the same partners kept calling for a day without this cause
      var after = 0; o.P.forEach(function (e) { var l = Pn.get(e[2]), lo = 0, hi = l.length; while (lo < hi) { var m = (lo + hi) >> 1; if (l[m] <= o.z) lo = m + 1; else hi = m; } after += l.length - lo; }); var span = Math.max(1, o.z - o.a), per = o.n > 1 ? span / (o.n - 1) : DAY; o.done = o.id === "PERM_LATE" || A.t1 - o.z >= Math.max(DAY, per * 6) && after >= 30 ? o.z : 0;
      o.gain = val ? (Q.van ? tot.ok / Math.max(1, val - o.n) : (tot.ok + o.n) / val) - (tot.real || 0) : 0; o.score = (o.lost + o.moved) * 1000 + o.saved * 2 + o.n; if (o.done) o.score *= 1e-6; o.inc = o.gk === "i" ? A.INC[o.v] : null; return rates(o);
    }).sort(function (a, b) { return b.score - a.score; }); L.tot = tot; return L;
  }
  function plan(L, max) {   // success rate after each fix, best first
    var t = L.tot, ok = t.ok, val = t.ok + t.avoid, out = [{ k: "Today", v: t.real, d: 0 }], n = 0, rest = 0, live = L.filter(function (o) { return !o.done && (o.q.cat === FIX || o.q.cat === TEC || o.q.cat === CHK); }).slice().sort(function (a, b) { return b.gain - a.gain; });
    live.forEach(function (o) { var b0 = val ? ok / val : 0; if (o.q.van) val -= o.n; else ok += o.n; var v = val ? ok / val : 1; if (n < (max || 5)) { out.push({ k: o.q.m, sub: o.name, o: o, v: v, d: v - b0 }); n++; } else rest += v - b0; }); if (rest > 0.0005) out.push({ k: "All other fixes", v: val ? ok / val : 1, d: rest }); out.end = val ? ok / val : null; return out;
  }
  function detail(A, o, d) {   // one line of a job: the values the owner needs
    var k = A.KD[d.k] || {}, D = A.T.D, r = { n: d.n, ph: d.ph, lost: d.lost, z: tstr(d.z), a: tstr(d.a), sure: d.ev, eg: proof(A, d.eg), im: imei(A.T, d.eg) }; if (k.p != null) r.partner = A.P[k.p] || "—"; if (k.q != null) r.other = A.P[k.q] || "—"; if (k.d1 != null) r.sent = D.d[k.d1] || "(empty)"; if (k.d2 != null) r.right = typeof k.d2 === "number" ? D.d[k.d2] : k.d2; if (k.m1 != null) r.sent = D.m[k.m1] || "(empty)"; if (k.m2 != null) r.right = k.m2; if (k.s != null) r.state = A.S[k.s] || "—"; if (k.f) r.field = k.f; if (k.a != null) r.api = D.a[k.a]; if (k.raw != null) r.raw = D.p[k.raw]; if (k.rn != null) { r.sent = D.p[k.raw]; r.right = D.p[k.rn]; } if (k.e != null) r.error = D.e[k.e]; if (k.i1) r.sent = k.i1; if (k.i2) r.right = k.i2; if (k.len) r.len = k.len; if (k._t) r.until = tstr(k._t); if (k.bz != null) r.biz = BZ[k.bz]; return r;
  }
  function proof(A, x) {   // the calls of the phone around this one: “10:14 BRR1 ❌ → 10:16 BRR2 ✅”
    var g = A.gi[x], T = A.T, out = []; if (!g) return out; var b = A.off[g], z = A.off[g + 1], at = b; for (var i = b; i < z; i++) if (A.O[i] === x) at = i; for (i = Math.max(b, at - 2); i < Math.min(z, at + 3); i++) out.push(call(A, A.O[i], A.O[i] === x)); return out;
  }
  function call(A, x, me) { var T = A.T, D = T.D; return { x: x, me: !!me, t: tstr(T.t[x]), src: T.s[x] ? "old" : "new", partner: A.P[A.pOf[T.p[x]]] || "—", raw: D.p[T.p[x]], api: D.a[T.a[x]], st: T.st[x], code: D.k[T.k[x]], http: D.c[T.c[x]], err: D.e[T.e[x]], dealer: D.d[T.d[x]], model: D.m[T.m[x]], dur: T.du[x] === 65535 ? null : T.du[x] / 100, cause: A.cs[x] ? cause(A.cs[x]) : null, ev: A.ev[x], cat: A.cat[x], det: A.ky[x] ? A.KD[A.ky[x]] : null, amt: T.amt[x] || 0, wait: A.wait[x], nt: D.nt[T.nt[x]], part: T.r[x], ri: T.ri[x] }; }
  function phone(A, im) { im = String(im).trim(); var g = 0; if (/^[1-9]\d{0,14}$/.test(im)) { var v = +im, lo = 1, hi = A.U.length - 1; while (lo <= hi) { var m = (lo + hi) >> 1; if (A.U[m] === v) { g = m; break; } if (A.U[m] < v) lo = m + 1; else hi = m - 1; } } if (!g) { m = A.odd.indexOf(im); if (m >= 0) g = A.U.length + m; } if (!g) return null; var L = []; for (var i = A.off[g]; i < A.off[g + 1]; i++) L.push(call(A, A.O[i])); return { imei: im, L: L, out: A.out[g], ev: A.EV && /^\d{15}$/.test(im) ? A.EV.get(+im) || null : null }; }

  // ---------------------------------------------------------------- ⚖️ why is A worse than B? each cause's share of the difference
  function compare(V1, V2) {
    var a = kpi(V1), b = kpi(V2), va = a.ok + a.avoid, vb = b.ok + b.avoid, M = new Map(), run = function (V, i, val) { group(V, "cause", { only: function (x) { var c = V.A.cat[x]; return c === FIX || c === TEC || c === CHK; } }).forEach(function (o) { var id = CID[o.v - 1], q = M.get(id); if (!q) M.set(id, q = { id: id, q: cause(id), n: [0, 0], r: [0, 0], lost: [0, 0] }); q.n[i] += o.n; q.lost[i] += o.stop; q.r[i] = val ? q.n[i] / val : 0; }); }; run(V1, 0, va); run(V2, 1, vb);
    var L = Array.from(M.values()).map(function (q) { q.d = q.r[0] - q.r[1]; return q; }).sort(function (x, y) { return Math.abs(y.d) - Math.abs(x.d); }); return { a: a, b: b, diff: a.real != null && b.real != null ? a.real - b.real : null, L: L };
  }
  // ---------------------------------------------------------------- 📏 requests against the API document (also in calls that passed)
  function contract(V) {
    var A = V.A, T = A.T, M = new Map(), PT = new Map(), SP = new Map(); for (var i = 0; i < V.R.length; i++) { var x = V.R[i], p = A.pOf[T.p[x]]; PT.set(p, (PT.get(p) || 0) + 1); if (!T.nt[x]) continue; var sp = SP.get(T.nt[x]); if (!sp) { var s = T.D.nt[T.nt[x]].split("¦"); SP.set(T.nt[x], sp = [s[0].split(" · "), (s[1] || "").split(" · ")]); } var W = sp[0], F = sp[1]; for (var j = 0; j < W.length; j++) { var k = p + "|" + W[j], o = M.get(k); if (!o) M.set(k, o = { partner: A.P[p] || "—", p: p, t: W[j], fix: F[j] || "", n: 0, ok: 0, eg: x, ap: {} }); o.n++; if (!T.st[x]) o.ok++; o.ap[T.D.a[T.a[x]]] = 1; } }
    return Array.from(M.values()).map(function (o) { o.share = o.n / PT.get(o.p); o.im = imei(T, o.eg); o.ap = Object.keys(o.ap); return o; }).sort(function (a, b) { return b.n - a.n; });
  }
  // ---------------------------------------------------------------- 🔁 how phones travel through the APIs
  function flow(V) {
    var A = V.A, T = A.T, f = { ph: 0, q: 0, qOk: 0, p: 0, pOk: 0, rel: 0, noQ: 0, fast: 0, day: 0, many: 0, after: 0, first: 0, out: [0, 0, 0, 0, 0, 0, 0, 0] }, PS = null; if (V.n !== A.R.length) { PS = new Uint8Array(A.n); V.R.forEach(function (x) { PS[x] = 1; }); }
    for (var g = 1; g < A.K; g++) { if (A.sg[g] !== g) continue; var q = 0, qOk = 0, p = 0, pOk = 0, rel = 0, c = 0, tq = -1, tp = -1, aft = 0, d1 = 0; for (var i = A.off[g]; i < A.off[g + 1]; i++) { var x = A.O[i]; if (PS && !PS[x]) continue; c++; var k = A.AM[T.a[x]].kind, ok = !T.st[x]; if (k === 1) { q++; if (ok) qOk++; if (pOk && !rel) aft++; if (tq < 0) tq = T.t[x]; } if (k === 2) { if (pOk && !rel) aft++; p++; if (ok) { if (!pOk) tp = T.t[x]; pOk++; } } if (k === 3 && ok && pOk) { rel++; if (tp >= 0 && T.t[x] - tp <= DAY) d1 = 1; } } if (!c) continue; f.ph++; f.out[A.out[g]]++; if (q) f.q++; if (qOk) f.qOk++; if (p) f.p++; if (pOk) f.pOk++; if (rel) f.rel++; if (pOk && !q) f.noQ++; if (d1) f.day++; if (c >= 5) f.many++; if (aft) f.after++; }
    f.first = f.out[1]; return f;
  }
  function sources(V) { var o = { new: 0, old: 0 }; for (var i = 0; i < V.R.length; i++) o[V.A.T.s[V.R[i]] ? "old" : "new"]++; return o; }
  function migration(A) {   // per partner: old and new API calls per day → who still uses the old APIs, and when was the last old call
    var T = A.T, M = new Map(); for (var i = 0; i < A.R.length; i++) { var x = A.R[i], p = A.pOf[T.p[x]], o = M.get(p); if (!o) M.set(p, o = { partner: A.P[p] || "—", nw: 0, od: 0, nOk: 0, pOk: 0, lastO: 0, lastN: 0, firstN: 0, fx: 0, D: {} }); if (T.s[x]) { o.od++; if (T.t[x] > o.lastO) o.lastO = T.t[x]; } else { o.nw++; if (!T.st[x]) { o.nOk++; if (A.AM[T.a[x]].kind === 2) o.pOk++; } var c = A.cat[x]; if (c === FIX || c === TEC || c === CHK) o.fx++; if (!o.firstN) o.firstN = T.t[x]; if (T.t[x] > o.lastN) o.lastN = T.t[x]; } var d = Math.floor(T.t[x] / DAY), q = o.D[d] = o.D[d] || [0, 0]; q[T.s[x]]++; }
    return Array.from(M.values()).map(function (o) { o.real = o.nOk + o.fx ? o.nOk / (o.nOk + o.fx) : null; o.share = o.nw / (o.nw + o.od); return o; }).sort(function (a, b) { return b.nw + b.od - a.nw - a.od; });
  }
  // compact daily numbers for the long history (kept on the server; one day × one source)
  function daily(A) {
    var T = A.T, M = new Map(), last = -1, o = null, i, x; for (i = 0; i < A.R.length; i++) {
      x = A.R[i]; if (!T.t[x]) continue; var k = Math.floor(T.t[x] / DAY) * 2 + T.s[x]; if (k !== last) { last = k; o = M.get(k); if (!o) M.set(k, o = { k: k, n: 0, v: [0, 0, 0, 0, 0, 0, 0], ph: 0, lost: 0, moved: 0, P: new Map(), C: new Map(), du: [], G: new Set() }); }
      var c = A.cat[x], p = A.pOf[T.p[x]], q = o.P.get(p), e = A.pe[x]; if (!q) o.P.set(p, q = [0, 0, 0, 0]); o.n++; o.v[c]++; q[0]++; if (c === OK) q[1]++; else if (c === FIX || c === TEC || c === CHK) { q[2]++; var ck = A.cs[x] * 65536 + p; o.C.set(ck, (o.C.get(ck) || 0) + 1); } if (e === 1) { o.lost++; q[3]++; } else if (e === 2) { o.moved++; q[3]++; } if (T.du[x] !== 65535) o.du.push(T.du[x]); if (A.gi[x]) o.G.add(A.sg[A.gi[x]]);
    }
    return Array.from(M.values()).sort(function (a, b) { return a.k - b.k; }).map(function (o) { var S = Uint16Array.from(o.du).sort(), r = { d: dayS((o.k >> 1) * DAY), s: o.k & 1 ? "old" : "new", n: o.n, v: o.v, ph: o.G.size, lost: o.lost, moved: o.moved, P: {}, C: {}, p50: S.length ? qv(S, 0.5) / 100 : null, p95: S.length ? qv(S, 0.95) / 100 : null }; o.P.forEach(function (q, p) { r.P[A.P[p] || "—"] = q; }); Array.from(o.C.entries()).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 120).forEach(function (e) { r.C[CID[Math.floor(e[0] / 65536) - 1] + "|" + (A.P[e[0] % 65536] || "—")] = e[1]; }); return r; });
  }

  // ---------------------------------------------------------------- 🧾 the numbers the AI may use
  function pc(v, d) { return v == null ? "—" : (Math.round(v * Math.pow(10, 2 + (d == null ? 1 : d))) / Math.pow(10, d == null ? 1 : d)) + "%"; }
  function dur(s) { if (s == null) return "—"; return s < 90 ? Math.round(s) + " s" : s < 5400 ? Math.round(s / 60) + " min" : s < 172800 ? (Math.round(s / 360) / 10) + " h" : (Math.round(s / 8640) / 10) + " days"; }
  function facts(V, L, extra) {
    var A = V.A, k = L.tot, out = [], F = flow(V), line = function (s) { out.push(s); }; line("PERIOD " + tstr(k.t0) + " to " + tstr(k.t1) + (V.w && Object.keys(V.w).length ? " · SLICE " + JSON.stringify(V.w) : ""));
    line("CALLS " + k.n + " (new API " + sources(V).new + ", old API " + sources(V).old + ") · PHONES " + k.ph + " · PARTNERS " + k.partners); line("PASSED " + k.ok + " · REFUSED CORRECTLY " + k.ref + " · CAN BE FIXED " + k.fix + " · VIVO SERVICE PROBLEM " + k.tec + " · HARMLESS REPEATS " + k.inf + " · NEEDS A CHECK " + k.chk + " · NO ANSWER LOGGED " + k.noa);
    line("REAL SUCCESS RATE " + pc(k.real) + " (passed ÷ passed + avoidable failures; correct refusals and harmless repeats left out) · RAW SUCCESS RATE " + pc(k.raw)); line("CUSTOMERS LOST " + (k.lost + k.moved) + " (after an avoidable failure: " + k.lost + " never approved, " + k.moved + " approved by another finance partner) · APPROVED AFTER A RETRY " + k.saved + (k.wait != null ? " (typical delay " + dur(k.wait) + ")" : "") + (k.est ? " · ESTIMATED EMI BUSINESS OF THE LOST CUSTOMERS ₹" + k.est.toLocaleString("en-IN") + " (" + (k.lost + k.moved) + " phones, average loan ₹" + Math.round(k.avg).toLocaleString("en-IN") + "; an estimate)" : ""));
    if (k.p50 != null) line("ANSWER TIME median " + k.p50 + " s · 95% within " + k.p95 + " s · slower than " + SLOW + " s: " + k.slow + " calls"); line("PHONES APPROVED AT THE FIRST TRY " + F.first + " of " + (F.first + F.out[2] + F.out[3] + F.out[5]) + " that could be approved"); line("PHONES: checked " + F.q + " · approved " + F.pOk + " · released " + F.rel + " · approved without a check first " + F.noQ);
    var P = plan(L, 5); line("AFTER THE FIXES: " + P.map(function (s) { return s.k + (s.sub ? " (" + s.sub + ")" : "") + " → " + pc(s.v); }).join(" | "));
    line("JOBS (cause · where · who fixes · calls · phones · customers lost · gain in points · proof share · state):"); L.slice(0, 14).forEach(function (o, i) { var d = /^IMEI/.test(o.id) ? "" : o.det.slice(0, 6).map(function (d) { var r = detail(A, o, d); return r.right ? r.sent + " → " + r.right : r.sent || r.field || r.error || ""; }).filter(function (v, i, A2) { return v && A2.indexOf(v) === i; }).join("; "); line((i + 1) + ". " + o.q.m + " · " + (o.name && o.name + (o.near ? " (probably " + o.near + ")" : "") || o.P.slice(0, 3).map(function (e) { return e[0]; }).join(", ")) + " · " + OWN[o.q.own][0] + " · " + o.n + " · " + o.ph + " · " + (o.lost + o.moved) + " · +" + (Math.round(o.gain * 1000) / 10) + " · " + pc(o.prov, 0) + " proven · " + (o.done ? "stopped since " + tstr(o.done) : "still happening") + (d ? " · e.g. " + d : "")); });
    line("PARTNERS (calls · real success · avoidable failures · customers lost · median s):"); group(V, "partner").slice(0, 14).forEach(function (o) { line("- " + o.k + ": " + o.n + " · " + pc(o.real) + " · " + o.avoid + " · " + o.stop + " · " + (o.p50 == null ? "—" : o.p50)); });
    var S = group(V, "state").filter(function (o) { return o.k !== "—"; }).sort(function (a, b) { return b.stop - a.stop || b.avoid - a.avoid; }).slice(0, 8); if (S.length > 1) { line("STATES (calls · real success · customers lost):"); S.forEach(function (o) { line("- " + o.k + ": " + o.n + " · " + pc(o.real) + " · " + o.stop); }); }
    if (A.INC.length) { line("SERVICE INCIDENTS:"); A.INC.slice(0, 8).forEach(function (I) { line("- " + tstr(I.t0) + " to " + tstr(I.t1).slice(11, 16) + ": " + I.f + " of " + I.n + " calls failed · " + (I.all ? I.hit + " of " + I.act + " partners hit → vivo's side" : "mainly one partner")); }); } if (extra) line(extra); return out.join("\n");
  }

  G.APILAB = { CAUSES: C, CID: CID, cause: cause, OWN: OWN, CATN: CATN, DIMS: DIMS, SLOW: SLOW, partnerName: partnerName, apiMeta: apiMeta, stateOf: stateOf, famOf: famOf, clsOf: clsOf, luhn: luhn, table: table, evd: evd, analyse: analyse, view: view, kpi: kpi, group: group, heat: heat, trend: trend, packs: packs, plan: plan, detail: detail, proof: proof, call: call, avgLoan: avgLoan, phone: phone, compare: compare, contract: contract, flow: flow, sources: sources, migration: migration, daily: daily, facts: facts, imei: imei, tstr: tstr, dayS: dayS, pc: pc, dur: dur, dim: dim, OK: OK, REF: REF, FIX: FIX, TEC: TEC, INF: INF, NOA: NOA, CHK: CHK };
})(typeof window !== "undefined" ? window : globalThis);
