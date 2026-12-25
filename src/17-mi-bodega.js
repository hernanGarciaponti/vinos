/* ---------- en casa: las botellas que tenéis guardadas ----------
   Cada uno lleva la suya (id = <persona>__<vino>): cuántas botellas, la añada y una nota. Se ven ordenadas por bodega. */
let CASA = [];
const cst = { f: store.get('vino.casaf') || '', q: '', last: '' };
const casaOf = (id, who) => CASA.find(x => x.w === id && x.who === who) || null;
const casaN = (id, who) => who ? casaOf(id, who)?.n || 0 : CASA.filter(x => x.w === id).reduce((a, x) => a + x.n, 0);
function casaSet(id, n, extra) {
  if (!fs || !me) { toast('Primero inicia sesión'); return }
  n = Math.max(0, Math.min(999, Math.round(n))); const did = me + '__' + id, old = casaOf(id, me); kinDel('casa', id, x => me + '__' + x);
  if (!n) {
    CASA = CASA.filter(x => !(x.w === id && x.who === me)); refreshCasa();
    api.deleteDoc(api.doc(fs, 'casa', did)).catch(fail); return;
  }
  const d = { w: id, who: me, n, y: String(extra?.y ?? old?.y ?? '').slice(0, 10), nota: String(extra?.nota ?? old?.nota ?? '').slice(0, 140), t: Date.now() };
  CASA = CASA.filter(x => !(x.w === id && x.who === me)).concat(d); refreshCasa();
  api.setDoc(api.doc(fs, 'casa', did), d).catch(e => { if (e?.code === 'permission-denied') toast('Falta actualizar las reglas de Firebase para guardar las botellas de tu bodega'); else fail(e) });
}
function refreshCasa() {
  if (st.tab === 'casa') renderCasa();
  if (st.tab === 'planes' && plan.k === 'hoy') renderPlan();
  if (st.open && $('#sheet').open) renderCasaW();
}
const stepper = (id, n, lbl) => `<span class="stp"><button type="button" data-cm="${esc(id)}" aria-label="Una menos de ${esc(lbl)}">−</button><b>${n}</b><button type="button" data-cp="${esc(id)}" aria-label="Una más de ${esc(lbl)}">+</button></span>`;
// fotos de la bodega (las botellas guardadas en casa): se cargan al entrar en «Mi bodega»
let CPH = {}, cphOn = false;
function watchCasaPh() {
  if (cphOn || !fs) return; cphOn = true;
  api.onSnapshot(api.query(api.collection(fs, 'photos'), api.where('k', '==', 'casa')), s => {
    const m = {}, tt = {};
    s.docs.forEach(d => { const x = d.data() || {}; if (typeof x.w !== 'string' || !P[x.who] || !validImg(x.img)) return; const k = ali(x.w) + '__' + x.who, t = x.tk || x.t || 0; if (!(k in tt) || t > tt[k]) { tt[k] = t; m[k] = x.img } });
    CPH = m; if (st.tab === 'casa') renderCasa();
  }, () => { cphOn = false });
}
function renderCasa() {
  const box = $('#casa'); if (!box) return; watchCasaPh();
  const who = cst.f || me || 'hernan', mine = who === me;
  const l = CASA.filter(x => x.who === who && x.n > 0).map(x => ({ ...x, wi: byId(x.w) })).filter(x => x.wi);
  const tot = l.reduce((a, x) => a + x.n, 0), val = l.reduce((a, x) => a + (priceOf(x.wi) || 0) * x.n, 0), sinp = l.filter(x => !rt(x.w, who)).length;
  const g = new Map(); l.forEach(x => { const k = x.wi.b; if (!g.has(k)) g.set(k, []); g.get(k).push(x) });
  const bods = [...g.keys()].sort((a, b) => a.localeCompare(b, 'es'));
  // cada vino, de pie en su balda (si hay varias botellas se ven detrás)
  const item = x => { const w = x.wi, pi = priceInfo(w), r = rt(w.id, who), cp = CPH[w.id + '__' + who] || CPH[w.id + '__' + other(who)], b = pic(w);
    return `<div class="slot" data-k="${esc(norm(w.n + ' ' + w.b + ' ' + w.r))}"><button class="slb" data-id="${esc(w.id)}" aria-label="${esc(w.n)}, ${x.n} ${x.n === 1 ? 'botella' : 'botellas'}"><span class="btl">${x.n > 2 ? `<span class="k3">${b}</span>` : ''}${x.n > 1 ? `<span class="k2">${b}</span>` : ''}<span class="k1">${b}</span></span>${r ? `<i class="tag">${num(r.s)}</i>` : ''}${cp ? `<img class="cpm" src="${cp}" alt="" decoding="async">` : ''}<span class="lab"><b>${esc(w.n)}</b><small>${[x.y ? esc(x.y) : '', pi ? esc(ptxt(pi)) : ''].filter(Boolean).join(' · ') || esc(w.r)}</small>${x.nota ? `<em>${esc(x.nota)}</em>` : ''}</span></button>${mine ? `<button type="button" class="slc" data-copa="${esc(w.id)}" aria-label="Me tomo una copa de ${esc(w.n)}">${svgI(MI.copas[1])}</button>` + stepper(w.id, x.n, w.n) : `<span class="stp ro"><b>${x.n}</b> ${x.n === 1 ? 'botella' : 'botellas'}</span>`}</div>` };
  // El buscador se crea una sola vez y no se vuelve a tocar: si se rehace mientras se escribe, el teclado va lento y no deja borrar seguido
  if (!$('#cq')) box.innerHTML = '<div id="ctop"></div><div class="padd"><input type="search" id="cq" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"><div id="chits"></div></div><div id="cshelf"></div>';
  const put = (id, h) => { const e = $(id); if (e._h !== h) { e._h = h; e.innerHTML = h } };
  const i = $('#cq'); i.placeholder = mine ? 'Busca un vino para añadirlo' : 'Buscar en su bodega'; if (i.value !== cst.q) i.value = cst.q;
  put('#ctop', `<div class="chips">${['hernan', 'baron'].map(k => `<button data-cf="${k}" aria-pressed="${who === k}">${k === me ? 'Mi bodega' : 'La de ' + P[k]}</button>`).join('')}</div>
    <div class="cstats"><div><strong>${tot}</strong><small>${tot === 1 ? 'botella' : 'botellas'}</small></div><div><strong>${l.length}</strong><small>${l.length === 1 ? 'vino' : 'vinos'}</small></div><div><strong>${val ? '≈ ' + eur(Math.round(val)) : '–'}</strong><small>valor aprox.</small></div><div><strong>${sinp}</strong><small>sin probar</small></div></div>
    ${mine ? `<div class="cacts"><button class="btn" id="cscan">${IC.cam} Añadir con foto</button><button class="ghost" id="cadd">+ Buscar en la lista</button></div>` : ''}`);
  put('#cshelf', `${bods.length ? `<div class="shelf">${bods.map(b => g.get(b).sort((a, c) => a.wi.n.localeCompare(c.wi.n, 'es')).map(item).join('')).join('')}</div>`
      : `<div class="shelf vac"><p class="empty">${mine ? 'Aún no has apuntado botellas. Pulsa «Añadir con foto», haz una foto a la etiqueta y pon cuántas tienes.' : P[who] + ' aún no ha apuntado botellas.'}</p></div>`}<p class="empty" id="cno" hidden>Nada con esa búsqueda.</p>
    ${l.length ? '<small class="anaf">Valor con vuestros precios o, si no hay, el orientativo de tienda.</small>' : ''}`);
  casaFind();
}
// Lo único que cambia al escribir: las sugerencias y qué botellas se ven en las baldas
function casaFind() {
  const box = $('#chits'); if (!box) return; const mine = (cst.f || me || 'hernan') === me, q = norm(cst.q).trim(), ts = q.split(/\s+/);
  const hits = mine && q.length > 1 ? all().filter(w => { const t = norm(w.n + ' ' + w.b); return ts.every(x => t.includes(x)) }) : [];
  const last = mine && !q && cst.last && casaN(cst.last, me) ? byId(cst.last) : null;
  const h = last ? `<div class="phits clast"><div class="phit"><span><b>${esc(last.n)}</b><small>✓ En tu bodega. Escribe otro vino para seguir.</small></span>${stepper(last.id, casaN(last.id, me), last.n)}</div></div>`
    : hits.length ? `<div class="phits">${hits.slice(0, 8).map(w => `<button type="button" class="phit" data-cadd1="${esc(w.id)}"><span><b>${esc(w.n)}</b><small>${esc(w.b)} · ${esc(w.r)}${casaN(w.id, me) ? ` · ya tienes ${casaN(w.id, me)}` : ''}</small></span><span class="star">+1</span></button>`).join('')}</div>${hits.length > 8 ? `<small class="pvw">Hay ${hits.length - 8} más: sigue escribiendo.</small>` : ''}`
      : mine && q.length > 1 ? '<small class="pvw">No está en la lista: añádelo desde «Apuntar vino» o con la foto.</small>' : '';
  if (box._h !== h) { box._h = h; box.innerHTML = h }
  let n = 0; const sl = document.querySelectorAll('#cshelf .slot'); sl.forEach(e => { const ok = !q || ts.every(t => e.dataset.k.includes(t)); if (e.hidden === ok) e.hidden = !ok; if (ok) n++ });
  const sh = $('#cshelf .shelf'); if (sh) sh.hidden = sl.length > 0 && !n; $('#cno').hidden = !sl.length || n > 0 || hits.length > 0 || (mine && q.length > 1);
}
// Tocar una sugerencia no quita el cursor del buscador: el teclado sigue abierto para el siguiente vino
for (const z of ['#casa', '#pend']) $(z)?.addEventListener('mousedown', e => { if (e.target.closest('.phits') && document.activeElement?.type === 'search') e.preventDefault() });
$('#casa')?.addEventListener('click', e => {
  const t = e.target.closest('button,[data-bod]'); if (!t) return; const d = t.dataset;
  if (d.cf) { cst.f = d.cf; cst.q = ''; cst.last = ''; store.set('vino.casaf', d.cf); renderCasa(); return }
  if (d.cm) { const n = casaN(d.cm, me) - 1; if (n <= 0 && !confirm('¿Quitar este vino de tu bodega? (te quedan 0 botellas)')) return; casaSet(d.cm, n); return }
  if (d.cp) { casaSet(d.cp, casaN(d.cp, me) + 1); return }
  if (d.cadd1) {
    clearTimeout(cqt); const i = $('#cq'); i.value = ''; cst.q = ''; cst.last = d.cadd1; casaSet(d.cadd1, casaN(d.cadd1, me) + 1); renderCasa();
    if (i.getBoundingClientRect().top < 80) i.scrollIntoView({ block: 'center' }); return;
  }
  if (d.copa) { copaOpen(d.copa, { casa: true }); return }
  if (t.id === 'cscan') { scanOpen('casa'); return }
  if (t.id === 'cadd') { cst.q = ''; cst.last = ''; renderCasa(); $('#cq').focus(); return }
  if (d.bod) { openBod(d.bod); return }
  if (d.id) openSheet(d.id);
});
let cqt; $('#casa')?.addEventListener('input', e => { if (e.target.id !== 'cq') return; cst.q = e.target.value; if (cst.q) cst.last = ''; clearTimeout(cqt); cqt = setTimeout(casaFind, 70) });
// En la ficha del vino
function renderCasaW() {
  const b = $('#casaw'), w = byId(st.open); if (!b || !w || !me) return;
  if (b.contains(document.activeElement) && document.activeElement.tagName === 'INPUT' && casaN(w.id, me)) return; // no cortar lo que se está escribiendo
  const n = casaN(w.id, me), o = casaN(w.id, other(me)), x = casaOf(w.id, me);
  b.innerHTML = n ? `<div class="casaw on"><span class="ci qi" aria-hidden="true">${svgI(MI.casa[1])}</span><span class="ct"><b>En tu bodega</b><small>${o ? `${P[other(me)]} tiene ${o}` : 'Toca + o − cuando abras o compres'}</small></span>${stepper(w.id, n, w.n)}</div>
      <div class="cmeta"><input id="casay" inputmode="numeric" maxlength="10" placeholder="Añada" value="${esc(x?.y || '')}" aria-label="Añada"><input id="casan" maxlength="140" placeholder="Nota: dónde está, para cuándo…" value="${esc(x?.nota || '')}" aria-label="Nota de la botella"></div>
      <div class="cph"><div class="cphh"><span><b>📷 Dónde está</b><small>Así está guardada en tu bodega</small></span><button type="button" class="ghost sm" id="pfcbtn">${IC.cam} Foto</button></div><div class="phs cphs" id="phc"></div><small id="phcinfo"></small>
        <input type="file" id="pfc" class="vh" accept="image/*" multiple tabindex="-1" aria-hidden="true"></div>`
    : `<button type="button" class="casaw" data-cp="${esc(w.id)}"><span class="ci qi" aria-hidden="true">${svgI(MI.casa[1])}</span><span class="ct"><b>Tengo esta botella en mi bodega</b><small>${o ? `${P[other(me)]} tiene ${o} en su bodega` : 'Para llevar la cuenta de lo que tenéis'}</small></span><span class="cplus">+</span></button>`;
  renderQa(); renderPhotos();
}
$('#sheet').addEventListener('click', e => {
  if (e.target.closest('#pfcbtn')) { $('#pfc')?.click(); return }
  { const b = e.target.closest('#phc [data-pi]'); if (b) { openPhoto(Number(b.dataset.pi)); return } }
  if (e.target.closest('#cmpb')) { openCmp(st.open, cx.b && cx.b !== st.open ? cx.b : null); return }
  const t = e.target.closest('#casaw [data-cm],#casaw [data-cp]'); if (!t) return;
  if (t.dataset.cp) { casaSet(t.dataset.cp, casaN(t.dataset.cp, me) + 1); if (casaN(t.dataset.cp, me) === 1) toast('Apuntada en «Mi bodega»') }
  else { const n = casaN(t.dataset.cm, me) - 1; if (n <= 0 && !confirm('¿Quitar este vino de tu bodega?')) return; casaSet(t.dataset.cm, n) }
});
$('#sheet').addEventListener('change', e => {
  const w = byId(st.open); if (!w) return;
  if (e.target.id === 'pfc') { const f = [...e.target.files]; e.target.value = ''; if (f.length) addPhotos(f, 'casa'); return }
  if (e.target.id === 'casay') casaSet(w.id, casaN(w.id, me), { y: e.target.value.trim() });
  if (e.target.id === 'casan') casaSet(w.id, casaN(w.id, me), { nota: e.target.value.trim() });
});

