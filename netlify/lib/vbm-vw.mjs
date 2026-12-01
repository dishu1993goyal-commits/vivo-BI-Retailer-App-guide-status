// VBM Dashboard from raw vWork exports (shared: the server imports this file; tools/pages/build.py turns it into
// /vbmvw.js for the app, the web portal and the offline HTML dashboard, so all of them work out every number the same way).
//
// Paste / upload the vWork exports exactly as downloaded — the sheets are recognised by their columns:
//   Homepage>Store (Store info) · Store>Store relationship · Retailer (+ Human business relationship) · Personnel>Personnel
//   Management (Personnel info + Store relationship) · Report>Purchase-sale-stock details>Sale (Sales report) · …>Inventory ·
//   Customer>Customer Visit (visit detail export) · Store operator · Shop management staff · optional V-Shield sales and targets.
// readVw() reads them (sales are added up while reading, so big files stay small), buildVw() makes for every state company
// and month: the Store base, the VBM (manpower) base, the State summary row and the exception lists (dual mapping, unmapped
// stores, excluded stores …) — the same steps the MIS team does by hand today.

export const STATE_CO = [   // code, category, name — the 24 state companies of the VBM dashboard
  ["APTS", "A", "Andhra Pradesh & Telangana"], ["DL", "A", "Delhi"], ["GJ", "A", "Gujarat"], ["KA", "A", "Karnataka"], ["Mum", "A", "Mumbai"], ["Pun", "A", "Pune"], ["TN", "A", "Tamil Nadu"], ["KL", "A", "Kerala"],
  ["BH", "B", "Bihar"], ["HR", "B", "Haryana"], ["MP", "B", "Madhya Pradesh"], ["PB", "B", "Punjab"], ["RJ", "B", "Rajasthan"], ["UP", "B", "Uttar Pradesh"], ["WB", "B", "West Bengal"],
  ["ABD", "C", "Aurangabad"], ["CG", "C", "Chhattisgarh"], ["HP", "C", "Himachal Pradesh"], ["JH", "C", "Jharkhand"], ["JK", "C", "Jammu & Kashmir"], ["NE", "C", "North East"], ["NGP", "C", "Nagpur"], ["OD", "C", "Odisha"], ["UK", "C", "Uttarakhand"]];
export const DEFAULT_VCFG = {
  stateMap: [   // text in First-level organisation / State / Level I area → state company (first match wins)
    ["\\(mh\\)\\s*pune|\\bpune\\b", "Pun"], ["nagpur|vidarbha|\\(mh\\)\\s*ngp", "NGP"], ["aurangabad|marathwada|\\(mh\\)\\s*abd", "ABD"], ["mumbai|\\(mh\\)\\s*mum|\\bgoa\\b|maharashtra", "Mum"],
    ["telangana|telengana|andhra|\\bap\\s*ts\\b|\\bapts\\b", "APTS"], ["delhi|\\bncr\\b", "DL"], ["gujarat", "GJ"], ["karnataka|bengaluru|bangalore", "KA"], ["tamil|chennai|puducherry|pondicherry", "TN"], ["kerala", "KL"],
    ["bihar", "BH"], ["haryana", "HR"], ["madhya|\\bmp\\b", "MP"], ["punjab|chandigarh", "PB"], ["rajasthan", "RJ"], ["uttar pradesh|\\bup\\b|lucknow", "UP"], ["west bengal|kolkata|\\bwb\\b", "WB"],
    ["chh?att?isgarh", "CG"], ["himachal", "HP"], ["jharkhand", "JH"], ["jammu|kashmir", "JK"], ["assam|meghalaya|tripura|manipur|mizoram|nagaland|arunachal|sikkim|north\\s*east", "NE"], ["odisha|orissa", "OD"], ["uttarakhand|uttaranchal", "UK"]],
  cats: Object.fromEntries(STATE_CO.map((s) => [s[0], s[1]])),
  exclTypes: "b2b|after.?sales?|maintenance|operator|service\\s*cent|^others?$|virtual",   // store types left out of WOD and sales (requirement 2, 3, 6)
  chGT: "general\\s*trade|^gt$", chNMT: "^nka$|national\\s*key", chRMT: "^lka$|^rka$|eka|local\\s*key|regional\\s*key", chEXC: "experience|franchise|exclusive|brand\\s*(retail\\s*)?store",
  statId: "background",   // Sales: count rows whose Statistics identification matches (Background); "" = all rows
  demo: true,             // leave out demo sets (Machine type = Demo phone / Warehouse type = Demo) — requirement 4
  validVisit: true,       // count only visits with Valid visit? = Yes
  visitBy: "vbm",         // count visits made by VBMs ("vbm") or by anyone ("all")
  dualRule: "source",     // two VBMs on one store: keep the "Store bound" one, then the one who visited most ("source"), or the most visits ("visits")
  hbr: false,             // store with no VBM in Store relationship: take the retailer's VBM (Human business relationship)? Off = list it as unmapped
  redPct: 4.5             // attrition red line = average headcount × red % (rounded up); green line = red line − 1
};
export function vcfgOf(c) {
  const o = JSON.parse(JSON.stringify(DEFAULT_VCFG)); c = c || {};
  if (Array.isArray(c.stateMap) && c.stateMap.length) o.stateMap = c.stateMap.filter((r) => Array.isArray(r) && r[0] && r[1]).slice(0, 80);
  if (c.cats && typeof c.cats === "object") Object.keys(c.cats).forEach((k) => { if (/^[ABC]$/.test(c.cats[k])) o.cats[k] = c.cats[k]; });
  ["exclTypes", "chGT", "chNMT", "chRMT", "chEXC"].forEach((k) => { if (typeof c[k] === "string" && c[k].trim()) { try { new RegExp(c[k], "i"); o[k] = c[k].slice(0, 300); } catch (e) { /* keep default */ } } });
  if (typeof c.statId === "string") o.statId = c.statId.slice(0, 40);
  ["demo", "validVisit", "hbr"].forEach((k) => { if (typeof c[k] === "boolean") o[k] = c[k]; });
  if (c.visitBy === "all" || c.visitBy === "vbm") o.visitBy = c.visitBy;
  if (c.dualRule === "visits" || c.dualRule === "source") o.dualRule = c.dualRule;
  if (+c.redPct > 0 && +c.redPct < 50) o.redPct = +c.redPct;
  return o;
}

// ---------------- reading the vWork sheets ----------------
const nk = (s) => String(s == null ? "" : s).toLowerCase().replace(/[^a-z0-9]/g, "");
const sv = (v, n) => String(v == null ? "" : v).replace(/[\s ]+/g, " ").trim().slice(0, n || 80);
const ck = (v) => sv(v, 40).toUpperCase().replace(/\s+/g, "");
const nv = (v) => { if (typeof v === "number") return isFinite(v) ? v : 0; const x = Number(String(v == null ? "" : v).replace(/[₹,\s]/g, "")); return isFinite(x) ? x : 0; };
const p2 = (n) => ("0" + n).slice(-2);
export function day(v) {
  if (v == null || v === "") return "";
  if (Object.prototype.toString.call(v) === "[object Date]") return isNaN(v) ? "" : new Date(v.getTime() + 19800000).toISOString().slice(0, 10);
  if (typeof v === "number") return v > 20000 && v < 80000 ? new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 864e5).toISOString().slice(0, 10) : "";
  const s = String(v).trim(); let m;
  if ((m = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/.exec(s))) return m[1] + "-" + p2(m[2]) + "-" + p2(m[3]);
  if ((m = /^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})/.exec(s))) return m[3] + "-" + p2(m[2]) + "-" + p2(m[1]);
  if ((m = /^(\d{4})[-\/.](\d{1,2})$/.exec(s))) return m[1] + "-" + p2(m[2]) + "-01";
  return "";
}
const KINDS = {   // kind: [required columns (normalised header names), …]
  sales: [["quantity", "storecode", "salesdate"], ["quantity", "storecode", "salesdatemonth"]],
  inv: [["inventorytype", "quantity"]],
  visit: [["visitorjobno", "storecode"]],
  store: [["storecode", "storetype", "operationstatus"]],
  emp: [["employeeid", "firstdateonboard"]],
  emprel: [["employeeid", "storecode", "firstlevelorganisation"]],
  rel: [["storecode", "employeeid", "subpost"]],
  shop: [["storecode", "employeejobno", "subpost"]],
  ret: [["retailercode", "whethertosuspendbusiness"], ["retailercode", "retailername", "channeltype"]],
  hbr: [["retailercode", "employeeid", "position"]],
  oper: [["storecode", "operators"]],
  vs: [["storecode", "plantype"]],
  tgt: [["storecode", "devicetargetvolume"], ["storecode", "storedevicetargetvolume"]],
  ovr: [["storecode", "finalvbmid"]]
};
const ORDER = ["sales", "inv", "visit", "store", "emp", "emprel", "shop", "rel", "ret", "hbr", "oper", "vs", "tgt", "ovr"];
function kindOf(H) { const S = new Set(H); for (const k of ORDER) if (KINDS[k].some((req) => req.every((x) => S.has(x)))) return k; return ""; }
export const KIND_NAME = { sales: "Sales report (Purchase-sale-stock › Sale)", inv: "Inventory report", visit: "Customer visit detail", store: "Store (Homepage › Store)", emp: "Personnel info (employee master)", emprel: "Employee store relationship", rel: "Store relationship", shop: "Shop management staff", ret: "Retailer master", hbr: "Retailer human business relationship", oper: "Store operator", vs: "V-Shield sales (template)", tgt: "Store targets (template)", ovr: "VBM mapping fix (template)", "": "not recognised" };
const rowsOf = (sh) => (Array.isArray(sh.rows) ? { n: sh.rows.length, get: (i) => sh.rows[i] || [] } : { n: sh.n || 0, get: sh.get });

// Incremental reader: vwReader(cfg) → { sheet(name) → { row(array) }, done() → raw }. Rows are fed one by one (the streaming
// Excel reader sends them straight from the file), so even very big vWork exports never sit in memory.
// readVw(sheets) is the same for sheets already in memory: [{ name, rows: [[…]] } or { name, n, get(i) }].
export function readVw(sheets, cfgIn) {
  const rd = vwReader(cfgIn);
  for (const sh of sheets || []) { const R = rowsOf(sh), w = rd.sheet(sh.name); for (let i = 0; i < R.n; i++) w.row(R.get(i) || []); w.end(); }
  return rd.done();
}
export function vwReader(cfgIn) {
  const cfg = vcfgOf(cfgIn), demoRe = /demo/i, statRe = cfg.statId ? new RegExp(cfg.statId, "i") : null;
  const raw = { store: new Map(), rel: [], ret: new Map(), hbr: [], emp: new Map(), visit: [], inv: new Map(), invDate: "", oper: new Set(), vs: [], tgt: [], ovr: new Map(),
    sales: new Map(), salesInfo: new Map(), found: [], skipped: { demo: 0, stat: 0, noStore: 0 }, months: new Set() };
  function handler(kind, H) {
    const col = (...names) => { for (const n of names) { const i = H.indexOf(n); if (i >= 0) return i; } for (const n of names) { const i = H.findIndex((h) => h && h.indexOf(n) === 0); if (i >= 0) return i; } return -1; };
    const g = (row, i) => (i >= 0 ? row[i] : "");
    const st = { n: 0 };
    if (kind === "sales") {
      const c = { q: col("quantity"), sc: col("storecode"), sn: col("storename"), rc: col("retailercode"), l1: col("leveliarea"), st: col("storetype"), cat: col("category"), br: col("brand"), ser: col("productseries"),
        mod: col("modelversion", "productmodelspu", "productsku"), mt: col("machinetype"), wt: col("warehousetype"), dt: col("salesdate"), mo: col("salesdatemonth"), sid: col("statisticsidentification"), amt: col("salesamount"), rgp: col("retailguideprice"), vba: col("storevbacode") };
            st.fn = (row) => { const q = nv(g(row, c.q)); const sc = ck(g(row, c.sc)); if (!q) return;
        if (!sc) { raw.skipped.noStore += q; return; }
        if (cfg.demo && (demoRe.test(g(row, c.mt)) || demoRe.test(g(row, c.wt)))) { raw.skipped.demo += q; return; }
        if (statRe && c.sid >= 0 && g(row, c.sid) !== "" && !statRe.test(g(row, c.sid))) { raw.skipped.stat += q; return; }
        const mo = (String(g(row, c.mo) || "").match(/^\d{4}-\d{2}/) || [day(g(row, c.dt)).slice(0, 7)])[0]; if (!mo) return;
        raw.months.add(mo);
        const key = mo + "|" + sc; let a = raw.sales.get(key);
        if (!a) { a = { u: 0, v: 0, ser: {}, mod: {}, buds: 0, watch: 0, iot: 0 }; raw.sales.set(key, a); }
        const cat = String(g(row, c.cat) || ""), amt = nv(g(row, c.amt)) || nv(g(row, c.rgp)) * q;
        if (/mobile|phone/i.test(cat) || !cat) {
          a.u += q; a.v += amt;
          const se = serOf(g(row, c.ser), g(row, c.br), g(row, c.mod)); a.ser[se] = (a.ser[se] || 0) + q;
          const md = sv(g(row, c.mod), 60); if (md) a.mod[md] = (a.mod[md] || 0) + q;
        } else { a.iot += q; if (/watch|wear/i.test(cat + " " + g(row, c.mod))) a.watch += q; else if (/bud|tws|audio|ear/i.test(cat + " " + g(row, c.mod))) a.buds += q; }
        if (!raw.salesInfo.has(sc)) raw.salesInfo.set(sc, { n: sv(g(row, c.sn), 80), rc: ck(g(row, c.rc)), l1: sv(g(row, c.l1), 60), st: sv(g(row, c.st), 40) });
        st.n++;
      };
    }
    if (kind === "inv") {
      const c = { q: col("quantity"), sc: col("storecode"), cat: col("category"), it: col("inventorytype"), d: col("inventorydate"), h: col("inventoryhierarchy") };
            st.fn = (row) => { const sc = ck(g(row, c.sc)), q = nv(g(row, c.q)); if (!sc || !q) return; if (c.cat >= 0 && g(row, c.cat) && !/mobile|phone/i.test(g(row, c.cat))) return;
        raw.inv.set(sc, (raw.inv.get(sc) || 0) + q); const d = day(g(row, c.d)); if (d > raw.invDate) raw.invDate = d; st.n++; };
    }
    if (kind === "visit") {
      const c = { sc: col("storecode"), vj: col("visitorjobno"), vn: col("visitor"), sub: col("subpost"), post: col("standardposttitle"), mk: col("systemfunctionmarker"), ok: col("validvisit"), dur: col("visitdurationmin"), ci: col("checkintime"), pv: col("plannedvisits"), st: col("state"), sa: col("stateagent") };
            st.fn = (row) => { const sc = ck(g(row, c.sc)), vj = ck(g(row, c.vj)); if (!sc || !vj || sc === "STORECODE") return;
        const d = day(g(row, c.ci)) || day(g(row, c.pv)); if (!d) return;
        raw.visit.push({ sc, vj, vn: sv(g(row, c.vn), 60), vbm: /vbm|team\s*leader/i.test(g(row, c.post) + " " + g(row, c.mk) + " " + g(row, c.sub)), ok: !/^\s*no\s*$/i.test(String(g(row, c.ok) || "")), dur: nv(g(row, c.dur)), mo: d.slice(0, 7), sa: sv(g(row, c.sa), 60) || sv(g(row, c.st), 40) }); st.n++; };
    }
    if (kind === "store") {
      const c = { sc: col("storecode"), ss: col("storestatus"), sn: col("storename"), ag: col("agent"), rt: col("retailer"), rc: col("retailercode"), st: col("state"), z: col("zone"), ty: col("storetype"), op: col("operationstatus"), pa: col("storepersonnelattribute"), dis: col("disablingtime"), bsd: col("businessstartdate"), oa: col("operatorattribute") };
            st.fn = (row) => { const sc = ck(g(row, c.sc)); if (!sc) return;
        raw.store.set(sc, { sc, ss: sv(g(row, c.ss), 20), sn: sv(g(row, c.sn), 80), ag: sv(g(row, c.ag), 60), rt: sv(g(row, c.rt), 80), rc: ck(g(row, c.rc)), st: sv(g(row, c.st), 40), z: sv(g(row, c.z), 40), ty: sv(g(row, c.ty), 40), op: sv(g(row, c.op), 40), pa: sv(g(row, c.pa), 50), dis: day(g(row, c.dis)), bsd: day(g(row, c.bsd)), oa: sv(g(row, c.oa), 30) }); st.n++; };
    }
    if ((kind === "rel" || kind === "emprel" || kind === "shop")) {
      const c = { sc: col("storecode"), id: col("employeeid", "employeejobno"), nm: col("name"), sub: col("subpost"), mk: col("systemfunctionmarker"), post: col("standardposttitle"), src: col("relationshipsource"), fl: col("firstlevelorganisation"), ss: col("storestatus") };
            st.fn = (row) => { const sc = ck(g(row, c.sc)), id = ck(g(row, c.id)), nm = sv(g(row, c.nm), 60); if (!sc || (!id && !nm)) return;
        raw.rel.push({ sc, id: id || ("NOID:" + nm.toUpperCase()), nm, role: sv(g(row, c.sub), 40) + " " + sv(g(row, c.mk), 30) + " " + sv(g(row, c.post), 30), src: sv(g(row, c.src), 60), fl: sv(g(row, c.fl), 60), from: kind }); st.n++; };
    }
    if (kind === "ret") {
      const c = { rc: col("retailercode"), s: col("status"), nm: col("retailername"), sus: col("whethertosuspendbusiness"), ct: col("channeltype"), ch: col("channel"), cda: col("customerdefinedattributes") };
            st.fn = (row) => { const rc = ck(g(row, c.rc)); if (!rc) return; raw.ret.set(rc, { s: sv(g(row, c.s), 20), nm: sv(g(row, c.nm), 80), sus: sv(g(row, c.sus), 10), ct: sv(g(row, c.ct), 40), cda: sv(g(row, c.cda), 40) }); st.n++; };
    }
    if (kind === "hbr") {
      const c = { rc: col("retailercode"), id: col("employeeid"), nm: col("name"), pa: col("postattribute"), pos: col("position") };
            st.fn = (row) => { const rc = ck(g(row, c.rc)), id = ck(g(row, c.id)); if (!rc || !id) return; if (!/vbm/i.test(g(row, c.pa) + " " + g(row, c.pos))) return; raw.hbr.push({ rc, id, nm: sv(g(row, c.nm), 60) }); st.n++; };
    }
    if (kind === "emp") {
      const c = { id: col("employeeid"), nm: col("name"), s: col("status"), gd: col("gender"), age: col("age"), ysp: col("yearsofserviceatthepost"), ysc: col("yearsofservicewiththecompany", "yearsofservicewiththecomp"), dob: col("dateofbirth"), doj: col("firstdateonboard"),
        res: col("resignationdate"), rt: col("resignationtype"), fl: col("firstlevelorganisation"), org: col("organization"), dep: col("department"), post: col("standardposttitle"), sub: col("subpost"), mk: col("systemfunctionmarker"), eff: col("effectivedate"), sup: col("superiorjobno"), supn: col("superiorname") };
            st.fn = (row) => { const id = ck(g(row, c.id)); if (!id) return;
        raw.emp.set(id, { id, nm: sv(g(row, c.nm), 60), s: sv(g(row, c.s), 20), gd: sv(g(row, c.gd), 10), age: sv(g(row, c.age), 5), ysp: sv(g(row, c.ysp), 24), ysc: sv(g(row, c.ysc), 24), dob: day(g(row, c.dob)), doj: day(g(row, c.doj)), res: day(g(row, c.res)), rt: sv(g(row, c.rt), 40),
          fl: sv(g(row, c.fl), 60), org: sv(g(row, c.org), 60), dep: sv(g(row, c.dep), 60), post: sv(g(row, c.post), 40), sub: sv(g(row, c.sub), 40), mk: sv(g(row, c.mk), 30), eff: day(g(row, c.eff)), sup: ck(g(row, c.sup)), supn: sv(g(row, c.supn), 60) }); st.n++; };
    }
    if (kind === "oper") {
      const c = { sc: col("storecode"), op: col("operators") };       st.fn = (row) => { const sc = ck(g(row, c.sc)); if (sc && g(row, c.op)) { raw.oper.add(sc); st.n++; } };
    }
    if (kind === "vs") {
      const c = { sc: col("storecode"), pl: col("plantype"), q: col("quantity", "qty"), v: col("amount", "value", "salesamount"), d: col("date", "salesdate"), mo: col("month"), pt: col("vshieldpartnermapped", "storemappedwithvshieldpartner") };
            st.fn = (row) => { const sc = ck(g(row, c.sc)), q = nv(g(row, c.q)) || 1; if (!sc) return; const mo = (String(g(row, c.mo) || "").match(/^\d{4}-\d{2}/) || [day(g(row, c.d)).slice(0, 7)])[0] || "";
        raw.vs.push({ sc, pl: sv(g(row, c.pl), 20), q, v: nv(g(row, c.v)), mo, pt: /^y/i.test(String(g(row, c.pt) || "")) }); st.n++; };
    }
    if (kind === "tgt") {
      const c = { sc: col("storecode"), mo: col("month"), tu: col("devicetargetvolume", "storedevicetargetvolume"), tv: col("devicetargetvalue", "storedevicetargetvalue"), ts: col("vshieldtargetvolume", "storevshieldtargetvolume") };
            st.fn = (row) => { const sc = ck(g(row, c.sc)); if (!sc) return; const mo = (String(g(row, c.mo) || "").match(/^\d{4}-\d{2}/) || [day(g(row, c.mo)).slice(0, 7)])[0] || "";
        raw.tgt.push({ sc, mo, tu: nv(g(row, c.tu)), tv: nv(g(row, c.tv)), ts: nv(g(row, c.ts)) }); st.n++; };
    }
    if (kind === "ovr") {
      const c = { sc: col("storecode"), id: col("finalvbmid") };
      st.fn = (row) => { const sc = ck(g(row, c.sc)), id = ck(g(row, c.id)); if (sc && id) { raw.ovr.set(sc, id); st.n++; } };
    }
    return st;
  }
  return {
    raw,
    sheet(name) {
      const head = []; let kind = "", H = null, h = null, seen = 0;
      const feed = (row) => { if (h) { h.fn(row); return; } head.push(row); seen++;
        if (!kind) { const nh = (row || []).map(nk), k = kindOf(nh); if (k) { kind = k; H = nh; h = handler(kind, H); return; } } };
      return { row: (row) => { if (!h && seen >= 6) return false; feed(row); }, end: () => {
        if (!kind) { if (!/^(read ?me|instructions?|lists?|settings?|how)/i.test(name)) raw.found.push({ sheet: name, kind: "", rows: 0 }); return; }
        raw.found.push({ sheet: name, kind, rows: h.n }); }, get kind() { return kind; } };
    },
    done() { return raw; }
  };
}
export const SERIES = ["X", "V", "S", "Y", "T", "iQOO"];
export function serOf(series, brand, model) {
  const s = String(series || "") + " " + String(brand || ""), m = String(model || "").trim();
  if (/iqoo/i.test(s) || /^iqoo/i.test(m)) return "iQOO";
  const k = /\b([XVSYT])\s*(series|fold)?\b/i.exec(String(series || "")); if (k) return k[1].toUpperCase();
  const f = /^([XVSYT])/i.exec(m); return f ? f[1].toUpperCase() : "Other";
}

// ---------------- building the bases ----------------
const lastDay = (mo) => { const [y, m] = mo.split("-").map(Number); return mo + "-" + p2(new Date(Date.UTC(y, m, 0)).getUTCDate()); };
export function stateOf(text, cfg) { const s = String(text || "").toLowerCase(); if (!s) return ""; for (const r of cfg.stateMap) { try { if (new RegExp(r[0], "i").test(s)) return r[1]; } catch (e) { /* bad rule */ } } return ""; }
const isVBMrole = (s) => /\bvbm\b|team\s*lead/i.test(s);
const isVBArole = (s) => /\bvba\b|promoter|\bisd\b/i.test(s);
const vacant = (id, nm) => /vacant/i.test(id + " " + nm);
const bucketOf = (u) => (u > 35 ? 0 : u >= 10 ? 1 : u >= 5 ? 2 : u > 0 ? 3 : 4);
export const BKT = [">35 Unit", "10-35 Unit", "5-9 Unit", "Less than 5 Unit", "Zero Sale"];
export const CHN = { GT: "GT", NMT: "NMT (NKA)", RMT: "RMT (LKA/RKA/EKA)", EXC: "Exclusive (Experience/franchise)" };

// opt: { force: "<state code>" — put everything in this state (a state team's own upload), months: ["YYYY-MM"] (only these),
//        prevVbm: { "<state>": [VBM ids on roll at the end of the month before the first month] } (for Promoted from VBM) }
export function buildVw(raw, cfgIn, opt) {
  const cfg = vcfgOf(cfgIn); opt = opt || {}; const warn = [];
  const exRe = new RegExp(cfg.exclTypes, "i"), chRe = { GT: new RegExp(cfg.chGT, "i"), NMT: new RegExp(cfg.chNMT, "i"), RMT: new RegExp(cfg.chRMT, "i"), EXC: new RegExp(cfg.chEXC, "i") };
  const chOf = (t) => { t = String(t || "").trim(); if (!t) return ""; for (const k of ["EXC", "NMT", "RMT", "GT"]) if (chRe[k].test(t)) return k; return "OTH"; };
  const E = raw.emp, empVBM = (e) => e && (isVBMrole(e.post) || isVBMrole(e.mk) || isVBMrole(e.sub)), empVBA = (e) => e && (isVBArole(e.post) || isVBArole(e.mk) || isVBArole(e.sub));
  const empSt = (e) => (e ? stateOf(e.fl, cfg) || stateOf(e.org, cfg) || stateOf(e.dep, cfg) : "");
  // relationships → per store: VBMs (with source) and VBAs
  const relS = new Map(), getR = (sc) => { let o = relS.get(sc); if (!o) { o = { vbm: new Map(), vba: new Set(), st: "" }; relS.set(sc, o); } return o; };
  raw.rel.forEach((x) => { const e = E.get(x.id), role = x.role + " " + (e ? e.post + " " + e.sub + " " + e.mk : "");
    if (isVBMrole(role) || vacant(x.id, x.nm)) { const o = getR(x.sc), p = o.vbm.get(x.id); if (!p || /store/i.test(x.src)) o.vbm.set(x.id, { id: x.id, nm: x.nm || (e && e.nm) || x.id, src: x.src, fl: x.fl }); }
    else if (isVBArole(role)) getR(x.sc).vba.add(x.id);
    const o2 = getR(x.sc); if (!o2.st) o2.st = (e && empSt(e)) || stateOf(x.fl, cfg) || ""; });
  const hbrS = new Map(); raw.hbr.forEach((x) => { if (!hbrS.has(x.rc)) hbrS.set(x.rc, x); });
  // months to build
  let months = [...raw.months]; raw.visit.forEach((v) => months.push(v.mo)); months = [...new Set(months)].filter(Boolean).sort();
  if (Array.isArray(opt.months) && opt.months.length) months = months.filter((m) => opt.months.indexOf(m) >= 0).concat(opt.months.filter((m) => months.indexOf(m) < 0)).sort();
  if (!months.length && opt.month) months = [opt.month];
  if (!raw.store.size) warn.push("No Store sheet (Homepage › Store) — WOD counts use only stores that sold.");
  if (!E.size) warn.push("No Personnel info (employee master) — VBM headcount, attrition and joiners need it.");
  if (!raw.rel.length) warn.push("No Store relationship — stores can't be mapped to VBMs.");
  const out = {}; let prevIds = opt.prevVbm || {};
  months.forEach((mo) => {
    const s0 = mo + "-01", s1 = lastDay(mo), prevEnd = new Date(Date.parse(s0 + "T00:00:00Z") - 864e5).toISOString().slice(0, 10);
    const onAt = (e, d) => !!e.doj && e.doj <= d && (!e.res || e.res > d);
    // visits of the month per store (and per visitor)
    const vis = new Map();
    raw.visit.forEach((v) => { if (v.mo !== mo) return; if (cfg.validVisit && !v.ok) return; const e = E.get(v.vj); if (cfg.visitBy === "vbm" && !(v.vbm || empVBM(e))) return;
      let o = vis.get(v.sc); if (!o) { o = { n: 0, d: 0, by: new Map() }; vis.set(v.sc, o); } o.n++; o.d += v.dur; o.by.set(v.vj, (o.by.get(v.vj) || 0) + 1); });
    const vsM = new Map(); raw.vs.forEach((x) => { if (x.mo && x.mo !== mo) return; let o = vsM.get(x.sc); if (!o) { o = { q: 0, v: 0, pl: {}, pt: false }; vsM.set(x.sc, o); } o.q += x.q; o.v += x.v; o.pl[x.pl] = (o.pl[x.pl] || 0) + x.q; if (x.pt) o.pt = true; });
    const tgM = new Map(); raw.tgt.forEach((x) => { if (x.mo && x.mo !== mo) return; const o = tgM.get(x.sc) || { tu: 0, tv: 0, ts: 0 }; o.tu += x.tu; o.tv += x.tv; o.ts += x.ts; tgM.set(x.sc, o); });
    // store universe: Store master + stores that sold this month
    const codes = new Set(raw.store.keys()); raw.sales.forEach((a, k) => { if (k.slice(0, 7) === mo) codes.add(k.slice(8)); });
    const states = {}, G = (st) => states[st] || (states[st] = { stores: [], vbms: [], ex: { dual: [], unmapped: [], vacant: [], excluded: {}, noMaster: [], hbrFill: 0 } });
    const vbmStores = new Map();
    // stores with no VBM: use the state company most stores of the same agent (distributor) belong to, before the store's own State
    const agT = new Map();
    raw.store.forEach((m, sc) => { const rl = relS.get(sc); let st = ""; if (rl) { for (const c of rl.vbm.values()) { const e = E.get(c.id); st = (e && empSt(e)) || stateOf(c.fl, cfg); if (st) break; } if (!st) st = rl.st; }
      if (st && m.ag) { const o = agT.get(m.ag) || {}; o[st] = (o[st] || 0) + 1; agT.set(m.ag, o); } });
    const agSt = (ag) => { const o = agT.get(ag); if (!o) return ""; return Object.keys(o).sort((a, b) => o[b] - o[a])[0]; };
    codes.forEach((sc) => {
      const m = raw.store.get(sc), si = raw.salesInfo.get(sc) || {}, rt = raw.ret.get((m && m.rc) || si.rc) || null, a = raw.sales.get(mo + "|" + sc) || null, rl = relS.get(sc);
      // VBM mapping (requirement 1: one VBM per store)
      let cand = rl ? [...rl.vbm.values()] : [], vb = null, dual = cand.length > 1, how = "";
      const ov = raw.ovr.get(sc); if (ov) { vb = cand.find((c) => c.id === ov) || { id: ov, nm: (E.get(ov) || {}).nm || ov, src: "fix sheet" }; how = "fix sheet"; }
      else if (cand.length === 1) vb = cand[0];
      else if (dual) {
        const vv = vis.get(sc), visBy = (c) => (vv ? vv.by.get(c.id) || 0 : 0), live = (c) => { const e = E.get(c.id); return e && !vacant(c.id, c.nm) && (!e.res || e.res > s1) ? 1 : 0; };
        cand.sort((x, y) => live(y) - live(x) || (cfg.dualRule === "source" ? (/store\s*bound/i.test(y.src) ? 1 : 0) - (/store\s*bound/i.test(x.src) ? 1 : 0) : 0) || visBy(y) - visBy(x) || (x.id < y.id ? -1 : 1));
        vb = cand[0]; how = cfg.dualRule === "source" && /store\s*bound/i.test(vb.src) ? "store-bound relationship" : visBy(vb) ? "most visits" : "first ID";
      } else if (cfg.hbr && !cand.length && hbrS.has((m && m.rc) || si.rc)) { const h = hbrS.get((m && m.rc) || si.rc); vb = { id: h.id, nm: h.nm, src: "retailer VBM (HBR)" }; how = "hbr"; }
      const ve = vb ? E.get(vb.id) : null, vac = vb ? vacant(vb.id, vb.nm) : false;
      let st = opt.force || (ve && empSt(ve)) || (vb && stateOf(vb.fl, cfg)) || (rl && rl.st) || stateOf(si.l1, cfg) || (m && agSt(m.ag)) || (m && stateOf(m.ag, cfg)) || (m && stateOf(m.st, cfg)) || "Unknown";
      const ty = (m && m.ty) || si.st || "", ch = chOf(ty), excl = exRe.test(ty) ? ty : "", g = G(st);
      const enabled = m ? /enable/i.test(m.ss) : true, susp = (m && /suspen/i.test(m.op)) || (rt && /^y/i.test(rt.sus)) || (rt && /disable/i.test(rt.s)) || false;
      const incl = !!m && enabled && !susp && !excl && ch !== "OTH" && ch !== "";
      const vba = rl ? rl.vba.size : 0, po = vba > 0 || (!rl && m && /with\s+sales\s+promoters/i.test(m.pa));
      const u = a ? a.u : 0, vv = vis.get(sc) || { n: 0, d: 0 }, vs = vsM.get(sc), tg = tgM.get(sc);
      if (excl) { g.ex.excluded[excl] = (g.ex.excluded[excl] || 0) + 1; if (!a) return; }
      if (!m && !a) return;
      if (!m && a) g.ex.noMaster.push({ sc, n: si.n, u, v: Math.round(a.v) });
      const row = { st, sc, sn: (m && m.sn) || si.n || sc, ag: m ? m.ag : "", rc: (m && m.rc) || si.rc || "", rn: (m && m.rt) || (rt && rt.nm) || "", ty, rty: rt ? rt.ct : "", ss: m ? m.ss : "", rs: rt ? rt.s : "", rsus: rt ? rt.sus : "", op: m ? m.op : "", pa: m ? m.pa : "",
        z: m ? m.z : "", vbm: vb ? vb.id : "", vbmN: vb ? vb.nm : "", vbmSub: ve ? ve.sub : "", nv: cand.length, dual: dual ? 1 : 0, vac: vac ? 1 : 0, how, ch, incl: incl ? 1 : 0, excl, oper: raw.oper.has(sc) ? 1 : 0,
        sale: u > 0 ? 1 : 0, vsSale: vs && vs.q > 0 ? 1 : 0, mapped: vb && !vac ? 1 : 0, vf: vv.n, vd: Math.round(vv.d), vst: vv.n > 0 ? 1 : 0, inv: raw.inv.get(sc) || 0,
        u, v: a ? Math.round(a.v) : 0, ser: a ? a.ser : {}, buds: a ? a.buds : 0, watch: a ? a.watch : 0, mod: a ? a.mod : {}, bk: bucketOf(u), vba, po: po ? 1 : 0,
        vs: vs ? vs.q : 0, vsv: vs ? Math.round(vs.v) : 0, vspl: vs ? vs.pl : {}, vspt: vs && vs.pt ? 1 : 0, tu: tg ? tg.tu : 0, tv: tg ? tg.tv : 0, ts: tg ? tg.ts : 0 };
      g.stores.push(row);
      if (dual) g.ex.dual.push({ sc, sn: row.sn, ty, vbms: cand.map((c) => c.id + " · " + c.nm + (c.src ? " (" + c.src + ")" : "")).join(" | "), keep: vb.id + " · " + vb.nm, how });
      if (how === "hbr") g.ex.hbrFill++;
      if (incl && !vb) g.ex.unmapped.push({ sc, sn: row.sn, ty, z: row.z, u });
      if (incl && vac) g.ex.vacant.push({ sc, sn: row.sn, vbm: vb.id + " · " + vb.nm, u });
      if (vb && !vac) { let L = vbmStores.get(vb.id); if (!L) { L = []; vbmStores.set(vb.id, L); } L.push(row); }
    });
    // VBM (manpower) base: VBMs on roll at month end or leaving in the month, plus anyone mapped to stores
    const vbmList = new Set(); E.forEach((e, id) => { if (empVBM(e) && !vacant(id, e.nm) && (onAt(e, s1) || (e.res >= s0 && e.res <= s1))) vbmList.add(id); }); vbmStores.forEach((L, id) => vbmList.add(id));
    vbmList.forEach((id) => {
      const e = E.get(id) || { id, nm: (vbmStores.get(id) || [])[0] ? vbmStores.get(id)[0].vbmN : id }, L = (vbmStores.get(id) || []).filter((r) => r.incl), All = vbmStores.get(id) || [];
      const st = opt.force || empSt(e) || (All[0] && All[0].st) || "Unknown", sum = (f) => L.reduce((a, r) => a + (typeof f === "function" ? f(r) : r[f] || 0), 0);
      const isV = empVBM(E.get(id)), on = E.get(id) ? (isV && onAt(e, s1) ? 1 : 0) : 0;
      const mw = L.length, aw = sum((r) => (r.u > 0 ? 1 : 0)), wv = sum("vst"), ov = sum("vf"), du = sum("vd"), u = sum("u"), v = sum("v"), vs = sum("vs"), ts = sum("ts"), tu = sum("tu"), tv = sum("tv");
      G(st).vbms.push({ st, fl: e.fl || "", id, nm: e.nm || id, s: e.s || "", gd: e.gd || "", age: e.age || "", ysp: e.ysp || "", ysc: e.ysc || "", dob: e.dob || "", doj: e.doj || "", res: e.res || "", rt: e.rt || "", org: e.org || "", dep: e.dep || "", post: e.post || "", sub: e.sub || "", mk: e.mk || "",
        on, left: e.res && e.res >= s0 && e.res <= s1 ? 1 : 0, join: e.doj >= s0 && e.doj <= s1 ? 1 : 0, promIn: isV && e.eff >= s0 && e.eff <= s1 && e.doj && e.doj < s0 ? 1 : 0, notInMaster: E.get(id) ? 0 : 1, notVBM: E.get(id) && !isV ? 1 : 0,
        vba: sum("vba"), mw, aw, cov: mw ? aw / mw : 0, wv, vp: mw ? wv / mw : 0, ov, du, dpv: ov ? du / ov : 0,
        exc: sum((r) => (r.ch === "EXC" ? 1 : 0)), gt: sum((r) => (r.ch === "GT" ? 1 : 0)), rmt: sum((r) => (r.ch === "RMT" ? 1 : 0)), nmt: sum((r) => (r.ch === "NMT" ? 1 : 0)),
        vsPot: ts, vs, vsAch: ts ? vs / ts : 0, tu, tv, u, v, achU: tu ? u / tu : 0, achV: tv ? v / tv : 0, asp: u ? v / u : 0, vsAtt: u ? vs / u : 0 });
    });
    // state summary rows
    Object.keys(states).forEach((st) => {
      const g = states[st], S = g.stores, inc = S.filter((r) => r.incl), cnt = (L, f) => L.reduce((a, r) => a + (f(r) ? 1 : 0), 0), add = (L, f) => L.reduce((a, r) => a + (typeof f === "function" ? f(r) : r[f] || 0), 0);
      const sale = S.filter((r) => !r.excl), V = g.vbms, vOn = V.filter((x) => x.on), prev = (prevIds[st] || []);
      const ids = vOn.map((x) => x.id), prevSet = new Set(prev), idSet = new Set(ids);
      const promOut = prev.filter((id) => !idSet.has(id) && E.get(id) && !E.get(id).res && !empVBM(E.get(id))).length;
      const vol = add(sale, "u"), val = add(sale, "v"), poU = add(sale.filter((r) => r.po), "u");
      const bk = [0, 1, 2, 3, 4].map((b) => { const L = inc.filter((r) => r.bk === b), vis = L.filter((r) => r.vst); return { w: L.length, uv: vis.length, tv: add(vis, "vf"), du: add(vis, "vd") }; });
      const vacIds = new Set(S.filter((r) => r.vac && r.incl).map((r) => r.vbm));
      const chU = (k) => add(sale.filter((r) => r.ch === k), "u");
      g.sum = { st, cat: cfg.cats[st] || "", mo,
        vbm: vOn.length, attr: cnt(V, (x) => x.left), join: cnt(V, (x) => x.join), vacant: vacIds.size, promIn: cnt(V, (x) => x.promIn), promOut, vbmIds: ids, prevKnown: prev.length > 0 ? 1 : 0,
        vol, val, poU, npoU: vol - poU, gtU: chU("GT"), nmtU: chU("NMT"), rmtU: chU("RMT"), excU: chU("EXC"), u20: 0,
        ser: SERIES.concat(["Other"]).reduce((o, k) => { o[k] = add(sale, (r) => r.ser[k] || 0); return o; }, {}), buds: add(sale, "buds"), watch: add(sale, "watch"), inv: add(S, "inv"),
        poWod: cnt(inc, (r) => r.vba > 0 || r.po), npoWod: cnt(inc, (r) => !(r.vba > 0 || r.po)), wod: inc.length, unmapped: cnt(inc, (r) => !r.vbm), vacWod: cnt(inc, (r) => r.vac), saleWod: cnt(inc, (r) => r.u > 0),
        vsWod: cnt(inc, (r) => r.vs > 0), gtWod: cnt(inc, (r) => r.ch === "GT"), nmtWod: cnt(inc, (r) => r.ch === "NMT"), rmtWod: cnt(inc, (r) => r.ch === "RMT"), excWod: cnt(inc, (r) => r.ch === "EXC"),
        poVs: add(sale.filter((r) => r.po), "vs"), npoVs: add(sale.filter((r) => !r.po), "vs"), vs: add(sale, "vs"),
        visited: cnt(inc, (r) => r.vst), visits: add(inc, "vf"), dur: add(inc, "vd"), bk,
        tu: add(sale, "tu"), tv: add(sale, "tv"), ts: add(sale, "ts"),
        dual: g.ex.dual.length, noMaster: g.ex.noMaster.length, noMasterU: add(g.ex.noMaster, "u"), excluded: Object.values(g.ex.excluded).reduce((a, b) => a + b, 0) };
      g.ex.noMaster = g.ex.noMaster.slice(0, 500); g.ex.unmapped = g.ex.unmapped.slice(0, 2000);
    });
    out[mo] = states;
    prevIds = Object.fromEntries(Object.entries(states).map(([k, g]) => [k, g.sum.vbmIds]));
  });
  const unknown = months.reduce((a, mo) => a + ((out[mo].Unknown || { stores: [] }).stores.length), 0);
  if (unknown) warn.push(unknown + " store rows could not be put in a state company — add a rule in Settings › State mapping, or pick the state when uploading.");
  if (raw.skipped.demo) warn.push(raw.skipped.demo + " demo units left out (requirement 4).");
  if (raw.skipped.stat) warn.push(raw.skipped.stat + " units left out because Statistics identification is not “" + cfg.statId + "” (setting).");
  return { months: out, warn, invDate: raw.invDate };
}

// ---------------- indicators (State summary / Final raw data) ----------------
const div = (a, b) => (b ? a / b : 0);
// one state-month summary → every indicator (prev = the same state's summary of the month before, for growth)
export function ind(s, prev) {
  if (!s) return null; const p = prev || null, b = s.bk || [];
  const o = { st: s.st, cat: s.cat, mo: s.mo,
    VBM: s.vbm, VBM_GROWTH: p ? s.vbm - p.vbm : null, VBM_GROWTH_PCT: p && p.vbm ? s.vbm / p.vbm - 1 : null, ATTR: s.attr, ATTR_PCT: div(s.attr, s.vbm), JOIN: s.join, VACANT: s.vacant, PROM_IN: s.promIn, PROM_OUT: s.prevKnown || p ? s.promOut : null,
    VOL: s.vol, VOL_GROWTH: p ? s.vol - p.vol : null, VAL: s.val, VAL_GROWTH: p ? s.val - p.val : null, ASP: div(s.val, s.vol), ASP_GROWTH: p ? div(s.val, s.vol) - div(p.val, p.vol) : null,
    PROD_VOL: div(s.vol, s.vbm), PROD_VAL: div(s.val, s.vbm), PROD_VOL_GROWTH: p ? div(s.vol, s.vbm) - div(p.vol, p.vbm) : null, PROD_VAL_GROWTH: p ? div(s.val, s.vbm) - div(p.val, p.vbm) : null,
    PO_SHARE: div(s.poU, s.vol), NPO_SHARE: div(s.npoU, s.vol), GT_U: s.gtU, NMT_U: s.nmtU, RMT_U: s.rmtU, EXC_U: s.excU, CH_U: s.gtU + s.nmtU + s.rmtU + s.excU,
    PO_WOD: s.poWod, NPO_WOD: s.npoWod, WOD: s.wod, UNMAPPED_WOD: s.unmapped, VACANT_WOD: s.vacWod, SALE_WOD: s.saleWod, SALE_WOD_PCT: div(s.saleWod, s.wod),
    VS_WOD: s.vsWod, VS_WOD_PCT: div(s.vsWod, s.wod), GT_WOD: s.gtWod, NMT_WOD: s.nmtWod, RMT_WOD: s.rmtWod, EXC_WOD: s.excWod,
    PO_VS: s.poVs, NPO_VS: s.npoVs, VS: s.vs, VS_PROD: div(s.vs, s.vbm), VS_ATTACH: div(s.vs, s.vol),
    VISITED: s.visited, VISIT_COV: div(s.visited, s.wod), VISITS: s.visits, DUR: s.dur, DUR_PER_VISIT: div(s.dur, s.visits), VISIT_FREQ: div(s.visits, s.visited),
    BUDS: s.buds, BUDS_ATT: div(s.buds, s.vol), WATCH: s.watch, WATCH_ATT: div(s.watch, s.vol), INV: s.inv, TGT_U: s.tu, ACH_U: div(s.vol, s.tu), TGT_V: s.tv, ACH_V: div(s.val, s.tv), TGT_VS: s.ts, ACH_VS: div(s.vs, s.ts),
    DUAL: s.dual, NO_MASTER: s.noMaster };
  ["X", "V", "S", "Y", "T", "iQOO"].forEach((k) => { o["SER_" + k] = (s.ser || {})[k] || 0; });
  ["B35", "B10", "B5", "B1", "B0"].forEach((k, i) => { const x = b[i] || { w: 0, uv: 0, tv: 0, du: 0 }; o[k + "_WOD"] = x.w; o[k + "_UV"] = x.uv; o[k + "_COV"] = div(x.uv, x.w); o[k + "_TV"] = x.tv; o[k + "_FREQ"] = div(x.tv, x.uv); o[k + "_DUR"] = x.du; o[k + "_DPV"] = div(x.du, x.tv); });
  return o;
}
// add up state summaries (a category or national row)
export function sumRows(L, label, cat) {
  const o = { st: label, cat: cat || "", mo: L[0] ? L[0].mo : "", vbmIds: [], bk: [0, 1, 2, 3, 4].map(() => ({ w: 0, uv: 0, tv: 0, du: 0 })), ser: {} };
  const N = ["vbm", "attr", "join", "vacant", "promIn", "promOut", "vol", "val", "poU", "npoU", "gtU", "nmtU", "rmtU", "excU", "buds", "watch", "inv", "poWod", "npoWod", "wod", "unmapped", "vacWod", "saleWod", "vsWod", "gtWod", "nmtWod", "rmtWod", "excWod", "poVs", "npoVs", "vs", "visited", "visits", "dur", "tu", "tv", "ts", "dual", "noMaster", "noMasterU", "excluded", "prevKnown"];
  N.forEach((k) => { o[k] = L.reduce((a, x) => a + (x[k] || 0), 0); });
  L.forEach((x) => { (x.bk || []).forEach((b, i) => { ["w", "uv", "tv", "du"].forEach((k) => { o.bk[i][k] += b[k] || 0; }); }); Object.keys(x.ser || {}).forEach((k) => { o.ser[k] = (o.ser[k] || 0) + x.ser[k]; }); });
  return o;
}
// the indicator list: code, name, format, how it is worked out (State summary logic of the requirement file)
export const VIND = [
  ["VBM", "VBM Count", "n", "VBMs on roll at month end in Personnel management (Standard post title / Sub-post / System function marker = VBM or Team leader; First date on board ≤ month end; no Resignation date or after month end). Vacant IDs are not counted."],
  ["VBM_GROWTH", "VBM Count Growth", "n", "VBM Count of this month − last month (G − F)."],
  ["VBM_GROWTH_PCT", "VBM Count Growth MoM %", "%", "VBM Count this month ÷ last month − 1."],
  ["ATTR", "VBM Attrition", "n", "VBMs whose Resignation date falls in the month."],
  ["ATTR_PCT", "VBM Attrition %", "%", "VBM Attrition ÷ VBM Count of the month (I ÷ G)."],
  ["JOIN", "VBM New Joined", "n", "VBMs whose First date on board falls in the month."],
  ["VACANT", "VBM Vacant Position", "n", "Vacant IDs (employee ID or name contains “Vacant”) mapped to enabled WOD in Store relationship — every store must have one VBM; a vacant post gets a vacant ID."],
  ["PROM_IN", "Promoted as VBM", "n", "Employees whose post is VBM with Effective date in the month and First date on board before the month (moved into VBM, not new joiners)."],
  ["PROM_OUT", "Promoted from VBM to upper level", "n", "VBMs of last month who are still on duty but no longer VBM this month (needs last month's data in the tool)."],
  ["VOL", "State Sale Vol", "n", "Sum of Quantity in Purchase-sale-stock › Sale (Statistics identification = Background), mobile phones only, without demo sets and without B2B / After-sales / Operator / Service centre / Others stores."],
  ["VOL_GROWTH", "State Sale Vol MoM Growth", "n", "Sale Vol this month − last month (T − S)."],
  ["VAL", "State Sale Val", "inr", "Sum of Sales amount (Retail guide price × Quantity where Sales amount is blank) with the same rules as Sale Vol."],
  ["VAL_GROWTH", "State Sale Val MoM Growth", "inr", "Sale Val this month − last month (W − V)."],
  ["ASP", "ASP", "inr", "State Sale Val ÷ State Sale Vol."],
  ["ASP_GROWTH", "ASP MoM Growth", "inr", "ASP this month − ASP last month."],
  ["PROD_VOL", "VBM Productivity Vol", "d", "State Sale Vol ÷ VBM Count."],
  ["PROD_VOL_GROWTH", "Productivity Vol MoM Growth", "d", "VBM Productivity Vol this month − last month."],
  ["PROD_VAL", "VBM Productivity Val", "inr", "State Sale Val ÷ VBM Count."],
  ["PROD_VAL_GROWTH", "Productivity Val MoM Growth", "inr", "VBM Productivity Val this month − last month."],
  ["PO_SHARE", "VBA (PO) Sale Share %", "%", "Units of PO stores (at least one VBA in Store relationship) ÷ all units."],
  ["NPO_SHARE", "NPO Sale Share %", "%", "Units of stores without VBA ÷ all units."],
  ["GT_U", "GT Sales", "n", "Units of stores whose Store type is General Trade."],
  ["NMT_U", "NMT Sales", "n", "Units of NKA stores."],
  ["RMT_U", "RMT Sales", "n", "Units of LKA / RKA / EKA 1 / EKA 2 stores."],
  ["EXC_U", "Exclusive Sales", "n", "Units of Experience / franchise stores."],
  ["CH_U", "Overall Channel Sale", "n", "GT + NMT + RMT + Exclusive sales."],
  ["PO_WOD", "Full Time & Non Full Time VBA WOD Count", "n", "Enabled WOD (no Suspension of business, Retailer suspend status not Yes, store type GT/NKA/LKA/RKA/EKA/Experience) with at least one VBA in Store relationship."],
  ["NPO_WOD", "NPO WOD Count", "n", "Enabled WOD (same rules) with no VBA."],
  ["WOD", "Overall WOD", "n", "Enabled WOD: Store status Enabled, Operation status not Suspension of business, Retailer suspend = No, retailer enabled, store type GT / NKA / LKA / RKA / EKA 1 / EKA 2 / Experience-franchise."],
  ["UNMAPPED_WOD", "WOD with no VBM", "n", "Enabled WOD with no VBM in Store relationship (requirement 7 — create a vacant ID and map it)."],
  ["VACANT_WOD", "VBM Unmapped WOD (vacant ID)", "n", "Enabled WOD mapped to a vacant ID in Store relationship."],
  ["SALE_WOD", "Sales Active WOD", "n", "Enabled WOD with more than 0 units sold in the month."],
  ["SALE_WOD_PCT", "State WOD Extraction % (Sale Active WOD %)", "%", "Sales Active WOD ÷ Overall WOD (AL ÷ AJ)."],
  ["VS_WOD", "V-Shield Transacting WOD", "n", "Enabled WOD with V-Shield sale > 0 (V-Shield sheet)."],
  ["VS_WOD_PCT", "V-Shield Transacting WOD %", "%", "V-Shield Transacting WOD ÷ Overall WOD."],
  ["GT_WOD", "GT WOD", "n", "Enabled GT stores."], ["NMT_WOD", "NMT WOD", "n", "Enabled NKA stores."], ["RMT_WOD", "RMT WOD", "n", "Enabled LKA / RKA / EKA 1 / EKA 2 stores."], ["EXC_WOD", "Exclusive WOD", "n", "Enabled Experience / franchise stores."],
  ["PO_VS", "PO V-Shield", "n", "V-Shield units of promoter stores."], ["NPO_VS", "NPO V-Shield", "n", "V-Shield units of non-promoter stores."], ["VS", "Overall V-Shield", "n", "All V-Shield units."],
  ["VS_PROD", "VBM V-Shield Productivity", "d", "Overall V-Shield ÷ VBM Count."], ["VS_ATTACH", "V-Shield Attach %", "%", "Overall V-Shield ÷ State Sale Vol."],
  ["VISITED", "Overall WOD Visited", "n", "Enabled WOD with at least one VBM visit in the month (Customer visit, Valid visit = Yes)."],
  ["VISIT_COV", "Visit Coverage %", "%", "Overall WOD Visited ÷ Overall WOD."],
  ["VISITS", "Total Visits", "n", "Number of VBM visits to enabled WOD."], ["DUR", "Visit Duration (Mins)", "n", "Sum of Visit duration (min)."],
  ["DUR_PER_VISIT", "Average Duration per Visit", "d", "Visit Duration ÷ Total Visits."], ["VISIT_FREQ", "Visit Frequency", "d", "Total Visits ÷ Overall WOD Visited."],
  ["B35_WOD", ">35 Unit WOD", "n", "Enabled WOD that sold more than 35 units."], ["B10_WOD", "10-35 Unit WOD", "n", "Enabled WOD that sold 10 to 35 units."], ["B5_WOD", "5-9 Unit Sale WOD", "n", "Enabled WOD that sold 5 to 9 units."], ["B1_WOD", "Less than 5 Unit Sale WOD", "n", "Enabled WOD that sold 1 to 4 units."], ["B0_WOD", "Zero Sale WOD", "n", "Enabled WOD with no sale."],
  ["B35_COV", "Coverage >35 Unit WOD", "%", "Visited >35 unit WOD ÷ >35 unit WOD."], ["B10_COV", "Coverage 10-35 Unit WOD", "%", "Visited 10-35 unit WOD ÷ 10-35 unit WOD."], ["B5_COV", "Coverage 5-9 Unit WOD", "%", "Visited 5-9 unit WOD ÷ 5-9 unit WOD."], ["B1_COV", "Coverage <5 Unit WOD", "%", "Visited <5 unit WOD ÷ <5 unit WOD."], ["B0_COV", "Coverage Zero Sale WOD", "%", "Visited zero-sale WOD ÷ zero-sale WOD."],
  ["B35_FREQ", "Visit Frequency >35 Unit WOD", "d", "Visits to visited >35 unit WOD ÷ those WOD."], ["B10_FREQ", "Visit Frequency 10-35 Unit WOD", "d", "Visits ÷ visited 10-35 unit WOD."], ["B5_FREQ", "Visit Frequency 5-9 Unit WOD", "d", "Visits ÷ visited 5-9 unit WOD."], ["B1_FREQ", "Visit Frequency <5 Unit WOD", "d", "Visits ÷ visited <5 unit WOD."], ["B0_FREQ", "Visit Frequency Zero Sale WOD", "d", "Visits ÷ visited zero-sale WOD."],
  ["B35_DPV", "Per Visit Duration >35 Unit WOD", "d", "Visit minutes ÷ visits (>35 unit WOD)."], ["B10_DPV", "Per Visit Duration 10-35 Unit WOD", "d", "Visit minutes ÷ visits (10-35 unit WOD)."], ["B5_DPV", "Per Visit Duration 5-9 Unit WOD", "d", "Visit minutes ÷ visits (5-9 unit WOD)."], ["B1_DPV", "Per Visit Duration <5 Unit WOD", "d", "Visit minutes ÷ visits (<5 unit WOD)."], ["B0_DPV", "Per Visit Duration Zero Sale WOD", "d", "Visit minutes ÷ visits (zero-sale WOD)."],
  ["SER_X", "X-Series Vol", "n", "Units with Product series X."], ["SER_V", "V-Series Vol", "n", "Units with Product series V."], ["SER_S", "S-Series Vol", "n", "Units with Product series S."], ["SER_Y", "Y-Series Vol", "n", "Units with Product series Y."], ["SER_T", "T-Series Vol", "n", "Units with Product series T."], ["SER_iQOO", "iQOO Vol", "n", "Units with brand / series iQOO."],
  ["BUDS", "IOT (vivo Buds)", "n", "Units of audio / TWS / buds (Category not Mobile Phone)."], ["BUDS_ATT", "IOT (vivo Buds) Attach %", "%", "Buds ÷ device sale."], ["WATCH", "IOT (Watch)", "n", "Units of watches / wearables."], ["WATCH_ATT", "IOT (Watch) Attach %", "%", "Watches ÷ device sale."],
  ["INV", "Store Inventory", "n", "Sum of Quantity in Inventory (Inventory type = Background inventory, mobile phones)."],
  ["TGT_U", "Sell out Potential Vol", "n", "Sum of Store Device Target Volume (targets sheet)."], ["ACH_U", "Sell out Achievement Vol %", "%", "State Sale Vol ÷ Sell out Potential Vol."], ["TGT_V", "Sell out Potential Val", "inr", "Sum of Store Device Target Value."], ["ACH_V", "Sell out Achievement Val %", "%", "State Sale Val ÷ Sell out Potential Val."],
  ["TGT_VS", "V-Shield Potential", "n", "Sum of Store V-Shield Target Volume."], ["ACH_VS", "V-Shield Achievement %", "%", "Overall V-Shield ÷ V-Shield Potential."],
  ["DUAL", "Stores with multiple VBMs", "n", "Stores with more than one VBM in Store relationship (requirement 1) — one VBM is kept by the rule in Settings, all are listed in Exceptions."],
  ["NO_MASTER", "Sale stores not in Store master", "n", "Stores that sold but are not in the Store export."]];
export const VIND_MAP = Object.fromEntries(VIND.map((m) => [m[0], { id: m[0], name: m[1], fmt: m[2], how: m[3] }]));
// columns of the VBM (manpower) base and the store base, for tables and Excel exports
export const VBM_COLS = [["st", "State"], ["fl", "First-level organisation"], ["id", "Employee ID"], ["nm", "Name"], ["s", "Status"], ["gd", "Gender"], ["age", "Age"], ["ysp", "Years of service at the post"], ["ysc", "Years of service with the company"], ["dob", "Date of birth"], ["doj", "First date on board"], ["res", "Resignation date"], ["rt", "Resignation type"], ["org", "Organization"], ["dep", "Department"], ["post", "Standard post title"], ["sub", "Sub-post"], ["mk", "System function marker"],
  ["vba", "Mapped VBA"], ["mw", "VBM Mapped WOD"], ["aw", "Active WOD"], ["cov", "WOD Coverage %", "%"], ["wv", "WOD Visited"], ["vp", "Visit %", "%"], ["ov", "Overall Visits"], ["du", "Duration (Mins)"], ["dpv", "Visit Duration per Visit", "d"], ["exc", "Exclusive WOD"], ["gt", "GT WOD"], ["rmt", "LKA/RKA WOD"], ["nmt", "NKA WOD"],
  ["vsPot", "V-Shield Potential"], ["vs", "V-Shield Sale"], ["vsAch", "V-Shield Achievement %", "%"], ["tu", "Sell out Potential Vol"], ["tv", "Sell out Potential Val", "inr"], ["u", "Sell out Achievement Vol"], ["v", "Sell out Achievement Val", "inr"], ["achU", "Sell out Achievement Vol %", "%"], ["achV", "Sell out Achievement Val %", "%"], ["asp", "VBM ASP", "inr"], ["vsAtt", "V-Shield Attach", "%"],
  ["on", "On roll at month end"], ["left", "Left this month"], ["join", "Joined this month"], ["promIn", "Promoted as VBM this month"]];
export const STORE_COLS = [["st", "State"], ["sc", "Store code"], ["sn", "Store name"], ["ag", "Agent"], ["rc", "Retailer Code"], ["rn", "Retailer"], ["ty", "Store Type"], ["rty", "Retailer Type"], ["ss", "Store status"], ["rs", "Retailer Status"], ["rsus", "Retailer Suspend Status"], ["op", "Operation status"], ["pa", "Store personnel attribute"], ["z", "Zone"],
  ["vbm", "VBM V-Work ID"], ["vbmN", "VBM Name"], ["vbmSub", "State Designation (Sub-post)"], ["nv", "VBMs mapped"], ["how", "Dual mapping kept by"], ["ch", "Channel group"], ["incl", "Counted in WOD"], ["excl", "Excluded store type"], ["sale", "Sale WOD"], ["vsSale", "V-Shield Sale"], ["mapped", "VBM Mapping Status"], ["vf", "Visit Frequency"], ["vd", "Visit Duration"], ["vst", "Visit Status"], ["inv", "Store Inventory"],
  ["u", "Vol Sale"], ["v", "Value Sale", "inr"], ["ser.X", "X-Series"], ["ser.V", "V-Series"], ["ser.S", "S Series"], ["ser.Y", "Y-Series"], ["ser.T", "T-Series"], ["ser.iQOO", "IQOO"], ["buds", "IOT (vivo Buds)"], ["watch", "IOT (Watch)"], ["bkName", "Sale bucket"], ["vs", "V-Shield Sale"], ["vspt", "Store mapped with V-Shield partner"], ["tu", "Store Device Target Volume"], ["tv", "Store Device Target Value", "inr"], ["ts", "Store V-Shield Target Volume"], ["vba", "Mapped VBA Count"], ["po", "PO store"]];
// The "Summary Data" columns: the counts behind every indicator for one state-month. The Excel dashboard keeps one row per
// state-month in this order (paste rows from the app / HTML export or from its own State Summary) and works out every ratio
// from these counts, so A / B / C category and national rows are always right.
const BKK = ["b35", "b10", "b5", "b1", "b0"], BKF = [["w", "WOD"], ["uv", "Unique visited WOD"], ["tv", "Total visits"], ["du", "Visit minutes"]], BKN = [">35 Unit", "10-35 Unit", "5-9 Unit", "<5 Unit", "Zero Sale"];
export const SUMCOLS = [["vbm", "VBM Count"], ["attr", "VBM Attrition"], ["join", "VBM New Joined"], ["vacant", "VBM Vacant Position"], ["promIn", "Promoted as VBM"], ["promOut", "Promoted from VBM to upper level"],
  ["vol", "State Sale Vol"], ["val", "State Sale Val"], ["poU", "PO store sale units"], ["npoU", "NPO store sale units"], ["gtU", "GT Sales"], ["nmtU", "NMT Sales"], ["rmtU", "RMT Sales"], ["excU", "Exclusive Sales"],
  ["poWod", "Full Time & Non Full Time VBA WOD Count"], ["npoWod", "NPO WOD Count"], ["wod", "Overall WOD"], ["unmapped", "WOD with no VBM"], ["vacWod", "VBM Unmapped WOD (vacant ID)"], ["saleWod", "Sales Active WOD"], ["vsWod", "V-Shield Transacting WOD"],
  ["gtWod", "GT WOD"], ["nmtWod", "NMT WOD"], ["rmtWod", "RMT WOD"], ["excWod", "Exclusive WOD"], ["poVs", "PO V-Shield"], ["npoVs", "NPO V-Shield"], ["vs", "Overall V-Shield"],
  ["visited", "Overall WOD Visited"], ["visits", "Total Visits"], ["dur", "Visit Duration (Mins)"]]
  .concat([].concat(...BKK.map((k, i) => BKF.map((f) => [k + f[0], BKN[i] + " " + f[1]]))))
  .concat([["buds", "IOT (vivo Buds)"], ["watch", "IOT (Watch)"], ["inv", "Store Inventory"], ["tu", "Sell out Potential Vol"], ["tv", "Sell out Potential Val"], ["ts", "V-Shield Potential"], ["dual", "Stores with multiple VBMs"],
    ["serX", "X-Series Vol"], ["serV", "V-Series Vol"], ["serS", "S-Series Vol"], ["serY", "Y-Series Vol"], ["serT", "T-Series Vol"], ["seriQOO", "iQOO Vol"]]);
export function sumFlat(s) {   // state summary → { key: number } in SUMCOLS order
  const o = {}; SUMCOLS.forEach((c) => { o[c[0]] = 0; });
  Object.keys(o).forEach((k) => { if (typeof s[k] === "number") o[k] = s[k]; });
  BKK.forEach((k, i) => { const b = (s.bk || [])[i] || {}; BKF.forEach((f) => { o[k + f[0]] = b[f[0]] || 0; }); });
  ["X", "V", "S", "Y", "T", "iQOO"].forEach((k) => { o["ser" + k] = (s.ser || {})[k] || 0; });
  return o;
}
export function sumUnflat(o, st, mo, cat) {   // a Summary Data row back into a state summary (for ind())
  const s = { st, mo, cat, bk: BKK.map((k) => ({ w: +o[k + "w"] || 0, uv: +o[k + "uv"] || 0, tv: +o[k + "tv"] || 0, du: +o[k + "du"] || 0 })), ser: {} };
  SUMCOLS.forEach((c) => { if (!/^(b35|b10|b5|b1|b0)|^ser/.test(c[0])) s[c[0]] = +o[c[0]] || 0; });
  ["X", "V", "S", "Y", "T", "iQOO"].forEach((k) => { s.ser[k] = +o["ser" + k] || 0; });
  s.npoU = s.npoU || s.vol - s.poU; return s;
}
