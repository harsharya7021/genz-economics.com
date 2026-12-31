/* exam.js — the professor's paper (/mock-exam/).
   The questions are already in the page. This deals them one at a time, marks
   them, remembers where you were, and draws the certificate at the end.
   Name and answers are kept in this browser only; nothing is sent anywhere. */
(function () {
  "use strict";
  var root = document.getElementById("exam");
  if (!root) return;
  /* this file sits in assets/js, so the pictures are next door */
  var PLATES = ((document.currentScript || {}).src || "/assets/js/exam.js").replace(/js\/exam\.js.*$/, "img/plates/");
  var KEY = "gze-paper-2603", SITE = "genz-economics.com/mock-exam";
  var qs = [].slice.call(root.querySelectorAll(".ex-q")), total = qs.length;
  var $ = function (s) { return root.querySelector(s); };
  var ticks = [].slice.call(root.querySelectorAll(".ex-ticks i"));
  var st = { a: {}, at: 0, name: "", pic: "" };
  try { var kept = JSON.parse(localStorage.getItem(KEY)); if (kept && kept.a) st = Object.assign(st, kept); } catch (e) {}
  function keep() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }

  function isRight(q, l) { return l === q.dataset.answer || (q.dataset.also || "").indexOf(l) > -1; }
  function done() { return qs.filter(function (q, i) { return st.a[i]; }).length; }
  function right() { return qs.filter(function (q, i) { return st.a[i] && isRight(q, st.a[i]); }).length; }

  /* Fetch an engraving only when its question comes up, and the next one early. */
  function ink(q) { var u = q && q.querySelector("use[data-href]"); if (u) { u.setAttribute("href", u.dataset.href); u.removeAttribute("data-href"); } }

  function mark(q, l) {
    var ok = isRight(q, l), his = q.dataset.answer;
    q.classList.add("is-done");
    [].forEach.call(q.querySelectorAll(".ex-opts button"), function (b) {
      var me = b.dataset.l === l, h = b.dataset.l === his;
      b.disabled = true; b.classList.toggle("is-mine", me); b.classList.toggle("is-his", h);
      b.querySelector(".ex-mark").textContent = me && h ? "Right" : h ? "His answer" : me ? (ok ? "Accepted too" : "Your answer") : "";
    });
    q.querySelector(".ex-right").textContent = l === his ? "Right." : ok ? "Right. He wanted " + his + ", and takes " + l + " as well." : "No. His answer is " + his + ".";
    if (!q.querySelector(".ex-why")) q.querySelector(".ex-right").textContent += " He gave no reason for this one.";
  }

  function bar() {
    $(".ex-count").textContent = "Question " + (st.at + 1) + " of " + total;
    $(".ex-score").textContent = done() ? right() + " right" : "";
    ticks.forEach(function (t, i) { t.className = (i === st.at ? "now " : "") + (st.a[i] ? (isRight(qs[i], st.a[i]) ? "yes" : "no") : ""); });
  }

  function top() { window.scrollTo({ top: Math.max(0, window.pageYOffset + root.getBoundingClientRect().top - 63), behavior: "instant" }); }

  function show(i, quiet) {
    st.at = Math.max(0, Math.min(total - 1, i)); keep();
    root.dataset.view = "paper";
    qs.forEach(function (q, k) { q.classList.toggle("is-now", k === st.at); });
    ink(qs[st.at]); setTimeout(function () { ink(qs[st.at + 1]); }, 400);
    bar(); top();
    if (!quiet) qs[st.at].querySelector(".ex-ask").focus({ preventScroll: true });
  }

  function answer(q, l) {
    var i = qs.indexOf(q); if (st.a[i]) return;
    st.a[i] = l; keep(); mark(q, l); bar();
    var n = q.querySelector("[data-next]");
    n.textContent = done() === total ? "See your marks" : "Next question";
    n.focus({ preventScroll: true });
    var b = q.querySelector(".ex-verdict").getBoundingClientRect();
    if (b.top > window.innerHeight - 140) window.scrollBy({ top: b.top - window.innerHeight * .55, behavior: "smooth" });
  }

  function next() {
    if (done() === total) return finish();
    var i = st.at; do { i = (i + 1) % total; } while (st.a[i]);
    show(i);
  }

  function again() { st.a = {}; st.at = 0; st.pic = ""; keep(); qs.forEach(function (q) { q.classList.remove("is-done"); [].forEach.call(q.querySelectorAll(".ex-opts button"), function (b) { b.disabled = false; b.className = ""; b.querySelector(".ex-mark").textContent = ""; }); }); show(0); }

  /* ── The certificate ─────────────────────────────────────── */
  var WORDS = "No,One,Two,Three,Four,Five,Six,Seven,Eight,Nine,Ten,Eleven,Twelve,Thirteen,Fourteen,Fifteen,Sixteen,Seventeen,Eighteen,Nineteen,Twenty".split(",");
  var pics = {};
  function picture(obj) {
    if (!pics[obj]) pics[obj] = fetch(PLATES + obj + ".svg").then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) {
      var v = /viewBox="0 0 (\d+) (\d+)"/.exec(t), w = +v[1], h = +v[2];
      t = t.replace("<svg ", '<svg width="' + w + '" height="' + h + '" ').replace(/var\(--plate-paper,[^)]*\)/g, "#FFFFFF").replace(/var\(--plate-ink,[^)]*\)/g, "#14207A");
      return new Promise(function (ok, no) { var im = new Image(); im.onload = function () { ok({ im: im, w: w, h: h }); }; im.onerror = no; im.src = URL.createObjectURL(new Blob([t], { type: "image/svg+xml" })); });
    });
    return pics[obj];
  }

  /* The border is one closed line, laid down many times with its phase shifted:
     the same idea as the rosettes, run round a rectangle. */
  function border(x, W, H, m, r, amp, waves, k, width) {
    var w = W - 2 * m - 2 * r, h = H - 2 * m - 2 * r, arc = Math.PI * r / 2, P = 2 * (w + h) + 4 * arc;
    var seg = [[w, m + r, m, 0], [arc, W - m - r, m + r, -90], [h, W - m, m + r, 90], [arc, W - m - r, H - m - r, 0], [w, W - m - r, H - m, 180], [arc, m + r, H - m - r, 90], [h, m, H - m - r, 270], [arc, m + r, m + r, 180]];
    function at(s) {
      for (var i = 0; i < 8; i++) {
        var g = seg[i]; if (s > g[0] && i < 7) { s -= g[0]; continue; }
        var a = g[3] * Math.PI / 180;
        if (i % 2) { var t = a + s / r; return [g[1] + r * Math.cos(t), g[2] + r * Math.sin(t), Math.cos(t), Math.sin(t)]; }
        return [g[1] + s * Math.cos(a), g[2] + s * Math.sin(a), Math.sin(a), -Math.cos(a)];
      }
    }
    x.lineWidth = width;
    for (var j = 0; j < k; j++) {
      var p = j / k * Math.PI * 2; x.beginPath();
      for (var s = 0; s <= P; s += 2.5) {
        var q = at(Math.min(s, P - .01)), u = s / P * Math.PI * 2 * waves, d = amp * (.72 * Math.cos(u + p) + .3 * Math.cos(2 * u - p));
        x[s ? "lineTo" : "moveTo"](q[0] + q[2] * d, q[1] + q[3] * d);
      }
      x.closePath(); x.stroke();
    }
  }

  function fit(x, t, max, size, face) { do { x.font = "400 " + size + "px " + face; size -= 2; } while (x.measureText(t).width > max && size > 24); }

  var job = 0;
  function draw() {
    var cv = $("canvas"), x = cv.getContext("2d"), W = cv.width, H = cv.height, me = ++job;
    var n = right(), serif = '"Reckless", Georgia, serif', sans = '"Inter", system-ui, sans-serif', ink = "#14207A", soft = "#586A75";
    var fonts = document.fonts && document.fonts.load ? Promise.all([document.fonts.load("400 60px Reckless"), document.fonts.load("400 24px Inter")]) : Promise.resolve();
    return Promise.all([picture(st.pic || "bell").catch(function () { return null; }), fonts.catch(function () {})]).then(function (got) {
      if (me !== job) return;
      var pic = got[0]; x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = "#FFFFFF"; x.fillRect(0, 0, W, H);
      var g = x.createLinearGradient(0, 0, W, H * .8); g.addColorStop(0, "#2FB79D"); g.addColorStop(.45, "#86C59A"); g.addColorStop(1, "#E2AE2E");
      x.strokeStyle = g; x.globalAlpha = .78;
      border(x, W, H, 58, 46, 27, 78, 13, .8);
      x.globalAlpha = 1; x.strokeStyle = ink; x.lineWidth = 1.4;
      border(x, W, H, 102, 22, 0, 1, 1, 1.4);
      /* rosettes: one behind the picture, a small one on each corner */
      function rosette(cx, cy, size, petals, lines, a, from, to) {
        var ros = window.GZEPlates.draw(size, petals, lines, .7), t = document.createElement("canvas"), y = t.getContext("2d");
        t.width = t.height = ros.width; y.drawImage(ros, 0, 0); y.globalCompositeOperation = "source-in";
        var h = y.createLinearGradient(0, 0, t.width, t.width * .5); h.addColorStop(0, from); if (from !== to) h.addColorStop(.4, "#86C59A"); h.addColorStop(1, to);
        y.fillStyle = h; y.fillRect(0, 0, t.width, t.width);
        x.globalAlpha = a; x.drawImage(t, cx - size / 2, cy - size / 2, size, size); x.globalAlpha = 1;
      }
      [[0, 0, "#2FB79D"], [1, 0, "#8FC48F"], [0, 1, "#8FC48F"], [1, 1, "#E2AE2E"]].forEach(function (c) {
        var a = c[0] ? W - 82 : 82, b = c[1] ? H - 82 : 82;
        x.fillStyle = "#FFFFFF"; x.beginPath(); x.arc(a, b, 71, 0, 7); x.fill(); rosette(a, b, 136, 12, 11, .95, c[2], c[2]);
      });
      var cy = 418; rosette(W / 2, cy, 500, total + 4, 26, .66, "#2FB79D", "#E2AE2E");
      if (pic) { var k = Math.min(300 / pic.h, 330 / pic.w); x.drawImage(pic.im, W / 2 - pic.w * k / 2, cy - pic.h * k / 2, pic.w * k, pic.h * k); }
      /* words */
      x.textAlign = "center"; x.fillStyle = ink; x.font = "400 34px " + serif; x.fillText("gen z\u2009·\u2009economics", W / 2, 158);
      x.fillStyle = soft; x.font = "400 27px " + serif; x.fillText("This is to certify that", W / 2, 724);
      var name = (st.name || "").trim(); x.fillStyle = ink; fit(x, name || "Your name here", 760, 78, serif); if (!name) x.globalAlpha = .28; x.fillText(name || "Your name here", W / 2, 812); x.globalAlpha = 1;
      x.strokeStyle = "#C9D3DA"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(170, 838); x.lineTo(W - 170, 838); x.stroke();
      x.fillStyle = soft; x.font = "400 27px " + serif; x.fillText("sat Prof. Tantri’s paper of March 2026 and scored", W / 2, 888);
      x.fillStyle = ink; x.font = "400 132px " + serif; x.fillText(n + "/" + total, W / 2, 1022);
      x.font = "400 34px " + serif; x.fillText(WORDS[n] + (n === 1 ? " mark only" : " marks only"), W / 2, 1078);
      x.fillStyle = soft; x.font = "400 27px " + serif;
      x.fillText("“Close the cheat sheet and open your mind.”", W / 2, 1140);
      x.font = "400 19px " + sans; x.fillText("A souvenir from " + SITE + ", not an ISB document", W / 2, 1204);
      cv.setAttribute("aria-label", "Certificate: " + (name || "your name") + " scored " + n + " out of " + total + " on Prof. Tantri's paper of March 2026.");
    });
  }

  function finish() {
    st.at = total - 1; keep(); root.dataset.view = "end"; top();
    var n = right(), won = [], seen = {};
    qs.forEach(function (q, i) { var o = q.dataset.obj; if (isRight(q, st.a[i]) && !seen[o]) { seen[o] = 1; won.push(o); } });
    if (won.indexOf(st.pic) < 0) st.pic = won.indexOf("dosa") > -1 ? "dosa" : won[0] || "";
    $("[data-result]").textContent = n + " out of " + total;
    $("[data-line]").textContent = n === total ? "Full marks." : "Full marks needs " + (total - n) + " more.";
    var pick = $("[data-pick]"), row = pick.querySelector("div"); pick.hidden = won.length < 2; row.textContent = "";
    won.forEach(function (o) {
      var b = document.createElement("button"), q = qs.filter(function (z) { return z.dataset.obj === o; })[0];
      b.type = "button"; b.setAttribute("aria-label", o); b.setAttribute("aria-pressed", String(o === st.pic));
      b.innerHTML = '<svg viewBox="' + q.querySelector(".plate-obj").getAttribute("viewBox") + '"><use href="' + PLATES + o + '.svg#p"/></svg>';
      b.addEventListener("click", function () { st.pic = o; keep(); [].forEach.call(row.children, function (c) { c.setAttribute("aria-pressed", String(c === b)); }); draw(); });
      row.appendChild(b);
    });
    var miss = $("[data-missed]"), ol = miss.querySelector("ol"); ol.textContent = ""; miss.hidden = n === total;
    qs.forEach(function (q, i) {
      if (isRight(q, st.a[i])) return;
      var li = document.createElement("li"), b = document.createElement("button"), s = document.createElement("b"), t = q.querySelector(".ex-story p"), txt = (t || q.querySelector(".ex-ask")).textContent;
      s.textContent = i + 1; b.type = "button"; b.appendChild(s); b.appendChild(document.createTextNode(txt.length > 74 ? txt.slice(0, txt.lastIndexOf(" ", 72)) + "…" : txt));
      b.addEventListener("click", function () { show(i); }); li.appendChild(b); ol.appendChild(li);
    });
    draw(); $("[data-result]").focus({ preventScroll: true });
  }

  function file() { return new Promise(function (ok) { draw().then(function () { $("canvas").toBlob(ok, "image/png"); }); }); }
  function say(t) { $(".ex-status").textContent = t; }
  function save() { file().then(function (b) { var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "tantri-paper-certificate.png"; document.body.appendChild(a); a.click(); a.remove(); say("Saved as tantri-paper-certificate.png."); }); }
  function share() {
    var text = "I got " + right() + " out of " + total + " on Prof. Tantri's paper. Try it: https://" + SITE + "/";
    file().then(function (b) {
      var f = new File([b], "tantri-paper-certificate.png", { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [f] })) return navigator.share({ files: [f], text: text }).catch(function () {});
      window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank", "noopener");
      say("WhatsApp opens with your score. Save the picture first if you want to send it too.");
    });
  }

  /* ── Wiring ──────────────────────────────────────────────── */
  qs.forEach(function (q, i) {
    if (st.a[i]) mark(q, st.a[i]);
    [].forEach.call(q.querySelectorAll(".ex-opts button"), function (b) { b.addEventListener("click", function () { answer(q, b.dataset.l); }); });
    q.querySelector("[data-next]").addEventListener("click", next);
  });
  $("[data-start]").addEventListener("click", function () { if (done() === total) finish(); else show(done() ? st.at : 0); });
  [].forEach.call(root.querySelectorAll("[data-again]"), function (b) { b.addEventListener("click", again); });
  $("[data-save]").addEventListener("click", save); $("[data-share]").addEventListener("click", share);
  var name = $("#exName"), wait; name.value = st.name;
  name.addEventListener("input", function () { st.name = name.value; keep(); clearTimeout(wait); wait = setTimeout(draw, 120); });
  document.addEventListener("keydown", function (e) {
    if (root.dataset.view !== "paper" || e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target.tagName || ""))) return;
    var q = qs[st.at], l = e.key.toUpperCase();
    if (/^[A-D]$/.test(l) && !st.a[st.at]) { e.preventDefault(); answer(q, l); }
  });
  /* "Challenge this answer" opens the site's feedback form with the question filled in. */
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-challenge]"); if (!b) return;
    setTimeout(function () { var m = document.querySelector(".fb-modal .fb-msg"), r = document.querySelector('.fb-modal input[value="feedback"]'); if (r) r.checked = true; if (m && !m.value) { m.value = "Question " + b.dataset.challenge + " on the professor's paper: "; m.setSelectionRange(m.value.length, m.value.length); } }, 60);
  });

  var had = done(); root.classList.add("is-live"); root.dataset.view = "cover";
  if (had) { $("[data-start]").textContent = had === total ? "See your marks" : "Carry on from question " + (st.at + 1); $(".ex-start [data-again]").hidden = false; }
})();
