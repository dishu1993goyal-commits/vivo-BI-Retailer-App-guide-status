#!/bin/sh
# makes vivo_inv.js: the reading engine and inv.js with the proven helpers of vivo_evd.js.   AC = a folder with "npm i acorn terser"
set -e; cd "$(dirname "$0")/../.."; AC="${AC:-/home/claude/tk}"; T=$(mktemp)
python3 - "$T" <<'P'
import sys
a=open('tools/robots/inv.js',encoding='utf-8').read(); e=open('tools/robots/inv-engine.js',encoding='utf-8').read().rstrip(); h=open('tools/pages/inc/inv-heads.js',encoding='utf-8').read().rstrip()
assert a.count('/*@@ENGINE@@*/')==1 and a.count('/*@@HEADS@@*/')==1; open(sys.argv[1],'w',encoding='utf-8').write(a.replace('/*@@ENGINE@@*/',e).replace('/*@@HEADS@@*/',h))
P
node tools/robots/pick.mjs "$AC" vivo_evd.js "$T" vivo_inv.js tools/robots/inv-head.txt; rm -f "$T"; node --check vivo_inv.js; [ -d ext/vwork ] && cp vivo_inv.js ext/vwork/vivo_inv.js; echo made
