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
