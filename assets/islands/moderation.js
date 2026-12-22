// Moderation threshold sandbox: loaded only when a visitor opens it. Reads the precomputed sweep (real test-set results).
// Two forms: the full sandbox builds its own markup; the compact home-page demo (_includes/hero-demo.html) is already in
// the page, so only its numbers are filled in (no layout shift). A group row with data-g="all" shows the all-groups rate.
(function () {
  var pct = function (x) { return (x * 100).toFixed(1) + "%"; };
  var nice = function (g) { return g.replace(/_/g, " ").replace("homosexual gay or lesbian", "gay or lesbian").replace("psychiatric or mental illness", "psychiatric or mental illness"); };
  window.islands = window.islands || {};
  window.islands.moderation = function (box) {
    var built = !!box.querySelector("input[type=range]");
    if (!built) box.innerHTML = '<p class="small muted">Loading saved results…</p>';
    fetch(box.dataset.src).then(function (r) { return r.json(); }).then(function (d) {
      var s = d.sweep;
      if (!built) box.innerHTML =
        '<label class="slider"><span>Flag a comment when its toxicity score is at least <b class="mono" data-t></b></span>' +
        '<input type="range" min="0" max="' + (s.length - 1) + '" step="1"></label>' +
        '<p class="small muted presets">Jump to the two saved policies: <button type="button" class="btn small" data-go="0.22">send to review (0.22)</button> <button type="button" class="btn small" data-go="0.82">auto-action (0.82)</button></p>' +
        '<div class="meters">' +
        '<div class="meter"><span class="k">Precision</span><span class="v mono" data-v="precision"></span><span class="bar"><i data-b="precision"></i></span><span class="small muted">of flagged comments that really are toxic</span></div>' +
        '<div class="meter"><span class="k">Recall</span><span class="v mono" data-v="recall"></span><span class="bar"><i data-b="recall"></i></span><span class="small muted">of all toxic comments that get flagged</span></div>' +
        '<div class="meter"><span class="k">Flagged</span><span class="v mono" data-v="flagged"></span><span class="bar"><i data-b="flagged"></i></span><span class="small muted">of all comments: <b data-per1000></b> per 1,000 go to human review or automatic action</span></div>' +
        '</div>' +
        '<h4 class="groups-title">Harmless comments wrongly flagged, by group mentioned</h4>' +
        '<p class="small muted">Across all identity-labelled harmless comments: <b class="mono" data-all></b> (the thin line on each bar). Groups with at least 200 harmless test comments.</p>' +
        '<ul class="groups"></ul><p class="sr-only" role="status"></p>';
      var input = box.querySelector("input"), ul = box.querySelector(".groups");
      var card = box.closest(".sandbox-card"), st = card && window.sandboxState; // full sandbox: shareable threshold (?t=)
      input.max = s.length - 1; input.disabled = false;
      if (!ul.children.length) d.groups.forEach(function (g) {
        var li = document.createElement("li");
        li.innerHTML = '<span class="g"></span><span class="bar"><i></i><em class="avg"></em></span><span class="v mono"></span>';
        li.firstChild.textContent = nice(g); li.dataset.g = g; ul.appendChild(li);
      });
      function show(i) {
        var r = s[i], max = 0;
        box.querySelector("[data-t]").textContent = r.t.toFixed(2);
        input.setAttribute("aria-valuetext", "threshold " + r.t.toFixed(2));
        ["precision", "recall", "flagged"].forEach(function (k) {
          box.querySelector('[data-v="' + k + '"]').textContent = pct(r[k]);
          box.querySelector('[data-b="' + k + '"]').style.width = (r[k] * 100) + "%";
        });
        var per1000 = box.querySelector("[data-per1000]"), all = box.querySelector("[data-all]");
        if (per1000) per1000.textContent = Math.round(r.flagged * 1000);
        if (all) all.textContent = pct(r.fpr_all);
        var rate = function (li) { return li.dataset.g === "all" ? r.fpr_all : r.fpr[li.dataset.g]; };
        // Bars are scaled to the largest rate on show, so small rates at strict thresholds stay visible.
        Array.prototype.forEach.call(ul.children, function (li) { max = Math.max(max, rate(li)); });
        max = Math.max(max, r.fpr_all, 0.01);
        Array.prototype.forEach.call(ul.children, function (li) {
          var v = rate(li);
          li.querySelector("i").style.width = (v / max * 100) + "%";
          li.querySelector(".avg").style.left = (r.fpr_all / max * 100) + "%";
          li.querySelector(".v").textContent = pct(v);
        });
      }
      function goTo(t) { var i = s.findIndex(function (r) { return Math.abs(r.t - t) < 0.001; }); if (i < 0) return false; input.value = i; show(i); return true; }
      // Screen readers: one short summary when the visitor stops on a threshold (not on every pixel of a drag).
      function say() { var el = box.querySelector("[role=status]"), r = s[+input.value]; if (el) el.textContent = "At " + r.t.toFixed(2) + ": precision " + pct(r.precision) + ", recall " + pct(r.recall) + ", " + pct(r.flagged) + " of comments flagged."; }
      function remember() { if (st) st.set("t", s[+input.value].t.toFixed(2)); }
      input.addEventListener("input", function () { show(+input.value); remember(); });
      input.addEventListener("change", say);
      Array.prototype.forEach.call(box.querySelectorAll("[data-go]"), function (b) { b.addEventListener("click", function () { goTo(+b.dataset.go); remember(); say(); }); });
      if (!(st && goTo(parseFloat(st.get("t"))))) goTo(0.22);
      if (st) box.appendChild(st.link(card));
    }).catch(function () { box.innerHTML = '<p class="small muted">The saved results could not be loaded. Please try again later.</p>'; });
  };
})();
