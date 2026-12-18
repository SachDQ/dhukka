/* Keeps the web page working with no internet after the first visit. GitHub gives V a new number at every build. */
const V = 'dhukka-1', FILES = ['./', 'index.html', 'data.js', 'engine.js', 'driver.js', 'ui.js', 'icon.svg', 'manifest.webmanifest', 'fonts/baloo-2-latin-800-normal.woff2', 'fonts/baloo-2-devanagari-800-normal.woff2', 'fonts/mukta-latin-400-normal.woff2', 'fonts/mukta-devanagari-400-normal.woff2', 'fonts/mukta-latin-600-normal.woff2', 'fonts/mukta-devanagari-600-normal.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method === 'GET') e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))); });
