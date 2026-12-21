// Work page (/work/) only: type filters (kept in the address as ?type=), links to one card (/work/#<slug>) with a short highlight,
// "Copy link", "Surprise me", J / K to move between projects, and the count-up numbers strip.
// Plain JavaScript, no libraries. Everything on the page is already in the HTML, so the page works without this file.
(function () {
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function init() {
    var empty = document.querySelector(".pfilter-empty");
    empty.innerHTML = 'No projects of this type yet. <button type="button" class="btn small" data-type-filter="all">Show all projects</button>';
    document.querySelector(".pfilter-wrap").hidden = false;
    var cards = $$("[data-type]"), filters = $$("[data-type-filter]");
    var status = document.getElementById("pfilter-status");
    var visible = function () { return cards.filter(function (c) { return !c.hidden; }); };

    // Filters: show only one type of project; the choice goes into the address so a filtered view can be shared.
    function setFilter(type, save) {
      if (!filters.some(function (f) { return f.dataset.typeFilter === type; })) type = "all";
      filters.forEach(function (f) { f.setAttribute("aria-pressed", f.dataset.typeFilter === type); });
      cards.forEach(function (c) { c.hidden = type !== "all" && c.dataset.type !== type; });
      $$(".pgroup").forEach(function (g) { g.hidden = !$$("[data-type]", g).some(function (c) { return !c.hidden; }); });
      var n = visible().length;
      empty.hidden = n > 0;
      status.textContent = type === "all" ? "" : n ? "Showing " + n + " of " + cards.length + " projects." : "";
      if (save) {
        var u = new URL(location.href);
        if (type === "all") u.searchParams.delete("type"); else u.searchParams.set("type", type);
        history.replaceState(history.state, "", u);
      }
    }
    filters.forEach(function (f) { f.addEventListener("click", function () { setFilter(f.dataset.typeFilter, true); }); });
    setFilter(new URLSearchParams(location.search).get("type") || "all", false);

    // Go to a card (or to a tab panel inside one, e.g. #<slug>-try): show it even if filtered out, open its tab, highlight it.
    function go(id, smooth) {
      var el = id && document.getElementById(id), card = el && el.closest("[data-type]");
      if (!card) return;
      if (card.hidden) setFilter("all", true);
      var panel = el.closest("[role=tabpanel]"), tab = panel && document.querySelector('[role=tab][aria-controls="' + panel.id + '"]');
      if (tab) tab.click(); // site.js's tab code shows the panel; a sandbox inside then loads (it waits until it's visible)
      el.scrollIntoView({ behavior: smooth && !still ? "smooth" : "auto", block: "start" });
      card.focus({ preventScroll: true });
      card.classList.add("flash");
      setTimeout(function () { card.classList.remove("flash"); }, 1600);
    }
    function goAndSave(id) { history.replaceState(history.state, "", "#" + id); go(id, true); }
    if (location.hash) go(decodeURIComponent(location.hash.slice(1)), false);
    window.addEventListener("hashchange", function () { go(decodeURIComponent(location.hash.slice(1)), true); });

    // "Try it" on a card with a sandbox opens its Try it tab instead of jumping to Labs; the icon box's links (data-go) jump to
    // their card. Done here, not by the browser, so a second click on the same link still scrolls and highlights.
    $$("[data-try], [data-go]").forEach(function (a) {
      a.addEventListener("click", function (e) { e.preventDefault(); goAndSave(a.getAttribute("href").slice(1)); });
    });

    // "Surprise me": a random project from those shown, with its demo open when it has one in the card.
    var last;
    var surprise = document.querySelector("[data-surprise]");
    if (surprise) surprise.addEventListener("click", function () {
      var pool = visible().filter(function (c) { return c !== last || visible().length === 1; });
      if (!pool.length) return;
      last = pool[Math.floor(Math.random() * pool.length)];
      goAndSave(document.getElementById(last.id + "-try") ? last.id + "-try" : last.id);
    });

    // "Copy link": the card's own address, without filters or sandbox settings.
    $$("[data-copy-card]").forEach(function (b) {
      var label = b.innerHTML;
      b.addEventListener("click", function () {
        var u = new URL(location.href); u.search = ""; u.hash = b.closest("[data-type]").id;
        var done = function (msg) { b.textContent = msg; setTimeout(function () { b.innerHTML = label; }, 2000); };
        if (!navigator.clipboard) return done("Copy not available");
        navigator.clipboard.writeText(u.href).then(function () { done("Link copied"); }, function () { done("Copy not available"); });
      });
    });

    // J / K: next / previous project. Ignored while typing, or with Ctrl, Alt or Cmd held.
    document.addEventListener("keydown", function (e) {
      var k = (e.key || "").toLowerCase(), t = e.target;
      if ((k !== "j" && k !== "k") || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      if (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || document.querySelector("dialog[open]")) return;
      // The current card is the last one whose top has reached the line just under the sticky header (html's scroll-padding-top).
      var list = visible(), cur = -1, line = (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) + 20;
      list.forEach(function (c, i) { if (c.getBoundingClientRect().top <= line) cur = i; });
      var next = list[k === "j" ? cur + 1 : Math.max(cur - 1, 0)];
      if (!next) return;
      e.preventDefault();
      next.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
      next.focus({ preventScroll: true });
    });

    // Numbers strip: count up from 0 the first time it's on screen. Skipped when the visitor has turned animations off.
    if (still || !window.IntersectionObserver) return;
    var watch = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        watch.unobserve(en.target);
        var el = en.target, end = +el.dataset.count, t0;
        if (!(end > 0)) return;
        (function step(now) {
          t0 = t0 || now;
          var p = Math.min((now - t0) / 1200, 1);
          el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))).toLocaleString("en-IE");
          if (p < 1) requestAnimationFrame(step);
        })(performance.now());
      });
    });
    $$("[data-count]").forEach(function (n) { watch.observe(n); });
  }
  // Wait until site.js has set up the tabs (it does so one turn after all deferred scripts have run).
  document.addEventListener("DOMContentLoaded", function () { setTimeout(init, 0); });
})();
