/* ---------- hoja de puntuación ---------- */
// En el móvil, lo que no es la nota ni el precio va plegado; se queda abierto lo que tú abras. En el ordenador cabe todo y no se pliega
const FLE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
const foldMem = () => { try { return JSON.parse(store.get('vino.fold') || '{}') || {} } catch { return {} } };
const fold = (k, t, h, abre) => DESK.matches ? h : `<details class="fold" data-f="${k}"${(abre ?? foldMem()[k]) ? ' open' : ''}><summary><b>${t}</b><small></small>${FLE}</summary>${h}</details>`;
$('#sheet').addEventListener('click', e => { const s = e.target.closest('.fold>summary'), k = s?.parentNode.dataset.f; if (!['perf', 'ana', 'sit', 'phs'].includes(k)) return; const m = foldMem(); if (s.parentNode.open) delete m[k]; else m[k] = 1; store.set('vino.fold', JSON.stringify(m)) });
// Lo que hay dentro de cada apartado, en dos palabras
function foldInfo() {
  const w = byId(st.open); if (!w) return;
  $('#oth')?.classList.toggle('no', !rt(w.id, other(me)));
  const di = (k, t) => { const e = document.querySelector(`#sheetIn .fold[data-f=${k}]>summary>small`); if (e && e.textContent !== t) e.textContent = t };
  const s = SITES.filter(x => x.w === w.id).length, f = ph.filter(x => x.k !== 'casa').length, p = rt(w.id, me) ? null : predC(w, me), a = $('#ana');
  di('perf', 'Cuerpo, acidez y aromas'); di('ana', p ? `≈ ${pTxt(p.v)} para ti` : 'Vinos parecidos'); di('sit', s ? `${s} ${s === 1 ? 'sitio' : 'sitios'}` : 'Ninguno aún'); di('phs', f ? `${f} ${f === 1 ? 'foto' : 'fotos'}` : 'Ninguna aún');
  di('cata', $('#txt')?.value ? 'Escritas' : $('#yr')?.value || 'Opcional'); di('pago', PR[w.id]?.copa ? eur(PR[w.id].copa) + ' la copa' : 'Copa y botella');
  const d = a?.closest('.fold'); if (d) d.hidden = a.hidden;
}
// Las tres notas de la cabecera: la de cada uno y la media, con su puesto entre los que habéis probado los dos
function hscHtml(id) {
  const one = k => { const r = rt(id, k); return `<span class="sq ${K[k]}${r ? '' : ' no'}"><small>${P[k]}</small><strong>${r ? num(r.s) : '–'}</strong><em>${r ? sWord(r.s).toLowerCase() : 'sin nota'}</em></span>` };
  const h = rt(id, 'hernan'), b = rt(id, 'baron'), a = h && b ? r2(avg(id)) : null; let sub = h || b ? 'falta ' + (h ? 'Baron' : 'Hernán') : 'sin probar';
  if (a != null) { const l = all().filter(w => rt(w.id, 'hernan') && rt(w.id, 'baron')); sub = l.length > 1 ? `${l.filter(w => r2(avg(w.id)) > a).length + 1}.º de ${l.length}` : 'de los dos' }
  return one('hernan') + one('baron') + `<span class="sq m${a == null ? ' no' : ''}"><small>Media</small><strong>${a == null ? '–' : num(a)}</strong><em>${sub}</em></span>`;
}
// Los cuatro accesos de la ficha. Lo que necesita más sitio (cuántas botellas, la descripción…) se despliega debajo
function renderQa() {
  const q = $('#qa'), w = byId(st.open); if (!q || !w || !me) return;
  const want = myPen('v', w.id), n = casaN(w.id, me), pas = pasOf(w.id, me) || rt(w.id, me), ot = penOf('v', w.id).some(x => x.who !== me);
  const b = (k, on, ic, t) => `<button type="button" data-qa="${k}"${k === 'cmp' ? '' : ` aria-pressed="${!!on}"`}>${svgI(ic)}<span>${t}</span></button>`;
  const h = b('want', want, MI.pendientes[1], want ? 'En tu lista' : rt(w.id, me) ? 'Repetir' : 'Probar') + b('casa', n, MI.casa[1], n ? 'Tengo ' + n : 'Mi bodega') + b('pas', pas, MI.pasaporte[1], pas ? 'Sellado' : 'Sellar') + b('cmp', 0, LIBRA, 'Comparar');
  if (q.dataset.h !== h) { q.dataset.h = h; q.innerHTML = h }
  const g = document.querySelector('#sheetIn .qgrp'); if (g) g.hidden = !(want || n || pas || ot);
}
$('#sheet').addEventListener('click', e => {
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, go = x => x?.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
  if (e.target.closest('#hsc')) { go(document.querySelector('#sheetIn .rate')); return }
  const k = e.target.closest('[data-qa]')?.dataset.qa; if (!k) return;
  if (k === 'want') $('#wantt')?.click(); else if (k === 'cmp') $('#cmpb')?.click();
  else if (k === 'casa') { const b = document.querySelector('#casaw button.casaw'); if (b) b.click(); else go($('#casaw')) }
  else { const b = $('#pasadd'); if (b) b.click(); else go($('#pasw')) }
});
function openSheet(id, draft) {
  const w = byId(id); if (!w) return;
  if (!me || !fs) { pendingOpen = id; if (!$('#auth').hidden) toast('Primero inicia sesión'); return } // aún entrando: se abre solo en cuanto esté lista
  st.open = id;
  const mine = rt(id, me), o = other(me);
  const d = draft || { s: mine?.s ?? 7, note: mine?.note || '', y: mine?.y || '' };
  st.draft = d; prDirty = false;
  $('#sheetIn').innerHTML =
    `<div class="hero c${w.c} has-bg${bgOf(w) ? '' : ' nop'}" id="hero"><div class="bgph" aria-hidden="true">${bgOf(w) ? `<img id="bgimg" data-src="${bgOf(w)}" src="${bgOf(w)}" alt="">` : ''}</div><button class="x" data-close aria-label="Cerrar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg></button>
      <div class="stage"><span id="shpic">${pic(w, 'lg')}</span></div>
      <div class="ht"><h2${w.n.length > 24 || w.n.split(/\s+/).some(x => x.length > 11) ? ' class="lg"' : ''}>${esc(w.n)}</h2><p class="hm">${esc(COL[w.c] || '')} · ${esc(w.r)}</p><p class="hm">${esc(w.b)}</p><span class="hpr" id="hpr">${hprHtml(w)}</span><div class="hx" id="hx">${hxHtml(w)}</div></div>
      <button type="button" class="hsc" id="hsc" aria-label="Vuestras notas. Toca para poner la tuya">${hscHtml(w.id)}</button>
      <div class="qa" id="qa"></div>
    </div>
    <div class="scol"><div class="copaw" id="copaw"></div><div class="qgrp"><div class="pendw" id="pendw"></div>
    <div class="pasw" id="pasw"></div>
    <div class="casawb" id="casaw"></div>
    <button type="button" class="cmpb" id="cmpb"><span class="qi" aria-hidden="true">${svgI(LIBRA)}</span><span><b>Comparar con otro vino</b><small>Notas, precio y sabor, lado a lado</small></span></button></div>
    <div class="box rate ${K[me]}"><div class="rth"><label for="rng">Tu nota</label><span class="rwho"><i>${K[me].toUpperCase()}</i>${P[me]}</span></div>
      <div class="big"><button type="button" id="mn" aria-label="Bajar">−</button>
        <div class="dial" id="dial"><svg viewBox="0 0 160 160" aria-hidden="true"><defs><linearGradient id="dg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" class="d0"/><stop offset="1" class="d1"/></linearGradient></defs><circle class="dt" cx="80" cy="80" r="70" pathLength="100"/><circle class="dv" id="dv" cx="80" cy="80" r="70" pathLength="100"/></svg>
          <input id="out" class="score" inputmode="decimal" autocomplete="off" aria-label="Tu nota, de 0 a 10" value="${num(d.s)}"><span class="sword" id="sword"></span></div>
        <button type="button" id="pl" aria-label="Subir">+</button></div>
      <div class="rngw"><input type="range" id="rng" min="0" max="10" step="any" value="${Number(d.s)}"><div class="ticks" aria-hidden="true">${[0, 2, 4, 6, 8, 10].map(n => `<span>${n}</span>`).join('')}</div></div>
      <div class="qs" role="group" aria-label="Notas rápidas">${[5, 6, 7, 7.5, 8, 8.5, 9, 9.5].map(n => `<button type="button" data-qs="${n}">${num(n)}</button>`).join('')}</div>
      <div class="hint">Toca el número para escribir la nota exacta, por ejemplo 6,85</div>
      <div class="unsaved" id="uns"></div>
      ${fold('cata', 'Notas de cata y añada', `<div class="two"><div><label for="txt">Notas de cata</label><textarea id="txt" maxlength="1000" placeholder="Qué te pareció, con qué lo tomaste…"></textarea></div>
      <div><label for="yr">Añada</label><input id="yr" inputmode="numeric" maxlength="4" placeholder="2019" autocomplete="off"></div></div>`, !!(d.note || d.y))}
      <label class="tgl sumc"><input type="checkbox" id="ncopa"${!mine && !copaDeHoy(id) ? ' checked' : ''}><span>Sumar una copa<small>${copaDeHoy(id) ? 'Hoy ya tienes una apuntada de este vino' : mine ? 'Márcalo si te lo has vuelto a tomar' : 'Quítalo si no te lo has tomado hoy'}</small></span></label>
      <div class="acts"><button class="btn" id="save">${mine ? 'Actualizar nota' : 'Guardar nota'}</button>${mine ? '<button class="ghost" id="del">Quitar mi nota</button>' : ''}</div>
    </div>
    <div class="box ${K[o]} oth" id="oth"></div>
    </div><div class="scol">${fold('perf', 'A qué sabe', '<div class="box n perf" id="perf"></div>')}
    ${fold('ana', mine ? 'Si os gusta este' : '¿Te gustará?', '<div class="box n ana" id="ana" hidden></div>')}
    <button class="box n bodlink" id="bodlink" type="button">${bodThumb(w.b, 'md')}<span><small>La bodega</small><b>${esc(w.b)}</b><span>Fotos, ubicación y sus vinos</span></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>
    <div class="box n"><label>Precio</label><div id="prs"></div>
      ${fold('pago', 'Apuntar lo que pagasteis', `<div class="two2"><div><label class="lb" for="pc">Por copa (€)</label><input id="pc" inputmode="decimal" placeholder="4,50" autocomplete="off"></div>
      <div><label class="lb" for="pb">La botella (€)</label><input id="pb" inputmode="decimal" placeholder="22" autocomplete="off"></div></div>
      <div class="acts"><button class="ghost" id="prsave">Guardar precio</button></div><small id="prinfo"></small>`, false)}
    </div>
    ${fold('sit', 'Dónde lo venden', '<div class="box n sit" id="sit"></div>')}
    ${fold('phs', 'Vuestras fotos', `<div class="box n"><label>Fotos de cuando lo tomamos</label><p class="phhint">De la copa, la comida o el sitio. Las de la botella guardada van arriba, en «En tu bodega».</p>
      <div class="phs" id="phs"></div><small id="phinfo"></small>
      <input type="file" id="pf" class="vh" accept="image/*" multiple tabindex="-1" aria-hidden="true">
      <div class="acts"><button class="btn" id="pfbtn">+ Subir fotos</button></div>
      <label class="tgl phloc"><input type="checkbox" id="phloc"${phLocOn() ? ' checked' : ''}><span>Guardar la ubicación de la foto</span></label>
      <label class="tgl phloc"><input type="checkbox" id="phcp"${store.get('vino.phcp') !== '0' ? ' checked' : ''}><span>Sumar una copa con la foto</span></label>
    </div>`)}
    ${w.u ? `<button class="rmw" id="rmw">Borrar este vino de la lista</button>` : ''}</div>`;
  if (DESK.matches) { const c = document.querySelector('#sheetIn .scol'); for (const x of [$('#pc'), $('#sit'), $('#phs')]) c.append(x.closest('.box')) } else document.querySelector('#sheetIn .rate').after($('#prs').closest('.box')); // en el ordenador, las dos columnas igual de largas
  bgRO.disconnect(); { const p = $('#hero .bgph'); if (p) bgRO.observe(p) } b3dShow();
  $('#txt').value = d.note; $('#yr').value = d.y;
  pe.edit = false; sf.open = false; prAsk = false;
  renderOther(); markDirty(); fillPrice(); fillRange(); renderPerf(); renderAna(); renderSit(); renderWant(); renderPasW(); renderCasaW(); renderCopaW(); perfEvents(); sitEvents(); wantEvents();
  $('#ana').addEventListener('click', e => { const b = e.target.closest('[data-sim]'); if (b) { openSheet(b.dataset.sim); for (const x of [$('#sheet'), $('#sheetIn')]) x.scrollTop = 0 } });
  // la nota admite hasta dos decimales (6,85); la barra va de 0,05 en 0,05
  const setS = (v, typed) => { st.draft = { s: r2(Math.min(10, Math.max(0, v))), note: $('#txt').value, y: $('#yr').value }; $('#rng').value = st.draft.s; if (!typed) $('#out').value = num(st.draft.s); fillRange(); markDirty() };
  const sync = () => setS(st.draft.s);
  $('#rng').addEventListener('input', e => setS(Math.round(Number(e.target.value) * 20) / 20));
  $('#out').addEventListener('input', e => { const v = parseFloat(e.target.value.replace(',', '.')); if (!Number.isNaN(v)) setS(v, true) });
  $('#out').addEventListener('focus', e => e.target.select());
  $('#out').addEventListener('blur', () => setS(st.draft.s));
  $('#out').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur() });
  $('#txt').addEventListener('input', sync); $('#yr').addEventListener('input', sync);
  const step = v => setS(Math.round((st.draft.s + v) * 20) / 20);
  $('#mn').addEventListener('click', () => step(-.05)); $('#pl').addEventListener('click', () => step(.05));
  $('.qs')?.addEventListener('click', e => { const b = e.target.closest('[data-qs]'); if (b) setS(Number(b.dataset.qs)) });
  $('#save').addEventListener('click', save); $('#ncopa').addEventListener('change', e => { e.target.dataset.t = '1' });
  $('#del')?.addEventListener('click', unrate);
  $('#rmw')?.addEventListener('click', removeWine);
  $('#prsave').addEventListener('click', savePrice);
  $('#prs').addEventListener('click', prMal); $('#prs').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'prn') { e.preventDefault(); $('#prs [data-prm=si]').click() } });
  $('#hpr').addEventListener('click', () => $('#prs').closest('.box').scrollIntoView({ block: 'center', behavior: 'smooth' }));
  for (const i of ['#pc', '#pb']) $(i).addEventListener('input', () => { prDirty = true });
  $('#pfbtn').addEventListener('click', () => $('#pf').click());
  $('#phcp').addEventListener('change', e => store.set('vino.phcp', e.target.checked ? '1' : '0'));
  $('#phloc').addEventListener('change', e => store.set('vino.phloc', e.target.checked ? '1' : '0'));
  $('#bodlink').addEventListener('click', () => { $('#sheet').close(); openBod(w.b) });
  $('#pf').addEventListener('change', e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) addPhotos(f) });
  $('#phs').addEventListener('click', e => { const b = e.target.closest('[data-pi]'); if (b) openPhoto(Number(b.dataset.pi)) });
  watchPhotos(id); foldInfo();
  if (!$('#sheet').open) $('#sheet').showModal();
}

