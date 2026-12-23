// Cost Rental app: the eligibility checker (/cost-rental/eligibility/), the home list (/cost-rental/) and each
// scheme page's live status. Indicative only: each landlord makes the decision.
// Rules come from _data/ireland_rates.json (cost_rental: the income limits, 35% test, each with its official quote);
// tax rates from _data/tax.json, which the deploy exports from scripts/rent_build.py (one set of tax rates site-wide).
// Nothing typed here is sent anywhere. The checker keeps its answers in this browser (localStorage), so a return visit
// (or a bookmark) opens them and the board can mark which schemes fit; "Clear my answers" removes them. "Copy link"
// makes a link with the answers after "#" to share. The answers are never written into the page address as you type,
// and a shared link's are removed from the address as soon as they are read: Cloudflare's visit statistics (which it
// adds to every page) watch address changes, and their documentation doesn't say whether they keep the "#" part.
// Self-test (the deploy runs it):   node assets/cost-rental.js --test

// PAYE estimate for each person: income tax, USC and PRSI, then take-home pay (gross minus those and pension
// contributions: Cost Rental's "net income", S.I. 755/2021, Regulation 11). people: [{ gross, pension }].
// joint: a married couple or civil partners taxed together (two people): one shared 20% band, the married credit.
function paye(people, T, joint) {
  var rows = people.map(function (p) {
    var y = Math.max(0, Number(p.gross) || 0), pen = Math.min(y, Math.max(0, Number(p.pension) || 0)), usc = 0, start = 0;
    if (y > T.usc_exempt) T.usc.forEach(function (b) {
      var top = b[0] == null ? y : Math.min(y, b[0]);
      usc += Math.max(0, top - start) * b[1];
      start = b[0] || start;
    });
    // shortcut: no PRSI at €352 a week or less, full rate above; ignores the small PRSI credit between €352 and €424.
    return { gross: y, pension: pen, taxable: y - pen, usc: usc, prsi: y / 52 > 352 ? y * T.prsi : 0, tax: 0 };
  });
  function incomeTax(taxable, band, credits) {
    return Math.max(0, Math.min(taxable, band) * T.low + Math.max(0, taxable - band) * T.high - credits);
  }
  var both = !!joint && rows.length === 2, band = T.band, credits = T.credits;
  if (both) {
    var total = rows[0].taxable + rows[1].taxable;
    // shortcut: the extra band is capped at the lower taxable income (after pension), a close stand-in for Revenue's
    // "income of the spouse with the lower income"; it only differs for a lower earner who pays into a pension.
    band = T.band_married + Math.min(T.band_married_extra, Math.min(rows[0].taxable, rows[1].taxable));
    credits = T.credit_married + rows.filter(function (r) { return r.gross > 0; }).length * T.credit_employee;
    var tax = incomeTax(total, band, credits);
    rows.forEach(function (r) { r.tax = total ? tax * r.taxable / total : 0; });  // shared out by income, for the breakdown
  } else rows.forEach(function (r) { r.tax = incomeTax(r.taxable, T.band, T.credits); });
  rows.forEach(function (r) { r.net = Math.round(r.gross - r.tax - r.usc - r.prsi - r.pension); });
  return { people: rows, joint: both, band: band, credits: credits };
}
function netFromGross(gross, pension, T) { return paye([{ gross: gross, pension: pension }], T).people[0].net; }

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

// How one scheme fits the household from the checker, for the pills on /cost-rental/.
// h: { net, sizes: ["1-bed", …] (empty: not in the LDA's guidelines, so every size is considered), blocked (owns a
// property or gets HAP) }. s: { cap: the scheme's income limit, need: { "1-bed": 44058, … } } where need is the net
// income each home size needs to pass the 35% test (min_net, worked out by the build).
function schemeFit(h, s) {
  if (h.blocked) return { fit: "blocked", sizes: [] };
  if (h.net > s.cap) return { fit: "income", sizes: [] };
  var sizes = Object.keys(s.need).filter(function (z) { return !h.sizes.length || h.sizes.indexOf(z) > -1; });
  if (!sizes.length) return { fit: "size", sizes: [] };
  var ok = sizes.filter(function (z) { return h.net >= s.need[z]; });
  return ok.length ? { fit: "fits", sizes: ok } : { fit: "budget", sizes: [] };
}

// The checker's answers as the text after "#" in the page address, and back. Only these fields; defaults left out.
var FIELDS = ["where", "adults", "children", "couple", "married", "kind", "pay0", "pay1", "pay2", "pay3",
  "pension0", "pension1", "pension2", "pension3", "owns", "support"];
var DEFAULTS = { adults: "1", children: "0", kind: "net", owns: "no", support: "no", couple: "", married: "" };
function encodeAnswers(s) {
  var q = new URLSearchParams();
  FIELDS.forEach(function (k) { if (s[k] != null && s[k] !== "" && s[k] !== DEFAULTS[k]) q.set(k, s[k]); });
  return q.toString();
}
function decodeAnswers(text) {
  var q = new URLSearchParams(String(text || "").replace(/^#/, "")), s = {};
  FIELDS.forEach(function (k) { if (q.has(k)) s[k] = q.get(k); });
  return s;
}

// A calendar file (.ics) for one event, with reminders a day and an hour before it starts. Times are exact moments.
function icsFor(e) {
  function at(ms) { return new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""); }
  function esc(s) { return String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n"); }
  function fold(line) {  // the format allows 75 bytes a line; 60 characters stays under that with accented letters
    var out = [];
    while (line.length > 60) { out.push(line.slice(0, 60)); line = " " + line.slice(60); }
    return out.concat(line).join("\r\n");
  }
  var alarm = function (when) { return ["BEGIN:VALARM", "TRIGGER:" + when, "ACTION:DISPLAY", "DESCRIPTION:" + esc(e.summary), "END:VALARM"]; };
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//malavnaik.com//Cost Rental//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT", "UID:" + e.uid, "DTSTAMP:" + at(e.now), "DTSTART:" + at(e.start), "DTEND:" + at(e.end),
    "SUMMARY:" + esc(e.summary), "DESCRIPTION:" + esc(e.description), "URL:" + e.url]
    .concat(alarm("-P1D"), alarm("-PT1H"), ["END:VEVENT", "END:VCALENDAR"]).map(fold).join("\r\n") + "\r\n";
}

// A scheme's status in the visitor's browser, so a deadline flips on time between site rebuilds. The same rules as
// status() in scripts/cost_rental.py; opens/closes are exact moments (ms) that the build worked out in Irish time.
// until: when "accepting" stops being supported (review_at() there): the closing time, or sooner when the last check gets too old.
var STATUS = { accepting_applications: "Accepting applications", opening_soon: "Opening soon", closed: "Closed", fully_allocated: "Fully allocated",
  verification_required: "Verification required", temporarily_unavailable: "Temporarily unavailable" };
function schemeStatus(opens, closes, fixed, now, until) {
  if (fixed) return fixed === "verification_required" && closes && now > closes ? "closed" : fixed;
  if (opens && now < opens) return "opening_soon";
  return closes && now > closes ? "closed" : now <= until ? "accepting_applications" : "verification_required";
}

function timeLeft(ms) {  // "2 days, 3 hours" · "3 hours, 5 minutes" · "25 minutes"
  var m = Math.max(1, Math.ceil(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), mm = m % 60;
  function n(x, w) { return x + " " + w + (x === 1 ? "" : "s"); }
  if (d) return n(d, "day") + (h ? ", " + n(h, "hour") : "");
  return h ? n(h, "hour") + (mm ? ", " + n(mm, "minute") : "") : n(mm, "minute");
}

var DAY = 864e5;
// "today at 14:00", "tomorrow at 14:00" or "on Wednesday 9 December 2026 at 14:00", by the calendar in Ireland. label is the
// build's Irish-time wording; without a time in it, the landlord gave only a day.
function irishDay(ms) { return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Dublin", year: "numeric", month: "2-digit", day: "2-digit" }).format(ms); }
function whenText(ms, label, now) {
  var at = (/ at \d\d:\d\d$/.exec(label) || [""])[0], day = irishDay(ms);
  return day === irishDay(now) ? "today" + at : day === irishDay(now + DAY) ? "tomorrow" + at : "on " + label;
}
function dayText(iso, now) {  // when a scheme was last checked: "today", "yesterday" or "on 21 December 2026"
  if (iso === irishDay(now)) return "today";
  if (iso === irishDay(now - DAY)) return "yesterday";
  return "on " + new Date(iso + "T12:00:00Z").toLocaleDateString("en-IE", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
// The page's first sentence and the next: answer() in scripts/cost_rental.py writes the same for the page's code.
// Each list holds { name, opens, closes, opensLabel, closesLabel }.
function answerText(open, soon, closed, now) {
  function first(list, key, sign) { return list.filter(function (x) { return x[key]; }).sort(function (a, b) { return sign * (a[key] - b[key]); })[0]; }
  var next = first(open, "closes", 1), opens = first(soon, "opens", 1), last = first(closed, "closes", -1);
  if (!open.length) return ["No scheme we know of is taking applications right now.",
    opens ? opens.name + " opens " + whenText(opens.opens, opens.opensLabel, now) + "."
      : last ? last.name + (irishDay(last.closes) === irishDay(now) ? " closed " : " was the last to close, ") + whenText(last.closes, last.closesLabel, now) + "." : ""];
  if (open.length === 1) return ["1 scheme is taking applications.", next ? "It closes " + whenText(next.closes, next.closesLabel, now) + "." : "The landlord gives no closing date."];
  return [open.length + " schemes are taking applications.", next ? "The next to close is " + next.name + ", " + whenText(next.closes, next.closesLabel, now) + "." : ""];
}

if (typeof module !== "undefined" && process.argv.indexOf("--test") > -1) {
  var assert = require("assert");
  var T = { band: 44000, low: 0.2, high: 0.4, credits: 4000, usc_exempt: 13000, band_married: 53000, band_married_extra: 35000,
            credit_married: 4000, credit_employee: 2000, usc: [[12012, 0.005], [28700, 0.02], [70044, 0.03], [null, 0.08]], prsi: 0.0435 };  // 2026 rates
  var R = { cap_dublin: 66000, cap_elsewhere: 59000, afford_pct: 35 };
  // €50,000 gross: tax 44000×20% + 6000×40% − 4000 = 7,200; USC 60.06 + 333.76 + 639.00 = 1,032.82; PRSI 2,175 (matches rent_build.py: 39,592.18)
  assert.strictEqual(netFromGross(50000, 0, T), 39592);
  assert.strictEqual(netFromGross(50000, 2000, T), 40392 - 2000);  // €2,000 pension: €800 less tax, €2,000 less pay
  assert.strictEqual(netFromGross(12000, 0, T), 12000);             // under the USC exemption and the PRSI floor
  assert.strictEqual(netFromGross("", 0, T), 0);
  assert.strictEqual(netFromGross(-5, 0, T), 0);
  // married couples and civil partners taxed together
  assert.strictEqual(paye([{ gross: 60000 }, { gross: 0 }], T, true).people[0].tax, 7400);   // 53000×20% + 7000×40% − (4000 + 2000)
  assert.strictEqual(paye([{ gross: 60000 }], T).people[0].tax, 11200);                     // the same pay, single: 44000×20% + 16000×40% − 4000
  var j = paye([{ gross: 80000 }, { gross: 10000 }], T, true);                                // band 53000 + 10000, credits 4000 + 2×2000
  assert.strictEqual(Math.round(j.people[0].tax + j.people[1].tax), 15400); assert.strictEqual(j.band, 63000);
  j = paye([{ gross: 50000 }, { gross: 50000 }], T, true);                                    // two equal earners: same as two singles
  assert.strictEqual(Math.round(j.people[0].tax + j.people[1].tax), 2 * 7200); assert.strictEqual(j.band, 88000);
  assert.strictEqual(paye([{ gross: 50000 }, { gross: 50000 }], T, true).people[0].net, netFromGross(50000, 0, T));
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
  // how a scheme fits (The Crossings' figures: studio needs €35,109 net, 1 bed €47,315; Dublin limit)
  var need = { studio: 35109, "1-bed": 47315 }, me = { net: 40000, sizes: ["studio", "1-bed"], blocked: false };
  assert.deepStrictEqual(schemeFit(me, { cap: 66000, need: need }), { fit: "fits", sizes: ["studio"] });
  assert.strictEqual(schemeFit(Object.assign({}, me, { net: 35000 }), { cap: 66000, need: need }).fit, "budget");
  assert.strictEqual(schemeFit(Object.assign({}, me, { net: 35109 }), { cap: 66000, need: need }).fit, "fits");  // exactly enough
  assert.strictEqual(schemeFit(Object.assign({}, me, { net: 60000 }), { cap: 59000, need: need }).fit, "income");
  assert.strictEqual(schemeFit(Object.assign({}, me, { sizes: ["3-bed"] }), { cap: 66000, need: need }).fit, "size");
  assert.strictEqual(schemeFit(Object.assign({}, me, { sizes: [] }), { cap: 66000, need: need }).fit, "fits");  // not in the guidelines
  assert.strictEqual(schemeFit(Object.assign({}, me, { blocked: true }), { cap: 66000, need: need }).fit, "blocked");
  // answers in the page address
  var ans = { where: "dublin", adults: "2", children: "0", couple: "1", married: "", kind: "gross", pay0: "34000", owns: "no" };
  assert.strictEqual(encodeAnswers(ans), "where=dublin&adults=2&couple=1&kind=gross&pay0=34000");
  assert.deepStrictEqual(decodeAnswers("#" + encodeAnswers(ans)), { where: "dublin", adults: "2", couple: "1", kind: "gross", pay0: "34000" });
  assert.deepStrictEqual(decodeAnswers("#rules"), {});                            // an ordinary link to a heading
  assert.deepStrictEqual(decodeAnswers("#evil=1&where=x"), { where: "x" });       // unknown fields are dropped
  // calendar file
  var t0 = Date.UTC(2026, 11, 9, 17), H = 3600000;   // closes 5pm Irish time (GMT) on 9 Dec 2026
  var ics = icsFor({ uid: "a-1@malavnaik.com", start: t0 - H, end: t0, now: t0 - 30 * H, summary: "Cost Rental applications close: Elm Court, Phase 2",
    description: "Apply only on the landlord's page; a very long line that has to be folded because calendar files allow 75 bytes a line: https://example.ie/apply", url: "https://malavnaik.com/cost-rental/elm-court/" });
  assert.ok(ics.indexOf("DTSTART:20261209T160000Z\r\n") > -1 && ics.indexOf("DTEND:20261209T170000Z\r\n") > -1);
  assert.ok(ics.indexOf("SUMMARY:Cost Rental applications close: Elm Court\\, Phase 2") > -1);
  assert.ok(ics.split("\r\n").every(function (l) { return Buffer.byteLength(l) <= 75; }));
  assert.ok(/^BEGIN:VCALENDAR\r\n[\s\S]*END:VCALENDAR\r\n$/.test(ics) && (ics.match(/BEGIN:VALARM/g) || []).length === 2);
  // scheme status: the examples shared with scripts/cost_rental.py, so both always agree
  require("../scripts/cost_rental_cases.json").forEach(function (c) {
    var b = c.browser;
    assert.strictEqual(schemeStatus(b[0], b[1], b[2], b[3], b[4]), c.status, c.name);
  });
  // scheme status and countdown
  assert.strictEqual(schemeStatus(0, t0, "", t0, t0), "accepting_applications");                // "until 5pm" includes 5pm itself
  assert.strictEqual(schemeStatus(0, t0, "", t0 + 1, t0), "closed");
  assert.strictEqual(schemeStatus(t0 - 48 * H, t0, "", t0 - 49 * H, t0), "opening_soon");
  assert.strictEqual(schemeStatus(0, 0, "", t0, t0 + H), "accepting_applications");  // no closing date, checked this week
  assert.strictEqual(schemeStatus(0, 0, "", t0 + 2 * H, t0 + H), "verification_required");  // …and not checked since: never "accepting"
  assert.strictEqual(schemeStatus(0, t0, "temporarily_unavailable", t0 - H, t0), "temporarily_unavailable");
  assert.strictEqual(schemeStatus(0, t0, "verification_required", t0 - H, t0), "verification_required");
  assert.strictEqual(schemeStatus(0, t0, "verification_required", t0 + H, t0), "closed");
  assert.strictEqual(timeLeft(2 * 24 * H + 3 * H), "2 days, 3 hours");
  assert.strictEqual(timeLeft(24 * H), "1 day");
  assert.strictEqual(timeLeft(3 * H + 5 * 60000), "3 hours, 5 minutes");
  assert.strictEqual(timeLeft(61 * 60000), "1 hour, 1 minute");
  assert.strictEqual(timeLeft(20 * 1000), "1 minute");                    // never "0 minutes" while still open
  // dates in words, by the calendar in Ireland
  var L = "Wednesday 9 December 2026 at 17:00";
  assert.strictEqual(whenText(t0, L, t0 - 3 * H), "today at 17:00"); assert.strictEqual(whenText(t0, L, t0 - 20 * H), "tomorrow at 17:00");
  assert.strictEqual(whenText(t0, L, t0 - 3 * DAY), "on " + L); assert.strictEqual(whenText(t0, "Wednesday 9 December 2026", t0 - H), "today");
  assert.strictEqual(irishDay(Date.UTC(2027, 5, 9, 23, 30)), "2027-06-10");  // past midnight in Irish summer time
  assert.strictEqual(dayText("2026-12-09", t0), "today"); assert.strictEqual(dayText("2026-12-08", t0), "yesterday");
  assert.strictEqual(dayText("2026-12-01", t0), "on 1 December 2026");
  // the answer at the top
  var elm = { name: "Elm", closes: t0, closesLabel: L }, oak = { name: "Oak", closes: t0 + 5 * DAY, closesLabel: "Monday 14 December 2026 at 17:00" };
  assert.deepStrictEqual(answerText([elm], [], [], t0 - H), ["1 scheme is taking applications.", "It closes today at 17:00."]);
  assert.deepStrictEqual(answerText([oak, elm], [], [], t0 - 2 * DAY), ["2 schemes are taking applications.", "The next to close is Elm, on " + L + "."]);
  assert.strictEqual(answerText([{ name: "Ash" }], [], [], t0)[1], "The landlord gives no closing date.");
  assert.strictEqual(answerText([], [], [elm], t0 + H)[1], "Elm closed today at 17:00.");
  assert.strictEqual(answerText([], [], [elm, { name: "Old", closes: 1, closesLabel: "x" }], t0 + 3 * DAY)[1], "Elm was the last to close, on " + L + ".");
  assert.strictEqual(answerText([], [{ name: "New", opens: t0, opensLabel: L }], [oak], t0 - 20 * H)[1], "New opens tomorrow at 17:00.");
  assert.strictEqual(answerText([], [], [], t0)[1], "");
  console.log("Cost Rental checker self-test passed.");
} else if (typeof document !== "undefined") {
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var eur = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
  var KEY = "cr-household", DOCS = "cr-docs";
  var keep = function (k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  var kept = function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  var commands = window.siteCommands = window.siteCommands || [];  // extra Ctrl+K entries (assets/islands/search.js)
  var go = function (el) { el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }); };
  var toastBox = null;
  if (document.querySelector("[data-board], [data-cost-rental], [data-ics]")) {
    toastBox = document.createElement("p");
    toastBox.className = "crx-toast"; toastBox.setAttribute("role", "status");
    document.body.appendChild(toastBox);
  }
  function toast(text) {  // a short confirmation ("Link copied"), also read out by screen readers
    toastBox.textContent = text; toastBox.classList.add("is-on");
    clearTimeout(toastBox._t); toastBox._t = setTimeout(function () { toastBox.classList.remove("is-on"); }, 2600);
  }
  function roll(el, text) {  // rolling digits: each digit is a 0-9 strip that slides to its value; read out as plain text
    if (el._text === text) return;
    var shape = text.replace(/\d/g, "0");
    if (el._shape !== shape) {  // a new layout of digits: build the strips (they start at 0 and roll in)
      el.textContent = "";
      var said = document.createElement("span"), odo = document.createElement("span");
      said.className = "sr-only"; odo.className = "odo"; odo.setAttribute("aria-hidden", "true");
      text.split("").forEach(function (c) {
        var box = document.createElement("span");
        if (/\d/.test(c)) {  // a hidden "0" keeps the digit's width and the text baseline; the strip slides over it
          var ph = document.createElement("span"), strip = document.createElement("span");
          box.className = "odo-d"; ph.className = "odo-ph"; ph.textContent = "0"; strip.className = "odo-s";
          for (var i = 0; i < 10; i++) { var d = document.createElement("span"); d.textContent = i; strip.appendChild(d); }
          box.appendChild(ph); box.appendChild(strip);
        } else { box.className = "odo-c"; box.textContent = c; }
        odo.appendChild(box);
      });
      el.appendChild(said); el.appendChild(odo);
      void odo.offsetWidth;
      el._shape = shape;
    }
    el._text = text;
    el.firstChild.textContent = text;
    var ds = text.replace(/\D/g, "");
    el.querySelectorAll(".odo-s").forEach(function (s, i) { s.style.transform = "translateY(-" + ds[i] * 10 + "%)"; });
  }
  function pills(box) {  // the sliding highlight behind the chosen option of a two-way switch
    var ind = document.createElement("i");
    ind.className = "crx-ind"; ind.setAttribute("aria-hidden", "true");
    box.appendChild(ind); box.classList.add("has-ind");
    box._place = function (animate) {
      var on = box.querySelector("input:checked + span");
      ind.hidden = !on || !on.offsetWidth;
      if (ind.hidden) return;
      var a = on.getBoundingClientRect(), o = ind.getBoundingClientRect(), t = new DOMMatrix(getComputedStyle(ind).transform);
      ind.classList.toggle("is-still", !animate);
      ind.style.width = a.width + "px"; ind.style.height = a.height + "px";
      // measured from where the highlight itself rests: on phones the row's title pushes it down inside the box
      ind.style.transform = "translate(" + (a.left - o.left + t.e) + "px," + (a.top - o.top + t.f) + "px)";
    };
    box.addEventListener("change", function () { box._place(true); });
    if (window.ResizeObserver) {  // the row or an option changed size (a new layout, or Google Translate's Gujarati text)
      var ro = new ResizeObserver(function () { box._place(false); });
      ro.observe(box); box.querySelectorAll("label > span").forEach(function (s) { ro.observe(s); });
    }
    if (document.fonts) document.fonts.ready.then(function () { box._place(false); });
    box._place(false);
  }
  function sheetable(dlg) {  // a bottom sheet (phones) or side drawer: close by button, tapping outside, Esc or a downward drag
    dlg.addEventListener("click", function (e) { if (e.target === dlg || e.target.closest("[data-sheet-close]")) dlg.close(); });
    var grip = dlg.querySelector("[data-grip]"), y0 = null, dy = 0;
    if (!grip) return;
    grip.addEventListener("pointerdown", function (e) { y0 = e.clientY; dy = 0; grip.setPointerCapture(e.pointerId); dlg.classList.add("is-dragging"); });
    grip.addEventListener("pointermove", function (e) { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); dlg.style.transform = "translateY(" + dy + "px)"; });
    function end() { if (y0 == null) return; y0 = null; dlg.classList.remove("is-dragging"); dlg.style.transform = ""; if (dy > 90) dlg.close(); }
    grip.addEventListener("pointerup", end); grip.addEventListener("pointercancel", end);
  }

  // The apply checklist (both pages): each tick is kept in this browser.
  var docs = document.querySelector("[data-docs]");
  if (docs) {
    sheetable(docs);
    var ticks = kept(DOCS) || [], boxes = docs.querySelectorAll("input[type=checkbox]");
    var docsCount = function () {
      var n = docs.querySelectorAll("input:checked").length;
      document.querySelectorAll("[data-docs-count]").forEach(function (el) { el.textContent = n + " of " + boxes.length + " ready"; });
      docs.querySelector("[data-docs-bar]").style.width = n / boxes.length * 100 + "%";
    };
    boxes.forEach(function (b) { b.checked = ticks.indexOf(b.value) > -1; });
    docs.addEventListener("change", function () {
      keep(DOCS, Array.prototype.filter.call(boxes, function (b) { return b.checked; }).map(function (b) { return b.value; }));
      docsCount();
    });
    docs.querySelector("[data-docs-reset]").addEventListener("click", function () {
      boxes.forEach(function (b) { b.checked = false; }); keep(DOCS, null); docsCount();
    });
    var openDocs = function () { docs.showModal(); };
    document.querySelectorAll("[data-docs-open]").forEach(function (b) { b.hidden = false; b.addEventListener("click", openDocs); });
    commands.push({ k: "Cost Rental", t: "Open my apply checklist", x: "documents papers payslips ppsn photo id bank statements employment detail summary", run: openDocs });
    docsCount();
  }

  // The eligibility checker (/cost-rental/eligibility/): the result panel updates as you type.
  document.querySelectorAll("[data-cost-rental]").forEach(function (form) {
    var R = JSON.parse(form.dataset.rules), T = JSON.parse(form.dataset.tax);
    var $ = function (s) { return form.querySelector(s); }, out = $("[data-result]"), app = form.closest("[data-checker]");
    var bar = app.querySelector("[data-bar]"), sheet = app.querySelector("[data-sheet]"), taxbox = $("[data-taxbox]");
    var touched = false, last = null;
    if (!T) $("[data-gross-option]").hidden = true;  // no tax rates exported: offer take-home pay only
    function val(name) { var el = form.elements[name]; return el ? el.value : ""; }
    function digits(name) { return val(name).replace(/\D/g, ""); }
    function checked(name) { var el = form.querySelector("input[name=" + name + "]:checked"); return el ? el.value : ""; }
    function count(name) {  // the − / + boxes, kept within their range
      var el = form.elements[name], n = Math.round(+el.value);
      return Math.min(+el.max, Math.max(+el.min, isNaN(n) ? +el.min : n));
    }
    function money(el) {  // "40000" shows as "40,000" while you type; the cursor stays after the same digit
      var at = el.selectionStart == null ? el.value.length : el.selectionStart;
      var before = el.value.slice(0, at).replace(/\D/g, "").length;
      var d = el.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 7), text = d ? Number(d).toLocaleString("en-IE") : "";
      if (text === el.value) return;
      el.value = text;
      for (var i = 0, seen = 0; i < text.length && seen < before; i++) if (/\d/.test(text[i])) seen++;
      if (document.activeElement === el) el.setSelectionRange(i, i);
    }
    function radios(el) { return typeof RadioNodeList !== "undefined" && el instanceof RadioNodeList; }
    function answers() {
      var s = {};
      FIELDS.forEach(function (k) {
        var el = form.elements[k];
        if (el) s[k] = radios(el) ? checked(k) : el.type === "checkbox" ? (el.checked ? "1" : "") : "money" in el.dataset ? digits(k) : el.value;
      });
      return s;
    }
    function apply(s) {  // answers from the page address or this browser: only ever set as values, never as page code
      FIELDS.forEach(function (k) {
        var el = form.elements[k], v = s[k] == null ? null : String(s[k]);
        if (!el || v == null) return;
        if (radios(el)) Array.prototype.forEach.call(el, function (r) { if (r.value === v) r.checked = true; });
        else if (el.type === "checkbox") el.checked = v === "1";
        else if ("money" in el.dataset) { var d = v.replace(/\D/g, "").slice(0, 7); el.value = d ? Number(d).toLocaleString("en-IE") : ""; }
        else el.value = v.replace(/\D/g, "").slice(0, 1);
      });
      form.querySelectorAll(".has-ind").forEach(function (b) { b._place(false); });
    }
    function save() {
      var s = answers(), q = encodeAnswers(s);
      keep(KEY, q ? { answers: s, result: last, saved: Date.now() } : null);
    }
    function unhash() { try { history.replaceState(history.state, "", location.pathname + location.search); } catch (e) {} }
    function opened() {  // a shared link: take its answers (they replace any saved here), then clear them from the address
      var s = decodeAnswers(location.hash);
      if (!Object.keys(s).length) return false;
      form.reset(); apply(s); unhash(); touched = true;
      return true;
    }
    function cell(tr, text, tag) { var c = document.createElement(tag || "td"); c.textContent = text; tr.appendChild(c); }
    function taxTable(est, joint) {  // "See tax breakdown": one column per adult
      var head = taxbox.querySelector("thead tr"), body = taxbox.querySelector("tbody");
      head.textContent = ""; body.textContent = "";
      cell(head, "", "th");
      est.forEach(function (p, i) { cell(head, "Adult " + (i + 1), "th"); });
      [["Gross pay", "gross"], ["Pension contributions", "pension"], ["Income tax", "tax"], ["USC", "usc"], ["PRSI", "prsi"], ["Take-home pay", "net"]]
        .forEach(function (row) {
          var tr = document.createElement("tr");
          cell(tr, row[0], "th");
          est.forEach(function (p) { var v = Math.round(p[row[1]]); cell(tr, (row[1] === "net" || row[1] === "gross" || !v ? "" : "− ") + eur.format(v)); });
          if (row[1] === "net") tr.className = "is-total";
          body.appendChild(tr);
        });
      taxbox.querySelector("[data-taxnote]").textContent = joint
        ? "Adults 1 and 2 are taxed together as a married couple or civil partners: a 20% band of " + eur.format(joint.band) +
          " and tax credits of " + eur.format(joint.credits) + " between them. Their income tax is shown split by income."
        : "Each adult is taxed as a single person: a 20% band of " + eur.format(T.band) + " and tax credits of " + eur.format(T.credits) + ".";
    }
    function show() {
      var n = count("adults"), kids = count("children"), gross = checked("kind") === "gross", where = checked("where");
      var couple = n >= 2 && form.elements.couple.checked, joint = gross && couple && form.elements.married.checked;
      ["adults", "children"].forEach(function (name) {
        var c = count(name), el = form.elements[name];
        form.querySelector('[data-for="' + name + '"][data-step="-1"]').disabled = c <= +el.min;
        form.querySelector('[data-for="' + name + '"][data-step="1"]').disabled = c >= +el.max;
      });
      $("[data-couple-row]").hidden = n < 2;
      $("[data-married-row]").hidden = !(gross && couple);
      form.querySelectorAll("[data-hint]").forEach(function (h) { h.hidden = h.dataset.hint !== (gross ? "gross" : "net"); });
      var people = [], any = false;
      form.querySelectorAll("[data-adult]").forEach(function (row, i) {  // one income box per adult; extra boxes are ignored
        row.hidden = i >= n;
        row.querySelector("[data-pension]").hidden = !gross;
        if (i < n) { var pay = digits("pay" + i); if (pay !== "") any = true; people.push({ gross: pay, pension: digits("pension" + i) }); }
      });
      // income: take-home as typed, or estimated from gross pay (with a married couple's first two adults taxed together)
      var est = null, together = null;
      if (gross) {
        together = joint ? paye(people.slice(0, 2), T, true) : null;
        est = (together ? together.people : []).concat(people.slice(together ? 2 : 0).map(function (p) { return paye([p], T).people[0]; }));
      }
      var nets = est ? est.map(function (p) { return p.net; }) : people.map(function (p) { return p.gross; });
      form.querySelectorAll("[data-adult]").forEach(function (row, i) {
        row.querySelector("[data-est]").textContent = est && i < n && people[i].gross !== "" ? "Take-home about " + eur.format(est[i].net) : "";
      });
      taxbox.hidden = !(gross && any);
      if (gross && any) taxTable(est, together);
      var r = costRentalCheck({ dublin: where !== "elsewhere", nets: nets, owns: checked("owns") === "yes",
        support: checked("support") === "yes", adults: n, couple: couple, children: kids }, R);
      var state = !where || !any ? "empty" : r.problems.length ? "no" : "yes", over = r.net > r.cap, near = state === "yes" && r.room <= 2500;
      out.dataset.state = state; out.classList.toggle("is-over", over);
      out.dataset.tone = state === "empty" ? "" : state === "no" ? "rose" : near ? "amber" : "emerald";
      $("[data-verdict]").textContent = state === "empty" ? "Choose where the home is and enter at least one income to see your result."
        : state === "yes" ? "From what you entered, you appear to be within the main rules."
        : "From what you entered, you likely don't meet the rules yet.";
      var why = { owns: "Someone in the household owns a property. Cost Rental is for households that don't own one (the LDA says in Ireland or elsewhere).",
        support: "The household gets social housing support (such as HAP or Rent Supplement). Cost Rental is for households that don't.",
        income: "Your " + (gross ? "estimated " : "") + "net household income of " + eur.format(r.net) + " is " + eur.format(-r.room) + " over the " + eur.format(r.cap) + " limit for this area." };
      var whyList = $("[data-why]");
      whyList.hidden = state !== "no"; whyList.textContent = "";
      if (state === "no") r.problems.forEach(function (p) { var li = document.createElement("li"); li.textContent = why[p]; whyList.appendChild(li); });
      // the meter: your net income against the limit for where the home is
      var scale = Math.max(r.cap * 1.25, r.net * 1.08), fill = Math.min(100, r.net / scale * 100) + "%";
      $("[data-fill]").style.width = fill;
      $("[data-capmark]").style.left = r.cap / scale * 100 + "%";
      $("[data-caplabel]").textContent = (where ? "Limit " : "Dublin limit ") + eur.format(r.cap);
      roll($("[data-net]"), eur.format(r.net));
      $("[data-net-kind]").textContent = gross && any ? "Estimated net household income" : "Net household income";
      $("[data-room]").hidden = !any;
      if (any) {
        roll($("[data-roomn]"), eur.format(Math.abs(r.room)));
        $("[data-roomw]").textContent = over ? " over the limit" : near ? " under the limit, so close to it" : " under the limit";
      }
      [["income", !any ? "" : over ? "no" : "ok"], ["owns", checked("owns") === "yes" ? "no" : "ok"], ["support", checked("support") === "yes" ? "no" : "ok"]]
        .forEach(function (c) { $('[data-check="' + c[0] + '"]').dataset.ok = c[1]; });
      var rentShown = any && (!r.problems.length || (r.problems.length === 1 && r.problems[0] === "income"));
      $("[data-rentbox]").classList.toggle("is-off", !rentShown);
      roll($("[data-maxrent]"), eur.format(rentShown ? r.maxRent : 0));
      form.querySelectorAll("[data-size]").forEach(function (li) { li.classList.toggle("is-on", r.sizes.indexOf(li.dataset.size) > -1); });
      $("[data-sizes-text]").textContent = r.sizes.length ? "Under the LDA's guidelines, your household suits: " + r.sizes.join(", ") + "."
        : "Your household isn't covered by the LDA's guidelines, so ask the landlord before applying.";
      if (bar) {  // phones: the bottom bar's one-line summary
        bar.dataset.tone = out.dataset.tone;
        bar.querySelector("[data-barfill]").style.width = fill;
        bar.querySelector("[data-bartext]").textContent = state === "empty" ? "" : state === "yes"
          ? eur.format(r.room) + " under the limit" : over ? eur.format(-r.room) + " over the limit" : "Doesn't meet the rules yet";
        bar.classList.toggle("is-empty", state === "empty");
      }
      last = state === "empty" ? null : { net: r.net, sizes: r.sizes, blocked: r.problems.some(function (p) { return p !== "income"; }),
        maxRent: r.maxRent, adults: n, children: kids, estimated: gross };
      if (touched) save();
    }
    function summary() {  // a copy of the result panel (and the tax breakdown) for the phone sheet
      var c = out.cloneNode(true);
      ["tabindex", "data-result", "aria-labelledby"].forEach(function (a) { c.removeAttribute(a); });
      c.querySelectorAll("[id]").forEach(function (x) { x.removeAttribute("id"); });
      c.querySelectorAll("[aria-live]").forEach(function (x) { x.removeAttribute("aria-live"); });
      c.querySelectorAll("[data-panel-only]").forEach(function (x) { x.remove(); });
      if (!taxbox.hidden) { var t = taxbox.cloneNode(true); t.open = true; t.removeAttribute("data-taxbox"); c.appendChild(t); }
      return c;
    }
    form.querySelectorAll(".crx-seg").forEach(pills);
    form.addEventListener("input", function (e) { if ("money" in e.target.dataset) money(e.target); touched = true; show(); });
    form.addEventListener("change", function (e) {  // tidy a typed count once the visitor leaves the box
      if (e.target.name === "adults" || e.target.name === "children") e.target.value = count(e.target.name);
      touched = true; show();
    });
    form.addEventListener("click", function (e) {
      var b = e.target.closest("[data-step]"), p = e.target.closest("[data-preset]");
      if (b) { form.elements[b.dataset.for].value = count(b.dataset.for) + +b.dataset.step; touched = true; show(); }
      if (p) { var el = form.elements[p.dataset.for]; el.value = Number(p.dataset.preset).toLocaleString("en-IE"); touched = true; show(); }
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault(); show(); out.focus({ preventScroll: true }); go(out);
    });
    app.querySelector("[data-copy]").addEventListener("click", function () {
      touched = true; show();
      var link = location.origin + location.pathname + "#" + encodeAnswers(answers());
      var done = function () { toast("Link copied. It opens this result with your answers filled in: share it only with people you trust."); };
      var fail = function () { window.prompt("Copy this link to your result:", link); };
      if (navigator.clipboard) navigator.clipboard.writeText(link).then(done, fail); else fail();
    });
    app.querySelector("[data-clear]").addEventListener("click", function () {
      form.reset(); keep(KEY, null); touched = false; unhash();
      show(); form.querySelectorAll(".has-ind").forEach(function (b) { b._place(false); });
      toast("Your answers are cleared from this browser.");
    });
    if (bar && sheet) {
      sheetable(sheet);
      bar.addEventListener("click", function () {
        var body = sheet.querySelector("[data-sheet-body]");
        body.textContent = ""; body.appendChild(summary()); sheet.showModal();
      });
      if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { bar.classList.toggle("is-away", !es[0].isIntersecting); }).observe(out);
    }
    var mine = kept(KEY);
    if (!opened() && mine && mine.answers) apply(mine.answers);
    show();
    addEventListener("hashchange", function () { if (opened()) show(); });  // another shared link opened in this tab
    form.querySelectorAll(".crx-step").forEach(function (step, i) {
      commands.push({ k: "Checker", t: "Go to step " + (i + 1) + ": " + step.querySelector("legend").textContent.replace(/^\s*\d+\s*/, ""), x: "eligibility question",
        run: function () { go(step); var f = step.querySelector("input:not([type=hidden])"); if (f) f.focus({ preventScroll: true }); } });
    });
    commands.push({ k: "Checker", t: "Copy a link to my result", x: "share bookmark url", run: function () { app.querySelector("[data-copy]").click(); } },
      { k: "Checker", t: "Clear my answers", x: "reset forget delete", run: function () { app.querySelector("[data-clear]").click(); } });
  });

  // The home list and its filters (/cost-rental/), and each scheme page. Without JavaScript the pages still show each
  // status, date and the answer at the top as of the last site build, which happens when a scheme opens, closes or goes stale.
  var lists = {}, board = document.querySelector("[data-board]"), filters = document.querySelector("[data-filters]");
  var saved = kept(KEY), me = saved && saved.result, FILTERS = "cr-filters", CURRENT = ["open", "soon", "check", "paused"];
  var LIST = { accepting_applications: "open", opening_soon: "soon", verification_required: "check", temporarily_unavailable: "paused" };  // others: closed
  document.querySelectorAll("[data-list]").forEach(function (ul) { lists[ul.dataset.list] = ul; });
  function rows(key) { return Array.prototype.slice.call(lists[key].querySelectorAll("[data-scheme]")); }
  function put(el, text) { if (el && el.textContent !== text) el.textContent = text; }  // no change, nothing for a screen reader to re-read
  function sizeName(z) { return z.replace("-", " "); }

  function filter(say) {  // the closed list is never filtered: it's there for typical rents
    var f = filters.elements, c = f.county.value, z = f.size.value, on = !!(c || z), seen = {}, many = CURRENT.reduce(function (n, k) { return n + rows(k).length; }, 0) > 1;
    var order = { rent: function (a, b) { return a.dataset.rent - b.dataset.rent; }, "new": function (a, b) { return a.dataset.added < b.dataset.added ? 1 : -1; } }[f.sort.value]
      || function (a, b) { return (+a.dataset.closes || Infinity) - (+b.dataset.closes || Infinity) || 0; };  // no closing date: last
    CURRENT.forEach(function (k) {
      var all = rows(k), empty = document.querySelector('[data-empty="' + k + '"]');
      all.sort(order).forEach(function (li, i) { if (lists[k].children[i] !== li) lists[k].insertBefore(li, lists[k].children[i] || null); });
      all.forEach(function (li) { li.hidden = many && ((!!c && li.dataset.county !== c) || (!!z && (" " + li.dataset.sizes + " ").indexOf(" " + z + " ") < 0)); });
      seen[k] = all.filter(function (li) { return !li.hidden; }).length;
      put(document.querySelector('[data-count="' + k + '"]'), seen[k] < all.length ? seen[k] + " of " + all.length : String(all.length));
      empty.hidden = seen[k] > 0;
      put(empty, seen[k] ? "" : all.length ? "None match your filters. " + (all.length === 1 ? "1 scheme is" : all.length + " schemes are") + " hidden: clear the filters to see " + (all.length === 1 ? "it." : "them.") : empty.dataset.none);
      document.querySelector('[data-group="' + k + '"]').hidden = !all.length && k !== "soon";
    });
    put(document.querySelector('[data-count="closed"]'), String(rows("closed").length));
    filters.hidden = !many;  // one home needs no filters
    filters.querySelector("[data-sort]").hidden = rows("open").length < 4;
    filters.querySelector("[data-filters-clear]").hidden = !on;
    if (say) put(document.querySelector("[data-said]"), seen.open + " accepting applications, " + seen.soon + " opening soon" + (c ? ", in " + c : "") + (z ? ", " + sizeName(z) : "") + ".");
  }
  var FIT = { fits: "Rent is within 35% of your income", budget: "Rent is over 35% of your income", income: "Over the income limit", size: "Sizes may not suit you", blocked: "Outside the usual rules" };
  var FITS = "That's the usual guide, not approval: the landlord decides.";
  function fits() {  // how each scheme fits the answers saved by the checker: only while there's something to apply for
    document.querySelectorAll("[data-list] [data-scheme]").forEach(function (el) {
      var pill = el.querySelector("[data-fit-pill]"), state = el.dataset.state;
      pill.hidden = !me || (state !== "accepting_applications" && state !== "opening_soon");
      if (pill.hidden) return;
      var need = {};
      el.dataset.need.split(" ").forEach(function (p) { var kv = p.split(":"); if (kv[1]) need[kv[0]] = Math.min(need[kv[0]] || Infinity, +kv[1]); });
      var f = schemeFit(me, { cap: +el.dataset.cap, need: need });
      pill.className = "crx-pill crx-pill-" + f.fit;
      put(pill, FIT[f.fit]);
      pill.title = f.fit === "fits" ? f.sizes.map(sizeName).join(", ") + ". " + FITS
        : f.fit === "budget" ? "For every home size that suits you. Some landlords accept that if you can show two years of paying as much."
        : f.fit === "income" ? "Your net household income is over this scheme's " + eur.format(+el.dataset.cap) + " limit."
        : f.fit === "size" ? "None of its home sizes are in the LDA's guidelines for your household. Other landlords differ, so ask." : "From your answers about property or housing support.";
    });
    var hh = document.querySelector("[data-household]");
    hh.hidden = !me;
    if (me) put(hh.querySelector("[data-household-text]"), "Compared with your answers: " + me.adults + (me.adults === 1 ? " adult" : " adults") +
      (me.children ? ", " + me.children + (me.children === 1 ? " child" : " children") : "") + ", " + eur.format(me.net) + (me.estimated ? " estimated" : "") + " net a year.");
  }
  function answer(now) {
    var facts = function (k) { return rows(k).map(function (el) { var d = el.dataset; return { name: d.name, opens: +d.opens, closes: +d.closes, opensLabel: d.opensLabel, closesLabel: d.closesLabel }; }); };
    var text = answerText(facts("open"), facts("soon"), facts("closed"), now), box = document.querySelector("[data-answer]"), read = document.querySelector("[data-read]");
    put(box.querySelector("strong"), text[0]); put(box.lastChild, " " + text[1]);
    if (read) {
      var at = +read.dataset.read, day = dayText(irishDay(at), now);
      put(read, now - at > 2 * DAY ? "Our robot hasn't been able to read the official listing since " + day.replace(/^on /, "") + ", so a new scheme could be missing. Look at newstarterhomes.ie too."
        : "Official listing read " + day + " at " + new Intl.DateTimeFormat("en-IE", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Europe/Dublin" }).format(at) + ".");
    }
  }
  function reminder(el) {  // a calendar file made in the browser: for the opening, or else the deadline. null when neither is ahead
    var d = el.dataset, soon = d.state === "opening_soon", at = soon ? +d.opens : d.state === "accepting_applications" ? +d.closes : 0;
    if (!at) return null;
    var what = soon ? "open" : "close";
    return { file: d.slug + (soon ? "-opening.ics" : "-closing-date.ics"), button: soon ? "Add opening to calendar" : "Add deadline to calendar", text: function () {
      return icsFor({ uid: d.slug + "-" + at + "@malavnaik.com", start: soon ? at : at - 3600000, end: soon ? at + 3600000 : at, now: Date.now(),
        summary: "Cost Rental applications " + what + ": " + d.name,
        description: d.name + ", " + d.place + ". Applications " + what + " " + (soon ? d.opensLabel : d.closesLabel) +
          " (Irish time). Apply only on the landlord's official page: " + d.apply + "\nDetails: " + location.origin + location.pathname,
        url: location.origin + location.pathname });
    } };
  }
  function tick() {
    var now = Date.now();
    document.querySelectorAll("[data-scheme]").forEach(function (el) {
      var d = el.dataset, opens = +d.opens, closes = +d.closes, st = schemeStatus(opens, closes, d.fixed, now, +d.until), was = d.state;
      var $ = function (n) { return el.querySelector("[data-" + n + "]"); }, open = st === "accepting_applications", over = st === "closed" || st === "fully_allocated";
      d.state = st;
      if (was !== st) {
        put($("badge"), STATUS[st]); $("badge").className = "cr-badge cr-" + st;
        var link = $("official");
        link.href = open ? d.apply : d.source; link.className = open ? "btn btn-accent" : "btn";
        put($("official-text"), open ? "Apply with " + d.provider : "See the official page");
        put($("host-note"), open ? "Opens " + d.host : "");
        if (st === "verification_required") { put($("why"), $("why").dataset.text); $("why").hidden = false; }
      }
      var ahead = st === "opening_soon" ? opens : over ? 0 : closes, when = st === "opening_soon" ? "Opens " + whenText(opens, d.opensLabel, now)
        : closes ? (over ? "Closed " : "Closes ") + (over && closes > now ? "early" : whenText(closes, d.closesLabel, now)) : over ? "Closed" : "No closing date given";
      put($("when"), when);
      put($("left"), ahead > now && ahead - now <= DAY && (open || st === "opening_soon") ? timeLeft(ahead - now) + (open ? " left" : " to go") : "");
      put($("proof"), (d.robot ? (open ? "Confirmed on the official listing by our robot " : "Last checked by our robot ") : "Added by a person, last checked ") + dayText(d.checked, now));
      var home = lists[LIST[st] || "closed"];  // on /cost-rental/: move the row to its new list
      if (home && el.parentNode !== home) home.insertBefore(el, over ? home.firstChild : null);
      var ics = $("ics"), r = ics && reminder(el);
      if (ics) { ics.hidden = !r; if (r) put(ics, r.button); }
    });
    if (board) { filter(); fits(); answer(now); }
  }
  if (board) {
    var pick = kept(FILTERS) || {};
    ["county", "size", "sort"].forEach(function (n) {  // a remembered county that has nothing current isn't offered: show all
      var el = filters.elements[n];
      if (pick[n] && Array.prototype.some.call(el.options, function (o) { return o.value === pick[n]; })) el.value = pick[n];
    });
    var changed = function () {
      var f = filters.elements;
      keep(FILTERS, f.county.value || f.size.value || f.sort.value ? { county: f.county.value, size: f.size.value, sort: f.sort.value } : null);
      filter(true);
    };
    filters.addEventListener("change", changed);
    filters.addEventListener("submit", function (e) { e.preventDefault(); });
    filters.querySelector("[data-filters-clear]").addEventListener("click", function () {
      filters.elements.county.value = filters.elements.size.value = ""; changed(); filters.elements.county.focus();
    });
    document.querySelector("[data-household-clear]").addEventListener("click", function () {
      keep(KEY, null); saved = me = null; fits();
      toast("Your answers are cleared from this browser.");
    });
    Array.prototype.forEach.call(filters.elements.county.options, function (o) {
      if (o.value) commands.push({ k: "Cost Rental", t: "Show schemes in Co. " + o.value, x: "county filter", run: function () { filters.elements.county.value = o.value; changed(); go(board); } });
    });
  }
  document.querySelectorAll("[data-ics]").forEach(function (b) {
    b.addEventListener("click", function () {
      var r = reminder(b.closest("[data-scheme]"));
      if (!r) return;
      var url = URL.createObjectURL(new Blob([r.text()], { type: "text/calendar;charset=utf-8" })), link = document.createElement("a");
      link.href = url; link.download = r.file;
      document.body.appendChild(link); link.click(); link.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
      toast("Reminder downloaded. Open the file to add it to your calendar.");
    });
  });
  if (document.querySelector("[data-scheme]")) { tick(); setInterval(tick, 60000); }
}
