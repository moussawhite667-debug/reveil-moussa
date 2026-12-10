"""Construit la page embarquée dans l'APK : un seul fichier, zéro module.

Pourquoi ce script existe
-------------------------
Un WebView qui ouvre une page en `file://` remet l'origine à « null ». Chrome
refuse alors les modules JavaScript (`<script type="module">`) : aucune ligne
ne s'exécute, la page reste une vitrine où rien ne répond. C'était le défaut
de l'APK jusqu'à la version 1.3.0.

La page Android est donc construite autrement : esbuild rassemble tout le JS
en un script classique, le CSS est inliné, et la page complète est chargée
dans le WebView avec `loadDataWithBaseURL` (voir AssetPage.java). Il ne reste
aucun fichier à aller chercher : rien ne peut être bloqué.

  python3 tools/build_android_www.py
"""
import pathlib, re, shutil, subprocess, sys
import md2html

ROOT = pathlib.Path(__file__).resolve().parent.parent
ANDROID = ROOT / 'android' / 'app' / 'src' / 'main'
ASSETS = ANDROID / 'assets' / 'www'
RAW = ANDROID / 'res' / 'raw'
ESBUILD = ROOT / 'node_modules' / '.bin' / 'esbuild'


def need_esbuild():
    if ESBUILD.exists():
        return
    print('esbuild absent — installation…')
    subprocess.run(['npm', 'i', '-D', 'esbuild@0.23.1', '--silent'], cwd=ROOT, check=False)


def main():
    # la page de confidentialité est regénérée depuis sa source markdown
    try:
        sys.path.insert(0, str(ROOT / 'tools'))
        import md2html as _md
        _md.build()
    except Exception as _e:
        print('avertissement : page de confidentialité non regénérée', _e)

    need_esbuild()
    if not ESBUILD.exists():
        print('!! esbuild introuvable. Lance : npm i -D esbuild')
        return 1

    # ---------- 1. JS en un seul script classique ----------
    out_js = ROOT / 'build' / 'android-app.js'
    out_js.parent.mkdir(exist_ok=True)
    subprocess.run([
        str(ESBUILD), 'js/app.js', '--bundle', '--format=iife',
        '--target=es2019', '--minify', f'--outfile={out_js}', '--log-level=error'
    ], cwd=ROOT, check=True)
    js = out_js.read_text(encoding='utf-8')

    # ---------- 2. CSS minifié ----------
    out_css = ROOT / 'build' / 'android-styles.css'
    subprocess.run([
        str(ESBUILD), 'css/styles.css', '--minify', f'--outfile={out_css}',
        '--log-level=error'
    ], cwd=ROOT, check=True)
    css = out_css.read_text(encoding='utf-8')

    # ---------- 3. la page : tout dedans ----------
    html = (ROOT / 'index.html').read_text(encoding='utf-8')
    html = re.sub(r'<link rel="stylesheet"[^>]*>', '', html)
    html = re.sub(r'<script type="module"[^>]*></script>', '', html)
    html = re.sub(r'<link rel="manifest"[^>]*>', '', html)      # inutile dans l'APK
    html = re.sub(r'<link rel="apple-touch[^>]*>\n?', '', html)
    html = re.sub(r'<link rel="icon"[^>]*>\n?', '', html)
    # les icônes PNG ne sont plus nécessaires : on retire les <img> qui pointent dessus
    html = re.sub(r'<img[^>]*icons/[^>]*>', '', html)
    html = html.replace('<span id="ver">v1.0</span>', "<span id=\"ver\">v1.3.0</span>")

    # dans l'APK, une nouvelle fenêtre n'existe pas : le lien de confidentialité
    # doit s'ouvrir dans la même vue
    html = html.replace('href="confidentialite.html" target="_blank" rel="noopener"',
                        'href="confidentialite.html"')

    # une origine virtuelle : les chemins relatifs (clips de voix, sons)
    # pointent alors vers https://app.moussa.local/ au lieu de file:///
    base = '<base href="https://app.moussa.local/index.html">\n'

    inject = (base + '<style>' + css + '</style>\n'
              '<script>' + js + '</script>\n')
    html = html.replace('</body>', inject + '</body>')

    # ---------- 4. assets minimalistes ----------
    if ASSETS.exists():
        shutil.rmtree(ASSETS)
    ASSETS.mkdir(parents=True)

    # la page autonome
    (ASSETS / 'index.html').write_text(html, encoding='utf-8')

    # la politique de confidentialité, embarquée elle aussi
    import shutil as _sh
    _pol = ROOT / 'confidentialite.html'
    if _pol.exists():
        _sh.copy2(_pol, ASSETS / 'confidentialite.html')

    # les sons et la voix restent des fichiers : ils se chargent par fetch/audio,
    # ce qui fonctionne sans module et sans CORS.
    for d in ('audio', 'voice'):
        src = ROOT / d
        if src.exists():
            shutil.copytree(src, ASSETS / d)

    # ---------- 4bis. scellés d'intégrité ----------
    try:
        sys.path.insert(0, str(ROOT / 'tools'))
        import build_seals as _seals
        _seals.main()
    except Exception as _e:
        print('avertissement : scellés non régénérés', _e)

    # ---------- 5. sons natifs ----------
    RAW.mkdir(parents=True, exist_ok=True)
    for name, out in [('alarm-soft.wav', 'alarm_soft.wav'),
                      ('alarm-hard.wav', 'alarm_hard.wav'),
                      ('gong.wav', 'gong.wav'),
                      ('alarm-bell.wav', 'alarm_bell.wav'),
                      ('alarm-beeps.wav', 'alarm_beeps.wav'),
                      ('alarm-rise.wav', 'alarm_rise.wav'),
                      ('alarm-siren.wav', 'alarm_siren.wav'),
                      ('alarm-drum.wav', 'alarm_drum.wav')]:
        src = ROOT / 'audio' / name
        if src.exists():
            shutil.copy2(src, RAW / out)

    # ---------- 6. contrôle : plus aucune référence externe bloquante ----------
    page = (ASSETS / 'index.html').read_text(encoding='utf-8')
    bad = re.findall(r'<script[^>]*type="module"', page)
    print(f'index.html autonome : {len(page)/1024:.0f} Ko')
    print(f'  modules restants   : {len(bad)} (doit être 0)')
    print(f'  scripts classiques : {page.count("<script") - page.count("application/ld+json")}')
    print(f'  clips de voix      : {len(list((ASSETS / "voice" / "clips").glob("*.mp3"))) if (ASSETS / "voice").exists() else 0}')
    if bad:
        print('!! des modules subsistent : la page serait inerte en file://')
        return 1
    print('→ APK prêt : la page ne dépend d\'aucun chargement externe.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
