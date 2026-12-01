# VBM Dashboard in Agile BI / Power BI: ready-to-paste SQL datasets (StarRocks / MySQL dialect), chart guide, calculated fields.
# Writes: vbm-agilebi-datasets.xlsx (guide workbook) and vbmsql.js (the same datasets for the Agile BI SQL helper page).
import json, subprocess
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter as CL
R = '/home/claude/site-branch/'
EN = json.loads(subprocess.check_output(['node', '-e', 'import("' + R + 'netlify/lib/vbm-vw.mjs").then(E=>console.log(JSON.stringify({st:E.STATE_CO,v:E.VIND})))']))
DB = 'app_vwork_indwarehouse'
T = {'store': DB + '.v_td_vk_store', 'ret': DB + '.v_td_vk_retailer', 'emp': DB + '.v_td_vk_employee', 'sale': DB + '.v_tf_vk_d_sale_active_detail',
     'rel': DB + '.v_td_vk_store_relationship', 'visit': DB + '.v_tf_vk_customer_visit', 'inv': DB + '.v_tf_vk_store_inventory'}
MISSING = {'rel', 'visit', 'inv'}
# ---- column mapping: vWork export header → name used in the SQL (guess of the warehouse column) ----
COLS = {
 'store': [('Store code', 'store_code'), ('Store name', 'store_name'), ('Store status', 'store_status'), ('Retailer Code', 'retailer_code'), ('Store Type*', 'store_type'), ('Operation status*', 'operation_status'), ('State', 'state_name'), ('Agent*', 'agent_name'), ('Zone', 'zone_name'), ('Store personnel attribute', 'personnel_attribute')],
 'ret': [('Retailer code', 'retailer_code'), ('Status', 'retailer_status'), ('Whether to suspend business', 'is_suspend_business'), ('Channel type*', 'channel_type')],
 'emp': [('Employee ID', 'employee_id'), ('Name', 'employee_name'), ('Status', 'employee_status'), ('Standard post title', 'standard_post_title'), ('Sub-post', 'sub_post'), ('System function marker', 'function_marker'), ('First date on board', 'first_date_on_board'), ('Resignation date', 'resignation_date'), ('First-level organisation', 'first_level_org'), ('Effective date*', 'post_effective_date')],
 'sale': [('Store code', 'store_code'), ('Quantity', 'quantity'), ('Sales date', 'sale_date'), ('Category', 'category'), ('Product series', 'product_series'), ('Brand', 'brand'), ('Model/version', 'model_version'), ('Machine type', 'machine_type'), ('Warehouse type', 'warehouse_type'), ('Statistics identification', 'statistics_identification'), ('Sales amount', 'sales_amount'), ('Retail guide price', 'retail_guide_price'), ('Level I area', 'level1_area')],
 'rel': [('Store code', 'store_code'), ('Employee ID', 'employee_id'), ('Name', 'employee_name'), ('Sub-post', 'sub_post'), ('System function marker', 'function_marker'), ('Relationship source', 'relationship_source')],
 'visit': [('Store code', 'store_code'), ('Visitor job No.', 'visitor_job_no'), ('System function marker', 'function_marker'), ('Valid visit?', 'valid_visit'), ('Visit duration (min)', 'visit_duration_min'), ('Check-in time', 'check_in_time')],
 'inv': [('Store code', 'store_code'), ('Quantity', 'quantity'), ('Inventory type', 'inventory_type'), ('Category', 'category'), ('Inventory date', 'inventory_date')]}
def cte(k, alias=None):
    a = alias or k
    cols = ',\n    '.join('%s AS %s' % (c[1], c[1]) for c in COLS[k])
    return '%s AS (   -- %s%s\n  SELECT\n    %s\n  FROM %s\n)' % (a, {'store': 'Homepage › Store', 'ret': 'Homepage › Retailer', 'emp': 'Personnel › Personnel Management', 'sale': 'Purchase-sale-stock › Sale', 'rel': 'Store › Store relationship', 'visit': 'Customer › Customer Visit', 'inv': 'Purchase-sale-stock › Inventory'}[k], '  ⚠ table not in Agile BI yet — ask IT, then put its real name here' if k in MISSING else '', cols, T[k])
SMAP = [('pune', 'Pun'), ('nagpur|vidarbha', 'NGP'), ('aurangabad|marathwada', 'ABD'), ('mumbai|goa|maharashtra', 'Mum'), ('telangana|telengana|andhra', 'APTS'), ('delhi|ncr', 'DL'), ('gujarat', 'GJ'), ('karnataka|bengaluru|bangalore', 'KA'),
        ('tamil|chennai|puducherry', 'TN'), ('kerala', 'KL'), ('bihar', 'BH'), ('haryana', 'HR'), ('madhya', 'MP'), ('punjab|chandigarh', 'PB'), ('rajasthan', 'RJ'), ('uttar pradesh|lucknow', 'UP'), ('west bengal|kolkata', 'WB'),
        ('chhattisgarh|chattisgarh', 'CG'), ('himachal', 'HP'), ('jharkhand', 'JH'), ('jammu|kashmir', 'JK'), ('assam|meghalaya|tripura|manipur|mizoram|nagaland|arunachal|sikkim|north east', 'NE'), ('odisha|orissa', 'OD'), ('uttarakhand|uttaranchal', 'UK')]
def stcase(expr): return 'CASE\n' + '\n'.join("      WHEN regexp(lower(%s), '%s') THEN '%s'" % (expr, p, c) for p, c in SMAP) + "\n      ELSE 'Unknown' END"
CAT = 'CASE ' + ' '.join("WHEN %%s = '%s' THEN '%s'" % (s[0], s[1]) for s in EN['st']) + " ELSE '' END"
cat = lambda e: CAT.replace('%s', e)
MONTHS = """months AS (   -- last 12 months (from the sales table)
  SELECT DISTINCT DATE_FORMAT(sale_date, '%Y-%m') AS mo,
         STR_TO_DATE(CONCAT(DATE_FORMAT(sale_date, '%Y-%m'), '-01'), '%Y-%m-%d') AS mo_start,
         LAST_DAY(sale_date) AS mo_end
  FROM sale
  WHERE sale_date >= DATE_SUB(DATE_FORMAT(CURDATE(), '%Y-%m-01'), INTERVAL 11 MONTH)
)"""
IS_VBM = "(standard_post_title LIKE '%VBM%' OR function_marker = 'VBM' OR upper(sub_post) LIKE '%TEAM LEADER%')"
EXCL = "regexp(lower(store_type), 'b2b|after.?sale|maintenance|operator|service|^others?$|virtual')"
CH = """CASE WHEN regexp(lower(s.store_type), 'experience|franchise|exclusive') THEN 'EXC'
         WHEN lower(s.store_type) = 'nka' THEN 'NMT'
         WHEN regexp(lower(s.store_type), '^lka$|^rka$|eka') THEN 'RMT'
         WHEN lower(s.store_type) LIKE '%general trade%' THEN 'GT'
         ELSE 'OTHER' END"""
STORE_BASE = """-- STEP 2: one VBM per store (requirement 1: active VBM first, then "Store bound" relationship, then lowest ID)
vbm_rel AS (
  SELECT r.store_code, r.employee_id, r.employee_name, r.relationship_source,
         COUNT(*) OVER (PARTITION BY r.store_code) AS n_vbm,
         ROW_NUMBER() OVER (PARTITION BY r.store_code
           ORDER BY CASE WHEN e.employee_id IS NOT NULL AND e.resignation_date IS NULL THEN 0 ELSE 1 END,
                    CASE WHEN r.relationship_source LIKE '%Store bound%' THEN 0 ELSE 1 END, r.employee_id) AS rn
  FROM rel r LEFT JOIN emp e ON e.employee_id = r.employee_id
  WHERE r.function_marker = 'VBM' OR r.sub_post LIKE '%VBM%' OR upper(r.employee_name) LIKE '%VACANT%'
),
vbm_one AS (SELECT * FROM vbm_rel WHERE rn = 1),
vba_cnt AS (SELECT store_code, COUNT(DISTINCT employee_id) AS vba_count FROM rel WHERE function_marker = 'VBA' OR sub_post LIKE '%VBA%' GROUP BY store_code),
-- STEP 3: sales of the month per store (Background rows, mobile phones, no demo sets)
sale_m AS (
  SELECT DATE_FORMAT(sale_date, '%Y-%m') AS mo, store_code,
         SUM(CASE WHEN category = 'Mobile Phone' THEN quantity ELSE 0 END) AS vol,
         SUM(CASE WHEN category = 'Mobile Phone' THEN COALESCE(NULLIF(sales_amount, 0), retail_guide_price * quantity) ELSE 0 END) AS val,
         SUM(CASE WHEN category = 'Mobile Phone' AND product_series LIKE 'X%' THEN quantity ELSE 0 END) AS ser_x,
         SUM(CASE WHEN category = 'Mobile Phone' AND product_series LIKE 'V%' THEN quantity ELSE 0 END) AS ser_v,
         SUM(CASE WHEN category = 'Mobile Phone' AND product_series LIKE 'S%' THEN quantity ELSE 0 END) AS ser_s,
         SUM(CASE WHEN category = 'Mobile Phone' AND product_series LIKE 'Y%' THEN quantity ELSE 0 END) AS ser_y,
         SUM(CASE WHEN category = 'Mobile Phone' AND product_series LIKE 'T%' THEN quantity ELSE 0 END) AS ser_t,
         SUM(CASE WHEN category = 'Mobile Phone' AND (brand LIKE 'iQOO%' OR product_series LIKE 'iQOO%') THEN quantity ELSE 0 END) AS ser_iqoo,
         SUM(CASE WHEN regexp(lower(category), 'audio|bud|tws') THEN quantity ELSE 0 END) AS iot_buds,
         SUM(CASE WHEN regexp(lower(category), 'wear|watch') THEN quantity ELSE 0 END) AS iot_watch,
         MAX(level1_area) AS level1_area
  FROM sale
  WHERE statistics_identification = 'Background'
    AND COALESCE(machine_type, '') NOT LIKE '%Demo%' AND COALESCE(warehouse_type, '') NOT LIKE '%Demo%'
  GROUP BY DATE_FORMAT(sale_date, '%Y-%m'), store_code
),
-- STEP 4: VBM visits of the month per store (valid visits by VBMs)
visit_m AS (
  SELECT DATE_FORMAT(check_in_time, '%Y-%m') AS mo, store_code, COUNT(*) AS visits, SUM(visit_duration_min) AS visit_min
  FROM visit WHERE valid_visit = 'Yes' AND function_marker = 'VBM'
  GROUP BY DATE_FORMAT(check_in_time, '%Y-%m'), store_code
),
inv_s AS (SELECT store_code, SUM(quantity) AS inventory FROM inv WHERE inventory_type = 'Background inventory' AND category = 'Mobile Phone'
          AND inventory_date = (SELECT MAX(inventory_date) FROM inv) GROUP BY store_code),
-- STEP 5: the store base (Format Required for Base) — one row per store per month
store_base AS (
  SELECT m.mo,
    COALESCE(""" + stcase('e.first_level_org').replace('\n      ', '\n        ') + """, 'Unknown') AS state_from_vbm,
    s.store_code, s.store_name, s.agent_name, s.retailer_code, s.store_type, s.store_status, s.operation_status, s.zone_name, s.state_name,
    t.retailer_status, t.is_suspend_business,
    """ + CH + """ AS channel_group,
    CASE WHEN """ + EXCL.replace('store_type', 's.store_type') + """ THEN 1 ELSE 0 END AS excluded_type,
    CASE WHEN s.store_status = 'Enabled' AND s.operation_status NOT LIKE '%Suspension%' AND COALESCE(t.is_suspend_business, 'No') <> 'Yes'
              AND COALESCE(t.retailer_status, 'Enabled') = 'Enabled'
              AND (""" + CH + """) IN ('GT', 'NMT', 'RMT', 'EXC') THEN 1 ELSE 0 END AS counted_wod,
    v.employee_id AS vbm_id, v.employee_name AS vbm_name, COALESCE(v.n_vbm, 0) AS vbms_on_store,
    CASE WHEN upper(CONCAT(COALESCE(v.employee_id, ''), COALESCE(v.employee_name, ''))) LIKE '%VACANT%' THEN 1 ELSE 0 END AS vacant_id,
    COALESCE(b.vba_count, 0) AS vba_count, CASE WHEN COALESCE(b.vba_count, 0) > 0 THEN 1 ELSE 0 END AS po_store,
    COALESCE(x.vol, 0) AS vol, COALESCE(x.val, 0) AS val, COALESCE(x.ser_x, 0) AS ser_x, COALESCE(x.ser_v, 0) AS ser_v, COALESCE(x.ser_s, 0) AS ser_s,
    COALESCE(x.ser_y, 0) AS ser_y, COALESCE(x.ser_t, 0) AS ser_t, COALESCE(x.ser_iqoo, 0) AS ser_iqoo, COALESCE(x.iot_buds, 0) AS iot_buds, COALESCE(x.iot_watch, 0) AS iot_watch,
    CASE WHEN COALESCE(x.vol, 0) > 0 THEN 1 ELSE 0 END AS sale_wod,
    COALESCE(w.visits, 0) AS visits, COALESCE(w.visit_min, 0) AS visit_min, CASE WHEN COALESCE(w.visits, 0) > 0 THEN 1 ELSE 0 END AS visited,
    CASE WHEN COALESCE(x.vol, 0) > 35 THEN 'B35' WHEN COALESCE(x.vol, 0) >= 10 THEN 'B10' WHEN COALESCE(x.vol, 0) >= 5 THEN 'B5' WHEN COALESCE(x.vol, 0) > 0 THEN 'B1' ELSE 'B0' END AS sale_bucket,
    COALESCE(i.inventory, 0) AS inventory, x.level1_area
  FROM store s
  CROSS JOIN months m
  LEFT JOIN ret t ON t.retailer_code = s.retailer_code
  LEFT JOIN vbm_one v ON v.store_code = s.store_code
  LEFT JOIN emp e ON e.employee_id = v.employee_id
  LEFT JOIN vba_cnt b ON b.store_code = s.store_code
  LEFT JOIN sale_m x ON x.store_code = s.store_code AND x.mo = m.mo
  LEFT JOIN visit_m w ON w.store_code = s.store_code AND w.mo = m.mo
  LEFT JOIN inv_s i ON i.store_code = s.store_code
),
store_base2 AS (   -- state company: VBM's organisation, else Level I area of sales, else the store's State
  SELECT sb.*, CASE WHEN state_from_vbm <> 'Unknown' THEN state_from_vbm
                    ELSE """ + stcase("COALESCE(level1_area, state_name, '')").replace('\n      ', '\n                    ') + """ END AS state_co
  FROM store_base sb
)"""
def W(*parts): return 'WITH\n-- STEP 1: map the columns (change only the column names on the LEFT of AS if your table uses other names)\n' + ',\n'.join(parts)
DS = []
DS.append(('DS01_VBM_MANPOWER_MONTHLY', 'VBM headcount, attrition, new joined, promoted — state × month', 'state_co × month', ['emp', 'sale'], W(cte('emp'), cte('sale'), MONTHS, """vbm AS (
  SELECT employee_id, employee_name, first_date_on_board AS doj, resignation_date AS res, post_effective_date AS eff,
         """ + stcase('first_level_org').replace('\n      ', '\n         ') + """ AS state_co
  FROM emp
  WHERE """ + IS_VBM + """ AND upper(employee_name) NOT LIKE '%VACANT%'
)""") + """
SELECT m.mo AS month, v.state_co, """ + cat('v.state_co') + """ AS category,
  SUM(CASE WHEN v.doj <= m.mo_end AND (v.res IS NULL OR v.res > m.mo_end) THEN 1 ELSE 0 END) AS vbm_count,
  SUM(CASE WHEN v.doj < m.mo_start AND (v.res IS NULL OR v.res >= m.mo_start) THEN 1 ELSE 0 END) AS vbm_count_month_start,
  SUM(CASE WHEN v.res BETWEEN m.mo_start AND m.mo_end THEN 1 ELSE 0 END) AS attrition,
  SUM(CASE WHEN v.doj BETWEEN m.mo_start AND m.mo_end THEN 1 ELSE 0 END) AS new_joined,
  SUM(CASE WHEN v.eff BETWEEN m.mo_start AND m.mo_end AND v.doj < m.mo_start THEN 1 ELSE 0 END) AS promoted_as_vbm
FROM months m CROSS JOIN vbm v
GROUP BY m.mo, v.state_co
ORDER BY m.mo, v.state_co"""))
STORE_PARTS = [cte('store'), cte('ret'), cte('emp'), cte('sale'), cte('rel'), cte('visit'), cte('inv'), MONTHS, STORE_BASE]
DS.append(('DS02_STORE_BASE_MONTHLY', 'Store base (Format Required for Base): every store × month with WOD flags, VBM, VBA, sale, series, visits, bucket', 'store × month', ['store', 'ret', 'emp', 'sale', 'rel', 'visit', 'inv'], W(*STORE_PARTS) + """
SELECT mo AS month, state_co, """ + cat('state_co') + """ AS category, store_code, store_name, agent_name, retailer_code, store_type, channel_group, store_status, operation_status,
       retailer_status, is_suspend_business, excluded_type, counted_wod, vbm_id, vbm_name, vbms_on_store, vacant_id, vba_count, po_store,
       vol, val, ser_x, ser_v, ser_s, ser_y, ser_t, ser_iqoo, iot_buds, iot_watch, sale_wod, visits, visit_min, visited, sale_bucket, inventory, zone_name
FROM store_base2
WHERE excluded_type = 0 OR vol > 0"""))
DS.append(('DS03_STATE_SUMMARY_MONTHLY', 'State summary: all counts behind the dashboard indicators — state × month (join DS01 for headcount)', 'state_co × month', ['store', 'ret', 'emp', 'sale', 'rel', 'visit', 'inv'], W(*STORE_PARTS) + """
SELECT mo AS month, state_co, """ + cat('state_co') + """ AS category,
  -- sales (excluded store types left out)
  SUM(CASE WHEN excluded_type = 0 THEN vol ELSE 0 END) AS sale_vol,
  SUM(CASE WHEN excluded_type = 0 THEN val ELSE 0 END) AS sale_val,
  SUM(CASE WHEN excluded_type = 0 AND po_store = 1 THEN vol ELSE 0 END) AS po_store_vol,
  SUM(CASE WHEN excluded_type = 0 AND channel_group = 'GT' THEN vol ELSE 0 END) AS gt_vol,
  SUM(CASE WHEN excluded_type = 0 AND channel_group = 'NMT' THEN vol ELSE 0 END) AS nmt_vol,
  SUM(CASE WHEN excluded_type = 0 AND channel_group = 'RMT' THEN vol ELSE 0 END) AS rmt_vol,
  SUM(CASE WHEN excluded_type = 0 AND channel_group = 'EXC' THEN vol ELSE 0 END) AS exc_vol,
  SUM(ser_x) AS ser_x, SUM(ser_v) AS ser_v, SUM(ser_s) AS ser_s, SUM(ser_y) AS ser_y, SUM(ser_t) AS ser_t, SUM(ser_iqoo) AS ser_iqoo, SUM(iot_buds) AS iot_buds, SUM(iot_watch) AS iot_watch,
  -- WOD (enabled stores only)
  SUM(counted_wod) AS overall_wod,
  SUM(CASE WHEN counted_wod = 1 AND sale_wod = 1 THEN 1 ELSE 0 END) AS sale_active_wod,
  SUM(CASE WHEN counted_wod = 1 AND po_store = 1 THEN 1 ELSE 0 END) AS po_wod,
  SUM(CASE WHEN counted_wod = 1 AND po_store = 0 THEN 1 ELSE 0 END) AS npo_wod,
  SUM(CASE WHEN counted_wod = 1 AND vbm_id IS NULL THEN 1 ELSE 0 END) AS wod_no_vbm,
  SUM(CASE WHEN counted_wod = 1 AND vacant_id = 1 THEN 1 ELSE 0 END) AS wod_vacant_id,
  COUNT(DISTINCT CASE WHEN counted_wod = 1 AND vacant_id = 1 THEN vbm_id END) AS vbm_vacant_positions,
  SUM(CASE WHEN counted_wod = 1 AND channel_group = 'GT' THEN 1 ELSE 0 END) AS gt_wod,
  SUM(CASE WHEN counted_wod = 1 AND channel_group = 'NMT' THEN 1 ELSE 0 END) AS nmt_wod,
  SUM(CASE WHEN counted_wod = 1 AND channel_group = 'RMT' THEN 1 ELSE 0 END) AS rmt_wod,
  SUM(CASE WHEN counted_wod = 1 AND channel_group = 'EXC' THEN 1 ELSE 0 END) AS exc_wod,
  SUM(CASE WHEN vbms_on_store > 1 THEN 1 ELSE 0 END) AS stores_two_vbm,
  -- visits
  SUM(CASE WHEN counted_wod = 1 AND visited = 1 THEN 1 ELSE 0 END) AS wod_visited,
  SUM(CASE WHEN counted_wod = 1 THEN visits ELSE 0 END) AS total_visits,
  SUM(CASE WHEN counted_wod = 1 THEN visit_min ELSE 0 END) AS visit_minutes,
  SUM(CASE WHEN counted_wod = 1 AND sale_bucket = 'B35' THEN 1 ELSE 0 END) AS b35_wod, SUM(CASE WHEN counted_wod = 1 AND sale_bucket = 'B35' AND visited = 1 THEN 1 ELSE 0 END) AS b35_visited, SUM(CASE WHEN counted_wod = 1 AND sale_bucket = 'B35' THEN visits ELSE 0 END) AS b35_visits,
  SUM(CASE WHEN counted_wod = 1 AND sale_bucket = 'B10' THEN 1 ELSE 0 END) AS b10_wod, SUM(CASE WHEN counted_wod = 1 AND sale_bucket = 'B10' AND visited = 1 THEN 1 ELSE 0 END) AS b10_visited, SUM(CASE WHEN counted_wod = 1 AND sale_bucket = 'B10' THEN visits ELSE 0 END) AS b10_visits,
  SUM(CASE WHEN counted_wod = 1 AND sale_bucket = 'B5' THEN 1 ELSE 0 END) AS b5_wod, SUM(CASE WHEN counted_wod = 1 AND sale_bucket = 'B5' AND visited = 1 THEN 1 ELSE 0 END) AS b5_visited, SUM(CASE WHEN counted_wod = 1 AND sale_bucket = 'B5' THEN visits ELSE 0 END) AS b5_visits,
  SUM(CASE WHEN counted_wod = 1 AND sale_bucket = 'B1' THEN 1 ELSE 0 END) AS b1_wod, SUM(CASE WHEN counted_wod = 1 AND sale_bucket = 'B1' AND visited = 1 THEN 1 ELSE 0 END) AS b1_visited,
  SUM(CASE WHEN counted_wod = 1 AND sale_bucket = 'B0' THEN 1 ELSE 0 END) AS b0_wod, SUM(CASE WHEN counted_wod = 1 AND sale_bucket = 'B0' AND visited = 1 THEN 1 ELSE 0 END) AS b0_visited,
  SUM(inventory) AS store_inventory
FROM store_base2
GROUP BY mo, state_co
ORDER BY mo, state_co"""))
DS.append(('DS04_VBM_BASE_MONTHLY', 'Manpower base: every VBM × month with mapped WOD, active WOD, coverage, visits, channel WOD, sale', 'VBM × month', ['store', 'ret', 'emp', 'sale', 'rel', 'visit', 'inv'], W(*STORE_PARTS) + """
SELECT sb.mo AS month, sb.state_co, e.employee_id, e.employee_name, e.employee_status, e.sub_post, e.first_date_on_board, e.resignation_date,
  SUM(sb.vba_count) AS mapped_vba, SUM(sb.counted_wod) AS mapped_wod,
  SUM(CASE WHEN sb.sale_wod = 1 THEN 1 ELSE 0 END) AS active_wod,
  SUM(CASE WHEN sb.sale_wod = 1 THEN 1 ELSE 0 END) / NULLIF(SUM(sb.counted_wod), 0) AS wod_coverage_pct,
  SUM(sb.visited) AS wod_visited, SUM(sb.visited) / NULLIF(SUM(sb.counted_wod), 0) AS visit_pct,
  SUM(sb.visits) AS overall_visits, SUM(sb.visit_min) AS visit_minutes, SUM(sb.visit_min) / NULLIF(SUM(sb.visits), 0) AS minutes_per_visit,
  SUM(CASE WHEN sb.channel_group = 'EXC' THEN 1 ELSE 0 END) AS exclusive_wod, SUM(CASE WHEN sb.channel_group = 'GT' THEN 1 ELSE 0 END) AS gt_wod,
  SUM(CASE WHEN sb.channel_group = 'RMT' THEN 1 ELSE 0 END) AS lka_rka_wod, SUM(CASE WHEN sb.channel_group = 'NMT' THEN 1 ELSE 0 END) AS nka_wod,
  SUM(sb.vol) AS sale_vol, SUM(sb.val) AS sale_val, SUM(sb.val) / NULLIF(SUM(sb.vol), 0) AS asp
FROM store_base2 sb
JOIN emp e ON e.employee_id = sb.vbm_id
WHERE sb.counted_wod = 1
GROUP BY sb.mo, sb.state_co, e.employee_id, e.employee_name, e.employee_status, e.sub_post, e.first_date_on_board, e.resignation_date"""))
DS.append(('DS05_DUAL_VBM_MAPPING', 'Stores with more than one VBM (requirement 1) — action list', 'store', ['store', 'rel', 'emp'], W(cte('store'), cte('rel'), cte('emp')) + """
SELECT r.store_code, s.store_name, s.store_type, COUNT(DISTINCT r.employee_id) AS vbms_on_store,
       GROUP_CONCAT(DISTINCT CONCAT(r.employee_id, ' · ', r.employee_name, ' (', COALESCE(r.relationship_source, ''), ')') SEPARATOR ' | ') AS vbms
FROM rel r JOIN store s ON s.store_code = r.store_code
WHERE r.function_marker = 'VBM' OR r.sub_post LIKE '%VBM%'
GROUP BY r.store_code, s.store_name, s.store_type
HAVING COUNT(DISTINCT r.employee_id) > 1
ORDER BY vbms_on_store DESC"""))
DS.append(('DS06_WOD_WITHOUT_VBM', 'Enabled WOD with no VBM or with a vacant ID (requirement 7) — action list', 'store', ['store', 'ret', 'rel'], W(cte('store'), cte('ret'), cte('rel')) + """,
vbm AS (SELECT store_code, MAX(employee_id) AS vbm_id, MAX(employee_name) AS vbm_name FROM rel WHERE function_marker = 'VBM' OR sub_post LIKE '%VBM%' GROUP BY store_code)
SELECT s.store_code, s.store_name, s.store_type, s.zone_name, s.state_name, v.vbm_id, v.vbm_name,
       CASE WHEN v.vbm_id IS NULL THEN 'No VBM' ELSE 'Vacant ID' END AS issue
FROM store s
LEFT JOIN ret t ON t.retailer_code = s.retailer_code
LEFT JOIN vbm v ON v.store_code = s.store_code
WHERE s.store_status = 'Enabled' AND s.operation_status NOT LIKE '%Suspension%' AND COALESCE(t.is_suspend_business, 'No') <> 'Yes'
  AND NOT """ + EXCL.replace('store_type', 's.store_type') + """
  AND (v.vbm_id IS NULL OR upper(CONCAT(v.vbm_id, v.vbm_name)) LIKE '%VACANT%')"""))
DS.append(('DS07_SALE_MIX_LONG', 'Series and channel mix in long format (one row per state × month × group) — for donut / stacked charts', 'state × month × group', ['store', 'ret', 'emp', 'sale', 'rel', 'visit', 'inv'], W(*STORE_PARTS) + """
SELECT mo AS month, state_co, 'Series' AS mix_type, 'X' AS mix_group, SUM(ser_x) AS units FROM store_base2 WHERE excluded_type = 0 GROUP BY mo, state_co
UNION ALL SELECT mo, state_co, 'Series', 'V', SUM(ser_v) FROM store_base2 WHERE excluded_type = 0 GROUP BY mo, state_co
UNION ALL SELECT mo, state_co, 'Series', 'S', SUM(ser_s) FROM store_base2 WHERE excluded_type = 0 GROUP BY mo, state_co
UNION ALL SELECT mo, state_co, 'Series', 'Y', SUM(ser_y) FROM store_base2 WHERE excluded_type = 0 GROUP BY mo, state_co
UNION ALL SELECT mo, state_co, 'Series', 'T', SUM(ser_t) FROM store_base2 WHERE excluded_type = 0 GROUP BY mo, state_co
UNION ALL SELECT mo, state_co, 'Series', 'iQOO', SUM(ser_iqoo) FROM store_base2 WHERE excluded_type = 0 GROUP BY mo, state_co
UNION ALL SELECT mo, state_co, 'Channel', channel_group, SUM(vol) FROM store_base2 WHERE excluded_type = 0 AND channel_group <> 'OTHER' GROUP BY mo, state_co, channel_group
UNION ALL SELECT mo, state_co, 'PO / NPO', CASE WHEN po_store = 1 THEN 'PO' ELSE 'NPO' END, SUM(vol) FROM store_base2 WHERE excluded_type = 0 GROUP BY mo, state_co, CASE WHEN po_store = 1 THEN 'PO' ELSE 'NPO' END"""))
# ---- calculated fields (measures) to create in Agile BI on top of the datasets ----
CALC = [('VBM Count', 'DS01', 'SUM([vbm_count])', 'n'), ('VBM Attrition', 'DS01', 'SUM([attrition])', 'n'), ('VBM Attrition %', 'DS01', 'SUM([attrition]) / SUM([vbm_count])', '%'), ('VBM New Joined', 'DS01', 'SUM([new_joined])', 'n'), ('Promoted as VBM', 'DS01', 'SUM([promoted_as_vbm])', 'n'),
  ('VBM Vacant Position', 'DS03', 'SUM([vbm_vacant_positions])', 'n'), ('State Sale Vol', 'DS03', 'SUM([sale_vol])', 'n'), ('State Sale Val', 'DS03', 'SUM([sale_val])', '₹'), ('ASP', 'DS03', 'SUM([sale_val]) / SUM([sale_vol])', '₹'),
  ('VBM Productivity Vol', 'DS03 + DS01 (join on month, state_co)', 'SUM([sale_vol]) / SUM([vbm_count])', '1 dec'), ('VBM Productivity Val', 'DS03 + DS01', 'SUM([sale_val]) / SUM([vbm_count])', '₹'),
  ('VBA (PO) Sale Share %', 'DS03', 'SUM([po_store_vol]) / SUM([sale_vol])', '%'), ('Overall WOD', 'DS03', 'SUM([overall_wod])', 'n'), ('Sale Active WOD', 'DS03', 'SUM([sale_active_wod])', 'n'), ('Sale Active WOD %', 'DS03', 'SUM([sale_active_wod]) / SUM([overall_wod])', '%'),
  ('PO WOD', 'DS03', 'SUM([po_wod])', 'n'), ('NPO WOD', 'DS03', 'SUM([npo_wod])', 'n'), ('WOD with no VBM', 'DS03', 'SUM([wod_no_vbm])', 'n'), ('WOD on vacant ID', 'DS03', 'SUM([wod_vacant_id])', 'n'), ('Stores with 2+ VBMs', 'DS03', 'SUM([stores_two_vbm])', 'n'),
  ('Visit Coverage %', 'DS03', 'SUM([wod_visited]) / SUM([overall_wod])', '%'), ('Visit Frequency', 'DS03', 'SUM([total_visits]) / SUM([wod_visited])', '1 dec'), ('Minutes per Visit', 'DS03', 'SUM([visit_minutes]) / SUM([total_visits])', '1 dec'),
  ('Coverage >35 Unit WOD', 'DS03', 'SUM([b35_visited]) / SUM([b35_wod])', '%'), ('Coverage 10-35 Unit WOD', 'DS03', 'SUM([b10_visited]) / SUM([b10_wod])', '%'), ('Coverage 5-9 Unit WOD', 'DS03', 'SUM([b5_visited]) / SUM([b5_wod])', '%'),
  ('Visit Frequency >35 Unit WOD', 'DS03', 'SUM([b35_visits]) / SUM([b35_visited])', '1 dec'), ('Visit Frequency 10-35 Unit WOD', 'DS03', 'SUM([b10_visits]) / SUM([b10_visited])', '1 dec'), ('Visit Frequency 5-9 Unit WOD', 'DS03', 'SUM([b5_visits]) / SUM([b5_visited])', '1 dec'),
  ('IOT (Buds) Attach %', 'DS03', 'SUM([iot_buds]) / SUM([sale_vol])', '%'), ('Series share %', 'DS07 (mix_type = Series)', 'SUM([units]) / SUM([units]) over the state-month (use "percent of total" in the chart)', '%')]
CHARTS = [   # page, visual, chart type, dataset, X / category, value, legend / series, filters
  ('Header', 'Month and State filters', 'Filter / slicer', 'DS03', 'month (single select, default latest); category; state_co', '', '', 'Apply to all visuals'),
  ('Header', 'KPI cards (VBM Count, Attrition %, Vol, Val, Productivity, Sale WOD %, Visit coverage)', 'KPI / indicator card', 'DS01, DS03', '', 'the calculated fields', '', 'Compare with previous month (MoM)'),
  ('Manpower', 'VBM Headcount', 'Clustered column', 'DS01', 'state_co', 'VBM Count', 'month (last 6)', 'category'),
  ('Manpower', 'VBM Attrition', 'Clustered column', 'DS01', 'state_co', 'VBM Attrition', 'month', ''),
  ('Manpower', 'VBM New Joined', 'Clustered column', 'DS01', 'state_co', 'VBM New Joined', 'month', ''),
  ('Manpower', 'Attrition %', 'Bar (sorted ascending)', 'DS01', 'state_co', 'VBM Attrition %', '', 'month = chosen'),
  ('Manpower', 'Attrition control table', 'Table / matrix', 'DS01', 'state_co (rows), month (columns)', 'VBM Count, VBM Attrition', '', 'last 3 months; add red line = ROUNDUP(avg count × 4.5%)'),
  ('Sales', 'Vol Sale', 'Clustered column', 'DS03', 'state_co', 'State Sale Vol', 'month', ''),
  ('Sales', 'Val Sale', 'Clustered column', 'DS03', 'state_co', 'State Sale Val', 'month', ''),
  ('Sales', 'Sale trend', 'Line', 'DS03', 'month', 'State Sale Vol (and Val on 2nd axis)', '', 'state filter'),
  ('Sales', 'VBM Productivity ranking', 'Bar (sorted descending) + average line', 'DS03 + DS01', 'state_co', 'VBM Productivity Vol', '', 'month = chosen'),
  ('Sales', 'Series-wise sale share', 'Donut', 'DS07', 'mix_group', 'SUM(units)', '', 'mix_type = Series'),
  ('Sales', 'Channel-wise sale share', 'Pie / donut', 'DS07', 'mix_group', 'SUM(units)', '', 'mix_type = Channel'),
  ('Sales', 'PO vs NPO sale share', '100% stacked column', 'DS07', 'state_co', 'SUM(units)', 'mix_group', 'mix_type = PO / NPO'),
  ('WOD', 'Overall WOD', 'Clustered column', 'DS03', 'state_co', 'Overall WOD', 'month', ''),
  ('WOD', 'Sale active WOD %', 'Bar (sorted) + average line', 'DS03', 'state_co', 'Sale Active WOD %', '', 'month = chosen'),
  ('WOD', 'WOD by channel', '100% stacked column', 'DS03', 'state_co', 'gt_wod, nmt_wod, rmt_wod, exc_wod', '', ''),
  ('WOD', 'Action lists', 'Table', 'DS05, DS06', 'store_code, store_name, store_type, vbms / issue', '', '', 'state filter'),
  ('Visit', 'Coverage by sale bucket', 'Clustered column', 'DS03', 'state_co', 'Coverage >35 / 10-35 / 5-9 Unit WOD', '(three measures)', 'month = chosen'),
  ('Visit', 'Visit frequency by sale bucket', 'Clustered column', 'DS03', 'state_co', 'Visit Frequency >35 / 10-35 / 5-9', '(three measures)', ''),
  ('Visit', 'Coverage heat map', 'Table with colour scale', 'DS03', 'state_co (rows)', 'coverage measures per bucket', '', 'conditional colour: higher = darker gold'),
  ('VBM drill', 'VBM table', 'Table', 'DS04', 'employee_name', 'mapped_wod, active_wod, wod_coverage_pct, wod_visited, overall_visits, minutes_per_visit, gt/lka-rka/nka/exclusive WOD, sale_vol, sale_val, asp', '', 'state filter, month')]
STEPS = [
  ('1', 'Check the tables', 'Open the Agile BI SQL helper › 🧑‍💼 VBM dashboard. Store relationship, Customer visit and Store inventory are not in Agile BI yet — send "Copy request for IT" to IT. Until they come, DS01 works fully; DS02–DS07 need the store relationship table (VBM mapping) and visits.'),
  ('2', 'Map the columns', 'In Agile BI open the table (Starrocks_pro › app_vwork_indwarehouse) and note the real column names. In each SQL, STEP 1 lists the columns as "warehouse_column AS name_used_below" — change only the left names. The sheet "Column mapping" lists every vWork header and the name used.'),
  ('3', 'Create the datasets', 'Agile BI › Data › New dataset › SQL dataset › data source Starrocks_pro. Paste the SQL of DS01, click Run/Preview, check rows, save with the dataset name (e.g. DS01_VBM_MANPOWER_MONTHLY). Repeat for DS02 … DS07. Set the refresh to daily.'),
  ('4', 'Set field types', 'month = text (dimension), state_co / category / store_type / channel_group / sale_bucket = dimension; every count / vol / val = measure (SUM). Date columns = date.'),
  ('5', 'Add calculated fields', 'In DS03 (and DS01) create the measures of the "Calculated fields" sheet, e.g. Sale Active WOD % = SUM([sale_active_wod]) / SUM([overall_wod]). Format % fields as percent with 1 decimal.'),
  ('6', 'Join DS01 to DS03', 'For VBM productivity, create a combined dataset (or a model relation) on month + state_co between DS03 and DS01, then VBM Productivity Vol = SUM([sale_vol]) / SUM([vbm_count]).'),
  ('7', 'Build the dashboard', 'New dashboard › add a filter bar (month, category, state_co) › add the visuals of the "Charts & fields" sheet page by page: Header cards, Manpower, Sales, WOD, Visit, VBM drill. Use the dark-gold theme colours: #15100A, #C9A23A, #E3C46B, #3A2B0D, #F6F2E9.'),
  ('8', 'Check the numbers', 'Compare one state-month with the BI app (VBM Dashboard › Tables › State summary) — the app uses the same rules. Differences usually mean a column mapping or a filter value (Background, Mobile Phone, Enabled) is spelt differently in the warehouse.'),
  ('9', 'Manual parts', 'V-Shield sales and store targets are not in vWork: upload them in Agile BI as Excel datasets (same columns as the optional templates) and join on store_code + month. State categories A/B/C and the state-company mapping are inside the SQL (CASE … WHEN) — edit there if they change.')]

# ---------------- workbook ----------------
wb = Workbook(); ws = wb.active; ws.title = 'Start here'
DK, GOLD, GOLD2 = '15100A', 'C9A23A', 'E3C46B'
def head(ws, row, vals):
    for i, v in enumerate(vals, 1): c = ws.cell(row=row, column=i, value=v); c.font = Font(bold=True, color=GOLD2); c.fill = PatternFill('solid', fgColor=DK); c.alignment = Alignment(wrap_text=True, vertical='center')
ws['A1'] = 'VBM Dashboard in Agile BI / Power BI — datasets, SQL and build guide'; ws['A1'].font = Font(bold=True, size=16, color='3A2B0D')
ws['A2'] = 'SQL dialect: StarRocks (MySQL-compatible) — data source Starrocks_pro, database ' + DB + '. Every dataset is self-contained: copy the whole SQL cell and paste.'; ws['A2'].font = Font(italic=True, color='6B6250')
head(ws, 4, ['Step', 'What', 'How'])
for st in STEPS: ws.append(list(st))
for r in ws.iter_rows(min_row=5): r[2].alignment = Alignment(wrap_text=True, vertical='top'); r[1].font = Font(bold=True)
ws.column_dimensions['A'].width = 6; ws.column_dimensions['B'].width = 24; ws.column_dimensions['C'].width = 130
ws.append([]); ws.append(['', 'Tables used', '']); ws.cell(row=ws.max_row, column=2).font = Font(bold=True)
for k, t in T.items(): ws.append(['', k, t + ('   ⚠ NOT IN AGILE BI YET — ask IT (placeholder name)' if k in MISSING else '   ✓ in the table list')])
d = wb.create_sheet('Datasets'); head(d, 1, ['Dataset name', 'What it gives', 'One row per', 'Tables', 'Needs missing table?', 'SQL (copy the whole cell)'])
for n, what, grain, tabs, sql in DS:
    d.append([n, what, grain, ', '.join(tabs), 'Yes: ' + ', '.join(t for t in tabs if t in MISSING) if any(t in MISSING for t in tabs) else 'No', sql])
for r in d.iter_rows(min_row=2):
    for c in r: c.alignment = Alignment(wrap_text=True, vertical='top')
    r[5].font = Font(name='Consolas', size=9); r[0].font = Font(bold=True)
for c, w in zip('ABCDEF', [30, 40, 18, 22, 18, 150]): d.column_dimensions[c].width = w
for i, (n, what, grain, tabs, sql) in enumerate(DS, 1):   # one sheet per dataset, one SQL line per row (easy to select and copy)
    s2 = wb.create_sheet(n[:4] + ' SQL'); s2['A1'] = n + ' — ' + what; s2['A1'].font = Font(bold=True, size=12, color='3A2B0D')
    s2['A2'] = 'Select column A from row 4 down to the last line, copy, paste into Agile BI › SQL dataset.'; s2['A2'].font = Font(italic=True, color='6B6250')
    for j, line in enumerate(sql.split('\n'), 4): c = s2.cell(row=j, column=1, value=line if line.strip() else ' '); c.font = Font(name='Consolas', size=10, color='1B1609')
    s2.column_dimensions['A'].width = 170
cm = wb.create_sheet('Column mapping'); head(cm, 1, ['Table (key)', 'Table name used', 'vWork export header', 'Name used in the SQL (warehouse column — check)', 'Your real column name (fill in)'])
for k, L in COLS.items():
    for h, c in L: cm.append([k, T[k], h, c, ''])
for c, w in zip('ABCDE', [10, 46, 30, 40, 34]): cm.column_dimensions[c].width = w
cf = wb.create_sheet('Calculated fields'); head(cf, 1, ['Indicator', 'Dataset', 'Agile BI expression', 'Format', 'Same logic as the app (VBM Dashboard › Formulas)'])
VM = {v[1]: v[3] for v in EN['v']}
for n, ds, ex, fm in CALC: cf.append([n, ds, ex, fm, VM.get(n, '')])
for r in cf.iter_rows(min_row=2): r[4].alignment = Alignment(wrap_text=True, vertical='top'); r[2].font = Font(name='Consolas', size=10)
for c, w in zip('ABCDE', [30, 26, 58, 10, 90]): cf.column_dimensions[c].width = w
ch = wb.create_sheet('Charts & fields'); head(ch, 1, ['Page', 'Visual', 'Chart type', 'Dataset', 'X axis / rows / category', 'Value (measure)', 'Legend / series', 'Filter / note'])
for row in CHARTS: ch.append(list(row))
for r in ch.iter_rows(min_row=2):
    for c in r: c.alignment = Alignment(wrap_text=True, vertical='top')
for c, w in zip('ABCDEFGH', [12, 36, 26, 16, 34, 40, 18, 34]): ch.column_dimensions[c].width = w
wb.save(R + 'vbm-agilebi-datasets.xlsx')
# the same for the Agile BI SQL helper page
js = {'tables': T, 'missing': sorted(MISSING), 'datasets': [{'name': n, 'what': w, 'grain': g, 'tables': t, 'sql': q} for n, w, g, t, q in DS], 'calc': CALC, 'charts': CHARTS, 'steps': STEPS, 'cols': COLS}
open(R + 'vbmsql.js', 'w').write('// generated by tools/vbm_agilebi.py — do not edit\nwindow.VBM_SQL = ' + json.dumps(js, ensure_ascii=False) + ';\n')
print('datasets', len(DS), 'sql chars', sum(len(x[4]) for x in DS))
