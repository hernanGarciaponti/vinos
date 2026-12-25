/* ---------- copas: lo que bebéis de verdad ----------
   Cada copa es un apunte (id = <persona>__<fecha y azar>): qué vino, cuántas copas, si fue en casa y, si no, en qué bar.
   Una botella entera cuenta como 5 copas. De ahí salen la clasificación y el resumen del mes. */
let COPAS = [], cpOk = false, cpErr = '';
/* Copas que se suman solas al poner una nota, un sitio o una foto de cuando lo tomasteis (su id lleva «auto»).
   Como mucho una por vino y noche: si ese día ya hay una copa de ese vino, no suma otra; solo le añade el sitio si no lo tenía. */
const mismaNoche = (a, b) => Math.abs(a - b) < 8 * 36e5 || new Date(a).toDateString() === new Date(b).toDateString();
const copaDeHoy = (w, t = Date.now()) => COPAS.find(x => x.who === me && x.w === w && mismaNoche(x.t, t));
const cpSitio = x => x.casa ? 'En casa' : x.lugar || (x.auto ? 'Sin sitio' : 'Fuera');
function copaPon(id, d) {
  COPAS = [{ id, lat: null, lng: null, auto: id.includes('__auto'), ...d }, ...COPAS.filter(x => x.id !== id)].sort((x, y) => y.t - x.t);
  return api.setDoc(api.doc(fs, 'copas', id), d);
}
const copaDoc = x => { const d = { w: x.w, who: x.who, n: x.n, b: x.b, casa: x.casa, lugar: x.lugar, dir: x.dir, t: x.t }; if (x.lat != null && x.lng != null) { d.lat = x.lat; d.lng = x.lng } return d };
// Devuelve lo que ha hecho, para contarlo en el aviso: 'copa', 'sitio' o ''
function copaAuto(w, { lugar = '', dir = '', lat = null, lng = null, t, otra } = {}) {
  if (!me || !fs || !w) return '';
  t = Math.min(t || Date.now(), Date.now()); const y = otra ? null : copaDeHoy(w, t);
  if (y && !(lugar && y.auto && !y.lugar)) return '';
  const d = copaDoc({ w, who: me, n: 1, b: false, casa: false, lugar: lugar.slice(0, 80), dir: lugar ? (dir || '').slice(0, 120) : '', lat: lugar ? lat : null, lng: lugar ? lng : null, t: y ? y.t : t });
  if (y) copaDel(y.id);
  const id = me + '__auto' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6).padEnd(4, '0');
  copaPon(id, d).catch(e => { COPAS = COPAS.filter(x => x.id !== id); cpFallo(e); refreshCopas() });
  refreshCopas(); return y ? 'sitio' : 'copa';
}
const copaTx = r => r === 'copa' ? ' · +1 copa' : r === 'sitio' ? ' · sitio puesto en tu copa' : '';
const cps = { who: store.get('vino.cpw') || 'los2', per: 'mes', at: '', cat: 'vinos', all: false, log: false };
const BOT = 5, per2 = v => String(v).padStart(2, '0');
const mesDe = t => { const d = new Date(t); return d.getFullYear() + '-' + per2(d.getMonth() + 1) };
const mesTx = (k, y) => k.length === 4 ? k : new Date(+k.slice(0, 4), +k.slice(5) - 1, 1).toLocaleDateString('es-ES', { month: 'long' }) + (y ? ' ' + k.slice(0, 4) : '');
const mesMas = (k, n) => k.length === 4 ? String(+k + n) : mesDe(new Date(+k.slice(0, 4), +k.slice(5) - 1 + n, 1));
const cuantas = n => `${num(n)} ${n === 1 ? 'copa' : 'copas'}`;
const may1 = s => s.charAt(0).toUpperCase() + s.slice(1);
// «Bar Pepe», «pepe» y «El Pepe» son el mismo sitio
const barKey = s => { const n = norm(s).replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim(), k = n.split(' ').filter(x => !/^(bar|cafe|cafeteria|restaurante|taberna|tasca|meson|vinoteca|cerveceria|bodeguilla|el|la|los|las|de|del|y)$/.test(x)).join(' '); return k || n };
const cpW = id => byId(id) || conNom(base.concat(custom).find(w => w.id === id)) || null;
// El resumen de un mes (2026-12) sale su último día a las 12:00; el de un año (2026), el 31 de diciembre a las 12:00
const saleEl = k => k.length === 4 ? new Date(+k, 11, 31, 12) : new Date(+k.slice(0, 4), +k.slice(5), 0, 12);
const yaSale = k => Date.now() >= +saleEl(k);
const ultimoRes = () => { const m = mesDe(Date.now()); return yaSale(m) ? m : mesMas(m, -1) };
function copasDe(per, who) {
  const l = COPAS.filter(x => (who === 'los2' || !who || x.who === who) && (!per || mesDe(x.t).startsWith(per)));
  const sum = a => a.reduce((n, x) => n + x.n, 0), top = m => [...m.values()].sort((a, b) => b.n - a.n || b.t - a.t);
  const vi = new Map(), bo = new Map(), dd = new Map(), ba = [];
  const add = (m, k, x, o) => { const e = m.get(k) || { k, n: 0, t: 0, veces: 0, ...o }; e.n += x.n; e.veces++; e.t = Math.max(e.t, x.t); m.set(k, e) };
  for (const x of l) {
    const w = cpW(x.w); if (w) { add(vi, w.id, x, { w }); add(bo, w.b, x, { ws: new Set() }); bo.get(w.b).ws.add(w.id); add(dd, w.r, x, { ws: new Set() }); dd.get(w.r).ws.add(w.id) }
    if (!x.casa && x.lugar) {
      const k = barKey(x.lugar); let e = ba.find(b => b.k === k && (b.lat == null || x.lat == null || distM(b.lat, b.lng, x.lat, x.lng) < 400));
      if (!e) ba.push(e = { k, nom: x.lugar, dir: '', lat: null, lng: null, n: 0, t: 0, veces: 0 });
      e.n += x.n; e.veces++; e.t = Math.max(e.t, x.t); if (x.lugar.length > e.nom.length) e.nom = x.lugar; if (x.lat != null) { e.lat = x.lat; e.lng = x.lng } if (x.dir) e.dir = x.dir;
    }
  }
  return { l, n: sum(l), vinos: top(vi), bodegas: top(bo), dos: top(dd), bares: ba.sort((a, b) => b.n - a.n || b.t - a.t), casa: sum(l.filter(x => x.casa)), fuera: sum(l.filter(x => !x.casa && (x.lugar || !x.auto))),
    hernan: sum(l.filter(x => x.who === 'hernan')), baron: sum(l.filter(x => x.who === 'baron')), dias: new Set(l.map(x => new Date(x.t).toDateString())).size };
}
function refreshCopas() { if (st.tab === 'copas') { renderCopas(); const h = $('#secth small'); if (h) h.textContent = MI.copas[2]() } if (st.open && $('#sheet').open) renderCopaW(); wrAuto() }
const cpFallo = e => { if (e?.code === 'permission-denied') { cpErr = e.code; toast('Firebase no deja guardar las copas: hay que pegar las reglas nuevas') } else fail(e) };
function escuchaCopas(snap) {
  snap(api.collection(fs, 'copas'), s => {
    COPAS = s.docs.map(d => { const x = d.data() || {}; return typeof x.w === 'string' && P[x.who] && typeof x.n === 'number' && x.n > 0 && typeof x.t === 'number'
      ? { id: d.id, auto: d.id.includes('__auto'), w: ali(x.w), who: x.who, n: Math.min(50, Math.round(x.n)), b: !!x.b, casa: !!x.casa, lugar: !x.casa && typeof x.lugar === 'string' ? x.lugar : '', dir: !x.casa && typeof x.dir === 'string' ? x.dir : '', lat: !x.casa && typeof x.lat === 'number' ? x.lat : null, lng: !x.casa && typeof x.lng === 'number' ? x.lng : null, t: x.t } : null }).filter(Boolean).sort((a, b) => b.t - a.t);
    if (!s.metadata?.fromCache || COPAS.length) cpOk = true; cpErr = ''; refreshCopas();
  }, e => { console.error(e); cpErr = e?.code || 'error'; refreshCopas() });
}
/* ---- la página «Lo más bebido» ---- */
const CATS = { vinos: 'Vinos', bodegas: 'Bodegas', dos: 'D.O.', bares: 'Bares' };
const cpImg = (cat, o) => cat === 'vinos' ? pic(o.w, 'pod') : cat === 'bodegas' ? bodThumb(o.k, 'pod') : `<span class="bth mono pod">${cat === 'bares' ? svgI('<path d="M12 21s-6.500-5.600-6.500-11a6.500 6.500 0 0 1 13 0c0 5.400-6.500 11-6.500 11z"/><circle cx="12" cy="10" r="2.400"/>') : esc(initials(o.k) || o.k[0])}</span>`;
const cpNom = (cat, o) => cat === 'vinos' ? o.w.n : cat === 'bares' ? o.nom : o.k;
const cpSub = (cat, o) => cat === 'vinos' ? `${o.w.b} · ${o.w.r}` : cat === 'bares' ? o.dir || (o.veces === 1 ? '1 visita' : o.veces + ' apuntes') : o.ws.size === 1 ? '1 vino' : o.ws.size + ' vinos distintos';
const cpKey = (cat, o) => cat === 'vinos' ? o.w.id : o.k;
function podio(cat, l) {
  const c = i => { const o = l[i]; return o ? `<button type="button" class="pdc p${i + 1}" data-ck="${esc(cpKey(cat, o))}"><span class="pdi">${cpImg(cat, o)}</span><span class="pdb"><i>${i + 1}</i><b>${esc(cpNom(cat, o))}</b><small>${cuantas(o.n)}</small></span></button>` : `<span class="pdc p${i + 1} no"><span class="pdb"><i>${i + 1}</i></span></span>` };
  return `<div class="podio">${c(1)}${c(0)}${c(2)}</div>`;
}
function renderCopas() {
  const box = $('#cpsec'); if (!box) return;
  const hoy = mesDe(Date.now()), per = cps.per === 'todo' ? '' : cps.at || (cps.per === 'mes' ? hoy : hoy.slice(0, 4)), tope = cps.per === 'mes' ? hoy : hoy.slice(0, 4);
  const r = copasDe(per, cps.who), l = r[cps.cat], max = l[0]?.n || 1, wm = ultimoRes(), hw = copasDe(wm).n, act = copasDe(hoy).n;
  const chips = [['los2', 'Los dos'], [me || 'hernan', 'Yo'], [other(me || 'hernan'), P[other(me || 'hernan')]]].map(([k, t]) => `<button data-cw="${k}" aria-pressed="${cps.who === k}">${t}</button>`).join('');
  const h = `${cpErr ? `<p class="pwarn">⚠️ ${cpErr === 'permission-denied' ? 'Firebase aún no deja guardar las copas: hay que pegar las reglas nuevas en la consola de Firebase.' : 'Ahora mismo no se pueden leer las copas. Prueba en un rato.'}</p>` : ''}
    <button type="button" class="btn cpadd" data-cpnew>🍷 Apuntar una copa</button>
    ${hw ? `<button type="button" class="wrcard" data-wr="${wm}"><span><small>Vuestro resumen</small><b>${esc(may1(mesTx(wm, true)))}</b><em>${cuantas(hw)} · Ver el resumen ›</em></span></button>` : ''}
    ${!yaSale(hoy) && act ? `<p class="cpnext">El resumen de ${esc(mesTx(hoy))} sale el ${saleEl(hoy).getDate()} a las 12:00.</p>` : ''}
    <div class="chips">${chips}</div>
    <div class="rkseg cpper">${[['mes', 'Mes'], ['ano', 'Año'], ['todo', 'Siempre']].map(([k, t]) => `<button type="button" data-cper="${k}" aria-selected="${cps.per === k}">${t}</button>`).join('')}</div>
    ${per ? `<div class="cpnav"><button type="button" data-cmv="-1" aria-label="Anterior">‹</button><b>${esc(may1(mesTx(per, true)))}</b><button type="button" data-cmv="1" aria-label="Siguiente"${per >= tope ? ' disabled' : ''}>›</button></div>` : ''}
    <div class="cstats"><div><strong>${num(r.n)}</strong><small>${r.n === 1 ? 'copa' : 'copas'}</small></div><div><strong>${r.vinos.length}</strong><small>${r.vinos.length === 1 ? 'vino' : 'vinos'}</small></div><div><strong>${num(r.casa)}</strong><small>en casa</small></div><div><strong>${num(r.fuera)}</strong><small>fuera</small></div></div>
    <div class="cpcats" role="tablist">${Object.entries(CATS).map(([k, t]) => `<button type="button" role="tab" data-ccat="${k}" aria-selected="${cps.cat === k}">${t}</button>`).join('')}</div>
    ${l.length ? podio(cps.cat, l) + (l.length > 3 ? `<div class="cplist">${l.slice(3, cps.all ? 60 : 10).map((o, i) => `<button type="button" class="cprow" data-ck="${esc(cpKey(cps.cat, o))}"><i>${i + 4}</i>${cpImg(cps.cat, o)}<span><b>${esc(cpNom(cps.cat, o))}</b><small>${esc(cpSub(cps.cat, o))}</small><u style="width:${Math.max(4, Math.round(o.n / max * 100))}%"></u></span><strong>${num(o.n)}</strong></button>`).join('')}</div>${l.length > 10 && !cps.all ? '<button type="button" class="ghost cpmore" data-call>Ver todos</button>' : ''}` : '')
      : `<p class="empty">${r.n && cps.cat === 'bares' ? 'Todavía no hay copas en ningún bar. Al apuntar una fuera de casa, elige el sitio y saldrá aquí.' : 'Aún no hay copas apuntadas aquí. Toca «Apuntar una copa» la próxima vez que os sirváis un vino.'}</p>`}
    ${r.l.length ? `<h3 class="cph3">Últimas copas</h3><div class="cplog">${r.l.slice(0, cps.log ? 80 : 6).map(x => { const w = cpW(x.w); return `<div class="cpl"><i class="av ${K[x.who]}">${P[x.who][0]}</i><span><b>${esc(w?.n || 'Vino borrado')}</b><small>${x.b ? 'Botella' : cuantas(x.n)} · ${esc(cpSitio(x))} · ${day(x.t)}</small></span>${x.who === me ? `<button type="button" data-cdel="${esc(x.id)}" aria-label="Borrar este apunte">${IC.del}</button>` : ''}</div>` }).join('')}</div>${r.l.length > 6 && !cps.log ? '<button type="button" class="ghost cpmore" data-clog>Ver más</button>' : ''}` : ''}
    <div class="cpav" id="cpav"></div>
    <small class="anaf">Una botella entera cuenta como ${BOT} copas. En casa no se guarda ninguna ubicación. Al poner una nota, un sitio o una foto de cuando lo tomasteis se suma una copa sola (como mucho, una por vino y día).</small>`;
  if (box._h !== h) { box._h = h; box.innerHTML = h } cpAviso();
}
$('#cpsec')?.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
  if (d.cpnew != null) { copaOpen(null); return }
  if (d.wr) { wrOpen(d.wr); return }
  if (d.cw) { cps.who = d.cw; store.set('vino.cpw', d.cw) }
  else if (d.cper) { cps.per = d.cper; cps.at = '' }
  else if (d.cmv) { const hoy = mesDe(Date.now()), k = cps.at || (cps.per === 'mes' ? hoy : hoy.slice(0, 4)); cps.at = mesMas(k, +d.cmv) }
  else if (d.ccat) { cps.cat = d.ccat; cps.all = false }
  else if (d.call != null) cps.all = true; else if (d.clog != null) cps.log = true;
  else if (d.cdel) { if (!confirm('¿Borrar este apunte?')) return; copaDel(d.cdel) }
  else if (d.ptest != null) { avisoPrueba(t); return }
  else if (d.pon != null) { $('#bell').click(); return }
  else if (d.ck) {
    if (cps.cat === 'vinos') { if (byId(d.ck)) openSheet(d.ck) } else if (cps.cat === 'bodegas') openBod(d.ck);
    else if (cps.cat === 'bares') { const o = copasDe('', 'los2').bares.find(x => x.k === d.ck); if (o) open('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(o.dir ? o.nom + ', ' + o.dir : o.lat != null ? o.lat + ',' + o.lng : o.nom), '_blank', 'noopener') }
    return;
  } else return;
  renderCopas();
});
const copaDel = id => { COPAS = COPAS.filter(x => x.id !== id); refreshCopas(); api.deleteDoc(api.doc(fs, 'copas', id)).catch(cpFallo) };
// En la ficha del vino: el botón de la copa y cuántas lleváis
function renderCopaW() {
  const b = $('#copaw'), w = byId(st.open); if (!b || !w || !me) return;
  const n = k => COPAS.filter(x => x.w === w.id && x.who === k).reduce((a, x) => a + x.n, 0), a = n(me), o = n(other(me));
  const h = `<button type="button" class="copab" id="copab"><span class="qi" aria-hidden="true">${svgI(MI.copas[1])}</span><span><b>Me tomo una copa</b><small>${a || o ? [a ? 'Tú llevas ' + cuantas(a) : '', o ? `${P[other(me)]}, ${o}` : ''].filter(Boolean).join(' · ') : 'Apúntala y saldrá en «Lo más bebido»'}</small></span><span class="cplus">+</span></button>`;
  if (b._h !== h) { b._h = h; b.innerHTML = h }
}
$('#sheet').addEventListener('click', e => { if (e.target.closest('#copab')) copaOpen(st.open) });

/* ---- apuntar una copa ---- */
let cp = null, cpT = 0, cpSeq = 0;
const GPS0 = 'vino.cpgps'; // si ya dijo que no a la ubicación, no se le vuelve a preguntar sola
function copaOpen(id, o = {}) {
  if (!me || !fs) { toast('Primero inicia sesión'); return }
  const u = COPAS.find(x => x.who === me && !x.casa && x.lugar && Date.now() - x.t < 3 * 36e5); // en el mismo bar que hace un rato
  cp = { w: id, q: '', n: 1, bot: false, casa: !!o.casa, bar: !o.casa && u ? { lugar: u.lugar, dir: u.dir, lat: u.lat, lng: u.lng } : null, bq: '', sug: [], cerca: null, pos: null, gps: '', desc: null, dia: 'hoy', f: '', rep: true, done: null };
  copaRender(); if (!$('#copa').open) $('#copa').showModal(); $('#copaIn').scrollTop = 0;
  if (id && !cp.casa && !cp.bar && store.get(GPS0) !== 'no') copaGps();
}
// La copa que se sumó sola hoy con la nota o el sitio: lo normal es que sea esta misma, así que se cambia por la que apuntas
const cpAuto = () => cp.dia === 'hoy' ? COPAS.find(x => x.auto && x.who === me && x.w === cp.w && mismaNoche(x.t, Date.now())) : null;
const swi = (k, on, t, s) => `<button type="button" class="swi" role="switch" aria-checked="${on}" data-sw="${k}"><span><b>${t}</b><small>${s}</small></span><i></i></button>`;
function copaRender() {
  const w = cp.w && byId(cp.w), x = '<button type="button" class="x" data-close aria-label="Cerrar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg></button>';
  const box = $('#copaIn');
  if (!w) {
    box.innerHTML = `<div class="shh"><div><h2>¿Qué estás tomando?</h2></div>${x}</div><div class="cpq"><input type="search" id="cpq" placeholder="Busca el vino" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"></div><div id="cpqh"></div>`; copaVinos(); return;
  }
  if (cp.done) {
    const n = copasDe(mesDe(cp.done.t), me).n;
    box.innerHTML = `<div class="cpdone"><span class="cpcup" aria-hidden="true"><svg viewBox="0 0 64 96"><defs><clipPath id="cpk"><path d="M14 4h36c2 18 1 28-4 36-4 6-9 9-14 9s-10-3-14-9C13 32 12 22 14 4z"/></clipPath></defs><g clip-path="url(#cpk)"><rect class="cpliq" x="8" y="20" width="48" height="34"/></g><path d="M14 4h36c2 18 1 28-4 36-4 6-9 9-14 9s-10-3-14-9C13 32 12 22 14 4zM32 49v36M18 90c4-4 9-5 14-5s10 1 14 5z" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/></svg></span>
      <h2>¡Salud!</h2><p>${esc(w.n)}${cp.done.casa ? ' en casa' : cp.done.lugar ? ' en ' + esc(cp.done.lugar) : ''}.<br>Llevas <b>${cuantas(n)}</b> en ${esc(mesTx(mesDe(cp.done.t)))}.</p>
      <div class="acts"><button type="button" class="btn" data-close>Listo</button><button type="button" class="ghost" data-cpundo>Deshacer</button></div></div>`; return;
  }
  const mia = casaN(w.id, me), d = cp.desc ?? cp.bot, hoy = new Date();
  box.innerHTML = `<div class="shh cphd">${pic(w, 'xs')}<div><h2>${esc(w.n)}</h2><p>${esc(w.b)} · ${esc(w.r)}</p></div>${x}</div>
    <p class="cplb">Cuánto</p><div class="cpn">${[1, 2, 3, 4].map(n => `<button type="button" data-cn="${n}" aria-pressed="${!cp.bot && cp.n === n}">${n}<small>${n === 1 ? 'copa' : 'copas'}</small></button>`).join('')}<button type="button" data-cn="b" aria-pressed="${cp.bot}">1<small>botella</small></button></div>
    ${swi('casa', cp.casa, 'En casa', 'No pide ubicación ni cuenta para el top de bares')}
    ${cp.casa ? mia ? swi('desc', d, 'Quitar una botella de mi bodega', mia === 1 ? 'Te queda 1' : 'Tienes ' + mia) : ''
      : `<p class="cplb">Dónde</p><div id="cpbar"></div>`}
    <p class="cplb">Cuándo</p><div class="cpd">${[['hoy', 'Hoy'], ['ayer', 'Ayer'], ['otro', 'Otro día']].map(([k, t]) => `<button type="button" data-cd="${k}" aria-pressed="${cp.dia === k}">${t}</button>`).join('')}${cp.dia === 'otro' ? `<input type="date" id="cpf" aria-label="Fecha" max="${hoy.getFullYear()}-${per2(hoy.getMonth() + 1)}-${per2(hoy.getDate())}" value="${cp.f}">` : ''}</div>
    ${cpAuto() ? swi('rep', cp.rep, 'Es la misma de hoy', 'Ya se sumó una sola al puntuarlo o poner el sitio. Desactívalo si es otra copa') : ''}
    <button type="button" class="btn cpsave" data-cpsave>Apuntar ${cp.bot ? 'la botella' : cuantas(cp.n)}</button>`;
  if (!cp.casa) copaBar(true);
}
// Primero lo que has tomado hace poco y lo que tienes en tu bodega; al escribir, toda la lista
function copaVinos() {
  const b = $('#cpqh'); if (!b) return; const q = norm(cp.q).trim(), ts = q.split(/\s+/);
  const l = q.length > 1 ? all().filter(w => { const t = norm(w.n + ' ' + w.b + ' ' + w.r); return ts.every(x => t.includes(x)) }).slice(0, 30)
    : [...new Set([...COPAS.filter(x => x.who === me).map(x => x.w), ...CASA.filter(x => x.who === me).map(x => x.w)])].map(byId).filter(Boolean).slice(0, 12);
  b.innerHTML = l.length ? `${q.length > 1 ? '' : '<p class="cplb">Los tuyos</p>'}<div class="phits">${l.map(w => `<button type="button" class="phit cphit" data-cpw="${esc(w.id)}">${pic(w, 'xs')}<span><b>${esc(w.n)}</b><small>${esc(w.b)} · ${esc(w.r)}</small></span></button>`).join('')}</div>`
    : q.length > 1 ? '<p class="empty">No está en la lista. Añádelo primero desde «Apuntar vino».</p>' : '<p class="ahelp">Escribe el nombre del vino o de la bodega.</p>';
}
// Bares donde ya habéis estado (y sitios apuntados), con la distancia si se sabe dónde estás
function barMios(q) {
  const k = barKey(q || ''), m = [];
  for (const x of [...copasDe('', 'los2').bares.map(b => ({ lugar: b.nom, dir: b.dir, lat: b.lat, lng: b.lng })), ...SITES.map(s => ({ lugar: s.lugar, dir: s.dir || s.zona, lat: s.lat, lng: s.lng }))]) {
    const kk = barKey(x.lugar); if (k && !kk.includes(k)) continue; if (m.some(y => barKey(y.lugar) === kk && (y.lat == null || x.lat == null || distM(y.lat, y.lng, x.lat, x.lng) < 400))) continue;
    m.push({ ...x, mio: true, m: cp.pos && x.lat != null ? distM(cp.pos.lat, cp.pos.lng, x.lat, x.lng) : null });
  }
  return m;
}
function copaBar(todo) {
  const b = $('#cpbar'); if (!b) return;
  if (cp.bar) { b.innerHTML = `<div class="cpsel"><span class="sgp">${IC.pin}</span><span><b>${esc(cp.bar.lugar)}</b><small>${esc(cp.bar.dir || 'Sin dirección')}</small></span><button type="button" class="ghost sm" data-cpnob>Cambiar</button></div>`; return }
  if (todo || !$('#cpb')) b.innerHTML = `<input type="search" id="cpb" maxlength="80" placeholder="Nombre del bar o restaurante" autocomplete="off" autocorrect="off" spellcheck="false" value="${esc(cp.bq)}"><div id="cpbs"></div>`;
  const q = cp.bq.trim(), mios = barMios(q); let l;
  if (q) l = [...mios.slice(0, 3), ...cp.sug.filter(s => !mios.some(y => barKey(y.lugar) === barKey(s.lugar)))].slice(0, 7);
  else { const cer = mios.filter(x => x.m != null && x.m < 300).sort((a, c) => a.m - c.m); l = [...cer, ...(cp.cerca || []).filter(s => !cer.some(y => barKey(y.lugar) === barKey(s.lugar)))].slice(0, 8); if (!l.length) l = mios.slice(0, 4) }
  cp.ops = q && !l.some(x => norm(x.lugar) === norm(q)) ? [...l, { lugar: q.slice(0, 80), dir: '', lat: null, lng: null, nuevo: true }] : l;
  const pie = cp.gps === 'busca' ? '<p class="ahelp">Buscando bares cerca de ti…</p>' : cp.gps === 'no' && !q ? '<p class="ahelp">Sin permiso de ubicación: escribe el nombre del bar.</p>' : cp.gps === 'nada' && !q ? '<p class="ahelp">No encuentro bares aquí al lado: escribe el nombre.</p>' : !q && cp.gps !== 'ok' ? `<button type="button" class="ghost sm cpgps" data-cpgps>${IC.pin} Ver bares cerca de mí</button>` : '';
  $('#cpbs').innerHTML = (cp.ops.length ? `<div class="phits">${cp.ops.map((x, i) => `<button type="button" class="sgi" data-cpb="${i}"><span class="sgp">${x.nuevo ? '+' : IC.pin}</span><span class="sgt"><b>${x.nuevo ? 'Poner «' + esc(x.lugar) + '»' : esc(x.lugar)}</b><small>${esc(x.nuevo ? 'Solo el nombre' : [metros(x.m), x.mio ? 'Ya habéis estado' : '', x.dir].filter(Boolean).join(' · '))}</small></span></button>`).join('')}</div>` : '') + pie;
}
const BARES = new Set(['bar', 'pub', 'restaurant', 'cafe', 'biergarten', 'fast_food', 'food_court', 'nightclub', 'wine', 'winery', 'hotel', 'alcohol', 'deli']);
async function copaGps() {
  const c = cp; c.gps = 'busca'; copaBar();
  const p = await herePos(); if (cp !== c) return;
  if (!p) { c.gps = 'no'; store.set(GPS0, 'no'); copaBar(); return }
  store.set(GPS0, 'si'); c.pos = p; geo.pos = p; geo.cache.clear();
  try {
    const u = `https://photon.komoot.io/reverse?lat=${p.lat}&lon=${p.lng}&limit=40&radius=0.25`; let r = await fetch(u + ['bar', 'pub', 'restaurant', 'cafe'].map(x => '&osm_tag=amenity:' + x).join('')); if (!r.ok) r = await fetch(u); if (!r.ok) throw 0;
    const v = new Set(); c.cerca = ((await r.json()).features || []).map(f => { const q = f.properties || {}, g = f.geometry?.coordinates || []; if (!q.name || typeof g[1] !== 'number' || !BARES.has(q.osm_value)) return null;
      const lat = Math.round(g[1] * 1e5) / 1e5, lng = Math.round(g[0] * 1e5) / 1e5; return { lugar: String(q.name).slice(0, 80), dir: [[q.street, q.housenumber].filter(Boolean).join(' '), q.city || q.locality || q.county || ''].filter(Boolean).join(', ').slice(0, 120), lat, lng, m: distM(p.lat, p.lng, lat, lng) } })
      .filter(x => x && x.m < 400 && !v.has(barKey(x.lugar)) && v.add(barKey(x.lugar))).sort((a, b) => a.m - b.m).slice(0, 8);
  } catch (e) { c.cerca = [] }
  if (cp !== c) return; c.gps = c.cerca.length || barMios('').some(x => x.m != null && x.m < 300) ? 'ok' : 'nada'; copaBar();
}
function copaSave() {
  let t = Date.now();
  if (cp.dia === 'ayer') t -= 864e5;
  if (cp.dia === 'otro') { const f = /^\d{4}-\d\d-\d\d$/.test(cp.f) ? new Date(cp.f + 'T21:00') : null; if (!f || Number.isNaN(+f)) { toast('Elige el día'); $('#cpf')?.focus(); return } if (+f > Date.now() + 864e5) { toast('Ese día aún no ha llegado'); return } t = Math.min(+f, Date.now()) }
  if (!cp.casa && !cp.bar && cp.bq.trim()) cp.bar = { lugar: cp.bq.trim().slice(0, 80), dir: '', lat: null, lng: null };
  const b = !cp.casa && cp.bar, d = { w: cp.w, who: me, n: cp.bot ? BOT : cp.n, b: cp.bot, casa: cp.casa, lugar: b ? b.lugar : '', dir: b ? (b.dir || '').slice(0, 120) : '', t };
  if (b && b.lat != null && b.lng != null) { d.lat = b.lat; d.lng = b.lng }
  const id = me + '__' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6).padEnd(4, '0');
  const c = casaOf(cp.w, me), quita = cp.casa && c && (cp.desc ?? cp.bot);
  const ya = cp.rep ? cpAuto() : null;
  const env = copaPon(id, d); if (ya) copaDel(ya.id);
  cp.done = { ya, id, ...d, casa0: quita ? { n: c.n, y: c.y, nota: c.nota } : null };
  env.catch(e => { COPAS = COPAS.filter(x => x.id !== id); if (cp?.done?.id === id && $('#copa').open) animClose($('#copa')); cpFallo(e); refreshCopas() });
  if (quita) casaSet(cp.w, c.n - 1);
  copaRender(); $('#copaIn').scrollTop = 0; refreshCopas(); navigator.vibrate?.(12);
}
$('#copa').addEventListener('click', e => {
  if (e.target === e.currentTarget || e.target.closest('[data-close]')) { animClose(e.currentTarget); return }
  const t = e.target.closest('button'); if (!t || !cp) return; const d = t.dataset;
  if (d.cpw) { cp.w = d.cpw; cp.casa = false; copaRender(); if (!cp.bar && store.get(GPS0) !== 'no') copaGps(); return }
  if (d.cn) { cp.bot = d.cn === 'b'; if (!cp.bot) cp.n = +d.cn; copaRender(); return }
  if (d.sw === 'casa') { cp.casa = !cp.casa; copaRender(); if (!cp.casa && !cp.bar && !cp.gps && store.get(GPS0) !== 'no') copaGps(); return }
  if (d.sw === 'rep') { cp.rep = !cp.rep; copaRender(); return }
  if (d.sw === 'desc') { cp.desc = !(cp.desc ?? cp.bot); copaRender(); return }
  if (d.cd) { cp.dia = d.cd; copaRender(); return }
  if (d.cpgps != null) { copaGps(); return }
  if (d.cpb) { const x = cp.ops[+d.cpb]; if (x) { cp.bar = { lugar: x.lugar, dir: x.dir || '', lat: x.lat ?? null, lng: x.lng ?? null }; cp.bq = ''; copaBar() } return }
  if (d.cpnob != null) { cp.bar = null; copaBar(true); return }
  if (d.cpsave != null) { copaSave(); return }
  if (d.cpundo != null) { const x = cp.done; copaDel(x.id); if (x.ya) { copaPon(x.ya.id, copaDoc(x.ya)).catch(cpFallo); refreshCopas() } if (x.casa0) casaSet(x.w, x.casa0.n, x.casa0); toast('Copa quitada'); animClose($('#copa')) }
});
$('#copa').addEventListener('input', e => {
  if (e.target.id === 'cpq') { cp.q = e.target.value; clearTimeout(cpT); cpT = setTimeout(copaVinos, 70) }
  if (e.target.id === 'cpf') cp.f = e.target.value;
  if (e.target.id === 'cpb') {
    cp.bq = e.target.value; copaBar(); clearTimeout(cpT); const q = cp.bq.trim(), n = ++cpSeq, c = cp; if (q.length < 3) { cp.sug = []; return }
    cpT = setTimeout(async () => { try { const { l } = await placeSug(q); if (n !== cpSeq || cp !== c) return; cp.sug = l.map(x => ({ lugar: x.name, dir: x.dir, lat: x.lat, lng: x.lng, m: x.m })); copaBar() } catch (e) { } }, 380);
  }
});
$('#copa').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); e.target.blur() } });

/* ---- el resumen del mes, a pantalla completa y por tarjetas ---- */
const wr = { pend: '', i: 0, s: [], per: '', job: 0 };
const wrHash = () => { const m = /^#resumen-(\d{4}(?:-(?:0[1-9]|1[0-2]))?)$/.exec(location.hash); if (m) { wr.pend = m[1]; history.replaceState(history.state, '', location.pathname + location.search + '#copas') } };
// Al abrir la app con el resumen recién salido, se enseña solo una vez
function wrAuto() {
  if (!cpOk || !me || !base.length || document.documentElement.classList.contains('boot')) return;
  if (wr.pend) { const k = wr.pend; wr.pend = ''; if (copasDe(k).n) wrOpen(k); else toast(`En ${mesTx(k)} no apuntasteis copas`); return }
  const k = ultimoRes(); if (store.get('vino.wrap') === k || Date.now() - saleEl(k) > 8 * 864e5 || document.querySelector('dialog[open]') || pendingOpen || !copasDe(k).n) return;
  wrOpen(k);
}
function wrSlides(per) {
  const r = copasDe(per), ano = per.length === 4, nom = ano ? 'año ' + per : mesTx(per), s = [], med = ['🥇', '🥈', '🥉'];
  const lista = (cat, l) => `<ol class="wrl">${l.slice(0, 3).map((o, i) => `<li style="--i:${i}"><span>${med[i]}</span>${cpImg(cat, o)}<span class="wrn"><b>${esc(cpNom(cat, o))}</b><small>${esc(cat === 'bares' ? o.dir : cpSub(cat, o))}</small></span><strong>${num(o.n)}</strong></li>`).join('')}</ol>`;
  s.push(['ini', `<p class="wrk">La Cava</p><h2>${ano ? 'Vuestro ' + per : 'Vuestro ' + esc(nom)}<br>en copas</h2><p>Hernán y Baron</p>`]);
  s.push(['tot', `<p class="wrk">${ano ? 'Este año' : 'En ' + esc(nom)} habéis tomado</p><strong class="wrbig" data-num="${r.n}">${num(r.n)}</strong><h3>${r.n === 1 ? 'copa' : 'copas'}</h3><p>${r.vinos.length === 1 ? 'De un solo vino' : `De ${r.vinos.length} vinos distintos`}, en ${r.dias === 1 ? '1 día' : r.dias + ' días'}.</p>`]);
  if (r.vinos.length) s.push(['vin', `<p class="wrk">Los vinos que más habéis tomado</p>${podio('vinos', r.vinos)}`]);
  if (r.bodegas.length) { const u = bodPic(r.bodegas[0].k); s.push(['bod', `<p class="wrk">Vuestras bodegas</p><h2>${esc(r.bodegas[0].k)}</h2>${lista('bodegas', r.bodegas)}`, u]) }
  if (r.dos.length) { const p = Math.round(r.dos[0].n / r.dos.reduce((a, x) => a + x.n, 0) * 100); s.push(['dop', `<p class="wrk">${ano ? 'La D.O. del año' : 'La D.O. del mes'}</p><h2>${esc(r.dos[0].k)}</h2><p>${p === 100 ? 'No habéis salido de ahí.' : `El ${p} % de vuestras copas.`}</p>${r.dos.length > 1 ? `<div class="wrd">${r.dos.slice(0, 4).map((o, i) => `<div style="--w:${Math.max(6, Math.round(o.n / r.dos[0].n * 100))}%;--i:${i}"><span>${esc(o.k)}</span><u></u><b>${num(o.n)}</b></div>`).join('')}</div>` : ''}`]) }
  if (r.bares.length) s.push(['bar', `<p class="wrk">Vuestros bares</p><h2>${esc(r.bares[0].nom)}</h2>${lista('bares', r.bares)}`]);
  s.push(['cas', `<p class="wrk">¿En casa o fuera?</p><h2>${r.casa === r.fuera ? 'Empate' : r.casa > r.fuera ? 'Más de casa' : 'Más de bar'}</h2><div class="wrv"><div><strong>${num(r.casa)}</strong><small>en casa</small></div><div><strong>${num(r.fuera)}</strong><small>fuera</small></div></div>`]);
  const mx = Math.max(r.hernan, r.baron, 1);
  s.push(['due', `<p class="wrk">Hernán contra Baron</p><h2>${r.hernan === r.baron ? 'Empate' : 'Gana ' + (r.hernan > r.baron ? 'Hernán' : 'Baron')}</h2><div class="wrduel">${['hernan', 'baron'].map(k => `<div class="${K[k]}"><strong>${num(r[k])}</strong><i style="--hn:${(r[k] / mx).toFixed(3)}"></i><small>${P[k]}</small></div>`).join('')}</div>`]);
  const a = !ano && per.endsWith('-12') && yaSale(per.slice(0, 4)) ? per.slice(0, 4) : '';
  s.push(['fin', `<p class="wrk">${esc(may1(ano ? per : mesTx(per, true)))}</p><h2>${cuantas(r.n)}</h2><dl class="wrf">${[['Vino', r.vinos[0]?.w.n], ['Bodega', r.bodegas[0]?.k], ['D.O.', r.dos[0]?.k], ['Bar', r.bares[0]?.nom]].filter(x => x[1]).map(([t, v]) => `<div><dt>${t}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    <div class="wrac"><button type="button" class="btn" data-wshare>Compartir</button>${a ? `<button type="button" class="ghost" data-wr="${a}">Ver el año ${a}</button>` : ''}<button type="button" class="ghost" data-wagain>Verlo otra vez</button></div>`]);
  return s;
}
function wrOpen(per) {
  if (!yaSale(per)) { toast(`Sale el ${saleEl(per).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })} a las 12:00`); return }
  wr.per = per; wr.s = wrSlides(per); if (per === ultimoRes()) store.set('vino.wrap', per);
  $('#wrIn').innerHTML = `<div class="wrp" aria-hidden="true">${wr.s.map(() => '<i><u></u></i>').join('')}</div><button type="button" class="x" data-close aria-label="Cerrar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg></button><button type="button" class="wrz a" data-wgo="-1" aria-label="Anterior"></button><button type="button" class="wrz s" data-wgo="1" aria-label="Siguiente"></button><div id="wrs"></div>`;
  if (!$('#wrap').open) $('#wrap').showModal(); $('#wrIn').focus({ preventScroll: true }); wrGo(0);
}
function wrGo(i) {
  if (i < 0) i = 0; if (i >= wr.s.length) return; wr.i = i; const [k, h, u] = wr.s[i], b = $('#wrs');
  b.innerHTML = `<section class="wrc w-${k}">${u ? `<img class="wrbg" src="${esc(u)}" alt="">` : ''}<div>${h}</div></section>`;
  document.querySelectorAll('#wrIn .wrp i').forEach((e, j) => { e.className = j < i ? 'ya' : j === i ? 'va' : '' });
  if (k === 'fin' && wr.imgP !== wr.per) { wr.imgP = wr.per; wr.img = wrImg(wr.per); wr.img.catch(() => { wr.imgP = '' }) }
  cancelAnimationFrame(wr.job); const n = b.querySelector('[data-num]');
  if (n && !matchMedia('(prefers-reduced-motion:reduce)').matches) { const z = +n.dataset.num, t0 = performance.now(), f = t => { const p = Math.min(1, (t - t0) / 1100); n.textContent = num(Math.round(z * (1 - (1 - p) ** 3))); if (p < 1) wr.job = requestAnimationFrame(f) }; wr.job = requestAnimationFrame(f) }
}
// La tarjeta pasa sola al llenarse su barra; con el dedo puesto se queda quieta
$('#wrap').addEventListener('animationend', e => { if (e.target.matches('.wrp .va u') && wr.i < wr.s.length - 1) wrGo(wr.i + 1) });
for (const [n, v] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false]]) $('#wrap').addEventListener(n, () => $('#wrap').classList.toggle('para', v));
$('#wrap').addEventListener('close', () => { wr.imgP = ''; cancelAnimationFrame(wr.job); $('#wrap').classList.remove('para'); $('#wrIn').innerHTML = '' });
$('#wrap').addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
  if (d.close != null) animClose($('#wrap')); else if (d.wgo) wrGo(wr.i + +d.wgo); else if (d.wagain != null) wrGo(0); else if (d.wr) wrOpen(d.wr);
  else if (d.wshare != null) wrShare(t); else if (d.ck) { const c = t.closest('.w-vin'); if (c && byId(d.ck)) { animClose($('#wrap')); setTimeout(() => openSheet(d.ck), 230) } }
});
$('#wrap').addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); wrGo(wr.i + (e.key === 'ArrowRight' ? 1 : -1)) } });
// Imagen vertical (la medida de las historias) para mandarla por WhatsApp o Instagram
async function wrImg(per) {
  const r = copasDe(per), c = document.createElement('canvas'), W = c.width = 1080, H = c.height = 1920, x = c.getContext('2d');
  await Promise.all([document.fonts?.load('80px "DM Serif Display"'), document.fonts?.load('600 40px Inter')]).catch(() => {});
  x.fillStyle = '#160d08'; x.fillRect(0, 0, W, H);
  await new Promise(ok => { const i = new Image(); i.onload = () => { const h = 860, k = Math.max(W / i.width, h / i.height); x.drawImage(i, (W - i.width * k) / 2, (h - i.height * k) / 2, i.width * k, i.height * k); ok() }; i.onerror = ok; i.src = 'cava/nave.webp' });
  x.fillStyle = '#160d08'; x.fillRect(0, 860, W, H - 860);
  const g = x.createLinearGradient(0, 0, 0, 870); g.addColorStop(0, 'rgba(22,13,8,.5)'); g.addColorStop(.45, 'rgba(22,13,8,.25)'); g.addColorStop(1, '#160d08'); x.fillStyle = g; x.fillRect(0, 0, W, 870);
  const S = '"DM Serif Display",Georgia,serif', I = 'Inter,system-ui,sans-serif', cab = (t, w) => { if (x.measureText(t).width <= w) return t; while (t.length > 1 && x.measureText(t + '…').width > w) t = t.slice(0, -1); return t.trimEnd() + '…' };
  x.textAlign = 'center'; x.shadowColor = 'rgba(0,0,0,.7)'; x.shadowBlur = 24;
  x.fillStyle = '#e9cf86'; x.font = `600 34px ${I}`; x.fillText('LA CAVA · HERNÁN Y BARON', W / 2, 130);
  x.fillStyle = '#fff3e4'; x.font = `112px ${S}`; x.fillText(cab(may1(mesTx(per, true)), 980), W / 2, 270);
  x.font = `300px ${S}`; x.fillText(num(r.n), W / 2, 640); x.fillStyle = '#f3cf9c'; x.font = `600 46px ${I}`; x.fillText(r.n === 1 ? 'copa' : 'copas', W / 2, 720); x.shadowBlur = 0;
  x.textAlign = 'left'; let y = 850;
  for (const [t, l] of [['Vinos', r.vinos.map(o => [o.w.n, o.n])], ['Bodegas', r.bodegas.map(o => [o.k, o.n])], ['Bares', r.bares.map(o => [o.nom, o.n])]]) {
    if (!l.length) continue; x.fillStyle = '#e9cf86'; x.font = `600 34px ${I}`; x.fillText(t.toUpperCase(), 90, y); y += 64;
    l.slice(0, 3).forEach(([n, k], i) => { x.fillStyle = '#c98f45'; x.font = `52px ${S}`; x.fillText(String(i + 1), 90, y); x.fillStyle = '#fff3e4'; x.fillText(cab(n, 740), 150, y); x.textAlign = 'right'; x.fillStyle = '#f3cf9c'; x.font = `600 42px ${I}`; x.fillText(num(k), 990, y); x.textAlign = 'left'; y += 72 }); y += 44;
  }
  if (r.dos.length) { x.textAlign = 'center'; x.fillStyle = '#f3cf9c'; x.font = `600 38px ${I}`; x.fillText(cab(`Nuestra D.O.: ${r.dos[0].k}`, 960), W / 2, 1850) }
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('imagen')), 'image/png'));
}
async function wrShare(b) {
  b.disabled = true;
  try {
    const f = new File([await (wr.imgP === wr.per ? wr.img : wrImg(wr.per))], `la-cava-${wr.per}.png`, { type: 'image/png' });
    if (navigator.canShare?.({ files: [f] }) && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ files: [f] }) } catch (e) { if (e?.name !== 'AbortError') throw e } }
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); toast('Imagen descargada') }
  } catch (e) { console.error(e); toast('No se pudo preparar la imagen') } finally { b.disabled = false }
}
/* ---- el aviso del último día del mes: lo manda el sumiller solo, así que necesita saber a qué móviles ---- */
let avi = null; // null: aún no se sabe; { kv, n }
async function avisoCall(kind) {
  if (!CFG.chatUrl || !auth?.currentUser) return null;
  try { const token = await auth.currentUser.getIdToken(), r = await fetch(CFG.chatUrl.replace(/\/+$/, '') + '/push', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, who: me, kind }) }); return r.ok ? await r.json() : { viejo: r.status === 400 } } catch (e) { return null }
}
async function avisoSync() { const r = await avisoCall('sync'); if (r) avi = r; if (st.tab === 'copas') cpAviso() }
async function cpAviso() {
  const b = $('#cpav'); if (!b) return; const on = !!store.get('vino.push') && pushOK() && Notification.permission === 'granted';
  const h = !on ? `<span>🔔 Activa los avisos para que te llegue el resumen el último día del mes a las 12:00.</span><button type="button" class="ghost sm" data-pon>Activar</button>`
    : avi?.kv ? `<span>🔔 El aviso del resumen está listo: último día del mes a las 12:00.</span><button type="button" class="ghost sm" data-ptest>Probar</button>`
      : avi ? `<span>🔔 El resumen saldrá al abrir la app. Para que además llegue el aviso, falta ${avi.viejo ? 'pegar el sumiller nuevo' : 'conectar el almacén «AVISOS»'} en Cloudflare.</span>` : '';
  if (b._h !== h) { b._h = h; b.innerHTML = h; b.hidden = !h }
}
async function avisoPrueba(b) { b.disabled = true; const r = await avisoCall('prueba'); b.disabled = false; toast(r?.sent ? 'Aviso enviado: te llega en unos segundos' : 'No ha salido. Apaga y enciende la campana y prueba otra vez') }

