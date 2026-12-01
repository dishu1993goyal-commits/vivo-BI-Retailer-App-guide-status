# Drop fullCalcOnLoad so phone viewers show the cached (recalculated) values instead of recalculating.
import sys, zipfile, shutil, os
for f in sys.argv[1:]:
    t = f + '.tmp'
    with zipfile.ZipFile(f) as zi, zipfile.ZipFile(t, 'w', zipfile.ZIP_DEFLATED) as zo:
        for it in zi.infolist():
            d = zi.read(it.filename)
            if it.filename == 'xl/workbook.xml': d = d.replace(b' fullCalcOnLoad="1"', b'')
            zo.writestr(it, d)
    shutil.move(t, f); print('ok', f)
