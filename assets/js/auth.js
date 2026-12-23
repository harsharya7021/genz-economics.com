/* Sign-in, once, for the whole site.

   Everything that needs to know who is here (header menu, lecture player, BIL,
   comments, feedback, the Wage Watch) asks this file. Each of them used to
   start its own Firebase app, and Firebase saves a session per app name, so a
   reader who had signed in from the header still had to sign in again for the
   video, again for BIL and again to comment.

   window.GZE_auth
     .onChange(cb)   cb(user | null) as soon as we know, then on every change.
                     `user` has always passed GZE_emailAllowed.
     .signIn()       opens Google's account picker. Resolves { ok, message } and
                     never rejects. Call it straight from a click handler, or
                     the browser will treat the window as an unwanted pop-up.
     .signOut()
     .idToken()      a fresh ID token, for the Workers.
     .claims()       what that token says about the reader (name, picture…).
     .firestore()    { db, fs } on the same signed-in app, loaded on first use.
     .notice(text)   a short message at the foot of the screen.

   Load order: after firebase-config.js, before anything that signs people in
   (see _layouts/default.html). */
(function () {
  "use strict";

  var SDK = "https://www.gstatic.com/firebasejs/12.15.0/";
  /* The browser files each saved session under this name. Changing it signs
     every returning reader out. */
  var APP_NAME = "site";

  var TEXT = {
    domain: "This room is ISB-only — please sign in with your @isb.edu email.",
    closed: "Sign-in was closed before it finished.",
    blocked: "Your browser blocked the sign-in window. Allow pop-ups for this site, then try again.",
    offline: "Couldn't reach the sign-in service. Check your connection and try again.",
    down: "Sign-in isn't working right now. Please try again in a little while."
  };

  var user = null, settled = false, listeners = [];
  var loading = null, live = null, store = null;

  function allowed(u) {
    return !!u && (!window.GZE_emailAllowed || window.GZE_emailAllowed(u.email));
  }

  function tell(cb) {
    try { cb(user); } catch (err) { console.error("[gze] sign-in listener failed:", err); }
  }

  function load() {
    if (loading) return loading;
    loading = new Promise(function (resolve) { window.GZE_onFirebaseReady(resolve); })
      .then(function () {
        return Promise.all([import(SDK + "firebase-app.js"), import(SDK + "firebase-auth.js")]);
      })
      .then(function (m) {
        var app = m[0].initializeApp(window.GZE_FIREBASE, APP_NAME);
        live = { app: app, mod: m[1], auth: m[1].getAuth(app) };
        live.mod.onAuthStateChanged(live.auth, function (u) {
          /* wrong domain: sign out, and wait for the null that follows */
          if (u && !allowed(u)) { live.mod.signOut(live.auth); return; }
          user = u || null; settled = true;
          listeners.forEach(tell);
        });
        live.mod.getRedirectResult(live.auth).catch(function (err) {
          console.error("[gze] redirect sign-in:", err && err.code);
        });
        return live;
      });
    loading.catch(function (err) {
      console.error("[gze] sign-in could not load:", err);
      loading = null; /* so the next click tries again */
      /* until then every page shows its signed-out self, with its sign-in
         button, instead of waiting for an answer that isn't coming */
      if (!settled) { settled = true; listeners.forEach(tell); }
    });
    return loading;
  }

  /* A full-page redirect only completes when Firebase's helper pages are served
     from this same domain; otherwise most browsers drop the session on the way
     back and the reader lands here signed out. True today only if authDomain in
     firebase-config.js is changed to this site's own address. */
  function redirectWorks() {
    return !!window.GZE_FIREBASE && window.GZE_FIREBASE.authDomain === location.hostname;
  }

  function openPicker(l) {
    var provider = new l.mod.GoogleAuthProvider();
    /* no `hd` hint: it hides alumni accounts on *.isb.edu from the picker */
    provider.setCustomParameters({ prompt: "select_account" });
    return l.mod.signInWithPopup(l.auth, provider).then(function (res) {
      if (allowed(res.user)) return { ok: true, message: "" };
      l.mod.signOut(l.auth);
      return { ok: false, message: TEXT.domain };
    }).catch(function (err) {
      var code = (err && err.code) || "";
      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request" || code === "auth/user-cancelled") {
        return { ok: false, message: TEXT.closed };
      }
      if (code === "auth/popup-blocked") {
        if (redirectWorks()) l.mod.signInWithRedirect(l.auth, provider);
        return { ok: false, message: TEXT.blocked };
      }
      /* anything else is ours to fix, not the reader's: details in the console.
         auth/unauthorized-domain → Firebase, Authentication, Settings, Authorized domains
         auth/operation-not-allowed → Firebase, Authentication, Sign-in method, Google */
      console.error("[gze] sign-in failed:", code, err);
      return { ok: false, message: code === "auth/network-request-failed" ? TEXT.offline : TEXT.down };
    });
  }

  function signIn() {
    if (user) return Promise.resolve({ ok: true, message: "" });
    /* already loaded (the normal case): open the window inside this very click */
    if (live) return openPicker(live);
    return load().then(openPicker, function () { return { ok: false, message: TEXT.offline }; });
  }

  function firestore() {
    if (store) return store;
    store = Promise.all([load(), import(SDK + "firebase-firestore.js")]).then(function (r) {
      return { fs: r[1], db: r[1].getFirestore(r[0].app) };
    });
    store.catch(function () { store = null; });
    return store;
  }

  var noticeEl = null, noticeTimer = null;
  function notice(text) {
    if (!text) return;
    if (!noticeEl) {
      noticeEl = document.createElement("div");
      noticeEl.className = "gze-notice";
      noticeEl.setAttribute("role", "status");
      document.body.appendChild(noticeEl);
    }
    noticeEl.textContent = text;
    noticeEl.classList.add("show");
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(function () { noticeEl.classList.remove("show"); }, 7000);
  }

  window.GZE_auth = {
    onChange: function (cb) {
      listeners.push(cb);
      if (settled) tell(cb); else load();
    },
    signIn: signIn,
    signOut: function () { return live ? live.mod.signOut(live.auth) : Promise.resolve(); },
    idToken: function () {
      return live && live.auth.currentUser
        ? live.auth.currentUser.getIdToken()
        : Promise.reject(new Error("signed-out"));
    },
    /* The database checks a comment's name against the token, not against what
       this browser remembers, so anything signed with a name asks here. */
    claims: function () {
      return live && live.auth.currentUser
        ? live.auth.currentUser.getIdTokenResult().then(function (r) { return r.claims || {}; })
        : Promise.reject(new Error("signed-out"));
    },
    firestore: firestore,
    notice: notice
  };
})();
