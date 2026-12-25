/* ---------- acceso con correo ---------- */
// Huellas (SHA-256) de los dos correos permitidos: así los correos no aparecen escritos en la web.
const USERS = {
  '45776b0a07916b6c8cd16de439459cc774b1e9a4cbf944448aabae44e3b16ec1': 'hernan',
  '8c61af2e0f474bd5796591074876eaa742bb9af25cb0e967fa0c1bc99512771d': 'baron'
};
const whoOf = async email => USERS[await sha(String(email || '').trim().toLowerCase())] || null;
const showAuth = v => {
  $('#auth').hidden = !v;
  if (v) { $('#authlogin').hidden = v !== 'login'; $('#authverify').hidden = v !== 'verify' }
  document.documentElement.classList.toggle('locked', !!v);
};
async function onUser(u) {
  if (creating) return;
  if (!u) { showAuth('login'); return }
  const who = await whoOf(u.email);
  if (!who) { await api.signOut(auth); showAuth('login'); aerr('Este correo no tiene acceso a la app.'); return }
  if (!u.emailVerified) { showAuth('verify'); return }
  showAuth(false); setMe(who); listen(); pushState(true); openFromLink();
}
const aerr = (t, ok) => { const e = $('#aerr'); e.textContent = t || ''; e.classList.toggle('ok', !!ok) };
const authMsg = e => ({
  'auth/invalid-credential': 'Correo o contraseña incorrectos.', 'auth/wrong-password': 'Correo o contraseña incorrectos.',
  'auth/user-not-found': 'Aún no tienes contraseña: pulsa «Recibir correo».', 'auth/invalid-email': 'Ese correo no es válido.',
  'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos.', 'auth/network-request-failed': 'Sin conexión a internet.',
  'auth/operation-not-allowed': 'Falta activar «Correo/contraseña» en Firebase (Authentication).',
  'auth/configuration-not-found': 'Falta activar Authentication en la consola de Firebase.'
}[e?.code] || 'No se pudo completar. Inténtalo otra vez.');
$('#authf').addEventListener('submit', async e => {
  e.preventDefault(); if (!auth) return;
  const em = $('#ae').value.trim().toLowerCase(), pw = $('#ap').value;
  if (!(await whoOf(em))) { aerr('Este correo no tiene acceso a la app.'); return }
  if (!pw) { aerr('Escribe tu contraseña o pulsa «Recibir correo».'); return }
  $('#ago').disabled = true; aerr('');
  try { await api.signInWithEmailAndPassword(auth, em, pw) } catch (err) { console.error(err); aerr(authMsg(err)) }
  $('#ago').disabled = false;
});
async function resetMail(em) {
  const url = location.origin + location.pathname;
  try { await api.sendPasswordResetEmail(auth, em, { url }) }
  catch (e) { if (/continue-uri|unauthorized/.test(e?.code || '')) await api.sendPasswordResetEmail(auth, em); else throw e }
}
$('#areset').addEventListener('click', async () => {
  if (!auth) return;
  const em = $('#ae').value.trim().toLowerCase();
  if (!em) { aerr('Escribe primero tu correo arriba.'); $('#ae').focus(); return }
  if (!(await whoOf(em))) { aerr('Este correo no tiene acceso a la app.'); return }
  const b = $('#areset'); b.disabled = true; aerr('Enviando…', true);
  try {
    creating = true;
    try {
      // Primera vez: se crea la cuenta con una clave al azar y se envía el correo para poner la tuya
      const rnd = [...crypto.getRandomValues(new Uint8Array(24))].map(x => x.toString(16).padStart(2, '0')).join('') + 'Aa1!';
      await api.createUserWithEmailAndPassword(auth, em, rnd);
      await api.signOut(auth);
    } catch (e) { if (e?.code !== 'auth/email-already-in-use') throw e }
    await resetMail(em);
    aerr(`Te hemos enviado un correo a ${em}. Ábrelo, elige tu contraseña y vuelve aquí para entrar. Si no llega, mira en spam.`, true);
  } catch (e) { console.error(e); aerr(authMsg(e)) }
  finally { creating = false; b.disabled = false }
});
$('#vdone').addEventListener('click', async () => {
  const u = auth?.currentUser; if (!u) return;
  try { await api.reload(u); await u.getIdToken(true) } catch (e) { }
  if (auth.currentUser?.emailVerified) onUser(auth.currentUser);
  else $('#verr').textContent = 'Todavía no aparece confirmado. Abre el enlace del correo y vuelve a pulsar.';
});
$('#vsend').addEventListener('click', async () => {
  try { await api.sendEmailVerification(auth.currentUser); $('#verr').textContent = 'Correo reenviado.' } catch (e) { $('#verr').textContent = authMsg(e) }
});
$('#vout').addEventListener('click', () => api.signOut(auth));

