/* Feedback & bug reports → a Firestore "ticket".
   Any [data-feedback-open] element opens a small modal. On submit we write one
   doc to the `tickets` collection, which Harsh reads in the Firebase console.
   Works signed out, so a visitor can report a bug before signing in; carries
   the signed-in name and email when there is one.

   The matching rule is the `tickets` block in firestore.rules: anyone may file,
   nobody can read tickets back from the browser. */
(function () {
  var openers = document.querySelectorAll("[data-feedback-open]");
  if (!openers.length) return;

  var modal = null, openedFrom = null;

  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  function build() {
    modal = el("div", "fb-modal", ""
      + '<div class="fb-backdrop" data-fb-close></div>'
      + '<div class="fb-card" role="dialog" aria-modal="true" aria-labelledby="fbTitle">'
      +   '<button type="button" class="fb-x" data-fb-close aria-label="Close">×</button>'
      +   '<h3 id="fbTitle">Feedback &amp; bug reports</h3>'
      +   '<p class="fb-sub">Found a bug, or have an idea to make this better? Tell me — I read every one, and it goes straight onto my list.</p>'
      +   '<form class="fb-form">'
      +     '<div class="fb-types" role="group" aria-label="What kind of message">'
      +       '<label class="fb-type"><input type="radio" name="fbType" value="bug" checked> 🐞 Bug</label>'
      +       '<label class="fb-type"><input type="radio" name="fbType" value="idea"> 💡 Idea</label>'
      +       '<label class="fb-type"><input type="radio" name="fbType" value="feedback"> 💬 Feedback</label>'
      +     '</div>'
      +     '<textarea class="fb-msg" rows="4" maxlength="5000" required aria-label="Your message" placeholder="What happened, or what would you change?"></textarea>'
      +     '<div class="fb-row">'
      +       '<input class="fb-name" type="text" aria-label="Your name (optional)" placeholder="Your name (optional)" autocomplete="name">'
      +       '<input class="fb-email" type="email" aria-label="Your email, if you want a reply" placeholder="Email — if you want a reply" autocomplete="email">'
      +     '</div>'
      +     '<div class="fb-hp-wrap" aria-hidden="true"><label>Do not fill this in<input class="fb-hp" type="text" tabindex="-1" autocomplete="off"></label></div>'
      +     '<div class="fb-actions"><button type="button" class="btn btn-ghost" data-fb-close>Cancel</button><button type="submit" class="btn btn-primary fb-send">Send it →</button></div>'
      +     '<p class="fb-status" aria-live="polite"></p>'
      +   '</form>'
      + '</div>');
    document.body.appendChild(modal);
    modal.addEventListener("click", function (e) { if (e.target.closest("[data-fb-close]")) close(); });
    modal.addEventListener("keydown", keys);
    modal.querySelector(".fb-form").addEventListener("submit", submit);
  }

  function open(from) {
    if (!modal) build();
    openedFrom = from || null;
    modal.querySelector(".fb-status").textContent = "";
    modal.classList.add("open"); document.body.style.overflow = "hidden";
    setTimeout(function () { var t = modal.querySelector(".fb-msg"); if (t) t.focus(); }, 40);
  }
  function close() {
    if (!modal || !modal.classList.contains("open")) return;
    modal.classList.remove("open"); document.body.style.overflow = "";
    if (openedFrom) openedFrom.focus();
  }
  /* Esc closes; Tab stays inside the card while it is open */
  function keys(e) {
    if (e.key === "Escape") { close(); return; }
    if (e.key !== "Tab") return;
    var stops = modal.querySelectorAll('.fb-card button, .fb-card textarea, .fb-card input:not([tabindex="-1"])');
    var first = stops[0], last = stops[stops.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  var me = null;
  if (window.GZE_auth) window.GZE_auth.onChange(function (user) { me = user; });

  var COOLDOWN_MS = 45000; // one submission per 45s from this browser

  function submit(e) {
    e.preventDefault();
    var form = modal.querySelector(".fb-form");
    var msg = form.querySelector(".fb-msg").value.trim();
    var status = form.querySelector(".fb-status");
    var sendBtn = form.querySelector(".fb-send");
    if (!msg) return;

    // Guardrail 1 — honeypot: a hidden field no human sees. If it's filled,
    // it's a bot; pretend success and drop the write silently.
    var hp = form.querySelector(".fb-hp");
    if (hp && hp.value) { status.className = "fb-status ok"; status.textContent = "Got it — thank you."; setTimeout(close, 1200); return; }

    // Guardrail 2 — client cooldown: block rapid re-submits from this browser.
    try {
      var last = +localStorage.getItem("gze_fb_last") || 0;
      if (Date.now() - last < COOLDOWN_MS) {
        status.className = "fb-status err";
        status.textContent = "You just sent one — give it a moment before the next.";
        return;
      }
    } catch (_) {}

    sendBtn.disabled = true; status.className = "fb-status"; status.textContent = "Sending…";
    var payload = {
      type: (form.querySelector('input[name="fbType"]:checked') || {}).value || "feedback",
      /* every length here is the database rule's limit: one character over and
         the whole message is refused */
      message: msg.slice(0, 5000),
      name: form.querySelector(".fb-name").value.trim().slice(0, 120),
      email: form.querySelector(".fb-email").value.trim().slice(0, 200),
      page: location.pathname.slice(0, 300),
      url: location.href.slice(0, 2000),
      ua: navigator.userAgent.slice(0, 600),
      status: "new"
    };
    (window.GZE_auth ? window.GZE_auth.firestore() : Promise.reject(new Error("no-sign-in-module"))).then(function (f) {
      if (me) { payload.uid = me.uid; if (!payload.email) payload.email = (me.email || "").slice(0, 200); if (!payload.name) payload.name = (me.displayName || "").slice(0, 120); }
      payload.createdAt = f.fs.serverTimestamp();
      return f.fs.addDoc(f.fs.collection(f.db, "tickets"), payload);
    }).then(function () {
      try { localStorage.setItem("gze_fb_last", Date.now()); } catch (_) {}
      status.className = "fb-status ok"; status.textContent = "Got it — thank you. That's on my list now.";
      form.querySelector(".fb-msg").value = ""; form.querySelector(".fb-name").value = ""; form.querySelector(".fb-email").value = "";
      sendBtn.disabled = false; /* the card is reused: a second report used to find the button dead */
      setTimeout(close, 1400);
    }).catch(function (err) {
      console.error("[gze] feedback failed:", err && (err.code || err.message), err);
      status.className = "fb-status err";
      /* permission-denied here means the live database rules have no `tickets`
         block: publish firestore.rules */
      status.textContent = "Couldn't send just now — please try again, or email harsharya7021@gmail.com.";
      sendBtn.disabled = false;
    });
  }

  openers.forEach(function (o) { o.addEventListener("click", function (e) { e.preventDefault(); open(o); }); });
})();
