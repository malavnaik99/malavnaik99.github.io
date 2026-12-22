// Work page (/work/) only: type filters (kept in the address as ?type=), links to one card (/work/#<slug>) with a short highlight,
// "Copy link", "Surprise me", and J / K to move between projects.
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

    // The demos used to be on this page: links to them (#<slug>-try, #sandbox-…, #sql, with any settings) go to where they are now.
    var MOVED = { "moderation-classifier-try": "/labs/#sandbox-moderation", "sandbox-moderation": "/labs/#sandbox-moderation",
      "ask-the-dsa-try": "/labs/#sandbox-dsa", "sandbox-dsa": "/labs/#sandbox-dsa", "dublin-bikes-pipeline-try": "/labs/#sql", "sql": "/labs/#sql",
      "blog-automation-bot-try": "/projects/blog-automation-bot/#sandbox-automation", "sandbox-automation": "/projects/blog-automation-bot/#sandbox-automation" };

    // Go to one project: show it even if filtered out, and highlight it.
    function go(id, smooth) {
      if (MOVED[id]) { var to = MOVED[id].split("#"); location.replace(to[0] + location.search + "#" + to[1]); return; }
      var card = id && document.getElementById(id.replace(/-(results|screens)$/, ""));
      if (!card || !card.dataset.type) return;
      if (card.hidden) setFilter("all", true);
      card.scrollIntoView({ behavior: smooth && !still ? "smooth" : "auto", block: "start" });
      card.focus({ preventScroll: true });
      card.classList.add("flash");
      setTimeout(function () { card.classList.remove("flash"); }, 1600);
    }
    if (location.hash) go(decodeURIComponent(location.hash.slice(1)), false);
    window.addEventListener("hashchange", function () { go(decodeURIComponent(location.hash.slice(1)), true); });

    // "Surprise me": a random project from those shown.
    var last;
    document.querySelector("[data-surprise]").addEventListener("click", function () {
      var pool = visible().filter(function (c) { return c !== last || visible().length === 1; });
      if (!pool.length) return;
      last = pool[Math.floor(Math.random() * pool.length)];
      history.replaceState(history.state, "", "#" + last.id);
      go(last.id, true);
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
  }
  document.addEventListener("DOMContentLoaded", init);
})();
