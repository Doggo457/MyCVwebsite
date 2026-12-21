/* Service worker for callumchallinor.tiiny.site: offline support.
   Pages go network first, so a new deploy shows up straight away and the
   cached copy is only used when you're offline. Other same-origin files are
   cache first. Bump CACHE when you change this file. */
const CACHE = 'callum-cv-v2';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './og-image.png'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.allSettled(ASSETS.map(a => c.add(a))))   // one missing file must not block the install
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const old = (await caches.keys()).filter(k => k !== CACHE);
    await Promise.all(old.map(k => caches.delete(k)));
    await self.clients.claim();
    // coming from an older cache-first version: reload open tabs once so nobody is left looking at the old site
    if (old.length) {
      const tabs = await self.clients.matchAll({ type: 'window' });
      tabs.forEach(t => t.navigate(t.url).catch(() => {}));
    }
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;   // leave other hosts alone
  if (req.headers.has('range')) return;   // video asks for byte ranges, which a cached copy can't answer properly
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); }
        return res;
      } catch (_) {
        return (await caches.match('./index.html')) || (await caches.match('./')) || Response.error();
      }
    })());
    return;
  }
  e.respondWith((async () => {
    const hit = await caches.match(req);
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    } catch (_) { return Response.error(); }
  })());
});
