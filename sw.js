/* Service worker for callumchallinor.tiiny.site — offline support (cache-first) */
const CACHE = 'callum-cv-v1';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './og-image.png'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  e.respondWith((async () => {
    const cached = await caches.match(req);
    if (cached) return cached;
    try {
      const res = await fetch(req);
      const url = new URL(req.url);
      if (url.origin === self.location.origin && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
      }
      return res;
    } catch (_) {
      // offline and not cached: fall back to the shell for navigations
      if (req.mode === 'navigate') return caches.match('./index.html');
      return Response.error();
    }
  })());
});
