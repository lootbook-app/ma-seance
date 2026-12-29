// Hors-ligne : tout est mis en cache à l'installation.
// À CHAQUE modification de l'appli, change ce numéro pour que les iPhones prennent la mise à jour.
const CACHE = 'ma-seance-8';
const FILES = ['./', 'index.html', 'style.css', 'dessins.js', 'nuage.js', 'app.js', 'manifest.webmanifest',
  'fonts/barlow-latin-400-normal.woff2', 'fonts/barlow-latin-600-normal.woff2',
  'fonts/barlow-latin-700-normal.woff2', 'fonts/barlow-latin-700-italic.woff2',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting())));

self.addEventListener('activate', e => e.waitUntil((async () => {
  const vieux = (await caches.keys()).filter(k => k.startsWith('ma-seance-') && k !== CACHE);
  await Promise.all(vieux.map(k => caches.delete(k)));
  await self.clients.claim();
  // Les versions 1 à 4 ne savent pas proposer la mise à jour pendant l'utilisation : on recharge la page pour elles.
  // Sans attendre la fin, sinon le rechargement et l'activation se bloqueraient l'un l'autre.
  if (vieux.some(k => /^ma-seance-[1-4]$/.test(k))) for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url.split('#')[0]).catch(() => {});
})()));

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE)
    .then(c => c.match(e.request, { ignoreSearch: true }))
    .then(hit => hit || fetch(e.request)));
});
