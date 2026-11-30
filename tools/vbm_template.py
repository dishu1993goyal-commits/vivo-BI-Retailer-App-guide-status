# Makes the VBM dashboard Excel files served by the site:
#   vbm-import-template.xlsx  — the import template (one sheet per vWork export, dropdowns, formulas sheet)
#   vbm-demo-data.xlsx        — a filled example (3 states, 3 months) to try the tool
# Run: python3 tools/vbm_template.py   (reads the indicator list from netlify/lib/vbm-engine.mjs)
import json, subprocess, random, datetime, calendar
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.comments import Comment
from openpyxl.utils import get_column_letter

ROOT = '/home/claude/site-branch/'
M = json.loads(subprocess.check_output(['node', '-e', 'import("' + ROOT + 'netlify/lib/vbm-engine.mjs").then(E=>console.log(JSON.stringify({m:E.MEASURES,s:E.SERIES,c:E.CHANNELS})))']))
PURPLE, LAV, GREY = '4B2BD9', 'EEEAFE', 'F5F6FA'
thin = Side(style='thin', color='D9DCE8')

SHEETS = [
    ('VBM Master', 'vWork → employee master, filter Designation = VBM', [
        ('VBM Code', True, 'Employee code of the VBM, exactly as in vWork'), ('VBM Name', True, ''), ('State', True, 'State company name as used in the BI dashboard (e.g. Haryana, MHN, Delhi)'),
        ('Zone / Branch', False, 'Branch or zone of the VBM'), ('Date of Joining', True, 'DD-MM-YYYY'), ('Date of Leaving', False, 'Blank if still working. Used for Attrition.'),
        ('Status', False, 'Active / Inactive'), ('Promotion Date', False, 'Date the VBM was promoted (counts in Promotion for that month)'), ('Designation', False, 'VBM')]),
    ('VBA Master', 'vWork → employee master, filter Designation = VBA / promoter', [
        ('VBA Code', True, 'Employee code of the promoter'), ('VBA Name', True, ''), ('VBM Code', True, 'Code of the VBM the VBA reports to'), ('Store Code', True, 'Store where the VBA is posted — makes that store a PO (promoter outlet)'),
        ('State', False, ''), ('Date of Joining', True, 'DD-MM-YYYY'), ('Date of Leaving', False, 'Blank if still working'), ('Status', False, 'Active / Inactive')]),
    ('Store Master', 'vWork → retailer / WOD master with VBM mapping', [
        ('Store Code', True, 'Retailer / dealer code as in vWork sales'), ('Store Name', True, ''), ('State', True, ''), ('Zone / Branch', False, ''), ('City', False, ''),
        ('Channel', True, 'GT / Exclusive / RKA/LKA — for the WOD classification tile'), ('VBM Code', False, 'VBM the store is mapped to (Mapped WOD). If blank, the VBM of the VBA posted there is used.'), ('Status', False, 'Active / Closed')]),
    ('Model Master', 'Model list with series and price (DP or MOP)', [
        ('Model', True, 'Model name exactly as in the Sales sheet'), ('Series', True, 'Y Series / Y Series Premium / Ve Series / V & V Pro Series / X Series / X Fold'), ('Price', True, 'Unit price in ₹ (decides the price band: <20K, 20–30K, 30K+)')]),
    ('Sales', 'vWork → sell-out / activation report (one row per store × model × day, or per IMEI)', [
        ('Date', True, 'Sale date (or put the month in a Month column)'), ('Store Code', True, ''), ('Store Name', False, ''), ('State', False, ''), ('Model', True, ''),
        ('Qty', True, 'Units'), ('Value', False, '₹ value. If blank: Qty × model price'), ('VBA Code', False, 'Promoter who made the sale (for VBA productivity and VBA performance)')]),
    ('VBM Targets', 'Monthly targets and assessment score per VBM', [
        ('Month', True, 'e.g. Nov-2026'), ('VBM Code', True, ''), ('VBM Name', False, ''), ('Volume Target', True, 'Units target for the month'), ('>20K Volume Target', False, 'Units target for models of ₹20K and above'),
        ('>5 Unit Sale WOD Target', False, 'Number of mapped stores that should sell 5+ units'), ('Assessment Score', False, 'Score out of 100 (or 0–1)'), ('VBA Productivity Target', False, 'Units per VBA. Blank = the tool setting (30)')]),
    ('VBA Targets', 'Optional — monthly target per VBA (for the VBA Sales Performance chart)', [
        ('Month', True, ''), ('VBA Code', True, ''), ('VBA Name', False, ''), ('Volume Target', True, '')]),
]

def head(ws, cols, note):
    ws.sheet_properties.tabColor = PURPLE
    ws.append([note]); ws['A1'].font = Font(italic=True, color='6B7090', size=9); ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=len(cols))
    ws.append([c[0] + (' *' if c[1] else '') for c in cols])
    for i, c in enumerate(cols, 1):
        cell = ws.cell(row=2, column=i); cell.font = Font(bold=True, color='FFFFFF'); cell.fill = PatternFill('solid', fgColor=PURPLE if c[1] else '7C6CE0')
        cell.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True); cell.border = Border(top=thin, bottom=thin, left=thin, right=thin)
        if c[2]: cell.comment = Comment(c[2], 'BI')
        ws.column_dimensions[get_column_letter(i)].width = max(14, len(c[0]) + 6)
    ws.row_dimensions[2].height = 30; ws.freeze_panes = 'A3'

def lists(wb):
    ls = wb.create_sheet('Lists'); ls.sheet_properties.tabColor = '9AA0B8'
    data = [('Channel', M['c']), ('Series', M['s'][:-1]), ('Status', ['Active', 'Inactive']), ('Store status', ['Active', 'Closed'])]
    for j, (h, L) in enumerate(data, 1):
        ls.cell(row=1, column=j, value=h).font = Font(bold=True)
        for i, v in enumerate(L, 2): ls.cell(row=i, column=j, value=v)
        ls.column_dimensions[get_column_letter(j)].width = 20
    return {h: "Lists!$%s$2:$%s$%d" % (get_column_letter(j), get_column_letter(j), len(L) + 1) for j, (h, L) in enumerate(data, 1)}

def validate(wb, L):
    def dv(ws, col, ref, n=5000):
        v = DataValidation(type='list', formula1='=' + ref, allow_blank=True, showErrorMessage=False); ws.add_data_validation(v); v.add('%s3:%s%d' % (col, col, n))
    dv(wb['Store Master'], 'F', L['Channel']); dv(wb['Store Master'], 'H', L['Store status'])
    dv(wb['Model Master'], 'B', L['Series']); dv(wb['VBM Master'], 'G', L['Status']); dv(wb['VBA Master'], 'H', L['Status'])
    for nm, cols in [('VBM Master', 'EFH'), ('VBA Master', 'FG'), ('Sales', 'A')]:
        for c in cols:
            for r in range(3, 3000): wb[nm]['%s%d' % (c, r)].number_format = 'DD-MM-YYYY'

def readme(wb, demo):
    ws = wb.active; ws.title = 'Read me'; ws.sheet_properties.tabColor = 'F5B800'
    rows = [['VBM Dashboard — data import ' + ('(DEMO DATA — for trying the tool)' if demo else 'template')], [],
            ['How to use'], ['1. Export each report from vWork (or copy it) into the matching sheet. Column order does not matter and vWork\'s own column names are understood.'],
            ['2. Fill the purple (*) columns. Light columns are optional but give more indicators.'],
            ['3. One file can carry several months: the month comes from the Date column of Sales and the Month column of Targets.'],
            ['4. In the app or web portal open Smart tools → VBM Dashboard → Upload data, choose this file (or several vWork files at once) and press Save.'],
            ['5. Masters (VBM, VBA, Store, Model) are a snapshot: past months use Date of Joining / Leaving to know who was working then.'],
            [], ['Sheets'], ]
    for nm, note, cols in SHEETS: rows.append([nm, note])
    rows += [['Formulas', 'How every indicator is worked out'], ['Lists', 'Dropdown values (Channel, Series, Status)'], [], ['A separate employee master works too: one sheet with Employee Code, Name, Designation (VBM / VBA), Reporting Manager Code, Store Code, State, dates — the tool splits VBMs and VBAs by Designation.']]
    for r in rows: ws.append(r)
    ws['A1'].font = Font(bold=True, size=15, color=PURPLE); ws['A3'].font = Font(bold=True); ws['A10'].font = Font(bold=True)
    ws.column_dimensions['A'].width = 26; ws.column_dimensions['B'].width = 90

def formulas(wb):
    ws = wb.create_sheet('Formulas'); ws.sheet_properties.tabColor = '13693F'
    ws.append(['Indicator', 'Code (for custom formulas)', 'Formula / logic']);
    for c in ws[1]: c.font = Font(bold=True, color='FFFFFF'); c.fill = PatternFill('solid', fgColor='13693F')
    for m in M['m']: ws.append([m[1], m[0], m[3]])
    for r in ws.iter_rows(min_row=2):
        r[2].alignment = Alignment(wrap_text=True, vertical='top')
    ws.column_dimensions['A'].width = 32; ws.column_dimensions['B'].width = 18; ws.column_dimensions['C'].width = 110; ws.freeze_panes = 'A2'

def book(demo):
    wb = Workbook(); readme(wb, demo)
    for nm, note, cols in SHEETS: head(wb.create_sheet(nm), cols, note)
    formulas(wb); L = lists(wb); validate(wb, L)
    return wb

def d(y, m, dd): return datetime.date(y, m, dd)

wb = book(False)
ex = {'VBM Master': [['VBM1001', 'Manish Kumar', 'Haryana', 'Zone 1', d(2023, 4, 3), None, 'Active', None, 'VBM']],
      'VBA Master': [['VBA5001', 'Ravi Sharma', 'VBM1001', 'HR0231', 'Haryana', d(2025, 3, 10), None, 'Active']],
      'Store Master': [['HR0231', 'Shree Mobile, Sector 15', 'Haryana', 'Zone 1', 'Faridabad', 'GT', 'VBM1001', 'Active']],
      'Model Master': [['Y29 5G(8+128G)', 'Y Series', 15999], ['V60(8+256G)', 'V & V Pro Series', 38999]],
      'Sales': [[d(2026, 11, 2), 'HR0231', 'Shree Mobile, Sector 15', 'Haryana', 'Y29 5G(8+128G)', 2, 31998, 'VBA5001']],
      'VBM Targets': [['Nov-2026', 'VBM1001', 'Manish Kumar', 140, 40, 18, 82, 30]],
      'VBA Targets': [['Nov-2026', 'VBA5001', 'Ravi Sharma', 35]]}
for nm, rows in ex.items():
    for r in rows: wb[nm].append(r)
    for row in wb[nm].iter_rows(min_row=3, max_row=2 + len(rows)):
        for c in row: c.font = Font(color='9AA0B8', italic=True)
wb['Read me'].append([]); wb['Read me'].append(['The grey rows in each sheet are examples — delete them before uploading.'])
wb.save(ROOT + 'vbm-import-template.xlsx'); print('template ok')

# ---------- demo data ----------
random.seed(7)
MODELS = [('Y19e(4+64G)', 'Y Series', 8999), ('Y29 5G(8+128G)', 'Y Series', 15999), ('Y39 5G(8+128G)', 'Y Series', 18999), ('Y300 5G(8+128G)', 'Y Series Premium', 21999), ('Y400 5G(8+256G)', 'Y Series Premium', 24999),
          ('V50e(8+128G)', 'Ve Series', 28999), ('V60(8+256G)', 'V & V Pro Series', 38999), ('V60 Pro(12+256G)', 'V & V Pro Series', 44999), ('X200 FE(12+256G)', 'X Series', 54999), ('X Fold5(16+512G)', 'X Fold', 149999)]
MW = [22, 30, 18, 10, 6, 5, 4, 2, 1.2, 0.3]
STATES = [('Haryana', 'HR', ['Zone 1', 'Zone 2'], ['Manish Kumar', 'Debojeet Roy', 'Abhishek Jain', 'Dishyant Malik', 'Rohit Yadav']),
          ('Delhi', 'DL', ['North', 'South'], ['Sanjay Gupta', 'Neha Arora', 'Vikas Rana', 'Karan Mehta']),
          ('Punjab', 'PB', ['Ludhiana', 'Jalandhar'], ['Gurpreet Singh', 'Aman Bedi', 'Harjit Kaur', 'Rajat Bansal', 'Mohit Sood'])]
FIRST = ['Ravi', 'Pooja', 'Amit', 'Sunita', 'Deepak', 'Kavita', 'Rahul', 'Anjali', 'Vijay', 'Meena', 'Sachin', 'Ritu', 'Ajay', 'Priya', 'Nitin', 'Seema']
LAST = ['Sharma', 'Verma', 'Singh', 'Kumar', 'Gupta', 'Yadav', 'Mehta', 'Arora']
MONTHS = [(2026, 9), (2026, 10), (2026, 11)]
wb = book(True)
vbm_rows, vba_rows, st_rows, sales, tg, vt = [], [], [], [], [], []
for si, (st, code, zones, names) in enumerate(STATES):
    for vi, nm in enumerate(names):
        vc = 'VBM%d%02d' % (si + 1, vi + 1)
        doj = d(2022 + vi % 3, 1 + vi * 2 % 12, 5)
        dol = d(2026, 10, 18) if (si == 0 and vi == 4) else None
        promo = d(2026, 11, 1) if (si == 1 and vi == 0) or (si == 2 and vi == 3) else None
        if si == 2 and vi == 4: doj = d(2026, 10, 7)
        vbm_rows.append([vc, nm, st, zones[vi % 2], doj, dol, 'Inactive' if dol else 'Active', promo, 'VBM'])
        nstores = random.randint(26, 40)
        for k in range(nstores):
            sc = '%s%03d%d' % (code, vi * 50 + k, si)
            ch = 'Exclusive' if k < 2 else 'RKA/LKA' if k < 8 else 'GT'
            st_rows.append([sc, '%s %s %s' % (random.choice(['Shree', 'New', 'Royal', 'City', 'Galaxy', 'Om', 'Star']), random.choice(['Mobile', 'Telecom', 'Electronics', 'Communication']), k + 1), st, zones[vi % 2], random.choice(['City A', 'City B', 'City C']), ch, vc, 'Active'])
            nvba = 2 if k < 2 else 1 if k < 5 else 0
            for a in range(nvba):
                ac = 'VBA%d%02d%02d%d' % (si + 1, vi + 1, k, a)
                adol = d(2026, 11, 12) if (k == 3 and vi == 1) else None
                vba_rows.append([ac, random.choice(FIRST) + ' ' + random.choice(LAST), vc, sc, st, d(2025, 1 + k % 12, 1), adol, 'Inactive' if adol else 'Active'])
            power = (6 if k < 2 else 3.5 if k < 8 else 1.4) * (0.8 + 0.1 * vi) * (1.2 if k < 5 else 1)
            for (y, mo) in MONTHS:
                if dol and (y, mo) > (2026, 10): continue
                if random.random() < 0.13: continue
                days = calendar.monthrange(y, mo)[1]
                n = max(0, int(random.gauss(power * 4, power * 1.5)))
                agg = {}
                for _ in range(n):
                    mi = random.choices(range(len(MODELS)), MW)[0]
                    key = (mi, random.randint(1, days))
                    agg[key] = agg.get(key, 0) + 1
                vbas_here = [r[0] for r in vba_rows if r[3] == sc]
                for (mi, dd), q in agg.items():
                    m = MODELS[mi]
                    sales.append([d(y, mo, dd), sc, None, st, m[0], q, round(m[2] * q * random.uniform(.93, .99)), random.choice(vbas_here) if vbas_here and random.random() < .85 else None])
        for (y, mo) in MONTHS:
            if dol and (y, mo) > (2026, 10): continue
            lab = datetime.date(y, mo, 1).strftime('%b-%Y')
            base = int(nstores * 6.6 * (0.8 + 0.1 * vi) * random.uniform(0.9, 1.35))
            tg.append([lab, vc, nm, base, int(base * .3), int(nstores * .5), random.choice([62, 70, 78, 85, 91, 95]), 12])
for (y, mo) in MONTHS:
    lab = datetime.date(y, mo, 1).strftime('%b-%Y')
    for r in vba_rows: vt.append([lab, r[0], r[1], random.choice([8, 10, 12, 14])])
for nm, rows in [('VBM Master', vbm_rows), ('VBA Master', vba_rows), ('Store Master', st_rows), ('Model Master', [list(m) for m in MODELS]), ('Sales', sales), ('VBM Targets', tg), ('VBA Targets', vt)]:
    for r in rows: wb[nm].append(r)
wb.save(ROOT + 'vbm-demo-data.xlsx'); print('demo ok', len(sales), 'sales rows', len(vbm_rows), 'VBMs', len(vba_rows), 'VBAs', len(st_rows), 'stores')
