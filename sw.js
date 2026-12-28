// Démarrage immédiat depuis le cache ; les fichiers sont rafraîchis en arrière-plan pour l'ouverture suivante.
const CACHE = 'fonte-v9';
const FILES = ['./', 'style.css', 'manifest.webmanifest', 'archivo.woff2', 'ciqual.json', 'icon-180.png', 'icon-192.png',
  ...['main', 'ui', 'haptics', 'db', 'calc', 'charts', 'exercises', 'demo', 'food', 'add', 'emoji', 'weight', 'lift', 'settings', 'steps'].map(f => `${f}.js`)];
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
