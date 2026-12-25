// Service worker: permite abrir la app sin conexión.
// Sube la versión cuando cambien los archivos para limpiar la caché vieja.
const V = 'vinos-v111';
// El lector de etiquetas pesa (6 MB) y no cambia: se guarda aparte para no bajarlo otra vez en cada versión
const OCR = 'vinos-lector-1';
const SHELL = ['./', 'index.html', 'app.js', 'config.js', 'wines.json', 'ubic.json', 'manifest.webmanifest',
  'vendor/firebase.js', 'vendor/dmserif.woff2', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== V && k !== OCR).map(k => caches.delete(k))))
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
  if (url.pathname.includes('/vendor/ocr/')) {
    e.respondWith(caches.open(OCR).then(c => c.match(req.url).then(r => r || fetch(req.url).then(res => { if (res.ok) c.put(req.url, res.clone()); return res }))));
    return;
  }
  // El resto: primero la red (para recibir actualizaciones). Si tarda mucho y hay copia guardada, la copia;
  // si no hay copia, se espera a la red. La descarga sigue aunque se use la copia, para la próxima vez.
  const net = fetch(req, { cache: 'no-cache' }).then(res => put(req, res));
  const saved = () => caches.match(req, { ignoreSearch: true }).then(r => r || (req.mode === 'navigate' ? caches.match('index.html') : undefined));
  e.respondWith(new Promise(ok => {
    let done = false;
    const fin = r => { if (!done && r) { done = true; ok(r) } };
    const t = setTimeout(() => saved().then(fin), 7000);
    net.then(r => { clearTimeout(t); fin(r) }, () => { clearTimeout(t); saved().then(r => r ? fin(r) : fin(Response.error())) });
  }));
  e.waitUntil(net.catch(() => {}));
});

function put(req, res) {
  if (res.ok) { const copy = res.clone(); caches.open(V).then(c => c.put(req, copy)); }
  return res;
}

// Avisos: cuando el otro puntúa o sube una foto
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {} } catch { d = { title: 'La Cava', body: e.data?.text() || '' } }
  e.waitUntil(self.registration.showNotification(d.title || 'La Cava', {
    body: d.body || '', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png',
    tag: d.tag, data: { url: d.url || './' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || './', self.registration.scope);
  const id = url.searchParams.get('w');
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs.find(x => x.url.startsWith(self.registration.scope));
    if (c) { if (id) c.postMessage({ open: id }); else if (url.hash) c.postMessage({ hash: url.hash }); return c.focus() }
    return self.clients.openWindow(url.href);
  }));
});
