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

