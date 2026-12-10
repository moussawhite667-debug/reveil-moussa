"""Génère deploy/ascii/ : la version publiée, 100 % ASCII (aucun caractère
non-ASCII dans le JSON envoyé à l'API), l'app étant embarquée en gzip+base64.

index.html = page d'amorçage minimaliste qui gonfle l'app et la monte.
On garde tout en ASCII : les accents de l'habillage sont en entités HTML,
le service worker est échappé en \\uXXXX, le manifeste est en JSON échappé.
"""
import gzip, base64, json, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'deploy' / 'ascii'
OUT.mkdir(parents=True, exist_ok=True)

payload = base64.b64encode(gzip.compress((ROOT / 'deploy' / 'index.html').read_bytes(), 9)).decode()

TPL = '''<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no">
<title>R&eacute;veil Moussa</title>
<meta name="theme-color" content="#0a0a0f">
<meta name="description" content="L'alarme qui refuse de se couper tant que tu n'as pas relev&eacute; ses d&eacute;fis.">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" type="image/svg+xml" href="icon.svg">
<link rel="apple-touch-icon" href="icon.svg">
<style>
  html,body{margin:0;height:100%;background:#0a0a0f;color:#f3f5fb;
    font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif}
  .boot{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;text-align:center;padding:24px}
  .boot img{width:88px;height:88px;border-radius:22px;box-shadow:0 14px 34px rgba(255,46,84,.4)}
  .boot p{margin:0;font-size:14px;color:#8f98b0;max-width:320px;line-height:1.5}
  .boot .bar{width:180px;height:4px;border-radius:99px;background:#242736;overflow:hidden}
  .boot .bar i{display:block;height:100%;width:40%;border-radius:99px;
    background:linear-gradient(90deg,#ff2e54,#ff8a3d);animation:sl 1.1s ease-in-out infinite}
  @keyframes sl{0%{transform:translateX(-100%)}100%{transform:translateX(350%)}}
  .boot .err{color:#ffb0bd;font-size:13px;display:none}
</style>
</head>
<body>
<div class="boot">
  <img src="icon.svg" alt="">
  <div class="bar"><i></i></div>
  <p>R&eacute;veil Moussa se pr&eacute;pare.</p>
  <p class="err" id="boot-err"></p>
</div>
<script>window.__DATA__="%%DATA%%";</script>
<script>
(function () {
  var b64 = window.__DATA__;
  function b64ToBytes(s) {
    var bin = atob(s), n = bin.length, out = new Uint8Array(n);
    for (var i = 0; i < n; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function fail(msg) {
    var e = document.getElementById('boot-err');
    e.style.display = 'block';
    e.textContent = msg;
  }
  function mount(html) { document.open(); document.write(html); document.close(); }
  function viaPako(bytes, cb) {
    if (window.pako) return cb(window.pako.inflate(bytes, { to: 'string' }));
    var s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/pako@2.1.0/dist/pako_inflate.min.js';
    s.onload = function () {
      try { cb(window.pako.inflate(bytes, { to: 'string' })); }
      catch (e) { fail('Decompression impossible.'); }
    };
    s.onerror = function () { fail('Connexion necessaire au premier chargement. Reessaie dans un instant.'); };
    document.head.appendChild(s);
  }
  try {
    var bytes = b64ToBytes(b64);
    if (typeof DecompressionStream === 'function') {
      var ds = new DecompressionStream('gzip');
      var stream = new Blob([bytes]).stream().pipeThrough(ds);
      new Response(stream).text().then(mount).catch(function () { viaPako(bytes, mount); });
    } else {
      viaPako(bytes, mount);
    }
  } catch (e) {
    fail('Impossible de demarrer : ' + e.message);
  }
})();
</script>
</body>
</html>
'''

(OUT / 'index.html').write_text(TPL.replace('%%DATA%%', payload), encoding='ascii')
(OUT / 'icon.svg').write_text((ROOT / 'deploy' / 'icon.svg').read_text(), encoding='ascii')
(OUT / 'robots.txt').write_text('User-agent: *\nAllow: /\n', encoding='ascii')
(OUT / '_headers').write_text(
    '/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n'
    '  Permissions-Policy: microphone=(self), vibrate=(self)\n\n'
    '/sw.js\n  Cache-Control: public, max-age=0, must-revalidate\n\n'
    '/manifest.webmanifest\n  Content-Type: application/manifest+json\n', encoding='ascii')

manifest = {
    "id": "/?app=reveil-moussa",
    "name": "Réveil Moussa — L'alarme qui ne te lâche pas",
    "short_name": "Réveil Moussa",
    "description": "Une alarme qui refuse de se couper tant que tu n'as pas relevé ses défis : calculs, questions, mémoire, tâches du matin.",
    "lang": "fr",
    "start_url": "./index.html?src=pwa",
    "scope": "./",
    "display": "standalone",
    "display_override": ["standalone", "fullscreen", "minimal-ui"],
    "orientation": "portrait",
    "background_color": "#0a0a0f",
    "theme_color": "#0a0a0f",
    "categories": ["productivity", "lifestyle", "health"],
    "icons": [
        {"src": "icon.svg", "sizes": "any", "type": "image/svg+xml", "purpose": "any"},
        {"src": "icon.svg", "sizes": "any", "type": "image/svg+xml", "purpose": "maskable"},
    ],
    "shortcuts": [
        {"name": "Nouveau réveil", "short_name": "Nouveau", "url": "./index.html?screen=new"},
        {"name": "Tester l'alarme", "short_name": "Test", "url": "./index.html?screen=test"},
    ],
}
(OUT / 'manifest.webmanifest').write_text(json.dumps(manifest, ensure_ascii=True, indent=2), encoding='ascii')

sw = (ROOT / 'deploy' / 'sw.js').read_text()
sw_ascii = ''.join(c if ord(c) < 128 else '\\u%04x' % ord(c) for c in sw)
(OUT / 'sw.js').write_text(sw_ascii, encoding='ascii')

cfg = {
    "version": 2,
    "headers": [
        {"source": "/(.*)", "headers": [
            {"key": "X-Content-Type-Options", "value": "nosniff"},
            {"key": "Referrer-Policy", "value": "no-referrer"},
            {"key": "Permissions-Policy", "value": "microphone=(self), vibrate=(self)"}]},
        {"source": "/sw.js", "headers": [
            {"key": "Cache-Control", "value": "public, max-age=0, must-revalidate"},
            {"key": "Service-Worker-Allowed", "value": "/"}]},
        {"source": "/manifest.webmanifest", "headers": [
            {"key": "Content-Type", "value": "application/manifest+json"}]},
    ],
}
(OUT / 'vercel.json').write_text(json.dumps(cfg, indent=2), encoding='ascii')

# clips de la voix enregistrée (binaires : copiés tels quels, hors JSON)
import shutil
vsrc = ROOT / 'deploy' / 'voice'
if vsrc.exists():
    shutil.copytree(vsrc, OUT / 'voice', dirs_exist_ok=True)
    # la politique de confidentialité : on force les entités HTML pour que le
    # fichier reste 100 % ASCII, comme tout le reste de ce build
    pol = ROOT / 'deploy' / 'confidentialite.html'
    if pol.exists():
        txt = pol.read_text(encoding='utf-8')
        txt = txt.encode('ascii', 'xmlcharrefreplace').decode('ascii')
        (OUT / 'confidentialite.html').write_text(txt, encoding='ascii')

    man = OUT / 'voice' / 'manifest.json'
    if man.exists():   # JSON échappé en \uXXXX, donc 100 % ASCII
        man.write_text(json.dumps(json.loads(man.read_text(encoding='utf-8')),
                                  ensure_ascii=True, indent=1), encoding='ascii')

files = [{"file": p.name, "data": p.read_text(encoding='ascii')}
         for p in sorted(OUT.iterdir()) if p.is_file()]
(ROOT / 'deploy' / 'ascii_files.json').write_text(json.dumps(files, ensure_ascii=True))

for f in files:
    print(f"{f['file']:22s} {len(f['data']):7d} octets  non-ASCII: {sum(1 for c in f['data'] if ord(c) > 127)}")
print('total envoyé :', sum(len(f['data']) for f in files), 'octets')
