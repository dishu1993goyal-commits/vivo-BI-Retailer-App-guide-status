# VBM Dashboard — formula-driven Excel. Paste the vWork exports as they are into the yellow P_ sheets; the Store Base,
# Manpower Base, Dual mapping / unmapped lists and the State Summary work themselves out. Summary Data (one row per
# state-month, from the State Summary or from the app's Excel export) drives the Final raw data and the National Dashboard.
# Run: python3 tools/vbm_excel.py [out.xlsx]
import json, subprocess, sys
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.workbook.defined_name import DefinedName
from openpyxl.chart import BarChart, Reference
from openpyxl.utils import get_column_letter as CL
from openpyxl.formatting.rule import CellIsRule

ROOT = '/home/claude/site-branch/'
OUT = sys.argv[1] if len(sys.argv) > 1 else ROOT + 'vbm-dashboard-excel.xlsx'
EN = json.loads(subprocess.check_output(['node', '-e', 'import("' + ROOT + 'netlify/lib/vbm-vw.mjs").then(E=>console.log(JSON.stringify({s:E.SUMCOLS,st:E.STATE_CO,v:E.VIND})))']))
SUMCOLS, STATES, VIND = EN['s'], EN['st'], {v[0]: v for v in EN['v']}
H = json.load(open(ROOT + 'tools/vbm_vwork_heads.json'))
PUR, GRN, YEL, GRY = '4B2BD9', '13693F', 'FFF4C2', 'F3F4FA'
thin = Side(style='thin', color='D9DCE8'); BOX = Border(top=thin, bottom=thin, left=thin, right=thin)
NS, NE, NR, NER, NSAL, NI, NV, NRT, NVS, NTG = 6000, 12000, 25000, 12000, 300000, 80000, 40000, 12000, 50000, 12000
NVBM, NLIST, NSD = 800, 1500, 3000

wb = Workbook(); wb.remove(wb.active)
def hdr(ws, row, vals, fill=PUR, color='FFFFFF'):
    for i, v in enumerate(vals, 1):
        c = ws.cell(row=row, column=i, value=v); c.font = Font(bold=True, color=color, size=10); c.fill = PatternFill('solid', fgColor=fill); c.alignment = Alignment(wrap_text=True, vertical='center', horizontal='center'); c.border = BOX
def name(n, ref): wb.defined_names[n] = DefinedName(n, attr_text=ref)

# ---------------- Read me ----------------
rm = wb.create_sheet('Read me'); rm.sheet_properties.tabColor = 'F5B800'
lines = [('VBM Dashboard — formula-driven Excel', 'b16'), ('', ''),
  ('A. One state, one month (state BI team)', 'b'),
  ('1. Settings: pick the year, month and your state company.', ''),
  ('2. Export each vWork report and paste it AS IT IS (header row included) into cell A1 of the matching yellow sheet:', ''),
  ('     P_Store ← Homepage › Store   ·   P_StoreRel ← Store › Store relationship   ·   P_Retailer ← Homepage › Retailer (Retailer sheet)', ''),
  ('     P_Employee ← Personnel › Personnel Management (Personnel info — include resigned staff)   ·   P_EmpStoreRel ← Personnel info › Store relationship sheet', ''),
  ('     P_Sales ← Report › Purchase-sale-stock details › Sale (the month)   ·   P_Inventory ← …› Inventory (Background inventory)   ·   P_Visit ← Customer › Customer Visit export', ''),
  ('     Optional: P_VShield (V-Shield sales) and P_Target (store targets) — fill the template columns.', ''),
  ('3. Store Base, Manpower Base, Dual Mapping, WOD with no VBM, WOD on vacant ID and State Summary calculate by themselves (Excel: Formulas › Calculate if set to manual).', ''),
  ('4. State Summary row 3 → copy, then Summary Data › next empty row › Paste Special › Values. Do this once a month.', ''),
  ('', ''), ('B. National dashboard (HO)', 'b'),
  ('1. Paste all states\' rows into Summary Data — from each state\'s State Summary row, or in one go from the BI app (VBM Dashboard › Tables › Summary Data › Excel).', ''),
  ('2. Settings › Dashboard month: the last month to show. Final raw data and National Dashboard (cards + charts, last 6 months) update by themselves.', ''),
  ('', ''), ('Limits of this file', 'b'),
  ('Store rows %d · Employee rows %d · Store relationship rows %d · Sales rows %d · Visit rows %d. Bigger national files: use the BI app or the offline HTML dashboard (no limits) and paste their Summary Data here.' % (NS, NE, NR, NSAL, NV), ''),
  ('Sales of stores missing from P_Store are not counted here (the app lists them). Two VBMs on one store: the "Store bound" relationship is kept, else the first one (the app also uses visits).', ''),
  ('Paste values only (keep vWork\'s text dates like 2026-11-25). Do not insert columns in the calculated sheets.', '')]
for t, st in lines:
    rm.append([t]); c = rm.cell(row=rm.max_row, column=1)
    if st == 'b16': c.font = Font(bold=True, size=16, color=PUR)
    elif st == 'b': c.font = Font(bold=True, size=12)
rm.column_dimensions['A'].width = 160

# ---------------- Settings ----------------
s = wb.create_sheet('Settings'); s.sheet_properties.tabColor = PUR
s['A1'] = 'Settings'; s['A1'].font = Font(bold=True, size=14, color=PUR)
rows = [('Year', 2026), ('Month (1-12)', 11), ('Month (text)', '=B3&"-"&TEXT(B4,"00")'), ('Month start', '=B5&"-01"'), ('Month end', '=B5&"-"&TEXT(DAY(DATE(B3,B4+1,0)),"00")'),
        ('State company', 'HR'), ('Category', '=IFERROR(VLOOKUP(B8,$G$3:$H$26,2,0),"")'), ('Sales: Statistics identification', 'Background'), ('Demo — Machine type', 'Demo phone'), ('Demo — Warehouse type', 'Demo'),
        ('Mobile category', 'Mobile Phone'), ('Valid visit value', 'Yes'), ('VBM marker (System function marker)', 'VBM'), ('VBA marker', 'VBA'), ('Inventory type', 'Background inventory'),
        ('Buds category (wildcards ok)', '*Audio*'), ('Watch category (wildcards ok)', '*Wear*'), ('', ''), ('Dashboard — year', 2026), ('Dashboard — month (1-12)', 11)]
for i, (k, v) in enumerate(rows, 3):
    s.cell(row=i, column=1, value=k).font = Font(bold=True); c = s.cell(row=i, column=2, value=v)
    if k and not str(v).startswith('='): c.fill = PatternFill('solid', fgColor=YEL)
s['A23'] = 'Dashboard months'; s['A23'].font = Font(bold=True)
for i in range(6): s.cell(row=24 + i, column=2, value='=TEXT(DATE($B$21,$B$22-%d,1),"yyyy-mm")' % (5 - i))
s['D2'] = 'Store type (vWork)'; s['E2'] = 'Group'; s['D2'].font = s['E2'].font = Font(bold=True)
TYPES = [('General Trade', 'GT'), ('NKA', 'NMT'), ('LKA', 'RMT'), ('RKA', 'RMT'), ('EKA 1', 'RMT'), ('EKA 2', 'RMT'), ('EKA I', 'RMT'), ('EKA II', 'RMT'), ('Experience/franchise store', 'EXC'), ('Exclusive', 'EXC'),
         ('B2B', 'EXCLUDE'), ('After-sales maintenance', 'EXCLUDE'), ('Aftersale maintenance', 'EXCLUDE'), ('Operator store', 'EXCLUDE'), ('Operator', 'EXCLUDE'), ('Service center', 'EXCLUDE'), ('Service Centre', 'EXCLUDE'), ('Others', 'EXCLUDE'), ('Virtual', 'EXCLUDE')]
for i, (a, b) in enumerate(TYPES, 3):
    s.cell(row=i, column=4, value=a).fill = PatternFill('solid', fgColor=YEL); s.cell(row=i, column=5, value=b).fill = PatternFill('solid', fgColor=YEL)
s['D24'] = 'Groups: GT · NMT (NKA) · RMT (LKA/RKA/EKA) · EXC (Experience) count as WOD; EXCLUDE = left out of WOD and sales; any type not listed = not counted.'
s['G2'] = 'State'; s['H2'] = 'Category'; s['G2'].font = s['H2'].font = Font(bold=True)
for i, st in enumerate(STATES, 3): s.cell(row=i, column=7, value=st[0]); s.cell(row=i, column=8, value=st[1]).fill = PatternFill('solid', fgColor=YEL)
dv = DataValidation(type='list', formula1='=$G$3:$G$26', allow_blank=False); s.add_data_validation(dv); dv.add('B8')
for c, w in [('A', 36), ('B', 22), ('C', 3), ('D', 28), ('E', 12), ('F', 3), ('G', 8), ('H', 10)]: s.column_dimensions[c].width = w
for n, ref in [('MO', '$B$5'), ('MSTART', '$B$6'), ('MEND', '$B$7'), ('STCODE', '$B$8'), ('STCAT', '$B$9'), ('SID', '$B$10'), ('DEMO_MT', '$B$11'), ('DEMO_WT', '$B$12'), ('MOBCAT', '$B$13'), ('VALIDV', '$B$14'),
               ('VBMMARK', '$B$15'), ('VBAMARK', '$B$16'), ('INVTYPE', '$B$17'), ('BUDSCAT', '$B$18'), ('WATCHCAT', '$B$19'), ('DMONTHS', '$B$24:$B$29')]:
    name(n, 'Settings!' + ref)

# ---------------- paste sheets (vWork headers in row 1) ----------------
PASTE = [('P_Store', H['store']['head'][0], NS), ('P_StoreRel', H['rel']['head'][0], NR), ('P_Retailer', H['ret']['head'][0], NRT), ('P_Employee', H['emp']['head'][0], NE), ('P_EmpStoreRel', H['emprel']['head'][0], NER),
         ('P_Sales', H['sales']['head'][0], NSAL), ('P_Inventory', H['inv']['head'][0], NI), ('P_Visit', H['visit']['head'][0], NV),
         ('P_VShield', ['Store code', 'Month', 'Plan type', 'Quantity', 'Amount'], NVS), ('P_Target', ['Store code', 'Month', 'Store Device Target Volume', 'Store Device Target Value', 'Store V-Shield Target Volume'], NTG)]
for nm, head, n in PASTE:
    ws = wb.create_sheet(nm); ws.sheet_properties.tabColor = 'F5B800'
    for i, h in enumerate(head, 1):
        c = ws.cell(row=1, column=i, value=h); c.font = Font(bold=True, size=9); c.fill = PatternFill('solid', fgColor=YEL)
    ws.freeze_panes = 'A2'
def colref(sheet, header, n):
    last = 'GZ'
    return 'INDEX(%s!$A$1:$%s$%d,0,MATCH("%s",%s!$A$1:$%s$1,0))' % (sheet, last, n + 1, header.replace('"', '""'), sheet, last)
NAMES = {
 'ST_CODE': ('P_Store', 'Store code', NS), 'ST_NAME': ('P_Store', 'Store name', NS), 'ST_AGENT': ('P_Store', 'Agent*', NS), 'ST_RC': ('P_Store', 'Retailer Code', NS), 'ST_RT': ('P_Store', 'Retailer*', NS),
 'ST_TYPE': ('P_Store', 'Store Type*', NS), 'ST_STATUS': ('P_Store', 'Store status', NS), 'ST_OP': ('P_Store', 'Operation status*', NS), 'ST_PA': ('P_Store', 'Store personnel attribute', NS), 'ST_ZONE': ('P_Store', 'Zone', NS),
 'R_STORE': ('P_StoreRel', 'Store code', NR), 'R_EMP': ('P_StoreRel', 'Employee ID', NR), 'R_NAME': ('P_StoreRel', 'Name', NR), 'R_MARK': ('P_StoreRel', 'System function marker', NR), 'R_SRC': ('P_StoreRel', 'Relationship source', NR),
 'ER_STORE': ('P_EmpStoreRel', 'Store code', NER), 'ER_MARK': ('P_EmpStoreRel', 'System function marker', NER),
 'RT_CODE': ('P_Retailer', 'Retailer code', NRT), 'RT_STATUS': ('P_Retailer', 'Status', NRT), 'RT_CH': ('P_Retailer', 'Channel type*', NRT), 'RT_SUSP': ('P_Retailer', 'Whether to suspend business', NRT),
 'E_ID': ('P_Employee', 'Employee ID', NE), 'E_NAME': ('P_Employee', 'Name', NE), 'E_STATUS': ('P_Employee', 'Status', NE), 'E_GENDER': ('P_Employee', 'Gender*', NE), 'E_AGE': ('P_Employee', 'Age', NE),
 'E_YSP': ('P_Employee', 'Years of service at the post', NE), 'E_YSC': ('P_Employee', 'Years of service with the company', NE), 'E_DOB': ('P_Employee', 'Date of birth*', NE), 'E_DOJ': ('P_Employee', 'First date on board', NE),
 'E_RES': ('P_Employee', 'Resignation date', NE), 'E_RTYPE': ('P_Employee', 'Resignation type', NE), 'E_FL': ('P_Employee', 'First-level organisation', NE), 'E_ORG': ('P_Employee', 'Organization*', NE), 'E_DEP': ('P_Employee', 'Department*', NE),
 'E_POST': ('P_Employee', 'Standard post title', NE), 'E_SUB': ('P_Employee', 'Sub-post', NE), 'E_MARK': ('P_Employee', 'System function marker', NE), 'E_EFF': ('P_Employee', 'Effective date*', NE),
 'S_QTY': ('P_Sales', 'Quantity', NSAL), 'S_STORE': ('P_Sales', 'Store code', NSAL), 'S_MONTH': ('P_Sales', 'Sales date-Month', NSAL), 'S_CAT': ('P_Sales', 'Category', NSAL), 'S_MT': ('P_Sales', 'Machine type', NSAL),
 'S_WT': ('P_Sales', 'Warehouse type', NSAL), 'S_SID': ('P_Sales', 'Statistics identification', NSAL), 'S_AMT': ('P_Sales', 'Sales amount', NSAL), 'S_SER': ('P_Sales', 'Product series', NSAL), 'S_BRAND': ('P_Sales', 'Brand', NSAL),
 'I_QTY': ('P_Inventory', 'Quantity', NI), 'I_STORE': ('P_Inventory', 'Store code', NI), 'I_TYPE': ('P_Inventory', 'Inventory type', NI), 'I_CAT': ('P_Inventory', 'Category', NI),
 'V_STORE': ('P_Visit', 'Store code', NV), 'V_MARK': ('P_Visit', 'System function marker', NV), 'V_VALID': ('P_Visit', 'Valid visit?', NV), 'V_DUR': ('P_Visit', 'Visit duration (min)', NV), 'V_CHECKIN': ('P_Visit', 'Check-in time', NV),
 'VS_STORE': ('P_VShield', 'Store code', NVS), 'VS_MONTH': ('P_VShield', 'Month', NVS), 'VS_QTY': ('P_VShield', 'Quantity', NVS),
 'TG_STORE': ('P_Target', 'Store code', NTG), 'TG_MONTH': ('P_Target', 'Month', NTG), 'TG_U': ('P_Target', 'Store Device Target Volume', NTG), 'TG_V': ('P_Target', 'Store Device Target Value', NTG), 'TG_VS': ('P_Target', 'Store V-Shield Target Volume', NTG)}
for k, (sh, h, n) in NAMES.items(): name(k, colref(sh, h, n))
D10 = lambda x: 'IF(ISNUMBER({0}),TEXT({0},"yyyy-mm-dd"),LEFT({0}&"",10))'.format(x)

# ---------------- Emp Calc (one row per P_Employee row) ----------------
ec = wb.create_sheet('Emp Calc'); ec.sheet_properties.tabColor = '9AA0B8'
hdr(ec, 1, ['Employee ID', 'Is VBM', 'Date on board', 'Resignation date', 'Effective date', 'On roll at month end', 'Left this month', 'Joined this month', 'Promoted as VBM', 'In VBM list', 'Running count', 'List no.'], '9AA0B8')
for r in range(2, NE + 2):
    ec.append(['=INDEX(E_ID,ROW())&""',
      '=IF(A{r}="",0,IF(AND(NOT(ISNUMBER(SEARCH("vacant",A{r}&INDEX(E_NAME,ROW())))),OR(INDEX(E_MARK,ROW())=VBMMARK,ISNUMBER(SEARCH("VBM",INDEX(E_POST,ROW()))),ISNUMBER(SEARCH("TEAM LEADER",INDEX(E_SUB,ROW()))))),1,0))'.format(r=r),
      '=' + D10('INDEX(E_DOJ,ROW())'), '=' + D10('INDEX(E_RES,ROW())'), '=' + D10('INDEX(E_EFF,ROW())'),
      '=IF(B{r}=1,IF(AND(C{r}<>"",C{r}<=MEND,OR(D{r}="",D{r}>MEND)),1,0),0)'.format(r=r), '=IF(B{r}=1,IF(LEFT(D{r},7)=MO,1,0),0)'.format(r=r), '=IF(B{r}=1,IF(LEFT(C{r},7)=MO,1,0),0)'.format(r=r),
      '=IF(AND(B{r}=1,LEFT(E{r},7)=MO,C{r}<>"",C{r}<MSTART),1,0)'.format(r=r), '=IF(OR(F{r}=1,G{r}=1),1,0)'.format(r=r), '=N(K{p})+J{r}'.format(r=r, p=r - 1), '=IF(J{r}=1,K{r},"")'.format(r=r)])
for n, c in [('EC_ID', 'A'), ('EC_ON', 'F'), ('EC_LEFT', 'G'), ('EC_JOIN', 'H'), ('EC_PROM', 'I'), ('EC_SEQ', 'L')]: name(n, "'Emp Calc'!$%s$1:$%s$%d" % (c, c, NE + 1))

# ---------------- Store Base (Format Required for Base) — one row per P_Store row ----------------
sb = wb.create_sheet('Store Base'); sb.sheet_properties.tabColor = GRN
SBH = ['State', 'Store code', 'Store name', 'Agent', 'Retailer Code', 'Retailer', 'Store Type', 'Store status', 'Operation status', 'Store personnel attribute', 'Zone', 'Retailer Type', 'Retailer Status', 'Retailer Suspend Status',
       'VBMs on store', 'VBM V-Work ID', 'VBM Name', 'State Designation (Sub-post)', 'Vacant ID', 'Channel group', 'Excluded type', 'Counted WOD', 'Vol Sale', 'Value Sale', 'X-Series', 'V-Series', 'S Series', 'Y-Series', 'T-Series', 'IQOO',
       'IOT (vivo Buds)', 'IOT (Watch)', 'Sale WOD', 'VBM Mapping Status', 'Visit Frequency', 'Visit Duration', 'Visit Status', 'Store Inventory', 'Mapped VBA Count', 'PO store', 'Sale bucket', 'V-Shield Sale', 'Store Device Target Volume',
       'Store Device Target Value', 'Store V-Shield Target Volume', 'Dual no.', 'No-VBM no.', 'Vacant no.', 'First vacant ID']
hdr(sb, 1, SBH, GRN)
SALEC = 'S_STORE,B{r},S_MONTH,MO,S_CAT,MOBCAT,S_MT,"<>"&DEMO_MT,S_WT,"<>"&DEMO_WT,S_SID,SID'
for r in range(2, NS + 2):
    f = {'r': r, 'p': r - 1}
    first = 'INDEX(R_EMP,MATCH(1,INDEX((R_STORE=B{r})*(R_MARK=VBMMARK),0),0))'.format(**f)
    sbnd = 'INDEX(R_EMP,MATCH(1,INDEX((R_STORE=B{r})*(R_MARK=VBMMARK)*ISNUMBER(SEARCH("Store bound",R_SRC)),0),0))'.format(**f)
    sale = lambda extra: '=IF(OR(B{r}="",U{r}=1),0,SUMIFS(S_QTY,'.format(**f) + SALEC.format(**f) + extra + '))'
    sb.append(['=IF(B{r}="","",STCODE)'.format(**f), '=IF(INDEX(ST_CODE,ROW())="","",INDEX(ST_CODE,ROW())&"")', '=IF(B{r}="","",INDEX(ST_NAME,ROW())&"")'.format(**f), '=IF(B{r}="","",INDEX(ST_AGENT,ROW())&"")'.format(**f),
      '=IF(B{r}="","",INDEX(ST_RC,ROW())&"")'.format(**f), '=IF(B{r}="","",INDEX(ST_RT,ROW())&"")'.format(**f), '=IF(B{r}="","",INDEX(ST_TYPE,ROW())&"")'.format(**f), '=IF(B{r}="","",INDEX(ST_STATUS,ROW())&"")'.format(**f),
      '=IF(B{r}="","",INDEX(ST_OP,ROW())&"")'.format(**f), '=IF(B{r}="","",INDEX(ST_PA,ROW())&"")'.format(**f), '=IF(B{r}="","",INDEX(ST_ZONE,ROW())&"")'.format(**f),
      '=IF(B{r}="","",IFERROR(INDEX(RT_CH,MATCH(E{r},RT_CODE,0))&"",""))'.format(**f), '=IF(B{r}="","",IFERROR(INDEX(RT_STATUS,MATCH(E{r},RT_CODE,0))&"",""))'.format(**f), '=IF(B{r}="","",IFERROR(INDEX(RT_SUSP,MATCH(E{r},RT_CODE,0))&"",""))'.format(**f),
      '=IF(B{r}="",0,COUNTIFS(R_STORE,B{r},R_MARK,VBMMARK))'.format(**f), '=IF(O{r}=0,"",IFERROR({sb},{fi}))'.format(sb=sbnd, fi=first, **f),
      '=IF(P{r}="","",IFERROR(INDEX(E_NAME,MATCH(P{r},E_ID,0))&"",IFERROR(INDEX(R_NAME,MATCH(P{r},R_EMP,0))&"","")))'.format(**f), '=IF(P{r}="","",IFERROR(INDEX(E_SUB,MATCH(P{r},E_ID,0))&"",""))'.format(**f),
      '=IF(P{r}="",0,IF(ISNUMBER(SEARCH("vacant",P{r}&" "&Q{r})),1,0))'.format(**f), '=IF(B{r}="","",IFERROR(VLOOKUP(G{r},Settings!$D$3:$E$60,2,0),"OTHER"))'.format(**f), '=IF(T{r}="EXCLUDE",1,0)'.format(**f),
      '=IF(B{r}="",0,IF(AND(ISNUMBER(SEARCH("enable",H{r})),NOT(ISNUMBER(SEARCH("suspen",I{r}))),LEFT(N{r},1)<>"Y",NOT(ISNUMBER(SEARCH("disable",M{r}))),OR(T{r}="GT",T{r}="NMT",T{r}="RMT",T{r}="EXC")),1,0))'.format(**f),
      sale(''), '=IF(OR(B{r}="",U{r}=1),0,SUMIFS(S_AMT,'.format(**f) + SALEC.format(**f) + '))',
      sale(',S_SER,"X*"'), sale(',S_SER,"V*"'), sale(',S_SER,"S*"'), sale(',S_SER,"Y*"'), sale(',S_SER,"T*"'), sale(',S_BRAND,"iQOO*"'),
      '=IF(OR(B{r}="",U{r}=1),0,SUMIFS(S_QTY,S_STORE,B{r},S_MONTH,MO,S_CAT,BUDSCAT))'.format(**f), '=IF(OR(B{r}="",U{r}=1),0,SUMIFS(S_QTY,S_STORE,B{r},S_MONTH,MO,S_CAT,WATCHCAT))'.format(**f),
      '=IF(W{r}>0,1,0)'.format(**f), '=IF(B{r}="","",IF(AND(P{r}<>"",S{r}=0),"Yes","No"))'.format(**f),
      '=IF(B{r}="",0,COUNTIFS(V_STORE,B{r},V_CHECKIN,MO&"*",V_MARK,VBMMARK,V_VALID,VALIDV))'.format(**f), '=IF(B{r}="",0,SUMIFS(V_DUR,V_STORE,B{r},V_CHECKIN,MO&"*",V_MARK,VBMMARK,V_VALID,VALIDV))'.format(**f), '=IF(AI{r}>0,1,0)'.format(**f),
      '=IF(B{r}="",0,SUMIFS(I_QTY,I_STORE,B{r},I_TYPE,INVTYPE,I_CAT,MOBCAT))'.format(**f), '=IF(B{r}="",0,MAX(COUNTIFS(R_STORE,B{r},R_MARK,VBAMARK),COUNTIFS(ER_STORE,B{r},ER_MARK,VBAMARK)))'.format(**f), '=IF(AM{r}>0,1,0)'.format(**f),
      '=IF(B{r}="","",IF(W{r}>35,"B35",IF(W{r}>=10,"B10",IF(W{r}>=5,"B5",IF(W{r}>0,"B1","B0")))))'.format(**f),
      '=IF(OR(B{r}="",U{r}=1),0,SUMIFS(VS_QTY,VS_STORE,B{r},VS_MONTH,MO))'.format(**f), '=IF(B{r}="",0,SUMIFS(TG_U,TG_STORE,B{r},TG_MONTH,MO))'.format(**f), '=IF(B{r}="",0,SUMIFS(TG_V,TG_STORE,B{r},TG_MONTH,MO))'.format(**f), '=IF(B{r}="",0,SUMIFS(TG_VS,TG_STORE,B{r},TG_MONTH,MO))'.format(**f),
      '=IF(O{r}>=2,COUNTIF($O$2:O{r},">=2"),"")'.format(**f), '=IF(AND(V{r}=1,P{r}=""),COUNTIFS($V$2:V{r},1,$P$2:P{r},""),"")'.format(**f), '=IF(AND(V{r}=1,S{r}=1),COUNTIFS($V$2:V{r},1,$S$2:S{r},1),"")'.format(**f),
      '=IF(AND(V{r}=1,S{r}=1),IF(COUNTIFS($P$2:P{r},P{r},$V$2:V{r},1,$S$2:S{r},1)=1,1,0),0)'.format(**f)])
SBC = {h: CL(i) for i, h in enumerate(SBH, 1)}
for n, h in [('SB_CODE', 'Store code'), ('SB_VBM', 'VBM V-Work ID'), ('SB_INCL', 'Counted WOD'), ('SB_SALE', 'Sale WOD'), ('SB_VST', 'Visit Status'), ('SB_VIS', 'Visit Frequency'), ('SB_DUR', 'Visit Duration'), ('SB_VBA', 'Mapped VBA Count'),
             ('SB_CH', 'Channel group'), ('SB_U', 'Vol Sale'), ('SB_V', 'Value Sale'), ('SB_VS', 'V-Shield Sale'), ('SB_TU', 'Store Device Target Volume'), ('SB_TV', 'Store Device Target Value'), ('SB_TS', 'Store V-Shield Target Volume'),
             ('SB_EXCL', 'Excluded type'), ('SB_PO', 'PO store'), ('SB_VAC', 'Vacant ID'), ('SB_BK', 'Sale bucket'), ('SB_DUALNO', 'Dual no.'), ('SB_UNNO', 'No-VBM no.'), ('SB_VACNO', 'Vacant no.'), ('SB_VACFIRST', 'First vacant ID'),
             ('SB_BUDS', 'IOT (vivo Buds)'), ('SB_WATCH', 'IOT (Watch)'), ('SB_INV', 'Store Inventory'), ('SB_NV', 'VBMs on store'), ('SB_X', 'X-Series'), ('SB_V2', 'V-Series'), ('SB_S', 'S Series'), ('SB_Y', 'Y-Series'), ('SB_T', 'T-Series'), ('SB_IQ', 'IQOO')]:
    c = SBC[h]; name(n, "'Store Base'!$%s$1:$%s$%d" % (c, c, NS + 1))
sb.freeze_panes = 'C2'
for i in range(1, len(SBH) + 1): sb.column_dimensions[CL(i)].width = 14

# ---------------- Manpower Base ----------------
mp = wb.create_sheet('Manpower Base'); mp.sheet_properties.tabColor = GRN
MPH = ['State', 'First-level organisation', 'Employee ID', 'Name', 'Status', 'Gender', 'Age', 'Years of service at the post', 'Years of service with the company', 'Date of birth', 'First date on board', 'Resignation date', 'Resignation type',
       'Organization', 'Department', 'Standard post title', 'Sub-post', 'System function marker', 'Mapped VBA', 'VBM Mapped WOD', 'Active WOD', 'WOD Coverage %', 'WOD Visited', 'Visit %', 'Overall Visits', 'Duration (Mins)', 'Visit Duration per Visit',
       'Exclusive WOD', 'GT WOD', 'LKA/RKA WOD', 'NKA WOD', 'V-Shield Potential', 'V-Shield Sale', 'V-Shield Achievement %', 'Sell out Potential Vol', 'Sell out Potential Val', 'Sell out Achievement Vol', 'Sell out Achievement Val',
       'Sell out Achievement Vol %', 'Sell out Achievement Val %', 'VBM ASP', 'V-Shield Attach', 'On roll at month end', 'Left this month', 'Joined this month', 'Promoted as VBM']
hdr(mp, 1, MPH, GRN)
EF = ['E_FL', 'E_ID', 'E_NAME', 'E_STATUS', 'E_GENDER', 'E_AGE', 'E_YSP', 'E_YSC', 'E_DOB', 'E_DOJ', 'E_RES', 'E_RTYPE', 'E_ORG', 'E_DEP', 'E_POST', 'E_SUB', 'E_MARK']
for r in range(2, NVBM + 2):
    f = {'r': r}; row = ['=IF($AV{r}="","",STCODE)'.format(**f)]
    row += ['=IF($AV{r}="","",INDEX(%s,$AV{r})&"")'.format(**f) % e for e in EF]
    I = 'SB_VBM,$C{r},SB_INCL,1'.format(**f)
    row += ['=IF($AV{r}="","",SUMIFS(SB_VBA,%s))'.format(**f) % I, '=IF($AV{r}="","",COUNTIFS(%s))'.format(**f) % I, '=IF($AV{r}="","",COUNTIFS(%s,SB_SALE,1))'.format(**f) % I, '=IF($AV{r}="","",IFERROR(U{r}/T{r},0))'.format(**f),
            '=IF($AV{r}="","",COUNTIFS(%s,SB_VST,1))'.format(**f) % I, '=IF($AV{r}="","",IFERROR(W{r}/T{r},0))'.format(**f), '=IF($AV{r}="","",SUMIFS(SB_VIS,%s))'.format(**f) % I, '=IF($AV{r}="","",SUMIFS(SB_DUR,%s))'.format(**f) % I, '=IF($AV{r}="","",IFERROR(Z{r}/Y{r},0))'.format(**f),
            '=IF($AV{r}="","",COUNTIFS(%s,SB_CH,"EXC"))'.format(**f) % I, '=IF($AV{r}="","",COUNTIFS(%s,SB_CH,"GT"))'.format(**f) % I, '=IF($AV{r}="","",COUNTIFS(%s,SB_CH,"RMT"))'.format(**f) % I, '=IF($AV{r}="","",COUNTIFS(%s,SB_CH,"NMT"))'.format(**f) % I,
            '=IF($AV{r}="","",SUMIFS(SB_TS,%s))'.format(**f) % I, '=IF($AV{r}="","",SUMIFS(SB_VS,%s))'.format(**f) % I, '=IF($AV{r}="","",IFERROR(AG{r}/AF{r},0))'.format(**f),
            '=IF($AV{r}="","",SUMIFS(SB_TU,%s))'.format(**f) % I, '=IF($AV{r}="","",SUMIFS(SB_TV,%s))'.format(**f) % I, '=IF($AV{r}="","",SUMIFS(SB_U,%s))'.format(**f) % I, '=IF($AV{r}="","",SUMIFS(SB_V,%s))'.format(**f) % I,
            '=IF($AV{r}="","",IFERROR(AK{r}/AI{r},0))'.format(**f), '=IF($AV{r}="","",IFERROR(AL{r}/AJ{r},0))'.format(**f), '=IF($AV{r}="","",IFERROR(AL{r}/AK{r},0))'.format(**f), '=IF($AV{r}="","",IFERROR(AG{r}/AK{r},0))'.format(**f),
            '=IF($AV{r}="","",INDEX(EC_ON,$AV{r}))'.format(**f), '=IF($AV{r}="","",INDEX(EC_LEFT,$AV{r}))'.format(**f), '=IF($AV{r}="","",INDEX(EC_JOIN,$AV{r}))'.format(**f), '=IF($AV{r}="","",INDEX(EC_PROM,$AV{r}))'.format(**f),
            '=IFERROR(MATCH(ROW()-1,EC_SEQ,0),"")']
    K = CL(len(row)); row = [x.replace('$AV', '$' + K) for x in row]
    mp.append(row)
mp.cell(row=1, column=len(MPH) + 1, value='(row in P_Employee)').font = Font(size=8, color='9AA0B8')
for c in ['V', 'X', 'AH', 'AM', 'AN', 'AP']:
    for r in range(2, NVBM + 2): mp['%s%d' % (c, r)].number_format = '0.0%'
mp.freeze_panes = 'E2'

# ---------------- exception lists ----------------
def listsheet(title, seqname, heads, cols, color='B42318'):
    ws = wb.create_sheet(title); ws.sheet_properties.tabColor = color; hdr(ws, 1, heads, color)
    for r in range(2, NLIST + 2):
        ws.append(['=IFERROR(MATCH(ROW()-1,%s,0),"")' % seqname] + [c.format(r=r) for c in cols])
    ws.column_dimensions['A'].hidden = True
    for i in range(2, len(heads) + 1): ws.column_dimensions[CL(i)].width = 22
    return ws
listsheet('Dual Mapping', 'SB_DUALNO', ['row', 'Store code', 'Store name', 'Store type', 'VBMs on store', 'VBM kept (Store bound / first)', 'First VBM in Store relationship', 'Last VBM in Store relationship'],
          ['=IF($A{r}="","",INDEX(SB_CODE,$A{r}))', '=IF($A{r}="","",INDEX(\'Store Base\'!$C:$C,$A{r}))', '=IF($A{r}="","",INDEX(\'Store Base\'!$G:$G,$A{r}))', '=IF($A{r}="","",INDEX(SB_NV,$A{r}))', '=IF($A{r}="","",INDEX(SB_VBM,$A{r}))',
           '=IF($A{r}="","",INDEX(R_EMP,MATCH(1,INDEX((R_STORE=B{r})*(R_MARK=VBMMARK),0),0)))', '=IF($A{r}="","",LOOKUP(2,1/((R_STORE=B{r})*(R_MARK=VBMMARK)),R_EMP))'])
listsheet('WOD with no VBM', 'SB_UNNO', ['row', 'Store code', 'Store name', 'Store type', 'Zone', 'Vol Sale'], ['=IF($A{r}="","",INDEX(SB_CODE,$A{r}))', '=IF($A{r}="","",INDEX(\'Store Base\'!$C:$C,$A{r}))', '=IF($A{r}="","",INDEX(\'Store Base\'!$G:$G,$A{r}))', '=IF($A{r}="","",INDEX(\'Store Base\'!$K:$K,$A{r}))', '=IF($A{r}="","",INDEX(SB_U,$A{r}))'])
listsheet('WOD on vacant ID', 'SB_VACNO', ['row', 'Store code', 'Store name', 'Vacant ID', 'Vol Sale'], ['=IF($A{r}="","",INDEX(SB_CODE,$A{r}))', '=IF($A{r}="","",INDEX(\'Store Base\'!$C:$C,$A{r}))', '=IF($A{r}="","",INDEX(SB_VBM,$A{r}))', '=IF($A{r}="","",INDEX(SB_U,$A{r}))'])

# ---------------- State Summary ----------------
ss = wb.create_sheet('State Summary'); ss.sheet_properties.tabColor = PUR
ss['A1'] = 'State Summary — copy row 3 and paste VALUES into the next empty row of Summary Data'; ss['A1'].font = Font(bold=True, size=12, color=PUR)
CNT = lambda crit: 'COUNTIFS(SB_INCL,1%s)' % crit
SF = {'vbm': 'SUM(EC_ON)', 'attr': 'SUM(EC_LEFT)', 'join': 'SUM(EC_JOIN)', 'vacant': 'SUM(SB_VACFIRST)', 'promIn': 'SUM(EC_PROM)', 'promOut': '0',
  'vol': 'SUM(SB_U)', 'val': 'SUM(SB_V)', 'poU': 'SUMIFS(SB_U,SB_PO,1)', 'npoU': 'SUMIFS(SB_U,SB_PO,0)', 'gtU': 'SUMIFS(SB_U,SB_CH,"GT")', 'nmtU': 'SUMIFS(SB_U,SB_CH,"NMT")', 'rmtU': 'SUMIFS(SB_U,SB_CH,"RMT")', 'excU': 'SUMIFS(SB_U,SB_CH,"EXC")',
  'poWod': CNT(',SB_PO,1'), 'npoWod': CNT(',SB_PO,0'), 'wod': 'SUM(SB_INCL)', 'unmapped': CNT(',SB_VBM,""'), 'vacWod': CNT(',SB_VAC,1'), 'saleWod': CNT(',SB_SALE,1'), 'vsWod': CNT(',SB_VS,">0"'),
  'gtWod': CNT(',SB_CH,"GT"'), 'nmtWod': CNT(',SB_CH,"NMT"'), 'rmtWod': CNT(',SB_CH,"RMT"'), 'excWod': CNT(',SB_CH,"EXC"'), 'poVs': 'SUMIFS(SB_VS,SB_PO,1)', 'npoVs': 'SUMIFS(SB_VS,SB_PO,0)', 'vs': 'SUM(SB_VS)',
  'visited': CNT(',SB_VST,1'), 'visits': 'SUMIFS(SB_VIS,SB_INCL,1)', 'dur': 'SUMIFS(SB_DUR,SB_INCL,1)', 'buds': 'SUM(SB_BUDS)', 'watch': 'SUM(SB_WATCH)', 'inv': 'SUM(SB_INV)', 'tu': 'SUM(SB_TU)', 'tv': 'SUM(SB_TV)', 'ts': 'SUM(SB_TS)', 'dual': 'MAX(0,MAX(SB_DUALNO))',
  'serX': 'SUM(SB_X)', 'serV': 'SUM(SB_V2)', 'serS': 'SUM(SB_S)', 'serY': 'SUM(SB_Y)', 'serT': 'SUM(SB_T)', 'seriQOO': 'SUM(SB_IQ)'}
for i, b in enumerate(['b35', 'b10', 'b5', 'b1', 'b0']):
    code = ['B35', 'B10', 'B5', 'B1', 'B0'][i]
    SF[b + 'w'] = CNT(',SB_BK,"%s"' % code); SF[b + 'uv'] = CNT(',SB_BK,"%s",SB_VST,1' % code); SF[b + 'tv'] = 'SUMIFS(SB_VIS,SB_INCL,1,SB_BK,"%s",SB_VST,1)' % code; SF[b + 'du'] = 'SUMIFS(SB_DUR,SB_INCL,1,SB_BK,"%s",SB_VST,1)' % code
hdr(ss, 2, ['Month', 'State', 'Category'] + [c[1] for c in SUMCOLS], PUR)
ss.append(['=MO', '=STCODE', '=STCAT'] + ['=' + SF[c[0]] if c[0] != 'promOut' else "='State Summary'!B9" for c in SUMCOLS])
ss.row_dimensions[2].height = 60
# readable block with indicators
ss['A6'] = 'Indicators'; ss['A6'].font = Font(bold=True, size=12)
ss['A8'] = 'Promoted from VBM to upper level (type it)'; ss['B8'] = '';
ss['A9'] = 'value used'; ss['B9'] = '=N(B8)'; ss['B8'].fill = PatternFill('solid', fgColor=YEL)
SCOL = {c[0]: CL(4 + i) for i, c in enumerate(SUMCOLS)}
def comp_ss(k): return "'State Summary'!$%s$3" % SCOL[k]
RAT = {   # indicator → formula on the counts (k → count)
 'VBM': '{vbm}', 'ATTR': '{attr}', 'ATTR_PCT': 'IFERROR({attr}/{vbm},0)', 'JOIN': '{join}', 'VACANT': '{vacant}', 'PROM_IN': '{promIn}', 'VOL': '{vol}', 'VAL': '{val}', 'ASP': 'IFERROR({val}/{vol},0)',
 'PROD_VOL': 'IFERROR({vol}/{vbm},0)', 'PROD_VAL': 'IFERROR({val}/{vbm},0)', 'PO_SHARE': 'IFERROR({poU}/{vol},0)', 'PO_VS': '{poVs}', 'NPO_VS': '{npoVs}', 'VS': '{vs}', 'WOD': '{wod}', 'SALE_WOD': '{saleWod}',
 'SALE_WOD_PCT': 'IFERROR({saleWod}/{wod},0)', 'PO_WOD': '{poWod}', 'NPO_WOD': '{npoWod}', 'UNMAPPED_WOD': '{unmapped}', 'VACANT_WOD': '{vacWod}', 'GT_WOD': '{gtWod}', 'NMT_WOD': '{nmtWod}', 'RMT_WOD': '{rmtWod}', 'EXC_WOD': '{excWod}',
 'VISIT_COV': 'IFERROR({visited}/{wod},0)', 'VISIT_FREQ': 'IFERROR({visits}/{visited},0)', 'DUR_PER_VISIT': 'IFERROR({dur}/{visits},0)',
 'B35_COV': 'IFERROR({b35uv}/{b35w},0)', 'B10_COV': 'IFERROR({b10uv}/{b10w},0)', 'B5_COV': 'IFERROR({b5uv}/{b5w},0)', 'B35_FREQ': 'IFERROR({b35tv}/{b35uv},0)', 'B10_FREQ': 'IFERROR({b10tv}/{b10uv},0)', 'B5_FREQ': 'IFERROR({b5tv}/{b5uv},0)',
 'BUDS_ATT': 'IFERROR({buds}/{vol},0)', 'VS_ATTACH': 'IFERROR({vs}/{vol},0)', 'ACH_U': 'IFERROR({vol}/{tu},0)', 'DUAL': '{dual}'}
r = 10
for k, fml in RAT.items():
    v = VIND.get(k); ss.cell(row=r, column=1, value=v[1] if v else k).font = Font(bold=True)
    c = ss.cell(row=r, column=2, value='=' + fml.format(**{x: comp_ss(x) for x in SCOL}))
    c.number_format = '0.0%' if v and v[2] == '%' else '#,##0.0' if v and v[2] == 'd' else '#,##0'
    ss.cell(row=r, column=3, value=v[3] if v else '').alignment = Alignment(wrap_text=True)
    r += 1
ss.column_dimensions['A'].width = 34; ss.column_dimensions['B'].width = 16; ss.column_dimensions['C'].width = 110

# ---------------- Summary Data (history: one row per state-month) ----------------
sd = wb.create_sheet('Summary Data'); sd.sheet_properties.tabColor = PUR
hdr(sd, 1, ['Month', 'State', 'Category'] + [c[1] for c in SUMCOLS], PUR); sd.freeze_panes = 'D2'; sd.row_dimensions[1].height = 60
SDC = {c[0]: CL(4 + i) for i, c in enumerate(SUMCOLS)}
name('SD_MONTH', "'Summary Data'!$A$2:$A$%d" % (NSD + 1)); name('SD_STATE', "'Summary Data'!$B$2:$B$%d" % (NSD + 1)); name('SD_CAT', "'Summary Data'!$C$2:$C$%d" % (NSD + 1))
for k, c in SDC.items(): name('SD_' + k, "'Summary Data'!$%s$2:$%s$%d" % (c, c, NSD + 1))

# ---------------- Final raw data (states × KPI × 6 months) ----------------
fr = wb.create_sheet('Final raw data'); fr.sheet_properties.tabColor = GRN
KP = ['VBM', 'ATTR', 'ATTR_PCT', 'JOIN', 'VACANT', 'PROM_IN', 'VOL', 'VAL', 'ASP', 'PROD_VOL', 'PROD_VAL', 'PO_SHARE', 'PO_VS', 'NPO_VS', 'VS', 'WOD', 'SALE_WOD', 'SALE_WOD_PCT', 'PO_WOD', 'NPO_WOD', 'UNMAPPED_WOD',
      'GT_WOD', 'NMT_WOD', 'RMT_WOD', 'EXC_WOD', 'VISIT_COV', 'VISIT_FREQ', 'B35_COV', 'B10_COV', 'B5_COV', 'B35_FREQ', 'B10_FREQ', 'B5_FREQ']
ROWS = [s[0] for s in STATES] + ['A Cat', 'B Cat', 'C Cat', 'National']
fr['A1'] = 'Category'; fr['B1'] = 'State Name'; fr['A2'] = ''; fr['B2'] = 'month →'
col = 3; KCOL = {}
for k in KP:
    KCOL[k] = col
    for i in range(6):
        c = fr.cell(row=1, column=col + i, value=(VIND[k][1] if k in VIND else k)); c.font = Font(bold=True, size=9, color='FFFFFF'); c.fill = PatternFill('solid', fgColor=GRN); c.alignment = Alignment(wrap_text=True)
        fr.cell(row=2, column=col + i, value='=INDEX(DMONTHS,%d)' % (i + 1)).font = Font(bold=True)
    col += 6
for ri, st in enumerate(ROWS, 3):
    cat = '=IFERROR(VLOOKUP(B%d,Settings!$G$3:$H$26,2,0),"")' % ri if ri < 27 else st[0] if 'Cat' in st else 'National'
    fr.cell(row=ri, column=1, value=cat); fr.cell(row=ri, column=2, value=st).font = Font(bold=True)
    if ri >= 27:
        for cc in range(1, col): fr.cell(row=ri, column=cc).fill = PatternFill('solid', fgColor='EEEAFE')
    for k in KP:
        for i in range(6):
            mref = '%s$2' % CL(KCOL[k] + i)
            if 'Cat' in st: crit = 'SD_MONTH,%s,SD_CAT,"%s"' % (mref, st[0])
            elif st == 'National': crit = 'SD_MONTH,%s' % mref
            else: crit = 'SD_MONTH,%s,SD_STATE,$B%d' % (mref, ri)
            f = RAT[k].format(**{x: 'SUMIFS(SD_%s,%s)' % (x, crit) for x in SDC})
            c = fr.cell(row=ri, column=KCOL[k] + i, value='=' + f)
            v = VIND.get(k); c.number_format = '0.0%' if v and v[2] == '%' else '#,##0.0' if v and v[2] == 'd' else '#,##0'
fr.freeze_panes = 'C3'; fr.row_dimensions[1].height = 45
for cc in range(3, col): fr.column_dimensions[CL(cc)].width = 11

# ---------------- National Dashboard ----------------
nd = wb.create_sheet('National Dashboard', 0); nd.sheet_properties.tabColor = 'E0457B'
nd['A1'] = 'VBM Dashboard'; nd['A1'].font = Font(bold=True, size=20, color='FFFFFF'); nd['A1'].fill = PatternFill('solid', fgColor=PUR)
for cc in range(1, 25): nd.cell(row=1, column=cc).fill = PatternFill('solid', fgColor=PUR)
nd['A3'] = 'Month'; nd['B3'] = '=INDEX(DMONTHS,6)'; nd['D3'] = 'Show'; nd['E3'] = 'National'; nd['E3'].fill = nd['B3'].fill = PatternFill('solid', fgColor=YEL)
nd['G3'] = '← pick the month (Settings › Dashboard month sets the 6 months) and National / A Cat / B Cat / C Cat or a state'
d1 = DataValidation(type='list', formula1='=DMONTHS'); nd.add_data_validation(d1); d1.add('B3')
d2 = DataValidation(type='list', formula1="='Final raw data'!$B$3:$B$30"); nd.add_data_validation(d2); d2.add('E3')
for a in ['A3', 'D3']: nd[a].font = Font(bold=True)
CARDS = [('Manpower', ['VBM', 'ATTR', 'ATTR_PCT', 'JOIN', 'VACANT', 'PROM_IN']), ('Sales', ['VOL', 'VAL', 'ASP', 'PROD_VOL', 'PROD_VAL', 'PO_SHARE']), ('V-Shield', ['PO_VS', 'NPO_VS', 'VS']),
         ('WOD', ['WOD', 'SALE_WOD', 'SALE_WOD_PCT', 'PO_WOD', 'UNMAPPED_WOD']), ('Visit', ['VISIT_COV', 'VISIT_FREQ', 'B35_COV', 'B10_COV', 'B5_COV', 'B35_FREQ', 'B10_FREQ', 'B5_FREQ'])]
r = 5
for sec, ks in CARDS:
    nd.cell(row=r, column=1, value=sec).font = Font(bold=True, size=13, color=PUR); r += 1
    for j, k in enumerate(ks):
        c0 = 1 + j * 3; v = VIND[k]
        t = nd.cell(row=r, column=c0, value=v[1]); t.font = Font(bold=True, size=9, color='FFFFFF'); t.fill = PatternFill('solid', fgColor='2F3C7E'); t.alignment = Alignment(wrap_text=True, vertical='center', horizontal='center')
        nd.merge_cells(start_row=r, start_column=c0, end_row=r, end_column=c0 + 1)
        blk = "'Final raw data'!$%s$3:$%s$30" % (CL(KCOL[k]), CL(KCOL[k] + 5)); hdrr = "'Final raw data'!$%s$2:$%s$2" % (CL(KCOL[k]), CL(KCOL[k] + 5))
        val = nd.cell(row=r + 1, column=c0, value='=IFERROR(INDEX(%s,MATCH($E$3,\'Final raw data\'!$B$3:$B$30,0),MATCH($B$3,%s,0)),"")' % (blk, hdrr))
        val.font = Font(bold=True, size=16); val.alignment = Alignment(horizontal='center'); val.number_format = '0.0%' if v[2] == '%' else '#,##0.0' if v[2] == 'd' else '#,##0'
        nd.merge_cells(start_row=r + 1, start_column=c0, end_row=r + 1, end_column=c0 + 1)
        chg = nd.cell(row=r + 2, column=c0, value='=IFERROR(IF(MATCH($B$3,%s,0)=1,"",TEXT(INDEX(%s,MATCH($E$3,\'Final raw data\'!$B$3:$B$30,0),MATCH($B$3,%s,0))-INDEX(%s,MATCH($E$3,\'Final raw data\'!$B$3:$B$30,0),MATCH($B$3,%s,0)-1),"%s")&" vs last month"),"")' % (hdrr, blk, hdrr, blk, hdrr, '+0.0%;-0.0%' if v[2] == '%' else '+#,##0.0;-#,##0.0' if v[2] == 'd' else '+#,##0;-#,##0'))
        chg.font = Font(size=8, color='6B7090'); chg.alignment = Alignment(horizontal='center'); nd.merge_cells(start_row=r + 2, start_column=c0, end_row=r + 2, end_column=c0 + 1)
        for rr in (r, r + 1, r + 2):
            for cc in (c0, c0 + 1): nd.cell(row=rr, column=cc).border = BOX
    nd.row_dimensions[r].height = 30; r += 4
for cc in range(1, 25): nd.column_dimensions[CL(cc)].width = 9.5
CH = [('VBM', 'VBM Headcount'), ('ATTR', 'VBM Attrition'), ('JOIN', 'VBM New Joined'), ('VACANT', 'VBM Vacant Position'), ('VOL', 'Vol Sale'), ('VAL', 'Val Sale'), ('PROD_VOL', 'VBM Productivity (Vol)'), ('PROD_VAL', 'VBM Productivity (Val)'),
      ('VS', 'V-Shield Sale'), ('PO_VS', 'V-Shield PO Sale'), ('NPO_VS', 'V-Shield NPO Sale'), ('WOD', 'WOD'), ('SALE_WOD_PCT', 'Sale WOD %'), ('PO_WOD', 'VBA WOD (PO)'),
      ('B35_COV', '>35 Unit Sale WOD Coverage'), ('B10_COV', '10-35 Unit Sale WOD Coverage'), ('B5_COV', '5-9 Unit Sale WOD Coverage'), ('B35_FREQ', '>35 Unit WOD Visit Frequency'), ('B10_FREQ', '10-35 Unit WOD Visit Frequency'), ('B5_FREQ', '5-9 Unit WOD Visit Frequency')]
cr = r + 2
for i, (k, title) in enumerate(CH):
    ch = BarChart(); ch.type = 'col'; ch.grouping = 'clustered'; ch.title = title; ch.height = 7.5; ch.width = 17; ch.style = 10
    data = Reference(fr, min_col=KCOL[k], max_col=KCOL[k] + 5, min_row=2, max_row=29)
    cats = Reference(fr, min_col=2, min_row=3, max_row=29)
    ch.add_data(data, titles_from_data=True); ch.set_categories(cats); ch.y_axis.majorGridlines = None
    if VIND[k][2] == '%': ch.y_axis.number_format = '0%'
    ch.legend.position = 'b'
    nd.add_chart(ch, '%s%d' % ('A' if i % 2 == 0 else 'M', cr + (i // 2) * 16))
nd.freeze_panes = 'A4'

# ---------------- Formulas ----------------
fx = wb.create_sheet('Formulas'); fx.sheet_properties.tabColor = GRN
hdr(fx, 1, ['Indicator', 'Code', 'How it is worked out'], GRN)
for v in EN['v']: fx.append([v[1], v[0], v[3]])
for rr in fx.iter_rows(min_row=2): rr[2].alignment = Alignment(wrap_text=True, vertical='top')
fx.column_dimensions['A'].width = 34; fx.column_dimensions['B'].width = 16; fx.column_dimensions['C'].width = 120

order = ['National Dashboard', 'Read me', 'Settings', 'State Summary', 'Summary Data', 'Final raw data', 'Store Base', 'Manpower Base', 'Dual Mapping', 'WOD with no VBM', 'WOD on vacant ID'] + [p[0] for p in PASTE] + ['Emp Calc', 'Formulas']
wb._sheets = [wb[n] for n in order]
wb.calculation.fullCalcOnLoad = True
wb.save(OUT); print('saved', OUT)

# ---------------- optional templates for data vWork does not have yet (V-Shield, targets, VBM mapping fix) ----------------
if len(sys.argv) <= 1:
    tw = Workbook(); tw.remove(tw.active)
    for nm, heads, ex, note in [
        ('V-Shield sales', ['Store code', 'Month', 'Plan type', 'Quantity', 'Amount', 'V-Shield partner mapped'], ['EXAMPLE-STORE', '2026-11', 'CDP', 3, 2397, 'Yes'], 'Plan type: CDP, CDP Pro, EW, EW 6M, EW Pro, SDP, SDP 6M, SDP Pro. One row per store × plan (or per sale).'),
        ('Store targets', ['Store code', 'Month', 'Store Device Target Volume', 'Store Device Target Value', 'Store V-Shield Target Volume'], ['EXAMPLE-STORE', '2026-11', 40, 760000, 8], 'Monthly target of each store — used for Sell out potential / achievement and V-Shield potential.'),
        ('VBM mapping fix', ['Store code', 'Final VBM ID', 'Remark'], ['EXAMPLE-STORE', 'EXAMPLE-ID', 'Two VBMs in Store relationship — keep this one'], 'Only for stores with two VBMs where the automatic choice is wrong, until vWork is corrected.')]:
        ws = tw.create_sheet(nm); ws.append(heads); ws.append(ex); ws.append([]); ws.append([note])
        for i in range(1, len(heads) + 1):
            c = ws.cell(row=1, column=i); c.font = Font(bold=True, color='FFFFFF'); c.fill = PatternFill('solid', fgColor=PUR); ws.column_dimensions[CL(i)].width = 26
        for c in ws[2]: c.font = Font(italic=True, color='9AA0B8')
        ws.cell(row=4, column=1).font = Font(italic=True, color='6B7090')
    tw.save(ROOT + 'vbm-vwork-templates.xlsx'); print('templates saved')
