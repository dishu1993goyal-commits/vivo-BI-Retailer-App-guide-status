# VBM Dashboard — requirement document for IT (Option A: Agile BI · Option B: own tool with live vWork sync).
# Pulls the vWork headers / logic from vbm-developer-spec.xlsx and the SQL datasets from vbmsql.js so all files agree.
import json, re, subprocess, datetime
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter as CL
from openpyxl.worksheet.table import Table, TableStyleInfo
R = '/home/claude/site-branch/'
SPEC = load_workbook(R + 'vbm-developer-spec.xlsx')
V = json.loads(subprocess.check_output(['node', '-e', 'global.window={};require("' + R + 'vbmsql.js");console.log(JSON.stringify(window.VBM_SQL))']))
HR = json.load(open('/home/claude/work/vbm3/hr_raw.json'))
DK, GOLD, GOLD2, CREAM, INK2 = '15100A', 'C9A23A', 'E3C46B', 'FBF6E8', '6B6250'
RED, AMB, GRN, GRY, BLU = 'F8D7D3', 'FCEBC7', 'D7EFDF', 'EEEAE0', 'DCE6F2'
thin = Side(style='thin', color='E0D5B8'); BOX = Border(left=thin, right=thin, top=thin, bottom=thin)
wb = Workbook(); wb.remove(wb.active)
TODAY = datetime.date(2026, 12, 2).strftime('%d %b %Y')

def sheet(name, color=GOLD):
    ws = wb.create_sheet(name[:31]); ws.sheet_properties.tabColor = color; ws.sheet_view.showGridLines = False
    ws.page_setup.orientation = 'landscape'; ws.page_setup.fitToWidth = 1; ws.page_setup.fitToHeight = 0; ws.sheet_properties.pageSetUpPr.fitToPage = True
    return ws
def band(ws, title, sub, ncol):
    for c in range(1, ncol + 1):
        for r in (1, 2): ws.cell(row=r, column=c).fill = PatternFill('solid', fgColor=DK)
    ws['A1'] = title; ws['A1'].font = Font(name='Cambria', bold=True, size=16, color='FFFFFF')
    ws['A2'] = sub; ws['A2'].font = Font(italic=True, size=10, color=GOLD2)
    ws.row_dimensions[1].height = 28; ws.row_dimensions[2].height = 20
def grid(ws, r0, head, rows, widths, name=None, status_col=None, wrap_cols=None):
    for j, h in enumerate(head, 1):
        c = ws.cell(row=r0, column=j, value=h); c.font = Font(bold=True, color=DK, size=10); c.fill = PatternFill('solid', fgColor=GOLD2)
        c.alignment = Alignment(wrap_text=True, vertical='center'); c.border = BOX
    ws.row_dimensions[r0].height = 32
    for i, row in enumerate(rows, r0 + 1):
        for j, v in enumerate(row, 1):
            c = ws.cell(row=i, column=j, value=v); c.alignment = Alignment(wrap_text=True, vertical='top'); c.border = BOX; c.font = Font(size=9.5)
            if i % 2 == 0: c.fill = PatternFill('solid', fgColor='FFFDF7')
        if status_col:
            s = str(row[status_col - 1]); c = ws.cell(row=i, column=status_col)
            f = RED if re.search(r'Missing|Not possible|❌|Blocked', s) else AMB if re.search(r'Confirm|Partial|⚠|Manual|Likely', s) else GRN if re.search(r'Available|Yes|✅|Ready|Possible', s) else None
            if f: c.fill = PatternFill('solid', fgColor=f); c.font = Font(size=9.5, bold=True)
    for j, w in enumerate(widths, 1): ws.column_dimensions[CL(j)].width = w
    ws.freeze_panes = ws.cell(row=r0 + 1, column=1)
    if name and rows:
        t = Table(displayName=name, ref='A%d:%s%d' % (r0, CL(len(head)), r0 + len(rows)))
        t.tableStyleInfo = TableStyleInfo(name='TableStyleLight1', showRowStripes=False); ws.add_table(t)
    return r0 + len(rows) + 1
def note(ws, r, text, ncol, color=INK2, bold=False, size=10):
    ws.cell(row=r, column=1, value=text).font = Font(italic=not bold, bold=bold, color=color, size=size)
    ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=ncol); ws.cell(row=r, column=1).alignment = Alignment(wrap_text=True, vertical='top')

# ------------------------------------------------------------------ source catalogue
SRC = {}
for r in SPEC['2 Data sources'].iter_rows(min_row=5, values_only=True):
    if r[0]: SRC[r[0]] = r
VKS = [('3 VK Store', 'store'), ('3 VK Store relationship', 'rel'), ('3 VK Retailer', 'ret'), ('3 VK Human business rel', 'hbr'), ('3 VK Personnel info', 'emp'),
       ('3 VK Emp store rel', 'emprel'), ('3 VK Sales report', 'sales'), ('3 VK Inventory', 'inv'), ('3 VK Customer visit', 'visit'), ('3 VK Store operator', 'oper'), ('3 VK Shop staff', 'shop')]
DB = 'app_vwork_indwarehouse.'
TB = {'store': ('T01', 'Store master', DB + 'v_td_vk_store', 'Available', 'Must'), 'ret': ('T02', 'Retailer master', DB + 'v_td_vk_retailer', 'Available', 'Must'),
      'emp': ('T03', 'Personnel / employee master (incl. resigned)', DB + 'v_td_vk_employee', 'Available — confirm resigned staff kept', 'Must'),
      'sales': ('T04', 'Purchase-sale-stock › Sale detail', DB + 'v_tf_vk_d_sale_active_detail', 'Available — confirm = Sale report (Background)', 'Must'),
      'rel': ('T05', 'Store relationship (store ↔ VBM / VBA)', 'NEW: ' + DB + 'v_td_vk_store_relationship', 'Missing — create', 'Must'),
      'visit': ('T06', 'Customer visit detail', 'NEW: ' + DB + 'v_tf_vk_customer_visit', 'Missing — create', 'Must'),
      'inv': ('T07', 'Inventory › Background inventory (daily snapshot)', 'NEW: ' + DB + 'v_tf_vk_store_inventory', 'Missing — create', 'Must'),
      'emprel': ('T08', 'Personnel › employee store relationship', 'NEW (optional): ' + DB + 'v_td_vk_employee_store_rel', 'Missing — optional', 'Should'),
      'hbr': ('T09', 'Retailer › Human business relationship', 'NEW (optional): ' + DB + 'v_td_vk_retailer_hbr', 'Missing — optional', 'Could'),
      'oper': ('T10', 'Store operator', 'NEW (optional): ' + DB + 'v_td_vk_store_operator', 'Missing — optional', 'Could'),
      'shop': ('T11', 'Shop management staff', 'NEW (optional): ' + DB + 'v_td_vk_shop_staff', 'Missing — optional', 'Could')}
GRAIN = {'store': ('One row per store', 'store_code', 'Daily full snapshot', '~60-70k stores', 'Current + monthly snapshot (status, type, VBM) at month end'),
         'ret': ('One row per retailer', 'retailer_code', 'Daily full', '~40k', 'Current + monthly snapshot of status / suspend'),
         'emp': ('One row per employee', 'employee_id', 'Daily full (active + resigned)', '~25k incl. resigned', 'Keep resigned staff ≥ 13 months'),
         'sales': ('One row per sale line / IMEI', 'IMEI or sale line id', 'Daily incremental on sale date', '1.5-2.5 M rows / month nationally', '13 months'),
         'rel': ('One row per store × employee', 'store_code + employee_id', 'Daily full', '~150-200k', 'Monthly snapshot at month end (13 months)'),
         'visit': ('One row per visit', 'visit id', 'Daily incremental on check-in time', '~300-500k / month', '13 months'),
         'inv': ('One row per store × model × date', 'store_code + model + date', 'Daily snapshot', 'large — keep month-end snapshot only', 'Month-end snapshot, 13 months'),
         'emprel': ('One row per employee × store', 'employee_id + store_code', 'Daily full', '~100k', 'Current'),
         'hbr': ('One row per retailer × employee', 'retailer_code + employee_id', 'Daily full', '~60k', 'Current'),
         'oper': ('One row per store × operator', 'store_code', 'Weekly', 'small', 'Current'), 'shop': ('One row per store × staff', 'store_code + job no.', 'Weekly', 'small', 'Current')}
WHY = {'store': 'Counted WOD, store type → channel, status, agent, zone, state fallback', 'ret': 'Retailer enabled / suspended → counted WOD; retailer channel type',
       'emp': 'VBM headcount, attrition, new joined, promoted, state company of the VBM', 'sales': 'Vol / value sale, series, IoT, model-wise, demo exclusion, Sale active WOD',
       'rel': 'VBM of every store (mapping), VBA count → PO / NPO, dual mapping, WOD with no VBM, vacant IDs', 'visit': 'Visit coverage, frequency, minutes, coverage by sale bucket, dual-mapping tie-break',
       'inv': 'Store inventory', 'emprel': 'VBA ↔ store when missing in Store relationship', 'hbr': 'Optional fallback VBM of a retailer', 'oper': 'Operator store information', 'shop': 'Extra staff ↔ store mapping'}
RISK = {('emp', 'Resignation date'): 'Table must keep resigned employees, else attrition = 0',
        ('emp', 'First-level organisation'): 'Needed for state company of the VBM', ('emp', 'Effective date*'): 'Needed for "Promoted as VBM"; history of post changes not available',
        ('emp', 'System function marker'): 'Needed to identify VBM / VBA', ('emp', 'Sub-post'): 'Needed to identify VBM / team leader',
        ('sales', 'Statistics identification'): 'Activation table may not carry Background / System flag — confirm', ('sales', 'Machine type'): 'Needed for demo exclusion (R4)',
        ('sales', 'Warehouse type'): 'Needed for demo exclusion (R4)', ('sales', 'Sales amount'): 'Activation table may hold price only — confirm value field',
        ('sales', 'Level I area'): 'State company fallback', ('sales', 'Store type'): 'Exclusion of B2B / after-sales sales (R6)', ('sales', 'Store VBA code'): 'VBA productivity — optional',
        ('store', 'Operation status*'): 'Needed for counted WOD (suspension of business)', ('store', 'Store personnel attribute'): 'PO fallback',
        ('ret', 'Whether to suspend business'): 'Needed for counted WOD'}
def dtype(h):
    h2 = h.lower()
    if re.search(r'date|time|month', h2): return 'DATETIME' if 'time' in h2 else 'DATE'
    if re.search(r'quantity|amount|price|duration|\bage\b|years|qty', h2): return 'DECIMAL(18,2)' if re.search(r'amount|price', h2) else 'INT'
    return 'VARCHAR'
def snake(h): return re.sub(r'_+', '_', re.sub(r'[^a-z0-9]+', '_', h.lower().replace('*', ''))).strip('_')
COLMAP = {k: dict(v) for k, v in V['cols'].items()}
SAMPLE = {'store': 'store', 'rel': 'rel', 'ret': 'ret', 'emp': 'emp', 'sales': 'sales', 'inv': 'inv', 'visit': 'visit'}
def example(k, h):
    src = HR.get(SAMPLE.get(k, ''))
    if not src or h not in src[0]: return ''
    j = src[0].index(h)
    for row in src[1:40]:
        v = row[j]
        if v not in ('', None): return str(v)[:40]
    return ''

COLS = []; n = 0
for sh, k in VKS:
    ws = SPEC[sh]; tid, tname, atb, ast, pri = TB[k]
    for c in range(1, ws.max_column + 1):
        h = ws.cell(row=4, column=c).value
        if not h or ws.cell(row=5, column=c).value != 'YES': continue
        n += 1
        goes, logic, xs = ws.cell(row=6, column=c).value or '', ws.cell(row=7, column=c).value or '', ws.cell(row=8, column=c).value or ''
        wcol = COLMAP.get(k, {}).get(h) or (xs.split('·')[-1].strip() if '·' in xs else '') or snake(h)
        wcol = wcol.split('.')[-1].split(' ')[0]
        if ast.startswith('Missing'): st = 'Missing — table not in Agile BI'
        elif (k, h) in RISK: st = '⚠ Likely missing — confirm'
        else: st = 'Confirm column name'
        pr = pri if k not in ('hbr', 'oper', 'shop', 'emprel') else 'Could'
        if (k, h) in (('sales', 'Store VBA code'),): pr = 'Could'
        COLS.append(['C%03d' % n, tid, tname, SRC[k][1], h, wcol, dtype(h), example(k, h), goes, logic, atb.replace('NEW: ', '').replace('NEW (optional): ', ''), st, RISK.get((k, h), ''), pr])

# ------------------------------------------------------------------ 0 Cover
ws = sheet('0 Cover', DK); band(ws, 'VBM Dashboard — Data & Development Requirement', 'vivo India · Business Innovation (BI) · requirement to IT / developers · ' + TODAY, 8)
rows = [('Document', 'Requirement specification for the VBM Dashboard (National HO · State company · VBM level)'), ('Raised by', 'vivo Business Innovation team (HO)'), ('Raised to', 'IT — vWork data warehouse / Agile BI team, or application developer'),
        ('Version / date', 'v1.0 · ' + TODAY), ('Objective', 'Replace the monthly manual VBM dashboard (9 vWork exports + Excel VLOOKUPs + PPT) with an automated dashboard refreshed daily from vWork.'),
        ('Option A', 'Build in Agile BI (vivo India BI (Sales)) on app_vwork_indwarehouse tables — needs 3 new tables, column confirmation and 3 small upload tables.'),
        ('Option B', 'Build in another tool / the BI app with a scheduled vWork sync (DB views or API) — full logic incl. history snapshots, uploads, settings and exceptions.'),
        ('Scope', '24 state companies · 6-13 months history · 89 indicators · Manpower, Sales, V-Shield, WOD, Visit, exception lists, Final raw data table'),
        ('Reference files', 'vbm-developer-spec.xlsx (column-level logic) · vbm-agilebi-datasets.xlsx (SQL) · vbm-developer-deck.pptx (walk-through) · vbm-dashboard-excel.xlsx (working model with sample data)')]
r = grid(ws, 4, ['Item', 'Detail'], rows, [22, 120])
r += 1; note(ws, r, 'Contents', 2, DK, True, 12); r += 1
TOC = [('1 Summary', 'One-page summary: what is needed, what exists, what is missing, what stays manual'), ('2 Tables required', 'Every vWork table / master with path, Agile BI table, status, grain, key, refresh, history'),
       ('3 Columns required', 'Every vWork field needed: exact header, proposed warehouse column, type, example, use, rule, status'), ('4 Gaps & asks to IT', 'Missing tables, columns likely missing, history snapshots — the actual ask'),
       ('5 Datasets', 'The 7 datasets (Agile BI / Power BI) — purpose, grain, sources, output columns, readiness'), ('6 Dataset columns', 'Output columns of each dataset with meaning'),
       ('7 Calc fields & charts', 'Calculated fields and the visual list for the dashboard pages'), ('8 Manual uploads', 'What must be uploaded by hand, template columns, frequency, owner, how to load in each option'),
       ('3a Full vWork tables', 'Seven vWork reports wanted in Agile BI with ALL columns — path, table, refresh, KPIs enabled'), ('3b Full table columns', 'Every header of those seven tables with proposed column and type'),
       ('9 Not possible in Agile BI', 'Fields, logic and features that cannot be done (or only partly) in Agile BI, with workaround'), ('10 Feasibility by KPI', 'Every dashboard section / KPI: Agile BI now · after new tables · Option B'),
       ('11 Option B — dev scope', 'Functional & technical requirements if built in another tool with vWork sync'), ('12 Option A vs B', 'Side-by-side comparison to decide'),
       ('13 Business rules', 'The rules both options must implement'), ('14 Acceptance', 'Test values on the sample month and sign-off'), ('15 Open questions', 'Points IT / business must answer')]
r = grid(ws, r, ['Sheet', 'What it holds'], TOC, [22, 120])
r += 1; note(ws, r, 'Status colours: green = available / possible · amber = confirm / partial / manual · red = missing / not possible.', 2)

# ------------------------------------------------------------------ 1 Summary
ws = sheet('1 Summary', DK); band(ws, 'Executive summary', 'What the developer must provide — at a glance', 6)
nmust = sum(1 for c in COLS if c[13] == 'Must'); nmiss = sum(1 for c in COLS if c[11].startswith('Missing') and c[13] == 'Must'); nrisk = sum(1 for c in COLS if c[11].startswith('⚠'))
K = [('vWork tables / masters needed', '7 must + 4 optional', 'Store, Retailer, Personnel, Sale, Store relationship, Customer visit, Inventory'),
     ('Already in Agile BI', '4', 'v_td_vk_store · v_td_vk_retailer · v_td_vk_employee · v_tf_vk_d_sale_active_detail'),
     ('Missing in Agile BI (must create)', '3', 'Store relationship · Customer visit detail · Store inventory (Background)'),
     ('vWork columns required (must)', str(nmust), 'listed one by one in sheet 3 with path and proposed column name'),
     ('…of which in missing tables', str(nmiss), 'come with the 3 new tables'),
     ('…likely missing in existing tables', str(nrisk), 'must be confirmed / added (sheet 4)'),
     ('Datasets to build', '7', 'DS01-DS07 — SQL ready in vbm-agilebi-datasets.xlsx'),
     ('Indicators on the dashboard', '89', 'all ratios of summed counts — calculated fields'),
     ('Manual uploads', '3 monthly + 4 config', 'V-Shield sales, store targets, VBM mapping fix + state map, categories, store-type groups, red line %'),
     ('Full vWork tables requested (all columns)', '7', 'EMI validation · IT Ops visit details · Personnel info · Sales · Inventory · VBM Support Desk · Customer visit (sheets 3a-3b)'),
     ('Month-end history snapshots needed', '4 tables', 'Store relationship, Store status, Retailer status, Employee post — else past months change when masters change')]
r = grid(ws, 4, ['Measure', 'Count', 'Detail'], K, [40, 20, 100])
r += 1; note(ws, r, 'Readiness of each dashboard section', 3, DK, True, 12); r += 1
SEC = [('Manpower (headcount, attrition, joined)', '⚠ Partial now', 'Possible after confirming resigned staff + dates in v_td_vk_employee; vacant positions need Store relationship', 'Possible'),
       ('Sales (vol, value, ASP, productivity, series, IoT)', '⚠ Confirm', 'Possible if sale_active_detail = Background sale with demo / value fields', 'Possible'),
       ('PO vs NPO sale & WOD', '❌ Blocked', 'Needs Store relationship (VBA per store)', 'Possible'),
       ('WOD (overall, sale active %, channel)', '✅ Possible now', 'Store + Retailer + Sale', 'Possible'),
       ('WOD with no VBM / vacant / dual mapping', '❌ Blocked', 'Needs Store relationship', 'Possible'),
       ('Visit coverage, frequency, duration, by sale bucket', '❌ Blocked', 'Needs Customer visit table', 'Possible'),
       ('V-Shield & targets / achievement', 'Manual upload', 'Not in vWork — upload table', 'Manual upload screen'),
       ('Store inventory', '❌ Blocked', 'Needs inventory table', 'Possible'),
       ('Past months exactly as on month end', '❌ Not possible', 'Warehouse masters are current state — needs month-end snapshot tables', 'Possible (snapshots)'),
       ('VBM-level page for each VBM', '⚠ Partial', 'Row-level security by VBM ID must be confirmed in Agile BI', 'Possible')]
r = grid(ws, r, ['Dashboard section', 'Agile BI today', 'What it needs', 'Option B'], SEC, [40, 20, 100, 22], status_col=2)

# ------------------------------------------------------------------ 2 Tables
ws = sheet('2 Tables required', GOLD); band(ws, 'Tables required — vWork reports & master data', 'Exact vWork menu path, export file, Agile BI table and what IT must do', 14)
TR = []
for sh, k in VKS + [('', 'x')][:0]:
    tid, tname, atb, ast, pri = TB[k]; g = GRAIN[k]
    TR.append([tid, tname, SRC[k][1], SRC[k][2], atb, ast, g[0], g[1], g[2], g[3], g[4], WHY[k], sum(1 for c in COLS if c[1] == tid), pri])
TR.sort(key=lambda x: x[0])
for i, (nm, cols, fr, why) in enumerate([('V-Shield sales (manual)', 'Store code, Month, Plan type, Quantity, Amount', 'Monthly', 'V-Shield KPIs'), ('Store targets (manual)', 'Store code, Month, Device target vol / value, V-Shield target', 'Monthly', 'Achievement %'), ('VBM mapping fix (manual)', 'Store code, Final VBM ID, Remark', 'When needed', 'Dual-mapping override'), ('Config / settings (manual)', 'state map, categories, store-type groups, red line %', 'On change', 'Rules')], 12):
    TR.append(['T%02d' % i, nm, 'Not in vWork — upload', 'vbm-vwork-templates.xlsx', 'NEW: ' + DB + 'ta_vk_vbm_' + ['vshield', 'target', 'map_fix', 'config'][i - 12], 'Manual upload table — create', 'see sheet 8', cols.split(',')[0], fr, 'small', '13 months', why, '—', 'Must' if i < 14 else 'Must'])
r = grid(ws, 4, ['ID', 'Table / master', 'vWork path (menu)', 'vWork export file · sheet', 'Agile BI table (app_vwork_indwarehouse)', 'Status', 'Grain', 'Primary key', 'Refresh', 'Volume (est.)', 'History needed', 'Used for', 'Cols needed', 'Priority'],
         TR, [6, 30, 44, 34, 44, 26, 22, 22, 22, 20, 30, 46, 9, 9], 'tTables', status_col=6)

# ------------------------------------------------------------------ 3 Columns
ws = sheet('3 Columns required', GOLD); band(ws, 'Columns required — every vWork field needed', 'Exact vWork header as in the export · proposed warehouse column (snake_case) · type · example · use · rule · status in Agile BI', 14)
r = grid(ws, 4, ['Req ID', 'Table ID', 'Table / master', 'vWork path', 'vWork field (exact header)', 'Warehouse column (proposed / confirm)', 'Data type', 'Example value', 'Used for (output)', 'Logic / rule', 'Agile BI table', 'Status', 'Gap / risk note', 'Priority'],
         COLS, [7, 7, 22, 34, 26, 24, 13, 18, 30, 40, 36, 24, 34, 8], 'tColumns', status_col=12)
ws.auto_filter.ref = None

# ------------------------------------------------------------------ 4 Gaps
ws = sheet('4 Gaps & asks to IT', 'B42318'); band(ws, 'Gaps & asks to IT', 'This is the action list to raise — tables to create, columns to add or confirm, snapshots and access', 8)
G = []; g = 0
def gap(kind, item, detail, impact, ask, pri):
    global g; g += 1; G.append(['G%02d' % g, kind, item, detail, impact, ask, pri, 'Open'])
for k in ('rel', 'visit', 'inv'):
    tid, tname, atb, ast, pri = TB[k]
    cl = ', '.join(c[4] for c in COLS if c[1] == tid)
    gap('New table', tname, SRC[k][1] + ' → ' + atb.replace('NEW: ', '') + ' · columns: ' + cl, WHY[k], 'Create view in app_vwork_indwarehouse with the columns in sheet 3, daily refresh; grant read to BI users', 'Must')
for c in COLS:
    if c[11].startswith('⚠'): gap('Column (existing table)', c[2] + ' › ' + c[4], 'Proposed column ' + c[5] + ' in ' + c[10], c[12] or c[8], 'Confirm the column exists and is filled; add it if not', 'Must' if c[13] == 'Must' else 'Should')
gap('Data scope', 'Resigned employees in v_td_vk_employee', 'Keep employees with Resignation date for ≥ 13 months', 'Attrition & headcount history', 'Confirm the view does not filter Status = active', 'Must')
gap('Data scope', 'Sale = Background statistics', 'Confirm v_tf_vk_d_sale_active_detail equals Purchase-sale-stock › Sale with Statistics identification = Background (or give a column to filter)', 'Sale volume must match MIS', 'Confirm or create v_tf_vk_d_sale_report_detail with the flag', 'Must')
for t, why in [('Store relationship', 'VBM of each store in a closed month'), ('Store status / type / operation status', 'Counted WOD of a closed month'), ('Retailer status / suspend', 'Counted WOD of a closed month'), ('Employee post / sub-post / organisation', 'VBM count & state in a closed month; "Promoted from VBM to upper level"')]:
    gap('History snapshot', t + ' — month-end snapshot', 'Monthly snapshot table (snapshot_month + all columns) taken on the last day of the month', why, 'Create ta_vk_vbm_snap_* tables or SCD history', 'Must')
gap('Upload tables', 'V-Shield, targets, mapping fix, config', '4 small tables loaded from Excel templates (sheet 8)', 'V-Shield KPIs, achievement, dual override, rules', 'Create tables + give BI an upload route (Agile BI Excel dataset or IT load)', 'Must')
gap('Access', 'Row-level security', 'State BI users see own state; VBM sees own stores', 'Data privacy', 'Confirm Agile BI row permissions by state_co / employee_id', 'Should')
gap('Master', 'EOL flag per model', 'Product master EOL flag (SCM to declare) — requirement R9', 'EOL analysis', 'Add eol_flag to product master or upload list', 'Could')
gap('Master', 'Post-change history', 'Employee post change log (from → to, effective date)', 'Promoted as VBM / Promoted from VBM', 'Expose post history table from Personnel', 'Should')
r = grid(ws, 4, ['Gap ID', 'Type', 'Item', 'Detail', 'Impact if not done', 'Ask to IT', 'Priority', 'Status'], G, [7, 20, 34, 60, 34, 46, 9, 9], 'tGaps')

# ------------------------------------------------------------------ 5 Datasets
ws = sheet('5 Datasets', '13693F'); band(ws, 'Datasets to create (Agile BI / Power BI)', 'SQL for each is ready in vbm-agilebi-datasets.xlsx and in the Agile BI SQL helper › VBM tab', 9)
TBN = {'store': 'v_td_vk_store', 'ret': 'v_td_vk_retailer', 'emp': 'v_td_vk_employee', 'sale': 'v_tf_vk_d_sale_active_detail', 'rel': 'store_relationship (NEW)', 'visit': 'customer_visit (NEW)', 'inv': 'store_inventory (NEW)'}
USEP = {'DS01': 'Manpower page, KPI cards, attrition control', 'DS02': 'Store base table, drill-down, source of DS03/DS07', 'DS03': 'All Sales / WOD / Visit KPIs, rankings, Final raw data', 'DS04': 'VBM table (state & VBM page)', 'DS05': 'Exception list — dual mapping', 'DS06': 'Exception list — WOD with no VBM / vacant ID', 'DS07': 'Mix charts (PO/NPO, channel, series)'}
DSR = []
for d in V['datasets']:
    code = d['name'][:4]; tabs = d['tables'] if isinstance(d['tables'], list) else [d['tables']]
    blocked = [t for t in tabs if t in V['missing']]
    rd = '✅ Ready (confirm columns)' if not blocked else '❌ Blocked — needs ' + ', '.join(TBN[t] for t in blocked)
    if code == 'DS01': rd = '⚠ Ready for headcount; vacant needs store_relationship'
    DSR.append([code, d['name'], d['what'], d['grain'], ', '.join(TBN.get(t, t) for t in tabs), USEP.get(code, ''), 'Daily (night) — running + last month', rd, 'vbm-agilebi-datasets.xlsx › ' + code + ' SQL'])
r = grid(ws, 4, ['Code', 'Dataset name', 'What it returns', 'Grain', 'Source tables', 'Used on dashboard', 'Refresh', 'Readiness', 'SQL location'], DSR, [7, 30, 50, 16, 46, 34, 20, 34, 28], 'tDatasets', status_col=8)
r += 1; note(ws, r, 'Every query starts with a "STEP 1" block mapping warehouse column names → names used below; only the left names need changing once IT confirms the columns.', 9)

# ------------------------------------------------------------------ 6 Dataset columns
ws = sheet('6 Dataset columns', '13693F'); band(ws, 'Dataset output columns', 'Field list of each dataset — use these as dimensions / measures in Agile BI', 5)
SSC = {}
for row in SPEC['6 Out State summary'].iter_rows(min_row=5, values_only=True):
    if row[3] and str(row[3]).startswith('DS'): SSC[str(row[3]).split('.')[1]] = row[0]
SBL = {}
for row in SPEC['4 Out Store base'].iter_rows(min_row=5, values_only=True):
    if row[3]: SBL[row[3]] = (row[0], row[1])
OUT = {'DS01': [('month', 'dim', 'YYYY-MM'), ('state_co', 'dim', 'State company'), ('category', 'dim', 'A / B / C'), ('vbm_count', 'measure', 'VBMs on roll at month end'), ('vbm_count_month_start', 'measure', 'VBMs on roll at month start'), ('attrition', 'measure', 'VBMs with resignation date in month'), ('new_joined', 'measure', 'VBMs with first date on board in month'), ('promoted_as_vbm', 'measure', 'VBM post effective in month, joined earlier')],
       'DS05': [('store_code', 'dim', 'Store'), ('store_name', 'dim', ''), ('store_type', 'dim', ''), ('vbms_on_store', 'measure', 'number of VBMs mapped'), ('vbms', 'text', 'ID · name (relationship source) of each VBM')],
       'DS06': [('store_code', 'dim', ''), ('store_name', 'dim', ''), ('store_type', 'dim', ''), ('zone_name', 'dim', ''), ('state_name', 'dim', ''), ('vbm_id', 'dim', 'vacant ID if any'), ('vbm_name', 'dim', ''), ('issue', 'dim', 'No VBM / Vacant ID')],
       'DS07': [('mo', 'dim', 'month'), ('state_co', 'dim', ''), ('mix_type', 'dim', 'PO / NPO · Channel · Series'), ('mix_value', 'dim', 'e.g. PO, GT, Y'), ('vol', 'measure', 'units')]}
DS02c = ['month', 'state_co', 'category', 'store_code', 'store_name', 'agent_name', 'retailer_code', 'store_type', 'channel_group', 'store_status', 'operation_status', 'retailer_status', 'is_suspend_business', 'excluded_type', 'counted_wod', 'vbm_id', 'vbm_name', 'vbms_on_store', 'vacant_id', 'vba_count', 'po_store', 'vol', 'val', 'ser_x', 'ser_v', 'ser_s', 'ser_y', 'ser_t', 'ser_iqoo', 'iot_buds', 'iot_watch', 'sale_wod', 'visits', 'visit_min', 'visited', 'sale_bucket', 'inventory', 'zone_name']
OUT['DS02'] = [(c, 'measure' if c in ('vol', 'val', 'visits', 'visit_min', 'vba_count', 'inventory') or c.startswith(('ser_', 'iot_')) else 'flag' if c in ('counted_wod', 'excluded_type', 'vacant_id', 'po_store', 'sale_wod', 'visited') else 'dim', (SBL.get(c, ('', ''))[1] or '')) for c in DS02c]
s3 = V['datasets'][2]['sql']; a3 = [m for m in re.findall(r'AS\s+([a-z_0-9]+)', s3[s3.lastIndexOf('SELECT') if False else s3.rfind('SELECT'):], re.I)]
OUT['DS03'] = [('month', 'dim', ''), ('state_co', 'dim', ''), ('category', 'dim', '')] + [(c, 'measure', SSC.get(c, '')) for c in a3 if c not in ('month', 'category')]
s4 = V['datasets'][3]['sql']; a4 = re.findall(r'AS\s+([a-z_0-9]+)', s4[s4.rfind('SELECT'):], re.I)
MBL = {'mapped_vba': 'VBAs in the VBM\'s stores', 'mapped_wod': 'counted WOD mapped to the VBM', 'active_wod': 'of those with sale', 'wod_coverage_pct': 'active ÷ mapped', 'wod_visited': 'mapped WOD visited', 'visit_pct': 'visited ÷ mapped', 'overall_visits': 'visits', 'visit_minutes': 'minutes', 'minutes_per_visit': '', 'exclusive_wod': '', 'gt_wod': '', 'lka_rka_wod': '', 'nka_wod': '', 'sale_vol': '', 'sale_val': '', 'asp': 'val ÷ vol'}
OUT['DS04'] = [('month', 'dim', ''), ('state_co', 'dim', ''), ('vbm_id', 'dim', ''), ('vbm_name', 'dim', '')] + [(c, 'measure', MBL.get(c, '')) for c in a4 if c != 'month']
DC = []
for d in V['datasets']:
    code = d['name'][:4]
    for c in OUT.get(code, []): DC.append([code, d['name'], c[0], c[1], c[2]])
r = grid(ws, 4, ['Code', 'Dataset', 'Column', 'Role', 'Meaning'], DC, [7, 32, 26, 10, 70], 'tDsCols')

# ------------------------------------------------------------------ 7 Calc & charts
ws = sheet('7 Calc fields & charts', '13693F'); band(ws, 'Calculated fields & visuals', 'Indicators = ratios of summed counts (never average state percentages)', 8)
r = grid(ws, 4, ['Indicator', 'Dataset', 'Calculated field (Agile BI)', 'Format'], [[c[0], c[1], c[2], {'n': 'number', '%': 'percent', 'd': '1 decimal', 'inr': '₹'}.get(c[3], c[3])] for c in V['calc']], [36, 12, 60, 12])
r += 1; note(ws, r, 'Visual list (page · visual · chart type · dataset · dimension · measure · series · filter / note)', 8, DK, True, 12); r += 1
r = grid(ws, r, ['Page', 'Visual', 'Chart type', 'Dataset', 'Dimension (X)', 'Measure (Y)', 'Series / legend', 'Filter / note'], V['charts'], [14, 36, 24, 12, 22, 30, 18, 34])
ws.freeze_panes = 'A5'

# ------------------------------------------------------------------ 8 Manual uploads
ws = sheet('8 Manual uploads', 'B7791F'); band(ws, 'Manual uploads — what cannot come from vWork', 'Needed in both options until the data exists in vWork', 11)
MU = [['U01', 'V-Shield sales', 'Store code · Month (YYYY-MM) · Plan type · Quantity · Amount · V-Shield partner mapped', 'store × month × plan', 'Monthly, by day 2', 'State BI', 'Not in vWork (partner data)', 'PO / NPO / overall V-Shield, V-Shield WOD %, attach %, productivity', 'Agile BI Excel dataset if allowed, else IT loads to ta_vk_vbm_vshield', 'Upload screen with validation', 'When V-Shield sales are sent to vWork'],
      ['U02', 'Store targets', 'Store code · Month · Store Device Target Volume · Store Device Target Value · Store V-Shield Target Volume', 'store × month', 'Monthly, by day 1', 'State BI / Sales ops', 'Targets not kept per store in vWork', 'Sell-out potential & achievement %, V-Shield potential & achievement', 'Same as U01 → ta_vk_vbm_target', 'Upload screen', 'If targets are maintained in vWork'],
      ['U03', 'VBM mapping fix', 'Store code · Final VBM ID · Remark', 'store', 'When needed', 'State BI', 'Override until the dual mapping is corrected in vWork', 'Kept VBM of dual-mapped stores', 'ta_vk_vbm_map_fix (small)', 'Upload screen / edit grid', 'When vWork blocks two VBMs per store'],
      ['U04', 'State company mapping', 'Text pattern (organisation / area) → state code', 'rule', 'When orgs change', 'HO BI', 'vWork organisation names differ from the 24 state companies', 'State of every VBM / store', 'Mapping table ta_vk_vbm_state_map (or CASE in SQL)', 'Settings screen', '—'],
      ['U05', 'State categories', 'State code → A / B / C', 'state', 'Yearly', 'HO', 'Business grouping', 'Category filter, A / B / C rows', 'ta_vk_vbm_config (or CASE)', 'Settings screen', '—'],
      ['U06', 'Store-type groups', 'Store type → GT / NMT / RMT / EXC / EXCLUDE', 'store type', 'When vWork adds a type', 'HO', 'Business grouping (R2, R3, R8)', 'Counted WOD, channel WOD / sale', 'ta_vk_vbm_config (or CASE)', 'Settings screen', '—'],
      ['U07', 'Attrition red line %', 'number (now 4.5%)', 'single value', 'Yearly', 'HO VBM team', 'Business target', 'Attrition control (red / green line, status)', 'Parameter / calc field constant', 'Settings screen', '—'],
      ['U08', 'EOL model list (optional)', 'Model · EOL from month', 'model', 'Monthly', 'SCM', 'EOL not declared in vWork (R9)', 'EOL sale analysis', 'ta_vk_vbm_eol', 'Upload screen', 'When product master has EOL flag'],
      ['U09', 'VBM promoted to upper level (optional)', 'Employee ID · Month · New post', 'employee × month', 'Monthly', 'HR / State BI', 'No post-change history in warehouse', 'Promoted from VBM to upper level', 'ta_vk_vbm_promotion', 'Upload or derive from snapshots', 'When post history table exists']]
r = grid(ws, 4, ['ID', 'Upload', 'Columns (template)', 'Grain', 'Frequency', 'Owner', 'Why manual', 'Feeds', 'How in Agile BI (Option A)', 'How in Option B', 'Can stop when'], MU, [6, 24, 46, 16, 16, 16, 30, 36, 34, 22, 26], 'tUploads')
r += 1; note(ws, r, 'Templates: vbm-vwork-templates.xlsx (sheets V-Shield sales, Store targets, VBM mapping fix). Validation: store code exists, month = YYYY-MM, numbers ≥ 0, one row per key.', 11)

# ------------------------------------------------------------------ 9 Not possible
ws = sheet('9 Not possible in Agile BI', 'B42318'); band(ws, 'What cannot be done (or only partly) in Agile BI', 'Fields / logic / features — reason and workaround', 7)
NP = [['N01', 'Any KPI using VBM mapping (PO/NPO, VBM mapped WOD, WOD with no VBM, vacant ID WOD, dual mapping, VBM base)', 'Field / dataset', '❌ Not possible until T05', 'Store relationship table not in warehouse', 'Create T05 (sheet 4 G01)', 'Possible'],
      ['N02', 'Visit coverage, frequency, duration, coverage by sale bucket; dual-mapping tie-break by visits', 'Field / dataset', '❌ Not possible until T06', 'Customer visit table not in warehouse', 'Create T06', 'Possible'],
      ['N03', 'Store inventory', 'Field', '❌ Not possible until T07', 'Inventory table not in warehouse', 'Create T07', 'Possible'],
      ['N04', 'V-Shield KPIs, store targets, achievement %', 'Field', 'Manual upload', 'Data not in vWork', 'Upload tables U01 / U02', 'Upload screen'],
      ['N05', 'Past months exactly as they were (VBM mapping, store status, retailer status, employee post at month end)', 'Logic', '❌ Not possible', 'Warehouse masters show today\'s state; Agile BI cannot take snapshots itself', 'IT month-end snapshot tables (G-history) — else past months are rebuilt with today\'s masters', 'Possible (own snapshot job)'],
      ['N06', 'Promoted from VBM to upper level', 'Field', '❌ Not possible', 'Needs post history; only current post and one effective date exist', 'Post history table or upload U09', 'Possible with snapshots'],
      ['N07', 'Promoted as VBM (exact)', 'Field', '⚠ Partial', 'Uses Effective date of current post — misses later changes', 'Snapshots / post history', 'Possible'],
      ['N08', 'Editable settings (state map, categories, store-type groups, red line %)', 'Feature', '⚠ Partial', 'Agile BI users cannot edit rules; rules are fixed in SQL CASE', 'Config table maintained by IT or Excel dataset', 'Settings screen'],
      ['N09', 'Uploading Excel by state users with validation', 'Feature', '⚠ Confirm', 'Depends on Agile BI Excel-dataset feature and permissions', 'IT loads monthly files', 'Upload screen'],
      ['N10', 'One-VBM-per-store rule with manual override and exception workflow (mark fixed, remarks)', 'Feature', '⚠ Partial', 'Rule possible in SQL (window function); workflow / remarks not', 'Mapping fix upload U03', 'Possible'],
      ['N11', 'Month freeze after day 3 / audit of reruns', 'Feature', '❌ Not possible', 'Datasets always re-query live tables', 'Monthly result table written by IT job', 'Possible'],
      ['N12', 'Final raw data layout (indicator rows × 6-month columns per state) exported as Excel', 'Feature', '⚠ Partial', 'Pivot possible; exact Excel layout / multi-sheet pack not', 'Use the Excel dashboard on exported DS03', 'Possible'],
      ['N13', 'VBM-level page where each VBM sees only own stores', 'Feature', '⚠ Confirm', 'Needs row-level security by employee ID', 'Confirm Agile BI permission model', 'Possible'],
      ['N14', 'EOL analysis', 'Field', '❌ Not possible', 'EOL not in vWork', 'Upload U08 / SCM flag', 'Upload'],
      ['N15', 'Very large detail (2M+ sale rows × 13 months) in one dataset', 'Performance', '⚠ Partial', 'Query time limits', 'Aggregate to store × month (DS02) as a scheduled extract', 'Pre-aggregated tables'],
      ['N16', 'Phone app experience (BI-app home, gauge, bottom menu, offline)', 'Feature', '⚠ Partial', 'Agile BI layout is fixed', 'Keep BI app / HTML for mobile, Agile BI for desktop', 'Possible']]
r = grid(ws, 4, ['ID', 'Item', 'Type', 'Agile BI status', 'Reason', 'Workaround', 'Option B'], NP, [6, 56, 14, 24, 46, 46, 22], 'tNotPossible', status_col=4)

# ------------------------------------------------------------------ 10 Feasibility by KPI
ws = sheet('10 Feasibility by KPI', '5B7FA6'); band(ws, 'Feasibility of every indicator', 'Which tables each indicator needs and whether Agile BI can build it today', 8)
need_rel = re.compile(r'PO_|NPO|UNMAPPED|VACANT|DUAL'); need_vis = re.compile(r'VISIT|_COV|_FREQ|_DPV|^DUR|VISITED|VISITS'); need_up = re.compile(r'^VS|PO_VS|NPO_VS|TGT|ACH'); need_inv = re.compile(r'^INV')
FK = []
for row in SPEC['7 Indicators'].iter_rows(min_row=5, values_only=True):
    if not row[0]: continue
    code = row[1]; tabs = []
    if re.match(r'^(VBM|ATTR|JOIN|PROM|PROD)', code): tabs += ['Personnel']
    if re.match(r'^(VOL|VAL|ASP|PROD|PO_SHARE|NPO_SHARE|GT_U|NMT_U|RMT_U|EXC_U|CH_U|SER|BUDS|WATCH|SALE_WOD|ACH|VS_ATTACH|VS_PROD)', code): tabs += ['Sale']
    if re.search(r'WOD|_COV|SHARE|_U$|NO_MASTER', code): tabs += ['Store', 'Retailer']
    if need_rel.search(code) or code in ('VACANT',) or code.startswith('PO') or code.startswith('NPO'): tabs += ['Store relationship']
    if need_vis.search(code): tabs += ['Customer visit']
    if re.match(r'^B\d', code): tabs += ['Sale', 'Store']
    if need_up.search(code) or code.startswith('VS'): tabs += ['Upload (V-Shield / targets)']
    if need_inv.search(code): tabs += ['Inventory']
    if code == 'PROM_OUT': tabs += ['Post history']
    tabs = list(dict.fromkeys(tabs))
    if 'Post history' in tabs: st = '❌ Not possible (needs post history)'
    elif any(t in tabs for t in ('Store relationship', 'Customer visit', 'Inventory')): st = '❌ Blocked — needs ' + ', '.join(t for t in tabs if t in ('Store relationship', 'Customer visit', 'Inventory'))
    elif any(t.startswith('Upload') for t in tabs): st = 'Manual upload needed'
    elif 'Personnel' in tabs: st = '⚠ Possible — confirm resigned staff & dates'
    else: st = '✅ Possible now (confirm columns)'
    FK.append([code, row[0], row[3], ', '.join(tabs), row[4] or '', st, 'Possible' if 'Post history' not in tabs else 'Possible with snapshots'])
r = grid(ws, 4, ['Code', 'Indicator', 'Formula / logic', 'Tables needed', 'Agile BI calc field', 'Agile BI status', 'Option B'], FK, [16, 30, 64, 36, 36, 32, 18], 'tKpi', status_col=6)

# ------------------------------------------------------------------ 11 Option B
ws = sheet('11 Option B — dev scope', '3A2B0D'); band(ws, 'Option B — build in another tool with live vWork sync', 'Functional and technical requirement for the developer', 6)
OB = [('Data access', 'B01', 'Read access to the vWork DB (read replica / views) or REST APIs for tables T01-T07 (sheet 2)', 'Must', 'Incremental by updated time for sale and visit; full for masters'),
      ('Data access', 'B02', 'Service account, IP allow-list, no personal credentials in code', 'Must', 'Security'),
      ('Sync jobs', 'B03', 'job_extract_masters 01:00 · job_extract_sales 01:30 · job_extract_visits_inventory 01:30 · job_build_month 02:30 + after each upload', 'Must', 'Idempotent, load_id, retry 3×, alert on failure'),
      ('Sync jobs', 'B04', 'Month-end snapshot of Store relationship, Store / Retailer status, Employee post', 'Must', 'Last day 23:30'),
      ('Sync jobs', 'B05', 'Month close on day 3 of next month; HO can re-open with reason (audit log)', 'Should', ''),
      ('Rules engine', 'B06', 'Implement rules R1-R12 (sheet 13) exactly as reference engine netlify/lib/vbm-vw.mjs', 'Must', 'Same numbers as Excel model on sample data'),
      ('Data model', 'B07', 'stg_* (staging) · cfg_settings · map_store_vbm · base_store_month · base_vbm_month · sum_state_month · ex_* · v_indicators', 'Must', 'See developer spec sheet 11'),
      ('Uploads', 'B08', 'Upload screens for U01-U03 with template download, column check, preview, error rows, who / when', 'Must', 'State BI = own state'),
      ('Settings', 'B09', 'HO settings screen for U04-U07 with audit log', 'Must', ''),
      ('Dashboard', 'B10', 'National · State · VBM pages: Home (gauge, stat boxes, KPI cards with MoM & sparkline), Manpower, Sales, V-Shield, WOD & Visit, Tables', 'Must', 'BI-app style — see vbm-dashboard.html'),
      ('Dashboard', 'B11', 'Filters: month, category A/B/C, state; every card shows its formula', 'Must', ''),
      ('Exceptions', 'B12', 'Lists: dual mapping, WOD with no VBM, WOD on vacant ID, stores not in master; export', 'Must', ''),
      ('Export', 'B13', 'Excel pack: Final raw data, Summary Data, Store base, Manpower base, exceptions', 'Must', 'Same layout as the Excel dashboard'),
      ('API', 'B14', 'GET summary / state VBMs / state stores (paged) / exceptions / export; POST uploads; PUT settings', 'Must', 'See developer spec sheet 12'),
      ('Security', 'B15', 'Roles: HO (all), State BI (own state), VBM (own stores); SSO with vWork / BI app login', 'Must', ''),
      ('Performance', 'B16', 'Dashboard open < 3 s; daily build < 30 min nationally; 13 months history', 'Must', ''),
      ('Quality', 'B17', 'Reconcile one closed month with MIS manual dashboard (± 0 on counts)', 'Must', 'Sheet 14'),
      ('Ops', 'B18', 'Job monitor, last refresh time on dashboard, failure alert mail to BI', 'Should', ''),
      ('Mobile', 'B19', 'Works in the BI Android app (WebView) and web portal, same data', 'Must', '')]
r = grid(ws, 4, ['Area', 'Req ID', 'Requirement', 'Priority', 'Notes'], OB, [16, 8, 90, 10, 44], 'tOptB')

# ------------------------------------------------------------------ 12 A vs B
ws = sheet('12 Option A vs B', '3A2B0D'); band(ws, 'Option A (Agile BI) vs Option B (own tool with vWork sync)', 'Use to decide the route', 4)
AB = [('IT effort', '3 new warehouse views + column checks + 4 small upload tables', 'Full pipeline, data model, UI, API, security'),
      ('Time to first dashboard', '2-3 weeks after tables are opened', '6-8 weeks'),
      ('KPIs possible', '~80 of 89 (no post history, no exact past-month mapping without snapshots)', 'All 89 + exceptions workflow'),
      ('Past months', 'Recomputed with today\'s masters unless IT adds snapshots', 'Frozen month-end snapshots'),
      ('Manual uploads', 'Through IT / Excel dataset (confirm)', 'Self-service upload screens'),
      ('Settings / rules', 'Fixed in SQL; change via IT', 'HO settings screen'),
      ('Mobile', 'Agile BI mobile view', 'BI app home style (gauge, bottom menu)'),
      ('Access control', 'Agile BI permissions (confirm row level)', 'HO / State / VBM roles'),
      ('Cost / maintenance', 'Low — uses existing platform', 'Medium — own jobs and hosting'),
      ('Recommendation', 'Start with A for HO (fast), ask IT for T05-T07 + snapshots now', 'Move to B if state / VBM self-service and uploads are needed')]
r = grid(ws, 4, ['Point', 'Option A — Agile BI', 'Option B — own tool + vWork sync'], AB, [24, 70, 70])

# ------------------------------------------------------------------ 13 Rules
ws = sheet('13 Business rules', '9A7A22'); band(ws, 'Business rules — both options', 'From the MIS requirement list plus rules needed to match the manual dashboard', 5)
RU = [list(x)[:5] for x in SPEC['8 Business rules'].iter_rows(min_row=5, values_only=True) if x[0]]
r = grid(ws, 4, ['#', 'Requirement', 'Rule', 'Setting', 'Exception output'], RU, [6, 40, 80, 32, 34])

# ------------------------------------------------------------------ 14 Acceptance
ws = sheet('14 Acceptance', '13693F'); band(ws, 'Acceptance criteria & sign-off', 'Expected values on the sample data (vbm-dashboard-excel.xlsx) — the build must reproduce them; then reconcile one real closed month', 5)
AC = [list(x)[:5] for x in SPEC['13 Test cases'].iter_rows(min_row=5, values_only=True) if x[0]]
r = grid(ws, 4, ['#', 'Scope', 'Indicator', 'Expected', 'How to check'], AC, [5, 22, 36, 14, 70])
r += 1; note(ws, r, 'Go-live criteria: (1) all tests above pass on sample data · (2) one real closed month matches the MIS manual dashboard for VBM count, attrition, Vol, Val, WOD, Sale WOD %, Visit coverage in all 24 states · (3) refresh runs 5 days in a row without failure.', 5); r += 2
r = grid(ws, r, ['Role', 'Name', 'Sign-off', 'Date', 'Remarks'], [['Business owner (BI HO)', '', '', '', ''], ['VBM team', '', '', '', ''], ['IT / Data warehouse', '', '', '', ''], ['Developer', '', '', '', '']], [5, 22, 36, 14, 70])

# ------------------------------------------------------------------ 15 Open questions
ws = sheet('15 Open questions', '9AA0B8'); band(ws, 'Open questions', 'To be answered before build', 5)
OQ = [list(x)[:4] + ['Open'] for x in SPEC['14 Open points'].iter_rows(min_row=5, values_only=True) if x[0]]
OQ += [[len(OQ) + 1, 'Does v_td_vk_employee keep resigned employees and their resignation date?', 'Attrition', 'IT', 'Open'],
       [len(OQ) + 2, 'Can BI users upload Excel as an Agile BI dataset, with state-wise permission?', 'Manual uploads in Option A', 'IT', 'Open'],
       [len(OQ) + 3, 'Can IT schedule month-end snapshot tables in app_vwork_indwarehouse?', 'Correct history', 'IT', 'Open'],
       [len(OQ) + 4, 'Is ta_vk_vbm_query_detail (existing) a VBM / store relationship extract? Which columns?', 'May replace T05', 'IT', 'Open']]
r = grid(ws, 4, ['#', 'Question', 'Why it matters', 'Owner', 'Status'], OQ, [5, 80, 34, 14, 10], 'tOpen')

for w in wb.worksheets: w.sheet_view.zoomScale = 90
wb.save(R + 'vbm-agilebi-requirement.xlsx'); print('saved', len(COLS), 'columns', len(G), 'gaps', len(FK), 'kpis')

# ------------------------------------------------------------------ 16 / 17 full vWork tables with all columns
exec(open(R + 'tools/vbm_fulltables.py').read().split("if __name__")[0])
ws = sheet('3a Full vWork tables', '5B7FA6'); band(ws, 'Full vWork tables required in Agile BI — ALL columns', 'Seven vWork reports / masters to be made available in app_vwork_indwarehouse with every column (sheet 17), refreshed daily — base for multiple KPIs & datasets', 11)
FT = [[t['id'], t['name'], t['path'], DB + t['table'], t['status'], t['grain'], t['key'], t['refresh'], t['n'], t['nx'], t['kpi']] for t in FULL]
r = grid(ws, 4, ['ID', 'vWork report / master', 'vWork path', 'Agile BI table (proposed)', 'Status', 'Grain', 'Primary key', 'Refresh', 'Columns required', 'Columns excluded (personal data)', 'KPIs / datasets it enables'], FT, [6, 28, 46, 44, 26, 24, 24, 26, 10, 12, 70], 'tFull', status_col=5)
r += 1
for t in ('Note 1 — "Visit details" under Report › IT Operations is vWork / vMessage page usage (who opened which menu, how often). It gives app-adoption KPIs; store visits by VBMs come from Customer › Customer Visit (F07). Both are requested.',
          'Note 2 — Personnel info: 18 personal fields (address, UAN / ESIC, certificate & mobile number, date of birth, religion, ethnicity, marital / fertility status, height …) are not needed for any KPI and are marked "Exclude / mask" for data privacy. Age, gender and tenure are kept.',
          'Note 3 — Sales: request both Statistics identification = System and Background with the flag as a column, plus Sales upload time, so one table serves sell-out, VBA productivity and demo / refurbished exclusion.',
          'Note 4 — Field names marked "(confirm)" were cut off in the screenshots or sit below the visible part of the export dialog; IT to take the exact list from the export.'):
    note(ws, r, t, 11); ws.row_dimensions[r].height = 30; r += 1
ws = sheet('3b Full table columns', '5B7FA6'); band(ws, 'Column list of the full vWork tables', 'Every vWork header (as in the export) · proposed warehouse column · data type · request', 7)
FC = [[t['id'], t['name'], i + 1, row[0], row[1], row[2], row[3]] for t in FULL for i, row in enumerate(t['rows'])]
r = grid(ws, 4, ['Table', 'vWork report', '#', 'vWork header (exact)', 'Warehouse column (proposed)', 'Data type', 'Request'], FC, [7, 30, 5, 44, 40, 12, 44], 'tFullCols')
for i, row in enumerate(FC, 5):
    c = ws.cell(row=i, column=7)
    if row[6].startswith('Exclude'): c.fill = PatternFill('solid', fgColor=RED)
    elif row[6].startswith('Confirm'): c.fill = PatternFill('solid', fgColor=AMB)

# ------------------------------------------------------------------ one-page summary (first sheet)
ws = wb.create_sheet('★ One-page summary', 0); ws.sheet_properties.tabColor = 'B42318'; ws.sheet_view.showGridLines = False
ws.page_setup.orientation = 'landscape'; ws.page_setup.paperSize = ws.PAPERSIZE_A4; ws.page_setup.fitToWidth = 1; ws.page_setup.fitToHeight = 1; ws.sheet_properties.pageSetUpPr.fitToPage = True
ws.page_margins.left = ws.page_margins.right = 0.3; ws.page_margins.top = ws.page_margins.bottom = 0.4
band(ws, 'VBM Dashboard — key requirements from IT / developer', 'One-page summary · vivo BI HO · ' + TODAY + ' · details in the other sheets of this file', 7)
ONE = [
 ('1', 'Create Store relationship table', 'v_td_vk_store_relationship ← Homepage › Store › Store relationship. Columns: Store code, Employee ID, Name, Sub-post, System function marker, Relationship source', 'VBM of each store, VBA (PO/NPO), dual mapping, no-VBM & vacant WOD', 'Must', 'A + B'),
 ('2', 'Create Customer visit table', 'v_tf_vk_customer_visit ← Homepage › Customer › Customer Visit. Columns: Store code, Visitor job No., System function marker, Sub-post, Valid visit?, Visit duration (min), Check-in time', 'Visit coverage, frequency, minutes, bucket coverage', 'Must', 'A + B'),
 ('3', 'Create Store inventory table', 'v_tf_vk_store_inventory ← Report › Purchase-sale-stock details › Inventory › Background inventory. Columns: Store code, Model, Quantity, Inventory type, Category, Inventory date', 'Store inventory', 'Must', 'A + B'),
 ('4', 'Confirm / add employee fields', 'v_td_vk_employee must keep RESIGNED staff (13 months) with: First date on board, Resignation date, Effective date, Standard post title, Sub-post, System function marker, First-level organisation', 'VBM count, attrition, new joined, promoted, state of VBM', 'Must', 'A + B'),
 ('5', 'Confirm / add sale fields', 'v_tf_vk_d_sale_active_detail = Sale report (Statistics identification = Background) with: Quantity, Sales date, Store code, Category, Product series, Brand, Model, Machine type, Warehouse type, Sales amount, Retail guide price, Level I area, Store type', 'Vol, value, series, IoT, demo & B2B exclusion', 'Must', 'A + B'),
 ('6', 'Confirm / add store & retailer fields', 'v_td_vk_store: Store code, Store status, Operation status, Store Type, Retailer Code, Agent, Zone, State, Store personnel attribute · v_td_vk_retailer: Retailer code, Status, Whether to suspend business, Channel type', 'Counted WOD, channel group (GT/NKA/RKA/LKA/EKA/Experience)', 'Must', 'A + B'),
 ('7', 'Month-end snapshots', 'Monthly copy (last day) of Store relationship, Store status/type, Retailer status, Employee post — 13 months', 'Past months stay as they were at month end', 'Must', 'A + B'),
 ('8', 'Manual upload tables', 'ta_vk_vbm_vshield (Store code, Month, Plan type, Qty, Amount) · ta_vk_vbm_target (Store code, Month, Device target vol/val, V-Shield target) · ta_vk_vbm_map_fix (Store code, Final VBM ID, Remark) + monthly upload route', 'V-Shield KPIs, achievement %, dual-mapping override', 'Must', 'A + B'),
 ('9', 'Config / mapping table', 'ta_vk_vbm_config: state map rules → 24 state companies, A/B/C category, store type → GT/NMT/RMT/EXC/EXCLUDE, attrition red line 4.5%', 'Rules without changing SQL', 'Must', 'A + B'),
 ('10', 'Daily refresh', 'All tables refreshed nightly (masters full, sale & visit incremental); dashboard shows last refresh time', 'Daily dashboard, no manual exports', 'Must', 'A + B'),
 ('11', 'Business rules', 'One VBM per store (active → store-bound → most visits → lowest ID) · exclude B2B / after-sales / operator / service centre / others · exclude demo · Background sale only · vacant ID = "Vacant" in ID/name · ratios = sum of counts', 'Numbers match the MIS manual dashboard', 'Must', 'A + B'),
 ('12', 'Build 7 datasets in Agile BI', 'DS01 Manpower · DS02 Store base · DS03 State summary · DS04 VBM base · DS05 Dual mapping · DS06 WOD without VBM · DS07 Sale mix — SQL ready in vbm-agilebi-datasets.xlsx', 'All 89 indicators and charts', 'Must', 'A'),
 ('13', 'Access control', 'HO = all states · State BI = own state · VBM = own stores (row-level security)', 'Data privacy', 'Should', 'A + B'),
 ('14', 'Option B only — app build', 'vWork read access (DB views / API, service account) · sync jobs · upload & settings screens · National / State / VBM pages in BI-app style · exception lists · Excel export · API', 'Full self-service dashboard in the BI app & web', 'Must (B)', 'B'),
 ('15', 'Full vWork tables — all columns', 'EMI validation detail · IT Operations Visit details (app usage) · Personnel info · Sales · Inventory · VBM Support Desk · Customer visit → app_vwork_indwarehouse with all columns (sheets 3a-3b), daily', 'Base for many more KPIs: EMI share, app adoption, tickets & SLA, stock days, visit quality', 'Must', 'A + B'),
 ('16', 'Go-live check', 'Sample tests pass + one closed month matches MIS manual dashboard in all 24 states (VBM count, attrition, Vol, Val, WOD, Sale WOD %, Visit coverage) + 5 clean daily refreshes', 'Sign-off', 'Must', 'A + B')]
grid(ws, 4, ['#', 'Requirement', 'Exact tables / columns / scope', 'Why (dashboard use)', 'Priority', 'Option'], ONE, [4, 26, 92, 34, 9, 9])
for r in range(5, 5 + len(ONE)):
    ws.row_dimensions[r].height = 40
    ws.cell(row=r, column=2).font = Font(bold=True, size=10, color='3A2B0D')
    p = ws.cell(row=r, column=5); p.font = Font(bold=True, size=9.5, color='FFFFFF' if p.value.startswith('Must') else DK)
    p.fill = PatternFill('solid', fgColor='B42318' if p.value.startswith('Must') else 'E3C46B'); p.alignment = Alignment(horizontal='center', vertical='top')
r = 5 + len(ONE) + 1
note(ws, r, 'Without items 1-3 only WOD, Sales and headcount KPIs can be built (34 of 89). V-Shield and targets stay manual until they exist in vWork. Option A = Agile BI · Option B = own tool / BI app with vWork sync.', 6, '3A2B0D')
ws.row_dimensions[r].height = 30
ws.print_area = 'A1:F%d' % r
order = ['★ One-page summary', '0 Cover', '1 Summary', '2 Tables required', '3 Columns required', '3a Full vWork tables', '3b Full table columns']
wb._sheets = [wb[n] for n in order] + [w for w in wb._sheets if w.title not in order]
wb.active = 0
wb.save(R + 'vbm-agilebi-requirement.xlsx'); print('one-pager added')
