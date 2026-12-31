/* dosa-counter.js — "take the Indian dosa … go to the counter and try
   exchanging it". Prof. Tantri's picture of the real exchange rate, from
   Session 8, as a counter you can work. One dosa goes in; the engraving is cut
   to the length you get back. Inert on pages without #dosa-counter. */
(function () {
  "use strict";
  var root = document.getElementById("dosa-counter"); if (!root) return;
  var SRC = root.dataset.src, W0 = 1000, H0 = 381;
  var $ = function (s) { return root.querySelector(s); };
  var home = $("[data-home]"), away = $("[data-away]"), rate = $("[data-rate]"), cv = $("canvas"), way = "out";
  var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ── The dosa ── */
  var raw = null, art = {}, made = {};
  function tone() { return document.documentElement.dataset.theme === "dark" ? "dark" : "light"; }
  function load() {
    var t = tone(); if (art[t]) return Promise.resolve(art[t]);
    raw = raw || fetch(SRC).then(function (r) { if (!r.ok) throw 0; return r.text(); });
    return raw.then(function (svg) {
      var cs = getComputedStyle(cv), ink = cs.getPropertyValue("--plate-ink").trim() || "#14207A", paper = cs.getPropertyValue("--plate-paper").trim() || "#FFFFFF";
      svg = svg.replace("<svg ", '<svg width="2000" height="762" ').replace(/var\(--plate-paper,[^)]*\)/g, paper).replace(/var\(--plate-ink,[^)]*\)/g, ink);
      return new Promise(function (ok, no) { var im = new Image(); im.onload = function () { art[t] = { im: im, ink: ink }; ok(art[t]); }; im.onerror = no; im.src = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" })); });
    });
  }
  function stamp(t, px) {              /* one bitmap per size and theme */
    var key = t + px; if (made[key]) return made[key];
    var c = document.createElement("canvas"); c.width = px; c.height = Math.round(px * H0 / W0);
    c.getContext("2d").drawImage(art[t].im, 0, 0, c.width, c.height); return (made[key] = c);
  }
  /* the outline of the engraving, measured every 25 units: top edge, underside
     of the roll, and the lacy flap that hangs below it */
  var TOP = [190, 79, 39, 21, 11, 10, 10, 12, 13, 14, 16, 17, 19, 20, 22, 23, 24, 26, 27, 28, 30, 31, 32, 34, 35, 37, 38, 40, 41, 43, 44, 45, 47, 48, 50, 51, 53, 59, 78, 109, 190];
  var LOW = [190, 227, 276, 300, 315, 319, 318, 317, 315, 314, 312, 311, 321, 328, 340, 346, 350, 360, 360, 361, 361, 366, 363, 367, 370, 361, 362, 363, 358, 340, 344, 320, 319, 299, 284, 283, 281, 279, 267, 240, 190];
  function read(a, x) { var i = Math.max(0, Math.min(39.999, x / 25)), k = Math.floor(i); return a[k] + (a[k + 1] - a[k]) * (i - k); }
  function topAt(x) { return read(TOP, x); }
  function botAt(x) { return x > 275 && x < 850 ? 316 - (x - 190) * .0486 : read(LOW, x); }
  function flapAt(x) { return read(LOW, x); }

  function dosa(x, px, py, w, part, t, dpr) {
    var k = w / W0, bit = stamp(t, Math.round(w * dpr));
    if (part >= .995) { x.drawImage(bit, px, py, w, w * H0 / W0); return; }
    x.globalAlpha = .15; x.drawImage(bit, px, py, w, w * H0 / W0); x.globalAlpha = 1;
    if (part <= .005) return;
    var c = part * 905, a = topAt(c), b = botAt(c), f = Math.max(b, flapAt(c));
    x.save(); x.translate(px, py); x.scale(k, k);
    x.save(); x.beginPath(); x.moveTo(-9, -9); x.lineTo(c, -9); x.lineTo(c, a); x.ellipse(c, (a + b) / 2, 79, (b - a) / 2, 0, -Math.PI / 2, Math.PI / 2); x.lineTo(c - 30, H0 + 9); x.lineTo(-9, H0 + 9); x.closePath(); x.clip();
    x.drawImage(bit, 0, 0, W0, H0); x.restore();
    x.strokeStyle = art[t].ink; x.lineWidth = Math.max(3.4, 1.3 / k); x.lineCap = "round";
    x.beginPath(); x.moveTo(c, a); x.ellipse(c, (a + b) / 2, 79, (b - a) / 2, 0, -Math.PI / 2, Math.PI / 2); if (f > b + 4) x.lineTo(c - 30 * (f - b) / (H0 + 9 - b), f); x.stroke();
    x.restore();
  }

  var shown = null, goal = 1, run = 0;
  function paint(n, slots) {
    var t = tone(), box = cv.getBoundingClientRect(), W = box.width, H = box.height, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (!W || !art[t]) return;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); made = {}; }
    var x = cv.getContext("2d"); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
    var gap = Math.max(12, W * .03), best = { w: 0 };
    for (var cols = 1; cols <= 3; cols++) { var rows = Math.ceil(slots / cols), w = Math.min((W - gap * (cols - 1)) / cols, (H - gap * (rows - 1)) / rows * W0 / H0, 520); if (w > best.w) best = { w: w, cols: cols, rows: rows }; }
    var h = best.w * H0 / W0, y0 = (H - best.rows * h - (best.rows - 1) * gap) / 2;
    for (var i = 0; i < slots; i++) {
      var r = Math.floor(i / best.cols), inRow = Math.min(best.cols, slots - r * best.cols), x0 = (W - inRow * best.w - (inRow - 1) * gap) / 2;
      dosa(x, x0 + (i % best.cols) * (best.w + gap), y0 + r * (h + gap), best.w, Math.max(0, Math.min(1, n - i)), t, dpr);
    }
  }
  function glide(n, slow) {
    var slots = Math.max(1, Math.ceil(n - .005)), me = ++run, from = shown == null ? n : shown; goal = n;
    if (still || !slow || shown == null) { shown = n; paint(n, slots); return; }
    var t0 = null; (function step(now) { if (me !== run) return; if (t0 == null) t0 = now; var u = Math.min(1, (now - t0) / 480), e = 1 - Math.pow(1 - u, 3); shown = from + (n - from) * e; paint(shown, slots); if (u < 1) requestAnimationFrame(step); })(performance.now());
  }

  /* ── The sums ── */
  var near = function (a, b) { return Math.abs(a - b) < .012; };
  function usd(v) { return v < .995 ? Math.round(v * 100) + " cents" : "$" + (near(v, Math.round(v)) ? Math.round(v) : v.toFixed(2)); }
  function inr(v) { return "₹" + Math.round(v); }
  function many(n) { return near(n, .5) ? "half a dosa" : near(n, 1) ? "one dosa" : n < 1 ? n.toFixed(2) + " of a dosa" : num(n) + " dosas"; }
  function num(n) { return near(n, Math.round(n)) ? String(Math.round(n)) : n.toFixed(2).replace(/0$/, ""); }

  function work(slow) {
    var P = +home.value, D = +away.value, E = +rate.value, out = way === "out", rupee = P / (E * D), n = out ? rupee : 1 / rupee, his = P === 50 && D === 1;
    $("[data-home-l]").textContent = inr(P); $("[data-away-l]").textContent = "$" + D.toFixed(2); $("[data-rate-l]").textContent = inr(E);
    $("[data-get]").textContent = "You get " + many(n);
    $("[data-why]").textContent = out ? "A " + inr(P) + " dosa is worth " + usd(P / E) + " at the counter, and a dosa there costs " + usd(D) + "." : "A " + usd(D) + " dosa is worth " + inr(D * E) + " here, and a dosa here costs " + inr(P) + ".";
    $("[data-rer]").textContent = near(rupee, 1) ? "The real exchange rate is 1, one dosa for one dosa." : "The real exchange rate of the rupee is " + num(rupee) + ", so the rupee is " + (rupee < 1 ? "cheap" : "dear") + ".";
    var q = his && E === 100 ? (out ? "…you will get only half dosa, which means real exchange rate of the rupee is half." : "…if you bring the US dosa to India, you will get 2 dosas here.") : his && E === 50 ? "If rupee becomes 50, then the real exchange rate becomes 1." : "";
    var said = $("[data-said]"); said.hidden = !q; said.querySelector("q").textContent = q;
    cv.setAttribute("aria-label", "One dosa taken " + (out ? "to the US" : "to India") + " is swapped for " + many(n) + ".");
    [].forEach.call(root.querySelectorAll("[data-set]"), function (b) { var v = b.dataset.set.split(",").map(Number); b.setAttribute("aria-pressed", String(v[0] === P && v[1] === D && v[2] === E)); });
    glide(n, slow);
  }

  [home, away, rate].forEach(function (el) { el.addEventListener("input", function () { work(false); }); });
  [].forEach.call(root.querySelectorAll("[data-way]"), function (b) { b.addEventListener("click", function () { way = b.dataset.way; [].forEach.call(root.querySelectorAll("[data-way]"), function (z) { z.setAttribute("aria-pressed", String(z === b)); }); work(true); }); });
  [].forEach.call(root.querySelectorAll("[data-set]"), function (b) { b.addEventListener("click", function () { var v = b.dataset.set.split(","); home.value = v[0]; away.value = v[1]; rate.value = v[2]; work(true); }); });
  function again() { load().then(function () { made = {}; run++; shown = goal; paint(goal, Math.max(1, Math.ceil(goal - .005))); }).catch(function () { cv.hidden = true; }); }
  new MutationObserver(again).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  var wait; window.addEventListener("resize", function () { clearTimeout(wait); wait = setTimeout(again, 120); });
  root.classList.add("is-live"); work(false);
  /* fetch the engraving when the counter comes near the screen, then cut it once in view */
  var near_ = new IntersectionObserver(function (es) { if (!es[0].isIntersecting) return; near_.disconnect(); load().then(function () { run++; shown = 1; paint(1, 1); setTimeout(function () { glide(goal, true); }, still ? 0 : 500); }).catch(function () { cv.hidden = true; }); }, { rootMargin: "-80px" });
  near_.observe(cv);
})();
