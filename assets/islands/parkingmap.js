// Free Parking Ireland (/free-parking/ and /free-parking/dublin/). Opened by assets/site.js when the box scrolls into view.
// Three modes: Parking (the nearest car parks of the kinds ticked, those with no charge at the start), and Sunrise and Sunset
// (free car parks next to a viewpoint or beach; views that OpenStreetMap records as facing that way come first).
// Car parks with no charge where nobody recorded who may park ("check") always come in their own group, after the rest.
// Sunrise and sunset times and directions come from assets/sun.js, worked out in the browser.
// The street map (Leaflet, pinned in assets/vendor) and its map pictures load only when the visitor taps "Show the map".
// "Near me" asks for the location only after a tap; it stays in the browser and is never sent or stored.
// Every name from the data is set with textContent, never read as HTML.
(function () {
  var VENDOR = "/assets/vendor/leaflet-1.9.4/", SHOW = 25, MAX_KM = 25, SCENIC_KM = 40, FACING_KM = 15, BAYS_KM = 5;
  var ON = { "free": 1, "free-limited": 1, "check": 1 }; // the kinds with no charge: ticked at the start, and the only ones the sun modes use
  var OSM_TYPE = { n: "node", w: "way", r: "relation" };
  var APPLE = /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent); // iPads report themselves as Macintosh
  var START = { y: 53.4239, x: -7.9407, name: "Athlone" }; // the sun panel's place until the visitor picks one
  var SHORT = { "free": "Free", "free-limited": "Free, time-limited", "check": "No charge, check who may park", "conditional": "Free at some times", "paid": "Paid",
    "customers": "Customers only", "permit": "Permit holders only", "park-ride": "Park & Ride", "accessible": "Accessible bay" };
  var CHIP = { "free": "free", "free-limited": "free", "check": "warn", "conditional": "warn", "accessible": "free" };
  var EVENT = { rise: "sunrise", set: "sunset" };
  // Icons: fixed markup written here, never data.
  var ICON = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    near: '<circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/><circle cx="12" cy="12" r="8"/>',
    park: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M10 17V7.5h3a2.75 2.75 0 0 1 0 5.5h-3"/>',
    rise: '<path d="M3 19h18M7 19a5 5 0 0 1 10 0M12 4v6M9 7l3-3 3 3"/>',
    set: '<path d="M3 19h18M7 19a5 5 0 0 1 10 0M12 10V4M9 7l3 3 3-3"/>',
    map: '<path d="m9 4-6 2.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>'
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
      return { name: name, y: p[1], x: p[2], kind: p[3], keys: [p[0]].concat(p[0].split("/"), (p[4] || "").split("/"), name).map(fold).filter(Boolean) };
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
    var labels, spots = [], places = [], sets = [], built = "", here = null, shown = [], map = null, layer = null, sun = null;
    box.innerHTML =
      '<form class="pk-search" role="search" novalidate>' +
      '<label class="sr-only" for="pk-place">Town, beach, station or sight</label>' +
      '<div class="pk-field">' + icon("search") + '<input id="pk-place" type="text" list="pk-places" autocomplete="off" placeholder="Where to?" disabled>' +
      '<button class="btn btn-accent" type="submit" disabled>Find</button></div>' +
      '<datalist id="pk-places"></datalist>' +
      '<button class="btn pk-near" type="button" data-near disabled>' + icon("near") + '<span class="pk-near-text">Near me</span></button></form>' +
      '<div class="pk-choices" role="group" aria-label="Other places that match" data-choices hidden></div>' +
      '<fieldset class="pk-modes"><legend class="sr-only">Show</legend>' +
      '<label><input type="radio" name="pk-mode" value="park" checked><span>' + icon("park") + "Parking</span></label>" +
      '<label><input type="radio" name="pk-mode" value="rise"><span>' + icon("rise") + "Sunrise</span></label>" +
      '<label><input type="radio" name="pk-mode" value="set"><span>' + icon("set") + "Sunset</span></label></fieldset>" +
      '<div class="pk-sky" data-sky hidden></div>' +
      '<p class="pk-status" role="status" data-status>Loading the parking data…</p>' +
      '<div class="pk-mapcol" data-mapbox><div class="pk-map-ask">' + icon("map") +
      '<p>The map comes from OpenStreetMap, which then sees your internet address and the area shown.</p>' +
      '<button class="btn" type="button" data-map disabled>' + icon("map") + 'Show the map</button></div></div>' +
      '<p class="pk-empty" data-empty><img src="/assets/free-parking/logo.svg" alt="" width="44" height="44">Your nearest free car parks will show here.</p>' +
      '<p class="pk-cover" data-cover hidden></p><div class="pk-list" data-list></div>' +
      '<details class="pk-more" data-more><summary>Other kinds of parking</summary><fieldset class="pk-cats"><legend class="sr-only">Kinds of parking to show</legend></fieldset></details>';
    var form = box.querySelector("form"), input = box.querySelector("#pk-place"), cats = box.querySelector(".pk-cats");
    var status = box.querySelector("[data-status]"), list = box.querySelector("[data-list]"), skyBox = box.querySelector("[data-sky]");
    var mapBox = box.querySelector("[data-mapbox]"), mapBtn = box.querySelector("[data-map]"), near = box.querySelector("[data-near]");
    var more = box.querySelector("[data-more]"), empty = box.querySelector("[data-empty]"), cover = box.querySelector("[data-cover]"), choices = box.querySelector("[data-choices]");

    function load(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
    load(box.dataset.osm).then(function (osm) {
      labels = osm.categories; labels.accessible = "Accessible parking bays (five council areas only; Disabled Person's Parking Permit)";
      places = label(osm.places); built = osm.built ? new Date(osm.built).toLocaleDateString("en-IE", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Dublin" }) : "";
      spots = osm.spots;
      Object.keys(labels).forEach(function (c) {
        var lab = el("label", "pk-cat"), tick = el("input");
        tick.type = "checkbox"; tick.id = "pk-c-" + c; tick.value = c; tick.checked = !!ON[c];
        tick.addEventListener("change", function () { if (c === "accessible" && tick.checked && !sets.length) bays(tick); else if (here) show(); });
        lab.appendChild(tick); lab.appendChild(document.createTextNode(" " + labels[c])); cats.appendChild(lab);
      });
      [].forEach.call(box.querySelectorAll("[disabled]"), function (e) { e.disabled = false; });
      status.textContent = "Search a town, beach, station or sight, or tap Near me. Data updated " + built + ".";
      var start = box.dataset.start;
      if (start) { var p = start.split(","); here = { y: +p[0], x: +p[1], name: p[2] }; }
      show();
    }).catch(function () { status.textContent = "The parking data could not be loaded. Please try again later."; });

    // The council bays load the first time they're ticked: most visitors never need them, and if they fail the rest still works.
    function bays(tick) {
      tick.disabled = true; cover.hidden = false; cover.textContent = "Loading the council data…";
      load(box.dataset.official).then(function (off) {
        sets = off.datasets; spots = spots.concat(off.spots);
        if (here) show(); else coverage(true);
      }).catch(function () { tick.checked = false; cover.textContent = "The council data on accessible bays could not be loaded. Everything else still works. Tick the box to try again."; })
        .then(function () { tick.disabled = false; });
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var typed = input.value.trim(), hits = findPlaces(places, typed);
      choose([]);
      if (!typed) { status.textContent = "Type a town, beach, station or sight first, or tap Near me."; return; }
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
    function go(p) { input.value = p.name; here = { y: p.y, x: p.x, name: p.name }; show(); }
    // Buttons for places the visitor may have meant. The one pressed goes, so focus moves back to the search box.
    function choose(list, words) {
      choices.textContent = ""; choices.hidden = !list.length;
      if (!list.length) return;
      choices.appendChild(el("span", null, words));
      list.forEach(function (p) {
        var b = el("button", "btn small", p.name); b.type = "button";
        b.addEventListener("click", function () { choose([]); go(p); input.focus(); });
        choices.appendChild(b);
      });
    }
    // Suggestions while typing: the eight best matches, so the page never holds thousands of them.
    input.addEventListener("input", function () {
      var dl = box.querySelector("datalist");
      dl.textContent = "";
      if (fold(input.value).length < 2) return;
      findPlaces(places, input.value).slice(0, 8).forEach(function (p) { var o = document.createElement("option"); o.value = p.name; dl.appendChild(o); });
    });
    near.addEventListener("click", function () {
      if (!navigator.geolocation) { status.textContent = "This browser can't share your location. Type a town instead."; return; }
      status.textContent = "Asking your browser for your location (it stays on this device)…";
      navigator.geolocation.getCurrentPosition(function (pos) {
        choose([]); here = { y: pos.coords.latitude, x: pos.coords.longitude, name: "you" }; show();
      }, function () { status.textContent = "Couldn't get your location. Type a town or area instead."; }, { timeout: 15000, maximumAge: 300000 });
    });
    [].forEach.call(box.querySelectorAll("[name=pk-mode]"), function (r) { r.addEventListener("change", function () { show(); }); });

    function mode() { return box.querySelector("[name=pk-mode]:checked").value; }
    function ticked() {
      var on = {};
      [].forEach.call(cats.querySelectorAll("input:checked"), function (c) { on[c.value] = 1; });
      return on;
    }
    function place() { return here.name === "you" ? "you" : here.name; }

    // The sun panel: the next sunrise and sunset where the visitor is looking, and the way the sun rises and sets.
    function sky() {
      if (!window.Sun) { skyBox.hidden = true; return; }
      var p = here || START, now = new Date();
      sun = window.Sun.next(now, p.y, p.x);
      skyBox.hidden = false;
      skyBox.className = "pk-sky pk-sky--" + mode();
      skyBox.textContent = "";
      var head = el("p", "pk-sky-head");
      head.appendChild(el("strong", null, here ? (here.name === "you" ? "Where you are" : here.name) : "Athlone"));
      head.appendChild(document.createTextNode(here ? (sun.up ? ": the sun is up" : ": the sun is down")
        : ": pick a place to see its own times"));
      skyBox.appendChild(head);
      var body = el("div", "pk-sky-body");
      body.appendChild(sunEvent("rise", "Sunrise", sun.rise));
      var t = sun.today, f = (now - t.rise) / (t.set - t.rise);
      var arc = '<svg class="pk-arc" viewBox="0 0 200 64" aria-hidden="true" focusable="false">' +
        '<path class="pk-arc-path" d="M12 56A88 48 0 0 1 188 56"/><path class="pk-arc-ground" d="M2 56H198"/>';
      if (sun.up) {
        var a = Math.PI * (1 - f);
        arc += '<circle class="pk-arc-sun" cx="' + (100 + 88 * Math.cos(a)).toFixed(1) + '" cy="' + (56 - 48 * Math.sin(a)).toFixed(1) + '" r="7"/>';
      }
      var holder = el("div", "pk-arc-wrap"); holder.innerHTML = arc + "</svg>"; body.appendChild(holder);
      body.appendChild(sunEvent("set", "Sunset", sun.set));
      skyBox.appendChild(body);
    }
    function sunEvent(cls, name, e) {
      var d = el("div", "pk-ev pk-ev--" + cls);
      d.appendChild(el("span", "pk-ev-name", name + (e.tomorrow ? " tomorrow" : " today")));
      d.appendChild(el("strong", "pk-ev-time", window.Sun.clock(e.at)));
      var way = el("span", "pk-ev-way");
      var needle = el("span", "pk-needle"); needle.setAttribute("aria-hidden", "true"); needle.style.transform = "rotate(" + Math.round(e.az) + "deg)";
      way.appendChild(needle); way.appendChild(document.createTextNode("in the " + window.Sun.compass(e.az)));
      d.appendChild(way);
      return d;
    }

    function show() {
      sky();
      more.hidden = mode() !== "park";
      if (!here) return;
      empty.hidden = true;
      var m = mode(), on = ticked(), az = m === "park" || !sun ? null : sun[m].az;
      var rows = spots.filter(function (s) { return m === "park" ? on[s.c] : s.v && ON[s.c]; })
        .map(function (s) {
          var k = km(s.y, s.x, here.y, here.x), late = m !== "park" && !!s.h && !/^(all day, every day|Mon to Sun(, public holidays)?, all day)$/.test(s.h);
          // late: it has opening hours, so it may be shut around sunrise or sunset. Those never come first.
          return { s: s, k: k, late: late, sees: az != null && !!s.v[3] && window.Sun.faces(az, s.v[3]), f: false };
        }).map(function (r) { r.f = r.sees && !r.late && r.k <= FACING_KM; return r; })
        .filter(function (r) { return r.k <= (m === "park" ? MAX_KM : SCENIC_KM); })
        .sort(function (a, b) { return (b.f - a.f) || (a.late - b.late) || (a.k - b.k); });
      // Two groups: what is recorded, then "check who may park". Each keeps room in the list however many the other has.
      var sure = rows.filter(function (r) { return r.s.c !== "check"; }), check = rows.filter(function (r) { return r.s.c === "check"; });
      check = check.slice(0, Math.max(10, SHOW - sure.length)); sure = sure.slice(0, SHOW - check.length);
      shown = sure.concat(check);
      list.textContent = "";
      group(sure, 1, m, check.length && sure.every(function (r) { return ON[r.s.c]; }) ? "Free, public access recorded" : check.length ? "Kinds you chose" : "");
      group(check, sure.length + 1, m, "No charge, but check who may park", "OpenStreetMap says there's no charge, but nobody recorded who may park. It may be for customers, staff or residents, and some private car parks clamp.");
      coverage(m === "park" && on.accessible);
      if (m === "park") {
        status.textContent = shown.length
          ? (check.length && sure.length ? sure.length + " with the rules recorded, then " + check.length + " to check, near " + place() + ". Closest first in each group."
            : check.length ? "The " + check.length + " nearest to " + place() + ", closest first. Nobody recorded who may park in them, so check the signs."
            : "The " + shown.length + " nearest to " + place() + ", closest first.")
          : "Nothing of the kinds you chose within " + MAX_KM + " km of " + place() + ". Choose more under \"Other kinds of parking\", or try a nearby town.";
      } else if (!shown.length) {
        status.textContent = "No car park without a charge within " + SCENIC_KM + " km of " + place() + " is next to a viewpoint or beach on OpenStreetMap yet. Try another place, or switch to Parking.";
      } else {
        var facing = shown.filter(function (r) { return r.f; }).length, ev = EVENT[m];
        status.textContent = shown.length + " car park" + (shown.length > 1 ? "s" : "") + " with no charge next to a viewpoint or beach, within " + SCENIC_KM + " km of " + place() + ". " +
          (facing ? (facing > 1 ? "The " + facing + " whose recorded views take in" : "The one whose recorded view takes in") + " the " + ev + " (" + window.Sun.compass(sun[m].az) + ") come" + (facing > 1 ? "" : "s") + " first in " + (check.length && sure.length ? "each group" : "the list") + ", then the nearest."
            : "None within " + FACING_KM + " km has a recorded view that takes in the " + ev + " and is always open, so check when you get there.");
      }
      if (map) draw();
    }

    // One group of results under its own heading (none when the list has a single, ordinary group).
    function group(rows, from, m, name, note) {
      if (!rows.length) return;
      if (name) list.appendChild(el("h2", "pk-group", name));
      if (note) list.appendChild(el("p", "pk-group-note", note));
      var ol = el("ol", "pk-items"); ol.start = from;
      rows.forEach(function (r, i) { ol.appendChild(item(r, from + i, m)); });
      list.appendChild(ol);
    }
    // Accessible bays: say what the council data covers, so a gap in the data never reads as "there are none".
    function coverage(on) {
      cover.hidden = !on;
      if (!on) return;
      var near = !here || spots.some(function (s) { return s.c === "accessible" && km(s.y, s.x, here.y, here.x) <= BAYS_KM; });
      cover.textContent = (near ? "" : "We have no accessible bay data near " + place() + ". That doesn't mean there are no bays. ") +
        "The bays here cover only these council areas: " + sets.map(function (d) { return d.publisher.replace(/ (County |City )?Council$/, function (x) { return / City /.test(x) ? " City" : ""; }); }).join(", ") + ".";
    }
    function chip(text, kind) { return el("span", "pk-chip pk-chip--" + kind, text); }
    function title(s) { return s.n || (s.c === "accessible" ? "Accessible bay" : "Car park without a name"); }
    // Driving directions to a car park, used in the list and in the map's pop-ups.
    // Google's link opens the Google Maps app where it's installed (Android, and iPhone if added), else the website.
    // Apple devices also get Apple Maps (Apple's unified Maps link: iOS 18.4 / macOS 15.4 and later), first.
    function directions(s) {
      var act = el("p", "pk-actions");
      act.appendChild(el("span", "pk-actions-label", "Directions"));
      if (APPLE) {
        var ap = el("a", "btn small", "Apple Maps");
        ap.href = "https://maps.apple.com/directions?mode=driving&destination=" + s.y + "," + s.x; ap.rel = "noopener";
        act.appendChild(ap);
      }
      var go = el("a", "btn small", "Google Maps");
      go.href = "https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=" + s.y + "," + s.x; go.rel = "noopener";
      act.appendChild(go);
      return act;
    }
    function item(r, n, m) {
      var s = r.s, li = el("li", "pk-item");
      var top = el("div", "pk-item-top");
      top.appendChild(el("span", "pk-num", String(n)));
      var main = el("div", "pk-item-main");
      main.appendChild(el("p", "pk-name", title(s)));
      var chips = el("p", "pk-chips");
      chips.appendChild(chip(SHORT[s.c], CHIP[s.c] || "plain"));
      if (s.q) chips.appendChild(chip("May be for customers or staff", "plain"));
      if (r.late) chips.appendChild(chip("Has opening hours: may be shut at " + EVENT[m], "warn"));
      if (s.u) chips.appendChild(chip("Who may park isn't recorded", "plain"));
      if (s.m) chips.appendChild(chip("Longest stay " + s.m, "plain"));
      if (s.v) {
        chips.appendChild(chip((s.v[0] === "viewpoint" ? "Viewpoint" : "Beach") + " " + s.v[2] + " m away", "scenic"));
        if (s.v[3]) {
          // in Sunrise/Sunset only the chosen event is named, so a sunrise list never names the sunset
          var faces = r.sees ? EVENT[m] : m === "park" && window.Sun && sun ? (window.Sun.faces(sun.set.az, s.v[3]) ? "sunset" : window.Sun.faces(sun.rise.az, s.v[3]) ? "sunrise" : null) : null;
          chips.appendChild(faces ? chip("Recorded view takes in the " + faces, "sun") : chip("View faces " + looks(s.v[3]), "plain"));
        }
      }
      main.appendChild(chips);
      var facts = [];
      if (s.v && s.v[1]) facts.push((s.v[0] === "viewpoint" ? "Viewpoint: " : "Beach: ") + s.v[1]);
      if (s.c !== "accessible") facts.push(s.h ? "Hours: " + s.h : "Hours not recorded");
      if (ON[s.c] && !s.m) facts.push("No time limit recorded");
      if (s.f) facts.push("Charges: " + s.f);
      if (s.k) facts.push(s.k + (s.k === "1" ? " space" : " spaces") + " in total");
      if (s.w) facts.push(s.w === "yes" ? "Has accessible spaces, number not recorded" : "Accessible spaces: " + s.w);
      if (s.v && !s.v[3] && m !== "park") facts.push("Which way the view faces isn't recorded");
      if (facts.length) {
        var fp = el("p", "pk-facts");
        facts.forEach(function (t) { fp.appendChild(el("span", null, t)); });
        main.appendChild(fp);
      }
      top.appendChild(main);
      top.appendChild(el("span", "pk-dist", dist(r.k)));
      li.appendChild(top);
      li.appendChild(directions(s));
      var src = el("p", "pk-source");
      if (s.c === "accessible") {
        var ds = sets[s.s] || {};
        src.textContent = "Official: " + (ds.publisher || "council") + " open data, downloaded " + built + ". A bay in a private or paid car park follows that car park's rules too.";
      } else {
        src.textContent = "Community data (OpenStreetMap)" + (s.d ? ", last checked " + month(s.d) : ", no check date recorded") + (s.e ? ", last edited " + month(s.e) : "") + ". ";
        var fix = el("a", null, "See or fix it on OpenStreetMap");
        fix.href = "https://www.openstreetmap.org/" + OSM_TYPE[s.id[0]] + "/" + s.id.slice(1); fix.rel = "noopener";
        src.appendChild(fix);
      }
      li.appendChild(src);
      return li;
    }

    mapBtn.addEventListener("click", function () {
      if (map) return;
      mapBox.innerHTML = '<p class="pk-map-ask">Loading the map…</p>';
      var css = document.createElement("link"); css.rel = "stylesheet"; css.href = VENDOR + "leaflet.css"; document.head.appendChild(css);
      (window.L ? Promise.resolve() : script(VENDOR + "leaflet.js")).then(function () {
        mapBox.innerHTML = '<div class="pk-map-view" role="region" aria-label="Street map of the car parks in the list"></div>' +
          '<p class="pk-map-note">Map pictures © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, loaded from OpenStreetMap\'s servers only now that you asked for the map.</p>';
        mapBox.classList.add("pk-mapcol--on");
        map = L.map(mapBox.firstChild, { scrollWheelZoom: false });
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
        layer = L.layerGroup().addTo(map);
        draw();
      }).catch(function () { mapBox.innerHTML = '<p class="pk-map-ask">The map could not be loaded. The list has everything.</p>'; });
    });
    function draw() {
      var ink = getComputedStyle(document.documentElement).getPropertyValue("--text").trim();
      layer.clearLayers();
      var p = here || START, pts = [[p.y, p.x]];
      L.circleMarker([p.y, p.x], { radius: 5, color: ink, weight: 2, fillOpacity: 0 }).bindTooltip(here ? (here.name === "you" ? "You" : here.name) : "Athlone").addTo(layer);
      shown.forEach(function (r, i) {
        var s = r.s, free = (ON[s.c] && s.c !== "check") || s.c === "accessible";
        var colour = r.sees ? "#E8960C" : s.v && mode() !== "park" ? "#7A4422" : "#1452A6";
        var pop = el("div", "pk-pop");
        pop.appendChild(el("p", "pk-pop-name", (i + 1) + ". " + title(s)));
        pop.appendChild(el("p", "pk-pop-meta", SHORT[s.c] + ", " + dist(r.k) + " away"));
        if (s.v) pop.appendChild(el("p", "pk-pop-meta", (s.v[0] === "viewpoint" ? "Viewpoint" : "Beach") + (s.v[1] ? " (" + s.v[1] + ")" : "") + " " + s.v[2] + " m away"));
        pop.appendChild(directions(s));
        L.circleMarker([s.y, s.x], free ? { radius: 8, color: "#fff", weight: 2, fillColor: colour, fillOpacity: 1 }
          : { radius: s.c === "check" ? 8 : 6, color: r.sees ? colour : ink, weight: 2, fillColor: "#fff", fillOpacity: s.c === "check" ? .9 : 0, dashArray: s.c === "check" ? "4 3" : null })
          .bindPopup(pop, { minWidth: 220, maxWidth: 280 }).addTo(layer);
        pts.push([s.y, s.x]);
      });
      map.fitBounds(pts, { padding: [24, 24], maxZoom: 16 });
    }
  };
})();
