// FlyTime service worker — cache-first so the app works fully offline.
// Bump CACHE on every release to push the new version to installed clients.
const CACHE = 'flytime-v1';
const ASSETS = [
  './',
  './index.html',
  './app.js',
  './flighttime.js',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      // cache:'reload' bypasses the HTTP cache (GitHub Pages max-age=600), so a
      // CACHE bump can never precache a stale copy of the previous release.
      .then((cache) => cache.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then(
      (hit) =>
        hit ??
        fetch(request)
          .then((res) => {
            if (res.ok && new URL(request.url).origin === location.origin) {
              const copy = res.clone();
              caches.open(CACHE).then((cache) => cache.put(request, copy));
            }
            return res;
          })
          .catch(() =>
            request.mode === 'navigate' ? caches.match('./index.html') : Response.error()
          )
    )
  );
});
