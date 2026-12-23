// India–EU trade guide (/india-eu-trade/): the sector direction switch and the Partner Finder.
// Everything it shows is already in the page: result cards are copied from the source lists and <template id="tr-pool">, built from
// _data/india_eu_trade/sources.json. Choices live in the address (?role=&sector=&need=) so results can be shared,
// bookmarked and reached with the back button. On phones, Share opens the phone's own share menu. No cookies, no storage, nothing sent anywhere.
// The ranking (trRank, trPick) is tested for every picker choice in every deploy: node scripts/trade_finder_test.js

// Ranking, on plain data so it can be tested without a browser. items: [{sectors:[], for:[{roles:[], needs:[]}]}], in data order.
// A place is never shown to the wrong kind of visitor, or for a sector it isn't made for (places for "all" sectors always may be).
var TR_MAX = 5, TR_FEW = 3;
function trFor(item, role) { return item.for.filter(function (b) { return b.roles.indexOf(role) >= 0; })[0]; }
function trRank(items, st) {
  var out = [];
  items.forEach(function (it, i) {
    var b = trFor(it, st.role);
    if (!b || (st.need && b.needs.indexOf(st.need) < 0)) return;
    var own = st.sector && it.sectors.indexOf(st.sector) >= 0;
    if (st.sector && !own && it.sectors.indexOf("all") < 0) return;
    // Made for the chosen sector first; with no sector chosen, places for every sector come before one sector's own.
    var score = (own ? 4 : it.sectors.indexOf("all") >= 0 ? 2 : 0) - (!st.need && b.needs.length === 1 && b.needs[0] === "fair" ? 1 : 0); // with "Anything", fairs come after the places that are open all year
    out.push({ score: score, i: i });
  });
  out.sort(function (a, b) { return b.score - a.score || a.i - b.i; });
  return out.slice(0, TR_MAX).map(function (x) { return x.i; });
}
// What to show: every place that fits, even if that's only one. If none does, a few general places for this visitor, and the page says so.
function trPick(items, st) {
  var picked = trRank(items, st), exact = picked.length;
  if (!exact) picked = trRank(items, { role: st.role, sector: st.sector, need: "" }).slice(0, TR_FEW);
  return { picked: picked, exact: exact };
}

if (typeof document !== "undefined") (function () {
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };

  // ---------- Sector cards: India → EU / EU → India ----------
  var sectors = $("[data-tr-sectors]");
  function showDir(dir) {
    if (!sectors || !$('[data-panel="' + dir + '"]', sectors)) return; // role pages show one direction only
    $$("[data-dir]", sectors).forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.dir === dir)); });
    $$("[data-panel]", sectors).forEach(function (p) { p.hidden = p.dataset.panel !== dir; });
    if (fsec) filterSec(fsec); // keep the chosen sector when the direction changes (the switch, or a Partner Finder visitor type)
  }
  // One sector at a time: its card(s) plus the "All" card stay; with no card of its own, a note says the "All" card covers it.
  var fsec = "";
  function filterSec(id) {
    fsec = id;
    $$("[data-fsec]", sectors).forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.fsec === id)); });
    var mine = 0;
    $$(".tr-cards > li", sectors).forEach(function (li) {
      var sec = li.dataset.sector || "out", show = !id || sec === "all" || sec === id;
      li.hidden = !show;
      if (id && sec === id && !li.closest("[hidden]")) mine++;
    });
    $(".tr-filter-none", sectors).hidden = !id || mine > 0;
  }
  if (sectors) {
    showDir(sectors.dataset.first);
    $$("[data-dir]", sectors).forEach(function (b) { b.addEventListener("click", function () { showDir(b.dataset.dir); }); });
    $$("[data-fsec]", sectors).forEach(function (b) { b.addEventListener("click", function () { filterSec(b.dataset.fsec); }); });
  }

  // ---------- Partner Finder ----------
  var finder = $("[data-tr-finder]");
  if (!finder) return;
  // Every source once, in sources.json order: the cards in the full lists, plus the ones only in #tr-pool.
  var seen = {}, pool = $$(".tr-role-list .tr-src").concat($$(".tr-src", $("#tr-pool", finder).content))
    .filter(function (c) { return !seen[c.dataset.id] && (seen[c.dataset.id] = true); })
    .sort(function (a, b) { return a.dataset.n - b.dataset.n; });
  var list = $(".tr-list", finder), msg = $(".tr-results-msg", finder), tools = $(".tr-tools", finder), more = $(".tr-share-more", finder);
  var chips = $$(".tr-chip", finder);
  // Phones: a "Show my results" button stays at the bottom of the screen while the results are out of sight.
  var jump = $(".tr-jump", finder), resultsInView = false;
  function showJump() { jump.hidden = !state.role || resultsInView || window.innerWidth > 960; }
  if ("IntersectionObserver" in window) new IntersectionObserver(function (e) { resultsInView = e[0].isIntersecting; showJump(); }).observe($("#tr-results"));
  window.addEventListener("resize", function () { showJump(); });
  var touched = {}; // steps the visitor has answered (sector and need start on "Any", which counts once tapped or shared)

  function valid(k, v) { return !v || !!chip(k, v); }
  // Each kind of visitor has its own list of needs: a buyer isn't asked whether they want buyers.
  function fits(role, need) { var c = role && chip("role", role); return !need || !c || c.dataset.needs.split(" ").indexOf(need) >= 0; }
  function chip(k, v) { return chips.filter(function (c) { return c.dataset.k === k && c.dataset.v === v; })[0]; }
  function chipText(k, v) { var c = chip(k, v), sm = c && $("small", c); return c ? c.textContent.replace(sm ? sm.textContent : "", "").trim() : ""; }

  function fromUrl() {
    var q = new URLSearchParams(location.search), st = {};
    ["role", "sector", "need"].forEach(function (k) { var v = q.get(k) || ""; st[k] = valid(k, v) ? v : ""; });
    if (!st.role && finder.dataset.role) st.role = finder.dataset.role;
    if (!fits(st.role, st.need)) st.need = ""; // an older shared link can ask for something this visitor is no longer offered
    ["role", "sector", "need"].forEach(function (k) { if (st[k]) touched[k] = true; });
    return st;
  }
  function toUrl(st) {
    var q = new URLSearchParams(location.search);
    ["role", "sector", "need"].forEach(function (k) { if (st[k]) q.set(k, st[k]); else q.delete(k); });
    var s = q.toString();
    return location.pathname + (s ? "?" + s : "") + "#finder";
  }

  var items = pool.map(function (c) { return { sectors: c.dataset.sectors.split(" "), for: $$("[data-for]", c).map(function (b) { return { roles: b.dataset.for.split(" "), needs: b.dataset.needs.split(" ") }; }) }; });

  function progress() {
    var keys = ["role", "sector", "need"], done = keys.filter(function (k) { return touched[k]; }).length;
    keys.forEach(function (k) { $('[data-step="' + k + '"]', finder).classList.toggle("tr-step-done", !!touched[k]); });
    $(".tr-progress-bar span", finder).style.width = (done / 3 * 100) + "%";
    $(".tr-progress-t", finder).textContent = done === 3 ? "All 3 steps done: your results are below" : "Step " + (keys.filter(function (k) { return !touched[k]; }).map(function (k) { return keys.indexOf(k) + 1; })[0]) + " of 3";
  }
  function render(st) {
    chips.forEach(function (c) {
      c.setAttribute("aria-pressed", String(c.dataset.v === st[c.dataset.k]));
      if (c.dataset.k === "need") c.hidden = !fits(st.role, c.dataset.v);
    });
    progress();
    list.textContent = "";
    if (!st.role) {
      msg.textContent = "Pick who you are to see the best places to start.";
      tools.hidden = true;
      return;
    }
    var res = trPick(items, st), exact = res.exact, picked = res.picked;
    var what = [chipText("role", st.role), st.sector ? chipText("sector", st.sector) : "", st.need ? chipText("need", st.need) : ""].filter(Boolean).join(" · ");
    var ours = picked.some(function (n) { return items[n].sectors.indexOf(st.sector) >= 0; });
    msg.textContent = exact ? (exact === 1 ? "One good place we know for this (" : exact + " places to start (") + what + ")" + (st.sector && !ours ? ". We don't know one made just for this sector:" : ":")
      : "We don't know a good place for this yet (" + what + "). These general ones can point you further:";
    picked.forEach(function (n, i) {
      var c = pool[n].cloneNode(true), own = st.sector && items[n].sectors.indexOf(st.sector) >= 0;
      $$("[data-for]", c).forEach(function (b) { b.hidden = b.dataset.for.split(" ").indexOf(st.role) < 0; });
      var why = document.createElement("p");
      why.className = "tr-why small";
      why.textContent = "Shown because: " + (own ? "made for " + chipText("sector", st.sector) : items[n].sectors[0] === "all" ? "not tied to one sector" : "made for " + chipText("sector", items[n].sectors[0]))
        + (st.need ? (exact ? " · helps with " : " · but not made for ") + chipText("need", st.need).toLowerCase() : "");
      c.insertBefore(why, $(".tr-src-head", c).nextSibling);
      if (!exact) c.classList.add("tr-broader");
      else if (i === 0 && exact > 1 && (own || !st.sector)) c.classList.add("tr-best");
      list.appendChild(c);
    });
    tools.hidden = false;
    jump.firstChild.textContent = picked.length === 1 ? "Show my result " : "Show my " + picked.length + " results ";
    var url = location.origin + toUrl(st).replace(/#finder$/, "");
    $("[data-tr-li]", finder).href = "https://www.linkedin.com/sharing/share-offsite/?url=" + encodeURIComponent(url);
    var role = chip("role", st.role);
    if (role && role.dataset.dir) showDir(role.dataset.dir);
  }

  // Phones (CSS, under 641px): one step at a time. cur is the step on show (3 = all done: only the results and a summary).
  // A shared link with a visitor type opens on the results. On wider screens every step shows and this changes nothing.
  var KEYS = ["role", "sector", "need"], NEXT = ["Next: your sector", "Next: what you need", "Show my results"], cur = 0;
  var back = $("[data-tr-back]", finder), nextBtn = $("[data-tr-next]", finder), picked = $("[data-tr-picked]", finder);
  function step(n) {
    cur = Math.max(0, Math.min(3, n));
    finder.dataset.cur = KEYS[cur] || "done";
    back.hidden = cur === 0;
    back.textContent = cur === 3 ? "Change my choices" : "← Back";
    nextBtn.hidden = cur === 3 || (cur === 0 && !state.role);
    nextBtn.textContent = NEXT[cur] || "";
    picked.textContent = KEYS.slice(0, cur).map(function (k) { return (state[k] ? chipText(k, state[k]) : (k === "sector" ? "Any sector" : "Anything")) + " ✓"; }).join(" · ");
  }
  function phone() { return window.innerWidth < 641; }
  function advance() {
    step(cur + 1);
    if (cur === 3) $("#tr-results").scrollIntoView({ block: "start" });
    else finder.scrollIntoView({ block: "start" });
  }
  back.addEventListener("click", function () { step(cur === 3 ? 0 : cur - 1); });
  nextBtn.addEventListener("click", advance);

  var state = fromUrl();
  render(state);
  showJump();
  step(state.role && location.search ? 3 : 0);
  chips.forEach(function (c) {
    c.addEventListener("click", function () {
      var next = { role: state.role, sector: state.sector, need: state.need };
      next[c.dataset.k] = c.dataset.v;
      if (!fits(next.role, next.need)) { next.need = ""; touched.need = false; }
      if (next.role === state.role && next.sector === state.sector && next.need === state.need) { if (phone() && KEYS[cur] === c.dataset.k) advance(); return; }
      state = next;
      touched[c.dataset.k] = true;
      history.pushState(state, "", toUrl(state));
      render(state);
      showJump();
      if (phone() && KEYS[cur] === c.dataset.k) { advance(); return; }
      // After the last step, bring the results into view if they're below the screen (phones).
      var res = $("#tr-results");
      if (c.dataset.k === "need" && state.role && res.getBoundingClientRect().top > window.innerHeight * 0.6)
        res.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    });
  });
  window.addEventListener("popstate", function () { state = fromUrl(); render(state); showJump(); step(state.role ? 3 : 0); });
  // "Find partners for …" on a sector card: keep the visitor's other choices, set the sector, go to the results.
  $$("[data-tr-lead]").forEach(function (a) {
    a.addEventListener("click", function (e) {
      if (!chip("sector", a.dataset.trLead)) return;
      e.preventDefault();
      state = { role: state.role, sector: a.dataset.trLead, need: state.need };
      touched.sector = true;
      history.pushState(state, "", toUrl(state));
      render(state);
      $("#finder").scrollIntoView();
    });
  });
  // The full lists below the picker are the answer without JavaScript; with it, the picker is, so fold them away.
  $$(".tr-role-list").forEach(function (d) { d.open = false; });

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
    $("[data-tr-date]", finder).textContent = ", saved " + new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
    window.print();
  });
  window.addEventListener("afterprint", function () { document.documentElement.classList.remove("tr-printing"); });
})();
