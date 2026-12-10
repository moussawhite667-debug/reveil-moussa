"""Construit deploy/ : une version web compacte (texte uniquement)
optimisée pour un déploiement sans fichiers binaires.

- CSS minifié inline dans index.html
- JS bundlé + minifié inline
- icône en SVG (data URI + fichier icon.svg)
- audio : synthèse WebAudio (window.__NO_SAMPLES__ = true), donc zéro fichier .wav
- manifeste + service worker séparés (petits)
"""
import base64, pathlib, re, subprocess, shutil

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'deploy'
if OUT.exists():
    shutil.rmtree(OUT)
OUT.mkdir()

ESBUILD = ROOT / 'node_modules' / '.bin' / 'esbuild'

# ---------- 1. JS minifié ----------
subprocess.run([
    str(ESBUILD), 'js/app.js', '--bundle', '--format=iife',
    '--target=es2019', '--minify', f'--outfile={OUT}/app.js',
    '--log-level=error'
], check=True, cwd=ROOT)
js = (OUT / 'app.js').read_text(encoding='utf-8')
(OUT / 'app.js').unlink()

# ---------- 2. CSS minifié ----------
subprocess.run([
    str(ESBUILD), 'css/styles.css', '--minify', f'--outfile={OUT}/styles.css',
    '--log-level=error'
], check=True, cwd=ROOT)
css = (OUT / 'styles.css').read_text(encoding='utf-8')
(OUT / 'styles.css').unlink()

# ---------- 3. icône SVG ----------
ICON_SVG = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<rect width="512" height="512" rx="112" fill="#0b0a0f"/>
<circle cx="256" cy="266" r="132" fill="none" stroke="#ff2e54" stroke-width="26"/>
<circle cx="256" cy="266" r="104" fill="#1a1420"/>
<circle cx="196" cy="150" r="30" fill="#8c0c22" stroke="#ff2e54" stroke-width="10"/>
<circle cx="316" cy="150" r="30" fill="#8c0c22" stroke="#ff2e54" stroke-width="10"/>
<path d="M256 266 L256 190" stroke="#fff" stroke-width="22" stroke-linecap="round"/>
<path d="M256 266 L318 302" stroke="#fff" stroke-width="18" stroke-linecap="round"/>
<circle cx="256" cy="266" r="14" fill="#ff8a3d"/>
<path d="M206 386 L186 424" stroke="#e6e6f0" stroke-width="16" stroke-linecap="round"/>
<path d="M306 386 L326 424" stroke="#e6e6f0" stroke-width="16" stroke-linecap="round"/>
</svg>'''
(OUT / 'icon.svg').write_text(ICON_SVG, encoding='utf-8')
icon_uri = 'data:image/svg+xml;base64,' + base64.b64encode(ICON_SVG.encode()).decode()

# ---------- 4. index.html ----------
html = (ROOT / 'index.html').read_text(encoding='utf-8')
html = re.sub(r'<link rel="stylesheet"[^>]*>', '', html)
html = re.sub(r'<script type="module"[^>]*></script>', '', html)
html = re.sub(r'<link rel="apple-touch-startup-image"[^>]*>\n?', '', html)
html = html.replace('<link rel="apple-touch-icon" href="./icons/apple-touch-icon.png">',
                    f'<link rel="apple-touch-icon" href="{icon_uri}">')
html = html.replace('<link rel="apple-touch-icon" sizes="152x152" href="./icons/icon-152.png">', '')
html = html.replace('<link rel="apple-touch-icon" sizes="180x180" href="./icons/apple-touch-icon.png">', '')
html = html.replace('<link rel="icon" type="image/png" sizes="32x32" href="./icons/favicon.png">',
                    '<link rel="icon" type="image/svg+xml" href="icon.svg">')
html = html.replace('<link rel="icon" type="image/png" sizes="192x192" href="./icons/icon-192.png">', '')
html = html.replace('src="./icons/icon-192.png"', 'src="icon.svg"')
html = html.replace('<link rel="manifest" href="./manifest.webmanifest">',
                    '<link rel="manifest" href="manifest.webmanifest">')

inject = (
    '<script>window.__NO_SAMPLES__=true;</script>\n'
    '<style>' + css + '</style>\n'
    '<script>' + js + '</script>\n'
)
html = html.replace('</body>', inject + '</body>')
(OUT / 'index.html').write_text(html, encoding='utf-8')

# ---------- 5. manifeste ----------
manifest = '''{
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
    { "src": "icon.svg", "sizes": "any", "type": "image/svg+xml", "purpose": "any" },
    { "src": "icon.svg", "sizes": "any", "type": "image/svg+xml", "purpose": "maskable" }
  ],
  "shortcuts": [
    { "name": "Nouveau réveil", "short_name": "Nouveau", "url": "./index.html?screen=new" },
    { "name": "Tester l'alarme", "short_name": "Test", "url": "./index.html?screen=test" }
  ]
}
'''
(OUT / 'manifest.webmanifest').write_text(manifest, encoding='utf-8')

# ---------- 6. service worker (sans fichiers audio) ----------
sw = '''const V = 'moussa-v1.16.1';
const CORE = V + '-core';
const PRECACHE = ['./', './index.html', './manifest.webmanifest', './icon.svg'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CORE);
    await Promise.all(PRECACHE.map(async u => { try { await c.add(new Request(u, {cache:'reload'})); } catch (x) {} }));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const ks = await caches.keys();
    await Promise.all(ks.filter(k => !k.startsWith(V)).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== location.origin) return;

  if (r.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const f = await fetch(r);
        const c = await caches.open(CORE);
        c.put('./index.html', f.clone());
        return f;
      } catch (x) {
        const c = await caches.open(CORE);
        return (await c.match('./index.html')) || (await c.match('./')) || Response.error();
      }
    })());
    return;
  }

  e.respondWith((async () => {
    const c = await caches.open(CORE);
    const hit = await c.match(r);
    if (hit) return hit;
    try {
      const f = await fetch(r);
      if (f && f.status === 200) c.put(r, f.clone());
      return f;
    } catch (x) { return Response.error(); }
  })());
});

self.addEventListener('message', ev => {
  const d = ev.data || {};
  if (d.type === 'PING') ev.source && ev.source.postMessage({ type: 'PONG', t: Date.now() });
  if (d.type === 'SCHEDULE') schedule(d.alarm);
  if (d.type === 'CANCEL') { if (fb) { clearTimeout(fb); fb = null; } }
});

let fb = null;
function schedule(alarm) {
  if (fb) { clearTimeout(fb); fb = null; }
  if (!alarm || !alarm.when) return;
  const delay = Math.max(0, alarm.when - Date.now());
  if (delay > 86400000) return;
  fb = setTimeout(() => {
    self.registration.showNotification('Réveil Moussa — ' + (alarm.label || 'Debout'), {
      body: "Je suis là. Ouvre l'app et relève les défis.",
      icon: './icon.svg', badge: './icon.svg',
      vibrate: [500, 200, 500, 200, 500],
      tag: 'moussa-alarm', renotify: true, requireInteraction: true,
      data: { url: './index.html?ring=1' }
    });
  }, Math.min(delay, 2147483647));
}

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || './index.html?ring=1';
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) { if ('focus' in c) { await c.focus(); c.postMessage({ type: 'RING_NOW' }); return; } }
    if (self.clients.openWindow) await self.clients.openWindow(url);
  })());
});

self.addEventListener('periodicsync', e => {
  if (e.tag === 'moussa-check') e.waitUntil(Promise.resolve());
});
'''
(OUT / 'sw.js').write_text(sw, encoding='utf-8')

# ---------- 7. petits fichiers annexes ----------
# page de confidentialité : exigée par Google Play, utile de toute façon
import shutil as _sh2
_pol = ROOT / 'confidentialite.html'
if _pol.exists():
    _sh2.copy2(_pol, OUT / 'confidentialite.html')

(OUT / 'robots.txt').write_text('User-agent: *\nAllow: /\n', encoding='utf-8')
(OUT / '_headers').write_text(
    '/*\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: SAMEORIGIN\n  Referrer-Policy: no-referrer\n'
    '  Permissions-Policy: microphone=(self), vibrate=(self)\n\n'
    '/sw.js\n  Cache-Control: public, max-age=0, must-revalidate\n\n'
    '/manifest.webmanifest\n  Content-Type: application/manifest+json\n', encoding='utf-8')

# ---- 8. clips de voix enregistrée
import shutil as _sh
voice_src = ROOT / 'voice'
if voice_src.exists():
    (OUT / 'voice').mkdir(exist_ok=True)
    for f in ['manifest.json']:
        if (voice_src / f).exists():
            _sh.copy(voice_src / f, OUT / 'voice' / f)
    if (voice_src / 'clips').exists():
        _sh.copytree(voice_src / 'clips', OUT / 'voice' / 'clips', dirs_exist_ok=True)

sizes = {p.name: p.stat().st_size for p in sorted(OUT.iterdir())}
print('deploy/ :')
for k, v in sizes.items():
    print(f'   {k:24s} {v/1024:7.1f} KB')
print(f'   TOTAL                    {sum(sizes.values())/1024:7.1f} KB')
