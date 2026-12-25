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

