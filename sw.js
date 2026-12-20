// Service worker: permite abrir la app sin conexión.
// Sube la versión cuando cambien los archivos para limpiar la caché vieja.
const V = 'vinos-v21';
const SHELL = ['./', 'index.html', 'app.js', 'config.js', 'wines.json', 'manifest.webmanifest',
  'vendor/firebase.js', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  // La librería de Firebase casi nunca cambia: primero caché.
  if (url.pathname.endsWith('/vendor/firebase.js')) {
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => put(req, res))));
    return;
  }
  // El resto: primero la red (para recibir actualizaciones), y si no hay conexión, la caché.
  e.respondWith(
    timeout(fetch(req, { cache: 'no-cache' }), 4000)
      .then(res => put(req, res))
      .catch(() => caches.match(req, { ignoreSearch: true })
        .then(r => r || (req.mode === 'navigate' ? caches.match('index.html') : Response.error())))
  );
});

function put(req, res) {
  if (res.ok) { const copy = res.clone(); caches.open(V).then(c => c.put(req, copy)); }
  return res;
}
function timeout(p, ms) {
  return new Promise((ok, ko) => { const t = setTimeout(() => ko(new Error('timeout')), ms); p.then(r => { clearTimeout(t); ok(r); }, err => { clearTimeout(t); ko(err); }); });
}
