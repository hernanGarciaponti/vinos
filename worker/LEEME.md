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

## Sugerencias de sitios con Google Maps (opcional)
Sin hacer nada, al escribir un sitio salen sugerencias de **OpenStreetMap** (gratis, sin clave), ordenadas por cercanía.
Si quieres las de **Google Maps** (más completas):
1. Entra en console.cloud.google.com y crea un **proyecto NUEVO**, distinto del de la clave de Gemini (si activas facturación en el de Gemini, Gemini pasa a ser de pago).
2. En ese proyecto nuevo activa **Places API (New)**. Google pide una tarjeta para Maps aunque el uso normal entra en su cupo gratis mensual (unas 10.000 búsquedas al mes; vosotros haréis muchas menos).
3. Para que nunca cobre: en *APIs y servicios → Places API (New) → Cuotas*, pon **SearchNearbyRequest per day** en **30** (los restaurantes con nota tienen 1.000 búsquedas gratis al mes) y **AutocompletePlacesRequest per day** en **200**. En *Facturación → Presupuestos* crea un aviso de 1 €.
4. *Credenciales → Crear credenciales → Clave de API*. En *Restricciones de API* deja solo **Places API (New)**.
5. En el Worker: pega otra vez el código entero de **worker/sumiller.js** (*Edit code* → *Deploy*) y añade un Secret con nombre `PLACES_KEY` y la clave como valor.

En cuanto el Worker tenga la clave, la app usa Google sola; si falla o no hay clave, vuelve a OpenStreetMap.

## Escáner de etiquetas y cartas, y respuestas más rápidas
Desde la versión 36 el mismo Worker también lee fotos de etiquetas y de cartas de vinos (ruta `/label`, con la misma clave gratis de Gemini), contesta solo a preguntas de vino y escribe la respuesta a trozos para que se vea antes. No hay que crear nada nuevo: basta con pegar el código nuevo de `sumiller.js` en Cloudflare (Edit code → pegar → Deploy). Si no se actualiza, la app sigue funcionando, pero el escáner avisará de que falta actualizar el sumiller.

## Escáner mejorado (versión 61)
El Worker ahora le pasa a Google la lista de vinos de la app (la lee sola de la web), así que Google devuelve el vino exacto de la lista. Además usa primero el modelo bueno (lee mejor etiquetas torcidas o borrosas). Para tenerlo: *Edit code* → borrar todo → pegar el contenido entero de **worker/sumiller.js** → *Deploy*. Los Secrets no se tocan.

## Escáner más rápido (versión 64)
Vuelve a leer primero con el modelo ligero de Google (contesta en pocos segundos) y ya no manda la lista entera de vinos con la foto: después de leer, si duda, le pregunta solo entre los pocos vinos que se parecen (sin foto, tarda 1-2 s). Si algo falla, el escáner enseña un «Detalle» con el paso que ha fallado. Para tenerlo: *Edit code* → borrar todo → pegar **worker/sumiller.js** → *Deploy*.

## Escáner con lector en el móvil (versión 66)
La app lee la etiqueta en el propio móvil (carpeta `vendor/ocr`, Tesseract, licencia Apache 2.0) a la vez que pregunta a Google. En el Worker, si un modelo no contesta en unos segundos se pregunta también a los siguientes y vale el primero que lea algo. Para tenerlo: *Edit code* → borrar todo → pegar **worker/sumiller.js** → *Deploy*.

## Aviso del resumen de copas (versión 103)
El último día de cada mes a las 12:00 (hora de España) el Worker manda solo un aviso con el resumen. Para tenerlo:
1. *Edit code* → borrar todo → pegar **worker/sumiller.js** → *Deploy*. Los Secrets no se tocan.
2. *Storage & databases → KV → Create*: nombre `avisos`.
3. En el Worker, *Bindings → Add → KV namespace*: nombre de la variable `AVISOS` y el almacén `avisos`.
4. En el Worker, *Settings → Trigger events → Add → Cron Triggers*: `0 10,11 28-31 * *`.
5. Abre la app con la campana encendida → *Lo más bebido* → abajo, *Probar*.
