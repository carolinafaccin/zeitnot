// Offline support. A release is all of its files together: they are checked against the list
// below, stored in one go and served only from that store, so a page never mixes two releases.
// `npm run stamp` writes the list, and a test fails if it is out of date.
const FILES = {
  '/': '0f7e60918c9a6aba',
  '/icon-180.png': '13821de118500e2c',
  '/icon-192.png': '7336987eb6ea298e',
  '/icon-512.png': '6072fa24ccbb1756',
  '/js/clock.js': '34800bf1ab4c340f',
  '/js/feedback.js': '4b2a5d1643258c5e',
  '/js/format.js': '226a8f0af1157562',
  '/js/main.js': '705b4befc849b6e9',
  '/js/updates.js': '4fa76b46a1e30378',
  '/manifest.webmanifest': '9b101e7666a510a3',
  '/style.css': '13efa57aacbccddf',
};
const RELEASE = '298b52819a3b93d8';
const CACHE = `zeitnot-${RELEASE}`;

const digest = async (data) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].map((n) => n.toString(16).padStart(2, '0')).join('').slice(0, 16);
// Right after a release, some servers still have the old files for a minute or so. If the
// right ones don't arrive in time the install fails, the version in use stays, and the
// browser tries again on a later visit.
async function get([path, hash], tries = 5) {
  const response = await fetch(new Request(path, { cache: 'reload' }));
  if (response.ok && await digest(await response.clone().arrayBuffer()) === hash) return [path, response];
  if (tries <= 1) throw new Error(`${path} is not from this release`);
  await new Promise((done) => setTimeout(done, 3000));
  return get([path, hash], tries - 1);
}
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const files = await Promise.all(Object.entries(FILES).map((f) => get(f))), cache = await caches.open(CACHE);
    await Promise.all(files.map(([path, response]) => cache.put(path, response)));
    // The first version could mix releases and cannot ask for the new one, so replace it at once.
    // A page that is already open goes on as it is
    if (await caches.has('zeitnot-1')) self.skipWaiting();
  })());
});
// Later versions wait until the page says that it is a good moment
self.addEventListener('message', (e) => { if (e.data === 'use') self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const old = (await caches.keys()).filter((k) => k.startsWith('zeitnot-') && k !== CACHE);
    await Promise.all(old.map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // The page asks which release this is, to compare with its own
  if (url.pathname === '/release') { e.respondWith(new Response(RELEASE)); return; }
  const path = e.request.mode === 'navigate' ? '/' : url.pathname;
  if (path in FILES) e.respondWith(caches.open(CACHE).then((c) => c.match(path)).then((stored) => stored ?? fetch(e.request)));
});
