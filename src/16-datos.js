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

