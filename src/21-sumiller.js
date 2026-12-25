/* ---------- sumiller (chat) ---------- */
const CH = { busy: false, log: [] };
const chKey = () => 'vino.chat.' + (me || 'anon');
function chLoad() { try { CH.log = JSON.parse(localStorage.getItem(chKey()) || '[]') } catch { CH.log = [] } }
function chSave() { try { localStorage.setItem(chKey(), JSON.stringify(CH.log.slice(-40))) } catch { } }
function md(t) {
  const inl = x => esc(x).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|[\s(])\*(?!\s)(.+?)\*(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>');
  let h = '', ul = false;
  for (const ln of t.replace(/\r/g, '').split('\n')) {
    const l = ln.trim(), li = l.match(/^(?:[-•*]|\d+[.)])\s+(.*)/);
    if (li) { if (!ul) { h += '<ul>'; ul = true } h += '<li>' + inl(li[1]) + '</li>'; continue }
    if (ul) { h += '</ul>'; ul = false }
    if (!l) continue;
    h += '<p>' + inl(l.replace(/^#{1,4}\s*/, '')) + '</p>';
  }
  return h + (ul ? '</ul>' : '');
}
const SUG = [
  ['⚖', '¿Pesquera Crianza o Protos Crianza? ¿Cuál es mejor?'],
  ['🐟', '¿Qué vino me recomiendas para un rodaballo al horno?'],
  ['★', '¿Qué opina la gente del Pago de Carraovejas?'],
  ['🥩', 'Un tinto de nuestra lista para un chuletón']
];
function chRender() {
  const box = $('#chlog');
  if (!CH.log.length && !CH.busy) {
    box.innerHTML = `<div class="chwel"><span class="chlogo" style="margin:auto">${$('.chlogo').innerHTML}</span><h3>Hola${me ? ', ' + esc(P[me]) : ''}</h3><p>Pregúntame qué vino elegir, con qué maridarlo o qué dice la crítica. Conozco vuestras notas. Solo hablo de vino.</p><div class="chsug">${SUG.map(([i, q]) => `<button type="button" data-q="${esc(q)}"><span>${i}</span>${esc(q)}</button>`).join('')}</div></div>`;
  } else {
    box.innerHTML = CH.log.map(m => m.role === 'user' ? `<div class="cm u">${esc(m.content)}</div>`
      : `<div class="cm a${m.err ? ' err' : ''}">${md(m.content)}${m.sources?.length ? `<div class="srcs">${m.sources.map(x => `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)}</a>`).join('')}</div>` : ''}</div>`).join('') +
      (CH.busy && CH.busy !== 'live' ? `<div class="cm a"><span class="typing"><i><b></b><b></b><b></b></i>${esc(CH.busy)}</span></div>` : '');
  }
  box.scrollTop = box.scrollHeight;
  $('#chsend').disabled = !!CH.busy;
}
function chCtx() {
  // Con detalle solo los vinos de los que hay algo (notas, precio, sitios, toques); el resto, agrupado por bodega: así pesa mucho menos y responde antes
  const has = w => R[w.id] || PR[w.id] || PF[w.id]?.notas?.length || SITES.some(x => x.w === w.id) || PEN.some(x => x.k === 'v' && x.ref === w.id);
  const rest = new Map();
  for (const w of all()) if (!has(w)) { const k = w.b + ' [' + w.r + ']'; if (!rest.has(k)) rest.set(k, []); const e = estPrice(w); rest.get(k).push(w.n + (w.c !== 'T' ? ' (' + COL[w.c].toLowerCase() + ')' : '') + (e ? ' ~' + e + '€' : '')) }
  const lines = all().filter(has).map(w => {
    const parts = [`${w.b} — ${w.n} (${w.r}, ${COL[w.c].toLowerCase()})`];
    for (const k of ['hernan', 'baron']) { const r = rt(w.id, k); if (r) parts.push(`${P[k]} ${num(r.s)}${r.note ? ' «' + r.note.replace(/\s+/g, ' ').slice(0, 160) + '»' : ''}`) }
    const sv = SITES.filter(x => x.w === w.id); if (sv.length) parts.push('lo venden en: ' + sv.map(x => x.lugar + (x.zona ? ' (' + x.zona + ')' : '') + ' ' + [x.copa ? 'copa' + (x.pc != null ? ' ' + eur(x.pc) : '') : '', x.botella ? 'botella' + (x.pb != null ? ' ' + eur(x.pb) : '') : ''].filter(Boolean).join('/')).join('; '));
    const pf = PF[w.id]; if (pf?.notas?.length) parts.push('toques: ' + pf.notas.join(', '));
    const pr = PR[w.id]; if (pr) parts.push([pr.copa != null ? 'copa ' + eur(pr.copa) : '', pr.botella != null ? 'botella ' + eur(pr.botella) : ''].filter(Boolean).join(', '));
    if (PR[w.id]?.botella == null && estPrice(w)) parts.push('precio orientativo en tienda ~' + estPrice(w) + ' €');
    const pn = PEN.filter(x => x.k === 'v' && x.ref === w.id && !x.hecho).map(x => P[x.who]); if (pn.length) parts.push('lo quiere probar: ' + pn.join(' y '));
    return parts.join(' | ');
  });
  return `Vinos con notas o datos (${lines.length}; notas del 0 al 10):\n${lines.join('\n')}\n\nResto del catálogo, aún sin catar (bodega [zona]: vinos, ~precio orientativo de la botella en tienda):\n${[...rest].map(([k, v]) => k + ': ' + v.join('; ')).join('\n')}\n\nQuien pregunta ahora: ${me ? P[me] : 'no indicado'}.`;
}
async function chAsk(q) {
  q = q.trim(); if (!q || CH.busy) return;
  CH.log.push({ role: 'user', content: q }); chSave();
  const url = (CFG.chatUrl || '').trim();
  if (!url) { CH.log.push({ role: 'assistant', err: 1, content: 'El sumiller aún no está conectado. Falta poner la dirección del servidor en **config.js** (chatUrl).' }); chSave(); chRender(); return }
  const steps = ['Pensando…', 'Buscando reseñas…', 'Comparando opiniones…', 'Escribiendo…'];
  let i = 0; CH.busy = steps[0]; chRender();
  const tick = setInterval(() => { if (CH.busy && CH.busy !== 'live' && i < steps.length - 1) { CH.busy = steps[++i]; chRender() } }, 3500);
  try {
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 120000);
    const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: ctl.signal,
      body: JSON.stringify({ stream: true, messages: CH.log.filter(m => !m.err && !m.live).slice(-12).map(m => ({ role: m.role, content: m.content })), ctx: chCtx() }) });
    if (r.ok && r.body && /ndjson/.test(r.headers.get('content-type') || '')) {
      // la respuesta va apareciendo según se escribe
      const m = { role: 'assistant', content: '', sources: [], live: 1 }; CH.log.push(m);
      const rd = r.body.getReader(), td = new TextDecoder(); let buf = '', fin = false, raf = 0;
      const paint = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; chRender() }) };
      for (;;) {
        const { done, value } = await rd.read(); if (done) break;
        buf += td.decode(value, { stream: true }); let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const ln = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!ln) continue;
          let x; try { x = JSON.parse(ln) } catch { continue }
          if (x.t) { m.content += x.t; CH.busy = 'live'; paint() }
          if (x.error) { if (m.content) m.content += '\n\n(' + x.error + ')'; else { m.content = x.error; m.err = 1 } fin = true }
          if (x.done) { m.sources = x.sources || []; if (x.note) m.content += '\n\n' + x.note; fin = true }
        }
      }
      clearTimeout(to); delete m.live;
      if (!fin && !m.content) { m.content = 'Se ha cortado la respuesta. Prueba otra vez.'; m.err = 1 }
    } else {
      clearTimeout(to);
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.text) throw new Error(d.error || 'El sumiller no ha respondido.');
      CH.log.push({ role: 'assistant', content: d.text, sources: d.sources || [] });
    }
  } catch (e) {
    const lv = CH.log.at(-1); if (lv?.live) { delete lv.live; if (!lv.content) CH.log.pop() }
    CH.log.push({ role: 'assistant', err: 1, content: e.name === 'AbortError' ? 'Ha tardado demasiado. Prueba otra vez.' : navigator.onLine === false ? 'Sin conexión a internet.' : String(e.message || e) });
  } finally { clearInterval(tick); CH.busy = false; chSave(); chRender() }
}
$('#chatbtn').addEventListener('click', () => { chLoad(); chRender(); $('#chat').showModal(); setTimeout(() => { const b = $('#chlog'); b.scrollTop = b.scrollHeight }, 30) });
$('#chx').addEventListener('click', () => $('#chat').close());
$('#chclr').addEventListener('click', () => { if (CH.busy) return; CH.log = []; chSave(); chRender() });
$('#chlog').addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (b) chAsk(b.dataset.q) });
const chq = $('#chq');
const chGrow = () => { chq.style.height = 'auto'; chq.style.height = Math.min(chq.scrollHeight, 120) + 'px' };
chq.addEventListener('input', chGrow);
chq.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(hover:hover)').matches) { e.preventDefault(); $('#chf').requestSubmit() } });
$('#chf').addEventListener('submit', e => { e.preventDefault(); const q = chq.value; chq.value = ''; chGrow(); chAsk(q) });

