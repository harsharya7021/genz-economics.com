/* Comments, with Google sign-in through assets/js/auth.js. Renders into every
   [data-comments][data-thread]. If the database can't be reached the box says so
   and the rest of the page carries on. */
(function () {
  "use strict";
  if (!window.GZE_auth || window.GZE_comments) return;
  window.GZE_comments = true; /* the include brings this file along; run once per page */
  var auth = window.GZE_auth;
  var MAX = 2000; /* the database rule refuses anything longer */

  /* Every deferred script has run by DOMContentLoaded. Waiting for it matters:
     site.js puts this week's thread name on the box, and reading the box before
     that would post to the wrong thread. */
  document.addEventListener("DOMContentLoaded", function () {
    var boxes = document.querySelectorAll("[data-comments]");
    if (!boxes.length) return;
    auth.firestore().then(function (f) {
      boxes.forEach(function (box) { wire(box, f.db, f.fs); });
    }).catch(function (err) {
      console.error("[gze] comments could not load:", err);
      boxes.forEach(function (b) { b.innerHTML = '<p class="cmt-note">The discussion couldn\'t load. Check your connection and refresh.</p>'; });
    });
  });

  /* String() first: one stored comment with a non-text name would otherwise throw
     here and blank the whole thread for everyone */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  /* Google's own photo servers only: the same test the database rule applies */
  function googlePhoto(url) { return /^https:\/\/[a-z0-9-]+\.googleusercontent\.com\//.test(url || "") ? url : ""; }

  /* a photo when there is a real one, a plain disc when there isn't */
  function face(url) {
    return /^https:\/\//.test(url || "")
      ? '<img src="' + esc(url) + '" alt="" class="cmt-av" width="28" height="28" loading="lazy" referrerpolicy="no-referrer">'
      : '<span class="cmt-av" aria-hidden="true"></span>';
  }

  function wire(box, db, fs) {
    var thread = box.getAttribute("data-thread") || "general";
    box.innerHTML =
      '<div class="cmt-shell"><div class="cmt-head"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg> Discussion</div>' +
      '<div class="cmt-auth"></div><div class="cmt-form"></div><div class="cmt-list"><p class="cmt-note">Loading comments…</p></div></div>';
    var authEl = box.querySelector(".cmt-auth"), formEl = box.querySelector(".cmt-form"), listEl = box.querySelector(".cmt-list");

    var me = null, rows = null; /* rows: the thread as last received, so it can be redrawn on sign-in and sign-out */

    function draw() {
      if (!rows) return;
      if (!rows.length) { listEl.innerHTML = '<p class="cmt-note">No comments yet — be the first.</p>'; return; }
      listEl.innerHTML = rows.map(function (r) {
        var c = r.data, when = c.createdAt && c.createdAt.toDate ? c.createdAt.toDate().toLocaleDateString() : "";
        /* your own comments carry a way to take them back */
        var mine = me && r.id && c.uid === me.uid ? ' <button type="button" class="cmt-del" data-id="' + esc(r.id) + '">Delete</button>' : "";
        return '<div class="cmt">' + face(c.photo) + '<div><p class="cmt-meta"><strong>' + esc(c.name) + "</strong> " + when + mine + '</p><p class="cmt-text">' + esc(c.text) + "</p></div></div>";
      }).join("");
    }

    auth.onChange(function (user) {
      me = user;
      draw();
      if (!user) {
        authEl.innerHTML = '<button type="button" class="cmt-signin"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.35 11.1H12v2.9h5.35c-.25 1.5-1.7 4.4-5.35 4.4a5.4 5.4 0 1 1 0-10.8c1.55 0 2.6.66 3.2 1.22l2.18-2.1C16.1 5.3 14.25 4.5 12 4.5a7.5 7.5 0 1 0 0 15c4.33 0 7.2-3.04 7.2-7.33 0-.49-.05-.86-.13-1.07z"/></svg> Sign in with ISB ID</button>';
        formEl.innerHTML = "";
        authEl.querySelector(".cmt-signin").addEventListener("click", function () {
          auth.signIn().then(function (r) { if (!r.ok) auth.notice(r.message); });
        });
        return;
      }
      authEl.innerHTML = '<span class="cmt-who">' + face(user.photoURL) + esc(user.displayName || "You") + '</span><button type="button" class="cmt-signout">Sign out</button>';
      authEl.querySelector(".cmt-signout").addEventListener("click", auth.signOut);
      if (formEl.querySelector(".cmt-input")) return; /* keep a half-written comment */
      formEl.innerHTML = '<textarea class="cmt-input" rows="2" maxlength="' + (MAX - 1) + '" aria-label="Add to the discussion" placeholder="Add to the discussion…"></textarea><button type="button" class="cmt-post">Post</button><p class="cmt-note cmt-status" role="status" hidden></p>';
      var ta = formEl.querySelector(".cmt-input"), post = formEl.querySelector(".cmt-post"), status = formEl.querySelector(".cmt-status");
      post.addEventListener("click", function () {
        var text = ta.value.trim(); if (!text || !me) return;
        post.disabled = true; status.hidden = true;
        /* Name and photo go in as the sign-in token states them. The database
           compares against the token and refuses anything else, and what this
           browser remembers of the profile can be older than the token. */
        auth.claims().then(function (c) {
          return fs.addDoc(fs.collection(db, "comments"), { thread: thread, uid: me.uid, name: c.name || "Anon", photo: googlePhoto(c.picture), text: text, createdAt: fs.serverTimestamp() });
        })
          .then(function () { ta.value = ""; })
          .catch(function (err) {
            console.error("[gze] comment not saved:", err && err.code, err);
            status.textContent = "That didn't post. Your text is still here — try once more.";
            status.hidden = false;
          })
          .then(function () { post.disabled = false; });
      });
    });

    /* Deleting takes two presses of the same button, a few seconds apart at most */
    listEl.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest(".cmt-del") : null;
      if (!b) return;
      if (b.getAttribute("data-armed") !== "1") {
        b.setAttribute("data-armed", "1"); b.textContent = "Delete for good?";
        setTimeout(function () { if (b.getAttribute("data-armed") === "1") { b.removeAttribute("data-armed"); b.textContent = "Delete"; } }, 5000);
        return;
      }
      b.disabled = true; b.removeAttribute("data-armed"); b.textContent = "Deleting…";
      fs.deleteDoc(fs.doc(db, "comments", b.getAttribute("data-id"))).catch(function (err) {
        console.error("[gze] comment not deleted:", err && err.code, err);
        b.disabled = false; b.textContent = "Couldn't delete — try again";
      });
    });

    var q = fs.query(fs.collection(db, "comments"), fs.where("thread", "==", thread), fs.orderBy("createdAt", "asc"));
    fs.onSnapshot(q, function (snap) {
      rows = [];
      snap.forEach(function (d) { rows.push({ id: d.id, data: d.data() || {} }); });
      draw();
    }, function (err) {
      console.error("[gze] comments could not be read:", err && err.code, err);
      listEl.innerHTML = '<p class="cmt-note">The comments couldn\'t load. Refresh to try again.</p>';
    });
  }
})();
