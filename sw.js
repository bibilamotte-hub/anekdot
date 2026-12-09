/* Anekdot service worker: app works offline, always fetches the latest facts when online. */
const CACHE = 'anekdot-v4';
const SHELL = ['./', 'index.html', 'styles.css', 'features.css', 'app.js', 'js/native.js', 'js/game.js', 'js/play.js', 'js/studio.js', 'data/anecdotes.json', 'manifest.webmanifest', 'icon.svg', 'icons/icon-192.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Wikimedia images & fonts: cache first (they never change)
  if (/upload\.wikimedia\.org|fonts\.(googleapis|gstatic)\.com/.test(url.host)) {
    e.respondWith(caches.open(CACHE + '-media').then(async c => {
      const hit = await c.match(req);
      if (hit && !(req.mode === 'cors' && hit.type === 'opaque')) return hit; // canvas exports need CORS copies
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') c.put(req, res.clone());
      return res;
    }));
    return;
  }
  if (url.origin !== location.origin) return;
  // App files & data: network first so new facts show up right away, cache as fallback offline
  e.respondWith(fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
