// Offline support: every file is stored on install. When online, the network copy wins and
// refreshes the store; when offline or slow, the stored copy answers.
const CACHE = 'zeitnot-1';
const FILES = [
  '/', '/style.css', '/manifest.webmanifest', '/icon-180.png', '/icon-192.png', '/icon-512.png',
  '/js/main.js', '/js/clock.js', '/js/format.js', '/js/feedback.js',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const key = e.request.mode === 'navigate' ? '/' : url.pathname;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), stored = await cache.match(key);
    const fresh = fetch(e.request, { cache: 'no-cache' }).then((r) => {
      if (r.ok) cache.put(key, r.clone());
      return r;
    });
    if (!stored) return fresh;
    fresh.catch(() => {});
    const slow = new Promise((done) => setTimeout(done, 2000, stored));
    return Promise.race([fresh.catch(() => stored), slow]);
  })());
});
