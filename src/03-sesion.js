let me = store.get('vino.who');
if (!P[me]) me = null;
const st = { rk: 'both', rkt: 'vinos', tab: 'todos', q: '', filt: 'all', sort: 'bodega', sub: 'all', open: null, draft: null };

const all = () => { if (!allC || allC.b !== base || allC.c !== custom) allC = { b: base, c: custom, l: base.concat(custom).filter(vive).map(conNom) }; return allC.l };
try { setGoneB(new Map(JSON.parse(localStorage.getItem('vino.goneb') || '[]'))) } catch (e) { }
try { setNom(new Map(JSON.parse(localStorage.getItem('vino.nom') || '[]'))) } catch (e) { }
try { setGone(new Map(JSON.parse(localStorage.getItem('vino.gone') || '[]'))) } catch (e) { }
const byId = id => all().find(w => w.id === id);
const rt = (id, w) => R[id]?.[w];
const avg = id => { const a = [rt(id, 'hernan')?.s, rt(id, 'baron')?.s].filter(x => x != null); return a.length ? a.reduce((x, y) => x + y, 0) / a.length : null };

function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2600) }

/* ---------- estado de conexión ---------- */
function setLive(k) {
  dbState = k; const e = $('#live');
  const m = {
    wait: ['', 'Conectando…'], on: ['on', pending ? 'Enviando…' : 'En vivo'], off: ['bad', 'Sin conexión'],
    none: ['bad', 'Sin base de datos'], err: ['bad', 'Error de conexión']
  }[k];
  e.className = 'live ' + m[0]; e.lastElementChild.textContent = m[1]; renderMsg();
}
function renderMsg() {
  let t = '';
  if (dbState === 'none') t = 'Falta conectar la base de datos compartida (Firebase). Mientras tanto puedes mirar el catálogo, pero las notas no se guardan.';
  else if (dbState === 'off') t = 'Sin conexión. Tus notas se guardan en el móvil y se enviarán solas cuando vuelva internet.';
  else if (dbState === 'err') t = 'No se puede leer la base de datos compartida. Revisa las reglas de Firestore o vuelve a abrir la app.';
  $('#msg').innerHTML = t ? `<div class="note">${esc(t)}</div>` : '';
}

/* ---------- instalar en la pantalla de inicio ---------- */
let installEvt = null;
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function renderInstall() {
  const box = $('#inst');
  if (standalone() || store.get('vino.inst') === 'no') { box.innerHTML = ''; return }
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const txt = installEvt ? 'Instala la app para abrirla desde su icono.'
    : ios ? 'Para tenerla como app: botón Compartir de Safari → «Añadir a pantalla de inicio».'
    : 'Para tenerla como app: menú ⋮ del navegador → «Instalar app» o «Añadir a pantalla de inicio».';
  box.innerHTML = `<div class="inst"><p>${txt}</p>${installEvt ? '<button class="btn" id="instgo">Instalar</button>' : ''}<button class="x" id="instno" aria-label="Ocultar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg></button></div>`;
  $('#instgo')?.addEventListener('click', async () => { installEvt.prompt(); await installEvt.userChoice.catch(() => {}); installEvt = null; renderInstall() });
  $('#instno').addEventListener('click', () => { store.set('vino.inst', 'no'); renderInstall() });
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; renderInstall() });
addEventListener('appinstalled', () => { installEvt = null; renderInstall() });

/* ---------- quién soy (según la sesión) ---------- */
function setMe(w) {
  me = w; store.set('vino.who', w);
  document.querySelectorAll('[data-me]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.me === w)));
  render(); if (st.open) openSheet(st.open);
}
document.querySelectorAll('[data-me]').forEach(b => b.addEventListener('click', () => {
  if (!auth?.currentUser) return;
  if (confirm(`Has entrado como ${P[me]}. ¿Quieres cerrar la sesión en este móvil?`)) api.signOut(auth).then(() => location.reload());
}));

