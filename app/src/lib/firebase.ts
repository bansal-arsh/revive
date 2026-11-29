// Revive <-> Firebase bridge. Port of the website's public/firebase-app.js, with
// the same accounts, the signed-in user's drawer and saved plans.
import AsyncStorage from '@react-native-async-storage/async-storage';
// '@firebase/auth' resolves to Firebase's React Native build, which keeps the
// sign-in on the phone between launches.
import * as FirebaseAuth from '@firebase/auth';
import { initializeApp } from 'firebase/app';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

// Same values as public/firebase-config.js. Replace them with the config from
// Firebase console -> Project settings -> Your apps (see SETUP.md). They are not secrets.
export const firebaseConfig = {
  apiKey: 'PASTE_YOUR_API_KEY',
  authDomain: 'PASTE_YOUR_PROJECT_ID.firebaseapp.com',
  projectId: 'demo-revive',
  storageBucket: 'PASTE_YOUR_PROJECT_ID.appspot.com',
  messagingSenderId: 'PASTE_YOUR_SENDER_ID',
  appId: 'PASTE_YOUR_APP_ID',
};

export const configured = !String(firebaseConfig.apiKey || '').startsWith('PASTE');

export type User = { uid: string; email: string | null };
export type DrawerData = Record<string, unknown>;
type AuthListener = (user: User | null, cloud: DrawerData | null) => void;
type SyncErrorListener = () => void;

// Errors the screens understand: {code, message}.
const fail = (code: string, message?: string) => Object.assign(new Error(message || code), { code });

export type PlansDb = {
  doc(path: string): {
    get(): Promise<{ exists: boolean; data: () => Record<string, unknown> | undefined }>;
    set(data: Record<string, unknown>): Promise<void>;
    delete(): Promise<void>;
  };
};

export const revive = {
  configured,
  user: null as User | null,
  db: null as PlansDb | null,
  signUp: async (_email: string, _password: string) => {},
  logIn: async (_email: string, _password: string) => {},
  logOut: async () => {},
  resetPassword: async (_email: string) => {},
  deleteAccount: async (_password: string) => {},
  saveDrawer: (_data: DrawerData) => {},
  onAuth: null as AuthListener | null,
  onSyncError: null as SyncErrorListener | null,
};

if (configured) {
  const app = initializeApp(firebaseConfig);
  const getRNPersistence = (FirebaseAuth as unknown as { getReactNativePersistence: (s: typeof AsyncStorage) => FirebaseAuth.Persistence })
    .getReactNativePersistence;
  const auth = FirebaseAuth.initializeAuth(app, { persistence: getRNPersistence(AsyncStorage) });
  const db = getFirestore(app);

  const uid = () => (auth.currentUser ? auth.currentUser.uid : null);
  const clean = <T,>(x: T): T => JSON.parse(JSON.stringify(x)); // Firestore rejects undefined values

  // ---------- accounts ----------
  revive.signUp = async (email, password) => {
    const cred = await FirebaseAuth.createUserWithEmailAndPassword(auth, email, password);
    await setDoc(doc(db, 'users', cred.user.uid), { createdAt: serverTimestamp(), lang: 'es-CL' });
  };
  revive.logIn = async (email, password) => {
    await FirebaseAuth.signInWithEmailAndPassword(auth, email, password);
  };
  revive.logOut = () => FirebaseAuth.signOut(auth);
  revive.resetPassword = (email) => FirebaseAuth.sendPasswordResetEmail(auth, email);
  revive.deleteAccount = async (password) => {
    const u = auth.currentUser;
    if (!u) throw fail('auth/no-current-user');
    await FirebaseAuth.reauthenticateWithCredential(u, FirebaseAuth.EmailAuthProvider.credential(u.email || '', password));
    const mine = await getDocs(query(collection(db, 'plans'), where('ownerUid', '==', u.uid)));
    const batch = writeBatch(db);
    mine.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'users', u.uid, 'private', 'drawer'));
    batch.delete(doc(db, 'users', u.uid));
    await batch.commit();
    await FirebaseAuth.deleteUser(u);
  };

  // ---------- the signed-in user's drawer ----------
  let saveTimer: ReturnType<typeof setTimeout> | null = null;
  let pending: DrawerData | null = null;
  revive.saveDrawer = (data) => {
    if (!uid()) return;
    pending = data;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      const body = pending;
      pending = null;
      try {
        await setDoc(doc(db, 'users', uid()!, 'private', 'drawer'), { ...clean(body), updatedAt: serverTimestamp() });
      } catch (e) {
        console.warn('[Revive] could not save drawer', e);
        revive.onSyncError?.();
      }
    }, 700);
  };
  const loadDrawer = async (id: string) => {
    try {
      const s = await getDoc(doc(db, 'users', id, 'private', 'drawer'));
      return s.exists() ? (s.data() as DrawerData) : null;
    } catch (e) {
      console.warn('[Revive] could not load drawer', e);
      return null;
    }
  };

  // ---------- saved plans ----------
  revive.db = {
    doc(path) {
      const [col, id] = String(path).split('/');
      if (col !== 'plans' || !id) throw new TypeError('Only plans/<id> is supported');
      const ref = doc(db, 'plans', id);
      return {
        async get() {
          const s = await getDoc(ref);
          return { exists: s.exists(), data: () => s.data() };
        },
        async set(data) {
          if (!uid()) throw fail('invalid_argument', 'Sign in to save plans to your account');
          await setDoc(ref, { ...clean(data), ownerUid: uid(), updatedAt: serverTimestamp() });
        },
        async delete() {
          if (!uid()) throw fail('invalid_argument');
          await deleteDoc(ref);
        },
      };
    },
  };

  // ---------- auth state ----------
  FirebaseAuth.onAuthStateChanged(auth, async (u) => {
    revive.user = u ? { uid: u.uid, email: u.email } : null;
    const drawer = u ? await loadDrawer(u.uid) : null;
    revive.onAuth?.(revive.user, drawer);
  });
}
