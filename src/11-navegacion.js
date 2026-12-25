/* ---------- vista ---------- */
// La barra de pestañas solo se recoloca cuando cambia la pestaña, nunca porque lleguen datos,
// y nunca mientras el dedo la está moviendo (antes volvía al principio al arrancar la app)
let tabAt = '', tabTouch = 0;
{ const t = $('#tabs'); if (t) { for (const ev of ['touchstart', 'pointerdown', 'wheel']) t.addEventListener(ev, () => { tabTouch = Date.now() }, { passive: true }); t.addEventListener('scroll', () => { if (Date.now() - tabTouch < 1500) tabTouch = Date.now() }, { passive: true }) } }
// En ordenador: la rueda del ratón mueve la barra de lado, se puede arrastrar con el ratón y se ve difuminado el lado que tiene más pestañas
{ const t = $('#tabs'); if (t) {
  const edge = () => { const o = t.scrollWidth - t.clientWidth > 2; t.classList.toggle('ovl', o && t.scrollLeft > 2); t.classList.toggle('ovr', o && t.scrollLeft < t.scrollWidth - t.clientWidth - 2) };
  t.addEventListener('scroll', edge, { passive: true }); addEventListener('resize', edge); setTimeout(edge, 300); new ResizeObserver(edge).observe(t);
  t.addEventListener('wheel', e => { if (t.scrollWidth <= t.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; e.preventDefault(); t.scrollLeft += e.deltaY }, { passive: false });
  let dx = null, moved = false;
  t.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || t.scrollWidth <= t.clientWidth) return; dx = { x: e.clientX, l: t.scrollLeft }; moved = false });
  addEventListener('pointermove', e => { if (dx && !(e.buttons & 1)) dx = null; if (!dx) return; const d = e.clientX - dx.x; if (Math.abs(d) > 5) moved = true; if (moved) t.scrollLeft = dx.l - d });
  addEventListener('pointercancel', () => { dx = null }); addEventListener('pointerup', () => { if (dx) setTimeout(() => { moved = false }, 0); dx = null });
  t.addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false } }, true);
} }
// Nombre, dibujo y resumen de cada página
const MI = {
  probados: ['Probados', '<path d="M8 3h8l-1 7a3 3 0 0 1-6 0z"/><path d="M12 13v7M8.5 20.5h7"/>', () => { const n = all().filter(w => rt(w.id, me || 'hernan')).length; return n ? `${n} ${n === 1 ? 'vino puntuado' : 'vinos puntuados'}` : 'Lo que ya habéis catado' }],
  copas: ['Lo más bebido', '<path d="M7 3h10c.8 5 .3 11-5 11S6.200 8 7 3z"/><path d="M6.800 8h10.400M12 14v7M8.500 21h7"/>', () => { const n = copasDe(mesDe(Date.now())).n; return n ? `${cuantas(n)} este mes` : 'Vuestras copas y el resumen del mes' }],
  pasaporte: ['Pasaporte', '<rect x="5" y="3.5" width="14" height="17" rx="2.2"/><circle cx="12" cy="11" r="3.4"/><path d="M8.6 11h6.8M12 7.6c1 1 1.4 2.2 1.4 3.4s-.4 2.4-1.4 3.4c-1-1-1.4-2.2-1.4-3.4s.4-2.4 1.4-3.4zM9 17.5h6"/>', () => { const n = pasStamped(me || 'hernan').size; return n ? `${n} ${n === 1 ? 'vino sellado' : 'vinos sellados'}` : 'Todos los vinos que has probado' }],
  casa: ['Mi bodega', '<path d="M4 11.5 12 5l8 6.5"/><path d="M6.5 10v9.5h11V10"/><path d="M10 19.5v-5h4v5"/>', () => { const n = CASA.filter(x => x.who === me).reduce((a, x) => a + x.n, 0); return n ? `${n} ${n === 1 ? 'botella' : 'botellas'} en tu bodega` : 'Las botellas que tienes guardadas' }],
  pendientes: ['Pendientes', '<path d="M12 4.5l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L4.8 9.8l5-.7z"/>', () => { const n = PEN.filter(x => !x.hecho).length; return n ? `${n} por probar o visitar` : 'Vinos y bodegas por probar' }],
  planes: ['Planes', '<path d="M4 7h16M4 12h16M4 17h10"/><circle cx="18" cy="17" r="2.2"/>', () => 'Qué abro hoy y ruta de bodegas']
};
// Lo mismo para las páginas de las pestañas: en el ordenador salen todas en el panel de la izquierda
const nW = f => () => { const n = all().filter(f).length; return n === 1 ? '1 vino' : `${n} vinos` };
const VID = '<path d="M9.5 3h5M10.5 3v5.2c0 1.3-2.7 1.9-2.7 4.8v6.5A1.5 1.5 0 0 0 9.300 21h5.400a1.500 1.500 0 0 0 1.500-1.500V13c0-2.900-2.700-3.500-2.700-4.800V3"/>';
const COPA = '<path d="M7.500 3h9l-.7 6.200a3.830 3.830 0 0 1-7.600 0z"/><path d="M12 12.600V20M8.500 20.500h7"/>';
const NI = {
  todos: ['Todos los vinos', '<rect x="4" y="4" width="6.500" height="6.500" rx="1.600"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="1.600"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1.600"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1.600"/>', nW(() => true)],
  bodegas: ['Bodegas', '<path d="M3.500 20.500V10L12 4l8.500 6v10.500z"/><path d="M8.500 20.500v-6a3.500 3.500 0 0 1 7 0v6"/>', () => new Set(all().map(w => w.b)).size + ' bodegas'],
  ribera: ['Ribera del Duero', VID, nW(w => w.r === 'Ribera del Duero')],
  rioja: ['Rioja', VID, nW(w => w.r === 'Rioja')],
  blancos: ['Blancos', COPA, nW(w => w.c === 'B')],
  rosados: ['Rosados', COPA, nW(w => w.c === 'R')],
  ranking: ['Ranking', '<path d="M4.500 20.500V13h4.500v7.500M9.700 20.500V6h4.600v14.500M15 20.500V10h4.500v10.500"/>', () => 'Vuestros vinos y bodegas mejor valorados']
};
// Las cuatro secciones del menú y lo que hay dentro de cada una
const GRP = {
  vinos: ['Vinos', { todos: 'Todos', bodegas: 'Bodegas', ribera: 'Ribera', rioja: 'Rioja', blancos: 'Blancos', rosados: 'Rosados' }],
  casa: ['Mi bodega', { casa: 'Mi bodega' }],
  planes: ['Planes', { planes: 'Qué abro y ruta', pendientes: 'Pendientes' }],
  nosotros: ['Nosotros', { ranking: 'Ranking', copas: 'Lo más bebido', probados: 'Probados', pasaporte: 'Pasaporte' }]
};
const grpDe = k => Object.keys(GRP).find(g => k in GRP[g][1]), ORDEN = Object.values(GRP).flatMap(g => Object.keys(g[1])), ultSub = {}; // ultSub: la última página abierta de cada sección, para volver a ella
function navRender() {
  const g = grpDe(st.tab), m = $('#main4'), t = $('#tabs'), sub = Object.entries(GRP[g][1]); ultSub[g] = st.tab;
  const h = Object.entries(GRP).map(([k, [n, s]]) => `<a href="#${ultSub[k] || Object.keys(s)[0]}"${k === g ? ' aria-current="true"' : ''}>${n}</a>`).join('');
  if (m && m._h !== h) { m._h = h; m.innerHTML = h }
  if (t && t.dataset.g !== g) { t.dataset.g = g; t.innerHTML = sub.map(([k, n]) => `<a href="#${k}">${n}</a>`).join(''); t.hidden = sub.length < 2; t.scrollLeft = 0; tabAt = '' }
}
const svgI = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const LIBRA = '<path d="M12 4.500V20M7.500 20h9M4.500 7.500 12 6l7.500 1.500M4.500 7.500 2 13.500a2.700 2.700 0 0 0 5 0zM19.500 7.500 17 13.500a2.700 2.700 0 0 0 5 0z"/>';
const DESK = matchMedia('(min-width:1000px)');
function sideRender() {
  const n = $('#side'); if (!n || !DESK.matches) return;
  const a = k => { const [t, ic] = NI[k] || MI[k]; return `<a href="#${k}"${st.tab === k ? ' aria-current="page"' : ''}>${svgI(ic)}<span>${t}</span></a>` };
  const h = [['Vinos', 'vinos'], ['Mi bodega y planes', 'casa', 'planes'], ['Nosotros', 'nosotros']].map(([t, ...g]) => `<p>${t}</p>` + g.flatMap(k => Object.keys(GRP[k][1])).map(a).join('')).join('');
  if (n._h !== h) { n._h = h; n.innerHTML = h }
}
DESK.addEventListener('change', () => { sideRender(); azShow() });
// píldora que se desliza hasta la pestaña activa
function glide(now) {
  const t = $('#tabs'), a = t?.querySelector('[aria-current=page]'); if (!t) return;
  let g = t.querySelector('.glide');
  if (!a) { if (g) g.style.opacity = '0'; return } else if (g) g.style.opacity = ''; if (!g) { g = document.createElement('i'); g.className = 'glide'; g.setAttribute('aria-hidden', 'true'); t.prepend(g); t.classList.add('glid'); now = true }
  if (now) g.style.transition = 'none';
  g.style.width = a.offsetWidth + 'px'; g.style.transform = `translateX(${a.offsetLeft}px)`;
  if (now) { void g.offsetWidth; g.style.transition = '' }
}
addEventListener('resize', () => glide(true));
document.fonts?.ready.then(() => glide(true));
/* ---------- ordenador: índice A-Z, volver arriba y teclado ---------- */
let azL = null, azN = 0; // nombres de bodega de la página, en el orden en que salen
const az1 = b => { const c = norm(b)[0] || '#'; return /[a-z]/.test(c) ? c.toUpperCase() : '#' };
function azShow() {
  const n = $('#az'); if (!n) return; const l = azL && DESK.matches ? [...new Set(azL.map(az1))] : [];
  n.hidden = l.length < 6; const h = l.map(c => `<button type="button" data-az="${c}" aria-label="Ir a la ${c}">${c}</button>`).join(''); if (n._h !== h) { n._h = h; n.innerHTML = h }
  if (!n.hidden) azMark();
}
function azMark() {
  const m = document.querySelector('main').getBoundingClientRect(), e = document.elementFromPoint(m.left + 70, 215)?.closest('.grp,.gcard,.bcard');
  const g = e?.matches('.gcard') ? e.previousElementSibling : e, c = g?.dataset?.bod ? az1(g.dataset.bod) : null; if (!c) return;
  document.querySelectorAll('#az button').forEach(b => b.classList.toggle('on', b.dataset.az === c));
}
addEventListener('scroll', () => { if (!DESK.matches || azN) return; azN = requestAnimationFrame(() => { azN = 0; $('#totop')?.classList.toggle('in', scrollY > 900); if ($('#az') && !$('#az').hidden) azMark() }) }, { passive: true });
// de un sitio a otro: deslizando si está cerca; si está lejos, directo y con un fundido (nadie quiere ver pasar 700 vinos)
function glideTo(y) {
  y = Math.max(0, y); if (Math.abs(y - scrollY) < 2600) { scrollTo({ top: y, behavior: 'smooth' }); return }
  scrollTo(0, y); document.querySelector('main').animate?.([{ opacity: .15 }, { opacity: 1 }], { duration: 280, easing: 'ease-out' });
}
$('#totop')?.addEventListener('click', () => glideTo(0));
$('#az')?.addEventListener('click', e => { const c = e.target.closest('[data-az]')?.dataset.az; if (!c) return;
  const g = [...document.querySelectorAll('#list .grp[data-bod],#blist [data-bod]')].find(x => x.offsetParent && az1(x.dataset.bod) === c); if (g) glideTo(scrollY + g.getBoundingClientRect().top - 178) });
addEventListener('keydown', e => {
  const t = e.target, typing = t.closest?.('input,textarea,select,[contenteditable]'), dlg = document.querySelector('dialog[open]');
  if (e.key === 'Enter' && t.matches?.('.grp[role=button]')) { t.click(); return }
  if (e.key === 'Escape' && t.matches?.('main input[type=search]')) { t.blur(); return }
  if (dlg || !me) return;
  if ((e.key === '/' && !typing) || (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey))) {
    e.preventDefault(); let i = [...document.querySelectorAll('main input[type=search]')].find(x => x.offsetParent);
    if (!i) { location.hash = 'todos'; fromHash(); i = $('#q') } i.focus(); i.select(); return;
  }
  if (typing || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || !DESK.matches || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
  const d = e.key === 'ArrowRight' ? 1 : -1; e.preventDefault();
  if (st.tab === 'pasaporte') { const b = $('#pbook'); if (b) pasGo(Math.round(b.scrollLeft / b.clientWidth) + d); return }
  if (e.repeat) return; const o = ORDEN, k = o[o.indexOf(st.tab) + d]; if (k) { location.hash = k; fromHash() }
});
function centerTab() {
  glide();
  const t = $('#tabs'), a = t?.querySelector('[aria-current=page]'); if (!a || tabAt === st.tab) return;
  if (Date.now() - tabTouch < 1500) return; tabAt = st.tab;
  t.scrollTo({ left: a.offsetLeft - (t.clientWidth - a.offsetWidth) / 2, behavior: 'smooth' });
}
function render() {
  document.documentElement.dataset.tab = st.tab;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', st.tab === 'blancos' ? '#4d380b' : st.tab === 'rosados' ? '#5a1a2e' : ['ranking', 'todos', 'probados', 'bodegas', 'pendientes', 'planes', 'casa', 'pasaporte', 'copas'].includes(st.tab) ? '#4c1a15' : '#3f0a1b');
  const rk = st.tab === 'ranking';
  navRender(); document.querySelectorAll('#tabs a').forEach(a => { if (a.getAttribute('href') === '#' + st.tab) { a.setAttribute('aria-current', 'page') } else a.removeAttribute('aria-current') }); centerTab(); sideRender();
  { const h = $('#secth'); if (h) { const k = st.tab; h.hidden = false; h.className = 'secth ' + k + (MORE.includes(k) ? '' : ' dsk'); { const [t, ic, sub] = MI[k] || NI[k]; h.innerHTML = `<span class="mic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ic}</svg></span><span><h2>${t}</h2><small>${esc(sub())}</small></span>` } } }
  const bv = st.tab === 'bodegas', pv2 = st.tab === 'pendientes', pl = st.tab === 'planes', ca = st.tab === 'casa', ps = st.tab === 'pasaporte', cs = st.tab === 'copas';
  $('#browse').hidden = rk || bv || pv2 || pl || ca || ps || cs; if ($('#cpsec')) $('#cpsec').hidden = !cs; if ($('#pasap')) $('#pasap').hidden = !ps; $('#rank').hidden = !rk; $('#bods').hidden = !bv; if ($('#pend')) $('#pend').hidden = !pv2; if ($('#plan')) $('#plan').hidden = !pl; if ($('#casa')) $('#casa').hidden = !ca;
  azL = null; if (rk) renderRank(); else if (bv) renderBods(); else if (pv2) renderPend(); else if (pl) renderPlan(); else if (ca) renderCasa(); else if (ps) renderPas(); else if (cs) renderCopas(); else { renderChips(); renderList() }
  azShow();
}
// Cada página recuerda por dónde ibas: al volver con «atrás» sigues en el mismo sitio; si entras de nuevas, empiezas arriba.
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
if (!history.state?.lc) history.replaceState({ lc: 1 }, '');
const posY = {}; let posJob = 0;
addEventListener('scroll', () => { if (!posJob) posY[st.tab] = scrollY }, { passive: true });
function backTo(y) {
  cancelAnimationFrame(posJob); const t0 = performance.now(), tab = st.tab;
  const go = () => { posJob = 0; if (st.tab !== tab) return; if (document.documentElement.scrollHeight - innerHeight >= y || performance.now() - t0 > 1600) { scrollTo(0, y); return } posJob = requestAnimationFrame(go) };
  for (const n of ['wheel', 'touchstart', 'keydown']) addEventListener(n, () => { cancelAnimationFrame(posJob); posJob = 0 }, { once: true, passive: true });
  posJob = requestAnimationFrame(go);
}
function fromHash() {
  wrHash(); if (wr.pend) setTimeout(wrAuto, 60);
  const h = location.hash.slice(1); const t = TABS.includes(h) ? h : 'todos', ch = t !== st.tab, back = !!history.state?.lc, y = posY[t] || 0;
  if (!back) history.replaceState({ lc: 1 }, '');
  if (ch) { cancelAnimationFrame(posJob); posJob = 0; st.tab = t; st.sub = 'all'; if (base.length) listMsg(''); scrollTo(0, 0) }
  st.fast = ch; render(); st.fast = false;
  if (ch) {
    const v = $({ ranking: '#rank', bodegas: '#blist', pendientes: '#pend', planes: '#plan', casa: '#casa', pasaporte: '#pasap', copas: '#cpsec' }[t] || '#list');
    v?.animate?.(DESK.matches ? [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }] : [{ opacity: .25 }, { opacity: 1 }], { duration: DESK.matches ? 260 : 160, easing: 'cubic-bezier(.2,.8,.2,1)' });
    if (back && y > 0) backTo(y);
  }
}
addEventListener('hashchange', fromHash);
// El toque en una pestaña cuenta al levantar el dedo, aunque se mueva un pelín o la barra aún se esté deslizando
// (el iPhone a veces se comía ese primer toque)
const goTab = a => { const h = a.getAttribute('href'); tabTouch = 0; if (location.hash === h || (!location.hash && h === '#' + st.tab)) scrollTo({ top: 0, behavior: 'smooth' }); else { location.hash = h; if ('#' + st.tab !== h) fromHash() } };
// go(elemento) al levantar el dedo sobre un sel de la caja t, si no se estaba deslizando
function onTap(t, sel, go) {
  let s0 = null; if (!t) return;
  t.addEventListener('touchstart', e => { const a = e.target.closest(sel); s0 = a && e.touches.length === 1 ? { a, x: e.touches[0].clientX, y: e.touches[0].clientY, l: t.scrollLeft, v: t.scrollTop, t: e.timeStamp } : null }, { passive: true });
  t.addEventListener('touchcancel', () => { s0 = null }, { passive: true });
  t.addEventListener('touchend', e => { const o = s0, c = e.changedTouches[0]; s0 = null;
    if (!o || !c || e.timeStamp - o.t > 700 || Math.hypot(c.clientX - o.x, c.clientY - o.y) > 14 || Math.abs(t.scrollLeft - o.l) > 12 || Math.abs(t.scrollTop - o.v) > 6) return;
    if (e.cancelable) e.preventDefault(); go(o.a) }, { passive: false });
}
// Los buscadores se abren al primer toque: se enfocan al levantar el dedo, sin esperar al «clic» del móvil
// (llega tarde, se pierde si el dedo se mueve un pelín y puede caer en otro sitio cuando el teclado mueve la página)
{
  const sel = 'input[type=search],input[type=text],input:not([type])'; let f = null;
  // solo en las zonas que tienen buscador: así no se retrasa ningún otro toque de la app
  for (const z of document.querySelectorAll('#browse .ctl,#bods,#pasap,#cmp,#adm,#casa,#pend,#sheet')) {
  z.addEventListener('touchstart', e => { const i = e.touches.length === 1 && e.target.closest?.(sel); f = i && !i.disabled && !i.readOnly ? { i, x: e.touches[0].clientX, y: e.touches[0].clientY, t: e.timeStamp, s: scrollY, on: document.activeElement === i } : null }, { passive: true });
  z.addEventListener('touchcancel', () => { f = null }, { passive: true });
  z.addEventListener('touchend', e => { const o = f, c = e.changedTouches[0]; f = null;
    if (o && o.i.type === 'search' && o.i.value && c && c.clientX > o.i.getBoundingClientRect().right - 46) return; // la «x» de borrar
    if (!o || o.on || !c || e.timeStamp - o.t > 600 || Math.hypot(c.clientX - o.x, c.clientY - o.y) > 16 || Math.abs(scrollY - o.s) > 6) return;
    if (e.cancelable) e.preventDefault();
    o.i.focus({ preventScroll: true }); const n = o.i.value.length; try { o.i.setSelectionRange(n, n) } catch (x) { }
  }, { passive: false });
  }
}
onTap($('#tabs'), 'a', goTab);
$('#tabs')?.addEventListener('click', e => { if (e.target.closest('a')) tabTouch = 0 });
onTap($('#main4'), 'a', goTab);
// y los botones de la cabecera y de la barra de abajo
// Los vinos y las bodegas también se abren al levantar el dedo. Se escucha en el propio elemento tocado: si la lista se repinta
// justo en ese momento (al entrar llegan las notas y las fotos), el toque no se pierde y se abre el mismo vino en la lista nueva.
{
  let sc = 0; addEventListener('scroll', e => { sc = e.timeStamp }, { passive: true, capture: true });
  for (const z of document.querySelectorAll('#list,#rank,#blist,#pend,#casa,#plan,#pasap')) z.addEventListener('touchstart', e => {
    if (e.touches.length !== 1 || e.timeStamp - sc < 90) return; // un toque para frenar la lista no abre nada
    const a = e.target.closest('button,a,input,select,textarea,label,[data-bod],[data-id]'), n = e.target; if (!a?.matches('[data-id],[data-bod]')) return;
    const x = e.touches[0].clientX, y = e.touches[0].clientY, t0 = e.timeStamp, s = scrollY, k = a.dataset.id ? 'id' : 'bod', v = a.dataset[k], cl = a.classList[0], ac = new AbortController();
    n.addEventListener('touchcancel', () => ac.abort(), { signal: ac.signal, passive: true });
    n.addEventListener('touchend', q => { ac.abort(); const c = q.changedTouches[0];
      if (!c || !q.cancelable || q.timeStamp - t0 > 600 || Math.hypot(c.clientX - x, c.clientY - y) > 14 || Math.abs(scrollY - s) > 6) return;
      const b = a.isConnected ? a : [...z.querySelectorAll(`[data-${k}]`)].find(o => o.dataset[k] === v && o.classList.contains(cl || 'row')); if (!b) return;
      q.preventDefault(); b.click() }, { signal: ac.signal, passive: false });
  }, { passive: true });
}
for (const id of ['#cmpbtn', '#scanbtn', '#addbtn', '#chatbtn']) onTap($(id), 'button', b => b.click());
let qt; $('#q').addEventListener('input', e => { clearTimeout(qt); qt = setTimeout(() => { st.q = e.target.value; renderList() }, 120) });
const fDot = () => $('#fbtn').classList.toggle('dot', st.filt !== 'all' || st.sort !== 'bodega');
$('#fbtn').addEventListener('click', e => { const o = document.querySelector('#browse .ctl').classList.toggle('open'); e.currentTarget.setAttribute('aria-expanded', o) });
for (const x of ['#filt', '#sort']) $(x).addEventListener('change', () => fDot());
$('#filt').addEventListener('change', e => { st.filt = e.target.value; store.set('vino.filt', st.filt); renderList() });
$('#sort').addEventListener('change', e => { st.sort = e.target.value; store.set('vino.sort', st.sort); renderList() });

