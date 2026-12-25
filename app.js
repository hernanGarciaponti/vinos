import * as CFG from './config.js';
const { firebaseConfig } = CFG;

// La página (index.html) y este código tienen que ser de la misma versión. Si el móvil mezcla una vieja
// con una nueva (pasa con mala cobertura justo después de actualizar), se recarga una vez para coger las dos nuevas.
const APPV = 'v123';
if (document.querySelector('meta[name=app-version]')?.content !== APPV) {
  let tried = false; try { tried = sessionStorage.getItem('vino.mix') === APPV; sessionStorage.setItem('vino.mix', APPV) } catch (e) { }
  if (!tried) {
    navigator.serviceWorker?.getRegistration().then(r => r?.update()).catch(() => {}).finally(() => location.reload());
    throw new Error('Versiones mezcladas: recargando');
  }
  // ya se intentó y sigue mezclado: se ofrece «Reparar»
  addEventListener('load', () => { const d = document.getElementById('fixapp'); if (d) d.hidden = false });
}

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const P = { hernan: 'Hernán', baron: 'Baron' };
const K = { hernan: 'h', baron: 'b' };
const COL = { T: 'Tinto', B: 'Blanco', R: 'Rosado' };
const CYL = new Set(['Cigales', 'Ribera del Duero', 'Toro', 'Bierzo', 'León', 'Castilla y León', 'Rueda', 'Arlanza', 'Arribes', 'Sardón de Duero', 'Tierra del Vino de Zamora', 'Valles de Benavente', 'Sierra de Salamanca']);
const TABS = ['todos', 'bodegas', 'ribera', 'rioja', 'blancos', 'rosados', 'ranking', 'probados', 'copas', 'pasaporte', 'casa', 'pendientes', 'planes'];
// vinos que se quitaron por estar repetidos: sus datos pasan al que se queda
const ALIAS = { 'protos-protos-rosado': 'protos-protos-clarete', 'protos-protos-joven': 'protos-protos-roble', 'dehesa-de-los-canonigos-dehesa-de-los-canonigos-crianza-15-meses': 'dehesa-de-los-canonigos-dehesa-de-los-canonigos-crianza', 'dehesa-de-los-canonigos-solideo-reserva-24-meses': 'dehesa-de-los-canonigos-solideo',
  'dehesa-de-los-canonigos-dehesa-de-los-canonigos-reserva': 'dehesa-de-los-canonigos-solideo', 'emilio-moro-finca-resalso-roble': 'emilio-moro-finca-resalso', 'mauro-terreus-pago-de-cueva-baja': 'mauro-terreus',
  'pesquera-pesquera-crianza': 'pesquera-tinto-pesquera-crianza', 'marques-de-murrieta-ygay-reserva': 'marques-de-murrieta-marques-de-murrieta-reserva',
  'marques-de-murrieta-ygay-gran-reserva': 'marques-de-murrieta-castillo-ygay-gran-reserva-especial', 'la-rioja-alta-vina-arana-reserva': 'la-rioja-alta-vina-arana-gran-reserva',
  'maurodos-maurodos': 'maurodos-prima', 'exopto-bozeto-de-exopto-blanco': 'exopto-bozeto-de-exopto' }, ali = id => { for (let i = 0; i < 6 && ALIAS[id]; i++) id = ALIAS[id]; return id };
// Vinos quitados desde el Área personal: id -> { n, to } (to = con cuál se ha juntado, o vacío). Se guardan en «wines» con la zona «~quitado»;
// los datos del vino no se borran, así que siempre se puede recuperar.
const QUIT = '~quitado', FIJOS = new Set(Object.keys(ALIAS)); let GONE = new Map(), goneKey = '';
function setGone(m) { // true si ha cambiado algo
  const k = JSON.stringify([...m].sort((a, b) => a[0] < b[0] ? -1 : 1)); if (k === goneKey) return false;
  for (const id of GONE.keys()) if (!FIJOS.has(id)) delete ALIAS[id];
  for (const [id, x] of m) if (x.to && x.to !== id && !FIJOS.has(id)) ALIAS[id] = x.to;
  GONE = m; goneKey = k; allC = null; try { localStorage.setItem('vino.gone', k) } catch (e) { } return true;
}
// Nombres cambiados desde el Área personal: id -> nombre nuevo. También van en «wines», con la zona «~nombre»; el original no se pierde
const NOMB = '~nombre'; let NOM = new Map(), nomKey = '';
function setNom(m) { const k = JSON.stringify([...m].sort((a, b) => a[0] < b[0] ? -1 : 1)); if (k === nomKey) return false; NOM = m; nomKey = k; allC = null; try { localStorage.setItem('vino.nom', k) } catch (e) { } return true }
// Bodegas enteras quitadas: nombre -> { by, t }. Los vinos que añadáis después a mano a esa bodega sí salen
const BJUNTA = { 'Pata Negra': 'García Carrión', 'Mayor de Castilla': 'García Carrión' }, bali = b => BJUNTA[b] || b; // marcas de la misma casa
let GONEB = new Map(), gonebKey = '';
function setGoneB(m) { const k = JSON.stringify([...m].sort((a, b) => a[0] < b[0] ? -1 : 1)); if (k === gonebKey) return false; GONEB = m; gonebKey = k; allC = null; try { localStorage.setItem('vino.goneb', k) } catch (e) { } return true }
const vive = w => !GONE.has(w.id) && !(GONEB.has(w.b) && !(w.u && w.t > GONEB.get(w.b).t));
const conNom = w => w && NOM.has(w.id) ? { ...w, n: NOM.get(w.id), n0: w.n } : w;
let allC = null; // la lista completa ya filtrada
const kin = id => Object.keys(ALIAS).filter(x => ali(x) === id); // los que se han juntado con este
const kinDel = (col, id, f) => { for (const x of kin(id)) api.deleteDoc(api.doc(fs, col, f(x))).catch(() => { }) }; // si no existía, no pasa nada
const MORE = ['probados', 'copas', 'pasaporte', 'casa', 'pendientes', 'planes']; // estas llevan cabecera con su título también en el móvil
const num = v => v == null ? '–' : Number(v).toLocaleString('es-ES', { maximumFractionDigits: 2 });
const r2 = v => Math.round(v * 100) / 100;
const bslug = b => norm(b).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
// Fotos de bodega incluidas en la app; las que pongáis vosotros se guardan en la base de datos
const BG0 = { 'pago-de-carraovejas': 'bodegas/pago-de-carraovejas.jpg' };
let BG = {}, bgOK = false; // bgOK: las fotos de bodega ya han llegado de Firebase
const bgOf = w => BG[bslug(w.b)] || BG0[bslug(w.b)] || '';
const day = t => t ? new Date(t).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const hora = t => t ? new Date(t).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : '';
const other = w => w === 'hernan' ? 'baron' : 'hernan';
const store = {
  get: k => { try { return localStorage.getItem(k) } catch (e) { return null } },
  set: (k, v) => { try { localStorage.setItem(k, v) } catch (e) {} }
};

let base = [], custom = [], R = {}, api = null, fs = null, dbState = 'wait', pending = false;
let auth = null, fdb = null, creating = false, pendingOpen = null;
let TH = {}, THm = {}, PR = {}, ph = [], unPh = null, prDirty = false, pv = null;
const validImg = s => typeof s === 'string' && s.length < 700000 && /^data:image\/(?:jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(s);
const eur = v => v == null ? '' : Number(v).toLocaleString('es-ES', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' €';
const pic = (w, cls = '', mini) => {
  const t = TH[w.id], s0 = CUT0.get(w.id), img = (src, cut) => `<img class="ph ${cls}${cut ? ' cut' : ''}" data-th="${esc(w.id)}" src="${src}" alt="" decoding="${cut ? 'sync' : 'async'}">`;
  if (!t) return s0?.u ? img(mini && s0.m || s0.u, true) : bottle(w, cls);
  let u = CUT.get(t);
  if (u === undefined && s0 && s0.s === cutSig(t, THm[w.id]?.mask)) CUT.set(t, u = s0.u);
  if (u == null) { cutBg(t, THm[w.id]?.mask, w.id, cls.includes('lg')); return s0?.u ? img(s0.u, true) : bottle(w, cls).replace('<svg ', `<svg data-th="${esc(w.id)}" data-cls="${esc(cls)}" `) }
  return img(mini && u && u === s0?.u && s0.m || u || t, !!u);
};
// Los recortes ya hechos se guardan en el dispositivo: al abrir la app salen al momento, sin rehacerlos ni enseñar la foto en bruto
const CUT0 = new Map(), CUTV = 'c2';
const cutSig = (a, m = '') => { let h = 7; for (const t of [a, m || '']) { h = Math.imul(h ^ t.length, 16777619); for (let i = t.length % 89; i < t.length; i += 89) h = Math.imul(h ^ t.charCodeAt(i), 16777619) } return CUTV + (h >>> 0).toString(36) };
const cutDb = new Promise(ok => { try { const r = indexedDB.open('cava-recortes', 1); r.onupgradeneeded = () => r.result.createObjectStore('c'); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => ok(null) } catch (e) { ok(null) } });
const cutsReady = cutDb.then(db => db && new Promise(ok => {
  const r = db.transaction('c').objectStore('c').openCursor();
  r.onsuccess = () => { const c = r.result; if (!c) return ok(); const v = c.value; if (v?.s?.startsWith(CUTV) && !CUT0.has(c.key)) CUT0.set(c.key, { s: v.s, u: v.b ? URL.createObjectURL(v.b) : '', m: v.m ? URL.createObjectURL(v.m) : '' }); c.continue() };
  r.onerror = () => ok();
})).catch(() => {});
const cutSave = (id, v) => cutDb.then(db => { if (db) { const o = db.transaction('c', 'readwrite').objectStore('c'); v ? o.put(v, id) : o.delete(id) } }).catch(() => {});
// Copia pequeña de cada recorte para la lista: al deslizar no hay que descomprimir la foto grande para enseñarla en miniatura.
// Se hacen en ratos libres, una a una y sin tocar lo que se ve: se usan a partir de la siguiente vez que se abre la app.
const MINIH = 340;
async function makeMinis() {
  const db = await cutDb; if (!db) return;
  const ask = (m, f) => new Promise((ok, no) => { const r = f(db.transaction('c', m).objectStore('c')); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) });
  const rest = ms => new Promise(ok => setTimeout(ok, ms));
  for (const id of await ask('readonly', o => o.getAllKeys())) {
    while (cutBusy || document.hidden || touching() || Date.now() - lastScr < 700) await rest(500);
    const v = await ask('readonly', o => o.get(id)); if (!v?.b || v.m !== undefined) continue;
    let m = null, u = URL.createObjectURL(v.b);
    try {
      const im = await loadImg(u), W = im.naturalWidth || im.width, H = im.naturalHeight || im.height;
      if (H > MINIH * 1.2) { const c = canvas(Math.max(1, Math.round(W * MINIH / H)), MINIH), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); m = await new Promise(ok => c.toBlob(ok, 'image/webp', .92)) }
    } catch (e) {}
    URL.revokeObjectURL(u);
    const now = await ask('readonly', o => o.get(id)); if (now?.s === v.s) {
      await ask('readwrite', o => o.put({ ...now, m }, id));
      // al reescribir la ficha, Safari borra el archivo viejo y su dirección deja de valer: se coge la nueva
      const n = await ask('readonly', o => o.get(id)); if (n?.b && n.s === v.s) cutUrl(id, n.s, n.b);
    }
    await rest(40);
  }
}
function cutUrl(id, s, b) {
  const z = CUT0.get(id); if (!z || z.s !== s) return '';
  const u = URL.createObjectURL(b); CUT0.set(id, { ...z, u }); if (TH[id] && CUT.get(TH[id])) CUT.set(TH[id], u); return u;
}
// Si aun así un recorte no carga, se recupera del dispositivo (o se vuelve a recortar) sin que se vea roto
const healing = new Map();
const isCut = e => e.tagName === 'IMG' && e.classList.contains('cut') && e.dataset.th;
document.addEventListener('error', e => { const i = e.target; if (i?.tagName && isCut(i)) { i.style.visibility = 'hidden'; healCut(i.dataset.th) } }, true);
document.addEventListener('load', e => { const i = e.target; if (!i?.tagName || !isCut(i) || i.style.visibility !== 'hidden') return; i.style.visibility = i.style.width = ''; if (i.closest('#shpic')) b3dShow() }, true);
async function healCut(id) {
  const h = healing.get(id) || { n: 0 }; if (h.on || h.n > 2) return; h.on = true; h.n++; healing.set(id, h);
  try {
    const src = TH[id], z = CUT0.get(id); let u = '';
    if (h.n === 1 && z) try {
      const db = await cutDb, v = db && await new Promise((ok, no) => { const r = db.transaction('c').objectStore('c').get(id); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) });
      if (v?.b && v.s === z.s) { u = cutUrl(id, v.s, new Blob([await v.b.arrayBuffer()], { type: v.b.type })); if (u) CUT0.get(id).m = '' }
    } catch (e) {}
    if (u) document.querySelectorAll('img.cut[data-th]').forEach(e => { if (e.dataset.th === id && e.style.visibility === 'hidden') e.src = u });
    else if (src) { CUT0.delete(id); CUT.delete(src); cutBg(src, THm[id]?.mask, id, id === st.open) }
  } finally { h.on = false }
}
let lastScr = 0; addEventListener('scroll', () => { lastScr = Date.now() }, { passive: true });
setTimeout(() => cutsReady.then(makeMinis).catch(() => {}), 9000);
// ---- Recorte de la botella (quitar el fondo) ----
// segment() mira la foto, averigua el fondo y deja solo la botella. Vale para fondo transparente (PNG), blanco o claro,
// liso de cualquier color (también negro) y de cuadritos. Devuelve la transparencia y el rectángulo de la botella, o null.
function segment(p, W, H) {
  const N = W * H, at = (i, j) => (j * W + i) * 4, D = new Float32Array(N);
  const edge = []; for (let i = 0; i < W; i += 2) edge.push(at(i, 1), at(i, H - 2)); for (let j = 0; j < H; j += 2) edge.push(at(1, j), at(W - 2, j));
  const clear = edge.filter(k => p[k + 3] < 40).length > edge.length * .3;
  let T2 = 52, bg = [255, 255, 255], dark = false;
  if (clear) for (let n = 0; n < N; n++) D[n] = p[n * 4 + 3] >= 200 ? 999 : 0;
  else {
    const corner = (i, j) => { let r = 0, g = 0, b = 0; for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) { const k = at(i + dx, j + dy); r += p[k]; g += p[k + 1]; b += p[k + 2] } return [r / 9, g / 9, b / 9] };
    const dist = (k, c) => Math.hypot(p[k] - c[0], p[k + 1] - c[1], p[k + 2] - c[2]);
    const med = l => [0, 1, 2].map(c => l.map(k => p[k + c]).sort((a, b) => a - b)[l.length >> 1]);
    bg = [corner(1, 1), corner(W - 4, 1), corner(1, H - 4), corner(W - 4, H - 4)].sort((a, b) => (b[0] + b[1] + b[2]) - (a[0] + a[1] + a[2]))[0];
    let bg2 = null;
    const c1 = med(edge), far = edge.filter(k => dist(k, c1) > 14);
    if (far.length > edge.length * .2) { const c2 = med(far); if (far.filter(k => dist(k, c2) <= 14).length > far.length * .8 && Math.max(...c1) - Math.min(...c1) < 14 && Math.max(...c2) - Math.min(...c2) < 14) { bg = c1; bg2 = c2 } }
    if (!bg2 && bg[0] + bg[1] + bg[2] < 540) {
      if (far.length > edge.length * .08) return null; // fondo con cosas: no se puede recortar bien
      bg = c1; dark = bg[0] + bg[1] + bg[2] < 120; T2 = dark ? 13 : 34;
    }
    for (let n = 0, k = 0; n < N; n++, k += 4) { D[n] = dist(k, bg); if (bg2) D[n] = Math.min(D[n], dist(k, bg2)) }
    if (bg2) bg = bg.map((v, i) => (v + bg2[i]) / 2);
  }
  // 1) fondo: todo lo parecido al fondo que toca el borde de la foto
  const seen = new Uint8Array(N), q = new Int32Array(N); let qh = 0, qt = 0;
  const push = n => { if (!seen[n] && D[n] < T2) { seen[n] = 1; q[qt++] = n } };
  for (let i = 0; i < W; i++) { push(i); push((H - 1) * W + i) }
  for (let j = 0; j < H; j++) { push(j * W); push(j * W + W - 1) }
  while (qh < qt) { const n = q[qh++], i = n % W; if (i > 0) push(n - 1); if (i < W - 1) push(n + 1); if (n >= W) push(n - W); if (n < N - W) push(n + W) }
  // 2) la botella: el trozo más grande que no es fondo, más los trozos que estén en su misma columna
  //    (si una etiqueta blanca corta la botella en dos). Fuera puntitos y manchas sueltas.
  const lab = new Int32Array(N), info = [null]; let best = 0, bestN = 0, cur = 0;
  for (let s0 = 0; s0 < N; s0++) {
    if (seen[s0] || lab[s0]) continue;
    cur++; let h = 0, t = 0, cnt = 0, mi = W, ma = -1; q[t++] = s0; lab[s0] = cur;
    while (h < t) { const n = q[h++], i = n % W; cnt++; if (i < mi) mi = i; if (i > ma) ma = i;
      if (i > 0 && !seen[n - 1] && !lab[n - 1]) { lab[n - 1] = cur; q[t++] = n - 1 }
      if (i < W - 1 && !seen[n + 1] && !lab[n + 1]) { lab[n + 1] = cur; q[t++] = n + 1 }
      if (n >= W && !seen[n - W] && !lab[n - W]) { lab[n - W] = cur; q[t++] = n - W }
      if (n < N - W && !seen[n + W] && !lab[n + W]) { lab[n + W] = cur; q[t++] = n + W } }
    info.push({ cnt, mi, ma });
    if (cnt > bestN) { bestN = cnt; best = cur }
  }
  const M = info[best], keep = new Uint8Array(cur + 1); keep[best] = 1;
  for (let c = 1; c <= cur; c++) { const f = info[c]; if (c !== best && f.cnt > N * 0.002 && Math.min(f.ma, M.ma) - Math.max(f.mi, M.mi) >= 0.6 * (f.ma - f.mi)) keep[c] = 1 }
  let fgN = 0; for (let c = 1; c <= cur; c++) if (keep[c]) fgN += info[c].cnt;
  if (fgN / N < 0.02 || fgN / N > 0.92) return null;
  // 3) contorno por filas: rellenar entrantes y huecos (p. ej. una etiqueta blanca que toca el fondo)
  const L = new Int32Array(H).fill(-1), R = new Int32Array(H).fill(-1);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (keep[lab[j * W + i]]) { if (L[j] < 0) L[j] = i; R[j] = i }
  let top = -1, bot = -1; for (let j = 0; j < H; j++) if (L[j] >= 0) { if (top < 0) top = j; bot = j }
  for (let j = top + 1; j < bot; j++) if (L[j] < 0) {
    let a = j - 1; while (L[a] < 0) a--; let b = j + 1; while (L[b] < 0) b++;
    const f = (j - a) / (b - a); L[j] = Math.round(L[a] + (L[b] - L[a]) * f); R[j] = Math.round(R[a] + (R[b] - R[a]) * f);
  }
  const win = Math.max(4, Math.round(H * 0.25)), L2 = Int32Array.from(L), R2 = Int32Array.from(R);
  for (let j = 0; j < H; j++) {
    if (L[j] < 0) continue;
    let lu = 1e9, ld = 1e9, ru = -1, rd = -1;
    for (let d = 1; d <= win; d++) { const a = j - d, b = j + d;
      if (a >= 0 && L[a] >= 0) { lu = Math.min(lu, L[a]); ru = Math.max(ru, R[a]) }
      if (b < H && L[b] >= 0) { ld = Math.min(ld, L[b]); rd = Math.max(rd, R[b]) } }
    if (ru >= 0 && rd >= 0) { L2[j] = Math.min(L[j], Math.max(lu, ld)); R2[j] = Math.max(R[j], Math.min(ru, rd)) }
  }
  // la base nunca es más ancha que el cuerpo: lo que sobresalga abajo es la sombra
  const hb = bot - top, mid = (V, a, b) => { const l = []; for (let j = Math.round(top + hb * a); j < top + hb * b; j++) l.push(V[j]); l.sort((x, y) => x - y); return l[l.length >> 1] };
  const bl = mid(L2, .5, .8), br = mid(R2, .5, .8), tol = Math.max(2, (br - bl) * .03);
  for (let j = Math.round(top + hb * .6); j <= bot; j++) { if (L2[j] < bl - tol) L2[j] = bl; if (R2[j] > br + tol) R2[j] = br }
  // esquinas redondas de la base: lo gris y más claro que el cristal también es sombra
  const lum = k => (p[k] + p[k + 1] + p[k + 2]) / 3, grey = k => Math.max(p[k], p[k + 1], p[k + 2]) - Math.min(p[k], p[k + 1], p[k + 2]) < 22;
  const jr = Math.round(top + hb * .9), ref = [.15, .3, .5, .7, .85].map(f => lum(at(Math.round(bl + (br - bl) * f), jr))).sort((x, y) => x - y)[2];
  if (!clear && !dark && ref < 110) for (let j = Math.round(top + hb * .84); j <= bot; j++) {
    const sh = i => { const k = at(i, j); return grey(k) && lum(k) > ref + 38 }, mx = (br - bl) * (j > top + hb * .93 ? .5 : .03);
    let l = L2[j], r = R2[j]; while (l < bl + mx && sh(l)) l++; while (r > br - mx && sh(r)) r--;
    if (r - l < (br - bl) * .3) { L2[j] = W; R2[j] = -1 } else { L2[j] = l; R2[j] = r }
  }
  if (dark) { // botella oscura sobre negro: se completa un lado con el otro (es simétrica)
    const ax = (bl + br) / 2; for (let j = top; j <= bot; j++) { const h = Math.max(ax - L2[j], R2[j] - ax); L2[j] = Math.max(0, Math.round(ax - h)); R2[j] = Math.min(W - 1, Math.round(ax + h)) }
    // el cristal negro se pierde un poco en el negro: cuerpo recto y hombros que llegan a él sin escalón
    const hw = (br - bl) / 2; let hg = (mid(R2, .86, .93) - mid(L2, .86, .93)) / 2; if (hg < hw * .8 || hg > hw) hg = hw * .94;
    for (let j = top; j <= bot; j++) { const h0 = (R2[j] - L2[j]) / 2, u = Math.max(0, Math.min(1, (h0 / hg - .4) / .6)), h = Math.min(hw, h0 * (1 + (hw / hg - 1) * u)); L2[j] = Math.max(0, Math.round(ax - h)); R2[j] = Math.min(W - 1, Math.round(ax + h)) }
    const sm = V => { const c = Float32Array.from(V), d = Math.max(1, Math.round(hb * .006)); for (let j = top + d; j <= bot - d; j++) { let t = 0; for (let q = -d; q <= d; q++) t += c[j + q]; V[j] = Math.round(t / (2 * d + 1)) } };
    sm(L2); sm(R2);
  }
  const A = new Uint8ClampedArray(N);
  for (let j = top; j <= bot; j++) for (let i = Math.max(0, L2[j]); i <= Math.min(W - 1, R2[j]); i++) { const n = j * W + i; if (dark || keep[lab[n]] || (i > L2[j] + 1 && i < R2[j] - 1)) A[n] = clear && (i < L2[j] + 3 || i > R2[j] - 3) ? Math.max(p[n * 4 + 3], 1) : 255 }
  const bx = matte(p, A, W, H, clear || dark ? null : bg);
  return bx && { A, ...bx };
}
// Borde limpio. En el filo de la botella cada punto mezcla botella y fondo (de ahí el reborde blanco): se calcula cuánto
// hay de cada cosa, se quita el fondo y el color del filo se toma de dentro de la botella. Fuera se prolonga ese color
// para que al encoger o comprimir la foto no vuelva a colarse el fondo.
function matte(p, A, W, H, B) {
  const N = W * H; let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let n = 0; n < N; n++) if (A[n] > 40) { const i = n % W, j = (n / W) | 0; if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j }
  if (x1 < 0) return null;
  const r = Math.max(2, Math.min(6, Math.round((x1 - x0) / 65))), dep = new Uint8Array(N), out = r + 10;
  // profundidad de cada punto respecto al borde
  let cur = [];
  for (let n = 0; n < N; n++) if (A[n]) { const i = n % W; if (i === 0 || i === W - 1 || n < W || n >= N - W || !A[n - 1] || !A[n + 1] || !A[n - W] || !A[n + W]) { dep[n] = 1; cur.push(n) } }
  for (let d = 2; d <= r; d++) { const nx = []; for (const n of cur) for (const m of [n - 1, n + 1, n - W, n + W]) if (m >= 0 && m < N && A[m] && !dep[m]) { dep[m] = d; nx.push(m) } cur = nx }
  // color de dentro, llevado hacia fuera capa a capa
  const F = new Float32Array(N * 3), has = new Uint8Array(N), nb = [-1, 1, -W, W, -W - 1, -W + 1, W - 1, W + 1];
  for (let n = 0; n < N; n++) if (A[n] && !dep[n]) { has[n] = 1; const k = n * 4; F[n * 3] = p[k]; F[n * 3 + 1] = p[k + 1]; F[n * 3 + 2] = p[k + 2] }
  let front = []; const mark = new Uint8Array(N), add = (l, n) => { for (const o of nb) { const m = n + o; if (m >= 0 && m < N && !has[m] && !mark[m] && Math.abs(m % W - n % W) < 2) { mark[m] = 1; l.push(m) } } };
  for (let n = 0; n < N; n++) if (has[n] && ((dep[n - 1] || dep[n + 1] || dep[n - W] || dep[n + W]))) add(front, n);
  for (let d = 0; d < out && front.length; d++) {
    for (const n of front) { let c = 0, x = 0, y = 0, z = 0; for (const o of nb) { const m = n + o; if (m >= 0 && m < N && has[m] === 1) { c++; x += F[m * 3]; y += F[m * 3 + 1]; z += F[m * 3 + 2] } } c = c || 1; F[n * 3] = x / c; F[n * 3 + 1] = y / c; F[n * 3 + 2] = z / c }
    const nx = []; for (const n of front) has[n] = 1; for (const n of front) add(nx, n); front = nx;
  }
  for (let n = 0; n < N; n++) {
    if (!has[n] || (A[n] && !dep[n])) continue;
    const k = n * 4, f = n * 3;
    if (A[n]) {
      const vx = B ? F[f] - B[0] : 0, vy = B ? F[f + 1] - B[1] : 0, vz = B ? F[f + 2] - B[2] : 0, q = vx * vx + vy * vy + vz * vz;
      if (q > 3600) {
        let a = ((p[k] - B[0]) * vx + (p[k + 1] - B[1]) * vy + (p[k + 2] - B[2]) * vz) / q;
        a = a < .1 ? 0 : a > .9 ? 1 : a; if (dep[n] > 2) a = Math.max(a, (dep[n] - 2) / (r - 1)); // solo se come el filo, no la botella
        A[n] = Math.round(A[n] * a);
        const w = dep[n] <= 2 ? .85 : .5; if (p[k] + p[k + 1] + p[k + 2] > F[f] + F[f + 1] + F[f + 2] + 24 || a < 1) for (let c = 0; c < 3; c++) p[k + c] = p[k + c] * (1 - w) + F[f + c] * w;
      }
      if (A[n] < 250) for (let c = 0; c < 3; c++) p[k + c] = F[f + c];
    } else for (let c = 0; c < 3; c++) p[k + c] = F[f + c];
  }
  return { x0, y0, x1, y1 };
}
// Volumen: los costados caen un poco hacia la sombra, como en un cilindro iluminado de frente
function round3d(p, W, H) {
  const L = new Float32Array(H).fill(-1), R = new Float32Array(H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (p[(j * W + i) * 4 + 3] > 40) { if (L[j] < 0) L[j] = i; R[j] = i }
  const rows = []; for (let j = 0; j < H; j++) if (L[j] >= 0) rows.push(j);
  const y0 = rows[0], y1 = rows[rows.length - 1];
  for (const j of rows) {
    const h = (R[j] - L[j]) / 2; if (h < 4) continue;
    const a = Math.max(y0, j - 6), b = Math.min(y1, j + 6), sl = (R[b] - L[b] - R[a] + L[a]) / 2 / Math.max(1, b - a), up = Math.exp(-sl * sl * 5) * Math.min(1, (y1 - j) / (H * .05)) * Math.min(1, (j - y0) / (H * .02));
    for (let i = Math.ceil(L[j]); i <= R[j]; i++) {
      const u = Math.max(-1, Math.min(1, (i - L[j]) / h - 1)), k = (j * W + i) * 4, z = Math.sqrt(1 - u * u);
      const f = .5 + .56 * Math.pow(Math.max(0, z * .9 - u * .3), .62), lu = (p[k] * .3 + p[k + 1] * .59 + p[k + 2] * .11) / 255, gl = 1 - Math.max(0, Math.min(1, (lu - .3) / .4));
      const sp = (Math.exp(-(((u + .62) / .1) ** 2)) * (.05 + .3 * gl) + Math.exp(-(((u - .8) / .06) ** 2)) * .14 * gl) * up * 255;
      p[k] = p[k] * f + sp; p[k + 1] = p[k + 1] * f + sp * .97; p[k + 2] = p[k + 2] * f + sp * .93;
    }
  }
}
const CUT = new Map();
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c };
// De uno en uno y empezando por lo que se ve, para no atascar la app; la ficha abierta se cuela la primera
const cutQ = []; let cutBusy = false;
function cutBg(src, mask, id, first) {
  if (CUT.has(src)) { const i = first ? cutQ.findIndex(x => x.src === src) : -1; if (i > 0) cutQ.unshift(...cutQ.splice(i, 1)); return }
  CUT.set(src, null); cutQ[first ? 'unshift' : 'push']({ src, mask, id }); cutNext();
}
async function cutNext() {
  if (cutBusy) return; cutBusy = true;
  for (let x; (x = cutQ.shift());) {
    let b = null; try { b = await cutOne(x.src, x.mask) } catch (e) { console.warn(e) }
    const u = b ? URL.createObjectURL(b) : ''; CUT.set(x.src, u);
    if (x.id && TH[x.id] === x.src) { const v = { s: cutSig(x.src, x.mask), u }; CUT0.set(x.id, v); cutSave(x.id, { s: v.s, b }) }
    document.querySelectorAll('[data-th]').forEach(e => { const id = e.dataset.th; if (TH[id] !== x.src) return; const w = byId(id);
      if (e.tagName === 'IMG') { e.src = u || x.src; e.classList.toggle('cut', !!u) } else if (w) e.outerHTML = pic(w, e.dataset.cls || '') });
    if (x.id === st.open) b3dShow();
    await new Promise(r => setTimeout(r, 0));
  }
  cutBusy = false;
}
async function cutOne(src, mask, raw) {
    const im = await loadImg(src), W = im.width || im.naturalWidth, H = im.height || im.naturalHeight;
    const c = canvas(W, H), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
    const img = x.getImageData(0, 0, W, H), p = img.data;
    let box;
    if (mask) {
      // foto guardada con su silueta: recorte exacto
      const mk = await loadImg(mask), mc = canvas(W, H), mx = mc.getContext('2d', { willReadFrequently: true });
      mx.drawImage(mk, 0, 0, W, H); const m = mx.getImageData(0, 0, W, H).data;
      const A = new Uint8ClampedArray(W * H); for (let n = 0; n < W * H; n++) { const a = m[n * 4]; A[n] = a < 12 ? 0 : a > 243 ? 255 : a }
      box = matte(p, A, W, H, [255, 255, 255]); // también limpia el reborde blanco de las que ya estaban guardadas
      if (!box) return null
      for (let n = 0; n < W * H; n++) p[n * 4 + 3] = A[n];
    } else {
      // fotos antiguas: se recortan aquí
      const sg = segment(p, W, H); if (!sg) return null
      for (let n = 0; n < W * H; n++) p[n * 4 + 3] = sg.A[n];
      box = sg;
    }
    if (!raw) round3d(p, W, H);
    x.putImageData(img, 0, 0);
    const o = canvas(box.x1 - box.x0 + 1, box.y1 - box.y0 + 1);
    o.getContext('2d').drawImage(c, box.x0, box.y0, o.width, o.height, 0, 0, o.width, o.height);
    if (raw) return o;
    return new Promise(ok => o.toBlob(ok, 'image/webp', .93));
}
function wrap(t, n) {
  const out = []; let l = '';
  for (const x of String(t).split(/\s+/)) { if ((l + ' ' + x).trim().length > n && l) { out.push(l); l = x } else l = (l + ' ' + x).trim() }
  if (l) out.push(l);
  return out.length > 3 ? out.slice(0, 2).concat([out.slice(2).join(' ').slice(0, n - 1) + '…']) : out;
}
function gimg(w) {
  const q = w.n + (norm(w.n).includes(norm(w.b)) ? '' : ' ' + w.b) + ' botella vino';
  return 'https://www.google.com/search?tbm=isch&q=' + encodeURIComponent(q);
}
const svgi = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  edit: svgi('<path d="M4 20l1-4.2L16.2 4.6a1.7 1.7 0 0 1 2.4 0l.8.8a1.7 1.7 0 0 1 0 2.4L8.2 19z"/>'),
  search: svgi('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
  paste: svgi('<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4.5V3h6v1.5M9 10h6M9 14h4"/>'),
  cam: svgi('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
  del: svgi('<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>'),
  pen: svgi('<path d="M4 20l1-5L16 4l4 4L9 19z"/><path d="M14 6l4 4"/>'),
  pin: svgi('<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
};
function bottle(w, cls) {
  const c = ['T', 'B', 'R'].includes(w.c) ? w.c : 'T', cap = { T: '#150a0d', B: '#c4a14a', R: '#d9d4cc' }[c];
  const lines = wrap(w.n, 11), fz = lines.some(x => x.length > 9) ? 8.6 : 9.6, y0 = 214 - (lines.length - 1) * fz * 0.55;
  return `<svg class="ph bt ${cls}" viewBox="0 0 100 300" aria-hidden="true">
<path d="M41 10h18v82c0 18 23 27 23 52v136a10 10 0 0 1-10 10H28a10 10 0 0 1-10-10V144c0-25 23-34 23-52z" fill="url(#g${c})"/>
<rect x="40" y="9" width="20" height="50" rx="2" fill="${cap}"/><rect x="40" y="52" width="20" height="3" fill="#000" opacity=".25"/>
<rect x="24" y="150" width="5" height="128" rx="2.5" fill="#fff" opacity=".13"/>
<rect x="21" y="168" width="58" height="92" rx="1.5" fill="#fbf9f5"/>
<text x="50" y="182" font-size="${w.r.length > 12 ? 5 : 6.2}" fill="#b3261e" text-anchor="middle" font-family="Inter,Arial,sans-serif" letter-spacing=".3">${esc(w.r.toUpperCase().slice(0, 16))}</text>
<path d="M27 189h46" stroke="#d8cfc6" stroke-width=".7"/>
${lines.map((l, i) => `<text x="50" y="${(y0 + i * fz * 1.1).toFixed(1)}" font-size="${fz}" fill="#2a1b1f" text-anchor="middle" font-family="'DM Serif Display',Georgia,serif">${esc(l)}</text>`).join('')}
<text x="50" y="252" font-size="5.2" fill="#6d5d62" text-anchor="middle" font-family="Inter,Arial,sans-serif">${esc(w.b.slice(0, 22))}</text>
</svg>`;
}
let me = store.get('vino.who');
if (!P[me]) me = null;
const st = { rk: 'both', rkt: 'vinos', tab: 'todos', q: '', filt: 'all', sort: 'bodega', sub: 'all', open: null, draft: null };

const all = () => { if (!allC || allC.b !== base || allC.c !== custom) allC = { b: base, c: custom, l: base.concat(custom).filter(vive).map(conNom) }; return allC.l };
try { setGoneB(new Map(JSON.parse(localStorage.getItem('vino.goneb') || '[]'))) } catch (e) { }
try { setNom(new Map(JSON.parse(localStorage.getItem('vino.nom') || '[]'))) } catch (e) { }
try { setGone(new Map(JSON.parse(localStorage.getItem('vino.gone') || '[]'))) } catch (e) { }
const byId = id => all().find(w => w.id === id);
const rt = (id, w) => R[id]?.[w];
const avg = id => { const a = [rt(id, 'hernan')?.s, rt(id, 'baron')?.s].filter(x => x != null); return a.length ? a.reduce((x, y) => x + y, 0) / a.length : null };

function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2600) }

/* ---------- estado de conexión ---------- */
function setLive(k) {
  dbState = k; const e = $('#live');
  const m = {
    wait: ['', 'Conectando…'], on: ['on', pending ? 'Enviando…' : 'En vivo'], off: ['bad', 'Sin conexión'],
    none: ['bad', 'Sin base de datos'], err: ['bad', 'Error de conexión']
  }[k];
  e.className = 'live ' + m[0]; e.lastElementChild.textContent = m[1]; renderMsg();
}
function renderMsg() {
  let t = '';
  if (dbState === 'none') t = 'Falta conectar la base de datos compartida (Firebase). Mientras tanto puedes mirar el catálogo, pero las notas no se guardan.';
  else if (dbState === 'off') t = 'Sin conexión. Tus notas se guardan en el móvil y se enviarán solas cuando vuelva internet.';
  else if (dbState === 'err') t = 'No se puede leer la base de datos compartida. Revisa las reglas de Firestore o vuelve a abrir la app.';
  $('#msg').innerHTML = t ? `<div class="note">${esc(t)}</div>` : '';
}

/* ---------- instalar en la pantalla de inicio ---------- */
let installEvt = null;
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function renderInstall() {
  const box = $('#inst');
  if (standalone() || store.get('vino.inst') === 'no') { box.innerHTML = ''; return }
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const txt = installEvt ? 'Instala la app para abrirla desde su icono.'
    : ios ? 'Para tenerla como app: botón Compartir de Safari → «Añadir a pantalla de inicio».'
    : 'Para tenerla como app: menú ⋮ del navegador → «Instalar app» o «Añadir a pantalla de inicio».';
  box.innerHTML = `<div class="inst"><p>${txt}</p>${installEvt ? '<button class="btn" id="instgo">Instalar</button>' : ''}<button class="x" id="instno" aria-label="Ocultar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg></button></div>`;
  $('#instgo')?.addEventListener('click', async () => { installEvt.prompt(); await installEvt.userChoice.catch(() => {}); installEvt = null; renderInstall() });
  $('#instno').addEventListener('click', () => { store.set('vino.inst', 'no'); renderInstall() });
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; renderInstall() });
addEventListener('appinstalled', () => { installEvt = null; renderInstall() });

/* ---------- quién soy (según la sesión) ---------- */
function setMe(w) {
  me = w; store.set('vino.who', w);
  document.querySelectorAll('[data-me]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.me === w)));
  render(); if (st.open) openSheet(st.open);
}
document.querySelectorAll('[data-me]').forEach(b => b.addEventListener('click', () => {
  if (!auth?.currentUser) return;
  if (confirm(`Has entrado como ${P[me]}. ¿Quieres cerrar la sesión en este móvil?`)) api.signOut(auth).then(() => location.reload());
}));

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

/* ---------- ranking ---------- */
function renderRank() {
  const ws = all(), rated = ws.filter(w => R[w.id]);
  if (!rated.length) { $('#rank').innerHTML = `<p class="empty">Todavía no hay notas. Abre cualquier vino y ponle nota: aquí saldrán vuestros favoritos.</p>`; return }
  const seg = `<div class="rkseg rkt" role="tablist">${[['vinos', 'Vinos'], ['bodegas', 'Bodegas'], ['calidad', 'Precio'], ['gustos', 'Vosotros']].map(([k, t]) => `<button role="tab" data-rkt="${k}" aria-selected="${st.rkt === k}">${t}</button>`).join('')}</div>` + (st.rkt === 'gustos' ? '' :
    `<div class="rkseg" role="tablist">${[['both', 'Conjunto'], ['hernan', 'Hernán'], ['baron', 'Baron']].map(([k, t]) => `<button role="tab" data-rk="${k}" aria-selected="${st.rk === k}" class="${k === 'both' ? '' : K[k]}">${t}</button>`).join('')}</div>`);
  if (st.rkt === 'gustos') { $('#rank').innerHTML = seg + gustosHtml(); return }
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
  const card = (k, name, x) => `<div class="stat ${k}"><small>${name} · ${x.n} ${x.n === 1 ? 'vino' : 'vinos'}</small><strong>${num(x.a)}</strong><span>${x.top ? 'Favorito: ' + esc(x.top.n) : 'Sin notas aún'}</span></div>`;
  const bars = id => `<div class="bars">${['hernan', 'baron'].map(w => rt(id, w) ? `<div class="${K[w]}" style="width:${rt(id, w).s * 10}%"></div>` : '').join('')}</div>`;
  const zones = {}; rated.forEach(w => { const z = w.c === 'B' && w.r !== 'Rioja' ? 'Blancos (' + w.r + ')' : w.r + (w.c === 'B' ? ' blanco' : ''); (zones[z] = zones[z] || []).push(w) });
  const zavg = (l, w) => { const s = l.map(x => rt(x.id, w)?.s).filter(x => x != null); return s.length ? `${num(s.reduce((a, b) => a + b, 0) / s.length)} <small>(${s.length})</small>` : '<small>–</small>' };
  $('#rank').innerHTML = seg +
    `<p class="rkhelp">${st.rk === 'both' ? 'Media de los dos, solo con los vinos que habéis probado ambos.' : `Los vinos que ha puntuado ${P[st.rk]}, de mejor a peor.`}</p>` +
    (list.length ? list.map(([w, v], i) => `<button class="rk${i < 3 ? ' top' + (i + 1) : ''}" data-id="${esc(w.id)}"><span class="n">${i + 1}</span>${pic(w, 'xs')}<span><span class="nm">${esc(w.n)}</span><span class="mt">${esc(w.b)}${st.rk === 'both' ? ` · <b class="h">${num(rt(w.id, 'hernan').s)}</b> · <b class="b">${num(rt(w.id, 'baron').s)}</b>` : ' · ' + esc(w.r)}</span></span><span class="sv ${st.rk === 'both' ? '' : K[st.rk]}">${num(v)}</span></button>`).join('')
      : `<p class="empty">${st.rk === 'both' ? 'Aún no hay vinos que hayáis probado los dos.' : P[st.rk] + ' aún no ha puntuado ningún vino.'}</p>`) +
    `<h3>Resumen</h3>`+`<div class="stats">${card('h', 'Hernán', H)}${card('b', 'Baron', B)}<div class="stat"><small>Probados por los dos</small><strong>${both.length}</strong><span>${agree == null ? 'Aún ninguno en común' : `Coincidís (±1 punto) en el ${agree}%`}</span></div></div>` +
    `<h3>Media por zona</h3><div class="zone hd"><span>Zona</span><span>Hernán</span><span>Baron</span></div>` +
    Object.keys(zones).sort((a, b) => zones[b].length - zones[a].length).map(z => `<div class="zone"><span>${esc(z)}</span><span class="h">${zavg(zones[z], 'hernan')}</span><span class="b">${zavg(zones[z], 'baron')}</span></div>`).join('') + rkPie();
}
$('#rank').addEventListener('click', e => {
  const q = e.target.closest('[data-gpen]'); if (q) { penSet('v', q.dataset.gpen, !myPen('v', q.dataset.gpen)); renderRank(); return }
  if (e.target.closest('[data-rkw]')) { rankSend(true); return }
  const k = e.target.closest('[data-rkt]'); if (k) { st.rkt = k.dataset.rkt; store.set('vino.rkt', st.rkt); renderRank(); return }
  const t = e.target.closest('[data-rk]'); if (t) { st.rk = t.dataset.rk; renderRank(); return }
  const d = e.target.closest('[data-bod]'); if (d) { openBod(d.dataset.bod); return }
  const b = e.target.closest('[data-id]'); if (b) openSheet(b.dataset.id);
});

/* ---- vosotros dos: qué le gustó a uno que el otro no ha probado y en qué no opináis igual ---- */
// Los que le gustaron a «de» y «a» no ha probado, primero los que más te pegan a ti
function gusto(de, a) {
  const l = all().filter(w => rt(w.id, de)), m = l.length ? l.reduce((s, w) => s + rt(w.id, de).s, 0) / l.length : 0, min = Math.max(7.5, Math.min(8.5, m + .2));
  return l.filter(w => rt(w.id, de).s >= min && !rt(w.id, a)).map(w => { const p = predC(w, a); return { w, s: rt(w.id, de).s, p } }).sort((x, y) => (y.s + (y.p?.v ?? 7)) - (x.s + (x.p?.v ?? 7)));
}
function gustosHtml() {
  const o = other(me), dos = all().filter(w => rt(w.id, 'hernan') && rt(w.id, 'baron')).map(w => { const h = rt(w.id, 'hernan').s, b = rt(w.id, 'baron').s; return { w, h, b, d: r2(Math.abs(h - b)), m: r2((h + b) / 2) } });
  const fila = (w, n, mt, fin) => `<button class="rk" data-id="${esc(w.id)}">${n == null ? '' : `<span class="n">${n}</span>`}${pic(w, 'xs')}<span><span class="nm">${esc(w.n)}</span><span class="mt">${mt}</span></span>${fin}</button>`;
  const a = gusto(o, me).slice(0, 8), b = gusto(me, o).slice(0, 5), dif = dos.filter(x => x.d > .5).sort((x, y) => y.d - x.d).slice(0, 5), igual = dos.filter(x => x.d <= .5 && x.m >= 7.5).sort((x, y) => y.m - x.m).slice(0, 5);
  let h = '';
  if (dos.length > 2) { const c = Math.round(100 * dos.filter(x => x.d <= 1).length / dos.length), s = dos.reduce((t, x) => t + x.h - x.b, 0) / dos.length;
    h += `<div class="gusc"><strong>${c}%</strong><span><b>${c >= 80 ? 'Tenéis casi el mismo paladar' : c >= 55 ? 'Coincidís bastante' : 'Cada uno a lo suyo'}</b><small>En ${dos.filter(x => x.d <= 1).length} de los ${dos.length} vinos que habéis probado los dos, la nota se lleva 1 punto o menos.${Math.abs(s) >= .2 ? ` ${P[s > 0 ? 'hernan' : 'baron']} suele poner ${num(Math.round(Math.abs(s) * 10) / 10)} más.` : ''}</small></span></div>` }
  h += a.length ? `<h3>A ${P[o]} le gustaron y tú no los has probado</h3>` + a.map(x => `<div class="gusf">${fila(x.w, null, `${esc(x.w.b)}${x.p ? ` · ≈ ${pTxt(x.p.v)} para ti` : ''}`, `<span class="sv ${K[o]}">${num(x.s)}</span>`)}<button type="button" class="gusp" data-gpen="${esc(x.w.id)}" aria-pressed="${!!myPen('v', x.w.id)}" aria-label="Quiero probar ${esc(x.w.n)}">${myPen('v', x.w.id) ? '★' : '☆'}</button></div>`).join('') : `<h3>A ${P[o]} le gustaron</h3><p class="empty">Ahora mismo no hay ninguno que le gustara y tú no hayas probado.</p>`;
  if (b.length) h += `<h3>Para recomendarle a ${P[o]}</h3>` + b.map(x => fila(x.w, null, `${esc(x.w.b)}${x.p ? ` · ≈ ${pTxt(x.p.v)} para ${P[o]}` : ''}`, `<span class="sv ${K[me]}">${num(x.s)}</span>`)).join('');
  if (dif.length) h += '<h3>Donde no estáis de acuerdo</h3>' + dif.map(x => fila(x.w, null, `${esc(x.w.b)} · ${num(x.d)} ${x.d === 1 ? 'punto' : 'puntos'} de diferencia`, `<span class="pl">${pill(x.w.id, 'hernan')}${pill(x.w.id, 'baron')}</span>`)).join('');
  if (igual.length) h += '<h3>Los que os gustan a los dos</h3>' + igual.map(x => fila(x.w, null, esc(x.w.b), `<span class="pl">${pill(x.w.id, 'hernan')}${pill(x.w.id, 'baron')}</span>`)).join('');
  return h;
}
// Aviso en la lista: algo que le ha encantado al otro hace poco y tú no has probado. De uno en uno, y si lo quitas no vuelve
const gusNo = () => { try { return JSON.parse(store.get('vino.gus') || '[]') } catch { return [] } };
function gusRender() {
  const e = $('#gus'); if (!e) return; const o = me && other(me), no = gusNo();
  const x = me && st.tab === 'todos' && !st.q ? gusto(o, me).find(x => x.s >= 8 && Date.now() - rt(x.w.id, o).t < 21 * 864e5 && !no.includes(x.w.id) && !myPen('v', x.w.id)) : null;
  const h = x ? `<div class="inst gusa"><button type="button" class="gusv" data-gv="${esc(x.w.id)}">${pic(x.w, 'xs')}<span><small>A ${P[o]} le ha gustado mucho</small><b>${esc(x.w.n)}</b><small>Le puso ${num(x.s)}${x.p ? ` · ≈ ${pTxt(x.p.v)} para ti` : ''}</small></span></button><button type="button" class="ghost sm" data-gs="${esc(x.w.id)}" aria-label="Apuntarlo en pendientes">☆<i> Probar</i></button><button type="button" class="x" data-gx="${esc(x.w.id)}" aria-label="Ocultar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg></button></div>` : '';
  if (e._h !== h) { e._h = h; e.innerHTML = h }
}
$('#gus').addEventListener('click', e => {
  const d = e.target.closest('button')?.dataset; if (!d) return;
  if (d.gv) { openSheet(d.gv); return }
  if (d.gs) { penSet('v', d.gs, true); toast('Apuntado en tus pendientes') } else if (d.gx) store.set('vino.gus', JSON.stringify([...gusNo(), d.gx].slice(-60)));
  gusRender();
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

/* ---------- perfil de sabor (barras + toques) ---------- */
let PF = {}, SITES = [], PEN = [];
const FB = [['cuerpo', 'Ligero', 'Poderoso'], ['tanino', 'Suave', 'Tánico'], ['dulce', 'Seco', 'Dulce'], ['acidez', 'Débil', 'Ácido']];
const fbFor = w => FB.filter(f => f[0] !== 'tanino' || w.c === 'T');
// familia de cada toque, para darle color
const FAM = {
  roja: 'cereza,fresa,frambuesa,grosella,fruta roja,guinda,arandano rojo,granada,frutos rojos',
  negra: 'mora,ciruela,fruta negra,casis,arandano,higo,fruta madura,pasas,confitura,mermelada,frutos negros',
  citr: 'limon,pomelo,naranja,lima,citric,mandarina',
  blanca: 'manzana,pera,melocoton,albaricoque,fruta blanca,fruta de hueso,pina,tropical,mango,maracuya,platano,melon',
  flor: 'flor,violeta,rosa,azahar,jazmin',
  madera: 'tostado,vainilla,roble,madera,cafe,cacao,chocolate,caramelo,coco,ahumado,mantequilla,brioche,pan,bolleria,tofe',
  esp: 'regaliz,pimienta,clavo,canela,especia,balsamico,menta,eucalipto,anis,hinojo',
  tierra: 'cuero,tabaco,tierra,mineral,sotobosque,champinon,trufa,grafito,salino,tiza,pedernal,hidrocarburo',
  verde: 'hierba,heno,herbaceo,monte bajo,tomillo,romero,aromatica,pimiento',
  seco: 'frutos secos,almendra,avellana,nuez,miel'
};
const FAMC = new Map(), FAML = Object.entries(FAM).map(([k, v]) => [k, v.split(',')]);
const famOf = t => { let f = FAMC.get(t); if (f !== undefined) return f; const n = norm(t); f = ''; for (const [k, l] of FAML) if (l.some(x => n.includes(x))) { f = k; break } FAMC.set(t, f); return f };
const SUGN = ['Cereza', 'Fresa', 'Frambuesa', 'Mora', 'Ciruela', 'Fruta madura', 'Manzana', 'Pera', 'Melocotón', 'Cítricos', 'Fruta tropical', 'Flores blancas', 'Violeta', 'Vainilla', 'Tostado', 'Roble', 'Café', 'Cacao', 'Caramelo', 'Regaliz', 'Pimienta', 'Especias', 'Balsámico', 'Cuero', 'Tabaco', 'Tierra', 'Mineral', 'Hierba', 'Hinojo', 'Frutos secos', 'Miel', 'Mantequilla', 'Salino'];

// Aproximación mientras no hay perfil guardado (por color, zona y crianza)
const GPF = new Map();
function guessPF(w) { const k = w.id + '|' + w.n + '|' + w.r + '|' + w.c; let p = GPF.get(k); if (!p) { p = guessPF0(w); GPF.set(k, p) } return { ...p, notas: [...p.notas] } }
function guessPF0(w) {
  const n = norm(w.n), c = w.c, r = w.r;
  if (c === 'B') {
    const bar = /barrica|fermentado|fb\b|lias|sobre lias|crianza/.test(n);
    const p = { cuerpo: bar ? 55 : 38, dulce: /dulce|semi/.test(n) ? 65 : 12, acidez: r === 'Rías Baixas' || r === 'Txakoli' ? 78 : 66 };
    p.notas = r === 'Rías Baixas' ? ['Cítricos', 'Manzana', 'Flores blancas', 'Salino'] : r === 'Rueda' ? ['Hierba', 'Manzana', 'Cítricos', 'Hinojo'] : r === 'Valdeorras' || r === 'Bierzo' ? ['Pera', 'Melocotón', 'Mineral'] : ['Manzana', 'Fruta blanca', 'Flores blancas'];
    if (bar) p.notas.push('Vainilla', 'Mantequilla');
    return p;
  }
  if (c === 'R') return { cuerpo: 32, dulce: 18, acidez: 62, notas: ['Fresa', 'Frambuesa', 'Cereza', 'Flores'] };
  const gr = /gran reserva/.test(n), rs = !gr && /reserva/.test(n), cr = /crianza/.test(n), rb = /roble/.test(n), jv = /joven|tempranillo$|cosecha|maceracion/.test(n);
  const p = { cuerpo: 62, tanino: 58, dulce: 10, acidez: r === 'Rioja' ? 56 : 50 };
  if (/ribera|toro|sardon|castilla/i.test(norm(r))) { p.cuerpo += 10; p.tanino += 10 }
  if (r === 'Toro') { p.cuerpo += 6; p.tanino += 6 }
  if (jv) { p.cuerpo -= 18; p.tanino -= 18 } else if (rb) { p.cuerpo -= 8; p.tanino -= 6 } else if (rs) { p.cuerpo += 4 } else if (gr) { p.cuerpo += 2; p.tanino -= 8; p.acidez += 6 }
  p.notas = jv ? ['Cereza', 'Fresa', 'Fruta roja'] : rb ? ['Cereza', 'Mora', 'Vainilla'] : gr ? ['Cuero', 'Tabaco', 'Ciruela', 'Especias'] : rs ? ['Ciruela', 'Vainilla', 'Cuero', 'Tostado'] : ['Cereza', 'Vainilla', 'Roble', 'Regaliz'];
  if (/ribera/i.test(r) && !jv) p.notas.push('Mora');
  return p;
}
const clamp = v => Math.max(0, Math.min(100, Math.round(v)));
const pe = { edit: false, draft: null, busy: {}, tried: {} };

/* ---------- modelo local: vinos parecidos ----------
   Todo se calcula en el propio móvil, al momento y sin internet: se compara el vino con los demás
   (color, bodega, zona, crianza, uva, precio y nombre) y se usan los perfiles y las notas de los más parecidos. */
const lvlOf = n => /gran reserva/.test(n) ? 4 : /reserva/.test(n) ? 3 : /crianza/.test(n) ? 2 : /roble|barrica/.test(n) ? 1 : /joven|cosecha|maceracion/.test(n) ? 0 : null;
const UVAS = ['tempranillo', 'tinta de toro', 'tinto fino', 'garnacha', 'graciano', 'mazuelo', 'mencia', 'prieto picudo', 'juan garcia', 'rufete', 'monastrell', 'syrah', 'cabernet', 'merlot', 'pinot', 'verdejo', 'albarino', 'godello', 'treixadura', 'sauvignon', 'viura', 'malvasia', 'chardonnay', 'hondarrabi', 'moscatel', 'palomino', 'xarel', 'dona blanca'];
const UVA0 = { T: { 'Rioja': 'tempranillo', 'Ribera del Duero': 'tempranillo', 'Toro': 'tempranillo', 'Cigales': 'tempranillo', 'Bierzo': 'mencia', 'León': 'prieto picudo', 'Ribeira Sacra': 'mencia', 'Valdeorras': 'mencia', 'Priorat': 'garnacha', 'Jumilla': 'monastrell' },
  B: { 'Rueda': 'verdejo', 'Rías Baixas': 'albarino', 'Valdeorras': 'godello', 'Bierzo': 'godello', 'Ribeiro': 'treixadura', 'Rioja': 'viura', 'Txakoli': 'hondarrabi' },
  R: { 'Cigales': 'tempranillo', 'Rioja': 'garnacha', 'Navarra': 'garnacha', 'León': 'prieto picudo', 'Toro': 'tempranillo', 'Ribera del Duero': 'tempranillo' } };
const NSTOP = new Set('de del la el los las y vino vinos tinto blanco rosado bodega bodegas vina crianza reserva gran roble joven barrica cosecha seleccion edicion limitada fermentado en sobre lias'.split(' '));
const FT = new Map();
function feat(w) {
  const k = w.id + '|' + w.n; let f = FT.get(k); if (f) return f;
  const n = norm(w.n), uva = UVAS.find(u => n.includes(u)) || UVA0[w.c]?.[w.r] || '';
  f = { lvl: lvlOf(n), uva: uva === 'tinta de toro' || uva === 'tinto fino' ? 'tempranillo' : uva, b: norm(w.b), tk: new Set(n.replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(t => t.length > 2 && !NSTOP.has(t) && !norm(w.b).split(/\s+/).includes(t))) };
  FT.set(k, f); return f;
}
function sim(a, b) {
  if (a.id === b.id || a.c !== b.c) return -1;
  const fa = feat(a), fb = feat(b); let s = 0;
  if (fa.b === fb.b) s += 3;
  if (a.r === b.r) s += 2; else if (CYL.has(a.r) && CYL.has(b.r)) s += .7;
  if (fa.lvl != null && fb.lvl != null) { const d = Math.abs(fa.lvl - fb.lvl); s += d === 0 ? 1.5 : d === 1 ? .5 : -.5 }
  if (fa.uva && fa.uva === fb.uva) s += 1;
  const pa = PR[a.id]?.botella, pb = PR[b.id]?.botella;
  if (pa > 0 && pb > 0) s += 1 - Math.min(2, Math.abs(Math.log(pa / pb)) / Math.log(2));
  if (fa.tk.size && fb.tk.size) { let c = 0; fa.tk.forEach(t => { if (fb.tk.has(t)) c++ }); s += 2 * c / Math.max(fa.tk.size, fb.tk.size) }
  return s;
}
// los más parecidos al vino w entre los que cumplen ok(x)
const near = (w, ok, k) => all().filter(x => x.id !== w.id && ok(x)).map(x => [x, sim(w, x)]).filter(([, s]) => s > 1).sort((a, b) => b[1] - a[1]).slice(0, k);
// Perfil calculado al momento con los perfiles de los vinos parecidos (y lo típico de su tipo)
function localPF(w) {
  const nb = near(w, x => PF[x.id], 6); if (!nb.length) return null;
  const g = guessPF(w), G = 2, p = { notas: [] };
  let tw = 0; for (const [, s] of nb) tw += s * s;
  for (const k of ['cuerpo', 'tanino', 'dulce', 'acidez']) {
    if (k === 'tanino' && w.c !== 'T') { p[k] = null; continue }
    let a = (g[k] ?? 50) * G, ww = G;
    for (const [x, s] of nb) { const v = PF[x.id][k]; if (typeof v === 'number') { a += v * s * s / tw * nb.length; ww += s * s / tw * nb.length } }
    p[k] = clamp(a / ww);
  }
  const sc = new Map(), add = (t, v) => sc.set(t, (sc.get(t) || 0) + v);
  for (const [x, s] of nb) (PF[x.id].notas || []).forEach((t, i) => add(t, s * s / tw * (1 - i * .06)));
  (g.notas || []).forEach(t => add(t, .25 / Math.max(1, g.notas.length) * 2));
  p.notas = [...sc].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([t]) => t);
  return { p, n: nb.length, from: nb.slice(0, 3).map(([x]) => x.n) };
}
/* Parecido "de sabor": perfil (cuerpo, tanino, dulzor, acidez y toques), precio de la botella y, un poco, zona/crianza/uva */
const DIMS = ['cuerpo', 'tanino', 'dulce', 'acidez'];
const profOf = w => PF[w.id] || guessPF(w);
// precio de la botella: el que habéis puesto o, si no, el de los sitios donde lo venden
// Precio orientativo en tienda (estimado, viene en wines.json). Para los vinos que añadís vosotros, el de sus parecidos.
const ESTC = new Map();
function estPrice(w) {
  if (w.e > 0) return w.e;
  if (ESTC.has(w.id)) return ESTC.get(w.id);
  const nb = near(w, x => x.e > 0, 5), l = nb.map(([x]) => x.e).sort((a, b) => a - b);
  const v = l.length ? l[l.length >> 1] : null; ESTC.set(w.id, v); return v;
}
const ownPrice = w => { const p = PR[w.id]?.botella; if (p > 0) return p; const l = SITES.filter(x => x.w === w.id && x.pb > 0).map(x => x.pb).sort((a, b) => a - b); return l.length ? l[l.length >> 1] : null };
// el vuestro si lo habéis puesto; si no, el orientativo (est = true)
const priceInfo = w => { const o = ownPrice(w); if (o) return { v: o, est: false }; const e = estPrice(w); return e ? { v: e, est: true } : null };
const priceOf = w => priceInfo(w)?.v ?? null;
// Cómo de fiable es el precio: vuestro, comprobado en tiendas (w.f = qué día), orientativo, calculado por parecidos o marcado como equivocado
const prEst = w => ownPrice(w) ? 'tuyo' : PR[w.id]?.mal ? 'mal' : w.f ? 'ok' : w.e ? 'ori' : 'cal';
const hprHtml = w => { const pi = priceInfo(w); return pi ? `${esc(ptxt(pi))} <small>${{ tuyo: 'botella', mal: 'dudoso', ok: 'en tienda ✓', ori: 'sin comprobar', cal: 'sin comprobar' }[prEst(w)]}</small>` : '' };
const ptxt = pi => pi ? (pi.est ? '≈ ' : '') + eur(pi.v) : '';
function taste(w, x, pw) {
  if (w.id === x.id || w.c !== x.c) return null;
  const px = profOf(x); let d = 0, n = 0;
  for (const k of DIMS) { const a = pw[k], b = px[k]; if (typeof a === 'number' && typeof b === 'number') { d += Math.abs(a - b); n++ } }
  const fl = n ? 1 - Math.min(1, d / n / 30) : 0;                     // 1 = igual de cuerpo, acidez…; 0 = 30 puntos o más de diferencia de media
  const fa = new Set((pw.notas || []).map(famOf).filter(Boolean)), fb = new Set((px.notas || []).map(famOf).filter(Boolean));
  let fc = 0; fa.forEach(f => { if (fb.has(f)) fc++ });
  const nt = fa.size && fb.size ? fc / Math.max(fa.size, fb.size) : 0;  // toques de la misma familia (fruta negra, madera…)
  const pa = priceOf(w), pbi = priceInfo(x), pb = pbi?.v;
  const pr = pa && pb ? 1 - Math.min(1, Math.abs(Math.log(pa / pb)) / Math.log(2)) : null; // 1 = mismo precio; 0 = el doble o la mitad
  const base = Math.max(-1, Math.min(6, sim(w, x)));
  const score = 3 * fl + 1.5 * nt + (pr == null ? (pa ? -.3 : 0) : 2 * pr) + .35 * base + (PF[x.id] ? .2 : 0);
  return { x, score, fl, nt, pr, pb, pbi, px, real: !!PF[x.id] };
}
// Qué nota le pondría cada uno (como el «Match for You» de Vivino). Mezcla dos cosas:
//  1) los vinos MÁS parecidos que ha puntuado (los 6 primeros; el más parecido manda mucho más)
//  2) lo que le suelen gustar los de esa bodega, esa zona y ese tipo de crianza
const lvlName = w => ['joven', 'roble', 'crianza', 'reserva', 'gran reserva'][feat(w).lvl] || 'otro';
function predict(w, who) {
  const mine = all().filter(x => rt(x.id, who) && x.id !== w.id); if (mine.length < 2) return null;
  const sc = x => rt(x.id, who).s, mean = mine.reduce((a, x) => a + sc(x), 0) / mine.length;
  // (2) desviación de su media en grupos parecidos, con «encogimiento» si hay pocos vinos en el grupo
  const grp = (ok, k0) => { const l = mine.filter(ok); if (!l.length) return null; const d = l.reduce((a, x) => a + sc(x) - mean, 0) / l.length; return { d: d * l.length / (l.length + k0), n: l.length } };
  const gb = grp(x => norm(x.b) === norm(w.b), 1), gz = grp(x => x.r === w.r && x.c === w.c, 1.5), gc = grp(x => x.c === w.c, 2), gl = grp(x => x.c === w.c && lvlName(x) === lvlName(w), 2);
  const bias = (gb ? gb.d * .5 : 0) + (gz ? gz.d * (gb ? .35 : .7) : 0) + (gc && !gz ? gc.d * .6 : 0) + (gl ? gl.d * .3 : 0);
  // (1) vecinos
  const pw = PF[w.id] || localPF(w)?.p || guessPF(w);
  const nb = mine.map(x => [x, taste(w, x, pw)]).filter(([, t]) => t).map(([x, t]) => [x, t.score]).sort((a, b) => b[1] - a[1]).slice(0, 6);
  let knn = null, n = 0;
  if (nb.length) {
    const top = nb[0][1]; let a = 0, ww = 0;
    for (const [x, s] of nb) { const k = Math.exp((s - top) * 1.1); a += (sc(x) - mean) * k; ww += k; if (s >= 5) n++ }
    const c = Math.max(0, Math.min(1, (top - 3) / 3.5)); // cuánto se parece el más parecido: 0 = nada, 1 = casi igual
    knn = { d: a / ww, c };
  }
  const d = knn ? knn.d * knn.c + bias * (1 - knn.c * .5) : bias;
  return { v: Math.max(0, Math.min(10, mean + d)), n, mean, conf: n >= 3 ? 'alta' : n >= 1 || gz?.n >= 2 ? 'media' : 'baja' };
}
const pTxt = v => num(Math.round(v * 10) / 10);
function renderAna() {
  const box = $('#ana'), w = byId(st.open); if (!box || !w) return;
  const pr = ['hernan', 'baron'].filter(k => !rt(w.id, k)).map(k => [k, predict(w, k)]).filter(([, x]) => x);
  // 3 vinos parecidos de sabor y precio (uno por bodega, para que sean alternativas de verdad)
  const pw = PF[w.id] || localPF(w)?.p || guessPF(w);
  const ts = all().map(x => taste(w, x, pw)).filter(Boolean).sort((a, b) => b.score - a.score);
  const pick = [], seenB = new Set();
  for (const t of ts) { const k = norm(t.x.b); if (seenB.has(k)) continue; seenB.add(k); pick.push(t); if (pick.length === 3) break }
  if (!pr.length && !pick.length) { box.hidden = true; return }
  box.hidden = false;
  // motivos del parecido, en chips
  const why = t => {
    const r = [], lb = { cuerpo: 'cuerpo', tanino: 'tanino', acidez: 'acidez', dulce: 'dulzor' };
    const eq = DIMS.filter(k => typeof pw[k] === 'number' && typeof t.px[k] === 'number' && Math.abs(pw[k] - t.px[k]) <= 8 && (k !== 'dulce' || pw[k] > 30)).map(k => lb[k]);
    if (eq.length) r.push(`<span class="chp">${esc(eq.length > 1 ? 'Igual de ' + eq.slice(0, -1).join(', ') + ' y ' + eq.at(-1) : 'Igual de ' + eq[0])}</span>`);
    else if (t.fl >= .6) r.push('<span class="chp">Sabor parecido</span>');
    (pw.notas || []).filter(n => (t.px.notas || []).includes(n)).slice(0, 2).forEach(n => r.push(`<span class="tq ${famOf(n)}">${esc(n)}</span>`));
    if (t.pb) r.push(`<span class="chp eur">${esc(ptxt(t.pbi))}${t.pr != null && t.pr >= .7 ? ' · precio parecido' : ''}</span>`);
    return r.join('');
  };
  const pct = t => Math.max(50, Math.min(99, Math.round(40 + t.score * 7.5)));
  const ctxt = { alta: '', media: ' · aún pocos parecidos', baja: ' · con pocos datos todavía' };
  const star = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.2 6.3 6.6.2-5.2 4.1 1.9 6.4L12 15.7l-5.5 3.8 1.9-6.4-5.2-4.1 6.6-.2z"/></svg>';
  box.innerHTML = `<div class="anah"><span class="spk">${star}</span><div><h3>${pr.length ? 'Para vosotros' : 'Si os gusta este'}</h3><p>${pr.length ? 'La nota que le pondríais, según vuestros gustos' : 'Vinos con un sabor y precio parecidos'}</p></div></div>`
    + (pr.length ? `<div class="pred">${pr.map(([k, x]) => {
      const d = x.v - x.mean, yo = k === me, su = yo ? 'tu' : 'su';
      const tag = d >= .6 ? `Muy de ${su} estilo` : d >= .15 ? (yo ? 'Te pega' : 'Le pega') : d <= -.6 ? `Poco de ${su} estilo` : d <= -.15 ? `Regular para ${su} gusto` : `En ${su} media`;
      const base = x.n ? `Según ${x.n} ${x.n === 1 ? 'vino parecido' : 'vinos parecidos'} que ${yo ? 'has' : 'ha'} puntuado` : `Según ${yo ? 'tus' : 'sus'} notas (media ${pTxt(x.mean)})`;
      return `<div class="prd ${K[k]}"><div class="gauge" style="--to:${Math.round(x.v * 10)}"><span><i>≈</i><b>${pTxt(x.v)}</b></span></div><span class="who">${yo ? 'A ti' : 'A ' + P[k]}</span><span class="tagc">${tag}</span><small>${base}${ctxt[x.conf]}</small></div>` }).join('')}</div>` : '')
    + (pick.length ? `<div class="simh"><b>${pr.length ? 'Si os gusta este, probad' : 'Os pueden gustar'}</b><span>Desliza →</span></div><div class="sims">${pick.map(t => `<button type="button" class="simc" data-sim="${esc(t.x.id)}">${pic(t.x)}<span class="pct">${pct(t)}% parecido</span><span class="nm">${esc(t.x.n)}</span><span class="mt">${esc(t.x.b)} · ${esc(t.x.r)}</span><span class="chs">${why(t)}</span><span class="scs">${R[t.x.id] ? pill(t.x.id, 'hernan') + pill(t.x.id, 'baron') : '<span class="sc0">Por catar</span>'}</span></button>`).join('')}</div>` : '')
    + `<small class="anaf">Calculado en el móvil con el sabor (cuerpo, tanino, acidez, dulzor y toques), el precio y vuestras notas.</small>`;
}

// Cabecera del ordenador: cómo es el vino en una frase y sus aromas, entre la botella y la foto de la bodega
function hxHtml(w) {
  const own = PF[w.id] || localPF(w)?.p, p = own || guessPF(w); if (!p) return '';
  const l = fbFor(w).map(([k, a, b]) => [p[k] ?? 50, a, b]).filter(([v]) => Math.abs(v - 50) >= 8).sort((x, y) => Math.abs(y[0] - 50) - Math.abs(x[0] - 50)).slice(0, 3).map(([v, a, b]) => (v < 50 ? a : b).toLowerCase());
  const q = [...new Set(l)], t = q.length > 1 ? q.slice(0, -1).join(', ') + (/^h?i/.test(q.at(-1)) ? ' e ' : ' y ') + q.at(-1) : q[0] || '';
  return (t ? `<p class="hxs">${own ? 'Un vino' : 'Suele ser'} ${esc(t)}</p>` : '') + ((p.notas || []).length ? `<div class="hxn" aria-label="Aromas">${p.notas.slice(0, 5).map(n => `<span class="${famOf(n)}">${esc(n)}</span>`).join('')}</div>` : '');
}
function renderPerf() {
  { const e = $('#hx'), w = byId(st.open); if (e && w) e.innerHTML = hxHtml(w) }
  const box = $('#perf'), w = byId(st.open); if (!box || !w) return;
  const saved = PF[w.id], lp = saved || pe.edit ? null : localPF(w), p = pe.edit ? pe.draft : saved || lp?.p || guessPF(w);
  const bars = fbFor(w).map(([k, a, b]) => {
    const v = p[k] == null ? 50 : p[k];
    return pe.edit
      ? `<div class="fbe"><div class="fbl"><span>${a}</span><span>${b}</span></div><input type="range" min="0" max="100" step="1" value="${v}" data-fb="${k}" style="--p:${v}%" aria-label="${a} a ${b}"></div>`
      : `<div class="fb" style="--v:${v}"><span class="${v < 50 ? 'on' : ''}">${a}</span><i></i><span class="${v >= 50 ? 'on' : ''}">${b}</span></div>`;
  }).join('');
  const notes = (p.notas || []);
  const chips = pe.edit
    ? `<div class="tqs ed">${[...new Set(notes.concat(SUGN))].map(t => `<button type="button" class="tq ${famOf(t)}" data-tq="${esc(t)}" aria-pressed="${notes.includes(t)}">${esc(t)}</button>`).join('')}</div>
       <div class="tqadd"><input id="tqin" maxlength="30" placeholder="Otro toque (p. ej. Higo)" autocomplete="off"><button type="button" class="ghost" id="tqok">Añadir</button></div>`
    : notes.length ? `<div class="tqs">${notes.map(t => `<span class="tq ${famOf(t)}">${esc(t)}</span>`).join('')}</div>` : '';
  const busy = pe.busy[w.id];
  const src = pe.edit ? 'Mueve las barras y marca los toques que notéis.'
    : saved ? (saved.src === 'ia' ? 'Según fichas de cata y reseñas, buscado por el sumiller' : `Ajustado por ${P[saved.who] || 'vosotros'}`) + (saved.t ? ' · ' + day(saved.t) : '')
    : (lp ? `Calculado al momento con ${lp.n} ${lp.n === 1 ? 'vino parecido' : 'vinos parecidos'} (${lp.from.map(esc).join(', ')}${lp.n > 3 ? '…' : ''})` : 'Aproximado por el tipo de vino') + (busy ? ' · el sumiller lo está afinando' : '.');
  box.innerHTML = `<div class="pfh"><label>Características de sabor</label>${pe.edit ? '' : `<button type="button" class="pen" id="pfed" aria-label="Editar">${IC.pen}</button>`}</div>
    <div class="fbs${saved || pe.edit ? '' : ' est'}">${bars}</div>
    <div class="pfh2"><label>Toques</label></div>${chips}
    <small class="pfsrc${busy ? ' busy' : ''}">${src}</small>
    ${pe.edit ? `<div class="acts"><button class="btn" id="pfsave" type="button">Guardar</button><button class="ghost" id="pfcan" type="button">Cancelar</button></div><button class="lnk" id="pfai" type="button">${busy ? 'Buscando…' : 'Volver a pedírselo al sumiller'}</button>`
      : !saved && !busy ? `<button class="lnk" id="pfai" type="button">Afinar con el sumiller</button>` : ''}`;
}
function perfEvents() {
  $('#perf').addEventListener('click', e => {
    const w = byId(st.open); if (!w) return;
    const t = e.target.closest('button'); if (!t) return;
    if (t.id === 'pfed') { const s = PF[w.id] || localPF(w)?.p || guessPF(w); pe.edit = true; pe.draft = { ...s, notas: [...(s.notas || [])] }; renderPerf(); return }
    if (t.id === 'pfcan') { pe.edit = false; renderPerf(); return }
    if (t.id === 'pfai') { pe.edit = false; askPerf(w, true); return }
    if (t.dataset.tq) { const n = pe.draft.notas, v = t.dataset.tq, i = n.indexOf(v); if (i < 0) { if (n.length < 12) n.push(v) } else n.splice(i, 1); t.setAttribute('aria-pressed', String(i < 0 && n.includes(v))); return }
    if (t.id === 'tqok') { const v = $('#tqin').value.trim().replace(/\s+/g, ' ').slice(0, 30); if (v) { const cap = v[0].toUpperCase() + v.slice(1); if (!pe.draft.notas.includes(cap) && pe.draft.notas.length < 12) pe.draft.notas.push(cap); renderPerf() } return }
    if (t.id === 'pfsave') savePerf(w, pe.draft, 'mano');
  });
  $('#perf').addEventListener('input', e => { const k = e.target.dataset.fb; if (k) { pe.draft[k] = Number(e.target.value); e.target.style.setProperty('--p', e.target.value + '%') } });
  $('#perf').addEventListener('keydown', e => { if (e.target.id === 'tqin' && e.key === 'Enter') { e.preventDefault(); $('#tqok').click() } });
}
function savePerf(w, p, src) {
  if (!fs || !me) return;
  const d = { cuerpo: clamp(p.cuerpo ?? 50), tanino: w.c === 'T' ? clamp(p.tanino ?? 50) : null, dulce: clamp(p.dulce ?? 10), acidez: clamp(p.acidez ?? 50),
    notas: (p.notas || []).map(x => String(x).slice(0, 30)).filter(Boolean).slice(0, 12), src, who: me, t: Date.now() };
  PF[w.id] = d; pe.edit = false; renderPerf();
  api.setDoc(api.doc(fs, 'perfiles', w.id), d).then(() => { if (src === 'mano') toast('Perfil guardado') })
    .catch(e => { if (e?.code === 'permission-denied') toast('Falta actualizar las reglas de Firebase para guardar el perfil'); else fail(e) });
}
// Le pide al sumiller (Gemini con búsqueda en Google) el perfil del vino, en JSON
async function askPerf(w, manual) {
  const url = (CFG.chatUrl || '').trim();
  if (!url || pe.busy[w.id] || (!manual && pe.tried[w.id])) return;
  pe.busy[w.id] = 1; pe.tried[w.id] = 1; if (st.open === w.id) renderPerf();
  const tipo = COL[w.c].toLowerCase();
  const q = `Necesito el perfil de sabor del vino «${w.n}» de la bodega ${w.b} (${w.r}, ${tipo}). Busca su ficha de cata y reseñas (web de la bodega, Vivino, tiendas, guías).
Responde SOLO con un objeto JSON en una línea, sin texto antes ni después y sin markdown, con este formato:
{"cuerpo":N,"tanino":N,"dulce":N,"acidez":N,"notas":["…"]}
- cuerpo: 0 = ligero, 100 = poderoso. tanino: 0 = suave, 100 = tánico${w.c === 'T' ? '' : ' (pon null, no es tinto)'}. dulce: 0 = seco, 100 = dulce. acidez: 0 = débil, 100 = ácido. Números enteros.
- notas: de 4 a 8 toques de aroma y sabor en español, de 1 o 2 palabras y con mayúscula inicial (p. ej. "Cereza", "Tostado", "Vainilla", "Regaliz", "Fruta negra").`;
  try {
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 45000);
    const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: ctl.signal, body: JSON.stringify({ messages: [{ role: 'user', content: q }], ctx: '' }) });
    clearTimeout(to);
    const d = await r.json().catch(() => ({}));
    const m = String(d.text || '').match(/\{[\s\S]*\}/); if (!r.ok || !m) throw new Error(d.error || 'sin perfil');
    const j = JSON.parse(m[0]), okN = v => typeof v === 'number' && v >= 0 && v <= 100;
    if (!okN(j.cuerpo) || !okN(j.dulce) || !okN(j.acidez) || !Array.isArray(j.notas)) throw new Error('formato');
    const notas = j.notas.filter(x => typeof x === 'string').map(x => x.trim().replace(/\.$/, '')).filter(x => x && x.length <= 30).map(x => x[0].toUpperCase() + x.slice(1));
    delete pe.busy[w.id];
    if (PF[w.id]?.src === 'mano' && !manual) return;
    savePerf(w, { ...j, tanino: okN(j.tanino) ? j.tanino : null, notas: [...new Set(notas)] }, 'ia');
  } catch (e) {
    delete pe.busy[w.id];
    if (manual) toast(String(e?.message || '').includes('cupo') ? e.message : 'El sumiller no ha podido sacar el perfil ahora. Prueba más tarde.');
    if (st.open === w.id) renderPerf();
  }
}

/* ---------- dónde lo venden ---------- */
const sf = { open: false, lat: null, lng: null, pick: null, sess: '' };
// Enlace a Google Maps: con el id de Google va directo a la ficha del sitio; si no, busca nombre + dirección
const siteMap = s => {
  if (s.url) return s.url;
  if (s.pid) return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(s.lugar) + '&query_place_id=' + encodeURIComponent(s.pid);
  if (s.lat != null) return `https://www.google.com/maps/search/${encodeURIComponent(s.lugar + (s.dir ? ', ' + s.dir : ''))}/@${s.lat},${s.lng},17z`;
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(s.lugar + (s.dir ? ', ' + s.dir : s.zona ? ', ' + s.zona : ''));
};
/* sugerencias de sitios: primero los que ya habéis apuntado, luego los de alrededor (Google si el sumiller tiene la clave, si no OpenStreetMap) */
const geo = { pos: null, asked: false, denied: false, gOff: false, cache: new Map(), seq: 0, src: '' };
const metros = m => m == null ? '' : m < 1000 ? `a ${Math.max(10, Math.round(m / 10) * 10)} m` : `a ${num(Math.round(m / 100) / 10)} km`;
function distM(a, b, c, d) { const R = 6371e3, r = x => x * Math.PI / 180, x = Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)) }
function askGeo(then) {
  if (geo.pos || geo.asked || !navigator.geolocation) return;
  geo.asked = true;
  navigator.geolocation.getCurrentPosition(p => { geo.pos = { lat: Math.round(p.coords.latitude * 1e5) / 1e5, lng: Math.round(p.coords.longitude * 1e5) / 1e5 }; geo.cache.clear(); then?.() },
    () => { geo.denied = true; then?.() }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 600000 });
}
const normQ = x => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
function savedSug(q) {
  const n = normQ(q), seen = new Map();
  for (const s of [...SITES].sort((a, b) => b.t - a.t)) {
    const k = normQ(s.lugar); if (seen.has(k) || (n && !k.includes(n))) continue;
    seen.set(k, { name: s.lugar, dir: s.dir || s.zona, zona: s.zona, pid: s.pid, lat: s.lat, lng: s.lng, src: 'saved' });
  }
  const l = [...seen.values()];
  if (geo.pos) for (const x of l) x.m = x.lat != null ? distM(geo.pos.lat, geo.pos.lng, x.lat, x.lng) : null;
  return l.slice(0, n ? 4 : 3);
}
// "Calle Mayor, 5, 28013 Madrid, España" -> zona "Madrid"
const zonaDe = dir => {
  const parts = dir.split(',').map(x => x.trim()), cp = parts.find(x => /^\d{5}\s+\S/.test(x));
  if (cp) return cp.replace(/^\d{5}\s*/, ''); // "49800 Toro" -> Toro (el pueblo, no la provincia)
  const p = parts.filter(x => x && !/^(españa|spain)$/i.test(x) && !/^\d+$/.test(x)); return p.length ? p[p.length - 1] : '';
};
async function googleSug(q) {
  const url = (CFG.chatUrl || '').trim(); if (!url || geo.gOff || !auth?.currentUser) return null;
  try {
    const token = await auth.currentUser.getIdToken();
    if (!sf.sess) sf.sess = (crypto.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2)).replace(/[^\w-]/g, '');
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 8000);
    const r = await fetch(url.replace(/\/+$/, '') + '/places', { method: 'POST', headers: { 'content-type': 'application/json' }, signal: ctl.signal,
      body: JSON.stringify({ q, token, session: sf.sess, ...(geo.pos ? { lat: geo.pos.lat, lng: geo.pos.lng } : {}) }) });
    clearTimeout(to);
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !Array.isArray(d.items)) { geo.gOff = true; return null }
    return d.items.filter(x => typeof x?.name === 'string' && typeof x?.pid === 'string').map(x => {
      const dir = String(x.dir || '').replace(/,\s*(España|Spain)$/i, '');
      return { name: x.name.slice(0, 80), dir: dir.slice(0, 120), zona: zonaDe(dir).slice(0, 60), pid: x.pid.slice(0, 300), lat: null, lng: null, m: typeof x.m === 'number' ? x.m : null, src: 'google' };
    });
  } catch (e) { geo.gOff = true; return null }
}
const POI = new Set(['amenity', 'shop', 'tourism', 'leisure', 'craft', 'club']);
async function osmSug(q) {
  let u = 'https://photon.komoot.io/api/?limit=15&q=' + encodeURIComponent(q);
  // solo dentro de un recuadro de unos 15 km a tu alrededor (o de España si no hay ubicación): nada de bares a 5000 km
  if (geo.pos) { const { lat, lng } = geo.pos; u += `&lat=${lat}&lon=${lng}&zoom=14&location_bias_scale=0.1&bbox=${(lng - .19).toFixed(4)},${(lat - .14).toFixed(4)},${(lng + .19).toFixed(4)},${(lat + .14).toFixed(4)}` }
  else u += '&bbox=-9.6,35.9,4.4,43.9';
  const r = await fetch(u); if (!r.ok) throw new Error('HTTP ' + r.status);
  const d = await r.json();
  const l = (d.features || []).map(f => {
    const p = f.properties || {}, c = f.geometry?.coordinates || [];
    if (!p.name || typeof c[1] !== 'number') return null;
    const calle = [p.street, p.housenumber].filter(Boolean).join(' '), barrio = p.district || p.locality || '', ciudad = p.city || p.county || '';
    const lat = Math.round(c[1] * 1e5) / 1e5, lng = Math.round(c[0] * 1e5) / 1e5;
    return { name: String(p.name).slice(0, 80), dir: [calle, barrio, ciudad].filter(Boolean).join(', ').slice(0, 120), zona: [barrio, ciudad].filter(Boolean).join(', ').slice(0, 60),
      pid: '', lat, lng, m: geo.pos ? distM(geo.pos.lat, geo.pos.lng, lat, lng) : null, poi: POI.has(p.osm_key), src: 'osm' };
  }).filter(Boolean);
  let out = l.filter(x => x.poi); if (!out.length) out = l;
  // por si el servidor no respeta el recuadro: fuera lo que esté a más de 25 km (o fuera de España)
  out = out.filter(x => x.m != null ? x.m < 25000 : x.lat > 27 && x.lat < 44.5 && x.lng > -18.5 && x.lng < 4.6);
  return out.sort((a, b) => (a.m ?? 1e9) - (b.m ?? 1e9)).slice(0, 6);
}
async function placeSug(q) {
  const k = q.toLowerCase(); if (geo.cache.has(k)) return geo.cache.get(k);
  let l = await googleSug(q), src = 'google';
  if (!l) { l = await osmSug(q); src = 'osm' }
  const res = { l, src }; geo.cache.set(k, res); return res;
}
function showSug(items, note) {
  const box = $('#sug'); if (!box) return;
  if (!items.length && !note) { box.hidden = true; box.innerHTML = ''; return }
  box.innerHTML = items.map((x, i) => `<button type="button" class="sgi" role="option" data-sg="${i}"><span class="sgp">${x.src === 'saved' ? IC.pin : IC.search}</span><span class="sgt"><b>${esc(x.name)}</b><small>${esc([metros(x.m), x.src === 'saved' ? 'Ya apuntado' : '', x.dir].filter(Boolean).join(' · '))}</small></span></button>`).join('')
    + (note ? `<div class="sgn">${note}</div>` : '');
  box.hidden = false; sf.items = items;
}
let sgT;
function findSug() {
  const inp = $('#sl'); if (!inp) return;
  const q = inp.value.trim().replace(/\s+/g, ' '), mine = savedSug(q), seq = ++geo.seq;
  clearTimeout(sgT);
  if (q.length < 2) { showSug(mine, ''); return }
  showSug(mine, '<span class="sgload">Buscando sitios cerca…</span>');
  sgT = setTimeout(async () => {
    try {
      const { l, src } = await placeSug(q); if (seq !== geo.seq || !$('#sug')) return;
      const seen = new Set(mine.map(x => normQ(x.name))), more = l.filter(x => !seen.has(normQ(x.name)));
      const by = src === 'google' ? 'Sugerencias de Google Maps' : 'Sugerencias de © OpenStreetMap';
      const where = geo.pos ? 'cerca de ti' : geo.denied ? 'en España (activa la ubicación para ver los de cerca)' : 'en España';
      showSug([...mine, ...more], more.length ? `${by} · ${where}` : `No encuentro «${esc(q)}» ${where} en la lista. Búscalo en el mapa de Google de abajo.`);
    } catch (e) { if (seq === geo.seq) showSug(mine, 'No se pueden buscar sitios ahora. Puedes escribirlo a mano.') }
  }, 280);
}
/* mapa de Google dentro del formulario y enlace compartido desde la app de Google Maps */
const MAPS_RE = /https?:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps|(?:www\.|maps\.)?google\.[a-z.]{2,6}\/maps|maps\.google\.[a-z.]{2,6})[^\s"'<>]*/i;
const MAPS_OK = /^https:\/\/(maps[.]app[.]goo[.]gl|goo[.]gl\/maps|(www[.]|maps[.])?google[.](com|es|[a-z]{2}|com[.][a-z]{2}|co[.][a-z]{2})\/maps|maps[.]google[.](com|es|[a-z]{2}|com[.][a-z]{2}|co[.][a-z]{2}))([\/?#][^\s"'<>]*)?$/;
function parseMaps(txt) {
  const m = String(txt || '').match(MAPS_RE); if (!m) return null;
  let url = m[0].replace(/^http:/i, 'https:').replace(/[).,;]+$/, '');
  if (url.length > 300) url = url.split('?')[0];
  if (url.length > 300) url = url.replace(/\/data=.*$/, '');
  if (url.length > 300 || !MAPS_OK.test(url)) return null;
  const rest = String(txt).replace(m[0], '\n').split(/\n|\s·\s/).map(x => x.trim()).filter(x => x && !/^https?:/i.test(x));
  let name = rest[0] || '', dir = rest[1] || '', lat = null, lng = null;
  const pl = url.match(/\/maps\/place\/([^/@?]+)/); if (!name && pl) { try { name = decodeURIComponent(pl[1].replace(/\+/g, ' ')) } catch (e) { } }
  const c = url.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (c) { lat = Math.round(Number(c[1]) * 1e5) / 1e5; lng = Math.round(Number(c[2]) * 1e5) / 1e5 }
  return { url, name: name.slice(0, 80), dir: dir.replace(/,\s*(España|Spain)$/i, '').slice(0, 120), lat, lng };
}
function mapQuery() {
  const q = ($('#sl')?.value || '').trim(), z = ($('#sz')?.value || '').trim();
  if (sf.pick?.lat != null) return { q: sf.pick.name, lat: sf.pick.lat, lng: sf.pick.lng, z: 17 };
  if (geo.pos) return { q: q || 'bares y restaurantes', lat: geo.pos.lat, lng: geo.pos.lng, z: 15 };
  return { q: [q, z].filter(Boolean).join(', ') || 'bares y restaurantes, ' + (z || 'España'), z: q || z ? 14 : 5 };
}
const mapEmbed = m => `https://www.google.com/maps?q=${encodeURIComponent(m.lat != null ? m.q + ' near ' + m.lat + ',' + m.lng : m.q)}${m.lat != null ? `&ll=${m.lat},${m.lng}` : ''}&z=${m.z}&hl=es&output=embed`;
const mapOpen = m => m.lat != null ? `https://www.google.com/maps/search/${encodeURIComponent(m.q)}/@${m.lat},${m.lng},${m.z}z` : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(m.q);
let mapT;
function updMap(now) {
  clearTimeout(mapT);
  mapT = setTimeout(() => {
    const f = $('#smapf'), a = $('#sopen'); if (!f) return;
    const m = mapQuery(), src = mapEmbed(m);
    if (f.dataset.src !== src) { f.dataset.src = src; f.src = src }
    if (a) a.href = mapOpen(m);
  }, now ? 0 : 700);
}
function setLink(x) {
  sf.link = x;
  const b = $('#slink'); if (!b) return;
  if (!x) { b.hidden = true; b.innerHTML = ''; return }
  if (x.name && (!$('#sl').value.trim() || !sf.pick)) $('#sl').value = x.name;
  if (x.dir) { sf.pick = { name: $('#sl').value.trim(), dir: x.dir, zona: zonaDe(x.dir), lat: x.lat, lng: x.lng, pid: '' }; if (!$('#sz').value.trim()) $('#sz').value = zonaDe(x.dir).slice(0, 60) }
  if (x.lat != null) { sf.lat = x.lat; sf.lng = x.lng }
  b.hidden = false;
  b.innerHTML = `<span>✓ Enlace de Google Maps puesto: al tocar el sitio se abrirá justo ahí.</span><button type="button" class="lnk" id="sunlink">Quitar</button>`;
  $('#surlw').hidden = true; updMap(true);
}
function pickSug(x) {
  sf.pick = x;
  $('#sl').value = x.name; if (x.zona) $('#sz').value = x.zona;
  if (x.lat != null) { sf.lat = x.lat; sf.lng = x.lng }
  $('#sug').hidden = true; updMap(true);
  const pk = $('#spick'); if (pk) { pk.hidden = false; pk.innerHTML = `${IC.pin}<span>${esc(x.dir || x.zona || 'Sitio elegido')}</span>` }
  const g = $('#sgeo'); if (g) g.hidden = x.lat != null || !!x.pid;
}
function renderSit() {
  const box = $('#sit'), w = byId(st.open); if (!box || !w) return;
  const l = SITES.filter(s => s.w === w.id).sort((a, b) => b.t - a.t);
  const zonas = [...new Set(SITES.map(s => s.zona).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
  box.innerHTML = `<label>Dónde lo venden</label>
    ${l.length ? `<div class="sits">${l.map(s => `<div class="sitr"><a class="sitm" href="${esc(siteMap(s))}" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true">${IC.pin}</a>
      <a class="sitx" href="${esc(siteMap(s))}" target="_blank" rel="noopener" aria-label="${esc(s.lugar)}: abrir en Google Maps"><b>${esc(s.lugar)}</b>${s.dir || s.zona ? `<small>${esc(s.dir || s.zona)}</small>` : ''}
      <div class="sitt">${s.copa ? `<span class="tg copa">Copa${s.pc != null ? ' · ' + eur(s.pc) : ''}</span>` : ''}${s.botella ? `<span class="tg bot">Botella${s.pb != null ? ' · ' + eur(s.pb) : ''}</span>` : ''}</div>
      <small class="sitw">${esc(P[s.who] || '')} · ${day(s.t)} · <u>Ver en el mapa</u></small></a>
      <button type="button" class="sitdel" data-sdel="${esc(s.id)}" aria-label="Quitar ${esc(s.lugar)}">${IC.del}</button></div>`).join('')}</div>`
      : `<small class="mt0">Aún no habéis apuntado ningún sitio. Cuando lo veáis en un bar o una tienda, añadidlo aquí.</small>`}
    ${sf.open ? `<form class="sitf" id="sitf" novalidate>
      <div class="fld sfind"><label class="lb" for="sl">Sitio</label><input id="sl" maxlength="80" placeholder="Escribe: bar, restaurante, vinoteca…" autocomplete="off" autocapitalize="sentences" enterkeyhint="search" role="combobox" aria-autocomplete="list" aria-controls="sug" required>
        <div class="sug" id="sug" role="listbox" hidden></div><div class="spick" id="spick" hidden></div></div>
      <div class="smap"><iframe id="smapf" title="Mapa de Google Maps" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe></div>
      <div class="smacts"><a class="ghost sm" id="sopen" href="https://www.google.com/maps" target="_blank" rel="noopener">Abrir en Google Maps ↗</a><button type="button" class="ghost sm" id="spaste">Pegar enlace de Maps</button></div>
      <small class="shelp">¿No sale en la lista? Búscalo en el mapa, tócalo, y en la app de Google Maps pulsa <b>Compartir → Copiar</b>. Vuelve aquí y pulsa «Pegar enlace de Maps».</small>
      <div class="fld" id="surlw" hidden><label class="lb" for="surl">Enlace de Google Maps</label><input id="surl" inputmode="url" autocomplete="off" placeholder="Mantén pulsado aquí y elige Pegar"></div>
      <div class="spick slink" id="slink" hidden></div>
      <div class="fld"><label class="lb" for="sz">Ciudad o barrio (opcional)</label><input id="sz" list="sitz" maxlength="60" placeholder="Ej. Madrid, Chamberí" autocomplete="off"><datalist id="sitz">${zonas.map(k => `<option value="${esc(k)}">`).join('')}</datalist></div>
      <div class="sopt"><label class="tgl"><input type="checkbox" id="scopa" checked><span>En copa</span></label><input id="spc" inputmode="decimal" placeholder="€ copa" autocomplete="off" aria-label="Precio de la copa"></div>
      <div class="sopt"><label class="tgl"><input type="checkbox" id="sbot"><span>La botella</span></label><input id="spb" inputmode="decimal" placeholder="€ botella" autocomplete="off" aria-label="Precio de la botella"></div>
      <button type="button" class="lnk" id="sgeo">${sf.lat != null ? '📍 Ubicación guardada · quitar' : '📍 Estoy aquí: guardar mi ubicación'}</button>
      <label class="tgl sumc"><input type="checkbox" id="scp" checked><span>Me lo he tomado aquí<small>Suma una copa en «Lo más bebido», con este sitio</small></span></label>
      <small id="serr" class="err"></small>
      <div class="acts"><button class="btn" type="submit">Guardar sitio</button><button class="ghost" type="button" id="scan">Cancelar</button></div>
    </form>` : `<div class="acts"><button class="ghost" type="button" id="sadd">+ Añadir sitio</button></div>`}`;
}
function sugEvents() {
  const inp = $('#sl'); if (!inp) return;
  inp.addEventListener('focus', () => { askGeo(() => { if (document.activeElement === inp) findSug() }); findSug() });
  inp.addEventListener('input', () => {
    if (sf.pick && inp.value.trim() !== sf.pick.name) { sf.pick = null; const pk = $('#spick'); if (pk) pk.hidden = true; const g = $('#sgeo'); if (g) g.hidden = false }
    findSug(); updMap();
  });
  $('#sz').addEventListener('input', () => updMap());
  $('#surl').addEventListener('input', e => { const x = parseMaps(e.target.value); if (x) setLink(x); else if (e.target.value.trim()) $('#serr').textContent = 'Eso no parece un enlace de Google Maps.' });
  updMap(true); askGeo(() => updMap(true));
  inp.addEventListener('keydown', e => { if (e.key === 'Escape') $('#sug').hidden = true; if (e.key === 'Enter') { e.preventDefault(); inp.blur() } });
  inp.addEventListener('blur', () => setTimeout(() => { const b = $('#sug'); if (b && !b.contains(document.activeElement)) b.hidden = true }, 180));
  // que tocar una sugerencia no cierre el teclado antes de elegirla
  $('#sug').addEventListener('pointerdown', e => e.preventDefault());
}
function sitEvents() {
  $('#sit').addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.id === 'sadd') { sf.open = true; sf.lat = sf.lng = null; sf.pick = null; sf.link = null; sf.sess = ''; renderSit(); sugEvents(); setTimeout(() => $('#sl')?.focus(), 50); return }
    if (t.id === 'scan') { sf.open = false; renderSit(); return }
    if (t.id === 'sunlink') { sf.link = null; setLink(null); return }
    if (t.id === 'spaste') {
      $('#serr').textContent = '';
      const manual = () => { $('#surlw').hidden = false; $('#surl').focus() };
      if (!navigator.clipboard?.readText) { manual(); return }
      navigator.clipboard.readText().then(txt => { const x = parseMaps(txt); if (x) { setLink(x); toast('Enlace de Google Maps puesto') } else { manual(); toast('No hay un enlace de Google Maps copiado') } }, manual);
      return;
    }
    if (t.dataset.sg != null) { const x = sf.items?.[Number(t.dataset.sg)]; if (x) pickSug(x); return }
    if (t.id === 'sgeo') {
      if (sf.lat != null) { sf.lat = sf.lng = null; t.textContent = '📍 Estoy aquí: guardar mi ubicación'; return }
      if (!navigator.geolocation) { toast('Este móvil no deja usar la ubicación'); return }
      t.textContent = 'Buscando dónde estás…';
      navigator.geolocation.getCurrentPosition(p => { sf.lat = Math.round(p.coords.latitude * 1e5) / 1e5; sf.lng = Math.round(p.coords.longitude * 1e5) / 1e5; t.textContent = '📍 Ubicación guardada · quitar' },
        () => { t.textContent = '📍 Estoy aquí: guardar mi ubicación'; toast('No se ha podido saber dónde estás (revisa el permiso de ubicación)') }, { enableHighAccuracy: true, timeout: 15000 });
      return;
    }
    if (t.dataset.sdel) {
      if (t.dataset.sure !== '1') { t.dataset.sure = '1'; t.classList.add('sure'); setTimeout(() => { t.dataset.sure = ''; t.classList.remove('sure') }, 2500); toast('Toca otra vez para quitarlo'); return }
      const id = t.dataset.sdel; SITES = SITES.filter(s => s.id !== id); renderSit();
      api.deleteDoc(api.doc(fs, 'sitios', id)).catch(fail);
    }
  });
  $('#sit').addEventListener('submit', e => {
    e.preventDefault();
    const w = byId(st.open); if (!w || !fs || !me) return;
    const lugar = $('#sl').value.trim().replace(/\s+/g, ' '), zona = $('#sz').value.trim().replace(/\s+/g, ' ');
    const copa = $('#scopa').checked, botella = $('#sbot').checked, pc = parseEur($('#spc').value), pb = parseEur($('#spb').value);
    const err = t => { $('#serr').textContent = t };
    if (!lugar) return err('Pon el nombre del sitio.');
    if (!copa && !botella) return err('Marca si lo venden en copa, la botella o las dos.');
    if (Number.isNaN(pc) || Number.isNaN(pb)) return err('Revisa los precios (por ejemplo 4,50).');
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    const d = { w: w.id, lugar: lugar.slice(0, 80), zona: zona.slice(0, 60), copa, botella, pc: copa ? pc : null, pb: botella ? pb : null, who: me, t: Date.now() };
    if (sf.lat != null) { d.lat = sf.lat; d.lng = sf.lng }
    const pk = sf.pick && sf.pick.name === lugar ? sf.pick : null;
    if (pk?.pid) d.pid = pk.pid;
    if (pk?.dir) d.dir = pk.dir.slice(0, 120);
    if (sf.link?.url && MAPS_OK.test(sf.link.url)) d.url = sf.link.url;
    sf.sess = '';
    const sum = $('#scp')?.checked ? copaAuto(w.id, { lugar: d.lugar, dir: d.dir || d.zona, lat: d.lat ?? null, lng: d.lng ?? null }) : '';
    SITES.push({ id, ...d }); sf.open = false; renderSit(); toast('Sitio guardado' + copaTx(sum));
    api.setDoc(api.doc(fs, 'sitios', id), d).catch(e => { if (e?.code === 'permission-denied') toast('Falta actualizar las reglas de Firebase para guardar sitios'); else fail(e) });
  });
}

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

/* ---------- copia de seguridad en Excel (.xlsx hecho a mano, sin librerías) ---------- */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 } return t })();
const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0 };
function zip(files) {
  const te = new TextEncoder(), parts = [], cen = []; let off = 0;
  const d = new Date(), dt = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xFFFF, dd = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xFFFF;
  for (const [name, text] of files) {
    const nb = te.encode(name), data = te.encode(text), crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint16(10, dt, true); h.setUint16(12, dd, true);
    h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nb.length, true); h.setUint16(28, 0, true);
    parts.push(h.buffer, nb, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true); c.setUint16(12, dt, true); c.setUint16(14, dd, true);
    c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nb.length, true); c.setUint32(42, off, true);
    cen.push(c.buffer, nb); off += 30 + nb.length + data.length;
  }
  const size = cen.reduce((a, x) => a + (x.byteLength ?? x.length), 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...cen, e.buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
const xe = v => String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const colL = n => { let s = ''; n++; while (n) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = (n - m - 1) / 26 } return s };
const xdate = t => (t - new Date(t).getTimezoneOffset() * 60000) / 864e5 + 25569;
// Cada columna: [título, ancho, tipo] con tipo: txt | num | eur | fecha | link
function sheetXml(cols, rows) {
  const cell = (v, c, r) => {
    const ref = colL(c) + r, ty = cols[c][2];
    if (v == null || v === '') return '';
    if (ty === 'num' && typeof v === 'number') return `<c r="${ref}" s="5"><v>${v}</v></c>`;
    if (ty === 'eur' && typeof v === 'number') return `<c r="${ref}" s="3"><v>${v}</v></c>`;
    if (ty === 'fecha' && typeof v === 'number') return `<c r="${ref}" s="2"><v>${xdate(v)}</v></c>`;
    if (ty === 'link') return `<c r="${ref}" s="6" t="str"><f>HYPERLINK("${xe(String(v).replace(/"/g, '""'))}","Abrir en Google Maps")</f><v>Abrir en Google Maps</v></c>`;
    return `<c r="${ref}" s="4" t="inlineStr"><is><t xml:space="preserve">${xe(v)}</t></is></c>`;
  };
  const head = `<row r="1">${cols.map((c, i) => `<c r="${colL(i)}1" s="1" t="inlineStr"><is><t>${xe(c[0])}</t></is></c>`).join('')}</row>`;
  const body = rows.map((r, j) => `<row r="${j + 2}">${r.map((v, i) => cell(v, i, j + 2)).join('')}</row>`).join('');
  const last = colL(cols.length - 1) + (rows.length + 1);
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">`
    + `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
    + `<cols>${cols.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c[1]}" customWidth="1"/>`).join('')}</cols>`
    + `<sheetData>${head}${body}</sheetData>${rows.length ? `<autoFilter ref="A1:${last}"/>` : ''}</worksheet>`;
}
function xlsx(sheets) {
  const st = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy hh:mm"/><numFmt numFmtId="165" formatCode="#,##0.00 &quot;€&quot;"/></numFmts>
<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><u/><sz val="11"/><color rgb="FF1155CC"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF6B1730"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="7"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"><alignment vertical="center"/></xf><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"><alignment vertical="top"/></xf><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"><alignment vertical="top"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="2" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"><alignment vertical="top"/></xf><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"><alignment vertical="top"/></xf></cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  const files = [
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((x, i) => `<sheet name="${xe(x.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><definedNames>${sheets.map((x, i) => x.rows.length ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${xe(x.name)}'!$A$1:$${colL(x.cols.length - 1)}$${x.rows.length + 1}</definedName>` : '').join('')}</definedNames></workbook>`],
    ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', st],
    ...sheets.map((x, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(x.cols, x.rows)])
  ];
  return zip(files);
}
function backupSheets() {
  const ws = all(), tipo = w => COL[w.c] || '', r = (id, who) => rt(id, who) || {};
  const rated = ws.filter(w => R[w.id]).sort((a, b) => (avg(b.id) ?? 0) - (avg(a.id) ?? 0));
  const pf = PF, src = { ia: 'Sumiller', mano: 'A mano' };
  return [
    { name: 'Notas', cols: [['Vino', 34], ['Bodega', 24], ['Zona', 18], ['Tipo', 9], ['Media', 8, 'num'], ['Nota Hernán', 11, 'num'], ['Añada Hernán', 11], ['Notas de cata Hernán', 44], ['Fecha Hernán', 16, 'fecha'], ['Nota Baron', 11, 'num'], ['Añada Baron', 11], ['Notas de cata Baron', 44], ['Fecha Baron', 16, 'fecha']],
      rows: rated.map(w => { const h = r(w.id, 'hernan'), b = r(w.id, 'baron'); return [w.n, w.b, w.r, tipo(w), avg(w.id) != null ? r2(avg(w.id)) : null, h.s, h.y, h.note, h.t || null, b.s, b.y, b.note, b.t || null] }) },
    { name: 'Dónde lo venden', cols: [['Vino', 30], ['Bodega', 22], ['Sitio', 26], ['Dirección o zona', 34], ['En copa', 9], ['Precio copa', 12, 'eur'], ['Botella', 9], ['Precio botella', 13, 'eur'], ['Apuntado por', 13], ['Fecha', 16, 'fecha'], ['Mapa', 22, 'link']],
      rows: SITES.slice().sort((a, b) => b.t - a.t).map(x => { const w = byId(x.w); return [w?.n || x.w, w?.b || '', x.lugar, x.dir || x.zona, x.copa ? 'Sí' : 'No', x.pc, x.botella ? 'Sí' : 'No', x.pb, P[x.who] || '', x.t || null, siteMap(x)] }) },
    { name: 'Pendientes', cols: [['Tipo', 9], ['Vino o bodega', 34], ['Bodega / zona', 26], ['Quién', 10], ['Nota', 40], ['Apuntado el', 16, 'fecha'], ['Estado', 22]],
      rows: PEN.slice().sort((a, b) => a.k.localeCompare(b.k) || b.t - a.t).map(x => { const w = x.k === 'v' ? byId(x.ref) : null, bo = x.k === 'b' ? bodegas().find(o => o.b === x.ref) : null;
        return [x.k === 'v' ? 'Vino' : 'Bodega', w ? w.n : x.ref, w ? `${w.b} · ${w.r}` : bo?.zone || '', P[x.who], x.nota, x.t || null, x.k === 'v' ? (w && rt(w.id, x.who) ? 'Probado' : 'Por probar') : x.hecho ? 'Visitada el ' + day(x.hecho) : 'Por visitar'] }) },
    { name: 'Copas', cols: [['Fecha', 16, 'fecha'], ['Quién', 10], ['Vino', 34], ['Bodega', 24], ['Zona', 18], ['Copas', 9, 'num'], ['Dónde', 26], ['Dirección', 34]],
      rows: COPAS.map(x => { const w = cpW(x.w); return [x.t, P[x.who], w?.n || x.w, w?.b || '', w?.r || '', x.n, cpSitio(x), x.dir] }) },
    { name: 'Perfiles de sabor', cols: [['Vino', 34], ['Bodega', 24], ['Cuerpo (0-100)', 13, 'num'], ['Tanino (0-100)', 13, 'num'], ['Dulzor (0-100)', 13, 'num'], ['Acidez (0-100)', 13, 'num'], ['Toques', 50], ['Hecho por', 12]],
      rows: Object.entries(pf).map(([id, x]) => { const w = byId(id); return w ? [w.n, w.b, x.cuerpo, x.tanino, x.dulce, x.acidez, (x.notas || []).join(', '), src[x.src] || ''] : null }).filter(Boolean).sort((a, b) => a[0].localeCompare(b[0], 'es')) },
    { name: 'Bodegas', cols: [['Bodega', 30], ['Zona', 20], ['Vinos en la lista', 15, 'num'], ['Probados', 10, 'num'], ['Media Hernán', 13, 'num'], ['Media Baron', 13, 'num']],
      rows: bodegas().sort((a, b) => a.b.localeCompare(b.b, 'es')).map(o => [o.b, o.zone, o.ws.length, o.rated, o.h != null ? r2(o.h) : null, o.bb != null ? r2(o.bb) : null]) },
    { name: 'Catálogo completo', cols: [['Vino', 34], ['Bodega', 24], ['Zona', 18], ['Tipo', 9], ['Añadido por vosotros', 12], ['Precio copa', 12, 'eur'], ['Precio botella', 13, 'eur'], ['Precio orientativo en tienda', 16, 'eur'], ['Estado del precio', 24], ['Nota Hernán', 11, 'num'], ['Nota Baron', 11, 'num']],
      rows: ws.slice().sort((a, b) => a.b.localeCompare(b.b, 'es') || a.n.localeCompare(b.n, 'es')).map(w => [w.n, w.b, w.r, tipo(w), w.u ? 'Sí' : '', PR[w.id]?.copa ?? null, PR[w.id]?.botella ?? null, estPrice(w), { tuyo: 'Vuestro', mal: 'Dudoso', ok: w.f ? 'Comprobado el ' + fmtF(w.f) : '', ori: 'Sin comprobar', cal: 'Sin comprobar' }[prEst(w)], r(w.id, 'hernan').s, r(w.id, 'baron').s]) },
  ];
}
$('#backup')?.addEventListener('click', async () => {
  if (!me || !fs) { toast('Primero inicia sesión'); return }
  const b = $('#backup'); b.disabled = true;
  try {
    const f = new Date(), name = `La Cava - copia ${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}.xlsx`;
    const blob = xlsx(backupSheets()), file = new File([blob], name, { type: blob.type });
    // En iPhone la descarga directa no funciona bien desde la app instalada: se usa Compartir (Guardar en Archivos, WhatsApp, correo…)
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (ios && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: name }) } catch (e) { if (e?.name !== 'AbortError') throw e }
    } else {
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000); toast('Copia descargada');
    }
  } catch (e) { fail(e) } finally { b.disabled = false }
});

/* ---------- vista ---------- */
// La barra de pestañas solo se recoloca cuando cambia la pestaña, nunca porque lleguen datos,
// y nunca mientras el dedo la está moviendo (antes volvía al principio al arrancar la app)
let tabAt = '', tabTouch = 0;
{ const t = $('#tabs'); if (t) { for (const ev of ['touchstart', 'pointerdown', 'wheel']) t.addEventListener(ev, () => { tabTouch = Date.now() }, { passive: true }); t.addEventListener('scroll', () => { if (Date.now() - tabTouch < 1500) tabTouch = Date.now() }, { passive: true }) } }
// En ordenador: la rueda del ratón mueve la barra de lado, se puede arrastrar con el ratón y se ve difuminado el lado que tiene más pestañas
{ const t = $('#tabs'); if (t) {
  const edge = () => { const o = t.scrollWidth - t.clientWidth > 2; t.classList.toggle('ovl', o && t.scrollLeft > 2); t.classList.toggle('ovr', o && t.scrollLeft < t.scrollWidth - t.clientWidth - 2) };
  t.addEventListener('scroll', edge, { passive: true }); addEventListener('resize', edge); setTimeout(edge, 300); new ResizeObserver(edge).observe(t);
  t.addEventListener('wheel', e => { if (t.scrollWidth <= t.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; e.preventDefault(); t.scrollLeft += e.deltaY }, { passive: false });
  let dx = null, moved = false;
  t.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || t.scrollWidth <= t.clientWidth) return; dx = { x: e.clientX, l: t.scrollLeft }; moved = false });
  addEventListener('pointermove', e => { if (dx && !(e.buttons & 1)) dx = null; if (!dx) return; const d = e.clientX - dx.x; if (Math.abs(d) > 5) moved = true; if (moved) t.scrollLeft = dx.l - d });
  addEventListener('pointercancel', () => { dx = null }); addEventListener('pointerup', () => { if (dx) setTimeout(() => { moved = false }, 0); dx = null });
  t.addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false } }, true);
} }
// Nombre, dibujo y resumen de cada página
const MI = {
  probados: ['Probados', '<path d="M8 3h8l-1 7a3 3 0 0 1-6 0z"/><path d="M12 13v7M8.5 20.5h7"/>', () => { const n = all().filter(w => rt(w.id, me || 'hernan')).length; return n ? `${n} ${n === 1 ? 'vino puntuado' : 'vinos puntuados'}` : 'Lo que ya habéis catado' }],
  copas: ['Lo más bebido', '<path d="M7 3h10c.8 5 .3 11-5 11S6.200 8 7 3z"/><path d="M6.800 8h10.400M12 14v7M8.500 21h7"/>', () => { const n = copasDe(mesDe(Date.now())).n; return n ? `${cuantas(n)} este mes` : 'Vuestras copas y el resumen del mes' }],
  pasaporte: ['Pasaporte', '<rect x="5" y="3.5" width="14" height="17" rx="2.2"/><circle cx="12" cy="11" r="3.4"/><path d="M8.6 11h6.8M12 7.6c1 1 1.4 2.2 1.4 3.4s-.4 2.4-1.4 3.4c-1-1-1.4-2.2-1.4-3.4s.4-2.4 1.4-3.4zM9 17.5h6"/>', () => { const n = pasStamped(me || 'hernan').size; return n ? `${n} ${n === 1 ? 'vino sellado' : 'vinos sellados'}` : 'Todos los vinos que has probado' }],
  casa: ['Mi bodega', '<path d="M4 11.5 12 5l8 6.5"/><path d="M6.5 10v9.5h11V10"/><path d="M10 19.5v-5h4v5"/>', () => { const n = CASA.filter(x => x.who === me).reduce((a, x) => a + x.n, 0); return n ? `${n} ${n === 1 ? 'botella' : 'botellas'} en tu bodega` : 'Las botellas que tienes guardadas' }],
  pendientes: ['Pendientes', '<path d="M12 4.5l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L4.8 9.8l5-.7z"/>', () => { const n = PEN.filter(x => !x.hecho).length; return n ? `${n} por probar o visitar` : 'Vinos y bodegas por probar' }],
  planes: ['Planes', '<path d="M4 7h16M4 12h16M4 17h10"/><circle cx="18" cy="17" r="2.2"/>', () => 'Qué abro hoy y ruta de bodegas']
};
// Lo mismo para las páginas de las pestañas: en el ordenador salen todas en el panel de la izquierda
const nW = f => () => { const n = all().filter(f).length; return n === 1 ? '1 vino' : `${n} vinos` };
const VID = '<path d="M9.5 3h5M10.5 3v5.2c0 1.3-2.7 1.9-2.7 4.8v6.5A1.5 1.5 0 0 0 9.300 21h5.400a1.500 1.500 0 0 0 1.500-1.500V13c0-2.900-2.700-3.500-2.700-4.800V3"/>';
const COPA = '<path d="M7.500 3h9l-.7 6.200a3.830 3.830 0 0 1-7.600 0z"/><path d="M12 12.600V20M8.500 20.500h7"/>';
const NI = {
  todos: ['Todos los vinos', '<rect x="4" y="4" width="6.500" height="6.500" rx="1.600"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="1.600"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1.600"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1.600"/>', nW(() => true)],
  bodegas: ['Bodegas', '<path d="M3.500 20.500V10L12 4l8.500 6v10.500z"/><path d="M8.500 20.500v-6a3.500 3.500 0 0 1 7 0v6"/>', () => new Set(all().map(w => w.b)).size + ' bodegas'],
  ribera: ['Ribera del Duero', VID, nW(w => w.r === 'Ribera del Duero')],
  rioja: ['Rioja', VID, nW(w => w.r === 'Rioja')],
  blancos: ['Blancos', COPA, nW(w => w.c === 'B')],
  rosados: ['Rosados', COPA, nW(w => w.c === 'R')],
  ranking: ['Ranking', '<path d="M4.500 20.500V13h4.500v7.500M9.700 20.500V6h4.600v14.500M15 20.500V10h4.500v10.500"/>', () => 'Vuestros vinos y bodegas mejor valorados']
};
// Las cuatro secciones del menú y lo que hay dentro de cada una
const GRP = {
  vinos: ['Vinos', { todos: 'Todos', bodegas: 'Bodegas', ribera: 'Ribera', rioja: 'Rioja', blancos: 'Blancos', rosados: 'Rosados' }],
  casa: ['Mi bodega', { casa: 'Mi bodega' }],
  planes: ['Planes', { planes: 'Qué abro y ruta', pendientes: 'Pendientes' }],
  nosotros: ['Nosotros', { ranking: 'Ranking', copas: 'Lo más bebido', probados: 'Probados', pasaporte: 'Pasaporte' }]
};
const grpDe = k => Object.keys(GRP).find(g => k in GRP[g][1]), ORDEN = Object.values(GRP).flatMap(g => Object.keys(g[1])), ultSub = {}; // ultSub: la última página abierta de cada sección, para volver a ella
function navRender() {
  const g = grpDe(st.tab), m = $('#main4'), t = $('#tabs'), sub = Object.entries(GRP[g][1]); ultSub[g] = st.tab;
  const h = Object.entries(GRP).map(([k, [n, s]]) => `<a href="#${ultSub[k] || Object.keys(s)[0]}"${k === g ? ' aria-current="true"' : ''}>${n}</a>`).join('');
  if (m && m._h !== h) { m._h = h; m.innerHTML = h }
  if (t && t.dataset.g !== g) { t.dataset.g = g; t.innerHTML = sub.map(([k, n]) => `<a href="#${k}">${n}</a>`).join(''); t.hidden = sub.length < 2; t.scrollLeft = 0; tabAt = '' }
}
const svgI = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const LIBRA = '<path d="M12 4.500V20M7.500 20h9M4.500 7.500 12 6l7.500 1.500M4.500 7.500 2 13.500a2.700 2.700 0 0 0 5 0zM19.500 7.500 17 13.500a2.700 2.700 0 0 0 5 0z"/>';
const DESK = matchMedia('(min-width:1000px)');
function sideRender() {
  const n = $('#side'); if (!n || !DESK.matches) return;
  const a = k => { const [t, ic] = NI[k] || MI[k]; return `<a href="#${k}"${st.tab === k ? ' aria-current="page"' : ''}>${svgI(ic)}<span>${t}</span></a>` };
  const h = [['Vinos', 'vinos'], ['Mi bodega y planes', 'casa', 'planes'], ['Nosotros', 'nosotros']].map(([t, ...g]) => `<p>${t}</p>` + g.flatMap(k => Object.keys(GRP[k][1])).map(a).join('')).join('');
  if (n._h !== h) { n._h = h; n.innerHTML = h }
}
DESK.addEventListener('change', () => { sideRender(); azShow() });
// píldora que se desliza hasta la pestaña activa
function glide(now) {
  const t = $('#tabs'), a = t?.querySelector('[aria-current=page]'); if (!t) return;
  let g = t.querySelector('.glide');
  if (!a) { if (g) g.style.opacity = '0'; return } else if (g) g.style.opacity = ''; if (!g) { g = document.createElement('i'); g.className = 'glide'; g.setAttribute('aria-hidden', 'true'); t.prepend(g); t.classList.add('glid'); now = true }
  if (now) g.style.transition = 'none';
  g.style.width = a.offsetWidth + 'px'; g.style.transform = `translateX(${a.offsetLeft}px)`;
  if (now) { void g.offsetWidth; g.style.transition = '' }
}
addEventListener('resize', () => glide(true));
document.fonts?.ready.then(() => glide(true));
/* ---------- ordenador: índice A-Z, volver arriba y teclado ---------- */
let azL = null, azN = 0; // nombres de bodega de la página, en el orden en que salen
const az1 = b => { const c = norm(b)[0] || '#'; return /[a-z]/.test(c) ? c.toUpperCase() : '#' };
function azShow() {
  const n = $('#az'); if (!n) return; const l = azL && DESK.matches ? [...new Set(azL.map(az1))] : [];
  n.hidden = l.length < 6; const h = l.map(c => `<button type="button" data-az="${c}" aria-label="Ir a la ${c}">${c}</button>`).join(''); if (n._h !== h) { n._h = h; n.innerHTML = h }
  if (!n.hidden) azMark();
}
function azMark() {
  const m = document.querySelector('main').getBoundingClientRect(), e = document.elementFromPoint(m.left + 70, 215)?.closest('.grp,.gcard,.bcard');
  const g = e?.matches('.gcard') ? e.previousElementSibling : e, c = g?.dataset?.bod ? az1(g.dataset.bod) : null; if (!c) return;
  document.querySelectorAll('#az button').forEach(b => b.classList.toggle('on', b.dataset.az === c));
}
addEventListener('scroll', () => { if (!DESK.matches || azN) return; azN = requestAnimationFrame(() => { azN = 0; $('#totop')?.classList.toggle('in', scrollY > 900); if ($('#az') && !$('#az').hidden) azMark() }) }, { passive: true });
// de un sitio a otro: deslizando si está cerca; si está lejos, directo y con un fundido (nadie quiere ver pasar 700 vinos)
function glideTo(y) {
  y = Math.max(0, y); if (Math.abs(y - scrollY) < 2600) { scrollTo({ top: y, behavior: 'smooth' }); return }
  scrollTo(0, y); document.querySelector('main').animate?.([{ opacity: .15 }, { opacity: 1 }], { duration: 280, easing: 'ease-out' });
}
$('#totop')?.addEventListener('click', () => glideTo(0));
$('#az')?.addEventListener('click', e => { const c = e.target.closest('[data-az]')?.dataset.az; if (!c) return;
  const g = [...document.querySelectorAll('#list .grp[data-bod],#blist [data-bod]')].find(x => x.offsetParent && az1(x.dataset.bod) === c); if (g) glideTo(scrollY + g.getBoundingClientRect().top - 178) });
addEventListener('keydown', e => {
  const t = e.target, typing = t.closest?.('input,textarea,select,[contenteditable]'), dlg = document.querySelector('dialog[open]');
  if (e.key === 'Enter' && t.matches?.('.grp[role=button]')) { t.click(); return }
  if (e.key === 'Escape' && t.matches?.('main input[type=search]')) { t.blur(); return }
  if (dlg || !me) return;
  if ((e.key === '/' && !typing) || (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey))) {
    e.preventDefault(); let i = [...document.querySelectorAll('main input[type=search]')].find(x => x.offsetParent);
    if (!i) { location.hash = 'todos'; fromHash(); i = $('#q') } i.focus(); i.select(); return;
  }
  if (typing || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || !DESK.matches || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
  const d = e.key === 'ArrowRight' ? 1 : -1; e.preventDefault();
  if (st.tab === 'pasaporte') { const b = $('#pbook'); if (b) pasGo(Math.round(b.scrollLeft / b.clientWidth) + d); return }
  if (e.repeat) return; const o = ORDEN, k = o[o.indexOf(st.tab) + d]; if (k) { location.hash = k; fromHash() }
});
function centerTab() {
  glide();
  const t = $('#tabs'), a = t?.querySelector('[aria-current=page]'); if (!a || tabAt === st.tab) return;
  if (Date.now() - tabTouch < 1500) return; tabAt = st.tab;
  t.scrollTo({ left: a.offsetLeft - (t.clientWidth - a.offsetWidth) / 2, behavior: 'smooth' });
}
function render() {
  document.documentElement.dataset.tab = st.tab;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', st.tab === 'blancos' ? '#4d380b' : st.tab === 'rosados' ? '#5a1a2e' : ['ranking', 'todos', 'probados', 'bodegas', 'pendientes', 'planes', 'casa', 'pasaporte', 'copas'].includes(st.tab) ? '#4c1a15' : '#3f0a1b');
  const rk = st.tab === 'ranking';
  navRender(); document.querySelectorAll('#tabs a').forEach(a => { if (a.getAttribute('href') === '#' + st.tab) { a.setAttribute('aria-current', 'page') } else a.removeAttribute('aria-current') }); centerTab(); sideRender();
  { const h = $('#secth'); if (h) { const k = st.tab; h.hidden = false; h.className = 'secth ' + k + (MORE.includes(k) ? '' : ' dsk'); { const [t, ic, sub] = MI[k] || NI[k]; h.innerHTML = `<span class="mic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ic}</svg></span><span><h2>${t}</h2><small>${esc(sub())}</small></span>` } } }
  const bv = st.tab === 'bodegas', pv2 = st.tab === 'pendientes', pl = st.tab === 'planes', ca = st.tab === 'casa', ps = st.tab === 'pasaporte', cs = st.tab === 'copas';
  $('#browse').hidden = rk || bv || pv2 || pl || ca || ps || cs; if ($('#cpsec')) $('#cpsec').hidden = !cs; if ($('#pasap')) $('#pasap').hidden = !ps; $('#rank').hidden = !rk; $('#bods').hidden = !bv; if ($('#pend')) $('#pend').hidden = !pv2; if ($('#plan')) $('#plan').hidden = !pl; if ($('#casa')) $('#casa').hidden = !ca;
  azL = null; if (rk) renderRank(); else if (bv) renderBods(); else if (pv2) renderPend(); else if (pl) renderPlan(); else if (ca) renderCasa(); else if (ps) renderPas(); else if (cs) renderCopas(); else { renderChips(); renderList() }
  azShow();
}
// Cada página recuerda por dónde ibas: al volver con «atrás» sigues en el mismo sitio; si entras de nuevas, empiezas arriba.
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
if (!history.state?.lc) history.replaceState({ lc: 1 }, '');
const posY = {}; let posJob = 0;
addEventListener('scroll', () => { if (!posJob) posY[st.tab] = scrollY }, { passive: true });
function backTo(y) {
  cancelAnimationFrame(posJob); const t0 = performance.now(), tab = st.tab;
  const go = () => { posJob = 0; if (st.tab !== tab) return; if (document.documentElement.scrollHeight - innerHeight >= y || performance.now() - t0 > 1600) { scrollTo(0, y); return } posJob = requestAnimationFrame(go) };
  for (const n of ['wheel', 'touchstart', 'keydown']) addEventListener(n, () => { cancelAnimationFrame(posJob); posJob = 0 }, { once: true, passive: true });
  posJob = requestAnimationFrame(go);
}
function fromHash() {
  wrHash(); if (wr.pend) setTimeout(wrAuto, 60);
  const h = location.hash.slice(1); const t = TABS.includes(h) ? h : 'todos', ch = t !== st.tab, back = !!history.state?.lc, y = posY[t] || 0;
  if (!back) history.replaceState({ lc: 1 }, '');
  if (ch) { cancelAnimationFrame(posJob); posJob = 0; st.tab = t; st.sub = 'all'; if (base.length) listMsg(''); scrollTo(0, 0) }
  st.fast = ch; render(); st.fast = false;
  if (ch) {
    const v = $({ ranking: '#rank', bodegas: '#blist', pendientes: '#pend', planes: '#plan', casa: '#casa', pasaporte: '#pasap', copas: '#cpsec' }[t] || '#list');
    v?.animate?.(DESK.matches ? [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }] : [{ opacity: .25 }, { opacity: 1 }], { duration: DESK.matches ? 260 : 160, easing: 'cubic-bezier(.2,.8,.2,1)' });
    if (back && y > 0) backTo(y);
  }
}
addEventListener('hashchange', fromHash);
// El toque en una pestaña cuenta al levantar el dedo, aunque se mueva un pelín o la barra aún se esté deslizando
// (el iPhone a veces se comía ese primer toque)
const goTab = a => { const h = a.getAttribute('href'); tabTouch = 0; if (location.hash === h || (!location.hash && h === '#' + st.tab)) scrollTo({ top: 0, behavior: 'smooth' }); else { location.hash = h; if ('#' + st.tab !== h) fromHash() } };
// go(elemento) al levantar el dedo sobre un sel de la caja t, si no se estaba deslizando
function onTap(t, sel, go) {
  let s0 = null; if (!t) return;
  t.addEventListener('touchstart', e => { const a = e.target.closest(sel); s0 = a && e.touches.length === 1 ? { a, x: e.touches[0].clientX, y: e.touches[0].clientY, l: t.scrollLeft, v: t.scrollTop, t: e.timeStamp } : null }, { passive: true });
  t.addEventListener('touchcancel', () => { s0 = null }, { passive: true });
  t.addEventListener('touchend', e => { const o = s0, c = e.changedTouches[0]; s0 = null;
    if (!o || !c || e.timeStamp - o.t > 700 || Math.hypot(c.clientX - o.x, c.clientY - o.y) > 14 || Math.abs(t.scrollLeft - o.l) > 12 || Math.abs(t.scrollTop - o.v) > 6) return;
    if (e.cancelable) e.preventDefault(); go(o.a) }, { passive: false });
}
// Los buscadores se abren al primer toque: se enfocan al levantar el dedo, sin esperar al «clic» del móvil
// (llega tarde, se pierde si el dedo se mueve un pelín y puede caer en otro sitio cuando el teclado mueve la página)
{
  const sel = 'input[type=search],input[type=text],input:not([type])'; let f = null;
  // solo en las zonas que tienen buscador: así no se retrasa ningún otro toque de la app
  for (const z of document.querySelectorAll('#browse .ctl,#bods,#pasap,#cmp,#adm,#casa,#pend,#sheet')) {
  z.addEventListener('touchstart', e => { const i = e.touches.length === 1 && e.target.closest?.(sel); f = i && !i.disabled && !i.readOnly ? { i, x: e.touches[0].clientX, y: e.touches[0].clientY, t: e.timeStamp, s: scrollY, on: document.activeElement === i } : null }, { passive: true });
  z.addEventListener('touchcancel', () => { f = null }, { passive: true });
  z.addEventListener('touchend', e => { const o = f, c = e.changedTouches[0]; f = null;
    if (o && o.i.type === 'search' && o.i.value && c && c.clientX > o.i.getBoundingClientRect().right - 46) return; // la «x» de borrar
    if (!o || o.on || !c || e.timeStamp - o.t > 600 || Math.hypot(c.clientX - o.x, c.clientY - o.y) > 16 || Math.abs(scrollY - o.s) > 6) return;
    if (e.cancelable) e.preventDefault();
    o.i.focus({ preventScroll: true }); const n = o.i.value.length; try { o.i.setSelectionRange(n, n) } catch (x) { }
  }, { passive: false });
  }
}
onTap($('#tabs'), 'a', goTab);
$('#tabs')?.addEventListener('click', e => { if (e.target.closest('a')) tabTouch = 0 });
onTap($('#main4'), 'a', goTab);
// y los botones de la cabecera y de la barra de abajo
// Los vinos y las bodegas también se abren al levantar el dedo. Se escucha en el propio elemento tocado: si la lista se repinta
// justo en ese momento (al entrar llegan las notas y las fotos), el toque no se pierde y se abre el mismo vino en la lista nueva.
{
  let sc = 0; addEventListener('scroll', e => { sc = e.timeStamp }, { passive: true, capture: true });
  for (const z of document.querySelectorAll('#list,#rank,#blist,#pend,#casa,#plan,#pasap')) z.addEventListener('touchstart', e => {
    if (e.touches.length !== 1 || e.timeStamp - sc < 90) return; // un toque para frenar la lista no abre nada
    const a = e.target.closest('button,a,input,select,textarea,label,[data-bod],[data-id]'), n = e.target; if (!a?.matches('[data-id],[data-bod]')) return;
    const x = e.touches[0].clientX, y = e.touches[0].clientY, t0 = e.timeStamp, s = scrollY, k = a.dataset.id ? 'id' : 'bod', v = a.dataset[k], cl = a.classList[0], ac = new AbortController();
    n.addEventListener('touchcancel', () => ac.abort(), { signal: ac.signal, passive: true });
    n.addEventListener('touchend', q => { ac.abort(); const c = q.changedTouches[0];
      if (!c || !q.cancelable || q.timeStamp - t0 > 600 || Math.hypot(c.clientX - x, c.clientY - y) > 14 || Math.abs(scrollY - s) > 6) return;
      const b = a.isConnected ? a : [...z.querySelectorAll(`[data-${k}]`)].find(o => o.dataset[k] === v && o.classList.contains(cl || 'row')); if (!b) return;
      q.preventDefault(); b.click() }, { signal: ac.signal, passive: false });
  }, { passive: true });
}
for (const id of ['#cmpbtn', '#scanbtn', '#addbtn', '#chatbtn']) onTap($(id), 'button', b => b.click());
let qt; $('#q').addEventListener('input', e => { clearTimeout(qt); qt = setTimeout(() => { st.q = e.target.value; renderList() }, 120) });
const fDot = () => $('#fbtn').classList.toggle('dot', st.filt !== 'all' || st.sort !== 'bodega');
$('#fbtn').addEventListener('click', e => { const o = document.querySelector('#browse .ctl').classList.toggle('open'); e.currentTarget.setAttribute('aria-expanded', o) });
for (const x of ['#filt', '#sort']) $(x).addEventListener('change', () => fDot());
$('#filt').addEventListener('change', e => { st.filt = e.target.value; store.set('vino.filt', st.filt); renderList() });
$('#sort').addEventListener('change', e => { st.sort = e.target.value; store.set('vino.sort', st.sort); renderList() });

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

/* ---------- precio ---------- */
let prAsk = false; // «Este precio está mal», abierto
const fmtF = f => day(new Date(f + 'T12:00').getTime());
function renderPrs() {
  const b = $('#prs'), w = byId(st.open); if (!b || !w || (prAsk && $('#prn'))) return;
  const k = prEst(w), e = estPrice(w), p = PR[w.id], o = ownPrice(w);
  if (!e && !o) { b.innerHTML = ''; return }
  const t = { tuyo: ['Vuestro precio', e && e !== o ? `En tienda, ≈ ${eur(e)}` : 'Es el que cuenta en la app'], ok: ['Comprobado en tiendas', w.f ? 'El ' + fmtF(w.f) + '. Cambia algo según añada y tienda' : ''], ori: ['Orientativo', 'Todavía sin comprobar en tiendas'],
    cal: ['Orientativo', 'Calculado con vinos parecidos'], mal: ['Dudoso', `${P[p?.by] || 'Alguien'} avisó de que está mal${p?.t ? ' el ' + day(p.t) : ''}`] }[k];
  b.innerHTML = `<div class="prst ${k}"><strong>${k === 'tuyo' ? eur(o) : '≈ ' + eur(e)}</strong><span><b>${k === 'ok' ? '✓ ' : ''}${t[0]}</b><small>${t[1]}</small></span></div>`
    + (k === 'tuyo' ? '' : prAsk ? `<div class="prq"><label class="lb" for="prn">¿Cuánto cuesta la botella? (€)</label><input id="prn" inputmode="decimal" placeholder="Ej. 18" autocomplete="off"><div class="acts"><button type="button" class="btn" data-prm="si">Corregir</button><button type="button" class="ghost" data-prm="nose">No lo sé, pero está mal</button></div></div>`
      : `<button type="button" class="ghost sm prmb" data-prm="${k === 'mal' ? 'pon' : 'abre'}">${k === 'mal' ? 'Poner el precio bueno' : 'Este precio está mal'}</button>${k === 'mal' ? '<button type="button" class="lnk" data-prm="quita">Quitar el aviso</button>' : ''}`);
}
// Se guarda con los precios. Una botella a 0 € quiere decir «el de la tienda está mal y no sé cuál es»
function prMal(ev) {
  const m = ev.target.closest('[data-prm]')?.dataset.prm; if (!m) return;
  if (m === 'abre' || m === 'pon') { prAsk = true; renderPrs(); $('#prn')?.focus({ preventScroll: true }); return }
  if (!fs) { toast('Falta conectar la base de datos'); return }
  const id = st.open, copa = PR[id]?.copa ?? null, v = m === 'si' ? parseEur($('#prn').value) : m === 'nose' ? 0 : null;
  if (m === 'si' && !(v > 0)) { toast('Escribe solo el número, por ejemplo 18'); $('#prn').focus(); return }
  prAsk = false; prDirty = false; const ref = api.doc(fs, 'prices', id), d = { copa, botella: v, by: me, t: Date.now() };
  if (copa == null && v == null) { delete PR[id]; api.deleteDoc(ref).catch(fail) } else { PR[id] = { ...d, botella: v || null, mal: v === 0 }; api.setDoc(ref, d).catch(fail) }
  toast(m === 'si' ? 'Precio corregido para los dos' : m === 'nose' ? 'Marcado como dudoso' : 'Aviso quitado'); $('#prs').innerHTML = ''; fillPrice(); scheduleRefresh();
}
function fillPrice() {
  renderPrs();
  if (!$('#pc') || prDirty) return;
  const p = PR[st.open], f = v => v == null ? '' : String(v).replace('.', ','), hay = p && (p.copa != null || p.botella != null);
  $('#pc').value = f(p?.copa); $('#pb').value = f(p?.botella);
  $('#prinfo').textContent = hay ? `Lo puso ${P[p.by] || 'alguien'}${p.t ? ' el ' + day(p.t) : ''}. Lo veis los dos.` : 'Lo que pongas aquí lo veréis los dos y manda sobre el de la tienda.';
}
function parseEur(v) {
  v = String(v || '').replace(/[\s€]/g, '').replace(',', '.');
  if (!v) return null;
  const n = Number(v);
  return isFinite(n) && n >= 0 && n < 100000 ? Math.round(n * 100) / 100 : NaN;
}
function savePrice() {
  if (!fs) { toast('Falta conectar la base de datos'); return }
  const c = parseEur($('#pc').value), b = parseEur($('#pb').value);
  if (Number.isNaN(c) || Number.isNaN(b)) { toast('Escribe solo el número, por ejemplo 4,50'); return }
  const ref = api.doc(fs, 'prices', st.open);
  const mal = b == null && PR[st.open]?.mal;
  if (c == null && b == null && !mal) api.deleteDoc(ref).catch(fail);
  else api.setDoc(ref, { copa: c, botella: mal ? 0 : b, by: me, t: Date.now() }).catch(fail);
  prDirty = false; toast('Precio guardado');
}

/* ---------- fotos ---------- */
function watchPhotos(id) {
  if (unPh) { unPh(); unPh = null }
  ph = []; renderPhotos();
  if (!fs) return;
  unPh = api.onSnapshot(api.query(api.collection(fs, 'photos'), kin(id).length ? api.where('w', 'in', [id, ...kin(id)].slice(0, 10)) : api.where('w', '==', id)), s => {
    ph = s.docs.map(d => { const x = d.data() || {}; if (!validImg(x.img) || !P[x.who]) return null;
      const ok = typeof x.lat === 'number' && typeof x.lng === 'number' && Math.abs(x.lat) <= 90 && Math.abs(x.lng) <= 180;
      return { id: d.id, w: id, who: x.who, img: x.img, t: typeof x.t === 'number' ? x.t : 0, tk: typeof x.tk === 'number' ? x.tk : null,
        lat: ok ? x.lat : null, lng: ok ? x.lng : null, lugar: typeof x.lugar === 'string' ? x.lugar : '', dir: typeof x.dir === 'string' ? x.dir : '', k: x.k === 'casa' ? 'casa' : '' } })
      .filter(Boolean).sort((a, b) => (b.tk || b.t) - (a.tk || a.t));
    renderPhotos();
  }, e => { console.error(e); const i = $('#phinfo'); if (i) i.textContent = 'No se pueden leer las fotos. Revisa que las reglas nuevas de Firestore estén publicadas.' });
}
function renderPhotos() {
  const e = $('#phs'), i = $('#phinfo'); if (!e) return;
  const th = (p, n) => `<button class="pt" data-pi="${n}" aria-label="Ver foto de ${P[p.who]}${p.lugar ? ' en ' + esc(p.lugar) : ''}"><img src="${p.img}" alt="" decoding="async">${p.lat != null ? `<span class="ptl" aria-hidden="true">${IC.pin}</span>` : ''}</button>`;
  const tom = ph.map((p, n) => [p, n]).filter(([p]) => p.k !== 'casa'), cas = ph.map((p, n) => [p, n]).filter(([p]) => p.k === 'casa');
  e.innerHTML = tom.map(([p, n]) => th(p, n)).join('');
  if (i && !i.dataset.busy) i.textContent = tom.length ? `${tom.length} ${tom.length === 1 ? 'foto' : 'fotos'}. Toca una para verla en grande.` : 'Todavía no hay fotos de cuando lo tomasteis.';
  foldInfo(); const c = $('#phc'), ci = $('#phcinfo');
  if (c) c.innerHTML = cas.map(([p, n]) => th(p, n)).join('');
  if (ci && !ci.dataset.busy) ci.textContent = cas.length ? '' : 'Hazle una foto a la botella donde la tenéis guardada.';
}
async function loadImg(src) {
  if (src instanceof Blob && self.createImageBitmap) { try { return await createImageBitmap(src, { imageOrientation: 'from-image' }) } catch (e) {} }
  return new Promise((ok, ko) => {
    const url = src instanceof Blob ? URL.createObjectURL(src) : src, im = new Image();
    im.onload = () => { ok(im); if (src instanceof Blob) URL.revokeObjectURL(url) };
    im.onerror = () => ko(new Error('imagen no válida')); im.src = url;
  });
}
function jpeg(img, w, h, sx, sy, sw, sh, q) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
  x.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  return c.toDataURL('image/jpeg', q);
}
const dims = im => [im.width || im.naturalWidth, im.height || im.naturalHeight];
// Miniaturas de la botella: grande (nítida en pantallas retina) y pequeña de reserva
const TB = { w: 360, h: 780, max: 150000 }, TS = { w: 120, h: 260, max: 28000 };
function enc(c, max) { let q = 0.86, out; do { out = c.toDataURL('image/jpeg', q); q -= 0.06 } while (out.length > max && q > 0.3); return out }
// Foto de botella: entera (sin recortar), con margen del color del fondo de la propia foto
function fitOne(im, T) {
  const [W, H] = dims(im), pad = Math.round(T.w / 30), k = Math.min((T.w - pad) / W, (T.h - pad) / H, 1.6), w = Math.round(W * k), h = Math.round(H * k);
  const c = document.createElement('canvas'); c.width = T.w; c.height = T.h;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'high';
  x.fillStyle = '#fff'; x.fillRect(0, 0, T.w, T.h); x.drawImage(im, 0, 0, W, H, 0, 0, w, h);
  const [r, g, b] = x.getImageData(1, 1, 1, 1).data;
  x.fillStyle = `rgb(${r},${g},${b})`; x.fillRect(0, 0, T.w, T.h);
  x.drawImage(im, 0, 0, W, H, (T.w - w) / 2, (T.h - h) / 2, w, h);
  return enc(c, T.max);
}
// Foto de cata como portada: recortada para que llene el hueco
function coverOne(im, T) {
  const [W, H] = dims(im), k = Math.max(T.w / W, T.h / H), sw = T.w / k, sh = T.h / k;
  const c = document.createElement('canvas'); c.width = T.w; c.height = T.h;
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, T.w, T.h);
  x.drawImage(im, (W - sw) / 2, (H - sh) / 2, sw, sh, 0, 0, T.w, T.h);
  return enc(c, T.max);
}
const fitThumb = im => ({ big: fitOne(im, TB), small: fitOne(im, TS) });
const makeThumb = im => ({ big: coverOne(im, TB), small: coverOne(im, TS) });
async function prepPhoto(file) {
  const im = await loadImg(file), [W, H] = dims(im);
  let max = 1280, q = 0.72, out;
  do {
    const k = Math.min(1, max / Math.max(W, H));
    out = jpeg(im, Math.round(W * k), Math.round(H * k), 0, 0, W, H, q);
    max = Math.round(max * 0.85); q = Math.max(0.5, q - 0.06);
  } while (out.length > 600000 && max > 400);
  return { img: out };
}
// Si las reglas de Firebase aún no admiten la foto grande o la silueta, se guarda lo que admitan
const setThumb = (w, t, p, manual) => {
  const put = (img, mask) => api.setDoc(api.doc(fs, 'thumbs', w), mask ? { w, img, mask, p, manual, t: Date.now() } : { w, img, p, manual, t: Date.now() });
  const no = e => e?.code === 'permission-denied';
  return put(t.big, t.mask).catch(e => { if (!no(e)) throw e; return t.mask ? put(t.big) : Promise.reject(e) })
    .catch(e => { if (!no(e)) throw e; return put(t.small) }).catch(fail);
};
/* ---------- dónde y cuándo se hizo cada foto ---------- */
// Lee del archivo JPEG la fecha en que se hizo y, si el móvil la dejó, la posición GPS
async function readExif(file) {
  try {
    const v = new DataView(await file.slice(0, 256 * 1024).arrayBuffer());
    if (v.getUint16(0) !== 0xFFD8) return {};
    let o = 2;
    while (o + 4 < v.byteLength) {
      const mk = v.getUint16(o), len = v.getUint16(o + 2);
      if (mk === 0xFFE1 && v.getUint32(o + 4) === 0x45786966) {
        const T = o + 10, le = v.getUint16(T) === 0x4949, u16 = x => v.getUint16(T + x, le), u32 = x => v.getUint32(T + x, le);
        const ifd = at => { const n = u16(at), m = {}; for (let i = 0; i < n; i++) { const e = at + 2 + i * 12; m[u16(e)] = { ty: u16(e + 2), n: u32(e + 4), at: e + 8 } } return m };
        const str = en => { const off = en.n > 4 ? u32(en.at) : en.at; let r = ''; for (let i = 0; i < en.n - 1; i++) r += String.fromCharCode(v.getUint8(T + off + i)); return r.trim() };
        const rat = (en, i) => { const off = u32(en.at) + i * 8, d = u32(off + 4); return d ? u32(off) / d : 0 };
        const out = {}, i0 = ifd(u32(4));
        if (i0[0x8769]) { const ex = ifd(u32(i0[0x8769].at)), dt = ex[0x9003] || ex[0x9004]; const m = dt && str(dt).match(/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/);
          if (m) { const t = new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime(); if (t > 946684800000 && t < Date.now() + 864e5) out.tk = t } }
        if (i0[0x8825]) { const g = ifd(u32(i0[0x8825].at));
          if (g[2] && g[4] && g[2].ty === 5 && g[4].ty === 5) {
            let lat = rat(g[2], 0) + rat(g[2], 1) / 60 + rat(g[2], 2) / 3600, lng = rat(g[4], 0) + rat(g[4], 1) / 60 + rat(g[4], 2) / 3600;
            if (g[1] && str(g[1]) === 'S') lat = -lat; if (g[3] && str(g[3]) === 'W') lng = -lng;
            if ((lat || lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) { out.lat = Math.round(lat * 1e5) / 1e5; out.lng = Math.round(lng * 1e5) / 1e5 }
          } }
        return out;
      }
      if ((mk & 0xFF00) !== 0xFF00 || mk === 0xFFDA) break;
      o += 2 + len;
    }
  } catch (e) { }
  return {};
}
function herePos() {
  return new Promise(ok => {
    if (!navigator.geolocation) return ok(null);
    navigator.geolocation.getCurrentPosition(p => ok({ lat: Math.round(p.coords.latitude * 1e5) / 1e5, lng: Math.round(p.coords.longitude * 1e5) / 1e5 }), () => ok(null), { enableHighAccuracy: true, timeout: 12000, maximumAge: 120000 });
  });
}
// Pone nombre a unas coordenadas: primero los sitios que ya tenéis apuntados, luego OpenStreetMap (bar, tienda o calle)
async function nameOf(lat, lng) {
  const near = SITES.filter(x => x.lat != null).map(x => ({ x, m: distM(lat, lng, x.lat, x.lng) })).filter(x => x.m < 120).sort((a, b) => a.m - b.m)[0];
  if (near) return { lugar: near.x.lugar, dir: near.x.dir || near.x.zona || '' };
  try {
    const r = await fetch(`https://photon.komoot.io/reverse?lat=${lat}&lon=${lng}&limit=10&radius=0.08`); if (!r.ok) throw 0;
    const f = ((await r.json()).features || []).map(f => ({ p: f.properties || {}, c: f.geometry?.coordinates || [] })).filter(f => typeof f.c[1] === 'number')
      .map(f => ({ ...f, m: distM(lat, lng, f.c[1], f.c[0]) })).sort((a, b) => a.m - b.m);
    const poi = f.find(x => x.p.name && POI.has(x.p.osm_key) && x.m < 60), any = poi || f[0];
    if (!any) return { lugar: '', dir: '' };
    const p = any.p, calle = [p.street || (p.osm_key === 'highway' ? p.name : ''), p.housenumber].filter(Boolean).join(' '), ciudad = p.city || p.locality || p.county || '';
    if (poi) return { lugar: String(p.name).slice(0, 80), dir: [calle, ciudad].filter(Boolean).join(', ').slice(0, 120) };
    return { lugar: '', dir: [calle, p.district, ciudad].filter(Boolean).join(', ').slice(0, 120) };
  } catch (e) { return { lugar: '', dir: '' } }
}
const phLocOn = () => store.get('vino.phloc') !== '0';
async function addPhotos(files, kind) {
  if (!fs) { toast('Falta conectar la base de datos'); return }
  const cas = kind === 'casa', id = st.open, who = me, info = $(cas ? '#phcinfo' : '#phinfo'), btn = $(cas ? '#pfcbtn' : '#pfbtn');
  if (!info || !btn) return;
  btn.disabled = true; info.dataset.busy = '1';
  let ok = 0, here, sum = '';
  for (const [n, f] of files.entries()) {
    info.textContent = `Preparando foto ${n + 1} de ${files.length}…`;
    try {
      const ex = await readExif(f), { img } = await prepPhoto(f);
      const d = { w: id, who, img, t: Date.now() };
      if (ex.tk) d.tk = ex.tk;
      if (cas) d.k = 'casa';
      if (!cas && phLocOn()) {
        let pos = ex.lat != null ? { lat: ex.lat, lng: ex.lng } : null;
        // sin GPS en la foto: si es de ahora mismo (o no sabemos cuándo se hizo), vale la ubicación del móvil
        if (!pos && (!ex.tk || Math.abs(Date.now() - ex.tk) < 3 * 3600e3)) { info.textContent = 'Mirando dónde estás…'; if (here === undefined) here = await herePos(); pos = here }
        if (pos) { info.textContent = 'Poniendo nombre al sitio…'; Object.assign(d, pos, await nameOf(pos.lat, pos.lng)) }
      }
      const pid = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      api.setDoc(api.doc(fs, 'photos', pid), d).catch(e => {
        if (cas && e?.code === 'permission-denied') return toast('Falta actualizar las reglas de Firebase para guardar las fotos de la bodega');
        if (e?.code !== 'permission-denied' || d.lat == null && !d.tk) return fail(e);
        // reglas antiguas: se guarda la foto sin ubicación y se avisa
        toast('Falta actualizar las reglas de Firebase para guardar la ubicación de las fotos');
        return api.setDoc(api.doc(fs, 'photos', pid), { w: id, who, img, t: d.t }).catch(fail);
      });
      if (!cas && store.get('vino.phcp') !== '0') sum = copaAuto(id, { t: ex.tk || 0, lugar: d.lugar || '', dir: d.dir || '', lat: d.lat ?? null, lng: d.lng ?? null }) || sum;
      ok++;
    } catch (e) { console.error(e); toast('No se pudo leer una de las fotos') }
  }
  delete info.dataset.busy; btn.disabled = false;
  renderPhotos(); refreshPic();
  if (ok) { toast(cas ? (ok === 1 ? '📷 Foto de la bodega guardada' : `📷 ${ok} fotos de la bodega guardadas`) : (ok === 1 ? 'Foto subida' : `${ok} fotos subidas`) + copaTx(sum)); if (!cas) notify('photo', id) }
}
// Enfoque suave para que la etiqueta se lea nítida tras reducir la foto
function sharpen(c, amt = 0.32) {
  const x = c.getContext('2d', { willReadFrequently: true }), W = c.width, H = c.height, d = x.getImageData(0, 0, W, H), s = d.data, o = new Uint8ClampedArray(s);
  for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) { const k = (j * W + i) * 4;
    for (let ch = 0; ch < 3; ch++) o[k + ch] = s[k + ch] * (1 + 4 * amt) - amt * (s[k + ch - 4] + s[k + ch + 4] + s[k + ch - W * 4] + s[k + ch + W * 4]) }
  d.data.set(o); x.putImageData(d, 0, 0);
}
const nearMask = (A, W, H, d) => { const o = new Uint8Array(A.length); for (let n = 0; n < A.length; n++) if (A[n]) o[n] = 1;
  for (let t = 0; t < d; t++) { const add = []; for (let n = W; n < o.length - W; n++) if (!o[n] && (o[n - 1] || o[n + 1] || o[n - W] || o[n + W])) add.push(n); for (const n of add) o[n] = 1 } return o };
// Prepara la foto de la botella a partir de la foto original, a tamaño completo
function bottleThumb(im) {
  const [W0, H0] = dims(im), k0 = Math.min(1, 1600 / Math.max(W0, H0)), W = Math.round(W0 * k0), H = Math.round(H0 * k0);
  const c = canvas(W, H), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, W, H);
  const img = x.getImageData(0, 0, W, H), sg = segment(img.data, W, H);
  if (!sg) return { ...fitThumb(im), small0: true, srcH: H0 };
  // color y silueta van por separado: el color, opaco y prolongado por fuera del borde
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < W * H; i += 7) if (sg.A[i] === 255) { r += img.data[i * 4]; g += img.data[i * 4 + 1]; b += img.data[i * 4 + 2]; n++ }
  const fill = n ? [r / n | 0, g / n | 0, b / n | 0] : [34, 34, 34], near = nearMask(sg.A, W, H, 8);
  const mk = canvas(W, H), mkx = mk.getContext('2d'), md = mkx.createImageData(W, H);
  const wc = canvas(W, H), wx = wc.getContext('2d'), wd = wx.createImageData(W, H);
  for (let i = 0; i < W * H; i++) { const k = i * 4, a = sg.A[i]; md.data[k] = md.data[k + 1] = md.data[k + 2] = a; md.data[k + 3] = 255;
    for (let c = 0; c < 3; c++) { wd.data[k + c] = img.data[k + c]; if (!near[i]) img.data[k + c] = fill[c] } wd.data[k + 3] = a; img.data[k + 3] = 255 }
  mkx.putImageData(md, 0, 0); wx.putImageData(wd, 0, 0); x.putImageData(img, 0, 0);
  const bw = sg.x1 - sg.x0 + 1, bh = sg.y1 - sg.y0 + 1;
  const make = (T, withMask) => {
    const pad = Math.round(T.w / 24), k = Math.min((T.w - 2 * pad) / bw, (T.h - 2 * pad) / bh), w = Math.round(bw * k), h = Math.round(bh * k), ox = (T.w - w) / 2 | 0, oy = (T.h - h) / 2 | 0;
    const col = canvas(T.w, T.h), cx = col.getContext('2d'); cx.imageSmoothingQuality = 'high';
    cx.fillStyle = withMask ? `rgb(${fill})` : '#fff'; cx.fillRect(0, 0, T.w, T.h); cx.drawImage(withMask ? c : wc, sg.x0, sg.y0, bw, bh, ox, oy, w, h);
    if (k < 0.9) sharpen(col);
    const out = { img: enc(col, T.max) };
    if (withMask) { const mc = canvas(T.w, T.h), mx = mc.getContext('2d'); mx.imageSmoothingQuality = 'high'; mx.fillStyle = '#000'; mx.fillRect(0, 0, T.w, T.h); mx.drawImage(mk, sg.x0, sg.y0, bw, bh, ox, oy, w, h); out.mask = mc.toDataURL('image/jpeg', 0.92) }
    return out;
  };
  const big = make(TB, true), small = make(TS, false);
  return { big: big.img, mask: big.mask, small: small.img, srcH: bh / k0 };
}
async function bottlePhoto(file, id = st.open) {
  if (!fs) { toast('Falta conectar la base de datos'); return }
  try {
    const t = bottleThumb(await loadImg(file));
    setThumb(id, t, 'botella', true); TH[id] = t.big; THm[id] = { p: 'botella', manual: true, mask: t.mask };
    if (st.open === id) openSheet(id, st.draft);
    scheduleRefresh(); admRender();
    toast(t.srcH < 600 ? 'Foto puesta, pero es pequeña: para que se vea perfecta, abre la foto en grande antes de copiarla' : 'Foto de la botella puesta');
  } catch (e) { console.error(e); toast('No se pudo leer la foto') }
}
// Foto de la bodega: sale de fondo detrás de la botella en todos sus vinos
async function bodegaPhoto(file, bod = byId(st.open)?.b) {
  if (!fs) { toast('Falta conectar la base de datos'); return }
  if (!bod) return;
  try {
    const im = await loadImg(file), [W, H] = dims(im), k = Math.min(1, 2200 / W), c = canvas(Math.round(W * k), Math.round(H * k));
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
    // si pesa demasiado se achica un poco antes que comprimirla mucho (comprimida se ve a cuadritos)
    const wp = canvas(2, 2).toDataURL('image/webp').startsWith('data:image/webp'), cod = q => z.toDataURL(wp ? 'image/webp' : 'image/jpeg', q); // webp: con el mismo peso cabe una foto bastante más grande
    let img, z = c, f = 1; for (;;) { img = cod(.86); if (img.length > 380000) img = cod(.76); if (img.length <= 380000 || f < .4) break;
      f *= .88; z = canvas(Math.round(c.width * f), Math.round(c.height * f)); const q = z.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(c, 0, 0, z.width, z.height) }
    if (img.length > 380000) img = enc(z, 380000);
    const key = bslug(bod);
    BG[key] = img; admRender();
    api.setDoc(api.doc(fs, 'bodegas', key), { b: bod, img, t: Date.now() }).catch(e => { if (e?.code === 'permission-denied') { delete BG[key]; admRender(); toast('Falta actualizar las reglas de Firebase para guardar fotos de bodega') } else fail(e) });
    toast(W < 1400 ? `Fondo puesto, pero la foto es pequeña (${W} de ancho): para el ordenador, mejor de 1.600 o más` : 'Fondo de la bodega puesto');
  } catch (e) { console.error(e); toast('No se pudo leer la foto') }
}
// Pegar una foto copiada (mantener pulsado → Copiar) sin guardarla en el carrete
async function pasteImg(fn) {
  if (!navigator.clipboard?.read) { toast('Este navegador no deja pegar fotos. Usa «Subir».'); return }
  try {
    for (const it of await navigator.clipboard.read()) {
      const t = it.types.find(x => x.startsWith('image/'));
      if (t) return fn(await it.getType(t));
    }
    toast('No hay ninguna foto copiada. Mantén pulsada la foto y toca «Copiar».');
  } catch (e) { console.warn(e); toast('No se pudo pegar. Mantén pulsada la foto, toca «Copiar» y vuelve a probar.') }
}
/* ---------- área personal ---------- */
// Solo oculta el panel de fotos: no es una protección real (la app es pública).
const ADM_HASH = '801e3b4f8b2e5111e34033b2787126404105433a8dd86e5b93cb71ebdefb9471';
const adm = { tab: 'bodegas', q: '', target: null, rm: null, ed: null, sf: false, si: new Set(), bsure: '', dup: false, dq: '', n: 80, tot: 0 };
const isAdm = () => store.get('vino.adm') === ADM_HASH;
async function sha(t) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('') }
$('#admbtn').addEventListener('click', () => { if (isAdm()) openAdm(); else { $('#loginf').reset(); $('#lerr').textContent = ''; $('#login').showModal(); setTimeout(() => $('#lu').focus(), 50) } });
$('#loginf').addEventListener('submit', async e => {
  e.preventDefault();
  const h = await sha($('#lu').value.trim().toLowerCase() + ':' + $('#lp').value);
  if (h !== ADM_HASH) { $('#lerr').textContent = 'Usuario o contraseña incorrectos'; $('#lp').value = ''; return }
  store.set('vino.adm', h); $('#login').close(); openAdm();
});
// la lista de vinos se va completando al bajar (pintarlos todos de golpe la haría lenta)
// Se mira dónde está de verdad la última fila, sin depender de qué caja se desliza (en el móvil es la página entera; en el ordenador, la lista)
function admMore() {
  for (let i = 0; i < 12 && $('#adm').open && adm.tab === 'vinos' && adm.n < adm.tot; i++) {
    const l = $('#admlist'), z = l.lastElementChild; if (!z || z.getBoundingClientRect().top > innerHeight + 1500) return;
    const n = adm.n; adm.n += 80; const t = document.createElement('template'); t.innerHTML = admRows(n, adm.n); l.append(t.content);
  }
}
$('#adm').addEventListener('scroll', admMore, { passive: true, capture: true });
// Índice de letras (en el móvil se puede pasar el dedo por encima), letra grande mientras bajas y botón para volver arriba
function admAz() {
  const n = $('#admaz'), l = adm.tab === 'quitados' ? [] : [...new Set(adm.tab === 'vinos' ? admL().map(w => az1(w.b)) : [...document.querySelectorAll('#admlist .alet')].map(e => e.dataset.l))];
  n.hidden = l.length < 4; const h = l.map(c => `<button type="button" data-az="${c}" aria-label="Ir a la ${c}">${c}</button>`).join(''); if (n._h !== h) { n._h = h; n.innerHTML = h } $('.admin').classList.toggle('conaz', !n.hidden); admMark(true);
}
let admJ = 0, admT = 0, admC = '';
function admMark(quiet) {
  const d = $('#adm'), r = $('#admlist').getBoundingClientRect(), y0 = admY(); $('#admup').classList.toggle('in', d.scrollTop > 700);
  $('.admin .shh').style.setProperty('--pg', Math.min(1, d.scrollTop / Math.max(1, d.scrollHeight - d.clientHeight) * (adm.tab === 'vinos' ? Math.min(1, adm.n / Math.max(1, adm.tot)) : 1)).toFixed(4));
  let e = null; for (const y of [y0 + 46, y0 + 86, y0 + 126]) { e = document.elementsFromPoint(r.left + 60, y).find(x => x.closest?.('.arow,.alet'))?.closest('.arow,.alet'); if (e) break }
  const c = e?.dataset.l || (d.scrollTop < 200 ? document.querySelector('#admlist .alet')?.dataset.l : ''); if (!c) return;
  if (c !== admC) { admC = c; const b = $('#admbig'); b.textContent = c; if (!quiet) b.animate?.([{ transform: 'translateY(-50%) scale(.8)' }, { transform: 'translateY(-50%) scale(1)' }], { duration: 200, easing: 'cubic-bezier(.2,.9,.3,1.3)' }) }
  document.querySelectorAll('#admaz button').forEach(b => b.classList.toggle('on', b.dataset.az === c));
  if (quiet || $('#admaz').hidden) return; $('#admbig').classList.add('in'); clearTimeout(admT); admT = setTimeout(() => $('#admbig').classList.remove('in'), 650);
}
$('#adm').addEventListener('scroll', () => { if (!admJ) admJ = requestAnimationFrame(() => { admJ = 0; admMark() }) }, { passive: true });
// hasta dónde tapan la cabecera y el buscador
const admY = () => DESK.matches ? 104 : $('#adm').getBoundingClientRect().top + $('.admqw').offsetHeight + (parseFloat(getComputedStyle($('.admqw')).top) || 0);
function admGo(y, ya) {
  const d = $('#adm'); y = Math.max(0, y); if (ya) { d.scrollTop = y; return } if (Math.abs(y - d.scrollTop) < 2600) { d.scrollTo({ top: y, behavior: 'smooth' }); return }
  d.scrollTop = y; $('#admlist').animate?.([{ opacity: .1, transform: 'translateY(26px)' }, { opacity: 1, transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.2,.8,.2,1)' });
}
$('#admup').addEventListener('click', () => admGo(0));
function admJump(c, ya) {
  if (adm.tab === 'vinos') { const i = admL().findIndex(w => az1(w.b) === c), n = adm.n; if (i + 40 > n) { adm.n = Math.ceil((i + 60) / 80) * 80; $('#admlist').insertAdjacentHTML('beforeend', admRows(n, adm.n)) } }
  const g = document.querySelector(`#admlist .alet[data-l="${c}"]`); if (g) admGo($('#adm').scrollTop + g.getBoundingClientRect().top - admY(), ya);
}
{ const n = $('#admaz'); let last = '', job = 0, tocado = 0;
  n.addEventListener('click', e => { const c = e.target.closest('[data-az]')?.dataset.az; if (c && Date.now() - tocado > 700) admJump(c) });
  // con el dedo: al tocar o deslizar por las letras, la lista salta a la que hay debajo
  const ir = e => {
    const y = e.touches[0].clientY, bs = [...n.children]; if (!bs.length) return;
    const b = bs.find(x => y < x.getBoundingClientRect().bottom) || bs.at(-1), c = b.dataset.az; if (c === last) return; last = c;
    bs.forEach(x => x.classList.toggle('on', x === b)); const g = $('#admbig'); g.textContent = admC = c; g.classList.add('in'); clearTimeout(admT); navigator.vibrate?.(6);
    cancelAnimationFrame(job); job = requestAnimationFrame(() => admJump(c, true));
  };
  n.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); if (document.activeElement === $('#admq')) $('#admq').blur(); last = ''; ir(e) }, { passive: false });
  n.addEventListener('touchmove', e => { e.preventDefault(); e.stopPropagation(); ir(e) }, { passive: false });
  for (const k of ['touchend', 'touchcancel']) n.addEventListener(k, e => { e.stopPropagation(); tocado = Date.now(); clearTimeout(admT); admT = setTimeout(() => $('#admbig').classList.remove('in'), 450) });
}
const admTop = () => { $('#adm').scrollTop = 0; $('#admlist').scrollTop = 0 };
function openAdm() { $('#adm').showModal(); admRender() }
$('#admout').addEventListener('click', () => { localStorage.removeItem('vino.adm'); $('#adm').close(); toast('Has salido del área personal') });
$('#admseg').addEventListener('click', e => { const b = e.target.closest('[data-at]'); if (!b) return; adm.tab = b.dataset.at; adm.q = ''; adm.rm = adm.ed = null; adm.sf = false; adm.bsure = ''; adm.n = 80; $('#admq').value = ''; admRender(); admTop() });
let aqt; $('#admq').addEventListener('input', e => { clearTimeout(aqt); aqt = setTimeout(() => { adm.q = e.target.value; adm.n = 80; admRender(); admTop() }, 120) });
const gq = q => 'https://www.google.com/search?tbm=isch&q=' + encodeURIComponent(q);
const actBtns = (kind, key, has, q) => `<a class="ic sm" href="${esc(gq(q))}" target="_blank" rel="noopener">${IC.search}<span>Buscar</span></a><button class="ic sm" data-act="paste" data-k="${kind}" data-v="${esc(key)}">${IC.paste}<span>Pegar</span></button><button class="ic sm" data-act="up" data-k="${kind}" data-v="${esc(key)}">${IC.cam}<span>Subir</span></button>${has ? `<button class="ic sm" data-act="del" data-k="${kind}" data-v="${esc(key)}">${IC.del}<span>Quitar foto</span></button>` : ''}`;
// ---- quitar vinos: uno que ya no existe se quita; uno repetido se junta con el bueno. Todo se puede recuperar ----
const admW = id => conNom(base.concat(custom).find(w => w.id === id));
function admHas(id) {
  const o = []; for (const k of ['hernan', 'baron']) { const r = rt(id, k); if (r) o.push(`nota de ${P[k]} (${num(r.s)})`) }
  const n = casaN(id); if (n) o.push(n === 1 ? '1 botella en la bodega' : n + ' botellas en la bodega');
  if (PAS.some(x => x.w === id)) o.push('sello en el pasaporte'); return o.join(', ');
}
function admDups(w) {
  const q = norm(adm.dq).trim().split(/\s+/).filter(Boolean), l = all().filter(x => x.id !== w.id && (q.length ? q.every(t => norm(x.n + ' ' + x.b + ' ' + x.r).includes(t)) : x.b === w.b)).sort((a, b) => (b.b === w.b) - (a.b === w.b) || a.n.localeCompare(b.n, 'es'));
  return l.slice(0, 30).map(x => `<button type="button" class="adup" data-act="join" data-v="${esc(x.id)}">${pic(x, 'xs')}<span><b>${esc(x.n)}</b><small>${esc(x.b)} · ${esc(x.r)}</small></span></button>`).join('') || `<p class="ahelp">${q.length ? 'No hay ningún vino con ese nombre.' : 'No hay más vinos de esta bodega: búscalo por su nombre.'}</p>`;
}
function admPanel(w) {
  const has = admHas(w.id);
  if (adm.dup) return `<div class="armp"><p><b>${esc(w.n)}</b> está repetido. ¿Cuál es el bueno, el que se queda?</p><input type="search" id="armq" placeholder="Buscar otro vino" autocomplete="off" aria-label="Buscar el vino que se queda" value="${esc(adm.dq)}"><div id="armd">${admDups(w)}</div><button type="button" class="ghost" data-act="rmno">Cancelar</button></div>`;
  return `<div class="armp"><p>¿Por qué quitas <b>${esc(w.n)}</b>?${has ? ` Tiene ${esc(has)}.` : ''}</p>
    <button type="button" class="aopt" data-act="rmyes" data-v="${esc(w.id)}"><b>Ya no existe o no lo queremos</b><small>Desaparece de la lista para los dos${has ? '. Lo que tiene guardado deja de verse, pero no se borra' : ''}</small></button>
    <button type="button" class="aopt" data-act="rmdup"><b>Está repetido</b><small>Se junta con el bueno: notas, botellas y fotos pasan a ese</small></button>
    <button type="button" class="ghost" data-act="rmno">Cancelar</button></div>`;
}
const admEdit = w => `<form class="armp" id="aredf"><label for="ared">Nombre del vino</label><input type="text" id="ared" maxlength="120" autocomplete="off" enterkeyhint="done" value="${esc(w.n)}">${w.n0 ? `<small>Nombre original: ${esc(w.n0)}</small>` : ''}
    <button type="submit" class="btn">Guardar nombre</button>${w.n0 ? '<button type="button" class="ghost" data-act="edno0">Volver al original</button>' : ''}<button type="button" class="ghost" data-act="rmno">Cancelar</button></form>`;
function admName(id, n) {
  if (!fs || !me) { toast('Falta conectar la base de datos'); return }
  const w = byId(id); if (!w) return; n = String(n).replace(/\s+/g, ' ').trim().slice(0, 120); const o = w.n0 ?? w.n;
  if (!n) { toast('Escribe un nombre'); return }
  if (n !== w.n && all().some(x => x.id !== id && x.b === w.b && norm(x.n) === norm(n))) { toast('Esa bodega ya tiene un vino con ese nombre. Si es el mismo, usa «Eliminar vino» → «Está repetido»'); return }
  adm.ed = null; document.activeElement?.blur();
  if (n !== w.n) {
    const ref = api.doc(fs, 'wines', '=' + id);
    (n === o ? api.deleteDoc(ref) : api.setDoc(ref, { n, b: '', r: NOMB, c: w.c, by: me, t: Date.now() })).catch(fail);
    toast(n === o ? 'Vuelve a tener su nombre original' : 'Nombre cambiado');
  }
  admRender();
}
// ---- bodegas: quitar una, o de golpe todas las que no tienen foto ----
const SALVA = new Set(['García Carrión']); // esta se queda aunque no tenga foto
const sinFoto = () => bodegas().filter(o => !bodPic(o.b) && !SALVA.has(o.b)).sort((a, b) => a.b.localeCompare(b.b, 'es'));
const bodHas = o => { const n = o.ws.reduce((a, w) => a + casaN(w.id), 0), p = o.ws.some(w => PAS.some(x => x.w === w.id)); return [o.rated && (o.rated === 1 ? '1 vino con nota' : o.rated + ' vinos con nota'), n && (n === 1 ? '1 botella en la bodega' : n + ' botellas en la bodega'), p && 'sello en el pasaporte'].filter(Boolean).join(', ') };
function admBodGone(l) {
  if (!fs || !me) { toast('Falta conectar la base de datos'); return }
  for (const b of l) api.setDoc(api.doc(fs, 'wines', '~b~' + bslug(b)), { n: b.slice(0, 120), b: '', r: QUIT, c: 'T', by: me, t: Date.now() }).catch(fail);
  adm.sf = false; adm.bsure = ''; toast(l.length === 1 ? 'Bodega quitada. Puedes recuperarla en «Quitados»' : `${l.length} bodegas quitadas. Puedes recuperarlas en «Quitados»`); admRender(); admTop();
}
function admSf() {
  const l = sinFoto(); if (!l.length) return '';
  if (!bgOK) return '<p class="ahelp">Cargando las fotos de las bodegas…</p>';
  if (!adm.sf) return `<button type="button" class="aopt asf" data-act="sf"><b>Bodegas sin foto (${l.length})</b><small>Mira cuáles son. Solo se quitan las que marques tú</small></button>`;
  const si = l.filter(o => adm.si.has(o.b)), nv = si.reduce((a, o) => a + o.ws.length, 0);
  return `<div class="armp asf"><p>Si solo te falta ponerle la foto, no hagas nada: se queda. Marca únicamente las que quieras quitar. Arriba salen las que tienen notas o botellas vuestras.</p>
    <div class="sfl">${l.map(o => [o, bodHas(o)]).sort((a, b) => !!b[1] - !!a[1]).map(([o, h]) => { return `<label class="sfr"><input type="checkbox" data-sf="${esc(o.b)}"${adm.si.has(o.b) ? ' checked' : ''}><span><b>${esc(o.b)}</b><small>${o.ws.length} ${o.ws.length === 1 ? 'vino' : 'vinos'}${h ? ` · <em>${esc(h)}</em>` : ''}</small></span></label>` }).join('')}</div>
    <button type="button" class="btn" data-act="sfyes"${si.length ? '' : ' disabled'}>${sfTxt(si.length, nv)}</button><button type="button" class="ghost" data-act="sfno">Cancelar</button></div>`;
}
const sfTxt = (n, v) => !n ? 'Marca las que quieras quitar' : `Quitar ${n} ${n === 1 ? 'bodega' : 'bodegas'} (${v} ${v === 1 ? 'vino' : 'vinos'})`;
function admGone(id, to) {
  if (!fs || !me) { toast('Falta conectar la base de datos'); return }
  const w = admW(id); if (!w || (to && (to === id || !byId(to)))) return;
  adm.rm = null; adm.dup = false; adm.dq = '';
  api.setDoc(api.doc(fs, 'wines', '~' + id), { n: w.n.slice(0, 120), b: to || '', r: QUIT, c: w.c, by: me, t: Date.now() }).catch(fail);
  toast(to ? `Juntado con ${byId(to).n}` : 'Vino quitado. Puedes recuperarlo en «Quitados»');
}
const admL = () => { const q = norm(adm.q).trim().split(/\s+/).filter(Boolean), ok = t => q.every(x => norm(t).includes(x)); return all().filter(w => ok(w.n + ' ' + w.b + ' ' + w.r)).sort((a, b) => a.b.localeCompare(b.b, 'es') || a.n.localeCompare(b.n, 'es')) };
const aLet = (b, prev) => prev != null && az1(prev) === az1(b) ? '' : `<h3 class="alet" data-l="${az1(b)}">${az1(b)}</h3>`; // solo se ve en el ordenador
const admRows = (a, z) => admL().map((w, i, l) => i < a || i >= z ? '' : `${aLet(w.b, l[i - 1]?.b)}<div class="arow" data-l="${az1(w.b)}"><div class="athumb">${pic(w, 'xs')}</div><div class="atx"><b>${esc(w.n)}</b><small>${esc(w.b)} · ${esc(w.r)}</small><div class="aact">${actBtns('w', w.id, !!TH[w.id], w.n + (norm(w.n).includes(norm(w.b)) ? '' : ' ' + w.b) + ' botella vino')}<button class="ic sm" data-act="ed" data-v="${esc(w.id)}" aria-expanded="${adm.ed === w.id}">${IC.edit}<span>Editar nombre</span></button><button class="ic sm" data-act="rm" data-v="${esc(w.id)}" aria-expanded="${adm.rm === w.id}">${IC.del}<span>Eliminar vino</span></button></div>${adm.rm === w.id ? admPanel(w) : adm.ed === w.id ? admEdit(w) : ''}</div></div>`).join('');
function admRender() {
  if (!$('#adm').open || ['armq', 'ared'].includes(document.activeElement?.id)) return;
  document.querySelectorAll('#admseg [data-at]').forEach(b => b.setAttribute('aria-selected', b.dataset.at === adm.tab));
  $('#admhelp').hidden = adm.tab === 'quitados'; { const b = document.querySelector('#admseg [data-at=quitados]'); if (b) b.textContent = 'Quitados' + (GONE.size + GONEB.size ? ` (${GONE.size + GONEB.size})` : '') }
  $('#admq').placeholder = adm.tab === 'bodegas' ? 'Buscar bodega' : 'Buscar vino o bodega';
  const q = norm(adm.q).trim().split(/\s+/).filter(Boolean), ok = t => q.every(x => norm(t).includes(x));
  let h = '';
  if (adm.tab === 'bodegas') {
    const m = new Map(); all().forEach(w => m.set(w.b, (m.get(w.b) || 0) + 1));
    const l = [...m.keys()].filter(ok).sort((a, b) => a.localeCompare(b, 'es'));
    const done = [...m.keys()].filter(b => BG[bslug(b)] || BG0[bslug(b)]).length;
    $('#adminfo').textContent = `${done} de ${m.size} bodegas con foto. Pega la foto una vez y sale de fondo en todos sus vinos.`;
    h = (q.length ? '' : admSf()) + l.map((b, i) => { const u = BG[bslug(b)] || BG0[bslug(b)]; return `${aLet(b, l[i - 1])}<div class="arow abod" data-l="${az1(b)}"><div class="athumb bg" data-i="${esc(b.replace(/^(bodegas?|finca|pago|dominio|marqués|viña|la|el|los|las|de|del) /i, '')[0].toUpperCase())}">${u ? `<img src="${u}" alt="" loading="lazy" decoding="async" data-bgw>` : ''}</div><div class="atx"><b>${esc(b)}</b><small>${m.get(b)} ${m.get(b) === 1 ? 'vino' : 'vinos'}${u ? '' : ' · sin foto'}</small><div class="aact">${actBtns('b', b, !!BG[bslug(b)], 'bodega ' + b)}<button class="ic sm" data-act="bod" data-v="${esc(b)}">${IC.del}<span>${adm.bsure === b ? 'Pulsa otra vez para eliminarla' : 'Eliminar bodega'}</span></button></div></div></div>` }).join('');
  } else if (adm.tab === 'quitados') {
    const l = [...GONE].map(([id, x]) => ({ id, ...x, w: admW(id) })).filter(x => ok(x.n + ' ' + (x.w?.b || ''))).sort((a, b) => b.t - a.t);
    $('#adminfo').textContent = GONE.size + GONEB.size ? 'Lo que habéis quitado. Al recuperarlo vuelve con todo lo que tenía.' : 'Aquí salen los vinos y bodegas que quitéis, por si os arrepentís.';
    h = [...GONEB].filter(([b]) => ok(b)).sort((a, b) => a[0].localeCompare(b[0], 'es')).map(([b, x]) => { const n = base.concat(custom).filter(w => w.b === b).length; return `<div class="arow"><div class="atx"><b>${esc(b)}</b><small>Bodega entera · ${n} ${n === 1 ? 'vino' : 'vinos'}</small><small>Quitada${P[x.by] ? ' por ' + P[x.by] : ''}${x.t ? ' el ' + day(x.t) : ''}</small><div class="aact"><button class="ic sm" data-act="bback" data-v="${esc(b)}"><span>Recuperar</span></button></div></div></div>` }).join('') +
      l.map(x => `<div class="arow"><div class="atx"><b>${esc(x.n)}</b><small>${esc(x.w ? x.w.b + ' · ' + x.w.r : 'Ya no está en el catálogo')}</small><small>${x.to ? 'Juntado con ' + esc(admW(x.to)?.n || 'otro vino') : 'Quitado'}${P[x.by] ? ' por ' + P[x.by] : ''}${x.t ? ' el ' + day(x.t) : ''}</small><div class="aact"><button class="ic sm" data-act="back" data-v="${esc(x.id)}"><span>Recuperar</span></button></div></div></div>`).join('') || (GONE.size + GONEB.size ? '' : '<p class="empty">No habéis quitado nada.</p>');
  } else {
    const l = admL();
    const done = all().filter(w => TH[w.id]).length;
    $('#adminfo').textContent = `${done} de ${all().length} vinos con foto de botella.`;
    adm.tot = l.length;
    h = admRows(0, adm.n);
  }
  $('#admlist').innerHTML = h || '<p class="empty">No hay resultados.</p>';
  admAz();
}
// lo que llega de Firebase: muchos avisos seguidos, un solo repintado
let admSt = 0; const admSoon = () => { if (!admSt) admSt = setTimeout(() => { admSt = 0; admRender() }, 60) };
$('#admlist').addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const ac = b.dataset.act;
  if (ac === 'rm') { document.activeElement?.blur(); adm.ed = null; adm.rm = adm.rm === b.dataset.v ? null : b.dataset.v; adm.dup = false; adm.dq = ''; admRender(); document.querySelector('.armp')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return }
  if (ac === 'sf') { adm.sf = true; adm.si = new Set(); admRender(); return }
  if (ac === 'sfno') { adm.sf = false; admRender(); return }
  if (ac === 'sfyes') { if (bgOK) admBodGone(sinFoto().map(o => o.b).filter(x => adm.si.has(x))); return }
  if (ac === 'bod') { if (adm.bsure === b.dataset.v) admBodGone([b.dataset.v]); else { adm.bsure = b.dataset.v; admRender() } return }
  if (ac === 'bback') { if (fs) { api.deleteDoc(api.doc(fs, 'wines', '~b~' + bslug(b.dataset.v))).catch(fail); toast('Bodega recuperada') } return }
  if (ac === 'ed') { document.activeElement?.blur(); adm.rm = null; adm.ed = adm.ed === b.dataset.v ? null : b.dataset.v; admRender(); const i = $('#ared'); if (i) { i.focus({ preventScroll: true }); i.setSelectionRange(i.value.length, i.value.length); i.closest('.armp').scrollIntoView({ block: 'nearest', behavior: 'smooth' }) } return }
  if (ac === 'edno0') { const w = byId(adm.ed); if (w) admName(w.id, w.n0); return }
  if (ac === 'rmno') { adm.rm = adm.ed = null; document.activeElement?.blur(); admRender(); return }
  if (ac === 'rmdup') { adm.dup = true; adm.dq = ''; admRender(); return }
  if (ac === 'rmyes') { admGone(b.dataset.v); admRender(); return }
  if (ac === 'join') { document.activeElement?.blur(); admGone(adm.rm, b.dataset.v); admRender(); return }
  if (ac === 'back') { if (fs) { api.deleteDoc(api.doc(fs, 'wines', '~' + b.dataset.v)).catch(fail); toast('Vino recuperado') } return }
  const k = b.dataset.k, v = b.dataset.v, set = f => k === 'b' ? bodegaPhoto(f, v) : bottlePhoto(f, v);
  if (b.dataset.act === 'paste') pasteImg(set);
  else if (b.dataset.act === 'up') { adm.target = set; $('#admf').click() }
  else if (b.dataset.act === 'del' && fs) {
    if (k === 'b') { for (const x of [v, ...Object.keys(BJUNTA).filter(x => BJUNTA[x] === v)]) api.deleteDoc(api.doc(fs, 'bodegas', bslug(x))).catch(fail); delete BG[bslug(v)]; toast('Fondo quitado') }
    else { api.deleteDoc(api.doc(fs, 'thumbs', v)).catch(fail); delete TH[v]; delete THm[v]; CUT0.delete(v); cutSave(v); scheduleRefresh(); toast('Vuelve a salir la botella dibujada') }
    admRender();
  }
});
$('#admlist').addEventListener('change', e => { const b = e.target.dataset?.sf; if (!b) return; if (e.target.checked) adm.si.add(b); else adm.si.delete(b);
  const l = sinFoto().filter(o => adm.si.has(o.b)), y = document.querySelector('[data-act=sfyes]'); if (y) { y.disabled = !l.length; y.textContent = sfTxt(l.length, l.reduce((a, o) => a + o.ws.length, 0)) } });
$('#admlist').addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'aredf') admName(adm.ed, $('#ared').value) });
$('#admlist').addEventListener('input', e => { if (e.target.id !== 'armq') return; adm.dq = e.target.value; const w = byId(adm.rm); if (w) $('#armd').innerHTML = admDups(w) });
$('#admf').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f && adm.target) adm.target(f) });

// ---- Botella en 3D en la ficha: la foto envuelve un cuerpo redondo. Al girar, la etiqueta se mueve por el cristal y los brillos se quedan quietos ----
const VS3 = 'attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}';
const FS3 = `precision highp float;varying vec2 v;uniform sampler2D T,P,F,L;uniform vec2 S;uniform float ry,rx,pad;
vec2 row1(float y){vec4 q=texture2D(P,vec2(.5,(y+.5)/S.y));return vec2(q.r*65280.+q.g*255.,q.b*65280.+q.a*255.)/65535.*S.x;}
vec2 row(float y){y=clamp(y,0.,S.y-1.);float f=floor(y);return mix(row1(f),row1(min(f+1.,S.y-1.)),y-f);}
float rad(float y){vec2 e=row(y);return (e.y-e.x)*.5;}
void main(){
  float X=v.x*S.x,Y=v.y*(S.y+pad),y=Y,u=0.,R=1.;vec2 e;
  for(int i=0;i<3;i++){e=row(y);R=max(1.,(e.y-e.x)*.5);u=clamp((X-(e.x+e.y)*.5)/R,-1.,1.);y=Y-R*sin(rx)*sqrt(1.-u*u);}
  vec4 sil=texture2D(T,vec2(X/S.x,(clamp(y,-1.,S.y+1.)+.5)/S.y));
  float al=sil.a*step(-.5,y)*(1.-smoothstep(S.y-1.5,S.y-.2,y));if(al<.004){gl_FragColor=vec4(0.);return;}
  float th=asin(u),z=cos(th),ph=th+ry,sg=ph<0.?-1.:1.,ap=abs(ph),mx=(e.x+e.y)*.5,ty=(y+.5)/S.y;
  // la foto se separa en dibujo y luz (L): el dibujo gira con la botella y la luz se queda quieta en su sitio.
  // Lo que asoma por el lado, que la foto no tiene, sale liso (F: papel o cristal de esa fila) y recibe la misma luz: no hay costura
  float up_=sg*min(sin(min(ap,1.5708)),.965),lt=(floor(y)+.5)/S.y;
  vec4 c=texture2D(T,vec2((mx+up_*R)/S.x,ty));vec3 k=c.a>.02?c.rgb/c.a:sil.rgb/max(sil.a,.02);
  vec4 l0=texture2D(L,vec2(up_*.5+.5,lt)),l1=texture2D(L,vec2(u*.5+.5,lt));vec3 fl=texture2D(F,vec2(.5,lt)).rgb;
  float w=smoothstep(1.12,1.36,ap)*smoothstep(0.,.1,abs(ry));
  if(l1.a>.5){k=mix(k/max(l0.rgb*2.,.2),fl,w)*l1.rgb*2.;}
  else{vec3 a0=l0.rgb*2.-1.,a1=l1.rgb*2.-1.,p0=clamp(a0,0.,.8),p1=clamp(a1,0.,.8);
    vec3 b=max((k-min(a0,0.)-p0)/(1.-p0),0.);b=mix(b,fl,w);k=max(b+p1*(1.-min(b,1.))+min(a1,0.),0.);}
  float h=S.y*.012,sl=(rad(y+h)-rad(y-h))/(2.*h);
  vec3 N=normalize(vec3(u,-sl,z));
  float d=max(0.,dot(N,normalize(vec3(-.3,-.16,.94))));
  float lu=dot(k,vec3(.3,.59,.11)),gl=1.-smoothstep(.3,.7,lu);
  k*=.46+.6*pow(d,.7);
  float ends=smoothstep(0.,.05,(S.y-y)/S.y)*smoothstep(0.,.02,y/S.y),up=exp(-sl*sl*5.)*ends;
  float s1=smoothstep(.17,.05,abs(th+.66)),s2=exp(-pow((th-1.0)/.1,2.)),s3=exp(-pow((th+.2)/.34,2.));
  float hd=pow(max(0.,dot(N,normalize(vec3(-.42,-.62,.66)))),26.)*ends;
  k+=vec3(1.,.97,.93)*((s1*(.05+.34*gl)+s2*(.03+.17*gl)+s3*.035*gl)*up+hd*.42*gl);
  k+=vec3(1.,.86,.74)*pow(1.-z,4.)*.13*gl*ends;
  gl_FragColor=vec4(min(k,1.)*al,al);
}`;
const B3 = { cv: null, gl: null, src: null, U: null, tx: 0, ty: 0, x: 0, y: 0, drag: null, on: false, raf: 0, t0: 0, tok: 0 };
const b3dCalm = matchMedia('(prefers-reduced-motion:reduce)');
function b3dInit() {
  const cv = document.createElement('canvas'), gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false }); if (!gl) return false;
  const pr = gl.createProgram();
  for (const [t, c] of [[gl.VERTEX_SHADER, VS3], [gl.FRAGMENT_SHADER, FS3]]) { const o = gl.createShader(t); gl.shaderSource(o, c); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(o)); return false } gl.attachShader(pr, o) }
  gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return false; gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const tex = (n, f) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v) };
  tex(0, gl.LINEAR); tex(1, gl.NEAREST); tex(2, gl.LINEAR); tex(3, gl.LINEAR);
  B3.U = {}; for (const n of ['T', 'P', 'F', 'L', 'S', 'ry', 'rx', 'pad']) B3.U[n] = gl.getUniformLocation(pr, n);
  gl.uniform1i(B3.U.T, 0); gl.uniform1i(B3.U.P, 1); gl.uniform1i(B3.U.F, 2); gl.uniform1i(B3.U.L, 3);
  cv.className = 'b3d'; cv.addEventListener('webglcontextlost', () => { cv.remove(); $('#shpic')?.classList.remove('gl'); B3.cv = B3.gl = B3.src = null });
  B3.cv = cv; B3.gl = gl; return true;
}
// contorno fila a fila (medio ancho y centro), suavizado para que la luz no haga escalones
function b3dRows(o) {
  const W = o.width, H = o.height, d = o.getContext('2d').getImageData(0, 0, W, H).data, L = new Float32Array(H), R = new Float32Array(H); let pl = 0, pr = W - 1;
  for (let j = 0; j < H; j++) {
    let l = -1, r = -1; for (let i = 0; i < W; i++) { const a = d[(j * W + i) * 4 + 3]; if (a > 20) { if (l < 0) l = i + 1 - a / 255; r = i - 1 + a / 255 } }
    if (l < 0 || r - l < 3) { l = pl; r = pr } pl = L[j] = l; pr = R[j] = r;
  }
  const sm = A => { const k = Math.max(1, Math.round(H / 260)), o = new Float32Array(H); for (let j = 0; j < H; j++) { let s = 0, n = 0; for (let i = -k; i <= k; i++) { const q = j + i; if (q >= 0 && q < H) { s += A[q]; n++ } } o[j] = s / n } return o };
  const l = sm(L), r = sm(R), b = new Uint8Array(H * 4);
  for (let j = 0; j < H; j++) { const p = Math.round(Math.max(0, l[j]) / W * 65535), q = Math.round(Math.min(W, r[j]) / W * 65535); b.set([p >> 8, p & 255, q >> 8, q & 255], j * 4) }
  return b;
}
// Separa la foto en dibujo y luz. F: color liso de cada fila (papel o cristal). L: la luz de la foto, a lo ancho de la botella, en cada fila
// (en las filas de papel multiplica, alfa 255; en las de cristal suma, alfa 0)
function b3dLight(o) {
  const W = o.width, H = o.height, d = o.getContext('2d').getImageData(0, 0, W, H).data, N = 48, G = new Float32Array(H * N * 3), F = new Float32Array(H * 3), Z = new Uint8Array(H), PS = new Float32Array(H);
  const med = (v, q) => { v.sort((a, b) => a - b); return v[Math.min(v.length - 1, v.length * q | 0)] }, lum = (A, k) => A[k] * .3 + A[k + 1] * .59 + A[k + 2] * .11;
  let j0 = -1;
  for (let j = 0; j < H; j++) { // la fila, estirada a N puntos de lado a lado
    let a = 0, b = W - 1; while (a < b && d[(j * W + a) * 4 + 3] <= 250) a++; while (b > a && d[(j * W + b) * 4 + 3] <= 250) b--;
    if (b - a < 6) { if (j) { G.copyWithin(j * N * 3, (j - 1) * N * 3, j * N * 3); F.copyWithin(j * 3, j * 3 - 3, j * 3); Z[j] = Z[j - 1] } continue }
    if (j0 < 0) j0 = j;
    for (let n = 0; n < N; n++) { const x = a + (b - a) * n / (N - 1), p = (j * W + Math.max(a + 1, Math.min(b - 1, Math.round(x)))) * 4, q = (j * N + n) * 3; G[q] = d[p]; G[q + 1] = d[p + 1]; G[q + 2] = d[p + 2] }
    const l = []; for (let n = 2; n < 14; n++) l.push((j * N + n) * 3, (j * N + N - 1 - n) * 3);
    l.sort((x, y) => lum(G, x) - lum(G, y)); const hi = lum(G, l[17]), m = l[12], sat = Math.max(G[m], G[m + 1], G[m + 2]) - Math.min(G[m], G[m + 1], G[m + 2]);
    const sd = z => { const v = []; for (let n = 2; n < 12; n++) v.push(lum(G, (j * N + (z ? N - 1 - n : n)) * 3)); return med(v, .7) }; // papel solo si lo hay en los dos costados: un brillo o un medallón no lo son
    PS[j] = hi > 150 ? Math.min(sd(0), sd(1)) : 0; Z[j] = PS[j] > 115 ? 1 : 0; const f = Z[j] ? 16 : sat > 45 ? 10 : 5;
    for (let c = 0; c < 3; c++) F[j * 3 + c] = (G[l[f] + c] + G[l[f + 1] + c] + G[l[f + 2] + c]) / 3;
  }
  { const v = []; for (let j = 0; j < H; j++) if (Z[j]) v.push(PS[j]); const ref = v.length ? med(v, .6) : 0; for (let j = 0; j < H; j++) if (PS[j] < ref * .78) Z[j] = 0 }
  if (j0 > 0) for (let j = 0; j < j0; j++) { G.copyWithin(j * N * 3, j0 * N * 3, (j0 + 1) * N * 3); F.copyWithin(j * 3, j0 * 3, j0 * 3 + 3); Z[j] = Z[j0] }
  // huecos entre papel y papel (texto o dibujo hasta el borde): también son papel. Y una tira suelta de brillo no lo es
  for (let j = 0, u = -1; j < H; j++) if (Z[j]) { if (u >= 0 && j - u < H * .1) for (let n = u + 1; n < j; n++) Z[n] = 1; u = j }
  const seg = []; for (let j = 0; j < H;) { let e = j; while (e < H && Z[e] === Z[j]) e++; if (Z[j] && e - j < H * .05) for (let n = j; n < e; n++) Z[n] = 0; j = e }
  for (let j = 0; j < H;) { let e = j; while (e < H && Z[e] === Z[j]) e++; seg.push([j, e]); j = e }
  // color liso: mediana en vertical sin salirse del tramo (quita las líneas de texto)
  const r = Math.max(2, Math.round(H * .045)), st = Math.max(1, r >> 4), F2 = new Float32Array(H * 3);
  for (const [a, b] of seg) for (let j = a; j < b; j++) for (let c = 0; c < 3; c++) { const v = []; for (let i = -r; i <= r; i += st) { const y = j + i; if (y >= a && y < b) v.push(F[y * 3 + c]) } F2[j * 3 + c] = v.length ? med(v, Z[j] ? .65 : .5) : F[j * 3 + c] }
  const out = new Uint8Array(H * N * 4), step = Math.max(1, H >> 8);
  const smooth = P => { const Q = P.slice(); for (let n = 0; n < N; n++) for (let c = 0; c < 3; c++) P[n * 3 + c] = (Q[Math.max(0, n - 1) * 3 + c] + 2 * Q[n * 3 + c] + Q[Math.min(N - 1, n + 1) * 3 + c]) / 4; return P };
  const prof = (a, b, light, q) => { const P = new Float32Array(N * 3), dy = Math.max(1, (b - a) / 40 | 0); for (let n = 0; n < N; n++) for (let c = 0; c < 3; c++) { const v = []; for (let j = a; j < b; j += dy) { if (!!Z[j] !== light) continue; const g = G[(j * N + n) * 3 + c], f = F2[j * 3 + c]; v.push(light ? g / Math.max(f, 30) : g - f) } P[n * 3 + c] = v.length ? med(v, q) : light ? 1 : 0 } return P };
  const glass = prof(H * .3 | 0, H, false, .4); // brillos del cristal en todo el cuerpo: sirven donde un medallón o una etiqueta estrecha tapan los de esa altura
  for (const [a, b] of seg) {
    if (Z[a]) {
      const P = smooth(prof(a, b, true, .78)); for (let n = 0; n < N; n++) { const mid = Math.abs(n / (N - 1) * 2 - 1) < .7; for (let c = 0; c < 3; c++) P[n * 3 + c] = Math.max(mid ? .78 : .3, Math.min(1.5, P[n * 3 + c])) }
      for (let j = a; j < b; j++) for (let n = 0; n < N; n++) { const q = (j * N + n) * 4; for (let c = 0; c < 3; c++) out[q + c] = P[n * 3 + c] * 127.5; out[q + 3] = 255 }
    } else for (let j = a; j < b; j += step) {
      const P = prof(Math.max(a, j - r), Math.min(b, j + r + 1), false, .5);
      for (let n = 0; n < N; n++) { const t = Math.abs(n / (N - 1) * 2 - 1), dl = Math.abs(lum(P, n * 3) - lum(glass, n * 3)); const lo = t > .75 ? 80 : 25, w = Math.max(0, Math.min(1, (dl - lo) / 45)); for (let c = 0; c < 3; c++) P[n * 3 + c] += (glass[n * 3 + c] - P[n * 3 + c]) * w }
      smooth(P); for (let y = j; y < Math.min(b, j + step); y++) for (let n = 0; n < N; n++) { const q = (y * N + n) * 4; for (let c = 0; c < 3; c++) out[q + c] = Math.max(0, Math.min(255, P[n * 3 + c] / 2 + 127.5)); out[q + 3] = 0 }
    }
  }
  // la luz del cristal se suaviza de arriba abajo, sin mezclarse con la etiqueta
  for (const [a, b] of seg) if (!Z[a]) for (let n = 0; n < N; n++) for (let c = 0; c < 3; c++) {
    const at = y => out[(Math.max(a, Math.min(b - 1, y)) * N + n) * 4 + c], h = Math.max(2, r >> 1), v = new Uint8Array(b - a); let m = 0;
    for (let y = a - h; y <= a + h; y++) m += at(y);
    for (let y = a; y < b; y++) { v[y - a] = m / (2 * h + 1); m += at(y + h + 1) - at(y - h) }
    for (let y = a; y < b; y++) out[(y * N + n) * 4 + c] = v[y - a];
  }
  const f = new Uint8Array(H * 4); for (let j = 0; j < H; j++) { for (let c = 0; c < 3; c++) f[j * 4 + c] = F2[j * 3 + c]; f[j * 4 + 3] = 255 }
  return { F: f, L: out, N };
}
// La foto de la bodega, en el ordenador, si hay que ampliarla, el navegador la estira tal cual y se ven los
// cuadritos de la compresión: aquí se limpian primero, se amplía por pasos con suavidad y se recupera un poco de definición
const HDB = new Map();
function bgHD(im, W, H) {
  const w = im.width, h = im.height, c = canvas(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
  const I = x.getImageData(0, 0, w, h), p = I.data, q = new Uint8ClampedArray(p), T = new Float32Array(766);
  for (let i = 0; i < 766; i++) T[i] = Math.exp(-i * i / 420); // solo mezcla puntos parecidos: borra cuadritos y respeta los bordes
  const O = []; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (dx * dx + dy * dy < 6) O.push([(dy * w + dx) * 4, Math.exp(-(dx * dx + dy * dy) / 3.4)]);
  for (let y = 2; y < h - 2; y++) for (let X = 2; X < w - 2; X++) {
    const k = (y * w + X) * 4, r = q[k], g = q[k + 1], b = q[k + 2]; let R = 0, G = 0, B = 0, S = 0;
    for (const [o, s] of O) { const n = k + o, t = s * T[Math.abs(q[n] - r) + Math.abs(q[n + 1] - g) + Math.abs(q[n + 2] - b)]; R += q[n] * t; G += q[n + 1] * t; B += q[n + 2] * t; S += t }
    p[k] = r * .25 + R / S * .75; p[k + 1] = g * .25 + G / S * .75; p[k + 2] = b * .25 + B / S * .75;
  }
  x.putImageData(I, 0, 0);
  const K = Math.max(W / w, H / h); let z = c, f = 1;
  while (f < K) { f = Math.min(K, f * 1.5); const n = canvas(Math.round(w * f), Math.round(h * f)), y = n.getContext('2d', { willReadFrequently: true }); y.imageSmoothingQuality = 'high'; y.drawImage(z, 0, 0, n.width, n.height); z = n }
  // definición: máscara de enfoque suave y con tope, para que no salgan halos
  const zw = z.width, zh = z.height, zx = z.getContext('2d', { willReadFrequently: true }), J = zx.getImageData(0, 0, zw, zh), a = J.data, rd = Math.max(1, Math.round(K)), L = new Float32Array(zw * zh), M = new Float32Array(zw * zh), V = new Float32Array(zw * zh);
  for (let n = 0; n < L.length; n++) L[n] = a[n * 4] * .3 + a[n * 4 + 1] * .59 + a[n * 4 + 2] * .11;
  const D = 2 * rd + 1, cl = (v, m) => v < 0 ? 0 : v > m ? m : v;
  for (let y = 0; y < zh; y++) { let m = 0, o = y * zw; for (let n = -rd; n <= rd; n++) m += L[o + cl(n, zw - 1)]; for (let n = 0; n < zw; n++) { M[o + n] = m / D; m += L[o + cl(n + rd + 1, zw - 1)] - L[o + cl(n - rd, zw - 1)] } }
  for (let X = 0; X < zw; X++) { let m = 0; for (let n = -rd; n <= rd; n++) m += M[cl(n, zh - 1) * zw + X]; for (let n = 0; n < zh; n++) { V[n * zw + X] = m / D; m += M[cl(n + rd + 1, zh - 1) * zw + X] - M[cl(n - rd, zh - 1) * zw + X] } }
  for (let n = 0; n < L.length; n++) { const d = Math.max(-12, Math.min(12, (L[n] - V[n]) * .4)); a[n * 4] += d; a[n * 4 + 1] += d; a[n * 4 + 2] += d }
  zx.putImageData(J, 0, 0); return z;
}
function bgFit() {
  const e = $('#bgimg'), p = e?.parentElement; if (!e || !p.clientWidth) return;
  if (!e.complete || !e.naturalWidth) { e.addEventListener('load', bgFit, { once: true }); return }
  // foto pequeña: a la derecha y casi a su tamaño, fundida en el fondo oscuro (.cine). Foto grande: a todo el ancho
  const pw = p.clientWidth, nw = Number(e.dataset.nw ||= e.naturalWidth), nh = Number(e.dataset.nh ||= e.naturalHeight), fw = DESK.matches ? Math.min(pw, Math.max(pw * .5, p.clientHeight * nw / nh, nw * 1.2)) : pw, cine = fw < pw * .86;
  p.classList.toggle('cine', cine); e.style.width = cine ? Math.round(fw) + 'px' : ''; e.classList.add('fit');
  const src = e.dataset.src, d = Math.min(2, devicePixelRatio || 1), W = Math.min(2560, Math.round((cine ? fw : pw) * 1.05 * d)), H = Math.round(p.clientHeight * 1.05 * d);
  if (!DESK.matches || e.dataset.hd || Math.max(W / e.naturalWidth, H / e.naturalHeight) < 1.12) return;
  e.dataset.hd = 1; const key = src.length + src.slice(-60), put = async u => { const i = new Image(); i.src = u; await i.decode(); if ($('#bgimg') === e) e.src = u };
  if (HDB.has(key)) { put(HDB.get(key)).catch(() => { }); return }
  bgWork(e, W, H).then(b => { const u = URL.createObjectURL(b); HDB.set(key, u); if (HDB.size > 8) { const [k, v] = HDB.entries().next().value; HDB.delete(k); URL.revokeObjectURL(v) } return put(u) }).catch(x => console.info('foto de bodega sin mejorar', x));
}
// El cálculo va en segundo plano (otro hilo): la ficha y la botella no se paran. Si el navegador no puede, se queda la foto normal
async function bgWork(im, W, H) {
  const bmp = await createImageBitmap(im), src = URL.createObjectURL(new Blob([`const canvas=(w,h)=>new OffscreenCanvas(w,h);${bgHD};onmessage=async e=>{try{const [b,W,H]=e.data;postMessage(await bgHD(b,W,H).convertToBlob({type:'image/jpeg',quality:.93}))}catch(x){postMessage(null)}}`], { type: 'text/javascript' }));
  const wk = new Worker(src);
  try { return await new Promise((ok, no) => { wk.onmessage = e => e.data ? ok(e.data) : no('fallo'); wk.onerror = no; setTimeout(no, 15000, 'tarda'); wk.postMessage([bmp, W, H], [bmp]) }) } finally { wk.terminate(); URL.revokeObjectURL(src) }
}
const bgRO = new ResizeObserver(() => bgFit()); // al abrirse la ficha y si cambia el tamaño de la ventana
async function b3dShow() {
  const id = st.open, box = $('#shpic'), im = box?.querySelector('img.cut'), src = TH[id]; if (!im || !src) return;
  if (B3.gl === false || (!B3.gl && !b3dInit())) { B3.gl = false; return }
  const tok = ++B3.tok, gl = B3.gl;
  try {
    if (B3.src !== src) {
      const o = await cutOne(src, THm[id]?.mask, true); if (!o || tok !== B3.tok || !B3.gl) return;
      const W = o.width, H = o.height, rows = b3dRows(o);
      gl.activeTexture(gl.TEXTURE0); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, o);
      gl.activeTexture(gl.TEXTURE1); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, rows);
      const lz = b3dLight(o); gl.activeTexture(gl.TEXTURE2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, lz.F);
      gl.activeTexture(gl.TEXTURE3); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, lz.N, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, lz.L);
      B3.src = src; B3.W = W; B3.H = H; B3.pad = Math.ceil(W * .1);
    }
    await im.decode?.().catch(() => {}); if (tok !== B3.tok || !im.isConnected) return;
    // medidas de la botella de verdad, no del hueco: así nunca sale estirada, aunque la foto de debajo no haya cargado
    const H0 = im.offsetHeight, W0 = im.naturalWidth ? im.offsetWidth : parseFloat(getComputedStyle(im).maxWidth) || 1e4; if (!H0) return;
    const f = Math.min(W0 / B3.W, H0 / B3.H), w = B3.W * f, h = B3.H * f; if (!im.naturalWidth) im.style.width = w + 'px';
    const dx = im.naturalWidth ? (W0 - w) / 2 : 0, dy = (H0 - h) / 2;
    const k = Math.min(devicePixelRatio || 1, 3), cv = B3.cv, hp = h * (B3.H + B3.pad) / B3.H;
    cv.width = Math.round(w * k); cv.height = Math.round(hp * k); cv.style.cssText = `left:${im.offsetLeft + dx}px;top:${im.offsetTop + dy}px;width:${w}px;height:${hp}px`;
    gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(B3.U.S, B3.W, B3.H); gl.uniform1f(B3.U.pad, B3.pad);
    B3.x = B3.y = B3.tx = B3.ty = 0; B3.drag = null; B3.t0 = performance.now(); b3dDraw(0, .11); box.append(cv); box.classList.add('gl');
    cancelAnimationFrame(B3.raf); if (!b3dCalm.matches) B3.raf = requestAnimationFrame(b3dTick);
  } catch (e) { console.warn(e) }
}
function b3dDraw(ry, rx) { const gl = B3.gl; gl.uniform1f(B3.U.ry, ry); gl.uniform1f(B3.U.rx, rx); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) }
function b3dTick(t) {
  const cv = B3.cv; if (!cv?.isConnected || !st.open) return;
  B3.raf = requestAnimationFrame(b3dTick);
  if (!B3.drag && !B3.live && (B3.odd = !B3.odd)) return; // en reposo, la mitad de fotogramas
  if (document.hidden || $('#sheetIn').scrollTop > 420) return;
  const s = (t - B3.t0) / 1000, q = B3.drag ? .45 : .09; B3.x += (B3.tx - B3.x) * q; B3.y += (B3.ty - B3.y) * q;
  B3.live = Math.abs(B3.tx - B3.x) + Math.abs(B3.ty - B3.y) > .004;
  const ry = B3.x + Math.sin(s * .75) * .15 * Math.min(1, s / 1.5) * (B3.drag ? 0 : 1); b3dDraw(ry, Math.max(.02, .11 + B3.y));
  const bg = $('#bgimg'), lim = (v, m) => Math.max(-m, Math.min(m, v)).toFixed(3); if (bg) bg.style.transform = `translate3d(${lim(ry * 3, 2)}%,${lim(B3.y * 8, 2)}%,0) scale(1.05)`; // el fondo se mueve menos que la botella: queda por delante. Nunca enseña el borde
}
{ // con el ratón sigue al puntero; con el dedo (o arrastrando) se gira
  const s = $('#sheetIn'), c = (v, m) => Math.max(-m, Math.min(m, v)), fine = matchMedia('(hover:hover) and (pointer:fine)');
  s.addEventListener('pointerdown', e => { if (e.target.closest('#shpic') && B3.cv?.isConnected) B3.drag = { x: e.clientX, b: B3.x } });
  addEventListener('pointermove', e => {
    if (!B3.cv?.isConnected || !st.open) return;
    if (B3.drag) { B3.tx = c(B3.drag.b - (e.clientX - B3.drag.x) / 150, .46); return }
    if (!fine.matches || e.pointerType !== 'mouse') return;
    const r = B3.cv.getBoundingClientRect(), h = $('#hero')?.getBoundingClientRect(); if (!h || e.clientY > h.bottom) { B3.tx = B3.ty = 0; return }
    B3.tx = c((r.left + r.width / 2 - e.clientX) / 420, 1) * .24; B3.ty = c((r.top + r.height / 2 - e.clientY) / 320, 1) * -.07;
  }, { passive: true });
  const off = () => { if (B3.drag) { B3.drag = null; B3.tx = B3.ty = 0 } };
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, off);
}
function refreshPic() { const w = byId(st.open), e = $('#shpic'); if (w && e) { e.innerHTML = pic(w, 'lg'); b3dShow() } }
let pvEdit = false, pvDraft = null;
const phMap = p => p.lugar ? `https://www.google.com/maps/search/${encodeURIComponent(p.lugar + (p.dir ? ', ' + p.dir : ''))}/@${p.lat},${p.lng},18z` : `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;
function renderPvLoc() {
  const b = $('#pvloc'), p = pv; if (!b || !p) return;
  const when = p.tk && Math.abs(p.tk - p.t) > 600000 ? `<small class="pvw">Hecha el ${day(p.tk)} a las ${hora(p.tk)} · subida el ${day(p.t)}</small>` : '';
  if (pvEdit) {
    const d = pvDraft, names = [...new Set(SITES.map(x => x.lugar))].sort((a, b) => a.localeCompare(b, 'es'));
    b.innerHTML = `<div class="pve"><label class="lb" for="pvl">Sitio</label><input id="pvl" list="pvls" maxlength="80" autocomplete="off" placeholder="Ej. Bar Debla, casa de Baron…" value="${esc(d.lugar)}"><datalist id="pvls">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
      <small class="pvw" id="pvdi">${d.lat != null ? `${IC.pin} ${esc(d.dir || `${d.lat}, ${d.lng}`)}` : 'Sin punto en el mapa'}</small>
      <div class="smacts"><button type="button" class="ghost sm" id="pvhere">📍 Donde estoy ahora</button><button type="button" class="ghost sm" id="pvpaste">Pegar enlace de Maps</button></div>
      <div class="acts"><button type="button" class="btn" id="pvsave">Guardar</button><button type="button" class="ghost" id="pvcancel">Cancelar</button>${p.lat != null || p.lugar ? '<button type="button" class="ghost" id="pvrm">Quitar</button>' : ''}</div></div>`;
    return;
  }
  b.innerHTML = (p.lat != null || p.lugar ? `<a class="pvl" href="${esc(p.lat != null ? phMap(p) : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(p.lugar))}" target="_blank" rel="noopener">${IC.pin}<span><b>${esc(p.lugar || p.dir || 'Ver dónde se hizo')}</b>${p.lugar && p.dir ? `<small>${esc(p.dir)}</small>` : ''}<small class="pvgo">Ver en Google Maps</small></span></a>
      ${p.lat != null ? `<div class="pvmap"><iframe title="Mapa de dónde se hizo la foto" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps?q=${p.lat},${p.lng}&z=16&hl=es&output=embed"></iframe></div>` : ''}`
    : `<small class="pvw">Esta foto no tiene ubicación.</small>`) + when
    + `<button type="button" class="lnk" id="pvedit">${p.lat != null || p.lugar ? 'Cambiar ubicación' : '📍 Añadir ubicación'}</button>`;
}
$('#pvloc')?.addEventListener('click', async e => {
  const t = e.target.closest('button'); if (!t || !pv) return;
  const p = pv;
  if (t.id === 'pvedit') { pvDraft = { lugar: p.lugar, dir: p.dir, lat: p.lat, lng: p.lng }; pvEdit = true; renderPvLoc(); return }
  if (t.id === 'pvcancel') { pvEdit = false; renderPvLoc(); return }
  const keep = () => { pvDraft.lugar = $('#pvl').value.trim() };
  if (t.id === 'pvhere') {
    keep(); t.textContent = 'Buscando…';
    const pos = await herePos(); if (!pos) { toast('No se ha podido saber dónde estás (revisa el permiso de ubicación)'); renderPvLoc(); return }
    const n = await nameOf(pos.lat, pos.lng); Object.assign(pvDraft, pos, { dir: n.dir }); if (!pvDraft.lugar) pvDraft.lugar = n.lugar; renderPvLoc(); return;
  }
  if (t.id === 'pvpaste') {
    keep();
    const txt = await navigator.clipboard?.readText?.().catch(() => '') || '', x = parseMaps(txt);
    if (!x) { toast('Copia antes el enlace en Google Maps (Compartir → Copiar)'); return }
    if (x.name) pvDraft.lugar = x.name; if (x.dir) pvDraft.dir = x.dir;
    if (x.lat != null) Object.assign(pvDraft, { lat: x.lat, lng: x.lng });
    else toast('Ese enlace no trae el punto exacto: se guarda el nombre');
    renderPvLoc(); return;
  }
  if (t.id === 'pvsave' || t.id === 'pvrm') {
    let d = t.id === 'pvrm' ? { lugar: '', dir: '', lat: null, lng: null } : { ...pvDraft, lugar: $('#pvl').value.trim().replace(/\s+/g, ' ').slice(0, 80) };
    // si ha escrito el nombre de un sitio ya apuntado, coge su punto del mapa
    const s2 = d.lat == null && d.lugar && SITES.find(x => x.lugar === d.lugar && x.lat != null);
    if (s2) d = { ...d, lat: s2.lat, lng: s2.lng, dir: s2.dir || s2.zona || '' };
    Object.assign(p, d); pvEdit = false; renderPvLoc(); renderPhotos();
    api.setDoc(api.doc(fs, 'photos', p.id), { lugar: d.lugar, dir: (d.dir || '').slice(0, 120), lat: d.lat, lng: d.lng }, { merge: true })
      .then(() => toast(t.id === 'pvrm' ? 'Ubicación quitada' : 'Ubicación guardada'))
      .catch(e => { if (e?.code === 'permission-denied') toast('Falta actualizar las reglas de Firebase para cambiar la ubicación'); else fail(e) });
  }
});
function openPhoto(i) {
  const p = ph[i]; if (!p) return;
  pv = p;
  $('#pvimg').src = p.img;
  const T = p.tk || p.t;
  $('#pvcap').textContent = `${p.k === 'casa' ? '📷 En la bodega · ' : ''}${P[p.who]} · ${day(T)} · ${hora(T)}`;
  pvEdit = false; renderPvLoc();
  const del = $('#pvdel'); del.dataset.sure = ''; del.textContent = 'Borrar foto';
  $('#pvcov').hidden = THm[p.w]?.p === p.id;
  $('#pv').showModal();
}
$('#pvcov').addEventListener('click', async () => {
  if (!pv || !fs) return;
  try { const t = makeThumb(await loadImg(pv.img)); setThumb(pv.w, t, pv.id, true); TH[pv.w] = t.big; THm[pv.w] = { p: pv.id, manual: true }; refreshPic(); $('#pvcov').hidden = true; toast('Ahora esta foto sale junto al nombre') }
  catch (e) { fail(e) }
});
$('#pvdel').addEventListener('click', async () => {
  const b = $('#pvdel'); if (!pv || !fs) return;
  if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Pulsa otra vez para borrarla'; return }
  const p = pv; $('#pv').close();
  api.deleteDoc(api.doc(fs, 'photos', p.id)).catch(fail);
  if (THm[p.w]?.p === p.id) {
    const rest = ph.filter(x => x.id !== p.id);
    if (rest.length) { try { const t = makeThumb(await loadImg(rest[0].img)); setThumb(p.w, t, rest[0].id, false); TH[p.w] = t.big; THm[p.w] = { p: rest[0].id, manual: false } } catch (e) { fail(e) } }
    else { api.deleteDoc(api.doc(fs, 'thumbs', p.w)).catch(fail); delete TH[p.w]; delete THm[p.w]; CUT0.delete(p.w); cutSave(p.w) }
  }
  refreshPic(); toast('Foto borrada');
});

// palabra para cada nota (se ve bajo el número)
const sWord = v => v >= 9.5 ? 'Sublime' : v >= 9 ? 'Extraordinario' : v >= 8.5 ? 'Excelente' : v >= 8 ? 'Muy bueno' : v >= 7 ? 'Bueno' : v >= 6 ? 'Correcto' : v >= 5 ? 'Pasable' : v >= 3 ? 'Flojo' : 'No repetiría';
function fillRange() {
  const r = $('#rng'); if (!r) return; const v = Number(r.value);
  r.style.setProperty('--p', (v * 10) + '%');
  const dv = $('#dv'); if (dv) dv.style.strokeDashoffset = String(100 - v * 10);
  const w = $('#sword'); if (w && w.textContent !== sWord(v)) { w.textContent = sWord(v); w.classList.remove('bump'); void w.offsetWidth; w.classList.add('bump') }
  document.querySelectorAll('.qs [data-qs]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.qs) === v)));
}
function markDirty() {
  const m = rt(st.open, me), d = st.draft, e = $('#uns'); if (!e || !d) return;
  const dirty = !m || m.s !== d.s || (m.note || '') !== d.note || String(m.y || '') !== String(d.y);
  e.textContent = !m ? 'Aún sin guardar' : dirty ? 'Cambios sin guardar' : 'Guardada el ' + day(m.t);
}
function renderOther() {
  const e = $('#oth'); if (!e || !st.open) return;
  const o = other(me), r = rt(st.open, o);
  const hs = $('#hsc'); if (hs) hs.innerHTML = hscHtml(st.open);
  e.innerHTML = r ? `<div class="othr"><span class="oring" style="--p:${Math.round(r.s * 10)}"><b>${num(r.s)}</b></span><span class="otx"><label>La nota de ${P[o]}</label><em>${sWord(r.s)}</em>${r.note ? `<p>«${esc(r.note)}»</p>` : ''}<small>${r.y ? 'Añada ' + esc(r.y) + ' · ' : ''}${esc(day(r.t))}</small></span></div>`
    : `<div class="othr"><span class="oring none"><b>–</b></span><span class="otx"><label>La nota de ${P[o]}</label><small>Todavía no lo ha puntuado.</small></span></div>`;
}
const rref = (id, who) => api.doc(fs, 'ratings', `${id}__${who}`);
function save() {
  if (!fs) { toast('Falta conectar la base de datos'); return }
  const d = st.draft, id = st.open, who = me;
  const y = String(d.y || '').replace(/\D/g, '').slice(0, 4);
  // Firestore guarda primero en el móvil y lo envía en cuanto hay conexión
  api.setDoc(rref(id, who), { w: id, who, s: d.s, note: String(d.note || '').slice(0, 1000), y, t: Date.now() }).catch(fail);
  notify('rate', id, d.s);
  const c = $('#ncopa'), sum = c?.checked ? copaAuto(id, { otra: !!c.dataset.t }) : '';
  toast(`Nota guardada: ${num(d.s)}${copaTx(sum)}`); $('#sheet').close();
}
function unrate() {
  if (!fs) return;
  api.deleteDoc(rref(st.open, me)).catch(fail); kinDel('ratings', st.open, x => `${x}__${me}`);
  toast('Nota quitada'); $('#sheet').close();
}
function removeWine() {
  const id = st.open, b = $('#rmw');
  if (!fs) return;
  if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Pulsa otra vez para borrarlo'; return }
  api.deleteDoc(api.doc(fs, 'wines', id)).catch(fail);
  if (PR[id]) api.deleteDoc(api.doc(fs, 'prices', id)).catch(fail);
  if (TH[id]) api.deleteDoc(api.doc(fs, 'thumbs', id)).catch(fail);
  for (const p of ph) api.deleteDoc(api.doc(fs, 'photos', p.id)).catch(fail);
  for (const w of ['hernan', 'baron']) if (rt(id, w)) api.deleteDoc(rref(id, w)).catch(fail);
  toast('Vino borrado'); $('#sheet').close();
}
function fail(e) {
  console.error(e);
  toast(e?.code === 'permission-denied' ? 'La base de datos lo ha rechazado: revisa que las reglas nuevas estén publicadas' : 'No se pudo guardar. Inténtalo otra vez.');
}
$('#sheet').addEventListener('close', () => { st.open = null; st.draft = null; if (unPh) { unPh(); unPh = null } ph = []; scheduleRefresh() });
// Cerrar con una bajada suave (en vez de desaparecer de golpe)
function animClose(d) {
  if (!d?.open || d.classList.contains('closing')) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { d.close(); return }
  d.classList.add('closing');
  setTimeout(() => { d.classList.remove('closing'); d.close() }, 190);
}
for (const d of ['#sheet', '#add', '#pv', '#login', '#adm', '#chat', '#bod']) $(d).addEventListener('click', e => {
  if (e.target === e.currentTarget) {
    if (e.detail > 1) return; animClose(e.currentTarget);
    // en el ordenador el menú de la izquierda se sigue viendo con la ficha abierta: un clic ahí lleva directamente a esa sección
    if (DESK.matches && ['sheet', 'adm'].includes(e.currentTarget.id)) { const t = [...document.querySelectorAll('.band a,.band button')].find(x => { if (e.currentTarget.id === 'adm' && x.closest('#admbtn')) return false; const r = x.getBoundingClientRect(); return r.width && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom }); t?.click() }
    return } // el segundo clic de un doble clic cae en el fondo: no cuenta
  if (e.target.closest('[data-close]')) animClose(e.target.closest('dialog'));
});

/* ---------- añadir vino ---------- */
function openAdd(pre) {
  const ws = all();
  $('#bodegas').innerHTML = [...new Set(ws.map(w => w.b))].sort((a, b) => a.localeCompare(b, 'es')).map(b => `<option value="${esc(b)}">`).join('');
  $('#zonas').innerHTML = [...new Set(ws.map(w => w.r).concat(['Toro', 'Priorat', 'Bierzo', 'Jumilla', 'Penedès', 'Cava', 'Montsant']))].sort((a, b) => a.localeCompare(b, 'es')).map(z => `<option value="${esc(z)}">`).join('');
  if (!$('#ar').value) $('#ar').value = st.tab === 'ribera' ? 'Ribera del Duero' : st.tab === 'rioja' ? 'Rioja' : '';
  if (st.tab === 'blancos') $('#ac').value = 'B';
  if (pre) { $('#an').value = pre.n || ''; $('#ab').value = pre.b || ''; $('#ar').value = pre.r || ''; if (pre.c) $('#ac').value = pre.c }
  $('#add').showModal();
}
$('#addf').addEventListener('submit', e => {
  e.preventDefault();
  const n = $('#an').value.trim(), b = $('#ab').value.trim(), r = $('#ar').value.trim(), c = $('#ac').value;
  if (!n || !b || !r) { toast('Rellena nombre, bodega y zona'); return }
  if (!fs) { toast('Falta conectar la base de datos'); return }
  const dup = all().find(w => norm(w.n) === norm(n) && norm(w.b) === norm(b));
  if (dup) { $('#add').close(); if (casaPend) { casaSet(dup.id, casaN(dup.id, me) + casaPend); casaPend = 0 } if (yaSigue(dup)) return; openSheet(dup.id); toast('Ese vino ya está en la lista'); return }
  const id = 'u-' + norm(b + '-' + n).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) + '-' + Math.random().toString(36).slice(2, 6);
  api.setDoc(api.doc(fs, 'wines', id), { n: n.slice(0, 120), b: b.slice(0, 80), r: r.slice(0, 60), c, by: me || '', t: Date.now() }).catch(fail);
  if (!custom.some(w => w.id === id)) custom = custom.concat([{ id, n, b, r, c, u: 1, t: Date.now() }]);
  $('#addf').reset(); $('#add').close(); toast('Vino añadido');
  if (casaPend) { const n = casaPend; casaPend = 0; casaSet(id, n); toast(`Vino añadido y ${n === 1 ? '1 botella apuntada' : n + ' botellas apuntadas'} en la bodega`) }
  render(); if (!yaSigue(byId(id))) openSheet(id);
});
$('#add').addEventListener('close', () => setTimeout(() => { yaNuevo = null }));

/* ---------- datos compartidos (Firebase) ---------- */
async function connect() {
  if (!firebaseConfig) { setLive('none'); return }
  try {
    api = await import('./vendor/firebase.js');
    const app = api.initializeApp(firebaseConfig);
    try { fdb = api.initializeFirestore(app, { localCache: api.persistentLocalCache({ tabManager: api.persistentMultipleTabManager() }) }) }
    catch (e) { fdb = api.initializeFirestore(app, {}) }
    auth = api.initializeAuth(app, { persistence: [api.indexedDBLocalPersistence, api.browserLocalPersistence] });
    auth.languageCode = 'es';
  } catch (e) { console.error(e); setLive('err'); return }
  api.onAuthStateChanged(auth, onUser);
}
function listen() {
  if (fs) return;
  fs = fdb;
  // si se quita o se junta un vino, las listas se vuelven a leer (sin pedir nada otra vez) para que sus datos vayan donde toca
  const redo = [], snap = (q, ...a) => { const i = typeof a[0] === 'function' ? 0 : 1, f = a[i]; let last; redo.push(() => last && f(last)); a[i] = s => { last = s; f(s) }; return api.onSnapshot(q, ...a) };
  // un dato por persona y vino: el del vino que se queda manda sobre el del juntado
  const uno = (l, k, sum) => { const m = new Map(); for (const x of l.sort((a, b) => (a.al ? 1 : 0) - (b.al ? 1 : 0))) { const o = m.get(k(x)); if (!o) m.set(k(x), x); else if (sum) o.n = Math.min(999, o.n + x.n) } return [...m.values()] };
  let timer = setTimeout(() => { if (dbState === 'wait') setLive('off') }, 10000);
  const live = meta => {
    pending = meta.hasPendingWrites;
    if (!meta.fromCache) { clearTimeout(timer); setLive('on') }
    else if (dbState === 'on' && !navigator.onLine) setLive('off');
    else if (dbState === 'on') setLive('on');
  };
  // Vinos quitados del catálogo por estar repetidos: sus notas y datos pasan al que se queda
  
  snap(api.collection(fs, 'ratings'), { includeMetadataChanges: true }, s => {
    const n = {};
    s.docs.forEach(d => {
      const x = d.data() || {};
      if (!P[x.who] || typeof x.w !== 'string' || typeof x.s !== 'number' || x.s < 0 || x.s > 10) return;
      const w = ali(x.w), o = n[w]?.[x.who]; if (o && w !== x.w) return; // la nota del vino que se queda manda
      (n[w] = n[w] || {})[x.who] = { s: x.s, note: typeof x.note === 'string' ? x.note : '', y: typeof x.y === 'string' ? x.y : '', t: typeof x.t === 'number' ? x.t : 0 };
    });
    const igual = JSON.stringify(n) === JSON.stringify(R); R = n; live(s.metadata); if (!igual) scheduleRefresh(); if (!s.metadata.fromCache && !s.metadata.hasPendingWrites) rankSync();
  }, e => { console.error(e); clearTimeout(timer); setLive('err') });
  // Si llegan muchos cambios seguidos (quitar cientos de bodegas), el primero se atiende al momento y el resto de una vez
  const juntos = f => { let last, t = 0, at = 0; const run = () => { t = 0; f(last); at = Date.now() }; return s => { last = s; if (t) return; if (Date.now() - at > 300) run(); else t = setTimeout(run, 300) } };
  api.onSnapshot(api.collection(fs, 'wines'), juntos(s => {
    const g = new Map(), nm = new Map(), gb = new Map(); custom = [];
    for (const d of s.docs) { const x = d.data() || {}; if (typeof x.n !== 'string' || typeof x.b !== 'string') continue;
      if (x.r === QUIT) { if (d.id.startsWith('~b~')) gb.set(x.n, { by: x.by || '', t: typeof x.t === 'number' ? x.t : 0 }); else if (d.id[0] === '~') g.set(d.id.slice(1), { n: x.n, to: x.b, by: x.by || '', t: typeof x.t === 'number' ? x.t : 0 }) }
      else if (x.r === NOMB) { if (d.id[0] === '=' && x.n.trim()) nm.set(d.id.slice(1), x.n) }
      else custom.push({ id: d.id, t: typeof x.t === 'number' ? x.t : 0, n: x.n, b: bali(x.b), r: typeof x.r === 'string' ? x.r : 'Otra', c: COL[x.c] ? x.c : 'T', u: 1 }) }
    if (!(s.metadata?.fromCache && !s.docs.length) && [setNom(nm), setGoneB(gb)].includes(true)) admSoon();
    if (!(s.metadata?.fromCache && !s.docs.length) && setGone(g)) { for (const f of redo) f(); admSoon() }
    scheduleRefresh(); if (dbState === 'on') rankSync();
  }), e => console.error(e));
  snap(api.collection(fs, 'thumbs'), s => {
    const m = {}, mm = {};
    s.docs.forEach(d => { const x = d.data() || {}; if (validImg(x.img) && !(ALIAS[d.id] && m[ali(d.id)])) { m[ali(d.id)] = x.img; mm[ali(d.id)] = { p: typeof x.p === 'string' ? x.p : '', manual: !!x.manual, mask: validImg(x.mask) ? x.mask : null } } });
    TH = m; THm = mm;
    if (!(s.metadata?.fromCache && !s.docs.length)) for (const id of [...CUT0.keys()]) if (!m[id]) { CUT0.delete(id); cutSave(id) } // fotos quitadas
    scheduleRefresh(); refreshPic(); admSoon();
  }, e => console.error(e));
  api.onSnapshot(api.collection(fs, 'bodegas'), s => {
    const m = {}; s.docs.forEach(d => { const x = d.data() || {}; if (validImg(x.img)) m[d.id] = x.img });
    m['garcia-carrion'] = m['garcia-carrion'] || m['mayor-de-castilla'] || m['pata-negra']; if (!m['garcia-carrion']) delete m['garcia-carrion'];
    BG = m; if (!s.metadata?.fromCache) bgOK = true; admSoon(); const w = st.open && byId(st.open), h = $('#hero');
    if (w && h && bgOf(w) !== ($('#bgimg')?.dataset.src || '')) openSheet(w.id, st.draft);
  }, e => console.error(e));
  snap(api.collection(fs, 'perfiles'), s => {
    const m = {}, okN = v => typeof v === 'number' && v >= 0 && v <= 100;
    s.docs.forEach(d => { const x = d.data() || {}; if (okN(x.cuerpo) && okN(x.dulce) && okN(x.acidez) && !(ALIAS[d.id] && m[ali(d.id)])) m[ali(d.id)] = { cuerpo: x.cuerpo, tanino: okN(x.tanino) ? x.tanino : null, dulce: x.dulce, acidez: x.acidez, notas: Array.isArray(x.notas) ? x.notas.filter(t => typeof t === 'string').slice(0, 12) : [], src: x.src === 'ia' ? 'ia' : 'mano', who: P[x.who] ? x.who : '', t: typeof x.t === 'number' ? x.t : 0 } });
    PF = m; scheduleRefresh();
  }, e => console.error(e));
  snap(api.collection(fs, 'pendientes'), s => {
    PEN = uno(s.docs.map(d => { const x = d.data() || {}; return (x.k === 'v' || x.k === 'b') && typeof x.ref === 'string' && x.ref && P[x.who]
      ? { id: d.id, k: x.k, ref: x.k === 'v' ? ali(x.ref) : bali(x.ref), who: x.who, nota: typeof x.nota === 'string' ? x.nota : '', t: typeof x.t === 'number' ? x.t : 0, hecho: typeof x.hecho === 'number' ? x.hecho : null, al: x.k === 'v' && ali(x.ref) !== x.ref } : null }).filter(x => x && !(x.k === 'v' && GONE.has(x.ref))), x => x.k + x.who + x.ref);
    refreshPen();
  }, e => console.error(e));
  snap(api.collection(fs, 'casa'), s => {
    CASA = uno(s.docs.map(d => { const x = d.data() || {}; return typeof x.w === 'string' && P[x.who] && typeof x.n === 'number' && x.n > 0 ? { w: ali(x.w), who: x.who, n: Math.min(999, Math.round(x.n)), y: typeof x.y === 'string' ? x.y : '', nota: typeof x.nota === 'string' ? x.nota : '', t: typeof x.t === 'number' ? x.t : 0, al: ali(x.w) !== x.w } : null }).filter(Boolean), x => x.who + x.w, true);
    refreshCasa();
  }, () => { });
  snap(api.collection(fs, 'pasaporte'), s => {
    PAS = uno(s.docs.map(d => { const x = d.data() || {}; if (typeof x.w !== 'string' || !P[x.who] || !Array.isArray(x.s)) return null;
      const st2 = x.s.filter(z => z && typeof z === 'object').map(z => ({ y: typeof z.y === 'string' ? z.y.slice(0, 10) : '', v: [1, 2, 3].includes(z.v) ? z.v : 2, d: typeof z.d === 'string' ? z.d.slice(0, 40) : '', n: typeof z.n === 'string' ? z.n.slice(0, 140) : '', t: typeof z.t === 'number' ? z.t : 0 })).slice(0, 30);
      return st2.length ? { w: ali(x.w), who: x.who, s: st2, t: typeof x.t === 'number' ? x.t : 0, al: ali(x.w) !== x.w } : null }).filter(Boolean), x => x.who + x.w);
    // lo que ya está en Firebase también queda copiado en el móvil
    if (me && !s.metadata?.fromCache && !s.metadata?.hasPendingWrites) { const b = pasBk(), on = new Set();
      for (const x of PAS) if (x.who === me) { on.add(x.w); b[x.w] = { s: x.s, ok: 1 } }
      for (const [id, o] of Object.entries(b)) if (o?.ok && !on.has(ali(id))) delete b[id];
      store.set(pasBkKey(), JSON.stringify(b)) }
    pasSync(); refreshPas();
  }, e => { console.error(e); pas.err = e?.code || 'error'; PAS = []; pasSync(); refreshPas() });
  api.onSnapshot(api.collection(fs, 'bodinfo'), s => {
    const m = {}; s.docs.forEach(d => { const x = d.data() || {}; try { const j = JSON.parse(typeof x.j === 'string' ? x.j : 'null'); if (j?.info && typeof j.info === 'object') m[d.id] = j } catch { } });
    BI = m; if (st.tab === 'planes') renderPlan(); if (bodOpen && $('#bod').open) renderBodInfo();
  }, () => { });
  escuchaCopas(snap);
  snap(api.collection(fs, 'sitios'), s => {
    const pn = v => typeof v === 'number' && v >= 0 && v < 100000 ? v : null;
    SITES = s.docs.map(d => { const x = d.data() || {}; return typeof x.w === 'string' && typeof x.lugar === 'string' && x.lugar ? { id: d.id, w: ali(x.w), lugar: x.lugar, zona: typeof x.zona === 'string' ? x.zona : '', copa: !!x.copa, botella: !!x.botella, pc: pn(x.pc), pb: pn(x.pb), lat: typeof x.lat === 'number' ? x.lat : null, lng: typeof x.lng === 'number' ? x.lng : null, pid: typeof x.pid === 'string' ? x.pid : '', dir: typeof x.dir === 'string' ? x.dir : '', url: typeof x.url === 'string' && MAPS_OK.test(x.url) ? x.url : '', who: x.who, t: typeof x.t === 'number' ? x.t : 0 } : null }).filter(Boolean);
    scheduleRefresh();
  }, e => console.error(e));
  snap(api.collection(fs, 'prices'), s => {
    const m = {}, ok = v => v === null || (typeof v === 'number' && v >= 0 && v < 100000);
    s.docs.forEach(d => { const x = d.data() || {}; if (ok(x.copa ?? null) && ok(x.botella ?? null) && !(ALIAS[d.id] && m[ali(d.id)])) m[ali(d.id)] = { copa: x.copa ?? null, botella: x.botella || null, mal: x.botella === 0, by: P[x.by] ? x.by : '', t: typeof x.t === 'number' ? x.t : 0 } });
    PR = m; scheduleRefresh(); fillPrice();
  }, e => console.error(e));
  addEventListener('offline', () => setLive('off'));
  addEventListener('online', () => { if (dbState === 'off') setLive('wait'); clearTimeout(timer); timer = setTimeout(() => { if (dbState === 'wait') setLive('off') }, 10000) });
}
let rq = 0;
// Al entrar llegan de Firebase muchas listas seguidas (notas, fotos, precios…). Se juntan en un solo repintado, y nunca con el
// dedo en la pantalla: si se cambia lo que estás tocando, el móvil pierde el toque.
let rqT = 0, rfAt = 0, fing = 0, fingUp = 0;
addEventListener('touchstart', () => { fing = Date.now() }, { passive: true, capture: true });
// Android: dejar el dedo en una foto o un botón tampoco abre el menú del navegador (en el ordenador, el botón derecho sigue igual)
addEventListener('contextmenu', e => { if (Date.now() - fing < 3000 && e.target.closest?.('img,button,.grp,.bar a') && !e.target.closest('#pv')) e.preventDefault() });
for (const n of ['touchend', 'touchcancel']) addEventListener(n, e => { if (!e.touches.length) { fing = 0; fingUp = Date.now() } }, { passive: true, capture: true });
const touching = () => { const n = Date.now(); return (fing && n - fing < 4000) || n - fingUp < 350 };
function scheduleRefresh() {
  const n = Date.now(); if (!rqT) rqT = n; clearTimeout(rq);
  rq = setTimeout(runRefresh, n - rfAt > 1500 && n - rqT < 5 ? 40 : Math.max(0, Math.min(250, 1000 - (n - rqT))));
}
function runRefresh() {
  if (touching()) { rq = setTimeout(runRefresh, 150); return }
  rq = 0; rqT = 0; rfAt = Date.now(); refresh();
}
function refresh() {
  $('#tot').textContent = `${all().length} vinos`; $('#q').placeholder = DESK.matches ? 'Buscar vino, bodega o zona' : `Buscar entre ${all().length} vinos`;
  if ($('#cmp')?.open && !document.activeElement?.dataset?.cxq) renderCmp();
  render();
  gusRender();
  if (st.open && $('#sheet').open) { foldInfo(); renderOther(); markDirty(); if (!pe.edit) renderPerf(); renderAna(); { const h = $('#hpr'), w = byId(st.open); if (h && w) h.innerHTML = hprHtml(w) } if (!sf.open) renderSit(); if (document.activeElement?.id !== 'wantn') renderWant(); if (!['casay', 'casan'].includes(document.activeElement?.id)) renderCasaW() }
}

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

/* ---------- planes: «Qué abro hoy» y «Ruta de bodegas» ---------- */
const plan = { k: store.get('vino.plan') === 'ruta' ? 'ruta' : 'hoy' };
const jget = (k, d) => { try { return { ...d, ...JSON.parse(store.get(k) || '{}') } } catch { return { ...d } } };
const qo = jget('vino.qo', { dish: 'carne', who: 'both', max: 0, ver: '', casa: false });
if (!qo.ver) qo.ver = qo.nuevos === false ? 'si' : 'all'; delete qo.nuevos; // all: todos · no: solo sin probar · si: solo probados
const ru = jget('vino.ruta', { from: 'Palencia', lat: 42.010, lng: -4.528, h: 2, col: 'all', zona: 'all', pend: false, sel: [], dur: {}, done: {}, start: '10:00', comer: true, rest: null });
if (!Array.isArray(ru.sel)) ru.sel = []; if (typeof ru.dur !== 'object' || !ru.dur) ru.dur = {}; if (typeof ru.done !== 'object' || !ru.done) ru.done = {}; ru.busy = false; if (!(ru.rest && typeof ru.rest.n === 'string' && typeof ru.rest.lat === 'number' && typeof ru.rest.lng === 'number')) ru.rest = null;
const saveQo = () => store.set('vino.qo', JSON.stringify(qo));
const saveRu = () => { const { busy, ...o } = ru; store.set('vino.ruta', JSON.stringify(o)) };
// Cada plato: qué color le va (0 a 1), cómo tiene que ser el vino (0-100) y qué toques le van bien
const PLATOS = [
  ['carne', '🥩', 'Carne roja', { T: 1, R: .15 }, { cuerpo: 75, tanino: 65, acidez: 50 }, ['negra', 'madera', 'esp', 'tierra']],
  ['cordero', '🍖', 'Cordero o lechazo', { T: 1, R: .2 }, { cuerpo: 65, tanino: 55, acidez: 55 }, ['roja', 'tierra', 'esp', 'madera']],
  ['cerdo', '🥓', 'Cerdo e ibéricos', { T: 1, R: .6, B: .3 }, { cuerpo: 55, tanino: 45, acidez: 55 }, ['roja', 'esp', 'madera']],
  ['aves', '🍗', 'Pollo y aves', { T: .7, R: .85, B: .8 }, { cuerpo: 45, tanino: 30, acidez: 58 }, ['roja', 'blanca', 'flor']],
  ['pescado', '🐟', 'Pescado blanco', { B: 1, R: .4 }, { cuerpo: 35, acidez: 72, dulce: 10 }, ['citr', 'blanca', 'tierra', 'verde']],
  ['marisco', '🦐', 'Marisco', { B: 1, R: .3 }, { cuerpo: 30, acidez: 78, dulce: 8 }, ['citr', 'tierra', 'verde']],
  ['azul', '🍣', 'Atún, salmón o sushi', { B: .85, R: 1, T: .35 }, { cuerpo: 45, tanino: 25, acidez: 66 }, ['citr', 'roja', 'blanca']],
  ['arroz', '🥘', 'Arroz o paella', { B: .8, R: 1, T: .5 }, { cuerpo: 45, tanino: 30, acidez: 62 }, ['roja', 'blanca', 'citr', 'verde']],
  ['pasta', '🍝', 'Pasta o pizza', { T: .9, R: .8, B: .5 }, { cuerpo: 50, tanino: 40, acidez: 62 }, ['roja', 'esp', 'verde']],
  ['curado', '🧀', 'Queso curado', { T: 1, B: .35, R: .1 }, { cuerpo: 70, tanino: 55, acidez: 50 }, ['negra', 'madera', 'seco', 'tierra']],
  ['suave', '🐐', 'Queso suave o de cabra', { B: 1, R: .6, T: .3 }, { cuerpo: 40, acidez: 70 }, ['citr', 'blanca', 'verde']],
  ['guiso', '🍲', 'Guiso o legumbre', { T: 1, R: .4, B: .1 }, { cuerpo: 65, tanino: 55, acidez: 52 }, ['negra', 'esp', 'tierra']],
  ['caza', '🦌', 'Caza', { T: 1 }, { cuerpo: 80, tanino: 65, acidez: 52 }, ['negra', 'tierra', 'esp', 'madera']],
  ['picoteo', '🫒', 'Picoteo o aperitivo', { B: .9, R: 1, T: .6 }, { cuerpo: 35, tanino: 25, acidez: 68 }, ['citr', 'roja', 'blanca', 'seco']],
  ['postre', '🍰', 'Postre', { B: 1, R: .6, T: .3 }, { dulce: 70, acidez: 55 }, ['blanca', 'seco', 'madera']]
].map(([k, ico, n, col, t, f]) => ({ k, ico, n, col, t, f }));
const FAMN = { roja: 'fruta roja', negra: 'fruta negra', citr: 'cítricos', blanca: 'fruta blanca', flor: 'flores', madera: 'madera', esp: 'especias', tierra: 'mineral', verde: 'hierbas', seco: 'frutos secos' };
function pairFit(w, d) {
  const cw = d.col[w.c] || 0; if (!cw) return null;
  const p = profOf(w); let s = 0, n = 0;
  for (const [k, t] of Object.entries(d.t)) { const v = p[k]; if (typeof v === 'number') { s += Math.abs(v - t); n++ } }
  const df = n ? Math.max(0, 1 - s / n / 40) : .5;
  const fs = new Set((p.notas || []).map(famOf)), fm = d.f.filter(f => fs.has(f));
  return { v: cw * (.65 * df + .35 * Math.min(1, fm.length / 2)), fm, p };
}
const styleTxt = (w, p) => {
  const c = { T: 'Tinto', B: 'Blanco', R: 'Rosado' }[w.c] || 'Vino', cu = p.cuerpo;
  return c + (cu >= 66 ? ' con mucho cuerpo' : cu >= 48 ? (w.c === 'T' ? ' de cuerpo medio' : ' con cuerpo') : ' ligero') + (p.acidez >= 70 ? ' y fresco' : '') + (p.dulce >= 50 ? ' y dulce' : '');
};
function openToday() {
  const d = PLATOS.find(x => x.k === qo.dish) || PLATOS[0], whos = qo.who === 'both' ? ['hernan', 'baron'] : [qo.who];
  const out = [];
  for (const w of all()) {
    if (qo.casa && !whos.some(k => casaN(w.id, k))) continue;
    const pr = priceOf(w); if (qo.max && !(pr > 0 && pr <= qo.max)) continue;
    const real = whos.map(k => rt(w.id, k)?.s ?? null);
    const prob = real.some(x => x != null); if (qo.ver === 'no' ? prob : qo.ver === 'si' && !prob) continue;
    const pf = pairFit(w, d); if (!pf || pf.v < .3) continue;
    const vs = whos.map((k, i) => real[i] ?? predC(w, k)?.v ?? null), ok = vs.filter(x => x != null);
    const e = ok.length ? ok.reduce((a, b) => a + b, 0) / ok.length : 6.5;
    out.push({ w, e, real: real.every(x => x != null), some: real.some(x => x != null), pf, pi: priceInfo(w), sc: .55 * e / 10 + .45 * pf.v, px: qo.max ? Math.min(1, pr / qo.max) : 0 });
  }
  // De los que mejor encajan se saca una tanda distinta cada vez. Los que ya han salido esperan a que salgan los demás,
  // y con presupuesto se tira un poco hacia los que se acercan a él. Al volver a pintar (sin cambiar nada) sale la misma tanda.
  const key = JSON.stringify([qo.dish, qo.who, qo.max, qo.ver, qo.casa]), byW = new Map(out.map(o => [o.w.id, o]));
  let pick = qoT.key === key ? qoT.ids.map(id => byW.get(id)).filter(Boolean) : [];
  const rk = o => o.sc + .08 * o.px, l = out.sort((a, b) => rk(b) - rk(a)), top = l[0] ? rk(l[0]) : 0;
  const pool = l.filter((o, i) => i < 8 || (i < 64 && rk(o) >= top - .16));
  if (!pick.length && pool.length) {
    const nb = new Map(), take = (from, n) => {
      const c = from.map(o => [o, Math.random() ** (1 / Math.exp((rk(o) - top) * 9))]).sort((a, b) => b[1] - a[1]);
      for (const [o] of c) { if (pick.length >= n) break; const k = norm(o.w.b); if (pick.includes(o) || (nb.get(k) || 0) >= 2) continue; nb.set(k, (nb.get(k) || 0) + 1); pick.push(o) }
    };
    take(pool.filter(o => !qoSeen.includes(o.w.id)), 8);
    if (pick.length < 8) { // ya han salido casi todos: se completa con los que hace más que no salen
      const old = pool.filter(o => qoSeen.includes(o.w.id)).sort((a, b) => qoSeen.indexOf(a.w.id) - qoSeen.indexOf(b.w.id));
      for (let i = 0; i < old.length && pick.length < 8; i += 8) take(old.slice(i, i + 8), 8);
    }
    const ids = pick.map(o => o.w.id); qoT = { key, ids };
    qoSeen = qoSeen.filter(id => !ids.includes(id)).concat(ids).slice(-160); store.set('vino.qovis', JSON.stringify(qoSeen));
  }
  pick.sort((a, b) => rk(b) - rk(a));
  return { d, pick, more: pool.length > pick.length };
}
let qoT = { key: '', ids: [] }, qoSeen = [];
try { const x = JSON.parse(store.get('vino.qovis') || '[]'); if (Array.isArray(x)) qoSeen = x } catch { }
let dishAll = false;
function renderHoy() {
  const { d, pick, more } = openToday(), os = qo.who === 'both', yo = qo.who === me;
  const enj = o => enj0(o) + (casaN(o.w.id, os ? null : qo.who) ? `<span class="chp eur">🏠 ${casaN(o.w.id, os ? null : qo.who)} en la bodega</span>` : '');
  const enj0 = o => o.real ? `<span class="chp ok">${os ? 'Os gustó' : yo ? 'Te gustó' : 'Le gustó'} · ${num(Math.round(o.e * 10) / 10)}</span>`
    : `<span class="chp">${o.some ? 'Nota' : 'Sin probar · nota prevista'} ≈ ${pTxt(o.e)}</span>`;
  const items = pick.map((o, i) => `<button class="rk qo${i < 3 ? ' top' + (i + 1) : ''}" data-id="${esc(o.w.id)}" style="--i:${i}"><span class="n">${i + 1}</span>${pic(o.w, 'xs')}<span><span class="nm">${esc(o.w.n)}</span><span class="mt">${esc(o.w.b)} · ${esc(o.w.r)}${o.pi ? ` · <b class="eu">${esc(ptxt(o.pi))}</b>` : ''}</span>
    <span class="chs">${enj(o)}<span class="chp">${esc(styleTxt(o.w, o.pf.p))}</span>${o.pf.fm.slice(0, 2).map(f => `<span class="tq ${f}">${esc(FAMN[f])}</span>`).join('')}</span></span><span class="qring" style="--p:${Math.round(o.sc * 100)}"><b>${Math.round(o.sc * 100)}<small>%</small></b></span></button>`).join('');
  return `<div class="phero hoy"><span class="phi" aria-hidden="true">${d.ico}</span><small>Maridaje</small><h3>¿Qué abrimos hoy?</h3><p>Elige qué vais a comer y cuánto queréis gastar: os saco los vinos de la lista que mejor le van al plato y más os pueden gustar.</p></div>
    <div class="dish" role="group" aria-label="Plato">${(() => { const N = 7, sel = PLATOS.findIndex(x => x.k === d.k), l = dishAll || sel >= N ? PLATOS : PLATOS.slice(0, N);
      return l.map(x => `<button data-dish="${x.k}" aria-pressed="${x.k === d.k}"><span aria-hidden="true">${x.ico}</span>${esc(x.n)}</button>`).join('') + (l.length < PLATOS.length ? `<button class="dmore" data-dmore="1"><span aria-hidden="true">＋</span>${PLATOS.length - N} platos más</button>` : dishAll && sel < N ? `<button class="dmore" data-dmore="0"><span aria-hidden="true">−</span>Ver menos</button>` : '') })()}</div>
    <div class="qpanel"><div class="qrow"><span class="ql">Para</span><div class="chips">${[['both', 'Los dos'], ['hernan', 'Hernán'], ['baron', 'Baron']].map(([k, t]) => `<button data-qw="${k}" aria-pressed="${qo.who === k}">${t}</button>`).join('')}</div></div>
    <div class="qrow"><span class="ql">Hasta</span><div class="chips">${[[10, '10 €'], [15, '15 €'], [20, '20 €'], [30, '30 €'], [50, '50 €'], [0, 'Sin límite']].map(([k, t]) => `<button data-qm="${k}" aria-pressed="${qo.max === k}">${t}</button>`).join('')}</div></div>
    <div class="qrow"><span class="ql">Vinos</span><div class="chips">${[['all', 'Todos'], ['no', '✨ Sin probar'], ['si', 'Ya probados']].map(([k, t]) => `<button data-qv="${k}" aria-pressed="${qo.ver === k}">${t}</button>`).join('')}</div></div>
    <label class="qtog"><input type="checkbox" id="qcasa" ${qo.casa ? 'checked' : ''}> 🏠 Solo lo que ${os ? 'tenéis' : yo ? 'tienes' : 'tiene'} en la bodega</label></div>
    <h3 class="qhd"><span aria-hidden="true">${d.ico}</span> <b>${qo.ver === 'no' ? 'Por descubrir con' : 'Buenas opciones para'} ${esc(d.n.toLowerCase())}</b></h3>
    ${items && more ? items + '<button class="btn qmix" type="button" data-qmix="1">🔄 Dame otras opciones</button>' : items || `<p class="empty">No hay vinos que encajen${qo.casa ? ' entre los que hay en la bodega' : ''}${qo.max ? ' por ese precio' : ''}. Prueba a subir el presupuesto${qo.ver === 'all' ? '' : ' o a poner «Todos» en Vinos'}.</p>`}
    ${d.k === 'postre' ? '<small class="anaf">En la lista casi no hay vinos dulces: estos son los que mejor aguantan un postre.</small>' : ''}
    <small class="anaf">El % mezcla lo bien que va con el plato (color, cuerpo, tanino, acidez y toques) y lo que ${os ? 'os' : yo ? 'te' : 'le'} va a gustar según ${os ? 'vuestras' : yo ? 'tus' : 'sus'} notas. Precios con ≈: orientativos de tienda.</small>`;
}

/* Ruta de bodegas: desde dónde salís, cuánto tiempo de coche como mucho, tipo de vino, D.O. y, si queréis, solo las de Pendientes.
   Las bodegas tienen la ubicación aproximada de su pueblo (ubic.json) y el tiempo es una estimación por carretera.
   Las que elegís forman el «plan del día»: en vuestro orden, con horas, comida, fichas de cada bodega y marcadas según las vais haciendo. */
let UB = null, ubP = null;
const loadUbic = () => ubP || (ubP = fetch('ubic.json').then(r => { if (!r.ok) throw 0; return r.json() }).then(j => { UB = j; return j }).catch(e => { ubP = null; throw e }));
const hav = (a, b) => { const r = Math.PI / 180, dl = (b[0] - a[0]) * r, dn = (b[1] - a[1]) * r, x = Math.sin(dl / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dn / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)) };
const isl = p => p[0] < 30; // Canarias
const drive = (a, b) => isl(a) !== isl(b) ? Infinity : Math.round(hav(a, b) * 1.25 / 75 * 60 + 8);
const hm = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''}`;
const clock = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0') };
const ruQ = o => mapQ({ b: o.b, zone: o.r });
function ruGroups() {
  const g = new Map();
  for (const w of all()) { const k = w.b + '|' + w.r; (g.get(k) || g.set(k, { k, b: w.b, r: w.r, ws: [] }).get(k)).ws.push(w) }
  for (const o of g.values()) { o.town = UB?.b[o.k] || ''; o.pos = o.town ? UB.t[o.town] : null }
  return g;
}
// En la ruta, «Ribera del Duero» incluye también a las vecinas que no son de la D.O. (Abadía Retuerta, Quinta Sardonia, Mauro…), igual que la pestaña Ribera
const enZona = (o, z) => o.r === z || (z === 'Ribera del Duero' && (o.r === 'Sardón de Duero' || (o.r === 'Castilla y León' && o.ws.some(w => w.c === 'T'))));
function ruStops(g) {
  const pB = new Set(penBods().filter(o => !o.done).map(o => o.b)), pW = new Set(penWines().filter(o => !o.done).map(o => o.w.id));
  const o0 = [ru.lat, ru.lng], out = []; let sin = 0, lejos = 0;
  for (const o of g.values()) {
    if (ru.zona !== 'all' && !enZona(o, ru.zona)) continue;
    const ws = o.ws.filter(w => ru.col === 'all' || w.c === ru.col); if (!ws.length) continue;
    const pb = pB.has(o.b), pv = ws.filter(w => pW.has(w.id)); if (ru.pend && !pb && !pv.length) continue;
    if (!o.pos) { sin++; continue }
    const t = drive(o0, o.pos); if (ru.h && t > ru.h * 60) { lejos++; continue }
    const sc = ws.map(w => avg(w.id)).filter(x => x != null);
    out.push({ ...o, ws, t, pb, pv, sc: sc.length ? sc.reduce((a, b) => a + b, 0) / sc.length : null, ns: sc.length });
  }
  out.sort((a, b) => a.t - b.t || a.b.localeCompare(b.b, 'es'));
  return { l: out, sin, lejos };
}
function ruNearest(l) { // vecino más cercano desde el punto de salida
  let cur = [ru.lat, ru.lng]; const left = l.slice(), out = [];
  while (left.length) { let bi = 0, bt = Infinity; left.forEach((o, i) => { const t = drive(cur, o.pos); if (t < bt) { bt = t; bi = i } }); const o = left.splice(bi, 1)[0]; out.push(o); cur = o.pos }
  return out;
}
// El día, parada a parada: llegada, visita, comida y vuelta
function ruDay(sel) {
  const [h0, m0] = (ru.start || '10:00').split(':').map(Number); let t = (h0 || 0) * 60 + (m0 || 0), prev = [ru.lat, ru.lng], comido = !ru.comer;
  const steps = [], comer = o => { const p = ru.rest && [ru.rest.lat, ru.rest.lng], leg = p ? drive(prev, p) : 0; steps.push({ comida: true, leg, ini: t + leg, fin: t + leg + 90, o }); t += leg + 90; if (p) prev = p };
  for (const o of sel) {
    const leg = drive(prev, o.pos), dur = ru.dur[o.k] || 90, ini = t + leg, fin = ini + dur;
    steps.push({ o, leg, ini, fin, dur }); t = fin; prev = o.pos;
    if (!comido && fin >= 13 * 60 + 15) { comer(o); comido = true }
  }
  if (!comido && sel.length) comer(steps[steps.length - 1].o)
  const back = sel.length ? drive(prev, [ru.lat, ru.lng]) : 0;
  return { steps, back, end: t + back };
}
// Ficha de la visita (la busca el sumiller en internet y se guarda para los dos)
let BI = {}; const BIB = {}, ruOpen = new Set();
const biId = k => bslug(k.replace('|', ' ')).slice(0, 120) || 'x';
const biGet = k => { const id = biId(k); if (BI[id]) return BI[id]; try { const j = JSON.parse(localStorage.getItem('vino.bi.' + id) || 'null'); if (j?.info) return j } catch { } return null };
async function biFetch(o) {
  const url = (CFG.chatUrl || '').trim(); if (!url) { toast('El sumiller no está conectado'); return }
  BIB[o.k] = 'busy'; renderPlan(); if (bodOpen && $('#bod').open) renderBodInfo();
  try {
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 70000);
    const r = await fetch(url.replace(/\/$/, '') + '/bodinfo', { method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ b: o.b, zona: o.r, pueblo: o.town, vinos: o.ws.slice(0, 8).map(w => w.n) }) });
    clearTimeout(tm);
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.info) throw new Error(d.error || (r.status === 404 || r.status === 405 ? 'Hay que actualizar el código del sumiller en Cloudflare para tener las fichas.' : 'No se ha podido sacar la información.'));
    const j = { info: d.info, sources: d.sources || [], search: !!d.search, t: Date.now() }, id = biId(o.k);
    BI[id] = j; try { localStorage.setItem('vino.bi.' + id, JSON.stringify(j)) } catch { }
    delete BIB[o.k];
    if (fs && me) api.setDoc(api.doc(fs, 'bodinfo', id), { b: o.b.slice(0, 90), z: o.r.slice(0, 60), j: JSON.stringify(j).slice(0, 19000), who: me, t: j.t }).catch(e => { if (e?.code !== 'permission-denied') console.warn(e) });
  } catch (e) { BIB[o.k] = e.name === 'AbortError' ? 'Ha tardado demasiado. Prueba otra vez.' : e.message }
  renderPlan(); if (bodOpen && $('#bod').open) renderBodInfo();
}
function biHtml(o, ctxDay) {
  const j = biGet(o.k), busy = BIB[o.k] === 'busy', err = !busy && BIB[o.k];
  if (!j) return `<div class="bif">${busy ? '<p class="bifw"><span class="spin" aria-hidden="true"></span>Buscando información de la bodega… (tarda unos 10-20 s)</p>' : `${err ? `<p class="biferr">${esc(err)}</p>` : '<p class="bifw">Cómo es la bodega, el entorno, las visitas y cómo es tomarse algo allí. Se busca una vez en internet y queda guardado para los dos.</p>'}<button class="btn sm" data-rget="${esc(o.k)}">✨ ${err ? 'Reintentar' : 'Buscar la ficha'}</button>`}</div>`;
  const i = j.info, sec = (ico, t, v) => v ? `<div class="bis"><b>${ico} ${t}</b><p>${esc(v)}</p></div>` : '';
  return `<div class="bif">${i.resumen ? `<p class="bir">${esc(i.resumen)}</p>` : ''}
    ${sec('🏛️', 'La bodega', i.bodega)}${sec('🌄', 'El entorno', i.entorno)}${sec('🍷', 'La experiencia', i.experiencia)}
    ${i.visitas?.length ? `<div class="bis"><b>🎟️ Visitas</b><ul class="biv">${i.visitas.map(v => `<li><span>${esc(v.nombre)}</span><small>${esc([v.duracion, v.precio].filter(Boolean).join(' · '))}</small></li>`).join('')}</ul></div>` : ''}
    ${sec('📅', 'Reserva', i.reserva)}${sec('🕙', 'Horario', i.horario)}${sec('🍽️', 'Dónde comer', i.comer)}${sec('💡', 'Consejo', i.consejo)}
    <div class="bifoot">${i.web ? `<a href="${esc(i.web)}" target="_blank" rel="noopener">Web de la bodega</a>` : ''}${(j.sources || []).slice(0, 3).map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a>`).join('')}
      <button class="lnk" data-rget="${esc(o.k)}">${busy ? 'Actualizando…' : 'Actualizar'}</button></div>
    <small class="anaf">${j.search ? 'Sacado de internet' : 'Sin búsqueda en internet (puede estar desfasado)'} el ${day(j.t)}. Precios y horarios orientativos: confirmadlo al reservar.</small></div>`;
}
// ---- Dónde comer: los restaurantes mejor valorados en Google Maps cerca de las bodegas del plan (o de la D.O. elegida)
// Las notas no se guardan: se piden al sumiller cada vez que se abre la app (así lo pide Google y así están al día).
const RS = {}, rst = { town: '', more: false, ord: 'nota', txt: '', busy: false }; let rsT = 0;
const restQ = x => x.n + ', ' + (x.dir || x.town || '');
const telA = t => t ? `<a class="ghost sm" href="tel:${esc(String(t).replace(/[^\d+]/g, ''))}">📞 Llamar</a>` : '';
const gmUrl = x => /^https:\/\/(maps|www)\.google\.[a-z.]+\//.test(x.url || '') ? x.url : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(restQ(x));
const gmTown = t => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('mejores restaurantes en ' + t);
async function rsLoad(town, pos) {
  const url = (CFG.chatUrl || '').trim(); if (RS[town] || !pos) return;
  if (!url || !auth?.currentUser || Date.now() - (+store.get('vino.nog') || 0) < 864e5) { RS[town] = { err: 'nokey' }; return }
  RS[town] = { busy: true };
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 12000);
  try {
    const r = await fetch(url.replace(/\/+$/, '') + '/places', { method: 'POST', headers: { 'content-type': 'application/json' }, signal: ctl.signal, body: JSON.stringify({ comer: 1, lat: pos[0], lng: pos[1], token: await auth.currentUser.getIdToken() }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !Array.isArray(d.items)) { console.warn('comer', r.status, d.error); if (r.status === 501) store.set('vino.nog', String(Date.now())); RS[town] = { err: r.status === 501 ? 'nokey' : r.status === 429 ? 'cupo' : r.status === 400 ? 'viejo' : 'fallo' } }
    else RS[town] = { items: d.items.filter(x => typeof x?.name === 'string' && typeof x.r === 'number' && typeof x.lat === 'number' && typeof x.lng === 'number').map(x => ({ id: String(x.id), n: x.name.slice(0, 80), r: x.r, k: +x.n || 0, p: +x.p || 0, tipo: String(x.tipo || '').slice(0, 40), dir: String(x.dir || '').slice(0, 120), lat: x.lat, lng: x.lng, url: String(x.url || ''), tel: String(x.tel || '').slice(0, 24), town, t: drive(pos, [x.lat, x.lng]) - 8 })) };
  } catch (e) { RS[town] = { err: 'fallo' } }
  clearTimeout(to); renderPlan();
}
async function rsMano(town) {
  const txt = rst.txt.trim(); if (!txt || rst.busy) return;
  const m = parseMaps(txt), n = (m ? m.name : /^https?:/i.test(txt) ? '' : txt).replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!n) { toast('Ese enlace no trae el nombre. Escribe el nombre del restaurante.'); return }
  const o = [...ruGroups().values()].find(o => o.town === town && o.pos); if (!o) return;
  let pos = m?.lat != null ? [m.lat, m.lng] : null, dir = m?.dir || '';
  if (!pos) { // sin enlace: se busca dónde está en OpenStreetMap (gratis); si no sale, vale la posición del pueblo
    rst.busy = true; renderPlan(); const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 5000);
    try {
      const [a, b] = o.pos, r = await fetch(`https://photon.komoot.io/api/?limit=10&lat=${a}&lon=${b}&bbox=${(b - .25).toFixed(3)},${(a - .18).toFixed(3)},${(b + .25).toFixed(3)},${(a + .18).toFixed(3)}&q=${encodeURIComponent(n)}`, { signal: ctl.signal });
      const ts = norm(n).split(/[^a-z0-9]+/).filter(t => t.length > 2 && !['restaurante', 'asador', 'meson', 'bar', 'del', 'los', 'las'].includes(t));
      const f = ((await r.json()).features || []).find(f => POI.has(f.properties?.osm_key) && ts.length && ts.every(t => norm(f.properties.name).includes(t)));
      if (f) { pos = [f.geometry.coordinates[1], f.geometry.coordinates[0]]; dir = [f.properties.street, f.properties.city].filter(Boolean).join(', ') }
    } catch (e) { }
    clearTimeout(to); rst.busy = false;
  }
  if (!pos || hav(pos, o.pos) > 80) pos = o.pos;
  ru.rest = { id: 'mano', n, dir, town, lat: pos[0], lng: pos[1], tel: '' }; ru.comer = true; rst.txt = ''; saveRu(); renderPlan(); toast(n + ', puesto en el plan');
}
function comerHtml(sel, l, D) {
  const T = new Map(); for (const o of sel.length ? sel : ru.zona !== 'all' ? l : []) { const x = T.get(o.town) || { t: o.town, pos: o.pos, n: 0 }; x.n++; T.set(o.town, x) }
  let ts = [...T.values()]; if (!ts.length) return ''; if (!sel.length) ts = ts.sort((a, b) => b.n - a.n).slice(0, 6);
  const def = D?.steps.find(s => s.comida)?.o.town, cur = T.has(rst.town) && ts.some(x => x.t === rst.town) ? rst.town : def || ts[0].t, d = RS[cur];
  clearTimeout(rsT); if (!d) rsT = setTimeout(() => { if (st.tab === 'planes' && plan.k === 'ruta' && !document.hidden) rsLoad(cur, T.get(cur).pos) }, 900); // espera un poco por si se están tocando varias bodegas seguidas
  const all = d?.items ? rst.ord === 'cerca' ? d.items.slice().sort((a, b) => a.t - b.t || b.r - a.r) : d.items : [], show = rst.more ? all : all.slice(0, 4);
  const it = (x, i) => { const on = ru.rest?.id === x.id;
    return `<div class="rsi${on ? ' on' : ''}"><span class="rsn"><b>${x.r.toFixed(1).replace('.', ',')}</b><i aria-hidden="true">★</i></span><div class="rsx"><b>${esc(x.n)}</b><small>${[x.k.toLocaleString('es-ES') + (x.k === 1 ? ' opinión' : ' opiniones'), x.p ? '€'.repeat(x.p) : '', x.tipo].filter(Boolean).map(esc).join(' · ')}</small><small>${esc(x.dir)}${x.t > 2 ? ` · a ≈ ${x.t} min de ${esc(cur)}` : ''}</small>
      <div class="tla">${sel.length ? `<button class="${on ? 'btn' : 'ghost'} sm" data-rrest="${esc(x.id)}" aria-pressed="${on}">${on ? '✓ En el plan' : 'Comer aquí'}</button>` : ''}<a class="ghost sm" href="${esc(gmUrl(x))}" target="_blank" rel="noopener">Ver en Maps</a>${telA(x.tel)}</div></div></div>` };
  // sin las notas dentro de la app: se miran en Google Maps y el que elijáis se apunta aquí
  const mano = `<a class="btn rsg" href="${esc(gmTown(cur))}" target="_blank" rel="noopener">Ver restaurantes en ${esc(cur)}</a><p class="rsp">Se abre Google Maps, con las notas y las opiniones.</p>
    ${sel.length ? `<form id="rsf" data-t="${esc(cur)}"><label class="lb" for="rsin">¿Ya habéis elegido? Ponlo en el plan</label><div class="rfi"><input id="rsin" maxlength="400" autocomplete="off" enterkeyhint="done" placeholder="Nombre o enlace de Google Maps" value="${esc(rst.txt)}"><button class="ghost sm" type="submit">${rst.busy ? 'Poniendo…' : 'Añadir'}</button></div></form>` : '<p class="rsp">Añade alguna bodega con el <b>+</b> y podrás poner el restaurante en el plan del día.</p>'}`;
  const body = !d?.items ? (d?.err === 'cupo' ? '<p class="bifw">Por hoy se ha llegado al límite gratis de búsquedas. Mañana vuelven a salir aquí.</p>' : '') + mano
      : !all.length ? `<p class="bifw">Google Maps no tiene restaurantes con nota cerca de ${esc(cur)}.</p>`
        : `<div class="chips rso">${[['nota', '★ Mejor nota'], ['cerca', 'Más cerca']].map(([k, t]) => `<button data-rso="${k}" aria-pressed="${rst.ord === k}">${t}</button>`).join('')}</div>${show.map(it).join('')}${all.length > 4 ? `<button class="ghost rsm" data-rsm="1">${rst.more ? 'Ver menos' : `Ver ${all.length - 4} más`}</button>` : ''}<small class="anaf">Notas y opiniones de Google Maps. «Mejor nota» tiene en cuenta también cuántas opiniones hay.</small>`;
  return `<div class="rsb"><h3>🍽️ Dónde comer</h3><p class="rsp">${sel.length ? 'Cerca de las bodegas de vuestro plan' : 'En los pueblos con más bodegas de ' + esc(ru.zona)}</p>${ts.length > 1 ? `<div class="chips">${ts.map(x => `<button data-rst="${esc(x.t)}" aria-pressed="${x.t === cur}">${esc(x.t)}</button>`).join('')}</div>` : `<p class="rsp"><b>${esc(cur)}</b></p>`}${body}</div>`;
}
function renderRuta() {
  if (!UB) { loadUbic().then(() => { if (st.tab === 'planes' && plan.k === 'ruta') renderPlan() }, () => { const e = $('#rutab'); if (e) e.innerHTML = '<p class="empty">No se han podido cargar las ubicaciones. Revisa la conexión y vuelve a entrar.</p>' }); return '<div id="rutab"><p class="empty">Cargando bodegas…</p></div>' }
  const g = ruGroups(), zs = {}; for (const o of g.values()) if (o.pos) zs[o.r] = (zs[o.r] || 0) + o.ws.length;
  const zl = Object.keys(zs).sort((a, b) => zs[b] - zs[a] || a.localeCompare(b, 'es'));
  if (ru.zona !== 'all' && !zs[ru.zona]) ru.zona = 'all';
  if (g.size) ru.sel = ru.sel.filter(k => g.get(k)?.pos); // (solo cuando ya está cargada la lista de vinos)
  const { l, sin, lejos } = ruStops(g), sel = ru.sel.map(k => g.get(k)).filter(o => o?.pos), num1 = new Map(sel.map((o, i) => [o.k, i + 1]));
  const cities = [...new Set([...Object.keys(UB.c), ...Object.keys(UB.t)])].sort((a, b) => a.localeCompare(b, 'es'));
  const stop = o => { const on = num1.has(o.k);
    return `<div class="rstop${on ? ' on' : ''}"><button class="rchk" data-rsel="${esc(o.k)}" aria-pressed="${on}" aria-label="${on ? 'Quitar del plan' : 'Añadir al plan'}: ${esc(o.b)}">${on ? num1.get(o.k) : '+'}</button>
      <button class="rbod" data-bod="${esc(o.b)}">${bodThumb(o.b)}<span><span class="nm">${esc(o.b)}${o.pb || o.pv.length ? ' <span class="rpen" title="En Pendientes">★</span>' : ''}</span><span class="mt">${esc(o.town)} · ${esc(o.r)} · ${o.ws.length} ${o.ws.length === 1 ? 'vino' : 'vinos'}${o.ns ? ` · media ${num(Math.round(o.sc * 10) / 10)}` : ''}</span>${o.pv.length ? `<span class="mt rpv">Por probar: ${esc(o.pv.slice(0, 2).map(w => w.n).join(', '))}</span>` : ''}</span></button>
      <span class="rt"><b>≈ ${hm(o.t)}</b><a href="${esc(mapsUrl({ b: o.b, zone: o.r }, 1))}" target="_blank" rel="noopener">Cómo llegar</a></span></div>` };
  let dayH = '', D = null;
  if (sel.length) {
    D = ruDay(sel); const qs = D.steps.filter(s => !s.comida || (ru.rest && sel.length < 10)).map(s => s.comida ? restQ(ru.rest) : ruQ(s.o)), from = ru.lat + ',' + ru.lng;
    const link = 'https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=' + encodeURIComponent(from) + '&destination=' + encodeURIComponent(qs[qs.length - 1]) + (qs.length > 1 ? '&waypoints=' + encodeURIComponent(qs.slice(0, -1).join('|')) : '');
    const hecho = sel.filter(o => ru.done[o.k]).length;
    const durSel = o => `<select data-rdur="${esc(o.k)}" aria-label="Tiempo en ${esc(o.b)}">${[[60, '1 h'], [90, '1 h 30'], [120, '2 h'], [150, '2 h 30'], [180, '3 h']].map(([v, t]) => `<option value="${v}"${(ru.dur[o.k] || 90) === v ? ' selected' : ''}>${t}</option>`).join('')}</select>`;
    let prevQ = from;
    const li = D.steps.map(s => {
      if (s.comida && ru.rest) { const x = ru.rest, pq = prevQ; prevQ = restQ(x);
        return `<li class="tlc"><span class="tm">${clock(s.ini)}</span><div class="tlb"><b>🍽️ ${esc(x.n)}</b> <small>🚗 ≈ ${hm(s.leg)} · hasta las ${clock(s.fin)}</small>
          <div class="tla">${telA(x.tel)}<a class="ghost sm" href="${esc('https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=' + encodeURIComponent(pq) + '&destination=' + encodeURIComponent(restQ(x)))}" target="_blank" rel="noopener">Cómo llegar</a><button class="ghost sm" data-rrq="1">Quitar</button></div></div></li>` }
      if (s.comida) { const ci = biGet(s.o.k)?.info?.comer; return `<li class="tlc"><span class="tm">${clock(s.ini)}</span><div class="tlb"><b>🍽️ A comer</b> <small>≈ 1 h 30${ci ? ' · ' + esc(ci) : ` · cerca de ${esc(s.o.town)}`}</small></div></li>` }
      const o = s.o, i = num1.get(o.k), dn = ru.done[o.k], op = ruOpen.has(o.k), pq = prevQ; prevQ = ruQ(o);
      return `<li class="tls${dn ? ' done' : ''}"><span class="tm">${clock(s.ini)}</span><div class="tlb">
        <div class="tlh"><span class="tln">${dn ? '✓' : i}</span><span><b>${esc(o.b)}</b><small>${esc(o.town)} · ${esc(o.r)}</small></span></div>
        <small class="tlm">🚗 ≈ ${hm(s.leg)} · estáis ${durSel(o)} · hasta las ${clock(s.fin)}</small>
        <div class="tla"><button class="${dn ? 'btn' : 'ghost'} sm" data-rdone="${esc(o.k)}">${dn ? '✓ Hecha' : 'Marcar hecha'}</button><button class="ghost sm${op ? ' on' : ''}" data-rinfo="${esc(o.k)}" aria-expanded="${op}">${op ? 'Ocultar ficha' : 'ℹ️ Ficha'}</button><a class="ghost sm" href="${esc('https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=' + encodeURIComponent(pq) + '&destination=' + encodeURIComponent(ruQ(o)))}" target="_blank" rel="noopener">Cómo llegar</a>
          <span class="tlo"><button class="ic" data-rup="${esc(o.k)}" aria-label="Subir ${esc(o.b)}"${i === 1 ? ' disabled' : ''}>↑</button><button class="ic" data-rdn="${esc(o.k)}" aria-label="Bajar ${esc(o.b)}"${i === sel.length ? ' disabled' : ''}>↓</button><button class="ic" data-rsel="${esc(o.k)}" aria-label="Quitar ${esc(o.b)}">✕</button></span></div>
        ${op ? biHtml(o) : ''}</div></li>` }).join('');
    dayH = `<div class="rplan"><div class="rph"><b>Vuestro día · ${sel.length} ${sel.length === 1 ? 'bodega' : 'bodegas'}</b>${hecho ? `<span class="rdn">${hecho}/${sel.length} hechas</span>` : ''}</div>
      ${sel.length > 4 ? '<p class="rwarn">Más de 4 bodegas en un día es mucho: cada visita suele durar 1 h 30 o 2 h. Mejor repartirlas en dos días.</p>' : ''}
      <ol class="tl"><li class="tl0"><span class="tm"><input type="time" id="rstart" value="${esc(ru.start)}" aria-label="Hora de salida"></span><div class="tlb">Salida desde <b>${esc(ru.from)}</b></div></li>${li}
        <li class="tl0"><span class="tm">${clock(D.end)}</span><div class="tlb">Vuelta a ${esc(ru.from)} <small>(≈ ${hm(D.back)} de coche)</small></div></li></ol>
      <label class="qtog"><input type="checkbox" id="rcomer" ${ru.comer ? 'checked' : ''}> Parar a comer (sobre la 1:30 o 2)</label>
      <div class="acts"><a class="btn" href="${esc(link)}" target="_blank" rel="noopener">Abrir en Google Maps</a>${sel.length > 2 ? '<button class="ghost" data-rnear="1">Ordenar por cercanía</button>' : ''}<button class="ghost" data-rclr="1">Vaciar</button></div>
      <small class="anaf">El orden es el que elegís (↑ ↓ para cambiarlo). Horas aproximadas: el tiempo real de coche os lo da Google Maps.</small></div>`;
  }
  return `<div id="rutab"><div class="phero ruta"><span class="phi" aria-hidden="true">🚗</span><small>Enoturismo</small><h3>Ruta de bodegas</h3><p>Dime desde dónde salís y qué buscáis: te enseño las bodegas que os pillan y montáis el plan del día con las que queráis, en el orden que queráis.</p></div>
    <form class="rfrom" id="ruff"><label class="ql" for="ruf">Salgo desde</label><div class="rfi"><input id="ruf" list="rufl" autocomplete="off" enterkeyhint="search" value="${esc(ru.from)}" placeholder="Ciudad o pueblo"><datalist id="rufl">${cities.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
      <button class="ghost sm" type="submit">${ru.busy ? 'Buscando…' : 'Buscar'}</button><button class="ghost sm" type="button" data-geo="1" aria-label="Usar mi ubicación">📍</button></div></form>
    <div class="qrow"><span class="ql">Como mucho</span><div class="chips">${[[1, '1 h'], [1.5, '1 h 30'], [2, '2 h'], [3, '3 h'], [4, '4 h'], [0, 'Sin límite']].map(([k, t]) => `<button data-rh="${k}" aria-pressed="${ru.h === k}">${t}</button>`).join('')}</div></div>
    <div class="qrow"><span class="ql">Vino</span><div class="chips">${[['all', 'Todos'], ['T', 'Tintos'], ['B', 'Blancos'], ['R', 'Rosados']].map(([k, t]) => `<button data-rc="${k}" aria-pressed="${ru.col === k}">${t}</button>`).join('')}</div></div>
    <div class="qrow"><label class="ql" for="rzo">D.O.</label><select id="rzo"><option value="all">Todas</option>${zl.map(z => `<option value="${esc(z)}"${ru.zona === z ? ' selected' : ''}>${esc(z)}</option>`).join('')}</select></div>
    <label class="qtog"><input type="checkbox" id="rpend" ${ru.pend ? 'checked' : ''}><span>Solo las de Pendientes<small>Bodegas por visitar y de vinos por probar</small></span></label>
    ${dayH}${comerHtml(sel, l, D)}
    <h3 class="vh">${l.length} ${l.length === 1 ? 'bodega' : 'bodegas'} a ${ru.h ? 'menos de ' + hm(ru.h * 60) : 'cualquier distancia'} de ${esc(ru.from)}</h3>
    ${l.length ? `<p class="rkhelp">Toca el <b>+</b> en el orden en que queráis ir: la primera que toquéis será la primera parada.</p>` + l.map(stop).join('') : `<p class="empty">No hay bodegas con esos filtros${lejos ? `. Hay ${lejos} más lejos: prueba a subir el tiempo` : ''}.</p>`}
    <small class="anaf">Tiempos aproximados por carretera, calculados con el pueblo de cada bodega. Antes de ir, mirad en Google Maps el tiempo real y si hacen visitas (casi todas piden reserva).${sin ? ` ${sin} ${sin === 1 ? 'bodega añadida por vosotros no tiene' : 'bodegas añadidas por vosotros no tienen'} ubicación y no salen.` : ''}</small></div>`;
}
// Ficha también en la hoja de la bodega
function renderBodInfo() {
  const box = $('#bodinfo'), b = bodOpen; if (!box || !b) return;
  const o = bodegas().find(x => x.b === b); if (!o) return;
  const k = b + '|' + o.zone, g = { k, b, r: o.zone, ws: o.ws.filter(w => w.r === o.zone), town: UB?.b[k] || '' };
  box.innerHTML = `<label>Visitar la bodega</label>${biHtml(g)}`;
}
const planSeg = () => `<div class="rkseg rkt pseg" role="tablist">${[['hoy', '🍽️ Qué abro hoy'], ['ruta', '🚗 Ruta de bodegas']].map(([k, t]) => `<button role="tab" data-pk2="${k}" aria-selected="${plan.k === k}">${t}</button>`).join('')}</div>`;
function renderPlan() {
  const box = $('#plan'); if (!box) return;
  const ae = document.activeElement, keep = ['ruf', 'rsin'].includes(ae?.id) && box.contains(ae) ? ae.id : '', at = keep ? ae.selectionStart : 0;
  box.innerHTML = planSeg() + (plan.k === 'ruta' ? renderRuta() : renderHoy());
  if (keep) { const i = $('#' + keep); if (i) { i.focus({ preventScroll: true }); try { i.setSelectionRange(at, at) } catch (e) { } } }
}
async function ruGeo(q) {
  q = q.trim(); if (!q) return;
  await loadUbic().catch(() => null);
  const n = norm(q), hit = UB && [...Object.entries(UB.c), ...Object.entries(UB.t)].find(([k]) => norm(k) === n);
  if (hit) { Object.assign(ru, { from: hit[0], lat: hit[1][0], lng: hit[1][1] }); saveRu(); renderPlan(); return }
  ru.busy = true; renderPlan();
  try {
    const r = await fetch('https://photon.komoot.io/api/?limit=1&lang=es&bbox=-18.5,27.4,4.6,44&q=' + encodeURIComponent(q)); if (!r.ok) throw 0;
    const f = (await r.json()).features?.[0]; if (!f) throw 1;
    const [lng, lat] = f.geometry.coordinates, p = f.properties || {};
    Object.assign(ru, { from: p.name || q, lat: Math.round(lat * 1e4) / 1e4, lng: Math.round(lng * 1e4) / 1e4 }); saveRu();
  } catch (e) { toast(e === 1 ? 'No encuentro ese sitio. Prueba con el nombre del pueblo o la ciudad.' : 'No se ha podido buscar. Revisa la conexión.') }
  ru.busy = false; renderPlan();
}
$('#plan')?.addEventListener('click', e => {
  const t = e.target.closest('button,a'); if (!t || t.tagName === 'A') return;
  const d = t.dataset;
  if (d.pk2) { plan.k = d.pk2; store.set('vino.plan', plan.k); renderPlan(); return }
  if (d.dish) { qo.dish = d.dish; saveQo(); renderPlan(); return }
  if (d.dmore) { dishAll = d.dmore === '1'; renderPlan(); return }
  if (d.qv) { qo.ver = d.qv; saveQo(); renderPlan(); return }
  if (d.qmix) { qoT = { key: '', ids: [] }; renderPlan(); $('#plan .qhd')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return }
  if (d.qw) { qo.who = d.qw; saveQo(); renderPlan(); return }
  if (d.qm != null) { qo.max = +d.qm; saveQo(); renderPlan(); return }
  if (d.rh != null) { ru.h = +d.rh; saveRu(); renderPlan(); return }
  if (d.rc) { ru.col = d.rc; saveRu(); renderPlan(); return }
  if (d.rst) { rst.town = d.rst; rst.more = false; clearTimeout(rsT); const o = [...ruGroups().values()].find(o => o.town === d.rst && o.pos); if (!RS[d.rst] && o) rsLoad(d.rst, o.pos); else renderPlan(); return }
  if (d.rso) { rst.ord = d.rso; renderPlan(); return }
  if (d.rsm) { rst.more = !rst.more; renderPlan(); return }
  if (d.rrq) { ru.rest = null; saveRu(); renderPlan(); return }
  if (d.rrest) { const x = Object.values(RS).flatMap(v => v.items || []).find(x => x.id === d.rrest); if (!x) return; if (ru.rest?.id === x.id) ru.rest = null; else { ru.rest = { id: x.id, n: x.n, dir: x.dir, town: x.town, lat: x.lat, lng: x.lng, tel: x.tel }; ru.comer = true; toast(x.n + ', puesto en el plan') } saveRu(); renderPlan(); return }
  if (d.rclr) { ru.sel = []; ru.done = {}; ru.rest = null; saveRu(); renderPlan(); return }
  if (d.rsel) { const i = ru.sel.indexOf(d.rsel); if (i >= 0) { ru.sel.splice(i, 1); delete ru.done[d.rsel] } else if (ru.sel.length >= 10) { toast('Como mucho 10 paradas (es lo que deja Google Maps)'); return } else { ru.sel.push(d.rsel); if (ru.sel.length === 5) toast('Ojo: más de 4 bodegas en un día es mucho') } saveRu(); renderPlan(); return }
  if (d.rup || d.rdn) { const k = d.rup || d.rdn, i = ru.sel.indexOf(k), j = i + (d.rup ? -1 : 1); if (i >= 0 && j >= 0 && j < ru.sel.length) { [ru.sel[i], ru.sel[j]] = [ru.sel[j], ru.sel[i]]; saveRu(); renderPlan() } return }
  if (d.rnear) { const g = ruGroups(); ru.sel = ruNearest(ru.sel.map(k => g.get(k)).filter(o => o?.pos)).map(o => o.k); saveRu(); renderPlan(); toast('Ordenadas para hacer menos kilómetros'); return }
  if (d.rinfo) { if (ruOpen.has(d.rinfo)) ruOpen.delete(d.rinfo); else ruOpen.add(d.rinfo); renderPlan(); return }
  if (d.rget) { const o = ruGroups().get(d.rget); if (o && BIB[o.k] !== 'busy') biFetch(o); return }
  if (d.rdone) {
    const k = d.rdone, b = k.split('|')[0];
    if (ru.done[k]) delete ru.done[k]; else {
      ru.done[k] = Date.now();
      const mine = me && fs && myPen('b', b);
      if (mine && !mine.hecho) { penSet('b', b, true, { hecho: Date.now() }); toast('¡' + b + ' hecha! Queda como visitada en Pendientes') } // estaba en tu lista de Pendientes
      else toast('¡' + b + ' hecha!');
    }
    saveRu(); renderPlan(); return;
  }
  if (d.geo) {
    if (!navigator.geolocation) { toast('Este dispositivo no deja usar la ubicación'); return }
    toast('Buscando dónde estás…');
    navigator.geolocation.getCurrentPosition(p => { Object.assign(ru, { from: 'Mi ubicación', lat: Math.round(p.coords.latitude * 1e4) / 1e4, lng: Math.round(p.coords.longitude * 1e4) / 1e4 }); saveRu(); renderPlan() },
      () => toast('No se ha podido saber tu ubicación'), { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 });
    return;
  }
  if (d.bod) { openBod(d.bod); return }
  if (d.id) openSheet(d.id);
});
$('#plan')?.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'qcasa') { qo.casa = t.checked; saveQo(); renderPlan() }
  else if (t.id === 'rpend') { ru.pend = t.checked; saveRu(); renderPlan() }
  else if (t.id === 'rzo') { ru.zona = t.value; saveRu(); renderPlan() }
  else if (t.id === 'rcomer') { ru.comer = t.checked; saveRu(); renderPlan() }
  else if (t.id === 'rstart' && /^\d\d:\d\d$/.test(t.value)) { ru.start = t.value; saveRu(); renderPlan() }
  else if (t.dataset.rdur) { ru.dur[t.dataset.rdur] = +t.value; saveRu(); renderPlan() }
  else if (t.id === 'ruf' && UB) { const n = norm(t.value); if ([...Object.keys(UB.c), ...Object.keys(UB.t)].some(k => norm(k) === n)) ruGeo(t.value) }
});
$('#plan')?.addEventListener('input', e => { if (e.target.id === 'rsin') rst.txt = e.target.value });
$('#plan')?.addEventListener('submit', e => { if (e.target.id === 'rsf') { e.preventDefault(); $('#rsin').blur(); rsMano(e.target.dataset.t); return } if (e.target.id === 'ruff') { e.preventDefault(); ruGeo($('#ruf').value) } });

/* ---------- sumiller (chat) ---------- */
const CH = { busy: false, log: [] };
const chKey = () => 'vino.chat.' + (me || 'anon');
function chLoad() { try { CH.log = JSON.parse(localStorage.getItem(chKey()) || '[]') } catch { CH.log = [] } }
function chSave() { try { localStorage.setItem(chKey(), JSON.stringify(CH.log.slice(-40))) } catch { } }
function md(t) {
  const inl = x => esc(x).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|[\s(])\*(?!\s)(.+?)\*(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>');
  let h = '', ul = false;
  for (const ln of t.replace(/\r/g, '').split('\n')) {
    const l = ln.trim(), li = l.match(/^(?:[-•*]|\d+[.)])\s+(.*)/);
    if (li) { if (!ul) { h += '<ul>'; ul = true } h += '<li>' + inl(li[1]) + '</li>'; continue }
    if (ul) { h += '</ul>'; ul = false }
    if (!l) continue;
    h += '<p>' + inl(l.replace(/^#{1,4}\s*/, '')) + '</p>';
  }
  return h + (ul ? '</ul>' : '');
}
const SUG = [
  ['⚖', '¿Pesquera Crianza o Protos Crianza? ¿Cuál es mejor?'],
  ['🐟', '¿Qué vino me recomiendas para un rodaballo al horno?'],
  ['★', '¿Qué opina la gente del Pago de Carraovejas?'],
  ['🥩', 'Un tinto de nuestra lista para un chuletón']
];
function chRender() {
  const box = $('#chlog');
  if (!CH.log.length && !CH.busy) {
    box.innerHTML = `<div class="chwel"><span class="chlogo" style="margin:auto">${$('.chlogo').innerHTML}</span><h3>Hola${me ? ', ' + esc(P[me]) : ''}</h3><p>Pregúntame qué vino elegir, con qué maridarlo o qué dice la crítica. Conozco vuestras notas. Solo hablo de vino.</p><div class="chsug">${SUG.map(([i, q]) => `<button type="button" data-q="${esc(q)}"><span>${i}</span>${esc(q)}</button>`).join('')}</div></div>`;
  } else {
    box.innerHTML = CH.log.map(m => m.role === 'user' ? `<div class="cm u">${esc(m.content)}</div>`
      : `<div class="cm a${m.err ? ' err' : ''}">${md(m.content)}${m.sources?.length ? `<div class="srcs">${m.sources.map(x => `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)}</a>`).join('')}</div>` : ''}</div>`).join('') +
      (CH.busy && CH.busy !== 'live' ? `<div class="cm a"><span class="typing"><i><b></b><b></b><b></b></i>${esc(CH.busy)}</span></div>` : '');
  }
  box.scrollTop = box.scrollHeight;
  $('#chsend').disabled = !!CH.busy;
}
function chCtx() {
  // Con detalle solo los vinos de los que hay algo (notas, precio, sitios, toques); el resto, agrupado por bodega: así pesa mucho menos y responde antes
  const has = w => R[w.id] || PR[w.id] || PF[w.id]?.notas?.length || SITES.some(x => x.w === w.id) || PEN.some(x => x.k === 'v' && x.ref === w.id);
  const rest = new Map();
  for (const w of all()) if (!has(w)) { const k = w.b + ' [' + w.r + ']'; if (!rest.has(k)) rest.set(k, []); const e = estPrice(w); rest.get(k).push(w.n + (w.c !== 'T' ? ' (' + COL[w.c].toLowerCase() + ')' : '') + (e ? ' ~' + e + '€' : '')) }
  const lines = all().filter(has).map(w => {
    const parts = [`${w.b} — ${w.n} (${w.r}, ${COL[w.c].toLowerCase()})`];
    for (const k of ['hernan', 'baron']) { const r = rt(w.id, k); if (r) parts.push(`${P[k]} ${num(r.s)}${r.note ? ' «' + r.note.replace(/\s+/g, ' ').slice(0, 160) + '»' : ''}`) }
    const sv = SITES.filter(x => x.w === w.id); if (sv.length) parts.push('lo venden en: ' + sv.map(x => x.lugar + (x.zona ? ' (' + x.zona + ')' : '') + ' ' + [x.copa ? 'copa' + (x.pc != null ? ' ' + eur(x.pc) : '') : '', x.botella ? 'botella' + (x.pb != null ? ' ' + eur(x.pb) : '') : ''].filter(Boolean).join('/')).join('; '));
    const pf = PF[w.id]; if (pf?.notas?.length) parts.push('toques: ' + pf.notas.join(', '));
    const pr = PR[w.id]; if (pr) parts.push([pr.copa != null ? 'copa ' + eur(pr.copa) : '', pr.botella != null ? 'botella ' + eur(pr.botella) : ''].filter(Boolean).join(', '));
    if (PR[w.id]?.botella == null && estPrice(w)) parts.push('precio orientativo en tienda ~' + estPrice(w) + ' €');
    const pn = PEN.filter(x => x.k === 'v' && x.ref === w.id && !x.hecho).map(x => P[x.who]); if (pn.length) parts.push('lo quiere probar: ' + pn.join(' y '));
    return parts.join(' | ');
  });
  return `Vinos con notas o datos (${lines.length}; notas del 0 al 10):\n${lines.join('\n')}\n\nResto del catálogo, aún sin catar (bodega [zona]: vinos, ~precio orientativo de la botella en tienda):\n${[...rest].map(([k, v]) => k + ': ' + v.join('; ')).join('\n')}\n\nQuien pregunta ahora: ${me ? P[me] : 'no indicado'}.`;
}
async function chAsk(q) {
  q = q.trim(); if (!q || CH.busy) return;
  CH.log.push({ role: 'user', content: q }); chSave();
  const url = (CFG.chatUrl || '').trim();
  if (!url) { CH.log.push({ role: 'assistant', err: 1, content: 'El sumiller aún no está conectado. Falta poner la dirección del servidor en **config.js** (chatUrl).' }); chSave(); chRender(); return }
  const steps = ['Pensando…', 'Buscando reseñas…', 'Comparando opiniones…', 'Escribiendo…'];
  let i = 0; CH.busy = steps[0]; chRender();
  const tick = setInterval(() => { if (CH.busy && CH.busy !== 'live' && i < steps.length - 1) { CH.busy = steps[++i]; chRender() } }, 3500);
  try {
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 120000);
    const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: ctl.signal,
      body: JSON.stringify({ stream: true, messages: CH.log.filter(m => !m.err && !m.live).slice(-12).map(m => ({ role: m.role, content: m.content })), ctx: chCtx() }) });
    if (r.ok && r.body && /ndjson/.test(r.headers.get('content-type') || '')) {
      // la respuesta va apareciendo según se escribe
      const m = { role: 'assistant', content: '', sources: [], live: 1 }; CH.log.push(m);
      const rd = r.body.getReader(), td = new TextDecoder(); let buf = '', fin = false, raf = 0;
      const paint = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; chRender() }) };
      for (;;) {
        const { done, value } = await rd.read(); if (done) break;
        buf += td.decode(value, { stream: true }); let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const ln = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!ln) continue;
          let x; try { x = JSON.parse(ln) } catch { continue }
          if (x.t) { m.content += x.t; CH.busy = 'live'; paint() }
          if (x.error) { if (m.content) m.content += '\n\n(' + x.error + ')'; else { m.content = x.error; m.err = 1 } fin = true }
          if (x.done) { m.sources = x.sources || []; if (x.note) m.content += '\n\n' + x.note; fin = true }
        }
      }
      clearTimeout(to); delete m.live;
      if (!fin && !m.content) { m.content = 'Se ha cortado la respuesta. Prueba otra vez.'; m.err = 1 }
    } else {
      clearTimeout(to);
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.text) throw new Error(d.error || 'El sumiller no ha respondido.');
      CH.log.push({ role: 'assistant', content: d.text, sources: d.sources || [] });
    }
  } catch (e) {
    const lv = CH.log.at(-1); if (lv?.live) { delete lv.live; if (!lv.content) CH.log.pop() }
    CH.log.push({ role: 'assistant', err: 1, content: e.name === 'AbortError' ? 'Ha tardado demasiado. Prueba otra vez.' : navigator.onLine === false ? 'Sin conexión a internet.' : String(e.message || e) });
  } finally { clearInterval(tick); CH.busy = false; chSave(); chRender() }
}
$('#chatbtn').addEventListener('click', () => { chLoad(); chRender(); $('#chat').showModal(); setTimeout(() => { const b = $('#chlog'); b.scrollTop = b.scrollHeight }, 30) });
$('#chx').addEventListener('click', () => $('#chat').close());
$('#chclr').addEventListener('click', () => { if (CH.busy) return; CH.log = []; chSave(); chRender() });
$('#chlog').addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (b) chAsk(b.dataset.q) });
const chq = $('#chq');
const chGrow = () => { chq.style.height = 'auto'; chq.style.height = Math.min(chq.scrollHeight, 120) + 'px' };
chq.addEventListener('input', chGrow);
chq.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(hover:hover)').matches) { e.preventDefault(); $('#chf').requestSubmit() } });
$('#chf').addEventListener('submit', e => { e.preventDefault(); const q = chq.value; chq.value = ''; chGrow(); chAsk(q) });

/* ---------- escáner de etiquetas y cartas ----------
   Foto de una etiqueta (vale un trozo o la contraetiqueta), de varias botellas o de la carta de vinos de un restaurante.
   El sumiller la lee y aquí se busca cada vino en vuestra lista. */
const sc = { run: 0, sg: null, ctl: null, ocrTxt: '', busy: false, img: '', res: null, step: '', t0: 0, tick: 0, mode: '', q: [], saved: [] };
let casaPend = 0; // botellas a apuntar en casa cuando se termine de añadir un vino nuevo desde el escáner
const SSTOP = new Set('de del la el los las y d o do doca dop vino vinos tinto blanco rosado bodega bodegas vinedos vina sl sa denominacion origen calificada crianza reserva gran roble joven barrica cosecha'.split(' '));
const stoks = t => [...new Set(norm(t).replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(x => x.length > 1 && !SSTOP.has(x) && !/^(19|20)\d\d$/.test(x)))];
const lev1 = (a, b) => { if (Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, e = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue } if (++e > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++ } } return e + (a.length - i) + (b.length - j) <= 1 };
const tEq = (a, b) => a === b || (a.length >= 5 && b.length >= 5 && lev1(a, b)) || (a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a)));
const CMAP = { tinto: 'T', blanco: 'B', rosado: 'R', clarete: 'R' };
const WEAK = new Set('finca pago senorio castillo marques dominio clos casa vinas cepas tierra tierras valle alto altos gran vinedo hacienda familia seleccion edicion'.split(' '));
const tw = t => WEAK.has(t) ? .4 : 1;
// cuánto de la lista X aparece en la lista Y (con peso: las palabras muy corrientes cuentan menos)
const cover = (X, Y) => { let h = 0, t = 0; for (const x of X) { t += tw(x); if (Y.some(y => tEq(x, y))) h += tw(x) } return t ? h / t : 0 };
function matchWine(v) {
  let An = stoks(v.nombre); const Ab = stoks(v.bodega); if (!An.length) An = Ab; if (!An.length) return [];
  const AA = An.concat(Ab), la = lvlOf(norm(v.nombre)), col = CMAP[v.color] || null, zn = norm(v.zona);
  return all().map(w => {
    const Bb = stoks(w.b); let Bn = stoks(w.n); if (!Bn.length) Bn = Bb;
    const ca = cover(An, Bn.concat(Bb)); if (!ca) return null;
    let s = (ca + cover(Bn, AA)) / 2 + (Bb.length && cover(Bb, AA) >= .5 ? .1 : 0);
    const lb = lvlOf(norm(w.n));
    if (la != null && lb != null) s -= la === lb ? 0 : .12 + .08 * Math.abs(la - lb); else if (lb != null) s -= .1; else if (la != null) s -= .06;
    if (col && col !== w.c) s -= .3;
    if (zn && norm(w.r) === zn) s += .03;
    return [w, s];
  }).filter(x => x && x[1] >= .6).sort((a, b) => b[1] - a[1]).slice(0, 3);
}
/* ---------- lector de etiquetas en el propio móvil ----------
   Lee las letras de la foto sin internet ni cupos (Tesseract, en vendor/ocr) a la vez que se le pregunta a Google.
   No entiende dibujos ni letra manuscrita, pero con reconocer una palabra rara («canónigos», «ardanza») ya sabe la bodega. */
let ocrW = null, ocrIx = null;
function ocrReady() {
  return ocrW ||= (async () => {
    if (!window.Tesseract) await new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'vendor/ocr/tesseract.min.js'; s.onload = ok; s.onerror = () => ko(new Error('ocr')); document.head.append(s) });
    const u = f => new URL('vendor/ocr/' + f, location.href).href;
    return Tesseract.createWorker('spa', 1, { workerPath: u('worker.min.js'), corePath: u('tesseract-core-simd-lstm.wasm.js'), langPath: u('').replace(/\/$/, ''), workerBlobURL: false, errorHandler: () => { } });
  })().catch(e => { ocrW = null; throw e });
}
const OSTOP = new Set('vino vinos wine tinto blanco rosado bodega bodegas vinedo vinedos vina vinas denominacion origen calificada producto spain espana embotellado meses barrica rioja ribera duero rueda toro cigales bierzo baixas rias verdejo albarino tempranillo godello garnacha crianza reserva gran roble joven cosecha seleccion edicion especial familia finca pago castillo marques senorio dominio para con los las del'.split(' '));
const otoks = t => [...new Set(norm(t).replace(/[^a-z0-9]+/g, ' ').split(' ').filter(x => x.length >= 4 && !/^\d+$/.test(x)))];
// cuánto se parece una palabra leída (puede venir cortada: «canonigo», «ehesa») a una palabra de la lista
function oSim(a, b) {
  if (a === b) return 1;
  const s = a.length < b.length ? a : b, l = s === a ? b : a;
  if (s.length >= 5 && l.includes(s) && s.length / l.length >= .6) return .5 + .45 * s.length / l.length;
  if (a.length >= 6 && b.length >= 6 && lev1(a, b)) return .85;
  return 0;
}
// nombre «tal cual», sin la crianza ni el color, para los cortos: «muga», «el coto», «vina mayor»
const oPh = t => norm(t).replace(/[^a-z0-9]+/g, ' ').replace(/\b(bodegas?|gran reserva|reserva|crianza|roble|joven|tinto|blanco|rosado|clarete)\b/g, ' ').replace(/ +/g, ' ').trim();
function ocrMatch(txt) {
  const ws = all();
  if (!ocrIx || ocrIx.n !== ws.length) {
    const df = new Map(), bs = new Map(); // en cuántas bodegas sale cada palabra: cuantas menos, más pista da
    const L = ws.map(w => { const k = otoks(w.n + ' ' + w.b).filter(x => !OSTOP.has(x)); for (const x of k) { if (!bs.has(x)) bs.set(x, new Set()); bs.get(x).add(w.b) } return { w, k, b: new Set(otoks(w.b)), lv: lvlOf(norm(w.n)), ph: [...new Set([oPh(w.b), oPh(w.n)])].filter(x => x.length >= 4) } });
    bs.forEach((v, x) => df.set(x, 1 / (1 + Math.log2(v.size)))); ocrIx = { n: ws.length, L, df };
  }
  const T = norm(txt), rd = otoks(txt).filter(x => !OSTOP.has(x)), TP = ' ' + T.replace(/[^a-z0-9]+/g, ' ') + ' ';
  const col = /\b(rosado|clarete|rose)\b/.test(TP) ? 'R' : /\bblanco\b/.test(TP) ? 'B' : /\btinto\b/.test(TP) ? 'T' : '';
  const hit = new Map(); for (const x of ocrIx.df.keys()) { let m = 0; for (const r of rd) m = Math.max(m, oSim(r, x)); if (m) hit.set(x, m) }
  // «15 meses en barrica» sin decir crianza: por el tiempo se sabe por dónde va
  const mes = +(T.match(/\b(\d{1,2}) ?mes/) || [])[1] || 0;
  const lv = /gran reserva/.test(T) ? 4 : /\breserva/.test(T) ? 3 : /crianza/.test(T) ? 2 : /roble/.test(T) ? 1 : mes ? (mes >= 12 ? 2 : 1) : null;
  const yr = (T.match(/\b(19[5-9]\d|20[0-3]\d)\b/) || [])[1] || '';
  const r = ocrIx.L.map(o => {
    let s = 0, tot = 0; for (const x of o.k) { const p = ocrIx.df.get(x) * Math.min(1.3, x.length / 6); tot += p; if (hit.has(x)) s += p * hit.get(x) }
    const ph = Math.max(0, ...o.ph.map(x => TP.includes(' ' + x + ' ') ? x.length : 0)); if (ph) s = Math.max(s, .8 + Math.min(.5, ph * .03));
    if (s < .75) return null;
    const cov = Math.min(1, s / (tot || s)); let q = s + cov * .6; if (col) q += o.w.c === col ? .25 : -.2; // cubre bien el nombre
    if (lv != null) q += o.lv === lv ? .5 : o.lv != null ? -.12 * Math.abs(o.lv - lv) - .1 : 0;
    const zn = norm(o.w.r); if (T.includes(zn)) q += .2;
    return { w: o.w, s: q, cov };
  }).filter(Boolean).sort((a, b) => b.s - a.s);
  if (!r.length) return []; const top = r[0].s;
  return r.filter(x => x.s >= top * .55).slice(0, 5).map(x => ({ ...x, yr }));
}
// Pasadas: el centro de la foto en gris y con contraste, luego la foto entera y, por si es letra clara sobre oscuro, en negativo
function ocrCanvas(im, x0, x1, inv, W) {
  const w0 = im.naturalWidth * (x1 - x0), h0 = im.naturalHeight, k = Math.min(1, W / Math.max(w0, h0)), c = document.createElement('canvas');
  c.width = Math.round(w0 * k); c.height = Math.round(h0 * k); const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, im.naturalWidth * x0, 0, w0, h0, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height), p = d.data, H = new Uint32Array(256);
  for (let i = 0; i < p.length; i += 4) { const v = (p[i] * 77 + p[i + 1] * 150 + p[i + 2] * 29) >> 8; p[i] = v; H[v]++ }
  let a = 0, b = 255, n = p.length / 4 * .01, t = 0; while (a < 255 && (t += H[a]) < n) a++; t = 0; while (b > 0 && (t += H[b]) < n) b--;
  const m = 255 / Math.max(1, b - a); for (let i = 0; i < p.length; i += 4) { let v = Math.max(0, Math.min(255, (p[i] - a) * m)); if (inv) v = 255 - v; p[i] = p[i + 1] = p[i + 2] = v }
  g.putImageData(d, 0, 0); return c;
}
async function ocrScan(src, alive, onHit) {
  const W = await ocrReady(); if (!alive()) return [];
  const im = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = src });
  await W.setParameters({ tessedit_pageseg_mode: '11' });
  let txt = '', best = [];
  for (const [x0, x1, inv, sz] of [[.15, .85, 0, 1100], [0, 1, 0, 1200], [.15, .85, 1, 1100], [.22, .78, 0, 700]]) {
    if (!alive()) return best;
    const { data } = await W.recognize(ocrCanvas(im, x0, x1, inv, sz));
    txt += ' ' + (data.words || []).filter(w => w.confidence > 35).map(w => w.text).join(' ');
    const m = ocrMatch(txt); if (m.length) { best = m; onHit?.(m, txt); if (m[0].s >= 1.6) break }
  }
  sc.ocrTxt = txt; return best;
}
// Lo que ha reconocido el móvil por su cuenta, para elegir de un toque
const scanSg = t => !sc.sg?.length ? '' : `<div class="scsg"><p>${t}</p>${sc.sg.map(x => `<button type="button" class="scmh" ${sc.mode === 'casa' ? 'data-scc' : 'data-scopen'}="${esc(x.w.id)}">${pic(x.w)}<span><b>${esc(x.w.n)}</b><small>${esc(x.w.b)} · ${esc(x.w.r)}</small></span><span aria-hidden="true">${sc.mode === 'casa' ? '+' : '›'}</span></button>`).join('')}</div>`;
const scanStop = () => { sc.run++; sc.busy = false; sc.t0 = 0; clearInterval(sc.tick); sc.ctl?.abort() };
$('#scan')?.addEventListener('close', scanStop);
function scanOpen(mode) {
  ocrReady().catch(() => { }); // se va preparando mientras haces la foto
  sc.mode = ['casa', 'cmp', 'ya'].includes(mode) ? mode : ''; sc.res = null; sc.img = ''; sc.mq = ''; sc.file = null; scanRender(); $('#scan').showModal();
}
function scanRender() {
  const box = $('#scanIn'); if (!box) return;
  const cm = sc.mode === 'casa', yy = sc.mode === 'ya';
  const head = `<div class="shh"><div><h2>${cm ? 'Añadir a mi bodega' : yy ? 'Apuntar un vino' : 'Escanear'}</h2><p>${cm ? 'Foto de la botella (o de varias juntas)' : yy ? (ya ? 'Nota y listo' : 'Foto, nota y listo') : 'Etiqueta, contraetiqueta o carta de vinos'}</p></div><button type="button" class="x" data-close aria-label="Cerrar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg></button></div>`;
  const pick = `<div class="acts"><button class="btn" type="button" id="scango">${IC.cam} ${sc.res ? 'Otra foto' : 'Hacer o elegir foto'}</button></div>`;
  if (sc.busy) { box.innerHTML = head + `${sc.img ? `<img class="scimg${sc.sg?.length ? ' sm' : ''}" src="${sc.img}" alt="">` : ''}<p class="scbusy"><span class="typing"><i><b></b><b></b><b></b></i><span id="scstep">${esc(sc.step)}</span></span></p>${scanSg('¿Es uno de estos? Tócalo y listo')}`; return }
  if (yy && ya) { box.innerHTML = head + yaHtml(); return }
  if (!sc.res && yy) { box.innerHTML = head + yaIntro(); return }
  if (!sc.res && cm) { box.innerHTML = head + `<div class="scintro">${IC.cam}<p>Haz una foto a la <b>etiqueta</b> de la botella. Si tienes varias distintas, puedes sacarlas juntas en la misma foto.</p><p class="mute">Leo de qué bodega y qué vino es, y tú pones cuántas botellas tienes. Quedan ordenadas por bodega en «Mi bodega».</p></div>` + pick; return }
  if (!sc.res) {
    box.innerHTML = head + `<div class="scintro">${IC.cam}<p>Haz una foto a la <b>etiqueta</b> (vale aunque solo se vea un trozo o la de atrás) o a la <b>carta de vinos</b> del bar o restaurante.</p><p class="mute">Te digo si ya lo tenéis en la lista, vuestra nota y, si no lo habéis probado, cuánto os gustaría según vinos parecidos.</p></div>` + pick; return
  }
  if (sc.res.error) { box.innerHTML = head + `${sc.img ? `<img class="scimg sm" src="${sc.img}" alt="">` : ''}${sc.sg?.length ? scanSg('He leído la etiqueta en el móvil. ¿Es uno de estos?') : `<p class="scerr">${esc(sc.res.error)}</p>`}${scanTrace()}${sc.res.retry && sc.img ? '<div class="acts"><button class="btn" type="button" id="scretry">↻ Reintentar con la misma foto</button></div>' : ''}` + scanManual('O búscalo a mano') + pick; return }
  if (cm && sc.res.items) { box.innerHTML = head + scanCasaHtml() + scanManual(sc.res.items.length ? '¿Falta alguno? Búscalo a mano' : 'Búscalo a mano') + pick; return }
  const items = sc.res.items, carta = sc.res.tipo === 'carta' || items.length > 2;
  const val = it => it.m ? avg(it.m.id) ?? it.pr?.v ?? null : null;
  const list = carta ? [...items].sort((a, b) => (val(b) ?? -1) - (val(a) ?? -1)) : items;
  const best = carta ? list.find(it => val(it) != null) : null;
  box.innerHTML = head + `${sc.img ? `<img class="scimg sm" src="${sc.img}" alt="">` : ''}`
    + (!items.length ? `<p class="scerr">No he encontrado ningún vino en la foto. Prueba más cerca, con luz y sin reflejos.</p>${scanTrace()}${scanSg('¿Puede ser uno de estos?')}`
      : `<p class="scsum">${sc.res.ms ? `<span class="scms">Leída en ${num(Math.round(sc.res.ms / 100) / 10)} s${sc.res.gemma ? ' · con el modelo de reserva (cupo de Gemini gastado)' : ''}</span>` : ''}${carta ? `He leído <b>${items.length}</b> vinos en la carta · ${items.filter(i => i.m).length} están en vuestra lista` : items.length === 1 ? 'He leído este vino' : 'He leído estos vinos'}</p>`
      + list.map(it => {
        const v = it.v, w = it.m, info = [v.bodega, v.zona, v.anada].filter(Boolean).join(' · ') + (v.precio ? ` · ${esc(v.precio)} €` : '');
        const tag = it === best ? '<span class="sctag">Lo mejor para vosotros</span>' : '';
        if (!w) return `<div class="scit${it === best ? ' best' : ''}"><div class="scr"><span class="tx"><span class="nm">${esc(v.nombre || v.bodega)}</span><span class="mt">${esc(info)}</span></span></div><div class="scno"><span>No está en vuestra lista</span><button type="button" class="ghost sm" data-scadd="${items.indexOf(it)}">+ Añadir</button></div></div>`;
        const pr = it.pr ? `<span class="scp">≈ ${pTxt(it.pr.v)} para ti</span>` : '';
        return `<div class="scit${it === best ? ' best' : ''}">${tag}<button type="button" class="scr" data-scopen="${esc(w.id)}"><span class="tx"><span class="nm">${esc(w.n)}</span><span class="mt">${esc(w.b)} · ${esc(w.r)}${it.ok ? '' : ' · <i>puede ser</i>'}</span>${v.precio || pr ? `<span class="mp">${v.precio ? esc(v.precio) + ' € en carta' : ''}${v.precio && pr ? ' · ' : ''}${pr}</span>` : ''}</span><span class="scs">${pill(w.id, 'hernan') + pill(w.id, 'baron')}</span></button>${it.alts?.length ? `<div class="scalt">¿O es ${it.alts.map(x => `<button type="button" data-scopen="${esc(x.id)}">${esc(x.n)}</button>`).join(' o ')}?</div>` : ''}${!it.ok && it.alt ? `<button type="button" class="lnk sm" data-scadd="${items.indexOf(it)}">¿No es este? Añadir «${esc(v.nombre)}»</button>` : ''}</div>`;
      }).join('')) + (items.length && !items.some(x => x.m) ? scanSg('¿O es uno de estos?') : '') + scanManual(items.length ? '¿No es ninguno de estos? Búscalo a mano' : 'Búscalo a mano') + pick;
}
function scanCasaHtml() {
  const items = sc.res.items;
  if (!items.length) return `${sc.img ? `<img class="scimg" src="${sc.img}" alt="">` : ''}<p class="scerr">No he encontrado ninguna botella en la foto. Prueba más cerca de la etiqueta, con luz y sin reflejos.</p>${scanTrace()}${scanSg('¿Puede ser uno de estos?')}`;
  const pend = items.filter((x, i) => x.m && !sc.saved[i]).length;
  return `${sc.img ? `<img class="scimg sm" src="${sc.img}" alt="">` : ''}<p class="scsum">${sc.res.ms ? `<span class="scms">Leída en ${num(Math.round(sc.res.ms / 100) / 10)} s</span>` : ''}${items.length === 1 ? 'He leído esta botella' : `He leído ${items.length} vinos distintos`}. Pon cuántas botellas tienes de cada uno:</p>`
    + items.map((it, i) => {
      const v = it.v, w = it.m, q = sc.q[i] || 1, sv = sc.saved[i];
      const qty = `<span class="stp"><button type="button" data-sqm="${i}" aria-label="Una menos">−</button><b>${q}</b><button type="button" data-sqp="${i}" aria-label="Una más">+</button></span>`;
      if (!w) return `<div class="scit"><div class="scr"><span class="tx"><span class="nm">${esc(v.nombre || v.bodega)}</span><span class="mt">${esc([v.bodega, v.zona, v.anada].filter(Boolean).join(' · '))}</span></span></div><div class="scno"><span>No está en vuestra lista</span>${qty}<button type="button" class="btn sm" data-scadd="${i}">Añadirlo</button></div></div>`;
      const ya = casaN(w.id, me);
      return `<div class="scit${sv ? ' ok' : ''}"><div class="scr"><span class="tx"><span class="nm">${esc(w.n)}</span><span class="mt"><b>${esc(w.b)}</b> · ${esc(w.r)}${v.anada ? ' · ' + esc(v.anada) : ''}${it.ok ? '' : ' · <i>puede ser</i>'}</span>${ya && !sv ? `<span class="mp">Ya tienes ${ya}: se suman</span>` : ''}</span></div>
        ${it.alts?.length && !sv ? `<div class="scalt">¿O es ${it.alts.map(x => `<button type="button" data-si="${i}" data-salt="${esc(x.id)}">${esc(x.n)}</button>`).join(' o ')}?</div>` : ''}
        <div class="scno">${sv ? `<span class="okk">✓ ${sv} ${sv === 1 ? 'botella apuntada' : 'botellas apuntadas'}</span>` : `${qty}<button type="button" class="btn sm" data-ssave="${i}">Guardar en mi bodega</button>`}</div>
        ${!it.ok && it.alt && !sv ? `<button type="button" class="lnk sm" data-scadd="${i}">¿No es ninguno? Añadir «${esc(v.nombre)}»</button>` : ''}</div>`;
    }).join('') + (pend > 1 ? `<div class="acts"><button class="btn" type="button" data-ssall="1">Guardar las ${pend} en mi bodega</button></div>` : '');
}
// Pasos que se ven mientras tanto, con los segundos, para que se note que está trabajando
function scanStep(t) { sc.step = t; const e = $('#scstep'); if (e) e.textContent = t + (sc.t0 ? ` · ${Math.round((Date.now() - sc.t0) / 1000)} s` : '') }
async function scanFile(f) {
  const url = (CFG.chatUrl || '').trim();
  if (!url) { toast('El sumiller aún no está conectado'); return }
  sc.busy = true; sc.file = f; sc.res = null; sc.sg = null; sc.img = ''; sc.t0 = Date.now(); sc.step = 'Preparando la foto…'; scanRender();
  clearInterval(sc.tick); sc.tick = setInterval(() => scanStep(sc.step), 1000);
  try {
    const bm = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error('img')); i.src = URL.createObjectURL(f) });
    // 1200 px y calidad 0,8: la etiqueta se sigue leyendo bien y la foto pesa poco (se sube y se lee antes)
    const k = Math.min(1, 1200 / Math.max(bm.naturalWidth, bm.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(bm.naturalWidth * k); c.height = Math.round(bm.naturalHeight * k);
    const g = c.getContext('2d'); g.filter = 'contrast(1.08) saturate(1.05)'; g.drawImage(bm, 0, 0, c.width, c.height); URL.revokeObjectURL(bm.src);
    sc.img = c.toDataURL('image/jpeg', .8);
  } catch (e) { sc.busy = false; clearInterval(sc.tick); sc.res = { error: 'No he podido abrir esa foto.' }; scanRender(); return }
  await scanSend();
}
async function scanSend() {
  const url = (CFG.chatUrl || '').trim(); if (!url || !sc.img) return;
  sc.busy = true; sc.res = null; sc.mq = ''; sc.trace = []; if (!sc.t0 || !sc.tick) { sc.t0 = Date.now(); clearInterval(sc.tick); sc.tick = setInterval(() => scanStep(sc.step), 1000) }
  sc.step = 'Leyendo la etiqueta…'; sc.sg = null; sc.ocrTxt = ''; scanRender();
  const run = ++sc.run, on = () => run === sc.run && $('#scan').open; let gDone = false;
  // el móvil lee la etiqueta por su cuenta a la vez que Google
  const ocr = ocrScan(sc.img, () => on() && !gDone, m => { if (!on() || gDone) return; const k = l => (l || []).map(x => x.w.id).join(); const ch = k(m) !== k(sc.sg); sc.sg = m; if (ch) scanRender() }).catch(e => { console.warn('lector', e) });
  try {
    const ctl = sc.ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 32000);
    const say = t => { if (on()) scanStep(t) }, up = 0, up2 = setTimeout(() => say('Buscando el vino exacto en vuestra lista…'), 5000), up3 = setTimeout(() => say('Google va lento, pero sigue leyendo…'), 11000);
    let r, d;
    // va como texto plano: así el móvil no tiene que hacer la consulta previa al servidor (es más rápido)
    const send = async () => { r = await fetch(url.replace(/\/+$/, '') + '/label', { method: 'POST', headers: { 'content-type': 'text/plain' }, signal: ctl.signal, body: sc.img.split(',')[1] }); d = await r.json().catch(() => ({})) };
    try {
      await send();
      // Google a veces pide esperar unos segundos (cupo gratis por minuto): se espera y se reintenta solo, una vez
      if (r.status === 429 && !d.daily && d.wait > 0 && d.wait <= 12 && !sc.sg?.length && on()) {
        clearTimeout(up); clearTimeout(up2); clearTimeout(up3);
        for (let n = d.wait + 1; n > 0 && on(); n--) { sc.step = `Google pide esperar un poco… reintento en ${n} s`; scanStep(sc.step); await new Promise(x => setTimeout(x, 1000)) }
        sc.step = 'Leyendo la etiqueta…'; scanStep(sc.step); await send();
      }
    } finally { clearTimeout(to); clearTimeout(up); clearTimeout(up2); clearTimeout(up3) }
    if (!on()) return;
    sc.trace = Array.isArray(d.trace) ? d.trace.slice(0, 6).map(String) : [];
    if (!r.ok) throw new Error(r.status === 400 && d.error === 'Petición no válida' ? 'Para leer etiquetas hay que actualizar el sumiller en Cloudflare (pegar el código nuevo del Worker).' : d.error || `El sumiller ha fallado (${r.status}). Prueba otra vez.`);
    const items = (d.vinos || []).map(v => {
      // el sumiller nuevo ya dice qué vino de la lista es: se usa ese tal cual
      const fx = v.id && byId(ali(v.id));
      if (fx) { return { v, m: fx, ok: true, alt: true, alts: [], pr: me && !rt(fx.id, me) ? predict(fx, me) : null } }
      const ms = matchWine(v), m = ms[0];
      const ok = m && m[1] >= .8 && (!ms[1] || m[1] - ms[1][1] >= .08);
      return { v, m: m?.[0] || null, ok: !!ok, alt: !!m, alts: ok ? [] : ms.slice(1).filter(x => m[1] - x[1] < .15).map(x => x[0]), pr: m && me && !rt(m[0].id, me) ? predict(m[0], me) : null };
    });
    if (items.some(x => x.m)) gDone = true; else await Promise.race([ocr, new Promise(x => setTimeout(x, 9000))]);
    if (!on()) return;
    sc.busy = false; clearInterval(sc.tick);
    if (sc.mode === 'casa') {
      // la misma botella varias veces en la foto = varias botellas
      const mg = []; for (const it of items) { const o = it.m && mg.find(x => x.m?.id === it.m.id); if (o) o.cnt++; else mg.push({ ...it, cnt: 1 }) }
      sc.res = { tipo: d.tipo, items: mg, ms: d.ms, gemma: /^gemma/.test(d.model || '') }; sc.q = mg.map(x => x.cnt); sc.saved = []; scanRender(); return;
    }
    if (sc.mode === 'cmp') { const it = items.find(x => x.ok) || (items.length === 1 && items[0].m ? items[0] : null); if (it) { cx[sc.slot ? 'b' : 'a'] = it.m.id; $('#scan').close(); renderCmp(); toast('Encontrado: ' + it.m.n); return } }
    if (sc.mode === 'ya' && items.length === 1 && items[0].m) { yaPick(items[0].m, items[0].v, items[0].alts); return }
    if (items.length === 1 && items[0].ok && d.tipo !== 'carta') { $('#scan').close(); openSheet(items[0].m.id); toast('Encontrado: ' + items[0].m.n); return }
    sc.res = { tipo: d.tipo, items, ms: d.ms, gemma: /^gemma/.test(d.model || '') };
  } catch (e) {
    if (!on()) return;
    if (!sc.sg?.length) scanStep('Google no contesta: lo leo en el móvil…');
    await Promise.race([ocr, new Promise(x => setTimeout(x, 12000))]); if (!on()) return;
    sc.busy = false; clearInterval(sc.tick);
    if (e.name === 'AbortError') sc.trace = ['la app esperó 32 s y Google no contestó'];
    sc.trace.push('móvil: ' + (sc.ocrTxt?.trim() ? `leyó «${sc.ocrTxt.trim().slice(0, 140)}»` : 'no leyó nada'));
    sc.res = { error: e.name === 'AbortError' ? 'Google está tardando demasiado (va saturado). Prueba otra vez en un momento o búscalo a mano.' : navigator.onLine === false ? 'Sin conexión a internet.' : e.message === 'img' ? 'No he podido abrir esa foto.'
      : e instanceof TypeError ? 'No he podido conectar con el sumiller. Revisa que el código nuevo esté pegado en Cloudflare (y que le diste a Deploy).' : String(e.message || e), retry: true };
  }
  sc.t0 = 0; scanRender();
}
// Búsqueda a mano dentro del escáner: por si la foto no se lee o no acierta
function scanHits() {
  const q = norm(sc.mq || '').trim(); if (q.length < 2) return '';
  const l = all().filter(w => { const t = norm(w.n + ' ' + w.b); return q.split(/\s+/).every(y => t.includes(y)) }).slice(0, 7);
  return l.length ? l.map(w => `<button type="button" class="scmh" ${sc.mode === 'casa' ? 'data-scc' : 'data-scopen'}="${esc(w.id)}"><span><b>${esc(w.n)}</b><small>${esc(w.b)} · ${esc(w.r)}</small></span><span aria-hidden="true">${sc.mode === 'casa' ? '+' : '›'}</span></button>`).join('') : '<small class="scmn">No está en la lista</small>';
}
const scanTrace = () => sc.trace?.length ? `<details class="sctr"><summary>Detalle</summary>${sc.trace.map(x => `<span>${esc(x)}</span>`).join('')}</details>` : '';
const scanManual = t => `<div class="scman"><label for="scmq">${t}</label><input type="search" id="scmq" placeholder="Escribe el nombre o la bodega" autocomplete="off" value="${esc(sc.mq || '')}"><div id="schits">${scanHits()}</div></div>`;
$('#scanbtn')?.addEventListener('click', scanOpen);
$('#scanf')?.addEventListener('change', e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) scanFile(f) });
$('#scan')?.addEventListener('input', e => { if (e.target.id !== 'scmq') return; sc.mq = e.target.value; const h = $('#schits'); if (h) h.innerHTML = scanHits() });
$('#scan')?.addEventListener('click', e => {
  if (sc.mode === 'ya' && !e.target.closest('[data-close]') && e.target !== e.currentTarget && yaClick(e)) return;
  if (e.target.closest('#scretry')) { scanSend(); return }
  const mc = e.target.closest('[data-scc]');
  if (mc) { const w = byId(mc.dataset.scc); if (!w) return; if (sc.busy) scanStop(); sc.sg = null;
    if (!sc.res || sc.res.error || !sc.res.items) { sc.res = { tipo: 'etiqueta', items: [], ms: 0 }; sc.q = []; sc.saved = [] }
    if (!sc.res.items.some(x => x.m?.id === w.id)) { sc.res.items.push({ v: { nombre: w.n, bodega: w.b }, m: w, ok: true, alt: true, alts: [] }); sc.q.push(1); }
    sc.mq = ''; scanRender(); return }
  if (e.target === e.currentTarget || e.target.closest('[data-close]')) { animClose(e.currentTarget); return }
  const t = e.target.closest('button'); if (!t || (sc.busy && !t.dataset.scopen)) return;
  if (t.id === 'scango') { $('#scanf').toggleAttribute('capture', t.dataset.cam != null); if (t.dataset.cam != null) $('#scanf').setAttribute('capture', 'environment'); $('#scanf').click(); return }
  const d = t.dataset, it = d.si != null ? sc.res?.items?.[+d.si] : null;
  if (d.sqm != null) { sc.q[+d.sqm] = Math.max(1, (sc.q[+d.sqm] || 1) - 1); scanRender(); return }
  if (d.sqp != null) { sc.q[+d.sqp] = Math.min(999, (sc.q[+d.sqp] || 1) + 1); scanRender(); return }
  if (d.salt && it) { const w = byId(d.salt); if (w) { const prev = it.m; it.m = w; it.ok = true; it.alts = prev ? [prev].concat(it.alts.filter(x => x.id !== w.id)) : []; scanRender() } return }
  if (d.ssave != null || d.ssall) {
    const idx = d.ssall ? sc.res.items.map((x, i) => i).filter(i => sc.res.items[i].m && !sc.saved[i]) : [+d.ssave];
    let tot = 0;
    const nuevos = idx.map(i => sc.res.items[i]?.m?.id).filter(id => id && !casaN(id, me));
    if (nuevos.length && sc.img && fs) loadImg(sc.img).then(im => { const [W, H] = dims(im), k = Math.min(1, 1100 / Math.max(W, H)), img = jpeg(im, Math.round(W * k), Math.round(H * k), 0, 0, W, H, .72);
      if (img.length < 690000) for (const id of new Set(nuevos)) api.setDoc(api.doc(fs, 'photos', 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)), { w: id, who: me, img, t: Date.now(), k: 'casa' }).catch(() => { }) }).catch(() => { });
    for (const i of idx) { const x = sc.res.items[i]; if (!x?.m) continue; const n = sc.q[i] || 1; casaSet(x.m.id, casaN(x.m.id, me) + n, x.v.anada && !casaOf(x.m.id, me)?.y ? { y: String(x.v.anada) } : undefined); sc.saved[i] = n; tot += n }
    toast(tot === 1 ? '1 botella apuntada en tu bodega' : `${tot} botellas apuntadas en tu bodega`);
    if (sc.res.items.every((x, i) => !x.m || sc.saved[i])) { animClose($('#scan')); if (st.tab !== 'casa') location.hash = 'casa' } else scanRender();
    return;
  }
  if (t.dataset.scopen && sc.mode === 'cmp') { cx[sc.slot ? 'b' : 'a'] = t.dataset.scopen; $('#scan').close(); renderCmp(); return }
  if (t.dataset.scopen) { $('#scan').close(); openSheet(t.dataset.scopen); return }
  if (t.dataset.scadd != null) {
    const v = sc.res.items[Number(t.dataset.scadd)].v; casaPend = sc.mode === 'casa' ? sc.q[Number(t.dataset.scadd)] || 1 : 0; $('#scan').close();
    const z = all().find(w => norm(w.r) === norm(v.zona))?.r || v.zona;
    openAdd({ n: v.nombre, b: v.bodega, r: z, c: CMAP[v.color] || 'T' });
  }
});

/* ---------- acceso con correo ---------- */
// Huellas (SHA-256) de los dos correos permitidos: así los correos no aparecen escritos en la web.
const USERS = {
  '45776b0a07916b6c8cd16de439459cc774b1e9a4cbf944448aabae44e3b16ec1': 'hernan',
  '8c61af2e0f474bd5796591074876eaa742bb9af25cb0e967fa0c1bc99512771d': 'baron'
};
const whoOf = async email => USERS[await sha(String(email || '').trim().toLowerCase())] || null;
const showAuth = v => {
  $('#auth').hidden = !v;
  if (v) { $('#authlogin').hidden = v !== 'login'; $('#authverify').hidden = v !== 'verify' }
  document.documentElement.classList.toggle('locked', !!v);
};
async function onUser(u) {
  if (creating) return;
  if (!u) { showAuth('login'); return }
  const who = await whoOf(u.email);
  if (!who) { await api.signOut(auth); showAuth('login'); aerr('Este correo no tiene acceso a la app.'); return }
  if (!u.emailVerified) { showAuth('verify'); return }
  showAuth(false); setMe(who); listen(); pushState(true); openFromLink();
}
const aerr = (t, ok) => { const e = $('#aerr'); e.textContent = t || ''; e.classList.toggle('ok', !!ok) };
const authMsg = e => ({
  'auth/invalid-credential': 'Correo o contraseña incorrectos.', 'auth/wrong-password': 'Correo o contraseña incorrectos.',
  'auth/user-not-found': 'Aún no tienes contraseña: pulsa «Recibir correo».', 'auth/invalid-email': 'Ese correo no es válido.',
  'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos.', 'auth/network-request-failed': 'Sin conexión a internet.',
  'auth/operation-not-allowed': 'Falta activar «Correo/contraseña» en Firebase (Authentication).',
  'auth/configuration-not-found': 'Falta activar Authentication en la consola de Firebase.'
}[e?.code] || 'No se pudo completar. Inténtalo otra vez.');
$('#authf').addEventListener('submit', async e => {
  e.preventDefault(); if (!auth) return;
  const em = $('#ae').value.trim().toLowerCase(), pw = $('#ap').value;
  if (!(await whoOf(em))) { aerr('Este correo no tiene acceso a la app.'); return }
  if (!pw) { aerr('Escribe tu contraseña o pulsa «Recibir correo».'); return }
  $('#ago').disabled = true; aerr('');
  try { await api.signInWithEmailAndPassword(auth, em, pw) } catch (err) { console.error(err); aerr(authMsg(err)) }
  $('#ago').disabled = false;
});
async function resetMail(em) {
  const url = location.origin + location.pathname;
  try { await api.sendPasswordResetEmail(auth, em, { url }) }
  catch (e) { if (/continue-uri|unauthorized/.test(e?.code || '')) await api.sendPasswordResetEmail(auth, em); else throw e }
}
$('#areset').addEventListener('click', async () => {
  if (!auth) return;
  const em = $('#ae').value.trim().toLowerCase();
  if (!em) { aerr('Escribe primero tu correo arriba.'); $('#ae').focus(); return }
  if (!(await whoOf(em))) { aerr('Este correo no tiene acceso a la app.'); return }
  const b = $('#areset'); b.disabled = true; aerr('Enviando…', true);
  try {
    creating = true;
    try {
      // Primera vez: se crea la cuenta con una clave al azar y se envía el correo para poner la tuya
      const rnd = [...crypto.getRandomValues(new Uint8Array(24))].map(x => x.toString(16).padStart(2, '0')).join('') + 'Aa1!';
      await api.createUserWithEmailAndPassword(auth, em, rnd);
      await api.signOut(auth);
    } catch (e) { if (e?.code !== 'auth/email-already-in-use') throw e }
    await resetMail(em);
    aerr(`Te hemos enviado un correo a ${em}. Ábrelo, elige tu contraseña y vuelve aquí para entrar. Si no llega, mira en spam.`, true);
  } catch (e) { console.error(e); aerr(authMsg(e)) }
  finally { creating = false; b.disabled = false }
});
$('#vdone').addEventListener('click', async () => {
  const u = auth?.currentUser; if (!u) return;
  try { await api.reload(u); await u.getIdToken(true) } catch (e) { }
  if (auth.currentUser?.emailVerified) onUser(auth.currentUser);
  else $('#verr').textContent = 'Todavía no aparece confirmado. Abre el enlace del correo y vuelve a pulsar.';
});
$('#vsend').addEventListener('click', async () => {
  try { await api.sendEmailVerification(auth.currentUser); $('#verr').textContent = 'Correo reenviado.' } catch (e) { $('#verr').textContent = authMsg(e) }
});
$('#vout').addEventListener('click', () => api.signOut(auth));

/* ---------- copas: lo que bebéis de verdad ----------
   Cada copa es un apunte (id = <persona>__<fecha y azar>): qué vino, cuántas copas, si fue en casa y, si no, en qué bar.
   Una botella entera cuenta como 5 copas. De ahí salen la clasificación y el resumen del mes. */
let COPAS = [], cpOk = false, cpErr = '';
/* Copas que se suman solas al poner una nota, un sitio o una foto de cuando lo tomasteis (su id lleva «auto»).
   Como mucho una por vino y noche: si ese día ya hay una copa de ese vino, no suma otra; solo le añade el sitio si no lo tenía. */
const mismaNoche = (a, b) => Math.abs(a - b) < 8 * 36e5 || new Date(a).toDateString() === new Date(b).toDateString();
const copaDeHoy = (w, t = Date.now()) => COPAS.find(x => x.who === me && x.w === w && mismaNoche(x.t, t));
const cpSitio = x => x.casa ? 'En casa' : x.lugar || (x.auto ? 'Sin sitio' : 'Fuera');
function copaPon(id, d) {
  COPAS = [{ id, lat: null, lng: null, auto: id.includes('__auto'), ...d }, ...COPAS.filter(x => x.id !== id)].sort((x, y) => y.t - x.t);
  return api.setDoc(api.doc(fs, 'copas', id), d);
}
const copaDoc = x => { const d = { w: x.w, who: x.who, n: x.n, b: x.b, casa: x.casa, lugar: x.lugar, dir: x.dir, t: x.t }; if (x.lat != null && x.lng != null) { d.lat = x.lat; d.lng = x.lng } return d };
// Devuelve lo que ha hecho, para contarlo en el aviso: 'copa', 'sitio' o ''
function copaAuto(w, { lugar = '', dir = '', lat = null, lng = null, t, otra } = {}) {
  if (!me || !fs || !w) return '';
  t = Math.min(t || Date.now(), Date.now()); const y = otra ? null : copaDeHoy(w, t);
  if (y && !(lugar && y.auto && !y.lugar)) return '';
  const d = copaDoc({ w, who: me, n: 1, b: false, casa: false, lugar: lugar.slice(0, 80), dir: lugar ? (dir || '').slice(0, 120) : '', lat: lugar ? lat : null, lng: lugar ? lng : null, t: y ? y.t : t });
  if (y) copaDel(y.id);
  const id = me + '__auto' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6).padEnd(4, '0');
  copaPon(id, d).catch(e => { COPAS = COPAS.filter(x => x.id !== id); cpFallo(e); refreshCopas() });
  refreshCopas(); return y ? 'sitio' : 'copa';
}
const copaTx = r => r === 'copa' ? ' · +1 copa' : r === 'sitio' ? ' · sitio puesto en tu copa' : '';
const cps = { who: store.get('vino.cpw') || 'los2', per: 'mes', at: '', cat: 'vinos', all: false, log: false };
const BOT = 5, per2 = v => String(v).padStart(2, '0');
const mesDe = t => { const d = new Date(t); return d.getFullYear() + '-' + per2(d.getMonth() + 1) };
const mesTx = (k, y) => k.length === 4 ? k : new Date(+k.slice(0, 4), +k.slice(5) - 1, 1).toLocaleDateString('es-ES', { month: 'long' }) + (y ? ' ' + k.slice(0, 4) : '');
const mesMas = (k, n) => k.length === 4 ? String(+k + n) : mesDe(new Date(+k.slice(0, 4), +k.slice(5) - 1 + n, 1));
const cuantas = n => `${num(n)} ${n === 1 ? 'copa' : 'copas'}`;
const may1 = s => s.charAt(0).toUpperCase() + s.slice(1);
// «Bar Pepe», «pepe» y «El Pepe» son el mismo sitio
const barKey = s => { const n = norm(s).replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim(), k = n.split(' ').filter(x => !/^(bar|cafe|cafeteria|restaurante|taberna|tasca|meson|vinoteca|cerveceria|bodeguilla|el|la|los|las|de|del|y)$/.test(x)).join(' '); return k || n };
const cpW = id => byId(id) || conNom(base.concat(custom).find(w => w.id === id)) || null;
// El resumen de un mes (2026-12) sale su último día a las 12:00; el de un año (2026), el 31 de diciembre a las 12:00
const saleEl = k => k.length === 4 ? new Date(+k, 11, 31, 12) : new Date(+k.slice(0, 4), +k.slice(5), 0, 12);
const yaSale = k => Date.now() >= +saleEl(k);
const ultimoRes = () => { const m = mesDe(Date.now()); return yaSale(m) ? m : mesMas(m, -1) };
function copasDe(per, who) {
  const l = COPAS.filter(x => (who === 'los2' || !who || x.who === who) && (!per || mesDe(x.t).startsWith(per)));
  const sum = a => a.reduce((n, x) => n + x.n, 0), top = m => [...m.values()].sort((a, b) => b.n - a.n || b.t - a.t);
  const vi = new Map(), bo = new Map(), dd = new Map(), ba = [];
  const add = (m, k, x, o) => { const e = m.get(k) || { k, n: 0, t: 0, veces: 0, ...o }; e.n += x.n; e.veces++; e.t = Math.max(e.t, x.t); m.set(k, e) };
  for (const x of l) {
    const w = cpW(x.w); if (w) { add(vi, w.id, x, { w }); add(bo, w.b, x, { ws: new Set() }); bo.get(w.b).ws.add(w.id); add(dd, w.r, x, { ws: new Set() }); dd.get(w.r).ws.add(w.id) }
    if (!x.casa && x.lugar) {
      const k = barKey(x.lugar); let e = ba.find(b => b.k === k && (b.lat == null || x.lat == null || distM(b.lat, b.lng, x.lat, x.lng) < 400));
      if (!e) ba.push(e = { k, nom: x.lugar, dir: '', lat: null, lng: null, n: 0, t: 0, veces: 0 });
      e.n += x.n; e.veces++; e.t = Math.max(e.t, x.t); if (x.lugar.length > e.nom.length) e.nom = x.lugar; if (x.lat != null) { e.lat = x.lat; e.lng = x.lng } if (x.dir) e.dir = x.dir;
    }
  }
  return { l, n: sum(l), vinos: top(vi), bodegas: top(bo), dos: top(dd), bares: ba.sort((a, b) => b.n - a.n || b.t - a.t), casa: sum(l.filter(x => x.casa)), fuera: sum(l.filter(x => !x.casa && (x.lugar || !x.auto))),
    hernan: sum(l.filter(x => x.who === 'hernan')), baron: sum(l.filter(x => x.who === 'baron')), dias: new Set(l.map(x => new Date(x.t).toDateString())).size };
}
function refreshCopas() { if (st.tab === 'copas') { renderCopas(); const h = $('#secth small'); if (h) h.textContent = MI.copas[2]() } if (st.open && $('#sheet').open) renderCopaW(); wrAuto() }
const cpFallo = e => { if (e?.code === 'permission-denied') { cpErr = e.code; toast('Firebase no deja guardar las copas: hay que pegar las reglas nuevas') } else fail(e) };
function escuchaCopas(snap) {
  snap(api.collection(fs, 'copas'), s => {
    COPAS = s.docs.map(d => { const x = d.data() || {}; return typeof x.w === 'string' && P[x.who] && typeof x.n === 'number' && x.n > 0 && typeof x.t === 'number'
      ? { id: d.id, auto: d.id.includes('__auto'), w: ali(x.w), who: x.who, n: Math.min(50, Math.round(x.n)), b: !!x.b, casa: !!x.casa, lugar: !x.casa && typeof x.lugar === 'string' ? x.lugar : '', dir: !x.casa && typeof x.dir === 'string' ? x.dir : '', lat: !x.casa && typeof x.lat === 'number' ? x.lat : null, lng: !x.casa && typeof x.lng === 'number' ? x.lng : null, t: x.t } : null }).filter(Boolean).sort((a, b) => b.t - a.t);
    if (!s.metadata?.fromCache || COPAS.length) cpOk = true; cpErr = ''; refreshCopas();
  }, e => { console.error(e); cpErr = e?.code || 'error'; refreshCopas() });
}
/* ---- la página «Lo más bebido» ---- */
const CATS = { vinos: 'Vinos', bodegas: 'Bodegas', dos: 'D.O.', bares: 'Bares' };
const cpImg = (cat, o) => cat === 'vinos' ? pic(o.w, 'pod') : cat === 'bodegas' ? bodThumb(o.k, 'pod') : `<span class="bth mono pod">${cat === 'bares' ? svgI('<path d="M12 21s-6.500-5.600-6.500-11a6.500 6.500 0 0 1 13 0c0 5.400-6.500 11-6.500 11z"/><circle cx="12" cy="10" r="2.400"/>') : esc(initials(o.k) || o.k[0])}</span>`;
const cpNom = (cat, o) => cat === 'vinos' ? o.w.n : cat === 'bares' ? o.nom : o.k;
const cpSub = (cat, o) => cat === 'vinos' ? `${o.w.b} · ${o.w.r}` : cat === 'bares' ? o.dir || (o.veces === 1 ? '1 visita' : o.veces + ' apuntes') : o.ws.size === 1 ? '1 vino' : o.ws.size + ' vinos distintos';
const cpKey = (cat, o) => cat === 'vinos' ? o.w.id : o.k;
function podio(cat, l) {
  const c = i => { const o = l[i]; return o ? `<button type="button" class="pdc p${i + 1}" data-ck="${esc(cpKey(cat, o))}"><span class="pdi">${cpImg(cat, o)}</span><span class="pdb"><i>${i + 1}</i><b>${esc(cpNom(cat, o))}</b><small>${cuantas(o.n)}</small></span></button>` : `<span class="pdc p${i + 1} no"><span class="pdb"><i>${i + 1}</i></span></span>` };
  return `<div class="podio">${c(1)}${c(0)}${c(2)}</div>`;
}
function renderCopas() {
  const box = $('#cpsec'); if (!box) return;
  const hoy = mesDe(Date.now()), per = cps.per === 'todo' ? '' : cps.at || (cps.per === 'mes' ? hoy : hoy.slice(0, 4)), tope = cps.per === 'mes' ? hoy : hoy.slice(0, 4);
  const r = copasDe(per, cps.who), l = r[cps.cat], max = l[0]?.n || 1, wm = ultimoRes(), hw = copasDe(wm).n, act = copasDe(hoy).n;
  const chips = [['los2', 'Los dos'], [me || 'hernan', 'Yo'], [other(me || 'hernan'), P[other(me || 'hernan')]]].map(([k, t]) => `<button data-cw="${k}" aria-pressed="${cps.who === k}">${t}</button>`).join('');
  const h = `${cpErr ? `<p class="pwarn">⚠️ ${cpErr === 'permission-denied' ? 'Firebase aún no deja guardar las copas: hay que pegar las reglas nuevas en la consola de Firebase.' : 'Ahora mismo no se pueden leer las copas. Prueba en un rato.'}</p>` : ''}
    <button type="button" class="btn cpadd" data-cpnew>🍷 Apuntar una copa</button>
    ${hw ? `<button type="button" class="wrcard" data-wr="${wm}"><span><small>Vuestro resumen</small><b>${esc(may1(mesTx(wm, true)))}</b><em>${cuantas(hw)} · Ver el resumen ›</em></span></button>` : ''}
    ${!yaSale(hoy) && act ? `<p class="cpnext">El resumen de ${esc(mesTx(hoy))} sale el ${saleEl(hoy).getDate()} a las 12:00.</p>` : ''}
    <div class="chips">${chips}</div>
    <div class="rkseg cpper">${[['mes', 'Mes'], ['ano', 'Año'], ['todo', 'Siempre']].map(([k, t]) => `<button type="button" data-cper="${k}" aria-selected="${cps.per === k}">${t}</button>`).join('')}</div>
    ${per ? `<div class="cpnav"><button type="button" data-cmv="-1" aria-label="Anterior">‹</button><b>${esc(may1(mesTx(per, true)))}</b><button type="button" data-cmv="1" aria-label="Siguiente"${per >= tope ? ' disabled' : ''}>›</button></div>` : ''}
    <div class="cstats"><div><strong>${num(r.n)}</strong><small>${r.n === 1 ? 'copa' : 'copas'}</small></div><div><strong>${r.vinos.length}</strong><small>${r.vinos.length === 1 ? 'vino' : 'vinos'}</small></div><div><strong>${num(r.casa)}</strong><small>en casa</small></div><div><strong>${num(r.fuera)}</strong><small>fuera</small></div></div>
    <div class="cpcats" role="tablist">${Object.entries(CATS).map(([k, t]) => `<button type="button" role="tab" data-ccat="${k}" aria-selected="${cps.cat === k}">${t}</button>`).join('')}</div>
    ${l.length ? podio(cps.cat, l) + (l.length > 3 ? `<div class="cplist">${l.slice(3, cps.all ? 60 : 10).map((o, i) => `<button type="button" class="cprow" data-ck="${esc(cpKey(cps.cat, o))}"><i>${i + 4}</i>${cpImg(cps.cat, o)}<span><b>${esc(cpNom(cps.cat, o))}</b><small>${esc(cpSub(cps.cat, o))}</small><u style="width:${Math.max(4, Math.round(o.n / max * 100))}%"></u></span><strong>${num(o.n)}</strong></button>`).join('')}</div>${l.length > 10 && !cps.all ? '<button type="button" class="ghost cpmore" data-call>Ver todos</button>' : ''}` : '')
      : `<p class="empty">${r.n && cps.cat === 'bares' ? 'Todavía no hay copas en ningún bar. Al apuntar una fuera de casa, elige el sitio y saldrá aquí.' : 'Aún no hay copas apuntadas aquí. Toca «Apuntar una copa» la próxima vez que os sirváis un vino.'}</p>`}
    ${r.l.length ? `<h3 class="cph3">Últimas copas</h3><div class="cplog">${r.l.slice(0, cps.log ? 80 : 6).map(x => { const w = cpW(x.w); return `<div class="cpl"><i class="av ${K[x.who]}">${P[x.who][0]}</i><span><b>${esc(w?.n || 'Vino borrado')}</b><small>${x.b ? 'Botella' : cuantas(x.n)} · ${esc(cpSitio(x))} · ${day(x.t)}</small></span>${x.who === me ? `<button type="button" data-cdel="${esc(x.id)}" aria-label="Borrar este apunte">${IC.del}</button>` : ''}</div>` }).join('')}</div>${r.l.length > 6 && !cps.log ? '<button type="button" class="ghost cpmore" data-clog>Ver más</button>' : ''}` : ''}
    <div class="cpav" id="cpav"></div>
    <small class="anaf">Una botella entera cuenta como ${BOT} copas. En casa no se guarda ninguna ubicación. Al poner una nota, un sitio o una foto de cuando lo tomasteis se suma una copa sola (como mucho, una por vino y día).</small>`;
  if (box._h !== h) { box._h = h; box.innerHTML = h } cpAviso();
}
$('#cpsec')?.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
  if (d.cpnew != null) { copaOpen(null); return }
  if (d.wr) { wrOpen(d.wr); return }
  if (d.cw) { cps.who = d.cw; store.set('vino.cpw', d.cw) }
  else if (d.cper) { cps.per = d.cper; cps.at = '' }
  else if (d.cmv) { const hoy = mesDe(Date.now()), k = cps.at || (cps.per === 'mes' ? hoy : hoy.slice(0, 4)); cps.at = mesMas(k, +d.cmv) }
  else if (d.ccat) { cps.cat = d.ccat; cps.all = false }
  else if (d.call != null) cps.all = true; else if (d.clog != null) cps.log = true;
  else if (d.cdel) { if (!confirm('¿Borrar este apunte?')) return; copaDel(d.cdel) }
  else if (d.ptest != null) { avisoPrueba(t); return }
  else if (d.pon != null) { $('#bell').click(); return }
  else if (d.ck) {
    if (cps.cat === 'vinos') { if (byId(d.ck)) openSheet(d.ck) } else if (cps.cat === 'bodegas') openBod(d.ck);
    else if (cps.cat === 'bares') { const o = copasDe('', 'los2').bares.find(x => x.k === d.ck); if (o) open('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(o.dir ? o.nom + ', ' + o.dir : o.lat != null ? o.lat + ',' + o.lng : o.nom), '_blank', 'noopener') }
    return;
  } else return;
  renderCopas();
});
const copaDel = id => { COPAS = COPAS.filter(x => x.id !== id); refreshCopas(); api.deleteDoc(api.doc(fs, 'copas', id)).catch(cpFallo) };
// En la ficha del vino: el botón de la copa y cuántas lleváis
function renderCopaW() {
  const b = $('#copaw'), w = byId(st.open); if (!b || !w || !me) return;
  const n = k => COPAS.filter(x => x.w === w.id && x.who === k).reduce((a, x) => a + x.n, 0), a = n(me), o = n(other(me));
  const h = `<button type="button" class="copab" id="copab"><span class="qi" aria-hidden="true">${svgI(MI.copas[1])}</span><span><b>Me tomo una copa</b><small>${a || o ? [a ? 'Tú llevas ' + cuantas(a) : '', o ? `${P[other(me)]}, ${o}` : ''].filter(Boolean).join(' · ') : 'Apúntala y saldrá en «Lo más bebido»'}</small></span><span class="cplus">+</span></button>`;
  if (b._h !== h) { b._h = h; b.innerHTML = h }
}
$('#sheet').addEventListener('click', e => { if (e.target.closest('#copab')) copaOpen(st.open) });

/* ---- apuntar una copa ---- */
let cp = null, cpT = 0, cpSeq = 0;
const GPS0 = 'vino.cpgps'; // si ya dijo que no a la ubicación, no se le vuelve a preguntar sola
function copaOpen(id, o = {}) {
  if (!me || !fs) { toast('Primero inicia sesión'); return }
  const u = COPAS.find(x => x.who === me && !x.casa && x.lugar && Date.now() - x.t < 3 * 36e5); // en el mismo bar que hace un rato
  cp = { w: id, q: '', n: 1, bot: false, casa: !!o.casa, bar: !o.casa && u ? { lugar: u.lugar, dir: u.dir, lat: u.lat, lng: u.lng } : null, bq: '', sug: [], cerca: null, pos: null, gps: '', desc: null, dia: 'hoy', f: '', rep: true, done: null };
  copaRender(); if (!$('#copa').open) $('#copa').showModal(); $('#copaIn').scrollTop = 0;
  if (id && !cp.casa && !cp.bar && store.get(GPS0) !== 'no') copaGps();
}
// La copa que se sumó sola hoy con la nota o el sitio: lo normal es que sea esta misma, así que se cambia por la que apuntas
const cpAuto = () => cp.dia === 'hoy' ? COPAS.find(x => x.auto && x.who === me && x.w === cp.w && mismaNoche(x.t, Date.now())) : null;
const swi = (k, on, t, s) => `<button type="button" class="swi" role="switch" aria-checked="${on}" data-sw="${k}"><span><b>${t}</b><small>${s}</small></span><i></i></button>`;
function copaRender() {
  const w = cp.w && byId(cp.w), x = '<button type="button" class="x" data-close aria-label="Cerrar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg></button>';
  const box = $('#copaIn');
  if (!w) {
    box.innerHTML = `<div class="shh"><div><h2>¿Qué estás tomando?</h2></div>${x}</div><div class="cpq"><input type="search" id="cpq" placeholder="Busca el vino" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"></div><div id="cpqh"></div>`; copaVinos(); return;
  }
  if (cp.done) {
    const n = copasDe(mesDe(cp.done.t), me).n;
    box.innerHTML = `<div class="cpdone"><span class="cpcup" aria-hidden="true"><svg viewBox="0 0 64 96"><defs><clipPath id="cpk"><path d="M14 4h36c2 18 1 28-4 36-4 6-9 9-14 9s-10-3-14-9C13 32 12 22 14 4z"/></clipPath></defs><g clip-path="url(#cpk)"><rect class="cpliq" x="8" y="20" width="48" height="34"/></g><path d="M14 4h36c2 18 1 28-4 36-4 6-9 9-14 9s-10-3-14-9C13 32 12 22 14 4zM32 49v36M18 90c4-4 9-5 14-5s10 1 14 5z" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/></svg></span>
      <h2>¡Salud!</h2><p>${esc(w.n)}${cp.done.casa ? ' en casa' : cp.done.lugar ? ' en ' + esc(cp.done.lugar) : ''}.<br>Llevas <b>${cuantas(n)}</b> en ${esc(mesTx(mesDe(cp.done.t)))}.</p>
      <div class="acts"><button type="button" class="btn" data-close>Listo</button><button type="button" class="ghost" data-cpundo>Deshacer</button></div></div>`; return;
  }
  const mia = casaN(w.id, me), d = cp.desc ?? cp.bot, hoy = new Date();
  box.innerHTML = `<div class="shh cphd">${pic(w, 'xs')}<div><h2>${esc(w.n)}</h2><p>${esc(w.b)} · ${esc(w.r)}</p></div>${x}</div>
    <p class="cplb">Cuánto</p><div class="cpn">${[1, 2, 3, 4].map(n => `<button type="button" data-cn="${n}" aria-pressed="${!cp.bot && cp.n === n}">${n}<small>${n === 1 ? 'copa' : 'copas'}</small></button>`).join('')}<button type="button" data-cn="b" aria-pressed="${cp.bot}">1<small>botella</small></button></div>
    ${swi('casa', cp.casa, 'En casa', 'No pide ubicación ni cuenta para el top de bares')}
    ${cp.casa ? mia ? swi('desc', d, 'Quitar una botella de mi bodega', mia === 1 ? 'Te queda 1' : 'Tienes ' + mia) : ''
      : `<p class="cplb">Dónde</p><div id="cpbar"></div>`}
    <p class="cplb">Cuándo</p><div class="cpd">${[['hoy', 'Hoy'], ['ayer', 'Ayer'], ['otro', 'Otro día']].map(([k, t]) => `<button type="button" data-cd="${k}" aria-pressed="${cp.dia === k}">${t}</button>`).join('')}${cp.dia === 'otro' ? `<input type="date" id="cpf" aria-label="Fecha" max="${hoy.getFullYear()}-${per2(hoy.getMonth() + 1)}-${per2(hoy.getDate())}" value="${cp.f}">` : ''}</div>
    ${cpAuto() ? swi('rep', cp.rep, 'Es la misma de hoy', 'Ya se sumó una sola al puntuarlo o poner el sitio. Desactívalo si es otra copa') : ''}
    <button type="button" class="btn cpsave" data-cpsave>Apuntar ${cp.bot ? 'la botella' : cuantas(cp.n)}</button>`;
  if (!cp.casa) copaBar(true);
}
// Primero lo que has tomado hace poco y lo que tienes en tu bodega; al escribir, toda la lista
function copaVinos() {
  const b = $('#cpqh'); if (!b) return; const q = norm(cp.q).trim(), ts = q.split(/\s+/);
  const l = q.length > 1 ? all().filter(w => { const t = norm(w.n + ' ' + w.b + ' ' + w.r); return ts.every(x => t.includes(x)) }).slice(0, 30)
    : [...new Set([...COPAS.filter(x => x.who === me).map(x => x.w), ...CASA.filter(x => x.who === me).map(x => x.w)])].map(byId).filter(Boolean).slice(0, 12);
  b.innerHTML = l.length ? `${q.length > 1 ? '' : '<p class="cplb">Los tuyos</p>'}<div class="phits">${l.map(w => `<button type="button" class="phit cphit" data-cpw="${esc(w.id)}">${pic(w, 'xs')}<span><b>${esc(w.n)}</b><small>${esc(w.b)} · ${esc(w.r)}</small></span></button>`).join('')}</div>`
    : q.length > 1 ? '<p class="empty">No está en la lista. Añádelo primero desde «Apuntar vino».</p>' : '<p class="ahelp">Escribe el nombre del vino o de la bodega.</p>';
}
// Bares donde ya habéis estado (y sitios apuntados), con la distancia si se sabe dónde estás
function barMios(q) {
  const k = barKey(q || ''), m = [];
  for (const x of [...copasDe('', 'los2').bares.map(b => ({ lugar: b.nom, dir: b.dir, lat: b.lat, lng: b.lng })), ...SITES.map(s => ({ lugar: s.lugar, dir: s.dir || s.zona, lat: s.lat, lng: s.lng }))]) {
    const kk = barKey(x.lugar); if (k && !kk.includes(k)) continue; if (m.some(y => barKey(y.lugar) === kk && (y.lat == null || x.lat == null || distM(y.lat, y.lng, x.lat, x.lng) < 400))) continue;
    m.push({ ...x, mio: true, m: cp.pos && x.lat != null ? distM(cp.pos.lat, cp.pos.lng, x.lat, x.lng) : null });
  }
  return m;
}
function copaBar(todo) {
  const b = $('#cpbar'); if (!b) return;
  if (cp.bar) { b.innerHTML = `<div class="cpsel"><span class="sgp">${IC.pin}</span><span><b>${esc(cp.bar.lugar)}</b><small>${esc(cp.bar.dir || 'Sin dirección')}</small></span><button type="button" class="ghost sm" data-cpnob>Cambiar</button></div>`; return }
  if (todo || !$('#cpb')) b.innerHTML = `<input type="search" id="cpb" maxlength="80" placeholder="Nombre del bar o restaurante" autocomplete="off" autocorrect="off" spellcheck="false" value="${esc(cp.bq)}"><div id="cpbs"></div>`;
  const q = cp.bq.trim(), mios = barMios(q); let l;
  if (q) l = [...mios.slice(0, 3), ...cp.sug.filter(s => !mios.some(y => barKey(y.lugar) === barKey(s.lugar)))].slice(0, 7);
  else { const cer = mios.filter(x => x.m != null && x.m < 300).sort((a, c) => a.m - c.m); l = [...cer, ...(cp.cerca || []).filter(s => !cer.some(y => barKey(y.lugar) === barKey(s.lugar)))].slice(0, 8); if (!l.length) l = mios.slice(0, 4) }
  cp.ops = q && !l.some(x => norm(x.lugar) === norm(q)) ? [...l, { lugar: q.slice(0, 80), dir: '', lat: null, lng: null, nuevo: true }] : l;
  const pie = cp.gps === 'busca' ? '<p class="ahelp">Buscando bares cerca de ti…</p>' : cp.gps === 'no' && !q ? '<p class="ahelp">Sin permiso de ubicación: escribe el nombre del bar.</p>' : cp.gps === 'nada' && !q ? '<p class="ahelp">No encuentro bares aquí al lado: escribe el nombre.</p>' : !q && cp.gps !== 'ok' ? `<button type="button" class="ghost sm cpgps" data-cpgps>${IC.pin} Ver bares cerca de mí</button>` : '';
  $('#cpbs').innerHTML = (cp.ops.length ? `<div class="phits">${cp.ops.map((x, i) => `<button type="button" class="sgi" data-cpb="${i}"><span class="sgp">${x.nuevo ? '+' : IC.pin}</span><span class="sgt"><b>${x.nuevo ? 'Poner «' + esc(x.lugar) + '»' : esc(x.lugar)}</b><small>${esc(x.nuevo ? 'Solo el nombre' : [metros(x.m), x.mio ? 'Ya habéis estado' : '', x.dir].filter(Boolean).join(' · '))}</small></span></button>`).join('')}</div>` : '') + pie;
}
const BARES = new Set(['bar', 'pub', 'restaurant', 'cafe', 'biergarten', 'fast_food', 'food_court', 'nightclub', 'wine', 'winery', 'hotel', 'alcohol', 'deli']);
async function copaGps() {
  const c = cp; c.gps = 'busca'; copaBar();
  const p = await herePos(); if (cp !== c) return;
  if (!p) { c.gps = 'no'; store.set(GPS0, 'no'); copaBar(); return }
  store.set(GPS0, 'si'); c.pos = p; geo.pos = p; geo.cache.clear();
  try {
    const u = `https://photon.komoot.io/reverse?lat=${p.lat}&lon=${p.lng}&limit=40&radius=0.25`; let r = await fetch(u + ['bar', 'pub', 'restaurant', 'cafe'].map(x => '&osm_tag=amenity:' + x).join('')); if (!r.ok) r = await fetch(u); if (!r.ok) throw 0;
    const v = new Set(); c.cerca = ((await r.json()).features || []).map(f => { const q = f.properties || {}, g = f.geometry?.coordinates || []; if (!q.name || typeof g[1] !== 'number' || !BARES.has(q.osm_value)) return null;
      const lat = Math.round(g[1] * 1e5) / 1e5, lng = Math.round(g[0] * 1e5) / 1e5; return { lugar: String(q.name).slice(0, 80), dir: [[q.street, q.housenumber].filter(Boolean).join(' '), q.city || q.locality || q.county || ''].filter(Boolean).join(', ').slice(0, 120), lat, lng, m: distM(p.lat, p.lng, lat, lng) } })
      .filter(x => x && x.m < 400 && !v.has(barKey(x.lugar)) && v.add(barKey(x.lugar))).sort((a, b) => a.m - b.m).slice(0, 8);
  } catch (e) { c.cerca = [] }
  if (cp !== c) return; c.gps = c.cerca.length || barMios('').some(x => x.m != null && x.m < 300) ? 'ok' : 'nada'; copaBar();
}
function copaSave() {
  let t = Date.now();
  if (cp.dia === 'ayer') t -= 864e5;
  if (cp.dia === 'otro') { const f = /^\d{4}-\d\d-\d\d$/.test(cp.f) ? new Date(cp.f + 'T21:00') : null; if (!f || Number.isNaN(+f)) { toast('Elige el día'); $('#cpf')?.focus(); return } if (+f > Date.now() + 864e5) { toast('Ese día aún no ha llegado'); return } t = Math.min(+f, Date.now()) }
  if (!cp.casa && !cp.bar && cp.bq.trim()) cp.bar = { lugar: cp.bq.trim().slice(0, 80), dir: '', lat: null, lng: null };
  const b = !cp.casa && cp.bar, d = { w: cp.w, who: me, n: cp.bot ? BOT : cp.n, b: cp.bot, casa: cp.casa, lugar: b ? b.lugar : '', dir: b ? (b.dir || '').slice(0, 120) : '', t };
  if (b && b.lat != null && b.lng != null) { d.lat = b.lat; d.lng = b.lng }
  const id = me + '__' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6).padEnd(4, '0');
  const c = casaOf(cp.w, me), quita = cp.casa && c && (cp.desc ?? cp.bot);
  const ya = cp.rep ? cpAuto() : null;
  const env = copaPon(id, d); if (ya) copaDel(ya.id);
  cp.done = { ya, id, ...d, casa0: quita ? { n: c.n, y: c.y, nota: c.nota } : null };
  env.catch(e => { COPAS = COPAS.filter(x => x.id !== id); if (cp?.done?.id === id && $('#copa').open) animClose($('#copa')); cpFallo(e); refreshCopas() });
  if (quita) casaSet(cp.w, c.n - 1);
  copaRender(); $('#copaIn').scrollTop = 0; refreshCopas(); navigator.vibrate?.(12);
}
$('#copa').addEventListener('click', e => {
  if (e.target === e.currentTarget || e.target.closest('[data-close]')) { animClose(e.currentTarget); return }
  const t = e.target.closest('button'); if (!t || !cp) return; const d = t.dataset;
  if (d.cpw) { cp.w = d.cpw; cp.casa = false; copaRender(); if (!cp.bar && store.get(GPS0) !== 'no') copaGps(); return }
  if (d.cn) { cp.bot = d.cn === 'b'; if (!cp.bot) cp.n = +d.cn; copaRender(); return }
  if (d.sw === 'casa') { cp.casa = !cp.casa; copaRender(); if (!cp.casa && !cp.bar && !cp.gps && store.get(GPS0) !== 'no') copaGps(); return }
  if (d.sw === 'rep') { cp.rep = !cp.rep; copaRender(); return }
  if (d.sw === 'desc') { cp.desc = !(cp.desc ?? cp.bot); copaRender(); return }
  if (d.cd) { cp.dia = d.cd; copaRender(); return }
  if (d.cpgps != null) { copaGps(); return }
  if (d.cpb) { const x = cp.ops[+d.cpb]; if (x) { cp.bar = { lugar: x.lugar, dir: x.dir || '', lat: x.lat ?? null, lng: x.lng ?? null }; cp.bq = ''; copaBar() } return }
  if (d.cpnob != null) { cp.bar = null; copaBar(true); return }
  if (d.cpsave != null) { copaSave(); return }
  if (d.cpundo != null) { const x = cp.done; copaDel(x.id); if (x.ya) { copaPon(x.ya.id, copaDoc(x.ya)).catch(cpFallo); refreshCopas() } if (x.casa0) casaSet(x.w, x.casa0.n, x.casa0); toast('Copa quitada'); animClose($('#copa')) }
});
$('#copa').addEventListener('input', e => {
  if (e.target.id === 'cpq') { cp.q = e.target.value; clearTimeout(cpT); cpT = setTimeout(copaVinos, 70) }
  if (e.target.id === 'cpf') cp.f = e.target.value;
  if (e.target.id === 'cpb') {
    cp.bq = e.target.value; copaBar(); clearTimeout(cpT); const q = cp.bq.trim(), n = ++cpSeq, c = cp; if (q.length < 3) { cp.sug = []; return }
    cpT = setTimeout(async () => { try { const { l } = await placeSug(q); if (n !== cpSeq || cp !== c) return; cp.sug = l.map(x => ({ lugar: x.name, dir: x.dir, lat: x.lat, lng: x.lng, m: x.m })); copaBar() } catch (e) { } }, 380);
  }
});
$('#copa').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); e.target.blur() } });

/* ---- el resumen del mes, a pantalla completa y por tarjetas ---- */
const wr = { pend: '', i: 0, s: [], per: '', job: 0 };
const wrHash = () => { const m = /^#resumen-(\d{4}(?:-(?:0[1-9]|1[0-2]))?)$/.exec(location.hash); if (m) { wr.pend = m[1]; history.replaceState(history.state, '', location.pathname + location.search + '#copas') } };
// Al abrir la app con el resumen recién salido, se enseña solo una vez
function wrAuto() {
  if (!cpOk || !me || !base.length || document.documentElement.classList.contains('boot')) return;
  if (wr.pend) { const k = wr.pend; wr.pend = ''; if (copasDe(k).n) wrOpen(k); else toast(`En ${mesTx(k)} no apuntasteis copas`); return }
  const k = ultimoRes(); if (store.get('vino.wrap') === k || Date.now() - saleEl(k) > 8 * 864e5 || document.querySelector('dialog[open]') || pendingOpen || !copasDe(k).n) return;
  wrOpen(k);
}
function wrSlides(per) {
  const r = copasDe(per), ano = per.length === 4, nom = ano ? 'año ' + per : mesTx(per), s = [], med = ['🥇', '🥈', '🥉'];
  const lista = (cat, l) => `<ol class="wrl">${l.slice(0, 3).map((o, i) => `<li style="--i:${i}"><span>${med[i]}</span>${cpImg(cat, o)}<span class="wrn"><b>${esc(cpNom(cat, o))}</b><small>${esc(cat === 'bares' ? o.dir : cpSub(cat, o))}</small></span><strong>${num(o.n)}</strong></li>`).join('')}</ol>`;
  s.push(['ini', `<p class="wrk">La Cava</p><h2>${ano ? 'Vuestro ' + per : 'Vuestro ' + esc(nom)}<br>en copas</h2><p>Hernán y Baron</p>`]);
  s.push(['tot', `<p class="wrk">${ano ? 'Este año' : 'En ' + esc(nom)} habéis tomado</p><strong class="wrbig" data-num="${r.n}">${num(r.n)}</strong><h3>${r.n === 1 ? 'copa' : 'copas'}</h3><p>${r.vinos.length === 1 ? 'De un solo vino' : `De ${r.vinos.length} vinos distintos`}, en ${r.dias === 1 ? '1 día' : r.dias + ' días'}.</p>`]);
  if (r.vinos.length) s.push(['vin', `<p class="wrk">Los vinos que más habéis tomado</p>${podio('vinos', r.vinos)}`]);
  if (r.bodegas.length) { const u = bodPic(r.bodegas[0].k); s.push(['bod', `<p class="wrk">Vuestras bodegas</p><h2>${esc(r.bodegas[0].k)}</h2>${lista('bodegas', r.bodegas)}`, u]) }
  if (r.dos.length) { const p = Math.round(r.dos[0].n / r.dos.reduce((a, x) => a + x.n, 0) * 100); s.push(['dop', `<p class="wrk">${ano ? 'La D.O. del año' : 'La D.O. del mes'}</p><h2>${esc(r.dos[0].k)}</h2><p>${p === 100 ? 'No habéis salido de ahí.' : `El ${p} % de vuestras copas.`}</p>${r.dos.length > 1 ? `<div class="wrd">${r.dos.slice(0, 4).map((o, i) => `<div style="--w:${Math.max(6, Math.round(o.n / r.dos[0].n * 100))}%;--i:${i}"><span>${esc(o.k)}</span><u></u><b>${num(o.n)}</b></div>`).join('')}</div>` : ''}`]) }
  if (r.bares.length) s.push(['bar', `<p class="wrk">Vuestros bares</p><h2>${esc(r.bares[0].nom)}</h2>${lista('bares', r.bares)}`]);
  s.push(['cas', `<p class="wrk">¿En casa o fuera?</p><h2>${r.casa === r.fuera ? 'Empate' : r.casa > r.fuera ? 'Más de casa' : 'Más de bar'}</h2><div class="wrv"><div><strong>${num(r.casa)}</strong><small>en casa</small></div><div><strong>${num(r.fuera)}</strong><small>fuera</small></div></div>`]);
  const mx = Math.max(r.hernan, r.baron, 1);
  s.push(['due', `<p class="wrk">Hernán contra Baron</p><h2>${r.hernan === r.baron ? 'Empate' : 'Gana ' + (r.hernan > r.baron ? 'Hernán' : 'Baron')}</h2><div class="wrduel">${['hernan', 'baron'].map(k => `<div class="${K[k]}"><strong>${num(r[k])}</strong><i style="--hn:${(r[k] / mx).toFixed(3)}"></i><small>${P[k]}</small></div>`).join('')}</div>`]);
  const a = !ano && per.endsWith('-12') && yaSale(per.slice(0, 4)) ? per.slice(0, 4) : '';
  s.push(['fin', `<p class="wrk">${esc(may1(ano ? per : mesTx(per, true)))}</p><h2>${cuantas(r.n)}</h2><dl class="wrf">${[['Vino', r.vinos[0]?.w.n], ['Bodega', r.bodegas[0]?.k], ['D.O.', r.dos[0]?.k], ['Bar', r.bares[0]?.nom]].filter(x => x[1]).map(([t, v]) => `<div><dt>${t}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    <div class="wrac"><button type="button" class="btn" data-wshare>Compartir</button>${a ? `<button type="button" class="ghost" data-wr="${a}">Ver el año ${a}</button>` : ''}<button type="button" class="ghost" data-wagain>Verlo otra vez</button></div>`]);
  return s;
}
function wrOpen(per) {
  if (!yaSale(per)) { toast(`Sale el ${saleEl(per).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })} a las 12:00`); return }
  wr.per = per; wr.s = wrSlides(per); if (per === ultimoRes()) store.set('vino.wrap', per);
  $('#wrIn').innerHTML = `<div class="wrp" aria-hidden="true">${wr.s.map(() => '<i><u></u></i>').join('')}</div><button type="button" class="x" data-close aria-label="Cerrar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg></button><button type="button" class="wrz a" data-wgo="-1" aria-label="Anterior"></button><button type="button" class="wrz s" data-wgo="1" aria-label="Siguiente"></button><div id="wrs"></div>`;
  if (!$('#wrap').open) $('#wrap').showModal(); $('#wrIn').focus({ preventScroll: true }); wrGo(0);
}
function wrGo(i) {
  if (i < 0) i = 0; if (i >= wr.s.length) return; wr.i = i; const [k, h, u] = wr.s[i], b = $('#wrs');
  b.innerHTML = `<section class="wrc w-${k}">${u ? `<img class="wrbg" src="${esc(u)}" alt="">` : ''}<div>${h}</div></section>`;
  document.querySelectorAll('#wrIn .wrp i').forEach((e, j) => { e.className = j < i ? 'ya' : j === i ? 'va' : '' });
  if (k === 'fin' && wr.imgP !== wr.per) { wr.imgP = wr.per; wr.img = wrImg(wr.per); wr.img.catch(() => { wr.imgP = '' }) }
  cancelAnimationFrame(wr.job); const n = b.querySelector('[data-num]');
  if (n && !matchMedia('(prefers-reduced-motion:reduce)').matches) { const z = +n.dataset.num, t0 = performance.now(), f = t => { const p = Math.min(1, (t - t0) / 1100); n.textContent = num(Math.round(z * (1 - (1 - p) ** 3))); if (p < 1) wr.job = requestAnimationFrame(f) }; wr.job = requestAnimationFrame(f) }
}
// La tarjeta pasa sola al llenarse su barra; con el dedo puesto se queda quieta
$('#wrap').addEventListener('animationend', e => { if (e.target.matches('.wrp .va u') && wr.i < wr.s.length - 1) wrGo(wr.i + 1) });
for (const [n, v] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false]]) $('#wrap').addEventListener(n, () => $('#wrap').classList.toggle('para', v));
$('#wrap').addEventListener('close', () => { wr.imgP = ''; cancelAnimationFrame(wr.job); $('#wrap').classList.remove('para'); $('#wrIn').innerHTML = '' });
$('#wrap').addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
  if (d.close != null) animClose($('#wrap')); else if (d.wgo) wrGo(wr.i + +d.wgo); else if (d.wagain != null) wrGo(0); else if (d.wr) wrOpen(d.wr);
  else if (d.wshare != null) wrShare(t); else if (d.ck) { const c = t.closest('.w-vin'); if (c && byId(d.ck)) { animClose($('#wrap')); setTimeout(() => openSheet(d.ck), 230) } }
});
$('#wrap').addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); wrGo(wr.i + (e.key === 'ArrowRight' ? 1 : -1)) } });
// Imagen vertical (la medida de las historias) para mandarla por WhatsApp o Instagram
async function wrImg(per) {
  const r = copasDe(per), c = document.createElement('canvas'), W = c.width = 1080, H = c.height = 1920, x = c.getContext('2d');
  await Promise.all([document.fonts?.load('80px "DM Serif Display"'), document.fonts?.load('600 40px Inter')]).catch(() => {});
  x.fillStyle = '#160d08'; x.fillRect(0, 0, W, H);
  await new Promise(ok => { const i = new Image(); i.onload = () => { const h = 860, k = Math.max(W / i.width, h / i.height); x.drawImage(i, (W - i.width * k) / 2, (h - i.height * k) / 2, i.width * k, i.height * k); ok() }; i.onerror = ok; i.src = 'cava/nave.webp' });
  x.fillStyle = '#160d08'; x.fillRect(0, 860, W, H - 860);
  const g = x.createLinearGradient(0, 0, 0, 870); g.addColorStop(0, 'rgba(22,13,8,.5)'); g.addColorStop(.45, 'rgba(22,13,8,.25)'); g.addColorStop(1, '#160d08'); x.fillStyle = g; x.fillRect(0, 0, W, 870);
  const S = '"DM Serif Display",Georgia,serif', I = 'Inter,system-ui,sans-serif', cab = (t, w) => { if (x.measureText(t).width <= w) return t; while (t.length > 1 && x.measureText(t + '…').width > w) t = t.slice(0, -1); return t.trimEnd() + '…' };
  x.textAlign = 'center'; x.shadowColor = 'rgba(0,0,0,.7)'; x.shadowBlur = 24;
  x.fillStyle = '#e9cf86'; x.font = `600 34px ${I}`; x.fillText('LA CAVA · HERNÁN Y BARON', W / 2, 130);
  x.fillStyle = '#fff3e4'; x.font = `112px ${S}`; x.fillText(cab(may1(mesTx(per, true)), 980), W / 2, 270);
  x.font = `300px ${S}`; x.fillText(num(r.n), W / 2, 640); x.fillStyle = '#f3cf9c'; x.font = `600 46px ${I}`; x.fillText(r.n === 1 ? 'copa' : 'copas', W / 2, 720); x.shadowBlur = 0;
  x.textAlign = 'left'; let y = 850;
  for (const [t, l] of [['Vinos', r.vinos.map(o => [o.w.n, o.n])], ['Bodegas', r.bodegas.map(o => [o.k, o.n])], ['Bares', r.bares.map(o => [o.nom, o.n])]]) {
    if (!l.length) continue; x.fillStyle = '#e9cf86'; x.font = `600 34px ${I}`; x.fillText(t.toUpperCase(), 90, y); y += 64;
    l.slice(0, 3).forEach(([n, k], i) => { x.fillStyle = '#c98f45'; x.font = `52px ${S}`; x.fillText(String(i + 1), 90, y); x.fillStyle = '#fff3e4'; x.fillText(cab(n, 740), 150, y); x.textAlign = 'right'; x.fillStyle = '#f3cf9c'; x.font = `600 42px ${I}`; x.fillText(num(k), 990, y); x.textAlign = 'left'; y += 72 }); y += 44;
  }
  if (r.dos.length) { x.textAlign = 'center'; x.fillStyle = '#f3cf9c'; x.font = `600 38px ${I}`; x.fillText(cab(`Nuestra D.O.: ${r.dos[0].k}`, 960), W / 2, 1850) }
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('imagen')), 'image/png'));
}
async function wrShare(b) {
  b.disabled = true;
  try {
    const f = new File([await (wr.imgP === wr.per ? wr.img : wrImg(wr.per))], `la-cava-${wr.per}.png`, { type: 'image/png' });
    if (navigator.canShare?.({ files: [f] }) && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ files: [f] }) } catch (e) { if (e?.name !== 'AbortError') throw e } }
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); toast('Imagen descargada') }
  } catch (e) { console.error(e); toast('No se pudo preparar la imagen') } finally { b.disabled = false }
}
/* ---- el aviso del último día del mes: lo manda el sumiller solo, así que necesita saber a qué móviles ---- */
let avi = null; // null: aún no se sabe; { kv, n }
async function avisoCall(kind) {
  if (!CFG.chatUrl || !auth?.currentUser) return null;
  try { const token = await auth.currentUser.getIdToken(), r = await fetch(CFG.chatUrl.replace(/\/+$/, '') + '/push', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, who: me, kind }) }); return r.ok ? await r.json() : { viejo: r.status === 400 } } catch (e) { return null }
}
async function avisoSync() { const r = await avisoCall('sync'); if (r) avi = r; if (st.tab === 'copas') cpAviso() }
async function cpAviso() {
  const b = $('#cpav'); if (!b) return; const on = !!store.get('vino.push') && pushOK() && Notification.permission === 'granted';
  const h = !on ? `<span>🔔 Activa los avisos para que te llegue el resumen el último día del mes a las 12:00.</span><button type="button" class="ghost sm" data-pon>Activar</button>`
    : avi?.kv ? `<span>🔔 El aviso del resumen está listo: último día del mes a las 12:00.</span><button type="button" class="ghost sm" data-ptest>Probar</button>`
      : avi ? `<span>🔔 El resumen saldrá al abrir la app. Para que además llegue el aviso, falta ${avi.viejo ? 'pegar el sumiller nuevo' : 'conectar el almacén «AVISOS»'} en Cloudflare.</span>` : '';
  if (b._h !== h) { b._h = h; b.innerHTML = h; b.hidden = !h }
}
async function avisoPrueba(b) { b.disabled = true; const r = await avisoCall('prueba'); b.disabled = false; toast(r?.sent ? 'Aviso enviado: te llega en unos segundos' : 'No ha salido. Apaga y enciende la campana y prueba otra vez') }

/* ---------- avisos (notificaciones) ---------- */
const pushOK = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const keyBytes = k => Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((k.length + 3) % 4)), c => c.charCodeAt(0));
async function currentSub() { if (!pushOK()) return null; try { const r = await navigator.serviceWorker.ready; return await r.pushManager.getSubscription() } catch { return null } }
async function pushState(resave) {
  const sub = await currentSub(), on = !!sub && Notification.permission === 'granted' && !!store.get('vino.push');
  $('#bell').classList.toggle('on', on); $('#bell').setAttribute('aria-label', on ? 'Avisos activados' : 'Activar avisos');
  if (fs && me && resave) (on ? saveSub(sub) : Promise.resolve()).then(avisoSync, () => {}); // por si la suscripción cambió
}
async function saveSub(sub) {
  const j = sub.toJSON(), id = me + '__' + (await sha(j.endpoint)).slice(0, 24);
  store.set('vino.push', id);
  await api.setDoc(api.doc(fs, 'subs', id), { who: me, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, t: Date.now() });
}
$('#bell').addEventListener('click', async () => {
  if (!fs || !me) { toast('Primero inicia sesión'); return }
  if (!CFG.vapidKey || !CFG.chatUrl) { toast('Faltan los datos de avisos en config.js'); return }
  if (!pushOK()) { toast(isIOS() && !standalone() ? 'En iPhone: añade la app a la pantalla de inicio (Compartir → Añadir a pantalla de inicio) y ábrela desde el icono.' : 'Este navegador no permite avisos.'); return }
  const sub = await currentSub();
  if (sub && store.get('vino.push')) {
    if (!confirm('¿Desactivar los avisos en este móvil?')) return;
    const id = store.get('vino.push'); localStorage.removeItem('vino.push');
    await sub.unsubscribe().catch(() => {}); api.deleteDoc(api.doc(fs, 'subs', id)).then(avisoSync).catch(() => {});
    toast('Avisos desactivados'); pushState(); return;
  }
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') { toast('Has bloqueado los avisos. Actívalos en los ajustes del móvil para esta app.'); return }
  try {
    const reg = await navigator.serviceWorker.ready;
    const s2 = sub || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(CFG.vapidKey) });
    await saveSub(s2); avisoSync();
    toast(`Avisos activados: te avisaremos cuando ${P[other(me)]} puntúe o suba una foto`);
  } catch (e) { console.error(e); toast('No se pudieron activar los avisos') }
  pushState();
});
async function notify(kind, id, s) {
  try {
    if (!CFG.chatUrl || !auth?.currentUser) return;
    const w = byId(id); if (!w) return;
    const token = await auth.currentUser.getIdToken();
    fetch(CFG.chatUrl.replace(/\/+$/, '') + '/push', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token, who: me, kind, id, s, wine: (w.b && !norm(w.n).includes(norm(w.b)) ? w.b + ' ' : '') + w.n }) }).catch(() => {});
  } catch (e) { console.error(e) }
}
// Abrir el vino del aviso (?w=id)
function openFromLink() {
  const id = new URLSearchParams(location.search).get('w') || pendingOpen;
  if (!id) return;
  if (!me || !fs || !byId(id)) { pendingOpen = id; return }
  pendingOpen = null; history.replaceState(history.state, '', location.pathname + location.hash);
  openSheet(id);
}
navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.open) { pendingOpen = e.data.open; openFromLink() } else if (/^#[a-z0-9-]+$/.test(e.data?.hash || '')) location.hash = e.data.hash });

/* ---------- deslizar hacia abajo para cerrar ---------- */
// El fondo oscuro se aclara con una animación en pausa que se va moviendo con el dedo: así no se recalculan los estilos de toda la página
const bdAnim = d => { try { const a = d.animate([{ opacity: 1 }, { opacity: 0 }], { pseudoElement: '::backdrop', duration: 1000, fill: 'both' }); a.pause(); return a } catch { return null } };
function swipeClose(dlg) {
  let y0 = 0, x0 = 0, dy = 0, mode = null, raf = 0, samples = [], oy = 0, h0 = 1, bd = null, tm = 0;
  const scrolledUp = el => { for (; el && el !== dlg.parentNode; el = el.parentElement) if (el.scrollTop > 0) return false; return true };
  const H = () => h0; // la altura se mide una sola vez, al empezar
  const paint = () => {
    raf = 0;
    const y = oy + (dy >= 0 ? dy : -18 * (1 - Math.exp(dy / 45))); // hacia arriba, solo un poco de goma
    dlg.style.transform = `translate3d(0,${y}px,0)`;
    if (bd) bd.currentTime = Math.max(0, Math.min(1, dy / h0)) * 900;
  };
  const reset = () => { clearTimeout(tm); cancelAnimationFrame(raf); raf = 0; dlg.style.transform = ''; dlg.style.transition = ''; dlg.classList.remove('back', 'drag'); bd?.cancel(); bd = null };
  dlg.addEventListener('close', () => { reset(); dlg.style.animation = '' });
  // La X cierra al levantar el dedo, aunque se mueva un poco o la ficha siga deslizándose
  let xb = null, xp = null;
  dlg.addEventListener('touchstart', e => {
    xb = e.touches.length === 1 ? e.target.closest('[data-close],#chx') : null;
    if (xb) { xp = [e.touches[0].clientX, e.touches[0].clientY]; mode = 'no'; return }
    if (e.touches.length !== 1 || e.target.closest('input[type=range],textarea,select,.chlog')) { mode = 'no'; return }
    if (dlg.classList.contains('back')) { mode = 'no'; return }
    y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; dy = 0; samples = []; oy = 0;
    mode = scrolledUp(e.target) ? null : 'no';
  }, { passive: true });
  dlg.addEventListener('touchmove', e => {
    if (mode === 'no') return;
    const t = e.touches[0], d = t.clientY - y0, dx = t.clientX - x0;
    if (mode === null) {
      // si el dedo va hacia abajo se avisa ya al móvil de que el gesto es nuestro; si no, empieza su propio rebote y pelean los dos
      if (d > 0 && d > Math.abs(dx) && e.cancelable) e.preventDefault();
      if (Math.abs(d) < 6 && Math.abs(dx) < 6) return;
      if (!(d > 0 && d > Math.abs(dx) * 1.2)) { mode = 'no'; return }
      mode = 'drag'; y0 = t.clientY; h0 = dlg.offsetHeight || innerHeight;
      // si aún estaba subiendo al abrirse, se sigue desde donde está, sin saltos
      if (dlg.getAnimations().some(a => a.playState === 'running')) { const t0 = getComputedStyle(dlg).transform; oy = t0 && t0 !== 'none' ? new DOMMatrix(t0).m42 : 0 }
      dlg.classList.add('drag'); dlg.style.animation = 'none'; bd = bdAnim(dlg);
    }
    if (e.cancelable) e.preventDefault();
    dy = t.clientY - y0;
    samples.push([e.timeStamp, dy]); if (samples.length > 6) samples.shift();
    if (!raf) raf = requestAnimationFrame(paint);
  }, { passive: false });
  const end = ts => {
    if (mode !== 'drag') { mode = null; return }
    mode = null; cancelAnimationFrame(raf); raf = 0;
    // velocidad del dedo justo al soltar (si se había parado, cero)
    const ls = samples.filter(x => ts - x[0] < 90), [t1, y1] = ls[0] || [0, 0], [t2, y2] = ls[ls.length - 1] || [1, 0];
    const v = ls.length > 1 ? (y2 - y1) / Math.max(1, t2 - t1) : 0; // px por ms
    paint(); // coloca la ficha donde está el dedo antes de soltarla
    dlg.classList.remove('drag'); dlg.classList.add('back');
    if ((dy > H() * .25 && v > -0.2) || (v > .45 && dy > 20)) {
      // la caída arranca a la misma velocidad que llevaba el dedo: si no, se nota un tirón al soltar
      const rest = H() + 40 - dy, ms = Math.max(170, Math.min(340, 1.8 * rest / Math.max(v, .9))), k = Math.min(1, .35 * Math.max(.25, v * ms / rest));
      dlg.style.transition = `transform ${ms}ms cubic-bezier(.35,${k.toFixed(3)},.65,1)`;
      dlg.style.transform = `translate3d(0,${H() + 40}px,0)`; if (bd) { bd.playbackRate = Math.max(.1, 1000 - (bd.currentTime || 0)) / ms; bd.play() }
      tm = setTimeout(() => { dlg.close(); reset() }, ms + 20);
    } else {
      dlg.style.transition = 'transform .32s cubic-bezier(.25,.9,.35,1)';
      dlg.style.transform = ''; if (bd) { bd.playbackRate = -3; bd.play() }
      tm = setTimeout(() => { if (!dlg.classList.contains('drag')) reset() }, 340);
    }
  };
  dlg.addEventListener('touchend', e => {
    if (xb) {
      const t = e.changedTouches[0], b = xb; xb = null;
      if (t && Math.hypot(t.clientX - xp[0], t.clientY - xp[1]) < 40) { e.preventDefault(); b.click() }
      mode = null; return;
    }
    end(e.timeStamp);
  });
  dlg.addEventListener('touchcancel', e => { if (xb) { xb = null; mode = null; return } end(e.timeStamp) });
}
for (const d of ['#sheet', '#add', '#pv', '#login', '#adm', '#chat', '#bod', '#scan', '#cmp', '#copa', '#wrap']) swipeClose($(d));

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
/* ---------- arranque ---------- */
async function start() {
  st.rkt = ['bodegas', 'calidad', 'gustos'].includes(store.get('vino.rkt')) ? store.get('vino.rkt') : 'vinos';
  st.filt = store.get('vino.filt') || 'all'; st.sort = store.get('vino.sort') || 'bodega';
  $('#filt').value = st.filt; $('#sort').value = st.sort;
  if (!$('#filt').value) { st.filt = 'all'; $('#filt').value = 'all' }
  fDot();
  if (!$('#sort').value) { st.sort = 'bodega'; $('#sort').value = 'bodega' }
  document.querySelectorAll('[data-me]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.me === me)));
  wrHash(); const h = location.hash.slice(1); st.tab = TABS.includes(h) ? h : 'todos';
  render(); renderInstall();
  connect();
  try { const r = await fetch('wines.json'); base = await r.json() }
  catch (e) { $('#list').innerHTML = '<p class="empty">No se pudo cargar el catálogo. Vuelve a abrir la app.</p>'; window.__bootEnd?.(); return }
  $('#tot').textContent = `${all().length} vinos`; $('#q').placeholder = DESK.matches ? 'Buscar vino, bodega o zona' : `Buscar entre ${all().length} vinos`;
  await Promise.race([cutsReady, new Promise(r => setTimeout(r, 500))]);
  render(); gusRender();
  openFromLink();
  // fuera la portada cuando ya está todo pintado (y las letras cargadas, sin esperar más de medio segundo)
  Promise.race([document.fonts?.ready || Promise.resolve(), new Promise(r => setTimeout(r, 500))]).then(() => requestAnimationFrame(() => window.__bootEnd?.()));
  setTimeout(wrAuto, 1400);
}
start();

const VERSION = APPV;
$('#ver').textContent = `Versión ${VERSION}`;
// Buscar actualizaciones al abrir la app y cada vez que vuelve a primer plano; si hay una nueva, recargar solo.
let used = false; for (const n of ['pointerdown', 'keydown', 'wheel']) addEventListener(n, () => { used = true }, { passive: true, capture: true });
if ('serviceWorker' in navigator) addEventListener('load', async () => {
  const had = !!navigator.serviceWorker.controller;
  // La versión nueva se pone sola, pero nunca mientras se está usando la app: si ya has tocado algo, espera a que la dejes en segundo plano
  let reloaded = false, wait = false;
  const go = () => { if (wait && !reloaded && !document.querySelector('dialog[open]') && (!used || document.hidden)) { reloaded = true; location.reload() } };
  document.addEventListener('visibilitychange', go);
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) { wait = true; go() } });
  try {
    const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    const check = () => reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check() });
    setInterval(check, 30 * 60 * 1000);
  } catch (e) { console.error(e) }
});

// Quita el ?r= que deja el botón «Reparar»
if (/[?&]r=/.test(location.search) && !/[?&]w=/.test(location.search)) history.replaceState(history.state, '', location.pathname + location.hash);
if (document.querySelector('meta[name=app-version]')?.content === APPV) try { sessionStorage.removeItem('vino.mix') } catch (e) { }
// Todo ha cargado bien: fuera el aviso de «Reparar»
window.__cavaOK = true;
if (/[?&]debug\b/.test(location.search)) window.__cava = { predict, all, byId, taste, R };
if (document.querySelector('meta[name=app-version]')?.content === APPV) document.getElementById('fixapp')?.remove();

// Área personal: avisa de qué fotos de bodega son pequeñas para el ordenador
document.addEventListener('load', e => {
  const i = e.target; if (!i.matches?.('img[data-bgw]') || i.naturalWidth >= 1200) return;
  const t = i.closest('.arow')?.querySelector('.atx small'); if (t && !t.dataset.sm) { t.dataset.sm = 1; t.append(` · foto pequeña (${i.naturalWidth} de ancho)`) }
}, true);

/* ---------- la flecha «atrás» del navegador (y el gesto del móvil) cierra lo que esté abierto ----------
   Cada ventana abierta (ficha, bodega, chat…) es un paso más en el historial; d = cuántas hay abiertas en ese paso.
   Si se cierra con la X, ese paso se retira; si queda alguno enterrado (se cambió de sección), «atrás» se lo salta. */
{
  const pila = []; let wait = 0, job = 0;
  const depth = () => history.state?.d || 0;
  const sync = () => {
    clearTimeout(job); job = 0; if (wait) return;
    const n = pila.length, d = depth(); if (n === d) return;
    if (n > d) { for (let i = d + 1; i <= n; i++) history.pushState({ lc: 1, d: i }, ''); return }
    wait = setTimeout(() => { wait = 0 }, 800); history.go(n - d);
  };
  const later = () => { if (!job) job = setTimeout(sync, 0) };
  const mo = new MutationObserver(l => {
    for (const m of l) { const e = m.target, i = pila.indexOf(e); if (e.open && i < 0) { if (!e.classList.contains('closing')) pila.push(e) } else if (!e.open && i >= 0) pila.splice(i, 1) }
    later();
  });
  for (const e of document.querySelectorAll('dialog')) mo.observe(e, { attributes: true, attributeFilter: ['open'] });
  addEventListener('popstate', () => {
    if (wait) { clearTimeout(wait); wait = 0; later(); return }
    if (!history.state) return; // sección nueva, no es «atrás»
    while (pila.length > depth()) animClose(pila.pop());
    later();
  });
  later(); // al recargar con una ficha abierta sobra un paso
}
// Las imágenes de «Mi bodega» se bajan con la app en reposo, para que al entrar ya estén
setTimeout(() => (window.requestIdleCallback || setTimeout)(() => { const w = matchMedia('(min-width:1000px)').matches ? '-w' : ''; for (const n of ['nave', 'balda' + w, 'muro' + w]) new Image().src = 'cava/' + n + '.webp' }), 5000);
