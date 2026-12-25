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

