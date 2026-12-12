/* Hobbygachi service worker: network-first, falling back to cache when offline. */
const CACHE = 'hobbygachi-v4';
const SHELL = ['./', 'index.html', 'css/style.css', 'js/data.js', 'js/hobbies.js', 'js/sprites.js', 'js/species.js', 'js/audio.js', 'js/photos.js', 'js/store.js', 'js/app.js',
  'manifest.webmanifest', 'fonts/nunito-latin-500-normal.woff2', 'fonts/nunito-latin-700-normal.woff2', 'fonts/nunito-latin-800-normal.woff2', 'fonts/pixelify-sans-latin-500-normal.woff2', 'fonts/pixelify-sans-latin-700-normal.woff2', 'icons/icon-192.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok && (new URL(req.url).origin === location.origin || req.url.includes('fonts.g'))) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
      }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});
