"""Écrit assets/www/scelle.json : le SHA-256 de chaque fichier embarqué.

L'application vérifie ces empreintes au démarrage (Integrity.java). Si la page
embarquée a été modifiée après la compilation, elle le voit.

  python3 tools/build_seals.py
"""
import hashlib, json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
WWW = ROOT / 'android' / 'app' / 'src' / 'main' / 'assets' / 'www'
OUT = WWW / 'scelle.json'

# on scelle ce qui est du code et de la configuration ; pas les clips audio
# (trop nombreux et sans effet sur la logique) ni le fichier de scellés lui-même
SKIP_EXT = {'.mp3', '.wav', '.ogg', '.png', '.jpg', '.json'}
KEEP = {'index.html', 'confidentialite.html'}

def main():
    if not WWW.exists():
        print('!! assets/www absent : lance build_android_www.py d’abord')
        return 1
    files = {}
    for p in sorted(WWW.rglob('*')):
        if not p.is_file() or p.name == OUT.name:
            continue
        # JSON et images : on scelle ceux qui changent la logique (manifeste de
        # voix), pas les clips ni le reste du bruit
        if p.suffix.lower() in SKIP_EXT and p.name not in KEEP and p.name != 'manifest.json':
            continue
        rel = p.relative_to(WWW).as_posix()
        files[rel] = hashlib.sha256(p.read_bytes()).hexdigest().upper()
    OUT.write_text(json.dumps({'files': files}, indent=1), encoding='utf-8')
    print(f'scelle.json : {len(files)} fichiers scellés')
    for k, v in files.items():
        print(f'  {k:22s} {v[:16]}…')
    return 0

if __name__ == '__main__':
    sys.exit(main())
