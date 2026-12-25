/* ---------- arranque ---------- */
async function start() {
  st.rkt = ['bodegas', 'calidad', 'gustos'].includes(store.get('vino.rkt')) ? store.get('vino.rkt') : 'vinos';
  st.filt = store.get('vino.filt') || 'all'; st.sort = store.get('vino.sort') || 'bodega';
  $('#filt').value = st.filt; $('#sort').value = st.sort;
  if (!$('#filt').value) { st.filt = 'all'; $('#filt').value = 'all' }
  fDot();
  if (!$('#sort').value) { st.sort = 'bodega'; $('#sort').value = 'bodega' }
  document.querySelectorAll('[data-me]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.me === me)));
  wrHash(); const h = location.hash.slice(1); st.tab = TABS.includes(h) ? h : 'todos';
  render(); renderInstall();
  connect();
  try { const r = await fetch('wines.json'); base = await r.json() }
  catch (e) { $('#list').innerHTML = '<p class="empty">No se pudo cargar el catálogo. Vuelve a abrir la app.</p>'; window.__bootEnd?.(); return }
  $('#tot').textContent = `${all().length} vinos`; $('#q').placeholder = DESK.matches ? 'Buscar vino, bodega o zona' : `Buscar entre ${all().length} vinos`;
  await Promise.race([cutsReady, new Promise(r => setTimeout(r, 500))]);
  render(); gusRender();
  openFromLink();
  // fuera la portada cuando ya está todo pintado (y las letras cargadas, sin esperar más de medio segundo)
  Promise.race([document.fonts?.ready || Promise.resolve(), new Promise(r => setTimeout(r, 500))]).then(() => requestAnimationFrame(() => window.__bootEnd?.()));
  setTimeout(wrAuto, 1400);
}
start();

const VERSION = APPV;
$('#ver').textContent = `Versión ${VERSION}`;
// Buscar actualizaciones al abrir la app y cada vez que vuelve a primer plano; si hay una nueva, recargar solo.
let used = false; for (const n of ['pointerdown', 'keydown', 'wheel']) addEventListener(n, () => { used = true }, { passive: true, capture: true });
if ('serviceWorker' in navigator) addEventListener('load', async () => {
  const had = !!navigator.serviceWorker.controller;
  // La versión nueva se pone sola, pero nunca mientras se está usando la app: si ya has tocado algo, espera a que la dejes en segundo plano
  let reloaded = false, wait = false;
  const go = () => { if (wait && !reloaded && !document.querySelector('dialog[open]') && (!used || document.hidden)) { reloaded = true; location.reload() } };
  document.addEventListener('visibilitychange', go);
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) { wait = true; go() } });
  try {
    const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    const check = () => reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check() });
    setInterval(check, 30 * 60 * 1000);
  } catch (e) { console.error(e) }
});

// Quita el ?r= que deja el botón «Reparar»
if (/[?&]r=/.test(location.search) && !/[?&]w=/.test(location.search)) history.replaceState(history.state, '', location.pathname + location.hash);
if (document.querySelector('meta[name=app-version]')?.content === APPV) try { sessionStorage.removeItem('vino.mix') } catch (e) { }
// Todo ha cargado bien: fuera el aviso de «Reparar»
window.__cavaOK = true;
if (/[?&]debug\b/.test(location.search)) window.__cava = { predict, all, byId, taste, R };
if (document.querySelector('meta[name=app-version]')?.content === APPV) document.getElementById('fixapp')?.remove();

// Área personal: avisa de qué fotos de bodega son pequeñas para el ordenador
document.addEventListener('load', e => {
  const i = e.target; if (!i.matches?.('img[data-bgw]') || i.naturalWidth >= 1200) return;
  const t = i.closest('.arow')?.querySelector('.atx small'); if (t && !t.dataset.sm) { t.dataset.sm = 1; t.append(` · foto pequeña (${i.naturalWidth} de ancho)`) }
}, true);

/* ---------- la flecha «atrás» del navegador (y el gesto del móvil) cierra lo que esté abierto ----------
   Cada ventana abierta (ficha, bodega, chat…) es un paso más en el historial; d = cuántas hay abiertas en ese paso.
   Si se cierra con la X, ese paso se retira; si queda alguno enterrado (se cambió de sección), «atrás» se lo salta. */
{
  const pila = []; let wait = 0, job = 0;
  const depth = () => history.state?.d || 0;
  const sync = () => {
    clearTimeout(job); job = 0; if (wait) return;
    const n = pila.length, d = depth(); if (n === d) return;
    if (n > d) { for (let i = d + 1; i <= n; i++) history.pushState({ lc: 1, d: i }, ''); return }
    wait = setTimeout(() => { wait = 0 }, 800); history.go(n - d);
  };
  const later = () => { if (!job) job = setTimeout(sync, 0) };
  const mo = new MutationObserver(l => {
    for (const m of l) { const e = m.target, i = pila.indexOf(e); if (e.open && i < 0) { if (!e.classList.contains('closing')) pila.push(e) } else if (!e.open && i >= 0) pila.splice(i, 1) }
    later();
  });
  for (const e of document.querySelectorAll('dialog')) mo.observe(e, { attributes: true, attributeFilter: ['open'] });
  addEventListener('popstate', () => {
    if (wait) { clearTimeout(wait); wait = 0; later(); return }
    if (!history.state) return; // sección nueva, no es «atrás»
    while (pila.length > depth()) animClose(pila.pop());
    later();
  });
  later(); // al recargar con una ficha abierta sobra un paso
}
// Las imágenes de «Mi bodega» se bajan con la app en reposo, para que al entrar ya estén
setTimeout(() => (window.requestIdleCallback || setTimeout)(() => { const w = matchMedia('(min-width:1000px)').matches ? '-w' : ''; for (const n of ['nave', 'balda' + w, 'muro' + w]) new Image().src = 'cava/' + n + '.webp' }), 5000);
