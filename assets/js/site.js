/* Gen Z Economics — site interactions
   theme toggle · reading progress · auto TOC · search/filter
   Vanilla, dependency-free, defensive (every block feature-detects its nodes). */
(function () {
  "use strict";
  var doc = document, root = doc.documentElement;

  /* ── 1. Theme toggle ─────────────────────────────────────── */
  var toggle = doc.getElementById("themeToggle");
  if (toggle) {
    toggle.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try { localStorage.setItem("gze-theme", next); } catch (e) {}
    });
  }

  /* ── 2. Reading-progress bar (+ persist for "continue reading") ── */
  var bar = doc.getElementById("readbar");
  var body = doc.querySelector(".post-body");
  if (bar && body) {
    var lastSave = 0;
    var saveProgress = function (pct) {
      try {
        var store = JSON.parse(localStorage.getItem("gze-continue") || "{}");
        if (pct >= 96) { delete store[location.pathname]; }            /* finished — drop it */
        else if (pct >= 3) {
          var t = doc.querySelector(".post-title-display");
          var ses = doc.querySelector(".post-header .eyebrow");
          store[location.pathname] = {
            title: (t && t.textContent.trim()) || (doc.title || "").split(" · ")[0],
            meta: ses ? ses.textContent.replace(/\s+/g, " ").trim() : "",
            pct: pct, ts: Date.now()
          };
        }
        var keys = Object.keys(store);
        if (keys.length > 24) keys.sort(function (a, b) { return store[b].ts - store[a].ts; }).slice(24).forEach(function (k) { delete store[k]; });
        localStorage.setItem("gze-continue", JSON.stringify(store));
      } catch (e) {}
    };
    var onScroll = function () {
      var r = body.getBoundingClientRect();
      var vh = window.innerHeight || root.clientHeight;
      var total = r.height - vh + 80;
      var done = Math.min(Math.max(-r.top + 80, 0), total);
      var pct = total > 0 ? (done / total) * 100 : 0;
      bar.style.width = pct + "%";
      var now = Date.now();
      if (now - lastSave > 1500) { lastSave = now; saveProgress(Math.round(pct)); }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    window.addEventListener("beforeunload", onScroll);
    onScroll();
  }

  /* ── 3. Auto table of contents + scroll-spy ──────────────── */
  var toc = doc.getElementById("toc");
  if (toc && body) {
    var heads = body.querySelectorAll("h2, h3");
    if (heads.length >= 3) {
      var slug = function (t) {
        return t.toLowerCase().replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").slice(0, 60);
      };
      var seen = {}, items = [];
      var html = '<p class="toc-title">On this page</p><ul>';
      Array.prototype.forEach.call(heads, function (h) {
        if (!h.id) { var s = slug(h.textContent) || "section"; if (seen[s]) s += "-" + (++seen[s]); else seen[s] = 1; h.id = s; }
        var lvl = h.tagName === "H3" ? "lvl-3" : "lvl-2";
        html += '<li class="' + lvl + '"><a href="#' + h.id + '">' + h.textContent + "</a></li>";
        items.push(h);
      });
      html += "</ul>";
      toc.innerHTML = html;
      toc.removeAttribute("hidden");

      var links = toc.querySelectorAll("a");
      var byId = {};
      links.forEach(function (a) { byId[a.getAttribute("href").slice(1)] = a; });
      if ("IntersectionObserver" in window) {
        var spy = new IntersectionObserver(function (entries) {
          entries.forEach(function (en) {
            if (en.isIntersecting) {
              links.forEach(function (a) { a.classList.remove("active"); });
              var act = byId[en.target.id]; if (act) act.classList.add("active");
            }
          });
        }, { rootMargin: "-15% 0px -70% 0px", threshold: 0 });
        items.forEach(function (h) { spy.observe(h); });
      }
      links.forEach(function (a) {
        a.addEventListener("click", function (e) {
          if (window.GZE_lenis) return; /* the glide below handles it */
          var t = doc.getElementById(a.getAttribute("href").slice(1));
          if (t) { e.preventDefault(); t.scrollIntoView({ behavior: "smooth", block: "start" }); history.replaceState(null, "", a.getAttribute("href")); }
        });
      });
    }
  }

  /* ── 4. Feed search + tag filter ─────────────────────────── */
  var search = doc.getElementById("feedSearch");
  var list = doc.getElementById("postList");
  var chips = doc.getElementById("filterChips");
  var empty = doc.getElementById("feedEmpty");
  if (list) {
    var cards = Array.prototype.slice.call(list.querySelectorAll(".post-card"));
    var activeTag = "all";
    var apply = function () {
      var q = (search && search.value || "").trim().toLowerCase();
      var shown = 0;
      cards.forEach(function (c) {
        var hay = c.getAttribute("data-search") || c.getAttribute("data-title") || "";
        var tags = c.getAttribute("data-tags") || "";
        var okText = !q || hay.indexOf(q) !== -1;
        var okTag = activeTag === "all" || tags.split(/\s+/).indexOf(activeTag) !== -1;
        var show = okText && okTag;
        c.style.display = show ? "" : "none";
        if (show) shown++;
      });
      if (empty) empty.classList.toggle("show", shown === 0);
    };
    if (search) search.addEventListener("input", apply);
    if (chips) {
      chips.addEventListener("click", function (e) {
        var b = e.target.closest("button[data-filter]"); if (!b) return;
        activeTag = b.getAttribute("data-filter");
        chips.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        apply();
      });
    }
  }
})();

/* Read-aloud (TTS) via the browser Web Speech API — any [data-tts] cluster.
   Markup: a container with [data-tts]; inside, [data-tts-play], optional
   [data-tts-src] (CSS selector) or [data-tts-text] (textarea), [data-tts-voice]
   (select), [data-tts-rate] (range). */
(function () {
  if (!("speechSynthesis" in window)) {
    document.querySelectorAll("[data-tts]").forEach(function (b) { b.style.display = "none"; });
    return;
  }
  var synth = window.speechSynthesis, voices = [];
  function loadVoices() {
    voices = synth.getVoices();
    document.querySelectorAll("select[data-tts-voice]").forEach(function (sel) {
      if (sel.options.length) return;
      voices.forEach(function (v, i) {
        var o = document.createElement("option"); o.value = i; o.textContent = v.name + " (" + v.lang + ")";
        if (/en[-_]?(IN|GB|US)/i.test(v.lang) && sel.selectedIndex < 0) o.selected = true;
        sel.appendChild(o);
      });
    });
  }
  loadVoices();
  if (typeof synth.onvoiceschanged !== "undefined") synth.onvoiceschanged = loadVoices;

  document.querySelectorAll("[data-tts]").forEach(function (box) {
    var playBtn = box.querySelector("[data-tts-play]");
    if (!playBtn) return;
    var rateEl = box.querySelector("[data-tts-rate]");
    var voiceEl = box.querySelector("select[data-tts-voice]");
    var rateOut = box.querySelector("[data-tts-rateout]");
    if (rateEl && rateOut) rateEl.addEventListener("input", function () { rateOut.textContent = (+rateEl.value).toFixed(1) + "×"; });
    function text() {
      var t = box.getAttribute("data-tts-text");
      if (t) return t;
      var taSel = playBtn.getAttribute("data-tts-text-from");
      if (taSel) { var ta = document.querySelector(taSel); if (ta) return ta.value || ta.textContent; }
      var srcSel = playBtn.getAttribute("data-tts-src");
      if (srcSel) { var el = document.querySelector(srcSel); if (el) return el.textContent; }
      return "";
    }
    function setState(on) {
      playBtn.setAttribute("aria-pressed", on ? "true" : "false");
      var lab = playBtn.querySelector("[data-tts-label]");
      if (lab) lab.textContent = on ? "Stop" : (playBtn.getAttribute("data-tts-idle") || "Listen");
    }
    playBtn.addEventListener("click", function () {
      if (synth.speaking) { synth.cancel(); setState(false); return; }
      var body = (text() || "").trim();
      if (!body) return;
      var u = new SpeechSynthesisUtterance(body.slice(0, 32000));
      if (rateEl) u.rate = +rateEl.value || 1;
      if (voiceEl && voices[+voiceEl.value]) u.voice = voices[+voiceEl.value];
      u.onend = function () { setState(false); };
      synth.cancel(); synth.speak(u); setState(true);
    });
  });
  window.addEventListener("beforeunload", function () { try { synth.cancel(); } catch (e) {} });
})();

/* Sliders in the interactive models: the text beside each one becomes its real
   label, so screen readers announce it and tapping the words reaches the slider */
(function () {
  Array.prototype.forEach.call(document.querySelectorAll(".w-row"), function (row, i) {
    var label = row.querySelector("label:not([for])"), field = row.querySelector("input, select");
    if (!label || !field || label.contains(field)) return;
    if (!field.id) field.id = "w-field-" + i;
    label.htmlFor = field.id;
  });
})();

/* Market sparklines — draw an SVG area+line into svg.spark[data-spark] */
(function () {
  Array.prototype.forEach.call(document.querySelectorAll("svg.spark[data-spark]"), function (svg) {
    var pts; try { pts = JSON.parse(svg.getAttribute("data-spark")); } catch (e) { return; }
    if (!pts || pts.length < 2) return;
    var W = 100, H = 34, min = Math.min.apply(null, pts), max = Math.max.apply(null, pts), rng = (max - min) || 1;
    var step = W / (pts.length - 1);
    var coords = pts.map(function (p, i) { return (i * step).toFixed(1) + "," + (H - ((p - min) / rng) * (H - 5) - 3).toFixed(1); });
    var down = svg.getAttribute("data-dir") === "down";
    svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("preserveAspectRatio", "none");
    svg.innerHTML =
      '<polygon fill="' + (down ? "var(--mkt-down-soft)" : "var(--mkt-up-soft)") + '" points="0,' + H + " " + coords.join(" ") + " " + W + "," + H + '"/>' +
      '<polyline fill="none" stroke="' + (down ? "var(--mkt-down)" : "var(--mkt-up)") + '" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" points="' + coords.join(" ") + '"/>';
  });
})();

/* Weekly rotation index — weeks flip at Sunday midnight, reader's own time, so a
   fresh question lands the morning of his Sunday session. Epoch day 0 was a
   Thursday; +4 shifts the week boundary to Sunday. */
function gzeWeekIndex() {
  var now = new Date();
  var days = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
  return Math.floor((days + 4) / 7);
}

/* Weekly discussion — this week's question + last week's revealed answer.
   One question per week (rotates Sunday); thread id keys by week so the
   comment room stays open all week. */
(function () {
  var data = document.getElementById("daily-data"); var today = document.getElementById("upscToday");
  if (!data || !today) return;
  var list; try { list = JSON.parse(data.textContent); } catch (e) { return; }
  if (!list || !list.length) return;
  var wk = gzeWeekIndex();
  var n = list.length, cur = list[((wk % n) + n) % n], prev = list[((((wk - 1) % n) + n) % n)];
  today.textContent = cur.q;
  var m = document.getElementById("upscTodayMeta"); if (m) m.textContent = cur.topic || "";
  var pq = document.getElementById("dailyPrevQ"); if (pq) pq.textContent = prev.q;
  var pa = document.getElementById("dailyPrevA"); if (pa) pa.textContent = prev.model || "";
  var dc = document.querySelector("[data-comments][data-daily]"); if (dc) dc.setAttribute("data-thread", "weekly-" + wk);
})();

/* Glossary — live search + category filter */
(function () {
  var list = document.getElementById("glossaryList"); if (!list) return;
  var items = Array.prototype.slice.call(list.querySelectorAll("[data-term]"));
  var search = document.getElementById("glossarySearch"), chips = document.getElementById("glossaryCats");
  var empty = document.getElementById("glossaryEmpty"), activeCat = "all";
  function apply() {
    var q = (search && search.value || "").toLowerCase().trim(), shown = 0;
    items.forEach(function (it) {
      var ok = (!q || (it.getAttribute("data-search") || "").indexOf(q) !== -1) && (activeCat === "all" || it.getAttribute("data-cat") === activeCat);
      it.style.display = ok ? "" : "none"; if (ok) shown++;
    });
    if (empty) empty.style.display = shown ? "none" : "block";
  }
  if (search) search.addEventListener("input", apply);
  if (chips) chips.addEventListener("click", function (e) {
    var b = e.target.closest("button[data-cat]"); if (!b) return;
    activeCat = b.getAttribute("data-cat");
    chips.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
    apply();
  });
})();

/* Money history — one anecdote a day, deterministic by date (same doy logic as daily Q) */
(function () {
  var data = document.getElementById("money-history-data");
  var title = document.getElementById("mhTitle");
  if (!data || !title) return;
  var list; try { list = JSON.parse(data.textContent); } catch (e) { return; }
  if (!list || !list.length) return;
  var now = new Date();
  var doy = Math.floor((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(now.getFullYear(), 0, 0)) / 86400000);
  var item = list[((doy % list.length) + list.length) % list.length];
  title.textContent = item.title;
  var t = document.getElementById("mhText"); if (t) t.textContent = item.text;
})();

/* Sign-in: the header account menu and every [data-gate-signin] button.
   assets/js/auth.js does the actual work; this only paints the result. */
(function () {
  var gates = document.querySelectorAll("[data-gate-signin]");
  var acct = document.getElementById("gzeAcct");
  if ((!gates.length && !acct) || !window.GZE_auth) return;
  var auth = window.GZE_auth, signedIn = false;
  var btn = document.getElementById("gzeAcctBtn"), av = document.getElementById("gzeAcctAv"),
      nm = document.getElementById("gzeAcctName"), full = document.getElementById("gzeAcctFull"),
      outBtn = document.getElementById("gzeAcctOut"), blankFace = av ? av.src : "";

  auth.onChange(function (user) {
    signedIn = !!user;
    document.body.classList.toggle("site-signed-in", signedIn);
    document.documentElement.classList.remove("gze-auth-pending");
    if (acct) {
      var name = user ? (user.displayName || user.email || "You") : "";
      if (av) av.src = (user && user.photoURL) || blankFace;
      if (nm) nm.textContent = name.split(" ")[0];
      if (full) full.textContent = name || "Not signed in";
      if (outBtn) outBtn.textContent = user ? "Sign out" : "Sign in";
      if (btn) btn.setAttribute("aria-label", user ? "Account: " + name : "Account: not signed in");
      acct.hidden = false;
    }
    /* signed in: every sign-in button becomes a confirmation, and links act as links */
    gates.forEach(function (el) {
      if (!el.dataset.signinLabel) el.dataset.signinLabel = el.textContent;
      el.textContent = user ? "Marked present \u2713 \u2014 explore the full suite" : el.dataset.signinLabel;
      el.classList.toggle("is-signed-in", signedIn);
    });
  });

  function start() { auth.signIn().then(function (r) { if (!r.ok) auth.notice(r.message); }); }
  if (outBtn) outBtn.addEventListener("click", function () { if (signedIn) auth.signOut(); else start(); });
  gates.forEach(function (el) {
    el.addEventListener("click", function (e) {
      if (signedIn) return;
      e.preventDefault();
      start();
    });
  });
})();

/* ── Nav + account dropdowns — click to toggle, click-outside / Esc to close.
   (The LT nav menu also opens on hover via CSS on pointer devices; this adds
   the tap/click path for touch and keyboards, and drives the account menu.) */
(function () {
  var drops = Array.prototype.slice.call(document.querySelectorAll("[data-nav-drop], [data-acct-drop]"));
  if (!drops.length) return;
  function closeAll(except) {
    drops.forEach(function (d) {
      if (d === except) return;
      d.classList.remove("open");
      var b = d.querySelector("button[aria-expanded]");
      if (b) b.setAttribute("aria-expanded", "false");
    });
  }
  drops.forEach(function (d) {
    var btn = d.querySelector("button");
    if (!btn) return;
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      var open = d.classList.toggle("open");
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      closeAll(d);
    });
  });
  document.addEventListener("click", function () { closeAll(null); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeAll(null); });
})();

/* Mobile drawer nav — burger toggles a full-screen menu (≤860px).
   GSAP staggers the items in when it's around; plain reveal otherwise. */
(function () {
  var burger = document.getElementById("navBurger");
  var header = document.querySelector(".site-header");
  var nav = document.getElementById("siteNav");
  if (!burger || !header || !nav) return;
  function setOpen(open) {
    header.classList.toggle("nav-open", open);
    document.body.classList.toggle("nav-locked", open);
    /* the page behind the drawer stays out of the Tab order while it is open */
    Array.prototype.forEach.call(document.querySelectorAll(".site-main, .site-footer"), function (el) { el.inert = open; });
    burger.setAttribute("aria-expanded", open ? "true" : "false");
    burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    if (open && window.gsap && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      window.gsap.fromTo(nav.children,
        { y: 16, opacity: 0 },
        { y: 0, opacity: 1, duration: .38, stagger: .05, ease: "power2.out", overwrite: true, clearProps: "transform,opacity" });
    }
  }
  burger.addEventListener("click", function (e) {
    e.stopPropagation();
    setOpen(!header.classList.contains("nav-open"));
  });
  /* close on link tap or Escape; reset if resized past the breakpoint */
  nav.addEventListener("click", function (e) { if (e.target.closest("a")) setOpen(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && header.classList.contains("nav-open")) setOpen(false); });
  window.addEventListener("resize", function () { if (window.innerWidth > 860) setOpen(false); });
})();

/* if Firebase never answers (offline, blocked), don't hide the gates forever */
setTimeout(function () { document.documentElement.classList.remove("gze-auth-pending"); }, 2500);

/* ── Lenis, site-wide: the glide Harsh liked on the walkthrough, everywhere.
   Touch stays native (Lenis default). Nested scrollers (the newspaper sheets,
   BIL's log, XP windows, TOC, modals, transcripts) keep their own wheel. ── */
(function () {
  if (!window.Lenis) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.documentElement.style.scrollBehavior = "auto";
  var lenis = new Lenis({
    duration: 1.05,
    prevent: function (node) {
      return !!(node.closest && node.closest("[data-lenis-prevent],.tt-page,.bil-log,.rr-window,.fb-card,.toc,.transcript,.site-nav,.lookup-pop"));
    }
  });
  window.GZE_lenis = lenis;
  function raf(t) { lenis.raf(t); requestAnimationFrame(raf); }
  requestAnimationFrame(raf);
  /* in-page anchors ride the glide; hash still lands in the URL bar */
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    /* the skip link has to move the focus too, which only the browser does */
    if (!a || a.getAttribute("href").length < 2 || a.classList.contains("skip-link")) return;
    var el = document.getElementById(decodeURIComponent(a.getAttribute("href").slice(1)));
    if (!el) return;
    e.preventDefault();
    history.pushState(null, "", a.getAttribute("href"));
    lenis.scrollTo(el, { offset: -64, duration: 1.1 });
  });
})();
