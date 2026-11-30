// VBM dashboard engine (shared: the server imports this file; tools/pages/build.py turns it into /vbmengine.js for the
// browser, so the phone, the web portal and the server work out every indicator the same way).
//
// Data comes from vWork exports (or the import template): VBM master, VBA master, Store (WOD) master, Model master,
// Sales (sell-out), VBM targets and VBA targets. readBook() finds each sheet by its columns, build() turns them into one
// compact record per state per month, and agg() / score() / trendPoint() work out the indicators from those records.
//
// Words used: VBM = vivo team leader (manages promoters) · VBA = vivo promoter · WOD = a dealer counter (store)
//   Mapped WOD = store mapped to a VBM · Sale WOD = store that sold ≥1 unit in the month · PO / NPO = promoter / no-promoter outlet

export const SERIES = ["Y Series", "Y Series Premium", "Ve Series", "V & V Pro Series", "X Series", "X Fold", "Others"];
export const BANDS = ["Less than 20K", "20K to 30K", "30K & Above"];
export const CHANNELS = ["GT", "Exclusive", "RKA/LKA"];
export const BUCKETS = [">90% Achievers", ">80% & <90% Achievers", "<80% Achievers"];

export const DEFAULT_CFG = {
  bands: [20000, 30000],                    // price-band limits (₹ per unit): <20K · 20K–30K · ≥30K
  w5min: 5,                                 // a store counts as a "5+ unit sale WOD" when it sells at least this many units
  weights: { ach: 60, a20: 15, w5: 10, as: 5, vp: 10 },   // KPI score weights (out of 100) — as in the KPI Achievement chart
  cap: 100,                                 // a KPI's achievement is counted up to this % (100 = no extra credit above target)
  buckets: [90, 80],                        // VBM / VBA performance groups: ≥90% · 80–90% · <80%
  vpTarget: 30,                             // VBA productivity target (units per VBA per month) when the targets sheet has none
  activeRule: "sale",                       // Active VBM = on roll and team sold in the month ("sale") · or has ≥1 VBA ("vba")
  seriesRules: [                            // model name → series (used when the Model master has no series for a model)
    ["x\\s*fold", "X Fold"], ["^x\\s*\\d", "X Series"], ["^v\\s*\\d+\\s*e\\b", "Ve Series"], ["^v\\s*\\d", "V & V Pro Series"],
    ["^y\\s*[2-9]\\d\\d", "Y Series Premium"], ["^y\\s*\\d", "Y Series"], ["^t\\s*\\d", "Y Series Premium"]],
  channelRules: [["exclusive|brand ?store|vivo ?store|\\bebo\\b|\\bexc", "Exclusive"], ["rka|lka|key ?account|lfr|large ?format|modern|\\bmfr\\b|chain", "RKA/LKA"], ["gt|general|mbo|multi ?brand|retail|traditional", "GT"]]
};
export function cfgOf(c) {   // the saved settings on top of the defaults
  const o = JSON.parse(JSON.stringify(DEFAULT_CFG)); c = c || {};
  if (Array.isArray(c.bands) && c.bands.length === 2 && +c.bands[0] > 0 && +c.bands[1] > +c.bands[0]) o.bands = [+c.bands[0], +c.bands[1]];
  if (+c.w5min > 0) o.w5min = Math.round(+c.w5min);
  if (c.weights) Object.keys(o.weights).forEach((k) => { if (c.weights[k] != null && isFinite(+c.weights[k]) && +c.weights[k] >= 0) o.weights[k] = +c.weights[k]; });
  if (+c.cap >= 100 && +c.cap <= 200) o.cap = +c.cap;
  if (Array.isArray(c.buckets) && c.buckets.length === 2 && +c.buckets[0] > +c.buckets[1] && +c.buckets[1] > 0) o.buckets = [+c.buckets[0], +c.buckets[1]];
  if (+c.vpTarget > 0) o.vpTarget = +c.vpTarget;
  if (c.activeRule === "vba" || c.activeRule === "sale") o.activeRule = c.activeRule;
  if (Array.isArray(c.seriesRules) && c.seriesRules.length) o.seriesRules = c.seriesRules.filter((r) => Array.isArray(r) && r[0] && r[1]).slice(0, 40);
  return o;
}

// ---------- every indicator: id, name, how it is worked out (shown in the tool, the template and the Excel export) ----------
export const MEASURES = [
  ["VBM_COUNT", "VBM Count", "n", "VBMs on roll at month end: joined on/before the last day and no leaving date (or leaving date after month end)."],
  ["ACTIVE_VBM", "Active VBM", "n", "VBMs on roll whose team sold in the month — at least one mapped WOD with a sale. (Setting: or VBMs with at least one VBA.)"],
  ["ACTIVE_VBM_PCT", "Active VBM %", "%", "Active VBM ÷ VBM Count × 100."],
  ["ATTR", "Attrition Count", "n", "VBMs whose date of leaving falls in the month."],
  ["ATTR_PCT", "Attrition %", "%", "Attrition Count ÷ average VBM headcount × 100, where average = (VBMs on roll at month start + at month end) ÷ 2."],
  ["PROMO", "Promotion", "n", "VBMs with a promotion date in the month (Promotion Date column of the VBM master)."],
  ["JOIN", "New joiners", "n", "VBMs whose date of joining falls in the month."],
  ["VBA_COUNT", "VBA Count", "n", "VBAs (promoters) on roll at month end under the VBMs in view."],
  ["AVG_VBA", "Average VBA Count", "d", "VBA Count ÷ VBM Count (promoters per VBM)."],
  ["MAPPED_WOD", "Mapped WOD", "n", "Stores mapped to a VBM (VBM Code in the Store master; if blank, the VBM of the VBA posted at that store)."],
  ["AVG_WOD", "Average Mapped WOD", "d", "Mapped WOD ÷ VBM Count."],
  ["ACTIVE_WOD", "Active WOD", "n", "Mapped WOD that sold at least 1 unit in the month."],
  ["NS_WOD", "Non-Sale Mapped WOD", "n", "Mapped WOD with zero sale in the month = Mapped WOD − Active WOD."],
  ["NS_WOD_PCT", "Non-Sale Mapped WOD %", "%", "Non-Sale Mapped WOD ÷ Mapped WOD × 100."],
  ["WOD_ALL", "Overall WOD", "n", "All stores of the state: active stores in the Store master plus any other store that sold in the month."],
  ["WOD_SALE", "Sale WOD", "n", "Stores (mapped or not) that sold at least 1 unit in the month."],
  ["WOD_NS", "Non-Sale WOD", "n", "Overall WOD − Sale WOD."],
  ["WOD_NS_PCT", "Non-Sale WOD %", "%", "Non-Sale WOD ÷ Overall WOD × 100."],
  ["VOL", "Vol Sale", "n", "Units sold (sum of Qty in the Sales sheet). National / state: all stores of the state; VBM: the VBM's mapped stores."],
  ["VAL", "Val Sale", "inr", "Sales value in ₹ (sum of Value; if Value is blank, Qty × model price from the Model master)."],
  ["ASP", "ASP", "inr", "Average selling price = Val Sale ÷ Vol Sale."],
  ["TEAM_VOL", "VBM team Vol Sale", "n", "Units sold at stores mapped to the VBMs in view."],
  ["VBM_PROD", "VBM Productivity", "d", "VBM team Vol Sale ÷ VBM Count (units per VBM)."],
  ["VBA_PROD", "VBA Productivity", "d", "Units sold by VBAs ÷ VBA Count. Units by VBAs = Qty with a VBA Code in Sales; if Sales has no VBA codes, units of PO stores are used."],
  ["PO_SHARE", "PO Sale Share %", "%", "Units of promoter outlets (stores with a VBA working there in the month) ÷ units of all stores × 100."],
  ["NPO_SHARE", "NPO Sale Share %", "%", "100 − PO Sale Share %."],
  ["GT_WOD", "GT WOD", "n", "Mapped WOD whose channel is GT (general trade)."],
  ["GT_SHARE", "GT Sale Share %", "%", "Units of mapped GT WOD ÷ units of all mapped WOD × 100."],
  ["EXC_WOD", "Exclusive WOD", "n", "Mapped WOD whose channel is Exclusive (brand store)."],
  ["EXC_SHARE", "Exclusive Sale Share %", "%", "Units of mapped Exclusive WOD ÷ units of all mapped WOD × 100."],
  ["RKA_WOD", "RKA/LKA WOD", "n", "Mapped WOD whose channel is RKA / LKA (regional / local key accounts, large format)."],
  ["RKA_SHARE", "RKA/LKA Sale Share %", "%", "Units of mapped RKA/LKA WOD ÷ units of all mapped WOD × 100."],
  ["TGT_VOL", "VBM Monthly Target", "n", "Sum of Volume Target (VBM targets sheet) for the VBMs in view."],
  ["ACH_PCT", "Target vs Achievement %", "%", "VBM team Vol Sale ÷ VBM Monthly Target × 100 (only VBMs that have a target)."],
  ["U20", ">20K Vol Sale", "n", "Units with a unit price of ₹20,000 or more (price from the Model master, else Value ÷ Qty)."],
  ["TGT_20", ">20K Target", "n", "Sum of >20K Volume Target."],
  ["ACH20_PCT", ">20K Target Achievement %", "%", ">20K Vol Sale ÷ >20K Target × 100."],
  ["WOD5", "5+ Unit Sale WOD", "n", "Mapped WOD that sold at least 5 units in the month (setting)."],
  ["TGT_W5", "5+ Unit Sale WOD Target", "n", "Sum of the >5 Unit Sale WOD Target."],
  ["W5_PCT", "5+ Unit Sale WOD Achievement %", "%", "5+ Unit Sale WOD ÷ its target × 100."],
  ["ASSESS", "Assessment Score %", "%", "Average Assessment Score (VBM targets sheet) of the VBMs in view."],
  ["VP_TGT", "VBA Productivity Target", "d", "Average VBA Productivity Target; the setting is used where the sheet has none."],
  ["VP_PCT", "VBA Productivity Achievement %", "%", "VBA Productivity ÷ VBA Productivity Target × 100."],
  ["KPI_SCORE", "KPI Score", "d", "Weighted score out of 100: Target vs Achievement 60 + >20K 15 + 5+ unit WOD 10 + Assessment 5 + VBA Productivity 10. Each part = weight × achievement (counted up to 100%)."],
  ["ACH90", ">90% Achievers", "n", "VBMs with Target vs Achievement ≥ 90%."],
  ["ACH80", ">80% & <90% Achievers", "n", "VBMs with Target vs Achievement from 80% to under 90%."],
  ["ACH_LT80", "<80% Achievers", "n", "VBMs with Target vs Achievement under 80%."]
];
export const MEASURE = Object.fromEntries(MEASURES.map((m) => [m[0], { id: m[0], name: m[1], fmt: m[2], how: m[3] }]));

// ---------- reading the Excel sheets (any column order; vWork's own headers are understood too) ----------
const nk = (s) => String(s == null ? "" : s).toLowerCase().replace(/[^a-z0-9]/g, "");
const F = {   // field → header patterns (on the header lower-cased with only letters and digits kept)
  vbmCode: /^(vbm|tl|teamleader|teamlead|supervisor)(emp|employee)?(code|id|no)$|^vbmcode|^mappedvbm(code)?$|^vbm$/,
  vbmName: /^(vbm|tl|teamleader|teamlead|supervisor)(emp|employee)?name$/,
  vbaCode: /^(vba|promoter|isd)(emp|employee)?(code|id|no)$|^vba$/,
  vbaName: /^(vba|promoter|isd)(emp|employee)?name$/,
  empCode: /^(emp|employee|staff|user)(code|id|no)$|^code$/,
  empName: /^(emp|employee|staff|user)?name$|^fullname$/,
  desig: /^designation$|^role$|^position$|^usertype$|^employeetype$/,
  reportsTo: /^(reporting|reportsto|reportingto|rm|reportingmanager|manager)(manager)?(emp|employee)?(code|id|no)$/,
  storeCode: /^(store|retailer|dealer|outlet|shop|customer|wod|counter)(code|id|no)$/,
  storeName: /^(store|retailer|dealer|outlet|shop|customer|wod|counter)name$|^store$|^retailer$|^dealer$/,
  state: /^state(name|company)?$|^statecode$|^company$/,
  zone: /^(zone|branch|zonebranch|branchzone|area|cluster|region)(name)?$/,
  city: /^(city|town|district)(name)?$/,
  channel: /^(channel|channeltype|storetype|outlettype|retailertype|storeclass|channelclass|classification|storecategory|format|wodtype|type)$/,
  doj: /^(dateofjoining|doj|joiningdate|joindate|dateofjoin)$/,
  dol: /^(dateofleaving|dol|leavingdate|exitdate|resignationdate|lwd|lastworkingday|lastworkingdate|separationdate|relievingdate)$/,
  status: /^(status|employeestatus|empstatus|storestatus|activestatus|active)$/,
  promo: /^(promotiondate|promotedon|dateofpromotion|promotiondt)$/,
  model: /^(model|modelname|modelversion|product|productname|spu|sku|typename|modelno)$/,
  series: /^(series|modelseries|productseries|seriesname)$/,
  price: /^(price|dp|mop|mrp|dealerprice|unitprice|priceinr|priceperunit|nlc|srp)$/,
  date: /^(date|saledate|salesdate|invoicedate|billdate|billingdate|activationdate|selloutdate|transactiondate|orderdate)$/,
  month: /^(month|salemonth|salesmonth|period|yearmonth|targetmonth)$/,
  qty: /^(qty|quantity|units|unit|saleqty|salequantity|salesqty|volume|unitssold|nos|soldqty|selloutqty|vol|volsale)$/,
  value: /^(value|amount|salevalue|salesvalue|netamount|totalamount|val|valueinr|amountinr|revenue|valsale|netvalue)$/,
  tVol: /^(voltarget|volumetarget|target|targetqty|unittarget|monthlytarget|targetvolume|targetunits|vbmtarget|vbatarget|vbmmonthlytarget)$/,
  t20: /^(20k|above20k|gt20k|morethan20k|20kabove)(vol|volume)?(target|tgt)$|^(target|tgt)(20k|above20k)$/,
  tW5: /^(5|gt5|above5|morethan5)?unit(s)?(sale)?wod(target|tgt)$|^wodtarget$|^5unitsalewodtarget$/,
  tAs: /^(assessment|assessmentscore|assessmentpct|score|assessmentmarks)$/,
  tVp: /^(vbaproductivitytarget|productivitytarget|vbaprodtarget|vbaproductivity)$/,
  tVal: /^(valtarget|valuetarget|targetvalue)$/
};
function colsOf(head) { const H = head.map(nk), c = {}; Object.keys(F).forEach((f) => { const i = H.findIndex((h) => h && F[f].test(h)); if (i >= 0) c[f] = i; }); return c; }
const has = (c, ...k) => k.every((x) => c[x] != null);
function kindOf(c, name) {
  const n = String(name || "").toLowerCase();
  if (has(c, "qty") && (has(c, "storeCode") || has(c, "storeName")) && !has(c, "tVol")) return "sales";
  if (has(c, "tVol") && has(c, "vbaCode") && !has(c, "vbmName")) return "vtgt";
  if (has(c, "tVol") && (has(c, "vbmCode") || has(c, "empCode"))) return /vba|promoter/.test(n) ? "vtgt" : "tgt";
  if (has(c, "model") && (has(c, "series") || has(c, "price")) && !has(c, "qty")) return "model";
  if ((has(c, "storeCode") || has(c, "storeName")) && (has(c, "channel") || /store|wod|outlet|dealer|retailer/.test(n)) && !has(c, "vbaName")) return "store";
  if (has(c, "vbaCode") && (has(c, "vbaName") || has(c, "vbmCode"))) return "vba";
  if (has(c, "vbmCode") && has(c, "vbmName")) return "vbm";
  if (has(c, "empCode") && has(c, "desig")) return "emp";
  return "";
}
const sv = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n || 80);
const ck = (v) => sv(v, 40).toUpperCase().replace(/\s+/g, "").replace(/\.0$/, "");
const nv = (v) => { if (typeof v === "number") return isFinite(v) ? v : 0; const x = Number(String(v == null ? "" : v).replace(/[₹,\s%]/g, "")); return isFinite(x) ? x : 0; };
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
const p2 = (n) => ("0" + n).slice(-2);
export function day(v) {   // any date → "YYYY-MM-DD" (Excel date, serial number, 31-10-2026, 2026-10-31, 31 Oct 2026)
  if (Object.prototype.toString.call(v) === "[object Date]" && !isNaN(v)) { const d = new Date(v.getTime() + 19800000); return d.toISOString().slice(0, 10); }
  if (typeof v === "number" && v > 20000 && v < 80000) return new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 864e5).toISOString().slice(0, 10);
  const s = sv(v, 40); let m;
  if ((m = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/.exec(s))) return m[1] + "-" + p2(m[2]) + "-" + p2(m[3]);
  if ((m = /^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})/.exec(s))) return (m[3].length === 2 ? "20" + m[3] : m[3]) + "-" + p2(m[2]) + "-" + p2(m[1]);
  if ((m = /^(\d{1,2})[-\s]([a-z]{3,4})[a-z]*[-\s,']*(\d{2,4})/i.exec(s)) && MON[m[2].toLowerCase()]) return (m[3].length === 2 ? "20" + m[3] : m[3]) + "-" + p2(MON[m[2].toLowerCase()]) + "-" + p2(m[1]);
  return "";
}
export function month(v) {   // any month → "YYYY-MM" (Oct'26, Oct-2026, 2026-10, 10/2026, a date)
  if (Object.prototype.toString.call(v) === "[object Date]" || typeof v === "number") { const d = day(v); return d ? d.slice(0, 7) : ""; }
  const s = sv(v, 40); let m;
  if ((m = /^(\d{4})[-\/.](\d{1,2})$/.exec(s))) return m[1] + "-" + p2(m[2]);
  if ((m = /^(\d{1,2})[-\/.](\d{4})$/.exec(s))) return m[2] + "-" + p2(m[1]);
  if ((m = /^([a-z]{3,9})[-\s,'’]*(\d{2,4})$/i.exec(s))) { const k = MON[m[1].slice(0, 4).toLowerCase()] || MON[m[1].slice(0, 3).toLowerCase()]; if (k) return (m[2].length === 2 ? "20" + m[2] : m[2]) + "-" + p2(k); }
  const d = day(s); return d ? d.slice(0, 7) : "";
}
// sheets: [{ name, rows: [[...], ...] }] → { vbm, vba, store, model, sales, tgt, vtgt, found: [{sheet, kind, rows, cols}] }
export function readBook(sheets) {
  const out = { vbm: [], vba: [], store: [], model: [], sales: [], tgt: [], vtgt: [], found: [] };
  (sheets || []).forEach((sh) => {
    const A = sh.rows || []; let hi = -1, c = null, kind = "";
    for (let r = 0; r < Math.min(A.length, 15); r++) { const cc = colsOf(A[r] || []), k = kindOf(cc, sh.name); if (k) { hi = r; c = cc; kind = k; break; } }
    if (!kind) { if (!/^(instructions?|read ?me|lists?|formulas?|how|help|notes?)/i.test(sh.name)) out.found.push({ sheet: sh.name, kind: "", rows: 0 }); return; }
    const g = (row, f) => (c[f] != null ? row[c[f]] : "");
    let n = 0;
    A.slice(hi + 1).forEach((row) => {
      if (!row || !row.some((x) => x !== "" && x != null)) return;
      const o = {
        vbm: () => ({ c: ck(g(row, "vbmCode")), n: sv(g(row, "vbmName"), 60), st: sv(g(row, "state"), 40), z: sv(g(row, "zone"), 40), doj: day(g(row, "doj")), dol: day(g(row, "dol")), status: sv(g(row, "status"), 20), promo: day(g(row, "promo")) }),
        vba: () => ({ c: ck(g(row, "vbaCode")), n: sv(g(row, "vbaName"), 60), m: ck(g(row, "vbmCode")), s: ck(g(row, "storeCode")), st: sv(g(row, "state"), 40), doj: day(g(row, "doj")), dol: day(g(row, "dol")), status: sv(g(row, "status"), 20) }),
        store: () => ({ c: ck(g(row, "storeCode")) || ck(g(row, "storeName")), n: sv(g(row, "storeName"), 80), st: sv(g(row, "state"), 40), z: sv(g(row, "zone"), 40), city: sv(g(row, "city"), 40), ch: sv(g(row, "channel"), 30), m: ck(g(row, "vbmCode")), status: sv(g(row, "status"), 20) }),
        model: () => ({ md: sv(g(row, "model"), 80), se: sv(g(row, "series"), 40), p: nv(g(row, "price")) }),
        sales: () => ({ d: day(g(row, "date")), mo: month(g(row, "month")) || month(g(row, "date")), s: ck(g(row, "storeCode")) || ck(g(row, "storeName")), sn: sv(g(row, "storeName"), 80), st: sv(g(row, "state"), 40), md: sv(g(row, "model"), 80), se: sv(g(row, "series"), 40), q: nv(g(row, "qty")), v: nv(g(row, "value")), a: ck(g(row, "vbaCode")) }),
        tgt: () => ({ mo: month(g(row, "month")), m: ck(g(row, "vbmCode")) || ck(g(row, "empCode")), vol: nv(g(row, "tVol")), v20: nv(g(row, "t20")), w5: nv(g(row, "tW5")), as: c.tAs != null && g(row, "tAs") !== "" ? Math.min(100, nv(g(row, "tAs")) <= 1 && String(g(row, "tAs")).indexOf("%") < 0 && nv(g(row, "tAs")) > 0 ? nv(g(row, "tAs")) * 100 : nv(g(row, "tAs"))) : null, vp: nv(g(row, "tVp")), val: nv(g(row, "tVal")) }),
        vtgt: () => ({ mo: month(g(row, "month")), a: ck(g(row, "vbaCode")) || ck(g(row, "empCode")), vol: nv(g(row, "tVol")) }),
        emp: () => ({ c: ck(g(row, "empCode")), n: sv(g(row, "empName"), 60), d: sv(g(row, "desig"), 40), r: ck(g(row, "reportsTo")), s: ck(g(row, "storeCode")), st: sv(g(row, "state"), 40), z: sv(g(row, "zone"), 40), doj: day(g(row, "doj")), dol: day(g(row, "dol")), status: sv(g(row, "status"), 20), promo: day(g(row, "promo")) })
      }[kind]();
      if (kind === "emp") {   // one employee master for everybody: split by designation
        if (/vbm|team ?lead|\btl\b|supervisor/i.test(o.d)) { out.vbm.push({ c: o.c, n: o.n, st: o.st, z: o.z, doj: o.doj, dol: o.dol, status: o.status, promo: o.promo }); n++; }
        else if (/vba|promoter|isd|brand ?advisor/i.test(o.d)) { out.vba.push({ c: o.c, n: o.n, m: o.r, s: o.s, st: o.st, doj: o.doj, dol: o.dol, status: o.status }); n++; }
        return;
      }
      if (kind === "sales" ? (o.s && o.q) : kind === "model" ? o.md : kind === "tgt" ? o.m : kind === "vtgt" ? o.a : o.c) { out[kind].push(o); n++; }
    });
    out.found.push({ sheet: sh.name, kind, rows: n, cols: Object.keys(c) });
  });
  return out;
}

// ---------- building the month records ----------
const lowS = (s) => String(s || "").toLowerCase().trim();
export function seriesOf(model, cfg) {
  const m = lowS(model).replace(/^vivo\s+/, "");
  for (const r of cfg.seriesRules) { try { if (new RegExp(r[0], "i").test(m)) return SERIES.indexOf(r[1]) >= 0 ? r[1] : "Others"; } catch (e) { /* bad rule */ } }
  return "Others";
}
export function channelOf(ch, cfg) { const s = lowS(ch); if (!s) return ""; for (const r of cfg.channelRules || DEFAULT_CFG.channelRules) if (new RegExp(r[0], "i").test(s)) return r[1]; return ""; }
const SE_FIX = (s) => { const k = nk(s); if (!k) return ""; if (/fold/.test(k)) return "X Fold"; if (/^ve/.test(k)) return "Ve Series"; if (/^v/.test(k)) return "V & V Pro Series"; if (/^x/.test(k)) return "X Series"; if (/^y.*(prem|plus)/.test(k)) return "Y Series Premium"; if (/^y/.test(k)) return "Y Series"; if (/^t/.test(k)) return "Y Series Premium"; return "Others"; };
const inactive = (s) => /^(in ?active|left|resigned|exit(ed)?|closed|terminated|absconding|separated|deactivated?|0|no|n|false)$/i.test(lowS(s));
const lastDay = (mo) => { const [y, m] = mo.split("-").map(Number); return mo + "-" + p2(new Date(Date.UTC(y, m, 0)).getUTCDate()); };
const stK = (s) => sv(s, 40);

export function build(raw, cfgIn, fallbackMonth) {
  const cfg = cfgOf(cfgIn), warn = [];
  const models = new Map(); raw.model.forEach((r) => models.set(nk(r.md), r));
  const vbms = new Map(); raw.vbm.forEach((r) => { if (r.c) vbms.set(r.c, Object.assign(vbms.get(r.c) || {}, r)); });
  const vbas = new Map(); raw.vba.forEach((r) => { if (r.c) vbas.set(r.c, Object.assign(vbas.get(r.c) || {}, r)); });
  const stores = new Map(); raw.store.forEach((r) => { if (r.c) stores.set(r.c, Object.assign(stores.get(r.c) || {}, r)); });
  // a VBA's VBM / state fill gaps in the store master
  vbas.forEach((a) => { if (a.s) { const s = stores.get(a.s); if (s && !s.m && a.m) s.m = a.m; } if (!a.st && a.m && vbms.get(a.m)) a.st = vbms.get(a.m).st; });
  const months = new Set(); raw.sales.forEach((r) => { if (!r.mo && fallbackMonth) r.mo = fallbackMonth; if (r.mo) months.add(r.mo); });
  raw.tgt.forEach((r) => { if (!r.mo && fallbackMonth) r.mo = fallbackMonth; if (r.mo) months.add(r.mo); });
  if (!months.size && fallbackMonth) months.add(fallbackMonth);
  const noMonth = raw.sales.filter((r) => !r.mo).length; if (noMonth) warn.push(noMonth + " sales rows have no date or month — pick the month before uploading.");
  const unknownModels = new Set(), out = {};
  [...months].sort().forEach((mo) => {
    const s0 = mo + "-01", s1 = lastDay(mo), prev = new Date(Date.parse(s0 + "T00:00:00Z") - 864e5).toISOString().slice(0, 10);
    const onAt = (p, d) => p.doj ? p.doj <= d && (!p.dol || p.dol > d) : !p.dol ? !inactive(p.status) : p.dol > d;
    const worked = (p) => (!p.doj || p.doj <= s1) && (!p.dol || p.dol >= s0) && (p.doj || p.dol || !inactive(p.status));
    // stores this month
    const S = new Map();
    const getS = (code, sale) => {
      let x = S.get(code); if (x) return x; const m = stores.get(code) || {};
      x = { c: code, n: m.n || (sale && sale.sn) || code, z: m.z || "", city: m.city || "", ch: channelOf(m.ch, cfg), m: m.m || "", st: m.st || (sale && sale.st) || "", act: !!stores.get(code) && !inactive(m.status), po: 0, u: 0, v: 0, u20: 0, s: {}, b: [0, 0, 0], vu: 0, nv: 0 };
      S.set(code, x); return x;
    };
    stores.forEach((m, code) => { if (!inactive(m.status)) getS(code); });
    raw.sales.forEach((r) => {
      if (r.mo !== mo) return; const x = getS(r.s, r), md = models.get(nk(r.md)) || {};
      let se = SE_FIX(md.se) || SE_FIX(r.se); if (!se) { se = seriesOf(r.md, cfg); if (!md.md) unknownModels.add(r.md); }
      const price = md.p > 0 ? md.p : r.q ? r.v / r.q : 0, val = r.v || (md.p > 0 ? md.p * r.q : 0);
      x.u += r.q; x.v += val; x.s[se] = (x.s[se] || 0) + r.q; x.b[price < cfg.bands[0] ? 0 : price < cfg.bands[1] ? 1 : 2] += r.q;
      if (price >= cfg.bands[0]) x.u20 += r.q;
      if (r.a) { x.vu += r.q; const va = vbas.get(r.a); if (va) va._u = (va._u || 0) + r.q; }
      if (!x.st && r.st) x.st = r.st;
    });
    // VBAs this month → PO stores
    const A = [];
    vbas.forEach((a) => {
      const w = worked(a); if (!w && !a._u) { delete a._u; return; }
      const x = a.s ? S.get(a.s) : null; if (x && w) { x.po = 1; if (!x.m && a.m) x.m = a.m; }
      A.push({ c: a.c, n: a.n, m: a.m, s: a.s, sn: x ? x.n : "", st: a.st || (x && x.st) || "", on: onAt(a, s1) ? 1 : 0, l: a.dol && a.dol >= s0 && a.dol <= s1 ? 1 : 0, u: a._u || 0, su: x ? x.u : 0 }); delete a._u;
    });
    const vt = new Map(); raw.vtgt.forEach((r) => { if ((r.mo || mo) === mo) vt.set(r.a, (vt.get(r.a) || 0) + r.vol); }); A.forEach((a) => { if (vt.has(a.c)) a.t = vt.get(a.c); });
    // VBMs
    const T = new Map(); raw.tgt.forEach((r) => { if ((r.mo || mo) !== mo) return; const o = T.get(r.m) || { vol: 0, v20: 0, w5: 0, as: null, vp: 0, val: 0 }; o.vol += r.vol; o.v20 += r.v20; o.w5 += r.w5; o.val += r.val; if (r.as != null) o.as = r.as; if (r.vp) o.vp = r.vp; T.set(r.m, o); });
    const M = new Map();
    const getM = (code) => { let x = M.get(code); if (x) return x; const p = vbms.get(code); if (!p) return null;
      x = { c: code, n: p.n || code, z: p.z || "", st: p.st || "", on: onAt(p, s1) ? 1 : 0, op: onAt(p, prev) ? 1 : 0,
        j: p.doj >= s0 && p.doj <= s1 ? 1 : 0, l: p.dol && p.dol >= s0 && p.dol <= s1 ? 1 : 0, p: p.promo >= s0 && p.promo <= s1 ? 1 : 0, vba: 0, vbaW: 0, wod: 0, wodS: 0, wod5: 0, u: 0, v: 0, u20: 0, s: {}, b: [0, 0, 0], po: 0, npo: 0, vu: 0, ch: {}, t: T.get(code) || null };
      M.set(code, x); return x; };
    vbms.forEach((p, code) => { if (worked(p) || (p.dol && p.dol >= s0 && p.dol <= s1)) getM(code); });
    T.forEach((t, code) => { if (!vbms.has(code)) warn.push("Target for VBM " + code + " (" + mo + ") but the VBM is not in the VBM master."); });
    A.forEach((a) => { const x = a.m && getM(a.m); if (x) { if (a.on) x.vba++; x.vbaW++; x.vu += a.u; if (!a.st) a.st = x.st; } });
    S.forEach((x) => {
      const v = x.m && getM(x.m); if (v) { if (!x.st) x.st = v.st; if (!v.st) v.st = x.st; if (!x.z) x.z = v.z; }
      if (!v) return;
      v.wod++; if (x.u > 0) v.wodS++; if (x.u >= cfg.w5min) v.wod5++;
      v.u += x.u; v.v += x.v; v.u20 += x.u20; for (const k in x.s) v.s[k] = (v.s[k] || 0) + x.s[k]; x.b.forEach((n, i) => { v.b[i] += n; });
      if (x.po) v.po += x.u; else v.npo += x.u;
      const ch = x.ch || "Unclassified", c = v.ch[ch] || (v.ch[ch] = [0, 0]); c[0]++; c[1] += x.u;
    });
    // per state
    const states = {};
    const ST = (st) => states[stK(st) || "Unknown"] || (states[stK(st) || "Unknown"] = { sum: { wodAll: 0, wodSale: 0, u: 0, v: 0, u20: 0, s: {}, b: [0, 0, 0], po: 0, npo: 0, unmapped: 0 }, vbms: [], stores: [], vbas: [] });
    S.forEach((x) => {
      if (!x.act && !x.u) return; const g = ST(x.st), su = g.sum;
      su.wodAll++; if (x.u > 0) su.wodSale++; su.u += x.u; su.v += x.v; su.u20 += x.u20; for (const k in x.s) su.s[k] = (su.s[k] || 0) + x.s[k]; x.b.forEach((n, i) => { su.b[i] += n; });
      if (x.po) su.po += x.u; else su.npo += x.u; if (!x.m) su.unmapped++;
      g.stores.push({ c: x.c, n: x.n, z: x.z, city: x.city, ch: x.ch, m: x.m, po: x.po, u: x.u, v: Math.round(x.v), u20: x.u20, s: x.s, b: x.b, vu: x.vu });
    });
    M.forEach((x) => { x.v = Math.round(x.v); ST(x.st).vbms.push(x); });
    A.forEach((a) => ST(a.st).vbas.push(a));
    Object.values(states).forEach((g) => { g.sum.v = Math.round(g.sum.v); });
    out[mo] = states;
  });
  if (unknownModels.size) warn.push(unknownModels.size + " models are not in the Model master (series worked out from the name): " + [...unknownModels].slice(0, 12).join(", ") + (unknownModels.size > 12 ? " …" : ""));
  return { months: out, warn, counts: { vbm: vbms.size, vba: vbas.size, store: stores.size, model: models.size, sales: raw.sales.length, tgt: raw.tgt.length, vtgt: raw.vtgt.length } };
}

// ---------- indicators ----------
const pct = (a, b) => (b > 0 ? Math.round(a / b * 1000) / 10 : 0);
const r1 = (x) => Math.round(x * 10) / 10;
// one VBM's (or a group's) KPI parts: weight × achievement (counted up to cfg.cap %)
export function score(x, cfgIn) {
  const cfg = cfgOf(cfgIn), w = cfg.weights, cap = cfg.cap / 100, t = x.t || {};
  const part = (a, b) => (b > 0 ? Math.min(a / b, cap) : 0);
  const vprod = x.vba > 0 ? (x.vu > 0 ? x.vu : x.po) / x.vba : 0, vpt = t.vp > 0 ? t.vp : cfg.vpTarget;
  const p = { ach: w.ach * part(x.u, t.vol), a20: w.a20 * part(x.u20, t.v20), w5: w.w5 * part(x.wod5, t.w5), as: w.as * Math.min((t.as || 0) / 100, cap), vp: w.vp * part(vprod, vpt) };
  Object.keys(p).forEach((k) => { p[k] = r1(p[k]); });
  p.total = r1(p.ach + p.a20 + p.w5 + p.as + p.vp); p.hasT = t.vol > 0; return p;
}
export function bucket(x, cfgIn) { const cfg = cfgOf(cfgIn); const t = x.t && x.t.vol; if (!(t > 0)) return -1; const a = x.u / t * 100; return a >= cfg.buckets[0] ? 0 : a >= cfg.buckets[1] ? 1 : 2; }
// sums: state totals (national / state view) or null (VBM view: totals from the VBM rows); vbas: VBA rows (optional)
export function agg(vbms, sums, cfgIn) {
  const cfg = cfgOf(cfgIn), V = vbms || [], o = {};
  const S = (f) => V.reduce((a, x) => a + (typeof f === "function" ? f(x) : x[f] || 0), 0);
  const on = V.filter((x) => x.on), open = S("op");
  o.VBM_COUNT = on.length; o.ACTIVE_VBM = on.filter((x) => (cfg.activeRule === "vba" ? x.vba > 0 : x.wodS > 0)).length; o.ACTIVE_VBM_PCT = pct(o.ACTIVE_VBM, o.VBM_COUNT);
  o.ATTR = S("l"); o.ATTR_PCT = pct(o.ATTR, (open + o.VBM_COUNT) / 2); o.PROMO = S("p"); o.JOIN = S("j");
  o.VBA_COUNT = S("vba"); o.AVG_VBA = o.VBM_COUNT ? r1(o.VBA_COUNT / o.VBM_COUNT) : 0;
  o.MAPPED_WOD = S("wod"); o.AVG_WOD = o.VBM_COUNT ? r1(o.MAPPED_WOD / o.VBM_COUNT) : 0; o.ACTIVE_WOD = S("wodS"); o.NS_WOD = o.MAPPED_WOD - o.ACTIVE_WOD; o.NS_WOD_PCT = pct(o.NS_WOD, o.MAPPED_WOD);
  o.TEAM_VOL = S("u"); o.VBM_PROD = o.VBM_COUNT ? r1(o.TEAM_VOL / o.VBM_COUNT) : 0;
  const tot = sums || { wodAll: o.MAPPED_WOD, wodSale: o.ACTIVE_WOD, u: o.TEAM_VOL, v: S("v"), u20: S("u20"), s: {}, b: [0, 0, 0], po: S("po"), npo: S("npo") };
  if (!sums) V.forEach((x) => { for (const k in x.s) tot.s[k] = (tot.s[k] || 0) + x.s[k]; x.b.forEach((n, i) => { tot.b[i] += n; }); });
  o.WOD_ALL = tot.wodAll; o.WOD_SALE = tot.wodSale; o.WOD_NS = tot.wodAll - tot.wodSale; o.WOD_NS_PCT = pct(o.WOD_NS, tot.wodAll);
  o.VOL = tot.u; o.VAL = tot.v; o.ASP = tot.u ? Math.round(tot.v / tot.u) : 0;
  o.PO_SHARE = pct(tot.po, tot.po + tot.npo); o.NPO_SHARE = tot.po + tot.npo ? r1(100 - o.PO_SHARE) : 0;
  const vu = S("vu"), vbaUnits = vu > 0 ? vu : S("po"); o.VBA_PROD = o.VBA_COUNT ? r1(vbaUnits / o.VBA_COUNT) : 0;
  const ch = {}; V.forEach((x) => { for (const k in x.ch) { const c = ch[k] || (ch[k] = [0, 0]); c[0] += x.ch[k][0]; c[1] += x.ch[k][1]; } });
  const chu = Object.values(ch).reduce((a, c) => a + c[1], 0), cw = (k) => (ch[k] || [0, 0]);
  o.GT_WOD = cw("GT")[0]; o.GT_SHARE = pct(cw("GT")[1], chu); o.EXC_WOD = cw("Exclusive")[0]; o.EXC_SHARE = pct(cw("Exclusive")[1], chu); o.RKA_WOD = cw("RKA/LKA")[0]; o.RKA_SHARE = pct(cw("RKA/LKA")[1], chu);
  o.UNCL_WOD = cw("Unclassified")[0];
  const withT = V.filter((x) => x.t && x.t.vol > 0);
  o.TGT_VOL = Math.round(S((x) => (x.t ? x.t.vol : 0))); o.ACH_PCT = pct(withT.reduce((a, x) => a + x.u, 0), o.TGT_VOL);
  o.U20 = sums ? tot.u20 : S("u20"); o.TGT_20 = Math.round(S((x) => (x.t ? x.t.v20 : 0))); o.ACH20_PCT = pct(V.filter((x) => x.t && x.t.v20 > 0).reduce((a, x) => a + x.u20, 0), o.TGT_20);
  o.WOD5 = S("wod5"); o.TGT_W5 = Math.round(S((x) => (x.t ? x.t.w5 : 0))); o.W5_PCT = pct(V.filter((x) => x.t && x.t.w5 > 0).reduce((a, x) => a + x.wod5, 0), o.TGT_W5);
  const asL = V.filter((x) => x.t && x.t.as != null); o.ASSESS = asL.length ? r1(asL.reduce((a, x) => a + x.t.as, 0) / asL.length) : 0;
  const vpL = V.filter((x) => x.t && x.t.vp > 0); o.VP_TGT = vpL.length ? r1(vpL.reduce((a, x) => a + x.t.vp, 0) / vpL.length) : cfg.vpTarget; o.VP_PCT = pct(o.VBA_PROD, o.VP_TGT);
  const sc = V.filter((x) => x.on && x.t && x.t.vol > 0).map((x) => score(x, cfg)); o.KPI_SCORE = sc.length ? r1(sc.reduce((a, p) => a + p.total, 0) / sc.length) : 0;
  const bk = [0, 0, 0, 0]; V.forEach((x) => { if (!x.on && !x.l) return; const b = bucket(x, cfg); bk[b < 0 ? 3 : b]++; }); o.ACH90 = bk[0]; o.ACH80 = bk[1]; o.ACH_LT80 = bk[2]; o.NO_TGT = bk[3];
  o._series = SERIES.map((k) => [k, tot.s[k] || 0]).filter((x) => x[1] > 0); o._bands = BANDS.map((k, i) => [k, tot.b[i] || 0]); o._ch = ch;
  o._parts = sc.length ? ["ach", "a20", "w5", "as", "vp"].reduce((m, k) => { m[k] = r1(sc.reduce((a, p) => a + p[k], 0) / sc.length); return m; }, {}) : { ach: 0, a20: 0, w5: 0, as: 0, vp: 0 };
  return o;
}
// one month of history for the trend charts (sums: { state: sum } of the states in view)
export function trendPoint(vbms, sums, cfgIn) {
  const tot = sumOf(Object.values(sums || {})), a = agg(vbms, sums ? tot : null, cfgIn);
  return { u: a.VOL, v: a.VAL, po: a.PO_SHARE, npo: a.NPO_SHARE, bk: [a.ACH90, a.ACH80, a.ACH_LT80], parts: a._parts, score: a.KPI_SCORE, ach: a.ACH_PCT, byState: Object.fromEntries(Object.entries(sums || {}).map(([k, s]) => [k, s.u])) };
}
export function sumOf(L) {
  const o = { wodAll: 0, wodSale: 0, u: 0, v: 0, u20: 0, s: {}, b: [0, 0, 0], po: 0, npo: 0, unmapped: 0 };
  (L || []).forEach((x) => { ["wodAll", "wodSale", "u", "v", "u20", "po", "npo", "unmapped"].forEach((k) => { o[k] += x[k] || 0; }); for (const k in x.s || {}) o.s[k] = (o.s[k] || 0) + x.s[k]; (x.b || []).forEach((n, i) => { o.b[i] += n; }); });
  return o;
}
// a VBA's performance group against the VBA target (-1 = no target)
export function vbaBucket(a, cfgIn) { const cfg = cfgOf(cfgIn); if (!(a.t > 0)) return -1; const p = a.u / a.t * 100; return p >= cfg.buckets[0] ? 0 : p >= cfg.buckets[1] ? 1 : 2; }
