// Theme, menu, tabs, the Ask box, copy buttons, blog filter, sandbox islands and the live pipeline readout.
// Vanilla JS; every word of content is already in the HTML, so the site works without it.
(function () {
  var root = document.documentElement;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  // The build version the page loaded this script with (?v=...); added to island scripts so a deploy never mixes old and new code.
  var V = (document.currentScript && document.currentScript.src.split("?")[1]) || "";
  var island = function (file) { return "/assets/islands/" + file + ".js" + (V ? "?" + V : ""); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };

  var themeBtn = $(".theme-btn");
  // Commands in the Ctrl+K dialog (assets/islands/search.js); page scripts such as cost-rental.js add their own.
  var commands = window.siteCommands = window.siteCommands || [];
  // The one theme controller, part 2 (part 1 is in the <head> of _layouts/default.html). The button is a toggle: "Dark theme",
  // pressed when dark is on. Until the visitor chooses, the site follows their system setting, also when it changes.
  if (themeBtn) {
    var sync = function () { themeBtn.setAttribute("aria-pressed", String(root.dataset.theme === "dark")); };
    var setTheme = function (t, save) {
      root.classList.add("theme-fade"); // a short fade (none with reduced motion), removed so it never slows other changes
      root.dataset.theme = t; sync();
      var bar = $('meta[name="theme-color"]'); if (bar) bar.content = bar.dataset[t]; // phone browser bar follows the theme
      if (save) try { localStorage.setItem("theme", t); } catch (e) {}
      setTimeout(function () { root.classList.remove("theme-fade"); }, 250);
    };
    sync();
    themeBtn.addEventListener("click", function () { setTheme(root.dataset.theme === "light" ? "dark" : "light", true); });
    var sys = window.matchMedia && matchMedia("(prefers-color-scheme: dark)");
    var chosen = function () { try { return localStorage.getItem("theme"); } catch (e) { return null; } };
    if (sys && sys.addEventListener) sys.addEventListener("change", function (e) { if (!chosen()) setTheme(e.matches ? "dark" : "light", false); });
    commands.push({ k: "Command", t: "Switch between dark and light theme", x: "mode colour color appearance", run: function () { themeBtn.click(); } });
  }

  // Language menu (_includes/lang-menu.html): works without this; here it closes on Escape or a click elsewhere, keeps the page's
  // "#..." part, and on Google Translate's copy of the site (*.translate.goog) leads back to the real address.
  var lang = $(".lang-menu");
  if (lang) {
    var langBtn = $("summary", lang), onGoogle = /\.translate\.goog$/.test(location.hostname);
    document.addEventListener("click", function (e) { if (lang.open && !lang.contains(e.target)) lang.open = false; });
    lang.addEventListener("keydown", function (e) { if (e.key === "Escape" && lang.open) { lang.open = false; langBtn.focus(); } });
    if (onGoogle) {
      $(".lang-full", lang).textContent = $(".lang-short", lang).textContent = "English";
      var back = $('a[lang="en"]', lang); back.removeAttribute("aria-current"); lang.open = false;
      // Malav's own spelling of his name is માલવ નાયક: correct Google's "નાઈક" wherever it translates the name.
      var fixName = function () {
        var walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), n;
        while ((n = walk.nextNode())) if (/નાઈક/.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(/નાઈક/g, "નાયક");
      };
      fixName();
      new MutationObserver(fixName).observe(document.body, { childList: true, subtree: true, characterData: true });
    }
    $$("a", lang).forEach(function (a) {
      a.addEventListener("click", function (e) {
        if (onGoogle && !a.hasAttribute("data-auto")) {  // Google rewrites links to stay in its copy
          e.preventDefault(); location.href = "https://malavnaik.com" + (a.lang === "en" ? "" : "/" + a.lang) + root.dataset.path + location.hash;
        } else if (a.hasAttribute("data-auto")) a.href = a.href.split("#")[0] + location.hash;
        else a.href = a.pathname + location.search + location.hash;  // the same place, bedrooms and budget in the rent tool
      });
      if (!a.hasAttribute("aria-current")) commands.push({ k: "Command", t: "Read this page in " + { en: "English", gu: "Gujarati", hi: "Hindi" }[a.lang] + " (" + a.firstChild.textContent.trim() + ")",
        x: "language translate", run: function () { a.click(); } });
    });
  }

  var menuBtn = $(".menu-btn"), nav = $("#site-nav"), brand = $(".brand");
  // Enlarged text can leave no room for the whole name: show the photo alone, never half a name. The button grows with the text, so watch it too.
  if (brand && menuBtn && window.ResizeObserver) {
    var fitName = function () { brand.classList.remove("brand-tight"); var n = $(".brand-name"); brand.classList.toggle("brand-tight", n.scrollWidth > n.clientWidth + 1); };
    var sizes = new ResizeObserver(fitName); sizes.observe(menuBtn); sizes.observe(brand.parentNode);
    if (document.fonts) document.fonts.ready.then(fitName);
  }
  if (menuBtn && nav) {
    // Phone menu: the button says "Close" while open; Escape, choosing a link or widening the window past the fold closes it.
    var setMenu = function (open) { nav.classList.toggle("open", open); menuBtn.setAttribute("aria-expanded", String(open)); menuBtn.textContent = open ? menuBtn.dataset.close : menuBtn.dataset.open; };
    menuBtn.addEventListener("click", function () { setMenu(!nav.classList.contains("open")); });
    nav.addEventListener("click", function (e) { if (e.target.closest("a")) setMenu(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && nav.classList.contains("open")) { setMenu(false); menuBtn.focus(); } });
    var wide = window.matchMedia && matchMedia("(min-width: 881px)"); // same fold as the CSS (.menu-btn shows below 881px)
    if (wide && wide.addEventListener) wide.addEventListener("change", function (e) { if (e.matches) setMenu(false); });
  }

  // Everything below waits one turn, so the browser can lay out and paint the page in between: two short tasks
  // instead of one long one keeps the page responsive while it loads (and Lighthouse's blocking time near zero).
  setTimeout(rest, 0);
  function rest() {
  // Section bars ([data-spy], on the permits and trade pages): mark the section on screen and keep its link in view.
  $$("[data-spy]").forEach(function (bar) {
    var links = $$("a", bar).filter(function (a) { return $(a.hash); }), parts = links.map(function (a) { return $(a.hash); }), current, waiting;
    function spy() {
      waiting = false;
      var line = bar.getBoundingClientRect().bottom + 120, i = -1, top = -Infinity;
      parts.forEach(function (s, n) { var t = s.getBoundingClientRect().top; if (t <= line && t > top) { i = n; top = t; } });  // the links needn't be in page order
      if (i < 0 && bar.dataset.spy === "first") i = 0;
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) i = parts.length - 1;
      if (links[i] === current) return;
      if (current) current.removeAttribute("aria-current");
      current = links[i]; if (!current) return;
      current.setAttribute("aria-current", "true");
      bar.scrollLeft = current.offsetLeft - (bar.clientWidth - current.offsetWidth) / 2;
    }
    addEventListener("scroll", function () { if (!waiting) { waiting = true; requestAnimationFrame(spy); } }, { passive: true }); spy();
  });

  // Toolkit constellation: label each node with the matching tool from its tab panel.
  $$(".constellation .area").forEach(function (g) {
    var tools = $$("#" + g.dataset.panel + " li");
    $$("text", g).forEach(function (t, i) { if (tools[i]) t.textContent = tools[i].textContent; });
  });

  // Toolkit tabs (WAI-ARIA tabs pattern: arrows, Home and End move between tabs).
  $$("[role=tablist]").forEach(function (list) {
    var tabs = $$("[role=tab]", list);
    function select(tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute("aria-selected", on);
        t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
      });
      $$(".constellation .area").forEach(function (g) { g.classList.toggle("on", g.dataset.panel === tab.getAttribute("aria-controls")); });
      if (focus) tab.focus();
    }
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { select(t); });
      t.addEventListener("keydown", function (e) {
        var n = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
        if (n === undefined) return;
        e.preventDefault();
        select(tabs[(n + tabs.length) % tabs.length], true);
      });
    });
  });

  // Search island (search.js): loaded once, on first use by the Ctrl+K dialog or the "Ask" box.
  var searchScript;
  function withSearch(cb) {
    if (window.siteSearch) return cb();
    if (!searchScript) { searchScript = document.createElement("script"); searchScript.src = island("search"); document.head.appendChild(searchScript); }
    searchScript.addEventListener("load", cb);
  }

  // "Ask about my work": example chips reveal their pre-written answer; typed questions search the site, results right under the box.
  var chips = $$("[data-answer]"), askInput = $("#ask-input"), askList = $("#ask-results"), askStatus = $("#ask-status");
  function clearAsk() { if (askList) { askList.innerHTML = ""; askStatus.textContent = ""; } }
  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      chips.forEach(function (c) {
        var on = c === chip && c.getAttribute("aria-expanded") !== "true";
        c.setAttribute("aria-expanded", on);
        document.getElementById(c.dataset.answer).hidden = !on;
      });
      clearAsk();
    });
  });
  function ask() {
    chips.forEach(function (c) { c.setAttribute("aria-expanded", false); document.getElementById(c.dataset.answer).hidden = true; });
    if (!askInput.value.trim()) return clearAsk();
    withSearch(function () {
      window.siteSearch.load().then(function () {
        var q = askInput.value.trim(), hits = q ? window.siteSearch.find(q, 5) : [];
        askList.innerHTML = "";
        hits.forEach(function (it) {
          var li = document.createElement("li"), a = document.createElement("a");
          a.href = it.u;
          a.innerHTML = '<span class="sk"></span><span class="st"></span><span class="sd"></span>';
          a.children[0].textContent = it.k; a.children[1].textContent = it.t; a.children[2].textContent = it.d || "";
          li.appendChild(a); askList.appendChild(li);
        });
        askStatus.textContent = !q ? "" : hits.length ? hits.length + (hits.length === 1 ? " page matches" : " pages match") + " your question:" : "Nothing matches those words yet. Try other words, or one of the example questions.";
      }, function () { askStatus.textContent = "Search is unavailable right now. Try one of the example questions."; });
    });
  }
  var askForm = $("#ask-form");
  if (askForm && askList) {
    askForm.addEventListener("submit", function (e) { e.preventDefault(); ask(); });
    askInput.addEventListener("input", ask);
  }

  // Copy buttons on code blocks, and "Copy link" on posts.
  function copyButton(label, getText, cls) {
    var b = document.createElement("button");
    b.type = "button"; b.className = cls; b.textContent = label;
    b.addEventListener("click", function () {
      if (!navigator.clipboard) return;
      navigator.clipboard.writeText(getText()).then(function () {
        b.textContent = "Copied"; setTimeout(function () { b.textContent = label; }, 1500);
      }, function () { b.textContent = "Copy not available"; setTimeout(function () { b.textContent = label; }, 2500); });
    });
    return b;
  }
  $$(".prose pre").forEach(function (pre) {
    pre.appendChild(copyButton("Copy", function () { var c = $("code", pre); return (c || pre).innerText; }, "copy-btn"));
  });
  var shareCopy = $("[data-copy-link]");
  if (shareCopy) shareCopy.replaceWith(copyButton("Copy link", function () { return location.href.split("#")[0]; }, "btn small"));

  // Blog index: filter by series.
  var filters = $$("[data-filter]");
  filters.forEach(function (btn) {
    btn.addEventListener("click", function () {
      filters.forEach(function (b) { b.setAttribute("aria-pressed", b === btn); });
      $$("[data-series]").forEach(function (card) {
        card.hidden = btn.dataset.filter !== "all" && card.dataset.series !== btn.dataset.filter;
      });
      $$("[data-year]").forEach(function (y) { y.hidden = !$("[data-series]:not([hidden])", y); });
    });
  });

  // "What people say" (_includes/testimonials.html): Previous / Next scroll the row one quote at a time; the project filter
  // hides other projects' quotes. No autoplay, so nothing moves unless the visitor asks.
  $$("[data-quotes]").forEach(function (box) {
    var row = $(".quotes-row", box), qf = $$("[data-quote-filter]", box);
    $$("[data-quote-step]", box).forEach(function (b) {
      b.addEventListener("click", function () {
        var card = $("li:not([hidden])", row);
        row.scrollBy({ left: +b.dataset.quoteStep * (card ? card.offsetWidth + 16 : row.clientWidth), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      });
    });
    qf.forEach(function (b) {
      b.addEventListener("click", function () {
        qf.forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
        $$("li", row).forEach(function (li) { li.hidden = b.dataset.quoteFilter !== "all" && li.dataset.project !== b.dataset.quoteFilter; });
        row.scrollLeft = 0;
      });
    });
  });

  // Automation Lab sandbox: replay the CSS animation of the approval flow.
  $$("[data-play-flow]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var flow = btn.closest(".sandbox-card").querySelector(".flow-anim");
      flow.classList.remove("playing"); void flow.offsetWidth; flow.classList.add("playing");
    });
  });

  // Shareable sandbox links: a full sandbox (one inside a .sandbox-card) keeps its state in the page address
  // (?t= threshold, ?q= question, ?sql= query), so "Copy link" reopens it exactly as it was. Only visitor actions write it.
  window.sandboxState = {
    get: function (k) { try { return new URLSearchParams(location.search).get(k); } catch (e) { return null; } },
    set: function (k, v) { try { var u = new URL(location.href); u.searchParams.set(k, v); history.replaceState(history.state, "", u); } catch (e) {} },
    link: function (card) {
      var b = copyButton("Copy link to this view", function () { var u = new URL(location.href); u.hash = card.id; return u.href; }, "btn small share-link");
      var p = document.createElement("p"); p.className = "share"; p.appendChild(b); return p;
    }
  };

  // Sandboxes are islands: each one's code loads when it comes into view (or its button is pressed), never before.
  // On the home page they sit in closed rows, so they open when the visitor expands the row.
  function openIsland(box) {
    if (box.dataset.opened) return;
    box.dataset.opened = "1";
    var name = box.dataset.island, btn = $("[data-island-load]", box);
    if (btn) btn.disabled = true;
    var run = function () { window.islands[name](box); };
    if (window.islands && window.islands[name]) return run();
    var sc = document.createElement("script");
    sc.src = island(box.dataset.islandFile || name); // data-island-file: an island kept in another island's file
    sc.onload = run;
    document.head.appendChild(sc);
  }
  var islandBoxes = $$("[data-island]");
  islandBoxes.forEach(function (box) {
    var btn = $("[data-island-load]", box);
    if (btn) btn.addEventListener("click", function () { openIsland(box); });
  });
  if (window.IntersectionObserver) {
    var islandWatch = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { islandWatch.unobserve(e.target); openIsland(e.target); } });
    }, { rootMargin: "200px 0px" });
    islandBoxes.forEach(function (box) { islandWatch.observe(box); });
  }

  // Scrollable tables in posts: make them reachable with the Tab key so keyboard users can scroll them.
  // shortcut: checked once at load, not on resize; fine because tables only overflow on narrow screens, which rarely change width.
  $$(".prose table").forEach(function (t) { if (t.scrollWidth > t.clientWidth) t.tabIndex = 0; });

  // Ctrl+K (or the search button) opens the search dialog.
  function openSearch() { withSearch(function () { window.siteSearch.open(); }); }
  var searchBtn = $(".search-btn");
  if (searchBtn) searchBtn.addEventListener("click", openSearch);
  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openSearch(); }
  });

  // Runs fn once, when el is within about a screen of the visitor (or at once in a browser that can't tell).
  function near(el, fn) {
    if (!window.IntersectionObserver) return fn();
    new IntersectionObserver(function (entries, o) { if (entries.some(function (e) { return e.isIntersecting; })) { o.disconnect(); fn(); } }, { rootMargin: "800px 0px" }).observe(el);
  }

  // Home page bike map: hero-map.js (outlines, labels, explore mode) then sky.js (the stations, data about 25 KB). It
  // loads when the visitor gets near it, or at once for "Explore the live map" and malavnaik.com/#live-map: the street
  // map then opens as soon as it is ready.
  var skyBar = $("[data-sky]");
  if (skyBar && window.fetch) {
    var started = false, openNow = null;
    var add = function (file, done) { var sc = document.createElement("script"); sc.src = island(file); sc.onload = done; document.head.appendChild(sc); return sc; };
    var go = function () {
      if (started) return;
      started = true;
      add("hero-map", function () {
        var map = window.islands.heroMap(skyBar);
        if (openNow) openNow.click();
        add("sky", function () { window.islands.sky(skyBar, map); }).onerror = function () { map.status(null); };
      });
    };
    $$("[data-explore-open]").forEach(function (el) {
      el.addEventListener("click", function (e) { if (!started) { e.preventDefault(); openNow = el; go(); } });
    });
    if (location.hash === "#live-map") { openNow = $("[data-explore-open]", skyBar); go(); }
    near(skyBar.closest("[data-sky-root]"), go);
  }

  // Receipt cards (proof strip): one open at a time; Esc closes it and puts focus back on its number; a click elsewhere closes it.
  var receipts = $$("details.receipt");
  receipts.forEach(function (d) {
    d.addEventListener("toggle", function () { if (d.open) receipts.forEach(function (o) { if (o !== d) o.open = false; }); });
  });
  document.addEventListener("keydown", function (e) {
    var open = e.key === "Escape" && document.activeElement && document.activeElement.closest && document.activeElement.closest("details.receipt[open]");
    if (open) { open.open = false; open.querySelector("summary").focus(); }
  });
  document.addEventListener("click", function (e) {
    receipts.forEach(function (d) { if (d.open && !d.contains(e.target)) d.open = false; });
  });

  // Live signals ticker: a tap or click pauses and resumes it (hover pauses it too, in CSS).
  var ticker = $(".ticker");
  if (ticker) ticker.addEventListener("click", function () { ticker.classList.toggle("paused"); });

  // Live pipeline readout: the latest successful run of the public Dublin bikes collector on GitHub Actions.
  // Without an answer within 4 seconds, the page keeps saying "runs every 15 min" and claims nothing live.
  var live = $$("[data-pipeline]");
  if (live.length && window.fetch && window.AbortController) near(live[0], function () {
    var ctl = new AbortController();
    setTimeout(function () { ctl.abort(); }, 4000);
    fetch("https://api.github.com/repos/malavnaik99/dublin-data-pipeline/actions/workflows/ingest.yml/runs?per_page=1&status=success", { signal: ctl.signal })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        var run = d && d.workflow_runs && d.workflow_runs[0];
        if (!run) return;
        var mins = Math.max(0, Math.round((Date.now() - Date.parse(run.updated_at)) / 60000));
        if (mins > 60) return; // more than a few missed runs: don't call it live
        live.forEach(function (el) {
          el.classList.add("is-live");
          $(".status", el).textContent = "live · last run " + (mins < 1 ? "just now" : mins + " min ago");
        });
      })
      .catch(function () {});
  });
  }
})();
