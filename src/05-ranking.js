/* ---------- ranking ---------- */
function renderRank() {
  const ws = all(), rated = ws.filter(w => R[w.id]);
  if (!rated.length) { $('#rank').innerHTML = `<p class="empty">Todavía no hay notas. Abre cualquier vino y ponle nota: aquí saldrán vuestros favoritos.</p>`; return }
  const seg = `<div class="rkseg rkt" role="tablist">${[['vinos', 'Vinos'], ['bodegas', 'Bodegas'], ['calidad', 'Calidad-precio']].map(([k, t]) => `<button role="tab" data-rkt="${k}" aria-selected="${st.rkt === k}">${t}</button>`).join('')}</div>` +
    `<div class="rkseg" role="tablist">${[['both', 'Conjunto'], ['hernan', 'Hernán'], ['baron', 'Baron']].map(([k, t]) => `<button role="tab" data-rk="${k}" aria-selected="${st.rk === k}" class="${k === 'both' ? '' : K[k]}">${t}</button>`).join('')}</div>`;
  if (st.rkt === 'calidad') { $('#rank').innerHTML = seg + renderValue(); return }
  if (st.rkt === 'bodegas') {
    const bl = bodRank(st.rk);
    $('#rank').innerHTML = seg +
      `<p class="rkhelp">${st.rk === 'both' ? 'Media de cada bodega con los vinos suyos que habéis probado los dos.' : `Media de cada bodega con los vinos suyos que ha puntuado ${P[st.rk]}.`} Solo cuentan los vinos puntuados.</p>` +
      (bl.length ? bl.map((o, i) => `<button class="rk rkb${i < 3 ? ' top' + (i + 1) : ''}" data-bod="${esc(o.b)}"><span class="n">${i + 1}</span>${bodThumb(o.b)}<span><span class="nm">${esc(o.b)}</span><span class="mt">${o.n} ${o.n === 1 ? 'vino' : 'vinos'}${st.rk === 'both' ? ` · <b class="h">${num(r2(o.vh))}</b> · <b class="b">${num(r2(o.vb))}</b>` : ' · ' + esc(o.zone)}</span></span><span class="sv ${st.rk === 'both' ? '' : K[st.rk]}">${num(o.v)}</span></button>`).join('')
        : `<p class="empty">${st.rk === 'both' ? 'Aún no hay bodegas con vinos probados por los dos.' : P[st.rk] + ' aún no ha puntuado ningún vino.'}</p>`);
    return;
  }
  const stat = w => { const l = ws.filter(x => rt(x.id, w)), s = l.map(x => rt(x.id, w).s); const top = l.slice().sort((a, b) => rt(b.id, w).s - rt(a.id, w).s)[0]; return { n: l.length, a: s.length ? s.reduce((x, y) => x + y, 0) / s.length : null, top } };
  const H = stat('hernan'), B = stat('baron');
  const both = ws.filter(w => rt(w.id, 'hernan') && rt(w.id, 'baron'));
  const diff = both.map(w => [w, Math.abs(rt(w.id, 'hernan').s - rt(w.id, 'baron').s)]);
  const agree = diff.length ? Math.round(100 * diff.filter(d => d[1] <= 1).length / diff.length) : null;
  const list = st.rk === 'both'
    ? both.map(w => [w, r2(avg(w.id))]).sort((a, b) => b[1] - a[1] || a[0].n.localeCompare(b[0].n, 'es'))
    : ws.filter(w => rt(w.id, st.rk)).map(w => [w, rt(w.id, st.rk).s]).sort((a, b) => b[1] - a[1] || a[0].n.localeCompare(b[0].n, 'es'));
  const dis = diff.filter(d => d[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const card = (k, name, x) => `<div class="stat ${k}"><small>${name} · ${x.n} ${x.n === 1 ? 'vino' : 'vinos'}</small><strong>${num(x.a)}</strong><span>${x.top ? 'Favorito: ' + esc(x.top.n) : 'Sin notas aún'}</span></div>`;
  const bars = id => `<div class="bars">${['hernan', 'baron'].map(w => rt(id, w) ? `<div class="${K[w]}" style="width:${rt(id, w).s * 10}%"></div>` : '').join('')}</div>`;
  const zones = {}; rated.forEach(w => { const z = w.c === 'B' && w.r !== 'Rioja' ? 'Blancos (' + w.r + ')' : w.r + (w.c === 'B' ? ' blanco' : ''); (zones[z] = zones[z] || []).push(w) });
  const zavg = (l, w) => { const s = l.map(x => rt(x.id, w)?.s).filter(x => x != null); return s.length ? `${num(s.reduce((a, b) => a + b, 0) / s.length)} <small>(${s.length})</small>` : '<small>–</small>' };
  $('#rank').innerHTML = seg +
    `<p class="rkhelp">${st.rk === 'both' ? 'Media de los dos, solo con los vinos que habéis probado ambos.' : `Los vinos que ha puntuado ${P[st.rk]}, de mejor a peor.`}</p>` +
    (list.length ? list.map(([w, v], i) => `<button class="rk${i < 3 ? ' top' + (i + 1) : ''}" data-id="${esc(w.id)}"><span class="n">${i + 1}</span>${pic(w, 'xs')}<span><span class="nm">${esc(w.n)}</span><span class="mt">${esc(w.b)}${st.rk === 'both' ? ` · <b class="h">${num(rt(w.id, 'hernan').s)}</b> · <b class="b">${num(rt(w.id, 'baron').s)}</b>` : ' · ' + esc(w.r)}</span></span><span class="sv ${st.rk === 'both' ? '' : K[st.rk]}">${num(v)}</span></button>`).join('')
      : `<p class="empty">${st.rk === 'both' ? 'Aún no hay vinos que hayáis probado los dos.' : P[st.rk] + ' aún no ha puntuado ningún vino.'}</p>`) +
    `<h3>Resumen</h3>`+`<div class="stats">${card('h', 'Hernán', H)}${card('b', 'Baron', B)}<div class="stat"><small>Probados por los dos</small><strong>${both.length}</strong><span>${agree == null ? 'Aún ninguno en común' : `Coincidís (±1 punto) en el ${agree}%`}</span></div></div>` +
    (dis.length ? `<h3>Donde no estáis de acuerdo</h3>` + dis.map(([w, d]) => `<button class="rk" data-id="${esc(w.id)}"><span class="n">${num(d)}</span>${pic(w, 'xs')}<span><span class="nm">${esc(w.n)}</span><span class="mt">${esc(w.b)} · ${num(d)} ${d === 1 ? 'punto' : 'puntos'} de diferencia</span></span><span class="pl">${pill(w.id, 'hernan')}${pill(w.id, 'baron')}</span></button>`).join('') : '') +
    `<h3>Media por zona</h3><div class="zone hd"><span>Zona</span><span>Hernán</span><span>Baron</span></div>` +
    Object.keys(zones).sort((a, b) => zones[b].length - zones[a].length).map(z => `<div class="zone"><span>${esc(z)}</span><span class="h">${zavg(zones[z], 'hernan')}</span><span class="b">${zavg(zones[z], 'baron')}</span></div>`).join('') + rkPie();
}
$('#rank').addEventListener('click', e => {
  if (e.target.closest('[data-rkw]')) { rankSend(true); return }
  const k = e.target.closest('[data-rkt]'); if (k) { st.rkt = k.dataset.rkt; store.set('vino.rkt', st.rkt); renderRank(); return }
  const t = e.target.closest('[data-rk]'); if (t) { st.rk = t.dataset.rk; renderRank(); return }
  const d = e.target.closest('[data-bod]'); if (d) { openBod(d.dataset.bod); return }
  const b = e.target.closest('[data-id]'); if (b) openSheet(b.dataset.id);
});

/* ---- el ranking para el widget del iPhone: se deja en el sumiller cuando cambia ---- */
let rkT = 0;
const rkTop = who => all().filter(w => who ? rt(w.id, who) : rt(w.id, 'hernan') && rt(w.id, 'baron')).map(w => ({ id: w.id, n: w.n, b: w.b, v: who ? rt(w.id, who).s : r2(avg(w.id)) }))
  .sort((a, b) => b.v - a.v || a.n.localeCompare(b.n, 'es')).slice(0, 10);
function rankSync() { clearTimeout(rkT); rkT = setTimeout(() => rankSend(), 3000) }
let rkSt = ''; // cómo fue el último envío; se ve al final de Ranking
const rkPie = () => `<p class="rkhelp" id="rkw"><span>${esc(rkSt || (store.get('vino.rkw') ? 'Widget del iPhone: ranking enviado.' : 'Widget del iPhone: aún sin enviar.'))}</span> <button type="button" class="ghost sm" data-rkw>Enviar ahora</button></p>`;
function rkDi(t) { rkSt = 'Widget del iPhone: ' + t; const e = $('#rkw span'); if (e) e.textContent = rkSt }
async function rankSend(ya) {
  if (!base.length) return rankSync(); // el catálogo aún se está bajando
  if (!CFG.chatUrl) return;
  if (!auth?.currentUser) return ya && rkDi('entra con tu cuenta para enviarlo.');
  if (!Object.keys(R).length) return ya && rkDi('aún no han llegado las notas. Prueba en unos segundos.');
  const d = { juntos: rkTop(), hernan: rkTop('hernan'), baron: rkTop('baron') }, k = JSON.stringify(d); if (!ya && store.get('vino.rkw') === k) return;
  if (ya) rkDi('enviando…');
  try {
    const r = await fetch(CFG.chatUrl.replace(/\/+$/, '') + '/ranking', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: await auth.currentUser.getIdToken(), ...d }) });
    const x = await r.json().catch(() => ({}));
    if (r.ok && x.kv) { store.set('vino.rkw', k); rkDi('ranking enviado a las ' + hora(Date.now()) + '. En el widget, toca la flecha redonda.') }
    else rkDi(r.ok && x.kv === false ? 'falta conectar el almacén «AVISOS» en Cloudflare.' : r.status === 400 ? 'falta pegar el sumiller nuevo en Cloudflare.' : r.status === 403 ? 'el sumiller no ha aceptado tu sesión. Sal de tu cuenta y vuelve a entrar.' : 'el sumiller ha fallado (' + r.status + ').');
  } catch (e) { console.warn('ranking', e); rkDi('no se ha podido enviar. Mira si tienes conexión.') }
}
addEventListener('visibilitychange', () => { if (!document.hidden && dbState === 'on') rankSync() }); // al volver a la app, si quedó algo sin enviar

/* ---------- calidad-precio ----------
   Cuánto mejor (o peor) es la nota de lo que «tocaría» por lo que cuesta la botella.
   Lo que toca por precio sale de vuestras propias notas: una curva nota ~ log(precio) ajustada a lo que habéis puntuado
   (con una curva de partida razonable, para que con pocos vinos no haga cosas raras). */
const PCM = new Map(); let PCK = null, PCF = null;
function predC(w, who) { // predict() con caché (se borra cuando cambian las notas o los perfiles)
  if (PCK !== R || PCF !== PF) { PCM.clear(); PCK = R; PCF = PF }
  const k = w.id + '|' + who; if (!PCM.has(k)) PCM.set(k, predict(w, who)); return PCM.get(k);
}
const scoreFor = (w, who) => who === 'both' ? (R[w.id] ? avg(w.id) : null) : rt(w.id, who)?.s ?? null;
function valueModel(who) {
  const l = all().map(w => [w, scoreFor(w, who), priceOf(w)]).filter(([, s, p]) => s != null && p > 0);
  const n = l.length, xs = l.map(([, , p]) => Math.log(p)), ys = l.map(([, s]) => s);
  const mx = n ? xs.reduce((a, b) => a + b, 0) / n : Math.log(15), my = n ? ys.reduce((a, b) => a + b, 0) / n : 7;
  let sxx = 0, sxy = 0; for (let i = 0; i < n; i++) { sxx += (xs[i] - mx) ** 2; sxy += (xs[i] - mx) * (ys[i] - my) }
  const bd = n >= 6 && sxx > .5 ? Math.max(.2, Math.min(2.2, sxy / sxx)) : .9;
  const b = (bd * n + .9 * 8) / (n + 8);                // de partida: cada vez que el precio se duplica, unos 0,6 puntos más
  const a = n ? my - b * mx : 6 - .9 * Math.log(10);
  return { l, exp: p => Math.max(0, Math.min(10, a + b * Math.log(p))), n };
}
const sgn = v => { const r = Math.round(v * 10) / 10; return r === 0 ? '±0' : (r > 0 ? '+' : '−') + num(Math.abs(r)) };
function renderValue() {
  const who = st.rk, m = valueModel(who), nm = who === 'both' ? 'vuestra media' : 'la nota de ' + P[who];
  if (!m.l.length) return `<p class="empty">${who === 'both' ? 'Aún no hay vinos puntuados' : P[who] + ' aún no ha puntuado ningún vino'}. En cuanto haya notas, aquí saldrán las mejores compras.</p>`;
  const l = m.l.map(([w, s, p]) => ({ w, s, p, pi: priceInfo(w), d: s - m.exp(p) })).sort((a, b) => b.d - a.d || a.p - b.p);
  const tag = d => d >= 1.5 ? 'Una ganga' : d >= .7 ? 'Muy buena compra' : d >= .2 ? 'Buena compra' : d > -.2 ? 'Lo que vale' : d > -.8 ? 'Algo caro' : 'Caro para lo que es';
  const item = (o, i) => `<button class="rk vq${i < 3 && o.d > 0 ? ' top' + (i + 1) : ''}" data-id="${esc(o.w.id)}"><span class="n">${i + 1}</span>${pic(o.w, 'xs')}<span><span class="nm">${esc(o.w.n)}</span><span class="mt">${esc(o.w.b)} · <b class="eu">${esc(ptxt(o.pi))}</b> · nota ${num(Math.round(o.s * 10) / 10)}</span><span class="vtag ${o.d >= .2 ? 'up' : o.d <= -.2 ? 'dn' : ''}">${tag(o.d)}</span></span><span class="sv vd ${o.d >= 0 ? 'up' : 'dn'}">${sgn(o.d)}</span></button>`;
  const good = l.filter(o => o.d > -.2), bad = l.filter(o => o.d <= -.2).reverse().slice(0, 5);
  // gangas por probar: los que aún no ha probado, con la nota prevista
  const whos = who === 'both' ? ['hernan', 'baron'] : [who];
  const cand = all().filter(w => whos.every(k => !rt(w.id, k)) && priceOf(w) > 0).map(w => {
    const ps = whos.map(k => predC(w, k)); if (ps.some(x => !x)) return null;
    const v = ps.reduce((a, x) => a + x.v, 0) / ps.length, p = priceOf(w);
    return { w, v, p, pi: priceInfo(w), d: v - m.exp(p), c: ps.every(x => x.conf !== 'baja') };
  }).filter(o => o && o.c && o.d > .3).sort((a, b) => b.d - a.d);
  const gp = [], sb = new Set(); for (const o of cand) { const k = norm(o.w.b); if (sb.has(k)) continue; sb.add(k); gp.push(o); if (gp.length === 6) break }
  return `<p class="rkhelp">Compara ${nm} con lo que «tocaría» por el precio de la botella, según vuestras propias notas${m.n < 6 ? ' (con pocos vinos aún, es orientativo)' : ''}. <b>+1</b> = un punto mejor de lo que cuesta. Si no habéis puesto precio, se usa el orientativo de tienda (≈).</p>
    <h3 class="vh">Las mejores compras</h3>${good.length ? good.slice(0, 25).map(item).join('') : '<p class="empty">Ninguno sale bien de precio todavía.</p>'}
    ${gp.length ? `<h3 class="vh">Gangas por probar</h3><p class="rkhelp">Aún sin probar${who === 'both' ? ' por ninguno de los dos' : ''}: la nota que ${who === 'both' ? 'os' : who === me ? 'te' : 'le'} pondría${who === 'both' ? 'is' : ''} según ${who === 'both' ? 'vuestros' : who === me ? 'tus' : 'sus'} gustos, frente a su precio.</p>` + gp.map((o, i) => `<button class="rk vq" data-id="${esc(o.w.id)}"><span class="n">${i + 1}</span>${pic(o.w, 'xs')}<span><span class="nm">${esc(o.w.n)}</span><span class="mt">${esc(o.w.b)} · <b class="eu">${esc(ptxt(o.pi))}</b> · nota prevista ≈ ${pTxt(o.v)}</span><span class="vtag up">Por probar</span></span><span class="sv vd up">${sgn(o.d)}</span></button>`).join('') : ''}
    ${bad.length ? `<h3 class="vh">Los que menos valen lo que cuestan</h3>` + bad.map(item).join('') : ''}`;
}

