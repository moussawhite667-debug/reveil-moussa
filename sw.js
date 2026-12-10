/* ===========================================================
   Réveil Moussa — Service Worker
   · met l'app en cache (fonctionne hors-ligne)
   · gère les notifications et le bouton "J'arrive"
   · tient un réveil de secours (periodicSync / minuterie)
   =========================================================== */
const VERSION = 'moussa-v1.14.0';
const CORE = `${VERSION}-core`;
const RUNTIME = `${VERSION}-runtime`;

const PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest', './voice/manifest.json',
  './css/styles.css',
  './js/app.js',
  './js/store.js',
  './js/sound.js',
  './js/voice.js',
  './js/challenges.js',
  './js/notify.js',
  './js/ring.js',
  './audio/alarm-soft.wav',
  './audio/alarm-hard.wav',
  './audio/gong.wav',
  './audio/tick.wav',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-192.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon.png'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CORE);
    // addAll échoue si un seul fichier manque : on ajoute un par un
    await Promise.all(PRECACHE.map(async url => {
      try { await cache.add(new Request(url, { cache: 'reload' })); } catch (e) { /* ignoré */ }
    }));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => !k.startsWith(VERSION)).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

/* ---------- stratégies de cache ---------- */
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // navigation : réseau d'abord, cache en secours (mode avion / hors-ligne)
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        const cache = await caches.open(CORE);
        cache.put('./index.html', fresh.clone());
        return fresh;
      } catch (e) {
        const cache = await caches.open(CORE);
        return (await cache.match('./index.html')) || (await cache.match('./')) || Response.error();
      }
    })());
    return;
  }

  // sons : cache d'abord (ils ne changent pas)
  if (url.pathname.includes('/audio/')) {
    event.respondWith((async () => {
      const cache = await caches.open(CORE);
      const hit = await cache.match(req);
      if (hit) return hit;
      try {
        const res = await fetch(req);
        cache.put(req, res.clone());
        return res;
      } catch (e) { return Response.error(); }
    })());
    return;
  }

  // le reste : stale-while-revalidate
  event.respondWith((async () => {
    const cache = await caches.open(RUNTIME);
    const hit = await cache.match(req);
    const network = fetch(req).then(res => {
      if (res && res.status === 200) cache.put(req, res.clone());
      return res;
    }).catch(() => null);
    return hit || (await network) || Response.error();
  })());
});

/* ===========================================================
   NOTIFICATIONS & RÉVEIL DE SECOURS
   =========================================================== */
self.addEventListener('message', event => {
  const data = event.data || {};
  if (data.type === 'PING') {
    event.source && event.source.postMessage({ type: 'PONG', t: Date.now() });
  }
  if (data.type === 'SCHEDULE') {
    // on programme une notification locale de secours
    scheduleFallback(data.alarm);
  }
  if (data.type === 'CANCEL') {
    cancelFallback();
  }
});

let fallbackTimer = null;

function scheduleFallback(alarm) {
  cancelFallback();
  if (!alarm || !alarm.when) return;
  const delay = Math.max(0, alarm.when - Date.now());
  if (delay > 24 * 3600 * 1000) return;   // au-delà d'un jour, on ne garde pas en mémoire
  fallbackTimer = setTimeout(() => {
    self.registration.showNotification('Réveil Moussa — ' + (alarm.label || 'Debout'), {
      body: 'Je suis là. Ouvre l\'app et relève les défis.',
      icon: './icons/icon-192.png',
      badge: './icons/icon-96.png',
      vibrate: [500, 200, 500, 200, 500],
      tag: 'moussa-alarm',
      renotify: true,
      requireInteraction: true,
      actions: [
        { action: 'open', title: 'J\'arrive' }
      ],
      data: { url: './index.html?ring=1' }
    });
  }, Math.min(delay, 2147483647));
}

function cancelFallback() {
  if (fallbackTimer) { clearTimeout(fallbackTimer); fallbackTimer = null; }
}

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || './index.html?ring=1';
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) {
      if ('focus' in c) { await c.focus(); c.postMessage({ type: 'RING_NOW' }); return; }
    }
    if (self.clients.openWindow) await self.clients.openWindow(target);
  })());
});

/* Periodic Background Sync : rafraîchit et vérifie les réveils (Chrome/Android) */
self.addEventListener('periodicsync', event => {
  if (event.tag === 'moussa-check') {
    event.waitUntil((async () => {
      const all = await self.clients.matchAll({ includeUncontrolled: true });
      if (!all.length) {
        // app fermée : on prévient au cas où un réveil serait dû
        await self.registration.showNotification('Réveil Moussa', {
          body: 'Pense à ouvrir l\'app pour activer les défis du matin.',
          icon: './icons/icon-192.png',
          tag: 'moussa-reminder',
          silent: true
        });
      }
    })());
  }
});

self.addEventListener('sync', event => {
  if (event.tag === 'moussa-sync') {
    event.waitUntil(Promise.resolve());
  }
});
