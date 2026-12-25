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

