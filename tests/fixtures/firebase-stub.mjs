// Stand-ins for the three Firebase modules, so the browser tests can sign in,
// post and file reports without touching the real project. Like the real SDK,
// a session is saved per app name: that is what the "sign in once" test is for.
export const stub = {
  app: `
    const apps = new Map();
    window.__fb = window.__fb || { apps: [], popups: 0, redirects: 0, writes: [] };
    export function initializeApp(config, name = "[DEFAULT]") {
      if (apps.has(name)) throw Object.assign(new Error("duplicate app"), { code: "app/duplicate-app" });
      const app = { name, config }; apps.set(name, app); window.__fb.apps.push(name); return app;
    }
    export function getApp(name = "[DEFAULT]") { if (!apps.has(name)) throw new Error("no app"); return apps.get(name); }
    export const getApps = () => [...apps.values()];`,
  auth: `
    const key = (auth) => "stub:authUser:" + auth.app.name;
    /* tokenName: what the ID token says, when it differs from what the browser remembers */
    const revive = (u) => u && { ...u, getIdToken: async () => "id-token-for-" + u.email,
      getIdTokenResult: async () => ({ claims: { email: u.email, name: u.tokenName === undefined ? u.displayName : u.tokenName, picture: u.photoURL } }) };
    export function getAuth(app) {
      if (!app.auth) { app.auth = { app, listeners: [], currentUser: null }; app.auth.currentUser = revive(JSON.parse(localStorage.getItem(key(app.auth)) || "null")); }
      return app.auth;
    }
    function set(auth, u) {
      auth.currentUser = revive(u);
      u ? localStorage.setItem(key(auth), JSON.stringify(u)) : localStorage.removeItem(key(auth));
      auth.listeners.forEach((cb) => cb(auth.currentUser));
    }
    export function onAuthStateChanged(auth, cb) { auth.listeners.push(cb); setTimeout(() => cb(auth.currentUser)); }
    export class GoogleAuthProvider { setCustomParameters(p) { this.params = p; } }
    export async function signInWithPopup(auth) {
      window.__fb.popups++;
      const next = window.__fb.next || { email: "student@pgp.isb.edu" };
      if (next.error) throw Object.assign(new Error(next.error), { code: next.error });
      const u = { uid: "uid-1", displayName: "Test Student", photoURL: null, ...next };
      set(auth, u); return { user: revive(u) };
    }
    export async function signInWithRedirect() { window.__fb.redirects++; return new Promise(() => {}); }
    export async function getRedirectResult() { return null; }
    export async function signOut(auth) { set(auth, null); }`,
  firestore: `
    export const getFirestore = (app) => ({ app });
    export const collection = (db, name) => ({ db, name });
    export const doc = (db, name, id) => ({ db, name, id });
    const write = async (ref, data) => {
      if (window.__fb.denyWrites) throw Object.assign(new Error("denied"), { code: "permission-denied" });
      const u = ref.db.app.auth && ref.db.app.auth.currentUser;
      window.__fb.writes.push({ to: ref.name, id: ref.id || null, as: u ? u.email : null, data: JSON.parse(JSON.stringify(data)) });
    };
    export const addDoc = write, setDoc = write;
    export const deleteDoc = async (ref) => {
      if (window.__fb.denyWrites) throw Object.assign(new Error("denied"), { code: "permission-denied" });
      (window.__fb.deletes ||= []).push(ref.name + "/" + ref.id);
    };
    export const serverTimestamp = () => "server-time";
    export const query = (...a) => a, where = (...a) => a, orderBy = (...a) => a, limit = (n) => n;
    export const getDocs = async () => ({ empty: true, forEach() {} });
    export const getCountFromServer = async () => { throw new Error("reads closed"); };
    export function onSnapshot(q, ok) {
      const rows = window.__fb.comments || [];
      setTimeout(() => ok({ empty: !rows.length, forEach: (f) => rows.forEach((r, i) => f({ id: r.id || (r.uid ? "c" + i : undefined), data: () => r })) }));
    }`,
};
