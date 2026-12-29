// Network first, cache as a fallback so the app still opens with no signal.
const CACHE = 'trip-v40';
const SHELL = ['./', './index.html', './app.js', './style.css', './game.js', './game.css', './ghosts-art.js', './near.js', './plan.js', './film.js', './names.js', './poster.js', './nav.js', './shops.js', './shops-worker.js', './plan.css', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && !k.startsWith('shops-')).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  const cacheable = u.origin === location.origin || u.hostname === 'unpkg.com' || u.hostname === 'tiles.openfreemap.org';
  if (!cacheable) return;
  e.respondWith(
    // own files: always ask the site if there is a newer one (GitHub lets browsers keep them for 10 minutes)
    (u.origin === location.origin ? fetch(e.request, { cache: 'no-cache' }) : fetch(e.request))
      .then((r) => {
        // shared links arrive as ./?text=... so same-origin URLs with a query are not kept
        if (r.ok && !(u.origin === location.origin && u.search)) {
          const copy = r.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return r;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: u.origin === location.origin }))
  );
});
