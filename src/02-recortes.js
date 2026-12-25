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
