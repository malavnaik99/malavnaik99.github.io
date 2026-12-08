// Cost Rental eligibility estimate for /cost-rental/eligibility/. Indicative only: each landlord makes the decision.
// Also keeps each scheme's status ("Open", "Closed"…) and countdown current on /cost-rental/ and the scheme pages.
// Rules come from _data/ireland_rates.json (cost_rental: the income limits, 35% test, each with its official quote);
// tax rates from _data/tax.json, which the deploy exports from scripts/rent_build.py (one set of tax rates site-wide).
// Nothing typed here is sent anywhere or saved: it all runs in the visitor's browser.
// Self-test (the deploy runs it):   node assets/cost-rental.js --test

// Estimated yearly take-home of one PAYE employee: the same model as rent_build.take_home_monthly(),
// plus pension contributions (deducted, and relieved from income tax only). Net income for Cost Rental is
// gross minus income tax, USC, PRSI and pension contributions (S.I. 755/2021, Regulation 11).
function netFromGross(gross, pension, T) {
  var y = Math.max(0, Number(gross) || 0), p = Math.min(y, Math.max(0, Number(pension) || 0)), taxable = y - p;
  var tax = Math.max(0, Math.min(taxable, T.band) * T.low + Math.max(0, taxable - T.band) * T.high - T.credits);
  var usc = 0, start = 0;
  if (y > T.usc_exempt) T.usc.forEach(function (b) {
    var top = b[0] == null ? y : Math.min(y, b[0]);
    usc += Math.max(0, top - start) * b[1];
    start = b[0] || start;
  });
  // shortcut: no PRSI at €352 a week or less, full rate above; ignores the small PRSI credit between €352 and €424.
  var prsi = y / 52 > 352 ? y * T.prsi : 0;
  return Math.round(y - tax - usc - prsi - p);
}

// Home sizes the Land Development Agency says suit a household (lda.ie, "Property Size"). Other landlords may differ.
function suitableSizes(adults, couple, children) {
  var a = adults, c = children, cp = couple && a >= 2, out = [];
  if (c === 0 && (a === 1 || (a === 2 && cp))) out.push("studio", "1-bed");
  if ((c === 0 && (a === 2 || (a === 3 && cp))) || (c >= 1 && c <= 2 && (a === 1 || (a === 2 && cp)))) out.push("2-bed");
  if ((c === 0 && (a === 3 || (a === 4 && cp))) || (c >= 1 && a === 2 && cp) || (c >= 2 && a === 1)) out.push("3-bed");
  if ((c === 0 && a === 4) || (c >= 2 && a === 2 && cp) || (c >= 3 && a === 1)) out.push("4-bed");
  return out;
}

// h: { dublin, nets: [yearly net income of each adult], owns, support, adults, couple, children }
// R: _data/ireland_rates.json cost_rental block.
function costRentalCheck(h, R) {
  var net = (h.nets || []).reduce(function (s, n) { return s + Math.max(0, Number(n) || 0); }, 0);
  var cap = h.dublin ? R.cap_dublin : R.cap_elsewhere, problems = [];
  if (h.owns) problems.push("owns");
  if (h.support) problems.push("support");
  if (net > cap) problems.push("income");  // "shall not exceed": exactly the limit is still within it
  return {
    net: net, cap: cap, room: cap - net, problems: problems,
    maxRent: Math.floor(net * R.afford_pct / 100 / 12),  // the most rent that passes "no more than 35% of net income"
    sizes: suitableSizes(h.adults, h.couple, h.children)
  };
}

// A scheme's status in the visitor's browser, so a deadline flips on time between site rebuilds. The same rules as
// status() in scripts/cost_rental.py; opens/closes are exact moments (ms) that the build worked out in Irish time.
function schemeStatus(opens, closes, fixed, now) {
  if (fixed) return fixed;                              // postponed, withdrawn, or closed by hand
  if (opens && now < opens) return "opening soon";
  return !closes || now <= closes ? "open" : "closed";  // no closing date published: open until the page says so
}

function timeLeft(ms) {  // "2 days, 3 hours" · "3 hours, 5 minutes" · "25 minutes"
  var m = Math.max(1, Math.ceil(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), mm = m % 60;
  function n(x, w) { return x + " " + w + (x === 1 ? "" : "s"); }
  if (d) return n(d, "day") + (h ? ", " + n(h, "hour") : "");
  return h ? n(h, "hour") + (mm ? ", " + n(mm, "minute") : "") : n(mm, "minute");
}

var DAY = 864e5;
// Where a scheme's bar sits on the closing-date board: % from the left edge (now) and % wide, ending at its closing
// moment (or running off the end when no closing date is published). null when it isn't open in that window.
function barSpan(opens, closes, now, end) {
  var span = end - now, from = Math.max(now, opens || 0), to = closes ? Math.min(closes, end) : end;
  if (to <= from || from >= end) return null;
  return { left: (from - now) / span * 100, width: (to - from) / span * 100, endless: !closes };
}
function urgency(ms) { return ms <= DAY ? "hot" : ms <= 3 * DAY ? "warm" : "calm"; }  // bar colour: under a day, under three

if (typeof module !== "undefined" && process.argv.indexOf("--test") > -1) {
  var assert = require("assert");
  var T = { band: 44000, low: 0.2, high: 0.4, credits: 4000, usc_exempt: 13000,
            usc: [[12012, 0.005], [28700, 0.02], [70044, 0.03], [null, 0.08]], prsi: 0.0435 };  // 2026 rates
  var R = { cap_dublin: 66000, cap_elsewhere: 59000, afford_pct: 35 };
  // €50,000 gross: tax 44000×20% + 6000×40% − 4000 = 7,200; USC 60.06 + 333.76 + 639.00 = 1,032.82; PRSI 2,175 (matches rent_build.py: 39,592.18)
  assert.strictEqual(netFromGross(50000, 0, T), 39592);
  assert.strictEqual(netFromGross(50000, 2000, T), 40392 - 2000);  // €2,000 pension: €800 less tax, €2,000 less pay
  assert.strictEqual(netFromGross(12000, 0, T), 12000);             // under the USC exemption and the PRSI floor
  assert.strictEqual(netFromGross("", 0, T), 0);
  assert.strictEqual(netFromGross(-5, 0, T), 0);
  // income limits: "shall not exceed", so exactly the limit is within it
  var base = { dublin: true, owns: false, support: false, adults: 1, couple: false, children: 0 };
  assert.deepStrictEqual(costRentalCheck(Object.assign({}, base, { nets: [66000] }), R).problems, []);
  assert.deepStrictEqual(costRentalCheck(Object.assign({}, base, { nets: [66001] }), R).problems, ["income"]);
  assert.deepStrictEqual(costRentalCheck(Object.assign({}, base, { dublin: false, nets: [59001] }), R).problems, ["income"]);
  assert.deepStrictEqual(costRentalCheck(Object.assign({}, base, { dublin: false, nets: [59000] }), R).problems, []);
  // two adults' incomes are added together
  var two = costRentalCheck(Object.assign({}, base, { adults: 2, couple: true, nets: [35000, 32000] }), R);
  assert.strictEqual(two.net, 67000); assert.deepStrictEqual(two.problems, ["income"]); assert.strictEqual(two.room, -1000);
  // owning property or getting HAP / Rent Supplement rules you out whatever the income
  assert.deepStrictEqual(costRentalCheck(Object.assign({}, base, { nets: [30000], owns: true, support: true }), R).problems, ["owns", "support"]);
  // 35% test: €48,000 net → €1,400 a month
  assert.strictEqual(costRentalCheck(Object.assign({}, base, { nets: [48000] }), R).maxRent, 1400);
  assert.strictEqual(costRentalCheck(Object.assign({}, base, { nets: ["", "x"] }), R).net, 0);  // empty boxes
  // home sizes (LDA guidelines)
  assert.deepStrictEqual(suitableSizes(1, false, 0), ["studio", "1-bed"]);         // a 2-bed isn't given to one adult
  assert.deepStrictEqual(suitableSizes(2, true, 0), ["studio", "1-bed", "2-bed"]);
  assert.deepStrictEqual(suitableSizes(2, false, 0), ["2-bed"]);                   // two adults who aren't a couple
  assert.deepStrictEqual(suitableSizes(2, true, 1), ["2-bed", "3-bed"]);
  assert.deepStrictEqual(suitableSizes(1, false, 1), ["2-bed"]);                   // lone parent, one child
  assert.deepStrictEqual(suitableSizes(1, false, 2), ["2-bed", "3-bed"]);
  assert.deepStrictEqual(suitableSizes(1, false, 3), ["3-bed", "4-bed"]);
  assert.deepStrictEqual(suitableSizes(2, true, 3), ["3-bed", "4-bed"]);
  assert.deepStrictEqual(suitableSizes(3, true, 0), ["2-bed", "3-bed"]);
  assert.deepStrictEqual(suitableSizes(4, true, 0), ["3-bed", "4-bed"]);
  assert.deepStrictEqual(suitableSizes(3, true, 1), []);                           // not in the guidelines: ask the landlord
  // scheme status and countdown
  var t0 = Date.UTC(2026, 11, 9, 17), H = 3600000;   // closes 5pm Irish time (GMT) on 9 Dec 2026
  assert.strictEqual(schemeStatus(0, t0, "", t0), "open");                // "until 5pm" includes 5pm itself
  assert.strictEqual(schemeStatus(0, t0, "", t0 + 1), "closed");
  assert.strictEqual(schemeStatus(t0 - 48 * H, t0, "", t0 - 49 * H), "opening soon");
  assert.strictEqual(schemeStatus(0, 0, "", t0), "open");                 // no closing date published
  assert.strictEqual(schemeStatus(0, t0, "postponed", t0 - H), "postponed");
  assert.strictEqual(timeLeft(2 * 24 * H + 3 * H), "2 days, 3 hours");
  assert.strictEqual(timeLeft(24 * H), "1 day");
  assert.strictEqual(timeLeft(3 * H + 5 * 60000), "3 hours, 5 minutes");
  assert.strictEqual(timeLeft(61 * 60000), "1 hour, 1 minute");
  assert.strictEqual(timeLeft(20 * 1000), "1 minute");                    // never "0 minutes" while still open
  // closing-date board
  var b = barSpan(0, t0 + 2 * DAY, t0, t0 + 8 * DAY);
  assert.strictEqual(b.left, 0); assert.strictEqual(b.width, 25); assert.strictEqual(b.endless, false);
  b = barSpan(t0 + 2 * DAY, t0 + 4 * DAY, t0, t0 + 8 * DAY);          // opening soon: starts later
  assert.strictEqual(b.left, 25); assert.strictEqual(b.width, 25);
  assert.strictEqual(barSpan(0, 0, t0, t0 + 8 * DAY).width, 100);       // no closing date: runs to the edge
  assert.strictEqual(barSpan(0, 0, t0, t0 + 8 * DAY).endless, true);
  assert.strictEqual(barSpan(0, t0 + 20 * DAY, t0, t0 + 8 * DAY).width, 100);  // closes after the edge
  assert.strictEqual(barSpan(0, t0 - 1, t0, t0 + 8 * DAY), null);       // already closed
  assert.strictEqual(barSpan(t0 + 9 * DAY, 0, t0, t0 + 8 * DAY), null); // opens after the edge
  assert.strictEqual(urgency(DAY), "hot"); assert.strictEqual(urgency(DAY + 1), "warm");
  assert.strictEqual(urgency(3 * DAY + 1), "calm");
  console.log("Cost Rental checker self-test passed.");
} else if (typeof document !== "undefined") {
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var eur = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
  var setEur = function (el, to) {  // money figures glide to their new value (instantly for reduced motion)
    var from = el._v || 0;
    el._v = to; cancelAnimationFrame(el._raf);
    if (reduce || from === to) { el.textContent = eur.format(to); return; }
    var t0 = performance.now();
    (function step(t) {
      var k = Math.min(1, (t - t0) / 450);
      el.textContent = eur.format(Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3))));
      if (k < 1) el._raf = requestAnimationFrame(step);
    })(t0);
  };

  // The eligibility checker (/cost-rental/eligibility/): the result panel updates as you type.
  document.querySelectorAll("[data-cost-rental]").forEach(function (form) {
    var R = JSON.parse(form.dataset.rules), T = JSON.parse(form.dataset.tax);
    var $ = function (s) { return form.querySelector(s); }, out = $("[data-result]");
    var mini = form.parentNode.querySelector("[data-mini]");
    if (!T) $("[data-gross-option]").hidden = true;  // no tax rates exported: offer take-home pay only
    function val(name) { var el = form.elements[name]; return el ? el.value : ""; }
    function checked(name) { var el = form.querySelector("input[name=" + name + "]:checked"); return el ? el.value : ""; }
    function count(name) {  // the − / + boxes, kept within their range
      var el = form.elements[name], n = Math.round(+el.value);
      return Math.min(+el.max, Math.max(+el.min, isNaN(n) ? +el.min : n));
    }
    form.addEventListener("click", function (e) {
      var b = e.target.closest("[data-step]");
      if (b) { form.elements[b.dataset.for].value = count(b.dataset.for) + +b.dataset.step; show(); }
    });
    form.addEventListener("change", function (e) {  // tidy a typed count once the visitor leaves the box
      if (e.target.name === "adults" || e.target.name === "children") e.target.value = count(e.target.name);
    });
    function show() {
      var n = count("adults"), kids = count("children"), gross = checked("kind") === "gross", where = checked("where");
      ["adults", "children"].forEach(function (name) {
        var c = count(name), el = form.elements[name];
        form.querySelector('[data-for="' + name + '"][data-step="-1"]').disabled = c <= +el.min;
        form.querySelector('[data-for="' + name + '"][data-step="1"]').disabled = c >= +el.max;
      });
      form.querySelector("[data-couple-row]").hidden = n < 2;
      form.querySelectorAll("[data-hint]").forEach(function (h) { h.hidden = h.dataset.hint !== (gross ? "gross" : "net"); });
      var nets = [], any = false;
      form.querySelectorAll("[data-adult]").forEach(function (row, i) {  // one income box per adult; extra boxes are ignored
        row.hidden = i >= n;
        row.querySelector("[data-pension]").hidden = !gross;
        var pay = val("pay" + i), net = gross ? netFromGross(pay, val("pension" + i), T) : pay;
        row.querySelector("[data-est]").textContent = gross && pay !== "" ? "Take-home about " + eur.format(net) : "";
        if (i < n) { nets.push(net); if (pay !== "") any = true; }
      });
      var cap = where === "elsewhere" ? R.cap_elsewhere : R.cap_dublin;
      var r = costRentalCheck({ dublin: where !== "elsewhere", nets: nets, owns: checked("owns") === "yes",
        support: checked("support") === "yes", adults: n, couple: !!form.querySelector("input[name=couple]:checked"), children: kids }, R);
      var state = !where || !any ? "empty" : r.problems.length ? "no" : "yes";
      out.dataset.state = state;
      $("[data-verdict]").textContent = state === "empty" ? "Choose where the home is and enter at least one income to see your result."
        : state === "yes" ? "From what you entered, you appear to be within the main rules."
        : "From what you entered, you likely don't meet the rules yet.";
      var why = { owns: "Someone in the household owns a property. Cost Rental is for households that don't own one (the LDA says in Ireland or elsewhere).",
        support: "The household gets social housing support (such as HAP or Rent Supplement). Cost Rental is for households that don't.",
        income: "Your " + (gross ? "estimated " : "") + "net household income of " + eur.format(r.net) + " is " + eur.format(-r.room) + " over the " + eur.format(r.cap) + " limit for this area." };
      var whyList = $("[data-why]");
      whyList.hidden = state !== "no";
      whyList.innerHTML = state === "no" ? r.problems.map(function (p) { return "<li>" + why[p] + "</li>"; }).join("") : "";
      // the meter: your net income against the limit for where the home is
      var scale = Math.max(cap * 1.25, r.net * 1.08), over = r.net > cap;
      $("[data-fill]").style.width = Math.min(100, r.net / scale * 100) + "%";
      $("[data-capmark]").style.left = cap / scale * 100 + "%";
      $("[data-caplabel]").textContent = (where ? "Limit " : "Dublin limit ") + eur.format(cap);
      out.classList.toggle("is-over", any && over);
      setEur($("[data-net]"), r.net);
      $("[data-room]").textContent = !any ? "" : over ? eur.format(-r.room) + " over the limit" : eur.format(r.room) + " under the limit";
      [["income", !any ? "" : over ? "no" : "ok"], ["owns", checked("owns") === "yes" ? "no" : "ok"], ["support", checked("support") === "yes" ? "no" : "ok"]]
        .forEach(function (c) { $('[data-check="' + c[0] + '"]').dataset.ok = c[1]; });
      var rentShown = any && (!r.problems.length || (r.problems.length === 1 && r.problems[0] === "income"));
      $("[data-rentbox]").classList.toggle("is-off", !rentShown);
      setEur($("[data-maxrent]"), rentShown ? r.maxRent : 0);
      form.querySelectorAll("[data-size]").forEach(function (li) { li.classList.toggle("is-on", r.sizes.indexOf(li.dataset.size) > -1); });
      $("[data-sizes-text]").textContent = r.sizes.length ? "Under the LDA's guidelines, your household suits: " + r.sizes.join(", ") + "."
        : "Your household isn't covered by the LDA's guidelines, so ask the landlord before applying.";
      if (mini) {  // phones: a small summary bar while the result panel is off screen
        mini.dataset.state = state;
        mini.querySelector("[data-minifill]").style.width = $("[data-fill]").style.width;
        mini.querySelector("[data-minitext]").textContent = state === "empty" ? "" : state === "yes"
          ? eur.format(r.room) + " under the limit" : over ? eur.format(-r.room) + " over the limit" : "Doesn't meet the rules yet";
      }
    }
    form.addEventListener("input", show);
    form.addEventListener("change", show);
    form.addEventListener("submit", function (e) {
      e.preventDefault(); show(); out.focus({ preventScroll: true });
      out.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    });
    if (mini && "IntersectionObserver" in window) {
      new IntersectionObserver(function (es) { mini.classList.toggle("is-away", !es[0].isIntersecting); }).observe(out);
    }
    show();
  });

  // Scheme status, countdowns, the closing-date board and its filters (/cost-rental/ and each scheme page). Without
  // JavaScript the pages still show the status as of the last site build, which happens when a scheme opens or closes.
  var lists = {}, board = document.querySelector("[data-board]"), filters = document.querySelector("[data-filters]");
  var nextBox = document.querySelector("[data-next]"), drawn = false;
  document.querySelectorAll("[data-list]").forEach(function (ul) { lists[ul.dataset.list] = ul; });
  document.querySelectorAll("[data-empty]").forEach(function (p) { p.dataset.none = p.textContent; });
  function filter(animate) {
    var c = filters ? filters.elements.county.value : "", z = filters ? filters.elements.size.value : "";
    function apply() {
      Object.keys(lists).forEach(function (k) {
        var shown = 0, rows = lists[k].querySelectorAll("[data-scheme]");
        rows.forEach(function (li) {
          li.hidden = (!!c && li.dataset.county !== c) || (!!z && (" " + li.dataset.sizes + " ").indexOf(" " + z + " ") < 0);
          if (!li.hidden) shown++;
        });
        var empty = document.querySelector('[data-empty="' + k + '"]'), n = document.querySelector('[data-count="' + k + '"]');
        if (empty) { empty.hidden = shown > 0; empty.textContent = rows.length ? "None match what you picked." : empty.dataset.none; }
        if (n) n.textContent = shown;
      });
    }
    if (animate && !reduce && document.startViewTransition) document.startViewTransition(apply); else apply();
  }
  function draw(now) {  // the board: now is the left edge; each open scheme is a bar ending at its closing time
    var end = now + 7 * DAY;
    board.querySelectorAll("[data-scheme]").forEach(function (el) {
      var o = +el.dataset.opens, c = +el.dataset.closes;
      if (c > now) end = Math.max(end, c + DAY / 2); else if (o > now) end = Math.max(end, o + 7 * DAY);
    });
    end = Math.min(end, now + 35 * DAY);
    // shortcut: day lines sit at midnight UTC, an hour before Irish midnight in summer; invisible at this scale
    var span = end - now, first = Math.ceil(now / DAY) * DAY, days = span / DAY;
    board.style.setProperty("--crx-day", 100 / days + "%");
    board.style.setProperty("--crx-off", (first - now) / span * 100 + "%");
    var label = new Intl.DateTimeFormat("en-IE", { weekday: "short", day: "numeric", timeZone: "Europe/Dublin" });
    var step = days > 15 ? 7 : days > 9 ? 2 : 1, ticks = '<i style="left:0">Now</i>';
    for (var t = first, k = 0; t < end; t += DAY, k++) {
      var x = (t - now) / span * 100;
      if (k % step === 0 && x > 9 && x < 94) ticks += '<i style="left:' + x + '%">' + label.format(t) + "</i>";
    }
    board.querySelectorAll("[data-ticks]").forEach(function (el) { el.innerHTML = ticks; });
    board.querySelectorAll("[data-scheme]").forEach(function (el, i) {
      var c = +el.dataset.closes, b = barSpan(+el.dataset.opens, c, now, end), bar = el.querySelector(".crx-bar");
      el.dataset.urgency = !b ? "" : b.endless ? "none" : urgency(c - now);
      if (b) { bar.style.left = b.left + "%"; bar.style.width = b.width + "%"; }
      if (!drawn) el.style.setProperty("--i", i);
    });
    if (!drawn) { drawn = true; board.classList.add("is-drawn"); }
  }
  function nextUp(now) {  // the hero countdown: the open scheme that closes soonest
    var best = null;
    document.querySelectorAll('[data-list="open"] [data-scheme]').forEach(function (el) {
      var c = +el.dataset.closes;
      if (c > now && (!best || c < +best.dataset.closes)) best = el;
    });
    nextBox.hidden = !best;
    nextBox.closest("[data-hero]").classList.toggle("crx-solo", !best);
    if (!best) return;
    var a = best.querySelector("h3 a"), c = +best.dataset.closes;
    nextBox.querySelector("[data-next-link]").textContent = a.textContent;
    nextBox.querySelector("[data-next-link]").href = a.href;
    nextBox.querySelector("[data-next-place]").textContent = best.querySelector("[data-place]").textContent + ", " +
      best.querySelector(".crx-by").textContent.replace(/^Let by /, "by ");
    nextBox.querySelector("[data-next-when]").textContent = "Closes " + best.dataset.closesLabel;
    nextBox.dataset.urgency = urgency(c - now);
    nextBox._closes = c;
    clock();
  }
  function clock() {
    if (!nextBox._closes) return;
    var ms = nextBox._closes - Date.now(), s = Math.max(0, Math.floor(ms / 1000)), pad = function (x) { return (x < 10 ? "0" : "") + x; };
    var v = { d: Math.floor(s / 86400), h: pad(Math.floor(s % 86400 / 3600)), m: pad(Math.floor(s % 3600 / 60)), s: pad(s % 60) };
    Object.keys(v).forEach(function (u) {
      var box = nextBox.querySelector('[data-u="' + u + '"]'), b = box.querySelector("b"), txt = String(v[u]);
      box.hidden = u === "d" && !v.d;
      box.querySelector("small").textContent = { d: v.d === 1 ? "day" : "days", h: "hours", m: "minutes", s: "seconds" }[u];
      if (b.textContent !== txt) {
        b.textContent = txt;
        if (!reduce) { b.classList.remove("is-new"); void b.offsetWidth; b.classList.add("is-new"); }  // restart the roll
      }
    });
    if (ms < 0) tick();  // it has just closed: move it and count down to the next one
  }
  function tick() {
    var now = Date.now();
    document.querySelectorAll("[data-scheme]").forEach(function (el) {
      var opens = +el.dataset.opens, closes = +el.dataset.closes, st = schemeStatus(opens, closes, el.dataset.fixed, now);
      var badge = el.querySelector("[data-badge]"), left = el.querySelector("[data-left]"), verb = el.querySelector("[data-verb]");
      if (badge) { badge.textContent = st.charAt(0).toUpperCase() + st.slice(1); badge.className = "cr-badge cr-" + st.replace(" ", "-"); }
      if (left) left.textContent = st === "open" && closes ? "Closes in " + timeLeft(closes - now)
        : st === "opening soon" ? "Opens in " + timeLeft(opens - now) : "";
      if (verb) verb.textContent = st === "closed" ? "Closed" : "Closes";
      var home = lists[st === "opening soon" ? "soon" : st];  // on /cost-rental/: move the row to its new list
      if (home && el.parentNode !== home) home.insertBefore(el, st === "closed" ? home.firstChild : null);
    });
    if (board) draw(now);
    if (nextBox) nextUp(now);
    filter();
  }
  if (filters) { filters.hidden = false; filters.addEventListener("change", function () { filter(true); }); }
  if (document.querySelector("[data-scheme]")) {
    tick(); setInterval(tick, 60000);
    if (nextBox && !reduce) setInterval(clock, 1000);  // with reduced motion the countdown moves once a minute
  }
}
