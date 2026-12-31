/* Session 23 — which run are you in? Two widgets, wired by id; each guards on presence so
   the file is inert elsewhere.
     s23-pay   how a pay rise is funded, against the run you look at. It only repeats what he
               said each case does; the bar lengths are more/less, not measurements.
     s23-cars  the short-run model, with his numbers: 100 cars made, 150 wanted. Demand is
               a fixed part plus a share of income, and next period's output is this
               period's demand. */
(function () {
  "use strict";
  var row = function (label, width, cls, out) {
    return '<div class="w-bar-row"><span class="w-bar-label">' + label +
      '</span><div class="w-bar"><div class="w-bar-fill' + (cls ? " " + cls : "") +
      '" style="width:' + Math.max(0, Math.min(100, width)) + '%"></div></div><output>' + out + "</output></div>";
  };

  /* ── M1: who pays × which run ── */
  (function () {
    var root = document.getElementById("s23-pay"); if (!root) return;
    var how = "print", when = 0, q = function (s) { return root.querySelector(s); };
    var SAY = {
      cut: ["Nothing extra, in any run.", "This is only a transfer. A contractor would have spent this money. Now an employee does. The only difference is how much of it each of them spends."],
      borrow: ["Nothing much extra, in any run.", "The people who lend to the government are saving what they would have spent, and the employees spend it. Interest rates go up along the way."],
      print: [
        ["More cars, and no inflation yet.", "Prices haven't moved. Stocks run down, firms make more, more people earn, and they spend some of that too."],
        ["Some growth and some inflation.", "Prices that change every day have gone up. Wages and rents haven't, so firms can still afford to hire more people and take more space."],
        ["Only inflation.", "Every price has caught up, and the extra demand has gone with it. The economy makes what it could always make."]
      ]
    };
    /* [extra output, extra inflation] out of 100, for the picture only */
    var BAR = { cut: [[0, 0], [0, 0], [0, 0]], borrow: [[0, 0], [0, 0], [0, 0]], print: [[85, 0], [45, 45], [0, 85]] };
    var WORD = function (n) { return n === 0 ? "none" : n < 60 ? "some" : "more"; };
    function draw() {
      var s = how === "print" ? SAY.print[when] : SAY[how], b = BAR[how][when];
      root.querySelectorAll("[data-how] button").forEach(function (x) { x.setAttribute("aria-pressed", String(x.dataset.v === how)); });
      root.querySelectorAll("[data-when] button").forEach(function (x) { x.setAttribute("aria-pressed", String(+x.dataset.v === when)); });
      q("[data-rows]").innerHTML = row("Extra output", b[0], "", WORD(b[0])) + row("Extra inflation", b[1], "is-danger", WORD(b[1]));
      q("[data-verdict]").textContent = s[0]; q("[data-note]").textContent = s[1];
    }
    q("[data-how]").addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) { how = b.dataset.v; draw(); } });
    q("[data-when]").addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) { when = +b.dataset.v; draw(); } });
    draw();
  })();

  /* ── M2: a hundred cars ── */
  (function () {
    var root = document.getElementById("s23-cars"); if (!root) return;
    var q = function (s) { return root.querySelector(s); }, want = q("[data-want]"), share = q("[data-share]");
    function draw() {
      var z = +want.value, c = +share.value, fixed = z - c * 100, y = 100, made = [], stop = fixed / (1 - c), i;
      for (i = 0; i < 7; i++) { made.push(y); y = fixed + c * y; }
      var top = Math.max(100, stop) * 1.02;
      q("[data-want-l]").textContent = z + " cars"; q("[data-share-l]").textContent = Math.round(c * 100) + " paise in ₹1";
      q("[data-rows]").innerHTML = made.map(function (m, n) { return row(n ? "Round " + (n + 1) : "To begin with", m / top * 100, "", Math.round(m)); }).join("") + row("Where it stops", stop / top * 100, "is-warn", Math.round(stop));
      q("[data-verdict]").textContent = z === 100 ? "Nothing changes."
        : z > 100 ? "It keeps growing until " + Math.round(stop) + " cars."
        : "It keeps shrinking until " + Math.round(stop) + " cars.";
      q("[data-note]").innerHTML = (z > 100 ? "Demand starts " + (z - 100) + " cars ahead, so the first " + (z - 100) + " come out of stock. Refilling it is what sets the rest off. "
        : z === 100 ? "People want exactly what was made. " : z < 100 ? "Demand starts " + (100 - z) + " cars short, so " + (100 - z) + " are left unsold. Firms cut back, and people earn less. " : "")
        + "The bars show cars made in each round. <b>The more of each extra rupee people spend, the further it goes</b>, in either direction. He started from 100 cars made and 150 wanted. The share spent is our choice; he only said it has to be less than one.";
    }
    [want, share].forEach(function (x) { x.addEventListener("input", draw); }); draw();
  })();
})();
