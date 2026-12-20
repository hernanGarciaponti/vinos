// Sumiller de la app: servidor pequeño (Cloudflare Worker) que guarda la clave de Claude
// y responde a las preguntas del chat. La clave NUNCA va en la web: se guarda como
// "secret" del Worker con el nombre ANTHROPIC_API_KEY.
//
// Se empaqueta en un solo archivo con:  npm run build:worker  ->  worker/sumiller.js
import Anthropic from '@anthropic-ai/sdk';

const ORIGINS = ['https://hernangarciaponti.github.io'];
const MAX_TURNS = 12, MAX_MSG = 4000, MAX_CTX = 140000;

const SYSTEM = `Eres el sumiller personal de Hernán y Baron, dos amigos que catan y puntúan vinos españoles (Rioja, Ribera del Duero y blancos) en su app privada. Hablas en español de España, cercano y con criterio, como un buen sumiller de restaurante: directo, sin rodeos ni relleno.

Qué te piden:
- Comparar dos vinos y decir cuál es mejor y para qué.
- Recomendar vino para un plato o una ocasión (pescado, carne, arroz, aperitivo...).
- Saber qué opina la gente y la crítica de un vino: para eso BUSCA EN INTERNET (reseñas, puntuaciones de Peñín, Parker, Vivino, Decanter, tiendas) y resume el consenso. Di de dónde sale cada dato.

Cómo responder:
- Breve y útil para leer en el móvil: un veredicto claro primero y luego 2-5 puntos cortos. Nada de tablas largas.
- Usa sus notas (del 0 al 10) cuando existan: "a Hernán le gustó un 8,5". Si recomiendas, prioriza vinos de su catálogo y di si ya los han probado.
- Si un dato de internet no es seguro, dilo. No inventes puntuaciones ni precios.
- Formato: texto con **negritas** para nombres de vinos y guiones para listas. Nada más de markdown.`;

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
  const ctx = typeof body.ctx === 'string' ? body.ctx.slice(0, MAX_CTX) : '';
  return { messages: out, ctx };
}

async function ask(env, { messages, ctx }) {
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  const system = [{ type: 'text', text: SYSTEM }];
  if (ctx) system.push({ type: 'text', text: 'Datos de su app (catálogo y notas):\n' + ctx, cache_control: { type: 'ephemeral' } });
  const tools = [{ type: 'web_search_20260318', name: 'web_search', max_uses: 4, user_location: { type: 'approximate', country: 'ES', timezone: 'Europe/Madrid' } }];
  const convo = messages.slice();
  let container, res;
  for (let i = 0; i < 4; i++) {
    res = await client.beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 16000,
      thinking: { type: 'adaptive' },
      output_config: { effort: 'low' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system, tools, messages: convo,
      ...(container ? { container } : {})
    });
    if (res.container?.id) container = res.container.id;
    if (res.stop_reason !== 'pause_turn') break;
    convo.push({ role: 'assistant', content: res.content });
  }
  if (res.stop_reason === 'refusal') return { text: 'Esa pregunta no la puedo contestar. Prueba a formularla de otra forma.', sources: [] };
  let text = '';
  const sources = new Map();
  for (const b of res.content) {
    if (b.type !== 'text') continue;
    text += b.text;
    for (const c of b.citations || []) if (c.url && !sources.has(c.url)) sources.set(c.url, c.title || new URL(c.url).hostname);
  }
  if (res.stop_reason === 'pause_turn' && !text) text = 'La búsqueda está tardando demasiado. Vuelve a preguntar en un momento.';
  return { text: text.trim(), sources: [...sources].slice(0, 6).map(([url, title]) => ({ url, title })) };
}

export default {
  async fetch(req, env) {
    const o = req.headers.get('Origin') || '';
    const allowed = ORIGINS.includes(o) || (env.EXTRA_ORIGIN && o === env.EXTRA_ORIGIN);
    if (!allowed) return new Response('Forbidden', { status: 403 });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(o) });
    if (req.method !== 'POST') return json(o, { error: 'Método no permitido' }, 405);
    if (!env.ANTHROPIC_API_KEY) return json(o, { error: 'Falta la clave ANTHROPIC_API_KEY en el Worker.' }, 500);
    let body;
    try { body = await req.json() } catch { return json(o, { error: 'Petición no válida' }, 400) }
    const input = clean(body);
    if (!input) return json(o, { error: 'Petición no válida' }, 400);
    try {
      return json(o, await ask(env, input));
    } catch (e) {
      if (e instanceof Anthropic.AuthenticationError) return json(o, { error: 'La clave de Claude no es válida. Revísala en Cloudflare.' }, 502);
      if (e instanceof Anthropic.RateLimitError) return json(o, { error: 'Demasiadas preguntas seguidas. Espera un minuto.' }, 429);
      if (e instanceof Anthropic.APIConnectionError) return json(o, { error: 'No se pudo conectar con Claude. Inténtalo de nuevo.' }, 502);
      if (e instanceof Anthropic.APIError) return json(o, { error: 'Claude respondió con un error (' + e.status + '). ' + (e.status === 400 && /credit/i.test(e.message) ? 'Revisa que haya saldo en la cuenta.' : '') }, 502);
      return json(o, { error: 'Error inesperado en el sumiller.' }, 500);
    }
  }
};
