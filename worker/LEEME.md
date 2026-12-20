# Sumiller: cómo conectarlo (una sola vez, ~10 minutos)

El chat necesita un pequeño servidor que guarde tu clave de Claude, para que no quede a la vista en la web.

1. **Clave de Claude**: entra en console.anthropic.com, crea una cuenta, añade saldo (Billing; con 5 € hay para muchas preguntas) y en *API Keys* pulsa *Create Key*. Cópiala.
2. **Cloudflare (gratis)**: entra en dash.cloudflare.com y crea una cuenta. Ve a *Workers & Pages → Create → Create Worker*. Ponle de nombre `sumiller` y pulsa *Deploy*.
3. Pulsa *Edit code*, borra todo lo que hay y pega el contenido entero de **worker/sumiller.js**. Pulsa *Deploy*.
4. En el Worker ve a *Settings → Variables and Secrets → Add*: tipo **Secret**, nombre `ANTHROPIC_API_KEY`, valor = tu clave. Guarda.
5. Copia la dirección del Worker (algo como `https://sumiller.tunombre.workers.dev`).
6. En GitHub abre **config.js**, pulsa el lápiz y pega esa dirección entre las comillas de `chatUrl = ""`. *Commit changes*.

Listo: el botón redondo de abajo a la derecha ya responde. Solo acepta preguntas que vengan de hernangarciaponti.github.io.
