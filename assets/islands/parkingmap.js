// Free Parking Ireland (/free-parking/ and /free-parking/dublin/). Opened by assets/site.js when the box scrolls into view.
// Three modes: Parking (the nearest car parks of the kinds ticked, those with no charge at the start), and Sunrise and Sunset
// (free car parks next to a viewpoint or beach; views that OpenStreetMap records as facing that way come first).
// Car parks with no charge where nobody recorded who may park ("check") always come in their own group, after the rest.
// Sunrise and sunset times and directions come from assets/sun.js, worked out in the browser.
// The street map (Leaflet, pinned in assets/vendor) and its map pictures load only after the visitor has agreed once.
// "Near me" asks for the location only after a tap; it stays in the browser and is never sent or stored.
// Every name from the data is set with textContent, never read as HTML.
(function () {
  var VENDOR = "/assets/vendor/leaflet-1.9.4/", PAGE = 10, MAX_KM = 25, SCENIC_KM = 40, FACING_KM = 15, BAYS_KM = 5;
  var ON = { "free": 1, "free-limited": 1, "check": 1 }; // the kinds with no charge: ticked at the start, and the only ones the sun modes use
  var OSM_TYPE = { n: "node", w: "way", r: "relation" };
  var APPLE = /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent); // iPads report themselves as Macintosh
  var START = { y: 53.4239, x: -7.9407, name: "Athlone" }; // the sun panel's place until the visitor picks one
  var SHORT = { "free": "Free", "free-limited": "Free, time-limited", "check": "Check who may park", "conditional": "Free at some times", "paid": "Paid",
    "customers": "Customers only", "permit": "Permit holders only", "park-ride": "Park & Ride", "accessible": "Accessible bay" };
  var CHIP = { "free": "free", "free-limited": "free", "check": "warn", "conditional": "warn", "accessible": "free" };
  // The filters' words, and each kind's mark: a letter or shape beside the words, so colour is never the only sign.
  var FILTER = { "free": "Free", "free-limited": "Free, time-limited", "check": "Check who may park", "conditional": "Free at some times", "paid": "Paid",
    "customers": "Customers", "permit": "Permit", "park-ride": "Park & Ride", "accessible": "Accessible bays" };
  var MARK = { "free": "P", "free-limited": '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>', "check": "?", "conditional": 'P<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>',
    "paid": "\u20ac", "customers": '<svg viewBox="0 0 24 24"><path d="M5 8h14l1 13H4zM8 8a4 4 0 0 1 8 0"/></svg>', "permit": '<svg viewBox="0 0 24 24"><path d="M3 6h18v12H3zM7 11h5M7 14h8"/></svg>', "park-ride": "P+R",
    "accessible": '<svg viewBox="0 0 24 24"><circle cx="11" cy="4" r="2"/><path d="M11 8v6h5l3 6M9 12a5 5 0 1 0 6 7"/></svg>' };
  var EVENT = { rise: "sunrise", set: "sunset" };
  // Icons: fixed markup written here, never data.
  var ICON = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    near: '<circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/><circle cx="12" cy="12" r="8"/>',
    park: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M10 17V7.5h3a2.75 2.75 0 0 1 0 5.5h-3"/>',
    rise: '<path d="M3 19h18M7 19a5 5 0 0 1 10 0M12 4v6M9 7l3-3 3 3"/>',
    set: '<path d="M3 19h18M7 19a5 5 0 0 1 10 0M12 10V4M9 7l3 3 3-3"/>',
  };
  function icon(name) { return '<svg class="pk-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + ICON[name] + "</svg>"; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function script(src) {
    return new Promise(function (ok, fail) { var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = fail; document.head.appendChild(s); });
  }
  function km(a, b, y, x) { var dy = a - y, dx = (b - x) * Math.cos(y * Math.PI / 180); return 111.32 * Math.sqrt(dy * dy + dx * dx); }
  function month(d) { return new Date(d.slice(0, 7) + "-15T12:00:00Z").toLocaleDateString("en-IE", { month: "short", year: "numeric", timeZone: "Europe/Dublin" }); }
  function dist(k) { return k < 1 ? Math.round(k * 1000 / 50) * 50 + " m" : k.toFixed(1) + " km"; }
  var RANK = { city: 0, town: 1, suburb: 2, village: 3, island: 4, station: 5, beach: 6, sight: 7, viewpoint: 8 };
  // A name the way people type it: no fadas, capitals or punctuation, "st" for "saint". Same as fold() in scripts/parking_build.py.
  function fold(t) {
    return t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/['\u2019]/g, "").replace(/[^a-z0-9]+/g, " ").trim().replace(/\bsaint\b/g, "st");
  }
  // Places that share a name ("Blackrock" in Dublin and in Cork) get the nearest other town as a hint: "Blackrock (near Cork)".
  // Each place comes out as {name, y, x, kind, keys}: keys are the folded names it answers to, its Irish or English one included.
  // shortcut: two same-named places near the same town still look alike; add the county to places if people report it.
  function label(places) {
    var count = {}, towns = places.filter(function (p) { return p[3] === "city" || p[3] === "town"; });
    places.forEach(function (p) { count[p[0]] = (count[p[0]] || 0) + 1; });
    return places.map(function (p) {
      var name = p[0], best = null, bk = Infinity;
      if (count[name] > 1) {
        towns.forEach(function (t) { var k = km(t[1], t[2], p[1], p[2]); if (t[0] !== name && k < bk) { bk = k; best = t; } });
        if (best) name += " (near " + best[0] + ")";
      }
      return { name: name, raw: p[0], y: p[1], x: p[2], kind: p[3], keys: [p[0]].concat(p[0].split("/"), (p[4] || "").split("/"), name).map(fold).filter(Boolean) };
    });
  }
  // The places that match what was typed, best first: the whole name, then its start, then a word's start inside it.
  // "Cork city" and "Co. Kerry" style endings are ignored when nothing matches with them.
  function findPlaces(places, q) {
    q = fold(q);
    if (!q) return [];
    var tests = [function (n) { return n === q; }, function (n) { return n.indexOf(q) === 0; }, function (n) { return (" " + n).indexOf(" " + q) > 0; }];
    for (var t = 0; t < tests.length; t++) {
      var hits = places.filter(function (p) { return p.keys.some(tests[t]); });
      if (hits.length) return hits.sort(function (a, b) { return RANK[a.kind] - RANK[b.kind]; });
    }
    var bare = q.replace(/ (city|town|village|beach|station)( centre| center)?$| (centre|center)$/, "");
    return bare !== q ? findPlaces(places, bare) : [];
  }
  // For a search with no match: up to three places whose names are a slip or two away, or that share a word with it.
  function closest(places, q) {
    q = fold(q);
    var words = q.split(" ").filter(function (w) { return w.length > 3; }), limit = q.length > 6 ? 2 : 1, seen = {};
    return places.map(function (p) {
      return { p: p, d: Math.min.apply(null, p.keys.map(function (k) {
        return Math.abs(k.length - q.length) <= limit && slips(k, q) <= limit ? slips(k, q) : words.indexOf(k) >= 0 ? 3 : 9;
      })) };
    }).filter(function (r) { return r.d < 9 && !seen[r.p.name] && (seen[r.p.name] = 1); })
      .sort(function (a, b) { return a.d - b.d || RANK[a.p.kind] - RANK[b.p.kind]; }).slice(0, 3).map(function (r) { return r.p; });
  }
  // How many letters have to be added, dropped or changed to turn one name into the other.
  function slips(a, b) {
    var row = [], i, j, left, up;
    for (j = 0; j <= b.length; j++) row[j] = j;
    for (i = 1; i <= a.length; i++) {
      left = i;
      for (j = 1; j <= b.length; j++) { up = Math.min(row[j] + 1, left + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row[j - 1] = left; left = up; }
      row[b.length] = left;
    }
    return row[b.length];
  }
  // Which way a view looks, in words: the middle of its first recorded range ("west"), or "all round".
  function looks(ranges) {
    var r = ranges[0];
    if (r[0] === 0 && r[1] === 360) return "all round";
    return window.Sun.compass(r[0] + ((r[1] - r[0] + 360) % 360) / 2);
  }

  window.islands = window.islands || {};
  window.islands.parkingmap = function (box) {
    var spots = [], places = [], sets = [], built = "", here = null, shown = [], limit = PAGE, picked = -1, asking = 0, viewed = false;
    var map = null, layer = null, marks = [], sun = null, wide = window.matchMedia("(min-width: 960px)");
    box.innerHTML =
      '<form class="pk-search" role="search" novalidate>' +
      '<label class="sr-only" for="pk-place">Town, beach, station or sight</label>' +
      '<div class="pk-field">' + icon("search") + '<input id="pk-place" type="text" list="pk-places" autocomplete="off" placeholder="Where to?" disabled>' +
      '<button class="btn btn-accent" type="submit" disabled>Find</button></div>' +
      '<datalist id="pk-places"></datalist>' +
      '<button class="btn pk-near" type="button" data-near disabled>' + icon("near") + '<span>Use my location <small>stays on your device</small></span></button></form>' +
      '<div class="pk-choices" role="group" aria-label="Other places that match" data-choices hidden></div>' +
      '<div class="pk-bar2"><fieldset class="pk-modes"><legend class="sr-only">Show</legend>' +
      '<label><input type="radio" name="pk-mode" value="park" checked><span>' + icon("park") + "Parking</span></label>" +
      '<label><input type="radio" name="pk-mode" value="rise"><span>' + icon("rise") + "Sunrise</span></label>" +
      '<label><input type="radio" name="pk-mode" value="set"><span>' + icon("set") + "Sunset</span></label></fieldset>" +
      '<div class="pk-views" role="group" aria-label="How to show the results"><button type="button" data-view="list" aria-pressed="true" disabled>List</button>' +
      '<button type="button" data-view="map" aria-pressed="false" disabled>Map</button></div></div>' +
      '<details class="pk-more" data-more><summary>Filters <span data-count></span></summary><div class="pk-filters"><fieldset class="pk-cats"><legend class="sr-only">Kinds of parking to show</legend></fieldset>' +
      '<button class="pk-link" type="button" data-reset hidden>Reset</button></div></details>' +
      '<p class="pk-sky" data-sky hidden></p>' +
      '<p class="pk-cover" data-cover hidden></p>' +
      '<div class="pk-results"><div class="pk-listcol">' +
      '<p class="pk-status" role="status" data-status>Loading the parking data…</p>' +
      '<div class="pk-list" data-list></div>' +
      '<p class="pk-foot" data-foot hidden><button class="btn" type="button" data-next>Show 10 more</button><button class="pk-link" type="button" data-copy>Copy a link to this search</button></p></div>' +
      '<div class="pk-mapcol" data-mapbox hidden></div></div>';
    function $(s) { return box.querySelector(s); }
    var form = $("form"), input = $("#pk-place"), cats = $(".pk-cats"), status = $("[data-status]"), list = $("[data-list]"), skyBox = $("[data-sky]");
    var mapBox = $("[data-mapbox]"), near = $("[data-near]"), more = $("[data-more]"), cover = $("[data-cover]"), choices = $("[data-choices]");
    var foot = $("[data-foot]"), next = $("[data-next]"), reset = $("[data-reset]"), copy = $("[data-copy]");

    // On a wide screen the filters are always open; on a phone they open in place.
    function fit() { more.open = wide.matches; if (map) map.invalidateSize(); }
    wide.addEventListener("change", fit); fit();

    // The filters are drawn before the data arrives, so nothing jumps when it does.
    Object.keys(FILTER).forEach(function (c) {
      var lab = el("label", "pk-cat"), tick = el("input");
      tick.type = "checkbox"; tick.id = "pk-c-" + c; tick.value = c; tick.checked = !!ON[c]; tick.disabled = true;
      tick.addEventListener("change", function () { limit = PAGE; if (c === "accessible" && tick.checked && !sets.length) bays(tick); else show(); });
      lab.appendChild(tick); lab.appendChild(el("span", null, FILTER[c])); lab.appendChild(el("span", "pk-n")); cats.appendChild(lab);
    });

    function load(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
    function start() {
      status.textContent = "Loading the parking data…";
      load(box.dataset.osm).then(function (osm) {
        places = label(osm.places); built = osm.built ? new Date(osm.built).toLocaleDateString("en-IE", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Dublin" }) : "";
        spots = osm.spots;
        [].forEach.call(box.querySelectorAll("[disabled]"), function (e) { e.disabled = false; });
        var from = box.dataset.start, linked = (location.hash.match(/^#near=([a-z0-9-]+)$/) || [])[1];
        if (from) { var p = from.split(","); here = { y: +p[0], x: +p[1], name: p[2] }; }
        if (linked) { // a shared link: the place is read here and then taken out of the address
          history.replaceState(null, "", location.pathname + location.search);
          var hit = places.filter(function (q) { return fold(q.name) === linked.replace(/-/g, " "); })[0];
          if (hit) { input.value = hit.name; here = { y: hit.y, x: hit.x, name: hit.name }; }
        }
        show();
        if (saved("pk-map")) view("map");
      }).catch(function () {
        status.textContent = "The parking data didn't load. ";
        var b = el("button", "pk-link", "Try again"); b.type = "button"; b.addEventListener("click", start); status.appendChild(b);
      });
    }
    // The council bays load the first time they're ticked: most visitors never need them, and if they fail the rest still works.
    function bays(tick) {
      tick.disabled = true; cover.hidden = false; cover.textContent = "Loading the council data…";
      load(box.dataset.official).then(function (off) {
        sets = off.datasets; spots = spots.concat(off.spots); show();
      }).catch(function () { tick.checked = false; show(); cover.hidden = false; cover.textContent = "The council data on accessible bays could not be loaded. Everything else still works. Tick the box to try again."; })
        .then(function () { tick.disabled = false; });
    }
    function saved(k, v) { try { if (v == null) return localStorage.getItem(k); if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) { return null; } }

    // ---------- choosing a place ----------
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var typed = input.value.trim(), hits = findPlaces(places, typed);
      asking++; choose([]);
      if (!typed) { status.textContent = "Type a town, beach, station or sight first, or use your location."; return; }
      if (hits.length) {
        go(hits[0]);
        // Others with the same name, never every place that only starts the same way.
        choose(hits.filter(function (p, i) { return i && p.keys[0] === hits[0].keys[0]; }).slice(0, 5), "Showing " + hits[0].name + ". Did you mean:");
        return;
      }
      var close = closest(places, typed);
      status.textContent = "No place called \"" + typed + "\" in the list" + (close.length ? "." : ". Try the nearest town.") +
        " It knows towns, beaches, stations and sights in the Republic of Ireland, not streets or Eircodes.";
      choose(close, "Did you mean:");
    });
    function go(p) { input.value = p.name; here = { y: p.y, x: p.x, name: p.name }; limit = PAGE; show(); }
    // Buttons for places to start from, or that the visitor may have meant.
    function choose(found, words, where) {
      where = where || choices;
      where.textContent = ""; where.hidden = !found.length;
      if (!found.length) return;
      where.appendChild(el("span", null, words));
      found.forEach(function (p) {
        var b = el("button", "btn small", p.name); b.type = "button";
        // Focus moves to the first result, not the search box: that would open a phone's keyboard over the results.
        b.addEventListener("click", function () { choose([]); go(p); (list.querySelector(".pk-row") || input).focus({ preventScroll: true }); });
        where.appendChild(b);
      });
    }
    // Suggestions while typing: the eight best matches, so the page never holds thousands of them.
    input.addEventListener("input", function () {
      var dl = $("datalist");
      dl.textContent = "";
      if (fold(input.value).length < 2) return;
      findPlaces(places, input.value).slice(0, 8).forEach(function (p) { var o = document.createElement("option"); o.value = p.name; dl.appendChild(o); });
    });
    // The visitor's position stays in this function and `here`: it is never sent, stored or put in a link.
    near.addEventListener("click", function () {
      var turn = ++asking; // a search made while the browser is still asking wins
      function no(words) { if (turn !== asking) return; status.textContent = words + " Search for a place instead."; input.focus(); }
      if (!navigator.geolocation) return no("This browser can't share your location.");
      status.textContent = "Waiting for your browser to share your location. You can search for a place meanwhile.";
      navigator.geolocation.getCurrentPosition(function (pos) {
        if (turn !== asking) return;
        var y = pos.coords.latitude, x = pos.coords.longitude, off = pos.coords.accuracy;
        if (!places.some(function (p) { return km(p.y, p.x, y, x) < 30; })) return no("You seem to be outside the Republic of Ireland, which is all this map covers.");
        choose([]); input.value = ""; limit = PAGE;
        here = { y: y, x: x, name: "you", rough: off > 1000 ? Math.round(off / 1000) : 0 }; show();
      }, function (e) {
        no(e.code === 1 ? "Your location wasn't shared." : e.code === 3 ? "Finding your location took too long." : "Your device couldn't find your location.");
      }, { timeout: 15000, maximumAge: 300000 });
    });

    // ---------- modes, filters, sun ----------
    [].forEach.call(box.querySelectorAll("[name=pk-mode]"), function (r) {
      r.addEventListener("change", function () { limit = PAGE; show(); });
    });
    function mode() { return $("[name=pk-mode]:checked").value; }
    function ticks() { return [].slice.call(cats.querySelectorAll("input")); }
    reset.addEventListener("click", function () { ticks().forEach(function (t) { t.checked = !!ON[t.value]; }); limit = PAGE; show(); cats.querySelector("input").focus(); });
    function counts(all) {
      var n = {};
      all.forEach(function (r) { n[r.s.c] = (n[r.s.c] || 0) + 1; });
      ticks().forEach(function (t) {
        t.parentNode.lastChild.textContent = !here || (t.value === "accessible" && !sets.length) ? "" : String(n[t.value] || 0);
      });
      $("[data-count]").textContent = "· " + ticks().filter(function (t) { return t.checked; }).length + " on";
      reset.hidden = ticks().every(function (t) { return t.checked === !!ON[t.value]; });
    }
    // One line: the next sunrise or sunset at the place chosen, and the way the sun goes.
    function sky(m) {
      skyBox.hidden = m === "park"; sun = null;
      if (!window.Sun) { if (m !== "park") skyBox.textContent = "The sun times didn't load. Reload the page to try again; the car parks below still work."; return; }
      var p = here || START; sun = window.Sun.next(new Date(), p.y, p.x);
      if (m === "park") return;
      var e = sun[m]; skyBox.textContent = "";
      var needle = el("span", "pk-needle"); needle.setAttribute("aria-hidden", "true"); needle.style.transform = "rotate(" + Math.round(e.az) + "deg)";
      skyBox.appendChild(el("span", "pk-sky-name", (m === "set" ? "Sunset" : "Sunrise") + (e.tomorrow ? " tomorrow" : " today")));
      skyBox.appendChild(el("strong", null, window.Sun.clock(e.at)));
      var way = el("span", "pk-sky-way"); way.appendChild(needle);
      way.appendChild(document.createTextNode("in the " + window.Sun.compass(e.az) + (here ? "" : ", at Athlone")));
      skyBox.appendChild(way);
    }

    // ---------- the results ----------
    function show() {
      var m = mode(), on = {}, far = m === "park" ? MAX_KM : SCENIC_KM;
      sky(m);
      more.hidden = m !== "park"; picked = -1;
      ticks().forEach(function (t) { on[t.value] = t.checked; });
      coverage(m === "park" && on.accessible && sets.length);
      if (!here) {
        counts([]); shown = []; foot.hidden = true;
        status.textContent = "Search for a place, or use your location. Data downloaded " + built + ".";
        // Somewhere to start, for a visitor with no place in mind yet. The first result clears it.
        list.textContent = "";
        choose(["Dublin", "Cork", "Galway", "Howth", "Killarney", "Lahinch"].map(function (n) { return findPlaces(places, n)[0]; }).filter(Boolean), "Try:", list.appendChild(el("div", "pk-choices")));
        return;
      }
      var az = m === "park" || !sun ? null : sun[m].az;
      var all = spots.map(function (s) { return { s: s, k: km(s.y, s.x, here.y, here.x) }; }).filter(function (r) { return r.k <= far; });
      if (m === "park") counts(all);
      var rows = all.filter(function (r) { return m === "park" ? on[r.s.c] : r.s.v && ON[r.s.c]; });
      rows.forEach(function (r) {
        var s = r.s;
        // late: it has opening hours, so it may be shut around sunrise or sunset. Those never come first.
        r.late = m !== "park" && !!s.h && !/^(all day, every day|Mon to Sun(, public holidays)?, all day)$/.test(s.h);
        r.sees = az != null && !!s.v[3] && window.Sun.faces(az, s.v[3]);
        r.f = r.sees && !r.late && r.k <= FACING_KM;
      });
      rows.sort(function (a, b) { return (b.f - a.f) || (a.late - b.late) || (a.k - b.k); });
      // Two groups: what is recorded, then "check who may park". Each keeps room in the list however many the other has.
      var sure = rows.filter(function (r) { return r.s.c !== "check"; }), check = rows.filter(function (r) { return r.s.c === "check"; });
      check = check.slice(0, Math.max(Math.round(limit * .4), limit - sure.length)); sure = sure.slice(0, limit - check.length);
      shown = sure.concat(check);
      list.textContent = "";
      group(sure, 0, m, sure.every(function (r) { return ON[r.s.c]; }) ? "Free, public access recorded" : "Kinds you chose");
      group(check, sure.length, m, "No charge, but check who may park", "Nobody recorded who may park. It may be for customers, staff or residents, and some private car parks clamp.");
      foot.hidden = !shown.length; next.hidden = rows.length <= shown.length; copy.hidden = here.name === "you" || !places.some(function (p) { return p.name === here.name; });
      var where = here.name === "you" ? "you" : here.name;
      status.textContent = "";
      if (shown.length) {
        status.textContent = (m === "park" ? rows.length + " within " + far + " km of " + where + "." : rows.length + " with no charge, by a viewpoint or beach, within " + far + " km of " + where + ".") +
          (here.rough ? " Your location is only accurate to about " + here.rough + " km." : "") +
          (m !== "park" && !rows[0].f ? " None close by has a recorded view that takes in the " + EVENT[m] + "." : "");
      } else {
        status.textContent = m === "park" ? "Nothing of these kinds within " + far + " km of " + where + ". "
          : "No car park with no charge within " + far + " km of " + where + " is by a viewpoint or beach on OpenStreetMap yet. Try another place.";
        if (m === "park" && all.length) {
          var b = el("button", "pk-link", "Show all kinds"); b.type = "button";
          b.addEventListener("click", function () { ticks().forEach(function (t) { if (t.value !== "accessible") t.checked = true; }); show(); }); status.appendChild(b);
        }
      }
      if (map) draw();
      // On a wide screen the map stands beside the list from the first search. It still asks before it loads any picture.
      if (wide.matches && !viewed) view("map");
    }
    next.addEventListener("click", function () {
      var first = list.querySelectorAll(".pk-items")[0].children.length;
      limit += PAGE; show();
      var rows = list.querySelectorAll(".pk-row"); (rows[first] || rows[rows.length - 1]).focus();
    });
    copy.addEventListener("click", function () {
      var link = location.origin + location.pathname + "#near=" + fold(here.name).replace(/ /g, "-");
      function done(words) { copy.textContent = words; setTimeout(function () { copy.textContent = "Copy a link to this search"; }, 2500); }
      try { navigator.clipboard.writeText(link).then(function () { done("Link copied"); }, function () { done("Copy not available"); }); } catch (e) { done("Copy not available"); }
    });
    // One group of results under its own heading.
    function group(rows, from, m, name, note) {
      if (!rows.length) return;
      list.appendChild(el("h2", "pk-group", name));
      if (note) list.appendChild(el("p", "pk-group-note", note));
      var ol = el("ol", "pk-items"); ol.start = from + 1;
      rows.forEach(function (r, i) { ol.appendChild(item(r, from + i, m)); });
      list.appendChild(ol);
    }
    // Accessible bays: say what the council data covers, so a gap in the data never reads as "there are none".
    function coverage(on) {
      cover.hidden = !on;
      if (!on) return;
      var near = !here || spots.some(function (s) { return s.c === "accessible" && km(s.y, s.x, here.y, here.x) <= BAYS_KM; });
      cover.textContent = (near ? "" : "We have no accessible bay data near " + (here.name === "you" ? "you" : here.name) + ". That doesn't mean there are no bays. ") +
        "The bays here cover only these council areas: " + sets.map(function (d) { return d.publisher.replace(/ (County |City )?Council$/, function (x) { return / City /.test(x) ? " City" : ""; }); }).join(", ") + ".";
    }

    // A car park's name, or where it is: "Car park near Tramore Strand". Most have no name of their own.
    function title(s) {
      if (s.n) return s.n;
      var what = s.c === "accessible" ? "Accessible bay" : "Car park", best = null, bk = 5;
      if (s.v && s.v[1]) return what + " near " + s.v[1];
      // A sight or viewpoint names it only from close by: "near Tramore" says more than "near" a statue down the road.
      places.forEach(function (p) { var k = km(p.y, p.x, s.y, s.x); if (k < bk && (RANK[p.kind] < 7 || k < .25)) { bk = k; best = p; } });
      return best ? what + " near " + best.raw : what + " without a name";
    }
    function badge(s) { var b = el("span", "pk-chip pk-chip--" + (CHIP[s.c] || "plain")); b.innerHTML = '<i aria-hidden="true">' + MARK[s.c] + "</i>"; b.appendChild(document.createTextNode(SHORT[s.c])); return b; }
    // Driving directions. Google's link opens the Google Maps app where it's installed, else the website. Apple devices
    // also get Apple Maps (Apple's unified Maps link: iOS 18.4 / macOS 15.4 and later), first.
    function way(s, app, cls, words) {
      var a = el("a", cls, words);
      a.href = (app === "apple" ? "https://maps.apple.com/directions?mode=driving&destination=" : "https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=") + s.y + "," + s.x;
      a.target = "_blank"; a.rel = "noopener"; return a;
    }
    function directions(s, name) {
      var act = el("div", "pk-actions");
      (APPLE ? ["apple", "google"] : ["google"]).forEach(function (app, i) {
        var a = way(s, app, "btn" + (i ? "" : " btn-accent"), "Directions in " + (app === "apple" ? "Apple" : "Google") + " Maps");
        a.appendChild(el("span", "sr-only", " to " + name)); act.appendChild(a);
      });
      return act;
    }
    function view_words(r, m) { // what is recorded about the view, never what you'll see
      var s = r.s;
      if (!s.v[3]) return m === "park" ? "" : "which way it faces isn't recorded";
      if (!window.Sun) return ""; // its words for directions come from there
      return m !== "park" && r.sees ? "recorded view takes in the " + EVENT[m] : "recorded view: " + looks(s.v[3]);
    }
    function item(r, i, m) {
      var s = r.s, li = el("li", "pk-item"), name = title(s), id = "pk-d" + i;
      var row = el("button", "pk-row"); row.type = "button"; row.setAttribute("aria-expanded", "false"); row.setAttribute("aria-controls", id);
      row.appendChild(el("span", "pk-num pk-num--" + (s.c === "check" ? "check" : ON[s.c] || s.c === "accessible" ? "free" : "other"), String(i + 1)));
      var main = el("span", "pk-main");
      main.appendChild(el("span", "pk-name", name));
      var tags = el("span", "pk-tags"); tags.appendChild(badge(s));
      if (s.q) tags.appendChild(el("span", "pk-tag", "May be for customers or staff"));
      if (r.late) tags.appendChild(el("span", "pk-tag pk-tag--warn", "Has opening hours: may be shut at " + EVENT[m]));
      main.appendChild(tags);
      var facts = [];
      if (s.v && m !== "park") facts.push((s.v[1] || (s.v[0] === "beach" ? "Beach" : "Viewpoint")) + " " + s.v[2] + " m, " + view_words(r, m));
      if (s.m) facts.push("Longest stay " + s.m);
      if (s.f) facts.push(s.f.charAt(0).toUpperCase() + s.f.slice(1));
      if (s.c !== "accessible") { facts.push(s.h ? "Hours: " + s.h : "Hours not recorded"); if (s.e) facts.push("Edited " + month(s.e)); } else if (s.k) facts.push(s.k + (s.k === 1 ? " bay" : " bays"));
      main.appendChild(el("span", "pk-facts", facts.slice(0, 3).join(" · ")));
      row.appendChild(main);
      var side = el("span", "pk-side"); side.appendChild(el("span", "pk-dist", dist(r.k)));
      var quick = way(s, APPLE ? "apple" : "google", "pk-go", "Directions"); quick.appendChild(el("span", "sr-only", " to " + name)); side.appendChild(quick);
      li.appendChild(row); li.appendChild(side);
      var d = el("div", "pk-details"); d.id = id; d.hidden = true; li.appendChild(d);
      row.addEventListener("click", function () {
        var open = d.hidden;
        if (open && !d.firstChild) details(d, r, m, name);
        d.hidden = !open; row.setAttribute("aria-expanded", String(open));
        if (open) pick(i, "list");
      });
      return li;
    }
    function details(box, r, m, name) {
      var s = r.s, dl = el("dl");
      function add(k, v) { if (v) { dl.appendChild(el("dt", null, k)); dl.appendChild(el("dd", null, v)); } }
      if (s.c === "accessible") {
        add("Who may park", "Only a vehicle showing a Disabled Person's Parking Permit, for the permit holder");
        add("Bays", s.k ? String(s.k) : "Number not recorded");
        add("Note", "A bay in a private or paid car park follows that car park's rules too");
        var set = sets[s.s] || {};
        add("Source", (set.publisher || "Council") + " open data, downloaded " + built + (set.edited ? ". The council last edited its list in " + month(set.edited) : ""));
      } else {
        add("Charge", s.f ? s.f : ON[s.c] ? "Marked as no charge" : s.c === "paid" ? "There is a charge. The amount isn't recorded" : "Not recorded");
        add("Who may park", s.q && s.c !== "check" ? "Recorded as open to the public, but the name suggests customers or staff" : s.c === "check" || s.u ? "Not recorded" : s.c === "customers" ? "Customers only" : s.c === "permit" ? "Permit holders only"
          : s.c === "free" || s.c === "free-limited" ? "Recorded as open to the public" : "Check the sign");
        add("Hours", s.h || "Not recorded");
        add("Time limit", s.m || "None recorded");
        add("Size", s.k ? "About " + s.k + (s.k === "1" ? " space" : " spaces") + " in total" : "Not recorded");
        add("Accessible spaces", s.w === "yes" ? "Recorded, number not given" : s.w || "Not recorded");
        if (s.v) add(s.v[0] === "beach" ? "Beach" : "Viewpoint", (s.v[1] ? s.v[1] + ", " : "") + s.v[2] + " m away in a straight line" + (view_words(r, m) ? "; " + view_words(r, m) : "") + ". Nobody has checked the view");
        add("Last checked", s.d ? month(s.d) : "No check recorded");
        add("Last edited", s.e ? month(s.e) + " on OpenStreetMap" : "");
      }
      box.appendChild(dl);
      box.appendChild(directions(s, name));
      var p = el("p", "pk-source", "Check the sign when you arrive: it comes first. ");
      if (s.id) {
        var fix = el("a", null, "See or fix this on OpenStreetMap"); fix.href = "https://www.openstreetmap.org/" + OSM_TYPE[s.id[0]] + "/" + s.id.slice(1); fix.target = "_blank"; fix.rel = "noopener"; p.appendChild(fix);
      }
      box.appendChild(p);
    }

    // ---------- the map ----------
    // List or map: on a phone the map takes the list's place; on a wide screen it opens beside it. The map's pictures
    // load only after the visitor has agreed once; that choice is remembered in their browser.
    [].forEach.call(box.querySelectorAll("[data-view]"), function (b) { b.addEventListener("click", function () { view(b.dataset.view); if (b.dataset.view === "list") saved("pk-map", ""); }); });
    function view(v) {
      viewed = true;
      var on = v === "map";
      [].forEach.call(box.querySelectorAll("[data-view]"), function (b) { b.setAttribute("aria-pressed", String(b.dataset.view === v)); });
      box.classList.toggle("pk-finder--map", on); mapBox.hidden = !on;
      if (!on) return;
      if (map) { map.invalidateSize(); draw(); return; }
      if (saved("pk-map")) return open_map();
      mapBox.textContent = "";
      var ask = el("div", "pk-map-ask"); ask.appendChild(el("p", null, "The map's pictures come from OpenStreetMap, which then sees your internet address and the area shown."));
      var b = el("button", "btn btn-accent", "Load the map"); b.type = "button"; b.addEventListener("click", function () { saved("pk-map", "1"); open_map(); }); ask.appendChild(b); mapBox.appendChild(ask);
    }
    function open_map() {
      mapBox.innerHTML = '<p class="pk-map-ask" role="status">Loading the map…</p>';
      if (!document.querySelector("link[data-leaflet]")) { var css = document.createElement("link"); css.rel = "stylesheet"; css.dataset.leaflet = ""; css.href = VENDOR + "leaflet.css"; document.head.appendChild(css); }
      (window.L ? Promise.resolve() : script(VENDOR + "leaflet.js")).then(function () {
        mapBox.innerHTML = '<div class="pk-map-view" role="region" aria-label="Street map of the car parks in the list"></div>' +
          '<div class="pk-card" data-card hidden></div><p class="pk-map-note" role="status" data-tiles></p>';
        var got = false, lost = 0;
        var at = here || START;
        map = L.map(mapBox.firstChild, { scrollWheelZoom: false }).setView([at.y, at.x], 12); // a position first: markers need one
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' })
          .on("tileload", function () { got = true; $("[data-tiles]").textContent = ""; })
          .on("tileerror", function () { if (++lost > 2 && !got) $("[data-tiles]").textContent = "Map pictures aren't loading. The markers and the list still work."; }).addTo(map);
        layer = L.layerGroup().addTo(map);
        draw();
      }).catch(function () { mapBox.innerHTML = '<p class="pk-map-ask">The map could not be loaded. The list has everything.</p>'; });
    }
    function draw() {
      layer.clearLayers(); marks = []; card(-1);
      var p = here || START, pts = [[p.y, p.x]];
      L.marker([p.y, p.x], { icon: L.divIcon({ className: "pk-here", iconSize: [16, 16] }), interactive: false, keyboard: false }).addTo(layer);
      shown.forEach(function (r, i) {
        var s = r.s, kind = s.c === "check" ? "check" : mode() !== "park" ? "view" : ON[s.c] || s.c === "accessible" ? "free" : "other";
        var mk = L.marker([s.y, s.x], { icon: L.divIcon({ className: "pk-mark pk-mark--" + kind, html: "<span>" + (i + 1) + "</span>", iconSize: [44, 44] }), riseOnHover: true }).addTo(layer);
        mk.getElement().setAttribute("aria-label", (i + 1) + ". " + title(s) + ", " + SHORT[s.c] + ", " + dist(r.k));
        mk.on("click", function () { pick(i, "map"); });
        mk.on("keydown", function (e) { var k = e.originalEvent; if (k.key === "Enter" || k.key === " ") { k.preventDefault(); pick(i, "map"); } }); // Leaflet's own Enter only opens pop-ups
        marks.push(mk); pts.push([s.y, s.x]);
      });
      map.fitBounds(pts, { padding: [30, 30], maxZoom: 16 });
    }
    // One car park chosen, in the list or on the map: both show it.
    function pick(i, from) {
      picked = i;
      [].forEach.call(list.querySelectorAll(".pk-item"), function (li, n) { li.classList.toggle("pk-item--on", n === i); });
      marks.forEach(function (mk, n) { var e = mk.getElement(); if (e) e.classList.toggle("pk-mark--on", n === i); mk.setZIndexOffset(n === i ? 1000 : 0); });
      if (from === "list") { if (map && !mapBox.hidden && marks[i]) map.panTo(marks[i].getLatLng()); return; }
      if (wide.matches) {
        var li = list.querySelectorAll(".pk-item")[i], row = li.querySelector(".pk-row");
        if (row.getAttribute("aria-expanded") === "false") row.click();
        li.scrollIntoView({ block: "nearest" });
      } else { map.panTo(marks[i].getLatLng()); card(i); $("[data-card]").scrollIntoView({ block: "nearest" }); }
    }
    // On a phone the chosen car park sits under the map, with the next and previous ones a tap away.
    function card(i) {
      var c = $("[data-card]"); if (!c) return;
      c.hidden = i < 0; c.textContent = ""; if (i < 0) return;
      var r = shown[i], name = title(r.s);
      var head = el("p", "pk-card-head"); head.appendChild(el("strong", null, (i + 1) + ". " + name)); head.appendChild(el("span", "pk-dist", dist(r.k))); c.appendChild(head);
      var tags = el("p", "pk-tags"); tags.appendChild(badge(r.s)); if (r.s.q) tags.appendChild(el("span", "pk-tag", "May be for customers or staff")); if (r.late) tags.appendChild(el("span", "pk-tag pk-tag--warn", "May be shut at " + EVENT[mode()])); c.appendChild(tags);
      c.appendChild(directions(r.s, name));
      var nav = el("div", "pk-card-nav");
      [["Previous", -1], ["Next", 1]].forEach(function (n) {
        var b = el("button", "btn", n[0]); b.type = "button"; b.disabled = !shown[i + n[1]];
        b.addEventListener("click", function () { pick(i + n[1], "map"); var again = c.querySelectorAll(".pk-card-nav .btn")[n[1] > 0 ? 1 : 0]; (again.disabled ? c.querySelector(".pk-card-nav .btn:not([disabled])") : again).focus(); });
        nav.appendChild(b);
      });
      c.appendChild(nav);
    }
    start();
  };
})();
