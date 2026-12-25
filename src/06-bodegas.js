/* ---------- bodegas ---------- */
const bodPic = b => BG[bslug(b)] || BG0[bslug(b)] || '';
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const initials = b => b.replace(/^(bodegas?|viñedos?|vinos?)\s+(de\s+)?/i, '').split(/\s+/).filter(x => !/^(de|del|la|las|los|y|el)$/i.test(x)).slice(0, 2).map(x => x[0]).join('').toUpperCase();
function bodegas() {
  const m = new Map();
  all().forEach(w => { if (!m.has(w.b)) m.set(w.b, []); m.get(w.b).push(w) });
  return [...m].map(([b, ws]) => {
    const z = {}; ws.forEach(w => z[w.r] = (z[w.r] || 0) + 1);
    const zone = Object.keys(z).sort((x, y) => z[y] - z[x])[0];
    const sc = who => ws.filter(w => rt(w.id, who)).map(w => rt(w.id, who).s);
    return { b, ws, zone, h: mean(sc('hernan')), nh: sc('hernan').length, bb: mean(sc('baron')), nb: sc('baron').length, rated: ws.filter(w => R[w.id]).length };
  });
}
// La nota de una bodega es la media SOLO de los vinos suyos que se han puntuado
function bodRank(who) {
  return bodegas().map(o => {
    if (who === 'both') {
      const l = o.ws.filter(w => rt(w.id, 'hernan') && rt(w.id, 'baron'));
      return l.length ? { ...o, v: r2(mean(l.map(w => avg(w.id)))), n: l.length, vh: mean(l.map(w => rt(w.id, 'hernan').s)), vb: mean(l.map(w => rt(w.id, 'baron').s)) } : null;
    }
    const l = o.ws.filter(w => rt(w.id, who));
    return l.length ? { ...o, v: r2(mean(l.map(w => rt(w.id, who).s))), n: l.length } : null;
  }).filter(Boolean).sort((a, b) => b.v - a.v || b.n - a.n || a.b.localeCompare(b.b, 'es'));
}
const bodThumb = (b, cls = '') => { const u = bodPic(b); return u ? `<span class="bth ${cls}"><img src="${esc(u)}" alt="" loading="lazy" decoding="async"></span>` : `<span class="bth mono ${cls}">${esc(initials(b) || b[0] || '·')}</span>` };
const mapQ = o => `${/^bodega/i.test(o.b) ? o.b : 'Bodega ' + o.b}, ${o.zone}, España`;
const mapsUrl = (o, dir) => dir ? 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(mapQ(o)) : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(mapQ(o));

const bst = { q: '', f: 'all' };
let blH = '', blJob = 0;
function renderBods() {
  if (!base.length) return;
  let l = bodegas();
  const q = norm(bst.q).trim();
  if (q) { const p = q.split(/\s+/); l = l.filter(o => { const s = norm(o.b + ' ' + o.zone + ' ' + o.ws.map(w => w.n).join(' ')); return p.every(x => s.includes(x)) }) }
  if (bst.f === 'rated') l = l.filter(o => o.rated);
  if (bst.f.startsWith('z:')) l = l.filter(o => o.zone === bst.f.slice(2));
  l.sort((a, b) => a.b.localeCompare(b.b, 'es')); azL = l.map(o => o.b); azShow();
  const zc = {}; bodegas().forEach(o => zc[o.zone] = (zc[o.zone] || 0) + 1);
  const opts = [['all', 'Todas'], ['rated', 'Probadas']].concat(Object.keys(zc).sort((a, b) => zc[b] - zc[a]).slice(0, 6).map(z => ['z:' + z, z]));
  $('#bchips').innerHTML = opts.map(([v, t]) => `<button data-bf="${esc(v)}" aria-pressed="${v === bst.f}">${esc(t)}</button>`).join('');
  $('#bsum').innerHTML = `<b>${l.length}</b> ${l.length === 1 ? 'bodega' : 'bodegas'}`;
  const sc = (v, n, k) => v == null ? `<span class="sc x"><i>${k.toUpperCase()}</i>–</span>` : `<span class="sc ${k}"><i>${k.toUpperCase()}</i>${num(r2(v))}</span>`;
  const cards = l.map(o => { const u = bodPic(o.b); return `<button class="bcard${u ? ' has' : ''}" data-bod="${esc(o.b)}"${u ? ` style="--bimg:url('${esc(u)}')"` : ''}>${u ? '' : bodThumb(o.b, 'md')}<span class="btx"><span class="bnm">${esc(o.b)}</span><span class="bmt">${esc(o.zone)} · ${o.ws.length} ${o.ws.length === 1 ? 'vino' : 'vinos'}${o.rated ? ` · ${o.rated} ${o.rated === 1 ? 'probado' : 'probados'}` : ''}</span></span><span class="scs">${o.h == null && o.bb == null ? '<span class="sc0">Por catar</span>' : sc(o.h, o.nh, 'h') + sc(o.bb, o.nb, 'b')}</span></button>` }), B = $('#blist'), all1 = cards.join('');
  if (all1 && all1 === blH && !blJob) return; // nada nuevo que pintar
  clearTimeout(blJob); blJob = 0; blH = all1;
  if (!l.length) { B.innerHTML = `<p class="empty">No hay bodegas con ese filtro.</p>`; return }
  if (!st.fast && scrollY > 400) { B.innerHTML = all1; return }
  B.innerHTML = cards.slice(0, 8).join(''); let n = 8;
  const more = () => { blJob = 0; if (n >= cards.length) return; B.insertAdjacentHTML('beforeend', cards.slice(n, n + 24).join('')); n += 24; blJob = setTimeout(more, 16) };
  blJob = setTimeout(more, 60);
}
$('#bchips').addEventListener('click', e => { const b = e.target.closest('[data-bf]'); if (b) { bst.f = b.dataset.bf; renderBods() } });
let bqt; $('#bq').addEventListener('input', e => { clearTimeout(bqt); bqt = setTimeout(() => { bst.q = e.target.value; renderBods() }, 120) });
$('#blist').addEventListener('click', e => { const b = e.target.closest('[data-bod]'); if (b) openBod(b.dataset.bod) });

let bodOpen = null;
function openBod(b) {
  const o = bodegas().find(x => x.b === b); if (!o) return;
  bodOpen = b;
  const u = bodPic(b), X = `<button class="x" data-close aria-label="Cerrar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg></button>`;
  const ws = o.ws.slice().sort((x, y) => (avg(y.id) ?? -1) - (avg(x.id) ?? -1) || x.n.localeCompare(y.n, 'es'));
  const pos = who => { const i = bodRank(who).findIndex(x => x.b === b); return i < 0 ? null : i + 1 };
  const card = (k, who, v, n) => `<div class="bst ${k}"><small>${P[who]}</small><strong>${v == null ? '–' : num(r2(v))}</strong><span>${n ? `${n} ${n === 1 ? 'vino' : 'vinos'}${pos(who) ? ' · nº ' + pos(who) : ''}` : 'Sin probar'}</span></div>`;
  $('#bodIn').innerHTML =
    `<div class="bhero${u ? ' has' : ''}"${u ? ` style="--bimg:url('${esc(u)}')"` : ''}>${X}
      ${u ? '' : `<span class="bmono big">${esc(initials(b) || b[0])}</span>`}
      <div class="bht"><span class="eyebrow">Bodega · ${esc(o.zone)}</span><h2>${esc(b)}</h2><p>${o.ws.length} ${o.ws.length === 1 ? 'vino' : 'vinos'} en la lista</p></div>
    </div>
    <div class="bsts">${card('h', 'hernan', o.h, o.nh)}${card('b', 'baron', o.bb, o.nb)}</div>
    <div class="pendw" id="bpend"></div>
    <p class="bnote">La nota de la bodega es la media solo de los vinos suyos que habéis puntuado.</p>
    <div class="box n bmap"><label>Dónde está</label>
      <a class="mapw" href="${esc(mapsUrl(o))}" target="_blank" rel="noopener" aria-label="Abrir ${esc(b)} en Google Maps">
        <iframe title="Mapa de ${esc(b)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" tabindex="-1" src="https://www.google.com/maps?q=${encodeURIComponent(mapQ(o))}&output=embed&hl=es&z=13"></iframe>
        <span class="mapcta">Ampliar mapa</span>
      </a>
      <div class="acts"><a class="btn" href="${esc(mapsUrl(o))}" target="_blank" rel="noopener">Ver en Google Maps</a><a class="ghost" href="${esc(mapsUrl(o, 1))}" target="_blank" rel="noopener">Cómo llegar</a></div>
    </div>
    <div class="box n bodinfo" id="bodinfo"></div>
    <div class="box n"><label>Sus vinos</label><div class="bws">${ws.map(w => row(w, false)).join('')}</div></div>`;
  renderBodPend(); renderBodInfo(); if (!UB) loadUbic().then(renderBodInfo, () => { });
  if (!$('#bod').open) $('#bod').showModal();
  $('#bodIn').scrollTop = 0; $('#bod').scrollTop = 0;
}
$('#bod').addEventListener('close', () => { bodOpen = null });
$('#bod').addEventListener('click', e => {
  if (e.target.closest('#bwant')) { penSet('b', bodOpen, !myPen('b', bodOpen)); return }
  const gb = e.target.closest('[data-rget]'); if (gb) { const o = bodegas().find(x => x.b === bodOpen); if (o) { const k = bodOpen + '|' + o.zone; if (BIB[k] !== 'busy') biFetch({ k, b: bodOpen, r: o.zone, ws: o.ws.filter(w => w.r === o.zone), town: UB?.b[k] || '' }) } return }
  const r = e.target.closest('.row[data-id]'); if (!r) return;
  const id = r.dataset.id; $('#bod').close(); openSheet(id);
});

