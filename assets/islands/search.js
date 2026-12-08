// Site search island: loaded on first use, by the Ctrl+K dialog or the home page "Ask about my work" box.
// Searches /search.json, built by Jekyll from every post, project and page. The dialog also lists the page's commands
// (window.siteCommands: { t: title, k: kind, x: extra words, run: function }), such as "Switch theme", ahead of pages.
(function () {
  var items = null, loading = null, dlg, input, list, active = 0, shown = [];
  // Words in almost every question ("how do you…") that would match everything; ignored unless they are all there is.
  var STOP = " a an and are about can could did do does for from has have how i in is it me my of on or so tell the this to was what when where which who why with would you your ";

  function load() {
    return loading || (loading = fetch("/search.json").then(function (r) { return r.json(); }).then(function (d) { items = d; return d; }, function (e) { loading = null; throw e; }));
  }

  // Rank by how many query words each item contains; a word in the title counts double. Empty query: everything, in index order.
  function find(q, max, withCommands) {
    var pool = (withCommands && window.siteCommands || []).concat(items || []);
    if (!pool.length) return [];
    var words = q.toLowerCase().replace(/[^\w\s&+#.-]/g, " ").split(/\s+/).filter(Boolean);
    var useful = words.filter(function (w) { return STOP.indexOf(" " + w + " ") < 0; });
    if (useful.length) words = useful;
    if (!words.length) return pool.slice(0, max);
    return pool.map(function (it) {
      var t = it.t.toLowerCase(), hay = (t + " " + (it.d || "") + " " + it.k + " " + (it.x || "")).toLowerCase(), s = 0;
      words.forEach(function (w) { if (hay.indexOf(w) > -1) s += t.indexOf(w) > -1 ? 2 : 1; });
      return { it: it, s: s };
    }).filter(function (r) { return r.s > 0; })
      .sort(function (a, b) { return b.s - a.s; }) // stable sort: ties keep index order (newest posts first)
      .slice(0, max).map(function (r) { return r.it; });
  }

  function build() {
    dlg = document.createElement("dialog");
    dlg.className = "search-dialog";
    dlg.setAttribute("aria-label", "Search the site");
    dlg.innerHTML = '<form method="dialog"><label class="sr-only" for="search-q">Search posts, projects and pages</label>' +
      '<input id="search-q" type="search" placeholder="Search posts, projects and pages" autocomplete="off" role="combobox" aria-expanded="true" aria-controls="search-results">' +
      '<ul id="search-results" role="listbox"></ul><p class="search-hint">Enter to open · Esc to close</p></form>';
    document.body.appendChild(dlg);
    input = dlg.querySelector("input"); list = dlg.querySelector("ul");
    input.addEventListener("input", render);
    input.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); active = (active + (e.key === "ArrowDown" ? 1 : -1) + shown.length) % (shown.length || 1); mark(); }
      if (e.key === "Enter" && shown[active]) { e.preventDefault(); go(shown[active]); }
      // A search field's own Esc only clears the text; close the dialog in one press instead.
      if (e.key === "Escape") { e.preventDefault(); dlg.close(); }
    });
    dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
  }
  function go(it) {  // a command runs here (after the dialog closes, so it can move focus); a page opens
    if (!it.run) { location.href = it.u; return; }
    dlg.close(); it.run();
  }
  function render() {
    shown = find(input.value, 12, true);
    active = 0;
    list.innerHTML = "";
    shown.forEach(function (it, i) {
      // The option itself is what you click (no link inside: an option can't hold another control); the search box
      // keeps focus, and the arrow keys and Enter choose.
      var li = document.createElement("li");
      li.setAttribute("role", "option"); li.id = "sr-" + i;
      li.innerHTML = '<span class="sk"></span><span class="st"></span>';
      li.firstChild.textContent = it.k; li.lastChild.textContent = it.t;
      li.addEventListener("click", function () { go(it); });
      list.appendChild(li);
    });
    if (!shown.length) list.innerHTML = '<li class="search-empty">' + (items || !loading ? "No matches." : "Loading…") + "</li>";
    mark();
  }
  function mark() {
    Array.prototype.forEach.call(list.children, function (li, i) { li.setAttribute("aria-selected", i === active); });
    input.setAttribute("aria-activedescendant", shown.length ? "sr-" + active : "");
  }
  function open() {
    if (!dlg) build();
    input.placeholder = (window.siteCommands || []).length ? "Search the site or run a command" : "Search posts, projects and pages";
    dlg.showModal(); input.value = ""; render(); input.focus();
    load().then(render, function () { list.innerHTML = '<li class="search-empty">Search is unavailable right now.</li>'; });
  }

  window.siteSearch = { open: open, load: load, find: find };
})();
