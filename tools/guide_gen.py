# Builds guide.js (in-app "Guide me" assistant) from tools/guide_spec.py — the same script as the video manual.
import json, os, sys
R = os.path.dirname(os.path.abspath(__file__)) + '/../'
sys.path.insert(0, R + 'tools'); from guide_spec import C
PAGE = {'aff': 'affordability', 'portals': 'portals', 'planner': 'payplanner', 'rpay': 'retailerpay', 'rtp': 'retailerportal', 'rhub': 'rhub', 'scha': 'schemeassist', 'scalc': 'schemecalc', 'spol': 'schemepolicy'}
G = {}
for c in C:
    if c['key'] not in PAGE: continue
    page = PAGE[c['key']]; steps = []
    for st in c['steps']:
        do = []
        for a in st['do']:
            k = a[0]
            if k == 'goto': do.append(['page', a[1]])
            elif k in ('clicktext', 'clickcss', 'scrolltext', 'scroll', 'top', 'wait', 'fill'): do.append(list(a))
        steps.append({'at': st['at'], 'en': st['en'], 'zh': st['zh'], 'tap': st['tap'], 'do': do})
    steps.append({'at': 'css:#bi-link-pill', 'en': 'Done! Use the pill at the bottom to switch to the next tool, or tap 🧭 again any time.', 'zh': '完成！用底部的标签切换到下一个工具，或随时再次点击 🧭。', 'tap': False, 'do': [['top']], 'opt': True})
    G[page] = {'title': {'en': c['en'], 'zh': c['zh']}, 'sub': {'en': c['en_sub'], 'zh': c['zh_sub']}, 'steps': steps}
TL = {}
for lg in ('en', 'zh'):
    f = R + 'tools/manual_timeline_%s.json' % lg
    if os.path.exists(f):
        heads = set(c[lg] for c in C)
        TL[lg] = [[a, b, t, 1 if (k == 0 or t in heads) else 0] for k, (a, b, t) in enumerate(json.load(open(f, encoding='utf8')))]
pres = open(R + 'tools/presenter.svg.txt', encoding='utf8').read().strip().replace('\n', '')
t = open(R + 'tools/guide.template.js', encoding='utf8').read().replace('/*GUIDE_DATA*/{}', json.dumps(G, ensure_ascii=False)).replace('/*TIMELINE*/{}', json.dumps(TL, ensure_ascii=False)).replace('/*PRESENTER*/""', json.dumps(pres))
open(R + 'guide.js', 'w', encoding='utf8').write(t); print('guide.js', len(G), 'pages', sum(len(v['steps']) for v in G.values()), 'steps')
