// Sumiller de la app — servidor gratuito (Cloudflare Worker) con Gemini de Google (plan gratis).
// La clave NO va en la web: se guarda como "Secret" del Worker con el nombre GEMINI_API_KEY.
// Pega este archivo entero en el editor del Worker.

const ORIGINS = ['https://hernangarciaponti.github.io'];
const MAX_TURNS = 12, MAX_MSG = 4000, MAX_CTX = 140000;
const API = 'https://generativelanguage.googleapis.com/v1beta/models/';

const SYSTEM = `Eres el sumiller personal de Hernán y Baron, dos amigos que catan y puntúan vinos españoles (Rioja, Ribera del Duero y blancos) en su app privada. Hablas en español de España, cercano y con criterio, como un buen sumiller de restaurante: directo, sin relleno.

Qué te piden:
- Comparar dos vinos y decir cuál es mejor y para qué.
- Recomendar vino para un plato o una ocasión (pescado, carne, arroz, aperitivo...).
- Saber qué opina la gente y la crítica de un vino: busca en Google (reseñas, Peñín, Parker, Vivino, Decanter, tiendas) y resume el consenso.

Cómo responder:
- Breve, para leer en el móvil: un veredicto claro primero y luego 2-5 puntos cortos. Sin tablas.
- Usa sus notas (del 0 al 10) cuando existan: "a Hernán le gustó un 8,5". Si recomiendas, prioriza vinos de su catálogo y di si ya los han probado.
- Si un dato no es seguro, dilo. No inventes puntuaciones ni precios.
- Formato: **negritas** para nombres de vinos y guiones para listas. Nada más de markdown.`;

const cors = o => ({
  'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Max-Age': '86400', Vary: 'Origin'
});
const json = (o, data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...cors(o) } });

function clean(body) {
  const msgs = Array.isArray(body?.messages) ? body.messages.slice(-MAX_TURNS) : [];
  const out = [];
  for (const m of msgs) {
    if (!m || (m.role !== 'user' && m.role !== 'assistant') || typeof m.content !== 'string') continue;
    const t = m.content.trim().slice(0, MAX_MSG);
    if (!t) continue;
    if (out.length && out[out.length - 1].role === m.role) out[out.length - 1].content += '\n\n' + t;
    else out.push({ role: m.role, content: t });
  }
  while (out.length && out[0].role !== 'user') out.shift();
  if (!out.length || out[out.length - 1].role !== 'user') return null;
  return { messages: out, ctx: typeof body.ctx === 'string' ? body.ctx.slice(0, MAX_CTX) : '' };
}

async function gemini(env, model, { messages, ctx }, search) {
  const body = {
    system_instruction: { parts: [{ text: SYSTEM + (ctx ? '\n\nDatos de su app (catálogo y notas):\n' + ctx : '') }] },
    contents: messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
    generationConfig: { maxOutputTokens: 8192 }
  };
  if (search) body.tools = [{ google_search: {} }];
  const r = await fetch(API + model + ':generateContent', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY }, body: JSON.stringify(body)
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(d?.error?.message || 'HTTP ' + r.status); e.status = r.status; throw e }
  const c = d.candidates?.[0];
  const text = (c?.content?.parts || []).filter(p => p.text && !p.thought).map(p => p.text).join('').trim();
  if (!text) { const e = new Error(c?.finishReason === 'SAFETY' ? 'blocked' : 'empty'); e.status = 0; throw e }
  const seen = new Set(), sources = [];
  for (const g of c.groundingMetadata?.groundingChunks || []) {
    const w = g.web; if (!w?.uri || seen.has(w.title || w.uri)) continue;
    seen.add(w.title || w.uri); sources.push({ url: w.uri, title: w.title || 'Fuente' });
  }
  return { text, sources: sources.slice(0, 6) };
}

async function ask(env, input) {
  const main = env.GEMINI_MODEL || 'gemini-2.5-flash';
  // Intentos de más a menos: con búsqueda en Google, sin búsqueda y con el modelo más ligero.
  const tries = [[main, true], [main, false], ['gemini-2.5-flash-lite', false]];
  let last;
  for (const [model, search] of tries) {
    try {
      const res = await gemini(env, model, input, search);
      if (!search) res.text += '\n\n(Esta vez no he podido buscar en internet: el cupo gratis de búsquedas está agotado o falló. Respondo con lo que sé.)';
      return res;
    } catch (e) {
      last = e;
      if (e.status === 400 || e.status === 401 || e.status === 403) break;
    }
  }
  throw last;
}

export default {
  async fetch(req, env) {
    const o = req.headers.get('Origin') || '';
    if (!(ORIGINS.includes(o) || (env.EXTRA_ORIGIN && o === env.EXTRA_ORIGIN))) return new Response('Forbidden', { status: 403 });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(o) });
    if (req.method !== 'POST') return json(o, { error: 'Método no permitido' }, 405);
    if (!env.GEMINI_API_KEY) return json(o, { error: 'Falta la clave GEMINI_API_KEY en el Worker.' }, 500);
    let body;
    try { body = await req.json() } catch { return json(o, { error: 'Petición no válida' }, 400) }
    const input = clean(body);
    if (!input) return json(o, { error: 'Petición no válida' }, 400);
    try { return json(o, await ask(env, input)) }
    catch (e) {
      if (e.status === 400 && /API key/i.test(e.message) || e.status === 401 || e.status === 403) return json(o, { error: 'La clave de Gemini no es válida. Revísala en Cloudflare.' }, 502);
      if (e.status === 429) return json(o, { error: 'Se ha agotado el cupo gratis por ahora. Prueba en un rato o mañana.' }, 429);
      if (e.message === 'blocked') return json(o, { error: 'Esa pregunta no la puedo contestar. Prueba a formularla de otra forma.' }, 200);
      return json(o, { error: 'El sumiller no ha podido responder (' + (e.status || 'sin respuesta') + '). Inténtalo de nuevo.' }, 502);
    }
  }
};
