/* ---------- pasaporte de vinos ----------
   Una libreta como un pasaporte de verdad: portada y una página por vino. Los vinos que has probado llevan el sello
   de su bodega: los puntuados, solos; y los que probaste hace tiempo, con «Añadir al pasaporte» (y una descripción si quieres).
   Los añadidos a mano no cambian el ranking ni las medias. Un documento por persona y vino (id = <persona>__<vino>). */
let PAS = [];
const pas = { f: store.get('vino.pasf') || '', q: '', m: store.get('vino.pasm') || 'sel', pg: { sel: 0, all: 0 } };
const pasOf = (id, who) => PAS.find(x => x.w === id && x.who === who) || null;
const pasDesc = x => (x?.s || []).map(z => z.n).filter(Boolean).join(' · ');
// Copia en el móvil de los sellos puestos a mano: si Firebase no los guarda (reglas sin actualizar, sin conexión…), no se pierden
// y se vuelven a subir solos en cuanto se pueda.
const pasBkKey = () => 'vino.pasbk.' + me;
const pasBk = () => { try { return JSON.parse(store.get(pasBkKey()) || '{}') || {} } catch { return {} } };
// cada sello: { s: lista, ok: 1 si Firebase ya lo tiene }. Solo los que no tiene se vuelven a subir; si uno que ya tenía desaparece,
// es que se quitó desde otro aparato y aquí también se olvida.
function pasBkSet(id, l, ok = 0) { if (!me) return; const b = pasBk(); if (l && l.length) b[id] = { s: l, ok }; else delete b[id]; store.set(pasBkKey(), JSON.stringify(b)) }
const pasUp = (did, d) => api.setDoc(api.doc(fs, 'pasaporte', did), d).then(() => { if (pas.err) { pas.err = ''; refreshPas() } }).catch(e => { pas.err = e?.code || 'error'; refreshPas(); if (e?.code === 'permission-denied') toast('Firebase no deja guardar el pasaporte: hay que actualizar sus reglas'); else fail(e) });
// tras leer de Firebase: lo que solo está en el móvil se añade a la vista y se vuelve a subir
function pasSync() {
  if (!me || !fs) return; const b = pasBk();
  for (const [id, o] of Object.entries(b)) {
    const w = ali(id), l = o?.s; if (o?.ok || !Array.isArray(l) || !l.length || PAS.some(x => x.w === w && x.who === me)) continue;
    const d = { w, who: me, s: l.slice(-30), t: Date.now() }; PAS.push(d); if (!pas.err) pasUp(me + '__' + w, d);
  }
}
function pasSave(id, l) {
  if (!fs || !me) { toast('Primero inicia sesión'); return }
  const did = me + '__' + id; l = l.slice(-30); pasBkSet(id, l);
  PAS = PAS.filter(x => !(x.w === id && x.who === me));
  if (!l.length) { refreshPas(); api.deleteDoc(api.doc(fs, 'pasaporte', did)).catch(fail); kinDel('pasaporte', id, x => me + '__' + x); return }
  const d = { w: id, who: me, s: l, t: Date.now() }; PAS.push(d); refreshPas(); pasUp(did, d);
}
function refreshPas() {
  // mientras se escribe en el buscador no se repinta la libreta (se cerraría el teclado)
  if (st.tab === 'pasaporte') { if (document.activeElement?.id === 'pq') pas.dirty = true; else renderPas() }
  if (st.open && $('#sheet').open) renderPasW();
  if (st.tab === 'pasaporte') { const h = $('#secth small'); if (h) h.textContent = MI.pasaporte[2]() }
}
const RCOL = r => ({ 'Ribera del Duero': '#8e1838', 'Rioja': '#6e2a6a', 'Rueda': '#8a6414', 'Rías Baixas': '#1f5f86', 'Cigales': '#a8325a', 'Toro': '#6a2c1c', 'Bierzo': '#4f3a8a', 'Valdeorras': '#3f6e2a', 'Txakoli': '#1f6e5e', 'Sardón de Duero': '#7a3a1a' }[r] || '#3a4a6a');
// vinos sellados de una persona: id -> { w, r (su nota, si la hay), x (añadido a mano), t (cuándo) }
function pasStamped(who) {
  const m = new Map();
  for (const x of PAS) if (x.who === who) { const w = byId(x.w); if (w) m.set(w.id, { w, x, r: null, t: x.s[0]?.t || x.t || 0 }) }
  for (const w of all()) { const r = rt(w.id, who); if (!r) continue; const o = m.get(w.id);
    if (o) { o.r = r; if (r.t && (!o.t || r.t < o.t)) o.t = r.t } else m.set(w.id, { w, r, x: null, t: r.t || 0 }) }
  return m;
}
const MES = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
const COLN = { T: 'Tinto', B: 'Blanco', R: 'Rosado' };
function sealSvg(w, o, i) {
  const B = w.b.toUpperCase(), ring = B.length < 16 ? `${B} ✦ ${B} ✦ ` : `${B} ✦ `, d = o.t ? new Date(o.t) : null;
  const ds = d ? `${String(d.getDate()).padStart(2, '0')} ${MES[d.getMonth()]} ${d.getFullYear()}` : 'SIN FECHA';
  const rz = w.r.length > 18 ? w.r.split(' ')[0] : w.r;
  return `<svg class="seal" viewBox="0 0 200 200" style="--rot:${(i * 37 % 17) - 8}deg" role="img" aria-label="Sello de ${esc(w.b)}">
    <defs><path id="sp${i}" d="M100,100 m-70,0 a70,70 0 1,1 140,0 a70,70 0 1,1 -140,0"/></defs>
    <g filter="url(#ink)" fill="currentColor"><circle cx="100" cy="100" r="93" fill="none" stroke="currentColor" stroke-width="5"/><circle cx="100" cy="100" r="85" fill="none" stroke="currentColor" stroke-width="1.6"/>
    <circle cx="100" cy="100" r="55" fill="none" stroke="currentColor" stroke-width="2"/>
    <text font-size="15" font-weight="800" font-family="Inter,system-ui,sans-serif"><textPath href="#sp${i}" textLength="432" lengthAdjust="spacingAndGlyphs">${esc(ring)}</textPath></text>
    <text x="100" y="80" text-anchor="middle" font-size="10.5" font-weight="800" letter-spacing="3" font-family="Inter,system-ui,sans-serif">CATADO</text>
    <text x="100" y="106" text-anchor="middle" font-size="18" font-weight="800" font-family="Inter,system-ui,sans-serif">${ds}</text>
    <text x="100" y="127" text-anchor="middle" font-size="9.5" font-weight="700" letter-spacing="1.5" font-family="Inter,system-ui,sans-serif">${esc(rz.toUpperCase())}</text></g></svg>`;
}
function pasOrder(who, mode, sm) {
  if (mode === 'sel') return pasOrder(who, 'all', sm).filter(w => sm.has(w.id)); // mismo orden que los números del pasaporte
  const cnt = {}; for (const w of all()) cnt[w.r] = (cnt[w.r] || 0) + 1;
  return all().slice().sort((a, b) => cnt[b.r] - cnt[a.r] || a.r.localeCompare(b.r, 'es') || a.b.localeCompare(b.b, 'es') || a.n.localeCompare(b.n, 'es'));
}
function renderPas() {
  const box = $('#pasap'); if (!box) return;
  if (!document.getElementById('inkdefs')) document.body.insertAdjacentHTML('beforeend', '<svg id="inkdefs" width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="ink" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" result="d"/><feTurbulence type="fractalNoise" baseFrequency="2.2" seed="3" result="g"/><feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1.25" result="m"/><feComposite in="d" in2="m" operator="in"/></filter></svg>');
  const who = pas.f || me || 'hernan', mine = who === me, sm = pasStamped(who), mode = pas.m === 'all' ? 'all' : 'sel';
  const allW = pasOrder(who, 'all', sm), NUM = new Map(allW.map((w, i) => [w.id, i + 1]));
  const ws = mode === 'all' ? allW : pasOrder(who, mode, sm), bods = new Set([...sm.values()].map(o => o.w.b)), regs = new Set([...sm.values()].map(o => o.w.r));
  const old = $('#pbook'), keep = old?.dataset.ok ? Math.round(old.scrollLeft / Math.max(1, old.clientWidth)) : null;
  if (pas.jump != null) { pas.pg[mode] = pas.jump; pas.jump = null } else if (keep != null && pas.lastMode === mode && pas.lastWho === who) pas.pg[mode] = keep;
  pas.lastMode = mode; pas.lastWho = who;
  const page = (w, i) => { const o = sm.get(w.id), desc = pasDesc(o?.x);
    return `<section class="ppage${o ? ' on' : ''}" style="--sc:${RCOL(w.r)}">
      <header><span>Reino de La Cava · Visados</span><b>Nº ${String(NUM.get(w.id) || i).padStart(4, '0')}</b></header>
      <div class="pvz">${esc(w.r)}</div>
      <h4>${esc(w.n)}</h4><p class="pbd">${esc(w.b)}</p><p class="pmt">${COLN[w.c] || ''}${priceInfo(w) ? ' · ' + esc(ptxt(priceInfo(w))) : ''}</p>
      <div class="pst">${o ? sealSvg(w, o, NUM.get(w.id) || i) : `<div class="pnone"><span>Sin sellar</span>${mine ? `<button type="button" data-pseal="${esc(w.id)}">🛂 Sellar</button>` : ''}</div>`}</div>
      <footer>${o?.r ? `<span class="pnota">nota <b>${num(o.r.s)}</b></span>` : ''}${desc ? `<p class="pdesc">«${esc(desc)}»</p>` : ''}<button type="button" class="popen" data-id="${esc(w.id)}">Ver ficha ›</button></footer>
    </section>` };
  const cover = `<div class="ppw"><section class="ppage cover ${K[who]}"><span class="cvk">Reino de La Cava</span>
      <svg class="cvcrest" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="60" cy="60" r="47" fill="none" stroke="currentColor" stroke-width="1" stroke-dasharray="2 3"/>
        <path d="M44 34h32l-3 22a13 13 0 0 1-26 0z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><path d="M60 69v15M49 86h22" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M47 46c8 4 18 4 26 0" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>
      <h3>Pasaporte</h3><span class="cvs">del vino · wine passport</span>
      <div class="cvn"><small>Titular</small><b>${esc(P[who])}</b></div>
      <div class="cvst"><div><b>${sm.size}</b><small>${sm.size === 1 ? 'vino' : 'vinos'}</small></div><div><b>${bods.size}</b><small>${bods.size === 1 ? 'bodega' : 'bodegas'}</small></div><div><b>${regs.size}</b><small>${regs.size === 1 ? 'región' : 'regiones'}</small></div></div>
      <svg class="cvchip" viewBox="0 0 40 26" aria-hidden="true"><rect x="1" y="1" width="38" height="24" rx="3" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="20" cy="13" r="6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M1 13h13M26 13h13" stroke="currentColor" stroke-width="1.6"/></svg>
      <span class="cvhint">Desliza para pasar página ›</span></section></div>`;
  const N = ws.length + 1;
  box.innerHTML = `<div class="chips">${['hernan', 'baron'].map(k => `<button data-pf="${k}" aria-pressed="${who === k}">${k === me ? 'Mi pasaporte' : 'El de ' + P[k]}</button>`).join('')}</div>
    ${pas.err && mine ? `<p class="pwarn">⚠️ ${pas.err === 'permission-denied' ? 'Firebase no deja guardar el pasaporte: hay que pegar las reglas nuevas en la consola de Firebase. Tus sellos están a salvo en este móvil y se subirán solos.' : 'Ahora mismo no se pueden guardar los sellos en la nube. Están a salvo en este móvil y se subirán solos.'}</p>` : ''}
    <div class="pmode" role="tablist"><button data-pm="sel" aria-selected="${mode === 'sel'}">Sellados · ${sm.size}</button><button data-pm="all" aria-selected="${mode === 'all'}">Todos los vinos · ${all().length}</button></div>
    <div class="pbook" id="pbook">${cover}${ws.map((w, i) => `<div class="ppw" data-pi="${i + 1}"></div>`).join('')}${mode === 'sel' && !sm.size ? `<div class="ppw"><section class="ppage"><div class="pnone big"><span>Aún no hay sellos</span><p>${mine ? 'Cada vino que puntúes se sella solo. Y los que probaste hace tiempo, añádelos con «Añadir al pasaporte» en su ficha.' : P[who] + ' aún no tiene sellos.'}</p></div></section></div>` : ''}</div>
    <div class="pnav"><button type="button" data-pnav="-1" aria-label="Página anterior">‹</button><span id="pcnt">Portada</span><button type="button" data-pnav="1" aria-label="Página siguiente">›</button></div>
    <input type="range" id="prng" min="0" max="${Math.max(0, N - 1)}" step="1" value="0" aria-label="Ir a la página">
    <div class="padd"><input type="search" id="pq" placeholder="Buscar un vino en el pasaporte" autocomplete="off" value="${esc(pas.q)}">
      <div id="pqh">${pasHits(sm, NUM)}</div></div>
    <small class="anaf">Los vinos que puntúas se sellan solos. Los añadidos a mano no cambian el ranking ni las medias.</small>`;
  const b = $('#pbook'), cnt = $('#pcnt'), rg = $('#prng');
  const fill = c => { for (let k = Math.max(1, c - 2); k <= Math.min(ws.length, c + 3); k++) { const el = b.children[k]; if (el && !el.firstChild) el.innerHTML = page(ws[k - 1], k) } };
  const upd = () => { if (!b.isConnected || !b.dataset.ok) return; const i = Math.round(b.scrollLeft / Math.max(1, b.clientWidth)); fill(i); pas.pg[mode] = i; if (cnt) cnt.textContent = i ? `Página ${i} de ${N - 1}` : 'Portada'; if (rg && document.activeElement !== rg) rg.value = i };
  b.addEventListener('scroll', () => requestAnimationFrame(upd), { passive: true });
  const go = pas.pg[mode] || 0; fill(go); requestAnimationFrame(() => { if (!b.isConnected) return; b.scrollLeft = go * b.clientWidth; b.dataset.ok = '1'; upd() });
  if (pas.focus) { pas.focus = false; const i = $('#pq'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length) } }
}
function pasHits(sm, NUM) {
  const q = norm(pas.q || '').trim(); if (q.length < 2) return '';
  const hits = all().filter(w => { const t = norm(w.n + ' ' + w.b); return q.split(/\s+/).every(y => t.includes(y)) }).slice(0, 6);
  return hits.length ? `<div class="phits">${hits.map(w => `<button type="button" class="phit" data-pgo="${esc(w.id)}"><span><b>${esc(w.n)}</b><small>${esc(w.b)} · Nº ${String(NUM.get(w.id) || 0).padStart(4, '0')} · ${sm.has(w.id) ? 'sellado' : 'sin sellar'}</small></span><span class="star">${sm.has(w.id) ? '🛂' : '›'}</span></button>`).join('')}</div>` : '<small class="pvw">No está en la lista</small>';
}
const pasGo = i => { const b = $('#pbook'); if (b) b.scrollTo({ left: i * b.clientWidth, behavior: 'smooth' }) };
$('#pasap')?.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
  if (d.pf) { pas.f = d.pf; store.set('vino.pasf', d.pf); pas.pg = { sel: 0, all: 0 }; renderPas(); return }
  if (d.pm) { pas.m = d.pm; store.set('vino.pasm', d.pm); renderPas(); return }
  if (d.pnav) { const b = $('#pbook'); if (b) pasGo(Math.round(b.scrollLeft / b.clientWidth) + Number(d.pnav)); return }
  if (d.pseal) { pasSave(d.pseal, [{ y: '', v: 2, d: '', n: '', t: Date.now() }]); toast('🛂 Sellado en tu pasaporte'); return }
  if (d.pgo) { const who = pas.f || me || 'hernan', sm = pasStamped(who); if (!sm.has(d.pgo) && pas.m !== 'all') { pas.m = 'all'; store.set('vino.pasm', 'all') }
    const i = pasOrder(who, pas.m, sm).findIndex(w => w.id === d.pgo) + 1; pas.q = ''; document.activeElement?.blur?.(); pas.jump = i; renderPas(); setTimeout(() => $('#pbook')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 60); return }
  if (d.id) openSheet(d.id);
});
$('#pasap')?.addEventListener('focusout', e => { if (e.target.id === 'pq' && pas.dirty) { pas.dirty = false; setTimeout(() => { if (st.tab === 'pasaporte' && document.activeElement?.id !== 'pq') renderPas() }, 250) } });
$('#pasap')?.addEventListener('input', e => {
  if (e.target.id === 'prng') { const b = $('#pbook'); if (b) b.scrollLeft = Number(e.target.value) * b.clientWidth; return }
  if (e.target.id !== 'pq') return; pas.q = e.target.value;
  const who = pas.f || me || 'hernan', sm = pasStamped(who), h = $('#pqh');
  if (h) h.innerHTML = pasHits(sm, new Map(pasOrder(who, 'all', sm).map((w, i) => [w.id, i + 1])));
});
// En la ficha del vino, junto a «Quiero probarlo»: un toque para sellarlo y, si quieres, una descripción
function renderPasW() {
  const b = $('#pasw'), w = byId(st.open); if (!b || !w || !me) return;
  if (b.contains(document.activeElement) && document.activeElement.id === 'pasn') return;
  const x = pasOf(w.id, me), r = rt(w.id, me), o = !!(pasOf(w.id, other(me)) || rt(w.id, other(me)));
  b.innerHTML = x || r ? `<div class="pasb on"><span class="pbi qi" aria-hidden="true">${svgI(MI.pasaporte[1])}</span><span class="pbt"><b>Sellado en tu pasaporte</b><small>${r ? 'Por haberlo puntuado' : 'Con el sello de ' + esc(w.b)}${o ? ` · ${P[other(me)]} también` : ''}</small></span>${x && !r ? '<button type="button" class="pasx" id="pasdel">Quitar</button>' : ''}</div>
      <div class="pasd"><input id="pasn" maxlength="140" placeholder="Descripción (opcional): cuándo, con quién, qué recuerdas…" value="${esc(pasDesc(x))}" aria-label="Descripción para el pasaporte"></div>`
    : `<button type="button" class="pasb" id="pasadd"><span class="pbi qi" aria-hidden="true">${svgI(MI.pasaporte[1])}</span><span class="pbt"><b>Añadir al pasaporte</b><small>${o ? `${P[other(me)]} ya lo tiene sellado` : 'Si ya lo has probado: se sella con el nombre de la bodega'}</small></span><span class="cplus">+</span></button>`;
  renderQa();
}
$('#sheet').addEventListener('click', e => {
  const t = e.target.closest('#pasadd,#pasdel'); if (!t) return; const w = byId(st.open); if (!w) return;
  if (t.id === 'pasadd') { pasSave(w.id, [{ y: '', v: 2, d: '', n: '', t: Date.now() }]); toast('🛂 Sellado en tu pasaporte'); return }
  if (t.id === 'pasdel' && confirm('¿Quitar este vino de tu pasaporte?')) pasSave(w.id, []);
});
$('#sheet').addEventListener('change', e => {
  if (e.target.id !== 'pasn') return; const w = byId(st.open); if (!w) return;
  const v = e.target.value.trim().slice(0, 140), x = pasOf(w.id, me);
  if (!x && !v) return;
  pasSave(w.id, x ? [{ ...x.s[0], n: v }] : [{ y: '', v: 2, d: '', n: v, t: Date.now() }]); toast('Descripción guardada');
});

