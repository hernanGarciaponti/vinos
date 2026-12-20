import { firebaseConfig } from './config.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const P = { hernan: 'Hernán', baron: 'Baron' };
const K = { hernan: 'h', baron: 'b' };
const COL = { T: 'Tinto', B: 'Blanco', R: 'Rosado' };
const TABS = ['rioja', 'ribera', 'blancos', 'todos', 'probados', 'ranking'];
const num = v => v == null ? '–' : Number(v).toLocaleString('es-ES', { maximumFractionDigits: 1 });
const day = t => t ? new Date(t).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const other = w => w === 'hernan' ? 'baron' : 'hernan';
const store = {
  get: k => { try { return localStorage.getItem(k) } catch (e) { return null } },
  set: (k, v) => { try { localStorage.setItem(k, v) } catch (e) {} }
};

let base = [], custom = [], R = {}, api = null, fs = null, dbState = 'wait', pending = false;
let TH = {}, THm = {}, PR = {}, ph = [], unPh = null, prDirty = false, pv = null;
const validImg = s => typeof s === 'string' && s.length < 700000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s);
const eur = v => v == null ? '' : Number(v).toLocaleString('es-ES', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' €';
const pic = (w, cls = '') => {
  const t = TH[w.id]; if (!t) return bottle(w, cls);
  const u = CUT.get(t); if (u === undefined) cutBg(t);
  return `<img class="ph ${cls}${u ? ' cut' : ''}" data-th="${esc(w.id)}" src="${u || t}" alt="" decoding="async">`;
};
// Quitar el fondo liso (blanco o claro) de las fotos de botella, para que solo quede la botella.
// Se hace en el móvil al mostrar la foto; en la base de datos se guarda la foto normal.
const CUT = new Map();
function cutBg(src) {
  if (CUT.has(src)) return;
  CUT.set(src, null);
  loadImg(src).then(im => {
    const W = im.width || im.naturalWidth, H = im.height || im.naturalHeight;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
    const img = x.getImageData(0, 0, W, H), p = img.data, N = W * H;
    // Color de fondo: el más claro de las cuatro esquinas
    const at = (i, j) => (j * W + i) * 4;
    const bg = [at(1, 1), at(W - 2, 1), at(1, H - 2), at(W - 2, H - 2)].map(k => [p[k], p[k + 1], p[k + 2]]).sort((a, b) => (b[0] + b[1] + b[2]) - (a[0] + a[1] + a[2]))[0];
    if (bg[0] + bg[1] + bg[2] < 540) { CUT.set(src, ''); return }
    const T1 = 22, T2 = 64, dist = k => Math.hypot(p[k] - bg[0], p[k + 1] - bg[1], p[k + 2] - bg[2]);
    const seen = new Uint8Array(N), q = new Int32Array(N); let qh = 0, qt = 0;
    const push = n => { if (!seen[n] && dist(n * 4) < T2) { seen[n] = 1; q[qt++] = n } };
    for (let i = 0; i < W; i++) { push(i); push((H - 1) * W + i) }
    for (let j = 0; j < H; j++) { push(j * W); push(j * W + W - 1) }
    while (qh < qt) { const n = q[qh++], i = n % W; if (i > 0) push(n - 1); if (i < W - 1) push(n + 1); if (n >= W) push(n - W); if (n < N - W) push(n + W) }
    const frac = qt / N;
    if (frac < 0.12 || frac > 0.9) { CUT.set(src, ''); return }
    for (let n = 0; n < N; n++) {
      if (!seen[n]) continue;
      const k = n * 4, d = dist(k), a = d <= T1 ? 0 : (d - T1) / (T2 - T1);
      if (a <= 0) { p[k + 3] = 0; continue }
      // quitar el halo claro del borde
      for (let ch = 0; ch < 3; ch++) p[k + ch] = Math.max(0, Math.min(255, (p[k + ch] - bg[ch] * (1 - a)) / a));
      p[k + 3] = Math.round(255 * a);
    }
    // suavizar el borde de la botella
    for (let n = W; n < N - W; n++) {
      const k = n * 4; if (p[k + 3] !== 255) continue;
      if (p[k - 1] === 0 || p[k + 7] === 0 || p[k - W * 4 + 3] === 0 || p[k + W * 4 + 3] === 0) p[k + 3] = 170;
    }
    // recortar a la botella
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (p[(j * W + i) * 4 + 3] > 60) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j }
    if (x1 < 0) { CUT.set(src, ''); return }
    x.putImageData(img, 0, 0);
    const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
    o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
    o.toBlob(b => {
      if (!b) { CUT.set(src, ''); return }
      const u = URL.createObjectURL(b); CUT.set(src, u);
      document.querySelectorAll('img[data-th]').forEach(e => { if (TH[e.dataset.th] === src) { e.src = u; e.classList.add('cut') } });
    }, 'image/png');
  }).catch(() => CUT.set(src, ''));
}
function wrap(t, n) {
  const out = []; let l = '';
  for (const x of String(t).split(/\s+/)) { if ((l + ' ' + x).trim().length > n && l) { out.push(l); l = x } else l = (l + ' ' + x).trim() }
  if (l) out.push(l);
  return out.length > 3 ? out.slice(0, 2).concat([out.slice(2).join(' ').slice(0, n - 1) + '…']) : out;
}
function gimg(w) {
  const q = w.n + (norm(w.n).includes(norm(w.b)) ? '' : ' ' + w.b) + ' botella vino';
  return 'https://www.google.com/search?tbm=isch&q=' + encodeURIComponent(q);
}
const svgi = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  search: svgi('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
  paste: svgi('<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4.5V3h6v1.5M9 10h6M9 14h4"/>'),
  cam: svgi('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
  del: svgi('<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>'),
};
function bottle(w, cls) {
  const c = ['T', 'B', 'R'].includes(w.c) ? w.c : 'T', cap = { T: '#150a0d', B: '#c4a14a', R: '#d9d4cc' }[c];
  const lines = wrap(w.n, 11), fz = lines.some(x => x.length > 9) ? 8.6 : 9.6, y0 = 214 - (lines.length - 1) * fz * 0.55;
  return `<svg class="ph bt ${cls}" viewBox="0 0 100 300" aria-hidden="true">
<path d="M41 10h18v82c0 18 23 27 23 52v136a10 10 0 0 1-10 10H28a10 10 0 0 1-10-10V144c0-25 23-34 23-52z" fill="url(#g${c})"/>
<rect x="40" y="9" width="20" height="50" rx="2" fill="${cap}"/><rect x="40" y="52" width="20" height="3" fill="#000" opacity=".25"/>
<rect x="24" y="150" width="5" height="128" rx="2.5" fill="#fff" opacity=".13"/>
<rect x="21" y="168" width="58" height="92" rx="1.5" fill="#fbf9f5"/>
<text x="50" y="182" font-size="6.2" fill="#b3261e" text-anchor="middle" font-family="Inter,Arial,sans-serif" letter-spacing=".3">${esc(w.r.toUpperCase().slice(0, 16))}</text>
<path d="M27 189h46" stroke="#d8cfc6" stroke-width=".7"/>
${lines.map((l, i) => `<text x="50" y="${(y0 + i * fz * 1.1).toFixed(1)}" font-size="${fz}" fill="#2a1b1f" text-anchor="middle" font-family="'DM Serif Display',Georgia,serif">${esc(l)}</text>`).join('')}
<text x="50" y="252" font-size="5.2" fill="#6d5d62" text-anchor="middle" font-family="Inter,Arial,sans-serif">${esc(w.b.slice(0, 22))}</text>
</svg>`;
}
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
  if (tab === 'ribera') return w.r === 'Ribera del Duero' || w.r === 'Sardón de Duero' || (w.r === 'Castilla y León' && w.c === 'T');
  if (tab === 'blancos') return w.c === 'B';
  if (tab === 'probados') return !!rt(w.id, me || 'hernan');
  return true;
}
function subOptions() {
  const t = st.tab, ws = all().filter(w => inTab(w, t));
  if (t === 'probados') { const o = P[other(me || 'hernan')]; return [['all', 'Todos los míos'], ['p:both', 'También los probó ' + o], ['p:solo', 'Solo yo']] }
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
  if (st.sub === 'p:both') ws = ws.filter(w => rt(w.id, ot));
  if (st.sub === 'p:solo') ws = ws.filter(w => !rt(w.id, ot));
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
  const pr = PR[w.id], price = pr ? [pr.copa != null ? 'copa ' + eur(pr.copa) : '', pr.botella != null ? 'botella ' + eur(pr.botella) : ''].filter(Boolean).join(' · ') : '';
  return `<button class="row" data-id="${esc(w.id)}">${pic(w)}<span class="tx"><span class="nm">${esc(w.n)}</span><span class="mt">${esc(meta)}${w.u ? ' · añadido' : ''}</span>${price ? `<span class="mp">${esc(price)}</span>` : ''}</span><span class="scs">${pill(w.id, 'hernan')}${pill(w.id, 'baron')}</span></button>`;
}
function renderList() {
  if (!base.length) return;
  const ws = filtered();
  const nH = ws.filter(w => rt(w.id, 'hernan')).length, nB = ws.filter(w => rt(w.id, 'baron')).length;
  $('#sum').innerHTML = `<b>${ws.length}</b> vinos · <span class="h">Hernán ${nH}</span> · <span class="b">Baron ${nB}</span> puntuados`;
  if (!ws.length) { $('#list').innerHTML = st.tab === 'probados' && !st.q && st.sub === 'all' && st.filt === 'all' ? `<p class="empty">Aún no has puntuado ningún vino. Cuando pongas nota a uno, aparecerá aquí.</p>` : `<p class="empty">Nada por aquí. Prueba otra búsqueda o añade el vino con el botón de abajo.</p>`; return }
  const sort = st.tab === 'probados' && st.sort === 'bodega' ? 'recent' : st.sort;
  let h = '';
  if (sort === 'bodega') {
    const g = new Map(); ws.forEach(w => { if (!g.has(w.b)) g.set(w.b, []); g.get(w.b).push(w) });
    [...g.keys()].sort((a, b) => a.localeCompare(b, 'es')).forEach(b => { const l = g.get(b); h += `<div class="grp"><h2>${esc(b)}</h2><span>${l.length} ${l.length === 1 ? 'vino' : 'vinos'}</span></div>` + l.map(w => row(w, false)).join('') });
  } else {
    const key = sort === 'avg' ? w => avg(w.id)
      : sort === 'recent' ? w => Math.max(rt(w.id, 'hernan')?.t || 0, rt(w.id, 'baron')?.t || 0) || null
      : w => rt(w.id, sort)?.s ?? null;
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
  document.documentElement.dataset.tab = st.tab;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', st.tab === 'blancos' ? '#4d380b' : ['ranking', 'todos', 'probados'].includes(st.tab) ? '#4c1a15' : '#3f0a1b');
  const rk = st.tab === 'ranking';
  document.querySelectorAll('#tabs a').forEach(a => { if (a.getAttribute('href') === '#' + st.tab) { a.setAttribute('aria-current', 'page'); const t = $('#tabs'); t.scrollTo({ left: a.offsetLeft - (t.clientWidth - a.offsetWidth) / 2, behavior: 'smooth' }) } else a.removeAttribute('aria-current') });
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
  st.draft = d; prDirty = false;
  $('#sheetIn').innerHTML =
    `<div class="hero"><button class="x" data-close aria-label="Cerrar">×</button>
      <div class="stage"><span id="shpic">${pic(w, 'lg')}</span></div>
      <div class="ht"><span class="eyebrow">${esc(COL[w.c] || '')} · ${esc(w.r)}</span><h2>${esc(w.n)}</h2><p>${esc(w.b)}</p></div>
      <div class="hsc">${pill(w.id, 'hernan')}${pill(w.id, 'baron')}</div>
      <input type="file" id="bf" class="vh" accept="image/*" tabindex="-1" aria-hidden="true">
      <div class="bta"><a class="ic" id="gimg" href="${esc(gimg(w))}" target="_blank" rel="noopener">${IC.search}<span>Buscar foto</span></a><button class="ic" id="bfpaste">${IC.paste}<span>Pegar foto</span></button><button class="ic" id="bfbtn">${IC.cam}<span>${TH[w.id] ? 'Cambiar foto' : 'Poner foto'}</span></button>${TH[w.id] ? `<button class="ic" id="bfdel">${IC.del}<span>Quitar</span></button>` : ''}</div>
    </div>
    <div class="box ${K[me]}"><label for="rng">Tu nota · ${P[me]}</label>
      <div class="big"><button type="button" id="mn" aria-label="Bajar medio punto">−</button><output id="out">${num(d.s)}</output><button type="button" id="pl" aria-label="Subir medio punto">+</button></div>
      <input type="range" id="rng" min="0" max="10" step="0.5" value="${Number(d.s)}">
      <div class="unsaved" id="uns"></div>
      <div class="two"><div><label for="txt">Notas de cata</label><textarea id="txt" maxlength="1000" placeholder="Qué te pareció, con qué lo tomaste…"></textarea></div>
      <div><label for="yr">Añada</label><input id="yr" inputmode="numeric" maxlength="4" placeholder="2019" autocomplete="off"></div></div>
      <div class="acts"><button class="btn" id="save">${mine ? 'Actualizar nota' : 'Guardar nota'}</button>${mine ? '<button class="ghost" id="del">Quitar mi nota</button>' : ''}</div>
    </div>
    <div class="box ${K[o]} oth" id="oth"></div>
    <div class="box n"><label>Precio</label>
      <div class="two2"><div><label class="lb" for="pc">Por copa (€)</label><input id="pc" inputmode="decimal" placeholder="4,50" autocomplete="off"></div>
      <div><label class="lb" for="pb">La botella (€)</label><input id="pb" inputmode="decimal" placeholder="22" autocomplete="off"></div></div>
      <div class="acts"><button class="ghost" id="prsave">Guardar precio</button></div><small id="prinfo"></small>
    </div>
    <div class="box n"><label>Fotos de cuando lo tomamos</label>
      <div class="phs" id="phs"></div><small id="phinfo"></small>
      <input type="file" id="pf" class="vh" accept="image/*" multiple tabindex="-1" aria-hidden="true">
      <div class="acts"><button class="btn" id="pfbtn">+ Subir fotos</button></div>
    </div>
    ${w.u ? `<button class="rmw" id="rmw">Borrar este vino de la lista</button>` : ''}`;
  $('#txt').value = d.note; $('#yr').value = d.y;
  renderOther(); markDirty(); fillPrice(); fillRange();
  const sync = () => { st.draft = { s: Number($('#rng').value), note: $('#txt').value, y: $('#yr').value }; $('#out').textContent = num(st.draft.s); fillRange(); markDirty() };
  $('#rng').addEventListener('input', sync); $('#txt').addEventListener('input', sync); $('#yr').addEventListener('input', sync);
  const step = v => { const r = $('#rng'); r.value = Math.min(10, Math.max(0, Number(r.value) + v)); sync() };
  $('#mn').addEventListener('click', () => step(-.5)); $('#pl').addEventListener('click', () => step(.5));
  $('#save').addEventListener('click', save);
  $('#del')?.addEventListener('click', unrate);
  $('#rmw')?.addEventListener('click', removeWine);
  $('#prsave').addEventListener('click', savePrice);
  for (const i of ['#pc', '#pb']) $(i).addEventListener('input', () => { prDirty = true });
  $('#pfbtn').addEventListener('click', () => $('#pf').click());
  $('#bfbtn').addEventListener('click', () => $('#bf').click());
  $('#bfpaste').addEventListener('click', pasteBottle);
  $('#bf').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) bottlePhoto(f) });
  $('#bfdel')?.addEventListener('click', () => { if (!fs) return; api.deleteDoc(api.doc(fs, 'thumbs', id)).catch(fail); delete TH[id]; delete THm[id]; openSheet(id, st.draft); scheduleRefresh(); toast('Vuelve a salir la botella dibujada') });
  $('#pf').addEventListener('change', e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) addPhotos(f) });
  $('#phs').addEventListener('click', e => { const b = e.target.closest('[data-pi]'); if (b) openPhoto(Number(b.dataset.pi)) });
  watchPhotos(id);
  if (!$('#sheet').open) $('#sheet').showModal();
}

/* ---------- precio ---------- */
function fillPrice() {
  if (!$('#pc') || prDirty) return;
  const p = PR[st.open], f = v => v == null ? '' : String(v).replace('.', ',');
  $('#pc').value = f(p?.copa); $('#pb').value = f(p?.botella);
  $('#prinfo').textContent = p ? `Lo puso ${P[p.by] || 'alguien'}${p.t ? ' el ' + day(p.t) : ''}. Lo veis los dos.` : 'Aún sin precio. Lo que pongas lo veréis los dos.';
}
function parseEur(v) {
  v = String(v || '').replace(/[\s€]/g, '').replace(',', '.');
  if (!v) return null;
  const n = Number(v);
  return isFinite(n) && n >= 0 && n < 100000 ? Math.round(n * 100) / 100 : NaN;
}
function savePrice() {
  if (!fs) { toast('Falta conectar la base de datos'); return }
  const c = parseEur($('#pc').value), b = parseEur($('#pb').value);
  if (Number.isNaN(c) || Number.isNaN(b)) { toast('Escribe solo el número, por ejemplo 4,50'); return }
  const ref = api.doc(fs, 'prices', st.open);
  if (c == null && b == null) api.deleteDoc(ref).catch(fail);
  else api.setDoc(ref, { copa: c, botella: b, by: me, t: Date.now() }).catch(fail);
  prDirty = false; toast('Precio guardado');
}

/* ---------- fotos ---------- */
function watchPhotos(id) {
  if (unPh) { unPh(); unPh = null }
  ph = []; renderPhotos();
  if (!fs) return;
  unPh = api.onSnapshot(api.query(api.collection(fs, 'photos'), api.where('w', '==', id)), s => {
    ph = s.docs.map(d => { const x = d.data() || {}; return validImg(x.img) && P[x.who] ? { id: d.id, w: id, who: x.who, img: x.img, t: typeof x.t === 'number' ? x.t : 0 } : null })
      .filter(Boolean).sort((a, b) => b.t - a.t);
    renderPhotos();
  }, e => { console.error(e); const i = $('#phinfo'); if (i) i.textContent = 'No se pueden leer las fotos. Revisa que las reglas nuevas de Firestore estén publicadas.' });
}
function renderPhotos() {
  const e = $('#phs'), i = $('#phinfo'); if (!e) return;
  e.innerHTML = ph.map((p, n) => `<button class="pt" data-pi="${n}" aria-label="Ver foto de ${P[p.who]}"><img src="${p.img}" alt="" decoding="async"></button>`).join('');
  if (i && !i.dataset.busy) i.textContent = ph.length ? `${ph.length} ${ph.length === 1 ? 'foto' : 'fotos'}. Toca una para verla en grande.` : 'Todavía no hay fotos de este vino.';
}
async function loadImg(src) {
  if (src instanceof Blob && self.createImageBitmap) { try { return await createImageBitmap(src, { imageOrientation: 'from-image' }) } catch (e) {} }
  return new Promise((ok, ko) => {
    const url = src instanceof Blob ? URL.createObjectURL(src) : src, im = new Image();
    im.onload = () => { ok(im); if (src instanceof Blob) URL.revokeObjectURL(url) };
    im.onerror = () => ko(new Error('imagen no válida')); im.src = url;
  });
}
function jpeg(img, w, h, sx, sy, sw, sh, q) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
  x.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  return c.toDataURL('image/jpeg', q);
}
const dims = im => [im.width || im.naturalWidth, im.height || im.naturalHeight];
// Foto de botella: entera (sin recortar), con margen del color del fondo de la propia foto
function fitThumb(im) {
  const [W, H] = dims(im), tw = 120, th = 260, k = Math.min((tw - 8) / W, (th - 8) / H), w = Math.round(W * k), h = Math.round(H * k);
  const c = document.createElement('canvas'); c.width = tw; c.height = th;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(im, 0, 0, W, H, 0, 0, w, h);
  const [r, g, b] = x.getImageData(1, 1, 1, 1).data;
  x.fillStyle = `rgb(${r},${g},${b})`; x.fillRect(0, 0, tw, th);
  x.drawImage(im, 0, 0, W, H, (tw - w) / 2, (th - h) / 2, w, h);
  let q = 0.8, out;
  do { out = c.toDataURL('image/jpeg', q); q -= 0.08 } while (out.length > 28000 && q > 0.3);
  return out;
}
function makeThumb(im) {
  const [W, H] = dims(im), tw = 120, th = 260, k = Math.max(tw / W, th / H), sw = tw / k, sh = th / k;
  let q = 0.72, out;
  do { out = jpeg(im, tw, th, (W - sw) / 2, (H - sh) / 2, sw, sh, q); q -= 0.08 } while (out.length > 28000 && q > 0.3);
  return out;
}
async function prepPhoto(file) {
  const im = await loadImg(file), [W, H] = dims(im);
  let max = 1280, q = 0.72, out;
  do {
    const k = Math.min(1, max / Math.max(W, H));
    out = jpeg(im, Math.round(W * k), Math.round(H * k), 0, 0, W, H, q);
    max = Math.round(max * 0.85); q = Math.max(0.5, q - 0.06);
  } while (out.length > 600000 && max > 400);
  return { img: out, thumb: makeThumb(im) };
}
const setThumb = (w, img, p, manual) => api.setDoc(api.doc(fs, 'thumbs', w), { w, img, p, manual, t: Date.now() }).catch(fail);
async function addPhotos(files) {
  if (!fs) { toast('Falta conectar la base de datos'); return }
  const id = st.open, who = me, info = $('#phinfo'), btn = $('#pfbtn');
  btn.disabled = true; info.dataset.busy = '1';
  let ok = 0;
  for (const [n, f] of files.entries()) {
    info.textContent = `Preparando foto ${n + 1} de ${files.length}…`;
    try {
      const { img, thumb } = await prepPhoto(f);
      const pid = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      api.setDoc(api.doc(fs, 'photos', pid), { w: id, who, img, t: Date.now() }).catch(fail);
      ok++;
    } catch (e) { console.error(e); toast('No se pudo leer una de las fotos') }
  }
  delete info.dataset.busy; btn.disabled = false;
  renderPhotos(); refreshPic();
  if (ok) toast(ok === 1 ? 'Foto subida' : `${ok} fotos subidas`);
}
async function bottlePhoto(file) {
  if (!fs) { toast('Falta conectar la base de datos'); return }
  const id = st.open;
  try {
    const t = fitThumb(await loadImg(file));
    setThumb(id, t, 'botella', true); TH[id] = t; THm[id] = { p: 'botella', manual: true };
    if (st.open === id) openSheet(id, st.draft);
    scheduleRefresh(); toast('Foto de la botella puesta');
  } catch (e) { console.error(e); toast('No se pudo leer la foto') }
}
// Pegar una foto copiada (mantener pulsado → Copiar) sin guardarla en el carrete
async function pasteBottle() {
  if (!navigator.clipboard?.read) { toast('Este navegador no deja pegar fotos. Usa «Poner foto».'); return }
  try {
    for (const it of await navigator.clipboard.read()) {
      const t = it.types.find(x => x.startsWith('image/'));
      if (t) return bottlePhoto(await it.getType(t));
    }
    toast('No hay ninguna foto copiada. Mantén pulsada la foto y toca «Copiar».');
  } catch (e) { console.warn(e); toast('No se pudo pegar. Mantén pulsada la foto, toca «Copiar» y vuelve a probar.') }
}
// En ordenador también vale Ctrl+V / Cmd+V con la ficha abierta
document.addEventListener('paste', e => {
  if (!$('#sheet').open || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) return;
  const f = [...(e.clipboardData?.files || [])].find(x => x.type.startsWith('image/'));
  if (f) { e.preventDefault(); bottlePhoto(f) }
});
function refreshPic() { const w = byId(st.open), e = $('#shpic'); if (w && e) e.innerHTML = pic(w, 'lg') }
function openPhoto(i) {
  const p = ph[i]; if (!p) return;
  pv = p;
  $('#pvimg').src = p.img;
  $('#pvcap').textContent = `${P[p.who]} · ${day(p.t)}`;
  const del = $('#pvdel'); del.dataset.sure = ''; del.textContent = 'Borrar foto';
  $('#pvcov').hidden = THm[p.w]?.p === p.id;
  $('#pv').showModal();
}
$('#pvcov').addEventListener('click', async () => {
  if (!pv || !fs) return;
  try { const t = makeThumb(await loadImg(pv.img)); setThumb(pv.w, t, pv.id, true); TH[pv.w] = t; THm[pv.w] = { p: pv.id, manual: true }; refreshPic(); $('#pvcov').hidden = true; toast('Ahora esta foto sale junto al nombre') }
  catch (e) { fail(e) }
});
$('#pvdel').addEventListener('click', async () => {
  const b = $('#pvdel'); if (!pv || !fs) return;
  if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Pulsa otra vez para borrarla'; return }
  const p = pv; $('#pv').close();
  api.deleteDoc(api.doc(fs, 'photos', p.id)).catch(fail);
  if (THm[p.w]?.p === p.id) {
    const rest = ph.filter(x => x.id !== p.id);
    if (rest.length) { try { const t = makeThumb(await loadImg(rest[0].img)); setThumb(p.w, t, rest[0].id, false); TH[p.w] = t; THm[p.w] = { p: rest[0].id, manual: false } } catch (e) { fail(e) } }
    else { api.deleteDoc(api.doc(fs, 'thumbs', p.w)).catch(fail); delete TH[p.w]; delete THm[p.w] }
  }
  refreshPic(); toast('Foto borrada');
});

function fillRange() { const r = $('#rng'); if (r) r.style.setProperty('--p', (r.value * 10) + '%') }
function markDirty() {
  const m = rt(st.open, me), d = st.draft, e = $('#uns'); if (!e || !d) return;
  const dirty = !m || m.s !== d.s || (m.note || '') !== d.note || String(m.y || '') !== String(d.y);
  e.textContent = !m ? 'Aún sin guardar' : dirty ? 'Cambios sin guardar' : 'Guardada el ' + day(m.t);
}
function renderOther() {
  const e = $('#oth'); if (!e || !st.open) return;
  const o = other(me), r = rt(st.open, o);
  const hs = $('.hsc'); if (hs) hs.innerHTML = pill(st.open, 'hernan') + pill(st.open, 'baron');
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
  if (PR[id]) api.deleteDoc(api.doc(fs, 'prices', id)).catch(fail);
  if (TH[id]) api.deleteDoc(api.doc(fs, 'thumbs', id)).catch(fail);
  for (const p of ph) api.deleteDoc(api.doc(fs, 'photos', p.id)).catch(fail);
  for (const w of ['hernan', 'baron']) if (rt(id, w)) api.deleteDoc(rref(id, w)).catch(fail);
  toast('Vino borrado'); $('#sheet').close();
}
function fail(e) {
  console.error(e);
  toast(e?.code === 'permission-denied' ? 'La base de datos lo ha rechazado: revisa que las reglas nuevas estén publicadas' : 'No se pudo guardar. Inténtalo otra vez.');
}
$('#sheet').addEventListener('close', () => { st.open = null; st.draft = null; if (unPh) { unPh(); unPh = null } ph = []; scheduleRefresh() });
for (const d of ['#sheet', '#add', '#who', '#pv']) $(d).addEventListener('click', e => {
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
    R = n; live(s.metadata); scheduleRefresh();
  }, e => { console.error(e); clearTimeout(timer); setLive('err') });
  api.onSnapshot(api.collection(fs, 'wines'), s => {
    custom = s.docs.map(d => { const x = d.data() || {}; return typeof x.n === 'string' && typeof x.b === 'string' ? { id: d.id, n: x.n, b: x.b, r: typeof x.r === 'string' ? x.r : 'Otra', c: COL[x.c] ? x.c : 'T', u: 1 } : null }).filter(Boolean);
    scheduleRefresh();
  }, e => console.error(e));
  api.onSnapshot(api.collection(fs, 'thumbs'), s => {
    const m = {}, mm = {};
    s.docs.forEach(d => { const x = d.data() || {}; if (validImg(x.img)) { m[d.id] = x.img; mm[d.id] = { p: typeof x.p === 'string' ? x.p : '', manual: !!x.manual } } });
    TH = m; THm = mm; scheduleRefresh(); refreshPic();
  }, e => console.error(e));
  api.onSnapshot(api.collection(fs, 'prices'), s => {
    const m = {}, ok = v => v === null || (typeof v === 'number' && v >= 0 && v < 100000);
    s.docs.forEach(d => { const x = d.data() || {}; if (ok(x.copa ?? null) && ok(x.botella ?? null)) m[d.id] = { copa: x.copa ?? null, botella: x.botella ?? null, by: P[x.by] ? x.by : '', t: typeof x.t === 'number' ? x.t : 0 } });
    PR = m; scheduleRefresh(); fillPrice();
  }, e => console.error(e));
  addEventListener('offline', () => setLive('off'));
  addEventListener('online', () => { if (dbState === 'off') setLive('wait'); clearTimeout(timer); timer = setTimeout(() => { if (dbState === 'wait') setLive('off') }, 10000) });
}
let rq = 0;
function scheduleRefresh() { if (!rq) rq = requestAnimationFrame(() => { rq = 0; refresh() }) }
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

const VERSION = 'v14';
$('#ver').textContent = `Versión ${VERSION}`;
// Buscar actualizaciones al abrir la app y cada vez que vuelve a primer plano; si hay una nueva, recargar solo.
if ('serviceWorker' in navigator) addEventListener('load', async () => {
  const had = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !reloaded) { reloaded = true; location.reload() } });
  try {
    const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    const check = () => reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check() });
    setInterval(check, 30 * 60 * 1000);
  } catch (e) { console.error(e) }
});
