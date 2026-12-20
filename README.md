# Notas de vino

App para el móvil (iPhone y Android) donde Hernán y Baron puntúan vinos de Rioja, Ribera del Duero y blancos de España, apuntan el precio por copa y por botella y suben fotos de cuando los toman. Todo se guarda en Firebase (Firestore) y aparece al momento en el móvil del otro. Las fotos se reducen en el móvil y se guardan dentro de Firestore, así que no hace falta el plan de pago de Firebase Storage.

## Cómo está hecha

- Web instalable (PWA): `index.html`, `app.js`, `manifest.webmanifest` y `sw.js`. Se abre a pantalla completa desde su icono y funciona sin conexión.
- `wines.json`: el catálogo de vinos. Se genera desde `catalogo.txt` con `npm run build:catalogo`. Las líneas tienen el formato `Región|Color|Bodega|Vino`.
- `config.js`: la configuración web del proyecto de Firebase.
- `firestore.rules`: las reglas que hay que pegar en Firestore (Consola de Firebase → Firestore → Reglas).
- `vendor/firebase.js`: el SDK de Firebase empaquetado. Se regenera con `npm install && npm run build:firebase`.

Después de cambiar archivos, sube `V` en `sw.js` para que los móviles descarguen la versión nueva.
