import sys, re
S = open('/home/claude/site-branch/survey.html').read()
css = S.split('<style>')[1].split('</style>')[0]
lines = S.split('\n')
core = '\n'.join(lines[203:366]) + '\n' + lines[491] + '\n' + '\n'.join(lines[493:505])
open('/home/claude/site-branch/invlink.js', 'w', encoding='utf-8').write(open('/home/claude/site-branch/tools/pages/invlink.src.js', encoding='utf-8').read().replace('/*@@INC:imslib.js@@*/', open('/home/claude/site-branch/tools/pages/inc/imslib.js', encoding='utf-8').read().rstrip()).replace('/*@@INC:stlib.js@@*/', open('/home/claude/site-branch/tools/pages/inc/stlib.js', encoding='utf-8').read().rstrip()))   # 📦 inventory reports for the other tools
assert core.strip().startswith('var $') and 'function sheet(' in core and core.rstrip().endswith('}'), core[-200:]
for src, dst in [('imei.src.html', 'portalbot-imei.html'), ('inventory.src.html', 'portalbot-inventory.html'), ('personnel.src.html', 'portalbot-personnel.html'), ('onepagers.src.html', 'onepagers.html'), ('dpdp.src.html', 'dpdp.html'), ('infolinks.src.html', 'infolinks.html'), ('agents.src.html', 'agents.html'), ('relay.src.html', 'relay.html'), ('transferready.src.html', 'transferready.html'), ('rescue.src.html', 'portalbot-rescue.html'), ('requestdesk.src.html', 'requestdesk.html'), ('interpreter.src.html', 'interpreter.html'), ('partnerdev.src.html', 'partnerdev.html'), ('apilab.src.html', 'apilab.html'), ('mandarin.src.html', 'mandarin.html'), ('warroom.src.html', 'warroom.html'), ('shop.src.html', 'shop.html'), ('kshop.src.html', 'kshop.html'), ('chat.src.html', 'chat.html'), ('emiapi.src.html', 'emiapi.html'), ('hire.src.html', 'hire.html'), ('contest.src.html', 'contest.html'), ('msurvey.src.html', 'msurvey.html'), ('xlmacro.src.html', 'xlmacro.html'), ('apiplatform.src.html', 'apiplatform.html'), ('bistudio.src.html', 'bistudio.html'), ('prodperm.src.html', 'prodperm.html'), ('agilesql.src.html', 'agilesql.html'), ('surveymaker.src.html', 'surveymaker.html'), ('pcbuilder.src.html', 'pcbuilder.html'), ('toollinks.src.html', 'toollinks.html'), ('uxstudio.src.html', 'uxstudio.html'), ('vexplain.src.html', 'vexplain.html'), ('rhub.src.html', 'rhub.html'), ('bundlepair.src.html', 'bundlepair.html'), ('payfraud.src.html', 'payfraud.html'), ('onlimei.src.html', 'onlimei.html'), ('aicreate.src.html', 'aicreate.html'), ('trainstudio.src.html', 'trainstudio.html'), ('collage.src.html', 'collage.html'), ('partnerhub.src.html', 'partnerhub.html'), ('offersim.src.html', 'offersim.html'), ('affpen.src.html', 'affpen.html'), ('dashupdate.src.html', 'dashupdate.html'), ('airouter.src.html', 'airouter.html'), ('execdeck.src.html', 'execdeck.html'), ('promostudio.src.html', 'promostudio.html'), ('datacreative.src.html', 'datacreative.html'), ('docextract.src.html', 'docextract.html'), ('circular.src.html', 'circular.html'), ('videoguide.src.html', 'videoguide.html'), ('roleplay.src.html', 'roleplay.html'), ('portalbot.src.html', 'portalbot.html'), ('portalbot-ai.src.html', 'portalbot-ai.html'), ('meet.src.html', 'meet.html'), ('itbridge.src.html', 'itbridge.html'), ('r360.src.html', 'r360.html'), ('r360.src.html', 'retailer-card.html'), ('golive.src.html', 'golive.html'), ('material.src.html', 'material.html'), ('aisearch.src.html', 'aisearch.html'), ('brdstudio.src.html', 'brdstudio.html'), ('soapapi.src.html', 'soapapi.html'), ('modelcfg.src.html', 'modelcfg.html'), ('lateact.src.html', 'lateact.html'), ('faceswap.src.html', 'faceswap.html'), ('doceditor.src.html', 'doceditor.html'), ('vrs-invoice.src.html', 'vrs-invoice.html'), ('garantie.src.html', 'garantie.html'), ('modelcfg.src.html', 'portalbot-modelcfg.html'), ('lineage.src.html', 'lineage.html'), ('approvals.src.html', 'approvals.html'), ('radar.src.html', 'radar.html'), ('consent.src.html', 'consent.html'), ('pdesk.src.html', 'pdesk.html'), ('hotline.src.html', 'hotline.html'), ('replay.src.html', 'replay.html'), ('esign.src.html', 'esign.html'), ('automation.src.html', 'automation.html'), ('uatcert.src.html', 'uatcert.html'), ('xlmap.src.html', 'xlmap.html'), ('uxplay.src.html', 'uxplay.html'), ('open.src.html', 'open.html'), ('brandmat.src.html', 'brandmat.html'), ('salary.src.html', 'salary.html'), ('khata.src.html', 'khata.html'), ('matrix.src.html', 'matrix.html'), ('security.src.html', 'security.html'), ('directory.src.html', 'directory.html'), ('visits.src.html', 'visits.html'), ('knowledge.src.html', 'knowledge.html'), ('affordability.src.html', 'affordability.html'), ('hub.src.html', 'hub.html'), ('reports.src.html', 'reports.html'), ('help.src.html', 'help.html'), ('disputes.src.html', 'disputes.html'), ('hygiene.src.html', 'hygiene.html'), ('engage.src.html', 'engage.html'), ('schemes.src.html', 'schemes.html'), ('admin-tools.src.html', 'admin-tools.html'), ('invite.src.html', 'invite.html'), ('tool.src.html', 'tool.html'), ('studio.src.html', 'studio.html'), ('fieldnotes.src.html', 'fieldnotes.html'), ('toolactivity.src.html', 'toolactivity.html'), ('schemecalc.src.html', 'schemecalc.html'), ('mailer.src.html', 'mailer.html'), ('config.src.html', 'config.html'), ('hygcheck.src.html', 'hygcheck.html'), ('sheetjoin.src.html', 'sheetjoin.html'), ('targetsplit.src.html', 'targetsplit.html'), ('guide.src.html', 'guide.html'), ('statemap.src.html', 'statemap.html'), ('faces.src.html', 'faces.html'), ('reviewdeck.src.html', 'reviewdeck.html'), ('insights.src.html', 'insights.html'), ('business.src.html', 'business.html'), ('calendar.src.html', 'calendar.html'), ('myday.src.html', 'myday.html'), ('access.src.html', 'access.html'), ('deckstudio.src.html', 'deckstudio.html'), ('pmail.src.html', 'pmail.html'), ('applab.src.html', 'applab.html'), ('portals.src.html', 'portals.html'), ('rewards.src.html', 'rewards.html'), ('newsletter.src.html', 'newsletter.html'), ('appguide.src.html', 'appguide.html'), ('geolocate.src.html', 'geolocate.html'), ('storelocator.src.html', 'storelocator.html'), ('producthub.src.html', 'producthub.html'), ('recommend.src.html', 'recommend.html'), ('schemeassist.src.html', 'schemeassist.html'), ('retailerpay.src.html', 'retailerpay.html'), ('payplanner.src.html', 'payplanner.html'), ('schemepolicy.src.html', 'schemepolicy.html'), ('toolbuilder.src.html', 'toolbuilder.html'), ('retailerportal.src.html', 'retailerportal.html'), ('imeiunblock.src.html', 'imeiunblock.html'), ('schemeroi.src.html', 'schemeroi.html'), ('forecast.src.html', 'forecast.html'), ('compete.src.html', 'compete.html'), ('manuals.src.html', 'manuals.html'), ('learn.src.html', 'learn.html'), ('lostsale.src.html', 'lostsale.html'), ('launch.src.html', 'launch.html'), ('manpower.src.html', 'manpower.html'), ('voice.src.html', 'voice.html'), ('vbmdash.src.html', 'vbmdash.html'), ('vbmmis.src.html', 'vbmmis.html'), ('dclaim.src.html', 'dclaim.html'), ('corpshield.src.html', 'corpshield.html'), ('vregress.src.html', 'vregress.html'), ('homecopilot.src.html', 'homecopilot.html'), ('lifeadmin.src.html', 'lifeadmin.html'), ('storystudio.src.html', 'storystudio.html'), ('twin.src.html', 'twin.html'), ('aistudio.src.html', 'aistudio.html')]:
    if __import__('os').environ.get('ONLY') and dst != __import__('os').environ['ONLY']: continue   # ONLY=apilab.html python3 build.py → one page, for quick tests
    try: t = open('/home/claude/site-branch/tools/pages/' + src).read()
    except FileNotFoundError: continue
    t = t.replace('/*@@CSS@@*/', css).replace('  /*@@CORE@@*/', core)
    t = re.sub(r'/\*@@INC:([\w.-]+)@@\*/', lambda m: open('/home/claude/site-branch/tools/pages/inc/' + m.group(1), encoding='utf-8').read(), t)
    if '/*@@ENGINE@@*/' in t: t = t.replace('  /*@@ENGINE@@*/', open('/home/claude/site-branch/tools/robots/inv-engine.js', encoding='utf-8').read().rstrip())   # 💳 the robot's packing engine, for the EMI rows read like in Product permissions
    if '/*@@ILKMIX@@*/' in t: t = t.replace('/*@@ILKMIX@@*/', re.sub(r'^export ', '', open('/home/claude/site-branch/netlify/lib/ilk-mix.mjs', encoding='utf-8').read(), flags=re.M))   # 🔗 Info links: the preview fills in the details of a person with the server's own functions
    if '/*@@LGHELP@@*/' in t:   # 🧪 API Lab reads the saved logs with the same helpers as 📜 API logs (one source: prodperm.src.html)
        _pp = open('/home/claude/site-branch/tools/pages/prodperm.src.html', encoding='utf-8').read(); _a, _b = _pp.index('  var OLD_NEW = {'), _pp.index('/*@@INC:lgcore.js@@*/'); t = t.replace('/*@@LGHELP@@*/', _pp[_a:_b])
        _c, _d = _pp.index('  function evCols(H) {'), _pp.index('  var EV_DIMS = ['); _e, _f0 = _pp.index('  function ymdAny(v) {'), _pp.index('  function evRecs(run) {'); _g0, _h = _pp.index('  var EV_ALT = {'), _pp.index('  function evMapPanel(run, C) {'); t = t.replace('/*@@EVHELP@@*/', _pp[_c:_d] + _pp[_e:_f0] + _pp[_g0:_h])
    def _ppfn(m):   # /*@@PPFN:a,b@@*/ functions and /*@@PPVAR:X@@*/ lists of prodperm.src.html, taken over by name
        _pp = open('/home/claude/site-branch/tools/pages/prodperm.src.html', encoding='utf-8').read(); out = []
        for n in m.group(2).split(','):
            a = re.search((r'^  function ' + re.escape(n) + r'\(') if m.group(1) == 'PPFN' else (r'^  var ' + re.escape(n) + r' = '), _pp, re.M)
            if not a: raise SystemExit('prodperm.src.html: ' + n + ' not found')
            e = _pp.index('\n', a.start()); one = _pp[a.start():e]
            if m.group(1) == 'PPFN' and one.count('{') != one.count('}'): e = _pp.index('\n  }', a.start()) + 4; e = _pp.index('\n', e)
            out.append(_pp[a.start():e])
        return '\n'.join(out)
    t = re.sub(r'/\*@@(PPFN|PPVAR):([\w,]+)@@\*/', _ppfn, t)
    if '/*@@LGNOTE@@*/' in t: t = t.replace('/*@@LGNOTE@@*/', '  var NOTES = new Map();\n' + re.search(r'  var BIN = \{[\s\S]*?(?=\n  var RSN = )', open('/home/claude/site-branch/tools/pages/inc/lgcore.js', encoding='utf-8').read()).group(0).replace('  var NOTES = new Map();\n', ''))   # BI's note beside vivo's error, for 🔎 IMEI search
    if '/*@@LOGX@@*/' in t: t = t.replace('/*@@LOGX@@*/', open('/home/claude/site-branch/tools/robots/logx.js').read())
    if dst in ('khata.html', 'shop.html', 'kshop.html'): open('/home/claude/site-branch/' + dst, 'w').write(t); print('built', dst, len(t)); continue   # stands alone: shop owners have no BI login
    if 'theme.js' not in t: t = t.replace('</head>', '<script src="theme.js?v=8"></script>\n</head>', 1)
    if 'lang.js' not in t: t = t.replace('</head>', '<script src="lang.js?v=3" defer></script>\n</head>', 1)
    if 'access.js' not in t and dst != 'invite.html': t = t.replace('</head>', '<script src="access.js?v=6"></script>\n</head>', 1)
    if dst in ('affordability.html', 'portals.html', 'payplanner.html', 'retailerpay.html', 'retailerportal.html', 'rhub.html', 'schemeassist.html', 'schemecalc.html', 'schemepolicy.html') and 'guide.js' not in t: t = t.replace('</body>', '<script src="guide.js?v=3" defer></script>\n</body>', 1)   # in-app 🧭 Guide me
    if 'goto.js' not in t: t = t.replace('<head>', '<head>\n<script src="goto.js?v=1"></script>', 1) if '<head>' in t else t.replace('</head>', '<script src="goto.js?v=1"></script>\n</head>', 1)
    if 'cust.js' not in t and dst != 'invite.html': t = t.replace('</head>', '<script src="cust.js?v=65"></script>\n</head>', 1)
    if 'aistudio-link.js' not in t and dst not in ('invite.html', 'aistudio.html'): t = t.replace('</head>', '<script src="aistudio-link.js?v=1" defer></script>\n</head>', 1)   # ✨ AI Studio button after a file is picked or saved
    open('/home/claude/site-branch/' + dst, 'w').write(t)
    print('built', dst, len(t))

if __import__('os').environ.get('ONLY'): sys.exit()
# ---- access-catalog.js: every switchable feature (tools from the hub, admin settings, dashboard tabs/filters/reports) ----
import json
import subprocess; subprocess.run(['python3', '/home/claude/site-branch/tools/guide_gen.py'])
H = open('/home/claude/site-branch/tools/pages/hub.src.html').read()
cats = H.split('var CATS = [')[1].split('\n  ];')[0]
groups, admin = [], []
for blk in re.finditer(r'\{ id: "([a-z]+)", icon: "([^"]+)", name: "([^"]+)"[^\[]*items: \[(.*?)\] \}', cats, re.S):
    cid, icon, name, body = blk.groups()
    items = [[ 'tool:' + m.group(1), m.group(3), m.group(5) ] for m in re.finditer(r'\["([a-z0-9]+)", "([^"]+)", "([^"]+)", (null|"[a-z]+"), "([nt]:[^"]+)"', body)]
    if not items: continue
    if cid == 'admin': admin = items
    else: groups.append({'g': icon + ' ' + name, 'k': 'tool', 'items': items})
admin.append(['tool:access', 'Access control (master)', 't:access.html'])
admin += [['adm:design', 'Design studio (themes, art, cards, tabs)', ''], ['adm:banners', 'Edit dashboard banners', ''], ['adm:affdata', 'Affordability data & AI keys', 't:affordability.html#data'], ['adm:afftpl', 'Publish offer report form', ''], ['adm:affprice', 'Set official phone prices', '']]
groups.append({'g': '🛡️ Admin settings & configuration', 'k': 'adm', 'items': admin})
groups.append({'g': '📑 Dashboard tabs', 'k': 'tab', 'items': [['tab:' + a, b, ''] for a, b in [('overview', 'Overview'), ('rank', 'Rankings'), ('trend', 'Trends'), ('app', 'Retailer app'), ('retv', 'Active retailers'), ('sd', 'Support desk'), ('plan', 'Action plan'), ('news', 'BI Newsletter'), ('creative', 'HO Creative'), ('cfg', 'Configuration'), ('rm', 'Roadmap 2027'), ('how', 'How to use'), ('kq4', 'KPI framework'), ('grw', 'Growth'), ('cmp', 'Compare'), ('onb', 'Onboarded'), ('q3', 'Q3 rankings'), ('dl', 'Get the app'), ('tl', 'Smart tools'), ('pro_ms', 'Monthly summary'), ('pro_cc', 'Command Center'), ('pro_hm', 'Heatmap Matrix'), ('pro_opp', 'Opportunity Finder'), ('pro_sim', 'Target Simulator'), ('pro_trk', 'Action Tracker'), ('pro_alr', 'Alerts & Rules'), ('pro_dq', 'Data Health'), ('pro_rep', 'Report Builder'), ('pro_studio', 'One-Page Studio'), ('pro_op', 'Monthly one-pager')]]})
groups.append({'g': '🔎 Dashboard filters', 'k': 'flt', 'items': [['flt:period', 'Period filter', ''], ['flt:range', 'Custom date range', ''], ['flt:state', 'State filter', ''], ['flt:kpi', 'KPI category filter', '']]})
groups.append({'g': '⬇️ Dashboard reports & downloads', 'k': 'rep', 'items': [['rep:export', 'Export & share menu (files for states)', ''], ['rep:excel', 'Excel downloads', ''], ['rep:png', 'Save PNG', ''], ['rep:share', 'Share card', ''], ['rep:creative', 'Creative / one-pager', ''], ['rep:import', 'Import data (admin)', ''], ['rep:leaders', 'Edit leaders (admin)', ''], ['rep:guides', 'Guides menu', '']]})
open('/home/claude/site-branch/access-catalog.js', 'w').write('// generated by tools/pages/build.py — do not edit\nwindow.BIACCESS_CAT = ' + json.dumps(groups, ensure_ascii=False) + ';\n')
print('access-catalog.js', sum(len(g['items']) for g in groups), 'features')

# ---- toolfeats.js: the tabs / sections inside each tool, so the tools search can open a tool straight on that tab (page#go=label) ----
import glob as _glob, os as _os
_rx = re.compile(r'\[\s*"([a-z][\w:-]{0,24})"\s*,\s*"((?:[^\x00-\x7F]{1,4}\s*)?[A-Za-z][^"<>{}\\]{1,36})"\s*\]')
_bad = re.compile(r'\b(pdf|png|jpg|jpeg|image|powerpoint|excel|export|download|delete|send|save|copy|print|share|summarise|summarize|draft|translate|month|quarter|date range|yes|no|all|low|medium|high)\b', re.I)
_TF = {}
for _f in sorted(_glob.glob('/home/claude/site-branch/tools/pages/*.src.html')):
    _name = _os.path.basename(_f).replace('.src.html', '.html'); _labs = []
    for _line in open(_f).read().split('\n'):
        _ms = _rx.findall(_line)
        if len(_ms) >= 3 and re.search(r'tab|TAB|seg|nav|data-go|data-t|MODE|VIEW', _line):
            for _k, _l in _ms:
                _l = _l.strip()
                if len(_l) < 3 or _bad.search(_l) or _l in _labs: continue
                _labs.append(_l)
    if _labs: _TF[_name] = _labs[:30]
open('/home/claude/site-branch/toolfeats.js', 'w').write('// generated by tools/pages/build.py — tabs inside each tool (tools search → page#go=label)\nwindow.BITOOLFEATS = ' + json.dumps(_TF, ensure_ascii=False) + ';\n')
print('toolfeats.js', sum(len(v) for v in _TF.values()), 'tabs in', len(_TF), 'tools')
# ---- formula.js: the Studio formula engine for the browser, made from the server's copy (one source of truth) ----
_fx = open('/home/claude/site-branch/netlify/lib/formula-core.mjs').read()
_fx = re.sub(r'^export (const|function) ', r'\1 ', _fx, flags=re.M)
open('/home/claude/site-branch/formula.js', 'w').write('// generated by tools/pages/build.py from netlify/lib/formula-core.mjs — do not edit\n(function () {\n' + _fx + '\nwindow.BIFX = { parse: parse, compile: compile, evaluate: evaluate, test: test, truthy: truthy, refs: refs, computeAll: computeAll, FUNCTIONS: FUNCTIONS };\n})();\n')
print('formula.js', len(_fx), 'chars')
# ---- salcalc.js: salary & incentive engine for the browser, from the server's copy (one source of truth) ----
_sc = open('/home/claude/site-branch/netlify/lib/salcalc-core.mjs').read()
_names = re.findall(r'^export (?:const|function) (\w+)', _sc, re.M)
_sc = re.sub(r'^export ', '', _sc, flags=re.M)
open('/home/claude/site-branch/salcalc.js', 'w').write('// generated by tools/pages/build.py from netlify/lib/salcalc-core.mjs — do not edit\n(function () {\n' + _sc + '\nwindow.SALCALC = { ' + ', '.join(n + ': ' + n for n in _names) + ' };\n})();\n')
print('salcalc.js', len(_sc), 'chars')
# ---- guidedata.js: the user-guide entries (Tool manuals generator reads them) ----
_g = open('/home/claude/site-branch/tools/pages/guide.src.html').read()
_i = _g.index('var G = ['); _j = _g.index('\n  ];', _i)
open('/home/claude/site-branch/guidedata.js', 'w').write('// generated by tools/pages/build.py from guide.src.html — do not edit\n// [id, cat, icon, name, who, what, steps[], example, tips[], open target]\nwindow.BIGUIDE = ' + _g[_i + 8:_j + 4].strip() + ';\n')
print('guidedata.js', _j - _i, 'chars')
# ---- appfeats.js: the vivo Retailer app features listed on the dashboard (Tool manuals can document each one) ----
_ix = open('/home/claude/site-branch/index.html').read()
_af = _ix.split('const APP_FEATS = [', 1)[1].split('];', 1)[0]
_feats = [[m.group(1), m.group(2), m.group(3)] for m in re.finditer(r"\['([a-z0-9]+)', '((?:[^'\\]|\\.)*)', '((?:[^'\\]|\\.)*)'\]", _af)]
open('/home/claude/site-branch/appfeats.js', 'w').write('// generated by tools/pages/build.py from index.html (APP_FEATS) — do not edit\nwindow.BIAPPFEATS = ' + json.dumps(_feats, ensure_ascii=False) + ';\n')
print('appfeats.js', len(_feats), 'features')

# Shop Khata UI strings (whitelist for the Hindi / Hinglish switch — only these are ever translated, never names or data)
import re as _re, json as _json
_src = open('/home/claude/site-branch/tools/pages/khata.src.html').read()
_js = _src[_src.index('<script>'):]
for _a, _b in [('var SAMPLE = {', '  function samples()'), ('var ALIAS = {', 'var UNITW'), ('window.KH_CAT', '\n')]:
    if _a in _js: _i = _js.index(_a); _j = _js.index(_b, _i); _js = _js[:_i] + _js[_j:]
_out = set()
def _lits(code):   # string literals of a JS source (skips comments and regex literals)
    i, n, prev = 0, len(code), ''
    while i < n:
        c = code[i]
        if c in '"\'`':
            q, j, buf = c, i + 1, []
            while j < n and code[j] != q:
                if code[j] == '\\' and j + 1 < n: buf.append(code[j:j + 2]); j += 2; continue
                buf.append(code[j]); j += 1
            yield ''.join(buf); i = j + 1; prev = 'x'; continue
        if c == '/' and i + 1 < n and code[i + 1] == '/': j = code.find('\n', i); i = n if j < 0 else j; continue
        if c == '/' and i + 1 < n and code[i + 1] == '*': j = code.find('*/', i + 2); i = n if j < 0 else j + 2; continue
        if c == '/' and prev in '(,=:[!&|?{};+-*%<>~^' :
            j, cls = i + 1, False
            while j < n and code[j] != '\n':
                if code[j] == '\\': j += 2; continue
                if code[j] == '[': cls = True
                elif code[j] == ']': cls = False
                elif code[j] == '/' and not cls: break
                j += 1
            i = j + 1; prev = 'x'; continue
        if not c.isspace(): prev = c
        i += 1
for _raw in _lits(_js):
    if len(_raw) < 2 or len(_raw) > 400 or '\n' in _raw: continue
    _lit = _raw.replace('\\"', '"').replace("\\'", "'").replace('\\n', ' ')
    for _piece in _re.split(r'<[^>]*>|\{name\}', _lit):
        _p = _re.sub(r'\s+', ' ', _piece).strip(' ·—:|,.()')
        _p = _re.sub(r'₹?\d[\d,]*(?:\.\d+)?', '{#}', _p).strip()
        if len(_p) < 2 or not _re.search(r'[A-Za-z]{2}', _p): continue
        if _re.search(r"' \+|\+ '|\" \+|\+ \"|^[>\"'#]|[<>]", _p): continue
        if _re.search(r"^[+&|?:]|[+&|?]$|\b(esc|rs|rs2|dt|dS|qf|num|pname)\(|\w\.\w+\s*[?(]|&&|\|\||\? \(|\) \+", _p): continue
        if _re.search(r'[=;{}\[\]\\]|function|return|var |\.\w+\(|^[a-z0-9_\-]+$|^[#.\w-]+:|https?:|/api|data:|^\w+\(|px\b|rgba?\(|var\(--|^[a-z]+[A-Z]\w*$', _p.replace('{#}', '')): continue
        if _re.match(r'^[a-z][a-z0-9\-]*( [a-z][a-z0-9\-]*)?$', _p) and len(_p) < 14 and ' ' not in _p: continue
        _out.add(_p[:300])
open('/home/claude/site-branch/khata-strings.js', 'w').write('// Shop Khata UI strings (generated by tools/pages/build.py — do not edit)\nwindow.KH_STR=' + _json.dumps(sorted(_out), ensure_ascii=False) + ';\n')
print('khata strings', len(_out))
# ---- link-catalog.mjs: for one-tool links — every hub tool page and the server actions that page uses ----
_lc = {}
_skip = {'portalbot-imei.html', 'portalbot-inventory.html', 'portalbot-personnel.html', 'garantie.html', 'dpdp.html', 'infolinks.html', 'onepagers.html', 'access.html', 'toollinks.html', 'security.html', 'directory.html', 'invite.html', 'open.html', 'agents.html', 'relay.html', 'requestdesk.html', 'portalbot-rescue.html', 'transferready.html', 'interpreter.html', 'partnerdev.html'}   # the agents need a BI login (partner links and Relay forms have their own links)
for _m in re.finditer(r'\["([a-z0-9]+)", "([^"]+)", "([^"]+)", (?:null|"[^"]*"), "t:([a-z0-9_-]+\.html)[^"]*"([^\]]*)\]', H):
    _id, _ic, _nm, _pg, _rest = _m.groups()
    if _pg in _skip or _pg in _lc: continue
    try: _src = open('/home/claude/site-branch/' + _pg).read()
    except FileNotFoundError: continue
    if '/aidash.js' in _src: _src += open('/home/claude/site-branch/aidash.js').read()
    _acts = sorted(set(re.findall(r'action\s*:\s*["\']([a-z0-9][a-z0-9-]{1,40})["\']', _src)))
    _tabs = []
    for _tm in re.finditer(r'(?:TABS|tabs|TAB_LIST)\s*=\s*([^;]{0,2500});', _src):
        for _pm in re.finditer(r'\[\s*"([a-z0-9_]{2,20})"\s*,\s*"([^"]{2,40})"\s*\]', _tm.group(1)):
            if _pm.group(1) not in [x[0] for x in _tabs]: _tabs.append([_pm.group(1), _pm.group(2)])
    _bf = []   # buttons with an id: a tool link can switch each one off for the people who open it
    for _bm in re.finditer(r'<button\b([^>]*)>(.*?)</button>', _src):
        _im = re.search(r'\bid=\\?["\']([A-Za-z][\w-]{1,30})\\?["\']', _bm.group(1))
        if not _im or _im.group(1) in [x[0] for x in _bf]: continue
        _lb = re.sub(r'<[^>]+>', '', _bm.group(2))
        _lb = re.split(r'["\']\s*\+', _lb)[0]
        _lb = re.sub(r'\\[nt"\']|&[a-z]+;|\(\)$', ' ', _lb).replace('\\', '')
        _lb = re.sub(r'\s+', ' ', _lb).strip(' ·—-(')[:40].strip()
        if len(re.sub(r'[^A-Za-z0-9\u0900-\u097F\u4e00-\u9fff]', '', _lb)) < 2: continue
        _bf.append([_im.group(1), _lb])
    _cnt = {}
    for _f in _bf: _cnt[_f[1]] = _cnt.get(_f[1], 0) + 1
    _ol = [x[1] for x in _bf]
    for _k, _f in enumerate(_bf):   # same label twice (e.g. "⬇ Excel"): name the button just before it
        if _cnt[_f[1]] > 1:
            _pv = next((x for x in reversed(_ol[:_k]) if _cnt[x] == 1), '')
            _f[1] = _f[1] + (' — after “' + _pv + '”' if _pv else ' (' + _f[0] + ')')
    _c2 = {}
    for _f in _bf:   # still the same twice: number them
        _c2[_f[1]] = _c2.get(_f[1], 0) + 1
        if _c2[_f[1]] > 1: _f[1] = _f[1] + ' #' + str(_c2[_f[1]])
    _lc[_pg] = {'id': _id, 'icon': _ic, 'name': _nm, 'ho': '"admin"' in _rest, 'acts': _acts, 'tabs': _tabs if len(_tabs) > 1 else [], 'feats': _bf[:80]}
open('/home/claude/site-branch/netlify/lib/link-catalog.mjs', 'w').write('// generated by tools/pages/build.py — do not edit\n// page → { id, icon, name, ho (HO-only tool), acts (server actions the page uses) }\nexport const LINK_CATALOG = ' + json.dumps(_lc, ensure_ascii=False, indent=0) + ';\n')
print('link-catalog.mjs', len(_lc), 'tools')
# ---- vbmengine.js: VBM dashboard engine for the browser, from the server's copy (one source of truth) ----
_ve = open('/home/claude/site-branch/netlify/lib/vbm-engine.mjs').read()
_vn = re.findall(r'^export (?:const|function) (\w+)', _ve, re.M)
_ve = re.sub(r'^export ', '', _ve, flags=re.M)
open('/home/claude/site-branch/vbmengine.js', 'w').write('// generated by tools/pages/build.py from netlify/lib/vbm-engine.mjs — do not edit\n(function () {\n' + _ve + '\nwindow.VBME = { ' + ', '.join(n + ': ' + n for n in _vn) + ' };\n})();\n')
print('vbmengine.js', len(_ve), 'chars')
# ---- vbmvw.js + xlsxstream.js (VBM dashboard from raw vWork exports) and the offline single-file HTML dashboard ----
def _mod2win(src, glob):
    names = re.findall(r'^export (?:const|function|async function) (\w+)', src, re.M)
    body = re.sub(r'^import .*$', '', src, flags=re.M)
    body = re.sub(r'^export ', '', body, flags=re.M)
    return '// generated by tools/pages/build.py — do not edit\n(function () {\n' + body + '\nwindow.' + glob + ' = { ' + ', '.join(n + ': ' + n for n in names) + ' };\n})();\n'
_R = '/home/claude/site-branch/'
_vw = _mod2win(open(_R + 'netlify/lib/vbm-vw.mjs').read(), 'VBMVW'); open(_R + 'vbmvw.js', 'w').write(_vw)
_xs = _mod2win(open(_R + 'netlify/lib/xlsx-stream.mjs').read(), 'XLSXS'); open(_R + 'xlsxstream.js', 'w').write(_xs)
_h = open(_R + 'vbmmis.html').read()
_h = re.sub(r'<script src="(?:/)?(?:access|cust|lang|theme)\.js[^"]*"[^>]*></script>', '', _h)
_h = _h.replace('<script src="/vbmvw.js?v=1"></script>', '<script>window.VMIS_OFFLINE = true;</script><script>' + _vw.replace('</script', '<\\/script') + '</script>')
_h = _h.replace('<script src="/xlsxstream.js?v=1"></script>', '<script>' + _xs.replace('</script', '<\\/script') + '</script>')
import base64 as _b64
try:
    _h = _h.replace('src="brand-logo.png"', 'src="data:image/png;base64,' + _b64.b64encode(open(_R + 'brand-logo.png', 'rb').read()).decode() + '"')
except Exception: pass
_h = _h.replace('href="/vbm-vwork-templates.xlsx"', 'href="data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,' + _b64.b64encode(open(_R + 'vbm-vwork-templates.xlsx', 'rb').read()).decode() + '"')
open(_R + 'vbm-dashboard-offline.html', 'w').write(_h)
print('vbmvw.js', len(_vw), 'xlsxstream.js', len(_xs), 'offline html', len(_h))
# ---- vivo BI helper (browser extension for the web): the same portal / Outlook scripts the Admin app uses ----
import zipfile as _zf, shutil as _sh, os
_R = '/home/claude/site-branch/'
_ub = open(_R + 'tools/vivo_unblock.src.js').read().strip().rstrip(';')
open(_R + 'vivo_ubl.js', 'w').write('// generated by tools/pages/build.py from the Admin app\'s vivo_unblock.js — do not edit\nwindow.__biUblRun = function (c) { return (' + _ub + ')(c); };\n')
import json as _json
_hook = open(_R + 'tools/net_hook.src.js').read()
open(_R + 'vivo_ai.js', 'w').write(open(_R + 'tools/vivo_ai.src.js').read().replace('/*@@NETHOOK@@*/""', _json.dumps(_hook)))
open(_R + 'ext/vwork/net_hook.js', 'w').write(_hook)   # helper: runs inside the vWork page (world MAIN) to keep copies of report data   # ✨ vWork AI panel (BI app fetches it from here; the helper ships a copy)
for _f, _g in [('apilogic', 'APILOGIC'), ('logiccode', 'LOGICCODE'), ('apierr', 'APIERR'), ('apitest', 'APITEST')]:   # 🧪 test bench of the API Lab, 🧠 the API rule engine + code writer, ✨ the simple errors: the same file on the screens and on the server
    open(_R + 'netlify/lib/' + _f + '.mjs', 'w').write('// generated by tools/pages/build.py from /' + _f + '.js — do not edit\n' + ('import "./apilogic.mjs";\n' if _f == 'logiccode' else '') + open(_R + _f + '.js', encoding='utf-8').read() + 'export const ' + _g + ' = globalThis.' + _g + ';\n')
_lx = open(_R + 'tools/robots/logx.js').read().rstrip()
_nt = re.search(r'  var BIN = \{[\s\S]*?(?=\n  var RSN = )', open(_R + 'tools/pages/inc/lgcore.js', encoding='utf-8').read())   # 📜 the same rules on the server (🛟 War Room): status + exact error text, and BI's note beside it
if not _nt: raise SystemExit('lgcore.js: BIN … lgNote not found — netlify/lib/logx.mjs needs it')
open(_R + 'netlify/lib/logx.mjs', 'w', encoding='utf-8').write('// generated by tools/pages/build.py from tools/robots/logx.js and tools/pages/inc/lgcore.js — do not edit\n' + _lx + '\n' + _nt.group(0).rstrip() + '\nexport { LOGX, BIN, KNOWN, lgNote };\n')
for _f in ['vivo_elog.js', 'vivo_ilog.js']:   # the shared API-log code (exact error text, 10 lakh rows packed) inside both readers
    _t = open(_R + _f).read()
    if '/*@@LOGX*/' in _t: _t = re.sub(r'/\*@@LOGX\*/[\s\S]*?/\*@@LOGXEND\*/', lambda m: '/*@@LOGX*/\n' + _lx + '\n  /*@@LOGXEND*/', _t, count=1); open(_R + _f, 'w').write(_t)
    if '/*@@REG*/' in _t: _t = re.sub(r'/\*@@REG\*/[\s\S]*?/\*@@REGEND\*/', lambda m: '/*@@REG*/\n' + open(_R + 'tools/robots/pk.js', encoding='utf-8').read().rstrip('\n') + '\n' + open(_R + 'tools/robots/reg.js', encoding='utf-8').read().rstrip('\n') + '\n  /*@@REGEND*/', _t, count=1); open(_R + _f, 'w').write(_t)   # 🗂 the report “Registeration Imeis” of the IMEI Query System
def _invwork():   # 📦 the worker of the big reports gets the packing of rows (tools/robots/pk.js: exported files become reports there) and the summary of the EMI validation reader (vivo_evd.js)
    t = open(_R + 'invwork.js', encoding='utf-8').read(); e = open(_R + 'vivo_evd.js', encoding='utf-8').read(); a = e.index('  var SDIM = ['); b = e.index('  // 📦 job.pack:', a); q = e[a:b].rstrip()
    for m in ('/*@@PK*/', '/*@@EVSUM*/'):
        if t.count(m) != 1: raise SystemExit('invwork.js: ' + m + ' not found')
    t = re.sub(r'/\*@@PK\*/[\s\S]*?/\*@@PKEND\*/', lambda m: '/*@@PK*/\n' + open(_R + 'tools/robots/pk.js', encoding='utf-8').read().rstrip('\n') + '\n  /*@@PKEND*/', t, count=1)
    t = re.sub(r'/\*@@EVSUM\*/[\s\S]*?/\*@@EVSUMEND\*/', lambda m: '/*@@EVSUM*/\n  function EVS(SMAX) {\n' + q + '\n  return { neu: sumNew, add: sumAdd, cols: sumCols, out: sumOut, map: function (G, to) { ["amt", "sub", "st", "ag", "im", "stat", "lt", "pr", "ag2"].forEach(function (k) { if (G[k] >= 0) G[k] = to[G[k]]; }); G.D.forEach(function (d) { d.i = to[d.i]; }); } };\n  }\n  /*@@EVSUMEND*/', t, count=1)
    open(_R + 'invwork.js', 'w', encoding='utf-8').write(t)
_invwork()
_ims = open(_R + 'tools/robots/ims.js', encoding='utf-8').read()   # 🔎 IMEI search engine + 🚚 transfer orders → inside the EMI validation reader (it has the saved vWork login)
for _k, _v in (('/*@@IMSLIB@@*/', open(_R + 'tools/pages/inc/imslib.js', encoding='utf-8').read().rstrip() + '\n' + open(_R + 'tools/pages/inc/imtlib.js', encoding='utf-8').read().rstrip()), ('/*@@IMT@@*/', open(_R + 'tools/robots/imt.js', encoding='utf-8').read().rstrip() + '\n  // ---------- the site\'s own Excel reader (netlify/lib/xlsx-stream.mjs)\n' + _xs.split('\n', 1)[1].replace('window.XLSXS = ', 'W.__biXL = ').rstrip())):
    if _ims.count(_k) != 1: raise SystemExit('ims.js: ' + _k + ' not found')
    _ims = _ims.replace(_k, _v)
_nc = lambda x: re.sub(r'(?m)(?<=[;})\],{])   //(?!\w+\.)[^\n]*$', '', re.sub(r'(?m)^[ \t]*//.*\n', '', x))   # the parts put into vivo_evd.js go in without their comments: the app takes at most 400,000 bytes
_t = open(_R + 'vivo_evd.js', encoding='utf-8').read()
if _t.count('/*@@SEL*/') != 1: raise SystemExit('vivo_evd.js: /*@@SEL*/ … /*@@SELEND*/ not found')
_sel = open(_R + 'tools/robots/sel.js', encoding='utf-8').read().replace('  /*@@MDLIB@@*/', open(_R + 'tools/pages/inc/mdlib.js', encoding='utf-8').read().rstrip()); _t = re.sub(r'/\*@@SEL\*/[\s\S]*?/\*@@SELEND\*/', lambda m: '/*@@SEL*/\n' + _nc(_sel).rstrip() + '\n  /*@@SELEND*/', _t, count=1)   # ☑ lists of the filters: open, search, tick
if _t.count('/*@@HEADS*/') != 1: raise SystemExit('vivo_evd.js: /*@@HEADS*/ … /*@@HEADSEND*/ not found')
_hd = open(_R + 'tools/pages/inc/inv-heads.js', encoding='utf-8').read(); _hd = _hd[:_hd.index('  // the same with IC')]; _hd = re.sub(r'(?m)^  var IHEADS = .*$', '  var IHEADS = [];', _hd, count=1); _hd = _nc(_hd)   # 🏷 which field stands under which heading (only the EMI report's headings are needed here)
_t = re.sub(r'/\*@@HEADS\*/[\s\S]*?/\*@@HEADSEND\*/', lambda m: '/*@@HEADS*/\n' + _hd.rstrip() + '\n  /*@@HEADSEND*/', _t, count=1)
if _t.count('/*@@IMS*/') != 1: raise SystemExit('vivo_evd.js: /*@@IMS*/ … /*@@IMSEND*/ not found')
_t = re.sub(r'/\*@@IMS\*/[\s\S]*?/\*@@IMSEND\*/', lambda m: '/*@@IMS*/\n' + _nc(_ims).rstrip() + '\n  /*@@IMSEND*/', _t, count=1); open(_R + 'vivo_evd.js', 'w', encoding='utf-8').write(_t)
if len(_t.encode('utf-8')) > 398000: raise SystemExit('vivo_evd.js is too big for the app: ' + str(len(_t.encode('utf-8'))))
for _f in ['vivo_ai.js', 'vivo_vw.js', 'vivo_bot.js', 'vivo_imq.js', 'vivo_mail.js', 'vivo_perm.js', 'vivo_ubl.js', 'vivo_ilog.js', 'vivo_elog.js', 'vivo_evd.js', 'vivo_mcfg.js', 'pc_capture.js']:
    _sh.copyfile(_R + _f, _R + 'ext/vwork/' + _f)
for _zn in ['vivo-bi-helper.zip', 'vivo-bi-vwork-helper.zip']:
    with _zf.ZipFile(_R + _zn, 'w', _zf.ZIP_DEFLATED) as _z:
        for _f in sorted(os.listdir(_R + 'ext/vwork')):
            _z.write(_R + 'ext/vwork/' + _f, 'vivo-bi-helper/' + _f)
print('vivo-bi-helper.zip', os.path.getsize(_R + 'vivo-bi-helper.zip'))
# ---- every page loads the same access.js version ----
import glob as _gl
for _h in _gl.glob(_R + '*.html'):
    _t = open(_h).read(); _n = re.sub(r'access\.js\?v=\d+', 'access.js?v=6', _t)
    if _n != _t: open(_h, 'w').write(_n)
# ---- mb-gloss.js: the 🀄 Mandarin Bridge dictionary for the browser and the ✨ vWork panel, from the server's copy (one source of truth) ----
_mg = open('/home/claude/site-branch/netlify/lib/mb-gloss.mjs').read()
_mn = re.findall(r'^export (?:const|function) (\w+)', _mg, re.M)
_mg = re.sub(r'^export ', '', _mg, flags=re.M)
open('/home/claude/site-branch/mb-gloss.js', 'w').write('// generated by tools/pages/build.py from netlify/lib/mb-gloss.mjs — do not edit\n(function () {\n' + _mg + '\nwindow.MBG = { ' + ', '.join(n + ': ' + n for n in _mn) + ' };\n})();\n')
print('mb-gloss.js', len(_mg), 'chars')
