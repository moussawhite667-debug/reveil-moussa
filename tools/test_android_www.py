"""Vérifie que la page de l'APK vit vraiment en file:// (aucun module bloqué).

  python3 tools/test_android_www.py
"""
import subprocess, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGE = ROOT / 'android' / 'app' / 'src' / 'main' / 'assets' / 'www' / 'index.html'

if not PAGE.exists():
    print('!! index.html absent : lance tools/build_android_www.py'); sys.exit(1)

page = PAGE.read_text(encoding='utf-8')
fails = []
if 'type="module"' in page:
    fails.append('la page contient un module (bloqué en file://)')
if 'window.MOUSSA' not in page and 'MOUSSA' not in page:
    fails.append('le JS ne semble pas embarqué')
if '<link rel="stylesheet"' in page:
    fails.append('CSS non inliné')

print(f'page      : {len(page)/1024:.0f} Ko')
print(f'modules   : {page.count(chr(60) + "script type=" + chr(34) + "module")}')
for f in fails:
    print('  ✗', f)
print('OK : page autonome.' if not fails else 'ÉCHEC')
sys.exit(0 if not fails else 1)
