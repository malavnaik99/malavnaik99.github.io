// India–EU trade guide (/india-eu-trade/): the sector direction switch and the Lead Finder.
// Everything it shows is already in the page: result cards are copied from <template id="tr-pool">, built from
// _data/india_eu_trade/sources.json. Choices live in the address (?role=&sector=&need=) so results can be shared,
// bookmarked and reached with the back button. No cookies, no storage, nothing sent anywhere.
(function () {
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };

  // ---------- Sector cards: India → EU / EU → India ----------
  var sectors = $("[data-tr-sectors]");
  function showDir(dir) {
    if (!sectors) return;
    $$("[data-dir]", sectors).forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.dir === dir)); });
    $$("[data-panel]", sectors).forEach(function (p) { p.hidden = p.dataset.panel !== dir; });
  }
  if (sectors) {
    showDir(sectors.dataset.first);
    $$("[data-dir]", sectors).forEach(function (b) { b.addEventListener("click", function () { showDir(b.dataset.dir); }); });
  }

  // ---------- Lead Finder ----------
  var finder = $("[data-tr-finder]");
  if (!finder) return;
  var pool = $$(".tr-src", $("#tr-pool", finder).content);
  var list = $(".tr-list", finder), msg = $(".tr-results-msg", finder), tools = $(".tr-tools", finder), more = $(".tr-share-more", finder);
  var chips = $$(".tr-chip", finder);
  var MAX = 5, MIN = 3;

  function valid(k, v) { return !v || !!chip(k, v); }
  function chip(k, v) { return chips.filter(function (c) { return c.dataset.k === k && c.dataset.v === v; })[0]; }
  function chipText(k, v) { var c = chip(k, v), sm = c && $("small", c); return c ? c.textContent.replace(sm ? sm.textContent : "", "").trim() : ""; }

  function fromUrl() {
    var q = new URLSearchParams(location.search), st = {};
    ["role", "sector", "need"].forEach(function (k) { var v = q.get(k) || ""; st[k] = valid(k, v) ? v : ""; });
    if (!st.role && finder.dataset.role) st.role = finder.dataset.role;
    return st;
  }
  function toUrl(st) {
    var q = new URLSearchParams(location.search);
    ["role", "sector", "need"].forEach(function (k) { if (st[k]) q.set(k, st[k]); else q.delete(k); });
    var s = q.toString();
    return location.pathname + (s ? "?" + s : "") + "#finder";
  }

  // Score each source for this visitor: wrong role never shows; a sector or need that doesn't match is left out
  // unless relaxed (the "closest broader matches" when nothing fits exactly).
  function rank(st, relaxSector, relaxNeed) {
    var out = [];
    pool.forEach(function (card, i) {
      var roles = card.dataset.roles.split(" "), secs = card.dataset.sectors.split(" "), needs = card.dataset.needs.split(" ");
      if (roles.indexOf(st.role) < 0) return;
      var sc = !st.sector ? 1 : secs.indexOf(st.sector) >= 0 ? 3 : secs.indexOf("all") >= 0 ? 1 : relaxSector ? 0 : -1;
      var nc = !st.need ? 1 : needs.indexOf(st.need) >= 0 ? 4 : relaxNeed ? 0 : -1;
      if (sc < 0 || nc < 0) return;
      var score = sc + nc - (!st.need && needs.length === 1 && needs[0] === "fair" ? 1 : 0); // fairs only lead when asked for
      out.push({ card: card, score: score, i: i });
    });
    out.sort(function (a, b) { return b.score - a.score || a.i - b.i; });
    return out.slice(0, MAX).map(function (x) { return x.card; });
  }

  function render(st) {
    chips.forEach(function (c) { c.setAttribute("aria-pressed", String(c.dataset.v === st[c.dataset.k])); });
    list.textContent = "";
    if (!st.role) {
      msg.textContent = "Pick who you are to see your best 3 to 5 places to start.";
      tools.hidden = true;
      return;
    }
    // Exact matches first; if there are fewer than 3, top up with the closest broader matches, marked as such.
    var picked = rank(st), exact = picked.length;
    [rank(st, true, false), rank(st, true, true)].forEach(function (more) {
      more.forEach(function (c) { if (picked.length < MIN && picked.indexOf(c) < 0) picked.push(c); });
    });
    var what = [chipText("role", st.role), st.sector ? chipText("sector", st.sector) : "", st.need ? chipText("need", st.need) : ""].filter(Boolean).join(" · ");
    msg.textContent = exact ? "Your best " + exact + " " + (exact === 1 ? "match" : "matches") + " (" + what + ")" + (picked.length > exact ? ", plus the closest broader ones:" : ":")
                            : "Nothing matches " + what + " exactly, so here are the closest broader matches:";
    picked.forEach(function (card, i) {
      var c = card.cloneNode(true);
      if (i >= exact) c.classList.add("tr-broader");
      list.appendChild(c);
    });
    tools.hidden = false;
    var url = location.origin + toUrl(st).replace(/#finder$/, "");
    $("[data-tr-wa]", finder).href = "https://wa.me/?text=" + encodeURIComponent("India–EU trade deal: where to find leads (" + what + ") " + url);
    $("[data-tr-li]", finder).href = "https://www.linkedin.com/sharing/share-offsite/?url=" + encodeURIComponent(url);
    var role = chip("role", st.role);
    if (role && role.dataset.dir) showDir(role.dataset.dir);
  }

  var state = fromUrl();
  render(state);
  chips.forEach(function (c) {
    c.addEventListener("click", function () {
      var next = { role: state.role, sector: state.sector, need: state.need };
      next[c.dataset.k] = c.dataset.v;
      if (next.role === state.role && next.sector === state.sector && next.need === state.need) return;
      state = next;
      history.pushState(state, "", toUrl(state));
      render(state);
    });
  });
  window.addEventListener("popstate", function () { state = fromUrl(); render(state); });

  // ---------- Share and Save as PDF ----------
  $("[data-tr-share]", finder).addEventListener("click", function () {
    var url = location.href.replace(/#.*$/, "");
    if (navigator.share) {
      navigator.share({ title: document.title, text: msg.textContent, url: url }).catch(function () {});
    } else {
      more.hidden = !more.hidden;
    }
  });
  $("[data-tr-copy]", finder).addEventListener("click", function () {
    var b = this, url = location.href.replace(/#.*$/, "");
    var done = function (t) { b.textContent = t; setTimeout(function () { b.textContent = "Copy link"; }, 2500); };
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { done("Link copied"); }, function () { done("Copy not available"); });
    else done("Copy not available");
  });
  $("[data-tr-print]", finder).addEventListener("click", function () {
    document.documentElement.classList.add("tr-printing");
    window.print();
  });
  window.addEventListener("afterprint", function () { document.documentElement.classList.remove("tr-printing"); });
})();
