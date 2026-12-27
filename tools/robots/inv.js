  // ================= 📦 Inventory report: Warehouse → Inventory Management → String Query =================
  //   job = { id, mode: "inv", op: "run" | "opts" | "keep", cos: ["(MH)Aurangabad - …"] | ["*"], f: { status: [{ l, v }], sale: { p: "last30" } | { a: "2026-12-01", b: "2026-12-27" }, … },
  //           learn: { … what earlier runs learned }, max, stream: 1, slow: 1 (screen only), known: [company, …] }
  //   The first time it works on the screen like a person: company at the top right, Reset, filters, Query. It remembers the question the page asks vWork, and from then on asks
  //   the same question directly, many big pages at the same time, until every row is there. It only reads: nothing is changed, saved or exported.
  var FD = [
    { k: "category", lab: "Category", re: /^category$/i, t: "list", one: 1, w: "category type class" },
    { k: "remark", lab: "Remark", re: /^remarks?$/i, t: "text", w: "remark memo note" },
    { k: "material", lab: "Material code", re: /^material\s*code$/i, t: "text", w: "material mat code" },
    { k: "status", lab: "Business status", re: /^business\s*status$/i, t: "list", w: "business status biz state" },
    { k: "product", lab: "Select product", re: /^select\s*product$/i, t: "tree", w: "product sku goods model" },
    { k: "warehouse", lab: "The corresponding warehouse", re: /^the\s*corresponding\s*warehouse$/i, t: "far", co: 1, w: "warehouse wh house stock store" },
    { k: "sale", lab: "First sales time", re: /^first\s*sales?\s*time$/i, t: "date", w: "first sale sales sell sold" },
    { k: "bg", lab: "Background status", re: /^background\s*status$/i, t: "list", w: "background status activate activation active back" },
    { k: "act", lab: "Background activation time", re: /^background\s*activation\s*time$/i, t: "date", w: "background activation activate active" },
    { k: "brand", lab: "Brand", re: /^brand$/i, t: "list", w: "brand" },
    { k: "area", lab: "Sales area", re: /^sales\s*area$/i, t: "tree", co: 1, w: "sales sale area region org" },
    { k: "atype", lab: "Sales area type", re: /^sales\s*area\s*type$/i, t: "list", w: "area type level" },
    { k: "area2", lab: "Level II area", re: /^level\s*(ii|2)\s*area$/i, t: "far", co: 1, w: "level2 second two ii area dealer" },
    { k: "agent", lab: "Agent", re: /^agent$/i, t: "tree", co: 1, w: "agent dealer level1" },
    { k: "retailer", lab: "retailer name", re: /^retailer\s*name$/i, t: "far", co: 1, w: "retailer customer dealer client" },
    { k: "store", lab: "Store name", re: /^store\s*name$/i, t: "far", co: 1, w: "store shop" }
  ], FK = {}; FD.forEach(function (f) { FK[f.k] = f; });
  // ================= 👥 the same robot for two more reports: Personnel management → Personnel information, and System settings → User =================
  //   job.rep = "per" | "usr" (nothing = 📦 inventory). These two show every state company whichever is chosen at the top right, so the company is never changed;
  //   their filters stand under the column headings and act at once (no Query button). Everything after the first question (big pages side by side, packing, checks) is the same.
  var FD_INV = FD, IR_I0 = IR.i, RPX = null, RPN = "";
  var RPS = {
    per: { lab: "Personnel information", ir: { lab: "Personnel information", app: /^personnel\s*manag(e|ement)?\.*…?$/i, sec: /^personnel$/i, menu: /^personnel\s*info(rmation)?\.*…?$/i }, find: "Personnel management",
      key: /^employee\s*id$/i, also: /^(name|first[\s-]*level\s*organi[sz]ation|department|working\s*status)$/i, kf: /^(emp(loyee)?_?(id|no|code|num(ber)?)|staff_?(id|no|code)|job_?(no|num(ber)?)|person(nel)?_?(no|code)|code)$/i,
      FD: [
        { k: "emp", lab: "Employee ID", re: /^employee\s*id$/i, t: "text", many: 1, w: "employee emp id code staff job no number" },
        { k: "name", lab: "Name", re: /^name$/i, t: "text", many: 1, w: "name employee staff person" },
        { k: "org1", lab: "First-level organisation", re: /^first[\s-]*level\s*organi[sz]ation$/i, t: "tree", w: "first level organization organisation company org top" },
        { k: "org", lab: "Organization", re: /^organi[sz]ation$/i, t: "tree", w: "organization organisation org dept unit" },
        { k: "dept", lab: "Department", re: /^department$/i, t: "tree", w: "department dept division unit" },
        { k: "subpost", lab: "Sub-post", re: /^sub[\s-]*post$/i, t: "text", many: 1, w: "sub post position job" },
        { k: "store", lab: "Store", re: /^store$/i, t: "text", w: "store shop" },
        { k: "work", lab: "Working status", re: /^working\s*status$/i, t: "list", w: "working work status state duty job" },
        { k: "mobile", lab: "Mobile phone number", re: /^mobile\s*phone\s*number$/i, t: "text", w: "mobile phone tel number" },
        { k: "act", lab: "Activation status", re: /^activation\s*status$/i, t: "list", w: "activation activate active status" },
        { k: "mark", lab: "System function marker", re: /^system\s*function\s*marker$/i, t: "list", w: "system function marker role flag type" },
        { k: "resign", lab: "Resignation date", re: /^resignation\s*date$/i, t: "date", w: "resignation resign leave quit date" },
        { k: "post", lab: "Standard post title", re: /^standard\s*post\s*title$/i, t: "list", w: "standard post title position job" },
        { k: "agentno", lab: "Agent job No.", re: /^agent\s*job\s*no\.?$/i, t: "text", w: "agent job no number code" },
        { k: "svc", lab: "Service agent", re: /^service\s*agent$/i, t: "tree", w: "service agent dealer" },
        { k: "hier", lab: "Post hierarchy", re: /^post\s*hierarchy$/i, t: "list", w: "post hierarchy level grade" },
        { k: "region", lab: "Region", re: /^region$/i, t: "list", w: "region zone area" },
        { k: "type", lab: "Type", re: /^type$/i, t: "list", w: "type channel kind" },
        { k: "edu", lab: "Highest education", re: /^highest\s*education$/i, t: "list", w: "highest education degree qualification" },
        { k: "board", lab: "First date on board", re: /^(first\s*)?date\s*on\s*board$/i, t: "date", w: "date on board join entry hire onboard" },
        { k: "board2", lab: "Latest date on board", re: /^latest\s*date\s*on\s*board$/i, t: "date", w: "latest date on board join entry rejoin" },
        { k: "gender", lab: "Gender", re: /^gender$/i, t: "list", w: "gender sex" },
        { k: "marital", lab: "Marital status", re: /^marital\s*status$/i, t: "list", w: "marital married status" },
        { k: "etype", lab: "Employee type", re: /^employee\s*type$/i, t: "list", w: "employee type kind category" },
        { k: "star", lab: "Star level", re: /^star\s*level$/i, t: "list", w: "star level grade rank" },
        { k: "ext", lab: "External personnel or not?", re: /^external\s*personnel/i, t: "list", w: "external personnel outsource outside" },
        { k: "conf", lab: "Confirmation date", re: /^confirmation\s*date$/i, t: "date", w: "confirmation confirm regular date" },
        { k: "salary", lab: "Salary type", re: /^salary\s*type$/i, t: "list", w: "salary type pay wage" },
        { k: "rank", lab: "Rank", re: /^rank$/i, t: "list", w: "rank grade level" },
        { k: "rtype", lab: "Resignation type", re: /^resignation\s*type$/i, t: "list", w: "resignation type reason leave quit" },
        { k: "emptype", lab: "Employment type", re: /^employment\s*type$/i, t: "list", w: "employment type permanent contract" },
        { k: "jobq", lab: "Job qualification", re: /^job\s*qualification$/i, t: "list", w: "job qualification qualified" },
        { k: "wstart", lab: "Work start date", re: /^work\s*start\s*date$/i, t: "date", w: "work start date begin" },
        { k: "gdate", lab: "Graduation date", re: /^graduation\s*date$/i, t: "date", w: "graduation date degree" },
        { k: "cert", lab: "Certificate number", re: /^certificate\s*n(umber|o\.?)$/i, t: "text", w: "certificate number id card" },
        { k: "school", lab: "Graduated from", re: /^graduated\s*from$/i, t: "text", w: "graduated from school college university" },
        { k: "major", lab: "Major", re: /^major$/i, t: "text", w: "major subject" },
        { k: "boss", lab: "Report superior", re: /^report\s*superior$/i, t: "text", w: "report superior manager boss" },
        { k: "mentor", lab: "Mentor name", re: /^mentor\s*name$/i, t: "text", w: "mentor name" },
        { k: "rarea", lab: "Responsible for sales area", re: /^responsible\s*for\s*sales\s*area$/i, t: "text", w: "responsible sales area region" },
        { k: "retailer", lab: "Retailer", re: /^retailer$/i, t: "text", w: "retailer dealer" },
        { k: "wloc", lab: "Work Location", re: /^work\s*location$/i, t: "text", w: "work location place city" },
        { k: "conc", lab: "Concurrent post name", re: /^concurrent\s*post\s*name$/i, t: "text", w: "concurrent post name" }
      ], kd: ["work", "act", "org1", "mark", "board"], dims: ["work", "act", "org1", "mark", "post", "board", "resign", "region", "type", "gender", "etype", "hier", "org", "dept"] },
    usr: { lab: "User (System settings)", ir: { lab: "User list in System settings", menu: /^users?$/i, grp: /^system\s*per(mission)?s?\.*…?$/i, gear: 1 }, find: "",
      key: /^employee\s*job\s*no\.?$/i, also: /^(employee|agent|first[\s-]*level\s*organi[sz]ation|user\s*type|status)$/i, kf: /^(user_?id|uid|account(_?id)?|login(_?name)?|user_?name|user_?code|job_?(no|num(ber)?)|emp(loyee)?_?(no|code|id))$/i,
      FD: [
        { k: "jobno", lab: "Employee job No.", re: /^employee\s*job\s*no\.?$/i, t: "text", many: 1, w: "employee job no number code id" },
        { k: "emp", lab: "Employee", re: /^employee$/i, t: "text", w: "employee name user person" },
        { k: "agent", lab: "Agent", re: /^agent$/i, t: "tree", w: "agent dealer level1" },
        { k: "org1", lab: "First-level organisation", re: /^first[\s-]*level\s*organi[sz]ation$/i, t: "tree", w: "first level organization organisation company org" },
        { k: "dept", lab: "Department", re: /^department$/i, t: "tree", w: "department dept division" },
        { k: "utype", lab: "User type", re: /^user\s*type$/i, t: "list", w: "user type kind category level" },
        { k: "role", lab: "Role", re: /^roles?$/i, t: "text", w: "role roles permission" },
        { k: "area", lab: "Sales area", re: /^sales\s*area$/i, t: "text", w: "sales area region" },
        { k: "retailer", lab: "Retailer", re: /^retailer$/i, t: "text", w: "retailer dealer customer" },
        { k: "store", lab: "Store", re: /^store$/i, t: "text", w: "store shop" },
        { k: "phone", lab: "Phone number", re: /^phone\s*number$/i, t: "text", w: "phone mobile tel number" },
        { k: "status", lab: "Status", re: /^status$/i, t: "list", w: "status state enable disable enabled" },
        { k: "remark", lab: "Remark", re: /^remarks?$/i, t: "text", w: "remark note memo" },
        { k: "upby", lab: "Updated by", re: /^updated\s*by$/i, t: "text", w: "updated by modifier operator update" },
        { k: "upon", lab: "Updated on", re: /^updated\s*on$/i, t: "date", w: "updated on update modify time date" },
        { k: "spost", lab: "Standard post", re: /^standard\s*post$/i, t: "list", w: "standard post title position job" }
      ], kd: ["status", "utype", "org1", "upon"], dims: ["status", "utype", "org1", "upon", "spost", "agent", "dept"] }
  };
  function useRep(rep) { if (RPN === (rep || "") && (rep || RPX === null)) return; RPN = rep || ""; RPX = RPS[rep] || null; FD = RPX ? RPX.FD : FD_INV; FK = {}; FD.forEach(function (f) { FK[f.k] = f; }); IR.i = RPX ? RPX.ir : IR_I0; if (RPX) W.__biRep = "l"; else if (W.__biRep === "l") W.__biRep = ""; }   // "l": a row of filters stands under the headings, as in the EMI log
  // a column heading, also when its filter box stands in the same cell
  function hd(re) { var c = re.test.bind(re), H = headCells(); return H.filter(function (e) { return c(txt(e).replace(/\s*[▲▼↑↓⇅]\s*$/, "")); })[0] || H.filter(function (e) { return [].some.call(e.querySelectorAll("span,div,label,p,b"), function (x) { return !x.children.length && c(txt(x)); }); })[0] || null; }
  // the table of the report: the one whose headings hold its key column
  function tabEl() { if (!RPX) return tableEl(); var t = [].filter.call(qa(".arco-table,.vxe-table,.el-table,.ant-table"), function (x) { return vis(x) && hd(RPX.key) && x.contains(hd(RPX.key)); })[0]; if (t) return t; var th = hd(RPX.key); return th ? (th.closest(".arco-table,.vxe-table,.el-table,.ant-table") || th.closest("table")) : null; }
  function onR() { if (!RPX) return onRep("i"); var k = hd(RPX.key), o = hd(RPX.also); return !!(k && o && o !== k); }
  // the search box on top of the table (Name / Employee ID / Job Number …)
  function repB() { if (!RPX) return repBox("i"); return [].filter.call(qa("input"), function (i) { var p = i.placeholder || i.getAttribute("aria-label") || ""; return vis(i) && /employee|job\s*number|phone\s*numb|name\s*\//i.test(p) && !i.closest("table,.vxe-table,.ant-table,.el-table,.arco-table"); })[0] || null; }
  function gearBtn() { var c = [].filter.call(qa("[title],[aria-label],[class*=setting],i,svg,span,button"), function (e) { if (!vis(e)) return false; var r = e.getBoundingClientRect(); if (r.top > 90 || r.width > 60 || r.height > 60) return false; var s = (e.getAttribute("title") || "") + " " + (e.getAttribute("aria-label") || "") + " " + String(e.className && e.className.baseVal != null ? e.className.baseVal : e.className || ""); return /system\s*settings?|setting|gear|cog/i.test(s); }); return c.length ? c[0].closest("button,a,[role=button],li,span,div") || c[0] : null; }
  async function openR(E) {
    if (!RPX) return openRep(E, "i"); var R = RPX.ir, t0 = Date.now(), N = {}, thr = function (k, ms) { if (N[k] && Date.now() - N[k] < ms) return false; N[k] = Date.now(); return true; }, inMenu = function (e) { return e.closest(NAVX) || e.getBoundingClientRect().left < 260; };
    for (;;) {
      if (E.stop) throw "stop"; if (E.login) t0 = Date.now(); if (Date.now() - t0 > 60000) throw "Couldn't open " + R.lab + " in vWork (does this login have it?)"; imsHooks(); if (onR()) return "here";
      var mn = leaf(R.menu, 40).filter(clr).filter(inMenu)[0]; if (mn) { if (thr("mn", 3500)) { E.say("Opening " + R.lab + "…"); clickEv(mn.closest("a,li,[role=menuitem],[class*=menu-item],[class*=item]") || mn); } await sleep(80); continue; }
      if (R.grp) { var g = leaf(R.grp, 40).filter(clr).filter(inMenu)[0]; if (g) { if (thr("g", 3000)) clickEv(g.closest("[class*=submenu-title],[class*=sub-menu-title],[role=menuitem],li,a") || g); await sleep(80); continue; } }
      if (R.gear) { var gb = gearBtn(); if (gb && thr("gear", 4500)) { E.say("Opening System settings…"); clickEv(gb); await sleep(150); continue; } }
      if (R.app) { var tl = tileOf(R); if (tl) { if (!busy2() && thr("tl", 4500)) { E.say("Opening " + R.lab + "…"); clickEv(tl); } await sleep(80); continue; } }
      var wb = leaf(/^workbench$/i, 20)[0], hm = leaf(/^homepage$/i, 20)[0];
      if (!wb && hm) { if (thr("hm", 3500)) clickEv(hm); await sleep(80); continue; }
      if ((wb || hm) && R.app) { if (Date.now() - t0 > 1500 && R.sec) { var ct = leaf(R.sec, 20).filter(clr)[0]; if (ct && thr("ct", 5000)) clickEv(ct); } if (Date.now() - t0 > 4000 && RPX.find) { var sr = [].filter.call(qa("input"), function (i) { return vis(i) && /search for an app/i.test(i.placeholder || ""); })[0]; if (sr && thr("sr", 9000)) setInput(sr, RPX.find); } }
      await sleep(100);
    }
  }
  // a column far to the right is drawn only when the table is moved sideways: move it until the heading is there
  async function seekCol(re) {
    if (!RPX || hd(re)) return !!hd(re); var t = tabEl(); if (!t) return false; var B = [].filter.call([t].concat([].slice.call(t.querySelectorAll("*"))), function (x) { return x.scrollWidth > x.clientWidth + 30 && x.clientWidth > 120; }), b, k, x0;
    for (k = 0; k < B.length && k < 4; k++) { b = B[k]; x0 = b.scrollLeft; b.scrollLeft = 0; try { b.dispatchEvent(new Event("scroll", { bubbles: true })); } catch (e) { } await sleep(60); for (var s = 0; s < 80; s++) { if (hd(re)) return true; var y = b.scrollLeft; b.scrollLeft += Math.max(160, b.clientWidth * 0.7); try { b.dispatchEvent(new Event("scroll", { bubbles: true })); } catch (e) { } await sleep(90); if (b.scrollLeft === y) break; } b.scrollLeft = x0; } return !!hd(re);
  }
  // these filters act at once: the search box on top is pressed with Enter, else the small 🔄 of the table
  function trigQ(again) { var sb = repB(), r; if (sb && !again) { try { sb.focus(); } catch (e) { } enter(sb); return true; } r = [].filter.call(qa("[class*=refresh],[class*=reload],[title*=efresh],[aria-label*=efresh]"), function (e) { return vis(e) && !e.closest("table"); })[0]; if (r) { clickEv(r.closest("button,[role=button],span,i") || r); return true; } if (sb) { try { sb.focus(); } catch (e) { } enter(sb); return true; } return false; }

  // 👥 the column headings with the fields behind them: rows are paired by the key column (Employee ID …) instead of the IMEI
  function learnColsX(tb, D, R, old) {   // → [[heading, field, format, { raw: shown }], …]
    var P = tb ? compCols(tb, D.heads) : null, by = {}, nth = {}, arr = R.arr, prs = []; (P || []).forEach(function (p) { var t = nc(p[0]); (by[t] = by[t] || []).push(p[1]); if (p[2]) by[nc(p[2]) + "|" + t] = [p[1]]; });
    D.rows.forEach(function (r, i) { var o = arr[i], ii = D.heads.findIndex(function (h) { return RPX.key.test(h); }); if (ii < 0 && !SNN) return; var sh = ii < 0 ? "" : String(r[ii] || "").trim(); if (!sh || !o || String(o[R.im]).trim() !== sh) o = (sh && arr.filter(function (x) { return String(x[R.im]).trim() === sh || (x[R.im2] && String(x[R.im2]).trim() === sh); })[0]) || (SNN ? arr.filter(function (x) { var c = String(x[R.im] == null ? "" : x[R.im]).trim(); return isNo(c) && r.some(function (z) { return String(z).trim() === c; }); })[0] : null); if (o) prs.push([r, o]); });
    var ks = {}; arr.slice(0, 30).forEach(function (o) { Object.keys(o).forEach(function (k) { if (prim(o[k])) ks[k] = 1; else if (o[k] && !Array.isArray(o[k])) Object.keys(o[k]).forEach(function (q) { if (prim(o[k][q])) ks[k + "." + q] = 1; }); }); }); ks = Object.keys(ks);
    var val = function (o, k) { return k in o ? o[k] : at(o, String(k).split(".")); }, used = {}, out = [], fits = function (raw, sh) { if (sh === "" || sh === "-" || sh === "--") return raw == null || raw === "" ? 1 : 0; if (sameT(raw, sh)) return 2; var F = ["d/", "d-", "t", "s", "m/", "m-", "f/", "f-"]; for (var i = 0; i < F.length; i++) { var x = dshow(raw, F[i]); if (x && x === sh) return F[i]; } return 0; };
    D.heads.forEach(function (h, ci) {
      if (!h || /^(#|no\.?|seq|operation|action)$/i.test(h)) return; var tk = nc(h), g = (D.groups || [])[ci] || "", n0 = nth[tk] = (nth[tk] || 0) + 1, k = (by[nc(g) + "|" + tk] || [])[0] || (by[tk] || [])[Math.min(n0, (by[tk] || []).length) - 1] || "", dup = D.heads.filter(function (x) { return nc(x) === tk; }).length > 1;
      if (k && !prs.some(function (p) { return val(p[1], k) !== undefined; }) && prs.length) { var alt = ks.filter(function (x) { return nc(x) === nc(k); })[0]; if (alt) k = alt; }
      var ok = ((old && old.cols || []).filter(function (c) { return nc(c[0]) === nc(dup && g ? g + h : h) || nc(c[0]) === tk; })[0] || [])[1] || ""; if (!k && ok && prs.length && prs.every(function (p) { var sh = String(p[0][ci] || "").trim(); return fits(val(p[1], ok), sh); })) k = ok;
      if (!k) {   // by the values on the screen, then by the name
        var sc = ks.map(function (x) { var n = 0, bad = 0; prs.forEach(function (p) { var sh = String(p[0][ci] || "").trim(), f = fits(val(p[1], x), sh); if (f && f !== 1) n++; else if (!f) bad++; }); return { k: x, n: n, bad: bad, nm: nc(x) === tk ? 4 : nc(x).indexOf(tk) >= 0 || tk.indexOf(nc(x)) >= 0 ? 2 : /(name|desc|text|label)$/i.test(x) ? 1 : 0, used: used[x] ? 1 : 0 }; }).filter(function (x) { return x.n > 0 && x.bad === 0; }).sort(function (a, b) { return b.nm - a.nm || a.used - b.used || b.n - a.n; })[0];
        if (sc) k = sc.k; else { var words = String(h).toLowerCase().match(/[a-z0-9]+/g) || [], ini = ks.filter(function (x) { return !used[x] && (nc(x) === tk || (words.length > 1 && words.every(function (w) { return w.length < 3 || nc(x).indexOf(w.slice(0, 4)) >= 0; }))); })[0]; k = ini || ""; }
      }
      var fm = "", dic = {}, nd = 0; prs.forEach(function (p) { var sh = String(p[0][ci] || "").trim(); if (!k || !sh || sh === "-" || sh === "--") return; var raw = val(p[1], k), f = fits(raw, sh); if (f === 2 && STH.test(h) && STC.test(String(raw).trim())) { dic[String(raw).trim()] = sh; nd++; return; } if (f === 2 || f === 1) return; if (f) { fm = fm || f; return; } if (prim(raw) && raw != null && String(raw).length < 60) { dic[String(raw)] = sh; nd++; } });
      if (k) used[k] = 1; out.push([dup ? (g ? g + " · " + h : n0 > 1 ? h + " " + n0 : h) : h, k, fm, nd ? dic : 0]);
    });
    return { cols: out, sure: !!P };
  }
  // the list of rows in an answer, with the field that tells one person from another (a field whose values differ on the whole page)
  function listX(j) {
    var best = null; (function w(o, p, d) { if (!o || typeof o !== "object" || d > 6) return; if (Array.isArray(o)) { if (o.length && o[0] && typeof o[0] === "object" && !Array.isArray(o[0]) && Object.keys(o[0]).length > 4 && (!best || o.length > best.arr.length)) best = { arr: o, p: p, im: "", im2: "" }; return; } Object.keys(o).forEach(function (k) { w(o[k], p.concat(k), d + 1); }); })(j, [], 0); if (!best) return null;
    var A = best.arr, ks = Object.keys(A[0]).filter(function (k) { return prim(A[0][k]); }), uniq = function (k) { var S = {}, n = 0; for (var i = 0; i < A.length; i++) { var v = A[i][k]; if (v == null || v === "") return false; v = String(v); if (S[v]) return false; S[v] = 1; n++; } return n > 0; };
    best.im = ks.filter(function (k) { return RPX.kf.test(k) && uniq(k); })[0] || ks.filter(function (k) { return /(^|_)id$|Id$/.test(k) && uniq(k); })[0] || (A.length > 1 ? ks.filter(uniq)[0] : "") || "\u0000"; return best;
  }
  // which wanted filters the rows don't keep (lists and days, read from the rows themselves)
  function wrongX(E, f, get) {
    var bad = []; FD.forEach(function (d) { var w = f[d.k], X, n = 0; if (!has(w) || (d.t !== "list" && d.t !== "date")) return; X = get(new RegExp("^" + d.lab.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s*") + "$", "i")); if (!X || !X.n) return;
      if (d.t === "list") { var L = w.map(function (x) { return nrm(typeof x === "string" ? x : x.l); }); Object.keys(X.T).forEach(function (t) { if (L.indexOf(nrm(t)) < 0) n += X.T[t]; }); }
      else { var sp = spanOf(w); Object.keys(X.T).forEach(function (t) { var q = E.EN.dp(t), y = q && q.y + "-" + q.m + "-" + q.d; if (!y || y < sp[0] || y > sp[1]) n += X.T[t]; }); }
      if (n > X.n * 0.01) bad.push(d.k); }); return bad;
  }
  // a box that takes several values (Employee ID …): to learn how vWork sends them two are typed, else all of them
  function manyT(w, all) { var L = (w || []).map(function (x) { return String(x && x.l != null ? x.l : x).trim(); }).filter(Boolean); if (!all) { L = L.slice(0, 2); if (L.length < 2) L.push(L[0] === "0" ? "1" : "0"); } return L.join(",") || "0"; }
  // waits that also work in a hidden tab, where the browser slows its clock down: a small worker keeps the time, and every call of the robot wakes what is due
  var TKW = null, SLQ = [];
  function sleep(ms) {
    return new Promise(function (r) {
      var q = { at: Date.now() + ms, go: function () { if (!q.ok) { q.ok = 1; r(); } } }, i; SLQ.push(q); if (SLQ.length > 300) SLQ = SLQ.filter(function (x) { return !x.ok; }); if (!D0.hidden) return void setTimeout(q.go, ms);
      if (TKW === null) try { TKW = { w: new Worker(URL.createObjectURL(new Blob(["onmessage=function(e){setTimeout(function(){postMessage(e.data[0])},e.data[1])}"], { type: "text/javascript" }))), m: {}, i: 0 }; TKW.w.onmessage = function (e) { var f = TKW.m[e.data]; delete TKW.m[e.data]; if (f) f(); }; } catch (e) { TKW = false; }
      if (TKW) { i = ++TKW.i; TKW.m[i] = q.go; TKW.w.postMessage([i, ms]); } setTimeout(q.go, ms + (TKW ? 1500 : 0));
    });
  }
  function slWake() { var n = Date.now(); SLQ = SLQ.filter(function (q) { if (!q.ok && q.at <= n) q.go(); return !q.ok; }); }
/*@@ENGINE@@*/
  // ---------- questions as objects, whatever form vWork sends them in
  function qObj(tp) {   // → { w: "j" JSON | "f" form | "d" form data | "q" address, o }
    var b = tp.b || "", o = {}, par = function (s) { s.split("&").forEach(function (p) { var i = p.indexOf("="); if (i > 0) { var k = dec(p.slice(0, i)), v = dec(p.slice(i + 1)); if (o[k] === undefined) o[k] = v; else o[k] = [].concat(o[k], v); } }); return o; };
    if (/^\s*[\[{]/.test(b)) return { w: "j", o: pj(b) || {} }; if (b.charAt(0) === "\u0001") return { w: "d", o: par(b.slice(1)) }; if (/=/.test(b)) return { w: "f", o: par(b) }; return { w: "q", o: par(tp.p.split("?")[1] || "") };
  }
  function enc1(o) { var L = []; Object.keys(o).forEach(function (k) { [].concat(o[k]).forEach(function (v) { L.push(encodeURIComponent(k) + "=" + encodeURIComponent(v == null ? "" : v)); }); }); return L.join("&"); }
  function mkRq(tp, w, o, h) { var u = tp.o + tp.p, r = { m: tp.m, u: u, h: h, b: "" }; if (w === "j") r.b = JSON.stringify(o); else if (w === "f") r.b = enc1(o); else if (w === "d") { r.fd = []; Object.keys(o).forEach(function (k) { [].concat(o[k]).forEach(function (v) { r.fd.push([k, v == null ? "" : String(v)]); }); }); } else r.u = tp.o + tp.p.split("?")[0] + "?" + enc1(o); return r; }
  function arrP(v) { return Array.isArray(v) && v.every(prim); }
  function nodes(o) { var L = []; (function w(x, p) { if (prim(x) || arrP(x)) { if (p.length) L.push({ p: p, v: x }); return; } Object.keys(x).forEach(function (k) { w(x[k], p.concat(Array.isArray(x) ? +k : k)); }); })(o, []); return L; }
  function eqv(a, b) { return JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b); }
  function blank(v) { return v == null || v === "" || (Array.isArray(v) && !v.length); }
  function setP(o, p, v) { var x = o, i; for (i = 0; i < p.length - 1; i++) { if (x[p[i]] == null || typeof x[p[i]] !== "object") x[p[i]] = typeof p[i + 1] === "number" ? [] : {}; x = x[p[i]]; } if (v === undefined) delete x[p[p.length - 1]]; else x[p[p.length - 1]] = v; }
  // ---------- page number and page size of a question
  var PNX = /^(page(_?(num|no|index|number))?|current(_?page)?|cur(rent)?_?page(_?(num|no|index))?|pn|page_?now)$/i, PSX = /^(page_?(size|limit|rows|count)|size|limit|rows|per_?page|ps|page_?len(gth)?)$/i, POX = /^(offset|start(_?(row|index|no|num))?|skip|first(_?result)?|begin(_?(index|row|no))?|row_?(start|from))$/i;
  function pgSpec(o) {
    var N = nodes(o).filter(function (n) { return prim(n.v) && /^\d{1,7}$/.test(String(n.v)); }), last = function (n) { var p = n.p.filter(function (x) { return typeof x === "string"; }); return p[p.length - 1] || ""; }, dir = function (n) { return n.p.slice(0, -1).join("."); }, S = N.filter(function (n) { return PSX.test(last(n)) && +n.v > 1; }), A = N.filter(function (n) { return PNX.test(last(n)) && +n.v < 3; }), O = N.filter(function (n) { return POX.test(last(n)) && +n.v === 0; });
    var s = S.filter(function (x) { return A.concat(O).some(function (a) { return dir(a) === dir(x); }); })[0] || S[0], a = s && (A.filter(function (x) { return dir(x) === dir(s); })[0] || A[0]), f = s && !a && (O.filter(function (x) { return dir(x) === dir(s); })[0] || O[0]); if (!s) return null;
    return a ? { k: "p", p: a.p, z: s.p, b: +a.v, own: +s.v, t: typeof a.v } : f ? { k: "o", p: f.p, z: s.p, b: 0, own: +s.v, t: typeof f.v } : null;
  }
  function setPg(o, g, n, z) { var v = g.k === "o" ? n * z : g.b + n; setP(o, g.p, g.t === "string" ? String(v) : v); setP(o, g.z, g.t === "string" ? String(z) : z); }
  // ---------- the list in an answer: the longest list of records, the one with IMEI numbers first
  function listIn(j) {
    if (RPX) return listX(j);
    var R = rowsIn(j), best = null; if (R && R.arr.length) return { arr: R.arr, p: R.p, im: R.im, im2: R.im2 }; (function w(o, p, d) { if (!o || typeof o !== "object" || d > 6) return; if (Array.isArray(o)) { if (o.length && o[0] && typeof o[0] === "object" && Object.keys(o[0]).length > 7 && (!best || o.length > best.arr.length)) best = { arr: o, p: p, im: "", im2: "" }; return; } Object.keys(o).forEach(function (k) { w(o[k], p.concat(k), d + 1); }); })(j, [], 0);
    if (best) { var ks = Object.keys(best.arr[0]); best.im = ks.filter(function (k) { return /^imei(_?1|no|code)?$/i.test(k); })[0] || ks.filter(function (k) { return /imei|serial/i.test(k) && !/2/.test(k); })[0] || ks[0]; best.im2 = ks.filter(function (k) { return /imei_?2/i.test(k); })[0] || ""; } return best;
  }
  function totPath(j) { var best = null; (function w(o, p, d) { if (best || !o || typeof o !== "object" || d > 5 || Array.isArray(o)) return; Object.keys(o).forEach(function (k) { if (!best && /^(total|totalCount|totalNum|totalSize|totalElements|totalRecords?|totalRows?|totalItems|totalRecordCount|count|recordsTotal|rowCount|recordCount|rowTotal|total_?count)$/i.test(k) && prim(o[k]) && isFinite(+o[k]) && +o[k] >= 0 && o[k] !== "" && o[k] != null) best = p.concat(k); }); Object.keys(o).forEach(function (k) { w(o[k], p.concat(k), d + 1); }); })(j, [], 0); return best; }
  function emptyList(j) { var f = null; (function w(o, p, d) { if (f || !o || typeof o !== "object" || d > 5) return; if (Array.isArray(o)) { if (!o.length) f = p; return; } Object.keys(o).forEach(function (k) { w(o[k], p.concat(k), d + 1); }); })(j, [], 0); return f; }
  // ================= the screen: boxes, lists that open, ticks, calendar =================
  function flo(e) { var s; try { s = (e.ownerDocument.defaultView || W).getComputedStyle(e).position; } catch (x) { return false; } return s === "absolute" || s === "fixed"; }
  function floats() { var L = []; docs().forEach(function (d) { [].forEach.call(d.querySelectorAll("body > *,body > * > *,[class*=pop],[class*=dropdown],[class*=overlay],[class*=trigger],[class*=picker],[class*=panel],[class*=select],[class*=menu],[role=listbox],[role=tree],[role=dialog]"), function (e) { if (L.indexOf(e) < 0 && vis(e) && flo(e)) L.push(e); }); }); return L; }
  async function openBox(E, b, need) {   // presses a filter box until its list (or calendar) is open → the floating frame
    var was = floats(), B = b.getBoundingClientRect(), t = selTarget(b), S = [["mouse", t], ["touch", t], ["self", b], ["click", t]], k, see = function () {
      var N = floats().filter(function (e) { if (was.indexOf(e) >= 0 || e.contains(b)) return false; var r = e.getBoundingClientRect(); return r.width > 60 && r.height > 24 && r.left < B.right + 420 && r.right > B.left - 420 && !/toast|message|notif|tooltip/i.test(String(e.className)); }); N = N.filter(function (e) { return !N.some(function (o) { return o !== e && o.contains(e); }); }); if (need) N = N.filter(need); return N.sort(function (x, y) { var q = function (e) { var r = e.getBoundingClientRect(); return Math.abs(r.left - B.left) + Math.min(Math.abs(r.top - B.bottom), Math.abs(r.bottom - B.top)) * 2; }; return q(x) - q(y); })[0] || null;
    }, p;
    for (k = 0; k < S.length; k++) { if (S[k][0] === "click") clickEv(S[k][1]); else pressIt(S[k][1], S[k][0]); p = await until(see, k ? 500 : 750, 40); if (p) { await until(function () { return rowsOf(p).length || p.querySelector("input"); }, 900, 40); return p; } }
    for (k = 0; k < 2; k++) if (await realTap(t)) { p = await until(see, 1500, 40); if (p) return p; } return null;
  }
  async function closeBox(p, b) { if (!p || !p.isConnected || !vis(p)) return; esc0(); if (!(await until(function () { return !p.isConnected || !vis(p); }, 160, 30))) { var l = labRect(/^category$/i) || labRect(/^remarks?$/i); pressIt(l ? l.el : D0.body); if (!(await until(function () { return !p.isConnected || !vis(p); }, 300, 30))) { pressIt(selTarget(b)); await until(function () { return !p.isConnected || !vis(p); }, 300, 30); } } }
  var NOOPT = /contains\s*subordinates|^include\s*subor|^does\s*not\s*inclu|^(confirm|cancel|ok|reset|clear|select\s*all|all|no\s*data|loading.*|only\s*enabled|demo\s*phone\s*included|暂无.*|确定|取消|\d+\s*\/\s*\d+)$/i;
  function rowsOf(p) {   // the entries of an open list: [{ t, el, cb, on, dis }]
    var L = [], seen = [], tw = p.ownerDocument.createTreeWalker(p, 4, null), n;
    while ((n = tw.nextNode())) {
      var s = String(n.nodeValue || "").replace(/\s+/g, " ").trim(), e = n.parentElement; if (!s || s.length > 160 || !e || /^[▸▾▶▼►⊕⊖+\-✕×✓☑☐]+$/.test(s) || /^(STYLE|SCRIPT)$/.test(e.tagName)) continue;
      var r = e.closest("li,label,[role=option],[role=treeitem],[class*=option],[class*=tree-node],[class*=treenode],[class*=node],[class*=item]"); if (!r || !p.contains(r) || r === p || r.getBoundingClientRect().height > 64) r = e.parentElement && e.parentElement !== p && e.parentElement.getBoundingClientRect().height < 48 ? e.parentElement : e; if (seen.indexOf(r) >= 0) { var o = L[seen.indexOf(r)]; if (o.t.indexOf(s) < 0) o.t += " " + s; continue; } if (!vis(r)) continue;
      seen.push(r); var ti = r.getAttribute("title") || e.getAttribute("title") || "", cb = r.querySelector("input[type=checkbox],input[type=radio]") || r.querySelector("[class*=checkbox]") || null; L.push({ t: ti.length > s.length ? ti.trim() : s, el: r, cb: cb, tx: e });
    }
    L.forEach(function (x) { var c = x.cb, k = cls(x.el) + " " + (c ? cls(c) + " " + (c.parentElement ? cls(c.parentElement) : "") : ""); x.on = !!((c && c.checked) || x.el.getAttribute("aria-selected") === "true" || x.el.getAttribute("aria-checked") === "true" || (c && c.getAttribute && c.getAttribute("aria-checked") === "true") || /(^|[\s_-])(checked|selected|is-active)([\s_-]|$)/i.test(k)); x.dis = /disabled/i.test(k) || x.el.getAttribute("aria-disabled") === "true"; });
    return L;
  }
  function rowFor(p, lab) { var L = rowsOf(p).filter(function (x) { return !x.dis; }), w = nrm(lab), k = lab.replace(/\s+/g, " ").trim().toLowerCase(); return L.filter(function (x) { return x.t.toLowerCase() === k; })[0] || L.filter(function (x) { return nrm(x.t) === w && w; })[0] || L.filter(function (x) { return /(…|\.\.\.)$/.test(x.t) && w.indexOf(nrm(x.t.replace(/(…|\.\.\.)$/, ""))) === 0; })[0] || null; }
  function seekIn(p, b) { return [].filter.call(p.querySelectorAll("input"), function (i) { return vis(i) && !i.readOnly && !i.disabled && !/^(checkbox|radio|hidden)$/.test(i.type); })[0] || [].filter.call(b.querySelectorAll("input"), function (i) { return vis(i) && !i.readOnly && !i.disabled && !/^(checkbox|radio|hidden)$/.test(i.type); })[0] || null; }
  async function readShown(p) {   // every entry of an open list, scrolled through
    var seen = {}, out = [], sb = scrollBox(p), q, add = function () { rowsOf(p).forEach(function (x) { if (!NOOPT.test(x.t) && !seen[x.t]) { seen[x.t] = 1; out.push(x.t); } }); }; add();
    for (q = 0; sb && q < 80; q++) { var y = sb.scrollTop; sb.scrollTop += Math.max(60, sb.clientHeight * 0.85); await sleep(q % 6 === 5 ? 240 : 80); add(); if (sb.scrollTop === y) break; } if (sb) sb.scrollTop = 0; return out.slice(0, 5000);
  }
  async function findRow(E, p, b, lab) {
    var r = rowFor(p, lab), sk, sb, q, words; if (r) return r; sk = seekIn(p, b); if (sk) { words = [lab, lab.slice(0, 24), lab.split(/[(（_]/)[0]].filter(function (x, i, a) { return x.trim().length > 1 && a.indexOf(x) === i; }); for (q = 0; q < words.length; q++) { setInput(sk, words[q]); if (q) enter(sk); r = await until(function () { return rowFor(p, lab); }, q ? 1400 : 2600, 60); if (r) return r; } setInput(sk, ""); await sleep(250); }
    sb = scrollBox(p); for (q = 0; sb && q < 60; q++) { r = rowFor(p, lab); if (r) return r; var y = sb.scrollTop; sb.scrollTop += Math.max(60, sb.clientHeight * 0.85); await sleep(q % 6 === 5 ? 260 : 70); if (sb.scrollTop === y && q > 3) break; } return rowFor(p, lab);
  }
  async function tickRow(p, b, r, want) {   // want = 1: ticked, 0: not ticked
    var lab = r.t, now = function () { if (!p.isConnected || !vis(p)) return { gone: 1 }; var x = rowFor(p, lab); return x || null; }, ok = function () { var x = now(); if (!x) return null; if (x.gone) return 1; return !!x.on === !!want ? 1 : null; }, box0 = boxText(b), S = [], k, bx = function () { return boxText(b) !== box0 && !!want && nrm(boxText(b)).indexOf(nrm(lab).slice(0, 18)) >= 0 ? 1 : null; };
    if (!!r.on === !!want) return true; if (r.cb && vis(r.cb)) S.push(["mouse", r.cb]); S.push(["mouse", r.tx || r.el], ["touch", r.cb && vis(r.cb) ? r.cb : r.el], ["self", r.el]);
    for (k = 0; k < S.length; k++) { pressIt(S[k][1].isConnected ? S[k][1] : (rowFor(p, lab) || r).el, S[k][0]); if (await until(function () { return ok() || bx(); }, k ? 420 : 520, 35)) return true; } if (await realTap(r.cb && vis(r.cb) ? r.cb : r.el)) return !!(await until(function () { return ok() || bx(); }, 900, 40)); return false;
  }
  function okBtn(p) { return [].filter.call(p.querySelectorAll("button,[role=button],a,span"), function (e) { return vis(e) && /^(confirm|ok|sure|apply|确定|确认)$/i.test(txt(e)); })[0] || null; }
  function fBox(f) { var re = typeof f === "string" ? FK[f].re : f.re; return RPX ? lgBox(re) : frameOf(re); }
  // ---------- calendar with two months, whatever kit: day numbers in a grid, year and month above them (as text or in small boxes)
  function calOf(p) {
    var C = [].filter.call(p.querySelectorAll("td,div,span,li,button,a"), function (e) { return /^\d{1,2}$/.test(String(e.textContent || "").trim()) && vis(e) && ![].some.call(e.children, function (c) { return /^\d{1,2}$/.test(String(c.textContent || "").trim()); }); }).map(function (e) { var r = e.getBoundingClientRect(); return { e: e, d: +e.textContent, x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; }), G = [], cur;
    C.sort(function (a, b) { return Math.abs(a.y - b.y) < 6 ? a.x - b.x : a.y - b.y; }); var rows = []; C.forEach(function (c) { var r = rows[rows.length - 1]; if (r && Math.abs(r[0].y - c.y) < 6) r.push(c); else rows.push([c]); }); rows = rows.filter(function (r) { return r.length >= 7; }); if (rows.length < 4) return [];
    var nG = Math.round(rows[0].length / 7), i, k; for (k = 0; k < nG; k++) { cur = []; rows.forEach(function (r) { cur.push.apply(cur, r.slice(k * 7, k * 7 + 7)); }); if (cur.length >= 28) G.push(cur); }
    var T = []; [].forEach.call(p.querySelectorAll("input"), function (n) { if (vis(n) && n.value) { var r = n.getBoundingClientRect(); T.push({ t: n.value.trim(), x: r.left + r.width / 2, y: r.top + r.height / 2 }); } }); var tw = p.ownerDocument.createTreeWalker(p, 4, null), n; while ((n = tw.nextNode())) { var s = String(n.nodeValue || "").trim(); if (!s || s.length > 30 || !n.parentElement || !vis(n.parentElement)) continue; var rr = n.parentElement.getBoundingClientRect(); T.push({ t: s, x: rr.left + rr.width / 2, y: rr.top + rr.height / 2 }); }
    return G.map(function (g) {
      var x0 = Math.min.apply(null, g.map(function (c) { return c.x; })) - 16, x1 = Math.max.apply(null, g.map(function (c) { return c.x; })) + 16, y0 = g[0].y - 6, H = T.filter(function (t) { return t.y < y0 && t.y > y0 - 130 && t.x > x0 && t.x < x1; }), y = 0, m = -1, hy = 0; H.forEach(function (t) { var a = /(19|20)\d{2}/.exec(t.t); if (a && !y) { y = +a[0]; hy = t.y; } var b = MONS.findIndex(function (z) { return new RegExp("(^|[^a-z])" + z + "[a-z]*", "i").test(t.t); }); if (b >= 0 && m < 0) m = b; else if (m < 0 && (a = /(^|\D)(\d{1,2})\s*月/.exec(t.t))) m = +a[2] - 1; }); if (m < 0) H.forEach(function (t) { if (m < 0 && /^(0?[1-9]|1[0-2])$/.test(t.t) && Math.abs(t.y - hy) < 8) m = +t.t - 1; });
      var i1 = g.findIndex(function (c) { return c.d === 1; }), days = {}; for (i = i1; i >= 0 && i < g.length; i++) { if (i > i1 && g[i].d === 1) break; days[g[i].d] = g[i].e; }
      var sm = [].filter.call(p.querySelectorAll("button,i,a,span,svg,div"), function (e) { var r = e.getBoundingClientRect(); return hy && r.width > 3 && r.width < 40 && r.height < 40 && r.height > 3 && Math.abs(r.top + r.height / 2 - hy) < 15 && r.left + r.width / 2 > x0 - 14 && r.left + r.width / 2 < x1 + 14 && vis(e) && !/^\d+$/.test(txt(e)) && !/[a-z]{3}/i.test(txt(e)) && !e.querySelector("input"); }); sm = sm.filter(function (e) { return !sm.some(function (o) { return o !== e && o.contains(e); }); }).map(function (e) { var r = e.getBoundingClientRect(); return { e: e, x: r.left + r.width / 2 }; }).sort(function (a, b) { return a.x - b.x; });
      var hx = H.filter(function (t) { return Math.abs(t.y - hy) < 10 && /[a-z]{3}|\d{4}|月/i.test(t.t); }).map(function (t) { return t.x; }), a0 = Math.min.apply(null, hx), a1 = Math.max.apply(null, hx), LA = sm.filter(function (s) { return s.x < a0 - 12; }), RA = sm.filter(function (s) { return s.x > a1 + 12; });
      return { y: y, m: m, days: days, back: LA.length ? LA[LA.length - 1].e : null, fwd: RA.length ? RA[0].e : null, back2: LA.length > 1 ? LA[0].e : null, fwd2: RA.length > 1 ? RA[RA.length - 1].e : null };
    }).filter(function (g) { return g.y && g.m >= 0; });
  }
  async function hitIt(el, n) { if (n && (await realTap(el))) return; pressIt(el); }   // second try: like a finger, where the app can do that
  async function pickDay(p, ymd, n) {
    var a = ymd.split("-").map(Number), want = a[0] * 12 + a[1] - 1, G, g, q, was; for (q = 0; q < 90; q++) { G = calOf(p); if (!G.length) return false; g = G.filter(function (x) { return x.y * 12 + x.m === want && x.days[a[2]]; })[0]; if (g) { await hitIt(g.days[a[2]], n); return true; } var lo = G[0], hi = G[G.length - 1], back = lo.y * 12 + lo.m > want, far = back ? lo.y * 12 + lo.m - want >= 12 : want - (hi.y * 12 + hi.m) >= 12, bt = far && (back ? lo.back2 : hi.fwd2 || lo.fwd2) || (back ? lo.back : hi.fwd || lo.fwd); if (!bt) return false; /* « » jump a year at a time */ was = lo.y * 12 + lo.m + "|" + (hi.y * 12 + hi.m); await hitIt(bt, n); await until(function () { var X = calOf(p); return X.length && X[0].y * 12 + X[0].m + "|" + (X[X.length - 1].y * 12 + X[X.length - 1].m) !== was; }, 700, 30); } return false;
  }
  function boxDates(b) { var L = []; [].forEach.call(b.querySelectorAll("input"), function (i) { var m = /(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/.exec(i.value || ""); if (m) L.push(m[1] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[3]).slice(-2)); }); if (!L.length) (txt(b).match(/\d{4}[-\/.]\d{1,2}[-\/.]\d{1,2}/g) || []).forEach(function (s) { var m = s.split(/[-\/.]/); L.push(m[0] + "-" + ("0" + m[1]).slice(-2) + "-" + ("0" + m[2]).slice(-2)); }); return L; }
  async function setDate(E, f, a, z) {   // a, z = the days wanted on the screen, or "" = any span (only to learn where vWork puts it)
    var b = fBox(f), p, d, n, L; for (n = 0; n < 3; n++) { b = fBox(f); if (!b) throw "“" + f.lab + "” was not found in vWork"; p = await openBox(E, b, function (e) { return calOf(e).length > 0; }); if (!p) continue; if (!a) { d = leaf(/^(last|nearly)\s*30\s*days$|^this\s*month$|^last\s*month$|^today$/i, 20).filter(function (e) { return p.contains(e); })[0]; if (d) await hitIt(d, n); else { var G = calOf(p)[0]; if (G && G.days[3]) { await hitIt(G.days[3], n); await sleep(120); G = calOf(p)[0]; if (G && G.days[5]) await hitIt(G.days[5], n); } } } else { if (!(await pickDay(p, a, n))) { await closeBox(p, b); continue; } await sleep(90); if (!p.isConnected || !vis(p)) { p = await openBox(E, b); if (!p) continue; } if (!(await pickDay(p, z, n))) { await closeBox(p, b); continue; } }
      await sleep(80); var ok = p.isConnected && vis(p) && okBtn(p); if (ok) await hitIt(ok, n); L = await until(function () { b = fBox(f) || b; var x = boxDates(b); return x.length > 1 && (!a || (x[0] === a && x[1] === z)) ? x : null; }, 900, 40); await closeBox(p, b); if (L) return L; if (n < 2) await clearOne({ lab: f.lab, box: b, re: f.re }, 1); }
    if (RPX) { L = await typeDates(f, a, z); if (L) return L; }   // 👥 the column pickers of the people lists also take typed days
    throw RPX ? { after: f.k } : "vWork didn't take the dates of “" + f.lab + "”";
  }
  function keyE(el, k) { var w = el.ownerDocument.defaultView || W; ["keydown", "keypress", "keyup"].forEach(function (t) { try { el.dispatchEvent(new w.KeyboardEvent(t, { key: k || "Enter", code: k || "Enter", keyCode: 13, which: 13, bubbles: true })); } catch (e) { } }); }
  async function typeDates(f, a, z) {   // types both days into the two boxes of a range picker (start ↵, end ↵), in the forms vWork may want
    var A = a || ymdOf(dayAdd(-29)), Z = z || ymdOf(dayAdd(0)), FM = [function (d) { return d; }, function (d) { return d.replace(/-/g, "/"); }], q, j, b, I, L;
    for (q = 0; q < FM.length; q++) { b = fBox(f); if (!b) return null; I = [].filter.call(b.querySelectorAll("input"), function (i) { return !/^(checkbox|radio|hidden)$/.test(i.type) && vis(i); }); if (I.length < 2) return null;
      for (j = 0; j < 2; j++) { pressIt(I[j]); await sleep(120); setInput(I[j], FM[q](j ? Z : A)); keyE(I[j]); await sleep(160); } esc0(); try { I[1].blur(); } catch (e) { }
      L = await until(function () { var x = boxDates(fBox(f) || b); return x.length > 1 && x[0] === A && x[1] === Z ? x : null; }, 1200, 40); if (L) return L; await clearOne({ lab: f.lab, box: fBox(f) || b, re: f.re }, 1); }
    return null;
  }
  // ================= the report page: empty all filters, press Query, catch the question and its answer =================
  function valT(f) { var b = fBox(f); if (!b) return ""; if (f.t === "date") { var I = [].filter.call(b.querySelectorAll("input"), function (i) { return !/^(checkbox|radio|hidden)$/.test(i.type); }); return I.length ? I.map(function (i) { return String(i.value || "").trim(); }).filter(function (x) { return x && !PHTXT.test(x); }).join(" ") : boxDates(b).join(" "); } return boxText(b).replace(/^demo\s*phone\s*included$/i, ""); }
  function invFilled() { var out1 = []; FD.forEach(function (f) { if (valT(f)) out1.push({ lab: f.lab, box: fBox(f), re: f.re, get: function () { return valT(f) ? fBox(f) : null; } }); }); return out1; }
  async function resetAll(E) {
    E.say("Emptying all filters in vWork…"); var sb = repB(), rb = resetBtn(sb), n, L; esc0(); if (sb && sb.value) setInput(sb, ""); if (rb) { pressIt(rb); await until(function () { return !invFilled().length; }, 900, 40); await sleep(140); } for (n = 1; n < 4; n++) { L = invFilled(); if (!L.length) break; for (var i = 0; i < L.length; i++) await clearOne(L[i], n); } sb = repB(); if (sb && sb.value) setInput(sb, ""); L = invFilled(); if (L.length) E.log("not empty: " + L.map(function (x) { return x.lab; }).join(", ")); return L.map(function (x) { return x.lab; });
  }
  async function pressQuery(E, what) {   // → { q: the question with its answer (q.j), R: its list } or { bad: message } or { D: table }
    var sb = repB(), qb = RPX ? null : qBtn(sb), t0, seen0 = (eimToast(), (W.__biEimToast || []).length), lp = E.L.tp ? E.L.tp.p.split("?")[0] : "", tb0; if (!qb && !RPX) throw "The Query button of vWork was not found"; netAll().forEach(function (r) { r.old = 1; }); tb0 = tabEl(); tb0 = tb0 ? txt(tb0).slice(0, 700) : ""; E.say(what || "vWork is searching…"); esc0(); t0 = Date.now(); if (qb) pressIt(qb); else trigQ();
    var got = await until(function () {
      var N = netAll().filter(function (r) { return !r.old; }), dn = N.filter(function (r) { return r.done; }), i, r, R; if (!N.length && Date.now() - t0 > 900 && !E.qp) { E.qp = 1; if (qb) clickEv(qb); else trigQ(1); } eimToast();
      for (i = 0; i < dn.length; i++) { r = dn[i]; if (!r.t) continue; r.j = r.j || pj(r.t); if (r.R === undefined) r.R = listIn(r.j) || null; if (r.R && r.R.arr.length && (r.R.im || (lp && r.u.indexOf(lp) > 0))) return { q: r, R: r.R }; }
      if (dn.length && dn.length === N.length && Date.now() - dn[dn.length - 1].done > 350) { var e = dn.filter(function (r) { return r.t && (lp ? r.u.indexOf(lp) > 0 : totalIn(r.j) >= 0 || emptyList(r.j)); }).pop(); if (e) { var c = codeOf(e.j), ok = E.L.sc || okCode(c ? c[0] : ""); if (totalIn(e.j) === 0 || (ok && c && String(ok[1]) === String(c[1])) || (emptyList(e.j) && !msgOf(e.j))) return { q: e, R: null }; return { bad: msgOf(e.j) || "error " + (c ? c[1] : "") }; } }
      var T = (W.__biEimToast || []).slice(seen0); if (T.length && !N.length && Date.now() - t0 > 1200) return { bad: T[0].s }; if (Date.now() - t0 > 3500 && !busy2()) { var t = tabEl(), D = t ? tabRead(t) : null; if (D && D.rows.length && (txt(t).slice(0, 700) !== tb0 || Date.now() - t0 > 9000) && !N.some(function (r) { return !r.done; })) return { D: D, t: t }; if (Date.now() - t0 > 6000 && totalTxt() === 0) return { zero: 1 }; } return null;
    }, 90000, 50); E.qp = 0; if (!got) { E.noA = (E.noA || 0) + 1; var na = new Error("vWork didn't answer the query" + (E.noA > 1 ? ", twice for 90 seconds. Please try again later" : "")); if (E.noA > 1) na.open = 1; throw na; } E.noA = 0; return got;
  }
  // ---------- which entry of vWork's own lists stands behind an entry on the screen
  function listsWith(texts, since) {   // the answers that hold these texts → [{ r, p (path), lk (key of the name), ck (key of the children), arr, n }]
    var out1 = [], w0 = texts.map(function (t) { return t.replace(/\s+/g, " ").trim(); }).filter(function (t) { return t && !NOOPT.test(t); }), W1 = {}; w0.forEach(function (t) { W1[t.toLowerCase()] = 1; }); if (!w0.length) return out1;
    netAll().forEach(function (r) {
      if (!r.t || !r.done || r.t.length > 6e6 || (since && r.done < since)) return; if (!w0.slice(0, 6).some(function (t) { return r.t.indexOf(JSON.stringify(t).slice(1, -1)) >= 0 || r.t.indexOf(t) >= 0; })) return; var j = r.j = r.j || pj(r.t), best = null; if (!j) return;
      (function w(o, p, d) { if (!o || typeof o !== "object" || d > 7) return; if (Array.isArray(o)) { if (o.length && o[0] && typeof o[0] === "object" && !Array.isArray(o[0])) { Object.keys(o[0]).forEach(function (k) { if (typeof o[0][k] !== "string") return; var hit = {}, n = 0, ck = "", go = function (A, dd) { A.forEach(function (x) { if (!x) return; var s = typeof x[k] === "string" ? x[k].replace(/\s+/g, " ").trim().toLowerCase() : ""; if (s && W1[s] && !hit[s]) { hit[s] = 1; n++; } if (dd < 7) { var c = ck || Object.keys(x).filter(function (q) { return Array.isArray(x[q]) && x[q].length && x[q][0] && typeof x[q][0] === "object" && typeof x[q][0][k] === "string"; })[0]; if (c && Array.isArray(x[c])) { ck = c; go(x[c], dd + 1); } } }); }; go(o, 0); if (n && (!best || n > best.n)) best = { r: r, p: p, lk: k, ck: ck, arr: o, n: n }; }); } o.slice(0, 40).forEach(function (x, i) { w(x, p.concat(i), d + 1); }); return; } Object.keys(o).forEach(function (k) { w(o[k], p.concat(k), d + 1); }); })(j, [], 0); if (best) out1.push(best);
    });
    return out1.sort(function (a, b) { return b.n - a.n || b.r.at - a.r.at; });
  }
  function entOf(S, lab) { var w = lab.replace(/\s+/g, " ").trim().toLowerCase(), f = null; (function go(A, d) { A.some(function (x) { if (!x) return false; if (typeof x[S.lk] === "string" && x[S.lk].replace(/\s+/g, " ").trim().toLowerCase() === w) { f = x; return true; } if (S.ck && Array.isArray(x[S.ck]) && d < 8) go(x[S.ck], d + 1); return !!f; }); })(S.arr, 0); return f; }
  // sets one filter on the screen. all = 1: every wanted entry, else only one of them (enough to learn where vWork puts it) → what was set
  async function setOne(E, k, w, all) {
    if (RPX) await seekCol(FK[k].re); var f = FK[k], b = fBox(f), P1 = { k: k, labs: [], ents: [] }, L, p, r, i, t0 = Date.now(), dm; if (!b) { b = await until(function () { return fBox(f); }, 2500, 60); if (!b) throw "“" + f.lab + "” was not found in vWork"; } E.say("vWork: " + f.lab + "…");
    if (f.t === "text") { var ip = b.matches("input,textarea") ? b : b.querySelector("input,textarea"); P1.text = RPX && f.many ? manyT(w, all) : String((w || [])[0] && ((w[0].l != null ? w[0].l : w[0])) || "1"); setInput(ip, P1.text); try { ip.blur(); } catch (e) { } await sleep(60); return P1; }
    if (f.t === "date") { var R = w && w.a ? [w.a, w.b] : ["", ""]; L = await setDate(E, f, all ? R[0] : "", all ? R[1] : ""); P1.a = L[0]; P1.b = L[1]; return P1; }
    p = await openBox(E, b); if (!p && RPX) { var ip2 = b.matches("input,textarea") ? b : b.querySelector("input:not([readonly]),textarea"); if (ip2 && (w || []).length <= 1) { P1.text = String((w || [])[0] && ((w[0].l != null ? w[0].l : w[0])) || "1"); setInput(ip2, P1.text); try { ip2.blur(); } catch (e) { } await sleep(60); return P1; } throw { after: k }; }   // 👥 a plain box, or a list that won't open: the BI app keeps the rows after reading
    if (!p) throw "The list “" + f.lab + "” of vWork didn't open"; await until(function () { return rowsOf(p).filter(function (x) { return !NOOPT.test(x.t); }).length; }, 5000, 60); var shown0 = rowsOf(p).map(function (x) { return x.t; });
    P1.src = listsWith(shown0)[0] || null; if (RPX && E.job.op === "opts" && !P1.src) { var C2 = E.lists[E.now || "*"] = E.lists[E.now || "*"] || {}; if (!C2[k]) C2[k] = (await readShown(p)).map(function (t) { return { l: t }; }); }   // 👥 a list that vWork keeps in its page: read from the screen
    L = (w || []).map(function (x) { return typeof x === "string" ? x : x.l; }).filter(Boolean); if (!L.length) L = [""]; if (!all && P1.src) L = L.slice(0, 1);
    for (i = 0; i < L.length; i++) {
      r = L[i] ? await findRow(E, p, b, L[i]) : rowsOf(p).filter(function (x) { return !x.dis && !NOOPT.test(x.t); })[0]; if (!r) { if (all || !P1.src) { await closeBox(p, b); throw RPX ? { after: k } : { nolab: [f.lab, L[i]] }; } var sk = seekIn(p, b); if (sk) { setInput(sk, ""); await sleep(300); } r = rowsOf(p).filter(function (x) { return !x.dis && !NOOPT.test(x.t); })[0]; if (!r) { await closeBox(p, b); throw RPX ? { after: k } : { nolab: [f.lab, L[i]] }; } }
      if (!P1.src) P1.src = listsWith([r.t])[0] || null; P1.labs.push(r.t); if (!(await tickRow(p, b, r, 1))) E.log(k + ": tick of “" + r.t.slice(0, 30) + "” not seen"); var S1 = listsWith([r.t], t0)[0] || P1.src, en = S1 && entOf(S1, r.t); if (!en && P1.src) en = entOf(P1.src, r.t); if (en) { P1.ents.push(en); if (!entOf(P1.src || S1, r.t)) P1.src = S1; } if (!p.isConnected || !vis(p)) { if (i < L.length - 1) { p = await openBox(E, b = fBox(f) || b); if (!p) break; } }
    }
    if (p && p.isConnected && vis(p)) { var ok = okBtn(p); if (ok) pressIt(ok); } await closeBox(p, b); return P1;
  }
  async function setDemo(E, on) {   // the small tick “Demo phone included” under the product list
    var f = FK.product, b = fBox(f), p, r, c, now = function () { return /demo\s*phone\s*included/i.test(boxText(fBox(f) || b)); }; if (!b) return null; if (now() === !!on) return !!on; p = await openBox(E, b); if (!p) return null; r = await until(function () { return leaf(/^demo\s*phone\s*included$/i, 40).filter(function (e) { return p.contains(e); })[0]; }, 2500, 60); if (!r) { await closeBox(p, b); return null; }
    c = r.parentElement.querySelector("input[type=checkbox],[class*=checkbox]"); var S = [c && vis(c) ? c : r, r, r.closest("label") || r.parentElement]; for (var i = 0; i < S.length; i++) { pressIt(S[i], i === 2 ? "touch" : "mouse"); if (await until(function () { return now() === !!on; }, 450, 40)) break; } if (now() !== !!on && (await realTap(S[0]))) await until(function () { return now() === !!on; }, 700, 40); await closeBox(p, b); return now();
  }
  // ================= what a filter does to vWork's question (learned once, then used directly) =================
  function words(s) { return String(s).replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean); }
  function nameFit(k, p) { var A = (k === "demo" ? "demo prototype sample display" : k === "codes" ? "serial code imei string sn codes" : FK[k].w).split(" "), P = words(p.filter(function (x) { return typeof x === "string"; }).slice(-3).join(" ")), n = 0; P.forEach(function (x) { if (A.some(function (w) { return x === w || x === w + "s" || (w.length > 3 && x.indexOf(w) === 0) || (x.length > 3 && w.indexOf(x) === 0); })) n++; }); return n - P.length * 0.05; }
  function ymdOf(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function mid0(ymd) { var a = ymd.split("-").map(Number); return new Date(a[0], a[1] - 1, a[2]).getTime(); }
  function dForm(v, ymd) {   // the form in which vWork sends a day
    var s = String(v), m, d; if (/^\d{13}$|^\d{10}$/.test(s)) { d = +s * (s.length === 10 ? 1000 : 1); return ymdOf(new Date(d)) === ymd ? { u: s.length === 10 ? "s" : "ms", n: typeof v === "number" ? 1 : 0, o: d - mid0(ymd) } : null; }
    if (/^\d{4}-\d\d-\d\dT.*(Z|[+-]\d\d:?\d\d)$/.test(s)) { d = new Date(s); return ymdOf(d) === ymd ? { u: "iso", o: d.getTime() - mid0(ymd) } : null; } if (/^\d{8}$/.test(s)) return s === ymd.replace(/-/g, "") ? { u: "c" } : null;
    m = /(\d{4})([-\/.])(\d{1,2})[-\/.](\d{1,2})/.exec(s); return m && m[1] + "-" + ("0" + m[3]).slice(-2) + "-" + ("0" + m[4]).slice(-2) === ymd ? { u: "t", a: s.slice(0, m.index), s: m[2], z: s.slice(m.index + m[0].length) } : null;
  }
  function dMake(f, ymd, end) { if (f.u === "c") return ymd.replace(/-/g, ""); if (f.u === "t") return f.a + ymd.split("-").join(f.s) + f.z; var x = mid0(ymd) + f.o; return f.u === "iso" ? new Date(x).toISOString() : f.u === "s" ? (f.n ? Math.round(x / 1000) : String(Math.round(x / 1000))) : f.n ? x : String(x); }
  function kidsOf(S, x, how) { var L = []; (function go(y, top) { var c = S.ck && Array.isArray(y[S.ck]) ? y[S.ck].filter(Boolean) : []; if (how === "all" || !c.length || (how === "self" && top)) L.push(y); if (how !== "self") c.forEach(function (z) { go(z, 0); }); })(x, 1); return L; }
  function condOf(o0, o1, p) { for (var i = 0; i < p.length; i++) if (typeof p[i] === "number") { var A = at(o1, p.slice(0, i)), B = o0 && at(o0, p.slice(0, i)); if (Array.isArray(A) && A[p[i]] && typeof A[p[i]] === "object" && (!o0 || !Array.isArray(B) || !B.some(function (x) { return eqv(x, A[p[i]]); }))) return { ap: p.slice(0, i), i: p[i], el: clone(A[p[i]]), vp: p.slice(i + 1) }; } return null; }   // a filter that adds an entry to a list of conditions
  function learnF(E, q, PK) {
    var L = E.L, o1 = qObj({ b: q.b, p: q.u.replace(/^https?:\/\/[^\/]+/, "") }).o, o0 = L.o0, g = pgSpec(o1), N1 = nodes(o1).filter(function (n) { return !g || (n.p.join() !== g.p.join() && n.p.join() !== g.z.join()); }), ch = N1.filter(function (n) { return !blank(n.v) && (!o0 || !eqv(at(o0, n.p), n.v)); }), used = {}, T = [], got = [];
    PK.forEach(function (x) {
      var C = [], f = FK[x.k]; if (x.k === "demo" || !x) return;
      if (x.a) { ch.forEach(function (n) { var v = n.v; if (Array.isArray(v) && v.length === 2) { var a = dForm(v[0], x.a), b = dForm(v[1], x.b); if (a && b) C.push({ n: n, F: { t: "darr", p: n.p, f1: a, f2: b } }); } else if (typeof v === "string" && v.length > 18 && /[,~]| - | to /.test(v)) { var sp = /\s*(,|~| - | to )\s*/.exec(v)[0], w = v.split(sp); if (w.length === 2 && dForm(w[0], x.a) && dForm(w[1], x.b)) C.push({ n: n, F: { t: "dstr", p: n.p, sp: sp, f1: dForm(w[0], x.a), f2: dForm(w[1], x.b) } }); } });
        var A = ch.filter(function (n) { return !Array.isArray(n.v) && dForm(n.v, x.a); }), B = ch.filter(function (n) { return !Array.isArray(n.v) && dForm(n.v, x.b); }); A.forEach(function (a) { B.forEach(function (b) { if (a === b) return; var s1 = a.p.slice(0, -1).join() === b.p.slice(0, -1).join() ? 0.5 : 0, w = words(a.p[a.p.length - 1] + "").join(" "), z = words(b.p[b.p.length - 1] + "").join(" "), sw = /\b(start|begin|from|min|left|s|bgn)\b/.test(w) || /\b(end|to|max|right|e|stop)\b/.test(z) ? 0.6 : 0, no = /\b(end|to|max|right|stop)\b/.test(w) ? -2 : 0, near = words(a.p.join(" ")).filter(function (y) { return words(b.p.join(" ")).indexOf(y) >= 0; }).length * 0.1; if (/^\d+$/.test(String(a.p[a.p.length - 1])) && a.p[a.p.length - 1] > b.p[b.p.length - 1]) no -= 1; C.push({ n: a, n2: b, ex: s1 + sw + no + near, F: { t: "d2", p: a.p, p2: b.p, f1: dForm(a.v, x.a), f2: dForm(b.v, x.b) } }); }); });
      } else if (x.text != null) { var tw = String(x.text).split(/[\s,;]+/).filter(Boolean); ch.forEach(function (n) { if (Array.isArray(n.v)) { if (n.v.length === tw.length && n.v.every(function (y, i) { return String(y) === tw[i]; })) C.push({ n: n, F: { t: "arr", p: n.p } }); } else if (String(n.v) === x.text) C.push({ n: n, F: { t: "val", p: n.p } }); else if (tw.length > 1 && String(n.v).split(/[^A-Za-z0-9]+/).filter(Boolean).join() === tw.join()) C.push({ n: n, F: { t: "csv", p: n.p, sp: (/[A-Za-z0-9]([^A-Za-z0-9]+)[A-Za-z0-9]/.exec(String(n.v)) || [])[1] || "," } }); });
      } else ch.forEach(function (n) {
        var isA = Array.isArray(n.v), s = String(n.v), V = isA ? n.v.map(String) : x.labs.length > 1 && s.split(",").length >= x.labs.length ? s.split(",") : [s], ty = isA ? "arr" : V.length > 1 ? "csv" : "val", F = { t: ty, p: n.p, n: typeof (isA ? n.v[0] : n.v) === "number" ? 1 : 0, b: typeof (isA ? n.v[0] : n.v) === "boolean" ? 1 : 0, one: ty === "val" && f.one ? 1 : 0 };
        if (x.ents.length && x.ents.length === x.labs.length) {
          var K = Object.keys(x.ents[0]).filter(function (y) { return prim(x.ents[0][y]) && x.ents[0][y] != null && typeof x.ents[0][y] !== "boolean"; }), how = "", ks = []; ["self", "leaf", "all"].some(function (h) { var X = [].concat.apply([], x.ents.map(function (e) { return kidsOf(x.src, e, h); })); ks = K.filter(function (y) { var S1 = {}; X.forEach(function (e) { S1[String(e[y])] = 1; }); return Object.keys(S1).length === V.length && V.every(function (v) { return S1[v]; }); }); if (ks.length) how = X.length === x.ents.length && x.ents.every(function (e) { return !(x.src.ck && (e[x.src.ck] || []).length); }) ? "?" : h; return ks.length > 0; }); if (!ks.length) return;
          var pn = words(n.p.filter(function (y) { return typeof y === "string"; }).pop() || ""); ks.sort(function (a, b) { var s2 = function (y) { return (pn.indexOf(nc(y)) >= 0 || pn.indexOf(nc(y) + "s") >= 0 ? 4 : 0) + (/id$/i.test(y) && pn.some(function (z) { return /^ids?$/.test(z); }) ? 3 : 0) + (/(value|code|id|key)$/i.test(y) ? 1 : 0) - (y === x.src.lk ? 2 : 0); }; return s2(b) - s2(a); }); F.vk = ks[0]; F.md = how; C.push({ n: n, ex: 1, F: F });
        } else if (V.length === x.labs.length || !isA) { F.map = {}; if (V.length === x.labs.length) x.labs.forEach(function (l, i) { F.map[nrm(l)] = isA ? n.v[i] : ty === "csv" ? V[i] : n.v; }); C.push({ n: n, ex: -0.5, F: F }); }
      });
      C.forEach(function (c) { c.k = x.k; c.x = x; c.sc = nameFit(x.k, c.n.p) + (c.ex || 0); T.push(c); });
    });
    T.sort(function (a, b) { return b.sc - a.sc; }); T.forEach(function (c) { var id = c.n.p.join(), i2 = c.n2 ? c.n2.p.join() : ""; if (used["k" + c.k] || used[id] || (i2 && used[i2])) return; if (c.sc < 0 && T.some(function (d) { return d !== c && d.k === c.k; })) { /* only weak signs */ } used["k" + c.k] = used[id] = 1; if (i2) used[i2] = 1; var F = c.F; F.c = condOf(o0, o1, F.p); if (F.p2) F.c2 = condOf(o0, o1, F.p2); F.at = Date.now(); F.sc = +c.sc.toFixed(2); L.F[c.k] = F; got.push(c.k); if (c.x.src) keepSrc(E, c.k, c.x.src, F); });
    PK.forEach(function (x) { if (x.k !== "demo" || !o0) return; var A = nodes(o1).concat(nodes(o0).filter(function (n) { return at(o1, n.p) === undefined; }).map(function (n) { return { p: n.p, v: undefined }; })).filter(function (n) { return !eqv(at(o0, n.p), n.v) && !used[n.p.join()] && (!g || (n.p.join() !== g.p.join() && n.p.join() !== g.z.join())); }).map(function (n) { return { n: n, s: nameFit("demo", n.p) + (/^(true|false|0|1|y|n|yes|no|null|undefined)$/i.test(String(n.v)) ? 0.5 : 0) }; }).sort(function (a, b) { return b.s - a.s; }); if (A[0] && A[0].s > 0) { var a = at(o0, A[0].n.p), b = A[0].n.v; L.F.demo = { p: A[0].n.p, on: x.to ? b : a, off: x.to ? a : b, at: Date.now() }; got.push("demo"); } });
    return got;
  }
  function lite(tp) { return { o: tp.o, p: tp.p, m: tp.m, hn: tp.hn, hc: tp.hc, b: tp.b }; }
  function keepSrc(E, k, S, F) {   // where the entries of a list come from: small lists are kept, long ones are fetched per company when needed
    var L = E.L, q = S.r, tp = vowTp(mkTpl("i", q, [], { im: "", im2: "", p: [] }, { cols: [], sure: 0 })), f = FK[k]; if (!tp) return; L.src[k] = { tp: lite(tp), lp: S.p, lk: S.lk, ck: S.ck, vk: F.vk || "" }; var A = conv(S.arr, L.src[k]), n = 0; (function c(X) { X.forEach(function (x) { n++; if (x.c) c(x.c); }); })(A); if (!f.co && n <= 60 && f.t === "list") L.opt[k] = A; else if (!pgSpec(qObj(tp).o)) { var nm = E.now || "*"; (E.lists[nm] = E.lists[nm] || {})[k] = A; }
  }
  function conv(A, S) { return A.filter(function (x) { return x && typeof x === "object"; }).map(function (x) { var o = { l: String(x[S.lk] == null ? "" : x[S.lk]).replace(/\s+/g, " ").trim(), v: S.vk ? x[S.vk] : null }, c = S.ck && Array.isArray(x[S.ck]) ? x[S.ck] : []; if (c.length) o.c = conv(c, S); if (x.disabled === true || x.isDisabled === true) o.d = 1; return o; }); }
  function inList(A, w) { var k = String(w).replace(/\s+/g, " ").trim().toLowerCase(), n = nrm(w), f = null; [function (x) { return x.l.toLowerCase() === k; }, function (x) { return nrm(x.l) === n; }].some(function (t) { (function go(L) { L.some(function (x) { if (t(x)) { f = x; return true; } if (x.c) go(x.c); return !!f; }); })(A); return !!f; }); return f; }
  // → the codes of the wanted entries, or null when one of them is not known yet
  function codes(E, k, w, F) {
    var L = E.L, out1 = [], bad = null, A = L.opt[k] || (E.lists[E.now] || {})[k] || (E.lists["*"] || {})[k] || null, f = FK[k], S = { ck: "c" };
    w.some(function (x) { var l = typeof x === "string" ? x : x.l, y = A && inList(A, l), v; if (y && F.md && F.md !== "self" && y.c && F.md !== "?") { kidsOf(S, y, F.md).forEach(function (z) { out1.push(z.v); }); return false; } if (y && y.c && F.md === "?") { bad = l; return true; } v = y ? y.v : F.map && F.map[nrm(l)] !== undefined ? F.map[nrm(l)] : x && x.v != null && (!f.co || (x.co && coSame(x.co, E.now))) ? x.v : null; if (v == null) { bad = l; return true; } out1.push(v); return false; });
    if (bad != null) { E.lack = [k, bad]; return null; } return out1.filter(function (x, i, a) { return a.indexOf(x) === i; }).map(function (v) { return F.n ? (isFinite(+v) ? +v : v) : F.b ? v : String(v); });
  }
  function putAt(o, F, v, second) { var c = second ? F.c2 : F.c, p = second ? F.p2 : F.p; if (!c) return setP(o, p, v); var key = c.ap.join() + "|" + c.i, X = o.__c = o.__c || {}, A = at(o, c.ap), el; if (!Array.isArray(A)) { setP(o, c.ap, []); A = at(o, c.ap); } el = X[key + JSON.stringify(F.p.slice(0, c.ap.length + 1)) + F.k]; if (!el) { el = clone(c.el); A.push(el); X[key + JSON.stringify(F.p.slice(0, c.ap.length + 1)) + F.k] = el; } setP(el, c.vp, v); }
  function putF(o, F, v) {
    if (F.t === "d2") { putAt(o, F, dMake(F.f1, v[0])); putAt(o, F, dMake(F.f2, v[1]), 1); } else if (F.t === "darr") putAt(o, F, [dMake(F.f1, v[0]), dMake(F.f2, v[1])]); else if (F.t === "dstr") putAt(o, F, dMake(F.f1, v[0]) + F.sp + dMake(F.f2, v[1]));
    else if (F.t === "arr") putAt(o, F, [].concat(v)); else if (F.t === "csv") putAt(o, F, [].concat(v).join(F.sp || ",")); else putAt(o, F, Array.isArray(v) ? (v.length > 1 ? v.join(",") : v[0]) : v);
  }
  function has(w) { return !!w && (Array.isArray(w) ? w.length > 0 : typeof w === "object" ? !!(w.a || w.p) : w !== ""); }
  function dayAdd(n) { var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; }
  function spanOf(w) {   // { p: "last30" } or { a, b } → two days
    if (!w) return null; if (w.a && !w.p) return [w.a, w.b || w.a]; var t = new Date(), wd = t.getDay() || 7, f = function (x, y) { return [ymdOf(x), ymdOf(y)]; }, m = /^last(\d+)$/.exec(w.p || ""); if (m) return f(dayAdd(1 - +m[1]), t); switch (w.p) { case "today": return f(t, t); case "yesterday": return f(dayAdd(-1), dayAdd(-1)); case "thisweek": return f(dayAdd(1 - wd), t); case "lastweek": return f(dayAdd(-6 - wd), dayAdd(-wd)); case "thismonth": return f(new Date(t.getFullYear(), t.getMonth(), 1), t); case "lastmonth": return f(new Date(t.getFullYear(), t.getMonth() - 1, 1), new Date(t.getFullYear(), t.getMonth(), 0)); case "thisyear": return f(new Date(t.getFullYear(), 0, 1), t); } return w.a ? [w.a, w.b || w.a] : null;
  }
  function cleanO(E) { var L = E.L, o = clone(L.o0 || L.o1); if (!L.o0 && L.o1) Object.keys(L.F).forEach(function (k) { var F = L.F[k]; if (k === "demo" || F.c) return; var v = at(o, F.p); setP(o, F.p, Array.isArray(v) ? [] : undefined); if (F.p2) setP(o, F.p2, undefined); }); return o; }
  function compose(E, f, cx) {   // the question for these filters → { o, miss: [filters that are not known yet] }
    var L = E.L, o = cleanO(E), miss = [], Q = qObj(L.tp); FD.forEach(function (d) { var w = f[d.k], F = L.F[d.k], v; if (!has(w)) return; if (!F) return void miss.push(d.k); F.k = d.k; if (d.t === "date") v = spanOf(w); else if (d.t === "text") { v = w.map(function (x) { return typeof x === "string" ? x : x.l; }); if (F.t === "val" && !(RPX && d.many)) v = v[0]; } else v = codes(E, d.k, w, F); if (v == null) return void miss.push(d.k); putF(o, F, v); });
    if (f.demo != null) { if (L.F.demo) setP(o, L.F.demo.p, f.demo ? L.F.demo.on : L.F.demo.off); else if (L.demo0 != null && !!L.demo0 !== !!f.demo) miss.push("demo"); } if (f.codes && f.codes.length && !L.F.codes) miss.push("codes"); delete o.__c; cxPut(o, Q.w, cx); return { o: o, w: Q.w, miss: miss };
  }
  function cxPut(o, w, cx) { if (!cx) return; (cx.b || []).forEach(function (z) { setAt(o, z[0], z[1]); }); (cx.q || []).forEach(function (z) { if (o[z[0]] !== undefined) o[z[0]] = z[1]; }); }
  async function hdrsFor(E, tp, cx) {
    var hk = Object.keys((cx && cx.h) || {}).map(function (k) { return k.toLowerCase(); }), LH = function () { var x = liveHdrs(tp, cx && cx.since); x.miss = x.miss.filter(function (n) { return hk.indexOf(n.toLowerCase()) < 0; }); return x; }, H = LH(); if (H.miss.length) H = await until(function () { var x = LH(); return x.miss.length ? null : x; }, 2500, 50) || LH(); if (H.miss.length) throw "headers: " + H.miss.join(",");
    if (cx && cx.h) Object.keys(cx.h).forEach(function (k) { var kk = Object.keys(H.h).filter(function (x) { return x.toLowerCase() === k.toLowerCase(); })[0] || k; H.h[kk] = cx.h[k]; }); return H.h;
  }
  // one question on this page → { ok, st, j, arr, t, ms, msg }
  async function ask1(E, cx, o, n, z, to) {
    var L = E.L, q = clone(o), w = qObj(L.tp).w, a, r = {}; if (L.g && z) setPg(q, L.g, n, z); a = await E.EN.ask(Object.assign(mkRq(L.tp, w, q, await hdrsFor(E, L.tp, cx)), { to: to || 90000 })); E.nq = (E.nq || 0) + 1; r.st = a.st; r.ms = a.ms; if (a.st === 401 || a.st === 403) throw "login"; r.j = a.st === 200 ? pj(a.t) : null; r.by = a.t.length; E.by = (E.by || 0) + r.by; if (!r.j) { r.msg = a.t.slice(0, 200) || "http " + a.st; return r; }
    r.arr = at(r.j, L.lp); r.t = L.tt ? +at(r.j, L.tt) : -1; if (!(r.t >= 0)) r.t = -1; var c = codeOf(r.j); if (!Array.isArray(r.arr)) { if (r.t === 0 || (L.sc && c && String(c[1]) === String(L.sc[1]) && r.arr == null)) r.arr = []; else { r.msg = msgOf(r.j) || "no list"; return r; } } if (L.sc && c && String(c[1]) !== String(L.sc[1])) { r.msg = msgOf(r.j); return r; } r.ok = 1; return r;
  }
  async function totalQ(E, cx, o) {   // how many rows a question has
    var L = E.L, a, i; if (L.ct && !L.tt) { var Q = qObj(L.ct.tp), q = clone(o); if (L.g) { if (at(Q.o, L.g.p) === undefined) setP(q, L.g.p, undefined); if (at(Q.o, L.g.z) === undefined) setP(q, L.g.z, undefined); } a = await E.EN.ask(mkRq(L.ct.tp, Q.w, q, await hdrsFor(E, L.ct.tp, cx))); return +at(pj(a.t), L.ct.p); } for (i = 0; i < 4; i++) { a = await ask1(E, cx, o, 0, Math.min(20, (L.g || {}).own || 20)); if (a.ok) return a.t; await sleep(300 * (i + 1)); } throw "total: " + (a.msg || a.st);
  }
  // ================= is the answer right? company and filters are read from the rows themselves =================
  function colIx(L, re) { return L.cols.findIndex(function (c) { return re.test(c[0]); }); }
  function cellsOf(E, arr, re, max) { var L = E.L, i = colIx(L, re), c = L.cols[i], T = {}, n = 0, p, k; if (i < 0 || !c[1]) return null; p = pathOf(c[1], arr[0]); for (k = 0; k < Math.min(arr.length, max || 1200); k++) { var s = E.EN.show(at(arr[k], p), c); if (s !== "") { T[s] = (T[s] || 0) + 1; n++; } } return { T: T, n: n }; }
  function pathOf(f, o) { return o && f in o ? [f] : String(f).split("."); }
  function topOf(T) { return Object.keys(T).sort(function (a, b) { return T[b] - T[a]; })[0] || ""; }
  function proofCo(E, arr, name) {   // 1 = rows of this company, -1 = rows of another one, 0 = can't be told
    if (RPX) return 1;   // 👥 these reports show every state company
    if (!arr || !arr.length) return 0; var X = cellsOf(E, arr, /^level\s*(i|1)\s*agent$/i), cs = coList(E), t, k = stKey(name), Y, S; if (X && X.n > arr.length * 0.2) { t = topOf(X.T); if (coSame(t, name)) return 1; if (cs.some(function (c) { return coSame(c, t); })) return -1; if (stKey(t) && k) return stKey(t) === k ? 1 : -1; }
    Y = cellsOf(E, arr, /^(retailer|store)\s*(code|no\.?|number)$/i); if (Y && k) { S = {}; Object.keys(Y.T).forEach(function (c) { var q = preKey(c); if (q) S[q] = (S[q] || 0) + Y.T[c]; }); t = topOf(S); if (t) return t === k ? 1 : S[k] ? 0 : -1; } return 0;
  }
  // which filters are not kept by the rows. get(re) → { T: { text: number of rows }, n } or null
  function wrongF(E, f, get, all) {
    if (RPX) return wrongX(E, f, get);
    var bad = [], rng = {}, low = function (s) { return nrm(s); }, one = function (k, re, ok, tol) { var X = get(re), n = 0; if (!X || !X.n) return; Object.keys(X.T).forEach(function (t) { if (!ok(t)) n += X.T[t]; }); if (n > X.n * (tol == null ? 0.02 : tol)) bad.push(k); }, L = function (k) { return (f[k] || []).map(function (x) { return typeof x === "string" ? x : x.l; }); }, isOne = function (W1) { var S = {}; W1.forEach(function (x) { S[low(x)] = 1; }); return function (t) { return !!S[low(t)]; }; };
    if (has(f.category)) one("category", /^category$/i, isOne(L("category"))); if (has(f.status)) one("status", /^business\s*status$/i, isOne(L("status"))); if (has(f.bg)) one("bg", /^background\s*status$/i, isOne(L("bg"))); if (has(f.atype)) one("atype", /^sales\s*area\s*type$/i, isOne(L("atype")));
    if (has(f.material)) one("material", /^material\s*code$/i, isOne(L("material").join(",").split(/[\s,;]+/))); if (has(f.remark)) one("remark", /^remarks?$/i, function (t) { return L("remark").some(function (w) { return t.toLowerCase().indexOf(String(w).toLowerCase()) >= 0; }); }); if (has(f.warehouse)) one("warehouse", /^the\s*corresponding\s*warehouse$/i, isOne(L("warehouse"))); if (has(f.retailer)) one("retailer", /^retailer\s*name$/i, isOne(L("retailer"))); if (has(f.store)) one("store", /^store\s*name$/i, isOne(L("store")));
    if (has(f.brand)) one("brand", /^brand$/i, isOne(L("brand").map(function (b) { return b.replace(/\s*[(（].*$/, ""); }))); if (f.demo === 0) one("demo", /^demo\s*phone\s*record$/i, function (t) { return /^(no|0|false|否)$/i.test(t); }, 0.001);
    ["sale", "act"].forEach(function (k) { if (!has(f[k])) return; var sp = spanOf(f[k]); one(k, k === "sale" ? /^first\s*sales?\s*time$/i : /^background\s*activation\s*time$/i, function (t) { var d = E.EN.dp(t); return !!d && d.y + "-" + d.m + "-" + d.d >= sp[0] && d.y + "-" + d.m + "-" + d.d <= sp[1]; }); });
    return bad;
  }
  function chkArr(E, arr) { return wrongF(E, E.f, function (re) { return cellsOf(E, arr, re); }); }
  // ================= company =================
  async function goCo(E, name, again) {   // the change of company without the screen → what the questions need ({} = nothing), or null
    if (RPX) { E.now = name; E.cxNow = null; return {}; }
    if (E.ch) return chGo(E, name, again); var lab = (coLabel(E.cos) || {}).name || "", now = E.apiCo || lab; if (!E.co0 && lab) E.co0 = lab; if (!again && now && coSame(now, name) && (!E.apiCo || E.cxNow)) { E.now = name; if (!E.cxNow && E.L.tp && E.L.tp.con) { E.tpl.i = E.L.tp; var F = coFields(E, E.L.tp, name); if (!F.bad) return { h: F.h, b: F.b, q: F.q }; if (!coSame(E.L.tp.con, name)) { await until(function () { return coCL(E); }, 1500, 50); F = coFields(E, E.L.tp, name); if (!F.bad) return { h: F.h, b: F.b, q: F.q }; } } return E.cxNow || {}; } if (!E.CL) await until(function () { return coCL(E); }, 1500, 50); if (!coObj(E, name)) return null; if (!E.sw) return null;
    E.say("Changing to " + name + "…"); E.tpl.i = E.L.tp; var cx = await coDirect(E, name); if (!cx) return null; E.cxNow = cx; E.now = name; E.swT = Date.now(); return cx;
  }
  async function scrCo(E, name) {   // the same on the screen, like a person
    if (RPX) { E.now = name; E.cxNow = null; E.apiCo = ""; return; }
    if (E.ch) return void await chCo(E, name); if (E.apiCo) await coSync(E); var c = coLabel(E.cos); if (!E.co0 && c) E.co0 = c.name; if (!c || !coSame(c.name, name)) { await coScreen(E, name); E.swT = Date.now(); } E.now = name; E.cxNow = null; E.apiCo = "";
  }
  // ================= vWork's head with the company name =================
  // the steps of this reader can scroll the page around the report (long form on a phone): then the head is brought back before the company is read
  function topUp() {
    var n = 0, L = [D0.scrollingElement, D0.documentElement, D0.body], e = W.__biInvE, p = e && e.fw && e.fw.el || repBox("i"); for (; p; p = p.parentElement) L.push(p); L.forEach(function (x) { if (x && (x.scrollTop > 0 || x.scrollLeft > 0)) { x.scrollTop = 0; x.scrollLeft = 0; n++; } }); return n;
  }
  function coLabel(cos) { var b = coLab1(cos); if (!b && !(W.__biInvE || {}).ch && topUp()) b = coLab1(cos); return b; }
  function coLab1(cos) {
    var best = null, w = Math.min(W.innerWidth || 1200, (D0.documentElement || {}).clientWidth || 1e5), plain = function (t) { var n = ncs(t.replace(/(…|\.\.\.)$/, "")), k = stKey(t); return n.length > 3 && ((!!k && n === ncs(stName(k))) || (cos || []).some(function (c) { return ncs(String(c).replace(/(…|\.\.\.)$/, "")) === n; })); };   // “Bihar”, “Madhya Pradesh”: a company without a firm's name
    [].forEach.call(D0.querySelectorAll("span,div,a,p,button,em,b"), function (e) {
      if (e.childElementCount > 6) return; var r = e.getBoundingClientRect(); if (r.top > 100 || r.bottom < 6 || r.left < w * 0.4 || r.width < 36 || r.height < 9 || r.height > 76) return; var t = String(e.textContent || "").replace(/\s+/g, " ").trim(); if (t.length < 4 || t.length > 100 || (!isCo(t) && !plain(t)) || e.closest("ul,li,[role=listbox],[class*=popup],[class*=popper],[class*=popover],[class*=dropdown-menu]") || !vis(e)) return;
      var kn = (cos || []).some(function (c) { return coSame(c, t); }), sc = (kn ? 1000 : 0) - t.length - (e.children.length ? 1 : 0); if (!best || sc > best.sc) best = { el: e, name: t, sc: sc, r: r };
    });
    if (!best) [].forEach.call(D0.querySelectorAll("span,div,a,p,button,em,b"), function (e) { var r; if (best || e.childElementCount || !/^\s*all\s*$/i.test(e.textContent || "")) return; r = e.getBoundingClientRect(); if (r.top < 90 && r.bottom > 6 && r.left > w * 0.4 && r.height < 76 && vis(e)) best = { el: e, name: "ALL", sc: 0, r: r }; });   // all companies together
    if (!best) [].forEach.call(D0.querySelectorAll("input"), function (i) { var r = i.getBoundingClientRect(), t = String(i.value || "").trim(); if (r.top < 100 && r.left > w * 0.4 && t && (isCo(t) || plain(t)) && vis(i)) best = { el: i, name: t, sc: 0, r: r }; });
    return best;
  }
  // ================= the report in a window of its own =================
  // vWork shows String Query inside a window that comes from another vivo site. The page around it can't look into it, so this reader is loaded in both places:
  //   outside (this page has the company list and the menu): opens the report, changes the company when the reader inside asks for it, hands the rows on to the BI app
  //   inside  (E.ch): sets the filters, asks, reads, packs – exactly the same way as without a window
  // They talk by messages. When vWork builds the window new (after a change of company), the new one gets the state of the old one and goes on.
  var CID = Math.random().toString(36).slice(2, 10), FNO = 0, FQ = null;   // CID = this very window
  function vHost(o) { return /^https:\/\/([a-z0-9-]+\.)*vivo\.(xyz|com|com\.cn|in)(:\d+)?$/i.test(o) || (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o) && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)); }
  function pong() {   // is the report here? If not: what the window shows instead (only the hints inside its empty boxes), for support
    var on = onRep("i") ? 1 : 0, r = { s: "ping", on: on }; if (on) return r; r.box = repBox("i") ? 1 : 0; if (loginPage({})) r.lg = 1; r.up = D0.readyState; r.at = location.pathname.slice(0, 60); r.ph = [].filter.call(qa("input,textarea"), vis).map(function (i) { return i.placeholder || ""; }).filter(Boolean).slice(0, 6).join(" / ").slice(0, 150); return r;
  }
  W.__biInvMsg = function (e) {
    var d = e.data, r; if (!d || typeof d !== "object" || !vHost(e.origin)) return;
    if (d.biInvCmd && W !== W.top && (e.source === W.parent || e.source === W.top)) {
      try { if (W.__biTick) W.__biTick(); slWake(); r = d.biInvCmd === "ping" ? JSON.stringify(pong()) : W.__biInvRun(d.job || {}); } catch (x) { r = JSON.stringify({ s: "run", msg: "", bug: String(x && x.message || x).slice(0, 120) }); }
      try { e.source.postMessage({ biInvRes: 1, no: d.no, cid: CID, r: r }, e.origin); } catch (x) { } return;
    }
    if (d.biInvRes && FQ && FQ.no === d.no && e.source === FQ.win) { FQ.got = { r: pj(d.r) || {}, cid: d.cid, o: e.origin }; try { W.__biImsWake && W.__biImsWake(); } catch (x) { } }
  };
  if (!W.__biInvL) { W.__biInvL = 1; W.addEventListener("message", function (e) { if (W.__biInvMsg) W.__biInvMsg(e); }); }
  function frAsk(fr, cmd, job, ms, to) { var q; try { q = FQ = { no: CID + (++FNO), win: fr.contentWindow, got: null }; q.win.postMessage({ biInvCmd: cmd, no: q.no, job: job || null }, to || "*"); } catch (x) { return Promise.resolve(null); } return until(function () { return q.got; }, ms || 1200, 25); }
  function forFrames() {   // windows from other addresses, the largest first
    var L = []; docs().forEach(function (d) { [].forEach.call(d.querySelectorAll("iframe,frame"), function (f) { var own = false, r; try { own = !!(f.contentDocument && f.contentDocument.body); } catch (x) { } if (own || !vis(f)) return; r = f.getBoundingClientRect(); if (r.width > 90 && r.height > 90) L.push({ f: f, a: r.width * r.height }); }); }); return L.sort(function (a, b) { return b.a - a.a; }).slice(0, 4).map(function (x) { return x.f; });
  }
  function frHost(f) { try { return new URL(f.src, location.href).host; } catch (x) { return "?"; } }
  function whyNot(E, N) {   // what stood in the way, for the person and for support
    var F = forFrames(), mn = leaf(IR.i.menu, 60).filter(clr)[0], h = F.length ? frHost(F[0]) : ""; E.log("open: menu " + (mn ? menuOn(mn) ? "chosen" : "there" : "not seen") + ", windows " + (F.map(function (f) { var r = f.getBoundingClientRect(); return frHost(f) + " " + Math.round(r.width) + "x" + Math.round(r.height); }).join(" + ") || "none") + ", answered " + (N.ans || 0) + ", box here " + (repBox("i") ? 1 : 0)); if (N.last) E.log("inside: " + JSON.stringify(N.last).slice(0, 260));
    if (mn && F.length && !N.ans) return "vWork opened String Query, but the reader couldn't get into its window (" + h + "). Close vWork's window and start again; if it stays like this, send this text to support"; if (mn) return "vWork opened Inventory Management, but the filters of String Query didn't appear"; return "Couldn't open Inventory Management in vWork (does this login have it?)";
  }
  // opens String Query → "here" (on this page) or "frame" (in a window of its own: E.fw = { el, o: its address, cid })
  async function openI(E, was) {   // was = the window before the company was changed: the new one is waited for, but not for long
    var R = IR.i, t0 = Date.now(), N = {}, thr = function (k, ms) { if (N[k] && Date.now() - N[k] < ms) return false; N[k] = Date.now(); return true; }, old = E.oldBox, F, i, a, mn, on, tl, wb, hm, ct, sr, el; E.oldBox = null; E.fw = null;
    if (old) await until(function () { return !old.isConnected || Date.now() - E.swAt > 2600; }, 2700, 40);
    for (;;) {
      if (E.stop) throw "stop"; if (E.login) t0 = Date.now(); imsHooks(); el = Date.now() - t0; if (el > 90000) { var no0 = new Error(whyNot(E, N)); no0.open = 1; throw no0; } if (onRep("i")) return "here";
      F = forFrames(); for (i = 0; i < F.length; i++) { a = await frAsk(F[i], "ping", null, F.length > 1 ? 350 : 600); if (!a) continue; N.ans = (N.ans || 0) + 1; N.last = a.r; if (a.r.lg) { N.lg = N.lg || Date.now(); if (Date.now() - N.lg > 6000 && !E.lgR) { E.lgR = 1; await reLogin(E); } } else N.lg = 0; if (a.r.on && !(was && a.cid === was && Date.now() - (E.swAt || 0) < (E.frStay ? 900 : 2800))) { if (was) E.frStay = a.cid === was ? 1 : 0; E.fw = { el: F[i], o: a.o, cid: a.cid }; return "frame"; } }
      mn = leaf(R.menu, 60).filter(clr)[0];
      if (mn) {   // the entry that is chosen already is pressed again only after a long silence: every press loads the report anew, and on a slow line it would never get ready
        N.m1 = N.m1 || Date.now(); on = menuOn(mn); if (on ? Date.now() - N.m1 > (N.mn ? 26000 : 14000) && thr("mn", 26000) : Date.now() - N.m1 > 250 && thr("mn", 6000)) { N.m1 = Date.now(); E.say("Opening String Query…"); clickEv(mn.closest("a,li,[role=menuitem],[class*=menu-item],[class*=item]") || mn); } else if (el > 5000) E.say("Waiting for String Query in vWork… " + Math.round(el / 1000) + " s"); await sleep(F.length ? 110 : 80); continue;
      }
      tl = tileOf(R); if (tl) { if (!busy2() && thr("tl", 5000)) { E.say("Opening Inventory management…"); clickEv(tl); } await sleep(80); continue; }
      wb = leaf(/^workbench$/i, 20)[0]; hm = leaf(/^homepage$/i, 20)[0]; if (!wb && hm) { if (thr("hm", el > 4000 ? 6000 : 3500)) clickEv(hm); await sleep(80); continue; }
      if (wb || hm) { if (el > 1500 && R.sec) { ct = leaf(R.sec, 20).filter(clr)[0]; if (ct && thr("ct", 5000)) clickEv(ct); } if (el > 4000) { sr = [].filter.call(qa("input"), function (x) { return vis(x) && /search for an app/i.test(x.placeholder || ""); })[0]; if (sr && thr("sr", 9000)) setInput(sr, "Inventory Management"); } if (el > 8000 && hm && thr("hm", 9000)) clickEv(hm); } await sleep(100);
    }
  }
  async function toRep(E) {   // the report is needed on the screen
    if (RPX) return openR(E);   // 👥 the people reports stand on the page itself
    if (E.ch) { if (await until(function () { return onRep("i"); }, 30000, 60)) return "here"; throw "The filters of String Query didn't appear"; } if ((await openI(E)) === "frame") throw { frame: 1 }; return "here";
  }
  function coNm(E) { return E.ch ? (E.par || {}).co || "" : (coLabel(E.cos) || {}).name || ""; }   // the company vWork shows now
  function back1(E) { return E.ch ? Promise.resolve() : coBack(E); }
  // inside: the page around this window is asked to change the company. quick = without the screen, proven by the rows that come
  async function chCo(E, name, quick) {
    var P = E.par || {}, w; if (coSame(P.co, name) && !E.apiCo && !quick) { E.now = name; E.cxNow = null; await until(function () { return onRep("i"); }, 20000, 60); return null; }
    await until(function () { return !E.out.length && !E.sv; }, 60000, 40); invSave(E); w = E.want = { co: name, n: Date.now() + Math.random(), q: quick ? 1 : 0 }; E.say("Changing to " + name + "…"); await until(function () { return E.par.seq === w.n && !E.sv; }, 6 * 60000, 25); E.want = null; P = E.par; if (P.seq !== w.n) throw "The company in vWork wasn't changed"; if (P.err) throw P.err;
    E.swT = P.at || Date.now(); E.now = name; if (quick) { E.apiCo = name; return P.cx || {}; } E.apiCo = ""; E.cxNow = null; await until(function () { return onRep("i"); }, 20000, 60); return null;
  }
  async function chGo(E, name, again) {   // inside: the change of company for a direct question → what the question needs
    var L = E.L, here = coSame(coNm(E), name) && !E.apiCo, F, cx; E.tpl.i = L.tp; F = L.tp && L.tp.con ? coFields(E, L.tp, name) : { bad: 0, n: 0, h: {}, b: [], q: [] }; E.via = ""; if (again) { if (E.viaWas === "f") E.noF = 1; if (E.viaWas === "q") E.noQ = 1; }
    var c1 = function () { return { h: F.h, b: F.b, q: F.q }; }; if (here && !F.bad) { E.now = name; E.viaWas = ""; return c1(); }
    if (!here && !F.bad && F.n && !E.noF) { E.now = name; E.via = E.viaWas = "f"; return c1(); }   // the company stands in the question itself: no change is needed
    if (!here && !E.noQ && E.par.sw && !F.bad) { E.via = E.viaWas = "q"; cx = await chCo(E, name, 1); if (!(E.par.er2)) { cx = { h: Object.assign({}, F.h, cx.h || {}), b: F.b, q: F.q }; return cx; } E.noQ = 1; }
    E.via = E.viaWas = ""; if (!here || E.apiCo) await chCo(E, name); E.now = name; if (!L.tp) return {}; F = L.tp.con ? coFields(E, L.tp, name) : F; if (F.bad && !coSame(L.tp.con, name)) { var ms = Object.keys(F.h).length || F.b.length || F.q.length; await until(function () { return !liveHdrs(L.tp).miss.length; }, 1500, 50); F = coFields(E, L.tp, name); if (F.bad && (ms || liveHdrs(L.tp).miss.length)) throw { learn: ["base"] }; } return F.bad ? {} : c1();
  }
  // outside: the reader inside does the work; here only the window, the company and the way to the BI app
  async function frameRun(E, list) {
    var J = E.job, P = E.par = { co: coNm(E), seq: 0, at: 0, tapped: 0 }, full = 1, cid = "", a, r, miss = 0, lg = 0, tn = 0, w, t0, k; E.fr = 1; E.pq = E.pq || []; E.LN = E.LN || {}; E.lnZ = E.lnZ || 0; invSave(E); E.log("window: " + (E.fw ? E.fw.o.replace(/^https?:\/\//, "") : "?"));
    for (;;) {
      if (E.stop) { E.stop = 0; E.frStop = 1; }
      if (!E.fw || !E.fw.el.isConnected || miss > 14) { miss = 0; if (E.frStop) { E.fin = null; throw "stop"; } if ((await openI(E)) !== "frame") throw "The window of String Query is gone"; full = 1; }
      P.co = E.apiCo || coNm(E) || P.co; P.sw = E.sw && E.sw.u && !(E.sw.free === 1 && !E.sw.hch.length) && !E.swBad ? 1 : 0; var jb = { id: E.id, mode: "inv", child: 1, par: P, tapOk: E.tapOk || J.tapOk || 0 }; if (E.frStop) jb.stop = true;
      if (full) Object.assign(jb, { op: J.op || "run", stream: 1, cos: list, f: J.f || {}, learn: J.learn || null, known: coList(E), CL: E.CL ? { arr: E.CL.arr, kn: E.CL.kn, n: E.CL.n } : null, keys: J.keys, max: J.max, slow: J.slow, noworker: J.noworker, S: E.chS || null, t1: E.t1 });
      try { a = await frAsk(E.fw.el, "tick", jb, full ? 6000 : 3000, E.fw.o); } catch (e) { if (e !== "stop") throw e; continue; } if (!a) { miss++; if (miss > 3) await sleep(300); continue; } miss = 0; r = a.r; if (a.cid !== cid) { P.pn = P.sv = P.tapped = tn = 0; cid = a.cid; if (E.fw) E.fw.cid = cid; } if (r.s === "need") { full = 1; continue; } if (r.s !== "login") full = 0; if (r.mv != null) E.frMv = r.mv;
      if (r.sv) { E.chS = r.sv; P.sv = r.svn; invSave(E); } if (r.big && !P.big) P.big = frBig(E); else if (P.big === 1 && E.fw && (!E.fbS || E.fbS.f !== E.fw.el)) { E.fbS = null; frBig(E); }
      if (r.s === "part") { if (!(r.pn > (P.pn || 0))) continue; P.pn = r.pn; E.pct = r.pct; E.pq.push(r.msg); if (J.op !== "opts") try { pj(r.msg).L.forEach(function (x) { E.LN[x.i] = x; E.lnZ += (x.b || "").length; }); if (E.lnZ > 2.2e8) { E.LN = {}; E.lnZ = 0; } } catch (x) { } continue; }
      if (r.s === "login") { lg = lg || Date.now(); if (Date.now() - lg < 5000) { await sleep(300); continue; } if (!E.lgR) { E.lgR = 1; await reLogin(E); } E.last = r; await sleep(500); continue; } lg = 0; if (r.s === "relog") { await reLogin(E); continue; }
      if (r.s === "done" || r.s === "err" || r.s === "stopped") { r.log = E.logs.concat(r.log || []).slice(-40); if (r.learn && E.sw && !E.swBad) r.learn.sw = E.sw; if (r.res) { r.res.cos = coList(E); r.res.co0 = E.co0 || ""; } E.pct = Math.max(E.pct || 0, 95); E.say(r.s === "done" ? "All rows are here. Finishing…" : r.msg || "…"); try { await coBack(E); } catch (e) { } if (r.res) r.res.stay = E.stay || ""; r.mode = "inv"; r.op = J.op || "run"; r.id = E.id; return frEnd(E, r); }
      if (r.msg) { E.pct = r.pct; E.last = { s: "run", pct: r.pct, msg: r.msg }; } if (r.bug && !E.bugN) { E.bugN = 1; E.log("inside: " + r.bug); }
      if (r.tap && r.tap.n > tn) { tn = r.tap.n; var fb = E.fw.el.getBoundingClientRect(), vv = W.visualViewport, vw = vv ? vv.width : W.innerWidth, px = fb.left + E.fw.el.clientLeft + r.tap.x * E.fw.el.clientWidth, py = fb.top + E.fw.el.clientTop + r.tap.yw * E.fw.el.clientWidth, HD = [], z; for (z = 0; z < 7 && E.tapOk; z++) { var ht = D0.elementFromPoint(px, py); if (!ht || ht === E.fw.el || ht.contains(E.fw.el)) break; HD.push([ht, ht.style.getPropertyValue("visibility"), ht.style.getPropertyPriority("visibility")]); ht.style.setProperty("visibility", "hidden", "important"); }   // on a phone the left menu lies over the form: out of the way for this one tap
        if (ht === E.fw.el && E.tapOk) { k = E.tapN = (E.tapN || 0) + 1; E.tap = { n: k, x: +((px - (vv ? vv.offsetLeft : 0)) / vw).toFixed(5), yw: +((py - (vv ? vv.offsetTop : 0)) / vw).toFixed(5) }; await until(function () { return (W.__biTapped || 0) >= k; }, 5000, 40); E.tap = null; await sleep(60); } HD.forEach(function (x) { if (x[1]) x[0].style.setProperty("visibility", x[1], x[2]); else x[0].style.removeProperty("visibility"); }); P.tapped = tn; }
      w = r.want; if (w && w.n !== P.seq) {
        P.err = null; P.er2 = 0; P.cx = null; var was = cid; t0 = Date.now(); try {
          if (w.q) { try { var cx = await coDirect(E, w.co); if (cx) P.cx = { h: cx.h }; else P.er2 = 1; } catch (e) { if (e === "stop") throw e; E.log("company: " + String(e && e.message || e).slice(0, 80)); P.er2 = 1; } if (P.er2) E.swBad = (E.swBad || 0) + 1; P.at = t0; P.co = P.er2 ? coNm(E) : w.co; P.seq = w.n; }
          else { if (E.apiCo) await coSync(E); var c = coLabel(E.cos); if (!E.co0 && c) E.co0 = c.name; if (!c || !coSame(c.name, w.co)) { if (J.stream) await until(function () { return !E.pq.length; }, 30000, 40); await coScreen(E, w.co); if ((await openI(E, was)) !== "frame") throw "The window of String Query is gone"; if (E.fw.cid !== was) full = 1; } P.at = E.swAt || t0; P.co = coNm(E) || w.co; P.seq = w.n; }
        } catch (e) { if (e === "stop" || E.stop) { E.stop = 0; E.frStop = 1; P.err = "stop"; } else P.err = e && e.noco ? { noco: e.noco } : String(e && e.message || e || "?").slice(0, 160); P.co = coNm(E); P.seq = w.n; if (!E.fw) { try { await openI(E); } catch (x) { } full = 1; } } continue;
      }
      await sleep(r.s === "run" ? 70 : 150);
    }
  }
  // on a narrow screen vWork can lay out its list without a single row below the long form: then the report is given the width of a computer while it is read
  function frBig(E) { var f = E.fw && E.fw.el, r; if (!f) return 2; if (E.fbS && E.fbS.f === f) return 1; r = f.getBoundingClientRect(); if (r.width > 1300 && r.height > 1300) return 2; var pa = f.parentElement; E.fbS = { f: f, c: f.getAttribute("style"), p: pa, q: pa && pa.getAttribute("style") }; if (pa) pa.style.setProperty("overflow", "hidden", "important"); [["width", "1440px"], ["height", "1800px"], ["min-width", "1440px"], ["min-height", "1800px"], ["max-width", "none"], ["max-height", "none"]].forEach(function (x) { f.style.setProperty(x[0], x[1], "important"); }); return 1; }
  function frSmall(E) { var S = E.fbS; E.fbS = null; if (S && S.f) try { if (S.c == null) S.f.removeAttribute("style"); else S.f.setAttribute("style", S.c); if (S.p) { if (S.q == null) S.p.removeAttribute("style"); else S.p.setAttribute("style", S.q); } } catch (e) { } }
  async function bigger(E) {
    var w0 = W.innerWidth, h0 = W.innerHeight, m, ok; if (E.bigN || (E.par || {}).big) return false; E.bigN = 1; if (E.ch) { E.big = 1; await until(function () { return (E.par || {}).big; }, 6000, 40); } else { if (w0 >= 1000) return false; m = D0.querySelector("meta[name=viewport]"); if (!m) { m = D0.createElement("meta"); m.name = "viewport"; (D0.head || D0.documentElement).appendChild(m); } E.vpS = { m: m, c: m.getAttribute("content") }; m.setAttribute("content", "width=1440"); }
    ok = await until(function () { return W.innerWidth > w0 + 150 || W.innerHeight > h0 + 150; }, 2500, 40); E.log("wide layout: " + (ok ? w0 + "x" + h0 + " → " + W.innerWidth + "x" + W.innerHeight : "not possible")); if (ok) await sleep(600); return !!ok;
  }
  function smaller(E) { if (E.vpS) { try { E.vpS.m.setAttribute("content", E.vpS.c || "width=device-width"); } catch (e) { } E.vpS = null; } }
  async function colsBig(E, R) { if (await colsFrom(E, R)) return true; if (!R || !R.arr.length || !(await bigger(E))) return false; return colsFrom(E, R); }
  // ================= first question on the screen: what vWork asks, and the headings with their fields =================
  function useQ(E, ans, name) {   // remembers the question of the page
    var L = E.L, q = ans.q, R = ans.R || listIn(q.j), T; L.tp = mkTpl("i", q, [], { im: "", im2: "", p: [] }, { cols: [], sure: 0 }); L.tp.con = name; L.tp.cols = 0; if (!vowTp(L.tp)) throw "vWork's question holds a login key, so it is only used on the screen"; var Q = qObj(L.tp); L.g = pgSpec(Q.o); L.sc = codeOf(q.j); if (R) { L.lp = R.p; if (R.im) { L.im = R.im; L.im2 = R.im2 || L.im2 || ""; } } else if (!L.lp) L.lp = emptyList(q.j) || ["data"]; T = totPath(q.j); L.tt = T; L.ct = null;
    if (!T) { var n = totalTxt(); if (n >= 0) netAll().some(function (r) { if (r.old || !r.done || !r.t || r === q || r.t.length > 5000) return false; var p = null; (r.j = r.j || pj(r.t)) && (function w(o, pp, d) { if (p || o == null || d > 4) return; if (prim(o)) { if (String(o) === String(n)) p = pp; return; } Object.keys(o).forEach(function (k) { w(o[k], pp.concat(k), d + 1); }); })(r.j, [], 0); if (!p) return false; L.ct = { tp: lite(mkTpl("i", r, [], { im: "", im2: "", p: [] }, { cols: [], sure: 0 })), p: p }; return true; }); }
    return Q;
  }
  async function colsFrom(E, R) {   // the headings of the table with the fields behind them, codes with their words
    var L = E.L, D = null, t; if (!R || !R.arr.length) return false; await until(function () { t = tabEl(); if (!t) return null; D = tabRead(t); var ii = D.heads.findIndex(function (h) { return (RPX ? RPX.key : /^imei\s*1?$/i).test(h); }); return D.rows.length && (ii < 0 || D.rows.slice(0, 3).some(function (r) { return R.arr.slice(0, 60).some(function (o) { return maskEq(r[ii], String(o[R.im])); }); })) ? D : null; }, 2600, 60); if (!D || !D.rows.length) return false;
    D.t = t; D.raw = D.rows.length; D.ix = D.rows.map(function (r, i) { return i; }); D.groups = D.groups || D.heads.map(function () { return ""; }); D = await wideRead(D); var LC = (RPX ? learnColsX : learnCols)(D.t, D, { arr: R.arr, im: R.im, im2: R.im2 }, { cols: L.cols || [] }); if (LC.cols.filter(function (c) { return c[1]; }).length < 4) return false; mergeCols(E, LC.cols); extraCols(E, D, R.arr, R.im); return true;
  }
  function extraCols(E, D, arr, im) {   // headings still without a field: the field whose values always stand for the same words
    var L = E.L, ii = D.heads.findIndex(function (h) { return (RPX ? RPX.key : /^imei\s*1?$/i).test(h); }), by = {}, prs = [], ks = {}, used = {}; if (!arr.length || !L.cols) return; var ip = pathOf(im, arr[0]); arr.forEach(function (o) { by[String(at(o, ip))] = o; }); D.rows.forEach(function (r, i) { var o = ii >= 0 ? by[String(r[ii]).trim()] : arr[i]; if (o) prs.push([r, o]); }); if (!prs.length) return;
    arr.slice(0, 40).forEach(function (o) { Object.keys(o).forEach(function (k) { if (prim(o[k])) ks[k] = [k]; else if (o[k] && !Array.isArray(o[k])) Object.keys(o[k]).forEach(function (q) { if (prim(o[k][q])) ks[k + "." + q] = [k, q]; }); }); }); L.cols.forEach(function (c) { if (c[1]) used[c[1]] = 1; });
    L.cols.forEach(function (c) {
      if (c[1]) return; var ci = D.heads.findIndex(function (h) { return nc(h) === nc(c[0]); }), hw = words(c[0]).filter(function (w) { return w.length > 1; }), C = []; if (ci < 0) return;
      Object.keys(ks).forEach(function (k) { if (used[k]) return; var M = {}, B = {}, ok = 1, n = 0, d = 0, kw = words(k), nm = hw.filter(function (w) { return kw.some(function (x) { return x === w || (w.length > 3 && x.indexOf(w.slice(0, 5)) === 0); }); }).length; prs.some(function (p) { var sh = String(p[0][ci] || "").trim(), raw = at(p[1], ks[k]), r = raw == null ? "" : String(raw).trim(); if (sh === "-" || sh === "--") sh = ""; if (r === "" && sh === "") return false; if (r === "" || (M[r] !== undefined && M[r] !== sh)) { ok = 0; return true; } if (M[r] === undefined) { M[r] = sh; if (!B[sh]) { B[sh] = 1; d++; } } n++; return false; }); if (ok && n && Object.keys(M).length <= 60 && (nm || d > 2)) C.push({ k: k, M: M, s: nm * 2 + Math.min(d, 4) * 1.5 }); });
      C.sort(function (a, b) { return b.s - a.s; }); if (!C[0] || (C[1] && C[1].s === C[0].s && !C[0].s)) return; c[1] = C[0].k; used[c[1]] = 1; var same = Object.keys(C[0].M).every(function (r) { return r === C[0].M[r]; }); if (!same) c[3] = C[0].M;
    });
  }
  function mergeCols(E, C) {
    var L = E.L, old = L.cols || [], nw; C = C.filter(function (c) { return c[0] && !/^(#|no\.?|operation|action)$/i.test(c[0]); }).map(function (c) { return [c[0], c[1] || "", c[2] || "", c[3] || 0]; }); if (!old.length) { L.cols = C; return; }
    C.forEach(function (c) { var o = old.filter(function (x) { return nc(x[0]) === nc(c[0]); })[0]; if (!o) { nw = 1; old.push(c); return; } if (!o[1]) { o[1] = c[1]; o[2] = o[2] || c[2]; o[3] = o[3] || c[3]; } else if (o[1] === c[1]) { if (!o[2]) o[2] = c[2]; if (c[3]) o[3] = Object.assign({}, o[3] || {}, c[3]); } }); L.cols = old;
  }
  // Reset, and one query without any filter = the clean question; then one entry of every filter that isn't known yet = what each of them changes
  function aftr(E, k) {   // 👥 a day span that vWork's screen didn't take: every row is read and the BI app keeps only these days (exact, the column is in the rows)
    E.aft = E.aft || {}; if (!E.aft[k]) { E.aft[k] = E.f[k]; E.log("after reading: " + k); E.say("vWork didn't take “" + FK[k].lab + "”, so the rows are read without it and the BI app keeps only the wanted ones…"); } E.f = Object.assign({}, E.f); delete E.f[k];
  }
  async function train(E, name, keys, all) {
    var L = E.L, ans, PK = [], i, k, f = E.f, W0 = keys.slice(), miss; E.scr = 1; await scrCo(E, name); await toRep(E); await resetAll(E);
    if (!L.o0) { L.demo0 = RPX ? 0 : /demo\s*phone\s*included/i.test(boxText(fBox("product")) || "") ? 1 : 0; ans = await pressQuery(E, "First look at the report of " + name + "…"); if (ans.D) throw "blind"; if (ans.q) { L.o0 = clone(useQ(E, ans, name).o); if (ans.R) await colsBig(E, ans.R); E.base = { co: name, t: L.tt ? +at(ans.q.j, L.tt) : totalTxt() }; } else E.log("no query without filters: " + String(ans.bad || "").slice(0, 80)); }
    keys = keys.filter(function (x) { return x !== "demo" && x !== "codes"; }); for (i = 0; i < keys.length; i++) { k = keys[i]; try { PK.push(await setOne(E, k, FK[k].t === "date" ? (all && has(f[k]) ? { a: spanOf(f[k])[0], b: spanOf(f[k])[1] } : null) : f[k], all)); } catch (e) { if (!(e && e.after)) throw e; aftr(E, e.after); } }
    if (W0.indexOf("demo") >= 0) { var s0 = /demo\s*phone\s*included/i.test(boxText(fBox("product")) || ""), s1 = await setDemo(E, !s0); if (s1 === !s0) PK.push({ k: "demo", from: s0, to: s1 }); else E.log("demo tick not found"); }
    if (W0.indexOf("codes") >= 0) { var sb = repB(), cs = (f.codes || []).slice(0, 2); if (cs.length < 2) cs = cs.concat(["860000000000001", "860000000000019"]).slice(0, 2); PK.push({ k: "codes", text: cs.join(",") }); setInput(sb, cs.join(",")); }
    if (!PK.length) return; ans = await pressQuery(E, "Checking how vWork takes " + (PK.length > 1 ? "these filters" : "this filter") + "…"); if (!ans.q) throw ans.bad ? "vWork says “" + String(ans.bad).slice(0, 110) + "”" : "vWork's answer couldn't be read"; if (!L.tp || !L.o0) L.o1 = clone(useQ(E, ans, name).o); if (ans.R && !(L.cols && L.cols.length)) await colsBig(E, ans.R);
    var got = learnF(E, ans.q, PK); miss = PK.map(function (x) { return x.k; }).filter(function (x) { return got.indexOf(x) < 0; }); if (miss.length) E.log("not learned: " + miss.join(",")); E.lastAns = ans; E.dirty = 1; return got;
  }
  // a whole list of vWork (all retailers of a company …), asked directly
  async function fetchList(E, k, cx) {
    var L = E.L, S = L.src[k], nm = E.now || "*", C = E.lists[nm] = E.lists[nm] || {}; if (C[k]) return C[k]; if (!S || (!S.vk && !RPX)) return null; var Q = qObj(S.tp), g = pgSpec(Q.o), z = 1000, A = [], H = await hdrsFor(E, S.tp, cx), ask = async function (n) { var o = clone(Q.o), r, j, i; cxPut(o, Q.w, cx); if (g) setPg(o, g, n, z); for (i = 0; i < 3; i++) { r = await E.EN.ask(mkRq(S.tp, Q.w, o, H)); j = r.st === 200 ? pj(r.t) : null; if (j && Array.isArray(at(j, S.lp))) return { a: at(j, S.lp), t: totalIn(j) }; if (n === 0 && z > g.own && g) { z = z > 200 ? 200 : z > 100 ? 100 : g.own; setPg(o, g, n, z); } await sleep(250); } throw "list " + k; };
    var a = await ask(0), T = a.t, P1 = []; A[0] = a.a; if (g && T > a.a.length && a.a.length) { z = Math.min(z, a.a.length); var nP = Math.min(400, Math.ceil(T / z)), ns = []; for (var i = 1; i < nP; i++) ns.push(i); await pool(ns, 6, async function (n) { A[n] = (await ask(n)).a; }); } else if (g && T < 0) for (i = 1; i < 200 && A[i - 1].length >= z; i++) A[i] = (await ask(i)).a; C[k] = conv([].concat.apply([], A), S); return C[k];
  }
  // ================= a question that is ready to be read: { cx, o, a: its first page, T } =================
  async function firstPage(E, cx, o) {
    var L = E.L, g = L.g, Z = E.z ? [E.z] : L.z ? [L.z, 1000] : [5000, 2000, 1000, 500, 200, 100], i, a, er = "", lim, n; if (!g) { a = await ask1(E, cx, o, 0, 0); if (a.ok && a.t >= 0 && a.t <= a.arr.length) { E.z = a.arr.length || 1; return a; } throw "nopage"; } if (Z.indexOf(g.own) < 0) Z.push(g.own);
    for (i = 0; i < Z.length && i < 9; i++) {
      a = await ask1(E, cx, o, 0, Z[i]); if (/^(429|50[0234])$/.test(a.st)) { await sleep(700); a = await ask1(E, cx, o, 0, Z[i]); }
      if (a.ok) { n = a.arr.length; if (n < Z[i] && a.t > n) { if (!n) { er = "empty page"; continue; } E.z = n; } else if (n > Z[i]) { E.z = n; } else E.z = Z[i]; if (a.ms > 9000 && E.z > 1000 && !L.z) E.z = 1000; if (n >= Math.min(E.z, 100) || E.z <= g.own) L.z = E.z; if (E.z < n) { a.arr = a.arr.slice(0, E.z); a.cut = 1; } return a; }
      er = a.msg || "http " + a.st; lim = limitOf(er); if (lim >= g.own && lim < Z[i] && Z.indexOf(lim) < 0) Z.splice(i + 1, 0, lim);
    } throw "page: " + String(er).slice(0, 90);
  }
  // a freshly opened report has not asked anything yet: the values of its headers (login) are only seen when it does. One press on Query is enough, its answer isn't waited for
  async function hdrsOn(E) {
    var L = E.L, sb, q, ok = function () { return !liveHdrs(L.tp).miss.length; }; if (RPX || !L.tp || ok() || (await until(ok, 700, 35)) || !onRep("i")) return; sb = repBox("i"); q = sb && qBtn(sb); if (!q) return; clickEv(q); await until(ok, 4000, 30);
  }
  async function directQ(E, name) {
    var L = E.L, cx = await goCo(E, name), c, t, a, pr = 0, bad, k, same = 0; if (!cx) throw "company"; await hdrsOn(E); if (!L.tp || !L.lp || !(L.o0 || L.o1)) throw { learn: ["base"] }; c = compose(E, E.f, cx);
    for (t = 0; t < 4 && c.miss.length; t++) { k = c.miss.filter(function (x) { return L.F[x] && L.src[x] && L.src[x].vk && !((E.lists[E.now] || {})[x]); })[0]; if (!k) break; E.say("Reading vWork's list “" + FK[k].lab + "”…"); await fetchList(E, k, cx); c = compose(E, E.f, cx); } if (c.miss.length && RPX && E.lack && (E.lists[E.now] || {})[E.lack[0]] && c.miss.indexOf(E.lack[0]) >= 0) { aftr(E, E.lack[0]); E.lack = null; c = compose(E, E.f, cx); }   // 👥 not in vWork's list: kept after reading
    if (c.miss.length) { if (E.lack && (E.lists[E.now] || {})[E.lack[0]] && c.miss.indexOf(E.lack[0]) >= 0 && L.F[E.lack[0]] && L.F[E.lack[0]].md !== "?") throw { nolab: [FK[E.lack[0]].lab, E.lack[1]] }; throw { learn: c.miss }; }
    if (E.f.codes && E.f.codes.length) { E.now = name; return { cx: cx, o: c.o, w: c.w, codes: 1, T: -1 }; }
    for (t = 0; t < 7; t++) { a = await firstPage(E, cx, c.o); if (L.ct && !L.tt) a.t = await totalQ(E, cx, c.o); if (a.arr.length) needCols(E, a.arr); pr = L.cols && L.cols.length ? proofCo(E, a.arr, name) : 0; if (E.ch && E.viaWas) { var vw = E.viaWas, vk = E.vOk = E.vOk || {}; if (pr > 0) { vk[vw] = (vk[vw] || 0) + 1; break; } if (pr < 0 ? vw === "f" || t > 2 : !vk[vw]) { E.log("company by " + (vw === "f" ? "question" : "quick change") + ": " + (pr < 0 ? "rows of another one" : "not proven")); cx = await goCo(E, name, 1); c = compose(E, E.f, cx); continue; } } if (pr > 0) break; if (pr === 0 && !E.swT) break; if (pr === 0) { var nw = JSON.stringify(a.arr[0] || a.t); if (a.arr.length && E.prev0 !== nw && Date.now() - E.swT > 900) break; if (same === nw && Date.now() - E.swT > 1500) break; same = nw; } if (t === 3) { cx = await goCo(E, name, 1) || cx; c = compose(E, E.f, cx); } await sleep(250 + 350 * t); } if (pr < 0) throw "company";
    E.prev0 = JSON.stringify(a.arr[0] || a.t); if (L.cols && L.cols.length) { bad = chkArr(E, a.arr); if (bad.length) { bad.forEach(function (x) { E.log("filter not kept: " + x); delete L.F[x]; delete L.opt[x]; }); throw { learn: bad }; } } else throw { learn: ["base"] };
    return { cx: cx, o: c.o, w: c.w, a: a, T: a.t };
  }
  function needCols(E, arr) { var L = E.L, o = arr[0]; if (!L.im || at(o, pathOf(L.im, o)) == null) { var R = listIn({ x: arr }); if (R && R.im) { L.im = R.im; L.im2 = R.im2; } } }
  async function screenQ(E, name) {
    var L = E.L, n, need, e1, ans, k, PK; for (n = 0; n < 3; n++) {
      need = FD.map(function (d) { return d.k; }).filter(function (x) { return has(E.f[x]) && (!L.F[x] || (E.redo || []).indexOf(x) >= 0); }); if (E.f.demo != null && !L.F.demo) need.push("demo"); if (E.f.codes && E.f.codes.length && !L.F.codes) need.push("codes"); E.redo = []; try { await train(E, name, need, n > 0); } catch (e) { if (e === "stop" || (e && (e.nolab || e.noco || e.frame || e.open))) throw e; E.log("learn: " + String(e && e.message || e).slice(0, 90)); if (n < 2 && e !== "blind" && (await bigger(E))) { L.o0 = null; continue; } if (n || e === "blind" || !L.tp) break; L.o0 = null; continue; }
      try { return await directQ(E, name); } catch (e) { if (e === "stop" || (e && (e.nolab || e.open || e.frame))) throw e; e1 = e; E.log("direct: " + (e && e.learn ? "learn " + e.learn.join(",") : String(e && e.message || e).slice(0, 90))); if (!(e && e.learn)) break; E.redo = e.learn; if (e.learn.indexOf("base") >= 0) { L.o0 = null; } }
    }
    if (RPX) { var nl = FD.filter(function (d) { return has(E.f[d.k]) && !L.F[d.k]; }); if (nl.length) { nl.forEach(function (d) { aftr(E, d.k); }); try { return await directQ(E, name); } catch (e) { if (e === "stop" || (e && e.nolab)) throw e; E.log("direct after: " + String(e && e.learn ? "learn " + e.learn.join(",") : e && e.message || e).slice(0, 90)); } } }   // 👥 a filter vWork never showed in its question is not trusted on the screen: the rows are read without it and kept after reading
    // the last way: every filter is set on the screen and the question of the page itself is used
    E.say("Setting all filters in vWork…"); await scrCo(E, name); await toRep(E); await resetAll(E); PK = []; for (k = 0; k < FD.length; k++) if (has(E.f[FD[k].k])) { var sp = FD[k].t === "date" ? spanOf(E.f[FD[k].k]) : 0; try { PK.push(await setOne(E, FD[k].k, sp ? { a: sp[0], b: sp[1] } : E.f[FD[k].k], 1)); } catch (e) { if (!(e && e.after)) throw e; aftr(E, e.after); } } if (E.f.demo != null) await setDemo(E, !!E.f.demo); if (E.f.codes && E.f.codes.length) setInput(repB(), E.f.codes.join(","));
    ans = await pressQuery(E); E.dirty = 1; if (ans.bad) throw "vWork says “" + String(ans.bad).slice(0, 110) + "”"; if (ans.zero) return { T: 0, a: { arr: [], t: 0 }, cx: {}, o: null };
    if (ans.q) { var keep = { tp: L.tp, o0: L.o0, o1: L.o1, g: L.g, tt: L.tt, lp: L.lp }; useQ(E, ans, name); if (ans.R) await colsBig(E, ans.R); if (!ans.R) return { T: 0, a: { arr: [], t: 0 }, cx: {}, o: null }; try { var o = qObj(L.tp).o, a = await firstPage(E, {}, o), pr = proofCo(E, a.arr, name); if (pr >= 0) { E.once = keep; return { cx: {}, o: o, w: qObj(L.tp).w, a: a, T: a.t >= 0 ? a.t : totalTxt(), scr: 1 }; } } catch (e) { E.log("replay: " + String(e && e.message || e).slice(0, 80)); } Object.assign(L, keep); }
    return { scroll: ans, T: totalTxt() };
  }
  // ================= many pages at the same time, in background workers =================
  function mkEng(E) {
    var self1 = invEngine(), N = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1)), WL = [], no = 0, wait = {}; E.EN = self1; E.EW = null;
    var inPage = { n: 0, call: function (m) { if (m.op === "spec") { self1.spec(m.sp); return Promise.resolve(1); } if (m.op === "take") return self1.take(m.id, m.rq, m.want); if (m.op === "pack") return self1.pack(m.L, m.meta); if (m.op === "drop") { self1.drop(m.L); return Promise.resolve(1); } } }; E.inPage = inPage;
    E.workers = async function () {
      if (E.EW) return E.EW; if (E.job.noworker) return (E.EW = [inPage]); try {
        var url = URL.createObjectURL(new Blob(["(" + invEngine.toString() + ")().serve(self)"], { type: "text/javascript" })); for (var i = 0; i < N; i++) (function () { var w = new Worker(url), o = { n: 0, w: w, call: function (m, tr) { return new Promise(function (ok, no1) { var k = ++no; wait[k] = [ok, no1]; m.no = k; w.postMessage(m, tr || []); }); } }; w.onmessage = function (e) { var q = wait[e.data.no]; delete wait[e.data.no]; if (q) e.data.e != null ? q[1](e.data.e) : q[0](e.data.r); }; w.onerror = function () { o.dead = 1; Object.keys(wait).forEach(function (k) { var q = wait[k]; delete wait[k]; q[1]("worker"); }); }; WL.push(o);   // what vWork loads by itself when a window opens (company list, lists of the filters, login headers) is heard from the start
  try { if (vHost(location.origin)) imsHook(W); } catch (x) { }
})();
        var ok = await Promise.race([Promise.all(WL.map(function (o) { return o.call({ op: "spec", sp: E.SP }); })).then(function () { return 1; }, function () { return 0; }), sleep(2500).then(function () { return 0; })]); E.EW = ok ? WL : [inPage]; if (!ok) { E.log("no workers"); WL.forEach(function (o) { try { o.w.terminate(); } catch (x) { } }); }
      } catch (e) { E.EW = [inPage]; E.log("no workers: " + String(e).slice(0, 60)); } return E.EW;
    };
    E.setSpec = async function () { inPage.call({ op: "spec", sp: E.SP }); if (E.EW && E.EW[0] !== inPage) await Promise.all(E.EW.map(function (o) { return o.call({ op: "spec", sp: E.SP }); })); };
    E.endEng = function () { WL.forEach(function (o) { try { o.w.terminate(); } catch (x) { } }); };
  }
  // what every block holds: vWork's headings first, then vWork's own fields that have no heading (nothing gets lost)
  function mkSpec(E, arr) {
    var L = E.L, S = arr[0] || {}, C = L.cols.map(function (c) { return [c[0], c[1], c[2] || "", c[3] || 0, /time|date/i.test(c[0]) && !c[2] && !/^(uploader)$/i.test(c[0]) ? "t" : ""]; }), have = {}, H = [], n = Math.min(arr.length, 400), add = function (f, p) { if (have[f] || !p.length) return; have[f] = 1; var D = {}, m = 0, i, v; for (i = 0; i < n; i++) { v = at(arr[i], p); if (v != null && v !== "") { if (typeof v === "object" && !arrP(v)) return; D[String(v)] = 1; m++; } } if (/(^|_|[a-z])id$/i.test(f) && n > 60 && Object.keys(D).length > m * 0.95) return; H.push([f, f, "", 0, "", 1]); };
    C.forEach(function (c) { if (c[1]) have[c[1]] = 1; }); arr.slice(0, 60).forEach(function (o) { Object.keys(o).forEach(function (k) { var v = o[k]; if (prim(v) || arrP(v)) add(k, [k]); else if (v && !Array.isArray(v)) Object.keys(v).forEach(function (q) { if (prim(v[q]) || arrP(v[q])) add(k + "." + q, [k, q]); }); }); });
    if (E.SP) { E.SP.cols.slice(L.cols.length).forEach(function (c) { if (!H.some(function (h) { return h[1] === c[1]; })) H.push(c); }); var od = {}; E.SP.cols.forEach(function (c, i) { od[c[1]] = i; }); H.sort(function (a, b) { return (od[a[1]] == null ? 1e6 : od[a[1]]) - (od[b[1]] == null ? 1e6 : od[b[1]]); }); } C = C.concat(H); var key = C.findIndex(function (c) { return c[1] === L.im && !c[5]; }); if (key < 0) key = C.findIndex(function (c) { return /^imei\s*1?$/i.test(c[0]); }); if (key < 0) key = C.findIndex(function (c) { return c[1] === L.im; });
    E.SP = { lp: L.lp, tp: L.tt || null, sc: L.sc, cu: L.cu || null, cl: L.cl || null, im: L.im ? pathOf(L.im, S) : null, cols: C, paths: C.map(function (c) { return c[1] ? pathOf(c[1], S) : []; }), key: key, nv: L.cols.length }; return E.SP;
  }
  var SEM = function (n) { var S = { max: n, n: 0, q: [], take: function () { return S.n < S.max ? (S.n++, Promise.resolve()) : new Promise(function (r) { S.q.push(r); }); }, free: function () { S.n--; S.wake(); }, wake: function () { while (S.q.length && S.n < S.max) { S.n++; S.q.shift()(); } } }; return S; };
  var LIMX = /window|too\s*(large|many\s*(rows|records|data|pages)|deep|big)|exceed|maxim|max[_ ]?(result|page|size|limit)|limit(ed)?\s*(to|of|is)|over\s*limit|10[,.]?000|offset|narrow|超过|最大|过大|过多/i;
  // how far down vWork lets one read a list: 0 = to the end, else the last row that can be asked for
  async function depth(E, q) {
    var L = E.L, z = E.z, T = q.T, last = Math.ceil(T / z) - 1, a, exp = T - last * z, k0 = q.a && q.a.arr[0] ? JSON.stringify(q.a.arr[0]) : "", good = function (a, n) { return a.ok && a.arr.length > 0 && (n < last ? a.arr.length >= z * 0.9 : true) && JSON.stringify(a.arr[0]) !== k0; }, lo = 0, hi = last, m, r, no3 = async function (p) {   // null = handed out, else the refusal that came again (a busy server says no now and then, that is no end of the list)
      var x, i; for (i = 0; i < 5; i++) { if (E.stop) throw "stop"; x = await ask1(E, q.cx, q.o, p, z); if (good(x, p)) return null; if (i && (x.ok || LIMX.test(x.msg || ""))) break; await sleep(250 + 450 * i); } return x; }; if (last < 1) return 0; if (L.win > 0) { if (L.win >= T) return 0; return L.win; } if (L.win === 0 && L.winT >= T * 0.98) return 0;
    if (last > 1) { a = await ask1(E, q.cx, q.o, 1, z); if (a.ok && a.arr.length && JSON.stringify(a.arr[0]) === k0) throw "samepage"; } a = await no3(last); if (!a) { L.win = 0; L.winT = T; return 0; } if (last === 1 && a.ok && a.arr.length && JSON.stringify(a.arr[0]) === k0) throw "samepage"; E.log("limit? page " + last + " of " + z + ": " + (a.ok ? a.arr.length + " rows" : a.msg || a.st));
    E.say("Finding out how far vWork's list can be read…"); while (hi - lo > 1) { var M = [], s = Math.max(1, Math.floor((hi - lo) / 4)); for (m = lo + s; m < hi && M.length < 3; m += s) M.push(m); r = await Promise.all(M.map(function (p) { return no3(p).then(function (x) { return !x; }, function (e) { if (e === "stop") throw e; return false; }); })); var nl = lo, nh = hi; M.forEach(function (p, i) { if (r[i]) nl = Math.max(nl, p); else nh = Math.min(nh, p); }); if (nh < nl) nh = nl + 1; lo = nl; hi = nh; } L.win = (lo + 1) * z; L.winT = T; E.log("vWork's list ends at row " + L.win); return L.win;
  }
  // the filters a long list can be divided by have to be known first: one look at the screen teaches them
  async function knowDims(E, q) {
    var L = E.L, f = E.f, sold = (f.status || []).some(function (x) { return /sold/i.test(x.l || x); }) || !has(f.status), A = (RPX ? RPX.kd.slice() : ["status", "bg", "product", "area", "warehouse"].concat(sold ? ["sale", "act"] : [])).filter(function (k) { return !L.F[k]; }); if (!A.length || E.job.slow || E.kd) return q; E.kd = 1; E.say("Learning how vWork's list can be divided…"); var F1 = E.f, keep = JSON.stringify(L.F); try { E.f = Object.assign({}, F1); A.forEach(function (k) { delete E.f[k]; }); await train(E, E.now, A, 0); } catch (e) { if (e === "stop") throw e; E.log("dims: " + String(e && e.nolab || e && e.message || e).slice(0, 80)); if (!L.tp) L.F = JSON.parse(keep); } E.f = F1; return await directQ(E, E.now);
  }
  // a list that can't be read to its end is cut into smaller questions (days, products, areas …), each of them short enough, together all rows
  async function split(E, q, W0, whole) {
    var L = E.L, f = E.f, cx = q.cx, S = SEM(8), out1 = [], done = 0, D = RPX ? RPX.dims : ["status", "bg", "sale", "act", "product", "area", "warehouse", "brand", "store", "retailer", "category", "atype"], vals = {}, rest = 0, tq = async function (o) { await S.take(); try { if (E.stop) throw "stop"; return await totalQ(E, cx, o); } finally { S.free(); } }, say = function () { E.say(E.now + " · " + nf(q.T) + " rows: dividing them into parts vWork can hand out · " + nf(done) + " placed"); };
    var valsOf1 = async function (k) { if (vals[k]) return vals[k]; var F = L.F[k], A, X = []; if (!F) return null; if (FK[k].t === "date") return (vals[k] = has(f[k]) ? { d: spanOf(f[k]) } : { d: ["2015-01-01", ymdOf(dayAdd(1))] }); if (has(f[k])) { A = codes(E, k, f[k], F); return A && (vals[k] = { v: A, one: F.one }); } if (!L.opt[k] && L.src[k] && !(E.lists[E.now] || {})[k]) await fetchList(E, k, cx); A = L.opt[k] || (E.lists[E.now] || {})[k]; if (!A) return null; (function go(B) { B.forEach(function (x) { if (x.c) go(x.c); else if (x.v != null) X.push(x.v); }); })(A); X = X.filter(function (x, i) { return X.indexOf(x) === i; }).map(function (v) { return F.n && isFinite(+v) ? +v : F.b ? v : String(v); }); return (vals[k] = { v: X, one: F.one }); };
    var put = function (o, k, v) { var x = clone(o), F = L.F[k]; F.k = k; putF(x, F, v); delete x.__c; return x; }, strip = function (o, k) { if (!has(f[k])) return o; var x = clone(o), F = L.F[k]; if (F.c) { var A = at(x, F.c.ap); if (Array.isArray(A)) setP(x, F.c.ap, A.filter(function (y) { var a = clone(y), b = clone(F.c.el); setP(a, F.c.vp, 0); setP(b, F.c.vp, 0); return !eqv(a, b); })); } return x; };
    var leaf1 = function (o, T) { if (T > 0) { out1.push({ o: o, T: T }); done += T; say(); } };
    var rec = async function (o, T, used) {
      if (T <= W0) return leaf1(o, T); if (E.stop) throw "stop"; var i, k, V, base; for (i = 0; i < D.length; i++) {
        k = D[i]; if (used.indexOf(k) >= 0) continue; V = await valsOf1(k); if (!V || (V.v && V.v.length < 2)) continue; base = strip(o, k);
        if (V.v && !V.one && V.v.length <= 4000) { var Ta = await tq(put(base, k, V.v)); if (Ta < T) { E.log(k + ": " + Ta + " of " + T); if (Ta < T * 0.999 || T > W0) continue; } } else if (V.d) { var Td = await tq(put(base, k, V.d)); if (Td < T) continue; }
        await (V.d ? cutD(base, k, V.d, T, used.concat(k)) : cutV(base, k, V.v, T, used.concat(k), V.one)); return;
      } if (whole) return leaf1(o, T); leaf1(o, Math.min(T, W0)); rest += T - W0; E.log("part of " + T + " rows can't be divided further");
    };
    var cutV = async function (o, k, v, T, used, one) {   // a list of entries: groups that fit, neighbours joined again when they are small
      if (v.length === 1) return rec(put(o, k, one ? v[0] : v), T, used); var n = one ? v.length : Math.min(v.length, Math.max(2, Math.ceil(T / W0 * 1.6))), G = [], i, s = v.length / n; for (i = 0; i < n; i++) G.push(v.slice(Math.round(i * s), Math.round((i + 1) * s))); G = G.filter(function (g) { return g.length; }); var t = await Promise.all(G.map(function (g) { return tq(put(o, k, one ? g[0] : g)); })), J = []; if (one) return void await Promise.all(G.map(function (g, i) { return t[i] ? rec(put(o, k, g[0]), t[i], used) : 0; }));
      G.forEach(function (g, i) { var l = J[J.length - 1]; if (!t[i]) return; if (l && l.t + t[i] <= W0) { l.g = l.g.concat(g); l.t += t[i]; } else J.push({ g: g.slice(), t: t[i] }); }); await Promise.all(J.map(function (x) { return x.t <= W0 ? leaf1(put(o, k, x.g), x.t) : cutV(o, k, x.g, x.t, used); }));
    };
    var cutD = async function (o, k, d, T, used) {   // days
      var a = mid0(d[0]), z = mid0(d[1]), days = Math.round((z - a) / 864e5) + 1, n = Math.min(days, Math.max(2, Math.min(24, Math.ceil(T / W0 * 1.6)))), G = [], i, dy = function (x) { var y = new Date(a + 432e5); y.setDate(y.getDate() + x); return ymdOf(y); }; if (days === 1) return rec(put(o, k, d), T, used); for (i = 0; i < n; i++) { var x0 = Math.round(i * days / n), x1 = Math.round((i + 1) * days / n) - 1; if (x1 >= x0) G.push([dy(x0), dy(x1)]); }
      var t = await Promise.all(G.map(function (g) { return tq(put(o, k, g)); })), J = []; G.forEach(function (g, i) { var l = J[J.length - 1]; if (l && t[i] === 0) { l.d[1] = g[1]; return; } if (!t[i]) return; if (l && l.t + t[i] <= W0) { l.d[1] = g[1]; l.t += t[i]; } else J.push({ d: g.slice(), t: t[i] }); }); await Promise.all(J.map(function (x) { return x.t <= W0 ? leaf1(put(o, k, x.d), x.t) : cutD(o, k, x.d, x.t, used); }));
    };
    say(); await rec(q.o, q.T, []); E.rest = rest; return out1;
  }
  function nf(n) { n = Math.round(+n || 0); var s = String(n); if (n < 1000) return s; var a = s.slice(-3), b = s.slice(0, -3); return b.replace(/\B(?=(\d\d)+$)/g, ",") + "," + a; }   // 1,23,456 as in India
  // reads the pages of all leaves. LV = [{ o, T }] · every block = pages one after the other
  async function readLeaves(E, q, LV, R, z, tag) {
    var WK1 = await E.workers(), T = LV.reduce(function (s, l) { return s + l.T; }, 0), per = Math.max(z, Math.min(50000, Math.ceil(T / (WK1.length * (T > 2e5 ? 6 : 2.2))))), BL = [], cur = null, p, G = E.prog, big = T > 60000;
    if (G && G.co === E.now && G.z === z && G.per) { per = G.per; if (G.LV) LV = G.LV; else if (LV.length === 1) LV = [{ o: q.o, T: G.T }]; } LV.forEach(function (l) { for (p = 0; p < Math.ceil(l.T / z); p++) { var n = Math.min(z, l.T - p * z); if (!cur || cur.n + n > per * 1.05) { cur = { n: 0, P: [], k: BL.length }; BL.push(cur); } cur.P.push({ l: l, p: p, n: n, z: z }); cur.n += n; } });
    if (G && G.co === E.now && G.z === z && G.nb === BL.length) { BL = BL.filter(function (b) { if (G.done.indexOf(b.k) < 0) return true; R.n0 += b.n; return false; }); R.b0 = G.b.slice(); R.re = 1; E.log("goes on: " + G.done.length + " of " + G.nb + " blocks were there"); } else if (big) E.prog = G = { co: E.now, z: z, per: per, T: T, nb: BL.length, done: [], b: [], LV: LV.length > 1 && JSON.stringify(LV).length < 1.5e6 ? LV : null }; else G = null; if (G && LV.length > 1 && !G.LV) G = E.prog = null;
    return runBlocks(E, q, BL, R, tag, 0, G);
  }
  // vWork ended the login: the page is opened again. The run is remembered and goes on after the login
  async function reLogin(E) { E.log("login ended"); await until(function () { return E.ch ? !E.out.length && !E.hold : !E.job.stream || !(E.pq || E.out).length; }, 20000, 50); invSave(E); if (E.ch) { await until(function () { return !E.sv; }, 8000, 50); E.last = { s: "relog" }; await new Promise(function () { }); } E.say("vWork ended the login. Opening it again…"); if (!E.rl) { E.rl = 1; setTimeout(function () { try { location.reload(); } catch (e) { } }, 300); } await new Promise(function () { }); }
  async function runBlocks(E, q, BL, R, tag, small, G) {   // every block: its pages side by side, then packed
    var L = E.L, WK1 = await E.workers(), T = BL.reduce(function (s, b) { return s + b.n; }, 0), t0 = Date.now(), rows = 0, fail = null, w = q.w || qObj(L.tp).w, S = E.sem = E.sem || SEM(T > 40000 ? 5 : 4), win = E.win = E.win || { t: Date.now(), r: 0, best: 0, up: 1 }, pid = 0, H = null, hT = 0; win.t = t0; win.r = 0;
    var say = function () { if (small) return; var dt = (Date.now() - t0) / 1000, sp = rows / Math.max(0.5, dt), left = (T - rows) / Math.max(1, sp); E.pct = Math.min(94, E.p0 + E.p1 * (R.n0 + rows) / Math.max(1, R.T)); E.rate = sp; E.say(E.now + " · " + nf(R.n0 + rows) + " of " + nf(R.T) + " rows" + (rows > 5000 && dt > 1 ? " · " + nf(sp) + " rows/s" + (left > 4 ? " · about " + (left > 90 ? Math.round(left / 60) + " min" : Math.ceil(left / 5) * 5 + " s") + " left" : "") : "")); };
    var tune = function (n, bad) { var now = Date.now(); win.r += n; if (bad) { S.max = Math.max(1, Math.floor(S.max * 0.6)); win.t = now; win.r = 0; win.hold = now + 8000; win.up = 0; return; } if (now - win.t < 1800) return; var v = win.r / (now - win.t); if (now > (win.hold || 0)) { if (win.up && v < win.best * 1.04) { win.up = 0; S.max = Math.max(3, S.max - 2); win.hold = now + 9000; } else { win.up = 1; if (S.max < 12) { S.max += 2; S.wake(); } } } win.best = Math.max(win.best * 0.97, v); win.t = now; win.r = 0; };
    var one = async function (eng, t) {
      var tr, r, id = tag + "-" + (++pid), o = clone(t.l.o); if (L.g) setPg(o, L.g, t.p, t.z); for (tr = 0; tr < 9; tr++) {
        if (E.stop) throw "stop"; if (fail) throw fail; await S.take(); try { if (E.login) await until(function () { return !E.login; }, 600000, 300); if (!H || Date.now() - hT > 4000) { H = await hdrsFor(E, L.tp, q.cx); hT = Date.now(); } r = await eng.call({ op: "take", id: id, rq: Object.assign(mkRq(L.tp, w, o, H), { to: 60000 + tr * 30000 }) }); } catch (e) { r = { st: -9, msg: String(e) }; if (e === "stop" || /headers/.test(e)) { S.free(); throw e; } } S.free(); E.nq = (E.nq || 0) + 1; E.by = (E.by || 0) + (r.by || 0);
        if (r.st === 200 && (r.n >= 0 || (t.any && r.t === 0)) && (t.any || r.n >= t.n || (tr > 1 && r.n >= t.n * 0.9) || tr > 4)) { rows += t.any ? 0 : Math.min(r.n, t.n); tune(Math.max(0, r.n)); say(); t.got = r.n; if (r.t >= 0) t.t = r.t; return id; }
        if (r.st === 401 || r.st === 403) { H = null; E.n401 = (E.n401 || 0) + 1; await sleep(700 + 500 * tr); if (tr < 3 && E.n401 < 40) continue; await reLogin(E); }
        E.retry = (E.retry || 0) + 1; if (E.retry < 6) E.log("again: " + tag + " page " + t.p + " · " + r.st + " · " + r.n + " of " + t.n + " (total " + r.t + ") " + String(r.msg || "").slice(0, 60)); E.why = r.st + " " + (r.msg || (r.n + " of " + t.n + " rows")); tune(0, r.st !== 200 || r.n < t.n * 0.5); if (r.st === 200 && r.n >= 0) eng.call({ op: "drop", L: [id] }); await sleep(Math.min(9000, 350 * Math.pow(1.8, tr)) * (0.7 + Math.random() * 0.6));
      } throw "vWork didn't hand out page " + (t.p + 1) + " (" + E.why + ")";
    };
    var nb = 0, work = async function (eng) { while (nb < BL.length && !fail) { var b = BL[nb++], ids = await Promise.all(b.P.map(function (t) { return one(eng, t); })).catch(function (e) { fail = fail || e; throw e; }), r = await eng.call({ op: "pack", L: ids, meta: { co: E.ci } }); if (r.n) addBlk(E, r, R); if (G) { G.done.push(b.k); G.b.push(E.B.length - 1 + (E.b0 || 0)); invSave(E); } } };
    var par = []; WK1.forEach(function (e) { par.push(work(e)); if (WK1.length === 1 && BL.length > 1) par.push(work(e)); if (WK1.length > 1 && T > 1e5) par.push(work(e)); }); try { await Promise.all(par); } catch (e) { await Promise.all(par.map(function (x) { return x.catch(function () { }); })); throw e; }
    R.n0 += rows; var ts = [].concat.apply([], BL.map(function (b) { return b.P; })).filter(function (t) { return t.t >= 0; }); return ts.length ? ts[ts.length - 1].t : -1;
  }
  function addBlk(E, r, R) { var i = E.B.length, b = { i: i, co: E.ci, n: r.n, u: r.buf instanceof Uint8Array ? r.buf : new Uint8Array(r.buf), z: 0 }; b.z = b.u.length; E.B.push(b); E.KY.push(r.keys); E.FC.push(r.f); E.RG.push(r.rng); E.out.push(i); R.b.push(i); Object.keys(r.unk || {}).forEach(function (k) { var U = E.unk[k] = E.unk[k] || {}; Object.keys(r.unk[k]).forEach(function (s) { if (!U[s]) U[s] = [i, r.unk[k][s]]; }); }); }
  function countIt(E, L) {   // how many different phones, and which rows came twice → { n, twice: [[block, row], …] }
    var n = L.reduce(function (s, i) { return s + E.KY[i].length; }, 0), A = new Float64Array(n), x = 0, zero = 0, u = 0, dup = {}, nd = 0, tw = []; L.forEach(function (i) { A.set(E.KY[i], x); x += E.KY[i].length; }); A.sort(); for (x = 0; x < n; x++) { if (!A[x]) { zero++; continue; } if (x && A[x] === A[x - 1]) { if (!dup[A[x]]) { dup[A[x]] = 1; nd++; } } else u++; } if (nd) { var seen = {}; L.slice().reverse().forEach(function (i) { var K = E.KY[i], q; for (q = 0; q < K.length; q++) if (K[q] && dup[K[q]]) { if (seen[K[q]]) tw.push([i, q]); else seen[K[q]] = 1; } }); } return { n: u + zero, twice: tw };
  }
  // ================= one company, from the first question to the last row =================
  function blkT(E, L) {   // the values of the short columns over all blocks → for the check of the filters
    return function (re) { var i = E.SP.cols.findIndex(function (c) { return !c[5] && re.test(c[0]); }), T = {}, n = 0, ok = i >= 0; if (ok) L.forEach(function (b) { var F = E.FC[b][i], r = E.RG[b][i]; if (F) F.forEach(function (x) { if (x[0] !== "") { T[x[0]] = (T[x[0]] || 0) + x[1]; n += x[1]; } }); else if (r) { [r[0], r[1]].forEach(function (s) { var d = new Date((s + 946684800) * 1000).toISOString().slice(0, 16).replace("T", " "); T[d] = (T[d] || 0) + 1; n++; }); } else ok = ok && E.B[b].n === 0; }); return ok && n ? { T: T, n: n } : null; };
  }
  async function bigRead(E, q, R) {
    var L = E.L, T = q.T, z = E.z, J = E.job, LV, W0, t2 = -1, C, n, max = J.max || 25e5; if (q.a.arr.length) needCols(E, q.a.arr); if (T < 0) { T = q.a.arr.length < z ? q.a.arr.length : -1; if (T < 0) { var lo = 0, hi = 8, a9; for (;;) { a9 = await ask1(E, q.cx, q.o, hi, z); if (a9.ok && a9.arr.length === z && hi < 4000) { lo = hi; hi *= 4; } else break; } while (hi - lo > 1) { var md = (lo + hi) >> 1; a9 = await ask1(E, q.cx, q.o, md, z); if (a9.ok && a9.arr.length === z) lo = md; else hi = md; } a9 = await ask1(E, q.cx, q.o, hi, z); T = hi * z + (a9.ok ? a9.arr.length : 0); } q.T = T; }
    R.T = T; if (T > max) { R.cut = T; T = q.T = R.T = max; } if (!T) return; mkSpec(E, q.a.arr); await E.setSpec(); R.n0 = 0;
    if (q.a.arr.length >= T && q.a.j) { E.EN.keep("p1", q.a.j); addBlk(E, await E.EN.pack(["p1"], { co: E.ci }), R); R.n0 = T; }
    else {
      if (L.cp) { mkSpec(E, q.a.arr); await E.setSpec(); return curRead(E, q, R); }
      try { W0 = await depth(E, q); } catch (e) { if (e !== "samepage") throw e; if (!(await learnCur(E, q))) throw "vWork gives the same page again and again"; return curRead(E, q, R); }
      if (W0 && T > W0) { q = await knowDims(E, q); LV = await split(E, q, W0); } else LV = [{ o: q.o, T: T }]; R.parts = LV.length; t2 = await readLeaves(E, q, LV, R, z, "a" + E.ci);
    }
    if (R.re) { R.n = R.n0; R.goal = t2 >= 0 && !(LV && LV.length > 1) ? t2 : T; R.short = 0; return; } C = countIt(E, R.b); var goal = LV && LV.length > 1 ? T : t2 >= 0 && !R.cut ? t2 : T; if (LV && LV.length > 1) { try { goal = Math.min(max, await totalQ(E, q.cx, q.o)); } catch (e) { } }
    for (n = 0; n < 3 && LV && goal - C.n > 0 && !E.stop; n++) { E.say(E.now + " · " + nf(C.n) + " of " + nf(goal) + ": looking for the last " + nf(goal - C.n) + "…"); if (!(await repair(E, q, LV, R, goal, n))) break; var c1 = countIt(E, R.b), g1 = goal; try { goal = Math.min(max, await totalQ(E, q.cx, q.o)); } catch (e) { } if (c1.n === C.n && g1 === goal && n) { C = c1; break; } C = c1; }
    R.n = C.n; R.goal = goal; R.short = Math.max(0, goal - C.n); E.twice = E.twice.concat(C.twice); if (E.rest) { R.rest = E.rest; E.rest = 0; }
  }
  // phones that moved while the list was read: the top of the list (what was just changed stands there) and the seams between two pages are read again
  async function repair(E, q, LV, R, goal, n) {
    var z = E.z, z2 = z >= 200 && z % 100 === 0 ? 100 * Math.pow(2, n) : 0, BL = [], P = [], p, k, L = E.L; if (!L.g) return 0; if (z2 && z % z2) z2 = 100; LV.forEach(function (l) { var Tn = LV.length > 1 ? l.T : goal, np = Math.ceil(Tn / z); if (LV.length === 1) for (p = 0; p < Math.min(np, 1 + n); p++) P.push({ l: l, p: p, n: 1, any: 1, z: z }); if (!z2 || np < 2 || (np > 600 && n < 1)) return; for (k = 1; k < np; k++) { P.push({ l: l, p: k * z / z2 - 1, n: 1, any: 1, z: z2 }); if (k * z < Tn) P.push({ l: l, p: k * z / z2, n: 1, any: 1, z: z2 }); } }); if (LV.length > 1 && !(L.win > 0 && L.win < z)) P.push({ l: { o: q.o, T: goal }, p: 0, n: 1, any: 1, z: z });
    for (k = 0; k < P.length; k += 120) BL.push({ n: 0, P: P.slice(k, k + 120) }); if (!BL.length) return 0; await runBlocks(E, q, BL, R, "r" + E.ci + n, 1); return 1;
  }
  // the list has no page numbers: every answer names the start of the next one. Read as chains; long lists are cut into parts first so that several chains run at the same time
  async function learnCur(E, q) {
    var L = E.L, j = q.a.j, g = L.g, o1 = qObj(L.tp).o, R0, t, sc, r2, t0; if (L.cp) return 1; E.say("Learning how vWork hands out the next rows…"); if (!onR() || E.apiCo) { await scrCo(E, E.now); await toRep(E); } var ans = await pressQuery(E); if (!ans.q || !ans.R) return 0; o1 = qObj({ b: ans.q.b, p: ans.q.u.replace(/^https?:\/\/[^\/]+/, "") }).o; j = ans.q.j; t = tabEl(); netAll().forEach(function (r) { r.old = 1; });
    var B = scBoxes(t); for (var i = 0; i < B.length && !r2; i++) { for (var k = 0; k < 3 && !r2; k++) { B[i].scrollTop = B[i].scrollHeight; try { B[i].dispatchEvent(new Event("scroll", { bubbles: true })); } catch (e) { } r2 = await until(function () { return netAll().filter(function (r) { return !r.old && r.done && r.t && r.u.split("?")[0] === ans.q.u.split("?")[0]; })[0]; }, 1500, 60); } } if (!r2) return 0;
    var o2 = qObj({ b: r2.b, p: r2.u.replace(/^https?:\/\/[^\/]+/, "") }).o, ch = nodes(o2).filter(function (n) { return !blank(n.v) && !eqv(at(o1, n.p), n.v) && !(g && n.p.join() === g.p.join()); }), rw = at(j, L.lp), last = rw[rw.length - 1], C = []; ch.forEach(function (n) { var s = JSON.stringify(n.v), hit = null; (function w(o, p, d) { if (hit || o == null || d > 5) return; if (JSON.stringify(o) === s || (prim(o) && String(o) === String(n.v))) { hit = p; return; } if (typeof o === "object" && !Array.isArray(o)) Object.keys(o).forEach(function (k) { if (o[k] !== rw) w(o[k], p.concat(k), d + 1); }); })(j, [], 0); if (hit && !eqv(hit, L.lp)) C.push({ to: n.p, cu: hit }); else { hit = null; Object.keys(last).forEach(function (k) { if (!hit && prim(last[k]) && last[k] != null && String(last[k]) === String(n.v)) hit = [k]; }); if (hit) C.push({ to: n.p, cl: hit }); } });
    if (!C.length) return 0; L.cp = C[0]; L.cu = C[0].cu || null; L.cl = C[0].cl || null; mkSpec(E, q.a.arr); await E.setSpec(); return 1;
  }
  async function curRead(E, q, R) {
    var L = E.L, T = q.T, z = E.z, LV = T > 4 * z && T > 8000 ? await split(E, q = await knowDims(E, q), Math.max(z, Math.ceil(T / 14)), 1) : [{ o: q.o, T: T }], WK1 = await E.workers(), w = q.w || qObj(L.tp).w, k = 0, rows = 0, t0 = Date.now(); R.parts = LV.length;
    await pool(LV, 7, async function (l) {
      var eng = WK1[k++ % WK1.length], cur = null, got = 0, ids = [], nn = 0, r, tr; for (;;) { if (E.stop) throw "stop"; var o = clone(l.o); if (L.g) setPg(o, L.g, L.cp.pg ? ids.length : 0, z); if (cur != null) setP(o, L.cp.to, cur); for (tr = 0; tr < 7; tr++) { r = await eng.call({ op: "take", id: "c" + E.ci + "-" + LV.indexOf(l) + "-" + nn, rq: Object.assign(mkRq(L.tp, w, o, await hdrsFor(E, L.tp, q.cx)), { to: 90000 }) }); if (r.st === 200 && r.n >= 0) break; await sleep(400 * Math.pow(1.8, tr)); } if (!(r.st === 200 && r.n >= 0)) throw "vWork didn't hand out the next rows (" + (r.msg || r.st) + ")"; if (r.n) ids.push("c" + E.ci + "-" + LV.indexOf(l) + "-" + nn); nn++; got += r.n; rows += r.n; E.pct = Math.min(94, E.p0 + E.p1 * rows / T); E.say(E.now + " · " + nf(rows) + " of " + nf(T) + " rows · " + nf(rows / Math.max(0.5, (Date.now() - t0) / 1000)) + " rows/s"); if (ids.length * z >= 50000) { addBlk(E, await eng.call({ op: "pack", L: ids, meta: { co: E.ci } }), R); ids = []; } if (!r.n || got >= l.T || r.cu == null || r.cu === cur) break; cur = r.cu; } if (ids.length) addBlk(E, await eng.call({ op: "pack", L: ids, meta: { co: E.ci } }), R);
    }); var C = countIt(E, R.b); R.n = C.n; R.goal = T; R.short = Math.max(0, T - C.n); R.n0 = rows; E.twice = E.twice.concat(C.twice);
  }
  function scBoxes(t) { var L = [], e = t, k; if (!t) return L; [].forEach.call(t.querySelectorAll("*"), function (x) { if (x.scrollHeight > x.clientHeight + 24 && x.clientHeight > 80 && /auto|scroll|overlay/.test(getComputedStyle(x).overflowY)) L.push(x); }); for (k = 0; e && k < 7; k++, e = e.parentElement) if (e.scrollHeight > e.clientHeight + 24 && e.clientHeight > 80 && /auto|scroll|overlay/.test(getComputedStyle(e).overflowY)) L.push(e); return L.sort(function (a, b) { return (b.querySelector("tbody") ? 1 : 0) - (a.querySelector("tbody") ? 1 : 0) || b.scrollHeight - a.scrollHeight; }); }
  // the slow way that always works: the list on the screen is moved down until no more rows come
  async function scrollRead(E, q, R) {
    var ans = q.scroll, t = tabEl(), T = q.T, A = [], seen = {}, heads = null, L = E.L, quiet = Date.now(), raw = ans.q && ans.R, B, x, im, t0 = Date.now(), max = E.job.max || 25e5; if (raw) { needCols(E, ans.R.arr); if (!(L.cols || []).length) await colsFrom(E, ans.R); A = ans.R.arr.slice(); netAll().forEach(function (r) { r.old = 1; }); } R.T = T >= 0 ? T : 0; R.slow = 1;
    var dom = async function () { var D = tabRead(t); D.raw = D.rows.length; D.ix = D.rows.map(function (r, i) { return i; }); D.t = t; if (!heads) { D = await wideRead(D); heads = D.heads; im = heads.findIndex(function (h) { return (RPX ? RPX.key : /^imei\s*1?$/i).test(h); }); L.cols = heads.map(function (h, i) { return h ? [h, "c" + i, "", 0] : null; }).filter(Boolean); L.im = "c" + im; } D.rows.forEach(function (r) { var k = String(r[im] || r.join("|")); if (seen[k]) return; seen[k] = 1; var o = {}; r.forEach(function (v, i) { o["c" + i] = v === "-" ? "" : v; }); A.push(o); }); }; if (!raw) await dom();
    B = scBoxes(t); for (;;) { if (E.stop) throw "stop"; if (A.length >= max || (T >= 0 && A.length >= T) || Date.now() - quiet > 15000) break; var n0 = A.length; B.slice(0, 2).forEach(function (b) { b.scrollTop = Math.min(b.scrollHeight, b.scrollTop + Math.max(200, b.clientHeight * (raw ? 40 : 0.8))); try { b.dispatchEvent(new Event("scroll", { bubbles: true })); } catch (e) { } }); if (raw) { await until(function () { return netAll().some(function (r) { return !r.old && r.done; }); }, 1500, 30); netAll().forEach(function (r) { if (r.old || !r.done) return; r.old = 1; var Y = r.t && listIn(pj(r.t)); if (Y && Y.arr.length && at(Y.arr[0], pathOf(L.im, Y.arr[0])) != null) A = A.concat(Y.arr); }); } else { await sleep(120); await until(function () { return !busy2(); }, 4000, 60); await dom(); } if (A.length > n0) quiet = Date.now(); E.pct = Math.min(94, E.p0 + E.p1 * A.length / Math.max(1, T)); E.say(E.now + " · " + nf(A.length) + " of " + nf(T) + " rows, read from the screen · " + nf(A.length / ((Date.now() - t0) / 1000)) + " rows/s"); }
    if (!A.length) return; E.L.lp = ["x"]; mkSpec(E, A); await E.setSpec(); for (x = 0; x < A.length; x += 20000) { E.EN.keep("s" + x, { x: A.slice(x, x + 20000) }); addBlk(E, await E.EN.pack(["s" + x], { co: E.ci }), R); } var C = countIt(E, R.b); R.n = C.n; R.goal = T; R.short = Math.max(0, T - C.n); E.twice = E.twice.concat(C.twice);
  }
  // a list of serial or box codes: 100 of them in one question, several questions at the same time
  async function codesRead(E, q, R) {
    var L = E.L, F = L.F.codes, all = E.f.codes, z = E.z || L.z || 1000, sz = Math.min(L.cmax || 100, 100), BL = [], a, i, P, o, LV = []; F.k = "codes"; for (i = 0; i < 4; i++) { o = clone(q.o); putF(o, F, all.slice(0, sz)); delete o.__c; a = await firstPage(E, q.cx, o).catch(function (e) { return { msg: String(e) }; }); if (a.arr) break; var lm = limitOf(a.msg) || Math.floor(sz / 3); sz = L.cmax = Math.max(1, Math.min(lm, sz - 1)); } if (!a.arr) throw a.msg; z = E.z; if (a.arr.length && proofCo(E, a.arr, E.now) < 0) throw "company"; if (a.arr.length) mkSpec(E, a.arr); else if (!E.SP) mkSpec(E, [{}]); await E.setSpec();
    for (i = 0; i < all.length; i += sz) { o = clone(q.o); putF(o, F, all.slice(i, i + sz)); delete o.__c; LV.push({ o: o, T: sz }); } P = LV.map(function (l) { return { l: l, p: 0, n: 1, any: 1, z: z }; }); for (i = 0; i < P.length; i += 60) BL.push({ n: 0, P: P.slice(i, i + 60) }); R.T = R.T || 0; R.n0 = 0; await runBlocks(E, q, BL, R, "k" + E.ci, 1); var more = []; P.forEach(function (t) { if (t.t > z) for (var p = 1; p < Math.ceil(t.t / z); p++) more.push({ l: t.l, p: p, n: 1, any: 1, z: z }); }); if (more.length) await runBlocks(E, q, [{ n: 0, P: more }], R, "m" + E.ci, 1); var C = countIt(E, R.b); R.n = R.T = R.goal = C.n; R.short = 0; R.asked = all.length; E.twice = E.twice.concat(C.twice);
  }
  // codes whose words were not known, headings whose field was not known: a few of these phones are looked at on the screen once
  async function wordsRun(E, name, R, arr) {
    if (RPX) return;
    var L = E.L, want = {}, k, s, n = 0, hid, noF, unkN = 0; Object.keys(E.unk).forEach(function (c) { Object.keys(E.unk[c]).forEach(function (s) { if ((L.cols[c] || [])[3] && L.cols[c][3][s] != null) return; var u = E.unk[c][s], im = E.KY[u[0]] && E.KY[u[0]][u[1]]; if (im && R.b.indexOf(u[0]) >= 0 && n < 40) { want[im] = 1; n++; unkN++; } }); });
    if (arr && arr.length) { var st = L.cols.map(function (c, i) { return i; }).filter(function (i) { return STH.test(L.cols[i][0]) && !L.cols[i][3] && L.cols[i][1]; }); st.forEach(function (i) { var D = {}, p = pathOf(L.cols[i][1], arr[0]); arr.forEach(function (o) { var v = at(o, p), im = at(o, pathOf(L.im, o)); s = String(v == null ? "" : v).trim(); if (s && STC.test(s) && !D[s] && n < 40) { D[s] = 1; want[im] = 1; n++; } }); }); noF = L.cols.filter(function (c) { return !c[1]; }); if (noF.length && !L.seekF) { hid = E.SP.cols.filter(function (c) { return c[5]; }); hid.forEach(function (h) { var hw = words(h[1]), p = pathOf(h[1], arr[0]), o; if (n > 45 || !noF.some(function (c) { return words(c[0]).some(function (w) { return w.length > 1 && hw.some(function (x) { return x === w || (w.length > 3 && x.indexOf(w.slice(0, 4)) === 0); }); }); })) return; o = arr.filter(function (r) { var v = at(r, p); return v != null && v !== "" && v !== 0 && v !== false; })[0]; if (o) { want[at(o, pathOf(L.im, o))] = 1; n++; } }); L.seekF = 1; } }
    var ims = Object.keys(want).filter(function (x) { return IM15.test(x); }).slice(0, 60); if (!ims.length || (E.wr || 0) > 2) return; E.wr = (E.wr || 0) + 1; E.say("Looking up " + ims.length + " phones on vWork's page to learn its words…"); try { await scrCo(E, name); await toRep(E); E.dirty = 1; await resetAll(E); await setDemo(E, true); setInput(repB(), ims.join(",")); var S = await pressQuery(E, "Learning vWork's words…"); if (S.R) await colsFrom(E, S.R); else E.log("words: no rows"); } catch (e) { if (e === "stop") throw e; E.log("words: " + String(e && e.message || e).slice(0, 80)); }
  }
  async function readCo(E, name, R) {
    var L = E.L, J = E.job, q = null, t0 = Date.now(), arr, n; R.how = "direct"; if (!J.slow && L.tp && L.cols && L.cols.length) { try { q = await directQ(E, name); } catch (e) { if (e === "stop" || (e && e.nolab)) throw e; if (e && e.noco) throw e; E.log("direct: " + (e && e.learn ? "learn " + e.learn.join(",") : String(e && e.message || e).slice(0, 90))); E.redo = e && e.learn && e.learn[0] !== "base" ? e.learn : []; if (e && e.learn && e.learn.indexOf("base") >= 0) L.o0 = null; } } if (!q) { R.how = "screen"; q = await screenQ(E, name); }
    arr = q.a && q.a.arr ? q.a.arr.slice(0, 5000) : null; if (q.scroll) await scrollRead(E, q, R); else if (q.codes) await codesRead(E, q, R); else await bigRead(E, q, R); if (E.once) { Object.assign(L, E.once); E.once = null; E.noKeep = 1; } R.ms = Date.now() - t0; R.z = E.z || 0; if (R.b.length) { var bad = wrongF(E, E.f, blkT(E, R.b)); if (bad.length) { R.odd = bad.map(function (k) { return FK[k] ? FK[k].lab : k === "demo" ? "Demo phone included" : k; }); E.log("not kept: " + bad.join(",")); } if (!q.scroll) await wordsRun(E, name, R, arr); }
  }
  // ================= the run =================
  async function companies(E, cos) {   // the wanted companies with vWork's own names; "*" = all of them
    if (RPX) return ["All India"];   // 👥 one list for the whole country
    cos = (cos || []).filter(Boolean); if (!E.CL) await until(function () { return coCL(E); }, cos.indexOf("*") >= 0 ? 5000 : 900, 50); var lab = (coLabel(E.cos) || {}).name; if (!E.co0 && lab) E.co0 = lab; if (!cos.length) { if (!lab) throw "No state company is chosen"; return [lab]; }
    if (cos.indexOf("*") >= 0) { if (!E.full) { try { var cur = coLabel(E.cos), was = coTexts(E), p = cur && await coOpen(E, function () { var c = coLabel(E.cos) || cur, x = coPop(c) || coNew(E, c, was); return x && x.items.length > 2 ? x : null; }); if (p) { var sb = scrollBox(p.box), y = -1; E.seen = (E.seen || []).concat(p.items.map(function (x) { return x.name; }).filter(isCo)); while (sb && sb.scrollTop !== y) { y = sb.scrollTop; sb.scrollTop += Math.max(60, sb.clientHeight * 0.8); await sleep(60); var q = coPop(coLabel(E.cos) || cur); if (q) E.seen = E.seen.concat(q.items.map(function (x) { return x.name; }).filter(isCo)); } esc0(); if (cur) pressIt(cur.el); await sleep(150); esc0(); } } catch (e) { E.log("companies: " + e); } } cos = coList(E).filter(function (c) { return !/^all$/i.test(c); }); if (!cos.length) throw "vWork's list of state companies couldn't be read"; var kn = lab; cos.sort(function (a, b) { return (coSame(b, kn) ? 1 : 0) - (coSame(a, kn) ? 1 : 0); }); return cos; }
    return cos.map(function (c) { return realCo(E, c); }).filter(function (c, i, a) { return a.indexOf(c) === i; });
  }
  async function invMain(E) { try { await invMain1(E); } catch (e) { if (!(e && e.frame) || E.ch) throw e; await frameRun(E, E.list); } }
  async function invMain1(E) {
    var J = E.job, list, i, R, m; imsHooks(); if (E.ch) { if (!(await until(function () { return onRep("i"); }, 60000, 50))) throw "The filters of String Query didn't appear"; mkEng(E); list = E.list; invSave(E); if (J.op === "opts") return optsMain(E, list); }
    else {
      E.step(3, "Opening vWork…"); if (!(await until(function () { return atTop(E) || (RPX && onR()); }, 60000, 40))) throw "vWork didn't open. Please check the login"; mkEng(E); list = E.list || await companies(E, J.cos); E.list = list; invSave(E); if (J.op === "cos") { E.CO = coList(E); return; }
      if (!RPX && (E.fr || E.frT)) {   // last time the report was in a window of its own: opened at once. The company is only changed first when the question doesn't carry it
        var LT = (J.learn || {}).tp, F0 = !E.fr && LT && LT.con ? coFields(E, LT, list[0]) : null; E.step(5, "Opening String Query…"); if (!E.fr && !(F0 && !F0.bad && F0.n) && !(E.sw && E.sw.u && F0 && !F0.bad)) await scrCo(E, list[0]); if ((await openI(E)) === "frame") throw { frame: 1 };
      }
      if (J.op === "opts") return optsMain(E, list);
    }
    for (i = E.RR.length; i < list.length; i++) {
      E.ci = i; E.p0 = 6 + 88 * i / list.length; E.p1 = 88 / list.length; E.pct = Math.round(E.p0); R = { co: list[i], T: -1, n: 0, n0: 0, b: [], ms: 0 }; E.R = R; E.say(list[i] + (list.length > 1 ? " · " + (i + 1) + " of " + list.length + " state companies" : "") + "…");
      try { await readCo(E, list[i], R); } catch (e) { if (e && e.frame) throw e; if (e === "stop") { E.RR.push(R); throw e; } m = e && e.noco ? "not in vWork's company list" : e && e.nolab ? "“" + e.nolab[1] + "” is not in vWork's list “" + e.nolab[0] + "”" : String(e && e.message || e || "?").slice(0, 200); R.err = m; if (list.length === 1 || (e && e.open) || /login/.test(m)) { E.RR.push(R); throw m; } E.log(list[i] + ": " + m); } R.co = E.now || R.co; E.prog = null; E.RR.push(R); invSave(E);
    }
    if (E.dirty && onR() && !J.app) try { await resetAll(E); } catch (e) { } await back1(E);
  }
  // the entries of vWork's lists for the BI app: { company: { field: [{ l, v, c }] } }
  async function optsMain(E, list) {
    var J = E.job, L = E.L, K = (J.keys || FD.filter(function (f) { return f.t !== "text" && f.t !== "date"; }).map(function (f) { return f.k; })), nm = list[0], cx = null, need, i, k; E.ci = 0; E.step(10, "Lists of " + nm + "…"); need = K.filter(function (x) { return !L.opt[x] && !(L.src[x] && L.src[x].vk); });
    if (!need.length && L.tp) { cx = await goCo(E, nm); if (cx) { E.now = nm; } } if (need.length || !cx) { E.f = {}; if (need.length) { for (i = 0; i < need.length; i += 6) { E.step(12 + 40 * i / need.length, "Learning vWork's lists…"); try { await train(E, nm, need.slice(i, i + 6)); } catch (e) { if (e === "stop" || (e && (e.frame || e.open))) throw e; E.log("lists: " + (e && e.nolab || e)); } } } else await scrCo(E, nm); cx = {}; E.now = nm; } await hdrsOn(E);
    for (i = 0; i < K.length; i++) { k = K[i]; if (L.opt[k]) continue; E.step(55 + 40 * i / K.length, "Reading vWork's list “" + FK[k].lab + "”…"); try { await fetchList(E, k, cx); } catch (e) { if (e === "stop") throw e; E.log(k + ": " + String(e && e.message || e).slice(0, 60)); } } if (RPX) { var C1 = E.lists[nm] = E.lists[nm] || {}; K.forEach(function (x) { if (L.opt[x] && !C1[x]) C1[x] = L.opt[x]; }); }   // 👥 short lists that vWork keeps in its page go to the BI app as well
    if (E.dirty && onR()) try { await resetAll(E); } catch (e) { } await back1(E);
  }
  function invSave(E) {
    try { var o = JSON.stringify({ id: E.id, list: E.list, RR: E.RR, co0: E.co0, born: E.born, nB: E.B.length + (E.b0 || 0), SP: E.SP || null, twice: E.twice, L: E.fr ? { F: {}, opt: {}, src: {}, cols: [] } : E.L, t1: E.t1, fix: E.fix, unk: E.unk, nq: E.nq || 0, by: E.by || 0, retry: E.retry || 0, prog: E.prog || null, restarts: E.restarts, rs0: E.rs0 || 0, fr: E.fr ? 1 : 0, chS: E.chS || "", vOk: E.vOk || null, noF: E.noF || 0, noQ: E.noQ || 0, aft: E.aft || null }); if (E.ch) { E.sv = o; E.svn = (E.svn || 0) + 1; } else sessionStorage.setItem("__biinv", o); } catch (e) { }
  }
  function b64(u) { var s = "", i; for (i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); }
  function line1(E, i) { var b = E.B[i]; return JSON.stringify({ i: b.i + (E.b0 || 0), co: b.co, n: b.n, z: b.z, b: b.u ? b64(b.u) : "" }); }
  // packed blocks go to the BI app while the reading goes on: as many as are ready, up to about 12 MB at a time
  function partOut(E, job) {
    if (E.fr) return job.stream && E.pq.length ? { s: "part", id: E.id, pct: Math.round(E.pct || 5), msg: E.pq.shift() } : null;   // rows from the window inside: handed on as they are
    if (!job.stream || !E.out.length) return null; var L = [], sz = 0; while (E.out.length && (!L.length || sz + E.B[E.out[0]].z < 9e6)) { var i = E.out.shift(); L.push(line1(E, i)); (E.oix = E.oix || []).push(i); sz += E.B[i].z; E.kept = (E.kept || 0) + E.B[i].z; if (E.kept > 16e7) E.B[i].u = null; } return { s: "part", id: E.id, pct: Math.round(E.pct || 5), msg: "{\"say\":" + JSON.stringify((E.last || {}).msg || "") + ",\"L\":[" + L.join(",") + "]}" };
  }
  function chPart(E) {   // inside: a part is kept until the page outside says that it has it
    if (E.hold) return E.hold; E.oix = []; var S = partOut(E, { stream: 1 }); if (S) { S.pn = E.pn = (E.pn || 0) + 1; E.hold = S; E.hix = E.oix; } return S;
  }
  function frEnd(E, r) {   // outside: the result of the reader inside
    frSmall(E);
    if (!E.job.stream && E.pq.length) { var PQ = E.pq; E.pq = []; r.parts = PQ.length; W.__biLogPart = function (k) { return PQ[k] || ""; }; } r.ms = Date.now() - (E.t1 || E.born); E.fin = W.__biInvDone = r; try { sessionStorage.removeItem("__biinv"); } catch (e) { } return r;
  }
  function stopT(E) { var n = E.B.reduce(function (s, b) { return s + b.n; }, 0); return "Stopped" + (n ? ". " + nf(n) + " rows were read until then" : ""); }
  function invFin(E, s, msg) {
    if (E.fin) return E.fin; try { E.endEng && E.endEng(); } catch (e) { } smaller(E); frSmall(E); var L = E.L, SP = E.SP, n = 0, T = 0, sh = 0, per, cols = (SP ? SP.cols : L.cols || []).map(function (c) { return { h: c[0], f: c[1], x: c[5] ? 1 : 0 }; }), ln, nCo = 0;
    if (SP) (L.cols || []).forEach(function (c, i) { if (!cols[i] || cols[i].x) return; if (c[1] && !SP.cols[i][1]) { var h = SP.cols.findIndex(function (x) { return x[5] && x[1] === c[1]; }); if (h >= 0) { cols[i].al = h; cols[i].f = c[1]; if (c[3]) E.fix[h] = Object.assign(E.fix[h] || {}, c[3]); } } if (c[3] && E.unk[i]) Object.keys(E.unk[i]).forEach(function (r) { if (c[3][r] != null) (E.fix[i] = E.fix[i] || {})[r] = c[3][r]; }); });
    per = E.RR.map(function (R) { if (!R.n && R.b.length && !R.rs) { var C0 = countIt(E, R.b); R.n = C0.n; if (!R.err && s !== "done") R.short = Math.max(0, R.T - C0.n); E.twice = E.twice.concat(C0.twice); } n += R.n || 0; T += Math.max(0, R.goal != null ? R.goal : R.T); sh += R.short || 0; if (!R.err) nCo++; return { co: R.co, T: R.goal != null ? R.goal : R.T, n: R.n || 0, short: R.short || 0, rest: R.rest || 0, cut: R.cut || 0, err: R.err || "", how: R.how || "", ms: R.ms, z: R.z || 0, parts: R.parts || 1, odd: R.odd || null, slow: R.slow || 0, asked: R.asked || 0, re: R.re || 0, b: (R.b0 || []).concat(R.b.map(function (i) { return i + (R.rs ? 0 : E.b0 || 0); })) }; });
    ln = E.noKeep ? null : { v: 1, tp: L.tp, o0: L.o0, o1: L.o1 || null, g: L.g, sc: L.sc, lp: L.lp, tt: L.tt, ct: L.ct || null, im: L.im, im2: L.im2, z: L.z || 0, win: L.win, winT: L.winT || 0, cp: L.cp || null, cu: L.cu || null, cl: L.cl || null, cmax: L.cmax || 0, cols: L.cols || [], F: L.F, opt: L.opt, src: L.src, demo0: L.demo0, seekF: L.seekF || 0, sw: E.sw && !E.swBad ? E.sw : null, pg: location.origin, at: Date.now() }; if (ln && L.cp && ln.lp && ln.lp[0] === "x") ln = null; if (ln && (!ln.tp || (ln.cols[0] && /^c\d+$/.test(ln.cols[0][1])))) ln = null;
    var secs = (Date.now() - (E.t1 || E.born)) / 1000; if (s === "done" && !msg) msg = E.job.op === "opts" ? "✓ vWork's lists are here" : E.job.op === "cos" ? "✓ " + (E.CO || []).length + " state companies" : "✓ " + nf(n) + " rows" + (E.RR.length > 1 ? " of " + nCo + " state companies" : E.RR[0] ? " of " + E.RR[0].co : "") + (sh ? " (" + nf(sh) + " less than vWork's total)" : "") + " · " + cols.filter(function (c) { return !c.x; }).length + " columns · " + (secs < 90 ? secs.toFixed(1) + " s" : Math.floor(secs / 60) + " min " + Math.round(secs % 60) + " s");
    E.fin = { s: s, mode: "inv", op: E.job.op || "run", id: E.id, msg: msg, rv: "28.12", n: n, res: { cols: cols, nv: SP ? SP.nv : cols.length, key: SP ? SP.key : -1, per: per, twice: E.twice.map(function (x) { return [x[0] + (E.b0 || 0), x[1]]; }).slice(0, 200000), fix: E.fix, al: 0, cos: coList(E), stay: E.stay || "", co0: E.co0 || "", lists: E.lists, base: E.base || null, nB: E.B.length + (E.b0 || 0), by: E.by || 0, nq: E.nq || 0, retry: E.retry || 0, f: E.job.f || {}, aft: E.aft || null }, learn: ln, ms: Math.round(secs * 1000), log: E.logs };
    if (!E.job.stream && E.B.length) { var M = Math.ceil(E.B.length / 190), PL = []; for (var i = 0; i < E.B.length; i += M) PL.push([i, Math.min(E.B.length, i + M)]); E.fin.parts = PL.length; W.__biLogPart = function (k) { var r = PL[k], A = [], q; if (!r) return ""; for (q = r[0]; q < r[1]; q++) A.push(line1(E, q)); return "{\"L\":[" + A.join(",") + "]}"; }; } W.__biInvDone = E.fin; try { sessionStorage.removeItem("__biinv"); } catch (e) { } return E.fin;
  }
  // nothing hangs for ever: when neither the words nor the work move on for minutes, the run ends, with the rows that were read until then and the place where it stood
  function moves(E) {
    var L = E.last || {}, s = [Math.round(E.pct || 0), L.msg, E.nq, E.by, E.out.length, (E.pq || []).length, E.ci, (E.par || {}).seq, E.svn, E.frMv, E.tapN].join("|"), t = Date.now(), dt = Math.min(2500, t - (E.wdL || t)); E.wdL = t;   // only the time in which somebody asked counts: a sleeping phone is no standstill
    if (s !== E.wdS || E.login || L.s === "you" || E.want) { if (s !== E.wdS) E.mv = (E.mv || 0) + 1; E.wdS = s; E.wdA = 0; return true; } E.wdA = (E.wdA || 0) + dt; return E.wdA < (E.ch ? 200000 : 240000);
  }
  W.__biInvRun = function (job) {
    try {
      useRep(job.rep); slWake(); var E = W.__biInvE, D1 = W.__biInvDone, S, ok1, lp; if (job.op === "keep") {
        if (E && E.id === job.of && E.fr) { if (E.kp !== job.id) { E.kp = job.id; E.kpL = (job.L || []).filter(function (i) { return E.LN && E.LN[i]; }); E.kpN = E.kpL.length; } var kl = [], kz = 0; while (E.kpL.length && (!kl.length || kz < 9e6)) { var kx = E.LN[E.kpL.shift()]; kl.push(JSON.stringify(kx)); kz += (kx.b || "").length; } return out(kl.length ? { s: "part", id: E.id, pct: 95, msg: "{\"say\":\"\",\"L\":[" + kl.join(",") + "]}" } : { s: "done", mode: "inv", op: "keep", id: job.id, n: E.kpN, msg: "✓" }); }
        if (!E || !E.B || E.id !== job.of) return out({ s: "err", msg: "The rows are no longer kept in vWork's window" }); if (!E.kp || E.kp !== job.id) { E.kp = job.id; E.out = (job.L || []).map(function (i) { return i - (E.b0 || 0); }).filter(function (i) { return E.B[i] && E.B[i].u; }); E.kpN = E.out.length; } S = partOut(E, { stream: 1 }); return out(S || { s: "done", mode: "inv", op: "keep", id: job.id, n: E.kpN, msg: "✓" }); }
      if (job.child && E && E.id === job.id && job.par) {   // inside: what the page outside has got, and which company it shows
        lp = E.par = job.par; if (E.hold && lp.pn >= E.hold.pn) { (E.hix || []).forEach(function (i) { E.B[i].u = null; }); E.hold = null; } if (E.sv && lp.sv >= E.svn) E.sv = ""; if (lp.tapped > (W.__biTapped || 0)) W.__biTapped = lp.tapped;
      }
      if (D1 && D1.id === job.id) return out((E && E.id === job.id && (E.ch ? chPart(E) : partOut(E, job))) || D1); W.__biImsOn = 1; imsHooks();
      if (!E || E.id !== job.id) {
        if (job.child && !job.cos) return out({ s: "need" }); ok1 = job.learn && job.learn.v === 1 && job.learn.tp && (job.learn.pg || job.learn.tp.o) === location.origin;
        var ln = ok1 ? clone(job.learn) : {}; ln.F = ln.F || {}; ln.opt = ln.opt || {}; ln.src = ln.src || {}; ln.cols = ln.cols || []; if (!ln.cols.length && job.cols0) ln.cols = [];
        E = { id: job.id, job: job, f: job.f || {}, L: ln, cos: (job.known || []).slice(), tpl: {}, sw: (ok1 || !job.child ? (job.learn || {}).sw : null) || job.sw || null, logs: [], born: Date.now(), lists: {}, B: [], KY: [], FC: [], RG: [], out: [], RR: [], unk: {}, fix: {}, twice: [], drop: {}, own: {}, raw: {}, bad: {}, ren: null, restarts: 0, co0: "", pq: [] };
        if (job.child) { E.ch = 1; E.par = job.par || {}; E.list = job.cos; E.t1 = job.t1; if (job.CL) E.CL = job.CL; E.full = 1; if (Date.now() - (E.par.at || 0) < 8000) E.swT = E.par.at; S = job.S ? pj(job.S) : null; } else { if (!ok1 && !job.rep && job.learn && job.learn.tp) E.frT = 1; try { S = JSON.parse(sessionStorage.getItem("__biinv") || "null"); } catch (e) { S = null; } }
        if (S && S.id === job.id) { ["list", "RR", "co0", "born", "SP", "twice", "L", "t1", "fix", "unk", "nq", "by", "retry", "prog", "chS", "vOk", "noF", "noQ"].forEach(function (k) { if (S[k] != null) E[k] = S[k]; }); if (S.fr) E.fr = 1; if (S.aft) { E.aft = S.aft; E.f = Object.assign({}, E.f); Object.keys(S.aft).forEach(function (k) { delete E.f[k]; }); } E.b0 = S.nB || 0; E.RR.forEach(function (R) { R.rs = 1; }); E.restarts = E.RR.length > (S.rs0 || 0) ? 1 : (S.restarts || 0) + 1; if (E.twice.length) E.twice = E.twice.map(function (x) { return [x[0] - E.b0, x[1]]; }); }
        E.log = function (m) { E.logs = E.logs.concat(String(m)).slice(-30); }; E.say = function (m) { E.last = { s: "run", pct: Math.round(E.pct || 5), msg: m }; }; E.step = function (p, m) { E.pct = p; E.say(m); }; W.__biInvE = W.__biImsE = E; E.rs0 = E.RR.length; E.step(E.ch ? 6 : 2, E.ch ? "String Query is open…" : "Opening vWork…");
      }
      W.__biImsE = E; if (job.tapOk) E.tapOk = 1; if (job.stop && !E.stp) E.stop = E.stp = 1; var lg = loginPage(job); if (lg) { if (E.stop) return out(invFin(E, "stopped", "Stopped")); E.login = 1; return out(E.ch ? { s: "login", cap: lg.cap } : lg); } E.login = 0;
      if (!E.on) { E.on = 1; if (!E.t1) E.t1 = Date.now(); invSave(E); if (E.restarts > 25) return out(invFin(E, "err", "vWork reloads again and again")); invMain(E).then(function () { invFin(E, "done", ""); }, function (e) { if (e === "stop") { E.stop = 0; back1(E).then(function () { invFin(E, "stopped", stopT(E)); }, function () { invFin(E, "stopped", stopT(E)); }); return; } var m = String(e && e.message || e || "Something went wrong").slice(0, 260); E.stop = 0; back1(E).then(function () { invFin(E, "err", m); }, function () { invFin(E, "err", m); }); }); }
      if (!E.fin && !moves(E)) { var hm = String((E.last || {}).msg || ""); E.log("stood still at: " + hm.slice(0, 90)); E.stop = 1; invFin(E, "err", "vWork didn't go on for some minutes at “" + hm.replace(/…$/, "") + "”. Please start again"); }
      if (E.ch) { S = chPart(E); if (S) return out(S); S = Object.assign({}, W.__biInvDone && W.__biInvDone.id === E.id ? W.__biInvDone : E.last); if (E.sv && !E.out.length) { S.sv = E.sv; S.svn = E.svn; } if (E.want && lp && E.want.n !== lp.seq) S.want = E.want; if (E.tap) S.tap = E.tap; if (E.big) S.big = 1; S.mv = E.mv || 0; return out(S); }
      S = partOut(E, job); return out(S || (W.__biInvDone && W.__biInvDone.id === E.id ? W.__biInvDone : E.tap ? Object.assign({}, E.last, { tap: E.tap }) : E.last));
    } catch (e) { return out({ s: "run", pct: 4, msg: "…" + String(e && e.message || e).slice(0, 90) }); }
  };
