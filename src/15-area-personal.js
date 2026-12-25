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

