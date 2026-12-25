/* ---------- filtros ---------- */
function inTab(w, tab) {
  if (tab === 'rioja') return w.r === 'Rioja';
  if (tab === 'ribera') return w.r === 'Ribera del Duero' || w.r === 'Sardón de Duero' || (w.r === 'Castilla y León' && w.c === 'T');
  if (tab === 'blancos') return w.c === 'B';
  if (tab === 'rosados') return w.c === 'R';
  if (tab === 'probados') return !!rt(w.id, me || 'hernan');
  return true;
}
function subOptions() {
  const t = st.tab, ws = all().filter(w => inTab(w, t));
  if (t === 'probados') { const o = P[other(me || 'hernan')]; return [['all', 'Todos los míos'], ['p:both', 'También los probó ' + o], ['p:solo', 'Solo yo']] }
  if (t === 'blancos' || t === 'rosados') {
    const c = {}; ws.forEach(w => c[w.r] = (c[w.r] || 0) + 1);
    return [['all', 'Todas las zonas']].concat(t === 'rosados' ? [['cyl', 'Castilla y León']] : []).concat(Object.keys(c).sort((a, b) => c[b] - c[a] || a.localeCompare(b, 'es')).map(z => ['z:' + z, z]));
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
  if (st.sub === 'cyl') ws = ws.filter(w => CYL.has(w.r));
  if (st.sub.startsWith('c:')) ws = ws.filter(w => w.c === st.sub.slice(2));
  if (st.sub === 'p:both') ws = ws.filter(w => rt(w.id, ot));
  if (st.sub === 'p:solo') ws = ws.filter(w => !rt(w.id, ot));
  if (q) { const p = q.split(/\s+/); ws = ws.filter(w => { const s = norm(w.n + ' ' + w.b + ' ' + w.r + ' ' + COL[w.c]), j = norm(w.n).replace(/ /g, ''); return p.every(x => s.includes(x) || (x.length > 5 && j.includes(x))) }) } // «ojoplato» también encuentra Ojo Plato
  const f = st.filt;
  if (f === 'precio') ws = ws.filter(w => ['mal', 'ori', 'cal'].includes(prEst(w)));
  if (f === 'todo') ws = ws.filter(w => !rt(w.id, mo));
  if (f === 'mine') ws = ws.filter(w => rt(w.id, mo));
  if (f === 'other') ws = ws.filter(w => rt(w.id, ot));
  if (f === 'both') ws = ws.filter(w => rt(w.id, 'hernan') && rt(w.id, 'baron'));
  return ws;
}

/* ---------- lista ---------- */
const pill = (id, w) => { const r = rt(id, w); return r ? `<span class="sc ${K[w]}"><i>${K[w].toUpperCase()}</i>${num(r.s)}</span>` : `<span class="sc x" aria-label="${P[w]} sin nota"><i>${K[w].toUpperCase()}</i>–</span>` };
function row(w, showB) {
  const meta = showB ? `${w.b} · ${w.r}` : COL[w.c];
  const pr = PR[w.id], e = pr?.botella != null ? null : estPrice(w);
  const price = [pr?.copa != null ? 'copa ' + eur(pr.copa) : '', pr?.botella != null ? eur(pr.botella) : e ? '≈ ' + eur(e) : ''].filter(Boolean).join(' · ');
  return `<button class="row" data-id="${esc(w.id)}">${pic(w, '', true)}<span class="tx"><span class="nm">${esc(w.n)}</span><span class="mt">${esc(meta)}${w.u ? ' · añadido' : ''}</span>${price ? `<span class="mp">${esc(price)}</span>` : ''}</span><span class="scs">${pill(w.id, 'hernan') + pill(w.id, 'baron')}</span></button>`;
}
// La lista se pinta por tandas: primero lo que cabe en pantalla (al momento) y el resto en trocitos, dejando sitio a los toques.
// Si lo que hay que pintar es igual que lo que ya se ve, no se toca nada.
let listH = null, listJob = 0;
function putList(parts, wrap) {
  clearTimeout(listJob); const busy = listJob; listJob = 0;
  const L = $('#list'), top = st.fast || scrollY < 400; // al cambiar de pestaña no se mira scrollY: obligaría a recolocar la lista vieja entera
  if (!top || (!busy && listH !== null && !st.fast)) {
    const h = parts.map(f => f()).join(''); if (h === listH && !busy) return;
    if (!top) { listH = h; L.innerHTML = wrap ? `<div class="gcard">${h}</div>` : h; return }
  }
  let i = 0; listH = '';
  const take = n => { let h = '', c = 0; while (i < parts.length && c < n) { const x = parts[i++](); h += x; c += x.split('class="row"').length - 1 || 1 } listH += h; return h };
  L.innerHTML = wrap ? `<div class="gcard">${take(14)}</div>` : take(14);
  const box = wrap ? L.firstElementChild : L;
  const more = () => { listJob = 0; if (i >= parts.length) return; box.insertAdjacentHTML('beforeend', take(40)); if (i < parts.length) listJob = setTimeout(more, 8) };
  if (i < parts.length) listJob = setTimeout(more, 60);
}
const listMsg = h => { clearTimeout(listJob); listJob = 0; listH = null; $('#list').innerHTML = h };
function renderList() {
  azL = null; renderList0(); azShow();
}
function renderList0() {
  if (!base.length) return;
  const ws = filtered();
  const nH = ws.filter(w => rt(w.id, 'hernan')).length, nB = ws.filter(w => rt(w.id, 'baron')).length;
  $('#sum').innerHTML = `<b>${ws.length}</b> vinos · <span class="h">Hernán ${nH}</span> · <span class="b">Baron ${nB}</span> puntuados`;
  if (!ws.length) { listMsg(st.tab === 'probados' && !st.q && st.sub === 'all' && st.filt === 'all' ? `<p class="empty">Aún no has puntuado ningún vino. Cuando pongas nota a uno, aparecerá aquí.</p>` : `<p class="empty">Nada por aquí. Prueba otra búsqueda o añade el vino con el botón de abajo.</p>`); return }
  const sort = st.tab === 'probados' && st.sort === 'bodega' ? 'recent' : st.sort;
  let parts, wrap = false;
  if (sort === 'bodega') {
    const byB = list => { const g = new Map(); list.forEach(w => { if (!g.has(w.b)) g.set(w.b, []); g.get(w.b).push(w) }); return g };
    const bodegas = list => { const g = byB(list); return [...g.keys()].sort((a, b) => a.localeCompare(b, 'es')).map(b => () => { const l = g.get(b); return `<div class="grp" data-bod="${esc(b)}" role="button" tabindex="0"><h2>${esc(b)}</h2><span>${st.tab === 'rioja' || st.tab === 'ribera' ? '' : esc([...new Set(l.map(w => w.r))].slice(0, 2).join(' y ')) + ' · '}${l.length} ${l.length === 1 ? 'vino' : 'vinos'}</span></div><div class="gcard">` + l.map(w => row(w, false)).join('') + '</div>' }) };
    if ((st.tab === 'blancos' || st.tab === 'rosados') && (st.sub === 'all' || st.sub === 'cyl')) {
      // Blancos: primero por zona (Rías Baixas, Rueda…) y dentro, por bodega
      const z = new Map(); ws.forEach(w => { if (!z.has(w.r)) z.set(w.r, []); z.get(w.r).push(w) });
      const un = st.tab === 'rosados' ? ['rosado', 'rosados'] : ['blanco', 'blancos'];
      parts = [];
      const rk = r => st.tab === 'rosados' && !CYL.has(r) ? 1 : 0; // en rosados, primero Castilla y León
      [...z.keys()].sort((a, b) => rk(a) - rk(b) || z.get(b).length - z.get(a).length || a.localeCompare(b, 'es')).forEach(r => {
        const l = z.get(r);
        parts.push(() => `<section class="zsec"><div class="zh"><h2>${esc(r)}</h2><span>${l.length} ${l.length === 1 ? un[0] : un[1]}</span></div></section>`, ...bodegas(l));
      });
    } else { parts = bodegas(ws); azL = [...new Set(ws.map(w => w.b))].sort((a, b) => a.localeCompare(b, 'es')) }
  } else {
    const key = sort === 'avg' ? w => avg(w.id)
      : sort === 'recent' ? w => Math.max(rt(w.id, 'hernan')?.t || 0, rt(w.id, 'baron')?.t || 0) || null
      : w => rt(w.id, sort)?.s ?? null;
    const s = ws.map(w => [w, key(w)]).sort((a, b) => (b[1] ?? -1) - (a[1] ?? -1) || a[0].n.localeCompare(b[0].n, 'es'));
    parts = s.map(([w]) => () => row(w, true)); wrap = true;
  }
  putList(parts, wrap);
}
$('#list').addEventListener('click', e => { const g = e.target.closest('[data-bod]'); if (g) { openBod(g.dataset.bod); return } const b = e.target.closest('[data-id]'); if (b) openSheet(b.dataset.id) });

