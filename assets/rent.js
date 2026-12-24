// Irish Rent Reality Check (/rent/): the search, the rent, the chart, the affordability sums, the comparison and the budget list.
// The page (rent/index.html) already holds Dublin's figure and the county table; this takes over once /data/rent/rents.json arrives.
// All place names are inserted as text, never as HTML. Checked by scripts/rent_test.js.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  // Words. English is written here; the Gujarati and Hindi pages carry a list of the same phrases (<script id="rrWords">, from
  // _data/i18n/rent.yml). {0}, {1}... are filled in, so each language can put them in its own order. Whole sentences only.
  var T = $("rrWords") ? JSON.parse($("rrWords").textContent) : {};
  function t(s) { var a = arguments; return (T[s] || s).replace(/\{(\d)\}/g, function (m, i) { return a[+i + 1]; }); }
  var BEDS = { all: "all homes", "1": "1-bed homes", "2": "2-bed homes", "3": "3-bed homes", "4": "homes with 4+ beds" };
  var MAX = 3, OLD = 5;  // OLD: a figure more than this many half-years from the end is over two years old
  var DISTRICT = /^Dublin \d+W?$/;  // the RTB stopped publishing these totals after 2021 (same rule as scripts/rent_build.py)
  var eur = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
  var D, byId = {}, chart, ready = false, state = { area: "dublin", beds: "all", compare: [], budget: "" };

  // "2025H2" -> "July–December 2025"
  function when(p) { return t(p.slice(-1) === "1" ? "January–June {0}" : "July–December {0}", p.slice(0, 4)); }
  function short(p) { return t(p.slice(-1) === "1" ? "H1 {0}" : "H2 {0}", p.slice(0, 4)); }
  function beds(b) { return t(BEDS[b || state.beds]); }
  function series(id) { return (D.rent[id] || {})[state.beds] || []; }
  function lastIndex(s) { for (var i = s.length - 1; i >= 0; i--) if (s[i] != null) return i; return -1; }
  function label(p) { return p.level === "county" ? "Co. " + p.name : p.name; }
  function signed(v, text) { return (v >= 0 ? "+" : "−") + text; }
  function el(tag, text, cls) { var e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; }
  function say(text) { $("say").textContent = text; }  // one short line for screen readers per change
  function pick(name, value) { document.querySelectorAll('input[name="' + name + '"]').forEach(function (r) { r.checked = r.value === value; }); }
  function onPick(name, f) { $(name).addEventListener("change", function (e) { if (e.target.name === name) f(e.target.value); }); }

  // An error under a field ("" clears it), tied to the field for screen readers by aria-describedby in the page.
  function error(input, id, text) {
    $(id).textContent = text; $(id).hidden = !text;
    if (text) { input.setAttribute("aria-invalid", "true"); say(text); } else input.removeAttribute("aria-invalid");
  }
  // "€2,800" -> 2800, empty -> null, anything else (letters, zero, minus, over max) -> NaN
  function money(input, max) {
    var t = input.value.replace(/[€,\s]/g, "");
    return t === "" ? null : /^\d+(\.\d+)?$/.test(t) && +t > 0 && +t <= max ? +t : NaN;
  }
  function commas(input, max) { var v = money(input, max); if (v) input.value = v.toLocaleString("en-IE"); }

  // ---- Address bar <-> state ----
  function readUrl() {
    var q = new URLSearchParams(location.search);
    if (byId[q.get("area")]) state.area = q.get("area");
    if (BEDS[q.get("beds")]) state.beds = q.get("beds");
    state.compare = (q.get("compare") || "").split(",").filter(function (id, i, a) {
      return byId[id] && id !== state.area && a.indexOf(id) === i;
    }).slice(0, MAX - 1);
    var b = parseInt(q.get("budget"), 10);
    if (b > 0 && b <= 20000) state.budget = String(b);
  }
  function writeUrl() {
    var q = new URLSearchParams();
    q.set("area", state.area);
    q.set("beds", state.beds);
    if (state.compare.length) q.set("compare", state.compare.join(","));
    if (state.budget) q.set("budget", state.budget);  // the visitor's own pay is never put in the link
    history.replaceState(null, "", location.pathname + "?" + q.toString().replace(/%2C/g, ",") + location.hash);
  }

  // ---- Search box: type part of a name, arrows and Enter or a tap to choose ----
  function norm(s) { return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }
  var GROUPS = ["Counties", "Towns and cities", "Neighbourhoods and smaller areas", "Whole Dublin districts (no current figure)"];
  function groupOf(p) { return p.level === "county" ? 0 : DISTRICT.test(p.name) ? 3 : p.level === "town" ? 1 : 2; }
  // How many letters have to be added, dropped or changed to turn one word into the other (as in assets/islands/parkingmap.js).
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
  // Places whose name is a slip or two away ("galwya", "maynoth"), nearest first. Short words and numbers must be exact.
  function closest(words) {
    return D.places.map(function (p) {
      var keys = p.key.split(" "), off = 0;
      words.forEach(function (w) {
        var may = /\d/.test(w) || w.length < 4 ? 0 : w.length < 6 ? 1 : 2;
        var d = Math.min.apply(null, keys.map(function (k) { return slips(k, w); })); off += d <= may ? d : 99;
      });
      return { p: p, off: off };
    }).filter(function (r) { return r.off < 99; }).sort(function (a, b) { return a.p.group - b.p.group || a.off - b.off || a.p.name.localeCompare(b.p.name); }).map(function (r) { return r.p; });
  }
  function find(text) {
    var words = norm(text).replace(/^(co|county) (?=.)/, "").replace(/^d ?0?(\d+w?)$/, "dublin $1").split(" ").filter(Boolean);  // "D8", "D08" and "D6W" too
    if (!words.length) return ["dublin", "cork-city", "galway-city", "limerick-city", "waterford-city"].map(function (id) { return byId[id]; }).filter(Boolean);
    var hits = D.places.filter(function (p) { return words.every(function (w) { return (" " + p.key).indexOf(" " + w) >= 0; }); });
    return !hits.length ? closest(words) : hits.sort(function (a, b) { return a.group - b.group || (b.key.indexOf(words[0]) === 0) - (a.key.indexOf(words[0]) === 0) || a.name.localeCompare(b.name); });
  }
  // f.choose(place) on a choice; f.rest() is the text to show when the visitor leaves without typing.
  function searchBox(input, list, err, f) {
    var opts = [], at = -1, typed = false;
    function close() { list.hidden = true; at = -1; input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant"); }
    function mark(i) {
      at = i;
      opts.forEach(function (o, k) { o.li.classList.toggle("at", k === i); o.li.setAttribute("aria-selected", k === i); });
      if (i >= 0) { input.setAttribute("aria-activedescendant", opts[i].li.id); opts[i].li.scrollIntoView({ block: "nearest" }); } else input.removeAttribute("aria-activedescendant");
    }
    function open() {
      var text = typed ? input.value : "", found = find(text), box = null, last = -1, n = 0, more = false;
      list.textContent = ""; opts = [];
      found.forEach(function (p) {
        if (p.group !== last) {
          last = p.group; n = 0;
          box = el("div"); box.setAttribute("role", "group"); box.setAttribute("aria-label", t(GROUPS[last]));
          var g = el("div", t(GROUPS[last]), "g"); g.setAttribute("aria-hidden", "true"); box.append(g); list.append(box);
        }
        if (++n > 12) { more = true; return; }  // enough to choose from; typing more narrows it
        var li = el("div", label(p), "o"), k = opts.length;
        li.id = list.id + k; li.setAttribute("role", "option"); li.setAttribute("aria-selected", "false");
        li.append(el("span", p.last < D.periods.length - OLD ? t("figures end {0}", D.periods[Math.max(p.last, 0)].slice(0, 4)) : p.level === "county" || p.name.indexOf(p.county) >= 0 ? "" : "Co. " + p.county));
        li.onclick = function () { choose(p); };
        opts.push({ p: p, li: li }); box.append(li);
      });
      if (more) list.append(el("div", t("Keep typing to see more places"), "m"));
      list.hidden = !opts.length; input.setAttribute("aria-expanded", String(!!opts.length)); mark(-1);
      if (typed) say(!opts.length ? t("No places found") : t(more ? "{0} or more places" : opts.length === 1 ? "{0} place" : "{0} places", opts.length));
    }
    function choose(p) { typed = false; close(); error(input, err, ""); f.choose(p); }
    function submit() {  // the typed text, or nothing typed: true when there is a place to show
      if (!typed || !input.value.trim()) { typed = false; input.value = f.rest(); close(); return true; }
      var p = at >= 0 ? opts[at].p : norm(input.value) && find(input.value)[0];  // no Latin letters or digits: nothing to look up
      if (p) { choose(p); return true; }
      close(); error(input, err, t("No place called “{0}”. Try the county instead.", input.value.trim())); return false;
    }
    input.addEventListener("focus", function () { if (!typed) input.select(); if (innerWidth <= 640) input.scrollIntoView({ block: "start" }); open(); });
    input.addEventListener("click", function () { if (list.hidden) open(); });
    input.addEventListener("input", function () { typed = true; error(input, err, ""); open(); });
    input.addEventListener("blur", function () { close(); if (!typed || !input.value.trim()) { typed = false; input.value = f.rest(); } });
    input.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault(); if (list.hidden) open();
        if (opts.length) mark(e.key === "ArrowDown" ? (at + 1) % opts.length : (at <= 0 ? opts.length : at) - 1);
      } else if (e.key === "Enter") { e.preventDefault(); if (at >= 0) choose(opts[at].p); else submit(); }
      else if (e.key === "Escape") { typed = false; input.value = f.rest(); error(input, err, ""); close(); }
    });
    list.addEventListener("pointerdown", function (e) { e.preventDefault(); });  // keep the cursor in the box while choosing
    return { submit: submit, reset: function () { typed = false; input.value = f.rest(); error(input, err, ""); } };
  }

  // ---- Browse by county ----
  function fillCounties() {
    D.places.filter(function (p) { return p.level === "county"; }).forEach(function (p) { $("county").add(new Option(p.name, p.county)); $("fcounty").add(new Option(t("Towns and areas in {0}", p.name), p.county)); });
  }
  function fillAreas(county) {
    var sel = $("area"); sel.textContent = "";
    [0, 1, 2, 3].forEach(function (g) {
      var list = D.places.filter(function (p) { return p.county === county && p.group === g; });
      if (!list.length) return;
      var parent = sel;
      if (g) { parent = document.createElement("optgroup"); parent.label = t(GROUPS[g]); sel.appendChild(parent); }
      list.forEach(function (p) { parent.appendChild(new Option(g ? p.name : t("All of County {0}", p.name), p.id)); });
    });
  }

  // ---- The rent ----
  function renderCard() {
    var p = byId[state.area], s = series(state.area), i = lastIndex(s), P = D.periods, old = i < P.length - OLD;
    var note = $("rentNote"), ul = $("rentChanges");
    $("rentWhere").textContent = label(p) + ", " + beds();
    $("rentTag").hidden = i < 0; $("rentNow").classList.toggle("words", i < 0); $("snap").classList.toggle("old", i >= 0 && old);
    document.querySelectorAll('input[name="beds"]').forEach(function (r) {
      var none = lastIndex((D.rent[p.id] || {})[r.value] || []) < 0;
      r.parentNode.classList.toggle("none", none);
      r.setAttribute("aria-label", none ? t("{0}, no figure published", beds(r.value)) : beds(r.value));
    });
    ul.textContent = "";
    if (i < 0) {
      $("rentNow").textContent = t("Not published");
      note.hidden = false;
      note.textContent = t("The RTB has never published an average for {0} here, usually because too few new tenancies were registered. Try “All” bedrooms or a bigger area.", beds());
      return;
    }
    $("rentNow").textContent = ""; $("rentNow").append(eur.format(s[i]), el("small", " " + t("a month")));
    $("rentWhen").textContent = when(P[i]);
    $("rentFresh").textContent = t(old ? ", not current" : i < P.length - 1 ? ", latest published" : ", latest from the CSO");
    [1, 5, 10].forEach(function (y) {
      var j = i - 2 * y, li = el("li"), has = j >= 0 && s[j] != null, d = has && s[i] - s[j];
      if (has) li.append(el("span", t(y === 1 ? "1 year, from {1}" : "{0} years, from {1}", y, eur.format(s[j]))), eur.format(d).charAt(0) === "-" ? "−" + eur.format(-d) : "+" + eur.format(d), el("b", signed(d, Math.abs(Math.round((s[i] / s[j] - 1) * 100)) + "%")));
      else li.append(el("span", t(y === 1 ? "1 year: no figure for {1}" : "{0} years: no figure for {1}", y, j >= 0 ? short(P[j]) : t("then"))));
      ul.appendChild(li);
    });
    note.hidden = i === P.length - 1;
    if (note.hidden) return;
    if (DISTRICT.test(p.name)) {
      var a = el("a", t("See every neighbourhood")), now = D.places.filter(function (q) { return q.name.slice(-p.name.length - 2) === ", " + p.name && series(q.id)[P.length - 1] != null; })
        .map(function (q) { return { v: series(q.id)[P.length - 1], n: q.name.split(",")[0] }; }).sort(function (x, y) { return x.v - y.v; });
      a.href = "/rent/" + p.id + "/";
      note.textContent = t("Not a current figure. The RTB no longer publishes one average for all of {0}: its last was for {1}.", p.name, when(P[i])) + " " +
        (now.length > 1 ? t("In {0}, its neighbourhoods averaged from {1} ({2}) to {3} ({4}) for {5}.", when(P[P.length - 1]), eur.format(now[0].v), now[0].n, eur.format(now[now.length - 1].v), now[now.length - 1].n, beds()) + " " : "");
      note.append(a, ".");
    } else note.textContent = t("No average was published for {0} here, usually because too few new tenancies were registered, so this is the latest figure available, from {1}.", when(P[P.length - 1]), when(P[i]));
  }

  // ---- Chart, its places and its table ----
  var css = function (v) { return getComputedStyle($("rr")).getPropertyValue(v).trim(); };
  var COLOURS = ["--line-1", "--line-2", "--line-3"], DASHES = [[], [8, 5], [2, 4]], range = 0;  // range: half-years shown, 0 = all
  function shown() { return [state.area].concat(state.compare); }
  function remover(id, text) {
    var b = el("button", text);
    b.type = "button"; b.setAttribute("aria-label", t("Remove {0} from the comparison", label(byId[id])));
    b.onclick = function () { state.compare = state.compare.filter(function (x) { return x !== id; }); update(); $("addPlace").focus({ preventScroll: true }); };
    return b;
  }
  function renderChips() {
    var ul = $("chips"), full = state.compare.length >= MAX - 1; ul.textContent = "";
    shown().forEach(function (id, k) {
      var li = el("li"), sw = el("i");
      sw.style.borderColor = css(COLOURS[k]); sw.style.borderTopStyle = k === 0 ? "solid" : k === 1 ? "dashed" : "dotted";
      li.append(sw, label(byId[id]));
      if (k > 0) {
        li.appendChild(remover(id, "×"));
      }
      ul.appendChild(li);
    });
    $("addPlace").disabled = full; $("addPlace").placeholder = t(full ? "Remove one to add another" : "Type a county, town or area");
  }
  function renderTable() {
    var ids = shown(), table = el("table"), head = table.createTHead().insertRow(), body = table.createTBody();
    [t("Half-year")].concat(ids.map(function (id) { return label(byId[id]); })).forEach(function (h) { var th = el("th", h); th.scope = "col"; head.appendChild(th); });
    for (var i = D.periods.length - 1; i >= 0; i--) {  // newest first
      var r = body.insertRow(); r.insertCell().textContent = short(D.periods[i]);
      ids.forEach(function (id) { var v = series(id)[i]; r.insertCell().textContent = v == null ? "–" : eur.format(v); });
    }
    $("trendTable").textContent = ""; $("trendTable").appendChild(table);
  }
  function describe() {
    // Text alternative for the chart: first and latest published figure for each area.
    return t("Line chart of average monthly rent for new tenancies, {0}.", beds()) + " " + shown().map(function (id) {
      var s = series(id), i = lastIndex(s), f = s.findIndex(function (v) { return v != null; });
      return i < 0 ? t("{0}: no figures published.", label(byId[id])) : t("{0}: {1} in {2}, {3} in {4}.", label(byId[id]), eur.format(s[f]), short(D.periods[f]), eur.format(s[i]), short(D.periods[i]));
    }).join(" ") + " " + t("The numbers are also in the table below the chart.");
  }
  // The half-year being read: the line above the chart, moved by the slider under it (arrow keys work) or by sliding on the chart.
  function readAt(i, hovering) {
    var from = D.periods.length - $("readAt").max - 1, at = +i + from;
    $("readAt").value = i;
    $("readOut").textContent = when(D.periods[at]) + ": " + shown().map(function (id) { var v = series(id)[at]; return label(byId[id]) + " " + (v == null ? t("not published") : eur.format(v)); }).join(" · ");
    $("readAt").setAttribute("aria-valuetext", $("readOut").textContent);
    if (chart && !hovering) { chart.setActiveElements(+i === +$("readAt").max ? [] : chart.data.datasets.map(function (d, k) { return { datasetIndex: k, index: +i }; })); chart.draw(); }
  }

  // With two or three places, each line's name sits at its end (wide screens; on phones the names above the chart do the job).
  var names = { id: "names", afterDatasetsDraw: function (c) {
    if (c.data.datasets.length < 2 || c.width < 560) return;
    var y0 = -99, g = c.ctx;
    g.save(); g.font = "600 13px " + css("--font"); g.fillStyle = css("--text"); g.textBaseline = "middle";
    c.data.datasets.map(function (d, k) { var i = lastIndex(d.data), pt = i < 0 ? null : c.getDatasetMeta(k).data[i]; return pt && { y: pt.y, t: d.label }; })
      .filter(Boolean).sort(function (a, b) { return a.y - b.y; })
      .forEach(function (l) { y0 = Math.max(l.y, y0 + 17); g.fillText(l.t, c.chartArea.right + 8, y0, 130); });
    g.restore();
  } };
  function renderChart() {
    var from = range ? Math.max(0, D.periods.length - 1 - range) : 0, n = D.periods.length - 1 - from;
    $("trend").setAttribute("aria-label", describe());
    $("readAt").max = n;
    if (!window.Chart) return readAt(n);
    var data = { labels: D.periods.slice(from).map(short), datasets: shown().map(function (id, k) {
      return { label: label(byId[id]), data: series(id).slice(from), borderColor: css(COLOURS[k]), backgroundColor: css(COLOURS[k]), borderDash: DASHES[k], borderWidth: 2.5,
        // a figure with gaps on both sides has no line to sit on, so draw it as a dot
        pointRadius: function (c) { var d = c.dataset.data, i = c.dataIndex; return d[i] != null && d[i - 1] == null && d[i + 1] == null ? 3 : 0; }, pointHoverRadius: 5, spanGaps: false };
    }) };
    if (!chart) {
      Chart.defaults.font.family = css("--font");
      chart = new Chart($("trend"), { type: "line", data: data, plugins: [names], options: {
        responsive: true, maintainAspectRatio: false, animation: false, interaction: { mode: "index", intersect: false },
        onHover: function (e, els) { if (els.length) readAt(els[0].index, true); },
        layout: { padding: { right: function (c) { return c.chart.data.datasets.length > 1 && c.chart.width >= 560 ? 140 : 8; } } },
        plugins: { legend: { display: false }, tooltip: { enabled: matchMedia("(hover: hover)").matches, callbacks: { label: function (c) { return c.dataset.label + ": " + (c.parsed.y == null ? t("not published") : eur.format(c.parsed.y)); } } } },
        scales: { x: { ticks: { autoSkip: false, maxRotation: 0, callback: function (v, i) {
                    // January–June points only: every year for 5 years, else every 2 (every 4 for all years on phones)
                    var p = D.periods[D.periods.length - this.chart.data.labels.length + i], y = +p.slice(0, 4), step = range === 10 ? 1 : !range && this.chart.width < 600 ? 4 : 2;
                    return p.slice(-1) === "1" && y % step === 0 ? String(y) : null;
                  } }, grid: { display: false } },
                  y: { beginAtZero: true, ticks: { maxTicksLimit: 6, callback: function (v) { return eur.format(v); } } } }
      } });
    } else chart.data = data;
    ["x", "y"].forEach(function (a) { chart.options.scales[a].ticks.color = css("--muted"); chart.options.scales[a].grid.color = css("--line"); });
    chart.update(); readAt(n);
  }

  // ---- Affordability: one person's share of the rent against typical (or the visitor's own) take-home pay ----
  function renderAfford() {
    var s = series(state.area), i = lastIndex(s), c = byId[state.area].county, inc = D.income.counties[c], P = D.periods;
    var mine = money($("myPay"), 100000), pay = mine || inc.take_home, box = $("affordMeter"), text = $("affordText");
    var people = +document.querySelector('input[name="people"]:checked').value, limit = +$("limit").value;
    error($("myPay"), "payError", mine !== mine ? t("Enter a monthly amount above €0, in numbers, such as 2,800.") : "");
    $("limitOut").textContent = limit + "%"; $("limit").setAttribute("aria-valuetext", limit + "%");
    $("paySource").textContent = mine ? t("Your own pay") : t("Our estimate from Co. {0} pay", c);
    // The tax sentence comes from the data file, in English: its numbers are lifted out, so the rest can be translated.
    var rates = [], tax = D.income.tax_text.replace(/\d[\d,.]*\d|\d/g, function (n) { rates.push(n); return "{" + (rates.length - 1) + "}"; });
    $("affordHow").textContent = t("Typical pay is the median weekly earnings of employees living in Co. {0} in {1} (€{2} a week, before tax), from CSO table DEA05. Half of employees earn more and half less; part-time jobs are included.", c, D.income.year, inc.weekly.toFixed(2)) + " " +
      t("Take-home pay is our estimate for a single person paying tax through PAYE, {0} Your own situation (pension, partner, credits) will differ.", t.apply(null, [tax].concat(rates)));
    box.hidden = i < P.length - OLD;
    if (i < 0) { text.textContent = t("No average rent is published for this choice, so there is nothing to compare."); return; }
    if (box.hidden) { text.textContent = t("The latest rent published here is from {0}, too old to compare with today's pay.", when(P[i])); return; }
    var rent = s[i] / people, pct = Math.round(rent / pay * 100), left = pay - rent;
    var whole = eur.format(s[i]), part = eur.format(rent);
    text.textContent = (mine ? (people > 1 ? t("Your share of {0} is {1}: {2}% of your take-home pay ({3} a month).", whole, part, pct, eur.format(mine)) : t("{0} is {1}% of your take-home pay ({2} a month).", part, pct, eur.format(mine))) :
      people > 1 ? t("Your share of {0} is {1}: {2}% of typical take-home pay in Co. {3} (about {4} a month after tax, for one person on the county's median pay, paying an equal share).", whole, part, pct, c, eur.format(inc.take_home)) :
        t("{0} is {1}% of typical take-home pay in Co. {2} (about {3} a month after tax, for one person on the county's median pay, paying the whole rent).", part, pct, c, eur.format(inc.take_home))) +
      (i < P.length - 1 ? " " + t("The rent is from {0}.", when(P[i])) : "");
    $("barRent").style.width = Math.min(pct, 100) + "%"; $("barRent").textContent = pct >= 25 ? t("Rent {0}", part) : "";
    $("barLeft").textContent = left > 0 && pct <= 80 ? t("{0} left", eur.format(left)) : "";
    $("barMark").style.left = $("barLimit").style.left = limit + "%"; $("barLimit").textContent = t("your {0}% limit", limit);
    $("affPct").textContent = pct + "%";
    $("affLeft").textContent = eur.format(Math.abs(left)); $("affLeftText").textContent = t(left >= 0 ? "left after rent" : "short every month");
    $("affMax").textContent = eur.format(pay * limit / 100); $("affMaxText").textContent = t(people > 1 ? "your share at your {0}% limit" : "rent at your {0}% limit", limit);
  }

  // ---- Up to three places side by side, for the same bedrooms ----
  function renderCompare() {
    var ids = shown(), P = D.periods, mine = money($("myPay"), 100000), people = +document.querySelector('input[name="people"]:checked').value;
    var F = ids.map(function (id) {
      var s = series(id), i = lastIndex(s), c = byId[id].county, pc = function (y) { var j = i - 2 * y; return i < 0 || j < 0 || s[j] == null ? t("no figure") : signed(s[i] - s[j], Math.abs(Math.round((s[i] / s[j] - 1) * 100)) + "%"); };
      return { id: id, i: i, v: s[i], y1: pc(1), y10: pc(10), share: i < 0 ? "–" : i < P.length - OLD ? t("too old to say") : Math.round(s[i] / people / (mine || D.income.counties[c].take_home) * 100) + "%" };
    });
    $("compareTable").textContent = ""; $("compareNote").hidden = true;
    if (ids.length < 2) { $("compareSum").textContent = t("Add a place to see it side by side with {0}, for {1}.", label(byId[state.area]), beds()); return; }
    var known = F.filter(function (f) { return f.i >= 0; }), same = known.every(function (f) { return f.i === known[0].i; });
    var byRent = known.slice().sort(function (a, b) { return a.v - b.v; }), lo = byRent[0], hi = byRent[byRent.length - 1];
    $("compareSum").textContent = t("For {0}:", beds()) + " " + (known.length < 2 ? t("there is only one published figure, so there is nothing to compare.") :
      !same ? t("the figures are from different half-years, so no difference is shown.") :
      lo.v === hi.v ? t("the averages are the same.") : t(known.length > 2 ? "{0} is the cheapest, {1} a month less than {2}." : "{0} is cheaper, {1} a month less than {2}.", label(byId[lo.id]), eur.format(hi.v - lo.v), label(byId[hi.id])));
    if (!same) { $("compareNote").hidden = false; $("compareNote").textContent = t("Rents from different half-years can't be compared fairly: part of any gap is only time passing. Check “Figure from” below."); }
    // Roles are written out because the phone layout shows the table as a grid, which makes some browsers forget it is a table.
    var table = el("table"), cell = function (row, tag, role, text, cls) { var c = el(tag, text, cls); c.setAttribute("role", role); if (tag === "th") c.scope = role === "columnheader" ? "col" : "row"; row.append(c); return c; };
    var line = function (part) { var tr = el("tr"); tr.setAttribute("role", "row"); part.append(tr); return tr; };
    table.setAttribute("role", "table"); table.setAttribute("aria-labelledby", "compare-title"); table.style.setProperty("--n", ids.length);
    var head = line(table.createTHead()); cell(head, "th", "columnheader", "");
    F.forEach(function (f, k) {
      var th = cell(head, "th", "columnheader", ""), sw = el("i");
      sw.style.borderColor = css(COLOURS[k]); sw.style.borderTopStyle = k === 0 ? "solid" : k === 1 ? "dashed" : "dotted";
      th.append(sw, label(byId[f.id])); if (k) th.append(document.createElement("br"), remover(f.id, t("Remove")));
    });
    var body = table.createTBody();
    [[t("Average rent a month"), function (f) { return f.i < 0 ? t("Not published") : eur.format(f.v); }, "v"],
      [t("Compared with {0}", label(byId[state.area])), function (f, k) { var d = f.v - F[0].v; return !k || f.i < 0 || F[0].i < 0 || f.i !== F[0].i ? "–" : (d === 0 ? t("the same") : signed(d, eur.format(Math.abs(d))) + " (" + signed(d, Math.abs(Math.round(d / F[0].v * 100)) + "%") + ")"); }],
      [t("Change on a year"), function (f) { return f.y1; }], [t("Change in ten years"), function (f) { return f.y10; }],
      [t(mine ? "Share of your pay" : "Share of typical pay there") + (people > 1 ? t(", rent split by {0}", people) : ""), function (f) { return f.share; }],
      [t("Figure from"), function (f) { return f.i < 0 ? "–" : when(P[f.i]); }]
    ].forEach(function (m) { var tr = line(body); cell(tr, "th", "rowheader", m[0]); F.forEach(function (f, k) { cell(tr, "td", "cell", m[1](f, k), m[2]); }); });
    $("compareTable").append(table);
  }

  // ---- Budget: places whose latest average is within it, 20 at a time ----
  var show20 = 20;
  function renderFinder() {
    var list = $("finderList"), budget = parseInt(state.budget, 10), P = D.periods, last = P.length - 1, where = $("fcounty").value, sort = $("fsort").value;
    var kind = where === "*" ? ["{0} whole county averages {1} a month or less for {2}.", "{0} whole counties average {1} a month or less for {2}."] :
      where ? ["{0} town or area averages {1} a month or less for {2} in Co. {3}.", "{0} towns and areas average {1} a month or less for {2} in Co. {3}."] :
        ["{0} town or area averages {1} a month or less for {2}.", "{0} towns and areas average {1} a month or less for {2}."];
    list.textContent = ""; $("finderMore").hidden = true;
    if (!(budget > 0)) { $("finderCount").textContent = t("Enter a budget to see the places where the average new rent is at or under it."); return; }
    var all = [], old = 0;
    D.places.forEach(function (p) {
      if (where === "*" ? p.level !== "county" : p.level === "county" || (where && p.county !== where)) return;
      var s = series(p.id), i = lastIndex(s);
      if (i < P.length - OLD) return;  // over two years old: never listed
      if (i < last && !$("fold").checked) { if (s[i] <= budget) old++; return; }
      all.push({ p: p, rent: s[i], i: i });
    });
    var fits = all.filter(function (f) { return f.rent <= budget; }), name = function (a, b) { return a.p.name.localeCompare(b.p.name); };
    fits.sort(function (a, b) { return (sort === "name" ? 0 : sort === "low" ? a.rent - b.rent : b.rent - a.rent) || name(a, b); });
    fits.slice(0, show20).forEach(function (f) {
      var li = el("li"), a = el("a", label(f.p)), gap = budget - f.rent;
      a.href = "?area=" + f.p.id + "&beds=" + state.beds + "&budget=" + budget;
      li.append(a, el("b", eur.format(f.rent)), el("span", (f.p.level === "county" ? "" : "Co. " + f.p.county + " · ") + (gap ? t("{0} under", eur.format(gap)) : t("exactly your budget")) + (f.i < last ? " · " + t("figure from {0}", when(P[f.i])) : ""))); list.appendChild(li);
    });
    var low = all.sort(function (a, b) { return a.rent - b.rent || name(a, b); })[0];
    $("finderCount").textContent = t(fits.length === 1 ? kind[0] : kind[1], fits.length || t("No"), eur.format(budget), beds(), where) +
      (!fits.length && low ? " " + t("The lowest average is {0}, in {1}.", eur.format(low.rent), label(low.p)) : "") +
      (old ? " " + t(old === 1 ? "{0} more has only an older figure." : "{0} more have only an older figure.", old) : "");
    $("finderMore").hidden = fits.length <= show20;
    if (!$("finderMore").hidden) $("finderMore").firstChild.textContent = t("Show more ({0} left)", fits.length - show20);
  }

  function save(blob, name) {
    var a = el("a");
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }
  // The places on the chart, for the chosen bedrooms, one row per published figure. The first character tells Excel it is UTF-8.
  function csv() {
    var q = function (v) { v = String(v); return /[",]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var rows = [["Place", "County", "Bedrooms", "Half-year", "Average monthly rent (€)", "Source"]];
    shown().forEach(function (id) { series(id).forEach(function (v, i) { if (v != null) rows.push([byId[id].name, byId[id].county, state.beds === "4" ? "4+" : state.beds, D.periods[i], v, "RTB via CSO table RIH02, CC BY 4.0, malavnaik.com/rent"]); }); });
    return "\ufeff" + rows.map(function (r) { return r.map(q).join(","); }).join("\r\n") + "\r\n";
  }
  $("csvBtn").onclick = function () { save(new Blob([csv()], { type: "text/csv;charset=utf-8" }), "irish-rent-" + shown().join("-vs-") + "-" + state.beds + ".csv"); };

  // ---- Share image: a 1200×630 PNG of the current view, in the page's light colours whatever the theme, so it looks the same everywhere ----
  var INK = { bg: "#F7F8F5", text: "#111815", muted: "#55625B", line: "#D5DBD3", caution: "#8A4B00", accent: "#087A50", lines: ["#087A50", "#CF7200", "#5A5FD0"] };
  function fit(g, text, max) { while (g.measureText(text).width > max && text.length > 4) text = text.slice(0, -2) + "…"; return text; }
  // opts: { title, big, sub, old, lines: [{ name, data }] }; old: the figure isn't current. Also used once to make the site's default share image (images/rent/og.png).
  window.rentShareImage = function (opts) {
    var c = document.createElement("canvas"), g = c.getContext("2d"), P = D.periods, X0 = 60, X1 = 1140, Y0 = 330, Y1 = 520;
    c.width = 1200; c.height = 630;
    g.fillStyle = INK.bg; g.fillRect(0, 0, 1200, 630);
    g.fillStyle = INK.accent; g.font = "600 22px 'JetBrains Mono', monospace"; g.fillText("IRISH RENT REALITY CHECK", X0, 70);
    g.fillStyle = INK.text; g.font = "400 50px 'Instrument Serif', Georgia, serif"; g.fillText(fit(g, opts.title, 1080), X0, 124);
    for (var size = 80; size > 40; size -= 4) { g.font = "700 " + size + "px Inter, sans-serif"; if (g.measureText(opts.big).width <= 1080) break; }
    g.fillText(fit(g, opts.big, 1080), X0, 210);  // shrink a long headline first; cut it only as a last resort
    g.fillStyle = opts.old ? INK.caution : INK.text; g.font = "600 28px Inter, sans-serif"; g.fillText(fit(g, opts.sub, 1080), X0, 258);
    var all = [].concat.apply([], opts.lines.map(function (l) { return l.data; })).filter(function (v) { return v != null; });
    var top = Math.ceil(Math.max.apply(null, all.concat([100])) / 500) * 500, x = function (i) { return X0 + 80 + (X1 - X0 - 80) * i / (P.length - 1); }, y = function (v) { return Y1 - (Y1 - Y0) * v / top; };
    g.font = "500 18px Inter, sans-serif"; g.lineWidth = 1;
    for (var v = 0; v <= top; v += top / 2) {  // three gridlines: €0, half, top
      g.strokeStyle = INK.line; g.beginPath(); g.moveTo(X0 + 80, y(v)); g.lineTo(X1, y(v)); g.stroke();
      g.fillStyle = INK.muted; g.fillText(eur.format(v), X0, y(v) + 6);
    }
    P.forEach(function (p, i) { if (p.slice(-1) === "1" && (p.slice(0, 4) - P[0].slice(0, 4)) % 4 === 0) g.fillText(p.slice(0, 4), x(i) - 20, Y1 + 28); });
    opts.lines.forEach(function (l, k) {
      g.strokeStyle = g.fillStyle = INK.lines[k]; g.lineWidth = k ? 4 : 5; g.setLineDash(k === 1 ? [14, 9] : k === 2 ? [3, 8] : []);
      g.beginPath();
      l.data.forEach(function (v, i) { if (v == null) return; (l.data[i - 1] == null ? g.moveTo : g.lineTo).call(g, x(i), y(v)); if (l.data[i - 1] == null && l.data[i + 1] == null) g.fillRect(x(i) - 4, y(v) - 4, 8, 8); });
      g.stroke(); g.setLineDash([]);
      if (opts.lines.length > 1) { g.font = "600 20px Inter, sans-serif"; g.fillRect(X0 + 70 + k * 300, 290, 26, 4); g.fillStyle = INK.text; g.fillText(fit(g, l.name, 260), X0 + 104 + k * 300, 298); }
    });
    g.fillStyle = INK.accent; g.font = "700 28px Inter, sans-serif"; g.fillText("malavnaik.com/rent", X0, 600);
    g.fillStyle = INK.muted; g.font = "500 18px Inter, sans-serif"; g.textAlign = "right"; g.fillText("Source: CSO / RTB, new tenancies, CC BY 4.0", X1, 598);
    return c;
  };
  // The picture and the CSV file are in English in every language: they are passed on, and the picture's fonts have only Latin letters.
  function downloadShare() {
    var words = T; T = {};
    var s = series(state.area), i = lastIndex(s), P = D.periods, j = i - 20;
    var change = i >= 0 && j >= 0 && s[j] != null ? " · " + (s[i] >= s[j] ? "up " : "down ") + Math.abs(Math.round((s[i] / s[j] - 1) * 100)) + "% in 10 years" : "";
    var c = rentShareImage({
      title: label(byId[state.area]) + ", " + beds(),
      big: i < 0 ? "Not published" : eur.format(s[i]) + " a month",
      sub: i < 0 ? "No average has been published here" : (i < P.length - OLD ? "Not current. Last published: " : "") + when(P[i]) + change,
      old: i >= 0 && i < P.length - OLD,
      lines: shown().map(function (id) { return { name: label(byId[id]), data: series(id) }; })
    });
    T = words;
    c.toBlob(function (blob) { save(blob, "irish-rent-" + state.area + "-" + state.beds + ".png"); }, "image/png");
  }
  $("shareBtn").onclick = function () {
    // wait for the site's fonts, so the picture uses them rather than a fallback
    Promise.all(["400 50px 'Instrument Serif'", "700 80px Inter", "600 22px 'JetBrains Mono'"].map(function (f) { return document.fonts.load(f); }))
      .then(downloadShare, downloadShare);
  };

  var search, add;
  function update() {
    var p = byId[state.area];
    $("county").value = p.county;
    if (!$("area").querySelector('option[value="' + p.id + '"]')) fillAreas(p.county);
    $("area").value = p.id;
    pick("beds", state.beds); $("fbeds").value = state.beds;
    search.reset(); add.reset();
    state.compare = state.compare.filter(function (id) { return id !== state.area; });
    writeUrl(); renderCard(); renderAfford(); renderChips(); renderTable(); renderChart(); renderCompare(); newFinder();
    $("barPlace").textContent = $("rentWhere").textContent + ": " + $("rentNow").textContent;
    if (ready) say($("rentWhere").textContent + ": " + $("rentNow").textContent + ($("rentTag").hidden ? "" : ", " + $("rentTag").textContent) + ".");
    ready = true;
  }
  function newFinder() { show20 = 20; renderFinder(); }
  function show(id) { state.area = id; update(); }
  function toAnswer() { if (innerWidth <= 880) $("snap").scrollIntoView({ block: "start" }); }

  function start(data) {
    D = data;
    D.places.forEach(function (p) { byId[p.id] = p; p.key = norm(p.name); p.group = groupOf(p); p.last = lastIndex((D.rent[p.id] || {}).all || []); });
    readUrl(); fillCounties(); fillAreas(byId[state.area].county);
    if (state.budget) $("budget").value = (+state.budget).toLocaleString("en-IE");
    $("place").disabled = false; $("place").placeholder = t("Type a county, town or area");
    search = searchBox($("place"), $("placeList"), "placeError", { rest: function () { return label(byId[state.area]); }, choose: function (p) { show(p.id); } });
    add = searchBox($("addPlace"), $("addList"), "addError", { rest: function () { return ""; }, choose: function (p) {
      if (shown().indexOf(p.id) >= 0) { $("addPlace").value = ""; error($("addPlace"), "addError", t("{0} is already in your comparison.", label(p))); return; }
      state.compare.push(p.id); update();
    } });

    $("rentPick").onsubmit = function (e) { e.preventDefault(); if (search.submit()) toAnswer(); else $("place").focus(); };
    onPick("beds", function (v) { state.beds = v; update(); });
    onPick("range", function (v) { range = +v; renderChart(); });
    onPick("people", function () { renderAfford(); renderCompare(); });
    $("fbeds").onchange = function () { state.beds = this.value; update(); };
    $("county").onchange = function () { var c = this.value; fillAreas(c); show(D.places.filter(function (p) { return p.county === c; })[0].id); };
    $("area").onchange = function () { show(this.value); };
    $("limit").oninput = renderAfford;
    $("myPay").oninput = function () { renderAfford(); renderCompare(); };
    $("readAt").oninput = function () { readAt(this.value); };
    $("myPay").onchange = function () { commas(this, 100000); say($("payError").hidden ? $("affordText").textContent : $("payError").textContent); };
    $("limit").onchange = function () { if (!$("affordMeter").hidden) say($("affMax").textContent + " " + $("affMaxText").textContent); };
    $("budget").oninput = function () {
      var b = money(this, 20000);
      error(this, "budgetError", b !== b ? t("Enter a monthly amount from €1 to €20,000, in numbers.") : "");
      state.budget = b ? String(Math.floor(b)) : ""; writeUrl(); newFinder();
    };
    $("fcounty").onchange = $("fsort").onchange = $("fold").onchange = function () { newFinder(); say($("finderCount").textContent); };
    $("finderMore").firstChild.onclick = function () { var n = show20; show20 += 20; renderFinder(); $("finderList").children[n].firstChild.focus(); };
    $("budget").onchange = function () { commas(this, 20000); if ($("budgetError").hidden) say($("finderCount").textContent); };
    update();

    new IntersectionObserver(function (e) { $("barPlace").hidden = e[0].isIntersecting || e[0].boundingClientRect.top > 0; }).observe($("snap"));
    new MutationObserver(function () { renderChips(); renderChart(); renderCompare(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    var sc = document.createElement("script");
    sc.src = "/assets/vendor/chart-4.4.1.umd.js";
    sc.onload = renderChart;
    sc.onerror = function () { document.querySelector(".rr-chart").hidden = true; $("trendBox").open = true; };  // no chart: show the numbers
    document.head.appendChild(sc);
  }

  $("countyFind").oninput = function () {
    var q = norm(this.value), n = 0;
    document.querySelectorAll(".rr-counties tbody tr").forEach(function (r) { r.hidden = norm(r.cells[0].textContent).indexOf(q) !== 0; if (!r.hidden) n++; });
    $("countyNone").hidden = n > 0;
  };
  fetch("/data/rent/rents.json").then(function (r) {
    if (!r.ok) throw new Error(r.status);
    return r.json();
  }).then(start).catch(function (e) {
    if (D) throw e;  // a fault in this script, not a missing file: leave it visible in the console
    $("rr").classList.add("rr-failed");  // hides everything that needs the file; Dublin's figure and the county table stay
    $("rentNote").hidden = false; $("rentNote").textContent = t("The search couldn't load. This is the figure for Co. Dublin; every county is in the table below.");
    $("retry").hidden = false; $("retry").firstChild.onclick = function () { location.reload(); };
  });
})();
