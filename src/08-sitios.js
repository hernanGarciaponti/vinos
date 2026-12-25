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

