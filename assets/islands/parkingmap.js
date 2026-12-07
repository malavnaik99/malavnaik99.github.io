// Free parking finder (/free-parking/ and /free-parking/dublin/). Opened by assets/site.js when the box scrolls into view.
// A list first; the street map (Leaflet, pinned in assets/vendor) and its map pictures load only when the visitor taps
// "Show these on a map". "Near me" asks the browser for the location only after a tap; the location stays in the
// browser and is never sent or stored. Every name from the data is set with textContent, never read as HTML.
(function () {
  var VENDOR = "/assets/vendor/leaflet-1.9.4/", SHOW = 25, MAX_KM = 25;
  var ON = { "free": 1, "free-limited": 1, "conditional": 1 }; // ticked at the start (the free kinds); the visitor can tick the rest
  var OSM_TYPE = { n: "node", w: "way", r: "relation" };
  var APPLE = /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent); // iPads report themselves as Macintosh
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function script(src) {
    return new Promise(function (ok, fail) { var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = fail; document.head.appendChild(s); });
  }
  function km(a, b, y, x) { var dy = a - y, dx = (b - x) * Math.cos(y * Math.PI / 180); return 111.32 * Math.sqrt(dy * dy + dx * dx); }
  function dist(k) { return k < 1 ? Math.round(k * 1000 / 50) * 50 + " m" : k.toFixed(1) + " km"; }
  var RANK = { city: 0, town: 1, suburb: 2, village: 3 };
  // Places that share a name ("Blackrock" in Dublin and in Cork) get the nearest other town as a hint: "Blackrock (near Cork)".
  // shortcut: two same-named places near the same town still look alike; add the county to places if people report it.
  function label(places) {
    var count = {}, towns = places.filter(function (p) { return p[3] === "city" || p[3] === "town"; });
    places.forEach(function (p) { count[p[0]] = (count[p[0]] || 0) + 1; });
    return places.map(function (p) {
      if (count[p[0]] < 2) return p;
      var best = null, bk = Infinity;
      towns.forEach(function (t) { var k = km(t[1], t[2], p[1], p[2]); if (t[0] !== p[0] && k < bk) { bk = k; best = t; } });
      return [p[0] + (best ? " (near " + best[0] + ")" : ""), p[1], p[2], p[3]];
    });
  }
  function findPlace(places, q) {
    q = q.trim().toLowerCase();
    if (!q) return null;
    var tests = [function (n) { return n === q; }, function (n) { return n.indexOf(q) === 0; }, function (n) { return n.indexOf(q) >= 0; }];
    for (var t = 0; t < tests.length; t++) {
      var hits = places.filter(function (p) { return tests[t](p[0].toLowerCase()); });
      if (hits.length) { hits.sort(function (a, b) { return RANK[a[3]] - RANK[b[3]]; }); hits[0].others = hits.length - 1; return hits[0]; }
    }
    return null;
  }

  window.islands = window.islands || {};
  window.islands.parkingmap = function (box) {
    var labels, spots = [], places = [], sets = [], built = "", here = null, shown = [], map = null, layer = null;
    box.innerHTML =
      '<form class="pk-find" role="search" novalidate>' +
      '<label for="pk-place">Town or area</label>' +
      '<div class="pk-row"><input id="pk-place" type="text" list="pk-places" autocomplete="off" placeholder="For example Galway, Swords or Tralee" disabled>' +
      '<datalist id="pk-places"></datalist>' +
      '<button class="btn btn-accent" type="submit" disabled>Find parking</button>' +
      '<button class="btn" type="button" data-near disabled>Near me</button></div></form>' +
      '<fieldset class="pk-cats"><legend>Show</legend></fieldset>' +
      '<p class="small" role="status" data-status>Loading the parking data…</p>' +
      '<ol class="pk-list" data-list></ol>' +
      '<p data-maprow hidden><button class="btn" type="button" data-map>Show these on a map</button></p>' +
      '<div class="pk-map" data-mapbox hidden></div>';
    var form = box.querySelector("form"), input = box.querySelector("#pk-place"), cats = box.querySelector(".pk-cats");
    var status = box.querySelector("[data-status]"), list = box.querySelector("[data-list]"), mapRow = box.querySelector("[data-maprow]");
    var mapBox = box.querySelector("[data-mapbox]"), near = box.querySelector("[data-near]");

    Promise.all([box.dataset.osm, box.dataset.official].map(function (u) {
      return fetch(u).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
    })).then(function (r) {
      var osm = r[0], off = r[1];
      labels = osm.categories; labels.accessible = "Accessible parking bay (Disabled Person's Parking Permit only)";
      places = label(osm.places); sets = off.datasets; built = (osm.built || "").slice(0, 10);
      spots = osm.spots.concat(off.spots);
      var dl = box.querySelector("datalist");
      places.forEach(function (p) { var o = document.createElement("option"); o.value = p[0]; dl.appendChild(o); });
      Object.keys(labels).forEach(function (c) {
        var id = "pk-c-" + c, lab = el("label", "pk-cat"), box2 = el("input");
        box2.type = "checkbox"; box2.id = id; box2.value = c; box2.checked = !!ON[c];
        box2.addEventListener("change", function () { if (here) show(); });
        lab.appendChild(box2); lab.appendChild(document.createTextNode(" " + labels[c])); cats.appendChild(lab);
      });
      [].forEach.call(box.querySelectorAll("form [disabled]"), function (e) { e.disabled = false; });
      status.textContent = "Type a town or area, or tap Near me. Data updated " + built + ".";
      var start = box.dataset.start;
      if (start) { var p = start.split(","); here = { y: +p[0], x: +p[1], name: p[2] }; show(); }
    }).catch(function () { status.textContent = "The parking data could not be loaded. Please try again later."; });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var p = findPlace(places, input.value);
      if (!p) { status.textContent = "No town or area called \"" + input.value.trim() + "\" in the list. Try a nearby town."; return; }
      input.value = p[0]; here = { y: p[1], x: p[2], name: p[0] }; show();
      if (p.others) status.textContent = "More than one place matches: showing " + p[0] + ". To choose another, start typing and pick it from the suggestions. " + status.textContent;
    });
    near.addEventListener("click", function () {
      if (!navigator.geolocation) { status.textContent = "This browser can't share your location. Type a town instead."; return; }
      status.textContent = "Asking your browser for your location (it stays on this device)…";
      navigator.geolocation.getCurrentPosition(function (pos) {
        here = { y: pos.coords.latitude, x: pos.coords.longitude, name: "you" }; show();
      }, function () { status.textContent = "Couldn't get your location. Type a town or area instead."; }, { timeout: 15000, maximumAge: 300000 });
    });

    function ticked() {
      var on = {};
      [].forEach.call(cats.querySelectorAll("input:checked"), function (c) { on[c.value] = 1; });
      return on;
    }
    function show() {
      var on = ticked();
      shown = spots.filter(function (s) { return on[s.c]; })
        .map(function (s) { return { s: s, k: km(s.y, s.x, here.y, here.x) }; })
        .filter(function (r) { return r.k <= MAX_KM; })
        .sort(function (a, b) { return a.k - b.k; }).slice(0, SHOW);
      list.textContent = "";
      shown.forEach(function (r) { list.appendChild(item(r.s, r.k)); });
      status.textContent = shown.length
        ? "The " + shown.length + " nearest to " + here.name + ", closest first. Check the signs when you get there."
        : "Nothing of the kinds you ticked within " + MAX_KM + " km of " + here.name + ". Tick more kinds above, or try a nearby town.";
      mapRow.hidden = !shown.length;
      if (map) draw();
    }
    function item(s, k) {
      var li = el("li", "pk-item pk-" + s.c), top = el("p", "pk-name");
      top.appendChild(el("strong", null, s.n || (s.c === "accessible" ? "Accessible bay" : "Car park without a name")));
      top.appendChild(document.createTextNode(" "));
      top.appendChild(el("span", "pk-badge", labels[s.c]));
      li.appendChild(top);
      var facts = [dist(k) + " away"];
      if (s.h) facts.push("Hours: " + s.h);
      if (s.m) facts.push("Longest stay: " + s.m);
      if (s.f) facts.push("Charges: " + s.f);
      if (s.k) facts.push(s.k + " spaces");
      if (s.w) facts.push("Accessible spaces: " + s.w);
      li.appendChild(el("p", "small", facts.join(" · ")));
      var src = el("p", "small muted");
      if (s.c === "accessible") {
        var ds = sets[s.s] || {};
        src.textContent = "Official: " + (ds.publisher || "council") + " open data" + (ds.modified ? ", updated " + ds.modified : "") + ". ";
      } else {
        src.textContent = "Community data (OpenStreetMap)" + (s.d ? ", last checked " + s.d : "") + ". ";
      }
      // Google's link opens the Google Maps app where it's installed (Android, and iPhone if added), else the website.
      // Apple devices also get Apple Maps (Apple's unified Maps link: iOS 18.4 / macOS 15.4 and later).
      src.appendChild(document.createTextNode("Directions: "));
      var go = el("a", null, "Google Maps");
      go.href = "https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=" + s.y + "," + s.x;
      go.rel = "noopener"; src.appendChild(go);
      if (APPLE) {
        src.appendChild(document.createTextNode(" or "));
        var ap = el("a", null, "Apple Maps");
        ap.href = "https://maps.apple.com/directions?mode=driving&destination=" + s.y + "," + s.x;
        ap.rel = "noopener"; src.appendChild(ap);
      }
      if (s.id) {
        src.appendChild(document.createTextNode(" · "));
        var fix = el("a", null, "See or fix it on OpenStreetMap");
        fix.href = "https://www.openstreetmap.org/" + OSM_TYPE[s.id[0]] + "/" + s.id.slice(1);
        fix.rel = "noopener"; src.appendChild(fix);
      }
      li.appendChild(src);
      return li;
    }

    box.querySelector("[data-map]").addEventListener("click", function () {
      if (map) return mapBox.scrollIntoView({ block: "nearest" });
      this.disabled = true; mapBox.hidden = false;
      mapBox.innerHTML = '<p class="small muted">Loading the map…</p>';
      var css = document.createElement("link"); css.rel = "stylesheet"; css.href = VENDOR + "leaflet.css"; document.head.appendChild(css);
      (window.L ? Promise.resolve() : script(VENDOR + "leaflet.js")).then(function () {
        mapBox.innerHTML = '<div class="pk-map-view" role="region" aria-label="Street map of the car parks in the list"></div>' +
          '<p class="small muted">Map pictures © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, loaded from OpenStreetMap\'s servers only now that you asked for the map.</p>';
        map = L.map(mapBox.firstChild, { scrollWheelZoom: false });
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
        layer = L.layerGroup().addTo(map);
        draw();
      }).catch(function () { mapBox.innerHTML = '<p class="small muted">The map could not be loaded. The list above has everything.</p>'; });
    });
    function draw() {
      var st = getComputedStyle(document.documentElement), accent = st.getPropertyValue("--accent").trim(), warn = st.getPropertyValue("--dg-warn").trim(), ink = st.getPropertyValue("--text").trim();
      layer.clearLayers();
      var pts = [[here.y, here.x]];
      L.circleMarker([here.y, here.x], { radius: 5, color: ink, weight: 2, fillOpacity: 0 }).bindTooltip(here.name === "you" ? "You" : here.name).addTo(layer);
      shown.forEach(function (r, i) {
        var s = r.s, free = s.c === "free" || s.c === "free-limited" || s.c === "park-ride";
        var tip = el("span", null, (i + 1) + ". " + (s.n || "Car park") + ": " + labels[s.c] + ", " + dist(r.k));
        L.circleMarker([s.y, s.x], free ? { radius: 7, color: accent, weight: 1, fillColor: accent, fillOpacity: 0.7 }
          : { radius: 6, color: s.c === "conditional" ? warn : ink, weight: 2, fillOpacity: 0 })
          .bindTooltip(tip).bindPopup(tip.cloneNode(true)).addTo(layer);
        pts.push([s.y, s.x]);
      });
      map.fitBounds(pts, { padding: [20, 20], maxZoom: 16 });
    }
  };
})();
