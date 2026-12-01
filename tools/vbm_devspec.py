# Developer specification workbook for automating the VBM Dashboard with live vWork data.
# Every vWork export is shown with its real headers; each used column carries "goes to", logic, Excel formula and SQL.
import json, subprocess
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.comments import Comment
from openpyxl.utils import get_column_letter as CL
R = '/home/claude/site-branch/'
H = json.load(open(R + 'tools/vbm_vwork_heads.json'))
EN = json.loads(subprocess.check_output(['node', '-e', 'import("' + R + 'netlify/lib/vbm-vw.mjs").then(E=>console.log(JSON.stringify({s:E.SUMCOLS,st:E.STATE_CO,v:E.VIND,vb:E.VBM_COLS,sb:E.STORE_COLS,cfg:E.DEFAULT_VCFG})))']))
SQL = json.loads(open(R + 'vbmsql.js').read().split('window.VBM_SQL = ', 1)[1].rstrip().rstrip(';'))
HR = json.load(open('/home/claude/work/vbm3/hr_raw.json'))
XT = load_workbook(R + 'vbm-dashboard-excel-blank.xlsx')   # read the template's formulas to show them next to each field
DK, GOLD, GOLD2, CREAM = '15100A', 'C9A23A', 'E3C46B', 'FBF6E8'
wb = Workbook(); wb.remove(wb.active)
def sheet(name, color=GOLD):
    ws = wb.create_sheet(name[:31]); ws.sheet_properties.tabColor = color; return ws
def head(ws, row, vals, fill=DK, color=GOLD2):
    for i, v in enumerate(vals, 1):
        c = ws.cell(row=row, column=i, value=v); c.font = Font(bold=True, color=color, size=10); c.fill = PatternFill('solid', fgColor=fill); c.alignment = Alignment(wrap_text=True, vertical='center')
def title(ws, t, sub=''):
    ws['A1'] = t; ws['A1'].font = Font(bold=True, size=16, color='3A2B0D')
    if sub: ws['A2'] = sub; ws['A2'].font = Font(italic=True, color='6B6250')
def widths(ws, L):
    for i, w in enumerate(L, 1): ws.column_dimensions[CL(i)].width = w
def wrap(ws, r0=2):
    for row in ws.iter_rows(min_row=r0):
        for c in row: c.alignment = Alignment(wrap_text=True, vertical='top')

# 1 ---- Overview
ws = sheet('0 Overview'); title(ws, 'VBM Dashboard — developer specification (live vWork sync)', 'Read with the deck "VBM Dashboard — developer guide". Same rules run today in the BI app, the HTML dashboard, the Excel dashboard and the Agile BI SQL.')
rows = [('Goal', 'Replace the MIS team\'s manual VBM dashboard (exports from 9 vWork modules, VLOOKUPs, dual-mapping clean-up, pivots) with an automatic pipeline: vWork data → staging → rules → bases → state summary → dashboards (National · State · VBM).'),
  ('Users', 'HO VBM team (national), 24 state BI teams (own state), VBMs (own page, later).'),
  ('Outputs', 'Store base (Format Required for Base), Manpower base (VBM base), State summary per month, Final raw data (state × month × indicator), exception lists (dual mapping, WOD with no VBM, vacant IDs, stores not in master), National dashboard.'),
  ('Refresh', 'Daily (night) for the running month; month closes on day 3 of next month (late uploads) — closed months are frozen.'),
  ('Reference implementation', 'netlify/lib/vbm-vw.mjs (the engine: readVw → buildVw → ind) — every rule in this workbook is coded there and tested; vbmsql.js / vbm-agilebi-datasets.xlsx hold the same logic in SQL.'),
  ('How to read', 'Sheets 1-x = sources (each vWork export with its real headers; row 2-5 under every header say where the column goes and how). Then outputs (Store base, Manpower base, State summary), indicators, rules, manual uploads, dashboard linkage, data model, sync jobs, tests, open points.')]
head(ws, 4, ['Topic', 'Detail'])
for r in rows: ws.append(list(r))
wrap(ws, 5); widths(ws, [22, 150])
ws.append([]); ws.append(['Sheets']); ws.cell(row=ws.max_row, column=1).font = Font(bold=True)

# 2 ---- Workflow
wf = sheet('1 Workflow', '3A2B0D'); title(wf, 'Workflow — from vWork to the dashboard')
head(wf, 4, ['#', 'Stage', 'What happens', 'Input', 'Output', 'When', 'Auto / manual', 'Notes for developers'])
WF = [(1, 'Extract masters', 'Pull full snapshots of Store, Store relationship, Retailer (+ human business relationship), Personnel (incl. resigned), Store operator, Shop management staff', 'vWork DB / API', 'stg_store, stg_store_rel, stg_retailer, stg_hbr, stg_employee', 'Daily 01:00', 'Auto', 'Full load (small). Keep the snapshot date. Personnel must include resigned staff (attrition).'),
  (2, 'Extract transactions', 'Pull Purchase-sale-stock › Sale (Background + System flag), Inventory (Background inventory), Customer visit detail', 'vWork DB / API', 'stg_sale, stg_inventory, stg_visit', 'Daily 01:30', 'Auto', 'Incremental on sale date / check-in time for the running and last month. Sale can be 2M+ rows per month nationally — load by state and date.'),
  (3, 'Manual uploads', 'V-Shield sales, store targets, VBM mapping fix, state categories / mapping (settings)', 'Excel templates (vbm-vwork-templates.xlsx)', 'stg_vshield, stg_target, stg_map_fix, cfg_*', 'Monthly / when changed', 'Manual (upload screen)', 'Validate columns, show rows read, keep who uploaded and when.'),
  (4, 'Clean & classify stores', 'Store type → channel group (GT / NMT / RMT / EXC / EXCLUDE); enabled WOD flag; excluded types', 'stg_store, stg_retailer, cfg_store_type', 'dim_store_month', 'After 1-3', 'Auto', 'Rules sheet: R2, R3, R6, R8.'),
  (5, 'One VBM per store', 'From Store relationship keep one VBM: active employee first, "Store bound" relationship next, then most visits, then lowest ID; list every store with 2+ VBMs; stores with no VBM / vacant ID', 'stg_store_rel, stg_employee, stg_visit, stg_map_fix', 'map_store_vbm, ex_dual, ex_unmapped', 'After 4', 'Auto (+ fix sheet)', 'Rule R1, R7. Never drop the other VBMs — show them in the exception list.'),
  (6, 'State company', 'VBM First-level organisation → state company; else Level I area of sales; else store agent majority; else store State', 'stg_employee, stg_sale, cfg_state_map', 'state_co on every store / VBM', 'After 5', 'Auto', 'cfg_state_map = regex rules (Settings sheet of the app).'),
  (7, 'Sales of the month', 'Sum Quantity / value by store × month: Background rows, mobile phones, no demo (Machine type / Warehouse type), no excluded store types; series, IoT buds / watch, model-wise', 'stg_sale', 'fact_sale_store_month', 'After 4', 'Auto', 'Value = Sales amount; if blank Retail guide price × Quantity. R4, R5, R6.'),
  (8, 'Visits of the month', 'Valid visits by VBMs per store × month: count, minutes', 'stg_visit', 'fact_visit_store_month', 'After 1-3', 'Auto', 'Valid visit? = Yes; visitor post / marker VBM.'),
  (9, 'Store base', 'Join 4-8 per store × month; sale bucket (>35, 10-35, 5-9, 1-4, 0); PO flag (VBA mapped)', 'steps 4-8', 'base_store_month', 'After 8', 'Auto', 'Columns: sheet "4 Out Store base".'),
  (10, 'Manpower base', 'VBMs on roll / leaving in the month with their mapped WOD, active WOD, coverage, visits, channel WOD, sale, V-Shield, targets', 'base_store_month, stg_employee', 'base_vbm_month', 'After 9', 'Auto', 'Sheet "5 Out Manpower base".'),
  (11, 'State summary', 'Counts per state × month (Summary Data columns) + headcount, attrition, joiners, vacant, promoted', 'base_store_month, base_vbm_month', 'sum_state_month', 'After 10', 'Auto', 'Sheet "6 Out State summary". Promoted from VBM needs last month\'s VBM list.'),
  (12, 'Indicators', 'Ratios from the counts for any group (state, category, national): never average ratios — divide the summed counts', 'sum_state_month', 'API / views', 'On read', 'Auto', 'Sheet "7 Indicators".'),
  (13, 'Dashboards', 'National · State · VBM pages, Final raw data table, exceptions, Excel export', 'API', 'App, web, Agile BI', 'On open', 'Auto', 'Sheet "10 Dashboard linkage"; deck slides with wireframes.'),
  (14, 'Month close', 'Freeze the month after day 3 of the next month; keep history (Final raw data needs 6-12 months)', 'sum_state_month', 'sum_state_month (closed)', 'Monthly', 'Auto', 'Re-run allowed by HO with a reason (audit log).')]
for r in WF: wf.append(list(r))
wrap(wf, 5); widths(wf, [4, 22, 52, 28, 30, 16, 16, 52])

# 3 ---- Data sources
ds = sheet('2 Data sources', '3A2B0D'); title(ds, 'Data sources — vWork modules and manual files')
head(ds, 4, ['Key', 'vWork path (export)', 'Export file / sheet', 'Agile BI table today', 'One row per', 'Business key', 'Used for', 'Extraction', 'Manual?'])
SRC = [('store', 'Homepage › Store', 'Store-*.xlsx · Store info1', 'v_td_vk_store', 'store', 'Store code', 'Store attributes, store type, status, operation status, retailer, state, agent, zone', 'Full daily', 'No'),
  ('rel', 'Homepage › Store › Store relationship', 'Store_relationship-*.xlsx · Store relationship1', 'MISSING — ask IT', 'store × employee', 'Store code + Employee ID', 'VBM of each store, VBAs of each store (PO), dual mapping, vacant IDs', 'Full daily', 'No'),
  ('ret', 'Homepage › Retailer (Enable/Disabled, Yes/No)', 'Retailer_Master.xlsx · Retailer Master', 'v_td_vk_retailer', 'retailer', 'Retailer code', 'Retailer status, suspend business, channel type', 'Full daily', 'No'),
  ('hbr', 'Homepage › Retailer › Human business relationship', 'Retailer_Master.xlsx · Human business relationship', 'MISSING (optional)', 'retailer × employee', 'Retailer code + Employee ID', 'Optional fallback VBM of a retailer', 'Full daily', 'No'),
  ('emp', 'Homepage › Personnel › Personnel Management (Subpost)', 'EMployee_master.xlsx · Personnel info', 'v_td_vk_employee', 'employee', 'Employee ID', 'VBM list, headcount, attrition (Resignation date), new joined (First date on board), promotion (Effective date), sub-post, state company (First-level organisation)', 'Full daily incl. resigned', 'No'),
  ('emprel', 'Personnel info › Store relationship', 'EMployee_master.xlsx · Store relationship', 'MISSING', 'employee × store', 'Employee ID + Store code', 'VBA ↔ store when not in Store relationship', 'Full daily', 'No'),
  ('sales', 'Report › Purchase-sale-stock details › Sale (Statistics identification Background / System)', 'Sales_Report.xlsx · Sheet1', 'v_tf_vk_d_sale_active_detail (confirm Background = active)', 'sale line / IMEI', 'IMEI / line id', 'Vol, value, series, IoT, model-wise, store type of the sale, demo exclusion', 'Incremental by sale date', 'No'),
  ('inv', 'Report › Purchase-sale-stock details › Inventory › Background inventory', 'Inventory_Report.xlsx · Sheet1', 'MISSING — ask IT', 'store × model snapshot', 'Store code + model + date', 'Store inventory', 'Daily snapshot', 'No'),
  ('visit', 'Homepage › Customer › Customer Visit (Check-in time)', 'visit_detail_export-*.xlsx · sheet #1', 'MISSING — ask IT', 'visit', 'Visit id', 'Visit frequency, duration, visit status, coverage by bucket', 'Incremental by check-in time', 'No'),
  ('oper', 'Store operator', 'Store_operator-*.xlsx', 'MISSING (optional)', 'store × operator', 'Store code', 'Operator stores (information)', 'Full', 'No'),
  ('shop', 'Shop management staff', 'Shop_management_staff-*.xlsx', 'MISSING (optional)', 'store × staff', 'Store code + job no.', 'Extra staff ↔ store mapping', 'Full', 'No'),
  ('vs', 'V-Shield sales — not in vWork', 'vbm-vwork-templates.xlsx · V-Shield sales', '—', 'store × month × plan', 'Store code + Month + Plan type', 'PO / NPO / overall V-Shield, V-Shield WOD, attach', 'Upload monthly', 'YES'),
  ('tg', 'Store targets — not in vWork', 'vbm-vwork-templates.xlsx · Store targets', '—', 'store × month', 'Store code + Month', 'Sell-out potential / achievement, V-Shield potential', 'Upload monthly', 'YES'),
  ('fix', 'VBM mapping fix', 'vbm-vwork-templates.xlsx · VBM mapping fix', '—', 'store', 'Store code', 'Override the kept VBM for a dual-mapped store until vWork is corrected', 'When needed', 'YES')]
for r in SRC: ds.append(list(r))
wrap(ds, 5); widths(ds, [8, 40, 34, 30, 18, 22, 52, 22, 9])

# 4 ---- VK sheets: every vWork export with its headers and, under each used header, where it goes
USE = {   # source → { header: (goes to, logic, Excel template formula/name, SQL column) }
 'store': {'Store code': ('Store base · Store code (key)', 'Join key to sales, visits, inventory, relationships', 'ST_CODE', 'store.store_code'), 'Store status': ('Counted WOD', 'Enabled only', 'ST_STATUS', "store_status = 'Enabled'"),
   'Store name': ('Store base · Store name', 'as is', 'ST_NAME', 'store_name'), 'Agent*': ('Store base · Agent; state fallback', 'agent majority state when the store has no VBM', 'ST_AGENT', 'agent_name'),
   'Retailer*': ('Store base · Retailer', 'as is', 'ST_RT', ''), 'Retailer Code': ('Join to Retailer', 'status / suspend', 'ST_RC', 'retailer_code'), 'State': ('State company (last fallback)', 'state map rules', '', 'state_name'),
   'Zone': ('Store base · Zone', 'as is', 'ST_ZONE', 'zone_name'), 'Store Type*': ('Channel group; Excluded type; Counted WOD', 'GT / NMT (NKA) / RMT (LKA, RKA, EKA 1, EKA 2) / EXC (Experience) / EXCLUDE (B2B, after-sales, operator, service centre, others, virtual)', "VLOOKUP(G,Settings!D:E)", 'channel_group CASE'),
   'Operation status*': ('Counted WOD', 'not "Suspension of business"', 'ST_OP', "operation_status NOT LIKE '%Suspension%'"), 'Store personnel attribute': ('PO fallback', '"Store with sales promoters" when no relationship rows', 'ST_PA', 'personnel_attribute')},
 'rel': {'Store code': ('map_store_vbm key', '', 'R_STORE', 'rel.store_code'), 'Sub-post': ('VBM / VBA role', 'VBM or TEAM LEADER = VBM; VBA = promoter', '', 'sub_post'), 'System function marker': ('VBM / VBA role', 'VBM / VBA', 'R_MARK', 'function_marker'),
   'Name': ('VBM name; vacant detection', 'name contains "Vacant" = vacant ID', 'R_NAME', 'employee_name'), 'Employee ID': ('VBM V-Work ID; VBA count', 'one VBM kept per store (R1)', 'R_EMP', 'employee_id'), 'Relationship source': ('Dual mapping rule', '"Store bound with permissions" preferred', 'R_SRC', 'relationship_source')},
 'ret': {'Retailer code': ('Join key', '', 'RT_CODE', 'retailer_code'), 'Status': ('Retailer status · Counted WOD', 'Enabled', 'RT_STATUS', 'retailer_status'), 'Channel type*': ('Store base · Retailer type', 'as is', 'RT_CH', 'channel_type'), 'Whether to suspend business': ('Retailer suspend · Counted WOD', 'must be No', 'RT_SUSP', 'is_suspend_business')},
 'emp': {'Employee ID': ('VBM key', '', 'E_ID', 'employee_id'), 'Name': ('VBM name; vacant check', '', 'E_NAME', 'employee_name'), 'Status': ('Manpower base · Status', 'as is', 'E_STATUS', 'employee_status'), 'Gender*': ('Manpower base', '', 'E_GENDER', ''), 'Age': ('Manpower base', '', 'E_AGE', ''),
   'Years of service at the post': ('Manpower base', '', 'E_YSP', ''), 'Years of service with the company': ('Manpower base', '', 'E_YSC', ''), 'Date of birth*': ('Manpower base', '', 'E_DOB', ''),
   'First date on board': ('VBM Count, New Joined', 'on roll at month end = DOJ ≤ month end and (no resignation or resignation > month end); joined = DOJ in month', 'E_DOJ / Emp Calc C', 'first_date_on_board'),
   'Resignation date': ('VBM Count, Attrition', 'attrition = resignation date in month', 'E_RES / Emp Calc D', 'resignation_date'), 'Resignation type': ('Manpower base', '', 'E_RTYPE', ''),
   'First-level organisation': ('State company', 'state map rules (e.g. "Telengana - V Dream" → APTS)', 'E_FL', 'first_level_org'), 'Organization*': ('Manpower base', '', 'E_ORG', ''), 'Department*': ('Manpower base', '', 'E_DEP', ''),
   'Standard post title': ('Is VBM', 'contains VBM', 'E_POST', 'standard_post_title'), 'Sub-post': ('Is VBM; State designation', 'VBM / TRAINEE - TEAM LEADER', 'E_SUB', 'sub_post'), 'System function marker': ('Is VBM', '= VBM', 'E_MARK', 'function_marker'),
   'Effective date*': ('Promoted as VBM', 'VBM with effective date in month and DOJ before month', 'E_EFF / Emp Calc E', 'post_effective_date')},
 'sales': {'Quantity': ('Vol Sale', 'SUM', 'S_QTY', 'quantity'), 'Level I area': ('State company fallback', 'state map rules', '', 'level1_area'), 'Store code': ('Join key', '', 'S_STORE', 'store_code'), 'Category': ('Device vs IoT', 'Mobile Phone = device; Audio / Wearable = IoT', 'S_CAT', 'category'),
   'Brand': ('iQOO volume', 'brand iQOO', 'S_BRAND', 'brand'), 'Product series': ('Series volumes', 'X, V, S, Y, T, iQOO', 'S_SER', 'product_series'), 'Model/version': ('Model-wise volume (Store base)', 'one column per model', '', 'model_version'),
   'Machine type': ('Demo exclusion', 'Demo phone left out (R4)', 'S_MT', 'machine_type'), 'Warehouse type': ('Demo exclusion', 'Demo left out (R4)', 'S_WT', 'warehouse_type'), 'Sales date': ('Month', 'YYYY-MM', '', 'sale_date'), 'Sales date-Month': ('Month', 'used as is', 'S_MONTH', ''),
   'Statistics identification': ('Row filter', 'Background only (setting) — R5', 'S_SID', 'statistics_identification'), 'Sales amount': ('Val Sale', 'SUM; blank → Retail guide price × Quantity', 'S_AMT', 'sales_amount'), 'Retail guide price': ('Val Sale fallback; price band', '', '', 'retail_guide_price'),
   'Store type': ('Excluded store types (R6)', 'B2B / after-sales / operator / service centre out', '', ''), 'Store VBA code': ('VBA productivity', 'units sold by VBAs', '', '')},
 'inv': {'Store code': ('Join key', '', 'I_STORE', 'store_code'), 'Quantity': ('Store inventory', 'SUM', 'I_QTY', 'quantity'), 'Inventory type': ('Filter', 'Background inventory', 'I_TYPE', 'inventory_type'), 'Category': ('Filter', 'Mobile Phone', 'I_CAT', 'category'), 'Inventory date': ('Snapshot', 'latest date', '', 'inventory_date')},
 'visit': {'Store code': ('Join key', '', 'V_STORE', 'store_code'), 'Visitor job No.': ('Visits by VBM', 'visitor = VBM', '', 'visitor_job_no'), 'System function marker': ('Visits by VBM', '= VBM', 'V_MARK', 'function_marker'), 'Sub-post': ('Visits by VBM', 'VBM / team leader', '', ''),
   'Valid visit?': ('Filter', 'Yes only (setting)', 'V_VALID', 'valid_visit'), 'Visit duration (min)': ('Visit duration', 'SUM', 'V_DUR', 'visit_duration_min'), 'Check-in time': ('Month', 'YYYY-MM of check-in', 'V_CHECKIN', 'check_in_time')},
 'emprel': {'Employee ID': ('VBA count', 'VBA ↔ store', '', ''), 'Store code': ('VBA count', '', 'ER_STORE', ''), 'System function marker': ('VBA', '= VBA', 'ER_MARK', '')},
 'hbr': {'Retailer code': ('Optional VBM fallback', 'only when Settings allow', '', ''), 'Employee ID': ('Optional VBM fallback', '', '', ''), 'Post attribute': ('Optional VBM fallback', '= VBM', '', '')},
 'oper': {'Store code': ('Information', 'operator store flag', '', ''), 'Operators*': ('Information', '', '', '')},
 'shop': {'Store code': ('Staff ↔ store', 'treated like Store relationship', '', ''), 'Employee job No.': ('Staff ↔ store', '', '', ''), 'Sub-post': ('Role', '', '', '')}}
VKN = {'store': '3 VK Store', 'rel': '3 VK Store relationship', 'ret': '3 VK Retailer', 'hbr': '3 VK Human business rel', 'emp': '3 VK Personnel info', 'emprel': '3 VK Emp store rel', 'sales': '3 VK Sales report', 'inv': '3 VK Inventory', 'visit': '3 VK Customer visit', 'oper': '3 VK Store operator', 'shop': '3 VK Shop staff'}
SAMPLE = {'store': 'store', 'rel': 'rel', 'ret': 'ret', 'emp': 'emp', 'sales': 'sales', 'inv': 'inv', 'visit': 'visit'}
for k, nm in VKN.items():
    v = sheet(nm, '9A7A22'); hd = H[k]['head'][0]; U = USE.get(k, {})
    v['A1'] = nm.replace('3 VK ', 'vWork export — ') + '  ·  ' + next(s[1] for s in SRC if s[0] == k or (k == 'emprel' and s[0] == 'emprel')); v['A1'].font = Font(bold=True, size=13, color='3A2B0D')
    v['A2'] = 'Row 4 = the real vWork header. Rows 5-8 = used? · goes to · logic · Excel template name (vbm-dashboard-excel) / SQL column (Agile BI). Gold headers are used. Rows 10+ = sample rows (made-up).'; v['A2'].font = Font(italic=True, size=9, color='6B6250')
    labels = ['vWork header', 'Used?', 'Goes to', 'Logic / rule', 'Excel name · SQL']
    for j, h in enumerate(hd, 1):
        u = U.get(h); c = v.cell(row=4, column=j, value=h); c.font = Font(bold=True, color=DK if u else '9AA0B8', size=9); c.fill = PatternFill('solid', fgColor=GOLD2 if u else 'EEEAE0'); c.alignment = Alignment(wrap_text=True, vertical='center')
        v.cell(row=5, column=j, value='YES' if u else 'no').font = Font(bold=bool(u), color='13693F' if u else '9AA0B8', size=9)
        if u:
            v.cell(row=6, column=j, value=u[0]); v.cell(row=7, column=j, value=u[1]); v.cell(row=8, column=j, value=' · '.join(x for x in (u[2], u[3]) if x))
            c.comment = Comment('Goes to: %s\nLogic: %s\nExcel: %s\nSQL: %s' % (u[0], u[1] or '—', u[2] or '—', u[3] or '—'), 'BI')
        for rr in (6, 7, 8): v.cell(row=rr, column=j).alignment = Alignment(wrap_text=True, vertical='top'); v.cell(row=rr, column=j).font = Font(size=8.5)
        v.column_dimensions[CL(j)].width = 18 if u else 11
    for rr, lab in zip(range(4, 9), labels): pass
    v.row_dimensions[4].height = 34; v.row_dimensions[6].height = 48; v.row_dimensions[7].height = 70; v.row_dimensions[8].height = 36
    v.freeze_panes = 'A5'
    src = HR.get(SAMPLE.get(k, ''), None)
    if src:
        sh = src[0]; v.cell(row=9, column=1, value='Sample rows (made-up, vWork format)').font = Font(bold=True, italic=True, color='6B6250', size=9)
        for i, row in enumerate(src[1:7], 10):
            for j, h in enumerate(hd, 1):
                if h in sh:
                    val = row[sh.index(h)]
                    if val not in ('', None): v.cell(row=i, column=j, value=val).font = Font(size=8.5)
# 5 ---- outputs with formulas from the Excel template and the SQL
TXT = lambda f: (' ' + f) if isinstance(f, str) and f.startswith('=') else f
def tmpl_formulas(sheet_name, hrow, frow):
    w = XT[sheet_name]; return {w.cell(row=hrow, column=c).value: w.cell(row=frow, column=c).value for c in range(1, w.max_column + 1) if w.cell(row=hrow, column=c).value}
SBF = tmpl_formulas('Store Base', 1, 2); MBF = tmpl_formulas('Manpower Base', 1, 2)
SSF = {XT['State Summary'].cell(row=2, column=c).value: XT['State Summary'].cell(row=3, column=c).value for c in range(1, XT['State Summary'].max_column + 1)}
SB_LOGIC = {'State': 'State company of the store (VBM organisation → Level I area → agent → State)', 'Store code': 'Store info › Store code', 'Store name': 'Store info › Store name', 'Agent': 'Store info › Agent*', 'Retailer Code': 'Store info › Retailer Code', 'Retailer': 'Store info › Retailer*', 'Store Type': 'Store info › Store Type*',
  'Store status': 'Store info › Store status', 'Operation status': 'Store info › Operation status*', 'Store personnel attribute': 'Store info', 'Zone': 'Store info › Zone', 'Retailer Type': 'Retailer › Channel type* (by Retailer code)', 'Retailer Status': 'Retailer › Status', 'Retailer Suspend Status': 'Retailer › Whether to suspend business',
  'VBMs on store': 'count of VBM rows for the store in Store relationship (2+ = dual mapping)', 'VBM V-Work ID': 'one VBM per store (R1)', 'VBM Name': 'Personnel info › Name', 'State Designation (Sub-post)': 'Personnel info › Sub-post', 'Vacant ID': '1 if the kept VBM ID / name contains "vacant"',
  'Channel group': 'Store type → GT / NMT / RMT / EXC / EXCLUDE (Settings)', 'Excluded type': '1 for B2B / after-sales / operator / service centre / others / virtual', 'Counted WOD': 'Enabled, not suspended, retailer not suspended / disabled, channel GT/NMT/RMT/EXC',
  'Vol Sale': 'SUM Quantity: month, Mobile Phone, not demo, Background', 'Value Sale': 'SUM Sales amount, same filters', 'X-Series': 'units, Product series X*', 'V-Series': 'V*', 'S Series': 'S*', 'Y-Series': 'Y*', 'T-Series': 'T*', 'IQOO': 'brand iQOO*', 'IOT (vivo Buds)': 'Category Audio', 'IOT (Watch)': 'Category Wearable',
  'Sale WOD': '1 if Vol Sale > 0', 'VBM Mapping Status': 'Yes if a VBM (not vacant) is kept', 'Visit Frequency': 'valid VBM visits in the month', 'Visit Duration': 'minutes of those visits', 'Visit Status': '1 if visits > 0', 'Store Inventory': 'Background inventory, mobile phones',
  'Mapped VBA Count': 'VBA rows for the store (Store relationship or employee store relationship)', 'PO store': '1 if VBA count > 0', 'Sale bucket': 'B35 >35 · B10 10-35 · B5 5-9 · B1 1-4 · B0 zero', 'V-Shield Sale': 'V-Shield sheet, month', 'Store Device Target Volume': 'targets sheet', 'Store Device Target Value': 'targets sheet', 'Store V-Shield Target Volume': 'targets sheet',
  'Dual no.': 'running number of dual-mapped stores (feeds the Dual Mapping list)', 'No-VBM no.': 'running number of WOD without VBM', 'Vacant no.': 'running number of WOD on vacant ID', 'First vacant ID': '1 for the first store of each vacant ID (counts vacant positions)'}
DS2 = [d for d in SQL['datasets'] if d['name'].startswith('DS02')][0]['sql']
sbo = sheet('4 Out Store base', GOLD); title(sbo, 'Output · Store base (Format Required for Base) — one row per store per month')
head(sbo, 4, ['Column', 'Logic', 'Excel template formula (sheet "Store Base", row 2)', 'SQL (DS02_STORE_BASE_MONTHLY) / engine field'])
SQLMAP = {'State': 'state_co', 'Store code': 'store_code', 'Counted WOD': 'counted_wod', 'Channel group': 'channel_group', 'Excluded type': 'excluded_type', 'VBM V-Work ID': 'vbm_id', 'VBMs on store': 'vbms_on_store', 'Vacant ID': 'vacant_id', 'Vol Sale': 'vol', 'Value Sale': 'val', 'Visit Frequency': 'visits', 'Visit Duration': 'visit_min', 'Visit Status': 'visited', 'Mapped VBA Count': 'vba_count', 'PO store': 'po_store', 'Sale bucket': 'sale_bucket', 'Sale WOD': 'sale_wod', 'Store Inventory': 'inventory'}
for h, f in SBF.items(): sbo.append([h, SB_LOGIC.get(h, ''), TXT(f), SQLMAP.get(h, '')])
wrap(sbo, 5); widths(sbo, [26, 60, 110, 30])
for r in sbo.iter_rows(min_row=5): r[2].font = Font(name='Consolas', size=8.5)
mbo = sheet('5 Out Manpower base', GOLD); title(mbo, 'Output · Manpower base (VBM base) — one row per VBM per month (on roll at month end or left in the month)')
head(mbo, 4, ['Column', 'Logic', 'Excel template formula (sheet "Manpower Base", row 2)', 'Engine field'])
VBL = {c[1]: c[0] for c in EN['vb']}
MB_LOGIC = {'Mapped VBA': 'SUM VBA count of the VBM\'s counted WOD', 'VBM Mapped WOD': 'counted WOD whose kept VBM = this VBM', 'Active WOD': 'of those, Vol Sale > 0', 'WOD Coverage %': 'Active WOD ÷ Mapped WOD', 'WOD Visited': 'mapped WOD with a visit', 'Visit %': 'WOD Visited ÷ Mapped WOD', 'Overall Visits': 'SUM visit frequency', 'Duration (Mins)': 'SUM minutes', 'Visit Duration per Visit': 'minutes ÷ visits',
  'Exclusive WOD': 'mapped WOD, channel EXC', 'GT WOD': 'channel GT', 'LKA/RKA WOD': 'channel RMT', 'NKA WOD': 'channel NMT', 'V-Shield Potential': 'SUM store V-Shield target', 'V-Shield Sale': 'SUM V-Shield', 'V-Shield Achievement %': 'sale ÷ potential', 'Sell out Potential Vol': 'SUM device target volume', 'Sell out Potential Val': 'SUM device target value',
  'Sell out Achievement Vol': 'SUM Vol Sale', 'Sell out Achievement Val': 'SUM Value Sale', 'Sell out Achievement Vol %': 'Vol ÷ potential', 'Sell out Achievement Val %': 'Val ÷ potential', 'VBM ASP': 'Val ÷ Vol', 'V-Shield Attach': 'V-Shield ÷ Vol', 'On roll at month end': 'Personnel dates', 'Left this month': 'Resignation date in month', 'Joined this month': 'First date on board in month', 'Promoted as VBM': 'Effective date in month, joined earlier'}
for h, f in MBF.items(): mbo.append([h, MB_LOGIC.get(h, 'Personnel info › ' + str(h)), TXT(f), VBL.get(h, '')])
wrap(mbo, 5); widths(mbo, [30, 50, 110, 16])
for r in mbo.iter_rows(min_row=5): r[2].font = Font(name='Consolas', size=8.5)
sso = sheet('6 Out State summary', GOLD); title(sso, 'Output · State summary / Summary Data — the counts per state per month (all indicators are ratios of these)')
head(sso, 4, ['Summary Data column', 'Engine key', 'Excel template formula (sheet "State Summary", row 3)', 'SQL column (DS01 / DS03)'])
SQLC = {'vbm': 'DS01.vbm_count', 'attr': 'DS01.attrition', 'join': 'DS01.new_joined', 'promIn': 'DS01.promoted_as_vbm', 'vacant': 'DS03.vbm_vacant_positions', 'vol': 'DS03.sale_vol', 'val': 'DS03.sale_val', 'poU': 'DS03.po_store_vol', 'gtU': 'DS03.gt_vol', 'nmtU': 'DS03.nmt_vol', 'rmtU': 'DS03.rmt_vol', 'excU': 'DS03.exc_vol',
  'poWod': 'DS03.po_wod', 'npoWod': 'DS03.npo_wod', 'wod': 'DS03.overall_wod', 'unmapped': 'DS03.wod_no_vbm', 'vacWod': 'DS03.wod_vacant_id', 'saleWod': 'DS03.sale_active_wod', 'gtWod': 'DS03.gt_wod', 'nmtWod': 'DS03.nmt_wod', 'rmtWod': 'DS03.rmt_wod', 'excWod': 'DS03.exc_wod', 'visited': 'DS03.wod_visited', 'visits': 'DS03.total_visits', 'dur': 'DS03.visit_minutes',
  'b35w': 'DS03.b35_wod', 'b35uv': 'DS03.b35_visited', 'b35tv': 'DS03.b35_visits', 'b10w': 'DS03.b10_wod', 'b10uv': 'DS03.b10_visited', 'b10tv': 'DS03.b10_visits', 'b5w': 'DS03.b5_wod', 'b5uv': 'DS03.b5_visited', 'b5tv': 'DS03.b5_visits', 'b1w': 'DS03.b1_wod', 'b1uv': 'DS03.b1_visited', 'b0w': 'DS03.b0_wod', 'b0uv': 'DS03.b0_visited', 'dual': 'DS03.stores_two_vbm', 'inv': 'DS03.store_inventory',
  'serX': 'DS03.ser_x', 'serV': 'DS03.ser_v', 'serS': 'DS03.ser_s', 'serY': 'DS03.ser_y', 'serT': 'DS03.ser_t', 'seriQOO': 'DS03.ser_iqoo', 'buds': 'DS03.iot_buds', 'watch': 'DS03.iot_watch'}
for key, lab in EN['s']: sso.append([lab, key, TXT(SSF.get(lab, '')), SQLC.get(key, '— (V-Shield / target upload)' if key in ('poVs', 'npoVs', 'vs', 'vsWod', 'tu', 'tv', 'ts') else '')])
wrap(sso, 5); widths(sso, [40, 12, 80, 30])
# 7 ---- indicators
ind = sheet('7 Indicators', '13693F'); title(ind, 'Indicators — formula of every number on the dashboard')
head(ind, 4, ['Indicator', 'Code', 'Format', 'Formula / logic', 'Agile BI calculated field', 'Where on the dashboard'])
CALC = {c[0]: c[2] for c in SQL['calc']}
WHERE = {'VBM': 'Hero card · Manpower card · Headcount chart (states × months) · Final raw data', 'ATTR_PCT': 'Hero card · Manpower · Attrition % ranking · Attrition control table', 'VOL': 'Hero · Sales · Vol sale chart · Sale trend', 'SALE_WOD_PCT': 'Hero gauge · WOD · ranking', 'PROD_VOL': 'Home ranking · Sales', 'VISIT_COV': 'Home card · Visit ranking · heat map'}
for v in EN['v']: ind.append([v[1], v[0], {'n': 'number', 'd': '1 decimal', '%': 'percent', 'inr': '₹'}[v[2]], v[3], CALC.get(v[1], ''), WHERE.get(v[0], 'Final raw data · Tables')])
wrap(ind, 5); widths(ind, [32, 16, 10, 80, 46, 40])
# 8 ---- rules
ru = sheet('8 Business rules', 'B42318'); title(ru, 'Business rules — the requirement list and how each is applied')
head(ru, 4, ['#', 'Requirement (MIS file)', 'Rule implemented', 'Setting / where to change', 'Exception output'])
RU = [('R1', 'Multiple VBMs mapped on a single store', 'Keep one VBM: active employee before resigned / vacant → "Store bound with permissions" relationship → most visits in the month → lowest ID. A VBM mapping fix sheet overrides.', 'Settings › dual rule; VBM mapping fix upload', 'Dual mapping list (all VBMs + kept one + reason)'),
  ('R2', 'Store type B2B / After-sales maintenance / Operator / Service centre excluded', 'Store type matching the excluded list is not WOD and its sales are left out', 'Settings › excluded store types (regex)', 'Excluded count per type'),
  ('R3', 'Store type Others (virtual) excluded', 'Same list ("^others?$|virtual")', 'Settings', '—'),
  ('R4', 'Sales report — SPU demo exclusion', 'Machine type Demo phone or Warehouse type Demo → left out', 'Settings › demo', 'Demo units left out (upload message)'),
  ('R5', 'Sale report value validation', 'Value = Sales amount; blank → Retail guide price × Quantity. Only Statistics identification = Background (System optional) so rows are not counted twice', 'Settings › statistics identification', '—'),
  ('R6', 'Sale report B2B / aftersale / operator / service center excluded', 'Sales of excluded store types are not counted anywhere', 'Settings', '—'),
  ('R7', 'VBM vacant position — every store needs a VBM', 'Enabled WOD with no VBM listed; vacant IDs (ID / name contains Vacant) counted as VBM Vacant Position and their WOD as unmapped', '—', 'WOD with no VBM · WOD on vacant ID'),
  ('R8', 'Store category GT, NKA, RKA, LKA, EKA1, EKA2, Experience', 'Only these count as WOD: GT, NMT (NKA), RMT (LKA/RKA/EKA 1/EKA 2), Exclusive (Experience/franchise)', 'Settings › channel groups', '—'),
  ('R9', 'EOL column in Purchase-sale-stock details', 'Not in vWork yet (SCM to declare EOL). Store base keeps model-wise sale; add an EOL flag per model when vWork has it', 'Future: model master EOL flag', '—'),
  ('R10', 'State company of each store', 'VBM First-level organisation → (any employee of the store) → Level I area → agent majority → store State', 'Settings › state mapping rules', '"Unknown" rows on upload'),
  ('R11', 'Month', 'Sales: Sales date-Month; visits: check-in month; headcount: dates in Personnel info', '—', '—'),
  ('R12', 'Groups (category / national)', 'Ratios of summed counts, never averages of state ratios', '—', '—')]
for r in RU: ru.append(list(r))
wrap(ru, 5); widths(ru, [6, 44, 80, 34, 36])
# 9 ---- manual uploads
mu = sheet('9 Manual uploads', 'B7791F'); title(mu, 'Manual uploads and settings — until vWork has the data')
head(mu, 4, ['Upload / setting', 'Columns', 'Grain', 'Frequency', 'Owner', 'Validation', 'Used for'])
MU = [('V-Shield sales', 'Store code, Month, Plan type, Quantity, Amount, V-Shield partner mapped', 'store × month × plan', 'Monthly (day 2)', 'State BI', 'store code exists; month YYYY-MM; quantity ≥ 0', 'PO / NPO / overall V-Shield, V-Shield WOD, attach'),
  ('Store targets', 'Store code, Month, Store Device Target Volume, Store Device Target Value, Store V-Shield Target Volume', 'store × month', 'Monthly (day 1)', 'State BI / sales', 'one row per store-month', 'Sell-out potential & achievement, V-Shield potential'),
  ('VBM mapping fix', 'Store code, Final VBM ID, Remark', 'store', 'When needed', 'State BI', 'VBM ID is a VBM on roll', 'Overrides the kept VBM of a dual-mapped store'),
  ('State categories', 'State company → A / B / C', 'state', 'Yearly', 'HO', '24 states', 'Category filter and A/B/C Cat rows'),
  ('State mapping rules', 'text pattern → state code', 'rule', 'When orgs change', 'HO', 'regex valid', 'State company of stores / VBMs'),
  ('Store type groups', 'Store type → GT / NMT / RMT / EXC / EXCLUDE', 'store type', 'When vWork adds a type', 'HO', 'every type mapped', 'WOD and exclusions'),
  ('Attrition red line %', 'number', '—', 'Yearly', 'HO', '0-50', 'Attrition control (red / green line)')]
for r in MU: mu.append(list(r))
wrap(mu, 5); widths(mu, [22, 60, 18, 16, 16, 34, 40])
# 10 ---- dashboard linkage
dl = sheet('10 Dashboard linkage', 'E0457B'); title(dl, 'Dashboard linkage — every element → indicator → formula → table → vWork fields')
head(dl, 4, ['Page', 'Element', 'Type', 'Indicator(s)', 'Formula', 'Built from (table / dataset)', 'vWork fields behind it'])
VI = {v[0]: v for v in EN['v']}
LK = [('Header', 'Filters & tools', 'Month · category · state', '—', '—', 'sum_state_month (months, states)', '—'),
  ('Hero', 'Gauge', 'Gauge', 'SALE_WOD_PCT', None, 'State summary', 'Store info (status, type, operation), Retailer (suspend), Sale (Quantity)'),
  ('Hero', 'Four stat boxes', 'Cards with MoM', 'VBM, ATTR_PCT, VOL, PROD_VOL', 'see indicators', 'State summary', 'Personnel (DOJ, resignation, post), Sale'),
  ('Home', 'Key indicator cards', 'Cards + sparkline (6 months)', 'VBM, ATTR_PCT, JOIN, VACANT, VOL, VAL, PROD_VOL, PROD_VAL, WOD, SALE_WOD_PCT, PO_SHARE, VISIT_COV', 'see indicators', 'Final raw data', 'all'),
  ('Home', 'Highlights', 'Text insights', 'PROD_VOL max, VISIT_COV min, ATTR_PCT max', 'rank of states', 'State summary', '—'),
  ('Home', 'VBM productivity ranking', 'Sorted bar + national line', 'PROD_VOL', None, 'State summary', 'Sale Quantity, Personnel'),
  ('Home', 'Series / channel share', 'Donut', 'SER_*, GT_U…EXC_U', 'units ÷ total', 'State summary', 'Sale Product series / Brand; Store Type*'),
  ('Manpower', 'Headcount / attrition / joined', 'Clustered column (states × months)', 'VBM, ATTR, JOIN', None, 'Final raw data', 'Personnel dates'),
  ('Manpower', 'Attrition control table', 'Table with status', 'VBM (3 months), ATTR', 'red = ROUNDUP(avg × red %); green = red − 1', 'Final raw data', 'Personnel'),
  ('Manpower', 'VBM table (state)', 'Table', 'Manpower base', 'see sheet 5', 'base_vbm_month', 'Store relationship, Sale, Visit'),
  ('Sales', 'Vol / Val by state × month', 'Clustered column', 'VOL, VAL', None, 'Final raw data', 'Sale'),
  ('Sales', 'Productivity value, ASP', 'Sorted bar', 'PROD_VAL, ASP', None, 'State summary', 'Sale, Personnel'),
  ('Sales', 'PO vs NPO, series mix', '100% stacked column', 'PO_SHARE, NPO_SHARE, SER_*', None, 'State summary', 'Store relationship (VBA), Sale'),
  ('Sales', 'V-Shield', 'Column + stacked', 'VS, PO_VS, NPO_VS', None, 'State summary', 'V-Shield upload'),
  ('WOD', 'Overall WOD, sale WOD %', 'Column, sorted bar', 'WOD, SALE_WOD_PCT', None, 'State summary', 'Store, Retailer, Sale'),
  ('WOD', 'WOD by channel, PO vs NPO WOD', '100% stacked', 'GT/NMT/RMT/EXC_WOD, PO/NPO_WOD', None, 'State summary', 'Store Type*, Store relationship'),
  ('Visit', 'Coverage heat map', 'Table with colour scale', 'B35/B10/B5/B1/B0 _COV', None, 'State summary', 'Visit, Sale'),
  ('Visit', 'Coverage / frequency by bucket', 'Clustered column', 'B35_COV…, B35_FREQ…', None, 'State summary', 'Visit, Sale'),
  ('Tables', 'Final raw data, State summary, VBM base, Store base, Dual mapping, No VBM / vacant', 'Tables + Excel', 'all', '—', 'all outputs', 'all'),
  ('More', 'Upload vWork data', 'Upload screen', '—', 'readVw → buildVw', '—', 'all vWork exports + templates')]
for p, e, t, k, f, src, vw in LK:
    if f is None: f = ' · '.join(VI[x][3] for x in k.split(', ') if x in VI)
    dl.append([p, e, t, k, f, src, vw])
wrap(dl, 5); widths(dl, [11, 32, 24, 34, 70, 26, 44])
# 11 ---- data model
dm = sheet('11 Data model', '5B7FA6'); title(dm, 'Proposed data model for the live pipeline')
head(dm, 4, ['Table', 'Layer', 'Grain / key', 'Main columns', 'Loaded from', 'Refresh'])
DM = [('stg_store', 'staging', 'store_code', 'all Store info columns', 'vWork Store', 'daily full'), ('stg_store_rel', 'staging', 'store_code + employee_id', 'sub_post, function_marker, employee_name, relationship_source', 'vWork Store relationship', 'daily full'),
  ('stg_retailer', 'staging', 'retailer_code', 'status, is_suspend_business, channel_type', 'vWork Retailer', 'daily full'), ('stg_employee', 'staging', 'employee_id', 'name, status, post, sub_post, marker, doj, resignation_date, first_level_org, effective_date …', 'vWork Personnel', 'daily full (incl. resigned)'),
  ('stg_sale', 'staging', 'line id', 'store_code, quantity, sale_date, month, category, series, brand, model, machine_type, warehouse_type, statistics_identification, amount, rgp, level1_area', 'vWork Sale', 'daily incremental'),
  ('stg_inventory', 'staging', 'store_code + model + date', 'quantity, inventory_type, category', 'vWork Inventory', 'daily snapshot'), ('stg_visit', 'staging', 'visit id', 'store_code, visitor_job_no, marker, valid_visit, duration, check_in_time', 'vWork Customer visit', 'daily incremental'),
  ('stg_vshield / stg_target / stg_map_fix', 'staging (manual)', 'store × month (× plan)', 'template columns', 'upload screen', 'monthly'),
  ('cfg_settings', 'config', 'key', 'state map rules, categories, excluded types, channel groups, statId, demo, valid-visit, dual rule, red %', 'HO settings screen', 'on change'),
  ('map_store_vbm', 'core', 'store_code + month', 'vbm_id, n_vbm, kept_by, vacant flag', 'step 5', 'daily'),
  ('base_store_month', 'core', 'store_code + month', 'Store base columns (sheet 4) incl. model-wise JSON', 'step 9', 'daily'),
  ('base_vbm_month', 'core', 'employee_id + month', 'Manpower base columns (sheet 5)', 'step 10', 'daily'),
  ('sum_state_month', 'mart', 'state_co + month', 'Summary Data columns (sheet 6) + vbm_ids list', 'step 11', 'daily; frozen after close'),
  ('ex_dual / ex_unmapped / ex_vacant / ex_no_master', 'mart', 'store_code + month', 'store, VBMs, reason', 'steps 5, 9', 'daily'),
  ('v_indicators', 'view', 'scope + month', 'all indicators (sheet 7) computed from sum_state_month', 'view', 'on read')]
for r in DM: dm.append(list(r))
wrap(dm, 5); widths(dm, [30, 16, 24, 70, 24, 22])
# 12 ---- API / jobs
api = sheet('12 Sync jobs & API', '5B7FA6'); title(api, 'Sync jobs and API endpoints')
head(api, 4, ['Job / endpoint', 'Type', 'Input', 'Output', 'Schedule / auth', 'Notes'])
AP = [('job_extract_masters', 'batch', 'vWork DB views', 'stg_* masters', '01:00 daily', 'idempotent; keep load_id'), ('job_extract_sales', 'batch', 'vWork sale detail', 'stg_sale', '01:30 daily', 'by state & date; 2 months window'),
  ('job_extract_visits_inventory', 'batch', 'vWork visit / inventory', 'stg_visit, stg_inventory', '01:30 daily', ''), ('job_build_month', 'batch', 'staging + config', 'map / base / sum / ex tables', '02:30 daily + on upload', 'same logic as vbm-vw.mjs buildVw'),
  ('POST /vbm/uploads/{type}', 'API', 'Excel (V-Shield, targets, fix)', 'stg_*', 'state BI (own state), HO', 'returns rows read + errors'), ('GET /vbm/summary?months=&scope=', 'API', '—', 'state-month counts + indicators', 'HO all, state own', 'Final raw data, dashboard'),
  ('GET /vbm/state/{st}/vbms?month=', 'API', '—', 'Manpower base rows', 'HO, own state', ''), ('GET /vbm/state/{st}/stores?month=&page=', 'API', '—', 'Store base rows (paged)', 'HO, own state', 'big — page by 2000'),
  ('GET /vbm/exceptions?month=&state=', 'API', '—', 'dual / no VBM / vacant / not in master', 'HO, own state', ''), ('PUT /vbm/settings', 'API', 'settings JSON', 'cfg_settings', 'HO only', 'audit log'),
  ('GET /vbm/export.xlsx?month=&state=', 'API', '—', 'Excel pack (Final raw data, Summary Data, bases, exceptions, formulas)', 'HO, own state', 'same layout as the app export')]
for r in AP: api.append(list(r))
wrap(api, 5); widths(api, [34, 10, 26, 40, 24, 40])
# 13 ---- tests (from the sample data through the engine)
ts = sheet('13 Test cases', '13693F'); title(ts, 'Test cases — expected results on the sample data (vbm-dashboard-excel.xlsx / vbm-dashboard.html sample)')
head(ts, 4, ['#', 'Scope', 'Indicator', 'Expected', 'How to check'])
sums = json.load(open('/home/claude/work/vbm3/sample_sums.json'))
EX = json.loads(subprocess.check_output(['node', '-e', 'import("' + R + 'netlify/lib/vbm-vw.mjs").then(E=>{const s=JSON.parse(require("fs").readFileSync("/home/claude/work/vbm3/sample_sums.json","utf8"));const o={};for(const st of ["HR","DL","APTS"])o[st]=E.ind(s["2026-11"][st],s["2026-10"][st]);o.National=E.ind(E.sumRows(Object.values(s["2026-11"]),"National"),E.sumRows(Object.values(s["2026-10"]),"National"));console.log(JSON.stringify(o))})']))
n = 1
for sc in ['National', 'HR', 'DL', 'APTS']:
    for k in ['VBM', 'ATTR', 'ATTR_PCT', 'JOIN', 'VOL', 'VAL', 'PROD_VOL', 'WOD', 'SALE_WOD_PCT', 'PO_WOD', 'UNMAPPED_WOD', 'DUAL', 'VISIT_COV', 'B35_COV']:
        v = EX[sc][k]; fmt = VI[k][2]
        ts.append([n, sc + ' · Nov-2026', VI[k][1], round(v * 100, 1) if fmt == '%' else round(v, 1), 'App › Tables › State summary, HTML › Tables, Excel › State Summary / Final raw data']); n += 1
ts.append([n, 'R1', 'Dual mapping', 'every store with 2+ VBM rows listed once, kept VBM is active', 'Exceptions › Dual mapping']); n += 1
ts.append([n, 'R4', 'Demo exclusion', 'Machine type Demo phone rows not in Vol Sale', 'upload message shows demo units left out'])
wrap(ts, 5); widths(ts, [5, 22, 34, 14, 70])
# 14 ---- open points
op = sheet('14 Open points', '9AA0B8'); title(op, 'Open points to confirm with IT / business')
head(op, 4, ['#', 'Question', 'Why it matters', 'Owner'])
OP = [(1, 'Warehouse names for Store relationship, Customer visit, Store inventory (not in Agile BI)', 'VBM mapping, PO, visits, inventory', 'IT'), (2, 'Is "Background" in the Sale report = v_tf_vk_d_sale_active_detail?', 'volume definition', 'IT / MIS'),
  (3, '">5 unit sale WOD" vs buckets: confirm 5-9 / 10-35 / >35 and whether zero-sale stores are in coverage', 'coverage numbers', 'VBM team'), (4, 'Attrition red line rule (we use ROUNDUP(avg headcount × 4.5%))', 'attrition status', 'VBM team'),
  (5, 'V-Shield and targets: when will vWork have them?', 'removes manual upload', 'SCM / IT'), (6, 'EOL flag per model (R9)', 'EOL analysis', 'SCM'), (7, 'Promotion from VBM to upper level: is there a post-change history in vWork?', 'today derived from last month', 'IT'),
  (8, 'Vacant IDs: naming convention (contains "Vacant")', 'vacant position count', 'State BI')]
for r in OP: op.append(list(r))
wrap(op, 5); widths(op, [5, 70, 40, 16])
# sheet index on the overview
for w in wb.worksheets[1:]: ws.append(['', w.title])
wb.save(R + 'vbm-developer-spec.xlsx'); print('spec saved', len(wb.worksheets), 'sheets')
