// Çevrimdışı da açılsın: önce ağ, olmazsa önbellek
const C = 'minnos-1';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(['./', 'style.css', ...['main', 'kit', 'baby', 'items', 'world', 'state', 'audio', 'fx', 'thumbs', 'vendor/three.module.min'].map(f => `js/${f}.js`), 'assets/baloo-2-latin-wght-normal.woff2', 'assets/baloo-2-latin-ext-wght-normal.woff2']))); });
self.addEventListener('activate', e => e.waitUntil(clients.claim()));
self.addEventListener('fetch', e => { if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return; e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./')))); });
