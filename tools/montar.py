#!/usr/bin/env python3
"""Monta la app: junta los archivos de src/ en app.js e index.html y pone la versión en los tres sitios.
Uso: python3 tools/montar.py 119   (sin número, conserva la versión)
Antes revisa el catálogo (tools/revisar.py): con errores no monta nada.
No toques app.js ni index.html a mano: se cambian los archivos de src/ y se vuelve a montar."""
import glob, os, re, sys
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.dont_write_bytecode = True; sys.path.insert(0, 'tools')
import revisar
if not revisar.main(): sys.exit('NO se ha montado: arregla antes los errores del catálogo')
lee = lambda f: open(f, encoding='utf-8').read()
js = ''.join(lee(f) for f in sorted(glob.glob('src/[0-9][0-9]-*.js')))
html = lee('src/pagina.html').replace('/*ESTILOS*/', lee('src/estilos.css'), 1)
sw = lee('sw.js')
v = sys.argv[1].lstrip('v') if len(sys.argv) > 1 else re.search(r"vinos-v(\d+)'", sw)[1]
def pon(t, patron):
    t, n = re.subn(patron, lambda m: m[1] + v + m[2], t); assert n == 1, patron; return t
js = pon(js, r"(const APPV = 'v)\d+(')"); html = pon(html, r'(name="app-version" content="v)\d+(")'); sw = pon(sw, r"(const V = 'vinos-v)\d+(')")
for f, t in (('app.js', js), ('index.html', html), ('sw.js', sw)): open(f, 'w', encoding='utf-8').write(t)
print('montada la v' + v)
