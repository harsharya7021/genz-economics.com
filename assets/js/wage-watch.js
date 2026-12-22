/* The Wage Watch — anonymous ground-level wage/price-pressure reports.
   Writes ONE document per submission to the Firestore collection "wage_watch":
   the answers and the month, nothing else. Deliberately no uid, name or email,
   and no time stamp either: the optional findings list is written seconds later,
   and two matching times would have tied an email to a set of answers.

   Signing in is required to write, because the apiKey and project id are public
   and an open rule would let the whole internet file reports. The rule's
   hasOnly() list (../firestore.rules) has no identity field on it, so the
   database itself refuses a report that carries one. */
(function () {
  "use strict";
  /* respect reduced-motion: freeze the hero footage on its poster */
  var v = document.querySelector("[data-ww-video]");
  if (v && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    v.removeAttribute("autoplay"); try { v.pause(); } catch (e) {}
  }
  var form = document.querySelector("[data-ww-form]");
  if (!form) return;
  var statusEl = document.querySelector("[data-ww-status]");
  var doneEl = document.querySelector("[data-ww-done]");
  var answers = { vantage: "", sector: "", tier: "", band: "", wages: "", hike: "", reservation: "", threshold: "", productivity: "", attrition: "", vendors: "", prices: "", basket: "", gender: "", note: "" };
  var findingsBox = form.querySelector('[data-ww="findings"]');

  /* chip groups */
  form.querySelectorAll(".ww-chips").forEach(function (group) {
    var key = group.getAttribute("data-ww");
    group.querySelectorAll("button").forEach(function (b) {
      b.setAttribute("aria-pressed", "false");
      b.addEventListener("click", function () {
        group.closest(".ww-q").classList.remove("is-missing");
        answers[key] = b.getAttribute("data-v");
        group.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      });
    });
  });
  var sel = form.querySelector('[data-ww="sector"]');
  var note = form.querySelector('[data-ww="note"]');
  if (sel) sel.addEventListener("change", function () { if (sel.value) sel.closest(".ww-q").classList.remove("is-missing"); });

  function say(msg, isErr) {
    if (!statusEl) return;
    statusEl.textContent = msg;
    statusEl.classList.toggle("is-err", !!isErr);
  }

  /* Sign-in is settled when the page loads, and has its own button on a direct
     click: a pop-up opened later, from inside the submit, gets blocked. */
  var auth = window.GZE_auth;
  var authBox = document.querySelector("[data-ww-auth]");
  var authCopy = document.querySelector("[data-ww-auth-copy]");
  var signinBtn = document.querySelector("[data-ww-signin]");
  var currentUser = null;

  if (auth) auth.onChange(function (user) {
    currentUser = user;
    if (!authBox) return;
    authBox.hidden = false;
    authBox.classList.toggle("is-ok", !!user);
    if (signinBtn) signinBtn.hidden = !!user;
    authCopy.textContent = user
      ? "Signed in — you can file. Your answers are stored without your name, email or account id."
      : "One step before you file: sign in with your ISB email. It gates the write so the internet can't fill this dataset — it is never stored with your answers.";
  });

  if (signinBtn) signinBtn.addEventListener("click", function () {
    if (!auth) return;
    signinBtn.disabled = true;
    say("Opening sign-in…");
    auth.signIn().then(function (r) {
      signinBtn.disabled = false;
      say(r.ok ? "Signed in. Fill the form and file your report." : r.message, !r.ok);
    });
  });

  /* The series runs on Indian months. toISOString() is UTC, so reports filed
     before 5:30 am on the 1st used to land in the month before. */
  function monthInIndia() {
    var p = {};
    new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit" })
      .formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
    return p.year + "-" + p.month;
  }

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    answers.sector = sel ? sel.value : "";
    answers.note = note ? note.value.trim().slice(0, 500) : "";
    var required = ["vantage", "tier", "band", "wages", "hike", "reservation", "threshold", "productivity", "attrition", "vendors", "prices", "basket"];
    var missing = required.filter(function (k) { return !answers[k]; });
    if (!answers.sector) missing.push("sector");
    if (missing.length) {
      /* mark the unanswered questions, and take the reader to the first one */
      form.querySelectorAll("[data-ww]").forEach(function (f) {
        if (missing.indexOf(f.getAttribute("data-ww")) !== -1) f.closest(".ww-q").classList.add("is-missing");
      });
      say("Answer everything except the note — the aggregate is only useful if the fields are filled. " +
        (missing.length === 1 ? "One question is" : missing.length + " questions are") + " still open; they are marked above.", true);
      var first = form.querySelector(".ww-q.is-missing"), stop = first.querySelector("button, select");
      first.scrollIntoView({ behavior: "smooth", block: "center" });
      stop.focus({ preventScroll: true });
      return;
    }
    /* honour-system throttle: one report per month per browser */
    var month = monthInIndia();
    try {
      if (localStorage.getItem("gze-ww-" + month)) {
        say("This browser already filed a report for " + month + ". It's a monthly series — come back next month.", true);
        return;
      }
    } catch (e) { /* storage blocked — proceed */ }

    if (!currentUser) {
      say("Sign in just above first — the button by the padlock. Your answers stay on this page meanwhile.", true);
      if (authBox) {
        authBox.hidden = false;
        try { authBox.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (e) {}
        if (signinBtn && !signinBtn.hidden) { try { signinBtn.focus(); } catch (e) {} }
      }
      return;
    }

    say("Filing…");
    form.querySelector(".ww-submit").disabled = true;
    auth.firestore()
      .then(function (F) {
        /* The uid satisfies the rule; it is never written into the document. */
        return F.fs.addDoc(F.fs.collection(F.db, "wage_watch"), {
          vantage: answers.vantage, sector: answers.sector, tier: answers.tier, band: answers.band,
          wages: answers.wages, hike: answers.hike, reservation: answers.reservation, threshold: answers.threshold,
          productivity: answers.productivity, attrition: answers.attrition,
          vendors: answers.vendors, prices: answers.prices, basket: answers.basket, gender: answers.gender,
          note: answers.note, month: month
        }).then(function () {
          /* "Send me the findings" — a SEPARATE collection, written after the
             answers, keyed by nothing the answers doc carries. The email is the
             signed-in address (rules enforce that), so nothing is typed. If this
             second write fails the report still stands; the person can re-tick
             next month. */
          if (!findingsBox || !findingsBox.checked || !currentUser || !currentUser.email) return;
          return F.fs.setDoc(F.fs.doc(F.db, "wage_watch_findings_list", currentUser.uid), {
            email: currentUser.email, month: month
          }).catch(function (e) { console.warn("[gze] findings opt-in not saved:", e); });
        });
      })
      .then(function () {
        try { localStorage.setItem("gze-ww-" + month, "1"); } catch (e) {}
        form.hidden = true;
        if (doneEl) doneEl.hidden = false;
      })
      .catch(function (err) {
        form.querySelector(".ww-submit").disabled = false;
        say("Your report didn't go through. Your answers are still on this page — try once more in a minute.", true);
        /* permission-denied while signed in means the live rules don't match
           this form: publish firestore.rules. */
        console.error("[gze] wage-watch submit failed:", err && err.code, err);
      });
  });
})();
