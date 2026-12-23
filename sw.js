// Démarrage immédiat depuis le cache ; les fichiers sont rafraîchis en arrière-plan pour l'ouverture suivante.
const CACHE = 'fonte-v4';
const FILES = ['./', 'style.css', 'manifest.webmanifest', 'fonts/archivo.woff2', 'data/ciqual.json', 'icons/icon-180.png', 'icons/icon-192.png',
  ...['main', 'ui', 'db', 'calc', 'charts', 'exercises', 'demo', 'food', 'weight', 'lift', 'settings', 'steps'].map(f => `js/${f}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('fonte-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), hit = await cache.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) return cache.put(u.pathname, r.clone()).then(() => r); return r; });
    if (!hit) return net;
    e.waitUntil(net.catch(() => {}));
    return hit;
  })());
});
