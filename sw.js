// Guarda no aparelho os livros da Bíblia já abertos (leitura offline). Não toca em mais nada.
const CACHE = 'bs-biblia-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.includes('/assets/biblia/')) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const r = await c.match(e.request);
    if (r) return r;
    const n = await fetch(e.request);
    if (n.ok) c.put(e.request, n.clone());
    return n;
  }));
});
