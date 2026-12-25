/* ---------- apuntar un vino en 10 segundos ----------
   Un solo botón: foto de la etiqueta (la lee el escáner, modo «ya») → nota → guardar.
   El sitio, el día, la copa y la foto se rellenan solos; todo se puede cambiar antes de guardar. */
let ya = null, yaG = null, yaNuevo = null; // yaG: dónde estás; yaNuevo: esperando a que se añada un vino que no estaba
const yaDonde = () => { if (!yaG || Date.now() - yaG.t > 5 * 6e4) yaG = { t: Date.now(), p: store.get(GPS0) === 'no' || !phLocOn() ? Promise.resolve(null) : herePos().then(async p => p && { ...p, ...await yaNombre(p) }).catch(() => null) }; return yaG.p };
// Primero los bares donde ya habéis estado; luego, el mapa
async function yaNombre(p) {
  const c = COPAS.filter(x => !x.casa && x.lugar && x.lat != null).map(x => ({ x, m: distM(p.lat, p.lng, x.lat, x.lng) })).filter(o => o.m < 90).sort((a, b) => a.m - b.m)[0];
  return c ? { lugar: c.x.lugar, dir: c.x.dir } : nameOf(p.lat, p.lng);
}
function yaOpen() {
  if (!me || !fs) { toast('Primero inicia sesión'); return }
  ya = null; yaDonde(); scanOpen('ya');
}
$('#addbtn').addEventListener('click', yaOpen);
$('#scan').addEventListener('close', () => { ya = null });
// Los que más probable es que te estés tomando: los de hace poco, los de tu bodega y los pendientes
function yaProb() {
  const s = new Set(), l = [];
  for (const id of [...COPAS.filter(x => x.who === me).slice(0, 2).map(x => x.w), ...CASA.filter(x => x.who === me).sort((a, b) => b.t - a.t).slice(0, 2).map(x => x.w), ...PEN.filter(x => x.k === 'v' && x.who === me).slice(0, 2).map(x => x.ref)]) { const w = byId(id); if (w && !s.has(id)) { s.add(id); l.push(w) } }
  return l.slice(0, 4);
}
function yaIntro() {
  const l = yaProb();
  return `<div class="acts yaf"><button class="btn" type="button" id="scango" data-cam>${IC.cam} Foto a la etiqueta</button><button class="ghost" type="button" id="scgal">Elegir una foto</button></div>`
    + scanManual('O búscalo por el nombre')
    + (l.length ? `<div class="scsg yap"><p>¿Uno de estos?</p>${l.map(w => `<button type="button" class="scmh" data-scopen="${esc(w.id)}">${pic(w)}<span><b>${esc(w.n)}</b><small>${esc(w.b)} · ${esc(w.r)}</small></span><span aria-hidden="true">›</span></button>`).join('')}</div>` : '')
    + `<button type="button" class="lnk" id="yanew">No está en la lista: añadir un vino nuevo</button>`;
}
// Vino elegido (lo ha leído la foto o lo has tocado tú): se prepara la tarjeta
function yaPick(w, v, alts) {
  if (sc.busy) scanStop();
  const r = rt(w.id, me), prev = copaDeHoy(w.id), bar = COPAS.find(x => x.who === me && !x.casa && x.lugar && Date.now() - x.t < 3 * 36e5);
  const c = ya = { w: w.id, s: null, old: r?.s ?? null, note: r?.note || '', y: v?.anada && /^\d{4}$/.test(v.anada) ? String(v.anada) : r?.y || '', n: prev ? 0 : 1, prev: !!prev, casa: false, tocado: false, foto: !!sc.img, desc: false,
    t: null, tf: null, lugar: bar?.lugar || '', dir: bar?.dir || '', lat: bar?.lat ?? null, lng: bar?.lng ?? null, gps: bar ? '' : 'busca', alts: (alts || []).filter(x => x.id !== w.id).slice(0, 2) };
  sc.res = null; sc.sg = null; sc.mq = ''; sc.t0 = 0; scanRender(); $('#scanIn').scrollTop = 0;
  const pon = p => { if (ya !== c) return; c.gps = ''; if (!c.tocado && p && (p.lugar || p.dir)) { c.lugar = p.lugar || ''; c.dir = p.dir || ''; c.lat = p.lat; c.lng = p.lng } yaLugar() };
  (async () => {
    const ex = sc.img && sc.file ? await readExif(sc.file) : {}; if (ya !== c) return;
    // una foto de otro día se apunta en su día y en su sitio, no aquí y ahora
    if (ex.tk && Date.now() - ex.tk > 8 * 36e5) { c.tf = c.t = ex.tk; c.lugar = c.dir = ''; c.lat = c.lng = null; const p2 = !!copaDeHoy(c.w, c.t); if (c.prev !== p2) { c.prev = p2; c.n = p2 ? 0 : 1 } yaPinta(); pon(ex.lat != null && phLocOn() ? { lat: ex.lat, lng: ex.lng, ...await yaNombre(ex) } : null) }
    else if (!bar) pon(await yaDonde());
  })();
}
const yaTx = () => { const n = ya.s != null, c = ya.n > 0; return n && c ? 'Guardar nota y copa' : n ? 'Guardar nota' : c ? (ya.n > 1 ? `Guardar ${ya.n} copas` : 'Guardar copa sin nota') : 'Pon una nota o una copa' };
function yaPinta() { if (ya && $('#scan').open) { const s = $('#scanIn').scrollTop; scanRender(); $('#scanIn').scrollTop = s } }
function yaHtml() {
  const w = byId(ya.w), c = casaOf(w.id, me), v = ya.s ?? ya.old;
  return `<div class="yaw">${pic(w)}<span><b>${esc(w.n)}</b><small>${esc(w.b)} · ${esc(w.r)}</small></span><button type="button" class="ghost sm" data-yaotro>Es otro</button></div>
    ${ya.alts.length ? `<div class="scalt">¿O es ${ya.alts.map(x => `<button type="button" data-yaalt="${esc(x.id)}">${esc(x.n)}</button>`).join(' o ')}?</div>` : ''}
    <div class="yan ${K[me]}${ya.s == null ? ' sin' : ''}"><button type="button" data-yas="-1" aria-label="Bajar">−</button><span><input id="yan" inputmode="decimal" autocomplete="off" placeholder="–" aria-label="Tu nota, de 0 a 10" value="${v == null ? '' : num(v)}"><small id="yasw">${yaSw()}</small></span><button type="button" data-yas="1" aria-label="Subir">+</button></div>
    <div class="qs ${K[me]}" role="group" aria-label="Notas rápidas">${[5, 6, 7, 7.5, 8, 8.5, 9, 9.5].map(n => `<button type="button" data-yaq="${n}" aria-pressed="${ya.s === n}">${num(n)}</button>`).join('')}</div>
    <div class="yal"><div class="yadc" role="group" aria-label="Dónde"><button type="button" data-yac="0" aria-pressed="${!ya.casa}">Fuera</button><button type="button" data-yac="1" aria-pressed="${ya.casa}">En casa</button></div>
      <span class="yac"><small>Copas</small><span class="stp"><button type="button" data-yan="-1" aria-label="Una menos">−</button><b>${ya.n}</b><button type="button" data-yan="1" aria-label="Una más">+</button></span></span></div>
    ${ya.prev ? `<p class="yah">${ya.t ? 'Ese día' : 'Hoy'} ya tienes una copa apuntada de este vino. Súbelo si es otra.</p>` : ''}
    ${ya.casa ? (c ? `<label class="tgl yat"><input type="checkbox" id="yadesc"${ya.desc ? ' checked' : ''}><span>Quitar una botella de mi bodega<small>Tienes ${c.n}</small></span></label>` : '') : `<div class="yab"><input id="yalug" maxlength="80" autocomplete="off" placeholder="¿En qué sitio? (opcional)" aria-label="Sitio" value="${esc(ya.lugar)}"><small id="yadir">${yaDir()}</small></div>`}
    ${ya.tf ? `<div class="yaf2"><span>La foto es del <b>${day(ya.tf)}</b></span><button type="button" class="ghost sm" data-yahoy>${ya.t ? 'Apuntar hoy' : 'Apuntar ese día'}</button></div>` : ''}
    <details class="fold ya"${ya.abre ? ' open' : ''}><summary><b>Notas de cata y añada</b><small>${ya.y ? esc(ya.y) : 'Opcional'}</small>${FLE}</summary><div class="two"><div><label class="lb" for="yatx">Notas de cata</label><textarea id="yatx" maxlength="1000" placeholder="Qué te pareció, con qué lo tomaste…">${esc(ya.note)}</textarea></div><div><label class="lb" for="yay">Añada</label><input id="yay" inputmode="numeric" maxlength="4" placeholder="2019" autocomplete="off" value="${esc(ya.y)}"></div></div></details>
    ${sc.img ? `<label class="tgl yat"><input type="checkbox" id="yafo"${ya.foto ? ' checked' : ''}><span>Guardar también la foto</span></label>` : ''}
    <div class="acts yas"><button class="btn" type="button" id="yaok"${ya.s == null && !ya.n ? ' disabled' : ''}>${yaTx()}</button></div>`;
}
const yaSw = () => ya.s != null ? sWord(ya.s) + (ya.old != null && ya.old !== ya.s ? ` · antes, ${num(ya.old)}` : '') : ya.old != null ? 'Tu nota de antes' : 'Toca tu nota';
const yaDir = () => ya.gps === 'busca' ? 'Mirando dónde estás…' : esc(ya.dir || '');
function yaLugar() { const i = $('#yalug'), d = $('#yadir'); if (i && document.activeElement !== i) i.value = ya.lugar; if (d) d.innerHTML = yaDir() }
function yaNota(v, typed) {
  ya.s = r2(Math.min(10, Math.max(0, v))); const i = $('#yan'); if (!i) return; if (!typed) i.value = num(ya.s);
  i.closest('.yan').classList.remove('sin'); $('#yasw').textContent = yaSw(); const o = $('#yaok'); o.textContent = yaTx(); o.disabled = false;
  document.querySelectorAll('[data-yaq]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.yaq === ya.s)));
}
function yaClick(e) { // devuelve true si el toque era de aquí
  const t = e.target.closest('button'); if (!t) return !!ya;
  if (t.id === 'scgal') { sc.cam = false; $('#scanf').removeAttribute('capture'); $('#scanf').click(); return true }
  if (t.id === 'yanew') { yaNuevo = { img: '', file: null }; $('#scan').close(); openAdd(); return true }
  if (t.dataset.scopen) { const w = byId(t.dataset.scopen); if (w) yaPick(w); return true }
  if (t.dataset.scadd != null) { yaNuevo = { img: sc.img, file: sc.file }; return false } // el escáner abre «Añadir vino» ya relleno
  if (!ya) return false;
  const d = t.dataset;
  if (d.yaotro != null) { ya = null; sc.res = null; scanRender(); return true }
  if (d.yaalt) { const w = byId(d.yaalt), o = byId(ya.w); yaPick(w, { anada: ya.y }, [o, ...ya.alts]); return true }
  if (d.yaq) { yaNota(+d.yaq); return true }
  if (d.yas) { yaNota(ya.s == null ? ya.old ?? 7 : Math.round((ya.s + .1 * d.yas) * 20) / 20); return true }
  if (d.yan) { ya.n = Math.max(0, Math.min(9, ya.n + +d.yan)); yaPinta(); return true }
  if (d.yac) { ya.casa = d.yac === '1'; yaPinta(); return true }
  if (d.yahoy != null) { ya.t = ya.t ? null : ya.tf; ya.prev = !!copaDeHoy(ya.w, ya.t || Date.now()); ya.n = ya.prev ? 0 : 1; yaPinta(); return true }
  if (t.id === 'yaok') { yaSave(); return true }
  return !t.closest('[data-close]');
}
$('#scan').addEventListener('input', e => {
  if (!ya) return; const v = e.target.value;
  switch (e.target.id) {
    case 'yan': { const n = parseFloat(v.replace(',', '.')); if (!Number.isNaN(n)) yaNota(n, true); break }
    case 'yalug': Object.assign(ya, { lugar: v, dir: '', lat: null, lng: null, tocado: true, gps: '' }); $('#yadir').textContent = ''; break;
    case 'yatx': ya.note = v; ya.abre = true; break;
    case 'yay': ya.y = v.replace(/\D/g, '').slice(0, 4); ya.abre = true; break;
    case 'yafo': ya.foto = e.target.checked; break;
    case 'yadesc': ya.desc = e.target.checked;
  }
});
$('#scan').addEventListener('focusin', e => { if (e.target.id === 'yan') e.target.select() });
$('#scan').addEventListener('focusout', e => { if (e.target.id === 'yan' && ya) e.target.value = ya.s ?? ya.old != null ? num(ya.s ?? ya.old) : '' });
$('#scan').addEventListener('keydown', e => { if (e.key === 'Enter' && /^ya(n|lug|y)$/.test(e.target.id)) { e.preventDefault(); e.target.blur() } });
function yaSave() {
  if (!ya || !fs || (ya.s == null && !ya.n)) return;
  const c = ya, w = byId(c.w), t = Math.min(c.t || Date.now(), Date.now()), lugar = c.casa ? '' : c.lugar.trim().slice(0, 80), hecho = [];
  const sit = { lugar, dir: lugar ? (c.dir || '').slice(0, 120) : '', lat: lugar ? c.lat : null, lng: lugar ? c.lng : null };
  if (c.s != null) { api.setDoc(rref(c.w, me), { w: c.w, who: me, s: c.s, note: c.note.slice(0, 1000), y: c.y, t: Date.now() }).catch(fail); notify('rate', c.w, c.s); hecho.push(num(c.s)) }
  if (c.n) {
    const id = me + '__' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6).padEnd(4, '0');
    copaPon(id, copaDoc({ w: c.w, who: me, n: c.n, b: false, casa: c.casa, ...sit, t })).catch(e => { COPAS = COPAS.filter(x => x.id !== id); cpFallo(e); refreshCopas() });
    refreshCopas(); hecho.push('+' + cuantas(c.n));
  } else if (lugar) copaAuto(c.w, { ...sit, t });
  if (c.casa && c.desc) { const o = casaOf(c.w, me); if (o) { casaSet(c.w, o.n - 1); hecho.push('una botella menos en tu bodega') } }
  if (c.foto && sc.img) {
    const d = { w: c.w, who: me, t: Date.now() }; if (c.tf) d.tk = c.tf;
    if (!c.casa && phLocOn() && c.lat != null) Object.assign(d, { lat: c.lat, lng: c.lng, lugar, dir: sit.dir });
    loadImg(sc.img).then(im => { const [W, H] = dims(im), k = Math.min(1, 1100 / Math.max(W, H)); d.img = jpeg(im, Math.round(W * k), Math.round(H * k), 0, 0, W, H, .72);
      return api.setDoc(api.doc(fs, 'photos', 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)), d) }).catch(fail);
    if (c.s == null) notify('photo', c.w);
  }
  navigator.vibrate?.(12); animClose($('#scan')); toast(`${w.n}: ${hecho.join(' · ')}${lugar ? ' · ' + lugar : c.casa ? ' · en casa' : ''}`); scheduleRefresh();
}
// El vino no estaba en la lista: en cuanto se añade, se sigue por donde ibas
function yaSigue(w) {
  if (!yaNuevo || !w) return false;
  const o = yaNuevo; yaNuevo = null; scanOpen('ya'); sc.img = o.img; sc.file = o.file; yaPick(w); return true;
}
