# National Dashboard + Dash Data sheets of the VBM Excel (run inside tools/vbm_excel.py — uses its wb, fr, KCOL, KP, VIND, ROWS …).
# Dark-and-gold look of the BI app. Everything follows the two pickers at the top: Month and Show (National / A-B-C Cat / a state).
from openpyxl.chart import BarChart, LineChart, PieChart, DoughnutChart, Reference, Series
from openpyxl.chart.label import DataLabelList
from openpyxl.chart.shapes import GraphicalProperties
from openpyxl.drawing.line import LineProperties
from openpyxl.formatting.rule import ColorScaleRule, DataBarRule, FormulaRule
def DL(val=True, pct=False, fmt=None):
    d = DataLabelList(); d.showVal = val; d.showPercent = pct; d.showSerName = False; d.showCatName = False; d.showLegendKey = False; d.showLeaderLines = False
    if fmt: d.numFmt = fmt
    return d
DK, DK2, GOLD, GOLD2, CREAM, INK = '15100A', '3A2B0D', 'C9A23A', 'E3C46B', 'F6F2E9', '1B1609'
MCOLS = ['E9DDB8', 'D8C38B', 'C9A23A', '9B7A22', '5E4A12', '2A1E08']
FMT = lambda k: '0.0%' if VIND.get(k, ['', '', 'n'])[2] == '%' else '#,##0.0' if VIND.get(k, ['', '', 'n'])[2] == 'd' else '₹#,##0' if VIND.get(k, ['', '', 'n'])[2] == 'inr' else '#,##0'
s['A31'] = 'Attrition red line % (of average headcount, per quarter)'; s['A31'].font = Font(bold=True); s['B31'] = 4.5; s['B31'].fill = PatternFill('solid', fgColor=YEL)
name('REDPCT', 'Settings!$B$31')
blk = lambda k: "'Final raw data'!$%s$3:$%s$30" % (CL(KCOL[k]), CL(KCOL[k] + 5))

# ---------------- Dash Data (helper tables the charts read) ----------------
dd = wb.create_sheet('Dash Data'); dd.sheet_properties.tabColor = '9AA0B8'
dd['A1'] = 'Dash Data — helper tables for the National Dashboard (do not edit; they follow the Month and Show pickers)'; dd['A1'].font = Font(bold=True, color=PUR)
dd['A2'] = 'Month'; dd['B2'] = "='National Dashboard'!$D$4"; dd['A3'] = 'Month no.'; dd['B3'] = '=IFERROR(MATCH(B2,DMONTHS,0),6)'
dd['A4'] = 'Show'; dd['B4'] = "='National Dashboard'!$K$4"; dd['A5'] = 'Row'; dd['B5'] = "=IFERROR(MATCH(B4,'Final raw data'!$B$3:$B$30,0),28)"
for a in ['A2', 'A3', 'A4', 'A5']: dd[a].font = Font(bold=True)
T1 = ['VBM', 'VBM_GROWTH_PCT', 'ATTR', 'ATTR_PCT', 'JOIN', 'VACANT', 'PROM_IN', 'VOL', 'VAL', 'ASP', 'PROD_VOL', 'PROD_VAL', 'PO_SHARE', 'NPO_SHARE', 'WOD', 'SALE_WOD', 'SALE_WOD_PCT', 'PO_WOD', 'NPO_WOD', 'UNMAPPED_WOD', 'VACANT_WOD', 'DUAL',
      'GT_WOD', 'NMT_WOD', 'RMT_WOD', 'EXC_WOD', 'VISIT_COV', 'VISIT_FREQ', 'DUR_PER_VISIT', 'B35_COV', 'B10_COV', 'B5_COV', 'B1_COV', 'B0_COV', 'B35_FREQ', 'B10_FREQ', 'B5_FREQ', 'VS', 'PO_VS', 'NPO_VS', 'VS_WOD',
      'GT_U', 'NMT_U', 'RMT_U', 'EXC_U', 'SER_Y', 'SER_T', 'SER_V', 'SER_iQOO', 'SER_S', 'SER_X', 'BUDS_ATT']
T1 = [k for k in T1 if k in KCOL]
TR0 = 9   # first data row of T1 (rows 9..36 = 24 states + A/B/C Cat + National)
hdr(dd, 8, ['State'] + [VIND[k][1] if k in VIND else k for k in T1], '2A1E08', GOLD2)
DDC = {}
for j, k in enumerate(T1, 2): DDC[k] = CL(j)
for i in range(28):
    r = TR0 + i
    dd.cell(row=r, column=1, value="='Final raw data'!B%d" % (3 + i)).font = Font(bold=True)
    for k in T1:
        c = dd['%s%d' % (DDC[k], r)]; c.value = '=IFERROR(INDEX(%s,%d,$B$3),0)' % (blk(k), i + 1); c.number_format = FMT(k)
SC = lambda k: "INDEX('Dash Data'!$%s$%d:$%s$%d,'Dash Data'!$B$5)" % (DDC[k], TR0, DDC[k], TR0 + 27)       # value of the chosen scope
PV = lambda k: "IFERROR(INDEX(%s,'Dash Data'!$B$5,'Dash Data'!$B$3-1),\"\")" % blk(k)                       # same scope, month before
# ranking blocks (states only, rows 9..32)
RB = {}
rc = len(T1) + 4
for k, low in [('PROD_VOL', 0), ('SALE_WOD_PCT', 0), ('VISIT_COV', 0), ('ATTR_PCT', 1), ('PROD_VAL', 0), ('ASP', 0)]:
    h, n_, v_ = CL(rc), CL(rc + 1), CL(rc + 2); RB[k] = (n_, v_)
    dd['%s8' % h] = 'key'; dd['%s8' % n_] = 'Rank: ' + VIND[k][1]; dd['%s8' % v_] = 'value'
    for c in (h, n_, v_): dd['%s8' % c].font = Font(bold=True, color=GOLD2); dd['%s8' % c].fill = PatternFill('solid', fgColor='2A1E08')
    for i in range(24):
        r = TR0 + i
        dd['%s%d' % (h, r)] = '=IF(%s%d=0,%s,%s%d%s ROW()/1E9)' % (DDC[k], r, '-1E9' if not low else '1E9', DDC[k], r, '+' if not low else '+')
        dd['%s%d' % (n_, r)] = '=INDEX($A$%d:$A$%d,MATCH(%s(%s$%d:%s$%d,%d),%s$%d:%s$%d,0))' % (TR0, TR0 + 23, 'SMALL' if low else 'LARGE', h, TR0, h, TR0 + 23, i + 1, h, TR0, h, TR0 + 23)
        dd['%s%d' % (v_, r)] = '=INDEX($%s$%d:$%s$%d,MATCH(%s%d,$A$%d:$A$%d,0))' % (DDC[k], TR0, DDC[k], TR0 + 23, n_, r, TR0, TR0 + 23); dd['%s%d' % (v_, r)].number_format = FMT(k)
    rc += 4
# scope trend (6 months) and mixes
TRK = ['VOL', 'VAL', 'VBM', 'ATTR', 'JOIN', 'PROD_VOL', 'SALE_WOD_PCT', 'VISIT_COV', 'PO_SHARE', 'ASP']
dd['A40'] = 'Trend of the chosen scope'; dd['A40'].font = Font(bold=True, color=PUR)
hdr(dd, 41, ['Month'] + [VIND[k][1] for k in TRK], '2A1E08', GOLD2)
for i in range(6):
    r = 42 + i; dd.cell(row=r, column=1, value='=INDEX(DMONTHS,%d)' % (i + 1))
    for j, k in enumerate(TRK, 2): c = dd.cell(row=r, column=j, value='=IFERROR(INDEX(%s,$B$5,%d),0)' % (blk(k), i + 1)); c.number_format = FMT(k)
dd['A50'] = 'Mix of the chosen scope (chosen month)'; dd['A50'].font = Font(bold=True, color=PUR)
MIX1 = [('Y Series', 'SER_Y'), ('T Series', 'SER_T'), ('V Series', 'SER_V'), ('iQOO', 'SER_iQOO'), ('S Series', 'SER_S'), ('X Series', 'SER_X')]
MIX2 = [('GT', 'GT_U'), ('NMT (NKA)', 'NMT_U'), ('RMT (LKA/RKA/EKA)', 'RMT_U'), ('Exclusive', 'EXC_U')]
MIX3 = [('PO stores', 'PO_SHARE'), ('NPO stores', 'NPO_SHARE')]
for i, (lab, k) in enumerate(MIX1): dd.cell(row=51 + i, column=1, value=lab); dd.cell(row=51 + i, column=2, value='=' + SC(k))
for i, (lab, k) in enumerate(MIX2): dd.cell(row=51 + i, column=4, value=lab); dd.cell(row=51 + i, column=5, value='=' + SC(k))
for i, (lab, k) in enumerate(MIX3): dd.cell(row=51 + i, column=7, value=lab); dd.cell(row=51 + i, column=8, value='=' + SC(k)); dd.cell(row=51 + i, column=8).number_format = '0.0%'
dd.column_dimensions['A'].width = 14
dd.freeze_panes = 'B9'

# ---------------- National Dashboard ----------------
nd = wb.create_sheet('National Dashboard', 0); nd.sheet_properties.tabColor = GOLD
nd.sheet_view.showGridLines = False; nd.sheet_view.zoomScale = 90
for cc in range(1, 29): nd.column_dimensions[CL(cc)].width = 6.4
nd.column_dimensions['A'].width = 2
BG = PatternFill('solid', fgColor=CREAM)
for rr in range(1, 260):
    for cc in range(1, 29): nd.cell(row=rr, column=cc).fill = BG
def band(r0, r1, fill=DK):
    for rr in range(r0, r1 + 1):
        for cc in range(1, 29): nd.cell(row=rr, column=cc).fill = PatternFill('solid', fgColor=fill)
band(1, 5)
nd['B2'] = 'VIVO BUSINESS INNOVATION'; nd['B2'].font = Font(bold=True, size=10, color=GOLD2)
nd['B3'] = '=CHOOSE(VALUE(RIGHT($D$4,2)),"January","February","March","April","May","June","July","August","September","October","November","December")&" "&LEFT($D$4,4)&"  VBM Dashboard  ·  "&IF($K$4="National","PAN India",$K$4)'; nd['B3'].font = Font(name='Georgia', bold=True, size=22, color='FFFFFF')
nd['B4'] = 'Month'; nd['B4'].font = Font(bold=True, color=GOLD2); nd['I4'] = 'Show'; nd['I4'].font = Font(bold=True, color=GOLD2)
nd['D4'] = '=INDEX(DMONTHS,6)'; nd['K4'] = 'National'
for a, b in [('D4', 'G4'), ('K4', 'N4')]:
    nd.merge_cells('%s:%s' % (a, b)); c = nd[a]; c.fill = PatternFill('solid', fgColor=GOLD2); c.font = Font(bold=True, color=INK, size=12); c.alignment = Alignment(horizontal='center')
nd['P4'] = '← pick a month and National / A Cat / B Cat / C Cat / a state'; nd['P4'].font = Font(italic=True, size=9, color='D9C58F')
d1 = DataValidation(type='list', formula1='=DMONTHS'); nd.add_data_validation(d1); d1.add('D4')
d2 = DataValidation(type='list', formula1="='Final raw data'!$B$3:$B$30"); nd.add_data_validation(d2); d2.add('K4')
nd.row_dimensions[3].height = 34; nd.row_dimensions[4].height = 22

def section(r, title, sub=''):
    band(r, r, DK2); nd.cell(row=r, column=2, value=title).font = Font(name='Georgia', bold=True, size=14, color=GOLD2)
    if sub: nd.cell(row=r, column=12, value=sub).font = Font(italic=True, size=9, color='D9C58F')
    nd.row_dimensions[r].height = 24
def card(r, c0, k, w=4):
    v = VIND[k]; e = CL(c0 + w - 1)
    nd.merge_cells('%s%d:%s%d' % (CL(c0), r, e, r)); t = nd['%s%d' % (CL(c0), r)]; t.value = v[1]; t.font = Font(bold=True, size=8.5, color=GOLD2); t.fill = PatternFill('solid', fgColor='2A1E08'); t.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
    nd.merge_cells('%s%d:%s%d' % (CL(c0), r + 1, e, r + 1)); x = nd['%s%d' % (CL(c0), r + 1)]; x.value = '=' + SC(k); x.number_format = FMT(k); x.font = Font(name='Georgia', bold=True, size=17, color=INK); x.alignment = Alignment(horizontal='center', vertical='center'); x.fill = PatternFill('solid', fgColor='FFFFFF')
    good_up = not any(z in k for z in ['ATTR', 'VACANT', 'UNMAPPED', 'DUAL', 'NPO'])
    fm = ('+0.0%' if v[2] == '%' else '+#,##0.0' if v[2] == 'd' else '+#,##0') ; fmn = fm.replace('+', '-')
    nd.merge_cells('%s%d:%s%d' % (CL(c0), r + 2, e, r + 2)); d = nd['%s%d' % (CL(c0), r + 2)]
    d.value = '=IFERROR(IF(%s="","",IF(%s-%s>=0,"▲ ","▼ ")&TEXT(ABS(%s-%s),"%s")&" vs last month"),"")' % (PV(k), SC(k), PV(k), SC(k), PV(k), fm.replace('+', '').replace('0.0%', '0.0%'))
    d.font = Font(size=8, bold=True, color='6B6250'); d.alignment = Alignment(horizontal='center'); d.fill = PatternFill('solid', fgColor='FFFFFF')
    nd.conditional_formatting.add(d.coordinate, FormulaRule(formula=['AND(%s<>"",(%s-%s)%s0)' % (PV(k), SC(k), PV(k), '>' if good_up else '<')], font=Font(color='13893F', bold=True)))
    nd.conditional_formatting.add(d.coordinate, FormulaRule(formula=['AND(%s<>"",(%s-%s)%s0)' % (PV(k), SC(k), PV(k), '<' if good_up else '>')], font=Font(color='C0392B', bold=True)))
    for rr in (r, r + 1, r + 2):
        for cc in range(c0, c0 + w): nd.cell(row=rr, column=cc).border = Border(left=Side(style='thin', color='E3C46B') if cc == c0 else None, right=Side(style='thin', color='E3C46B') if cc == c0 + w - 1 else None, top=Side(style='thin', color='E3C46B') if rr == r else None, bottom=Side(style='thin', color='E3C46B') if rr == r + 2 else None)
    nd.row_dimensions[r + 1].height = 28
def cards(r, keys):
    for i, k in enumerate(keys): card(r + (i // 6) * 4, 2 + (i % 6) * 4, k)
    return r + ((len(keys) - 1) // 6 + 1) * 4
def color(ser, c):
    ser.graphicalProperties.solidFill = c; ser.graphicalProperties.line.solidFill = c
def place(ch, r, left=True, w=15.6, h=7.4):
    ch.width = w; ch.height = h; nd.add_chart(ch, '%s%d' % ('B' if left else 'N', r))
def statesMonths(k, title):   # clustered columns: 24 states + A/B/C Cat × 6 months (the MIS look)
    ch = BarChart(); ch.type = 'col'; ch.grouping = 'clustered'; ch.title = title; ch.gapWidth = 60; ch.overlap = -10
    ch.add_data(Reference(fr, min_col=KCOL[k], max_col=KCOL[k] + 5, min_row=2, max_row=26), titles_from_data=True); ch.set_categories(Reference(fr, min_col=2, min_row=3, max_row=26))
    for i, se in enumerate(ch.series): color(se, MCOLS[i])
    ch.y_axis.majorGridlines = None; ch.legend.position = 'b'; ch.y_axis.number_format = '0%' if VIND[k][2] == '%' else '#,##0'
    return ch
def ranking(k, title, n=24):
    nm, vv = RB[k]; ch = BarChart(); ch.type = 'bar'; ch.title = title; ch.gapWidth = 35
    ch.add_data(Reference(dd, min_col=dd[vv + '9'].column, min_row=TR0, max_row=TR0 + n - 1), titles_from_data=False); ch.set_categories(Reference(dd, min_col=dd[nm + '9'].column, min_row=TR0, max_row=TR0 + n - 1))
    color(ch.series[0], GOLD); ch.legend = None; ch.y_axis.majorGridlines = None; ch.x_axis.scaling.orientation = 'maxMin'
    ch.dataLabels = DL(True, False, '0.0%' if VIND[k][2] == '%' else '#,##0.0'); ch.y_axis.number_format = '0%' if VIND[k][2] == '%' else '#,##0'
    return ch
def trend(keys, title, sec=None):
    ch = LineChart(); ch.title = title
    for i, k in enumerate(keys):
        col = 2 + TRK.index(k); ch.add_data(Reference(dd, min_col=col, min_row=41, max_row=47), titles_from_data=True)
    ch.set_categories(Reference(dd, min_col=1, min_row=42, max_row=47))
    for i, se in enumerate(ch.series): se.graphicalProperties.line.solidFill = [GOLD, DK2, '7A9E7E'][i]; se.graphicalProperties.line.width = 32000; se.smooth = False; se.marker.symbol = 'circle'; se.marker.size = 7
    if len(keys) == 1: ch.dataLabels = DL(True, False, '0.0%' if VIND[keys[0]][2] == '%' else '#,##0')
    ch.y_axis.majorGridlines = None; ch.legend.position = 'b'
    if VIND[keys[0]][2] == '%': ch.y_axis.number_format = '0%'
    return ch
def stack100(keys, title, cols):
    ch = BarChart(); ch.type = 'col'; ch.grouping = 'percentStacked'; ch.overlap = 100; ch.title = title; ch.gapWidth = 40
    for k in keys: ch.add_data(Reference(dd, min_col=dd[DDC[k] + '8'].column, min_row=8, max_row=TR0 + 23), titles_from_data=True)
    ch.set_categories(Reference(dd, min_col=1, min_row=TR0, max_row=TR0 + 23))
    for i, se in enumerate(ch.series): color(se, cols[i])
    ch.legend.position = 'b'; ch.y_axis.majorGridlines = None; ch.y_axis.number_format = '0%'
    return ch
def clustered(keys, title, cols, fmt='0%'):
    ch = BarChart(); ch.type = 'col'; ch.grouping = 'clustered'; ch.title = title; ch.gapWidth = 50
    for k in keys: ch.add_data(Reference(dd, min_col=dd[DDC[k] + '8'].column, min_row=8, max_row=TR0 + 23), titles_from_data=True)
    ch.set_categories(Reference(dd, min_col=1, min_row=TR0, max_row=TR0 + 23))
    for i, se in enumerate(ch.series): color(se, cols[i])
    ch.legend.position = 'b'; ch.y_axis.majorGridlines = None; ch.y_axis.number_format = fmt
    return ch
def donut(col, r0, n, title, cols, pie=False):
    ch = PieChart() if pie else DoughnutChart(); ch.title = title
    ch.add_data(Reference(dd, min_col=col, min_row=r0, max_row=r0 + n - 1), titles_from_data=False); ch.set_categories(Reference(dd, min_col=col - 1, min_row=r0, max_row=r0 + n - 1))
    from openpyxl.chart.series import DataPoint
    for i in range(n): pt = DataPoint(idx=i); pt.graphicalProperties.solidFill = cols[i % len(cols)]; ch.series[0].dPt.append(pt)
    ch.dataLabels = DL(False, True); ch.legend.position = 'r'
    if not pie: ch.holeSize = 55
    return ch
H = 16   # rows per chart row
r = 7
section(r, 'Manpower', 'VBM headcount, attrition, joiners, vacancies'); r += 2
r = cards(r, ['VBM', 'ATTR', 'ATTR_PCT', 'JOIN', 'VACANT', 'PROM_IN']) + 1
place(statesMonths('VBM', 'VBM Headcount'), r); place(statesMonths('ATTR', 'VBM Attrition'), r, False); r += H
place(trend(['ATTR', 'JOIN'], 'Attrition vs new joined — trend'), r); place(statesMonths('JOIN', 'VBM New Joined'), r, False); r += H
# attrition control table
nd.cell(row=r, column=2, value='Attrition control — last 3 months, red line = average headcount × red % (Settings), green = red − 1').font = Font(bold=True, size=11, color=DK2); r += 1
AT = ['State', 'Cat', 'Count m-2', 'Count m-1', 'Count m', 'Avg count', 'Attr m-2', 'Attr m-1', 'Attr m', 'Quarter attr.', 'Red line', 'Green line', 'Status']
for j, h in enumerate(AT):
    c = nd.cell(row=r, column=2 + j * 2, value=h); nd.merge_cells(start_row=r, start_column=2 + j * 2, end_row=r, end_column=3 + j * 2)
    c.font = Font(bold=True, size=8.5, color=GOLD2); c.fill = PatternFill('solid', fgColor='2A1E08'); c.alignment = Alignment(horizontal='center', wrap_text=True)
at0 = r + 1
for i in range(24):
    rr = r + 1 + i; R = i + 1
    vals = ["='Final raw data'!B%d" % (3 + i), "='Final raw data'!A%d" % (3 + i)]
    for off in (2, 1, 0): vals.append("=IFERROR(INDEX(%s,%d,'Dash Data'!$B$3-%d),0)" % (blk('VBM'), R, off))
    vals.append('=AVERAGE(%s%d:%s%d)' % (CL(6), rr, CL(10), rr))
    for off in (2, 1, 0): vals.append("=IFERROR(INDEX(%s,%d,'Dash Data'!$B$3-%d),0)" % (blk('ATTR'), R, off))
    vals.append('=SUM(%s%d:%s%d)' % (CL(14), rr, CL(18), rr)); vals.append('=ROUNDUP(%s%d*REDPCT/100,0)' % (CL(12), rr)); vals.append('=MAX(0,%s%d-1)' % (CL(22), rr))
    vals.append('=IF(%s%d>%s%d,"Above red",IF(%s%d>%s%d,"Watch","OK"))' % (CL(20), rr, CL(22), rr, CL(20), rr, CL(24), rr))
    for j, v in enumerate(vals):
        c = nd.cell(row=rr, column=2 + j * 2, value=v); nd.merge_cells(start_row=rr, start_column=2 + j * 2, end_row=rr, end_column=3 + j * 2)
        c.alignment = Alignment(horizontal='center'); c.font = Font(size=9, bold=(j == 0)); c.fill = PatternFill('solid', fgColor='FFFFFF' if i % 2 else 'FBF6E8')
        if j == 5: c.number_format = '0.0'
st_rng = '%s%d:%s%d' % (CL(26), at0, CL(26), at0 + 23)
nd.conditional_formatting.add(st_rng, FormulaRule(formula=['%s%d="Above red"' % (CL(26), at0)], fill=PatternFill('solid', fgColor='F8D7D3'), font=Font(color='C0392B', bold=True)))
nd.conditional_formatting.add(st_rng, FormulaRule(formula=['%s%d="Watch"' % (CL(26), at0)], fill=PatternFill('solid', fgColor='FFF1DA'), font=Font(color='B7791F', bold=True)))
nd.conditional_formatting.add(st_rng, FormulaRule(formula=['%s%d="OK"' % (CL(26), at0)], fill=PatternFill('solid', fgColor='E3F3E8'), font=Font(color='13893F', bold=True)))
r += 26
section(r, 'Sales', 'volume, value, productivity, mix'); r += 2
r = cards(r, ['VOL', 'VAL', 'ASP', 'PROD_VOL', 'PROD_VAL', 'PO_SHARE']) + 1
place(statesMonths('VOL', 'Vol Sale'), r); place(statesMonths('VAL', 'Val Sale'), r, False); r += H
place(ranking('PROD_VOL', 'VBM Productivity (units per VBM) — ranking', 24), r, h=10.5); place(trend(['VOL'], 'Sale trend (units)'), r, False); r += H + 5
place(donut(2, 51, 6, 'Series-wise sale share', [GOLD, DK2, '7A9E7E', '5B7FA6', 'D98C5F', 'A0675B']), r, w=10.2); nd.add_chart(donut(5, 51, 4, 'Channel-wise sale share', [GOLD, DK2, '7A9E7E', 'D98C5F'], pie=True), 'I%d' % r)
ch = stack100(['PO_SHARE', 'NPO_SHARE'], 'PO vs NPO sale share', [GOLD, DK2]); ch.width = 10.5; ch.height = 7.4; nd.add_chart(ch, 'Q%d' % r)
nd._charts[-2].width = 10.2; nd._charts[-2].height = 7.4
r += H
place(ranking('PROD_VAL', 'VBM Productivity (value) — ranking', 24), r, h=10.5); place(ranking('ASP', 'ASP by state', 24), r, False, h=10.5); r += H + 5
section(r, 'V-Shield', 'from the V-Shield sheet until vWork has it'); r += 2
r = cards(r, ['VS', 'PO_VS', 'NPO_VS', 'VS_WOD']) + 1
place(statesMonths('VS', 'V-Shield Sale'), r); place(stack100(['PO_VS', 'NPO_VS'], 'V-Shield PO vs NPO', [GOLD, DK2]), r, False); r += H
section(r, 'WOD', 'enabled stores, selling stores, mapping'); r += 2
r = cards(r, ['WOD', 'SALE_WOD', 'SALE_WOD_PCT', 'PO_WOD', 'UNMAPPED_WOD', 'DUAL']) + 1
place(statesMonths('WOD', 'Overall WOD'), r); place(ranking('SALE_WOD_PCT', 'Sale active WOD % — ranking', 24), r, False, h=10.5); r += H + 5
place(stack100(['GT_WOD', 'NMT_WOD', 'RMT_WOD', 'EXC_WOD'], 'WOD by channel', [GOLD, DK2, '7A9E7E', 'D98C5F']), r); place(stack100(['PO_WOD', 'NPO_WOD'], 'PO vs NPO WOD', [GOLD, DK2]), r, False); r += H
section(r, 'Visit coverage & frequency', 'by how much each store sold'); r += 2
r = cards(r, ['VISIT_COV', 'VISIT_FREQ', 'DUR_PER_VISIT', 'B35_COV', 'B10_COV', 'B5_COV']) + 1
place(clustered(['B35_COV', 'B10_COV', 'B5_COV'], 'Coverage by sale bucket (>35 · 10-35 · 5-9 unit WOD)', [DK2, GOLD, 'E9DDB8']), r); place(clustered(['B35_FREQ', 'B10_FREQ', 'B5_FREQ'], 'Visit frequency by sale bucket', [DK2, GOLD, 'E9DDB8'], '0.0'), r, False); r += H
place(ranking('VISIT_COV', 'Visit coverage % — ranking', 24), r, h=10.5); place(ranking('ATTR_PCT', 'Attrition % — lowest first', 24), r, False, h=10.5); r += H + 5
# state scorecard
section(r, 'State scorecard', 'chosen month · green = better'); r += 2
SCK = ['VBM', 'ATTR_PCT', 'VOL', 'VAL', 'PROD_VOL', 'ASP', 'SALE_WOD_PCT', 'PO_SHARE', 'VISIT_COV', 'B35_COV', 'UNMAPPED_WOD']
heads = ['State'] + [VIND[k][1] for k in SCK]
for j, h in enumerate(heads):
    c = nd.cell(row=r, column=2 + j * 2, value=h); nd.merge_cells(start_row=r, start_column=2 + j * 2, end_row=r, end_column=3 + j * 2)
    c.font = Font(bold=True, size=8.5, color=GOLD2); c.fill = PatternFill('solid', fgColor='2A1E08'); c.alignment = Alignment(horizontal='center', wrap_text=True, vertical='center')
nd.row_dimensions[r].height = 36
s0 = r + 1
for i in range(28):
    rr = r + 1 + i; agg = i >= 24
    c = nd.cell(row=rr, column=2, value="='Dash Data'!A%d" % (TR0 + i)); nd.merge_cells(start_row=rr, start_column=2, end_row=rr, end_column=3); c.font = Font(bold=True, size=9)
    for j, k in enumerate(SCK, 1):
        c = nd.cell(row=rr, column=2 + j * 2, value="='Dash Data'!%s%d" % (DDC[k], TR0 + i)); nd.merge_cells(start_row=rr, start_column=2 + j * 2, end_row=rr, end_column=3 + j * 2)
        c.number_format = FMT(k).replace('₹#,##0', '#,##0'); c.alignment = Alignment(horizontal='center'); c.font = Font(size=9, bold=agg)
    for cc in range(2, 2 + len(heads) * 2): nd.cell(row=rr, column=cc).fill = PatternFill('solid', fgColor='F4E3B0' if agg else 'FFFFFF')
for j, k in enumerate(SCK, 1):
    colL = CL(2 + j * 2); rng = '%s%d:%s%d' % (colL, s0, colL, s0 + 23)
    if k in ('VOL', 'VAL'): nd.conditional_formatting.add(rng, DataBarRule(start_type='min', end_type='max', color=GOLD))
    elif k in ('ATTR_PCT', 'UNMAPPED_WOD'): nd.conditional_formatting.add(rng, ColorScaleRule(start_type='min', start_color='CDEBD6', mid_type='percentile', mid_value=50, mid_color='FFFFFF', end_type='max', end_color='F5C6BF'))
    elif k != 'VBM': nd.conditional_formatting.add(rng, ColorScaleRule(start_type='min', start_color='F5C6BF', mid_type='percentile', mid_value=50, mid_color='FFFFFF', end_type='max', end_color='CDEBD6'))
r += 30
nd.cell(row=r, column=2, value='Every number comes from Summary Data → Final raw data (see the Formulas sheet). Sample data is made-up — replace Summary Data rows and the yellow P_ sheets with your vWork exports.').font = Font(italic=True, size=9, color='6B6250')
nd.freeze_panes = 'A6'
nd.page_setup.orientation = 'landscape'; nd.page_setup.paperSize = 9; nd.sheet_properties.pageSetUpPr.fitToPage = True; nd.page_setup.fitToWidth = 1; nd.page_setup.fitToHeight = 0
