// Sumiller de la app — servidor gratuito (Cloudflare Worker) con Gemini de Google (plan gratis).
// Las claves NO van en la web: se guardan como "Secret" del Worker (GEMINI_API_KEY y VAPID_JWK).
// También envía las notificaciones (ruta /push).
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

// Busca en la cuenta de Google qué modelos "flash" hay disponibles (por si cambian de nombre).
async function discover(env) {
  const r = await fetch(API.replace(/\/$/, '') + '?pageSize=200', { headers: { 'x-goog-api-key': env.GEMINI_API_KEY } });
  const d = await r.json().catch(() => ({}));
  const ok = (d.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent'))
    .map(m => m.name.replace(/^models\//, ''))
    .filter(n => /flash/.test(n) && !/image|tts|audio|live|embed|vision|thinking-exp/.test(n));
  const score = n => (/lite/.test(n) ? 0 : 100) + (/latest/.test(n) ? 50 : 0) + (/preview|exp/.test(n) ? -30 : 0) + (parseFloat((n.match(/(\d+(?:\.\d+)?)/) || [])[1]) || 0);
  return ok.sort((a, b) => score(b) - score(a));
}

async function ask(env, input) {
  let models = [env.GEMINI_MODEL || 'gemini-flash-latest', 'gemini-flash-lite-latest'];
  let last, discovered = false;
  for (let round = 0; round < 2; round++) {
    // Intentos: el modelo bueno con búsqueda en Google, el mismo sin búsqueda, y el ligero sin búsqueda.
    const tries = [[models[0], true], [models[0], false], [models[1] || models[0], false]];
    for (const [model, search] of tries) {
      try {
        const res = await gemini(env, model, input, search);
        if (!search) res.text += '\n\n(Esta vez no he podido buscar en internet: el cupo gratis de búsquedas está agotado o falló. Respondo con lo que sé.)';
        return res;
      } catch (e) {
        last = e;
        if (e.status === 404) break;
        if (e.status === 400 || e.status === 401 || e.status === 403) throw e;
      }
    }
    if (last?.status !== 404 || discovered) break;
    discovered = true;
    const found = await discover(env);
    if (!found.length) break;
    models = [found[0], found.find(n => /lite/.test(n)) || found[1] || found[0]];
  }
  throw last;
}

/* ===================== Notificaciones (Web Push) ===================== */
// Necesita el secret VAPID_JWK (la clave privada de notificaciones).
// Solo envía si quien llama ha iniciado sesión en la app: se comprueba leyendo Firestore con su sesión.
const FS = 'https://firestore.googleapis.com/v1/projects/vino-14247/databases/(default)/documents/';
const NAMES = { hernan: 'Hernán', baron: 'Baron' };
const enc = new TextEncoder();
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length } return o };
async function hmac(key, data) { const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return new Uint8Array(await crypto.subtle.sign('HMAC', k, data)) }

async function vapidHeader(env, endpoint) {
  const jwk = JSON.parse(env.VAPID_JWK);
  const key = await crypto.subtle.importKey('jwk', { ...jwk, ext: true }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const head = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'https://hernangarciaponti.github.io/vinos/' })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(head + '.' + body));
  const pub = b64u(cat(new Uint8Array([4]), unb64u(jwk.x), unb64u(jwk.y)));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${pub}`;
}

// Cifrado del mensaje (RFC 8291, aes128gcm)
async function encrypt(p256dh, authB64, text) {
  const ua = unb64u(p256dh), auth = unb64u(authB64);
  const as = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', as.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, as.privateKey, 256));
  const ikm = await hmac(await hmac(auth, shared), cat(enc.encode('WebPush: info\0'), ua, asPub, new Uint8Array([1])));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, cat(enc.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, cat(enc.encode('Content-Encoding: nonce\0'), new Uint8Array([1])))).slice(0, 12);
  const k = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, k, cat(enc.encode(text), new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]);
  return cat(salt, rs, new Uint8Array([asPub.length]), asPub, ct);
}

async function sendPush(env, sub, text) {
  const r = await fetch(sub.endpoint, {
    method: 'POST', body: await encrypt(sub.p256dh, sub.auth, text),
    headers: { Authorization: await vapidHeader(env, sub.endpoint), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: 'normal' }
  });
  return r.status;
}

// ---- Sugerencias de sitios (bares, restaurantes, tiendas) con Google Places ----
// Necesita el Secret PLACES_KEY (clave de "Places API (New)" de un proyecto de Google Cloud APARTE del de Gemini).
// Solo responde a Hernán y Baron: comprueba su sesión de Firebase leyendo Firestore con su token.
const OK_TOKENS = new Map();
async function signedIn(token) {
  const now = Date.now(), t = OK_TOKENS.get(token);
  if (t && t > now) return true;
  const r = await fetch(FS + 'sitios?pageSize=1', { headers: { Authorization: 'Bearer ' + token } });
  if (!r.ok) return false;
  if (OK_TOKENS.size > 50) OK_TOKENS.clear();
  OK_TOKENS.set(token, now + 10 * 60 * 1000);
  return true;
}
async function places(env, o, body) {
  if (!env.PLACES_KEY) return json(o, { error: 'nokey' }, 501);
  const token = typeof body?.token === 'string' ? body.token : '';
  const q = typeof body?.q === 'string' ? body.q.trim().slice(0, 80) : '';
  if (!token || q.length < 2) return json(o, { error: 'Petición no válida' }, 400);
  if (!(await signedIn(token))) return json(o, { error: 'Sin permiso' }, 403);
  const lat = Number(body.lat), lng = Number(body.lng), here = isFinite(lat) && isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  const req = { input: q, languageCode: 'es', regionCode: 'es', includeQueryPredictions: false };
  if (here) { req.locationBias = { circle: { center: { latitude: lat, longitude: lng }, radius: 8000 } }; req.origin = { latitude: lat, longitude: lng } }
  if (typeof body.session === 'string' && /^[\w-]{8,60}$/.test(body.session)) req.sessionToken = body.session;
  const r = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
    method: 'POST', headers: { 'content-type': 'application/json', 'X-Goog-Api-Key': env.PLACES_KEY }, body: JSON.stringify(req)
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) return json(o, { error: d?.error?.message || 'HTTP ' + r.status }, 502);
  const items = (d.suggestions || []).map(x => x.placePrediction).filter(Boolean).slice(0, 6).map(p => ({
    pid: p.placeId, name: p.structuredFormat?.mainText?.text || p.text?.text || '', dir: p.structuredFormat?.secondaryText?.text || '',
    m: typeof p.distanceMeters === 'number' ? p.distanceMeters : null
  })).filter(x => x.pid && x.name);
  return json(o, { src: 'google', items });
}

async function push(env, o, body) {
  if (!env.VAPID_JWK) return json(o, { error: 'Falta VAPID_JWK' }, 500);
  const token = typeof body?.token === 'string' ? body.token : '';
  const who = NAMES[body?.who] ? body.who : null;
  const wine = typeof body?.wine === 'string' ? body.wine.slice(0, 90) : '';
  const id = typeof body?.id === 'string' ? body.id.replace(/[^a-z0-9-]/g, '').slice(0, 90) : '';
  if (!token || !who || !wine || !['rate', 'photo', 'want', 'visit'].includes(body.kind)) return json(o, { error: 'Petición no válida' }, 400);
  const r = await fetch(FS + 'subs?pageSize=100', { headers: { Authorization: 'Bearer ' + token } });
  if (!r.ok) return json(o, { error: 'Sin permiso' }, 403);
  const docs = (await r.json()).documents || [];
  const s = typeof body.s === 'number' && body.s >= 0 && body.s <= 10 ? String(Math.round(body.s * 100) / 100).replace('.', ',') : '';
  const msg = body.kind === 'rate' ? { title: `${NAMES[who]} ha puntuado un vino`, body: `${wine}${s ? ' · ' + s : ''}` }
    : body.kind === 'want' ? { title: `${NAMES[who]} quiere probar un vino`, body: `${wine} · apuntado en Pendientes` }
    : body.kind === 'visit' ? { title: `${NAMES[who]} quiere visitar una bodega`, body: `${wine} · apuntada en Pendientes` }
    : { title: `${NAMES[who]} está tomando un vino`, body: `${wine} · ha subido una foto` };
  const url = body.kind === 'visit' ? './#pendientes' : './?w=' + id;
  const text = JSON.stringify({ ...msg, url, tag: (id || 'bodega') + '-' + body.kind });
  let sent = 0;
  for (const d of docs) {
    const f = d.fields || {}, sub = { who: f.who?.stringValue, endpoint: f.endpoint?.stringValue, p256dh: f.p256dh?.stringValue, auth: f.auth?.stringValue };
    if (!sub.endpoint || !sub.p256dh || !sub.auth || sub.who === who || !/^https:\/\//.test(sub.endpoint)) continue;
    try {
      const st = await sendPush(env, sub, text);
      if (st === 404 || st === 410) await fetch('https://firestore.googleapis.com/v1/' + d.name, { method: 'DELETE', headers: { Authorization: 'Bearer ' + token } });
      else if (st < 300) sent++;
    } catch { }
  }
  return json(o, { sent });
}

export default {
  async fetch(req, env) {
    const o = req.headers.get('Origin') || '';
    if (!(ORIGINS.includes(o) || (env.EXTRA_ORIGIN && o === env.EXTRA_ORIGIN))) return new Response('Forbidden', { status: 403 });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(o) });
    if (req.method !== 'POST') return json(o, { error: 'Método no permitido' }, 405);
    let body;
    try { body = await req.json() } catch { return json(o, { error: 'Petición no válida' }, 400) }
    if (new URL(req.url).pathname.endsWith('/push')) return push(env, o, body);
    if (new URL(req.url).pathname.endsWith('/places')) return places(env, o, body);
    if (!env.GEMINI_API_KEY) return json(o, { error: 'Falta la clave GEMINI_API_KEY en el Worker.' }, 500);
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
