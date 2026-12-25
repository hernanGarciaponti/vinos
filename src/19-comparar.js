/* ---------- comparar dos vinos ----------
   Lado a lado: vuestras notas (o la prevista), precio y calidad-precio, sabor, toques, crianza y lo que tenéis en casa. */
const cx = { a: null, b: null, q: ['', ''] };
const XIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>';
function openCmp(a, b) {
  if (a !== undefined) cx.a = a; if (b !== undefined) cx.b = b; cx.q = ['', '']; cxSug = {};
  const d = $('#cmp'); if (!d.open) { const l = $('#list'); l.style.setProperty('--lh', l.offsetHeight + 'px'); document.documentElement.classList.add('cmpon'); d.showModal() } renderCmp(); $('#cmpIn').scrollTop = 0;
}
const scoreOf = (w, k) => { const r = rt(w.id, k); if (r) return { v: r.s, real: true }; const p = predC(w, k); return p ? { v: p.v, real: false } : null };
// Resultados de una casilla. Se pintan aparte para que, al escribir, la casilla y el teclado no se toquen
let cxIx = null, cxSug = {};
function cxRes(i) {
  const ws = all(), o = i ? cx.a : cx.b, q = norm(cx.q[i]).trim();
  if (cxIx?.n !== ws.length) cxIx = { n: ws.length, t: new Map(ws.map(w => [w.id, norm(w.n + ' ' + w.b)])) };
  let l = [], sug = false;
  if (q.length > 1) { const k = q.split(/\s+/); for (const w of ws) { if (w.id === o) continue; const t = cxIx.t.get(w.id) ?? norm(w.n + ' ' + w.b); if (k.every(y => t.includes(y))) { l.push(w); if (l.length === 6) break } } if (!l.length) return '<small class="pvw">No está en la lista</small>' }
  else if (!q && o && byId(o)) {
    if (cxSug.o !== o) { const w = byId(o), pw = profOf(w); cxSug = { o, l: ws.map(x => taste(w, x, pw)).filter(Boolean).sort((x, y) => y.score - x.score).slice(0, 3).map(t => t.x) } }
    l = cxSug.l; sug = true;
  }
  return l.length ? `<div class="cxhits">${sug ? '<small>Parecidos:</small>' : ''}${l.map(x => `<button data-cxset="${i}" data-w="${esc(x.id)}"><b>${esc(x.n)}</b><small>${esc(x.b)}</small></button>`).join('')}</div>` : '';
}
function cmpHtml(inl) {
  const A = cx.a && byId(cx.a), B = cx.b && byId(cx.b), W = [A, B];
  const slot = (w, i, crown) => {
    if (w) { const pi = priceInfo(w); return `<div class="cxh on ${i ? 'b' : 'a'}${crown ? ' crown' : ''}"><span class="cxk">${i ? 'B' : 'A'}</span>${crown ? '<span class="cxcr" aria-label="Os pega más">👑</span>' : ''}<span class="cxph">${pic(w)}</span><span class="cxz">${esc(w.r)}</span><span class="nm">${esc(w.n)}</span><span class="mt">${esc(w.b)}</span>${pi ? `<span class="chp eur">${esc(ptxt(pi))}</span>` : ''}<button class="cxchg" data-cxclr="${i}">Cambiar</button></div>` }
    return `<div class="cxh empty"><span class="cxn">${i ? 'Vino B' : 'Vino A'}</span><input type="search" class="cxq" data-cxq="${i}" placeholder="Nombre o bodega" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" value="${esc(cx.q[i])}"><button class="ghost sm" data-cxscan="${i}">${IC.cam} Foto</button><div data-cxr="${i}">${cxRes(i)}</div></div>`;
  };
  const head = inl ? '' : `<div class="shh"><div><h2>Comparar</h2><p>Dos vinos, frente a frente</p></div><button type="button" class="x" data-close aria-label="Cerrar">${XIC}</button></div>`;
  const better = (x, y, eps = .15) => x == null || y == null ? -1 : x > y + eps ? 0 : y > x + eps ? 1 : -1;
  const S = {}, both = [null, null];
  if (A && B) {
    for (const k of ['hernan', 'baron']) S[k] = W.map(w => scoreOf(w, k));
    W.forEach((w, i) => { const l = ['hernan', 'baron'].map(k => S[k][i]?.v).filter(v => v != null); both[i] = l.length ? l.reduce((a, b) => a + b, 0) / l.length : null });
  }
  const bw = A && B ? better(both[0], both[1]) : -1;
  const body0 = `<div class="cxg">${slot(A, 0, bw === 0)}<span class="cxvs" aria-hidden="true"><i>VS</i></span>${slot(B, 1, bw === 1)}</div>`;
  if (!(A && B)) return head + body0 + `<div class="cxhelp"><span aria-hidden="true">⚖️</span><p>${A || B ? 'Elige el otro vino: escribe su nombre o hazle una foto a la etiqueta.' : 'Elige dos vinos (escribiendo o con foto) y te digo cuál os pega más, cuál sale mejor de precio y en qué se diferencian. Ideal para la tienda.'}</p></div>`;
  const fmt = s => s ? `${s.real ? '' : '≈ '}${pTxt(s.v)}` : '–';
  const nm = i => `<b>${esc(W[i].n)}</b>`;
  // duelo: dos barras que salen del centro; la que gana, con color
  const duel = (lab, va, vb, wa, wb, win, sub) => `<div class="dl${win < 0 ? ' tie' : ''}"><div class="dlh"><span class="${win === 0 ? 'w' : ''}">${va}</span><b>${lab}${sub ? `<small>${sub}</small>` : ''}</b><span class="${win === 1 ? 'w' : ''}">${vb}</span></div><div class="dlb"><span class="l"><i class="a${win === 0 ? ' w' : ''}" style="--w:${Math.round(Math.max(0, Math.min(1, wa)) * 100)}%"></i></span><span class="r"><i class="b${win === 1 ? ' w' : ''}" style="--w:${Math.round(Math.max(0, Math.min(1, wb)) * 100)}%"></i></span></div></div>`;
  let d = '';
  for (const k of ['hernan', 'baron']) d += duel(k === me ? 'Para ti' : 'Para ' + P[k], fmt(S[k][0]), fmt(S[k][1]), (S[k][0]?.v ?? 0) / 10, (S[k][1]?.v ?? 0) / 10, better(S[k][0]?.v, S[k][1]?.v), S[k].some(s => s && !s.real) ? '≈ prevista' : '');
  d += duel('Los dos', both[0] == null ? '–' : pTxt(both[0]), both[1] == null ? '–' : pTxt(both[1]), (both[0] ?? 0) / 10, (both[1] ?? 0) / 10, bw);
  const pr = W.map(priceOf), mx = Math.max(pr[0] || 0, pr[1] || 0) || 1, vm = valueModel('both'), dv = W.map((w, i) => both[i] != null && pr[i] ? both[i] - vm.exp(pr[i]) : null);
  const pw = pr[0] && pr[1] ? (pr[0] < pr[1] * .93 ? 0 : pr[1] < pr[0] * .93 ? 1 : -1) : -1, bv = better(dv[0], dv[1], .2);
  d += duel('Precio', esc(ptxt(priceInfo(A))) || '–', esc(ptxt(priceInfo(B))) || '–', (pr[0] || 0) / mx, (pr[1] || 0) / mx, pw, 'gana el más barato');
  d += duel('Calidad-precio', dv[0] == null ? '–' : sgn(dv[0]), dv[1] == null ? '–' : sgn(dv[1]), dv[0] == null ? 0 : (dv[0] + 3) / 6, dv[1] == null ? 0 : (dv[1] + 3) / 6, bv, 'nota sobre lo que cuesta');
  // sabor: radar con los dos vinos superpuestos
  const pf = W.map(profOf), LB = { cuerpo: 'Cuerpo', tanino: 'Tanino', dulce: 'Dulzor', acidez: 'Acidez' };
  const ax = DIMS.filter(k => k !== 'tanino' || A.c === 'T' || B.c === 'T');
  const C = 110, Rr = 78, pt = (i, v) => { const a = -Math.PI / 2 + i * 2 * Math.PI / ax.length; return [C + Math.cos(a) * Rr * v, C + Math.sin(a) * Rr * v] };
  const poly = (p, cl) => `<polygon class="${cl}" points="${ax.map((k, i) => pt(i, Math.max(.06, (p[k] ?? 0) / 100)).map(n => n.toFixed(1)).join(',')).join(' ')}"/>`;
  const radar = `<svg class="cxrad" viewBox="0 0 220 220" role="img" aria-label="Sabor de los dos vinos">${[.25, .5, .75, 1].map(f => `<polygon class="g" points="${ax.map((k, i) => pt(i, f).map(n => n.toFixed(1)).join(',')).join(' ')}"/>`).join('')}${ax.map((k, i) => { const [x, y] = pt(i, 1); return `<line class="g" x1="${C}" y1="${C}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/>` }).join('')}${poly(pf[0], 'a')}${poly(pf[1], 'b')}${ax.map((k, i) => { const [x, y] = pt(i, 1.2); return `<text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="middle">${LB[k]}</text>` }).join('')}</svg>`;
  const dtxt = ax.map(k => { const a = pf[0][k] ?? 0, b = pf[1][k] ?? 0, df = b - a; return Math.abs(df) < 10 ? null : `<li><b>${LB[k]}</b>: más en ${nm(df > 0 ? 1 : 0)}</li>` }).filter(Boolean).join('');
  const fa = pf.map(p => (p.notas || []).slice(0, 6)), sh = new Set(fa[0].filter(n => fa[1].some(m => norm(m) === norm(n))).map(norm));
  const tq = l => l.map(n => `<span class="tq ${famOf(n)}${sh.has(norm(n)) ? ' same' : ''}">${esc(n)}</span>`).join('') || '<small>–</small>';
  const lv = W.map(w => { const l = lvlName(w); return l === 'otro' ? '–' : l[0].toUpperCase() + l.slice(1) }), uv = W.map(w => { const u = feat(w).uva; return u ? u[0].toUpperCase() + u.slice(1) : '–' });
  const tp = taste(A, B, pf[0]), par = tp ? Math.max(0, Math.min(99, Math.round(40 + tp.score * 7.5))) : null;
  const cs = W.map(w => casaN(w.id, null));
  const trow = (lab, a, b) => `<div class="cxr"><span>${a}</span><b>${lab}</b><span>${b}</span></div>`;
  // veredicto
  const v = [], hb = better(S.hernan[0]?.v, S.hernan[1]?.v), bb = better(S.baron[0]?.v, S.baron[1]?.v);
  if (hb >= 0 && bb >= 0 && hb !== bb) v.push(['👥', `No coincidís: a ${me === 'hernan' ? 'ti te' : 'Hernán le'} va más ${nm(hb)} y a ${me === 'baron' ? 'ti' : 'Baron'}, ${nm(bb)}.`]);
  if (bv >= 0) v.push(['💶', bv === bw ? 'Y además es mejor compra por lo que cuesta.' : `Mejor compra por lo que cuesta: ${nm(bv)}.`]);
  const dc = (pf[1].cuerpo ?? 0) - (pf[0].cuerpo ?? 0); if (Math.abs(dc) >= 12) v.push(['🍷', `${nm(dc > 0 ? 1 : 0)} tiene más cuerpo; ${nm(dc > 0 ? 0 : 1)} es más ligero.`]);
  if (cs[0] || cs[1]) v.push(['🏠', cs[0] && cs[1] ? 'Tenéis los dos en la bodega.' : `${nm(cs[0] ? 0 : 1)} lo tenéis en la bodega.`]);
  const ring = (val, cl) => `<span class="cxring ${cl}" style="--p:${val == null ? 0 : Math.round(val * 10)}"><b>${val == null ? '–' : pTxt(val)}</b></span>`;
  const win = `<div class="cxwin${bw < 0 ? ' tie' : ''}"><div class="cxwt"><small>${bw < 0 ? 'Empate técnico' : 'Os pega más'}</small><strong>${bw < 0 ? 'Os gustarán parecido' : esc(W[bw].n)}</strong>${par != null ? `<span class="cxpar">Se parecen un <b>${par}%</b></span>` : ''}</div>
    <div class="cxrs">${ring(both[0], 'a')}<span class="cxrsv">nota de<br>los dos</span>${ring(both[1], 'b')}</div>
    ${v.length ? `<ul class="cxvl">${v.map(([i, t]) => `<li><span aria-hidden="true">${i}</span><span>${t}</span></li>`).join('')}</ul>` : ''}</div>`;
  return head + body0 + win
    + `<section class="cxs"><h3>Cara a cara</h3>${d}</section>`
    + `<section class="cxs"><h3>Sabor</h3><div class="cxlg"><span><i class="a"></i>${esc(A.n)}</span><span><i class="b"></i>${esc(B.n)}</span></div>${radar}${dtxt ? `<ul class="cxdf">${dtxt}</ul>` : ''}</section>`
    + `<section class="cxs"><h3>Toques</h3><div class="cxt"><div><small class="a">A</small>${tq(fa[0])}</div><div><small class="b">B</small>${tq(fa[1])}</div></div>${sh.size ? '<small class="anaf">Con borde, los toques que comparten.</small>' : ''}</section>`
    + `<section class="cxs cxtab"><h3>Ficha</h3>${trow('Tipo', COL[A.c], COL[B.c]) + trow('Crianza', lv[0], lv[1]) + trow('Uva', esc(uv[0]), esc(uv[1])) + trow('Zona', esc(A.r), esc(B.r)) + trow('Bodega', esc(A.b), esc(B.b))}</section>`
    + `<div class="cxacts"><button class="ghost" data-cxswap="1">⇄ Invertir</button><button class="ghost" data-cxopen="${esc(A.id)}">Ficha A</button><button class="ghost" data-cxopen="${esc(B.id)}">Ficha B</button></div>
      <small class="anaf">≈ = nota prevista según vuestros gustos (aún no lo habéis probado). Sabor: el perfil guardado o, si no hay, el aproximado.</small>`;
}
function renderCmp() {
  const keep = document.activeElement?.dataset?.cxq, pos = keep != null ? document.activeElement.selectionStart : 0;
  if ($('#cmp').open) { $('#cmpIn').innerHTML = cmpHtml(false); $('#cmp').classList.toggle('pick', !(cx.a && cx.b)) }
  if (keep != null) { const i = document.querySelector(`[data-cxq="${keep}"]`); if (i) { i.focus(); i.setSelectionRange(pos, pos) } }
}
function cmpClick(e) {
  const t = e.target.closest('button'); if (!t) return false; const d = t.dataset;
  if (d.cxset != null) { cx[+d.cxset ? 'b' : 'a'] = d.w; cx.q[+d.cxset] = ''; renderCmp(); return true }
  if (d.cxclr != null) { cx[+d.cxclr ? 'b' : 'a'] = null; renderCmp(); setTimeout(() => document.querySelector(`[data-cxq="${d.cxclr}"]`)?.focus(), 30); return true }
  if (d.cxswap) { [cx.a, cx.b] = [cx.b, cx.a]; renderCmp(); return true }
  if (d.cxscan != null) { sc.slot = +d.cxscan; scanOpen('cmp'); return true }
  if (d.cxopen) { if ($('#cmp').open) $('#cmp').close(); openSheet(d.cxopen); return true }
  return false;
}
const cmpInput = e => { const i = e.target.dataset?.cxq; if (i == null) return; cx.q[+i] = e.target.value; const r = e.target.closest('.cxh')?.querySelector('[data-cxr]'), h = cxRes(+i); if (r && r.dataset.h !== h) { r.innerHTML = h; r.dataset.h = h } };
$('#cmp')?.addEventListener('click', e => { if (e.target === e.currentTarget || e.target.closest('[data-close]')) { animClose(e.currentTarget); return } cmpClick(e) });
$('#cmp')?.addEventListener('input', cmpInput);
$('#cmp')?.addEventListener('close', () => document.documentElement.classList.remove('cmpon'));
// al escribir en Comparar, sube la casilla arriba del todo para que los resultados queden por encima del teclado
$('#cmp')?.addEventListener('focusin', e => { if (e.target.dataset?.cxq == null) return; setTimeout(() => { const sh = $('#cmp'), g = e.target.closest('.cxg'); if (sh && g) sh.scrollTo({ top: Math.max(0, g.offsetTop - 8), behavior: 'smooth' }); scrollTo(0, 0) }, 320) });
$('#cmpbtn')?.addEventListener('click', () => openCmp());

