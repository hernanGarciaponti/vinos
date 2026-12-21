// Punto de entrada para empaquetar solo lo que usa la app de Firebase.
// Regenerar con: npm run build:firebase
export { initializeApp } from 'firebase/app';
export {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  collection, doc, setDoc, deleteDoc, onSnapshot, query, where
} from 'firebase/firestore';
export {
  initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, onAuthStateChanged,
  signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail,
  sendEmailVerification, signOut, reload
} from 'firebase/auth';
