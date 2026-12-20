import { firebaseConfig } from './config.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const P = { hernan: 'Hernán', baron: 'Baron' };
const K = { hernan: 'h', baron: 'b' };
const COL = { T: 'Tinto', B: 'Blanco', R: 'Rosado' };
const TABS = ['rioja', 'ribera', 'blancos', 'todos', 'ranking'];
const num = v => v == null ? '–' : Number(v).toLocaleString('es-ES', { maximumFractionDigits: 1 });
const day = t => t ? new Date(t).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const other = w => w === 'hernan' ? 'baron' : 'hernan';
const store = {
  get: k => { try { return localStorage.getItem(k) } catch (e) { return null } },
  set: (k, v) => { try { localStorage.setItem(k, v) } catch (e) {} }
};

let base = [], custom = [], R = {}, api = null, fs = null, dbState = 'wait', pending = false;
let me = store.get('vino.who');
if (!P[me]) me = null;
const st = { tab: 'rioja', q: '', filt: 'all', sort: 'bodega', sub: 'all', open: null, draft: null };

const all = () => base.concat(custom);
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
  box.innerHTML = `<div class="inst"><p>${txt}</p>${installEvt ? '<button class="btn" id="instgo">Instalar</button>' : ''}<button class="x" id="instno" aria-label="Ocultar">×</button></div>`;
  $('#instgo')?.addEventListener('click', async () => { installEvt.prompt(); await installEvt.userChoice.catch(() => {}); installEvt = null; renderInstall() });
  $('#instno').addEventListener('click', () => { store.set('vino.inst', 'no'); renderInstall() });
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; renderInstall() });
addEventListener('appinstalled', () => { installEvt = null; renderInstall() });

/* ---------- quién soy ---------- */
function setMe(w) {
  me = w; store.set('vino.who', w);
  document.querySelectorAll('[data-me]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.me === w)));
  render(); if (st.open) openSheet(st.open);
}
document.querySelectorAll('[data-me]').forEach(b => b.addEventListener('click', () => setMe(b.dataset.me)));
document.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => { $('#who').close(); setMe(b.dataset.pick) }));

/* ---------- filtros ---------- */
function inTab(w, tab) {
  if (tab === 'rioja') return w.r === 'Rioja';
  if (tab === 'ribera') return w.r === 'Ribera del Duero';
  if (tab === 'blancos') return w.c === 'B';
  return true;
}
function subOptions() {
  const t = st.tab, ws = all().filter(w => inTab(w, t));
  if (t === 'blancos') {
    const c = {}; ws.forEach(w => c[w.r] = (c[w.r] || 0) + 1);
    return [['all', 'Todas las zonas']].concat(Object.keys(c).sort((a, b) => c[b] - c[a] || a.localeCompare(b, 'es')).map(z => ['z:' + z, z]));
  }
  const has = new Set(ws.map(w => w.c));
  return [['all', 'Todos']].concat(['T', 'B', 'R'].filter(c => has.has(c)).map(c => ['c:' + c, COL[c] + 's']));
}
function renderChips() {
  const o = subOptions();
  if (!o.some(x => x[0] === st.sub)) st.sub = 'all';
  $('#chips').innerHTML = o.length > 2 ? o.map(([v, l]) => `<button data-sub="${esc(v)}" aria-pressed="${v === st.sub}">${esc(l)}</button>`).join('') : '';
}
$('#chips').addEventListener('click', e => { const b = e.target.closest('[data-sub]'); if (!b) return; st.sub = b.dataset.sub; renderChips(); renderList() });

function filtered() {
  const q = norm(st.q).trim(), mo = me || 'hernan', ot = other(mo);
  let ws = all().filter(w => inTab(w, st.tab));
  if (st.sub.startsWith('z:')) ws = ws.filter(w => w.r === st.sub.slice(2));
  if (st.sub.startsWith('c:')) ws = ws.filter(w => w.c === st.sub.slice(2));
  if (q) { const p = q.split(/\s+/); ws = ws.filter(w => { const s = norm(w.n + ' ' + w.b + ' ' + w.r + ' ' + COL[w.c]); return p.every(x => s.includes(x)) }) }
  const f = st.filt;
  if (f === 'todo') ws = ws.filter(w => !rt(w.id, mo));
  if (f === 'mine') ws = ws.filter(w => rt(w.id, mo));
  if (f === 'other') ws = ws.filter(w => rt(w.id, ot));
  if (f === 'both') ws = ws.filter(w => rt(w.id, 'hernan') && rt(w.id, 'baron'));
  return ws;
}

/* ---------- lista ---------- */
const pill = (id, w) => { const r = rt(id, w); return r ? `<span class="sc ${K[w]}"><i>${K[w].toUpperCase()}</i>${num(r.s)}</span>` : `<span class="sc x" aria-label="${P[w]} sin nota"><i>${K[w].toUpperCase()}</i>–</span>` };
function row(w, showB) {
  const meta = showB ? `${w.b} · ${w.r}` : (st.tab === 'rioja' || st.tab === 'ribera' ? COL[w.c] : `${COL[w.c]} · ${w.r}`);
  return `<button class="row" data-id="${esc(w.id)}"><span class="dot ${esc(w.c)}" aria-label="${COL[w.c] || ''}"></span><span><span class="nm">${esc(w.n)}</span><span class="mt">${esc(meta)}${w.u ? ' · añadido' : ''}</span></span>${pill(w.id, 'hernan')}${pill(w.id, 'baron')}</button>`;
}
function renderList() {
  if (!base.length) return;
  const ws = filtered();
  const nH = ws.filter(w => rt(w.id, 'hernan')).length, nB = ws.filter(w => rt(w.id, 'baron')).length;
  $('#sum').innerHTML = `<b>${ws.length}</b> vinos · <span class="h">Hernán ${nH}</span> · <span class="b">Baron ${nB}</span> puntuados`;
  if (!ws.length) { $('#list').innerHTML = `<p class="empty">Nada por aquí. Prueba otra búsqueda o añade el vino con el botón de abajo.</p>`; return }
  let h = '';
  if (st.sort === 'bodega') {
    const g = new Map(); ws.forEach(w => { if (!g.has(w.b)) g.set(w.b, []); g.get(w.b).push(w) });
    [...g.keys()].sort((a, b) => a.localeCompare(b, 'es')).forEach(b => { const l = g.get(b); h += `<div class="grp"><h2>${esc(b)}</h2><span>${l.length} ${l.length === 1 ? 'vino' : 'vinos'}</span></div>` + l.map(w => row(w, false)).join('') });
  } else {
    const key = st.sort === 'avg' ? w => avg(w.id)
      : st.sort === 'recent' ? w => Math.max(rt(w.id, 'hernan')?.t || 0, rt(w.id, 'baron')?.t || 0) || null
      : w => rt(w.id, st.sort)?.s ?? null;
    const s = ws.map(w => [w, key(w)]).sort((a, b) => (b[1] ?? -1) - (a[1] ?? -1) || a[0].n.localeCompare(b[0].n, 'es'));
    h = s.map(([w]) => row(w, true)).join('');
  }
  $('#list').innerHTML = h;
}
$('#list').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) openSheet(b.dataset.id) });

/* ---------- ranking ---------- */
function renderRank() {
  const ws = all(), rated = ws.filter(w => R[w.id]);
  if (!rated.length) { $('#rank').innerHTML = `<p class="empty">Todavía no hay notas. Abre cualquier vino y ponle nota: aquí saldrán vuestros favoritos.</p>`; return }
  const stat = w => { const l = ws.filter(x => rt(x.id, w)), s = l.map(x => rt(x.id, w).s); const top = l.slice().sort((a, b) => rt(b.id, w).s - rt(a.id, w).s)[0]; return { n: l.length, a: s.length ? s.reduce((x, y) => x + y, 0) / s.length : null, top } };
  const H = stat('hernan'), B = stat('baron');
  const both = ws.filter(w => rt(w.id, 'hernan') && rt(w.id, 'baron'));
  const diff = both.map(w => [w, Math.abs(rt(w.id, 'hernan').s - rt(w.id, 'baron').s)]);
  const agree = diff.length ? Math.round(100 * diff.filter(d => d[1] <= 1).length / diff.length) : null;
  const top = rated.map(w => [w, avg(w.id)]).sort((a, b) => b[1] - a[1] || a[0].n.localeCompare(b[0].n, 'es')).slice(0, 15);
  const dis = diff.filter(d => d[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const card = (k, name, x) => `<div class="stat ${k}"><small>${name} · ${x.n} ${x.n === 1 ? 'vino' : 'vinos'}</small><strong>${num(x.a)}</strong><span>${x.top ? 'Favorito: ' + esc(x.top.n) : 'Sin notas aún'}</span></div>`;
  const bars = id => `<div class="bars">${['hernan', 'baron'].map(w => rt(id, w) ? `<div class="${K[w]}" style="width:${rt(id, w).s * 10}%"></div>` : '').join('')}</div>`;
  const zones = {}; rated.forEach(w => { const z = w.c === 'B' && w.r !== 'Rioja' ? 'Blancos (' + w.r + ')' : w.r + (w.c === 'B' ? ' blanco' : ''); (zones[z] = zones[z] || []).push(w) });
  const zavg = (l, w) => { const s = l.map(x => rt(x.id, w)?.s).filter(x => x != null); return s.length ? `${num(s.reduce((a, b) => a + b, 0) / s.length)} <small>(${s.length})</small>` : '<small>–</small>' };
  $('#rank').innerHTML =
    `<div class="stats">${card('h', 'Hernán', H)}${card('b', 'Baron', B)}<div class="stat"><small>Probados por los dos</small><strong>${both.length}</strong><span>${agree == null ? 'Aún ninguno en común' : `Coincidís (±1 punto) en el ${agree}%`}</span></div></div>` +
    `<h3>Mejor valorados</h3>` + top.map(([w, a], i) => `<button class="rk" data-id="${esc(w.id)}"><span class="n">${i + 1}</span><span><span class="nm">${esc(w.n)}</span><span class="mt">${esc(w.b)} · ${esc(w.r)} · media ${num(a)}</span></span><span class="pl">${pill(w.id, 'hernan')}${pill(w.id, 'baron')}</span>${bars(w.id)}</button>`).join('') +
    (dis.length ? `<h3>Donde no estáis de acuerdo</h3>` + dis.map(([w, d]) => `<button class="rk" data-id="${esc(w.id)}"><span class="n">${num(d)}</span><span><span class="nm">${esc(w.n)}</span><span class="mt">${esc(w.b)} · ${num(d)} ${d === 1 ? 'punto' : 'puntos'} de diferencia</span></span><span class="pl">${pill(w.id, 'hernan')}${pill(w.id, 'baron')}</span></button>`).join('') : '') +
    `<h3>Media por zona</h3><div class="zone hd"><span>Zona</span><span>Hernán</span><span>Baron</span></div>` +
    Object.keys(zones).sort((a, b) => zones[b].length - zones[a].length).map(z => `<div class="zone"><span>${esc(z)}</span><span class="h">${zavg(zones[z], 'hernan')}</span><span class="b">${zavg(zones[z], 'baron')}</span></div>`).join('');
}
$('#rank').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) openSheet(b.dataset.id) });

/* ---------- vista ---------- */
function render() {
  const rk = st.tab === 'ranking';
  document.querySelectorAll('#tabs a').forEach(a => { if (a.getAttribute('href') === '#' + st.tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current') });
  $('#browse').hidden = rk; $('#rank').hidden = !rk;
  if (rk) renderRank(); else { renderChips(); renderList() }
}
function fromHash() { const h = location.hash.slice(1); const t = TABS.includes(h) ? h : 'rioja'; if (t !== st.tab) { st.tab = t; st.sub = 'all' } render() }
addEventListener('hashchange', () => { fromHash(); scrollTo(0, 0) });
let qt; $('#q').addEventListener('input', e => { clearTimeout(qt); qt = setTimeout(() => { st.q = e.target.value; renderList() }, 120) });
$('#filt').addEventListener('change', e => { st.filt = e.target.value; store.set('vino.filt', st.filt); renderList() });
$('#sort').addEventListener('change', e => { st.sort = e.target.value; store.set('vino.sort', st.sort); renderList() });

/* ---------- hoja de puntuación ---------- */
function openSheet(id, draft) {
  const w = byId(id); if (!w) return;
  st.open = id;
  if (!me) { $('#who').showModal(); return }
  const mine = rt(id, me), o = other(me);
  const d = draft || { s: mine?.s ?? 7, note: mine?.note || '', y: mine?.y || '' };
  st.draft = d;
  $('#sheetIn').innerHTML =
    `<div class="shh"><div><h2>${esc(w.n)}</h2><p>${esc(w.b)} · ${esc(w.r)} · ${COL[w.c] || ''}</p></div><button class="x" data-close aria-label="Cerrar">×</button></div>
    <div class="box ${K[me]}"><label for="rng">Tu nota · ${P[me]}</label>
      <div class="big"><button type="button" id="mn" aria-label="Bajar medio punto">−</button><output id="out">${num(d.s)}</output><button type="button" id="pl" aria-label="Subir medio punto">+</button></div>
      <input type="range" id="rng" min="0" max="10" step="0.5" value="${Number(d.s)}">
      <div class="unsaved" id="uns"></div>
      <div class="two"><div><label for="txt">Notas de cata</label><textarea id="txt" maxlength="1000" placeholder="Qué te pareció, con qué lo tomaste, precio…"></textarea></div>
      <div><label for="yr">Añada</label><input id="yr" inputmode="numeric" maxlength="4" placeholder="2019" autocomplete="off"></div></div>
      <div class="acts"><button class="btn" id="save">${mine ? 'Actualizar nota' : 'Guardar nota'}</button>${mine ? '<button class="ghost" id="del">Quitar mi nota</button>' : ''}</div>
    </div>
    <div class="box ${K[o]} oth" id="oth"></div>
    ${w.u ? `<button class="rmw" id="rmw">Borrar este vino de la lista</button>` : ''}`;
  $('#txt').value = d.note; $('#yr').value = d.y;
  renderOther(); markDirty();
  const sync = () => { st.draft = { s: Number($('#rng').value), note: $('#txt').value, y: $('#yr').value }; $('#out').textContent = num(st.draft.s); markDirty() };
  $('#rng').addEventListener('input', sync); $('#txt').addEventListener('input', sync); $('#yr').addEventListener('input', sync);
  const step = v => { const r = $('#rng'); r.value = Math.min(10, Math.max(0, Number(r.value) + v)); sync() };
  $('#mn').addEventListener('click', () => step(-.5)); $('#pl').addEventListener('click', () => step(.5));
  $('#save').addEventListener('click', save);
  $('#del')?.addEventListener('click', unrate);
  $('#rmw')?.addEventListener('click', removeWine);
  if (!$('#sheet').open) $('#sheet').showModal();
}
function markDirty() {
  const m = rt(st.open, me), d = st.draft, e = $('#uns'); if (!e || !d) return;
  const dirty = !m || m.s !== d.s || (m.note || '') !== d.note || String(m.y || '') !== String(d.y);
  e.textContent = !m ? 'Aún sin guardar' : dirty ? 'Cambios sin guardar' : 'Guardada el ' + day(m.t);
}
function renderOther() {
  const e = $('#oth'); if (!e || !st.open) return;
  const o = other(me), r = rt(st.open, o);
  e.innerHTML = r ? `<label>${P[o]}</label><div class="v">${num(r.s)}</div>${r.note ? `<p>${esc(r.note)}</p>` : ''}<small>${r.y ? 'Añada ' + esc(r.y) + ' · ' : ''}${esc(day(r.t))}</small>` : `<label>${P[o]}</label><small>Todavía no lo ha puntuado.</small>`;
}
const rref = (id, who) => api.doc(fs, 'ratings', `${id}__${who}`);
function save() {
  if (!fs) { toast('Falta conectar la base de datos'); return }
  const d = st.draft, id = st.open, who = me;
  const y = String(d.y || '').replace(/\D/g, '').slice(0, 4);
  // Firestore guarda primero en el móvil y lo envía en cuanto hay conexión
  api.setDoc(rref(id, who), { w: id, who, s: d.s, note: String(d.note || '').slice(0, 1000), y, t: Date.now() }).catch(fail);
  toast(`Nota guardada: ${num(d.s)}`); $('#sheet').close();
}
function unrate() {
  if (!fs) return;
  api.deleteDoc(rref(st.open, me)).catch(fail);
  toast('Nota quitada'); $('#sheet').close();
}
function removeWine() {
  const id = st.open, b = $('#rmw');
  if (!fs) return;
  if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Pulsa otra vez para borrarlo'; return }
  api.deleteDoc(api.doc(fs, 'wines', id)).catch(fail);
  for (const w of ['hernan', 'baron']) if (rt(id, w)) api.deleteDoc(rref(id, w)).catch(fail);
  toast('Vino borrado'); $('#sheet').close();
}
function fail(e) {
  console.error(e);
  toast(e?.code === 'permission-denied' ? 'La base de datos ha rechazado el cambio' : 'No se pudo guardar. Inténtalo otra vez.');
}
$('#sheet').addEventListener('close', () => { st.open = null; st.draft = null });
for (const d of ['#sheet', '#add', '#who']) $(d).addEventListener('click', e => {
  if (e.target === e.currentTarget && d !== '#who') e.currentTarget.close();
  if (e.target.closest('[data-close]')) e.target.closest('dialog').close();
});

/* ---------- añadir vino ---------- */
$('#addbtn').addEventListener('click', () => {
  const ws = all();
  $('#bodegas').innerHTML = [...new Set(ws.map(w => w.b))].sort((a, b) => a.localeCompare(b, 'es')).map(b => `<option value="${esc(b)}">`).join('');
  $('#zonas').innerHTML = [...new Set(ws.map(w => w.r).concat(['Toro', 'Priorat', 'Bierzo', 'Jumilla', 'Penedès', 'Cava', 'Montsant']))].sort((a, b) => a.localeCompare(b, 'es')).map(z => `<option value="${esc(z)}">`).join('');
  if (!$('#ar').value) $('#ar').value = st.tab === 'ribera' ? 'Ribera del Duero' : st.tab === 'rioja' ? 'Rioja' : '';
  if (st.tab === 'blancos') $('#ac').value = 'B';
  $('#add').showModal();
});
$('#addf').addEventListener('submit', e => {
  e.preventDefault();
  const n = $('#an').value.trim(), b = $('#ab').value.trim(), r = $('#ar').value.trim(), c = $('#ac').value;
  if (!n || !b || !r) { toast('Rellena nombre, bodega y zona'); return }
  if (!fs) { toast('Falta conectar la base de datos'); return }
  const dup = all().find(w => norm(w.n) === norm(n) && norm(w.b) === norm(b));
  if (dup) { $('#add').close(); openSheet(dup.id); toast('Ese vino ya está en la lista'); return }
  const id = 'u-' + norm(b + '-' + n).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) + '-' + Math.random().toString(36).slice(2, 6);
  api.setDoc(api.doc(fs, 'wines', id), { n: n.slice(0, 120), b: b.slice(0, 80), r: r.slice(0, 60), c, by: me || '', t: Date.now() }).catch(fail);
  if (!custom.some(w => w.id === id)) custom = custom.concat([{ id, n, b, r, c, u: 1 }]);
  $('#addf').reset(); $('#add').close(); toast('Vino añadido');
  render(); openSheet(id);
});

/* ---------- datos compartidos (Firebase) ---------- */
async function connect() {
  if (!firebaseConfig) { setLive('none'); return }
  try {
    api = await import('./vendor/firebase.js');
    const app = api.initializeApp(firebaseConfig);
    try { fs = api.initializeFirestore(app, { localCache: api.persistentLocalCache({ tabManager: api.persistentMultipleTabManager() }) }) }
    catch (e) { fs = api.initializeFirestore(app, {}) }
  } catch (e) { console.error(e); setLive('err'); return }
  let timer = setTimeout(() => { if (dbState === 'wait') setLive('off') }, 10000);
  const live = meta => {
    pending = meta.hasPendingWrites;
    if (!meta.fromCache) { clearTimeout(timer); setLive('on') }
    else if (dbState === 'on' && !navigator.onLine) setLive('off');
    else if (dbState === 'on') setLive('on');
  };
  api.onSnapshot(api.collection(fs, 'ratings'), { includeMetadataChanges: true }, s => {
    const n = {};
    s.docs.forEach(d => {
      const x = d.data() || {};
      if (!P[x.who] || typeof x.w !== 'string' || typeof x.s !== 'number' || x.s < 0 || x.s > 10) return;
      (n[x.w] = n[x.w] || {})[x.who] = { s: x.s, note: typeof x.note === 'string' ? x.note : '', y: typeof x.y === 'string' ? x.y : '', t: typeof x.t === 'number' ? x.t : 0 };
    });
    R = n; live(s.metadata); refresh();
  }, e => { console.error(e); clearTimeout(timer); setLive('err') });
  api.onSnapshot(api.collection(fs, 'wines'), s => {
    custom = s.docs.map(d => { const x = d.data() || {}; return typeof x.n === 'string' && typeof x.b === 'string' ? { id: d.id, n: x.n, b: x.b, r: typeof x.r === 'string' ? x.r : 'Otra', c: COL[x.c] ? x.c : 'T', u: 1 } : null }).filter(Boolean);
    refresh();
  }, e => console.error(e));
  addEventListener('offline', () => setLive('off'));
  addEventListener('online', () => { if (dbState === 'off') setLive('wait'); clearTimeout(timer); timer = setTimeout(() => { if (dbState === 'wait') setLive('off') }, 10000) });
}
function refresh() {
  $('#tot').textContent = `${all().length} vinos`;
  render();
  if (st.open && $('#sheet').open) { renderOther(); markDirty() }
}

/* ---------- arranque ---------- */
async function start() {
  st.filt = store.get('vino.filt') || 'all'; st.sort = store.get('vino.sort') || 'bodega';
  $('#filt').value = st.filt; $('#sort').value = st.sort;
  if (!$('#filt').value) { st.filt = 'all'; $('#filt').value = 'all' }
  if (!$('#sort').value) { st.sort = 'bodega'; $('#sort').value = 'bodega' }
  document.querySelectorAll('[data-me]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.me === me)));
  const h = location.hash.slice(1); st.tab = TABS.includes(h) ? h : 'rioja';
  render(); renderInstall();
  connect();
  try { const r = await fetch('wines.json'); base = await r.json() }
  catch (e) { $('#list').innerHTML = '<p class="empty">No se pudo cargar el catálogo. Vuelve a abrir la app.</p>'; return }
  $('#tot').textContent = `${all().length} vinos`;
  render();
  if (!me) $('#who').showModal();
}
start();

if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(e => console.error(e)));
