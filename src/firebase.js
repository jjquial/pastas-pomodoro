import { initializeApp } from 'firebase/app';
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect,
  getRedirectResult, onAuthStateChanged, signOut
} from 'firebase/auth';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  collection, doc, query, where, orderBy, limit, getDocs, setDoc, addDoc,
  deleteDoc, onSnapshot, writeBatch
} from 'firebase/firestore';

// No es secreto: identifica el proyecto. La seguridad está en firestore.rules.
const HOSTED = /\.(web\.app|firebaseapp\.com)$/.test(location.hostname);
const MOBILE = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) ||
  window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const firebaseConfig = {
  apiKey: 'AIzaSyClCCZZFVF8XX4Cu3INGRTvLz4ikLVzqcI',
  // En celular el login corre en el mismo dominio de la app (Safari bloquea el
  // inicio de sesión por redirección cuando ocurre en otro dominio). En PC se usa
  // ventana emergente, que funciona con el dominio de Firebase.
  authDomain: HOSTED && MOBILE ? location.hostname : 'pastas-pomodoro.firebaseapp.com',
  projectId: 'pastas-pomodoro',
  storageBucket: 'pastas-pomodoro.firebasestorage.app',
  messagingSenderId: '625855905465',
  appId: '1:625855905465:web:40167a8f2b809faf59a568'
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
const fs = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
});

// ---------- login ----------
function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}
function isMobile() {
  return /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
}

export async function signInGoogle() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  // Ventanas emergentes fallan en la app instalada de iPhone: ahí se usa redirección.
  if (isStandalone() || isMobile()) return signInWithRedirect(auth, provider);
  try {
    return await signInWithPopup(auth, provider);
  } catch (e) {
    if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) {
      return signInWithRedirect(auth, provider);
    }
    throw e;
  }
}

export function finishRedirect() { return getRedirectResult(auth); }
export function watchAuth(cb) { return onAuthStateChanged(auth, cb); }
export function logOut() { return signOut(auth); }

// ---------- datos ----------
// Adaptador con la misma forma que usaba el artefacto (db.collection(...).orderBy(...).onSnapshot(...)),
// pero guardando todo bajo users/{uid}/... para que cada usuario solo vea lo suyo.
function wrapSnap(snap) {
  return {
    docs: snap.docs.map((d) => ({ id: d.id, data: () => d.data() })),
    size: snap.size
  };
}

class Query {
  constructor(base, parts) { this.base = base; this.parts = parts || []; }
  _with(p) { return new Query(this.base, this.parts.concat([p])); }
  where(f, op, v) { return this._with(where(f, op, v)); }
  orderBy(f, dir) { return this._with(orderBy(f, dir || 'asc')); }
  limit(n) { return this._with(limit(n)); }
  _q() { return this.parts.length ? query(this.base, ...this.parts) : this.base; }
  async get() { return wrapSnap(await getDocs(this._q())); }
  onSnapshot(next, err) { return onSnapshot(this._q(), (s) => next(wrapSnap(s)), err); }
}

class Collection extends Query {
  async add(data) { const r = await addDoc(this.base, data); return { id: r.id }; }
}

class Doc {
  constructor(ref) { this.ref = ref; }
  set(data) { return setDoc(this.ref, data); }
  delete() { return deleteDoc(this.ref); }
  onSnapshot(next, err) {
    return onSnapshot(this.ref, (s) => next({ exists: s.exists(), data: () => s.data() }), err);
  }
}

export function userDb(uid) {
  const root = ['users', uid];
  return {
    collection: (name) => new Collection(collection(fs, ...root, name)),
    doc: (path) => new Doc(doc(fs, ...root, ...path.split('/')))
  };
}

// Importa el historial exportado del artefacto, conservando los ids (repetirlo no duplica).
export async function importHistory(uid, data, onProgress) {
  const items = [];
  const push = (col, arr) => (arr || []).forEach((x) => {
    if (!x || !x.id) return;
    const { id, ...rest } = x;
    items.push([col, String(id), rest]);
  });
  push('sections', data.sections);
  push('tasks', data.tasks);
  push('sessions', data.sessions);
  if (data.settings) items.push(['meta', 'settings', data.settings]);
  for (let i = 0; i < items.length; i += 400) {
    const batch = writeBatch(fs);
    items.slice(i, i + 400).forEach(([col, id, rest]) => batch.set(doc(fs, 'users', uid, col, id), rest));
    await batch.commit();
    if (onProgress) onProgress(Math.min(i + 400, items.length), items.length);
  }
  return {
    s: (data.sessions || []).length, t: (data.tasks || []).length, c: (data.sections || []).length
  };
}
