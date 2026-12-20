// Punto de entrada para empaquetar solo lo que usa la app de Firebase.
// Regenerar con: npm run build:firebase
export { initializeApp } from 'firebase/app';
export {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  collection, doc, setDoc, deleteDoc, onSnapshot
} from 'firebase/firestore';
