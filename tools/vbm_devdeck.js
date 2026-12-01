const pptxgen = require('pptxgenjs');
const fs = require('fs');
const SK = '/root/.claude/skills/synced/cb78f9b0-d0c6-4e3c-ba97-6020a3bad792_49f6a9cf-6aef-4201-9bc9-e3226e6f6975/pptx/scripts/apply_theme.js';
const { applyTheme } = require(SK);
const D = JSON.parse(fs.readFileSync('/home/claude/work/deck.json', 'utf8'));
const S = '/home/claude/work/shots/', XL = '/home/claude/work/vbm3/pdfx/';
const THEME = { name: 'vivo BI gold', headFontFace: 'Cambria', bodyFontFace: 'Calibri',
  colors: { dk1: '15100A', lt1: 'FFFFFF', dk2: '3A2B0D', lt2: 'FBF6E8', accent1: 'C9A23A', accent2: 'E3C46B', accent3: '13693F', accent4: 'B42318', accent5: '5B7FA6', accent6: '9A7A22', hlink: '9A7A22', folHlink: '6B6250' } };
const pres = new pptxgen(); pres.layout = 'LAYOUT_16x9'; pres.theme = { headFontFace: 'Cambria', bodyFontFace: 'Calibri' };
pres.title = 'VBM Dashboard — developer guide'; pres.author = 'vivo Business Innovation';
const C = pres.SchemeColor;
const HX = THEME.colors;
pres.defineSlideMaster({ title: 'DARK', background: { color: HX.dk1 }, objects: [
  { rect: { x: 0.5, y: 4.95, w: 0.6, h: 0.04, fill: { color: HX.accent1 } } },
  { text: { text: 'vivo Business Innovation · VBM Dashboard', options: { x: 0.5, y: 5.05, w: 6, h: 0.3, fontSize: 9, color: HX.accent2 } } }] });
pres.defineSlideMaster({ title: 'DARK_T', background: { color: HX.dk1 },
  slideNumber: { x: 9.3, y: 5.25, w: 0.5, h: 0.25, fontSize: 8, color: HX.accent2 },
  objects: [{ placeholder: { options: { name: 'title', type: 'title', x: 0.5, y: 0.25, w: 9, h: 0.6, fontSize: 24, bold: true, color: 'FFFFFF', fontFace: 'Cambria', valign: 'middle', align: 'left' }, text: '' } }] });
pres.defineSlideMaster({ title: 'CONTENT', background: { color: HX.lt2 }, objects: [
  { rect: { x: 0, y: 5.32, w: 10, h: 0.305, fill: { color: HX.dk1 } } },
  { text: { text: 'VBM Dashboard · developer guide — full automation with live vWork sync', options: { x: 0.45, y: 5.33, w: 7, h: 0.28, fontSize: 8, color: HX.accent2 } } },
  { placeholder: { options: { name: 'title', type: 'title', x: 0.45, y: 0.22, w: 9.1, h: 0.55, fontSize: 22, bold: true, color: HX.dk2, fontFace: 'Cambria', valign: 'middle', align: 'left' }, text: '' } }] });

let sec = '', CUR;
function section(t) { sec = t; pres.addSection({ title: t }); }
function slide(title, notes, master = 'CONTENT') {
  const s = pres.addSlide({ masterName: master, sectionTitle: sec });
  if (title) s.addText(title, { placeholder: 'title' });
  if (notes) s.addNotes(notes); CUR = s;
  return s;
}
const T = (s, text, o) => s.addText(text, Object.assign({ isTextBox: true, fontSize: 11, color: C.text1, margin: 0, valign: 'top' }, o));
const sub = (s, text, y = 0.78) => T(s, text, { x: 0.45, y, w: 9.1, h: 0.3, fontSize: 11, italic: true, color: C.accent6 });
function card(s, x, y, w, h, head, body, o = {}) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.06, fill: { color: o.fill || C.background1 }, line: { color: o.line || HX.accent2, width: 0.75 }, objectName: 'card ' + head });
  T(s, head, { x: x + 0.12, y: y + 0.08, w: w - 0.24, h: 0.3, fontSize: o.hs || 11.5, bold: true, color: o.hc || C.text2, fontFace: 'Cambria' });
  if (body) T(s, body, { x: x + 0.12, y: y + 0.4, w: w - 0.24, h: h - 0.46, fontSize: o.bs || 9.5, color: o.bc || C.text1 });
}
function pill(s, x, y, w, h, text, fill, color, fs = 9.5) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.08, fill: { color: fill }, line: { color: fill } });
  s.addText(text, { x, y, w, h, isTextBox: true, fontSize: fs, bold: true, color, align: 'center', valign: 'middle', margin: 2 });
}
function arrow(s, x1, y1, x2, y2) { s.addShape(pres.shapes.LINE, { x: x1, y: y1, w: x2 - x1, h: y2 - y1, line: { color: HX.accent6, width: 1.25, endArrowType: 'triangle' } }); }
function table(s, head, rows, o) {
  const hd = head.map(h => ({ text: h, options: { bold: true, color: HX.accent2, fill: { color: HX.dk1 }, fontSize: o.hfs || 8.5 } }));
  const body = rows.map((r, i) => r.map(c => ({ text: String(c), options: { fontSize: o.fs || 8, color: HX.dk1, fill: { color: i % 2 ? 'F5EEDA' : 'FFFFFF' } } })));
  s.addTable([hd, ...body], Object.assign({ x: 0.45, y: 1.1, w: 9.1, border: { type: 'solid', pt: 0.5, color: 'E6DCC0' }, margin: 0.04, valign: 'middle' }, o));
}
function img(s, path, x, y, h, w0, h0, cap) {
  const w = h * w0 / h0;
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x - 0.04, y: y - 0.04, w: w + 0.08, h: h + 0.08, rectRadius: 0.05, fill: { color: 'FFFFFF' }, line: { color: HX.accent2, width: 0.75 } });
  s.addImage({ path, x, y, w, h, altText: cap || 'screenshot' });
  if (cap) T(s, cap, { x: x - 0.1, y: y + h + 0.07, w: w + 0.2, h: 0.22, fontSize: 8, italic: true, color: C.accent6, align: 'center' });
  return w;
}
const PH = (k, x, y, h, cap) => img(CUR, S + k + '.png', x, y, h, 824, 1830, cap);
const cut = (t, n) => (t.length > n ? t.slice(0, n - 1) + '…' : t);

// ===== 1 Title
section('Introduction');
let s = pres.addSlide({ masterName: 'DARK', sectionTitle: sec });
T(s, 'VIVO BUSINESS INNOVATION', { x: 0.5, y: 0.6, w: 6, h: 0.3, fontSize: 11, bold: true, color: C.accent2, charSpacing: 4 });
T(s, 'VBM Dashboard', { x: 0.5, y: 1.0, w: 6, h: 0.8, fontSize: 40, bold: true, color: C.background1, fontFace: 'Cambria' });
T(s, 'Full automation with live vWork sync — developer guide', { x: 0.5, y: 1.85, w: 5.6, h: 0.9, fontSize: 20, color: C.accent1, fontFace: 'Cambria' });
T(s, 'Data sources · rules · formulas · manual uploads · workflow · data model · API · wireframes · linkage of every number to its vWork field', { x: 0.5, y: 2.95, w: 5.2, h: 0.8, fontSize: 12, color: 'D8CFB8' });
T(s, 'Read with: vbm-developer-spec.xlsx (column-level spec) · vbm-agilebi-datasets.xlsx (SQL) · netlify/lib/vbm-vw.mjs (reference engine)', { x: 0.5, y: 4.2, w: 5.4, h: 0.5, fontSize: 9.5, italic: true, color: C.accent2 });
s.addImage({ path: S + 'k_home_0.png', x: 6.9, y: 0.35, w: 2.1, h: 2.1 * 1830 / 824, altText: 'HTML dashboard home on a phone' });
s.addNotes('Purpose: hand the VBM dashboard to IT so it runs on live vWork data without the MIS team exporting files every month. Everything shown already works today in the BI app, HTML and Excel versions; the developer only needs to move the same logic onto a scheduled pipeline.');

// ===== 2 Today vs target
s = slide('Today the dashboard is built by hand — the goal is zero manual steps', 'Explain the pain: nine exports, VLOOKUPs, dual mapping clean-up. Target: daily refresh, only V-Shield and targets uploaded by hand until vWork carries them.');
card(s, 0.45, 1.05, 4.4, 3.95, 'Today (MIS team, every month)', '');
const today = ['Export 9 vWork reports (sales alone 2M+ rows nationally)', 'Copy into the "Format Required for Base" sheet', 'VLOOKUP VBM, retailer status, visits, inventory', 'Remove dual VBM mapping store by store', 'Remove B2B / after-sales / operator / service centre / demo', 'Pivot into the state summary and Final raw data', 'Paste into the PPT dashboard — 2-3 days per month'];
s.addText(today.map((t, i) => ({ text: t, options: { bullet: { type: 'number' }, breakLine: i < today.length - 1 } })), { x: 0.6, y: 1.5, w: 4.1, h: 3.3, fontSize: 10.5, color: C.text1, paraSpaceAfter: 5, isTextBox: true, valign: 'top' });
card(s, 5.15, 1.05, 4.4, 3.95, 'Target (automated)', '', { fill: HX.dk1, hc: C.accent2 });
const stats = [['Daily', 'refresh of the running month'], ['9 → 0', 'manual vWork exports'], ['3', 'manual uploads left: V-Shield, targets, mapping fix'], ['89', 'indicators from one state summary'], ['24 × 6', 'states × months always ready']];
stats.forEach((x, i) => { T(s, x[0], { x: 5.35, y: 1.5 + i * 0.68, w: 1.3, h: 0.55, fontSize: 22, bold: true, color: C.accent1, fontFace: 'Cambria', valign: 'middle' }); T(s, x[1], { x: 6.7, y: 1.5 + i * 0.68, w: 2.7, h: 0.55, fontSize: 10.5, color: 'E9E1CC', valign: 'middle' }); });

// ===== 3 Architecture
s = slide('Architecture — six layers from vWork to the screen', 'Walk left to right. The rule layer is the heart: it is coded today in vbm-vw.mjs (buildVw) and repeated in SQL in the Agile BI pack.');
const L = [['vWork', 'Store · Store rel. · Retailer · Personnel · Sale · Inventory · Visit', HX.dk2], ['Manual uploads', 'V-Shield · Targets · Mapping fix · Settings', HX.accent6], ['Staging', 'stg_* tables, raw copy, load_id', HX.accent5], ['Rules', 'one VBM / store, exclusions, state company, demo, valid visit', HX.accent4], ['Bases', 'base_store_month · base_vbm_month · exceptions', HX.accent3], ['Mart', 'sum_state_month → v_indicators', HX.accent1], ['Screens', 'App · Web · HTML · Excel · Agile BI', HX.dk1]];
const bx = [0.45, 0.45, 2.05, 3.55, 5.05, 6.55, 8.05];
L.forEach((l, i) => {
  const x = bx[i], y = i === 1 ? 3.25 : 1.4, w = 1.35, h = 1.55;
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.08, fill: { color: l[2] }, line: { color: l[2] }, objectName: 'layer ' + l[0] });
  T(s, l[0], { x: x + 0.08, y: y + 0.1, w: w - 0.16, h: 0.35, fontSize: 12.5, bold: true, color: 'FFFFFF', fontFace: 'Cambria', align: 'center' });
  T(s, l[1], { x: x + 0.08, y: y + 0.5, w: w - 0.16, h: h - 0.6, fontSize: 8.5, color: 'FFFFFF', align: 'center' });
});
for (let i = 2; i < 6; i++) arrow(s, bx[i] + 1.36, 2.17, bx[i + 1] - 0.02, 2.17);
arrow(s, 1.81, 2.17, 2.04, 2.17); arrow(s, 1.81, 4.0, 2.4, 2.97);
T(s, 'Daily jobs 01:00-02:30 · month frozen on day 3 of the next month · same logic in every screen', { x: 2.1, y: 3.4, w: 7.4, h: 0.3, fontSize: 10.5, italic: true, color: C.accent6 });
card(s, 2.1, 3.8, 3.6, 1.3, 'Reference code', 'netlify/lib/vbm-vw.mjs — readVw → buildVw → ind\nnetlify/lib/xlsx-stream.mjs — reads 150 MB exports\nvbmsql.js — same rules in StarRocks SQL', { bs: 9 });
card(s, 5.9, 3.8, 3.65, 1.3, 'Access', 'HO = all 24 states · state BI = own state only · VBM = own page (phase 3) · settings HO only, audit log', { bs: 9 });

// ===== 4 Data sources
section('Data sources');
s = slide('Nine vWork sources + three manual files', 'Each row is a sheet in the developer spec (3 VK …) with the real headers. Red = not in the Agile BI warehouse today, IT must open it.');
table(s, ['Source', 'vWork path', 'One row per', 'Key', 'Agile BI today'], D.src.map(r => [r[0], cut(r[1], 62), r[4], r[5], r[3]]), { colW: [0.7, 3.9, 1.5, 1.6, 1.4], fs: 7.5, rowH: 0.27 });

// ===== 5 Missing
s = slide('What IT must open in the warehouse', 'Agile BI has store, retailer, employee and sale-active tables. Without store relationship and customer visit the VBM mapping and visit KPIs cannot be built there.');
const miss = [['Store relationship', 'store × employee (sub-post, marker, relationship source)', 'VBM of each store, VBA (PO), dual mapping, vacant IDs', 'Required'], ['Customer visit detail', 'one row per visit (check-in, valid visit, duration, visitor)', 'visit coverage, frequency, minutes, sale-bucket coverage', 'Required'], ['Store inventory (Background)', 'store × model daily snapshot', 'store inventory', 'Required'], ['Human business relationship', 'retailer × employee', 'optional VBM fallback', 'Optional'], ['Store operator / shop staff', 'store × operator / staff', 'information only', 'Optional'], ['V-Shield + targets', 'not in vWork', 'V-Shield KPIs, achievement %', 'Upload until vWork has it']];
miss.forEach((m, i) => {
  const y = 1.05 + i * 0.68, req = m[3] === 'Required';
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.45, y, w: 9.1, h: 0.58, rectRadius: 0.05, fill: { color: C.background1 }, line: { color: req ? HX.accent4 : HX.accent2, width: 0.75 } });
  T(s, m[0], { x: 0.6, y: y + 0.06, w: 2.3, h: 0.46, fontSize: 11, bold: true, color: C.text2, fontFace: 'Cambria', valign: 'middle' });
  T(s, m[1], { x: 2.95, y: y + 0.06, w: 2.8, h: 0.46, fontSize: 9, valign: 'middle' });
  T(s, m[2], { x: 5.85, y: y + 0.06, w: 2.2, h: 0.46, fontSize: 9, valign: 'middle', color: C.accent6 });
  pill(s, 8.15, y + 0.13, 1.25, 0.32, m[3] === 'Upload until vWork has it' ? 'Upload' : m[3], req ? HX.accent4 : m[3] === 'Optional' ? 'E6DCC0' : HX.accent6, req || m[3] !== 'Optional' ? 'FFFFFF' : HX.dk2, 9);
});

// ===== 6 VK sheet linkage example
s = slide('Every vWork column is linked to its use — example: Sales report', 'In the spec workbook each 3 VK sheet shows the real vWork headers in row 4; gold = used. Rows 6-8 say where it goes, the rule, and the Excel name / SQL column. Cell comments repeat it.');
const vk = [['Quantity', 'Vol Sale', 'SUM', 'S_QTY · quantity'], ['Sales date-Month', 'Month', 'YYYY-MM', 'S_MONTH'], ['Statistics identification', 'Row filter', 'Background only', 'S_SID'], ['Machine type / Warehouse type', 'Demo exclusion', 'Demo rows left out (R4)', 'S_MT · S_WT'], ['Category', 'Device vs IoT', 'Mobile Phone; Audio = Buds; Wearable = Watch', 'S_CAT'], ['Product series / Brand', 'Series volumes', 'X, V, S, Y, T, iQOO', 'S_SER · S_BRAND'], ['Sales amount', 'Val Sale', 'blank → Retail guide price × Qty', 'S_AMT'], ['Store type', 'Exclusion', 'B2B / after-sales / operator / service centre out (R6)', '—'], ['Level I area', 'State company fallback', 'state map rules', 'level1_area']];
table(s, ['vWork header', 'Goes to', 'Logic / rule', 'Excel name · SQL'], vk, { colW: [2.4, 1.8, 3.3, 1.6], fs: 9, hfs: 9.5, rowH: 0.36 });
T(s, 'Same layout for all 11 vWork exports → spec sheets "3 VK Store … 3 VK Shop staff"', { x: 0.45, y: 4.85, w: 9.1, h: 0.3, fontSize: 10, italic: true, color: C.accent6 });

// ===== 7 Rules
section('Rules & logic');
s = slide('Business rules (MIS requirement list)', 'R1-R9 come from the MIS requirement file; R10-R12 are the rules we added so the numbers match the manual dashboard.');
table(s, ['#', 'Requirement', 'Rule implemented'], D.ru.map(r => [r[0], cut(r[1], 55), cut(r[2], 150)]), { colW: [0.45, 2.6, 6.05], fs: 7.5, rowH: 0.3 });

// ===== 8 One VBM per store
s = slide('Rule R1 — exactly one VBM per store', 'Stores with 2+ VBMs are never dropped: the kept one counts, all go to the Dual mapping exception list. A manual fix file overrides.');
const steps = [['Store relationship rows', 'Sub-post / marker = VBM'], ['Mapping fix uploaded?', 'yes → use that VBM'], ['Active employee first', 'resigned / vacant last'], ['"Store bound with permissions"', 'relationship source'], ['Most visits this month', 'Customer visit'], ['Lowest employee ID', 'tie-break']];
steps.forEach((st, i) => {
  const x = 0.45 + i * 1.55;
  s.addShape(pres.shapes.OVAL, { x: x + 0.45, y: 1.2, w: 0.5, h: 0.5, fill: { color: HX.accent1 }, line: { color: HX.accent1 } });
  T(s, String(i + 1), { x: x + 0.45, y: 1.2, w: 0.5, h: 0.5, fontSize: 14, bold: true, color: C.text1, align: 'center', valign: 'middle' });
  card(s, x, 1.85, 1.4, 1.25, st[0], st[1], { hs: 10, bs: 9 });
  if (i < 5) arrow(s, x + 1.41, 2.45, x + 1.54, 2.45);
});
card(s, 0.45, 3.4, 4.45, 1.7, 'Outputs', 'map_store_vbm (one row per store-month)\nex_dual — store, all VBMs, kept VBM, reason\nVacant ID = ID or name contains "Vacant" → WOD counted as vacant, VBM Vacant Position +1', { bs: 9.5 });
card(s, 5.1, 3.4, 4.45, 1.7, 'Excel / SQL', 'Excel: Store Base "VBMs on store", "VBM V-Work ID", "Dual no."\nSQL: DS05_DUAL_VBM_MAPPING; ROW_NUMBER() OVER (PARTITION BY store_code ORDER BY active DESC, bound DESC, visits DESC, employee_id)', { bs: 9.5 });

// ===== 9 State company + counted WOD
s = slide('State company and "counted WOD" — decided per store', 'These two decisions drive nearly every number. Both are configurable in Settings (HO only).');
card(s, 0.45, 1.05, 4.45, 4.05, 'State company (first match wins)', '');
['VBM First-level organisation (state map rules)', 'Any related employee\'s organisation', 'Sales Level I area of the store', 'Agent-majority state', 'Store agent', 'Store State field → else "Unknown"'].forEach((t, i) => {
  pill(s, 0.65, 1.5 + i * 0.58, 0.35, 0.35, String(i + 1), HX.dk1, HX.accent2, 10);
  T(s, t, { x: 1.1, y: 1.5 + i * 0.58, w: 3.6, h: 0.35, fontSize: 10.5, valign: 'middle' });
});
card(s, 5.1, 1.05, 4.45, 4.05, 'Counted WOD = all true', '');
['Store status = Enabled', 'Operation status ≠ Suspension of business', 'Retailer Enabled and not suspended', 'Channel group GT / NMT / RMT / EXC (R8)', 'Store type not B2B, after-sales, operator, service centre, others, virtual (R2, R3)'].forEach((t, i) => {
  T(s, '✓', { x: 5.3, y: 1.5 + i * 0.6, w: 0.3, h: 0.4, fontSize: 14, bold: true, color: C.accent3, valign: 'middle' });
  T(s, t, { x: 5.65, y: 1.5 + i * 0.6, w: 3.75, h: 0.45, fontSize: 10.5, valign: 'middle' });
});
T(s, 'Channel: GT · NMT (NKA) · RMT (LKA, RKA, EKA 1, EKA 2) · EXC (Experience)', { x: 5.3, y: 4.55, w: 4.1, h: 0.4, fontSize: 9, italic: true, color: C.accent6 });

// ===== 10 Pipeline per store row
s = slide('From raw rows to the state summary', 'Each arrow is a GROUP BY. Never average ratios across states — always sum counts, then divide.');
const pipe = [['Sale lines', 'month, Background, Mobile Phone, no demo, not excluded', 'Σ qty, value, series by store'], ['Visit lines', 'valid visit, visitor = VBM', 'Σ visits, minutes by store'], ['Store master', 'counted WOD, channel, state', '1 row per store'], ['Store base', 'join + sale bucket + PO flag', 'store × month'], ['Manpower base', 'VBM on roll / left / joined', 'VBM × month'], ['State summary', '60 counts', 'state × month']];
pipe.forEach((p, i) => {
  const col = i < 3 ? 0 : 1, row = i < 3 ? i : i - 3;
  const x = col ? 5.2 : 0.45, y = 1.15 + row * 1.3;
  card(s, x, y, 3.7, 1.1, p[0], p[1] + '\n→ ' + p[2], { bs: 9.5, fill: col ? HX.dk1 : 'FFFFFF', hc: col ? HX.accent2 : HX.dk2, bc: col ? 'E9E1CC' : HX.dk1 });
});
arrow(s, 4.2, 1.7, 5.15, 1.7); arrow(s, 4.2, 3.0, 5.15, 1.85); arrow(s, 4.2, 4.3, 5.15, 2.0); arrow(s, 7.05, 2.27, 7.05, 2.43); arrow(s, 7.05, 3.57, 7.05, 3.73);
T(s, 'Sale bucket: >35 · 10-35 · 5-9 · 1-4 · 0 units', { x: 0.45, y: 4.95, w: 4, h: 0.3, fontSize: 9, italic: true, color: C.accent6 });

// ===== 11 Key formulas
section('Formulas');
s = slide('Key indicator formulas', 'Full list of 89 indicators with Agile BI calculated fields is in sheet 7 Indicators.');
const keys = ['VBM', 'ATTR_PCT', 'JOIN', 'VACANT', 'VOL', 'PROD_VOL', 'ASP', 'WOD', 'SALE_WOD_PCT', 'PO_SHARE', 'UNMAPPED_WOD', 'VISIT_COV', 'B35_COV'];
const IM = Object.fromEntries(D.ind.map(r => [r[1], r]));
table(s, ['Indicator', 'Formula / logic', 'Agile BI field'], keys.filter(k => IM[k]).map(k => [IM[k][0], cut(IM[k][3], 105), cut(IM[k][4], 48)]), { colW: [1.9, 5.1, 2.1], fs: 7.5, rowH: 0.26 });

// ===== 12 Store base formulas
s = slide('Store base — column, logic, Excel formula', 'Sheet 4 of the spec lists all columns. The Excel template formulas use named ranges over the pasted vWork sheets.');
const sbk = ['State', 'VBMs on store', 'VBM V-Work ID', 'Vacant ID', 'Channel group', 'Counted WOD', 'Vol Sale', 'Value Sale', 'Sale WOD', 'Visit Frequency', 'PO store', 'Sale bucket'];
const SBM = Object.fromEntries(D.sb.map(r => [r[0], r]));
table(s, ['Column', 'Logic', 'Excel (Store Base row 2)'], sbk.filter(k => SBM[k]).map(k => [k, cut(SBM[k][1], 80), cut(SBM[k][2].trim(), 95)]), { colW: [1.5, 3.4, 4.2], fs: 7.5, rowH: 0.3 });

// ===== 13 Manpower base
s = slide('Manpower base (VBM base) — one row per VBM per month', 'Headcount, attrition and joiners come only from Personnel info dates; the rest is the VBM\'s mapped stores summed up.');
const mbk = ['On roll at month end', 'Left this month', 'Joined this month', 'Promoted as VBM', 'VBM Mapped WOD', 'Active WOD', 'WOD Coverage %', 'Visit %', 'Sell out Achievement Vol', 'VBM ASP', 'V-Shield Attach'];
const MBM = Object.fromEntries(D.mb.map(r => [r[0], r]));
table(s, ['Column', 'Logic', 'Excel (Manpower Base row 2)'], mbk.filter(k => MBM[k]).map(k => [k, cut(MBM[k][1], 70), cut(MBM[k][2].trim(), 100)]), { colW: [1.9, 2.9, 4.3], fs: 7.5, rowH: 0.3 });

// ===== 14 Formula chain
s = slide('One number traced end to end — Sale active WOD %', 'Use this slide to show the developer how every number is traceable.');
const chain = [['Dashboard', 'Hero gauge 86.9%\nNov-26 · PAN India'], ['Indicator', 'SALE_WOD_PCT =\nsaleWod ÷ wod'], ['State summary', 'Σ Sale WOD, Σ Counted WOD\nover 24 states'], ['Store base', 'Sale WOD = Vol Sale > 0\nCounted WOD = rules'], ['vWork', 'Sale › Quantity, Statistics id.\nStore › status, type; Retailer › suspend']];
chain.forEach((c, i) => {
  const x = 0.45 + i * 1.86;
  card(s, x, 1.3, 1.65, 1.6, c[0], c[1], { fill: i === 0 ? HX.dk1 : 'FFFFFF', hc: i === 0 ? HX.accent2 : HX.dk2, bc: i === 0 ? 'FFFFFF' : HX.dk1, bs: 9 });
  if (i < 4) arrow(s, x + 1.66, 2.1, x + 1.85, 2.1);
});
card(s, 0.45, 3.2, 4.45, 1.9, 'Excel', "Dash Data T1 → INDEX('Final raw data') → SUMIFS over Summary Data → State Summary row → COUNTIFS on Store Base (Sale WOD=1, Counted WOD=1)", { bs: 9.5 });
card(s, 5.1, 3.2, 4.45, 1.9, 'Agile BI / SQL', 'DS03.sale_active_wod ÷ DS03.overall_wod\nCalculated field: SUM([sale_active_wod]) / SUM([overall_wod])', { bs: 9.5 });

// ===== 15 Workflow
section('Workflow & sync');
s = slide('Daily sync workflow', 'Times are a proposal. Build job reruns after every manual upload.');
const wf = D.wf.slice(0, 14);
wf.forEach((w, i) => {
  const col = Math.floor(i / 7), row = i % 7, x = 0.45 + col * 4.6, y = 1.0 + row * 0.6;
  pill(s, x, y + 0.06, 0.38, 0.38, w[0], w[6].startsWith('Manual') ? HX.accent6 : HX.dk1, HX.accent2, 9);
  T(s, w[1], { x: x + 0.48, y, w: 1.75, h: 0.5, fontSize: 10, bold: true, color: C.text2, valign: 'middle' });
  T(s, cut(w[4], 52) + '  ·  ' + w[5], { x: x + 2.25, y, w: 2.2, h: 0.5, fontSize: 8, valign: 'middle', color: C.accent6 });
});

// ===== 16 Manual uploads
s = slide('Manual uploads and settings', 'Each upload shows rows read, errors, who uploaded and when. Templates are in vbm-vwork-templates.xlsx.');
table(s, ['Upload / setting', 'Columns', 'Frequency', 'Owner', 'Used for'], D.mu.map(r => [r[0], cut(r[1], 70), r[3], r[4], cut(r[6], 50)]), { colW: [1.5, 3.5, 1.2, 1.0, 1.9], fs: 8, rowH: 0.42 });
T(s, 'Upload flow: choose type → pick file → column check → preview first 20 rows → confirm → job_build_month for that month → exceptions refreshed', { x: 0.45, y: 4.6, w: 9.1, h: 0.5, fontSize: 10, italic: true, color: C.accent6 });

// ===== 17 Data model
s = slide('Proposed data model', 'Staging mirrors vWork; core holds one row per store / VBM per month; mart is small (24 states × months) and feeds every screen.');
const layers = [['Staging', HX.accent5, D.dm.filter(r => r[1].startsWith('staging')).map(r => r[0])], ['Config', HX.accent6, D.dm.filter(r => r[1] === 'config').map(r => r[0])], ['Core', HX.accent3, D.dm.filter(r => r[1] === 'core').map(r => r[0])], ['Mart / view', HX.accent1, D.dm.filter(r => r[1] === 'mart' || r[1] === 'view').map(r => r[0])]];
layers.forEach((l, i) => {
  const x = 0.45 + i * 2.3;
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.05, w: 2.15, h: 0.45, rectRadius: 0.06, fill: { color: l[1] }, line: { color: l[1] } });
  T(s, l[0], { x, y: 1.05, w: 2.15, h: 0.45, fontSize: 12, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle' });
  l[2].forEach((t, j) => { s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.62 + j * 0.47, w: 2.15, h: 0.4, rectRadius: 0.05, fill: { color: 'FFFFFF' }, line: { color: l[1], width: 0.75 } }); T(s, t, { x: x + 0.08, y: 1.62 + j * 0.47, w: 2.0, h: 0.4, fontSize: 8.5, valign: 'middle', fontFace: 'Consolas' }); });
  if (i < 3) arrow(s, x + 2.16, 1.27, x + 2.29, 1.27);
});

// ===== 18 API
s = slide('Jobs and API endpoints', 'State users are limited to their state in every endpoint; HO sees all.');
table(s, ['Job / endpoint', 'Output', 'Schedule / who'], D.api.map(r => [r[0], cut(r[3], 60), r[4]]), { colW: [3.3, 3.8, 2.0], fs: 8.5, rowH: 0.33 });

// ===== 19-23 Wireframes
section('Wireframes & UI');
s = slide('Home — BI app style', 'Cream page, dark-gold hero with the Sale active WOD gauge, four stat boxes, Filters & tools pill, bottom navigation. Every card opens its formula.');
PH('k_home_0', 0.55, 1.0, 3.95, 'Hero + Filters & tools'); PH('k_home_1', 2.55, 1.0, 3.95, 'Key indicator cards'); PH('k_home_2', 4.55, 1.0, 3.95, 'Highlights + ranking');
card(s, 6.75, 1.0, 2.8, 4.05, 'Linkage', '• Gauge → SALE_WOD_PCT\n• Stat boxes → VBM, ATTR_PCT, VOL, PROD_VOL (MoM vs last month)\n• Cards → 12 indicators + 6-month sparkline from Final raw data\n• Highlights → max / min state of PROD_VOL, VISIT_COV, ATTR_PCT\n• Ranking → PROD_VOL by state, dashed line = national\n• Filters → month, category A/B/C, state', { bs: 9.5 });
s = slide('Manpower page', 'Headcount, attrition and joiners come from Personnel info; the attrition control table uses red line = ROUNDUP(avg headcount × 4.5%).');
PH('k_man_1', 0.55, 1.0, 3.95, 'Manpower cards + headcount'); PH('k_man_2', 2.55, 1.0, 3.95, 'Attrition + new joined'); PH('k_man_3', 4.55, 1.0, 3.95, 'Ranking + attrition control');
card(s, 6.75, 1.0, 2.8, 4.05, 'Linkage', '• VBM, VBM_GROWTH, ATTR, ATTR_PCT, JOIN, VACANT, PROM_IN, PROM_OUT\n• Charts: states × 6 months (clustered column)\n• Ranking: ATTR_PCT lowest first\n• Control: 3 months headcount & attrition → red / green line → status\n• Source: Personnel info (First date on board, Resignation date, Effective date, Sub-post)', { bs: 9.5 });
s = slide('Sales and WOD pages', 'Series and channel mix are 100% stacks; rankings always show the national line.');
PH('k_sales_1', 0.55, 1.0, 3.95, 'Sales cards'); PH('k_wod_2', 2.55, 1.0, 3.95, 'WOD cards + Sale WOD %'); PH('k_wod_3', 4.55, 1.0, 3.95, 'WOD by channel, PO vs NPO');
card(s, 6.75, 1.0, 2.8, 4.05, 'Linkage', '• VOL, VAL, ASP, PROD_VOL, PROD_VAL\n• PO_SHARE vs NPO_SHARE (stores with VBA)\n• SER_X…SER_iQOO, BUDS, WATCH\n• WOD, SALE_WOD_PCT, UNMAPPED_WOD, VACANT_WOD, DUAL\n• GT / NMT / RMT / EXC WOD\n• Source: Sale + Store + Store relationship', { bs: 9.5 });
s = slide('Visit page and tables', 'Coverage heat map by sale bucket shows where VBMs do not visit high-selling stores.');
PH('k_wod_4', 0.55, 1.0, 3.95, 'Coverage heat map'); PH('k_wod_5', 2.55, 1.0, 3.95, 'Visit coverage ranking'); PH('k_tbl_0', 4.55, 1.0, 3.95, 'Tables + Excel export');
card(s, 6.75, 1.0, 2.8, 4.05, 'Linkage', '• VISIT_COV = WOD visited ÷ WOD\n• VISIT_FREQ = visits ÷ WOD visited\n• DUR_PER_VISIT = minutes ÷ visits\n• B35/B10/B5/B1/B0 coverage & frequency\n• Tables: Final raw data, State summary, VBM base, Store base, Dual mapping, No VBM / vacant\n• Source: Customer visit + Sale', { bs: 9.5 });
s = slide('Desktop view', 'Same page on a laptop: cards flow into four columns.');
img(s, S + 'd_home.png', 0.6, 1.0, 4.05, 1440, 900, 'HTML dashboard — desktop home');
card(s, 7.25, 1.0, 2.3, 4.05, 'Build notes', '• One HTML file, works offline\n• Upload vWork exports in the browser (streamed, 150 MB OK)\n• Data kept in the browser (IndexedDB)\n• Export every table to Excel\n• Live version: read from the API instead of IndexedDB', { bs: 9.5 });
s = slide('Excel dashboard — formula driven', 'Paste vWork exports into the P_ sheets; every number recalculates. 515,805 formulas, zero errors on the sample.');
img(s, XL + 'p-1.png', 0.55, 1.0, 3.0, 1287, 910, 'National Dashboard — Manpower');
img(s, XL + 'p-3.png', 5.3, 1.0, 3.0, 1287, 910);
T(s, 'Sales section', { x: 5.3, y: 4.15, w: 4.24, h: 0.22, fontSize: 8, italic: true, color: C.accent6, align: 'center' });
T(s, 'Month picker D4 · scope picker K4 (National / A / B / C Cat / state) · KPI cards with MoM · clustered, line, ranking, doughnut, 100% stacked charts · attrition control table', { x: 0.45, y: 4.45, w: 4.5, h: 0.65, fontSize: 9, color: C.text1 });
T(s, 'Flow: P_ sheets → Store Base / Emp Calc → State Summary → Summary Data → Final raw data → Dash Data → National Dashboard (month + scope pickers)', { x: 5.3, y: 4.45, w: 4.25, h: 0.65, fontSize: 9, color: C.text1 });
s = slide('App tool screens (BI app & web, in sync)', 'Upload, formulas and settings screens already exist; the live version replaces the upload with the scheduled sync.');
img(s, S + 'a_upload.png', 0.55, 1.0, 3.95, 412, 915, 'Upload vWork data'); img(s, S + 'a_formulas.png', 2.55, 1.0, 3.95, 412, 915, 'Formulas & sources'); img(s, S + 'a_settings.png', 4.55, 1.0, 3.95, 412, 915, 'Settings (HO)'); img(s, S + 'a_agile.png', 6.55, 1.0, 3.95, 412, 915, 'Agile BI SQL helper');

// ===== Agile BI
section('Agile BI');
s = slide('Agile BI / Power BI — seven datasets', 'Copy-paste SQL for each dataset is in vbm-agilebi-datasets.xlsx and the Agile BI SQL helper (VBM tab). Step 1 of every query maps column names — check them against the warehouse.');
table(s, ['Dataset', 'What', 'Grain', 'Tables'], D.ds.map(r => [r[0], cut(r[1], 80), r[2], r[3]]), { colW: [2.6, 3.9, 1.3, 1.3], fs: 8, rowH: 0.45 });
s = slide('Agile BI build steps', 'Same steps as the Start here sheet of the guide.');
const stepsAB = ['Ask IT to open store relationship, customer visit, inventory (slide 5)', 'Create DS01-DS07 as SQL datasets; run Step 1 mapping check', 'Add calculated fields (ratios of SUMs)', 'Build the Header filters: month, category, state', 'Home: gauge + KPI cards with MoM', 'Manpower / Sales / WOD / Visit pages with the chart list', 'Tables page from DS02, DS04, DS05, DS06', 'Compare one month with the Excel dashboard before go-live'];
stepsAB.forEach((t, i) => { const col = i % 2, row = Math.floor(i / 2), x = 0.45 + col * 4.6, y = 1.05 + row * 1.0; pill(s, x, y + 0.15, 0.5, 0.5, String(i + 1), HX.accent1, HX.dk1, 13); card(s, x + 0.65, y, 3.8, 0.85, t, '', { hs: 10.5 }); });

// ===== Tests, plan, open
section('Testing & plan');
s = slide('Acceptance tests — sample data, Nov-2026', 'Build the pipeline on the sample files first; these numbers must match exactly.');
const pick = D.ts.filter(r => r[1].startsWith('National') || r[1].startsWith('HR')).slice(0, 28);
const nat = pick.filter(r => r[1].startsWith('National')), hr = pick.filter(r => r[1].startsWith('HR'));
const nf = (n, k) => { n = +n; if (/Val/.test(k) && n > 1e5) return '₹' + (n / 1e7).toFixed(2) + ' Cr'; return /%/.test(k) ? n + '%' : n.toLocaleString('en-IN'); };
table(s, ['Indicator', 'National', 'HR'], nat.map((r, i) => [r[2], nf(r[3], r[2]), hr[i] ? nf(hr[i][3], r[2]) : '']), { colW: [4.0, 2.5, 2.6], fs: 9, rowH: 0.27, w: 9.1 });
s = slide('Delivery plan', 'Phase 1 can go live with only the two missing tables opened; V-Shield and targets stay manual.');
const ph = [['Phase 1 · 3-4 weeks', 'Staging + rules + bases + state summary; HO national dashboard; exceptions; Excel export'], ['Phase 2 · 2 weeks', 'State pages with state-only access; manual upload screens; month close'], ['Phase 3 · 2 weeks', 'VBM own page in the app; alerts (attrition above red line, WOD with no VBM)'], ['Phase 4', 'V-Shield, targets, EOL from vWork → remove manual uploads']];
ph.forEach((p, i) => { const x = 0.45 + i * 2.3; s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.3, w: 2.15, h: 0.5, rectRadius: 0.06, fill: { color: i === 0 ? HX.accent1 : HX.dk1 }, line: { color: HX.dk1 } }); T(s, p[0], { x, y: 1.3, w: 2.15, h: 0.5, fontSize: 11, bold: true, color: i === 0 ? HX.dk1 : HX.accent2, align: 'center', valign: 'middle' }); card(s, x, 1.95, 2.15, 2.4, 'Scope', p[1], { bs: 10 }); if (i < 3) arrow(s, x + 2.16, 1.55, x + 2.29, 1.55); });
T(s, 'Go-live check: one closed month reconciled with the Excel dashboard and the MIS team\'s manual numbers (acceptance tests slide), then the manual process stops.', { x: 0.45, y: 4.55, w: 9.1, h: 0.5, fontSize: 11, italic: true, color: C.accent6 });
s = slide('Open points to confirm', 'Owner column says who answers.');
table(s, ['#', 'Question', 'Why it matters', 'Owner'], D.op.map(r => [r[0], r[1], r[2], r[3]]), { colW: [0.4, 5.2, 2.4, 1.1], fs: 9, rowH: 0.42 });
s = pres.addSlide({ masterName: 'DARK', sectionTitle: sec });
T(s, 'Hand-over pack', { x: 0.5, y: 0.6, w: 8, h: 0.6, fontSize: 30, bold: true, color: C.background1, fontFace: 'Cambria' });
['vbm-developer-spec.xlsx — 25 sheets: every vWork column → logic → Excel → SQL', 'vbm-dashboard-excel.xlsx — formula Excel with sample data (blank version too)', 'vbm-dashboard.html — BI-app style dashboard with sample data', 'vbm-agilebi-datasets.xlsx — 7 datasets, copy-paste SQL, charts & fields', 'netlify/lib/vbm-vw.mjs — reference engine (tested)'].forEach((t, i) => { T(s, t, { x: 0.8, y: 1.5 + i * 0.6, w: 8.5, h: 0.5, fontSize: 13, color: 'E9E1CC', valign: 'middle' }); s.addShape(pres.shapes.OVAL, { x: 0.5, y: 1.66 + i * 0.6, w: 0.18, h: 0.18, fill: { color: HX.accent1 }, line: { color: HX.accent1 } }); });

(async () => { await pres.writeFile({ fileName: '/home/claude/site-branch/vbm-developer-deck.pptx' }); await applyTheme('/home/claude/site-branch/vbm-developer-deck.pptx', THEME); console.log('ok'); })();
