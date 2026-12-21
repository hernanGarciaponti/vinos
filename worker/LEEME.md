# Sumiller gratis: cómo conectarlo (una sola vez, ~10 minutos)

Funciona con Gemini de Google en su plan gratuito (con límites diarios) y un servidor gratis de Cloudflare que guarda la clave.

1. **Clave de Gemini (gratis)**: entra en aistudio.google.com con tu cuenta de Google → *Get API key* → *Create API key*. No pongas tarjeta ni actives facturación: así nunca te cobran nada. Copia la clave.
2. **Cloudflare (gratis)**: entra en dash.cloudflare.com y crea una cuenta. *Workers & Pages → Create → Create Worker*, nombre `sumiller`, *Deploy*.
3. Pulsa *Edit code*, borra todo y pega el contenido entero de **worker/sumiller.js**. *Deploy*.
4. En el Worker: *Settings → Variables and Secrets → Add* → tipo **Secret**, nombre `GEMINI_API_KEY`, valor = tu clave. Guarda.
5. Copia la dirección del Worker (tipo `https://sumiller.tunombre.workers.dev`).
6. En GitHub abre **config.js**, lápiz, pega la dirección entre las comillas de `chatUrl = ""` y *Commit changes*.

Si se acaba el cupo de búsquedas en Google, el sumiller sigue respondiendo sin buscar y lo avisa. Si se acaba todo el cupo, dice que lo intentes más tarde.

## Avisos (notificaciones)
En el mismo Worker añade otro Secret: nombre `VAPID_JWK`, valor = el contenido de la clave privada de avisos (archivo aparte, no está en GitHub).
