/* ---------- planes: «Qué abro hoy» y «Ruta de bodegas» ---------- */
const plan = { k: store.get('vino.plan') === 'ruta' ? 'ruta' : 'hoy' };
const jget = (k, d) => { try { return { ...d, ...JSON.parse(store.get(k) || '{}') } } catch { return { ...d } } };
const qo = jget('vino.qo', { dish: 'carne', who: 'both', max: 0, ver: '', casa: false });
if (!qo.ver) qo.ver = qo.nuevos === false ? 'si' : 'all'; delete qo.nuevos; // all: todos · no: solo sin probar · si: solo probados
const ru = jget('vino.ruta', { from: 'Palencia', lat: 42.010, lng: -4.528, h: 2, col: 'all', zona: 'all', pend: false, sel: [], dur: {}, done: {}, start: '10:00', comer: true, rest: null });
if (!Array.isArray(ru.sel)) ru.sel = []; if (typeof ru.dur !== 'object' || !ru.dur) ru.dur = {}; if (typeof ru.done !== 'object' || !ru.done) ru.done = {}; ru.busy = false; if (!(ru.rest && typeof ru.rest.n === 'string' && typeof ru.rest.lat === 'number' && typeof ru.rest.lng === 'number')) ru.rest = null;
const saveQo = () => store.set('vino.qo', JSON.stringify(qo));
const saveRu = () => { const { busy, ...o } = ru; store.set('vino.ruta', JSON.stringify(o)) };
// Cada plato: qué color le va (0 a 1), cómo tiene que ser el vino (0-100) y qué toques le van bien
const PLATOS = [
  ['carne', '🥩', 'Carne roja', { T: 1, R: .15 }, { cuerpo: 75, tanino: 65, acidez: 50 }, ['negra', 'madera', 'esp', 'tierra']],
  ['cordero', '🍖', 'Cordero o lechazo', { T: 1, R: .2 }, { cuerpo: 65, tanino: 55, acidez: 55 }, ['roja', 'tierra', 'esp', 'madera']],
  ['cerdo', '🥓', 'Cerdo e ibéricos', { T: 1, R: .6, B: .3 }, { cuerpo: 55, tanino: 45, acidez: 55 }, ['roja', 'esp', 'madera']],
  ['aves', '🍗', 'Pollo y aves', { T: .7, R: .85, B: .8 }, { cuerpo: 45, tanino: 30, acidez: 58 }, ['roja', 'blanca', 'flor']],
  ['pescado', '🐟', 'Pescado blanco', { B: 1, R: .4 }, { cuerpo: 35, acidez: 72, dulce: 10 }, ['citr', 'blanca', 'tierra', 'verde']],
  ['marisco', '🦐', 'Marisco', { B: 1, R: .3 }, { cuerpo: 30, acidez: 78, dulce: 8 }, ['citr', 'tierra', 'verde']],
  ['azul', '🍣', 'Atún, salmón o sushi', { B: .85, R: 1, T: .35 }, { cuerpo: 45, tanino: 25, acidez: 66 }, ['citr', 'roja', 'blanca']],
  ['arroz', '🥘', 'Arroz o paella', { B: .8, R: 1, T: .5 }, { cuerpo: 45, tanino: 30, acidez: 62 }, ['roja', 'blanca', 'citr', 'verde']],
  ['pasta', '🍝', 'Pasta o pizza', { T: .9, R: .8, B: .5 }, { cuerpo: 50, tanino: 40, acidez: 62 }, ['roja', 'esp', 'verde']],
  ['curado', '🧀', 'Queso curado', { T: 1, B: .35, R: .1 }, { cuerpo: 70, tanino: 55, acidez: 50 }, ['negra', 'madera', 'seco', 'tierra']],
  ['suave', '🐐', 'Queso suave o de cabra', { B: 1, R: .6, T: .3 }, { cuerpo: 40, acidez: 70 }, ['citr', 'blanca', 'verde']],
  ['guiso', '🍲', 'Guiso o legumbre', { T: 1, R: .4, B: .1 }, { cuerpo: 65, tanino: 55, acidez: 52 }, ['negra', 'esp', 'tierra']],
  ['caza', '🦌', 'Caza', { T: 1 }, { cuerpo: 80, tanino: 65, acidez: 52 }, ['negra', 'tierra', 'esp', 'madera']],
  ['picoteo', '🫒', 'Picoteo o aperitivo', { B: .9, R: 1, T: .6 }, { cuerpo: 35, tanino: 25, acidez: 68 }, ['citr', 'roja', 'blanca', 'seco']],
  ['postre', '🍰', 'Postre', { B: 1, R: .6, T: .3 }, { dulce: 70, acidez: 55 }, ['blanca', 'seco', 'madera']]
].map(([k, ico, n, col, t, f]) => ({ k, ico, n, col, t, f }));
const FAMN = { roja: 'fruta roja', negra: 'fruta negra', citr: 'cítricos', blanca: 'fruta blanca', flor: 'flores', madera: 'madera', esp: 'especias', tierra: 'mineral', verde: 'hierbas', seco: 'frutos secos' };
function pairFit(w, d) {
  const cw = d.col[w.c] || 0; if (!cw) return null;
  const p = profOf(w); let s = 0, n = 0;
  for (const [k, t] of Object.entries(d.t)) { const v = p[k]; if (typeof v === 'number') { s += Math.abs(v - t); n++ } }
  const df = n ? Math.max(0, 1 - s / n / 40) : .5;
  const fs = new Set((p.notas || []).map(famOf)), fm = d.f.filter(f => fs.has(f));
  return { v: cw * (.65 * df + .35 * Math.min(1, fm.length / 2)), fm, p };
}
const styleTxt = (w, p) => {
  const c = { T: 'Tinto', B: 'Blanco', R: 'Rosado' }[w.c] || 'Vino', cu = p.cuerpo;
  return c + (cu >= 66 ? ' con mucho cuerpo' : cu >= 48 ? (w.c === 'T' ? ' de cuerpo medio' : ' con cuerpo') : ' ligero') + (p.acidez >= 70 ? ' y fresco' : '') + (p.dulce >= 50 ? ' y dulce' : '');
};
function openToday() {
  const d = PLATOS.find(x => x.k === qo.dish) || PLATOS[0], whos = qo.who === 'both' ? ['hernan', 'baron'] : [qo.who];
  const out = [];
  for (const w of all()) {
    if (qo.casa && !whos.some(k => casaN(w.id, k))) continue;
    const pr = priceOf(w); if (qo.max && !(pr > 0 && pr <= qo.max)) continue;
    const real = whos.map(k => rt(w.id, k)?.s ?? null);
    const prob = real.some(x => x != null); if (qo.ver === 'no' ? prob : qo.ver === 'si' && !prob) continue;
    const pf = pairFit(w, d); if (!pf || pf.v < .3) continue;
    const vs = whos.map((k, i) => real[i] ?? predC(w, k)?.v ?? null), ok = vs.filter(x => x != null);
    const e = ok.length ? ok.reduce((a, b) => a + b, 0) / ok.length : 6.5;
    out.push({ w, e, real: real.every(x => x != null), some: real.some(x => x != null), pf, pi: priceInfo(w), sc: .55 * e / 10 + .45 * pf.v, px: qo.max ? Math.min(1, pr / qo.max) : 0 });
  }
  // De los que mejor encajan se saca una tanda distinta cada vez. Los que ya han salido esperan a que salgan los demás,
  // y con presupuesto se tira un poco hacia los que se acercan a él. Al volver a pintar (sin cambiar nada) sale la misma tanda.
  const key = JSON.stringify([qo.dish, qo.who, qo.max, qo.ver, qo.casa]), byW = new Map(out.map(o => [o.w.id, o]));
  let pick = qoT.key === key ? qoT.ids.map(id => byW.get(id)).filter(Boolean) : [];
  const rk = o => o.sc + .08 * o.px, l = out.sort((a, b) => rk(b) - rk(a)), top = l[0] ? rk(l[0]) : 0;
  const pool = l.filter((o, i) => i < 8 || (i < 64 && rk(o) >= top - .16));
  if (!pick.length && pool.length) {
    const nb = new Map(), take = (from, n) => {
      const c = from.map(o => [o, Math.random() ** (1 / Math.exp((rk(o) - top) * 9))]).sort((a, b) => b[1] - a[1]);
      for (const [o] of c) { if (pick.length >= n) break; const k = norm(o.w.b); if (pick.includes(o) || (nb.get(k) || 0) >= 2) continue; nb.set(k, (nb.get(k) || 0) + 1); pick.push(o) }
    };
    take(pool.filter(o => !qoSeen.includes(o.w.id)), 8);
    if (pick.length < 8) { // ya han salido casi todos: se completa con los que hace más que no salen
      const old = pool.filter(o => qoSeen.includes(o.w.id)).sort((a, b) => qoSeen.indexOf(a.w.id) - qoSeen.indexOf(b.w.id));
      for (let i = 0; i < old.length && pick.length < 8; i += 8) take(old.slice(i, i + 8), 8);
    }
    const ids = pick.map(o => o.w.id); qoT = { key, ids };
    qoSeen = qoSeen.filter(id => !ids.includes(id)).concat(ids).slice(-160); store.set('vino.qovis', JSON.stringify(qoSeen));
  }
  pick.sort((a, b) => rk(b) - rk(a));
  return { d, pick, more: pool.length > pick.length };
}
let qoT = { key: '', ids: [] }, qoSeen = [];
try { const x = JSON.parse(store.get('vino.qovis') || '[]'); if (Array.isArray(x)) qoSeen = x } catch { }
let dishAll = false;
function renderHoy() {
  const { d, pick, more } = openToday(), os = qo.who === 'both', yo = qo.who === me;
  const enj = o => enj0(o) + (casaN(o.w.id, os ? null : qo.who) ? `<span class="chp eur">🏠 ${casaN(o.w.id, os ? null : qo.who)} en la bodega</span>` : '');
  const enj0 = o => o.real ? `<span class="chp ok">${os ? 'Os gustó' : yo ? 'Te gustó' : 'Le gustó'} · ${num(Math.round(o.e * 10) / 10)}</span>`
    : `<span class="chp">${o.some ? 'Nota' : 'Sin probar · nota prevista'} ≈ ${pTxt(o.e)}</span>`;
  const items = pick.map((o, i) => `<button class="rk qo${i < 3 ? ' top' + (i + 1) : ''}" data-id="${esc(o.w.id)}" style="--i:${i}"><span class="n">${i + 1}</span>${pic(o.w, 'xs')}<span><span class="nm">${esc(o.w.n)}</span><span class="mt">${esc(o.w.b)} · ${esc(o.w.r)}${o.pi ? ` · <b class="eu">${esc(ptxt(o.pi))}</b>` : ''}</span>
    <span class="chs">${enj(o)}<span class="chp">${esc(styleTxt(o.w, o.pf.p))}</span>${o.pf.fm.slice(0, 2).map(f => `<span class="tq ${f}">${esc(FAMN[f])}</span>`).join('')}</span></span><span class="qring" style="--p:${Math.round(o.sc * 100)}"><b>${Math.round(o.sc * 100)}<small>%</small></b></span></button>`).join('');
  return `<div class="phero hoy"><span class="phi" aria-hidden="true">${d.ico}</span><small>Maridaje</small><h3>¿Qué abrimos hoy?</h3><p>Elige qué vais a comer y cuánto queréis gastar: os saco los vinos de la lista que mejor le van al plato y más os pueden gustar.</p></div>
    <div class="dish" role="group" aria-label="Plato">${(() => { const N = 7, sel = PLATOS.findIndex(x => x.k === d.k), l = dishAll || sel >= N ? PLATOS : PLATOS.slice(0, N);
      return l.map(x => `<button data-dish="${x.k}" aria-pressed="${x.k === d.k}"><span aria-hidden="true">${x.ico}</span>${esc(x.n)}</button>`).join('') + (l.length < PLATOS.length ? `<button class="dmore" data-dmore="1"><span aria-hidden="true">＋</span>${PLATOS.length - N} platos más</button>` : dishAll && sel < N ? `<button class="dmore" data-dmore="0"><span aria-hidden="true">−</span>Ver menos</button>` : '') })()}</div>
    <div class="qpanel"><div class="qrow"><span class="ql">Para</span><div class="chips">${[['both', 'Los dos'], ['hernan', 'Hernán'], ['baron', 'Baron']].map(([k, t]) => `<button data-qw="${k}" aria-pressed="${qo.who === k}">${t}</button>`).join('')}</div></div>
    <div class="qrow"><span class="ql">Hasta</span><div class="chips">${[[10, '10 €'], [15, '15 €'], [20, '20 €'], [30, '30 €'], [50, '50 €'], [0, 'Sin límite']].map(([k, t]) => `<button data-qm="${k}" aria-pressed="${qo.max === k}">${t}</button>`).join('')}</div></div>
    <div class="qrow"><span class="ql">Vinos</span><div class="chips">${[['all', 'Todos'], ['no', '✨ Sin probar'], ['si', 'Ya probados']].map(([k, t]) => `<button data-qv="${k}" aria-pressed="${qo.ver === k}">${t}</button>`).join('')}</div></div>
    <label class="qtog"><input type="checkbox" id="qcasa" ${qo.casa ? 'checked' : ''}> 🏠 Solo lo que ${os ? 'tenéis' : yo ? 'tienes' : 'tiene'} en la bodega</label></div>
    <h3 class="qhd"><span aria-hidden="true">${d.ico}</span> <b>${qo.ver === 'no' ? 'Por descubrir con' : 'Buenas opciones para'} ${esc(d.n.toLowerCase())}</b></h3>
    ${items && more ? items + '<button class="btn qmix" type="button" data-qmix="1">🔄 Dame otras opciones</button>' : items || `<p class="empty">No hay vinos que encajen${qo.casa ? ' entre los que hay en la bodega' : ''}${qo.max ? ' por ese precio' : ''}. Prueba a subir el presupuesto${qo.ver === 'all' ? '' : ' o a poner «Todos» en Vinos'}.</p>`}
    ${d.k === 'postre' ? '<small class="anaf">En la lista casi no hay vinos dulces: estos son los que mejor aguantan un postre.</small>' : ''}
    <small class="anaf">El % mezcla lo bien que va con el plato (color, cuerpo, tanino, acidez y toques) y lo que ${os ? 'os' : yo ? 'te' : 'le'} va a gustar según ${os ? 'vuestras' : yo ? 'tus' : 'sus'} notas. Precios con ≈: orientativos de tienda.</small>`;
}

/* Ruta de bodegas: desde dónde salís, cuánto tiempo de coche como mucho, tipo de vino, D.O. y, si queréis, solo las de Pendientes.
   Las bodegas tienen la ubicación aproximada de su pueblo (ubic.json) y el tiempo es una estimación por carretera.
   Las que elegís forman el «plan del día»: en vuestro orden, con horas, comida, fichas de cada bodega y marcadas según las vais haciendo. */
let UB = null, ubP = null;
const loadUbic = () => ubP || (ubP = fetch('ubic.json').then(r => { if (!r.ok) throw 0; return r.json() }).then(j => { UB = j; return j }).catch(e => { ubP = null; throw e }));
const hav = (a, b) => { const r = Math.PI / 180, dl = (b[0] - a[0]) * r, dn = (b[1] - a[1]) * r, x = Math.sin(dl / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dn / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)) };
const isl = p => p[0] < 30; // Canarias
const drive = (a, b) => isl(a) !== isl(b) ? Infinity : Math.round(hav(a, b) * 1.25 / 75 * 60 + 8);
const hm = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''}`;
const clock = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0') };
const ruQ = o => mapQ({ b: o.b, zone: o.r });
function ruGroups() {
  const g = new Map();
  for (const w of all()) { const k = w.b + '|' + w.r; (g.get(k) || g.set(k, { k, b: w.b, r: w.r, ws: [] }).get(k)).ws.push(w) }
  for (const o of g.values()) { o.town = UB?.b[o.k] || ''; o.pos = o.town ? UB.t[o.town] : null }
  return g;
}
// En la ruta, «Ribera del Duero» incluye también a las vecinas que no son de la D.O. (Abadía Retuerta, Quinta Sardonia, Mauro…), igual que la pestaña Ribera
const enZona = (o, z) => o.r === z || (z === 'Ribera del Duero' && (o.r === 'Sardón de Duero' || (o.r === 'Castilla y León' && o.ws.some(w => w.c === 'T'))));
function ruStops(g) {
  const pB = new Set(penBods().filter(o => !o.done).map(o => o.b)), pW = new Set(penWines().filter(o => !o.done).map(o => o.w.id));
  const o0 = [ru.lat, ru.lng], out = []; let sin = 0, lejos = 0;
  for (const o of g.values()) {
    if (ru.zona !== 'all' && !enZona(o, ru.zona)) continue;
    const ws = o.ws.filter(w => ru.col === 'all' || w.c === ru.col); if (!ws.length) continue;
    const pb = pB.has(o.b), pv = ws.filter(w => pW.has(w.id)); if (ru.pend && !pb && !pv.length) continue;
    if (!o.pos) { sin++; continue }
    const t = drive(o0, o.pos); if (ru.h && t > ru.h * 60) { lejos++; continue }
    const sc = ws.map(w => avg(w.id)).filter(x => x != null);
    out.push({ ...o, ws, t, pb, pv, sc: sc.length ? sc.reduce((a, b) => a + b, 0) / sc.length : null, ns: sc.length });
  }
  out.sort((a, b) => a.t - b.t || a.b.localeCompare(b.b, 'es'));
  return { l: out, sin, lejos };
}
function ruNearest(l) { // vecino más cercano desde el punto de salida
  let cur = [ru.lat, ru.lng]; const left = l.slice(), out = [];
  while (left.length) { let bi = 0, bt = Infinity; left.forEach((o, i) => { const t = drive(cur, o.pos); if (t < bt) { bt = t; bi = i } }); const o = left.splice(bi, 1)[0]; out.push(o); cur = o.pos }
  return out;
}
// El día, parada a parada: llegada, visita, comida y vuelta
function ruDay(sel) {
  const [h0, m0] = (ru.start || '10:00').split(':').map(Number); let t = (h0 || 0) * 60 + (m0 || 0), prev = [ru.lat, ru.lng], comido = !ru.comer;
  const steps = [], comer = o => { const p = ru.rest && [ru.rest.lat, ru.rest.lng], leg = p ? drive(prev, p) : 0; steps.push({ comida: true, leg, ini: t + leg, fin: t + leg + 90, o }); t += leg + 90; if (p) prev = p };
  for (const o of sel) {
    const leg = drive(prev, o.pos), dur = ru.dur[o.k] || 90, ini = t + leg, fin = ini + dur;
    steps.push({ o, leg, ini, fin, dur }); t = fin; prev = o.pos;
    if (!comido && fin >= 13 * 60 + 15) { comer(o); comido = true }
  }
  if (!comido && sel.length) comer(steps[steps.length - 1].o)
  const back = sel.length ? drive(prev, [ru.lat, ru.lng]) : 0;
  return { steps, back, end: t + back };
}
// Ficha de la visita (la busca el sumiller en internet y se guarda para los dos)
let BI = {}; const BIB = {}, ruOpen = new Set();
const biId = k => bslug(k.replace('|', ' ')).slice(0, 120) || 'x';
const biGet = k => { const id = biId(k); if (BI[id]) return BI[id]; try { const j = JSON.parse(localStorage.getItem('vino.bi.' + id) || 'null'); if (j?.info) return j } catch { } return null };
async function biFetch(o) {
  const url = (CFG.chatUrl || '').trim(); if (!url) { toast('El sumiller no está conectado'); return }
  BIB[o.k] = 'busy'; renderPlan(); if (bodOpen && $('#bod').open) renderBodInfo();
  try {
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 70000);
    const r = await fetch(url.replace(/\/$/, '') + '/bodinfo', { method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ b: o.b, zona: o.r, pueblo: o.town, vinos: o.ws.slice(0, 8).map(w => w.n) }) });
    clearTimeout(tm);
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.info) throw new Error(d.error || (r.status === 404 || r.status === 405 ? 'Hay que actualizar el código del sumiller en Cloudflare para tener las fichas.' : 'No se ha podido sacar la información.'));
    const j = { info: d.info, sources: d.sources || [], search: !!d.search, t: Date.now() }, id = biId(o.k);
    BI[id] = j; try { localStorage.setItem('vino.bi.' + id, JSON.stringify(j)) } catch { }
    delete BIB[o.k];
    if (fs && me) api.setDoc(api.doc(fs, 'bodinfo', id), { b: o.b.slice(0, 90), z: o.r.slice(0, 60), j: JSON.stringify(j).slice(0, 19000), who: me, t: j.t }).catch(e => { if (e?.code !== 'permission-denied') console.warn(e) });
  } catch (e) { BIB[o.k] = e.name === 'AbortError' ? 'Ha tardado demasiado. Prueba otra vez.' : e.message }
  renderPlan(); if (bodOpen && $('#bod').open) renderBodInfo();
}
function biHtml(o, ctxDay) {
  const j = biGet(o.k), busy = BIB[o.k] === 'busy', err = !busy && BIB[o.k];
  if (!j) return `<div class="bif">${busy ? '<p class="bifw"><span class="spin" aria-hidden="true"></span>Buscando información de la bodega… (tarda unos 10-20 s)</p>' : `${err ? `<p class="biferr">${esc(err)}</p>` : '<p class="bifw">Cómo es la bodega, el entorno, las visitas y cómo es tomarse algo allí. Se busca una vez en internet y queda guardado para los dos.</p>'}<button class="btn sm" data-rget="${esc(o.k)}">✨ ${err ? 'Reintentar' : 'Buscar la ficha'}</button>`}</div>`;
  const i = j.info, sec = (ico, t, v) => v ? `<div class="bis"><b>${ico} ${t}</b><p>${esc(v)}</p></div>` : '';
  return `<div class="bif">${i.resumen ? `<p class="bir">${esc(i.resumen)}</p>` : ''}
    ${sec('🏛️', 'La bodega', i.bodega)}${sec('🌄', 'El entorno', i.entorno)}${sec('🍷', 'La experiencia', i.experiencia)}
    ${i.visitas?.length ? `<div class="bis"><b>🎟️ Visitas</b><ul class="biv">${i.visitas.map(v => `<li><span>${esc(v.nombre)}</span><small>${esc([v.duracion, v.precio].filter(Boolean).join(' · '))}</small></li>`).join('')}</ul></div>` : ''}
    ${sec('📅', 'Reserva', i.reserva)}${sec('🕙', 'Horario', i.horario)}${sec('🍽️', 'Dónde comer', i.comer)}${sec('💡', 'Consejo', i.consejo)}
    <div class="bifoot">${i.web ? `<a href="${esc(i.web)}" target="_blank" rel="noopener">Web de la bodega</a>` : ''}${(j.sources || []).slice(0, 3).map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a>`).join('')}
      <button class="lnk" data-rget="${esc(o.k)}">${busy ? 'Actualizando…' : 'Actualizar'}</button></div>
    <small class="anaf">${j.search ? 'Sacado de internet' : 'Sin búsqueda en internet (puede estar desfasado)'} el ${day(j.t)}. Precios y horarios orientativos: confirmadlo al reservar.</small></div>`;
}
// ---- Dónde comer: los restaurantes mejor valorados en Google Maps cerca de las bodegas del plan (o de la D.O. elegida)
// Las notas no se guardan: se piden al sumiller cada vez que se abre la app (así lo pide Google y así están al día).
const RS = {}, rst = { town: '', more: false, ord: 'nota', txt: '', busy: false }; let rsT = 0;
const restQ = x => x.n + ', ' + (x.dir || x.town || '');
const telA = t => t ? `<a class="ghost sm" href="tel:${esc(String(t).replace(/[^\d+]/g, ''))}">📞 Llamar</a>` : '';
const gmUrl = x => /^https:\/\/(maps|www)\.google\.[a-z.]+\//.test(x.url || '') ? x.url : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(restQ(x));
const gmTown = t => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('mejores restaurantes en ' + t);
async function rsLoad(town, pos) {
  const url = (CFG.chatUrl || '').trim(); if (RS[town] || !pos) return;
  if (!url || !auth?.currentUser || Date.now() - (+store.get('vino.nog') || 0) < 864e5) { RS[town] = { err: 'nokey' }; return }
  RS[town] = { busy: true };
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 12000);
  try {
    const r = await fetch(url.replace(/\/+$/, '') + '/places', { method: 'POST', headers: { 'content-type': 'application/json' }, signal: ctl.signal, body: JSON.stringify({ comer: 1, lat: pos[0], lng: pos[1], token: await auth.currentUser.getIdToken() }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !Array.isArray(d.items)) { console.warn('comer', r.status, d.error); if (r.status === 501) store.set('vino.nog', String(Date.now())); RS[town] = { err: r.status === 501 ? 'nokey' : r.status === 429 ? 'cupo' : r.status === 400 ? 'viejo' : 'fallo' } }
    else RS[town] = { items: d.items.filter(x => typeof x?.name === 'string' && typeof x.r === 'number' && typeof x.lat === 'number' && typeof x.lng === 'number').map(x => ({ id: String(x.id), n: x.name.slice(0, 80), r: x.r, k: +x.n || 0, p: +x.p || 0, tipo: String(x.tipo || '').slice(0, 40), dir: String(x.dir || '').slice(0, 120), lat: x.lat, lng: x.lng, url: String(x.url || ''), tel: String(x.tel || '').slice(0, 24), town, t: drive(pos, [x.lat, x.lng]) - 8 })) };
  } catch (e) { RS[town] = { err: 'fallo' } }
  clearTimeout(to); renderPlan();
}
async function rsMano(town) {
  const txt = rst.txt.trim(); if (!txt || rst.busy) return;
  const m = parseMaps(txt), n = (m ? m.name : /^https?:/i.test(txt) ? '' : txt).replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!n) { toast('Ese enlace no trae el nombre. Escribe el nombre del restaurante.'); return }
  const o = [...ruGroups().values()].find(o => o.town === town && o.pos); if (!o) return;
  let pos = m?.lat != null ? [m.lat, m.lng] : null, dir = m?.dir || '';
  if (!pos) { // sin enlace: se busca dónde está en OpenStreetMap (gratis); si no sale, vale la posición del pueblo
    rst.busy = true; renderPlan(); const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 5000);
    try {
      const [a, b] = o.pos, r = await fetch(`https://photon.komoot.io/api/?limit=10&lat=${a}&lon=${b}&bbox=${(b - .25).toFixed(3)},${(a - .18).toFixed(3)},${(b + .25).toFixed(3)},${(a + .18).toFixed(3)}&q=${encodeURIComponent(n)}`, { signal: ctl.signal });
      const ts = norm(n).split(/[^a-z0-9]+/).filter(t => t.length > 2 && !['restaurante', 'asador', 'meson', 'bar', 'del', 'los', 'las'].includes(t));
      const f = ((await r.json()).features || []).find(f => POI.has(f.properties?.osm_key) && ts.length && ts.every(t => norm(f.properties.name).includes(t)));
      if (f) { pos = [f.geometry.coordinates[1], f.geometry.coordinates[0]]; dir = [f.properties.street, f.properties.city].filter(Boolean).join(', ') }
    } catch (e) { }
    clearTimeout(to); rst.busy = false;
  }
  if (!pos || hav(pos, o.pos) > 80) pos = o.pos;
  ru.rest = { id: 'mano', n, dir, town, lat: pos[0], lng: pos[1], tel: '' }; ru.comer = true; rst.txt = ''; saveRu(); renderPlan(); toast(n + ', puesto en el plan');
}
function comerHtml(sel, l, D) {
  const T = new Map(); for (const o of sel.length ? sel : ru.zona !== 'all' ? l : []) { const x = T.get(o.town) || { t: o.town, pos: o.pos, n: 0 }; x.n++; T.set(o.town, x) }
  let ts = [...T.values()]; if (!ts.length) return ''; if (!sel.length) ts = ts.sort((a, b) => b.n - a.n).slice(0, 6);
  const def = D?.steps.find(s => s.comida)?.o.town, cur = T.has(rst.town) && ts.some(x => x.t === rst.town) ? rst.town : def || ts[0].t, d = RS[cur];
  clearTimeout(rsT); if (!d) rsT = setTimeout(() => { if (st.tab === 'planes' && plan.k === 'ruta' && !document.hidden) rsLoad(cur, T.get(cur).pos) }, 900); // espera un poco por si se están tocando varias bodegas seguidas
  const all = d?.items ? rst.ord === 'cerca' ? d.items.slice().sort((a, b) => a.t - b.t || b.r - a.r) : d.items : [], show = rst.more ? all : all.slice(0, 4);
  const it = (x, i) => { const on = ru.rest?.id === x.id;
    return `<div class="rsi${on ? ' on' : ''}"><span class="rsn"><b>${x.r.toFixed(1).replace('.', ',')}</b><i aria-hidden="true">★</i></span><div class="rsx"><b>${esc(x.n)}</b><small>${[x.k.toLocaleString('es-ES') + (x.k === 1 ? ' opinión' : ' opiniones'), x.p ? '€'.repeat(x.p) : '', x.tipo].filter(Boolean).map(esc).join(' · ')}</small><small>${esc(x.dir)}${x.t > 2 ? ` · a ≈ ${x.t} min de ${esc(cur)}` : ''}</small>
      <div class="tla">${sel.length ? `<button class="${on ? 'btn' : 'ghost'} sm" data-rrest="${esc(x.id)}" aria-pressed="${on}">${on ? '✓ En el plan' : 'Comer aquí'}</button>` : ''}<a class="ghost sm" href="${esc(gmUrl(x))}" target="_blank" rel="noopener">Ver en Maps</a>${telA(x.tel)}</div></div></div>` };
  // sin las notas dentro de la app: se miran en Google Maps y el que elijáis se apunta aquí
  const mano = `<a class="btn rsg" href="${esc(gmTown(cur))}" target="_blank" rel="noopener">Ver restaurantes en ${esc(cur)}</a><p class="rsp">Se abre Google Maps, con las notas y las opiniones.</p>
    ${sel.length ? `<form id="rsf" data-t="${esc(cur)}"><label class="lb" for="rsin">¿Ya habéis elegido? Ponlo en el plan</label><div class="rfi"><input id="rsin" maxlength="400" autocomplete="off" enterkeyhint="done" placeholder="Nombre o enlace de Google Maps" value="${esc(rst.txt)}"><button class="ghost sm" type="submit">${rst.busy ? 'Poniendo…' : 'Añadir'}</button></div></form>` : '<p class="rsp">Añade alguna bodega con el <b>+</b> y podrás poner el restaurante en el plan del día.</p>'}`;
  const body = !d?.items ? (d?.err === 'cupo' ? '<p class="bifw">Por hoy se ha llegado al límite gratis de búsquedas. Mañana vuelven a salir aquí.</p>' : '') + mano
      : !all.length ? `<p class="bifw">Google Maps no tiene restaurantes con nota cerca de ${esc(cur)}.</p>`
        : `<div class="chips rso">${[['nota', '★ Mejor nota'], ['cerca', 'Más cerca']].map(([k, t]) => `<button data-rso="${k}" aria-pressed="${rst.ord === k}">${t}</button>`).join('')}</div>${show.map(it).join('')}${all.length > 4 ? `<button class="ghost rsm" data-rsm="1">${rst.more ? 'Ver menos' : `Ver ${all.length - 4} más`}</button>` : ''}<small class="anaf">Notas y opiniones de Google Maps. «Mejor nota» tiene en cuenta también cuántas opiniones hay.</small>`;
  return `<div class="rsb"><h3>🍽️ Dónde comer</h3><p class="rsp">${sel.length ? 'Cerca de las bodegas de vuestro plan' : 'En los pueblos con más bodegas de ' + esc(ru.zona)}</p>${ts.length > 1 ? `<div class="chips">${ts.map(x => `<button data-rst="${esc(x.t)}" aria-pressed="${x.t === cur}">${esc(x.t)}</button>`).join('')}</div>` : `<p class="rsp"><b>${esc(cur)}</b></p>`}${body}</div>`;
}
function renderRuta() {
  if (!UB) { loadUbic().then(() => { if (st.tab === 'planes' && plan.k === 'ruta') renderPlan() }, () => { const e = $('#rutab'); if (e) e.innerHTML = '<p class="empty">No se han podido cargar las ubicaciones. Revisa la conexión y vuelve a entrar.</p>' }); return '<div id="rutab"><p class="empty">Cargando bodegas…</p></div>' }
  const g = ruGroups(), zs = {}; for (const o of g.values()) if (o.pos) zs[o.r] = (zs[o.r] || 0) + o.ws.length;
  const zl = Object.keys(zs).sort((a, b) => zs[b] - zs[a] || a.localeCompare(b, 'es'));
  if (ru.zona !== 'all' && !zs[ru.zona]) ru.zona = 'all';
  if (g.size) ru.sel = ru.sel.filter(k => g.get(k)?.pos); // (solo cuando ya está cargada la lista de vinos)
  const { l, sin, lejos } = ruStops(g), sel = ru.sel.map(k => g.get(k)).filter(o => o?.pos), num1 = new Map(sel.map((o, i) => [o.k, i + 1]));
  const cities = [...new Set([...Object.keys(UB.c), ...Object.keys(UB.t)])].sort((a, b) => a.localeCompare(b, 'es'));
  const stop = o => { const on = num1.has(o.k);
    return `<div class="rstop${on ? ' on' : ''}"><button class="rchk" data-rsel="${esc(o.k)}" aria-pressed="${on}" aria-label="${on ? 'Quitar del plan' : 'Añadir al plan'}: ${esc(o.b)}">${on ? num1.get(o.k) : '+'}</button>
      <button class="rbod" data-bod="${esc(o.b)}">${bodThumb(o.b)}<span><span class="nm">${esc(o.b)}${o.pb || o.pv.length ? ' <span class="rpen" title="En Pendientes">★</span>' : ''}</span><span class="mt">${esc(o.town)} · ${esc(o.r)} · ${o.ws.length} ${o.ws.length === 1 ? 'vino' : 'vinos'}${o.ns ? ` · media ${num(Math.round(o.sc * 10) / 10)}` : ''}</span>${o.pv.length ? `<span class="mt rpv">Por probar: ${esc(o.pv.slice(0, 2).map(w => w.n).join(', '))}</span>` : ''}</span></button>
      <span class="rt"><b>≈ ${hm(o.t)}</b><a href="${esc(mapsUrl({ b: o.b, zone: o.r }, 1))}" target="_blank" rel="noopener">Cómo llegar</a></span></div>` };
  let dayH = '', D = null;
  if (sel.length) {
    D = ruDay(sel); const qs = D.steps.filter(s => !s.comida || (ru.rest && sel.length < 10)).map(s => s.comida ? restQ(ru.rest) : ruQ(s.o)), from = ru.lat + ',' + ru.lng;
    const link = 'https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=' + encodeURIComponent(from) + '&destination=' + encodeURIComponent(qs[qs.length - 1]) + (qs.length > 1 ? '&waypoints=' + encodeURIComponent(qs.slice(0, -1).join('|')) : '');
    const hecho = sel.filter(o => ru.done[o.k]).length;
    const durSel = o => `<select data-rdur="${esc(o.k)}" aria-label="Tiempo en ${esc(o.b)}">${[[60, '1 h'], [90, '1 h 30'], [120, '2 h'], [150, '2 h 30'], [180, '3 h']].map(([v, t]) => `<option value="${v}"${(ru.dur[o.k] || 90) === v ? ' selected' : ''}>${t}</option>`).join('')}</select>`;
    let prevQ = from;
    const li = D.steps.map(s => {
      if (s.comida && ru.rest) { const x = ru.rest, pq = prevQ; prevQ = restQ(x);
        return `<li class="tlc"><span class="tm">${clock(s.ini)}</span><div class="tlb"><b>🍽️ ${esc(x.n)}</b> <small>🚗 ≈ ${hm(s.leg)} · hasta las ${clock(s.fin)}</small>
          <div class="tla">${telA(x.tel)}<a class="ghost sm" href="${esc('https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=' + encodeURIComponent(pq) + '&destination=' + encodeURIComponent(restQ(x)))}" target="_blank" rel="noopener">Cómo llegar</a><button class="ghost sm" data-rrq="1">Quitar</button></div></div></li>` }
      if (s.comida) { const ci = biGet(s.o.k)?.info?.comer; return `<li class="tlc"><span class="tm">${clock(s.ini)}</span><div class="tlb"><b>🍽️ A comer</b> <small>≈ 1 h 30${ci ? ' · ' + esc(ci) : ` · cerca de ${esc(s.o.town)}`}</small></div></li>` }
      const o = s.o, i = num1.get(o.k), dn = ru.done[o.k], op = ruOpen.has(o.k), pq = prevQ; prevQ = ruQ(o);
      return `<li class="tls${dn ? ' done' : ''}"><span class="tm">${clock(s.ini)}</span><div class="tlb">
        <div class="tlh"><span class="tln">${dn ? '✓' : i}</span><span><b>${esc(o.b)}</b><small>${esc(o.town)} · ${esc(o.r)}</small></span></div>
        <small class="tlm">🚗 ≈ ${hm(s.leg)} · estáis ${durSel(o)} · hasta las ${clock(s.fin)}</small>
        <div class="tla"><button class="${dn ? 'btn' : 'ghost'} sm" data-rdone="${esc(o.k)}">${dn ? '✓ Hecha' : 'Marcar hecha'}</button><button class="ghost sm${op ? ' on' : ''}" data-rinfo="${esc(o.k)}" aria-expanded="${op}">${op ? 'Ocultar ficha' : 'ℹ️ Ficha'}</button><a class="ghost sm" href="${esc('https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=' + encodeURIComponent(pq) + '&destination=' + encodeURIComponent(ruQ(o)))}" target="_blank" rel="noopener">Cómo llegar</a>
          <span class="tlo"><button class="ic" data-rup="${esc(o.k)}" aria-label="Subir ${esc(o.b)}"${i === 1 ? ' disabled' : ''}>↑</button><button class="ic" data-rdn="${esc(o.k)}" aria-label="Bajar ${esc(o.b)}"${i === sel.length ? ' disabled' : ''}>↓</button><button class="ic" data-rsel="${esc(o.k)}" aria-label="Quitar ${esc(o.b)}">✕</button></span></div>
        ${op ? biHtml(o) : ''}</div></li>` }).join('');
    dayH = `<div class="rplan"><div class="rph"><b>Vuestro día · ${sel.length} ${sel.length === 1 ? 'bodega' : 'bodegas'}</b>${hecho ? `<span class="rdn">${hecho}/${sel.length} hechas</span>` : ''}</div>
      ${sel.length > 4 ? '<p class="rwarn">Más de 4 bodegas en un día es mucho: cada visita suele durar 1 h 30 o 2 h. Mejor repartirlas en dos días.</p>' : ''}
      <ol class="tl"><li class="tl0"><span class="tm"><input type="time" id="rstart" value="${esc(ru.start)}" aria-label="Hora de salida"></span><div class="tlb">Salida desde <b>${esc(ru.from)}</b></div></li>${li}
        <li class="tl0"><span class="tm">${clock(D.end)}</span><div class="tlb">Vuelta a ${esc(ru.from)} <small>(≈ ${hm(D.back)} de coche)</small></div></li></ol>
      <label class="qtog"><input type="checkbox" id="rcomer" ${ru.comer ? 'checked' : ''}> Parar a comer (sobre la 1:30 o 2)</label>
      <div class="acts"><a class="btn" href="${esc(link)}" target="_blank" rel="noopener">Abrir en Google Maps</a>${sel.length > 2 ? '<button class="ghost" data-rnear="1">Ordenar por cercanía</button>' : ''}<button class="ghost" data-rclr="1">Vaciar</button></div>
      <small class="anaf">El orden es el que elegís (↑ ↓ para cambiarlo). Horas aproximadas: el tiempo real de coche os lo da Google Maps.</small></div>`;
  }
  return `<div id="rutab"><div class="phero ruta"><span class="phi" aria-hidden="true">🚗</span><small>Enoturismo</small><h3>Ruta de bodegas</h3><p>Dime desde dónde salís y qué buscáis: te enseño las bodegas que os pillan y montáis el plan del día con las que queráis, en el orden que queráis.</p></div>
    <form class="rfrom" id="ruff"><label class="ql" for="ruf">Salgo desde</label><div class="rfi"><input id="ruf" list="rufl" autocomplete="off" enterkeyhint="search" value="${esc(ru.from)}" placeholder="Ciudad o pueblo"><datalist id="rufl">${cities.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
      <button class="ghost sm" type="submit">${ru.busy ? 'Buscando…' : 'Buscar'}</button><button class="ghost sm" type="button" data-geo="1" aria-label="Usar mi ubicación">📍</button></div></form>
    <div class="qrow"><span class="ql">Como mucho</span><div class="chips">${[[1, '1 h'], [1.5, '1 h 30'], [2, '2 h'], [3, '3 h'], [4, '4 h'], [0, 'Sin límite']].map(([k, t]) => `<button data-rh="${k}" aria-pressed="${ru.h === k}">${t}</button>`).join('')}</div></div>
    <div class="qrow"><span class="ql">Vino</span><div class="chips">${[['all', 'Todos'], ['T', 'Tintos'], ['B', 'Blancos'], ['R', 'Rosados']].map(([k, t]) => `<button data-rc="${k}" aria-pressed="${ru.col === k}">${t}</button>`).join('')}</div></div>
    <div class="qrow"><label class="ql" for="rzo">D.O.</label><select id="rzo"><option value="all">Todas</option>${zl.map(z => `<option value="${esc(z)}"${ru.zona === z ? ' selected' : ''}>${esc(z)}</option>`).join('')}</select></div>
    <label class="qtog"><input type="checkbox" id="rpend" ${ru.pend ? 'checked' : ''}><span>Solo las de Pendientes<small>Bodegas por visitar y de vinos por probar</small></span></label>
    ${dayH}${comerHtml(sel, l, D)}
    <h3 class="vh">${l.length} ${l.length === 1 ? 'bodega' : 'bodegas'} a ${ru.h ? 'menos de ' + hm(ru.h * 60) : 'cualquier distancia'} de ${esc(ru.from)}</h3>
    ${l.length ? `<p class="rkhelp">Toca el <b>+</b> en el orden en que queráis ir: la primera que toquéis será la primera parada.</p>` + l.map(stop).join('') : `<p class="empty">No hay bodegas con esos filtros${lejos ? `. Hay ${lejos} más lejos: prueba a subir el tiempo` : ''}.</p>`}
    <small class="anaf">Tiempos aproximados por carretera, calculados con el pueblo de cada bodega. Antes de ir, mirad en Google Maps el tiempo real y si hacen visitas (casi todas piden reserva).${sin ? ` ${sin} ${sin === 1 ? 'bodega añadida por vosotros no tiene' : 'bodegas añadidas por vosotros no tienen'} ubicación y no salen.` : ''}</small></div>`;
}
// Ficha también en la hoja de la bodega
function renderBodInfo() {
  const box = $('#bodinfo'), b = bodOpen; if (!box || !b) return;
  const o = bodegas().find(x => x.b === b); if (!o) return;
  const k = b + '|' + o.zone, g = { k, b, r: o.zone, ws: o.ws.filter(w => w.r === o.zone), town: UB?.b[k] || '' };
  box.innerHTML = `<label>Visitar la bodega</label>${biHtml(g)}`;
}
const planSeg = () => `<div class="rkseg rkt pseg" role="tablist">${[['hoy', '🍽️ Qué abro hoy'], ['ruta', '🚗 Ruta de bodegas']].map(([k, t]) => `<button role="tab" data-pk2="${k}" aria-selected="${plan.k === k}">${t}</button>`).join('')}</div>`;
function renderPlan() {
  const box = $('#plan'); if (!box) return;
  const ae = document.activeElement, keep = ['ruf', 'rsin'].includes(ae?.id) && box.contains(ae) ? ae.id : '', at = keep ? ae.selectionStart : 0;
  box.innerHTML = planSeg() + (plan.k === 'ruta' ? renderRuta() : renderHoy());
  if (keep) { const i = $('#' + keep); if (i) { i.focus({ preventScroll: true }); try { i.setSelectionRange(at, at) } catch (e) { } } }
}
async function ruGeo(q) {
  q = q.trim(); if (!q) return;
  await loadUbic().catch(() => null);
  const n = norm(q), hit = UB && [...Object.entries(UB.c), ...Object.entries(UB.t)].find(([k]) => norm(k) === n);
  if (hit) { Object.assign(ru, { from: hit[0], lat: hit[1][0], lng: hit[1][1] }); saveRu(); renderPlan(); return }
  ru.busy = true; renderPlan();
  try {
    const r = await fetch('https://photon.komoot.io/api/?limit=1&lang=es&bbox=-18.5,27.4,4.6,44&q=' + encodeURIComponent(q)); if (!r.ok) throw 0;
    const f = (await r.json()).features?.[0]; if (!f) throw 1;
    const [lng, lat] = f.geometry.coordinates, p = f.properties || {};
    Object.assign(ru, { from: p.name || q, lat: Math.round(lat * 1e4) / 1e4, lng: Math.round(lng * 1e4) / 1e4 }); saveRu();
  } catch (e) { toast(e === 1 ? 'No encuentro ese sitio. Prueba con el nombre del pueblo o la ciudad.' : 'No se ha podido buscar. Revisa la conexión.') }
  ru.busy = false; renderPlan();
}
$('#plan')?.addEventListener('click', e => {
  const t = e.target.closest('button,a'); if (!t || t.tagName === 'A') return;
  const d = t.dataset;
  if (d.pk2) { plan.k = d.pk2; store.set('vino.plan', plan.k); renderPlan(); return }
  if (d.dish) { qo.dish = d.dish; saveQo(); renderPlan(); return }
  if (d.dmore) { dishAll = d.dmore === '1'; renderPlan(); return }
  if (d.qv) { qo.ver = d.qv; saveQo(); renderPlan(); return }
  if (d.qmix) { qoT = { key: '', ids: [] }; renderPlan(); $('#plan .qhd')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return }
  if (d.qw) { qo.who = d.qw; saveQo(); renderPlan(); return }
  if (d.qm != null) { qo.max = +d.qm; saveQo(); renderPlan(); return }
  if (d.rh != null) { ru.h = +d.rh; saveRu(); renderPlan(); return }
  if (d.rc) { ru.col = d.rc; saveRu(); renderPlan(); return }
  if (d.rst) { rst.town = d.rst; rst.more = false; clearTimeout(rsT); const o = [...ruGroups().values()].find(o => o.town === d.rst && o.pos); if (!RS[d.rst] && o) rsLoad(d.rst, o.pos); else renderPlan(); return }
  if (d.rso) { rst.ord = d.rso; renderPlan(); return }
  if (d.rsm) { rst.more = !rst.more; renderPlan(); return }
  if (d.rrq) { ru.rest = null; saveRu(); renderPlan(); return }
  if (d.rrest) { const x = Object.values(RS).flatMap(v => v.items || []).find(x => x.id === d.rrest); if (!x) return; if (ru.rest?.id === x.id) ru.rest = null; else { ru.rest = { id: x.id, n: x.n, dir: x.dir, town: x.town, lat: x.lat, lng: x.lng, tel: x.tel }; ru.comer = true; toast(x.n + ', puesto en el plan') } saveRu(); renderPlan(); return }
  if (d.rclr) { ru.sel = []; ru.done = {}; ru.rest = null; saveRu(); renderPlan(); return }
  if (d.rsel) { const i = ru.sel.indexOf(d.rsel); if (i >= 0) { ru.sel.splice(i, 1); delete ru.done[d.rsel] } else if (ru.sel.length >= 10) { toast('Como mucho 10 paradas (es lo que deja Google Maps)'); return } else { ru.sel.push(d.rsel); if (ru.sel.length === 5) toast('Ojo: más de 4 bodegas en un día es mucho') } saveRu(); renderPlan(); return }
  if (d.rup || d.rdn) { const k = d.rup || d.rdn, i = ru.sel.indexOf(k), j = i + (d.rup ? -1 : 1); if (i >= 0 && j >= 0 && j < ru.sel.length) { [ru.sel[i], ru.sel[j]] = [ru.sel[j], ru.sel[i]]; saveRu(); renderPlan() } return }
  if (d.rnear) { const g = ruGroups(); ru.sel = ruNearest(ru.sel.map(k => g.get(k)).filter(o => o?.pos)).map(o => o.k); saveRu(); renderPlan(); toast('Ordenadas para hacer menos kilómetros'); return }
  if (d.rinfo) { if (ruOpen.has(d.rinfo)) ruOpen.delete(d.rinfo); else ruOpen.add(d.rinfo); renderPlan(); return }
  if (d.rget) { const o = ruGroups().get(d.rget); if (o && BIB[o.k] !== 'busy') biFetch(o); return }
  if (d.rdone) {
    const k = d.rdone, b = k.split('|')[0];
    if (ru.done[k]) delete ru.done[k]; else {
      ru.done[k] = Date.now();
      const mine = me && fs && myPen('b', b);
      if (mine && !mine.hecho) { penSet('b', b, true, { hecho: Date.now() }); toast('¡' + b + ' hecha! Queda como visitada en Pendientes') } // estaba en tu lista de Pendientes
      else toast('¡' + b + ' hecha!');
    }
    saveRu(); renderPlan(); return;
  }
  if (d.geo) {
    if (!navigator.geolocation) { toast('Este dispositivo no deja usar la ubicación'); return }
    toast('Buscando dónde estás…');
    navigator.geolocation.getCurrentPosition(p => { Object.assign(ru, { from: 'Mi ubicación', lat: Math.round(p.coords.latitude * 1e4) / 1e4, lng: Math.round(p.coords.longitude * 1e4) / 1e4 }); saveRu(); renderPlan() },
      () => toast('No se ha podido saber tu ubicación'), { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 });
    return;
  }
  if (d.bod) { openBod(d.bod); return }
  if (d.id) openSheet(d.id);
});
$('#plan')?.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'qcasa') { qo.casa = t.checked; saveQo(); renderPlan() }
  else if (t.id === 'rpend') { ru.pend = t.checked; saveRu(); renderPlan() }
  else if (t.id === 'rzo') { ru.zona = t.value; saveRu(); renderPlan() }
  else if (t.id === 'rcomer') { ru.comer = t.checked; saveRu(); renderPlan() }
  else if (t.id === 'rstart' && /^\d\d:\d\d$/.test(t.value)) { ru.start = t.value; saveRu(); renderPlan() }
  else if (t.dataset.rdur) { ru.dur[t.dataset.rdur] = +t.value; saveRu(); renderPlan() }
  else if (t.id === 'ruf' && UB) { const n = norm(t.value); if ([...Object.keys(UB.c), ...Object.keys(UB.t)].some(k => norm(k) === n)) ruGeo(t.value) }
});
$('#plan')?.addEventListener('input', e => { if (e.target.id === 'rsin') rst.txt = e.target.value });
$('#plan')?.addEventListener('submit', e => { if (e.target.id === 'rsf') { e.preventDefault(); $('#rsin').blur(); rsMano(e.target.dataset.t); return } if (e.target.id === 'ruff') { e.preventDefault(); ruGeo($('#ruf').value) } });

