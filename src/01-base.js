import * as CFG from './config.js';
const { firebaseConfig } = CFG;

// La página (index.html) y este código tienen que ser de la misma versión. Si el móvil mezcla una vieja
// con una nueva (pasa con mala cobertura justo después de actualizar), se recarga una vez para coger las dos nuevas.
const APPV = 'v118';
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
