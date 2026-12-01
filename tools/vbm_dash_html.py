# Builds the stand-alone VBM dashboard HTML (BI-app homepage style) with sample data, from tools/vbm-dashboard.template.html.
# Sample data: /home/claude/work/vbm3/sample_*.json made by gen24.mjs through the real engine (vWork-format rows).
import json, base64, sys, os
R = '/home/claude/site-branch/'
SAMP = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/work/vbm3/'
OUT = sys.argv[2] if len(sys.argv) > 2 else R + 'vbm-dashboard.html'
t = open(R + 'tools/vbm-dashboard.template.html').read()
sums = json.load(open(SAMP + 'sample_sums.json')); det = json.load(open(SAMP + 'sample_det.json'))
keep = ['st', 'sc', 'sn', 'ag', 'rc', 'rn', 'ty', 'rty', 'ss', 'rs', 'rsus', 'op', 'pa', 'z', 'vbm', 'vbmN', 'vbmSub', 'nv', 'how', 'ch', 'incl', 'excl', 'sale', 'vsSale', 'mapped', 'vf', 'vd', 'vst', 'inv', 'u', 'v', 'ser', 'buds', 'watch', 'bk', 'vs', 'vspt', 'tu', 'tv', 'ts', 'vba', 'po']
for st, g in det.items():
    g['stores'] = [{k: r[k] for k in keep if k in r and r[k] not in ('', 0, None, {})} for r in g['stores']]
sample = {'sums': sums, 'det': {'2026-11': det}, 'from': 'Sample data', 'cfg': {}}
js = json.dumps(sample, separators=(',', ':'))
logo = 'data:image/png;base64,' + base64.b64encode(open(R + 'brand-logo.png', 'rb').read()).decode()
sheet = open(R + 'vendor/xlsx.full.min.js').read()
safe = lambda s: s.replace('</script', '<\\/script')
t = t.replace('/*LOGO*/', logo).replace('/*SHEETJS*/', safe(sheet)).replace('/*ENGINE*/', safe(open(R + 'vbmvw.js').read())).replace('/*XS*/', safe(open(R + 'xlsxstream.js').read())).replace('/*SAMPLE*/', safe(js))
open(OUT, 'w').write(t); print(OUT, round(len(t) / 1e6, 2), 'MB · sample', round(len(js) / 1e6, 2), 'MB')
