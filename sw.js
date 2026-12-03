// Funcionamento sem internet:
// - telas do app (html, css, js): busca na internet e guarda uma cópia; sem internet, usa a cópia
// - livros da Bíblia: usa a cópia guardada; se não tiver, busca e guarda
// - biblioteca do Supabase e fontes: cópia guardada, atualizada em segundo plano
// Dados do Supabase (login, progresso, anotações) nunca passam por aqui.
const APP = 'bs-app-v25', BIBLIA = 'bs-biblia-v1', EXTRA = 'bs-extra-v1';
const BASICOS = ['./', 'index.html', 'assets/app.css', 'assets/config.js', 'assets/comum.js', 'assets/biblia.js', 'assets/livros.js', 'assets/glossario.js', 'assets/citacoes.js', 'assets/quiz.js', 'assets/planos.js', 'assets/app.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(APP).then(c => c.addAll(BASICOS)).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (![APP, BIBLIA, EXTRA].includes(k)) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);

  if (u.origin === location.origin) {
    if (u.pathname.includes('/assets/biblia/')) {
      e.respondWith(caches.open(BIBLIA).then(async c => {
        const r = await c.match(req); if (r) return r;
        const n = await fetch(req); if (n.ok) c.put(req, n.clone()); return n;
      }));
      return;
    }
    // telas do app: internet primeiro, cópia guardada se estiver sem internet
    e.respondWith((async () => {
      const c = await caches.open(APP);
      try {
        const n = await fetch(req, { cache: 'no-cache' }); // sempre confere se há versão nova
        if (n.ok && !u.search.includes('convite=')) c.put(req, n.clone());
        return n;
      } catch (err) {
        const r = await c.match(req, { ignoreSearch: req.mode === 'navigate' });
        if (r) return r;
        if (req.mode === 'navigate') { const i = await c.match('index.html'); if (i) return i; }
        throw err;
      }
    })());
    return;
  }

  // biblioteca do Supabase (jsDelivr) e Google Fonts
  if (u.hostname === 'cdn.jsdelivr.net' || u.hostname.endsWith('fonts.googleapis.com') || u.hostname.endsWith('fonts.gstatic.com')) {
    e.respondWith(caches.open(EXTRA).then(async c => {
      const r = await c.match(req);
      const rede = fetch(req).then(n => { if (n.ok || n.type === 'opaque') c.put(req, n.clone()); return n; }).catch(() => r);
      return r || rede;
    }));
  }
});
