# Notas de vino

App para el móvil (iPhone y Android) donde Hernán y Baron puntúan vinos de Rioja, Ribera del Duero y blancos de España, apuntan el precio por copa y por botella y suben fotos de cuando los toman. Todo se guarda en Firebase (Firestore) y aparece al momento en el móvil del otro. Las fotos se reducen en el móvil y se guardan dentro de Firestore, así que no hace falta el plan de pago de Firebase Storage.

## Cómo está hecha

- Web instalable (PWA): `index.html`, `app.js`, `manifest.webmanifest` y `sw.js`. Se abre a pantalla completa desde su icono y funciona sin conexión.
- El código se cambia en `src/`: un archivo por apartado (`13-precios.js`, `24-copas.js`…), `estilos.css` y `pagina.html`. `python3 tools/montar.py 120` los junta en `app.js` e `index.html` y pone la versión en los tres sitios. `app.js` e `index.html` no se tocan a mano.
- Antes de montar se revisa el catálogo (`tools/revisar.py`): vinos repetidos, datos incompletos, precios al revés (un crianza más caro que su reserva) y vinos quitados sin decir con cuál se juntan. Con errores no se monta la versión. Las parejas que se parecen pero son distintas se apuntan en `tools/distintos.txt`.
- `wines.json`: el catálogo de vinos. Se genera desde `catalogo.txt` con `npm run build:catalogo`. Las líneas tienen el formato `Región|Color|Bodega|Vino`.
- `config.js`: la configuración web del proyecto de Firebase.
- `firestore.rules`: las reglas que hay que pegar en Firestore (Consola de Firebase → Firestore → Reglas).
- `vendor/firebase.js`: el SDK de Firebase empaquetado. Se regenera con `npm install && npm run build:firebase`.

Después de cambiar algo, vuelve a montar con el número de versión siguiente para que los móviles descarguen la nueva.
