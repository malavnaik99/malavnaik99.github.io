// Employment permits (/employment-permits/): the employer search and the year picker. The page works without this file.
// Names are inserted as text, never as HTML. What a visitor types stays in their browser. Checked by scripts/permits_test.js.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var D = JSON.parse($("pm-data").textContent), MONTHS = "January,February,March,April,May,June,July,August,September,October,November,December".split(",");
  var num = function (n) { return n.toLocaleString("en-IE"); };
  function el(tag, text, cls) { var e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; }

  // ---- Employer search ----
  var q = $("pm-q"), list = $("pm-results"), say = $("pm-say"), next = $("pm-next"), cols = $("pm-cols"), E, loading, hits = [], marks = [], shown = 0, PAGE = 25, NS = "http://www.w3.org/2000/svg";
  // "Ó Mathúna & Sons Ltd." -> "o mathuna and sons ltd"
  function plain(s) { return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " and ").replace(/['’.]/g, "").replace(/[^a-z0-9]+/g, " ").trim(); }
  function load() {
    if (loading) return loading;
    say.textContent = "Loading the names…";
    loading = fetch("/data/permits/employers.json?v=" + D.built).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
      E = d; E.last = E.years.length - 1;
      E.rows.forEach(function (r) { r.key = plain(r[0]); });
      E.similar.forEach(function (g) { g.forEach(function (i) { E.rows[i].like = g; }); });
      cols.append(el("span", "Employer"), el("span", null, "yrs"), el("span", D.now + (D.to < 12 ? " so far" : "")));
      E.years.slice(0, -1).forEach(function (y) { cols.children[1].append(el("span", y)); });
      say.textContent = "";
    }).catch(function () { loading = null; say.textContent = "The names couldn't be loaded. Check your connection and type again."; throw new Error("employers.json"); });
    return loading;
  }
  function when(m) { return MONTHS[+m.slice(5) - 1] + " " + m.slice(0, 4); }
  function thisYear() { return D.to < 12 ? D.now + " so far" : "" + D.now; }
  // The name with the typed words marked. Each letter is compared without its accent, so the marks always sit on the original letters.
  function named(name) {
    var box = el("span", null, "nm"), flat = Array.from(name, function (c) { return plain(c).slice(0, 1) || " "; }).join(""), chars = Array.from(name), on = [];
    marks.forEach(function (w) { for (var i = flat.indexOf(w); w && i >= 0; i = flat.indexOf(w, i + 1)) for (var j = 0; j < w.length; j++) on[i + j] = true; });
    for (var i = 0, j; i < chars.length; i = j) { for (j = i + 1; j < chars.length && !on[j] === !on[i];) j++; var t = chars.slice(i, j).join(""); box.append(on[i] ? el("mark", t) : t); }
    return box;
  }
  // Small columns, one per year, for phones, where the yearly figures don't fit beside the name.
  function mini(v, most) {
    var svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", "0 0 " + (v.length * 10 - 3) + " 24"); svg.setAttribute("aria-hidden", "true");
    v.forEach(function (n, i) { var p = document.createElementNS(NS, "path"), h = n ? 23 * n / most + 1 : 1; p.setAttribute("d", "M" + i * 10 + " 24v-" + h.toFixed(1) + "h7v" + h.toFixed(1) + "z"); if (!n) p.setAttribute("class", "nil"); else if (i === v.length - 1) p.setAttribute("class", "now"); svg.append(p); });
    return svg;
  }
  function item(r) {
    var li = el("li"), d = el("details"), s = el("summary", null, "pm-row"), t = el("table"), b = el("tbody"), most = Math.max.apply(null, r[1]), yrs = el("span", null, "yrs");
    yrs.setAttribute("aria-hidden", "true"); r[1].slice(0, -1).forEach(function (n) { yrs.append(el("span", num(n), n ? "" : "nil")); });
    s.append(named(r[0]), yrs, mini(r[1], most), el("b", num(r[1][E.last])), el("span", " permits in " + thisYear() + ", ", "sr-only"), el("span", "last issued " + when(r[2]), "small muted"));
    d.append(s);
    // The rest is made when a row is first opened: most rows never are.
    d.addEventListener("toggle", function () { if (d.open && !d.children[1]) d.append(record()); });
    li.append(d); return li;
    function record() {
      var box = el("div", null, "pm-record"), about = el("div"), p = el("p", null, "pm-sum");
      p.append(el("b", num(total(r))), " " + (total(r) === 1 ? "permit" : "permits") + " since " + E.years[0]); about.append(p);
      if (D.to < 12 && (r[3] || r[1][E.last])) about.append(el("p", (D.to === 1 ? "January" : "January to " + MONTHS[D.to - 1]) + ": " + num(r[1][E.last]) + " in " + D.now + ", " + num(r[3]) + (D.to === 1 ? " in January " : " in the same months of ") + (D.now - 1) + "."));
      if (r.like) {
        about.append(el("p", "The files also have similar names. They may be the same employer under another spelling, or a different one:", "small"));
        var u = el("ul", null, "small");
        r.like.forEach(function (i) {
          var o = E.rows[i]; if (o === r) return;
          u.append(el("li", o[0] + ": " + E.years.map(function (y, j) { return o[1][j] ? num(o[1][j]) + " in " + y : ""; }).filter(Boolean).join(", ")));
        });
        about.append(u);  // before the table: a name that changed otherwise looks like an employer with no history
      }
      var h = el("tr"); h.append(el("th", "Year"), el("th", null, "pm-bar"), el("th", "Permits", "r")); h.children[0].scope = h.children[2].scope = "col"; h.children[1].setAttribute("aria-hidden", "true");
      var head = el("thead"); head.append(h);
      E.years.forEach(function (y, i) {
        var tr = el("tr"), th = el("th", y + (y === D.now && D.to < 12 ? " to " + MONTHS[D.to - 1].slice(0, 3) : "")), bar = el("td", null, "pm-bar"), k = el("i"), w = 100 * r[1][i] / most + "%";
        th.scope = "row"; bar.setAttribute("aria-hidden", "true"); k.style.width = w; tr.style.setProperty("--w", w); if (r[1][i]) bar.append(k); if (y === D.now && D.to < 12) k.className = "part";
        tr.append(th, bar, el("td", num(r[1][i]), "r")); b.prepend(tr);
      });
      t.className = "pm-t"; t.append(head, b); box.append(about, t); return box;
    }
  }
  function more() {
    hits.slice(shown, shown + PAGE).forEach(function (r) { list.append(item(r)); });
    var from = shown; shown = Math.min(hits.length, shown + PAGE); next.hidden = shown >= hits.length;
    if (!next.hidden) next.textContent = "Show " + Math.min(PAGE, hits.length - shown) + " more";
    if (from) list.children[from].querySelector("summary").focus();
  }
  function show(rows, text) { hits = rows; shown = 0; list.textContent = ""; cols.hidden = !rows.length; more(); say.textContent = text; }
  function total(r) { return r[1].reduce(function (a, b) { return a + b; }, 0); }
  // Names that start with the words come first, then names with a word that starts with them, then the most permits this year, then ever.
  function rank(rows, key) {
    var at = function (r) { var i = (" " + r.key).indexOf(" " + key); return i < 0 ? 0 : i ? 1 : 2; };
    return rows.sort(function (a, b) { return at(b) - at(a) || b[1][E.last] - a[1][E.last] || total(b) - total(a) || (a.key < b.key ? -1 : 1); });
  }
  // One letter missing, added, wrong or swapped with its neighbour: "acenture", "micorsoft". w is what was typed.
  function near(w, x) {
    for (var i = 0; i < w.length && w[i] === x[i];) i++;
    var rest = w.slice(i + 1);
    return x.slice(i).indexOf(rest) === 0 || x.slice(i + 1).indexOf(rest) === 0 || x.slice(i + 1).indexOf(w.slice(i)) === 0 || (w[i] === x[i + 1] && w[i + 1] === x[i] && x.slice(i + 2).indexOf(w.slice(i + 2)) === 0);
  }
  function search() {
    var key = plain(q.value), words = key.split(" "), all;
    marks = words;
    if (key.length < 2) { show([], key ? "Type at least two letters." : ""); return; }
    var having = function (test) { return E.rows.filter(function (r) { return words.every(function (w) { return test(r, w); }); }); }, has = function (r, w) { return r.key.indexOf(w) >= 0; };
    all = having(has);
    if (all.length) { show(rank(all, key), num(all.length) + (all.length === 1 ? " name matches." : " names match.") + " The figures are permits in " + thisYear() + "."); return; }
    var solid = words.join("");  // "price waterhouse" finds "PricewaterhouseCoopers", and the other way round
    if (solid.length > 4) all = E.rows.filter(function (r) { return r.key.replace(/ /g, "").indexOf(solid) >= 0; });
    if (!all.length) all = having(function (r, w) { return has(r, w) || (w.length > 4 && r.key.split(" ").some(function (x) { return near(w, x); })); });
    if (all.length) { show(rank(all, key), "No exact match. " + num(all.length) + (all.length === 1 ? " name is" : " names are") + " spelled almost the same."); return; }
    // Then the first of the words, longest first, that any name has.
    var one = words.length > 1 && words.slice().sort(function (a, b) { return b.length - a.length; }).find(function (w) { return w.length > 2 && E.rows.some(function (r) { return has(r, w); }); });
    all = one ? E.rows.filter(function (r) { return has(r, one); }) : [];
    show(rank(all, one || ""), one ? "No name has all those words. These have “" + one + "”." : "No name matches. The files use legal names, which can differ from the brand. Try one distinctive word. Names that may be a private person's are left out.");
  }
  // Arrow keys go from the box into the results and back; Enter or Space opens a row, as on any summary.
  function step(e) {
    var rows = Array.from(list.querySelectorAll("summary")), i = rows.indexOf(document.activeElement), to = e.key === "ArrowDown" ? i + 1 : e.key === "ArrowUp" ? i - 1 : null;
    if (e.target === q && e.key === "Enter") to = 0;
    if (to === null || (i < 0 && (e.target !== q || to < 0)) || !(rows[to] || to < 0)) return;
    e.preventDefault(); (rows[to] || q).focus();
  }
  q.addEventListener("keydown", step); list.addEventListener("keydown", step);
  var timer;
  q.addEventListener("focus", function () { load().catch(function () {}); }, { once: true });
  q.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(function () { load().then(search).catch(function () {}); }, 120); });
  next.addEventListener("click", more);
  $("pm-top").addEventListener("click", function () {
    load().then(function () { q.value = ""; marks = []; show(rank(E.rows.slice(), "\n").slice(0, 25), "The 25 names with the most permits in " + thisYear() + ". A group can use several names."); }).catch(function () {});
  });

  // ---- Year picker ----
  var pick = $("pm-pick"), plot = $("pm-plot"), svg = plot.querySelector("svg"), mark = plot.querySelector(".pm-mark"), read = $("pm-read"), chosen;
  function draw() {
    var ys = [pick.a.value, pick.b.value, pick.c.value].filter(function (y, i, a) { return y && a.indexOf(y) === i; });
    var top = Math.floor(Math.max.apply(null, ys.map(function (y) { return Math.max.apply(null, D.years[y]); })) / 1000) + 1, step = 1000;
    if (top === 1) { top = 2; step = 500; }
    plot.querySelectorAll("i").forEach(function (i) { i.remove(); });
    for (var t = 1; t <= top; t++) { var g = el("i"); g.style.bottom = 100 * t / top + "%"; g.append(el("span", num(t * step))); plot.prepend(g); }
    svg.textContent = ""; $("pm-key").textContent = "";
    ys.forEach(function (y, n) {
      var p = document.createElementNS(NS, "polyline"); p.setAttribute("class", "l" + (n + 1));
      p.setAttribute("points", D.years[y].map(function (v, i) { return i * 10 + 5 + "," + (100 - 100 * v / (top * step)).toFixed(2); }).join(" "));
      svg.prepend(p); $("pm-key").append(el("span", y, "l" + (n + 1)));
    });
    chosen = ys; point(null);
    if (mark) mark.hidden = ys.indexOf("2025") < 0;
    // Only the months that every chosen year has.
    var n = Math.min.apply(null, ys.map(function (y) { return D.years[y].length; })), sum = function (y) { return D.years[y].slice(0, n).reduce(function (a, b) { return a + b; }, 0); }, base = sum(ys[0]);
    var box = $("pm-same"), ul = el("ul"); box.textContent = "";
    ys.forEach(function (y, i) {
      var li = el("li"), c = (base / sum(y) - 1) * 100; li.append(el("span", y), " ", el("b", num(sum(y))));
      if (i) li.append(" ", el("span", ys[0] + " is " + (Math.abs(c) < 0.05 ? "the same" : Math.abs(c).toFixed(1) + "% " + (c > 0 ? "higher" : "lower")), "small muted"));
      ul.append(li);
    });
    box.append(el("p", n === 12 ? "Full years" : (n === 1 ? "January" : "January to " + MONTHS[n - 1]) + " of each year"), ul);
    plot.setAttribute("aria-label", "Line chart of permits issued each month in " + ys.join(", ") + ". The figures are in the table below it.");
    var head = document.querySelector(".pm-months thead tr"); while (head.children.length > 1) head.lastChild.remove();
    ys.forEach(function (y) { var th = el("th", y, "r"); th.scope = "col"; head.append(th); });
    Array.from($("pm-months").rows).forEach(function (tr, i) {
      while (tr.children.length > 1) tr.lastChild.remove();
      ys.forEach(function (y) { var v = D.years[y][i]; tr.append(v == null ? el("td", "not yet", "r muted") : el("td", num(v), "r")); });
    });
  }
  // Point at or tap a month to read it. The table below has the same figures for everyone else.
  var guide = el("s"); plot.append(guide);
  function point(e) {
    var i = -1, box = plot.getBoundingClientRect();
    if (e) i = Math.max(0, Math.min(11, Math.floor((e.clientX - box.left) / box.width * 12)));
    guide.hidden = i < 0; read.textContent = "";
    if (i < 0) { read.textContent = "Point at or tap a month to read it."; return; }
    guide.style.left = (i * 10 + 5) / 1.2 + "%";
    read.append(el("b", MONTHS[i]), chosen.map(function (y) { return "  " + y + ": " + (D.years[y][i] == null ? "not yet" : num(D.years[y][i])); }).join("  "));
  }
  plot.addEventListener("pointermove", point); plot.addEventListener("pointerdown", point);
  plot.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") point(null); });
  draw(); pick.hidden = false; pick.addEventListener("change", draw);

  // ---- Long tables: the first rows, and a button for the rest ----
  document.querySelectorAll("table[data-short]").forEach(function (t) {
    var rows = Array.from(t.tBodies[0].rows).slice(+t.dataset.short); if (rows.length < 4) return;
    var b = el("button", "Show all " + t.tBodies[0].rows.length, "btn small"); b.type = "button"; b.setAttribute("aria-expanded", "false"); b.setAttribute("aria-controls", t.id);
    var set = function (open) { rows.forEach(function (r) { r.hidden = !open; }); b.setAttribute("aria-expanded", open); b.textContent = open ? "Show fewer" : "Show all " + t.tBodies[0].rows.length; };
    b.addEventListener("click", function () { set(b.getAttribute("aria-expanded") !== "true"); }); set(false); t.after(b);
  });

  // ---- Section bar: marks the section on screen ----
  var bar = document.querySelector(".pm-nav ul"), links = Array.from(bar.querySelectorAll("a")), parts = links.map(function (a) { return $(a.hash.slice(1)); }), current, waiting;
  function spy() {
    waiting = false;
    var line = bar.getBoundingClientRect().bottom + 80, i = 0;
    parts.forEach(function (s, n) { if (s.getBoundingClientRect().top <= line) i = n; });
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) i = parts.length - 1;
    if (links[i] === current) return;
    if (current) current.removeAttribute("aria-current");
    current = links[i]; current.setAttribute("aria-current", "true");
    bar.scrollLeft = current.offsetLeft - (bar.clientWidth - current.offsetWidth) / 2;
  }
  addEventListener("scroll", function () { if (!waiting) { waiting = true; requestAnimationFrame(spy); } }, { passive: true }); spy();
})();
