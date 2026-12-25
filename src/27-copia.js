/* ---------- copia de seguridad automática ----------
   Una vez por semana la app deja una copia de vuestros datos en el almacén privado del sumiller (Cloudflare, enlace «AVISOS»),
   que no depende de Firebase. Queda una por mes. Las fotos van aparte, en paquetes, y cada una se sube una sola vez.
   Solo la pueden leer Hernán y Baron con su sesión. Aquí mismo se puede recuperar lo que falte. */
const BKC = { ratings: 'notas', copas: 'apuntes de copas', pasaporte: 'sellos del pasaporte', sitios: 'sitios', prices: 'precios', casa: 'vinos en la bodega', pendientes: 'pendientes', perfiles: 'perfiles de sabor', wines: 'vinos añadidos o quitados a mano', bodinfo: 'fichas de bodega' };
const BKF = { photos: 'fotos de cuando los tomasteis', thumbs: 'fotos de botellas', bodegas: 'fotos de bodegas' };
const BKMAX = 8e6, bk = { busy: false, l: null, msg: '', res: null };
const bkUrl = k => CFG.chatUrl.replace(/\/+$/, '') + '/copia' + (k ? '?' + k : '');
async function bkCall(k, body) {
  let r; try { r = await fetch(bkUrl(k), { method: body == null ? 'GET' : 'POST', headers: { Authorization: 'Bearer ' + await auth.currentUser.getIdToken(), ...(body == null ? {} : { 'content-type': 'text/plain' }) }, body }) }
  catch (e) { throw new Error(navigator.onLine === false ? 'sin conexión.' : 'falta poner al día el sumiller en Cloudflare.') }
  const d = await r.json().catch(() => null);
  if (!r.ok) throw new Error(r.status === 403 ? 'el sumiller no ha aceptado tu sesión. Sal de tu cuenta y vuelve a entrar.' : r.status === 405 || r.status === 400 ? 'falta poner al día el sumiller en Cloudflare.' : `el sumiller ha fallado (${r.status}).`);
  if (d?.kv === false) throw new Error('falta conectar el almacén «AVISOS» en Cloudflare.');
  return d;
}
// Lo que hay en Firebase de verdad (no lo que el móvil tenía guardado). null si no llega a tiempo
const bkLee = (c, desde) => new Promise((ok, no) => {
  let un = null, fin = false; const q = desde ? api.query(api.collection(fs, c), api.where('t', '>', desde)) : api.collection(fs, c);
  const ya = f => x => { if (fin) return; fin = true; clearTimeout(to); f(x); setTimeout(() => un?.()) }, to = setTimeout(() => ya(no)(new Error('Firebase no contesta. Prueba más tarde.')), 45000);
  un = api.onSnapshot(q, { includeMetadataChanges: true }, s => { if (!s.metadata.fromCache) ya(ok)(s.docs.map(d => [d.id, d.data()])) }, ya(no));
});
const bkDatos = () => (bk.l || []).filter(x => x.k.startsWith('datos-')).sort((a, b) => b.k.localeCompare(a.k));
const bkHasta = c => Math.max(0, ...(bk.l || []).filter(x => x.k.startsWith(c + '-')).map(x => +x.k.split('-')[2]));
// Un paquete de fotos por vez. Las de los últimos 3 días esperan, por si a alguien le queda alguna por subir. Devuelve si quedan más
async function bkFotos(c) {
  const d0 = bkHasta(c), lim = Date.now() - 3 * 864e5, l = (await bkLee(c, d0)).filter(([, x]) => typeof x.t === 'number' && x.t > d0 && x.t < lim).sort((a, b) => a[1].t - b[1].t);
  if (!l.length) return false;
  let n = 0, tam = 0; while (n < l.length && (!n || tam < BKMAX || l[n][1].t === l[n - 1][1].t)) tam += JSON.stringify(l[n++][1]).length;
  const p = l.slice(0, n), k = `${c}-${p[0][1].t}-${p[n - 1][1].t}`;
  await bkCall(`k=${k}&n=${n}`, JSON.stringify(p)); bk.l.push({ k, n, at: Date.now() });
  return n < l.length;
}
async function bkHaz(mano) {
  if (bk.busy || !me || !fs || !auth?.currentUser || !CFG.chatUrl) return;
  bk.busy = true; bk.res = null; bkSay('Mirando la última copia…');
  try {
    bk.l = (await bkCall()).l || []; const u = bkDatos()[0];
    if (mano || !u || Date.now() - u.at > 7 * 864e5) {
      bkSay('Copiando vuestros datos…'); const d = {}; let n = 0;
      for (const c of Object.keys(BKC)) { d[c] = await bkLee(c); n += d[c].length }
      if (d.ratings.length || d.copas.length) { // una lista vacía no es una copia: algo ha fallado
        const k = 'datos-' + mesDe(Date.now()); await bkCall(`k=${k}&n=${n}`, JSON.stringify({ v: 1, at: Date.now(), d })); bk.l = bk.l.filter(x => x.k !== k); bk.l.push({ k, n, at: Date.now() });
      }
    }
    for (const c of Object.keys(BKF)) { bkSay(`Copiando ${BKF[c]}…`); while (await bkFotos(c) && mano) bkSay(`Copiando ${BKF[c]} (son muchas)…`) }
    store.set('vino.bk', String(Date.now())); bk.msg = '';
  } catch (e) { console.warn('copia', e); bk.msg = 'No se ha podido hacer: ' + (e?.code === 'permission-denied' ? 'Firebase no deja leer los datos.' : e.message) }
  bk.busy = false; bkRender();
}
const bkSay = t => { bk.msg = t; bkRender() };
function bkRender() {
  const b = $('#bk'); if (!b) return;
  const u = bkDatos()[0], f = Object.keys(BKF).reduce((n, c) => n + (bk.l || []).filter(x => x.k.startsWith(c + '-')).reduce((a, x) => a + (x.n || 0), 0), 0), r = bk.res;
  b.innerHTML = `<p><b>Copia automática</b><small${bk.busy ? ' class="busy"' : ''}>${esc(bk.msg || (u ? `Última: ${day(u.at)} · ${u.n} apuntes${f ? ` y ${f} fotos` : ''}` : bk.l ? 'Aún no hay ninguna.' : 'Se hace sola una vez por semana.'))}</small></p>
    ${bk.busy ? '' : `<div class="bka"><button type="button" class="ghost sm" data-bk="haz">Hacer ahora</button><button type="button" class="ghost sm" data-bk="mira">Recuperar datos</button></div>`}
    ${r ? `<div class="bkr"><label class="lb" for="bkm">Copia de</label><select id="bkm">${bkDatos().map(x => `<option value="${x.k}"${x.k === r.k ? ' selected' : ''}>${esc(may1(mesTx(x.k.slice(6), 1)))} (del ${day(x.at)})</option>`).join('')}</select>
      ${r.f.length ? `<p>Esto está en la copia y ya no lo tienes en la app. Si lo quitaste a propósito, desmárcalo.</p>${r.f.map((x, i) => `<label class="tgl"><input type="checkbox" data-bki="${i}"${x.on ? ' checked' : ''}><span>${x.l.length} · ${esc(BKC[x.c] || BKF[x.c])}</span></label>`).join('')}<div class="acts"><button type="button" class="btn" data-bk="pon">Recuperar lo marcado</button></div>`
      : '<p>No falta nada: todo lo tuyo de la copia sigue en la app.</p>'}<small>Cada uno recupera lo suyo: ${P[other(me)]} tiene que hacerlo desde su móvil.</small></div>` : ''}`;
}
// Compara la copia con lo que hay ahora
async function bkMira(k) {
  if (bk.busy) return; bk.busy = true; bk.res = null; bkSay('Comparando la copia con la app…');
  try {
    bk.l = (await bkCall()).l || []; const l = bkDatos(); if (!l.length) throw new Error('aún no hay ninguna copia.');
    k = l.some(x => x.k === k) ? k : l[0].k; const { d } = await bkCall('k=' + k), f = [];
    const falta = (c, a, hay) => { const ids = new Set(hay.map(x => x[0])), dup = new Set(c === 'copas' ? hay.map(([, x]) => x.who + x.w + x.t) : []); return a.filter(([id, x]) => !ids.has(id) && (!x.who || x.who === me || c === 'perfiles') && !dup.has(x.who + x.w + x.t)) };
    for (const c of Object.keys(BKC)) if (d[c]?.length) { const m = falta(c, d[c], await bkLee(c)); if (m.length) f.push({ c, l: m, on: ['ratings', 'copas', 'pasaporte', 'sitios', 'prices'].includes(c) }) }
    for (const c of Object.keys(BKF)) { const pq = bk.l.filter(x => x.k.startsWith(c + '-')); if (!pq.length) continue;
      const hay = await bkLee(c), m = new Map(); for (const x of pq) { bkSay(`Comparando ${BKF[c]}…`); for (const [id, y] of falta(c, await bkCall('k=' + x.k), hay)) m.set(id, y) } if (m.size) f.push({ c, l: [...m], on: c === 'photos' }) }
    bk.res = { k, f }; bk.msg = '';
  } catch (e) { console.warn('copia', e); bk.msg = 'No se ha podido mirar: ' + e.message }
  bk.busy = false; bkRender();
}
async function bkPon() {
  const l = bk.res.f.filter(x => x.on); if (!l.length) { toast('No hay nada marcado'); return }
  const n = l.reduce((a, x) => a + x.l.length, 0); bk.busy = true; bk.res = null; bkSay(`Recuperando ${n}…`); let ok = 0, mal = 0;
  for (const { c, l: a } of l) for (const [id, x] of a) try { await api.setDoc(api.doc(fs, c, id), x); ok++ } catch (e) { console.warn(c, id, e); mal++ }
  bk.busy = false; bkSay(`Recuperado: ${ok}${mal ? `. ${mal} no se han podido` : ''}`); scheduleRefresh();
}
$('#bk')?.addEventListener('click', e => { const k = e.target.closest('[data-bk]')?.dataset.bk; if (!k) return; if (!me || !fs) { toast('Primero inicia sesión'); return } if (k === 'haz') bkHaz(true); else if (k === 'mira') { if (bk.res) { bk.res = null; bkRender() } else bkMira() } else bkPon() });
$('#bk')?.addEventListener('change', e => { if (e.target.id === 'bkm') bkMira(e.target.value); else if (e.target.dataset.bki) bk.res.f[+e.target.dataset.bki].on = e.target.checked });
// Sola: como mucho una mirada al día, con la app ya abierta y tranquila
const bkAuto = () => { if (dbState === 'on' && !document.hidden && Date.now() - (+store.get('vino.bk') || 0) > 864e5) bkHaz() };
bkRender(); setTimeout(bkAuto, 25000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(bkAuto, 25000) });
