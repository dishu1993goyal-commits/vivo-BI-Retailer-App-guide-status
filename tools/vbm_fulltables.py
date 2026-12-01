# Full vWork tables the BI team wants in Agile BI with ALL columns (from the vWork export headers / user screenshots).
# Used by tools/vbm_requirements.py (requirement workbook) and written to vbmfull.js for the Agile BI SQL helper.
import json, re
R = '/home/claude/site-branch/'
H = json.load(open(R + 'tools/vbm_vwork_heads.json'))
def heads(k): return [h for h in H[k]['head'][0] if h]
# personal data that is not needed for any KPI — requested to be left out or masked (data privacy)
PII = {'Religious belief', 'Political status', 'Nationality', 'Ethnicity', 'Birthplace', 'Nature of residence registration', 'Registered permanent domicile',
       'Current residential address*', 'Permanent address*', 'UAN No.', 'ESIC No.', 'Certificate number', 'Mobile phone number', 'Date of birth*', 'Marital status*',
       'Fertility status*', 'Height', 'Clothes size', 'Marital status'}
SHOT = {  # headers seen in the screenshots that are not in the earlier exports
 'emp': ['Mobile phone number', 'Working status', 'Latest date on board', 'Certificate number', 'Marital status', 'Report superior', 'Confirmation date'],
 'sales': ['IMEI', 'Uploader job No', 'System label of uploader\'s post', 'Employee type of uploader', 'Headquarters customer level', 'KA customer name (for factory)', 'Store operator category (for factory use)', 'IMEI Remark', 'Activation status', 'Activation date', 'Sales upload time', 'Uploader'],
 'inv': ['Inventory status', 'IMEI', 'IMEI Remark', 'Headquarters customer level', 'Store operator category (for factory use)'],
}
EMI = ['Validation date / time (confirm name)', 'Company', 'IMEI', 'IMEI2', 'Product Series', 'Model', 'Model Series', 'Product name', 'Colors', 'Store code', 'Store name', 'Business status', 'Area', 'Channel type',
       'Recommended Retail Price', 'Price Band B', 'Cellphone Type', 'RetailerName', 'RetailerCode', 'Retailer status', 'Retailer address', 'GST', 'Store address', 'EMI partner code', 'EMI partner name',
       'Activation Date', 'Upload date', 'Upload time', 'Upgrade', 'V-Shield', 'Bundle Offer', 'Late and Pre Activation', 'Late Activation Ageing', 'Pre Activation', 'Finance Company', 'Agent name', 'Agent code', 'Price Band A', 'Retailer channel type']
ITV = ['Visit Date', 'Job No.', 'Name', 'System', 'Module', 'Page', 'Access type', 'Access point', 'Menu path', 'Level I classification', 'Level II classification', 'Level III classification', 'Level IV classification', 'Level V classification',
       'Client type', 'Level I area', 'Level II accounting centre', 'Performance category (confirm name)', 'Visit count (Job No.-1)', 'Visitor details: first / last visit time (Visitor Details page)']
DESK = ['Process', 'Doc Num', 'Title', 'Classification', 'Drafted by', 'Creation date', 'Doc status', 'Current handler', 'Effective Time', 'Effective Status', 'Issuing Dept', 'Version Number', 'Modified Time',
        'Handle Time(m)', 'First Sales Area', 'Issue Type', 'Issue Type (2nd level)', 'Store Code', 'Retailer Code', 'Description', 'Add Attachment', 'Issue Type Hide', 'handleProcessVariable',
        'Approvals › Draft', 'Approvals › Handle', 'Resolution Description', 'Attachement', 'Approval › State Handle', 'Approval › vivo HO Handle', 'Remaining 2 fields below State/HO Handle (confirm)', 'Document node / approver time stamps (if available)']
def uniq(L):
    seen, out = set(), []
    for h in L:
        k = re.sub(r'[^a-z0-9]', '', h.lower().replace('*', ''))
        if k and k not in seen: seen.add(k); out.append(h)
    return out
FULL = [
 dict(id='F01', name='EMI validation detail', path='vWork › Customer › EMI Mgmt › Affordability Mgmt › EMI validation detail', table='v_tf_vk_emi_validation_detail', grain='one row per validated IMEI', key='IMEI + validation time',
      refresh='Daily incremental (validation / upload date)', status='Missing — create', cols=uniq(EMI),
      kpi='EMI share of sale (EMI units ÷ sell-out) by state / store / VBM · finance-company mix · late & pre-activation % and ageing · V-Shield & bundle attach on EMI · price-band mix · validations by agent'),
 dict(id='F02', name='Visit details (vWork app usage)', path='vWork › Report › IT Operations › vwork › Visit Details (+ Visitor Details)', table='v_tf_vk_it_visit_detail', grain='one row per job no. × menu path × date', key='Job No. + Menu path + Visit date',
      refresh='Daily', status='Missing — create', cols=uniq(ITV),
      kpi='vWork / vMessage app adoption by VBM & VBA (active users, days used) · most used menus · VBMs not logging in · usage vs productivity. NOTE: this is page usage, not store visits (store visits = Customer › Customer Visit, F07)'),
 dict(id='F03', name='Personnel info (all columns)', path='vWork › Personnel management › Personnel info', table='v_td_vk_employee (extend to all columns, incl. resigned staff)', grain='one row per employee', key='Employee ID',
      refresh='Daily full incl. resigned (13 months)', status='Exists — add missing columns', cols=uniq(heads('emp') + SHOT['emp']),
      kpi='Headcount, attrition, new joined, vacancy by post / state / agent · tenure & age bands · education · span of control (stores per VBM) · promotions · resignation type mix'),
 dict(id='F04', name='Purchase-sale-stock › Sales (all columns)', path='vWork › Report › Purchase-sale-stock details › Sales (Statistics identification: System & Background)', table='v_tf_vk_d_sale_report_detail (confirm all columns)', grain='one row per sale line / IMEI', key='IMEI / sale line',
      refresh='Daily incremental (sales upload time)', status='Exists in list — confirm all columns', cols=uniq(heads('sales') + SHOT['sales']),
      kpi='Sell-out vol / value by state, store, VBM, model, price range · ASP · series & IoT mix · demo / refurbished excluded · uploader productivity (VBA) · weekly trend · store-type & channel mix'),
 dict(id='F05', name='Purchase-sale-stock › Inventory (all columns)', path='vWork › Report › Purchase-sale-stock details › Inventory (Inventory type: system / background)', table='v_tf_vk_store_inventory_detail', grain='one row per store × SKU × inventory date', key='Store code + SKU + Inventory date',
      refresh='Daily snapshot (keep month-end 13 months)', status='Missing — create', cols=uniq(heads('inv') + SHOT['inv']),
      kpi='Store stock & days of inventory (stock ÷ avg daily sale) · zero-stock stores · model-wise availability · ageing via inventory status · stock vs sale by VBM'),
 dict(id='F06', name='VBM Support Desk (export all details)', path='vWork › Office › VBM Support Desk › Export (all 31 fields)', table='v_tf_vk_vbm_support_desk', grain='one row per document (ticket)', key='Doc Num',
      refresh='Daily incremental (modified time)', status='Missing — create', cols=uniq(DESK),
      kpi='Tickets by issue type (VBA salary, incentive, grievance, grooming, store related) · open vs closed · average handle time · state vs HO handled · repeat issues per store / VBA · SLA breaches'),
 dict(id='F07', name='Customer visit (store visits, all columns)', path='vWork › Homepage › Customer › Customer Visit (export)', table='v_tf_vk_customer_visit', grain='one row per visit', key='Visit id',
      refresh='Daily incremental (check-in time)', status='Missing — create', cols=uniq(heads('visit')),
      kpi='Visit coverage & frequency by sale bucket · valid vs invalid visits and reasons · duration · distance from shop (geo check) · planned vs actual visits'),
]
def dtype(h):
    h2 = h.lower()
    if re.search(r'\btime\b|updated on|time\(', h2) and 'handle time' not in h2: return 'DATETIME'
    if re.search(r'\bdate\b|-month|-week|date-', h2): return 'DATE'
    if re.search(r'amount|retail guide price|recommended retail price|distance', h2): return 'DECIMAL'
    if re.search(r'^quantity|duration|\bage\b|years of|number of|total number|handle time|^height|visit count|planned visits', h2): return 'INT'
    return 'VARCHAR'
def snake(h): return re.sub(r'_+', '_', re.sub(r'[^a-z0-9]+', '_', re.sub(r'\(.*?\)', '', h.lower()).replace('*', '').replace('›', ' '))).strip('_') or 'col'
for t in FULL:
    t['rows'] = []
    for h in t['cols']:
        excl = h in PII
        t['rows'].append([h, snake(h), dtype(h), 'Exclude / mask — personal data, not needed for KPIs' if excl else ('Confirm exact name in vWork' if 'confirm' in h.lower() else 'Required')])
    t['n'] = sum(1 for r in t['rows'] if not r[3].startswith('Exclude'))
    t['nx'] = len(t['rows']) - t['n']
if __name__ == '__main__':
    out = [{k: t[k] for k in ('id', 'name', 'path', 'table', 'grain', 'key', 'refresh', 'status', 'kpi', 'n', 'nx', 'rows')} for t in FULL]
    open(R + 'vbmfull.js', 'w').write('window.VBM_FULL = ' + json.dumps(out, ensure_ascii=False) + ';\n')
    for t in FULL: print(t['id'], t['name'], t['n'], 'required', t['nx'], 'excluded')
