/* plates.js — the engraved pictures.
   Every picture on the site is an engraving of one object on a guilloché
   rosette, the interlaced pattern on currency. The engraving is a file in
   assets/img/plates. The rosette is drawn here, by formula. The star in it gains a point
   with every session, so the pattern grows with the course.

   <span class="rosette" data-petals="20"></span>
     data-petals points in the star; the ring round it has three petals to a point
     data-ring   petals in the outer ring, when the number has to be exact
     data-lines  how many lines make each weave (default suits the size)
   The colour comes from CSS (--ros-1, --ros-2, --ros-3), so a theme change
   needs no redraw. */
(function () {
  "use strict";
  var TAU = Math.PI * 2;
  var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function ring(ctx, c, fn, steps) {
    ctx.beginPath();
    for (var i = 0; i <= steps; i++) {
      var t = i / steps * TAU, r = fn(t), a = t - Math.PI / 2;
      if (i) ctx.lineTo(c + r * Math.cos(a), c + r * Math.sin(a)); else ctx.moveTo(c + r * Math.cos(a), c + r * Math.sin(a));
    }
    ctx.closePath(); ctx.stroke();
  }

  /* The three bands of the pattern, k lines to a band, each a wave round the centre. */
  function curves(R, n, k, ring_) {
    /* two waves running opposite ways: petals in the ring = m1 + m2 */
    var m1 = ring_ ? Math.round(ring_ / 3) : n, m2 = ring_ ? ring_ - m1 : 2 * n, m = Math.round(k * .8), all = [], i;
    function outer(p) { return function (t) { return R * (.885 + .083 * Math.cos(m1 * t + p) + .032 * Math.cos(m2 * t - p)); }; }
    function middle(p) { return function (t) { return R * (.655 - .118 * Math.cos(n * t + p) * Math.cos(p) + .055 * Math.sin(n * t + p)); }; }
    function inner(p) { return function (t) { return R * (.3 + .26 * p + .05 * (1 - p) * Math.cos(n * t) + .03 * Math.cos(n * t + p * TAU)); }; }
    for (i = 0; i < k; i++) all.push(outer(i / k * TAU));
    for (i = 0; i < k; i++) all.push(middle(i / k * TAU));
    for (i = 0; i < m; i++) all.push(inner(i / m));
    return all;
  }

  function draw(size, n, k, w, ring_) {
    var dpr = Math.min(2, window.devicePixelRatio || 1), cv = document.createElement("canvas");
    cv.width = cv.height = Math.round(size * dpr);
    var x = cv.getContext("2d"), c = size / 2, R = c - 1, steps = Math.max(360, n * 36);
    x.scale(dpr, dpr); x.lineWidth = w; x.lineJoin = "round"; x.strokeStyle = "#000";
    curves(R, n, k, ring_).forEach(function (f) { ring(x, c, f, steps); });
    return cv;
  }

  function paint(el) {
    var size = Math.round(el.getBoundingClientRect().width || el.offsetWidth);
    if (!size || el._size === size) return;
    el._size = size;
    var n = Math.max(1, +el.dataset.petals || 12);
    var k = +el.dataset.lines || (size < 90 ? 7 : size < 220 ? 16 : 24);
    var url = "url(" + draw(size, n, k, size < 90 ? .6 : size < 220 ? .55 : .62, +el.dataset.ring || 0).toDataURL() + ")";
    el.style.webkitMaskImage = url; el.style.maskImage = url;
    el.classList.add("is-drawn");
  }

  /* An engraving is 20 to 100 KB, and a page can hold thirty: fetch each one
     when it comes near the screen. The shelf looks further ahead, sideways. */
  function engravings() {
    var uses = [].slice.call(document.querySelectorAll(".plate-obj use[data-href]"));
    function show(u) { u.setAttribute("href", u.getAttribute("data-href")); }
    if (!("IntersectionObserver" in window)) return uses.forEach(show);
    var shelf = document.getElementById("shelf");
    function watch(root, margin, list) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); show(e.target.querySelector("use")); } }); }, { root: root, rootMargin: margin });
      list.forEach(function (u) { io.observe(u.parentNode); });
    }
    watch(shelf, "0px 700px", uses.filter(function (u) { return shelf && shelf.contains(u); }));
    watch(null, "500px", uses.filter(function (u) { return !shelf || !shelf.contains(u); }));
  }

  function shelfButtons() {
    var shelf = document.getElementById("shelf"); if (!shelf) return;
    var b = [].slice.call(document.querySelectorAll("[data-shelf]"));
    function sync() { var end = shelf.scrollWidth - shelf.clientWidth - 2; b.forEach(function (x) { x.disabled = x.dataset.shelf < 0 ? shelf.scrollLeft < 2 : shelf.scrollLeft > end; }); }
    b.forEach(function (x) { x.addEventListener("click", function () { shelf.scrollBy({ left: x.dataset.shelf * shelf.clientWidth * .72, behavior: still ? "auto" : "smooth" }); }); });
    shelf.addEventListener("scroll", sync, { passive: true }); window.addEventListener("resize", sync); sync();
  }

  /* data-engrave: this engraving is printed once, when it is first seen. The ink goes
     on from the top down and stays. The rosette behind it only fades in. */
  function print() {
    var all = [].slice.call(document.querySelectorAll(".plate[data-engrave]"));
    if (still || !all.length || !("IntersectionObserver" in window) || !(window.CSS && CSS.registerProperty)) return;
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); e.target.classList.replace("to-print", "is-live"); } }); }, { threshold: .3 });
    all.forEach(function (p) { p.classList.add("to-print"); io.observe(p); });
  }

  function start() {
    engravings(); shelfButtons(); print();
    var all = [].slice.call(document.querySelectorAll(".rosette"));
    if (!all.length) return;
    if ("IntersectionObserver" in window) {
      var seen = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { seen.unobserve(e.target); paint(e.target); } });
      }, { rootMargin: "300px" });
      all.forEach(function (el) { seen.observe(el); });
    } else all.forEach(paint);
    var wait; window.addEventListener("resize", function () { clearTimeout(wait); wait = setTimeout(function () { all.forEach(function (el) { if (el._size) paint(el); }); }, 180); });

    /* Tilt a banknote and its ink changes colour. Move the pointer over a
       plate and the rosette does the same. */
    if (!still && window.matchMedia && matchMedia("(hover: hover)").matches) {
      [].forEach.call(document.querySelectorAll(".plate"), function (p) {
        p.addEventListener("pointermove", function (e) {
          var b = p.getBoundingClientRect();
          p.style.setProperty("--tilt", Math.round((e.clientX - b.left) / b.width * 100) + "%");
        });
        p.addEventListener("pointerleave", function () { p.style.removeProperty("--tilt"); });
      });
    }
  }
  window.GZEPlates = { paint: paint, draw: draw };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
