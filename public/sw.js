const C = 'osn-v1';
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.add('./'))));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('message', e => e.data === 'skip' && self.skipWaiting());
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(C).then(c => c.put(r, copy)); }
    return res;
  }).catch(async () => (await caches.match(r)) || Response.error()));
});
