/* Session 22 — what India's growth is made of. Two widgets, wired by id; each guards on
   presence so the file is inert elsewhere. Figures are from the slides he showed in class
   on 28 November 2026:
     growth accounting, percentage points a year: India 2009–23 = 3.4 capital + 1.4 labour
       + 0.6 human capital + 0.5 productivity; productivity elsewhere: Japan 1955–73 2.2,
       Korea 1965–90 2.6, China 1978–2011 3.6
     investment, 2024–25, ₹ lakh crore: 100.65 invested, 42.54 worn out
   His arithmetic: 3 to 3.5 units of capital make one unit of output. GDP of ₹350 lakh crore
   is what his "₹15 lakh crore, 4 to 4.5%" implies. */
(function () {
  "use strict";
  var one = function (n) { return (Math.round(n * 10) / 10).toFixed(1); };
  var row = function (label, width, cls, out) {
    return '<div class="w-bar-row"><span class="w-bar-label">' + label +
      '</span><div class="w-bar"><div class="w-bar-fill' + (cls ? " " + cls : "") +
      '" style="width:' + Math.max(0, Math.min(100, width)) + '%"></div></div><output>' + out + "</output></div>";
  };
  /* buttons that set the slider, and light up when the slider stands on their value */
  function wire(root, slider, draw) {
    var btns = [].slice.call(root.querySelectorAll("[data-v]"));
    function go() { btns.forEach(function (b) { b.setAttribute("aria-pressed", String(+b.dataset.v === +slider.value)); }); draw(+slider.value); }
    btns.forEach(function (b) { b.addEventListener("click", function () { slider.value = b.dataset.v; go(); }); });
    slider.addEventListener("input", go); go();
  }

  /* ── M1: four pieces of growth, with the fourth one yours to change ── */
  (function () {
    var root = document.getElementById("s22-mix"); if (!root) return;
    var q = function (s) { return root.querySelector(s); };
    wire(root, q("[data-tfp]"), function (t) {
      var g = 3.4 + 1.4 + 0.6 + t, big = Math.pow(1 + g / 100, 20);
      q("[data-tfp-l]").textContent = one(t);
      q("[data-rows]").innerHTML = [["Capital", 3.4], ["Labour", 1.4], ["Human capital", 0.6]].map(function (p) { return row(p[0], p[1] / 9.4 * 100, "", one(p[1])); }).join("") + row("Productivity", t / 9.4 * 100, "is-warn", one(t)) + row("All four", g / 9.4 * 100, "", one(g) + "%");
      q("[data-verdict]").textContent = "In 20 years, " + one(big) + " times the size.";
      q("[data-note]").innerHTML = "<b>Arithmetic, not a forecast.</b> Capital, labour and human capital stay as they are in India's row. At the 5.9% in his table, 20 years makes the economy 3.1 times as big. With China's productivity it would be 5.6 times. The buttons use each country's fastest years. Real countries don't change one piece at a time: better productivity usually brings more investment with it.";
    });
  })();

  /* ── M2: investment, less what wears out ── */
  (function () {
    var root = document.getElementById("s22-net"); if (!root) return;
    var q = function (s) { return root.querySelector(s); }, IN = 100.65, GDP = 350, PER = 3.5;
    wire(root, q("[data-wear]"), function (w) {
      var worn = IN * w / 100, net = IN - worn, out = net / PER, g = out / GDP * 100;
      q("[data-wear-l]").textContent = w + "%";
      q("[data-rows]").innerHTML = row("Invested", 100, "", Math.round(IN)) + row("Wear and tear", w, "is-danger", Math.round(worn)) + row("New capital", 100 - w, "is-warn", Math.round(net));
      q("[data-verdict]").textContent = w === 100 ? "Nothing new is built." : one(g) + "% growth from new capital alone.";
      q("[data-note]").innerHTML = "In ₹ lakh crore, on what India invested in 2024–25. Every ₹3.5 of new capital makes ₹1 of output a year, his rule of thumb. We set that against GDP of ₹350 lakh crore, the size his own sum implies. He rounded: ₹50–60 lakh crore of new capital, about ₹15 lakh crore of output, 4 to 4.5% growth." + (w >= 75 ? " <b>This is where he says most countries are.</b> They invest, and nearly all of it goes into standing still." : "");
    });
  })();
})();
