"""Construit dist/reveil-moussa.html : une seule page autonome.

- CSS inliné
- JS bundlé (esbuild) inliné
- sons convertis en data URI (base64)
- icônes en data URI pour le favicon
Le service worker n'est pas inclus : il nécessite un serveur (http/https).
La page reste 100 % fonctionnelle en local, sans réseau.
"""
import base64, os, re, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
DIST = ROOT / 'livraison'
DIST.mkdir(exist_ok=True)

html = (ROOT / 'index.html').read_text(encoding='utf-8')
css = (ROOT / 'css' / 'styles.css').read_text(encoding='utf-8')
bundle = (DIST / 'bundle.js').read_text(encoding='utf-8')


def data_uri(path, mime):
    b = (ROOT / path).read_bytes()
    return f'data:{mime};base64,' + base64.b64encode(b).decode()


# --- sons en base64 ---
audio_map = {
    'soft': data_uri('audio/alarm-soft.wav', 'audio/wav'),
    'hard': data_uri('audio/alarm-hard.wav', 'audio/wav'),
    'gong': data_uri('audio/gong.wav', 'audio/wav'),
    'tick': data_uri('audio/tick.wav', 'audio/wav'),
}

audio_js = 'window.__AUDIO__=' + repr(audio_map).replace("'", '"') + ';'

# --- icône favicon en data URI ---
icon_uri = data_uri('icons/icon-192.png', 'image/png')

# --- on remplace la feuille de style externe ---
html = html.replace(
    '<link rel="stylesheet" href="./css/styles.css">',
    '<style>\n' + css + '\n</style>'
)
html = html.replace('<link rel="icon" type="image/png" sizes="192x192" href="./icons/icon-192.png">',
                    f'<link rel="icon" type="image/png" href="{icon_uri}">')
html = html.replace('<link rel="icon" type="image/png" sizes="32x32" href="./icons/favicon.png">',
                    f'<link rel="icon" type="image/png" href="{icon_uri}">')
html = html.replace('<link rel="apple-touch-icon" href="./icons/apple-touch-icon.png">',
                    f'<link rel="apple-touch-icon" href="{icon_uri}">')

# --- on remplace le module par le bundle + les sons ---
html = html.replace(
    '<script type="module" src="./js/app.js"></script>',
    '<script>\n' + audio_js + '\n</script>\n<script>\n' + bundle + '\n</script>'
)

# --- le manifeste et le service worker n'ont pas de sens en file:// ---
html = re.sub(r'<link rel="manifest"[^>]*>', '<!-- manifeste : voir la version dist/www/ -->', html)

# --- on retire les balises splash iOS (fichiers externes) ---
html = re.sub(r'<link rel="apple-touch-startup-image"[^>]*>\n?', '', html)

# le logo de l'onboarding doit être embarqué
html = html.replace('src="./icons/icon-192.png"', f'src="{icon_uri}"')

out = DIST / 'reveil-moussa.html'
out.write_text(html, encoding='utf-8')
print(f'   {out.name} : {out.stat().st_size / 1024:.0f} KB')
