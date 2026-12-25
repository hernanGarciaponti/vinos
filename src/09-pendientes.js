/* ---------- pendientes: vinos por probar y bodegas por visitar ---------- */
const pk = (k, who, ref) => `${k}-${who}-${norm(ref).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80)}`;
const penOf = (k, ref) => PEN.filter(x => x.k === k && x.ref === ref);
const myPen = (k, ref) => PEN.find(x => x.k === k && x.ref === ref && x.who === me);
const pst = { k: 'v', f: 'all', q: '', add: false };
function penSet(k, ref, on, extra) {
  if (!fs || !me) { toast('Primero inicia sesión'); return }
  const id = pk(k, me, ref), old = myPen(k, ref);
  if (!on) {
    PEN = PEN.filter(x => !(x.id === id || (x.k === k && x.ref === ref && x.who === me))); refreshPen();
    api.deleteDoc(api.doc(fs, 'pendientes', id)).catch(fail); if (k === 'v') kinDel('pendientes', ref, x => pk(k, me, x)); return;
  }
  const d = { k, ref: ref.slice(0, 90), who: me, nota: (extra?.nota ?? old?.nota ?? '').slice(0, 140), t: old?.t || Date.now(), hecho: extra && 'hecho' in extra ? extra.hecho : old?.hecho ?? null };
  PEN = PEN.filter(x => !(x.id === id || (x.k === k && x.ref === ref && x.who === me))).concat({ id, ...d }); refreshPen();
  api.setDoc(api.doc(fs, 'pendientes', id), d).catch(e => { if (e?.code === 'permission-denied') toast('Falta actualizar las reglas de Firebase para la lista de pendientes'); else fail(e) });
  if (!old) {
    if (k === 'v') notify('want', ref); else notifyBod(ref);
    toast(k === 'v' ? 'Apuntado en «Por probar»' : 'Apuntada en «Por visitar»');
  }
}
function refreshPen() {
  if (st.tab === 'pendientes') renderPend();
  if (st.tab === 'planes') renderPlan();
  if (st.open && $('#sheet').open) renderWant();
  if (bodOpen && $('#bod').open) renderBodPend();
}
// Botón en la ficha del vino
function renderWant() {
  const b = $('#pendw'), w = byId(st.open); if (!b || !w || !me) return;
  const mine = myPen('v', w.id), o = penOf('v', w.id).find(x => x.who !== me), probado = !!rt(w.id, me);
  b.innerHTML = `<button type="button" class="wantb${mine ? ' on' : ''}" id="wantt" aria-pressed="${!!mine}"><span class="star" aria-hidden="true">${mine ? '★' : '☆'}</span><span><b>${mine ? (probado ? 'En tu lista · ya lo has puntuado' : 'En tu lista de «Por probar»') : probado ? 'Quiero volver a tomarlo' : 'Quiero probarlo'}</b>
    <small>${o ? `${P[o.who]} también quiere probarlo${o.nota ? ': «' + esc(o.nota) + '»' : ''}` : mine ? 'Toca para quitarlo de la lista' : 'Se apunta en la pestaña Pendientes y avisa al otro'}</small></span></button>
    ${mine ? `<input id="wantn" maxlength="140" autocomplete="off" placeholder="Nota (opcional): quién te lo recomendó, dónde lo viste…" value="${esc(mine.nota)}">` : ''}`;
  b.classList.toggle('ot', !!o); renderQa();
}
function wantEvents() {
  $('#pendw').addEventListener('click', e => { if (!e.target.closest('#wantt')) return; const w = byId(st.open); if (w) penSet('v', w.id, !myPen('v', w.id)) });
  $('#pendw').addEventListener('change', e => { if (e.target.id !== 'wantn') return; const w = byId(st.open); if (w && myPen('v', w.id)) { penSet('v', w.id, true, { nota: e.target.value.trim() }); toast('Nota guardada') } });
}
// Botón en la ficha de la bodega
function renderBodPend() {
  const b = $('#bpend'); if (!b || !bodOpen) return;
  const mine = myPen('b', bodOpen), o = penOf('b', bodOpen).find(x => x.who !== me);
  const vis = penOf('b', bodOpen).find(x => x.hecho);
  b.innerHTML = vis ? `<div class="wantb done"><span class="star" aria-hidden="true">✓</span><span><b>Visitada el ${day(vis.hecho)}</b><small>Apuntada por ${P[vis.who]}${vis.nota ? ' · «' + esc(vis.nota) + '»' : ''}</small></span></div>`
    : `<button type="button" class="wantb${mine ? ' on' : ''}" id="bwant" aria-pressed="${!!mine}"><span class="star" aria-hidden="true">${mine ? '★' : '☆'}</span><span><b>${mine ? 'En tu lista de «Por visitar»' : 'Quiero visitarla'}</b>
      <small>${o ? `${P[o.who]} también quiere ir${o.nota ? ': «' + esc(o.nota) + '»' : ''}` : mine ? 'Toca para quitarla de la lista' : 'Se apunta en la pestaña Pendientes'}</small></span></button>`;
}
// Pestaña Pendientes
function penWines() {
  const m = new Map();
  for (const x of PEN.filter(x => x.k === 'v')) { const w = byId(x.ref); if (!w) continue; (m.get(w.id) || m.set(w.id, { w, l: [] }).get(w.id)).l.push(x) }
  return [...m.values()].map(o => ({ ...o, t: Math.max(...o.l.map(x => x.t)), done: o.l.every(x => rt(o.w.id, x.who)) }));
}
function penBods() {
  const m = new Map();
  for (const x of PEN.filter(x => x.k === 'b')) (m.get(x.ref) || m.set(x.ref, { b: x.ref, l: [] }).get(x.ref)).l.push(x);
  return [...m.values()].map(o => ({ ...o, t: Math.max(...o.l.map(x => x.t)), done: o.l.find(x => x.hecho)?.hecho || null, info: bodegas().find(y => y.b === o.b) }));
}
const whoLine = (l, done) => l.map(x => `<span class="pw ${K[x.who]}${done(x) ? ' ok' : ''}">${P[x.who]}${done(x) ? ' ✓' : ''}</span>`).join('') + l.filter(x => x.nota).map(x => `<span class="pn">«${esc(x.nota)}» <i>— ${P[x.who]}</i></span>`).join('');
function renderPend() {
  const box = $('#pend'); if (!box) return;
  const fw = l => pst.f === 'all' ? l : l.filter(o => o.l.some(x => x.who === pst.f));
  const vs = fw(penWines()), bs = fw(penBods());
  const vOpen = vs.filter(o => !o.done).sort((a, b) => b.t - a.t), vDone = vs.filter(o => o.done).sort((a, b) => b.t - a.t);
  const bOpen = bs.filter(o => !o.done).sort((a, b) => b.t - a.t), bDone = bs.filter(o => o.done).sort((a, b) => b.done - a.done);
  const seg = `<div class="rkseg" role="tablist"><button role="tab" data-pk="v" aria-selected="${pst.k === 'v'}">Vinos por probar <b>${vOpen.length}</b></button><button role="tab" data-pk="b" aria-selected="${pst.k === 'b'}">Bodegas por visitar <b>${bOpen.length}</b></button></div>
    <div class="chips"><button data-pf="all" aria-pressed="${pst.f === 'all'}">Los dos</button><button data-pf="hernan" aria-pressed="${pst.f === 'hernan'}">Hernán</button><button data-pf="baron" aria-pressed="${pst.f === 'baron'}">Baron</button></div>`;
  const vItem = o => `<div class="pitem">${row(o.w)}<div class="pmeta">${whoLine(o.l, x => !!rt(o.w.id, x.who))}</div></div>`;
  const bItem = o => { const u = bodPic(o.b), z = o.info?.zone || '';
    return `<div class="pitem"><div class="pbod">${o.info ? `<button class="pbh" data-bod="${esc(o.b)}">` : '<div class="pbh">'}${u ? `<span class="pbimg" style="--bimg:url('${esc(u)}')"></span>` : bodThumb(o.b, 'md')}<span class="btx"><span class="bnm">${esc(o.b)}</span><span class="bmt">${esc(z || 'Fuera del catálogo')}${o.done ? ' · visitada el ' + day(o.done) : ''}</span></span>${o.info ? '</button>' : '</div>'}
      <div class="pacts"><a class="ghost sm" href="${esc(o.info ? mapsUrl(o.info, 1) : 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent('Bodega ' + o.b))}" target="_blank" rel="noopener">Cómo llegar</a>
      ${o.done ? `<button class="ghost sm" data-unvis="${esc(o.b)}">Deshacer</button>` : `<button class="btn sm" data-vis="${esc(o.b)}">✓ Ya fuimos</button>`}
      ${o.l.some(x => x.who === me) ? `<button class="ghost sm" data-prm="${esc(o.b)}" aria-label="Quitar ${esc(o.b)} de mi lista">Quitar</button>` : `<button class="ghost sm" data-pme="${esc(o.b)}">Yo también</button>`}</div></div>
      <div class="pmeta">${whoLine(o.l, () => !!o.done)}</div></div>` };
  let body, lists = '';
  if (pst.k === 'v') {
    body = `<div class="padd"><input type="search" id="pq" placeholder="Apuntar un vino: busca por nombre o bodega" autocomplete="off" autocorrect="off" spellcheck="false" value="${esc(pst.q)}"><div id="pvh">${penHits()}</div></div>`;
    lists = `${vOpen.length ? `<div class="plist">${vOpen.map(vItem).join('')}</div>` : `<p class="empty">No hay vinos pendientes${pst.f !== 'all' ? ' de ' + P[pst.f] : ''}. Abre cualquier vino y pulsa «☆ Quiero probarlo».</p>`}
      ${vDone.length ? `<details class="pdone"><summary>Ya probados (${vDone.length})</summary><div class="plist">${vDone.map(vItem).join('')}</div></details>` : ''}`;
  } else {
    const known = bodegas().map(o => o.b);
    body = `${pst.add ? `<form class="padd pform" id="pbf"><label class="lb" for="pbn">Bodega</label><input id="pbn" list="pbl" maxlength="90" required autocomplete="off" placeholder="Nombre de la bodega"><datalist id="pbl">${known.map(b => `<option value="${esc(b)}">`).join('')}</datalist>
        <label class="lb" for="pbo">Nota (opcional)</label><input id="pbo" maxlength="140" autocomplete="off" placeholder="Ej. hacen visitas los sábados, nos la recomendó…">
        <div class="acts"><button class="btn" type="submit">Apuntar</button><button class="ghost" type="button" id="pbc">Cancelar</button></div></form>`
      : `<div class="acts padd"><button class="ghost" type="button" id="pba">+ Apuntar bodega para visitar</button></div>`}
      ${bOpen.length ? `<div class="plist">${bOpen.map(bItem).join('')}</div>` : `<p class="empty">No hay bodegas pendientes${pst.f !== 'all' ? ' de ' + P[pst.f] : ''}. Abre una bodega y pulsa «☆ Quiero visitarla», o apúntala aquí.</p>`}
      ${bDone.length ? `<details class="pdone"><summary>Ya visitadas (${bDone.length})</summary><div class="plist">${bDone.map(bItem).join('')}</div></details>` : ''}`;
  }
  // si se está escribiendo, el buscador no se rehace: solo lo de alrededor
  if (pst.k === 'v' && $('#pvh') && document.activeElement === box.querySelector('#pq')) { $('#pseg').innerHTML = seg; $('#pvh').innerHTML = penHits(); $('#pvl').innerHTML = lists; return }
  box.innerHTML = `<div id="pseg">${seg}</div>${body}<div id="pvl">${lists}</div>`;
}
function penHits() {
  const q = norm(pst.q).trim(), hits = q.length > 1 ? all().filter(w => { const t = norm(w.n + ' ' + w.b); return q.split(/\s+/).every(x => t.includes(x)) }).slice(0, 6) : [];
  return hits.length ? `<div class="phits">${hits.map(w => `<button type="button" class="phit" data-pv="${esc(w.id)}"><span><b>${esc(w.n)}</b><small>${esc(w.b)} · ${esc(w.r)}</small></span><span class="star">${myPen('v', w.id) ? '★' : '☆'}</span></button>`).join('')}</div>` : q.length > 1 ? '<small class="pvw">No está en la lista. Puedes añadirlo desde «Apuntar vino» y luego marcarlo.</small>' : '';
}
$('#pend')?.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.pk) { pst.k = t.dataset.pk; pst.add = false; renderPend(); return }
  if (t.dataset.pf) { pst.f = t.dataset.pf; renderPend(); return }
  if (t.dataset.pv) { penSet('v', t.dataset.pv, !myPen('v', t.dataset.pv)); return }
  if (t.dataset.bod) { openBod(t.dataset.bod); return }
  if (t.classList.contains('row')) { openSheet(t.dataset.id); return }
  if (t.id === 'pba') { pst.add = true; renderPend(); setTimeout(() => $('#pbn')?.focus(), 50); return }
  if (t.id === 'pbc') { pst.add = false; renderPend(); return }
  const b = t.dataset.vis || t.dataset.unvis || t.dataset.prm || t.dataset.pme; if (!b) return;
  if (t.dataset.prm) { penSet('b', b, false); return }
  if (t.dataset.pme) { penSet('b', b, true); return }
  // marcar visitada: se guarda en la entrada propia (o se crea si solo la quería el otro)
  const hecho = t.dataset.vis ? Date.now() : null;
  const mine = myPen('b', b);
  if (mine || hecho) penSet('b', b, true, { hecho });
  for (const x of penOf('b', b).filter(x => x.who !== me && x.hecho && !hecho)) toast(`La marcó ${P[x.who]}; que la desmarque desde su móvil`);
  if (hecho) toast('¡Visitada! Queda en «Ya visitadas»');
});
let pqt; $('#pend')?.addEventListener('input', e => { if (e.target.id === 'pq') { pst.q = e.target.value; clearTimeout(pqt); pqt = setTimeout(() => { const h = $('#pvh'); if (h) h.innerHTML = penHits() }, 70) } });
$('#pend')?.addEventListener('submit', e => {
  e.preventDefault(); if (e.target.id !== 'pbf') return;
  const n = $('#pbn').value.trim().replace(/\s+/g, ' '); if (!n) return;
  const known = bodegas().find(o => norm(o.b) === norm(n));
  pst.add = false; penSet('b', known ? known.b : n, true, { nota: $('#pbo').value.trim() });
});
async function notifyBod(b) {
  try {
    if (!CFG.chatUrl || !auth?.currentUser) return;
    const token = await auth.currentUser.getIdToken();
    fetch(CFG.chatUrl.replace(/\/+$/, '') + '/push', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, who: me, kind: 'visit', id: '', wine: b }) }).catch(() => {});
  } catch (e) { console.error(e) }
}

