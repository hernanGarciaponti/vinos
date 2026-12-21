// Configuración del proyecto de Firebase (no es secreta: Firebase la publica en cada web).
// Consola de Firebase → Configuración del proyecto → Tus apps → App web.
export const firebaseConfig = {
  apiKey: "AIzaSyC8v_lHNQUcmQy2Eq9KZ-990HC2bbrrwnY",
  authDomain: "vino-14247.firebaseapp.com",
  projectId: "vino-14247",
  storageBucket: "vino-14247.firebasestorage.app",
  messagingSenderId: "393060979943",
  appId: "1:393060979943:web:98bf0d8598407786cfbe42"
};

// Dirección del sumiller (Cloudflare Worker con Gemini gratis, ver worker/LEEME.md). Pega aquí la que te da Cloudflare,
// por ejemplo "https://sumiller.tunombre.workers.dev". Vacío = sumiller desconectado.
export const chatUrl = "https://polished-frog-3e84.hernangarcyy.workers.dev";

// Clave pública de los avisos (no es secreta). La privada va solo en Cloudflare (VAPID_JWK).
export const vapidKey = "BCGSmBV49n2-KCbY-PbvzMb6bzIu7mtlBLYpLm69HXTrVeCD2SXHmVps3UuUtoep0V326bCItAp_hFrcs07P1Bk";
