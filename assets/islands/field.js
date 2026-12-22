// The home page's threshold field (_includes/home/field.html): move the slider, or drag on the field, and the squares
// recolour. The page already shows the starting picture; the counts come from the published test results (_data/home.json).
(function () {
  window.islands = window.islands || {};
  window.islands.field = function (box) {
    var steps = box.dataset.steps.split(",").map(function (s) { return s.split(" ").map(Number); }); // [threshold, flagged, of those toxic]
    var toxic = {}, svg = box.querySelector("svg"), input = box.querySelector("input"), out = box.querySelector("output");
    var ranks = box.dataset.toxic.split(" "), nums = box.querySelectorAll("dd");
    ranks.forEach(function (r) { toxic[r] = true; });
    // Rank 0 = highest score: 25 squares to a column, filled from the right.
    function square(r, inset) { var s = 20 - 2 * inset; return "M" + ((39 - Math.floor(r / 25)) * 20 + inset) + " " + (r % 25 * 20 + inset) + "h" + s + "v" + s + "h-" + s + "z"; }
    function draw() {
      var s = steps[+input.value], d = { hit: "", wrong: "", miss: "" }, x = (39 - Math.floor(s[1] / 25)) * 20;
      for (var r = 0; r < s[1]; r++) d[toxic[r] ? "hit" : "wrong"] += square(r, 3);
      ranks.forEach(function (r) { if (+r >= s[1]) d.miss += square(+r, 4); });
      d.cut = "M" + x + " 0V" + s[1] % 25 * 20 + "H" + (x + 20) + "V500";
      for (var k in d) svg.querySelector("." + k).setAttribute("d", d[k]);
      var n = [s[2], ranks.length - s[2], s[1] - s[2]];
      n.forEach(function (v, i) { nums[i].textContent = v; });
      out.textContent = s[0].toFixed(2);
      var words = n[0] + " of " + ranks.length + " toxic comments caught, " + n[1] + " missed, " + n[2] + " harmless ones flagged by mistake";
      input.setAttribute("aria-valuetext", s[0].toFixed(2) + ": " + words);
      svg.setAttribute("aria-label", "1,000 squares, one per comment, sorted by model score. At a threshold of " + s[0].toFixed(2) + ": " + words + ".");
    }
    input.addEventListener("input", draw);
    // Dragging on the field moves the line to the pointer: the step whose flagged count is nearest.
    function drag(e) {
      var b = svg.getBoundingClientRect(), want = (1 - (e.clientX - b.left) / b.width) * 1000, best = 0;
      steps.forEach(function (s, i) { if (Math.abs(s[1] - want) < Math.abs(steps[best][1] - want)) best = i; });
      input.value = best; draw();
    }
    // A mouse moves it at once. A finger moves it with a tap or a sideways drag, never by scrolling past (the browser
    // then takes the gesture over and sends pointercancel instead of pointerup).
    var from = null, moving = false;
    svg.addEventListener("pointerdown", function (e) { from = e; moving = e.pointerType === "mouse"; if (moving) { svg.setPointerCapture(e.pointerId); drag(e); } });
    svg.addEventListener("pointermove", function (e) {
      if (!from) return;
      var dx = Math.abs(e.clientX - from.clientX), dy = Math.abs(e.clientY - from.clientY);
      if (!moving && dx > 8 && dx > dy) moving = true;
      if (moving) drag(e);
    });
    svg.addEventListener("pointerup", function (e) { if (from && (moving || Math.abs(e.clientY - from.clientY) < 8)) drag(e); from = null; });
    svg.addEventListener("pointercancel", function () { from = null; });
    if (input.value !== input.defaultValue) draw(); // a browser that restored the slider's old position after Back
    else input.setAttribute("aria-valuetext", out.textContent);
  };
})();
