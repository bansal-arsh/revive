// Revive <-> Firebase bridge.
// Loads Firebase Auth and Firestore, and exposes a small API on window.__revive that
// the page script (index.html) uses for accounts, the user's drawer and saved plans.
import { firebaseConfig } from "./firebase-config.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, sendPasswordResetEmail, deleteUser, EmailAuthProvider, reauthenticateWithCredential,
  connectAuthEmulator,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, deleteDoc, serverTimestamp, collection, query, where,
  getDocs, writeBatch, connectFirestoreEmulator,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const params = new URLSearchParams(location.search);
const useEmulators = params.has("emulators");
const configured = useEmulators || !String(firebaseConfig.apiKey || "").startsWith("PASTE");

const api = { configured, user: null, emulators: useEmulators };
window.__revive = api;

// Errors the page understands: {code, message}.
const fail = (code, message) => { const e = new Error(message || code); e.code = code; return e; };

if (!configured) {
  console.info("[Revive] Firebase is not configured yet (see SETUP.md). Accounts are off.");
  window.__reviveReady(api);
} else {
  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getFirestore(app);
  if (useEmulators) {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    connectFirestoreEmulator(db, "127.0.0.1", 8080);
  }

  const uid = () => (auth.currentUser ? auth.currentUser.uid : null);
  const clean = (x) => JSON.parse(JSON.stringify(x)); // Firestore rejects undefined values

  // ---------- accounts ----------
  api.signUp = async (email, password) => {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await setDoc(doc(db, "users", cred.user.uid), { createdAt: serverTimestamp(), lang: document.documentElement.lang || "es-CL" });
    return cred.user;
  };
  api.logIn = (email, password) => signInWithEmailAndPassword(auth, email, password);
  api.logOut = () => signOut(auth);
  api.resetPassword = (email) => sendPasswordResetEmail(auth, email);
  api.deleteAccount = async (password) => {
    const u = auth.currentUser;
    if (!u) throw fail("auth/no-current-user");
    await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, password));
    const mine = await getDocs(query(collection(db, "plans"), where("ownerUid", "==", u.uid)));
    const batch = writeBatch(db);
    mine.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, "users", u.uid, "private", "drawer"));
    batch.delete(doc(db, "users", u.uid));
    await batch.commit();
    await deleteUser(u);
  };

  // ---------- the signed-in user's drawer ----------
  let saveTimer = null, pending = null;
  api.saveDrawer = (data) => {
    if (!uid()) return;
    pending = data;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      const body = pending; pending = null;
      try { await setDoc(doc(db, "users", uid(), "private", "drawer"), { ...clean(body), updatedAt: serverTimestamp() }); }
      catch (e) { console.warn("[Revive] could not save drawer", e); window.__reviveApp?.onSyncError?.(e); }
    }, 700);
  };
  const loadDrawer = async (id) => {
    try { const s = await getDoc(doc(db, "users", id, "private", "drawer")); return s.exists() ? s.data() : null; }
    catch (e) { console.warn("[Revive] could not load drawer", e); return null; }
  };

  // ---------- saved plans (same shape the page used with Claude's db) ----------
  api.db = {
    doc(path) {
      const [col, id] = String(path).split("/");
      if (col !== "plans" || !id) throw new TypeError("Only plans/<id> is supported");
      const ref = doc(db, "plans", id);
      return {
        async get() { const s = await getDoc(ref); return { exists: s.exists(), data: () => s.data() }; },
        async set(data) {
          if (!uid()) throw fail("invalid_argument", "Sign in to save plans to your account");
          await setDoc(ref, { ...clean(data), ownerUid: uid(), updatedAt: serverTimestamp() });
        },
        async delete() { if (!uid()) throw fail("invalid_argument"); await deleteDoc(ref); },
      };
    },
  };

  // The AI camera no longer goes through Firebase: it calls the Revive API (see revive-api.js).

  // ---------- auth state ----------
  onAuthStateChanged(auth, async (u) => {
    api.user = u ? { uid: u.uid, email: u.email } : null;
    const drawer = u ? await loadDrawer(u.uid) : null;
    window.__reviveReady(api);
    window.__reviveApp?.onAuth?.(api.user, drawer);
  });
}
