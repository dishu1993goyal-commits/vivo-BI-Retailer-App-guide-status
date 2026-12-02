# One-page Agile BI table summary: every table (existing / new / upload / full) with the columns needed, comma-separated.
import datetime
from collections import OrderedDict
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
R = '/home/claude/site-branch/'
exec(open(R + 'tools/vbm_fulltables.py').read().split("if __name__")[0])
RQ = load_workbook(R + 'vbm-agilebi-requirement.xlsx')
DB = 'app_vwork_indwarehouse.'
TB = {}
for r in RQ['2 Tables required'].iter_rows(min_row=5, values_only=True):
    if r[0]: TB[r[0]] = r
COL = OrderedDict()
for r in RQ['3 Columns required'].iter_rows(min_row=5, values_only=True):
    if r[0]: COL.setdefault(r[1], []).append(r)
clean = lambda h: str(h).replace('*', '').strip()
def vwpath(p): return p if p.startswith(('vWork', 'Not in')) else 'vWork › ' + p
FULLN = {'T03': 'F03', 'T04': 'F04', 'T06': 'F07', 'T07': 'F05'}

rows = []   # (section, #, table, vwork path, status, columns required, columns missing / to confirm, use)
for tid in ('T01', 'T02', 'T03', 'T04'):
    t = TB[tid]; cs = COL[tid]
    miss = [clean(c[4]) for c in cs if str(c[11]).startswith('⚠')]
    extra = {'T03': 'Keep RESIGNED employees (13 months).', 'T04': 'Must equal Sale report with Statistics identification (Background / System) as a column.'}.get(tid, '')
    rows.append(('A. EXISTING TABLES — confirm / add columns', t[4].replace(DB, ''), vwpath(t[2]), 'Exists',
                 ', '.join(clean(c[4]) for c in cs), (', '.join(miss) + '. ' if miss else 'Confirm names only. ') + extra + (' Full list: ' + FULLN[tid] + '.' if tid in FULLN else ''), t[11]))
for tid in ('T05', 'T06', 'T07', 'T08'):
    t = TB[tid]; cs = COL[tid]
    rows.append(('B. NEW TABLES — required for the VBM dashboard', t[4].replace('NEW (optional): ', '').replace('NEW: ', '').replace(DB, ''), vwpath(t[2]), 'Missing — create' if tid != 'T08' else 'Missing — optional',
                 ', '.join(clean(c[4]) for c in cs), 'Whole table missing.' + (' Bring all columns as ' + FULLN[tid] + '.' if tid in FULLN else ''), t[11]))
UP = {'T12': 'Store code, Month (YYYY-MM), Plan type, Quantity, Amount, V-Shield partner mapped', 'T13': 'Store code, Month (YYYY-MM), Store Device Target Volume, Store Device Target Value, Store V-Shield Target Volume',
      'T14': 'Store code, Final VBM ID, Remark', 'T15': 'Key, Value (state map rule → state code, state → A/B/C category, store type → GT/NMT/RMT/EXC/EXCLUDE, attrition red line %)'}
for tid in ('T12', 'T13', 'T14', 'T15'):
    t = TB[tid]
    rows.append(('C. UPLOAD TABLES — data not in vWork (monthly Excel)', t[4].replace('NEW: ', '').replace(DB, ''), 'Manual upload (vbm-vwork-templates.xlsx)', 'Missing — create', UP[tid], 'Whole table missing + upload route for BI.', t[11]))
for f in FULL:
    req = [r[0] for r in f['rows'] if not r[3].startswith('Exclude')]
    xs = [r[0] for r in f['rows'] if r[3].startswith('Exclude')]
    conf = [r[0] for r in f['rows'] if r[3].startswith('Confirm')]
    st = 'Exists — add all columns' if f['status'].startswith('Exists') else 'Missing — create'
    note = ('Leave out (personal data): ' + ', '.join(clean(x) for x in xs) + '. ' if xs else '') + ('Confirm names: ' + ', '.join(conf) + '.' if conf else '') or 'All columns of the export.'
    rows.append(('D. FULL vWORK TABLES — all columns (for more KPIs & datasets)', f['id'] + ' · ' + f['table'].split(' ')[0], vwpath(f['path'].replace('vWork › ', '')), st, ', '.join(clean(x) for x in req), note, f['kpi'].split(' NOTE')[0]))

wb = Workbook(); ws = wb.active; ws.title = 'Agile BI tables — one page'
ws.sheet_view.showGridLines = False
DK, GOLD2 = '15100A', 'E3C46B'
thin = Side(style='thin', color='D9CDAE'); BOX = Border(left=thin, right=thin, top=thin, bottom=thin)
W = [4, 30, 34, 16, 100, 44, 30]
for i, w in enumerate(W, 1): ws.column_dimensions[chr(64 + i)].width = w
for c in range(1, 8):
    for r in (1, 2): ws.cell(row=r, column=c).fill = PatternFill('solid', fgColor=DK)
ws['A1'] = 'VBM Dashboard — Agile BI table requirement (one page)'; ws['A1'].font = Font(name='Cambria', bold=True, size=15, color='FFFFFF')
ws['A2'] = 'Schema: ' + DB.rstrip('.') + ' (Starrocks_pro) · vivo BI HO · ' + datetime.date(2026, 12, 2).strftime('%d %b %Y') + ' · detail: vbm-agilebi-requirement.xlsx'
ws['A2'].font = Font(italic=True, size=9.5, color=GOLD2)
H = ['#', 'Agile BI table (existing / proposed name)', 'vWork path (report / master)', 'Status', 'Columns / fields required (comma separated, exact vWork header)', 'Missing / to confirm / leave out', 'Used for']
for j, h in enumerate(H, 1):
    c = ws.cell(row=4, column=j, value=h); c.font = Font(bold=True, size=9.5, color=DK); c.fill = PatternFill('solid', fgColor=GOLD2); c.alignment = Alignment(wrap_text=True, vertical='center'); c.border = BOX
ws.row_dimensions[4].height = 30
r = 5; n = 0; sec = None
SECF = {'A': 'D7EFDF', 'B': 'F8D7D3', 'C': 'FCEBC7', 'D': 'DCE6F2'}
for row in rows:
    if row[0] != sec:
        sec = row[0]
        ws.cell(row=r, column=1, value=sec).font = Font(bold=True, size=10, color=DK)
        for c in range(1, 8): ws.cell(row=r, column=c).fill = PatternFill('solid', fgColor=SECF[sec[0]]); ws.cell(row=r, column=c).border = BOX
        ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=7); ws.row_dimensions[r].height = 18; r += 1
    n += 1
    vals = [n, row[1], row[2], row[3], row[4], row[5], row[6]]
    for j, v in enumerate(vals, 1):
        c = ws.cell(row=r, column=j, value=v); c.alignment = Alignment(wrap_text=True, vertical='top'); c.border = BOX
        c.font = Font(size=8 if j == 5 else 8.5, bold=(j == 2), color=('B42318' if j == 4 and str(v).startswith('Missing') else '9A6A00' if j == 4 else DK))
    L = len(row[4]); ws.row_dimensions[r].height = max(30, 11 * (L // 185 + 1) + 6)
    r += 1
ws.cell(row=r + 1, column=1, value='Status: Exists = already in Agile BI (confirm column names) · Missing — create = IT to add the table · Columns in column E are what the VBM dashboard (A-C) or the full KPI library (D) uses. Personal fields are left out for privacy.').font = Font(italic=True, size=8.5, color='6B6250')
ws.merge_cells(start_row=r + 1, start_column=1, end_row=r + 1, end_column=7)
ws.freeze_panes = 'A5'
ws.page_setup.orientation = 'landscape'; ws.page_setup.paperSize = ws.PAPERSIZE_A3; ws.page_setup.fitToWidth = 1; ws.page_setup.fitToHeight = 1; ws.sheet_properties.pageSetUpPr.fitToPage = True
ws.page_margins.left = ws.page_margins.right = 0.25; ws.page_margins.top = ws.page_margins.bottom = 0.3
ws.print_area = 'A1:G%d' % (r + 1)
wb.save(R + 'vbm-agilebi-tables-onepager.xlsx'); print('rows', n)
